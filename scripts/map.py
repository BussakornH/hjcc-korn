"""Builds the war map: python3 scripts/map.py <folder with the downloads> [geo] [base] [detail]
Needs numpy, pillow, shapely, pyarrow. Only run again to change the look of the map or its shapes.

  geo     js/geo.js (1950 provinces, rivers, lakes, heights) and prints LAND for core.js
  base    img/map-dark.jpg and img/map-light.jpg, the whole map
  detail  img/relief/<dark|light>/<longitude>-<latitude>.webp, one degree each, shown when zoomed in

The folder holds: ov/areas.parquet and ov/water.parquet, rows of Overture Maps 2026-12-16 (divisions/division_area and base/water,
OpenStreetMap data, ODbL) for the area; z8/ and z10/, Terrain Tiles on AWS as <x>_<y>.png in terrarium encoding."""
import json, math, os, re, sys
from concurrent.futures import ProcessPoolExecutor
from itertools import groupby
import numpy as np
import pyarrow.parquet as pq
import shapely
from PIL import Image, ImageDraw
from shapely.geometry import MultiPolygon, Polygon, box

SRC, WHAT = sys.argv[1], sys.argv[2:] or ["geo", "base", "detail"]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
MAP = dict(w=2560, h=2052, lon0=118, lon1=137, lat0=32, lat1=44)
GRID = dict(lon=123, lat=43.5, step=0.05, cols=160, rows=208)
# The provinces of June 1950, put together from today's. Cities that later became provinces of their own go back where they were,
# Ryanggang (1954) goes back to South Hamgyong, both Hwanghaes and both Gangwons are one. Kaesong was in Gyeonggi.
PROV = {"a": ("North Hamgyong", "KP-09 KP-13"), "b": ("South Hamgyong", "KP-08 KP-10"), "c": ("Chagang", "KP-04"), "d": ("North Pyongan", "KP-03"),
        "e": ("South Pyongan", "KP-02 KP-01 KP-14"), "f": ("Hwanghae", "KP-05 KP-06"), "g": ("Gangwon", "KP-07 KR-42"), "h": ("Gyeonggi", "KR-41 KR-11 KR-28 KP-15"),
        "i": ("North Chungcheong", "KR-43"), "j": ("South Chungcheong", "KR-44 KR-30 KR-50"), "l": ("North Jeolla", "KR-45"), "m": ("South Jeolla", "KR-46"),
        "o": ("North Gyeongsang", "KR-47 KR-27"), "p": ("South Gyeongsang", "KR-48 KR-26 KR-31"), "q": ("Jeju", "KR-49")}
# where each name stands on the map, clear of the cities
NAME_AT = {"a": (129.35, 41.45), "b": (128.35, 40.6), "c": (126.65, 40.8), "d": (125.5, 40.2), "e": (126.4, 39.62), "f": (126.0, 38.42), "g": (128.3, 37.68), "h": (127.42, 37.22), "i": (127.95, 36.85), "j": (126.8, 36.55),
           "l": (127.05, 35.72), "m": (126.85, 34.82), "o": (128.75, 36.35), "p": (128.2, 35.42), "q": (126.55, 33.52)}
RIVERS = {"Yalu": ["Yalu River"], "Tumen": ["Tumen River"], "Chongchon": ["Cheongcheon River"], "Taedong": ["Taedong River"], "Imjin": ["Imjin River", "Rimjin River"], "Han": ["Han River", "Hangang River", "Hangang (River)"],
          "North Han": ["Bukhangang River"], "South Han": ["Namhangang River"], "Geum": ["Geumgang (River)"], "Nakdong": ["Nakdong River"], "Seomjin": ["Seomjin River"], "Yeongsan": ["Yeongsan River"],
          "Nam": ["Nam River"], "Jangjin": ["Jangjin River"], "Ryesong": ["Ryeseong River"], "Hantan": ["Hantan River"]}
# only lakes that were there in 1950
LAKES = {"Supung Reservoir": "Shuifeng Reservoir", "Chosin Reservoir": "Changjin Reservoir", "Hwacheon Reservoir": "Paroho Lake"}

def load():
    parts, land = {}, []
    for r in pq.read_table(f"{SRC}/ov/areas.parquet", columns=["country", "region", "subtype", "is_land", "names", "geometry"]).to_pylist():
        if not r["is_land"]: continue
        if r["subtype"] == "region" and r["country"] in ("KR", "KP"):
            code = r["region"] or ("KR-46" if "전남" in r["names"]["primary"] else None)
            parts[code] = shapely.make_valid(shapely.from_wkb(r["geometry"]))
        elif r["subtype"] == "country" and r["country"] in ("CN", "RU", "JP"):
            g = shapely.from_wkb(r["geometry"]); view = box(117, 31, 138, 45)
            land.append(shapely.make_valid(shapely.clip_by_rect(g, *view.bounds)))
    prov = {k: shapely.union_all([shapely.set_precision(parts[c], 1e-6) for c in codes.split()]) for k, (n, codes) in PROV.items()}
    near = shapely.difference(shapely.union_all(land), shapely.union_all(list(prov.values())))
    return prov, near

