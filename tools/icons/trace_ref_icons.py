"""把 ref/ 中的像素风分类图标截图描成 16x16 网格的 SVG（fill=currentColor）。
用法：python -P tools/icons/trace_ref_icons.py <ref 图片> <输出目录> [预览 PNG 路径]
参考图：148x1368，竖排 12 个图标，像素单位 4px；第 0 个为选中态（浅底深色图标）。
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

NAMES = ["all", "weapon", "backpack", "consumable", "equipment", "ammo",
         "mod", "implant", "core", "salvage", "key", "free-loadout"]
LABELS = ["全部", "武器", "背包", "消耗品", "装备", "弹药", "模组", "植入物", "核心", "回收", "钥匙", "免费配装"]
U = 4          # 原图每个像素格的边长（px）
GRID = 18      # 输出网格

src, outdir = Path(sys.argv[1]), Path(sys.argv[2])
preview = Path(sys.argv[3]) if len(sys.argv) > 3 else None
outdir.mkdir(parents=True, exist_ok=True)
g = np.asarray(Image.open(src).convert("L")).astype(float)

grids = []
for i, name in enumerate(NAMES):
    cy = int(round(63 + i * 111.2))
    cell = g[cy - 50:cy + 50, 14:134]
    if i == 0:  # 选中态：浅色块内的深色图标
        tile = cell > 150
        ty, tx = np.nonzero(tile)
        cov = np.zeros_like(cell)
        y0, y1, x0, x1 = ty.min() + 4, ty.max() - 4, tx.min() + 4, tx.max() - 4
        cov[y0:y1, x0:x1] = np.clip((217 - cell[y0:y1, x0:x1]) / (217 - 19), 0, 1)
    else:
        cov = np.clip((cell - 17) / (96 - 17), 0, 1)
    best = None
    for oy in range(U):
        for ox in range(U):
            h, w = (cov.shape[0] - oy) // U, (cov.shape[1] - ox) // U
            blk = cov[oy:oy + h * U, ox:ox + w * U].reshape(h, U, w, U).mean(axis=(1, 3))
            amb = ((blk > 0.2) & (blk < 0.8)).sum()
            if best is None or amb < best[0]:
                best = (amb, blk)
    blk = best[1]
    on = blk >= 0.5
    ys, xs = np.nonzero(on)
    on = on[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    h, w = on.shape
    if h > GRID or w > GRID:
        raise SystemExit(f"{name}: {w}x{h} 超出 {GRID} 网格")
    canvas = np.zeros((GRID, GRID), bool)
    oy, ox = (GRID - h) // 2, (GRID - w) // 2
    canvas[oy:oy + h, ox:ox + w] = on
    grids.append(canvas)

    # 合并每行连续像素为矩形，减少节点
    rects = []
    for y in range(GRID):
        x = 0
        while x < GRID:
            if canvas[y, x]:
                s = x
                while x < GRID and canvas[y, x]:
                    x += 1
                rects.append(f'<rect x="{s}" y="{y}" width="{x - s}" height="1"/>')
            else:
                x += 1
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {GRID} {GRID}" '
           f'width="{GRID * 2}" height="{GRID * 2}" fill="currentColor" shape-rendering="crispEdges" '
           f'role="img" aria-label="{LABELS[i]}">' + "".join(rects) + "</svg>\n")
    (outdir / f"{name}.svg").write_text(svg, encoding="utf-8")
    print(f"{i:2d} {name:13s} {LABELS[i]:4s} {w}x{h} rects={len(rects)} ambiguous={best[0]}")

if preview:
    S = 6
    img = Image.new("L", (GRID * S * 2 + 20, (GRID * S + 10) * len(grids)), 20)
    ref = Image.open(src).convert("L")
    for i, c in enumerate(grids):
        cy = int(round(63 + i * 111.2))
        crop = ref.crop((14, cy - 50, 134, cy + 50)).resize((GRID * S, GRID * S * 100 // 120))
        img.paste(crop, (0, i * (GRID * S + 10)))
        tile = Image.fromarray((c * 200 + 20).astype("uint8")).resize((GRID * S, GRID * S), Image.NEAREST)
        img.paste(tile, (GRID * S + 20, i * (GRID * S + 10)))
    img.save(preview)
