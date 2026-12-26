/* Small helpers shared by every page: escaping, icons, unit symbols, numbers and times, the theme. */
export const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const ic = (d, s = 20, w = 1.75) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const I = {
  map: '<path d="M2.5 5 7.5 3l5 2 5-2v12l-5 2-5-2-5 2zM7.5 3v12M12.5 5v12"/>',
  frc: '<path d="M2.5 5h15v10h-15zM2.5 5l15 10M17.5 5l-15 10"/>', cbt: '<circle cx="10" cy="10" r="6"/><path d="M10 1.5v5M10 13.5v5M1.5 10h5M13.5 10h5"/>',
  rul: '<path d="M3 3h5.5L10 4.5 11.5 3H17v13h-5.5L10 17.5 8.5 16H3zM10 4.5v13"/>', adm: '<path d="M3 5h14M3 10h14M3 15h14M7 3v4M13 8v4M6 13v4"/>',
  back: '<path d="M12 4 6 10l6 6"/>', plus: '<path d="M10 4v12M4 10h12"/>', minus: '<path d="M4 10h12"/>', yes: '<path d="m4 10.5 4 4 8-9"/>', no: '<path d="m5 5 10 10M15 5 5 15"/>',
  warn: '<path d="M10 3 18 17H2zM10 8v4.5M10 14.5v.2"/>', sun: '<circle cx="10" cy="10" r="3.5"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.5 4.5l1 1M14.5 14.5l1 1M4.5 15.5l1-1M14.5 5.5l1-1"/>',
  out: '<path d="M8 3H3v14h5M8 10h9M13.5 6l4 4-4 4"/>', pause: '<path d="M7 4v12M13 4v12"/>', play: '<path d="M6 4l10 6-10 6z"/>', next: '<path d="m8 4 6 6-6 6"/>', prev: '<path d="M12 4 6 10l6 6"/>',
  pol: '<path d="M3 13.5a7 7 0 0 1 14 0M10 13.5 13.5 9M3 17h14"/>',
  dir: '<path d="M4 2.5h8.5L16 6v11.5H4zM12 3v3.5h3.5M7 10h6M7 13.5h6"/>', chr: '<circle cx="10" cy="6.5" r="3.5"/><path d="M3 17.5c0-4 3-6 7-6s7 2 7 6"/>', smt: '<path d="M2.5 11h15M4.5 11v6M15.5 11v6"/><circle cx="6" cy="5.5" r="2.5"/><circle cx="14" cy="5.5" r="2.5"/>',
  log: '<path d="M4 3h12v14H4zM7 7h6M7 10h6M7 13h4"/>',
  pen: '<path d="M13 3.5 16.5 7 7 16.5H3.5V13z"/>'
};
/* Unit symbols after NATO's: the frame shows the side and where it fights (diamond or rectangle on land, round at sea, an arch in the air), the mark what it is */
export function sym(side, kind, h = 28) {
  const red = side === "r", fill = red ? "#FF8A7E" : "#7FC9FF";
  const dom = kind === "sub" ? "u" : { sea: "s", air: "a" }[(window.Core.KIND[kind] || {}).dom] || "l";
  const fr = (red ? { l: "M20 1 37 17 20 33 3 17z", s: "M20 1 37 17 20 33 3 17z", a: "M6 29V16L20 2l14 14v13", u: "M6 5v13l14 14 14-14V5" } : { l: "M3 6h34v22H3z", s: "M20 2.5a14.5 14.5 0 1 0 .01 0z", a: "M5 29V17a15 14 0 0 1 30 0v12", u: "M5 5v12a15 14 0 0 0 30 0V5" })[dom];
  const x = red ? "M11.5 9 28.5 25M28.5 9 11.5 25" : "M3 6 37 28M37 6 3 28";
  const t = (s, z = 14) => `<text x="20" y="22" text-anchor="middle" font-family="Inter,-apple-system,'Segoe UI',sans-serif" font-weight="700" font-size="${z}" fill="#0A0D0B" stroke="none">${s}</text>`;
  const g = { infantry: `<path d="${x}"/>`, militia: '<path d="M12 23 28 11"/>', special: t("SF", 13), tank: '<ellipse cx="20" cy="17" rx="9" ry="5"/>', artillery: '<circle cx="20" cy="17" r="4" fill="#0A0D0B"/>',
    aa: red ? '<path d="M11 23a9 9 0 0 1 18 0M20 14v-5"/>' : '<path d="M7 28a13 13 0 0 1 26 0M20 15V9"/>', gun: t("G"), mech: `<path d="${x}"/><ellipse cx="20" cy="17" rx="9" ry="5"/>`, recon: t("R"), carrier: t("CV", 12), battleship: t("BS", 12), capital: t("CR", 12), light: t("DE", 12), frigate: t("FR", 12), gunboat: t("GB", 12), landing: '<path d="M12 15h16l-3 6H15zM20 15v-5"/>',
    sub: '<path d="M11 18c0-3 4-4 9-4s9 1 9 4-4 4-9 4-9-1-9-4zM19 14v-4h3v4"/>', fighter: t("F"), bomber: t("B"), cas: t("A"), airlift: t("T"), heli: t("H"), jammer: t("E") }[kind] || "";
  return `<svg aria-hidden="true" width="${Math.round(h * 40 / 34)}" height="${h}" viewBox="0 0 40 34"><path d="${fr}" fill="${fill}" stroke="#0A0D0B" stroke-width="2" stroke-linejoin="round"/><g fill="none" stroke="#0A0D0B" stroke-width="2">${g}</g></svg>`;
}
/* A specialized special forces unit wears its own emblem instead (e.logo in api/_booklet.js), on a plate cut to it with its side's colour, and its side's shape in the
   corner. h: how high a square one is; narrow ones are higher and wide ones lower, so that all of them look about the same size */
