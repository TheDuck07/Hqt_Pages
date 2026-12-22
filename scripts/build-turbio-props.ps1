Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = 'Stop'
$srcDir = 'C:\Users\ducka\.gemini\antigravity\brain\bd0e9592-ea34-4db4-a928-015862658dbc\.user_uploaded'
$outBase = 'c:\Users\ducka\Documents\HolaQueTal\navidad\assets\esquiva-turbio'
$propsDir = Join-Path $outBase 'props'
New-Item -ItemType Directory -Force -Path $propsDir | Out-Null

# 1. Copy base map and erase the old text labels above each room
$mapSrc = Join-Path $srcDir 'media_1797896435455_4432f96d.jpg'
$mapOut = Join-Path $outBase 'map-base.png'
$mapBmp = [System.Drawing.Bitmap]::new($mapSrc)
$mw = $mapBmp.Width
$mh = $mapBmp.Height
$g = [System.Drawing.Graphics]::FromImage($mapBmp)
$bgColor = $mapBmp.GetPixel(5, 5)
$brush = [System.Drawing.SolidBrush]::new($bgColor)
# Erase old labels ("Arcade", "Cumpleaños", "Garaje de autos", "Almacen", "CUARTO NAVIDEÑO", "Biblioteca")
# Using proportional rects so it works at any resolution
$eraseRects = @(
  @(0.05, 0.05, 0.30, 0.055),
  @(0.05, 0.365, 0.30, 0.04),
  @(0.05, 0.66, 0.30, 0.04),
  @(0.65, 0.05, 0.30, 0.055),
  @(0.65, 0.35, 0.30, 0.04),
  @(0.65, 0.66, 0.30, 0.04)
)
foreach ($r in $eraseRects) {
  $g.FillRectangle($brush, [int]($r[0]*$mw), [int]($r[1]*$mh), [int]($r[2]*$mw), [int]($r[3]*$mh))
}
$brush.Dispose()
$g.Dispose()
$mapBmp.Save($mapOut, [System.Drawing.Imaging.ImageFormat]::Png)
$mapBmp.Dispose()
Write-Output "MAP_SAVED: ${mw}x${mh} -> $mapOut"

# 2. Process the 6 prop sheets into transparent PNGs + row/col cell atlases
$sheets = @(
  @{ name = 'servers';      file = 'media_1797896435469_de90c4d0.jpg'; rows = 3; cols = @(6, 6, 8); desat = $true },
  @{ name = 'roleo';        file = 'media_1797896435478_e67a5744.jpg'; rows = 5; cols = @(5, 5, 6, 6, 5); desat = $true },
  @{ name = 'mute_barric';  file = 'media_1797896435496_871ed079.jpg'; rows = 4; cols = @(6, 6, 6, 6); desat = $true },
  @{ name = 'awards_econ';  file = 'media_1797896435507_ebb50e29.jpg'; rows = 3; cols = @(7, 7, 7); desat = $true },
  @{ name = 'general';      file = 'media_1797896435521_18895969.jpg'; rows = 5; cols = @(5, 5, 5, 5, 5); desat = $true },
  @{ name = 'musica';       file = 'media_1797896435536_65762f84.jpg'; rows = 4; cols = @(6, 6, 6, 6); desat = $true }
)

$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

