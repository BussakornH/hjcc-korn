/* Directives page: the list on the left, the directive in the middle, the rule check and the decision on the right.
   Frontroom chairs type in each directive a cabinet hands in; the backroom decides it here. */
import { esc, ic, I, cls, fill, toast, hhmm } from "../ui.js";
import { checkList, dirMeta, stepper } from "../parts.js";
const C = window.Core;
const ALL = () => C.SIDES.r.countries.concat(C.SIDES.b.countries);

function draft(ctx) {
  const u = ctx.u, c = u.nc || "", s = c ? C.COUNTRY[c].s : "r";
  return { s, c, from: u.nfrom || "", type: u.ntype || "cabinet", cat: u.ncat || "other", title: u.ntitle || "", text: u.ntext || "", n: +u.nn || 0, all: !!u.nall, ab: !!u.nab };
}
function list(ctx) {
  const d = ctx.doc, u = ctx.u, tab = u.tab || "w", wait = d.dirs.filter((x) => x.st === "wait").reverse(), done = d.dirs.filter((x) => x.st !== "wait");
  const rows = (tab === "w" ? wait : done).map((x) => `<button type="button" class="row" style="min-height:64px" aria-pressed="${!u.new && x.id === u.cur}" data-act="dir.open" data-id="${esc(x.id)}"><span class="t"><span style="display:block">${esc(x.title)}</span><span class="meta" style="display:block">${dirMeta(x)}</span></span>${x.st === "wait" ? `<span class="meta">${x.type === "cabinet" ? "Cabinet" : "Personal"}</span>` : `<strong class="${x.st === "ok" ? "ok" : x.st === "no" ? "red" : "amb"}">${esc({ ok: "Approved", chg: "Changed", no: "Refused" }[x.st])}</strong>`}</button>`).join("");
  return `<div class="hd"><h1>Directives</h1><button type="button" class="bt sm ${u.new ? "" : "go"}" data-act="dir.new">New directive</button></div>
<div style="padding:12px 16px;border-bottom:1px solid var(--ln)"><div class="seg"><button type="button" aria-pressed="${tab === "w"}" data-act="dir.tab" data-t="w">Waiting ${wait.length}</button><button type="button" aria-pressed="${tab === "d"}" data-act="dir.tab" data-t="d">Decided ${done.length}</button></div></div>
<div class="sc">${rows || `<p class="empty">${tab === "w" ? "Nothing waiting. Use New directive when a cabinet hands one in." : "Nothing decided yet."}</p>`}</div>`;
}
function newForm(ctx) {
  const u = ctx.u, x = draft(ctx);
  const opt = (v, t, on) => `<option value="${esc(v)}"${on ? " selected" : ""}>${esc(t)}</option>`;
  return `<div class="sc" style="padding:32px 56px" id="newform"><h2 style="font-size:28px;line-height:1.2;margin-bottom:24px">New directive</h2>
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,320px));gap:0 24px">
<label class="fld"><span>From</span><select id="nc" class="in" data-k="nc" data-live><option value="">Pick a country</option><optgroup label="Communist side">${C.SIDES.r.countries.map((c) => opt(c, c, c === x.c)).join("")}</optgroup><optgroup label="United Nations side">${C.SIDES.b.countries.map((c) => opt(c, c, c === x.c)).join("")}</optgroup></select></label>
<label class="fld"><span>Delegate or office <span class="mut" style="font-weight:400">(if it says)</span></span><input id="nfrom" class="in" data-k="nfrom" maxlength="80" value="${esc(x.from)}"></label>
<div class="fld"><span id="ntl" style="display:block;font-weight:700;margin-bottom:6px">Sent as</span><div class="seg" role="group" aria-labelledby="ntl"><button type="button" aria-pressed="${x.type === "cabinet"}" data-act="dir.type" data-t="cabinet">Cabinet directive</button><button type="button" aria-pressed="${x.type === "personal"}" data-act="dir.type" data-t="personal">Personal directive</button></div></div>
<label class="fld"><span>Kind of action</span><select id="ncat" class="in" data-k="ncat" data-live>${Object.keys(C.CATS).map((k) => opt(k, C.CATS[k], k === x.cat)).join("")}</select></label>
</div>
${x.cat === "conscription" ? `<div style="display:flex;gap:24px;align-items:flex-end;margin-bottom:14px"><label class="fld" style="margin:0;width:160px"><span>Units asked for</span><input id="nn" class="in" type="number" min="0" max="999" data-k="nn" data-live value="${x.n || ""}"></label><label style="display:flex;align-items:center;gap:10px;min-height:40px"><input id="nall" type="checkbox" data-k="nall" data-live ${x.all ? "checked" : ""} style="width:18px;height:18px;accent-color:var(--act)">The entire cabinet agreed</label></div>` : ""}
<label class="fld" style="max-width:664px"><span>Title</span><input id="ntitle" class="in" data-k="ntitle" data-live maxlength="120" value="${esc(x.title)}" placeholder="What it does, in a few words"></label>
<label class="fld" style="max-width:664px"><span>What the directive says</span><textarea id="ntext" class="in" rows="7" data-k="ntext" maxlength="4000">${esc(x.text)}</textarea></label>
<label style="display:flex;align-items:center;gap:10px;min-height:40px;margin-bottom:16px"><input id="nab" type="checkbox" data-k="nab" data-live ${x.ab ? "checked" : ""} style="width:18px;height:18px;accent-color:var(--act)">It uses a character ability, named in the text</label>
<div style="display:flex;gap:8px"><button type="button" class="bt go" data-act="dir.add">Add to the waiting list</button><button type="button" class="bt" data-act="dir.cancel">Cancel</button></div></div>`;
}
function detail(ctx, x) {
  const u = ctx.u, m = u.m || {};
  if (!x) return `<p class="empty" style="padding:40px 56px">Pick a directive on the left, or add a new one.</p>`;
  const wait = x.st === "wait";
  const mrow = (s) => `<div style="display:flex;align-items:center;gap:12px;min-height:44px"><span style="width:150px" class="${cls(s)}">${esc(C.SIDES[s].name)}</span>${stepper((m[s] > 0 ? "+" : "") + (m[s] || 0), "dir.mless", "dir.mmore", `data-s="${s}"`, C.SIDES[s].name + " meter change", 54)}<span class="meta">${ctx.doc.meter[s]}% now</span></div>`;
  return `<article class="sc" style="padding:40px 56px"><p class="${cls(x.s)}" style="font-weight:700">${esc(x.c)}${x.from ? `<span class="mut" style="font-weight:400">, ${esc(x.from)}</span>` : ""}</p><h2 style="font-size:32px;line-height:1.2;margin:6px 0 24px;max-width:20em;text-wrap:balance">${esc(x.title)}</h2>
<dl class="kv kv3" style="padding:14px 0;border:1px solid var(--ln);border-width:1px 0;margin-bottom:28px"><div><dt>Type</dt><dd>${x.type === "cabinet" ? "Cabinet directive" : "Personal directive"}</dd></div><div><dt>Action</dt><dd>${esc(C.CATS[x.cat])}${x.cat === "conscription" ? ", " + x.n + " units" : ""}</dd></div><div><dt>Received</dt><dd class="num">${hhmm(x.at)}, turn ${x.turn}</dd></div></dl>
${x.text ? `<p style="font-size:18px;line-height:1.6;max-width:60ch;margin-bottom:32px;white-space:pre-line">${esc(x.text)}</p>` : `<p class="mut" style="margin-bottom:32px">No text was typed in.</p>`}
${wait ? `<label for="reply" style="display:block;font-weight:700;margin-bottom:8px">Reply to the cabinet</label><textarea id="reply" rows="4" class="in" style="max-width:640px" data-k="reply" maxlength="2000" placeholder="What happens, or what they need to change">${esc(u.reply || "")}</textarea>
<h3 style="font-size:16px;margin:24px 0 6px">Political meter when it is decided</h3>${mrow("r")}${mrow("b")}
${x.cat !== "raise" && x.cat !== "move" && x.cat !== "conscription" ? "" : `<p class="hint" style="margin-top:12px">Approving does not move or raise anything by itself. Do that on the <a href="#${x.cat === "move" ? "map" : "forces"}" style="text-decoration:underline">${x.cat === "move" ? "map" : "Forces"}</a> page.</p>`}`
    : `<section style="max-width:640px;border-top:1px solid var(--ln);padding-top:16px"><p><strong class="${x.st === "ok" ? "ok" : x.st === "no" ? "red" : "amb"}">${esc(C.VERDICT[x.st])}</strong> by ${esc(x.by)} at ${hhmm(x.dt)}</p>${x.reply ? `<p style="margin-top:8px;white-space:pre-line">${esc(x.reply)}</p>` : ""}</section>`}
</article>`;
}
function side(ctx, x, isNew) {
  if (!x) return `<div class="hd"><h2>Rule check</h2></div>`;
  const ch = C.checks(ctx.doc, x), best = C.bestVerdict(ch);
  const ok = isNew ? !!(x.c && x.title.trim()) : true;
  return `<div class="hd"><h2>Rule check</h2></div><div class="sc" style="padding:4px 16px">${isNew && !x.c ? `<p class="empty" style="padding-left:0">Pick the country it comes from.</p>` : checkList(ch)}</div>
${isNew ? `<div class="ft" style="flex-direction:column"><button type="button" class="bt ${ok ? "go" : ""}" aria-disabled="${!ok}" data-act="dir.add">Add to the waiting list</button>${ok ? "" : `<p class="hint">It needs a country and a title.</p>`}</div>`
  : x.st === "wait" ? `<div class="ft" style="flex-direction:column"><button type="button" class="bt ${best === "ok" ? "go" : ""}" data-act="dir.decide" data-v="ok">Approve</button><button type="button" class="bt" data-act="dir.decide" data-v="chg">Approve with changes</button><button type="button" class="bt ${best === "no" ? "go" : ""}" data-act="dir.decide" data-v="no">Refuse</button><button type="button" class="bt sm" style="border-color:transparent;margin-top:4px" data-act="dir.remove">Remove it, it was typed in by mistake</button></div>` : ""}`;
}
/* the directive on screen: the one picked, else the oldest waiting (or newest decided). update() pins it, so a new arrival never replaces it */
const cur = (ctx) => { const d = ctx.doc, u = ctx.u; return d.dirs.find((x) => x.id === u.cur) || ((u.tab || "w") === "w" ? d.dirs.filter((x) => x.st === "wait").pop() : d.dirs.find((x) => x.st !== "wait")); };

