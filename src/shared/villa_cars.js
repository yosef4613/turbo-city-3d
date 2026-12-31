// הרכבים של הבתים באי הדקל (מכונה 97, r6-luxury): איפה עומד כל רכב על השביל שלו, ואיזה דגם — לפי הדרגה והמחיר של הבית (villa_value.js).
// בלי three ובלי DOM. מי משתמש: palm.js (addPalm → world.spawns.parked, ומשם city/street/parked.js — תפאורה שהופכת לרכב אמיתי),
// city/island/villas.js (ציור השביל והרווח בגדר) והבדיקה tests/city/island_cars.mjs.
//
// הכול במסגרת המגרש [u, v]: u לאורך הכביש, v מהכביש אל הים, 0 — מרכז המגרש. בית רגיל: שביל ישר לכביש ליד הבית, והרכב עם
// החזית לכביש — יוצאים בנסיעה קדימה. ארמון: רחבה משני צדי סוף הסמטה, והרכבים באלכסון אל הכביש.
import { PALM, PALM_R, PALM_DISCS, palmPlan, palmSL } from './palm.js';
import { villaValues } from './villa_value.js';

/** הדגמים לפי דרגת הבית, מהזול ליקר; [אורך, רוחב] — כמו ב-vehicles/specs.js (הבדיקה משווה) */
export const CAR_SIZE = {
  ev: [4.72, 1.85], roadster: [4.5, 1.9], evsuv: [4.64, 1.89], coupesuv: [4.75, 1.92], exec: [5, 1.9],
  sportsedan: [4.96, 1.97], sport: [4.27, 1.79], luxsuv: [4.93, 1.98],
  luxury: [5.36, 1.95], gt: [4.8, 1.96], cabrio: [4.85, 1.9],
  wedge: [4.78, 2], midengine: [4.54, 1.93], comet: [4.42, 1.84],
  rearsport: [4.52, 1.88], evsport: [4.96, 1.97], sportsuv: [5.11, 2.02], grandcoupe: [5.27, 1.96], grandsuv: [5.34, 2.03], flagship: [5.76, 2.02],
  superv8: [4.61, 1.98], superspider: [4.57, 1.96], superv12: [4.95, 2.08], hyperev: [4.75, 2.03],
  cyber: [5.68, 2.03], vision: [4.95, 1.99], celest: [5.52, 2.04], // r9-cars-c
};
export const TIER_CARS = [null,
  ['ev', 'roadster', 'evsuv', 'coupesuv', 'exec'],
  ['sportsedan', 'sport', 'luxsuv'],
  ['luxury', 'rearsport', 'gt', 'cabrio'],
  ['wedge', 'evsport', 'sportsuv', 'grandcoupe', 'cyber', 'midengine', 'vision'],
  ['superv8', 'superspider', 'comet', 'superv12', 'hyperev'],
];
/** הרכב השני והשלישי בארמון */
export const PALACE_2 = ['flagship', 'grandsuv', 'grandcoupe'], PALACE_3 = ['celest', 'sportsuv', 'superspider', 'rearsport', 'superv8'];

/** הרכבים שלפני מלון הדקל: [מזרחה/מערבה מהכניסה (מ'), דגם] */
export const HOTEL_CARS = [[17.2, 'flagship'], [23.4, 'superv8'], [-17.2, 'grandcoupe'], [-23.4, 'superspider']];

/** מידות השביל: מהמדרכה (v0) עד סוף הרחבה; PAD_Y — מעל הרמה */
export const DRIVE = { v0: -6.32, half: 1.35, y: 0.06, lift: 0.07 }; // lift — פני הרצועות שמתחת לגלגלים
const ROAD_V = -11.2, NOSE = -6.05;            // קו האמצע של הסמטה, והחזית של רכב חונה — במסגרת המגרש
const TREE_R = 0.32, LAMP_R = 0.2, CAP = [0, -14.5, 5]; // סוף הסמטה מול הארמון: עיגול המדרכה (מרכז u, v, רדיוס)

