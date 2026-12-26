/* Characters page. Pattern: split pane. Everyone by side on the left; on the right one character's abilities and secret win conditions, or the form for them. */
import { esc, ic, I, cls, fill, toast } from "../ui.js";
import { mark } from "./directives.js";
const C = window.Core, SIDES = [["r", "Pact"], ["b", "UN"], ["n", "Neutral"]], SIDE = Object.fromEntries(SIDES);
const opened = (ctx) => ctx.doc.people.find((p) => p.id === ctx.u.open) || null;
const listed = (ctx) => { const q = (ctx.u.q || "").trim().toLowerCase(); return ctx.doc.people.filter((p) => !q || (p.name + " " + p.by).toLowerCase().includes(q)); };
/* what the active ability can do now */
function ready(d, p) {
  const off = C.offUntil(d, p); if (off) return { ok: false, t: "Off through turn " + off };
  if (!p.active) return { ok: false, t: "No active ability" };
  return C.usedUp(d, p) ? { ok: false, t: "Used " + { turn: "this turn", day: "today", game: "this game" }[p.each] } : { ok: true, t: "Ready" };
}
function left(ctx) {
  const d = ctx.doc, u = ctx.u, L = listed(ctx);
  const rows = SIDES.map(([s, t]) => { const mine = L.filter((p) => p.s === s); return mine.length ? `<h2 class="sub ${cls(s)}">${t}</h2>${mine.map((p) => { const r = ready(d, p); return `<button type="button" class="row per" data-act="chr.open" data-id="${p.id}" aria-pressed="${!u.edit && u.open === p.id}">${mark(p.s)}<span class="t"><strong class="cutt">${esc(p.name)}</strong><span class="meta cutt">${esc(p.by || "No delegate named")}</span></span><span class="meta ${r.ok ? "ok" : ""}" style="text-align:right">${p.won ? "Win condition met" : r.t}</span></button>`; }).join("")}` : ""; }).join("");
  const none = d.people.length ? `<div class="pad"><p class="mut" style="margin-bottom:12px">No character matches that search.</p><button type="button" class="bt sm" data-act="chr.clear">Clear search</button></div>` : `<div class="pad"><h2 style="font-size:14px">No characters yet</h2><p class="mut" style="margin:4px 0 12px">Add each delegate’s character to track who used an ability, and who can be assassinated.</p><button type="button" class="bt sm" data-act="chr.new">Add character</button></div>`;
  return `<div class="hd"><h1>Characters</h1><button type="button" class="bt sm" data-act="chr.new">${ic(I.plus, 14)}Add</button></div>
<div style="padding:10px 16px;border-bottom:1px solid var(--ln)"><label style="display:flex;align-items:center;gap:10px"><span>Search</span><input id="pq" class="in" type="search" style="min-height:36px" data-k="q" data-live autocomplete="off" value="${esc(u.q || "")}"></label></div><div class="sc">${rows || none}</div>`;
}
const BIG = [["passive", "Passive ability"], ["active", "Active ability"], ["win", "Secret win conditions"]];
function form(ctx) {
  const e = ctx.u.edit, u = ctx.u, v = (k) => esc(u["f_" + k] || ""), s = u.f_s || "r", each = u.f_each || "turn";
  const big = ([k, t]) => `<label class="fld"><span>${t}</span><textarea id="f_${k}" class="in" rows="3" style="min-height:76px" data-k="f_${k}" maxlength="600">${v(k)}</textarea></label>`;
  return `<div class="hd"><h2>${e === "new" ? "Add character" : "Change character"}</h2></div><div class="sc"><form class="pad doc" autocomplete="off">
<div class="fld"><span id="l_s">Faction</span><div class="seg" role="group" aria-labelledby="l_s">${SIDES.map(([k, t]) => `<button type="button" data-act="chr.side" data-s="${k}" aria-pressed="${s === k}">${t}</button>`).join("")}</div></div>
<div class="cols2" style="gap:16px"><label class="fld"><span>Character</span><input id="f_name" class="in" data-k="f_name" maxlength="60" value="${v("name")}"${u.err ? ' aria-invalid="true" aria-describedby="fErr"' : ""}>${u.err ? `<span id="fErr" class="red" role="alert" style="font-weight:400;margin:6px 0 0">${esc(u.err)}</span>` : ""}</label><label class="fld"><span>Delegate (optional)</span><input id="f_by" class="in" data-k="f_by" maxlength="60" value="${v("by")}"></label></div>
${big(BIG[0])}${big(BIG[1])}
<label class="fld"><span>How often the active ability can be used</span><select id="f_each" class="in" data-k="f_each">${Object.keys(C.EVERY).map((k) => `<option value="${k}"${k === each ? " selected" : ""}>${C.EVERY[k]}</option>`).join("")}</select></label>${big(BIG[2])}
<div style="display:flex;gap:8px"><button type="submit" class="bt go" data-act="chr.save">${e === "new" ? "Add character" : "Save changes"}</button><button type="button" class="bt" data-act="chr.stop">Cancel</button></div></form></div>`;
}
function detail(ctx, p) {
  const d = ctx.doc, r = ready(d, p), part = (t, x, more) => `<section style="padding:16px 0;border-top:1px solid var(--ln)"><h3 style="font-size:14px;margin-bottom:4px">${t}</h3><p class="wrap ${x ? "" : "mut"}" style="white-space:pre-wrap">${esc(x || "Nothing written down yet.")}</p>${more || ""}</section>`;
  return `<div class="hd"><h2 class="wrap">${esc(p.name)}</h2><div style="display:flex;gap:8px"><button type="button" class="bt sm" data-act="chr.edit">Change character</button><button type="button" class="bt sm warnb" data-act="chr.remove">Delete character</button></div></div>
<div class="sc"><div class="pad doc"><div style="display:flex;align-items:center;gap:10px;margin-bottom:16px">${mark(p.s)}<div><strong class="${cls(p.s)}">${SIDE[p.s]}</strong><div class="meta">${p.by ? "Played by " + esc(p.by) : "No delegate named"}</div></div></div>
${C.offUntil(d, p) ? `<p class="amb" style="margin-bottom:16px">Assassinated. Abilities are off through turn ${C.offUntil(d, p)}, and the delegate plays the successor.</p>` : ""}
${part("Passive ability", p.passive)}${part("Active ability", p.active, `<div style="display:flex;align-items:center;gap:12px;margin-top:12px"><button type="button" class="bt ${r.ok ? "go" : ""}" data-act="chr.use" aria-disabled="${!r.ok}">Mark ability used</button><span class="meta">${r.ok ? C.EVERY[p.each] : r.t}</span></div>`)}
${part("Secret win conditions", p.win, `<div style="display:flex;align-items:center;gap:12px;margin-top:12px"><button type="button" class="bt" data-act="chr.win" data-on="${p.won ? "" : 1}">${p.won ? "Mark as not met" : "Mark as met"}</button>${p.won ? `<strong class="ok">Met</strong>` : ""}</div>`)}</div></div>`;
}
const right = (ctx) => { if (ctx.u.edit) return form(ctx); const p = opened(ctx); return p ? detail(ctx, p) : `<div class="hd"><h2>No character picked</h2></div><p class="empty">${ctx.doc.people.length ? "Pick one on the left." : "Add the first character to see their abilities here."}</p>`; };
const focus = (id) => { const f = document.getElementById(id); if (f) f.focus(); };
function open(ctx, id) { Object.assign(ctx.u, { open: id, edit: null, err: "" }); ctx.redraw(); }
function start(ctx, p) { const u = ctx.u; Object.assign(u, { edit: p ? p.id : "new", err: "" }); ["s", "name", "by", "passive", "active", "win", "each"].forEach((k) => { u["f_" + k] = p ? p[k] : k === "s" ? u.f_s || "r" : k === "each" ? "turn" : ""; }); ctx.redraw(); focus("f_name"); }

