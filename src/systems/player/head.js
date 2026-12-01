// הראש של יוסף — "ריאליזם מסוגנן": משטח אחד חלק שנבנה מצורות רכות (SDF: גולגולת, לחיים, לסת, סנטר, אף, שפתיים,
// שיער וזקן קצר כנפח עדין), נדגם ברשת כדורית צפופה בפנים, עם נורמלים אנליטיים (בלי "פוליגונים" מקרוב).
// הפרטים הקטנים (גבות, שפתיים, נחיריים, שיער, זקן, צל העפעף) — מפת Canvas קטנה (512²) שנצבעת בקוד לפי מיקום תלת־ממדי.
// עיניים: גלגל עין עם קשתית ואישון (Canvas 128²) ועפעפיים נפרדים עם קו ריסים כהה. אוזניים: קונכייה עם שוליים.
// מרחב: כמו הדמות (Y למעלה, מבט אל ‎-Z, ימין = ‎+X). ההחזר — חלקים לבונה של character.js.
import * as THREE from 'three';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// מרכז מערכת הראש (בעולם הדמות): גובה העיניים
export const HEAD_O = [0, 1.673, 0.0];
export const EYE = { x: 0.0305, y: 0.0005, z: -0.0782, r: 0.0122 };

// ---------- SDF ----------
function sdEll(px, py, pz, cx, cy, cz, rx, ry, rz) {
  const x = px - cx, y = py - cy, z = pz - cz;
  const k0 = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2);
  const k1 = Math.sqrt((x / (rx * rx)) ** 2 + (y / (ry * ry)) ** 2 + (z / (rz * rz)) ** 2) || 1e-9;
  return (k0 * (k0 - 1)) / k1;
}
// קפסולה עם רדיוס משתנה (קונוס מעוגל, קירוב)
function sdCone(px, py, pz, a, b, ra, rb) {
  const pax = px - a[0], pay = py - a[1], paz = pz - a[2];
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const h = clamp01((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz));
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - (ra + (rb - ra) * h);
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);

// קו השיער: הגובה (במערכת הראש) שמתחתיו אין שיער, לפי הזווית סביב הציר האנכי (0 = קדימה)
function hairBottom(az) {
  const a = Math.abs(az);
  // מצח → פינות → רקות → פאות (לפני האוזן) → מעל האוזן → עורף
  // (האוזן בזווית ~1.73; הפאה — רצועה צרה ממש לפני האוזן)
  const pts = [[0, 0.07], [0.42, 0.066], [0.62, 0.053], [0.85, 0.042], [1.1, 0.036], [1.3, 0.03], [1.42, 0.004], [1.5, -0.016], [1.58, -0.012], [1.66, 0.02], [1.85, 0.03], [2.1, 0.012], [2.6, -0.035], [Math.PI, -0.048]];
  for (let k = 0; k < pts.length - 1; k++) {
    if (a <= pts[k + 1][0]) {
      const t = (a - pts[k][0]) / (pts[k + 1][0] - pts[k][0]);
      const s = t * t * (3 - 2 * t);
      return pts[k][1] + (pts[k + 1][1] - pts[k][1]) * s;
    }
  }
  return pts[pts.length - 1][1];
}
// מסכת השפתיים (0..1) — גם לצבע וגם כדי שהזקן לא יעלה עליהן
// קו הפה (y) לפי x — הפינות יורדות מעט
const MOUTH_Y = -0.0651, MOUTH_W = 0.0232;
const mouthY = (x) => MOUTH_Y - 0.0014 * (x / MOUTH_W) ** 2;
// השפה העליונה: "קשת קופידון" — שקע קטן במרכז ושני שיאים; התחתונה — מלאה במרכז ומתחדדת לפינות
function lipTop(x) {
  const u = Math.min(1, Math.abs(x) / MOUTH_W);
  return mouthY(x) + 0.0066 * Math.pow(1 - u * u, 0.55) - 0.0011 * Math.exp(-((x / 0.0042) ** 2)) + 0.0006 * Math.exp(-(((Math.abs(x) - 0.0065) / 0.004) ** 2));
}
function lipBottom(x) {
  const u = Math.min(1, Math.abs(x) / (MOUTH_W * 0.94));
  return mouthY(x) - 0.0084 * Math.pow(1 - u * u, 0.7);
}
// grow — הרחבה (מטרים) לגבול הזקן
function lipMask(x, y, z, grow = 0) {
  const ax = Math.abs(x);
  if (ax > MOUTH_W + grow + 0.002 || y > -0.05 || y < -0.078 || z > -0.07) return 0;
  const sw = 0.0007 + grow;
  const m = smooth(lipBottom(x) - sw, lipBottom(x) + 0.0008, y) * smooth(lipTop(x) + sw, lipTop(x) - 0.0008, y) * smooth(MOUTH_W + grow + 0.0012, MOUTH_W + grow - 0.002, ax);
  return m * smooth(-0.074, -0.083, z);
}
// מסכת הזקן הקצר (0..1)
function beardMask(x, y, z) {
  const ax = Math.abs(x);
  // קו הלחי: מהפאה (לפני האוזן) אל זווית הפה
  const yl = ax < 0.03 ? -0.053 : -0.053 + (Math.min(ax, 0.07) - 0.03) * (0.041 / 0.04);
  let m = smooth(0.004, -0.005, y - yl);
  m *= smooth(0.026, 0.008, z); // לפני האוזן
  // שפם: מעל השפה העליונה, מתחת לאף
  const must = ax > 0.034 || y > -0.04 || y < -0.068 ? 0 : smooth(0.0028, -0.0012, y + 0.0452 + 0.005 * (ax / 0.03) ** 2) * smooth(lipTop(x) - 0.002, lipTop(x) + 0.001, y) * smooth(0.033, 0.027, ax) * smooth(-0.07, -0.085, z);
  m = Math.max(m, must);
  // בלי השפתיים עצמן
  m *= 1 - lipMask(x, y, z, 0.0006);
  // מעט צר מתחת לשפה התחתונה (פס דק בצדדים)
  return clamp01(m);
}

