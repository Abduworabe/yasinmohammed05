package expo.modules.localpdfrenderer

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.Executors

class LocalPdfRendererModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val executor = Executors.newSingleThreadExecutor()
  private var cachedUri: String? = null
  private var cachedPfd: ParcelFileDescriptor? = null
  private var cachedRenderer: PdfRenderer? = null

  private fun closeCachedRenderer() {
    try {
      cachedRenderer?.close()
    } catch (_: Throwable) {
    }
    try {
      cachedPfd?.close()
    } catch (_: Throwable) {
    }
    cachedRenderer = null
    cachedPfd = null
    cachedUri = null
  }

  private fun ensureRenderer(pdfUri: String): PdfRenderer {
    val existing = cachedRenderer
    if (existing != null && cachedUri == pdfUri) {
      return existing
    }
    closeCachedRenderer()

    val pfd: ParcelFileDescriptor = when {
      pdfUri.startsWith("content://") -> {
        context.contentResolver.openFileDescriptor(Uri.parse(pdfUri), "r")
          ?: throw IllegalStateException("Unable to open PDF content URI: $pdfUri")
      }
      pdfUri.startsWith("file://") -> {
        val path = Uri.parse(pdfUri).path
          ?: pdfUri.removePrefix("file://")
        val file = File(path)
        if (!file.exists()) {
          throw IllegalStateException("PDF file does not exist: ${file.absolutePath}")
        }
        ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
      }
      else -> {
        val file = File(pdfUri)
        if (!file.exists()) {
          throw IllegalStateException("PDF file does not exist: ${file.absolutePath}")
        }
        ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
      }
    }

    val renderer = PdfRenderer(pfd)
    cachedUri = pdfUri
    cachedPfd = pfd
    cachedRenderer = renderer
    return renderer
  }

  private fun normalizeFilePath(pathOrUri: String): File {
    val rawPath = if (pathOrUri.startsWith("file://")) {
      Uri.parse(pathOrUri).path ?: pathOrUri.removePrefix("file://")
    } else {
      pathOrUri
    }
    return File(rawPath)
  }

  override fun definition() = ModuleDefinition {
    Name("LocalPdfRenderer")

    AsyncFunction("getPdfMeta") { pdfUri: String, promise: Promise ->
      executor.execute {
        try {
          val renderer = ensureRenderer(pdfUri)
          val count = renderer.pageCount
          var w = 726
          var h = 996
          if (count > 0) {
            val first = renderer.openPage(0)
            try {
              w = first.width
              h = first.height
            } finally {
              first.close()
            }
          }
          promise.resolve(
            mapOf(
              "pageCount" to count,
              "width" to w,
              "height" to h
            )
          )
        } catch (t: Throwable) {
          promise.reject("PDF_META_ERR", t.message ?: "Failed to read PDF metadata", t)
        }
      }
    }

    AsyncFunction("renderPage") { pdfUri: String, pageIndex: Int, targetWidth: Int, outputPath: String, promise: Promise ->
      executor.execute {
        try {
          val outFile = normalizeFilePath(outputPath)
          outFile.parentFile?.mkdirs()

          val renderer = ensureRenderer(pdfUri)
          if (pageIndex < 0 || pageIndex >= renderer.pageCount) {
            promise.reject("PDF_PAGE_RANGE", "Page index $pageIndex out of bounds (0..${renderer.pageCount - 1})", null)
            return@execute
          }

          val page = renderer.openPage(pageIndex)
          var bitmap: Bitmap? = null
          try {
            val safeWidth = targetWidth.coerceIn(420, 1800)
            val aspect = if (page.width > 0) page.height.toFloat() / page.width.toFloat() else 1.37f
            val safeHeight = (safeWidth * aspect).toInt().coerceAtLeast(1)

            if (outFile.exists() && outFile.length() > 1024L) {
              promise.resolve(
                mapOf(
                  "uri" to Uri.fromFile(outFile).toString(),
                  "width" to safeWidth,
                  "height" to safeHeight
                )
              )
              return@execute
            }

            bitmap = Bitmap.createBitmap(safeWidth, safeHeight, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bitmap)
            canvas.drawColor(Color.WHITE)
            page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)

            val tmpFile = File(outFile.parentFile, "${outFile.name}.tmp")
            FileOutputStream(tmpFile).use { fos ->
              bitmap.compress(Bitmap.CompressFormat.JPEG, 86, fos)
              fos.flush()
            }
            if (outFile.exists()) {
              outFile.delete()
            }
            if (!tmpFile.renameTo(outFile)) {
              tmpFile.copyTo(outFile, overwrite = true)
              tmpFile.delete()
            }

            promise.resolve(
              mapOf(
                "uri" to Uri.fromFile(outFile).toString(),
                "width" to safeWidth,
                "height" to safeHeight
              )
            )
          } finally {
            bitmap?.recycle()
            page.close()
          }
        } catch (t: Throwable) {
          promise.reject("PDF_RENDER_ERR", t.message ?: "Failed to render PDF page $pageIndex", t)
        }
      }
    }

    OnDestroy {
      executor.execute {
        closeCachedRenderer()
      }
      executor.shutdown()
    }
  }
}
