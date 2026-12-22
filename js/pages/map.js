/* Map page: units on the left, the war map in the middle, waiting directives on the right, today along the bottom. */
import { esc, ic, I, sym, cls, fill, toast } from "../ui.js";
import { createMap } from "../map.js";
import { checkList, dirMeta, unitRow, strength, timeline, stepper } from "../parts.js";
const C = window.Core;
let map = null;

function units(ctx) {
  const u = ctx.u, d = ctx.doc;
  return d.units.filter((x) => u.f === "r" || u.f === "b" ? x.s === u.f : true);
}
function left(ctx) {
  const d = ctx.doc, u = ctx.u, sel = d.units.find((x) => x.id === u.sel);
  if (!sel) {
    const list = units(ctx), names = [...new Set(list.map((x) => x.c))].sort((a, b) => C.SIDES.r.countries.concat(C.SIDES.b.countries).indexOf(a) - C.SIDES.r.countries.concat(C.SIDES.b.countries).indexOf(b));
    const f = u.f || "a";
    return `<div class="hd"><h1>Units on the map</h1><span class="mut num" title="units">${list.reduce((t, x) => t + x.n, 0)}</span></div>
<div style="padding:12px 16px;border-bottom:1px solid var(--ln)"><div class="seg" role="group" aria-label="Show units of"><button type="button" data-act="map.f" data-f="a" aria-pressed="${f === "a"}">All</button><button type="button" data-act="map.f" data-f="r" aria-pressed="${f === "r"}">Red</button><button type="button" data-act="map.f" data-f="b" aria-pressed="${f === "b"}">Blue</button></div></div>
<div class="sc">${names.length ? names.map((n) => `<h2 class="sub">${esc(n)}</h2>${list.filter((x) => x.c === n).map((x) => unitRow(x, "map.pick")).join("")}`).join("") : `<p class="empty">No units on the map yet. Raise them on the <a href="#forces" style="text-decoration:underline">Forces</a> page; for the starting positions use Set-up there.</p>`}</div>`;
  }
  const K = C.KIND[sel.k], split = Math.min(Math.max(1, u.split || Math.floor(sel.n / 2)), sel.n - 1);
  const twins = d.units.filter((x) => x.id !== sel.id && x.c === sel.c && x.k === sel.k && C.km([x.lon, x.lat], [sel.lon, sel.lat]) < 15);
  const open = d.battles.filter((b) => b.open), inB = open.filter((b) => b.u.some((q) => q.id === sel.id));
  const fixed = sel.k === "aa" && !ctx.admin();
  return `<div class="hd" style="justify-content:flex-start;padding-left:8px"><button type="button" class="bt sq" style="border-color:transparent" aria-label="Back to all units" data-act="map.pick" data-id="">${ic(I.back)}</button><h1>${esc(K.name)}</h1></div>
<div class="sc"><div class="pad" style="display:flex;align-items:center;gap:14px;border-bottom:1px solid var(--ln)">${sym(sel.s, sel.k, 44)}<div><strong class="${cls(sel.s)}">${esc(sel.c)}</strong><div class="meta">${esc(C.where(sel.lon, sel.lat))}</div></div></div>
<dl class="kv pad"><div><dt>Units</dt><dd class="num">${sel.n}</dd></div><div><dt>Strength</dt><dd class="num">${esc(strength(sel))}</dd></div><div><dt>Cost to raise one</dt><dd class="num">${K.cost} tokens</dd></div><div><dt>Position</dt><dd class="num">${sel.lat.toFixed(2)}°N ${sel.lon.toFixed(2)}°E</dd></div></dl>
${K.note ? `<p class="pad hint" style="padding-top:0">${esc(K.note)}</p>` : ""}
<div class="pad" style="border-top:1px solid var(--ln);display:grid;gap:8px">
${fixed ? `<p class="hint">Anti-aircraft units cannot move.</p>` : `<button type="button" class="bt ${u.placing ? "go" : ""}" data-act="map.move">${u.placing ? "Click the map where it goes" : "Move"}</button><p class="hint" style="margin-top:-2px">Or drag it on the map.</p>`}
${inB.length ? inB.map((b) => `<a class="bt" href="#combat?${esc(b.id)}">In the battle near ${esc(b.place)}</a>`).join("") : `<button type="button" class="bt" data-act="map.fight">Start a battle here</button>${open.map((b) => `<button type="button" class="bt" data-act="map.join" data-b="${esc(b.id)}">Add to the battle near ${esc(b.place)}</button>`).join("")}`}
</div>
${sel.n > 1 ? `<h2 class="sub">Split the stack</h2><div class="pad" style="display:flex;align-items:center;gap:8px">${stepper(split, "map.splitless", "map.splitmore", "", "Units to split off", 34)}<button type="button" class="bt gr" data-act="map.split" data-n="${split}">Split ${split} off</button></div>` : ""}
${twins.length ? `<h2 class="sub">Join a stack near it</h2><div class="pad" style="display:grid;gap:8px">${twins.map((t) => `<button type="button" class="bt" style="flex-direction:column;align-items:flex-start;gap:0" data-act="map.merge" data-into="${esc(t.id)}">Join the stack of ${t.n}<span class="meta">${esc(C.where(t.lon, t.lat))}</span></button>`).join("")}</div>` : ""}
<h2 class="sub">Correct the count</h2><div class="pad"><div style="display:flex;align-items:center;gap:8px">${stepper(sel.n, "map.less", "map.more", "", "Units in this stack", 34)}<span class="hint">For mistakes and losses outside battle. Goes in the log.</span></div></div>
</div>`;
}
function right(ctx) {
  const d = ctx.doc, u = ctx.u, wait = d.dirs.filter((x) => x.st === "wait").reverse();
  const pinned = u.dir && d.dirs.find((x) => x.id === u.dir), cur = pinned || wait[0];
  if (cur) u.dir = cur.id;
  const list = wait.slice(0, 5);
  let body = `<p class="empty">No directives waiting. Add one when a cabinet hands it in.</p>`;
  if (cur && cur.st !== "wait") body = `<div class="sc pad"><h3 style="font-size:16px;line-height:1.3;margin-bottom:4px">${esc(cur.title)}</h3><p style="margin:8px 0 14px">${esc(C.VERDICT[cur.st])} by ${esc(cur.by || "another chair")}.</p>${wait.length ? `<button type="button" class="bt" data-act="map.dir" data-id="${esc(wait[0].id)}">Show the next one</button>` : `<p class="mut">Nothing else is waiting.</p>`}</div>`;
  else if (cur) {
    const ch = C.checks(d, cur), best = C.bestVerdict(ch);
    body = `<div class="sc pad"><h3 style="font-size:16px;line-height:1.3;margin-bottom:4px">${esc(cur.title)}</h3><p class="meta" style="margin-bottom:10px">${cur.type === "cabinet" ? "Cabinet" : "Personal"} directive, ${esc(C.CATS[cur.cat])}, ${esc(cur.c)}</p>${cur.text ? `<p style="margin-bottom:14px;white-space:pre-line">${esc(cur.text)}</p>` : ""}${checkList(ch)}</div>
<div class="ft"><button type="button" class="bt gr ${best === "ok" ? "go" : ""}" data-act="map.decide" data-v="ok">Approve</button><button type="button" class="bt gr" data-act="map.decide" data-v="chg">Change</button><button type="button" class="bt gr ${best === "no" ? "go" : ""}" data-act="map.decide" data-v="no">Refuse</button></div>`;
  }
  return `<div class="hd"><h2>Directives waiting${wait.length ? ` <span class="badge">${wait.length}</span>` : ""}</h2><a class="bt sm" href="#directives?new">New</a></div>
${list.length ? `<div>${list.map((x) => `<button type="button" class="row" aria-pressed="${cur && x.id === cur.id}" data-act="map.dir" data-id="${esc(x.id)}"><span class="t"><span style="display:block">${esc(x.title)}</span><span class="meta" style="display:block">${dirMeta(x)}</span></span></button>`).join("")}${wait.length > 5 ? `<a class="row" href="#directives" style="min-height:40px"><span class="t mut">${wait.length - 5} more waiting</span></a>` : ""}</div>` : ""}
${body}`;
}
function mapState(ctx) {
  const d = ctx.doc, u = ctx.u, sel = u.sel && d.units.find((x) => x.id === u.sel);
  return { list: units(ctx), sel: sel ? sel.id : null, front: d.front, cities: u.cities !== false, line: u.line !== false, units: u.units !== false, editing: !!u.edit, placing: !!(u.placing && sel), hl: new Set() };
}
function tools(ctx) {
  const u = ctx.u, on = (k) => u[k] !== false;
  return `<div class="tb" style="left:12px;top:12px" role="group" aria-label="Map layers"><button type="button" data-act="map.layer" data-k="cities" aria-pressed="${on("cities")}">Cities</button><button type="button" data-act="map.layer" data-k="line" aria-pressed="${on("line")}">Front line</button><button type="button" data-act="map.layer" data-k="units" aria-pressed="${on("units")}">Units</button></div>
<div class="tb" style="left:12px;top:60px"><button type="button" data-act="map.edit" aria-pressed="${!!u.edit}">${ic(I.pen, 16)}${u.edit ? "Done with the front line" : "Redraw the front line"}</button>${u.edit ? `<button type="button" data-act="map.frontreset">Back to the 38th parallel</button>` : ""}</div>
${u.edit ? `<div class="tb" style="left:50%;top:12px;transform:translateX(-50%);border-color:var(--act);padding:0 14px;align-items:center;min-height:38px;max-width:52%">Drag a point to move the line. Drag a small point to add one. Double-click a point to take it out.</div>` : ""}
${u.placing ? `<div class="tb" style="left:50%;top:12px;transform:translateX(-50%);border-color:var(--act);align-items:center"><span style="padding:0 14px;white-space:nowrap">Click where it should go</span><button type="button" data-act="map.move">Cancel</button></div>` : ""}`;
}