export default {
  title: "Directives",
  mount(el, ctx) {
    const q = location.hash.split("?")[1];
    if (q === "new") ctx.u.new = true; else if (q) { ctx.u.cur = q; ctx.u.new = false; }
    el.innerHTML = `<div style="flex:1;min-height:0;display:flex"><section class="pan l" id="dL" style="width:352px" aria-label="Directives"></section><main id="dM" style="flex:1;min-width:0;display:flex;flex-direction:column"></main><section class="pan r" id="dR" style="width:352px" aria-label="Rule check"></section></div>`;
  },
  update(ctx) {
    const u = ctx.u, x = u.new ? null : cur(ctx);
    if (!u.new && x) u.cur = x.id;
    if (!u.new && x && x.id !== u.shown) { u.shown = x.id; u.reply = ""; u.m = {}; }
    fill(document.getElementById("dL"), list(ctx));
    fill(document.getElementById("dM"), u.new ? newForm(ctx) : detail(ctx, x));
    fill(document.getElementById("dR"), u.new ? side(ctx, draft(ctx), true) : side(ctx, x, false));
  },
  click: {
    "dir.tab": (b, ctx) => { ctx.u.tab = b.dataset.t; ctx.u.cur = null; ctx.u.new = false; ctx.redraw(); },
    "dir.open": (b, ctx) => { ctx.u.cur = b.dataset.id; ctx.u.new = false; ctx.redraw(); },
    "dir.new": (b, ctx) => { ctx.u.new = true; ctx.redraw(); const f = document.getElementById("nc"); if (f) f.focus(); },
    "dir.cancel": (b, ctx) => { ctx.u.new = false; ctx.redraw(); },
    "dir.type": (b, ctx) => { ctx.u.ntype = b.dataset.t; ctx.redraw(); },
    "dir.add": async (b, ctx) => {
      const x = draft(ctx);
      if (!x.c) { toast("Pick the country it comes from.", true); document.getElementById("nc").focus(); return; }
      if (!x.title.trim()) { toast("Give it a title.", true); document.getElementById("ntitle").focus(); return; }
      const r = await ctx.act(Object.assign({ op: "dir.add" }, x));
      if (r.ok) { const u = ctx.u; ["nfrom", "ntitle", "ntext", "nn", "nall", "nab", "ncat"].forEach((k) => delete u[k]); u.new = false; u.cur = r.made; u.tab = "w"; ctx.redraw(); toast("Added to the waiting list"); }
    },
    "dir.mless": (b, ctx) => { const m = ctx.u.m = ctx.u.m || {}; m[b.dataset.s] = (m[b.dataset.s] || 0) - 1; ctx.redraw(); },
    "dir.mmore": (b, ctx) => { const m = ctx.u.m = ctx.u.m || {}; m[b.dataset.s] = (m[b.dataset.s] || 0) + 1; ctx.redraw(); },
    "dir.decide": async (b, ctx) => {
      const x = cur(ctx); if (!x) return;
      const v = b.dataset.v, r = await ctx.act({ op: "dir.decide", id: x.id, v, reply: ctx.u.reply || "", meter: ctx.u.m || {} });
      if (r.ok) { toast(x.title + ": " + C.VERDICT[v].toLowerCase()); ctx.u.cur = null; ctx.u.reply = ""; ctx.u.m = {}; ctx.redraw(); }
    },
    "dir.remove": async (b, ctx) => { const x = cur(ctx); if (x && confirm("Remove “" + x.title + "”? Use this only for one typed in by mistake.")) { const r = await ctx.act({ op: "dir.remove", id: x.id }); if (r.ok) { ctx.u.cur = null; ctx.redraw(); } } }
  }
};
