/* The viewer screen. Pattern: dashboard. Open to anyone, no account, in the style of Apple's own apps, as the owner asked: the map fills the screen, with
   the time in three places on top and a card for each side over it, the Pact's on the left and the UN's on the right, with its political meter and its
   losses. Troops and the phase are never on it: the server does not send them. */
import { token, signOut } from "./api.js";
import { ic, I, theme, themeLabel, esc, flag, num, plural } from "./ui.js";
import { createMap } from "./map.js";
const $ = (id) => document.getElementById(id), app = $("app"), flip = theme(app), C = window.Core;
let data = null, skew = 0, map = null;

/* the page is laid out for 1280 by 680 and then grown or shrunk to fill the screen, from an old projector to a 4K one */
function fit() { app.style.setProperty("--z", Math.max(.7, Math.min(innerWidth / 1280, innerHeight / 680)).toFixed(3)); }
/* everything lost that is not troops, in words */
const GEAR = [["tanks", "tank"], ["guns", "gun"], ["ships", "ship"], ["boats", "submarine"], ["craft", "landing craft", "landing craft"], ["planes", "plane"], ["helicopters", "helicopter"]];
/* a number runs to its new value, so a room sees that something changed; at once for anyone who asked for less motion */
const still = matchMedia("(prefers-reduced-motion: reduce)"), quick = (el, text) => { if (el.textContent !== text) el.textContent = text; };
function count(el, to, say) {
  const from = el.__n == null ? to : el.__n, t0 = performance.now(); el.__n = to; cancelAnimationFrame(el.__f);
  if (from === to || still.matches) return quick(el, say(to));
  const step = (t) => { const p = Math.min(1, Math.max(0, (t - t0) / 700)); quick(el, say(Math.round(from + (to - from) * (1 - (1 - p) ** 3)))); if (p < 1) el.__f = requestAnimationFrame(step); };
  el.__f = requestAnimationFrame(step);
}
/* one card a side: its political meter as a tall slider with the collapse line on it, and what the war has cost it. Built once, then only changed, so changes can move */
function side(s) {
  const m = data.meter[s], n = data.losses[s], el = $(s), q = (c) => el.querySelector(c), low = m < C.COLLAPSE;
  if (!el.firstChild) {
    el.innerHTML = `<h2>${flag(s, 18)}<span>${esc(C.SIDES[s].name)}</span></h2><div class="lvl"><div class="cap" role="img"><i></i><u></u></div><div class="say"><strong class="num pct"></strong><span class="mut">Political meter</span><p style="bottom:${C.COLLAPSE}%"></p></div></div><div class="cost"><strong class="num dead"></strong><span class="mut">Troops lost</span><p class="mut gear"></p></div>`;
    q(".cap u").style.bottom = C.COLLAPSE + "%"; q(".cap i").style.transform = `translateY(${100 - m}%)`; el.hidden = false;
  }
  q(".cap").setAttribute("aria-label", `${C.SIDES[s].long} political meter at ${m} percent`); q(".cap i").style.transform = `translateY(${100 - m}%)`;
  count(q(".pct"), m, (v) => v + "%"); count(q(".dead"), n.troops || 0, num);
  el.classList.toggle("low", low); quick(q(".say p"), low ? "Government can collapse now" : `Can collapse below ${C.COLLAPSE}%`);
  quick(q(".gear"), GEAR.filter(([k]) => n[k]).map(([k, one, many]) => `${num(n[k])} ${n[k] === 1 ? one : many || one + "s"}`).join(", "));
}
function draw() {
  const d = data, p = C.provinces(d), hot = Object.keys(d.siege), fought = Object.values(p).filter((x) => !x.s).length;
  app.classList.toggle("geared", ["r", "b"].some((s) => GEAR.some(([k]) => d.losses[s][k]))); ["r", "b"].forEach(side);
  $("say").textContent = `${plural(fought, "province")} contested.` + (hot.length ? " Contested cities: " + hot.join(", ") + "." : "");
  map.update({ doc: d, list: [], units: false, key: KEY });
}
const KEY = `<span><i class="r"></i>Communist Pact</span><span><i class="b"></i>United Nations</span><span title="Land units of both sides stand within 20 km, or a city has only enemy land units close by"><i class="x"></i>Contested</span><span><i class="p"></i>38th parallel</span>`;
/* the time of day in the three places, by the server's clock, so a laptop set wrong still shows it right. With the day: Washington is often still on the day before */
const at = (zone, o) => new Intl.DateTimeFormat("en-GB", Object.assign({ timeZone: zone }, o));
const ZONES = [["Bangkok", "Asia/Bangkok"], ["Korea", "Asia/Seoul"], ["Washington, D.C.", "America/New_York"]].map(([name, z]) => ({ name, time: at(z, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }), day: at(z, { weekday: "short", day: "numeric", month: "short" }) }));
function tick() {
  const now = new Date(Date.now() + skew), h = ZONES.map((z) => `<div><span>${z.name}</span><strong class="num">${z.time.format(now)}</strong><span class="mut">${z.day.format(now).replace(",", "")}</span></div>`).join("");
  const el = $("times"); if (el.__h !== h) el.innerHTML = el.__h = h;
}
let missed = 0, pulling = false;
async function pull() {
  if (pulling || document.hidden) return; pulling = true;
  /* no sign-in goes along with this: Vercel's network only keeps a copy of answers that are the same for everyone. Age: how old that copy is */
  let j = null, age = 0; try { const r = await fetch("/api/viewer", { signal: AbortSignal.timeout(8000) }); if (r.ok) { j = await r.json(); age = +r.headers.get("age") || 0; } } catch (e) { /* no answer */ }
  pulling = false; missed = j ? 0 : missed + 1; $("lost").textContent = data || j ? "No connection. What you see may be old. Trying again." : "Cannot reach the server. Trying again."; $("lost").hidden = missed < 2;   /* two missed answers: say that the numbers may be old */
  if (!j || (data && j.v < data.v && j.now < data.now)) return;
  const changed = !data || data.v !== j.v; data = j; skew = j.now + age * 1000 - Date.now(); if (changed) draw(); tick();
}
/* a chair who opens this screen gets a way back to the console */
async function door() {
  const b = $("door"); if (!token()) return;
  let me = null; try { const r = await fetch("/api/me", { headers: { Authorization: "Bearer " + token() } }); if (r.ok) me = await r.json(); } catch (e) { /* stays Sign in */ }
  if (!me) return;
  if (me.role === "viewer") { b.textContent = "Sign out"; b.addEventListener("click", (e) => { e.preventDefault(); signOut(); }); } else { b.textContent = "Back to the console"; b.href = "/app.html#map"; }
}
const tb = $("theme"), setT = () => { tb.innerHTML = ic(I.sun); tb.setAttribute("aria-label", themeLabel(app)); tb.title = themeLabel(app); };
setT(); tb.addEventListener("click", () => { flip(); setT(); if (data) draw(); });
fit(); addEventListener("resize", fit);
map = createMap($("map"), { watch: true });
tick(); pull(); door(); setInterval(pull, 5000); setInterval(tick, 1000);
document.addEventListener("visibilitychange", pull);