export default {
  title: "Map",
  mount(el, ctx) {
    el.innerHTML = `<div style="flex:1;min-height:0;display:flex"><section class="pan l" id="mL" style="width:296px" aria-label="Units"></section><div style="position:relative;flex:1;min-width:0;display:flex"><div id="mM" style="flex:1"></div><div id="mT"></div></div><section class="pan r" id="mR" style="width:352px" aria-label="Directives"></section></div><div id="mB"></div>`;
    const u = ctx.u; u.view = u.view || {};
    map = createMap(el.querySelector("#mM"), {
      view: u.view,
      canMove: (id) => { const x = ctx.doc.units.find((v) => v.id === id); return !!x && (x.k !== "aa" || ctx.admin()); },
      onSelect: (id) => { u.sel = id; u.placing = false; u.split = 0; ctx.redraw(); },
      onMove: async (id, lon, lat) => { u.sel = id; u.placing = false; await ctx.act({ op: "unit.move", id, lon, lat, force: ctx.admin() }); ctx.redraw(); },
      onPlace: async (lon, lat) => { const id = u.sel; u.placing = false; await ctx.act({ op: "unit.move", id, lon, lat, force: ctx.admin() }); ctx.redraw(); },
      onFront: (pts) => ctx.act({ op: "front.set", pts })
    });
  },
  update(ctx) {
    const u = ctx.u;
    if (u.sel && !ctx.doc.units.some((x) => x.id === u.sel)) u.sel = null;
    fill(document.getElementById("mL"), left(ctx));
    fill(document.getElementById("mR"), right(ctx));
    fill(document.getElementById("mT"), tools(ctx));
    fill(document.getElementById("mB"), timeline(ctx.doc, ctx.now()));
    map.update(mapState(ctx));
  },
  unmount() { if (map) map.destroy(); map = null; },
  click: {
    "map.f": (b, ctx) => { ctx.u.f = b.dataset.f; ctx.redraw(); },
    "map.pick": (b, ctx) => { ctx.u.sel = b.dataset.id || null; ctx.u.placing = false; ctx.u.split = 0; ctx.redraw(); },
    "map.layer": (b, ctx) => { const k = b.dataset.k; ctx.u[k] = ctx.u[k] === false; ctx.redraw(); },
    "map.edit": (b, ctx) => { ctx.u.edit = !ctx.u.edit; ctx.u.line = true; ctx.redraw(); },
    "map.frontreset": (b, ctx) => { if (confirm("Put the front line back on the 38th parallel?")) ctx.act({ op: "front.set", pts: [[124.55, 38], [125.6, 38], [126.6, 38], [127.6, 38], [128.7, 38]] }); },
    "map.move": (b, ctx) => { ctx.u.placing = !ctx.u.placing; ctx.redraw(); },
    "map.fight": async (b, ctx) => { const r = await ctx.act({ op: "battle.open", units: [ctx.u.sel] }); if (r.ok) ctx.go("combat?" + r.made); },
    "map.join": async (b, ctx) => { const r = await ctx.act({ op: "battle.set", id: b.dataset.b, add: ctx.u.sel }); if (r.ok) toast("Added to the battle"); },
    "map.splitless": (b, ctx) => { const s = ctx.doc.units.find((x) => x.id === ctx.u.sel); ctx.u.split = Math.max(1, (ctx.u.split || Math.floor(s.n / 2)) - 1); ctx.redraw(); },
    "map.splitmore": (b, ctx) => { const s = ctx.doc.units.find((x) => x.id === ctx.u.sel); ctx.u.split = Math.min(s.n - 1, (ctx.u.split || Math.floor(s.n / 2)) + 1); ctx.redraw(); },
    "map.split": async (b, ctx) => { const r = await ctx.act({ op: "unit.split", id: ctx.u.sel, n: +b.dataset.n }); if (r.ok) { ctx.u.sel = r.made; ctx.u.split = 0; ctx.u.placing = true; ctx.redraw(); toast("Split off. Click the map where the new stack goes."); } },
    "map.merge": async (b, ctx) => { const into = b.dataset.into, r = await ctx.act({ op: "unit.merge", id: ctx.u.sel, into }); if (r.ok) { ctx.u.sel = into; ctx.redraw(); } },
    "map.less": (b, ctx) => { const s = ctx.doc.units.find((x) => x.id === ctx.u.sel); if (!s) return; if (s.n === 1 && !confirm("Take this unit off the map?")) return; return ctx.act({ op: "unit.count", id: s.id, d: -1 }); },
    "map.more": (b, ctx) => { const s = ctx.doc.units.find((x) => x.id === ctx.u.sel); if (!s) return; return ctx.act({ op: "unit.count", id: s.id, d: 1 }); },
    "map.dir": (b, ctx) => { ctx.u.dir = b.dataset.id; ctx.redraw(); },
    "map.decide": async (b, ctx) => {
      const x = ctx.doc.dirs.find((q) => q.st === "wait" && q.id === ctx.u.dir);   /* only the one on screen */
      if (!x) return;
      const r = await ctx.act({ op: "dir.decide", id: x.id, v: b.dataset.v });
      if (r.ok) { ctx.u.dir = null; ctx.redraw(); toast(x.title + ": " + C.VERDICT[b.dataset.v].toLowerCase()); }
    }
  }
};
