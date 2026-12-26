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
  assert.equal(d.tok.b, 120 - 36);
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
  const draft = { op: "raise", s: "b", mode: "conscription", agreed: true, items: [{ k: "militia", count: 15 }, { k: "infantry", count: 10, name: "Volunteers" }] };
  bad(d, Object.assign({}, draft, { agreed: undefined }), "cabinet"); bad(d, Object.assign({}, draft, { items: [{ k: "militia", count: 12 }, { k: "infantry", count: 13 }] }), "conscript-half"); bad(d, Object.assign({}, draft, { items: [{ k: "militia", count: 20 }, { k: "tank", count: 1 }] }), "conscript-kind");
  d = run(d, draft);
  assert.equal(d.units.length, 30); assert.equal(d.raised.b, 5); assert.equal(d.tok.b, 78); assert.deepEqual(d.meter, { r: 80, b: 70 }, "conscription costs 10 on the meter");
  bad(d, draft, "conscript-once"); run(d, Object.assign({}, draft, { s: "r" }));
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
test("a meter change made on numbers that have moved meanwhile is refused", () => {
  const d = C.initial(0), other = run(d, { op: "meter.adjust", r: -5, b: 0, seen: { r: 80, b: 80 } }); assert.equal(other.meter.r, 75);
  bad(other, { op: "meter.adjust", r: -10, b: 0, seen: { r: 80, b: 80 } }, "meter-moved"); [null, 5, {}, "x"].forEach((seen) => bad(d, { op: "meter.adjust", r: -1, b: 0, seen }, "meter-moved"));
  assert.equal(run(other, { op: "meter.adjust", r: -10, b: 0 }).meter.r, 65, "a tab left open on the older page still works");
});
test("damage is applied only to the line-up the chair was looking at", () => {
  let d = field(C.initial(0), [["r", "infantry", 127, 38.1, "Red"], ["b", "infantry", 127.1, 38, "Blue"], ["b", "tank", 127.2, 38, "Late"]]); const id = (n) => d.units.find((u) => u.name === n).id;
  d = run(d, { op: "combat.set", units: [id("Red"), id("Blue")] }); const seen = C.lineOf(d);
  const more = run(d, { op: "combat.set", add: [id("Late")] }), healed = run(d, { op: "unit.hp", id: id("Blue"), d: -10 });
  bad(more, { op: "combat.hit", n: 1, seen }, "line-up"); bad(healed, { op: "combat.hit", n: 1, seen }, "line-up");
  assert.equal(run(d, { op: "combat.hit", n: 1, seen }).combat.n, 1);
});
test("a moved group keeps its shape, but troops stay on land and ships on the water", () => {
  let d = started(); [["infantry", 127.3, 36.8, "Lead"], ["infantry", 128.8, 37.5, "Coast"], ["tank", 127.95, 37.55, "Hills"], ["light", 130.1, 37.2, "Ships"]].forEach(([k, lon, lat, name]) => { d = add(d, "b", k, 1, { name }); d = run(d, { op: "unit.move", id: d.units.at(-1).id, lon, lat }); });
  const land = (u) => /[a-r]/.test(C.LAND.cells[C.cellAt(u.lon, u.lat)] || ""), by = (n) => d.units.find((u) => u.name === n), ids = d.units.map((u) => u.id);
  d = run(d, { op: "unit.move", ids, lon: 128.5, lat: 35.9 });
  assert.deepEqual([by("Lead").lon, by("Lead").lat], [128.5, 35.9]); assert.ok(land(by("Coast")), "not in the East Sea"); assert.ok(land(by("Hills"))); assert.deepEqual([by("Hills").lon, by("Hills").lat], [129.15, 36.65], "the shape is kept where it can be"); assert.ok(!land(by("Ships")));
  d = run(d, { op: "unit.move", ids, lon: 125.6, lat: 36.4 }); assert.ok(!land(by("Lead")), "the whole group can still be shipped across the sea");
  bad(d, { op: "unit.move", id: by("Ships").id, lon: 127.4, lat: 36.9 }, "dry"); d = run(d, { op: "unit.move", id: by("Ships").id, lon: 126.63, lat: 37.47 }); assert.equal(by("Ships").lon, 126.63, "a port is fine");
  ["Incheon", "Busan", "Gangneung", "Wonsan", "Hungnam", "Chongjin"].forEach((n) => { const c = C.CITIES.find((x) => x[0] === n); d = run(d, { op: "unit.move", id: by("Ships").id, lon: c[1], lat: c[2] }); assert.equal(by("Ships").lat, c[2], n); });
  bad(add(d, "r", "capital", 2), { op: "unit.move", ids: add(d, "r", "capital", 2).units.slice(-2).map((u) => u.id), lon: 127, lat: 39.5 }, "dry");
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
test("the Combat board is always there: tick, untick, swap, and a new line-up pulls in enemies close by", () => {
  let d = C.initial(0); assert.deepEqual(d.combat, { att: "r", u: [], far: 0, n: 0 }); assert.equal("battles" in d, false);
  d = add(add(d, "r", "infantry", 2), "b", "infantry", 2); const [r1, r2, b1, b2] = d.units.map((u) => u.id);
  bad(d, { op: "combat.set", units: [r1] }, "unplaced"); bad(d, { op: "combat.set", add: r1 }, "unplaced"); bad(d, { op: "combat.set", add: "u99" }, "unit"); bad(d, { op: "combat.set", att: "x" }, "side");
  for (const [id, lon, lat] of [[r1, 126.98, 37.73], [b1, 126.98, 37.57], [b2, 128.9, 37.75]]) d = run(d, { op: "unit.move", id, lon, lat });
  const n = d.log.length, k = d.undo.length;
  d = run(d, { op: "combat.set", units: [b1, b1] }); assert.deepEqual([d.combat.att, d.combat.u], ["b", [b1, r1]], "the side picked attacks, each unit is in once, and the enemy near Seoul comes along");
  d = run(d, { op: "combat.set", add: [b2, b1] }); assert.deepEqual(d.combat.u, [b1, r1, b2]);
  d = run(d, { op: "combat.set", drop: b1 }); d = run(d, { op: "combat.set", att: "r" }); assert.deepEqual(d.combat, { att: "r", u: [r1, b2], far: 0, n: 0 });
  assert.deepEqual([d.log.length, d.undo.length], [n, k], "ticking is not a change to the game: nothing in the log, nothing to undo");
  d = run(d, { op: "combat.set", units: [r1, b2] }); assert.deepEqual([d.combat.u, d.combat.far], [[r1, b2], 0], "picking both sides pulls nobody else in");
  assert.deepEqual(run(d, { op: "combat.set", units: [] }).combat.u, []); assert.ok(C.valid(d));
});
test("fighting locks nothing: a ticked unit can be removed, destroyed, moved and undone at any time", () => {
  let d = add(add(C.initial(0), "r", "infantry", 1), "b", "infantry", 2); const [r, b1, b2] = d.units.map((u) => u.id);
  for (const [id, lon, lat] of [[r, 127, 37.9], [b1, 127, 37.7], [b2, 127.02, 37.7]]) d = run(d, { op: "unit.move", id, lon, lat });
  d = run(d, { op: "combat.set", units: [r, b1, b2] });
  const less = run(d, { op: "unit.remove", id: b1 }); assert.deepEqual(less.combat.u, [r, b2]);
  const dead = run(less, { op: "unit.kill", id: b2 }); assert.deepEqual([dead.combat.u, dead.lost.map((u) => u.id)], [[r], [b2]]); assert.equal(C.fight(dead), null);
  assert.deepEqual(run(dead, { op: "undo" }).combat.u, [r, b2]);
  assert.deepEqual(run(d, { op: "unit.move", id: b1, lon: 129, lat: 35.2 }).combat.u, [r, b1, b2]);
  let p = run(d, { op: "phase.next", to: "idp" }); for (const to of ["dp", "rp", "dp"]) p = run(p, { op: "phase.next", to }); assert.deepEqual(p.combat.u, [r, b1, b2], "a new phase leaves the board alone");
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
test("anyone may see the meters, the ground and the losses, but never a unit or the phase", () => {
  const v = C.viewerOf(C.initial(0), 60000);
  assert.deepEqual(Object.keys(v).sort(), ["ground", "held", "hot", "losses", "meter", "now", "siege", "v"]); assert.deepEqual(v.losses, { r: {}, b: {} });
  const d = field(C.initial(0), [["r", "infantry", 127.1, 37.9, "Secret Guards"], ["b", "infantry", 127.1, 37.8, "Hidden Rangers"]]), w = C.viewerOf(d, 0), all = JSON.stringify(w);
  assert.ok(!/Secret|Hidden|infantry|"lon"|"units"|"tok"|"log"|"check"/.test(all), "no names, types, places or tokens");
  const hot = C.unpack(w.hot), real = C.disputed(d); assert.ok(real.some((x) => x)); C.KOREA.forEach((i) => assert.equal(hot[i] === 1, real[i] === 1)); assert.equal(w.ground, d.ground);
});
test("a small force behind enemy lines does not show on the open screen, a big one or one with a city does", () => {
  const front = [["r", "infantry", 127.1, 37.9, "F1"], ["b", "infantry", 127.1, 37.8, "F2"]], plain = C.viewerOf(field(C.initial(0), front), 0), cells = (t) => C.KOREA.filter((i) => C.unpack(t)[i] === 1).length;
  const raid = field(C.initial(0), front.concat([["b", "special", 127.2, 39.9, "Raiders"], ["r", "infantry", 127.3, 39.9, "Guards"]])), v = C.viewerOf(raid, 0);
  assert.notEqual(raid.ground, field(C.initial(0), front).ground, "the chairs see the patch"); assert.equal(v.ground, plain.ground, "viewers do not"); assert.equal(v.hot, plain.hot, "nor stripes around it, and the front keeps its own"); assert.ok(cells(v.hot) > 0);
  const land = (n) => front.concat(Array.from({ length: n }, (_, k) => ["b", "infantry", 125.6 + k * 0.1, 39.2, "L" + k]));
  assert.equal(C.viewerOf(field(C.initial(0), land(3)), 0).ground, plain.ground, "three units stay unseen"); const big = field(C.initial(0), land(4)); assert.equal(C.viewerOf(big, 0).ground, big.ground, "four show");
  /* sneaking up on a city behind the lines: not named as contested until the city falls */
  let s = field(run(C.initial(0), { op: "phase.next", to: "idp" }), [["b", "infantry", 127.43, 39.1, "Spies"]]); s = run(run(s, { op: "phase.next", to: "dp" }, { now: 1e6 }), { op: "phase.next", to: "rp" }, { now: 2e6 });
  assert.ok(s.siege.Wonsan, "the chairs are told"); let w = C.viewerOf(s, 0); assert.deepEqual([w.siege, w.ground, cells(w.hot)], [{}, C.initial(0).ground, 0]);
  s = run(s, { op: "city.set", city: "Wonsan", s: "b" }); w = C.viewerOf(s, 0); assert.equal(w.ground, s.ground, "once they have the city it shows"); assert.equal(w.held.Wonsan, "b");
});
test("losses count destroyed units and the strength missing in the field, side by side", () => {
  let d = field(C.initial(0), [["r", "infantry", 127, 38.5, "A"], ["r", "tank", 127.2, 38.5, "T"], ["r", "special", 127.3, 38.5, "S"], ["b", "infantry", 127, 37, "B"], ["b", "light", 130, 37, "L"]]); const id = (n) => d.units.find((u) => u.name === n).id;
  assert.deepEqual(C.losses(d), { r: {}, b: {} });
  d = run(d, { op: "unit.kill", id: id("A") }); assert.deepEqual(C.losses(d).r, { troops: 1000 });
  d = run(d, { op: "unit.hp", id: id("T"), hp: 30 }); d = run(d, { op: "unit.hp", id: id("B"), hp: 30 }); d = run(d, { op: "unit.kill", id: id("S") }); d = run(d, { op: "unit.kill", id: id("L") });
  assert.deepEqual(C.losses(d), { r: { troops: 1200, tanks: 12 }, b: { troops: 500, ships: 2 } });
  d = run(d, { op: "unit.back", id: d.lost.find((u) => u.name === "A").id }); assert.equal(C.losses(d).r.troops, 1100, "brought back at a tenth: nine tenths stay lost");
  d = run(d, { op: "unit.remove", id: id("B") }); assert.equal(C.losses(d).b.troops, undefined, "a unit a chair takes out of the game is no loss");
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

test("lists and objects where a word or a number belongs are refused, never a crash", () => {
  const d = add(deliberating(), "r", "infantry", 1), odd = [{ toString: 1 }, { valueOf: 1 }, [[1]], [], {}];
  odd.forEach((v) => {
    bad(d, { op: "phase.time", add: v }, "number"); bad(d, { op: "meter.adjust", r: v, b: 0 }, "number"); bad(d, { op: "power.set", k: v, atk: 1, hp: 1 }, "kind"); bad(d, { op: "raise", s: "r", k: v }, "kind"); bad(d, { op: "phase.next", to: v }, "phase");
    bad(d, { op: "unit.move", id: d.units[0].id, lon: v, lat: 38 }, "place"); bad(d, { op: "city.set", s: "r", city: v }, "city", { admin: true }); bad(d, { op: "unit.rename", id: d.units[0].id, name: v }, "name"); bad(d, { op: v }, "op");
  });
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
/* a game as it was saved while battles were opened and closed */
function withBattles() {
  let d = add(add(C.initial(0), "r", "infantry", 2), "b", "infantry", 2); const ids = d.units.map((u) => u.id), [r1, r2, b1, b2] = ids;
  ids.forEach((id, i) => { d = run(d, { op: "unit.move", id, lon: 127 + i / 20, lat: i < 2 ? 38.05 : 37.95 }); });
  d.undo = [{ k: "x91", op: "meter.adjust", id: null, t: 5, by: "op", s: "", x: "Newest", p: { meter: { v: { r: 70, b: 80 } } } }, { k: "x90", op: "battle.open", id: null, t: 4, by: "op", s: "r", x: "Battle 2 opened", p: { battles: { items: [{ id: "b61", gone: 1 }], order: ["b60"] } } }, ...d.undo];
  delete d.combat; d.seq = 92;
  d.battles = [{ id: "b61", at: 1, turn: 0, att: "b", u: [{ id: b2, x: 0, h: 70 }, { id: b1, x: 0, h: 70 }, { id: r1, x: 0, h: 70 }], o: { far: 1, mult: 2 }, r: [{ hit: 1, back: 2 }], res: "att", mr: 3, mb: -3, note: "", place: "Seoul", open: true },
    { id: "b60", at: 1, turn: 0, att: "r", u: [{ id: "u80", x: 1, name: "Old Guard", k: "infantry", s: "r", h: 70, e: 0, f: 70 }], o: {}, r: [], open: false, done: 2 }];
  return { d, r1, r2, b1, b2 };
}
test("a game saved with opened and closed battles: the newest open one becomes the board, its dead leave the map, old results are kept", () => {
  let { d, r1, r2, b1, b2 } = withBattles(); const before = JSON.stringify(d), n = C.upgrade(d);
  assert.equal(JSON.stringify(d), before, "the saved game itself is not touched"); assert.ok(C.valid(n)); assert.equal(C.upgrade(n), n);
  assert.deepEqual(n.combat, { att: "b", u: [b2, b1, r1], far: 1, n: 0 }); assert.equal(n.units.length, 4); assert.deepEqual(n.battles, d.battles);
  assert.deepEqual(n.undo.map((x) => x.x), ["Newest"], "undo stops where it would bring a battle back"); assert.equal(run(d, { op: "undo" }).meter.r, 70);
  d.battles[0].u[1].x = 1; d.units.find((u) => u.id === r2).hp = 0; const m = C.upgrade(d);
  assert.deepEqual([m.units.map((u) => u.id), m.lost.map((u) => u.id), m.combat.u, m.undo], [[r1, b2], [r2, b1], [b2, r1], []]); assert.ok(C.valid(m));
  assert.equal(run(d, { op: "combat.hit" }).combat.n, 1); assert.ok(C.valid(run(C.initial(0), { op: "admin.restore", doc: d }, { admin: true })));
  assert.ok(add(m, "r", "tank", 1).units.at(-1).id > "u9", "new ids stay clear of the old ones");
  const none = JSON.parse(before); none.battles = []; none.undo = []; const e = C.upgrade(none); assert.deepEqual([e.combat.u, "battles" in e], [[], false]);
  for (const wreck of [(x) => { x.battles = "b"; }, (x) => { x.battles[0].u = null; }, (x) => { x.battles[0].u[0] = 3; }, (x) => { x.battles[0].u[0].id = { a: 1 }; x.units.push({ id: { a: 1 }, s: "r", k: "tank", name: "X", lon: 127, lat: 38 }); }]) { const x = JSON.parse(before); wreck(x); assert.equal(C.valid(C.upgrade(x)), false); }
});
test("a game saved with country stacks becomes named units, battle losses included", () => {
  const old = C.initial(0); delete old.combat;
  old.units = [{ id: "u1", s: "r", c: "China", k: "infantry", n: 3, lon: 126.5, lat: 38 }, { id: "u2", s: "b", c: "Japan", k: "light", n: 1, lon: 128, lat: 35 }];
  old.battles = [{ id: "b3", at: 1, turn: 0, place: "Seoul", att: "r", u: [{ id: "u1", x: 2 }, { id: "u2", x: 0 }], res: "att", mr: 0, mb: 0, note: "", open: true }];
  old.seq = 4; old.undo = [{ k: "x9", op: "raise", t: 1, s: "r", x: "old", p: {} }];
  const d = C.upgrade(old);
  assert.deepEqual(d.units.map((u) => u.name), ["China infantry 3", "Japan destroyers 1"]); assert.deepEqual(d.lost.map((u) => u.name), ["China infantry 1", "China infantry 2"]);
  assert.equal(new Set(d.units.concat(d.lost).map((u) => u.id)).size, 4);
  assert.deepEqual(d.combat.u, d.units.map((u) => u.id));
  assert.equal(d.undo.length, 0); assert.ok(C.valid(d));
  assert.equal(C.upgrade(d), d, "a game already changed over is left alone");
  const back = run(C.initial(0), { op: "admin.restore", doc: old }, { admin: true });
  assert.equal(back.units.length, 2);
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
  assert.equal(run(d, { op: "phase.pause", on: true }, { now: 61000 }), d, "a second chair pressing Pause does not start it again");
  d = run(d, { op: "phase.pause", on: false }, { now: 120000 });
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
const GUARDS = ["r", "infantry", 126.98, 37.65, "1st Guards", [126.95, 38.1]];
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
test("a unit destroyed in combat is gone at once: it contests nothing and defends no city", () => {
  let d = field(C.initial(0), [["r", "tank", ...SEOUL, "Guards", [126.9, 38.2]], ["r", "tank", 126.95, 37.7, "Second", [126.9, 38.2]], ["b", "special", 127.05, 37.65, "Rangers"]]);
  const hot = (h) => C.disputed(h).some((v) => v), r = named(d, "Rangers").id; assert.equal(hot(d), true); assert.equal(C.contested(d, "Seoul"), null, "defended");
  d = run(d, { op: "combat.set", units: [named(d, "Guards").id, named(d, "Second").id, r] }); const x = run(d, { op: "combat.hit" });
  assert.equal(named(x, "Rangers"), undefined); assert.deepEqual(x.lost.map((u) => u.id), [r]); assert.equal(C.contested(x, "Seoul"), "r"); assert.equal(hot(x), true);
  const y = run(x, { op: "undo" }); assert.equal(C.contested(y, "Seoul"), null, "undone, it defends again"); assert.deepEqual(y.combat, d.combat);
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
test("an enemy that only passes by leaves a unit the ground it stands on", () => {
  /* the Guard stands 6 km beside the way over the plains west of Seoul, which is the best one for the Pact unit */
  const before = field(deliberating(), [["b", "infantry", 126.9, 37.62, "Guard"], ["r", "recon", 127.13, 38.2, "Racer"]]), d = go(before, "Racer", 127.13, 37.05);
  assert.equal(holds(before, 126.9, 37.62), "b"); assert.equal(holds(d, 126.9, 37.62), "b", "the ground under the Guard"); assert.equal(holds(d, 127.13, 37.05), "r"); assert.equal(holds(d, 126.8, 37.45), "r", "the way there");
  assert.equal(d.units.length, 2);
});

test("provinces count what each side holds", () => {
  const p = C.provinces(C.initial(0));
  assert.deepEqual([p.a, p.p.s, p.q.s], [{ r: 100, b: 0, s: "r" }, "b", "b"]); assert.equal(Object.keys(p).length, 15);
  assert.equal(p.g.s, "", "the 38th parallel runs through Gangwon"); assert.ok(p.g.r > 30 && p.g.b > 30 && p.g.r + p.g.b === 100);
});
test("a chair can paint ground by hand and set it back to the parallel, units included", () => {
  let d = field(C.initial(0), [["r", "infantry", 128.4, 36.6, "Raiders"]]);
  bad(d, { op: "ground.paint", s: "b", r: 20, pts: [[126.2, 38.6], [126.4, 38.6]] }, "pocket"); assert.equal(holds(d, 126.3, 38.6), "r", "a patch with nobody on it, closed in by the enemy, does not last");
  bad(d, { op: "ground.paint", s: "r", r: 20, pts: [[126.2, 38.6]] }, "theirs");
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
  const out = run(run(d, { op: "combat.set", units: [id] }), { op: "unit.move", id, lon: 127.4, lat: 36.3 });
  assert.equal(named(out, "Garrison").lon, 127.4, "it can fight its way out");
  d = yes(nextReaction(d), "cut"); assert.equal(named(d, "Garrison").cut, 2);
  assert.match(d.log[0].x, /attacking at half/);
  d = nextReaction(d); assert.equal(ask(d, "fall").n, 3); assert.equal(d.units.length, 5);
  assert.equal(named(yes(run(d, { op: "combat.set", units: [id] }), "fall"), "Garrison"), undefined, "ticked on Combat or not, it can surrender");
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

/* two Pact infantry against one UN infantry and one UN tank unit, all near Seoul, ticked on Combat. The chairs set round numbers, so the sums are easy to follow */
function clash() {
  let d = started(); d.power = { infantry: [50, 70], tank: [100, 60] };
  const put = (s, k, name, lon, lat) => { d = run(d, { op: "raise", s, k, name, mode: "setup" }); const id = d.units.at(-1).id; d = run(d, { op: "unit.move", id, lon, lat }); return id; };
  const a1 = put("r", "infantry", "Red 1", 127, 37.7), a2 = put("r", "infantry", "Red 2", 127.02, 37.7), b1 = put("b", "infantry", "Blue 1", 127, 37.54), b2 = put("b", "tank", "Blue tanks", 127.02, 37.54);
  d = run(d, { op: "combat.set", units: [a1, a2, b1, b2] });
  return { d, a1, a2, b1, b2 };
}
const line = (f, id) => f.A.concat(f.D).find((l) => l.id === id);

test("combat: attack times matchup times morale, each unit at what it hits hardest, and the defenders strike back", () => {
  let { d, a1, a2, b1, b2 } = clash();
  assert.deepEqual(d.combat.u, [a1, a2, b1, b2]);
  let f = C.fight(d);
  /* infantry hits troops in full and tanks at half. Each 50 is 40 at 80% morale: Blue 1 (70) goes, and the last quarter of Red 2 does 5 to the tanks */
  assert.deepEqual([f.main.atk, f.main.morale, f.main.done], [100, 80, 75]);
  assert.deepEqual([line(f, b1).now, line(f, b2).now], [0, 55]);
  /* a destroyed defender strikes back at half: 25 x 80% = 20 off Red 1. The tanks do 80: the other 50 of Red 1, then 30 of Red 2 */
  assert.deepEqual([f.back.atk, f.back.done, line(f, a1).now, line(f, a2).now], [125, 100, 0, 40]);
  assert.deepEqual(f.back.hits.map((h) => [h.from, h.to, h.mult, Math.round(h.dmg)]), [[b1, a1, 1, 20], [b2, a1, 1, 50], [b2, a2, 1, 30]]);
  /* morale is the political meter */
  d = run(d, { op: "meter.adjust", r: -30, b: -80 }); f = C.fight(d);
  assert.deepEqual([f.main.done, f.back.done, line(f, b1).now], [50, 0, 20]);
  d = run(d, { op: "combat.set", att: "b" }); f = C.fight(d); assert.deepEqual([f.main.morale, f.back.morale], [0, 50], "each side keeps its morale when attack and defence swap");
});
test("applying the damage: once per estimate, the destroyed go straight to the list, the rest stay ticked, and one undo brings all back", () => {
  let { d, a1, a2, b1, b2 } = clash();
  const before = d;
  d = run(d, { op: "combat.hit", n: 1 }); bad(d, { op: "combat.hit", n: 1 }, "applied");
  assert.deepEqual(d.units.map((u) => [u.id, u.hp]), [[a2, 40], [b2, 55]]); assert.deepEqual(d.combat, { att: "r", u: [a2, b2], far: 0, n: 1 });
  assert.deepEqual(d.lost.map((u) => [u.id, u.name, u.k]), [[a1, "Red 1", "infantry"], [b1, "Blue 1", "infantry"]]); assert.deepEqual(d.meter, { r: 80, b: 80 });
  assert.equal(d.log[0].x, "Communist Pact attacked with Red 1, Red 2 against Blue 1, Blue tanks: 75 damage dealt, 100 struck back. Destroyed: Red 1, Blue 1");
  /* 57% of its strength: four fifths of its attack */
  assert.equal(C.attackOf(d, d.units.find((u) => u.id === a2)), 40); assert.ok(C.valid(d));
  const u = run(d, { op: "undo" }); assert.deepEqual([u.units, u.lost, u.combat], [before.units, before.lost, before.combat]);
  const back = run(d, { op: "unit.back", id: b1 }), n = back.units.find((x) => x.id === b1);
  assert.deepEqual([n.hp, n.lon, back.lost.length], [7, undefined, 1]);
  assert.equal(run(d, { op: "raise", s: "r", k: "infantry", name: "Red 1", mode: "setup" }).units.at(-1).name, "Red 1 2", "a destroyed unit keeps its name");
  while (C.fight(d)) d = run(d, { op: "combat.hit" }); assert.ok(d.combat.n > 1 && d.units.length < 2, "it goes on for as long as the chairs like"); assert.ok(C.valid(d));
});
/* put units of both sides next to each other near Gangneung and tick them all: [side, type, ...] */
const arena = (list, att) => { let d = field(started(), list.map(([s, k], i) => [s, k, 129.05 + i / 100, 37.8, s + k + i])); d.units.forEach((u) => { delete u.on; }); return run(d, { op: "combat.set", units: d.units.map((u) => u.id), att: att || "r" }); };
const left = (f) => Object.fromEntries(f.A.concat(f.D).map((l) => [l.k, l.now]));
test("matchups: troops and artillery cannot hurt ships, anti-air does double damage to planes", () => {
  let f = C.fight(arena([["r", "infantry"], ["r", "artillery"], ["b", "light"]]));
  assert.deepEqual([f.main.done, f.main.idle.length, left(f).light], [0, 2, 180]); assert.deepEqual([f.back.hits[0].mult, f.back.done], [0.5, 60], "a destroyer hits troops at half: 150 x 0.5 x 80%");
  f = C.fight(arena([["r", "aa"], ["r", "infantry"], ["b", "bomber"], ["b", "infantry"]]));
  assert.deepEqual(f.main.hits[0], { from: "u2", to: f.D[0].id, atk: 40, part: 1, mult: 2, dmg: 30, built: false }, "40 x 2 x 80% = 64: the bomber (30) is gone");
  assert.equal(C.HITS.tank.length, C.CLS.length); Object.keys(C.KIND).forEach((k) => { assert.equal(C.HITS[k].length, 6, k); assert.equal(C.POWER[k].length, 2, k); assert.ok(C.CLS.includes(C.KIND[k].cls), k); });
});
test("the numbers are the ones in the Military Resources Booklets", () => {
  /* short name: attack, defence, km a turn, price, how many one unit is */
  const book = { MIL: [20, 40, 60, 2, 1000], INF: [35, 60, 70, 4, 1000], "INF-M": [40, 85, 120, 8, 1000], SF: [75, 100, 600, 14, 200], REC: [35, 50, 500, 6, 1000], CAV: [120, 60, 50, 12, 24], ARTY: [80, 20, 20, 6, 8], AAA: [40, 20, 0, 4, 12], AA: [35, 20, 0, 8, 16],
    CAR: [0, 150, 2000, 20, 3], BS: [200, 200, 1500, 15, 3], CRU: [120, 150, 1200, 12, 3], DES: [150, 180, 1200, 12, 2], FRG: [40, 120, 400, 4, 2], GB: [60, 80, 120, 8, 2], SUB: [200, 50, 900, 18, 1], TCP: [0, 50, 200, 5, 1], FIG: [60, 20, 400, 14, 1], BMB: [200, 30, 500, 16, 1], CAS: [120, 50, 350, 12, 2], "HELI-TP": [0, 30, 150, 5, 1] };
  assert.deepEqual(Object.fromEntries(Object.entries(C.KIND).filter(([, K]) => K.abbr).map(([k, K]) => [K.abbr, [...C.POWER[k], C.range(k), K.cost, K.per]])), book);
  assert.deepEqual(Object.keys(C.KIND).filter((k) => !C.KIND[k].abbr), ["landing", "jammer"], "the two types the booklets do not have");
});
test("artillery and anti-air stay behind troops and tanks, except from planes and other guns", () => {
  const f = C.fight(arena([["r", "tank"], ["b", "artillery"], ["b", "mech"]])); assert.deepEqual([left(f).artillery, left(f).mech], [3, 0], "the tank would hit guns harder, but 85 of its 96 goes on the infantry in front first, and the last 11 x 1.5 on the guns");
  assert.equal(left(C.fight(arena([["r", "infantry"], ["b", "artillery"], ["b", "infantry"]]))).artillery, 20, "and while the infantry stands, the guns are safe");
  const g = C.fight(arena([["r", "tank"], ["r", "tank"], ["b", "artillery"], ["b", "infantry"]])); assert.deepEqual([left(g).artillery, left(g).infantry], [0, 0], "once the infantry is gone the guns are open");
  assert.equal(C.fight(arena([["r", "artillery"], ["b", "artillery"], ["b", "infantry"]])).D[0].now, 0, "guns reach guns");
  assert.equal(left(C.fight(arena([["r", "bomber"], ["r", "militia"], ["b", "gun"], ["b", "infantry"]]))).gun, 0, "and so do planes"); assert.equal(left(C.fight(arena([["r", "tank"], ["b", "aa"]]))).aa, 0, "alone they are open");
});
test("planes need nobody next to them: a bomber alone strikes three militia, and they cannot hit it back", () => {
  const d = arena([["r", "bomber"], ["b", "militia"], ["b", "militia"], ["b", "militia"]]), f = C.fight(d); assert.ok(f.main.done > 0); assert.equal(f.back.done, 0);
  const n = run(d, { op: "combat.hit" }); assert.equal(n.combat.n, 1); assert.equal(C.hpOf(n, n.units[0]), C.POWER.bomber[1]); assert.ok(n.units.slice(1).some((u) => u.hp != null) || n.lost.length);
  run(arena([["b", "fighter"], ["b", "bomber"], ["b", "cas"], ["r", "infantry"]], "b"), { op: "combat.hit" });
});
test("capital ships have 2 anti-air built in and light ships 1, and electronic warfare halves it", () => {
  const f = C.fight(arena([["r", "cas"], ["r", "cas"], ["b", "capital"]])), g = C.fight(arena([["r", "cas"], ["r", "cas"], ["b", "light"]])), shot = (x) => x.back.hits.filter((h) => h.built).map((h) => [h.atk, h.mult]);
  assert.deepEqual([f.D[0].flak, g.D[0].flak], [70, 35]); assert.deepEqual([shot(f)[0], shot(g)[0]], [[70, 1.5], [35, 1.5]]);
  const j = C.fight(arena([["r", "cas"], ["r", "jammer"], ["r", "cas"], ["r", "militia"], ["b", "light"]])); assert.equal(shot(j)[0][1], 0.75);
  assert.equal(C.fight(arena([["r", "gunboat"], ["b", "capital"]])).back.hits.some((h) => h.built), false, "only against planes");
});
test("strength by hand: one line in the log for a run of clicks, never under 1, never over full", () => {
  let { d, a1 } = clash(); const n = d.log.length, u = () => d.units.find((x) => x.id === a1);
  for (let i = 0; i < 3; i++) d = run(d, { op: "unit.hp", id: a1, d: -10 });
  assert.equal(u().hp, 40); assert.equal(d.log.length, n + 1); assert.equal(d.log[0].x, "Red 1 strength set to 40 of 70");
  assert.equal(run(d, { op: "undo" }).units.find((x) => x.id === a1).hp, undefined, "undo takes the run back");
  d = run(d, { op: "unit.hp", id: a1, d: -500 }); assert.equal(u().hp, 1); assert.equal(C.attackOf(d, u()), 0, "too weak to attack");
  bad(d, { op: "unit.hp", id: a1, hp: 0 }, "number"); bad(d, { op: "unit.hp", id: a1, hp: 71 }, "number");
  d = run(d, { op: "unit.hp", id: a1, hp: 70 }); assert.equal(u().hp, undefined);
});
test("the numbers of a type can change, and damaged units keep their share", () => {
  let { d, a1 } = clash(); d = run(d, { op: "unit.hp", id: a1, hp: 35 });
  d = run(d, { op: "power.set", k: "infantry", atk: 60, hp: 100 });
  assert.equal(d.units.find((x) => x.id === a1).hp, 50); assert.equal(C.attackOf(d, d.units.find((x) => x.id === a1)), 36);
  assert.deepEqual(run(d, { op: "power.set", k: "infantry", atk: 35, hp: 60 }).power, { tank: [100, 60] }, "the booklet's numbers again");
  bad(d, { op: "power.set", k: "dragon", atk: 1, hp: 1 }, "kind"); bad(d, { op: "power.set", k: "tank", atk: 1, hp: 0 }, "number"); bad(d, { op: "power.set", k: "tank", atk: 1000, hp: 5 }, "number");
  const old = JSON.parse(JSON.stringify(d)); delete old.lost; delete old.power; old.units.forEach((x) => { delete x.hp; });
  const up = C.upgrade(old); assert.deepEqual([up.lost, up.power], [[], {}]); assert.ok(C.valid(up));
  for (const wreck of [(x) => { x.units[0].hp = 0; }, (x) => { x.power = { tank: [1] }; }, (x) => { x.lost = [{ id: "u1" }]; }, (x) => { delete x.combat; x.battles = 1; }, (x) => { x.combat.att = "g"; }, (x) => { x.combat.u = ["<b>"]; }, (x) => { x.combat.u = [["u1"]]; }, (x) => { x.combat.n = -1; }, (x) => { x.combat.far = "yes"; }]) { const x = JSON.parse(JSON.stringify(d)); wreck(x); assert.equal(C.valid(x), false); }
});
test("one side alone cannot fight", () => {
  let { d, a1, a2 } = clash(); d = run(d, { op: "combat.set", drop: [a1, a2] });
  assert.equal(C.fight(d), null); bad(d, { op: "combat.hit" }, "one-side");
});

/* ---------- movement and transport ---------- */
const id = (d, name) => named(d, name).id;
test("a unit goes as far in a turn as its booklet says, and the count starts over at the next Deliberation", () => {
  let d = field(started(), [["b", "infantry", 127, 36.2, "Inf"], ["b", "recon", 127, 36.2, "Scouts"], ["r", "gun", 125.7, 39, "Flak"]]);
  d = go(d, "Inf", 127, 37.2); assert.equal(named(d, "Inf").km, undefined, "before Deliberation 1 the chairs set the board up, and nothing counts");
  d = run(d, { op: "phase.next", to: "dp" }); assert.equal(C.reach(d, named(d, "Inf")), 70);
  bad(d, { op: "unit.move", id: id(d, "Inf"), lon: 127, lat: 36.3 }, "range"); const cost = C.trip("infantry", [127, 37.2], [127, 36.75]).cost; d = go(d, "Inf", 127, 36.75); assert.deepEqual([named(d, "Inf").km, C.reach(d, named(d, "Inf"))], [cost, 70 - cost]);
  const far = { op: "unit.move", id: id(d, "Inf"), lon: 127, lat: 36.3 }; bad(d, far, "range"); bad(d, Object.assign({ force: true }, far), "range"); bad(d, far, "range", { admin: true }); run(d, Object.assign({ force: true }, far), { admin: true });
  bad(d, { op: "unit.move", ids: [id(d, "Scouts"), id(d, "Inf")], lon: 127, lat: 37.1 }, "range"); bad(d, { op: "unit.move", id: id(d, "Flak"), lon: 125.7, lat: 39.1 }, "immobile");
  assert.equal(C.reach(run(d, { op: "undo" }), named(run(d, { op: "undo" }), "Inf")), 70); d = run(run(d, { op: "phase.next", to: "rp" }), { op: "phase.next", to: "dp" }); assert.equal(C.reach(d, named(d, "Inf")), 70);
});
test("terrain: plains take less of a unit's range, mountains more, and most of vehicles", () => {
  const cost = (k, a, b) => C.trip(k, a, b).cost, plain = [[126.8, 35.85], [126.85, 35.65]], hills = [[128.5, 37.6], [128.5, 37.2]];   /* the Honam plain, and the Taebaek mountains: 22.6 and 44.4 km */
  for (const k of ["infantry", "tank", "special"]) assert.equal(cost(k, ...plain), 18, k);
  assert.deepEqual(["infantry", "tank", "mech", "artillery", "special"].map((k) => cost(k, ...hills)), [67, 89, 89, 89, 44]); assert.equal(cost("bomber", ...hills), 44, "planes fly over it");
});
test("terrain: crossing a big river costs 10 km", () => {
  /* the Nakdong west of Daegu, between two places on low ground, and the same way without the river */
  const over = C.trip("infantry", [128.3, 35.9], [128.6, 35.87]).cost, dry = C.km([128.3, 35.9], [128.6, 35.87]); assert.ok(over >= dry * 0.8 + 10 && over <= dry + 10 + 1, over + " for " + dry);
});
test("terrain: the best way goes around, and never costs more than the straight one", () => {
  const a = [126.98, 37.57], b = [128.88, 37.75], t = C.trip("tank", a, b), way = [a, ...t.via, b].reduce((s, p, i, L) => (i ? s + C.km(L[i - 1], p) : 0), 0);
  assert.ok(t.via.length > 5); assert.ok(way > C.km(a, b) + 5, "longer over the ground: " + way); assert.ok(t.cost < C.km(a, b) * 2, "and cheaper than straight through: " + t.cost);
  for (const c of C.CITIES.filter((c) => C.soilAt(c[1], c[2]))) for (const k of ["tank", "infantry"]) assert.ok(C.trip(k, a, [c[1], c[2]]).cost < 900, k + " to " + c[0]);
});
test("terrain: high peaks are closed to vehicles and guns, who can drive out if they stand there", () => {
  const top = C.KOREA.map((i) => C.spotOf({ lon: C.LAND.lon, lat: C.LAND.lat, cols: C.LAND.cols }, i)).find((p) => C.soilAt(...p) === "x" && C.trip("infantry", p, [p[0], p[1] - 0.3]).cost < 80), below = [top[0], top[1] - 0.3];
  let d = field(started(), [["r", "infantry", ...below, "Foot"], ["r", "tank", ...below, "Tank"], ["r", "gun", ...below, "Gun"], ["r", "tank", null, null, "New"]].slice(0, 3)); d = run(d, { op: "phase.next", to: "dp" });
  go(d, "Foot", ...top); bad(d, { op: "unit.move", id: id(d, "Tank"), lon: top[0], lat: top[1] }, "peaks"); bad(d, { op: "unit.move", id: id(d, "Tank"), lon: top[0], lat: top[1] }, "peaks", { admin: true });
  d = run(d, { op: "unit.move", id: id(d, "Tank"), lon: top[0], lat: top[1], force: true }, { admin: true }); assert.ok(C.trip("tank", top, below).cost < Infinity, "and out again");
});
test("terrain: nobody walks over the sea, and ships sail around the coast", () => {
  const d = run(field(started(), [["b", "mech", 126.6, 37.4, "Mech"], ["b", "infantry", 126.4, 34.45, "Foot"], ["b", "frigate", 126.2, 37.2, "Ship"]]), { op: "phase.next", to: "dp" });
  bad(d, { op: "unit.move", id: id(d, "Mech"), lon: 125.4, lat: 37.4 }, "water"); bad(d, { op: "unit.move", id: id(d, "Foot"), lon: 126.5, lat: 33.45 }, "water"); assert.equal(C.trip("infantry", [126.5, 34.4], [126.5, 33.45]).why, "water", "Jeju");
  assert.ok(C.trip("infantry", [127.65, 39.2], [127.4, 39.1]).cost < 80, "one put down in the water by mistake comes ashore");
  const east = C.trip("light", [126.2, 37.2], [129.5, 37.2]); assert.ok(east.cost > 750, "around the south, not across: " + east.cost); assert.ok(east.via.some((p) => p[1] < 34.5));
  bad(d, { op: "unit.move", id: id(d, "Ship"), lon: 129.5, lat: 37.2 }, "range"); const s = go(d, "Ship", 125.6, 35.2); assert.equal(named(s, "Ship").km, Math.round(C.km([126.2, 37.2], [125.6, 35.2])));
  assert.ok(C.trip("light", [126.6, 37.45], [129.08, 35.1]).cost < 750, "Incheon to Busan, port to port");
});
test("terrain: everywhere the map draws as in reach can be reached, and not much beyond", () => {
  for (const [k, from, max] of [["infantry", [127.0, 37.27], 80], ["tank", [128.0, 38.0], 160], ["special", [127.6, 39.2], 120], ["light", [126.2, 37.2], 300]]) {
    const { grid, far } = C.area(k, from, max); let n = 0, out = 0;
    far.forEach((v, i) => { if (v === Infinity || i % 7) return; const t = C.trip(k, from, C.spotOf(grid, i)); n++; if (t.cost > max + 1 || Math.abs(t.cost - v) > 3 && t.cost > v) out++; }); assert.ok(n > 20, k); assert.equal(out, 0, k);
  }
  assert.equal(C.area("bomber", [127, 37], 100), null);
});
test("terrain: a unit takes ground along the way it really goes", () => {
  const before = field(deliberating(), [["r", "recon", 127.13, 38.2, "Racer"]]), via = C.trip("recon", [127.13, 38.2], [127.13, 37.05]).via, half = via[Math.floor(via.length / 2)], d = go(before, "Racer", 127.13, 37.05);
  assert.ok(Math.abs(half[0] - 127.13) > 0.15, "the best way is well off the straight line"); assert.equal(holds(before, ...half), "b"); assert.equal(holds(d, ...half), "r");
});
test("landing craft carry 5 land units and what is on board goes along", () => {
  let d = field(started(), [["b", "landing", 126.45, 37.4, "Craft"], ["b", "carrier", 125.8, 37, "Boxer"], ["b", "tank", 126.75, 37.45, "Tank"], ["b", "aa", 126.75, 37.45, "Flak"], ["b", "infantry", 127.4, 36.35, "Far"], ...[1, 2, 3, 4, 5, 6].map((n) => ["b", "infantry", 126.7, 37.45, "I" + n]), ...[1, 2, 3, 4].map((n) => ["b", "fighter", 126.8, 37.5, "F" + n])]);
  d = run(d, { op: "phase.next", to: "dp" }); const on = (c, ...who) => ({ op: "unit.load", id: id(d, c), ids: who.map((n) => id(d, n)) });
  bad(d, on("Craft", "I1", "I2", "I3", "I4", "I5", "I6"), "full"); bad(d, on("Craft", "Flak"), "immobile"); bad(d, on("Craft", "Far"), "load-far"); bad(d, on("Tank", "I1"), "no-hold"); bad(d, on("Craft", "F1"), "no-hold");
  bad(d, { op: "unit.load", id: id(d, "Boxer"), ids: [1, 2, 3, 4].map((n) => id(d, "F" + n)) }, "load-far");
  d = run(d, on("Craft", "Tank", "I1", "I2", "I3", "I4")); assert.equal(C.cargo(d, id(d, "Craft")).length, 5); bad(d, on("Craft", "I5"), "full"); bad(d, { op: "combat.set", units: [id(d, "I1")] }, "aboard");
  /* the craft sails south, and everybody with it */
  d = go(d, "Craft", 126.3, 36.3); assert.deepEqual([named(d, "I1").lon, named(d, "I1").lat, named(d, "I1").km], [126.3, 36.3, undefined]); assert.match(d.log[0].x, /carrying Tank, I1, I2, I3, I4$/);
  bad(d, { op: "unit.move", id: id(d, "I2"), lon: 125.6, lat: 36.3 }, "water");
  const off = go(d, "I1", 126.5, 36.35); assert.equal(named(off, "I1").on, undefined); assert.equal(C.reach(off, named(off, "I1")), 70, "getting off is free");
  const all = run(d, { op: "unit.unload", id: id(d, "Craft") }); assert.equal(C.cargo(all, id(all, "Craft")).length, 0); ["Tank", "I1", "I4"].forEach((n) => assert.ok(C.solid([named(all, n).lon, named(all, n).lat]), n)); assert.ok(C.valid(all));
  bad(all, { op: "unit.unload", id: id(all, "Craft") }, "empty"); const sunk = run(d, { op: "unit.kill", id: id(d, "Craft") }); assert.deepEqual(["Tank", "I1", "I4", "Craft"].map((n) => !!named(sunk, n)), [false, false, false, false], "everybody on board is lost with it"); assert.equal(sunk.lost.length, 6); assert.match(sunk.log[0].x, /Lost on board: Tank, I1, I2, I3, I4$/); assert.equal(C.cargo(run(sunk, { op: "undo" }), id(d, "Craft")).length, 5);
  const by = run(d, { op: "unit.remove", id: id(d, "Craft") }); assert.equal(named(by, "I1").on, undefined, "taken out by hand is no loss: the units stay");
});
/* a transport of type k with these types raised straight into it, for nothing */
const loaded = (k, ...items) => { const d = add(started(), "b", k, 1, { name: "Base" }); return run(d, { op: "unit.load", id: id(d, "Base"), items: items.map(([k, count]) => ({ k, count })), mode: "setup" }); };
const takes = (k, ...items) => { const d = loaded(k, ...items); assert.ok(C.valid(d)); return C.spaceUsed(d, named(d, "Base")); }, tooMuch = (k, ...items) => assert.throws(() => loaded(k, ...items), (e) => e.error === "full", k + " " + items);
test("a carrier has 20 spaces: helicopters take 2, fighters and close air support 4, bombers 8, transport planes 12", () => {
  assert.deepEqual(["fighter", "bomber", "airlift", "cas", "heli", "jammer"].map((k) => C.sizeIn("carrier", k)), [4, 8, 12, 4, 2, 4]); assert.equal(C.KIND.carrier.hold.n, 20);
  assert.equal(takes("carrier", ["fighter", 5]), 20); assert.equal(takes("carrier", ["heli", 10]), 20); assert.equal(takes("carrier", ["bomber", 2], ["cas", 1]), 20); assert.equal(takes("carrier", ["airlift", 1], ["bomber", 1]), 20); assert.equal(takes("carrier", ["fighter", 1], ["heli", 1]), 6);
  tooMuch("carrier", ["fighter", 6]); tooMuch("carrier", ["heli", 11]); tooMuch("carrier", ["bomber", 3]); tooMuch("carrier", ["airlift", 2]); tooMuch("carrier", ["bomber", 2], ["cas", 1], ["heli", 1]);
  assert.equal(C.sizeIn("carrier", "infantry"), 0); assert.equal(C.sizeIn("tank", "infantry"), 0);
});
test("a transport plane carries 4 troops, or 1 tank, or 1 artillery; a helicopter 2 troops, or 1 tank, or 1 artillery", () => {
  for (const [k, n] of [["airlift", 4], ["heli", 2]]) {
    for (const t of ["militia", "infantry", "mech", "special", "recon"]) { assert.equal(takes(k, [t, n]), n); tooMuch(k, [t, n + 1]); }
    for (const t of ["tank", "artillery"]) { assert.equal(takes(k, [t, 1]), n); tooMuch(k, [t, 2]); tooMuch(k, [t, 1], ["infantry", 1]); }
    tooMuch(k, ["tank", 1], ["artillery", 1]); for (const t of ["aa", "gun", "fighter", "light"]) assert.equal(C.sizeIn(k, t), 0, t);
  }
});
test("a carrier loaded under the older limit keeps its planes, but takes no more until there is space", () => {
  let d = add(loaded("carrier", ["bomber", 2]), "b", "bomber", 1, { name: "Third" }); d = add(d, "b", "heli", 1, { name: "Heli" }); named(d, "Third").on = id(d, "Base"); assert.ok(C.valid(d)); assert.equal(C.spaceUsed(d, named(d, "Base")), 24);
  const base = id(d, "Base"), heli = { op: "unit.load", id: base, ids: [id(d, "Heli")] }; bad(d, heli, "full"); const at = go(d, "Base", 125.8, 37); assert.equal(C.cargo(at, base).length, 3);
  d = run(d, { op: "unit.unload", id: base, ids: [id(d, "Third")] }); assert.equal(C.spaceUsed(run(d, heli), named(d, "Base")), 18);
});
test("units aboard hold no ground and take no city", () => {
  let d = field(started(), [["b", "landing", 127.6, 39.2, "Craft"], ["b", "infantry", 127.6, 39.2, "Marines"]]); d = C.apply(d, { op: "unit.load", id: id(d, "Craft"), ids: [id(d, "Marines")] }, ctx());
  assert.equal(C.contested(d, "Wonsan"), null); assert.equal(C.contested(run(d, { op: "unit.unload", id: id(d, "Craft") }), "Wonsan"), "b");
});

/* ---------- tokens ---------- */
test("research stops at 30 tokens a turn, and every 3 add up over the turn", () => {
  let d = deliberating(); d = run(d, { op: "research", s: "r", n: 2 }); assert.equal(d.inc.r, 120); d = run(d, { op: "research", s: "r", n: 1 }); assert.equal(d.inc.r, 121); bad(d, { op: "research", s: "r", n: 28 }, "research");
  d = run(d, { op: "research", s: "r", n: 27 }); assert.deepEqual([d.inc.r, d.tok.r], [130, 90]); bad(d, { op: "research", s: "r", n: 1 }, "research"); d = run(run(d, { op: "phase.next", to: "rp" }), { op: "phase.next", to: "dp" }); assert.equal(run(d, { op: "research", s: "r", n: 30 }).inc.r, 140);
});
test("resupply costs half the price times the strength lost, rounded up, and needs supply", () => {
  let d = field(deliberating(), [["b", "tank", 127, 37.2, "T"], ["b", "carrier", 125, 37, "Boxer"]]); d = run(d, { op: "unit.hp", id: id(d, "T"), hp: 30 }); assert.equal(C.mend(d, named(d, "T")), 3, "half a tank unit: 12 / 2 x 50%");
  d = run(d, { op: "unit.hp", id: id(d, "Boxer"), hp: 90 }); assert.equal(C.mend(d, named(d, "Boxer")), 4, "20 / 2 x 40%"); const both = run(d, { op: "unit.supply", ids: [id(d, "T"), id(d, "Boxer")] }); assert.equal(both.tok.b, 113); assert.equal(named(both, "T").hp, undefined); bad(both, { op: "unit.supply", id: id(both, "T") }, "healthy");
  let c = besieged(deliberating()); c = run(c, { op: "unit.hp", id: id(c, "Garrison"), hp: 30 }); bad(c, { op: "unit.supply", id: id(c, "Garrison") }, "no-supply");
});
test("the price of a type can change along with its numbers", () => {
  let d = run(deliberating(), { op: "power.set", k: "tank", atk: 120, hp: 60, cost: 9 }); assert.deepEqual([C.price(d, "tank"), d.power], [9, {}]); assert.equal(run(d, { op: "raise", s: "r", k: "tank", count: 2 }).tok.r, 102); assert.deepEqual(run(d, { op: "power.set", k: "tank", atk: 120, hp: 60, cost: 12 }).price, {}); assert.equal(run(d, { op: "power.set", k: "tank", atk: 90, hp: 60 }).price.tank, 9);
});

/* ---------- actions, directives, characters, summits ---------- */
const order = (d, s, t, more) => { d = run(d, Object.assign({ op: "order.add", s, t, by: "Delegate", x: "Do the thing" }, more || {})); return [d, d.orders[0].id]; };
const approved = (d, s, t) => { const [n, o] = order(d, s, t); return [run(n, { op: "order.rule", id: o, st: "yes" }), o]; };
test("press releases: 3 a Deliberation, 1 point each. Propaganda: once, 6 tokens, 3 up or 3 off the enemy", () => {
  let d = deliberating(); for (let i = 0; i < 3; i++) d = run(d, { op: "overt", do: "press", s: "r" }); assert.deepEqual([d.meter.r, d.tok.r], [83, 120]); bad(d, { op: "overt", do: "press", s: "r" }, "press-limit");
  const foe = run(d, { op: "overt", do: "prop", s: "r", on: "foe" }); assert.deepEqual([foe.meter, foe.tok.r], [{ r: 83, b: 77 }, 114]); bad(foe, { op: "overt", do: "prop", s: "r" }, "prop-limit"); assert.equal(run(d, { op: "overt", do: "prop", s: "r" }).meter.r, 86); bad(d, { op: "overt", do: "spy", s: "r" }, "kind");
  d = run(run(d, { op: "phase.next", to: "rp" }), { op: "phase.next", to: "dp" }); run(d, { op: "overt", do: "press", s: "r" });
});
test("directives are handed in, then approved, rejected or changed by a chair", () => {
  let [d, o] = order(deliberating(), "b", "own", { by: "MacArthur", x: "Land at Incheon" }); assert.deepEqual([d.orders[0].st, d.orders[0].turn], ["new", 1]);
  bad(d, { op: "order.rule", id: o, st: "mod", x: "Land at Incheon" }, "order-change"); d = run(d, { op: "order.rule", id: o, st: "mod", x: "Land at Incheon with two divisions", note: "Too many ships" });
  assert.deepEqual([d.orders[0].x, d.orders[0].mx], ["Land at Incheon", "Land at Incheon with two divisions"]); assert.match(d.log[0].x, /^Personal directive from MacArthur \(UN Joint Task Force\) approved with changes/);
  for (let i = 0; i < 12; i++) d = order(d, "b", "own", { by: "MacArthur" })[0]; assert.equal(d.orders.length, 13, "personal directives have no limit");
  bad(d, { op: "order.add", s: "b", t: "own", x: "Who?" }, "order-by"); bad(d, { op: "order.add", s: "n", t: "cab", x: "Neutral cabinet" }, "order-side"); bad(d, { op: "order.add", s: "b", t: "cab", x: " " }, "order-text"); assert.equal(order(d, "n", "own")[0].orders[0].s, "n");
  const was = d.orders.length; d = run(d, { op: "order.remove", id: o }); assert.equal(run(d, { op: "undo" }).orders.length, was); assert.ok(C.valid(d));
});
test("espionage needs an approved cabinet directive, 8 on the die, and can be done twice", () => {
  let [d, own] = approved(deliberating(), "r", "own"), go = { op: "covert", do: "spy", goal: "near", city: "Seoul" }; bad(d, { ...go, id: own }, "order-cabinet");
  let o; [d, o] = order(d, "r", "cab"); bad(d, { ...go, id: o }, "order-open"); d = run(d, { op: "order.rule", id: o, st: "yes" }); d = field(d, [["b", "tank", 127, 37.5, "Hidden"], ["b", "tank", 129, 35.3, "Away"]]);
  bad(d, { ...go, id: o, city: "Paris" }, "spy-city"); const w = run(d, { ...go, id: o }, { d20: () => 8 }); assert.match(w.orders.find((x) => x.id === o).out, /rolled 8, needed 8.*Seoul: Hidden \(tanks, 60 of 60\)$/); assert.deepEqual([w.tok.r, w.meter.r], [110, 80]);
  bad(w, { ...go, id: o }, "order-used"); assert.match(run(d, { ...go, id: o }, { d20: () => 7 }).log[0].x, /Failed, and nobody found out$/); assert.equal(run(d, { ...go, id: o, plus: 1 }, { d20: () => 7 }).orders.find((x) => x.id === o).won, true); bad(d, { ...go, id: o, plus: 4 }, "number");
  const caught = run(d, { ...go, id: o, plus: 3 }, { d20: () => 1 }); assert.deepEqual([caught.meter.r, caught.tok.r], [77, 110]);
  let e = w; [e, o] = approved(e, "r", "cab"); e = run(e, { op: "covert", do: "spy", goal: "tokens", id: o }, { d20: () => 20 }); assert.match(e.log[0].x, /has 120 tokens left, gets 120 each turn/); [e, o] = approved(e, "r", "cab"); bad(e, { ...go, id: o }, "spy-limit");
  let q; [d, q] = order(d, "b", "own", { by: "Rhee", x: "Hold the river" }); bad(d, { op: "covert", do: "spy", goal: "order", id: own }, "order-cabinet"); [d, o] = approved(d, "r", "cab"); assert.match(run(d, { op: "covert", do: "spy", goal: "order", order: q, id: o }, { d20: () => 9 }).orders.find((x) => x.id === o).out, /Rhee.*Hold the river$/);
});
test("sabotage: damages units close together, shuts a port or a route next turn, or takes 20 tokens", () => {
  let [d, o] = approved(deliberating(), "r", "own"); d = field(d, [["b", "infantry", 128.9, 35.3, "Pusan"], ["b", "infantry", 128.95, 35.3, "Pusan 2"], ["b", "infantry", 127, 37.2, "Suwon"]]); const sab = { op: "covert", do: "sab", id: o }, win = { d20: () => 10 };
  bad(d, { ...sab, goal: "units", units: [id(d, "Pusan"), id(d, "Suwon")] }, "sab-apart"); bad(d, { ...sab, goal: "units", units: [] }, "sab-units"); bad(d, { ...sab, goal: "supply", city: "Seoul" }, "sab-port");
  const hit = run(d, { ...sab, goal: "units", units: [id(d, "Pusan"), id(d, "Pusan 2")] }, win); assert.deepEqual([named(hit, "Pusan").hp, named(hit, "Pusan 2").hp, hit.tok.r], [30, 30, 106]); assert.equal(run(d, { ...sab, goal: "tokens" }, { d20: () => 1 }).meter.r, 75, "exposed");
  const next = (g) => run(run(g, { op: "phase.next", to: "rp" }), { op: "phase.next", to: "dp" }); const poor = next(run(d, { ...sab, goal: "tokens" }, win)); assert.equal(poor.tok.b, 100); assert.equal(next(poor).tok.b, 120);
  let p = ["Incheon", "Gangneung"].reduce((g, city) => run(g, { op: "city.set", city, s: "r" }), d); p = run(p, { ...sab, goal: "supply", city: "Busan" }, win); assert.deepEqual(cutNames(p), [], "not before next turn"); p = next(p); assert.ok(cutNames(p).includes("Pusan")); assert.ok(C.valid(p)); assert.deepEqual(cutNames(next(p)), []);
});
test("a sabotaged route from China only matters when the others are out of reach", () => {
  let d = field(C.initial(0), [["r", "infantry", 125.7, 39, "Guards"]]); d.closed = C.ROUTES.slice(1).map((n) => ({ s: "r", n, turn: 0 })); assert.deepEqual(cutNames(d), []); d.closed = C.ROUTES.map((n) => ({ s: "r", n, turn: 0 })); assert.deepEqual(cutNames(d), ["Guards"]);
});
test("assassination: one named person, once a day, 15 on the die, abilities off for 2 turns", () => {
  let d = run(deliberating(), { op: "person.set", s: "b", name: "MacArthur", by: "Ann", passive: "Landings cost less", active: "Raises 2 marines", win: "Reach the Yalu" }), o; const who = d.people[0].id; d = run(d, { op: "person.set", s: "r", name: "Peng", active: "x" }); [d, o] = approved(d, "r", "own");
  const kill = { op: "covert", do: "kill", id: o, who }; bad(d, { ...kill, who: "the cabinet" }, "kill-who"); bad(d, { ...kill, who: d.people[1].id }, "kill-who"); const miss = run(d, kill, { d20: () => 14 }); assert.deepEqual([miss.meter, miss.tok.r], [{ r: 75, b: 80 }, 100]);
  let w = run(d, kill, { d20: () => 15 }); assert.deepEqual([w.meter, C.offUntil(w, w.people[0])], [{ r: 80, b: 70 }, 3]); bad(w, { op: "person.use", id: who }, "person-off"); let o2; [w, o2] = approved(w, "r", "own"); bad(w, { ...kill, id: o2 }, "kill-limit");
  for (let i = 0; i < 3; i++) w = run(run(w, { op: "phase.next", to: "rp" }), { op: "phase.next", to: "dp" }); run(w, { op: "person.use", id: who }); bad(w, { ...kill, id: o2 }, "kill-limit"); w = run(run(run(w, { op: "phase.next", to: "rp" }), { op: "phase.next", to: "cp" }), { op: "phase.next", to: "day" }); run(w, { ...kill, id: o2 });
});
test("a character uses the active ability once a Deliberation, and can be neutral until they pick a side", () => {
  let d = run(started(), { op: "person.set", s: "n", name: "Nehru", active: "Calls a truce" }); const p = d.people[0].id; d = run(d, { op: "person.set", id: p, s: "b", name: "Nehru", active: "Calls a truce", win: "Peace" }); assert.match(d.log[0].x, /^Nehru joined the UN Joint Task Force$/);
  d = run(d, { op: "phase.next", to: "dp" }); d = run(d, { op: "person.use", id: p }); bad(d, { op: "person.use", id: p }, "person-used"); d = run(run(d, { op: "phase.next", to: "rp" }), { op: "phase.next", to: "dp" }); d = run(d, { op: "person.use", id: p });
  d = run(d, { op: "person.win", id: p, on: true }); assert.equal(d.people[0].won, true); bad(d, { op: "person.set", s: "b", name: "" }, "person-name"); assert.ok(C.valid(d)); assert.equal(run(d, { op: "person.remove", id: p }).people.length, 0);
});
test("a summit needs a chair's yes, at most 2 delegates a faction, and lasts 30 minutes at most", () => {
  let d = deliberating(); const who = [{ s: "r", name: "Kim" }, { s: "b", name: "Rhee" }]; bad(d, { op: "summit.ask", who: who.concat([{ s: "r", name: "Peng" }, { s: "r", name: "Mao" }]) }, "summit-seats"); bad(d, { op: "summit.ask", who: who.slice(1) }, "summit-who"); bad(d, { op: "summit.ask", who, len: 31 }, "number");
  d = run(d, { op: "summit.ask", who, about: "A truce" }); const s = d.summits[0].id; bad(d, { op: "summit.rule", id: s, st: "done" }, "decided"); assert.equal(run(d, { op: "summit.rule", id: s, st: "no" }).summits[0].st, "no"); d = run(d, { op: "summit.rule", id: s, st: "yes" }); assert.deepEqual([d.summits[0].st, d.summits[0].len, d.ph], ["yes", 30, "dp"]); d = run(d, { op: "summit.rule", id: s, st: "done" }); assert.ok(C.valid(d));
});
test("a low meter: 5 units a turn instead of 10, and personal directives roll 2 lower", () => {
  let [d, o] = approved(run(deliberating(), { op: "meter.adjust", r: -31, b: 0 }), "r", "own"); assert.equal(C.limitOf(d, "r"), 5); bad(d, { op: "raise", s: "r", k: "militia", count: 6 }, "limit-low"); run(d, { op: "raise", s: "b", k: "militia", count: 6 }); run(d, { op: "raise", s: "r", k: "militia", count: 5 });
  assert.equal(run(d, { op: "covert", do: "sab", goal: "tokens", id: o }, { d20: () => 11 }).fine.b, 0); assert.equal(run(d, { op: "covert", do: "sab", goal: "tokens", id: o }, { d20: () => 12 }).fine.b, 20); [d, o] = approved(d, "r", "cab"); assert.equal(run(d, { op: "covert", do: "sab", goal: "tokens", id: o }, { d20: () => 10 }).fine.b, 20, "a cabinet directive does not");
});
test("below 15% a chair can declare the government collapsed: the other side wins and the clock stops", () => {
  let d = deliberating(); bad(d, { op: "game.end", s: "b" }, "stable"); d = run(d, { op: "meter.adjust", b: -66 }); d = run(d, { op: "game.end", s: "b" }); assert.equal(d.over.s, "r"); assert.ok(d.paused); bad(d, { op: "phase.next", to: "rp" }, "over"); assert.ok(C.valid(d)); assert.equal(run(d, { op: "game.on" }).over, null); assert.equal(run(d, { op: "undo" }).over, null);
});
test("a game from before the full rules gets them, and damaged units keep their share", () => {
  let d = field(started(), [["b", "special", 127, 37, "SF"], ["b", "light", 130, 37, "L"], ["r", "tank", 127, 39, "T"]]); const old = JSON.parse(JSON.stringify(d)); ["rules", "sure", "price", "acts", "drafted", "labs", "fine", "closed", "orders", "people", "summits", "over"].forEach((k) => delete old[k]); old.units[0].hp = 40; old.units[1].hp = 35; old.units[2].hp = 30;
  const n = C.upgrade(old); assert.deepEqual(n.units.map((u) => u.hp), [50, 90, 30]); assert.ok(C.valid(n)); assert.equal(C.upgrade(n), n); assert.equal(old.units[0].hp, 40); assert.equal(C.valid(run(C.initial(0), { op: "admin.restore", doc: old }, { admin: true })), true);
  for (const wreck of [(x) => { x.orders = [{ id: "o1", s: "r", t: "cab" }]; }, (x) => { x.people = [{ id: "p1", s: "r", name: "<b>" }]; }, (x) => { x.price = { tank: "6" }; }, (x) => { x.acts = null; }, (x) => { x.over = { s: "x" }; }, (x) => { x.units[0].on = '"><b>'; }, (x) => { x.summits = 3; }, (x) => { x.closed = [{ s: "r" }]; }]) { const x = JSON.parse(JSON.stringify(n)); wreck(x); bad(d, { op: "admin.restore", doc: x }, "backup", { admin: true }); }
});
test("nothing of the secret pages reaches the open screen", () => {
  let [d] = order(deliberating(), "r", "own", { by: "SecretName", x: "SecretPlan" }); d = run(d, { op: "person.set", s: "b", name: "SecretName", win: "SecretWin" }); d = run(d, { op: "summit.ask", who: [{ s: "r", name: "SecretName" }, { s: "b", name: "B" }], about: "SecretTalk" });
  assert.ok(!/Secret|orders|people|summits/.test(JSON.stringify(C.viewerOf(d, 0))));
});
/* attack ranges. Units stand on one line of latitude near the 37th parallel, [side, type, km to the east] */
const apart = (list, att) => { let d = field(started(), list.map(([s, k], i) => [s, k, 129.05 + i / 100, 37.8, s + k + i])); d.units.forEach((u, i) => { delete u.on; u.lat = 36.5; u.lon = 127 + list[i][2] / 89.5; }); return run(d, { op: "combat.set", units: d.units.map((u) => u.id), att: att || "r" }); };
test("range: every type has one, and a unit only hits what is inside it", () => {
  Object.keys(C.KIND).forEach((k) => assert.ok(C.FIRE[k] > 0, k)); assert.deepEqual(["infantry", "tank", "artillery", "aa", "light", "battleship", "bomber", "carrier"].map((k) => C.FIRE[k]), [20, 20, 40, 40, 30, 50, 100, 20]);
  let f = C.fight(apart([["r", "infantry", 0], ["b", "infantry", 19]])); assert.ok(f.main.done > 0 && f.back.done > 0);
  f = C.fight(apart([["r", "artillery", 0], ["b", "infantry", 35]])); assert.ok(f.main.done > 0, "the guns reach it"); assert.deepEqual([f.back.done, f.back.far, f.D[0].out], [0, [f.D[0].id], false], "and it cannot shoot back");
  const d = apart([["r", "infantry", 0], ["b", "infantry", 25]]); f = C.fight(d); assert.deepEqual([f.main.done, f.back.done, f.A[0].out, f.D[0].out], [0, 0, true, true]); bad(d, { op: "combat.hit" }, "apart");
});
test("range: a unit too far away takes no part", () => {
  const f = C.fight(apart([["r", "infantry", 0], ["r", "bomber", 0], ["r", "bomber", 1], ["r", "militia", -150], ["b", "infantry", 10]]));
  assert.deepEqual(f.A.map((l) => l.out), [false, false, false, true]); assert.deepEqual(f.main.far, [f.A[3].id]);
});
test("range: a plane that attacks can be hit back by whatever covers its target", () => {
  let f = C.fight(apart([["r", "bomber", 0], ["r", "militia", 60], ["b", "infantry", 80], ["b", "aa", 95]]));
  assert.ok(f.back.hits.some((h) => h.from === f.D[1].id && h.to === f.A[0].id && h.mult === 2), "the anti-air is 95 km from the bomber, but 15 km from what it bombs");
  f = C.fight(apart([["r", "bomber", 0], ["r", "militia", 75], ["b", "infantry", 80], ["b", "aa", 125]])); assert.deepEqual([f.back.hits.some((h) => h.from === f.D[1].id), f.D[1].out], [false, true], "too far from the target as well");
  const d = apart([["r", "bomber", 0], ["b", "infantry", 80], ["b", "aa", 105], ["b", "aa", 135]]), u = d.units; assert.deepEqual([C.inRange(d, u[2], u.slice(0, 2)), C.inRange(d, u[3], u.slice(0, 2))], [true, false]);
});
test("range: guns are only safe behind troops the shooter can reach", () => {
  let f = C.fight(apart([["r", "tank", 0], ["b", "artillery", 15], ["b", "infantry", 90]])); assert.ok(f.main.hits.some((h) => h.to === f.D[0].id), "nobody stands in front of these guns");
  f = C.fight(apart([["r", "tank", 0], ["b", "artillery", 15], ["b", "infantry", 10]])); assert.equal(f.main.hits[0].to, f.D[1].id);
});
test("range: ships' anti-air reaches as far as anti-aircraft guns, and electronic warfare only works close by", () => {
  let f = C.fight(apart([["r", "light", 0], ["r", "infantry", 5], ["b", "bomber", 38], ["b", "infantry", 39]])); assert.ok(f.main.hits.some((h) => h.built && h.to === f.D[0].id));
  const mult = (km) => C.fight(apart([["r", "aa", 0], ["b", "bomber", 10], ["b", "jammer", km], ["b", "infantry", 12], ["b", "infantry", 13]])).main.hits.find((h) => h.mult >= 1).mult; assert.deepEqual([mult(90), mult(130)], [1, 2]);
});
test("range: chairs can change it, an undo brings it back, and a moved unit makes the estimate old", () => {
  let d = apart([["r", "infantry", 0], ["b", "infantry", 25]]); const seen = C.lineOf(d);
  d = run(d, { op: "power.set", k: "infantry", atk: 50, hp: 70, fire: 30 }); assert.deepEqual([d.fire, C.fireOf(d, "infantry"), C.fireOf(d, "tank")], [{ infantry: 30 }, 30, 20]); assert.ok(C.valid(d)); assert.ok(C.fight(d).main.done > 0);
  bad(d, { op: "combat.hit", seen }, "line-up"); assert.deepEqual(run(d, { op: "undo" }).fire, {}); assert.deepEqual(run(d, { op: "power.set", k: "infantry", atk: 50, hp: 70, fire: 20 }).fire, {}); assert.equal(C.fireOf(run(d, { op: "power.set", k: "infantry", atk: 60, hp: 70 }), "infantry"), 30, "left alone when it is not sent");
  bad(d, { op: "power.set", k: "infantry", atk: 50, hp: 70, fire: -1 }, "number"); bad(d, { op: "power.set", k: "infantry", atk: 50, hp: 70, fire: 1000 }, "number");
});
test("a game saved before units had a range opens with everything kept", () => {
  const old = add(started(), "r", "tank", 2); delete old.fire; delete old.sure; old.rules = 2; const n = C.upgrade(old); assert.ok(C.valid(n)); assert.deepEqual(n, Object.assign({}, old, { rules: 3, fire: {}, sure: { r: { sab: 0, kill: 0 }, b: { sab: 0, kill: 0 } } })); assert.equal(C.upgrade(n), n); assert.ok(C.valid(run(old, { op: "meter.adjust", r: 1, b: 0 })));
});
/* ---------- the owner's rules of 26 December 2026 ---------- */
test("a carrier has no attack of its own, whatever an older game saved for it, but keeps its anti-air", () => {
  let d = arena([["r", "carrier"], ["b", "light"], ["b", "infantry"], ["b", "bomber"]]); d.power = { carrier: [60, 120] }; assert.deepEqual(C.power(d, "carrier"), { atk: 0, hp: 120 });
  const f = C.fight(d); assert.deepEqual([f.A[0].atk, f.A[0].flak], [0, 70]); assert.ok(f.main.hits.length && f.main.hits.every((h) => h.built && h.to === f.D[2].id));
  d = run(d, { op: "power.set", k: "carrier", atk: 60, hp: 100 }); assert.deepEqual(d.power.carrier, [0, 100]); assert.match(d.log[0].x, /no attack, strength 100/); assert.ok(C.valid(d));
});
test("on the ground only anti-air hits planes", () => {
  const land = Object.keys(C.KIND).filter((k) => C.KIND[k].dom === "land"); assert.deepEqual(land.filter((k) => C.multOf(k, "planes")), ["aa", "gun"]);
  const f = C.fight(arena([["r", "bomber"], ["r", "militia"], ["b", "special"]])); assert.ok(f.main.hits.some((h) => h.from === f.A[0].id)); assert.equal(f.A[0].now, 30, "special forces cannot shoot a bomber back");
});
test("close air support loses a tenth of the attack of the strongest unit it hit, once per attack", () => {
  let f = C.fight(arena([["r", "cas"], ["r", "militia"], ["b", "special"]])); assert.equal(f.A[0].now, 42, "75 x 10%, rounded up"); assert.deepEqual(f.back.hits.filter((h) => h.ground).map((h) => [h.from, h.to, h.dmg]), [[f.D[0].id, f.A[0].id, 8]]);
  /* 144 of damage: the 40 of the militia, then on to the tanks. Only the tanks count */
  f = C.fight(arena([["r", "cas"], ["r", "aa"], ["b", "militia"], ["b", "tank"]])); assert.deepEqual(f.main.hits.filter((h) => h.from === f.A[0].id).map((h) => h.to), [f.D[0].id, f.D[1].id]); assert.equal(f.A[0].now, 38, "120 x 10%, not 20 and 120 together");
  /* anti-air still shoots it down on top, and it pays when it strikes back too */
  f = C.fight(arena([["r", "cas"], ["r", "militia"], ["b", "infantry"], ["b", "aa"]])); assert.equal(f.A[0].now, 14, "50 less 40 x 10%, and half of 40 x 2 x 80% from the anti-air it destroyed");
  f = C.fight(arena([["r", "infantry"], ["b", "cas"], ["b", "militia"]])); assert.equal(f.D[0].now, 46); assert.ok(f.main.hits.some((h) => h.ground)); assert.equal(f.main.done, f.D.reduce((t, l) => t + l.was - l.now, 0));
  /* one that finds nobody to hit pays nothing */
  f = C.fight(arena([["r", "cas"], ["r", "aa"], ["b", "sub"], ["b", "bomber"]])); assert.ok(!f.back.hits.some((h) => h.ground)); assert.equal(f.A[0].now, 50);
  const d = arena([["r", "cas"], ["r", "militia"], ["b", "special"]]), n = run(d, { op: "combat.hit" }); assert.equal(n.units.find((u) => u.k === "cas").hp, 42);
});
test("whatever is on board a destroyed transport is lost with it, ticked planes included", () => {
  let d = field(started(), [["b", "carrier", 130.5, 37.8, "Boxer"], ["b", "fighter", 130.5, 37.8, "F1"], ["b", "bomber", 130.5, 37.8, "B1"], ["r", "sub", 130.52, 37.8, "S1"], ["r", "sub", 130.52, 37.8, "S2"]]);
  d = run(d, { op: "unit.load", id: id(d, "Boxer"), ids: [id(d, "F1"), id(d, "B1")] }); d = run(d, { op: "unit.hp", id: id(d, "Boxer"), hp: 60 }); const seen = C.lineOf(run(d, { op: "combat.set", units: ["S1", "S2", "Boxer", "F1"].map((n) => id(d, n)) }));
  d = run(d, { op: "combat.set", units: ["S1", "S2", "Boxer", "F1"].map((n) => id(d, n)) }); const f = C.fight(d);
  assert.deepEqual(f.D.map((l) => [l.name, l.now, l.with]), [["Boxer", 0, null], ["F1", 0, "Boxer"]]); assert.deepEqual(f.sunk.map((l) => [l.name, l.with]), [["B1", "Boxer"]]);
  bad(run(d, { op: "unit.unload", id: id(d, "Boxer"), ids: [id(d, "B1")] }), { op: "combat.hit", seen }, "line-up");
  const n = run(d, { op: "combat.hit", seen }); assert.deepEqual(n.units.map((u) => u.name), ["S1", "S2"]); assert.deepEqual(n.lost.map((u) => u.name).sort(), ["B1", "Boxer", "F1"]); assert.match(n.log[0].x, /Lost on board: B1\. Now in sight: S1$/); assert.ok(C.valid(n));
  assert.equal(run(n, { op: "undo" }).units.length, 5);
});
test("near a unit you cannot hurt is not in range: submarines out of reach of a carrier, with its bombers next to it", () => {
  const d = apart([["b", "sub", 0], ["b", "sub", 1], ["r", "carrier", 90], ["r", "bomber", 89]], "b"), f = C.fight(d); assert.deepEqual([f.main.done, f.back.done], [0, 0]);
  assert.ok(f.A.concat(f.D).every((l) => l.out)); assert.deepEqual(f.A[0].why.t, "far"); assert.equal(f.A[0].why.far, 30); assert.deepEqual([f.D[0].why.t, f.D[1].why.t], ["none", "hid"]); bad(d, { op: "combat.hit" }, "apart");
  const g = C.fight(apart([["b", "sub", 0], ["b", "sub", 1], ["r", "carrier", 25], ["r", "bomber", 24]], "b")); assert.equal(g.main.done, 150, "200 x 1.5 x 80% each, and the carrier has 150"); assert.equal(g.D[1].now, 30);
});
test("a transport is loaded as it is raised: new units and waiting ones, for the usual tokens and limit", () => {
  let d = deliberating(); d = run(d, { op: "raise", s: "b", k: "landing", name: "Craft" }); d = add(d, "b", "infantry", 1, { name: "Old" }); d = add(d, "b", "infantry", 1, { name: "Ashore" }); d = go(d, "Ashore", 127.4, 36.35); const c = id(d, "Craft"), load = (o) => Object.assign({ op: "unit.load", id: c }, o);
  bad(d, load({}), "units"); bad(d, load({ items: [{ k: "infantry", count: 6 }] }), "full"); bad(d, load({ items: [{ k: "fighter", count: 1 }] }), "no-hold"); bad(d, load({ items: [{ k: "aa", count: 1 }] }), "immobile"); bad(d, load({ items: [{ k: "militia", count: 20 }], mode: "conscription" }), "mode"); bad(d, load({ ids: [id(d, "Ashore")] }), "load-first");
  const was = d.tok.b, n = run(d, load({ ids: [id(d, "Old")], items: [{ k: "tank", count: 1 }, { k: "infantry", count: 2 }], mode: "buy" }));
  assert.deepEqual([was - n.tok.b, n.raised.b - d.raised.b, C.cargo(n, c).length], [20, 3, 4]); assert.ok(C.cargo(n, c).every((u) => u.lon == null)); assert.ok(C.valid(n)); assert.deepEqual(run(n, { op: "undo" }).units, d.units);
  const at = go(n, "Craft", 126.3, 36.3); assert.ok(C.cargo(at, c).length === 4 && C.cargo(at, c).every((u) => u.lon === 126.3)); assert.ok(C.valid(at));
  const off = run(n, { op: "unit.unload", id: c, ids: [id(n, "Old")] }); assert.equal(C.cargo(off, c).length, 3); assert.equal(named(off, "Old").lon, undefined);
  let poor = d; poor.tok.b = 5; bad(poor, load({ items: [{ k: "tank", count: 1 }] }), "tokens"); poor.tok.b = 100; poor.raised.b = 10; bad(poor, load({ items: [{ k: "tank", count: 1 }] }), "limit");
  let s = add(add(started(), "b", "carrier", 1, { name: "Boxer" }), "b", "airlift", 1, { name: "Lift" }); s = run(s, { op: "unit.load", id: id(s, "Boxer"), ids: [id(s, "Lift")] }); bad(s, { op: "unit.load", id: id(s, "Lift"), items: [{ k: "infantry", count: 1 }], mode: "setup" }, "no-hold");
});
/* ---------- delegates ---------- */
/* a game in Deliberation with one character for each side, each tied to an account */
function played() {
  let d = started(); [["r", "Kim"], ["r", "Peng"], ["b", "Mac"], ["n", "Nehru"]].forEach(([s, name]) => { d = run(d, { op: "person.set", s, name, win: "secret of " + name, passive: "p", active: "a", each: "day" }); });
  const id = (n) => d.people.find((p) => p.name === n).id;
  [["kim", "Kim"], ["peng", "Peng"], ["mac", "Mac"], ["nehru", "Nehru"]].forEach(([u, n]) => { d = run(d, { op: "person.link", u, id: id(n) }, { admin: true }); });
  return run(d, { op: "phase.next", to: "dp" });
}
const send = (d, u, a) => C.applyFor(d, a, { u, now: (clock += 5000) }), refused = (d, u, a, code) => assert.throws(() => send(d, u, a), (e) => e.error === code);

test("delegates: only an administrator ties an account to a character, one account each", () => {
  let d = played(); const kim = d.people.find((p) => p.name === "Kim").id; assert.ok(C.valid(d));
  bad(d, { op: "person.link", u: "x1", id: "" }, "forbidden"); bad(d, { op: "person.link", u: "x1", id: kim }, "person-taken", { admin: true }); bad(d, { op: "person.link", u: "__proto__", id: kim }, "username", { admin: true });
  const before = d.links; d = run(d, { op: "undo" }); assert.deepEqual(d.links, before, "undo never moves a character to another account");
  d = run(d, { op: "person.link", u: "kim", id: "" }, { admin: true }); assert.equal(C.personOf(d, "kim"), null); refused(d, "kim", { op: "order.add", t: "own", x: "hi" }, "no-person"); assert.equal(C.delegateOf(d, "kim", 1).me, null);
  assert.equal(C.personOf(d, "constructor"), null);
});
test("delegates: a directive carries the sender's own side and name, whatever was sent", () => {
  const d = send(played(), "kim", { op: "order.add", s: "b", by: "Mac", t: "own", x: "Attack at dawn" }), o = d.orders[0];
  assert.deepEqual([o.s, o.by, o.st, C.personOf(d, "kim").id === o.who], ["r", "Kim", "new", true]); assert.ok(C.valid(d));
  refused(d, "nehru", { op: "order.add", t: "cab", x: "x" }, "order-side");
});
test("delegates: nothing else gets through, not even as a chair's change", () => {
  const d = played(); for (const op of ["order.rule", "order.remove", "raise", "meter.adjust", "undo", "phase.next", "person.set", "person.link", "unit.move", "restore", "covert", "", "__proto__"]) refused(d, "kim", { op, st: "yes" }, "forbidden");
  assert.throws(() => run(d, { op: "troops.ask", k: "infantry", n: 1 }), (e) => e.error === "forbidden");
});
test("delegates: troops cost nothing until a chair approves, and then only once", () => {
  let d = send(played(), "kim", { op: "troops.ask", k: "infantry", n: 3, why: "For Seoul" }); const id = d.orders[0].id; assert.deepEqual([d.tok.r, d.units.length, d.raised.r], [120, 0, 0]); assert.ok(C.valid(d));
  const y = run(d, { op: "order.rule", id, st: "yes" }); assert.deepEqual([y.tok.r, y.units.length, y.raised.r, y.units[0].s], [108, 3, 3, "r"]); assert.ok(C.valid(y));
  bad(y, { op: "order.rule", id, st: "new" }, "order-raised"); bad(y, { op: "order.rule", id, st: "yes" }, "order-raised"); bad(d, { op: "order.rule", id, st: "mod", x: "other" }, "kind");
  const back = run(y, { op: "undo" }); assert.deepEqual([back.tok.r, back.units.length, back.orders[0].st], [120, 0, "new"]); assert.ok(C.valid(back));
  const n = run(d, { op: "order.rule", id, st: "no", note: "Too many" }); assert.deepEqual([n.tok.r, n.units.length], [120, 0]);
  refused(d, "nehru", { op: "troops.ask", k: "infantry", n: 1 }, "no-side"); refused(d, "kim", { op: "troops.ask", k: "infantry", n: 11 }, "limit"); refused(d, "kim", { op: "troops.ask", k: "constructor", n: 1 }, "kind"); refused(d, "kim", { op: "troops.ask", k: "infantry", n: -1 }, "number");
});
test("delegates: approving troops checks the tokens and the limit again", () => {
  let d = send(played(), "kim", { op: "troops.ask", k: "infantry", n: 6 }); d = send(d, "peng", { op: "troops.ask", k: "infantry", n: 6 });
  d = run(d, { op: "order.rule", id: d.orders[1].id, st: "yes" }); bad(d, { op: "order.rule", id: d.orders[0].id, st: "yes" }, "limit"); assert.equal(d.units.length, 6);
});
test("delegates: research counts at once, for their own side, only in a Deliberation", () => {
  let d = send(played(), "kim", { op: "research", s: "b", n: 6 }); assert.deepEqual([d.tok, d.labs], [{ r: 114, b: 120 }, { r: 6, b: 0 }]); assert.match(d.log[0].x, /by Kim/); refused(d, "peng", { op: "research", n: 27 }, "research"); refused(d, "nehru", { op: "research", n: 3 }, "no-side");
  assert.equal(run(d, { op: "undo" }).labs.r, 0, "a chair can take it back"); d = run(d, { op: "phase.next", to: "rp" }); refused(d, "kim", { op: "research", n: 3 }, "research-phase");
});
test("delegates: what they send leaves the chairs' Undo alone, and survives it", () => {
  let d = run(played(), { op: "meter.adjust", r: 5, b: 0 }); const k = d.undo[0].k; d = send(d, "kim", { op: "order.add", t: "own", x: "One" }); assert.equal(d.undo[0].k, k);
  d = run(d, { op: "undo" }); assert.deepEqual([d.meter.r, d.orders.length], [80, 1]);
});
test("delegates: at most 30 of their requests wait at a time", () => {
  let d = played(); for (let i = 0; i < 30; i++) d = send(d, "kim", { op: "order.add", t: "own", x: "n" + i }); refused(d, "kim", { op: "order.add", t: "own", x: "more" }, "order-wait"); assert.equal(send(d, "peng", { op: "order.add", t: "own", x: "ok" }).orders.length, 31);
  assert.equal(send(run(d, { op: "order.rule", id: d.orders[0].id, st: "no" }), "kim", { op: "order.add", t: "own", x: "now" }).orders.length, 31);
});
test("delegates: they see their own character and side, and nothing secret about anyone else", () => {
  let d = add(played(), "b", "tank", 2, { name: "Pershing" }); d = send(d, "mac", { op: "order.add", t: "own", x: "UN plan" }); d = send(d, "peng", { op: "order.add", t: "own", x: "private Peng" }); d = send(d, "peng", { op: "order.add", t: "cab", x: "shared cabinet" }); d = run(d, { op: "order.add", s: "b", t: "cab", x: "UN cabinet" }); d = send(d, "kim", { op: "order.add", t: "own", x: "mine" });
  const v = C.delegateOf(d, "kim", 5), text = JSON.stringify(v); assert.equal(v.me.win, "secret of Kim"); assert.deepEqual(v.orders.map((o) => [o.x, o.mine]), [["mine", true], ["shared cabinet", false]]);
  for (const w of ["secret of Mac", "secret of Peng", "Pershing", "UN plan", "private Peng", "UN cabinet", "links", "log", "undo", "won", "lon", "ground"]) assert.ok(!text.includes('"' + w + '"') && !text.includes(w + " "), w); assert.ok(!/Pershing|secret of (Mac|Peng)|UN plan/.test(text));
  assert.equal(C.delegateOf(d, "nehru", 5).side, null); assert.ok(!JSON.stringify(C.viewerOf(d, 5)).includes("links"));
});
test("a game saved before delegates had accounts opens with everything kept", () => {
  const old = add(started(), "r", "tank", 2); delete old.links; delete old.sure; old.rules = 2; const n = C.upgrade(old); assert.ok(C.valid(n)); assert.deepEqual(n, Object.assign({}, old, { rules: 3, links: {}, sure: { r: { sab: 0, kill: 0 }, b: { sab: 0, kill: 0 } } }));
});

/* ---------- the Military Resources Booklets ---------- */
const BOOK = require("../api/_booklet.js"), entry = (id) => BOOK.r.concat(BOOK.b).find((e) => e.id === id), withBook = (o) => Object.assign({ book: BOOK }, o || {});
/* special forces called name that already have the specialization t, on the map unless the place is left out */
const trained = (d, s, t, name, lon, lat) => { d = lon == null ? add(d, s, "special", 1, { name }) : field(d, [[s, "special", lon, lat, name]]); d.tok[s] = 500; return run(d, { op: "sf.make", id: id(d, name), t }, withBook()); };
const useIt = (d, name, a, o) => run(d, Object.assign({ op: "sf.use", id: id(d, name) }, a), withBook(o)), noUse = (d, name, a, code) => assert.throws(() => useIt(d, name, a), (e) => e.error === code, code);
const gone = (d, ...names) => names.map((n) => !named(d, n));

test("booklets: anti-air and fighters only hit planes, bombers everything but planes", () => {
  const hits = (k) => C.CLS.filter((c) => C.multOf(k, c)); assert.deepEqual([hits("aa"), hits("gun"), hits("fighter")], [["planes"], ["planes"], ["planes"]]); assert.deepEqual(hits("bomber"), C.CLS.filter((c) => c !== "planes"));
  const f = C.fight(arena([["r", "aa"], ["r", "gun"], ["r", "fighter"], ["b", "infantry"], ["b", "light"]])); assert.equal(f.main.done, 0); assert.deepEqual(f.A.map((l) => l.why.t), ["match", "match", "match"]);
});
test("booklets: a submerged submarine cannot be attacked, and comes up when it attacks", () => {
  let d = apart([["r", "sub", 0], ["b", "light", 20], ["b", "bomber", 21]]); let f = C.fight(d); assert.deepEqual([f.main.done, f.back.done, f.D[0].why.t, f.D[1].why.t], [180, 0, "hid", "hid"]);
  /* what it could hit is under water right next to it, and what it can see is out of range: the submarine is the reason worth telling */
  { const e = apart([["r", "sub", 0], ["r", "light", 200], ["b", "light", 20]]), g = C.fight(e); assert.equal(g.D[0].why.t, "hid"); }
  const sub = d.units[0].id, seen = C.lineOf(d); bad(d, { op: "sub.up", id: d.units[1].id, on: true }, "kind");
  d = run(d, { op: "sub.up", id: sub, on: true }); assert.match(d.log[0].x, /came to the surface$/); bad(d, { op: "combat.hit", seen }, "line-up"); f = C.fight(d); assert.ok(f.back.done > 0, "on the surface it is a target for destroyers and bombers"); assert.ok(C.valid(d));
  d = run(d, { op: "sub.up", id: sub, on: false }); assert.equal(d.units[0].up, undefined); d = run(d, { op: "combat.hit" }); assert.equal(d.units[0].up, 1, "it gave itself away"); assert.match(d.log[0].x, /Now in sight/);
  const later = run(run(d, { op: "phase.next", to: "dp" }), { op: "phase.next", to: "rp" }); assert.equal(later.units[0].up, undefined, "down again at the next Deliberation"); assert.equal(run(d, { op: "undo" }).units[0].up, undefined);
  /* nobody joins a battle against it, and no saboteur finds it */
  let [g, o] = approved(field(deliberating(), [["r", "sub", 130, 37.8, "S"]]), "b", "own"); bad(g, { op: "covert", do: "sab", id: o, goal: "units", units: [id(g, "S")] }, "hidden");
  const near = run(apart([["b", "light", 0], ["r", "sub", 10]], "b"), { op: "combat.set", clear: true }); assert.deepEqual(run(near, { op: "combat.set", units: [near.units[0].id], att: "b" }).combat.u, [near.units[0].id]);
});
test("booklets: at most 6 special forces a side on the map, specialized ones included", () => {
  let d = add(started(), "b", "special", 8, { name: "SF" }); const ids = d.units.map((u) => u.id); d = run(d, { op: "unit.move", ids: ids.slice(0, 6), lon: 127.4, lat: 36.35 }); assert.equal(C.sfOut(d, "b"), 6);
  const more = { op: "unit.move", id: ids[6], lon: 127.4, lat: 36.35 }; bad(d, more, "sf-cap"); bad(d, Object.assign({ force: true }, more), "sf-cap"); const over = run(d, Object.assign({ force: true }, more), { admin: true }); assert.equal(C.sfOut(over, "b"), 7, "only the administrator goes past it");
  run(over, { op: "unit.move", id: ids[0], lon: 127.3, lat: 36.35 }); run(over, { op: "meter.adjust", r: 1, b: 0 }); bad(over, { op: "unit.move", id: ids[7], lon: 127.4, lat: 36.35 }, "sf-cap");
  d = run(d, { op: "unit.kill", id: ids[0] }); assert.equal(C.sfOut(run(d, more), "b"), 6, "a lost one makes room"); run(add(d, "r", "special", 1, { name: "Other" }), more);
});
test("booklets: special forces take one specialization for good, for its tokens", () => {
  let d = field(deliberating(), [["r", "special", 127, 38.6, "SF"], ["r", "infantry", 127, 38.6, "Inf"]]); const make = (n, t, o) => run(d, { op: "sf.make", id: id(d, n), t }, withBook(o)), no = (n, t, code) => assert.throws(() => make(n, t), (e) => e.error === code, code);
  no("Inf", "vdv", "sf-kind"); no("SF", "sac", "sf-type"); no("SF", "constructor", "sf-type"); bad(d, { op: "sf.make", id: id(d, "SF"), t: "vdv" }, "sf-type"); noUse(d, "SF", {}, "sf-none"); d.tok.r = 24; no("SF", "vdv", "tokens"); d.tok.r = 60;
  d = make("SF", "vdv"); assert.deepEqual([d.tok.r, d.raised.r, named(d, "SF").sf], [35, 0, { t: "vdv" }]); assert.match(d.log[0].x, /SF specialized as Blue Beret for 25 tokens$/); no("SF", "zaslon", "sf-done"); assert.ok(C.valid(d)); assert.equal(named(run(d, { op: "undo" }), "SF").sf, undefined);
  assert.deepEqual(BOOK.r.map((e) => e.cost), [25, 30, 30, 35, 50]); assert.deepEqual(BOOK.b.map((e) => e.cost), [40, 30, 30, 30, 50]);
  noUse(trained(started(), "r", "vdv", "Early", 127, 38.6), "Early", { lon: 127, lat: 38 }, "sf-early");
});
test("booklets: Blue Berets drop anywhere on land with up to 2 tank units, once", () => {
  let d = trained(deliberating(), "r", "vdv", "VDV"); d = add(add(d, "r", "tank", 3, { name: "T" }), "b", "tank", 1, { name: "Foe" }); const t = (...n) => n.map((x) => id(d, x));
  noUse(d, "VDV", { lon: 127.9, lat: 36.8, ids: t("T 1", "T 2", "T 3") }, "sf-count"); noUse(d, "VDV", { lon: 127.9, lat: 36.8, ids: t("Foe") }, "sf-target"); noUse(d, "VDV", { lon: 125, lat: 36 }, "sf-land"); noUse(d, "VDV", {}, "place");
  const n = useIt(d, "VDV", { lon: 127.9, lat: 36.8, ids: t("T 1", "T 2") }); assert.deepEqual(["VDV", "T 1", "T 2", "T 3"].map((x) => !!C.stateOf && C.stateOf(n, named(n, x))), ["map", "map", "map", "wait"]); assert.equal(holds(n, 127.9, 36.8), "r"); assert.equal(named(n, "T 1").km, undefined, "it takes none of the range"); assert.ok(C.valid(n));
  noUse(n, "VDV", { lon: 127.9, lat: 36.8 }, "sf-used"); assert.deepEqual(run(n, { op: "undo" }).units, d.units); useIt(d, "VDV", { lon: 127.9, lat: 36.8 });
  let full = add(d, "r", "special", 6, { name: "More" }); full = run(full, { op: "unit.move", ids: full.units.filter((u) => /More/.test(u.name)).map((u) => u.id), lon: 125.8, lat: 39 }); noUse(full, "VDV", { lon: 127.9, lat: 36.8 }, "sf-cap");
});
test("booklets: Combat Swimmers steal one ship, never a carrier or a battleship", () => {
  let d = trained(deliberating(), "r", "swimmer", "Dolphin", 127.5, 39.2); d = field(d, [["b", "carrier", 130, 37, "Boxer"], ["b", "battleship", 130, 37, "Missouri"], ["b", "landing", 130, 37, "Craft"], ["b", "sub", 130, 37, "Sub"], ["r", "light", 130, 38, "Craft"]]); d = run(d, { op: "unit.load", id: id(d, "Craft"), ids: [], items: [{ k: "infantry", count: 1 }], mode: "setup" }); const craft = d.units.find((u) => u.k === "landing").id;
  for (const n of ["Boxer", "Missouri", "Sub"]) noUse(d, "Dolphin", { ids: [id(d, n)] }, "sf-target"); noUse(d, "Dolphin", {}, "sf-count");
  d = run(d, { op: "combat.set", units: [craft] }); const n = useIt(d, "Dolphin", { ids: [craft] }), q = n.units.find((u) => u.id === craft); assert.deepEqual([q.s, q.name, n.combat.u, n.lost.length], ["r", "Craft 2", [], 1]); assert.match(n.log[0].x, /stole Craft, now Craft 2. Lost on board: Infantry 1$/); assert.ok(C.valid(n)); assert.equal(run(n, { op: "undo" }).units.find((u) => u.id === craft).s, "b");
});
test("booklets: Unit 124 switches off enemy anti-air within 120 km for one round, ships included", () => {
  let d = field(deliberating(), [["b", "aa", 127, 37.5, "Flak"], ["b", "gun", 129, 35.2, "Far flak"], ["b", "light", 126.4, 37.3, "Ship"], ["b", "infantry", 127, 37.5, "Foot"], ["r", "aa", 126.6, 38, "Own"], ["r", "bomber", 127, 38.1, "B1"]]); d = trained(d, "r", "u124", "U124");
  noUse(d, "U124", { city: "Pyongyang" }, "sf-city"); noUse(d, "U124", { city: "constructor" }, "sf-city"); noUse(d, "U124", {}, "sf-city"); const was = C.fight(run(d, { op: "combat.set", units: ["B1", "Foot", "Flak", "Ship"].map((n) => id(d, n)) })); assert.ok(was.back.done > 0);
  d = useIt(d, "U124", { city: "Seoul" }); assert.deepEqual(d.units.filter((u) => u.mute).map((u) => u.name), ["Flak", "Ship"]); assert.ok(C.km([named(d, "U124").lon, named(d, "U124").lat], SEOUL) < 20); assert.match(d.log[0].x, /switched off the anti-air of Flak, Ship through turn 1$/);
  const f = C.fight(run(d, { op: "combat.set", units: ["B1", "Foot", "Flak", "Ship"].map((n) => id(d, n)) })); assert.equal(f.back.done, 0); assert.equal(f.D.find((l) => l.name === "Flak").why.t, "mute"); assert.ok(C.valid(d));
  d = run(run(d, { op: "phase.next", to: "rp" }), { op: "phase.next", to: "dp" }); assert.ok(!d.units.some((u) => u.mute), "one round");
});
test("booklets: Voluntold brings 10 militia for free, outside the 10 a turn", () => {
  let d = trained(deliberating(), "r", "voluntold", "Truck", 127, 38.6); d = run(d, { op: "raise", s: "r", k: "militia", count: 10 }); const tok = d.tok.r, n = useIt(d, "Truck"); const fresh = n.units.filter((u) => u.k === "militia" && u.lon != null);
  assert.deepEqual([fresh.length, n.tok.r, n.raised.r], [10, tok, 10]); assert.ok(fresh.every((u) => C.solid([u.lon, u.lat]) && C.km([u.lon, u.lat], [127, 38.6]) < 60)); assert.match(n.log[0].x, /called up 10 militia/); assert.ok(C.valid(n)); noUse(trained(deliberating(), "r", "voluntold", "Truck"), "Truck", {}, "unplaced");
});
test("booklets: Zaslon trains 5 units for good and makes one sabotage certain", () => {
  let d = field(deliberating(), [["r", "infantry", 127, 38.6, "A"], ["r", "airlift", 127, 38.6, "Lift"], ["b", "infantry", 127.4, 36.3, "Foe"]]); d = add(d, "r", "tank", 5, { name: "T" }); d = run(d, { op: "unit.hp", id: id(d, "A"), hp: 30 }); d = trained(d, "r", "zaslon", "Suits", 127, 38.7); const pick = (...n) => ({ ids: n.map((x) => id(d, x)) });
  noUse(d, "Suits", pick("A", "Lift", "T 1", "T 2", "T 3", "T 4"), "sf-count"); noUse(d, "Suits", pick("Foe"), "sf-target"); noUse(d, "Suits", pick("Suits"), "sf-target");
  d = useIt(d, "Suits", pick("A", "Lift", "T 1")); const v = (n) => [C.mightOf(d, named(d, n)), C.fullOf(d, named(d, n)), C.hpOf(d, named(d, n))]; assert.deepEqual([v("A"), v("Lift"), v("T 1"), v("T 2")], [[60, 80, 50], [0, 70, 70], [145, 80, 80], [120, 60, 60]]); assert.deepEqual(d.sure.r, { sab: 1, kill: 0 }); assert.ok(C.valid(d));
  assert.equal(named(run(d, { op: "unit.hp", id: id(d, "A"), hp: 80 }), "A").hp, undefined); bad(d, { op: "unit.hp", id: id(d, "T 2"), hp: 61 }, "number"); const p = run(d, { op: "power.set", k: "infantry", atk: 35, hp: 120 }); assert.equal(C.hpOf(p, named(p, "A")), 88, "50 of 80, now of 140");
  /* the sabotage does not roll, keeps its cost, and is gone once used. Whoever trained it may be lost by then */
  d = run(d, { op: "unit.kill", id: id(d, "Suits") }); let [g, o] = approved(d, "r", "own"); const sab = { op: "covert", do: "sab", id: o, sure: true, goal: "units", units: [id(g, "Foe")] }, tok = g.tok.r, n = run(g, sab, { d20: () => 1 }); assert.deepEqual([named(n, "Foe").hp, n.tok.r, n.sure.r.sab, n.meter.r], [30, tok - C.ACTS.sab.cost, 0, 80]); assert.match(n.log[0].x + n.orders[0].out, /certain/);
  const [h, o2] = approved(deliberating(), "r", "own"); bad(h, { op: "covert", do: "sab", id: o2, sure: true, goal: "tokens" }, "no-sure"); assert.equal(run(n, { op: "undo" }).sure.r.sab, 1);
});
test("booklets: Rangers can do nothing for a round, then destroy every ground unit within 50 km, their own side and themselves too", () => {
  let d = field(deliberating(), [["r", "infantry", 127.4, 38.7, "Near"], ["r", "tank", 127.4, 39.6, "Far"], ["b", "infantry", 127.3, 38.6, "Ally"], ["r", "fighter", 127.4, 38.7, "Plane"], ["r", "landing", 127.6, 39.2, "Craft"]]); d = trained(d, "b", "ranger", "Nuke"); const at = { lon: 127.4, lat: 38.7 };
  assert.equal(named(d, "Nuke").out, 1); assert.match(d.log[0].x, /can do nothing through turn 1$/); noUse(d, "Nuke", at, "sf-out"); d = run(run(d, { op: "phase.next", to: "rp" }), { op: "phase.next", to: "dp" }); noUse(d, "Nuke", { lon: 125, lat: 36 }, "sf-land");
  const n = useIt(d, "Nuke", at); assert.deepEqual(gone(n, "Near", "Ally", "Nuke", "Far", "Plane", "Craft"), [true, true, true, false, false, false]); assert.equal(n.lost.length, 3); assert.ok(C.valid(n)); assert.equal(run(n, { op: "undo" }).units.length, d.units.length);
  const on = trained(react(field(deliberating(), [])), "b", "ranger", "Late"); assert.equal(named(on, "Late").out, on.turn + 1, "specialized in a Reaction, it sits out the next turn");
});
test("booklets: Marines take up to 4 ground units with them, Unit 684 two from inside a hostile city", () => {
  let d = field(deliberating(), [["r", "infantry", 127, 38.7, "A"], ["r", "tank", 127, 39.6, "B"], ["r", "gun", 125.8, 39, "C"], ["r", "militia", 127.4, 39.1, "D"], ["r", "recon", 127.4, 39.1, "E"], ["r", "light", 128, 39.4, "Ship"]]); d = trained(d, "b", "marines", "Recon", 127, 37.3); d = trained(d, "b", "u684", "U684"); const pick = (...n) => ({ ids: n.map((x) => id(d, x)) });
  noUse(d, "Recon", pick("A", "B", "C", "D", "E"), "sf-count"); noUse(d, "Recon", pick("Ship"), "sf-target"); let n = useIt(d, "Recon", pick("A", "B", "C", "D")); assert.deepEqual(gone(n, "A", "B", "C", "D", "Recon", "E"), [true, true, true, true, true, false]); assert.match(n.log[0].x, /Recon did not come back$/);
  noUse(d, "U684", Object.assign({ city: "Busan" }, pick("A")), "sf-city"); noUse(d, "U684", pick("A"), "sf-city"); noUse(d, "U684", Object.assign({ city: "Pyongyang" }, pick("A", "B", "C")), "sf-count"); n = useIt(d, "U684", Object.assign({ city: "Pyongyang" }, pick("A", "C"))); assert.deepEqual(gone(n, "A", "C", "U684"), [true, true, false]); assert.ok(C.km([named(n, "U684").lon, named(n, "U684").lat], [125.75, 39.03]) < 25); assert.ok(C.valid(n));
});
test("booklets: Z Special blows up one ship within 200 km, carriers included, with everybody on board", () => {
  let d = field(deliberating(), [["r", "carrier", 129, 39.5, "Big"], ["r", "light", 124.4, 38.6, "Far"], ["r", "sub", 129, 39.4, "Deep"]]); d = run(d, { op: "unit.load", id: id(d, "Big"), items: [{ k: "fighter", count: 2 }], mode: "setup" }); d = trained(d, "b", "zunit", "Canoe", 128.4, 38.3); const pick = (n) => ({ ids: [id(d, n)] });
  noUse(d, "Canoe", pick("Far"), "sf-target"); noUse(d, "Canoe", pick("Deep"), "sf-target"); assert.deepEqual(C.marksOf(d, named(d, "Canoe"), entry("zunit")).map((u) => u.name), ["Big"]); const n = useIt(d, "Canoe", pick("Big")); assert.deepEqual([n.lost.length, !!named(n, "Canoe")], [3, true]); assert.match(n.log[0].x, /Lost on board/);
});
test("booklets: the Special Activities Center hides, switches off 4 units and makes one assassination certain", () => {
  let d = field(deliberating(), [["r", "infantry", 127.2, 37.75, "A"], ["r", "aa", 127.2, 37.75, "Flak"], ["b", "infantry", 127.1, 37.65, "Own"]]); d = trained(d, "b", "sac", "Clerk", 127.1, 37.65); d = run(d, { op: "person.set", s: "r", name: "General" }); const pick = (...n) => ({ ids: n.map((x) => id(d, x)) }), clerk = () => named(d, "Clerk");
  assert.ok(C.ghost(clerk())); let [g, o] = approved(d, "r", "own"); bad(g, { op: "covert", do: "sab", id: o, goal: "units", units: [id(g, "Clerk")] }, "hidden"); let c = run(d, { op: "combat.set", units: pick("A", "Clerk").ids, att: "r" }), f = C.fight(c); assert.equal(f.main.done, 0); assert.equal(f.A[0].why.t, "hid"); assert.ok(f.back.done > 0);
  const hit = run(c, { op: "combat.hit" }); assert.ok(!C.ghost(named(hit, "Clerk")), "it showed itself by shooting back"); assert.ok(C.valid(hit)); assert.match(hit.log[0].x, /Now in sight: Clerk$/);
  noUse(d, "Clerk", pick("Own"), "sf-target"); d = useIt(d, "Clerk", pick("A", "Flak")); assert.deepEqual([d.sure.b.kill, C.attackOf(d, named(d, "A")), C.ghost(clerk())], [1, 0, true]); bad(d, { op: "unit.move", id: id(d, "A"), lon: 127.2, lat: 37.8 }, "out"); f = C.fight(run(d, { op: "combat.set", units: pick("A", "Own").ids, att: "b" })); assert.equal(f.D[0].why.t, "out"); assert.ok(f.main.done > 0, "but it can still be hit");
  let [h, o2] = approved(d, "b", "own"); h.tok.b = 200; const n = run(h, { op: "covert", do: "kill", id: o2, who: h.people[0].id, sure: true }, { d20: () => 1 }); assert.equal(n.orders[0].won, true); assert.equal(n.sure.b.kill, 0); d = run(run(d, { op: "phase.next", to: "rp" }), { op: "phase.next", to: "dp" }); assert.equal(named(d, "A").out, undefined);
});
test("booklets: a hidden unit holds no city and does not stop one from being taken", () => {
  let d = trained(field(deliberating(), [GUARDS]), "b", "sac", "Clerk", ...SEOUL); d = react(d); assert.deepEqual(d.siege, { Seoul: { s: "r", turn: 1 } });
  let g = react(trained(deliberating(), "b", "sac", "Clerk", 125.75, 39.03)); assert.deepEqual(g.siege, {}); assert.equal(holds(g, 125.75, 39.03), "r");
});
test("booklets: a game from before them keeps everything, damaged units keep their share, and so do the undo steps", () => {
  let d = field(started(), [["r", "infantry", 127, 38.6, "A"], ["b", "light", 130, 37, "L"], ["b", "tank", 127, 37.2, "T"], ["b", "sub", 130, 37, "S"]]); d = run(d, { op: "unit.kill", id: id(d, "A") });
  const old = JSON.parse(JSON.stringify(d)); old.rules = 2; delete old.sure; old.power = { tank: [90, 200] }; old.price = { tank: 5 }; const u = (n) => old.units.find((x) => x.name === n); u("L").hp = 40; u("T").hp = 100; u("S").hp = 29; const step = old.undo[0].p.units.items.find((x) => x.name === "A") || old.undo[0].p.units.items[0]; step.hp = 35;
  const n = C.upgrade(old); assert.deepEqual([named(n, "L").hp, named(n, "T").hp, named(n, "S").hp], [90, 100, 48]); assert.deepEqual([n.rules, n.power, n.price, n.units.length, n.lost.length, n.undo.length], [3, old.power, old.price, 3, 1, old.undo.length]); assert.ok(C.valid(n)); assert.equal(C.upgrade(n), n);
  const back = run(old, { op: "undo" }); assert.equal(named(back, "A").hp, 30, "35 of 70 is 30 of 60"); assert.ok(C.valid(back)); assert.equal(C.valid(run(C.initial(0), { op: "admin.restore", doc: old }, { admin: true })), true);
});
test("booklets: a backup with broken special forces is refused", () => {
  const d = trained(deliberating(), "r", "vdv", "VDV", 127, 38.6); for (const wreck of [(x) => { x.units[0].sf = { t: "<b>" }; }, (x) => { x.units[0].sf = "vdv"; }, (x) => { x.units[0].out = "1"; }, (x) => { x.units[0].mute = -1; }, (x) => { x.units[0].plus = 7; }, (x) => { x.units[0].up = "y"; }, (x) => { x.sure = null; }, (x) => { x.sure.r.sab = -1; }, (x) => { delete x.sure.b; }]) { const x = JSON.parse(JSON.stringify(d)); wreck(x); assert.equal(C.valid(x), false, String(wreck)); }
});
test("booklets: every specialization has its picture, in its real proportions, and a delegate gets their own side's only", () => {
  const fs = require("fs"), path = require("path"), all = BOOK.r.concat(BOOK.b), size = (b) => { assert.equal(b.toString("latin1", 0, 4) + b.toString("latin1", 8, 12), "RIFFWEBP"); const t = b.toString("latin1", 12, 16); if (t === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]; assert.equal(t, "VP8 "); return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; };
  for (const e of all) { assert.match(e.logo.f, /^[a-z]+$/); const [w, h] = size(fs.readFileSync(path.join(__dirname, "../img/sf", e.logo.f + ".webp"))); assert.ok(Math.abs(w / h - e.logo.r) < 0.02, e.name + " " + w / h); }
  assert.equal(new Set(all.map((e) => e.logo.f)).size, 10); assert.deepEqual(all.filter((e) => e.logo.flag).map((e) => e.name + " - " + e.of.split(", ")[0]), ["Combat Swimmer - OMPR", "Unit 124 - DPRK", "Unit 684 - South Korea"]);
  const d = played(), of = (u) => C.delegateOf(d, u, 5, BOOK).side.sf.map((e) => e.logo); assert.deepEqual(of("kim"), BOOK.r.map((e) => e.logo)); assert.deepEqual(of("mac"), BOOK.b.map((e) => e.logo));
});
test("booklets: a delegate reads their own side's booklet, and never the other one or where a unit is", () => {
  let d = trained(played(), "r", "vdv", "Paras", 127, 38.6); d = trained(d, "b", "sac", "Clerk", 127, 37.3); d = add(d, "r", "infantry", 1, { name: "Waiting" }); d = add(d, "r", "infantry", 1, { name: "Doomed" }); d = run(d, { op: "unit.hp", id: id(d, "Waiting"), hp: 15 }); d = run(d, { op: "unit.kill", id: id(d, "Doomed") });
  const v = C.delegateOf(d, "kim", 5, BOOK), text = JSON.stringify(v); assert.deepEqual(v.side.units, [{ k: "special", name: "Paras", st: "map", p: 100, sf: "vdv", used: false }, { k: "infantry", name: "Waiting", st: "low", p: 25 }]); assert.deepEqual(v.side.dead, [{ k: "infantry", name: "Doomed", turn: 1 }]); assert.deepEqual(v.side.power.tank, [120, 60]); assert.deepEqual(v.side.sf.map((e) => e.name), BOOK.r.map((e) => e.name));
  for (const w of ["Clerk", "MKULTRA", "Ranger", "Marine", "127", "38.6", '"act"']) assert.ok(!text.includes(w), w); assert.ok(JSON.stringify(C.delegateOf(d, "mac", 5, BOOK)).includes("MKULTRA")); const n = C.delegateOf(d, "nehru", 5, BOOK); assert.equal(n.side, null);
  assert.throws(() => C.applyFor(d, { op: "sf.use", id: id(d, "Paras"), lon: 127, lat: 37 }, { u: "kim", now: (clock += 5000), book: BOOK }), (e) => e.error === "forbidden"); assert.ok(!JSON.stringify(C.viewerOf(d, 5)).includes("Blue Beret"));
});
