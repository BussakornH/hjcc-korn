/* Forces page: raise units for one country. The order on the right adds up the tokens and the 10-unit limit as you go. */
import { esc, cls, fill, toast, sym, num, plural } from "../ui.js";
import { stepper } from "../parts.js";
const C = window.Core;
const MODES = { buy: "With tokens", conscription: "Conscription", ability: "Character ability", setup: "Set-up" };
const MODE_NOTE = {
  buy: "Costs tokens and counts toward the 10 units a side can raise each turn.",
  conscription: "Free, 20 to 40 units at once, once the entire cabinet agrees. Does not count toward the 10.",
  ability: "Free, and does not count toward the 10. Use it when a character ability raises units.",
  setup: "Free. For the starting positions before the game, or to fix a mistake. Goes in the log."
};
function order(ctx) {
  const u = ctx.u, d = ctx.doc, side = u.side || "r", c = C.SIDES[side].countries[u.cab || 0], mode = u.mode || "buy", q = u.q || {};
  const stacks = d.units.filter((x) => x.c === c && x.k === "militia"), from = stacks.find((x) => x.id === u.cvFrom) || stacks[0];
  const count = Object.values(q).reduce((a, b) => a + b, 0), militia = from ? from.n : 0;
  const rd = mode === "buy" ? u.rd || 0 : 0, cv = mode === "buy" ? Math.min(u.cv || 0, militia) : 0;
  const cost = Object.keys(q).reduce((a, k) => a + q[k] * C.KIND[k].cost, 0), total = mode === "buy" ? cost + rd + cv * 2 : 0;
  const tok = d.tok[side], had = d.raised[side], after = tok - total;
  let problem = "";
  if (mode === "buy" && after < 0) problem = "That is " + -after + " tokens more than the " + C.SIDES[side].name + " side has. Take something off.";
  else if (mode === "buy" && had + count > C.UNIT_LIMIT) problem = "Only 10 units can be raised a turn. Take " + (had + count - C.UNIT_LIMIT) + " off, or use conscription or a character ability.";
  else if (mode === "conscription" && count && (count < C.CONSCRIPT_MIN || count > C.CONSCRIPT_MAX)) problem = "Conscription raises 20 to 40 units. This order has " + count + ".";
  return { side, c, mode, q, count, militia, stacks, from, rd, cv, cost, total, tok, had, after, problem, any: count + rd + cv > 0 };
}
function table(ctx, o) {
  const d = ctx.doc, have = (k) => d.units.filter((x) => x.c === o.c && x.k === k).reduce((t, x) => t + x.n, 0);
  return `<table class="tbl"><thead><tr><th scope="col" style="width:34%">Unit</th><th scope="col" style="width:18%">One unit is</th><th scope="col" class="n" style="width:12%">In the field</th><th scope="col" class="n" style="width:12%">Tokens each</th><th scope="col" style="width:14%">Raise</th><th scope="col" class="n" style="width:10%">Tokens</th></tr></thead><tbody>
${Object.keys(C.KIND).map((k) => { const K = C.KIND[k], n = o.q[k] || 0, h = have(k); return `<tr><th scope="row"><div style="display:flex;align-items:center;gap:12px;font-weight:400">${sym(o.side, k, 26)}<span>${esc(K.name)}${K.note ? `<span class="meta" style="display:block">${esc(K.note)}</span>` : ""}</span></div></th><td class="mut">${num(K.per)} ${K.what}</td><td class="n">${h || "–"}</td><td class="n">${o.mode === "buy" ? K.cost : "free"}</td><td>${stepper(n, "frc.less", "frc.more", `data-k="${k}"`, "Raise " + K.name.toLowerCase())}</td><td class="n"><strong>${n && o.mode === "buy" ? n * K.cost : "–"}</strong></td></tr>`; }).join("")}
</tbody></table>`;
}
function panel(ctx, o) {
  const u = ctx.u, slots = Array.from({ length: 10 }, (_, i) => (i < o.had ? "--ed" : o.mode === "buy" && i < o.had + o.count ? (o.had + o.count > 10 ? "--red" : "--act") : "--b3"));
  const label = !o.any ? "Nothing in this order yet" : o.mode === "buy" ? "Spend " + o.total + " tokens" : "Raise " + plural(o.count, "unit");
  return `<div class="hd"><h2>This order</h2><span class="${cls(o.side)}" style="font-weight:700">${esc(o.c)}</span></div><div class="sc">
<div class="pad" style="border-bottom:1px solid var(--ln)"><p class="hint">${esc(MODE_NOTE[o.mode])}</p></div>
${o.mode === "buy" ? `<div class="pad"><div style="display:flex;justify-content:space-between;align-items:baseline"><span>Tokens left after this</span><strong class="num ${o.after < 0 ? "red" : ""}" style="font-size:32px;line-height:1.1">${o.after}</strong></div>
<div class="bar" role="img" aria-label="Tokens: ${120 - o.tok > 0 ? ctx.doc.spent[o.side] + " spent, " : ""}${o.total} in this order, ${o.tok} left before it" style="height:16px;margin:10px 0 6px"><i style="width:${Math.min(100, ctx.doc.spent[o.side] / (ctx.doc.spent[o.side] + o.tok || 1) * 100)}%;background:var(--ed)"></i><i style="left:${Math.min(100, ctx.doc.spent[o.side] / (ctx.doc.spent[o.side] + o.tok || 1) * 100)}%;width:${Math.min(o.total, o.tok) / (ctx.doc.spent[o.side] + o.tok || 1) * 100}%;background:var(--act)"></i></div>
<div class="meta num" style="display:flex;justify-content:space-between"><span>${ctx.doc.spent[o.side]} spent</span><span class="amb">${o.total} this order</span><span>${ctx.doc.inc[o.side]} a turn</span></div>
<div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:24px"><span>Units raised this turn</span><strong class="num ${o.had + o.count > 10 ? "red" : ""}" style="font-size:20px">${o.had + o.count} of 10</strong></div>
<div style="display:grid;grid-template-columns:repeat(10,1fr);gap:3px;margin-top:8px" aria-hidden="true">${slots.map((c) => `<span style="height:12px;background:var(${c})"></span>`).join("")}</div></div>
<h3 class="sub" style="border-top:1px solid var(--ln)">Other ways to spend</h3>
<div class="pad" style="border-bottom:1px solid var(--ln)"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span>Research</span>${stepper(o.rd, "frc.rdless", "frc.rdmore", "", "Tokens on research, in threes")}</div><p class="meta" style="margin-top:6px">${o.rd ? "Adds " + plural(Math.floor(o.rd / 3), "token") + " to every Deliberation after this one." : "Every 3 tokens spent adds 1 token to every later Deliberation."}</p></div>
<div class="pad"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span>Train militia into infantry</span>${stepper(o.cv, "frc.cvless", "frc.cvmore", "", "Militia to train")}</div>
${o.stacks.length > 1 ? `<label class="fld" style="margin:10px 0 0"><span class="meta" style="font-weight:400">Which militia</span><select id="cvFrom" class="in" data-k="cvFrom" data-live>${o.stacks.map((x) => `<option value="${esc(x.id)}"${o.from && x.id === o.from.id ? " selected" : ""}>${x.n} at ${esc(C.where(x.lon, x.lat).replace(/^At /, ""))}</option>`).join("")}</select></label>` : ""}
<p class="meta" style="margin-top:6px">2 tokens each. They become infantry where they stand. ${o.stacks.length ? (o.stacks.length > 1 ? "" : plural(o.militia, "militia unit") + " " + esc(C.where(o.from.lon, o.from.lat).replace(/^At/, "at"))) : "No militia in the field."}</p></div>`
    : `<div class="pad"><div style="display:flex;justify-content:space-between;align-items:baseline"><span>Units in this order</span><strong class="num" style="font-size:32px;line-height:1.1">${o.count}</strong></div>${o.mode === "conscription" ? `<p class="meta" style="margin-top:6px">Needs 20 to 40.</p>` : ""}</div>`}
${o.problem ? `<p role="alert" class="red pad">${esc(o.problem)}</p>` : ""}
<p class="pad hint">New units appear at ${esc(C.COUNTRY[o.c].at)}, ships just off the coast. Move them on the map.</p></div>
<div class="ft" style="flex-direction:column"><button type="button" class="bt ${o.any && !o.problem ? "go" : ""}" aria-disabled="${!o.any || !!o.problem}" data-act="frc.commit">${esc(label)}</button>${u.done ? `<div role="status" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="ok">${esc(u.done)}</span><button type="button" class="bt sm" data-act="frc.undo">Undo</button></div>` : ""}</div>`;
}
export default {
  title: "Forces",
  mount(el) {
    el.innerHTML = `<div style="flex:1;min-height:0;display:flex"><main style="flex:1;min-width:0;display:flex;flex-direction:column"><div class="hd" id="fH" style="min-height:60px;flex-wrap:wrap;padding-top:8px;padding-bottom:8px"></div><div class="sc" id="fT"></div></main><section class="pan r" id="fR" style="width:352px" aria-label="Order"></section></div>`;
  },
  update(ctx) {
    const u = ctx.u, o = order(ctx);
    fill(document.getElementById("fH"), `<h1>Raise units</h1><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div class="seg" role="group" aria-label="Side"><button type="button" aria-pressed="${o.side === "r"}" data-act="frc.side" data-s="r">Communist</button><button type="button" aria-pressed="${o.side === "b"}" data-act="frc.side" data-s="b">United Nations</button></div>
<div class="seg" role="group" aria-label="Country">${C.SIDES[o.side].countries.map((c, i) => `<button type="button" aria-pressed="${(u.cab || 0) === i}" data-act="frc.cab" data-i="${i}">${esc(c)}</button>`).join("")}</div>
<div class="seg" role="group" aria-label="How they are raised">${Object.keys(MODES).map((m) => `<button type="button" aria-pressed="${o.mode === m}" data-act="frc.mode" data-m="${m}">${MODES[m]}</button>`).join("")}</div></div>`);
    fill(document.getElementById("fT"), table(ctx, o));
    fill(document.getElementById("fR"), panel(ctx, o));
  },
  click: {
    "frc.side": (b, ctx) => { Object.assign(ctx.u, { side: b.dataset.s, cab: 0, q: {}, rd: 0, cv: 0, done: "" }); ctx.redraw(); },
    "frc.cab": (b, ctx) => { Object.assign(ctx.u, { cab: +b.dataset.i, q: {}, cv: 0, cvFrom: null, done: "" }); ctx.redraw(); },
    "frc.mode": (b, ctx) => { Object.assign(ctx.u, { mode: b.dataset.m, done: "" }); ctx.redraw(); },
    "frc.less": (b, ctx) => { const q = ctx.u.q = ctx.u.q || {}, k = b.dataset.k; q[k] = Math.max(0, (q[k] || 0) - 1); ctx.u.done = ""; ctx.redraw(); },
    "frc.more": (b, ctx) => { const q = ctx.u.q = ctx.u.q || {}, k = b.dataset.k; q[k] = (q[k] || 0) + 1; ctx.u.done = ""; ctx.redraw(); },
    "frc.rdless": (b, ctx) => { ctx.u.rd = Math.max(0, (ctx.u.rd || 0) - 3); ctx.redraw(); },
    "frc.rdmore": (b, ctx) => { ctx.u.rd = (ctx.u.rd || 0) + 3; ctx.redraw(); },
    "frc.cvless": (b, ctx) => { ctx.u.cv = Math.max(0, (ctx.u.cv || 0) - 1); ctx.redraw(); },
    "frc.cvmore": (b, ctx) => { const o = order(ctx); ctx.u.cv = Math.min(o.militia, (ctx.u.cv || 0) + 1); ctx.redraw(); },
    "frc.undo": async (b, ctx) => { const r = await ctx.act({ op: "undo", k: ctx.u.doneK }); if (r.ok) { ctx.u.done = ""; ctx.redraw(); toast("Order undone"); } },
    "frc.commit": async (b, ctx) => {
      const o = order(ctx); if (!o.any || o.problem) return;
      const a = { op: "raise", c: o.c, mode: o.mode, items: o.q, rd: o.rd, cv: o.cv };
      if (o.cv && o.from) a.from = o.from.id;
      Object.assign(ctx.u, { q: {}, rd: 0, cv: 0 }); ctx.redraw();   /* 3: the order is cleared at once, so a second click has nothing to send */
      const r = await ctx.act(a);
      if (r.ok) { ctx.u.done = ctx.doc.log[0] ? ctx.doc.log[0].x : "Done"; ctx.u.doneK = ctx.doc.undo[0] ? ctx.doc.undo[0].k : null; ctx.redraw(); }
      else { Object.assign(ctx.u, { q: o.q, rd: o.rd, cv: o.cv }); ctx.redraw(); }
    }
  }
};
