/* The console: top bar, the day's phases under it, page rail, keeping in step with the server, and the actions every page shares. */
import { call, meForSure, signOut, home } from "./api.js";
import { esc, ic, I, flag, clock, hhmm, theme, themeLabel, toast, hush, fill, eachFill, errText, cls, plural } from "./ui.js";
import mapPage from "./pages/map.js";
import forcesPage from "./pages/forces.js";
import combatPage from "./pages/combat.js";
import politicalPage from "./pages/political.js";
import directivesPage from "./pages/directives.js";
import peoplePage from "./pages/characters.js";
import summitsPage from "./pages/summits.js";
import adminPage from "./pages/admin.js";
import logPage from "./pages/log.js";

const C = window.Core, $ = (id) => document.getElementById(id), root = $("app"), flip = theme(root);
const PAGES = { map: mapPage, forces: forcesPage, combat: combatPage, political: politicalPage, directives: directivesPage, characters: peoplePage, summits: summitsPage, admin: adminPage, log: logPage };
const NAV = [["map", "Map", "map"], ["forces", "Forces", "frc"], ["combat", "Combat", "cbt"], ["political", "Political", "pol"], ["directives", "Directives", "dir"], ["characters", "Characters", "chr"], ["summits", "Summits", "smt"], ["admin", "Admin", "adm"], ["log", "Log", "log"]];
const ctx = { doc: null, me: null, ui: {}, skew: 0, page: null, name: "" };
ctx.now = () => Date.now() + ctx.skew;
ctx.left = () => (ctx.doc ? C.remaining(ctx.doc, ctx.now()) : 0);
ctx.admin = () => ctx.me && ctx.me.role === "admin";
ctx.go = (h) => { if (location.hash === "#" + h) route(); else location.hash = h; };
ctx.pull = () => pull();
ctx.redraw = () => { if (ctx.page && ctx.doc) ctx.page.update(ctx); };
/* Compliance looks and changes nothing. The server refuses every change from them; here the controls that would make one are not shown at all.
   LOOK: what they can press, because it only changes what is on their own screen. INERT: what stays in sight because it says something, and does nothing. */
ctx.look = () => !!ctx.me && ctx.me.role === "compliance";
const open = (page) => (page === "admin" ? ctx.admin() : page === "log" ? ctx.look() : true);
const LOOK = new Set("adm.logdl cbt.all cbt.work chr.open chr.clear dir.f dir.clear dir.open frc.open frc.side frc.view frc.arm frc.clearq frc.show log.clear log.s map.all map.by map.city map.clear map.each map.f map.menu map.open map.prov map.tab map.tick map.units map.with smt.f top.out top.theme".split(" ")), INERT = new Set(["cbt.tick", "map.hold", "top.clock"]);
function strip(el) {
  const gone = (x) => { let p = x.parentElement; x.remove(); while (p && p !== el && !p.id && !p.children.length && !p.textContent.trim()) { const up = p.parentElement; p.remove(); p = up; } };
  el.querySelectorAll("[data-act]").forEach((b) => { const a = b.dataset.act; if (INERT.has(a)) { b.disabled = true; b.removeAttribute("draggable"); } else if (!LOOK.has(a) && !(a === "map.tool" && b.dataset.k !== "paint")) gone(b); });
  el.querySelectorAll('input:not([data-k="q"]):not([data-change="map.layer"]), textarea, select, label.bt').forEach((f) => { if (f.isConnected) gone(f.closest(".fld") || f); });
}
/* one change to the game; the answer is the new game */
ctx.act = async (a) => { if (ctx.look()) { toast(errText("look-only"), true); return { ok: false, error: "look-only" }; } await sending; return send(a); };
async function send(a, after) {
  const r = await call("POST", "/api/state", a); if (after) after();
  if (r.status === 200 && r.json.doc) { hush(); take(r.json); return { ok: true, made: r.json.made }; }
  if (r.status !== 401) toast(errText(r.json.error), true);
  if (["phase", "undo-moved", "unit", "applied", "line-up", "meter-moved", "decided", "gone", "order-used", "over"].includes(r.json.error)) pull();   /* someone else was first: show what they did */
  return { ok: false, error: r.json.error };
}
/* Who fights is shown at once and sent in order, one change after the other: on a slow line a tick must not come late, nor swallow the click that
   takes it back. What the server has not answered yet is laid over the last game it sent, by the same rules. A refused change disappears again. */
