/* Combat page. Pattern: split pane. Tick who fights on each side, and the estimate shows what one round would do. The site works out the numbers;
   a chair applies them and closes the battle. The political meters are changed on the Political page. */
import { esc, ic, I, fill, toast, sym, hhmm } from "../ui.js";
import { spot, cutNote, hpBar } from "../parts.js";
const C = window.Core, NEAR = 90;

const battle = (ctx) => { const d = ctx.doc, u = ctx.u; return d.battles.find((b) => b.id === u.cur) || d.battles.find((b) => b.open) || d.battles[0]; };
const live = (ctx, q) => ctx.doc.units.find((v) => v.id === q.id);
const pc = (a, b) => (b ? Math.round(a / b * 100) : 0);

/* one side: who is in the battle, in the order they take damage, then the ones close by */
function column(ctx, b, s) {
  const d = ctx.doc, att = b.att === s, inB = b.u.map((q) => ({ q, v: live(ctx, q) })).filter((r) => r.v && r.v.s === s), ids = new Set(b.u.map((q) => q.id)), pts = b.u.map((q) => live(ctx, q)).filter((v) => v && v.lon != null);
  const free = d.units.filter((v) => v.s === s && v.lon != null && !ids.has(v.id) && !d.battles.some((x) => x.open && x !== b && x.u.some((q) => q.id === v.id)));
  const near = free.filter((v) => pts.some((p) => C.km([p.lon, p.lat], [v.lon, v.lat]) < NEAR)), none = !pts.length, all = none || (ctx.u.all || {})[s], rest = all ? free : near, fit = inB.filter((r) => !r.q.x);
  const away = (v) => Math.round(Math.min(...pts.map((p) => C.km([p.lon, p.lat], [v.lon, v.lat]))));
  const line = (v, q) => { const on = !!q, dead = on && q.x;
    return `<div class="tw"><button type="button" role="checkbox" class="tick c${s}" data-rep aria-checked="${on}" data-act="cbt.tick" data-id="${esc(v.id)}"><span class="box">${on ? ic(I.yes, 14, 2.5) : ""}</span>${sym(s, v.k, 24)}<span style="min-width:0"><span class="wrap" style="display:block;${dead ? "text-decoration:line-through" : ""}">${esc(v.name)}</span><span class="meta wrap" style="display:block">${dead ? `<strong class="amb">Destroyed</strong>` : esc(C.KIND[v.k].name + ", " + (on || none ? spot(v).replace(/^At /, "at ") : away(v) + " km away")) + cutNote(v)}</span></span>${dead ? "" : `<span class="num">${C.hpOf(d, v)}<span class="meta"> of ${C.power(d, v.k).hp}</span>${hpBar(s, C.percent(d, v))}<span class="meta">attack ${C.attackOf(d, v)}</span></span>`}</button>${dead ? `<button type="button" class="bt sm" data-rep style="margin-right:14px" data-act="cbt.lose" data-id="${esc(v.id)}" aria-label="Spare ${esc(v.name)}" title="Take the loss back">Spare</button>` : ""}</div>`; };
  return `<section class="c${s}" style="border-top:4px solid var(--c);background:var(--b1);min-width:0" aria-label="${esc(C.SIDES[s].name)}"><div style="padding:12px 14px;border-bottom:1px solid var(--ln);display:flex;justify-content:space-between;align-items:baseline;gap:8px"><div><span class="meta">${att ? "Attacking" : "Defending"}</span><h2 style="font-size:16px;line-height:1.3">${esc(C.SIDES[s].name)}</h2><span class="meta num">Attack ${fit.reduce((t, r) => t + C.attackOf(d, r.v), 0)}, strength ${fit.reduce((t, r) => t + C.hpOf(d, r.v), 0)}</span></div><div style="text-align:right;white-space:nowrap"><strong class="num" style="font-size:20px">${fit.length}</strong> <span class="meta">fighting</span></div></div>
${inB.map((r) => line(r.v, r.q)).join("")}${inB.length ? "" : `<p class="empty">Nobody yet. Tick a unit below.</p>`}
<div style="padding:12px 14px 6px;display:flex;justify-content:space-between;align-items:baseline;gap:8px"><h3 style="font-size:12px;font-weight:400" class="mut">${none ? "On the map" : all ? "All others on the map" : "Close by, within " + NEAR + " km"}</h3>${none ? "" : `<button type="button" class="bt sm" data-act="cbt.all" data-s="${s}">${all ? "Only close by" : "Show all"}</button>`}</div>${rest.length ? rest.map((v) => line(v, null)).join("") : `<p class="hint" style="padding:0 14px 14px">${none ? "Nobody on the map." : "Nobody else" + (all ? "" : " close by") + "."}</p>`}</section>`;
}
/* what one round would do, as the old combat calculator showed it: the numbers, unit by unit, then the working */
function estimate(ctx, b) {
  const f = C.fight(ctx.doc, b), n = (b.r || []).length + 1, A = C.SIDES[b.att].name, D = C.SIDES[C.other(b.att)].name;
  if (!f) return `<section class="pad"><h2 style="font-size:16px;margin-bottom:6px">Round ${n}</h2><p class="mut">${n > 1 && b.u.length ? "One side has nobody left to fight. Tick more units, or close the battle." : "Tick at least one unit on each side to see what a round would do."}</p></section>`;
  const dead = (L) => L.filter((l) => !l.now).length, sum = (L, k) => L.reduce((t, l) => t + l[k], 0), hp = sum(f.D, "was"), hpA = sum(f.A, "was");
  const big = (t, v, note, c) => `<div><span class="meta">${t}</span><strong class="${c || ""}">${v}</strong><span class="meta">${note}</span></div>`;
  const row = (l, role) => `<tr><th scope="row" style="font-weight:400"><span style="display:flex;align-items:center;gap:10px">${sym(l.s, l.k, 20)}<span class="wrap" style="min-width:0">${esc(l.name)}<span class="meta" style="display:block">${role}</span></span></span></th><td class="n">${l.atk}</td><td class="n">${l.was}</td><td class="n"><b>${l.now}</b></td><td class="n">${l.now - l.was ? "−" + (l.was - l.now) : "0"}</td><td style="width:20%">${l.now ? hpBar(l.s, l.now / l.full * 100) : `<strong class="amb">Destroyed</strong>`}</td><td style="text-align:right"><button type="button" class="bt sm" data-rep data-act="cbt.lose" data-id="${esc(l.id)}" aria-label="Destroy ${esc(l.name)}" title="The chair counts it as destroyed">Destroy</button></td></tr>`;
  const names = (L, h) => L.map((l) => `${esc(l.name)} ${l.atk}`).join(" + ") + (L.length > 1 ? ` = <b>${h.atk}</b>` : "");
  const falls = (L) => L.map((l) => `${esc(l.name)} ${l.was} to <b>${l.now}</b>`).join(", ");
  /* the first line stays in sight while the lists above are scrolled */
  return `<div class="hd est"><h2>Round ${n}, estimate</h2><span class="num" style="margin-right:auto">${f.main.done} dealt, ${f.back.done} struck back</span><button type="button" class="bt go" data-act="cbt.round" data-n="${n}">Apply this round</button></div>
<section style="background:var(--b1)" aria-label="Estimate"><div class="sum" style="grid-template-columns:repeat(4,1fr)">${big("Damage dealt", f.main.done, pc(f.main.done, hp) + "% of " + hp + " strength")}${big("Defenders destroyed", dead(f.D) + " <small>of " + f.D.length + "</small>", esc(D), "")}${big("Struck back", f.back.done, pc(f.back.done, hpA) + "% of " + hpA + " strength")}${big("Attackers destroyed", dead(f.A) + " <small>of " + f.A.length + "</small>", esc(A), "")}</div>
<table class="tbl"><thead><tr><th scope="col" style="width:32%">Unit</th><th scope="col" class="n">Attack</th><th scope="col" class="n">Strength</th><th scope="col" class="n">After</th><th scope="col" class="n">Change</th><th scope="col">Left</th><th scope="col"><span class="vh">By hand</span></th></tr></thead><tbody>${f.A.map((l) => row(l, "Attacking")).join("")}${f.D.map((l) => row(l, "Defending")).join("")}</tbody></table>
<div class="pad"><button type="button" class="bt sm" data-act="cbt.work" aria-expanded="${!!ctx.u.work}">${ctx.u.work ? "Hide the working" : "Show the working"}</button>${ctx.u.work ? `<ol style="margin:14px 0 0;padding-left:20px;display:grid;gap:12px">
<li><strong>Attack</strong><br>${names(f.A, f.main)}</li><li><strong>Damage</strong><br>${f.main.atk} × ${f.main.morale}% morale = <b>${f.main.dmg}</b>${f.main.done < f.main.dmg ? `, of which ${f.main.done} finds a target` : ""}${f.main.dry ? ". Troops on land cannot damage ships" : ""}</li><li><strong>Spread</strong><br>The first unit listed takes damage first, what is left goes to the next: ${falls(f.D)}</li><li><strong>Striking back</strong><br>${names(f.D, f.back)}, × ${f.back.morale}% morale = <b>${f.back.dmg}</b>. A defender destroyed this round hits back at half.${f.back.dry ? " Troops on land cannot damage ships." : ""} ${falls(f.A)}</li></ol>` : ""}</div></section>`;
}
/* a closed battle: who was there, and their strength before and after */
function record(ctx, b) {
  const row = (q) => { const old = q.e == null, out = old ? q.x : !q.e; return `<tr><th scope="row" style="font-weight:400"><span style="display:flex;align-items:center;gap:10px">${sym(q.s, q.k, 22)}<span class="wrap">${esc(q.name || C.KIND[q.k].name)}</span></span></th><td class="mut">${q.s === b.att ? "Attacking" : "Defending"}</td><td class="n">${old ? "" : q.h == null ? "" : q.h}</td><td class="n"><b>${old ? "" : q.e}</b></td><td style="width:26%">${out ? `<strong class="amb">Destroyed</strong>` : old ? "Survived" : hpBar(q.s, q.e / (q.f || 1) * 100)}</td></tr>`; };
  const us = b.u.map((q) => (q.k ? q : Object.assign({}, live(ctx, q), q))).filter((q) => q.k).sort((x, y) => (x.s === b.att ? 0 : 1) - (y.s === b.att ? 0 : 1));
  return `<table class="tbl"><thead><tr><th scope="col" style="width:34%">Unit</th><th scope="col">Role</th><th scope="col" class="n">Before</th><th scope="col" class="n">After</th><th scope="col">Left</th></tr></thead><tbody>${us.map(row).join("")}</tbody></table>${(b.r || []).length ? `<div class="pad"><h3 style="font-size:14px;margin-bottom:6px">Rounds</h3>${b.r.map((r, i) => `<p class="num">Round ${i + 1}: attackers dealt ${r.hit}, defenders struck back for ${r.back}</p>`).join("")}</div>` : ""}<div class="pad"><h3 style="font-size:14px;margin-bottom:6px">Announcement</h3><p class="wrap">${b.note ? esc(b.note) : `<span class="mut">None was written.</span>`}</p></div>`;
}
function mid(ctx, b) {
  if (!b) return `<div class="empty" style="padding:40px 56px"><p style="margin-bottom:14px">No battles yet. Pick who fights from the two sides’ lists, or start one from a unit on the map.</p><div style="display:flex;gap:8px"><a class="bt go" href="#forces?both">Pick from both sides</a><a class="bt" href="#map">Go to the map</a></div></div>`;
  return `<div class="sc">${b.open ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:1px;background:var(--ln)">${column(ctx, b, b.att)}${column(ctx, b, C.other(b.att))}</div>${estimate(ctx, b)}` : record(ctx, b)}</div>`;
}
/* the bar above the lists: which battle, and what the chair can set in it */
function bar(ctx, b) {
  if (!b) return "";
  const guns = b.open && b.u.some((q) => (live(ctx, q) || {}).k === "artillery");
  return `${picker(ctx, b)}${b.open ? `<button type="button" class="bt" data-act="cbt.swap">Swap sides</button>` : `<span class="mut">Closed at ${hhmm(b.done)}</span>`}${guns ? `<label style="display:flex;gap:10px;align-items:center;margin-left:8px"><input type="checkbox" id="far" style="width:18px;height:18px;margin:0;accent-color:var(--ink)" data-change="cbt.far"${(b.o || {}).far ? " checked" : ""}><span>Artillery is out of reach: it hits and takes no damage</span></label>` : ""}`;
}
/* the end of a battle: what is read out, and closing it */
function foot(ctx, b) {
  if (!b || !b.open) return "";
  const over = (b.r || []).length > 0 && !C.fight(ctx.doc, b);
  return `<div style="flex:1;min-width:0"><label for="note" style="display:block;font-weight:700;margin-bottom:6px">Announcement for the Reaction phase</label><textarea rows="2" class="in" style="resize:none;min-height:56px" data-k="note" id="note" maxlength="2000" placeholder="What both sides hear when the result is read out">${esc(ctx.u.note != null && ctx.u.noteFor === b.id ? ctx.u.note : b.note)}</textarea></div>
