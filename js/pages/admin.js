/* Admin page (administrators only): accounts, overrides that skip the rules, backups, starting over, and the full log. */
import { esc, fill, toast, errText } from "../ui.js";
import { logRows, logFile } from "./log.js";
import { call } from "../api.js";
const C = window.Core;
/* nobody needs an account to watch any more: only those made earlier still show that level */
const LV = { delegate: "Delegate", chair: "Chair", compliance: "Compliance", admin: "Administrator", viewer: "Observer" };
/* who plays which character. Ones that another account already plays are left out */
const linkOf = (d, u) => { const id = Object.prototype.hasOwnProperty.call(d.links, u) ? d.links[u] : ""; return d.people.some((p) => p.id === id) ? id : ""; };
const cast = (d, u, now) => { const taken = new Set(Object.keys(d.links).filter((q) => q !== u).map((q) => d.links[q])); return `<option value="">No character yet</option>${d.people.filter((p) => !taken.has(p.id)).map((p) => `<option value="${p.id}"${p.id === now ? " selected" : ""}>${esc(p.name)}, ${p.s === "n" ? "Neutral" : p.s === "r" ? "Pact" : "UN"}</option>`).join("")}`; };
const AERR = { username: "Usernames are 2 to 32 letters, numbers, dots, dashes or underscores.", password: "Passwords are 10 to 200 characters.", "password-common": "That password is too easy to guess. Pick another.", "last-admin": "There has to be at least one administrator.", self: "You cannot do that to your own account.", missing: "That account is gone.", role: "Pick an access level.", gone: "That character was deleted meanwhile. Pick another." };
let accounts = null, seen = {}, failed = false;
async function load(ctx) {
  const [a, s] = await Promise.all([call("GET", "/api/accounts"), call("GET", "/api/status")]);
  if (a.status === 200) accounts = a.json; failed = a.status !== 200;
  if (s.status === 200) { seen = {}; s.json.seen.forEach((x) => (seen[x.u] = x.ago)); }
  ctx.redraw();
}
const ago = (s) => (s == null ? "never" : s < 120 ? "now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 86400 ? Math.round(s / 3600) + " h ago" : Math.round(s / 86400) + " days ago");
function accountsPart(ctx) {
  const u = ctx.u;
  const rows = (accounts || []).map((a) => `<tr><th scope="row" style="font-weight:400">${esc(a.u)}</th><td>${a.u === ctx.me.u ? "Administrator (you)" : `<select class="in" style="min-height:36px" aria-label="Access level for ${esc(a.u)}" data-change="role" data-u="${esc(a.u)}">${Object.keys(LV).filter((k) => k !== "viewer" || a.role === k).map((k) => `<option value="${k}"${a.role === k ? " selected" : ""}>${LV[k]}</option>`).join("")}</select>`}</td><td>${a.role === "delegate" ? `<select class="in" style="min-height:36px;padding-left:12px" aria-label="Character for ${esc(a.u)}" data-change="who" data-u="${esc(a.u)}">${cast(ctx.doc, a.u, linkOf(ctx.doc, a.u))}</select>` : ""}</td><td class="mut">${ago(seen[a.u])}</td><td><form autocomplete="off" style="display:flex;gap:8px;justify-content:flex-end">${u.reset === a.u ? `<label class="vh" for="np">New password for ${esc(a.u)}</label><input id="np" type="password" autocomplete="new-password" class="in" style="min-height:36px;width:180px" data-k="np" value="${esc(u.np || "")}" placeholder="New password"><button type="submit" class="bt sm go" data-act="adm.setpw" data-u="${esc(a.u)}">Save</button><button type="button" class="bt sm" data-act="adm.reset" data-u="">Cancel</button>` : `<button type="button" class="bt sm" data-act="adm.reset" data-u="${esc(a.u)}">Reset password</button>${a.u === ctx.me.u ? "" : `<button type="button" class="bt sm" data-act="adm.del" data-u="${esc(a.u)}">Remove</button>`}`}</form></td></tr>`).join("");
  return `<div class="hd" style="min-height:60px"><h1>Accounts</h1><button type="button" class="bt ${u.adding ? "" : "go"}" data-act="adm.add" aria-expanded="${!!u.adding}">${u.adding ? "Close the form" : "Add an account"}</button></div>
${u.adding ? `<form class="pad" style="flex:none;display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap;border-bottom:1px solid var(--ln)"><label class="fld" style="margin:0;flex:1 1 130px;max-width:240px"><span>Username</span><input id="nu" class="in" autocomplete="off" autocapitalize="none" data-k="nu" value="${esc(u.nu || "")}"></label><label class="fld" style="margin:0;flex:1 1 130px;max-width:240px"><span>Password</span><input id="npw" type="password" autocomplete="new-password" class="in" data-k="npw" value="${esc(u.npw || "")}"></label><label class="fld" style="margin:0"><span>Access</span><select id="nr" class="in" data-k="nr" data-live style="width:150px">${Object.keys(LV).filter((k) => k !== "viewer").map((k) => `<option value="${k}"${(u.nr || "delegate") === k ? " selected" : ""}>${LV[k]}</option>`).join("")}</select></label>${(u.nr || "delegate") === "delegate" ? `<label class="fld" style="margin:0;flex:1 1 150px;max-width:240px"><span>Character</span><select id="nw" class="in" data-k="nw">${cast(ctx.doc, "", u.nw)}</select></label>` : ""}<button type="submit" class="bt go" data-act="adm.create">Create</button><p class="hint" style="width:100%">Passwords need 10 or more characters.</p></form>` : ""}
<div class="sc" style="flex:0 1 auto">${accounts ? `<table class="tbl"><thead><tr><th scope="col" style="width:13%">Username</th><th scope="col" style="width:20%">Access</th><th scope="col" style="width:26%">Character</th><th scope="col" style="width:10%">Last seen</th><th scope="col" style="width:31%"><span class="vh">Actions</span></th></tr></thead><tbody>${rows}</tbody></table>` : failed ? `<div class="pad"><p style="margin-bottom:10px">The accounts did not load.</p><button type="button" class="bt sm" data-act="adm.again">Try again</button></div>` : `<p class="empty">Loading accounts</p>`}
<p class="pad meta" style="font-size:14px;line-height:1.55;max-width:80ch">Delegates get a page of their own: their character, directives, requests for troops, and research. Compliance sees the whole game and changes nothing. Chairs run it. Administrators do that too, and get this page. Observers need no account.</p></div>`;
}
function logPart(ctx) {
  const d = ctx.doc;
  return `<section style="flex:1;min-height:0;display:flex;flex-direction:column;border-top:1px solid var(--ln);background:var(--b1)" aria-label="Log"><div class="hd"><h2>Log</h2><button type="button" class="bt sm" data-act="adm.logdl">Download</button></div><ul class="sc" tabindex="0" aria-label="Log entries">${logRows(d.log.slice(0, 200)) || `<li class="empty">Nothing yet.</li>`}</ul></section>`;
}
/* the overrides being typed: what stands in each field, and the numbers that makes (null when it is not one) */
const OV = ["meter", "tok", "inc"].flatMap((g) => ["r", "b"].map((s) => [g, s])), top = (g) => (g === "meter" ? 100 : 9999);
const raw = (ctx, g, s) => { const v = ctx.u["ov_" + g + s]; return v == null ? String(ctx.doc[g][s]) : String(v); };
const typed = (ctx) => Object.fromEntries(OV.map(([g, s]) => { const t = raw(ctx, g, s).trim(); return [g + s, /^\d{1,4}$/.test(t) && +t <= top(g) ? +t : null]; }));
const clearOv = (ctx) => OV.forEach(([g, s]) => delete ctx.u["ov_" + g + s]);
const step = (b, ctx, by) => { const g = b.dataset.g, s = b.dataset.s, now = typed(ctx)[g + s]; ctx.u["ov_" + g + s] = String(Math.max(0, Math.min(top(g), (now == null ? ctx.doc[g][s] : now) + by))); ctx.redraw(); };
function sidePart(ctx) {
  const d = ctx.doc, u = ctx.u, T = typed(ctx);
  const rows = [["meter", "r", "Communist Pact meter", "%"], ["meter", "b", "UN Task Force meter", "%"], ["tok", "r", "Communist Pact tokens", ""], ["tok", "b", "UN Task Force tokens", ""], ["inc", "r", "Pact tokens each turn", ""], ["inc", "b", "UN tokens each turn", ""]];
  const dif = rows.filter(([g, s]) => T[g + s] !== d[g][s]).length, bad = rows.filter(([g, s]) => T[g + s] == null).length;
  return `<div class="hd"><h2>Override the game</h2></div><div class="sc"><form autocomplete="off">${rows.map(([g, s, n, unit]) => `<div class="row" style="min-height:54px"><span class="t">${n}${unit ? ", " + unit : ""}${T[g + s] == null ? `<span class="meta red" style="display:block">0 to ${top(g)}</span>` : T[g + s] !== d[g][s] ? `<span class="meta" style="display:block">now ${d[g][s]}${unit}</span>` : ""}</span><div class="st"><button type="button" data-rep data-act="adm.oless" data-g="${g}" data-s="${s}" aria-label="${n} down">−</button><input id="ov_${g + s}" inputmode="numeric" maxlength="4" size="4" autocomplete="off" aria-label="${n}"${T[g + s] == null ? ' aria-invalid="true"' : ""} data-k="ov_${g + s}" data-live value="${esc(raw(ctx, g, s))}"><button type="button" data-rep data-act="adm.omore" data-g="${g}" data-s="${s}" aria-label="${n} up">+</button></div></div>`).join("")}
<div class="pad"><button type="submit" class="bt ${dif && !bad ? "go" : ""}" style="width:100%" aria-disabled="${!dif || !!bad}" data-act="adm.osave">${bad ? "Fix the number in red first" : dif ? "Save " + dif + (dif === 1 ? " override" : " overrides") : "No overrides to save"}</button><p class="meta" style="margin-top:10px">Type a number or press + and −. It skips the rules, and goes in the log with your name.</p></div></form>
<h2 class="sub" style="font-size:16px;border-top:1px solid var(--ln);padding-bottom:14px">Backup</h2><div class="pad" style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button type="button" class="bt" data-act="adm.backup">Download backup</button><label class="bt" for="restore" style="cursor:pointer">Restore backup</label><input id="restore" type="file" accept="application/json,.json" class="vh" data-change="restore"></div>
<div class="pad" style="border-top:1px solid var(--ln)">${u.ask ? `<label for="w" style="display:block;margin-bottom:8px">This clears every unit and score, and goes back to Initial Deliberation. Accounts stay, but delegates need a character again. Download a backup first. Type <strong>START OVER</strong> to confirm.</label><form autocomplete="off"><input id="w" class="in" autocomplete="off" data-k="word" data-live value="${esc(u.word || "")}"><div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="bt gr" data-act="adm.ask">Cancel</button><button type="submit" class="bt gr ${u.word === "START OVER" ? "go" : ""}" aria-disabled="${u.word !== "START OVER"}" data-act="adm.wipe">Start over</button></div></form>` : `<button type="button" class="bt warnb" style="width:100%" data-act="adm.ask">Start the game over</button>`}</div></div>`;
}
const download = (name, text, type) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
export default {
  title: "Admin",
  mount(el, ctx) {
    el.innerHTML = `<div style="flex:1;min-height:0;display:flex"><main style="flex:1;min-width:0;display:flex;flex-direction:column"><div id="aA" style="display:flex;flex-direction:column;min-height:0;flex:0 1 auto;max-height:calc(100% - 176px)"></div><div id="aL" style="flex:1;min-height:0;display:flex;flex-direction:column"></div></main><section class="pan r" id="aR" style="width:380px" aria-label="Overrides and backup"></section></div>`;
    clearOv(ctx); load(ctx);
  },
  update(ctx) {
    fill(document.getElementById("aA"), accountsPart(ctx));
    fill(document.getElementById("aL"), logPart(ctx));
    fill(document.getElementById("aR"), sidePart(ctx));
  },
  change: {
    async role(f, ctx) {
      const r = await call("PATCH", "/api/accounts", { u: f.dataset.u, role: f.value });
      if (r.status === 200) toast(f.dataset.u + " now has " + LV[f.value].toLowerCase() + " access"); else toast(AERR[r.json.error] || errText(r.json.error), true);
      document.getElementById("aA").__html = null; load(ctx);
    },
    async who(f, ctx) {
      const r = await call("PATCH", "/api/accounts", { u: f.dataset.u, role: "delegate", who: f.value });
      if (r.status === 200) { toast(f.value ? f.dataset.u + " now plays " + f.selectedOptions[0].textContent : f.dataset.u + " has no character now"); ctx.pull(); } else toast(AERR[r.json.error] || errText(r.json.error), true);
      document.getElementById("aA").__html = null; load(ctx);
    },
    async restore(f, ctx) {
      const file = f.files && f.files[0]; f.value = ""; if (!file) return;
      let doc; try { doc = JSON.parse(await file.text()); } catch (e) { toast("That file is not a SENTINEL backup.", true); return; }
      if (doc && doc.game) doc = doc.game;
      let sound = false; try { sound = C.valid(C.upgrade(doc)); } catch (e) { /* not a game at all */ } if (!sound) { toast("That file is not a SENTINEL backup.", true); return; }
      if (!confirm("Replace the whole game with the backup from " + file.name + "? The game as it is now is lost unless you downloaded a backup.")) return;
      const r = await ctx.act({ op: "admin.restore", doc });
      if (r.ok) { clearOv(ctx); toast("Game restored from the backup"); ctx.redraw(); }
    }
  },
  click: {
    "adm.again": (b, ctx) => { failed = false; ctx.redraw(); return load(ctx); },
    "adm.add": (b, ctx) => { ctx.u.adding = !ctx.u.adding; ctx.redraw(); const f = document.getElementById("nu"); if (f) f.focus(); },
    "adm.create": async (b, ctx) => {
      const u = ctx.u, role = u.nr || "delegate", r = await call("POST", "/api/accounts", { u: (u.nu || "").trim(), p: u.npw || "", role, who: role === "delegate" ? u.nw || "" : undefined });
      if (r.status === 200) { toast("Account " + r.json.u + " created"); u.adding = false; u.nu = ""; u.npw = ""; u.nw = ""; ctx.pull(); load(ctx); } else toast(AERR[r.json.error] || errText(r.json.error), true);
    },
    "adm.reset": (b, ctx) => { ctx.u.reset = b.dataset.u; ctx.u.np = ""; ctx.redraw(); const f = document.getElementById("np"); if (f) f.focus(); },
    "adm.setpw": async (b, ctx) => {
      const a = (accounts || []).find((x) => x.u === b.dataset.u); if (!a) return;
      const r = await call("POST", "/api/accounts", { u: a.u, p: ctx.u.np || "", role: a.role });
      if (r.status === 200) { toast("New password saved for " + a.u + ". Their old sessions have ended."); ctx.u.reset = ""; load(ctx); } else toast(AERR[r.json.error] || errText(r.json.error), true);
    },
    "adm.del": async (b, ctx) => {
      if (!confirm("Remove the account " + b.dataset.u + "? They can no longer sign in.")) return;
      const r = await call("DELETE", "/api/accounts", { u: b.dataset.u });
      if (r.status === 200) { toast("Removed " + b.dataset.u); load(ctx); } else toast(AERR[r.json.error] || errText(r.json.error), true);
    },
    "adm.oless": (b, ctx) => step(b, ctx, -1),
    "adm.omore": (b, ctx) => step(b, ctx, 1),
    "adm.osave": async (b, ctx) => {
      const d = ctx.doc, T = typed(ctx), a = { op: "admin.set" };
      OV.forEach(([g, s]) => { const v = T[g + s]; if (v != null && v !== d[g][s]) (a[g] = a[g] || {})[s] = v; });
      if (!a.meter && !a.tok && !a.inc) return;
      const r = await ctx.act(a); if (r.ok) { clearOv(ctx); toast("Overrides saved"); ctx.redraw(); }
    },
    "adm.backup": (b, ctx) => download("sentinel-backup-" + stamp() + ".json", JSON.stringify({ kind: "sentinel-korean-war", saved: new Date().toISOString(), game: ctx.doc }), "application/json"),
    "adm.logdl": (b, ctx) => logFile(ctx.doc),
    "adm.ask": (b, ctx) => { ctx.u.ask = !ctx.u.ask; ctx.u.word = ""; ctx.redraw(); const f = document.getElementById("w"); if (f) f.focus(); },
    "adm.wipe": async (b, ctx) => { if (ctx.u.word !== "START OVER") return; const r = await ctx.act({ op: "admin.reset" }); if (r.ok) { clearOv(ctx); Object.assign(ctx.u, { ask: false, word: "" }); toast("Game started over"); ctx.redraw(); } }
  }
};
