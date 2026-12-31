// טורבו סיטי 3D — השטח המשותף (מחולל העיר + המשחק).
// heightAt(x,z) דטרמיניסטי: אותו קלט → אותו גובה, בלי Math.random ובלי תלות בסביבה.
// צירים: X מזרחה, Z דרומה, Y למעלה. מטרים. העיר: 0..4000 בשני הצירים. פני הים: 0.
// השלד (קו החוף, האי, הנהר, הגבעות, אזורים שטוחים) מוגדר כאן — מקור אמת אחד לגובה ולמים.

import { palmDist, palmProfile, PALM_FAR } from './palm.js'; // אי הדקל (r4-island)
import { LOT_FLAT } from './importlot.js';
import { siteHeight } from './homesite.js'; // המגרש של בית השכן
import { baseLand, LAND as BL } from './airbase.js'; // בסיס הגבעה (r9-base): משטח ישר וסוללות עפר
import { northHeight, setNorthBase, inNorthLand, inNorthWater, northWaterEdge, northLevel } from './north.js'; // הצפון (r8-north): רכס, אגם ודרכים מעבר לקצה הצפוני
import { HILL_ROAD, HILL_SIDE, HILL_STEP } from './hillroad.js'; // דרך הגבעה (r5): הציר והגובה המתוכנן, ושני רחובות שיוצאים ממנה

export const WORLD_SEED = 7310;
export const SEA_LEVEL = 0;
export const RIVER_LEVEL = 0.3;       // פני המים בנהר (מישור אחד)
export const WORLD_SIZE = 4000;

