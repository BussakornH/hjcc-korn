/* Forces page. Pattern: list / index in two views: one side by type, where units are added and kept, and both sides next to each other
   as cards, with a tray under them to set up a battle. */
import { esc, ic, I, cls, fill, toast, sym, num, plural } from "../ui.js";
import { stepper, strength, troops, hpBar, spot, cutNote } from "../parts.js";
const C = window.Core;
const ARMS = [["land", "Army"], ["sea", "Navy"], ["air", "Air force"]];
const total = (us, f) => us.reduce((t, u) => t + f(u), 0), inBattle = (d, x) => d.battles.find((b) => b.open && b.u.some((q) => q.id === x.id));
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
  return `<div style="display:flex;align-items:center;gap:16px;margin-bottom:12px"><h2 style="font-size:16px">Add ${esc(C.SIDES[f.side].name)} units</h2><div class="seg" role="group" aria-label="How they are raised" style="margin-left:auto">${Object.keys(MODES).map((m) => `<button type="button" aria-pressed="${f.mode === m}" data-act="frc.mode" data-m="${m}">${MODES[m]}</button>`).join("")}</div></div><form id="addForm" autocomplete="off" style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end">
${fld("Name", `<input id="uName" class="in" data-k="name" data-live maxlength="${C.NAME_MAX}" value="${esc(ctx.u.name || "")}" placeholder="e.g. 1st Guards">`, "flex:1 1 180px")}
${fld("Type", `<select id="uKind" class="in" data-k="kind" data-live>${Object.keys(C.KIND).map((k) => `<option value="${k}"${k === f.k ? " selected" : ""}>${esc(C.KIND[k].name)}${f.mode === "buy" ? ", " + C.KIND[k].cost + " tokens" : ""}</option>`).join("")}</select>`, "width:210px")}
${fld("How many", `<input id="uCount" class="in num" data-k="count" data-live inputmode="numeric" maxlength="3" value="${esc(ctx.u.count == null ? "1" : ctx.u.count)}">`, "width:90px")}
<button type="submit" class="bt ${f.problem ? "" : "go"}" style="min-height:40px" data-act="frc.commit">${esc(f.label)}</button></form>${f.mode === "conscription" ? draftBox(f) : ""}
${f.show ? `<p role="alert" class="red" style="margin-top:8px">${esc(f.problem)}</p>` : `<p class="meta" style="margin-top:8px">${esc(MODE_NOTE[f.mode])} One ${esc(C.KIND[f.k].name.toLowerCase())} unit is ${num(C.KIND[f.k].per)} ${C.KIND[f.k].what}. ${esc(C.KIND[f.k].note || "")} Leave the name blank and it is numbered for you.</p>`}`;
}
/* one square per unit, filled as far as its strength goes; destroyed ones are crossed out */
const squares = (d, us, dead) => `<span class="sqs">${us.map((x) => `<i style="--p:${Math.round(C.percent(d, x))}%" title="${esc(x.name)}, strength ${strength(d, x)}"></i>`).join("")}${dead.map((x) => `<i class="x" title="${esc(x.name)}, destroyed"></i>`).join("")}</span>`;
const sums = (d, us) => ({ hp: total(us, (x) => C.hpOf(d, x)), full: total(us, (x) => C.power(d, x.k).hp), atk: total(us, (x) => C.attackOf(d, x)), off: us.filter((x) => x.lon == null).length });
const share = (a, b) => (b ? Math.round(a / b * 100) : 0);
/* one unit in the opened type, and the line under it with everything else that can be done to it */
function unitLine(ctx, x) {
  const d = ctx.doc, u = ctx.u, open = u.ed === x.id, b = inBattle(d, x), full = C.power(d, x.k).hp, act = C.attackOf(d, x);
  return `<div class="ur c${x.s}"><strong class="wrap">${esc(x.name)}</strong><span class="meta wrap ${x.lon == null ? "amb" : ""}">${esc(spot(x))}${cutNote(x)}${b ? ", in a battle" : ""}</span>${x.hp === 0 ? `<strong class="amb">Destroyed in battle</strong><span></span>` : `<div style="display:flex;align-items:center;gap:8px">${stepper(C.hpOf(d, x), "frc.less", "frc.more", `data-id="${esc(x.id)}"`, x.name + " strength")}<span class="meta num">of ${full}</span></div><span class="num" title="Attack">${act ? "Attack " + act : "Too weak"}</span>`}<div style="display:flex;gap:6px;justify-content:flex-end"><button type="button" class="bt sm" data-act="frc.show" data-id="${esc(x.id)}" aria-label="${x.lon == null ? "Place" : "Show"} ${esc(x.name)} on the map">${x.lon == null ? "Place" : "Show"}</button><button type="button" class="bt sm" data-act="frc.ed" data-id="${esc(x.id)}" aria-expanded="${open}" aria-label="Change ${esc(x.name)}">${open ? "Done" : "Change"}</button></div></div>${open ? `<div class="ure"><label class="fld" style="margin:0;flex:1 1 200px"><span>Name</span><input id="rn" class="in" style="min-height:36px" data-k="rn" form="renForm" maxlength="${C.NAME_MAX}" value="${esc(u.rn == null ? x.name : u.rn)}"></label><button type="submit" form="renForm" class="bt sm" style="min-height:36px" data-act="frc.rensave" data-id="${esc(x.id)}">Save name</button>${x.k === "militia" ? `<button type="button" class="bt sm" style="min-height:36px" data-act="frc.train" data-id="${esc(x.id)}">Train into infantry, ${C.TRAIN_COST} tokens</button>` : ""}${b ? `<a class="bt sm" style="min-height:36px" href="#combat?${esc(b.id)}">Open its battle</a>` : `<button type="button" class="bt sm" style="min-height:36px" data-act="frc.kill" data-id="${esc(x.id)}">Mark destroyed</button><button type="button" class="bt sm warnb" style="min-height:36px" data-act="frc.remove" data-id="${esc(x.id)}">Remove</button>`}</div>` : ""}`;
}
/* one type: how many are left, how strong, where, and a way to add more. Opens to its units and the numbers of the type */
function kindRow(ctx, f, k, us, dead, q) {
  const d = ctx.doc, u = ctx.u, open = !!q || !!(u.open || {})[f.side + k], S = sums(d, us), P = C.power(d, k), p = share(S.hp, S.full), key = u.num === k;
  return `<div class="kind"><button type="button" data-act="frc.open" data-w="${k}" aria-expanded="${open}"><span class="chev">${ic(I.next, 14)}</span>${sym(f.side, k, 26)}<strong>${esc(C.KIND[k].name)}</strong><span><b class="num" style="font-size:18px">${us.length}</b> <span class="meta">of ${us.length + dead.length} left</span></span><span class="c${f.side}">${squares(d, us, dead)}</span><span style="display:grid;grid-template-columns:1fr 40px;gap:8px;align-items:center">${hpBar(f.side, p)}<span class="num">${us.length ? p + "%" : ""}</span></span><span class="num">${S.hp} of ${S.full}<span class="meta" style="display:block">Attack ${S.atk}</span></span><span class="meta">${us.length - S.off} on the map${S.off ? `<strong class="amb" style="display:block;font-weight:400">${S.off} to place</strong>` : ""}</span></button><button type="button" class="bt sm" data-act="frc.addk" data-w="${k}" aria-label="Add ${esc(C.KIND[k].name.toLowerCase())}">${ic(I.plus, 14)}Add</button></div>
${open ? `<div class="each">${us.map((x) => unitLine(ctx, x)).join("")}<form autocomplete="off" class="ure" style="border-bottom:0">${key
    ? `<label class="fld" style="margin:0;width:110px"><span>Attack</span><input id="pAtk" class="in num" style="min-height:36px" data-k="pa" inputmode="numeric" maxlength="3" value="${esc(u.pa == null ? P.atk : u.pa)}"></label><label class="fld" style="margin:0;width:110px"><span>Strength</span><input id="pHp" class="in num" style="min-height:36px" data-k="ph" inputmode="numeric" maxlength="3" value="${esc(u.ph == null ? P.hp : u.ph)}"></label><button type="submit" class="bt sm" style="min-height:36px" data-act="frc.numsave" data-w="${k}">Save for both sides</button><button type="button" class="bt sm" style="min-height:36px" data-act="frc.num" data-w="">Cancel</button><p class="hint" style="flex-basis:100%">Units already out keep their share of the new strength.</p>`
    : `<span class="meta" style="align-self:center">One full unit: ${num(C.KIND[k].per)} ${C.KIND[k].what}, attack ${P.atk}, strength ${P.hp}, ${C.KIND[k].cost} tokens.</span><button type="button" class="bt sm" data-act="frc.num" data-w="${k}">Change these numbers</button>`}</form></div>` : ""}`;
}
function list(ctx, f) {
  const d = ctx.doc, all = d.units.filter((x) => x.s === f.side), dead = d.lost.filter((x) => x.s === f.side), q = (ctx.u.q || "").trim().toLowerCase();
  const fit = (x) => !q || (x.name + " " + C.KIND[x.k].name + " " + spot(x)).toLowerCase().includes(q), S = sums(d, all), mine = all.filter(fit);
  if (!all.length && !dead.length) return `<p class="empty">No ${esc(C.SIDES[f.side].name)} units yet. Name the first one above and choose its type.</p>`;
  const box = (t, big, small, note) => `<div><span class="meta">${t}</span><strong>${big} <small>${small}</small></strong><span class="meta">${note}</span></div>`;
  const head = `<div class="sum">${box("In the field", all.length, "of " + (all.length + dead.length), "units")}${box("Strength", num(S.hp), "of " + num(S.full), share(S.hp, S.full) + "% of full")}${box("Attack", num(S.atk), "", "all units together")}${box("To place", S.off, "", "waiting on the Map page")}${box("Destroyed", dead.length, "", dead.length === 1 ? "unit" : "units")}</div>`;
  if (q && !mine.length) return head + `<div class="pad"><p class="mut" style="margin-bottom:10px">No unit matches that search.</p><button type="button" class="bt sm" data-act="frc.clearq">Clear search</button></div>`;
  const arms = ARMS.map(([dom, title]) => {
    const kinds = Object.keys(C.KIND).filter((k) => C.KIND[k].dom === dom), rows = kinds.map((k) => [k, mine.filter((x) => x.k === k), q ? [] : dead.filter((x) => x.k === k)]), has = rows.filter((r) => r[1].length || r[2].length), none = rows.filter((r) => !r[1].length && !r[2].length);
    if (q && !has.length) return "";
    const us = has.flatMap((r) => r[1]), T = sums(d, us), n = us.length + total(has, (r) => r[2].length);
    return `<section aria-label="${title}"><div class="arm"><h2>${title}</h2>${has.length ? `<span><b>${us.length}</b> of ${n} units left</span><span>Strength <b>${num(T.hp)}</b> of ${num(T.full)}</span><span>Attack <b>${num(T.atk)}</b></span>` : ""}</div>${has.map((r) => kindRow(ctx, f, r[0], r[1], r[2], q)).join("")}${q || !none.length ? "" : `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 16px;border-bottom:1px solid var(--ln)"><span class="meta">None yet:</span>${none.map(([k]) => `<button type="button" class="bt sm" data-act="frc.addk" data-w="${k}">${ic(I.plus, 14)}${esc(C.KIND[k].name)}</button>`).join("")}</div>`}</section>`;
  }).join("");
  return head + arms + (dead.length && !q ? `<section aria-label="Destroyed units"><div class="arm"><h2>Destroyed</h2><span>Bring one back at a tenth of its strength</span></div>${dead.map((x) => `<div class="row">${sym(x.s, x.k, 24)}<span class="t"><span class="wrap">${esc(x.name)}</span><span class="meta" style="display:block">${esc(C.KIND[x.k].name)}${x.turn ? ", turn " + x.turn : ""}${x.place ? ", near " + esc(x.place) : ""}</span></span><button type="button" class="bt sm" data-act="frc.back" data-id="${esc(x.id)}" aria-label="Bring back ${esc(x.name)}">Bring back</button></div>`).join("")}</section>` : "");
}
function search(ctx) {
  const both = ctx.u.view === "both", arm = ctx.u.arm || "";
  return `<label for="uFind" style="font-weight:700">Search</label><input id="uFind" class="in" type="search" data-k="q" data-live autocomplete="off" value="${esc(ctx.u.q || "")}" placeholder="Name, type or place" style="width:260px;min-height:36px">${both ? `<div class="seg" role="group" aria-label="Show">${[["", "All"], ...ARMS].map(([k, t]) => `<button type="button" aria-pressed="${arm === k}" data-act="frc.arm" data-w="${k}">${t}</button>`).join("")}</div>` : ""}`;
}

