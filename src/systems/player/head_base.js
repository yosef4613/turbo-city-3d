// הבסיס המשותף של כל הראשים — מתמטיקה טהורה (בלי three), כדי שתרוץ גם ב-Worker (human_worker.js) בזמן הטעינה:
// פני העור הבסיסיות (צורות רכות — SDF) בכל רמת פירוט, קווי השיער והזקן, ומסכות הצבע (שפתיים, גבות, זקן, קמטים, צללים).
// baseOf / masksOf נשמרים; seed() מכניס תוצאה מוכנה מה-Worker. בלי Worker — מחושב כאן בפעם הראשונה, אותה תוצאה בדיוק.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
export const EYE = { x: 0.0318, y: 0.0005, z: -0.0772, r: 0.0128 };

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
export const MOUTH_Y = -0.0651, MOUTH_W = 0.0238;
export const mouthY = (x) => MOUTH_Y + 0.0019 * (x / MOUTH_W) ** 2 - 0.0007 * Math.exp(-((x / 0.004) ** 2));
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
export function sdfNormal(x, y, z) {
  const e = 0.0005;
  const nx = headSdf(x + e, y, z) - headSdf(x - e, y, z);
  const ny = headSdf(x, y + e, z) - headSdf(x, y - e, z);
  const nz = headSdf(x, y, z + e) - headSdf(x, y, z - e);
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

// ---------- פרמטרים של המשטח: (s, t) ∈ [0,1]² ↔ (az, el). s=0.5 — חזית. t — מלמטה למעלה ----------
export const C0 = [0, -0.008, 0.004];
const PA = 1.34;
export const T_UP = 0.352, T_LO = 0.336; // שתי השורות של חריץ הפה (חופפות במעט — בלי רווח כשהפה סגור)
// זווית קו הפה לכל az, לפי פני השטח האמיתיים (טבלה קטנה, פעם אחת) — החריץ יושב בדיוק על קו השפתיים המצויר
const EM_N = 24, EM_A = 0.62;
let EM = null;
function elMouth(az) {
  if (!EM) {
    EM = new Float64Array(EM_N + 1);
    for (let k = 0; k <= EM_N; k++) {
      const a = (k / EM_N) * EM_A;
      let el = -0.55;
      for (let n = 0; n < 5; n++) { const d = dirOf(a, el), r = rayR(d[0], d[1], d[2]); el += (mouthY(Math.min(0.03, d[0] * r)) - C0[1] - d[1] * r) / r; }
      EM[k] = el;
    }
  }
  const u = Math.min(EM_N - 1e-6, (Math.abs(az) / EM_A) * EM_N), k = u | 0;
  return EM[k] + (EM[k + 1] - EM[k]) * (u - k);
}
const ANCH = [[0, -1.5707], [0.06, -1.2], [0.16, -0.95], [0.27, -0.735], [T_LO, -0.5806], [T_UP, -0.5809], [0.42, -0.43], [0.49, -0.28], [0.56, -0.1], [0.62, 0.05], [0.68, 0.2], [0.76, 0.45], [0.88, 0.95], [1, 1.5707]];
function elBase(t) {
  let k = 0; while (k < ANCH.length - 2 && t > ANCH[k + 1][0]) k++;
  const a = ANCH[k], b = ANCH[k + 1];
  return a[1] + (b[1] - a[1]) * ((t - a[0]) / (b[0] - a[0]));
}
const EL_M = (elBase(T_UP) + elBase(T_LO)) / 2;
export const azOf = (s) => { const g = s * 2 - 1; return Math.PI * Math.sign(g) * Math.pow(Math.abs(g), PA); };
export const sOf = (az) => (Math.sign(az) * Math.pow(Math.abs(az) / Math.PI, 1 / PA) + 1) / 2;
// החריץ עוקב אחרי קו הפה: תיקון קטן ל-el ליד הפה
export function elOf(t, az) {
  const el = elBase(t);
  const near = Math.exp(-(((t - (T_UP + T_LO) / 2) / 0.06) ** 2)) * smooth(0.62, 0.3, Math.abs(az));
  if (near < 1e-3) return el;
  return el + near * (elMouth(az) - EL_M);
}
export function tOf(el, az) { let lo = 0, hi = 1; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (elOf(m, az) < el) lo = m; else hi = m; } return (lo + hi) / 2; }
export function rayR(dx, dy, dz) {
  // צעידת כדורים מבחוץ (ה-SDF מקורב — מקדם 0.8), ואז חציה
  let r = 0.17;
  for (let k = 0; k < 26; k++) { const d = headSdf(C0[0] + dx * r, C0[1] + dy * r, C0[2] + dz * r); if (d < 0.0003) break; r -= d * 0.82; }
  let lo = r - 0.003, hi = r + 0.002;
  for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (headSdf(C0[0] + dx * m, C0[1] + dy * m, C0[2] + dz * m) < 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
export const dirOf = (az, el) => { const ce = Math.cos(el); return [ce * Math.sin(az), Math.sin(el), -ce * Math.cos(az)]; };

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
export function baseOf(NA, NE, slit) {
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
export const hairBottom = (style, az) => lineAt(style === 'receding' ? HAIRLINE.receding : HAIRLINE.short, Math.abs(az));
// מסכת השיער (0..1) בנקודת עור
export function hairMask(style, az, y, soft) {
  if (style === 'none') return 0;
  const hb = hairBottom(style, az);
  let m = smooth(-soft, soft, y - hb);
  if (style === 'bald_ring') { const top = 0.045 + 0.028 * smooth(1.4, 2.6, Math.abs(az)); m *= smooth(top + 0.012, top - 0.004, y) * smooth(1.05, 1.3, Math.abs(az)); }
  return m;
}
// עובי השיער (מטרים)
export function hairThick(style, x, y, z, az, covered) {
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
export const beardOf = { full: beardBase, short: beardBase, stubble: beardBase, goatee, mustache, none: () => 0 };
// הזזת נקודת הזקן: נפח החוצה + נפילה למטה. מחזיר [החוצה, למטה, קדימה]
export function beardShift(style, x, y, z, m, az, len) {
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

// ---------- מסכות הצבע (פעם אחת לכל רזולוציה) ----------
const MASKS = new Map();
export function masksOf(S) {
  let M = MASKS.get(S);
  if (M) return M;
  const b = baseOf(46, 36, true), { NA, NE, T, P, N } = b;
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
      M.beard[o] = y < 0.012 && z < 0.03 ? beardBase(x, y, z) * smooth(-0.13, -0.116, y + 0.004 * smooth(-0.07, 0.01, z)) : 0;
      M.goatee[o] = z < -0.03 ? goatee(x, y, z) : 0;
      M.mus[o] = z < -0.05 ? mustache(x, y, z) : 0;
    }
  }
  MASKS.set(S, M);
  return M;
}

// תוצאה מוכנה מה-Worker (לא דורסת מה שכבר חושב)
export function seed(d) {
  for (const [k, v] of d.bases) if (!BASES.has(k)) BASES.set(k, v);
  for (const [k, v] of d.masks) if (!MASKS.has(k)) MASKS.set(k, v);
}
export const dump = () => ({ bases: [...BASES], masks: [...MASKS] });
