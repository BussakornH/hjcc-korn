/* SENTINEL Korean War: the game rules and every change to the game, in one place.
   The server runs apply() for every change and stores the result; the pages load the same file to show the same rule checks.
   Numbers come from the draft HSOC Rules of Procedure (KMIDS MUN III). Where the draft says nothing, the chairs decide. */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make();
  else root.Core = make();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const SIDES = {
    r: { name: "Communist", long: "Communist side", countries: ["North Korea", "China", "Soviet Union", "North Vietnam"] },
    b: { name: "United Nations", long: "United Nations side", countries: ["South Korea", "United States", "Japan", "Australia"] }
  };
  /* Where a country's new units appear, on land and at sea. The chairs move them from there. */
  const COUNTRY = {
    "North Korea": { s: "r", land: [125.75, 39.02], sea: [124.3, 38.55], at: "Pyongyang" },
    "China": { s: "r", land: [124.39, 40.13], sea: [123.9, 39.55], at: "Dandong" },
    "Soviet Union": { s: "r", land: [131.9, 43.12], sea: [132.0, 42.75], at: "Vladivostok" },
    "North Vietnam": { s: "r", land: [123.43, 41.8], sea: [121.6, 38.6], at: "Shenyang" },
    "South Korea": { s: "b", land: [126.98, 37.57], sea: [125.5, 36.9], at: "Seoul" },
    "United States": { s: "b", land: [129.05, 35.15], sea: [128.9, 34.5], at: "Busan" },
    "Japan": { s: "b", land: [130.4, 33.59], sea: [129.9, 34.15], at: "Fukuoka" },
    "Australia": { s: "b", land: [132.56, 34.25], sea: [130.6, 34.3], at: "Kure" }
  };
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
  const TOKENS = 120, UNIT_LIMIT = 10, PRESS_LIMIT = 3, METER_START = 80, COLLAPSE = 15;
  const CONSCRIPT_MIN = 20, CONSCRIPT_MAX = 40;
  const CATS = {
    move: "Move units", raise: "Raise units", conscription: "Conscription", press: "Press release", propaganda: "Propaganda",
    research: "Research", espionage: "Espionage", sabotage: "Sabotage", assassination: "Assassination", diplomacy: "Diplomacy", ability: "Character ability", other: "Other"
  };
  const VERDICT = { ok: "Approved", chg: "Approved with changes", no: "Refused" };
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

  const err = (code) => Object.assign(new Error(code), { status: 400, error: code });
  const own = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
  const int = (v, lo, hi) => { const n = Math.round(Number(v)); if (!isFinite(n) || n < lo || n > hi) throw err("number"); return n; };
  const text = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max);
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
      v: 1, seq: 1, day: 1, ph: "idp", turn: 0, at: now, len: PHASE.idp.max * 60, paused: null,
      hist: [{ ph: "idp", turn: 0, day: 1, at: now }],
      meter: { r: METER_START, b: METER_START }, tok: { r: TOKENS, b: TOKENS }, inc: { r: TOKENS, b: TOKENS },
      raised: { r: 0, b: 0 }, press: { r: 0, b: 0 }, spent: { r: 0, b: 0 },
      units: [], front: FRONT_START.map((p) => p.slice()), dirs: [], battles: [], log: [], undo: []
    };
  }
  const phaseName = (d) => (d.ph === "dp" || d.ph === "rp" ? PHASE[d.ph].name + " " + d.turn : PHASE[d.ph].name);
  /* what the operator's main button starts next */
  function nextSteps(d) {
    if (d.ph === "idp") return [{ to: "dp", label: "Start Deliberation 1" }];
    if (d.ph === "dp") return [{ to: "rp", label: "Start Reaction " + d.turn }];
    if (d.ph === "rp") return [{ to: "dp", label: "Start Deliberation " + (d.turn + 1) }, { to: "cp", label: "End the day" }];
    return [{ to: "day", label: "Start day " + (d.day + 1) }];
  }
  function remaining(d, now) {
    const ran = ((d.paused || now) - d.at) / 1000;
    return Math.round(d.len - ran);
  }

  /* ---------- rule checks for a directive: [kind, text], kind is ok | warn | no ---------- */
  function checks(d, x) {
    const out = [], who = SIDES[x.s] ? SIDES[x.s].name : "";
    out.push(["ok", x.type === "cabinet" ? "Sent as a cabinet directive." : "Sent as a personal directive."]);
    if (x.cat === "espionage") out.push(x.type === "cabinet" ? ["ok", "Espionage sent by the whole cabinet, as the rules ask."] : ["no", "Espionage has to be a cabinet directive. The rules say to refuse it."]);
    if (x.cat === "conscription") {
      if (x.type !== "cabinet") out.push(["no", "Conscription has to come from the whole cabinet."]);
      out.push(x.all ? ["ok", "The entire cabinet agreed."] : ["no", "The entire cabinet has to agree to conscription."]);
      const n = Number(x.n) || 0;
      out.push(n >= CONSCRIPT_MIN && n <= CONSCRIPT_MAX ? ["ok", n + " units is inside the 20 to 40 the rules allow."] : ["no", "Conscription raises 20 to 40 units. This asks for " + n + "."]);
    }
    if (x.cat === "press") {
      const used = (d.press && d.press[x.s]) || 0;
      out.push(used < PRESS_LIMIT ? ["ok", who + " has used " + used + " of 3 press releases this Deliberation."] : ["warn", who + " has used all 3 press releases this Deliberation. Only a chair can allow another."]);
    }
    if (x.cat === "raise") {
      const left = UNIT_LIMIT - ((d.raised && d.raised[x.s]) || 0);
      out.push(left > 0 ? ["ok", who + " can raise " + left + " more " + (left === 1 ? "unit" : "units") + " this turn, " + d.tok[x.s] + " tokens left."] : ["warn", who + " has raised 10 units this turn. Only character abilities can add more."]);
    }
    if (x.cat === "research") out.push(["ok", "Every 3 tokens spent adds 1 token to each later Deliberation."]);
    if (x.cat === "assassination") out.push(["warn", "Assassination can target one person, never a whole cabinet."]);
    if (x.cat === "sabotage") out.push(["warn", "The draft rules do not finish Sabotage, so the chair decides what it does."]);
    if (x.ab) out.push(["ok", "Names the character ability it uses."]);
    if (x.type === "personal" && d.meter[x.s] < 40) out.push(["warn", who + " political meter is at " + d.meter[x.s] + "%. A low meter can hold back personal directives."]);
    if (d.ph !== "dp") out.push(["warn", "Directives are written during Deliberation. It is " + phaseName(d) + " now."]);
    return out;
  }
  const bestVerdict = (list) => (list.some((c) => c[0] === "no") ? "no" : "ok");

  /* ---------- changes ---------- */
  const nextId = (d, p) => p + d.seq++;
  const unit = (d, id) => { const u = d.units.find((x) => x.id === id); if (!u) throw err("unit"); return u; };
  function addLog(d, ctx, s, x) { d.log.unshift({ t: ctx.now, s: s || "", x, by: ctx.u }); if (d.log.length > 600) d.log.length = 600; }
  /* Each kind has its own spot in a small grid around the staging point (column, row), far enough apart to read at the default zoom. */
  const SLOT = { militia: [0, 0], infantry: [1, 0], special: [2, 0], tank: [0, 1], artillery: [1, 1], aa: [2, 1], fighter: [0, 2], bomber: [1, 2], cas: [2, 2], capital: [0, 0], light: [1, 0], sub: [0, 1], landing: [1, 1] };
  function stagingSpot(c, k) {
    const C = COUNTRY[c], sea = KIND[k].dom === "sea", base = sea ? C.sea : C.land, [col, row] = SLOT[k], mid = sea ? 0.5 : 1;
    const dx = sea ? 0.45 : 0.6, dy = sea ? 0.32 : 0.4;
    return [Math.round((base[0] + (col - mid) * dx) * 1000) / 1000, Math.round((base[1] + (mid - row) * dy) * 1000) / 1000];
  }
  function placeUnits(d, c, k, n, ctx) {
    const C = COUNTRY[c], spot = stagingSpot(c, k);
    const near = d.units.find((u) => u.c === c && u.k === k && km([u.lon, u.lat], spot) < 6);
    if (near) near.n += n;
    else d.units.push({ id: nextId(d, "u"), s: C.s, c, k, n, lon: spot[0], lat: spot[1] });
  }
  function startPhase(d, ph, ctx) {
    d.ph = ph; d.at = ctx.now; d.paused = null; d.len = PHASE[ph].max * 60;
    if (ph === "dp") {
      d.turn += 1;
      ["r", "b"].forEach((s) => { d.tok[s] = d.inc[s]; d.raised[s] = 0; d.press[s] = 0; d.spent[s] = 0; });
    }
    d.hist.push({ ph, turn: d.turn, day: d.day, at: ctx.now });
    if (d.hist.length > 200) d.hist.splice(0, d.hist.length - 200);
  }

  const OPS = {
    "phase.next"(d, a, ctx) {
      const to = String(a.to || ""), ok = nextSteps(d).some((n) => n.to === to);
      if (!ok) throw err("phase");
      if (to === "day") { d.day += 1; startPhase(d, "dp", ctx); return "Day " + d.day + " started"; }
      startPhase(d, to, ctx);
      return phaseName(d) + " started" + (to === "dp" ? ". Both sides back to their full tokens" : "");
    },
    "phase.time"(d, a, ctx) {
      const add = int(a.add, -3600, 3600);
      d.len = Math.max(60, d.len + add);
      return (add > 0 ? "Added " : "Took off ") + Math.abs(Math.round(add / 60)) + " minutes";
    },
    "phase.pause"(d, a, ctx) {
      if (d.paused) { d.at += ctx.now - d.paused; d.paused = null; return "Clock restarted"; }
      d.paused = ctx.now; return "Clock paused";
    },
    "unit.move"(d, a, ctx) {
      const u = unit(d, a.id), [lon, lat] = coord(a.lon, a.lat);
      if (u.k === "aa" && !ctx.admin && !a.force) throw err("immobile");
      u.lon = lon; u.lat = lat;
      return { s: u.s, x: u.c + " " + KIND[u.k].name.toLowerCase() + " moved " + where(lon, lat).replace(/^At/, "to") };
    },
    "unit.count"(d, a, ctx) {
      const u = unit(d, a.id), n = a.d != null ? Math.max(0, Math.min(99999, u.n + int(a.d, -999, 999))) : int(a.n, 0, 99999);
      const was = u.n;
      /* 12: a stack in an open battle stays until the battle closes, so its losses are not lost */
      if (n === 0 && d.battles.some((b) => b.open && b.u.some((q) => q.id === u.id))) throw err("in-battle");
      if (n === 0) d.units = d.units.filter((x) => x !== u); else u.n = n;
      return { s: u.s, x: u.c + " " + KIND[u.k].name.toLowerCase() + " changed by hand from " + was + " to " + n };
    },
    "unit.split"(d, a, ctx) {
      const u = unit(d, a.id), n = int(a.n, 1, u.n - 1);
      u.n -= n;
      const id = nextId(d, "u");
      d.units.push({ id, s: u.s, c: u.c, k: u.k, n, lon: Math.round((u.lon + 0.12) * 1000) / 1000, lat: Math.round((u.lat - 0.08) * 1000) / 1000 });
      ctx.made = id;
      return { s: u.s, x: u.c + " split " + n + " " + KIND[u.k].name.toLowerCase() + " off a stack of " + (u.n + n) };
    },
    "unit.merge"(d, a, ctx) {
      const u = unit(d, a.id), v = unit(d, a.into);
      if (u === v || u.c !== v.c || u.k !== v.k) throw err("merge");
      v.n += u.n; d.units = d.units.filter((x) => x !== u);
      d.battles.forEach((b) => {
        const q = b.open && b.u.find((z) => z.id === u.id); if (!q) return;
        const w = b.u.find((z) => z.id === v.id);
        if (w) { w.x = (w.x || 0) + (q.x || 0); b.u = b.u.filter((z) => z !== q); } else q.id = v.id;
      });
      return { s: u.s, x: u.c + " joined two stacks of " + KIND[u.k].name.toLowerCase() };
    },
    raise(d, a, ctx) {
      const c = String(a.c || ""); if (!own(COUNTRY, c)) throw err("country");
      const s = COUNTRY[c].s, mode = String(a.mode || "buy"); if (!["buy", "conscription", "ability", "setup"].includes(mode)) throw err("mode");
      const items = {}; let count = 0, cost = 0;
      Object.keys(a.items || {}).forEach((k) => {
        if (!own(KIND, k)) throw err("kind");
        const n = int(a.items[k], 0, 500); if (!n) return;
        items[k] = n; count += n; cost += n * KIND[k].cost;
      });
      const rd = mode === "buy" ? int(a.rd || 0, 0, 600) : 0, cv = mode === "buy" ? int(a.cv || 0, 0, 500) : 0;
      const from = a.from ? d.units.find((u) => u.id === a.from && u.c === c && u.k === "militia") : null;
      if (a.from && !from) throw err("militia");
      const militia = from ? from.n : d.units.filter((u) => u.c === c && u.k === "militia").reduce((t, u) => t + u.n, 0);
      if (cv > militia) throw err("militia");
      if (!count && !rd && !cv) throw err("empty");
      if (mode === "buy") {
        const total = cost + rd + cv * 2;
        if (total > d.tok[s]) throw err("tokens");
        if (d.raised[s] + count > UNIT_LIMIT) throw err("limit");
        d.tok[s] -= total; d.spent[s] += total; d.raised[s] += count;
        if (rd) d.inc[s] += Math.floor(rd / 3);
        let left = cv;
        (from ? [from] : d.units.filter((u) => u.c === c && u.k === "militia")).forEach((u) => {
          if (!left) return;
          const t = Math.min(left, u.n); left -= t;
          if (t === u.n) u.k = "infantry";   /* the whole stack: it becomes infantry where it stands, and keeps its place in any battle */
          else { u.n -= t; d.units.push({ id: nextId(d, "u"), s: u.s, c, k: "infantry", n: t, lon: Math.round((u.lon + 0.06) * 1000) / 1000, lat: u.lat }); }
        });
      }
      if (mode === "conscription" && (count < CONSCRIPT_MIN || count > CONSCRIPT_MAX)) throw err("conscription");
      Object.keys(items).forEach((k) => placeUnits(d, c, k, items[k], ctx));
      const parts = Object.keys(items).map((k) => items[k] + " " + KIND[k].name.toLowerCase());
      if (rd) parts.push(rd + " tokens on research");
      if (cv) parts.push(cv + " militia trained into infantry");
      const how = { buy: "", conscription: " by conscription", ability: " with a character ability", setup: " for the starting set-up" }[mode];
      return { s, x: c + " raised " + parts.join(", ") + how + (mode === "buy" ? " for " + (cost + rd + cv * 2) + " tokens" : "") };
    },
    "meter.adjust"(d, a, ctx) {
      const s = sideOf(a.s), by = int(a.d, -100, 100), why = text(a.why, 200);
      d.meter[s] = Math.max(0, Math.min(100, d.meter[s] + by));
      return { s, x: SIDES[s].name + " political meter " + (by >= 0 ? "up " : "down ") + Math.abs(by) + " to " + d.meter[s] + "%" + (why ? ": " + why : "") };
    },
    "front.set"(d, a, ctx) {
      if (!Array.isArray(a.pts) || a.pts.length < 2 || a.pts.length > 60) throw err("front");
      d.front = a.pts.map((p) => coord(p && p[0], p && p[1]));
      return { s: "", x: "Front line redrawn" };
    },
    "dir.add"(d, a, ctx) {
      const c = String(a.c || ""); if (!own(COUNTRY, c)) throw err("country");
      const type = a.type === "personal" ? "personal" : "cabinet", cat = own(CATS, a.cat) ? a.cat : "other";
      const title = text(a.title, 120), body = text(a.text, 4000);
      if (!title) throw err("title");
      const x = { id: nextId(d, "d"), s: COUNTRY[c].s, c, from: text(a.from, 80), type, cat, title, text: body, at: ctx.now, turn: d.turn, st: "wait" };
      if (cat === "conscription") { x.n = int(a.n || 0, 0, 999); x.all = !!a.all; }
      if (a.ab) x.ab = true;
      d.dirs.unshift(x);
      ctx.made = x.id;
      return { s: x.s, x: "Directive in from " + c + ": " + title };
    },
    "dir.decide"(d, a, ctx) {
      const x = d.dirs.find((q) => q.id === a.id); if (!x) throw err("directive");
      if (x.st !== "wait") throw err("decided");
      const v = String(a.v || ""); if (!own(VERDICT, v)) throw err("verdict");
      x.st = v; x.reply = text(a.reply, 2000); x.by = ctx.u; x.dt = ctx.now;
      const parts = [];
      ["r", "b"].forEach((s) => {
        const by = int((a.meter && a.meter[s]) || 0, -100, 100);
        if (by) { d.meter[s] = Math.max(0, Math.min(100, d.meter[s] + by)); parts.push(SIDES[s].name + " meter " + (by > 0 ? "up " : "down ") + Math.abs(by)); }
      });
      if (v !== "no" && x.cat === "press") d.press[x.s] += 1;
      return { s: x.s, x: x.c + ": " + x.title + ", " + VERDICT[v].toLowerCase() + (parts.length ? ". " + parts.join(", ") : "") };
    },
    "dir.edit"(d, a, ctx) {
      const x = d.dirs.find((q) => q.id === a.id); if (!x) throw err("directive");
      if (x.st !== "wait") throw err("decided");
      if (a.title != null) { const t = text(a.title, 120); if (!t) throw err("title"); x.title = t; }
      if (a.text != null) x.text = text(a.text, 4000);
      return { s: x.s, x: "Directive changed: " + x.title };
    },
    "dir.remove"(d, a, ctx) {
      const x = d.dirs.find((q) => q.id === a.id); if (!x) throw err("directive");
      d.dirs = d.dirs.filter((q) => q !== x);
      return { s: x.s, x: "Directive removed: " + x.title };
    },
    "battle.open"(d, a, ctx) {
      const ids = Array.isArray(a.units) ? a.units.slice(0, 40) : [];
      if (!ids.length) throw err("units");
      const us = ids.map((id) => unit(d, id)), att = us[0].s, mid = us[0];
      const b = { id: nextId(d, "b"), at: ctx.now, turn: d.turn, place: nearest(mid.lon, mid.lat), att, u: [], res: null, mr: 0, mb: 0, note: "", open: true };
      us.forEach((u) => b.u.push({ id: u.id, x: 0 }));
      /* enemies close by are pulled in; the chair can take them out again */
      d.units.forEach((v) => { if (v.s !== att && !b.u.some((q) => q.id === v.id) && us.some((u) => km([u.lon, u.lat], [v.lon, v.lat]) < 45)) b.u.push({ id: v.id, x: 0 }); });
      d.battles.unshift(b);
      ctx.made = b.id;
      return { s: att, x: "Battle opened near " + b.place };
    },
    "battle.set"(d, a, ctx) {
      const b = d.battles.find((q) => q.id === a.id); if (!b) throw err("battle");
      if (!b.open) throw err("closed");
      if (a.add) { const u = unit(d, a.add); if (!b.u.some((q) => q.id === u.id)) b.u.push({ id: u.id, x: 0 }); }
      if (a.drop) b.u = b.u.filter((q) => q.id !== a.drop);
      if (a.lose) {
        const q = b.u.find((q) => q.id === a.lose.id), u = q && d.units.find((v) => v.id === q.id); if (!q) throw err("unit");
        const max = u ? u.n : 0;
        q.x = a.lose.d != null ? Math.max(0, Math.min(max, (q.x || 0) + int(a.lose.d, -999, 999))) : int(a.lose.x, 0, max);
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
      const lost = { r: 0, b: 0 };
      b.u.forEach((q) => {
        const u = d.units.find((v) => v.id === q.id); if (!u || !q.x) return;
        q.k = u.k; q.c = u.c; q.s = u.s; q.n = u.n;
        lost[u.s] += Math.min(q.x, u.n); u.n -= q.x;
      });
      b.u.forEach((q) => { const u = d.units.find((v) => v.id === q.id); if (u && !q.k) { q.k = u.k; q.c = u.c; q.s = u.s; q.n = u.n; } });
      d.units = d.units.filter((u) => u.n > 0);
      d.meter.r = Math.max(0, Math.min(100, d.meter.r + b.mr)); d.meter.b = Math.max(0, Math.min(100, d.meter.b + b.mb));
      b.open = false; b.done = ctx.now;
      const res = b.res === "draw" ? "both sides pulled back" : (b.res === "att") === (b.att === "r") ? "the Communist side won" : "the UN side won";
      return { s: b.att, x: "Battle near " + b.place + " closed: " + res + ". Lost " + lost.r + " Communist and " + lost.b + " UN units" + (b.note ? ". " + b.note : "") };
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
  const LISTS = { units: 1, dirs: 1, battles: 1 }, SKIP = { v: 1, seq: 1, log: 1, undo: 1 };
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

  /* apply(doc, action, ctx) -> new doc. ctx: { u: username, now: ms, admin: bool }. Throws { status, error } when the action breaks a rule. */
  function apply(doc, a, ctx) {
    a = a && typeof a === "object" ? a : {};
    const d = JSON.parse(JSON.stringify(doc));
    if (a.op === "undo") {
      if (!d.undo.length) throw err("nothing");
      if (a.k != null && d.undo[0].k !== a.k) throw err("undo-moved");
      const last = d.undo.shift();
      restore(d, last.p);
      addLog(d, ctx, last.s, "Undid: " + last.x);
      d.v += 1; return d;
    }
    if (a.op === "admin.reset" || a.op === "admin.restore") {
      if (!ctx.admin) throw Object.assign(new Error("forbidden"), { status: 403, error: "forbidden" });
      let n;
      if (a.op === "admin.reset") n = initial(ctx.now);
      else { n = a.doc; if (!valid(n)) throw err("backup"); n = JSON.parse(JSON.stringify(n)); n.undo = []; n.seq = Math.max(whole(n.seq, 1, 1e9) ? n.seq : 1, nextSeq(n)); }
      n.v = d.v + 1;
      addLog(n, ctx, "", a.op === "admin.reset" ? "Game started over" : "Game restored from a backup");
      return n;
    }
    if (!own(OPS, a.op)) throw err("op");
    const out = OPS[a.op](d, a, ctx), r = typeof out === "string" ? { s: "", x: out } : out;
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
    if (!sides(n.meter, 0, 100) || !sides(n.tok, 0, 99999) || !sides(n.inc, 0, 99999) || !sides(n.raised, 0, 9999) || !sides(n.press, 0, 999)) return false;
    if (n.spent != null && !sides(n.spent, 0, 99999)) return false;
    if (n.paused != null && !num(n.paused, 0, 1e15)) return false;
    const list = (v, max, ok) => Array.isArray(v) && v.length <= max && v.every((x) => obj(x) && ok(x));
    return list(n.units, 5000, (u) => ID.test(u.id) && (u.s === "r" || u.s === "b") && own(COUNTRY, u.c) && own(KIND, u.k) && whole(u.n, 1, 99999) && num(u.lon, MAP.lon0 - 1, MAP.lon1 + 1) && num(u.lat, MAP.lat0 - 1, MAP.lat1 + 1)) &&
      list(n.dirs, 5000, (x) => ID.test(x.id) && (x.s === "r" || x.s === "b") && own(COUNTRY, x.c) && own(CATS, x.cat) && (x.type === "cabinet" || x.type === "personal") && ["wait", "ok", "chg", "no"].includes(x.st) && str(x.title, 200) && str(x.text || "", 8000) && num(x.at, 0, 1e15)) &&
      list(n.battles, 2000, (b) => ID.test(b.id) && (b.att === "r" || b.att === "b") && str(b.place, 80) && Array.isArray(b.u) && b.u.every((q) => obj(q) && ID.test(q.id) && whole(q.x || 0, 0, 99999) && (q.k == null || own(KIND, q.k))) && whole(b.mr, -100, 100) && whole(b.mb, -100, 100)) &&
      Array.isArray(n.front) && n.front.length >= 2 && n.front.length <= 60 && n.front.every((p) => Array.isArray(p) && num(p[0], MAP.lon0, MAP.lon1) && num(p[1], MAP.lat0, MAP.lat1)) &&
      list(n.log, 5000, (l) => num(l.t, 0, 1e15) && str(l.x, 10000)) && list(n.hist, 1000, (h) => own(PHASE, h.ph) && num(h.at, 0, 1e15));
  }
  /* the next free number for new ids, so restored records keep unique ids */
  const nextSeq = (n) => 1 + Math.max(0, ...["units", "dirs", "battles"].flatMap((k) => n[k].map((o) => +o.id.slice(1))), ...(n.undo || []).map((x) => (x && typeof x.k === "string" ? +x.k.slice(1) || 0 : 0)));
  /* what a Viewer account may see */
  function viewerOf(d, now) {
    return { v: d.v, day: d.day, ph: d.ph, turn: d.turn, phase: phaseName(d), meter: d.meter, left: remaining(d, now), len: d.len, paused: !!d.paused, hist: d.hist.filter((h) => h.day === d.day).map((h) => ({ ph: h.ph, turn: h.turn })), now };
  }

  return { SIDES, COUNTRY, KIND, PHASE, CATS, VERDICT, CITIES, MAP, TOKENS, UNIT_LIMIT, PRESS_LIMIT, METER_START, COLLAPSE, CONSCRIPT_MIN, CONSCRIPT_MAX,
    initial, apply, checks, bestVerdict, stagingSpot, nextSteps, remaining, phaseName, where, nearest, km, viewerOf, valid };
});
