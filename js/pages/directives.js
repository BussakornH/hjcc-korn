/* Directives page. Pattern: split pane. The queue on the left; on the right the one picked, with the ruling and, once approved, the covert action it orders. */
import { esc, ic, I, flag, cls, fill, toast, hhmm } from "../ui.js";
import { stepper, place } from "../parts.js";
const C = window.Core, SIDE = { r: "Pact", b: "UN", n: "Neutral" }, STATE = { new: "Waiting", yes: "Approved", mod: "Approved with changes", no: "Rejected" };
const SHOW = [["new", "Waiting"], ["ok", "Approved"], ["all", "All"]];
export const mark = (s) => (s === "n" ? `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 22 22"><circle cx="11" cy="11" r="8" fill="none" stroke="var(--ed)" stroke-width="3"/></svg>` : flag(s, 20));
const KINDS = { own: "Personal directive", cab: "Cabinet directive", troops: "Troop request" };
/* the delegate who handed it in from their own page */
const sender = (ctx, o) => { const p = o.who && ctx.doc.people.find((x) => x.id === o.who); return p ? p.name : ""; };
const from = (o) => (o.t === "cab" ? SIDE[o.s] + " cabinet" : o.by + ", " + SIDE[o.s]);
const listed = (ctx) => {
  const u = ctx.u, q = (u.q || "").trim().toLowerCase(), f = u.f || "new";
  return ctx.doc.orders.filter((o) => (f === "all" || (f === "new" ? o.st === "new" : o.st === "yes" || o.st === "mod")) && (!q || (from(o) + " " + o.x + " " + (o.mx || "")).toLowerCase().includes(q)));
};
const opened = (ctx) => (ctx.u.add ? null : ctx.doc.orders.find((o) => o.id === ctx.u.open) || null);

function left(ctx) {
  const u = ctx.u, d = ctx.doc, L = listed(ctx), f = u.f || "new", n = d.orders.filter((o) => o.st === "new").length, seg = SHOW.map(([k, t]) => `<button type="button" data-act="dir.f" data-f="${k}" aria-pressed="${f === k}">${t}${k === "new" && n ? " " + n : ""}</button>`).join("");
  const none = !d.orders.length ? `<div class="pad"><h2 style="font-size:14px">No directives yet</h2><p class="mut" style="margin:4px 0 12px">Every directive a delegate or cabinet hands in is ruled on here.</p><button type="button" class="bt sm" data-act="dir.new">Add directive</button></div>`
    : u.q ? `<div class="pad"><p class="mut" style="margin-bottom:12px">No directive matches that search.</p><button type="button" class="bt sm" data-act="dir.clear">Clear search</button></div>`
    : `<div class="pad"><p class="mut">${f === "new" ? "Nothing waiting. Every directive has a ruling." : "None approved yet."}</p></div>`;
  return `<div class="hd"><h1>Directives</h1><button type="button" class="bt sm" data-act="dir.new">${ic(I.plus, 14)}Add</button></div>
<div style="display:grid;gap:10px;padding:10px 16px;border-bottom:1px solid var(--ln)"><div class="seg" role="group" aria-label="Show">${seg}</div><label style="display:flex;align-items:center;gap:10px"><span>Search</span><input id="oq" class="in" type="search" style="min-height:36px" data-k="q" data-live autocomplete="off" value="${esc(u.q || "")}"></label></div>
<div class="sc" id="oList">${L.map((o) => `<button type="button" class="row ord${o.st === "new" ? " new" : ""}" data-act="dir.open" data-id="${o.id}" aria-pressed="${!u.add && u.open === o.id}">${mark(o.s)}<span class="t"><strong class="cutt">${esc(from(o))}</strong><span class="meta cutt">${o.t === "troops" ? "<strong>Troops:</strong> " : ""}${esc(o.mx || o.x)}</span></span><span class="meta" style="text-align:right">Turn ${o.turn}<br>${o.used ? "Carried out" : o.st === "mod" ? "Changed" : STATE[o.st]}</span></button>`).join("") || none}</div>`;
}