export const plateOf = (e, h) => { const r = e.logo.r, t = Math.round(h * (r > 1.3 ? 0.72 : r < 0.8 ? 1.16 : 1)); return [Math.round((t - 6) * r) + 6, t]; };
export function emblem(side, e, h = 28) {
  const [w, t] = plateOf(e, h);
  return `<span class="sfe c${side}${e.logo.flag ? " fl" : e.logo.r === 1 ? " rd" : ""}" style="width:${w}px;height:${t}px"><img src="/img/sf/${esc(e.logo.f)}.webp" alt="" draggable="false" decoding="sync">${flag(side, h < 34 ? 10 : h < 50 ? 13 : 16)}</span>`;
}
/* what stands under a flag: "Unit 124 - DPRK" */
export const under = (e) => (e.logo.flag ? e.name + " - " + e.of.split(", ")[0] : "");
export const crest = (side, e, h) => `<span class="sfb">${emblem(side, e, h)}${under(e) ? `<small>${esc(under(e))}</small>` : ""}</span>`;
export const flag = (s, size = 22) => s === "r"
  ? `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 22 22"><path d="M11 1 21 11 11 21 1 11z" fill="var(--red)"/></svg>`
  : `<svg aria-hidden="true" width="${size + 2}" height="${size}" viewBox="0 0 24 22"><path d="M1 4h22v14H1z" fill="var(--blu)"/></svg>`;
