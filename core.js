/* SENTINEL Korean War: the game rules and every change to the game, in one place.
   The server runs apply() for every change and stores the result; the pages load the same file for the same numbers and names.
   Numbers come from the draft HSOC Rules of Procedure (KMIDS MUN III). Where the draft says nothing, the chairs decide. */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make();
  else root.Core = make();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const SIDES = {
    r: { name: "Communist Pact", long: "Communist Pact" },
    b: { name: "UN Joint Task Force", long: "United Nations Joint Task Force" }
  };
  const NAME_MAX = 40, RAISE_MAX = 100, TRAIN_COST = 2, MODES = ["buy", "conscription", "ability", "setup"];
  /* name, how many one unit is, what they are, tokens to raise one, where it fights */
  const KIND = {
    militia: { name: "Militia", per: 1000, what: "troops", cost: 2, dom: "land", note: "2 extra tokens turn one into infantry." },
    infantry: { name: "Infantry", per: 1000, what: "troops", cost: 4, dom: "land" },
    special: { name: "Special forces", per: 200, what: "troops", cost: 8, dom: "land" },
    tank: { name: "Tanks", per: 100, what: "tanks", cost: 6, dom: "land", note: "Fast, but slow in rough ground." },
    artillery: { name: "Artillery", per: 25, what: "guns", cost: 6, dom: "land", note: "Best against fortifications." },
    aa: { name: "Anti-aircraft", per: 20, what: "guns", cost: 4, dom: "land", note: "Cannot move." },
    capital: { name: "Capital ships", per: 2, what: "ships", cost: 10, dom: "sea", note: "Comes with 2 anti-air units." },
    light: { name: "Light ships", per: 2, what: "ships", cost: 8, dom: "sea", note: "Comes with 1 anti-air unit." },
    sub: { name: "Submarines", per: 4, what: "boats", cost: 6, dom: "sea", note: "Can blockade and cut supply lines." },
    landing: { name: "Landing craft", per: 50, what: "craft", cost: 6, dom: "sea", note: "One unit carries up to 5 land units." },
    fighter: { name: "Fighters", per: 6, what: "planes", cost: 8, dom: "air" },
    bomber: { name: "Bombers", per: 6, what: "planes", cost: 8, dom: "air", note: "Hits fortifications and slow land units." },
    cas: { name: "Close air support", per: 6, what: "planes", cost: 8, dom: "air", note: "Helps troops in ground fighting." }
  };
  /* Attack and strength of one full unit. The Rules of Procedure give none: these follow the old HCC booklets, times ten, and the chairs can change them. */
  const POWER = {
    militia: [30, 40], infantry: [50, 70], special: [80, 80], tank: [100, 60], artillery: [70, 40], aa: [40, 40], capital: [100, 100],
    light: [70, 70], sub: [70, 30], landing: [10, 50], fighter: [60, 40], bomber: [80, 40], cas: [70, 40]
  };
  /* WEAK: at or under this percent of its strength, a unit attacks with this share. Under SPENT percent it cannot attack. LAST: a destroyed defender still strikes back with this share. */
  const WEAK = [[25, 0.2], [50, 0.6], [75, 0.8]], SPENT = 10, LAST = 0.5, POWER_MAX = 999;
  const PHASE = {
    idp: { name: "Initial Deliberation", short: "Initial", min: 30, max: 40 },
    dp: { name: "Deliberation", short: "Deliberation", min: 40, max: 60 },
    rp: { name: "Reaction", short: "Reaction", min: 5, max: 10 },
    cp: { name: "Concluding", short: "Concluding", min: 10, max: 15 }
  };
  const TOKENS = 120, UNIT_LIMIT = 10, METER_START = 80, COLLAPSE = 15;
  const CONSCRIPT_MIN = 20, CONSCRIPT_MAX = 40;
  const PHASE_GAP = 1500;   /* ms between two phase changes */
  /* Places used to describe where a unit is. big: shown on the map at every zoom. */
  const CITIES = [
    ["Seoul", 126.98, 37.57, 1], ["Pyongyang", 125.75, 39.02, 1], ["Busan", 129.08, 35.18, 1], ["Hungnam", 127.62, 39.83, 1], ["Daejeon", 127.38, 36.35, 1],
    ["Wonsan", 127.44, 39.15, 1], ["Kaesong", 126.55, 37.97, 1], ["Sinuiju", 124.4, 40.1, 1], ["Gangneung", 128.88, 37.75, 1], ["Gwangju", 126.85, 35.16, 1],
    ["Daegu", 128.6, 35.87, 1], ["Incheon", 126.63, 37.47, 1], ["Chongjin", 129.78, 41.8, 1], ["Shenyang", 123.43, 41.8, 1], ["Vladivostok", 131.9, 43.12, 1],
    ["Fukuoka", 130.4, 33.59, 1], ["Chuncheon", 127.73, 37.88, 0], ["Pohang", 129.36, 36.02, 0], ["Mokpo", 126.39, 34.81, 0], ["Haeju", 125.71, 38.04, 0],
    ["Nampo", 125.4, 38.73, 0], ["Dandong", 124.39, 40.13, 0], ["Kanggye", 126.6, 40.97, 0], ["Hyesan", 128.18, 41.4, 0], ["Ongjin", 125.36, 37.93, 0],
    ["Suwon", 127.0, 37.27, 0], ["Masan", 128.57, 35.2, 0], ["Andong", 128.73, 36.57, 0], ["Jeonju", 127.15, 35.82, 0], ["Sasebo", 129.72, 33.16, 0], ["Kure", 132.56, 34.25, 0]
  ];
  /* the map image covers this box, drawn plainly (longitude and latitude straight across) */
  const MAP = { w: 2560, h: 2052, lon0: 118, lon1: 137, lat0: 32, lat1: 44 };
  /* House rules for cities and supply: the draft has none. s: who holds it at the start. port: can supply the UN. cap: a capital, worth more. */
  const CITY = {
    Pyongyang: { s: "r", cap: 1 }, Wonsan: { s: "r", port: 1 }, Hungnam: { s: "r", port: 1 }, Sinuiju: { s: "r" }, Chongjin: { s: "r", port: 1 },
    Seoul: { s: "b", cap: 1 }, Incheon: { s: "b", port: 1 }, Kaesong: { s: "b" }, Gangneung: { s: "b", port: 1 }, Daejeon: { s: "b" }, Daegu: { s: "b" }, Gwangju: { s: "b" }, Busan: { s: "b", port: 1 }
  };
  /* TAKE: how close land units stand to take a city. HOLD: the ground a land unit takes around itself when it enters enemy ground. TRAIL: the ground it
     takes on each side of its way there. A move longer than MARCH is transport and leaves no trail. CORE: the ground a city keeps until it is captured.
     SPOT: the ground a land unit keeps around itself while an enemy only passes by. */
  const TAKE_KM = 15, HOLD_KM = 20, TRAIL_KM = 10, MARCH_KM = 200, CORE_KM = 8, SEA_KM = 50, BEACH_KM = 30, SPOT_KM = 8, FALL_AT = 3, FALL_MAX = 10;
  /* The land as a grid, row by row from the north west: s sea, n the land north of Korea, any other letter one of Korea's provinces (names in js/geo.js).
     Made by scripts/map.py. Ground is held, and supply is traced, cell by cell. */
  const LAND = { lon: 123, lat: 43.5, step: 0.05, cols: 160, rows: 208, cells: "1738n1a158n5a155n8a151n9a151n9a150n10a151n10a8n3s138n12a7n3s1n2s135n13a1n1s6n4s135n16a6n3s135n16a6n3s127n2a3n20a3n5s125n28a2n5s125n23a2s3a1n6s124n24a4s1a7s124n23a13s123n21a16s121n23a16s119n1b22a18s112n1b1n3b2n1b21a19s101n17b22a20s102n14b23a21s102n15b21a22s102n16b20a22s77n2c24n15b19a23s74n1c1n5c22n15b17a25s74n7c24n14b15a26s72n9c1b24n14b14a26s72n9c2b23n15b12a27s71n7c6b22n15b12a27s71n7c8b1n1b17n15b13a27s70n10c12b5n3b4n15b15a26s70n10c39b17a24s68n13c39b16a24s67n15c39b14a25s66n17c37b15a25s66n17c37b14a26s64n20c3b3c30b14a26s63n27c30b14a26s62n28c30b14a26s61n27c32b15a25s60n28c31b16a25s55n1c1n31c31b16a25s53n35c31b12a29s53n34c33b8a32s51n34c35b7a33s49n35c37b3a36s45n5d32c39b3a36s43n9d29c42b37s40n12d28c42b38s41n11d28c41b39s37n15d27c40b41s35n17d26c39b43s34n19d25c3e33b46s32n22d23c5e30b48s30n26d1c1d18c6e31b47s30n30d14c9e28b49s28n32d13c10e26b51s27n32d12c11e25b53s27n32d11c11e18b4s1b56s26n1s31d2c1d5c15e17b62s25n1s40d16e16b62s24n1s1d1s39d16e14b64s13n1s2n1s6n1s1d3s32d1e2d12e17b1s1b66s12n10s1n7s28d17e16b69s5n26s4d1s21d18e15b70s4n29s2d1s17d21e16b103s1d3s1d3s11d22e17b106s1d3s2d1s4d1s25e17b106s1d4s1d1s2d2s26e16b117s28e15b117s28e16b117s27e7b1g1b4g120s26e8b7g1s1b117s30e3b6g120s32e2b6g119s35e8g117s25e5f4e13g70s1n41s14e2f11e6f2e16g109s13e4f11e7f17g106s16e3f1e2f5e2f1e7f18g105s17e8f1e11f19g104s11e24f22g103s10e25f24g101s9e25f26g101s8e25f29g97s2e31f31g96s31f33g93s34f34g88s2e2s34f34g92s34f35g89s37f34g89s38f34g87s41f33g86s41f33g86s40f3g3h29g84s36f12h28g82s37f1h1f13h27g87s1f4s25f19h24g89s27f20h25g79s1h7s13f2s12f23h24g78s1h6s14f3s11f24h24g86s2f2s7f4s10f1s24h25g88s2f2s3f5s2f1s3f5s23h27g89s3f1s1f10s1f1s2h1s24h28g86s3f19s24h29g106s1h1s23h30g107s25h28g111s24h26g108s26h26g34s2o70s3h1s24h27g33s2o70s1h3s24h28g108s24h29g108s22h31g103s1h1s24h31g96s1h8s1h1s22h4g2i2g2i22g106s21h1i3g8i21g107s19h15i18g2o107s17h21i2g2o1g5o2g3o101s3j4s13h22i17o99s8j2s11h22i18o100s8j1s2h6j1h23i19o96s2j2s18j23i19o95s24j17i2o3i20o94s25j13i28o95s22j15i28o97s20j12i31o97s20j11i31o98s1j2s18j9i32o99s1j2s18j10i31o98s1j2s18j10i31o98s1j2s20j7i32o101s21j7i30o102s20j7i31o103s19j9i29o103s21j9i27o102s22j8i28o104s6j3l11j8i28o105s4j5l1j4l5j1s6i29o105s2j13l3j1l1j2l1i1l1s30o2s2o99s27l33o100s27l33o99s27l1p33o99s25l7p28o100s24l9p27o101s22l11p26o100s23l11p17o4p4o100s23l15p2o2p7o1p1o9p104s19l23p1o13p101s22l37p100s7l1m16l34p101s2m5l3m2l1m12l34p101s2m4l7m11l35p101s3m2l8m2l2m3l3m1l34p101s25m33p101s26m33p102s26m31p101s2m1s26m18p2s9p98s1m1s3m3s26m14p2s1p3s1p3s3p101s1m4s28m4p1s9p6s1p110s28m3p3s8p4s1p112s1m1s27m2s2p2s3p3s1p4s2p106s2m4s1m1s24m2s1m1s2p1s2p6s8p107s1m4s21m3s4m1s3p1s1p7s1p1s1p1s2p104s2m2s1m4s21m3s4m2s4p8s1p1s2p105s1m3s2m2s1m1s16m1s1m1s1m3s2m1s1m2s1p1s2p11s1p95s1m10s1m5s17m3s4m2s2m2s1m32s2n96s14m3s7m4s2m30s3n91s2m3s15m3s5m5s1m32s3n95s3m2s6m1s4m2s1m1s5m5s1m31s3n94s4m2s6m1s3m3s2m2s1m2s1m36s2n94s5m3s3m3s1m48s3n31s1n62s3m5s2m1s2m2s2m47s2n102s2m1s2m51s2n30s2n124s3n31s2n124s2n32s2n70s2m5s1m46s2n32s2n124s1n33s2n158s2n158s2n158s2n154s3n2s1n151s9n133s2n14s11n133s3n13s11n134s1n14s11n148s12n143s2n3s12n142s18n71s7q59s2n4s17n67s12q57s3n2s19n65s13q58s24n64s14q50s1n1s1n5s24n63s14q52s2n1s4n1s23n63s11q48s1n5s2n1s29n65s1q62s1n3s28n133s27n135s8n5s12n".replace(/(\d+)([a-z])/g, (m, n, c) => c.repeat(+n)) };

  const err = (code) => Object.assign(new Error(code), { status: 400, error: code });
  /* what a request sends can be anything: a list or an object where a word or a number belongs counts as nothing at all */
  const flat = (v) => (v !== null && typeof v === "object" ? undefined : v);
  const own = (o, k) => o != null && flat(k) !== undefined && Object.prototype.hasOwnProperty.call(o, k);
  const int = (v, lo, hi) => { const n = Math.round(Number(flat(v))); if (!isFinite(n) || n < lo || n > hi) throw err("number"); return n; };
  /* typed text: control characters, invisible ones and text-direction overrides are dropped, so nothing reads backwards or looks empty */
  const word = (v) => { v = flat(v); return v == null ? "" : String(v); };
  const text = (v, max) => word(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g, "").trim().slice(0, max);
  const sideOf = (v) => { if (v !== "r" && v !== "b") throw err("side"); return v; };
  const coord = (lon, lat) => {
    lon = Number(flat(lon)); lat = Number(flat(lat));
    if (!isFinite(lon) || !isFinite(lat) || lon < MAP.lon0 || lon > MAP.lon1 || lat < MAP.lat0 || lat > MAP.lat1) throw err("place");
    return [Math.round(lon * 1000) / 1000, Math.round(lat * 1000) / 1000];
  };
  const km = (a, b) => Math.hypot((a[0] - b[0]) * 87.5, (a[1] - b[1]) * 111);
  function where(lon, lat) {
    let best = null;
    CITIES.forEach(([n, a, o]) => { const e = (lon - a) * 87.5, t = (lat - o) * 111, d = Math.hypot(e, t); if (!best || d < best.d) best = { n, d, e, t }; });
    if (best.d < 8) return "At " + best.n;
    const dir = ["east", "northeast", "north", "northwest", "west", "southwest", "south", "southeast"][(Math.round(Math.atan2(best.t, best.e) / (Math.PI / 4)) + 8) % 8];
    return Math.round(best.d) + " km " + dir + " of " + best.n;
  }
  const nearest = (lon, lat) => CITIES.reduce((b, c) => (km([lon, lat], [c[1], c[2]]) < km([lon, lat], [b[1], b[2]]) ? c : b))[0];

  function initial(now) {
    return {
      v: 1, seq: 1, day: 1, ph: "idp", turn: 0, at: now, len: PHASE.idp.max * 60, paused: null, waiting: true,
      hist: [{ ph: "idp", turn: 0, day: 1, at: now }],
      meter: { r: METER_START, b: METER_START }, tok: { r: TOKENS, b: TOKENS }, inc: { r: TOKENS, b: TOKENS },
      raised: { r: 0, b: 0 }, spent: { r: 0, b: 0 },
      units: [], lost: [], power: {}, combat: { att: "r", u: [], far: 0, n: 0 }, log: [], undo: [], ground: START, ...holders()
    };
  }
  /* who holds which city, which are contested and since which Reaction, what the chairs still have to decide, and the meter already lost to surrenders this Reaction */
  function holders() { return { held: Object.fromEntries(Object.keys(CITY).map((n) => [n, CITY[n].s])), siege: {}, check: [], fell: { r: 0, b: 0 } }; }
  const phaseName = (d) => (d.ph === "dp" || d.ph === "rp" ? PHASE[d.ph].name + " " + d.turn : PHASE[d.ph].name);
  /* what the operator's main button starts next */
  function nextSteps(d) {
    if (d.waiting) return [{ to: "idp", label: "Start Initial Deliberation" }];   /* nothing runs until a chair starts it */
    if (d.ph === "idp") return [{ to: "dp", label: "Start Deliberation 1" }];
    if (d.ph === "dp") return [{ to: "rp", label: "Start Reaction " + d.turn }];
    if (d.ph === "rp") return [{ to: "dp", label: "Start Deliberation " + (d.turn + 1) }, { to: "cp", label: "End the day" }];
    return [{ to: "day", label: "Start day " + (d.day + 1) }];
  }
  function remaining(d, now) {
    if (d.waiting) return d.len;
    const ran = ((d.paused || now) - d.at) / 1000;
    return Math.round(d.len - ran);
  }

  /* ---------- changes ---------- */
  const nextId = (d, p) => p + d.seq++;
  const unit = (d, id) => { const u = d.units.find((x) => x.id === id); if (!u) throw err("unit"); return u; };
  /* a unit without a position is still waiting to be put on the map */
  const placed = (u) => u.lon != null;
  const other = (s) => (s === "r" ? "b" : "r");
  const isLand = (u) => KIND[u.k].dom === "land", isWarship = (u) => u.k === "capital" || u.k === "light" || u.k === "sub";
  const standing = (d, s, ok) => d.units.filter((u) => u.s === s && placed(u) && ok(u));
  const anyNear = (us, at, r) => us.some((u) => km([u.lon, u.lat], at) <= r);
  const cityAt = (name) => CITIES.find((c) => c[0] === name).slice(1, 3);
  /* the side about to take a city: its land units are there and the holder has none. Ships and planes cannot take ground. */
  function contested(d, name) {
    const by = other(d.held[name]), at = cityAt(name);
    return anyNear(standing(d, by, isLand), at, TAKE_KM) && !anyNear(standing(d, d.held[name], isLand), at, TAKE_KM) ? by : null;
  }
  /* ---------- ground ---------- */
  const SIZE = LAND.cells.length, WIDE = LAND.cols, isKorea = (i) => LAND.cells[i] !== "s" && LAND.cells[i] !== "n";
  const mid = (i) => [LAND.lon + ((i % WIDE) + 0.5) * LAND.step, LAND.lat - (Math.floor(i / WIDE) + 0.5) * LAND.step];
  const colOf = (lon) => Math.floor((lon - LAND.lon) / LAND.step), rowOf = (lat) => Math.floor((LAND.lat - lat) / LAND.step);
  const cellAt = (lon, lat) => { const x = colOf(lon), y = rowOf(lat); return x < 0 || y < 0 || x >= WIDE || y >= LAND.rows ? -1 : y * WIDE + x; };
  /* every cell whose middle is within r km of a point */
  function around(at, r, f) {
    const c = colOf(at[0]), t = rowOf(at[1]), a = Math.ceil(r / 87.5 / LAND.step) + 1, b = Math.ceil(r / 111 / LAND.step) + 1;
    for (let y = Math.max(0, t - b); y <= Math.min(LAND.rows - 1, t + b); y++) for (let x = Math.max(0, c - a); x <= Math.min(WIDE - 1, c + a); x++) { const i = y * WIDE + x, k = km(mid(i), at); if (k <= r) f(i, k); }
  }
  const ashore = (at, r, ok) => { let best = -1, far = Infinity; around(at, r, (i, k) => { if (k < far && ok(i)) { far = k; best = i; } }); return best; };
  const beside = (i, f) => { const x = i % WIDE; if (x) f(i - 1); if (x < WIDE - 1) f(i + 1); if (i >= WIDE) f(i - WIDE); if (i < SIZE - WIDE) f(i + WIDE); };
  /* walk from the first cells to every cell that ok lets through */
  function flood(first, ok, seen) { const todo = [], go = (i) => { if (i >= 0 && !seen[i] && ok(i)) { seen[i] = 1; todo.push(i); } }; first.forEach(go); for (let n = 0; n < todo.length; n++) beside(todo[n], go); return todo; }
  const KOREA = []; for (let i = 0; i < SIZE; i++) if (isKorea(i)) KOREA.push(i);
  const MAIN = new Uint8Array(SIZE); flood([cellAt(126.98, 37.57)], (i) => LAND.cells[i] !== "s", MAIN);   /* what can be walked to from Seoul */
  /* who holds each cell of Korea, kept in the game as runs ("4180r5043b") and used as a grid: 0 not Korea, 1 the Pact, 2 the UN */
  const NUM = { r: 1, b: 2 };
  const pack = (g) => { let out = "", n = 0, was = 0; KOREA.forEach((i) => { if (g[i] !== was && n) { out += n + (was === 1 ? "r" : "b"); n = 0; } was = g[i]; n++; }); return out + n + (was === 1 ? "r" : "b"); };
  function unpack(t) { const g = new Uint8Array(SIZE); let at = 0; String(t).replace(/(\d+)([rb])/g, (m, n, s) => { for (let k = +n; k > 0 && at < KOREA.length; k--) g[KOREA[at++]] = NUM[s]; return m; }); return g; }
  /* on 25 June 1950: the Pact north of the 38th parallel, the UN south of it */
  const HOME = new Uint8Array(SIZE); KOREA.forEach((i) => { HOME[i] = mid(i)[1] > 38 ? 1 : 2; });
  const START = pack(HOME);
  /* Ground that was alone from the start and has none of the 13 cities (the Ongjin peninsula, islands): it is not swept up as a pocket */
  const APART = new Uint8Array(SIZE);
  (function () { const seen = new Uint8Array(SIZE), towns = new Set(Object.keys(CITY).map((n) => cellNear(n))); KOREA.forEach((i) => { if (seen[i]) return; const part = flood([i], (j) => HOME[j] === HOME[i], seen); if (!part.some((j) => towns.has(j))) part.forEach((j) => { APART[j] = 1; }); }); })();
  function cellNear(name) { return ashore(cityAt(name), 12, isKorea); }
  /* Land units that enter enemy ground take it: what is around them, and a strip along the way they came. Ground nearer to an enemy land unit stays
     with the enemy, and a city keeps its own ground until it is captured. moves: { s, at, from } */
  /* places for n new units around a point, LINE_KM apart: rows of five, on the same ground or water as the point itself. Where there is no room they share the point. */
  const LINE_KM = 10, SLOTS = [];
  for (let y = -3; y <= 3; y++) for (let x = -7; x <= 7; x++) SLOTS.push([x, y]);
  SLOTS.sort((a, b) => a[0] ** 2 + 5 * a[1] ** 2 - b[0] ** 2 - 5 * b[1] ** 2);
  const cellOf = (p) => LAND.cells[cellAt(p[0], p[1])], dry = (p) => { const c = cellOf(p); return c !== undefined && c !== "s"; }, inland = (p) => dry(p) && ashore(p, 12, (i) => LAND.cells[i] === "s") < 0;
  function lineUp(d, p, n) {
    const g = unpack(d.ground), soil = (q) => { const i = cellAt(q[0], q[1]); return i < 0 ? "s" : isKorea(i) ? g[i] : LAND.cells[i]; }, own = soil(p), out = [p];
    for (const [x, y] of SLOTS.slice(1, n * 2 + 4)) {
      if (out.length >= n) break;
      const q = [Math.round((p[0] + x * LINE_KM / 87.5) * 1000) / 1000, Math.round((p[1] + y * LINE_KM / 111) * 1000) / 1000];
      if (q[0] >= MAP.lon0 && q[0] <= MAP.lon1 && q[1] >= MAP.lat0 && q[1] <= MAP.lat1 && soil(q) === own) out.push(q);
    }
    while (out.length < n) out.push(p);
    return out;
  }
  function claim(d, moves) {
    const was = unpack(d.ground), g = was.slice(), keep = { r: new Set(), b: new Set() };
    Object.keys(CITY).forEach((n) => around(cityAt(n), CORE_KM, (i) => keep[d.held[n]].add(i)));
    moves.forEach(({ s, at, from }) => {
      const me = NUM[s], foes = standing(d, other(s), isLand).map((u) => [u.lon, u.lat]);
      const theirs = (p) => { const i = ashore(p, 8, isKorea); return i >= 0 && was[i] !== me; }, spots = new Set(); if (from) foes.forEach((f) => around(f, SPOT_KM, (i) => spots.add(i)));
      const take = (p, r, by) => around(p, r, (i, k) => { if (g[i] && g[i] !== me && !keep[other(s)].has(i) && !(by && spots.has(i)) && !foes.some((f) => km(f, mid(i)) < k)) g[i] = me; });
      const far = from ? km(from, at) : Infinity;
      if (far <= MARCH_KM && ashore(from, 8, (i) => LAND.cells[i] !== "s") >= 0) for (let k = 3; k < far; k += 3) { const p = [from[0] + (at[0] - from[0]) * k / far, from[1] + (at[1] - from[1]) * k / far]; if (theirs(p)) take(p, TRAIL_KM, true); }
      if (theirs(at)) take(at, HOLD_KM);
    });
    d.ground = pack(g);
  }
  /* who fights whom and at what strength, as one line of text */
  const lineOf = (d) => d.combat.att + d.combat.far + d.combat.u.slice().sort().map((id) => { const u = d.units.find((x) => x.id === id); return " " + id + ":" + (u ? hpOf(d, u) : 0); }).join("");
  const everyone = (d) => ["r", "b"].flatMap((s) => standing(d, s, isLand).map((u) => ({ s, at: [u.lon, u.lat], from: null })));
  /* a city that changes hands takes the ground around it along */
  function cityGround(d, name) {
    const s = d.held[name], g = unpack(d.ground), foes = standing(d, other(s), isLand).map((u) => [u.lon, u.lat]);
    around(cityAt(name), TAKE_KM, (i, k) => { if (g[i] && (k <= CORE_KM || !foes.some((f) => km(f, mid(i)) < k))) g[i] = NUM[s]; });
    d.ground = pack(g);
  }
  /* ground with no land unit and no city of its side that the other side has closed off goes over to the other side */
  function sweep(d) {
    const g = unpack(d.ground), seen = new Uint8Array(SIZE), full = new Set(); let moved = false;
    d.units.forEach((u) => { if (placed(u) && isLand(u)) { const i = ashore([u.lon, u.lat], 12, (j) => g[j] === NUM[u.s]); if (i >= 0) full.add(i); } });
    Object.keys(CITY).forEach((n) => { const i = ashore(cityAt(n), 12, (j) => g[j] === NUM[d.held[n]]); if (i >= 0) full.add(i); });
    KOREA.forEach((i) => {
      if (seen[i]) return;
      const me = g[i], part = flood([i], (j) => g[j] === me, seen);
      if (part.some((j) => full.has(j) || APART[j])) return;
      let edge = false; part.forEach((j) => beside(j, (q) => { if (g[q] && g[q] !== me) edge = true; }));
      if (edge) { part.forEach((j) => { g[j] = 3 - me; }); moved = true; }
    });
    if (moved) d.ground = pack(g);
  }
  /* Ground both sides are fighting over: within reach of land units of both, or around a city that is contested right now */
  function disputed(d) {
    const near = { r: new Uint8Array(SIZE), b: new Uint8Array(SIZE) }, out = new Uint8Array(SIZE);
    ["r", "b"].forEach((s) => standing(d, s, isLand).forEach((u) => around([u.lon, u.lat], HOLD_KM, (i) => { near[s][i] = 1; })));
    KOREA.forEach((i) => { if (near.r[i] && near.b[i]) out[i] = 1; });
    Object.keys(CITY).forEach((n) => { if (contested(d, n)) around(cityAt(n), TAKE_KM, (i) => { if (isKorea(i)) out[i] = 1; }); });
    return out;
  }
  /* how much of each province each side holds, in percent */
  function provinces(d) {
    const g = unpack(d.ground), n = {}; KOREA.forEach((i) => { const p = n[LAND.cells[i]] = n[LAND.cells[i]] || { r: 0, b: 0 }; p[g[i] === 1 ? "r" : "b"]++; });
    Object.values(n).forEach((p) => { const all = p.r + p.b, r = p.r / all * 100; p.r = r > 0 && r < 1 ? 1 : r < 100 && r > 99 ? 99 : Math.round(r); p.b = 100 - p.r; p.s = p.r >= 90 ? "r" : p.b >= 90 ? "b" : ""; });
    return n;
  }
  /* The land units of both sides with no way back to supply over ground their side holds. Supply comes from China and the Soviet Union for the Pact,
     from held ports for the UN, and for both over the beach from their own landing craft. Warships close by shut a port or a beach unless the side has
     warships there too. Units on islands, at sea or outside Korea have no road to trace and never count. */
  function cutOff(d) {
    const out = new Set(), g = unpack(d.ground);
    ["r", "b"].forEach((s) => {
      const mine = standing(d, s, isLand); if (!mine.length) return;
      const open = (i) => MAIN[i] && (g[i] === NUM[s] || (s === "r" && LAND.cells[i] === "n")), first = [];
      const shut = (at) => anyNear(standing(d, other(s), isWarship), at, SEA_KM) && !anyNear(standing(d, s, isWarship), at, SEA_KM);
      if (s === "r") { for (let i = 0; i < SIZE; i++) if (LAND.cells[i] === "n") first.push(i); }
      else Object.keys(CITY).forEach((n) => { if (CITY[n].port && d.held[n] === s && !shut(cityAt(n))) first.push(ashore(cityAt(n), 12, open)); });
      standing(d, s, (u) => u.k === "landing").forEach((u) => { if (!shut([u.lon, u.lat])) around([u.lon, u.lat], BEACH_KM, (i) => first.push(i)); });
      const seen = new Uint8Array(SIZE); flood(first, open, seen);
      mine.forEach((u) => {
        const at = ashore([u.lon, u.lat], 15, (i) => LAND.cells[i] !== "s"); if (at < 0 || !MAIN[at] || !isKorea(at)) return;
        if (ashore([u.lon, u.lat], 8, (i) => seen[i]) < 0) out.add(u.id);
      });
    });
    return out;
  }
  /* what taking a city or a surrender does to the meters: the new values for both sides */
  function outcome(d, i) {
    const m = { r: d.meter.r, b: d.meter.b }, add = (s, by) => { m[s] = Math.max(0, Math.min(100, m[s] + by)); };
    if (i.t === "take") { const cap = CITY[i.city].cap; add(other(i.s), cap ? -10 : -5); add(i.s, cap ? 5 : 3); }
    if (i.t === "fall") add(i.s, -Math.min(i.units.filter((id) => d.units.some((u) => u.id === id)).length, FALL_MAX - d.fell[i.s]));
    return m;
  }
  const count = (n, one) => n + " " + one + (n === 1 ? "" : "s");
  /* The start of a Reaction: note the cities newly contested, and list what a chair has to decide. Nothing on the list happens until a chair says so. */
  function survey(d) {
    const fresh = [], groups = new Map();
    d.check = []; d.fell = { r: 0, b: 0 };
    Object.keys(CITY).forEach((name) => {
      const by = contested(d, name);
      if (!by) delete d.siege[name];
      else if (d.siege[name] && d.siege[name].s === by) d.check.push({ id: nextId(d, "c"), t: "take", s: by, city: name });
      else { d.siege[name] = { s: by, turn: d.turn }; fresh.push(name); }
    });
    const cut = cutOff(d);
    d.units.forEach((u) => {
      if (!cut.has(u.id)) { delete u.cut; return; }   /* a way back is open again: the count starts over */
      const n = Math.min(FALL_AT, (u.cut || 0) + 1), place = nearest(u.lon, u.lat), key = u.s + n + place;
      if (!groups.has(key)) groups.set(key, { id: nextId(d, "c"), t: n === FALL_AT ? "fall" : "cut", s: u.s, n, place, units: [] });
      groups.get(key).units.push(u.id);
    });
    d.check.push(...groups.values());
    return (fresh.length ? ". Contested: " + fresh.join(", ") : "") + (d.check.length ? ". " + count(d.check.length, "decision") + " waiting on the map" : "");
  }
  /* drop decisions that no longer mean anything: the units are gone, or the city already changed hands */
  function tidy(d) { sweep(d); d.check = d.check.filter((i) => (i.t === "take" ? d.held[i.city] !== i.s : i.units.some((id) => d.units.some((u) => u.id === id)))); d.combat.u = d.combat.u.filter((id) => d.units.some((u) => u.id === id && placed(u))); }
  /* The Combat board is always there: who fights (u, in the order they take damage), which side attacks, whether artillery is out of reach (far),
     and how many times damage was applied (n), so two chairs cannot apply the same estimate twice. */
  const fights = (d, id) => d.combat.u.includes(id);
  const power = (d, k) => { const p = d.power && own(d.power, k) ? d.power[k] : POWER[k]; return { atk: p[0], hp: p[1] }; };
  /* a unit keeps its strength only once it is below full */
  const hpOf = (d, u) => (u.hp == null ? power(d, u.k).hp : u.hp);
  const percent = (d, u) => hpOf(d, u) / power(d, u.k).hp * 100;
  function setHp(d, u, v) { const full = power(d, u.k).hp; if (v >= full) delete u.hp; else u.hp = v; }
  /* give a unit the same share of a new full strength */
  function rescale(d, u, was) { if (u.hp == null) return; const p = u.hp / was; setHp(d, u, u.hp ? Math.max(1, Math.round(power(d, u.k).hp * p)) : 0); }
  /* what a unit attacks with now: less when it is weakened, and half once it has been cut off for two Reactions */
  function attackOf(d, u) {
    const p = percent(d, u), w = WEAK.find((x) => p <= x[0]);
    return p < SPENT ? 0 : Math.round(power(d, u.k).atk * (w ? w[1] : 1) * (u.cut >= 2 ? 0.5 : 1));
  }
  /* What the units on the board would do to each other, worked out without changing anything.
     The attackers' attack, added up, times their morale, comes off the defenders in the order they were picked. The defenders strike back the same way.
     Morale is the side's political meter. */
  function fight(d) {
    const c = d.combat, us = c.u.map((id) => d.units.find((u) => u.id === id)).filter(Boolean);
    const A = us.filter((u) => u.s === c.att), D = us.filter((u) => u.s !== c.att); if (!A.length || !D.length) return null;
    const hp = new Map(us.map((u) => [u.id, hpOf(d, u)])), was = new Map(hp), atk = new Map();
    const hit = (from, to, morale, back) => {
      const dry = to.every((u) => KIND[u.k].dom === "sea");   /* troops on land cannot hurt ships */
      from.forEach((u) => atk.set(u.id, dry && isLand(u) ? 0 : Math.round(attackOf(d, u) * (back && !hp.get(u.id) ? LAST : 1))));
      const sum = from.reduce((t, u) => t + atk.get(u.id), 0), dmg = Math.round(sum * morale / 100); let left = dmg;
      to.forEach((u) => { if (c.far && u.k === "artillery") return; const t = Math.min(left, hp.get(u.id)); hp.set(u.id, hp.get(u.id) - t); left -= t; });
      return { atk: sum, morale, dmg, done: dmg - left, dry: dry && from.some(isLand) };
    };
    const main = hit(A, D, d.meter[c.att], false), back = hit(D, A, d.meter[other(c.att)], true);
    const line = (u) => ({ id: u.id, s: u.s, k: u.k, name: u.name, atk: atk.get(u.id), was: was.get(u.id), now: hp.get(u.id), full: power(d, u.k).hp });
    return { main, back, A: A.map(line), D: D.map(line) };
  }
  /* destroyed units leave the map but stay on the list, so they can be counted and brought back */
  function bury(d, us) {
    d.lost.unshift(...us.map((u) => ({ id: u.id, s: u.s, k: u.k, name: u.name, turn: d.turn, place: placed(u) ? nearest(u.lon, u.lat) : "" })));
    if (d.lost.length > 1000) d.lost.length = 1000;
    d.units = d.units.filter((u) => !us.includes(u));
  }
  function addLog(d, ctx, s, x) { d.log.unshift({ t: ctx.now, s: s || "", x, by: ctx.u }); if (d.log.length > 600) d.log.length = 600; }
  /* A typed name is used as it is when one unit gets it and nobody on that side has it. Otherwise units are numbered: Infantry 1, Infantry 2. */
  function freeNames(units, s, base, count, typed) {
    const taken = new Set(units.filter((u) => u.s === s).map((u) => u.name));
    if (typed && count === 1 && !taken.has(base)) return [base];
    const out = [];
    for (let i = typed && count === 1 ? 2 : 1; out.length < count; i++) if (!taken.has(base + " " + i)) out.push(base + " " + i);
    return out;
  }
  function startPhase(d, ph, ctx) {
    d.ph = ph; d.at = ctx.now; d.paused = null; d.len = PHASE[ph].max * 60;
    if (ph === "dp") {
      d.turn += 1;
      ["r", "b"].forEach((s) => {
        /* tokens refill after a Deliberation, so what was spent during Initial Deliberation counts against Deliberation 1 */
        if (d.turn === 1) d.tok[s] = Math.max(0, d.inc[s] - d.spent[s]);
        else { d.tok[s] = d.inc[s]; d.raised[s] = 0; d.spent[s] = 0; }
      });
    }
    d.hist.push({ ph, turn: d.turn, day: d.day, at: ctx.now });
    if (d.hist.length > 200) d.hist.splice(0, d.hist.length - 200);
  }

  const OPS = {
    "phase.next"(d, a, ctx) {
      const to = word(a.to), ok = nextSteps(d).some((n) => n.to === to);
      if (!ok) throw err("phase");
      const last = d.hist[d.hist.length - 1];
      if (!d.waiting && ctx.now - last.at < PHASE_GAP && (d.hist.length > 1 || d.waiting === false)) throw err("too-soon");
      if (to === "idp") { d.waiting = false; d.at = ctx.now; d.paused = null; last.at = ctx.now; return "Initial Deliberation started"; }
      if (to === "day") { d.day += 1; startPhase(d, "dp", ctx); return "Day " + d.day + " started"; }
      startPhase(d, to, ctx);
      if (to === "rp") return phaseName(d) + " started" + survey(d);
      return phaseName(d) + " started" + (to === "dp" && d.turn > 1 ? ". Both sides back to their full tokens" : "");
    },
    "phase.time"(d, a, ctx) {
      const was = d.len; d.len = Math.max(60, was + int(a.add, -3600, 3600));
      const n = Math.abs(Math.round((d.len - was) / 60));
      return (d.len > was ? "Added " : "Took off ") + n + (n === 1 ? " minute" : " minutes");
    },
    "phase.pause"(d, a, ctx) {
      if (d.waiting) throw err("waiting");
      /* the button says which of the two it means: two chairs who both press Pause must not start the clock again */
      if (a.on !== undefined && !!a.on === !!d.paused) return "";
      if (d.paused) { d.at += ctx.now - d.paused; d.paused = null; return "Clock started again"; }
      d.paused = ctx.now; return "Clock paused";
    },
    "unit.move"(d, a, ctx) {
      const ids = Array.isArray(a.ids) ? [...new Set(a.ids)].slice(0, 500) : [a.id];
      if (!ids.length) throw err("units");
      const us = ids.map((id) => unit(d, id)), [lon, lat] = coord(a.lon, a.lat);
      /* anti-aircraft can be put on the map, but not moved afterwards */
      if (!ctx.admin && us.some((u) => u.k === "aa" && placed(u))) throw err("immobile");
      /* a unit marked as cut off can only fight its way out: it moves while it is ticked on Combat, or once a way back is open */
      const held = ctx.admin ? [] : us.filter((u) => u.cut && !fights(d, u.id));
      if (held.length) { const cut = cutOff(d); if (held.some((u) => cut.has(u.id))) throw err("cut-off"); }
      const fresh = us.every((u) => !placed(u)), at = where(lon, lat);
      /* the first unit goes to the place given. Units already on the map keep their places around it, new ones line up around it */
      const lead = placed(us[0]) ? [lon - us[0].lon, lat - us[0].lat] : null, spots = lineUp(d, [lon, lat], us.filter((u) => !lead || !placed(u)).length + (lead ? 1 : 0)); if (lead) spots.shift();
      /* ships stay on the water, up to 12 km into a harbour or a river mouth: every port on the map is that close to the sea */
      if (us.some((u, i) => (!i || !placed(u)) && KIND[u.k].dom === "sea" && inland([lon, lat]))) throw err("dry");
      const inside = (v, a, b) => Math.round(Math.max(a, Math.min(b, v)) * 1000) / 1000;
      const to = us.map((u) => (lead && placed(u) ? [inside(u.lon + lead[0], MAP.lon0, MAP.lon1), inside(u.lat + lead[1], MAP.lat0, MAP.lat1)] : spots.shift()));
      /* a group keeps its shape, but nobody ends up in the wrong element for it: troops go to the nearest land, ships to the nearest water */
      us.forEach((u, i) => {
        const sea = KIND[u.k].dom === "sea", wrong = sea ? inland(to[i]) : isLand(u) && i > 0 && dry([lon, lat]) && placed(u) && dry([u.lon, u.lat]) && !dry(to[i]); if (!wrong) return;
        const c = ashore(to[i], 150, (j) => (LAND.cells[j] === "s") === sea); if (c >= 0) to[i] = mid(c).map((v) => Math.round(v * 1000) / 1000);
      });
      const moves = us.map((u, i) => ({ u, s: u.s, at: to[i], from: placed(u) ? [u.lon, u.lat] : null })).filter((m) => isLand(m.u));
      us.forEach((u, i) => { u.lon = to[i][0]; u.lat = to[i][1]; });
      claim(d, moves.filter((m, i) => moves.findIndex((q) => q.s === m.s && String(q.at) === String(m.at) && String(q.from) === String(m.from)) === i));
      const mixed = us.some((u) => u.s !== us[0].s);
      return { s: mixed ? "" : us[0].s, x: (us.length === 1 ? us[0].name : us.length + " " + (mixed ? "" : SIDES[us[0].s].name + " ") + "units") + (fresh ? " placed " + at.replace(/^At/, "at") : " moved " + at.replace(/^At/, "to")) };
    },
    "unit.rename"(d, a, ctx) {
      const u = unit(d, a.id), was = u.name, name = text(a.name, NAME_MAX);
      if (!name) throw err("name");
      u.name = name;
      return { s: u.s, x: was + " renamed to " + name };
    },
    "unit.remove"(d, a, ctx) {
      const u = unit(d, a.id);
      d.units = d.units.filter((x) => x !== u);
      return { s: u.s, x: u.name + " (" + KIND[u.k].name.toLowerCase() + ") removed by hand" };
    },
    "unit.train"(d, a, ctx) {
      const u = unit(d, a.id); if (u.k !== "militia") throw err("militia");
      if (d.tok[u.s] < TRAIN_COST) throw err("tokens");
      d.tok[u.s] -= TRAIN_COST; d.spent[u.s] += TRAIN_COST; { const was = power(d, u.k).hp; u.k = "infantry"; rescale(d, u, was); }
      return { s: u.s, x: u.name + " trained from militia into infantry for " + TRAIN_COST + " tokens" };
    },
    /* a chair sets a unit's strength by hand. It stops at 1: destroying a unit is its own step */
    "unit.hp"(d, a, ctx) {
      const u = unit(d, a.id), full = power(d, u.k).hp;
      const v = a.d != null ? Math.max(1, Math.min(full, hpOf(d, u) + int(a.d, -POWER_MAX, POWER_MAX))) : int(a.hp, 1, full);
      setHp(d, u, v); ctx.fold = true;
      return { s: u.s, x: u.name + " strength set to " + v + " of " + full };
    },
    "unit.kill"(d, a, ctx) {
      const u = unit(d, a.id);
      bury(d, [u]); return { s: u.s, x: u.name + " (" + KIND[u.k].name.toLowerCase() + ") destroyed" };
    },
    "unit.back"(d, a, ctx) {
      const q = d.lost.find((x) => x.id === a.id); if (!q) throw err("unit");
      const u = { id: q.id, s: q.s, k: q.k, name: freeNames(d.units, q.s, q.name, 1, true)[0] };
      d.lost = d.lost.filter((x) => x !== q); d.units.push(u); setHp(d, u, Math.max(1, Math.round(power(d, u.k).hp / 10)));
      return { s: u.s, x: u.name + " brought back at a tenth of its strength, waiting to be placed" };
    },
    /* the attack and strength of a type, for both sides. Units already out keep their share of the new strength */
    "power.set"(d, a, ctx) {
      const k = word(a.k); if (!own(KIND, k)) throw err("kind");
      const was = power(d, k), now = [int(a.atk, 0, POWER_MAX), int(a.hp, 1, POWER_MAX)];
      if (now[0] === POWER[k][0] && now[1] === POWER[k][1]) delete d.power[k]; else d.power[k] = now;
      d.units.forEach((u) => { if (u.k === k) rescale(d, u, was.hp); });
      return KIND[k].name + ": one unit now has attack " + now[0] + " and strength " + now[1];
    },
    research(d, a, ctx) {
      const s = sideOf(a.s), n = int(a.n, 1, 600);
      if (n > d.tok[s]) throw err("tokens");
      d.tok[s] -= n; d.spent[s] += n; d.inc[s] += Math.floor(n / 3);
      return { s, x: SIDES[s].name + " spent " + n + " tokens on research" };
    },
    raise(d, a, ctx) {
      const s = sideOf(a.s), mode = word(a.mode) || "buy";
      if (!MODES.includes(mode)) throw err("mode");
      /* one type at a time, or several lines at once: a conscription mixes types */
      const lines = (Array.isArray(a.items) ? a.items.slice(0, 40) : [a]).map((l) => {
        l = l && typeof l === "object" ? l : {};
        const k = word(l.k); if (!own(KIND, k)) throw err("kind");
        return { k, name: text(l.name, NAME_MAX), count: int(l.count == null ? 1 : l.count, 1, RAISE_MAX) };
      });
      if (!lines.length) throw err("empty");
      const count = lines.reduce((t, l) => t + l.count, 0), cost = mode === "buy" ? lines.reduce((t, l) => t + l.count * KIND[l.k].cost, 0) : 0;
      if (count > RAISE_MAX) throw err("number");
      if (mode === "conscription" && (count < CONSCRIPT_MIN || count > CONSCRIPT_MAX)) throw err("conscription");
      if (mode === "buy") {
        if (cost > d.tok[s]) throw err("tokens");
        if (d.raised[s] + count > UNIT_LIMIT) throw err("limit");
        d.tok[s] -= cost; d.spent[s] += cost; d.raised[s] += count;
      }
      const added = lines.map((l) => {
        const names = freeNames(d.units.concat(d.lost), s, l.name || KIND[l.k].name, l.count, !!l.name);
        names.forEach((name) => d.units.push({ id: nextId(d, "u"), s, k: l.k, name }));
        const kind = KIND[l.k].name.toLowerCase();
        return l.count === 1 ? names[0] + " (" + kind + ")" : l.count + " " + kind + " (" + names[0] + " to " + names[l.count - 1] + ")";
      });
      ctx.made = d.units[d.units.length - 1].id;
      const how = { buy: " for " + cost + " tokens", conscription: " by conscription", ability: " with a character ability", setup: " for the starting set-up" }[mode];
      return { s, x: SIDES[s].name + " added " + added.join(", ") + how };
    },
    /* one side: s and d. Both sides in one step: r and b */
    "meter.adjust"(d, a, ctx) {
      /* two chairs at once: nobody lands on a number they did not see */
      if (a.seen !== undefined && ["r", "b"].some((s) => !a.seen || a.seen[s] !== d.meter[s])) throw err("meter-moved");
      const by = a.s !== undefined ? { [sideOf(a.s)]: a.d } : { r: a.r || 0, b: a.b || 0 }, why = text(a.why, 200), moved = [];
      Object.keys(by).forEach((s) => {
        const was = d.meter[s], v = d.meter[s] = Math.max(0, Math.min(100, was + int(by[s], -100, 100)));
        if (v !== was) moved.push([s, (v > was ? "up " : "down ") + Math.abs(v - was) + " to " + v + "%"]);
      });
      return { s: moved.length === 1 ? moved[0][0] : "", x: (moved.length === 1 ? SIDES[moved[0][0]].name + " political meter " + moved[0][1] : "Political meters: " + moved.map(([s, t]) => SIDES[s].name + " " + t).join(", ")) + (why ? ": " + why : "") };
    },
    /* a chair corrects the map by hand: the ground along a stroke goes to one side */
    "ground.paint"(d, a, ctx) {
      const s = sideOf(a.s), r = int(a.r, 3, 60); if (!Array.isArray(a.pts) || !a.pts.length || a.pts.length > 300) throw err("stroke");
      const was = d.ground, g = unpack(was); a.pts.map((p) => coord(p && p[0], p && p[1])).forEach((p) => around(p, r, (i) => { if (g[i]) g[i] = NUM[s]; }));
      /* a stroke that changes nothing, or only makes a patch that the sweep takes away again, is refused with the reason: never a tool that seems dead */
      d.ground = pack(g); if (d.ground === was) throw err("theirs");
      sweep(d); if (d.ground === was) throw err("pocket");
      return { s, x: "Ground given to the " + SIDES[s].name + " by hand" };
    },
    "ground.reset"(d, a, ctx) {
      d.ground = START; claim(d, everyone(d)); return { s: "", x: "Ground set back to the 38th parallel, with the units where they stand" };
    },
    /* who fights. units: a new line-up, first unit's side attacking; add, drop: one or more units; att: the side that attacks; far: artillery out of reach */
    "combat.set"(d, a, ctx) {
      const c = d.combat, some = (v) => [...new Set([].concat(v == null ? [] : v))].slice(0, 500);
      const join = (us) => us.forEach((u) => { if (!placed(u)) throw err("unplaced"); if (!c.u.includes(u.id)) c.u.push(u.id); });
      if (a.units !== undefined) {
        const us = some(a.units).map((id) => unit(d, id)); c.u = []; c.far = 0; join(us);
        /* enemies close by come along unless some were picked; the chair can untick them */
        if (us.length) { c.att = us[0].s; if (us.every((u) => u.s === c.att)) join(d.units.filter((v) => v.s !== c.att && placed(v) && us.some((u) => km([u.lon, u.lat], [v.lon, v.lat]) < 45))); }
      }
      join(some(a.add).map((id) => unit(d, id)));
      if (a.drop !== undefined) { const out = some(a.drop); c.u = c.u.filter((id) => !out.includes(id)); }
      if (a.att !== undefined) c.att = sideOf(a.att);
      if (a.far !== undefined) c.far = a.far ? 1 : 0;
      ctx.quiet = true; return "";
    },
    /* takes the estimated damage off both sides, and what is destroyed off the map. The meters stay as they are: the chairs move those themselves.
       n: which estimate the chair saw, so two clicks do not apply it twice */
    "combat.hit"(d, a, ctx) {
      const c = d.combat; if (a.n != null && a.n !== c.n + 1) throw err("applied");
      const f = fight(d); if (!f) throw err("one-side");
      /* the line-up the chair was looking at: when another chair ticked or healed somebody meanwhile, nothing is applied unseen */
      if (a.seen !== undefined && a.seen !== lineOf(d)) throw err("line-up");
      const names = (us) => us.slice(0, 4).map((u) => u.name).join(", ") + (us.length > 4 ? " and " + (us.length - 4) + " more" : "");
      const dead = f.A.concat(f.D).map((l) => { const u = unit(d, l.id); setHp(d, u, l.now); return u; }).filter((u) => u.hp === 0);
      bury(d, dead); c.n += 1;
      return { s: c.att, x: SIDES[c.att].name + " attacked with " + names(f.A) + " against " + names(f.D) + ": " + f.main.done + " damage dealt, " + f.back.done + " struck back" + (dead.length ? ". Destroyed: " + dead.map((u) => u.name).join(", ") : "") };
    },
    "check.yes"(d, a, ctx) {
      const i = d.check.find((q) => q.id === a.id); if (!i) throw err("decided");
      const m = outcome(d, i), S = SIDES[i.s].name, o = other(i.s);
      const us = i.t === "take" ? [] : d.units.filter((u) => i.units.includes(u.id)), who = us.length ? S + ": " + count(us.length, "unit") + " near " + i.place : "", names = " (" + us.map((u) => u.name).join(", ") + ")";
      d.check = d.check.filter((q) => q !== i);
      if (i.t === "take") {
        d.held[i.city] = i.s; delete d.siege[i.city]; d.meter = m; cityGround(d, i.city);
        return { s: i.s, x: i.city + " captured by the " + S + ". Political meters: " + SIDES[o].name + " down to " + m[o] + "%, " + S + " up to " + m[i.s] + "%" };
      }
      if (i.t === "cut") { us.forEach((u) => { u.cut = i.n; }); return { s: i.s, x: who + " cut off from supply" + (i.n > 1 ? " for " + count(i.n, "Reaction") + ", now attacking at half" : "") + names }; }
      d.fell[i.s] += d.meter[i.s] - m[i.s]; d.meter = m;
      bury(d, us);
      return { s: i.s, x: who + " surrendered" + names + ". Political meter down to " + m[i.s] + "%" };
    },
    "check.no"(d, a, ctx) {
      const i = d.check.find((q) => q.id === a.id); if (!i) throw err("decided");
      d.check = d.check.filter((q) => q !== i);
      return { s: i.s, x: i.t === "take" ? i.city + " not captured, by the chair's decision" : SIDES[i.s].name + ": units near " + i.place + (i.t === "cut" ? " not counted as cut off" : " did not surrender") + ", by the chair's decision" };
    },
    "city.set"(d, a, ctx) {
      const s = sideOf(a.s), name = word(a.city); if (!own(CITY, name)) throw err("city");
      if (d.held[name] === s) throw err("held");
      d.held[name] = s; delete d.siege[name]; cityGround(d, name);
      return { s, x: name + " handed over to the " + SIDES[s].name + " by a chair" };
    },
    "admin.set"(d, a, ctx) {
      if (!ctx.admin) throw Object.assign(new Error("forbidden"), { status: 403, error: "forbidden" });
      const parts = [];
      ["r", "b"].forEach((s) => {
        if (a.meter && a.meter[s] != null) { d.meter[s] = int(a.meter[s], 0, 100); parts.push(SIDES[s].name + " meter " + d.meter[s] + "%"); }
        if (a.tok && a.tok[s] != null) { d.tok[s] = int(a.tok[s], 0, 9999); parts.push(SIDES[s].name + " tokens " + d.tok[s]); }
        if (a.inc && a.inc[s] != null) { d.inc[s] = int(a.inc[s], 0, 9999); parts.push(SIDES[s].name + " tokens each turn " + d.inc[s]); }
      });
      if (!parts.length) throw err("empty");
      return { s: "", x: "Administrator override: " + parts.join(", ") };
    }
  };

  /* Undo keeps only what an action changed: whole values for plain fields, and for lists of records only the records it touched. */
  const LISTS = { units: 1, lost: 1 }, SKIP = { v: 1, seq: 1, log: 1, undo: 1 };
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  function diff(a, b) {
    const p = {};
    Object.keys(Object.assign({}, a, b)).forEach((k) => {
      if (SKIP[k] || same(a[k], b[k])) return;
      if (LISTS[k]) {
        const was = new Map((a[k] || []).map((o) => [o.id, o])), now = new Map((b[k] || []).map((o) => [o.id, o])), items = [];
        was.forEach((o, id) => { if (!same(o, now.get(id))) items.push(o); });
        now.forEach((o, id) => { if (!was.has(id)) items.push({ id, gone: 1 }); });
        p[k] = { items, order: (a[k] || []).map((o) => o.id) };
      } else p[k] = { v: a[k] === undefined ? null : a[k] };
    });
    return p;
  }
  function restore(d, p) {
    Object.keys(p).forEach((k) => {
      if (p[k].items) {
        const m = new Map((d[k] || []).map((o) => [o.id, o]));
        p[k].items.forEach((o) => { if (o.gone) m.delete(o.id); else m.set(o.id, o); });
        const out = p[k].order.filter((id) => m.has(id)).map((id) => m.get(id));
        m.forEach((o, id) => { if (!p[k].order.includes(id)) out.push(o); });
        d[k] = out;
      } else d[k] = p[k].v;
    });
  }

  /* the change the Undo button means. Games saved before directives were removed can still hold directive steps: those are passed over. */
  const undoable = (x) => !/^dir\./.test(x.op);
  const lastUndo = (d) => (d.undo || []).find(undoable);

  /* apply(doc, action, ctx) -> new doc. ctx: { u: username, now: ms, admin: bool }. Throws { status, error } when the action breaks a rule. */
  function apply(doc, a, ctx) {
    a = a && typeof a === "object" ? a : {};
    doc = upgrade(doc);
    const d = JSON.parse(JSON.stringify(doc));
    if (a.op === "undo") {
      d.undo = d.undo.filter(undoable);
      if (!d.undo.length) throw err("nothing");
      if (a.k != null && d.undo[0].k !== a.k) throw err("undo-moved");
      const last = d.undo.shift();
      restore(d, last.p);
      const line = d.log.find((l) => !l.un && l.t === last.t && l.x === last.x);
      if (line) line.un = true;   /* kept in the log, left out of the meter history */
      addLog(d, ctx, last.s, "Undid: " + last.x);
      d.v += 1; return d;
    }
    if (a.op === "admin.reset" || a.op === "admin.restore") {
      if (!ctx.admin) throw Object.assign(new Error("forbidden"), { status: 403, error: "forbidden" });
      let n;
      if (a.op === "admin.reset") n = initial(ctx.now);
      else { n = upgrade(a.doc); if (!valid(n)) throw err("backup"); n = JSON.parse(JSON.stringify(n)); n.undo = []; delete n.dirs; delete n.press; n.seq = Math.max(whole(n.seq, 1, 1e9) ? n.seq : 1, nextSeq(n)); }
      n.v = d.v + 1;
      addLog(n, ctx, "", a.op === "admin.reset" ? "Game started over" : "Game restored from a backup");
      return n;
    }
    if (!own(OPS, a.op)) throw err("op");
    const out = OPS[a.op](d, a, ctx), r = typeof out === "string" ? { s: "", x: out } : out;
    tidy(d);
    const p = diff(doc, d);
    if (!Object.keys(p).length) return doc;
    if (ctx.quiet) { d.v += 1; return d; }   /* ticking who fights: nothing for the log, nothing to undo */
    addLog(d, ctx, r.s, r.x);
    const prevUndo = d.undo[0];
    /* a run of small edits to one unit folds into one undo step, and one line in the log */
    if (ctx.fold && prevUndo && prevUndo.op === a.op && prevUndo.id === a.id && ctx.now - prevUndo.t < 120000) {
      const keep = prevUndo.p;
      Object.keys(p).forEach((k) => { if (!keep[k]) keep[k] = p[k]; else if (p[k].items) p[k].items.forEach((o) => { if (!keep[k].items.some((q) => q.id === o.id)) keep[k].items.push(o); }); });
      d.log = d.log.filter((l, i) => !i || l.t !== prevUndo.t || l.x !== prevUndo.x); prevUndo.x = r.x;
      prevUndo.t = ctx.now;
    } else d.undo.unshift({ k: nextId(d, "x"), op: a.op, id: a.id || null, t: ctx.now, by: ctx.u, s: r.s, x: r.x, p });
    if (d.undo.length > 25) d.undo.length = 25;
    d.v += 1;
    return d;
  }
  const ID = /^[a-z][0-9]{1,9}$/, num = (v, lo, hi) => typeof v === "number" && isFinite(v) && v >= lo && v <= hi;
  const whole = (v, lo, hi) => num(v, lo, hi) && Math.round(v) === v, obj = (v) => v != null && typeof v === "object" && !Array.isArray(v);
  const sides = (o, lo, hi) => obj(o) && whole(o.r, lo, hi) && whole(o.b, lo, hi);
  const str = (v, max) => typeof v === "string" && v.length <= max;
  function valid(n) {
    if (!obj(n) || !own(PHASE, n.ph) || !whole(n.day, 1, 99) || !whole(n.turn, 0, 999) || !num(n.at, 0, 1e15) || !whole(n.len, 0, 1e6)) return false;
    if (!sides(n.meter, 0, 100) || !sides(n.tok, 0, 99999) || !sides(n.inc, 0, 99999) || !sides(n.raised, 0, 9999)) return false;
    if (n.spent != null && !sides(n.spent, 0, 99999)) return false;
    if (n.paused != null && !num(n.paused, 0, 1e15)) return false;
    if (n.waiting != null && typeof n.waiting !== "boolean") return false;
    const list = (v, max, ok) => Array.isArray(v) && v.length <= max && v.every((x) => obj(x) && ok(x));
    return list(n.units, 5000, (u) => ID.test(u.id) && (u.s === "r" || u.s === "b") && own(KIND, u.k) && str(u.name, 80) && u.name.length > 0 && ((u.lon == null && u.lat == null) || (num(u.lon, MAP.lon0 - 1, MAP.lon1 + 1) && num(u.lat, MAP.lat0 - 1, MAP.lat1 + 1))) && (u.cut == null || whole(u.cut, 1, FALL_AT)) && (u.hp == null || whole(u.hp, 1, POWER_MAX))) &&
      list(n.lost, 1000, (u) => ID.test(u.id) && (u.s === "r" || u.s === "b") && own(KIND, u.k) && str(u.name, 80) && u.name.length > 0 && str(u.place, 80) && whole(u.turn, 0, 999)) &&
      obj(n.power) && Object.keys(n.power).every((k) => own(KIND, k) && Array.isArray(n.power[k]) && n.power[k].length === 2 && whole(n.power[k][0], 0, POWER_MAX) && whole(n.power[k][1], 1, POWER_MAX)) &&
      obj(n.held) && Object.keys(n.held).length === Object.keys(CITY).length && Object.keys(CITY).every((c) => n.held[c] === "r" || n.held[c] === "b") &&
      obj(n.siege) && Object.keys(n.siege).every((c) => own(CITY, c) && obj(n.siege[c]) && (n.siege[c].s === "r" || n.siege[c].s === "b") && whole(n.siege[c].turn, 0, 999)) && sides(n.fell, 0, FALL_MAX) &&
      list(n.check, 500, (i) => ID.test(i.id) && (i.s === "r" || i.s === "b") && (i.t === "take" ? own(CITY, i.city) : (i.t === "cut" || i.t === "fall") && whole(i.n, 1, FALL_AT) && str(i.place, 80) && Array.isArray(i.units) && i.units.every((id) => ID.test(id)))) &&
      obj(n.combat) && (n.combat.att === "r" || n.combat.att === "b") && Array.isArray(n.combat.u) && n.combat.u.length <= 5000 && n.combat.u.every((id) => str(id, 12) && ID.test(id)) && whole(n.combat.far, 0, 1) && whole(n.combat.n, 0, 1e6) &&
      (n.battles == null || list(n.battles, 2000, (b) => ID.test(b.id))) &&   /* results from when battles were opened and closed: kept, not shown */
      str(n.ground, 60000) && /^(\d{1,5}[rb])+$/.test(n.ground) && n.ground.split(/[rb]/).reduce((t, v) => t + +v, 0) === KOREA.length &&
      list(n.log, 5000, (l) => num(l.t, 0, 1e15) && str(l.x, 10000)) && list(n.hist, 1000, (h) => own(PHASE, h.ph) && num(h.at, 0, 1e15));
  }
  /* the next free number for new ids, so restored records keep unique ids */
  const nextSeq = (n) => 1 + Math.max(0, ...["units", "lost", "battles", "check"].flatMap((k) => (n[k] || []).map((o) => +o.id.slice(1))), ...(n.undo || []).map((x) => (x && typeof x.k === "string" ? +x.k.slice(1) || 0 : 0)));
  function fromFront(front) {
    const ok = Array.isArray(front) && front.length >= 2 && front.length <= 60 && front.every((p) => Array.isArray(p) && num(p[0], 0, 360) && num(p[1], -90, 90)); if (!ok) return START;
    const ring = [[0, front[0][1]], ...front, [360, front[front.length - 1][1]], [360, 90], [0, 90]], g = new Uint8Array(SIZE);
    KOREA.forEach((i) => { const [x, y] = mid(i); let north = false; ring.forEach((a, k) => { const b = ring[(k + 1) % ring.length]; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) north = !north; }); g[i] = north ? 1 : 2; });
    return pack(g);
  }
  /* brings a game saved by an older version up to date. A broken file is handed back as it is, for valid() to refuse. */
  const upgrade = (doc) => toBoard(named(doc));
  /* Games from when battles were opened and closed: the newest open one becomes the Combat board, and units already destroyed in one go on the list.
     Undo steps that would bring such a battle back are dropped, with everything before them. */
  function toBoard(doc) {
    if (!obj(doc) || doc.combat !== undefined || !Array.isArray(doc.units) || !Array.isArray(doc.lost) || !doc.units.every((u) => obj(u) && own(KIND, u.k))) return doc;
    const all = doc.battles == null ? [] : doc.battles; if (!Array.isArray(all) || !all.every((b) => obj(b) && Array.isArray(b.u) && b.u.every(obj))) return doc;
    const open = all.filter((b) => b.open), b = open[0], out = new Set(open.flatMap((x) => x.u.filter((q) => q.x).map((q) => q.id)));
    const d = Object.assign({}, doc, { lost: doc.lost.slice() }), gone = d.units.filter((u) => u.hp === 0 || out.has(u.id)); if (gone.length) bury(d, gone);
    d.combat = { att: b && b.att === "b" ? "b" : "r", u: b ? b.u.map((q) => q.id).filter((id) => d.units.some((u) => u.id === id && placed(u))) : [], far: b && obj(b.o) && b.o.far ? 1 : 0, n: 0 };
    if (Array.isArray(doc.undo)) { const i = doc.undo.findIndex((x) => obj(x) && obj(x.p) && x.p.battles); d.undo = gone.length ? [] : i < 0 ? doc.undo : doc.undo.slice(0, i); }
    if (!all.length) delete d.battles;
    return d;
  }
  /* Games saved before units had names held one stack per country and kind: each stack becomes that many named units. */
  function named(doc) {
    /* games made before the clock waited for Start: one that never left its opening phase goes back to not started */
    if (obj(doc) && doc.waiting === undefined && doc.ph === "idp" && doc.turn === 0 && Array.isArray(doc.hist) && doc.hist.length === 1) doc = Object.assign({}, doc, { waiting: true, paused: null });
    /* games from before cities could be taken: everyone holds what they started with */
    if (obj(doc) && doc.held === undefined) doc = Object.assign({}, doc, holders());
    /* games from before units had an attack and a strength: every unit is at full strength, and nobody was listed as destroyed */
    if (obj(doc) && doc.lost === undefined) doc = Object.assign({}, doc, { lost: [], power: {} });
    /* games from when the front line was drawn by hand: what lay north of it is the Pact's, and units beyond it hold ground there */
    if (obj(doc) && doc.ground === undefined && Array.isArray(doc.units) && doc.units.every((u) => obj(u) && own(KIND, u.k))) {
      doc = Object.assign({}, doc, { ground: fromFront(doc.front) }); delete doc.front;
      if (obj(doc.held) && Object.keys(CITY).every((n) => own(NUM, doc.held[n]))) claim(doc, everyone(doc));
    }
    const stack = (u) => obj(u) && u.name == null && own(KIND, u.k);
    if (!obj(doc) || !Array.isArray(doc.units) || !Array.isArray(doc.battles) || !doc.units.some(stack)) return doc;
    if (!doc.units.every((u) => obj(u) && typeof u.id === "string") || !doc.battles.every((b) => obj(b) && typeof b.id === "string" && Array.isArray(b.u))) return doc;
    const d = JSON.parse(JSON.stringify(doc)), units = [];
    d.seq = Math.max(whole(d.seq, 1, 1e9) ? d.seq : 1, nextSeq(d));
    d.units.forEach((u) => {
      if (!stack(u)) return units.push(u);
      const n = Math.max(1, Math.min(RAISE_MAX, Math.round(u.n) || 1)), base = (typeof u.c === "string" ? u.c.slice(0, 20) + " " : "") + KIND[u.k].name.toLowerCase();
      const made = freeNames(units, u.s, base, n, false).map((name, i) => ({ id: i ? nextId(d, "u") : u.id, s: u.s, k: u.k, name, lon: u.lon, lat: u.lat }));
      units.push(...made);
      d.battles.forEach((b) => {
        const at = b.open ? b.u.findIndex((q) => q.id === u.id) : -1; if (at < 0) return;
        const lost = b.u[at].x || 0;
        b.u.splice(at, 1, ...made.map((m, i) => ({ id: m.id, x: i < lost ? 1 : 0 })));
      });
    });
    d.units = units; d.undo = [];   /* old undo steps point at stacks that are gone */
    return d;
  }
  /* what the war has cost each side, in troops, tanks, guns, ships and planes: every unit destroyed, and the strength missing from those still in the field */
  function losses(d) {
    const out = { r: {}, b: {} }, add = (s, k, part) => { const K = KIND[k], n = K.what === "troops" ? Math.round(K.per * part) : Math.floor(K.per * part + 1e-9); if (n > 0) out[s][K.what] = (out[s][K.what] || 0) + n; };
    d.lost.forEach((u) => add(u.s, u.k, 1)); d.units.forEach((u) => add(u.s, u.k, 1 - hpOf(d, u) / power(d, u.k).hp));
    return out;
  }
  /* The game as anyone may see it. A small force behind enemy lines must not give itself away: its patch of ground is drawn as the enemy's, and it does
     not make anything contested. The patch shows once more than QUIET land units hold it, or once it has a city of theirs. */
  const QUIET = 3;
  function inPublic(d) {
    const g = unpack(d.ground), out = g.slice(), seen = new Uint8Array(SIZE), force = new Map(), towns = new Set(), parts = [], land = d.units.filter((u) => placed(u) && isLand(u));
    land.forEach((u) => { const i = ashore([u.lon, u.lat], 12, (j) => g[j] === NUM[u.s]); if (i >= 0) force.set(i, (force.get(i) || 0) + 1); });
    Object.keys(CITY).forEach((n) => { const i = ashore(cityAt(n), 12, (j) => g[j] === NUM[d.held[n]]); if (i >= 0) towns.add(i); });
    KOREA.forEach((i) => { if (!seen[i]) { const me = g[i], part = flood([i], (j) => g[j] === me, seen); parts.push({ me, part, show: part.some((j) => towns.has(j) || APART[j]) || part.reduce((t, j) => t + (force.get(j) || 0), 0) > QUIET }); } });
    [1, 2].forEach((me) => { const own = parts.filter((p) => p.me === me).sort((a, b) => b.part.length - a.part.length); if (own.length) own[0].show = true; });   /* a side's main ground always shows */
    parts.forEach((p) => { if (!p.show) p.part.forEach((j) => { out[j] = 3 - p.me; }); });
    return Object.assign({}, d, { ground: pack(out), units: land.filter((u) => ashore([u.lon, u.lat], HOLD_KM, (j) => out[j] === NUM[u.s]) >= 0) });
  }
  /* What anyone may see without an account: the meters, who holds which ground and city, what is contested, and the losses.
     Never a unit, its name or its place, nor a small force behind enemy lines, the phase, tokens, the log or what the chairs still have to decide. hot: the contested cells, packed like the ground */
  function viewerOf(d, now) {
    const open = inPublic(d);
    return { v: d.v, now, meter: d.meter, ground: open.ground, hot: pack(disputed(open)), held: d.held, siege: Object.fromEntries(Object.keys(d.siege).filter((n) => !contested(d, n) || contested(open, n)).map((n) => [n, 1])), losses: losses(d) };
  }

  return { SIDES, NAME_MAX, TRAIN_COST, upgrade, KIND, PHASE, CITIES, MAP, TOKENS, UNIT_LIMIT, METER_START, COLLAPSE, CONSCRIPT_MIN, CONSCRIPT_MAX,
    CITY, LAND, initial, apply, lastUndo, nextSteps, remaining, phaseName, where, nearest, km, losses, viewerOf, valid, contested, cutOff, outcome, other, isLand, unpack, disputed, provinces, cellAt, KOREA, HOLD_KM, power, hpOf, percent, attackOf, fight, lineOf, WEAK, SPENT, LAST, POWER, POWER_MAX };
});
