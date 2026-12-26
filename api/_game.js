"use strict";
const L = require("./_lib");
const Core = require("../core.js");

/* Every change to the game goes through here: read, change by the rules in core.js, and write back in one step that cannot overwrite someone else's change made at
   the same moment. make(game) returns the new game, or the same one for no change. */
const KEY = "kw:game", COPIES = 5;
/* The games that "start over", a restore or new rules replaced, newest first, under kw:before-reset. A game nobody has played yet is not worth a place,
   so starting over twice does not push the real one out. */
async function keepCopy(game, by, at) {
  if (!game || (!game.units.length && !game.turn && !game.log.length)) return;
  if (!game.units.length && !game.turn && game.log.every((l) => /^Game (started over|restored)/.test(l.x))) return;
  const copy = { at, by, game: Object.assign({}, game, { undo: [] }) };
  await L.updateKv("kw:before-reset", (cur) => [copy].concat(Array.isArray(cur) ? cur : cur && cur.game ? [cur] : []).slice(0, COPIES));
}
/* by and now: who changes it, and when. replaces: this change puts another game in its place, so the one before it is kept as well */
async function change(make, by, now, replaces) {
  let was = null;
  const doc = await L.updateKv(KEY, (cur) => { was = cur; const d = cur || Core.initial(now), next = make(d); return next === d ? undefined : next; });
  /* the first change under new rules writes the game in its new form: the old form is kept as it was */
  if (was && (replaces || (doc && doc.rules !== was.rules))) await keepCopy(was, by, now);
  return doc;
}
module.exports = { KEY, change };