polys = lambda g: [p for p in shapely.get_parts(g) if p.geom_type == "Polygon"] if g.geom_type != "Polygon" else [g]

def mask(g, lon0, lat1, sx, sy, w, h, ss=2):
    """how much of each pixel the shape covers, 0 to 1"""
    im = Image.new("L", (w * ss, h * ss)); d = ImageDraw.Draw(im); pad = 4 / sx
    g = shapely.clip_by_rect(g, lon0 - pad, lat1 - h / sy - pad, lon0 + w / sx + pad, lat1 + pad)
    for p in (polys(g) if not g.is_empty else []):
        for ring, v in [(p.exterior, 255)] + [(r, 0) for r in p.interiors]:
            xy = np.asarray(ring.coords); d.polygon([tuple(q) for q in np.c_[(xy[:, 0] - lon0) * sx * ss, (lat1 - xy[:, 1]) * sy * ss]], fill=v)
    return np.asarray(im.resize((w, h), Image.BOX), np.float32) / 255

class Heights:
    def __init__(self, z):
        f = [tuple(map(int, n[:-4].split("_"))) for n in os.listdir(f"{SRC}/z{z}")]
        self.z, self.x0, self.y0 = z, min(x for x, y in f), min(y for x, y in f)
        self.a = np.zeros(((max(y for x, y in f) - self.y0 + 1) * 256, (max(x for x, y in f) - self.x0 + 1) * 256), np.float32)
        for x, y in f:
            t = np.asarray(Image.open(f"{SRC}/z{z}/{x}_{y}.png").convert("RGB"), np.float32)
            self.a[(y - self.y0) * 256:(y - self.y0 + 1) * 256, (x - self.x0) * 256:(x - self.x0 + 1) * 256] = t[..., 0] * 256 + t[..., 1] + t[..., 2] / 256 - 32768
    def at(self, lon, lat):
        n = 256 * 2 ** self.z
        x = (lon + 180) / 360 * n - self.x0 * 256 - .5; y = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n - self.y0 * 256 - .5
        x = np.clip(x, 0, self.a.shape[1] - 1.01); y = np.clip(y, 0, self.a.shape[0] - 1.01); i, j = x.astype(int), y.astype(int); u, v = (x - i)[None, :], (y - j)[:, None]
        A = self.a; return (A[np.ix_(j, i)] * (1 - u) + A[np.ix_(j, i + 1)] * u) * (1 - v) + (A[np.ix_(j + 1, i)] * (1 - u) + A[np.ix_(j + 1, i + 1)] * u) * v

RAMP = [0, 60, 200, 500, 900, 1400, 2000, 2700]
LOOK = {"dark": dict(land=[(35, 47, 41), (37, 49, 42), (43, 53, 44), (55, 60, 48), (71, 69, 56), (88, 83, 70), (108, 102, 90), (150, 146, 138)], far=(.60, (13, 16, 15)), sea=((8, 10, 9), (13, 19, 20)), k=1.0),
        "light": dict(land=[(205, 219, 199), (210, 222, 200), (222, 224, 198), (226, 216, 184), (214, 198, 164), (198, 180, 148), (184, 168, 144), (240, 238, 232)], far=(.35, (222, 227, 224)), sea=((196, 208, 208), (214, 223, 220)), k=.62)}

def shade(e, mx, my):
    """light from the north west, with weaker light from the sides so ridges running that way still show"""
    gy, gx = np.gradient(e); gx = gx / mx * 3.2; gy = gy / my * 3.2; n = 1 / np.sqrt(1 + gx * gx + gy * gy); out = 0
    for az, w in ((315, .6), (270, .15), (360, .15), (225, .1)):
        a, alt = math.radians(az), math.radians(42)
        out = out + w * np.clip((math.sin(alt) + math.cos(alt) * (-gx * math.sin(a) + gy * math.cos(a))) * n, 0, 1)
    return out / math.sin(math.radians(42))

