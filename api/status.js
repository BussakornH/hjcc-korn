"use strict";
const L = require("./_lib");

/* POST { page }  -> "I am here" from any signed-in tab
   GET            -> (administrator) when each account was last seen, in seconds ago */
module.exports = L.wrap(async (req, res) => {
  const me = await L.session(req);
  if (!me) return L.send(res, 401, { error: "auth" });
  if (req.method === "POST") {
    if (!L.sameOrigin(req)) return L.send(res, 403, { error: "origin" });
    const b = await L.readJson(req, 4096);
    await L.db.beat(me.u, me.role, "kw", String(b.page || "").slice(0, 24));
    return L.send(res, 200, { ok: true });
  }
  if (me.role !== "admin") return L.send(res, 403, { error: "forbidden" });
  if (req.method !== "GET") return L.send(res, 405, { error: "method" });
  const seen = await L.db.seen(30 * 24 * 3600);
  L.send(res, 200, { seen: seen.map((s) => ({ u: s.u, ago: s.ago, page: s.page })) });
});
