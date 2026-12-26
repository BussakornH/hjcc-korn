/* Sign-in page: a carousel with one slide for each type of access, and 30 Korean War photographs that change once a minute. */
import { PHOTOS } from "./photos.js";
import { call, keep, me, home } from "./api.js";
import { ic, I, theme, themeLabel } from "./ui.js";

const $ = (id) => document.getElementById(id), app = $("app"), flip = theme(app);
const tb = $("theme"); const setT = () => { tb.innerHTML = ic(I.sun); tb.setAttribute("aria-label", themeLabel(app)); tb.title = themeLabel(app); };
setT(); tb.addEventListener("click", () => { flip(); setT(); });

/* already signed in: go straight on */
me().then((m) => { if (m) location.replace(home(m.role)); });

/* ---------- the carousel ---------- */
/* There is one form, so password managers see one. To change slides, a copy of it slides out while the form, with its new words, slides in.
   The slide is only a way in: what somebody can see and do is decided by their account, whichever slide they used. */
const DOORS = {
  delegate: ["Delegate sign-in", "Send directives, ask for troops and do research as your character."],
  chair: ["Chair sign-in", "Run the committee: the map, the forces, combat and rulings."],
  compliance: ["Compliance sign-in", "See the whole game and its log. Nothing can be changed from here."],
  admin: ["Administrator sign-in", "Everything a chair can do, and the accounts."],
  observer: ["Observer access", "Watch the war live: who holds the ground, both political meters and the losses. No account needed."]
};
const KEYS = Object.keys(DOORS), tab = (k) => $("t-" + k), typed = {}, still = matchMedia("(prefers-reduced-motion: reduce)");
const stored = (k) => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
let door = "", busy = false;
function thumb() { const b = tab(door); $("who").firstElementChild.style.cssText = `width:${b.offsetWidth}px;transform:translateX(${b.offsetLeft}px)`; }
/* way: 1 when the next slide comes in from the right, -1 from the left */
function turn(k, way) {
  if (k === door || busy) return;
  const slide = $("slide"), stage = $("stage"), first = !door; let old = null;
  if (!first) {
    typed[door] = $("u").value;
    stage.querySelectorAll(".gone").forEach((x) => x.remove()); slide.getAnimations().forEach((a) => a.cancel());
    if (!still.matches) {
      old = slide.cloneNode(true); old.className = "gone"; old.inert = true; old.setAttribute("aria-hidden", "true");
      old.querySelector("#p").value = "x".repeat($("p").value.length);   /* only its dots are shown */
      [old, ...old.querySelectorAll("*")].forEach((x) => ["id", "for", "name", "role", "aria-describedby", "autocomplete"].forEach((n) => x.removeAttribute(n)));
    }
  }
  door = k; const open = k === "observer";
  $("h").textContent = DOORS[k][0]; $("what").textContent = DOORS[k][1];
  $("form").hidden = open; $("watch").hidden = !open; $("forgot").hidden = k === "admin";
  $("u").value = typed[k] || ""; $("p").value = ""; $("err").textContent = "";
  KEYS.forEach((n) => { tab(n).setAttribute("aria-selected", n === k); tab(n).tabIndex = n === k ? 0 : -1; });
  stage.setAttribute("aria-labelledby", "t-" + k); thumb();
  if (!old) return;
  stage.append(old);
  const how = { duration: 420, easing: "cubic-bezier(.32,.72,0,1)" }, off = (d) => ({ transform: `translateX(${d * 100}%)`, opacity: 0 }), on = { transform: "none", opacity: 1 };
  slide.animate([off(way), on], how); old.animate([on, off(-way)], { ...how, fill: "forwards" }).onfinish = () => old.remove();
}
/* straight to the first thing to fill in */
const start = () => (door === "observer" ? $("watch") : $("u").value ? $("p") : $("u")).focus({ preventScroll: true });
KEYS.forEach((k, n) => {
  /* a click goes on to the form; with the arrow keys the focus stays on the tabs */
  tab(k).addEventListener("click", (ev) => { turn(k, n > KEYS.indexOf(door) ? 1 : -1); if (ev.detail && door === k) start(); });
  tab(k).addEventListener("keydown", (ev) => {
    const to = { ArrowRight: n + 1, ArrowLeft: n - 1, Home: 0, End: KEYS.length - 1 }[ev.key]; if (to === undefined || busy) return;
    ev.preventDefault(); const next = KEYS[(to + KEYS.length) % KEYS.length]; turn(next, ev.key === "ArrowLeft" || ev.key === "Home" ? -1 : 1); tab(next).focus();
  });
});
{
  /* with "Keep me signed in" the page opens where this person signed in last, with their username */
  const was = stored("kw-door"), last = stored("kw-user"), k = was !== "observer" && DOORS[was] ? was : "delegate";
  typed[k] = last; turn(k, 1); $("keep").checked = !!(last || was); start();
  /* the thumb is placed again when the font arrives, and only slides after that first time */
  new ResizeObserver(thumb).observe(tab(KEYS[2])); requestAnimationFrame(() => requestAnimationFrame(() => $("who").classList.add("set")));
}
try { if (sessionStorage.getItem("kw-ended")) { sessionStorage.removeItem("kw-ended"); $("err").textContent = "Your session ended. Sign in again."; } } catch (e) { /* storage blocked */ }

$("form").addEventListener("submit", async (ev) => {
  ev.preventDefault(); if (busy) return;
  const u = $("u").value.trim(), p = $("p").value, err = $("err"), go = $("go"), wait = (on) => { busy = go.disabled = on; go.textContent = on ? "Signing in" : "Sign in"; $("who").setAttribute("aria-busy", on); };
  /* only an administrator can have an account they never needed a username for */
  if (!u && door !== "admin") { err.textContent = "Type your username."; $("u").focus(); return; }
  if (!p) { err.textContent = "Type your password."; $("p").focus(); return; }
  wait(true); err.textContent = "";
  const r = await call("POST", "/api/login", { u, p });
  if (r.status === 200) {
    const long = $("keep").checked, put = (k, v) => (long && v ? localStorage.setItem(k, v) : localStorage.removeItem(k));
    keep(r.json.token, long);
    try { put("kw-user", u); put("kw-door", r.json.role); } catch (e) { /* storage blocked */ }
    location.replace(home(r.json.role));
    return;
  }
  wait(false); $("p").value = ""; $("p").focus();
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
