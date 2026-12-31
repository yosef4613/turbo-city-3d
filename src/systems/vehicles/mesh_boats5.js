// כלי רכב — 10 הדגמים של חנות הסירות (r5-boats, מכונה 76): צורה אמיתית לכל דגם. התוכן מהמשחק הקודם (074b_boats34.js — build / up,
// 074g_boatshop.js — visTxt), והבנייה בתלת־ממד מהערכות mesh_boat_kit.js (הגוף) ו-mesh_boats5_kit.js (ציוד ושדרוגים).
// כאן: הכניסה (buildBoat5) ו-5 הסירות הקטנות. אופנועי הים — mesh_boats5_jet.js, היאכטות — mesh_boats5_yacht.js. ‏F-1100 — "fishboat" של mesh_boat.js.
//
// buildBoat5(info, custom) → {shell, glass, detail, lights, glows, wheels} — כמו buildBoat.
// custom = {stripe, up: {engine 0–2, tank 0–2, fishing 0–3, elec 0–2, design 0–2}} | null — בלי custom: הציוד של המפעל (FISH0).
// הרצפה (zf) נמוכה מהסיפון: עומדים ויושבים בתוך הסירה. מקום המושב של הנהג — b.seatAt ב-specs.js, וההגה 0.42 מ' לפניו ו-0.8 מ' מעל הרצפה.
import { B3, lerp, clamp } from './mesh_boat_kit.js';
import { hull5, levels, upOf } from './mesh_boats5_kit.js';
import { jet110, jet180 } from './mesh_boats5_jet.js';
import { yacht46, yacht60 } from './mesh_boats5_yacht.js';
import { buildDinghy, buildSail } from './mesh_boats6.js';

// המנועים החיצוניים. מהמפעל — אפור בהיר עם פס בצבע הסירה; שדרוג 1 — מכסה גדול שחור עם פס כתום; 2 — עוד מנוע, לבנים עם פס אדום
function motors(T, n, z, s) {
  const { up, C, outboard, org, red, vin } = T, e = up.engine;
  const cowl = e === 2 ? C('#f4f6f7', 0.05, 0.25) : e === 1 ? C('#14161a', 0.25, 0.22) : C('#c9cfd4', 0.35, 0.3), bandM = e === 2 ? red : e === 1 ? org : vin;
  const k = n + (e === 2 ? 1 : 0), sc = s * (e === 1 ? 1.2 : e === 2 ? 1.06 : 1), gap = Math.max(0.5, 0.5 * sc);
  for (let i = 0; i < k; i++) outboard((i - (k - 1) / 2) * gap, { s: sc, z, cowl, band: bandM });
}
// גגון בד על מסגרת צינורות (עיצוב 2 בסירה בלי גג): רגליים מ-feet אל הפינות
function bimini(T, x0, x1, w, z, m, feet) {
  const { slab, rect, tube, chrome, stripe } = T;
  slab(rect(x0, x1, w, w * 0.96, 0.16), z, 0.035, 0.09, m || stripe, m || stripe);
  for (const sd of [1, -1]) { for (const [fx, fy, fz, u] of feet) tube([fx, sd * fy, fz], [lerp(x0, x1, u), sd * w * 0.97, z + 0.01], 0.018, chrome, 5); tube([x0 + 0.1, sd * w * 0.98, z], [x1 - 0.1, sd * w * 0.94, z], 0.018, chrome, 5); }
}
// משטחי רחצה משני צדי המנוע
function steps(T, z, y0, y1, len, m) { const { box, L, gel } = T; for (const sd of [1, -1]) { const a = Math.min(sd * y0, sd * y1), c = Math.max(sd * y0, sd * y1); box(T.Sh, -L / 2 - len, -L / 2 + 0.02, a, c, z - 0.07, z, gel, { bot: true, s: 0.7 }); box(T.D, -L / 2 - len + 0.03, -L / 2, a + 0.03, c - 0.03, z, z + 0.012, m, { s: 1 }); } }
// ציוד החרטום: קליטים, גלגלת עוגן
function bowGear(T, x, xs) { T.stem(T.rubM); const { cleat, at, topZ, box, chrome, steel, D, L } = T; for (const xx of xs) for (const sd of [1, -1]) cleat(xx, sd * (at(xx)[0] - 0.09), topZ(xx, at(xx)[1]) + 0.015); const z = topZ(x, at(x)[1]); box(D, x - 0.25, Math.min(L / 2 + 0.05, x + 0.1), -0.05, 0.05, z + 0.02, z + 0.06, chrome, { bot: true }); T.cylB(x + 0.05, 0, z + 0.05, 0.035, 0.035, 0.09, 'x', steel, 8); }