/* ---------- both sides: cards, and the battle tray ---------- */
/* the battle being set up: which side attacks, and who is in it, in the order they were put in */
function tray(ctx) {
  const d = ctx.doc, t = ctx.u.tray = ctx.u.tray || { att: "r", ids: [] };
  t.ids = t.ids.filter((id) => { const x = d.units.find((v) => v.id === id); return x && x.lon != null && !inBattle(d, x); });
  return t;
}
function putIn(ctx, id, zone) {
  const t = tray(ctx), x = ctx.doc.units.find((v) => v.id === id); if (!x) return;
  if (x.lon == null) { toast("Put " + x.name + " on the map first.", true); return; }
  if (inBattle(ctx.doc, x)) { toast(x.name + " is already in a battle.", true); return; }
  /* the first unit in decides who attacks; after that a side can only be on its own half */
  if (!t.ids.length) t.att = zone === "def" ? C.other(x.s) : x.s;
  if (!t.ids.includes(id)) t.ids.push(id);
  ctx.redraw();
}
function card(ctx, x, t) {
  const d = ctx.doc, b = inBattle(d, x), isIn = t.ids.includes(x.id), atk = C.attackOf(d, x);
  return `<article class="card c${x.s}${isIn ? " in" : ""}" draggable="${x.lon != null && !b}" data-uid="${esc(x.id)}"><div style="display:flex;align-items:center;gap:10px">${sym(x.s, x.k, 26)}<span style="min-width:0;flex:1"><strong class="wrap" style="display:block">${esc(x.name)}</strong><span class="meta">${esc(C.KIND[x.k].name)}</span></span></div>${hpBar(x.s, C.percent(d, x))}<div class="num" style="display:flex;justify-content:space-between;gap:8px"><span><span class="meta">Strength</span> <b>${C.hpOf(d, x)}</b><span class="meta"> of ${C.power(d, x.k).hp}</span></span><span><span class="meta">Attack</span> <b>${atk}</b></span></div><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:32px"><span class="meta wrap ${x.lon == null ? "amb" : ""}">${esc(spot(x))}${cutNote(x)}</span>${b ? `<a class="bt sm" href="#combat?${esc(b.id)}">In a battle</a>` : x.lon == null ? `<button type="button" class="bt sm" data-act="frc.show" data-id="${esc(x.id)}">Place</button>` : `<button type="button" class="bt sm pickb" aria-pressed="${isIn}" data-act="frc.pick" data-id="${esc(x.id)}" aria-label="${isIn ? "Take " + esc(x.name) + " out" : (t.ids.length && x.s !== t.att ? "Defend" : "Attack") + " with " + esc(x.name)}">${isIn ? "Take out" : t.ids.length && x.s !== t.att ? "Defend" : "Attack"}</button>`}</div></article>`;
}
function board(ctx) {
  const d = ctx.doc, t = tray(ctx), q = (ctx.u.q || "").trim().toLowerCase(), arm = ctx.u.arm || "", kinds = Object.keys(C.KIND);
  return `<div class="halves">${["r", "b"].map((s) => {
    const all = d.units.filter((x) => x.s === s && (!arm || C.KIND[x.k].dom === arm) && (!q || (x.name + " " + C.KIND[x.k].name + " " + spot(x)).toLowerCase().includes(q))).sort((a, b) => kinds.indexOf(a.k) - kinds.indexOf(b.k)), S = sums(d, all);
    return `<section class="c${s}" aria-label="${esc(C.SIDES[s].name)}"><div class="hd"><h2 class="${cls(s)}">${esc(C.SIDES[s].name)}</h2><span class="meta num">${plural(all.length, "unit")}, strength ${num(S.hp)} of ${num(S.full)}, attack ${num(S.atk)}</span></div><div class="sc">${all.length ? `<div class="cards">${all.map((x) => card(ctx, x, t)).join("")}</div>` : `<p class="empty">${q || arm ? "No unit matches." : "No units yet. Add them in the By type view."}</p>`}</div></section>`;
  }).join("")}</div>${trayBox(ctx, t)}`;
}
function trayBox(ctx, t) {
  const d = ctx.doc, us = t.ids.map((id) => d.units.find((x) => x.id === id)), f = C.fight(d, { att: t.att, u: t.ids.map((id) => ({ id })) });
  const zone = (w, s) => { const mine = us.filter((x) => x.s === s); return `<div class="zone" data-zone="${w}"><div style="font-weight:700;margin-bottom:6px">${w === "att" ? "Attacking" : "Defending"}${t.ids.length ? `: <span class="${cls(s)}">${esc(C.SIDES[s].name)}</span>` : ""}</div>${mine.length ? `<div style="display:flex;flex-wrap:wrap;gap:6px">${mine.map((x) => `<button type="button" class="bt sm" data-act="frc.pick" data-id="${esc(x.id)}" aria-label="Take ${esc(x.name)} out">${esc(x.name)} ×</button>`).join("")}</div>` : `<p class="hint">Drag ${w === "att" ? "attacking" : "defending"} units here, or use the button on a card.</p>`}</div>`; };
  const kills = f ? f.D.filter((l) => !l.now).length : 0;
  return `<section class="tray" aria-label="Set up a battle">${zone("att", t.att)}${zone("def", C.other(t.att))}<div style="display:grid;gap:8px;align-content:start">${f ? `<div><strong class="big num">${f.main.done}</strong> <span>estimated damage</span><div class="meta">${kills ? plural(kills, "defender") + " destroyed" : "No defender destroyed"}, ${f.back.done} struck back</div></div>` : `<p class="hint" style="min-height:44px">Put at least one unit on each half to see the estimate.</p>`}<div style="display:flex;gap:8px"><button type="button" class="bt gr ${f ? "go" : ""}" data-act="frc.fight">Open this battle</button><button type="button" class="bt" data-act="frc.swap">Swap</button></div></div></section>`;
}
function panel(ctx, f) {
  const u = ctx.u, d = ctx.doc, s = f.side, spent = d.spent[s], tok = d.tok[s], rd = u.rd || 0;
  return `<div class="hd"><h2>This side</h2><span class="${cls(s)}" style="font-weight:700">${esc(C.SIDES[s].name)}</span></div><div class="sc">
<div class="pad"><div style="display:flex;justify-content:space-between;align-items:baseline"><span>Tokens left</span><strong class="num" style="font-size:32px;line-height:1.1">${tok}</strong></div>
<div class="bar" role="img" aria-label="${spent} tokens spent, ${tok} left" style="height:16px;margin:10px 0 6px"><i style="width:${Math.min(100, spent / (spent + tok || 1) * 100)}%;background:var(--ed)"></i></div>
<div class="meta num" style="display:flex;justify-content:space-between"><span>${spent} spent</span><span>${d.inc[s]} a turn</span></div>
<div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:20px"><span>Units raised this turn</span><strong class="num" style="font-size:20px">${d.raised[s]} of 10</strong></div></div>
<h3 class="sub" style="border-top:1px solid var(--ln)">Research</h3>
<div class="pad"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span>Tokens to spend</span>${stepper(rd, "frc.rdless", "frc.rdmore", "", "Tokens on research, in threes")}</div>
<p class="meta" style="margin:6px 0 10px">${rd ? "Adds " + plural(Math.floor(rd / 3), "token") + " to every later Deliberation." : "Every 3 tokens spent adds 1 token to every later Deliberation."}</p>
<button type="button" class="bt" style="width:100%" data-act="frc.research">${rd ? "Spend " + rd + " on research" : "Set an amount first"}</button></div></div>
${u.done ? `<div class="ft" role="status" style="justify-content:space-between;align-items:center;gap:8px"><span class="ok wrap">${esc(u.done)}</span><button type="button" class="bt sm" data-act="frc.undo">Undo</button></div>` : ""}`;
}
/* after a change: say what happened, with an Undo that means exactly that change */
function done(ctx) { ctx.u.done = ctx.doc.log[0] ? ctx.doc.log[0].x : "Done"; ctx.u.doneK = ctx.doc.undo[0] ? ctx.doc.undo[0].k : null; ctx.redraw(); }

