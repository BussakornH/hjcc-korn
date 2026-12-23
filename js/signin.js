/* Sign-in page: the form, and 30 Korean War photographs that change once a minute. */
import { PHOTOS } from "./photos.js";
import { call, keep, me, home } from "./api.js";
import { ic, I, theme, themeLabel } from "./ui.js";

const $ = (id) => document.getElementById(id), app = $("app"), flip = theme(app);
const tb = $("theme"); const setT = () => { tb.innerHTML = ic(I.sun); tb.setAttribute("aria-label", themeLabel(app)); tb.title = themeLabel(app); };
setT(); tb.addEventListener("click", () => { flip(); setT(); });

/* already signed in: go straight on */
me().then((m) => { if (m) location.replace(home(m.role)); });
try { if (sessionStorage.getItem("kw-ended")) { sessionStorage.removeItem("kw-ended"); $("err").textContent = "Your session ended. Sign in again."; } } catch (e) { /* storage blocked */ }
try { const last = localStorage.getItem("kw-user"); if (last) { $("u").value = last; $("keep").checked = true; $("p").focus(); } else $("u").focus(); } catch (e) { $("u").focus(); }

$("form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const u = $("u").value.trim(), p = $("p").value, err = $("err"), go = $("go");
  if (!p) { err.textContent = "Type your password."; $("p").focus(); return; }
  go.disabled = true; go.textContent = "Signing in"; err.textContent = "";
  const r = await call("POST", "/api/login", { u, p });
  go.disabled = false; go.textContent = "Sign in";
  if (r.status === 200) {
    keep(r.json.token, $("keep").checked);
    try { if ($("keep").checked && u) localStorage.setItem("kw-user", u); else localStorage.removeItem("kw-user"); } catch (e) { /* storage blocked */ }
    location.replace(home(r.json.role));
    return;
  }
  $("p").value = ""; $("p").focus();
  if (r.status === 429) err.textContent = "Too many wrong tries. Wait " + Math.ceil((r.json.retry || 900) / 60) + " minutes, or ask an administrator.";
  else if (r.status === 0) err.textContent = "Cannot reach the server. Check the connection and try again.";
  else if (r.status >= 500) err.textContent = "The server had a problem. Try again in a moment.";
  else err.textContent = u ? "That username and password do not match." : "That password does not match an administrator. Type your username too if you have one.";
});

/* ---------- photographs ---------- */
const n = PHOTOS.length, at = (k) => PHOTOS[((k % n) + n) % n], calm = matchMedia("(prefers-reduced-motion: reduce)");
let i = Math.floor(Math.random() * n), top = "pa", play = !calm.matches, tick = null;
function show(k, first) {
  const back = top === "pa" ? "pb" : "pa", p = at(k), img = $(back);
  img.src = p.src; img.style.objectPosition = p.pos;
  const swap = () => { $(back).classList.add("on"); $(top).classList.remove("on"); top = back; };
  if (first || img.complete) swap(); else img.onload = swap;
  $("cap").textContent = p.t; $("sub").textContent = p.d + ". " + p.c; $("count").textContent = (((k % n) + n) % n + 1) + " of " + n;
  const nx = new Image(); nx.src = at(k + 1).src;   /* load the next one before it is needed */
}
function arm() { clearInterval(tick); if (play) tick = setInterval(() => go(i + 1), 60000); }
function go(k) { i = k; show(i); arm(); }
function setPlay() { const b = $("play"); b.innerHTML = ic(play ? I.pause : I.play, 20, 2); b.setAttribute("aria-label", play ? "Pause the photos" : "Play the photos"); }
$("prev").innerHTML = ic(I.prev, 20, 2); $("next").innerHTML = ic(I.next, 20, 2);
$("prev").addEventListener("click", () => go(i - 1)); $("next").addEventListener("click", () => go(i + 1));
$("play").addEventListener("click", () => { play = !play; setPlay(); arm(); });
calm.addEventListener("change", () => { play = !calm.matches; setPlay(); arm(); });
show(i, true); setPlay(); arm();
