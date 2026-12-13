// השלד המתוכנן ביד: רובעים, כבישים ראשיים, אתרים שמורים, עוגני מקומות.
import { catmull, offsetLine, rectPoly, ellipsePoly, pointInPoly, resample } from './geom.mjs';
import { SEA_POLY, ISLAND_POLY, RIVER_LINE, riverHalfWidth, RIVER_LENGTH, riverInfo } from '../../src/shared/terrain.js';

// ---- מרכז העסקים: רשת. ציר A1 (שדרות העצמאות) הוא קו הרשת ----
export const GRID_O = [1975, 1150];
const vlen = Math.hypot(50, 850);
export const GV = [50 / vlen, 850 / vlen];          // לאורך A1 (דרומה)
export const GU = [GV[1], -GV[0]];                   // ניצב (מזרחה)
export const GRID_ANGLE = Math.atan2(GV[1], GV[0]);
export const gridPt = (a, b) => [GRID_O[0] + a * GU[0] + b * GV[0], GRID_O[1] + a * GU[1] + b * GV[1]];
export const BLOCK_A = 95, BLOCK_B = 87.5;
export function gridRect(a0, a1, b0, b1) { return [gridPt(a0, b0), gridPt(a1, b0), gridPt(a1, b1), gridPt(a0, b1)]; }

// עוזר: קו עם פינות קשות ([x,z,1]) — כל קטע טבעי מוחלק
export function smoothCorners(pts, step = 12) {
  const out = []; let run = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    run.push(pts[i]);
    if (pts[i][2] === 1 || i === pts.length - 1) {
      let sm = run.length > 2 ? catmull(run, step) : resample(run.map(p => [p[0], p[1]]), step);
      if (out.length) sm = sm.slice(1);
      for (const p of sm) out.push([p[0], p[1]]);
      run = [pts[i]];
    }
  }
  return out;
}

// ---- הכביש הטבעתי ----
export const RING_CTRL = [[1060, 650], [1500, 440], [2200, 390], [2800, 560], [3230, 1000], [3560, 1450], [3700, 2150], [3560, 2760], [2980, 3150], [2250, 3260], [1600, 3120], [1450, 2680], [1190, 2400], [1112, 1950], [1100, 1500], [1078, 1050]];
export const RING = catmull(RING_CTRL, 12, true);

// ---- רובעים (נבדקים לפי הסדר; האחרון מכסה הכול) ----
export const DISTRICTS = [
  { id: 'island', name: 'האי', style: 'island', poly: ISLAND_POLY },
  { id: 'downtown', name: 'מרכז העסקים', style: 'downtown', poly: [gridPt(-392, -12), gridPt(487, -12), gridPt(487, 887), gridPt(-392, 887)] },
  { id: 'oldtown', name: 'העיר העתיקה', style: 'oldtown', poly: [[1125, 1395], [1595, 1395], [1615, 1600], [1640, 2040], [1560, 2240], [1150, 2300]] },
  { id: 'marina', name: 'המרינה והטיילת', style: 'marina', poly: [[480, 360], [1060, 640], [1078, 1050], [1100, 1500], [1112, 1950], [1185, 2390], [870, 2360], [760, 900]] },
  { id: 'port_airport', name: 'הנמל ושדה התעופה', style: 'port_airport', poly: [[870, 2360], [1185, 2390], [1450, 2680], [1600, 3120], [2250, 3260], [2980, 3150], [2900, 4000], [80, 4000], [80, 3600], [900, 3300]] },
  { id: 'sports', name: 'קריית התערוכות', style: 'sports', poly: [[2980, 3150], [3560, 2760], [4000, 2620], [4000, 4000], [2900, 4000]] },
  { id: 'hills', name: 'הגבעות', style: 'hills', poly: [[2520, 0], [4000, 0], [4000, 1480], [3620, 1460], [3560, 1450], [3230, 1000], [2800, 560], [2480, 320]] },
  { id: 'suburbs', name: 'הפרברים', style: 'suburbs', poly: RING_CTRL },
  { id: 'rural', name: 'השדות והחורש', style: 'rural', poly: [[0, 0], [4000, 0], [4000, 4000], [0, 4000]] },
];
export function districtAt(x, z) { for (const d of DISTRICTS) if (pointInPoly(x, z, d.poly)) return d; return DISTRICTS[DISTRICTS.length - 1]; }

