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
  assert.equal(d.units.filter((u) => u.lon === 126.6 && u.lat === 38.2).length, 3);
  assert.match(d.log[0].x, /^3 Communist Pact units moved/);
  bad(d, { op: "unit.move", id: aa, lon: 126.5, lat: 38.3 }, "immobile");
  bad(d, { op: "unit.move", id: aa, lon: 126.5, lat: 38.3, force: true }, "immobile");
  run(d, { op: "unit.move", id: aa, lon: 126.5, lat: 38.3 }, { admin: true });
  bad(d, { op: "unit.move", id: inf[0], lon: 150, lat: 38.3 }, "place");
});
test("a battle takes lost units off the map and moves the meters when it closes", () => {
  let d = run(C.initial(0), { op: "raise", s: "r", k: "infantry", count: 2, mode: "setup" });
  d = add(d, "b", "infantry", 1, { name: "Capital Division" });
  const [n, spare, s] = d.units.map((u) => u.id);
  bad(d, { op: "battle.open", units: [n] }, "unplaced");
  d = run(d, { op: "unit.move", id: s, lon: 126.98, lat: 37.57 });
  d = run(d, { op: "unit.move", id: n, lon: 126.98, lat: 37.9 });
  d = run(d, { op: "battle.open", units: [n] });
  const b = d.battles[0];
  assert.equal(b.u.length, 2, "the UN unit in Seoul is pulled in");
  bad(d, { op: "battle.close", id: b.id }, "result");
  bad(d, { op: "unit.remove", id: s }, "in-battle");
  bad(d, { op: "battle.set", id: b.id, add: spare }, "unplaced");
  d = run(d, { op: "battle.set", id: b.id, lose: { id: s, x: 1 } });
  bad(d, { op: "battle.set", id: b.id, lose: { id: s, x: 2 } }, "number");
  d = run(d, { op: "battle.set", id: b.id, res: "att", mr: 3, mb: -5 });
  assert.equal(d.undo.filter((x) => x.op === "battle.set").length, 1, "edits fold into one undo step");
  d = run(d, { op: "battle.close", id: b.id });
  assert.equal(d.units.some((u) => u.id === s), false); assert.equal(d.units.length, 2);
  assert.equal(d.meter.r, 83); assert.equal(d.meter.b, 75);
  assert.match(d.log[0].x, /Communist Pact won.*Capital Division/);
  assert.equal(d.battles[0].u.find((q) => q.id === s).name, "Capital Division", "the record keeps the name");
  d = run(d, { op: "undo" });
  assert.equal(d.units.find((u) => u.id === s).name, "Capital Division"); assert.equal(d.battles[0].open, true);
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
  bad(d, { op: "front.set", pts: [[1, 2]] }, "front");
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
test("battle meter steppers can send a change the server adds, so fast clicks all count", () => {
  let d = add(add(C.initial(0), "r", "infantry", 1), "b", "infantry", 1);
  d = run(d, { op: "unit.move", id: d.units[0].id, lon: 127, lat: 38 });
  d = run(d, { op: "battle.open", units: [d.units[0].id] });
  const id = d.battles[0].id;
  d = run(d, { op: "battle.set", id, dmr: 1 }); d = run(d, { op: "battle.set", id, dmr: 1 }); d = run(d, { op: "battle.set", id, dmb: -1 });
  assert.equal(d.battles[0].mr, 2); assert.equal(d.battles[0].mb, -1);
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
  bad(d, { op: "admin.restore", doc: broken((x) => x.front = [[1, 2]]) }, "backup", { admin: true });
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
test("a battle lists each unit once, and a front line that is too long says so", () => {
  let d = add(C.initial(0), "r", "infantry", 1);
  const id = d.units[0].id;
  d = run(d, { op: "unit.move", id, lon: 127, lat: 38 });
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
/* put units straight onto the map: [side, type, longitude, latitude, name] */
const field = (d, list) => list.reduce((g, [s, k, lon, lat, name]) => { g = add(g, s, k, 1, { name }); return run(g, { op: "unit.move", id: g.units[g.units.length - 1].id, lon, lat }); }, d);
const deliberating = () => run(started(), { op: "phase.next", to: "dp" });
const react = (d) => run(d, { op: "phase.next", to: "rp" });
const nextReaction = (d) => react(run(d, { op: "phase.next", to: "dp" }));
const named = (d, name) => d.units.find((u) => u.name === name);
const ask = (d, t) => d.check.find((i) => i.t === t);
const SEOUL = [126.98, 37.57];
/* a UN unit in Daejeon with the enemy 40 km off on all four sides */
const DAEJEON = [127.38, 36.35];
const RING = [["r", "infantry", 127.38, 36.71, "North"], ["r", "infantry", 127.83, 36.35, "East"], ["r", "infantry", 127.38, 35.99, "South"], ["r", "infantry", 126.93, 36.35, "West"], ["b", "infantry", ...DAEJEON, "Garrison"]];

test("a city is contested first, and can only be taken at the next Reaction, when a chair says so", () => {
  let d = react(field(deliberating(), [["r", "infantry", 126.98, 37.65, "1st Guards"]]));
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
  let d = react(field(deliberating(), [["r", "infantry", 126.98, 37.65, "1st Guards"], ["b", "militia", 126.98, 37.5, "Home guard"]]));
  assert.deepEqual(d.siege, {}, "one defending land unit is enough");
  d = react(field(deliberating(), [["r", "fighter", ...SEOUL, "MiGs"], ["r", "light", 126.6, 37.45, "Boats"]]));
  assert.deepEqual(d.siege, {}, "ships and planes cannot take ground");
  d = react(field(deliberating(), [["r", "infantry", 126.98, 37.65, "1st Guards"]]));
  d = field(run(d, { op: "phase.next", to: "dp" }), [["b", "infantry", ...SEOUL, "Relief"]]);
  d = react(d);
  assert.deepEqual([d.siege, d.check.length], [{}, 0], "relieved during the Deliberation");
});
test("a front line cuts nobody off; a ring does, and an opening lets them out", () => {
  const line = [125.8, 126.6, 127.4, 128.2].flatMap((x, i) => [["r", "infantry", x, 38.05, "P" + i], ["b", "infantry", x, 37.95, "U" + i]]);
  assert.equal(C.cutOff(field(C.initial(0), line)).size, 0);
  const ring = field(C.initial(0), RING);
  assert.deepEqual([...C.cutOff(ring)], [named(ring, "Garrison").id]);
  assert.equal(C.cutOff(field(C.initial(0), RING.filter((u) => u[4] !== "South"))).size, 0);
});
test("cutting off the south takes a line from coast to coast, not Seoul alone", () => {
  const south = [["r", "infantry", 127.4, 36.3, "Daejeon"], ["r", "infantry", 128.4, 35.9, "Daegu"]], landed = [["b", "landing", 126.45, 37.4, "Craft"], ["b", "infantry", 126.63, 37.47, "Marines"], ["b", "infantry", ...SEOUL, "7th"]];
  assert.equal(C.cutOff(field(C.initial(0), [...south, ...landed])).size, 0);
  const line = field(C.initial(0), [...south, ...landed, ...[127.6, 128.2, 128.75].map((x, i) => ["b", "infantry", x, 37.5, "L" + i])]);
  assert.deepEqual([...C.cutOff(line)].sort(), [named(line, "Daejeon").id, named(line, "Daegu").id].sort());
});
test("the UN is supplied through held ports and landing craft, which enemy warships can shut", () => {
  const lost = (d, ...names) => names.reduce((g, city) => run(g, { op: "city.set", city, s: "r" }), d);
  const base = lost(field(C.initial(0), [["b", "infantry", 128.9, 35.3, "Pusan"]]), "Incheon", "Gangneung");
  assert.equal(C.cutOff(base).size, 0);
  const sub = field(base, [["r", "sub", 129.2, 34.9, "Whiskey"]]);
  assert.equal(C.cutOff(sub).size, 1, "a submarine off the last port cuts it");
  assert.equal(C.cutOff(field(sub, [["b", "light", 129.1, 35, "Escort"]])).size, 0, "warships of your own keep it open");
  const beach = lost(field(C.initial(0), [["r", "infantry", 127, 37.75, "A"], ["r", "infantry", 127.1, 37.2, "B"], ["r", "infantry", 126.7, 37.8, "C"], ["b", "infantry", 126.63, 37.47, "Marines"]]), "Incheon");
  assert.equal(C.cutOff(beach).size, 1);
  assert.equal(C.cutOff(field(beach, [["b", "landing", 126.45, 37.4, "Craft"]])).size, 0, "landing craft supply a beach");
  assert.equal(C.cutOff(field(C.initial(0), [["b", "infantry", 126.5, 33.4, "Jeju"], ["b", "infantry", 130.4, 33.6, "Fukuoka"], ["r", "infantry", 126.55, 33.45, "Raiders"]])).size, 0, "islands and Japan have no road to trace");
});
test("cut off: held in place, then half strength, then surrender, each only when confirmed", () => {
  let d = react(field(deliberating(), RING));
  const id = named(d, "Garrison").id, yes = (g, t) => run(g, { op: "check.yes", id: ask(g, t).id });
  assert.deepEqual([ask(d, "cut").n, ask(d, "cut").units, named(d, "Garrison").cut], [1, [id], undefined]);
  run(d, { op: "unit.move", id, lon: 127.4, lat: 36.3 });   /* not confirmed yet, so it can still move */
  d = yes(d, "cut"); assert.equal(named(d, "Garrison").cut, 1);
  bad(d, { op: "unit.move", id, lon: 127.4, lat: 36.3 }, "cut-off");
  run(d, { op: "unit.move", id, lon: 127.4, lat: 36.3 }, { admin: true });
  const out = run(run(d, { op: "battle.open", units: [id] }), { op: "unit.move", id, lon: 127.4, lat: 36.3 });
  assert.equal(named(out, "Garrison").lon, 127.4, "it can fight its way out");
  d = yes(nextReaction(d), "cut"); assert.equal(named(d, "Garrison").cut, 2);
  assert.match(d.log[0].x, /half strength/);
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
  let d = react(field(deliberating(), RING));
  d = run(d, { op: "check.yes", id: ask(d, "cut").id });
  const id = named(d, "Garrison").id;
  d = run(d, { op: "unit.remove", id: named(d, "South").id });
  d = run(d, { op: "unit.move", id, lon: 127.4, lat: 36.3 });
  d = nextReaction(d);
  assert.equal("cut" in named(d, "Garrison"), false); assert.equal(d.check.length, 0);
});
test("surrenders cost a side 10 on the meter at most in one Reaction", () => {
  let d = field(deliberating(), RING.slice(0, 4));
  d = add(d, "b", "infantry", 14); d = run(d, { op: "unit.move", ids: d.units.filter((u) => u.s === "b").map((u) => u.id), lon: DAEJEON[0], lat: DAEJEON[1] });
  for (let i = 0; i < 2; i++) { d = i ? nextReaction(d) : react(d); d = run(d, { op: "check.yes", id: ask(d, "cut").id }); }
  d = nextReaction(d); d = run(d, { op: "check.yes", id: ask(d, "fall").id });
  assert.equal(d.units.length, 4); assert.equal(d.meter.b, 70);
});
test("decisions about units that are gone, or a city already handed over, are dropped", () => {
  let d = react(field(deliberating(), RING));
  d = run(d, { op: "unit.remove", id: named(d, "Garrison").id }); assert.equal(d.check.length, 0);
  d = nextReaction(react(field(deliberating(), [["r", "infantry", 126.98, 37.65, "1st Guards"]]))); assert.ok(ask(d, "take"));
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
