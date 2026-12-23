"use strict";
/* node --test test/  : the game rules in core.js */
const test = require("node:test"), assert = require("node:assert/strict"), C = require("../core.js");
let clock = 1000;
const ctx = (o) => Object.assign({ u: "op", now: (clock += 5000), admin: false }, o || {});
const run = (d, a, o) => C.apply(d, a, ctx(o));
/* add units: s side, k type; mode defaults to set-up so tokens stay out of the way */
const add = (d, s, k, count, more) => run(d, Object.assign({ op: "raise", s, k, count, mode: "setup" }, more || {}));
/* a new game whose clock a chair has started */
const started = () => run(C.initial(0), { op: "phase.next", to: "idp" });
const bad = (d, a, code, o) => assert.throws(() => run(d, a, o), (e) => e.error === code);

test("starts at Initial Deliberation with 120 tokens and 80% meters", () => {
  const d = C.initial(0);
  assert.equal(d.ph, "idp"); assert.deepEqual(d.tok, { r: 120, b: 120 }); assert.deepEqual(d.meter, { r: 80, b: 80 });
});
test("phases follow the rules and tokens refill at each Deliberation", () => {
  let d = started();
  bad(d, { op: "phase.next", to: "rp" }, "phase");
  d = run(d, { op: "phase.next", to: "dp" }); assert.equal(d.turn, 1);
  d = run(d, { op: "raise", s: "r", k: "infantry", count: 2 });
  assert.equal(d.tok.r, 112);
  d = run(d, { op: "phase.next", to: "rp" });
  d = run(d, { op: "phase.next", to: "dp" }); assert.equal(d.turn, 2); assert.equal(d.tok.r, 120); assert.equal(d.raised.r, 0);
  d = run(d, { op: "phase.next", to: "rp" }); d = run(d, { op: "phase.next", to: "cp" }); d = run(d, { op: "phase.next", to: "day" });
  assert.equal(d.day, 2); assert.equal(d.ph, "dp"); assert.equal(d.turn, 3);
});
test("each unit is added by name and type, under one of two sides", () => {
  assert.deepEqual([C.SIDES.r.name, C.SIDES.b.long], ["Communist Pact", "United Nations Joint Task Force"]);
  let d = run(C.initial(0), { op: "raise", s: "r", k: "infantry", name: "1st Guards" });
  assert.deepEqual([d.units[0].name, d.units[0].k, d.units[0].s], ["1st Guards", "infantry", "r"]);
  assert.match(d.log[0].x, /^Communist Pact added 1st Guards \(infantry\) for 4 tokens$/);
  assert.equal("lon" in d.units[0], false, "a new unit waits to be put on the map");
  d = run(d, { op: "raise", s: "r", k: "infantry", name: "1st Guards" });
  assert.equal(d.units[1].name, "1st Guards 2", "a name already taken is numbered");
  d = run(d, { op: "raise", s: "b", k: "tank", count: 3 });
  assert.deepEqual(d.units.slice(2).map((u) => u.name), ["Tanks 1", "Tanks 2", "Tanks 3"]);
  assert.equal(d.tok.b, 120 - 18);
  d = run(d, { op: "unit.rename", id: d.units[0].id, name: "  Guards Rifle  " });
  assert.equal(d.units[0].name, "Guards Rifle");
  bad(d, { op: "unit.rename", id: d.units[0].id, name: "\u200b " }, "name");
  d = run(d, { op: "unit.remove", id: d.units[0].id });
  assert.equal(d.units.length, 4);
  bad(d, { op: "raise", s: "x", k: "infantry" }, "side");
});
test("raising: 10 unit limit, tokens, research, conscription and militia training", () => {
  let d = run(started(), { op: "phase.next", to: "dp" });
  bad(d, { op: "raise", s: "b", k: "infantry", count: 11 }, "limit");
  d = run(d, { op: "research", s: "b", n: 30 });
  assert.equal(d.tok.b, 90); assert.equal(d.inc.b, 130);
  bad(d, { op: "raise", s: "b", k: "capital", count: 10 }, "tokens");
  d = run(d, { op: "raise", s: "b", k: "militia", count: 5 });
  assert.equal(d.tok.b, 80); assert.equal(d.raised.b, 5);
  d = run(d, { op: "unit.train", id: d.units[0].id });
  assert.equal(d.units[0].k, "infantry"); assert.equal(d.tok.b, 78); assert.equal(d.raised.b, 5);
  bad(d, { op: "unit.train", id: d.units[0].id }, "militia");
  d = run(d, { op: "raise", s: "b", mode: "conscription", items: [{ k: "militia", count: 15 }, { k: "infantry", count: 10, name: "Volunteers" }] });
  assert.equal(d.units.length, 30); assert.equal(d.raised.b, 5); assert.equal(d.tok.b, 78);
  bad(d, { op: "raise", s: "b", k: "infantry", count: 12, mode: "conscription" }, "conscription");
  bad(d, { op: "raise", s: "b", mode: "conscription", items: [{ k: "infantry", count: 30 }, { k: "militia", count: 11 }] }, "conscription");
  bad(d, { op: "raise", s: "b", mode: "conscription", items: [] }, "empty");
});
test("units move one or several at a time; anti-aircraft only for an administrator", () => {
  let d = add(add(C.initial(0), "r", "infantry", 3), "r", "aa", 1);
  const inf = d.units.filter((u) => u.k === "infantry").map((u) => u.id), aa = d.units.find((u) => u.k === "aa").id;
  d = run(d, { op: "unit.move", id: inf[0], lon: 126.5, lat: 38.3 });
  assert.match(d.log[0].x, /^Infantry 1 placed .*north/);
  d = run(d, { op: "undo" }); assert.equal("lon" in d.units[0], false, "undo takes it off the map again");
  d = run(d, { op: "unit.move", id: inf[0], lon: 126.5, lat: 38.3 });
  d = run(d, { op: "unit.move", id: inf[0], lon: 126.4, lat: 38.3 });
  assert.match(d.log[0].x, /^Infantry 1 moved /);
  d = run(d, { op: "unit.move", id: aa, lon: 125.7, lat: 39 });   /* anti-aircraft can be put down by anyone */
  d = run(d, { op: "unit.move", ids: inf, lon: 126.6, lat: 38.2 });
  assert.match(d.log[0].x, /^3 Communist Pact units moved/);
  const at = (h) => inf.map((id) => { const u = h.units.find((x) => x.id === id); return [u.lon, u.lat]; });
  assert.deepEqual(at(d)[0], [126.6, 38.2], "the first goes where it was put");
  assert.equal(new Set(at(d).map(String)).size, 3, "and no two on the same spot");
  assert.ok(at(d).every((p) => C.km(p, [126.6, 38.2]) < 25));
  const was = at(d); d = run(d, { op: "unit.move", ids: inf, lon: 126.9, lat: 38.5 });
  at(d).forEach((p, i) => { assert.ok(Math.abs(p[0] - was[i][0] - 0.3) < 0.002 && Math.abs(p[1] - was[i][1] - 0.3) < 0.002, "a group keeps its shape"); });
  bad(d, { op: "unit.move", id: aa, lon: 126.5, lat: 38.3 }, "immobile");
  bad(d, { op: "unit.move", id: aa, lon: 126.5, lat: 38.3, force: true }, "immobile");
  run(d, { op: "unit.move", id: aa, lon: 126.5, lat: 38.3 }, { admin: true });
  bad(d, { op: "unit.move", id: inf[0], lon: 150, lat: 38.3 }, "place");
});
test("new units put down together line up on the same ground, never across the front or in the sea", () => {
  let d = add(C.initial(0), "r", "infantry", 8); const ids = d.units.map((u) => u.id), was = d.ground;
  d = run(d, { op: "unit.move", ids, lon: 126.8, lat: 38.03 });
  assert.equal(d.ground, was, "lining up takes no ground"); assert.ok(d.units.every((u) => u.lat >= 38));
  assert.equal(new Set(d.units.map((u) => u.lon + "," + u.lat)).size, 8);
  let s = add(C.initial(0), "b", "light", 4); s = run(s, { op: "unit.move", ids: s.units.map((u) => u.id), lon: 129.5, lat: 37.5 });
  assert.ok(s.units.every((u) => { const i = C.cellAt(u.lon, u.lat); return i < 0 || C.LAND.cells[i] === "s"; }), "ships stay at sea");
  let far = add(C.initial(0), "r", "infantry", 2); far = run(far, { op: "unit.move", ids: far.units.map((u) => u.id), lon: 118, lat: 44 }); assert.ok(C.valid(far));
});
test("a battle takes lost units off the map when it closes, and leaves the meters to the chairs", () => {
  let d = run(C.initial(0), { op: "raise", s: "r", k: "infantry", count: 2, mode: "setup" });
  d = add(d, "b", "infantry", 1, { name: "Capital Division" });
  const [n, spare, s] = d.units.map((u) => u.id);
  bad(d, { op: "battle.open", units: [n] }, "unplaced");
  d = run(d, { op: "unit.move", id: s, lon: 126.98, lat: 37.57 });
  d = run(d, { op: "unit.move", id: n, lon: 126.98, lat: 37.9 });
  d = run(d, { op: "battle.open", units: [n] });
  const b = d.battles[0];
  assert.equal(b.u.length, 2, "the UN unit in Seoul is pulled in");
  bad(d, { op: "unit.remove", id: s }, "in-battle");
  bad(d, { op: "battle.set", id: b.id, add: spare }, "unplaced");
  d = run(d, { op: "battle.set", id: b.id, lose: { id: s, x: 1 } });
  bad(d, { op: "battle.set", id: b.id, lose: { id: s, x: 2 } }, "number");
  d = run(d, { op: "battle.set", id: b.id, o: { far: 1 } });
  assert.equal(d.undo.filter((x) => x.op === "battle.set").length, 1, "edits fold into one undo step");
  d = run(d, { op: "battle.close", id: b.id });
  assert.equal(d.units.some((u) => u.id === s), false); assert.equal(d.units.length, 2);
  assert.deepEqual(d.meter, { r: 80, b: 80 });
  assert.match(d.log[0].x, /^Battle 1 closed\. Lost 0 .* and 1 .*Capital Division\)$/);
  assert.equal(d.battles[0].u.find((q) => q.id === s).name, "Capital Division", "the record keeps the name");
  d = run(d, { op: "undo" });
  assert.equal(d.units.find((u) => u.id === s).name, "Capital Division"); assert.equal(d.battles[0].open, true);
});
test("battles go by number, in the order they were opened, and carry no place", () => {
  let d = add(add(C.initial(0), "r", "infantry", 2), "b", "infantry", 2); const [r1, r2, b1, b2] = d.units.map((u) => u.id);
  for (const [id, lon, lat] of [[r1, 126.98, 38.1], [b1, 126.98, 37.57], [r2, 128.6, 38.2], [b2, 128.9, 37.75]]) d = run(d, { op: "unit.move", id, lon, lat });
  d = run(d, { op: "battle.open", units: [r1, b1] }); assert.equal(d.log[0].x, "Battle 1 opened");
  d = run(d, { op: "battle.open", units: [r2, b2] }); assert.equal(d.log[0].x, "Battle 2 opened");
  const [two, one] = d.battles; assert.deepEqual([C.battleNo(d, one), C.battleNo(d, two)], [1, 2]); assert.equal("place" in one, false); assert.ok(C.valid(d));
  d = run(d, { op: "battle.round", id: one.id, n: 1 }); assert.match(d.log[0].x, /^Battle 1, round 1: /);
  d = run(d, { op: "battle.close", id: one.id }); assert.match(d.log[0].x, /^Battle 1 closed after 1 round\./);
  assert.equal(C.battleNo(d, d.battles[0]), 2, "closing one does not renumber the other");
  const old = JSON.parse(JSON.stringify(d)); Object.assign(old.battles[0], { place: "Seoul", note: "Seoul has fallen" }); assert.ok(C.valid(old), "battles saved with a place or an announcement still load");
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
  assert.deepEqual(Object.keys(v).sort(), ["day", "hist", "left", "len", "meter", "now", "paused", "ph", "phase", "turn", "v", "waiting"]);
  assert.equal(v.left, 40 * 60, "not running until started"); assert.equal(v.waiting, true);
});
test("bad input is refused, never stored", () => {
  const d = C.initial(0);
  bad(d, { op: "nope" }, "op"); bad(d, { op: "__proto__" }, "op"); bad(d, { op: "raise", s: "r", k: "constructor" }, "kind");
  bad(d, { op: "raise", s: "r", items: [null] }, "kind");
  bad(d, { op: "unit.split", id: "u1" }, "op");
  bad(d, { op: "dir.add", c: "China", title: "No such thing any more" }, "op");
  bad(d, { op: "front.set", pts: [[126, 38], [127, 38]] }, "op");
  bad(d, { op: "ground.paint", s: "r", r: 15, pts: [] }, "stroke"); bad(d, { op: "ground.paint", s: "r", r: 900, pts: [[126, 38]] }, "number"); bad(d, { op: "ground.paint", s: "r", r: 15, pts: [[1, 2]] }, "place");
});

