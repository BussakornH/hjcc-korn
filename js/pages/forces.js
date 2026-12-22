/* Forces page: add units by name and type for one side, and keep the list of them. Pattern: list / index, with the add form above the list. */
import { esc, cls, fill, toast, sym, num, plural } from "../ui.js";
import { stepper, strength, spot, cutNote } from "../parts.js";
const C = window.Core;
const MODES = { buy: "With tokens", conscription: "Conscription", ability: "Character ability", setup: "Set-up" };
const MODE_NOTE = {
  buy: "Costs tokens and counts toward the 10 units a side can raise each turn.",
  conscription: "Free, 20 to 40 units at once, once the entire cabinet agrees. Does not count toward the 10. List each type, then raise them together.",
  ability: "Free, and does not count toward the 10. Use it when a character ability raises units.",
  setup: "Free. For the starting positions before the game, or to fix a mistake. Goes in the log."
};

/* what the add form would send, and why it cannot be sent yet */
function form(ctx) {
  const u = ctx.u, d = ctx.doc, side = u.side || "r", mode = u.mode || "buy", k = u.kind || "infantry";
  const typed = u.count == null ? "1" : String(u.count).trim(), count = /^\d{1,3}$/.test(typed) ? Number(typed) : 0;
  const cost = mode === "buy" ? count * C.KIND[k].cost : 0;
  let problem = "";
  const draft = ((u.draft || {})[side] || []), drafted = draft.reduce((t, l) => t + l.count, 0), bad = !(count >= 1 && count <= 100);
  if (bad) problem = "Type a number from 1 to 100 in How many.";
  else if (mode === "buy" && cost > d.tok[side]) problem = "That is " + (cost - d.tok[side]) + " tokens more than this side has. Add fewer, or pick a cheaper type.";
  else if (mode === "buy" && d.raised[side] + count > C.UNIT_LIMIT) problem = "Only 10 units can be raised a turn, and " + d.raised[side] + " are already raised. Add fewer, or use conscription or a character ability.";
  else if (mode === "conscription" && drafted + count > C.CONSCRIPT_MAX) problem = "That takes the draft past 40 units. Add fewer, or take a line out.";
  const label = mode === "conscription" ? "Add to the draft" : (count > 1 ? "Add " + count + " units" : "Add unit") + (cost && !problem ? " for " + cost + " tokens" : "");
  /* a half-typed number is not called wrong until the field has been left, or the button pressed */
  return { side, mode, k, typed, count, cost, problem, show: !!problem && (!bad || !!u.touched), label, draft, drafted };
}
/* the conscription being put together: one line per type, raised as one once it holds 20 to 40 */
function draftBox(f) {
  if (!f.draft.length) return "";
  const short = C.CONSCRIPT_MIN - f.drafted;
  return `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px">${f.draft.map((l, i) => `<button type="button" class="bt sm" data-act="frc.undraft" data-i="${i}" aria-label="Take out ${l.count} ${esc(C.KIND[l.k].name.toLowerCase())}${l.name ? ", " + esc(l.name) : ""}">${l.count} ${esc(C.KIND[l.k].name.toLowerCase())}${l.name ? ", " + esc(l.name) : ""} ×</button>`).join("")}
<button type="button" class="bt ${short > 0 ? "" : "go"}" data-act="frc.conscript">Raise ${plural(f.drafted, "unit")}</button>${short > 0 ? `<span class="meta">${short} more needed</span>` : ""}</div>`;
}
function addBar(ctx, f) {
  const fld = (label, html, style) => `<label class="fld" style="margin:0;${style}"><span>${label}</span>${html}</label>`;
  return `<form id="addForm" autocomplete="off" style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end">
${fld("Name", `<input id="uName" class="in" data-k="name" data-live maxlength="${C.NAME_MAX}" value="${esc(ctx.u.name || "")}" placeholder="e.g. 1st Guards">`, "flex:1 1 180px")}
${fld("Type", `<select id="uKind" class="in" data-k="kind" data-live>${Object.keys(C.KIND).map((k) => `<option value="${k}"${k === f.k ? " selected" : ""}>${esc(C.KIND[k].name)}${f.mode === "buy" ? ", " + C.KIND[k].cost + " tokens" : ""}</option>`).join("")}</select>`, "width:210px")}
${fld("How many", `<input id="uCount" class="in num" data-k="count" data-live inputmode="numeric" maxlength="3" value="${esc(ctx.u.count == null ? "1" : ctx.u.count)}">`, "width:90px")}
<button type="submit" class="bt ${f.problem ? "" : "go"}" style="min-height:40px" data-act="frc.commit">${esc(f.label)}</button></form>${f.mode === "conscription" ? draftBox(f) : ""}
${f.show ? `<p role="alert" class="red" style="margin-top:8px">${esc(f.problem)}</p>` : `<p class="meta" style="margin-top:8px">${esc(C.KIND[f.k].name)}: one unit is ${num(C.KIND[f.k].per)} ${C.KIND[f.k].what}. ${esc(C.KIND[f.k].note || "")} Leave the name blank and it is numbered for you. New units wait on the Map page, on the right, to be dragged onto the map.</p>`}`;
}
function row(ctx, x) {
  const u = ctx.u, d = ctx.doc, editing = u.ren === x.id;
  return `<tr><th scope="row"><div style="display:flex;align-items:center;gap:12px;font-weight:400">${sym(x.s, x.k, 26)}${editing ? `<label class="vh" for="rn">New name for ${esc(x.name)}</label><input id="rn" class="in" style="min-height:36px" data-k="rn" form="renForm" maxlength="${C.NAME_MAX}" value="${esc(u.rn == null ? x.name : u.rn)}">` : `<strong class="wrap">${esc(x.name)}</strong>`}</div></th><td>${esc(C.KIND[x.k].name)}</td><td class="mut">${esc(strength(x))}</td><td class="${x.lon == null ? "amb" : "mut"}">${esc(spot(x))}${cutNote(x)}</td><td><div style="display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap;padding:6px 0">${editing
    ? `<button type="submit" form="renForm" class="bt sm go" data-act="frc.rensave" data-id="${esc(x.id)}">Save name</button><button type="button" class="bt sm" data-act="frc.rencancel">Cancel</button>`
    : `${x.k === "militia" ? `<button type="button" class="bt sm" data-act="frc.train" data-id="${esc(x.id)}" aria-label="Train ${esc(x.name)} into infantry" title="Train into infantry for ${C.TRAIN_COST} tokens">Train</button>` : ""}<button type="button" class="bt sm" data-act="frc.show" data-id="${esc(x.id)}" aria-label="${x.lon == null ? "Place" : "Show"} ${esc(x.name)} on the map">${x.lon == null ? "Place" : "Show"}</button><button type="button" class="bt sm" data-act="frc.ren" data-id="${esc(x.id)}" aria-label="Rename ${esc(x.name)}">Rename</button>${d.battles.some((b) => b.open && b.u.some((q) => q.id === x.id)) ? `<span class="meta">In a battle</span>` : `<button type="button" class="bt sm" data-act="frc.remove" data-id="${esc(x.id)}" aria-label="Remove ${esc(x.name)}">Remove</button>`}`}</div></td></tr>`;
}
function list(ctx, f) {
  const all = ctx.doc.units.filter((x) => x.s === f.side).reverse(), q = (ctx.u.q || "").trim().toLowerCase();
  const mine = q ? all.filter((x) => (x.name + " " + C.KIND[x.k].name).toLowerCase().includes(q)) : all;
  if (!all.length) return `<p class="empty">No ${esc(C.SIDES[f.side].name)} units yet. Name the first one above and choose its type.</p>`;
  if (!mine.length) return `<div class="pad"><p class="mut" style="margin-bottom:10px">No unit matches that search.</p><button type="button" class="bt sm" data-act="frc.clearq">Clear search</button></div>`;
  return `<table class="tbl"><thead><tr><th scope="col" style="width:27%">Name</th><th scope="col" style="width:15%">Type</th><th scope="col" style="width:13%">Strength</th><th scope="col" style="width:17%">Where</th><th scope="col" style="width:28%"><span class="vh">Actions</span></th></tr></thead><tbody>${mine.map((x) => row(ctx, x)).join("")}</tbody></table>`;
}
function search(ctx, f) {
  const all = ctx.doc.units.filter((x) => x.s === f.side).length;
  return `<label for="uFind" style="font-weight:700">Search</label><input id="uFind" class="in" type="search" data-k="q" data-live autocomplete="off" value="${esc(ctx.u.q || "")}" placeholder="Name or type" style="width:260px;min-height:36px"><span class="meta" style="margin-left:auto">${plural(all, "unit")}, newest first</span>`;
}
function panel(ctx, f) {
  const u = ctx.u, d = ctx.doc, s = f.side, spent = d.spent[s], tok = d.tok[s], rd = u.rd || 0;
  const have = d.units.filter((x) => x.s === s).length;
  return `<div class="hd"><h2>This side</h2><span class="${cls(s)}" style="font-weight:700">${esc(C.SIDES[s].name)}</span></div><div class="sc">
<div class="pad" style="border-bottom:1px solid var(--ln)"><p class="hint">${esc(MODE_NOTE[f.mode])}</p></div>
<div class="pad"><div style="display:flex;justify-content:space-between;align-items:baseline"><span>Tokens left</span><strong class="num" style="font-size:32px;line-height:1.1">${tok}</strong></div>
<div class="bar" role="img" aria-label="${spent} tokens spent, ${tok} left" style="height:16px;margin:10px 0 6px"><i style="width:${Math.min(100, spent / (spent + tok || 1) * 100)}%;background:var(--ed)"></i></div>
<div class="meta num" style="display:flex;justify-content:space-between"><span>${spent} spent</span><span>${d.inc[s]} a turn</span></div>
<div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:20px"><span>Units raised this turn</span><strong class="num" style="font-size:20px">${d.raised[s]} of 10</strong></div>
<div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:8px"><span>Units in the field</span><strong class="num" style="font-size:20px">${have}</strong></div></div>
<h3 class="sub" style="border-top:1px solid var(--ln)">Research</h3>
<div class="pad"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span>Tokens to spend</span>${stepper(rd, "frc.rdless", "frc.rdmore", "", "Tokens on research, in threes")}</div>
<p class="meta" style="margin:6px 0 10px">${rd ? "Adds " + plural(Math.floor(rd / 3), "token") + " to every later Deliberation." : "Every 3 tokens spent adds 1 token to every later Deliberation."}</p>
<button type="button" class="bt" style="width:100%" data-act="frc.research">${rd ? "Spend " + rd + " on research" : "Set an amount first"}</button></div></div>
${u.done ? `<div class="ft" role="status" style="justify-content:space-between;align-items:center;gap:8px"><span class="ok wrap">${esc(u.done)}</span><button type="button" class="bt sm" data-act="frc.undo">Undo</button></div>` : ""}`;
}
/* after a change: say what happened, with an Undo that means exactly that change */
function done(ctx) { ctx.u.done = ctx.doc.log[0] ? ctx.doc.log[0].x : "Done"; ctx.u.doneK = ctx.doc.undo[0] ? ctx.doc.undo[0].k : null; ctx.redraw(); }

