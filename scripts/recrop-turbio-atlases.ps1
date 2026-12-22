Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'

$propsDir = 'c:\Users\ducka\Documents\HolaQueTal\navidad\assets\esquiva-turbio\props'
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

$sheetSpecs = @(
  @{ name = 'servers';     expectedRows = 3; mergePad = 14 },
  @{ name = 'roleo';       expectedRows = 5; mergePad = 12 },
  @{ name = 'mute_barric'; expectedRows = 4; mergePad = 14 },
  @{ name = 'awards_econ'; expectedRows = 3; mergePad = 14 },
  @{ name = 'general';     expectedRows = 5; mergePad = 12 },
  @{ name = 'musica';      expectedRows = 4; mergePad = 14 }
)

foreach ($spec in $sheetSpecs) {
  $name = $spec.name
  $pngPath = Join-Path $propsDir "$name.png"
  $bmp = [System.Drawing.Bitmap]::new($pngPath)
  $w = $bmp.Width
  $h = $bmp.Height

  $rect = [System.Drawing.Rectangle]::new(0, 0, $w, $h)
  $bd = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $stride = $bd.Stride
  $bytes = [byte[]]::new($stride * $h)
  [System.Runtime.InteropServices.Marshal]::Copy($bd.Scan0, $bytes, 0, $bytes.Length)
  $bmp.UnlockBits($bd)
  $bmp.Dispose()

  # Downsample mask by 4x for ultra-fast connected components
  $step = 4
  $gw = [int][Math]::Ceiling($w / [double]$step)
  $gh = [int][Math]::Ceiling($h / [double]$step)
  $mask = [bool[]]::new($gw * $gh)

  for ($gy = 0; $gy -lt $gh; $gy++) {
    $y0 = $gy * $step
    $y1 = [Math]::Min($h - 1, $y0 + $step - 1)
    for ($gx = 0; $gx -lt $gw; $gx++) {
      $x0 = $gx * $step
      $x1 = [Math]::Min($w - 1, $x0 + $step - 1)
      $solid = $false
      for ($yy = $y0; $yy -le $y1 -and -not $solid; $yy++) {
        $ro = $yy * $stride
        for ($xx = $x0; $xx -le $x1; $xx++) {
          if ($bytes[$ro + $xx * 4 + 3] -gt 28) { $solid = $true; break }
        }
      }
      if ($solid) { $mask[$gy * $gw + $gx] = $true }
    }
  }

  # Dilate mask by 2 grid cells (8px) so tiny nearby debris/cables stay attached to their prop
  $dil = [bool[]]::new($gw * $gh)
  $dr = 2
  for ($gy = 0; $gy -lt $gh; $gy++) {
    for ($gx = 0; $gx -lt $gw; $gx++) {
      if (-not $mask[$gy * $gw + $gx]) { continue }
      $ya = [Math]::Max(0, $gy - $dr); $yb = [Math]::Min($gh - 1, $gy + $dr)
      $xa = [Math]::Max(0, $gx - $dr); $xb = [Math]::Min($gw - 1, $gx + $dr)
      for ($yy = $ya; $yy -le $yb; $yy++) {
        $rowI = $yy * $gw
        for ($xx = $xa; $xx -le $xb; $xx++) { $dil[$rowI + $xx] = $true }
      }
    }
  }

  # Connected components on dilated grid
  $vis = [bool[]]::new($gw * $gh)
  $boxes = [System.Collections.Generic.List[hashtable]]::new()
  $q = [System.Collections.Generic.Queue[int]]::new()

  for ($i = 0; $i -lt $dil.Length; $i++) {
    if (-not $dil[$i] -or $vis[$i]) { continue }
    $vis[$i] = $true
    $q.Enqueue($i)
    $minX = $gw; $maxX = 0; $minY = $gh; $maxY = 0; $cnt = 0
    while ($q.Count -gt 0) {
      $cur = $q.Dequeue()
      $cx = $cur % $gw
      $cy = [int](($cur - $cx) / $gw)
      if ($mask[$cur]) {
        $cnt++
        if ($cx -lt $minX) { $minX = $cx }
        if ($cx -gt $maxX) { $maxX = $cx }
        if ($cy -lt $minY) { $minY = $cy }
        if ($cy -gt $maxY) { $maxY = $cy }
      }
      if ($cx -gt 0) { $n = $cur - 1; if ($dil[$n] -and -not $vis[$n]) { $vis[$n] = $true; $q.Enqueue($n) } }
      if ($cx + 1 -lt $gw) { $n = $cur + 1; if ($dil[$n] -and -not $vis[$n]) { $vis[$n] = $true; $q.Enqueue($n) } }
      if ($cy -gt 0) { $n = $cur - $gw; if ($dil[$n] -and -not $vis[$n]) { $vis[$n] = $true; $q.Enqueue($n) } }
      if ($cy + 1 -lt $gh) { $n = $cur + $gw; if ($dil[$n] -and -not $vis[$n]) { $vis[$n] = $true; $q.Enqueue($n) } }
    }
    if ($cnt -lt 12) { continue }
    $boxes.Add(@{
      x0 = [Math]::Max(0, $minX * $step - 2)
      y0 = [Math]::Max(0, $minY * $step - 2)
      x1 = [Math]::Min($w - 1, ($maxX + 1) * $step + 2)
      y1 = [Math]::Min($h - 1, ($maxY + 1) * $step + 2)
      area = $cnt
    })
  }

  # Merge any small boxes (area < 180) into nearest larger box within 45px, or overlapping boxes
  $changed = $true
  while ($changed) {
    $changed = $false
    for ($a = 0; $a -lt $boxes.Count; $a++) {
      for ($b = $a + 1; $b -lt $boxes.Count; $b++) {
        $ba = $boxes[$a]; $bb = $boxes[$b]
        $pad = if ([Math]::Min($ba.area, $bb.area) -lt 160) { 32 } else { 4 }
        $overlap = ($ba.x0 - $pad -le $bb.x1) -and ($ba.x1 + $pad -ge $bb.x0) -and ($ba.y0 - $pad -le $bb.y1) -and ($ba.y1 + $pad -ge $bb.y0)
        if ($overlap) {
          $ba.x0 = [Math]::Min($ba.x0, $bb.x0)
          $ba.y0 = [Math]::Min($ba.y0, $bb.y0)
          $ba.x1 = [Math]::Max($ba.x1, $bb.x1)
          $ba.y1 = [Math]::Max($ba.y1, $bb.y1)
          $ba.area = $ba.area + $bb.area
          $boxes.RemoveAt($b)
          $changed = $true
          break
        }
      }
      if ($changed) { break }
    }
  }

  # Filter out tiny stray noise specs (< 26x26px)
  $clean = @($boxes | Where-Object { ($_.x1 - $_.x0) -ge 28 -and ($_.y1 - $_.y0) -ge 28 })

  # Cluster into rows by center Y
  $sortedByY = $clean | Sort-Object { ($_.y0 + $_.y1) / 2 }
  $rowsList = [System.Collections.Generic.List[object]]::new()
  foreach ($bx in $sortedByY) {
    $cy = ($bx.y0 + $bx.y1) / 2.0
    $placed = $false
    foreach ($row in $rowsList) {
      if ([Math]::Abs($cy - $row.avgY) -lt ($h / ($spec.expectedRows * 2.1))) {
        $row.items.Add($bx)
        $row.avgY = ($row.items | ForEach-Object { ($_.y0 + $_.y1) / 2.0 } | Measure-Object -Average).Average
        $placed = $true
        break
      }
    }
    if (-not $placed) {
      $l = [System.Collections.Generic.List[hashtable]]::new()
      $l.Add($bx)
      $rowsList.Add(@{ avgY = $cy; items = $l })
    }
  }

  # Sort rows top-to-bottom, and within each row left-to-right
  $frames = @()
  $rIdx = 0
  $rowSummary = @()
  foreach ($row in ($rowsList | Sort-Object { $_.avgY })) {
    $colItems = $row.items | Sort-Object { $_.x0 }
    $cIdx = 0
    foreach ($bx in $colItems) {
      $frames += [ordered]@{
        id = "${name}_r${rIdx}_c${cIdx}"
        row = $rIdx
        col = $cIdx
        x = [int]$bx.x0
        y = [int]$bx.y0
        w = [int]($bx.x1 - $bx.x0 + 1)
        h = [int]($bx.y1 - $bx.y0 + 1)
      }
      $cIdx++
    }
    $rowSummary += "r${rIdx}:$cIdx"
    $rIdx++
  }

  $outJson = Join-Path $propsDir "$name.atlas.json"
  [System.IO.File]::WriteAllText($outJson, ($frames | ConvertTo-Json -Depth 4), $utf8NoBom)
  Write-Output ("RECROP_OK: {0} -> {1} frames ({2})" -f $name, $frames.Count, ($rowSummary -join ', '))
}
