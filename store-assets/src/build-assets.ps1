# Turns the rendered masters in store-assets/raw into the final Play Store graphics
# and the Android launcher / splash images. Run from the project root:
#   powershell -ExecutionPolicy Bypass -File store-assets\src\build-assets.ps1
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$raw = Join-Path $root 'store-assets\raw'
$store = Join-Path $root 'store-assets'
$res = Join-Path $root 'android\app\src\main\res'

function Save-Resized([string]$src, [string]$dst, [int]$w, [int]$h, [bool]$cover) {
    $img = [System.Drawing.Image]::FromFile($src)
    $bmp = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)
    if ($cover) {
        $s = [Math]::Max($w / $img.Width, $h / $img.Height)
        $dw = [int][Math]::Ceiling($img.Width * $s); $dh = [int][Math]::Ceiling($img.Height * $s)
        $dx = [int][Math]::Floor(($w - $dw) / 2); $dy = [int][Math]::Floor(($h - $dh) / 2)
        $g.DrawImage($img, $dx, $dy, $dw, $dh)
    } else {
        $g.DrawImage($img, 0, 0, $w, $h)
    }
    $g.Dispose(); $img.Dispose()
    $bmp.Save($dst, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "wrote $dst ($w x $h)"
}

# 1. Play Store graphics
# Play needs the icon as 512 x 512 RGB and the feature graphic as 1024 x 500 24-bit PNG (no alpha).
function Save-Rgb([string]$src, [string]$dst, [int]$w, [int]$h) {
    $img = [System.Drawing.Image]::FromFile($src)
    $bmp = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::White)
    $g.DrawImage($img, 0, 0, $w, $h)
    $g.Dispose(); $img.Dispose()
    $bmp.Save($dst, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "wrote $dst ($w x $h, 24-bit RGB)"
}
Save-Rgb (Join-Path $raw 'icon-full-512.png') (Join-Path $store 'play-icon-512.png') 512 512
Save-Rgb (Join-Path $raw 'feature-2048.png') (Join-Path $store 'play-feature-graphic.png') 1024 500

# 2. Legacy launcher icons + adaptive-framework foregrounds
$densities = [ordered]@{ 'mdpi' = 1; 'hdpi' = 1.5; 'xhdpi' = 2; 'xxhdpi' = 3; 'xxxhdpi' = 4 }
foreach ($d in $densities.Keys) {
    $k = $densities[$d]
    $dir = Join-Path $res "mipmap-$d"
    Save-Resized (Join-Path $raw 'icon-rounded-1024.png') (Join-Path $dir 'ic_launcher.png') ([int](48 * $k)) ([int](48 * $k)) $false
    Save-Resized (Join-Path $raw 'icon-round-1024.png')   (Join-Path $dir 'ic_launcher_round.png') ([int](48 * $k)) ([int](48 * $k)) $false
    Save-Resized (Join-Path $raw 'icon-fg-1024.png')      (Join-Path $dir 'ic_launcher_foreground.png') ([int](108 * $k)) ([int](108 * $k)) $false
}

# 3. Splash screens (portrait + landscape masters, centre-cropped to each density)
$splashes = @(
    @('drawable', 'splash-land.png', 480, 320),
    @('drawable-land-mdpi', 'splash-land.png', 480, 320),
    @('drawable-land-hdpi', 'splash-land.png', 800, 480),
    @('drawable-land-xhdpi', 'splash-land.png', 1280, 720),
    @('drawable-land-xxhdpi', 'splash-land.png', 1600, 960),
    @('drawable-land-xxxhdpi', 'splash-land.png', 1920, 1280),
    @('drawable-port-mdpi', 'splash-port.png', 320, 480),
    @('drawable-port-hdpi', 'splash-port.png', 480, 800),
    @('drawable-port-xhdpi', 'splash-port.png', 720, 1280),
    @('drawable-port-xxhdpi', 'splash-port.png', 960, 1600),
    @('drawable-port-xxxhdpi', 'splash-port.png', 1280, 1920)
)
foreach ($s in $splashes) {
    $dir = Join-Path $res $s[0]
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }
    Save-Resized (Join-Path $raw $s[1]) (Join-Path $dir 'splash.png') $s[2] $s[3] $true
}
Write-Host 'done'
