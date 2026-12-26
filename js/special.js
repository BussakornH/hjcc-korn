/* Special forces, on the Map and Forces pages: the pop-up that gives a unit one of its side's specializations, and the one that uses its ability.
   What each does comes from the booklets, which the server sends with the game (ctx.book); the rules are sf.make and sf.use in core.js.
   ctx.u.sf: id (the unit), step (make, use, or bomb: the last question before a blast), t (specialization picked), ids (targets), city, at (where the bomb goes off), err */
import { esc, ic, I, sym, emblem, crest, fill, toast, plural, errText } from "./ui.js";
import { place } from "./parts.js";
const C = window.Core;

export const entryOf = (ctx, x) => (x.sf && ctx.book ? ctx.book[x.s].find((e) => e.id === x.sf.t) : null);
/* "Special forces, Blue Beret" */
export const kindOf = (ctx, x) => { const e = entryOf(ctx, x); return C.KIND[x.k].name + (e ? ", " + e.name : ""); };
/* its picture in a list: the emblem of its specialization, in as much room as a symbol takes so that the names stay in line, or the symbol of its type. portrait: the big one */
export const logoOf = (ctx, x) => { const e = entryOf(ctx, x); return e && e.logo ? e : null; };
export const mark = (ctx, x, h) => { const e = logoOf(ctx, x); return e ? `<span class="sfs" style="width:${Math.round(h * 40 / 34)}px;height:${h}px">${emblem(x.s, e, e.logo.r > 1.3 ? h : h + 3)}</span>` : sym(x.s, x.k, h); };
export const portrait = (ctx, x) => { const e = logoOf(ctx, x); return e ? crest(x.s, e, 72) : sym(x.s, x.k, 40); };
/* why the ability cannot be used now, or nothing */
const blocked = (d, x, e) => (C.settingUp(d) ? "Abilities open with Deliberation 1." : C.off(d, x) ? `It can do nothing through turn ${x.out}.` : !e.at && x.lon == null ? "Put it on the map first." : "");
/* the buttons of one unit, with what its specialization does. small: for a line on Forces */
export function buttons(ctx, x, small) {
  if (x.k !== "special" || !ctx.book) return ""; const e = entryOf(ctx, x), c = small ? 'class="bt sm" style="min-height:36px"' : 'class="bt"', id = `data-id="${esc(x.id)}" aria-haspopup="dialog"`;
  if (!x.sf) return `<button type="button" ${c} data-act="sf.make" ${id}>Specialize</button>`; if (!e) return "";
  const stop = x.sf.used ? "" : blocked(ctx.doc, x, e), text = `${small ? "" : `<strong style="display:block;color:var(--ink)">${esc(e.name)}, ${esc(e.of)}</strong>`}${esc(small ? e.name + ": " + e.text : e.text)}${x.sf.used ? ` Used in turn ${x.sf.used}.` : ""}${stop ? ` <span class="amb">${esc(stop)}</span>` : ""}`;
  return `${x.sf.used ? "" : `<button type="button" ${c} data-act="sf.use" ${id} aria-disabled="${!!stop}">Use its ability</button>`}<p class="hint wrap"${small ? ' style="flex-basis:100%"' : ""}>${text}</p>`;
}
/* ---------- the pop-up ---------- */
const PEOPLE = { tanks: "Tank units that drop with it", own: "Units to train", ground: "Enemy ground units", ship: "Enemy ships", foe: "Enemy units" }, NEED = { own: "unit to train", ground: "unit to destroy", ship: "ship", foe: "unit to switch off" };
const theirs = (d, s) => C.CITIES.map((c) => c[0]).filter((n) => d.held[n] && d.held[n] !== s);
/* what the pop-up is about, worked out again on every redraw: another chair may have changed the game meanwhile */
function now(ctx) {
  const S = ctx.u.sf, d = ctx.doc, x = S && d.units.find((v) => v.id === S.id); if (!x) return null;
  if (S.step === "make") return x.sf ? null : { S, d, x, list: ctx.book[x.s] };
  const e = entryOf(ctx, x); if (!e || x.sf.used || blocked(d, x, e)) return null;
  const all = C.marksOf(d, x, e), ids = S.ids.filter((i) => all.some((v) => v.id === i)), cities = e.at === "city" ? theirs(d, x.s) : [], city = cities.includes(S.city) ? S.city : cities[0] || "";
  return { S, d, x, e, all, ids, us: all.filter((v) => ids.includes(v.id)), cities, city };
}
const head = (title, sub) => `<div class="hd"><div style="min-width:0"><h2 id="sfDt" class="wrap">${title}</h2>${sub ? `<span class="meta">${sub}</span>` : ""}</div><button type="button" class="bt sq" data-act="sf.close" aria-label="Close" title="Close">${ic(I.no)}</button></div>`;
const foot = (note, err, go) => `<div class="ft">${err ? `<p role="alert" class="red" style="flex:1">${esc(err)}</p>` : `<span class="meta num" style="flex:1">${note}</span>`}<button type="button" class="bt" data-act="sf.close" data-cancel>Cancel</button>${go}</div>`;
function makeBox({ S, d, x, list }) {
  const pick = list.find((e) => e.id === S.t);
  return `${head("Specialize " + esc(x.name), "For good. A unit takes one, and uses its ability once.")}<div class="sc" role="radiogroup" aria-label="Specialization">${list.map((e, i) => `<button type="button" role="radio" class="row" tabindex="${pick ? (S.t === e.id ? 0 : -1) : i ? -1 : 0}" data-rep data-act="sf.pick" data-t="${esc(e.id)}" aria-checked="${S.t === e.id}" style="align-items:flex-start;padding:10px 8px"><span class="box" style="margin-top:2px">${S.t === e.id ? ic(I.yes, 14, 2.5) : ""}</span><span class="sfc">${e.logo ? crest(x.s, e, 56) : ""}</span><span class="t"><strong style="display:block">${esc(e.name)} <span class="meta" style="font-weight:400">${esc(e.of)}</span></strong><span class="wrap" style="display:block">${esc(e.text)}</span><span class="meta wrap" style="display:block">“${esc(e.says)}”</span></span><span class="num" style="white-space:nowrap">${plural(e.cost, "token")}</span></button>`).join("")}</div>
${foot(`${d.tok[x.s]} tokens left${pick && pick.cost <= d.tok[x.s] ? `, ${d.tok[x.s] - pick.cost} after this` : ""}`, S.err, `<button type="button" class="bt ${pick ? "go" : ""}" data-act="sf.go">${pick ? `Specialize for ${plural(pick.cost, "token")}` : "Specialize"}</button>`)}`;
}
/* what the main button of an ability says, and what the line next to it warns about */
function deed({ d, x, e, us, ids, city }) {
  const n = ids.length, many = (w) => (n === 1 ? esc(us[0].name) : n ? plural(n, w) : w + "s"), aboard = us.reduce((t, v) => t + C.cargo(d, v.id).length, 0), also = aboard ? `, with ${plural(aboard, "unit")} on board` : "";
  if (e.act === "drop") return ["Pick where they land", "The map opens for the click."];
  if (e.act === "blast") return ["Pick where it goes off", "The map opens for the click. You confirm after that."];
  if (e.act === "steal") return ["Steal " + (n ? many("ship") : "the ship"), aboard ? plural(aboard, "unit") + " on board will be lost" : ""];
  if (e.act === "levy") return [`Call up ${e.n} militia`, "Free, and outside the 10 a turn."];
  if (e.act === "train") return [`Train ${many("unit")}`, `${C.PLUS[0]} more attack and ${C.PLUS[1]} more strength each, for good`];
  if (e.act === "daze") return [`Switch off ${many("unit")}`, `Through turn ${C.roundEnd(d)}`];
  if (e.act === "jam") { const f = city ? C.flakOf(d, x.s, C.CITIES.find((c) => c[0] === city).slice(1, 3), e.km).length : 0; return [`Switch off ${plural(f, "unit")}`, `Through turn ${C.roundEnd(d)}`]; }
  return [`Destroy ${many(e.pick === "ship" ? "ship" : "unit")}`, [e.dies ? x.name + " is lost too" : "", also.slice(2)].filter(Boolean).map(esc).join(", ")];
}
function useBox(ctx, q) {
  const { S, d, x, e, all, ids, cities, city } = q, [go, note] = deed(q), kill = e.act === "kill" || e.act === "steal", find = (S.find || "").trim().toLowerCase(), fit = all.filter((v) => ids.includes(v.id) || !find || (v.name + " " + C.KIND[v.k].name + " " + place(d, v)).toLowerCase().includes(find));
  const hit = e.act === "jam" && city ? C.flakOf(d, x.s, C.CITIES.find((c) => c[0] === city).slice(1, 3), e.km) : null;
  return `${head(esc(e.name) + ": " + esc(x.name), esc(e.text))}<div class="sc">
${e.at === "city" ? `<div class="pad" style="padding-bottom:0"><label class="fld" style="margin:0"><span>City it appears in, held by the ${esc(C.SIDES[C.other(x.s)].name)}</span><select id="sfCity" class="in" data-change="sf.city">${cities.map((n) => `<option${n === city ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label></div>` : ""}
${hit ? `<h3 class="sub">Anti-air within ${e.km} km</h3>${hit.length ? hit.map((v) => `<div class="row low">${mark(ctx, v, 24)}<span class="t wrap">${esc(v.name)}</span><span class="meta">${esc(place(d, v))}</span></div>`).join("") : `<p class="pad hint">None there. Pick another city, or wait: the ability works once.</p>`}` : ""}
${e.pick ? `<div class="ldh"><h3 id="sfL">${PEOPLE[e.pick]}, ${ids.length} of ${e.n}${e.min === 0 ? " at most" : ""}</h3>${all.length > 8 ? `<input id="sfFind" class="in" type="search" autocomplete="off" aria-label="Find a unit" placeholder="Name, type or place" value="${esc(S.find || "")}" style="width:220px;min-height:36px">` : ""}</div><div role="group" aria-labelledby="sfL">${fit.map((v) => `<button type="button" role="checkbox" class="row low" data-rep data-act="sf.tick" data-u="${esc(v.id)}" aria-checked="${ids.includes(v.id)}"><span class="box">${ids.includes(v.id) ? ic(I.yes, 14, 2.5) : ""}</span>${mark(ctx, v, 24)}<span class="t wrap">${esc(v.name)}</span><span class="meta">${esc(place(d, v))}</span></button>`).join("") || `<p class="pad hint">${all.length ? "No unit matches that search." : e.km && !e.at ? `Nobody within ${e.km} km.` : e.min === 0 ? "No tank units to take along. It can drop alone." : "Nobody to pick right now."}</p>`}</div>` : ""}</div>
${foot(note, S.err, `<button type="button" class="bt ${kill && ids.length ? "warnb" : lacks(q) ? "" : "go"}" data-act="sf.go">${go}</button>`)}`;
}
/* the last question before a bomb: everybody who dies, on both sides */
function bombBox(ctx, { S, d, x, e }) {
  const dead = C.blastOf(d, S.at, e.km).filter((v) => v.id !== x.id), own = dead.filter((v) => v.s === x.s).length;
  return `${head(`Destroy all ground units within ${e.km} km?`, esc(C.where(S.at[0], S.at[1])))}<div class="sc">${own ? `<p class="pad amb" style="padding-bottom:0"><strong>${plural(own, "unit")} of its own side ${own === 1 ? "is" : "are"} inside the blast.</strong></p>` : ""}${["r", "b"].map((s) => { const us = dead.filter((v) => v.s === s).concat(x.s === s ? [x] : []); return us.length ? `<h3 class="sub">${esc(C.SIDES[s].name)}, ${plural(us.length, "unit")}</h3>${us.map((v) => `<div class="row low">${mark(ctx, v, 24)}<span class="t wrap">${esc(v.name)}</span><span class="meta">${v === x ? "carries the bomb" : esc(place(d, v))}</span></div>`).join("")}` : ""; }).join("")}</div>
<div class="ft">${S.err ? `<p role="alert" class="red" style="flex:1">${esc(S.err)}</p>` : `<button type="button" class="bt" style="margin-right:auto" data-act="sf.again">Pick another place</button>`}<button type="button" class="bt" data-act="sf.close" data-cancel>Cancel</button><button type="button" class="bt warnb" data-act="sf.go">Destroy ${plural(dead.length + 1, "unit")}</button></div>`;
}
/* what is still missing before the ability can be used, or nothing */
function lacks({ d, x, e, ids, city }) {
  if (e.at === "city" && !city) return "The enemy holds no city to appear in."; const min = e.min == null ? 1 : e.min;
  if (e.pick && ids.length < min) return `Pick at least one ${NEED[e.pick]} first.`;
  return e.act === "jam" && !C.flakOf(d, x.s, C.CITIES.find((c) => c[0] === city).slice(1, 3), e.km).length ? "There is no anti-air to switch off there. Pick another city." : "";
}
export const dialog = `<dialog id="sfD" class="dlgb" aria-labelledby="sfDt"></dialog>`;
export function mount(ctx) {
  const el = document.getElementById("sfD"); ctx.u.sf = null;
  el.addEventListener("close", () => {
    if (ctx.u.sf) { ctx.u.sf = null; ctx.redraw(); }
    /* the button that opened it may have been replaced by the next one: the focus goes there, not to the top of the page */
    const a = document.activeElement; if (a === document.body || !a.isConnected || el.contains(a)) { const b = document.querySelector('#page [data-act="sf.use"], #page [data-act="sf.make"], #page [data-act="frc.ed"][aria-expanded="true"], #page #mPick button'); if (b) b.focus(); }
  });
  /* one stop for Tab, and the arrow keys go through the list, as in every group of radio buttons */
  el.addEventListener("keydown", (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], all = step && e.target.matches('[role="radio"]') ? [...el.querySelectorAll('[role="radio"]')] : []; if (!all.length) return;
    e.preventDefault(); const t = all[(all.indexOf(e.target) + step + all.length) % all.length].dataset.t; Object.assign(ctx.u.sf, { t, err: "" }); ctx.redraw(); el.querySelector(`[data-t="${t}"]`).focus();
  });
  el.addEventListener("input", (e) => { if (e.target.id === "sfFind" && ctx.u.sf) { ctx.u.sf.find = e.target.value; ctx.redraw(); } });
}
/* keeps the pop-up in step with the game. The browser's own dialog holds the focus inside, closes on Escape and gives the focus back */
export function draw(ctx) {
  const el = document.getElementById("sfD"); if (!el) return; const q = ctx.u.sf ? now(ctx) : null;
  if (!q) { ctx.u.sf = null; if (el.open) el.close(); return; }
  fill(el, q.S.step === "make" ? makeBox(q) : q.S.step === "bomb" ? bombBox(ctx, q) : useBox(ctx, q));
  if (!el.open) { el.showModal(); const f = el.querySelector(q.S.step === "bomb" ? "[data-cancel]" : '[role="radio"],[role="checkbox"],select,[data-act="sf.go"]'); if (f) f.focus(); }
}
const tell = (ctx, text) => { ctx.u.sf.err = text; ctx.redraw(); };
/* send it, and say what happened. force: only when an administrator goes past the cap on special forces */
async function use(ctx, id, more) {
  const a = Object.assign({ op: "sf.use", id }, more); let r = await ctx.act(a);
  if (!r.ok && r.error === "sf-cap" && ctx.admin() && confirm(errText(r.error) + "\n\nDo it anyway, as an administrator?")) r = await ctx.act(Object.assign({ force: true }, a));
  if (r.ok) toast(ctx.doc.log[0].x); return r;
}
/* the click on the map that says where they land, or where the bomb goes off */
export async function land(ctx, lon, lat) {
  const L = ctx.u.land, x = L && ctx.doc.units.find((v) => v.id === L.id), e = x && entryOf(ctx, x); Object.assign(ctx.u, { placing: false }); if (!e) return ctx.redraw();
  if (e.act === "blast") { if (!C.solid([lon, lat])) { toast(errText("sf-land"), true); ctx.u.placing = "sf"; } else ctx.u.sf = { id: x.id, step: "bomb", ids: [], at: [lon, lat], err: "" }; return ctx.redraw(); }
  const r = await use(ctx, x.id, { lon, lat, ids: L.ids }); if (!r.ok && ["sf-land", "peaks", "place"].includes(r.error)) ctx.u.placing = "sf"; ctx.redraw();
}
export const landing = (ctx) => { const L = ctx.u.land, x = L && ctx.doc.units.find((v) => v.id === L.id), e = x && entryOf(ctx, x); return !e ? "" : e.act === "blast" ? `Click where ${x.name} sets off the bomb` : `Click where ${x.name}${L.ids.length ? " and " + plural(L.ids.length, "tank unit") : ""} should land`; };
/* the circle on the map while the last question is open */
export const circle = (ctx) => { const S = ctx.u.sf, x = S && S.at && ctx.doc.units.find((v) => v.id === S.id), e = x && entryOf(ctx, x); return e ? { lon: S.at[0], lat: S.at[1], km: e.km } : null; };
export const change = { "sf.city": (f, ctx) => { if (!ctx.u.sf) return; Object.assign(ctx.u.sf, { city: f.value, err: "" }); ctx.redraw(); } };
export const click = {
  "sf.make": (b, ctx) => { ctx.u.sf = { id: b.dataset.id, step: "make", t: "", ids: [], err: "" }; ctx.redraw(); },
  "sf.use": (b, ctx) => { ctx.u.sf = { id: b.dataset.id, step: "use", ids: [], city: "", err: "" }; ctx.redraw(); },
  "sf.close": (b, ctx) => { ctx.u.sf = null; ctx.redraw(); },
  "sf.pick": (b, ctx) => { Object.assign(ctx.u.sf, { t: b.dataset.t, err: "" }); ctx.redraw(); },
  "sf.tick": (b, ctx) => {
    const q = now(ctx), id = b.dataset.u; if (!q) return; const on = q.ids.includes(id), one = q.e.n === 1;
    if (!on && !one && q.ids.length >= q.e.n) return tell(ctx, `${q.e.n} at most. Untick one first.`);
    Object.assign(q.S, { ids: on ? q.ids.filter((i) => i !== id) : one ? [id] : q.ids.concat(id), err: "" }); ctx.redraw();
  },
  "sf.again": (b, ctx) => { Object.assign(ctx.u, { sf: null, placing: "sf" }); ctx.redraw(); },
  "sf.go": async (b, ctx) => {
    const q = now(ctx); if (!q) return ctx.redraw(); const { S, d, x, e } = q; let r;
    if (S.step === "make") {
      const p = q.list.find((v) => v.id === S.t); if (!p) return tell(ctx, "Pick a specialization first."); if (p.cost > d.tok[x.s]) return tell(ctx, `This side has ${plural(d.tok[x.s], "token")}, and ${p.name} costs ${p.cost}.`);
      r = await ctx.act({ op: "sf.make", id: x.id, t: p.id }); if (r.ok) toast(ctx.doc.log[0].x);
    } else if (S.step === "bomb") r = await use(ctx, x.id, { lon: S.at[0], lat: S.at[1] });
    else {
      const stop = lacks(q); if (stop) return tell(ctx, stop);
      /* the place is picked with a click on the map, on whichever page the pop-up was opened */
      if (e.at === "land") { const m = ctx.ui.map = ctx.ui.map || {}; ctx.u.sf = null; ctx.redraw(); Object.assign(m, { land: { id: x.id, ids: q.ids }, placing: "sf", hold: null, tool: "" }); return ctx.name === "map" ? ctx.redraw() : ctx.go("map"); }
      r = await use(ctx, x.id, Object.assign({ ids: q.ids }, e.at === "city" ? { city: q.city } : {}));
    }
    if (r.ok) { if (ctx.u.sf === S) ctx.u.sf = null; ctx.redraw(); } else if (ctx.u.sf === S) tell(ctx, errText(r.error));
  }
};
