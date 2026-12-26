/* SENTINEL Korean War: the game rules and every change to the game, in one place.
   The server runs apply() for every change and stores the result; the pages load the same file for the same numbers and names.
   Numbers for units come from the KMIDSMUN III HSOC Military Resources Booklets, the rest from the draft HSOC Rules of Procedure. Where a booklet and
   an older sheet disagree, the booklet wins. Where all of them say nothing, the chairs decide. */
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
  /* name; abbr: its short name in the booklets; per: how many one unit is; what they are; cost: tokens to raise one; dom: where it fights; cls: what it counts
     as when it is shot at; mob: how far it moves in a turn, in km; flak: anti-aircraft guns built in; hold: its spaces, what kind of unit gets on (dom), and how
     many spaces a type takes if not 1 (size). Landing craft and electronic warfare planes are not in the booklets: their numbers are the site's own */
  const KIND = {
    militia: { name: "Militia", abbr: "MIL", per: 1000, what: "troops", cost: 2, dom: "land", cls: "troops", mob: 60, note: "2 extra tokens turn one into infantry." },
    infantry: { name: "Infantry", abbr: "INF", per: 1000, what: "troops", cost: 4, dom: "land", cls: "troops", mob: 70 },
    mech: { name: "Mechanized infantry", abbr: "INF-M", per: 1000, what: "troops", cost: 8, dom: "land", cls: "armour", mob: 120, note: "More than twice as fast as tanks." },
    special: { name: "Special forces", abbr: "SF", per: 200, what: "troops", cost: 14, dom: "land", cls: "troops", mob: 600, note: "Can go behind enemy lines. A side has at most 6 on the map, specialized ones included." },
    recon: { name: "Reconnaissance", abbr: "REC", per: 1000, what: "troops", cost: 6, dom: "land", cls: "troops", mob: 500, note: "Reveals enemy units within 40 km." },
    tank: { name: "Tanks", abbr: "CAV", per: 24, what: "tanks", cost: 12, dom: "land", cls: "armour", mob: 50, note: "Half speed in mountains, and no high peaks." },
    artillery: { name: "Artillery", abbr: "ARTY", per: 8, what: "guns", cost: 6, dom: "land", cls: "guns", mob: 20, note: "Fires from behind the line." },
    aa: { name: "Anti-air artillery", abbr: "AAA", per: 12, what: "guns", cost: 4, dom: "land", cls: "guns", mob: 0, note: "Only hits planes, for double damage. Cannot move." },
    gun: { name: "Anti-aircraft guns", abbr: "AA", per: 16, what: "guns", cost: 8, dom: "land", cls: "guns", mob: 0, note: "Only hits planes. Cannot move." },
    carrier: { name: "Carriers", abbr: "CAR", per: 3, what: "ships", cost: 20, dom: "sea", cls: "ships", mob: 2000, flak: 2, hold: { n: 20, dom: "air", size: { fighter: 4, bomber: 8, cas: 4, airlift: 12, heli: 2, jammer: 4 } }, note: "Capital ship. 20 spaces for planes: a helicopter takes 2, a fighter or close air support 4, a bomber 8, a transport plane 12. No attack of its own, only 2 anti-air built in against planes." },
    battleship: { name: "Battleships", abbr: "BS", per: 3, what: "ships", cost: 15, dom: "sea", cls: "ships", mob: 1500, flak: 2, note: "Capital ship. Shells targets on land, with 2 anti-air built in." },
    capital: { name: "Cruisers", abbr: "CRU", per: 3, what: "ships", cost: 12, dom: "sea", cls: "ships", mob: 1200, flak: 2, note: "Capital ship, with 2 anti-air built in." },
    light: { name: "Destroyers", abbr: "DES", per: 2, what: "ships", cost: 12, dom: "sea", cls: "ships", mob: 1200, flak: 1, note: "Light ship. Hunts submarines once they surface, with 1 anti-air built in." },
    frigate: { name: "Frigates", abbr: "FRG", per: 2, what: "ships", cost: 4, dom: "sea", cls: "ships", mob: 400, flak: 1, note: "Light ship. Escorts landing craft, with 1 anti-air built in." },
    gunboat: { name: "Gunboats", abbr: "GB", per: 2, what: "ships", cost: 8, dom: "sea", cls: "ships", mob: 120, note: "Can enter rivers." },
    sub: { name: "Submarines", abbr: "SUB", per: 1, what: "submarines", cost: 18, dom: "sea", cls: "subs", mob: 900, note: "Cannot be attacked while submerged. Attacking brings it up until the next Deliberation. Can blockade and cut supply lines." },
    landing: { name: "Landing craft", per: 50, what: "craft", cost: 6, dom: "sea", cls: "ships", mob: 400, hold: { n: 5, dom: "land" }, note: "One unit carries up to 5 land units." },
    fighter: { name: "Fighters", abbr: "FIG", per: 1, what: "planes", cost: 14, dom: "air", cls: "planes", mob: 400, note: "Only hits planes." },
    bomber: { name: "Bombers", abbr: "BMB", per: 1, what: "planes", cost: 16, dom: "air", cls: "planes", mob: 500, note: "Hits ground units, ships and surfaced submarines, never planes. Best against guns and forts." },
    cas: { name: "Close air support", abbr: "CAS", per: 2, what: "planes", cost: 12, dom: "air", cls: "planes", mob: 350, note: "Best against troops. Fire from the ground costs it a tenth of its strongest target’s attack each time it attacks." },
    airlift: { name: "Transport planes", abbr: "TCP", per: 1, what: "planes", cost: 5, dom: "air", cls: "planes", mob: 200, hold: { n: 4, dom: "land", size: { tank: 4, artillery: 4 } }, note: "One unit carries 4 units of troops, or 1 of tanks, or 1 of artillery." },
    heli: { name: "Transport helicopters", abbr: "HELI-TP", per: 1, what: "helicopters", cost: 5, dom: "air", cls: "planes", mob: 150, hold: { n: 2, dom: "land", size: { tank: 2, artillery: 2 } }, note: "One unit carries 2 units of troops, or 1 of tanks, or 1 of artillery, anywhere, mountains included." },
    jammer: { name: "Electronic warfare planes", per: 1, what: "planes", cost: 8, dom: "air", cls: "planes", mob: 400, note: "Halves enemy anti-air in a battle." }
  };
  /* Attack and strength of one full unit: the booklets' attack and defence. The chairs can change them. */
  const POWER = {
    militia: [20, 40], infantry: [35, 60], mech: [40, 85], special: [75, 100], recon: [35, 50], tank: [120, 60], artillery: [80, 20], aa: [40, 20], gun: [35, 20],
    carrier: [0, 150], battleship: [200, 200], capital: [120, 150], light: [150, 180], frigate: [40, 120], gunboat: [60, 80], sub: [200, 50], landing: [10, 50],
    fighter: [60, 20], bomber: [200, 30], cas: [120, 50], airlift: [0, 50], heli: [0, 30], jammer: [0, 30]
  };
  /* How far a type can hit, in km, sized for the map and not after the real guns. Agreed with the owner on 26 December 2026; the chairs can change it. */
  const FIRE = {
    militia: 20, infantry: 20, mech: 20, special: 20, recon: 20, tank: 20, artillery: 40, aa: 40, gun: 40,
    carrier: 20, battleship: 50, capital: 50, light: 30, frigate: 30, gunboat: 30, sub: 30, landing: 20,
    fighter: 100, bomber: 100, cas: 100, airlift: 20, heli: 20, jammer: 100
  };
  /* the full strengths games counted with before the booklets, and OLD_HP where they were different before that: a damaged unit keeps its share of the new strength */
  const SHEET_HP = { militia: 40, infantry: 70, mech: 70, special: 50, recon: 50, tank: 60, artillery: 40, aa: 40, gun: 30, carrier: 120, battleship: 110, capital: 100, light: 80, frigate: 70, gunboat: 40, sub: 30, landing: 50, fighter: 50, bomber: 40, cas: 60, airlift: 40, heli: 30, jammer: 30 };
  const OLD_HP = { special: 80, light: 70, fighter: 40, cas: 40 };
  /* Matchups: what a type's attack is multiplied by against each class of target, in the order of CLS. On the ground only anti-air
     hits planes. From the booklets: anti-air and fighters hit nothing but planes, bombers hit no planes, and a submarine is only a target on the surface. */
  const CLS = ["troops", "armour", "guns", "ships", "subs", "planes"], CLS_NAME = { troops: "troops", armour: "tanks and mechanized", guns: "guns and forts", ships: "ships", subs: "submarines", planes: "planes" };
  const HITS = {
    militia: [1, 0.5, 1, 0, 0, 0], infantry: [1, 0.5, 1, 0, 0, 0], recon: [1, 0.5, 1, 0, 0, 0], mech: [1, 1, 1, 0, 0, 0], special: [1, 1, 1.5, 0, 0, 0], tank: [1, 1, 1.5, 0, 0, 0],
    artillery: [1, 0.5, 1.5, 0, 0, 0], aa: [0, 0, 0, 0, 0, 2], gun: [0, 0, 0, 0, 0, 1.5],
    battleship: [1, 1, 1.5, 1.5, 0, 0.5], capital: [1, 1, 1, 1, 0, 0.5], carrier: [0, 0, 0, 0, 0, 0], light: [0.5, 0.5, 0.5, 1, 1.5, 0.5], frigate: [0.5, 0.5, 0.5, 0.5, 1.5, 0.5], gunboat: [1, 0.5, 1, 0.5, 0.5, 0],
    sub: [0, 0, 0, 1.5, 1, 0], landing: [0.5, 0, 0.5, 0, 0, 0],
    fighter: [0, 0, 0, 0, 0, 1.5], bomber: [0.5, 1, 1.5, 1, 1, 0], cas: [1.5, 1, 1, 0.5, 0, 0], airlift: [0, 0, 0, 0, 0, 0], heli: [0, 0, 0, 0, 0, 0], jammer: [0, 0, 0, 0, 0, 0]
  };
  /* WEAK: at or under this percent of its strength, a unit attacks with this share. Under SPENT percent it cannot attack. LAST: a destroyed defender still strikes back with this share. */
  const WEAK = [[25, 0.2], [50, 0.6], [75, 0.8]], SPENT = 10, LAST = 0.5, POWER_MAX = 999;
  /* CAS flies low: each time close air support attacks, it loses this share of the attack of the strongest unit it hit. Several targets do not add up. The owner's rule, 26 December 2026. */
  const CAS_FIRE = 0.1;
  const PHASE = {
    idp: { name: "Initial Deliberation", short: "Initial", min: 30, max: 40 },
    dp: { name: "Deliberation", short: "Deliberation", min: 40, max: 60 },
    rp: { name: "Reaction", short: "Reaction", min: 5, max: 10 },
    cp: { name: "Concluding", short: "Concluding", min: 10, max: 15 }
  };
  const TOKENS = 120, UNIT_LIMIT = 10, METER_START = 80, COLLAPSE = 15;
  const CONSCRIPT_MIN = 20, CONSCRIPT_MAX = 40, CONSCRIPT_METER = 10, RESEARCH_MAX = 30, SUMMIT_MAX = 30, SUMMIT_SEATS = 2;
  /* LOAD_KM: how close a unit is to what carries it to get on or off. NEAR_KM: how far a spy or a sabotage reaches */
  const LOAD_KM = 30, NEAR_KM = 40;
  /* Special forces, from the booklets. SF_MAX: how many a side can have on the map. PLUS: the attack and strength a unit gains for good when special forces train it */
  const SF_MAX = 6, PLUS = [25, 20];
  /* House rule for a low political meter, as the draft gives no numbers: under LOW percent a side raises at most LOW_LIMIT units a turn, and a personal directive rolls LOW_DICE lower */
  const LOW = 50, LOW_LIMIT = 5, LOW_DICE = 2;
  /* Actions. cost: tokens; each: how many a Deliberation (assassination: one a day); need: what a d20 has to reach; own and foe: what it does to the meters; bad: the side's own meter when it goes wrong */
  const ACTS = {
    press: { name: "Press release", cost: 0, each: 3, own: 1 },
    prop: { name: "Propaganda", cost: 6, each: 1, own: 3, foe: 3 },
    spy: { name: "Espionage", cost: 10, each: 2, need: 8, bad: 3 },
    sab: { name: "Sabotage", cost: 14, each: 1, need: 10, bad: 5, fine: 20, units: 3 },
    kill: { name: "Assassination", cost: 20, each: 1, need: 15, bad: 5, foe: 10, turns: 2 }
  };
  /* what a character's active ability can be limited to */
  const EVERY = { turn: "Once per Deliberation", day: "Once per day", game: "Once per game", free: "As often as they like" };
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
  /* What the ground is like, in the order of KOREA: p plains, h hills, m mountains, x high peaks, mountains from 1,200 m. FORDS: which steps from a cell to
     the next cross a big river, for every cell that is not sea, as letters: a none, then the sum of 1 east, 2 south, 4 south east and 8 south west.
     Both made by scripts/terrain.js, from the rivers and heights the map draws. */
  const TERRAIN = "1h2m3h7m2h5m1h2p3h3m2h1p2h2m1h2m3h7m3h8m4h2m2h7m2h3m4h4m3h1m2h13m2h3m5h13m1h8m1h8m1h8m1h1p19m1h2m2h1p1h24m1h18m2h9m1x11m1h5m2x14m2h18m1h4m2h12m2x2m1x7m2h11x1m1x10m5x1m1x6m1h1m1h11x10m6x9m1h11x5m1x4m6x9m14x2m1x1m8x6m1h5m12x3m1x1m7x5m3h1p1h1m1h4m12x2m10x5m1h1m1h8m21x5m2h12m18x7m1h13m1x1m15x6m2h16m14x1m2x26m15x7m2h30m15x8m3h14m1x1m2x2m4x2m1x11m16x8m1h1p2h15m2x4m2x1m2x3m1x8m18x7m2h1p17m2x2m3x8m2x5m1x2m16x7m3h17m7x3m2x1m5x5m1x2m17x5m3h19m8x1m12x3m15x6m1h1m2h21m7x2m13x3m14x29m9x1m2x1m13x3m13x5m3h21m8x3m2x1m12x3m9x2m2x5m4h16m1h5m4x1m2x2m4x1m10x4m9x3m3x4m2h25m9x1m14x2m3x1m8x3m1x5m3h29m6x2m1x1m19x1m2x4m2x10m3h3m1h5m1h21m6x1m22x1m1x4m3x3m1x7m1h2m2h15m1x8m6x1m24x5m1x8m1h3m1h1p24m33x16m1p1m2h21m1x2m2x2m29x15m2h1m1h1m1h25m1x3m28x17m2h18m4x10m1x1m23x1m2x15m1h3m2h19m1x1m1x14m6x1m15x18m2h20m1x3m1x2m1h4m1x2m1x4m3x1m1x1m14x19m4h18m1h21m6x2m13x2m1x14m2h1p1h1m1h37m1x1m7x1m5x27m1h2m1h19m1h17m14x23m2p5h38m4x1m8x10m1x4m1h8m1h1p1h1m2h7m3h21m1h8m2x2m5x2m1x17m2h5m1h1p2h1m1h14m1h12m1h3m1h7m4x2m4x6m1h14m3h3m2p2h1p2h9m1h1m2h8m3h2m1h1m1h8m1x3m1x5m2x6m1h6m1h9m1h3p6h3m3h6m1h5m1h3m2h2m2h8m1x4m1x6m1x5m2h6m4h5m1h6p1m2h1m4h3m1h2m4h4m2h1p1m4h3m1x3m1x9m1x6m6h4m3h4p1h6m2h4m7h5m1p1h1p3h18m2x6m1h1p3h5m4p1h5m3h1m1h2m1h2p2h2p1h4m7h26m1h1p2h5m1h6p2h2m6h1m1h1p4h1p1h1p6h1m3h15m1x2m2x5m2h3p1h2m1h6p9h1m2h1m6h1p2h1m1h1p2h7m1h10m3x6m1h4p1h3p3h1m5h2m7h1p6h1p5m2h1m1h19m5p1h1p1h4p2h1m8h1p1h1p1h3p27m2h3p1m1h3p1h2p2h2p4h5p5h10m1h6m1h6m4h2p1h3p1h1p4h4p5h1p25m2h1m1h1p1h2m3p2h4p6h1p9m4h12m2h1m2h2m1h7p1h1m4h1p1h5m1h2m1h15m3p3h5p1h1m5h1p4m5h15m1h3p2m4p2h1p3h2p1h1p6h1m1h14m1h4p2h5p2h2m2h1p1h2m1p1h20m1h2m1h4p1h2p2m4h1m1h25m1h1m3p4h2m2h1p3h1m1h2m1h18m2h2p2h3p1m3h1p1h1m1h1m2h6m1h14m1p1h2p1h2p1h1p4h1p1h2m2h4m1h16m1h2p3h7p3h1p3h4m1h9m1h9m2h2p2m3p1h7p2h2p4h23m4h3m1h2p2h2p1h1p1h2p1m3p6h3m1h19m3h3m2h4p1m1h1p3h9p1m3h23m2h6m2h3p3h1p2h6p3h1m1h1m1h23m1h8m1p1h2p1h1m2h1p2h4p10h22m1h1p8m2h2p1m2h2p2h5p6h11m1h19m1h4m1h1m1h3p1m1h2p1h1p1h4p5h5m1h5m2h5m1h9m1h4m1h7m1p1h4p1h5p6h5m3h1m3h18m1h3m2h6m2h1p4h7p7h1m1h2m1h1p1h2p1h1p1h18m1h13m1h1p1h1m3h6p1h1p2h1p10h3p1m1h11m1h3m1h3m1h7m1x2m1h1m4p1h2m2h5p1h9m2h3m2h1p1h9m1h3m2h2m1h15m6h2p5m1h5p1m1h3m2h1m1h1m2h2m3h5m1h4m1h2m2h12m1h8m1p3h2m4h7p3h2m1h1m1h4m1h1p1h2m4h1m1h1m1h2m1h1p22m1h1p4h1m1h2m9p1h3m1h1p1h3p4h2p1h10m1h2p2h1m1h1m2h16m7h3p2h5p1h1m9h1m2h1p4h4m1h4m5h2m3h15m2h3m3h3p1h1m4h3p1m3h2p2h3m8h1p7h1m1h1p1h1m1h2m1h18m1h2p1h1m5h1p1h3m2h1m1h3m6h2m2h1p1h1p14h2p2m2h20m1p3h3p4h1m1h3m1h1m2h1p1h1m2h2m1h2p1m1h2p1h6m6h1m2h24m1h1p3h4m6h2m5h2m1h4m2h1p2h1p2h5m6h3m1p14m1h10m1h1m3h4m4h3p3h5m1h2m2h2p6h1m1h1m6h1p2h3m1h7m1h6m1h11m1h2p4h1p2h3m2h3p3h1m2h1p1h5m5h1p2h11m1h17m2h1p1h2p1h1m3h3p3h2p1h2p1h1p4h1p1h1m1h2m2h2p1h2p2h29m1h1m2h2p1h2m1h1m3h7p2h1m1p1h1p5h2p1h2p2h4m2h8m1h21m1h4p1h1p3h1p2h7p2h1p3h3p2h1p1h1p1h1m1h5m2h8m1p1h1m1h18m1p3h4p1h12p3h1p1h1p3h2p3m1h8m1h1p1h4m1h14m2h2p3h5p1h1p1h1p1h2p6h1p2h6m1h25m2h1p2h3p1h1m4h3p1h1p1h3m1h2m1h2m1h2m1h2m2h4m1h2m2h13m3p3h1m3h5p1h12m1h2m3h1m2h18m1h1p4h8p4m2h2m1h11m1h21m1h1m2h2p1h3p1h2m3h1p10m1h26m2p1m3p5h1p1h9m1h27m3p2h4p1h3p1h2m1h2m1h2m2h1m1h2m2h1m1h2m1h12m1h6m2p1h3p1h2p1h1m3h7m1h1m1h1m3h1m2h1m1h1m1h18m1h2m6p1h4m1p2m1h4m2h2m1h3m2h3m1h17m1h1m1h3p2h2m1h1m2h1m1h5m1h1p3h1m4h24m1h4p3h1m2h1m1h4m1h3p4h1m2h25m1h3p2h3p1h3p3h2m2h2p2h1p2h12m1h17m1h4p3h3p3h1m2h4p4h5m1h4m2h19m1p2h1p3h2p2h1m5h1p2h2m1h9m4h9m1x7m1h4p2h1p3h2m4h1p2h1m1h1m1h1m1h3m2h1p21m2h7p8h1p2h4m1h1p4m1h22m2h10p4h1m2h1p2h1m4h1p28m1h16p4h2p1h3m4h3m2h2m1h6m1h13m3h14p1m1h2m2p7h1m1h2m3h7m1h1m2h1m2h9m1p1h2p4h3p5h1p1h1m1h2m1h1p7h1m1h11m10h8m2p1h1p8h3p4h1p1h4m2h2m1h1m3h14m5h11m9h1p1h1m1h4p4h1p1h1m7h1p3m1h14m5h3m1h3m1h3m2h3p2h1p1h2m1h3p1m2h2m3h1p3h2p1h2m1h1m1h5m1h7m3h2m2h3m1h1m2h3m2h2p1h2p1h1m1h1p5h3m1h3m1h2p2m4h1m1h6m1h3m3h3m1h1p5h8m4p4h1p4h2m5h2p1h1p1m2h1m1h8m3h3p2h2m6h1m3h5m2p3h1p1h1m3h3m3h1p5h2m3h6m2h1p4h1p6h1m6h3m2h1p3h1p2h2m2h2m9h2m2h1m1h5m1h1p14h1m2h1m2h3m2h1p1h1p2m6h1m10h2m2h5m2h1m1h1p2h3m8h2m2h5m2h1p3h2m2h1m1h1m1h1p10h3m2h1m3h3m3h1p2m2h1p4h2m2h5m5h3m2h1m5h3m2p1h2m1h1m2h1m1h1m2h5m3h1p8h4m2h2m3h1p1h2m1h1m2h2p3h3m1h1p1h2m1h2m2h1m1h1m2h1m1h3m1h1m8h4m1h2m1h3m2h3m2h2p2h1p1h2m3h1m2h1m5h12m5h4m5h4m10h3p5h6m5h5m4h1m6h3m1h2m1h5m1h1p8h5p7h3m2h2m1h3m2h1p7h1m2h11m7h5p3h4m3h1m2h7m2h3m1p3h2m1h11m4h1p1h1p2h1p2h1m3h1m2h1m2h9m1h4m1h6m1h2m2h2m1h2m3h3p1h1m1h2p1h2m2h3m2h2m2h5m1h1m1h4m2h7m3p3h2m3h1p2h11p2h21m5h1m1h4m2h3p2h1m3h1p3h12p1h5m1h13m2h1p7h3m1h2p3h2m2h1m4h14p9m1h9m1h2m1h1p3h3p1m1h1p1h1m1h3m3h2m3h11p1h1p1h2m1h2m1h15m4h2p4m1p3h4m3h2m2h10p1m2h4m2h16m4h7m2h7m1h2m2h1p1h7p5m2h18m4h14m1h4m3h2m1h5p1h3m4h3m1h7m1p5m4h5m2h6m1h1m1h4m2h3m1h1p1m1h2p2h2m4h17m2h1m2p2m2h10m2h1m1h2m3p2h3m1h5m1p12m1h2m1h1m5h12m5h1m1h1p2m2p3h5m5h6m3h5m2h3m1h2p2m2h1m1h6m1p1h1m3p1h1p3h6m1h5m1h1m1h3m1h10m2h3m3h15m1h1p1h1p2h2p1m1h6m3h1m3h1m1h9m2h1p2m4h1p2h1m1h1m1h9m1h1p3h2p2m2h6m1h2m1p1h12m3h2m4h1p2h1m1p2h9m4h2p2m2h3m5h2m1p4m1x1m2x4m1h2m2h1m1h2p3h2m3p1h8m1h1p1h1p1h2m3h2m1p1h2m2h14m4h1p1h2m3h1m1h3m1h9m1h1p6h1p2h2p2h1m1h7m1h8m3h1p1h1m1h6m2h1p2m4h4m2h1m2h1m1h2p1h2p1h3m1h15m1p2h2p1m3h10m1h1p1h1m1h2m1h1p7h1p3h2m2h2m1h11m5h1p1h1p4m3h3m1h1p2m3h1m3p3h1m1h1p3h3m1h12m1h3m1h1p3h2m1h1m5h1m2p1h2p1h1m1h1p4h15m2h1m1h1p2m1h2m2h3m2p1h3p1h2p4h1m1h1m1h6m2h3m2h6m1p2m1h1p2h5p1h1m5h1m1h1m1h3m2h1p1m1h1p3m1h3m1h1p1h1p2h4p1h1m1h2m2h1m2h5m3h4m4h4m2h2p1h1p1h2p1h2m1h1m4h4m2h6m3h2m6p3h2m4h1p2h2m1h1m4h6m2h1m2h1p1h2p2h1m3h2m1h1m2h2m1p4h5m4h3p1h1m2h1m2h4m1p5h1m1h3p2h1m1h1m1h2m5h1m1h1m1h2m8p2m2h1p2m1h1m2h2m1p4h1p3h1m1h3m1h1p1h1m1h1m1h1m3h1m1p2h2m1p2m2h1m9h1m3h1m1p3m1h1m1h3m9h1p4h3m4h1p2h6m4h2p2h3m1x3m4h2p2h7m3h2p3h4m2h1p";
  const FORDS = "1577a1e1c1i1a1e1c1i152a1e1h1b2o1l1h153a1f1i3a1b2o1k1i149a1e1h7a1f1i149a1b1i7a1f1i158a1f1i158a1b1k1i147a1e1h9a1b1k1i143a1f1i10a1b1k1m1c1i138a1f1i11a1b1p1k1i138a1f1i14a1b1k1i131a1e1c1i1a1e1g1o1p16a1f1i128a1e1g1o1p1b2o1p19a1b1k1i125a1f1i26a1f1i124a1e1h25a1b1k123a1f147a1e1h143a1e1g1p139a1e1g1p134a1e1c1m1g1o1k1i1f1i131a1g1o1p1b1p2a1b1o1p515a1e1g1k1i22a1k1i107a1e1c1m1h1a1b1o1k1i20a1f1i106a1f1j1p4a1f1i20a1b1o1k1i100a1e1g1p6a1b1k1i21a1b1k1i98a1f1i8a1b1k1i21a1f1i97a1e1h10a1f1i21a1f1i96a1f1i10a1b2o1k1m1c1i15a1e1p96a1e1h14a1b1p1b3o1k1i3a1e1g1o1k1i2a1e1h97a1f1i20a1b2o1k1g1p2a1b1m2o1p97a1e1g1p24a1f1i106a1e1h21a1e1g1k1i1a1f1i105a1e1h22a1f1i1b2o1p105a1f1i22a1f1i107a1e1g1p23a1f1i104a1e1g1p24a1e1h105a1f1i23a1e1g1p106a1f1i22a1e1h106a1e1g1p23a1f1i102a1e1c1m1g1o1p25a1b1k1i99a1e1g1p1b1p26a1e1g1o1p98a1e1c1j1k1i28a1f1i96a1f1j1o1p29a1b1k1i90a1e1g1p33a1b1k1i84a1e1g2o1p36a1f1i79a1e1g1p39a1e1h77a1e1g1o1p119a1b1k1i116a1e1g2o1p114a1e1g1p36a1e1i9a1f1i66a1e1h37a1e1h10a1b1k1i61a1e1a1f36a1e1g1p5a1e5a1e1h57a1e1g1p37a1e1h7a1f1i2a1e1g1p56a1f1i35a1e1g1o1p8a1f1i2a1b57a1e1a1p34a1e1g1p11a1f1i57a1e1h35a1e1h13a1f1i55a1f1i35a1f1i13a1f1i53a1f1i33a1e1g1p13a1e1h81a1f1i7a1e1g5o1p78a1e1g1p7a1e1h83a1e1h9a1b1k1i75a1e1h8a1e1g1o1p61a1e1h7a1e1g1p50a1e1g1j8a1f1i45a1e1g1l1p9a1f1i32a1e1g2o1p8a1e1g2o1p40a1e1g2o1p42a1b1o1k1i40a1e1h41a1f1i41a1b1k1i38a1f1i40a1b1k1i14a1e1c20a1e1g1p15a1b1k1i20a1b1k1i15a1e1h3a1f1i18a1e1h15a1e1h4a1f1i20a1e1g2o1h15a1e1h5a1f1i20a1e1g1p2a1b6o1k1i8a1b1k1i4a1f1i22a1e1h11a1b2o1k1i6a1f1i4a1f1i22a1e1h15a1b4o1k1i1e1h4a1e1h24a1f1i20a1b1o1p5a1f1i11a1e1c1i11a1b1k1i16a1e1i8a1e1h11a1e1h1b1k1i13a1f1i16a1b1k1i7a1f1i10a1e1h2a1b1k1i5a1g6o1p16a1e1g1p6a1e1g1p11a1b1k1i2a1b1k1i7a1b24a1f1i7a1f1i13a1f1i3a1f1i33a1b1k1i6a1f1i13a1b1o1k1i40a1f1i5a1e1h7a1e1c7a1b1k1i42a1f1i5a1f1i7a1f1i8a1f1i40a1f1i5a1f1i7a1b1o1k1i6a1f1i43a1f1i4a1e1h10a1f1i5a1e1d44a1f1i4a1b1o1k1i7a1e1h6a1b1k1i44a1e1h7a1f1i6a1e1h8a1f1i45a1f1c6a1e1h6a1e1h9a1b1k1i44a1f1i6a1b1o1k1i4a1b1k1i9a1b47a1f1i8a1f1i4a1e1h8a1e1c1i48a1e1h9a1b1k1i2a1e1h8a1e1h1b1o1k38a1f1i10a1f1i1e1g1p8a1e1h44a1b9a1e1g1p1g1p10a1f1i54a1e1h14a1b1k1i52a1e1g1p16a1f1i40a1c1i2a1e1g1p15a1e1c1m1h33a1b1o1k1m1h17a1f1j1p35a1b1p1b1k1i14a1e1h37a1f1i12a1e1g1p36a1b1k1i10a1e1h39a1b1o1k1i4a1e1c1i1a1f1i37a1b1o1k1m1c1m1h1b1o1k1n1i42a1b1p1b1p4a1b2o1k1i53a1b1k1i52a1f1i50a1b1k51a1b1o1k1i54a1b1k1i53a1f1i52a1b1k1i12a1o1k1i36a1b1o1k1i10a1e1h38a1e1h9a1e1g1p10a1f1i29a1b2o1k1i1e1g1k1i1a1e1h12a1b1k1i35a1b1o1p1a1b2o1p12a1e1g1p56a1f1i58a1e1g1p62a1f1i63a1e1h63a1f1i61a1f1i59a1e1c1n1i46a1e1g1k1i1e1g4o1p1b1p26a1e1g1o1k1i15a1f1i1b1o1p31a1e1g2o1p2a1b2o1k1i12a1f1i33a1e1h9a1f1m1c1i10a1b1k1i30a1e1h10a1b1p1f1i11a1f1i28a1e1h13a1f1i11a1b1k1i26a1b1k1i12a1b1k1i11a1f1i27a1b1k1i12a1f1i11a1b1k1i26a1e1g1p11a1e1g1p13a1f1i23a1e1h13a1f1i14a1f1i20a1e1g1p14a1b1i13a1f1i19a1o1p15a1e1g1p13a1b40a1e1h16a1f1i40a1f1i16a1f1i41a1f1i16a1b1k1i40a1b1k1i15a1e1h41a1f1i15a1b1k1i38a1e1h15a1e1g1p40a1f1i2a1e1c1i10a1b1k1i40a1f4a1b1k1i9a1e1h29a1e13a1f1i9a1f1i32a1b1o1k1i10a1b10a1b1k1i31a1c1i1a1f1i22a1f1i29a1e1h2a1f1i22a1b3o1k1m1c1i1e1g1k1i19a1f1i2a1b1k1i25a1b1p1b1o1p1a1b1k1i17a1e1h4a1b1o1k1i30a1b1k1i14a1e1g1p7a1f1i31a1f1i14a1f1i8a1b5o1k1i24a1e1h14a1h15a1b1k1i23a1f1i13a1f1i16a1b1k1i20a1b13a1e1h18a1b1k1i22a1e1g1p19a1e1h16a1e1g1o1p21a1b1k1i12a1b1k1i36a1f1i34a1g2o1p668a";
  /* How hard the ground is to cross, agreed with the owner on 26 December 2026: what 1 km costs of a unit's range, which the booklets give in km a turn and which
     counts here for hills. 0: closed. foot: troops; motor: vehicles and guns; climb: special forces. */
  const PACE = { foot: { p: 0.8, h: 1, m: 1.5, x: 2 }, motor: { p: 0.8, h: 1, m: 2, x: 0 }, climb: { p: 0.8, h: 1, m: 1, x: 1.25 } }, RIVER_KM = 10, STRAIT = 2;
  const paceOf = (k) => (KIND[k].cls === "troops" && k !== "recon" ? (k === "special" ? "climb" : "foot") : "motor");

  const err = (code) => Object.assign(new Error(code), { status: 400, error: code });
  const denied = () => Object.assign(new Error("forbidden"), { status: 403, error: "forbidden" });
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
      units: [], lost: [], power: {}, combat: { att: "r", u: [], far: 0, n: 0 }, log: [], undo: [], ground: START, ...holders(), ...books()
    };
  }
  /* what came with the full rules: price (token prices the chairs changed), acts (actions used this Deliberation; kill: the day of the last assassination), drafted (conscriptions
     this game), labs (tokens put into research this turn), fine (tokens missing at the next Deliberation), sure (sabotages and assassinations special forces have made certain), closed (ports and supply routes shut by sabotage, and in which turn),
     orders (directives and requests for troops), people (characters), links (which account plays which character), summits, and over (who won, once a government collapsed) */
  function books() { const none = () => ({ press: 0, prop: 0, spy: 0, sab: 0, kill: 0 }); return { rules: 3, price: {}, fire: {}, acts: { r: none(), b: none() }, drafted: { r: 0, b: 0 }, labs: { r: 0, b: 0 }, fine: { r: 0, b: 0 }, sure: { r: { sab: 0, kill: 0 }, b: { sab: 0, kill: 0 } }, closed: [], orders: [], people: [], links: {}, summits: [], over: null }; }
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
  const isLand = (u) => KIND[u.k].dom === "land", isWarship = (u) => KIND[u.k].dom === "sea" && u.k !== "landing";
  /* What special forces and the sea do to a unit. sf: { t, used, hid, seen }, its specialization from the booklet, the turn its ability was used, whether it hides, and whether
     it gave itself away. up: a submarine on the surface. plus: trained for good. out and mute: the last turn it, or its anti-air, is switched off.
     A ghost is a hidden unit nobody has seen yet. safe: it cannot be attacked or picked as a target, because it is hidden or submerged. */
  const ghost = (u) => !!(u.sf && u.sf.hid && !u.sf.seen), safe = (u) => (u.k === "sub" && !u.up) || ghost(u);
  const off = (d, u) => u.out != null && u.out >= d.turn, hushed = (d, u) => u.mute != null && u.mute >= d.turn;
  /* land units being carried, and hidden ones, hold no ground, take no city and stop nobody until they get off or are seen */
  const landed = (u) => placed(u) && isLand(u) && !u.on && !ghost(u);
  const standing = (d, s, ok) => d.units.filter((u) => u.s === s && placed(u) && ok(u) && !(isLand(u) && (u.on || ghost(u))));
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
  const SOIL = new Array(SIZE).fill(""), FORD = new Uint8Array(SIZE); { let at = 0; TERRAIN.replace(/(\d+)([phmx])/g, (m, n, c) => { for (let k = +n; k > 0; k--) SOIL[KOREA[at++]] = c; return m; }); }
  { let at = 0; FORDS.replace(/(\d+)([a-p])/g, (m, n, c) => { for (let k = +n; k > 0; k--) { while (LAND.cells[at] === "s") at++; FORD[at++] = c.charCodeAt(0) - 97; } return m; }); }
  /* The Pact's ways in from China and the Soviet Union. Each cell on the border belongs to the closest one, so a sabotage can shut one of them */
  const ROUTES = ["Sinuiju", "Kanggye", "Hyesan", "Chongjin"], BORDER = new Map();
  KOREA.forEach((i) => beside(i, (j) => { if (LAND.cells[j] === "n") BORDER.set(i, ROUTES.reduce((a, n) => (km(cityAt(n), mid(i)) < km(cityAt(a), mid(i)) ? n : a))); }));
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
  /* ---------- movement ---------- */
  /* before Deliberation 1 the chairs set the board up, so nothing counts as a move yet */
  const SLACK_KM = 3, settingUp = (d) => d.waiting || d.ph === "idp";
  const range = (k) => KIND[k].mob;
  /* how far a unit can still go this turn, in km over easy ground */
  const reach = (d, u) => (settingUp(d) ? Infinity : Math.max(0, range(u.k) - (u.km || 0)));
  const solid = (p) => dry(p) || CITIES.some((c) => km(p, [c[1], c[2]]) < 25 && !isKorea(cellAt(c[1], c[2])));
  /* The ground as the units see it, as two grids of the same cells. Land: what 1 km costs in each cell, 0 where nobody can go. A strait one cell wide can be
     crossed; the land north of Korea counts as hills. Sea: the whole map, 1 where a ship can sail; only water that joins the open sea counts. */
  const DOWN = LAND.rows, GROUND = {};
  const strait = (i) => { const x = i % WIDE, y = Math.floor(i / WIDE), ok = (a, b) => { const c = x + a, e = y + b; return c >= 0 && e >= 0 && c < WIDE && e < DOWN && LAND.cells[e * WIDE + c] !== "s"; }; return [[1, 0], [0, 1], [1, 1], [1, -1]].some(([a, b]) => ok(a, b) && ok(-a, -b)); };
  function groundOf(pace, open) {
    const key = pace + (open ? "+" : ""); if (GROUND[key]) return GROUND[key];
    const cost = new Float32Array(SIZE), P = PACE[pace];
    for (let i = 0; i < SIZE; i++) { const c = LAND.cells[i]; cost[i] = c === "s" ? (strait(i) ? STRAIT : 0) : c === "n" ? 1 : P[SOIL[i]] || (open ? 3 : 0); }
    return (GROUND[key] = { cols: WIDE, rows: DOWN, lon: LAND.lon, lat: LAND.lat, cost, ford: FORD });
  }
  let SEA = null;
  function seaOf() {
    if (SEA) return SEA;
    const cols = Math.round((MAP.lon1 - MAP.lon0) / LAND.step), rows = Math.round((MAP.lat1 - MAP.lat0) / LAND.step), cost = new Float32Array(cols * rows), todo = [0];
    const wet = (i) => { const c = cellAt(MAP.lon0 + (i % cols + 0.5) * LAND.step, MAP.lat1 - (Math.floor(i / cols) + 0.5) * LAND.step); return c < 0 || LAND.cells[c] === "s"; };
    cost[0] = 1; for (let n = 0; n < todo.length; n++) { const i = todo[n], x = i % cols; [x ? i - 1 : -1, x < cols - 1 ? i + 1 : -1, i - cols, i + cols].forEach((j) => { if (j >= 0 && j < cost.length && !cost[j] && wet(j)) { cost[j] = 1; todo.push(j); } }); }
    return (SEA = { cols, rows, lon: MAP.lon0, lat: MAP.lat1, cost, ford: null });
  }
  const spotOf = (G, i) => [G.lon + (i % G.cols + 0.5) * LAND.step, G.lat - (Math.floor(i / G.cols) + 0.5) * LAND.step];
  const slotOf = (G, p) => { const x = Math.floor((p[0] - G.lon) / LAND.step), y = Math.floor((G.lat - p[1]) / LAND.step); return x < 0 || y < 0 || x >= G.cols || y >= G.rows ? -1 : y * G.cols + x; };
  /* does the step from cell a to its neighbour b cross a river */
  function fords(G, a, b) {
    if (!G.ford) return 0; if (a > b) { const c = a; a = b; b = c; }
    const s = b - a; return (G.ford[a] >> (s === 1 ? 0 : s === G.cols ? 1 : s === G.cols + 1 ? 2 : 3)) & 1;
  }
  /* the straight way from p to q: its cost, or Infinity where it is closed. The last kilometres at both ends are never closed: a harbour or a beach can lie in a cell of the other kind */
  const EDGE_KM = 4;
  function straight(G, p, q, edge) {
    const all = km(p, q), n = Math.max(1, Math.ceil(all / 2)); let sum = 0, was = -1;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n, c = slotOf(G, [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]), w = (c < 0 ? 0 : G.cost[c]) || (G.ford && solid([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]) && !SOIL[c] ? 1 : 0);   /* Japan and Vladivostok lie outside the grid */
      if (!w && Math.min(f, 1 - f) * all > (edge || EDGE_KM)) return Infinity;
      if (was >= 0 && c >= 0 && c !== was) { const dx = Math.abs(c % G.cols - was % G.cols), dy = Math.abs(Math.floor(c / G.cols) - Math.floor(was / G.cols)); if (dx < 2 && dy < 2 && fords(G, was, c)) sum += RIVER_KM; }
      if (c >= 0) was = c; sum += all / n * (w || 1);
    }
    return sum;
  }
  /* The cheapest ways from a point to every cell within max, or, with a goal, only as far as it takes to get there. Steps go to the 8 cells around and, so that
     ways are not longer than they are, like a knight's in chess. Answers the cost for each cell and the cell before it. */
  const STEPS = []; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.max(Math.abs(x), Math.abs(y)) === 1 || Math.abs(x * y) === 2) STEPS.push([x, y, Math.hypot(x * LAND.step * 87.5, y * LAND.step * 111)]);
  function ways(G, from, max, goal, edge) {
    const N = G.cost.length, far = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), shut = new Uint8Array(N), W = G.cols, heap = [], cost = G.cost;
    const left = goal ? (i) => km(spotOf(G, i), goal) * (G.ford ? 0.8 : 1) : () => 0;
    const push = (i, k) => { let n = heap.length; heap.push([k, i]); while (n) { const up = (n - 1) >> 1; if (heap[up][0] <= k) break; heap[n] = heap[up]; n = up; } heap[n] = [k, i]; };
    const pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { let n = 0; for (;;) { let c = 2 * n + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= end[0]) break; heap[n] = heap[c]; n = c; } heap[n] = end; } return top[1]; };
    const go = (i, k, by) => { if (k < far[i] && k <= max) { far[i] = k; prev[i] = by; push(i, k + left(i)); } };
    const R = Math.ceil((edge || EDGE_KM) / 4) + 1, c = Math.floor((from[0] - G.lon) / LAND.step), r = Math.floor((G.lat - from[1]) / LAND.step);
    for (let y = Math.max(0, r - R); y <= Math.min(G.rows - 1, r + R); y++) for (let x = Math.max(0, c - R); x <= Math.min(W - 1, c + R); x++) { const i = y * W + x; if (cost[i]) go(i, straight(G, from, spotOf(G, i), edge), -1); }
    let best = Infinity;
    while (heap.length) {
      if (goal && heap[0][0] >= best) break;
      const i = pop(); if (shut[i]) continue; shut[i] = 1; const x = i % W, y = (i - x) / W, a = cost[i], at = far[i];
      if (goal) { const p = spotOf(G, i); if (km(p, goal) < (edge || EDGE_KM) + 8) best = Math.min(best, at + straight(G, p, goal, edge)); }
      for (const [dx, dy, len] of STEPS) {
        const u = x + dx, v = y + dy; if (u < 0 || v < 0 || u >= W || v >= G.rows) continue; const j = v * W + u, b = cost[j]; if (!b || shut[j]) continue;
        if (dx * dx + dy * dy < 3) { if (dx && dy && !cost[i + dx] && !cost[i + dy * W]) continue; go(j, at + len * (a + b) / 2 + (fords(G, i, j) ? RIVER_KM : 0), i); continue; }
        const m = Math.abs(dx) === 2 ? i + dx / 2 : i + dy / 2 * W, o = m + (Math.abs(dx) === 2 ? dy * W : dx); if (!cost[m] || !cost[o]) continue;
        go(j, at + len * (a + b + cost[m] + cost[o]) / 4 + (fords(G, i, m) !== fords(G, m, j) ? RIVER_KM : 0), i);
      }
    }
    return { far, prev };
  }
  const HARBOUR = 15, WAYS = 24, kept = new Map();
  /* the grid a unit moves on: none for planes. A vehicle that already stands among high peaks can drive out of them */
  const gridOf = (k, from) => { if (KIND[k].dom === "sea") return seaOf(); const p = paceOf(k), c = cellAt(from[0], from[1]); return groundOf(p, !PACE[p].x && SOIL[c] === "x"); };
  const edgeOf = (k) => (KIND[k].dom === "sea" ? HARBOUR : EDGE_KM);
  /* a land unit that was put down in the water starts from the nearest land */
  const foothold = (k, p) => { if (KIND[k].dom !== "land" || solid(p) || ashore(p, 8, (i) => LAND.cells[i] !== "s") >= 0) return p; const c = ashore(p, LOAD_KM, (i) => LAND.cells[i] !== "s"); return c < 0 ? p : mid(c); };
  /* every cell a unit can still reach with max km of range left, as { grid, far }: the map draws it. Planes: null, they fly a straight line. The last few are kept */
  function area(k, from, max) {
    if (KIND[k].dom === "air") return null; from = foothold(k, from);
    const key = (KIND[k].dom === "sea" ? "sea" : paceOf(k)) + "|" + from + "|" + max; if (kept.has(key)) return kept.get(key);
    const G = gridOf(k, from), out = { grid: G, far: ways(G, from, max, null, edgeOf(k)).far }; if (kept.size >= WAYS) kept.delete(kept.keys().next().value); kept.set(key, out); return out;
  }
  /* The best way for a unit from one point to another: { cost, via }. cost: what it takes of its range, in km over hills. via: the points it passes when a way
     around is better than the straight one. No way within max: cost Infinity and why, "water", "peaks" or "range". */
  function trip(k, from, to, max) {
    if (max == null) max = Infinity; if (KIND[k].dom === "air") return { cost: Math.round(km(from, to)), via: [] };
    from = foothold(k, from); const G = gridOf(k, from), edge = edgeOf(k), line = straight(G, from, to, edge); if (G === SEA && line < Infinity) return { cost: Math.round(line), via: [] };
    const W = ways(G, from, Math.min(max, line), to, edge); let best = line, end = -1;
    for (let i = 0, R = Math.ceil(edge / 4) + 2, c = Math.floor((to[0] - G.lon) / LAND.step), r = Math.floor((G.lat - to[1]) / LAND.step), y = Math.max(0, r - R); y <= Math.min(G.rows - 1, r + R); y++) for (let x = Math.max(0, c - R); x <= Math.min(G.cols - 1, c + R); x++) { i = y * G.cols + x; if (W.far[i] === Infinity) continue; const t = W.far[i] + straight(G, spotOf(G, i), to, edge); if (t < best - 0.5) { best = t; end = i; } }
    if (best < Infinity) { const via = []; for (let i = end; i >= 0; i = W.prev[i]) via.unshift(spotOf(G, i)); return { cost: Math.round(best), via }; }
    if (G === SEA) return { cost: Infinity, via: [], why: "range" };
    const a = isleOf(from), b = isleOf(to); return { cost: Infinity, via: [], why: a !== b ? "water" : !PACE[paceOf(k)].x && valleyOf(from) !== valleyOf(to) ? "peaks" : "range" };
  }
  /* which piece of land a point lies on, and which piece vehicles can get around on */
  const PARTS = {};
  function partOf(p, pace) {
    const G = groundOf(pace), L = PARTS[pace] || (PARTS[pace] = (() => { const out = new Int32Array(SIZE); let n = 0; for (let i = 0; i < SIZE; i++) if (G.cost[i] && !out[i]) { n++; const todo = [i]; out[i] = n; for (let q = 0; q < todo.length; q++) beside(todo[q], (j) => { if (G.cost[j] && !out[j]) { out[j] = n; todo.push(j); } }); } return out; })());
    const c = ashore(p, 8, (i) => L[i] > 0); return c < 0 ? 0 : L[c];
  }
  const isleOf = (p) => partOf(p, "foot"), valleyOf = (p) => partOf(p, "motor");
  /* high peaks are closed to vehicles and guns: they can only be carried there, by helicopter */
  const peaks = (k, p) => KIND[k].dom === "land" && !PACE[paceOf(k)].x && SOIL[cellAt(p[0], p[1])] === "x";
  /* what the ground is at a point: p, h, m or x, or nothing at sea and outside Korea */
  const soilAt = (lon, lat) => SOIL[cellAt(lon, lat)] || "";
  const cargo = (d, id) => d.units.filter((u) => u.on === id);
  /* what a transport of type c can take: the spaces one unit of type k needs in it, or 0 if it cannot get on at all. The owner's numbers, 26 December 2026 */
  const sizeIn = (c, k) => { const h = KIND[c].hold; return h && KIND[k].dom === h.dom && KIND[k].mob ? (h.size && h.size[k]) || 1 : 0; };
  /* the spaces taken on a transport. A game saved under the older limits can have more on board than there is room for: it stays, but nobody else gets on */
  const spaceUsed = (d, c) => cargo(d, c.id).reduce((n, u) => n + sizeIn(c.k, u.k), 0);
  function claim(d, moves) {
    const was = unpack(d.ground), g = was.slice(), keep = { r: new Set(), b: new Set() };
    Object.keys(CITY).forEach((n) => around(cityAt(n), CORE_KM, (i) => keep[d.held[n]].add(i)));
    moves.forEach(({ s, at, from, via }) => {
      const me = NUM[s], foes = standing(d, other(s), isLand).map((u) => [u.lon, u.lat]);
      const theirs = (p) => { const i = ashore(p, 8, isKorea); return i >= 0 && was[i] !== me; }, spots = new Set(); if (from) foes.forEach((f) => around(f, SPOT_KM, (i) => spots.add(i)));
      const take = (p, r, by) => around(p, r, (i, k) => { if (g[i] && g[i] !== me && !keep[other(s)].has(i) && !(by && spots.has(i)) && !foes.some((f) => km(f, mid(i)) < k)) g[i] = me; });
      const way = from ? [from, ...(via || []), at] : [], far = from ? way.reduce((t, p, i) => (i ? t + km(way[i - 1], p) : 0), 0) : Infinity;
      if (far <= MARCH_KM && ashore(from, 8, (i) => LAND.cells[i] !== "s") >= 0) for (let i = 1, k = 3; i < way.length; i++) { const a = way[i - 1], b = way[i], l = km(a, b); for (; k < l; k += 3) { const p = [a[0] + (b[0] - a[0]) * k / l, a[1] + (b[1] - a[1]) * k / l]; if (theirs(p)) take(p, TRAIL_KM, true); } k -= l; }
      if (theirs(at)) take(at, HOLD_KM);
    });
    d.ground = pack(g);
  }
  /* who fights whom and at what strength, as one line of text */
  const lineOf = (d) => d.combat.att + d.combat.far + d.combat.u.slice().sort().map((id) => { const u = d.units.find((x) => x.id === id); return " " + id + ":" + (u ? (u.up ? "^" : "") + (u.plus ? "*" : "") + (off(d, u) ? "x" : "") + (hushed(d, u) ? "m" : "") + (ghost(u) ? "?" : "") + hpOf(d, u) + "@" + u.lon + "," + u.lat + "~" + fireOf(d, u.k) + cargo(d, id).map((c) => "+" + c.id).join("") : 0); }).join("");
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
    d.units.forEach((u) => { if (landed(u)) { const i = ashore([u.lon, u.lat], 12, (j) => g[j] === NUM[u.s]); if (i >= 0) full.add(i); } });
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
     warships there too, and a sabotage can shut a port or one of the Pact's routes for a turn. Units on islands, at sea or outside Korea have no road to trace and never count. */
  const closedNow = (d, s, name) => d.closed.some((c) => c.s === s && c.n === name && c.turn === d.turn);
  function cutOff(d) {
    const out = new Set(), g = unpack(d.ground);
    ["r", "b"].forEach((s) => {
      const mine = standing(d, s, isLand); if (!mine.length) return;
      let open = (i) => MAIN[i] && (g[i] === NUM[s] || (s === "r" && LAND.cells[i] === "n")); const first = [];
      const shut = (at) => anyNear(standing(d, other(s), isWarship), at, SEA_KM) && !anyNear(standing(d, s, isWarship), at, SEA_KM);
      if (s === "r" && ROUTES.some((n) => closedNow(d, "r", n))) { open = (i) => MAIN[i] && g[i] === 1; BORDER.forEach((n, i) => { if (!closedNow(d, "r", n)) first.push(i); }); }
      else if (s === "r") { for (let i = 0; i < SIZE; i++) if (LAND.cells[i] === "n") first.push(i); }
      else Object.keys(CITY).forEach((n) => { if (CITY[n].port && d.held[n] === s && !closedNow(d, s, n) && !shut(cityAt(n))) first.push(ashore(cityAt(n), 12, open)); });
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
  function tidy(d) {
    d.units.forEach((u) => { if (u.on && !d.units.some((c) => c.id === u.on)) delete u.on; });
    sweep(d); d.check = d.check.filter((i) => (i.t === "take" ? d.held[i.city] !== i.s : i.units.some((id) => d.units.some((u) => u.id === id)))); d.combat.u = d.combat.u.filter((id) => d.units.some((u) => u.id === id && placed(u) && !(u.on && isLand(u))));
  }
  /* The Combat board is always there: who fights (u, in the order they take damage), which side attacks, and how many times damage was applied (n), so two
     chairs cannot apply the same estimate twice. far: from when the chairs kept artillery out of reach by hand; not used any more. */
  const fights = (d, id) => d.combat.u.includes(id);
  /* a type that hits nothing (carriers, transports, electronic warfare) has no attack, whatever a game saved for it */
  const armed = (k) => HITS[k].some((m) => m > 0);
  const power = (d, k) => { const p = d.power && own(d.power, k) ? d.power[k] : POWER[k]; return { atk: armed(k) ? p[0] : 0, hp: p[1] }; };
  const price = (d, k) => (d.price && own(d.price, k) ? d.price[k] : KIND[k].cost);
  const fireOf = (d, k) => (d.fire && own(d.fire, k) ? d.fire[k] : FIRE[k]);
  /* the farthest a unit can hit a class of target: its own range, or that of the anti-aircraft guns built into a ship. 0: it cannot hit that class at all.
     An electronic warfare plane hits nobody, but has a part where it can jam anti-air. */
  const reachTo = (d, u, q) => Math.max(mightOf(d, u) && multOf(u.k, KIND[q.k].cls) ? fireOf(d, u.k) : 0, KIND[u.k].flak && !hushed(d, u) && KIND[q.k].cls === "planes" ? fireOf(d, "gun") : 0, u.k === "jammer" && (KIND[q.k].flak || isFlak(q)) ? fireOf(d, "jammer") : 0);
  const reachOf = (d, u, q) => (safe(q) ? 0 : reachTo(d, u, q));
  const gap = (u, q) => km([u.lon, u.lat], [q.lon, q.lat]);
  /* one of the two can hit the other from where it stands: near enough, and a target it can hurt */
  const facing = (d, u, q) => gap(u, q) <= Math.max(reachOf(d, u, q) || -1, reachOf(d, q, u) || -1);
  /* whether a unit would have a part in a battle with these units: an enemy in range either way, or enemy planes that can come to somebody it covers */
  const inRange = (d, u, us) => us.some((q) => q.s !== u.s && (facing(d, u, q) || (KIND[q.k].dom === "air" && us.some((m) => m.s === u.s && gap(q, m) <= (reachOf(d, q, m) || -1) && gap(u, m) <= (reachOf(d, u, q) || -1)))));
  const isFlak = (u) => u.k === "aa" || u.k === "gun";
  /* the attack and strength of one unit at full: its type's, and what special forces added */
  const mightOf = (d, u) => power(d, u.k).atk + (u.plus && armed(u.k) ? PLUS[0] : 0), fullOf = (d, u) => power(d, u.k).hp + (u.plus ? PLUS[1] : 0);
  /* a unit keeps its strength only once it is below full */
  const hpOf = (d, u) => { const full = fullOf(d, u); return u.hp == null ? full : Math.min(full, u.hp); };
  /* bringing a damaged unit back to full: half its price times the strength it lost, rounded up */
  const mend = (d, u) => Math.ceil(price(d, u.k) / 2 * (1 - hpOf(d, u) / fullOf(d, u)) - 1e-9);
  /* how many units a side can still raise with tokens this turn */
  const limitOf = (d, s) => (d.meter[s] < LOW ? LOW_LIMIT : UNIT_LIMIT);
  const percent = (d, u) => hpOf(d, u) / fullOf(d, u) * 100;
  /* the booklets' four states of a unit: on the map, waiting to be placed, severely degraded (a quarter of its strength or less). Dead ones are in d.lost */
  const stateOf = (d, u) => (percent(d, u) <= WEAK[0][0] ? "low" : placed(u) || u.on ? "map" : "wait");
  function setHp(d, u, v) { const full = fullOf(d, u); if (v >= full) delete u.hp; else u.hp = v; }
  /* give a unit the same share of a new full strength. was: what its type had before */
  function rescale(d, u, was) { if (u.hp == null) return; const p = u.hp / (was + (u.plus ? PLUS[1] : 0)); setHp(d, u, u.hp ? Math.max(1, Math.round(fullOf(d, u) * p)) : 0); }
  /* what a unit attacks with now: less when it is weakened, half once it has been cut off for two Reactions, and nothing while it is switched off */
  function share(d, u) { if (off(d, u) || (hushed(d, u) && isFlak(u))) return 0; const p = percent(d, u), w = WEAK.find((x) => p <= x[0]); return p < SPENT ? 0 : (w ? w[1] : 1) * (u.cut >= 2 ? 0.5 : 1); }
  const attackOf = (d, u) => Math.round(mightOf(d, u) * share(d, u));
  const multOf = (k, cls) => HITS[k][CLS.indexOf(cls)];
  /* What the units on the board would do to each other, worked out without changing anything.
     Every unit fires first at what it hits hardest, in the order the units were picked; what is left once a target is destroyed goes to the next. A hit is attack x matchup x morale.
     Morale is the side's political meter. A unit only hits what is inside its range; a plane that attacked has flown to its target, so whatever covers the target can hit it back.
     Guns stay behind the line: while the shooter can still reach troops or tanks, only planes and other guns can hit them.
     Ships fire their built-in anti-air at planes, and an electronic warfare plane halves the other side's anti-air. The defenders strike back the same way, a destroyed one at half.
     A submerged submarine or a hidden unit can fire, but nobody can hit it: combat.hit brings it up once it has fired.
     On top of that, close air support takes fire from the ground (CAS_FIRE), and whatever is on board a destroyed unit is lost with it. */
  function fight(d) {
    const c = d.combat, us = c.u.map((id) => d.units.find((u) => u.id === id)).filter(Boolean);
    const A = us.filter((u) => u.s === c.att), D = us.filter((u) => u.s !== c.att); if (!A.length || !D.length) return null;
    const hp = new Map(us.map((u) => [u.id, hpOf(d, u)])), was = new Map(hp), atk = new Map(), flak = new Map(), over = new Map(), fired = new Set(), cls = (u) => KIND[u.k].cls;
    const sees = (u, q, far) => gap(u, q) <= far || (over.get(q.id) || []).some((t) => gap(u, t) <= far), jams = (q, u) => q.k === "jammer" && !off(d, q) && percent(d, q) >= SPENT && gap(q, u) <= fireOf(d, "jammer");
    const volley = (from, to, morale, back) => {
      const hits = [], idle = [], far = [];
      const screen = (u, dist) => to.some((q) => hp.get(q.id) > 0 && (cls(q) === "troops" || cls(q) === "armour") && sees(u, q, dist));
      const start = new Map(hp);
      const shoot = (u, base, dist, mult, built) => {
        let left = base > 0 ? 1 : 0, any = false;
        while (left > 1e-9) {
          const front = screen(u, dist); let best = null, m = 0;
          to.forEach((q) => { if (hp.get(q.id) <= 0 || safe(q) || !sees(u, q, dist) || (cls(q) === "guns" && front && cls(u) !== "planes" && cls(u) !== "guns")) return; const v = mult(q); if (v > m) { m = v; best = q; } });
          if (!best) break;
          const full = base * m * morale / 100; if (full <= 0) break;
          const h = hp.get(best.id), dmg = Math.min(h, full * left); any = true;
          hp.set(best.id, h - dmg < 1e-6 ? 0 : h - dmg); hits.push({ from: u.id, to: best.id, atk: base, part: left, mult: m, dmg, built: !!built });
          left -= dmg / full;
        }
        return any;
      };
      from.forEach((u) => {
        const half = back && !hp.get(u.id) ? LAST : 1, own = Math.round(attackOf(d, u) * half), guns = hushed(d, u) ? 0 : Math.round((KIND[u.k].flak || 0) * power(d, "gun").atk * share(d, u) * half), anti = isFlak(u), jam = to.some((q) => jams(q, u));
        atk.set(u.id, own); flak.set(u.id, guns);
        const one = shoot(u, own, fireOf(d, u.k), (q) => multOf(u.k, cls(q)) * (jam && anti && cls(q) === "planes" ? 0.5 : 1)), two = shoot(u, guns, fireOf(d, "gun"), (q) => (cls(q) === "planes" ? multOf("gun", "planes") * (jam ? 0.5 : 1) : 0), true);
        if (one || two) fired.add(u.id); else (own + guns > 0 && !to.some((q) => start.get(q.id) > 0 && (sees(u, q, fireOf(d, u.k)) || (guns && sees(u, q, fireOf(d, "gun"))))) ? far : idle).push(u.id);
      });
      to.forEach((u) => hp.set(u.id, Math.round(hp.get(u.id))));
      return { atk: from.reduce((t, u) => t + atk.get(u.id), 0), morale, done: to.reduce((t, u) => t + Math.round(start.get(u.id)) - hp.get(u.id), 0), hits, idle, far, jam: to.some((q) => from.some((u) => jams(q, u))) };
    };
    const main = volley(A, D, d.meter[c.att], false);
    main.hits.forEach((h) => { const u = A.find((x) => x.id === h.from); if (KIND[u.k].dom === "air") over.set(u.id, (over.get(u.id) || []).concat(D.find((x) => x.id === h.to))); });
    const back = volley(D, A, d.meter[other(c.att)], true);
    /* fire from the ground at close air support, after both sides had their turn. It counts for the side that was attacked */
    const burn = (from, to, hits, other) => from.forEach((u) => {
      const at = u.k === "cas" && hp.get(u.id) > 0 ? hits.filter((h) => h.from === u.id).map((h) => to.find((q) => q.id === h.to)) : []; if (!at.length) return;
      const q = at.reduce((b, x) => (attackOf(d, x) > attackOf(d, b) ? x : b)), dmg = Math.min(hp.get(u.id), Math.round(attackOf(d, q) * CAS_FIRE)); if (!dmg) return;
      hp.set(u.id, hp.get(u.id) - dmg); other.hits.push({ from: q.id, to: u.id, atk: attackOf(d, q), part: 1, mult: CAS_FIRE, dmg, built: false, ground: true }); other.done += dmg;
    });
    const shots = [main.hits.slice(), back.hits.slice()]; burn(A, D, shots[0], back); burn(D, A, shots[1], main);
    /* what goes down with a destroyed transport: ticked planes from its deck, and everybody else on board */
    const sunk = [], went = new Map();
    us.forEach((c) => { if (!hp.get(c.id)) cargo(d, c.id).forEach((u) => { if (hp.has(u.id)) { if (hp.get(u.id)) { hp.set(u.id, 0); went.set(u.id, c.name); } } else sunk.push({ id: u.id, s: u.s, k: u.k, name: u.name, atk: 0, was: hpOf(d, u), now: 0, full: fullOf(d, u), with: c.name }); }); });
    /* why a unit did nothing: it is switched off, has no attack, is too weak, has nobody here it can hurt (or only hidden ones), or the nearest one it can is too far (gap and far, in km) */
    const why = (u) => {
      if (fired.has(u.id)) return null; const foes = u.s === c.att ? D : A, can = foes.filter((q) => reachOf(d, u, q));
      if (off(d, u)) return { t: "out" }; if (hushed(d, u) && isFlak(u)) return { t: "mute" }; if (u.k === "jammer") return null; if (!armed(u.k) && !KIND[u.k].flak) return { t: "none" }; if (!share(d, u)) return { t: "weak" };
      if (!can.length) return { t: foes.some((q) => safe(q) && reachTo(d, u, q)) ? "hid" : armed(u.k) ? "match" : "none" };
      const q = can.reduce((b, x) => (gap(u, x) < gap(u, b) ? x : b)); return can.some((x) => gap(u, x) <= reachOf(d, u, x)) ? null : foes.some((x) => safe(x) && gap(u, x) <= reachTo(d, u, x)) ? { t: "hid" } : { t: "far", gap: Math.ceil(gap(u, q)), far: reachOf(d, u, q) };
    };
    /* out: ticked, but it can neither hit anybody from there nor be hit */
    const out = (u) => !fired.has(u.id) && !(u.s === c.att ? D : A).some((q) => facing(d, u, q));
    const line = (u) => ({ id: u.id, out: out(u), s: u.s, k: u.k, name: u.name, atk: atk.get(u.id), flak: flak.get(u.id), was: was.get(u.id), now: hp.get(u.id), full: fullOf(d, u), why: why(u), with: went.get(u.id) || null });
    return { main, back, sunk, A: A.map(line), D: D.map(line) };
  }
  /* destroyed units leave the map but stay on the list, so they can be counted and brought back. What a transport has on board is lost with it. Returns those */
  function bury(d, us) {
    const down = us.flatMap((u) => cargo(d, u.id)).filter((u) => !us.includes(u)); us = us.concat(down);
    d.lost.unshift(...us.map((u) => Object.assign({ id: u.id, s: u.s, k: u.k, name: u.name, turn: d.turn, place: placed(u) ? nearest(u.lon, u.lat) : "" }, u.sf ? { sf: u.sf } : {})));
    if (d.lost.length > 1000) d.lost.length = 1000;
    d.units = d.units.filter((u) => !us.includes(u));
    return down;
  }
  const lostWith = (down) => (down.length ? ". Lost on board: " + down.map((u) => u.name).join(", ") : "");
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
      d.turn += 1; d.units.forEach((u) => { delete u.km; delete u.up; if (!off(d, u)) delete u.out; if (!hushed(d, u)) delete u.mute; }); d.closed = d.closed.filter((c) => c.turn >= d.turn);
      ["r", "b"].forEach((s) => {
        /* tokens refill after a Deliberation, so what was spent during Initial Deliberation counts against Deliberation 1 */
        if (d.turn === 1) d.tok[s] = Math.max(0, d.inc[s] - d.spent[s] - d.fine[s]);
        else { d.tok[s] = Math.max(0, d.inc[s] - d.fine[s]); d.raised[s] = 0; d.spent[s] = 0; d.labs[s] = 0; Object.assign(d.acts[s], { press: 0, prop: 0, spy: 0, sab: 0 }); }
        d.fine[s] = 0;
      });
    }
    d.hist.push({ ph, turn: d.turn, day: d.day, at: ctx.now });
    if (d.hist.length > 200) d.hist.splice(0, d.hist.length - 200);
  }

  const ORDER_MAX = 2000, short = (x) => { x = x.replace(/\s+/g, " "); return x.length > 90 ? x.slice(0, 90).replace(/\s+\S*$/, "") + "…" : x; };
  const sideName = (s) => (s === "n" ? "neutral" : SIDES[s].name);
  const find = (list, id) => { const o = list.find((x) => x.id === id); if (!o) throw err("gone"); return o; };
  const orderName = (o) => (o.t === "troops" ? "Troop request from " + o.by + " (" + sideName(o.s) + ")" : o.t === "cab" ? "Cabinet directive from the " + SIDES[o.s].name : "Personal directive from " + o.by + " (" + sideName(o.s) + ")");
  const summitName = (m) => m.who.map((w) => w.name).join(", ") + (m.about ? ", about " + m.about : "");
  /* tokens spent are gone, during Initial Deliberation too: they count against Deliberation 1 */
  function pay(d, s, n) { if (n > d.tok[s]) throw err("tokens"); d.tok[s] -= n; d.spent[s] += n; }
  function bump(d, s, by) { d.meter[s] = Math.max(0, Math.min(100, d.meter[s] + by)); }
  /* a character whose abilities an assassination switched off: the last turn they stay off, or 0 */
  const offUntil = (d, p) => (p.off != null && d.turn <= p.off ? p.off : 0);
  const usedUp = (d, p) => !!p.used && (p.each === "turn" ? p.used.turn === d.turn : p.each === "day" ? p.used.day === d.day : p.each === "game");
  /* the ports or routes of a side that a sabotage can shut */
  const supplyOf = (d, s) => (s === "r" ? ROUTES : Object.keys(CITY).filter((n) => CITY[n].port && d.held[n] === s));
  /* what a covert action is after. Checks the target, and hands back what happens if it works */
  function aim(d, s, k, a) {
    const foe = other(s), F = SIDES[foe].name, goal = word(a.goal);
    if (k === "spy") {
      if (goal === "near") {
        const c = CITIES.find((q) => q[0] === a.city); if (!c) throw err("spy-city");
        return () => { const us = d.units.filter((u) => u.s === foe && placed(u) && !ghost(u) && km([u.lon, u.lat], [c[1], c[2]]) <= NEAR_KM); return F + " within " + NEAR_KM + " km of " + c[0] + ": " + (us.length ? us.slice(0, 60).map((u) => u.name + " (" + KIND[u.k].name.toLowerCase() + ", " + hpOf(d, u) + " of " + fullOf(d, u) + ")").join(", ") + (us.length > 60 ? " and " + (us.length - 60) + " more" : "") : "nobody"); };
      }
      if (goal === "tokens") return () => F + " has " + d.tok[foe] + " tokens left, gets " + d.inc[foe] + " each turn, and put " + d.labs[foe] + " into research this turn";
      if (goal === "order") { const q = d.orders.find((x) => x.id === a.order && x.s === foe && x.turn === d.turn); if (!q) throw err("spy-order"); return () => orderName(q) + ": " + (q.mx || q.x); }
      throw err("goal");
    }
    if (k === "sab") {
      if (goal === "units") {
        const us = [...new Set([].concat(a.units == null ? [] : a.units))].slice(0, 20).map((id) => unit(d, id)); if (!us.length || us.length > ACTS.sab.units || us.some((u) => u.s !== foe || !placed(u))) throw err("sab-units"); if (us.some(safe)) throw err("hidden");
        if (us.some((u) => us.some((q) => km([u.lon, u.lat], [q.lon, q.lat]) > NEAR_KM))) throw err("sab-apart");
        return () => { us.forEach((u) => setHp(d, u, Math.max(1, Math.round(hpOf(d, u) / 2)))); return "Half strength lost: " + us.map((u) => u.name + " now " + hpOf(d, u)).join(", "); };
      }
      if (goal === "supply") { const n = word(a.city); if (!supplyOf(d, foe).includes(n)) throw err("sab-port"); return () => { d.closed.push({ s: foe, n, turn: d.turn + 1 }); return (foe === "r" ? "The supply route at " : "The port of ") + n + " is closed in turn " + (d.turn + 1); }; }
      if (goal === "tokens") return () => { d.fine[foe] += ACTS.sab.fine; return F + " starts the next Deliberation with " + ACTS.sab.fine + " fewer tokens"; };
      throw err("goal");
    }
    const p = d.people.find((x) => x.id === a.who); if (!p || p.s === s) throw err("kill-who");   /* one named person, never a whole cabinet */
    return () => { p.off = d.turn + ACTS.kill.turns; const hit = p.s === foe; if (hit) bump(d, foe, -ACTS.kill.foe); return p.name + " was killed. Their abilities are off through turn " + p.off + ", and the delegate goes on as the successor" + (hit ? ". " + F + " political meter down to " + d.meter[foe] + "%" : ""); };
  }

  /* ---------- special forces ----------
     A booklet's entry, handed over by the server in ctx.book (api/_booklet.js), because each side's booklet is only for that side:
     id, name, cost (tokens); wait: the unit can do nothing for a round first; hid: it is hidden from then on. Then what its ability does, once:
     act: one of FEATS; at: where the unit appears, "land" (any point) or "city" (one the enemy holds); pick, n and min: who it is used on, how many; km: how far it
     reaches; not: types it cannot be used on; dies: the unit is lost; sure: the covert action it makes certain, for later.
     Where a booklet gives no distance, there is none. */
  /* one round: the rest of this turn if it is used in a Deliberation, otherwise through the next one */
  const roundEnd = (d) => (d.ph === "dp" ? d.turn : d.turn + 1);
  const PICK = {
    tanks: (d, u, q) => q.s === u.s && q.k === "tank" && !q.on,
    own: (d, u, q) => q.s === u.s && q !== u && !q.plus,
    ground: (d, u, q) => q.s !== u.s && landed(q),
    ship: (d, u, q) => q.s !== u.s && placed(q) && KIND[q.k].dom === "sea" && !safe(q),
    foe: (d, u, q) => q.s !== u.s && placed(q) && !ghost(q)
  };
  /* the units an ability can be used on right now */
  const marksOf = (d, u, e) => (e.pick ? d.units.filter((q) => PICK[e.pick](d, u, q) && !(e.not || []).includes(q.k) && !(e.km && !e.at && (!placed(u) || gap(u, q) > e.km))) : []);
  /* everybody on the ground within reach of a blast, from both sides, but nobody on board a ship or a plane */
  const blastOf = (d, at, r) => d.units.filter((q) => placed(q) && isLand(q) && !q.on && km([q.lon, q.lat], at) <= r);
  /* the enemy anti-air within reach of a point: batteries, and ships with guns built in */
  const flakOf = (d, s, at, r) => d.units.filter((q) => q.s !== s && placed(q) && (isFlak(q) || KIND[q.k].flak) && km([q.lon, q.lat], at) <= r);
  const listed = (us) => us.slice(0, 6).map((q) => q.name).join(", ") + (us.length > 6 ? " and " + (us.length - 6) + " more" : "");
  function settle(d, us, at) {
    const spots = lineUp(d, at, us.length);
    us.forEach((q, i) => { const p = peaks(q.k, spots[i]) ? at : spots[i]; delete q.on; q.lon = p[0]; q.lat = p[1]; });
    claim(d, us.filter(landed).map((q) => ({ s: q.s, at: [q.lon, q.lat], from: null })));
  }
  const FEATS = {
    drop(d, u, e, us, at) { if (us.length && peaks(us[0].k, at)) throw err("peaks"); settle(d, [u].concat(us), at); return "landed " + where(at[0], at[1]).replace(/^At/, "at") + (us.length ? " with " + listed(us) : ""); },
    steal(d, u, e, us) {
      const q = us[0], was = q.name, down = cargo(d, q.id); if (down.length) bury(d, down);
      q.name = freeNames(d.units.filter((x) => x !== q), u.s, q.name, 1, true)[0]; q.s = u.s; delete q.cut; d.combat.u = d.combat.u.filter((id) => id !== q.id);
      return "stole " + was + (q.name !== was ? ", now " + q.name : "") + (down.length ? ". Lost on board: " + listed(down) : "");
    },
    jam(d, u, e, us, at) { settle(d, [u], at); const hit = flakOf(d, u.s, at, e.km); hit.forEach((q) => { q.mute = roundEnd(d); }); return hit.length ? "switched off the anti-air of " + listed(hit) + " through turn " + roundEnd(d) : "found no anti-air within " + e.km + " km"; },
    levy(d, u, e, us, at, ctx) {
      if (u.on || !solid([u.lon, u.lat])) throw err("sf-land"); const n = d.units.length; OPS.raise(d, { s: u.s, k: "militia", count: e.n, mode: "ability" }, ctx);
      const fresh = d.units.slice(n), spots = lineUp(d, [u.lon, u.lat], e.n + 1).slice(1); fresh.forEach((q, i) => { q.lon = spots[i][0]; q.lat = spots[i][1]; });
      claim(d, fresh.map((q) => ({ s: q.s, at: [q.lon, q.lat], from: null }))); return "called up " + e.n + " militia around it, for free";
    },
    train(d, u, e, us) { us.forEach((q) => { const v = q.hp; q.plus = 1; if (v != null) setHp(d, q, v + PLUS[1]); }); return "trained " + listed(us) + ": " + PLUS[0] + " more attack and " + PLUS[1] + " more strength"; },
    blast(d, u, e, us, at) { settle(d, [u], at); const hit = blastOf(d, at, e.km), all = hit.includes(u) ? hit : hit.concat(u), down = bury(d, all); return "set off its bomb " + where(at[0], at[1]).replace(/^At/, "at") + ". Destroyed within " + e.km + " km: " + listed(all.concat(down)); },
    kill(d, u, e, us, at) { if (at) settle(d, [u], at); const down = bury(d, us); if (e.dies) bury(d, [u]); return "destroyed " + listed(us) + lostWith(down) + (e.dies ? ". " + u.name + " did not come back" : ""); },
    daze(d, u, e, us) { us.forEach((q) => { q.out = roundEnd(d); }); return "switched off " + listed(us) + " through turn " + roundEnd(d); }
  };
  const entryOf = (ctx, s, t) => { const e = ctx.book && Array.isArray(ctx.book[s]) ? ctx.book[s].find((x) => x.id === t) : null; if (!e) throw err("sf-type"); return e; };

  const OPS = {
    "phase.next"(d, a, ctx) {
      if (d.over) throw err("over");
      const to = word(a.to), ok = nextSteps(d).some((n) => n.to === to);
      if (!ok) throw err("phase");
      const last = d.hist[d.hist.length - 1];
      if (!d.waiting && ctx.now - last.at < PHASE_GAP && (d.hist.length > 1 || d.waiting === false)) throw err("too-soon");
      if (to === "idp") { d.waiting = false; d.at = ctx.now; d.paused = null; last.at = ctx.now; return "Initial Deliberation started"; }
      if (to === "day") { d.day += 1; startPhase(d, "dp", ctx); return "Day " + d.day + " started"; }
      startPhase(d, to, ctx);
      if (to === "rp") return phaseName(d) + " started" + survey(d);
      return phaseName(d) + " started" + (to === "dp" && d.turn > 1 ? ". Tokens refilled: " + SIDES.r.name + " " + d.tok.r + ", " + SIDES.b.name + " " + d.tok.b : "");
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
      /* units aboard something that moves too go along with it */
      const us = ids.map((id) => unit(d, id)).filter((u, i, all) => !u.on || !ids.includes(u.on)), [lon, lat] = coord(a.lon, a.lat);
      /* anti-air can be put on the map, but not moved afterwards */
      if (!ctx.admin && us.some((u) => !KIND[u.k].mob && placed(u))) throw err("immobile"); if (!ctx.admin && us.some((u) => placed(u) && off(d, u))) throw err("out");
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
        if (!u.on && peaks(u.k, to[i]) && !(ctx.admin && a.force)) { const c = i && !peaks(u.k, [lon, lat]) ? ashore(to[i], 60, (j) => LAND.cells[j] !== "s" && SOIL[j] !== "x") : -1; if (c < 0) throw err("peaks"); to[i] = mid(c).map((v) => Math.round(v * 1000) / 1000); }
        const sea = KIND[u.k].dom === "sea", wrong = sea ? inland(to[i]) : isLand(u) && i > 0 && dry([lon, lat]) && placed(u) && dry([u.lon, u.lat]) && !dry(to[i]); if (!wrong) return;
        const c = ashore(to[i], 150, (j) => (LAND.cells[j] === "s") === sea); if (c >= 0) to[i] = mid(c).map((v) => Math.round(v * 1000) / 1000);
      });
      /* how far everyone has to go, by the best way for the ground. Getting off what carries a unit is free up to LOAD_KM. Only an administrator who says so
         can go further than the rules allow. SLACK_KM: a cell is 5 km, so the edge of what the map draws is not exact */
      const via = us.map(() => []);
      if (!settingUp(d) && !(ctx.admin && a.force)) us.forEach((u, i) => {
        if (!placed(u)) return; const from = [u.lon, u.lat], left = reach(d, u), off = u.on && isLand(u); if (isLand(u) && !solid(to[i])) throw err("water");
        const t = off ? { cost: Math.max(0, Math.round(km(from, to[i])) - LOAD_KM), via: [] } : trip(u.k, from, to[i], left + SLACK_KM);
        if (t.cost > left + SLACK_KM) throw err(t.why || "range");
        via[i] = t.via; if (t.cost) u.km = Math.min(range(u.k), (u.km || 0) + t.cost);
      });
      const moves = us.map((u, i) => ({ u, s: u.s, at: to[i], from: placed(u) && !u.on ? [u.lon, u.lat] : null, via: via[i] })).filter((m) => isLand(m.u) && !ghost(m.u));
      us.forEach((u, i) => { u.lon = to[i][0]; u.lat = to[i][1]; delete u.on; });
      const taken = us.flatMap((u) => cargo(d, u.id).map((c) => { c.lon = u.lon; c.lat = u.lat; return c; }));
      claim(d, moves.filter((m, i) => moves.findIndex((q) => q.s === m.s && String(q.at) === String(m.at) && String(q.from) === String(m.from)) === i));
      const mixed = us.some((u) => u.s !== us[0].s);
      return { s: mixed ? "" : us[0].s, x: (us.length === 1 ? us[0].name : us.length + " " + (mixed ? "" : SIDES[us[0].s].name + " ") + "units") + (fresh ? " placed " + at.replace(/^At/, "at") : " moved " + at.replace(/^At/, "to")) + (taken.length ? ", carrying " + taken.map((u) => u.name).join(", ") : "") + (ctx.admin && a.force ? " (movement limits set aside by an administrator)" : "") };
    },
    /* units get on something that carries them. id: the carrier; ids: who gets on; items and mode: new units, raised straight into it by the same rules as any other.
       A carrier that waits to be placed takes only units that wait too, and they come along when it is put on the map */
    "unit.load"(d, a, ctx) {
      const c = unit(d, a.id), h = KIND[c.k].hold, us = [...new Set([].concat(a.ids == null ? [] : a.ids))].slice(0, 50).map((id) => unit(d, id)), fresh = Array.isArray(a.items) && a.items.length > 0; if (!h || c.on) throw err("no-hold"); if (!us.length && !fresh) throw err("units");
      let raised = "";
      if (fresh) {
        if (word(a.mode) === "conscription") throw err("mode"); const was = d.units.length;
        raised = OPS.raise(d, { s: c.s, items: a.items, mode: a.mode }, ctx).x; us.push(...d.units.slice(was));
      }
      const cut = ctx.admin || !us.some((u) => u.cut) ? new Set() : cutOff(d);
      us.forEach((u) => {
        const K = KIND[u.k]; if (u.s !== c.s || K.dom !== h.dom || u === c || cargo(d, u.id).length) throw err("no-hold");
        if (!K.mob) throw err("immobile"); if (cut.has(u.id)) throw err("cut-off"); if (!ctx.admin && placed(u) && off(d, u)) throw err("out");
        if (placed(u) && !placed(c)) throw err("load-first");
        if (placed(u) && !settingUp(d) && !(ctx.admin && a.force) && km([u.lon, u.lat], [c.lon, c.lat]) > LOAD_KM + 0.5) throw err("load-far");
        u.on = c.id; if (placed(c)) { u.lon = c.lon; u.lat = c.lat; }
      });
      if (spaceUsed(d, c) > h.n) throw err("full");
      return { s: c.s, x: (raised ? raised + ". " : "") + us.map((u) => u.name).join(", ") + (us.length > 1 ? " are" : " is") + " aboard " + c.name };
    },
    /* everyone aboard gets off, or only ids: troops on the nearest land within LOAD_KM, planes next to their ship */
    "unit.unload"(d, a, ctx) {
      const c = unit(d, a.id), who = a.ids == null ? null : [].concat(a.ids), us = cargo(d, c.id).filter((u) => !who || who.includes(u.id)); if (!us.length) throw err("empty");
      if (!placed(c)) { us.forEach((u) => { delete u.on; }); return { s: c.s, x: us.map((u) => u.name).join(", ") + " taken off " + c.name }; }
      const at = [c.lon, c.lat]; let spots = us.map(() => at);
      if (isLand(us[0])) { const i = dry(at) ? -1 : ashore(at, LOAD_KM, (j) => LAND.cells[j] !== "s"); if (i < 0 && !solid(at)) throw err("shore"); spots = lineUp(d, i < 0 ? at : mid(i).map((v) => Math.round(v * 1000) / 1000), us.length); }
      us.forEach((u, i) => { delete u.on; u.lon = spots[i][0]; u.lat = spots[i][1]; });
      claim(d, us.filter(landed).map((u) => ({ s: u.s, at: [u.lon, u.lat], from: null })));
      return { s: c.s, x: us.map((u) => u.name).join(", ") + " got off " + c.name + " " + where(us[0].lon, us[0].lat).replace(/^At/, "at") };
    },
    /* a damaged unit goes back to full strength for half its price times what it lost, as long as supply can reach it */
    "unit.supply"(d, a, ctx) {
      const us = (Array.isArray(a.ids) ? [...new Set(a.ids)].slice(0, 500) : [a.id]).map((id) => unit(d, id)).filter((u) => hpOf(d, u) < fullOf(d, u)); if (!us.length) throw err("healthy");
      if (us.some((u) => u.s !== us[0].s)) throw err("side");
      const cut = cutOff(d); if (us.some((u) => cut.has(u.id) || u.cut)) throw err("no-supply");
      const cost = us.reduce((t, u) => t + mend(d, u), 0); pay(d, us[0].s, cost); us.forEach((u) => { delete u.hp; });
      return { s: us[0].s, x: (us.length > 4 ? count(us.length, "unit") : us.map((u) => u.name).join(", ")) + " resupplied to full strength for " + cost + " tokens" };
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
      pay(d, u.s, TRAIN_COST); { const was = power(d, u.k).hp; u.k = "infantry"; rescale(d, u, was); }
      return { s: u.s, x: u.name + " trained from militia into infantry for " + TRAIN_COST + " tokens" };
    },
    /* special forces take on one of their side's specializations, for good. t: which one */
    "sf.make"(d, a, ctx) {
      const u = unit(d, a.id); if (u.k !== "special") throw err("sf-kind"); if (u.sf) throw err("sf-done"); const e = entryOf(ctx, u.s, word(a.t));
      pay(d, u.s, e.cost); u.sf = { t: e.id }; if (e.hid) u.sf.hid = 1; if (e.wait) u.out = roundEnd(d);
      return { s: u.s, x: u.name + " specialized as " + e.name + " for " + e.cost + " tokens" + (e.wait ? ". It can do nothing through turn " + u.out : "") };
    },
    /* the ability of a specialized unit, once. ids: who it is used on; lon and lat, or city: where the unit appears */
    "sf.use"(d, a, ctx) {
      const u = unit(d, a.id); if (!u.sf) throw err("sf-none"); const e = entryOf(ctx, u.s, u.sf.t); if (settingUp(d)) throw err("sf-early"); if (u.sf.used) throw err("sf-used"); if (off(d, u)) throw err("sf-out");
      if (!e.at && !placed(u)) throw err("unplaced"); let at = null;
      if (e.at === "land") { at = coord(a.lon, a.lat); if (!solid(at)) throw err("sf-land"); }
      if (e.at === "city") { const n = word(a.city); if (!own(CITY, n) || d.held[n] === u.s) throw err("sf-city"); at = cityAt(n); }
      const us = (e.pick ? [...new Set([].concat(a.ids == null ? [] : a.ids))].slice(0, 50) : []).map((id) => unit(d, id)), can = marksOf(d, u, e);
      if (us.some((q) => !can.includes(q))) throw err("sf-target"); if (e.pick && (us.length < (e.min == null ? 1 : e.min) || us.length > e.n)) throw err("sf-count");
      u.sf.used = d.turn; const x = FEATS[e.act](d, u, e, us, at, ctx); if (e.sure) d.sure[u.s][e.sure] += 1; ctx.made = u.id;
      return { s: u.s, x: u.name + " (" + e.name + ") " + x + (e.sure ? ". One " + ACTS[e.sure].name.toLowerCase() + " is now certain to work" : "") };
    },
    /* a chair brings a submarine to the surface, where it can be attacked, or lets it dive again */
    "sub.up"(d, a, ctx) {
      const u = unit(d, a.id); if (u.k !== "sub") throw err("kind"); if (a.on === true) u.up = 1; else delete u.up;
      return { s: u.s, x: u.name + (u.up ? " came to the surface" : " submerged") };
    },
    /* a chair sets a unit's strength by hand. It stops at 1: destroying a unit is its own step */
    "unit.hp"(d, a, ctx) {
      const u = unit(d, a.id), full = fullOf(d, u);
      const v = a.d != null ? Math.max(1, Math.min(full, hpOf(d, u) + int(a.d, -POWER_MAX, POWER_MAX))) : int(a.hp, 1, full);
      setHp(d, u, v); ctx.fold = true;
      return { s: u.s, x: u.name + " strength set to " + v + " of " + full };
    },
    "unit.kill"(d, a, ctx) {
      const u = unit(d, a.id);
      const down = bury(d, [u]); return { s: u.s, x: u.name + " (" + KIND[u.k].name.toLowerCase() + ") destroyed" + lostWith(down) };
    },
    "unit.back"(d, a, ctx) {
      const q = d.lost.find((x) => x.id === a.id); if (!q) throw err("unit");
      const u = { id: q.id, s: q.s, k: q.k, name: freeNames(d.units, q.s, q.name, 1, true)[0] };
      d.lost = d.lost.filter((x) => x !== q); if (q.sf) u.sf = q.sf; d.units.push(u); setHp(d, u, Math.max(1, Math.round(power(d, u.k).hp / 10)));
      return { s: u.s, x: u.name + " brought back at a tenth of its strength, waiting to be placed" };
    },
    /* the attack, strength, price and range of a type, for both sides. Units already out keep their share of the new strength */
    "power.set"(d, a, ctx) {
      const k = word(a.k); if (!own(KIND, k)) throw err("kind");
      const was = power(d, k), now = [armed(k) ? int(a.atk, 0, POWER_MAX) : 0, int(a.hp, 1, POWER_MAX)], cost = a.cost == null ? price(d, k) : int(a.cost, 0, POWER_MAX), far = a.fire == null ? fireOf(d, k) : int(a.fire, 0, POWER_MAX);
      if (far === FIRE[k]) delete d.fire[k]; else d.fire[k] = far;
      if (cost === KIND[k].cost) delete d.price[k]; else d.price[k] = cost;
      if (now[0] === POWER[k][0] && now[1] === POWER[k][1]) delete d.power[k]; else d.power[k] = now;
      d.units.forEach((u) => { if (u.k === k) rescale(d, u, was.hp); });
      return KIND[k].name + ": one unit now has " + (armed(k) ? "attack " + now[0] : "no attack") + ", strength " + now[1] + " and a range of " + far + " km, and costs " + cost + " tokens";
    },
    research(d, a, ctx) {
      const s = sideOf(a.s), n = int(a.n, 1, 600), was = d.labs[s];
      if (was + n > RESEARCH_MAX) throw err("research");
      pay(d, s, n); d.labs[s] = was + n; const more = Math.floor((was + n) / 3) - Math.floor(was / 3); d.inc[s] += more;
      return { s, x: SIDES[s].name + " spent " + n + " tokens on research, for " + more + " more each turn" + (ctx.person ? ", by " + ctx.person.name : "") };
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
      const count = lines.reduce((t, l) => t + l.count, 0), cost = mode === "buy" ? lines.reduce((t, l) => t + l.count * price(d, l.k), 0) : 0;
      if (count > RAISE_MAX) throw err("number");
      if (mode === "conscription") {
        if (count < CONSCRIPT_MIN || count > CONSCRIPT_MAX) throw err("conscription");
        if (lines.some((l) => l.k !== "militia" && l.k !== "infantry")) throw err("conscript-kind");
        if (lines.reduce((t, l) => t + (l.k === "infantry" ? l.count : 0), 0) * 2 > count) throw err("conscript-half");
        if (d.drafted[s]) throw err("conscript-once"); if (a.agreed !== true) throw err("cabinet");
        d.drafted[s] = 1; bump(d, s, -CONSCRIPT_METER);
      }
      if (mode === "buy") {
        if (cost > d.tok[s]) throw err("tokens");
        if (d.raised[s] + count > limitOf(d, s)) throw err(limitOf(d, s) < UNIT_LIMIT ? "limit-low" : "limit");
        pay(d, s, cost); d.raised[s] += count;
      }
      const added = lines.map((l) => {
        const names = freeNames(d.units.concat(d.lost), s, l.name || KIND[l.k].name, l.count, !!l.name);
        names.forEach((name) => d.units.push({ id: nextId(d, "u"), s, k: l.k, name }));
        const kind = KIND[l.k].name.toLowerCase();
        return l.count === 1 ? names[0] + " (" + kind + ")" : l.count + " " + kind + " (" + names[0] + " to " + names[l.count - 1] + ")";
      });
      ctx.made = d.units[d.units.length - 1].id;
      const how = { buy: " for " + cost + " tokens", conscription: " by conscription. Political meter down to " + d.meter[s] + "%", ability: " with a character ability", setup: " for the starting set-up" }[mode];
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
    /* who fights. units: a new line-up, first unit's side attacking; add, drop: one or more units; att: the side that attacks */
    "combat.set"(d, a, ctx) {
      const c = d.combat, some = (v) => [...new Set([].concat(v == null ? [] : v))].slice(0, 500);
      const join = (us) => us.forEach((u) => { if (!placed(u)) throw err("unplaced"); if (u.on && isLand(u)) throw err("aboard"); if (!c.u.includes(u.id)) c.u.push(u.id); });
      if (a.units !== undefined) {
        const us = some(a.units).map((id) => unit(d, id)); c.u = []; c.far = 0; join(us);
        /* enemies close by come along unless some were picked; the chair can untick them */
        if (us.length) { c.att = us[0].s; if (us.every((u) => u.s === c.att)) join(d.units.filter((v) => v.s !== c.att && placed(v) && !safe(v) && !(v.on && isLand(v)) && us.some((u) => gap(u, v) < 45 && facing(d, u, v)))); }
      }
      join(some(a.add).map((id) => unit(d, id)));
      if (a.drop !== undefined) { const out = some(a.drop); c.u = c.u.filter((id) => !out.includes(id)); }
      if (a.att !== undefined) c.att = sideOf(a.att);
      ctx.quiet = true; return "";
    },
    /* takes the estimated damage off both sides, and what is destroyed off the map. The meters stay as they are: the chairs move those themselves.
       n: which estimate the chair saw, so two clicks do not apply it twice */
    "combat.hit"(d, a, ctx) {
      const c = d.combat; if (a.n != null && a.n !== c.n + 1) throw err("applied");
      const f = fight(d); if (!f) throw err("one-side"); if (f.A.concat(f.D).every((l) => l.out)) throw err("apart");
      /* the line-up the chair was looking at: when another chair ticked or healed somebody meanwhile, nothing is applied unseen */
      if (a.seen !== undefined && a.seen !== lineOf(d)) throw err("line-up");
      const names = (us) => us.slice(0, 4).map((u) => u.name).join(", ") + (us.length > 4 ? " and " + (us.length - 4) + " more" : "");
      const dead = f.A.concat(f.D).map((l) => { const u = unit(d, l.id); setHp(d, u, l.now); return u; }).filter((u) => u.hp === 0);
      const down = bury(d, dead), fired = new Set(f.main.hits.concat(f.back.hits).filter((h) => !h.ground).map((h) => h.from)), shown = d.units.filter((u) => fired.has(u.id) && safe(u)); c.n += 1;
      /* who fires gives itself away: a submarine stays up until the next Deliberation, a hidden unit is seen for good and takes the ground it stands on */
      shown.forEach((u) => { if (u.k === "sub") u.up = 1; else u.sf.seen = 1; }); if (shown.length) claim(d, shown.filter(landed).map((u) => ({ s: u.s, at: [u.lon, u.lat], from: null })));
      return { s: c.att, x: SIDES[c.att].name + " attacked with " + names(f.A) + " against " + names(f.D) + ": " + f.main.done + " damage dealt, " + f.back.done + " struck back" + (dead.length ? ". Destroyed: " + dead.map((u) => u.name).join(", ") : "") + lostWith(down) + (shown.length ? ". Now in sight: " + shown.map((u) => u.name).join(", ") : "") };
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
    /* ---------- actions everyone can see ---------- */
    /* do: press or prop; on: "foe" when propaganda goes against the other side */
    overt(d, a, ctx) {
      const s = sideOf(a.s), k = word(a.do), A = ACTS[k]; if (k !== "press" && k !== "prop") throw err("kind");
      if (d.acts[s][k] >= A.each) throw err(k + "-limit");
      pay(d, s, A.cost); d.acts[s][k] += 1;
      const on = k === "prop" && a.on === "foe" ? other(s) : s; bump(d, on, on === s ? A.own : -A.foe); const why = text(a.why, 200);
      return { s, x: A.name + " by the " + SIDES[s].name + (A.cost ? " for " + A.cost + " tokens" : "") + ". " + SIDES[on].name + " political meter now " + d.meter[on] + "%" + (why ? ": " + why : "") };
    },
    /* ---------- directives ---------- */
    "order.add"(d, a, ctx) {
      const s = a.s === "n" ? "n" : sideOf(a.s), t = a.t === "cab" ? "cab" : "own", by = text(a.by, 80), x = text(a.x, ORDER_MAX);
      if (!x) throw err("order-text"); if (t === "own" && !by) throw err("order-by"); if (t === "cab" && s === "n") throw err("order-side"); if (d.orders.length >= 1500) throw err("full-list");
      const o = { id: nextId(d, "o"), s, t, by: t === "cab" ? "" : by, x, st: "new", note: "", turn: d.turn, day: d.day, at: ctx.now }; if (ctx.person) o.who = ctx.person.id; d.orders.unshift(o); ctx.made = o.id;
      return { s: s === "n" ? "" : s, x: orderName(o) + " handed in: " + short(x) };
    },
    /* A delegate asks for units of one type. Nothing is paid or raised until a chair approves, and the rules are checked again then */
    "troops.ask"(d, a, ctx) {
      const p = ctx.person; if (!p) throw denied(); const s = sideOf(p.s), k = word(a.k); if (!own(KIND, k)) throw err("kind");
      const n = int(a.n, 1, RAISE_MAX), cost = n * price(d, k), why = text(a.why, 500); if (cost > d.tok[s]) throw err("tokens");
      if (d.raised[s] + n > limitOf(d, s)) throw err(limitOf(d, s) < UNIT_LIMIT ? "limit-low" : "limit"); if (d.orders.length >= 1500) throw err("full-list");
      const o = { id: nextId(d, "o"), s, t: "troops", k, n, by: p.name, who: p.id, x: "Raise " + n + " " + KIND[k].name.toLowerCase() + (why ? ". " + why : ""), st: "new", note: "", turn: d.turn, day: d.day, at: ctx.now };
      d.orders.unshift(o); ctx.made = o.id; return { s, x: orderName(o) + ": " + short(o.x) };
    },
    /* st: yes, no, or mod (approved with the chair's own wording in x). Approving a request for troops raises them there and then: only Undo takes that back */
    "order.rule"(d, a, ctx) {
      const o = find(d.orders, a.id), st = word(a.st); if (!["yes", "no", "mod", "new"].includes(st)) throw err("kind"); if (o.used) throw err("order-used");
      if (o.done) throw err("order-raised"); if (o.t === "troops" && st === "mod") throw err("kind");
      const x = text(a.x, ORDER_MAX); if (st === "mod" && (!x || x === o.x)) throw err("order-change"); let got = "";
      if (o.t === "troops" && st === "yes") { got = OPS.raise(d, { s: o.s, k: o.k, count: o.n }, ctx).x; o.done = 1; ctx.made = o.id; }
      o.st = st; o.note = text(a.note, 500); if (st === "mod") o.mx = x; else delete o.mx;
      return { s: o.s === "n" ? "" : o.s, x: orderName(o) + { yes: " approved", no: " rejected", mod: " approved with changes", new: " opened again" }[st] + ": " + (got || short(o.mx || o.x)) + (o.note ? " (" + o.note + ")" : "") };
    },
    "order.remove"(d, a, ctx) { const o = find(d.orders, a.id); d.orders = d.orders.filter((q) => q !== o); return { s: o.s === "n" ? "" : o.s, x: orderName(o) + " deleted: " + short(o.x) }; },
    /* Espionage, sabotage and assassination carry out one approved directive (id). The server rolls a d20 and a chair can add plus, 1 to 3, for a detailed and realistic plan.
       The tokens are gone whether or not it works. A roll of 1 always fails and is found out. sure: use up one that special forces have made certain, without a roll. */
    covert(d, a, ctx) {
      const k = word(a.do), A = ACTS[k]; if (!["spy", "sab", "kill"].includes(k)) throw err("kind");
      const o = find(d.orders, a.id), s = sideOf(o.s), foe = other(s), plus = int(a.plus == null ? 0 : a.plus, 0, 3);
      if (o.st !== "yes" && o.st !== "mod") throw err("order-open"); if (o.used) throw err("order-used"); if (o.t === "troops") throw err("kind"); if (k === "spy" && o.t !== "cab") throw err("order-cabinet");
      if (k === "kill" ? d.acts[s].kill === d.day : d.acts[s][k] >= A.each) throw err(k + "-limit");
      const low = o.t === "own" && d.meter[s] < LOW ? LOW_DICE : 0, goal = aim(d, s, k, a), sure = a.sure === true;   /* a wrong target is refused before anything is paid or rolled */
      if (sure && !d.sure[s][k]) throw err("no-sure"); if (sure) d.sure[s][k] -= 1;
      pay(d, s, A.cost); if (k === "kill") d.acts[s].kill = d.day; else d.acts[s][k] += 1;
      const roll = int(ctx.d20 ? ctx.d20() : 1 + Math.floor(Math.random() * 20), 1, 20), sum = roll + plus - low, ok = sure || (roll > 1 && sum >= A.need); let out;
      if (ok) out = goal();
      else if (roll === 1 || k === "kill") { bump(d, s, -A.bad); out = (k === "spy" ? "Caught" : k === "sab" ? "Exposed" : "Failed") + ". " + SIDES[s].name + " political meter down to " + d.meter[s] + "%"; }
      else out = "Failed, and nobody found out";
      const math = sure ? "certain, set up by special forces" : "rolled " + roll + (plus ? " + " + plus : "") + (low ? " − " + low : "") + (plus || low ? " = " + sum : "") + ", needed " + A.need;
      o.used = k; o.won = ok; o.out = A.name + ": " + math + ". " + out; ctx.made = o.id;
      return { s, x: A.name + " by the " + SIDES[s].name + " for " + A.cost + " tokens: " + math + ". " + out };
    },
    /* ---------- characters ---------- */
    "person.set"(d, a, ctx) {
      const old = a.id == null ? null : find(d.people, a.id), p = old || { id: nextId(d, "p") }, s = a.s === "n" ? "n" : sideOf(a.s), name = text(a.name, 60); if (!name) throw err("person-name");
      if (!old && d.people.length >= 200) throw err("full-list");
      const moved = old && old.s !== s ? sideName(s) : ""; Object.assign(p, { s, name, by: text(a.by, 60), passive: text(a.passive, 600), active: text(a.active, 600), win: text(a.win, 600), each: own(EVERY, a.each) ? a.each : "turn" });
      if (!old) { d.people.push(p); ctx.made = p.id; }
      return { s: s === "n" ? "" : s, x: p.name + (!old ? " added to the characters, " + sideName(s) : moved ? " joined the " + moved : ": character changed") };
    },
    "person.use"(d, a, ctx) {
      const p = find(d.people, a.id); if (!p.active) throw err("no-ability"); if (offUntil(d, p)) throw err("person-off"); if (usedUp(d, p)) throw err("person-used");
      p.used = { turn: d.turn, day: d.day }; const why = text(a.why, 200);
      return { s: p.s === "n" ? "" : p.s, x: p.name + " used their active ability" + (why ? ": " + why : "") };
    },
    "person.win"(d, a, ctx) { const p = find(d.people, a.id); if (a.on) p.won = true; else delete p.won; return { s: p.s === "n" ? "" : p.s, x: p.name + (a.on ? " met their secret win condition" : ": win condition not met after all") }; },
    "person.remove"(d, a, ctx) { const p = find(d.people, a.id); d.people = d.people.filter((q) => q !== p); return { s: p.s === "n" ? "" : p.s, x: p.name + " removed from the characters" }; },
    /* ---------- summits ---------- */
    /* who: the delegates, each { s, name }. At most 2 from one faction, and a summit needs at least 2 people */
    "summit.ask"(d, a, ctx) {
      const who = (Array.isArray(a.who) ? a.who.slice(0, 20) : []).map((w) => ({ s: w && w.s === "n" ? "n" : sideOf(w && w.s), name: text(w && w.name, 60) })).filter((w) => w.name);
      if (who.length < 2) throw err("summit-who"); if (["r", "b", "n"].some((s) => who.filter((w) => w.s === s).length > SUMMIT_SEATS)) throw err("summit-seats");
      const m = { id: nextId(d, "s"), about: text(a.about, 200), who, len: int(a.len == null ? SUMMIT_MAX : a.len, 5, SUMMIT_MAX), st: "new", turn: d.turn, day: d.day }; d.summits.unshift(m); if (d.summits.length > 300) d.summits.length = 300; ctx.made = m.id;
      return { s: "", x: "Summit asked for: " + summitName(m) };
    },
    /* st: yes starts it, no turns it down, done ends it */
    "summit.rule"(d, a, ctx) {
      const m = find(d.summits, a.id), st = word(a.st); if (!(m.st === "new" ? ["yes", "no"] : m.st === "yes" ? ["done"] : []).includes(st)) throw err("decided");
      m.st = st; if (st === "yes") m.at = ctx.now; if (st === "done") m.end = ctx.now;
      return { s: "", x: { yes: "Summit approved and started, " + m.len + " minutes: ", no: "Summit turned down: ", done: "Summit ended: " }[st] + summitName(m) };
    },
    /* ---------- the end of the game ---------- */
    /* s: the side whose government falls. Only under COLLAPSE percent, or when an administrator says so */
    "game.end"(d, a, ctx) {
      const s = sideOf(a.s); if (d.over) throw err("over"); if (d.meter[s] >= COLLAPSE && !ctx.admin) throw err("stable");
      d.over = { s: other(s), day: d.day, turn: d.turn, at: ctx.now }; if (!d.waiting && !d.paused) d.paused = ctx.now;
      return { s: other(s), x: "The government of the " + SIDES[s].name + " collapsed at " + d.meter[s] + "%. The " + SIDES[other(s)].name + " wins" };
    },
    "game.on"(d, a, ctx) { if (!d.over) throw err("decided"); d.over = null; return { s: "", x: "The game goes on: no government has collapsed" }; },
    "admin.set"(d, a, ctx) {
      if (!ctx.admin) throw denied();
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
  const LISTS = { units: 1, lost: 1, orders: 1, people: 1, summits: 1 }, SKIP = { v: 1, seq: 1, log: 1, undo: 1, links: 1 };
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
        /* what came in meanwhile stays: at the front of the lists that start with the newest */
        const more = [...m.values()].filter((o) => !p[k].order.includes(o.id)); d[k] = k === "orders" || k === "summits" ? more.concat(out) : out.concat(more);
      } else d[k] = p[k].v;
    });
  }

  /* the change the Undo button means. Games saved before directives were removed can still hold directive steps: those are passed over. */
  const undoable = (x) => !/^dir\./.test(x.op);
  const lastUndo = (d) => (d.undo || []).find(undoable);

  const sfOut = (d, s) => d.units.filter((u) => u.s === s && u.k === "special" && placed(u)).length;
  /* apply(doc, action, ctx) -> new doc. ctx: { u: username, now: ms, admin: bool, book: the booklets' special forces, by side }. Throws { status, error } when the action breaks a rule. */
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
      if (!ctx.admin) throw denied();
      let n;
      if (a.op === "admin.reset") n = initial(ctx.now);
      else { n = upgrade(a.doc); if (!valid(n)) throw err("backup"); n = JSON.parse(JSON.stringify(n)); n.undo = []; delete n.dirs; delete n.press; n.seq = Math.max(whole(n.seq, 1, 1e9) ? n.seq : 1, nextSeq(n)); }
      n.v = d.v + 1;
      addLog(n, ctx, "", a.op === "admin.reset" ? "Game started over" : "Game restored from a backup");
      return n;
    }
    /* which character an account plays: u the account, id the character, or none. Kept apart from the characters, so that Undo cannot hand one to another account */
    if (a.op === "person.link") {
      if (!ctx.admin) throw denied(); const u = word(a.u); if (!USER.test(u) || NOT_USER.includes(u)) throw err("username");
      const p = a.id == null || a.id === "" ? null : find(d.people, a.id), was = own(d.links, u) ? d.links[u] : null; if ((p ? p.id : null) === was) return doc;
      if (p && Object.keys(d.links).some((q) => q !== u && d.links[q] === p.id)) throw err("person-taken");
      if (p) d.links[u] = p.id; else delete d.links[u];
      addLog(d, ctx, "", p ? p.name + " is now played from the account " + u : "The account " + u + " has no character now"); d.v += 1; return d;
    }
    if (!own(OPS, a.op)) throw err("op");
    const out = OPS[a.op](d, a, ctx), r = typeof out === "string" ? { s: "", x: out } : out;
    tidy(d);
    /* the cap on special forces counts what stands on the map, however it got there. A side that is over it already can still do everything else */
    if (!(ctx.admin && a.force)) ["r", "b"].forEach((s) => { const n = sfOut(d, s); if (n > SF_MAX && n > sfOut(doc, s)) throw err("sf-cap"); });
    const p = diff(doc, d);
    if (!Object.keys(p).length) return doc;
    if (ctx.quiet) { d.v += 1; return d; }   /* ticking who fights: nothing for the log, nothing to undo */
    addLog(d, ctx, r.s, r.x);
    if (ctx.keep) { d.v += 1; return d; }   /* what a delegate hands in: a chair rejects or deletes it, and Undo stays on what the chairs did */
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
  /* ---------- delegates ---------- */
  /* The only door for a delegate's account. It opens for three things, and who they are comes from the account, never from what was sent:
     a directive, a request for troops (both wait for a chair) and research, which counts at once, during a Deliberation, from their side's tokens. */
  const WAIT_MAX = 30, personOf = (d, u) => (own(d.links, u) && d.people.find((p) => p.id === d.links[u])) || null;
  function applyFor(doc, a, ctx) {
    a = a && typeof a === "object" ? a : {}; doc = upgrade(doc);
    const p = personOf(doc, ctx.u), op = word(a.op); if (!["order.add", "troops.ask", "research"].includes(op)) throw denied();
    if (!p) throw err("no-person"); if (doc.over) throw err("over");
    const c = { u: ctx.u, now: ctx.now, person: p, keep: op !== "research" };
    if (op === "research") { if (p.s === "n") throw err("no-side"); if (doc.waiting || doc.ph !== "dp") throw err("research-phase"); }
    else if (doc.orders.filter((o) => o.who === p.id && o.st === "new").length >= WAIT_MAX) throw err("order-wait");
    if (op !== "order.add" && p.s === "n") throw err("no-side");
    const out = apply(doc, op === "research" ? { op, s: p.s, n: a.n } : op === "troops.ask" ? { op, k: a.k, n: a.n, why: a.why } : { op, s: p.s, t: a.t, by: p.name, x: a.x }, c);
    ctx.made = c.made; return out;
  }
  /* What one delegate may see: their own character, the clock, what their side has to spend, what they sent, their cabinet's directives, and their side's booklet: the
     numbers of every type, its special forces, and its own units with their state. Never where a unit is, the other side's units or booklet, another character,
     the log, or what the chairs keep to themselves: whether a win condition counts as met, and how a covert action went. book: the special forces, by side */
  function delegateOf(d, u, now, book) {
    const p = personOf(d, u), at = { v: d.v, now, ph: d.ph, turn: d.turn, day: d.day, at: d.at, len: d.len, paused: d.paused, waiting: d.waiting, over: d.over ? d.over.s : null };
    if (!p) return Object.assign(at, { me: null });
    const s = p.s, o = { me: { name: p.name, s, by: p.by, passive: p.passive, active: p.active, win: p.win, each: p.each, off: offUntil(d, p), used: usedUp(d, p) }, side: null };
    if (s !== "n") o.side = { meter: d.meter[s], tok: d.tok[s], inc: d.inc[s], left: Math.max(0, limitOf(d, s) - d.raised[s]), labs: d.labs[s], price: Object.fromEntries(Object.keys(KIND).map((k) => [k, price(d, k)])),
      power: Object.fromEntries(Object.keys(KIND).map((k) => [k, [power(d, k).atk, power(d, k).hp]])), sf: ((book && book[s]) || []).map((e) => ({ id: e.id, name: e.name, of: e.of, says: e.says, story: e.story, text: e.text, cost: e.cost, logo: e.logo })),
      units: d.units.filter((q) => q.s === s).map((q) => Object.assign({ k: q.k, name: q.name, st: stateOf(d, q), p: Math.max(1, Math.round(percent(d, q))) }, q.sf ? { sf: q.sf.t, used: !!q.sf.used } : {})), dead: d.lost.filter((q) => q.s === s).map((q) => ({ k: q.k, name: q.name, turn: q.turn })) };
    o.orders = d.orders.filter((q) => q.who === p.id || (q.t === "cab" && q.s === s)).slice(0, 200).map((q) => ({ id: q.id, t: q.t, x: q.x, mx: q.mx || null, st: q.st, note: q.note, day: q.day, turn: q.turn, at: q.at, mine: q.who === p.id, used: !!q.used }));
    return Object.assign(at, o);
  }
  const USER = /^[a-z0-9._-]{2,32}$/, NOT_USER = ["__proto__", "constructor", "prototype"];
  const ID = /^[a-z][0-9]{1,9}$/, num = (v, lo, hi) => typeof v === "number" && isFinite(v) && v >= lo && v <= hi;
  const whole = (v, lo, hi) => num(v, lo, hi) && Math.round(v) === v, obj = (v) => v != null && typeof v === "object" && !Array.isArray(v);
  const sides = (o, lo, hi) => obj(o) && whole(o.r, lo, hi) && whole(o.b, lo, hi);
  const str = (v, max) => typeof v === "string" && v.length <= max;
  const okSf = (f) => f == null || (obj(f) && /^[a-z0-9]{2,12}$/.test(word(f.t)) && (f.used == null || whole(f.used, 0, 9999)) && (f.hid == null || f.hid === 1) && (f.seen == null || f.seen === 1));
  const okState = (u) => okSf(u.sf) && (u.up == null || u.up === 1) && (u.plus == null || u.plus === 1) && (u.out == null || whole(u.out, 0, 9999)) && (u.mute == null || whole(u.mute, 0, 9999));
  function valid(n) {
    if (!obj(n) || !own(PHASE, n.ph) || !whole(n.day, 1, 99) || !whole(n.turn, 0, 999) || !num(n.at, 0, 1e15) || !whole(n.len, 0, 1e6)) return false;
    if (!sides(n.meter, 0, 100) || !sides(n.tok, 0, 99999) || !sides(n.inc, 0, 99999) || !sides(n.raised, 0, 9999)) return false;
    if (n.spent != null && !sides(n.spent, 0, 99999)) return false;
    if (n.paused != null && !num(n.paused, 0, 1e15)) return false;
    if (n.waiting != null && typeof n.waiting !== "boolean") return false;
    const list = (v, max, ok) => Array.isArray(v) && v.length <= max && v.every((x) => obj(x) && ok(x));
    return list(n.units, 5000, (u) => ID.test(u.id) && (u.s === "r" || u.s === "b") && own(KIND, u.k) && str(u.name, 80) && u.name.length > 0 && ((u.lon == null && u.lat == null) || (num(u.lon, MAP.lon0 - 1, MAP.lon1 + 1) && num(u.lat, MAP.lat0 - 1, MAP.lat1 + 1))) && (u.cut == null || whole(u.cut, 1, FALL_AT)) && (u.hp == null || whole(u.hp, 1, POWER_MAX + PLUS[1])) && okState(u) && (u.km == null || whole(u.km, 0, 9999)) && (u.on == null || (str(u.on, 12) && ID.test(u.on)))) &&
      validBooks(n, list) &&
      list(n.lost, 1000, (u) => ID.test(u.id) && (u.s === "r" || u.s === "b") && own(KIND, u.k) && str(u.name, 80) && u.name.length > 0 && str(u.place, 80) && whole(u.turn, 0, 999) && okSf(u.sf)) &&
      obj(n.power) && Object.keys(n.power).every((k) => own(KIND, k) && Array.isArray(n.power[k]) && n.power[k].length === 2 && whole(n.power[k][0], 0, POWER_MAX) && whole(n.power[k][1], 1, POWER_MAX)) &&
      obj(n.held) && Object.keys(n.held).length === Object.keys(CITY).length && Object.keys(CITY).every((c) => n.held[c] === "r" || n.held[c] === "b") &&
      obj(n.siege) && Object.keys(n.siege).every((c) => own(CITY, c) && obj(n.siege[c]) && (n.siege[c].s === "r" || n.siege[c].s === "b") && whole(n.siege[c].turn, 0, 999)) && sides(n.fell, 0, FALL_MAX) &&
      list(n.check, 500, (i) => ID.test(i.id) && (i.s === "r" || i.s === "b") && (i.t === "take" ? own(CITY, i.city) : (i.t === "cut" || i.t === "fall") && whole(i.n, 1, FALL_AT) && str(i.place, 80) && Array.isArray(i.units) && i.units.every((id) => ID.test(id)))) &&
      obj(n.combat) && (n.combat.att === "r" || n.combat.att === "b") && Array.isArray(n.combat.u) && n.combat.u.length <= 5000 && n.combat.u.every((id) => str(id, 12) && ID.test(id)) && whole(n.combat.far, 0, 1) && whole(n.combat.n, 0, 1e6) &&
      (n.battles == null || list(n.battles, 2000, (b) => ID.test(b.id))) &&   /* results from when battles were opened and closed: kept, not shown */
      str(n.ground, 60000) && /^(\d{1,5}[rb])+$/.test(n.ground) && n.ground.split(/[rb]/).reduce((t, v) => t + +v, 0) === KOREA.length &&
      list(n.log, 5000, (l) => num(l.t, 0, 1e15) && str(l.x, 10000)) && list(n.hist, 1000, (h) => own(PHASE, h.ph) && num(h.at, 0, 1e15));
  }
  function validBooks(n, list) {
    const side = (s) => s === "r" || s === "b" || s === "n", opt = (v, max) => v == null || str(v, max), acts = (o) => obj(o) && ["press", "prop", "spy", "sab", "kill"].every((k) => whole(o[k], 0, 999));
    return n.rules === 3 && obj(n.sure) && ["r", "b"].every((s) => obj(n.sure[s]) && whole(n.sure[s].sab, 0, 999) && whole(n.sure[s].kill, 0, 999)) && obj(n.price) && Object.keys(n.price).every((k) => own(KIND, k) && whole(n.price[k], 0, POWER_MAX)) && obj(n.fire) && Object.keys(n.fire).every((k) => own(KIND, k) && whole(n.fire[k], 0, POWER_MAX)) && obj(n.acts) && acts(n.acts.r) && acts(n.acts.b) && sides(n.drafted, 0, 99) && sides(n.labs, 0, 999) && sides(n.fine, 0, 9999) &&
      list(n.closed, 200, (c) => (c.s === "r" || c.s === "b") && str(c.n, 40) && whole(c.turn, 0, 9999)) &&
      list(n.orders, 1500, (o) => ID.test(o.id) && side(o.s) && (o.t === "own" || (o.t === "cab" && o.s !== "n") || (o.t === "troops" && o.s !== "n" && own(KIND, o.k) && whole(o.n, 1, RAISE_MAX))) && (o.who == null || (str(o.who, 12) && ID.test(o.who))) && str(o.by, 80) && str(o.x, ORDER_MAX) && ["new", "yes", "no", "mod"].includes(o.st) && opt(o.mx, ORDER_MAX) && opt(o.note, 500) && opt(o.out, 60000) && (o.used == null || own(ACTS, o.used)) && whole(o.turn, 0, 999) && whole(o.day, 1, 99) && num(o.at, 0, 1e15)) &&
      obj(n.links) && Object.keys(n.links).length <= 500 && Object.keys(n.links).every((u) => USER.test(u) && !NOT_USER.includes(u) && str(n.links[u], 12) && ID.test(n.links[u])) &&
      list(n.people, 200, (p) => ID.test(p.id) && side(p.s) && str(p.name, 60) && p.name.length > 0 && ["by", "passive", "active", "win"].every((k) => str(p[k], 600)) && own(EVERY, p.each) && (p.off == null || whole(p.off, 0, 9999)) && (p.used == null || (obj(p.used) && whole(p.used.turn, 0, 999) && whole(p.used.day, 1, 99)))) &&
      list(n.summits, 300, (m) => ID.test(m.id) && str(m.about, 200) && list(m.who, 6, (w) => side(w.s) && str(w.name, 60)) && whole(m.len, 1, SUMMIT_MAX) && ["new", "yes", "no", "done"].includes(m.st) && (m.st !== "yes" || num(m.at, 0, 1e15)) && whole(m.turn, 0, 999) && whole(m.day, 1, 99)) &&
      (n.over === null || (obj(n.over) && (n.over.s === "r" || n.over.s === "b") && whole(n.over.turn, 0, 999) && whole(n.over.day, 1, 99) && num(n.over.at, 0, 1e15)));
  }
  /* the next free number for new ids, so restored records keep unique ids */
  const nextSeq = (n) => 1 + Math.max(0, ...["units", "lost", "battles", "check", "orders", "people", "summits"].flatMap((k) => (n[k] || []).map((o) => +o.id.slice(1))), ...(n.undo || []).map((x) => (x && typeof x.k === "string" ? +x.k.slice(1) || 0 : 0)));
  function fromFront(front) {
    const ok = Array.isArray(front) && front.length >= 2 && front.length <= 60 && front.every((p) => Array.isArray(p) && num(p[0], 0, 360) && num(p[1], -90, 90)); if (!ok) return START;
    const ring = [[0, front[0][1]], ...front, [360, front[front.length - 1][1]], [360, 90], [0, 90]], g = new Uint8Array(SIZE);
    KOREA.forEach((i) => { const [x, y] = mid(i); let north = false; ring.forEach((a, k) => { const b = ring[(k + 1) % ring.length]; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) north = !north; }); g[i] = north ? 1 : 2; });
    return pack(g);
  }
  /* brings a game saved by an older version up to date. A broken file is handed back as it is, for valid() to refuse. */
  const upgrade = (doc) => toBooks(toBoard(named(doc)));
  /* Games from before the booklets, or from before the full rules: what is new starts empty, and a damaged unit keeps its share of its type's new strength, in the undo
     steps too. Numbers a chair set by hand stay as they are, and nothing is removed. */
  function toBooks(doc) {
    const first = obj(doc) && doc.rules === undefined; if (!first && !(obj(doc) && doc.rules === 2)) return doc;
    if (!Array.isArray(doc.units) || !doc.units.every((u) => obj(u) && own(KIND, u.k)) || !obj(doc.power)) return doc;
    const was = first ? Object.assign({}, SHEET_HP, OLD_HP) : SHEET_HP, d = first ? Object.assign({}, doc, books()) : Object.assign(books(), doc, { rules: 3 });
    const fit = (u, set) => { if (!obj(u) || !own(was, u.k) || typeof u.hp !== "number" || !(u.hp > 0) || own(set, u.k)) return u; const n = Object.assign({}, u), v = Math.max(1, Math.round(u.hp / was[u.k] * POWER[u.k][1])); if (v >= POWER[u.k][1]) delete n.hp; else n.hp = v; return n; };
    d.units = doc.units.map((u) => fit(u, doc.power)); let set = doc.power;
    /* newest first: a step that changed the numbers of a type says what they were before it */
    if (Array.isArray(doc.undo)) d.undo = doc.undo.map((x) => {
      if (!obj(x) || !obj(x.p)) return x; if (obj(x.p.power)) set = x.p.power.v || {}; if (!obj(x.p.units) || !Array.isArray(x.p.units.items)) return x;
      return Object.assign({}, x, { p: Object.assign({}, x.p, { units: Object.assign({}, x.p.units, { items: x.p.units.items.map((u) => fit(u, set)) }) }) });
    });
    return d;
  }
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
    d.lost.forEach((u) => add(u.s, u.k, 1)); d.units.forEach((u) => add(u.s, u.k, 1 - hpOf(d, u) / fullOf(d, u)));
    return out;
  }
  /* The game as anyone may see it. A small force behind enemy lines must not give itself away: its patch of ground is drawn as the enemy's, and it does
     not make anything contested. The patch shows once more than QUIET land units hold it, or once it has a city of theirs. */
  const QUIET = 3;
  function inPublic(d) {
    const g = unpack(d.ground), out = g.slice(), seen = new Uint8Array(SIZE), force = new Map(), towns = new Set(), parts = [], land = d.units.filter(landed);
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
    CITY, LAND, initial, apply, lastUndo, nextSteps, remaining, phaseName, where, nearest, km, losses, viewerOf, valid, contested, cutOff, outcome, other, isLand, unpack, disputed, provinces, cellAt, KOREA, HOLD_KM, power, hpOf, percent, attackOf, fight, lineOf, WEAK, SPENT, LAST, POWER, POWER_MAX,
    CLS, CLS_NAME, HITS, CAS_FIRE, armed, multOf, FIRE, fireOf, inRange, price, mend, limitOf, range, reach, trip, area, spotOf, soilAt, PACE, paceOf, RIVER_KM, settingUp, cargo, sizeIn, spaceUsed, solid, LOAD_KM, NEAR_KM, LOW, LOW_LIMIT, LOW_DICE, ACTS, EVERY, CONSCRIPT_METER, RESEARCH_MAX, SUMMIT_MAX, SUMMIT_SEATS,
    SF_MAX, PLUS, fullOf, mightOf, ghost, safe, off, hushed, stateOf, marksOf, blastOf, flakOf, roundEnd, sfOut,
    ORDER_MAX, ROUTES, supplyOf, sideName, orderName, offUntil, usedUp, applyFor, delegateOf, personOf };
});
