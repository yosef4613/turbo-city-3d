// הצפון (מכונה 121, r8-north) — ההגדרה המשותפת: השטח, הדרכים, האגם, הכפר, המצפה ומסלול הראלי. בלי three ובלי DOM:
// אותו קוד רץ בשטח (terrain.js — גם ב-Worker), בעולם, במפה, בעיר ובבדיקות.
//
// המקום: מצפון לקצה המפה הישן (z = 0), x ‏1000–3000, z ‏‎-1000 עד 0. הדרך ממשיכה את "דרך החורש", אחרי החווה:
// שדות → יער → האגם → הכפר → הרכס. הנתונים של העולם (data/world/*.json) לא משתנים: addNorth(world) מוסיף בזמן הטעינה.
//
// הגובה: השטח הטבעי של העולם, ועליו רכס, גבעות נמוכות, שקע האגם, ורצועה מיושרת לאורך כל דרך (northLift).
// הצירים: X מזרחה, Z דרומה.

import { WAY, VILLAGE as V8, WATER as W8, edge8, inWater8, ring8, BRIDGE as B8 } from './north8.js'; // כפר הנשר (פרק 8, r8-ch8)

export const NORTH = { x0: 1000, x1: 3000, z0: -1000, z1: 0, id: 'rural', name: 'הצפון' };
// התחום שבו השטח משתנה: רחב מהאזור עצמו, כדי שהרכס ימשיך אל האופק ולא ייחתך בקו ישר
const BX0 = 900, BX1 = 3400, BZ0 = -1500, BZ1 = -2;
export const inNorth = (x, z, pad = 0) => z < NORTH.z1 + pad && z > NORTH.z0 - pad && x > NORTH.x0 - pad && x < NORTH.x1 + pad;
export const inNorthLand = (x, z) => z < BZ1 && z > BZ0 && x > BX0 && x < BX1;

const sm = (a, b, v) => { let t = (v - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const r1 = (v) => Math.round(v * 10) / 10;

// ---------- האגם ----------
// צורה: אליפסה עם מפרצים. lakeEdge — מרחק (בערך, מ') מקו המים: שלילי במים
export const LAKE = { x: 1640, z: -440, rx: 158, rz: 104, y: 5.2, bed: 5.5 };
const L = LAKE;
export function lakeEdge(x, z) {
  const dx = (x - L.x) / L.rx, dz = (z - L.z) / L.rz, r = Math.sqrt(dx * dx + dz * dz);
  if (r > 3) return 300;
  const a = Math.atan2(dz, dx), k = 1 + 0.085 * Math.sin(a * 3 + 0.7) + 0.05 * Math.sin(a * 5 + 2.1) + 0.03 * Math.sin(a * 8 + 4);
  return (r / k - 1) * (r > 0.02 ? Math.sqrt((dx * dx * L.rx * L.rx + dz * dz * L.rz * L.rz) / (r * r)) : L.rz) * k;
}
/** מים בצפון: האגם הגדול, או האגם הצר שלפני כפר הנשר */
export const inNorthWater = (x, z) => inLake(x, z) || inWater8(x, z);
export const northLevel = (x, z) => (Math.abs(x - W8.x) < 160 && Math.abs(z - W8.z) < 46 ? W8.y : L.y);
export const northWaterEdge = (x, z) => Math.min(lakeEdge(x, z), edge8(x, z));
export const inLake = (x, z) => x > L.x - 200 && x < L.x + 200 && z > L.z - 140 && z < L.z + 140 && lakeEdge(x, z) < 0;
/** קו המים כמצולע (n נקודות), off — מטרים החוצה */
export function lakeRing(n = 72, off = 0) {
  const o = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    let lo = 40, hi = 320;
    for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (lakeEdge(L.x + c * m, L.z + s * m) < off) lo = m; else hi = m; }
    o.push([L.x + c * lo, L.z + s * lo]);
  }
  return o;
}

