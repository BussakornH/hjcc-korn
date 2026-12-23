/* Map page: units on the left, the war map beside them, today along the bottom. */
import { esc, ic, I, sym, cls, fill, toast, plural } from "../ui.js";
import { createMap } from "../map.js";
import { shapes, landAt, landText } from "../ground.js";
import { PROVINCES } from "../geo.js";
import { unitRow, strength, troops, timeline, spot, cutNote } from "../parts.js";
const C = window.Core;
let map = null;

function units(ctx) {
  const u = ctx.u, d = ctx.doc;
  return d.units.filter((x) => x.lon != null && (u.f === "r" || u.f === "b" ? x.s === u.f : true));
}
/* units not on the map yet, ready to be dragged onto it; a type with several also has one handle for all of them */
function waiting(ctx) {
  const off = ctx.doc.units.filter((x) => x.lon == null), held = new Set(ctx.u.placing === "hold" ? ctx.u.hold : []);
  const card = (ids, s, k, title, note) => `<button type="button" class="row grab" draggable="true" data-act="map.hold" data-ids="${esc(ids.join(" "))}" aria-pressed="${ids.every((i) => held.has(i))}">${sym(s, k, 26)}<span class="t"><span class="wrap" style="display:block">${esc(title)}</span><span class="meta" style="display:block">${esc(note)}</span></span></button>`;
  const side = (s) => {
    const mine = off.filter((x) => x.s === s); if (!mine.length) return "";
    return `<h3 class="sub">${esc(C.SIDES[s].name)}</h3>` + [...new Set(mine.map((x) => x.k))].map((k) => {
      const g = mine.filter((x) => x.k === k), kind = C.KIND[k].name;
      return (g.length > 1 ? card(g.map((x) => x.id), s, k, "All " + g.length + " " + kind.toLowerCase(), "Drag to place them together") : "") + g.map((x) => card([x.id], s, k, x.name, kind)).join("");
    }).join("");
  };
  return `<div class="sc">${off.length ? `<p class="pad hint" style="border-bottom:1px solid var(--ln)">Drag a unit onto the map. Or click it, then click the map.</p>${side("r")}${side("b")}` : `<p class="empty">Nothing waiting. New units from the <a href="#forces" style="text-decoration:underline">Forces</a> page land here.</p>`}</div>`;
}
/* the ground: what the last Reaction asks the chairs to decide, then who holds which city and how much of each province */
const SHORT = { r: "Pact", b: "UN" };
function question(d, i) {
  const S = C.SIDES[i.s].name, m = C.outcome(d, i), o = C.other(i.s), us = i.units ? d.units.filter((x) => i.units.includes(x.id)) : [];
  const [title, text, yes, no] = i.t === "take" ? [
    "Capture " + i.city + "?", S + " units have stood there unopposed since Reaction " + ((d.siege[i.city] || {}).turn || "?") + ". " + C.SIDES[o].name + " meter " + d.meter[o] + "% to " + m[o] + "%, " + S + " " + d.meter[i.s] + "% to " + m[i.s] + "%.", "Capture " + i.city, "Leave it"
  ] : i.t === "cut" ? [
    plural(us.length, "unit") + " cut off near " + i.place, S + ": " + us.map((x) => x.name).join(", ") + ". " + (i.n > 1 ? "Second Reaction in a row: they attack at half." : "First Reaction: they can only move by fighting their way out."), "Mark cut off", "Leave them"
  ] : [
    plural(us.length, "unit") + " surrender near " + i.place + "?", S + ": " + us.map((x) => x.name).join(", ") + ". Third Reaction in a row without supply. They leave the map, and the meter goes from " + d.meter[i.s] + "% to " + m[i.s] + "%.", "Accept surrender", "Leave them"
  ];
  return `<div class="pad" style="border-bottom:1px solid var(--ln)"><h4 class="wrap" style="font-size:14px;margin:0 0 4px">${esc(title)}</h4><p class="hint wrap" style="margin-bottom:10px">${esc(text)}</p><div class="cols2"><button type="button" class="bt sm" data-act="map.yes" data-id="${esc(i.id)}">${esc(yes)}</button><button type="button" class="bt sm" data-act="map.no" data-id="${esc(i.id)}" aria-label="${esc(no + ": " + title)}">${esc(no)}</button></div></div>`;
}
function ground(ctx) {
  const d = ctx.doc, share = shapes(d).share, city = (n) => {
    const hot = d.siege[n], to = C.other(d.held[n]), note = hot ? `<strong class="amb">Contested since Reaction ${hot.turn}</strong>` : [C.CITY[n].cap ? "Capital" : "", C.CITY[n].port ? "Port" : ""].filter(Boolean).join(", "), open = ctx.u.city === n;
    return `<button type="button" class="row" data-act="map.city" data-c="${esc(n)}" aria-expanded="${open}"><span class="t">${esc(n)}</span><span class="meta" style="text-align:right">${note}</span></button>${open ? `<div style="padding:8px 16px 12px;border-bottom:1px solid var(--ln);background:var(--b2)"><button type="button" class="bt sm" style="width:100%" data-act="map.give" data-c="${esc(n)}" data-s="${to}">Hand over to the ${esc(C.SIDES[to].name)}</button></div>` : ""}`;
  };
  const side = (s) => { const mine = Object.keys(C.CITY).filter((n) => d.held[n] === s); return `<h3 class="sub">${esc(C.SIDES[s].name)}, ${mine.length === 1 ? "1 city" : mine.length + " cities"}</h3>${mine.map(city).join("")}`; };
  const prov = (k) => { const p = share[k]; return `<button type="button" class="row" data-act="map.prov" data-p="${k}"><span class="t"><span style="display:flex;justify-content:space-between;gap:8px"><span>${esc(PROVINCES[k].name)}</span><span class="meta ${cls(p.s)}">${p.s ? SHORT[p.s] : "Contested"}</span></span><span class="share" role="img" aria-label="Pact ${p.r} percent, UN ${p.b} percent" title="Pact ${p.r}%, UN ${p.b}%"><i style="width:${p.r}%"></i></span></span></button>`; };
  const order = Object.keys(PROVINCES).sort((a, b) => (share[a].s ? 1 : 0) - (share[b].s ? 1 : 0));
  return `<div class="sc">${d.check.length ? `<h3 class="sub">Waiting for you</h3>${d.check.map((i) => question(d, i)).join("")}` : ""}${side("r")}${side("b")}<h3 class="sub">Provinces</h3>${order.map(prov).join("")}<p class="pad hint">The ground follows the units: one that enters enemy ground takes 20 km around it and a strip along its way. Cities change hands by decision, after two Reactions in a row.</p></div>`;
}
const right = (ctx) => {
  const d = ctx.doc, t = ctx.u.tab || "place", off = d.units.filter((x) => x.lon == null).length, tab = (k, name, n) => `<button type="button" data-act="map.tab" data-t="${k}" aria-pressed="${t === k}">${name}${n ? ` <span class="num">${n}</span>` : ""}</button>`;
  return `<div style="flex:none;padding:8px 12px;border-bottom:1px solid var(--ln)"><h2 class="vh">Units to place, and who holds the ground</h2><div class="seg" role="group" aria-label="Show">${tab("place", "To place", off)}${tab("ground", "Ground", d.check.length)}</div></div>${t === "ground" ? ground(ctx) : waiting(ctx)}`;
};
/* tracing supply takes a few milliseconds, so it is done once for each version of the game */
let traced = { doc: null };
const cutNow = (d) => (traced.doc === d ? traced : (traced = { doc: d, set: C.cutOff(d) })).set;
const inBattle = (d, x) => d.battles.some((b) => b.open && b.u.some((q) => q.id === x.id));
/* a unit's supply in words, and whether being cut off holds it in place */
function supply(d, x) {
  if (x.lon == null || !C.isLand(x)) return { text: "", stuck: false };
  const now = cutNow(d).has(x.id);
  return { text: now ? (x.cut ? "Cut off, " + plural(x.cut, "Reaction") : "Cut off, counts from the next Reaction") : x.cut ? "Open again" : "Open", now, stuck: !!(now && x.cut && !inBattle(d, x)) };
}
/* put units down; the ones that were waiting stay unpicked, so the next can follow */
async function put(ctx, ids, lon, lat) { Object.assign(ctx.u, { placing: false, hold: null }); await ctx.act({ op: "unit.move", ids, lon, lat }); ctx.redraw(); }
/* the others of the same side and type standing with this one: they share its marker on the map */
const beside = (d, u) => u.lon == null ? [] : d.units.filter((x) => x.lon != null && x.id !== u.id && x.s === u.s && x.k === u.k && C.km([x.lon, x.lat], [u.lon, u.lat]) < 15);
function left(ctx) {
  const d = ctx.doc, u = ctx.u, sel = d.units.find((x) => x.id === u.sel);
  if (!sel) {
    const list = units(ctx), f = u.f || "a";
    return `<div class="hd"><h1>Units on the map</h1><span class="mut num" title="units">${list.length}</span></div>
<div style="padding:12px 16px;border-bottom:1px solid var(--ln)"><div class="seg" role="group" aria-label="Show units of"><button type="button" data-act="map.f" data-f="a" aria-pressed="${f === "a"}">All</button><button type="button" data-act="map.f" data-f="r" aria-pressed="${f === "r"}">Pact</button><button type="button" data-act="map.f" data-f="b" aria-pressed="${f === "b"}">UN</button></div></div>
<div class="sc">${list.length ? ["r", "b"].map((s) => { const mine = list.filter((x) => x.s === s); return mine.length ? `<h2 class="sub">${esc(C.SIDES[s].name)}</h2>${mine.map((x) => unitRow(x, "map.pick")).join("")}` : ""; }).join("") : `<p class="empty">No units on the map yet. Add them on the <a href="#forces" style="text-decoration:underline">Forces</a> page, then drag them in from the right.</p>`}</div>`;
  }
  const K = C.KIND[sel.k], mates = beside(d, sel);
  const open = d.battles.filter((b) => b.open), inB = open.filter((b) => b.u.some((q) => q.id === sel.id));
  const off = sel.lon == null, fixed = !off && sel.k === "aa" && !ctx.admin(), sup = supply(d, sel), held = sup.stuck && !ctx.admin(), land = off ? null : landAt(sel.lon, sel.lat), key = "rn_" + sel.id;
  return `<div class="hd" style="justify-content:flex-start;padding-left:8px"><button type="button" class="bt sq" style="border-color:transparent" aria-label="Back to all units" data-act="map.pick" data-id="">${ic(I.back)}</button><h1 class="wrap">${esc(sel.name)}</h1></div>
<div class="sc"><div class="pad" style="display:flex;align-items:center;gap:14px;border-bottom:1px solid var(--ln)">${sym(sel.s, sel.k, 44)}<div><strong class="${cls(sel.s)}">${esc(C.SIDES[sel.s].name)}</strong><div class="meta">${esc(K.name)}, ${esc(spot(sel).replace(/^At /, "at "))}${cutNote(sel)}</div></div></div>
<form class="pad" autocomplete="off" style="border-bottom:1px solid var(--ln)"><label class="fld" style="margin:0 0 8px"><span>Name</span><input id="rn" class="in" data-k="${key}" maxlength="${C.NAME_MAX}" value="${esc(u[key] == null ? sel.name : u[key])}"></label><button type="submit" class="bt sm" data-act="map.rename">Save name</button></form>
<dl class="kv pad"><div><dt>Strength</dt><dd class="num">${strength(d, sel)}</dd></div><div><dt>Attack</dt><dd class="num">${C.attackOf(d, sel)}</dd></div><div style="grid-column:1/-1"><dt>Size</dt><dd class="num">${esc(troops(d, sel))}</dd></div>${sel.lon == null ? "" : `<div><dt>Position</dt><dd class="num">${sel.lat.toFixed(2)}°N ${sel.lon.toFixed(2)}°E</dd></div>`}${land ? `<div><dt>Terrain</dt><dd>${esc(landText(land))}</dd></div><div><dt>Province</dt><dd>${esc(land.province)}</dd></div>` : ""}${sup.text ? `<div><dt>Supply</dt><dd class="${sup.now ? "amb" : ""}">${esc(sup.text)}</dd></div>` : ""}</dl>
${K.note ? `<p class="pad hint" style="padding-top:0">${esc(K.note)}</p>` : ""}
<div class="pad" style="border-top:1px solid var(--ln);display:grid;gap:8px">
${sup.stuck ? `<p class="hint">Cut off from supply: it can only move while it is in a battle, to fight its way out.${ctx.admin() ? " As an administrator you can still move it." : ""}</p>` : ""}${fixed ? `<p class="hint">Anti-aircraft units cannot move.</p>` : held ? "" : `<button type="button" class="bt ${u.placing === "one" ? "go" : ""}" data-act="map.move" data-w="one">${u.placing === "one" ? "Click the map where it goes" : off ? "Place on the map" : "Move"}</button>${mates.length ? `<button type="button" class="bt ${u.placing === "all" ? "go" : ""}" data-act="map.move" data-w="all">${u.placing === "all" ? "Click the map where they go" : "Move all " + (mates.length + 1) + " together"}</button>` : ""}<p class="hint" style="margin-top:-2px">${mates.length ? "Dragging the marker moves all " + (mates.length + 1) + "." : off ? "Or drag it in from the panel on the right." : "Or drag it on the map."}</p>`}
${off ? "" : inB.length ? inB.map((b) => `<a class="bt" href="#combat?${esc(b.id)}">Open the battle near ${esc(b.place)}</a>`).join("") : `<button type="button" class="bt" data-act="map.fight">Start a battle here</button>${open.map((b) => `<button type="button" class="bt" data-act="map.join" data-b="${esc(b.id)}">Add to the battle near ${esc(b.place)}</button>`).join("")}`}
${sel.k === "militia" ? `<button type="button" class="bt" data-act="map.train">Train into infantry (${C.TRAIN_COST} tokens)</button>` : ""}
</div>
${mates.length ? `<h2 class="sub">Also at this spot, ${plural(mates.length, "unit")}</h2>${mates.map((x) => unitRow(x, "map.pick")).join("")}` : ""}
${inB.length ? "" : `<div class="pad"><button type="button" class="bt warnb" style="width:100%" data-act="map.remove">Remove from the game</button></div>`}
</div>`;
}
function mapState(ctx) {
  const d = ctx.doc, u = ctx.u, sel = u.sel && d.units.find((x) => x.id === u.sel);
  const asked = u.tab === "ground" ? d.check.flatMap((i) => i.units || []) : [];
  return { doc: d, list: units(ctx), sel: sel ? sel.id : null, ground: u.ground !== false, provinces: u.provinces !== false, terrain: u.terrain !== false, cities: u.cities !== false, units: u.units !== false, by: u.by, brush: u.brush || null, placing: !!(u.placing === "hold" ? u.hold && u.hold.length : u.placing && sel), hl: new Set(asked) };
}
function tools(ctx) {
  const u = ctx.u, on = (k) => u[k] !== false, by = u.by || "ground", many = u.placing === "all" || (u.placing === "hold" && u.hold.length > 1);
  const layer = (k, t) => `<button type="button" data-act="map.layer" data-k="${k}" aria-pressed="${on(k)}">${t}</button>`, way = (k, t) => `<button type="button" data-act="map.by" data-b="${k}" aria-pressed="${on("ground") && by === k}">${t}</button>`;
  const key = (c, t) => `<span><i class="${c}"></i>${t}</span>`;
  return `<div class="tb" style="left:12px;top:12px" role="group" aria-label="Map layers">${layer("ground", "Ground")}${layer("provinces", "Provinces")}${layer("terrain", "Terrain")}${layer("cities", "Cities")}${layer("units", "Units")}</div>
<div class="tb" style="left:12px;top:60px">${u.brush
    ? `<span style="padding:0 12px;align-self:center">Drag to give ground to</span><button type="button" data-act="map.brush" data-s="r" aria-pressed="${u.brush === "r"}">Pact</button><button type="button" data-act="map.brush" data-s="b" aria-pressed="${u.brush === "b"}">UN</button><button type="button" data-act="map.groundreset">Reset to the 38th</button><button type="button" data-act="map.brush">Finish</button>`
    : `<span style="padding:0 12px;align-self:center" class="mut">Colour by</span>${way("ground", "Front")}${way("province", "Province")}<button type="button" data-act="map.brush" data-s="r">${ic(I.pen, 16)}Paint by hand</button>`}</div>
${on("ground") ? `<div class="leg" aria-label="Map colours">${by === "province" ? key("f", "Held by the Pact") + key("f b", "Held by the UN") + key("x", "Contested") : key("f", "Pact ground") + key("f b", "UN ground") + key("h", "Pact advance") + key("h b", "UN advance") + key("x", "Contested")}</div>` : ""}
${u.placing ? `<div class="tb" style="left:50%;bottom:12px;transform:translateX(-50%);border-color:var(--act);align-items:center"><span style="padding:0 14px;white-space:nowrap">Click where ${many ? "they" : "it"} should go</span><button type="button" data-act="map.move" data-w="${u.placing}">Cancel</button></div>` : ""}`;
}

