/* Pieces more than one page draws: unit lines, strength bars, the +/- stepper. */
import { esc, num, plural } from "./ui.js";
const C = window.Core;

export const unitName = (u) => C.KIND[u.k].name;
/* where a unit is, in words */
export const spot = (u) => (u.lon == null ? "Not on the map yet" : C.where(u.lon, u.lat));
/* the same, but a unit on board something is where its carrier is */
export const place = (d, u) => { const c = u.on && d.units.find((v) => v.id === u.on); return c ? "Aboard " + c.name : spot(u); };
/* waiting to be put on the map by itself: what is on board something comes along with it */
export const toPlace = (u) => u.lon == null && !u.on;
/* ", carrying 3 units, 16 of 20 spaces" after what a transport is, once it carries something */
export const cargoNote = (d, u) => { const h = C.KIND[u.k].hold, n = h ? C.cargo(d, u.id).length : 0; return n ? ", carrying " + plural(n, "unit") + ", " + C.spaceUsed(d, u) + " of " + h.n + " spaces" : ""; };
/* "4 spaces": what a type takes on a transport, or nothing where every type takes one */
export const sizeNote = (c, k) => (C.KIND[c].hold.size ? plural(C.sizeIn(c, k), "space") : "");
/* what is left of a unit, in men or machines: "720 of 1,000 troops" */
/* what one full unit is: "1,000 troops", "1 submarine" */
export const oneFull = (k) => { const K = C.KIND[k]; return num(K.per) + " " + (K.per === 1 ? K.what.replace(/s$/, "") : K.what); };
export const troops = (d, u) => { const K = C.KIND[u.k], p = C.percent(d, u); return (p >= 100 ? "" : K.per >= 20 ? num(Math.max(1, Math.round(K.per * p / 100))) + " of " : "What is left of ") + oneFull(u.k); };
export const strength = (d, u) => C.hpOf(d, u) + " of " + C.fullOf(d, u);
/* how much of its strength is left, in the side's colour. p: percent */
export const hpBar = (s, p) => `<span class="hp c${s}"><i style="width:${Math.max(0, Math.min(100, p))}%"></i></span>`;
/* a political meter as a tall slider with the collapse line on it, as on the viewer screen. to: a change being prepared */
export function gauge(side, name, m, to) {
  const plan = to == null || to === m ? "" : `<b class="to${to < m ? " off" : ""}" style="bottom:${Math.min(m, to)}%;height:${Math.abs(m - to)}%"></b><b class="end" style="bottom:${to}%"></b>`;
  return `<div class="cap c${side}" role="img" aria-label="${esc(name)} political meter at ${m} percent"><i style="transform:translateY(${100 - m}%)"></i><u style="bottom:${C.COLLAPSE}%"></u>${plan}</div>`;
}
/* after a unit's place: what is special about it now. Cut off once a chair has confirmed it, switched off, under water, hidden, or trained by special forces */
export const stateNote = (d, u) => (u.cut ? ", cut off" : "") + (C.off(d, u) ? ", switched off through turn " + u.out : C.hushed(d, u) ? ", anti-air off through turn " + u.mute : "") + (u.k === "sub" ? (u.up ? ", on the surface" : ", submerged") : "") + (C.ghost(u) ? ", hidden" : "") + (u.plus ? ", trained" : "");
export const stepper = (val, lessAct, moreAct, data, label, w) => `<div class="st"><button type="button" data-rep data-act="${lessAct}" ${data} aria-label="${esc(label)} down">−</button><span style="${w ? "min-width:" + w + "px" : ""}">${esc(val)}</span><button type="button" data-rep data-act="${moreAct}" ${data} aria-label="${esc(label)} up">+</button></div>`;
