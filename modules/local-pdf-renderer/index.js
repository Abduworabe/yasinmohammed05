import { requireOptionalNativeModule } from 'expo-modules-core';

const NativeLocalPdfRenderer = requireOptionalNativeModule('LocalPdfRenderer');

export const isNativePdfRendererAvailable = Boolean(NativeLocalPdfRenderer);

export async function getPdfMeta(pdfUri) {
  if (!NativeLocalPdfRenderer) {
    throw new Error('LocalPdfRenderer native module is unavailable on this runtime.');
  }
  return NativeLocalPdfRenderer.getPdfMeta(pdfUri);
}

export async function renderPdfPage(pdfUri, pageIndex, targetWidth, outputPath) {
  if (!NativeLocalPdfRenderer) {
    throw new Error('LocalPdfRenderer native module is unavailable on this runtime.');
  }
  return NativeLocalPdfRenderer.renderPage(pdfUri, pageIndex, targetWidth, outputPath);
}
