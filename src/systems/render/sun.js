// ציור ואווירה — השמש, הירח ועקומות האור לפי השעה (בלי three: פונקציות טהורות, נבדקות גם ב-node).
// המקור: quarry/world/daynight.js (sunDir — קשת ממזרח דרך הדרום למערב, השקיעה מעל המפרץ שבמערב),
// מותאם לתנ"ך העיצוב (PLAN 15.2): זריחה 06:00 במזרח, שקיעה 19:00 במערב, 72° בצהריים,
// שעת זהב 17:00–18:45 (25° → 3°), דמדומים 18:45–20:00, לילה 20:00–05:30.
// צירים: X מזרחה, Y למעלה, Z דרומה.

export const RISE = 6;
export const SET = 19;
const DEG = Math.PI / 180;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

// עקומה מונוטונית (Fritsch–Carlson) דרך נקודות [x, y]
function monotone(points) {
  const n = points.length, xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// גובה השמש במעלות לפי השעה. ביום — לפי טבלת 15.2; בלילה — מתחת לאופק (עד −40° בחצות)
const ELEV = monotone([
  [-5, -40], [0.5, -40], [4.5, -18], [5.5, -6], [6, 0], [7.5, 15], [12.5, 72], [17, 25], [18.75, 3], [19, 0], [20, -10], [21.5, -25], [24.5, -40], [29, -40],
]);
export function sunElevationDeg(tod) {
  let t = ((tod % 24) + 24) % 24;
  if (t < 0.5) t += 24;
  return ELEV(t);
}

// כיוון השמש (וקטור יחידה): אזימוט ממזרח (06:00) דרך הדרום (12:30) למערב (19:00), ממשיך מתחת לאופק בלילה
export function sunDir(tod) {
  const t = ((tod % 24) + 24) % 24;
  let u = (t - RISE) / (SET - RISE);
  if (u < -0.4) u += 24 / (SET - RISE);
  const az = Math.PI * u;
  const el = sunElevationDeg(t) * DEG;
  return { x: Math.cos(az) * Math.cos(el), y: Math.sin(el), z: Math.sin(az) * Math.cos(el), elevDeg: el / DEG };
}

// הירח: מנוגד לשמש באזימוט, מעט מוסט לדרום (שיראו אותו מעל העיר), גובה מרבי ~55°
export function moonDir(tod) {
  const s = sunDir(tod);
  const el = clamp(-s.elevDeg, -30, 55) * DEG;
  let ax = -s.x, az = -s.z * 0.6 + 0.35;
  const l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
  return { x: ax * Math.cos(el), y: Math.sin(el), z: az * Math.cos(el), elevDeg: el / DEG };
}

// ---------- עקומות האור לפי השעה (PLAN 15.2) ----------
// כל מפתח: [שעה, ערך]; צבעים — מספר hex. אינטרפולציה חלקה בין המפתחות, מחזורית ב-24 שעות.
const K = {
  // סבב 4 (r4-gfx-light): כוונו מחדש יחד עם tone.js ו-sky.js. העיקרון: שמש חמה וחזקה מול צל כחול שמקבל אור מהשמיים
  // (יחס ~3:1 ביום), זריחה/שקיעה מוארות וצבעוניות, ולילה כחול שרואים בו — לא שחור.
  // השמש: צבע ועוצמה
  sunColor: [[5.8, 0xff8a5a], [6.6, 0xffb27a], [7.5, 0xffd9ae], [9, 0xffedd0], [12.5, 0xfff3de], [16, 0xffecca], [17, 0xffcf92], [17.8, 0xffae5e], [18.5, 0xff934a], [18.9, 0xff7a3e], [19.2, 0xff6038]],
  sunInt: [[5.8, 0], [6.3, 1.4], [7, 2.9], [7.5, 3.6], [9, 4.2], [16, 4.2], [17, 4.2], [18, 3.9], [18.5, 3.0], [18.8, 1.7], [19.15, 0.2], [19.3, 0]],
  // אור הסביבה (Hemisphere): שמיים / קרקע / עוצמה
  hemiSky: [[0, 0x4a68b8], [5, 0x4a66b0], [6, 0x7c92c8], [7.5, 0xa6c2e6], [12, 0xa6c8ee], [16.5, 0xaac2e6], [17.6, 0x96b0e0], [18.6, 0x7c92cc], [19.3, 0x6078bc], [20, 0x5068b0], [21, 0x4a68b8]],
  hemiGround: [[0, 0x3a3444], [5.5, 0x3a3444], [6.5, 0x7a6058], [8, 0xa89070], [16.5, 0xa89070], [18, 0x9a6c4c], [19, 0x6a4a4c], [20, 0x3e384a], [21, 0x3a3444]],
  hemiInt: [[0, 0.8], [5, 0.8], [6, 0.68], [7.5, 0.76], [12, 0.84], [16.5, 0.78], [17.6, 0.66], [18.6, 0.66], [19.2, 0.74], [20, 0.8], [21, 0.8]],
  // סביבה מהשמיים (scene.environment) — כמה חזקה
  envInt: [[0, 0.62], [5.5, 0.62], [6.5, 0.42], [8, 0.4], [17, 0.4], [18.6, 0.42], [19.3, 0.52], [20.2, 0.62]],
  // הירח
  moonInt: [[0, 0.5], [5, 0.5], [5.8, 0.15], [6.2, 0], [19.2, 0], [19.8, 0.25], [20.4, 0.5]],
  // החשיפה ועוצמת ה-bloom (הטבלה)
  exposure: [[0, 1.15], [5, 1.15], [6, 1.05], [7, 0.88], [7.8, 0.77], [16.6, 0.77], [17.3, 0.84], [18.6, 0.98], [19.1, 1.05], [19.8, 1.12], [20.4, 1.15]],
  bloom: [[0, 1.0], [5, 1.0], [6, 0.6], [7, 0.45], [7.8, 0.25], [16.6, 0.25], [17.3, 0.45], [18.6, 0.55], [19.1, 0.75], [19.8, 0.9], [20.4, 1.0]],
  // צבע הערפל = האופק (כולל זוהר העיר בלילה), וצבע הפיזור לכיוון השמש
  fog: [[0, 0x1c2446], [4.8, 0x1e2648], [5.6, 0x6a6480], [6.2, 0xe2b08c], [7.2, 0xcfdbe8], [9, 0xb8d6ec], [16, 0xbad6ea], [17, 0xd8d0be], [17.8, 0xeac294], [18.5, 0xf0a474], [19, 0xd0866a], [19.5, 0x8a6a78], [20.1, 0x343a62], [21, 0x1c2446]],
  fogSun: [[0, 0x2c3458], [5.5, 0xb0707a], [6.2, 0xffb678], [7.5, 0xffe9c6], [9, 0xfff4e0], [16, 0xfff2da], [17, 0xffdca0], [17.8, 0xffc070], [18.6, 0xffa055], [19.1, 0xff8a58], [19.6, 0xc06a80], [20.2, 0x4a4470], [21, 0x2c3458]],
  // השמיים: זנית, אמצע, זוהר נמוך לכיוון השמש, קשת ורודה־סגולה, ועוצמת הזוהר
  zenith: [[0, 0x070f28], [5, 0x0c1a3c], [6, 0x224a8c], [7.5, 0x1f64be], [9, 0x1a5cb8], [16.5, 0x1e60b6], [17.5, 0x2460b0], [18.4, 0x20549e], [19, 0x183f80], [19.6, 0x102a60], [20.3, 0x0a1638], [21, 0x070f28]],
  mid: [[0, 0x111d40], [5, 0x1c2e54], [6, 0x7090c0], [7.5, 0x5fa0de], [9, 0x529ae0], [16.5, 0x5c9edc], [17.5, 0x74a8da], [18.4, 0x7c98c8], [19, 0x5a74ac], [19.6, 0x304a84], [20.3, 0x162450], [21, 0x111d40]],
  glowLow: [[5, 0xff5a30], [6.2, 0xff8c38], [7.5, 0xffc880], [17, 0xffc880], [18.4, 0xff8428], [19, 0xff5a1c], [19.8, 0xc83a48]],
  glowHigh: [[5, 0x84587c], [6.2, 0xe49a88], [7.5, 0xe8b8a8], [17.4, 0xecbc98], [18.5, 0xec8a68], [19, 0xd0645c], [19.7, 0x7c4468]],
  glow: [[4.6, 0], [5.4, 0.55], [6.2, 1], [7.4, 0], [16.9, 0], [17.8, 0.4], [18.6, 0.95], [19.1, 1.05], [19.7, 0.65], [20.4, 0]],
  // העננים: הצד המואר והצד המוצל
  cloudLit: [[0, 0x323c66], [5, 0x3c4670], [6, 0xffa888], [7.4, 0xfff0de], [9, 0xffffff], [16.5, 0xffffff], [17.6, 0xffe0b4], [18.5, 0xffa468], [19, 0xf87860], [19.6, 0x7c5c80], [20.3, 0x384270], [21, 0x323c66]],
  cloudDark: [[0, 0x0c1430], [5, 0x141c3c], [6, 0x5a5480], [7.5, 0x8ea4c4], [9, 0x90aacc], [16.5, 0x92a8c8], [17.6, 0x9488a8], [18.5, 0x6a5888], [19, 0x483c70], [19.6, 0x262450], [20.3, 0x101834], [21, 0x0c1430]],
  // חום "שעת הזהב" (0..1) — לשמיים ולמים
  warm: [[5.6, 0], [6.3, 0.8], [7.4, 0], [16.4, 0], [17.4, 0.6], [18.4, 1], [19.0, 0.9], [19.6, 0.3], [20.2, 0]],
  // הלילה (0..1): כוכבים, אורות העיר
  night: [[0, 1], [4.8, 1], [5.9, 0.5], [6.6, 0], [18.7, 0], [19.4, 0.4], [20.1, 0.9], [20.6, 1]],
};

function hexToRgb(h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }
// srgb → linear (הצבעים בטבלה הם sRGB)
function lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }

