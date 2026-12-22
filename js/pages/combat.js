/* Combat page. Pattern: split pane. Tick who fights on each side, set the conditions, and the estimate shows what one round would do.
   The site works out the numbers; a chair applies them, decides who won, and closes the battle, which moves the political meters. */
import { esc, ic, I, cls, fill, toast, sym, hhmm, plural } from "../ui.js";
import { createMap } from "../map.js";
import { stepper, spot, cutNote, hpBar } from "../parts.js";
import { landAt, landText } from "../ground.js";
const C = window.Core;
const MULT = [0.5, 0.75, 1, 1.25, 1.5, 2], NEAR = 90;
let map = null;

const battle = (ctx) => { const d = ctx.doc, u = ctx.u; return d.battles.find((b) => b.id === u.cur) || d.battles.find((b) => b.open) || d.battles[0]; };
const live = (ctx, q) => ctx.doc.units.find((v) => v.id === q.id);
/* the battle with a slider that is still being dragged taken into account */
const shown = (ctx, b) => (ctx.u.slide && ctx.u.slide.id === b.id ? Object.assign({}, b, { o: Object.assign({}, b.o, ctx.u.slide.o) }) : b);
const pc = (a, b) => (b ? Math.round(a / b * 100) : 0);

/* one side: who is in the battle, in the order they take damage, then the ones close by */
function column(ctx, b, s) {
  const d = ctx.doc, att = b.att === s, inB = b.u.map((q) => ({ q, v: live(ctx, q) })).filter((r) => r.v && r.v.s === s), ids = new Set(b.u.map((q) => q.id)), pts = b.u.map((q) => live(ctx, q)).filter((v) => v && v.lon != null);
  const free = d.units.filter((v) => v.s === s && v.lon != null && !ids.has(v.id) && !d.battles.some((x) => x.open && x !== b && x.u.some((q) => q.id === v.id)));
  const near = free.filter((v) => pts.some((p) => C.km([p.lon, p.lat], [v.lon, v.lat]) < NEAR)), all = (ctx.u.all || {})[s], rest = all ? free : near, fit = inB.filter((r) => !r.q.x);
  const away = (v) => Math.round(Math.min(...pts.map((p) => C.km([p.lon, p.lat], [v.lon, v.lat]))));
  const line = (v, q) => { const on = !!q, dead = on && q.x;
    return `<div class="tw"><button type="button" role="checkbox" class="tick c${s}" data-rep aria-checked="${on}" data-act="cbt.tick" data-id="${esc(v.id)}" title="${esc(spot(v))}"><span class="box">${on ? ic(I.yes, 14, 2.5) : ""}</span>${sym(s, v.k, 24)}<span style="min-width:0"><span class="wrap" style="display:block;${dead ? "text-decoration:line-through" : ""}">${esc(v.name)}</span><span class="meta wrap" style="display:block">${dead ? `<strong class="amb">Destroyed</strong>` : esc(C.KIND[v.k].name) + (on || !pts.length ? "" : ", " + away(v) + " km away") + cutNote(v)}</span></span>${dead ? "" : `<span class="num">${C.hpOf(d, v)}<span class="meta"> of ${C.power(d, v.k).hp}</span>${hpBar(s, C.percent(d, v))}<span class="meta">attack ${C.attackOf(d, v)}</span></span>`}</button>${dead ? `<button type="button" class="bt sm" data-rep style="margin-right:14px" data-act="cbt.lose" data-id="${esc(v.id)}" aria-label="Spare ${esc(v.name)}" title="Take the loss back">Spare</button>` : ""}</div>`; };
  return `<section class="c${s}" style="border-top:4px solid var(--c);background:var(--b1);min-width:0" aria-label="${esc(C.SIDES[s].name)}"><div style="padding:12px 14px;border-bottom:1px solid var(--ln);display:flex;justify-content:space-between;align-items:baseline;gap:8px"><div><span class="meta">${att ? "Attacking" : "Defending"}</span><h2 style="font-size:16px;line-height:1.3">${esc(C.SIDES[s].name)}</h2><span class="meta num">Attack ${fit.reduce((t, r) => t + C.attackOf(d, r.v), 0)}, strength ${fit.reduce((t, r) => t + C.hpOf(d, r.v), 0)}</span></div><div style="text-align:right;white-space:nowrap"><strong class="num" style="font-size:20px">${fit.length}</strong> <span class="meta">fighting</span></div></div>
${inB.map((r) => line(r.v, r.q)).join("")}${inB.length ? "" : `<p class="empty">Nobody yet. Tick a unit below.</p>`}
<div style="padding:12px 14px 6px;display:flex;justify-content:space-between;align-items:baseline;gap:8px"><h3 style="font-size:12px;font-weight:400" class="mut">${all ? "All others on the map" : "Close by, within " + NEAR + " km"}</h3><button type="button" class="bt sm" data-act="cbt.all" data-s="${s}">${all ? "Only close by" : "Show all"}</button></div>${rest.length ? rest.map((v) => line(v, null)).join("") : `<p class="hint" style="padding:0 14px 14px">Nobody else${all ? "" : " close by"}.</p>`}</section>`;
}
/* what one round would do, as the old combat calculator showed it: the numbers, unit by unit, then the working */
function estimate(ctx, b0) {
  const b = shown(ctx, b0), f = C.fight(ctx.doc, b), n = (b.r || []).length + 1, A = C.SIDES[b.att].name, D = C.SIDES[C.other(b.att)].name;
  if (!f) return `<section class="pad"><h2 style="font-size:16px;margin-bottom:6px">Round ${n}</h2><p class="mut">Tick at least one unit on each side to see what a round would do.</p></section>`;
  const dead = (L) => L.filter((l) => !l.now).length, sum = (L, k) => L.reduce((t, l) => t + l[k], 0), hp = sum(f.D, "was"), hpA = sum(f.A, "was");
  const big = (t, v, note, c) => `<div><span class="meta">${t}</span><strong class="${c || ""}">${v}</strong><span class="meta">${note}</span></div>`;
  const row = (l, role) => `<tr><th scope="row" style="font-weight:400"><span style="display:flex;align-items:center;gap:10px">${sym(l.s, l.k, 20)}<span class="wrap" style="min-width:0">${esc(l.name)}<span class="meta" style="display:block">${role}</span></span></span></th><td class="n">${l.atk}</td><td class="n">${l.was}</td><td class="n"><b>${l.now}</b></td><td class="n">${l.now - l.was ? "−" + (l.was - l.now) : "0"}</td><td style="width:20%">${l.now ? hpBar(l.s, l.now / l.full * 100) : `<strong class="amb">Destroyed</strong>`}</td><td style="text-align:right"><button type="button" class="bt sm" data-rep data-act="cbt.lose" data-id="${esc(l.id)}" aria-label="Destroy ${esc(l.name)}" title="The chair counts it as destroyed">Destroy</button></td></tr>`;
  const names = (L, h) => L.map((l) => `${esc(l.name)} ${l.atk}`).join(" + ") + (L.length > 1 ? ` = <b>${h.atk}</b>` : "");
  const falls = (L) => L.map((l) => `${esc(l.name)} ${l.was} to <b>${l.now}</b>`).join(", ");
  /* the first line stays in sight while the lists above are scrolled */
  return `<div class="hd est"><h2>Round ${n}, estimate</h2><span class="num" style="margin-right:auto">${f.main.done} dealt, ${f.back.done} struck back</span><button type="button" class="bt ${b.res ? "" : "go"}" data-act="cbt.round" data-n="${n}">Apply this round</button></div>
<section style="background:var(--b1)" aria-label="Estimate"><div class="sum" style="grid-template-columns:repeat(4,1fr)">${big("Damage dealt", f.main.done, pc(f.main.done, hp) + "% of " + hp + " strength")}${big("Defenders destroyed", dead(f.D) + " <small>of " + f.D.length + "</small>", esc(D), "")}${big("Struck back", f.back.done, pc(f.back.done, hpA) + "% of " + hpA + " strength")}${big("Attackers destroyed", dead(f.A) + " <small>of " + f.A.length + "</small>", esc(A), "")}</div>
<table class="tbl"><thead><tr><th scope="col" style="width:32%">Unit</th><th scope="col" class="n">Attack</th><th scope="col" class="n">Strength</th><th scope="col" class="n">After</th><th scope="col" class="n">Change</th><th scope="col">Left</th><th scope="col"><span class="vh">By hand</span></th></tr></thead><tbody>${f.A.map((l) => row(l, "Attacking")).join("")}${f.D.map((l) => row(l, "Defending")).join("")}</tbody></table>
<div class="pad"><button type="button" class="bt sm" data-act="cbt.work" aria-expanded="${!!ctx.u.work}">${ctx.u.work ? "Hide the working" : "Show the working"}</button>${ctx.u.work ? `<ol style="margin:14px 0 0;padding-left:20px;display:grid;gap:12px">
<li><strong>Attack</strong><br>${names(f.A, f.main)}</li><li><strong>Damage</strong><br>${f.main.atk} × ${f.main.morale}% morale${f.main.mult !== 1 ? " × " + f.main.mult : ""} = <b>${f.main.dmg}</b>${f.main.done < f.main.dmg ? `, of which ${f.main.done} finds a target` : ""}${f.main.dry ? ". Troops on land cannot damage ships" : ""}</li><li><strong>Spread</strong><br>The first unit listed takes damage first, what is left goes to the next: ${falls(f.D)}</li><li><strong>Striking back</strong><br>${names(f.D, f.back)}, × ${f.back.morale}% morale = <b>${f.back.dmg}</b>. A defender destroyed this round hits back at half.${f.back.dry ? " Troops on land cannot damage ships." : ""} ${falls(f.A)}</li></ol>` : ""}</div></section>`;
}
/* a closed battle: who was there, and their strength before and after */
function record(ctx, b) {
  const row = (q) => { const old = q.e == null, out = old ? q.x : !q.e; return `<tr><th scope="row" style="font-weight:400"><span style="display:flex;align-items:center;gap:10px">${sym(q.s, q.k, 22)}<span class="wrap">${esc(q.name || C.KIND[q.k].name)}</span></span></th><td class="mut">${q.s === b.att ? "Attacking" : "Defending"}</td><td class="n">${old ? "" : q.h == null ? "" : q.h}</td><td class="n"><b>${old ? "" : q.e}</b></td><td style="width:26%">${out ? `<strong class="amb">Destroyed</strong>` : old ? "Survived" : hpBar(q.s, q.e / (q.f || 1) * 100)}</td></tr>`; };
  const us = b.u.map((q) => (q.k ? q : Object.assign({}, live(ctx, q), q))).filter((q) => q.k).sort((x, y) => (x.s === b.att ? 0 : 1) - (y.s === b.att ? 0 : 1));
  return `<table class="tbl"><thead><tr><th scope="col" style="width:34%">Unit</th><th scope="col">Role</th><th scope="col" class="n">Before</th><th scope="col" class="n">After</th><th scope="col">Left</th></tr></thead><tbody>${us.map(row).join("")}</tbody></table>${(b.r || []).length ? `<div class="pad"><h3 style="font-size:14px;margin-bottom:6px">Rounds</h3>${b.r.map((r, i) => `<p class="num">Round ${i + 1}: attackers dealt ${r.hit}, defenders struck back for ${r.back}</p>`).join("")}</div>` : ""}`;
}
function mid(ctx, b) {
  if (!b) return `<div class="empty" style="padding:40px 56px"><p style="margin-bottom:14px">No battles yet. Pick who fights from the two sides’ lists, or start one from a unit on the map.</p><div style="display:flex;gap:8px"><a class="bt go" href="#forces?both">Pick from both sides</a><a class="bt" href="#map">Go to the map</a></div></div>`;
  return `<div class="sc">${b.open ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:1px;background:var(--ln)">${column(ctx, b, b.att)}${column(ctx, b, C.other(b.att))}</div>${estimate(ctx, b)}` : record(ctx, b)}</div>`;
}
/* how much each side has lost since its units joined this battle */
function losses(ctx, b) {
  const t = { r: [0, 0], b: [0, 0] }; b.u.forEach((q) => { const v = live(ctx, q); if (!v || q.h == null) return; t[v.s][0] += q.h; t[v.s][1] += Math.max(0, q.h - (q.x ? 0 : C.hpOf(ctx.doc, v))); });
  return ["r", "b"].map((s) => `<span class="${cls(s)}">${esc(C.SIDES[s].name)}</span> ${pc(t[s][1], t[s][0])}%`).join(", ");
}
function side(ctx, b) {
  if (!b) return `<div class="hd"><h2>Conditions</h2></div>`;
  const d = ctx.doc, o = b.o || {}, R = [["att", "Attacker wins"], ["def", "Defender holds"], ["draw", "Both pull back"]], say = (v) => (v > 0 ? "up " + v : v < 0 ? "down " + -v : "no change");
  const first = b.u.map((q) => live(ctx, q)).find((v) => v && v.lon != null && v.s !== b.att), land = b.open && first ? landAt(first.lon, first.lat) : null, tanks = land && land.rough && b.u.some((q) => (live(ctx, q) || {}).k === "tank");
  const slide = (k, s) => { const v = o[k] == null ? d.meter[s] : o[k]; return `<div style="margin-bottom:14px"><label for="m_${k}" style="display:block;font-weight:700">${k === "am" ? "Attacker" : "Defender"} morale <span class="${cls(s)}" style="font-weight:400">${esc(s === "r" ? "Pact" : "UN")}</span></label><div class="rng"><input type="range" id="m_${k}" min="0" max="100" value="${v}" data-slide="${k}" data-change="cbt.slide"><strong class="num" style="text-align:right">${v}%</strong></div>${o[k] == null ? `<span class="meta">The side’s political meter</span>` : `<button type="button" class="bt sm" data-act="cbt.meter" data-m="${k}">Back to the political meter, ${d.meter[s]}%</button>`}</div>`; };
  const m = (s, k) => `<div class="row" style="min-height:60px"><span class="t">${esc(C.SIDES[s].name)}<span class="meta" style="display:block">${d.meter[s]}% to <strong class="${cls(s)} num">${Math.max(0, Math.min(100, d.meter[s] + b[k]))}%</strong></span></span>${stepper(say(b[k]), "cbt.mless", "cbt.mmore", `data-m="${k}"`, C.SIDES[s].name + " meter change", 82)}</div>`;
  if (!b.open) return `<div class="hd"><h2>Result</h2><span class="mut">Closed at ${hhmm(b.done)}</span></div><div class="sc"><div class="pad"><p style="font-size:16px;font-weight:700;margin-bottom:12px">${(R.find((r) => r[0] === b.res) || ["", ""])[1]}</p><p>${["r", "b"].map((s) => `${esc(C.SIDES[s].name)} political meter: ${say(b[s === "r" ? "mr" : "mb"])}`).join("<br>")}</p></div><h3 class="sub">Announcement</h3><p class="pad wrap">${b.note ? esc(b.note) : `<span class="mut">None was written.</span>`}</p></div>`;
  const mult = o.mult || 1, guns = b.u.some((q) => (live(ctx, q) || {}).k === "artillery");
  return `<div class="hd"><h2>Conditions</h2><button type="button" class="bt sm" data-act="cbt.swap">Swap sides</button></div><div class="sc"><div class="pad" style="border-bottom:1px solid var(--ln)">${slide("am", b.att)}${slide("dm", C.other(b.att))}
