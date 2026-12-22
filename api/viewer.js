"use strict";
const L = require("./_lib");
const Core = require("../core.js");

/* GET -> the political meters and the turn. Nothing else, so this is all a Viewer account can ever read. Any signed-in account may ask. */
module.exports = L.wrap(async (req, res) => {
  const me = await L.session(req);
  if (!me) return L.send(res, 401, { error: "auth" });
  if (req.method !== "GET") return L.send(res, 405, { error: "method" });
  const now = Date.now(), d = (await L.db.getKv("kw:game")) || Core.initial(now);
  L.send(res, 200, Core.viewerOf(Core.upgrade(d), now));
});
