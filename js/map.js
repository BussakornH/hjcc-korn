/* The war map: a relief picture of Korea, with who holds the ground, provinces, rivers, cities and units on top.
   Drag the map to pan, scroll to zoom, drag a unit to move it, click a unit to pick it (the page decides whether that opens it or adds it to a selection).
   With the brush on, a drag gives ground to a side. */
import { sym, emblem, plateOf, under, esc, cls, focusMark, ic, I } from "./ui.js";
import { PROVINCES, RIVERS, LAKES } from "./geo.js";
import { shapes, soils, reachPath, Y38 } from "./ground.js";
const C = window.Core, M = C.MAP, ASPECT = M.h / M.w;
const lx = (lon) => (lon - M.lon0) / (M.lon1 - M.lon0), ly = (lat) => (M.lat1 - lat) / (M.lat1 - M.lat0);
/* one degree each, twice as sharp as the big picture and more: loaded only where the map is zoomed in */
const SHARP = "124-37 124-38 124-39 124-40 125-34 125-35 125-36 125-37 125-38 125-39 125-40 126-33 126-34 126-35 126-36 126-37 126-38 126-39 126-40 126-41 127-34 127-35 127-36 127-37 127-38 127-39 127-40 127-41 128-34 128-35 128-36 128-37 128-38 128-39 128-40 128-41 128-42 129-35 129-36 129-37 129-40 129-41 129-42 130-37 130-41 130-42".split(" ").map((t) => t.split("-").map(Number));
/* names on the land: kind, name, longitude, latitude, how far to zoom in before it shows (map width in pixels) */
const NAMES = [
  ["sea", "Yellow Sea", 124.1, 36.4, 0], ["sea", "East Sea (Sea of Japan)", 130.7, 39.3, 0], ["sea", "Korea Strait", 128.7, 34.35, 0],
  ["range", "Hamgyong Mountains", 129.0, 41.25, 2400], ["range", "Kaema Plateau", 127.75, 40.95, 2400], ["range", "Nangnim Mountains", 126.95, 40.25, 2400], ["range", "Taebaek Mountains", 128.75, 37.4, 2400], ["range", "Sobaek Mountains", 127.75, 36.02, 2400],
  ["peak", "Paektu, 2,744 m", 128.08, 42.0, 2000], ["peak", "Kwanmo, 2,540 m", 129.2, 41.7, 3000], ["peak", "Myohyang, 1,909 m", 126.33, 40.02, 3000], ["peak", "Kumgang, 1,638 m", 128.1, 38.66, 3000], ["peak", "Seorak, 1,708 m", 128.47, 38.12, 3000], ["peak", "Taebaek, 1,567 m", 128.92, 37.1, 3000], ["peak", "Jiri, 1,915 m", 127.73, 35.34, 2000], ["peak", "Halla, 1,947 m", 126.53, 33.36, 2000],
  ["river", "Yalu", 125.75, 40.82, 2000], ["river", "Tumen", 129.25, 42.3, 2400], ["river", "Chongchon", 125.75, 39.72, 3000], ["river", "Taedong", 126.35, 39.42, 3000], ["river", "Imjin", 126.98, 38.12, 3400], ["river", "Han", 127.4, 37.44, 3000], ["river", "Geum", 126.95, 36.2, 3000], ["river", "Nakdong", 128.37, 35.62, 2400], ["river", "Seomjin", 127.45, 35.24, 3400],
  ["river", "Chosin Reservoir", 127.2, 40.47, 2600], ["river", "Supung Reservoir", 125.1, 40.52, 3000], ["river", "Hwacheon Reservoir", 127.85, 38.1, 3400]
];

const HOT = "Land units of both sides stand within 20 km, or a city has only enemy land units close by";
const KEYS = { ground: [["r", "Communist Pact"], ["b", "United Nations"], ["x", "Contested", HOT], ["p", "38th parallel"]], province: [["r", "Communist Pact"], ["b", "United Nations"], ["x", "Contested", "Neither side holds nine tenths of the province"]],
  terrain: [["tp", "Plains", "Units go a quarter further"], ["th", "Hills", "Units go as far as their range says"], ["tm", "Mountains", "Troops go two thirds as far, vehicles and guns half. Special forces are not slowed"], ["tx", "High peaks", "From 1,200 m. Closed to vehicles and guns, and troops go half as far"], ["riv", "Rivers", "Crossing a big river costs 10 km"]] };