// שפת העפעף (זווית גובה סביב מרכז העין) לפי s: ‎-1 פינה פנימית, ‎+1 פינה חיצונית (מעט גבוהה יותר)
const LID_H = 1.28;
const lidUp = (s) => 0.39 * Math.pow(clamp01(1 - s * s), 0.55) + 0.02 + 0.035 * clamp(s, -1, 1);
const lidLo = (s) => -0.3 * Math.pow(clamp01(1 - s * s), 0.6) + 0.02 + 0.035 * clamp(s, -1, 1);

// העור בלבד (בלי שיער וזקן — הם עובי רדיאלי, ראו offsetAt)
export function headSdf(x, y, z) {
  const ax = Math.abs(x);
  // גולגולת + עורף
  let d = sdEll(x, y, z, 0, 0.028, 0.012, 0.0735, 0.084, 0.097);
  d = smin(d, sdEll(x, y, z, 0, -0.021, 0.04, 0.055, 0.046, 0.05), 0.03);
  // מסת הפנים (לחיים) והלסת
  d = smin(d, sdEll(x, y, z, 0, -0.02, -0.02, 0.0605, 0.068, 0.071), 0.03);
  d = smin(d, sdEll(x, y, z, 0, -0.074, -0.02, 0.046, 0.036, 0.058), 0.026);
  d = smin(d, sdCone(ax, y, z, [0.047, -0.026, 0.02], [0.0465, -0.071, 0.017], 0.012, 0.0112), 0.02); // ענף הלסת
  d = smin(d, sdCone(ax, y, z, [0.0455, -0.073, 0.016], [0.016, -0.103, -0.062], 0.0105, 0.012), 0.024); // קו הלסת
  d = smin(d, sdEll(x, y, z, 0, -0.1, -0.066, 0.022, 0.016, 0.019), 0.012); // סנטר
  // עצמות לחיים ורכס הגבות
  d = smin(d, sdEll(ax, y, z, 0.046, -0.009, -0.054, 0.0215, 0.0135, 0.026), 0.013);
  d = smin(d, sdEll(x, y, z, 0, 0.022, -0.072, 0.052, 0.0135, 0.0165), 0.014);
  // שקעי העיניים, העור שעוטף את גלגל העין, ופתח העין
  d = smax(d, -sdEll(ax, y, z, EYE.x, 0.001, -0.093, 0.017, 0.0115, 0.0125), 0.009);
  {
    const ex = ax - EYE.x, ey = y - EYE.y, ez = z - EYE.z;
    const r = Math.hypot(ex, ey, ez);
    // העור עוטף את גלגל העין מעט מתחת לפני השטח שלו (גלגל העין נראה רק בפתח שבין העפעפיים)
    d = smin(d, r - (EYE.r - 0.001), 0.008);
  }
  d = smin(d, sdEll(ax, y, z, 0.04, -0.036, -0.044, 0.021, 0.03, 0.034), 0.028); // לחיים מלאות מעט (לא שקועות)
  // לוע (קשת השיניים) — הבסיס של השפתיים
  d = smin(d, sdEll(x, y, z, 0, -0.06, -0.067, 0.029, 0.024, 0.024), 0.014);
  // אף: גשר → קצה, כנפיים
  let n = sdCone(x, y, z, [0, 0.006, -0.087], [0, -0.029, -0.1095], 0.0052, 0.007);
  n = smin(n, sdEll(x, y, z, 0, -0.0335, -0.1065, 0.0086, 0.0082, 0.0085), 0.006);
  n = smin(n, sdEll(ax, y, z, 0.011, -0.0378, -0.0985, 0.006, 0.0058, 0.0072), 0.005);
  n = smin(n, sdEll(x, y, z, 0, -0.0375, -0.0955, 0.013, 0.0065, 0.0095), 0.005);
  d = smin(d, n, 0.0075);
  // שפתיים, קו הפה, והשקע שמתחת לשפה התחתונה
  d = smin(d, sdEll(x, y, z, 0, -0.0587, -0.0868, 0.0222, 0.0056, 0.0062), 0.005);
  d = smin(d, sdEll(x, y, z, 0, -0.0713, -0.0856, 0.0192, 0.0064, 0.0064), 0.005);
  d = smax(d, -sdEll(x, y, z, 0, -0.0808, -0.091, 0.017, 0.0034, 0.008), 0.006);
  // קפל האף־שפה (עדין)
  d = smax(d, -sdCone(ax, y, z, [0.019, -0.04, -0.097], [0.03, -0.066, -0.086], 0.0016, 0.0016), 0.004);
  return d;
}