// ---------- הדרכים ----------
// נקודות ציר (Catmull-Rom). R1 מתחיל בקצה המזרחי של "דרך החורש" (צומת 342 בעולם)
export const NORTH_HUB = [2100, 80];
const CTRL = {
  fields: [[2100, 80], [2137, 77], [2168, 62], [2190, 35], [2201, 0], [2204, -45], [2197, -95], [2178, -145], [2148, -190], [2112, -230], [2075, -266], [2036, -298]],
  forest: [[2036, -298], [1998, -322], [1955, -338], [1912, -352], [1880, -376], [1862, -410], [1856, -450], [1858, -495], [1852, -540]],
  village: [[1852, -540], [1840, -580], [1818, -616], [1792, -650], [1766, -684], [1745, -716]],
  west: [[1745, -716], [1702, -722], [1656, -729], [1610, -728], [1566, -714]],
  climb: [[1745, -716], [1786, -722], [1826, -736], [1862, -762], [1884, -802], [1900, -846], [1930, -878], [1974, -888], [2014, -872], [2040, -838], [2048, -798], [2050, -768]],
  access: [[2036, -298], [2072, -318], [2110, -336], [2150, -352]],
  rallyA: [[2150, -352], [2204, -362], [2262, -352], [2320, -326], [2384, -308], [2448, -320], [2500, -358], [2536, -406], [2588, -436], [2652, -440], [2710, -468], [2746, -520]],
  rallyB: [[2746, -520], [2742, -580], [2700, -622], [2640, -634], [2584, -618], [2532, -628], [2492, -668], [2436, -694], [2376, -682], [2338, -640], [2318, -590], [2278, -552], [2226, -548], [2178, -566], [2136, -556], [2112, -516]],
  rallyC: [[2112, -516], [2120, -468], [2142, -420], [2150, -352]],
  woods: [[2112, -516], [2060, -532], [2000, -528], [1940, -540], [1896, -532], [1852, -540]],
  // הדרכים של פרק 8 (north8.js): לא במפה עד סוף m37. הדרך הראשית מתחלקת בפיצולים, כדי שכל פיצול יהיה צומת
  n8a: WAY.nesher.slice(0, 4), n8b: WAY.nesher.slice(3, 10), n8c: WAY.nesher.slice(9, 13), n8d: WAY.nesher.slice(12), n8t: WAY.trucks, n8x: WAY.dead2, n8y: WAY.dead3, n8k: WAY.bank,
};
function spline(P, step) {
  const out = [], n = P.length;
  for (let i = 0; i < n - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n - 1, i + 2)], k = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
    }
  }
  out.push(P[n - 1].slice());
  return out;
}
const STEP = 4;
// cls — סוג הכביש בעולם; hw — חצי הרוחב; grade — השיפוע המרבי; soft — החלקת הגובה (מ' לכל צד)
const DEF = [
  ['fields', 'lane', 'דרך הצפון', 0.07, 44], ['forest', 'lane', 'דרך הצפון', 0.07, 44], ['village', 'lane', 'דרך הצפון', 0.07, 40],
  ['west', 'lane', 'רחוב הכפר', 0.06, 40], ['climb', 'lane', 'מעלה המצפה', 0.115, 36],
  ['access', 'dirt', 'שביל הזינוק', 0.08, 24], ['rallyA', 'dirt', 'מסלול הראלי', 0.14, 13], ['rallyB', 'dirt', 'מסלול הראלי', 0.14, 13], ['rallyC', 'dirt', 'מסלול הראלי', 0.14, 13],
  ['woods', 'dirt', 'דרך היער', 0.1, 20],
  ['n8a', 'dirt', 'דרך הנשר', 0.11, 16], ['n8b', 'dirt', 'דרך הנשר', 0.12, 16], ['n8c', 'dirt', 'דרך הנשר', 0.12, 16], ['n8d', 'dirt', 'דרך הנשר', 0.11, 16],
  ['n8t', 'dirt', 'הדרך הישנה', 0.12, 12], ['n8x', 'dirt', '', 0.14, 10], ['n8y', 'dirt', '', 0.14, 10], ['n8k', 'dirt', 'הדרך הישנה', 0.1, 10],
];
export const NROADS = DEF.map(([id, cls, name, grade, soft]) => ({ id, cls, name, grade, soft, hw: cls === 'dirt' ? 3 : 3.5, pts: spline(CTRL[id], STEP) }));
export const nroad = (id) => NROADS.find((r) => r.id === id);

// ---------- רחבות מיושרות: [מזהה, x, z, רדיוס, רוחב המעבר, הדרך שלפי הגובה שלה] ----------
export const PADS = [
  { id: 'square', x: 1745, z: -716, r: 34, b: 46 },
  { id: 'lookout', x: 2050, z: -757, r: 17, b: 26 },
  { id: 'parking', x: 1838, z: -452, r: 15, b: 16 },
  { id: 'start', x: 2150, z: -352, r: 20, b: 26 },
  { id: 'nesher', x: V8.x, z: V8.z, r: V8.r, b: 34 }, { id: 'works8', x: 1274, z: -885, r: 27, b: 20, as: 'nesher' }, { id: 'bank8', x: B8.x, z: B8.z0 + 7, r: 9, b: 12 },
];
export const pad = (id) => PADS.find((p) => p.id === id);

// ---------- שביל ההליכה סביב האגם ----------
export const TRAIL = (() => {
  const ring = lakeRing(48, 9), out = [];
  // מהחניה (מזרח), עם כיוון השעון: דרום, מערב, צפון — ועד רחוב הכפר
  for (let i = 0; i <= 33; i++) { const p = ring[i % 48]; const w = 2.5 * Math.sin(i * 1.7) + 2; const d = Math.hypot(p[0] - L.x, p[1] - L.z); out.push([p[0] + ((p[0] - L.x) / d) * w, p[1] + ((p[1] - L.z) / d) * w]); }
  return spline([[1836, -444], [1822, -441], ...out.slice(1), [1620, -590], [1630, -640], [1635, -690], [1636, -724]], 5);
})();
export const TRAIL_W = 1.1;

// ---------- הרציף לדיג: מהחוף המזרחי אל תוך המים ----------
export const NPIER = (() => {
  let x = L.x + 60; while (lakeEdge(x, -434) < 0) x += 0.25; // קו המים מול הרציף
  return { z: -434, x0: r1(x + 5), x1: r1(x - 21), hw: 1.35, headHW: 3.4, headD: 4.4, y: L.y + 0.62 };
})();

// ---------- המצפה: המרפסת (דרומית לרחבת החניה), והמשקפות: x, z, הכיוון ----------
export const LOOK = (() => { const x = 2050, z = -750.5, r = 10; return { x, z, r, scopes: [{ x: x - 2.6, z: z + 7.6, h: 3.35 }, { x: x + 2.6, z: z + 7.6, h: 3.05 }] }; })();
/** ספסלים לאורך השביל, עם הפנים אל המים */
export const trailBenches = () => [14, 34, 56, 78, 100, 118].map((i) => { const p = TRAIL[Math.min(TRAIL.length - 2, i)], d = Math.hypot(p[0] - L.x, p[1] - L.z), k = (d + 2.1) / d; return { x: L.x + (p[0] - L.x) * k, z: L.z + (p[1] - L.z) * k, h: Math.atan2(L.x - p[0], -(L.z - p[1])) }; });

