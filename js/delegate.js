/* The delegate's page. Pattern: form. Their character on the left, what they can send and their side's booklet in the middle, what became of it on the right.
   The server sends only what this delegate may see, and works out who they are from their account (applyFor and delegateOf in core.js). */
import { call, meForSure, signOut, home } from "./api.js";
import { esc, ic, I, flag, emblem, crest, clock, hhmm, theme, themeLabel, toast, hush, fill, errText, cls, plural } from "./ui.js";
import { stepper, hpBar, oneFull } from "./parts.js";
const C = window.Core, $ = (id) => document.getElementById(id), root = $("app"), flip = theme(root);
const SIDE = { r: "Communist Pact", b: "UN Joint Task Force", n: "Neutral" }, STATE = { new: "Waiting", yes: "Approved", mod: "Approved with changes", no: "Rejected" };
const ARMS = [["land", "Army"], ["sea", "Navy"], ["air", "Air force"]], KIND_OF = { own: "Personal directive", cab: "Cabinet directive", troops: "Troop request" };
const u = { tab: "dir", t: "own", x: "", k: "infantry", n: 1, why: "", rd: 3, bk: "types", err: "" };
let d = null, skew = 0, missed = 0, pulling = false, busy = false;
const left = () => C.remaining(d, Date.now() + skew), focus = (id) => { const f = $(id); if (f) f.focus(); };

