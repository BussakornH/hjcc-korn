"use strict";
/* node scripts/terrain.js  : prints TERRAIN and FORDS for core.js, worked out from js/geo.js. Run it after scripts/map.py geo. */
const fs = require("fs"), path = require("path"), C = require("../core.js");
const src = fs.readFileSync(path.join(__dirname, "../js/geo.js"), "utf8"), read = (name) => JSON.parse(src.match(new RegExp("export const " + name + " = (\\{.*\\});"))[1]);
const RELIEF = read("RELIEF"), RIVERS = read("RIVERS"), L = C.LAND, M = C.MAP, HIGH = 12;   /* high peaks: mountains from 1,200 m */
const rle = (s) => s.replace(/(.)\1*/g, (m, c) => m.length + c);
const kind = RELIEF.kind.replace(/(\d+)([phm])/g, (m, n, c) => c.repeat(+n));
const land = [...kind].map((c, n) => (c === "m" && parseInt(RELIEF.high[n], 36) >= HIGH ? "x" : c)).join("");
/* rivers as pieces of line, in cells of LAND counted from the middle of the first one */
const pieces = [];
for (const d of Object.values(RIVERS)) for (const part of d.split("M").slice(1)) {
  const n = part.match(/-?(?:\d+\.?\d*|\.\d+)/g).map(Number); let x = 0, y = 0, was = null;
  for (let i = 0; i + 1 < n.length; i += 2) {
    x += n[i]; y += n[i + 1]; const at = [(M.lon0 + x / M.w * (M.lon1 - M.lon0) - L.lon) / L.step - 0.5, (L.lat - (M.lat1 - y / M.h * (M.lat1 - M.lat0))) / L.step - 0.5];
    if (was) pieces.push([was, at]); was = at;
  }
}
const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const hit = (a, b, [p, q]) => side(a, b, p) > 0 !== side(a, b, q) > 0 && side(p, q, a) > 0 !== side(p, q, b) > 0;
const near = new Map(); pieces.forEach((s) => { for (let y = Math.floor(Math.min(s[0][1], s[1][1])) - 1; y <= Math.max(s[0][1], s[1][1]) + 1; y++) for (let x = Math.floor(Math.min(s[0][0], s[1][0])) - 2; x <= Math.max(s[0][0], s[1][0]) + 2; x++) { const k = y * 1000 + x; if (!near.has(k)) near.set(k, []); near.get(k).push(s); } });
/* for every cell that is not sea: which steps from it cross a river, an odd number of times. 1 east, 2 south, 4 south east, 8 south west */
let fords = "", n = 0;
for (let i = 0; i < L.cells.length; i++) {
  if (L.cells[i] === "s") continue;
  const x = i % L.cols, y = Math.floor(i / L.cols), by = near.get(y * 1000 + x) || []; let v = 0;
  [[1, 0], [0, 1], [1, 1], [-1, 1]].forEach(([a, b], bit) => { if (by.filter((s) => hit([x, y], [x + a, y + b], s)).length % 2) { v |= 1 << bit; n++; } });
  fords += "abcdefghijklmnop"[v];
}
console.error({ p: 0, h: 0, m: 0, x: 0, ...[...land].reduce((o, c) => ((o[c] = (o[c] || 0) + 1), o), {}), crossings: n, pieces: pieces.length });
console.log("TERRAIN " + rle(land)); console.log("FORDS " + rle(fords));
