"use strict";
const L = require("./_lib");
const Core = require("../core.js");
const G = require("./_game");
const Book = require("./_booklet");

/* A delegate's own page. What they see and what they may do is decided in core.js (delegateOf, applyFor), from the account that is signed in.
   GET ?v=<version>  -> { same: true, v, now } when nothing changed since that version, otherwise what this delegate may see
   POST { op, ... }  -> the same, after one change: a directive, a request for troops, or research. A refused change answers 400 { error }.
   Many delegates ask at once, so one server reads the game at most every 1.5 seconds. */
const KEY = G.KEY;
let kept = null;
const keep = (d, t) => { if (!kept || d.v >= kept.d.v || t - kept.t > 1500) kept = { t, d }; return d; };
module.exports = L.wrap(async (req, res) => {
  const me = await L.session(req);
  if (!me) return L.send(res, 401, { error: "auth" });
  if (me.role !== "delegate") return L.send(res, 403, { error: "forbidden" });
  const now = Date.now();
  if (req.method === "GET") {
    const d = kept && now - kept.t <= 1500 ? kept.d : keep(Core.upgrade((await L.db.getKv(KEY)) || Core.initial(now)), now), since = Number(new URL(req.url, "http://x").searchParams.get("v"));
    return L.send(res, 200, since && since === d.v ? { same: true, v: d.v, now } : Core.delegateOf(d, me.u, now, Book));
  }
  if (req.method !== "POST") return L.send(res, 405, { error: "method" });
  if (!L.sameOrigin(req)) return L.send(res, 403, { error: "origin" });
  const a = await L.readJson(req, 16 * 1024);
  const doc = await G.change((d) => Core.applyFor(d, a, { u: me.u, now }), me.u, now);
  L.send(res, 200, Core.delegateOf(keep(Core.upgrade(doc || Core.initial(now)), now), me.u, now, Book));
});
