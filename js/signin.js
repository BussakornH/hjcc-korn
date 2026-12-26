/* Sign-in page: a carousel with one card for each type of access, and 30 Korean War photographs that change once a minute. */
import { PHOTOS } from "./photos.js";
import { call, keep, me, home } from "./api.js";
import { ic, I, theme, themeLabel } from "./ui.js";

const $ = (id) => document.getElementById(id), app = $("app"), flip = theme(app);
const tb = $("theme"); const setT = () => { tb.innerHTML = ic(I.sun); tb.setAttribute("aria-label", themeLabel(app)); tb.title = themeLabel(app); };
setT(); tb.addEventListener("click", () => { flip(); setT(); });

/* already signed in: go straight on */
me().then((m) => { if (m) location.replace(home(m.role)); });

/* ---------- the carousel ---------- */
/* Five glass cards in a ring: the one in the middle is in use, its neighbours wait at its sides. There is one real form, so password managers see one:
   it is moved into the card in the middle, and the other cards show an empty copy of it. The card is only a way in: what somebody can see and do is
   decided by their account, whichever card they used. */
const DOORS = {
  delegate: ["Delegate", "Delegate", "Send directives, ask for troops and do research as your character.", '<circle cx="10" cy="6.5" r="3.2"/><path d="M3.8 17c.5-3.5 3-5.3 6.2-5.3s5.7 1.8 6.2 5.3"/>'],
  chair: ["Chair", "Chair", "Run the committee: the map, the forces, combat and rulings.", '<path d="M10.5 2.8 16.2 8.5 12.6 12.1 6.9 6.4zM9.4 9.6 3.2 15.8M11 17h6"/>'],
  compliance: ["Compliance", "Compliance", "See the whole game and its log, without changing anything.", '<path d="M10 2.3 16 4.8v4.7c0 4-2.5 6.8-6 8.2-3.5-1.4-6-4.2-6-8.2V4.8zM7.3 10l1.9 1.9 3.6-3.8"/>'],
  admin: ["Admin", "Administrator", "Do everything a chair can, and manage the accounts.", '<circle cx="6.8" cy="6.8" r="3.6"/><path d="m9.4 9.4 7.1 7.1M13.2 13.2l2.2-2.2"/>'],
  observer: ["Observer", "Observer", "Watch the war live: the front, both political meters and the losses. No account needed.", '<path d="M1.8 10S4.8 4.6 10 4.6 18.2 10 18.2 10 15.2 15.4 10 15.4 1.8 10 1.8 10z"/><circle cx="10" cy="10" r="2.6"/>']
};
const KEYS = Object.keys(DOORS), N = KEYS.length, tab = (k) => $("t-" + k), card = (k) => $("c-" + k), typed = {}, still = matchMedia("(prefers-reduced-motion: reduce)");
const stored = (k) => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }, mod = (n) => ((n % N) + N) % N;
$("ring").innerHTML = KEYS.map((k) => `<section class="door pane${k === "observer" ? " free" : ""}" id="c-${k}"><div role="tabpanel" aria-labelledby="t-${k}"><span class="face">${ic(DOORS[k][3], k === "observer" ? 42 : 32, 1.4)}</span><h2>${DOORS[k][1]}</h2><p class="mut what">${DOORS[k][2]}</p><div class="slot">${k === "observer" ? '<a class="bt go" id="watch" href="/viewer.html">Open the live map</a>' : ""}</div></div></section>`).join("");
$("who").insertAdjacentHTML("beforeend", KEYS.map((k) => `<button type="button" role="tab" id="t-${k}">${ic(DOORS[k][3], 22, 1.6)}${DOORS[k][0]}</button>`).join(""));
{
  const copy = $("form").cloneNode(true), box = document.createElement("div"); copy.querySelector("#err").remove(); box.className = "copy"; box.append(...copy.childNodes); box.setAttribute("aria-hidden", "true");
  box.querySelectorAll("*").forEach((x) => ["id", "name", "role", "aria-describedby", "autocomplete", "required"].forEach((n) => x.removeAttribute(n)));
  box.querySelectorAll("input").forEach((x) => { x.type = x.type === "password" ? "text" : x.type; x.disabled = true; });
  KEYS.forEach((k) => { if (k !== "observer") card(k).querySelector(".slot").append(box.cloneNode(true)); });
}
/* where the ring stands (at), where it is going (to), and how fast. Both only ever count up or down, so it can go round for ever */
let door = "", busy = false, at = 0, to = 0, speed = 0, last = 0, run = 0;
const GAP = 392, BIG = matchMedia("(min-width:1600px) and (min-height:900px)"), gap = () => GAP * (BIG.matches ? 1.2 : 1);   /* from the middle of one card to the middle of the next, and the same on the screen */
function place() {
  KEYS.forEach((k, n) => {
    let o = mod(n - at); if (o > N / 2) o -= N; const a = Math.abs(o), c = card(k), size = 1 - 0.14 * Math.min(a, 1) - 0.06 * Math.max(0, a - 1);
    c.style.transform = `translate3d(${(o * GAP).toFixed(2)}px,-50%,0) scale(${size.toFixed(4)})`;
    c.style.opacity = Math.max(0, Math.min(1, 2 - a) * (a > 1 ? 0.9 : 1)).toFixed(3); c.firstElementChild.style.opacity = (1 - 0.5 * Math.min(a, 1)).toFixed(3); c.style.zIndex = a < 0.5 ? 2 : 1; c.style.visibility = a > 1.9 && k !== door ? "hidden" : "";
  });
  const t = mod(at), edge = t > N - 1 ? (t < N - 0.5 ? N - 1 : 0) : t;   /* past the last one the light in the dock goes back to the first */
  $("who").firstElementChild.style.transform = `translateX(${(edge * 88).toFixed(2)}px)`;
}
/* a spring, as in Apple's own apps: it can be sent somewhere else at any moment without a jump */
function step(now) {
  const n = Math.max(1, Math.round(Math.min(200, now - last) / 4)); last = now;   /* in steps of 4 ms, so a slow computer drops pictures but takes no longer */
  for (let i = 0; i < n; i++) { speed += (150 * (to - at) - 21 * speed) * 0.004; at += speed * 0.004; }
  if (Math.abs(to - at) < 0.0006 && Math.abs(speed) < 0.004) { at = to; speed = 0; run = 0; place(); return; }
  place(); run = requestAnimationFrame(step);
}
function roll() { if (still.matches) { at = to; speed = 0; place(); } else if (!run) { last = performance.now(); run = requestAnimationFrame(step); } }
const say = (t) => { $("err").textContent = t; $("forgot").hidden = !!t || door === "admin"; };
/* k comes to the middle, by the shorter way round */
function turn(k) {
  if (busy) return;
  let d = mod(KEYS.indexOf(k) - to); if (d > N / 2) d -= N; to += d; roll(); if (k === door) return;
  if (door) typed[door] = $("u").value;
  door = k; card(k).style.visibility = "";   /* a hidden card cannot take the cursor */
  $("u").value = typed[k] || ""; $("p").value = ""; say("");
  KEYS.forEach((n) => {
    const on = n === k, c = card(n), copy = c.querySelector(".copy"); tab(n).setAttribute("aria-selected", on); tab(n).tabIndex = on ? 0 : -1;
    c.classList.toggle("on", on); c.firstElementChild.inert = !on; c.firstElementChild.setAttribute("aria-hidden", !on);
    if (copy) { copy.hidden = on; copy.querySelector("input").value = typed[n] || ""; copy.querySelector(".note").style.visibility = n === "admin" ? "hidden" : ""; }
  });
  if (k !== "observer") { card(k).querySelector(".slot").append($("form")); $("form").hidden = false; } else $("form").hidden = true;
}
/* straight to the first thing to fill in */
const start = () => (door === "observer" ? $("watch") : $("u").value ? $("p") : $("u")).focus({ preventScroll: true });
KEYS.forEach((k, n) => {
  /* a click goes on to the form; with the arrow keys the focus stays in the dock */
  tab(k).addEventListener("click", (ev) => { turn(k); if (ev.detail && door === k) start(); });
  tab(k).addEventListener("keydown", (ev) => {
    const go = { ArrowRight: n + 1, ArrowLeft: n - 1, Home: 0, End: N - 1 }[ev.key]; if (go === undefined || busy) return;
    ev.preventDefault(); turn(KEYS[mod(go)]); tab(KEYS[mod(go)]).focus();
  });
});
{
  /* the ring also follows the hand: drag it, swipe on a trackpad, or press a card at the side */
  const ring = $("ring"); let hold = null, swipe = 0, rest = 0;
  ring.addEventListener("pointerdown", (ev) => { if (ev.button || busy || ev.target.closest(".on :is(input,button,a,label)")) return; const c = ev.target.closest(".door"); hold = { x: ev.clientX, from: at, card: c && c.id.slice(2), t: ev.timeStamp, moved: false }; });
  ring.addEventListener("pointermove", (ev) => {
    if (!hold) return; const d = ev.clientX - hold.x; if (!hold.moved && Math.abs(d) < 6) return;
    if (!hold.moved) { hold.moved = true; ring.setPointerCapture(ev.pointerId); ring.classList.add("held"); cancelAnimationFrame(run); run = 0; }
    at = hold.from - d / gap(); place();
  });
  const drop = (ev) => {
    const h = hold; hold = null; ring.classList.remove("held"); if (!h) return;
    if (!h.moved) { if (ev.type === "pointerup" && h.card && h.card !== door) { turn(h.card); start(); } return; }
    const d = (h.x - ev.clientX) / gap(), quick = Math.abs(d) > 0.06 && ev.timeStamp - h.t < 260; speed = 0;
    to = Math.round(to); const next = ev.type === "pointercancel" ? to : Math.round(quick ? h.from + Math.sign(d) : at); turn(KEYS[mod(next)]); at += Math.round((to - at) / N) * N; roll(); start();
  };
  ring.addEventListener("pointerup", drop); ring.addEventListener("pointercancel", drop);
  ring.addEventListener("wheel", (ev) => {
    if (Math.abs(ev.deltaX) <= Math.abs(ev.deltaY)) return; ev.preventDefault(); if (ev.timeStamp < rest) return;
    swipe += ev.deltaX; if (Math.abs(swipe) < 60) return; turn(KEYS[mod(KEYS.indexOf(door) + Math.sign(swipe))]); swipe = 0; rest = ev.timeStamp + 600;   /* one swipe, one card: what it rolls on after is ignored */
  }, { passive: false });
}
{
  /* with "Keep me signed in" the page opens where this person signed in last, with their username */
  const was = stored("kw-door"), name = stored("kw-user"), k = was !== "observer" && DOORS[was] ? was : "delegate";
  typed[k] = name; at = to = KEYS.indexOf(k); turn(k); place(); $("keep").checked = !!(name || was); start();
  if (!still.matches) {
    const ease = { duration: 900, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" };
    $("ring").animate([{ opacity: 0, transform: "translateY(28px) scale(.97)" }, { opacity: 1, transform: "none" }], ease); $("who").animate([{ opacity: 0, transform: "translateY(20px)" }, { opacity: 1, transform: "none" }], { ...ease, delay: 160 });
  }
}
try { if (sessionStorage.getItem("kw-ended")) { sessionStorage.removeItem("kw-ended"); say("Your session ended. Sign in again."); } } catch (e) { /* storage blocked */ }

$("form").addEventListener("submit", async (ev) => {
  ev.preventDefault(); if (busy) return;
  const u = $("u").value.trim(), p = $("p").value, go = $("go"), wait = (on) => { busy = go.disabled = on; go.textContent = on ? "Signing in" : "Sign in"; $("who").setAttribute("aria-busy", on); };
  /* only an administrator can have an account they never needed a username for */
  if (!u && door !== "admin") { say("Type your username."); $("u").focus(); return; }
  if (!p) { say("Type your password."); $("p").focus(); return; }
  wait(true); say("");
  const r = await call("POST", "/api/login", { u, p });
  if (r.status === 200) {
    const long = $("keep").checked, put = (k, v) => (long && v ? localStorage.setItem(k, v) : localStorage.removeItem(k));
    keep(r.json.token, long);
    try { put("kw-user", u); put("kw-door", r.json.role); } catch (e) { /* storage blocked */ }
    location.replace(home(r.json.role));
    return;
  }
  wait(false); $("p").value = ""; $("p").focus();
  /* no, as the Mac says it */
  if (r.status === 401 && !still.matches) card(door).firstElementChild.animate([0, -10, 9, -7, 5, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 420, easing: "ease-out" });
  if (r.status === 429) say("Too many wrong tries. Wait " + Math.ceil((r.json.retry || 900) / 60) + " minutes, or ask an administrator.");
  else if (r.status === 0) say("Cannot reach the server. Check the connection and try again.");
  else if (r.status >= 500) say("The server had a problem. Try again in a moment.");
  else say(u ? "That username and password do not match." : "That password does not match an administrator. Type your username too if you have one.");
});

/* ---------- photographs ---------- */
const n = PHOTOS.length, pic = (k) => PHOTOS[((k % n) + n) % n], calm = matchMedia("(prefers-reduced-motion: reduce)");
let i = Math.floor(Math.random() * n), top = "pa", play = !calm.matches, tick = null;
function show(k, first) {
  const back = top === "pa" ? "pb" : "pa", p = pic(k), img = $(back);
  img.src = p.src; img.style.objectPosition = p.pos;
  const swap = () => { $(back).classList.add("on"); $(top).classList.remove("on"); top = back; };
  if (first || img.complete) swap(); else img.onload = swap;
  $("cap").textContent = p.t; $("sub").textContent = p.d + ". " + p.c; $("count").textContent = (((k % n) + n) % n + 1) + " of " + n; $("cap").parentElement.title = p.t + ". " + p.d + ". " + p.c;
  const nx = new Image(); nx.src = pic(k + 1).src;   /* load the next one before it is needed */
}
function arm() { clearInterval(tick); if (play) tick = setInterval(() => turnTo(i + 1), 60000); }
function turnTo(k) { i = k; show(i); arm(); }
function setPlay() { const b = $("play"); b.innerHTML = ic(play ? I.pause : I.play, 20, 2); b.setAttribute("aria-label", play ? "Pause the photos" : "Play the photos"); }
$("prev").innerHTML = ic(I.prev, 20, 2); $("next").innerHTML = ic(I.next, 20, 2);
$("prev").addEventListener("click", () => turnTo(i - 1)); $("next").addEventListener("click", () => turnTo(i + 1));
$("play").addEventListener("click", () => { play = !play; setPlay(); arm(); });
calm.addEventListener("change", () => { play = !calm.matches; setPlay(); arm(); });
show(i, true); setPlay(); arm();
