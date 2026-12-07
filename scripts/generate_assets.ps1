Add-Type -AssemblyName System.Drawing

$assetsDir = Join-Path (Split-Path -Parent $PSScriptRoot) "assets"
if (-not (Test-Path $assetsDir)) {
    New-Item -ItemType Directory -Force -Path $assetsDir | Out-Null
}

function Draw-RubElHizb {
    param(
        [System.Drawing.Graphics]$g,
        [float]$cx,
        [float]$cy,
        [float]$halfSize,
        [System.Drawing.Color]$strokeColor,
        [System.Drawing.Color]$fillColor,
        [float]$strokeWidth
    )
    $pts1 = [System.Drawing.PointF[]]@(
        [System.Drawing.PointF]::new($cx - $halfSize, $cy - $halfSize),
        [System.Drawing.PointF]::new($cx + $halfSize, $cy - $halfSize),
        [System.Drawing.PointF]::new($cx + $halfSize, $cy + $halfSize),
        [System.Drawing.PointF]::new($cx - $halfSize, $cy + $halfSize)
    )
    $r = $halfSize * [Math]::Sqrt(2)
    $pts2 = [System.Drawing.PointF[]]@(
        [System.Drawing.PointF]::new($cx, $cy - $r),
        [System.Drawing.PointF]::new($cx + $r, $cy),
        [System.Drawing.PointF]::new($cx, $cy + $r),
        [System.Drawing.PointF]::new($cx - $r, $cy)
    )

    $fillBrush = New-Object System.Drawing.SolidBrush($fillColor)
    $pen = New-Object System.Drawing.Pen($strokeColor, $strokeWidth)
    $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Miter

    $g.FillPolygon($fillBrush, $pts1)
    $g.FillPolygon($fillBrush, $pts2)
    $g.DrawPolygon($pen, $pts1)
    $g.DrawPolygon($pen, $pts2)

    $fillBrush.Dispose()
    $pen.Dispose()
}

function Draw-OpenBook {
    param(
        [System.Drawing.Graphics]$g,
        [float]$cx,
        [float]$cy,
        [float]$scale,
        [System.Drawing.Color]$color
    )
    $pen = New-Object System.Drawing.Pen($color, [Math]::Max(3, 5 * $scale))
    $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round

    $w = 56 * $scale
    $h = 44 * $scale

    # Left page
    $pathL = New-Object System.Drawing.Drawing2D.GraphicsPath
    $pathL.AddBezier(
        [System.Drawing.PointF]::new([float]$cx, [float]($cy - $h * 0.45)),
        [System.Drawing.PointF]::new([float]($cx - $w * 0.35), [float]($cy - $h * 0.58)),
        [System.Drawing.PointF]::new([float]($cx - $w * 0.72), [float]($cy - $h * 0.52)),
        [System.Drawing.PointF]::new([float]($cx - $w), [float]($cy - $h * 0.42))
    )
    $pathL.AddLine([float]($cx - $w), [float]($cy - $h * 0.42), [float]($cx - $w), [float]($cy + $h * 0.52))
    $pathL.AddBezier(
        [System.Drawing.PointF]::new([float]($cx - $w), [float]($cy + $h * 0.52)),
        [System.Drawing.PointF]::new([float]($cx - $w * 0.68), [float]($cy + $h * 0.42)),
        [System.Drawing.PointF]::new([float]($cx - $w * 0.32), [float]($cy + $h * 0.42)),
        [System.Drawing.PointF]::new([float]$cx, [float]($cy + $h * 0.55))
    )
    $pathL.CloseFigure()
    $g.DrawPath($pen, $pathL)
    $pathL.Dispose()

    # Right page
    $pathR = New-Object System.Drawing.Drawing2D.GraphicsPath
    $pathR.AddBezier(
        [System.Drawing.PointF]::new([float]$cx, [float]($cy - $h * 0.45)),
        [System.Drawing.PointF]::new([float]($cx + $w * 0.35), [float]($cy - $h * 0.58)),
        [System.Drawing.PointF]::new([float]($cx + $w * 0.72), [float]($cy - $h * 0.52)),
        [System.Drawing.PointF]::new([float]($cx + $w), [float]($cy - $h * 0.42))
    )
    $pathR.AddLine([float]($cx + $w), [float]($cy - $h * 0.42), [float]($cx + $w), [float]($cy + $h * 0.52))
    $pathR.AddBezier(
        [System.Drawing.PointF]::new([float]($cx + $w), [float]($cy + $h * 0.52)),
        [System.Drawing.PointF]::new([float]($cx + $w * 0.68), [float]($cy + $h * 0.42)),
        [System.Drawing.PointF]::new([float]($cx + $w * 0.32), [float]($cy + $h * 0.42)),
        [System.Drawing.PointF]::new([float]$cx, [float]($cy + $h * 0.55))
    )
    $pathR.CloseFigure()
    $g.DrawPath($pen, $pathR)
    $pathR.Dispose()

    # Center spine
    $g.DrawLine($pen, [float]$cx, [float]($cy - $h * 0.45), [float]$cx, [float]($cy + $h * 0.55))
    $pen.Dispose()
}