// ---------- הגובה ----------
// natural(x, z) — הגובה של העולם בלי הצפון; noise(x, z) — רעש סימפלקס ‎-1..1 (שניהם מ-terrain.js)
let NB = null, NS = null;
export function setNorthBase(natural, noise) { NB = natural; NS = noise; }
const RIDGE = { z: -838, h: 98, s: 128 };
/** הצורה של השטח בלי הדרכים והרחבות */
function shape(x, z, h) {
  const k = sm(-20, -170, z) * sm(BX0, 1080, x) * sm(BX1, 3200, x) * sm(BZ0, -1380, z);
  if (k <= 0) return h;
  // גבעות נמוכות ביער, גליות יותר במזרח (הראלי)
  const e = sm(2050, 2350, x);
  h += k * ((3 + 5.5 * e) * NS(x / 240 + 5, z / 240 - 3) + (1 + 2.2 * e) * NS(x / 92 - 7, z / 92 + 11));
  // הרכס: שדרה מפותלת, נמוכה במערב (מעל הכפר) וגבוהה במזרח, עם פסגות
  const zc = RIDGE.z - 34 * NS(x / 520 + 2, 4.4) - 16 * NS(x / 170, 9.1), d = (z - zc) / (z > zc ? RIDGE.s : RIDGE.s * 1.5), w = 0.94 * sm(1800, 2230, x) + 0.4 * sm(1640, 1300, x) + 0.06;
  const rg = Math.exp(-d * d);
  if (rg > 0.002) { const n = NS(x / 260 + 31, z / 300), c = NS(x / 118 - 13, z / 150 + 5); h += k * RIDGE.h * w * rg * (0.86 + 0.2 * n + 0.11 * c * rg) + k * w * rg * 2.6 * NS(x / 46, z / 46 + 3); }
  // האגם: מדרון מתון אל המים, חוף, וקרקעית
  const le = Math.abs(x - L.x) < 420 && Math.abs(z - L.z) < 340 ? lakeEdge(x, z) : 300;
  if (le < 130) {
    const shore = L.y + (le > 0 ? 0.045 * le + 0.0007 * le * le : 0);
    const t = sm(130, 26, le);
    h += (shore - h) * t;
    if (le < 0) h = L.y - L.bed * sm(0, -42, le) - 0.05 * Math.min(8, -le);
  }
  // האגם הצר של כפר הנשר
  if (Math.abs(x - W8.x) < 230 && Math.abs(z - W8.z) < 110) {
    const e = edge8(x, z);
    if (e < 60) { h += (W8.y + (e > 0 ? 0.07 * e + 0.0012 * e * e : 0) - h) * sm(60, 14, e); if (e < 0) h = W8.y - W8.bed * sm(0, -16, e) - 0.05 * Math.min(8, -e); }
  }
  return h;
}

