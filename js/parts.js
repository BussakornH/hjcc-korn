/* Pieces more than one page draws: rule checks, a directive's summary, the day's timeline, unit lines. */
import { esc, ic, I, sym, cls, hhmm, plural, num } from "./ui.js";
const C = window.Core;

export function checkList(list) {
  return `<ul>${list.map(([k, t]) => `<li class="ck"><span class="${k === "ok" ? "ok" : k === "warn" ? "amb" : "red"}" style="line-height:0">${ic(k === "ok" ? I.yes : k === "warn" ? I.warn : I.no)}</span><span><span class="vh">${k === "ok" ? "Fine: " : k === "warn" ? "Check: " : "Breaks a rule: "}</span>${esc(t)}</span></li>`).join("")}</ul>`;
}
export const dirMeta = (x) => `<span class="${cls(x.s)}">${esc(x.c)}</span>${x.from ? ", " + esc(x.from) : ""}, ${hhmm(x.at)}`;
export const unitName = (u) => C.KIND[u.k].name;
export const strength = (u) => num(C.KIND[u.k].per * u.n) + " " + C.KIND[u.k].what;
export function unitRow(u, act, extra) {
  return `<button type="button" class="row" data-act="${act}" data-id="${esc(u.id)}">${sym(u.s, u.k, 26)}<span class="t"><span style="display:block">${esc(unitName(u))}</span><span class="meta" style="display:block">${esc(C.where(u.lon, u.lat))}</span></span><strong class="num">${u.n}</strong>${extra || ""}</button>`;
}
/* Today's phases across the bottom of the map, with each side's actions under them */
export function timeline(d, now) {
  const today = d.hist.filter((h) => h.day === d.day);
  if (!today.length) return "";
  const left = C.remaining(d, now), segs = today.map((h, i) => {
    const end = i < today.length - 1 ? today[i + 1].at : now + Math.max(0, left) * 1000;
    return { n: h.ph === "dp" || h.ph === "rp" ? C.PHASE[h.ph].name + " " + h.turn : C.PHASE[h.ph].name, a: h.at, b: Math.max(end, h.at + 60000), now: i === today.length - 1 };
  });
  const last = segs[segs.length - 1];
  if (d.ph !== "cp") segs.push({ n: "Concluding", a: last.b, b: last.b + C.PHASE.cp.max * 60000, later: 1 });
  const t0 = segs[0].a, t1 = segs[segs.length - 1].b, span = Math.max(1, t1 - t0), pc = (t) => Math.max(0, Math.min(100, (t - t0) / span * 100));
  const cur = segs.find((s) => s.now), done = cur ? Math.max(0, Math.min(1, (now - cur.a) / (cur.b - cur.a))) : 0;
  const strip = segs.map((s) => `<div style="flex:${s.b - s.a} 1 0;min-width:0;padding:5px 8px 0;border-left:1px solid var(--ln);height:44px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;line-height:1.35;${s.now ? `background:linear-gradient(90deg,var(--b3) ${done * 100}%,transparent ${done * 100}%);` : ""}color:var(${s.now ? "--ink" : "--mut"})">${s.now ? "<strong>" + esc(s.n) + "</strong>" : esc(s.n)}<div class="meta num">${s.later ? "later" : hhmm(s.a)}</div></div>`).join("");
  const W = Math.max(400, (typeof innerWidth === "number" ? innerWidth : 1440) - 170);
  const ev = (side) => {
    const xs = d.log.filter((l) => l.s === side && l.t >= t0 && !/^Undid/.test(l.x)).slice(0, 40);
    let room = W;   /* newest first, from the right: each label gets the space up to the label after it */
    return xs.map((l) => {
      const x = pc(l.t) / 100 * W, space = room - x - 12, lab = space >= 120;
      if (lab) room = x;
      return `<div title="${esc(hhmm(l.t) + " " + l.x)}" style="position:absolute;left:${pc(l.t)}%;display:flex;align-items:center;gap:7px;white-space:nowrap;font-size:12px;line-height:20px;${lab ? "max-width:" + Math.min(space, 420) + "px;" : ""}overflow:hidden"><span style="flex:none;width:8px;height:8px;background:var(--${side === "r" ? "red" : "blu"});${side === "r" ? "transform:rotate(45deg)" : ""}"></span>${lab ? `<span class="mut num">${hhmm(l.t)}</span><span style="overflow:hidden;text-overflow:ellipsis">${esc(l.x)}</span>` : ""}</div>`;
    }).reverse().join("");
  };
  return `<section aria-label="Today" style="flex:none;height:112px;background:var(--b1);border-top:1px solid var(--ln);display:flex"><div style="flex:none;width:84px;border-right:1px solid var(--ln);padding:5px 0 0 12px;font-size:12px;line-height:1.35"><strong style="font-size:14px">Day ${d.day}</strong><div style="margin-top:22px;line-height:28px" class="red">Red</div><div style="line-height:28px" class="blu">Blue</div></div><div style="position:relative;flex:1;min-width:0;overflow:hidden"><div style="display:flex">${strip}</div><div style="position:relative;height:28px;border-top:1px solid var(--ln);padding-top:4px">${ev("r")}</div><div style="position:relative;height:28px;border-top:1px solid var(--ln);padding-top:4px">${ev("b")}</div><div aria-hidden="true" style="position:absolute;left:${pc(now)}%;top:0;height:44px;width:3px;background:var(--act)"></div></div></section>`;
}
export const stepper = (val, lessAct, moreAct, data, label, w) => `<div class="st"><button type="button" data-rep data-act="${lessAct}" ${data} aria-label="${esc(label)} down">−</button><span style="${w ? "min-width:" + w + "px" : ""}">${esc(val)}</span><button type="button" data-rep data-act="${moreAct}" ${data} aria-label="${esc(label)} up">+</button></div>`;
export { plural };