function sdfNormal(x, y, z) {
  const e = 0.0004;
  const nx = headSdf(x + e, y, z) - headSdf(x - e, y, z);
  const ny = headSdf(x, y + e, z) - headSdf(x, y - e, z);
  const nz = headSdf(x, y, z + e) - headSdf(x, y, z - e);
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

// עובי השיער והזקן מעל העור (מטרים), לפי נקודת העור
function offsetAt(x, y, z, o) {
  const az = Math.atan2(x, -z);
  const hb = hairBottom(az);
  const hm = smooth(-0.002, 0.011, y - hb);
  let off = 0;
  if (hm > 0) {
    const top = smooth(0.0, 0.09, y);
    const back = smooth(-0.3, 0.6, -Math.cos(az)) * 0.5 + 0.5 * smooth(0.6, -0.2, Math.abs(Math.sin(az)));
    const base = 0.0042 + 0.0068 * top * (0.55 + 0.45 * back);
    off = base * hm * (0.12 + 0.88 * smooth(hb, hb + 0.024, y));
  }
  if (o.beard === 'short') off = Math.max(off, 0.0021 * beardMask(x, y, z) * smooth(-0.106, -0.09, y + 0.014 * smooth(-0.06, 0.02, z)));
  return off;
}

// ---------- רעש (דטרמיניסטי) ----------
function hash3(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const c = (a, b, cc) => hash3(xi + a, yi + b, zi + cc);
  const x00 = mix(c(0, 0, 0), c(1, 0, 0), u), x10 = mix(c(0, 1, 0), c(1, 1, 0), u);
  const x01 = mix(c(0, 0, 1), c(1, 0, 1), u), x11 = mix(c(0, 1, 1), c(1, 1, 1), u);
  return mix(mix(x00, x10, v), mix(x01, x11, v), w);
}

const toS = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
// לינארי (0..1) → בייט sRGB, בטבלה (מהיר)
const S8 = new Uint8Array(4097);
for (let k = 0; k <= 4096; k++) S8[k] = Math.round(255 * toS(k / 4096));
const s8 = (c) => S8[(c <= 0 ? 0 : c >= 1 ? 1 : c) * 4096 | 0];

function makeCanvas(w, h) {
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return null;
}

// נורמלים חלקים מהרשת (קודקודים כפולים באותו מקום — נורמל משותף)
function meshNormals(p, idx) {
  const n = new Float32Array(p.length);
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const q of [a, b, c]) { n[q] += nx; n[q + 1] += ny; n[q + 2] += nz; }
  }
  const key = (q) => `${Math.round(p[q] * 2e4)},${Math.round(p[q + 1] * 2e4)},${Math.round(p[q + 2] * 2e4)}`;
  const acc = new Map();
  for (let q = 0; q < p.length; q += 3) {
    const k = key(q), s = acc.get(k);
    if (s) { s[0] += n[q]; s[1] += n[q + 1]; s[2] += n[q + 2]; } else acc.set(k, [n[q], n[q + 1], n[q + 2]]);
  }
  for (let q = 0; q < p.length; q += 3) {
    const s = acc.get(key(q)), l = Math.hypot(s[0], s[1], s[2]) || 1;
    n[q] = s[0] / l; n[q + 1] = s[1] / l; n[q + 2] = s[2] / l;
  }
  return n;
}

// הרשת: ‎(az, el) ↔ ‎(u, v)
const NA = 50, NE = 38, EL0 = -0.16, PA = 1.32, PE = 1.3;
const C0 = [0, -0.008, 0.004]; // מרכז ההקרנה (במערכת הראש)
const elOf = (tau) => (tau >= 0 ? EL0 + (Math.PI / 2 - EL0) * Math.pow(tau, PE) : EL0 - (Math.PI / 2 + EL0) * Math.pow(-tau, PE));
const azOf = (sg) => Math.PI * Math.sign(sg) * Math.pow(Math.abs(sg), PA);
function uvOf(x, y, z) {
  const dx = x - C0[0], dy = y - C0[1], dz = z - C0[2];
  const az = Math.atan2(dx, -dz), el = Math.atan2(dy, Math.hypot(dx, dz));
  const sg = Math.sign(az) * Math.pow(Math.abs(az) / Math.PI, 1 / PA);
  const tau = el >= EL0 ? Math.pow((el - EL0) / (Math.PI / 2 - EL0), 1 / PE) : -Math.pow((EL0 - el) / (Math.PI / 2 + EL0), 1 / PE);
  return [(sg + 1) / 2, (tau + 1) / 2];
}
// נקודת העור לאורך קרן (חיפוש מבפנים החוצה)
function skinAlong(cx, cy, cz, dx, dy, dz, r0, r1) {
  let lo = r0, hi = r0;
  if (headSdf(cx + dx * r0, cy + dy * r0, cz + dz * r0) > 0) return r0;
  while (hi < r1) {
    hi += 0.0006;
    if (headSdf(cx + dx * hi, cy + dy * hi, cz + dz * hi) > 0) break;
    lo = hi;
  }
  for (let it = 0; it < 8; it++) {
    const m = (lo + hi) / 2;
    if (headSdf(cx + dx * m, cy + dy * m, cz + dz * m) > 0) hi = m; else lo = m;
  }
  return (lo + hi) / 2;
}