// ---- קו החוף: x של החוף בגובה z (בין minX ל-maxX) ----
export function coastX(z, minX = 600, maxX = 1300) {
  let best = null;
  for (let i = 0; i < SEA_POLY.length; i++) {
    const a = SEA_POLY[i], b = SEA_POLY[(i + 1) % SEA_POLY.length];
    if ((a[1] > z) === (b[1] > z)) continue;
    const x = a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]);
    if (x >= minX && x <= maxX && (best === null || x > best)) best = x;
  }
  return best;
}

// קו הנהר מוסט (צפון = חיובי לצד שמאל של כיוון הזרימה מערבה)
export function riverOffset(sideSign, extra, xmin, xmax) {
  const out = [];
  const n = RIVER_LINE.length;
  let s = 0;
  for (let i = 0; i < n; i++) {
    if (i) s += Math.hypot(RIVER_LINE[i][0] - RIVER_LINE[i - 1][0], RIVER_LINE[i][1] - RIVER_LINE[i - 1][1]);
    const p = RIVER_LINE[i]; if (p[0] < xmin || p[0] > xmax) continue;
    const a = RIVER_LINE[Math.max(0, i - 1)], b = RIVER_LINE[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    // הזרימה מערבה (tx<0); הצד השמאלי (נורמל (tz,-tx)) הוא דרום... מחשבים לפי סימן z
    let nx = -tz, nz = tx; if (nz > 0) { nx = -nx; nz = -nz; } // נורמל צפוני (z שלילי)
    const d = (riverHalfWidth(s) + extra) * sideSign;
    out.push([p[0] + nx * d, p[1] + nz * d]);
  }
  return out;
}

// ---- כבישים מתוכננים ----
// כל כביש: name, cls, pts (נקודות בקרה), opts: attach (רדיוס חיבור בקצוות), seed (זרעים לגידול), tag, bridgeType, closed
export function handRoads() {
  const R = [];
  R.push({ id: 'ring', name: 'כביש הטבעת', cls: 'highway', line: RING, closed: true, barrier: true, bridgeType: 'beam', seed: false });
  // A1 — שדרות העצמאות (צפון–דרום, דרך מרכז העסקים והגשר התלוי)
  R.push({ id: 'a1', name: 'שדרות העצמאות', cls: 'avenue', line: smoothCorners([[1990, 395], [1972, 800], [GRID_O[0], GRID_O[1], 1], [...gridPt(0, 875), 1], [2050, 2250], [2095, 2600], [2170, 2950], [2232, 3262]]), attach: 45, seed: true, bridgeType: 'suspension' });
  // A3 — שדרות הנביאים (מערב–מזרח)
  R.push({ id: 'a3', name: 'שדרות הנביאים', cls: 'avenue', line: smoothCorners([[1100, 1480], [1350, 1497], [...gridPt(-380, 350), 1], [...gridPt(475, 350), 1], [2900, 1442], [3250, 1450], [3562, 1452]]), attach: 45, seed: true });
  // A11 — דרך השוק (מהטבעת דרך השוק אל המרכז)
  R.push({ id: 'a11', name: 'דרך השוק', cls: 'avenue', line: smoothCorners([[1110, 1842], [1220, 1800], [1330, 1792], [1460, 1832], [...gridPt(-380, 700), 1], [...gridPt(0, 700), 1]]), attach: 45, seed: true });
  // A2 — טיילת הדקלים (לאורך המפרץ)
  const prom = [[1062, 660], [930, 760], [870, 900], [960, 985], [985, 1110], [975, 1250], [915, 1330]];
  for (let z = 1400; z <= 2200; z += 100) prom.push([coastX(z) + 52, z]);
  prom.push([985, 2265], [1145, 2238]);
  R.push({ id: 'a2', name: 'טיילת הדקלים', cls: 'avenue', line: catmull(prom, 12), attach: 45, seed: true, tag: 'promenade' });
  // רחוב המפרש — מקביל לטיילת, בין הטיילת לטבעת
  const mar = [[975, 1292]]; for (let z = 1400; z <= 2150; z += 125) mar.push([coastX(z) + 150, z]); mar.push([1062, 2245]);
  R.push({ id: 'mar2', name: 'רחוב המפרש', cls: 'street', line: catmull(mar, 12), attach: 40, seed: true });
  // דרך הרכס — מעיקול הסיכה המזרחי לאורך הרכס ובחזרה לטבעת
  R.push({ id: 'ridge', name: 'דרך הרכס', cls: 'street', line: catmull([[3556, 724], [3700, 745], [3815, 880], [3800, 1100], [3700, 1300], [3600, 1452]], 12), attach: 45, seed: true, tag: 'scenic' });
  // A4 — שדרות הנהר (הגדה הדרומית)
  R.push({ id: 'a4', name: 'שדרות הנהר', cls: 'avenue', line: catmull([[1268, 2492], [1500, 2405], [1750, 2295], [2050, 2250], [2250, 2310], [2500, 2285], [2750, 2145], [2960, 2100], [3200, 2160], [3450, 2125], [3688, 2245]], 12), attach: 45, seed: true });
  // רחוב הנהר — לאורך הגדה הצפונית בעיר העתיקה (המוסך של טורבו)
  R.push({ id: 'oldriver', name: 'רחוב הגדה', cls: 'street', line: catmull([[1150, 2236], ...riverOffset(1, 34, 1260, 1600).reverse(), [1640, 2080]], 12).filter(p => true), attach: 40, seed: true });
  // A5 — דרך הנמל
  R.push({ id: 'a5', name: 'דרך הנמל', cls: 'avenue', line: catmull([[1500, 2800], [1400, 2802], [1305, 2800]], 12), attach: 45, seed: false });
  R.push({ id: 'quay', name: 'רחוב הרציף', cls: 'street', line: catmull([[1300, 2550], [1300, 2800], [1300, 3045]], 12), attach: 30, seed: false });
  R.push({ id: 'portn', name: 'רחוב המנופים', cls: 'street', line: catmull([[1300, 2550], [1170, 2470], [1190, 2400]], 12), attach: 30, seed: false });
  // A6 — דרך שדה התעופה + דרך הטרמינל
  R.push({ id: 'a6', name: 'דרך שדה התעופה', cls: 'avenue', line: catmull([[1900, 3192], [1900, 3270], [1900, 3345]], 12), attach: 45, seed: false });
  R.push({ id: 'term', name: 'דרך הטרמינל', cls: 'street', line: catmull([[1640, 3345], [1900, 3345], [2160, 3345]], 12), attach: 10, seed: false });
  // A7 — דרך הגבעה (מפותלת, עם עיקולי סיכה)
  R.push({ id: 'a7', name: 'דרך הגבעה', cls: 'street', line: serpentine(), attach: 45, seed: true, tag: 'serpentine' });
  // A8 — שדרות האצטדיון + גישה למסלול
  R.push({ id: 'a8', name: 'שדרות היכל התערוכות', cls: 'avenue', line: catmull([[3272, 2958], [3300, 3150], [3320, 3330], [3315, 3520], [3270, 3720]], 12), attach: 45, seed: false });
  R.push({ id: 'pit', name: 'דרך הפיטים', cls: 'street', line: catmull([[3317, 3430], [3385, 3430]], 12), attach: 30, seed: false });
  R.push({ id: 'track', name: 'מסלול המירוצים', cls: 'avenue', line: catmull(TRACK_CTRL, 10, true), closed: true, barrier: true, tag: 'racetrack', seed: false });
  // A9 — גשר האי ודרך המגדלור
  R.push({ id: 'a9', name: 'גשר האי', cls: 'avenue', line: catmull([[coastX(2040) + 52, 2040], [700, 2040], [560, 2040]], 12), attach: 45, barrier: true, bridgeType: 'long', seed: false });
  R.push({ id: 'isl', name: 'דרך המגדלור', cls: 'street', line: catmull(ISLAND_LOOP, 12, true), closed: true, seed: true });
  R.push({ id: 'lhl', name: 'שביל המגדלור', cls: 'lane', line: catmull([[262, 2050], [235, 2052], [214, 2050]], 8), attach: 30, seed: false });
  R.push({ id: 'harb', name: 'רחוב הדייגים', cls: 'lane', line: catmull([[470, 1890], [505, 1850], [520, 1830]], 8), attach: 30, seed: false });
  // A10 — שדרות הארזים (פרברים צפוניים)
  R.push({ id: 'a10', name: 'שדרות הארזים', cls: 'avenue', line: catmull([[2985, 745], [2905, 1100], [2885, 1446], [2860, 1700], [2845, 1885]], 12), attach: 45, seed: true });
  // A12 — שדרות האלונים (פרברים דרומיים)
  R.push({ id: 'a12', name: 'שדרות האלונים', cls: 'avenue', line: catmull([[2760, 2140], [2725, 2500], [2680, 2850], [2650, 3205]], 12), attach: 45, seed: true });
  R.push({ id: 's1', name: 'רחוב השקד', cls: 'street', line: catmull([[3250, 1450], [3255, 1700], [3262, 1920]], 12), attach: 40, seed: true });
  R.push({ id: 's2', name: 'רחוב התאנה', cls: 'street', line: catmull([[3170, 2153], [3150, 2500], [3110, 2880]], 12), attach: 40, seed: true });
  R.push({ id: 's3', name: 'רחוב הרימון', cls: 'street', line: catmull([[2093, 2580], [2400, 2610], [2723, 2620]], 12), attach: 40, seed: true });
  // דרך הכף (הלשון הצפונית)
  R.push({ id: 'cape', name: 'דרך הכף', cls: 'street', line: catmull([[1062, 660], [880, 560], [680, 445], [480, 345], [300, 250]], 12), attach: 45, seed: true });
  // דרכים כפריות
  R.push({ id: 'r1', name: 'דרך החורש', cls: 'lane', line: catmull([[1500, 440], [1520, 260], [1700, 120], [2100, 80]], 12), attach: 45, seed: true });
  R.push({ id: 'r2', name: 'דרך הכרמים', cls: 'lane', line: catmull([[3700, 2150], [3850, 2350], [3880, 2600]], 12), attach: 45, seed: true });
  return R;
}
export const TRACK_CTRL = [[3420, 3255], [3700, 3195], [3862, 3330], [3872, 3560], [3780, 3765], [3580, 3800], [3480, 3720], [3470, 3610], [3395, 3560], [3385, 3420]];
export const ISLAND_LOOP = [[300, 1880], [430, 1850], [525, 1910], [540, 2040], [505, 2180], [400, 2240], [295, 2190], [262, 2050]];

function serpentine() {
  // מסלול זיגזג על המדרון הדרומי של הגבעה, עם עיקולי סיכה ברדיוס ~38 מטר
  const rows = [[3230, 1000, 3560, 960], [3560, 884, 3245, 862], [3245, 786, 3520, 762], [3520, 686, 3300, 672], [3300, 596, 3420, 578]];
  const pts = [];
  for (let k = 0; k < rows.length; k++) {
    const [x0, z0, x1, z1] = rows[k];
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / 12));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const bulge = -Math.sin(t * Math.PI) * 12;
      pts.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t + bulge]);
    }
    if (k < rows.length - 1) {
      // עיקול סיכה: חצי מעגל מסוף השורה לתחילת הבאה
      const nx = rows[k + 1][0], nz = rows[k + 1][1];
      const cx = (x1 + nx) / 2, cz = (z1 + nz) / 2, r = Math.hypot(nx - x1, nz - z1) / 2;
      const dir = x1 > x0 ? 1 : -1; // בולט החוצה בכיוון הנסיעה
      const a0 = Math.atan2(z1 - cz, x1 - cx);
      for (let i = 1; i < 12; i++) {
        const a = a0 - dir * Math.PI * i / 12;
        pts.push([cx + Math.cos(a) * r * (dir > 0 ? 1 : 1), cz + Math.sin(a) * r]);
      }
    }
  }
  return pts;
}