// ---------- F-600: סירת דיג עם קונסולה מרכזית וגגון ----------
function f600(info, lv, up) {
  const T = hull5(info, lv, up, {
    hull: { rake: 0.85, flare: 0.42 }, zf: 0.5, rimW: 0.17, xFore: 1.72, rub: ['#30373d', 0.2, 0.45], inner: ['#eceeea', 0, 0.5], flat: true, mastUp: 0.05,
    topZ: (x, sh) => 1.0 + sh, lev: levels(up.design === 2, 0.66),
  });
  const { C, D, Sh, zf, gel, white, dark, black, chrome, stripe, vin, floor, foredeck, rails, box, tube, cylB, wheel, hp, at, topZ, rimW, f4, loft, slab, rect, cb, seat, bench, screen, cooler, holder, gauges, gear, strake, racing, pennant, rubber, alu } = T;
  const deck = C(lv.deck, 0, 0.75), deck2 = C('#cdc8b8', 0, 0.75);
  floor(-2.88, 0.95, deck, deck2, 7); floor(0.95, 1.74, deck2, deck2, 1, 0.76);
  { const w = (z) => hp(0.95, z, 1)[0] - rimW; f4(D, [B3(0.95, -w(0.5), 0.5), B3(0.95, w(0.5), 0.5), B3(0.95, w(0.76), 0.76), B3(0.95, -w(0.76), 0.76)], [0, 0, 1], white, { s: [0.55, 0.55, 0.9, 0.9] }); } // מדרגה לסיפון הזריקה
  if (up.design !== 1) { box(D, 1.08, 1.6, -0.36, 0.36, 0.764, 0.785, white, { s: 1, tf: 0.02, tb: 0.02, ty: 0.02 }); cylB(1.14, 0, 0.79, 0.035, 0.035, 0.012, 'y', chrome, 8); } // פתח (עם פסי מרוץ — בלי פתחים ביניהם)
  const fz = foredeck(1.72, 0.05, gel);
  if (up.design !== 1) box(D, 1.98, 2.36, -0.2, 0.2, fz(2.1) - 0.02, fz(2.1) + 0.022, white, { tf: 0.02, tb: 0.02, ty: 0.02, s: 1 }); // תא העוגן
  strake((x) => 0.2 + 0.16 * clamp(x / 3, 0, 1), 0.045, 0.05, white);
  // ריפוד לאורך הדפנות מבפנים
  for (const sd of [1, -1]) cb(D, -1.35, sd * (at(-1.35)[0] - rimW - 0.035), 0.88, 2.1, 0.07, 0.17, 0.03, vin);
  // הקונסולה: גוף מפוסל, לוח שעונים נטוי, שמשה מעושנת
  const sec = (z, xf, xa, w) => [[xf, 0, z], [xf - 0.05, w * 0.62, z], [xf - 0.17, w, z], [xa + 0.06, w, z], [xa, w - 0.05, z], [xa, 0, z]];
  loft(Sh, [sec(0.5, 0.66, -0.2, 0.42), sec(0.6, 0.62, -0.2, 0.42), sec(1.2, 0.5, -0.2, 0.4), sec(1.42, 0.42, -0.06, 0.37)], gel, { cap1: dark, creaseS: [1, 2], s: (i) => [0.5, 0.7, 0.95, 1][i] });
  f4(D, [B3(-0.206, -0.34, 1.19), B3(-0.206, 0.34, 1.19), B3(-0.07, 0.32, 1.415), B3(-0.07, -0.32, 1.415)], [0, 0.6, 1], dark); // לוח השעונים
  box(D, -0.215, -0.2, -0.3, 0.3, 0.62, 1.08, white, { s: 0.85 }); cylB(-0.225, 0.22, 0.86, 0.022, 0.022, 0.02, 'z', chrome, 6); // דלת הקונסולה
  gauges(-0.15, [-0.24], 1.32, 0.052, 1.0); if (!up.elec) gauges(-0.15, [0.06, 0.2], 1.32, 0.045, 1.0);
  wheel(-0.33, -0.24, 1.3, 0.185, 0.45); tube([-0.13, 0.01, 1.42], [-0.2, 0.01, 1.56], 0.014, chrome, 5); cylB(-0.21, 0.01, 1.57, 0.03, 0.03, 0.05, 'y', black, 8); // ידית הגז
  screen([[0.02, -0.38], [0.3, -0.33], [0.44, -0.14], [0.44, 0.14], [0.3, 0.33], [0.02, 0.38]], () => 1.42, 0.4, 0.16, 0.92, dark, { hs: [0.7, 1, 1, 1, 1, 0.7], r: 0.012 });
  cooler(0.76, 0, 0.5, 0.3, 0.62, 0.36, white); cb(D, 0.76, 0, 0.885, 0.3, 0.58, 0.07, 0.025, vin); // מושב לפני הקונסולה
  bench(-1.0, -0.5, -0.5, 0.5, zf, 0.92, 2, white, null, 'aft', 0.36); for (const y of [-0.25, 0.25]) cb(D, -0.75, y, 0.93, 0.34, 0.3, 0.02, 0.008, vin);
  cooler(-1.42, 0, zf, 0.46, 0.92, 0.42, vin); // ארגז הקרח
  // הגגון: ארבע רגליים, אלכסונים, גג מקומר, חמש תושבות חכה מאחור
  const zt = 2.42, legs = [[0.42, 0.46, 0.6, 0.66], [-0.24, 0.45, -0.55, 0.66]];
  for (const sd of [1, -1]) {
    for (const [x, y, xt, yt] of legs) { tube([x, sd * y, zf], [lerp(x, xt, 0.45), sd * y, 1.45], 0.027, alu, 7); tube([lerp(x, xt, 0.45), sd * y, 1.45], [xt, sd * yt, zt + 0.02], 0.027, alu, 7); }
    tube([-0.38, sd * 0.45, 1.45], [0.5, sd * 0.46, 1.45], 0.02, alu, 6); tube([-0.45, sd * 0.56, 1.95], [-0.95, sd * 0.68, zt], 0.02, alu, 6); tube([0.56, sd * 0.57, 1.95], [0.82, sd * 0.64, zt], 0.02, alu, 6); tube([-0.98, sd * 0.74, zt], [0.86, sd * 0.7, zt], 0.022, alu, 6);
  }
  for (const x of [-0.55, 0.6]) tube([x, -0.66, zt], [x, 0.66, zt], 0.022, alu, 6);
  slab(rect(-1.12, 0.96, 0.84, 0.8, 0.26), zt + 0.02, 0.07, 0.07, up.design === 2 ? stripe : gel, gel);
  for (let k = 0; k < 5; k++) holder(-1.1, -0.6 + k * 0.3, zt - 0.02, 0.24, [-0.4, 0, 0.92]);
  box(D, -0.35, 0.35, -0.3, 0.3, zt - 0.09, zt + 0.02, white, { bot: true, s: 0.9 }); // תא האלקטרוניקה מתחת לגג
  motors(T, 1, 1.0, 1.0);
  rails(0.95, 2.62, 0.26, 4, false, 0.09, true, 0.016); bowGear(T, 2.85, [2.25, -2.5]);
  if (up.design === 1) { racing(fz, (x) => at(x)[0] - rimW * 0.9, 1.74, 2.84, 0.08, 0.34, T.race(true), 6); racing(() => 0.775, () => 1, 0.97, 1.7, 0.08, 0.34, T.race(true), 2, Sh, 1); }
  if (up.design === 2) pennant(2.72, topZ(2.72, at(2.72)[1]), 0.9, vin);
  gear(up, {
    k: 0.92, tank: [[-2.38, 0.68, zf], [-2.38, -0.68, zf]], bait: [-2.66, 0, zf], chair: [-2.02, 0, zf], table: [-1.42, 0, zf], gaff: [-2.3, -1.0, 0.95, 1.5],
    rods: [[-2.45, 1.0, 1.0, 0.12], [-2.45, -1.0, 1.0, -0.12]], rig: { x: -0.3, y: 0.8, z: zt + 0.06, len: 3.1 }, roofRods: { x: -1.1, z: zt + 0.02, ys: [-0.6, -0.3, 0.3, 0.6] },
    screen: [-0.15, 0.14, 1.36, 0.34, 0.22, 0.95], ant: [-0.6, 0.4, zt + 0.1], whips: [[-0.75, -0.55, zt + 0.08, 1.7], [-0.75, 0.6, zt + 0.08, 1.5]], dome: [0.35, 0, zt + 0.12, 0.29],
  });
  return T.finish([0.9, zt + 0.14]);
}