/* ---------- a new one ---------- */
function adding(ctx) {
  const u = ctx.u, t = u.nt || "own", s = t === "cab" && u.ns === "n" ? "r" : u.ns || "r", seg = (k, now, list, label) => `<div class="fld"><span id="l_${k}">${label}</span><div class="seg" role="group" aria-labelledby="l_${k}">${list.map(([v, x]) => `<button type="button" data-act="dir.pick" data-w="${k}" data-v="${v}" aria-pressed="${now === v}">${x}</button>`).join("")}</div></div>`;
  const bad = (k) => (u.err && u.errAt === k ? ` aria-invalid="true" aria-describedby="e_${k}"` : ""), note = (k) => (bad(k) ? `<span id="e_${k}" class="red" role="alert" style="font-weight:400;margin:6px 0 0">${esc(u.err)}</span>` : "");
  return `<div class="hd"><h2>Add directive</h2></div><div class="sc"><form class="pad doc" autocomplete="off">
${seg("nt", t, [["own", "Personal"], ["cab", "Cabinet"]], "Kind")}${seg("ns", s, t === "cab" ? [["r", "Pact"], ["b", "UN"]] : [["r", "Pact"], ["b", "UN"], ["n", "Neutral"]], "Faction")}
${t === "own" ? `<label class="fld"><span>Delegate</span><input id="nby" class="in" data-k="nby" maxlength="80" list="oWho"${bad("nby")} value="${esc(u.nby || "")}">${note("nby")}</label><datalist id="oWho">${[...new Set(ctx.doc.people.filter((p) => p.s === s).map((p) => p.name))].map((n) => `<option value="${esc(n)}">`).join("")}</datalist>` : ""}
<label class="fld"><span>What it says</span><textarea id="nx" class="in" rows="6" data-k="nx"${bad("nx")} maxlength="${C.ORDER_MAX}">${esc(u.nx || "")}</textarea>${note("nx")}</label>
<p class="hint" style="margin-bottom:12px">${t === "cab" ? "From the whole faction. Espionage has to use this one." : "From one delegate. There is no limit on how many."}</p>
<div style="display:flex;gap:8px"><button type="submit" class="bt go" data-act="dir.add">Add directive</button><button type="button" class="bt" data-act="dir.stop">Cancel</button></div></form></div>`;
}

