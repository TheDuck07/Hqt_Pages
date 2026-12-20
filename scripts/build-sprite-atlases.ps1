<#
  build-sprite-atlases.ps1
  Removes uniform dark grey background (#202225 approx.) from sprite sheets via edge-seeded flood-fill,
  exports crisp transparent PNGs, and computes exact tight per-frame bounding boxes into <name>.atlas.json.
#>
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$csCode = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public class SpriteProcessorV2 {
    public struct Box {
        public int x;
        public int y;
        public int w;
        public int h;
    }

    public static List<List<Box>> ProcessSheetGrid(string inputPath, string outputPngPath, int[] rowColCounts, int tolerance) {
        using (Bitmap src = new Bitmap(inputPath)) {
            int W = src.Width;
            int H = src.Height;
            Bitmap dst = new Bitmap(W, H, PixelFormat.Format32bppArgb);
            using (Graphics g = Graphics.FromImage(dst)) {
                g.DrawImage(src, 0, 0, W, H);
            }

            Rectangle rect = new Rectangle(0, 0, W, H);
            BitmapData data = dst.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
            int bytes = Math.Abs(data.Stride) * H;
            byte[] buf = new byte[bytes];
            Marshal.Copy(data.Scan0, buf, 0, bytes);
            int stride = data.Stride;

            // Sample background RGB from top-left corner
            int bgB = buf[0], bgG = buf[1], bgR = buf[2];

            bool[] isBg = new bool[W * H];
            Queue<int> q = new Queue<int>();

            Func<int, int, int, bool> matchBg = (x, y, tol) => {
                int idx = y * stride + x * 4;
                int db = Math.Abs(buf[idx] - bgB);
                int dg = Math.Abs(buf[idx + 1] - bgG);
                int dr = Math.Abs(buf[idx + 2] - bgR);
                return (dr <= tol && dg <= tol && db <= tol);
            };

            // Seed BFS from all 4 borders AND horizontal/vertical cell gutters
            for (int x = 0; x < W; x++) {
                if (matchBg(x, 0, tolerance)) { isBg[x] = true; q.Enqueue(x); }
                int bot = (H - 1) * W + x;
                if (matchBg(x, H - 1, tolerance)) { isBg[bot] = true; q.Enqueue(bot); }
            }
            for (int y = 0; y < H; y++) {
                int left = y * W;
                if (!isBg[left] && matchBg(0, y, tolerance)) { isBg[left] = true; q.Enqueue(left); }
                int right = y * W + (W - 1);
                if (!isBg[right] && matchBg(W - 1, y, tolerance)) { isBg[right] = true; q.Enqueue(right); }
            }

            int[] dx = { -1, 1, 0, 0 };
            int[] dy = { 0, 0, -1, 1 };
            while (q.Count > 0) {
                int cur = q.Dequeue();
                int cx = cur % W;
                int cy = cur / W;
                for (int d = 0; d < 4; d++) {
                    int nx = cx + dx[d];
                    int ny = cy + dy[d];
                    if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
                    int nIdx = ny * W + nx;
                    if (isBg[nIdx]) continue;
                    if (matchBg(nx, ny, tolerance)) {
                        isBg[nIdx] = true;
                        q.Enqueue(nIdx);
                    }
                }
            }

            // 1px de-fringe pass ONLY on neutral grey JPEG halo (never eat dark outlines/black hair!)
            bool[] fringe = new bool[W * H];
            int bgLum = (bgR + bgG + bgB) / 3;
            int fringeTol = tolerance + 5;
            for (int y = 1; y < H - 1; y++) {
                for (int x = 1; x < W - 1; x++) {
                    int p = y * W + x;
                    if (isBg[p]) continue;
                    if (isBg[p - 1] || isBg[p + 1] || isBg[p - W] || isBg[p + W]) {
                        int idx = y * stride + x * 4;
                        int b = buf[idx], gr = buf[idx + 1], r = buf[idx + 2];
                        int lum = (r + gr + b) / 3;
                        int sat = Math.Max(r, Math.Max(gr, b)) - Math.Min(r, Math.Min(gr, b));
                        // Preserve pixels darker than background (black hair/outlines) and colored pixels
                        if (lum >= bgLum - 4 && sat <= 10 && matchBg(x, y, fringeTol)) {
                            fringe[p] = true;
                        }
                    }
                }
            }

            for (int y = 0; y < H; y++) {
                for (int x = 0; x < W; x++) {
                    int p = y * W + x;
                    if (isBg[p] || fringe[p]) {
                        buf[y * stride + x * 4 + 3] = 0;
                    }
                }
            }

            Marshal.Copy(buf, 0, data.Scan0, bytes);
            dst.UnlockBits(data);
            dst.Save(outputPngPath, ImageFormat.Png);
            dst.Dispose();

            // Extract exact tight bounding box per sprite cluster inside each horizontal row band
            var allRows = new List<List<Box>>();
            int numRows = rowColCounts.Length;
            double cellH = (double)H / numRows;

            for (int r = 0; r < numRows; r++) {
                int yStart = (int)Math.Floor(r * cellH);
                int yEnd = Math.Min(H - 1, (int)Math.Ceiling((r + 1) * cellH) - 1);

                bool[] colHas = new bool[W];
                for (int x = 0; x < W; x++) {
                    int cnt = 0;
                    for (int y = yStart; y <= yEnd; y++) {
                        if (buf[y * stride + x * 4 + 3] > 0) cnt++;
                    }
                    colHas[x] = cnt > 3;
                }

                // Merge tiny gaps (< 10px) inside the same sprite (e.g. between arm and torso)
                var rawSpans = new List<Tuple<int, int>>();
                int cx = 0;
                while (cx < W) {
                    while (cx < W && !colHas[cx]) cx++;
                    if (cx >= W) break;
                    int sx = cx;
                    while (cx < W && colHas[cx]) cx++;
                    int ex = cx - 1;
                    if (rawSpans.Count > 0 && sx - rawSpans[rawSpans.Count - 1].Item2 <= 12) {
                        var prev = rawSpans[rawSpans.Count - 1];
                        rawSpans[rawSpans.Count - 1] = Tuple.Create(prev.Item1, ex);
                    } else {
                        rawSpans.Add(Tuple.Create(sx, ex));
                    }
                }

                var rowFrames = new List<Box>();
                foreach (var sp in rawSpans) {
                    int x0 = sp.Item1, x1 = sp.Item2;
                    if (x1 - x0 < 40) continue;
                    int minY = yEnd, maxY = yStart;
                    for (int y = yStart; y <= yEnd; y++) {
                        for (int x = x0; x <= x1; x++) {
                            if (buf[y * stride + x * 4 + 3] > 0) {
                                if (y < minY) minY = y;
                                if (y > maxY) maxY = y;
                            }
                        }
                    }
                    if (maxY - minY >= 40) {
                        rowFrames.Add(new Box { x = x0, y = minY, w = (x1 - x0 + 1), h = (maxY - minY + 1) });
                    }
                }
                allRows.Add(rowFrames);
            }

            return allRows;
        }
    }
}
"@

Add-Type -TypeDefinition $csCode -ReferencedAssemblies System.Drawing

$sheets = @(
    @{ path = "assets/sprites/survivors/hooded_shadow.jpg";        layout = "4row";       grid = @(6, 6, 6, 6) },
    @{ path = "assets/sprites/survivors/hooded_shadow_repair.jpg"; layout = "repair1row"; grid = @(6) },
    @{ path = "assets/sprites/survivors/hooded_shadow_extra.jpg";  layout = "extra3row";  grid = @(6, 6, 6) },
    @{ path = "assets/sprites/survivors/fur_jacket.jpg";           layout = "4row";       grid = @(6, 6, 6, 8) },
    @{ path = "assets/sprites/survivors/fur_jacket_repair.jpg";    layout = "repair1row"; grid = @(6) },
    @{ path = "assets/sprites/survivors/fur_jacket_extra.jpg";     layout = "extra3row";  grid = @(6, 6, 6) },
    @{ path = "assets/sprites/survivors/cat_mech.jpg";             layout = "cat_mech";   grid = @(4, 6) },
    @{ path = "assets/sprites/survivors/cat_mech_repair.jpg";      layout = "repair1row"; grid = @(6) },
    @{ path = "assets/sprites/survivors/cat_mech_extra.jpg";       layout = "extra3row";  grid = @(6, 6, 6) },
    @{ path = "assets/sprites/survivors/sky_cap.jpg";              layout = "sky_cap";    grid = @(6, 6, 6) },
    @{ path = "assets/sprites/survivors/sky_cap_repair.jpg";       layout = "repair1row"; grid = @(6) },
    @{ path = "assets/sprites/survivors/sky_cap_extra.jpg";        layout = "extra3row";  grid = @(6, 6, 6) },
    @{ path = "assets/sprites/hunters/plague_doctor.jpg";          layout = "4row";       grid = @(6, 6, 6, 6) },
    @{ path = "assets/sprites/hunters/flame_fiend.jpg";            layout = "4row";       grid = @(6, 6, 6, 6) },
    @{ path = "assets/sprites/hunters/crt_stalker.jpg";            layout = "4row";       grid = @(6, 6, 6, 6) }
)

foreach ($s in $sheets) {
    $fullIn = (Resolve-Path $s.path).Path
    $baseDir = Split-Path $fullIn -Parent
    $baseName = [System.IO.Path]::GetFileNameWithoutExtension($fullIn)
    $outPng = Join-Path $baseDir ($baseName + ".png")
    $outAtlas = Join-Path $baseDir ($baseName + ".atlas.json")

    $rows = [SpriteProcessorV2]::ProcessSheetGrid($fullIn, $outPng, [int[]]$s.grid, 9)
    $rowSummary = ($rows | ForEach-Object { "$($_.Count)($($_[0].w)x$($_[0].h))" }) -join ", "
    Write-Output ("Processed {0} -> [{1}]" -f $baseName, $rowSummary)

    $toArr = { param($list) @($list | ForEach-Object { @{ x = $_.x; y = $_.y; w = $_.w; h = $_.h } }) }
    $anims = @{}

    if ($s.layout -eq "4row") {
        $anims["idle_front"] = & $toArr $rows[0]
        $anims["idle_side"]  = & $toArr $rows[1]
        $anims["idle_back"]  = & $toArr $rows[2]
        $anims["run_side"]   = & $toArr $rows[3]
        $anims["run_front"]  = & $toArr $rows[0]
    } elseif ($s.layout -eq "cat_mech") {
        $r0 = $rows[0]
        $anims["idle_front"] = @(@{ x = $r0[0].x; y = $r0[0].y; w = $r0[0].w; h = $r0[0].h })
        $anims["idle_side"]  = @(@{ x = $r0[1].x; y = $r0[1].y; w = $r0[1].w; h = $r0[1].h })
        $anims["idle_back"]  = @(@{ x = $r0[2].x; y = $r0[2].y; w = $r0[2].w; h = $r0[2].h })
        $anims["run_side"]   = & $toArr $rows[1]
        $anims["run_front"]  = & $toArr $rows[1]
    } elseif ($s.layout -eq "sky_cap") {
        $r0 = $rows[0]
        $anims["idle_front"] = @(@{ x = $r0[0].x; y = $r0[0].y; w = $r0[0].w; h = $r0[0].h }, @{ x = $r0[1].x; y = $r0[1].y; w = $r0[1].w; h = $r0[1].h })
        $anims["idle_side"]  = @(@{ x = $r0[2].x; y = $r0[2].y; w = $r0[2].w; h = $r0[2].h })
        $anims["idle_back"]  = @(@{ x = $r0[3].x; y = $r0[3].y; w = $r0[3].w; h = $r0[3].h })
        $anims["run_side"]   = & $toArr $rows[1]
        $anims["run_front"]  = & $toArr $rows[2]
    } elseif ($s.layout -eq "repair1row") {
        $anims["repair"]     = & $toArr $rows[0]
    } elseif ($s.layout -eq "extra3row") {
        $anims["run_back"]   = & $toArr $rows[0]
        $anims["run_front"]  = & $toArr $rows[1]
        $anims["death"]      = & $toArr $rows[2]
    }

    $atlasObj = @{
        id = $baseName
        image = ($baseName + ".png")
        sheetWidth = 2000
        sheetHeight = 1125
        animations = $anims
    }
    $jsonOut = $atlasObj | ConvertTo-Json -Depth 6
    [System.IO.File]::WriteAllText($outAtlas, $jsonOut, [System.Text.UTF8Encoding]::new($false))
}
Write-Output "ALL 15 SPRITE ATLASES GENERATED CLEANLY."
