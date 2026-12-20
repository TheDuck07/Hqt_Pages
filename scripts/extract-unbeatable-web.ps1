<#
  extract-unbeatable-web.ps1
  Extracts ONLY the Unbeatable song assets from juegos/PsychEngine/mods/Unbeatable
  into assets/fnf-unbeatable/ and repacks the huge 8K character sheets into fast web-ready
  PNG sprite strips + JSON atlases (<1 MB each).
#>
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$modRoot = (Resolve-Path 'juegos\PsychEngine\mods\Unbeatable').Path
$outRoot = Join-Path (Get-Location).Path 'assets\fnf-unbeatable'
New-Item -ItemType Directory -Force -Path $outRoot | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $outRoot 'chars') | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $outRoot 'icons') | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $outRoot 'sounds') | Out-Null

# 1. Copy chart, events, audio, noteskin, icons & intro sounds
Copy-Item -Force (Join-Path $modRoot 'data\unbeatable\unbeatable-VIP.json') (Join-Path $outRoot 'chart.json')
Copy-Item -Force (Join-Path $modRoot 'data\unbeatable\events.json')         (Join-Path $outRoot 'events.json')
Copy-Item -Force (Join-Path $modRoot 'songs\unbeatable\Inst.ogg')           (Join-Path $outRoot 'Inst.ogg')
Copy-Item -Force (Join-Path $modRoot 'songs\unbeatable\voices.ogg')         (Join-Path $outRoot 'voices.ogg')
Copy-Item -Force (Join-Path $modRoot 'images\noteSkins\NOTE_assets.png')    (Join-Path $outRoot 'NOTE_assets.png')
Copy-Item -Force (Join-Path $modRoot 'images\noteSkins\NOTE_assets.xml')    (Join-Path $outRoot 'NOTE_assets.xml')

foreach ($ic in @('icon-sys.png','icon-bfcommercial.png','icon-bowser.png','icon-hunt.png')) {
  $p = Join-Path $modRoot "images\icons\$ic"
  if (Test-Path $p) { Copy-Item -Force $p (Join-Path $outRoot "icons\$ic") }
}
foreach ($snd in @('intro3.ogg','intro2.ogg','intro1.ogg','introGo.ogg')) {
  $p = Join-Path $modRoot "sounds\$snd"
  if (Test-Path $p) { Copy-Item -Force $p (Join-Path $outRoot "sounds\$snd") }
}

