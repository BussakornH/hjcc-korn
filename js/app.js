/* The operator console: top bar, page rail, keeping in step with the server, and the actions every page shares. */
import { call, me, signOut } from "./api.js";
import { esc, ic, I, flag, clock, theme, themeLabel, toast, fill, errText, cls, plural } from "./ui.js";
import mapPage from "./pages/map.js";
import forcesPage from "./pages/forces.js";
import combatPage from "./pages/combat.js";
import rulesPage from "./pages/rules.js";
import adminPage from "./pages/admin.js";

const C = window.Core, $ = (id) => document.getElementById(id), root = $("app"), flip = theme(root);
const PAGES = { map: mapPage, forces: forcesPage, combat: combatPage, rules: rulesPage, admin: adminPage };
const NAV = [["map", "Map", "map"], ["forces", "Forces", "frc"], ["combat", "Combat", "cbt"], ["rules", "Rules", "rul"], ["admin", "Admin", "adm"]];
const ctx = { doc: null, me: null, ui: {}, skew: 0, page: null, name: "" };
ctx.now = () => Date.now() + ctx.skew;
ctx.left = () => (ctx.doc ? C.remaining(ctx.doc, ctx.now()) : 0);
ctx.admin = () => ctx.me && ctx.me.role === "admin";
ctx.go = (h) => { if (location.hash === "#" + h) route(); else location.hash = h; };
ctx.redraw = () => { if (ctx.page && ctx.doc) ctx.page.update(ctx); };
/* one change to the game; the answer is the new game */
ctx.act = async (a, quiet) => {
  const r = await call("POST", "/api/state", a);
  if (r.status === 200 && r.json.doc) { take(r.json); return { ok: true, made: r.json.made }; }
  if (r.status !== 401) toast(errText(r.json.error), true);
  if (r.json.error === "phase") pull();
  return { ok: false, error: r.json.error };
};
function take(j) {
  ctx.skew = j.now - Date.now();
  if (j.same) return;
  if (ctx.doc && j.doc.v < ctx.doc.v) return;   /* a slow answer that left before our own change: keep the newer game */
  const first = !ctx.doc; ctx.doc = j.doc;
  drawTop(); drawRail(); drawBanner();
  if (first) route(); else ctx.redraw();
}
let pulling = false;
async function pull() {
  if (pulling) return; pulling = true;
  const r = await call("GET", "/api/state" + (ctx.doc ? "?v=" + ctx.doc.v : ""));
  pulling = false;
  if (r.status === 200) take(r.json);
  else if (r.status === 403) location.replace("/viewer.html");
}

