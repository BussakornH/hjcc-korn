/* Pieces more than one page draws: unit lines, strength bars, the +/- stepper. */
import { esc, num } from "./ui.js";
const C = window.Core;

export const unitName = (u) => C.KIND[u.k].name;
/* where a unit is, in words */
export const spot = (u) => (u.lon == null ? "Not on the map yet" : C.where(u.lon, u.lat));
/* the same, but a unit on board something is where its carrier is */
export const place = (d, u) => { const c = u.on && d.units.find((v) => v.id === u.on); return c ? "Aboard " + c.name : spot(u); };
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
  return `<svg role="img" aria-label="${name} political meter at ${m} percent" style="height:var(--h);width:auto" viewBox="${left ? 90 : -90} -12 180 ${H + 24}" font-family="B612,Verdana,sans-serif"><defs><pattern id="hz${side}" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v12" stroke="var(--act)" stroke-width="7"/></pattern><pattern id="hd${side}" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v12" stroke="var(--b0)" stroke-width="5"/></pattern></defs><rect x="${gx}" y="0" width="90" height="${H}" fill="var(--b3)"/><rect x="${gx}" y="${yy(m)}" width="90" height="${m / 100 * H}" fill="var(--${left ? "red" : "blu"})"/><rect x="${gx}" y="${yy(15)}" width="90" height="${Math.max(0, 15 - m) / 100 * H}" fill="url(#hz${side})" fill-opacity=".55"/><rect x="${gx}" y="${yy(Math.min(m, 15))}" width="90" height="${Math.min(m, 15) / 100 * H}" fill="url(#hd${side})" fill-opacity=".6"/><path d="M${gx} ${yy(15)}h90" stroke="var(--ink)" stroke-width="3"/>${plan}${tx}</svg>`;
}
/* ", cut off" after a unit's place, once a chair has confirmed it */
export const cutNote = (u) => (u.cut ? ", cut off" : "");
export const stepper = (val, lessAct, moreAct, data, label, w) => `<div class="st"><button type="button" data-rep data-act="${lessAct}" ${data} aria-label="${esc(label)} down">−</button><span style="${w ? "min-width:" + w + "px" : ""}">${esc(val)}</span><button type="button" data-rep data-act="${moreAct}" ${data} aria-label="${esc(label)} up">+</button></div>`;
