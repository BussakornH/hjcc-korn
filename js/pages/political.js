/* Political page. Pattern: form. The chairs change the two political meters here, with the reason; the sliders are the ones on the viewer screen,
   which follows within a few seconds. Nothing changes until the button is pressed, so a slider can be tried first. Past changes are on the right. */
import { esc, cls, fill, toast, hhmm } from "../ui.js";
import { gauge } from "../parts.js";
const C = window.Core;
const WHY = ["Battle", "Assassination", "Crisis", "Agreement"], SIDES = ["r", "b"];
let sliding = false;

/* what is being prepared, kept as a change (up 5), so that a change another chair makes meanwhile still counts */
const target = (ctx, s) => Math.max(0, Math.min(100, ctx.doc.meter[s] + ((ctx.u.by || {})[s] || 0)));
const plan = (ctx, s, v) => { (ctx.u.by = ctx.u.by || {})[s] = Math.max(0, Math.min(100, v)) - ctx.doc.meter[s]; };
const moved = (ctx) => SIDES.filter((s) => target(ctx, s) !== ctx.doc.meter[s]);

function level(ctx, s) {
  const m = ctx.doc.meter[s], to = target(ctx, s), by = to - m, name = C.SIDES[s].name;
  const words = `<div class="pw"><h2>${esc(C.SIDES[s].long)}</h2><strong class="num big ${cls(s)}">${to}%</strong><p class="mut">${by ? `${by > 0 ? "Up" : "Down"} ${Math.abs(by)} from ${m}%` : "On the viewer screen now"}</p>${to < C.COLLAPSE ? `<p class="amb"><strong>Below ${C.COLLAPSE}%: the government may collapse.</strong></p>` : to < C.LOW ? `<p class="amb">Under ${C.LOW}%: ${C.LOW_LIMIT} units a turn, and personal directives roll ${C.LOW_DICE} lower.</p>` : `<p class="at">Can collapse below ${C.COLLAPSE}%</p>`}</div>`;
  const g = gauge(s, name, m, to); return s === "r" ? words + g : g + words;
}
function control(ctx, s) {
  const to = target(ctx, s), name = C.SIDES[s].name, b = (v) => `<button type="button" class="bt" data-act="pol.by" data-s="${s}" data-d="${v}" aria-label="${esc(name)} ${v > 0 ? "up" : "down"} ${Math.abs(v)}">${v > 0 ? "+" : "−"}${Math.abs(v)}</button>`;
  return `${b(-5)}${b(-1)}<input type="range" id="pol_${s}" min="0" max="100" value="${to}" aria-label="${esc(name)} political meter" aria-valuetext="${to}%" data-slide="${s}" data-change="pol.set">${b(1)}${b(5)}`;
}
function reason(ctx) {
  const u = ctx.u;
  return `<div id="whyL" style="font-weight:700">Why it changes <span class="mut" style="font-weight:400">(optional, only the chairs see it)</span></div><div class="chips" role="group" aria-labelledby="whyL">${WHY.map((w) => `<button type="button" class="bt sm pickb" data-act="pol.why" data-w="${w}" aria-pressed="${u.why === w}">${w}</button>`).join("")}</div>
<input class="in" id="polN" aria-label="Details of the change" placeholder="Details, for example: Seoul falls" form="polForm" data-k="note" maxlength="160" value="${esc(u.note || "")}">`;
}
function foot(ctx) {
  const ms = moved(ctx), d = ctx.doc;
  return `<p style="margin-right:auto">${ms.length ? ms.map((s) => `<span class="${cls(s)}">${esc(C.SIDES[s].name)}</span> <span class="num">${d.meter[s]}% to <strong>${target(ctx, s)}%</strong></span>`).join(", ") : `<span class="mut">Move a slider or press a number first.</span>`}</p>${ms.length ? `<button type="button" class="bt" data-act="pol.clear">Clear</button>` : ""}<button type="submit" form="polForm" class="bt ${ms.length ? "go" : ""}" aria-disabled="${!ms.length}" data-act="pol.save">${ms.length === 2 ? "Change both meters" : "Change the meter"}</button>`;
}
/* press releases and propaganda: counted, paid for and put on the meter in one press */
function overt(ctx) {
  const d = ctx.doc, P = C.ACTS.press, Q = C.ACTS.prop;
  const b = (s, k, on, t, off) => `<button type="button" class="bt sm" data-act="pol.act" data-s="${s}" data-w="${k}" data-on="${on}" aria-disabled="${!!off}">${t}</button>`;
  return `<div class="hd"><h2>Actions</h2><span class="meta">Each Deliberation</span></div>${SIDES.map((s) => {
    const left = P.each - d.acts[s].press, prop = Q.each - d.acts[s].prop, poor = d.tok[s] < Q.cost, O = C.other(s) === "r" ? "Pact" : "UN";
    return `<div class="pad" style="border-bottom:1px solid var(--ln);display:grid;gap:8px"><h3 class="${cls(s)}" style="font-size:14px">${esc(C.SIDES[s].name)}</h3>${b(s, "press", "own", "Give press release, +" + P.own + "%", !left)}<div class="cols2">${b(s, "prop", "own", "Propaganda, +" + Q.own + "%", !prop || poor)}${b(s, "prop", "foe", "Attack " + O + ", −" + Q.foe + "%", !prop || poor)}</div><p class="hint">${left ? left + " of " + P.each + " press releases left" : "All " + P.each + " press releases given"}. Propaganda ${!prop ? "already used" : poor ? "costs " + Q.cost + " tokens, " + d.tok[s] + " left" : "costs " + Q.cost + " tokens, once"}.</p></div>`;
  }).join("")}`;
}
function past(ctx) {
  const xs = ctx.doc.log.filter((l) => /political meter/i.test(l.x) && !l.un && !/^Undid/.test(l.x)).slice(0, 60);
  return overt(ctx) + `<div class="hd"><h2>Past changes</h2><span class="mut num">${xs.length || ""}</span></div><div class="sc">${xs.length ? xs.map((l) => `<div class="pastm" style="--c:var(--${l.s === "r" ? "red" : l.s === "b" ? "blu" : "ed"})"><span class="meta num">${hhmm(l.t)}${l.by ? ", " + esc(l.by) : ""}</span><p class="wrap">${esc(l.x)}</p></div>`).join("") : `<p class="empty">No changes yet. Both sides started at ${C.METER_START}%.</p>`}</div>`;
}
export default {
  title: "Political meter",
  mount(el, ctx) {
    sliding = false;
    el.innerHTML = `<div style="flex:1;min-height:0;display:flex"><main class="pol"><div class="hd"><h1>Political meter</h1><p class="mut" style="margin-right:auto">The viewer screen follows in a few seconds.</p><a class="bt sm" href="/viewer.html" target="_blank" rel="noopener">Open the viewer screen</a></div>
<div class="sc"><div class="polw"><div class="pair">${SIDES.map((s) => `<section aria-label="${esc(C.SIDES[s].name)}"><div class="plev" id="pL_${s}"></div><div class="pctl" id="pC_${s}"></div></section>`).join("")}</div><div id="pW" class="pwhy"></div></div></div><div class="ft" id="pF" style="align-items:center"></div></main><section class="pan r" id="pP" style="width:312px" aria-label="Actions and past changes"></section></div><form id="polForm" autocomplete="off"></form>`;
    /* while a slider moves, everything but the slider itself follows */
    el.firstElementChild.addEventListener("input", (e) => { const s = e.target.dataset.slide; if (!s) return; sliding = true; plan(ctx, s, +e.target.value); e.target.setAttribute("aria-valuetext", e.target.value + "%"); this.update(ctx); });
  },
  update(ctx) {
    const $ = (id) => document.getElementById(id);
    SIDES.forEach((s) => { fill($("pL_" + s), level(ctx, s)); if (!sliding) fill($("pC_" + s), control(ctx, s)); });
    if (ctx.look()) $("pW").hidden = $("pF").hidden = true; else { fill($("pW"), reason(ctx)); fill($("pF"), foot(ctx)); } fill($("pP"), past(ctx));
  },
  change: { "pol.set": (f, ctx) => { sliding = false; plan(ctx, f.dataset.slide, +f.value); ctx.redraw(); } },
  click: {
    "pol.act": async (b, ctx) => { const r = await ctx.act({ op: "overt", do: b.dataset.w, s: b.dataset.s, on: b.dataset.on }); if (r.ok) toast(ctx.doc.log[0].x); },
    "pol.by": (b, ctx) => { const s = b.dataset.s; plan(ctx, s, target(ctx, s) + +b.dataset.d); ctx.redraw(); },
    "pol.why": (b, ctx) => { ctx.u.why = ctx.u.why === b.dataset.w ? null : b.dataset.w; ctx.redraw(); },
    "pol.clear": (b, ctx) => { ctx.u.by = {}; ctx.redraw(); },
    "pol.save": async (b, ctx) => {
      const u = ctx.u, by = {}; moved(ctx).forEach((s) => (by[s] = target(ctx, s) - ctx.doc.meter[s]));
      const r = await ctx.act(Object.assign({ op: "meter.adjust", seen: ctx.doc.meter, why: [u.why, (u.note || "").trim()].filter(Boolean).join(": ") }, by)); if (!r.ok) return;
      Object.assign(u, { by: {}, why: null, note: "" }); ctx.redraw(); toast("Changed. The viewer screen follows in a moment.");
    }
  }
};
