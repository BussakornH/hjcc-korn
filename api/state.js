"use strict";
const L = require("./_lib");
const Core = require("../core.js");

/* The whole game, for operators and administrators.
   GET ?v=<version>  -> { same: true, v, now } when nothing changed since that version, otherwise { doc, now }
   POST { op, ... }  -> { doc, now, made }: one change, checked against the rules in core.js. A refused change answers 400 { error }.
   Every change reads, changes and writes back in one step that cannot overwrite someone else's change made at the same moment. */
const KEY = "kw:game";
async function load(now) {
  const d = await L.db.getKv(KEY);
  if (d) return d;
  return L.updateKv(KEY, (cur) => (cur ? undefined : Core.initial(now)));
}
module.exports = L.wrap(async (req, res) => {
  const me = await L.session(req);
  if (!me) return L.send(res, 401, { error: "auth" });
  if (me.role === "viewer") return L.send(res, 403, { error: "forbidden" });
  const now = Date.now();
  if (req.method === "GET") {
    const d = await load(now), url = new URL(req.url, "http://x"), since = Number(url.searchParams.get("v"));
    if (since && since === d.v) return L.send(res, 200, { same: true, v: d.v, now });
    return L.send(res, 200, { doc: d, now });
  }
  if (req.method !== "POST") return L.send(res, 405, { error: "method" });
  if (!L.sameOrigin(req)) return L.send(res, 403, { error: "origin" });
  const a = await L.readJson(req, 2 * 1024 * 1024);
  await load(now);
  const ctx = { u: me.u, admin: me.role === "admin", now };
  /* before the whole game is replaced, keep a copy of it on the server too */
  if (ctx.admin && (a.op === "admin.reset" || a.op === "admin.restore")) await L.db.setKv("kw:before-reset", { at: now, by: me.u, game: await L.db.getKv(KEY) });
  const doc = await L.updateKv(KEY, (cur) => {
    const c = Object.assign({}, ctx);
    const next = Core.apply(cur || Core.initial(now), a, c);
    ctx.made = c.made;
    return next === cur ? undefined : next;
  });
  L.send(res, 200, { doc, now, made: ctx.made || null });
});