export const cls = (s) => (s === "r" ? "red" : s === "b" ? "blu" : "");
/* a clock left running overnight counts in hours: nobody can read +1097:26 */
export const clock = (sec) => { const neg = sec < 0, a = Math.abs(sec), m = Math.floor(a / 60), s = a % 60; if (neg && m > 99) return "+" + Math.floor(m / 60) + " h " + (m % 60) + " min"; return (neg ? "+" : "") + m + ":" + String(s).padStart(2, "0"); };
export const hhmm = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
export const plural = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
export const num = (n) => Number(n).toLocaleString("en-US");
/* day or night view, kept per browser */
export function theme(root) {
  let t = "dark"; try { t = localStorage.getItem("kw-theme") || "dark"; } catch (e) { /* storage blocked */ }
  root.dataset.theme = t;
  return () => { t = root.dataset.theme === "dark" ? "light" : "dark"; root.dataset.theme = t; try { localStorage.setItem("kw-theme", t); } catch (e) { /* storage blocked */ } return t; };
}
export const themeLabel = (root) => (root.dataset.theme === "dark" ? "Switch to day view" : "Switch to night view");
let toastBox;
export function toast(text, bad) {
  if (!toastBox) { toastBox = document.createElement("div"); toastBox.className = "toasts"; toastBox.setAttribute("role", "status"); (document.querySelector(".app") || document.body).appendChild(toastBox); }
  const el = document.createElement("div"); el.textContent = text; if (bad) el.className = "bad";
  toastBox.replaceChildren(el);   /* one at a time: an old message next to a new one reads as if both were still true */
  setTimeout(() => el.remove(), bad ? 6000 : 3500);
}
/* what went wrong is over once something worked, or once the chair is on another page */
export function hush() { if (toastBox) toastBox.querySelectorAll(".bad").forEach((e) => e.remove()); }
/* Replace the HTML inside an element without losing the caret in a field the user is typing in. */
let filling = false, after = null;
/* f(el) runs on everything fill() draws: the console uses it to take the controls out for those who only look */
export const eachFill = (f) => { after = f; };
export function fill(el, html) {
  if (!el) return;
  if (filling) { queueMicrotask(() => fill(el, html)); return; }
  filling = true;
  try { fillNow(el, html); } finally { filling = false; }
}
function fillNow(el, html) {
  if (el.__html === html) return;
  el.__html = html;
  const a = document.activeElement, keepId = a && el.contains(a) && a.id ? a.id : null, back = keepId ? null : focusMark(el);
  let s0 = null, s1 = null; try { if (keepId) { s0 = a.selectionStart; s1 = a.selectionEnd; } } catch (e) { /* not a text field */ }
  const sc = [...el.querySelectorAll(".sc")].map((x) => x.scrollTop);
  el.innerHTML = html; if (after) after(el);
  el.querySelectorAll(".sc").forEach((x, i) => { if (sc[i]) x.scrollTop = sc[i]; });
  if (keepId) { const b = document.getElementById(keepId); if (b) { b.focus(); try { if (s0 != null) b.setSelectionRange(s0, s1); } catch (e) { /* not a text field */ } } }
  if (back) back();
}
/* Buttons and links have no id, so remember which one had the focus by what it does (its data-* attributes or href) and give the focus back to
   that same control after a redraw. Only where the control turns into another view (picking a unit, splitting) does a sibling take the focus:
   moving it on to a different button that changes the game would let a second Enter do something nobody chose. Returns a function, or null. */