// ---- רשת מרכז העסקים (קווים ישרים, נחתכים לפי הרובע והאתרים) ----
export const DT_SITES = {
  // [a0,a1,b0,b1] במרחב הרשת
  mall: [190, 380, 0, 175],
  square: [-95, 0, 525, 612.5],
};
export function downtownGrid() {
  const lines = [];
  const NS_NAMES = ['רחוב המסחר', 'רחוב הבורסה', 'רחוב המדע', 'רחוב הספר', '', 'רחוב האומנים', 'רחוב הנחושת', 'רחוב המהנדסים', 'רחוב המדפיסים', 'רחוב הזכוכית'];
  const EW_NAMES = ['רחוב הכרמל', 'רחוב הגליל', 'רחוב הנגב', 'רחוב הגולן', '', 'רחוב השרון', 'רחוב הערבה', 'רחוב העמק', '', 'רחוב הירדן', 'רחוב התבור'];
  for (let j = -4; j <= 5; j++) {
    if (j === 0) continue; // A1
    const a = j * BLOCK_A;
    if (a > 475 || a < -380) continue;
    let segs = [[0, 875]];
    segs = cutSites(segs, s => s[0] < a && a < s[1], s => [s[2], s[3]]);
    for (const [b0, b1] of segs) lines.push({ name: NS_NAMES[j + 4] || 'רחוב הספר', pts: [gridPt(a, b0), gridPt(a, b1)], ends: [b0, b1], dir: 'ns' });
  }
  for (let k = 0; k <= 10; k++) {
    if (k === 4 || k === 8) continue; // A3, A11
    const b = k * BLOCK_B;
    if (b > 875) continue;
    let segs = [[-380, 475]];
    segs = cutSites(segs, s => s[2] < b && b < s[3], s => [s[0], s[1]]);
    for (const [a0, a1] of segs) lines.push({ name: EW_NAMES[k] || 'רחוב התבור', pts: [gridPt(a0, b), gridPt(a1, b)], ends: [a0, a1], dir: 'ew' });
  }
  return lines;
}
function cutSites(segs, hits, range) {
  for (const s of Object.values(DT_SITES)) {
    if (!hits(s)) continue;
    const [c0, c1] = range(s);
    const out = [];
    for (const [x0, x1] of segs) {
      if (c1 <= x0 || c0 >= x1) { out.push([x0, x1]); continue; }
      if (c0 > x0) out.push([x0, c0]);
      if (c1 < x1) out.push([c1, x1]);
    }
    segs = out;
  }
  return segs;
}