def picture(H, lon0, lat1, sx, sy, w, h):
    P = 6; lon = lon0 + (np.arange(-P, w + P) + .5) / sx; lat = lat1 - (np.arange(-P, h + P) + .5) / sy
    e = H.at(lon, lat); s = shade(np.maximum(e, 0), 87500 / sx, 111000 / sy)[P:-P, P:-P]; e = e[P:-P, P:-P]
    K = mask(KOREA, lon0, lat1, sx, sy, w, h)[..., None]; N = mask(NEAR, lon0, lat1, sx, sy, w, h)[..., None]
    out = {}
    for name, L in LOOK.items():
        base = np.stack([np.interp(e, RAMP, [c[i] for c in L["land"]]) for i in range(3)], -1)
        lit = np.clip(base * (1 + (s - 1) * L["k"])[..., None], 0, 255)
        mix, tone = L["far"]; far = lit * (1 - mix) + np.array(tone) * mix
        deep = np.clip(-e / 1500, 0, 1)[..., None] ** .5; sea = np.array(L["sea"][1]) * (1 - deep) + np.array(L["sea"][0]) * deep
        out[name] = Image.fromarray(np.clip(lit * K + (1 - K) * (far * N + sea * (1 - N)), 0, 255).astype(np.uint8))
    return out, float(K.max())

def tile(t):
    lon, lat = t; sx, sy = 540, 685; got, k = picture(HZ, lon, lat + 1, sx, sy, sx, sy)
    if k <= 0: return None
    for name, im in got.items(): im.save(f"{ROOT}/img/relief/{name}/{lon}-{lat}.webp", quality=74 if name == "dark" else 70, method=5)
    return t

def path(g, prec=1):
    sx, sy = MAP["w"] / 19, MAP["h"] / 12
    def one(cs, close):
        xy = np.round(np.c_[(cs[:, 0] - MAP["lon0"]) * sx, (MAP["lat1"] - cs[:, 1]) * sy] * 10 ** prec).astype(int); keep = np.r_[True, np.any(np.diff(xy, axis=0) != 0, axis=1)]; xy = xy[keep]
        if len(xy) < (4 if close else 2): return ""
        f = lambda v: ("%g" % (v / 10 ** prec)); d = np.diff(xy, axis=0); s = "M" + f(xy[0][0]) + " " + f(xy[0][1]) + "l" + " ".join(f(a) + (" " if b >= 0 else "") + f(b) for a, b in (d[:-1] if close else d))
        return re.sub(r"(?<!\d)0\.", ".", s.replace(" -", "-")) + ("z" if close else "")
    if g.geom_type.endswith("LineString"): return "".join(one(np.asarray(p.coords), False) for p in shapely.get_parts(g))
    return "".join(one(np.asarray(r.coords), True) for p in polys(g) for r in [p.exterior, *p.interiors])

def rle(s): return "".join(f"{len(list(v))}{k}" for k, v in groupby(s))