const rnd = (n) => { let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
// מלבן מסובב במקומי [s, l]: c מרכז, f כיוון האורך (יחידה), hl, hw
export const box = (c, f, hl, hw) => ({ c, f, hl, hw });
export function boxesHit(A, B, gap = 0) {
  const dx = B.c[0] - A.c[0], dy = B.c[1] - A.c[1];
  for (const f of [A.f, B.f]) for (const [x, y] of [f, [-f[1], f[0]]]) {
    const r = (R) => R.hl * Math.abs(R.f[0] * x + R.f[1] * y) + R.hw * Math.abs(-R.f[1] * x + R.f[0] * y);
    if (Math.abs(dx * x + dy * y) > r(A) + r(B) + gap) return false;
  }
  return true;
}
/** המרחק מנקודה למלבן */
export const boxDist = (A, p) => { const x = p[0] - A.c[0], y = p[1] - A.c[1]; return Math.hypot(Math.max(0, Math.abs(x * A.f[0] + y * A.f[1]) - A.hl), Math.max(0, Math.abs(-x * A.f[1] + y * A.f[0]) - A.hw)); };
/** מסגרת המגרש → מקומי [s, l] */
export const lotSL = (v, u, w) => [v.s - v.dir[1] * u + v.dir[0] * w, v.l + v.dir[0] * u + v.dir[1] * w];
const lotDir = (v, u, w) => [-v.dir[1] * u + v.dir[0] * w, v.dir[0] * u + v.dir[1] * w];
/** גוף הבית עם השפה שבולטת ממנו (מרפסת, כרכוב, מראות) */
export const houseBox = (v) => box([v.s, v.l], v.dir, v.d / 2 + 0.1, v.w / 2 + 0.12);
/** מה שמסביב: עצים, פנסים וגופי הבתים — לבדיקת החפיפה */
export const blockers = (plan) => ({ pts: plan.trees.map((p) => [p, TREE_R]).concat(plan.lamps.map((p) => [p, LAMP_R])), houses: plan.lots.map(houseBox) });

let CARS = null;
/** [{ lot, k (0 — הראשי), type, tier, s, l, f: [כיוון החזית במקומי], u, v, len, side }] — רכב אחד לכל בית, 2–3 לכל ארמון */
export function villaCars() {
  if (CARS) return CARS;
  const plan = palmPlan(), val = villaValues(), B = blockers(plan), out = [], boxes = [];
  // רק מה שקרוב: תאים של 16 מ' (בלי זה — מעבר על כל 700 העצים והפנסים לכל ניסיון)
  const cells = new Map(), kOf = (x, y) => Math.floor(x / 16) * 4096 + Math.floor(y / 16);
  for (const q of B.pts) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = kOf(q[0][0] + i * 16, q[0][1] + j * 16), l = cells.get(k); if (l) l.push(q); else cells.set(k, [q]); }
  const free = (b, gap, own, h0) => !(cells.get(kOf(b.c[0], b.c[1])) || []).some(([p, r]) => Math.abs(p[0] - b.c[0]) < 14 && Math.abs(p[1] - b.c[1]) < 14 && boxDist(b, p) < r + gap)
    && !B.houses.some((h, i) => (h.c[0] - b.c[0]) ** 2 + (h.c[1] - b.c[1]) ** 2 < 676 && boxesHit(b, h, i === own ? h0 : 0.3)) && !boxes.some((o) => (o.c[0] - b.c[0]) ** 2 + (o.c[1] - b.c[1]) ** 2 < 256 && boxesHit(b, o, 0.5));
  const put = (v, k, type, u, w, du, dw, side, gap = 0.25, h0 = 0.12) => {
    const n = Math.hypot(du, dw), f = lotDir(v, du / n, dw / n), [L, W] = CAR_SIZE[type], c = lotSL(v, u, w), b = box(c, f, L / 2, W / 2);
    // הדרך החוצה: מהחזית קדימה עד קו האמצע של הסמטה
    const go = dw < 0 ? Math.max(1, ((w - (v.tip ? -17 : ROAD_V)) / -dw) * n - L / 2) : 1, mid = L / 2 + go / 2, path = box([c[0] + f[0] * mid, c[1] + f[1] * mid], f, go / 2, W / 2 + 0.1);
    if (!free(b, gap, v.id, h0) || !free(path, 0.1, v.id, 0)) return null;
    if (v.tip && boxDist({ c: [u, w], f: [du / n, dw / n], hl: L / 2, hw: W / 2 }, CAP) < CAP[2]) return null;
    return { car: { lot: v.id, k, type, tier: val[v.id].tier, s: c[0], l: c[1], f, u, v: w, len: L, side }, b };
  };
  const add = (r) => { out.push(r.car); boxes.push(r.b); };
  // הדגם: ככל שהבית יקר יותר בתוך הדרגה — הדגם יקר יותר; שכנים קרובים לא באותו דגם, אם יש ברירה
  const rank = new Map();
  for (let t = 1; t <= 5; t++) { const L = val.filter((q) => q.tier === t).sort((a, b) => a.price - b.price || a.id - b.id); L.forEach((q, i) => rank.set(q.id, (i + 0.5) / L.length)); }
  const pick = (list, q, c, r) => {
    const by = out.filter((o) => Math.hypot(o.s - c[0], o.l - c[1]) < 30).map((o) => o.type), i0 = Math.min(list.length - 1, Math.floor(q * list.length)), sg = r < 0.5 ? 1 : -1;
    for (const i of [i0, i0 + sg, i0 - sg]) if (list[i] && !by.includes(list[i])) return list[i];
    return list[i0];
  };
  // קודם הארמונות: אין להם מקום אחר
  for (const v of plan.lots) {
    if (!v.tip) continue;
    const want = 2 + (val[v.id].modern ? 1 : rnd(v.id * 23 + 1) < 0.5 ? 1 : 0), first = rnd(v.id * 29 + 3) < 0.5 ? 1 : -1;
    const lists = [TIER_CARS[5], PALACE_2, PALACE_3];
    for (let k = 0; k < want; k++) {
      const type = pick(lists[k], k ? rnd(v.id * 37 + k) : rank.get(v.id), [v.s, v.l], rnd(v.id * 41 + k));
      let got = null;
      for (const sd of k === 1 ? [-first, first] : [first, -first]) for (const [u, w, a] of [[8.8, -11.2, 1], [8.6, -10.6, 0.8], [9.4, -11.8, 1], [10.9, -13, 1], [11.4, -12.6, 0.8], [11.6, -13.6, 1.2], [12.2, -12.4, 0.6], [6.9, -9.1, 1.2]]) {
        if (!got) got = put(v, k, type, u * sd, w, -sd * a, -0.8, sd);
      }
      if (got) add(got);
    }
  }
  // בתים שרק בצד אחד שלהם אפשר (פנס או דקל בצד השני) — לפני האחרים, שלא יתפסו להם אותו
  const spot = (v, type, sd, tight, tilt = 0) => {
    for (const u of tight ? [7.5, 7.4, 7.3, 7.9] : [7.75, 7.6, 7.9, 7.5]) for (const back of [0, 0.8, 1.6]) { const r = put(v, 0, type, u * sd, NOSE + CAR_SIZE[type][0] / 2 + back, tilt * sd, -1, sd, tight ? 0.12 : 0.25, tight ? 0 : 0.12); if (r) return r; }
    return null;
  };
  const rest = plan.lots.filter((v) => !v.tip).map((v) => ({ v, n: [1, -1].filter((sd) => spot(v, 'luxsuv', sd)).length })).sort((a, b) => a.n - b.n || a.v.id - b.v.id);
  for (const { v } of rest) {
    const list = TIER_CARS[val[v.id].tier], best = pick(list, rank.get(v.id), [v.s, v.l], rnd(v.id * 41)), first = rnd(v.id * 29 + 3) < 0.5 ? 1 : -1;
    let got = null;
    // אם הדגם שנבחר ארוך מדי למקום — דגם אחר מאותה דרגה
    for (const type of [best, ...list.filter((t) => t !== best)]) {
      got = spot(v, type, first) || spot(v, type, -first) || spot(v, type, first, true) || spot(v, type, -first, true)
        || [0.12, -0.12, 0.2, -0.2, 0.3, -0.3].reduce((r, t) => r || spot(v, type, first, true, t) || spot(v, type, -first, true, t), null);
      if (got) break;
    }
    if (got) add(got);
  }
  CARS = out.sort((a, b) => a.lot - b.lot || a.k - b.k);
  return CARS;
}

