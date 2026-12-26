"use strict";
const L = require("./_lib");
const Core = require("../core.js");

/* The whole game: chairs and administrators change it, compliance only reads it.
   GET ?v=<version>  -> { same: true, v, now } when nothing changed since that version, otherwise { doc, now }
   POST { op, ... }  -> { doc, now, made }: one change, checked against the rules in core.js. A refused change answers 400 { error }.
   Every change reads, changes and writes back in one step that cannot overwrite someone else's change made at the same moment. */
const KEY = "kw:game";
async function load(now) {
  const d = await L.db.getKv(KEY);
  if (d) return d;
  return L.updateKv(KEY, (cur) => (cur ? undefined : Core.initial(now)));
}
/* The games that "start over" or a restore replaced, newest first, under kw:before-reset. A game nobody has played yet is not worth a place,
   so starting over twice does not push the real one out. */
const COPIES = 5;
async function keepCopy(game, by, at) {
  if (!game || (!game.units.length && !game.turn && !game.log.length)) return;
  if (!game.units.length && !game.turn && game.log.every((l) => /^Game (started over|restored)/.test(l.x))) return;
  const copy = { at, by, game: Object.assign({}, game, { undo: [] }) };
  await L.updateKv("kw:before-reset", (cur) => [copy].concat(Array.isArray(cur) ? cur : cur && cur.game ? [cur] : []).slice(0, COPIES));
}
module.exports = L.wrap(async (req, res) => {
  const me = await L.session(req);
  if (!me) return L.send(res, 401, { error: "auth" });
  if (!L.SEES.includes(me.role)) return L.send(res, 403, { error: "forbidden" });
  const now = Date.now();
  if (req.method === "GET") {
    const d = Core.upgrade(await load(now)), url = new URL(req.url, "http://x"), since = Number(url.searchParams.get("v"));
    if (since && since === d.v) return L.send(res, 200, { same: true, v: d.v, now });
    return L.send(res, 200, { doc: d, now });
  }
  if (req.method !== "POST") return L.send(res, 405, { error: "method" });
  if (!L.RUNS.includes(me.role)) return L.send(res, 403, { error: "look-only" });
  if (!L.sameOrigin(req)) return L.send(res, 403, { error: "origin" });
  /* only a restore, which is for administrators, needs to send a whole game */
  const a = await L.readJson(req, me.role === "admin" ? 2 * 1024 * 1024 : 64 * 1024);
  await load(now);
  const ctx = { u: me.u, admin: me.role === "admin", now };
  let replaced = null;
  const doc = await L.updateKv(KEY, (cur) => {
    replaced = cur;
    const c = Object.assign({}, ctx);
    const next = Core.apply(cur || Core.initial(now), a, c);
    ctx.made = c.made;
    return next === cur ? undefined : next;
  });
  if (a.op === "admin.reset" || a.op === "admin.restore") await keepCopy(replaced, me.u, now);
  L.send(res, 200, { doc, now, made: ctx.made || null });
});