def geo(prov, near):
    G = GRID; lons = G["lon"] + (np.arange(G["cols"]) + .5) * G["step"]; lats = G["lat"] - (np.arange(G["rows"]) + .5) * G["step"]
    X, Y = np.meshgrid(lons, lats); cells = np.full(X.shape, "s"); best = np.zeros(X.shape)
    off = [(a, b) for a in (-.016, 0, .016) for b in (-.016, 0, .016)]
    for k, g in [("n", near), *prov.items()]:
        shapely.prepare(g); c = sum(shapely.contains_xy(g, X + a, Y + b).astype(float) for a, b in off); hit = c > best; cells[hit] = k; best = np.maximum(best, c)
    cells[best < 5] = "s"
    print("LAND " + rle("".join(cells.ravel())))
    H = Heights(8); fine = H.at(np.repeat(lons, 5) + np.tile(np.linspace(-.02, .02, 5), len(lons)), np.repeat(lats, 5) + np.tile(np.linspace(.02, -.02, 5), len(lats))).reshape(len(lats), 5, len(lons), 5).transpose(0, 2, 1, 3)
    mean = fine.mean((2, 3)); rough = fine.max((2, 3)) - fine.min((2, 3)); isk = (cells != "s") & (cells != "n")
    kind = np.where((rough < 90) & (mean < 400), "p", np.where((rough < 260) & (mean < 700), "h", "m"))
    print("cells", int(isk.sum()), {k: int((kind[isk] == k).sum()) for k in "phm"})
    # slivers left where today's border ran go to the province they touch most, then shared borders are simplified once, so they still meet
    ks = list(prov); full = shapely.simplify(np.array([prov[k] for k in ks]), .0006); shapely.prepare(full); U = shapely.union_all(full)
    gaps = [g for g in polys(shapely.difference(U.buffer(.006, quad_segs=2).buffer(-.006, quad_segs=2), U)) if g.area > 1e-8]; add = {k: [] for k in ks}
    for g in gaps:
        hit = [i for i in range(len(ks)) if full[i].intersects(g)]
        if len(hit) > 1: add[ks[max(hit, key=lambda i: full[i].intersection(g.buffer(.001)).area)]].append(g)
    whole, taken = [], None
    for k, g in zip(ks, full):
        g = shapely.set_precision(shapely.union_all([g, *add[k]]), 1e-6); g = g if taken is None else shapely.difference(g, taken); taken = g if taken is None else taken.union(g); whole.append(MultiPolygon(polys(g)))
    simple = shapely.coverage_simplify(np.array(whole), 0.004)
    big = lambda g: MultiPolygon([Polygon(p.exterior, [r for r in p.interiors if Polygon(r).area > .0004]) for p in polys(g) if p.area > .00025])
    P = {}
    for k, g in zip(ks, simple):
        P[k] = dict(name=PROV[k][0], at=NAME_AT[k], d=path(big(g)))
    korea = shapely.union_all(list(prov.values()))
    rows = pq.read_table(f"{SRC}/ov/water.parquet", columns=["subtype", "names", "geometry"]).to_pylist(); lines, lakes = {}, {}
    for r in rows:
        n = r["names"] or {}; nm = {n.get("primary"), dict(n.get("common") or []).get("en")}; g = shapely.from_wkb(r["geometry"])
        if g.geom_type.endswith("LineString"):
            for k, v in RIVERS.items():
                if nm & set(v): lines.setdefault(k, []).append(g)
        elif g.geom_type.endswith("Polygon"):
            for k, v in LAKES.items():
                if v in nm: lakes.setdefault(k, []).append(g)
    R = {k: path(shapely.simplify(shapely.line_merge(shapely.union_all(v)), .003)) for k, v in lines.items()}
    W = {k: path(shapely.simplify(shapely.union_all(v), .0015)) for k, v in lakes.items()}
    print("rivers", {k: len(v) for k, v in R.items()}, "lakes", {k: len(v) for k, v in W.items()}, "provinces", {k: len(v["d"]) for k, v in P.items()})
    relief = dict(kind=rle("".join(kind[isk])), high="".join("0123456789abcdefghijklmnopqrstuvwxyz"[int(np.clip(round(v / 100), 0, 35))] for v in mean[isk]))
    print("ROUGH for core.js:", rle("".join(np.where(kind[isk] == "m", "m", "o"))))
    with open(f"{ROOT}/js/geo.js", "w") as f:
        f.write("/* Shapes for the war map, made by scripts/map.py: do not edit by hand. Paths are in the map picture's own units (2560 by 2052).\n   Provinces as they were in June 1950, put together from today's borders. Borders, rivers and lakes: OpenStreetMap contributors and Overture Maps, ODbL. */\n")
        f.write("export const PROVINCES = " + json.dumps(P, separators=(",", ":")) + ";\nexport const RIVERS = " + json.dumps(R, separators=(",", ":")) + ";\nexport const LAKES = " + json.dumps(W, separators=(",", ":")) + ";\n")
        f.write("/* one mark for every cell of Korea in LAND (core.js), in the same order. kind: p plain, h hills, m mountains. high: height in hundreds of metres, 0 to z */\nexport const RELIEF = " + json.dumps(relief, separators=(",", ":")) + ";\n")
    print("geo.js", os.path.getsize(f"{ROOT}/js/geo.js") >> 10, "KB")

prov, NEAR = load(); KOREA = shapely.union_all(list(prov.values()))
if "geo" in WHAT: geo(prov, NEAR)
if "base" in WHAT:
    got, _ = picture(Heights(8), MAP["lon0"], MAP["lat1"], MAP["w"] / 19, MAP["h"] / 12, MAP["w"], MAP["h"])
    for name, im in got.items(): im.save(f"{ROOT}/img/map-{name}.jpg", quality=84, optimize=True, progressive=True)
    print("base", [os.path.getsize(f"{ROOT}/img/map-{n}.jpg") >> 10 for n in LOOK], "KB")
if "detail" in WHAT:
    HZ = Heights(10)
    for n in LOOK: os.makedirs(f"{ROOT}/img/relief/{n}", exist_ok=True)
    with ProcessPoolExecutor(4) as ex: done = [t for t in ex.map(tile, [(x, y) for x in range(124, 131) for y in range(33, 43)]) if t]
    print("detail", len(done), "tiles", {n: sum(os.path.getsize(f"{ROOT}/img/relief/{n}/{f}") for f in os.listdir(f"{ROOT}/img/relief/{n}")) >> 10 for n in LOOK}, "KB", "TILES", " ".join(f"{a}-{b}" for a, b in done))
