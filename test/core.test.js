"use strict";
/* node --test test/  : the game rules in core.js */
const test = require("node:test"), assert = require("node:assert/strict"), C = require("../core.js");
let clock = 1000;
const ctx = (o) => Object.assign({ u: "op", now: (clock += 5000), admin: false }, o || {});
const run = (d, a, o) => C.apply(d, a, ctx(o));
const bad = (d, a, code, o) => assert.throws(() => run(d, a, o), (e) => e.error === code);

test("starts at Initial Deliberation with 120 tokens and 80% meters", () => {
  const d = C.initial(0);
  assert.equal(d.ph, "idp"); assert.deepEqual(d.tok, { r: 120, b: 120 }); assert.deepEqual(d.meter, { r: 80, b: 80 });
});
test("phases follow the rules and tokens refill at each Deliberation", () => {
  let d = C.initial(0);
  bad(d, { op: "phase.next", to: "rp" }, "phase");
  d = run(d, { op: "phase.next", to: "dp" }); assert.equal(d.turn, 1);
  d = run(d, { op: "raise", c: "China", items: { infantry: 2 } });
  assert.equal(d.tok.r, 112);
  d = run(d, { op: "phase.next", to: "rp" });
  d = run(d, { op: "phase.next", to: "dp" }); assert.equal(d.turn, 2); assert.equal(d.tok.r, 120); assert.equal(d.raised.r, 0);
  d = run(d, { op: "phase.next", to: "rp" }); d = run(d, { op: "phase.next", to: "cp" }); d = run(d, { op: "phase.next", to: "day" });
  assert.equal(d.day, 2); assert.equal(d.ph, "dp"); assert.equal(d.turn, 3);
});
test("raising: 10 unit limit, tokens, research and militia training", () => {
  let d = run(C.initial(0), { op: "phase.next", to: "dp" });
  bad(d, { op: "raise", c: "South Korea", items: { infantry: 11 } }, "limit");
  bad(d, { op: "raise", c: "South Korea", items: { capital: 10 }, rd: 30 }, "tokens");
  d = run(d, { op: "raise", c: "South Korea", items: { militia: 5 }, rd: 30 });
  assert.equal(d.tok.b, 120 - 10 - 30); assert.equal(d.inc.b, 130); assert.equal(d.raised.b, 5);
  d = run(d, { op: "raise", c: "South Korea", cv: 3 });
  const mil = d.units.find((u) => u.c === "South Korea" && u.k === "militia"), inf = d.units.find((u) => u.c === "South Korea" && u.k === "infantry");
  assert.equal(mil.n, 2); assert.equal(inf.n, 3); assert.equal(d.raised.b, 5); assert.equal(d.tok.b, 74);
  bad(d, { op: "raise", c: "South Korea", cv: 3 }, "militia");
  d = run(d, { op: "raise", c: "South Korea", items: { infantry: 30 }, mode: "conscription" });
  assert.equal(d.raised.b, 5);
  bad(d, { op: "raise", c: "South Korea", items: { infantry: 12 }, mode: "conscription" }, "conscription");
  d = run(d, { op: "raise", c: "Japan", items: { light: 2 }, mode: "setup" });
  const j = d.units.find((u) => u.c === "Japan");
  assert.ok(C.km([j.lon, j.lat], C.COUNTRY.Japan.sea) < 40, "ships appear just off the coast");
  d = run(d, { op: "raise", c: "Japan", items: { light: 1, capital: 1 }, mode: "setup" });
  const ships = d.units.filter((u) => u.c === "Japan");
  assert.equal(ships.find((u) => u.k === "light").n, 3, "the same kind joins the stack already there");
  assert.ok(C.km([ships[0].lon, ships[0].lat], [ships[1].lon, ships[1].lat]) > 30, "different kinds do not sit on top of each other");
});
test("units move, split, merge; anti-aircraft cannot move", () => {
  let d = run(C.initial(0), { op: "raise", c: "North Korea", items: { infantry: 4, aa: 1 }, mode: "setup" });
  const inf = d.units.find((u) => u.k === "infantry"), aa = d.units.find((u) => u.k === "aa");
  d = run(d, { op: "unit.move", id: inf.id, lon: 126.5, lat: 38.3 });
  assert.match(d.log[0].x, /north/);
  bad(d, { op: "unit.move", id: aa.id, lon: 126.5, lat: 38.3 }, "immobile");
  bad(d, { op: "unit.move", id: inf.id, lon: 150, lat: 38.3 }, "place");
  d = run(d, { op: "unit.split", id: inf.id, n: 1 });
  assert.equal(d.units.filter((u) => u.k === "infantry").length, 2);
  const small = d.units.filter((u) => u.k === "infantry")[1];
  d = run(d, { op: "unit.merge", id: small.id, into: inf.id });
  assert.equal(d.units.find((u) => u.id === inf.id).n, 4);
});
test("a battle takes losses off the units and moves the meters when it closes", () => {
  let d = run(C.initial(0), { op: "raise", c: "North Korea", items: { infantry: 4 }, mode: "setup" });
  d = run(d, { op: "raise", c: "South Korea", items: { infantry: 3 }, mode: "setup" });
  const n = d.units.find((u) => u.c === "North Korea"), s = d.units.find((u) => u.c === "South Korea");
  d = run(d, { op: "unit.move", id: n.id, lon: 126.98, lat: 37.9 });
  d = run(d, { op: "battle.open", units: [n.id] });
  const b = d.battles[0];
  assert.equal(b.u.length, 2, "the South Korean stack in Seoul is pulled in");
  bad(d, { op: "battle.close", id: b.id }, "result");
  d = run(d, { op: "battle.set", id: b.id, lose: { id: s.id, x: 3 } });
  d = run(d, { op: "battle.set", id: b.id, res: "att", mr: 3, mb: -5 });
  assert.equal(d.undo.filter((x) => x.op === "battle.set").length, 1, "edits fold into one undo step");
  d = run(d, { op: "battle.close", id: b.id });
  assert.equal(d.units.some((u) => u.id === s.id), false);
  assert.equal(d.meter.r, 83); assert.equal(d.meter.b, 75);
  assert.match(d.log[0].x, /Communist side won/);
  d = run(d, { op: "undo" });
  assert.equal(d.units.find((u) => u.id === s.id).n, 3); assert.equal(d.battles[0].open, true);
});
test("only administrators override, reset or restore", () => {
  const d = C.initial(0);
  assert.throws(() => run(d, { op: "admin.set", meter: { r: 10 } }), (e) => e.status === 403);
  assert.throws(() => run(d, { op: "admin.reset" }), (e) => e.status === 403);
  const o = run(d, { op: "admin.set", meter: { r: 10 }, tok: { b: 5 } }, { admin: true });
  assert.equal(o.meter.r, 10); assert.equal(o.tok.b, 5);
  const back = run(o, { op: "admin.restore", doc: d }, { admin: true });
  assert.equal(back.meter.r, 80); assert.ok(back.v > o.v);
  bad(o, { op: "admin.restore", doc: { nope: 1 } }, "backup", { admin: true });
});
test("the viewer sees only meters and the turn", () => {
  const v = C.viewerOf(C.initial(0), 60000);
  assert.deepEqual(Object.keys(v).sort(), ["day", "hist", "left", "len", "meter", "now", "paused", "ph", "phase", "turn", "v"]);
  assert.equal(v.left, 40 * 60 - 60);
});
test("bad input is refused, never stored", () => {
  const d = C.initial(0);
  bad(d, { op: "nope" }, "op"); bad(d, { op: "__proto__" }, "op"); bad(d, { op: "raise", c: "Narnia" }, "country");
  bad(d, { op: "raise", c: "China", items: { __proto__: 1, constructor: 2 } }, "kind");
  bad(d, { op: "dir.add", c: "China", title: "No such thing any more" }, "op");
  bad(d, { op: "front.set", pts: [[1, 2]] }, "front");
});