function New-GradientBg {
    param([int]$w, [int]$h)
    $bmp = New-Object System.Drawing.Bitmap $w, $h
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

    $rect = New-Object System.Drawing.Rectangle 0, 0, $w, $h
    $c1 = [System.Drawing.Color]::FromArgb(2, 44, 34)
    $c2 = [System.Drawing.Color]::FromArgb(6, 95, 70)
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, $c1, $c2, 45.0)
    $g.FillRectangle($brush, $rect)
    $brush.Dispose()
    return @($bmp, $g)
}

$gold = [System.Drawing.Color]::FromArgb(245, 158, 11)
$softGold = [System.Drawing.Color]::FromArgb(253, 230, 138)
$innerFill = [System.Drawing.Color]::FromArgb(3, 52, 40)
$white = [System.Drawing.Color]::White
$muted = [System.Drawing.Color]::FromArgb(226, 232, 240)

$sfCenter = New-Object System.Drawing.StringFormat
$sfCenter.Alignment = [System.Drawing.StringAlignment]::Center
$sfCenter.LineAlignment = [System.Drawing.StringAlignment]::Center

# 1. cover.png (800x800)
$bg = New-GradientBg 800 800
$bmp = $bg[0]; $g = $bg[1]

$penOuter = New-Object System.Drawing.Pen($gold, 7)
$g.DrawRectangle($penOuter, 26, 26, 748, 748)
$penOuter.Dispose()

$penInner = New-Object System.Drawing.Pen($softGold, 2)
$g.DrawRectangle($penInner, 42, 42, 716, 716)
$penInner.Dispose()

$bSoftGold = New-Object System.Drawing.SolidBrush($softGold)
$bGold = New-Object System.Drawing.SolidBrush($gold)
$bWhite = New-Object System.Drawing.SolidBrush($white)
$bMuted = New-Object System.Drawing.SolidBrush($muted)

$fBism = New-Object System.Drawing.Font("Arial", 24, [System.Drawing.FontStyle]::Bold)
$g.DrawString("بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", $fBism, $bSoftGold, 400, 96, $sfCenter)
$fBism.Dispose()

Draw-RubElHizb -g $g -cx 400 -cy 274 -halfSize 96 -strokeColor $gold -fillColor $innerFill -strokeWidth 7
$penRing = New-Object System.Drawing.Pen($softGold, 2.5)
$g.DrawEllipse($penRing, 400 - 76, 274 - 76, 152, 152)
$penRing.Dispose()
Draw-OpenBook -g $g -cx 400 -cy 274 -scale 0.88 -color $softGold

$fArTitle = New-Object System.Drawing.Font("Arial", 46, [System.Drawing.FontStyle]::Bold)
$g.DrawString("الدَّاءُ وَالدَّوَاءُ", $fArTitle, $bWhite, 400, 446, $sfCenter)
$fArTitle.Dispose()

$fArSub = New-Object System.Drawing.Font("Arial", 22, [System.Drawing.FontStyle]::Bold)
$g.DrawString("الجزء الأول • الجواب الكافي", $fArSub, $bSoftGold, 400, 510, $sfCenter)
$fArSub.Dispose()

$fAmTitle = New-Object System.Drawing.Font("Ebrima", 32, [System.Drawing.FontStyle]::Bold)
$g.DrawString("አዳእ ወደዋእ (ክፍል 1)", $fAmTitle, $bGold, 400, 578, $sfCenter)
$fAmTitle.Dispose()

$fUstaz = New-Object System.Drawing.Font("Ebrima", 19, [System.Drawing.FontStyle]::Bold)
$g.DrawString("ኡስታዝ ያሲን ሙሀመድ አቡ ዩስራ አል-መርሲይ", $fUstaz, $bWhite, 400, 640, $sfCenter)
$fUstaz.Dispose()

$fMeta = New-Object System.Drawing.Font("Ebrima", 16, [System.Drawing.FontStyle]::Regular)
$g.DrawString("130 ደርሶች • PDF ኪታብ (600 ገጾች)", $fMeta, $bMuted, 400, 692, $sfCenter)
$fMeta.Dispose()