// ---------- F-740: דיג ספורט עם תא הגה ----------
function f740(info, lv, up) {
  const T = hull5(info, lv, up, {
    hull: { rake: 1.0, flare: 0.5 }, zf: 0.6, rimW: 0.18, xFore: 1.5, rub: ['#30373d', 0.2, 0.45], inner: ['#eceeea', 0, 0.5], flat: true, mastUp: 0.05,
    topZ: (x, sh) => 1.17 + sh, lev: levels(up.design === 2, 0.68, 0.1),
  });
  const { C, D, Sh, Gl, zf, gel, white, dark, black, chrome, stripe, vin, floor, foredeck, rails, box, tube, cylB, wheel, at, topZ, rimW, f4, loft, slab, rect, cb, seat, cooler, holder, gauges, gear, strake, racing, pennant, alu, house, pillar } = T;
  const deck = C(lv.deck, 0, 0.75), deck2 = C('#d8d2c2', 0, 0.75);
  floor(-3.58, 1.5, deck, deck2, 7); const fz = foredeck(1.5, 0.06, gel);
  strake((x) => 0.24 + 0.2 * clamp(x / 3.7, 0, 1), 0.05, 0.055, white); strake((x) => 0.46 + 0.2 * clamp(x / 3.7, 0, 1), 0.035, 0.04, white, -3.7, 2.4);
  // תא החרטום הנמוך: עולה מהסיפון עד השמשה, עם חלונות צד ופתח
  const cw = (u) => lerp(0.86, 0.3, u * u), ch = (u) => 0.5 * (1 - u) ** 0.8 + 0.015, X = [0, 0.2, 0.4, 0.6, 0.8, 1], cx = (u) => 1.35 + u * 1.75;
  const trunk = X.map((u) => { const x = cx(u), z = topZ(x, at(x)[1]), w = cw(u), h = ch(u); return [[x, w, z - 0.02], [x, w - 0.03, z + h * 0.72], [x, w - 0.13, z + h], [x, 0, z + h + 0.05 * (1 - u)]]; });
  loft(Sh, trunk, gel, { cap1: gel, crease: [], s: (i, k) => (k ? 1 : 0.75) });
  for (const sd of [1, -1]) { const q = (u, k) => { const x = cx(u), z = topZ(x, at(x)[1]), h = ch(u); return B3(x, sd * (cw(u) - 0.03 * (k / 0.72) + 0.012), z + h * k); }; f4(Gl, [q(0.06, 0.24), q(0.34, 0.24), q(0.34, 0.66), q(0.06, 0.66)], [sd, 0, 0], { t: 2 }); f4(Gl, [q(0.37, 0.26), q(0.56, 0.3), q(0.52, 0.66), q(0.37, 0.66)], [sd, 0, 0], { t: 2 }); }
  { const x = cx(0.42), z = topZ(x, at(x)[1]) + ch(0.42) + 0.025; cb(D, x, 0, z + 0.01, 0.42, 0.44, 0.05, 0.018, white, { rx: 0.2 }); cb(D, x, 0, z + 0.034, 0.32, 0.34, 0.02, 0.008, dark, { rx: 0.2 }); }
  // תא ההגה: קיר תחתון, חלונות סביב, שמשה נטויה, פתוח מאחור
  const P = [[-0.4, 0.88], [0.35, 0.89], [1.0, 0.86], [1.42, 0.68], [1.66, 0.36], [1.72, 0]], O = { zb: 1.62, lean: 0.8, tum: 0.07 }, zt = 2.45;
  house(Sh, P, [zf, 1.62], gel, { ...O, lean: 0, s: (i) => (i ? 1 : 0.55) }); house(D, P, [zf, 1.62], C('#dfe1dc', 0, 0.6), { ...O, lean: 0, inset: 0.04, inv: true, s: (i) => (i ? 0.85 : 0.45) });
  house(Gl, P, [1.62, zt], { t: 1 }, O);
  for (const [i, t, w] of [[0, 0.0, 0.1], [1, 0.05, 0.07], [2, 0.7, 0.09], [4, 0.75, 0.05]]) pillar(P, i, t, 1.62, zt + 0.01, w, gel, O);
  for (const sd of [1, -1]) { f4(Sh, [B3(-0.4, sd * 0.88, zf), B3(-0.4, sd * 0.84, zf), B3(-0.4, sd * 0.79, zt), B3(-0.4, sd * 0.825, zt)], [0, 0, 1], gel); }
  // הגג: ארוך, בולט אחורה מעל הסיפון, על שתי רגליים; פס בצבע הסירה בחזית
  slab(rect(-1.85, 1.22, 1.02, 0.9, 0.3), zt, 0.1, 0.08, up.design === 2 ? stripe : gel, up.design === 2 ? stripe : gel);
  for (const sd of [1, -1]) { tube([-1.35, sd * 1.12, topZ(-1.35, 0)], [-1.62, sd * 0.9, zt], 0.03, alu, 7); tube([-1.5, sd * 1.01, 1.8], [-0.42, sd * 0.84, 1.95], 0.02, alu, 6); tube([-1.6, sd * 0.93, zt + 0.17], [0.9, sd * 0.84, zt + 0.17], 0.016, chrome, 5); for (const x of [-1.6, -0.4, 0.9]) tube([x, sd * 0.9, zt + 0.06], [x, sd * 0.9, zt + 0.18], 0.013, chrome, 4); }
  for (let k = 0; k < 6; k++) holder(-1.84, -0.75 + k * 0.3, zt - 0.02, 0.26, [-0.4, 0, 0.92]);
  cb(D, 0.86, 0, zt + 0.14, 0.12, 0.9, 0.07, 0.02, dark); for (const y of [-0.33, -0.11, 0.11, 0.33]) cb(D, 0.925, y, zt + 0.14, 0.02, 0.17, 0.045, 0.006, C('#eef3f6', 0.3, 0.15)); // שורת זרקורים
  // תורן נמוך לפנס: קשת צרה, בלי מוט רוחב
  for (const sd of [1, -1]) T.sw(D, [[-0.5, sd * 0.3, zt + 0.12], [-0.6, sd * 0.25, zt + 0.42], [-0.7, sd * 0.14, zt + 0.66], [-0.72, 0, zt + 0.7]], [0.032, 0.03, 0.03, 0.03], white, { seg: 8, ref: [0, 0, 1] });
  // לוח ההגה ומושבים
  loft(D, [[zf, 1.0, 0.8], [1.3, 0.96, 0.8], [1.52, 1.12, 0.78]].map(([z, xa, w]) => [[xa + 0.5, 0, z], [xa + 0.5, w, z], [xa, w, z], [xa, 0, z]]), (i) => (i ? dark : C('#d7d9d4', 0, 0.55)), { crease: [1, 2], creaseS: [1], cap1: black, s: (i) => (i ? 1 : 0.5) });
  wheel(0.87, -0.42, 1.4, 0.185, 0.45); gauges(1.03, [-0.6, -0.42, -0.24], 1.43, 0.05, 0.6); if (!up.elec) cb(D, 1.03, 0.2, 1.43, 0.04, 0.4, 0.18, 0.012, C('#39434c', 0.1, 0.3), { rx: -0.6 });
  for (const y of [-0.42, 0.42]) seat(0.45, y, 1.02, zf, { acc: vin });
  // סיפון הדיג: ארגזי דגים לאורך הירכתיים, ריפוד בדפנות, מגירות ציוד
  box(D, -3.58, -3.12, -1.02, 1.02, zf, 1.0, white, { s: 0.55 }); for (const y of [-0.67, 0, 0.67]) { cb(D, -3.35, y, 1.012, 0.38, 0.6, 0.035, 0.012, white); cylB(-3.2, y, 1.035, 0.03, 0.03, 0.01, 'y', chrome, 8); }
  for (const sd of [1, -1]) { cb(D, -1.9, sd * (at(-1.9)[0] - rimW - 0.035), 1.05, 2.3, 0.07, 0.18, 0.03, vin); cb(D, -0.62, sd * 0.55, 0.86, 0.38, 0.5, 0.52, 0.03, white); for (const z of [0.76, 0.96]) box(D, -0.825, -0.81, sd * 0.55 - 0.19, sd * 0.55 + 0.19, z - 0.07, z + 0.07, C('#c6cbce', 0.1, 0.5), { s: 0.9 }); }
  motors(T, 2, 1.19, 1.06);
  rails(1.0, 3.3, 0.42, 6, true, 0.1, true); bowGear(T, 3.52, [2.75, -3.2]);
  if (up.design === 1) racing((x, t) => { const u = clamp((x - 1.35) / 1.75, 0, 1), y = Math.abs(t) * (at(x)[0] - rimW * 0.9); return x < 3.1 && y < cw(u) - 0.1 ? topZ(x, at(x)[1]) + ch(u) + 0.05 * (1 - u) * (1 - (y / cw(u)) ** 2) + 0.008 : fz(x, t); }, (x) => at(x)[0] - rimW * 0.9, 1.72, 3.55, 0.09, 0.32, T.race(true), 9, Sh, 0.5);
  if (up.design === 2) pennant(3.42, topZ(3.42, at(3.42)[1]), 1, vin);
  gear(up, {
    k: 1, tank: [[-2.72, 0.82, zf], [-2.72, -0.82, zf]], bait: [-3.34, 0, 1.03], chair: [-2.1, 0, zf], table: [-1.15, 0.5, zf], gaff: [-2.6, -1.13, 1.12, 1.6],
    rods: [[-3.05, 1.2, 1.17, 0.12], [-3.05, -1.2, 1.17, -0.12]], rig: { x: -0.3, y: 0.96, z: zt + 0.08, len: 3.7 }, roofRods: { x: -1.84, z: zt + 0.02, ys: [-0.75, -0.45, 0.45, 0.75] },
    screen: [1.02, 0.2, 1.44, 0.46, 0.27, 0.6], ant: [-1.15, 0.55, zt + 0.13], whips: [[-0.95, -0.72, zt + 0.12, 2.1], [-0.95, 0.76, zt + 0.12, 1.8]], dome: [0.2, 0, zt + 0.15, 0.36],
  });
  return T.finish([2.98, topZ(3, at(3)[1]) + 0.14]);
}