/* ---------- what is on the page ---------- */
function top() {
  const s = d.side, me = d.me;
  fill($("top"), `<div class="logo"><img class="on-d" src="/brand/lockup-dark.svg" alt="SENTINEL"><img class="on-l" src="/brand/lockup-light.svg" alt="SENTINEL"></div>
${s ? `<div style="padding:0 18px;gap:12px">${flag(me.s)}<div style="width:216px"><div style="display:flex;justify-content:space-between;align-items:baseline;line-height:1.3"><span>${SIDE[me.s]}</span><strong class="num ${cls(me.s)}" style="font-size:18px"><span class="vh">political meter </span>${s.meter}%</strong></div><div class="bar" style="margin:3px 0 4px;height:6px"><i style="width:${s.meter}%;background:var(--${me.s === "r" ? "red" : "blu"})"></i><u></u></div></div><div style="line-height:1.3"><strong class="num" style="font-size:18px">${s.tok}</strong><div class="meta">tokens left</div></div></div>` : ""}
<div style="flex:1;justify-content:flex-end;gap:16px;padding-right:18px"><div style="text-align:right;line-height:1.3"><strong>${esc(C.phaseName(d))}</strong><div class="meta">Day ${d.day}${d.turn ? ", turn " + d.turn : ""}</div></div><strong class="num" id="clock" style="font-size:30px;line-height:1"></strong></div>
<div style="padding:0 12px;gap:4px"><button type="button" class="bt sq" data-act="theme" aria-label="${themeLabel(root)}" title="${themeLabel(root)}">${ic(I.sun)}</button><a class="bt sq" href="/viewer.html" aria-label="Open the viewer screen" title="Open the viewer screen">${ic('<path d="M2.5 4h15v10h-15zM7 17.5h6M10 14v3.5"/>')}</a><button type="button" class="bt sq" data-act="out" aria-label="Sign out" title="Sign out">${ic(I.out)}</button></div>`);
  tick();
}
function tick() { const c = $("clock"); if (!c || !d) return; const l = left(); c.textContent = clock(l); c.className = "num " + (d.paused || d.waiting ? "mut" : l < 0 ? "amb" : ""); c.title = d.waiting ? "Not started" : d.paused ? "Clock paused" : l < 0 ? "Over time" : "Time left in this phase"; }
function banner() {
  fill($("banner"), (missed > 1 ? `<div class="banner lostc" role="alert">${ic(I.warn)}No connection to the server. What you see may be old, and nothing can be sent. Trying again.</div>` : "") + (d && d.over ? `<div class="banner lostc" role="alert">${ic(I.warn)}The game is over. The ${SIDE[d.over]} wins.</div>` : ""));
}
function profile() {
  const me = d.me, part = (t, x, more) => `<section style="padding:14px 0;border-top:1px solid var(--ln)"><h3 style="font-size:14px;margin-bottom:4px">${t}</h3><p class="wrap ${x ? "" : "mut"}" style="white-space:pre-wrap">${esc(x || "Nothing written down yet. Ask a chair.")}</p>${more || ""}</section>`;
  const state = !me.active ? "" : me.off ? `<p class="amb" style="margin-top:6px">Off through turn ${me.off}</p>` : `<p class="${me.used ? "mut" : "ok"}" style="margin-top:6px">${me.used ? "Used " + { turn: "this turn", day: "today", game: "this game" }[me.each] : "Ready"}. ${C.EVERY[me.each]}.</p>`;
  fill($("me"), `<div class="hd"><h1 class="wrap">${esc(me.name)}</h1></div><div class="sc"><div class="pad" style="padding-top:0"><p style="margin-bottom:14px"><strong class="${cls(me.s)}">${SIDE[me.s]}</strong>${me.by ? `<span class="meta" style="display:block">Played by ${esc(me.by)}</span>` : ""}</p>
${me.off ? `<p class="amb" style="margin-bottom:14px">Your character was assassinated. You play the successor.</p>` : ""}${part("Passive ability", me.passive)}${part("Active ability", me.active, state + (me.active && !me.off && !me.used ? `<p class="hint" style="margin-top:4px">To use it, say so in a personal directive.</p>` : ""))}
<section style="padding:14px 0;border-top:1px solid var(--ln)"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h3 style="font-size:14px">Secret win conditions</h3><button type="button" class="bt sm" data-act="win" aria-expanded="${!!u.win}">${u.win ? "Hide" : "Show"}</button></div><p class="wrap ${u.win && me.win ? "" : "mut"}" style="white-space:pre-wrap;margin-top:6px">${u.win ? esc(me.win || "Nothing written down yet. Ask a chair.") : "Hidden, so nobody reads it over your shoulder."}</p></section></div></div>`);
}
const problem = (id) => (u.err && u.at === id ? `<span id="e_${id}" class="red" role="alert" style="font-weight:400;margin:6px 0 0">${esc(u.err)}</span>` : ""), bad = (id) => (u.err && u.at === id ? ` aria-invalid="true" aria-describedby="e_${id}"` : "");
const seg = (w, now, list, label) => `<div class="fld"><span id="l_${w}">${label}</span><div class="seg" role="group" aria-labelledby="l_${w}">${list.map(([v, t]) => `<button type="button" data-act="pick" data-w="${w}" data-v="${v}" aria-pressed="${now === v}">${t}</button>`).join("")}</div></div>`;
function directive() {
  const cab = u.t === "cab" && d.side;
  return `${d.side ? seg("t", u.t, [["own", "Personal"], ["cab", "Cabinet"]], "Who it is from") : ""}<p class="hint" style="margin:-4px 0 16px">${cab ? "From your whole cabinet, which can read it here. Espionage and conscription have to be cabinet directives." : "From you alone. Only the chairs read it."}</p>
<label class="fld"><span>What it says</span><textarea id="x" class="in" rows="9" data-k="x" maxlength="${C.ORDER_MAX}"${bad("x")}>${esc(u.x)}</textarea>${problem("x")}</label><p class="hint" style="margin:-6px 0 16px">Say who does what, where, and with which units. A detailed plan can earn a bonus.</p>
<button type="submit" class="bt go" data-act="send">Send ${cab ? "cabinet" : "personal"} directive</button>`;
}
function troops() {
  const s = d.side, K = C.KIND, cost = u.n * s.price[u.k], stop = u.n > s.left ? (s.left ? `Your side can still raise ${plural(s.left, "unit")} this turn.` : "Your side has raised all its units for this turn.") : cost > s.tok ? `That costs ${cost} tokens, and your side has ${s.tok}.` : "";
  return `<label class="fld"><span>Type</span><select id="k" class="in" data-k="k">${ARMS.map(([a, t]) => `<optgroup label="${t}">${Object.keys(K).filter((k) => (K[k].dom || "land") === a).map((k) => `<option value="${k}"${u.k === k ? " selected" : ""}>${esc(K[k].name + (short(k) ? " (" + short(k) + ")" : ""))}, ${plural(s.price[k], "token")}</option>`).join("")}</optgroup>`).join("")}</select></label>${K[u.k].note ? `<p class="hint" style="margin:-6px 0 16px">${esc(K[u.k].note)}</p>` : ""}
<div class="fld"><span>How many units</span>${stepper(u.n, "less", "more", 'data-w="n"', "Units")}</div>
<label class="fld"><span>Why (optional)</span><textarea id="why" class="in" rows="3" style="min-height:76px" data-k="why" maxlength="500">${esc(u.why)}</textarea></label>
<p style="margin-bottom:4px"><strong class="num">${plural(cost, "token")}</strong> of the ${s.tok} your side has left</p><p class="${stop ? "amb" : "hint"}" style="margin-bottom:16px" ${stop ? 'role="alert"' : ""}>${stop || "Nothing is spent until a chair approves it."}</p>
<button type="submit" class="bt ${stop ? "" : "go"}" aria-disabled="${!!stop}" data-act="send">Request ${u.n} ${esc(K[u.k].name.toLowerCase())}</button>`;
}
const most = () => Math.min(C.RESEARCH_MAX - d.side.labs, d.side.tok);
function research() {
  const s = d.side, max = most(), more = Math.floor((s.labs + u.rd) / 3) - Math.floor(s.labs / 3), stop = d.over ? "The game is over." : d.waiting || d.ph !== "dp" ? "Research is only open during a Deliberation." : max < 1 ? (s.tok ? "Your side has done all its research for this turn." : "Your side has no tokens left this turn.") : u.rd < 1 ? "Pick how many tokens to spend." : "";
  return `<div class="fld"><span>Tokens to spend</span>${stepper(u.rd, "less", "more", 'data-w="rd"', "Tokens")}</div>
<p style="margin-bottom:4px">Your side gets <strong class="num">${plural(more, "more token")}</strong> in every later Deliberation.</p><p class="hint" style="margin-bottom:16px">Every 3 tokens add 1. ${C.RESEARCH_MAX - s.labs} of ${C.RESEARCH_MAX} left this turn, and your side has ${s.tok} tokens.</p>
<p style="margin-bottom:16px"><strong>This counts at once, without a chair, and spends your whole cabinet’s tokens.</strong></p>
${stop ? `<p class="amb" role="status" style="margin-bottom:12px">${stop}</p>` : ""}<button type="submit" class="bt ${stop ? "" : "go"}" aria-disabled="${!!stop}" data-act="send">Spend ${plural(u.rd, "token")} on research</button>`;
}
/* ---------- the booklet: the numbers of every type, this side's special forces, and its own units with their state, never where they are ---------- */
const STATES = [["low", "Severely degraded", "A quarter of its strength or less. Ask for supplies in a directive."], ["wait", "Awaiting deployment", "Raised, and waiting for a chair to put it on the map."], ["map", "Deployed", "On the map."]];
const short = (k) => C.KIND[k].abbr || "";
function types() {
  const s = d.side, K = C.KIND, row = (k) => `<tr><th scope="row" style="padding-top:8px;padding-bottom:8px"><span style="font-size:14px;color:var(--ink)">${esc(K[k].name)} <span class="mut">${short(k)}</span></span><span class="meta wrap" style="display:block">${esc(oneFull(k) + (K[k].note ? ". " + K[k].note : ""))}</span></th><td class="n">${s.power[k][0]}</td><td class="n">${s.power[k][1]}</td><td class="n">${C.range(k) ? C.range(k).toLocaleString("en-US") : "0"}</td><td class="n">${s.price[k]}</td></tr>`;
  return `<table class="tbl"><thead><tr><th scope="col">Type</th><th scope="col" class="n">Attack</th><th scope="col" class="n">Defence</th><th scope="col" class="n">Km a turn</th><th scope="col" class="n">Tokens</th></tr></thead>${ARMS.map(([a, t]) => `<tbody><tr><th scope="rowgroup" colspan="5" style="font-weight:700;padding-top:16px">${t}</th></tr>${Object.keys(K).filter((k) => K[k].dom === a).map(row).join("")}</tbody>`).join("")}</table>`;
}
function forces() {
  return `<p class="pad hint" style="padding-bottom:0">A side has at most ${C.SF_MAX} special forces on the map, specialized ones included. To specialize one or to use its ability, say so in a directive. Each ability works once.</p><ul>${d.side.sf.map((e) => `<li class="pad" style="border-bottom:1px solid var(--ln);display:flex;gap:16px">${e.logo ? `<span class="sfc">${crest(d.me.s, e, 72)}</span>` : ""}<div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between;gap:12px"><h3 style="font-size:15px">${esc(e.name)} <span class="meta" style="font-weight:400">${esc(e.of)}</span></h3><strong class="num" style="white-space:nowrap">${plural(e.cost, "token")}</strong></div><p class="wrap" style="margin:4px 0 6px">${esc(e.text)}</p><p class="meta wrap">“${esc(e.says)}.” ${esc(e.story)}</p></div></li>`).join("")}</ul>`;
}
function mine() {
  const s = d.side, of = (q) => q.sf && s.sf.find((x) => x.id === q.sf), sf = (q) => { const e = of(q); return e ? `, ${e.name}${q.used ? ", ability used" : ""}` : ""; };
  const row = (q, end) => `<li class="row low">${(of(q) || {}).logo ? emblem(d.me.s, of(q), 28) : ""}<span class="t"><span class="wrap">${esc(q.name)}</span> <span class="meta">${esc(C.KIND[q.k].name + sf(q))}</span></span>${end}</li>`;
  const groups = STATES.map(([k, t, note]) => { const us = s.units.filter((q) => q.st === k); return us.length ? `<section><h3 class="sub ${k === "low" ? "amb" : ""}">${t}, ${us.length}</h3><p class="hint" style="padding:0 16px 6px">${note}</p><ul>${us.map((q) => row(q, `<span style="width:120px;display:grid;grid-template-columns:1fr 40px;gap:8px;align-items:center">${hpBar(d.me.s, q.p)}<span class="meta num" style="text-align:right">${q.p}%</span></span>`)).join("")}</ul></section>` : ""; }).join("");
  return groups + (s.dead.length ? `<section><h3 class="sub">Destroyed, ${s.dead.length}</h3><ul>${s.dead.map((q) => row(q, `<span class="meta num">${q.turn ? "Turn " + q.turn : ""}</span>`)).join("")}</ul></section>` : "") || `<p class="empty">Your side has no units yet. Ask for some under Troops.</p>`;
}
function booklet() {
  return `<div class="sc" tabindex="0" aria-label="Booklet"><div style="max-width:760px"><div class="pad" style="padding-bottom:4px"><div class="seg" role="group" aria-label="Part of the booklet">${[["types", "Unit types"], ["sf", "Special forces"], ["mine", "Your units"]].map(([k, t]) => `<button type="button" data-act="pick" data-w="bk" data-v="${k}" aria-pressed="${u.bk === k}">${t}</button>`).join("")}</div></div>${u.bk === "sf" ? forces() : u.bk === "mine" ? mine() : types()}</div></div>`;
}
function make() {
  if (!d.side) u.tab = "dir"; else { u.n = Math.max(1, u.n); u.rd = Math.max(0, Math.min(u.rd, Math.max(0, most()))); }
  const tabs = [["dir", "Directive"], ["troops", "Troops"], ["research", "Research"], ["book", "Booklet"]];
  fill($("make"), `<div class="hd"><h2>${d.side && u.tab === "book" ? "Military resources booklet" : "Send to the chairs"}</h2>${d.side && u.tab === "book" ? `<span class="meta">Only for the ${SIDE[d.me.s]}</span>` : ""}</div>${d.side ? `<div style="padding:0 16px 14px;border-bottom:1px solid var(--ln)"><div class="seg" style="max-width:728px" role="group" aria-label="What to send, or read">${tabs.map(([k, t]) => `<button type="button" data-act="pick" data-w="tab" data-v="${k}" aria-pressed="${u.tab === k}">${t}</button>`).join("")}</div></div>` : ""}${u.tab === "book" ? booklet() : `<div class="sc"><form class="pad doc" autocomplete="off" style="padding-top:18px">${u.tab === "troops" ? troops() : u.tab === "research" ? research() : directive()}</form></div>`}`);
}
function sent() {
  const one = (o) => { const c = o.st === "no" ? "red" : o.st === "new" ? "mut" : "ok"; return `<li class="pad" style="border-bottom:1px solid var(--ln)"><div style="display:flex;justify-content:space-between;gap:12px"><strong>${KIND_OF[o.t]}</strong><strong class="${c}" style="text-align:right">${STATE[o.st]}</strong></div><div class="meta" style="margin-bottom:6px">Turn ${o.turn}, ${hhmm(o.at)}${o.t === "cab" ? (o.mine ? ", sent by you" : ", from your cabinet") : ""}</div>
<p class="wrap" style="white-space:pre-wrap">${esc(o.mx || o.x)}</p>${o.mx ? `<details style="margin-top:8px"><summary class="mut">Show the original wording</summary><p class="wrap mut" style="white-space:pre-wrap;margin-top:6px">${esc(o.x)}</p></details>` : ""}${o.note ? `<p class="wrap" style="margin-top:8px"><span class="mut">Chair’s note:</span> ${esc(o.note)}</p>` : ""}${o.used ? `<p class="mut" style="margin-top:8px">Carried out. The chairs will tell you how it went.</p>` : ""}</li>`; };
  const n = d.orders.filter((o) => o.st === "new").length;
  fill($("sent"), `<div class="hd"><h2>Sent</h2><span class="mut">${n ? n + " waiting" : ""}</span></div>${d.orders.length ? `<ul class="sc" tabindex="0" aria-label="Sent, newest first">${d.orders.map(one).join("")}</ul>` : `<p class="empty">Nothing yet. What you send shows here, with the chairs’ answer.</p>`}`);
}
function draw() {
  root.hidden = false; banner();
  if (!d.me) { top0(); fill($("me"), ""); $("me").hidden = $("sent").hidden = true; fill($("make"), `<div class="pad" style="max-width:520px;margin:auto;text-align:center"><h1 style="font-size:22px;margin-bottom:8px">No character yet</h1><p class="mut" style="margin-bottom:20px">Your account works, but nobody has given it a character. Ask a chair. This page opens by itself once they have.</p><button type="button" class="bt" data-act="out">Sign out</button></div>`); return; }
  $("me").hidden = $("sent").hidden = false; top(); profile(); make(); sent();
}
const top0 = () => { d.side = null; d.me = { s: "n" }; top(); d.me = null; };

