// הראש של כל הדמויות — "ריאליזם מסוגנן". משטח אחד רציף: עור, שיער וזקן (כנפח אמיתי מעל העור), בלי קליפות ובלי תפרים.
// איך זה עובד מהר: הפנים הבסיסיות (צורות רכות — SDF: גולגולת, לחיים, לסת, אף, שפתיים) נדגמות פעם אחת לכל רמת פירוט ונשמרות;
// כל דמות מקבלת עיוות משלה (רוחב, לסת, אף, לחיים, גיל) + עובי שיער וזקן לפי הסגנון. גם מסכות הצבע (שפתיים, גבות, זקן, קמטים)
// מחושבות פעם אחת, וכל דמות רק מרכיבה מהן מפת צבע משלה (256² / 320²): צבע ב-RGB וחספוס ב-A.
// הפה: חריץ אמיתי עם חלל כהה ושיניים, שנפתח עם עצם הלסת. עיניים על עצמות (מבט), עפעפיים על עצמות (מצמוץ), גבות על עצם.
// מרחב: כמו הדמות (Y למעלה, מבט אל ‎-Z, ימין = ‎+X); המידות הפנימיות יחסית ל-HEAD_O (גובה העיניים).
import * as THREE from 'three';
import { B } from './rig.js';
import { MAT_CLOTH, MAT_SKIN, MAT_GLOSS, SEL, computeNormals, fixWindingRadial, flip, tube, lin, mix, mixc, mulc, clamp01, smooth, grid } from './npc/mesh.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const HEAD_O = [0, 1.673, 0.0];
export const EYE = { x: 0.0318, y: 0.0005, z: -0.0772, r: 0.0128 };
export const JAW = [0, -0.018, 0.012]; // ציר הלסת (יחסית ל-HEAD_O)

// ---------- SDF ----------
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
function sdEll(px, py, pz, cx, cy, cz, rx, ry, rz) {
  const x = px - cx, y = py - cy, z = pz - cz;
  const k0 = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2);
  const k1 = Math.sqrt((x / (rx * rx)) ** 2 + (y / (ry * ry)) ** 2 + (z / (rz * rz)) ** 2) || 1e-9;
  return (k0 * (k0 - 1)) / k1;
}
function sdCone(px, py, pz, ax, ay, az, bx, by, bz, ra, rb) {
  const pax = px - ax, pay = py - ay, paz = pz - az;
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const h = clamp01((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz));
  const x = pax - bax * h, y = pay - bay * h, z = paz - baz * h;
  return Math.sqrt(x * x + y * y + z * z) - (ra + (rb - ra) * h);
}

// ---------- הפה ----------
const MOUTH_Y = -0.0651, MOUTH_W = 0.0238;
const mouthY = (x) => MOUTH_Y + 0.0019 * (x / MOUTH_W) ** 2 - 0.0007 * Math.exp(-((x / 0.004) ** 2));
function lipTop(x) {
  const u = Math.min(1, Math.abs(x) / MOUTH_W);
  return mouthY(x) + 0.0062 * Math.pow(1 - u * u, 0.6) - 0.0012 * Math.exp(-((x / 0.004) ** 2)) + 0.0006 * Math.exp(-(((Math.abs(x) - 0.0062) / 0.004) ** 2));
}
function lipBottom(x) {
  const u = Math.min(1, Math.abs(x) / (MOUTH_W * 0.92));
  return mouthY(x) - 0.0078 * Math.pow(1 - u * u, 0.75);
}
function lipMask(x, y, z, grow = 0) {
  const ax = Math.abs(x);
  if (ax > MOUTH_W + grow + 0.002 || y > -0.05 || y < -0.08 || z > -0.066) return 0;
  const sw = 0.0009 + grow;
  return smooth(lipBottom(x) - sw, lipBottom(x) + 0.001, y) * smooth(lipTop(x) + sw, lipTop(x) - 0.001, y) * smooth(MOUTH_W + grow + 0.0012, MOUTH_W + grow - 0.0025, ax);
}