/* back to the list, with the focus on the button that opened the rename */
function closeRename(ctx, id) { ctx.u.ren = null; ctx.redraw(); const b = document.querySelector('[data-act="frc.ren"][data-id="' + CSS.escape(id) + '"]'); if (b) b.focus(); }

export default {
  title: "Forces",
  mount(el, ctx) {
    el.innerHTML = `<div style="flex:1;min-height:0;display:flex"><main style="flex:1;min-width:0;display:flex;flex-direction:column"><div class="hd" id="fH" style="min-height:60px;flex-wrap:wrap;padding-top:8px;padding-bottom:8px"></div><div id="fA" class="pad" style="border-bottom:1px solid var(--ln);background:var(--b1)"></div><div id="fQ" style="display:flex;align-items:center;gap:10px;padding:8px 16px;border-bottom:1px solid var(--ln);background:var(--b1)"></div><div class="sc" id="fT" style="background:var(--b1)"></div></main><section class="pan r" id="fR" style="width:320px" aria-label="Side totals"></section></div><form id="renForm" autocomplete="off"></form>`;
    const box = el.firstElementChild;   /* thrown away with the page, and its listeners with it */
    box.addEventListener("input", (e) => { if (e.target.id === "uCount") ctx.u.touched = false; });
    box.addEventListener("focusout", (e) => { if (e.target.id === "uCount") { ctx.u.touched = true; setTimeout(ctx.redraw, 0); } });
    box.addEventListener("keydown", (e) => { if (e.key === "Escape" && ctx.u.ren) closeRename(ctx, ctx.u.ren); });
    this.slash = (e) => { if (e.key !== "/" || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; const f = document.getElementById("uFind"); if (f) { e.preventDefault(); f.focus(); } };
    document.addEventListener("keydown", this.slash);
  },
  unmount() { document.removeEventListener("keydown", this.slash); },
  update(ctx) {
    const f = form(ctx);
    fill(document.getElementById("fH"), `<h1>Forces</h1><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div class="seg" role="group" aria-label="Side">${["r", "b"].map((s) => `<button type="button" aria-pressed="${f.side === s}" data-act="frc.side" data-s="${s}">${esc(C.SIDES[s].name)}</button>`).join("")}</div>
<div class="seg" role="group" aria-label="How they are raised">${Object.keys(MODES).map((m) => `<button type="button" aria-pressed="${f.mode === m}" data-act="frc.mode" data-m="${m}">${MODES[m]}</button>`).join("")}</div></div>`);
    fill(document.getElementById("fA"), addBar(ctx, f));
    fill(document.getElementById("fQ"), search(ctx, f));
    fill(document.getElementById("fT"), list(ctx, f));
    fill(document.getElementById("fR"), panel(ctx, f));
  },
  click: {
    "frc.side": (b, ctx) => { Object.assign(ctx.u, { side: b.dataset.s, rd: 0, done: "", ren: null }); ctx.redraw(); },
    "frc.mode": (b, ctx) => { Object.assign(ctx.u, { mode: b.dataset.m, done: "" }); ctx.redraw(); },
    "frc.commit": async (b, ctx) => {
      const f = form(ctx);
      if (f.problem) { ctx.u.touched = true; ctx.redraw(); const c = document.getElementById("uCount"); if (c) c.focus(); return; }
      ctx.u.q = "";   /* so what was just added can be seen */
      const name = ctx.u.name || "";
      if (f.mode === "conscription") {
        const all = ctx.u.draft = ctx.u.draft || {}; (all[f.side] = all[f.side] || []).push({ k: f.k, name, count: f.count });
        Object.assign(ctx.u, { name: "", count: "1", done: "" }); ctx.redraw();
        const again = document.getElementById("uName"); if (again) again.focus();
        return;
      }
      Object.assign(ctx.u, { name: "", count: "1", done: "" }); ctx.redraw();   /* cleared at once, so a second click cannot send the same unit again */
      const r = await ctx.act({ op: "raise", s: f.side, k: f.k, name, count: f.count, mode: f.mode });
      if (r.ok) done(ctx); else { Object.assign(ctx.u, { name, count: f.typed }); ctx.redraw(); }
      const next = document.getElementById("uName"); if (next) next.focus();
    },
    "frc.undraft": (b, ctx) => { ctx.u.draft[ctx.u.side || "r"].splice(+b.dataset.i, 1); ctx.redraw(); },
    "frc.conscript": async (b, ctx) => {
      const f = form(ctx), items = f.draft.slice();
      if (f.drafted < C.CONSCRIPT_MIN) { toast("Add " + (C.CONSCRIPT_MIN - f.drafted) + " more units to the draft first.", true); return; }
      ctx.u.draft[f.side] = []; ctx.u.done = ""; ctx.redraw();
      const r = await ctx.act({ op: "raise", s: f.side, mode: "conscription", items });
      if (r.ok) done(ctx); else { ctx.u.draft[f.side] = items; ctx.redraw(); }
    },
    "frc.ren": (b, ctx) => { Object.assign(ctx.u, { ren: b.dataset.id, rn: null }); ctx.redraw(); const f = document.getElementById("rn"); if (f) { f.focus(); f.select(); } },
    "frc.rencancel": (b, ctx) => closeRename(ctx, ctx.u.ren),
    "frc.clearq": (b, ctx) => { ctx.u.q = ""; ctx.redraw(); const f = document.getElementById("uFind"); if (f) f.focus(); },
    "frc.rensave": async (b, ctx) => {
      const x = ctx.doc.units.find((v) => v.id === b.dataset.id); if (!x) return;
      const r = await ctx.act({ op: "unit.rename", id: x.id, name: ctx.u.rn == null ? x.name : ctx.u.rn });
      if (r.ok) closeRename(ctx, x.id);
    },
    "frc.show": (b, ctx) => {
      const x = ctx.doc.units.find((v) => v.id === b.dataset.id); if (!x) return;
      const m = ctx.ui.map = ctx.ui.map || {}; m.view = m.view || {}; m.f = "a";
      if (x.lon == null) Object.assign(m, { sel: null, hold: [x.id], placing: "hold" });   /* the map opens ready for the click that places it */
      else { Object.assign(m, { sel: x.id, hold: null, placing: false }); Object.assign(m.view, { cx: x.lon, cy: x.lat }); }
      ctx.go("map");
    },
    "frc.remove": async (b, ctx) => {
      const x = ctx.doc.units.find((v) => v.id === b.dataset.id); if (!x || !confirm("Remove " + x.name + " from the game? Its tokens are not given back.")) return;
      const r = await ctx.act({ op: "unit.remove", id: x.id }); if (r.ok) done(ctx);
    },
    "frc.train": async (b, ctx) => { const r = await ctx.act({ op: "unit.train", id: b.dataset.id }); if (r.ok) done(ctx); },
    "frc.rdless": (b, ctx) => { ctx.u.rd = Math.max(0, (ctx.u.rd || 0) - 3); ctx.redraw(); },
    "frc.rdmore": (b, ctx) => { ctx.u.rd = Math.min(600, (ctx.u.rd || 0) + 3); ctx.redraw(); },
    "frc.research": async (b, ctx) => {
      const n = ctx.u.rd || 0;
      if (!n) { toast("Set how many tokens to spend first.", true); return; }
      ctx.u.rd = 0;
      const r = await ctx.act({ op: "research", s: ctx.u.side || "r", n }); if (r.ok) done(ctx); else { ctx.u.rd = n; ctx.redraw(); }
    },
    "frc.undo": async (b, ctx) => { const r = await ctx.act({ op: "undo", k: ctx.u.doneK }); if (r.ok) { ctx.u.done = ""; ctx.redraw(); toast("Undone"); } }
  }
};
