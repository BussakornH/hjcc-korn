/* The Viewer page: the two political meters and the turn, readable from the back of the room. */
import { call, me, signOut } from "./api.js";
import { ic, I, theme, themeLabel, clock, esc } from "./ui.js";
const $ = (id) => document.getElementById(id), app = $("app"), flip = theme(app);
const C = window.Core;
let data = null, skew = 0, gotAt = 0;

function tape(side, name, who, m) {
  const H = 560, yy = (v) => H - v / 100 * H, left = side === "r", cls = left ? "red" : "blu";
  let tx = "";
  for (let v = 0; v <= 100; v += 10) {
    tx += `<path d="M${left ? (v % 20 ? 162 : 150) : 0} ${yy(v)}H${left ? 180 : v % 20 ? 18 : 30}" stroke="var(--ed)" stroke-width="2"/>`;
    if (v % 20 === 0) tx += `<text x="${left ? 138 : 42}" y="${yy(v) + 6}" text-anchor="${left ? "end" : "start"}" font-size="18" fill="var(--mut)">${v}</text>`;
  }
  const gx = left ? 180 : -90, low = m < C.COLLAPSE;
  const g = `<svg role="img" aria-label="${name} political meter at ${m} percent" style="height:var(--h);width:auto" viewBox="${left ? 90 : -90} -12 180 ${H + 24}" font-family="B612,Verdana,sans-serif"><defs><pattern id="hz${side}" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v12" stroke="var(--act)" stroke-width="7"/></pattern></defs><rect x="${gx}" y="0" width="90" height="${H}" fill="var(--b3)"/><rect x="${gx}" y="${yy(m)}" width="90" height="${m / 100 * H}" fill="var(--${cls})"/><rect x="${gx}" y="${yy(15)}" width="90" height="${0.15 * H}" fill="url(#hz${side})" fill-opacity=".55"/><path d="M${gx} ${yy(15)}h90" stroke="var(--ink)" stroke-width="3"/>${tx}</svg>`;
  const words = `<div style="${left ? "text-align:right" : ""}"><h2 style="font-size:32px;line-height:1.2">${name}</h2><p class="mut" style="font-size:18px;line-height:1.45;margin-top:6px;max-width:13em;${left ? "margin-left:auto" : ""}">${who}</p><strong class="num ${cls}" style="display:block;font-size:112px;line-height:1.05;letter-spacing:-.02em;margin-top:28px">${m}%</strong>${low ? '<p style="font-size:20px;margin-top:6px;font-weight:700" class="' + cls + '">Below 15%: the government may collapse</p>' : ""}</div>`;
  return `<section style="display:flex;align-items:center;gap:36px" aria-label="${name}">${left ? words + g : g + words}</section>`;
}
function draw() {
  if (!data) return;
  const d = data, S = C.SIDES;
  $("tapes").innerHTML = tape("r", S.r.long, S.r.countries.join(", "), d.meter.r) +
    `<div style="position:relative;width:150px;align-self:stretch"><p class="mut" style="position:absolute;left:0;right:0;top:calc(50% + var(--h) * .336);transform:translateY(-50%);text-align:center;font-size:16px;line-height:1.35">May collapse<br>below 15%</p></div>` +
    tape("b", S.b.long, S.b.countries.join(", "), d.meter.b);
  /* today's phases so far, then what comes next */
  const done = d.hist.slice(0, -1), steps = done.map((h) => ({ n: name(h), k: 0 })).concat([{ n: name(d), k: 1 }]);
  if (d.ph === "idp") steps.push({ n: "Deliberation 1", k: 2 }); else if (d.ph === "dp") steps.push({ n: "Reaction " + d.turn, k: 2 }); else if (d.ph === "rp") steps.push({ n: "Deliberation " + (d.turn + 1), k: 2 });
  if (d.ph !== "cp") steps.push({ n: "Concluding", k: 2 });
  const show = steps.slice(-7), part = Math.max(0, Math.min(1, 1 - (left() / d.len)));
  const next = d.ph === "idp" ? "Deliberation comes next" : d.ph === "dp" ? "Reaction comes next" : d.ph === "rp" ? "Deliberation or the end of the day comes next" : "The day is ending";
  $("turn").innerHTML = `<div><strong style="font-size:32px;line-height:1.2">${d.ph === "dp" || d.ph === "rp" ? "Turn " + d.turn + ", " + C.PHASE[d.ph].name : C.PHASE[d.ph].name}</strong><div class="mut" style="font-size:18px">Day ${d.day}. ${next}</div></div>
<div style="flex:1;display:flex;gap:3px;min-width:0">${show.map((s) => `<div style="flex:1;min-width:0"><div style="height:10px;background:${s.k === 0 ? "var(--ed)" : s.k === 1 ? `linear-gradient(90deg,var(--act) ${part * 100}%,var(--b3) ${part * 100}%)` : "var(--b3)"}"></div><div style="font-size:14px;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(${s.k === 1 ? "--ink" : "--mut"});font-weight:${s.k === 1 ? 700 : 400}">${esc(s.n)}</div></div>`).join("")}</div>
<div style="text-align:right"><strong class="num" id="clock" style="font-size:64px;line-height:1"></strong>${d.paused ? '<div class="amb" style="font-weight:700">Clock paused</div>' : ""}</div>`;
  tickClock();
}
const name = (h) => (h.ph === "dp" || h.ph === "rp" ? C.PHASE[h.ph].name + " " + h.turn : C.PHASE[h.ph].name);
const left = () => (data.paused ? data.left : data.left - Math.round((Date.now() - gotAt) / 1000));
function tickClock() { const c = $("clock"); if (c && data) { const l = left(); c.textContent = clock(l); c.className = "num " + (l < 0 ? "amb" : ""); } }
async function pull() {
  const r = await call("GET", "/api/viewer");
  if (r.status === 200) { const changed = !data || JSON.stringify(data.meter) !== JSON.stringify(r.json.meter) || data.v !== r.json.v; data = r.json; gotAt = Date.now(); skew = r.json.now - Date.now(); if (changed) draw(); else tickClock(); }
}
(async () => {
  const m = await me(); if (!m) { location.replace("/"); return; }
  if (m.role !== "viewer") $("ops").hidden = false;
  app.hidden = false;
  const tb = $("theme"), setT = () => { tb.innerHTML = ic(I.sun); tb.setAttribute("aria-label", themeLabel(app)); tb.title = themeLabel(app); };
  setT(); tb.addEventListener("click", () => { flip(); setT(); });
  $("out").addEventListener("click", () => signOut());
  await pull(); setInterval(pull, 3000); setInterval(tickClock, 1000);
  setInterval(() => call("POST", "/api/status", { page: "viewer" }), 60000); call("POST", "/api/status", { page: "viewer" });
})();