/* close the line under a unit, with the focus back on the button that opened it */
function closeEdit(ctx, id) { Object.assign(ctx.u, { ed: null, rn: null }); ctx.redraw(); const b = document.querySelector('[data-act="frc.ed"][data-id="' + CSS.escape(id) + '"]'); if (b) b.focus(); }
const adding = (ctx, f) => (ctx.u.adding == null ? !ctx.doc.units.some((x) => x.s === f.side) : ctx.u.adding);
const focusOn = (id) => { const f = document.getElementById(id); if (f) f.focus(); };

export default {
  title: "Forces",
  mount(el, ctx) {
    if (/\?both$/.test(location.hash)) ctx.u.view = "both";
    el.innerHTML = `<div style="flex:1;min-height:0;display:flex"><main style="flex:1;min-width:0;display:flex;flex-direction:column"><div class="hd" id="fH" style="min-height:60px"></div><div id="fA" class="pad" style="border-bottom:1px solid var(--ln);background:var(--b1)"></div><div id="fQ" style="display:flex;align-items:center;gap:10px;padding:8px 16px;border-bottom:1px solid var(--ln);background:var(--b1)"></div><div id="fT" style="flex:1;min-height:0;display:flex;flex-direction:column;background:var(--b1)"></div></main><section class="pan r" id="fR" style="width:288px" aria-label="Tokens and research"></section></div><form id="renForm" autocomplete="off"></form>`;
    const box = el.firstElementChild;   /* thrown away with the page, and its listeners with it */
    box.addEventListener("input", (e) => { if (e.target.id === "uCount") ctx.u.touched = false; });
    box.addEventListener("focusout", (e) => { if (e.target.id === "uCount") { ctx.u.touched = true; setTimeout(ctx.redraw, 0); } });
    box.addEventListener("keydown", (e) => { if (e.key === "Escape" && ctx.u.ed) closeEdit(ctx, ctx.u.ed); });
    /* cards dragged into the tray */
    const T = "text/sentinel-card", at = (e) => e.dataTransfer && [...e.dataTransfer.types].includes(T) && e.target.closest("[data-zone]");
    box.addEventListener("dragstart", (e) => { const c = e.target.closest && e.target.closest("[data-uid]"); if (c) { e.dataTransfer.setData(T, c.dataset.uid); e.dataTransfer.effectAllowed = "copy"; } });
    box.addEventListener("dragover", (e) => { const z = at(e); box.querySelectorAll(".zone.over").forEach((x) => x !== z && x.classList.remove("over")); if (z) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; z.classList.add("over"); } });
    box.addEventListener("dragend", () => box.querySelectorAll(".zone.over").forEach((x) => x.classList.remove("over")));
    box.addEventListener("drop", (e) => { const z = at(e); if (!z) return; e.preventDefault(); z.classList.remove("over"); putIn(ctx, e.dataTransfer.getData(T), z.dataset.zone); });
    this.slash = (e) => { if (e.key !== "/" || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; const f = document.getElementById("uFind"); if (f) { e.preventDefault(); f.focus(); } };
    document.addEventListener("keydown", this.slash);
  },
  unmount() { document.removeEventListener("keydown", this.slash); },
  update(ctx) {
    const f = form(ctx), both = ctx.u.view === "both", show = !both && adding(ctx, f), el = (id) => document.getElementById(id);
    fill(el("fH"), `<h1>Forces</h1><div style="display:flex;gap:12px;align-items:center"><div class="seg" role="group" aria-label="View"><button type="button" aria-pressed="${!both}" data-act="frc.view" data-w="kind">By type</button><button type="button" aria-pressed="${both}" data-act="frc.view" data-w="both">Both sides</button></div>
${both ? "" : `<div class="seg" role="group" aria-label="Side">${["r", "b"].map((s) => `<button type="button" aria-pressed="${f.side === s}" data-act="frc.side" data-s="${s}">${esc(C.SIDES[s].name)}</button>`).join("")}</div><button type="button" class="bt" style="min-height:38px" data-act="frc.adding" aria-expanded="${show}">${show ? "Close the form" : ic(I.plus, 16) + "Add units"}</button>`}</div>`);
    el("fA").hidden = !show; el("fR").hidden = both; el("fR").style.display = both ? "none" : "";
    if (show) fill(el("fA"), addBar(ctx, f));
    fill(el("fQ"), search(ctx));
    fill(el("fT"), both ? board(ctx) : `<div class="sc">${list(ctx, f)}</div>`);
    if (!both) fill(el("fR"), panel(ctx, f));
  },
  click: {
    "frc.side": (b, ctx) => { Object.assign(ctx.u, { side: b.dataset.s, rd: 0, done: "", ed: null }); ctx.redraw(); },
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
    "frc.view": (b, ctx) => { ctx.u.view = b.dataset.w; ctx.redraw(); },
    "frc.arm": (b, ctx) => { ctx.u.arm = b.dataset.w; ctx.redraw(); },
    "frc.adding": (b, ctx) => { ctx.u.adding = !adding(ctx, form(ctx)); ctx.redraw(); if (ctx.u.adding) focusOn("uName"); },
    "frc.addk": (b, ctx) => { Object.assign(ctx.u, { adding: true, kind: b.dataset.w }); ctx.redraw(); focusOn("uName"); },
    "frc.open": (b, ctx) => { const o = ctx.u.open = ctx.u.open || {}, k = (ctx.u.side || "r") + b.dataset.w; o[k] = !o[k]; ctx.redraw(); },
    "frc.less": (b, ctx) => ctx.act({ op: "unit.hp", id: b.dataset.id, d: -10 }),
    "frc.more": (b, ctx) => ctx.act({ op: "unit.hp", id: b.dataset.id, d: 10 }),
    "frc.ed": (b, ctx) => { if (ctx.u.ed === b.dataset.id) return closeEdit(ctx, b.dataset.id); Object.assign(ctx.u, { ed: b.dataset.id, rn: null }); ctx.redraw(); const f = document.getElementById("rn"); if (f) { f.focus(); f.select(); } },
    "frc.num": (b, ctx) => { Object.assign(ctx.u, { num: b.dataset.w || null, pa: null, ph: null }); ctx.redraw(); if (b.dataset.w) focusOn("pAtk"); },
    "frc.numsave": async (b, ctx) => {
      const k = b.dataset.w, P = C.power(ctx.doc, k), whole = (v, was) => (v == null ? was : /^\d{1,3}$/.test(String(v).trim()) ? Number(v) : NaN), atk = whole(ctx.u.pa, P.atk), hp = whole(ctx.u.ph, P.hp);
      if (!(atk >= 0) || !(hp >= 1)) { toast("Attack goes from 0 to 999 and strength from 1 to 999.", true); return; }
      const r = await ctx.act({ op: "power.set", k, atk, hp }); if (r.ok) { Object.assign(ctx.u, { num: null, pa: null, ph: null }); ctx.redraw(); }
    },
    "frc.kill": async (b, ctx) => {
      const x = ctx.doc.units.find((v) => v.id === b.dataset.id); if (!x || !confirm("Mark " + x.name + " as destroyed? It leaves the map and goes on the Destroyed list.")) return;
      const r = await ctx.act({ op: "unit.kill", id: x.id }); if (r.ok) { ctx.u.ed = null; done(ctx); }
    },
    "frc.back": async (b, ctx) => { const r = await ctx.act({ op: "unit.back", id: b.dataset.id }); if (r.ok) done(ctx); },
    "frc.pick": (b, ctx) => { const t = tray(ctx), id = b.dataset.id; if (t.ids.includes(id)) { t.ids = t.ids.filter((x) => x !== id); ctx.redraw(); } else putIn(ctx, id); },
    "frc.swap": (b, ctx) => { const t = tray(ctx); t.att = C.other(t.att); ctx.redraw(); },
    "frc.fight": async (b, ctx) => {
      const t = tray(ctx), us = t.ids.map((id) => ctx.doc.units.find((x) => x.id === id)), A = us.filter((x) => x.s === t.att), D = us.filter((x) => x.s !== t.att);
      if (!A.length || !D.length) { toast("Put at least one unit on each half first.", true); return; }
      const r = await ctx.act({ op: "battle.open", units: [...A, ...D].map((x) => x.id) }); if (!r.ok) return;
      ctx.u.tray = null; ctx.go("combat?" + r.made);
    },
    "frc.clearq": (b, ctx) => { ctx.u.q = ""; ctx.redraw(); const f = document.getElementById("uFind"); if (f) f.focus(); },
    "frc.rensave": async (b, ctx) => {
      const x = ctx.doc.units.find((v) => v.id === b.dataset.id); if (!x) return;
      const r = await ctx.act({ op: "unit.rename", id: x.id, name: ctx.u.rn == null ? x.name : ctx.u.rn });
      if (r.ok) closeEdit(ctx, x.id);
    },
    "frc.show": (b, ctx) => {
      const x = ctx.doc.units.find((v) => v.id === b.dataset.id); if (!x) return;
      const m = ctx.ui.map = ctx.ui.map || {}; m.view = m.view || {}; m.f = "a";
      if (x.lon == null) Object.assign(m, { picks: [], open: null, tool: "", hold: [x.id], placing: "hold" });   /* the map opens ready for the click that places it */
      else { Object.assign(m, { picks: [x.id], open: x.id, hold: null, placing: false }); Object.assign(m.view, { cx: x.lon, cy: x.lat }); }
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
