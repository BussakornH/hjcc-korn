"""python3 scripts/land.py  (needs Pillow)
Makes LAND in core.js: a small grid of the map picture that says what is sea (s), Korea (k) or the land north of it (n).
Supply routes are traced over it. Only needed again if img/map-dark.jpg changes. Prints the grid to look at, then the text to paste."""
import os
from itertools import groupby
from PIL import Image

LON0, LAT1, STEP, COLS, ROWS = 123.0, 43.5, 0.1, 80, 96   # west edge, north edge, degrees a cell, size
im = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "img", "map-dark.jpg")).convert("L")
W, H = im.size

def kind(c, r):
    x0, x1 = [int((LON0 + (c + k) * STEP - 118) / 19 * W) for k in (0, 1)]
    y0, y1 = [int((44 - (LAT1 - (r + k) * STEP)) / 12 * H) for k in (0, 1)]
    px = sorted(im.crop((x0, y0, x1, y1)).tobytes())
    v = px[len(px) // 2]
    return "s" if v < 16 else "n" if v < 34 else "k"

def reach(start, ok):
    seen, todo = {start}, [start]
    while todo:
        r, c = todo.pop()
        for a, b in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= a < ROWS and 0 <= b < COLS and (a, b) not in seen and ok(g[a][b]):
                seen.add((a, b)); todo.append((a, b))
    return seen

g = [[kind(c, r) for c in range(COLS)] for r in range(ROWS)]
# keep the mainland only: what can be walked to from Seoul. Islands and Japan have no road to trace.
main = reach((int((LAT1 - 37.57) / STEP), int((126.98 - LON0) / STEP)), lambda v: v != "s")
# the northern neighbours are one piece; single darker cells along Korea's own coast are Korea
north = reach((0, 0), lambda v: v == "n")
g = [["s" if (r, c) not in main else "n" if (r, c) in north else "k" for c in range(COLS)] for r in range(ROWS)]
print("\n".join("".join({"s": " ", "k": "#", "n": "+"}[v] for v in row) for row in g))
print("".join(f"{len(list(run))}{v}" for v, run in groupby(v for row in g for v in row)))