test("undo names the change it means and will not undo someone else's newer one", () => {
  let d = run(C.initial(0), { op: "raise", c: "China", items: { infantry: 1 }, mode: "setup" }, { u: "a" });
  const mine = d.undo[0].k;
  d = run(d, { op: "meter.adjust", s: "b", d: -7 }, { u: "b" });
  bad(d, { op: "undo", k: mine }, "undo-moved");
  d = run(d, { op: "undo", k: d.undo[0].k });
  assert.equal(d.meter.b, 80);
  d = run(d, { op: "undo", k: mine });
  assert.equal(d.units.length, 0);
});
test("steppers can send a change the server adds, so fast clicks all count", () => {
  let d = run(C.initial(0), { op: "raise", c: "North Korea", items: { infantry: 4 }, mode: "setup" });
  d = run(d, { op: "raise", c: "South Korea", items: { infantry: 5 }, mode: "setup" });
  const n = d.units.find((u) => u.s === "r"), s = d.units.find((u) => u.s === "b");
  d = run(d, { op: "unit.count", id: s.id, d: 1 }); d = run(d, { op: "unit.count", id: s.id, d: 1 });
  assert.equal(d.units.find((u) => u.id === s.id).n, 7);
  d = run(d, { op: "unit.move", id: n.id, lon: s.lon, lat: s.lat + 0.1 });
  d = run(d, { op: "battle.open", units: [n.id] });
  const b = d.battles[0].id;
  for (let i = 0; i < 3; i++) d = run(d, { op: "battle.set", id: b, lose: { id: s.id, d: 1 } });
  d = run(d, { op: "battle.set", id: b, dmr: 1 }); d = run(d, { op: "battle.set", id: b, dmr: 1 }); d = run(d, { op: "battle.set", id: b, dmb: -1 });
  const bb = d.battles[0];
  assert.equal(bb.u.find((q) => q.id === s.id).x, 3); assert.equal(bb.mr, 2); assert.equal(bb.mb, -1);
  d = run(d, { op: "battle.set", id: b, lose: { id: s.id, d: 50 } });
  assert.equal(d.battles[0].u.find((q) => q.id === s.id).x, 7, "losses stop at the stack's size");
  for (let i = 0; i < 3; i++) d = run(d, { op: "raise", c: "South Korea", mode: "setup", items: { infantry: 400 } });
  d = run(d, { op: "unit.count", id: s.id, d: 1 });
  assert.equal(d.units.find((u) => u.id === s.id).n, 1208, "a big stack is not cut down to 999");
});
test("militia are trained where they stand", () => {
  let d = run(C.initial(0), { op: "raise", c: "North Korea", items: { militia: 3 }, mode: "setup" });
  const m = d.units.find((u) => u.k === "militia");
  d = run(d, { op: "unit.move", id: m.id, lon: 126.6, lat: 38.1 });
  d = run(d, { op: "raise", c: "North Korea", cv: 2, from: m.id });
  const left = d.units.find((u) => u.id === m.id), inf = d.units.find((u) => u.k === "infantry");
  assert.equal(left.k, "militia"); assert.equal(left.n, 1);
  assert.ok(C.km([inf.lon, inf.lat], [126.6, 38.1]) < 10, "the infantry stay at the front"); assert.equal(inf.n, 2);
  d = run(d, { op: "raise", c: "North Korea", cv: 1, from: m.id });
  assert.equal(d.units.find((u) => u.id === m.id).k, "infantry", "a fully trained stack becomes infantry in place");
  bad(d, { op: "raise", c: "North Korea", cv: 1, from: "u999" }, "militia");
});
test("a stack in an open battle keeps its losses when merged, and cannot be counted down to 0", () => {
  let d = run(C.initial(0), { op: "raise", c: "North Korea", items: { infantry: 4 }, mode: "setup" });
  d = run(d, { op: "raise", c: "South Korea", items: { infantry: 3 }, mode: "setup" });
  const a = d.units.find((u) => u.s === "r"), s = d.units.find((u) => u.s === "b");
  d = run(d, { op: "unit.move", id: a.id, lon: s.lon, lat: s.lat + 0.1 });
  d = run(d, { op: "unit.split", id: a.id, n: 2 });
  const other = d.units.find((u) => u.s === "r" && u.id !== a.id);
  d = run(d, { op: "battle.open", units: [a.id] });
  const b = d.battles[0].id;
  d = run(d, { op: "battle.set", id: b, lose: { id: a.id, x: 2 } });
  bad(d, { op: "unit.count", id: s.id, n: 0 }, "in-battle");
  d = run(d, { op: "unit.merge", id: a.id, into: other.id });
  const q = d.battles[0].u.find((z) => z.id === other.id);
  assert.ok(q, "the stack it joined takes its place in the battle"); assert.equal(q.x, 2);
  d = run(d, { op: "battle.set", id: b, res: "def" }); d = run(d, { op: "battle.close", id: b });
  assert.equal(d.units.find((u) => u.id === other.id).n, 2, "the losses were applied");
});
test("a backup is checked record by record, and restored ids stay unique", () => {
  let d = run(C.initial(0), { op: "raise", c: "China", items: { tank: 1 }, mode: "setup" });
  const good = JSON.parse(JSON.stringify(d));
  const broken = (f) => { const x = JSON.parse(JSON.stringify(good)); f(x); return x; };
  bad(d, { op: "admin.restore", doc: broken((x) => x.units[0].k = "cavalry") }, "backup", { admin: true });
  bad(d, { op: "admin.restore", doc: broken((x) => x.units[0].id = 'u1" onclick="x') }, "backup", { admin: true });
  bad(d, { op: "admin.restore", doc: broken((x) => x.units[0].n = -3) }, "backup", { admin: true });
  bad(d, { op: "admin.restore", doc: broken((x) => x.meter.r = "80") }, "backup", { admin: true });
  bad(d, { op: "admin.restore", doc: broken((x) => x.front = [[1, 2]]) }, "backup", { admin: true });
  const r = run(d, { op: "admin.restore", doc: broken((x) => delete x.seq) }, { admin: true });
  const before = r.units.map((u) => u.id);
  const r2 = run(r, { op: "raise", c: "China", items: { infantry: 1 }, mode: "setup" });
  const fresh = r2.units.find((u) => u.k === "infantry").id;
  assert.ok(!before.includes(fresh), "a new unit after a restore without seq gets a new id");
});
test("each kind has its own staging spot", () => {
  const spots = Object.keys(C.KIND).filter((k) => C.KIND[k].dom !== "sea").map((k) => C.stagingSpot("South Korea", k));
  for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) assert.ok(C.km(spots[i], spots[j]) > 30);
});
test("pausing, extra time and meter changes", () => {
  let d = run(C.initial(0), { op: "phase.pause" }, { now: 60000 });
  assert.equal(C.remaining(d, 600000), 40 * 60 - 60, "the clock stops while paused");
  d = run(d, { op: "phase.pause" }, { now: 120000 });
  assert.equal(C.remaining(d, 120000), 40 * 60 - 60, "and restarts where it stopped");
  d = run(d, { op: "phase.time", add: 300 }); assert.equal(d.len, 45 * 60);
  d = run(d, { op: "meter.adjust", s: "r", d: -90 }); assert.equal(d.meter.r, 0, "the meter stops at 0");
});