// הדרכים והרחבות: רשת תאים של קטעים (x, z, y, טווח בכל קצה). נבנה פעם אחת, בשאילתה הראשונה
const CELL = 24, GX = Math.ceil((NORTH.x1 - NORTH.x0) / CELL), GZ = Math.ceil((NORTH.z1 + 120 - NORTH.z0) / CELL);
const FLAT = 7.5, RMAX = 42;
let G = null, SEG = null, building = false, HOUSE_ON = false;
function build() {
  building = true;
  // הגובה המתוכנן של כל דרך: ממוצע נע של השטח, ואז הגבלת שיפוע. צמתים משותפים — אותו גובה
  const ends = new Map(), key = (p) => Math.round(p[0]) + ',' + Math.round(p[1]);
  const plans = NROADS.map((r) => {
    const P = r.pts, n = P.length, nat = P.map((p) => shape(p[0], p[1], NB(p[0], p[1]))), k = Math.max(1, Math.round(r.soft / STEP));
    let y = nat;
    for (let pass = 0; pass < 2; pass++) y = y.map((_, i) => { let s = 0, w = 0; for (let j = -k; j <= k; j++) { const q = Math.max(0, Math.min(n - 1, i + j)), c = k + 1 - Math.abs(j); s += y[q] * c; w += c; } return s / w; });
    for (const [i, p] of [[0, P[0]], [n - 1, P[n - 1]]]) { const e = ends.get(key(p)) || { s: 0, n: 0, min: null }; e.s += y[i]; e.n++; ends.set(key(p), e); }
    return { r, P, y, nat, n };
  });
  const endY = new Map([...ends].map(([k, e]) => [k, e.s / e.n]));
  endY.set(key(NORTH_HUB), NB(NORTH_HUB[0], NORTH_HUB[1]));
  // המצפה: כמה שהשיפוע של העלייה מאפשר
  { const c = plans.find((q) => q.r.id === 'climb').P, a = endY.get(key(c[0])), k = key(c[c.length - 1]); endY.set(k, Math.min(endY.get(k), a + 0.092 * (c.length - 1) * STEP)); }
  endY.set(key([V8.x, V8.z]), W8.y + 1.35); endY.set(key(WAY.trucks[WAY.trucks.length - 1]), W8.y + 0.95); endY.set(key(WAY.bank[2]), W8.y + 0.95); // כפר הנשר: נמוך, ליד המים
  for (const q of plans) {
    const { r, P, y, n } = q, S = [0];
    for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const LEN = S[n - 1], a = endY.get(key(P[0])), b = endY.get(key(P[n - 1])), da = a - y[0], db = b - y[n - 1], bl = Math.min(80, LEN / 2);
    for (let i = 0; i < n; i++) y[i] += da * sm(bl, 0, S[i]) + db * sm(bl, 0, LEN - S[i]);
    // שיפוע מרבי: מעבר קדימה ואחורה (מנמיכים פסגות), הקצוות קבועים
    for (let pass = 0; pass < 500; pass++) {
      let worst = 0;
      for (let i = 1; i < n; i++) { const d = S[i] - S[i - 1], dy = y[i] - y[i - 1], m = r.grade * d, ex = Math.abs(dy) - m; if (ex > 0.001) { worst = Math.max(worst, ex); const f = Math.sign(dy) * ex * 0.5; if (i - 1 > 0) y[i - 1] += i < n - 1 ? f : 2 * f; if (i < n - 1) y[i] -= i - 1 > 0 ? f : 2 * f; } }
      if (worst < 0.01) break;
    }
    // החלקה אחרונה — בלי שבירות בשיפוע
    for (let pass = 0; pass < (r.cls === 'dirt' ? 1 : 3); pass++) { const c = y.slice(); for (let i = 1; i < n - 1; i++) y[i] = (c[i - 1] + 2 * c[i] + c[i + 1]) / 4; }
    r.y = y; r.S = S; r.len = LEN;
  }
  const segs = [];
  G = Array.from({ length: GX * GZ }, () => null);
  const put = (i, x0, x1, z0, z1) => {
    for (let gx = Math.max(0, Math.floor((x0 - NORTH.x0) / CELL)); gx <= Math.min(GX - 1, Math.floor((x1 - NORTH.x0) / CELL)); gx++)
      for (let gz = Math.max(0, Math.floor((z0 - NORTH.z0) / CELL)); gz <= Math.min(GZ - 1, Math.floor((z1 - NORTH.z0) / CELL)); gz++) { const c = gz * GX + gx; (G[c] || (G[c] = [])).push(i); }
  };
  for (const { r, P, nat, n } of plans) {
    // הטווח של המעבר לשטח הטבעי: לפי הפרש הגבהים (סוללה או חציבה), בשיפוע של כ-1:2.4
    const R = P.map((p, i) => Math.min(RMAX, Math.max(13, FLAT + 6 + Math.abs(nat[i] - r.y[i]) * 2.9)));
    for (let k = 0; k < 3; k++) for (let i = 1; i < n - 1; i++) R[i] = Math.max(R[i], (R[i - 1] + R[i + 1]) / 2 - 0.4);
    for (let i = 0; i + 1 < n; i++) {
      const id = segs.length / 8, a = P[i], b = P[i + 1], m = Math.max(R[i], R[i + 1]);
      // בחיבור לעולם הישן הרצועה נעלמת בהדרגה
      segs.push(a[0], a[1], b[0] - a[0], b[1] - a[1], r.y[i], r.y[i + 1], R[i], R[i + 1]);
      put(id, Math.min(a[0], b[0]) - m, Math.max(a[0], b[0]) + m, Math.min(a[1], b[1]) - m, Math.max(a[1], b[1]) + m);
    }
  }
  SEG = Float64Array.from(segs);
  for (const p of PADS) {
    // הגובה של הרחבה — של הדרך שמגיעה אליה
    let best = 1e9; p.y = 0;
    for (const r of NROADS) r.pts.forEach((q, i) => { const d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d < best) { best = d; p.y = r.y[i]; } });
  }
  for (const p of PADS) if (p.as) p.y = pad(p.as).y;
  // מגרשי הבתים: ישרים, בגובה השטח במרכז
  for (const h of HOUSES) { const y = northHeight(h.x, h.z, NB(h.x, h.z)); h.y = y; }
  HOUSE_ON = true;
  building = false;
}
const strip = new Float64Array(2); // [y, w]
function probe(x, z) {
  strip[1] = 0;
  const gx = Math.floor((x - NORTH.x0) / CELL), gz = Math.floor((z - NORTH.z0) / CELL);
  if (gx < 0 || gz < 0 || gx >= GX || gz >= GZ) return;
  const l = G[gz * GX + gx];
  if (!l) return;
  let sw = 0, sy = 0, w = 0;
  for (let k = 0; k < l.length; k++) {
    const o = l[k] * 8, dx = SEG[o + 2], dz = SEG[o + 3], ux = x - SEG[o], uz = z - SEG[o + 1];
    let t = (ux * dx + uz * dz) / (dx * dx + dz * dz); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = ux - dx * t, ez = uz - dz * t, d2 = ex * ex + ez * ez, R = SEG[o + 6] + (SEG[o + 7] - SEG[o + 6]) * t;
    if (d2 >= R * R) continue;
    const d = Math.sqrt(d2), f = d <= FLAT ? 1 : 1 - (d - FLAT) / (R - FLAT), g = f * f * (3 - 2 * f);
    let q = 1 / (d2 + 1.5); q *= q; q *= q * g;
    sw += q; sy += q * (SEG[o + 4] + (SEG[o + 5] - SEG[o + 4]) * t);
    if (g > w) w = g;
  }
  if (sw > 0) { strip[0] = sy / sw; strip[1] = w; }
}
/** הגובה בצפון. h — הגובה הטבעי בנקודה (של שאר העולם) */
export function northHeight(x, z, h) {
  if (!G && !building) build();
  h = shape(x, z, h); const h0 = h;
  // (רחבות לפני הדרכים: הדרך נשארת בגובה שלה)
  for (let i = 0; i < PADS.length; i++) {
    const p = PADS[i], dx = x - p.x, dz = z - p.z, m = p.r + p.b, d2 = dx * dx + dz * dz;
    if (d2 < m * m) h += (p.y - h) * sm(m, p.r, Math.sqrt(d2));
  }
  if (HOUSE_ON && x > 1560 && x < 1860 && z > -790 && z < -455) for (let i = 0; i < HOUSES.length; i++) {
    const p = HOUSES[i], dx = x - p.x, dz = z - p.z, d2 = dx * dx + dz * dz;
    if (d2 < 324) h += (p.y - h) * sm(18, 9.5, Math.sqrt(d2));
  }
  probe(x, z);
  if (strip[1] > 0) h += (strip[0] - h) * strip[1] * sm(0, -26, z);
  // האגם הצר של כפר הנשר: הרחבות והדרך לא מרימות את הקרקעית. קודם היבשה נכנסה 8 מ' לתוך קו המים, והסירה של m40 נראתה שטה על השלג
  if (Math.abs(x - W8.x) < 140 && Math.abs(z - W8.z) < 40) { const e = edge8(x, z); if (e < 0) h = h0 + (h - h0) * sm(-3.2, -0.6, e); }
  return h;
}
/** הרצועה של הדרך מחוץ לתחום (z בין ‎-2 ל-80): מחוברת לשטח הקיים — בלי שינוי */

