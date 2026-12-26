/* Map page. Pattern: split pane. Units, or the ones picked, on the left; the war map with its tools above it; on the right, only when there is
   something in it or a chair opens it, the units to place and who holds the ground. */
import { esc, ic, I, sym, cls, fill, toast, plural, num, errText } from "../ui.js";
import { createMap, keyOf } from "../map.js";
import { shapes, landAt, landText } from "../ground.js";
import { PROVINCES } from "../geo.js";
import { strength, troops, spot, place, stateNote, hpBar, toPlace, cargoNote, sizeNote } from "../parts.js";
import * as SF from "../special.js";
const C = window.Core;
let map = null, now = null;

/* the Pact and UN buttons shorten the list only: the map always shows every unit */
const onMap = (d) => d.units.filter((x) => x.lon != null), listed = (ctx) => { const f = ctx.u.f; return onMap(ctx.doc).filter((x) => (f === "r" || f === "b" ? x.s === f : true)); };
const picked = (ctx) => (ctx.u.picks || []).map((id) => ctx.doc.units.find((x) => x.id === id)).filter(Boolean);
/* Two ways to pick. tick: put units among the picked ones, or take them out if all of them were in; the list stays. show: open one unit's own panel (no id: back to the list). */
function tick(ctx, ids) {
  const u = ctx.u, was = u.picks || [], able = ids.filter((i) => ctx.doc.units.some((x) => x.id === i && x.lon != null)); if (!able.length) return;
  Object.assign(u, { picks: able.every((i) => was.includes(i)) ? was.filter((i) => !able.includes(i)) : [...new Set(was.concat(able))], open: null, placing: false, hold: null });
  if ((u.f === "r" || u.f === "b") && u.picks.some((i) => ctx.doc.units.some((x) => x.id === i && x.s !== u.f))) u.f = "a";   /* what is selected is always in the list */
}
const show = (ctx, id) => Object.assign(ctx.u, { picks: id ? [id] : [], open: id || null, placing: false, hold: null });
const rowOf = (id) => document.querySelector('#mL [data-act="map.tick"][data-id="' + CSS.escape(id || "") + '"]');
/* "32 km NE of Seoul": short enough for one line in a list */
const SHORTER = { northeast: "NE", northwest: "NW", southeast: "SE", southwest: "SW", north: "N", south: "S", east: "E", west: "W" };
const near = (d, x) => place(d, x).replace(/\b(northeast|northwest|southeast|southwest|north|south|east|west)\b/, (w) => SHORTER[w]);
const box = (on) => `<span class="box">${on ? ic(I.yes, 14, 2.5) : ""}</span>`;
/* one unit in a list: what it is (unless its name says so), where, and what is left of it. on: whether it is ticked; without it a click opens the unit */
function line(ctx, x, on) {
  const d = ctx.doc, p = C.percent(d, x), kind = C.KIND[x.k].name, where = near(d, x).replace(/^At /, "at ").replace(/^Aboard/, "aboard"), says = x.name.toLowerCase().startsWith(kind.toLowerCase()) ? where : where + ", " + kind.toLowerCase(), ticks = on != null, state = x.cut ? "Cut off" : C.off(d, x) ? "Switched off" : C.hushed(d, x) ? "Anti-air off" : C.ghost(x) ? "Hidden" : x.up ? "Surfaced" : "";
  return `<button type="button" class="ul" ${ticks ? `role="checkbox" aria-checked="${on}" data-act="map.tick"` : `data-act="map.open"`} data-id="${esc(x.id)}" title="${esc(x.name + ", " + SF.kindOf(ctx, x) + ", " + spot(x) + stateNote(d, x))}">${ticks ? box(on) : ""}${SF.mark(ctx, x, 24)}<span class="t"><span class="cutt">${esc(x.name)}</span><span class="meta cutt">${(state ? `<strong class="${x.cut || C.off(d, x) || C.hushed(d, x) ? "amb" : ""}">${state}</strong>, ` : "") + esc(state ? says : says[0].toUpperCase() + says.slice(1))}</span></span><span class="lft${p < 100 ? "" : " full"}" title="Strength ${esc(strength(d, x))}"><span class="num">${C.hpOf(d, x)}</span>${hpBar(x.s, p)}</span></button>`;
}
/* units not on the map yet: tick them and click the map, or drag them onto it. Several of one type have one row for all of them, and one each */
function waiting(ctx) {
  const off = ctx.doc.units.filter(toPlace), load = (x) => cargoNote(ctx.doc, x).slice(2).replace(/^c/, "C"), held = new Set(ctx.u.placing === "hold" ? ctx.u.hold : []), open = ctx.u.each || {};
  const card = (ids, s, k, title, note, c, x) => `<button type="button" class="row grab ${c || ""}" draggable="true" role="checkbox" data-act="map.hold" data-ids="${esc(ids.join(" "))}" aria-checked="${ids.every((i) => held.has(i))}">${box(ids.every((i) => held.has(i)))}${x ? SF.mark(ctx, x, 24) : sym(s, k, 24)}<span class="t"><span class="wrap" style="display:block">${esc(title)}</span>${note ? `<span class="meta" style="display:block">${esc(note)}</span>` : ""}</span></button>`;
  const side = (s) => {
    const mine = off.filter((x) => x.s === s); if (!mine.length) return "";
    return `<h3 class="sub">${esc(C.SIDES[s].name)}</h3>` + [...new Set(mine.map((x) => x.k))].map((k) => {
      const g = mine.filter((x) => x.k === k), kind = C.KIND[k].name, one = s + k, show = open[one] == null ? g.length < 5 : open[one];
      return g.length < 2 ? card([g[0].id], s, k, g[0].name, [g[0].name.startsWith(kind) ? "" : kind, load(g[0])].filter(Boolean).join(". "), "", g[0]) : card(g.map((x) => x.id), s, k, "All " + g.length + " " + kind.toLowerCase(), "They line up where you drop them") + (g.length < 5 ? "" : `<button type="button" class="row lnk" data-act="map.each" data-g="${one}" aria-expanded="${show}">${show ? "Hide the single units" : "Place them one by one"}</button>`) + (show ? g.map((x) => card([x.id], s, k, x.name, load(x), "kid", x)).join("") : "");
    }).join("");
  };
  return `<div class="sc">${off.length ? `<p class="pad hint" style="border-bottom:1px solid var(--ln)">Click the units you want, then click the map. Or drag them there.</p>${side("r")}${side("b")}` : `<p class="empty">Nothing waiting. New units from the <a href="#forces" style="text-decoration:underline">Forces</a> page land here.</p>`}</div>`;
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
  const d = ctx.doc, share = shapes(d).share, shut = d.closed.filter((c) => c.turn >= d.turn), city = (n) => {
    const hot = d.siege[n], to = C.other(d.held[n]), note = hot ? `<strong class="amb">Contested since Reaction ${hot.turn}</strong>` : [C.CITY[n].cap ? "Capital" : "", C.CITY[n].port ? "Port" : ""].filter(Boolean).join(", "), open = ctx.u.city === n;
    return `<button type="button" class="row low" data-act="map.city" data-c="${esc(n)}" aria-expanded="${open}"><span class="t">${esc(n)}</span><span class="meta" style="text-align:right">${note}</span></button>${open ? `<div style="padding:8px 16px 12px;border-bottom:1px solid var(--ln);background:var(--b2)"><button type="button" class="bt sm" style="width:100%" data-act="map.give" data-c="${esc(n)}" data-s="${to}">Hand over to the ${esc(C.SIDES[to].name)}</button></div>` : ""}`;
  };
  const side = (s) => { const mine = Object.keys(C.CITY).filter((n) => d.held[n] === s); return `<h3 class="sub">${esc(C.SIDES[s].name)}, ${mine.length === 1 ? "1 city" : mine.length + " cities"}</h3>${mine.map(city).join("")}`; };
  const prov = (k) => { const p = share[k]; return `<button type="button" class="row low" data-act="map.prov" data-p="${k}"><span class="t"><span style="display:flex;justify-content:space-between;gap:8px"><span>${esc(PROVINCES[k].name)}</span><span class="meta ${cls(p.s)}">${p.s ? SHORT[p.s] : "Contested"}</span></span><span class="share" role="img" aria-label="Pact ${p.r} percent, UN ${p.b} percent" title="Pact ${p.r}%, UN ${p.b}%"><i style="width:${p.r}%"></i></span></span></button>`; };
  const order = Object.keys(PROVINCES).sort((a, b) => (share[a].s ? 1 : 0) - (share[b].s ? 1 : 0));
  return `<div class="sc">${d.check.length ? `<h3 class="sub">Waiting for you</h3>${d.check.map((i) => question(d, i)).join("")}` : ""}${shut.length ? `<h3 class="sub">Closed by sabotage</h3>${shut.map((c) => `<p class="row low"><span class="t">${esc(c.n)}</span><span class="meta">no ${SHORT[c.s]} supply ${c.turn === d.turn ? "this turn" : "in turn " + c.turn}</span></p>`).join("")}` : ""}<h3 class="sub">Provinces</h3>${order.map(prov).join("")}${side("r")}${side("b")}<p class="pad hint">A unit that enters enemy ground takes 20 km around it and a strip along its way. Yellow ground is contested: land units of both sides stand within 20 km, or a city has only enemy land units close by. Cities change hands by decision, after two Reactions in a row.</p></div>`;
}
const right = (ctx) => {
  const t = ctx.u.tab; if (!t) return "";
  return `<div class="hd"><h2>${t === "ground" ? "Who holds the ground" : "Units to place"}</h2><button type="button" class="bt sq" data-act="map.tab" data-t="${t}" data-x="1" aria-label="Close this panel" title="Close">${ic(I.no)}</button></div>${t === "ground" ? ground(ctx) : waiting(ctx)}`;
};
/* Moves. Beyond what the rules allow only an administrator can go, and is asked first */
const LIMITS = ["range", "water", "peaks", "load-far", "out", "sf-cap"];
async function go(ctx, a) {
  const r = await ctx.act(a); if (r.ok || !ctx.admin() || !LIMITS.includes(r.error)) return r;
  return confirm(errText(r.error) + "\n\nDo it anyway, as an administrator?") ? ctx.act(Object.assign({ force: true }, a)) : r;
}
const still = (d, x) => C.reach(d, x), moveText = (d, x) => (!C.range(x.k) ? "Cannot move" : still(d, x) === Infinity ? num(C.range(x.k)) + " km a turn, free until Deliberation 1" : num(still(d, x)) + " of " + num(C.range(x.k)) + " km left");
/* how far one full turn takes it over each kind of ground, for the panel of one unit */
const perTurn = (k) => { const K = C.KIND[k], P = C.PACE[C.paceOf(k)], r = C.range(k), far = (c) => num(Math.round(r / P[c] / 5) * 5); return !r ? "" : K.dom === "air" ? "" : K.dom === "sea" ? "Water only, around the coast" : `Plains ${far("p")} km, hills ${far("h")} km, mountains ${far("m")} km, high peaks ${P.x ? far("x") + " km" : "closed"}. A big river costs ${C.RIVER_KM} km.`; };
/* who can get on: the same side, the right kind, close enough, and carrying nobody */
const boarders = (d, c) => d.units.filter((v) => v.s === c.s && v.id !== c.id && v.lon != null && !v.on && C.sizeIn(c.k, v.k) && !C.cargo(d, v.id).length && C.km([v.lon, v.lat], [c.lon, c.lat]) <= C.LOAD_KM);
function holdBox(ctx, x) {
  const d = ctx.doc, h = C.KIND[x.k].hold; if (!h) return "";
  const on = C.cargo(d, x.id), beside = boarders(d, x), used = C.spaceUsed(d, x), room = h.n - used, by = beside.filter((v) => C.sizeIn(x.k, v.k) <= room), what = h.dom === "land" ? "land unit" : "plane";
  return `<div class="sub" style="display:flex;justify-content:space-between;align-items:baseline"><h2 style="font-size:14px">On board, ${used} of ${h.n} spaces</h2>${on.length ? `<button type="button" class="lnk" data-act="map.unload" data-id="${esc(x.id)}">Unload all</button>` : ""}</div>${on.map((v) => line(ctx, v)).join("")}
${by.length ? by.map((v) => `<button type="button" class="row low" data-act="map.load" data-id="${esc(x.id)}" data-u="${esc(v.id)}">${SF.mark(ctx, v, 20)}<span class="t cutt">Load ${esc(v.name)}</span><span class="meta num">${[sizeNote(x.k, v.k), Math.round(C.km([v.lon, v.lat], [x.lon, x.lat])) + " km"].filter(Boolean).join(", ")}</span></button>`).join("") : `<p class="pad hint" style="border-bottom:1px solid var(--ln)">${room <= 0 ? "Full. Unload to make room." : beside.length ? `${plural(room, "space")} free, too few for the ${what}s close by. Unload to make room.` : `${plural(room, "space")} free. Bring a ${what} within ${C.LOAD_KM} km to load it.`}</p>`}`;
}
/* tracing supply takes a few milliseconds, so it is done once for each version of the game */
let traced = { doc: null };
const cutNow = (d) => (traced.doc === d ? traced : (traced = { doc: d, set: C.cutOff(d) })).set;
/* a unit's supply in words, and whether being cut off holds it in place */
function supply(d, x) {
  if (x.lon == null || !C.isLand(x)) return { text: "", stuck: false };
  const now = cutNow(d).has(x.id);
  return { text: now ? (x.cut ? "Cut off, " + plural(x.cut, "Reaction") : "Cut off, counts from the next Reaction") : x.cut ? "Open again" : "Open", now, stuck: !!(now && x.cut && !d.combat.u.includes(x.id)) };
}
/* put units down; the ones that were waiting stay unpicked, so the next can follow */
async function put(ctx, ids, lon, lat) { Object.assign(ctx.u, { placing: false, hold: null }); await go(ctx, { op: "unit.move", ids, lon, lat }); ctx.redraw(); }
function listing(ctx) {
  const d = ctx.doc, list = listed(ctx), f = ctx.u.f || "a", by = (k, t) => `<button type="button" data-act="map.f" data-f="${k}" aria-pressed="${f === k}">${t}</button>`, on = new Set(ctx.u.picks);
  const side = (s) => {
    const mine = list.filter((x) => x.s === s), all = mine.every((x) => on.has(x.id));
    return mine.length ? `<div class="sub" style="display:flex;justify-content:space-between;align-items:baseline"><h2 style="font-size:14px" class="${cls(s)}">${esc(C.SIDES[s].name)}</h2>${mine.length > 1 ? `<button type="button" class="lnk" data-act="map.all" data-s="${s}">${all ? "Unselect" : "Select"} all ${mine.length}</button>` : ""}</div>${mine.map((x) => line(ctx, x, on.has(x.id))).join("")}` : "";
  };
  return `<div class="hd"><h1>Units on the map</h1><span class="mut num">${list.length}</span></div>
<div style="padding:10px 16px;border-bottom:1px solid var(--ln)"><div class="seg" role="group" aria-label="Show units of">${by("a", "All")}${by("r", "Pact")}${by("b", "UN")}</div></div>
<div class="sc">${list.length ? side("r") + side("b") : `<p class="empty">${onMap(d).length ? `No ${f === "r" ? "Pact" : "UN"} units on the map.` : d.units.length ? `No units on the map yet. Press To place above the map, then drag them in.` : `No units yet. Add them on the <a href="#forces" style="text-decoration:underline">Forces</a> page, then place them here.`}</p>`}</div>${list.length || on.size ? foot(ctx, picked(ctx)) : ""}`;
}
/* ticks the picked units on Combat, with the enemies close by, and goes there */
const fightBtn = `<button type="button" class="bt" data-act="map.fight" title="Ticks them on the Combat page, with the enemies close by">Fight</button>`;
/* under the list: how many are ticked and what they can do */
function foot(ctx, us) {
  if (!us.length) return `<div class="ft"><p class="hint">Click units here to select them. Click one on the map to open it.</p></div>`;
  const d = ctx.doc, going = ctx.u.placing === "picks", n = us.length, one = n < 2, sum = (f) => us.reduce((t, x) => t + f(d, x), 0), of = (s) => us.filter((x) => x.s === s).length, both = of("r") && of("b");
  const fixed = !ctx.admin() && us.some((x) => !C.KIND[x.k].mob), stuck = !ctx.admin() && us.some((x) => supply(d, x).stuck), asleep = !ctx.admin() && us.some((x) => C.off(d, x)), rest = one ? "" : " Untick them to move the rest.";
  const why = both ? "Both sides are selected, so they cannot move together." : fixed ? "Anti-air cannot move." + rest : stuck ? (one ? "Cut off from supply: it can only move while it is ticked on Combat." : "Some are cut off from supply and cannot move." + rest) : asleep ? (one ? `Switched off: it cannot move or attack through turn ${us[0].out}.` : "Some are switched off and cannot move." + rest) : "", slow = Math.min(...us.map((x) => still(d, x))), cost = both ? 0 : us.reduce((t, x) => t + C.mend(d, x), 0);
  return `<div class="ft picked"><div style="display:flex;justify-content:space-between;align-items:baseline"><h2 role="status">${plural(n, "unit")} selected</h2><button type="button" class="lnk" data-act="map.clear">Clear</button></div>
<p class="meta num">${both ? `${of("r")} Pact and ${of("b")} UN. ` : ""}Strength ${num(sum(C.hpOf))}, attack ${num(sum(C.attackOf))}${slow < Infinity && !why ? `. ${one ? "It" : "The slowest"} can still go ${num(slow)} km` : ""}</p>${why ? `<p class="hint">${why}</p>` : ""}
<div class="cols2">${why ? "" : `<button type="button" class="bt ${going ? "go" : ""}" data-act="map.move" aria-pressed="${going}">${going ? "Click the map" : one ? "Move" : "Move them"}</button>`}${cost ? `<button type="button" class="bt" data-act="map.supply" title="Back to full strength, for half the price of what was lost">Resupply, ${plural(cost, "token")}</button>` : ""}${one ? `<button type="button" class="bt" data-act="map.open" data-id="${esc(us[0].id)}">Details</button>` : ""}${fightBtn}</div></div>`;
}
const backBtn = `<button type="button" class="bt sq" aria-label="Back to all units" title="Back to all units" data-act="map.open" data-id="">${ic(I.back)}</button>`;
/* the panel of one unit */
function one(ctx, x) {
  const d = ctx.doc, u = ctx.u, K = C.KIND[x.k];
  const fixed = !K.mob && !ctx.admin(), sup = supply(d, x), held = (sup.stuck || C.off(d, x)) && !ctx.admin(), land = landAt(x.lon, x.lat), key = "rn_" + x.id;
  const mates = d.units.filter((v) => v.lon != null && v.id !== x.id && v.s === x.s && v.on !== x.id && C.km([v.lon, v.lat], [x.lon, x.lat]) < 15);
  const fact = (t, v, c, wide) => (v ? `<div${wide ? ` style="grid-column:1/-1"` : ""}><dt>${t}</dt><dd class="${c || ""}">${v}</dd></div>` : "");
  return `<div class="hd" style="justify-content:flex-start;padding-left:8px">${backBtn}<h1 class="wrap">${esc(x.name)}</h1></div>
<div class="sc"><div class="pad" style="border-bottom:1px solid var(--ln)"><div style="display:flex;align-items:center;gap:12px">${SF.portrait(ctx, x)}<div style="min-width:0"><strong class="${cls(x.s)}">${esc(SF.kindOf(ctx, x))}</strong><div class="meta">${esc(place(d, x))}${stateNote(d, x)}</div></div></div>
<div style="display:flex;justify-content:space-between;margin:14px 0 6px"><span><span class="mut">Strength</span> <strong class="num">${strength(d, x)}</strong></span><span><span class="mut">Attack</span> <strong class="num">${C.attackOf(d, x)}</strong></span></div>${hpBar(x.s, C.percent(d, x))}</div>
<div class="pad acts">${sup.stuck ? `<p class="hint">Cut off from supply: it can only move while it is ticked on Combat, to fight its way out.${ctx.admin() ? " As an administrator you can still move it." : ""}</p>` : ""}${C.off(d, x) ? `<p class="hint">Switched off: it cannot move or attack through turn ${x.out}.${ctx.admin() ? " As an administrator you can still move it." : ""}</p>` : ""}${fixed ? `<p class="hint">Anti-air cannot move.</p>` : held ? "" : `<button type="button" class="bt ${u.placing === "picks" ? "go" : ""}" data-act="map.move">${u.placing === "picks" ? "Click the map where it goes" : x.on ? "Get off" : "Move"}</button>`}
${fightBtn}${C.mend(d, x) ? `<button type="button" class="bt" data-act="map.supply">Resupply to full, ${plural(C.mend(d, x), "token")}</button>` : ""}${x.k === "militia" ? `<button type="button" class="bt" data-act="map.train">Train into infantry (${C.TRAIN_COST} tokens)</button>` : ""}${x.k === "sub" ? `<button type="button" class="bt" data-act="map.up" data-on="${x.up ? "" : 1}">${x.up ? "Submerge" : "Bring to the surface"}</button>` : ""}${SF.buttons(ctx, x)}</div>
${holdBox(ctx, x)}${mates.length ? `<div class="sub" style="display:flex;justify-content:space-between;align-items:baseline"><h2 style="font-size:14px">Within 15 km</h2><button type="button" class="lnk" data-act="map.with" data-ids="${esc([x.id, ...mates.map((v) => v.id)].join(" "))}">Select all ${mates.length + 1}</button></div>${mates.map((v) => line(ctx, v)).join("")}` : ""}
<dl class="kv pad" style="border-bottom:1px solid var(--ln)">${fact("Province", land && esc(land.province))}${fact("Terrain", land && esc(landText(land)))}${fact("Supply", esc(sup.text), sup.now ? "amb" : "")}${fact("Size", esc(troops(d, x)))}${fact("Movement", esc(moveText(d, x)))}${fact("Attack range", C.power(d, x.k).atk ? num(C.fireOf(d, x.k)) + " km" : "")}${fact("A full turn over", esc(perTurn(x.k)), "", true)}</dl>
${K.note ? `<p class="pad hint" style="border-bottom:1px solid var(--ln)">${esc(K.note)}</p>` : ""}
<form class="pad" autocomplete="off"><label class="fld" style="margin:0 0 6px"><span>Name</span></label><div style="display:flex;gap:8px"><input id="rn" aria-label="Name" class="in" data-k="${key}" maxlength="${C.NAME_MAX}" value="${esc(u[key] == null ? x.name : u[key])}"><button type="submit" class="bt" style="flex:none;white-space:nowrap" data-act="map.rename">Save</button></div><button type="button" class="bt warnb" style="width:100%;margin-top:16px" data-act="map.remove">Remove from the game</button></form>
</div>`;
}
const left = (ctx) => { const x = ctx.u.open && ctx.doc.units.find((v) => v.id === ctx.u.open); return x ? one(ctx, x) : listing(ctx); };
function mapState(ctx) {
  const d = ctx.doc, u = ctx.u, on = (k) => u[k] !== false, by = u.by || "ground", asked = u.tab === "ground" ? d.check.flatMap((i) => i.units || []) : [];
  const lone = (u.picks || []).length === 1 && d.units.find((x) => x.id === u.picks[0] && x.lon != null), far = lone && C.range(lone.k) ? still(d, lone) : Infinity, aboard = {}; d.units.forEach((x) => { if (x.on) aboard[x.on] = (aboard[x.on] || 0) + 1; });
  const fire = SF.circle(ctx) ? SF.circle(ctx) : lone && !(lone.on && C.isLand(lone)) && C.power(d, lone.k).atk ? { lon: lone.lon, lat: lone.lat, km: C.fireOf(d, lone.k) } : null;
  return { doc: d, logo: (x) => SF.logoOf(ctx, x), aboard, list: onMap(d).filter((x) => !x.on || (u.picks || []).includes(x.id)), reach: far < Infinity ? { lon: lone.lon, lat: lone.lat, km: far, s: lone.s, area: C.area(lone.k, [lone.lon, lone.lat], far) } : null, fire, picks: new Set(u.picks || []), ground: on("ground"), provinces: on("provinces"), terrain: on("terrain"), cities: on("cities"), units: on("units"), by, brush: u.tool === "paint" ? u.brush || "r" : null,
    placing: !!(u.placing === "sf" ? true : u.placing === "hold" ? u.hold && u.hold.length : u.placing && picked(ctx).length), hl: new Set(asked), key: (on("ground") ? keyOf(by) : "") + (far < Infinity ? `<span><i class="ring"></i>Can still move</span>` : "") + (fire ? `<span><i class="ring hits"></i>Attack range</span>` : "") };
}
/* the bar above the map: its two tools, what is shown, and the panel on the right */
const TOOLS = [["select", "Select units", "Click units on the map one by one to select them", '<path d="M3.5 3.5h13v13h-13zM6.5 10l2.5 2.5 4.5-5"/>'], ["paint", "Paint ground", "Correct by hand who holds the ground", I.pen]];
const LAYERS = [["ground", "Who holds the ground"], ["provinces", "Provinces"], ["terrain", "Rivers, peaks and names"], ["cities", "Cities"], ["units", "Units"]];
function bar(ctx) {
  const u = ctx.u, d = ctx.doc, on = (k) => u[k] !== false, by = u.by || "ground", tool = u.tool || "", off = d.units.filter(toPlace).length, hidden = LAYERS.filter(([k]) => !on(k)).length;
  const panel = (k, t, n) => `<button type="button" class="bt sm tg" data-act="map.tab" data-t="${k}" aria-pressed="${u.tab === k}">${t}${n ? `<b class="num">${n}</b>` : ""}</button>`;
  return `${TOOLS.map(([k, t, tip, i]) => `<button type="button" class="bt sm tg" data-act="map.tool" data-k="${k}" aria-pressed="${tool === k}" aria-label="${t}" title="${tip}">${ic(i, 18)}<span class="tx">${t}</span></button>`).join("")}
<div style="position:relative" id="lay"><button type="button" class="bt sm tg" data-act="map.menu" aria-expanded="${!!u.menu}" title="Choose what the map shows">${ic('<path d="M10 3 17 7l-7 4-7-4zM3 11l7 4 7-4"/>', 18)}<span class="tx">Layers</span>${hidden ? `<span class="meta">${hidden} off</span>` : ""}</button>${u.menu ? `<div class="pop lay">${LAYERS.map(([k, t]) => `<label><input type="checkbox" data-change="map.layer" data-l="${k}"${on(k) ? " checked" : ""}>${t}</label>`).join("")}<div class="mut" id="byL" style="margin:10px 0 6px">Colour the ground by</div><div class="seg" role="group" aria-labelledby="byL">${[["ground", "Front"], ["province", "Province"], ["terrain", "Terrain"]].map(([k, t]) => `<button type="button" data-act="map.by" data-b="${k}" aria-pressed="${by === k}">${t}</button>`).join("")}</div></div>` : ""}</div>
<span style="flex:1"></span>${panel("place", "To place", off)}${panel("ground", "Ground", d.check.length)}`;
}
/* the one line over the map while a click or a drag means something special */
function over(ctx) {
  const u = ctx.u, many = u.placing === "hold" ? u.hold.length > 1 : picked(ctx).length > 1, side = (s, t) => `<button type="button" data-act="map.brush" data-s="${s}" aria-pressed="${(u.brush || "r") === s}">${t}</button>`;
  if (u.placing === "sf") return `<div class="tb top1"><span>${esc(SF.landing(ctx))}</span><button type="button" data-act="map.cancel">Cancel</button></div>`;
  if (u.placing) return `<div class="tb top1"><span>Click where ${many ? "they" : "it"} should go</span><button type="button" data-act="map.cancel">Cancel</button></div>`;
  if (u.tool === "select") return `<div class="tb top1"><span>Click units to select them</span><button type="button" data-act="map.tool" data-k="">Finish</button></div>`;
  if (u.tool === "paint") return `<div class="tb top1"><span>Drag to give ground to</span>${side("r", "Pact")}${side("b", "UN")}<button type="button" data-act="map.groundreset">Reset to the 38th</button><button type="button" data-act="map.tool" data-k="">Finish</button></div>`;
  return u.units === false ? `<div class="tb top1"><span>Units are hidden</span><button type="button" data-act="map.units">Show them</button></div>` : "";
}
const onEsc = (e) => { if (e.key !== "Escape" || !now || document.querySelector("dialog[open]")) return; const u = now.u; if (u.menu) u.menu = false; else if (u.placing) Object.assign(u, { placing: false, hold: null }); else if (u.tool) u.tool = ""; else if ((u.picks || []).length) show(now); else return; now.redraw(); };
const outside = (e) => { if (now && now.u.menu && !e.target.closest("#lay")) { now.u.menu = false; now.redraw(); } };
export default {
  title: "Map",
  mount(el, ctx) {
    el.innerHTML = `<div style="flex:1;min-height:0;display:flex"><section class="pan l" id="mL" style="width:336px" aria-label="Units"></section><div class="mapcol"><div class="mapbar" id="mT" role="toolbar" aria-label="Map"></div><div style="position:relative;flex:1;min-height:0;display:flex"><div id="mM" style="flex:1"></div><div id="mO"></div></div></div><section class="pan r" id="mR" style="width:272px" aria-label="Units to place, and who holds the ground"></section></div>${SF.dialog}`; SF.mount(ctx);
    el.querySelector("#mR").addEventListener("dragstart", (e) => { const c = e.target.closest("[data-ids]"); if (!c) return; const ids = c.dataset.ids.split(" "), held = ctx.u.placing === "hold" ? ctx.u.hold : []; e.dataTransfer.setData("text/sentinel-units", (ids.every((i) => held.includes(i)) ? held : ids).join(" ")); /* a ticked one takes the other ticked ones along */ e.dataTransfer.effectAllowed = "move"; });
    const u = ctx.u; u.view = u.view || {}; u.menu = false; now = ctx;
    document.addEventListener("keydown", onEsc); document.addEventListener("click", outside);
    map = createMap(el.querySelector("#mM"), {
      view: u.view,
      canMove: (id) => { if (ctx.look()) return false; const x = ctx.doc.units.find((v) => v.id === id); return !!x && (!!C.KIND[x.k].mob || ctx.admin()); },
      /* a click opens a unit. It selects instead with the tool on, with Shift or Ctrl, or while others are ticked. A click on empty ground closes the open unit, and never drops a selection */
      onSelect: (ids, add) => {
        const many = u.tool === "select" || add || (u.picks.length && !u.open);
        if (!ids.length) { if (!u.open || add) return; show(ctx); }
        else if (many || ids.length > 1) { if (!many) show(ctx); tick(ctx, ids); }
        else show(ctx, ids[0]);
        ctx.redraw(); const r = ids.length && rowOf(ids[0]); if (r) r.scrollIntoView({ block: "nearest" });
      },
      onMove: async (ids, lon, lat) => {
        const us = ids.map((i) => ctx.doc.units.find((x) => x.id === i)).filter(Boolean);
        if (us.some((x) => x.s !== us[0].s)) toast("Both sides are picked, so they cannot move together.", true);
        else { if (!u.picks.length || u.open) { if (ids.length > 1 || u.tool === "select") Object.assign(u, { picks: [...ids], open: null }); else show(ctx, ids[0]); } await go(ctx, { op: "unit.move", ids, lon, lat }); }
        ctx.redraw();
      },
      onPlace: (lon, lat) => u.placing === "sf" ? SF.land(ctx, lon, lat) : put(ctx, u.placing === "hold" ? u.hold : u.picks, lon, lat),
      onDrop: (ids, lon, lat) => put(ctx, ids, lon, lat),
      onPaint: async (pts, r) => { await ctx.act({ op: "ground.paint", s: u.brush || "r", r, pts }); ctx.redraw(); }
    });
  },
  update(ctx) {
    const u = ctx.u, d = ctx.doc, off = d.units.filter(toPlace).length;
    /* an undo can take units off the map again, and combat can destroy them: both drop out of the selection */
    if (u.open && !d.units.some((x) => x.id === u.open && x.lon != null)) u.open = null;
    u.picks = u.open ? [u.open] : (u.picks || []).filter((i) => d.units.some((x) => x.id === i && x.lon != null));
    if (u.hold) { u.hold = u.hold.filter((i) => d.units.some((x) => x.id === i && x.lon == null)); if (!u.hold.length) Object.assign(u, { hold: null, placing: false }); }
    if (u.placing === "picks" && !u.picks.length) u.placing = false; if (u.placing === "sf" && !SF.landing(ctx)) u.placing = false;
    /* the right panel opens by itself when units or decisions arrive, and closes when the last unit is placed */
    if (off && !u.off) u.tab = "place"; else if (!off && u.off && u.tab === "place") u.tab = null;
    if (d.check.length && !u.asked) u.tab = "ground";
    u.off = off; u.asked = d.check.length > 0;
    document.getElementById("mR").hidden = !u.tab;
    /* the list comes back where it was; a unit's own panel starts at its top */
    const L = document.getElementById("mL"), was = L.querySelector(".sc"), here = u.open || ""; if (was && L.dataset.v === "") u.at = was.scrollTop;
    fill(L, left(ctx)); if (L.dataset.v !== here) L.querySelector(".sc").scrollTop = here ? 0 : u.at || 0; L.dataset.v = here;
    fill(document.getElementById("mT"), bar(ctx));
    fill(document.getElementById("mO"), over(ctx));
    fill(document.getElementById("mR"), right(ctx));
    map.update(mapState(ctx)); SF.draw(ctx);
  },
  theme(ctx) { map.update(mapState(ctx)); },
  unmount() { if (map) map.destroy(); map = null; now = null; document.removeEventListener("keydown", onEsc); document.removeEventListener("click", outside); },
  change: { ...SF.change, "map.layer": (f, ctx) => { ctx.u[f.dataset.l] = f.checked; ctx.redraw(); } },
  click: {
    ...SF.click,
    "map.up": async (b, ctx) => { const r = await ctx.act({ op: "sub.up", id: ctx.u.open, on: !!b.dataset.on }); if (r.ok) toast(ctx.doc.log[0].x); },
    "map.units": (b, ctx) => { ctx.u.units = true; ctx.redraw(); },
    "map.f": (b, ctx) => { ctx.u.f = b.dataset.f; ctx.redraw(); },
    "map.tick": (b, ctx) => { tick(ctx, [b.dataset.id]); ctx.redraw(); },
    "map.open": (b, ctx) => { const was = ctx.u.open; show(ctx, b.dataset.id); ctx.redraw(); const r = !b.dataset.id && rowOf(was); if (r) r.focus(); },
    "map.clear": (b, ctx) => { const was = ctx.u.picks[0]; show(ctx); ctx.redraw(); const r = rowOf(was); if (r) r.focus({ preventScroll: true }); },
    "map.all": (b, ctx) => { tick(ctx, onMap(ctx.doc).filter((x) => x.s === b.dataset.s).map((x) => x.id)); ctx.redraw(); },
    "map.with": (b, ctx) => { show(ctx); tick(ctx, b.dataset.ids.split(" ")); ctx.redraw(); },
    "map.each": (b, ctx) => { (ctx.u.each = ctx.u.each || {})[b.dataset.g] = b.getAttribute("aria-expanded") !== "true"; ctx.redraw(); },
    "map.tool": (b, ctx) => { const t = ctx.u.tool === b.dataset.k ? "" : b.dataset.k; Object.assign(ctx.u, { tool: t, placing: false, hold: null }); if (t === "select") ctx.u.open = null; if (t === "paint") Object.assign(ctx.u, { ground: true, by: "ground" }); ctx.redraw(); },
    "map.menu": (b, ctx) => { ctx.u.menu = !ctx.u.menu; ctx.redraw(); },
    "map.cancel": (b, ctx) => { Object.assign(ctx.u, { placing: false, hold: null }); ctx.redraw(); },
    "map.groundreset": (b, ctx) => { if (confirm("Set the ground back to the 38th parallel? Units keep the ground where they stand now.")) return ctx.act({ op: "ground.reset" }); },
    "map.tab": (b, ctx) => { ctx.u.tab = ctx.u.tab === b.dataset.t ? null : b.dataset.t; ctx.redraw(); },
    "map.yes": async (b, ctx) => { const r = await ctx.act({ op: "check.yes", id: b.dataset.id }); if (r.ok) toast(ctx.doc.log[0].x); },
    "map.no": async (b, ctx) => { const r = await ctx.act({ op: "check.no", id: b.dataset.id }); if (r.ok) toast("Left as it is. Asked again at the next Reaction if nothing changes."); },
    "map.city": (b, ctx) => { const n = b.dataset.c, c = C.CITIES.find((x) => x[0] === n); ctx.u.city = ctx.u.city === n ? null : n; if (ctx.u.city) map.center(c[1], c[2]); ctx.redraw(); },
    "map.prov": (b, ctx) => { const at = PROVINCES[b.dataset.p].at; map.center(at[0], at[1], Math.max(ctx.u.view.w || 0, 2600)); ctx.redraw(); },
    "map.by": (b, ctx) => { ctx.u.by = b.dataset.b; ctx.u.ground = true; ctx.redraw(); },
    "map.brush": (b, ctx) => { ctx.u.brush = b.dataset.s; ctx.redraw(); },
    "map.give": async (b, ctx) => { const r = await ctx.act({ op: "city.set", city: b.dataset.c, s: b.dataset.s }); if (r.ok) toast(b.dataset.c + " handed over. Undo is in the top bar."); },
    /* ticks add up, on one side at a time: they are all put down with the same click */
    "map.hold": (b, ctx) => {
      const u = ctx.u, d = ctx.doc, ids = b.dataset.ids.split(" "), side = (i) => (d.units.find((x) => x.id === i) || {}).s, was = (u.placing === "hold" ? u.hold : []).filter((i) => side(i) === side(ids[0]));
      const hold = ids.every((i) => was.includes(i)) ? was.filter((i) => !ids.includes(i)) : [...new Set(was.concat(ids))];
      show(ctx); Object.assign(u, { tool: "" }, hold.length ? { hold, placing: "hold" } : {}); ctx.redraw();
    },
    "map.move": (b, ctx) => { ctx.u.placing = ctx.u.placing === "picks" ? false : "picks"; if (ctx.u.tool === "paint") ctx.u.tool = ""; ctx.redraw(); },
    "map.fight": async (b, ctx) => { const r = await ctx.act({ op: "combat.set", units: picked(ctx).map((x) => x.id) }); if (r.ok) { if (!ctx.u.open) show(ctx); ctx.go("combat"); } },
    "map.rename": async (b, ctx) => { const x = ctx.doc.units.find((v) => v.id === ctx.u.open); if (!x) return; const key = "rn_" + x.id; const r = await ctx.act({ op: "unit.rename", id: x.id, name: ctx.u[key] == null ? x.name : ctx.u[key] }); if (r.ok) { delete ctx.u[key]; ctx.redraw(); toast("Name saved"); } },
    "map.supply": async (b, ctx) => { const r = await ctx.act({ op: "unit.supply", ids: picked(ctx).map((x) => x.id) }); if (r.ok) toast(ctx.doc.log[0].x); },
    "map.load": async (b, ctx) => { const r = await go(ctx, { op: "unit.load", id: b.dataset.id, ids: [b.dataset.u] }); if (r.ok) toast(ctx.doc.log[0].x); },
    "map.unload": async (b, ctx) => { const r = await ctx.act({ op: "unit.unload", id: b.dataset.id }); if (r.ok) toast(ctx.doc.log[0].x); },
    "map.train": async (b, ctx) => { const r = await ctx.act({ op: "unit.train", id: ctx.u.open }); if (r.ok) toast("Trained into infantry"); },
    "map.remove": async (b, ctx) => { const x = ctx.doc.units.find((v) => v.id === ctx.u.open); if (!x || !confirm("Remove " + x.name + " from the game?")) return; const r = await ctx.act({ op: "unit.remove", id: x.id }); if (r.ok) { show(ctx); ctx.redraw(); toast(x.name + " removed. Undo is in the top bar."); } }
  }
};