/* ---------- top bar ---------- */
function drawTop() {
  const d = ctx.doc, S = C.SIDES, steps = C.nextSteps(d), last = C.lastUndo(d);
  const side = (s) => `<button type="button" class="topbtn" data-act="top.meter" data-s="${s}" style="padding:0 18px;gap:12px" aria-label="${S[s].name} political meter ${d.meter[s]}%, ${d.tok[s]} tokens left. Change the meter">${flag(s)}<div class="mw" style="width:216px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;line-height:1.3"><span class="sname"><span class="nl">${S[s].name}</span><span class="ns">${s === "r" ? "Pact" : "UN JTF"}</span></span><strong class="num ${cls(s)}" style="font-size:18px">${d.meter[s]}%</strong></div><div class="bar" style="margin:3px 0 4px;height:6px"><i style="width:${d.meter[s]}%;background:var(--${s === "r" ? "red" : "blu"})"></i><u></u></div></div><div style="line-height:1.3"><strong class="num" style="font-size:18px">${d.tok[s]}</strong><div class="meta">tokens left</div></div></button>`;
  fill($("top"), `<a class="logo" href="#map"><img class="on-d" src="/brand/lockup-dark.svg" alt="SENTINEL, back to the map"><img class="on-l" src="/brand/lockup-light.svg" alt="SENTINEL, back to the map"></a>
${side("r")}${side("b")}
<div style="flex:1;justify-content:flex-end;gap:16px;padding-right:12px">
<div style="text-align:right;line-height:1.3"><strong>${esc(C.phaseName(d))}</strong><div class="meta">Day ${d.day}${d.turn ? ", turn " + d.turn : ""}</div></div>
<button type="button" class="topbtn" data-act="top.clock" style="padding:0 6px"><span class="vh">Phase clock, </span><strong class="num" id="clock" style="font-size:30px;line-height:1"></strong><span class="vh">. Pause or change the time</span></button>
${steps.map((s, i) => `<button type="button" class="bt ${i ? "" : "go"}" data-act="top.next" data-to="${s.to}">${esc(s.label)}</button>`).join("")}
</div>
<div style="padding:0 12px;gap:4px">${last ? `<button type="button" class="bt sq" data-act="top.undo" title="${esc("Undo: " + last.x)}" aria-label="${esc("Undo: " + last.x)}" style="border-color:transparent">${ic('<path d="M4 7h8.5a4.5 4.5 0 0 1 0 9H8M7.5 3.5 4 7l3.5 3.5"/>')}</button>` : ""}<button type="button" class="bt sq" data-act="top.theme" aria-label="${themeLabel(root)}" title="${themeLabel(root)}" style="border-color:transparent">${ic(I.sun)}</button><a class="bt sq" href="/viewer.html" aria-label="Open the viewer screen" title="Open the viewer screen" style="border-color:transparent">${ic('<path d="M2.5 4h15v10h-15zM7 17.5h6M10 14v3.5"/>')}</a><button type="button" class="bt sq" data-act="top.out" aria-label="Sign out" title="Sign out" style="border-color:transparent">${ic(I.out)}</button></div>`);
  tick();
}
function tick() {
  const c = $("clock"); if (!c || !ctx.doc) return;
  const l = ctx.left(); c.textContent = clock(l);
  c.className = "num " + (ctx.doc.paused || ctx.doc.waiting ? "mut" : l < 0 ? "amb" : "");
  c.parentElement.title = ctx.doc.waiting ? "Not started" : ctx.doc.paused ? "Clock paused" : l < 0 ? "Over time" : "Time left in this phase";
}
function drawRail() {
  const d = ctx.doc, open = d.battles.filter((b) => b.open).length, waiting = d.units.filter((u) => u.lon == null).length, ask = d.check.length;
  fill($("rail"), NAV.filter((n) => n[0] !== "admin" || ctx.admin()).map(([k, t, i]) => {
    const badge = k === "combat" && open ? `<b>${open}</b>` : k === "map" && ask ? `<b title="Decisions waiting">${ask}<span class="vh"> decisions waiting</span></b>` : k === "map" && waiting ? `<b title="Units to place">${waiting}<span class="vh"> units to place</span></b>` : "";
    return `<a href="#${k}"${ctx.name === k ? ' aria-current="page"' : ""}>${ic(I[i])}${t}${badge}</a>`;
  }).join(""));
}
function drawBanner() {
  const d = ctx.doc, low = ["r", "b"].filter((s) => d.meter[s] < C.COLLAPSE);
  $("banner").innerHTML = low.map((s) => `<div class="banner" role="alert">${ic(I.warn)}${esc(C.SIDES[s].long)} is below 15%. Its government may collapse, and the other side wins.</div>`).join("");
}

