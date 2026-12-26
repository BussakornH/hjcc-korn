/* Summits page. Pattern: inbox. Every summit asked for, newest first, approved or turned down in its row; the form to ask for one is beside it. */
import { esc, fill, toast, clock, hhmm, plural } from "../ui.js";
import { mark } from "./directives.js";
const C = window.Core, SIDE = [["r", "Pact"], ["b", "UN"], ["n", "Neutral"]], ST = { new: "Waiting", yes: "Running", no: "Turned down", done: "Ended" };
const left = (ctx, m) => Math.round(m.len * 60 - (ctx.now() - m.at) / 1000);
let timer = 0;
function row(ctx, m) {
  const s = m.st === "yes" ? left(ctx, m) : 0, b = (st, t, go) => `<button type="button" class="bt sm${go ? " go" : ""}" data-act="smt.rule" data-id="${m.id}" data-st="${st}">${t}</button>`;
  return `<article class="row smt${m.st === "new" ? " new" : ""}"><div class="t"><strong class="wrap">${esc(m.about || "Summit")}</strong><div style="display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:4px">${m.who.map((w) => `<span style="display:inline-flex;align-items:center;gap:6px">${mark(w.s)}${esc(w.name)}</span>`).join("")}</div></div>
<div class="meta" style="text-align:right">Day ${m.day}, turn ${m.turn}<br>${m.st === "done" ? hhmm(m.at) + " to " + hhmm(m.end) : m.len + " minutes"}</div>
<div class="do">${m.st === "new" ? b("yes", "Approve and start", true) + b("no", "Turn down") : m.st === "yes" ? `<strong class="num big" data-clock="${m.id}">${clock(s)}</strong>${b("done", "End summit")}` : `<span class="mut">${ST[m.st]}</span>`}</div></article>`;
}
function list(ctx) {
  const f = ctx.u.f || "all", all = ctx.doc.summits, L = all.filter((m) => f === "all" || m.st === "new" || m.st === "yes");
  return `<div class="hd"><h1>Summits</h1><div class="seg" role="group" aria-label="Show">${[["all", "All"], ["open", "Waiting or running"]].map(([k, t]) => `<button type="button" data-act="smt.f" data-f="${k}" aria-pressed="${f === k}">${t}</button>`).join("")}</div></div><div class="sc">${L.map((m) => row(ctx, m)).join("") || `<p class="empty">${all.length ? "Nothing waiting or running." : "No summits yet. When delegates ask to meet, add it on the right, then approve it to start its clock."}</p>`}</div>`;
}
function form(ctx) {
  const u = ctx.u, v = (k) => esc(u[k] || ""), names = (s) => ctx.doc.people.filter((p) => p.s === s).map((p) => `<option value="${esc(p.name)}">`).join("");
  return `<div class="hd"><h2>Ask for a summit</h2></div><div class="sc"><form class="pad" autocomplete="off"><label class="fld"><span>What it is about (optional)</span><input id="about" class="in" data-k="about" maxlength="200" value="${v("about")}"></label>
${SIDE.map(([s, t]) => `<fieldset style="border:0;padding:0;margin:0 0 14px;min-width:0"><legend style="font-weight:700;padding:0;margin-bottom:6px">${t} delegates</legend><div class="cols2">${[0, 1].map((i) => `<input id="w${s}${i}" class="in" aria-label="${t} delegate ${i + 1}" data-k="w${s}${i}" maxlength="60" list="wl${s}" value="${v("w" + s + i)}">`).join("")}</div><datalist id="wl${s}">${names(s)}</datalist></fieldset>`).join("")}
<label class="fld"><span>Minutes</span><input id="len" class="in num" style="width:90px" inputmode="numeric" maxlength="2" data-k="len" value="${esc(u.len == null ? C.SUMMIT_MAX : u.len)}"></label>
${u.err ? `<p class="red" role="alert" style="margin-bottom:12px">${esc(u.err)}</p>` : `<p class="hint" style="margin-bottom:12px">Up to ${C.SUMMIT_MAX} minutes, and at most ${C.SUMMIT_SEATS} delegates from each faction.</p>`}
<button type="submit" class="bt" style="width:100%" data-act="smt.ask">Add request</button></form></div>`;
}
const fail = (ctx, text, id) => { ctx.u.err = text; ctx.redraw(); const f = document.getElementById(id); if (f) f.focus(); };
export default {
  title: "Summits",
  mount(el, ctx) {
    el.innerHTML = `<div style="flex:1;min-height:0;display:flex"><main id="sL" class="pan" style="flex:1;min-width:0"></main><section class="pan r" id="sR" style="width:340px" aria-label="Ask for a summit"></section></div>`;
    el.firstElementChild.addEventListener("input", () => { if (ctx.u.err) { ctx.u.err = ""; ctx.redraw(); } });
    timer = setInterval(() => el.querySelectorAll("[data-clock]").forEach((c) => { const m = ctx.doc.summits.find((x) => x.id === c.dataset.clock); if (!m) return; const s = left(ctx, m); c.textContent = clock(s); c.classList.toggle("amb", s < 0); }), 1000);
  },
  unmount() { clearInterval(timer); },
  update(ctx) {
    const L = document.getElementById("sL"); fill(L, list(ctx)); if (ctx.look()) document.getElementById("sR").hidden = true; else fill(document.getElementById("sR"), form(ctx));
  },
  click: {
    "smt.f": (b, ctx) => { ctx.u.f = b.dataset.f; ctx.redraw(); },
    "smt.rule": async (b, ctx) => { const st = b.dataset.st, r = await ctx.act({ op: "summit.rule", id: b.dataset.id, st }); if (r.ok) toast({ yes: "Summit started", no: "Summit turned down", done: "Summit ended" }[st]); },
    "smt.ask": async (b, ctx) => {
      const u = ctx.u, who = SIDE.flatMap(([s]) => [0, 1].map((i) => ({ s, name: (u["w" + s + i] || "").trim() }))).filter((w) => w.name), len = u.len == null ? C.SUMMIT_MAX : Number(String(u.len).trim());
      if (who.length < 2) return fail(ctx, "Name at least 2 delegates.", "wr0");
      if (!Number.isInteger(len) || len < 5 || len > C.SUMMIT_MAX) return fail(ctx, "Set 5 to " + C.SUMMIT_MAX + " minutes.", "len");
      const r = await ctx.act({ op: "summit.ask", who, about: u.about || "", len }); if (!r.ok) return;
      SIDE.forEach(([s]) => [0, 1].forEach((i) => { u["w" + s + i] = ""; })); Object.assign(u, { about: "", len: null, err: "" }); ctx.redraw(); toast("Added with " + plural(who.length, "delegate") + ". Approve it to start its clock.");
    }
  }
};