/* ---------- the server ---------- */
function take(j) {
  skew = j.now - Date.now(); if (j.same || (d && j.v < d.v)) return;
  if (d && d.me && j.me) j.orders.forEach((o) => { const was = d.orders.find((q) => q.id === o.id); if (was && was.st === "new" && o.st !== "new") toast(KIND_OF[o.t] + ": " + STATE[o.st].toLowerCase()); });
  d = j; draw();
}
async function pull() {
  if (pulling || busy) return; pulling = true; const r = await call("GET", "/api/delegate" + (d ? "?v=" + d.v : "")); pulling = false;
  if (r.status === 403) { location.replace("/"); return; }
  const was = missed > 1; missed = r.status > 0 && r.status < 500 ? 0 : missed + 1; if (r.status === 200) take(r.json); if (was !== missed > 1) banner();
}
async function send(b) {
  const op = u.tab === "troops" ? { op: "troops.ask", k: u.k, n: u.n, why: u.why } : u.tab === "research" ? { op: "research", n: u.rd } : { op: "order.add", t: d.side ? u.t : "own", x: u.x };
  if (u.tab === "dir" && !u.x.trim()) { u.err = "Write what the directive says."; u.at = "x"; make(); return focus("x"); }
  if (u.tab === "research" && !confirm("Spend " + plural(u.rd, "token") + " of your cabinet’s tokens on research now?")) return;
  if (busy) return; busy = true; b.setAttribute("aria-busy", "true");
  const r = await call("POST", "/api/delegate", op); busy = false; b.removeAttribute("aria-busy");
  if (r.status !== 200) { if (r.status !== 401) toast(errText(r.json.error), true); return pull(); }
  hush(); if (u.tab === "dir") u.x = ""; if (u.tab === "troops") Object.assign(u, { n: 1, why: "" });
  toast(u.tab === "research" ? "Research done. More tokens from the next Deliberation." : "Sent. A chair will answer it."); take(r.json);
}
const ACT = {
  theme() { flip(); if (d.me) top(); else top0(); }, out() { signOut(); }, win() { u.win = !u.win; profile(); }, send,
  pick(b) { u[b.dataset.w] = b.dataset.v; u.err = ""; make(); },
  less(b) { step(b.dataset.w, -1); }, more(b) { step(b.dataset.w, 1); }
};
function step(w, by) { if (w === "n") u.n = Math.max(1, Math.min(Math.max(1, d.side.left), u.n + by)); else u.rd = Math.max(0, Math.min(Math.max(0, most()), u.rd + by * 3)); make(); }
root.addEventListener("click", (e) => { const b = e.target.closest("[data-act]"); if (b && b.getAttribute("aria-disabled") !== "true" && ACT[b.dataset.act]) ACT[b.dataset.act](b); });
root.addEventListener("submit", (e) => e.preventDefault());
root.addEventListener("input", (e) => { const f = e.target.closest("[data-k]"); if (!f) return; u[f.dataset.k] = f.value; if (u.err || f.tagName === "SELECT") { u.err = ""; make(); } });

(async () => {
  const down = () => { root.hidden = false; fill($("make"), '<p class="empty" role="status">Cannot reach the server. Trying again.</p>'); };
  const me = await meForSure(down);
  if (!me) { location.replace("/"); return; }
  if (me.role !== "delegate") { location.replace(home(me.role)); return; }
  for (await pull(); !d; await pull()) { down(); await new Promise((r) => setTimeout(r, 3000)); }
  setInterval(() => { if (!document.hidden) pull(); }, 8000);   /* a whole committee has this open: every request counts toward the hosting plan */
  setInterval(tick, 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pull(); });
  const here = () => call("POST", "/api/status", { page: "delegate" }); here(); setInterval(here, 60000);
})();
