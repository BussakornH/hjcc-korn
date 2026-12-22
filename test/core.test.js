"use strict";
/* node --test test/  : the game rules in core.js */
const test = require("node:test"), assert = require("node:assert/strict"), C = require("../core.js");
const ctx = (o) => Object.assign({ u: "op", now: 1000, admin: false }, o || {});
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
  assert.ok(C.km([j.lon, j.lat], C.COUNTRY.Japan.sea) < 20, "ships appear just off the coast");
  d = run(d, { op: "raise", c: "Japan", items: { light: 1, capital: 1 }, mode: "setup" });
  const ships = d.units.filter((u) => u.c === "Japan");
  assert.equal(ships.find((u) => u.k === "light").n, 3, "the same kind joins the stack already there");
  assert.ok(C.km([ships[0].lon, ships[0].lat], [ships[1].lon, ships[1].lat]) > 5, "different kinds do not sit on top of each other");
});
test("directive checks follow the rules", () => {
  const d = run(C.initial(0), { op: "phase.next", to: "dp" });
  const esp = C.checks(d, { s: "r", type: "personal", cat: "espionage" });
  assert.equal(C.bestVerdict(esp), "no");
  assert.equal(C.bestVerdict(C.checks(d, { s: "r", type: "cabinet", cat: "espionage" })), "ok");
  assert.equal(C.bestVerdict(C.checks(d, { s: "r", type: "cabinet", cat: "conscription", n: 30, all: false })), "no");
  assert.equal(C.bestVerdict(C.checks(d, { s: "r", type: "cabinet", cat: "conscription", n: 30, all: true })), "ok");
  assert.equal(C.bestVerdict(C.checks(d, { s: "r", type: "cabinet", cat: "conscription", n: 41, all: true })), "no");
});
test("press releases count, decisions move the meter, and undo puts it all back", () => {
  let d = run(C.initial(0), { op: "phase.next", to: "dp" });
  d = run(d, { op: "dir.add", c: "United States", type: "cabinet", cat: "press", title: "Inchon will hold" });
  const id = d.dirs[0].id;
  d = run(d, { op: "dir.decide", id, v: "ok", meter: { b: 3, r: -2 } });
  assert.equal(d.press.b, 1); assert.equal(d.meter.b, 83); assert.equal(d.meter.r, 78); assert.equal(d.dirs[0].st, "ok");
  bad(d, { op: "dir.decide", id, v: "no" }, "decided");
  d = run(d, { op: "undo" });
  assert.equal(d.press.b, 0); assert.equal(d.meter.b, 80); assert.equal(d.dirs[0].st, "wait"); assert.match(d.log[0].x, /^Undid/);
  d = run(d, { op: "undo" }); assert.equal(d.dirs.length, 0);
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
  bad(d, { op: "dir.add", c: "China", title: "   " }, "title");
  bad(d, { op: "front.set", pts: [[1, 2]] }, "front");
});
