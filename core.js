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
  const FRONT_START = [[124.55, 38], [125.6, 38], [126.6, 38], [127.6, 38], [128.7, 38]];
  /* House rules for cities and supply: the draft has none. s: who holds it at the start. port: can supply the UN. cap: a capital, worth more. */
  const CITY = {
    Pyongyang: { s: "r", cap: 1 }, Wonsan: { s: "r", port: 1 }, Hungnam: { s: "r", port: 1 }, Sinuiju: { s: "r" }, Chongjin: { s: "r", port: 1 },
    Seoul: { s: "b", cap: 1 }, Incheon: { s: "b", port: 1 }, Kaesong: { s: "b" }, Gangneung: { s: "b", port: 1 }, Daejeon: { s: "b" }, Daegu: { s: "b" }, Gwangju: { s: "b" }, Busan: { s: "b", port: 1 }
  };
  const TAKE_KM = 15, ZONE_KM = 30, SEA_KM = 50, FALL_AT = 3, FALL_MAX = 10;
  /* The mainland as a grid, row by row from the north west: s sea, k Korea, n the land north of it. Made by scripts/land.py. Supply is traced over it. */
  const LAND = { lon: 123, lat: 43.5, step: 0.1, cols: 80, rows: 96, cells: "469n2k77n5k75n5k62n3k10n6k3n1s58n1k10n9k3n1s67n9k2n2s62n15k1n2s62n12k6s49n5k7n11k8s48n23k9s48n22k10s48n21k11s38n2k7n3k1n17k12s36n5k6n1k4n15k13s36n7k10n14k13s35n15k2n15k13s34n34k12s33n35k12s33n34k13s31n36k13s30n38k12s27n40k13s25n39k16s23n39k18s21n41k18s19n41k20s17n41k22s16n41k23s14n42k24s14n40k26s13n36k31s12n2s34k32s3n1s1n11s30k50s1k2s26k51s1k5s24k58s22k58s20k1s1k58s20k59s23k56s26k54s27k52s30k51s31k48s33k46s34k45s36k44s36k44s37k41s39k45s36k43s7k1s30k45s4k2s4k1s25k44s2k6s1k1s27k53s28k55s25k55s26k55s26k54s27k53s27k54s26k49s31k48s33k46s34k48s32k48s1k1s29k49s1k1s30k50s29k51s29k51s29k52s28k1s1k50s30k51s28k51s29k50s30k50s30k49s30k50s30k49s30k50s29k49s24k3s1k54s22k1s1k56s13k2s3k2s5k55s11k5s2k5s1k56s8k1s3k67s8k1s4k66s3k1s4k2s1k73s4k361s".replace(/(\d+)([skn])/g, (m, n, c) => c.repeat(+n)) };

  const err = (code) => Object.assign(new Error(code), { status: 400, error: code });
  const own = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
  const int = (v, lo, hi) => { const n = Math.round(Number(v)); if (!isFinite(n) || n < lo || n > hi) throw err("number"); return n; };
  /* typed text: control characters, invisible ones and text-direction overrides are dropped, so nothing reads backwards or looks empty */
  const text = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g, "").trim().slice(0, max);
  const sideOf = (v) => { if (v !== "r" && v !== "b") throw err("side"); return v; };
  const coord = (lon, lat) => {
    lon = Number(lon); lat = Number(lat);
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
      units: [], front: FRONT_START.map((p) => p.slice()), battles: [], log: [], undo: [], ...ground()
    };
  }
  /* who holds which city, which are contested and since which Reaction, what the chairs still have to decide, and the meter already lost to surrenders this Reaction */
  function ground() { return { held: Object.fromEntries(Object.keys(CITY).map((n) => [n, CITY[n].s])), siege: {}, check: [], fell: { r: 0, b: 0 } }; }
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
  /* The land units of both sides with no way back to supply. A route may not cross ground within 30 km of an enemy land unit, unless one of
     its own land units is nearer: otherwise every unit on the front line would count as cut off. Supply comes from China and the Soviet Union
     for the Pact, from held ports for the UN, and for both over the beach from their own landing craft. Warships close by shut a port or a
     beach unless the side has warships there too. Units on islands, at sea or in Japan have no road to trace and never count. */
  function cutOff(d) {
    const out = new Set(), N = LAND.cells.length, W = LAND.cols;
    const col = (lon) => Math.floor((lon - LAND.lon) / LAND.step), row = (lat) => Math.floor((LAND.lat - lat) / LAND.step);
    const mid = (i) => [LAND.lon + ((i % W) + 0.5) * LAND.step, LAND.lat - (Math.floor(i / W) + 0.5) * LAND.step];
    const around = (at, r, f) => { const c = col(at[0]), t = row(at[1]); for (let y = Math.max(0, t - 5); y <= Math.min(LAND.rows - 1, t + 5); y++) for (let x = Math.max(0, c - 5); x <= Math.min(W - 1, c + 5); x++) { const i = y * W + x, k = km(mid(i), at); if (k <= r) f(i, k); } };
    const ashore = (at, r) => { let best = -1, far = Infinity; around(at, r, (i, k) => { if (LAND.cells[i] !== "s" && k < far) { far = k; best = i; } }); return best; };
    const nearestOf = (us) => { const a = new Float64Array(N).fill(Infinity); us.forEach((u) => around([u.lon, u.lat], ZONE_KM, (i, k) => { if (k < a[i]) a[i] = k; })); return a; };
    ["r", "b"].forEach((s) => {
      const mine = standing(d, s, isLand); if (!mine.length) return;
      const foe = nearestOf(standing(d, other(s), isLand)), own_ = nearestOf(mine);
      const open = (i) => LAND.cells[i] !== "s" && !(foe[i] <= ZONE_KM && foe[i] < own_[i]);
      const seen = new Uint8Array(N), todo = [], from = (i) => { if (i >= 0 && !seen[i] && open(i)) { seen[i] = 1; todo.push(i); } };
      const shut = (at) => anyNear(standing(d, other(s), isWarship), at, SEA_KM) && !anyNear(standing(d, s, isWarship), at, SEA_KM);
      if (s === "r") for (let i = 0; i < N; i++) { if (LAND.cells[i] === "n") from(i); }
      else Object.keys(CITY).forEach((n) => { if (CITY[n].port && d.held[n] === s && !shut(cityAt(n))) from(ashore(cityAt(n), ZONE_KM)); });
      standing(d, s, (u) => u.k === "landing").forEach((u) => { if (!shut([u.lon, u.lat])) around([u.lon, u.lat], ZONE_KM, from); });
      while (todo.length) { const i = todo.pop(), x = i % W; if (x) from(i - 1); if (x < W - 1) from(i + 1); if (i >= W) from(i - W); if (i < N - W) from(i + W); }
      mine.forEach((u) => {
        const i = ashore([u.lon, u.lat], 25); if (i < 0) return;
        const x = i % W, y = Math.floor(i / W); let ok = false;
        for (let b = Math.max(0, y - 1); b <= Math.min(LAND.rows - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(W - 1, x + 1); a++) if (seen[b * W + a]) ok = true;
        if (!ok) out.add(u.id);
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
  function tidy(d) { d.check = d.check.filter((i) => (i.t === "take" ? d.held[i.city] !== i.s : i.units.some((id) => d.units.some((u) => u.id === id)))); }
  const inOpenBattle = (d, id) => d.battles.some((b) => b.open && b.u.some((q) => q.id === id));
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
      const to = String(a.to || ""), ok = nextSteps(d).some((n) => n.to === to);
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
      const add = int(a.add, -3600, 3600);
      d.len = Math.max(60, d.len + add);
      return (add > 0 ? "Added " : "Took off ") + Math.abs(Math.round(add / 60)) + " minutes";
    },
    "phase.pause"(d, a, ctx) {
      if (d.waiting) throw err("waiting");
      if (d.paused) { d.at += ctx.now - d.paused; d.paused = null; return "Clock restarted"; }
      d.paused = ctx.now; return "Clock paused";
    },
    "unit.move"(d, a, ctx) {
      const ids = Array.isArray(a.ids) ? [...new Set(a.ids)].slice(0, 500) : [a.id];
      if (!ids.length) throw err("units");
      const us = ids.map((id) => unit(d, id)), [lon, lat] = coord(a.lon, a.lat);
      /* anti-aircraft can be put on the map, but not moved afterwards */
      if (!ctx.admin && us.some((u) => u.k === "aa" && placed(u))) throw err("immobile");
      /* a unit marked as cut off can only fight its way out: it moves while it is in a battle, or once a way back is open */
      const held = ctx.admin ? [] : us.filter((u) => u.cut && !inOpenBattle(d, u.id));
      if (held.length) { const cut = cutOff(d); if (held.some((u) => cut.has(u.id))) throw err("cut-off"); }
      const fresh = us.every((u) => !placed(u)), at = where(lon, lat);
      us.forEach((u) => { u.lon = lon; u.lat = lat; });
      return { s: us[0].s, x: (us.length === 1 ? us[0].name : us.length + " " + SIDES[us[0].s].name + " units") + (fresh ? " placed " + at.replace(/^At/, "at") : " moved " + at.replace(/^At/, "to")) };
    },
    "unit.rename"(d, a, ctx) {
      const u = unit(d, a.id), was = u.name, name = text(a.name, NAME_MAX);
      if (!name) throw err("name");
      u.name = name;
      return { s: u.s, x: was + " renamed to " + name };
    },
    "unit.remove"(d, a, ctx) {
      const u = unit(d, a.id);
      /* a unit in an open battle stays until the battle closes, so its loss is not lost */
      if (inOpenBattle(d, u.id)) throw err("in-battle");
      d.units = d.units.filter((x) => x !== u);
      return { s: u.s, x: u.name + " (" + KIND[u.k].name.toLowerCase() + ") removed by hand" };
    },
    "unit.train"(d, a, ctx) {
      const u = unit(d, a.id); if (u.k !== "militia") throw err("militia");
      if (d.tok[u.s] < TRAIN_COST) throw err("tokens");
      d.tok[u.s] -= TRAIN_COST; d.spent[u.s] += TRAIN_COST; u.k = "infantry";
      return { s: u.s, x: u.name + " trained from militia into infantry for " + TRAIN_COST + " tokens" };
    },
    research(d, a, ctx) {
      const s = sideOf(a.s), n = int(a.n, 1, 600);
      if (n > d.tok[s]) throw err("tokens");
      d.tok[s] -= n; d.spent[s] += n; d.inc[s] += Math.floor(n / 3);
      return { s, x: SIDES[s].name + " spent " + n + " tokens on research" };
    },
    raise(d, a, ctx) {
      const s = sideOf(a.s), mode = String(a.mode || "buy");
      if (!MODES.includes(mode)) throw err("mode");
      /* one type at a time, or several lines at once: a conscription mixes types */
      const lines = (Array.isArray(a.items) ? a.items.slice(0, 40) : [a]).map((l) => {
        l = l && typeof l === "object" ? l : {};
        const k = String(l.k || ""); if (!own(KIND, k)) throw err("kind");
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
        const names = freeNames(d.units, s, l.name || KIND[l.k].name, l.count, !!l.name);
        names.forEach((name) => d.units.push({ id: nextId(d, "u"), s, k: l.k, name }));
        const kind = KIND[l.k].name.toLowerCase();
        return l.count === 1 ? names[0] + " (" + kind + ")" : l.count + " " + kind + " (" + names[0] + " to " + names[l.count - 1] + ")";
      });
      ctx.made = d.units[d.units.length - 1].id;
      const how = { buy: " for " + cost + " tokens", conscription: " by conscription", ability: " with a character ability", setup: " for the starting set-up" }[mode];
      return { s, x: SIDES[s].name + " added " + added.join(", ") + how };
    },
    "meter.adjust"(d, a, ctx) {
      const s = sideOf(a.s), by = int(a.d, -100, 100), why = text(a.why, 200);
      d.meter[s] = Math.max(0, Math.min(100, d.meter[s] + by));
      return { s, x: SIDES[s].name + " political meter " + (by >= 0 ? "up " : "down ") + Math.abs(by) + " to " + d.meter[s] + "%" + (why ? ": " + why : "") };
    },
    "front.set"(d, a, ctx) {
      if (!Array.isArray(a.pts) || a.pts.length < 2) throw err("front");
      if (a.pts.length > 60) throw err("front-long");
      d.front = a.pts.map((p) => coord(p && p[0], p && p[1]));
      return { s: "", x: "Front line redrawn" };
    },
    "battle.open"(d, a, ctx) {
      const ids = Array.isArray(a.units) ? [...new Set(a.units)].slice(0, 200) : [];
      if (!ids.length) throw err("units");
      const us = ids.map((id) => unit(d, id)), att = us[0].s, mid = us[0];
      if (!us.every(placed)) throw err("unplaced");
      const b = { id: nextId(d, "b"), at: ctx.now, turn: d.turn, place: nearest(mid.lon, mid.lat), att, u: [], res: null, mr: 0, mb: 0, note: "", open: true };
      us.forEach((u) => b.u.push({ id: u.id, x: 0 }));
      /* enemies close by are pulled in; the chair can take them out again */
      d.units.forEach((v) => { if (v.s !== att && placed(v) && !b.u.some((q) => q.id === v.id) && us.some((u) => km([u.lon, u.lat], [v.lon, v.lat]) < 45)) b.u.push({ id: v.id, x: 0 }); });
      d.battles.unshift(b);
      ctx.made = b.id;
      return { s: att, x: "Battle opened near " + b.place };
    },
    "battle.set"(d, a, ctx) {
      const b = d.battles.find((q) => q.id === a.id); if (!b) throw err("battle");
      if (!b.open) throw err("closed");
      [].concat(a.add || []).slice(0, 200).forEach((id) => { const u = unit(d, id); if (!placed(u)) throw err("unplaced"); if (!b.u.some((q) => q.id === u.id)) b.u.push({ id: u.id, x: 0 }); });
      if (a.drop) b.u = b.u.filter((q) => q.id !== a.drop);
      if (a.lose) {
        const q = b.u.find((z) => z.id === a.lose.id); if (!q) throw err("unit");
        q.x = int(a.lose.x, 0, 1);
      }
      if (a.res !== undefined) { if (![null, "att", "def", "draw"].includes(a.res)) throw err("result"); b.res = a.res; }
      if (a.mr !== undefined) b.mr = int(a.mr, -100, 100);
      if (a.mb !== undefined) b.mb = int(a.mb, -100, 100);
      if (a.dmr != null) b.mr = Math.max(-100, Math.min(100, b.mr + int(a.dmr, -100, 100)));
      if (a.dmb != null) b.mb = Math.max(-100, Math.min(100, b.mb + int(a.dmb, -100, 100)));
      if (a.note !== undefined) b.note = text(a.note, 2000);
      if (a.att !== undefined) b.att = sideOf(a.att);
      ctx.quiet = true;
      return { s: b.att, x: "Battle near " + b.place + " changed" };
    },
    "battle.close"(d, a, ctx) {
      const b = d.battles.find((q) => q.id === a.id); if (!b) throw err("battle");
      if (!b.open) throw err("closed");
      if (!b.res) throw err("result");
      const lost = { r: 0, b: 0 }, names = [], gone = new Set();
      b.u.forEach((q) => {
        const u = d.units.find((v) => v.id === q.id); if (!u) return;
        q.s = u.s; q.k = u.k; q.name = u.name;   /* the record keeps who was there, even once they are off the map */
        if (q.x) { lost[u.s] += 1; names.push(u.name); gone.add(u.id); }
      });
      d.units = d.units.filter((u) => !gone.has(u.id));
      d.meter.r = Math.max(0, Math.min(100, d.meter.r + b.mr)); d.meter.b = Math.max(0, Math.min(100, d.meter.b + b.mb));
      b.open = false; b.done = ctx.now;
      const res = b.res === "draw" ? "both sides pulled back" : (b.res === "att") === (b.att === "r") ? "the Communist Pact won" : "the UN Joint Task Force won";
      return { s: b.att, x: "Battle near " + b.place + " closed: " + res + ". Lost " + lost.r + " Communist Pact and " + lost.b + " UN Joint Task Force units" + (names.length ? " (" + names.join(", ") + ")" : "") + (b.note ? ". " + b.note : "") };
    },
    "check.yes"(d, a, ctx) {
      const i = d.check.find((q) => q.id === a.id); if (!i) throw err("decided");
      const m = outcome(d, i), S = SIDES[i.s].name, o = other(i.s);
      const us = i.t === "take" ? [] : d.units.filter((u) => i.units.includes(u.id)), who = us.length ? S + ": " + count(us.length, "unit") + " near " + i.place : "", names = " (" + us.map((u) => u.name).join(", ") + ")";
      if (i.t === "fall" && us.some((u) => inOpenBattle(d, u.id))) throw err("in-battle");
      d.check = d.check.filter((q) => q !== i);
      if (i.t === "take") {
        d.held[i.city] = i.s; delete d.siege[i.city]; d.meter = m;
        return { s: i.s, x: i.city + " captured by the " + S + ". Political meters: " + SIDES[o].name + " down to " + m[o] + "%, " + S + " up to " + m[i.s] + "%" };
      }
      if (i.t === "cut") { us.forEach((u) => { u.cut = i.n; }); return { s: i.s, x: who + " cut off from supply" + (i.n > 1 ? " for " + count(i.n, "Reaction") + ", now at half strength" : "") + names }; }
      d.fell[i.s] += d.meter[i.s] - m[i.s]; d.meter = m;
      d.units = d.units.filter((u) => !us.includes(u));
      return { s: i.s, x: who + " surrendered" + names + ". Political meter down to " + m[i.s] + "%" };
    },
    "check.no"(d, a, ctx) {
      const i = d.check.find((q) => q.id === a.id); if (!i) throw err("decided");
      d.check = d.check.filter((q) => q !== i);
      return { s: i.s, x: i.t === "take" ? i.city + " not captured, by the chair's decision" : SIDES[i.s].name + ": units near " + i.place + (i.t === "cut" ? " not counted as cut off" : " did not surrender") + ", by the chair's decision" };
    },
    "city.set"(d, a, ctx) {
      const s = sideOf(a.s), name = String(a.city || ""); if (!own(CITY, name)) throw err("city");
      if (d.held[name] === s) throw err("held");
      d.held[name] = s; delete d.siege[name];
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
  const LISTS = { units: 1, battles: 1 }, SKIP = { v: 1, seq: 1, log: 1, undo: 1 };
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
      if (line) line.un = true;   /* kept in the log, left off the timeline */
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
    if (!ctx.quiet) addLog(d, ctx, r.s, r.x);
    const prevUndo = d.undo[0];
    /* small edits to an open battle fold into one undo step */
    if (ctx.quiet && prevUndo && prevUndo.op === a.op && prevUndo.id === a.id && ctx.now - prevUndo.t < 120000) {
      const keep = prevUndo.p;
      Object.keys(p).forEach((k) => { if (!keep[k]) keep[k] = p[k]; else if (p[k].items) p[k].items.forEach((o) => { if (!keep[k].items.some((q) => q.id === o.id)) keep[k].items.push(o); }); });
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
    return list(n.units, 5000, (u) => ID.test(u.id) && (u.s === "r" || u.s === "b") && own(KIND, u.k) && str(u.name, 80) && u.name.length > 0 && ((u.lon == null && u.lat == null) || (num(u.lon, MAP.lon0 - 1, MAP.lon1 + 1) && num(u.lat, MAP.lat0 - 1, MAP.lat1 + 1))) && (u.cut == null || whole(u.cut, 1, FALL_AT))) &&
      obj(n.held) && Object.keys(n.held).length === Object.keys(CITY).length && Object.keys(CITY).every((c) => n.held[c] === "r" || n.held[c] === "b") &&
      obj(n.siege) && Object.keys(n.siege).every((c) => own(CITY, c) && obj(n.siege[c]) && (n.siege[c].s === "r" || n.siege[c].s === "b") && whole(n.siege[c].turn, 0, 999)) && sides(n.fell, 0, FALL_MAX) &&
      list(n.check, 500, (i) => ID.test(i.id) && (i.s === "r" || i.s === "b") && (i.t === "take" ? own(CITY, i.city) : (i.t === "cut" || i.t === "fall") && whole(i.n, 1, FALL_AT) && str(i.place, 80) && Array.isArray(i.units) && i.units.every((id) => ID.test(id)))) &&
      list(n.battles, 2000, (b) => ID.test(b.id) && (b.att === "r" || b.att === "b") && str(b.place, 80) && Array.isArray(b.u) && b.u.every((q) => obj(q) && ID.test(q.id) && whole(q.x || 0, 0, 99999) && (q.k == null || own(KIND, q.k)) && (q.name == null || str(q.name, 80))) && whole(b.mr, -100, 100) && whole(b.mb, -100, 100)) &&
      Array.isArray(n.front) && n.front.length >= 2 && n.front.length <= 60 && n.front.every((p) => Array.isArray(p) && num(p[0], MAP.lon0, MAP.lon1) && num(p[1], MAP.lat0, MAP.lat1)) &&
      list(n.log, 5000, (l) => num(l.t, 0, 1e15) && str(l.x, 10000)) && list(n.hist, 1000, (h) => own(PHASE, h.ph) && num(h.at, 0, 1e15));
  }
  /* the next free number for new ids, so restored records keep unique ids */
  const nextSeq = (n) => 1 + Math.max(0, ...["units", "battles", "check"].flatMap((k) => (n[k] || []).map((o) => +o.id.slice(1))), ...(n.undo || []).map((x) => (x && typeof x.k === "string" ? +x.k.slice(1) || 0 : 0)));
  /* Games saved before units had names held one stack per country and kind: each stack becomes that many named units.
     A broken file is handed back as it is, for valid() to refuse. */
  function upgrade(doc) {
    /* games made before the clock waited for Start: one that never left its opening phase goes back to not started */
    if (obj(doc) && doc.waiting === undefined && doc.ph === "idp" && doc.turn === 0 && Array.isArray(doc.hist) && doc.hist.length === 1) doc = Object.assign({}, doc, { waiting: true, paused: null });
    /* games from before cities could be taken: everyone holds what they started with */
    if (obj(doc) && doc.held === undefined) doc = Object.assign({}, doc, ground());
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
  /* what a Viewer account may see */
  function viewerOf(d, now) {
    return { v: d.v, day: d.day, ph: d.ph, turn: d.turn, phase: phaseName(d), meter: d.meter, left: remaining(d, now), len: d.len, paused: !!d.paused, waiting: !!d.waiting, hist: d.hist.filter((h) => h.day === d.day).map((h) => ({ ph: h.ph, turn: h.turn })), now };
  }

  return { SIDES, NAME_MAX, TRAIN_COST, upgrade, KIND, PHASE, CITIES, MAP, TOKENS, UNIT_LIMIT, METER_START, COLLAPSE, CONSCRIPT_MIN, CONSCRIPT_MAX,
    CITY, LAND, initial, apply, lastUndo, nextSteps, remaining, phaseName, where, nearest, km, viewerOf, valid, contested, cutOff, outcome, other, isLand };
});
