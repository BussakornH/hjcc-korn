/* Combat page: one battle at a time. The rules give no attack or defence numbers, so the chair sets the losses and the result,
   and closing the battle takes the losses off the map and moves the political meters. */
import { esc, ic, I, cls, fill, toast, sym, hhmm, plural } from "../ui.js";
import { createMap } from "../map.js";
import { stepper } from "../parts.js";
const C = window.Core;
let map = null;

const battle = (ctx) => { const d = ctx.doc, u = ctx.u; return d.battles.find((b) => b.id === u.cur) || d.battles.find((b) => b.open) || d.battles[0]; };
const live = (ctx, q) => ctx.doc.units.find((v) => v.id === q.id);
function side(ctx, b, s) {
  const att = b.att === s, rows = b.u.map((q) => ({ q, v: live(ctx, q) || (q.k ? { id: q.id, s: q.s, k: q.k, c: q.c, n: q.n, lon: 0, lat: 0, gone: 1 } : null) })).filter((r) => r.v && r.v.s === s);
  const sent = rows.reduce((t, r) => t + r.v.n, 0), lost = rows.reduce((t, r) => t + (r.q.x || 0), 0);
  return `<section style="flex:1;min-width:0;border-top:4px solid var(--${s === "r" ? "red" : "blu"});background:var(--b1)" aria-label="${esc(C.SIDES[s].long)}"><div style="padding:14px 18px;border-bottom:1px solid var(--ln);display:flex;justify-content:space-between;align-items:baseline"><h2 style="font-size:18px;line-height:1.3">${esc(C.SIDES[s].long)}</h2><span class="mut">${att ? "Attacking" : "Defending"}</span></div>
<div style="padding:12px 18px;display:flex;gap:32px;border-bottom:1px solid var(--ln)"><div><strong class="big num">${sent}</strong><div class="meta">units in it</div></div><div><strong class="big num ${lost ? cls(s) : ""}">${lost}</strong><div class="meta">units lost</div></div></div>
${rows.length ? rows.map(({ q, v }) => `<div class="row" style="min-height:72px;padding:0 18px">${sym(v.s, v.k, 34)}<span class="t"><span style="display:block">${esc(C.KIND[v.k].name)}</span><span class="meta" style="display:block">${plural(v.n, "unit")}, ${esc(v.c)}${v.gone ? "" : ", " + esc(C.where(v.lon, v.lat).replace(/^At /, "at "))}</span></span>${b.open ? `<div style="display:flex;align-items:center;gap:6px"><span class="meta">Lost</span>${stepper(q.x || 0, "cbt.less", "cbt.more", `data-id="${q.id}"`, "Units lost from " + v.c + " " + C.KIND[v.k].name.toLowerCase(), 34)}<button type="button" class="bt sq" style="border-color:transparent" data-act="cbt.drop" data-id="${q.id}" aria-label="Take ${esc(v.c + " " + C.KIND[v.k].name.toLowerCase())} out of this battle" title="Take out of this battle">${ic(I.no, 16)}</button></div>` : `<strong class="${q.x ? cls(s) : "mut"}">${q.x ? "lost " + q.x : "no losses"}</strong>`}</div>`).join("") : `<p class="empty">No units on this side.</p>`}</section>`;
}
function nearby(ctx, b) {
  const d = ctx.doc, ins = new Set(b.u.map((q) => q.id)), pts = b.u.map((q) => live(ctx, q)).filter(Boolean);
  return d.units.filter((v) => !ins.has(v.id) && pts.some((p) => C.km([p.lon, p.lat], [v.lon, v.lat]) < 90));
}
function mid(ctx, b) {
  if (!b) return `<p class="empty" style="padding:40px 56px">No battles yet. Pick a unit on the <a href="#map" style="text-decoration:underline">map</a> and choose Start a battle here.</p>`;
  const near = b.open ? nearby(ctx, b) : [];
  return `<div class="sc" style="flex:1"><div style="display:flex;gap:1px;background:var(--ln)">${side(ctx, b, b.att)}${side(ctx, b, b.att === "r" ? "b" : "r")}</div>
${near.length ? `<div class="pad" style="border-top:1px solid var(--ln)"><h3 style="font-size:14px;margin-bottom:8px">Units close by, not in this battle</h3><div style="display:flex;flex-wrap:wrap;gap:8px">${near.map((v) => `<button type="button" class="bt sm" data-act="cbt.add" data-id="${v.id}">${sym(v.s, v.k, 18)} Add ${esc(v.c)} ${esc(C.KIND[v.k].name.toLowerCase())} (${v.n})</button>`).join("")}</div></div>` : ""}</div>
<div style="flex:none;padding:14px 18px 18px;background:var(--b1);border-top:1px solid var(--ln)">${b.open ? `<label for="note" style="display:block;font-weight:700;margin-bottom:8px">Announcement for the Reaction phase</label><textarea rows="3" class="in" style="resize:none;min-height:72px" data-k="note" id="note" maxlength="2000" placeholder="What both sides hear when the result is read out">${esc(ctx.u.note != null && ctx.u.noteFor === b.id ? ctx.u.note : b.note)}</textarea>` : b.note ? `<p><strong>Announced:</strong> ${esc(b.note)}</p>` : `<p class="mut">No announcement was written.</p>`}</div>`;
}
function result(ctx, b) {
  if (!b) return `<div class="hd"><h2>Result</h2></div>`;
  const R = [["att", "Attacker wins"], ["def", "Defender holds"], ["draw", "Both pull back"]];
  const m = (s, k) => `<div class="row" style="min-height:64px"><span class="t">${esc(C.SIDES[s].name)}<span class="meta" style="display:block">${ctx.doc.meter[s]}% to <strong class="${cls(s)} num">${Math.max(0, Math.min(100, ctx.doc.meter[s] + b[k]))}%</strong></span></span>${b.open ? stepper(b[k] > 0 ? "up " + b[k] : b[k] < 0 ? "down " + -b[k] : "no change", "cbt.mless", "cbt.mmore", `data-m="${k}"`, C.SIDES[s].name + " meter change", 86) : `<strong>${b[k] > 0 ? "up " + b[k] : b[k] < 0 ? "down " + -b[k] : "no change"}</strong>`}</div>`;
  return `<div class="hd"><h2>Result</h2>${b.open ? "" : `<span class="mut">Closed at ${hhmm(b.done)}</span>`}</div><div class="sc"><div class="pad" style="border-bottom:1px solid var(--ln)"><p style="margin-bottom:12px" class="mut">The rules give no attack or defence numbers, so the chair decides.</p><div role="group" aria-label="Result" style="display:grid;gap:8px">${R.map(([k, t]) => `<button type="button" class="bt pickb" style="justify-content:flex-start" aria-pressed="${b.res === k}" ${b.open ? `data-act="cbt.res" data-r="${k}"` : "disabled"}>${t}</button>`).join("")}</div></div>
<h3 class="sub">Political meter</h3>${m("r", "mr")}${m("b", "mb")}</div>
${b.open ? `<div class="ft" style="flex-direction:column"><button type="button" class="bt ${b.res ? "go" : ""}" aria-disabled="${!b.res}" data-act="cbt.close">Close this battle</button>${b.res ? `<p class="hint">Takes the losses off the map and moves the meters.</p>` : `<p class="hint">Pick a result first.</p>`}</div>` : ""}`;
}
function listing(ctx, b) {
  const d = ctx.doc;
  return `<div class="hd"><h1>Battles</h1></div><div class="sc">${d.battles.length ? d.battles.map((x) => `<button type="button" class="row" aria-pressed="${b && x.id === b.id}" data-act="cbt.open" data-id="${x.id}" style="min-height:64px"><span class="t"><span style="display:block">Near ${esc(x.place)}</span><span class="meta" style="display:block"><span class="${cls(x.att)}">${esc(C.SIDES[x.att].name)}</span> attacking, turn ${x.turn}</span></span>${x.open ? '<strong class="amb">Open</strong>' : '<span class="mut">Closed</span>'}</button>`).join("") : `<p class="empty">None yet.</p>`}</div><div class="ft"><a class="bt gr" href="#map">Pick units on the map</a></div>`;
}
export default {
  title: "Combat",
  mount(el, ctx) {
    const q = location.hash.split("?")[1]; if (q) ctx.u.cur = q;
    el.innerHTML = `<div style="flex:1;min-height:0;display:flex"><section class="pan l" id="cL" style="width:280px" aria-label="Battles"></section><main style="flex:1;min-width:0;display:flex;flex-direction:column"><div id="cMap" style="flex:none;height:268px;border-bottom:1px solid var(--ln)"></div><div id="cM" style="flex:1;min-height:0;display:flex;flex-direction:column"></div></main><section class="pan r" id="cR" style="width:352px" aria-label="Result"></section></div>`;
    map = createMap(el.querySelector("#cMap"), { view: {}, onSelect: () => {} });
    ctx.u.centred = null;
  },
  update(ctx) {
    const b = battle(ctx), u = ctx.u;
    fill(document.getElementById("cL"), listing(ctx, b));
    fill(document.getElementById("cM"), mid(ctx, b));
    fill(document.getElementById("cR"), result(ctx, b));
    const ins = new Set(b ? b.u.map((q) => q.id) : []), pts = b ? b.u.map((q) => live(ctx, q)).filter(Boolean) : [];
    map.update({ list: ctx.doc.units, front: ctx.doc.front, hl: ins, dim: b ? ins : null, cities: true, line: true, units: true });
    if (b && u.centred !== b.id && pts.length) { u.centred = b.id; map.center(pts.reduce((t, p) => t + p.lon, 0) / pts.length, pts.reduce((t, p) => t + p.lat, 0) / pts.length, 3600); }
  },
  unmount() { if (map) map.destroy(); map = null; },
  noteFor: (ctx) => { const b = battle(ctx); return b ? b.id : null; },
  click: {
    "cbt.open": (b, ctx) => { ctx.u.cur = b.dataset.id; ctx.u.note = null; ctx.redraw(); },
    "cbt.less": (b, ctx) => { const x = battle(ctx), q = x.u.find((q) => q.id === b.dataset.id); ctx.act({ op: "battle.set", id: x.id, lose: { id: q.id, x: Math.max(0, (q.x || 0) - 1) } }); },
    "cbt.more": (b, ctx) => { const x = battle(ctx), q = x.u.find((q) => q.id === b.dataset.id), v = live(ctx, q); if (v && (q.x || 0) >= v.n) return; ctx.act({ op: "battle.set", id: x.id, lose: { id: q.id, x: (q.x || 0) + 1 } }); },
    "cbt.drop": (b, ctx) => { const x = battle(ctx); ctx.act({ op: "battle.set", id: x.id, drop: b.dataset.id }); },
    "cbt.add": (b, ctx) => { const x = battle(ctx); ctx.act({ op: "battle.set", id: x.id, add: b.dataset.id }); },
    "cbt.res": (b, ctx) => {
      const x = battle(ctx), r = b.dataset.r, attR = x.att === "r";
      /* a starting suggestion for the meters that the chair can change */
      const win = r === "draw" ? 0 : (r === "att") === attR ? 1 : -1, mr = win * 3, mb = -win * 3;
      ctx.act({ op: "battle.set", id: x.id, res: r, mr: x.res ? x.mr : mr, mb: x.res ? x.mb : mb });
    },
    "cbt.mless": (b, ctx) => { const x = battle(ctx), k = b.dataset.m; ctx.act({ op: "battle.set", id: x.id, [k]: x[k] - 1 }); },
    "cbt.mmore": (b, ctx) => { const x = battle(ctx), k = b.dataset.m; ctx.act({ op: "battle.set", id: x.id, [k]: x[k] + 1 }); },
    "cbt.close": async (b, ctx) => {
      const x = battle(ctx); if (!x.res) return;
      const note = ctx.u.noteFor === x.id && ctx.u.note != null ? ctx.u.note : x.note;
      if (note !== x.note) await ctx.act({ op: "battle.set", id: x.id, note });
      const r = await ctx.act({ op: "battle.close", id: x.id });
      if (r.ok) { ctx.u.note = null; toast("Battle closed. Losses are off the map."); }
    }
  }
};
