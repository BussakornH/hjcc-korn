"use strict";
const L = require("./_lib");
const Core = require("../core.js");

/* GET, open to everyone, no account needed -> what core.js viewerOf lets out: the meters, the ground and the losses, never a unit.
   A whole room may have this open, so Vercel's network answers for 2 seconds from its own copy, and one server reads the game at most every 1.5 seconds. */
let kept = null;
module.exports = L.wrap(async (req, res) => {
  if (req.method !== "GET") return L.send(res, 405, { error: "method" });
  const now = Date.now();
  if (!kept || now - kept.t > 1500) kept = { t: now, d: Core.upgrade((await L.db.getKv("kw:game")) || Core.initial(now)) };
  L.send(res, 200, Core.viewerOf(kept.d, now), { "Vercel-CDN-Cache-Control": "max-age=2" });
});
