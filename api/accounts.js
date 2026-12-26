"use strict";
const L = require("./_lib");
const Core = require("../core.js");

/* Administrator only.
   GET                      -> [{ u, role }]
   POST { u, p, role, who }  -> create the account, or reset its password and access level
   PATCH { u, role, who }    -> change only the access level
   DELETE { u }             -> remove it (not your own account, never the last administrator)
   who: the id of the character a delegate plays, "" for none; left out, it stays as it is. The game keeps it (links in core.js). It is set before the
   account is, so a name used a second time never opens on the character of whoever had it before.
   The last administrator can be neither removed nor given a lower access level. */
const link = (u, id, me) => L.updateKv("kw:game", (cur) => { const d = cur || Core.initial(Date.now()), n = Core.apply(d, { op: "person.link", u, id }, { u: me.u, admin: true, now: Date.now() }); return n === d ? undefined : n; });
const played = (role, who, fresh) => (role !== "delegate" ? "" : who === undefined ? (fresh ? "" : undefined) : String(who || ""));
module.exports = L.wrap(async (req, res) => {
  const me = await L.session(req);
  if (!me || me.role !== "admin") return L.send(res, 403, { error: "forbidden" });
  if (req.method === "GET") {
    const all = await L.db.accounts();
    return L.send(res, 200, Object.keys(all).sort().map((u) => ({ u, role: L.normRole(all[u].role) })));
  }
  if (!L.sameOrigin(req)) return L.send(res, 403, { error: "origin" });
  const b = await L.readJson(req, 4096), u = String(b.u || "").trim().toLowerCase();
  if (req.method === "POST") {
    const p = String(b.p || ""), role = String(b.role || "");
    if (!/^[a-z0-9._-]{2,32}$/.test(u) || u === "__proto__" || u === "constructor" || u === "prototype") return L.send(res, 400, { error: "username" });
    if (!L.ROLES.includes(role)) return L.send(res, 400, { error: "role" });
    const weak = L.passwordProblem(p, u); if (weak) return L.send(res, 400, { error: weak });
    const all = await L.db.accounts();
    if (role !== "admin") {   /* demoting the last administrator would leave nobody who can manage accounts */
      if (all[u] && L.normRole(all[u].role) === "admin" && Object.values(all).filter((a) => L.normRole(a.role) === "admin").length < 2) return L.send(res, 400, { error: "last-admin" });
    }
    const who = played(role, b.who, !all[u] || L.normRole(all[u].role) !== "delegate"); if (who !== undefined) await link(u, who, me);
    await L.db.putAccount(u, { role, hash: await L.hashPassword(p) });
    await L.forgetKnown("acct:" + u);   /* a new password starts with no remembered addresses */
    return L.send(res, 200, { u, role });
  }
  if (req.method === "PATCH") {
    const role = String(b.role || ""), all = await L.db.accounts();
    if (!all[u]) return L.send(res, 404, { error: "missing" });
    if (!L.ROLES.includes(role)) return L.send(res, 400, { error: "role" });
    if (u === me.u && role !== "admin") return L.send(res, 400, { error: "self" });
    if (role !== "admin" && L.normRole(all[u].role) === "admin" && Object.values(all).filter((a) => L.normRole(a.role) === "admin").length < 2) return L.send(res, 400, { error: "last-admin" });
    const who = played(role, b.who, L.normRole(all[u].role) !== "delegate"); if (who !== undefined) await link(u, who, me);
    await L.db.putAccount(u, { role, hash: all[u].hash });
    return L.send(res, 200, { u, role });
  }
  if (req.method === "DELETE") {
    const all = await L.db.accounts();
    if (!all[u]) return L.send(res, 404, { error: "missing" });
    if (u === me.u) return L.send(res, 400, { error: "self" });
    if (L.normRole(all[u].role) === "admin" && Object.values(all).filter((a) => L.normRole(a.role) === "admin").length < 2) return L.send(res, 400, { error: "last-admin" });
    await L.db.delAccount(u); if (L.normRole(all[u].role) === "delegate") await link(u, "", me);
    await L.forgetKnown("acct:" + u);
    return L.send(res, 200, { ok: true });
  }
  L.send(res, 405, { error: "method" });
});