/* ---------- pop-ups from the top bar ---------- */
const pop = $("pop");
function openPop(anchor, html) {
  pop.innerHTML = html; pop.hidden = false;
  const r = anchor.getBoundingClientRect();
  pop.style.top = r.bottom + 4 + "px"; pop.style.left = Math.min(r.left, innerWidth - 300) + "px";
  const f = pop.querySelector("input,button"); if (f) f.focus();
  /* the top bar is redrawn while the pop-up is open, so remember which button opened it, not the element itself */
  pop.back = '[data-act="' + anchor.dataset.act + '"]' + (anchor.dataset.s ? '[data-s="' + anchor.dataset.s + '"]' : "");
}
function closePop() { if (!pop.hidden) { pop.hidden = true; const a = pop.back && root.querySelector(pop.back); if (a) a.focus(); } }
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePop(); });
document.addEventListener("pointerdown", (e) => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest("[data-act^='top.']")) pop.hidden = true; });
pop.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-p]"); if (!b) return;
  const k = b.dataset.p;
  if (k === "meter") {
    const s = pop.dataset.s, by = +b.dataset.d, why = pop.querySelector("#why").value;
    const r = await ctx.act({ op: "meter.adjust", s, d: by, why }); if (r.ok) closePop();
  }
  if (k === "time") { await ctx.act({ op: "phase.time", add: +b.dataset.d }); }
  if (k === "pause") { await ctx.act({ op: "phase.pause" }); closePop(); }
});
const TOP = {
  meter(b) {
    const s = b.dataset.s, d = ctx.doc;
    pop.dataset.s = s;
    openPop(b, `<h3>${esc(C.SIDES[s].long)} political meter: ${d.meter[s]}%</h3>
<label class="fld" style="margin-bottom:10px"><span style="font-weight:400" class="meta">Why it changes (goes in the log)</span><input id="why" class="in" maxlength="200" placeholder="Press release, crisis, agreement"></label>
<div class="cols2" style="grid-template-columns:repeat(4,1fr)">${[-5, -1, 1, 5].map((v) => `<button type="button" class="bt" data-p="meter" data-d="${v}">${v > 0 ? "+" : "−"}${Math.abs(v)}</button>`).join("")}</div>
<p class="hint" style="margin-top:10px">Closing a battle changes the meter too.</p>`);
  },
  clock(b) {
    const d = ctx.doc;
    openPop(b, `<h3>${esc(C.phaseName(d))}</h3><p class="hint" style="margin-bottom:10px">The rules give ${C.PHASE[d.ph].min} to ${C.PHASE[d.ph].max} minutes.</p>
<div class="cols2"><button type="button" class="bt" data-p="time" data-d="-300">5 minutes less</button><button type="button" class="bt" data-p="time" data-d="300">5 minutes more</button></div>
${d.waiting ? `<p class="hint" style="margin-top:10px">The clock starts when you press Start Initial Deliberation.</p>` : `<button type="button" class="bt" data-p="pause" style="width:100%;margin-top:8px">${d.paused ? "Restart the clock" : "Pause the clock"}</button>`}`);
  },
  async next(b) {
    const to = b.dataset.to, label = b.textContent;
    if (ctx.doc.ph === "rp") {
      const open = to === "dp" ? ctx.doc.battles.filter((x) => x.open).length : 0, ask = ctx.doc.check.length, are = (n, one) => n + " " + one + (n > 1 ? "s are" : " is");
      const left = [open ? are(open, "battle") + " still open." : "", ask ? are(ask, "decision") + " still waiting on the Map page." : ""].filter(Boolean).join(" ");
      if (left && !confirm(left + " " + label + " anyway?")) return;
    }
    const r = await ctx.act({ op: "phase.next", to });
    if (r.ok) toast(label.replace(/^Start /, "") + " started" + ((to === "dp" && ctx.doc.turn > 1) || to === "day" ? ". Tokens refilled." : to === "rp" && ctx.doc.check.length ? ". " + plural(ctx.doc.check.length, "decision") + " waiting on the Map page." : "."));
  },
  async undo(b) { const x = C.lastUndo(ctx.doc); if (!x) return; const r = await ctx.act({ op: "undo", k: x.k }); if (r.ok) toast("Undid: " + x.x); },
  theme() { flip(); drawTop(); if (ctx.page && ctx.page.theme) ctx.page.theme(ctx); },
  out() { signOut(); }
};

/* ---------- pages ---------- */
function route() {
  if (!ctx.doc) return;
  let name = (location.hash || "#map").slice(1).split("?")[0];
  if (!Object.prototype.hasOwnProperty.call(PAGES, name) || (name === "admin" && !ctx.admin())) name = "map";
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
  if (f.dataset.k === "note") ctx.u.noteFor = ctx.page.noteFor ? ctx.page.noteFor(ctx) : null;
  if (f.dataset.live !== undefined) ctx.redraw();
};
root.addEventListener("input", onField);
root.addEventListener("submit", (e) => e.preventDefault());   /* Enter in a field presses the form's button; the page is never reloaded */
root.addEventListener("change", (e) => { const t = e.target; if (t.type === "checkbox" || t.tagName === "SELECT") onField(e); const f = e.target.closest("[data-change]"); if (f && ctx.page.change) ctx.page.change[f.dataset.change] && ctx.page.change[f.dataset.change](f, ctx); });

(async () => {
  ctx.me = await me();
  if (!ctx.me) { location.replace("/"); return; }
  if (ctx.me.role === "viewer") { location.replace("/viewer.html"); return; }
  root.hidden = false;
  await pull();
  if (!ctx.doc) { $("page").innerHTML = '<p class="empty">Cannot load the game. Reload the page.</p>'; return; }
  setInterval(pull, 2500);
  setInterval(tick, 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pull(); });
  setInterval(() => call("POST", "/api/status", { page: ctx.name }), 60000);
})();
export { ctx };
