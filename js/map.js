/* The war map: a relief picture of Korea with the front line, cities and units on top.
   Drag the map to pan, scroll to zoom, drag a unit to move it, click a unit to pick it.
   In front line mode, drag a point to bend the line, drag a small point between two to add one, double-click a point to take it out. */
import { sym, esc, cls, focusMark } from "./ui.js";
const C = window.Core, M = C.MAP, ASPECT = M.h / M.w;
const lx = (lon) => (lon - M.lon0) / (M.lon1 - M.lon0), ly = (lat) => (M.lat1 - lat) / (M.lat1 - M.lat0);

export function createMap(host, o) {
  host.classList.add("map");
  host.innerHTML = `<div class="world"><img class="on-d" src="/img/map-dark.jpg" alt="" draggable="false"><img class="on-l" src="/img/map-light.jpg" alt="" draggable="false">
<svg class="ov" aria-hidden="true" viewBox="0 0 ${M.w} ${M.h}" style="position:absolute;inset:0;width:100%;height:100%"><g class="fl"></g><g class="fe"></g></svg><div class="cities"></div><div class="units"></div></div>
<div class="tb ctl" style="right:12px;bottom:12px;flex-direction:column"><button type="button" data-z="1" aria-label="Zoom in" title="Zoom in" style="border-right:0;border-bottom:1px solid var(--ln);padding:0"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M10 4v12M4 10h12"/></svg></button><button type="button" data-z="-1" aria-label="Zoom out" title="Zoom out" style="padding:0"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M4 10h12"/></svg></button></div>
<div class="scale" style="position:absolute;left:12px;bottom:12px;font-size:12px;line-height:1.3;color:var(--mut);pointer-events:none"><div class="sbar" style="height:6px;border:1px solid var(--ed);border-top:0;margin-bottom:4px"></div>100 km</div>`;
  const world = host.querySelector(".world"), units = host.querySelector(".units"), cities = host.querySelector(".cities"), fl = host.querySelector(".fl"), fe = host.querySelector(".fe");
  const view = o.view || {};
  let st = {}, front = [], drag = null, dirtyFront = false;

  /* the starting zoom follows the height as well as the width, so a wide window still shows the whole peninsula */
  function fit() { if (!view.w) { view.w = Math.max(host.clientWidth, 1300, Math.min(host.clientWidth * 2.1, host.clientHeight * 2)); view.cx = 127.4; view.cy = 37.9; } }
  function layout() {
    fit();
    const W = view.w, H = W * ASPECT, hw = host.clientWidth, hh = host.clientHeight;
    world.style.width = W + "px"; world.style.height = H + "px";
    world.style.left = Math.round(hw / 2 - lx(view.cx) * W) + "px"; world.style.top = Math.round(hh / 2 - ly(view.cy) * H) + "px";
    host.querySelector(".sbar").style.width = Math.round(W * 100 / ((M.lon1 - M.lon0) * 87.5)) + "px";
    drawFront(); drawCities();
  }
  /* a city a side holds has that side's colour and shape (diamond or square); a contested one says so and has a frame */
  function drawCities() {
    const h = st.cities === false ? "" : C.CITIES.filter((c) => c[3] || view.w > 2600).map((c) => {
      const s = st.held && st.held[c[0]], hot = st.siege && st.siege[c[0]];
      return `<span class="city${s ? " own " + cls(s) : ""}${hot ? " hot" : ""}" style="left:${lx(c[1]) * 100}%;top:${ly(c[2]) * 100}%">${esc(c[0])}${hot ? ", contested" : ""}</span>`;
    }).join("");
    if (cities.__h !== h) cities.innerHTML = cities.__h = h;
  }
  function zoom(f, px, py) {
    const r = world.getBoundingClientRect(), hr = host.getBoundingClientRect();
    px = px == null ? hr.left + hr.width / 2 : px; py = py == null ? hr.top + hr.height / 2 : py;
    const lon = M.lon0 + (px - r.left) / r.width * (M.lon1 - M.lon0), lat = M.lat1 - (py - r.top) / r.height * (M.lat1 - M.lat0);
    const w2 = Math.max(host.clientWidth * 0.9, Math.min(9000, view.w * f));
    const k = view.w / w2;
    view.cx = lon - (lon - view.cx) * k; view.cy = lat - (lat - view.cy) * k; view.w = w2;
    layout();
  }
  const toLL = (x, y) => { const r = world.getBoundingClientRect(); return [M.lon0 + (x - r.left) / r.width * (M.lon1 - M.lon0), M.lat1 - (y - r.top) / r.height * (M.lat1 - M.lat0)]; };
  const pt = (p) => [lx(p[0]) * M.w, ly(p[1]) * M.h];
  const onMap = (p) => [Math.max(M.lon0, Math.min(M.lon1, p[0])), Math.max(M.lat0, Math.min(M.lat1, p[1]))];
  /* the line drawn twice, shifted a little to each side. The line runs west to east, and a positive shift is its left, which is north:
     red (the Communist Pact) goes there, blue (the UN) goes south */
  function shifted(ps, d) {
    return ps.map((p, i) => {
      const a = ps[Math.max(0, i - 1)], b = ps[Math.min(ps.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      return [p[0] + (dy / l) * d, p[1] - (dx / l) * d];
    }).map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
  }
  function drawFront() {
    const ps = front.map(pt), on = st.line !== false, k = M.w / (view.w || M.w);
    fl.innerHTML = on && ps.length > 1 ? `<polyline points="${shifted(ps, 2.6 * k)}" fill="none" stroke="var(--red)" stroke-width="4" vector-effect="non-scaling-stroke"/><polyline points="${shifted(ps, -2.6 * k)}" fill="none" stroke="var(--blu)" stroke-width="4" vector-effect="non-scaling-stroke"/>` : "";
    if (!st.editing || !on) { fe.innerHTML = ""; return; }
    let h = "";
    ps.forEach((p, i) => {
      if (i) { const q = ps[i - 1]; h += `<circle class="fpt fmid" data-mid="${i}" cx="${(p[0] + q[0]) / 2}" cy="${(p[1] + q[1]) / 2}" r="${6 * k}" fill="var(--b1)" stroke="var(--act)" stroke-width="3" vector-effect="non-scaling-stroke" style="pointer-events:all"/>`; }
      h += `<circle class="fpt" data-pt="${i}" cx="${p[0]}" cy="${p[1]}" r="${9 * k}" fill="var(--act)" stroke="#0A0D0B" stroke-width="2" vector-effect="non-scaling-stroke" style="pointer-events:all"/>`;
    });
    fe.innerHTML = h;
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
      const cut = Math.max(0, ...g.list.map((x) => x.cut || 0));
      const what = C.SIDES[g.s].name + " " + C.KIND[g.k].name.toLowerCase();
      const name = n === 1 ? u.name + ", " + what : n + " " + what + " units: " + g.list.map((x) => x.name).join(", "), title = name + (cut ? ". Cut off for " + cut + (cut === 1 ? " Reaction" : " Reactions") : "");
      return `<button type="button" class="un${ids.some((i) => hl.has(i)) ? " hl" : ""}${dim && !ids.some((i) => dim.has(i)) ? " dim" : ""}" data-id="${esc(u.id)}" data-ids="${esc(ids.join(" "))}" aria-pressed="${!!picked}" aria-label="${esc(title)}" title="${esc(title)}" style="left:${lx(g.lon) * 100}%;top:${ly(g.lat) * 100}%">${sym(g.s, g.k, 28)}${cut ? `<i data-n="Cut ${cut}"></i>` : ""}${n > 1 ? `<b class="num">${n}</b>` : ""}${picked ? `<em>${esc(picked.name)}</em>` : ""}</button>`;
    }).join("");
    if (back) back();
  }

  world.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const un = e.target.closest(".un"), fp = e.target.closest(".fpt");
    drag = { x: e.clientX, y: e.clientY, moved: false };
    if (fp && st.editing) {
      if (fp.dataset.mid) { const i = +fp.dataset.mid; front.splice(i, 0, onMap(toLL(e.clientX, e.clientY))); drag.pt = i; } else drag.pt = +fp.dataset.pt;
      drawFront();
    } else if (un && !st.placing) { drag.un = un; drag.id = un.dataset.id; drag.ids = un.dataset.ids.split(" "); }
    else { drag.pan = { cx: view.cx, cy: view.cy }; world.classList.add("panning"); }
    world.setPointerCapture(e.pointerId);
  });
  world.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    if (drag.pt != null) { front[drag.pt] = onMap(toLL(e.clientX, e.clientY)); dirtyFront = true; drawFront(); }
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
    if (d.pt != null) { if (dirtyFront || d.moved) { dirtyFront = false; o.onFront && o.onFront(front.map((p) => [+p[0].toFixed(3), +p[1].toFixed(3)])); } return; }
    if (d.un) {
      if (d.moved && o.canMove && o.canMove(d.id)) { const [lon, lat] = toLL(e.clientX, e.clientY); o.onMove && o.onMove(d.id, lon, lat, d.ids); }
      else if (!d.moved) o.onSelect && o.onSelect(d.id);
      return;
    }
    if (!d.moved) { const [lon, lat] = toLL(e.clientX, e.clientY); if (st.placing) o.onPlace && o.onPlace(lon, lat); else o.onSelect && o.onSelect(null); }
  };
  world.addEventListener("pointerup", end);
  world.addEventListener("pointercancel", () => { drag = null; world.classList.remove("panning"); drawUnits(); });
  world.addEventListener("dblclick", (e) => {
    const fp = e.target.closest(".fpt"); if (!fp || !st.editing || fp.dataset.mid || front.length < 3) return;
    front.splice(+fp.dataset.pt, 1); drawFront(); o.onFront && o.onFront(front.map((p) => p.slice()));
  });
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
      st = s; world.classList.toggle("placing", !!s.placing);
      if (!drag || drag.pt == null) front = (s.front || []).map((p) => p.slice());
      drawFront(); drawCities(); if (!drag || !drag.un) drawUnits();
    },
    center(lon, lat, w) { view.cx = lon; view.cy = lat; if (w) view.w = w; layout(); },
    destroy() { ro.disconnect(); }
  };
}