// ---------- M-600: סירת מנוע פתוחה עם מושבים בחרטום ----------
function m600(info, lv, up) {
  const T = hull5(info, lv, up, {
    hull: { rake: 0.86, flare: 0.45 }, zf: 0.52, rimW: 0.2, xFore: 2.3, rub: ['#c9d0d5', 0.9, 0.25], inner: ['#efe9dc', 0, 0.55], flat: true, mastUp: 0.05,
    topZ: (x, sh) => 1.08 + sh * 0.8, lev: levels(up.design === 2, 0.5, 0.16),
  });
  const { C, D, Sh, zf, gel, white, dark, black, chrome, stripe, vin, floor, foredeck, rails, box, tube, cylB, wheel, hp, at, topZ, rimW, loft, cb, seat, bench, screen, gauges, gear, strake, racing, pennant, arch, steel } = T;
  const teak = C('#c3965e', 0, 0.6), teak2 = C('#a97c48', 0, 0.6), sofa = C('#f4f1e8', 0, 0.55);
  floor(-2.88, 2.32, teak, teak2, 11); const fz = foredeck(2.3, 0.05, gel);
  strake((x) => 0.24 + 0.16 * clamp(x / 3, 0, 1), 0.04, 0.05, white);
  // מושבי החרטום: שני ספסלים לאורך הדפנות, מתכנסים לחוד, עם משענת צד
  const bx = [1.02, 1.35, 1.68, 2.0, 2.28], zs = 0.9;
  loft(D, bx.map((x) => { const o = hp(x, zs, 1)[0] - rimW, u = (x - 1.02) / 1.26, a = Math.max(0.02, Math.min(o - 0.12, lerp(0.34, 0.04, u))), tp = topZ(x, at(x)[1]) - 0.03; return [[x, a, zf], [x, a, zs - 0.1], [x, a - 0.015, zs - 0.07], [x, a + 0.03, zs], [x, o - 0.13, zs], [x, o - 0.09, zs + 0.03], [x, o - 0.05, tp], [x, o + 0.03, tp]]; }), (i, k) => (k === 0 ? C('#e4e2da', 0, 0.5) : k === 5 ? vin : sofa), { inv: true, crease: [1, 2, 4, 5], s: (i, k) => (k === 0 ? 0.5 : 0.95) });
  for (const sd of [1, -1]) cb(D, 1.03, sd * 0.62, 1.08, 0.13, 0.52, 0.42, 0.045, sofa, { rx: 0.1 });
  // שתי קונסולות ומעבר ביניהן, שמשה עוטפת מפוצלת — הלוח האמצעי פתוח
  for (const y of [-0.64, 0.64]) {
    const s = (z, xf, xa, w) => [[xf, 0, z], [xf, w * 0.8, z], [xf - 0.08, w, z], [xa + 0.03, w, z], [xa, w - 0.03, z], [xa, 0, z]];
    loft(Sh, [s(zf, 0.97, 0.36, 0.31), s(1.16, 0.97, 0.3, 0.31), s(1.3, 0.92, 0.42, 0.29)], gel, { y, creaseS: [1], cap1: dark, s: (i) => (i ? 1 : 0.55) });
    box(D, 0.292, 0.3, y - 0.24, y + 0.24, 0.64, 1.06, y < 0 ? white : C('#b98750', 0, 0.45), { s: 0.8 });
  }
  gauges(0.36, [-0.8, -0.64, -0.48], 1.235, 0.048, 0.85); wheel(0.17, -0.55, 1.32, 0.185, 0.45); tube([0.36, -0.36, 1.26], [0.3, -0.36, 1.42], 0.013, chrome, 5); cylB(0.3, -0.36, 1.43, 0.028, 0.028, 0.05, 'y', black, 8);
  screen([[0.12, -1.06], [0.66, -0.99], [1.0, -0.4], [1.0, 0.4], [0.66, 0.99], [0.12, 1.06]], (x, y) => (Math.abs(y) > 0.9 ? topZ(x, at(x)[1]) + 0.02 : 1.24), 0.46, 0.32, 0.93, chrome, { gap: 2, hs: [0.55, 1, 1, 1, 1, 0.55] });
  tube([1.0, -0.4, 1.24], [1.0, -0.4, zf], 0.02, chrome, 5); tube([1.0, 0.4, 1.24], [1.0, 0.4, zf], 0.02, chrome, 5);
  for (const y of [-0.55, 0.55]) seat(-0.25, y, 0.94, zf, { main: sofa, acc: vin });
  bench(-1.86, -1.32, -0.96, 0.96, zf, 0.94, 3, sofa, vin); // ספסל אחורי
  box(D, -2.88, -1.95, -0.96, 0.96, zf, 0.7, white, { s: 0.5 }); for (const y of [-0.64, 0, 0.64]) cb(D, -2.4, y, 0.745, 0.84, 0.6, 0.1, 0.035, y ? sofa : vin); // משטח שיזוף
  for (const sd of [1, -1]) cb(D, -0.7, sd * (at(-0.7)[0] - rimW - 0.03), 0.93, 1.1, 0.06, 0.16, 0.025, sofa);
  motors(T, 1, 1.1, 1.05); steps(T, 0.36, 0.42, 1.0, 0.45, teak);
  tube([-3.44, 0.94, 0.36], [-3.44, 0.94, -0.2], 0.018, steel, 5); tube([-3.44, 0.7, 0.36], [-3.44, 0.7, -0.2], 0.018, steel, 5); for (const z of [-0.15, 0.08]) tube([-3.44, 0.7, z], [-3.44, 0.94, z], 0.018, steel, 5); // סולם
  T.pole(-2.75, -0.86, 1.08, 1.8); rails(1.1, 2.72, 0.22, 4, false, 0.1, true, 0.015); bowGear(T, 2.86, [2.45, -2.6]);
  for (const sd of [1, -1]) for (const x of [-1.7, 0.2]) { const p = hp(x, 0.6, sd); T.sw(D, [[x, p[0] + sd * 0.095, 0.36], [x, p[0] + sd * 0.095, 0.42], [x, p[0] + sd * 0.095, 0.74], [x, p[0] + sd * 0.095, 0.8]], [0.05, 0.09, 0.09, 0.05], white, { seg: 9, cap0: 'flat', cap1: 'flat' }); tube([x, sd * (at(x)[0] - 0.05), topZ(x, 0) + 0.01], [x, p[0] + sd * 0.095, 0.8], 0.011, dark, 4); } // מגני צד
  if (up.design === 1) racing(fz, (x) => at(x)[0] - rimW * 0.9, 2.31, 2.86, 0.05, 0.24, T.race(true), 4);
  if (up.design === 1) T.band(0.4, 2.5, (x) => topZ(x, at(x)[1]) * 0.8 + 0.02, (x) => topZ(x, at(x)[1]) * 0.8 + 0.09, stripe, 0.007);
  if (up.design === 2) { bimini(T, -1.25, 0.6, 0.98, 2.28, null, [[-0.6, 1.08, 1.1, 0.04], [-0.6, 1.08, 1.1, 0.5], [-0.6, 1.08, 1.1, 0.96]]); pennant(2.74, topZ(2.74, at(2.74)[1]), 0.9, vin); }
  if (up.elec === 2) arch(-1.0, 1.08, 1.1, 2.45, white, 0.4);
  gear(up, {
    k: 0.9, tank: [[-2.42, 0.66, 0.79], [-2.42, -0.66, 0.79]], bait: [-0.86, 0, zf], chair: [-2.18, 0, 0.79], table: [-0.95, 0, zf], gaff: [-2.4, -1.03, 1.14, 1.4],
    rods: [[-2.55, 0.99, 1.08, 0.12], [-2.55, -0.99, 1.08, -0.12]], rig: { x: -0.15, y: 1.06, z: 1.1, len: 3.0 },
    screen: [0.42, -0.62, 1.42, 0.36, 0.24, 0.3], ant: [0.66, 0.64, 1.3], whips: [[-0.4, -1.08, 1.1, 2.0], [-0.4, 1.08, 1.1, 1.8]], dome: [-1.4, 0, 2.47, 0.28],
  });
  return T.finish([2.55, fz(2.55) + 0.05]);
}