// ---------- רעש סימפלקס דו־ממדי (מימוש משלנו, לפי האלגוריתם הידוע של Gustavson) ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const GRAD = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
function makeNoise(seed) {
  const r = mulberry32(seed);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  // הגרדיאנט של כל תא בטבלאות שטוחות (GRAD[perm & 7]) — בלי מערך בתוך מערך בכל קודקוד
  const GX = new Float64Array(512), GY = new Float64Array(512);
  for (let i = 0; i < 512; i++) { GX[i] = GRAD[perm[i] & 7][0]; GY[i] = GRAD[perm[i] & 7][1]; }
  const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
  // סבב 6 (r6-flow, הקצאות): גוף הרעש גדול מדי ל-inline של V8, וכל קריאה לפונקציה כזו "אורזת" כל מספר עשרוני
  // שעובר בה — שני הארגומנטים והתוצאה (~48 בתים לקריאה, 4–8 קריאות בכל heightAt, מאות בצעד מגלגלי הרכבים).
  // הגוף מקבל ומחזיר את המספרים דרך מערך קבוע (io), והפונקציה הציבורית — עטיפה קטנה שנכנסת ב-inline אצל הקורא.
  // אותו חישוב בדיוק (Float64Array שומר את הערך כמו שהוא).
  const io = new Float64Array(3);
  function body() {
    const xin = io[0], yin = io[1];
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s), j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const x0 = xin - (i - t), y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255;
    let n = 0;
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 > 0) { const g = ii + perm[jj]; t0 *= t0; n += t0 * t0 * (GX[g] * x0 + GY[g] * y0); }
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 > 0) { const g = ii + i1 + perm[jj + j1]; t1 *= t1; n += t1 * t1 * (GX[g] * x1 + GY[g] * y1); }
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 > 0) { const g = ii + 1 + perm[jj + 1]; t2 *= t2; n += t2 * t2 * (GX[g] * x2 + GY[g] * y2); }
    io[2] = 70 * n; // בערך -1..1
  }
  const noise = function (xin, yin) { io[0] = xin; io[1] = yin; body(); return io[2]; };
  noise.io = io; noise.body = body; // לקריאה ישירה בלי ארגומנטים (heightCalc)
  return noise;
}
export const noise2 = makeNoise(WORLD_SEED);
const noiseB = makeNoise(WORLD_SEED + 101), nbIo = noiseB.io, nbBody = noiseB.body;
export function fbm(x, z, oct = 3) {
  let a = 1, f = 1, s = 0, n = 0;
  for (let o = 0; o < oct; o++) { s += a * noise2(x * f, z * f); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}
// fbm(X / div + ax, Z / div + az, oct) — אותו חישוב בדיוק, אבל הארגומנטים המחושבים נבנים כאן (לא "נארזים" בקריאה)
// והתוצאה ב-_fb[0] (סבב 6, הקצאות — heightCalc)
const _fb = new Float64Array(1);
// סבב 4 (הקצאות): הנקודה (x, z) של heightCalc — העזרים שלה קוראים אותה מכאן (ארגומנט עשרוני לפונקציה שלא נכנסת ב-inline
// "נארז" בכל קריאה: ~15 כאלה לכל גובה)
const _q = new Float64Array(2);
function fbmInto(div, ax, az, oct) {
  const X = _q[0], Z = _q[1];
  // (בלי "+ 0" כשאין היסט — כדי ש-‎-0 יישאר ‎-0, בדיוק כמו בקריאה המקורית)
  const x = ax ? X / div + ax : X / div, z = az ? Z / div + az : Z / div;
  let a = 1, f = 1, s = 0, n = 0;
  for (let o = 0; o < oct; o++) { s += a * noise2(x * f, z * f); n += a; a *= 0.5; f *= 2.03; }
  _fb[0] = s / n;
}

// ---------- גאומטריה בסיסית ----------
function catmullOpen(pts, step) {
  // עקומת Catmull-Rom פתוחה דרך כל הנקודות, דגימה בערך כל step מטר
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.max(1, Math.ceil(L / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, z]);
    }
  }
  out.push([pts[n - 1][0], pts[n - 1][1]]);
  return out;
}
function catmullClosed(pts, step) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.max(1, Math.ceil(L / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return out;
}
// קו עם "פינות קשות" (נקודה עם איבר שלישי 1): כל קטע טבעי בין פינות מוחלק בנפרד
function smoothWithCorners(pts, step) {
  const out = [];
  let run = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    run.push(pts[i]);
    if (pts[i][2] === 1 || i === pts.length - 1) {
      const sm = run.length > 2 ? catmullOpen(run, step) : run.map(p => [p[0], p[1]]);
      if (out.length) sm.shift();
      for (const p of sm) out.push([p[0], p[1]]);
      run = [pts[i]];
    }
  }
  return out;
}
function r1(v) { return Math.round(v * 10) / 10; }
export function pointInPoly(x, z, poly) { _pp[0] = x; _pp[1] = z; return inPolyAt(poly, _pp); }
const _pp = new Float64Array(2);
// אותה בדיקה על רשימת צלעות שטוחה [xi, zi, xj, zj, …] (הסדר לא משנה — זוגיות החציות)
const flatEdges = (poly) => { const E = new Float64Array(poly.length * 4); poly.forEach((p, i) => { const q = poly[(i + poly.length - 1) % poly.length]; E.set([p[0], p[1], q[0], q[1]], i * 4); }); return E; };
function inEdges(E, P) {
  const x = P[0], z = P[1];
  let inside = false;
  for (let o = 0; o < E.length; o += 4) {
    const zi = E[o + 1], zj = E[o + 3];
    if ((zi > z) !== (zj > z)) { const xi = E[o]; if (x < (E[o + 2] - xi) * (z - zi) / (zj - zi) + xi) inside = !inside; }
  }
  return inside;
}
function inPolyAt(poly, P) {
  const x = P[0], z = P[1];
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  let t = L ? ((px - ax) * dx + (pz - az) * dz) / L : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + t * dx - px, qz = az + t * dz - pz;
  return Math.sqrt(qx * qx + qz * qz);
}
function smoothstep(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function lerp(a, b, t) { return a + (b - a) * t; }

// ---------- השלד ----------
// קו החוף של הים (מצולע סגור; כולל שטח מחוץ למפה במערב, כדי שהים יימשך לאופק).
// [x,z,1] = פינה קשה (רציפים של המרינה והנמל); השאר מוחלק.
const SEA_CTRL = [
  [-4000, -1500, 1], [60, -1500, 1], [60, 0], [110, 120], [230, 230], [380, 300], [520, 400], [640, 560], [730, 760], [790, 990, 1],
  // מפרץ המרינה (רציפים ישרים)
  [905, 1000, 1], [935, 1110, 1], [930, 1230, 1], [835, 1255, 1],
  [850, 1400], [872, 1600], [890, 1800], [900, 2000], [906, 2200], [913, 2400], [918, 2555, 1],
  // אגן הנמל
  [1193.6, 2575, 1], [1193.6, 3000, 1], [945, 3020, 1], // רציף המכולות: קו ישר (r5-port; הקיר — city/portquay.js)
  [930, 3200], [880, 3400], [760, 3560], [560, 3680], [330, 3760], [160, 3830], [90, 3950], [80, 4100, 1], [80, 5500, 1], [-4000, 5500, 1],
];
export const SEA_POLY = smoothWithCorners(SEA_CTRL, 30).map(p => [r1(p[0]), r1(p[1])]);
const ISLAND_CTRL = [[260, 1790], [420, 1755], [560, 1815], [605, 1960], [598, 2120], [525, 2270], [385, 2322], [250, 2262], [172, 2120], [178, 1935]];
export const ISLAND_POLY = catmullClosed(ISLAND_CTRL, 30).map(p => [r1(p[0]), r1(p[1])]);
// הנהר: ממזרח למערב, נשפך למפרץ
const RIVER_CTRL = [[4400, 1640], [4000, 1690], [3720, 1790], [3480, 1960], [3220, 2010], [2960, 1940], [2700, 1990], [2460, 2130], [2200, 2160], [1950, 2090], [1720, 2130], [1520, 2240], [1310, 2270], [1120, 2300], [960, 2330], [780, 2345]];
export const RIVER_LINE = catmullOpen(RIVER_CTRL, 20).map(p => [r1(p[0]), r1(p[1])]);
const RIVER_S = []; // מרחק מצטבר לאורך הנהר
{ let s = 0; RIVER_S.push(0); for (let i = 1; i < RIVER_LINE.length; i++) { s += Math.hypot(RIVER_LINE[i][0] - RIVER_LINE[i - 1][0], RIVER_LINE[i][1] - RIVER_LINE[i - 1][1]); RIVER_S.push(s); } }
export const RIVER_LENGTH = RIVER_S[RIVER_S.length - 1];
export function riverHalfWidth(s) { return lerp(27, 52, Math.min(1, Math.max(0, s / RIVER_LENGTH))); }
export const RIVER_POLY = (() => {
  const L = [], R = [];
  const n = RIVER_LINE.length;
  for (let i = 0; i < n; i++) {
    const a = RIVER_LINE[Math.max(0, i - 1)], b = RIVER_LINE[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    const w = riverHalfWidth(RIVER_S[i]);
    L.push([r1(RIVER_LINE[i][0] - tz * w), r1(RIVER_LINE[i][1] + tx * w)]);
    R.push([r1(RIVER_LINE[i][0] + tz * w), r1(RIVER_LINE[i][1] - tx * w)]);
  }
  return L.concat(R.reverse());
})();
// גבעות: x, z, גובה, רדיוס
export const HILLS = [
  { x: 3400, z: 500, h: 138, r: 520 },
  { x: 3900, z: 1150, h: 80, r: 350 },
  { x: 3920, z: 250, h: 95, r: 420 },
  { x: 2850, z: 230, h: 62, r: 380 },
  { x: 620, z: 230, h: 34, r: 260 },
];
// אזורים שטוחים (שדה תעופה, נמל, מרכז העסקים, קריית הספורט, רציפי המרינה): מצולע, גובה, רוחב מעבר
export const FLATS = [
  { id: 'airport', h: 3.0, blend: 160, poly: [[850, 3330], [2820, 3330], [2820, 3780], [850, 3780]] },
  { id: 'port', h: 2.6, blend: 90, poly: [[915, 2530], [1390, 2530], [1390, 3060], [915, 3060]] },
  { id: 'marina', h: 2.2, blend: 70, poly: [[780, 960], [1010, 960], [1010, 1300], [780, 1300]] },
  { id: 'downtown', h: 6.0, blend: 260, poly: [[1620, 1180], [2440, 1130], [2500, 1980], [1660, 2010]] },
  { id: 'sports', h: 6.5, blend: 170, poly: [[2950, 3170], [3920, 3120], [3920, 3880], [2950, 3880]] },
  LOT_FLAT, // מגרש היבוא (r9-import) — אחרי הנמל, שהמעבר שלו מכסה את השדה
];

// טבלאות שטוחות לחישוב הגובה (סבב 4): [x, z, h, r] לכל גבעה, [blend, h] לכל אזור שטוח
const NH = HILLS.length, HT = new Float64Array(NH * 4);
HILLS.forEach((g, i) => { HT[i * 4] = g.x; HT[i * 4 + 1] = g.z; HT[i * 4 + 2] = g.h; HT[i * 4 + 3] = g.r; });
const NF = FLATS.length, FT = new Float64Array(NF * 2), FPOLY = FLATS.map((f) => flatEdges(f.poly));
FLATS.forEach((f, i) => { FT[i * 2] = f.blend; FT[i * 2 + 1] = f.h; });
const ALL_FLATS = Int32Array.from(FLATS.map((f, i) => i)); // מחוץ לרשת התאים

// ---------- האצה: רשימות קטעים לפי תאים ----------
const CELL = 100, NC = 46, ORIGIN = -300; // מכסה -300..4300
// לכל תא: הגבעות שמגיעות אליו (מרחק < 3 רדיוסים, כמו התנאי ב-heightCalc), באותו סדר: HL[HS[c]] עד HL[HS[c + 1]]
const HS = new Int32Array(NC * NC + 1), HL = (() => {
  const L = [];
  for (let c = 0; c < NC * NC; c++) {
    const x0 = ORIGIN + (c % NC) * CELL, z0 = ORIGIN + Math.floor(c / NC) * CELL;
    for (let i = 0; i < NH; i++) { const o = i * 4, dx = Math.max(x0 - HT[o], HT[o] - x0 - CELL, 0), dz = Math.max(z0 - HT[o + 1], HT[o + 1] - z0 - CELL, 0), r = HT[o + 3] * 3 + 0.01; if (dx * dx + dz * dz < r * r) L.push(i); }
    HS[c + 1] = L.length;
  }
  return Int32Array.from(L);
})();
let _acc = null;
function buildAcc() {
  const coastSegs = [];
  for (let i = 0; i < SEA_POLY.length; i++) { const a = SEA_POLY[i], b = SEA_POLY[(i + 1) % SEA_POLY.length]; coastSegs.push([a[0], a[1], b[0], b[1]]); }
  for (let i = 0; i < ISLAND_POLY.length; i++) { const a = ISLAND_POLY[i], b = ISLAND_POLY[(i + 1) % ISLAND_POLY.length]; coastSegs.push([a[0], a[1], b[0], b[1]]); }
  const riverSegs = [];
  for (let i = 0; i < RIVER_LINE.length - 1; i++) riverSegs.push([RIVER_LINE[i][0], RIVER_LINE[i][1], RIVER_LINE[i + 1][0], RIVER_LINE[i + 1][1], RIVER_S[i], RIVER_S[i + 1]]);
  const COAST_R = 320, RIVER_R = 420;
  const MX = (k) => ORIGIN + ((k % NC) + 0.5) * CELL, MZ = (k) => ORIGIN + (Math.floor(k / NC) + 0.5) * CELL;
  // (r4-load) הקטעים בטווח R + רדיוס התא מכל תא, לפי סדר הקטעים: [מרחק ממרכז התא, מספר, קטע] — רק התאים שבתיבה סביב הקטע
  const rad = CELL * 0.7072;
  const near = (segs, R) => {
    const out = Array.from({ length: NC * NC }, () => []), r = R + rad;
    const lo = (v) => Math.max(0, Math.floor((v - r - ORIGIN) / CELL - 0.5)), hi = (v) => Math.min(NC - 1, Math.ceil((v + r - ORIGIN) / CELL - 0.5));
    segs.forEach((s, i) => {
      const x0 = lo(Math.min(s[0], s[2])), x1 = hi(Math.max(s[0], s[2])), z0 = lo(Math.min(s[1], s[3])), z1 = hi(Math.max(s[1], s[3]));
      for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
        const k = cz * NC + cx, d = segDist(MX(k), MZ(k), s[0], s[1], s[2], s[3]);
        if (d < r) out[k].push([d, i, s]);
      }
    });
    return out;
  };
  const coastNear = near(coastSegs, COAST_R), riverNear = near(riverSegs, RIVER_R);
  // (סבב 4, מהירות) תא שאף קטע של החוף/האי לא עובר בו — כל הנקודות בו באותו צד של קו החוף: מחשבים פעם אחת
  // (במרכז) "בים" / "באי", ובזמן ריצה בלי מעבר על 209 קודקודי SEA_POLY. ‏-1 — תא עם קו חוף: בדיקה מלאה.
  // (r4-load, עליית המשחק) "עובר בו" — ממש: קטע ברדיוס התא עצמו (70.7 מ' + שוליים), לא ברדיוס של מרחק החוף (320 מ')
  const seaCell = new Int8Array(NC * NC), islCell = new Int8Array(NC * NC);
  const TOUCH = CELL * 0.7072 + 0.5;
  for (let cz = 0; cz < NC; cz++) for (let cx = 0; cx < NC; cx++) {
    const k = cz * NC + cx;
    const mx = ORIGIN + (cx + 0.5) * CELL, mz = ORIGIN + (cz + 0.5) * CELL;
    if (coastNear[k].some((s) => s[0] < TOUCH)) { seaCell[k] = -1; islCell[k] = -1; continue; }
    seaCell[k] = pointInPoly(mx, mz, SEA_POLY) ? 1 : 0;
    islCell[k] = pointInPoly(mx, mz, ISLAND_POLY) ? 1 : 0;
  }
  // (סבב 4, מהירות) קטעי הנהר בכל תא — טבלה שטוחה ממוינת לפי המרחק ממרכז התא: [ax, az, bx, bz, s0, s1, מרחק, מספר]
  // riverInto עוצר כשהחסם התחתון (מרחק הקטע מהמרכז פחות מרחק הנקודה מהמרכז) כבר גדול מהטוב ביותר.
  const byDist = (a, b) => a[0] - b[0] || a[1] - b[1];
  const riverPack = riverNear.map((ord) => {
    const P = new Float64Array(ord.length * 8);
    ord.sort(byDist).forEach(([cd, idx, sg], i) => { P.set([sg[0], sg[1], sg[2], sg[3], sg[4], sg[5], cd, idx], i * 8); });
    return P;
  });
  // (r4-load) קטעי החוף בכל תא — טבלה שטוחה ממוינת לפי המרחק ממרכז התא: [ax, az, bx, bz, מרחק] (coastDist עוצר מוקדם),
  // והאזורים השטוחים שנוגעים בתא (עד רוחב המעבר שלהם) — השאר לא משנים את הגובה בו
  const coastPack = coastNear.map((ord) => {
    const P = new Float64Array(ord.length * 5);
    ord.sort(byDist).forEach(([cd, , sg], i) => { P.set([sg[0], sg[1], sg[2], sg[3], cd], i * 5); });
    return P;
  });
  const flatCells = coastNear.map((_, k) => Int32Array.from(ALL_FLATS.filter((i) => polyDistOutside(MX(k), MZ(k), FPOLY[i]) < FT[i * 2] + TOUCH)));
  // תא עם קו חוף: רק הצלעות שחוצות את שורת התאים שלו (מתוך 209) יכולות להיחצות על ידי הקרן — אותה תוצאה בדיוק
  const rowsOf = (poly) => { const E = flatEdges(poly), out = []; for (let r = 0; r < NC; r++) { const z0 = ORIGIN + r * CELL - 1, z1 = z0 + CELL + 2, l = []; for (let o = 0; o < E.length; o += 4) if (Math.min(E[o + 1], E[o + 3]) <= z1 && Math.max(E[o + 1], E[o + 3]) >= z0) l.push(E[o], E[o + 1], E[o + 2], E[o + 3]); out.push(Float64Array.from(l)); } return out; };
  const seaRows = rowsOf(SEA_POLY), islRows = rowsOf(ISLAND_POLY);
  _acc = { COAST_R, RIVER_R, seaRows, islRows, seaCell, islCell, riverPack, coastPack, flatCells };
}
function cellIdx(P) {
  const x = P[0], z = P[1];
  const cx = Math.floor((x - ORIGIN) / CELL), cz = Math.floor((z - ORIGIN) / CELL);
  if (cx < 0 || cz < 0 || cx >= NC || cz >= NC) return -1;
  return cz * NC + cx;
}
// pointInPoly(x, z, SEA_POLY) / ISLAND_POLY — אותה תוצאה, מהירה בתאים בלי קו חוף
const _pq = new Float64Array(2);
function seaPoly(x, z) { _pq[0] = x; _pq[1] = z; return seaAt(_pq); }
function seaAt(P) {
  if (!_acc) buildAcc();
  const ci = cellIdx(P);
  const c = ci >= 0 ? _acc.seaCell[ci] : -1;
  return c >= 0 ? c === 1 : ci >= 0 ? inEdges(_acc.seaRows[(ci / NC) | 0], P) : inPolyAt(SEA_POLY, P);
}
function islandPoly(x, z) { _pq[0] = x; _pq[1] = z; return islandAt(_pq); }
function islandAt(P) {
  if (!_acc) buildAcc();
  const ci = cellIdx(P);
  const c = ci >= 0 ? _acc.islCell[ci] : -1;
  return c >= 0 ? c === 1 : ci >= 0 ? inEdges(_acc.islRows[(ci / NC) | 0], P) : inPolyAt(ISLAND_POLY, P);
}
// מרחק לחוף (כולל האי), עד COAST_R (מעבר לזה מוחזר COAST_R)
const _cd = new Float64Array(1);
function coastDist(x, z) { _pq[0] = x; _pq[1] = z; coastInto(_pq); return _cd[0]; }
function coastInto(P) {
  if (!_acc) buildAcc();
  const ci = cellIdx(P), x = P[0], z = P[1];
  const Q = ci < 0 ? null : _acc.coastPack[ci];
  let d = _acc.COAST_R;
  if (Q && Q.length) {
    const cx = Math.floor((x - ORIGIN) / CELL), cz = Math.floor((z - ORIGIN) / CELL);
    const ox = x - (ORIGIN + (cx + 0.5) * CELL), oz = z - (ORIGIN + (cz + 0.5) * CELL), pr = Math.sqrt(ox * ox + oz * oz) + 1e-6;
    for (let o = 0; o < Q.length; o += 5) {
      if (Q[o + 4] - pr > d) break; // הממוינים אחריו רחוקים יותר מהטוב ביותר
      const ax = Q[o], az = Q[o + 1], dx = Q[o + 2] - ax, dz = Q[o + 3] - az, L = dx * dx + dz * dz; // (segDist, כאן במקום)
      let t = L ? ((x - ax) * dx + (z - az) * dz) / L : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + t * dx - x, qz = az + t * dz - z;
      const v = Math.sqrt(qx * qx + qz * qz);
      if (v < d) d = v;
    }
  }
  _cd[0] = d;
}
// מרחק לקו האמצע של הנהר + המיקום לאורכו (s)
// סבב 4 (הקצאות): הגרסה הפנימית כותבת לתוצאה משותפת (_ri) — בלי אובייקט חדש בכל קריאה (heightAt נקרא
// מאות פעמים בצעד, מגלגלי הרכבים); riverInfo הציבורי מחזיר אובייקט כמו קודם
const _ri = { d: 0.5, s: 0.5, hw: 0.5, edge: 0.5 };
function riverInto(x, z, out) { _pq[0] = x; _pq[1] = z; return riverAt(_pq, out); }
function riverAt(Q, out) {
  if (!_acc) buildAcc();
  const ci = cellIdx(Q), x = Q[0], z = Q[1];
  const P = ci < 0 ? null : _acc.riverPack[ci];
  let best = _acc.RIVER_R, bs = 0, bi = -1;
  if (P && P.length) {
    // אותו חישוב בדיוק כמו המעבר הסדרתי; בשוויון — הקטע עם המספר הנמוך (כמו "הראשון ברשימה")
    const cx = Math.floor((x - ORIGIN) / CELL), cz = Math.floor((z - ORIGIN) / CELL);
    const ox = x - (ORIGIN + (cx + 0.5) * CELL), oz = z - (ORIGIN + (cz + 0.5) * CELL), pr = Math.sqrt(ox * ox + oz * oz) + 1e-6;
    for (let o = 0; o < P.length; o += 8) {
      if (P[o + 6] - pr > best) break;
      const ax = P[o], az = P[o + 1];
      const dx = P[o + 2] - ax, dz = P[o + 3] - az, L = dx * dx + dz * dz;
      let t = L ? ((x - ax) * dx + (z - az) * dz) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + t * dx - x, qz = az + t * dz - z, d = Math.sqrt(qx * qx + qz * qz);
      const idx = P[o + 7];
      if (d < best || (d === best && bi >= 0 && idx < bi)) { best = d; bi = idx; bs = P[o + 4] + t * (P[o + 5] - P[o + 4]); }
    }
  }
  const hw = lerp(27, 52, Math.min(1, Math.max(0, bs / RIVER_LENGTH))); // riverHalfWidth
  out.d = best; out.s = bs; out.hw = hw; out.edge = best - hw;
  return out;
}
export function riverInfo(x, z) { return riverInto(x, z, { d: 0, s: 0, hw: 0, edge: 0 }); }
export function inSea(x, z) { return seaPoly(x, z) && !islandPoly(x, z) && !(palmDist(x, z) > 0); }
export function onIsland(x, z) { return islandPoly(x, z); }
const RIVER_HW = riverHalfWidth(RIVER_LENGTH); // החצי הרחב ביותר
export function inRiver(x, z) {
  // (r4-load) הקטע הקרוב ביותר לתא רחוק יותר מחצי הנהר הרחב ביותר — יבש, בלי חישוב (רוב העיר)
  if (!_acc) buildAcc();
  _pq[0] = x; _pq[1] = z;
  const ci = cellIdx(_pq); // (r5-cpu: קודם cellIdx(x, z) — תמיד NaN, והקיצור הזה לא עבד אף פעם)
  if (ci >= 0 && (!_acc.riverPack[ci].length || _acc.riverPack[ci][6] > RIVER_HW + CELL * 0.7072 + 0.5)) return false;
  return riverInto(x, z, _ri).edge < 0;
}
// מים: ים או נהר
export function isWater(x, z) { return inNorthLand(x, z) ? inNorthWater(x, z) : inSea(x, z) || inRiver(x, z); }
/** גובה פני המים בנקודה: אגם הצפון, ובכל מקום אחר — הים */
export function waterLevelAt(x, z) { return z < 0 && inNorthWater(x, z) ? northLevel(x, z) : SEA_LEVEL; }
// בטוח שאין מים (isWater) ברדיוס r (עד 250 מ') סביב הנקודה: לא בים, וקו החוף והנהר רחוקים יותר. false — אולי יש
export function farFromWater(x, z, r) { return inNorthLand(x, z) ? northWaterEdge(x, z) > r :  !seaPoly(x, z) && coastDist(x, z) > r && riverInto(x, z, _ri).d > r + RIVER_HW; }
// מרחק חתום מקו החוף: חיובי ביבשה, שלילי בים (בלי הנהר)
export function coastSigned(x, z) { const d = coastDist(x, z); return inSea(x, z) ? -d : d; }

const _po = new Float64Array(2); // מאגר משלו: buildAcc קורא לכאן באמצע שאילתה ש-_pq מחזיק
function polyDistOutside(x, z, poly) { _po[0] = x; _po[1] = z; polyDistInto(poly, _po); return _pd[0]; }
// אותו חישוב, והתוצאה ב-_pd[0] — בלי "אריזת" המספר בכל קריאה (heightCalc קורא לזה 5 פעמים לכל נקודה ביבשה)
const _pd = new Float64Array(1);
function polyDistInto(E, P) { // E — flatEdges
  if (inEdges(E, P)) { _pd[0] = 0; return; }
  const x = P[0], z = P[1];
  let d = Infinity;
  for (let o = 0; o < E.length; o += 4) {
    const ax = E[o + 2], az = E[o + 3], dx = E[o] - ax, dz = E[o + 1] - az, L = dx * dx + dz * dz; // (segDist, כאן במקום)
    let t = L ? ((x - ax) * dx + (z - az) * dz) / L : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + t * dx - x, qz = az + t * dz - z;
    const v = Math.sqrt(qx * qx + qz * qz);
    if (v < d) d = v;
  }
  _pd[0] = d;
}

// ---------- דרך הגבעה (r5-player-fix) ----------
// הכביש הנחשי היה מונח על הגבעה כמו שהיא (שיפוע צד עד 49%), ורכבים התדרדרו ממנו. רצועה של flat מ' לכל צד של הציר
// בגובה המתוכנן, ומעבר חלק לגבעה הטבעית (לכל נקודה הטווח שלה, עד max). השורות של הדרך מרוחקות 76 מ' זו מזו, כך שלכל נקודה
// יש רק קטע אחד בטווח. בקצוות היישור נעלם בהדרגה ב-end מ'. אחרי הדרך — הרחובות הצדדיים, שאחרת היו מטפסים ישר על הסוללה.
// data: x, z, y, טווח — כל HILL_STEP מ' (tools/worldgen/hillroad.mjs)
const HR_CELL = 16, _st = new Float64Array(8), _sd = new Float64Array(8), _sy = new Float64Array(4), _sw = new Float64Array(4);
function makeStrip(data, flat, max, end) {
  const n = data.length / 4, D = Float64Array.from(data), LIM = new Float64Array(n);
  const inv = new Float64Array(n - 1); // 1 / אורך הקטע בריבוע
  let X0 = Infinity, Z0 = Infinity, X1 = -Infinity, Z1 = -Infinity;
  for (let i = 0; i < n; i++) {
    X0 = Math.min(X0, D[i * 4] - max); X1 = Math.max(X1, D[i * 4] + max); Z0 = Math.min(Z0, D[i * 4 + 1] - max); Z1 = Math.max(Z1, D[i * 4 + 1] + max);
    if (i + 1 < n) inv[i] = 1 / ((D[i * 4 + 4] - D[i * 4]) ** 2 + (D[i * 4 + 5] - D[i * 4 + 1]) ** 2);
  }
  const NX = Math.ceil((X1 - X0) / HR_CELL), NZ = Math.ceil((Z1 - Z0) / HR_CELL);
  // לכל תא: הקטע הראשון והאחרון בטווח (רצף אחד לאורך הדרך), או ‎-1
  const A = new Int32Array(NX * NZ).fill(-1), B = new Int32Array(NX * NZ).fill(-1);
  for (let c = 0; c < A.length; c++) {
    const mx = X0 + ((c % NX) + 0.5) * HR_CELL, mz = Z0 + (Math.floor(c / NX) + 0.5) * HR_CELL;
    for (let i = 0; i + 1 < n; i++) if (segDist(mx, mz, D[i * 4], D[i * 4 + 1], D[i * 4 + 4], D[i * 4 + 5]) < max + HR_CELL * 0.7072) { if (A[c] < 0) A[c] = i; B[c] = i; }
  }
  // מעבר למרחק הזה מהנקודה הקרובה (בדילוגים של 3: עד 6 מ' לאורך הדרך) הנקודה מחוץ לכל טווח שבסביבה
  for (let i = 0; i < n; i++) { let r = 0; for (let k = Math.max(0, i - 4); k <= Math.min(n - 1, i + 4); k++) r = Math.max(r, D[k * 4 + 3]); LIM[i] = (r + 6.5) ** 2; }
  // המשיק בכל נקודה (הכיוון בין שתי השכנות) — להיטל הרציף
  const TX = new Float64Array(n), TZ = new Float64Array(n);
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * 4, b = Math.min(n - 1, i + 1) * 4, dx = D[b] - D[a], dz = D[b + 1] - D[a + 1], l = Math.hypot(dx, dz); TX[i] = dx / l; TZ[i] = dz / l; }
  // על הדרך עצמה: ההיטל לפי משיק שמתחלף ברציפות בין הנקודות, והגובה — B-spline. חלק גם בפנייה, בלי גל של 4 מ' בין הנקודות.
  // m — הנקודה הקרובה. מחזיר את המקום לאורך הציר (בנקודות)
  function along(x, z, m) {
    let i = m > n - 2 ? n - 2 : m, o = i * 4, f0 = (x - D[o]) * TX[i] + (z - D[o + 1]) * TZ[i];
    while (f0 < 0 && i > 0) { i--; o -= 4; f0 = (x - D[o]) * TX[i] + (z - D[o + 1]) * TZ[i]; }
    if (f0 <= 0) return i;
    let f1 = (x - D[o + 4]) * TX[i + 1] + (z - D[o + 5]) * TZ[i + 1];
    while (f1 >= 0) { if (i === n - 2) return n - 1; i++; o += 4; f0 = f1; f1 = (x - D[o + 4]) * TX[i + 1] + (z - D[o + 5]) * TZ[i + 1]; }
    const ex = TX[i + 1] - TX[i], ez = TZ[i + 1] - TZ[i], a = -((D[o + 4] - D[o]) * ex + (D[o + 5] - D[o + 1]) * ez), b = f1 - f0 - a;
    let t = f0 / (f0 - f1);
    for (let k = 0; k < 2; k++) t -= (f0 + t * (b + a * t)) / (b + 2 * a * t);
    return i + (t < 0 ? 0 : t > 1 ? 1 : t);
  }
  // היעד (_sy[j]) והמשקל (_sw[j]) בנקודה. הגובה והטווח — ממוצע של הקטעים הקרובים, במשקל שיורד מהר עם המרחק: בלי קפיצה בצד הפנימי של פנייה
  function probe(j, x, z) {
    const c = Math.floor((z - Z0) / HR_CELL) * NX + Math.floor((x - X0) / HR_CELL), a = A[c], b = B[c];
    if (a < 0) return;
    // קודם הנקודה הקרובה בדילוגים של 3, ואז רק הקטעים שסביבה
    let near = 1e9, m = a;
    for (let i = a; i <= b; i += 3) { const px = D[i * 4] - x, pz = D[i * 4 + 1] - z, d2 = px * px + pz * pz; if (d2 < near) { near = d2; m = i; } }
    if (near > LIM[m]) return;
    let d, R, y, s;
    const near2 = near < 169; // הנקודה הקרובה עד 13 מ': על הדרך או בשוליה
    let q = 1; // 1 — ממוצע הקטעים, 0 — ההיטל החלק
    if (near2) {
      s = along(x, z, m);
      const i = s >= n - 1 ? n - 2 : Math.floor(s), t = s - i, o = i * 4, u = 1 - t, p0 = i > 0 ? D[o - 2] : D[o + 2], p3 = i + 2 < n ? D[o + 10] : D[o + 6];
      const qx = D[o] + (D[o + 4] - D[o]) * t - x, qz = D[o + 1] + (D[o + 5] - D[o + 1]) * t - z;
      d = Math.sqrt(qx * qx + qz * qz); R = D[o + 3] + (D[o + 7] - D[o + 3]) * t;
      y = (u * u * u * p0 + (3 * t * t * t - 6 * t * t + 4) * D[o + 2] + (3 * u * u * u - 6 * u * u + 4) * D[o + 6] + t * t * t * p3) / 6;
      q = d <= 7 ? 0 : d >= 11 ? 1 : (d - 7) / 4;
      q = q * q * (3 - 2 * q);
    }
    if (q > 0) { // רחוק מהציר: בצד הפנימי של עיקול חד אין היטל יחיד — ממוצע של הקטעים הקרובים
      const i0 = m - 4 < 0 ? 0 : m - 4, i1 = m + 3 > n - 2 ? n - 2 : m + 3;
      // קודם המרחק (רוב הנקודות באזור רחוקות מהטווח — יוצאים כאן), ורק אז המשקלים
      let best = max * max, s2 = -1, top = 0;
      for (let i = i0; i <= i1; i++) {
        const o = i * 4, dx = D[o + 4] - D[o], dz = D[o + 5] - D[o + 1], ux = x - D[o], uz = z - D[o + 1];
        let t = (ux * dx + uz * dz) * inv[i];
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = t * dx - ux, qz = t * dz - uz, d2 = qx * qx + qz * qz;
        _st[i - i0] = t; _sd[i - i0] = d2;
        if (d2 < best) { best = d2; s2 = i + t; }
        if (D[o + 3] > top) top = D[o + 3];
      }
      if (D[i1 * 4 + 7] > top) top = D[i1 * 4 + 7];
      if (s2 < 0 || best >= top * top) return;
      let sw = 0, sy = 0, sr = 0;
      for (let i = i0; i <= i1; i++) {
        const o = i * 4, t = _st[i - i0];
        let g = 1 / (_sd[i - i0] + 2); g *= g; g *= g;
        sw += g; sy += g * (D[o + 2] + (D[o + 6] - D[o + 2]) * t); sr += g * (D[o + 3] + (D[o + 7] - D[o + 3]) * t);
      }
      const d2 = Math.sqrt(best);
      if (q === 1) { d = d2; R = sr / sw; y = sy / sw; s = s2; } else { d += (d2 - d) * q; R += (sr / sw - R) * q; y += (sy / sw - y) * q; s += (s2 - s) * q; }
    }
    if (d >= R) return;
    const f = flat < R / 2 ? flat : R / 2; // טווח צר (ליד בית השכן): גם הרצועה הישרה צרה
    let w = d <= f ? 1 : 1 - (d - f) / (R - f);
    w = w * w * (3 - 2 * w);
    let e = Math.min(1, (Math.min(s, n - 1 - s) * HILL_STEP) / end);
    e = e * e * (3 - 2 * e);
    _sy[j] = y; _sw[j] = w * e;
  }
  /** המרחק בריבוע מהציר, או Infinity מחוץ לטווח */
  function dist2(x, z) {
    if (!(x > X0 && x < X1 && z > Z0 && z < Z1)) return Infinity;
    const c = Math.floor((z - Z0) / HR_CELL) * NX + Math.floor((x - X0) / HR_CELL);
    let d2 = Infinity;
    if (A[c] >= 0) for (let i = A[c]; i <= B[c]; i++) d2 = Math.min(d2, (D[i * 4] - x) ** 2 + (D[i * 4 + 1] - z) ** 2);
    return d2;
  }
  return { X0, Z0, X1, Z1, probe, dist2, flat, max };
}
const STRIPS = HILL_ROAD.length ? [makeStrip(HILL_ROAD, 7.5, 30, 24), ...HILL_SIDE.map((q) => makeStrip(q.data, q.flat, q.max, q.end))] : [];
let HR_X0 = Infinity, HR_Z0 = Infinity, HR_X1 = -Infinity, HR_Z1 = -Infinity, hrN = STRIPS.length;
for (const q of STRIPS) { HR_X0 = Math.min(HR_X0, q.X0); HR_X1 = Math.max(HR_X1, q.X1); HR_Z0 = Math.min(HR_Z0, q.Z0); HR_Z1 = Math.max(HR_Z1, q.Z1); }
/** כלים ובדיקות בלבד: הגבעה בלי היישור (0 / false), רק הדרך (1), הכול (true) */
export function setHillRoad(on) { hrN = on === true ? STRIPS.length : Math.min(STRIPS.length, Number(on) || 0); _hx.fill(NaN); }
/** הנקודה על הסוללה של דרך הגבעה (ליד הרצועה המיושרת, לא עליה) — הקרקע מתעקלת מהר, ורחוב שעובר כאן נדגם צפוף (city/roads.js) */
export function onHillBank(x, z) {
  if (!hrN) return false;
  const q = STRIPS[0], d2 = q.dist2(x, z);
  return d2 > (q.flat - 1) ** 2 && d2 < q.max * q.max;
}