function sampleKeys(keys, tod, isColor) {
  const n = keys.length;
  let t = ((tod % 24) + 24) % 24;
  // מחפשים את הזוג שמקיף את t, מחזורית
  let i = n - 1;
  for (let k = 0; k < n; k++) if (keys[k][0] <= t) i = k;
  let a = keys[i], b = keys[(i + 1) % n];
  let ta = a[0], tb = b[0];
  if (t < keys[0][0]) { a = keys[n - 1]; b = keys[0]; ta = a[0] - 24; tb = b[0]; }
  else if (i === n - 1) { tb = b[0] + 24; }
  const u = tb > ta ? smooth(0, 1, (t - ta) / (tb - ta)) : 0;
  if (!isColor) return lerp(a[1], b[1], u);
  const ca = hexToRgb(a[1]), cb = hexToRgb(b[1]);
  return [lerp(ca[0], cb[0], u), lerp(ca[1], cb[1], u), lerp(ca[2], cb[2], u)];
}

// three מחלק ב-0.6 בתוך ACESFilmic: החשיפה בטבלה (15.2) היא החשיפה האפקטיבית → כופלים ב-0.6
export const EXPOSURE_SCALE = 0.6;

const COLOR_KEYS = new Set(['sunColor', 'hemiSky', 'hemiGround', 'fog', 'fogSun', 'zenith', 'mid', 'glowLow', 'glowHigh', 'cloudLit', 'cloudDark']);

// כל ערכי האור לשעה: צבעים כ-[r,g,b] ב-sRGB (0..1); render ממיר ל-THREE.Color
export function lightingAt(tod) {
  const out = {};
  for (const k of Object.keys(K)) out[k] = sampleKeys(K[k], tod, COLOR_KEYS.has(k));
  out.exposure *= EXPOSURE_SCALE;
  const s = sunDir(tod), m = moonDir(tod);
  out.sun = s;
  out.moon = m;
  out.sunUp = s.y > -0.02;
  return out;
}

export const srgbToLinear = (rgb) => rgb.map(lin);

// השלב לפי 15.2 (לתיעוד ולבדיקות): dawn | day | golden | dusk | night
export function lookPhase(tod) {
  const t = ((tod % 24) + 24) % 24;
  if (t >= 5.5 && t < 7.5) return 'dawn';
  if (t >= 7.5 && t < 17) return 'day';
  if (t >= 17 && t < 18.75) return 'golden';
  if (t >= 18.75 && t < 20) return 'dusk';
  return 'night';
}