$bmp.Save((Join-Path $assetsDir "cover.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()

# 2. icon.png (1024x1024)
$bg = New-GradientBg 1024 1024
$bmp = $bg[0]; $g = $bg[1]
Draw-RubElHizb -g $g -cx 512 -cy 375 -halfSize 140 -strokeColor $gold -fillColor $innerFill -strokeWidth 10
$penRing = New-Object System.Drawing.Pen($softGold, 3)
$g.DrawEllipse($penRing, 512 - 110, 375 - 110, 220, 220)
$penRing.Dispose()
Draw-OpenBook -g $g -cx 512 -cy 375 -scale 1.25 -color $softGold

$fIconAm = New-Object System.Drawing.Font("Ebrima", 48, [System.Drawing.FontStyle]::Bold)
$g.DrawString("አዳእ ወደዋእ", $fIconAm, $bWhite, 512, 650, $sfCenter)
$fIconAm.Dispose()

$fIconAr = New-Object System.Drawing.Font("Arial", 40, [System.Drawing.FontStyle]::Bold)
$g.DrawString("الداء والدواء", $fIconAr, $bSoftGold, 512, 738, $sfCenter)
$fIconAr.Dispose()

$bmp.Save((Join-Path $assetsDir "icon.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()

# 3. android-icon-background.png (1024x1024)
$bg = New-GradientBg 1024 1024
$bmp = $bg[0]; $g = $bg[1]
$bmp.Save((Join-Path $assetsDir "android-icon-background.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()

# 4. android-icon-foreground.png (1024x1024 transparent, safe zone centered)
$bmp = New-Object System.Drawing.Bitmap 1024, 1024, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$g.Clear([System.Drawing.Color]::Transparent)
Draw-RubElHizb -g $g -cx 512 -cy 415 -halfSize 110 -strokeColor $gold -fillColor $innerFill -strokeWidth 8
$penRing = New-Object System.Drawing.Pen($softGold, 2.5)
$g.DrawEllipse($penRing, 512 - 86, 415 - 86, 172, 172)
$penRing.Dispose()
Draw-OpenBook -g $g -cx 512 -cy 415 -scale 0.98 -color $softGold

$fFgAm = New-Object System.Drawing.Font("Ebrima", 36, [System.Drawing.FontStyle]::Bold)
$g.DrawString("አዳእ ወደዋእ", $fFgAm, $bWhite, 512, 626, $sfCenter)
$fFgAm.Dispose()

$fFgAr = New-Object System.Drawing.Font("Arial", 30, [System.Drawing.FontStyle]::Bold)
$g.DrawString("الداء والدواء", $fFgAr, $bSoftGold, 512, 694, $sfCenter)
$fFgAr.Dispose()

$bmp.Save((Join-Path $assetsDir "android-icon-foreground.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()

# 5. splash-icon.png (1024x1024 transparent)
Copy-Item (Join-Path $assetsDir "android-icon-foreground.png") (Join-Path $assetsDir "splash-icon.png") -Force

# 6. android-icon-monochrome.png (1024x1024 white silhouette)
$bmp = New-Object System.Drawing.Bitmap 1024, 1024, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$g.Clear([System.Drawing.Color]::Transparent)
Draw-RubElHizb -g $g -cx 512 -cy 440 -halfSize 120 -strokeColor $white -fillColor ([System.Drawing.Color]::FromArgb(0, 0, 0, 0)) -strokeWidth 10
Draw-OpenBook -g $g -cx 512 -cy 440 -scale 1.05 -color $white
$fMono = New-Object System.Drawing.Font("Ebrima", 34, [System.Drawing.FontStyle]::Bold)
$g.DrawString("አዳእ ወደዋእ", $fMono, $bWhite, 512, 665, $sfCenter)
$fMono.Dispose()
$bmp.Save((Join-Path $assetsDir "android-icon-monochrome.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()

# 7. favicon.png (192x192 resized from icon.png)
$srcIcon = [System.Drawing.Image]::FromFile((Join-Path $assetsDir "icon.png"))
$fav = New-Object System.Drawing.Bitmap 192, 192
$gf = [System.Drawing.Graphics]::FromImage($fav)
$gf.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$gf.DrawImage($srcIcon, 0, 0, 192, 192)
$fav.Save((Join-Path $assetsDir "favicon.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$gf.Dispose(); $fav.Dispose(); $srcIcon.Dispose()

$bSoftGold.Dispose(); $bGold.Dispose(); $bWhite.Dispose(); $bMuted.Dispose(); $sfCenter.Dispose()
Write-Output "Generated all 7 PNG assets in $assetsDir"