test("undo names the change it means and will not undo someone else's newer one", () => {
  let d = run(C.initial(0), { op: "raise", s: "r", k: "infantry", mode: "setup" }, { u: "a" });
  const mine = d.undo[0].k;
  d = run(d, { op: "meter.adjust", s: "b", d: -7 }, { u: "b" });
  bad(d, { op: "undo", k: mine }, "undo-moved");
  d = run(d, { op: "undo", k: d.undo[0].k });
  assert.equal(d.meter.b, 80);
  d = run(d, { op: "undo", k: mine });
  assert.equal(d.units.length, 0);
});
test("both meters can move in one step, and undo takes both back", () => {
  let d = run(C.initial(0), { op: "meter.adjust", r: 5, b: -10, why: "Press release" });
  assert.deepEqual(d.meter, { r: 85, b: 70 });
  assert.equal(d.log[0].x, "Political meters: Communist Pact up 5 to 85%, UN Joint Task Force down 10 to 70%: Press release");
  assert.deepEqual(C.viewerOf(d, 0).meter, { r: 85, b: 70 }, "the viewer screen shows the same");
  assert.deepEqual(run(d, { op: "undo" }).meter, { r: 80, b: 80 });
  d = run(d, { op: "meter.adjust", r: 40 }); assert.equal(d.log[0].x, "Communist Pact political meter up 15 to 100%", "the log says what really changed");
  assert.equal(run(d, { op: "meter.adjust", r: 5, b: 0 }).v, d.v, "nothing moved, so nothing is saved");
  bad(d, { op: "meter.adjust", r: 101 }, "number"); bad(d, { op: "meter.adjust", b: "x" }, "number");
});
test("an open battle from before, with a result, a multiplier and set morale, fights and closes by today's rules", () => {
  let d = add(add(C.initial(0), "r", "infantry", 1), "b", "infantry", 1);
  d = run(d, { op: "unit.move", id: d.units[0].id, lon: 127, lat: 38.1 }); d = run(d, { op: "unit.move", id: d.units[1].id, lon: 127, lat: 37.9 });
  d = run(d, { op: "battle.open", units: d.units.map((u) => u.id) });
  Object.assign(d.battles[0], { res: "att", mr: 3, mb: -3, o: { am: 10, dm: 100, mult: 2 } }); assert.ok(C.valid(d));
  const f = C.fight(d, d.battles[0]); assert.deepEqual([f.main.morale, f.back.morale, f.main.dmg], [80, 80, 40]);
  d = run(d, { op: "battle.close", id: d.battles[0].id }); assert.deepEqual(d.meter, { r: 80, b: 80 }); assert.ok(C.valid(d));
});
test("a game saved with country stacks becomes named units, battle losses included", () => {
  const old = C.initial(0);
  old.units = [{ id: "u1", s: "r", c: "China", k: "infantry", n: 3, lon: 126.5, lat: 38 }, { id: "u2", s: "b", c: "Japan", k: "light", n: 1, lon: 128, lat: 35 }];
  old.battles = [{ id: "b3", at: 1, turn: 0, place: "Seoul", att: "r", u: [{ id: "u1", x: 2 }, { id: "u2", x: 0 }], res: "att", mr: 0, mb: 0, note: "", open: true }];
  old.seq = 4; old.undo = [{ k: "x9", op: "raise", t: 1, s: "r", x: "old", p: {} }];
  const d = C.upgrade(old);
  assert.deepEqual(d.units.map((u) => u.name), ["China infantry 1", "China infantry 2", "China infantry 3", "Japan light ships 1"]);
  assert.equal(new Set(d.units.map((u) => u.id)).size, 4);
  assert.deepEqual(d.battles[0].u.map((q) => q.x), [1, 1, 0, 0]);
  assert.equal(d.undo.length, 0); assert.ok(C.valid(d));
  assert.equal(C.upgrade(d), d, "a game already changed over is left alone");
  const done = run(old, { op: "battle.close", id: "b3" });
  assert.equal(done.units.length, 2);
  const back = run(C.initial(0), { op: "admin.restore", doc: old }, { admin: true });
  assert.equal(back.units.length, 4);
});
test("a backup is checked record by record, and restored ids stay unique", () => {
  let d = add(C.initial(0), "r", "tank", 1);
  const good = JSON.parse(JSON.stringify(d));
  const broken = (f) => { const x = JSON.parse(JSON.stringify(good)); f(x); return x; };
  bad(d, { op: "admin.restore", doc: broken((x) => x.units[0].k = "cavalry") }, "backup", { admin: true });
  bad(d, { op: "admin.restore", doc: broken((x) => x.units[0].id = 'u1" onclick="x') }, "backup", { admin: true });
  bad(d, { op: "admin.restore", doc: broken((x) => x.units[0].name = "") }, "backup", { admin: true });
  bad(d, { op: "admin.restore", doc: broken((x) => x.units[0].name = { a: 1 }) }, "backup", { admin: true });
  bad(d, { op: "admin.restore", doc: broken((x) => x.meter.r = "80") }, "backup", { admin: true });
  bad(d, { op: "admin.restore", doc: broken((x) => x.ground = "5r5b") }, "backup", { admin: true });
  const r = run(d, { op: "admin.restore", doc: broken((x) => delete x.seq) }, { admin: true });
  const before = r.units.map((u) => u.id);
  const r2 = add(r, "r", "infantry", 1);
  const fresh = r2.units.find((u) => u.k === "infantry").id;
  assert.ok(!before.includes(fresh), "a new unit after a restore without seq gets a new id");
});
test("pausing, extra time and meter changes", () => {
  let d = run(run(C.initial(0), { op: "phase.next", to: "idp" }, { now: 0 }), { op: "phase.pause" }, { now: 60000 });
  assert.equal(C.remaining(d, 600000), 40 * 60 - 60, "the clock stops while paused");
  d = run(d, { op: "phase.pause" }, { now: 120000 });
  assert.equal(C.remaining(d, 120000), 40 * 60 - 60, "and restarts where it stopped");
  d = run(d, { op: "phase.time", add: 300 }); assert.equal(d.len, 45 * 60);
  d = run(d, { op: "meter.adjust", s: "r", d: -90 }); assert.equal(d.meter.r, 0, "the meter stops at 0");
});