const MOVES_ON = new Set(["map.open"]);
export function focusMark(el) {
  const a = document.activeElement;
  if (!a || !el.contains(a) || a === el) return null;
  const q = (n, v) => "[" + n + '="' + CSS.escape(v) + '"]';
  const exact = [...a.attributes].filter((x) => x.name.startsWith("data-") || x.name === "href").map((x) => q(x.name, x.value)).join("");
  if (!exact) return null;
  const tag = a.tagName.toLowerCase(), at = [...el.querySelectorAll(tag + exact)].indexOf(a), act = MOVES_ON.has(a.dataset.act) ? tag + q("data-act", a.dataset.act) : null;
  return () => {
    const same = el.querySelectorAll(tag + exact), b = same[at] || same[0] || (act && el.querySelector(act));
    if (b) b.focus({ preventScroll: true });
  };
}
/* what an error code from the server means, in words */
export const ERR = {
  tokens: "Not enough tokens for that.", limit: "Only 10 units can be raised in one turn.", "limit-low": "With its political meter under 50%, this side can only raise 5 units in one turn.", conscription: "Conscription raises 20 to 40 units at once.",
  "conscript-kind": "Conscription only raises militia and infantry.", "conscript-half": "At most half of a conscription can be infantry. Add militia, or take infantry out.", "conscript-once": "This side already used its one conscription this game.", cabinet: "The whole cabinet has to approve a conscription. Tick the box once they have.",
  research: "A side can put 30 tokens into research in one turn at most.", healthy: "That unit is already at full strength.", "no-supply": "Supply cannot reach that unit while it is cut off. Open a way back first.",
  range: "That is further than the unit can still go this turn over this ground. The dashed line on the map shows how far it gets.", water: "Troops cannot cross the sea on their own. Load them on landing craft or a transport.", peaks: "High peaks are closed to vehicles and guns. Go around, or put them on lower ground.",
  "no-hold": "That unit cannot get on board there.", units: "Pick at least one unit first.", full: "There is not enough space on board for that. Take something off first.", "load-far": "Only units within 30 km can get on board.", "load-first": "Put the transport on the map first, then load units that are already there.", aboard: "Units on board cannot fight. Unload them first.", shore: "There is no land within 30 km to unload on. Move closer to the shore.",
  apart: "Nobody here can hit an enemy from where they stand. Move units closer on the Map, or tick others.",
  "press-limit": "This side already gave its 3 press releases this Deliberation.", "prop-limit": "This side already used propaganda this Deliberation.", "spy-limit": "This side already used espionage twice this Deliberation.", "sab-limit": "This side already used sabotage this Deliberation.", "kill-limit": "This side already tried an assassination today.",
  "order-text": "Write what the directive says first.", "order-by": "Say which delegate it is from.", "order-side": "A cabinet directive comes from the Pact or the UN.", "order-change": "Change the wording first, or approve it as it is.", "order-used": "This directive was already carried out.", "order-open": "Approve the directive first.", "order-cabinet": "Espionage needs a cabinet directive, from the whole faction.",
  "spy-city": "Pick the city to spy around.", "spy-order": "Pick a directive the other side handed in this turn.", "sab-units": "Pick 1 to 3 enemy units on the map.", "sab-apart": "The units to sabotage have to be within 40 km of each other.", "sab-port": "Pick a port or supply route the other side uses.", "kill-who": "Pick one character who is not on this side. Add them on the Characters page first.", goal: "Pick what the action should do.",
  "person-name": "Give the character a name.", "person-off": "This character’s abilities are switched off after the assassination.", "person-used": "This character already used their active ability.", "no-ability": "Write down the active ability first.",
  "summit-who": "A summit needs at least 2 delegates.", "summit-seats": "At most 2 delegates from one faction can join a summit.", "full-list": "The list is full. Delete old entries first.", gone: "Someone deleted that meanwhile.",
  "sf-kind": "Only special forces can specialize.", "sf-type": "That specialization is not in this side’s booklet.", "sf-done": "This unit already has a specialization.", "sf-none": "This unit has no specialization yet.", "sf-used": "This unit already used its ability.", "sf-early": "Abilities open with Deliberation 1.", "sf-out": "This unit can do nothing yet. It is ready next turn.",
  "sf-land": "That has to be on land.", "sf-city": "Pick a city the enemy holds.", "sf-target": "One of those units cannot be picked any more. Look at the list again.", "sf-count": "That is not the right number of units for this ability.", "sf-cap": "A side can have at most 6 special forces on the map, specialized ones included.",
  hidden: "Nobody can find that unit: it is submerged or hidden.", out: "That unit is switched off this turn, so it cannot move.", "no-sure": "This side has no certain success left for that.",
  over: "The game is over. Take the collapse back first to go on.", stable: "A government can only collapse below 15%.", militia: "Only militia can be trained into infantry.", unplaced: "Put the unit on the map first.", waiting: "The clock has not started yet.", name: "Give the unit a name.", kind: "Pick a type.",
  empty: "Nothing to do yet: add something first.", immobile: "Anti-air cannot move. An administrator can move one if it was placed wrong.", place: "That spot is off the map.", dry: "Ships stay on the water. Pick a spot at sea or in a port.",
  phase: "The phase changed meanwhile. Look at the top bar and try again.", "too-soon": "The phase only just changed. Click again if you meant it.", unit: "That unit is gone.",
  nothing: "Nothing left to undo.", forbidden: "Only an administrator can do that.", "look-only": "Compliance sees everything and changes nothing.",
  "order-raised": "These troops are already raised. Use Undo in the top bar to take them back.", "order-wait": "You have 30 requests waiting. Send more once the chairs have answered some.", "person-taken": "Another account already plays that character.",
  "no-person": "Your account has no character yet. Ask a chair.", "no-side": "Neutral characters have no cabinet, so no tokens to spend.", "research-phase": "Research is only open during a Deliberation.",
  busy: "Too many changes at once. Try again.", server: "The server had a problem. Try again in a moment.", offline: "Cannot reach the server. Check the connection.", backup: "That file is not a SENTINEL backup.", stroke: "Drag over the map to paint.", theirs: "That ground is already theirs.", pocket: "Nobody would hold that patch. Put one of that side’s land units there first, or start the stroke on ground it already holds.", "meter-moved": "The meter moved while you were looking. Check the new numbers and press again.", "line-up": "Another chair changed who fights. Look at the new estimate and press again.", applied: "Someone already applied that damage. Look at the new estimate and go again if you meant it.", "one-side": "Tick at least one unit on each side first.", "undo-moved": "Someone made a change after that one. Undo theirs first from the top bar, or fix yours by hand.",
  "cut-off": "That unit is cut off from supply. It can only move while it is ticked on the Combat page.", decided: "That was already decided.",
  held: "That side already holds that city.", city: "That is not a city a side can hold.",
  number: "That number is out of range.", "too-large": "That file is too big."
};
export const errText = (code) => ERR[code] || "That did not work (" + (code || "error") + ").";