/* the picked unit, with the ones sharing its marker: what a battle starts with or takes in */
const together = (ctx) => { const x = ctx.doc.units.find((v) => v.id === ctx.u.sel); return x ? [x.id, ...beside(ctx.doc, x).map((v) => v.id)] : []; };
export default {
  title: "Map",
  mount(el, ctx) {
    el.innerHTML = `<div style="flex:1;min-height:0;display:flex"><section class="pan l" id="mL" style="width:296px" aria-label="Units"></section><div style="position:relative;flex:1;min-width:0;display:flex"><div id="mM" style="flex:1"></div><div id="mT"></div></div><section class="pan r" id="mR" style="width:264px" aria-label="Units to place, and who holds the ground"></section></div><div id="mB"></div>`;
    el.querySelector("#mR").addEventListener("dragstart", (e) => { const c = e.target.closest("[data-ids]"); if (!c) return; e.dataTransfer.setData("text/sentinel-units", c.dataset.ids); e.dataTransfer.effectAllowed = "move"; });
    const u = ctx.u; u.view = u.view || {};
    map = createMap(el.querySelector("#mM"), {
      view: u.view,
      canMove: (id) => { const x = ctx.doc.units.find((v) => v.id === id); return !!x && (x.k !== "aa" || ctx.admin()); },
      onSelect: (id) => { u.sel = id; u.placing = false; ctx.redraw(); },
      onMove: async (id, lon, lat, ids) => { u.sel = id; u.placing = false; await ctx.act({ op: "unit.move", ids, lon, lat }); ctx.redraw(); },
      onPlace: (lon, lat) => put(ctx, u.placing === "hold" ? u.hold : u.placing === "all" ? together(ctx) : [u.sel], lon, lat),
      onDrop: (ids, lon, lat) => put(ctx, ids, lon, lat),
      onPaint: async (pts, r) => { await ctx.act({ op: "ground.paint", s: u.brush, r, pts }); ctx.redraw(); }
    });
  },
  update(ctx) {
    const u = ctx.u;
    if (u.sel && !ctx.doc.units.some((x) => x.id === u.sel)) u.sel = null;
    if (u.hold) { u.hold = u.hold.filter((i) => ctx.doc.units.some((x) => x.id === i && x.lon == null)); if (!u.hold.length) Object.assign(u, { hold: null, placing: false }); }
    /* new decisions bring their panel to the front, once */
    if (ctx.doc.check.length && !u.asked) u.tab = "ground";
    u.asked = ctx.doc.check.length > 0;
    fill(document.getElementById("mL"), left(ctx));
    fill(document.getElementById("mT"), tools(ctx));
    fill(document.getElementById("mR"), right(ctx));
    fill(document.getElementById("mB"), timeline(ctx.doc, ctx.now()));
    map.update(mapState(ctx));
  },
  theme(ctx) { map.update(mapState(ctx)); },
  unmount() { if (map) map.destroy(); map = null; },
  click: {
    "map.f": (b, ctx) => { ctx.u.f = b.dataset.f; ctx.redraw(); },
    "map.pick": (b, ctx) => { ctx.u.sel = b.dataset.id || null; ctx.u.placing = false; ctx.redraw(); },
    "map.layer": (b, ctx) => { const k = b.dataset.k; ctx.u[k] = ctx.u[k] === false; ctx.redraw(); },
    "map.groundreset": (b, ctx) => { if (confirm("Set the ground back to the 38th parallel? Units keep the ground where they stand now.")) return ctx.act({ op: "ground.reset" }); },
    "map.tab": (b, ctx) => { ctx.u.tab = b.dataset.t; ctx.redraw(); },
    "map.yes": async (b, ctx) => { const r = await ctx.act({ op: "check.yes", id: b.dataset.id }); if (r.ok) toast(ctx.doc.log[0].x); },
    "map.no": async (b, ctx) => { const r = await ctx.act({ op: "check.no", id: b.dataset.id }); if (r.ok) toast("Left as it is. Asked again at the next Reaction if nothing changes."); },
    "map.city": (b, ctx) => { const n = b.dataset.c, c = C.CITIES.find((x) => x[0] === n); ctx.u.city = ctx.u.city === n ? null : n; if (ctx.u.city) map.center(c[1], c[2]); ctx.redraw(); },
    "map.prov": (b, ctx) => { const at = PROVINCES[b.dataset.p].at; map.center(at[0], at[1], Math.max(ctx.u.view.w || 0, 2600)); ctx.redraw(); },
    "map.by": (b, ctx) => { ctx.u.by = b.dataset.b; ctx.u.ground = true; ctx.redraw(); },
    "map.brush": (b, ctx) => { const s = b.dataset.s || null; Object.assign(ctx.u, { brush: s, placing: false, hold: null, ground: s ? true : ctx.u.ground, by: s ? "ground" : ctx.u.by }); ctx.redraw(); },
    "map.give": async (b, ctx) => { const r = await ctx.act({ op: "city.set", city: b.dataset.c, s: b.dataset.s }); if (r.ok) toast(b.dataset.c + " handed over. Undo is in the top bar."); },
    "map.hold": (b, ctx) => { const ids = b.dataset.ids.split(" "), same = ctx.u.placing === "hold" && ctx.u.hold.join(" ") === b.dataset.ids; Object.assign(ctx.u, { sel: null, hold: same ? null : ids, placing: same ? false : "hold" }); ctx.redraw(); },
    "map.move": (b, ctx) => { ctx.u.placing = ctx.u.placing === b.dataset.w ? false : b.dataset.w; ctx.redraw(); },
    "map.fight": async (b, ctx) => { const r = await ctx.act({ op: "battle.open", units: together(ctx) }); if (r.ok) ctx.go("combat?" + r.made); },
    "map.join": async (b, ctx) => { const r = await ctx.act({ op: "battle.set", id: b.dataset.b, add: together(ctx) }); if (r.ok) toast("Added to the battle"); },
    "map.rename": async (b, ctx) => { const x = ctx.doc.units.find((v) => v.id === ctx.u.sel); if (!x) return; const key = "rn_" + x.id; const r = await ctx.act({ op: "unit.rename", id: x.id, name: ctx.u[key] == null ? x.name : ctx.u[key] }); if (r.ok) { delete ctx.u[key]; ctx.redraw(); toast("Name saved"); } },
    "map.train": async (b, ctx) => { const r = await ctx.act({ op: "unit.train", id: ctx.u.sel }); if (r.ok) toast("Trained into infantry"); },
    "map.remove": async (b, ctx) => { const x = ctx.doc.units.find((v) => v.id === ctx.u.sel); if (!x || !confirm("Remove " + x.name + " from the game?")) return; const r = await ctx.act({ op: "unit.remove", id: x.id }); if (r.ok) { ctx.u.sel = null; ctx.redraw(); toast(x.name + " removed. Undo is in the top bar."); } }
  }
};