// ---------- מה יש בנקודה: 0 כלום · 1 כביש סלול · 2 דרך עפר · 3 שביל הליכה · 4 רחבה · 5 שולי דרך ----------
const KC = 2, KX = (NORTH.x1 - NORTH.x0) / KC, KZ = (NORTH.z1 - NORTH.z0) / KC;
let KIND = null;
function buildKind() {
  KIND = new Uint8Array(KX * KZ);
  const line = (P, hw, v) => {
    for (let i = 0; i + 1 < P.length; i++) {
      const [ax, az] = P[i], [bx, bz] = P[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      for (let a = Math.max(0, Math.floor((Math.min(ax, bx) - hw - NORTH.x0) / KC)); a <= Math.min(KX - 1, Math.floor((Math.max(ax, bx) + hw - NORTH.x0) / KC)); a++)
        for (let b = Math.max(0, Math.floor((Math.min(az, bz) - hw - NORTH.z0) / KC)); b <= Math.min(KZ - 1, Math.floor((Math.max(az, bz) + hw - NORTH.z0) / KC)); b++) {
          const x = NORTH.x0 + (a + 0.5) * KC - ax, z = NORTH.z0 + (b + 0.5) * KC - az;
          let t = (x * dx + z * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
          if ((x - dx * t) ** 2 + (z - dz * t) ** 2 < hw * hw) { const k = b * KX + a; if (!KIND[k] || v < KIND[k]) KIND[k] = v; }
        }
    }
  };
  for (const p of PADS) line([[p.x, p.z], [p.x + 0.1, p.z]], p.id === 'square' ? 15 : p.r - 2, 4);
  line(TRAIL, TRAIL_W + 0.3, 3);
  for (const h of HOUSES) if (h.shop) { const f = shopFront(h); line([f.door, f.road], 2.1, 4); }
  for (const r of NROADS) line(r.pts, r.hw + 0.5, r.cls === 'dirt' ? 2 : 1);
  for (const r of NROADS) line(r.pts, r.hw + 2.6, 5); // שוליים: רק השטח המצויר שוקע (שלא יבלוט דרך הכביש ברשת הגסה)
}
export function northKind(x, z) {
  if (z >= NORTH.z1 || z < NORTH.z0 || x < NORTH.x0 || x >= NORTH.x1) return 0;
  if (!KIND) buildKind();
  return KIND[Math.floor((z - NORTH.z0) / KC) * KX + Math.floor((x - NORTH.x0) / KC)];
}
/** דרך או רחבה — השטח המצויר שוקע מתחתיה (world/terrain_gen.js) */
export const northRoad = (x, z) => { if ((x - PADS[0].x) ** 2 + (z - PADS[0].z) ** 2 < 300) return true; const k = northKind(x, z); return k === 1 || k === 2 || k === 3 || k === 5; };

// ---------- הכפר ----------
// הבתים: x, z — המרכז; a — הכיוון שאליו פונה החזית (0 צפון, עם השעון); w לרוחב החזית, d לעומק
const V = PADS[0];
const at = (deg, r) => [V.x + Math.sin((deg * Math.PI) / 180) * r, V.z - Math.cos((deg * Math.PI) / 180) * r];
const face = (deg, r, w, d, o) => { const p = at(deg, r); return { x: p[0], z: p[1], a: (deg * Math.PI) / 180 + Math.PI, w, d, fv: r - 18.4, side: 3.2, ...o }; };
const along = (id, s, side, off, w, d, o) => { // ליד דרך: s — מטרים מתחילתה, side — ‎1 ימין
  const P = nroad(id).pts; let i = 1, acc = 0;
  for (; i < P.length - 1; i++) { const q = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (acc + q >= s) break; acc += q; }
  const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, nx = -tz * side, nz = tx * side;
  return { x: a[0] + nx * off, z: a[1] + nz * off, a: Math.atan2(-nx, nz), w, d, fv: off - 6.3, side: 4.4, ...o };
};
export const HOUSES = [
  face(28, 30, 15, 11, { shop: 'corner', name: 'מכולת הכפר', h: 5.4, floors: 1 }),
  face(-28, 31, 13, 11, { h: 8.6, floors: 2 }),
  face(198, 31, 13, 10, { shop: 'lakec', name: 'קפה האגם', h: 5.4, floors: 1 }),
  face(240, 32, 13, 11, { h: 8.6, floors: 2 }),
  along('west', 74, 1, 17, 12, 10, { h: 5.4, floors: 1 }), along('west', 92, -1, 17, 13, 10, { h: 5.4, floors: 1 }),
  along('west', 112, 1, 17, 13, 11, { h: 8.6, floors: 2 }), along('west', 134, -1, 17, 12, 10, { h: 5.4, floors: 1 }), along('west', 150, 1, 17, 12, 10, { h: 5.4, floors: 1 }),
  along('village', 118, 1, 18, 12, 10, { h: 5.4, floors: 1 }), along('village', 142, -1, 18, 13, 10, { h: 5.4, floors: 1 }),
  { x: 1836, z: -477, a: Math.PI, w: 9, d: 8, shop: 'lakek', name: 'קיוסק האגם', h: 5.4, floors: 1 }, // ליד החניה של האגם; הדלת דרומה
  along('climb', 58, 1, 18, 12, 10, { h: 5.4, floors: 1 }), along('climb', 66, -1, 18, 12, 11, { h: 8.6, floors: 2 }),
];
// החצר של בית (r8-north, סיבוב 2): מלבן במסגרת של הבית — u ימינה, v קדימה אל הדרך. לחנויות אין גדר, אבל גם שם לא צומח בר
export const yardOf = (h) => ({ u: h.w / 2 + (h.side || 4), v0: -h.d / 2 - 6.5, v1: h.fv || h.d / 2 + 5 });
export const houseAt = (h, u, v) => { const c = Math.cos(h.a), s = Math.sin(h.a); return [h.x + c * u + s * v, h.z + s * u - c * v]; };
const inYard = (x, z, pad) => { if (x < 1550 || x > 1870 || z > -500 || z < -800) return false; for (const h of HOUSES) { const y = yardOf(h), c = Math.cos(h.a), s = Math.sin(h.a), dx = x - h.x, dz = z - h.z, u = dx * c + dz * s, v = dx * s - dz * c; if (Math.abs(u) < y.u + pad && v > y.v0 - pad && v < y.v1 + pad) return true; } return false; };
const housePoly = (h) => {
  const c = Math.cos(h.a), s = Math.sin(h.a), W = (r, f) => [r1(h.x + c * r + s * f), r1(h.z + s * r - c * f)]; // r — ימינה, f — קדימה (אל הדרך)
  return [W(h.w / 2, h.d / 2), W(-h.w / 2, h.d / 2), W(-h.w / 2, -h.d / 2), W(h.w / 2, -h.d / 2)];
};

// ---------- הראלי ----------
export const RALLY = { id: 'race_north', name: 'ראלי היער', reward: 650, par: 150 };
/** השערים לאורך הלולאה: [{x, z, heading}] — הראשון הוא הזינוק והסיום */
export function rallyGates() {
  const P = [...nroad('rallyA').pts, ...nroad('rallyB').pts.slice(1), ...nroad('rallyC').pts.slice(1)], S = [0];
  for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const LEN = S[S.length - 1], n = 13, out = [];
  for (let k = 0; k < n; k++) {
    const d = 26 + ((LEN - 26) * k) / n; let i = 1; while (i < S.length - 2 && S[i] < d) i++;
    const a = P[i - 1], b = P[i + 1] || P[i]; let h = Math.atan2(b[0] - a[0], -(b[1] - a[1])); if (h < 0) h += Math.PI * 2;
    out.push({ x: r1(P[i][0]), z: r1(P[i][1]), heading: Math.round(h * 1000) / 1000 });
  }
  out.length_m = Math.round(LEN);
  return out;
}

// ---------- העצים ----------
const rnd = (n) => { let x = Math.imul((n | 0) ^ 0x51ed270b, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
/** 1 — ליד דרך (עד ~26 מ'), 0 — רחוק */
function roadSide(x, z) { for (const d of [9, 18, 26]) for (let k = 0; k < 6; k++) { const q = northKind(x + Math.cos(k * 1.047 + d) * d, z + Math.sin(k * 1.047 + d) * d); if (q === 1 || q === 2) return d < 26 ? 1 : 0.5; } return 0; }
/** צפיפות היער בנקודה, 0..1 */
export function forestAt(x, z) {
  const n = NS(x / 210 + 3, z / 210) * 0.5 + 0.5, m = NS(x / 70, z / 70 + 9) * 0.5 + 0.5;
  let f = sm(-215, -300, z) * (0.45 + 0.75 * n) * (0.55 + 0.6 * m);
  f = Math.max(f, 0.72 * sm(-235, -300, z) * roadSide(x, z)); // לאורך הדרכים היער צפוף: נוסעים בתוך יער
  f *= 1 - 0.75 * sm(-760, -900, z) * sm(1900, 2100, x); // על הרכס — דליל, סלעים
  return Math.min(1, f);
}
/** שטח שלא שותלים בו: דרכים (עם שוליים), רחבות, בתים, מים, קו הראייה מהמצפה */
function blocked(x, z) {
  if (lakeEdge(x, z) < 7 || edge8(x, z) < 5) return true;
  if (Math.abs(x - B8.x) < 14 && z > B8.z1 - 12 && z < B8.z0 + 12) return true; // הגשר של כפר הנשר
  for (const p of PADS) if ((x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + (p.id === 'square' ? 9 : p.id === 'nesher' ? 11 : 5)) ** 2) return true;
  for (const h of HOUSES) if ((x - h.x) ** 2 + (z - h.z) ** 2 < 14.5 ** 2) return true;
  if (inYard(x, z, 2.2)) return true;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (northKind(x + a * 3.4, z + b * 3.4)) return true;
  const k = PADS[1], dz = z - k.z; // לפני המצפה: פתוח דרומה
  if (dz > 0 && dz < 95 && Math.abs(x - k.x) < 16 + dz * 0.9) return true;
  return false;
}
function plantTrees() {
  const out = [], ST = 12.4;
  for (let j = 0; j * ST < 990; j++) for (let i = 0; i * ST < 1990; i++) {
    const q = i * 4099 + j * 7, x = NORTH.x0 + 5 + (i + rnd(q)) * ST, z = NORTH.z0 + 5 + (j + rnd(q + 1)) * ST;
    if (z > -8 || x > NORTH.x1 - 4 || rnd(q + 2) > forestAt(x, z) || blocked(x, z)) continue;
    const t = rnd(q + 3), wet = lakeEdge(x, z) < 45;
    out.push([r1(x), r1(z), wet ? (t < 0.6 ? 'plane' : 'pine') : t < 0.72 ? 'pine' : t < 0.9 ? 'oak' : 'cypress']);
  }
  out.push([V.x + 2.4, V.z + 0.8, 'oak']); // העץ של הכיכר
  // שדרת ברושים בכניסה לשדות, ועצי זית בין החלקות
  const F = nroad('fields').pts;
  for (let i = 26; i < F.length - 14; i += 4) for (const s of [1, -1]) {
    const a = F[i - 1], b = F[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = F[i][0] - ((b[1] - a[1]) / l) * 8.5 * s, z = F[i][1] + ((b[0] - a[0]) / l) * 8.5 * s;
    if (z < -6 && z > -205) out.push([r1(x), r1(z), 'cypress']);
  }
  for (let k = 0; k < 60; k++) { const x = 1700 + rnd(k * 5 + 900) * 900, z = -30 - rnd(k * 5 + 901) * 190; if (!blocked(x, z)) out.push([r1(x), r1(z), 'olive']); }
  return out;
}

/** מוסיף לעולם את הצפון (פעם אחת). מחזיר את world */
export function addNorth(world) {
  if (!world || world.north || !world.roads || !Array.isArray(world.roads.nodes) || !Array.isArray(world.roads.edges)) return world;
  const N = world.roads.nodes, E = world.roads.edges;
  const hub = N.find((n) => Math.hypot(n.x - NORTH_HUB[0], n.z - NORTH_HUB[1]) < 1);
  if (!hub || N.some((n, i) => n.id !== i)) return world; // עולם אחר (בדיקות עם עיר קטנה)
  northHeight(V.x, V.z, 0); // הגבהים של הדרכים
  hub.kind = 'junction';
  const nodes = new Map([[Math.round(hub.x) + ',' + Math.round(hub.z), hub]]);
  const node = (p, kind) => { const k = Math.round(p[0]) + ',' + Math.round(p[1]); let n = nodes.get(k); if (!n) { n = { id: N.length, x: r1(p[0]), z: r1(p[1]), kind: kind || 'junction', signal: false }; N.push(n); nodes.set(k, n); } return n; };
  node([V.x, V.z], 'roundabout').r = 7;
  const roads = {};
  let nid = 0; for (const e of E) nid = Math.max(nid, e.id + 1);
  for (const r of NROADS) {
    const P = r.pts, a = node(P[0]), b = node(P[P.length - 1], r.id === 'west' || r.id === 'climb' || /^n8[txyk]$/.test(r.id) ? 'end' : null);
    const pts = P.filter((_, i) => i % 2 === 0 || i === P.length - 1).map((p) => [r1(p[0]), r1(p[1])]);
    pts[0] = [a.x, a.z]; pts[pts.length - 1] = [b.x, b.z];
    const e = { id: nid++, a: a.id, b: b.id, cls: r.cls, pts, lanesF: 1, lanesB: 1, name: r.name, bridge: false, north: true, ...(r.cls === 'dirt' ? { tag: 'offroad' } : {}), ...(r.id.startsWith('n8') ? { story: true } : {}) };
    E.push(e); roads[r.id] = e.id;
  }
  // הרובע: אותו מזהה וסגנון של "השדות והחורש" (כל המערכות מכירות אותו), עם שם משלו
  if (Array.isArray(world.districts)) world.districts.push({ id: NORTH.id, name: NORTH.name, style: 'rural', poly: [[NORTH.x0, NORTH.z0], [NORTH.x1, NORTH.z0], [NORTH.x1, -0.01], [NORTH.x0, -0.01]] });
  const pk = PADS[2], lk = PADS[1], st = PADS[3], s0 = nroad('west').pts[5];
  const add = [
    { id: 'north_lake', kind: 'place', name: 'אגם הצפון', x: pk.x, z: pk.z, heading: 4.7, edge: roads.forest },
    { id: 'north_village', kind: 'place', name: 'כפר האגם', x: r1(s0[0]), z: r1(s0[1]), heading: 1.57, edge: roads.west },
    { id: 'north_lookout', kind: 'lookout', name: 'מצפה הרכס', x: lk.x, z: lk.z - 5, heading: Math.PI, edge: roads.climb },
    { id: 'north_rally', kind: 'place', name: 'ראלי היער', x: st.x - 14, z: st.z + 3, heading: 1.7, edge: roads.access },
  ].map((p) => ({ radius: 30, building: null, ...p }));
  if (Array.isArray(world.poi)) for (const p of add) if (!world.poi.some((q) => q.id === p.id)) world.poi.push(p);
  const houses = [];
  if (Array.isArray(world.buildings)) {
    let id = 0; for (const b of world.buildings) id = Math.max(id, b.id + 1);
    for (const h of HOUSES) {
      const b = { id: id++, block: null, district: NORTH.id, poly: housePoly(h), h: h.h, floors: h.floors, style: 'farm', use: h.shop ? 'commercial' : 'residential', north: true };
      if (h.shop) { b.shop = h.shop; b.shopName = h.name; }
      world.buildings.push(b); houses.push(b.id);
    }
  }
  if (world.props) {
    if (Array.isArray(world.props.trees)) for (const t of plantTrees()) world.props.trees.push(t);
    if (Array.isArray(world.props.lamps)) {
      const lamp = (x, z, tx, tz) => { let a = Math.atan2(tx - x, -(tz - z)); if (a < 0) a += Math.PI * 2; world.props.lamps.push([r1(x), r1(z), Math.round(a * 1000) / 1000]); };
      for (const d of [70, 160, 215, 330]) { const p = at(d, 17.5); lamp(p[0], p[1], V.x, V.z); }
      const row = (rid, from, to, gap) => { const r = nroad(rid); let k = 0; for (let i = 1; i + 1 < r.pts.length; i++) if (r.S[i] >= from + k * gap && r.S[i] <= to) { const s = k++ % 2 ? 1 : -1, a = r.pts[i - 1], b = r.pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); lamp(r.pts[i][0] - ((b[1] - a[1]) / l) * 5.2 * s, r.pts[i][1] + ((b[0] - a[0]) / l) * 5.2 * s, r.pts[i][0], r.pts[i][1]); } };
      row('west', 40, 170, 34); row('village', 90, 170, 34); row('climb', 40, 90, 34);
    }
  }
  if (world.water && !world.water.north) world.water.north = lakeRing(72).map((p) => [r1(p[0]), r1(p[1])]);
  if (world.water && !world.water.north8) world.water.north8 = ring8(64).map((p) => [r1(p[0]), r1(p[1])]);
  world.north = { roads, houses, shop: houses[0] };
  return world;
}
/** בלי שיחים ותפאורה: רחבות, בתים, שבילים ומים */
const hard = (x, z) => { const k = northKind(x, z); return k > 0 && k < 5; };
export const northOccupied = (x, z, padW = 1) => {
  if (hard(x, z) || hard(x + padW, z) || hard(x - padW, z) || hard(x, z + padW) || hard(x, z - padW)) return true;
  if (inNorthWater(x, z) || inYard(x, z, 0.5)) return true;
  if ((x - V8.x) ** 2 + (z - V8.z) ** 2 < (V8.r + 4) ** 2 || (x - 1274) ** 2 + (z + 885) ** 2 < 29 * 29) return true; // כפר הנשר והתעלות של הטחנה
  if (z > LOOK.z - 4 && (x - LOOK.x) ** 2 + (z - LOOK.z) ** 2 < 44 * 44) return true; // המדרון שמתחת למצפה: בלי מדפי סלע שבולטים ממנו
  for (const h of HOUSES) { const dx = x - h.x, dz = z - h.z, c = Math.cos(h.a), s = Math.sin(h.a); if (Math.abs(dx * c + dz * s) < h.w / 2 + 1.6 + padW && Math.abs(dx * s - dz * c) < h.d / 2 + 3 + padW) return true; }
  return false;
};
/** קנים ועשב גבוה: רצועה צרה על קו המים */
export const northReeds = (x, z) => { if (Math.abs(x - L.x) > 200 || Math.abs(z - L.z) > 150) return 0; const e = lakeEdge(x, z); return e < 0 ? 1 : sm(6, 2.5, e); };
/** יובש הקרקע (צבע וצמחייה): ליד האגם ירוק, ביער בינוני, ברכס יבש וסלעי */
/** שדות (בצבע הקרקע ובגידולים): הרצועה הדרומית, משני צדי הדרך — כמו בשיידר (ground_material.js) */
export const northField = (x, z) => sm(1060, 1110, x) * sm(2940, 2890, x) * sm(-226, -206, z);
export const northDry = (x, z) => 0.4 + 0.42 * sm(-640, -800, z) * sm(1780, 2000, x) - 0.2 * sm(90, 10, Math.abs(x - L.x) < 420 ? lakeEdge(x, z) : 300);
/** החזית של חנות: הפאה שפונה אל הדרך הקרובה (כך העיר בוחרת את הדלת), ואמצע השביל אל שפת הדרך */
export function shopFront(h) {
  let road = null, bd = 1e9;
  for (const r of NROADS) for (const q of r.pts) { const d = Math.hypot(q[0] - h.x, q[1] - h.z); if (d < bd) { bd = d; road = [q[0], q[1], r.hw]; } }
  let f = null, best = -2;
  for (const [a, len] of [[h.a, h.d], [h.a + Math.PI, h.d], [h.a + Math.PI / 2, h.w], [h.a - Math.PI / 2, h.w]]) { const dx = Math.sin(a), dz = -Math.cos(a), c = ((road[0] - h.x) * dx + (road[1] - h.z) * dz) / bd; if (c > best) { best = c; f = [h.x + dx * (len / 2 + 0.3), h.z + dz * (len / 2 + 0.3)]; } }
  // בכיכר — עד שפת הכביש שמסביב לאי; אחרת — עד שפת הדרך
  const dv = Math.hypot(f[0] - V.x, f[1] - V.z);
  if (dv < 34) { const k = 14.6 / dv; return { door: f, road: [V.x + (f[0] - V.x) * k, V.z + (f[1] - V.z) * k] }; }
  const l = Math.hypot(road[0] - f[0], road[1] - f[1]), k = (l - road[2] - 0.4) / l;
  return { door: f, road: [f[0] + (road[0] - f[0]) * k, f[1] + (road[1] - f[1]) * k] };
}