<div style="font-weight:700;margin-bottom:6px" id="mulL">Multiplier on the attack</div><div class="seg" role="group" aria-labelledby="mulL">${MULT.map((v) => `<button type="button" style="padding:0 2px" aria-pressed="${mult === v}" data-act="cbt.mult" data-v="${v}">×${v}</button>`).join("")}</div>
<p class="hint" style="margin-top:8px">${land ? `<strong style="color:var(--ink)">The defenders stand in ${esc(landText(land).toLowerCase())}, ${esc(land.province)}.</strong> ${land.rough ? "That favours them: consider ×0.75 or ×0.5." : ""}${tanks ? " Tanks are slow there." : ""} ` : ""}Terrain, fortifications, surprise: whatever the chair rules.</p>
${guns ? `<label style="display:flex;gap:10px;align-items:flex-start;margin-top:12px"><input type="checkbox" id="far" style="width:18px;height:18px;margin:2px 0 0;accent-color:var(--ink)" data-change="cbt.far"${o.far ? " checked" : ""}><span>Artillery is out of reach: it hits and takes no damage</span></label>` : ""}</div>
<h2 class="sub">Result</h2><div class="pad" style="border-bottom:1px solid var(--ln)"><p class="meta" style="margin-bottom:10px">Strength lost so far: ${losses(ctx, b)}</p><div role="group" aria-label="Result" style="display:grid;gap:8px">${R.map(([k, t]) => `<button type="button" class="bt pickb" style="justify-content:flex-start" aria-pressed="${b.res === k}" data-act="cbt.res" data-r="${k}">${t}</button>`).join("")}</div></div>
<h3 class="sub">Political meter</h3>${m("r", "mr")}${m("b", "mb")}
<div class="pad"><label for="note" style="display:block;font-weight:700;margin-bottom:8px">Announcement for the Reaction phase</label><textarea rows="4" class="in" style="resize:none;min-height:96px" data-k="note" id="note" maxlength="2000" placeholder="What both sides hear when the result is read out">${esc(ctx.u.note != null && ctx.u.noteFor === b.id ? ctx.u.note : b.note)}</textarea></div></div>
<div class="ft" style="flex-direction:column"><button type="button" class="bt ${b.res ? "go" : ""}" aria-disabled="${!b.res}" data-act="cbt.close">Close this battle</button><p class="hint">${b.res ? "Takes destroyed units off the map and moves the meters." : "Pick a result first."}</p></div>`;
}
function listing(ctx, b) {
  const d = ctx.doc;
  return `<div class="hd"><h1>Battles</h1></div><div class="sc">${d.battles.length ? d.battles.map((x) => `<button type="button" class="row" aria-pressed="${b && x.id === b.id}" data-act="cbt.open" data-id="${esc(x.id)}" style="min-height:64px"><span class="t"><span style="display:block">Near ${esc(x.place)}</span><span class="meta" style="display:block"><span class="${cls(x.att)}">${x.att === "r" ? "Pact" : "UN"}</span> attacking, turn ${x.turn}${(x.r || []).length ? ", " + plural(x.r.length, "round") : ""}</span></span>${x.open ? '<strong class="amb">Open</strong>' : '<span class="mut">Closed</span>'}</button>`).join("") : `<p class="empty">None yet.</p>`}</div><div class="ft" style="flex-direction:column"><a class="bt" href="#forces?both">New battle from the lists</a><a class="bt" href="#map">New battle on the map</a></div>`;
}
export default {
  title: "Combat",
  mount(el, ctx) {
    const q = location.hash.split("?")[1]; if (q) ctx.u.cur = q;
    el.innerHTML = `<div style="flex:1;min-height:0;display:flex"><section class="pan l" id="cL" style="width:232px" aria-label="Battles"></section><main style="flex:1;min-width:0;display:flex;flex-direction:column"><div id="cMap" style="flex:none;height:190px;border-bottom:1px solid var(--ln)"></div><div id="cM" style="flex:1;min-height:0;display:flex;flex-direction:column"></div></main><section class="pan r" id="cR" style="width:328px" aria-label="Conditions and result"></section></div>`;
    /* while a slider moves only the estimate follows; the change is saved when it is let go */
    el.firstElementChild.addEventListener("input", (e) => {
      const k = e.target.dataset.slide, b = battle(ctx); if (!k || !b) return;
      e.target.nextElementSibling.textContent = e.target.value + "%"; ctx.u.slide = { id: b.id, o: { [k]: +e.target.value } };
      fill(document.getElementById("cM"), mid(ctx, b));
    });
    map = createMap(el.querySelector("#cMap"), { view: {}, onSelect: () => {} });
    ctx.u.centred = null;
  },
  update(ctx) {
    const b = battle(ctx), u = ctx.u;
    fill(document.getElementById("cL"), listing(ctx, b));
    fill(document.getElementById("cM"), mid(ctx, b));
    fill(document.getElementById("cR"), side(ctx, b));
    const ins = new Set(b ? b.u.map((q) => q.id) : []), pts = b ? b.u.map((q) => live(ctx, q)).filter((v) => v && v.lon != null) : [];
    map.update({ list: ctx.doc.units, doc: ctx.doc, hl: ins, dim: b ? ins : null, cities: true, units: true });
    if (b && u.centred !== b.id && pts.length) { u.centred = b.id;   /* zoomed so everyone in it fits the strip */
      const lon = pts.map((p) => p.lon), lat = pts.map((p) => p.lat), a = [Math.min(...lon), Math.max(...lon)], c = [Math.min(...lat), Math.max(...lat)], W = document.getElementById("cMap").clientWidth;
      map.center((a[0] + a[1]) / 2, (c[0] + c[1]) / 2, Math.max(700, Math.min(3600, 110 / ((c[1] - c[0]) * 0.0668 || 1e-6), (W - 160) * 19 / (a[1] - a[0] || 1e-6)))); }
  },
  theme(ctx) { this.update(ctx); },
  unmount() { if (map) map.destroy(); map = null; },
  noteFor: (ctx) => { const b = battle(ctx); return b ? b.id : null; },
  change: {
    "cbt.slide": async (f, ctx) => { const b = battle(ctx), k = f.dataset.slide; await ctx.act({ op: "battle.set", id: b.id, o: { [k]: +f.value } }); ctx.u.slide = null; ctx.redraw(); },
    "cbt.far": (f, ctx) => ctx.act({ op: "battle.set", id: battle(ctx).id, o: { far: f.checked } })
  },
  click: {
    "cbt.open": (b, ctx) => { Object.assign(ctx.u, { cur: b.dataset.id, note: null, all: null, slide: null }); ctx.redraw(); },
    "cbt.tick": (b, ctx) => { const x = battle(ctx), id = b.dataset.id; return ctx.act({ op: "battle.set", id: x.id, [b.getAttribute("aria-checked") === "true" ? "drop" : "add"]: id }); },
    "cbt.all": (b, ctx) => { const a = ctx.u.all = ctx.u.all || {}; a[b.dataset.s] = !a[b.dataset.s]; ctx.redraw(); },
    "cbt.work": (b, ctx) => { ctx.u.work = !ctx.u.work; ctx.redraw(); },
    "cbt.lose": (b, ctx) => { const x = battle(ctx), q = x.u.find((z) => z.id === b.dataset.id); return ctx.act({ op: "battle.set", id: x.id, lose: { id: b.dataset.id, x: q && q.x ? 0 : 1 } }); },
    "cbt.swap": (b, ctx) => { const x = battle(ctx); return ctx.act({ op: "battle.set", id: x.id, att: C.other(x.att) }); },
    "cbt.meter": (b, ctx) => ctx.act({ op: "battle.set", id: battle(ctx).id, o: { [b.dataset.m]: null } }),
    "cbt.mult": (b, ctx) => ctx.act({ op: "battle.set", id: battle(ctx).id, o: { mult: +b.dataset.v } }),
    "cbt.round": async (b, ctx) => {
      const x = battle(ctx), r = await ctx.act({ op: "battle.round", id: x.id, n: +b.dataset.n }); if (!r.ok) return;
      const now = battle(ctx), left = (s) => now.u.some((q) => { const v = live(ctx, q); return v && v.s === s && !q.x; });
      toast("Round " + b.dataset.n + " applied." + (!left(now.att) || !left(C.other(now.att)) ? " One side has nobody left: pick a result." : ""));
    },
    "cbt.res": (b, ctx) => {
      const x = battle(ctx), r = b.dataset.r, attR = x.att === "r";
      /* a starting suggestion for the meters that the chair can change */
      const win = r === "draw" ? 0 : (r === "att") === attR ? 1 : -1, mr = win * 3, mb = -win * 3;
      return ctx.act({ op: "battle.set", id: x.id, res: r, mr: x.res ? x.mr : mr, mb: x.res ? x.mb : mb });
    },
    "cbt.mless": (b, ctx) => { const x = battle(ctx), k = b.dataset.m; return ctx.act({ op: "battle.set", id: x.id, ["d" + k]: -1 }); },
    "cbt.mmore": (b, ctx) => { const x = battle(ctx), k = b.dataset.m; return ctx.act({ op: "battle.set", id: x.id, ["d" + k]: 1 }); },
    "cbt.close": async (b, ctx) => {
      const x = battle(ctx); if (!x.res) return;
      const note = ctx.u.noteFor === x.id && ctx.u.note != null ? ctx.u.note : x.note;
      if (note !== x.note) await ctx.act({ op: "battle.set", id: x.id, note });
      const r = await ctx.act({ op: "battle.close", id: x.id });
      if (r.ok) { ctx.u.note = null; toast("Battle closed. Destroyed units are off the map."); }
    }
  }
};
