<#
  extract-unbeatable-stages.ps1
  Extracts & web-optimizes all Psych Engine stage backgrounds for Unbeatable
  into assets/fnf-unbeatable/bg/ (total < 2.5 MB).
#>
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$beatus = (Resolve-Path 'juegos\PsychEngine\mods\Unbeatable\images\beatus').Path
$bgOut  = Join-Path (Get-Location).Path 'assets\fnf-unbeatable\bg'
New-Item -ItemType Directory -Force -Path $bgOut | Out-Null

# Small static images copied directly
$direct = @{
  'Sys\Bar.png'         = 'sys_bar.png'
  'vcrshit.png'         = 'vcr.png'
  'Dog\ecenario.png'    = 'dog_ground.png'
  'Dog\tree.png'        = 'dog_tree.png'
  'Dog\arbust.png'      = 'dog_bush.png'
  'Dog\3sam.png'        = 'dog_3sam.png'
  'Dog\bote.png'        = 'dog_bote.png'
  'Bowser\blocks.png'   = 'bowser_blocks.png'
}
foreach ($k in $direct.Keys) {
  $src = Join-Path $beatus $k
  if (Test-Path $src) { Copy-Item -Force $src (Join-Path $bgOut $direct[$k]) }
}

# Resize Bowser/blocks-top.png to max 1280px wide
function Resize-Png {
  param([string]$SrcPath, [string]$DstPath, [int]$MaxW)
  $src = [System.Drawing.Bitmap]::FromFile($SrcPath)
  $scale = [Math]::Min(1.0, $MaxW / [double]$src.Width)
  $dw = [int][Math]::Round($src.Width * $scale)
  $dh = [int][Math]::Round($src.Height * $scale)
  $dst = New-Object System.Drawing.Bitmap($dw, $dh, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($dst)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.DrawImage($src, 0, 0, $dw, $dh)
  $dst.Save($DstPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $dst.Dispose(); $src.Dispose()
  Write-Output ("Resized {0} -> {1}x{2} ({3} KB)" -f (Split-Path $DstPath -Leaf), $dw, $dh, [Math]::Round((Get-Item $DstPath).Length / 1KB))
}

Resize-Png (Join-Path $beatus 'Bowser\blocks-top.png') (Join-Path $bgOut 'bowser_top.png') 1280

# Extract animated Sparrow background strips (up to 4 evenly sampled frames, web-sized)
function Export-AnimatedBg {
  param([string]$Id, [string]$ImgRel, [string]$XmlRel, [int]$TargetW = 900, [int]$MaxFrames = 4)
  $imgPath = Join-Path $beatus $ImgRel
  $xmlPath = Join-Path $beatus $XmlRel
  [xml]$xml = Get-Content $xmlPath
  $subs = @($xml.TextureAtlas.SubTexture)
  if ($subs.Count -eq 0) { return }

  $take = [Math]::Min($MaxFrames, $subs.Count)
  $frames = @()
  for ($i = 0; $i -lt $take; $i++) {
    $idx = if ($take -eq 1) { 0 } else { [int][Math]::Floor($i * ($subs.Count - 1) / ($take - 1)) }
    $st = $subs[$idx]
    $sw = [int]$st.width; $sh = [int]$st.height
    $scale = [Math]::Min(1.0, $TargetW / [double][Math]::Max(1, $sw))
    $dw = [Math]::Max(1, [int][Math]::Round($sw * $scale))
    $dh = [Math]::Max(1, [int][Math]::Round($sh * $scale))
    $frames += [PSCustomObject]@{ sx=[int]$st.x; sy=[int]$st.y; sw=$sw; sh=$sh; dw=$dw; dh=$dh; dx=0; dy=0 }
  }

  $totalW = 0; $maxH = 0
  foreach ($f in $frames) {
    $f.dx = $totalW
    $totalW += $f.dw
    if ($f.dh -gt $maxH) { $maxH = $f.dh }
  }

  $src = [System.Drawing.Bitmap]::FromFile($imgPath)
  $dst = New-Object System.Drawing.Bitmap($totalW, $maxH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($dst)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  foreach ($f in $frames) {
    $g.DrawImage($src, (New-Object System.Drawing.Rectangle($f.dx, 0, $f.dw, $f.dh)), (New-Object System.Drawing.Rectangle($f.sx, $f.sy, $f.sw, $f.sh)), [System.Drawing.GraphicsUnit]::Pixel)
  }
  $outPng = Join-Path $bgOut "$Id.png"
  $outJson = Join-Path $bgOut "$Id.atlas.json"
  $dst.Save($outPng, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $dst.Dispose(); $src.Dispose()

  $arr = @($frames | ForEach-Object { @{ x=$_.dx; y=0; w=$_.dw; h=$_.dh } })
  $json = (@{ id=$Id; image="$Id.png"; frames=$arr } | ConvertTo-Json -Depth 5)
  [System.IO.File]::WriteAllText($outJson, $json, [System.Text.UTF8Encoding]::new($false))
  Write-Output ("Exported BG {0} -> {1}x{2} ({3} KB, {4} frames)" -f $Id, $totalW, $maxH, [Math]::Round((Get-Item $outPng).Length / 1KB), $take)
}

Export-AnimatedBg -Id 'sys_static'  -ImgRel 'Sys\Static.png'       -XmlRel 'Sys\Static.xml'       -TargetW 820 -MaxFrames 4
Export-AnimatedBg -Id 'ycbu'        -ImgRel 'YOUCANNOTBEATUS.png'  -XmlRel 'YOUCANNOTBEATUS.xml'  -TargetW 860 -MaxFrames 4
Export-AnimatedBg -Id 'bowser_lava' -ImgRel 'Bowser\lava.png'      -XmlRel 'Bowser\lava.xml'      -TargetW 640 -MaxFrames 4

Write-Output 'STAGE_BGS_READY'