// ---------- הגובה ----------
// מטמון קטן (סבב 4): הרכבים שואלים על אותן נקודות כמה פעמים בצעד (גלגלים, postStep, מגע). מפתח מדויק (x, z) —
// התוצאה זהה בדיוק לחישוב, כך שהדטרמיניזם נשמר. 256 תאים לפי גיבוב של הקואורדינטות, בלי הקצאות.
const HC = 256, _hx = new Float64Array(HC).fill(NaN), _hz = new Float64Array(HC), _hv = new Float64Array(HC + 1);
// תאים שכולם בתוך אזור שטוח אחד (מרכז העיר, הנמל, הקניון): הגובה בהם קבוע, בלי חוף, גבעות, רעש ונהר (רוב הגלגלים והולכי הרגל).
// נבדק פעם אחת, רק בתא ששאלו עליו כמה פעמים (בניית השטח שואלת פעם אחת בכל מקום): עד 2 — מספר השאלות, 3 — לבדוק, 4 — לא שטוח, 5 ומעלה — מספר האזור + 5
const PC = 10, PN = Math.ceil((NC * CELL) / PC), PR = PC * 0.7072, _pc = new Uint8Array(PN * PN);
function plainCell(k) {
  const x = ORIGIN + ((k % PN) + 0.5) * PC, z = ORIGIN + (Math.floor(k / PN) + 0.5) * PC;
  if (hrIn(x, z, PR) || seaPoly(x, z) || coastDist(x, z) <= PR || riverInto(x, z, _ri).d < PR + RIVER_HW + 25 || palmDist(x, z) > -PR - 1) return 4;
  let hit = -1;
  for (let i = 0; i < NF; i++) { // לפי הסדר: האזור האחרון שנוגע בתא קובע, ולכן הוא חייב לכסות את כולו
    const out = polyDistOutside(x, z, FPOLY[i]);
    if (out > 0) { if (out < FT[i * 2] + PR) hit = -1; continue; }
    hit = i; const E = FPOLY[i];
    for (let o = 0; o < E.length; o += 4) if (segDist(x, z, E[o], E[o + 1], E[o + 2], E[o + 3]) <= PR) { hit = -1; break; }
  }
  return hit < 0 ? 4 : hit + 5;
}
const hrIn = (x, z, r) => (x + r > HR_X0 && x - r < HR_X1 && z + r > HR_Z0 && z - r < HR_Z1) || (x + r > 3325 && x - r < 3360 && z + r > 810 && z - r < 852);
export function heightAt(x, z) {
  const px = Math.floor((x - ORIGIN) / PC), pz = Math.floor((z - ORIGIN) / PC);
  if (px >= 0 && pz >= 0 && px < PN && pz < PN) {
    const i = pz * PN + px; let c = _pc[i];
    if (c < 3) _pc[i] = c + 1;
    else {
      if (c === 3) c = _pc[i] = plainCell(i);
      if (c > 4) return FT[c * 2 - 9];
    }
  }
  const k = ((Math.floor(x * 7.31) * 73856093) ^ (Math.floor(z * 7.31) * 19349663)) & (HC - 1);
  if (_hx[k] === x && _hz[k] === z) return _hv[k];
  _q[0] = x; _q[1] = z;
  heightCalc(k);
  // אי הדקל (r4-island): מעל קרקעית הים — הגובה לפי המרחק מהחוף שלו (מחוץ לעיגול שלו: בדיקה אחת זולה)
  const pd = palmDist(x, z);
  if (pd > -PALM_FAR) { const ph = palmProfile(pd); if (ph > _hv[k]) _hv[k] = ph; }
  _hx[k] = x; _hz[k] = z;
  return _hv[k];
}
// ---------- הגובה לפיזיקה, בזמן משחק ----------
// הגלגלים, הולכי הרגל והחיות שואלים כל הזמן על אותם רחובות, בכל פעם בנקודה חדשה (המטמון המדויק לא עוזר). בלוק של 8×8 מ' ששאלו עליו
// שוב ושוב נדגם פעם אחת כל 2 מ', ובין הדגימות — עקום חלק (Catmull-Rom). כל בלוק נבדק מול החישוב המלא באמצע כל משבצת: סטייה מעל
// חצי מ"מ (מדרגה, קפל) — הבלוק נשאר בחישוב המלא. בונים בלוק אחד לכל היותר בכל fastTick (צעד), כדי שלא יהיה צעד ארוך.
const BS = 8, BG = 2, BM = 7, BN = Math.ceil((NC * CELL) / BS), BMAX = 6000, FAST_ERR = 0.0005, HOT = 12;
let _bs = null, _bh = null, _bd = null, bUsed = 0, bLeft = 0; // _bs: מספר הבלוק + 1, 0 — אין, ‎-1 — רק חישוב מלא
export function fastTick() { bLeft = 1; }
function buildBlock(i) {
  const X = ORIGIN + (i % BN) * BS - BG, Z = ORIGIN + Math.floor(i / BN) * BS - BG, o = bUsed * BM * BM;
  if (X + BM * BG > 3323 && X < 3362 && Z + BM * BG > 808 && Z < 854) return -1; // החצר המדורגת של הבית
  for (let b = 0; b < BM; b++) for (let a = 0; a < BM; a++) _bd[o + b * BM + a] = heightAt(X + a * BG, Z + b * BG);
  bUsed++;
  for (let b = 1; b < BM - 2; b++) for (let a = 1; a < BM - 2; a++) {
    const x = X + (a + 0.5) * BG, z = Z + (b + 0.5) * BG;
    if (!(Math.abs(blockAt(bUsed - 1, x, z, X, Z) - heightAt(x, z)) < FAST_ERR)) { bUsed--; return -1; }
  }
  return bUsed;
}
function blockAt(n, x, z, X, Z) {
  const u = (x - X) / BG, v = (z - Z) / BG; let a = Math.floor(u), b = Math.floor(v);
  const s = u - a, t = v - b, o = n * BM * BM + (b - 1) * BM + a - 1, D = _bd;
  const s2 = s * s, s3 = s2 * s, t2 = t * t, t3 = t2 * t;
  const p0 = (-s3 + 2 * s2 - s) / 2, p1 = (3 * s3 - 5 * s2 + 2) / 2, p2 = (-3 * s3 + 4 * s2 + s) / 2, p3 = (s3 - s2) / 2;
  const r0 = p0 * D[o] + p1 * D[o + 1] + p2 * D[o + 2] + p3 * D[o + 3], r1 = p0 * D[o + 7] + p1 * D[o + 8] + p2 * D[o + 9] + p3 * D[o + 10];
  const r2 = p0 * D[o + 14] + p1 * D[o + 15] + p2 * D[o + 16] + p3 * D[o + 17], r3 = p0 * D[o + 21] + p1 * D[o + 22] + p2 * D[o + 23] + p3 * D[o + 24];
  return ((-t3 + 2 * t2 - t) * r0 + (3 * t3 - 5 * t2 + 2) * r1 + (-3 * t3 + 4 * t2 + t) * r2 + (t3 - t2) * r3) / 2;
}
export function heightFast(x, z) {
  const a = Math.floor((x - ORIGIN) / BS), b = Math.floor((z - ORIGIN) / BS);
  if (!(a >= 0 && b >= 0 && a < BN && b < BN)) return heightAt(x, z);
  if (_bs === null) { _bs = new Int16Array(BN * BN); _bh = new Uint8Array(BN * BN); _bd = new Float64Array((BMAX + 1) * BM * BM); }
  const i = b * BN + a, n = _bs[i];
  if (n > 0) return blockAt(n - 1, x, z, ORIGIN + a * BS - BG, ORIGIN + b * BS - BG);
  if (n === 0) {
    if (_bh[i] < HOT) _bh[i]++;
    else if (bLeft > 0) { bLeft--; if (bUsed >= BMAX) { bUsed = 0; _bs.fill(0); _bh.fill(0); } _bs[i] = buildBlock(i); }
  }
  return heightAt(x, z);
}
export const fastStats = () => ({ used: bUsed, exact: _bs ? _bs.reduce((q, v) => q + (v < 0 ? 1 : 0), 0) : 0 });
// הגובה בלי אי הדקל — לאריחי השטח בלבד (world/terrain_gen.js): הקרקע של האי מצוירת ברשת מדויקת משלה (city/island/ground.js),
// והאריחים (עד 50 מ' לתא במרחק) ממשיכים לצייר מתחתיה את קרקעית הים. בלי מטמון (נקרא בבניית אריחים, כל נקודה פעם אחת)
// השטח הטבעי ביבשה רחוק מהחוף, מהנהר ומהאזורים השטוחים (fbm וגבעות) — אותו חישוב כמו ב-heightCalc, ולכן בלי תפר ב-z = 0
function landAt(x, z) {
  let land = 7 + 4 * fbm(x / 900, z / 900, 3);
  const nb = noiseB(x / 220, z / 220);
  for (let i = 0; i < NH; i++) { const o = i * 4, dx = x - HT[o], dz = z - HT[o + 1], r = HT[o + 3], d2 = (dx * dx + dz * dz) / (r * r); if (d2 < 9) land += HT[o + 2] * Math.exp(-d2) * (1 + 0.12 * nb); }
  return land;
}
setNorthBase(landAt, noise2);
const _gv = HC; // תא נפרד בסוף טבלת הערכים
// רציף המכולות (r5-port): הקיר אנכי (city/portquay.js), והרשת של השטח דלילה (4–25 מ' לתא) — בלי זה מדרון חול יוצא מהקיר אל המים.
// לכן מתחת לבטון ובקרקעית שלידו השטח המצויר יורד עמוק; הפיזיקה (heightAt) לא משתנה: עומדים על הבטון ב-2.6
export function seabedAt(x, z) {
  if (x > 1181 && x < 1219 && z > 2579 && z < 2997) return -9;
  _q[0] = x; _q[1] = z; heightCalc(_gv); return _hv[_gv];
}
// הגובה — נכתב ישר לתא k במטמון (סבב 6, הקצאות: heightCalc גדולה מדי ל-inline, ומספר שמוחזר ממנה "נארז")
function heightCalc(k) {
  const x = _q[0], z = _q[1];
  const inB = x > BL.x0 && x < BL.x1 && z > BL.z0 && z < BL.z1;
  if (z < -2 && inNorthLand(x, z)) { const v = northHeight(x, z, landAt(x, z)); _hv[k] = inB ? baseLand(x, z, v) : v; return; } // הצפון (north.js)
  // דרך הגבעה: קודם היעד והמשקל של כל רצועה. על הדרך עצמה (משקל 1) אין צורך לחשב את הגבעה שמתחתיה
  let on = -1, hr = false;
  if (hrN > 0 && x > HR_X0 && x < HR_X1 && z > HR_Z0 && z < HR_Z1) for (let i = 0; i < hrN; i++) {
    const q = STRIPS[i]; _sw[i] = 0;
    if (x > q.X0 && x < q.X1 && z > q.Z0 && z < q.Z1) q.probe(i, x, z);
    if (_sw[i] > 0) { hr = true; if (_sw[i] === 1) on = i; }
  }
  // (לא במגרש של בית השכן, x 3325–3360, z 810–852: שם siteHeight של דגם 7 רץ בסוף הפונקציה, על התוצאה)
  if (on >= 0 && !(x > 3325 && x < 3360 && z > 810 && z < 852)) { let h = _sy[on]; for (let i = on + 1; i < hrN; i++) h += (_sy[i] - h) * _sw[i]; _hv[k] = h; return; }
  const sea = seaAt(_q);
  const isl = sea && islandAt(_q);
  coastInto(_q);
  const cd = _cd[0];
  let t; // smoothstep ו-lerp, כתובים במקום (~13 קריאות — מעבר לתקציב ה-inline של V8, וכל אחת ארזה את הארגומנטים והתוצאה)
  if (sea && !isl) {
    // קרקעית המפרץ: יורדת בהדרגה עד כ-22 מטר
    const depth = Math.min(22, 0.085 * cd + 0.0004 * cd * cd);
    t = Math.min(1, Math.max(0, (cd - 0) / (120 - 0))); t = t * t * (3 - 2 * t); // smoothstep(0, 120, cd)
    nbIo[0] = x / 300; nbIo[1] = z / 300; nbBody(); // noiseB(x / 300, z / 300)
    _hv[k] = -depth + 1.5 * nbIo[2] * t;
    return;
  }
  let h;
  if (isl) {
    // האי: גבעה נמוכה עם צוקים קטנים במערב
    fbmInto(260, 11, -5, 2);
    const top = 15 + 7 * _fb[0];
    t = Math.min(1, Math.max(0, (cd - 15) / (160 - 15))); t = t * t * (3 - 2 * t); // smoothstep(15, 160, cd)
    const low = Math.min(1.5, cd / 25);
    h = low + (top - low) * t;
  } else {
    fbmInto(900, 0, 0, 3);
    let land = 7 + 4 * _fb[0];
    // (סבב 4, מהירות: הגבעות מטבלה שטוחה — עם גישה לשדות של אובייקט (g.x…) ‏V8 עשה ל-heightCalc ‏deopt חוזר
    //  "Insufficient type feedback for generic named access", ‏~3 בשנייה בנסיעה, ובינתיים קוד לא ממוטב שמקצה
    //  מספר לכל פעולה (~150 ק"ב לצעד). אותה תוצאה בדיוק.)
    let nb = 0, nbOk = false; // הרעש זהה לכל הגבעות בנקודה — מחשבים פעם אחת (r5: האזור עם כמה גבעות היה היקר במפה)
    const hc = cellIdx(_q), hE = hc < 0 ? NH : HS[hc + 1];
    for (let n = hc < 0 ? 0 : HS[hc]; n < hE; n++) {
      const o = (hc < 0 ? n : HL[n]) * 4;
      const dx = x - HT[o], dz = z - HT[o + 1], r = HT[o + 3], d2 = (dx * dx + dz * dz) / (r * r);
      if (d2 < 9) {
        if (!nbOk) { nbIo[0] = x / 220; nbIo[1] = z / 220; nbBody(); nb = nbIo[2]; nbOk = true; } // noiseB(x / 220, z / 220)
        land += HT[o + 2] * Math.exp(-d2) * (1 + 0.12 * nb);
      }
    }
    // החוף: חול נמוך ליד המים, עלייה הדרגתית פנימה
    const shore = Math.min(1.5, cd / 30);
    t = Math.min(1, Math.max(0, (cd - 25) / (260 - 25))); t = t * t * (3 - 2 * t); // smoothstep(25, 260, cd)
    h = shore + (land - shore) * t;
  }
  // הנהר: אפיק, גדה, ועמק רחב
  const ri = riverAt(_q, _ri);
  const edge = ri.edge, hw = ri.hw; // (כנ"ל — כל השדות נקראים מחוץ לענפים)
  if (edge < 0) {
    t = Math.min(1, Math.max(0, (-edge - 0) / (hw * 0.6 - 0))); t = t * t * (3 - 2 * t); // smoothstep(0, hw * 0.6, -edge)
    h = RIVER_LEVEL - 1.2 - 2.0 * t;
  } else if (edge < 400) {
    t = Math.min(1, Math.max(0, (edge - 0) / (14 - 0))); t = t * t * (3 - 2 * t); // smoothstep(0, 14, edge)
    const bank = RIVER_LEVEL + (1.8 - RIVER_LEVEL) * t;
    t = Math.min(1, Math.max(0, (edge - 10) / (380 - 10))); t = t * t * (3 - 2 * t); // smoothstep(10, 380, edge)
    h = bank + (Math.max(h, bank) - bank) * t;
  }
  // אזורים שטוחים (רק ביבשה, לא בנהר)
  if (edge > 0) {
    const ci = cellIdx(_q), fl = ci >= 0 ? _acc.flatCells[ci] : ALL_FLATS;
    for (let n = 0; n < fl.length; n++) {
      const i = fl[n], fb = FT[i * 2], fh = FT[i * 2 + 1];
      polyDistInto(FPOLY[i], _q);
      const d = _pd[0];
      if (d < fb + 1e-9) {
        t = Math.min(1, Math.max(0, (d - 0) / (fb - 0))); t = t * t * (3 - 2 * t); // smoothstep(0, fb, d)
        const w = fb ? 1 - t : 1;
        t = Math.min(1, Math.max(0, (edge - 0) / (25 - 0))); t = t * t * (3 - 2 * t); // smoothstep(0, 25, edge)
        h = h + (fh - h) * (w * t);
      }
    }
  }
  if (hr) for (let i = 0; i < hrN; i++) h += (_sy[i] - h) * _sw[i];
  if (inB) h = baseLand(x, z, h);
  _hv[k] = h;
  if (x > 3325 && x < 3360 && z > 810 && z < 852) _hv[k] = siteHeight(x, z, _hv[k]); // המגרש של בית השכן (homesite.js) — אחרי דרך הגבעה
}
// שיפוע (מטר למטר) — לבדיקות ולשדה הכיוונים של הגבעות
export function gradAt(x, z, e = 4) {
  return [(heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e)];
}
export const TERRAIN_PARAMS = { seed: WORLD_SEED, seaLevel: SEA_LEVEL, riverLevel: RIVER_LEVEL, size: WORLD_SIZE, hills: HILLS, flats: FLATS.map(f => f.id), source: 'src/shared/terrain.js' };