let CELLS = null;
/** כמה השביל, רחבת הארמון או חניית המלון גבוהים מהקרקע בנקודה (עולם) — city.standLift: הגלגלים והנעליים עליהם ולא בתוכם. מחוץ לאי — 0 מיד */
export function driveLift(x, z) {
  const dx = x - PALM.C[0], dz = z - PALM.C[1];
  if (dx * dx + dz * dz > PALM_R * PALM_R) return 0;
  const [s, l] = palmSL(x, z), plan = palmPlan();
  const a = s - PALM_DISCS[2].s, b = Math.abs(l);
  if (a > -4.6 && a < 0 && b > 13 && b < 27) return DRIVE.lift;
  if (!CELLS) {
    CELLS = new Map();
    for (const c of villaCars()) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = Math.floor(c.s / 12 + i) * 4096 + Math.floor(c.l / 12 + j), q = CELLS.get(k); if (q) q.push(c); else CELLS.set(k, [c]); }
  }
  for (const c of CELLS.get(Math.floor(s / 12) * 4096 + Math.floor(l / 12)) || []) {
    const v = plan.lots[c.lot], p = s - v.s, q = l - v.l, u = -v.dir[1] * p + v.dir[0] * q, w = v.dir[0] * p + v.dir[1] * q;
    if (v.tip ? Math.abs(u) > 3.2 && Math.abs(u) < 14.2 && w < -7.2 && w > -16.2 : Math.abs(u - c.u) < DRIVE.half && w > DRIVE.v0 && w < c.v + c.len / 2 + 0.5) return DRIVE.lift;
  }
  return 0;
}