// ---- אתרים ושטחים (בלי כבישים אורגניים ובלי בניינים רגילים) ----
export function areas() {
  const A = [];
  const add = (id, kind, poly, name, extra = {}) => A.push({ id, kind, name: name || null, poly, ...extra });
  add('city_square', 'plaza', gridRect(-95 + 6, 0 - 9, 525 + 6, 612.5 - 6), 'כיכר העיר');
  add('mall_site', 'site', gridRect(190 + 6, 380 - 6, 0 + 6, 175 - 6));
  add('market', 'plaza', rectPoly(1335, 1832, 0.998, 0.06, 58, 40), 'כיכר השוק');
  add('city_park', 'park', [[2575, 1525], [2820, 1500], [2828, 1850], [2620, 1935], [2560, 1760]], 'פארק העיר');
  add('north_park', 'park', [[1560, 600], [1820, 560], [1850, 820], [1640, 900], [1540, 760]], 'יער הצפון');
  add('south_park', 'park', [[2240, 2760], [2470, 2730], [2520, 2960], [2300, 3010], [2230, 2880]], 'פארק הדרום');
  add('west_park', 'park', [[1180, 900], [1380, 860], [1420, 1080], [1220, 1130]], 'גן הרכבת');
  add('hospital_site', 'site', rectPoly(2640, 1310, 1, 0, 150, 110));
  // פארקי הנהר (רצועה לאורך הגדות)
  const pn = riverOffset(1, 0, 1660, 3650), pn2 = riverOffset(1, 48, 1660, 3650);
  add('river_park_n', 'park', pn.concat(pn2.reverse()), 'פארק הנהר');
  const ps = riverOffset(-1, 0, 1230, 3650), ps2 = riverOffset(-1, 52, 1230, 3650);
  add('river_park_s', 'park', ps.concat(ps2.reverse()), 'פארק הנהר הדרומי');
  // החול בין קו המים לטיילת
  const sandW = [], sandE = [];
  for (let z = 1290; z <= 1990; z += 25) { const cx = coastX(z); sandW.push([cx - 4, z]); sandE.push([cx + 40, z]); }
  add('sand', 'sand', sandW.concat(sandE.reverse()), 'רצועת החול');
  // שדה התעופה
  add('airport', 'airfield', [[880, 3372], [2790, 3372], [2790, 3760], [880, 3760]], 'שדה התעופה');
  add('runway', 'runway', rectPoly(1825, 3600, 1, 0, 1750, 48));
  add('taxiway', 'taxiway', rectPoly(1825, 3515, 1, 0, 1600, 22));
  add('taxi_w', 'taxiway', rectPoly(1035, 3557, 0, 1, 18, 70));
  add('taxi_e', 'taxiway', rectPoly(2615, 3557, 0, 1, 18, 70));
  add('taxi_m', 'taxiway', rectPoly(1900, 3480, 0, 1, 20, 50));
  add('apron', 'apron', rectPoly(1900, 3462, 1, 0, 520, 46));
  // הנמל
  add('port_yard', 'yard', [[1212, 2560], [1288, 2560], [1288, 3040], [1212, 3040]], 'אזור המכולות');
  add('port_yard2', 'yard', [[1312, 2580], [1385, 2580], [1385, 2785], [1312, 2785]]);
  add('port_yard3', 'yard', [[1312, 2818], [1385, 2818], [1385, 3040], [1312, 3040]]);
  // קריית הספורט
  add('stadium_site', 'site', ellipsePoly(3090, 3385, 175, 150, 24));
  add('track_infield', 'infield', catmull(TRACK_CTRL, 30, true));
  add('stadium_parking', 'parking', rectPoly(3160, 3640, 1, 0, 150, 90));
  add('lookout', 'plaza', ellipsePoly(3452, 552, 26, 22, 12), 'התצפית');
  // מרינה: רציפים צפים ושובר גלים (במים)
  // הרציפים מגיעים עד החוף (x=936) — הולכים עליהם ברגל אל הסירה (דוח התקיעות ch4-6, m19)
  for (let i = 0; i < 4; i++) add('pier_' + i, 'pier', rectPoly(888, 1050 + i * 45, 1, 0, 96, 5));
  add('breakwater', 'breakwater', rectPoly(800, 1120, 0.15, 0.99, 170, 10));
  add('isl_pier', 'pier', rectPoly(548, 1800, 0.7, -0.7, 50, 6));
  add('ferry_pier', 'pier', rectPoly(894, 1232, 1, 0, 68, 6));
  return A;
}
// אזורים שאסור לגדל בהם רחובות אורגניים
export const NO_ROAD_KINDS = new Set(['plaza', 'site', 'park', 'sand', 'airfield', 'runway', 'taxiway', 'apron', 'yard', 'infield', 'parking']);
export const NO_BUILD_KINDS = new Set(['plaza', 'site', 'park', 'sand', 'airfield', 'runway', 'taxiway', 'apron', 'yard', 'infield', 'parking', 'pier', 'breakwater']);