// ---------- M-650: סירה מהירה ----------
function m650(info, lv, up) {
  const wide = up.design === 2;
  const T = hull5(info, lv, up, {
    hull: { rake: 1.08, flare: 0.36 }, zf: 0.44, rimW: 0.19, xFore: 0.62, rub: ['#16191c', 0.2, 0.4], inner: ['#2c3136', 0, 0.6], flat: true, mastUp: 0.05,
    topZ: (x, sh) => 0.88 + sh * 0.7 - 0.05 * clamp((x - 1) / 2.2, 0, 1),
    // פס דינמי: דק בחרטום ומתרחב לירכתיים
    lev: ({ keel, bootZ, boot, stripe, paint, gel }) => { const k = (x) => clamp((3.0 - x) / 6, 0, 1); return [[(x) => keel(x) * 0.98, boot], [(x) => keel(x) * 0.42, boot], [() => bootZ - 0.02, gel], [() => bootZ + 0.02, paint], [(x, z) => z * 0.56 - (wide ? 0.2 : 0.17) * k(x) + 0.02, stripe], [(x, z) => z * 0.6 + (wide ? 0.13 : 0.02) * k(x), paint], [(x, z) => z * 0.6 + (wide ? 0.15 : 0.04) * k(x) + 0.03, paint], [(x, z) => z, null]]; },
  });
  const { C, D, Sh, zf, white, dark, black, chrome, paint, stripe, vin, floor, foredeck, box, tube, wheel, at, topZ, rimW, f4, loft, cb, seat, bench, screen, gauges, gear, strake, racing, pennant, band, sw, steel, rubber } = T;
  const eva = C('#3a4046', 0, 0.8), eva2 = C('#2f353a', 0, 0.8), leather = C('#23282d', 0, 0.5), lite = C('#e9ebec', 0, 0.45);
  floor(-3.12, 0.62, eva, eva2, 9); const fz = foredeck(0.62, 0.17, paint);
  strake((x) => 0.18 + 0.12 * clamp(x / 3.2, 0, 1), 0.05, 0.05, dark, -3.25, 2.4);
  // סיפון ארוך: פתח כהה שקוע, שני כונסי אוויר, קו מרכזי
  cb(D, 1.75, 0, fz(1.75) + 0.01, 0.5, 0.46, 0.055, 0.016, dark, { rx: 0.05 });
  for (const sd of [1, -1]) loft(Sh, [[1.02, 0.02, 0.02], [1.1, 0.09, 0.06], [1.35, 0.075, 0.035], [1.55, 0.03, 0.004]].map(([x, w, h]) => [[x, 0, fz(x, 0.5) + h], [x, w * 0.8, fz(x, 0.5) + h * 0.8], [x, w, fz(x, 0.55) - 0.03]]), paint, { y: sd * 0.52, cap0: black });
  band(-2.55, -1.55, (x) => 0.66 + (x + 2.05) * 0.03, (x) => 0.73 + (x + 2.05) * 0.03, black, 0.008); band(-2.4, -1.4, (x) => 0.55 + (x + 2.05) * 0.03, (x) => 0.6 + (x + 2.05) * 0.03, black, 0.008); // חריצי צד
  // לוח המחוונים: גבשושית כפולה מאחורי השמשה
  loft(D, [[0.16, 0.72, 1.1], [0.34, 0.86, 1.2], [0.62, 0.88, 1.17], [0.95, 0.7, 1.08]].map(([x, w, z]) => [[x, w + 0.06, 0.86], [x, w, z - 0.05], [x, w - 0.1, z], [x, 0.26, z], [x, 0.12, z - 0.06], [x, 0, z - 0.06]]), dark, { s: 0.95 });
  f4(D, [B3(0.17, -0.8, zf), B3(0.17, 0.8, zf), B3(0.16, 0.74, 1.09), B3(0.16, -0.74, 1.09)], [0, 0, 1], C('#31373c', 0, 0.6), { s: [0.45, 0.45, 0.9, 0.9] });
  wheel(0.07, -0.44, 1.24, 0.185, 0.45); gauges(0.17, [-0.62, -0.44, -0.26], 1.07, 0.05, 0.5); tube([0.14, -0.06, 0.9], [0.0, -0.06, 1.05], 0.014, chrome, 5); cb(D, 0, -0.06, 1.06, 0.05, 0.05, 0.06, 0.015, black);
  screen([[-0.2, -0.98], [0.42, -0.91], [0.92, -0.5], [1.05, 0], [0.92, 0.5], [0.42, 0.91], [-0.2, 0.98]], (x, y) => (Math.abs(y) > 0.86 ? topZ(x, at(x)[1]) + 0.02 : fz(Math.max(0.64, x), y / (at(x)[0] - rimW * 0.9)) - 0.01), 0.36, 0.5, 0.9, black, { hs: [0.25, 0.9, 1, 1, 1, 0.9, 0.25], r: 0.014 });
  for (const y of [-0.44, 0.44]) { seat(-0.35, y, 0.86, zf, { main: leather, acc: vin, h: 0.62, w: 0.5, post: false }); cb(D, -0.37, y, 0.57, 0.4, 0.4, 0.26, 0.03, black); }
  bench(-1.92, -1.42, -0.84, 0.84, zf, 0.84, 3, leather, vin, 'aft', 0.36);
  box(D, -3.12, -2.02, -0.86, 0.86, zf, 0.76, dark, { s: 0.5 }); for (const sd of [1, -1]) cb(D, -2.56, sd * 0.45, 0.8, 1.02, 0.78, 0.1, 0.04, leather); cb(D, -2.56, 0, 0.83, 1.02, 0.1, 0.09, 0.02, vin); // מכסה הירכתיים
  // קשת סקי אלכסונית: להבים רחבים שנוטים אחורה, קורה מקומרת, תמוכות ופנסים
  const zA = 2.12, blade = [[-0.72, 1.0, 0.86, 0.17, 0.035], [-1.1, 0.985, 1.25, 0.13, 0.034], [-1.62, 0.9, 1.85, 0.105, 0.034], [-1.86, 0.72, 2.07, 0.1, 0.04], [-1.93, 0.36, zA + 0.01, 0.1, 0.035], [-1.95, 0, zA + 0.03, 0.1, 0.035]];
  for (const sd of [1, -1]) { sw(D, blade.map(([x, y, z]) => [x, sd * y, z]), blade.map((q) => [q[3], q[4], 2.6]), lite, { seg: 10, ref: [0, 0, 1] }); tube([-1.95, sd * 0.98, 0.87], [-1.62, sd * 0.9, 1.82], 0.026, lite, 7); cb(D, -1.86, sd * 0.5, zA - 0.07, 0.12, 0.13, 0.09, 0.03, black); cb(D, -1.925, sd * 0.5, zA - 0.07, 0.015, 0.1, 0.065, 0.005, C('#eef3f6', 0.3, 0.15)); }
  T.cylB(-1.95, 0, zA + 0.12, 0.03, 0.045, 0.14, 'y', steel, 8); T.cylB(-1.95, 0, zA + 0.2, 0.05, 0.05, 0.03, 'y', steel, 8); // וו הגרירה
  motors(T, 1, 0.9, 1.2); steps(T, 0.3, 0.42, 0.95, 0.42, eva); bowGear(T, 3.02, [2.3, -2.9]);
  if (up.design === 1) racing(fz, (x) => at(x)[0] - rimW * 0.9, 1.06, 3.05, 0.07, 0.3, stripe, 9, Sh, 0.42);
  if (wide) { bimini(T, -1.75, 0.1, 0.84, 1.98, null, [[-0.75, 1.0, 0.88, 0.97]]); pennant(2.85, topZ(2.85, at(2.85)[1]) + 0.02, 0.85, vin); }
  gear(up, {
    k: 0.88, tank: [[-2.62, 0.56, 0.86], [-2.62, -0.56, 0.86]], bait: [-1.05, 0, zf], chair: [-2.36, 0, 0.86], table: [-1.05, 0, zf], gaff: [-2.6, -0.93, 0.95, 1.4],
    rods: [[-2.8, 0.9, 0.9, 0.12], [-2.8, -0.9, 0.9, -0.12]], rig: { x: -0.6, y: 1.0, z: 0.9, len: 3.0 },
    screen: [0.24, 0.0, 1.24, 0.34, 0.22, 0.35], ant: [-1.92, 0.36, zA + 0.05], whips: [[-1.9, -0.66, zA, 1.5], [-1.9, 0.66, zA, 1.3]], dome: [-1.93, 0, zA + 0.24, 0.27],
  });
  return T.finish([2.45, fz(2.45) + 0.04]);
}

