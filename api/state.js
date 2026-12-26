"use strict";
const L = require("./_lib");
const Core = require("../core.js");
const G = require("./_game");
const Book = require("./_booklet");

/* The whole game: chairs and administrators change it, compliance only reads it.
   GET ?v=<version>  -> { same: true, v, now } when nothing changed since that version, otherwise { doc, now }.
                       Without v, the first time, also { book }: the special forces of both booklets
   POST { op, ... }  -> { doc, now, made }: one change, checked against the rules in core.js. A refused change answers 400 { error }.
   How a change is written: _game.js */
const KEY = G.KEY;
async function load(now) {
  const d = await L.db.getKv(KEY);
  if (d) return d;
  return L.updateKv(KEY, (cur) => (cur ? undefined : Core.initial(now)));
}
module.exports = L.wrap(async (req, res) => {
  const me = await L.session(req);
  if (!me) return L.send(res, 401, { error: "auth" });
  if (!L.SEES.includes(me.role)) return L.send(res, 403, { error: "forbidden" });
  const now = Date.now();
  if (req.method === "GET") {
    const d = Core.upgrade(await load(now)), url = new URL(req.url, "http://x"), since = Number(url.searchParams.get("v"));
    if (since && since === d.v) return L.send(res, 200, { same: true, v: d.v, now });
    return L.send(res, 200, since ? { doc: d, now } : { doc: d, now, book: Book });
  }
  if (req.method !== "POST") return L.send(res, 405, { error: "method" });
  if (!L.RUNS.includes(me.role)) return L.send(res, 403, { error: "look-only" });
  if (!L.sameOrigin(req)) return L.send(res, 403, { error: "origin" });
  /* only a restore, which is for administrators, needs to send a whole game */
  const a = await L.readJson(req, me.role === "admin" ? 2 * 1024 * 1024 : 64 * 1024);
  await load(now);
  const ctx = { u: me.u, admin: me.role === "admin", now, book: Book };
  const doc = await G.change((d) => {
    const c = Object.assign({}, ctx), next = Core.apply(d, a, c);
    ctx.made = c.made;
    return next;
  }, me.u, now, a.op === "admin.reset" || a.op === "admin.restore");
  L.send(res, 200, { doc, now, made: ctx.made || null });
});