test("a second click cannot skip a phase", () => {
  let d = run(run(C.initial(0), { op: "phase.next", to: "idp" }, { now: 0 }), { op: "phase.next", to: "dp" }, { now: 10000 });
  bad(d, { op: "phase.next", to: "rp" }, "too-soon", { now: 10400 });
  d = run(d, { op: "phase.next", to: "rp" }, { now: 12000 });
  bad(d, { op: "phase.next", to: "cp" }, "too-soon", { now: 12150 });
  d = run(d, { op: "undo" }, { now: 12200 });
  assert.equal(d.ph, "dp");
  d = run(d, { op: "phase.next", to: "rp" }, { now: 12300 });
  assert.equal(d.ph, "rp", "after an undo the phase can be started again at once");
});
test("what is spent during Initial Deliberation stays spent in Deliberation 1", () => {
  let d = run(started(), { op: "raise", s: "b", k: "infantry", count: 10 });
  d = run(d, { op: "research", s: "b", n: 30 });
  assert.equal(d.tok.b, 50);
  d = run(d, { op: "phase.next", to: "dp" });
  assert.equal(d.tok.b, 60, "not given back, plus the research bonus"); assert.equal(d.tok.r, 120); assert.equal(d.raised.b, 10);
  bad(d, { op: "raise", s: "b", k: "infantry" }, "limit");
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
test("a battle lists each unit once", () => {
  let d = add(C.initial(0), "r", "infantry", 1);
  const id = d.units[0].id;
  d = run(d, { op: "unit.move", id, lon: 127, lat: 38 });
  d = run(d, { op: "battle.open", units: [id, id, id] });
  assert.equal(d.battles[0].u.length, 1);
});
test("an undone step is marked so the meter history can leave it out", () => {
  let d = run(C.initial(0), { op: "meter.adjust", s: "r", d: -20 });
  d = run(d, { op: "meter.adjust", s: "b", d: -1 });
  d = run(d, { op: "undo" }); d = run(d, { op: "undo" });
  assert.deepEqual(d.log.filter((l) => !/^Undid/.test(l.x)).map((l) => !!l.un), [true, true]);
  assert.equal(d.log.filter((l) => /^Undid/.test(l.x)).every((l) => !l.un), true);
});
test("no clock runs until a chair presses Start", () => {
  let d = C.initial(0);
  assert.equal(C.remaining(d, 90 * 60000), 40 * 60, "an hour and a half later it still reads 40:00");
  assert.deepEqual(C.nextSteps(d).map((n) => n.label), ["Start Initial Deliberation"]);
  bad(d, { op: "phase.next", to: "dp" }, "phase"); bad(d, { op: "phase.pause" }, "waiting");
  d = run(d, { op: "phase.next", to: "idp" }, { now: 600000 });
  assert.equal(C.remaining(d, 660000), 40 * 60 - 60);
  bad(d, { op: "phase.next", to: "dp" }, "too-soon", { now: 600300 });
  d = run(d, { op: "undo" }, { now: 601000 });
  assert.equal(d.waiting, true); assert.equal(C.remaining(d, 9e6), 40 * 60);
});
test("a game left running from before the clock waited goes back to not started", () => {
  const old = C.initial(0); delete old.waiting;
  assert.equal(C.upgrade(old).waiting, true);
  const played = JSON.parse(JSON.stringify(old)); played.ph = "dp"; played.turn = 1; played.hist.push({ ph: "dp", turn: 1, day: 1, at: 5 });
  assert.equal(C.upgrade(played), played, "a game under way is left alone");
});

/* ---------- cities and supply ---------- */
/* put units on the map: [side, type, longitude, latitude, name, ...the places it marched through to get there] */
const field = (d, list) => list.reduce((g, [s, k, lon, lat, name, ...way]) => {
  g = add(g, s, k, 1, { name }); const id = g.units[g.units.length - 1].id;
  return [...way, [lon, lat]].reduce((h, [x, y]) => run(h, { op: "unit.move", id, lon: x, lat: y }), g);
}, d);
const go = (d, name, lon, lat, o) => run(d, { op: "unit.move", id: named(d, name).id, lon, lat }, o);
const deliberating = () => run(started(), { op: "phase.next", to: "dp" });
const react = (d) => run(d, { op: "phase.next", to: "rp" });
const nextReaction = (d) => react(run(d, { op: "phase.next", to: "dp" }));
const named = (d, name) => d.units.find((u) => u.name === name);
const ask = (d, t) => d.check.find((i) => i.t === t);
const cutNames = (d) => [...C.cutOff(d)].map((id) => d.units.find((u) => u.id === id).name).sort();
/* who holds the ground at a place: r or b */
const holds = (d, lon, lat) => ({ 1: "r", 2: "b" })[C.unpack(d.ground)[C.cellAt(lon, lat)]];
const SEOUL = [126.98, 37.57], DAEJEON = [127.38, 36.35];
const GUARDS = ["r", "infantry", 126.98, 37.65, "1st Guards", [126.9, 38.2]];
/* a UN unit in Daejeon with the enemy 25 km off on all four sides: their ground closes around it */
const RING = [["b", "infantry", ...DAEJEON, "Garrison"], ["r", "infantry", 127.38, 36.575, "North"], ["r", "infantry", 127.666, 36.35, "East"], ["r", "infantry", 127.38, 36.125, "South"], ["r", "infantry", 127.094, 36.35, "West"]];
/* the same, with a way back north for the units around it */
const besieged = (d, extra) => run(field(d, RING.concat(extra || [])), { op: "ground.paint", s: "r", r: 12, pts: Array.from({ length: 16 }, (_, i) => [127.38, 38.1 - i * 0.1]) });
/* two Pact divisions that marched down to Daejeon and Daegu, and a UN landing at Incheon that took Seoul */
const SOUTH = [["r", "infantry", 127.4, 36.3, "4th", [127, 38.2], [127, 37.4]], ["r", "infantry", 128.4, 35.9, "6th", [127.6, 38.2], [127.8, 37.1]]];
const LANDING = [["b", "landing", 126.45, 37.4, "Craft"], ["b", "infantry", ...SEOUL, "Marines", [126.63, 37.47]]];

/* ---------- ground ---------- */
test("ground starts at the 38th parallel, and standing on your own side takes nothing", () => {
  const d = field(C.initial(0), [["r", "infantry", 127, 38.04, "Guards"], ["b", "infantry", 127.6, 37.96, "7th"]]);
  assert.equal(d.ground, C.initial(0).ground);
  assert.deepEqual([holds(d, 127, 38.1), holds(d, 127, 37.9), holds(d, 126.98, 37.57), holds(d, 125.36, 37.93)], ["r", "b", "b", "b"], "Ongjin is the UN's, though no city is there");
});
test("a unit that enters enemy ground takes the ground around it, and a strip along its way", () => {
  let d = field(C.initial(0), [["r", "tank", 127.7, 37.3, "105th", [127.7, 38.2]]]);
  assert.deepEqual([[127.7, 37.3], [127.7, 37.45], [127.7, 37.7], [127.7, 37.9]].map((p) => holds(d, ...p)), ["r", "r", "r", "r"]);
  assert.deepEqual([[127.7, 36.95], [128.2, 37.3], [128, 37.7]].map((p) => holds(d, ...p)), ["b", "b", "b"], "and no more than that");
  assert.equal(d.undo.length, 3);
  d = run(d, { op: "undo" }); assert.equal(holds(d, 127.7, 37.3), "b", "undo gives the ground back");
  d = field(C.initial(0), [["r", "infantry", 128.4, 36.6, "Raiders"]]);
  assert.deepEqual([holds(d, 128.4, 36.6), holds(d, 128.4, 37.3)], ["r", "b"], "dropped behind the lines it holds only its own patch");
  d = field(C.initial(0), [["b", "infantry", 126.7, 39.3, "Airborne", [126.7, 37.2]]]);
  assert.equal(holds(d, 126.7, 38.4), "r", "more than 200 km is transport, not a march");
});
test("ships and planes take no ground, and an empty patch goes back once its unit is gone", () => {
  let d = field(C.initial(0), [["r", "fighter", 127.7, 37.3, "MiGs"], ["r", "light", 126.6, 37.4, "Boats"]]);
  assert.equal(d.ground, C.initial(0).ground);
  d = field(C.initial(0), [["r", "infantry", 128.4, 36.6, "Raiders"]]);
  d = run(d, { op: "unit.remove", id: named(d, "Raiders").id });
  assert.equal(d.ground, C.initial(0).ground);
});
test("a destroyed unit contests nothing, takes no city and cannot move, though it is on the map until its battle closes", () => {
  let d = field(C.initial(0), [["r", "infantry", ...SEOUL, "Guards", [126.9, 38.2]], ["b", "special", 127.05, 37.65, "Rangers"]]);
  const hot = (h) => C.disputed(h).some((v) => v), r = named(d, "Rangers").id, g = named(d, "Guards").id; assert.equal(hot(d), true); assert.equal(C.contested(d, "Seoul"), null, "defended");
  d = run(d, { op: "battle.open", units: [g, r] }); const id = d.battles[0].id; let x = run(d, { op: "battle.set", id, lose: { id: r, x: 1 } });
  assert.equal(C.contested(x, "Seoul"), "r"); bad(x, { op: "unit.move", id: r, lon: 127.2, lat: 37.7 }, "dead");
  const by = C.cellAt(127.14, 37.68); assert.deepEqual([C.disputed(d)[by], C.disputed(x)[by]], [1, 0], "away from the city nothing is disputed any more");
  x = run(x, { op: "battle.set", id, lose: { id: r, x: 0 } }); assert.equal(C.contested(x, "Seoul"), null, "spared, it defends again");
});
test("ground nearer to an enemy unit stays with the enemy and is disputed; cities keep their own until captured", () => {
  let d = field(C.initial(0), [["b", "infantry", 127.7, 37.5, "7th"], ["r", "infantry", 127.7, 37.7, "Guards", [127.7, 38.1]]]);
  assert.deepEqual([holds(d, 127.7, 37.52), holds(d, 127.7, 37.68)], ["b", "r"]);
  const q = C.disputed(d); assert.deepEqual([q[C.cellAt(127.7, 37.6)], q[C.cellAt(127.7, 37.2)], q[C.cellAt(127.7, 38.1)]], [1, 0, 0]);
  d = field(C.initial(0), [GUARDS]);
  assert.deepEqual([holds(d, ...SEOUL), holds(d, 126.98, 37.75)], ["b", "r"]);
  assert.equal(C.disputed(d)[C.cellAt(...SEOUL)], 1, "a contested city shows as disputed");
  d = run(d, { op: "city.set", city: "Seoul", s: "r" }); assert.equal(holds(d, ...SEOUL), "r");
});
test("provinces count what each side holds", () => {
  const p = C.provinces(C.initial(0));
  assert.deepEqual([p.a, p.p.s, p.q.s], [{ r: 100, b: 0, s: "r" }, "b", "b"]); assert.equal(Object.keys(p).length, 15);
  assert.equal(p.g.s, "", "the 38th parallel runs through Gangwon"); assert.ok(p.g.r > 30 && p.g.b > 30 && p.g.r + p.g.b === 100);
});
test("a chair can paint ground by hand and set it back to the parallel, units included", () => {
  let d = run(field(C.initial(0), [["r", "infantry", 128.4, 36.6, "Raiders"]]), { op: "ground.paint", s: "b", r: 20, pts: [[126.2, 38.6], [126.4, 38.6]] });
  assert.equal(holds(d, 126.3, 38.6), "r", "a patch with nobody on it, closed in by the enemy, does not last");
  d = run(d, { op: "ground.paint", s: "b", r: 20, pts: [[126.3, 38.1], [126.3, 38.3], [126.3, 38.5]] });
  assert.equal(holds(d, 126.3, 38.5), "b");
  d = run(d, { op: "ground.reset" });
  assert.deepEqual([holds(d, 126.3, 38.5), holds(d, 128.4, 36.6)], ["r", "r"]);
});
test("a front line drawn by hand in an older game becomes ground", () => {
  const old = field(C.initial(0), []); delete old.ground; old.front = [[124.5, 37], [128, 37], [130, 37]];
  const d = C.upgrade(old);
  assert.deepEqual([holds(d, 127, 37.2), holds(d, 127, 36.8), "front" in d], ["r", "b", false]); assert.ok(C.valid(d));
  old.front = "broken"; assert.equal(C.upgrade(old).ground, C.initial(0).ground);
  assert.equal(C.upgrade(d), d, "only once");
});

/* ---------- cities and supply ---------- */
test("a city is contested first, and can only be taken at the next Reaction, when a chair says so", () => {
  let d = react(field(deliberating(), [GUARDS]));
  assert.deepEqual(d.siege, { Seoul: { s: "r", turn: 1 } }); assert.equal(d.check.length, 0); assert.equal(d.held.Seoul, "b");
  assert.match(d.log[0].x, /Contested: Seoul/);
  d = nextReaction(d);
  assert.deepEqual([ask(d, "take").city, d.held.Seoul, d.meter.b], ["Seoul", "b", 80], "nothing happens until a chair confirms");
  d = run(d, { op: "check.yes", id: ask(d, "take").id });
  assert.equal(d.held.Seoul, "r"); assert.deepEqual(d.meter, { r: 85, b: 70 }, "a capital costs 10 and gives 5");
  assert.deepEqual([d.siege, d.check], [{}, []]);
  assert.match(d.log[0].x, /^Seoul captured by the Communist Pact/);
  d = run(d, { op: "undo" });
  assert.equal(d.held.Seoul, "b"); assert.deepEqual(d.meter, { r: 80, b: 80 }); assert.equal(d.check.length, 1, "undo asks again");
});
test("any other city moves the meters by 5 and 3", () => {
  let d = nextReaction(react(field(deliberating(), [["b", "infantry", 127.44, 39.15, "X Corps"], ["b", "landing", 127.6, 39.2, "Craft"]])));
  d = run(d, { op: "check.yes", id: ask(d, "take").id });
  assert.equal(d.held.Wonsan, "b"); assert.deepEqual(d.meter, { r: 75, b: 83 });
});
test("defenders, ships and planes keep a city from being taken", () => {
  let d = react(field(deliberating(), [GUARDS, ["b", "militia", 126.98, 37.5, "Home guard"]]));
  assert.deepEqual(d.siege, {}, "one defending land unit is enough");
  d = react(field(deliberating(), [["r", "fighter", ...SEOUL, "MiGs"], ["r", "light", 126.6, 37.45, "Boats"]]));
  assert.deepEqual(d.siege, {}, "ships and planes cannot take ground");
  d = react(field(deliberating(), [GUARDS]));
  d = field(run(d, { op: "phase.next", to: "dp" }), [["b", "infantry", ...SEOUL, "Relief"]]);
  d = react(d);
  assert.deepEqual([d.siege, d.check.length], [{}, 0], "relieved during the Deliberation");
});
test("a front line cuts nobody off; a closed ring does, until someone opens a way back", () => {
  const line = [125.8, 126.6, 127.4, 128.2].flatMap((x, i) => [["b", "infantry", x, 37.95, "U" + i], ["r", "infantry", x, 38.05, "P" + i]]);
  assert.deepEqual(cutNames(field(C.initial(0), line)), []);
  let d = field(C.initial(0), RING);
  assert.ok(cutNames(d).includes("Garrison"));
  assert.ok(!cutNames(field(C.initial(0), RING.slice(0, 4))).includes("Garrison"), "three sides are not enough");
  d = run(d, { op: "unit.remove", id: named(d, "South").id });
  assert.ok(cutNames(d).includes("Garrison"), "the ground stays the enemy's until somebody takes it back");
  d = field(d, [["b", "infantry", 127.38, 36.1, "Relief", [127.38, 35.7]]]);
  assert.ok(!cutNames(d).includes("Garrison"));
});
test("the Incheon landing cuts off the south once it reaches the hills in the east", () => {
  let d = field(C.initial(0), SOUTH); assert.deepEqual(cutNames(d), []);
  d = field(d, LANDING); assert.deepEqual(cutNames(d), [], "Seoul alone is not enough");
  d = go(d, "Marines", 128, 37.55); assert.deepEqual(cutNames(d), ["4th", "6th"]);
});
test("the UN is supplied through held ports and landing craft, which enemy warships can shut", () => {
  const lost = (d, ...names) => names.reduce((g, city) => run(g, { op: "city.set", city, s: "r" }), d);
  const base = lost(field(C.initial(0), [["b", "infantry", 128.9, 35.3, "Pusan"]]), "Incheon", "Gangneung");
  assert.deepEqual(cutNames(base), []);
  const sub = field(base, [["r", "sub", 129.2, 34.9, "Whiskey"]]);
  assert.deepEqual(cutNames(sub), ["Pusan"], "a submarine off the last port cuts it");
  assert.deepEqual(cutNames(field(sub, [["b", "light", 129.1, 35, "Escort"]])), [], "warships of your own keep it open");
  const taken = run(lost(C.initial(0), "Incheon", "Seoul"), { op: "ground.paint", s: "r", r: 60, pts: [[126.7, 37.7], [127, 37.4], [127, 37.1]] });
  const beach = field(taken, [["b", "infantry", 126.7, 37.3, "Marines"]]);
  assert.deepEqual(cutNames(beach), ["Marines"]);
  assert.deepEqual(cutNames(field(beach, [["b", "landing", 126.5, 37.3, "Craft"]])), [], "landing craft supply a beach");
  assert.deepEqual(cutNames(field(C.initial(0), [["b", "infantry", 126.5, 33.4, "Jeju"], ["b", "infantry", 130.4, 33.6, "Fukuoka"], ["b", "infantry", 126, 42, "Manchuria"]])), [], "islands and places outside Korea have no road to trace");
});
test("cut off: held in place, then half attack, then surrender, each only when confirmed", () => {
  let d = react(besieged(deliberating()));
  const id = named(d, "Garrison").id, yes = (g, t) => run(g, { op: "check.yes", id: ask(g, t).id });
  assert.deepEqual([ask(d, "cut").n, ask(d, "cut").units, named(d, "Garrison").cut], [1, [id], undefined]);
  run(d, { op: "unit.move", id, lon: 127.4, lat: 36.3 });   /* not confirmed yet, so it can still move */
  d = yes(d, "cut"); assert.equal(named(d, "Garrison").cut, 1);
  bad(d, { op: "unit.move", id, lon: 127.4, lat: 36.3 }, "cut-off");
  run(d, { op: "unit.move", id, lon: 127.4, lat: 36.3 }, { admin: true });
  const out = run(run(d, { op: "battle.open", units: [id] }), { op: "unit.move", id, lon: 127.4, lat: 36.3 });
  assert.equal(named(out, "Garrison").lon, 127.4, "it can fight its way out");
  d = yes(nextReaction(d), "cut"); assert.equal(named(d, "Garrison").cut, 2);
  assert.match(d.log[0].x, /attacking at half/);
  d = nextReaction(d); assert.equal(ask(d, "fall").n, 3); assert.equal(d.units.length, 5);
  bad(run(d, { op: "battle.open", units: [id] }), { op: "check.yes", id: ask(d, "fall").id }, "in-battle");
  const kept = run(d, { op: "check.no", id: ask(d, "fall").id });
  assert.deepEqual([named(kept, "Garrison").cut, kept.check.length], [2, 0]);
  assert.ok(ask(nextReaction(kept), "fall"), "asked again at the next Reaction");
  d = yes(d, "fall");
  assert.equal(named(d, "Garrison"), undefined); assert.equal(d.meter.b, 79);
  bad(d, { op: "check.yes", id: "c1" }, "decided");
});
test("an opened way back frees units at once and starts the count over", () => {
  let d = react(besieged(deliberating()));
  d = run(d, { op: "check.yes", id: ask(d, "cut").id });
  const id = named(d, "Garrison").id;
  d = run(d, { op: "unit.remove", id: named(d, "South").id });
  bad(d, { op: "unit.move", id, lon: 127.4, lat: 36.3 }, "cut-off");
  d = field(d, [["b", "infantry", 127.38, 36.1, "Relief", [127.38, 35.7]]]);
  d = run(d, { op: "unit.move", id, lon: 127.4, lat: 36.3 });
  d = nextReaction(d);
  assert.equal("cut" in named(d, "Garrison"), false); assert.equal(d.check.length, 0);
});
test("surrenders cost a side 10 on the meter at most in one Reaction", () => {
  let d = add(besieged(deliberating()), "b", "infantry", 14); d = run(d, { op: "unit.move", ids: d.units.filter((u) => u.s === "b").map((u) => u.id), lon: DAEJEON[0], lat: DAEJEON[1] });
  for (let i = 0; i < 2; i++) { d = i ? nextReaction(d) : react(d); d = run(d, { op: "check.yes", id: ask(d, "cut").id }); }
  d = nextReaction(d); d = run(d, { op: "check.yes", id: ask(d, "fall").id });
  assert.equal(d.units.length, 4); assert.equal(d.meter.b, 70);
});
test("decisions about units that are gone, or a city already handed over, are dropped", () => {
  let d = react(besieged(deliberating()));
  d = run(d, { op: "unit.remove", id: named(d, "Garrison").id }); assert.equal(d.check.length, 0);
  d = nextReaction(react(field(deliberating(), [GUARDS]))); assert.ok(ask(d, "take"));
  d = run(d, { op: "city.set", city: "Seoul", s: "r" });
  assert.deepEqual([d.check, d.siege, d.meter.b], [[], {}, 80], "handing a city over leaves the meters alone");
  bad(d, { op: "city.set", city: "Seoul", s: "r" }, "held"); bad(d, { op: "city.set", city: "Tokyo", s: "r" }, "city"); bad(d, { op: "city.set", city: "constructor", s: "r" }, "city");
});
test("a game from before cities could be taken gets the starting holders, and a backup checks them", () => {
  const old = field(deliberating(), RING.slice(0, 1)); ["held", "siege", "check", "fell"].forEach((k) => delete old[k]);
  const d = C.upgrade(old);
  assert.equal(d.held.Pyongyang, "r"); assert.equal(d.held.Busan, "b"); assert.equal(Object.keys(d.held).length, 13); assert.ok(C.valid(d));
  assert.equal(react(old).ph, "rp");
  const broken = (f) => { const x = JSON.parse(JSON.stringify(d)); f(x); return x; };
  for (const f of [(x) => { x.held.Seoul = "x"; }, (x) => { delete x.held.Seoul; }, (x) => { x.siege = { Tokyo: { s: "r", turn: 1 } }; }, (x) => { x.check = [{ id: "c1", t: "take", s: "r", city: "<b>" }]; }, (x) => { x.units[0].cut = "2"; }, (x) => { x.fell = { r: -5, b: 0 }; }])
    bad(d, { op: "admin.restore", doc: broken(f) }, "backup", { admin: true });
  assert.equal(C.LAND.cells.length, C.LAND.cols * C.LAND.rows);
});

/* two Pact infantry against one UN infantry and one UN tank unit, all near Seoul, in an open battle */
function clash() {
  let d = started();
  const put = (s, k, name, lon, lat) => { d = run(d, { op: "raise", s, k, name, mode: "setup" }); const id = d.units.at(-1).id; d = run(d, { op: "unit.move", id, lon, lat }); return id; };
  const a1 = put("r", "infantry", "Red 1", 127, 37.7), a2 = put("r", "infantry", "Red 2", 127.02, 37.7), b1 = put("b", "infantry", "Blue 1", 127, 37.5), b2 = put("b", "tank", "Blue tanks", 127.02, 37.5);
  d = run(d, { op: "battle.open", units: [a1, a2, b1, b2] });
  return { d, id: d.battles[0].id, a1, a2, b1, b2 };
}
const line = (f, id) => f.A.concat(f.D).find((l) => l.id === id);

test("a round: attack times morale, first unit first, and the defenders strike back", () => {
  let { d, id, a1, a2, b1, b2 } = clash();
  assert.deepEqual(d.battles[0].u.map((q) => q.id), [a1, a2, b1, b2], "picking both sides pulls nobody else in");
  let f = C.fight(d, d.battles[0]);
  /* 100 attack at the 80% political meter is 80: Blue 1 (70) is destroyed and the tanks take the other 10 */
  assert.deepEqual([f.main.atk, f.main.morale, f.main.dmg], [100, 80, 80]);
  assert.deepEqual([line(f, b1).now, line(f, b2).now], [0, 50]);
  /* a destroyed defender strikes back at half: 25 + 100 = 125, at 80% is 100: Red 1 (70) goes, Red 2 takes 30 */
  assert.deepEqual([f.back.atk, f.back.dmg, line(f, a1).now, line(f, a2).now], [125, 100, 0, 40]);
  /* morale is the political meter, and nothing sent with the battle changes it */
  d = run(d, { op: "meter.adjust", r: -30, b: -80 }); f = C.fight(d, d.battles[0]);
  assert.deepEqual([f.main.dmg, f.back.dmg, line(f, b1).now], [50, 0, 20]);
  assert.equal(run(d, { op: "battle.set", id, o: { am: 100, dm: 100, mult: 2 }, res: "att", mr: 9 }).v, d.v);
  d = run(d, { op: "battle.set", id, att: "b" }); f = C.fight(d, d.battles[0]); assert.deepEqual([f.main.morale, f.back.morale], [0, 50], "each side keeps its morale when attack and defence swap");
});
test("applying a round takes the losses off once; closing moves the destroyed to the list; undo brings all back", () => {
  let { d, id, a1, a2, b1, b2 } = clash();
  const before = d;
  d = run(d, { op: "battle.round", id, n: 1 });
  bad(d, { op: "battle.round", id, n: 1 }, "round");
  assert.deepEqual(d.battles[0].u.map((q) => q.x), [1, 0, 1, 0]); assert.equal(d.units.find((u) => u.id === a2).hp, 40); assert.equal(d.units.length, 4, "they leave the map when the battle closes");
  assert.match(d.log[0].x, /round 1: Communist Pact attacked for 80, UN Joint Task Force struck back for 100. Destroyed: Red 1, Blue 1/);
  /* 57% of its strength: four fifths of its attack */
  assert.equal(C.attackOf(d, d.units.find((u) => u.id === a2)), 40);
  const spared = run(d, { op: "battle.set", id, lose: { id: b1, x: 0 } }); assert.equal(spared.units.find((u) => u.id === b1).hp, 1, "a chair can spare a unit");
  bad(d, { op: "battle.set", id, drop: b1 }, "dead"); bad(d, { op: "unit.hp", id: b1, d: 10 }, "dead");
  d = run(d, { op: "battle.close", id });
  assert.deepEqual(d.units.map((u) => u.id), [a2, b2]); assert.deepEqual(d.lost.map((u) => [u.id, u.name, u.k]), [[a1, "Red 1", "infantry"], [b1, "Blue 1", "infantry"]]);
  assert.deepEqual(d.battles[0].u.map((q) => [q.h, q.e, q.f]), [[70, 0, 70], [70, 40, 70], [70, 0, 70], [60, 50, 60]], "the record keeps strength before and after");
  assert.ok(C.valid(d));
  let u = d; for (let i = 0; i < 2; i++) u = run(u, { op: "undo" });
  assert.deepEqual([u.units, u.lost, u.battles[0]], [before.units, before.lost, before.battles[0]]);
  const back = run(d, { op: "unit.back", id: b1 }), n = back.units.find((x) => x.id === b1);
  assert.deepEqual([n.hp, n.lon, back.lost.length], [7, undefined, 1]);
  assert.equal(run(d, { op: "raise", s: "r", k: "infantry", name: "Red 1", mode: "setup" }).units.at(-1).name, "Red 1 2", "a destroyed unit keeps its name");
});
test("ships: troops on land cannot hurt them; artillery out of reach takes nothing", () => {
  let d = started();
  const put = (s, k, lon, lat) => { d = add(d, s, k, 1); const id = d.units.at(-1).id; d = run(d, { op: "unit.move", id, lon, lat }); return id; };
  const inf = put("r", "infantry", 129, 38.2), gun = put("r", "artillery", 129, 38.25), ship = put("b", "light", 129.2, 38.2);
  d = run(d, { op: "battle.open", units: [inf, gun, ship] }); const id = d.battles[0].id;
  let f = C.fight(d, d.battles[0]);
  assert.deepEqual([f.main.dmg, f.main.dry, line(f, ship).now, line(f, inf).now], [0, true, 70, 14]);
  d = run(run(d, { op: "battle.set", id, o: { far: true } }), { op: "battle.set", id, drop: inf }); f = C.fight(d, d.battles[0]);
  assert.deepEqual([f.back.dmg, f.back.done, line(f, gun).now], [56, 0, 40]);
});
test("strength by hand: one line in the log for a run of clicks, never under 1, never over full", () => {
  let { d, a1 } = clash(); const n = d.log.length, u = () => d.units.find((x) => x.id === a1);
  for (let i = 0; i < 3; i++) d = run(d, { op: "unit.hp", id: a1, d: -10 });
  assert.equal(u().hp, 40); assert.equal(d.log.length, n + 1); assert.equal(d.log[0].x, "Red 1 strength set to 40 of 70");
  assert.equal(run(d, { op: "undo" }).units.find((x) => x.id === a1).hp, undefined, "undo takes the run back");
  d = run(d, { op: "unit.hp", id: a1, d: -500 }); assert.equal(u().hp, 1); assert.equal(C.attackOf(d, u()), 0, "too weak to attack");
  bad(d, { op: "unit.hp", id: a1, hp: 0 }, "number"); bad(d, { op: "unit.hp", id: a1, hp: 71 }, "number");
  bad(d, { op: "unit.kill", id: a1 }, "in-battle");
  d = run(d, { op: "unit.hp", id: a1, hp: 70 }); assert.equal(u().hp, undefined);
});
test("the numbers of a type can change, and damaged units keep their share", () => {
  let { d, a1 } = clash(); d = run(d, { op: "unit.hp", id: a1, hp: 35 });
  d = run(d, { op: "power.set", k: "infantry", atk: 60, hp: 100 });
  assert.equal(d.units.find((x) => x.id === a1).hp, 50); assert.equal(C.attackOf(d, d.units.find((x) => x.id === a1)), 36);
  assert.deepEqual(run(d, { op: "power.set", k: "infantry", atk: 50, hp: 70 }).power, {});
  bad(d, { op: "power.set", k: "dragon", atk: 1, hp: 1 }, "kind"); bad(d, { op: "power.set", k: "tank", atk: 1, hp: 0 }, "number"); bad(d, { op: "power.set", k: "tank", atk: 1000, hp: 5 }, "number");
  const old = JSON.parse(JSON.stringify(d)); delete old.lost; delete old.power; old.units.forEach((x) => { delete x.hp; });
  const up = C.upgrade(old); assert.deepEqual([up.lost, up.power], [[], {}]); assert.ok(C.valid(up));
  for (const wreck of [(x) => { x.units[0].hp = -1; }, (x) => { x.power = { tank: [1] }; }, (x) => { x.lost = [{ id: "u1" }]; }, (x) => { x.battles[0].o = { mult: "9" }; }]) { const x = JSON.parse(JSON.stringify(d)); wreck(x); assert.equal(C.valid(x), false); }
});
test("a battle with one side in it cannot be fought", () => {
  let { d, id, a1, a2 } = clash();
  d = run(d, { op: "battle.set", id, drop: a1 }); d = run(d, { op: "battle.set", id, drop: a2 });
  assert.equal(C.fight(d, d.battles[0]), null); bad(d, { op: "battle.round", id }, "one-side");
});