// ---------- M-800: סירת מנוע עם תא בחרטום ----------
function m800(info, lv, up) {
  const T = hull5(info, lv, up, {
    hull: { rake: 1.14, flare: 0.48 }, zf: 0.62, rimW: 0.21, xFore: 0.95, rub: ['#c9d0d5', 0.9, 0.25], inner: ['#efe9dc', 0, 0.55], flat: true, mastUp: 0.05,
    topZ: (x, sh) => 1.2 + sh, lev: levels(up.design === 2, 0.64, 0.12),
  });
  const { C, D, Sh, Gl, zf, gel, white, dark, black, chrome, stripe, vin, floor, foredeck, rails, box, tube, cylB, wheel, at, topZ, rimW, f4, loft, slab, rect, cb, seat, bench, screen, gauges, gear, strake, racing, pennant, sw, steel } = T;
  const teak = C('#c3965e', 0, 0.6), teak2 = C('#a97c48', 0, 0.6), sofa = C('#f4f1e8', 0, 0.55), canvas = C('#2c3440', 0, 0.85);
  floor(-3.88, 0.95, teak, teak2, 11); const fz = foredeck(0.95, 0.07, gel);
  strake((x) => 0.26 + 0.2 * clamp(x / 4, 0, 1), 0.05, 0.055, white); strake((x) => 0.5 + 0.2 * clamp(x / 4, 0, 1), 0.03, 0.04, white, -4, 2.8);
  // התא: גג מוגבה על סיפון החרטום, חלונות צד מוארכים, פתח זכוכית, כריות שיזוף
  const cx = (u) => 0.95 + u * 2.35, cw = (u) => lerp(1.0, 0.36, u ** 1.7), ch = (u) => 0.4 * (1 - u ** 2.2) + 0.02, base = (x) => topZ(x, at(x)[1]);
  loft(Sh, [0, 0.15, 0.32, 0.5, 0.68, 0.84, 1].map((u) => { const x = cx(u), z = base(x), w = cw(u), h = ch(u); return [[x, w, z - 0.01], [x, w - 0.05, z + h * 0.7], [x, w - 0.17, z + h], [x, 0, z + h + 0.06 * (1 - u)]]; }), gel, { cap0: gel, cap1: gel, s: (i, k) => (k ? 1 : 0.75) });
  const top = (x, y = 0) => { const u = clamp((x - 0.95) / 2.35, 0, 1); return base(x) + ch(u) + 0.06 * (1 - u) * (1 - (y / cw(u)) ** 2); };
  for (const sd of [1, -1]) for (const [a, c, sl] of [[0.05, 0.3, 0.02], [0.34, 0.6, 0.06]]) { const q = (u, k) => { const x = cx(u); return B3(x, sd * (cw(u) - 0.05 * (k / 0.7) + 0.012), base(x) + ch(u) * k); }, m = (a + c) / 2; f4(Gl, [q(a, 0.22), q(m, 0.22), q(m, 0.64), q(a + 0.01, 0.64)], [sd, 0, 0], { t: 2 }); f4(Gl, [q(m, 0.22), q(c, 0.26), q(c - sl, 0.64), q(m, 0.64)], [sd, 0, 0], { t: 2 }); }
  cb(D, 1.95, 0, top(1.95) + 0.012, 0.5, 0.52, 0.045, 0.016, white, { rx: 0.05 }); cb(D, 1.95, 0, top(1.95) + 0.034, 0.4, 0.42, 0.02, 0.008, dark, { rx: 0.05 });
  // קיר התא: דלת הזזה כהה, לוח הגה משמאל
  cb(D, 0.945, 0.12, 1.08, 0.03, 0.5, 0.84, 0.012, C('#4a3524', 0, 0.45)); cylB(0.92, -0.07, 1.1, 0.02, 0.02, 0.03, 'z', chrome, 6);
  { const s = (z, xa, w) => [[0.95, 0, z], [0.95, w, z], [xa, w, z], [xa, 0, z]]; loft(D, [s(zf, 0.66, 0.42), s(1.32, 0.6, 0.42), s(1.52, 0.72, 0.4)], (i) => (i ? dark : C('#e2dfd4', 0, 0.55)), { y: -0.6, crease: [1, 2], creaseS: [1], cap1: dark, s: (i) => (i ? 1 : 0.5) }); loft(D, [s(zf, 0.72, 0.36), s(1.5, 0.72, 0.36)], C('#e2dfd4', 0, 0.55), { y: 0.72, crease: [1, 2], cap1: C('#b98750', 0, 0.45), s: (i) => (i ? 1 : 0.5) }); }
  wheel(0.47, -0.55, 1.42, 0.185, 0.45); gauges(0.665, [-0.78, -0.62, -0.46, -0.3], 1.43, 0.05, 0.55); tube([0.66, -0.24, 1.4], [0.55, -0.24, 1.55], 0.014, chrome, 5); cylB(0.55, -0.24, 1.56, 0.03, 0.03, 0.05, 'y', black, 8);
  screen([[-0.1, -1.19], [0.62, -1.12], [1.16, -0.72], [1.34, 0], [1.16, 0.72], [0.62, 1.12], [-0.1, 1.19]], (x, y) => (Math.abs(y) > 1.0 ? base(x) + 0.02 : top(Math.max(0.97, x), y) - 0.01), 0.6, 0.55, 0.9, chrome, { hs: [0.75, 1.3, 1, 1, 1, 1.3, 0.75], r: 0.018 });
  for (const y of [-0.55, 0.55]) seat(0.05, y, 1.04, zf, { main: sofa, acc: vin, w: 0.56, h: 0.58 });
  // הסלון הפתוח: מטבחון, ספסל צד, ספסל אחורי ושולחן
  cb(D, -0.62, -0.72, 0.99, 0.5, 0.62, 0.74, 0.03, white); cb(D, -0.62, -0.72, 1.375, 0.52, 0.64, 0.035, 0.012, C('#3a3f45', 0.1, 0.3)); cylB(-0.62, -0.62, 1.39, 0.11, 0.11, 0.02, 'y', steel, 10);
  bench(-3.12, -2.58, -1.02, 1.02, zf, 1.04, 3, sofa, null); { const n = 3, x0 = -2.55, x1 = -0.5, w = (x1 - x0) / n; box(D, x0, x1, 0.62, 1.1, zf, 0.93, white, { s: 0.55 }); for (let k = 0; k < n; k++) { const x = x0 + w * (k + 0.5); cb(D, x, 0.86, 0.985, w - 0.015, 0.5, 0.12, 0.04, sofa); cb(D, x, 1.09, 1.18, w - 0.015, 0.1, 0.34, 0.035, k === 1 ? vin : sofa); } }
  if (up.fishing < 3) { cylB(-1.65, 0.05, 0.94, 0.045, 0.045, 0.64, 'y', chrome, 8); cb(D, -1.65, 0.05, 1.28, 0.8, 0.62, 0.045, 0.02, teak); }
  // קשת וגגון בד קבוע
  const zA = 2.6, arc = [[-0.75, 1.2, 1.2, 0.2, 0.045], [-1.12, 1.17, 1.8, 0.15, 0.042], [-1.5, 1.06, 2.4, 0.12, 0.042], [-1.62, 0.86, zA - 0.02, 0.12, 0.045], [-1.66, 0.4, zA + 0.02, 0.12, 0.04], [-1.67, 0, zA + 0.03, 0.12, 0.04]];
  for (const sd of [1, -1]) { sw(D, arc.map(([x, y, z]) => [x, sd * y, z]), arc.map((q) => [q[3], q[4], 2.6]), white, { seg: 10, ref: [0, 0, 1] }); tube([0.36, sd * 1.12, 1.98], [0.3, sd * 1.0, 2.5], 0.018, chrome, 5); tube([-0.4, sd * 1.2, 1.24], [-0.55, sd * 1.02, 2.52], 0.018, chrome, 5); tube([0.55, sd * 0.96, 2.48], [-1.45, sd * 1.0, 2.52], 0.018, chrome, 5); }
  slab(rect(-1.6, 0.66, 1.02, 0.96, 0.2), 2.5, 0.04, 0.1, up.design === 2 ? stripe : canvas, up.design === 2 ? stripe : canvas);
  motors(T, 1, 1.22, 1.25); steps(T, 0.42, 0.46, 1.12, 0.55, teak);
  rails(1.0, 3.62, 0.4, 7, true, 0.1, true); bowGear(T, 3.85, [3.0, -3.5]);
  if (up.design === 1) racing((x, t) => { const hw = at(x)[0] - rimW * 0.9; return x < 3.28 ? top(x, t * hw) + 0.01 : fz(x, t); }, (x) => at(x)[0] - rimW * 0.9, 1.4, 3.72, 0.3, 0.52, T.race(true), 10, Sh, 0.2);
  if (up.design === 2) pennant(3.7, topZ(3.7, at(3.7)[1]), 1, vin);
  gear(up, {
    k: 1, tank: [[-3.5, 0.74, zf], [-3.5, -0.74, zf]], bait: [-1.1, -0.7, zf], chair: [-1.9, -0.1, zf], table: [-1.05, 0.1, zf], gaff: [-2.4, -1.09, 1.14, 1.6],
    rods: [[-3.45, 1.1, 1.2, 0.12], [-3.45, -1.1, 1.2, -0.12]], rig: { x: -0.6, y: 1.05, z: 2.5, len: 3.6 }, roofRods: { x: -1.74, z: zA + 0.02, ys: [-0.74, -0.56, 0.56, 0.74] },
    screen: [0.72, -0.62, 1.64, 0.46, 0.28, 0.3], ant: [-1.66, 0.62, zA + 0.06], whips: [[-1.62, -0.8, zA, 2.0], [-1.62, 0.8, zA, 1.7]], dome: [-1.66, 0, zA + 0.06, 0.33],
  });
  return T.finish([3.4, fz(3.4) + 0.06]);
}

const BUILD6 = { boat_r380: buildDinghy, boat_s720: buildSail }; // מכונה 86
const BUILD = { boat_f600: f600, boat_f740: f740, boat_j110: jet110, boat_j180: jet180, boat_m600: m600, boat_m650: m650, boat_m800: m800, boat_y46: yacht46, boat_y60: yacht60 };
export const hasShape5 = (id) => !!(BUILD[id] || BUILD6[id]);
export function buildBoat5(info, custom = null) {
  if (BUILD6[info.id]) return BUILD6[info.id](info, custom);
  const lv = custom && (custom.stripe || custom.gel) ? { ...info.b.lv, stripe: custom.stripe || info.b.lv.stripe, gel: custom.gel } : info.b.lv;
  return BUILD[info.id](info, lv, upOf(info.id, custom));
}