// מרכזי הפרברים (שדות מעגליים + כיכרות)
export const SUBURB_CENTERS = [[2895, 1150], [2885, 1446], [3255, 1700], [2725, 2500], [3150, 2500], [2400, 2610], [1850, 900], [2450, 820], [2240, 2860]];
export const OLDTOWN_CENTER = [1335, 1832];

// עוגני המקומות (POI): מיקום מקורב; המיקום הסופי מחושב ליד כביש
export const POI_ANCHORS = {
  garage_turbo: { at: [1420, 2165], name: 'המוסך של טורבו', fp: [22, 18], h: 7, style: 'garage', near: 'oldriver' },
  mega_motors: { at: gridPt(380 + 40, 612), name: 'מגה־מוטורס', fp: [55, 32], h: 12, style: 'showroom' },
  radio_station: { at: gridPt(-240, 150), name: 'קול טורבו', fp: [30, 26], h: 34, style: 'radio' },
  city_square: { at: gridPt(-47.5, 568.75), name: 'כיכר העיר', area: 'city_square' },
  city_hall: { at: gridPt(-145, 568), name: 'העירייה', fp: [60, 40], h: 24, style: 'civic' },
  archive: { at: gridPt(-145, 660), name: 'ארכיון העירייה', fp: [34, 26], h: 14, style: 'civic' },
  hospital: { at: [2640, 1310], name: 'בית החולים', fp: [110, 70], h: 30, style: 'hospital', site: 'hospital_site' },
  police_hq: { at: gridPt(380, 740), name: 'מטה המשטרה', fp: [48, 34], h: 18, style: 'civic' },
  fire_station: { at: [1545, 1560], name: 'תחנת הכיבוי', fp: [34, 24], h: 9, style: 'firehouse' },
  mall: { at: gridPt(285, 87.5), name: 'הקניון', fp: [150, 95], h: 20, style: 'mall', site: 'mall_site' },
  old_town_market: { at: [1335, 1832], name: 'השוק', area: 'market' },
  promenade: { at: [coastX(1650) + 52, 1650], name: 'הטיילת', road: 'a2' },
  beach: { at: [coastX(1600) + 18, 1600], name: 'החוף', area: 'sand' },
  marina: { at: [968, 1180], name: 'המרינה', fp: [22, 14], h: 6, style: 'marina' },
  port_gate: { at: [1400, 2802], name: 'שער הנמל', road: 'a5' },
  port_containers: { at: [1250, 2800], name: 'אזור המכולות', area: 'port_yard' },
  airport_terminal: { at: [1900, 3402], name: 'הטרמינל', fp: [420, 52], h: 18, style: 'terminal', fixed: true },
  airport_runway: { at: [1825, 3600], name: 'המסלול', area: 'runway', heading: 0 },
  stadium: { at: [3090, 3385], name: 'היכל התערוכות', site: 'stadium_site', style: 'stadium', h: 32 },
  racetrack: { at: [3400, 3430], name: 'מסלול המירוצים', road: 'track' },
  hills_lookout: { at: [3452, 552], name: 'התצפית', area: 'lookout' },
  hills_road_top: { at: [3420, 578], name: 'ראש הדרך המפותלת', road: 'a7', roadEnd: true },
  river_bridge_suspension: { name: 'הגשר התלוי', bridgeOf: 'a1' },
  island_bridge: { name: 'גשר האי', bridgeOf: 'a9' },
  island_harbor: { at: [530, 1830], name: 'נמל הדייגים', fp: [20, 10], h: 5, style: 'shed' },
  lighthouse: { at: [196, 2050], name: 'המגדלור', round: 6, h: 34, style: 'lighthouse', fixed: true },
  ring_road_north: { at: [2200, 390], name: 'הטבעת — צפון', road: 'ring' },
  ring_road_south: { at: [2250, 3262], name: 'הטבעת — דרום', road: 'ring' },
  gas_station_1: { at: [1180, 1320], name: 'תחנת דלק — מערב', fp: [26, 18], h: 6, style: 'gas' },
  gas_station_2: { at: [3330, 1170], name: 'תחנת דלק — הגבעות', fp: [26, 18], h: 6, style: 'gas' },
  gas_station_3: { at: [2480, 3160], name: 'תחנת דלק — שדה התעופה', fp: [26, 18], h: 6, style: 'gas' },
  gas_station_4: { at: [3560, 2470], name: 'תחנת דלק — מזרח', fp: [26, 18], h: 6, style: 'gas' },
  shipwreck_site: { at: [450, 2720], name: 'מקום האונייה ששקעה', water: true },
};

// ---- הרכבת (מוגבהת, לולאה) ----
export const RAIL_CTRL = [[1215, 1560], [1500, 1330], [1850, 1255], [2300, 1265], [2750, 1330], [3130, 1560], [3340, 1950], [3270, 2400], [3060, 2820], [2620, 3105], [2060, 3290], [1640, 3215], [1500, 2900], [1360, 2520], [1235, 2270], [1185, 1900]];
export const RAIL_STATIONS = [
  { id: 'st_oldtown', name: 'תחנת העיר העתיקה', near: [1200, 1760] },
  { id: 'st_center', name: 'תחנת המרכז', near: [2000, 1255] },
  { id: 'st_park', name: 'תחנת הפארק', near: [2900, 1400] },
  { id: 'st_suburbs', name: 'תחנת הפרברים', near: [3280, 2350] },
  { id: 'st_sports', name: 'תחנת היכל התערוכות', near: [2850, 3000] },
  { id: 'st_airport', name: 'תחנת שדה התעופה', near: [2000, 3290] },
  { id: 'st_port', name: 'תחנת הנמל', near: [1480, 2850] },
];