export default {
  title: "Characters",
  mount(el, ctx) {
    el.innerHTML = `<div style="flex:1;min-height:0;display:flex"><section class="pan l" id="pL" style="width:380px" aria-label="Characters"></section><main id="pR" class="pan" style="flex:1;min-width:0"></main></div>`;
    el.firstElementChild.addEventListener("input", () => { if (ctx.u.err) { ctx.u.err = ""; ctx.redraw(); } });
    el.querySelector("#pL").addEventListener("keydown", (e) => {
      const all = [...el.querySelectorAll(".per")], i = all.indexOf(e.target.closest(".per")), to = all[i + ({ ArrowDown: 1, ArrowUp: -1 }[e.key] || 0)]; if (i < 0 || !to || to === all[i]) return;
      e.preventDefault(); const id = to.dataset.id; open(ctx, id); const b = document.querySelector(`.per[data-id="${id}"]`); if (b) b.focus();
    });
  },
  update(ctx) {
    const u = ctx.u; if (u.edit && u.edit !== "new" && !ctx.doc.people.some((p) => p.id === u.edit)) u.edit = null;
    if (!opened(ctx)) { const f = listed(ctx)[0]; u.open = f ? f.id : null; }
    fill(document.getElementById("pL"), left(ctx)); fill(document.getElementById("pR"), right(ctx));
  },
  click: {
    "chr.open": (b, ctx) => open(ctx, b.dataset.id),
    "chr.clear": (b, ctx) => { ctx.u.q = ""; ctx.redraw(); focus("pq"); },
    "chr.new": (b, ctx) => start(ctx, null),
    "chr.edit": (b, ctx) => start(ctx, opened(ctx)),
    "chr.stop": (b, ctx) => { Object.assign(ctx.u, { edit: null, err: "" }); ctx.redraw(); },
    "chr.side": (b, ctx) => { ctx.u.f_s = b.dataset.s; ctx.redraw(); },
    "chr.save": async (b, ctx) => {
      const u = ctx.u, isNew = u.edit === "new"; if (!(u.f_name || "").trim()) { u.err = "Give the character a name."; ctx.redraw(); return focus("f_name"); }
      const a = { op: "person.set", s: u.f_s, name: u.f_name, by: u.f_by, passive: u.f_passive, active: u.f_active, win: u.f_win, each: u.f_each }; if (!isNew) a.id = u.edit;
      const r = await ctx.act(a); if (!r.ok) return; u.q = ""; open(ctx, isNew ? r.made : u.edit); toast(isNew ? "Character added" : "Changes saved");
    },
    "chr.use": async (b, ctx) => { const p = opened(ctx), r = await ctx.act({ op: "person.use", id: p.id }); if (r.ok) toast(ctx.doc.log[0].x); },
    "chr.win": async (b, ctx) => { const r = await ctx.act({ op: "person.win", id: opened(ctx).id, on: !!b.dataset.on }); if (r.ok) toast(ctx.doc.log[0].x); },
    "chr.remove": async (b, ctx) => { const p = opened(ctx); if (!confirm("Delete " + p.name + "? Undo is in the top bar.")) return; const r = await ctx.act({ op: "person.remove", id: p.id }); if (r.ok) toast(p.name + " deleted"); }
  }
};