// העור הבסיסי (גבר בוגר, ניטרלי)
export function headSdf(x, y, z) {
  const ax = Math.abs(x);
  let d = sdEll(x, y, z, 0, 0.03, 0.013, 0.0745, 0.0835, 0.0965); // גולגולת
  d = smin(d, sdEll(x, y, z, 0, -0.02, 0.043, 0.056, 0.05, 0.05), 0.03); // עורף
  d = smin(d, sdEll(x, y, z, 0, 0.034, -0.03, 0.064, 0.05, 0.057), 0.02); // מצח
  d = smin(d, sdEll(x, y, z, 0, -0.022, -0.02, 0.0605, 0.066, 0.07), 0.028); // מסת הפנים
  d = smin(d, sdEll(x, y, z, 0, -0.072, -0.024, 0.044, 0.036, 0.057), 0.024);
  d = smin(d, sdCone(ax, y, z, 0.0495, -0.022, 0.02, 0.0475, -0.067, 0.014, 0.0115, 0.0118), 0.02); // ענף הלסת
  d = smin(d, sdCone(ax, y, z, 0.0468, -0.069, 0.012, 0.0165, -0.1005, -0.062, 0.0112, 0.0125), 0.021); // קו הלסת
  d = smin(d, sdEll(x, y, z, 0, -0.0985, -0.068, 0.0205, 0.0148, 0.0185), 0.012); // סנטר
  d = smin(d, sdEll(ax, y, z, 0.047, -0.0125, -0.053, 0.0205, 0.0125, 0.0265), 0.014); // עצמות לחיים
  d = smin(d, sdCone(ax, y, z, 0.012, 0.0185, -0.0855, 0.046, 0.0205, -0.066, 0.0062, 0.0068), 0.013); // רכס הגבות
  // שקעי העיניים והעור שעוטף את גלגל העין
  d = smax(d, -sdEll(ax, y, z, EYE.x - 0.001, 0.0005, -0.094, 0.0175, 0.0118, 0.0135), 0.009);
  { const ex = ax - EYE.x, ey = y - EYE.y, ez = z - EYE.z; d = smin(d, Math.sqrt(ex * ex + ey * ey + ez * ez) - (EYE.r - 0.0008), 0.0075); }
  d = smin(d, sdEll(ax, y, z, 0.0385, -0.041, -0.044, 0.0205, 0.028, 0.034), 0.026); // לחי
  d = smin(d, sdEll(x, y, z, 0, -0.061, -0.0665, 0.0275, 0.0235, 0.0235), 0.014); // לוע
  // אף: שורש צר, גשר, קצה מעוגל, כנפיים
  let n = sdCone(x, y, z, 0, 0.009, -0.0862, 0, -0.0275, -0.1055, 0.0048, 0.0064);
  n = smin(n, sdEll(x, y, z, 0, -0.0325, -0.1062, 0.0082, 0.0076, 0.0082), 0.006);
  n = smin(n, sdEll(ax, y, z, 0.0108, -0.0368, -0.0965, 0.0056, 0.0058, 0.0078), 0.005);
  n = smin(n, sdEll(x, y, z, 0, -0.0385, -0.0965, 0.0085, 0.005, 0.0095), 0.005);
  n = smin(n, sdCone(ax, y, z, 0.004, 0.004, -0.083, 0.0105, -0.03, -0.0905, 0.005, 0.0075), 0.009); // צלעות האף
  d = smin(d, n, 0.0065);
  // פילטרום, שפתיים, השקע מתחת לשפה, קפל אף־שפה
  d = smax(d, -sdCone(x, y, z, 0, -0.046, -0.0965, 0, -0.0565, -0.0965, 0.0018, 0.0024), 0.004);
  d = smin(d, sdEll(x, y, z, 0, -0.0601, -0.0862, 0.0215, 0.0048, 0.0062), 0.005);
  d = smin(d, sdEll(ax, y, z, 0.0055, -0.0603, -0.0888, 0.0085, 0.0042, 0.0046), 0.004);
  d = smin(d, sdEll(x, y, z, 0, -0.0705, -0.0864, 0.0178, 0.0056, 0.0062), 0.005);
  d = smax(d, -sdEll(x, y, z, 0, -0.0815, -0.0935, 0.0165, 0.0036, 0.0085), 0.007);
  d = smax(d, -sdCone(ax, y, z, 0.0175, -0.0405, -0.0965, 0.0292, -0.064, -0.0855, 0.0014, 0.0018), 0.0045);
  return d;
}
function sdfNormal(x, y, z) {
  const e = 0.0005;
  const nx = headSdf(x + e, y, z) - headSdf(x - e, y, z);
  const ny = headSdf(x, y + e, z) - headSdf(x, y - e, z);
  const nz = headSdf(x, y, z + e) - headSdf(x, y, z - e);
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

// ---------- פרמטרים של המשטח: (s, t) ∈ [0,1]² ↔ (az, el). s=0.5 — חזית. t — מלמטה למעלה ----------
const C0 = [0, -0.008, 0.004];
const PA = 1.34;
const T_UP = 0.352, T_LO = 0.336; // שתי השורות של חריץ הפה
const elMouth = (x) => Math.atan2(mouthY(x) - C0[1], 0.0905 - 0.35 * x * x / 0.024); // בקירוב, לפי x
const ANCH = [[0, -1.5707], [0.06, -1.2], [0.16, -0.95], [0.27, -0.735], [T_LO, -0.5815], [T_UP, -0.5805], [0.42, -0.43], [0.49, -0.28], [0.56, -0.1], [0.62, 0.05], [0.68, 0.2], [0.76, 0.45], [0.88, 0.95], [1, 1.5707]];
function elBase(t) {
  let k = 0; while (k < ANCH.length - 2 && t > ANCH[k + 1][0]) k++;
  const a = ANCH[k], b = ANCH[k + 1];
  return a[1] + (b[1] - a[1]) * ((t - a[0]) / (b[0] - a[0]));
}
const EL_M = (elBase(T_UP) + elBase(T_LO)) / 2;
export const azOf = (s) => { const g = s * 2 - 1; return Math.PI * Math.sign(g) * Math.pow(Math.abs(g), PA); };
const sOf = (az) => (Math.sign(az) * Math.pow(Math.abs(az) / Math.PI, 1 / PA) + 1) / 2;
// החריץ עוקב אחרי קו הפה: תיקון קטן ל-el ליד הפה
function elOf(t, az) {
  const el = elBase(t);
  const near = Math.exp(-(((t - (T_UP + T_LO) / 2) / 0.06) ** 2)) * smooth(0.62, 0.3, Math.abs(az));
  if (near < 1e-3) return el;
  return el + near * (elMouth(0.092 * Math.sin(az)) - EL_M);
}
function tOf(el, az) { let lo = 0, hi = 1; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (elOf(m, az) < el) lo = m; else hi = m; } return (lo + hi) / 2; }
function rayR(dx, dy, dz) {
  // צעידת כדורים מבחוץ (ה-SDF מקורב — מקדם 0.8), ואז חציה
  let r = 0.17;
  for (let k = 0; k < 26; k++) { const d = headSdf(C0[0] + dx * r, C0[1] + dy * r, C0[2] + dz * r); if (d < 0.0003) break; r -= d * 0.82; }
  let lo = r - 0.003, hi = r + 0.002;
  for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (headSdf(C0[0] + dx * m, C0[1] + dy * m, C0[2] + dz * m) < 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
const dirOf = (az, el) => { const ce = Math.cos(el); return [ce * Math.sin(az), Math.sin(el), -ce * Math.cos(az)]; };

// השורות: מתחלקות משני צידי חריץ הפה, צפופות יותר בפנים
function rowsOf(NE, slit) {
  const out = [];
  if (!slit) { for (let j = 0; j <= NE; j++) out.push(j / NE); return out; }
  const nl = Math.max(3, Math.round((NE - 1) * 0.3)), nu = NE - 1 - nl;
  for (let j = 0; j <= nl; j++) out.push(T_LO * Math.pow(j / nl, 0.78));
  for (let j = 0; j <= nu; j++) out.push(T_UP + (1 - T_UP) * Math.pow(j / nu, 1.16));
  return out;
}
// הבסיס השמור לכל רזולוציה
const BASES = new Map();
function baseOf(NA, NE, slit) {
  const key = NA * 1000 + NE * 2 + (slit ? 1 : 0);
  let b = BASES.get(key);
  if (b) return b;
  const T = rowsOf(NE, slit), nV = (NA + 1) * (NE + 1);
  b = { NA, NE, T, slit, P: new Float32Array(nV * 3), N: new Float32Array(nV * 3), D: new Float32Array(nV * 3), uv: new Float32Array(nV * 2), az: new Float32Array(nV) };
  for (let j = 0; j <= NE; j++) for (let k = 0; k <= NA; k++) {
    const v = j * (NA + 1) + k, q = v * 3;
    b.uv[v * 2] = k / NA; b.uv[v * 2 + 1] = T[j];
    const kk = k === NA ? 0 : k;
    if (k === NA) { for (const A of [b.P, b.N, b.D]) for (let a = 0; a < 3; a++) A[q + a] = A[(j * (NA + 1)) * 3 + a]; b.az[v] = Math.PI; continue; }
    const az = azOf(kk / NA), el = elOf(T[j], az);
    const d = dirOf(az, el), r = rayR(d[0], d[1], d[2]);
    b.az[v] = az;
    const x = C0[0] + d[0] * r, y = C0[1] + d[1] * r, z = C0[2] + d[2] * r;
    b.P[q] = x; b.P[q + 1] = y; b.P[q + 2] = z;
    const n = sdfNormal(x, y, z);
    b.N[q] = n[0]; b.N[q + 1] = n[1]; b.N[q + 2] = n[2];
    b.D[q] = d[0]; b.D[q + 1] = d[1]; b.D[q + 2] = d[2];
  }
  BASES.set(key, b);
  return b;
}

// ---------- רעש ----------
function hash2(x, y, s) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function noise2(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v;
}

// ---------- שיער ----------
const HAIRLINE = {
  short: [[0, 0.066], [0.42, 0.063], [0.62, 0.052], [0.85, 0.042], [1.08, 0.036], [1.2, 0.026], [1.28, 0.002], [1.36, -0.022], [1.6, -0.022], [1.68, 0.018], [1.85, 0.026], [2.1, 0.008], [2.6, -0.036], [Math.PI, -0.05]],
  receding: [[0, 0.079], [0.25, 0.08], [0.5, 0.092], [0.78, 0.074], [1.0, 0.05], [1.2, 0.03], [1.28, 0.002], [1.36, -0.022], [1.6, -0.022], [1.68, 0.018], [1.85, 0.026], [2.1, 0.008], [2.6, -0.036], [Math.PI, -0.05]],
};
function lineAt(pts, a) {
  for (let k = 0; k < pts.length - 1; k++) if (a <= pts[k + 1][0]) { const t = (a - pts[k][0]) / (pts[k + 1][0] - pts[k][0]); return pts[k][1] + (pts[k + 1][1] - pts[k][1]) * (t * t * (3 - 2 * t)); }
  return pts[pts.length - 1][1];
}
const hairBottom = (style, az) => lineAt(style === 'receding' ? HAIRLINE.receding : HAIRLINE.short, Math.abs(az));
// מסכת השיער (0..1) בנקודת עור
function hairMask(style, az, y, soft) {
  if (style === 'none') return 0;
  const hb = hairBottom(style, az);
  let m = smooth(-soft, soft, y - hb);
  if (style === 'bald_ring') { const top = 0.045 + 0.028 * smooth(1.4, 2.6, Math.abs(az)); m *= smooth(top + 0.012, top - 0.004, y) * smooth(1.05, 1.3, Math.abs(az)); }
  return m;
}
// עובי השיער (מטרים)
function hairThick(style, x, y, z, az, covered) {
  const hb = hairBottom(style, az);
  const h = y - hb;
  if (h <= -0.003) return 0;
  const top = smooth(0.02, 0.1, y), side = smooth(0.0, 0.03, h);
  const pole = smooth(0.012, 0.055, Math.hypot(x, z - 0.012)); // בקודקוד — בלי תלות בזווית
  const front = smooth(1.0, 0.3, Math.abs(az)) * pole;
  let t;
  switch (style) {
    case 'curly': t = 0.009 + 0.022 * top + 0.007 * side; t += (0.0055 + 0.003 * top) * Math.sin(az * 8 + y * 40) * Math.sin(y * 105 + az * 5 + 1) * side * pole; break;
    case 'side': t = 0.0045 + 0.0145 * top + 0.007 * front * smooth(0.03, 0.075, y); t += 0.0045 * top * clamp(x / 0.04, -1, 1) - 0.0045 * Math.exp(-(((x + 0.034) / 0.006) ** 2)) * top * smooth(0.05, 0, z); break;
    case 'slick': t = 0.004 + 0.0085 * top + 0.003 * front * smooth(0.05, 0.08, y); break;
    case 'receding': t = 0.0035 + 0.006 * top; break;
    case 'bald_ring': t = 0.0062 * hairMask(style, az, y, 0.006); return t;
    default: t = 0.0045 + 0.0105 * top + 0.0035 * front * smooth(0.045, 0.08, y) + 0.0012 * Math.sin(az * 13 + y * 60) * top * pole;
  }
  // הצדדים והעורף — מדורגים קצר
  const fade = smooth(-0.003, 0.006 + 0.02 * smooth(0.6, 1.4, Math.abs(az)), h);
  t *= 0.1 + 0.9 * fade;
  if (covered) t *= 1 - 0.55 * smooth(0.02, 0.05, y);
  return t;
}

// ---------- זקן ----------
// מסכת הבסיס של זקן מלא/קצר: פאות → לחי → לסת → סנטר, ושפם; בלי השפתיים
function beardBase(x, y, z) {
  const ax = Math.abs(x);
  const u = clamp01((ax - 0.025) / 0.043), yl = -0.0535 + 0.047 * Math.pow(u, 2.3);
  let m = smooth(0.007, -0.0075, y - yl) * smooth(0.024, 0.008, z);
  m = Math.max(m, mustache(x, y, z));
  return clamp01(m * (1 - lipMask(x, y, z, 0.0004)));
}
function mustache(x, y, z) {
  const ax = Math.abs(x);
  if (ax > 0.036 || y > -0.038 || y < -0.076 || z > -0.066) return 0;
  const top = -0.0445 - 0.0045 * (ax / 0.03) ** 2 - 0.006 * smooth(0.022, 0.034, ax);
  return smooth(top + 0.0022, top - 0.0016, y) * smooth(lipTop(x) - 0.0022, lipTop(x) + 0.0004, y) * smooth(0.0345, 0.0275, ax) * smooth(-0.07, -0.082, z) * (1 - 0.12 * Math.exp(-((x / 0.0025) ** 2)));
}
function goatee(x, y, z) {
  const ax = Math.abs(x);
  const chin = smooth(-0.0785, -0.085, y) * smooth(0.027, 0.018, ax) * smooth(-0.03, -0.05, z);
  const side = smooth(0.006, 0.0025, Math.abs(ax - 0.0275)) * smooth(-0.05, -0.06, y) * smooth(-0.096, -0.085, y) * smooth(-0.06, -0.07, z);
  return clamp01(Math.max(chin, side, mustache(x, y, z)) * (1 - lipMask(x, y, z, 0.0004)));
}
const beardOf = { full: beardBase, short: beardBase, stubble: beardBase, goatee, mustache, none: () => 0 };
// הזזת נקודת הזקן: נפח החוצה + נפילה למטה. מחזיר [החוצה, למטה, קדימה]
function beardShift(style, x, y, z, m, az, len) {
  if (m <= 0.01) return ZERO3;
  const below = smooth(-0.05, -0.105, y), front = smooth(1.15, 0.2, Math.abs(az)), ax = Math.abs(x);
  const tuft = Math.sin(az * 19 + y * 30) * 0.5 + Math.sin(az * 41 + 1.3) * 0.3;
  switch (style) {
    case 'full': { const o = m * (0.0055 + 0.0085 * below + 0.0012 * tuft); const b2 = mix(smooth(-0.079, -0.107, y), below, smooth(0.022, 0.04, ax)); const h = m * b2 * front * len * (1 - 0.35 * smooth(0, 0.045, ax)); return [o, h * (1 + 0.1 * tuft), h * 0.16]; }
    case 'short': return [m * (0.0032 + 0.0028 * below + 0.0005 * tuft), m * below * front * 0.0065, 0];
    case 'goatee': return [m * (0.0035 + 0.0025 * below), m * below * 0.009, 0];
    case 'mustache': return [m * 0.0048, m * 0.0015 * smooth(0.01, 0.03, ax), 0];
    default: return ZERO3;
  }
}
const ZERO3 = [0, 0, 0];

// ---------- עיוות לכל דמות ----------
// f: {width, jaw, nose, cheeks, wrinkles, age(0..1), child, long, chin, brow}
function makeDeform(f) {
  const nk = f.nose === 'big' ? 1 : f.nose === 'round' ? 0.55 : f.nose === 'small' ? -0.6 : f.nose === 'hook' ? 0.8 : 0;
  const nw = f.nose === 'big' ? 0.22 : f.nose === 'round' ? 0.34 : f.nose === 'small' ? -0.1 : f.nose === 'hook' ? 0.06 : 0;
  const hook = f.nose === 'hook' ? 1 : f.nose === 'big' ? 0.45 : 0;
  const jw = (f.jaw || 1) - 1, ck = (f.cheeks ?? 0.4) - 0.4, wd = f.width || 1, age = f.age || 0, ch = f.child || 0;
  const lg = (f.long || 1) - 1, chn = f.chin || 0;
  return (x, y, z, o) => {
    const ax = Math.abs(x);
    const front = smooth(0.0, -0.05, z);
    let X = x * (1 + (wd - 1) * 0.6), Y = y, Z = z;
    // לסת וסנטר
    const low = smooth(-0.03, -0.085, y);
    X *= 1 + jw * 1.5 * low - ch * 0.08 * low;
    Z -= (jw * 0.05 + chn * 0.006) * smooth(-0.08, -0.1, y) * front * smooth(0.04, 0.0, ax);
    // לחיים: מלאות / שקועות
    const cg = Math.exp(-(((ax - 0.042) / 0.02) ** 2) - (((y + 0.034) / 0.026) ** 2)) * front;
    X += Math.sign(x) * cg * (ck * 0.012 + ch * 0.004 - age * 0.0015); Z -= cg * (ck * 0.008 + ch * 0.004);
    // אף
    const ng = Math.exp(-((x / 0.0165) ** 2)) * smooth(0.012, -0.024, y) * smooth(-0.051, -0.043, y) * front;
    if (ng > 0.001) {
      const tip = smooth(-0.005, -0.035, y);
      Z -= ng * (nk * (0.0025 + 0.0045 * tip) - ch * 0.004 * tip + hook * 0.0042 * Math.exp(-(((y + 0.008) / 0.012) ** 2)));
      Y -= ng * (nk * 0.0022 * tip + age * 0.0016 * tip - ch * 0.002 * tip);
      X += x * ng * tip * (nw + 0.12 * age);
    }
    // גיל: שקיות, קפלים ולחיים צונחות
    if (age > 0.3) {
      const a = (age - 0.3) / 0.7;
      const jowl = Math.exp(-(((ax - 0.036) / 0.014) ** 2) - (((y + 0.083) / 0.015) ** 2)) * smooth(-0.02, -0.05, z);
      X += Math.sign(x) * jowl * a * 0.0035; Y -= jowl * a * 0.004;
    }
    Y *= 1 + lg * smooth(0, -0.05, y) * 0.9;
    // ילד: פנים קצרות יותר, מצח גבוה
    if (ch) { Y *= 1 - 0.1 * ch * smooth(0.0, -0.06, y); Y += ch * 0.004 * smooth(0.04, 0.1, y); }
    o[0] = X; o[1] = Y; o[2] = Z;
    return o;
  };
}

// ---------- מסכות הצבע (פעם אחת לכל רזולוציה) ----------
const MASKS = new Map();
function masksOf(S) {
  let M = MASKS.get(S);
  if (M) return M;
  const b = baseOf(56, 44, true), { NA, NE, T, P, N } = b;
  const n = S * S;
  M = { S, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), ao: new Float32Array(n), blush: new Float32Array(n), lip: new Float32Array(n), browD: new Float32Array(n), beard: new Float32Array(n), goatee: new Float32Array(n), mus: new Float32Array(n), wr: new Float32Array(n), str: new Float32Array(n), str2: new Float32Array(n), pore: new Float32Array(n), az: new Float32Array(S), eye: new Float32Array(n) };
  let j0 = 0;
  for (let ty = 0; ty < S; ty++) {
    const t = (ty + 0.5) / S;
    while (j0 < NE - 1 && T[j0 + 1] < t) j0++;
    const fj = clamp01((t - T[j0]) / (T[j0 + 1] - T[j0]));
    for (let tx = 0; tx < S; tx++) {
      const s = ((tx + 0.5) / S) * NA, k0 = Math.min(NA - 1, s | 0), fk = s - k0;
      const q00 = (j0 * (NA + 1) + k0) * 3, q10 = q00 + (NA + 1) * 3;
      const w0 = (1 - fk) * (1 - fj), w1 = fk * (1 - fj), w2 = (1 - fk) * fj, w3 = fk * fj;
      const at = (A, a) => A[q00 + a] * w0 + A[q00 + 3 + a] * w1 + A[q10 + a] * w2 + A[q10 + 3 + a] * w3;
      const x = at(P, 0), y = at(P, 1), z = at(P, 2), o = ty * S + tx;
      const az = azOf((tx + 0.5) / S);
      if (ty === 0) M.az[tx] = az;
      M.x[o] = x; M.y[o] = y; M.z[o] = z;
      const ax = Math.abs(x);
      // קווצות: לאורך כיוון הצמיחה (el), צפופות מסביב
      M.str[o] = noise2(az * 62, y * 26, 3) * 0.6 + noise2(az * 128, y * 44, 5) * 0.4;
      M.str2[o] = noise2(az * 24, y * 12, 9);
      M.pore[o] = (noise2(x * 260, y * 260 + z * 130, 1) - 0.5) * 0.6 + (hash2(tx, ty, 11) - 0.5) * 0.4;
      let ao = 1;
      ao *= 1 - 0.3 * smooth(-0.088, -0.112, y) * smooth(-0.075, -0.02, z); // מתחת ללסת
      ao *= 1 - 0.12 * smooth(0.02, 0.06, z) * smooth(-0.03, -0.07, y);
      if (z < -0.03) {
        const front = smooth(-0.04, -0.075, z);
        const ny = at(N, 1);
        M.blush[o] = front * (0.5 * Math.exp(-(((ax - 0.041) / 0.017) ** 2) - (((y + 0.021) / 0.018) ** 2)) + 0.45 * Math.exp(-((x / 0.011) ** 2) - (((y + 0.032) / 0.012) ** 2)) * smooth(-0.097, -0.106, z) + 0.12 * Math.exp(-(((y + 0.1) / 0.012) ** 2)));
        M.lip[o] = lipMask(x, y, z);
        const ex = ax - EYE.x, ey = y - EYE.y;
        // שקע העין, קמט העפעף, הצל שבצד האף, קפל האף־שפה, מתחת לשפה, נחיר, זווית הפה
        ao *= 1 - 0.3 * Math.exp(-(((ax - 0.0165) / 0.0065) ** 2) - (((y - 0.004) / 0.0095) ** 2)) * front;
        ao *= 1 - 0.26 * Math.exp(-((ex / 0.018) ** 2) - (((ey - 0.0118 + 0.006 * (ex / 0.017) ** 2) / 0.0036) ** 2)) * front;
        ao *= 1 - 0.13 * Math.exp(-((ex / 0.015) ** 2) - (((ey + 0.0135) / 0.0055) ** 2)) * front;
        ao *= 1 - 0.2 * Math.exp(-(((ax - 0.0165) / 0.0036) ** 2) - (((y + 0.0365) / 0.0075) ** 2)) * front;
        ao *= 1 - 0.55 * Math.min(1, 1.3 * Math.exp(-(((ax - 0.0068) / 0.0036) ** 2) - (((y + 0.0415) / 0.0026) ** 2)) * smooth(-0.1, -0.5, ny));
        ao *= 1 - 0.16 * Math.exp(-((x / 0.012) ** 2) - (((y + 0.0445) / 0.0035) ** 2)) * front;
        ao *= 1 - 0.2 * Math.exp(-((x / 0.014) ** 2) - (((y + 0.0795) / 0.0032) ** 2)) * front;
        ao *= 1 - 0.36 * Math.exp(-(((ax - 0.0242) / 0.0026) ** 2) - (((y - mouthY(x)) / 0.0024) ** 2)) * front;
        ao *= 1 - 0.55 * Math.exp(-(((y - mouthY(x)) / 0.0011) ** 2)) * smooth(0.0245, 0.021, ax) * front;
        ao *= 1 + 0.05 * Math.exp(-((x / 0.004) ** 2)) * smooth(-0.095, -0.103, z);
        // קמטים (גיל): מצח, בין הגבות, זוויות העיניים, אף־שפה, שקיות
        const wv = 0.0011 * Math.sin(x * 190) - 0.004 * (ax / 0.045) ** 2;
        let w = 0;
        for (const yy of [0.036, 0.0445, 0.053]) w = Math.max(w, Math.exp(-(((y - yy - wv) / 0.0011) ** 2)) * smooth(0.046, 0.03, ax));
        w = Math.max(w, 0.8 * Math.exp(-(((ax - 0.0048) / 0.001) ** 2)) * smooth(0.012, 0.018, y) * smooth(0.032, 0.025, y));
        for (const a of [0.35, 0, -0.35]) { const u = (ax - 0.0505), v = (y - 0.001) - a * u; w = Math.max(w, 0.8 * Math.exp(-((v / 0.0009) ** 2)) * smooth(0, 0.004, u) * smooth(0.017, 0.008, u)); }
        const nlx = 0.0178 + clamp01((-0.038 - y) / 0.03) * 0.0135;
        w = Math.max(w, 1.15 * Math.exp(-(((ax - nlx) / 0.0014) ** 2)) * smooth(-0.036, -0.043, y) * smooth(-0.072, -0.062, y));
        w = Math.max(w, 0.75 * Math.exp(-(((ey + 0.0155 - 0.004 * (ex / 0.014) ** 2) / 0.0011) ** 2)) * smooth(0.016, 0.009, Math.abs(ex)));
        M.wr[o] = w * front;
        // גבות: מרחק מנורמל מהציר (מתעבה בפנים ונדקק החוצה)
        const u = clamp01((ax - 0.0095) / 0.0435);
        const yc = 0.0162 + 0.0074 * Math.sin(Math.PI * Math.min(1, 0.72 * Math.pow(u, 0.85))) - 0.0042 * u * u * u;
        const th = (0.0046 - 0.0026 * u * u) * smooth(-0.02, 0.12, u + 0.02) * smooth(1.02, 0.8, u);
        const inside = ax > 0.0095 && ax < 0.056;
        M.browD[o] = inside && th > 0.0002 ? Math.abs(y - yc) / th : 9;
        M.eye[o] = Math.exp(-((ex / 0.02) ** 2) - ((ey / 0.013) ** 2)) * front;
      } else M.browD[o] = 9;
      M.ao[o] = ao;
      M.beard[o] = y < 0.012 && z < 0.03 ? beardBase(x, y, z) * smooth(-0.112, -0.1, y + 0.02 * smooth(-0.07, 0.01, z)) : 0;
      M.goatee[o] = z < -0.03 ? goatee(x, y, z) : 0;
      M.mus[o] = z < -0.05 ? mustache(x, y, z) : 0;
    }
  }
  MASKS.set(S, M);
  return M;
}

const S8 = new Uint8Array(4097);
for (let k = 0; k <= 4096; k++) { const c = k / 4096; S8[k] = Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); }
const s8 = (c) => S8[(c <= 0 ? 0 : c >= 1 ? 1 : c) * 4096 | 0];