let base = null, waiting = [], sending = Promise.resolve();
const over = () => waiting.reduce((d, a) => { try { const n = C.apply(d, a, { now: ctx.now(), who: "" }); return n === d ? d : Object.assign({}, n, { v: d.v }); } catch (e) { return d; } }, base);
ctx.lineup = (a) => {
  if (ctx.look()) return ctx.act(a);
  const o = Object.assign({ op: "combat.set" }, a); waiting.push(o); ctx.doc = over(); ctx.redraw();
  return (sending = sending.then(() => send(o, () => { waiting = waiting.filter((x) => x !== o); })).then((r) => { if (!r.ok) { ctx.doc = over(); ctx.redraw(); } return r; }));
};
function take(j) {
  ctx.skew = j.now - Date.now(); if (j.book) ctx.book = j.book;   /* the special forces of both booklets come once, with the first game */
  if (j.same) return;
  if (ctx.doc && j.doc.v < ctx.doc.v) return;   /* a slow answer that left before our own change: keep the newer game */
  const first = !ctx.doc; base = j.doc; ctx.doc = over();
  drawTop(); drawRail(); drawBanner(); if (!pop.hidden) fill(pop, clockPop(j.doc));   /* another chair may have paused it meanwhile */
  if (first) route(); else ctx.redraw();
}
/* two missed answers in a row: say that the page may be behind, until the server answers again */
let pulling = false, missed = 0;
function heard(ok) { const was = missed > 1; missed = ok ? 0 : missed + 1; if (was !== missed > 1) drawBanner(); }
addEventListener("offline", () => { missed = 1; heard(false); });
addEventListener("online", () => pull());
async function pull() {
  if (pulling) return; pulling = true;
  const r = await call("GET", "/api/state" + (ctx.doc ? "?v=" + ctx.doc.v : ""));
  pulling = false; heard(r.status > 0 && r.status < 500);
  if (r.status === 200) take(r.json);
  else if (r.status === 403) location.replace("/");
}

