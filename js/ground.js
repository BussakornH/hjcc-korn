/* Turns the ground each side holds, kept cell by cell in core.js, into smooth shapes for the map, and says what the land is like at a place. */
import { PROVINCES, RELIEF } from "./geo.js";
const C = window.Core, L = C.LAND, M = C.MAP, W = L.cols, H = L.rows;
const x = (c) => (L.lon + (c + 0.5) * L.step - M.lon0) / (M.lon1 - M.lon0) * M.w, y = (r) => (M.lat1 - L.lat + (r + 0.5) * L.step) / (M.lat1 - M.lat0) * M.h;
export const Y38 = (M.lat1 - 38) / (M.lat1 - M.lat0) * M.h;

/* the Korean cell closest to every cell, so shapes run on past the coast and are cut off there by the real coastline */
const CLOSEST = new Int32Array(W * H).fill(-1);
{ const todo = []; C.KOREA.forEach((i) => { CLOSEST[i] = i; todo.push(i); });
  for (let n = 0; n < todo.length; n++) { const i = todo[n], c = i % W; [c && i - 1, c < W - 1 && i + 1, i >= W && i - W, i < W * (H - 1) && i + W].forEach((j) => { if (j !== false && j !== 0 && CLOSEST[j] < 0) { CLOSEST[j] = CLOSEST[i]; todo.push(j); } }); }
  if (CLOSEST[0] < 0) CLOSEST[0] = CLOSEST[1]; }

/* The outline of what a unit can still reach (area in core.js), for the map. Its own grid: LAND for troops, the whole map for ships. Kept while nothing changes */
let drawn = null;
export function reachPath(a, max) {
  if (drawn && drawn.a === a && drawn.max === max) return drawn.d;
  const G = a.grid, on = (i) => a.far[i] <= max, px = (c) => (G.lon + (c + 0.5) * L.step - M.lon0) / (M.lon1 - M.lon0) * M.w, py = (r) => (M.lat1 - G.lat + (r + 0.5) * L.step) / (M.lat1 - M.lat0) * M.h;
  drawn = { a, max, d: trace(G.cols, G.rows, on, 1, px, py) }; return drawn.d;
}
/* the land by kind, for the terrain view: hills, mountains and high peaks. The rest is plains */
let lands = null;
export const soils = () => lands || (lands = Object.fromEntries(["p", "h", "m", "x"].map((k) => [k, outline((i) => { const [a, b] = C.spotOf(L, i); return C.soilAt(a, b) === k; })])));

/* outlines of the cells that pass the test, as a path of smooth closed curves */
const outline = (test) => trace(W, H, (i) => test(CLOSEST[i]), 2, x, y);
function trace(W, H, test, rounds, x, y) {
  let f = new Float32Array(W * H), t = new Float32Array(W * H);
  for (let i = 0; i < f.length; i++) f[i] = test(i) ? 1 : -1;
  for (let pass = 0; pass < rounds; pass++) {
    for (let i = 0; i < f.length; i++) { const c = i % W; t[i] = (f[c ? i - 1 : i] + 2 * f[i] + f[c < W - 1 ? i + 1 : i]) / 4; }
    for (let i = 0; i < f.length; i++) f[i] = (t[i >= W ? i - W : i] + 2 * t[i] + t[i < W * (H - 1) ? i + W : i]) / 4;
  }
  const at = (c, r) => (c < 0 || r < 0 || c >= W || r >= H ? -1 : f[r * W + c]), next = new Map(), pts = new Map();
  const mark = (c, r, down) => {   /* where the outline crosses the line between two neighbouring cells */
    const key = (r + 1) * (W + 2) * 2 + (c + 1) * 2 + (down ? 1 : 0);
    if (!pts.has(key)) { const a = at(c, r), b = down ? at(c, r + 1) : at(c + 1, r), k = a / (a - b); pts.set(key, down ? [x(c), y(r + k)] : [x(c + k), y(r)]); }
    return key;
  };
  /* one step per square of four cells, always with the inside on the left: T top, R right, B bottom, L left */
  const STEP = { 1: "BL", 2: "RB", 3: "RL", 4: "TR", 5: "TRBL", 6: "TB", 7: "TL", 8: "LT", 9: "BT", 10: "LTRB", 11: "RT", 12: "LR", 13: "BR", 14: "LB" };
  for (let r = -1; r < H; r++) for (let c = -1; c < W; c++) {
    const s = STEP[(at(c, r) > 0 ? 8 : 0) + (at(c + 1, r) > 0 ? 4 : 0) + (at(c + 1, r + 1) > 0 ? 2 : 0) + (at(c, r + 1) > 0 ? 1 : 0)]; if (!s) continue;
    const e = { T: () => mark(c, r, false), R: () => mark(c + 1, r, true), B: () => mark(c, r + 1, false), L: () => mark(c, r, true) };
    for (let i = 0; i < s.length; i += 2) next.set(e[s[i]](), e[s[i + 1]]());
  }
  let d = "";
  while (next.size) {
    const loop = []; let k = next.keys().next().value;
    while (next.has(k)) { loop.push(pts.get(k)); const n = next.get(k); next.delete(k); k = n; }
    if (loop.length < 4) continue;
    const half = (a, b) => ((a[0] + b[0]) / 2).toFixed(1) + " " + ((a[1] + b[1]) / 2).toFixed(1);
    d += "M" + half(loop[loop.length - 1], loop[0]) + loop.map((p, i) => "Q" + p[0].toFixed(1) + " " + p[1].toFixed(1) + " " + half(p, loop[(i + 1) % loop.length])).join("") + "Z";
  }
  return d;
}
/* the shapes for one version of the game: the Pact's ground, the UN's (all the rest) and what is contested. Kept until the game changes.
   The viewer screen is sent no units: there the server has worked out the contested cells already (hot). */
const made = new WeakMap(); let last = null;
export function shapes(d) {
  if (made.has(d)) return made.get(d);
  const spots = d.hot || d.units.filter((u) => u.lon != null && C.isLand(u)).map((u) => u.s + u.lon + "," + u.lat).sort().join(), key = d.ground + spots + JSON.stringify(d.held);
  if (!last || last.key !== key) {
    const g = C.unpack(d.ground), q = d.hot ? C.unpack(d.hot) : C.disputed(d), r = outline((i) => g[i] === 1);
    last = { key, r, b: `M0 0H${M.w}V${M.h}H0Z` + r, hot: q.some((v) => v === 1) ? outline((i) => q[i] === 1) : "", share: C.provinces(d) };
  }
  made.set(d, last); return last;
}

/* what the land is like at a place, or null at sea and outside Korea */
const ORDER = new Map(C.KOREA.map((i, n) => [i, n]));
export function landAt(lon, lat) {
  let n = ORDER.get(C.cellAt(lon, lat)), i = n == null ? -1 : C.KOREA[n];
  if (n == null) { for (const [a, b] of [[0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]]) { const j = C.cellAt(lon + a, lat + b); if (ORDER.has(j)) { n = ORDER.get(j); i = j; break; } } }
  if (n == null) return null;
  return { province: PROVINCES[L.cells[i]].name, kind: { p: "Plains", h: "Hills", m: "Mountains", x: "High peaks" }[C.soilAt(...C.spotOf(L, i))], high: parseInt(RELIEF.high[n], 36) * 100 };
}
export const landText = (at) => at.kind + (at.high >= 100 ? ", about " + at.high.toLocaleString("en-US") + "\u00a0m" : "");