# 2. Repack huge 8K character sheets into crisp web-sized sprite sheets (max frame height 260px, 4 frames/anim)
function Export-CompactCharacter {
  param(
    [string]$Id,
    [string]$ImgFile,
    [string]$XmlFile,
    [hashtable]$AnimPrefixes,
    [int]$TargetH = 260
  )
  $imgPath = Join-Path $modRoot "images\characters\$ImgFile"
  $xmlPath = Join-Path $modRoot "images\characters\$XmlFile"
  [xml]$xml = Get-Content $xmlPath
  $subs = $xml.TextureAtlas.SubTexture

  $picked = @{}
  $allFrames = New-Object System.Collections.ArrayList

  foreach ($animName in @('idle','left','down','up','right')) {
    $prefix = $AnimPrefixes[$animName]
    $matches = @($subs | Where-Object { ($_.name -replace '\d+$','') -eq $prefix })
    if ($matches.Count -eq 0) { continue }
    # Sample up to 4 evenly spaced frames per animation
    $maxTake = [Math]::Min(4, $matches.Count)
    $list = @()
    for ($i = 0; $i -lt $maxTake; $i++) {
      $idx = if ($maxTake -eq 1) { 0 } else { [int][Math]::Floor($i * ($matches.Count - 1) / ($maxTake - 1)) }
      $st = $matches[$idx]
      $sw = [int]$st.width
      $sh = [int]$st.height
      $scale = [Math]::Min(1.0, $TargetH / [double][Math]::Max(1, $sh))
      $dw = [Math]::Max(1, [int][Math]::Round($sw * $scale))
      $dh = [Math]::Max(1, [int][Math]::Round($sh * $scale))
      $item = [PSCustomObject]@{
        anim = $animName
        sx = [int]$st.x; sy = [int]$st.y; sw = $sw; sh = $sh
        dw = $dw; dh = $dh
        dx = 0; dy = 0
      }
      [void]$allFrames.Add($item)
      $list += $item
    }
    $picked[$animName] = $list
  }

  # Pack into a horizontal strip with 4px padding
  $pad = 4
  $totalW = $pad
  $maxH = 0
  foreach ($f in $allFrames) {
    $f.dx = $totalW
    $f.dy = $pad
    $totalW += $f.dw + $pad
    if ($f.dh -gt $maxH) { $maxH = $f.dh }
  }
  $totalH = $maxH + $pad * 2

  $srcBmp = [System.Drawing.Bitmap]::FromFile($imgPath)
  $dstBmp = New-Object System.Drawing.Bitmap($totalW, $totalH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($dstBmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.Clear([System.Drawing.Color]::Transparent)

  foreach ($f in $allFrames) {
    $srcRect = New-Object System.Drawing.Rectangle($f.sx, $f.sy, $f.sw, $f.sh)
    $dstRect = New-Object System.Drawing.Rectangle($f.dx, $f.dy, $f.dw, $f.dh)
    $g.DrawImage($srcBmp, $dstRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
  }

  $outPng = Join-Path $outRoot "chars\$Id.png"
  $outJson = Join-Path $outRoot "chars\$Id.atlas.json"
  $dstBmp.Save($outPng, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $dstBmp.Dispose(); $srcBmp.Dispose()

  $animOut = @{}
  foreach ($k in $picked.Keys) {
    $animOut[$k] = @($picked[$k] | ForEach-Object { @{ x = $_.dx; y = $_.dy; w = $_.dw; h = $_.dh } })
  }
  $atlasObj = @{ id = $Id; image = "$Id.png"; width = $totalW; height = $totalH; animations = $animOut }
  $jsonStr = $atlasObj | ConvertTo-Json -Depth 6
  [System.IO.File]::WriteAllText($outJson, $jsonStr, [System.Text.UTF8Encoding]::new($false))
  $kb = [Math]::Round((Get-Item $outPng).Length / 1KB)
  Write-Output "Exported $Id -> ${totalW}x${totalH} (${kb} KB)"
}

Export-CompactCharacter -Id 'mrSYS'  -ImgFile 'YouCannotBeatUS_SuitGuy_Assets.png' -XmlFile 'YouCannotBeatUS_SuitGuy_Assets.xml' -AnimPrefixes @{ idle='Idle'; left='Left'; down='Down'; up='Up'; right='Right' } -TargetH 270
Export-CompactCharacter -Id 'bf'     -ImgFile 'YouCannotBeatUS_BF_Assets.png'      -XmlFile 'YouCannotBeatUS_BF_Assets.xml'      -AnimPrefixes @{ idle='BF idle dance'; left='BF NOTE LEFT'; down='BF NOTE DOWN'; up='BF NOTE UP'; right='BF NOTE RIGHT' } -TargetH 230
Export-CompactCharacter -Id 'dog'    -ImgFile 'YouCannotBeatUS_DuckHunt.png'       -XmlFile 'YouCannotBeatUS_DuckHunt.xml'       -AnimPrefixes @{ idle='Idle'; left='Left'; down='Down'; up='Up'; right='Right' } -TargetH 250
Export-CompactCharacter -Id 'bowser' -ImgFile 'YouCannotBeatUS_Bowser_Asset.png'   -XmlFile 'YouCannotBeatUS_Bowser_Asset.xml'   -AnimPrefixes @{ idle='Idle'; left='Left'; down='Down'; up='Up'; right='Right' } -TargetH 275

Write-Output 'UNBEATABLE_WEB_ASSETS_READY'
