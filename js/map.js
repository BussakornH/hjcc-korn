/* The war map: a relief picture of Korea, with who holds the ground, provinces, rivers, cities and units on top.
   Drag the map to pan, scroll to zoom, drag a unit to move it, click a unit to pick it. With the brush on, a drag gives ground to a side. */
import { sym, esc, cls, focusMark } from "./ui.js";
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
${Object.keys(PROVINCES).map((k) => `<path id="kp-${k}" d="${PROVINCES[k].d}"/>`).join("")}
<clipPath id="k-land">${Object.keys(PROVINCES).map((k) => `<use href="#kp-${k}"/>`).join("")}</clipPath>
<clipPath id="k-n"><path d="M0 0H${M.w}V${Y38}H0Z"/></clipPath><clipPath id="k-s"><path d="M0 ${Y38}H${M.w}V${M.h}H0Z"/></clipPath>
<clipPath id="k-r"><path class="sr" clip-rule="evenodd"/></clipPath><clipPath id="k-b"><path class="sb" clip-rule="evenodd"/></clipPath>
<pattern id="k-hr" class="pat" data-turn="45" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M4 0V8" stroke="var(--red)" stroke-width="2.4"/></pattern>
<pattern id="k-hb" class="pat" data-turn="-45" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M4 0V8" stroke="var(--blu)" stroke-width="2.4"/></pattern>
<pattern id="k-hx" class="pat" data-turn="45" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M3.5 0V14" stroke="var(--red)" stroke-width="4"/><path d="M10.5 0V14" stroke="var(--blu)" stroke-width="4"/></pattern>
</defs><g clip-path="url(#k-land)"><g class="held"><path class="sr tint" fill="var(--red)" fill-rule="evenodd"/><path class="sb tint" fill="var(--blu)" fill-rule="evenodd"/>
<g clip-path="url(#k-s)"><path class="sr" fill="url(#k-hr)" fill-rule="evenodd"/></g><g clip-path="url(#k-n)"><path class="sb" fill="url(#k-hb)" fill-rule="evenodd"/></g><path class="sh" fill="url(#k-hx)" fill-rule="evenodd"/></g></g>
<g class="pfill"></g>
<g class="water" fill="none">${Object.values(RIVERS).map((d) => `<path d="${d}"/>`).join("")}${Object.values(LAKES).map((d) => `<path class="lake" d="${d}"/>`).join("")}</g>
<g class="plines" fill="none"></g>
<g class="line" clip-path="url(#k-land)" fill="none"><path class="par" d="M0 ${Y38}H${M.w}"/><g clip-path="url(#k-r)"><path class="sr" stroke="var(--red)"/></g><g clip-path="url(#k-b)"><path class="sr" stroke="var(--blu)"/></g></g>
<g class="br" fill="none" stroke-linecap="round" stroke-linejoin="round"></g></svg><div class="names"></div><div class="cities"></div><div class="units"></div></div>
<div class="tb ctl" style="right:12px;bottom:12px;flex-direction:column"><button type="button" data-z="1" aria-label="Zoom in" title="Zoom in" style="border-right:0;border-bottom:1px solid var(--ln);padding:0"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M10 4v12M4 10h12"/></svg></button><button type="button" data-z="-1" aria-label="Zoom out" title="Zoom out" style="padding:0"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M4 10h12"/></svg></button></div>
<div class="scale" style="position:absolute;left:12px;bottom:12px;font-size:12px;line-height:1.3;color:var(--mut);pointer-events:none"><div class="sbar" style="height:6px;border:1px solid var(--ed);border-top:0;margin-bottom:4px"></div>100 km</div><div class="credit">Map data © OpenStreetMap contributors, Overture Maps</div>`;
  const world = host.querySelector(".world"), units = host.querySelector(".units"), cities = host.querySelector(".cities"), q = (s) => host.querySelector(s), all = (s) => [...host.querySelectorAll(s)];
  const view = o.view || {};
  let st = {}, drag = null, seen = null;

  /* the starting zoom follows the height as well as the width, so a wide window still shows the whole peninsula */
  function fit() { if (!view.w) { view.w = Math.max(host.clientWidth, 1300, Math.min(host.clientWidth * 2.1, host.clientHeight * 2)); view.cx = 127.4; view.cy = 37.9; } }
  function layout() {
    fit();
    const W = view.w, H = W * ASPECT, hw = host.clientWidth, hh = host.clientHeight;
    world.style.width = W + "px"; world.style.height = H + "px";
    world.style.left = Math.round(hw / 2 - lx(view.cx) * W) + "px"; world.style.top = Math.round(hh / 2 - ly(view.cy) * H) + "px";
    host.querySelector(".sbar").style.width = Math.round(W * 100 / ((M.lon1 - M.lon0) * 87.5)) + "px";
    drawScale(); drawNames(); drawFine(); drawCities();
  }
  /* a city a side holds has that side's colour and shape (diamond or square); a contested one says so and has a frame */
  function drawCities() {
    const h = st.cities === false ? "" : C.CITIES.filter((c) => c[3] || view.w > 2600).map((c) => {
      const s = st.doc && st.doc.held[c[0]], hot = st.doc && st.doc.siege[c[0]];
      return `<span class="city${s ? " own " + cls(s) : ""}${hot ? " hot" : ""}" style="left:${lx(c[1]) * 100}%;top:${ly(c[2]) * 100}%">${esc(c[0])}${hot ? ", contested" : ""}</span>`;
    }).join("");
    if (cities.__h !== h) cities.innerHTML = cities.__h = h;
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
    drawNames();
  }
  function drawNames() {
    if (!st.doc) return;
    const share = shapes(st.doc).share, at = (lon, lat) => `left:${lx(lon) * 100}%;top:${ly(lat) * 100}%`;
    const h = (st.terrain === false ? "" : NAMES.filter((n) => view.w >= n[4]).map((n) => `<span class="nm ${n[0]}" style="${at(n[2], n[3])}">${esc(n[1])}</span>`).join("")) +
      (st.provinces === false ? "" : Object.keys(PROVINCES).map((k) => { const P = PROVINCES[k], p = share[k]; return `<span class="nm prov ${cls(p.s)}" style="${at(P.at[0], P.at[1])}">${esc(P.name)}${p.s || view.w < 2400 ? "" : `<small>contested, Pact ${p.r}%, UN ${p.b}%</small>`}</span>`; }).join(""));
    const el = q(".names"); if (el.__h !== h) el.innerHTML = el.__h = h;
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
  /* units of one side and type standing together share a marker, so the map stays readable */
  function groups(list) {
    const out = [];
    list.forEach((u) => { const g = out.find((q) => q.s === u.s && q.k === u.k && C.km([q.lon, q.lat], [u.lon, u.lat]) < 15); if (g) g.list.push(u); else out.push({ s: u.s, k: u.k, lon: u.lon, lat: u.lat, list: [u] }); });
    return out;
  }
  function drawUnits() {
    const sel = st.sel, hl = st.hl || new Set(), dim = st.dim || null;
    const back = focusMark(units);
    units.innerHTML = st.units === false ? "" : groups((st.list || []).filter((u) => u.lon != null)).map((g) => {
      const picked = g.list.find((x) => x.id === sel), u = picked || g.list[0], n = g.list.length, ids = g.list.map((x) => x.id);
      const left = st.doc ? g.list.reduce((t, x) => t + C.percent(st.doc, x), 0) / n : 100;
      const cut = Math.max(0, ...g.list.map((x) => x.cut || 0));
      const what = C.SIDES[g.s].name + " " + C.KIND[g.k].name.toLowerCase();
      const name = n === 1 ? u.name + ", " + what : n + " " + what + " units: " + g.list.map((x) => x.name).join(", "), title = name + (cut ? ". Cut off for " + cut + (cut === 1 ? " Reaction" : " Reactions") : "");
      return `<button type="button" class="un${ids.some((i) => hl.has(i)) ? " hl" : ""}${dim && !ids.some((i) => dim.has(i)) ? " dim" : ""}" data-id="${esc(u.id)}" data-ids="${esc(ids.join(" "))}" aria-pressed="${!!picked}" aria-label="${esc(title)}" title="${esc(title)}" style="left:${lx(g.lon) * 100}%;top:${ly(g.lat) * 100}%">${sym(g.s, g.k, 28)}${left < 100 ? `<u><s style="width:${left}%"></s></u>` : ""}${cut ? `<i data-n="Cut ${cut}"></i>` : ""}${n > 1 ? `<b class="num">${n}</b>` : ""}${picked ? `<em>${esc(picked.name)}</em>` : ""}</button>`;
    }).join("");
    if (back) back();
  }

  world.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const un = e.target.closest(".un");
    drag = { x: e.clientX, y: e.clientY, moved: false };
    if (st.brush) { drag.stroke = [onMap(toLL(e.clientX, e.clientY))]; drawBrush(drag.stroke[0]); }
    else if (un && !st.placing) { drag.un = un; drag.id = un.dataset.id; drag.ids = un.dataset.ids.split(" "); }
    else { drag.pan = { cx: view.cx, cy: view.cy }; world.classList.add("panning"); }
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
      if (!o.canMove || !o.canMove(drag.id)) return;
      const [lon, lat] = toLL(e.clientX, e.clientY);
      drag.un.classList.add("dragging"); drag.un.style.left = lx(lon) * 100 + "%"; drag.un.style.top = ly(lat) * 100 + "%";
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
    if (d.un) {
      if (d.moved && o.canMove && o.canMove(d.id)) { const [lon, lat] = toLL(e.clientX, e.clientY); o.onMove && o.onMove(d.id, lon, lat, d.ids); }
      else if (!d.moved) o.onSelect && o.onSelect(d.id);
      return;
    }
    if (!d.moved) { const [lon, lat] = toLL(e.clientX, e.clientY); if (st.placing) o.onPlace && o.onPlace(lon, lat); else o.onSelect && o.onSelect(null); }
  };
  world.addEventListener("pointerup", end);
  world.addEventListener("pointercancel", () => { drag = null; world.classList.remove("panning"); drawUnits(); });
  world.addEventListener("pointerleave", () => { if (!drag) drawBrush(null); });
  /* units dragged in from the panel beside the map */
  const ours = (e) => e.dataTransfer && [...e.dataTransfer.types].includes("text/sentinel-units");
  host.addEventListener("dragover", (e) => { if (!ours(e) || !o.onDrop) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; host.classList.add("drop"); });
  host.addEventListener("dragleave", (e) => { if (!host.contains(e.relatedTarget)) host.classList.remove("drop"); });
  host.addEventListener("drop", (e) => { host.classList.remove("drop"); if (!ours(e) || !o.onDrop) return; e.preventDefault(); const [lon, lat] = toLL(e.clientX, e.clientY); o.onDrop(e.dataTransfer.getData("text/sentinel-units").split(" "), lon, lat); });
  /* the keyboard: Enter or Space on a unit picks it */
  units.addEventListener("click", (e) => { const un = e.target.closest(".un"); if (un && e.detail === 0) o.onSelect && o.onSelect(un.dataset.id); });
  host.addEventListener("wheel", (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY); }, { passive: false });
  host.querySelector(".ctl").addEventListener("click", (e) => { const b = e.target.closest("[data-z]"); if (b) zoom(+b.dataset.z > 0 ? 1.4 : 1 / 1.4); });
  const ro = new ResizeObserver(() => layout()); ro.observe(host);

  return {
    update(s) {
      st = s; world.classList.toggle("placing", !!s.placing || !!s.brush);
      if (!s.brush) drawBrush(null);
      drawGround(); drawFine(); drawCities(); if (!drag || !drag.un) drawUnits();
    },
    center(lon, lat, w) { view.cx = lon; view.cy = lat; if (w) view.w = w; layout(); },
    destroy() { ro.disconnect(); }
  };
}