/* ---------- top bar ---------- */
function drawTop() {
  const d = ctx.doc, S = C.SIDES, steps = C.nextSteps(d), last = C.lastUndo(d);
  const side = (s) => `<a class="topbtn" href="#political" title="Change the political meter" style="padding:0 18px;gap:12px"><span class="vh">${S[s].name} political meter</span>${flag(s)}<div class="mw" style="width:216px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;line-height:1.3"><span class="sname" aria-hidden="true"><span class="nl">${S[s].name}</span><span class="ns">${s === "r" ? "Pact" : "UN JTF"}</span></span><strong class="num ${cls(s)}" style="font-size:18px">${d.meter[s]}%</strong></div><div class="bar" style="margin:3px 0 4px;height:6px"><i style="width:${d.meter[s]}%;background:var(--${s === "r" ? "red" : "blu"})"></i><u></u></div></div><div style="line-height:1.3"><strong class="num" style="font-size:18px">${d.tok[s]}</strong><div class="meta">tokens left</div></div></a>`;
  fill($("top"), `<a class="logo" href="#map"><img class="on-d" src="/brand/lockup-dark.svg" alt="SENTINEL, back to the map"><img class="on-l" src="/brand/lockup-light.svg" alt="SENTINEL, back to the map"></a>
${side("r")}${side("b")}
<div style="flex:1;justify-content:flex-end;gap:16px;padding-right:12px">
<div style="text-align:right;line-height:1.3"><strong>${esc(C.phaseName(d))}</strong><div class="meta">Day ${d.day}${d.turn ? ", turn " + d.turn : ""}</div></div>
<button type="button" class="topbtn" data-act="top.clock" style="padding:0 6px"><span class="vh">Phase clock, </span><strong class="num" id="clock" style="font-size:30px;line-height:1"></strong><span class="vh">. Pause or change the time</span></button>
${steps.map((s, i) => `<button type="button" class="bt ${i ? "" : "go"}" data-act="top.next" data-to="${s.to}">${esc(s.label)}</button>`).join("")}
</div>
<div style="padding:0 12px;gap:4px">${last ? `<button type="button" class="bt sq" data-act="top.undo" title="${esc("Undo: " + last.x)}" aria-label="${esc("Undo: " + last.x)}">${ic('<path d="M4 7h8.5a4.5 4.5 0 0 1 0 9H8M7.5 3.5 4 7l3.5 3.5"/>')}</button>` : ""}<button type="button" class="bt sq" data-act="top.theme" aria-label="${themeLabel(root)}" title="${themeLabel(root)}">${ic(I.sun)}</button><a class="bt sq" href="/viewer.html" aria-label="Open the viewer screen" title="Open the viewer screen">${ic('<path d="M2.5 4h15v10h-15zM7 17.5h6M10 14v3.5"/>')}</a><button type="button" class="bt sq" data-act="top.out" aria-label="Sign out" title="Sign out">${ic(I.out)}</button></div>`);
  if (!pop.hidden) fill(pop, clockPop(d));   /* the phase or the pause may have changed on another screen */
  tick();
}
function tick() {
  const c = $("clock"); if (!c || !ctx.doc) return;
  const l = ctx.left(); c.textContent = clock(l);
  c.className = "num " + (ctx.doc.paused || ctx.doc.waiting ? "mut" : l < 0 ? "amb" : "");
  c.parentElement.title = ctx.doc.waiting ? "Not started" : ctx.doc.paused ? "Clock paused" : l < 0 ? "Over time" : "Time left in this phase";
  drawTrack(l);
}
/* The row under the top bar: today's finished phases with the time each started, then the running one with how far along it is. l: seconds left */
function drawTrack(l) {
  const d = ctx.doc, today = d.hist.filter((h) => h.day === d.day), past = today.slice(0, -1), name = (h) => esc(C.phaseName(h));
  const hide = Math.max(0, past.length - Math.max(1, Math.floor((innerWidth - 480) / 175)));   /* a long day keeps only the latest ones that fit */
  const time = (h, i) => hhmm(h.at) + " to " + hhmm(today[i + 1].at) + ", " + plural(Math.round((today[i + 1].at - h.at) / 60000), "minute");
  fill($("track"), `${hide ? `<span title="${past.slice(0, hide).map((h, i) => name(h) + ", " + time(h, i)).join("&#10;")}">${hide} earlier</span>` : ""}${past.map((h, i) => (i < hide ? "" : `<span title="${time(h, i)}">${name(h)} <span class="num">${hhmm(h.at)}</span></span>`)).join("")}
${d.summits.filter((m) => m.st === "yes").map((m) => { const s = Math.round(m.len * 60 - (ctx.now() - m.at) / 1000); return `<a href="#summits" class="${s < 0 ? "amb" : ""}" title="${esc(m.who.map((w) => w.name).join(", "))}">Summit <span class="num">${clock(s)}</span></a>`; }).join("")}
<div class="on"><strong>${name(d)}</strong>${d.waiting ? "" : `<span class="num">${hhmm(d.hist[d.hist.length - 1].at)}</span>`}<div class="bar" aria-hidden="true"><i id="gone"></i></div><span class="num">${d.waiting ? "Not started" : d.paused ? "Paused" : (l < 0 ? "Time was up at " : "Ends ") + hhmm(d.at + d.len * 1000)}</span></div>`);
  const g = $("gone"); g.style.width = Math.max(0, Math.min(100, 100 - l / d.len * 100)) + "%"; g.style.background = "var(--" + (d.paused || d.waiting ? "ed" : l < 0 ? "amb" : "ink") + ")";
}
function drawRail() {
  const d = ctx.doc, waiting = d.units.filter((u) => u.lon == null && !u.on).length, ask = d.check.length, fresh = d.orders.filter((o) => o.st === "new").length, asked = d.summits.filter((m) => m.st === "new").length;
  fill($("rail"), NAV.filter((n) => open(n[0])).map(([k, t, i]) => {
    const badge = k === "map" && ask ? `<b title="Decisions waiting">${ask}<span class="vh"> decisions waiting</span></b>` : k === "map" && waiting ? `<b title="Units to place">${waiting}<span class="vh"> units to place</span></b>` : k === "directives" && fresh ? `<b title="Directives waiting">${fresh}<span class="vh"> directives waiting</span></b>` : k === "summits" && asked ? `<b title="Summits asked for">${asked}<span class="vh"> summits asked for</span></b>` : "";
    return `<a href="#${k}"${ctx.name === k ? ' aria-current="page"' : ""}>${ic(I[i])}${t}${badge}</a>`;
  }).join(""));
}
function drawBanner() {
  const d = ctx.doc, end = d && d.over, low = d && !end ? ["r", "b"].filter((s) => d.meter[s] < C.COLLAPSE) : [];
  fill($("banner"), (missed > 1 ? `<div class="banner lostc" role="alert">${ic(I.warn)}No connection to the server. What you see may be old, and changes are not saved. Trying again.</div>` : "") + (end ? `<div class="banner" role="alert">${ic(I.warn)}The ${esc(C.SIDES[end.s].long)} wins. The government of the ${esc(C.SIDES[C.other(end.s)].long)} collapsed on day ${end.day}.<button type="button" class="bt sm" data-act="top.goon">Take it back</button></div>` : "") + low.map((s) => `<div class="banner" role="alert">${ic(I.warn)}${esc(C.SIDES[s].long)} is below 15%. Its government can collapse, and the other side wins.<button type="button" class="bt sm" data-act="top.fall" data-s="${s}">Declare the collapse</button></div>`).join(""));
}

/* ---------- pop-ups from the top bar ---------- */
const pop = $("pop");
function openPop(anchor, html) {
  fill(pop, html); pop.hidden = false;
  const r = anchor.getBoundingClientRect(), a = root.getBoundingClientRect();
  pop.style.top = r.bottom + 4 - a.top + "px"; pop.style.left = Math.min(r.left - a.left, a.width - pop.offsetWidth - 12) + "px";
  const f = pop.querySelector("input,button"); if (f) f.focus();
  /* the top bar is redrawn while the pop-up is open, so remember which button opened it, not the element itself */
  pop.back = '[data-act="' + anchor.dataset.act + '"]';
}
function closePop() { if (!pop.hidden) { pop.hidden = true; const a = pop.back && root.querySelector(pop.back); if (a) a.focus(); } }
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePop(); });
document.addEventListener("pointerdown", (e) => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest("[data-act='top.clock']")) pop.hidden = true; });
pop.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-p]"); if (!b) return;
  const k = b.dataset.p;
  if (k === "time") { await ctx.act({ op: "phase.time", add: +b.dataset.d }); }
  if (k === "pause") { await ctx.act({ op: "phase.pause", on: !!b.dataset.on }); closePop(); }
});
const clockPop = (d) => `<h3>${esc(C.phaseName(d))}</h3><p class="hint" style="margin-bottom:10px">The rules give ${C.PHASE[d.ph].min} to ${C.PHASE[d.ph].max} minutes.</p>
<div class="cols2"><button type="button" class="bt" data-p="time" data-d="-300">5 minutes less</button><button type="button" class="bt" data-p="time" data-d="300">5 minutes more</button></div>
${d.waiting ? `<p class="hint" style="margin-top:10px">The clock starts when you press Start Initial Deliberation.</p>` : `<button type="button" class="bt" data-p="pause" data-on="${d.paused ? "" : 1}" style="width:100%;margin-top:8px">${d.paused ? "Start the clock again" : "Pause the clock"}</button>`}`;
const TOP = {
  clock(b) { if (pop.hidden) openPop(b, clockPop(ctx.doc)); else closePop(); },
  async next(b) {
    const to = b.dataset.to, label = b.textContent;
    const ask = ctx.doc.ph === "rp" ? ctx.doc.check.length : 0;
    if (ask && !confirm(plural(ask, "decision") + (ask > 1 ? " are" : " is") + " still waiting on the Map page. " + label + " anyway?")) return;
    const r = await ctx.act({ op: "phase.next", to });
    if (r.ok) toast(label.replace(/^Start /, "") + " started" + ((to === "dp" && ctx.doc.turn > 1) || to === "day" ? ". Tokens refilled." : to === "rp" && ctx.doc.check.length ? ". " + plural(ctx.doc.check.length, "decision") + " waiting on the Map page." : "."));
  },
  async undo(b) { const x = C.lastUndo(ctx.doc); if (!x) return; const r = await ctx.act({ op: "undo", k: x.k }); if (r.ok) toast("Undid: " + (x.x.length > 110 ? x.x.slice(0, 110).replace(/\s+\S*$/, "") + "…" : x.x)); },
  async fall(b) { const s = b.dataset.s; if (confirm("End the game? The government of the " + C.SIDES[s].long + " collapses, and the " + C.SIDES[C.other(s)].long + " wins. The clock stops.")) await ctx.act({ op: "game.end", s }); },
  async goon() { const r = await ctx.act({ op: "game.on" }); if (r.ok) toast("The game goes on. The clock is still paused."); },
  theme() { flip(); drawTop(); if (ctx.page && ctx.page.theme) ctx.page.theme(ctx); },
  out() { signOut(); }
};

/* ---------- pages ---------- */
function route() {
  if (!ctx.doc) return; hush();
  let name = (location.hash || "#map").slice(1).split("?")[0];
  if (!Object.prototype.hasOwnProperty.call(PAGES, name) || !open(name)) name = "map";
  if (ctx.page && ctx.page.unmount) ctx.page.unmount(ctx);
  ctx.name = name; ctx.page = PAGES[name]; ctx.ui[name] = ctx.ui[name] || {};
  ctx.u = ctx.ui[name];
  const el = $("page"); el.innerHTML = "";
  ctx.page.mount(el, ctx); ctx.page.update(ctx);
  drawRail(); document.title = ctx.page.title + " · SENTINEL";
  call("POST", "/api/status", { page: name });
}
addEventListener("hashchange", route);

/* clicks and typing anywhere in the console go to the page that owns them. An action still waiting for the server ignores more clicks. */
const inflight = new Set();
root.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]"); if (!b || b.getAttribute("aria-disabled") === "true") return;
  const act = b.dataset.act, rep = b.dataset.rep !== undefined;
  if (!rep && inflight.has(act)) return;
  const [scope, name] = act.split(".");
  const h = scope === "top" ? TOP[name] : ctx.page && ctx.page.click && ctx.page.click[act];
  if (!h) return;
  const out = h(b, ctx, e);
  if (out && typeof out.then === "function" && !rep) {
    inflight.add(act); b.setAttribute("aria-busy", "true");
    out.finally(() => { inflight.delete(act); b.removeAttribute("aria-busy"); });
  }
});
const onField = (e) => {
  const f = e.target.closest("[data-k]"); if (!f || !ctx.page) return;
  ctx.u[f.dataset.k] = f.type === "checkbox" ? f.checked : f.value;
  if (f.dataset.live !== undefined) ctx.redraw();
};
root.addEventListener("input", onField);
root.addEventListener("submit", (e) => e.preventDefault());   /* Enter in a field presses the form's button; the page is never reloaded */
root.addEventListener("change", (e) => { const t = e.target; if (t.type === "checkbox" || t.tagName === "SELECT") onField(e); const f = e.target.closest("[data-change]"); if (f && ctx.page.change) ctx.page.change[f.dataset.change] && ctx.page.change[f.dataset.change](f, ctx); });

(async () => {
  const down = () => { root.hidden = false; fill($("page"), '<p class="empty" role="status">Cannot reach the server. Trying again.</p>'); };
  ctx.me = await meForSure(down);
  if (!ctx.me) { location.replace("/"); return; }
  if (!home(ctx.me.role).startsWith("/app.html")) { location.replace(home(ctx.me.role)); return; }
  if (ctx.look()) { root.classList.add("ro"); eachFill(strip); }
  root.hidden = false;
  for (await pull(); !ctx.doc; await pull()) { down(); await new Promise((r) => setTimeout(r, 3000)); }
  setInterval(pull, 2500);
  setInterval(tick, 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pull(); });
  setInterval(() => call("POST", "/api/status", { page: ctx.name }), 60000);
})();
export { ctx };
