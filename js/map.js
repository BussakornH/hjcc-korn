/* The war map: a relief picture of Korea, with who holds the ground, provinces, rivers, cities and units on top.
   Drag the map to pan, scroll to zoom, drag a unit to move it, click a unit to pick it. Shift and drag, or the select tool, picks every unit in a box.
   With the brush on, a drag gives ground to a side. */
import { sym, esc, cls, focusMark, ic, I } from "./ui.js";
import { PROVINCES, RIVERS, LAKES } from "./geo.js";
import { shapes, Y38 } from "./ground.js";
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

export function createMap(host, o) {
  host.classList.add("map");
  host.innerHTML = `<div class="world"><img class="on-d" src="/img/map-dark.jpg" alt="" draggable="false"><img class="on-l" src="/img/map-light.jpg" alt="" draggable="false">
<div class="fine"></div>
<svg class="ov" aria-hidden="true" viewBox="0 0 ${M.w} ${M.h}" style="position:absolute;inset:0;width:100%;height:100%"><defs>
${Object.keys(PROVINCES).map((k) => `<path id="kp-${k}" class="ks" d="${PROVINCES[k].d}"/>`).join("")}
<clipPath id="k-land">${Object.keys(PROVINCES).map((k) => `<use href="#kp-${k}"/>`).join("")}</clipPath>
<clipPath id="k-n"><path d="M0 0H${M.w}V${Y38}H0Z"/></clipPath><clipPath id="k-s"><path d="M0 ${Y38}H${M.w}V${M.h}H0Z"/></clipPath>
<clipPath id="k-r"><path class="sr" clip-rule="evenodd"/></clipPath><clipPath id="k-b"><path class="sb" clip-rule="evenodd"/></clipPath>
<pattern id="k-hr" class="pat" data-turn="45" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M3.5 0V7" stroke="var(--red)" stroke-width="1.5"/></pattern>
<pattern id="k-hb" class="pat" data-turn="-45" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M3.5 0V7" stroke="var(--blu)" stroke-width="1.5"/></pattern>
<pattern id="k-hx" class="pat" data-turn="45" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M2.5 0V10" stroke="var(--red)" stroke-width="2.2"/><path d="M7.5 0V10" stroke="var(--blu)" stroke-width="2.2"/></pattern>
</defs><g clip-path="url(#k-land)"><g class="held"><path class="sr tint" fill="var(--red)" fill-rule="evenodd"/><path class="sb tint" fill="var(--blu)" fill-rule="evenodd"/>
<g clip-path="url(#k-s)"><path class="sr" fill="url(#k-hr)" fill-rule="evenodd"/></g><g clip-path="url(#k-n)"><path class="sb" fill="url(#k-hb)" fill-rule="evenodd"/></g><path class="sh" fill="url(#k-hx)" fill-rule="evenodd"/></g></g>
<g class="pfill"></g>
<g class="water" fill="none">${Object.values(RIVERS).map((d) => `<path d="${d}"/>`).join("")}${Object.values(LAKES).map((d) => `<path class="lake" d="${d}"/>`).join("")}</g>
<g class="plines" fill="none"></g>
<g class="line" clip-path="url(#k-land)" fill="none"><path class="par" d="M0 ${Y38}H${M.w}"/><g clip-path="url(#k-r)"><path class="sr" stroke="var(--red)"/></g><g clip-path="url(#k-b)"><path class="sr" stroke="var(--blu)"/></g></g>
<g class="br" fill="none" stroke-linecap="round" stroke-linejoin="round"></g><g class="leads" fill="none"></g></svg><div class="names"></div><div class="units"></div></div>
<div class="tb ctl"><button type="button" data-z="1" aria-label="Zoom in" title="Zoom in">${ic(I.plus)}</button><button type="button" data-z="-1" aria-label="Zoom out" title="Zoom out">${ic(I.minus)}</button></div>
<div class="mft"><span class="scale"><i class="sbar"></i>100 km</span><span class="key"></span><span class="credit">Map data © OpenStreetMap contributors, Overture Maps</span></div>`;
  const world = host.querySelector(".world"), units = host.querySelector(".units"), q = (s) => host.querySelector(s), all = (s) => [...host.querySelectorAll(s)];
  const view = o.view || {};
  let st = {}, drag = null, seen = null, nodes = [];

  /* the starting zoom follows the height as well as the width, so a wide window still shows the whole peninsula */
  function fit() { if (!view.w) { view.w = Math.max(host.clientWidth, 1300, Math.min(host.clientWidth * 2.1, host.clientHeight * 2)); view.cx = 127.4; view.cy = 37.9; } }
  function layout() {
    fit();
    const W = view.w, H = W * ASPECT, hw = host.clientWidth, hh = host.clientHeight;
    world.style.width = W + "px"; world.style.height = H + "px";
    world.style.left = Math.round(hw / 2 - lx(view.cx) * W) + "px"; world.style.top = Math.round(hh / 2 - ly(view.cy) * H) + "px";
    host.querySelector(".sbar").style.width = Math.round(W * 100 / ((M.lon1 - M.lon0) * 87.5)) + "px";
    drawScale(); drawFine();
    /* markers and names keep clear of each other on the screen, so they are laid out again at every zoom */
    if (host.__w !== W) { host.__w = W; if (!drag || !drag.un) drawUnits(); }
  }
  function zoom(f, px, py) {
    const r = world.getBoundingClientRect(), hr = host.getBoundingClientRect();
    px = px == null ? hr.left + hr.width / 2 : px; py = py == null ? hr.top + hr.height / 2 : py;
    const lon = M.lon0 + (px - r.left) / r.width * (M.lon1 - M.lon0), lat = M.lat1 - (py - r.top) / r.height * (M.lat1 - M.lat0);
    const w2 = Math.max(host.clientWidth * 0.9, Math.min(10260, view.w * f));
    const k = view.w / w2;
    view.cx = lon - (lon - view.cx) * k; view.cy = lat - (lat - view.cy) * k; view.w = w2;
    layout();
  }
  const toLL = (x, y) => { const r = world.getBoundingClientRect(); return [M.lon0 + (x - r.left) / r.width * (M.lon1 - M.lon0), M.lat1 - (y - r.top) / r.height * (M.lat1 - M.lat0)]; };
  const pt = (p) => [lx(p[0]) * M.w, ly(p[1]) * M.h];
  const onMap = (p) => [Math.max(M.lon0, Math.min(M.lon1, p[0])), Math.max(M.lat0, Math.min(M.lat1, p[1]))];
  /* lines and stripes keep their size on the screen at every zoom */
  function drawScale() {
    const k = (M.w / (view.w || M.w)).toFixed(3); if (host.__k === k) return; host.__k = k;
    all(".pat").forEach((p) => p.setAttribute("patternTransform", `rotate(${p.dataset.turn}) scale(${k})`));
  }
  function drawGround() {
    const d = st.doc; if (!d) return;
    const g = shapes(d), by = st.by === "province", on = st.ground !== false;
    q(".held").style.display = on && !by ? "" : "none"; q(".line").style.display = on ? "" : "none";
    if (seen !== g) { seen = g; [["sr", g.r], ["sb", g.b], ["sh", g.hot]].forEach(([c, v]) => all("." + c).forEach((p) => p.setAttribute("d", v))); }
    /* provinces: outlined in the colour of the side that holds nine tenths of them, the contested ones last so their outline is on top */
    const ks = Object.keys(PROVINCES).sort((a, b) => (g.share[a].s ? 0 : 1) - (g.share[b].s ? 0 : 1)), ink = (s) => (s === "r" ? "var(--red)" : s === "b" ? "var(--blu)" : "var(--ink)");
    const lines = st.provinces === false ? "" : ks.map((k) => `<use href="#kp-${k}" stroke="${ink(g.share[k].s)}"/>`).join("");
    const fills = on && by ? ks.map((k) => `<use href="#kp-${k}" ${g.share[k].s ? `class="tint" fill="${ink(g.share[k].s)}"` : `fill="url(#k-hx)"`}/>`).join("") : "";
    [[q(".plines"), lines], [q(".pfill"), fills]].forEach(([el, h]) => { if (el.__h !== h) el.innerHTML = el.__h = h; });
    q(".water").style.display = st.terrain === false ? "none" : "";
  }
  /* names: each takes the first free place around its spot; a name with no free place is left out until there is room */
  function drawNames() {
    if (!st.doc) return;
    const d = st.doc, W = view.w, H = W * ASPECT, at = (lon, lat) => [lx(lon) * W, ly(lat) * H], share = shapes(d).share;
    const taken = nodes.map((n) => [n.x - n.w / 2, n.y - n.h / 2, n.x + n.w / 2, n.y + n.h / 2]), out = [];
    const free = (b) => !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
    /* tries: [dx, dy] of the middle of the name from its spot */
    const put = (c, html, x, y, w, h, tries, must, extra) => {
      let p = tries.find(([a, b]) => free([x + a - w / 2, y + b - h / 2, x + a + w / 2, y + b + h / 2])); if (!p) { if (!must) return; p = tries[0]; }
      taken.push([x + p[0] - w / 2, y + p[1] - h / 2, x + p[0] + w / 2, y + p[1] + h / 2]);
      out.push(`${extra || ""}<span class="nm ${c}" style="left:${(x + p[0]).toFixed(1)}px;top:${(y + p[1]).toFixed(1)}px">${html}</span>`);
    };
    const long = (t, z) => t.length * z * 0.6 + 4;
    /* a city a side holds has that side's colour and shape (diamond or square); a contested one says so and has a frame */
    if (st.cities !== false) C.CITIES.filter((c) => c[3] || W > 2600).forEach((c) => {
      const s = d.held[c[0]], hot = d.siege[c[0]], [x, y] = at(c[1], c[2]), t = c[0] + (hot ? ", contested" : ""), w = long(t, 12), k = w / 2 + 9;
      put("city" + (s ? " own " + cls(s) : "") + (hot ? " hot" : ""), esc(t), x, y, w, 15, [[k, 0], [-k, 0], [0, 15], [0, -15], [k, 12], [k, -12], [-k, 12], [-k, -12]], !!hot, `<i class="dot${s ? " own " + cls(s) : ""}${hot ? " hot" : ""}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px"></i>`);
    });
    const around = [0, -20, 20, -40, 40, -60, 60].flatMap((y) => [[0, y], [-44, y], [44, y]]), some = [[0, 0], [0, -14], [0, 14], [0, -28], [0, 28]];
    if (st.provinces !== false) Object.keys(PROVINCES).forEach((k) => {
      const P = PROVINCES[k], p = share[k], [x, y] = at(...P.at), say = st.by === "province" && !p.s ? `Pact ${p.r}%, UN ${p.b}%` : "";
      put("prov " + cls(p.s), esc(P.name) + (say ? `<small>${say}</small>` : ""), x, y, Math.max(long(P.name, 13), long(say, 12)), say ? 32 : 17, around);
    });
    if (st.terrain !== false) NAMES.filter((n) => W >= n[4]).forEach((n) => { const [x, y] = at(n[2], n[3]); put(n[0], esc(n[1]), x, y, long(n[1], n[0] === "range" ? 13.5 : 12) + (n[0] === "peak" ? 12 : 0), 15, some); });
    const h = out.join(""), el = q(".names"); if (el.__h !== h) el.innerHTML = el.__h = h;
  }
  /* the sharp tiles, once the big picture would be stretched */
  function drawFine() {
    const el = q(".fine"), W = view.w, H = W * ASPECT, dark = (host.closest("[data-theme]") || {}).dataset?.theme !== "light";
    let h = "";
    if (W * (window.devicePixelRatio || 1) > M.w * 1.25 && host.clientWidth) {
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
  function arrange() {
    const W = view.w, H = W * ASPECT, z = size(), BW = Math.round(z * 1.18) + 3, BH = z + 6, picks = st.picks || new Set(), own = picks.size <= MANY, crowds = [], spots = [];
    if (st.units === false) return [];
    (st.list || []).filter((u) => u.lon != null).forEach((u, nr) => {
      const ax = lx(u.lon) * W, ay = ly(u.lat) * H, gone = st.doc ? C.isGone(st.doc, u) : false, c = own && picks.has(u.id) ? null : crowds.find((g) => !g.one && g.gone === gone && g.s === u.s && g.k === u.k && Math.hypot(g.ax - ax, g.ay - ay) < 24);
      if (c) c.list.push({ u, ax, ay, nr }); else crowds.push({ s: u.s, k: u.k, ax, ay, gone, one: own && picks.has(u.id), list: [{ u, ax, ay, nr }] });
    });
    crowds.forEach((g) => {
      if (g.list.length > MANY) { const n = g.list.length, x = g.list.reduce((t, v) => t + v.ax, 0) / n, y = g.list.reduce((t, v) => t + v.ay, 0) / n; spots.push({ s: g.s, x, y, ax: x, ay: y, many: 1, in: [{ list: g.list.map((v) => v.u), gone: g.gone }] }); return; }
      g.list.forEach(({ u, ax, ay, nr }) => { const p = spots.find((q) => !q.many && q.s === u.s && Math.hypot(q.ax - ax, q.ay - ay) < 6), one = { list: [u], gone: g.gone, nr }; if (p) p.in.push(one); else spots.push({ s: u.s, x: ax, y: ay, ax, ay, in: [one] }); });
    });
    /* units on one spot stand in a block, always in the same order; whole blocks are then pushed apart until none overlap */
    spots.forEach((p) => { p.in.sort((a, b) => a.nr - b.nr); const n = p.in.length; p.cols = Math.ceil(Math.sqrt(n)); p.w = p.cols * BW + (p.many ? 28 : 0); p.h = Math.ceil(n / p.cols) * BH; });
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
    return spots.flatMap((p) => p.in.map((m, i) => { const row = Math.floor(i / p.cols), inRow = Math.min(p.cols, p.in.length - row * p.cols); return { list: m.list, gone: m.gone, s: p.s, x: p.x + ((i % p.cols) - (inRow - 1) / 2) * BW, y: p.y + (row + 0.5) * BH - p.h / 2, w: p.many ? p.w : BW, h: BH, ax: p.ax, ay: p.ay, px: p.x, py: p.y, first: !i }; }));
  }
  function drawUnits() {
    if (!view.w) return;
    const hl = st.hl || new Set(), dim = st.dim || null, picks = st.picks || new Set(), z = size(), back = focusMark(units), k = M.w / view.w;
    nodes = arrange();
    q(".leads").innerHTML = nodes.filter((n) => n.first && Math.hypot(n.px - n.ax, n.py - n.ay) > 26).map((n) => `<path d="M${(n.px * k).toFixed(1)} ${(n.py * k).toFixed(1)}L${(n.ax * k).toFixed(1)} ${(n.ay * k).toFixed(1)}"/><circle cx="${(n.ax * k).toFixed(1)}" cy="${(n.ay * k).toFixed(1)}" r="${(3 * k).toFixed(2)}"/>`).join("");
    const h = nodes.map((g) => {
      const u = g.list[0], n = g.list.length, ids = g.list.map((x) => x.id), on = ids.every((i) => picks.has(i)), what = C.SIDES[u.s].name + " " + C.KIND[u.k].name.toLowerCase();
      const left = st.doc ? g.list.reduce((t, x) => t + C.percent(st.doc, x), 0) / n : 100, cut = Math.max(0, ...g.list.map((x) => x.cut || 0));
      const title = (n === 1 ? u.name + ", " + what : n + " " + what + " units") + (g.gone ? ". Destroyed, leaves the map when its battle closes" : left < 100 ? ". " + Math.round(left) + "% of its strength" : "") + (cut ? ". Cut off for " + cut + (cut === 1 ? " Reaction" : " Reactions") : "");
      return `<button type="button" class="un${n > 1 ? " crowd" : ""}${g.gone ? " gone" : ""}${ids.some((i) => hl.has(i)) ? " hl" : ""}${dim && !ids.some((i) => dim.has(i)) ? " dim" : ""}" data-id="${esc(u.id)}" data-ids="${esc(ids.join(" "))}" aria-pressed="${on}" aria-label="${esc(title)}" title="${esc(title)}" style="left:${g.x.toFixed(1)}px;top:${g.y.toFixed(1)}px">${sym(u.s, u.k, z)}${left < 100 && !g.gone ? `<u><s style="width:${left}%"></s></u>` : ""}${cut ? `<i data-n="Cut ${cut}"></i>` : ""}${n > 1 ? `<b class="num">${n}</b>` : ""}${on && picks.size === 1 ? `<em>${esc(u.name)}</em>` : ""}</button>`;
    }).join("");
    if (units.__h !== h) { units.innerHTML = units.__h = h; if (back) back(); }
    drawNames();
  }
  /* the box drawn with the select tool */
  const boxOf = (a, b) => { const r = world.getBoundingClientRect(); return [Math.min(a.x, b.x) - r.left, Math.min(a.y, b.y) - r.top, Math.max(a.x, b.x) - r.left, Math.max(a.y, b.y) - r.top]; };
  const inBox = (v) => nodes.filter((n) => !n.gone && n.x > v[0] && n.x < v[2] && n.y > v[1] && n.y < v[3]).flatMap((n) => n.list.map((u) => u.id));
  function drawBox(v) {
    let el = q(".selbox"); if (!v) { if (el) el.remove(); units.querySelectorAll(".in").forEach((x) => x.classList.remove("in")); return; }
    if (!el) { el = document.createElement("div"); el.className = "selbox"; world.appendChild(el); }
    Object.assign(el.style, { left: v[0] + "px", top: v[1] + "px", width: v[2] - v[0] + "px", height: v[3] - v[1] + "px" });
    const ids = new Set(inBox(v)); units.querySelectorAll(".un").forEach((x) => x.classList.toggle("in", ids.has(x.dataset.id))); el.dataset.n = ids.size || "";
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
    } else if (o.onBox && !st.placing && (st.tool === "select" || e.shiftKey)) drag.box = { x: e.clientX, y: e.clientY };
    else drag.pan = { cx: view.cx, cy: view.cy };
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
    else if (drag.box) drawBox(boxOf(drag.box, { x: e.clientX, y: e.clientY }));
    else if (drag.un) {
      if (!o.canMove || !drag.all.every(o.canMove)) return;
      drag.els.forEach((v) => { v.el.classList.add("dragging"); v.el.style.left = v.x + dx + "px"; v.el.style.top = v.y + dy + "px"; });
    } else if (drag.pan) {
      const W = view.w, H = W * ASPECT;
      view.cx = drag.pan.cx - dx / W * (M.lon1 - M.lon0); view.cy = drag.pan.cy + dy / H * (M.lat1 - M.lat0);
      layout();
    }
  });
  const end = (e) => {
    if (!drag) return;
    const d = drag; drag = null; world.classList.remove("panning");
    if (d.stroke) { drawBrush(null); if (o.onPaint) o.onPaint(d.stroke.map((p) => [+p[0].toFixed(3), +p[1].toFixed(3)]), brushKm()); return; }
    if (d.box) { drawBox(null); if (d.moved) o.onBox(inBox(boxOf(d.box, { x: e.clientX, y: e.clientY })), more(e)); else if (o.onSelect && !more(e)) o.onSelect([], false); return; }
    if (d.un) {
      if (d.moved && o.canMove && d.all.every(o.canMove)) {
        /* the marker's middle, not the pointer, is where the unit ends up */
        const r = world.getBoundingClientRect(), v = d.els.find((x) => x.el === d.un), [lon, lat] = toLL(r.left + v.x + e.clientX - d.x, r.top + v.y + e.clientY - d.y); units.__h = null;
        if (o.onMove) o.onMove(d.all, ...onMap([lon, lat]));
      } else if (!d.moved && o.onSelect) o.onSelect(d.ids, more(e));
      return;
    }
    if (!d.moved) { const [lon, lat] = toLL(e.clientX, e.clientY); if (st.placing) o.onPlace && o.onPlace(lon, lat); else o.onSelect && o.onSelect([], more(e)); }
  };
  world.addEventListener("pointerup", end);
  world.addEventListener("pointercancel", () => { drag = null; world.classList.remove("panning"); drawBox(null); units.__h = null; drawUnits(); });
  world.addEventListener("pointerleave", () => { if (!drag) drawBrush(null); });
  /* units dragged in from the panel beside the map */
  const ours = (e) => e.dataTransfer && [...e.dataTransfer.types].includes("text/sentinel-units");
  host.addEventListener("dragover", (e) => { if (!ours(e) || !o.onDrop) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; host.classList.add("drop"); });
  host.addEventListener("dragleave", (e) => { if (!host.contains(e.relatedTarget)) host.classList.remove("drop"); });
  host.addEventListener("drop", (e) => { host.classList.remove("drop"); if (!ours(e) || !o.onDrop) return; e.preventDefault(); const [lon, lat] = toLL(e.clientX, e.clientY); o.onDrop(e.dataTransfer.getData("text/sentinel-units").split(" "), lon, lat); });
  /* the keyboard: Enter or Space on a unit picks it */
  units.addEventListener("click", (e) => { const un = e.target.closest(".un"); if (un && e.detail === 0) o.onSelect && o.onSelect(un.dataset.ids.split(" "), more(e)); });
  host.addEventListener("wheel", (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY); }, { passive: false });
  host.querySelector(".ctl").addEventListener("click", (e) => { const b = e.target.closest("[data-z]"); if (b) zoom(+b.dataset.z > 0 ? 1.4 : 1 / 1.4); });
  const ro = new ResizeObserver(() => layout()); ro.observe(host);

  return {
    update(s) {
      st = s; world.classList.toggle("placing", !!s.placing || !!s.brush || s.tool === "select");
      if (!s.brush) drawBrush(null);
      const key = q(".key"); if (key.__h !== s.key) key.innerHTML = key.__h = s.key || "";
      drawGround(); drawFine(); if (!drag || !drag.un) drawUnits();
    },
    center(lon, lat, w) { view.cx = lon; view.cy = lat; if (w) view.w = w; layout(); },
    destroy() { ro.disconnect(); }
  };
}