/* ---------- one directive ---------- */
const COVERT = { spy: [["near", "Troops near a place"], ["tokens", "Tokens and research"], ["order", "One of their directives"]], sab: [["units", "Units: half their strength"], ["supply", "Supply: closed next turn"], ["tokens", "Tokens: 20 fewer next turn"]] };
/* the chance of a roll of the d20 that is not 1 and reaches the number needed */
const odds = (need, plus, low) => Math.max(0, 21 - Math.max(2, need - plus + low)) * 5;
const field = (label, k, list, now) => `<label class="fld"><span>${label}</span><select id="${k}" class="in" data-k="${k}" data-live>${list.map(([v, t]) => `<option value="${esc(v)}"${v === now ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
/* everything the covert form holds, and what still stops it */
function plan(ctx, o) {
  const d = ctx.doc, u = ctx.u, s = o.s, foe = C.other(s), k = o.t === "own" && (u.ck || "spy") === "spy" ? "sab" : u.ck || "spy", A = C.ACTS[k], pick = (key, list) => (list.some(([v]) => v === u[key]) ? u[key] : list[0] ? list[0][0] : "");
  const p = { k, A, foe, plus: u.cp || 0, low: o.t === "own" && d.meter[s] < C.LOW ? C.LOW_DICE : 0, op: { op: "covert", do: k, id: o.id, plus: u.cp || 0 }, html: "", stop: "" };
  if (k !== "kill") { p.goal = pick("cg_" + k, COVERT[k]); p.op.goal = p.goal; p.html = field("Goal", "cg_" + k, COVERT[k], p.goal); }
  const target = (key, label, list, name, none) => { p.op[name] = pick(key, list); if (list.length) p.html += field(label, key, list, p.op[name]); else { p.html += `<p class="mut" style="margin-bottom:14px">${none}</p>`; p.stop = "There is no target yet."; } };
  if (p.goal === "near") target("cc", "Place, 40 km around it", C.CITIES.map((c) => [c[0], c[0]]), "city", "");
  if (p.goal === "order") target("co", "Directive", d.orders.filter((x) => x.s === foe && x.turn === d.turn).map((x) => [x.id, from(x) + ": " + (x.mx || x.x).slice(0, 70)]), "order", `The ${SIDE[foe]} has not handed in a directive this turn.`);
  if (p.goal === "supply") target("cs", foe === "r" ? "Supply route" : "Port", C.supplyOf(d, foe).map((n) => [n, n]), "city", `The ${SIDE[foe]} holds no port.`);
  if (k === "kill") target("cw", "Target", d.people.filter((x) => x.s !== s).map((x) => [x.id, x.name + ", " + SIDE[x.s]]), "who", `Nobody to target. Add the character on the <a href="#characters" style="text-decoration:underline">Characters</a> page first.`);
  if (p.goal === "units") {
    const all = d.units.filter((x) => x.s === foe && x.lon != null && !C.safe(x)), ids = (u.cu || []).filter((i) => all.some((x) => x.id === i)), on = all.filter((x) => ids.includes(x.id)), close = all.filter((x) => ids.includes(x.id) || on.every((v) => C.km([v.lon, v.lat], [x.lon, x.lat]) <= C.NEAR_KM));
    p.op.units = ids; if (!ids.length) p.stop = all.length ? "Tick 1 to 3 units first." : "There is no target yet."; if (ids.length > C.ACTS.sab.units) p.stop = "Untick units: 3 at most.";
    p.html += all.length ? `<div class="fld"><span id="cuL">Units, up to ${C.ACTS.sab.units} within ${C.NEAR_KM} km of each other</span><div class="pickl" role="group" aria-labelledby="cuL">${close.map((x) => `<button type="button" class="row low" role="checkbox" aria-checked="${ids.includes(x.id)}" data-rep data-act="dir.unit" data-id="${esc(x.id)}"><span class="box">${ids.includes(x.id) ? ic(I.yes, 14, 2.5) : ""}</span><span class="t cutt">${esc(x.name)}</span><span class="meta">${esc(place(d, x))}</span></button>`).join("")}</div></div>` : `<p class="mut" style="margin-bottom:14px">The ${SIDE[foe]} has no units on the map.</p>`;
  }
  const used = k === "kill" ? d.acts[s].kill === d.day : d.acts[s][k] >= A.each;
  if (used) p.stop = `The ${SIDE[s]} already used ${A.name.toLowerCase()} ${k === "kill" ? "today" : (A.each > 1 ? A.each + " times " : "") + "this Deliberation"}.`; else if (d.tok[s] < A.cost) p.stop = `The ${SIDE[s]} has ${d.tok[s]} tokens and needs ${A.cost}.`;
  p.sure = d.sure[s][k] || 0; if (p.sure && u.cz) p.op.sure = true;
  p.odds = p.op.sure ? 100 : odds(A.need, p.plus, p.low); return p;
}
function covert(ctx, o) {
  if (o.s === "n") return "";
  const p = plan(ctx, o), A = p.A, loss = `the ${SIDE[o.s]} loses ${A.bad}% on the political meter`;
  return `<section class="pad doc" style="border-top:1px solid var(--ln)" aria-label="Carry out a covert action"><h3 style="font-size:16px;margin-bottom:4px">Carry it out as a covert action</h3><p class="hint" style="margin-bottom:14px">Only if the directive orders one. Tokens are spent whether it works or not.</p>
<div class="seg" role="group" aria-label="Action" style="margin-bottom:14px">${["spy", "sab", "kill"].filter((k) => k !== "spy" || o.t === "cab").map((k) => `<button type="button" data-act="dir.pick" data-w="ck" data-v="${k}" aria-pressed="${p.k === k}">${C.ACTS[k].name}, ${C.ACTS[k].cost} tokens</button>`).join("")}</div>${o.t === "own" ? `<p class="hint" style="margin:-6px 0 14px">Espionage needs a cabinet directive.</p>` : ""}
${p.html}${p.sure ? `<label style="display:flex;gap:10px;align-items:center;margin-bottom:14px"><input type="checkbox" id="cz" data-k="cz" data-live style="width:18px;height:18px;margin:0;accent-color:var(--ink)"${p.op.sure ? " checked" : ""}><span>Use the certain success from special forces, ${p.sure} left</span></label>` : ""}${p.op.sure ? `<p style="margin-bottom:14px"><strong>It works without a roll.</strong>${p.k === "kill" ? ` The character’s abilities are off for ${A.turns} turns and their side loses ${A.foe}%.` : ""}</p>` : `<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px"><strong>Bonus for a detailed plan</strong>${stepper("+" + p.plus, "dir.less", "dir.more", "", "Bonus")}</div>
<p style="margin-bottom:4px">Works on ${Math.max(2, A.need - p.plus + p.low)} or more on a 20-sided die: <strong class="num">${p.odds}%</strong>${p.low ? ` <span class="amb">(${p.low} lower: political meter under ${C.LOW}%)</span>` : ""}</p>
<p class="hint" style="margin-bottom:14px">${p.k === "kill" ? `If it fails, ${loss}. If it works, the character’s abilities are off for ${A.turns} turns and their side loses ${A.foe}%.` : `On a 1 it is found out, and ${loss}.`}</p>`}
<div style="display:flex;align-items:center;gap:12px"><button type="button" class="bt ${p.stop ? "" : "go"}" data-act="dir.roll" aria-disabled="${!!p.stop}">${p.op.sure ? "Carry out the" : "Roll for"} ${A.name.toLowerCase()}, ${A.cost} tokens</button>${p.stop ? `<span class="meta">${p.stop}</span>` : ""}</div></section>`;
}
/* what stands in the way of a request for troops, checked again when it is approved */
function short(ctx, o) {
  const d = ctx.doc, cost = o.n * C.price(d, o.k), left = C.limitOf(d, o.s) - d.raised[o.s];
  return cost > d.tok[o.s] ? `The ${SIDE[o.s]} has ${d.tok[o.s]} tokens and needs ${cost}.` : o.n > left ? `The ${SIDE[o.s]} can only raise ${Math.max(0, left)} more this turn.` : "";
}
const asked = (ctx, o) => { const d = ctx.doc, why = short(ctx, o); return `<p style="margin-bottom:${why ? 4 : 16}px"><strong class="num">${o.n * C.price(d, o.k)} tokens</strong> of the ${d.tok[o.s]} the ${SIDE[o.s]} has left. They wait on the Map page to be placed.</p>${why ? `<p class="amb" style="margin-bottom:16px">${why}</p>` : ""}`; };
function detail(ctx, o) {
  const u = ctx.u, d = ctx.doc, key = "x_" + o.id, text = u[key] == null ? o.x : u[key], changed = text.trim() !== o.x && !!text.trim(), nk = "n_" + o.id;
  const head = `<div class="hd"><h2 class="wrap">${KINDS[o.t]}</h2><button type="button" class="bt sm warnb" data-act="dir.remove" data-id="${o.id}">Delete ${o.t === "troops" ? "request" : "directive"}</button></div>`;
  const who = `<div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">${mark(o.s)}<div><strong class="${cls(o.s)}">${esc(from(o))}</strong><div class="meta">Day ${o.day}, turn ${o.turn}, ${hhmm(o.at)}${o.t === "cab" && sender(ctx, o) ? ", sent by " + esc(sender(ctx, o)) : ""}</div></div></div>`;
  if (o.st === "new" && (o.t === "troops" || ctx.look())) return head + `<div class="sc"><form class="pad doc" autocomplete="off">${who}<p class="wrap" style="white-space:pre-wrap;margin-bottom:14px">${esc(o.x)}</p>${o.t === "troops" ? asked(ctx, o) : ""}
<label class="fld"><span>Note to the delegate (optional)</span><input id="${nk}" class="in" data-k="${nk}" maxlength="500" value="${esc(u[nk] || "")}"></label>
${ctx.look() ? `<p class="mut">Waiting for a chair.</p>` : ""}<div style="display:flex;gap:8px"><button type="button" class="bt ${o.t === "troops" && short(ctx, o) ? "" : "go"}" aria-disabled="${!!(o.t === "troops" && short(ctx, o))}" data-act="dir.rule" data-st="yes">Approve and raise</button><button type="button" class="bt" data-act="dir.rule" data-st="no">Reject</button></div></form></div>`;
  if (o.st === "new") return head + `<div class="sc"><form class="pad doc" autocomplete="off">${who}
<label class="fld"><span>What it says</span><textarea id="${key}" class="in" rows="6" data-k="${key}" data-live maxlength="${C.ORDER_MAX}">${esc(text)}</textarea></label><p class="hint" style="margin:-8px 0 14px">${changed ? `Changed from the original. <button type="button" class="lnk" data-act="dir.orig" data-id="${o.id}">Restore the original</button>` : "Change the wording to approve it with changes."}</p>
<label class="fld"><span>Note to the delegate (optional)</span><input id="${nk}" class="in" data-k="${nk}" maxlength="500" value="${esc(u[nk] || "")}"></label>
<div style="display:flex;gap:8px"><button type="button" class="bt go" data-act="dir.rule" data-st="${changed ? "mod" : "yes"}">${changed ? "Approve with changes" : "Approve"}</button><button type="button" class="bt" data-act="dir.rule" data-st="no">Reject</button></div></form></div>`;
  return head + `<div class="sc"><div class="pad doc">${who}<p style="margin-bottom:14px"><strong class="${o.st === "no" ? "red" : "ok"}">${STATE[o.st]}</strong>${o.note ? `<span class="wrap mut" style="display:block">${esc(o.note)}</span>` : ""}</p>
<p class="wrap" style="white-space:pre-wrap">${esc(o.mx || o.x)}</p>${o.mx ? `<details style="margin-top:12px"><summary class="mut">Show the original wording</summary><p class="wrap mut" style="white-space:pre-wrap;margin-top:6px">${esc(o.x)}</p></details>` : ""}
${o.used ? `<div class="res ${o.won ? "won" : ""}" role="status"><strong>${o.won ? "It worked" : "It failed"}</strong><p class="wrap">${esc(o.out)}</p></div>` : o.done ? `<p class="mut" style="margin-top:14px">The troops are raised. Place them on the <a href="#map" style="text-decoration:underline">Map</a> page.</p>` : `<button type="button" class="bt sm" style="margin-top:16px" data-act="dir.rule" data-st="new">Change the ruling</button>`}</div>${!o.used && o.st !== "no" && o.t !== "troops" && !ctx.look() ? covert(ctx, o) : ""}</div>`;
}
const rightSide = (ctx) => {
  if (ctx.u.add) return adding(ctx);
  const o = opened(ctx); if (o) return detail(ctx, o);
  return `<div class="hd"><h2>No directive picked</h2></div><p class="empty">${ctx.doc.orders.length ? "Pick one on the left to read it and rule on it." : "Add the first directive to rule on it."}</p>`;
};
/* open one, and put the focus on what comes next */
function show(ctx, id) { Object.assign(ctx.u, { open: id, add: false, err: "", cu: [], cp: 0, cz: false }); ctx.redraw(); }
const focus = (id) => { const f = document.getElementById(id); if (f) f.focus(); };

export default {
  title: "Directives",
  mount(el, ctx) {
    el.innerHTML = `<div style="flex:1;min-height:0;display:flex"><section class="pan l" id="oL" style="width:380px" aria-label="Directives"></section><main id="oR" class="pan" style="flex:1;min-width:0"></main></div>`;
    el.firstElementChild.addEventListener("input", () => { if (ctx.u.err) { ctx.u.err = ""; ctx.redraw(); } });   /* what was wrong is gone with the first key */
    el.querySelector("#oL").addEventListener("keydown", (e) => {
      const r = e.target.closest(".ord"), to = { ArrowDown: "nextElementSibling", ArrowUp: "previousElementSibling" }[e.key]; if (!r || !to || !r[to]) return;
      e.preventDefault(); const id = r[to].dataset.id; show(ctx, id); const b = document.querySelector(`.ord[data-id="${id}"]`); if (b) b.focus();
    });
  },
  update(ctx) {
    const u = ctx.u; if (!u.add && !opened(ctx)) { const f = listed(ctx)[0]; u.open = f ? f.id : null; }
    fill(document.getElementById("oL"), left(ctx)); fill(document.getElementById("oR"), rightSide(ctx));
  },
  click: {
    "dir.f": (b, ctx) => { Object.assign(ctx.u, { f: b.dataset.f, open: null, add: false }); ctx.redraw(); },
    "dir.clear": (b, ctx) => { ctx.u.q = ""; ctx.redraw(); focus("oq"); },
    "dir.open": (b, ctx) => show(ctx, b.dataset.id),
    "dir.new": (b, ctx) => { Object.assign(ctx.u, { add: true, err: "" }); ctx.redraw(); focus((ctx.u.nt || "own") === "own" ? "nby" : "nx"); },
    "dir.stop": (b, ctx) => { Object.assign(ctx.u, { add: false, err: "" }); ctx.redraw(); },
    "dir.pick": (b, ctx) => { ctx.u[b.dataset.w] = b.dataset.v; ctx.u.err = ""; ctx.redraw(); },
    "dir.add": async (b, ctx) => {
      const u = ctx.u, t = u.nt || "own", s = t === "cab" && u.ns === "n" ? "r" : u.ns || "r", by = (u.nby || "").trim(), x = (u.nx || "").trim();
      if (t === "own" && !by) { u.err = "Say which delegate it is from."; u.errAt = "nby"; ctx.redraw(); return focus("nby"); }
      if (!x) { u.err = "Write what the directive says."; u.errAt = "nx"; ctx.redraw(); return focus("nx"); }
      const r = await ctx.act({ op: "order.add", s, t, by, x }); if (!r.ok) return;
      Object.assign(u, { nx: "", nby: "", f: u.f === "ok" ? "new" : u.f }); show(ctx, r.made); toast("Directive added");
    },
    "dir.orig": (b, ctx) => { const key = "x_" + b.dataset.id; delete ctx.u[key]; ctx.redraw(); focus(key); },
    "dir.rule": async (b, ctx) => {
      const o = opened(ctx); if (!o) return; const st = b.dataset.st, u = ctx.u, a = { op: "order.rule", id: o.id, st, note: st === "new" ? "" : u["n_" + o.id] || "" }; if (st === "mod") a.x = u["x_" + o.id];
      const next = st === "no" ? listed(ctx).filter((x) => x.st === "new" && x.id !== o.id)[0] : null;
      const r = await ctx.act(a); if (!r.ok) return;
      if (st !== "new") { delete u["x_" + o.id]; delete u["n_" + o.id]; toast(st === "yes" && o.t === "troops" ? "Approved. The troops wait on the Map page." : STATE[st]); if (next) return show(ctx, next.id); }
      ctx.redraw();
    },
    "dir.remove": async (b, ctx) => { const o = opened(ctx); if (!o || !confirm("Delete the " + (o.t === "cab" ? "cabinet directive from the " + SIDE[o.s] : (o.t === "troops" ? "troop request" : "directive") + " from " + o.by) + "? Undo is in the top bar.")) return; const r = await ctx.act({ op: "order.remove", id: b.dataset.id }); if (r.ok) toast(KINDS[o.t] + " deleted"); },
    "dir.less": (b, ctx) => { ctx.u.cp = Math.max(0, (ctx.u.cp || 0) - 1); ctx.redraw(); },
    "dir.more": (b, ctx) => { ctx.u.cp = Math.min(3, (ctx.u.cp || 0) + 1); ctx.redraw(); },
    "dir.unit": (b, ctx) => { const L = ctx.u.cu || [], id = b.dataset.id; if (!L.includes(id) && L.length >= C.ACTS.sab.units) { toast("Sabotage hits 3 units at most. Untick one first.", true); return; } ctx.u.cu = L.includes(id) ? L.filter((i) => i !== id) : L.concat(id); ctx.redraw(); },
    "dir.roll": async (b, ctx) => {
      const o = opened(ctx); if (!o) return; const p = plan(ctx, o); if (p.stop) return;
      const r = await ctx.act(p.op); if (r.ok) { ctx.redraw(); const x = ctx.doc.orders.find((q) => q.id === o.id); toast(x.won ? p.A.name + " worked" : p.A.name + " failed", !x.won); }
    }
  }
};
