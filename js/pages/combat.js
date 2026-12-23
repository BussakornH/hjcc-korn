/* Combat page. Pattern: split pane. One board that is always there: tick who fights on each side, and the estimate shows what they would do to each other.
   The site works out the numbers and a chair applies them, as often as they like. The political meters are changed on the Political page. */
import { esc, ic, I, fill, toast, sym, num } from "../ui.js";
import { spot, cutNote, hpBar } from "../parts.js";
const C = window.Core, NEAR = 90;

const pc = (a, b) => (b ? Math.round(a / b * 100) : 0), set = (ctx, a) => ctx.act(Object.assign({ op: "combat.set" }, a));
const fighters = (ctx) => ctx.doc.combat.u.map((id) => ctx.doc.units.find((v) => v.id === id)).filter((v) => v && v.lon != null);

/* one side: who fights, in the order they take damage, then the ones close by */
function column(ctx, s) {
  const d = ctx.doc, att = d.combat.att === s, pts = fighters(ctx), fit = pts.filter((v) => v.s === s), free = d.units.filter((v) => v.s === s && v.lon != null && !pts.includes(v));
  const near = free.filter((v) => pts.some((p) => C.km([p.lon, p.lat], [v.lon, v.lat]) < NEAR)), none = !pts.length, all = none || (ctx.u.all || {})[s], rest = all ? free : near;
  const away = (v) => Math.round(Math.min(...pts.map((p) => C.km([p.lon, p.lat], [v.lon, v.lat]))));
  const line = (v, on) => `<div class="tw"><button type="button" role="checkbox" class="tick c${s}" data-rep aria-checked="${on}" data-act="cbt.tick" data-id="${esc(v.id)}"><span class="box">${on ? ic(I.yes, 14, 2.5) : ""}</span>${sym(s, v.k, 24)}<span style="min-width:0"><span class="wrap" style="display:block">${esc(v.name)}</span><span class="meta wrap" style="display:block">${esc(C.KIND[v.k].name + ", " + (on || none ? spot(v).replace(/^At /, "at ") : away(v) + " km away")) + cutNote(v)}</span></span><span class="num">${C.hpOf(d, v)}<span class="meta"> of ${C.power(d, v.k).hp}</span>${hpBar(s, C.percent(d, v))}<span class="meta">attack ${C.attackOf(d, v)}</span></span></button></div>`;
  return `<section class="c${s}" style="border-top:4px solid var(--c);background:var(--b1);min-width:0" aria-label="${esc(C.SIDES[s].name)}"><div style="padding:12px 14px;border-bottom:1px solid var(--ln);display:flex;justify-content:space-between;align-items:baseline;gap:8px"><div><span class="meta">${att ? "Attacking" : "Defending"}</span><h2 style="font-size:16px;line-height:1.3">${esc(C.SIDES[s].name)}</h2><span class="meta num">Attack ${num(fit.reduce((t, v) => t + C.attackOf(d, v), 0))}, strength ${num(fit.reduce((t, v) => t + C.hpOf(d, v), 0))}</span></div><div style="text-align:right;white-space:nowrap"><strong class="num" style="font-size:20px">${fit.length}</strong> <span class="meta">fighting</span></div></div>
${fit.map((v) => line(v, true)).join("")}${fit.length ? "" : `<p class="empty">Nobody yet. Tick a unit below.</p>`}
<div style="padding:12px 14px 6px;display:flex;justify-content:space-between;align-items:baseline;gap:8px"><h3 style="font-size:12px;font-weight:400" class="mut">${none ? "On the map" : all ? "All others on the map" : "Close by, within " + NEAR + " km"}</h3>${none ? "" : `<button type="button" class="bt sm" data-act="cbt.all" data-s="${s}">${all ? "Only close by" : "Show all"}</button>`}</div>${rest.length ? rest.map((v) => line(v, false)).join("") : `<p class="hint" style="padding:0 14px 14px">${none ? "Nobody on the map." : "Nobody else" + (all ? "" : " close by") + "."}</p>`}</section>`;
}
/* what they would do to each other, as the old combat calculator showed it: the numbers, unit by unit, then the working */
function estimate(ctx) {
  const c = ctx.doc.combat, f = C.fight(ctx.doc), A = C.SIDES[c.att].name, D = C.SIDES[C.other(c.att)].name;
  if (!f) return `<section class="pad"><h2 style="font-size:16px;margin-bottom:6px">Estimate</h2><p class="mut">Tick at least one unit on each side to see the damage.</p></section>`;
  const dead = (L) => L.filter((l) => !l.now).length, sum = (L, k) => L.reduce((t, l) => t + l[k], 0), hp = sum(f.D, "was"), hpA = sum(f.A, "was");
  const big = (t, v, note, c) => `<div><span class="meta">${t}</span><strong class="${c || ""}">${v}</strong><span class="meta">${note}</span></div>`;
  const row = (l, role) => `<tr><th scope="row" style="font-weight:400"><span style="display:flex;align-items:center;gap:10px">${sym(l.s, l.k, 20)}<span class="wrap" style="min-width:0">${esc(l.name)}<span class="meta" style="display:block">${role}</span></span></span></th><td class="n">${l.atk}</td><td class="n">${l.was}</td><td class="n"><b>${l.now}</b></td><td class="n">${l.now - l.was ? "−" + (l.was - l.now) : "0"}</td><td style="width:20%">${l.now ? hpBar(l.s, l.now / l.full * 100) : `<strong class="amb">Destroyed</strong>`}</td></tr>`;
  const names = (L, h) => L.map((l) => `${esc(l.name)} ${l.atk}`).join(" + ") + (L.length > 1 ? ` = <b>${num(h.atk)}</b>` : "");
  const falls = (L) => L.map((l) => `${esc(l.name)} ${l.was} to <b>${l.now}</b>`).join(", ");
  /* the first line stays in sight while the lists above are scrolled */
  return `<div class="hd est"><h2>Estimate</h2><span class="num" style="margin-right:auto">${num(f.main.done)} dealt, ${num(f.back.done)} struck back</span><button type="button" class="bt go" data-act="cbt.hit" data-n="${c.n + 1}" data-seen="${esc(C.lineOf(ctx.doc))}">Apply damage</button></div>
<section style="background:var(--b1)" aria-label="Estimate"><div class="sum" style="grid-template-columns:repeat(4,1fr)">${big("Damage dealt", num(f.main.done), pc(f.main.done, hp) + "% of " + num(hp) + " strength")}${big("Defenders destroyed", dead(f.D) + " <small>of " + f.D.length + "</small>", esc(D), "")}${big("Struck back", num(f.back.done), pc(f.back.done, hpA) + "% of " + num(hpA) + " strength")}${big("Attackers destroyed", dead(f.A) + " <small>of " + f.A.length + "</small>", esc(A), "")}</div>
<table class="tbl"><thead><tr><th scope="col" style="width:32%">Unit</th><th scope="col" class="n">Attack</th><th scope="col" class="n">Strength</th><th scope="col" class="n">After</th><th scope="col" class="n">Change</th><th scope="col">Left</th></tr></thead><tbody>${f.A.map((l) => row(l, "Attacking")).join("")}${f.D.map((l) => row(l, "Defending")).join("")}</tbody></table>
<div class="pad"><button type="button" class="bt sm" data-act="cbt.work" aria-expanded="${!!ctx.u.work}">${ctx.u.work ? "Hide the working" : "Show the working"}</button>${ctx.u.work ? `<ol style="margin:14px 0 0;padding-left:20px;display:grid;gap:12px">
<li><strong>Attack</strong><br>${names(f.A, f.main)}</li><li><strong>Damage</strong><br>${num(f.main.atk)} × ${f.main.morale}% morale = <b>${num(f.main.dmg)}</b>${f.main.done < f.main.dmg ? `, of which ${num(f.main.done)} finds a target` : ""}${f.main.dry ? ". Troops on land cannot damage ships" : ""}</li><li><strong>Spread</strong><br>The first unit listed takes damage first, what is left goes to the next: ${falls(f.D)}</li><li><strong>Striking back</strong><br>${names(f.D, f.back)}, × ${f.back.morale}% morale = <b>${num(f.back.dmg)}</b>. A defender destroyed here hits back at half.${f.back.dry ? " Troops on land cannot damage ships." : ""} ${falls(f.A)}</li></ol>` : ""}</div></section>`;
}
/* the bar above the lists: what the chair can set, and an empty board again */
function bar(ctx) {
  const us = fighters(ctx), far = ctx.doc.combat.far;
  return `<button type="button" class="bt" data-act="cbt.swap">Swap sides</button>${us.some((v) => v.k === "artillery") ? `<label style="display:flex;gap:10px;align-items:center;margin-left:8px"><input type="checkbox" id="far" style="width:18px;height:18px;margin:0;accent-color:var(--ink)" data-change="cbt.far"${far ? " checked" : ""}><span>Artillery is out of reach: it hits and takes no damage</span></label>` : ""}${us.length ? `<button type="button" class="bt" style="margin-left:auto" data-act="cbt.none">Untick all</button>` : ""}`;
}
export default {
  title: "Combat",
  mount(el) {
    el.innerHTML = `<main style="flex:1;min-width:0;min-height:0;display:flex;flex-direction:column"><h1 class="vh">Combat</h1><div class="cbar" id="cP"></div><div id="cM" style="flex:1;min-height:0;display:flex;flex-direction:column"></div></main>`;
  },
  update(ctx) {
    const $ = (id) => document.getElementById(id), c = ctx.doc.combat, any = ctx.doc.units.some((v) => v.lon != null);
    $("cP").hidden = !any; fill($("cP"), bar(ctx));
    fill($("cM"), any ? `<div class="sc"><div style="display:grid;grid-template-columns:1fr 1fr;gap:1px;background:var(--ln)">${column(ctx, c.att)}${column(ctx, C.other(c.att))}</div>${estimate(ctx)}</div>`
      : `<div class="empty" style="padding:40px 56px"><p style="margin-bottom:14px">No units on the map yet. Once they are placed, tick who fights here.</p><a class="bt go" style="display:inline-flex" href="#map">Go to the map</a></div>`);
  },
  change: { "cbt.far": (f, ctx) => set(ctx, { far: f.checked }) },
  click: {
    "cbt.tick": (b, ctx) => set(ctx, { [b.getAttribute("aria-checked") === "true" ? "drop" : "add"]: b.dataset.id }),
    "cbt.none": (b, ctx) => set(ctx, { units: [] }),
    "cbt.all": (b, ctx) => { const a = ctx.u.all = ctx.u.all || {}; a[b.dataset.s] = !a[b.dataset.s]; ctx.redraw(); },
    "cbt.work": (b, ctx) => { ctx.u.work = !ctx.u.work; ctx.redraw(); },
    "cbt.swap": (b, ctx) => set(ctx, { att: C.other(ctx.doc.combat.att) }),
    "cbt.hit": async (b, ctx) => {
      const f = C.fight(ctx.doc), dead = f ? f.A.concat(f.D).filter((l) => !l.now).map((l) => l.name) : [], r = await ctx.act({ op: "combat.hit", n: +b.dataset.n, seen: b.dataset.seen });
      if (r.ok) toast("Damage applied." + (dead.length ? " Destroyed: " + dead.slice(0, 4).join(", ") + (dead.length > 4 ? " and " + (dead.length - 4) + " more" : "") + "." : ""));
    }
  }
};