// מפת הראש של דמות אחת
const TEXC = new Map(); // מפתח מראה → {tex, n}
export function headTexture(F, S) {
  const key = JSON.stringify([F.skin, F.hairC, F.browC, F.beardC, F.hair, F.beard, F.brow, F.age, F.wrinkles, F.child, S]);
  const hit = TEXC.get(key);
  if (hit) { hit.n++; return hit.tex; }
  const M = masksOf(S), n = S * S;
  const D = new Uint8Array(n * 4);
  const skin = F.skin, hair = F.hairC, brow = F.browC, bc = F.beardC;
  const lum = skin[0] * 0.4 + skin[1] * 0.6;
  const lipC = mixc([skin[0] * 0.84, skin[1] * 0.62, skin[2] * 0.6], [0.38, 0.16, 0.13], 0.25);
  const red = [Math.min(1, skin[0] * 1.06), skin[1] * 0.74, skin[2] * 0.68];
  const bm = F.beard === 'goatee' ? M.goatee : F.beard === 'mustache' ? M.mus : M.beard;
  const dens = { full: 0.97, short: 0.9, goatee: 0.92, mustache: 0.95, stubble: 0.42, none: F.child || F.age < 0.01 ? 0 : 0.1 }[F.beard] ?? 0;
  const style = F.hair, wr = F.wrinkles || 0;
  const hl = new Float32Array(S);
  for (let tx = 0; tx < S; tx++) hl[tx] = style === 'none' ? 9 : hairBottom(style, M.az[tx]);
  const bt = 0.7 + 0.55 * F.brow;
  for (let o = 0; o < n; o++) {
    const tx = o % S, y = M.y[o];
    const p = M.pore[o];
    let k = 1 + 0.035 * p;
    let r = skin[0] * k, g = skin[1] * k, b = skin[2] * k;
    const bl = M.blush[o] * (0.55 + 0.4 * (F.child || 0));
    if (bl > 0.002) { r += (red[0] - r) * bl; g += (red[1] - g) * bl; b += (red[2] - b) * bl; }
    const e = M.eye[o] * (0.16 + 0.12 * F.age);
    if (e > 0.004) { r *= 1 - 0.5 * e; g *= 1 - 0.85 * e; b *= 1 - 0.7 * e; }
    let rough = 0.52 - 0.05 * M.blush[o] + 0.05 * p;
    const lm = M.lip[o];
    if (lm > 0.004) {
      const kk = 0.72 * lm, sh = (y > MOUTH_Y ? 0.86 : 1.0) * (1 + 0.08 * p);
      r += (lipC[0] * sh - r) * kk; g += (lipC[1] * sh - g) * kk; b += (lipC[2] * sh - b) * kk;
      rough -= 0.12 * lm;
    }
    let ao = M.ao[o];
    if (wr > 0) ao *= 1 - 0.3 * wr * M.wr[o];
    r *= ao; const ag = ao * (0.86 + 0.14 * ao); g *= ag; b *= ag; // הצל בעור — חם
    // גבות
    const bd = M.browD[o] / bt;
    if (bd < 1.25) { const m = clamp01((1.2 - bd) * 1.7) * (0.62 + 0.55 * M.str[o]); const kk = m > 0.94 ? 0.94 : m; r += (brow[0] - r) * kk; g += (brow[1] - g) * kk; b += (brow[2] - b) * kk; rough += (0.8 - rough) * kk; }
    // זקן
    const bv = bm[o];
    if (bv > 0.01 && dens > 0) {
      const str = M.str[o];
      // קצה: קווצות בודדות (לא קו חד)
      let m = F.beard === 'none' || F.beard === 'stubble' ? bv * dens * (0.6 + 0.8 * (p + 0.5)) : clamp01((bv * 1.5 - 0.62 * (1 - str) - 0.05) * 1.15) * dens;
      if (m > 1) m = 1;
      const sh = F.beard === 'none' || F.beard === 'stubble' ? 1 : 0.5 + 1.05 * str + 0.45 * (M.str2[o] - 0.5);
      r += (bc[0] * sh - r) * m; g += (bc[1] * sh - g) * m; b += (bc[2] * sh - b) * m;
      rough += (0.72 - rough) * m;
    }
    // שיער
    const h = y - hl[tx];
    if (h > -0.006) {
      const str = M.str[o];
      let m = clamp01((h + 0.0025 - 0.0048 * (1 - str)) / 0.0042);
      if (style === 'bald_ring') m *= hairMask(style, M.az[tx], y, 0.005);
      if (m > 0) {
        const sh = 0.5 + 1.0 * str + 0.5 * (M.str2[o] - 0.5);
        const low = 0.72 + 0.28 * clamp01(h / 0.02); // המדורג בצדדים — מעט עור מציץ
        const kk = m * low;
        r += (hair[0] * sh - r) * kk; g += (hair[1] * sh - g) * kk; b += (hair[2] * sh - b) * kk;
        rough += ((style === 'slick' ? 0.36 : 0.6) - rough) * m;
      }
    }
    const q = o * 4;
    D[q] = s8(r); D[q + 1] = s8(g); D[q + 2] = s8(b); D[q + 3] = clamp(rough, 0.2, 1) * 255;
  }
  void lum;
  const tex = new THREE.DataTexture(D, S, S, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = 2;
  tex.name = 'human-face'; tex.needsUpdate = true;
  tex.userData = { key };
  TEXC.set(key, { tex, n: 1 });
  return tex;
}
export function releaseHeadTexture(tex) {
  const e = tex && tex.userData && TEXC.get(tex.userData.key);
  if (e && --e.n <= 0) { TEXC.delete(tex.userData.key); tex.dispose(); }
}

// ---------- עפעפיים (קנוני, שמור) ----------
const LID_H = 1.22;
const lidUp = (s) => 0.43 * Math.pow(clamp01(1 - s * s), 0.55) + 0.0 + 0.04 * clamp(s, -1, 1);
const lidLo = (s) => -0.34 * Math.pow(clamp01(1 - s * s), 0.62) + 0.0 + 0.04 * clamp(s, -1, 1);
function skinAlong(cx, cy, cz, d, r0, r1) {
  let lo = r0, hi = r0;
  if (headSdf(cx + d[0] * r0, cy + d[1] * r0, cz + d[2] * r0) > 0) return r0;
  while (hi < r1) { hi += 0.0012; if (headSdf(cx + d[0] * hi, cy + d[1] * hi, cz + d[2] * hi) > 0) break; lo = hi; }
  for (let it = 0; it < 7; it++) { const m = (lo + hi) / 2; if (headSdf(cx + d[0] * m, cy + d[1] * m, cz + d[2] * m) > 0) hi = m; else lo = m; }
  return (lo + hi) / 2;
}
const LIDS = new Map();
function lidBase(upper, sx, NS) {
  const key = (upper ? 100 : 0) + NS * 2 + (sx > 0 ? 1 : 0);
  let L = LIDS.get(key);
  if (L) return L;
  const ex = sx * EYE.x, ey = EYE.y, ez = EYE.z, R = EYE.r;
  const rows = upper
    ? [[-0.03, 0.0001, 'lash'], [0.0, 0.0011, 'lash'], [0.075, 0.0017, 'lid'], [0.26, 0.0016, 'lid'], [0.44, 0.0004, 'skin'], [0.66, -0.0012, 'skin']]
    : [[0.0, 0.0002, 'wet'], [-0.05, 0.001, 'low'], [-0.2, 0.001, 'skin'], [-0.44, -0.0012, 'skin']];
  const p = [], n = [], uv = [], i = [], tag = [];
  for (const [dEl, dr0, tg] of rows) for (let k = 0; k <= NS; k++) {
    const s = -1.06 + (2.22 * k) / NS, q = clamp01(1 - s * s), h = s * LID_H;
    const el = (upper ? lidUp(s) : lidLo(s)) + dEl * (1 - 0.35 * (1 - q));
    const dr = dr0 > 0 ? dr0 * (0.15 + 0.85 * smooth(1.1, 0.7, Math.abs(s))) : dr0;
    const d = [Math.cos(el) * Math.sin(h) * sx, Math.sin(el), -Math.cos(el) * Math.cos(h)];
    const rs = skinAlong(ex, ey, ez, d, R - 0.004, R + 0.03);
    let rr, nn;
    const ns = sdfNormal(ex + d[0] * rs, ey + d[1] * rs, ez + d[2] * rs);
    if (dr < 0) { rr = Math.min(rs + dr, R + 0.0022); nn = ns; } else {
      rr = Math.max(R + dr, rs - 0.0004);
      rr = mix(rr, rs - 0.0004, smooth(0.9, 1.08, Math.abs(s)));
      rr = Math.min(rr, R + 0.0034);
      const t3 = smooth(R + dr - 0.0006, R + dr + 0.0004, rs);
      nn = [d[0] * (1 - t3) + ns[0] * t3, d[1] * (1 - t3) + ns[1] * t3, d[2] * (1 - t3) + ns[2] * t3];
      const l = Math.hypot(nn[0], nn[1], nn[2]) || 1; nn = [nn[0] / l, nn[1] / l, nn[2] / l];
    }
    const X = ex + d[0] * rr, Y = ey + d[1] * rr, Z = ez + d[2] * rr;
    p.push(X, Y, Z); n.push(nn[0], nn[1], nn[2]); tag.push(tg);
    const az = Math.atan2(X - C0[0], -(Z - C0[2])), e2 = Math.atan2(Y - C0[1], Math.hypot(X - C0[0], Z - C0[2]));
    uv.push(sOf(az), tOf(e2, az));
  }
  for (let ri = 0; ri < rows.length - 1; ri++) for (let k = 0; k < NS; k++) { const a = ri * (NS + 1) + k, b = a + 1, c = a + NS + 1, d = c + 1; i.push(a, c, b, b, c, d); }
  fixWindingRadial(p, i, [ex, ey, ez]);
  L = { p, n, uv, i, tag };
  LIDS.set(key, L);
  return L;
}

// ---------- הראש ----------
// F: {skin, hairC, browC, beardC, iris, sclera (לינארי), hair, beard, brow, age 0..1, wrinkles, width, jaw, nose, cheeks, long, chin, child, beardLen, covered, peyot, kippah}
// q: {head:[NA, NE], eye:bool, S}
export function buildHead(bld, F, q) {
  const [NA, NE] = q.head, slit = !!q.eye;
  const b = baseOf(NA, NE, slit), nV = (NA + 1) * (NE + 1);
  const def = makeDeform(F), O = HEAD_O, t3 = [0, 0, 0];
  const bf = beardOf[F.beard] || beardOf.none, vol = F.beard === 'full' || F.beard === 'short' || F.beard === 'goatee' || F.beard === 'mustache';
  const p = new Array(nV * 3), cols = new Array(nV * 3), OFF = new Float32Array(nV);
  let top = 0;
  for (let v = 0, k = 0; v < nV; v++, k += 3) {
    const x = b.P[k], y = b.P[k + 1], z = b.P[k + 2], az = b.az[v];
    def(x, y, z, t3);
    const ht = F.hair === 'none' ? 0 : hairThick(F.hair, x, y, z, az, F.covered);
    let ox = 0, oy = 0, oz = 0;
    let off = ht;
    if (ht > 0) { ox = b.D[k] * ht; oy = b.D[k + 1] * ht; oz = b.D[k + 2] * ht; }
    let m = 0;
    if (vol && y < 0.012 && z < 0.03) {
      m = bf(x, y, z) * (F.beard === 'full' ? 1 : smooth(-0.112, -0.1, y + 0.02 * smooth(-0.07, 0.01, z)));
      if (m > 0.01) { const s = beardShift(F.beard, x, y, z, m, az, F.beardLen); ox += b.N[k] * s[0]; oy += b.N[k + 1] * s[0] - s[1]; oz += b.N[k + 2] * s[0] - s[2]; off = Math.max(off, s[0] + s[1]); }
    }
    OFF[v] = off;
    p[k] = t3[0] + ox + O[0]; p[k + 1] = t3[1] + oy + O[1]; p[k + 2] = t3[2] + oz + O[2];
    if (p[k + 1] > top) top = p[k + 1];
    let ao = 1;
    if (ht > 0) ao *= 0.86 + 0.14 * smooth(0, 0.05, y - hairBottom(F.hair, az));
    if (F.beard === 'full' && m > 0.1) ao *= 1 - 0.25 * smooth(-0.095, -0.115, y) * smooth(-0.07, -0.03, z);
    cols[k] = cols[k + 1] = cols[k + 2] = ao;
  }
  const i = [];
  const row = NA + 1;
  const slitJ = slit ? b.T.indexOf(T_LO) : -1;
  // רוחב הפתח: עד העמודה האחרונה שליד זוויות הפה
  let xe = 0;
  if (slit) for (let k = 0; k <= NA; k++) { const o = (slitJ * row + k) * 3, x = Math.abs(b.P[o]); if (b.P[o + 2] < 0 && x < 0.0272 && x > xe) xe = x; }
  for (let j = 0; j < NE; j++) for (let k = 0; k < NA; k++) {
    const a = j * row + k;
    if (j === slitJ) { const xm = Math.max(Math.abs(b.P[a * 3]), Math.abs(b.P[(a + 1) * 3])); if (xm <= xe + 1e-6 && b.P[a * 3 + 2] < 0) continue; } // פתח הפה
    i.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
  }
  fixWindingRadial(p, i, [O[0] + C0[0], O[1] + C0[1], O[2] + C0[2]]);
  const nm = computeNormals(p, i), n = new Array(nV * 3);
  for (let v = 0, k = 0; v < nV; v++, k += 3) {
    const t = smooth(0.0002, 0.0014, OFF[v]);
    const nx = b.N[k] * (1 - t) + nm[k] * t, ny = b.N[k + 1] * (1 - t) + nm[k + 1] * t, nz = b.N[k + 2] * (1 - t) + nm[k + 2] * t;
    const l = Math.hypot(nx, ny, nz) || 1;
    n[k] = nx / l; n[k + 1] = ny / l; n[k + 2] = nz / l;
  }
  const HB = [[B.head, 1]];
  const loRow = slit ? slitJ : -1;
  const jawAt = (x, y, z, v) => {
    const ax = Math.abs(x);
    const jr = v >= 0 && slit ? (v / row | 0) : -1;
    const c = jr >= 0 ? (jr <= loRow ? 1 : 0) : (y < mouthY(x) ? 1 : 0);
    const down = smooth(-0.045, -0.092, y);
    // השפה התחתונה: הכי הרבה במרכז, אפס בזוויות הפה (פתח מעוגל); למטה מהשפה — כל הסנטר
    const u = slit ? ax / xe : ax / 0.0232, par = u < 1 ? Math.pow(1 - u * u, 0.65) : 0;
    const base = mix(1, down, smooth(0.018, 0.032, ax));
    const w = mix(c * mix(par, base, smooth(0, 0.02, mouthY(x) - y)), down, smooth(0.028, 0.046, ax));
    return w * smooth(0.025, -0.025, z);
  };
  bld.add({ p, i, n, uv: b.uv, cols, sel: SEL.FACE, mat: MAT_SKIN, rough: 0.55,
    w: (x, y, z, v) => {
      const k = v * 3, cx = b.P[k], cy = b.P[k + 1], cz = b.P[k + 2];
      const jw = jawAt(cx, cy, cz, v);
      if (jw > 0.004) return [[B.head, 1 - jw], [B.jaw, jw]];
      if (slit && cz < -0.05 && cy > 0.004 && cy < 0.045) { const bw = 0.85 * Math.exp(-(((cy - 0.019) / 0.0085) ** 2)) * smooth(0.06, 0.045, Math.abs(cx)); return bw > 0.01 ? [[B.head, 1 - bw], [B.brow, bw]] : HB; }
      return HB;
    } });

  const D3 = (x, y, z) => { def(x, y, z, t3); return [t3[0] + O[0], t3[1] + O[1], t3[2] + O[2]]; };
  const pivots = { jaw: [JAW[0] + O[0], JAW[1] + O[1], JAW[2] + O[2]], brow: [0, 0.02 + O[1], -0.08 + O[2]] };

  // ===== עיניים =====
  for (const sx of [-1, 1]) {
    const c = D3(sx * EYE.x, EYE.y, EYE.z), R = EYE.r;
    const nmS = sx < 0 ? 'L' : 'R';
    pivots['lid' + nmS] = c; pivots['eye' + nmS] = c;
    const SG = slit ? (q.hand === 2 ? 14 : 10) : 6;
    // [זווית מהציר, צבע] — קווי צבע חדים בזכות טבעות כפולות
    const iris = F.iris, irisO = mulc(iris, 0.45), scl = F.sclera;
    const rings = slit ? [[0, BLK], [0.2, BLK], [0.2, mulc(iris, 1.5)], [0.4, iris], [0.48, irisO], [0.54, scl], [1.32, mulc(mixc(scl, F.skin, 0.4), 0.8)]]
      : [[0, BLK], [0.44, irisO], [0.44, scl], [1.2, mulc(scl, 0.85)]];
    const pp = [], nn = [], cc = [], ii = [];
    for (const [a, col] of rings) for (let k = 0; k <= SG; k++) {
      const th = (k / SG) * Math.PI * 2, sa = Math.sin(a), ca = Math.cos(a);
      const lx = sa * Math.cos(th), ly = sa * Math.sin(th), lz = -ca;
      const bulge = a < 0.5 ? 1.02 : 1;
      pp.push(c[0] + lx * R * bulge, c[1] + ly * R * bulge, c[2] + lz * R * bulge);
      nn.push(lx, ly, lz);
      // הצל של העפעף העליון על גלגל העין
      const sh = 1 - 0.42 * smooth(0.1, 0.62, ly);
      cc.push(col[0] * sh, col[1] * sh, col[2] * sh);
    }
    for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < SG; k++) { const a = j * (SG + 1) + k; ii.push(a, a + SG + 1, a + 1, a + 1, a + SG + 1, a + SG + 2); }
    fixWindingRadial(pp, ii, c);
    bld.add({ p: pp, i: ii, n: nn, cols: cc, mat: MAT_GLOSS, rough: 0.12, w: [[B['eye' + nmS], 1]] });
    if (slit) {
      // נקודת אור (לשני הגלגלים מאותו צד — כמו שמש אחת), ונקודה קטנה ממול
      for (const [gx, gy, gr, gk] of [[0.27, 0.27, 0.105, 1], [-0.2, -0.2, 0.05, 0.55]]) {
        const pg = [], ig = [], cg = [], ng = [];
        const g0 = [gx, gy, -Math.sqrt(1 - gx * gx - gy * gy)];
        for (let k = 0; k <= 6; k++) {
          const a = k === 6 ? 0 : (k / 6) * Math.PI * 2, rr = k === 6 ? 0 : gr;
          const lx = g0[0] + Math.cos(a) * rr, ly = g0[1] + Math.sin(a) * rr, lz = -Math.sqrt(Math.max(0, 1 - lx * lx - ly * ly));
          pg.push(c[0] + lx * R * 1.032, c[1] + ly * R * 1.032, c[2] + lz * R * 1.032); ng.push(lx, ly, lz);
          cg.push(gk, gk, gk);
        }
        for (let k = 0; k < 6; k++) ig.push(6, k, (k + 1) % 6);
        fixWindingRadial(pg, ig, c);
        bld.add({ p: pg, i: ig, n: ng, cols: cg, mat: MAT_GLOSS, rough: 0.3, w: [[B['eye' + nmS], 1]] });
      }
      for (const upper of [true, false]) {
        const NS = q.hand === 2 ? 10 : 8, L = lidBase(upper, sx, NS);
        const pl = [], cl = [];
        const lash = mulc(F.browC, 0.5), rt = (a) => [a[0] / F.skin[0], a[1] / F.skin[1], a[2] / F.skin[2]];
        const LC2 = { lash: rt(lash), lid: [0.97, 0.93, 0.91], wet: rt([F.skin[0] * 0.92, F.skin[1] * 0.72, F.skin[2] * 0.68]), low: [0.97, 0.9, 0.88], skin: [1, 1, 1] };
        // הסטת העין אחרי העיוות (הפנים רחבות יותר וכו')
        const dx = c[0] - (sx * EYE.x + O[0]), dy = c[1] - (EYE.y + O[1]), dz = c[2] - (EYE.z + O[2]);
        for (let v = 0; v < L.tag.length; v++) { pl.push(L.p[v * 3] + O[0] + dx, L.p[v * 3 + 1] + O[1] + dy, L.p[v * 3 + 2] + O[2] + dz); const lc = LC2[L.tag[v]]; cl.push(Math.min(1, lc[0]), Math.min(1, lc[1]), Math.min(1, lc[2])); }
        bld.add({ p: pl, i: L.i, n: L.n, uv: L.uv, cols: cl, sel: SEL.FACE, mat: MAT_SKIN, w: upper ? (x, y, z, v) => { const r = v / (NS + 1) | 0; const k = r < 4 ? 1 : r === 4 ? 0.5 : 0; return k === 1 ? [[B['lid' + nmS], 1]] : k ? [[B['lid' + nmS], k], [B.head, 1 - k]] : HB; } : HB });
      }
    }
  }

  // ===== חלל הפה ושיניים: נבנה מהשפה של החריץ עצמו (בלי מרווחים) =====
  if (slit) {
    const ks = [];
    for (let k = 0; k <= NA; k++) { const o = (slitJ * row + k) * 3; if (b.P[o + 2] < 0 && Math.abs(b.P[o]) < 0.034) ks.push(k); }
    const vAt = (r, k) => { const o = ((slitJ + r) * row + k) * 3; return [p[o], p[o + 1], p[o + 2]]; };
    const pp = [], ii = [], ww = [], cc = [], nk = ks.length;
    for (let r = 0; r < 4; r++) for (const k of ks) {
      const u = vAt(1, k), l = vAt(0, k), t = r / 3, in1 = r === 0 || r === 3 ? 0 : 1;
      const q0 = r < 2 ? u : l;
      pp.push(q0[0] * (1 - 0.08 * in1), q0[1] + (r === 1 ? 0.0045 : r === 2 ? -0.0045 : 0), q0[2] + 0.0165 * in1);
      const o = (slitJ * row + k) * 3, jw = jawAt(b.P[o], b.P[o + 1], b.P[o + 2], slitJ * row + k);
      ww.push(r < 2 ? HB : [[B.head, 1 - jw], [B.jaw, jw]]);
      cc.push(...(in1 ? [0.03, 0.006, 0.005] : [0.1, 0.028, 0.022])); void t;
    }
    for (let r = 0; r < 3; r++) for (let k = 0; k < nk - 1; k++) { const a = r * nk + k; ii.push(a, a + 1, a + nk, a + 1, a + nk + 1, a + nk); }
    { // הקיר האחורי פונה החוצה (‎-Z), אל מי שמסתכל לתוך הפה
      const m = (nk + (nk >> 1)) * 3, a = [pp[m + 3] - pp[m], pp[m + 4] - pp[m + 1]], d = [pp[m + nk * 3] - pp[m], pp[m + nk * 3 + 1] - pp[m + 1]];
      if (a[0] * d[1] - a[1] * d[0] > 0) { const f = flip(ii); for (let k = 0; k < ii.length; k++) ii[k] = f[k]; }
    }
    bld.add({ p: pp, i: ii, cols: cc, mat: MAT_CLOTH, rough: 0.9, w: (x, y, z, v) => ww[v] });
    const c = D3(0, MOUTH_Y, -0.0905);
    const teeth = grid(1, 6, (j, k) => { const a = -1 + k / 3; return [c[0] + a * 0.0165, c[1] + (j ? 0.005 : -0.0002), c[2] + 0.0068 + 0.0085 * a * a]; });
    fixWindingRadial(teeth.p, teeth.i, [c[0], c[1], c[2] + 0.2]);
    bld.add({ p: teeth.p, i: teeth.i, mat: MAT_GLOSS, rough: 0.35, color: [0.56, 0.52, 0.45], w: HB });
  }

  // ===== אוזניים: משטח עם שפה (הליקס) מורמת, שקע הקונכייה ותנוך =====
  for (const sx of [-1, 1]) {
    const SG = slit ? (q.hand === 2 ? 14 : 11) : 7, rows = slit ? [0, 0.45, 0.72, 0.88, 1.0, 1.0, 0.8] : [0, 0.75, 1.0, 0.7];
    const base = D3(sx * 0.0715, -0.011, 0.012);
    const H = 0.0305 + 0.004 * F.age, W = 0.0175;
    const pp = [], cc = [], ii = [];
    for (let j = 0; j < rows.length; j++) for (let k = 0; k <= SG; k++) {
      const a = (k / SG) * Math.PI * 2, r = rows[j], back = slit ? j >= 5 : j >= 3;
      const cy = Math.sin(a), cz = Math.cos(a);
      // קו מתאר: עליון רחב ומעוגל, תנוך צר
      const wy = cy > 0 ? 1 : 1.04, wz = (cz > 0 ? 1.06 : 0.86) * (1 - 0.42 * smooth(-0.1, -0.95, cy));
      let ly = cy * r * H * wy, lz = cz * r * W * wz + 0.004 * cy * r;
      // עומק: שפה בולטת, קונכייה שקועה מאחורי תעלת השמע; התנוך שטוח
      let out = back ? 0.001 - 0.006 * (1 - r) : 0.0062 * smooth(0.4, 0.92, r) * smooth(-1.0, -0.2, cy) - 0.0035 * smooth(0.75, 0.2, r) + 0.0022 * Math.exp(-(((r - 0.72) / 0.12) ** 2)) * (cy > -0.4 ? 1 : 0.4);
      if (cz < -0.55 && Math.abs(cy) < 0.55 && !back) out -= 0.003 * r; // הקצה הקדמי נבלע בלחי
      const flare = 0.42;
      const X = out * Math.cos(flare) + (lz + W) * Math.sin(flare) * 0.62, Z = lz * Math.cos(flare) - out * 0.4;
      const tl = -0.16;
      pp.push(base[0] + sx * (X - 0.001), base[1] + ly * Math.cos(tl) - Z * Math.sin(tl), base[2] + ly * Math.sin(tl) + Z * Math.cos(tl));
      const in2 = back ? 0.3 : smooth(0.85, 0.3, r);
      const c1 = mulc([F.skin[0], F.skin[1] * 0.86, F.skin[2] * 0.82], 1 - 0.34 * in2);
      cc.push(c1[0], c1[1], c1[2]);
    }
    for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < SG; k++) { const a = j * (SG + 1) + k; ii.push(a, a + SG + 1, a + 1, a + 1, a + SG + 1, a + SG + 2); }
    // כיוון: פני האוזן החוצה
    let sc = 0;
    { const n2 = computeNormals(pp, ii); for (let k = 0; k <= SG; k++) sc += n2[(SG + 1 + k) * 3] * sx; }
    const def2 = computeNormals(pp, sc < 0 ? flip(ii) : ii);
    bld.add({ p: pp, i: sc < 0 ? flip(ii) : ii, n: def2, cols: cc, mat: MAT_SKIN, w: HB });
  }

  // ===== פאות: קווצה מסתלסלת לפני האוזן, יוצאת מתוך השיער =====
  if (F.peyot && slit) for (const sx of [-1, 1]) {
    const L = F.peyot, path = [], N2 = 9;
    for (let k = 0; k <= N2; k++) {
      const t = k / N2, w = smooth(0.15, 0.5, t);
      const a = D3(sx * 0.0695, 0.014 - L * t, -0.0065);
      path.push({ c: [a[0] + sx * (0.0035 + 0.0035 * Math.sin(Math.min(1, t * 1.3) * Math.PI) + 0.0028 * w * Math.sin(t * 15)), a[1], a[2] + 0.0036 * w * Math.cos(t * 15)], rs: 0.0032 * (1 - 0.55 * t), ru: 0.0056 * (1 - 0.55 * t) });
    }
    const tb = tube(path, 5, [1, 0, 0], { bulge: 1.2 });
    bld.add({ ...tb, mat: MAT_SKIN, sel: SEL.PLAIN, rough: 0.7, w: HB, color: (x, y, z, v) => mulc(F.hairC, 1.25 + 1.0 * ((v * 7) % 5) / 5) });
  }

  // נקודה על הראש (כולל שיער) לפי כיוון — לכיפה, לכובעים ולמשקפיים. az: 0 = קדימה
  const surf = (az0, el, extra = 0) => {
    const az = az0 > Math.PI ? az0 - 2 * Math.PI : az0;
    const d = dirOf(az, el), r = rayR(d[0], d[1], d[2]);
    const x = C0[0] + d[0] * r, y = C0[1] + d[1] * r, z = C0[2] + d[2] * r;
    def(x, y, z, t3);
    const h = (F.hair === 'none' ? 0 : hairThick(F.hair, x, y, z, az, F.covered)) + extra;
    return [t3[0] + d[0] * h + O[0], t3[1] + d[1] * h + O[1], t3[2] + d[2] * h + O[2]];
  };
  return { pivots, top, surf, point: D3 };
}
const BLK = [0.004, 0.004, 0.004];