<div style="flex:none;width:232px;display:flex;flex-direction:column;justify-content:flex-end;gap:6px"><p class="hint">Takes destroyed units off the map.</p><button type="button" class="bt ${over ? "go" : ""}" style="min-height:56px" data-act="cbt.close">Close this battle</button></div>`;
}
/* which battle the page shows: only a choice when there is more than one */
const picker = (ctx, b) => (ctx.doc.battles.length < 2 ? "" : `<select class="in" id="cbtP" aria-label="Battle to show" data-change="cbt.pick">${ctx.doc.battles.map((x) => `<option value="${esc(x.id)}"${x.id === b.id ? " selected" : ""}>Battle ${C.battleNo(ctx.doc, x)}, turn ${x.turn}, ${x.open ? "open" : "closed"}</option>`).join("")}</select>`);
export default {
  title: "Combat",
  mount(el, ctx) {
    const q = location.hash.split("?")[1]; if (q) ctx.u.cur = q;
    el.innerHTML = `<main style="flex:1;min-width:0;min-height:0;display:flex;flex-direction:column"><h1 class="vh">Combat</h1><div class="cbar" id="cP"></div><div id="cM" style="flex:1;min-height:0;display:flex;flex-direction:column"></div><div class="ft" id="cF" style="gap:16px"></div></main>`;
  },
  update(ctx) {
    const b = battle(ctx), $ = (id) => document.getElementById(id);
    $("cP").hidden = !b; $("cF").hidden = !b || !b.open;
    fill($("cP"), bar(ctx, b)); fill($("cM"), mid(ctx, b)); fill($("cF"), foot(ctx, b));
  },
  noteFor: (ctx) => { const b = battle(ctx); return b ? b.id : null; },
  change: {
    "cbt.pick": (f, ctx) => { Object.assign(ctx.u, { cur: f.value, note: null, all: null }); ctx.redraw(); },
    "cbt.far": (f, ctx) => ctx.act({ op: "battle.set", id: battle(ctx).id, o: { far: f.checked } })
  },
  click: {
    "cbt.tick": (b, ctx) => { const x = battle(ctx), id = b.dataset.id; return ctx.act({ op: "battle.set", id: x.id, [b.getAttribute("aria-checked") === "true" ? "drop" : "add"]: id }); },
    "cbt.all": (b, ctx) => { const a = ctx.u.all = ctx.u.all || {}; a[b.dataset.s] = !a[b.dataset.s]; ctx.redraw(); },
    "cbt.work": (b, ctx) => { ctx.u.work = !ctx.u.work; ctx.redraw(); },
    "cbt.lose": (b, ctx) => { const x = battle(ctx), q = x.u.find((z) => z.id === b.dataset.id); return ctx.act({ op: "battle.set", id: x.id, lose: { id: b.dataset.id, x: q && q.x ? 0 : 1 } }); },
    "cbt.swap": (b, ctx) => { const x = battle(ctx); return ctx.act({ op: "battle.set", id: x.id, att: C.other(x.att) }); },
    "cbt.round": async (b, ctx) => {
      const x = battle(ctx), r = await ctx.act({ op: "battle.round", id: x.id, n: +b.dataset.n }); if (!r.ok) return;
      const now = battle(ctx), left = (s) => now.u.some((q) => { const v = live(ctx, q); return v && v.s === s && !q.x; });
      toast("Round " + b.dataset.n + " applied." + (!left(now.att) || !left(C.other(now.att)) ? " One side has nobody left." : ""));
    },
    "cbt.close": async (b, ctx) => {
      const x = battle(ctx);
      const note = ctx.u.noteFor === x.id && ctx.u.note != null ? ctx.u.note : x.note;
      if (note !== x.note) await ctx.act({ op: "battle.set", id: x.id, note });
      const r = await ctx.act({ op: "battle.close", id: x.id });
      if (r.ok) { ctx.u.note = null; toast("Battle closed. If it moved the meters, change them on the Political page."); }
    }
  }
};