// ---------- הראש ----------
// C — צבעים לינאריים (skin, hair, brow, lip, sclera, iris ...). o — {beard:'short'|'stubble'|'none'}
export function buildHead(C, o) {
  const parts = [];
  const O = HEAD_O;

  // ===== משטח הראש: רשת כדורית, צפופה בפנים; עור (SDF) + עובי רדיאלי של שיער/זקן =====
  const nV = (NA + 1) * (NE + 1);
  const P0 = new Float32Array(nV * 3), N0 = new Float32Array(nV * 3), OFF = new Float32Array(nV);
  const rPrev = new Float32Array(NA + 1).fill(0.13);
  const p = [], uv = [], idx = [], cols = [];
  for (let j = 0; j <= NE; j++) {
    const el = elOf(-1 + (2 * j) / NE);
    const ce = Math.cos(el), se = Math.sin(el);
    for (let k = 0; k <= NA; k++) {
      const az = azOf(-1 + (2 * k) / NA);
      const dx = ce * Math.sin(az), dy = se, dz = -ce * Math.cos(az);
      // צעידה מבחוץ פנימה עד שנכנסים, ואז חציה
      let hi = j === 0 ? 0.17 : Math.min(0.17, rPrev[k] + 0.035);
      if (headSdf(C0[0] + dx * hi, C0[1] + dy * hi, C0[2] + dz * hi) < 0) hi = 0.17;
      let lo = hi;
      while (lo > 0.005) {
        lo -= 0.0011;
        if (headSdf(C0[0] + dx * lo, C0[1] + dy * lo, C0[2] + dz * lo) < 0) break;
        hi = lo;
      }
      for (let it = 0; it < 9; it++) {
        const m = (lo + hi) / 2;
        if (headSdf(C0[0] + dx * m, C0[1] + dy * m, C0[2] + dz * m) < 0) lo = m; else hi = m;
      }
      const r = (lo + hi) / 2;
      rPrev[k] = r;
      const vi = j * (NA + 1) + k, q = vi * 3;
      const x = C0[0] + dx * r, y = C0[1] + dy * r, z = C0[2] + dz * r;
      P0[q] = x; P0[q + 1] = y; P0[q + 2] = z;
      const nn = sdfNormal(x, y, z);
      N0[q] = nn[0]; N0[q + 1] = nn[1]; N0[q + 2] = nn[2];
      const off = offsetAt(x, y, z, o);
      OFF[vi] = off;
      p.push(x + dx * off + O[0], y + dy * off + O[1], z + dz * off + O[2]);
      uv.push(k / NA, j / NE);
      // צבע לקודקוד: רק הצללה רכה (AO); הצבע עצמו — במפה
      let ao = 1;
      ao *= 1 - 0.16 * smooth(-0.085, -0.112, y) * smooth(-0.07, 0.0, z); // מתחת ללסת
      ao *= 1 - 0.07 * Math.exp(-(((Math.abs(x) - 0.017) / 0.006) ** 2) - (((y + 0.035) / 0.008) ** 2)) * smooth(-0.09, -0.1, z); // צידי האף
      cols.push(ao, ao, ao);
    }
  }
  for (let j = 0; j < NE; j++) for (let k = 0; k < NA; k++) {
    const a = j * (NA + 1) + k, b = a + 1, c = a + NA + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  fixRadial(p, idx, [O[0] + C0[0], O[1] + C0[1], O[2] + C0[2]]);
  {
    // נורמלים: אנליטיים על העור; על השיער והזקן — מהרשת (בגלל העובי)
    const nm = meshNormals(p, idx);
    const n = [];
    for (let v = 0; v < nV; v++) {
      const t = smooth(0.0002, 0.0012, OFF[v]);
      const a = N0[v * 3] * (1 - t) + nm[v * 3] * t, b = N0[v * 3 + 1] * (1 - t) + nm[v * 3 + 1] * t, c = N0[v * 3 + 2] * (1 - t) + nm[v * 3 + 2] * t;
      const l = Math.hypot(a, b, c) || 1;
      n.push(a / l, b / l, c / l);
    }
    parts.push({ p, i: idx, n, uv, cols, mat: 'skin' });
  }

  // ===== מפת הראש (Canvas 512²) — לפי פרמטרי הרשת, צבועה לפי נקודת העור =====
  const TW = 512, TH = 512;
  const canvas = makeCanvas(TW, TH);
  let roughCanvas = null;
  if (canvas) {
    const g = canvas.getContext('2d');
    const img = g.createImageData(TW, TH);
    const D = img.data;
    roughCanvas = makeCanvas(TW >> 2, TH >> 2);
    const rgImg = roughCanvas ? roughCanvas.getContext('2d').createImageData(TW >> 2, TH >> 2) : null;
    const RG = rgImg ? rgImg.data : null;
    const skin = C.skin, hair = C.hair, brow = C.brow, lip = C.lip;
    const beardC = mulc(mixc(C.hair, C.brow, 0.3), 1.12);
    const blush = mixc(C.skin, C.lip, 0.5);
    for (let ty = 0; ty < TH; ty++) {
      const t = ((ty + 0.5) / TH) * NE;
      const j0 = Math.min(NE - 1, Math.floor(t)), fj = t - j0;
      for (let tx = 0; tx < TW; tx++) {
        const s = ((tx + 0.5) / TW) * NA;
        const k0 = Math.min(NA - 1, Math.floor(s)), fk = s - k0;
        const q00 = (j0 * (NA + 1) + k0) * 3, q01 = q00 + 3, q10 = q00 + (NA + 1) * 3, q11 = q10 + 3;
        const bl = (a) => mix(mix(P0[q00 + a], P0[q01 + a], fk), mix(P0[q10 + a], P0[q11 + a], fk), fj);
        const x = bl(0), y = bl(1), z = bl(2);
        const ny = mix(mix(N0[q00 + 1], N0[q01 + 1], fk), mix(N0[q10 + 1], N0[q11 + 1], fk), fj);
        const ax = Math.abs(x);
        const front = smooth(-0.04, -0.075, z);
        // עור: גוון בסיס עם וריאציה עדינה, אדמומיות בלחיים/באף, מצח בהיר מעט
        const nz1 = vnoise(x * 180, y * 180, z * 180), nz2 = hash3(tx, ty, 11); // גוון רחב + גרעין עדין
        let c = mulc(skin, 0.975 + 0.045 * nz1 + 0.02 * (nz2 - 0.5));
        let lipM = 0;
        if (front > 0) {
        const cheek = Math.exp(-(((ax - 0.042) / 0.017) ** 2) - (((y + 0.022) / 0.02) ** 2)) * front;
        const noseR = Math.exp(-((x / 0.01) ** 2) - (((y + 0.032) / 0.012) ** 2)) * smooth(-0.1, -0.108, z);
        c = mixc(c, blush, 0.2 * cheek + 0.16 * noseR);
        c = mixc(c, mulc(skin, 1.035), 0.4 * smooth(0.02, 0.05, y) * front);
        // צל העפעף העליון והקמט, וצל קל מתחת לעין
        const ex = ax - EYE.x, ey = y - EYE.y;
        const lidShade = Math.exp(-((ex / 0.017) ** 2) - (((ey - 0.0105 + 0.005 * (ex / 0.016) ** 2) / 0.0048) ** 2)) * front;
        c = mixc(c, mulc(mixc(c, C.lip, 0.25), 0.84), 0.75 * lidShade);
        const under = Math.exp(-((ex / 0.013) ** 2) - (((ey + 0.0145) / 0.0045) ** 2)) * front;
        c = mixc(c, mulc(mixc(c, C.lip, 0.4), 0.95), 0.2 * under);
        // שפתיים: גוון ורוד־חום, קו הפה כהה
        lipM = lipMask(x, y, z);
        // השפה העליונה מעט כהה מהתחתונה; גבול רך
        const lipC = mixc(lip, c, 0.18);
        c = mixc(c, mulc(lipC, (0.96 + 0.06 * nz2) * (y > mouthY(x) ? 0.88 : 1.0)), 0.85 * lipM);
        const mouth = Math.exp(-(((y - mouthY(x)) / 0.0007) ** 2)) * smooth(0.024, 0.016, ax) * smooth(-0.082, -0.09, z);
        c = mulc(c, 1 - 0.5 * mouth);
        const corner = Math.exp(-(((ax - 0.023) / 0.003) ** 2) - (((y + 0.0652) / 0.0025) ** 2)) * front;
        c = mulc(c, 1 - 0.22 * corner);
        // נחיריים (צד תחתון של האף)
        const nos = Math.exp(-(((ax - 0.0072) / 0.0036) ** 2) - (((y + 0.0405) / 0.0022) ** 2) - (((z + 0.1015) / 0.0045) ** 2)) * smooth(-0.15, -0.6, ny);
        c = mulc(c, 1 - 0.48 * Math.min(1, nos * 1.2));
        }
        // גבות: קשת עבה בפנים, דקה בחוץ, "שערות" לאורך
        if (ax > 0.006 && ax < 0.062 && y > 0.008 && y < 0.04 && z < -0.05) {
          const u = clamp01((ax - 0.0095) / 0.045);
          const yc = 0.0205 + 0.0066 * Math.sin(Math.PI * Math.min(1, u * 1.15)) - 0.004 * u * u;
          const th = 0.0052 - 0.0028 * u;
          const dist = Math.abs(y - yc + 0.0012 * (1 - u)) / th;
          let bm = smooth(1.0, 0.45, dist) * smooth(0, 0.1, u) * smooth(1.05, 0.88, u);
          const strand = vnoise(ax * 260, (y - yc) * 1200 + ax * 500, 3.1);
          bm *= 0.78 + 0.3 * strand;
          c = mixc(c, mixc(brow, hair, 0.3), clamp01(bm * 0.92));
        }
        // זקן קצר מטופח / זיפים
        if (o.beard === 'short' || o.beard === 'stubble') {
          const bmk = y > 0.01 || z > 0.03 ? 0 : beardMask(x, y, z) * smooth(-0.106, -0.09, y + 0.014 * smooth(-0.06, 0.02, z)); // דועך מתחת ללסת (קו צוואר מסודר)
          if (bmk > 0) {
            const grain = hash3(tx * 7 + 1, ty * 13 + 5, 3);
            const soft = hash3(tx >> 1, ty >> 1, 17);
            const dens = o.beard === 'short' ? 0.62 + 0.2 * soft : 0.3 + 0.2 * soft;
            const bc = mulc(beardC, 0.9 + 0.2 * grain);
            c = mixc(c, bc, bmk * dens);
          }
        }
        // שיער: צבע עם "קווצות" לכיוון העורף; בקו השיער — מעבר רך, הצדדים והעורף קצרים (כהה פחות)
        const az = Math.atan2(x, -z);
        const hb = hairBottom(az);
        const hm = smooth(-0.0018, 0.0022, y - hb);
        if (hm > 0) {
          const frontHair = smooth(0.9, 0.5, Math.abs(az));
          const fadeLow = smooth(hb, hb + mix(0.02, 0.007, frontHair), y);
          const str = vnoise(az * 16, y * 2400, 7.3) * 0.65 + hash3(tx, ty >> 1, 5) * 0.35;
          const hc = mulc(hair, 0.8 + 0.4 * str);
          const thin = mixc(mixc(c, hair, 0.7), hc, fadeLow);
          c = mixc(c, thin, hm);
        }
        // מפת חספוס (128²): עור 0.56, שפתיים חלקות יותר, שיער וזקן מחוספסים (בלי "פלסטיק" מבריק)
        if (RG && (tx & 3) === 2 && (ty & 3) === 2) {
          let rg = 0.56 - 0.14 * lipM;
          if (o.beard !== 'none') rg = mix(rg, 0.8, beardMask(x, y, z) * (o.beard === 'short' ? 1 : 0.4));
          rg = mix(rg, 0.82, hm);
          const ro = ((ty >> 2) * (TW >> 2) + (tx >> 2)) * 4;
          const v8 = Math.round(255 * clamp01(rg));
          RG[ro] = v8; RG[ro + 1] = v8; RG[ro + 2] = v8; RG[ro + 3] = 255;
        }
        const o4 = (ty * TW + tx) * 4;
        D[o4] = s8(c[0]);
        D[o4 + 1] = s8(c[1]);
        D[o4 + 2] = s8(c[2]);
        D[o4 + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    if (rgImg) roughCanvas.getContext('2d').putImageData(rgImg, 0, 0);
  }

  // ===== עיניים: גלגל עין (מפת קשתית) ועפעפיים =====
  const eyeCanvas = makeCanvas(128, 128);
  if (eyeCanvas) paintEye(eyeCanvas, C);
  const ratio = (a) => [a[0] / C.skin[0], a[1] / C.skin[1], a[2] / C.skin[2]];
  for (const sx of [-1, 1]) {
    const ex = sx * EYE.x, ey = EYE.y, ez = EYE.z;
    const R = EYE.r;
    // גלגל העין: רק הכיפה שבין העפעפיים (ועוד שוליים שמוסתרים תחתיהם), מפה מישורית מקדימה
    {
      const NS = 12, NR = 6;
      const pp = [], n = [], uu = [], ii = [];
      for (let j = 0; j <= NR; j++) {
        for (let k = 0; k <= NS; k++) {
          const s2 = -1.02 + (2.06 * k) / NS;
          const h = s2 * LID_H;
          const e0 = lidLo(s2) - 0.22, e1 = lidUp(s2) + 0.22;
          const el = e0 + ((e1 - e0) * j) / NR;
          const lx = Math.cos(el) * Math.sin(h) * sx, ly = Math.sin(el), lz = -Math.cos(el) * Math.cos(h);
          pp.push(ex + lx * R + O[0], ey + ly * R + O[1], ez + lz * R + O[2]);
          n.push(lx, ly, lz);
          uu.push(0.5 + lx * 0.5, 0.5 + ly * 0.5);
        }
      }
      for (let j = 0; j < NR; j++) for (let k = 0; k < NS; k++) {
        const a2 = j * (NS + 1) + k, b2 = a2 + 1, c2 = a2 + NS + 1, d2 = c2 + 1;
        ii.push(a2, c2, b2, b2, c2, d2);
      }
      fixRadial(pp, ii, [ex + O[0], ey + O[1], ez + O[2]]);
      parts.push({ p: pp, i: ii, n, uv: uu, color: [1, 1, 1], mat: 'gloss' });
    }
    // עפעפיים: קליפות סביב גלגל העין שמתמזגות בעור (השורות האחרונות — על העור עצמו, עם ה-uv של מפת הראש)
    const lid = (upper) => {
      const NS = 12;
      // [היסט זווית מהשפה, תוספת רדיוס | null = על העור, תג]
      const rows = upper
        ? [[0.0, 0.0004, 'lash'], [0.03, 0.0021, 'lash'], [0.1, 0.0023, 'lid'], [0.3, 0.0021, 'lid'], [0.46, 0.001, 'skin'], [0.64, -0.001, 'skin']]
        : [[0.0, 0.0003, 'wet'], [-0.035, 0.0012, 'low'], [-0.15, 0.0013, 'skin'], [-0.3, 0.0005, 'skin'], [-0.46, -0.001, 'skin']];
      const pp = [], n = [], uu = [], ii = [], cc = [];
      for (const [dEl, dr0, tag] of rows) {
        for (let k = 0; k <= NS; k++) {
          const s = -1.08 + (2.34 * k) / NS;
          const q = clamp01(1 - s * s);
          const h = s * LID_H;
          const el = (upper ? lidUp(s) : lidLo(s)) + dEl * (1 - 0.35 * (1 - q));
          const dr = dr0 > 0 ? dr0 * (0.15 + 0.85 * smooth(1.12, 0.7, Math.abs(s))) : dr0; // הפינות נצמדות לעין
          const lx = Math.cos(el) * Math.sin(h) * sx, ly = Math.sin(el), lz = -Math.cos(el) * Math.cos(h);
          const rs = skinAlong(ex, ey, ez, lx, ly, lz, R - 0.004, R + 0.03);
          let rr, nn;
          if (dr < 0) {
            rr = Math.min(rs + dr, R + 0.0022); // השורה האחרונה שוקעת מעט בתוך העור — חיתוך נקי, בלי הבהוב
            nn = sdfNormal(ex + lx * rs, ey + ly * rs, ez + lz * rs);
          } else {
            // הקליפה, או (כשהעור גבוה ממנה) ממש מתחת לעור — רציף, בלי "דשים"
            rr = Math.max(R + dr, rs - 0.0004);
            rr = mix(rr, rs - 0.0004, smooth(0.9, 1.08, Math.abs(s))); // בפינות — נבלע בעור
            rr = Math.min(rr, R + 0.0034); // עור גבוה (גשר האף) — נשארים מתחתיו, קרוב לעין
            const t3 = smooth(R + dr - 0.0006, R + dr + 0.0004, rs);
            const ns = sdfNormal(ex + lx * rs, ey + ly * rs, ez + lz * rs);
            nn = [lx * (1 - t3) + ns[0] * t3, ly * (1 - t3) + ns[1] * t3, lz * (1 - t3) + ns[2] * t3];
            const l3 = Math.hypot(nn[0], nn[1], nn[2]) || 1;
            nn = [nn[0] / l3, nn[1] / l3, nn[2] / l3];
          }
          const X = ex + lx * rr, Y = ey + ly * rr, Z = ez + lz * rr;
          pp.push(X + O[0], Y + O[1], Z + O[2]);
          n.push(nn[0], nn[1], nn[2]);
          const t2 = uvOf(X, Y, Z);
          uu.push(t2[0], t2[1]);
          let c;
          if (tag === 'lash') c = ratio(mulc(C.brow, 0.75));
          else if (tag === 'lid') c = [0.97, 0.95, 0.94];
          else if (tag === 'wet') c = ratio(mixc(C.skin, C.lip, 0.6));
          else if (tag === 'low') c = ratio(mulc(mixc(C.skin, C.lip, 0.25), 0.95));
          else c = [1, 1, 1];
          cc.push(c[0], c[1], c[2]);
        }
      }
      for (let ri = 0; ri < rows.length - 1; ri++) for (let k = 0; k < NS; k++) {
        const a = ri * (NS + 1) + k, b = a + 1, c = a + NS + 1, d = c + 1;
        ii.push(a, c, b, b, c, d);
      }
      fixRadial(pp, ii, [ex + O[0], ey + O[1], ez + O[2]]);
      parts.push({ p: pp, i: ii, n, uv: uu, cols: cc, mat: 'skin' });
    };
    lid(true); lid(false);
  }

  // ===== אוזניים =====
  for (const sx of [-1, 1]) {
    const su = 12, sv = 8;
    const p = [], idx = [], cols = [];
    const H = 0.031, W = 0.0175, T = 0.0062;
    for (let j = 0; j <= sv; j++) {
      const v = -1 + (2 * j) / sv; // ‎-1 תנוך, ‎+1 ראש האוזן
      for (let k = 0; k < su; k++) {
        const a = (k / su) * Math.PI * 2;
        const cy = Math.cos(a), sz = Math.sin(a); // צד חיצוני (cy>0) / פנימי
        // קו מתאר: רחב למעלה, צר בתנוך
        const wv = Math.sqrt(Math.max(0, 1 - v * v));
        const wid = W * (0.62 + 0.38 * smooth(-0.9, 0.2, v)) * Math.pow(wv, 0.6);
        let lx = T * cy * Math.pow(wv, 0.5);
        const lz = wid * sz;
        const ly = H * Math.sign(v) * Math.pow(Math.abs(v), 0.9);
        // קונכייה: הצד החיצוני שקוע במרכז, שוליים (הליקס) בולטים
        const rho = Math.hypot(ly / H, lz / Math.max(1e-6, W));
        if (cy > 0) lx -= 0.0055 * smooth(0.82, 0.35, rho) * smooth(-0.75, -0.2, v) * cy;
        // הטיה: גב האוזן מתרחק מהראש
        const flare = 0.32, tilt = -0.17;
        let X = lx * Math.cos(flare) + lz * Math.sin(flare) * 0.9;
        let Z = -lx * Math.sin(flare) * 0.5 + lz * Math.cos(flare);
        let Y = ly * Math.cos(tilt) - Z * Math.sin(tilt);
        Z = ly * Math.sin(tilt) + Z * Math.cos(tilt);
        X += 0.0018 * (Z + W) / W;
        p.push(sx * (0.0728 + X) + O[0], -0.0115 + Y + O[1], 0.012 + Z + O[2]);
        const inner = cy > 0 ? smooth(0.85, 0.4, rho) : 0;
        const c = mulc(mixc(C.skin, C.lip, 0.12 + 0.12 * inner), 1 - 0.22 * inner);
        cols.push(c[0], c[1], c[2]);
      }
    }
    for (let j = 0; j < sv; j++) for (let k = 0; k < su; k++) {
      const a = j * su + k, b = j * su + ((k + 1) % su), c = a + su, d = b + su;
      idx.push(a, c, b, b, c, d);
    }
    // כיוון: החוצה ממרכז האוזן
    fixRadial(p, idx, [sx * 0.0728 + O[0], -0.0115 + O[1], 0.012 + O[2]]);
    parts.push({ p, i: idx, cols, mat: 'skin' });
  }

  return { parts, canvas, eyeCanvas, roughCanvas };
}

// קשתית חומה עם סיבים, טבעת כהה, אישון, ולובן חמים
function paintEye(cv, C) {
  const g = cv.getContext('2d');
  const W = cv.width;
  const img = g.createImageData(W, W);
  const D = img.data;
  const scl = C.sclera, iris = C.iris;
  const irisL = mulc(mixc(iris, [0.35, 0.22, 0.1], 0.5), 1.25);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const u = ((x + 0.5) / W) * 2 - 1, v = ((y + 0.5) / W) * 2 - 1;
    const r = Math.hypot(u, v), a = Math.atan2(v, u);
    const RI = 0.5, RP = 0.19;
    let c = mixc(scl, mulc(scl, 0.86), smooth(0.6, 1.0, r)); // לובן: כהה מעט בשוליים
    c = mixc(c, mixc(scl, C.lip, 0.35), 0.25 * smooth(0.75, 1.0, r));
    if (r < RI + 0.04) {
      const fib = vnoise(a * 9, r * 14, 1.3) * 0.6 + vnoise(a * 31, r * 6, 4.1) * 0.4;
      let ic = mixc(iris, irisL, smooth(RI * 0.95, RP, r) * 0.7);
      ic = mulc(ic, 0.72 + 0.55 * fib);
      ic = mulc(ic, 1 - 0.55 * smooth(RI * 0.78, RI, r)); // טבעת כהה
      c = mixc(c, ic, smooth(RI + 0.035, RI - 0.01, r));
    }
    c = mixc(c, [0.01, 0.008, 0.007], smooth(RP + 0.02, RP - 0.01, r));
    const o4 = (y * W + x) * 4;
    D[o4] = s8(c[0]); D[o4 + 1] = s8(c[1]); D[o4 + 2] = s8(c[2]); D[o4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

export function fixRadial(p, idx, c) {
  let score = 0;
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, cc = idx[k + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[cc] - p[a], vy = p[cc + 1] - p[a + 1], vz = p[cc + 2] - p[a + 2];
    score += (uy * vz - uz * vy) * (p[a] - c[0]) + (uz * vx - ux * vz) * (p[a + 1] - c[1]) + (ux * vy - uy * vx) * (p[a + 2] - c[2]);
  }
  if (score < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
}

// ---------- חומרים ----------
// מפה "ממוסכת": קודקוד עם uv שלילי לא מושפע מהמפה (כל שאר הגוף) — חומר אחד, קריאת ציור אחת
const MASKED_MAP = `
#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  diffuseColor *= ( vMapUv.x < -0.5 ) ? vec4( 1.0 ) : sampledDiffuseColor;
#endif
`;
const DIFFUSE_LINE = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );';
// עור: "עטיפת אור" זולה — המעבר לצל רך ואדמדם (פיזור תת־עורי מקורב)
const SKIN_WRAP = `
  float tcNL = dot( geometryNormal, directLight.direction );
  float tcWrap = saturate( ( tcNL + 0.45 ) / 1.45 );
  vec3 tcSss = vec3( 0.62, 0.25, 0.16 ) * max( tcWrap - saturate( tcNL ), 0.0 );
  reflectedLight.directDiffuse += ( irradiance * ( 1.0 - F ) + directLight.color * tcSss ) * diffuseBRDF;
`;
export function patchMaterial(mat, { skin = false, key = 'tc3d-yosef' } = {}) {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', MASKED_MAP);
    if (skin) {
      const chunk = THREE.ShaderChunk.lights_physical_pars_fragment;
      if (chunk && chunk.includes(DIFFUSE_LINE)) {
        sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', chunk.replace(DIFFUSE_LINE, SKIN_WRAP));
      }
    }
  };
  mat.customProgramCacheKey = () => key + (skin ? '-skin' : '-std');
  return mat;
}

// אריג עדין לבד (64², חוזר): אריג פשוט עם רעש קל — מוכפל בצבע הקודקוד
export function weaveCanvas() {
  const cv = makeCanvas(64, 64);
  if (!cv) return null;
  const g = cv.getContext('2d');
  const img = g.createImageData(64, 64);
  const D = img.data;
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const wx = Math.sin(((x + 0.5) / 64) * Math.PI * 2 * 16), wy = Math.sin(((y + 0.5) / 64) * Math.PI * 2 * 16);
    const over = ((Math.floor(x / 2) + Math.floor(y / 2)) & 1) ? wx : wy; // מעל/מתחת
    let v = 0.93 + 0.045 * over * over + 0.035 * (hash3(x, y, 9) - 0.5) + 0.02 * (vnoise(x / 6, y / 6, 2) - 0.5);
    v = s8(v);
    const o4 = (y * 64 + x) * 4;
    D[o4] = v; D[o4 + 1] = v; D[o4 + 2] = v; D[o4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return cv;
}
