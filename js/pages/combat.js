/* Combat page. Pattern: split pane. One board that is always there: tick who fights on each side, and the estimate shows what they would do to each other.
   The site works out the numbers and a chair applies them, as often as they like. The political meters are changed on the Political page. */
import { esc, ic, I, fill, flag, toast, num, cls, plural } from "../ui.js";
import { spot, stateNote, hpBar } from "../parts.js";
import * as SF from "../special.js";
const C = window.Core, NEAR = 100;

/* why a unit does nothing in this fight, from fight() in core.js */
const WHY = { none: () => "no attack of its own", weak: () => "too weak to attack", match: () => "cannot hurt anybody here", hid: () => "its targets are submerged or hidden", out: () => "switched off this turn", mute: () => "anti-air switched off this turn", far: (w) => `nearest target ${num(w.gap)} km away, reaches ${num(w.far)} km` };
const because = (l) => (l.why ? WHY[l.why.t](l.why) : l.out ? "out of range" : "");
const pc = (a, b) => (b ? Math.round(a / b * 100) : 0), set = (ctx, a) => ctx.lineup(a);
const fighters = (ctx) => ctx.doc.combat.u.map((id) => ctx.doc.units.find((v) => v.id === id)).filter((v) => v && v.lon != null);

/* one side: who fights, in the order they take damage, then the ones close by */
function column(ctx, s, far) {
  const d = ctx.doc, att = d.combat.att === s, pts = fighters(ctx), fit = pts.filter((v) => v.s === s), free = d.units.filter((v) => v.s === s && v.lon != null && !(v.on && C.isLand(v)) && !pts.includes(v));
  const near = free.filter((v) => pts.some((p) => C.km([p.lon, p.lat], [v.lon, v.lat]) < NEAR)), none = !pts.length, all = none || (ctx.u.all || {})[s], rest = all ? free : near;
    /* too far to hit or be hit by anyone ticked on the other side */
  const foes = pts.some((p) => p.s !== s), away = (v) => Math.round(Math.min(...pts.filter((p) => !foes || p.s !== s).map((p) => C.km([p.lon, p.lat], [v.lon, v.lat])))) + (foes ? " km from the enemy" : " km away"), out = (v, on) => { const l = on && far.get(v.id), t = !foes ? "" : on ? (l && !["out", "mute"].includes((l.why || {}).t) ? because(l) : "") : C.inRange(d, v, pts) ? "" : "out of reach"; return t ? `, <span class="${l && l.out ? "amb" : ""}">${esc(t)}</span>` : ""; };
  const line = (v, on) => `<div class="tw"><button type="button" role="checkbox" class="tick c${s}" data-rep aria-checked="${on}" data-act="cbt.tick" data-id="${esc(v.id)}"><span class="box">${on ? ic(I.yes, 14, 2.5) : ""}</span>${SF.mark(ctx, v, 24)}<span style="min-width:0"><span class="wrap" style="display:block">${esc(v.name)}</span><span class="meta wrap" style="display:block">${esc(SF.kindOf(ctx, v) + ", " + (on || none ? spot(v).replace(/^At /, "at ") : away(v))) + out(v, on) + stateNote(d, v)}</span></span><span class="num">${C.hpOf(d, v)}<span class="meta"> of ${C.fullOf(d, v)}</span>${hpBar(s, C.percent(d, v))}<span class="meta">attack ${C.attackOf(d, v)}</span></span></button></div>`;
  return `<section class="c${s}" style="background:var(--b1);min-width:0" aria-label="${esc(C.SIDES[s].name)}"><div style="padding:12px 14px;border-bottom:1px solid var(--ln);display:flex;justify-content:space-between;align-items:baseline;gap:8px"><div><span class="meta">${att ? "Attacking" : "Defending"}</span><h2 style="font-size:17px;line-height:1.35;display:flex;align-items:center;gap:8px">${flag(s, 16)}${esc(C.SIDES[s].name)}</h2><span class="meta num">Attack ${num(fit.reduce((t, v) => t + C.attackOf(d, v), 0))}, strength ${num(fit.reduce((t, v) => t + C.hpOf(d, v), 0))}</span></div><div style="text-align:right;white-space:nowrap"><strong class="num" style="font-size:20px">${fit.length}</strong> <span class="meta">fighting</span></div></div>
${fit.map((v) => line(v, true)).join("")}${fit.length ? "" : `<p class="empty">Nobody yet. Tick a unit below.</p>`}
<div style="padding:12px 14px 6px;display:flex;justify-content:space-between;align-items:baseline;gap:8px"><h3 style="font-size:12px;font-weight:400" class="mut">${none ? "On the map" : all ? "All others on the map" : "Close by, within " + NEAR + " km"}</h3>${none ? "" : `<button type="button" class="bt sm" data-act="cbt.all" data-s="${s}">${all ? "Only close by" : "Show all"}</button>`}</div>${rest.length ? rest.map((v) => line(v, false)).join("") : `<p class="hint" style="padding:0 14px 14px">${none ? "Nobody on the map." : "Nobody else" + (all ? "" : " close by") + "."}</p>`}</section>`;
}
/* what they would do to each other, as the old combat calculator showed it: the numbers, unit by unit, then the working */
function estimate(ctx) {
  const c = ctx.doc.combat, f = C.fight(ctx.doc), A = C.SIDES[c.att].name, D = C.SIDES[C.other(c.att)].name;
  if (!f) return `<section class="pad"><h2 style="font-size:16px;margin-bottom:6px">Estimate</h2><p class="mut">Tick at least one unit on each side to see the damage.</p></section>`;
  const dead = (L) => L.filter((l) => !l.now).length, sum = (L, k) => L.reduce((t, l) => t + l[k], 0), hp = sum(f.D, "was"), hpA = sum(f.A, "was");
  const big = (t, v, note, c) => `<div><span class="meta">${t}</span><strong class="${c || ""}">${v}</strong><span class="meta">${note}</span></div>`;
  const row = (l, role, note = because(l)) => `<tr><th scope="row" style="font-weight:400"><span style="display:flex;align-items:center;gap:10px">${SF.mark(ctx, ctx.doc.units.find((v) => v.id === l.id) || l, 20)}<span class="wrap" style="min-width:0">${esc(l.name)}<span class="meta" style="display:block">${role}${note ? `, <span class="${l.out ? "amb" : ""}">${esc(note)}</span>` : ""}</span></span></span></th><td class="n">${l.atk}${l.flak ? `<span class="meta" style="display:block" title="Built-in anti-air, only against planes">+${l.flak} anti-air</span>` : ""}</td><td class="n">${l.was}</td><td class="n"><b>${l.now}</b></td><td class="n">${l.now - l.was ? "−" + (l.was - l.now) : "0"}</td><td style="width:20%">${l.now ? hpBar(l.s, l.now / l.full * 100) : `<strong class="amb">${l.with ? "Lost with " + esc(l.with) : "Destroyed"}</strong>`}</td></tr>`;
  const all = f.A.concat(f.D), who = (id) => { const l = all.find((q) => q.id === id); return `<span class="${cls(l.s)}">${esc(l.name)}</span>`; }, TIMES = { 0.25: "¼", 0.5: "½", 0.75: "¾", 1: "1", 1.5: "1½", 2: "2" };
  /* every shot: who at whom, and how its number comes about. part: what an earlier target left of the unit's fire */
  const shots = (h) => (h.hits.length ? `<ul class="shots">${h.hits.map((s) => `<li><span>${who(s.from)}${s.built ? " (built-in anti-air)" : ""} at ${who(s.to)}</span><span class="num mut">${s.ground ? `fire from the ground, ${Math.round(s.mult * 100)}% of its attack of ${s.atk}` : `${s.atk} × ${TIMES[s.mult] || s.mult} × ${h.morale}%${s.part < 0.995 ? `, with ${Math.round(s.part * 100)}% of its fire left` : ""}`}</span><b class="num">${Math.round(s.dmg)}</b></li>`).join("")}</ul>` : "<br>Nobody can hit anything.") + (h.idle.length ? `<p class="mut" style="margin-top:4px">Nothing to hit: ${h.idle.map(who).join(", ")}.</p>` : "") + (h.far.length ? `<p class="mut" style="margin-top:4px">No enemy in range: ${h.far.map((id) => `${who(id)} (${num(C.fireOf(ctx.doc, all.find((q) => q.id === id).k))} km)`).join(", ")}.</p>` : "") + (h.jam ? `<p class="mut" style="margin-top:4px">Electronic warfare halves this side’s anti-air within its range.</p>` : "");
  const apart = f.A.concat(f.D).every((l) => l.out), idle = apart || (!f.main.done && !f.back.done), sunk = (s) => f.sunk.filter((l) => l.s === s), aboard = (s, side) => { const n = sunk(s).length; return esc(side) + (n ? `, and ${plural(n, "unit")} on board` : ""); };
  /* the first line stays in sight while the lists above are scrolled */
  return `<div class="hd est"><h2>Estimate</h2><span class="num" style="margin-right:auto">${num(f.main.done)} dealt, ${num(f.back.done)} struck back</span><button type="button" class="bt ${idle ? "" : "go"}" data-act="cbt.hit" data-n="${c.n + 1}" data-seen="${esc(C.lineOf(ctx.doc))}">Apply damage</button></div>${idle ? `<p class="pad amb" role="alert" style="border-bottom:1px solid var(--ln)"><strong>${apart ? "Nobody here can hit an enemy from where they stand." : "This fight does no damage to either side."} The table says why for each unit. Move units closer on the Map, or tick others.</strong></p>` : ""}
<section style="background:var(--b1)" aria-label="Estimate"><div class="sum" style="grid-template-columns:repeat(4,1fr)">${big("Damage dealt", num(f.main.done), pc(f.main.done, hp) + "% of " + num(hp) + " strength")}${big("Defenders destroyed", dead(f.D) + " <small>of " + f.D.length + "</small>", aboard(C.other(c.att), D), "")}${big("Struck back", num(f.back.done), pc(f.back.done, hpA) + "% of " + num(hpA) + " strength")}${big("Attackers destroyed", dead(f.A) + " <small>of " + f.A.length + "</small>", aboard(c.att, A), "")}</div>
<table class="tbl"><thead><tr><th scope="col" style="width:32%">Unit</th><th scope="col" class="n">Attack</th><th scope="col" class="n">Strength</th><th scope="col" class="n">After</th><th scope="col" class="n">Change</th><th scope="col">Left</th></tr></thead><tbody>${f.A.map((l) => row(l, "Attacking")).join("")}${sunk(c.att).map((l) => row(l, "On board", "")).join("")}${f.D.map((l) => row(l, "Defending")).join("")}${sunk(C.other(c.att)).map((l) => row(l, "On board", "")).join("")}</tbody></table>
<div class="pad"><button type="button" class="bt sm" data-act="cbt.work" aria-expanded="${!!ctx.u.work}">${ctx.u.work ? "Hide the working" : "Show the working"}</button>${ctx.u.work ? `<ol style="margin:14px 0 0;padding-left:20px;display:grid;gap:12px">
<li><strong>${esc(A)} attacks</strong>${shots(f.main)}</li><li><strong>${esc(D)} strikes back</strong>, a destroyed unit at half${shots(f.back)}</li></ol><p class="hint" style="margin-top:12px">Attack × matchup × morale, which is the side’s political meter. Each unit fires first at what it hits hardest inside its range, and what is left goes to the next. Planes fly to their target, so whatever covers it can hit them back. Artillery and anti-air are safe behind troops and tanks, except from planes and other guns. Troops, tanks and artillery cannot hit planes, and anti-air and fighters hit nothing else. A submerged submarine or a hidden unit cannot be hit, but shows itself when it attacks. Close air support loses 10% of the attack of the strongest unit it hit, each time it attacks. Whatever is on board a destroyed unit is lost with it.</p>` : ""}</div></section>`;
}
/* the bar above the lists: what the chair can set, and an empty board again */
function bar(ctx) {
  const us = fighters(ctx);
  return `<button type="button" class="bt" data-act="cbt.swap">Swap sides</button>${us.length ? `<button type="button" class="bt" style="margin-left:auto" data-act="cbt.none">Untick all</button>` : ""}`;
}
export default {
  title: "Combat",
  mount(el) {
    el.innerHTML = `<main style="flex:1;min-width:0;min-height:0;display:flex;flex-direction:column"><h1 class="vh">Combat</h1><div class="cbar" id="cP"></div><div id="cM" style="flex:1;min-height:0;display:flex;flex-direction:column"></div></main>`;
  },
  update(ctx) {
    const $ = (id) => document.getElementById(id), c = ctx.doc.combat, any = ctx.doc.units.some((v) => v.lon != null), f = C.fight(ctx.doc), far = new Map(f ? f.A.concat(f.D).map((l) => [l.id, l]) : []);
    $("cP").hidden = !any || ctx.look(); fill($("cP"), bar(ctx));
    fill($("cM"), any ? `<div class="sc"><div style="display:grid;grid-template-columns:1fr 1fr;gap:1px;background:var(--ln)">${column(ctx, c.att, far)}${column(ctx, C.other(c.att), far)}</div>${estimate(ctx)}</div>`
      : `<div class="empty" style="padding:40px 56px"><p style="margin-bottom:14px">No units on the map yet. Once they are placed, tick who fights here.</p><a class="bt go" style="display:inline-flex" href="#map">Go to the map</a></div>`);
  },
  click: {
    "cbt.tick": (b, ctx) => set(ctx, { [b.getAttribute("aria-checked") === "true" ? "drop" : "add"]: b.dataset.id }),
    "cbt.none": (b, ctx) => set(ctx, { units: [] }),
    "cbt.all": (b, ctx) => { const a = ctx.u.all = ctx.u.all || {}; a[b.dataset.s] = !a[b.dataset.s]; ctx.redraw(); },
    "cbt.work": (b, ctx) => { ctx.u.work = !ctx.u.work; ctx.redraw(); },
    "cbt.swap": (b, ctx) => set(ctx, { att: C.other(ctx.doc.combat.att) }),
    "cbt.hit": async (b, ctx) => {
      const f = C.fight(ctx.doc), dead = f ? f.A.concat(f.D, f.sunk).filter((l) => !l.now).map((l) => l.name) : [], r = await ctx.act({ op: "combat.hit", n: +b.dataset.n, seen: b.dataset.seen });
      if (r.ok) toast("Damage applied." + (dead.length ? " Destroyed: " + dead.slice(0, 4).join(", ") + (dead.length > 4 ? " and " + (dead.length - 4) + " more" : "") + "." : ""));
    }
  }
};