export const keyOf = (by) => KEYS[by].map(([c, t, tip]) => `<span${tip ? ` title="${tip}"` : ""}><i class="${c}"></i>${t}</span>`).join("");
/* o.watch, the viewer screen: the map shows the whole peninsula and follows the window's size, until somebody zooms or drags */
export function createMap(host, o) {
  host.classList.add("map");
  host.innerHTML = `<div class="world"><img class="on-d" src="/img/map-dark.jpg" alt="" draggable="false"><img class="on-l" src="/img/map-light.jpg" alt="" draggable="false">
<div class="fine"></div>
<svg class="ov" aria-hidden="true" viewBox="0 0 ${M.w} ${M.h}" style="position:absolute;inset:0;width:100%;height:100%"><defs>
${Object.keys(PROVINCES).map((k) => `<path id="kp-${k}" class="ks" d="${PROVINCES[k].d}"/>`).join("")}
<clipPath id="k-land">${Object.keys(PROVINCES).map((k) => `<use href="#kp-${k}"/>`).join("")}</clipPath>
</defs><g clip-path="url(#k-land)"><g class="held"><path class="sr tint" fill="var(--red)" fill-rule="evenodd"/><path class="sb tint" fill="var(--blu)" fill-rule="evenodd"/>
<path class="sh" fill-rule="evenodd"/></g></g>
<g class="pfill"></g><g class="soil" clip-path="url(#k-land)"></g>
<g class="water" fill="none">${Object.values(RIVERS).map((d) => `<path d="${d}"/>`).join("")}${Object.values(LAKES).map((d) => `<path class="lake" d="${d}"/>`).join("")}</g>
<g class="plines" fill="none"></g>
<g class="line" clip-path="url(#k-land)" fill="none"><path class="par" d="M0 ${Y38}H${M.w}"/><path class="sr"/></g>
<circle class="rng" fill="none"/><path class="rng way" fill="none" fill-rule="evenodd"/><circle class="rng hits" fill="none"/><g class="br" fill="none" stroke-linecap="round" stroke-linejoin="round"></g><g class="leads" fill="none"></g></svg><div class="names"></div><div class="units"></div></div>
<div class="tb ctl"><button type="button" data-z="1" aria-label="Zoom in" title="Zoom in">${ic(I.plus)}</button><button type="button" data-z="-1" aria-label="Zoom out" title="Zoom out">${ic(I.minus)}</button><button type="button" data-z="0" aria-label="Show the whole peninsula" title="Show the whole peninsula">${ic('<path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"/>')}</button></div>
<div class="mft"><span class="scale"><i class="sbar"></i><span class="skm num"></span></span><span class="key"></span><span class="credit">Map data © OpenStreetMap contributors, Overture Maps</span></div>`;
  const world = host.querySelector(".world"), units = host.querySelector(".units"), q = (s) => host.querySelector(s), all = (s) => [...host.querySelectorAll(s)];
  const view = o.view || {};
  let st = {}, drag = null, seen = null, nodes = [];

  /* PAD: what floats over the map on the viewer screen (the clocks, the key, a card on each side), so what matters is drawn between them */
  /* the starting zoom follows the height as well as the width, so a wide window still shows the whole peninsula */
  const PAD = o.watch ? { t: 66, b: 58, x: 264 } : { t: 0, b: 0, x: 0 }, room = () => host.clientHeight - PAD.t - PAD.b, drawn = () => host.getBoundingClientRect().width / host.clientWidth || 1;   /* drawn: the viewer screen is enlarged as a whole */
  /* the viewer screen, zoomed all the way out: from Jeju to the Tumen, and no further. The edges of the picture fade out under the cards */
  const whole = () => room() / ASPECT * 1.17;
  function fit() {
    if (o.watch) { if (!view.w || !view.moved) { view.w = whole(); view.cx = 127.5; view.cy = 38.05; } return; }
    if (!view.w) { view.w = Math.max(host.clientWidth, 1300, Math.min(host.clientWidth * 2.1, host.clientHeight * 2)); view.cx = 127.4; view.cy = 37.9; }
  }
  function layout() {
    fit();
    const W = view.w, H = W * ASPECT, hw = host.clientWidth, hh = room();
    /* the map can be pulled a quarter of the window past its edge, never out of sight; on the viewer screen not past it at all */
    const held = (at, seen) => (o.watch ? (seen >= 1 ? 0.5 : Math.max(seen / 2, Math.min(1 - seen / 2, at))) : seen >= 0.8 ? 0.5 : Math.max(seen / 4, Math.min(1 - seen / 4, at)));
    view.cx = M.lon0 + held(lx(view.cx), (hw - 2 * PAD.x) / W) * (M.lon1 - M.lon0); view.cy = M.lat1 - held(ly(view.cy), hh / H) * (M.lat1 - M.lat0);
    world.style.width = W + "px"; world.style.height = H + "px";
    world.style.left = Math.round(hw / 2 - lx(view.cx) * W) + "px"; world.style.top = Math.round(PAD.t + hh / 2 - ly(view.cy) * H) + "px";
    const px = W / ((M.lon1 - M.lon0) * 87.5), km = [100, 50, 20, 10].find((n) => n * px <= 130) || 5;   /* the scale stays short: 50, 20, 10 km as the map gets bigger */
    q(".sbar").style.width = Math.round(km * px) + "px"; q(".skm").textContent = km + " km";
    drawFine(); if (o.watch) drawNames();
    /* markers and names keep clear of each other on the screen, so they are laid out again at every zoom */
    if (host.__w !== W) { host.__w = W; if (!drag || !drag.un) drawUnits(); }
  }
  function zoom(f, px, py) {
    const r = world.getBoundingClientRect(), hr = host.getBoundingClientRect();
    px = px == null ? hr.left + hr.width / 2 : px; py = py == null ? hr.top + hr.height / 2 : py;
    const lon = M.lon0 + (px - r.left) / r.width * (M.lon1 - M.lon0), lat = M.lat1 - (py - r.top) / r.height * (M.lat1 - M.lat0);
    const w2 = Math.max(o.watch ? whole() : host.clientWidth * 0.9, Math.min(10260, view.w * f));
    const k = view.w / w2; view.moved = true;
    view.cx = lon - (lon - view.cx) * k; view.cy = lat - (lat - view.cy) * k; view.w = w2;
    layout();
  }
  const toLL = (x, y) => { const r = world.getBoundingClientRect(); return [M.lon0 + (x - r.left) / r.width * (M.lon1 - M.lon0), M.lat1 - (y - r.top) / r.height * (M.lat1 - M.lat0)]; };
  const pt = (p) => [lx(p[0]) * M.w, ly(p[1]) * M.h];
  const onMap = (p) => [Math.max(M.lon0, Math.min(M.lon1, p[0])), Math.max(M.lat0, Math.min(M.lat1, p[1]))];
  function drawGround() {
    const d = st.doc; if (!d) return;
    const g = shapes(d), by = st.by === "province", soil = st.by === "terrain", on = st.ground !== false;
    q(".held").style.display = on && !by && !soil ? "" : "none";
    q(".soil").style.display = on && soil ? "" : "none"; if (on && soil && !q(".soil").innerHTML) q(".soil").innerHTML = Object.entries(soils()).map(([k, p]) => `<path class="t${k}" fill-rule="evenodd" d="${p}"/>`).join("");
    q(".line").style.display = on ? "" : "none";
    if (seen !== g) { seen = g; [["sr", g.r], ["sb", g.b], ["sh", g.hot]].forEach(([c, v]) => all("." + c).forEach((p) => p.setAttribute("d", v))); }
    /* provinces: in the ground view only their outlines, in the province view filled for the side that holds nine tenths of them */
    const ks = Object.keys(PROVINCES), paint = { r: "var(--red)", b: "var(--blu)" };
    const lines = st.provinces === false ? "" : ks.map((k) => `<use href="#kp-${k}"/>`).join("");
    const fills = on && by ? ks.map((k) => `<use href="#kp-${k}" class="tint" fill="${paint[g.share[k].s] || "var(--con)"}"/>`).join("") : "";
    [[q(".plines"), lines], [q(".pfill"), fills]].forEach(([el, h]) => { if (el.__h !== h) el.innerHTML = el.__h = h; });
    q(".water").style.display = st.terrain === false && !soil ? "none" : "";
  }
  /* names: each takes the first free place around its spot; a name with no free place is left out until there is room */
  function drawNames() {
    if (!st.doc) return;
    const d = st.doc, W = view.w, H = W * ASPECT, at = (lon, lat) => [lx(lon) * W, ly(lat) * H], share = shapes(d).share;
    const taken = nodes.map((n) => [n.x - n.w / 2, n.y - n.h / 2, n.x + n.w / 2, n.y + n.h / 2]), out = [];
    /* no name half under the clocks or the key of the viewer screen */
    if (o.watch) { const x = lx(view.cx) * W, y = ly(view.cy) * H - PAD.t - room() / 2, h = host.clientHeight; taken.push([x - 300, y, x + 300, y + PAD.t + 4], [x - 340, y + h - 76, x + 340, y + h]); }
    const free = (b) => !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
    /* tries: [dx, dy] of the middle of the name from its spot */
    const put = (c, html, x, y, w, h, tries, must, extra) => {
      let p = tries.find(([a, b]) => free([x + a - w / 2, y + b - h / 2, x + a + w / 2, y + b + h / 2])); if (!p) { if (!must) return; p = tries[0]; }
      taken.push([x + p[0] - w / 2, y + p[1] - h / 2, x + p[0] + w / 2, y + p[1] + h / 2]);
      out.push(`${extra || ""}<span class="nm ${c}" style="left:${(x + p[0]).toFixed(1)}px;top:${(y + p[1]).toFixed(1)}px">${html}</span>`);
    };
    const long = (t, z) => t.length * z * 0.6 + 4;
    /* a city a side holds has that side's colour and shape (diamond or square); a contested one says so and has a frame */
    const towns = st.cities === false ? [] : C.CITIES.filter((c) => c[3] || W > 2600);
    towns.forEach((c) => { const [x, y] = at(c[1], c[2]); taken.push([x - 6, y - 6, x + 6, y + 6]); });   /* no name lies on a city's mark */
    towns.forEach((c) => {
      const s = d.held[c[0]], hot = d.siege[c[0]], [x, y] = at(c[1], c[2]), t = c[0] + (hot ? ", contested" : ""), w = long(t, 13.5), k = w / 2 + 12;
      put("city" + (s ? " own " + cls(s) : "") + (hot ? " hot" : ""), esc(t), x, y, w, 15, [[k, 0], [-k, 0], [0, 16], [0, -16], [k, 12], [k, -12], [-k, 12], [-k, -12], ...(hot ? [[0, 30], [0, -30], [-k - 26, 0], [k + 26, 0], [-k - 14, 20], [k + 14, 20]] : [])], !!hot, `<i class="dot${s ? " own " + cls(s) : ""}${hot ? " hot" : ""}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px"></i>`);
    });
    const around = [0, -20, 20, -40, 40, -60, 60].flatMap((y) => [[0, y], [-44, y], [44, y]]), some = [[0, 0], [0, -14], [0, 14], [0, -28], [0, 28]];
    /* on the viewer screen the front comes first: province names wait until somebody zooms in */
    if (st.provinces !== false && !(o.watch && W < 1300)) Object.keys(PROVINCES).forEach((k) => {
      const P = PROVINCES[k], p = share[k], [x, y] = at(...P.at), say = st.by === "province" && !p.s ? `Pact ${p.r}%, UN ${p.b}%` : "";
      put("prov " + cls(p.s), esc(P.name) + (say ? `<small>${say}</small>` : ""), x, y, Math.max(long(P.name, 13), long(say, 12)), say ? 32 : 17, around);
    });
    if (st.terrain !== false) NAMES.filter((n) => W >= n[4]).forEach((n) => { const [x, y] = at(n[2], n[3]); put(n[0], esc(n[1]), x, y, long(n[1], n[0] === "range" ? 14 : 13) + (n[0] === "peak" ? 12 : 0), 15, some); });
    const h = out.join(""), el = q(".names"); if (el.__h !== h) el.innerHTML = el.__h = h;
  }
  /* the sharp tiles, once the big picture would be stretched */
  function drawFine() {
    const el = q(".fine"), W = view.w, H = W * ASPECT, dark = (host.closest("[data-theme]") || {}).dataset?.theme !== "light";
    let h = "";
    if (W * drawn() * (window.devicePixelRatio || 1) > M.w * 1.25 && host.clientWidth) {
      const x0 = view.cx - host.clientWidth / 2 / W * 19, x1 = view.cx + host.clientWidth / 2 / W * 19, y0 = view.cy - host.clientHeight / 2 / H * 12, y1 = view.cy + host.clientHeight / 2 / H * 12;
      h = SHARP.filter(([a, b]) => a + 1 > x0 && a < x1 && b + 1 > y0 && b < y1).map(([a, b]) => `<img alt="" draggable="false" src="/img/relief/${dark ? "dark" : "light"}/${a}-${b}.webp" style="left:${lx(a) * 100}%;top:${ly(b + 1) * 100}%;width:${100 / 19}%;height:${100 / 12}%">`).join("");
    }
    if (el.__h !== h) el.innerHTML = el.__h = h;
  }
  /* the brush: about as wide on the screen at every zoom, so zooming in gives finer strokes */
  const brushKm = () => Math.max(3, Math.min(60, Math.round(18 / (view.w / (19 * 87.5)))));
  function drawBrush(p) {
    const el = q(".br"); if (!st.brush || !p) { el.innerHTML = ""; return; }
    const w = brushKm() * 2 / (19 * 87.5) * M.w, c = `var(--${st.brush === "r" ? "red" : "blu"})`, ps = drag && drag.stroke ? drag.stroke : [p];
    el.innerHTML = `<polyline points="${ps.concat(ps.length > 1 ? [] : [ps[0]]).map((v) => pt(v).map((n) => n.toFixed(1)).join(",")).join(" ")}" stroke="${c}" stroke-opacity=".5" stroke-width="${w}"/>`;
  }
  /* Every unit has a marker of its own. Where they would lie on top of each other they are moved apart on the screen, with a line back to the real
     spot if that is far. Only a crowd, more than MANY of one side and type in one place, shares a marker with its number on it. */
  const MANY = 8;
  /* markers are a little smaller while the whole peninsula is in view */
  const size = () => Math.round(Math.max(21, Math.min(28, 21 + (view.w - 2000) / 300)));
  /* specialized special forces wear their emblem, bigger than a symbol so that it can be told what it is. They never share a marker or a block.
     room: how much space one takes, with the name under a flag */
  const logo = (u) => (st.logo ? st.logo(u) : null), high = () => Math.round(size() * 1.65);
  const roomOf = (u, e) => { const [w, h] = plateOf(e, high()), t = under(e); return [Math.max(w, t ? t.length * 6.6 + 14 : 0) + 5, h + 8 + (hurt(u) ? 8 : 0) + (t ? 17 : 0)]; }, hurt = (u) => !!st.doc && C.percent(st.doc, u) < 100;
  function arrange() {
    const W = view.w, H = W * ASPECT, z = size(), BW = Math.round(z * 1.18) + 3, BH = z + 6, picks = st.picks || new Set(), own = picks.size <= MANY, crowds = [], spots = [];
    if (st.units === false) return [];
    (st.list || []).filter((u) => u.lon != null).forEach((u, nr) => {
      const ax = lx(u.lon) * W, ay = ly(u.lat) * H, alone = (own && picks.has(u.id)) || !!logo(u), c = alone ? null : crowds.find((g) => !g.one && g.s === u.s && g.k === u.k && Math.hypot(g.ax - ax, g.ay - ay) < 24);
      if (c) c.list.push({ u, ax, ay, nr }); else crowds.push({ s: u.s, k: u.k, ax, ay, one: alone, list: [{ u, ax, ay, nr }] });
    });
    crowds.forEach((g) => {
      if (g.list.length > MANY) { const n = g.list.length, x = g.list.reduce((t, v) => t + v.ax, 0) / n, y = g.list.reduce((t, v) => t + v.ay, 0) / n; spots.push({ s: g.s, x, y, ax: x, ay: y, many: 1, in: [{ list: g.list.map((v) => v.u) }] }); return; }
      g.list.forEach(({ u, ax, ay, nr }) => { const e = logo(u), p = !e && spots.find((q) => !q.many && !q.e && q.s === u.s && Math.hypot(q.ax - ax, q.ay - ay) < 6), one = { list: [u], nr }; if (p) p.in.push(one); else spots.push({ s: u.s, x: ax, y: ay, ax, ay, e, cell: e ? roomOf(u, e) : null, in: [one] }); });
    });
    /* units on one spot stand in a block, always in the same order; whole blocks are then pushed apart until none overlap */
    spots.forEach((p) => { p.in.sort((a, b) => a.nr - b.nr); const n = p.in.length; p.cell = p.cell || [BW, BH]; p.cols = Math.ceil(Math.sqrt(n)); p.w = p.cols * p.cell[0] + (p.many ? 28 : 0); p.h = Math.ceil(n / p.cols) * p.cell[1]; });
    for (let turn = 0, hit = true; hit && turn < 60; turn++) {
      hit = false;
      for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) {
        const a = spots[i], b = spots[j], dx = b.x - a.x, dy = b.y - a.y, ox = (a.w + b.w) / 2 - Math.abs(dx), oy = (a.h + b.h) / 2 - Math.abs(dy);
        if (ox < 0.5 || oy < 0.5) continue;
        hit = true;
        if (ox <= oy) { const m = (dx < 0 ? -1 : 1) * ox / 2; a.x -= m; b.x += m; }
        else { const up = Math.abs(dy) < 1 && a.s !== b.s ? (a.s === "r" ? 1 : -1) : dy < 0 ? -1 : 1, m = up * oy / 2; a.y -= m; b.y += m; }
      }
    }
    return spots.flatMap((p) => p.in.map((m, i) => { const row = Math.floor(i / p.cols), inRow = Math.min(p.cols, p.in.length - row * p.cols); return { list: m.list, s: p.s, x: p.x + ((i % p.cols) - (inRow - 1) / 2) * p.cell[0], y: p.y + (row + 0.5) * p.cell[1] - p.h / 2, w: p.many ? p.w : p.cell[0], h: p.cell[1], ax: p.ax, ay: p.ay, px: p.x, py: p.y, first: !i }; }));
  }
  /* how far the one picked unit can still go this turn (dashed), and how far it can hit (solid) */
  function drawReach() {
    /* ground and water: what the terrain lets it reach. Planes fly over everything, so theirs is a circle */
    const a = st.reach && st.reach.area, el = q(".rng.way"); el.style.display = a ? "" : "none"; if (a) { const d = reachPath(a, st.reach.km); if (el.__d !== d) el.setAttribute("d", el.__d = d); }
    ring(q(".rng"), a ? null : st.reach); ring(q(".rng.hits"), st.fire);
  }
  function ring(el, r) {
    el.style.display = r ? "" : "none"; if (!r) return;
    const [x, y] = pt([r.lon, r.lat]); el.setAttribute("cx", x.toFixed(1)); el.setAttribute("cy", y.toFixed(1)); el.setAttribute("r", Math.max(1, r.km / (19 * 87.5) * M.w).toFixed(1));
  }
  function drawUnits() {
    if (!view.w) return;
    const hl = st.hl || new Set(), picks = st.picks || new Set(), z = size(), back = focusMark(units), k = M.w / view.w;
    nodes = arrange();
    q(".leads").innerHTML = nodes.filter((n) => n.first && Math.hypot(n.px - n.ax, n.py - n.ay) > 26).map((n) => `<path d="M${(n.px * k).toFixed(1)} ${(n.py * k).toFixed(1)}L${(n.ax * k).toFixed(1)} ${(n.ay * k).toFixed(1)}"/><circle cx="${(n.ax * k).toFixed(1)}" cy="${(n.ay * k).toFixed(1)}" r="${(3 * k).toFixed(2)}"/>`).join("");
    const h = nodes.map((g) => {
      const u = g.list[0], n = g.list.length, ids = g.list.map((x) => x.id), on = ids.every((i) => picks.has(i)), e = logo(u), what = C.SIDES[u.s].name + " " + C.KIND[u.k].name.toLowerCase() + (e ? ", " + e.name + " of " + e.of : "");
      const left = st.doc ? g.list.reduce((t, x) => t + C.percent(st.doc, x), 0) / n : 100, cut = Math.max(0, ...g.list.map((x) => x.cut || 0)), load = g.list.reduce((t, x) => t + ((st.aboard || {})[x.id] || 0), 0), all = (f) => !!st.doc && g.list.every((x) => f(x)), tag = cut ? "Cut " + cut : all((x) => C.off(st.doc, x) || C.hushed(st.doc, x)) ? "Off" : all(C.ghost) ? "Hidden" : all((x) => x.up) ? "Surfaced" : "";
      const title = (n === 1 ? u.name + ", " + what : n + " " + what + " units") + (left < 100 ? ". " + Math.round(left) + "% of its strength" : "") + (cut ? ". Cut off for " + cut + (cut === 1 ? " Reaction" : " Reactions") : "") + (load ? ". " + load + " on board" : "") + (tag && !cut ? ". " + { Off: "Switched off", Hidden: "Hidden from the enemy", Surfaced: "On the surface" }[tag] : "");
      const bar = left < 100 ? `<u><s style="width:${left}%"></s></u>` : "";
      return `<button type="button" class="un${n > 1 ? " crowd" : ""}${e ? " sfu" : ""}${ids.some((i) => hl.has(i)) ? " hl" : ""}" data-id="${esc(u.id)}" data-ids="${esc(ids.join(" "))}" aria-pressed="${on}" aria-label="${esc(title)}" title="${esc(title)}" style="left:${g.x.toFixed(1)}px;top:${g.y.toFixed(1)}px">${e ? `<span class="pl">${emblem(u.s, e, high())}${bar}</span>${under(e) ? `<small>${esc(under(e))}</small>` : ""}` : sym(u.s, u.k, z) + bar}${tag ? `<i data-n="${tag}"></i>` : ""}${load ? `<q class="num">${load}</q>` : ""}${n > 1 ? `<b class="num">${n}</b>` : ""}${on && picks.size === 1 ? `<em>${esc(u.name)}</em>` : ""}</button>`;
    }).join("");
    if (units.__h !== h) { units.innerHTML = units.__h = h; if (back) back(); }
    drawNames();
  }
  const more = (e) => e.shiftKey || e.ctrlKey || e.metaKey;
  world.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    if (e.button === 1) e.preventDefault();
    const un = e.button ? null : e.target.closest(".un");
    drag = { x: e.clientX, y: e.clientY, moved: false };
    if (e.button === 1) drag.pan = { cx: view.cx, cy: view.cy };
    else if (st.brush) { drag.stroke = [onMap(toLL(e.clientX, e.clientY))]; drawBrush(drag.stroke[0]); }
    else if (un && !st.placing) {
      /* a picked unit takes the other picked ones along */
      const ids = un.dataset.ids.split(" "), all = st.picks && ids.every((i) => st.picks.has(i)) && !more(e) ? [...st.picks] : ids;
      Object.assign(drag, { un, id: un.dataset.id, ids, all: ids.concat(all.filter((i) => !ids.includes(i))) });
      drag.els = [...units.querySelectorAll(".un")].filter((x) => x.dataset.ids.split(" ").some((i) => drag.all.includes(i))).map((el) => ({ el, x: parseFloat(el.style.left), y: parseFloat(el.style.top) }));
    } else drag.pan = { cx: view.cx, cy: view.cy };
    if (drag.pan) world.classList.add("panning");
    world.setPointerCapture(e.pointerId);
  });
  world.addEventListener("pointermove", (e) => {
    if (st.brush && !drag) drawBrush(onMap(toLL(e.clientX, e.clientY)));
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    if (drag.stroke) { const p = onMap(toLL(e.clientX, e.clientY)); if (drag.stroke.length < 300 && C.km(drag.stroke[drag.stroke.length - 1], p) > brushKm() / 3) drag.stroke.push(p); drawBrush(p); }
    else if (drag.un) {
      if (!o.canMove || !drag.all.every(o.canMove)) return;
      drag.els.forEach((v) => { v.el.classList.add("dragging"); v.el.style.left = v.x + dx + "px"; v.el.style.top = v.y + dy + "px"; });
    } else if (drag.pan) {
      const W = view.w * drawn(), H = W * ASPECT; view.moved = true;
      view.cx = drag.pan.cx - dx / W * (M.lon1 - M.lon0); view.cy = drag.pan.cy + dy / H * (M.lat1 - M.lat0);
      layout();
    }
  });
  const end = (e) => {
    if (!drag) return;
    const d = drag; drag = null; world.classList.remove("panning");
    if (d.stroke) { drawBrush(null); if (o.onPaint) o.onPaint(d.stroke.map((p) => [+p[0].toFixed(3), +p[1].toFixed(3)]), brushKm()); return; }
    if (d.un) {
      const box = host.getBoundingClientRect(), off = e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
      if (d.moved && off) back();   /* let go over a panel or the menu: nothing moves */
      else if (d.moved && o.canMove && d.all.every(o.canMove)) {
        /* the marker's middle, not the pointer, is where the unit ends up */
        const r = world.getBoundingClientRect(), v = d.els.find((x) => x.el === d.un), [lon, lat] = toLL(r.left + v.x + e.clientX - d.x, r.top + v.y + e.clientY - d.y); units.__h = null;
        if (o.onMove) o.onMove(d.all, ...onMap([lon, lat]));
      } else if (!d.moved && o.onSelect) o.onSelect(d.ids, more(e));
      return;
    }
    if (!d.moved) { const [lon, lat] = toLL(e.clientX, e.clientY); if (st.placing) o.onPlace && o.onPlace(lon, lat); else o.onSelect && o.onSelect([], more(e)); }
  };
  /* give up a drag: the markers go back to where the units are */
  function back() { drag = null; world.classList.remove("panning"); units.__h = null; drawBrush(null); drawUnits(); }
  const esc_ = (e) => { if (e.key === "Escape" && drag) { e.stopPropagation(); back(); } };
  document.addEventListener("keydown", esc_, true);
  world.addEventListener("pointerup", end);
  world.addEventListener("pointercancel", back);
  world.addEventListener("pointerleave", () => { if (!drag) drawBrush(null); });
  /* units dragged in from the panel beside the map */
  const ours = (e) => e.dataTransfer && [...e.dataTransfer.types].includes("text/sentinel-units");
  host.addEventListener("dragover", (e) => { if (!ours(e) || !o.onDrop) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; host.classList.add("drop"); });
  host.addEventListener("dragleave", (e) => { if (!host.contains(e.relatedTarget)) host.classList.remove("drop"); });
  host.addEventListener("drop", (e) => { host.classList.remove("drop"); if (!ours(e) || !o.onDrop) return; e.preventDefault(); const [lon, lat] = toLL(e.clientX, e.clientY); o.onDrop(e.dataTransfer.getData("text/sentinel-units").split(" "), lon, lat); });
  /* the keyboard: Enter or Space on a unit picks it */
  units.addEventListener("click", (e) => { const un = e.target.closest(".un"); if (un && e.detail === 0) o.onSelect && o.onSelect(un.dataset.ids.split(" "), more(e)); });
  host.addEventListener("wheel", (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY); }, { passive: false });
  host.querySelector(".ctl").addEventListener("click", (e) => { const b = e.target.closest("[data-z]"); if (!b) return; if (b.dataset.z === "0") { view.w = 0; view.moved = false; layout(); } else zoom(+b.dataset.z > 0 ? 1.4 : 1 / 1.4); });
  const ro = new ResizeObserver(() => layout()); ro.observe(host);

  return {
    update(s) {
      st = s; world.classList.toggle("placing", !!s.placing || !!s.brush);
      if (!s.brush) drawBrush(null);
      const key = q(".key"); if (key.__h !== s.key) key.innerHTML = key.__h = s.key || "";
      if (o.watch && !view.moved) layout();
      drawGround(); drawReach(); drawFine(); if (!drag || !drag.un) drawUnits();
    },
    center(lon, lat, w) { view.cx = lon; view.cy = lat; if (w) view.w = w; layout(); },
    destroy() { ro.disconnect(); document.removeEventListener("keydown", esc_, true); }
  };
}