foreach ($sh in $sheets) {
  $inPath = Join-Path $srcDir $sh.file
  $srcImg = [System.Drawing.Bitmap]::new($inPath)
  $w = $srcImg.Width
  $h = $srcImg.Height

  # Create 32bpp ARGB bitmap
  $dst = [System.Drawing.Bitmap]::new($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $gd = [System.Drawing.Graphics]::FromImage($dst)
  $gd.DrawImage($srcImg, 0, 0, $w, $h)
  $gd.Dispose()
  $srcImg.Dispose()

  $rect = [System.Drawing.Rectangle]::new(0, 0, $w, $h)
  $bmpData = $dst.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadWrite, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $stride = $bmpData.Stride
  $bytes = [byte[]]::new($stride * $h)
  [System.Runtime.InteropServices.Marshal]::Copy($bmpData.Scan0, $bytes, 0, $bytes.Length)

  # Sample background color from top-left pixel
  $bgB = [int]$bytes[0]
  $bgG = [int]$bytes[1]
  $bgR = [int]$bytes[2]

  # Flood-fill transparent from all 4 edges + grid seams (so isolated dark interiors stay solid!)
  $visited = [bool[]]::new($w * $h)
  $queue = [System.Collections.Generic.Queue[int]]::new()

  $tryPush = {
    param([int]$px, [int]$py)
    if ($px -lt 0 -or $px -ge $w -or $py -lt 0 -or $py -ge $h) { return }
    $idx = $py * $w + $px
    if ($visited[$idx]) { return }
    $off = $py * $stride + $px * 4
    $db = [Math]::Abs([int]$bytes[$off] - $bgB)
    $dg = [Math]::Abs([int]$bytes[$off + 1] - $bgG)
    $dr = [Math]::Abs([int]$bytes[$off + 2] - $bgR)
    if (($dr + $dg + $db) -le 48 -and $dr -le 22 -and $dg -le 22 -and $db -le 22) {
      $visited[$idx] = $true
      $queue.Enqueue($idx)
    }
  }

  for ($x = 0; $x -lt $w; $x++) {
    & $tryPush $x 0
    & $tryPush $x ($h - 1)
  }
  for ($y = 0; $y -lt $h; $y++) {
    & $tryPush 0 $y
    & $tryPush ($w - 1) $y
  }

  while ($queue.Count -gt 0) {
    $cur = $queue.Dequeue()
    $cx = $cur % $w
    $cy = [int](($cur - $cx) / $w)
    $off = $cy * $stride + $cx * 4
    $bytes[$off + 3] = 0

    if ($cx -gt 0) {
      $n = $cur - 1
      if (-not $visited[$n]) {
        $no = $cy * $stride + ($cx - 1) * 4
        $dr = [Math]::Abs([int]$bytes[$no + 2] - $bgR)
        $dg = [Math]::Abs([int]$bytes[$no + 1] - $bgG)
        $db = [Math]::Abs([int]$bytes[$no] - $bgB)
        if (($dr + $dg + $db) -le 48 -and $dr -le 22 -and $dg -le 22 -and $db -le 22) { $visited[$n] = $true; $queue.Enqueue($n) }
      }
    }
    if ($cx + 1 -lt $w) {
      $n = $cur + 1
      if (-not $visited[$n]) {
        $no = $cy * $stride + ($cx + 1) * 4
        $dr = [Math]::Abs([int]$bytes[$no + 2] - $bgR)
        $dg = [Math]::Abs([int]$bytes[$no + 1] - $bgG)
        $db = [Math]::Abs([int]$bytes[$no] - $bgB)
        if (($dr + $dg + $db) -le 48 -and $dr -le 22 -and $dg -le 22 -and $db -le 22) { $visited[$n] = $true; $queue.Enqueue($n) }
      }
    }
    if ($cy -gt 0) {
      $n = $cur - $w
      if (-not $visited[$n]) {
        $no = ($cy - 1) * $stride + $cx * 4
        $dr = [Math]::Abs([int]$bytes[$no + 2] - $bgR)
        $dg = [Math]::Abs([int]$bytes[$no + 1] - $bgG)
        $db = [Math]::Abs([int]$bytes[$no] - $bgB)
        if (($dr + $dg + $db) -le 48 -and $dr -le 22 -and $dg -le 22 -and $db -le 22) { $visited[$n] = $true; $queue.Enqueue($n) }
      }
    }
    if ($cy + 1 -lt $h) {
      $n = $cur + $w
      if (-not $visited[$n]) {
        $no = ($cy + 1) * $stride + $cx * 4
        $dr = [Math]::Abs([int]$bytes[$no + 2] - $bgR)
        $dg = [Math]::Abs([int]$bytes[$no + 1] - $bgG)
        $db = [Math]::Abs([int]$bytes[$no] - $bgB)
        if (($dr + $dg + $db) -le 48 -and $dr -le 22 -and $dg -le 22 -and $db -le 22) { $visited[$n] = $true; $queue.Enqueue($n) }
      }
    }
  }

  # Optional subtle monochrome B&W grading for cohesive abandoned horror tone
  if ($sh.desat) {
    for ($y = 0; $y -lt $h; $y++) {
      $rowOff = $y * $stride
      for ($x = 0; $x -lt $w; $x++) {
        $o = $rowOff + $x * 4
        if ($bytes[$o + 3] -eq 0) { continue }
        $b = [int]$bytes[$o]
        $gVal = [int]$bytes[$o + 1]
        $rVal = [int]$bytes[$o + 2]
        $lum = [int](0.299 * $rVal + 0.587 * $gVal + 0.114 * $b)
        # Keep crisp monochrome with 8% cold tint for eerie depth
        $nr = [Math]::Min(255, [Math]::Max(0, [int]($lum * 0.96 + $rVal * 0.04)))
        $ng = [Math]::Min(255, [Math]::Max(0, [int]($lum * 0.97 + $gVal * 0.03)))
        $nb = [Math]::Min(255, [Math]::Max(0, [int]($lum * 0.99 + $b * 0.03)))
        $bytes[$o] = [byte]$nb
        $bytes[$o + 1] = [byte]$ng
        $bytes[$o + 2] = [byte]$nr
      }
    }
  }

  [System.Runtime.InteropServices.Marshal]::Copy($bytes, 0, $bmpData.Scan0, $bytes.Length)
  $dst.UnlockBits($bmpData)

  # Compute tight bounding boxes per (row, col) cell
  $frames = @()
  $rowH = $h / [double]$sh.rows
  for ($r = 0; $r -lt $sh.rows; $r++) {
    $cCount = $sh.cols[$r]
    $colW = $w / [double]$cCount
    $ry0 = [int][Math]::Floor($r * $rowH)
    $ry1 = [int][Math]::Min($h - 1, [Math]::Ceiling(($r + 1) * $rowH) - 1)
    for ($c = 0; $c -lt $cCount; $c++) {
      $cx0 = [int][Math]::Floor($c * $colW)
      $cx1 = [int][Math]::Min($w - 1, [Math]::Ceiling(($c + 1) * $colW) - 1)
      $minX = $cx1; $maxX = $cx0; $minY = $ry1; $maxY = $ry0; $found = $false
      for ($yy = $ry0; $yy -le $ry1; $yy++) {
        $ro = $yy * $stride
        for ($xx = $cx0; $xx -le $cx1; $xx++) {
          if ($bytes[$ro + $xx * 4 + 3] -gt 20) {
            if ($xx -lt $minX) { $minX = $xx }
            if ($xx -gt $maxX) { $maxX = $xx }
            if ($yy -lt $minY) { $minY = $yy }
            if ($yy -gt $maxY) { $maxY = $yy }
            $found = $true
          }
        }
      }
      if ($found) {
        $frames += [ordered]@{
          id = "$($sh.name)_r${r}_c${c}"
          row = $r
          col = $c
          x = $minX
          y = $minY
          w = ($maxX - $minX + 1)
          h = ($maxY - $minY + 1)
        }
      }
    }
  }

  $outPng = Join-Path $propsDir "$($sh.name).png"
  $outJson = Join-Path $propsDir "$($sh.name).atlas.json"
  $dst.Save($outPng, [System.Drawing.Imaging.ImageFormat]::Png)
  $dst.Dispose()

  $json = ($frames | ConvertTo-Json -Depth 4)
  [System.IO.File]::WriteAllText($outJson, $json, $utf8NoBom)
  Write-Output "SHEET_OK: $($sh.name) (${w}x${h}) -> $($frames.Count) frames"
}
