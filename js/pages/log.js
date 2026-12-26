/* Log page, for Compliance. Pattern: activity feed. Everything that changed the game, newest first, with who did it, by side and by search. */
import { esc, fill, hhmm, cls } from "../ui.js";
const SHOW = [["", "All"], ["r", "Pact"], ["b", "UN"]];
export const logRows = (L) => L.map((l) => `<li style="display:flex;gap:16px;padding:9px 16px;border-bottom:1px solid var(--ln)"><span class="mut num" style="flex:none;width:52px">${hhmm(l.t)}</span><span class="wrap${l.un ? " mut" : ""}" style="flex:1">${esc(l.x)}${l.un ? ` <span class="meta">(undone)</span>` : ""}</span><span class="meta" style="flex:none">${esc(l.by || "")}</span></li>`).join("");
/* the whole log as a text file, oldest first */
export function logFile(d) {
  const a = document.createElement("a"), text = d.log.slice().reverse().map((l) => new Date(l.t).toISOString() + "\t" + (l.by || "") + "\t" + l.x).join("\n");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = "sentinel-log-" + new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-") + ".txt"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
export default {
  title: "Log",
  mount(el) { el.innerHTML = `<main class="pan" id="lG" style="flex:1;min-width:0"></main>`; },
  update(ctx) {
    const u = ctx.u, s = u.s || "", q = (u.q || "").trim().toLowerCase(), all = ctx.doc.log, L = all.filter((l) => (!s || l.s === s) && (!q || (l.x + " " + (l.by || "")).toLowerCase().includes(q)));
    fill(document.getElementById("lG"), `<div class="hd"><h1>Log</h1><button type="button" class="bt sm" data-act="adm.logdl">Download</button></div>
<div style="display:flex;align-items:center;gap:20px;padding:10px 16px;border-bottom:1px solid var(--ln)"><label style="display:flex;align-items:center;gap:10px;width:380px"><span>Search</span><input id="lq" class="in" type="search" style="min-height:36px" data-k="q" data-live autocomplete="off" value="${esc(u.q || "")}"></label><div class="seg" role="group" aria-label="Side">${SHOW.map(([k, t]) => `<button type="button" data-act="log.s" data-s="${k}" aria-pressed="${s === k}">${t}</button>`).join("")}</div><span class="mut num" role="status">${L.length} of ${all.length}</span></div>
${L.length ? `<ul class="sc" tabindex="0" aria-label="Log entries">${logRows(L)}</ul>` : `<div class="pad"><p class="mut" style="margin-bottom:12px">${all.length ? "Nothing in the log matches." : "Nothing has happened yet."}</p>${all.length ? `<button type="button" class="bt sm" data-act="log.clear">Clear search</button>` : ""}</div>`}`);
  },
  click: {
    "adm.logdl": (b, ctx) => logFile(ctx.doc),
    "log.s": (b, ctx) => { ctx.u.s = b.dataset.s; ctx.redraw(); },
    "log.clear": (b, ctx) => { Object.assign(ctx.u, { q: "", s: "" }); ctx.redraw(); document.getElementById("lq").focus(); }
  }
};
