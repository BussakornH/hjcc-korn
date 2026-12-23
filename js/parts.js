/* Pieces more than one page draws: the day's timeline, unit lines, strength bars, the +/- stepper. */
import { esc, hhmm, num } from "./ui.js";
const C = window.Core;

export const unitName = (u) => C.KIND[u.k].name;
/* where a unit is, in words */
export const spot = (u) => (u.lon == null ? "Not on the map yet" : C.where(u.lon, u.lat));
/* what is left of a unit, in men or machines: "720 of 1,000 troops" */
export const troops = (d, u) => { const K = C.KIND[u.k], p = C.percent(d, u); return (p >= 100 ? "" : K.per >= 20 ? num(Math.max(1, Math.round(K.per * p / 100))) + " of " : "What is left of ") + num(K.per) + " " + K.what; };
export const strength = (d, u) => C.hpOf(d, u) + " of " + C.power(d, u.k).hp;
/* how much of its strength is left, in the side's colour. p: percent */
export const hpBar = (s, p) => `<span class="hp c${s}"><i style="width:${Math.max(0, Math.min(100, p))}%"></i></span>`;
/* a political meter as an upright scale, the same on the viewer screen and on the Political page. --h sets its height.
   to: a change being prepared, outlined with a line where the meter would end up */
export function gauge(side, name, m, to) {
  const H = 560, yy = (v) => H - v / 100 * H, left = side === "r", gx = left ? 180 : -90;
  let tx = "";
  for (let v = 0; v <= 100; v += 10) {
    tx += `<path d="M${left ? (v % 20 ? 162 : 150) : 0} ${yy(v)}H${left ? 180 : v % 20 ? 18 : 30}" stroke="var(--ed)" stroke-width="2"/>`;
    if (v % 20 === 0) tx += `<text x="${left ? 138 : 42}" y="${yy(v) + 6}" text-anchor="${left ? "end" : "start"}" font-size="18" fill="var(--mut)">${v}</text>`;
  }
  const plan = to == null || to === m ? "" : `<rect x="${gx}" y="${yy(Math.max(m, to))}" width="90" height="${Math.abs(m - to) / 100 * H}" fill="var(--b1)" fill-opacity="${to < m ? 0.6 : 0}" stroke="var(--act)" stroke-width="2" stroke-dasharray="8 6"/><path d="M${gx} ${yy(to)}h90" stroke="var(--act)" stroke-width="7"/>`;
  return `<svg role="img" aria-label="${name} political meter at ${m} percent" style="height:var(--h);width:auto" viewBox="${left ? 90 : -90} -12 180 ${H + 24}" font-family="B612,Verdana,sans-serif"><defs><pattern id="hz${side}" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v12" stroke="var(--act)" stroke-width="7"/></pattern></defs><rect x="${gx}" y="0" width="90" height="${H}" fill="var(--b3)"/><rect x="${gx}" y="${yy(m)}" width="90" height="${m / 100 * H}" fill="var(--${left ? "red" : "blu"})"/><rect x="${gx}" y="${yy(15)}" width="90" height="${0.15 * H}" fill="url(#hz${side})" fill-opacity=".55"/><path d="M${gx} ${yy(15)}h90" stroke="var(--ink)" stroke-width="3"/>${plan}${tx}</svg>`;
}
/* ", cut off" after a unit's place, once a chair has confirmed it */
export const cutNote = (u) => (u.cut ? ", cut off" : "");
/* Today's phases across the bottom of the map, with each side's actions under them. Nothing to show before the first clock starts. */
export function timeline(d, now) {
  const today = d.hist.filter((h) => h.day === d.day);
  if (!today.length || d.waiting) return "";
  const left = C.remaining(d, now), segs = today.map((h, i) => {
    const end = i < today.length - 1 ? today[i + 1].at : now + Math.max(0, left) * 1000;
    return { n: h.ph === "dp" || h.ph === "rp" ? C.PHASE[h.ph].name + " " + h.turn : C.PHASE[h.ph].name, a: h.at, b: Math.max(end, h.at + 60000), now: i === today.length - 1 };
  });
  const t0 = segs[0].a, t1 = segs[segs.length - 1].b, span = Math.max(1, t1 - t0), pc = (t) => Math.max(0, Math.min(100, (t - t0) / span * 100));
  const cur = segs.find((s) => s.now), done = cur ? Math.max(0, Math.min(1, (now - cur.a) / (cur.b - cur.a))) : 0;
  const W = Math.max(400, (typeof innerWidth === "number" ? innerWidth : 1440) - 84 - 84 - (d.ph === "cp" ? 0 : 104));
  const strip = segs.map((s) => `<div title="${esc(s.n + ", from " + hhmm(s.a))}" style="flex:${s.b - s.a} 1 0;min-width:0;padding:3px 8px 0;border-left:1px solid var(--ln);height:38px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;line-height:1.35;${s.now ? `background:linear-gradient(90deg,var(--b3) ${done * 100}%,transparent ${done * 100}%);` : ""}color:var(${s.now ? "--ink" : "--mut"})">${(s.b - s.a) / span * W < 64 && !s.now ? "" : `${s.now ? "<strong>" + esc(s.n) + "</strong>" : esc(s.n)}<div class="meta num">${hhmm(s.a)}</div>`}</div>`).join("");
  const ev = (side) => {
    const xs = d.log.filter((l) => l.s === side && l.t >= t0 && !l.un && !/^Undid/.test(l.x)).slice(0, 40);
    let room = W;   /* newest first, from the right: each label gets the space up to the label after it */
    return xs.map((l) => {
      const x = pc(l.t) / 100 * W, space = room - x - 12, lab = space >= 120;
      if (lab) room = x;
      return `<div title="${esc(hhmm(l.t) + " " + l.x)}" style="position:absolute;left:${pc(l.t)}%;padding-left:2px;display:flex;align-items:center;gap:7px;white-space:nowrap;font-size:12px;line-height:20px;${lab ? "max-width:" + Math.min(space, 420) + "px;" : ""}overflow:hidden"><span style="flex:none;width:8px;height:8px;background:var(--${side === "r" ? "red" : "blu"});${side === "r" ? "transform:rotate(45deg)" : ""}"></span>${lab ? `<span class="mut num">${hhmm(l.t)}</span><span style="overflow:hidden;text-overflow:ellipsis">${esc(l.x)}</span>` : ""}</div>`;
    }).reverse().join("");
  };
  const row = (side) => `<div style="position:relative;height:24px;border-top:1px solid var(--ln);padding-top:2px">${ev(side)}</div>`;
  return `<section aria-label="Today" style="flex:none;height:87px;background:var(--b1);border-top:1px solid var(--ln);display:flex;font-size:13px"><div style="flex:none;width:84px;border-right:1px solid var(--ln);padding:3px 0 0 12px;font-size:12px;line-height:24px"><strong style="font-size:14px;display:block;height:35px;line-height:1.35">Day ${d.day}</strong><div class="red">Pact</div><div class="blu">UN</div></div><div style="position:relative;flex:1;min-width:0;overflow:hidden"><div style="display:flex">${strip}</div>${row("r")}${row("b")}<div aria-hidden="true" style="position:absolute;left:${pc(now)}%;top:0;height:38px;width:3px;margin-left:-3px;background:var(--act)"></div></div>${d.ph === "cp" ? "" : `<div class="mut" style="flex:none;width:104px;border-left:1px solid var(--ln);padding:3px 8px 0;line-height:1.35">Concluding<div class="meta">later</div></div>`}</section>`;
}
export const stepper = (val, lessAct, moreAct, data, label, w) => `<div class="st"><button type="button" data-rep data-act="${lessAct}" ${data} aria-label="${esc(label)} down">−</button><span style="${w ? "min-width:" + w + "px" : ""}">${esc(val)}</span><button type="button" data-rep data-act="${moreAct}" ${data} aria-label="${esc(label)} up">+</button></div>`;