test("a second click cannot skip a phase", () => {
  let d = run(C.initial(0), { op: "phase.next", to: "dp" }, { now: 10000 });
  bad(d, { op: "phase.next", to: "rp" }, "too-soon", { now: 10400 });
  d = run(d, { op: "phase.next", to: "rp" }, { now: 12000 });
  bad(d, { op: "phase.next", to: "cp" }, "too-soon", { now: 12150 });
  d = run(d, { op: "undo" }, { now: 12200 });
  assert.equal(d.ph, "dp");
  d = run(d, { op: "phase.next", to: "rp" }, { now: 12300 });
  assert.equal(d.ph, "rp", "after an undo the phase can be started again at once");
});
test("what is spent during Initial Deliberation stays spent in Deliberation 1", () => {
  let d = run(C.initial(0), { op: "raise", c: "South Korea", items: { infantry: 10 }, rd: 30 });
  assert.equal(d.tok.b, 50);
  d = run(d, { op: "phase.next", to: "dp" });
  assert.equal(d.tok.b, 60, "not given back, plus the research bonus"); assert.equal(d.tok.r, 120); assert.equal(d.raised.b, 10);
  bad(d, { op: "raise", c: "South Korea", items: { infantry: 1 } }, "limit");
  d = run(d, { op: "phase.next", to: "rp" }); d = run(d, { op: "phase.next", to: "dp" });
  assert.equal(d.tok.b, 130); assert.equal(d.raised.b, 0);
});
test("a game saved with directives still loads, undoes and restores", () => {
  let d = run(C.initial(0), { op: "meter.adjust", s: "r", d: -5 });
  const old = JSON.parse(JSON.stringify(d));
  old.dirs = [{ id: "d9", title: "Old directive" }]; old.press = { r: 1, b: 0 };
  old.undo.unshift({ k: "x99", op: "dir.add", id: null, t: 1, by: "op", s: "r", x: "Directive in from China: Old", p: { dirs: { items: [], order: [] } } });
  assert.equal(C.lastUndo(old).op, "meter.adjust", "Undo passes over directive steps");
  const u = run(old, { op: "undo" });
  assert.equal(u.meter.r, 80);
  assert.deepEqual(u.dirs, old.dirs, "old directive records are left alone in the live game");
  const r = run(d, { op: "admin.restore", doc: old }, { admin: true });
  assert.equal("dirs" in r, false); assert.equal("press" in r, false); assert.equal(r.meter.r, 75);
  assert.ok(!("dirs" in C.initial(0)) && !("press" in C.initial(0)));
});
test("typed text loses invisible and text-direction characters", () => {
  const d = run(C.initial(0), { op: "meter.adjust", s: "r", d: 1, why: "\u202ecrisis\u200b at\u2066 Kaesong\ufeff" });
  assert.match(d.log[0].x, /: crisis at Kaesong$/);
});
test("a split or training split at the edge of the map stays on the map", () => {
  let d = run(C.initial(0), { op: "raise", c: "China", items: { infantry: 2, militia: 3 }, mode: "setup" });
  const inf = d.units.find((u) => u.k === "infantry"), mil = d.units.find((u) => u.k === "militia");
  d = run(d, { op: "unit.move", id: inf.id, lon: C.MAP.lon1, lat: C.MAP.lat0 });
  d = run(d, { op: "unit.move", id: mil.id, lon: C.MAP.lon1, lat: C.MAP.lat1 });
  d = run(d, { op: "unit.split", id: inf.id, n: 1 });
  d = run(d, { op: "raise", c: "China", cv: 1, from: mil.id });
  assert.ok(d.units.every((u) => u.lon >= C.MAP.lon0 && u.lon <= C.MAP.lon1 && u.lat >= C.MAP.lat0 && u.lat <= C.MAP.lat1));
  d.units.forEach((u) => run(d, { op: "unit.move", id: u.id, lon: u.lon, lat: u.lat }));
});
test("a battle lists each stack once, and a front line that is too long says so", () => {
  let d = run(C.initial(0), { op: "raise", c: "China", items: { infantry: 2 }, mode: "setup" });
  const id = d.units[0].id;
  d = run(d, { op: "battle.open", units: [id, id, id] });
  assert.equal(d.battles[0].u.length, 1);
  bad(d, { op: "front.set", pts: Array.from({ length: 61 }, () => [126, 38]) }, "front-long");
});
test("an undone step is marked so the timeline can leave it out", () => {
  let d = run(C.initial(0), { op: "meter.adjust", s: "r", d: -20 });
  d = run(d, { op: "meter.adjust", s: "b", d: -1 });
  d = run(d, { op: "undo" }); d = run(d, { op: "undo" });
  assert.deepEqual(d.log.filter((l) => !/^Undid/.test(l.x)).map((l) => !!l.un), [true, true]);
  assert.equal(d.log.filter((l) => /^Undid/.test(l.x)).every((l) => !l.un), true);
});
