/* The Viewer page: the two political meters and the turn, readable from the back of the room. */
import { call, meForSure, signOut } from "./api.js";
import { ic, I, theme, themeLabel, clock, esc } from "./ui.js";
import { gauge } from "./parts.js";
const $ = (id) => document.getElementById(id), app = $("app"), flip = theme(app);
const C = window.Core;
let data = null, skew = 0, gotAt = 0, zoom = 1;
/* the page is laid out for 1280 by 680 and then grown or shrunk to fill the screen, from an old projector to a 4K one */
function fit() { zoom = Math.max(.7, Math.min(innerWidth / 1280, innerHeight / 680)); app.style.setProperty("--z", zoom.toFixed(3)); }

function tape(side, name, m) {
  const left = side === "r", cls = left ? "red" : "blu", low = m < C.COLLAPSE, g = gauge(side, name, m);
  const words = `<div style="${left ? "text-align:right" : ""}"><h2 style="font-size:32px;line-height:1.2;max-width:9em;${left ? "margin-left:auto" : ""}">${name}</h2><strong class="num ${cls}" style="display:block;font-size:112px;line-height:1.05;letter-spacing:-.02em;margin-top:28px">${m}%</strong>${low ? '<p style="font-size:20px;line-height:1.3;margin-top:6px;font-weight:700;text-wrap:balance" class="' + cls + '">Below 15%: the government may collapse</p>' : ""}</div>`;
  return `<section style="flex:1 1 0;min-width:0;display:flex;align-items:center;justify-content:${left ? "flex-end" : "flex-start"};gap:36px" aria-label="${name}">${left ? words + g : g + words}</section>`;
}
function draw() {
  if (!data) return;
  const d = data, S = C.SIDES;
  $("tapes").innerHTML = tape("r", S.r.long, d.meter.r) +
    `<div style="position:relative;flex:none;width:150px;align-self:stretch"><p class="mut" style="position:absolute;left:0;right:0;top:calc(50% + var(--h) * .336);transform:translateY(-50%);text-align:center;font-size:16px;line-height:1.35">May collapse<br>below 15%</p></div>` +
    tape("b", S.b.long, d.meter.b);
  /* today's phases so far, then what comes next */
  const done = d.hist.slice(0, -1), steps = done.map((h) => ({ n: name(h), k: 0 })).concat([{ n: name(d), k: 1 }]);
  if (d.ph === "idp") steps.push({ n: "Deliberation 1", k: 2 }); else if (d.ph === "dp") steps.push({ n: "Reaction " + d.turn, k: 2 }); else if (d.ph === "rp") steps.push({ n: "Deliberation " + (d.turn + 1), k: 2 });
  if (d.ph !== "cp") steps.push({ n: "Concluding", k: 2 });
  const show = steps.slice(-Math.max(4, Math.min(7, Math.floor((innerWidth / zoom - 760) / 112))));   /* only as many as have room for their names */
  const next = d.ph === "idp" ? "Deliberation comes next" : d.ph === "dp" ? "Reaction comes next" : d.ph === "rp" ? "Deliberation or the end of the day comes next" : "The day is ending";
  $("turn").innerHTML = `<div><strong style="font-size:32px;line-height:1.2">${d.ph === "dp" || d.ph === "rp" ? "Turn " + d.turn + ", " + C.PHASE[d.ph].name : C.PHASE[d.ph].name}</strong><div class="mut" style="font-size:18px">Day ${d.day}. ${next}</div></div>
<div style="flex:1;display:flex;gap:3px;min-width:0">${show.map((s) => `<div style="flex:1;min-width:0"><div style="height:10px;background:${s.k === 0 ? "var(--ed)" : "var(--b3)"}">${s.k === 1 ? '<div id="gone" style="height:100%;background:var(--act)"></div>' : ""}</div><div style="font-size:14px;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(${s.k === 1 ? "--ink" : "--mut"});font-weight:${s.k === 1 ? 700 : 400}">${esc(s.n)}</div></div>`).join("")}</div>
<div style="text-align:right"><strong class="num" id="clock" style="font-size:64px;line-height:1"></strong>${d.waiting ? '<div class="mut" style="font-weight:700">Not started</div>' : d.paused ? '<div class="amb" style="font-weight:700">Clock paused</div>' : ""}</div>`;
  tickClock();
}
const name = (h) => (h.ph === "dp" || h.ph === "rp" ? C.PHASE[h.ph].name + " " + h.turn : C.PHASE[h.ph].name);
const left = () => (data.paused || data.waiting ? data.left : data.left - Math.round((Date.now() - gotAt) / 1000));
function tickClock() { const c = $("clock"); if (c && data) { const l = left(); c.textContent = clock(l); c.style.fontSize = c.textContent.length > 7 ? "40px" : "64px"; c.className = "num " + (l < 0 ? "amb" : ""); $("gone").style.width = Math.max(0, Math.min(100, 100 - l / data.len * 100)) + "%"; } }
let missed = 0, pulling = false;
async function pull() {
  if (pulling) return; pulling = true;
  const r = await call("GET", "/api/viewer");
  pulling = false; missed = r.status === 200 ? 0 : missed + 1; $("lost").hidden = missed < 2;   /* two missed answers: say that the numbers may be old */
  if (r.status === 200) { const changed = !data || data.v !== r.json.v; data = r.json; gotAt = Date.now(); skew = r.json.now - Date.now(); if (changed) draw(); else tickClock(); }
}
(async () => {
  fit();
  const m = await meForSure(() => { app.hidden = false; $("tapes").innerHTML = '<p class="mut" role="status" style="font-size:20px">Cannot reach the server. Trying again.</p>'; }); if (!m) { location.replace("/"); return; }
  if (m.role !== "viewer") $("ops").hidden = false;
  app.hidden = false;
  const tb = $("theme"), setT = () => { tb.innerHTML = ic(I.sun); tb.setAttribute("aria-label", themeLabel(app)); tb.title = themeLabel(app); };
  setT(); tb.addEventListener("click", () => { flip(); setT(); });
  $("out").addEventListener("click", () => signOut());
  await pull(); setInterval(pull, 3000); setInterval(tickClock, 1000);
  addEventListener("resize", () => { fit(); draw(); });
  setInterval(() => call("POST", "/api/status", { page: "viewer" }), 60000); call("POST", "/api/status", { page: "viewer" });
})();
