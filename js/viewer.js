/* The viewer screen. Pattern: dashboard. Open to anyone, no account: the time in three places on top, the Pact's political meter on the left, the UN's on
   the right, the map between them with who holds the ground and what is contested, and the losses at the bottom. Troops and the phase are never on it:
   the server does not send them. */
import { token, signOut } from "./api.js";
import { ic, I, theme, themeLabel, esc, cls, flag, num, plural } from "./ui.js";
import { gauge } from "./parts.js";
import { createMap, keyOf } from "./map.js";
const $ = (id) => document.getElementById(id), app = $("app"), flip = theme(app), C = window.Core;
let data = null, skew = 0, map = null;

/* the page is laid out for 1280 by 680 and then grown or shrunk to fill the screen, from an old projector to a 4K one */
function fit() { app.style.setProperty("--z", Math.max(.7, Math.min(innerWidth / 1280, innerHeight / 680)).toFixed(3)); }
function meter(s) {
  const m = data.meter[s], low = m < C.COLLAPSE;
  $(s).innerHTML = `<h2>${esc(C.SIDES[s].long)}</h2><span class="of">Political meter</span><strong class="num ${cls(s)}">${m}%</strong>${gauge(s, C.SIDES[s].long, m)}<p class="${low ? cls(s) : "mut"}">${low ? `<b>Below ${C.COLLAPSE}%: the government can now collapse</b>` : `Below ${C.COLLAPSE}%, the government can collapse`}</p>`;
}
/* everything lost that is not troops, in words */
const GEAR = [["tanks", "tank"], ["guns", "gun"], ["ships", "ship"], ["boats", "submarine"], ["craft", "landing craft", "landing craft"], ["planes", "plane"], ["helicopters", "helicopter"]];
function lost(s) {
  const n = data.losses[s], more = GEAR.filter(([k]) => n[k]).map(([k, one, many]) => `${num(n[k])} ${n[k] === 1 ? one : many || one + "s"}`).join(", ");
  return `<div><p><strong class="num ${cls(s)}">${num(n.troops || 0)}</strong></p><p class="mut">${flag(s, 14)} ${esc(C.SIDES[s].name)}${more ? `, and ${more}` : ""}</p></div>`;
}
/* where the fighting is: the middle latitude of the front and of what is contested */
function front(d) {
  const g = C.unpack(d.ground), q = C.unpack(d.hot), L = C.LAND, on = C.KOREA.filter((i) => q[i] === 1 || (g[i] === 1 && g[i + L.cols] === 2));
  return on.length ? on.reduce((t, i) => t + L.lat - (Math.floor(i / L.cols) + .5) * L.step, 0) / on.length : 38;
}
function draw() {
  const d = data, p = C.provinces(d), hot = Object.keys(d.siege), fought = Object.values(p).filter((x) => !x.s).length;
  ["r", "b"].forEach(meter);
  $("cost").innerHTML = lost("r") + "<h2>Troops lost in the war</h2>" + lost("b");
  $("say").textContent = `${plural(fought, "province")} contested.` + (hot.length ? " Contested cities: " + hot.join(", ") + "." : "");
  map.update({ doc: d, at: front(d), list: [], units: false, key: keyOf("ground") });
}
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
