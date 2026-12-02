// הבית של יוסף — ערכת רהיטים פרוצדורלית (בלי תמונות): כל רהיט נבנה מקופסאות/גלילים דרך הבונה B של geom.js.
// מערכת מקומית: המקור = מרכז טביעת הרגל על הרצפה (y=0). רוחב w לאורך X, עומק d לאורך Z, גובה h.
// החזית פונה ל-+Z (דלתות, צד הישיבה, רגלי המיטה, הכיור…); הגב ב--Z (בדרך כלל צמוד לקיר — ואז הפאה האחורית מושמטת).
// חריגים (מתועדים ליד כל סוג): art — מרכז התמונה בגובה opt.y (ברירת מחדל 1.5) ו-h הוא גובה התמונה;
// ceilingLamp — h הוא גובה התקרה, והגוף תלוי ממנה באורך opt.drop; hob — h הוא גובה המשטח שעליו יושבות הכיריים.
import * as THREE from 'three';
import { K } from './geom.js';

// פלטה חמה וטבעית (כמו במודל המקורי)
const C = {
  oak: 0xd1b48e, oak2: 0xc0a780, ivory: 0xe8e2d8, sand: 0xd7cbb8, stone: 0xe5ddcd, fabric: 0xd8cdbc,
  olive: 0xa5aa91, rose: 0xc5aba1, metal: 0x706c61, brass: 0xb3a282, dark: 0x2f3330, cream: 0xdcd2be,
  steel: 0xb9bdbb, white: 0xf3efe8, linen: 0xf4f1eb, black: 0x1c1f1e,
};

// מידות ברירת מחדל [w, d, h] — כשמגיע 0/undefined
const DEF = {
  bed: [1.6, 2.1, 1.05], sofa: [2.2, 0.95, 0.82], armchair: [0.85, 0.85, 0.8], chair: [0.46, 0.5, 0.85],
  table: [1.8, 0.9, 0.75], desk: [1.4, 0.7, 0.75], officechair: [0.62, 0.62, 1.1], wardrobe: [1.8, 0.6, 2.3],
  bookcase: [0.9, 0.32, 2.0], cabinet: [0.6, 0.6, 0.9], oven: [0.6, 0.6, 2.2], hob: [0.6, 0.52, 0.9],
  fridge: [0.7, 0.68, 1.9], washer: [0.6, 0.6, 0.85], toilet: [0.38, 0.62, 0.8], vanity: [0.9, 0.5, 0.85],
  shower: [0.9, 0.9, 2.05], bathtub: [1.7, 0.75, 0.56], plant: [0.5, 0.5, 1.4], art: [0.8, 0.03, 0.6],
  rug: [2.4, 1.7, 0.012], ceilingLamp: [0.45, 0.45, 2.75], kitchenRun: [3.0, 0.6, 0.9], banquette: [1.6, 0.55, 0.9],
};

// פאות שאפשר לחסוך
const S_B = { bottom: true };                       // יושב על הרצפה
const S_BN = { bottom: true, nz: true };            // על הרצפה וצמוד לקיר
const S_N = { nz: true };                           // צמוד מאחור
const S_TB = { top: true, bottom: true };           // רגל: למעלה מוסתר, למטה רצפה
const S_NLR = { nz: true, px: true, nx: true };     // מדף בין דפנות

// הבהרה/הכהיה של צבע hex
function shade(c, f) {
  const ch = (s) => Math.max(0, Math.min(255, Math.round(((c >> s) & 255) * f)));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
// מחולל אקראי דטרמיניסטי (ספרים, צמחים, תמונות)
function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// קופסה לפי תחתית (y0) במקום מרכז
function fbox(B, w, h, d, x, y0, z, c, k, skip = null, ry = 0) { B.box(w, h, d, x, y0 + h / 2, z, c, k, ry, skip); }

// מרובע שמכוון את עצמו לפי הנורמל המבוקש
function q4(B, p0, p1, p2, p3, n, c, k) {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
  const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
  const gx = ay * bz - az * by, gy = az * bx - ax * bz, gz = ax * by - ay * bx;
  if (gx * n[0] + gy * n[1] + gz * n[2] >= 0) B.quad(p0, p1, p2, p3, n, c, k);
  else B.quad(p3, p2, p1, p0, n, c, k);
}
// מרובע אנכי שפונה ל-+Z (משטח צל מאחורי חזיתות, גב מדפים, קנבס)
function zquad(B, x0, x1, y0, y1, z, c, k = K.plain) { B.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], c, k); }
// מרובע אופקי (up=true פונה למעלה)
function yquad(B, x0, x1, z0, z1, y, c, k, up = true) {
  q4(B, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, up ? 1 : -1, 0], c, k);
}

// מצולעים
function circle(r, n, cx = 0, cz = 0, rz = r) {
  const p = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; p.push([cx + Math.cos(a) * r, cz + Math.sin(a) * rz]); }
  return p;
}
function roundRect(x0, x1, z0, z1, r, seg = 3) {
  const p = [];
  const cs = [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 0.5], [x0 + r, z0 + r, 1], [x1 - r, z0 + r, 1.5]];
  for (const [cx, cz, a0] of cs) for (let i = 0; i <= seg; i++) {
    const a = (a0 + (i / seg) * 0.5) * Math.PI; p.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return p;
}

// אגן (כיור/אמבטיה/עציץ): קירות פנימיים בין מצולע עליון לתחתון (אותו מספר נקודות) + רצפה
function basin(B, top, bot, yT, yB, c, k, cBot = c, floor = true) {
  let cx = 0, cz = 0;
  for (const p of top) { cx += p[0]; cz += p[1]; }
  cx /= top.length; cz /= top.length;
  for (let i = 0; i < top.length; i++) {
    const j = (i + 1) % top.length;
    const a = top[i], b = top[j], a2 = bot[i], b2 = bot[j];
    let nx = cx - (a[0] + b[0]) / 2, nz = cz - (a[1] + b[1]) / 2;
    const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
    q4(B, [a2[0], yB, a2[1]], [b2[0], yB, b2[1]], [b[0], yT, b[1]], [a[0], yT, a[1]], [nx, 0, nz], c, k);
  }
  if (floor) B.flat(bot, yB, cBot, k, true);
}

// גליל שצירו לאורך Z (חלון מכונת כביסה, כפתורים, ראש מקלחת על קיר)
function zcyl(B, r, len, x, y, z, c, k, seg = 12, caps = true, r2 = r) {
  B.push(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, z));
  B.cyl(r, len, 0, 0, 0, c, k, seg, caps, r2);
  B.pop();
}
// מערכת מוטה סביב X (כריות גב, משענות): מקור בנקודה, הטיה a (שלילי = אחורה ל--Z)
function tiltX(B, x, y, z, a) { B.push(new THREE.Matrix4().makeRotationX(a).setPosition(x, y, z)); }

// גוף ארון: קופסה בלי פאה קדמית + משטח צל כהה במקומה (הרווחים בין החזיתות נראים כקווים כהים)
function carcass(B, x0, x1, y0, y1, z0, z1, c, k, skip = {}) {
  fbox(B, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, y0, (z0 + z1) / 2, c, k, { pz: true, ...skip });
  zquad(B, x0, x1, y0, y1, z1, shade(c, 0.42));
}
// חזית (דלת/מגירה) עם רווח 3 מ"מ וידית. handle: 'top' | 'bottom' | 'left' | 'right' | null
function front(B, x0, x1, y0, y1, zb, c, k, handle, hc, ft = 0.019) {
  const g = 0.0025;
  fbox(B, x1 - x0 - 2 * g, y1 - y0 - 2 * g, ft, (x0 + x1) / 2, y0 + g, zb + ft / 2, c, k, S_N);
  if (!handle) return;
  const zf = zb + ft + 0.009, W = x1 - x0, H = y1 - y0;
  if (handle === 'top' || handle === 'bottom') {
    const L = Math.min(0.32, W * 0.5);
    const y = handle === 'top' ? y1 - 0.055 : y0 + 0.055;
    B.box(L, 0.012, 0.018, (x0 + x1) / 2, y, zf, hc, K.metal, 0, S_N);
  } else {
    const L = Math.min(0.5, H * 0.45);
    const x = handle === 'left' ? x0 + 0.05 : x1 - 0.05;
    const yc = clamp(1.05, y0 + L / 2 + 0.05, y1 - L / 2 - 0.05);
    B.box(0.012, L, 0.018, x, yc, zf, hc, K.metal, 0, S_N);
  }
}

// ───────────────────────────── שינה ─────────────────────────────

// מיטה: מסגרת עץ על רגליים, מזרן, שמיכת פוך לבנה, שמיכה מקופלת בצבע בד, כריות, ראש מיטה מרופד בתעלות
function bed(B, w, d, h, o) {
  h = Math.max(h, 0.8);
  const fab = o.color ?? C.fabric, wood = o.wood ?? C.oak, head = o.head ?? shade(fab, 0.93);
  const hbT = 0.09, z0 = -d / 2 + hbT, z1 = d / 2, fl = z1 - z0, fz = (z0 + z1) / 2;
  const legH = 0.1, fTop = legH + 0.22, mTop = fTop + 0.2;
  for (const sx of [-1, 1]) for (const sz of [z0 + 0.09, z1 - 0.09]) fbox(B, 0.06, legH, 0.06, sx * (w / 2 - 0.09), 0, sz, shade(wood, 0.8), K.wood, S_TB);
  fbox(B, w, fTop - legH, fl, 0, legH, fz, wood, K.wood, S_BN);                                   // מסגרת
  fbox(B, w - 0.07, 0.22, fl - 0.05, 0, fTop - 0.02, fz - 0.015, C.linen, K.fabric, S_BN);       // מזרן
  const zD0 = z0 + 0.62;
  fbox(B, w + 0.02, mTop + 0.035 - (fTop - 0.07), z1 + 0.03 - zD0, 0, fTop - 0.07, (zD0 + z1 + 0.03) / 2, C.white, K.fabric, S_B); // פוך
  fbox(B, w + 0.03, 0.05, 0.2, 0, mTop + 0.02, zD0 + 0.1, 0xf8f5f0, K.fabric, S_B);              // קיפול הפוך
  fbox(B, w + 0.05, 0.15, 0.46, 0, mTop - 0.075, z1 + 0.045 - 0.23, fab, K.fabric, S_B);      // שמיכה מקופלת (נשפכת מעט על הצדדים)
  fbox(B, w + 0.052, 0.025, 0.06, 0, mTop + 0.05, z1 - 0.12, shade(fab, 0.9), K.fabric, S_B);   // קו הקיפול
  // כריות
  const n = w >= 1.2 ? 2 : 1, pw = Math.min(0.64, (w - 0.16) / n - 0.04), pz = z0 + 0.27;
  for (let i = 0; i < n; i++) {
    const px = n === 1 ? 0 : (i - 0.5) * (pw + 0.05);
    fbox(B, pw, 0.1, 0.38, px, mTop - 0.005, pz, 0xf7f4ef, K.fabric, S_B);
    fbox(B, pw - 0.08, 0.04, 0.3, px, mTop + 0.09, pz, 0xf7f4ef, K.fabric, S_B);
  }
  // כרית נוי מוטה (ורוד עתיק / זית)
  tiltX(B, 0, mTop + 0.02, pz + 0.24, -0.35);
  fbox(B, Math.min(0.5, w * 0.35), 0.36, 0.11, 0, 0, 0, o.accent ?? C.rose, K.fabric, S_B);
  B.pop();
  // ראש מיטה: גב עץ + תעלות מרופדות
  fbox(B, w, h - 0.08, 0.04, 0, 0.08, -d / 2 + 0.02, wood, K.wood, S_BN);
  const np = Math.max(3, Math.round((w - 0.08) / 0.27)), cw = (w - 0.08) / np;
  for (let i = 0; i < np; i++) {
    const cx = -w / 2 + 0.04 + (i + 0.5) * cw;
    fbox(B, cw - 0.012, h - 0.04 - 0.28, 0.05, cx, 0.28, -d / 2 + 0.065, head, K.fabric, S_BN);
  }
}

// ארון בגדים: גוף, 2–3 דלתות גבוהות + שורת דלתות עליונה, קווי רווח כהים, ידיות פליז ארוכות, בסיס כהה
function wardrobe(B, w, d, h, o) {
  const c = o.color ?? C.ivory, hc = o.handle ?? C.brass, pl = 0.07, ft = 0.02;
  const zb = d / 2 - ft;
  fbox(B, w - 0.03, pl, 0.02, 0, 0, zb - 0.04, C.dark, K.plain, { bottom: true, top: true });
  carcass(B, -w / 2, w / 2, pl, h, -d / 2, zb, c, K.lacquer, { nz: true, bottom: true });
  const n = w > 1.45 ? 3 : 2, dw = w / n, ySplit = h - 0.45;
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + i * dw, x1 = x0 + dw, cx = (x0 + x1) / 2;
    const side = cx < -0.01 ? 'right' : 'left';
    front(B, x0, x1, pl, ySplit, zb, c, K.lacquer, side, hc, ft);
    front(B, x0, x1, ySplit, h, zb, c, K.lacquer, null, hc, ft);
  }
}

// ───────────────────────────── סלון ─────────────────────────────

// ספה / כורסה: רגלי עץ, בסיס, ידיות, משענת, n כריות מושב + n כריות גב מוטות, כריות נוי
function sofa(B, w, d, h, o, n) {
  const fab = o.color ?? C.fabric, legH = 0.08, baseTop = 0.34, seatTop = 0.47;
  const armW = n === 1 ? Math.min(0.15, w * 0.17) : Math.min(0.18, w * 0.09), armH = n === 1 ? 0.6 : 0.62;
  const backT = 0.18, inner = w - 2 * armW, zIn = -d / 2 + backT;
  const leg = shade(o.wood ?? C.oak2, 0.72);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.cyl(0.022, legH, sx * (w / 2 - 0.07), legH / 2, sz * (d / 2 - 0.07), leg, K.wood, 8, false, 0.016);
  // משענת לכל הרוחב (מאחור), ידיות לפניה, בסיס ביניהן
  fbox(B, w, h - 0.06 - legH, backT, 0, legH, -d / 2 + backT / 2, fab, K.fabric, S_B);
  for (const s of [-1, 1]) {
    fbox(B, armW, armH - legH, d - backT, s * (w / 2 - armW / 2), legH, zIn + (d - backT) / 2, fab, K.fabric, { bottom: true, nz: true });
    fbox(B, armW + 0.008, 0.035, d - backT + 0.008, s * (w / 2 - armW / 2), armH - 0.01, zIn + (d - backT) / 2, shade(fab, 1.03), K.fabric, { bottom: true, nz: true });
  }
  fbox(B, inner, baseTop - legH, d - backT, 0, legH, zIn + (d - backT) / 2, shade(fab, 0.95), K.fabric, { bottom: true, nz: true, px: true, nx: true });
  // כריות
  const cw = inner / n, sd = d - backT + 0.015, bh = h - 0.03 - seatTop, t = -0.2;
  for (let i = 0; i < n; i++) {
    const cx = -inner / 2 + (i + 0.5) * cw;
    fbox(B, cw - 0.012, seatTop - 0.02 - baseTop, sd, cx, baseTop, zIn + sd / 2, fab, K.fabric, { bottom: true, nz: true });
    fbox(B, cw - 0.06, 0.02, sd - 0.06, cx, seatTop - 0.02, zIn + sd / 2, fab, K.fabric, S_B);
    tiltX(B, cx, seatTop - 0.02, zIn + Math.sin(-t) * bh, t);
    fbox(B, cw - 0.012, bh, 0.17, 0, 0, 0.085, shade(fab, 1.02), K.fabric, S_BN);
    B.pop();
  }
  // כריות נוי בפינות
  if (o.cushions !== false) {
    const acc = [o.accent ?? C.olive, o.accent2 ?? C.rose];
    for (let s = 0; s < (n === 1 ? 1 : 2); s++) {
      const sx = n === 1 ? 0 : (s ? 1 : -1) * (inner / 2 - 0.27);
      tiltX(B, sx, seatTop, zIn + 0.27, -0.3);
      fbox(B, 0.42, 0.4, 0.12, 0, 0, 0, acc[s], K.fabric, S_B, s ? -0.12 : 0.12);
      B.pop();
    }
  }
}

// כיסא עץ: 4 רגליים, סרגלים מתחת למושב, מושב, משענת (2 שלבים); opt.color — ריפוד מושב
function chair(B, w, d, h, o) {
  const wood = o.wood ?? C.oak, lt = 0.034, sy = Math.min(0.46, h * 0.55), lx = w / 2 - lt / 2 - 0.012;
  for (const s of [-1, 1]) {
    fbox(B, lt, sy - 0.035, lt, s * lx, 0, d / 2 - lt / 2 - 0.012, wood, K.wood, S_TB);
    fbox(B, lt, h, lt, s * lx, 0, -d / 2 + lt / 2 + 0.01, wood, K.wood, S_B);
    fbox(B, 0.02, 0.06, d - 0.1, s * (lx - 0.004), sy - 0.095, 0.01, wood, K.wood, S_TB);
  }
  fbox(B, w - 0.08, 0.06, 0.02, 0, sy - 0.095, d / 2 - 0.035, wood, K.wood, S_TB);
  fbox(B, w, 0.035, d, 0, sy - 0.035, 0, wood, K.wood, S_B);
  fbox(B, w - 2 * lt - 0.024, 0.1, 0.022, 0, h - 0.13, -d / 2 + lt / 2 + 0.01, wood, K.wood);
  fbox(B, w - 2 * lt - 0.024, 0.05, 0.02, 0, h - 0.3, -d / 2 + lt / 2 + 0.01, wood, K.wood);
  if (o.color != null) fbox(B, w - 0.04, 0.03, d - 0.08, 0, sy, 0.015, o.color, K.fabric, S_B);
}

// שולחן: פלטה + 4 רגליים + סרגלים; h<0.6 → שולחן קפה עם מדף תחתון; opt.round — פלטה עגולה על רגל מרכזית
function table(B, w, d, h, o) {
  const wood = o.wood ?? C.oak, coffee = h < 0.6, t = coffee ? 0.035 : 0.04, top = o.top ?? wood;
  const topK = o.top != null ? K.marble : K.wood;
  if (o.round) {
    B.cyl(w / 2, t, 0, h - t / 2, 0, top, topK, 12, true);
    B.cyl(0.05, h - t, 0, (h - t) / 2, 0, shade(wood, 0.9), K.wood, 8, false);
    B.cyl(Math.min(0.26, w * 0.28), 0.04, 0, 0.02, 0, shade(wood, 0.9), K.wood, 10, true, Math.min(0.2, w * 0.22));
    return;
  }
  fbox(B, w, t, d, 0, h - t, 0, top, topK, S_B);
  const lt = coffee ? 0.045 : 0.055, ix = w / 2 - (coffee ? 0.05 : 0.07), iz = d / 2 - (coffee ? 0.05 : 0.07);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) fbox(B, lt, h - t, lt, sx * ix, 0, sz * iz, wood, K.wood, S_TB);
  if (coffee) {
    fbox(B, 2 * ix - lt, 0.02, 2 * iz - lt, 0, 0.11, 0, shade(wood, 0.95), K.wood, { px: true, nx: true, pz: true, nz: true, bottom: true });
    yquad(B, -ix + lt / 2, ix - lt / 2, -iz + lt / 2, iz - lt / 2, 0.11, shade(wood, 0.95), K.wood, false);
  } else {
    const ah = 0.08, y = h - t - ah;
    fbox(B, 2 * ix - lt, ah, 0.022, 0, y, iz, wood, K.wood, S_TB);
    fbox(B, 2 * ix - lt, ah, 0.022, 0, y, -iz, wood, K.wood, S_TB);
    fbox(B, 0.022, ah, 2 * iz - lt, ix, y, 0, wood, K.wood, S_TB);
    fbox(B, 0.022, ah, 2 * iz - lt, -ix, y, 0, wood, K.wood, S_TB);
  }
}

// שולחן עבודה: פלטת אלון, יחידת מגירות משמאל, רגל-לוח מימין, לוח צניעות מאחור
function desk(B, w, d, h, o) {
  const wood = o.wood ?? C.oak, fc = o.color ?? C.sand, hc = o.handle ?? C.brass, t = 0.03;
  fbox(B, w, t, d, 0, h - t, 0, wood, K.wood, S_B);
  const pw = Math.min(0.42, w * 0.32), x0 = -w / 2 + 0.015, x1 = x0 + pw, zb = d / 2 - 0.04;
  carcass(B, x0, x1, 0, h - t, -d / 2 + 0.03, zb, fc, K.lacquer, { bottom: true, top: true });
  const yt = h - t, hs = [0, 0.4, 0.68, 1].map((f) => 0.02 + f * (yt - 0.02));
  for (let i = 0; i < 3; i++) front(B, x0, x1, hs[i], hs[i + 1], zb, fc, K.lacquer, 'top', hc, 0.018);
  fbox(B, 0.03, h - t, d - 0.06, w / 2 - 0.035, 0, 0, wood, K.wood, S_TB);
  fbox(B, w / 2 - 0.05 - x1, 0.32, 0.018, (x1 + w / 2 - 0.05) / 2, h - t - 0.32, -d / 2 + 0.06, wood, K.wood, { top: true, px: true, nx: true });
}

// כיסא משרדי: בסיס כוכב 5 זרועות, גלגלים, בוכנה, מושב ומשענת מרופדים, משענות ידיים
function officechair(B, w, d, h, o) {
  const fab = o.color ?? 0x55585a, frame = C.dark, sy = 0.47;
  B.cyl(0.04, 0.05, 0, 0.075, 0, frame, K.metal, 8, true);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    B.box(0.27, 0.03, 0.04, c * 0.155, 0.07, -s * 0.155, frame, K.metal, a, S_B);
    fbox(B, 0.045, 0.045, 0.03, c * 0.285, 0, -s * 0.285, 0x232625, K.plain, S_B, a);
  }
  B.cyl(0.024, sy - 0.17, 0, 0.1 + (sy - 0.17) / 2, 0, C.steel, K.metal, 8, false);
  fbox(B, 0.2, 0.04, 0.22, 0, sy - 0.07, 0, frame, K.metal, S_B);
  const sw = Math.min(0.5, w - 0.08), sd = Math.min(0.48, d - 0.08);
  fbox(B, sw, 0.06, sd, 0, sy - 0.03, 0.02, fab, K.fabric);
  fbox(B, sw - 0.05, 0.02, sd - 0.05, 0, sy + 0.03, 0.02, fab, K.fabric, S_B);
  // משענת: מוט מאחור + כרית מוטה
  fbox(B, 0.05, 0.22, 0.03, 0, sy - 0.03, -sd / 2 - 0.01, frame, K.metal, S_TB);
  tiltX(B, 0, sy + 0.12, -sd / 2 + 0.01, -0.12);
  fbox(B, sw - 0.04, h - sy - 0.14, 0.06, 0, 0, 0, fab, K.fabric);
  B.pop();
  for (const s of [-1, 1]) {
    fbox(B, 0.025, 0.2, 0.04, s * (sw / 2 + 0.01), sy - 0.02, -0.04, frame, K.metal, S_TB);
    fbox(B, 0.06, 0.025, 0.24, s * (sw / 2 + 0.01), sy + 0.18, -0.02, 0x3a3d3b, K.plain);
  }
}

// מדפי ספרים: דפנות, מדפים, גב כהה, ושורות ספרים בגוונים רגועים (קבוצות, ערימות שוכבות, אגרטל)
function bookcase(B, w, d, h, o) {
  const wood = o.wood ?? C.oak, t = 0.022, pl = 0.07, t0 = B.tris;
  for (const s of [-1, 1]) fbox(B, t, h, d, s * (w / 2 - t / 2), 0, 0, wood, K.wood, S_BN);
  fbox(B, w - 2 * t, t, d, 0, h - t, 0, wood, K.wood, S_NLR);
  fbox(B, w - 2 * t, pl, 0.018, 0, 0, d / 2 - 0.025, shade(wood, 0.85), K.wood, { bottom: true, px: true, nx: true, top: true });
  fbox(B, w - 2 * t, t, d, 0, pl, 0, wood, K.wood, { ...S_NLR, bottom: true });
  zquad(B, -w / 2 + t, w / 2 - t, pl + t, h - t, -d / 2 + 0.004, shade(wood, 0.72), K.wood);
  const nS = Math.max(2, Math.round((h - 0.1) / 0.37)), sp = (h - t - pl - t) / nS;
  for (let i = 1; i < nS; i++) fbox(B, w - 2 * t, t, d - 0.01, 0, pl + t + i * sp - t, 0.005, wood, K.wood, S_NLR);
  // ספרים
  const R = rng(o.seed ?? Math.round(w * 97 + h * 31 + d * 7));
  const pal = [0xa5aa91, 0xc5aba1, 0xd7cbb8, 0x8c907f, 0xb7a68a, 0x6f7a72, 0xe8e2d8, 0x9e8a78, 0x7d8a8f, 0xc9b79a, 0x5f6660];
  const budget = 395 - (B.tris - t0), per = budget / nS;
  const xL = -w / 2 + t + 0.012, xR = w / 2 - t - 0.012, zf = d / 2 - 0.02;
  for (let s = 0; s < nS; s++) {
    const yb = pl + t + s * sp, ch = sp - t, s0 = B.tris;
    let x = xL + R() * 0.05;
    while (x < xR - 0.05 && B.tris - s0 < per - 10) {
      const r = R();
      if (r < 0.14 && xR - x > 0.26) {            // ערימה שוכבת
        const k = 2 + Math.floor(R() * 3), bw = 0.18 + R() * 0.06; let y = yb;
        for (let j = 0; j < k; j++) {
          const bt = 0.025 + R() * 0.02, ww = bw - R() * 0.03;
          fbox(B, ww, bt, d * 0.7, x + bw / 2 + (R() - 0.5) * 0.01, y, zf - d * 0.35, pal[Math.floor(R() * pal.length)], K.plain, S_BN);
          y += bt;
        }
        x += bw + 0.03 + R() * 0.04;
      } else if (r < 0.24) {                        // רווח, לפעמים אגרטל קטן
        const gw = 0.08 + R() * 0.12;
        if (R() < 0.5 && gw > 0.12) B.cyl(0.035, Math.min(ch * 0.55, 0.16), x + gw / 2, yb + Math.min(ch * 0.55, 0.16) / 2, 0, R() < 0.5 ? C.white : C.olive, K.lacquer, 8, true, 0.025);
        x += gw;
      } else {                                      // קבוצת ספרים עומדים, מיושרים לחזית
        const k = 4 + Math.floor(R() * 6), bd = d * (0.62 + R() * 0.2);
        const hs = [], ts = [];
        for (let j = 0; j < k; j++) { hs.push(ch * (0.62 + R() * 0.26)); ts.push(0.02 + R() * 0.025); }
        for (let j = 0; j < k && x + ts[j] < xR && B.tris - s0 < per - 8; j++) {
          const skip = { bottom: true, nz: true, nx: j > 0 && hs[j - 1] >= hs[j], px: j < k - 1 && hs[j + 1] >= hs[j] && x + ts[j] + ts[j + 1] < xR && B.tris - s0 + 8 < per - 8 };
          fbox(B, ts[j], hs[j], bd, x + ts[j] / 2, yb, zf - bd / 2, pal[Math.floor(R() * pal.length)], K.plain, skip);
          x += ts[j];
        }
        x += 0.02 + R() * 0.06;
      }
    }
  }
}

// ───────────────────────────── מטבח ─────────────────────────────

// קטע מטבח: גוף, בסיס כהה שקוע, דלתות כל ~0.6 מ' עם ידיות, משטח אבן; opt.sink / opt.hob — מיקום לאורך X;
// opt.upper — ארונות עליונים (1.45–2.2, עומק 0.35) עם פס תאורה מתחתם וקולט אדים מעל הכיריים
function kitchenRun(B, w, d, h, o) {
  const fc = o.front ?? o.color ?? C.sand, top = o.top ?? C.stone, hc = o.handle ?? C.brass;
  const kick = 0.1, ct = 0.03, ft = 0.019, z0 = -d / 2, zb = d / 2 - 0.02 - ft, yT = h - ct;
  fbox(B, w, kick, 0.02, 0, 0, zb - 0.06, C.dark, K.plain, S_TB);
  carcass(B, -w / 2, w / 2, kick, yT, z0, zb, fc, K.lacquer, { nz: true, top: true, bottom: true });
  const n = Math.max(1, Math.round(w / 0.6)), dw = w / n;
  const hasHob = o.hob != null && h > 0.5, hx = hasHob ? clamp(o.hob, -w / 2 + 0.3, w / 2 - 0.3) : 0;
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + i * dw, x1 = x0 + dw;
    if (hasHob && Math.abs(hx - (x0 + x1) / 2) < dw / 2) {   // מתחת לכיריים — 3 מגירות
      const ys = [kick, kick + 0.42 * (yT - kick), kick + 0.76 * (yT - kick), yT];
      for (let j = 0; j < 3; j++) front(B, x0, x1, ys[j], ys[j + 1], zb, fc, K.lacquer, 'top', hc, ft);
    } else front(B, x0, x1, kick, yT, zb, fc, K.lacquer, 'top', hc, ft);
  }
  // משטח (עם חור לכיור)
  const zF = d / 2;
  if (o.sink != null) {
    const sw = Math.min(0.55, w - 0.14), sx = clamp(o.sink, -w / 2 + sw / 2 + 0.05, w / 2 - sw / 2 - 0.05);
    const hz0 = z0 + 0.13, hz1 = Math.min(hz0 + 0.4, zF - 0.06), ax = sx - sw / 2, bx = sx + sw / 2;
    if (ax > -w / 2 + 0.001) fbox(B, ax + w / 2, ct, d, (ax - w / 2) / 2, yT, 0, top, K.marble, S_BN);
    if (bx < w / 2 - 0.001) fbox(B, w / 2 - bx, ct, d, (bx + w / 2) / 2, yT, 0, top, K.marble, S_BN);
    fbox(B, sw, ct, hz0 - z0, sx, yT, (z0 + hz0) / 2, top, K.marble, { bottom: true, nz: true, px: true, nx: true });
    fbox(B, sw, ct, zF - hz1, sx, yT, (hz1 + zF) / 2, top, K.marble, { bottom: true, px: true, nx: true });
    const rt = [[ax, hz0], [bx, hz0], [bx, hz1], [ax, hz1]], rb = [[ax + 0.012, hz0 + 0.012], [bx - 0.012, hz0 + 0.012], [bx - 0.012, hz1 - 0.012], [ax + 0.012, hz1 - 0.012]];
    basin(B, rt, rb, yT, yT - 0.19, C.steel, K.metal, shade(C.steel, 0.9));
    B.flat(circle(0.035, 8, sx, (hz0 + hz1) / 2 + 0.06), yT - 0.189, 0x5a5d5b, K.metal, true);
    // ברז (צוואר אווז)
    const fz = hz0 - 0.065, tap = o.tap ?? hc, ty = h + 0.32;
    B.cyl(0.026, 0.04, sx, h + 0.02, fz, tap, K.metal, 8, true);
    B.rod([sx, h, fz], [sx, ty, fz], 0.013, tap);
    B.rod([sx, ty, fz], [sx, ty, fz + 0.2], 0.013, tap);
    B.rod([sx, ty + 0.013, fz + 0.2], [sx, ty - 0.06, fz + 0.2], 0.012, tap);
    B.rod([sx + 0.025, h + 0.06, fz], [sx + 0.09, h + 0.1, fz], 0.006, tap);
  } else fbox(B, w, ct, d, 0, yT, 0, top, K.marble, S_BN);
  if (hasHob) hob(B, 0.58, 0.5, h, {}, hx, -0.01);
  // ארונות עליונים
  if (o.upper) {
    const uy0 = o.upperY0 ?? 1.45, uy1 = o.upperY1 ?? 2.2, ud = 0.35, uzb = z0 + ud - ft;
    carcass(B, -w / 2, w / 2, uy0, uy1, z0, uzb, fc, K.lacquer, { nz: true, top: true });
    yquad(B, -w / 2 + 0.03, w / 2 - 0.03, uzb - 0.06, uzb - 0.035, uy0 - 0.001, 0xfff6e8, K.lamp, false);
    for (let i = 0; i < n; i++) {
      const x0 = -w / 2 + i * dw, x1 = x0 + dw;
      if (hasHob && Math.abs(hx - (x0 + x1) / 2) < dw / 2) {
        front(B, x0, x1, uy0 + 0.1, uy1, uzb, fc, K.lacquer, 'bottom', hc, ft);
        fbox(B, dw - 0.005, 0.1, ud + 0.03, (x0 + x1) / 2, uy0 - 0.005, z0 + (ud + 0.03) / 2, C.steel, K.metal, { nz: true, top: true });
      } else front(B, x0, x1, uy0, uy1, uzb, fc, K.lacquer, 'bottom', hc, ft);
    }
  }
}

// כיריים אינדוקציה: פלטה כהה דקה על המשטח (h = גובה המשטח), עם 4 אזורי בישול ופס שליטה
function hob(B, w, d, h, o, x = 0, z = 0) {
  const th = 0.006, y = h + th;
  fbox(B, w, th, d, x, h, z, 0x1b1e1d, K.lacquer, S_B);
  const zs = [[-0.14, -0.1, 0.09], [0.14, -0.1, 0.075], [-0.14, 0.1, 0.075], [0.14, 0.1, 0.09]];
  for (const [ox, oz, r] of zs) B.flat(circle(r * Math.min(1, w / 0.58), 10, x + ox * w / 0.58, z + oz * d / 0.5), y + 0.0005, 0x3c403e, K.lacquer, true);
  yquad(B, x - w * 0.3, x + w * 0.3, z + d / 2 - 0.045, z + d / 2 - 0.03, y + 0.0005, 0x4a4e4c, K.lacquer);
}

// מגדל אפייה: גוף בצבע החזיתות, מגירה למטה, 2 תנורים (חזית כהה, חלון זכוכית כהה, פס שליטה, ידית), דלת למעלה
function oven(B, w, d, h, o) {
  const fc = o.front ?? o.color ?? C.sand, hc = o.handle ?? C.brass, kick = 0.1, ft = 0.019, zb = d / 2 - 0.02 - ft;
  fbox(B, w, kick, 0.02, 0, 0, zb - 0.06, C.dark, K.plain, S_TB);
  carcass(B, -w / 2, w / 2, kick, h, -d / 2, zb, fc, K.lacquer, { nz: true, bottom: true });
  const f = h / 2.2, y1 = kick + 0.5 * f, y2 = y1 + 0.6 * f, y3 = y2 + 0.46 * f;
  front(B, -w / 2, w / 2, kick, y1, zb, fc, K.lacquer, 'top', hc, ft);
  front(B, -w / 2, w / 2, y3, h, zb, fc, K.lacquer, 'bottom', hc, ft);
  for (const [a, b] of [[y1, y2], [y2, y3]]) {
    const x0 = -w / 2 + 0.012, x1 = w / 2 - 0.012, H = b - a - 0.006, zf = zb + 0.024;
    fbox(B, x1 - x0, H, 0.024, 0, a + 0.003, zb + 0.012, 0x2a2d2c, K.lacquer, S_N);
    fbox(B, x1 - x0 - 0.004, 0.065, 0.003, 0, b - 0.003 - 0.07, zf + 0.0015, C.steel, K.metal, S_N);
    fbox(B, 0.06, 0.018, 0.002, 0, b - 0.003 - 0.046, zf + 0.0035, 0x0e1110, K.lacquer, S_N);
    fbox(B, x1 - x0 - 0.12, H - 0.2, 0.003, 0, a + 0.05, zf + 0.0015, 0x111413, K.lacquer, S_N);
    B.rod([x0 + 0.06, b - 0.1, zf + 0.03], [x1 - 0.06, b - 0.1, zf + 0.03], 0.009, C.steel);
    for (const sx of [x0 + 0.08, x1 - 0.08]) fbox(B, 0.012, 0.012, 0.03, sx, b - 0.106, zf + 0.015, C.steel, K.metal, S_N);
  }
}

// מקרר נירוסטה: 2 דלתות (מקרר למעלה, מקפיא-מגירה למטה), ידיות על רגליות, סבכה כהה למטה
function fridge(B, w, d, h, o) {
  // משטחים גדולים בלכה (ברק בלי להחשיך), ידיות במתכת
  const st = o.color ?? 0xc6cac8, hd = 0x8f9391, ft = 0.05, zb = d / 2 - ft;
  carcass(B, -w / 2, w / 2, 0, h, -d / 2, zb, shade(st, 0.97), K.lacquer, { nz: true, bottom: true });
  const ys = 0.72 * (h / 1.9);
  fbox(B, w - 0.01, 0.06, ft, 0, 0.005, zb + ft / 2, 0x2a2d2c, K.plain, S_BN);
  front(B, -w / 2, w / 2, 0.07, ys, zb, st, K.lacquer, null, 0, ft);
  front(B, -w / 2, w / 2, ys, h, zb, st, K.lacquer, null, 0, ft);
  const zf = zb + ft, hx = -w / 2 + 0.06, L = Math.min(0.75, (h - ys) * 0.6), yc = ys + 0.1 + L / 2;
  B.rod([hx, yc - L / 2, zf + 0.04], [hx, yc + L / 2, zf + 0.04], 0.011, hd);
  for (const y of [yc - L / 2 + 0.03, yc + L / 2 - 0.03]) fbox(B, 0.016, 0.016, 0.04, hx, y - 0.008, zf + 0.02, hd, K.metal, S_N);
  const L2 = Math.min(0.45, w * 0.65), yb = ys - 0.07;
  B.rod([-L2 / 2, yb, zf + 0.04], [L2 / 2, yb, zf + 0.04], 0.011, hd);
  for (const x of [-L2 / 2 + 0.03, L2 / 2 - 0.03]) fbox(B, 0.016, 0.016, 0.04, x, yb - 0.008, zf + 0.02, hd, K.metal, S_N);
}

// ───────────────────────────── שירות ואמבטיה ─────────────────────────────

// מכונת כביסה: גוף לבן, פאנל שליטה עם חוגה ותצוגה, דלת עגולה (טבעת + חלון כהה), מכסה שירות למטה
function washer(B, w, d, h, o) {
  const c = o.color ?? C.white, zf = d / 2;
  fbox(B, w, h, d - 0.01, 0, 0, -0.005, c, K.lacquer, S_BN);
  fbox(B, w - 0.02, 0.012, 0.003, 0, h - 0.13, zf - 0.008, shade(c, 0.8), K.plain, S_N);
  zcyl(B, 0.032, 0.03, w / 2 - 0.12, h - 0.065, zf, C.steel, K.metal, 10, true);
  fbox(B, 0.14, 0.04, 0.004, -w / 2 + 0.15, h - 0.085, zf - 0.008, 0x1e2221, K.lacquer, S_N);
  fbox(B, 0.08, 0.035, 0.004, -0.02, h - 0.083, zf - 0.008, shade(c, 0.9), K.plain, S_N);
  const r = Math.min(0.22, w * 0.36), cy = h - 0.13 - r - 0.08;
  zcyl(B, r, 0.04, 0, cy, zf + 0.01, 0xdfe1df, K.metal, 12, true);
  zcyl(B, r * 0.72, 0.012, 0, cy, zf + 0.034, 0x3d4447, K.lacquer, 12, true, r * 0.68);
  fbox(B, 0.025, 0.07, 0.02, r + 0.01, cy - 0.035, zf + 0.02, 0xc9cbc9, K.metal, S_N);
  zquad(B, -w / 2 + 0.03, -w / 2 + 0.2, 0.03, 0.1, zf - 0.009, shade(c, 0.88));
}

// אסלה: בסיס ואגן אובליים, מושב ומכסה סגור, מיכל הדחה עם כפתור
function toilet(B, w, d, h, o) {
  const c = o.color ?? C.white, k = K.lacquer, tw = Math.min(w, 0.4);
  const tz = -d / 2 + 0.085, bz = -d / 2 + 0.17 + 0.18;
  B.push(new THREE.Matrix4().makeTranslation(0, 0, bz).multiply(new THREE.Matrix4().makeScale(1, 1, 1.32)));
  B.cyl(0.11, 0.26, 0, 0.13, 0, c, k, 12, false, 0.15);
  B.cyl(0.15, 0.12, 0, 0.32, 0, c, k, 12, false, 0.18);
  B.cyl(0.183, 0.022, 0, 0.391, 0, shade(c, 1.01), k, 12, true);
  B.cyl(0.176, 0.02, 0, 0.412, 0, c, k, 12, true, 0.17);
  B.pop();
  fbox(B, 0.2, 0.4, 0.22, 0, 0, -d / 2 + 0.17, c, k, S_BN);
  fbox(B, tw, h - 0.42 - 0.025, 0.17, 0, 0.42, tz, c, k, S_BN);
  fbox(B, tw + 0.01, 0.025, 0.18, 0, h - 0.025, tz + 0.005, c, k, S_BN);
  B.cyl(0.025, 0.006, 0, h + 0.003, tz + 0.01, C.steel, K.metal, 10, true);
}

// ארון רחצה תלוי: גוף עם 2 מגירות, משטח אבן, כיור קערה, ברז גבוה, מראה עם מסגרת פליז מעל
function vanity(B, w, d, h, o) {
  const fc = o.color ?? C.oak, fk = o.color != null ? K.lacquer : K.wood, top = o.top ?? C.stone, hc = o.handle ?? C.brass;
  const ct = 0.03, yT = h - ct, yb = Math.max(0.25, h - 0.55), zb = d / 2 - 0.02 - 0.018;
  carcass(B, -w / 2, w / 2, yb, yT, -d / 2, zb, fc, fk, { nz: true, top: true });
  const ym = yb + (yT - yb) * 0.58;
  front(B, -w / 2, w / 2, yb, ym, zb, fc, fk, 'top', hc, 0.018);
  front(B, -w / 2, w / 2, ym, yT, zb, fc, fk, 'top', hc, 0.018);
  fbox(B, w, ct, d, 0, yT, 0, top, K.marble, S_N);
  yquad(B, -w / 2, w / 2, -d / 2, d / 2, yT, top, K.marble, false);
  // כיור קערה
  const r = Math.min(0.2, w * 0.24, d * 0.4), bzc = Math.min(0.04, d / 2 - r - 0.02), hh = 0.13, ri = r - 0.012;
  B.cyl(r * 0.78, hh, 0, h + hh / 2, bzc, C.white, K.lacquer, 12, false, r);
  B.flat(circle(r, 12, 0, bzc), h + hh, C.white, K.lacquer, true, [circle(ri, 12, 0, bzc)]);
  basin(B, circle(ri, 12, 0, bzc), circle(r * 0.55, 12, 0, bzc), h + hh, h + 0.03, C.white, K.lacquer, 0xe9e6e0);
  B.flat(circle(0.022, 8, 0, bzc), h + 0.031, C.metal, K.metal, true);
  // ברז
  const fz = bzc - r - 0.045, tap = o.tap ?? hc, ty = h + hh + 0.12;
  B.cyl(0.024, 0.03, 0, h + 0.015, fz, tap, K.metal, 8, true);
  B.rod([0, h, fz], [0, ty, fz], 0.012, tap);
  B.rod([0, ty, fz - 0.006], [0, ty, fz + r * 0.75], 0.012, tap);
  B.rod([0.02, h + 0.09, fz], [0.08, h + 0.1, fz], 0.006, tap);
  // מראה (זכוכית) במסגרת
  const mw = Math.min(w - 0.1, 0.8), my0 = h + 0.33, my1 = Math.min(my0 + 0.8, 2.15);
  fbox(B, mw + 0.03, my1 - my0 + 0.03, 0.018, 0, my0 - 0.015, -d / 2 + 0.009, o.frame ?? C.brass, K.metal, S_N);
  zquad(B, -mw / 2, mw / 2, my0, my1, -d / 2 + 0.0185, 0xc3cac9, K.metal);   // גב כסוף מאחורי הזכוכית
  fbox(B, mw, my1 - my0, 0.006, 0, my0, -d / 2 + 0.021, 0xc6d0d0, K.glass, S_N);
}

// מקלחת פינתית: מגש, 2 קירות זכוכית (חזית חלקית + צד) עם פרופילים כהים, ראש גשם וברז מערבל על הקיר האחורי
function shower(B, w, d, h, o) {
  const c = C.white, gl = 0xd3dcda, fr = o.frame ?? C.dark, tt = 0.045, gy = h - tt;
  fbox(B, w, tt, d, 0, 0, 0, c, K.lacquer, S_BN);
  yquad(B, -0.06, 0.06, -d / 2 + 0.1, -d / 2 + 0.13, tt + 0.0006, 0x8a8d8b, K.metal);
  const zfr = d / 2 - 0.02, xs = w / 2 - 0.02, fw = Math.min(w * 0.55, w - 0.5);
  fbox(B, fw, gy - 0.01, 0.008, xs - fw / 2, tt, zfr, gl, K.glass, S_B);                        // חזית
  fbox(B, 0.008, gy - 0.01, d - 0.02, xs, tt, -0.01, gl, K.glass, S_BN);                          // צד
  fbox(B, 0.022, gy, 0.022, xs, tt, zfr, fr, K.metal, S_B);                                       // עמוד פינה
  fbox(B, 0.018, gy, 0.018, xs - fw, tt, zfr, fr, K.metal, S_B);
  fbox(B, 0.018, gy, 0.018, xs, tt, -d / 2 + 0.009, fr, K.metal, { bottom: true, nz: true });
  fbox(B, fw, 0.018, 0.018, xs - fw / 2, h - 0.018, zfr, fr, K.metal, { px: true, nx: true });
  fbox(B, 0.018, 0.018, d - 0.02, xs, h - 0.018, -0.01, fr, K.metal, { pz: true, nz: true });
  fbox(B, fw, 0.016, 0.016, xs - fw / 2, tt + 0.002, zfr, fr, K.metal, { px: true, nx: true, bottom: true });
  // ראש גשם וברז
  const sx = -w / 2 + w * 0.45, hy = Math.min(h + 0.05, 2.15), mz = -d / 2;
  B.rod([sx, hy, mz], [sx, hy, mz + 0.32], 0.011, fr);
  B.cyl(0.11, 0.012, sx, hy - 0.016, mz + 0.32, fr, K.metal, 12, true);
  zcyl(B, 0.05, 0.012, sx, 1.1, mz + 0.006, fr, K.metal, 10, true);
  B.rod([sx, 1.1, mz + 0.012], [sx, 1.1, mz + 0.06], 0.01, fr);
  B.rod([sx, 1.1, mz + 0.06], [sx + 0.08, 1.1, mz + 0.06], 0.008, fr);
}

// אמבטיה בנויה: גוף לבן, שפה עם פתח מעוגל, אגן משופע פנימה, פתח ניקוז, ברז על השפה בצד -X
function bathtub(B, w, d, h, o) {
  const c = o.color ?? C.white, k = K.lacquer;
  fbox(B, w, h, d, 0, 0, 0, c, k, { top: true, bottom: true, nz: true });
  const ix0 = -w / 2 + 0.16, ix1 = w / 2 - 0.08, iz0 = -d / 2 + 0.08, iz1 = d / 2 - 0.08;
  const top = roundRect(ix0, ix1, iz0, iz1, 0.16, 3), bot = roundRect(ix0 + 0.1, ix1 - 0.04, iz0 + 0.06, iz1 - 0.06, 0.1, 3);
  B.flat([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], h, c, k, true, [top]);
  basin(B, top, bot, h, Math.max(0.12, h - 0.42), c, k, shade(c, 0.96));
  B.flat(circle(0.03, 8, ix0 + 0.18, 0), Math.max(0.12, h - 0.42) + 0.001, C.steel, K.metal, true);
  const tap = o.tap ?? C.metal, tx = -w / 2 + 0.08;
  B.cyl(0.025, 0.03, tx, h + 0.015, 0, tap, K.metal, 8, true);
  B.rod([tx, h, 0], [tx, h + 0.2, 0], 0.013, tap);
  B.rod([tx, h + 0.2, 0], [tx + 0.16, h + 0.2, 0], 0.013, tap);
  B.rod([tx, h + 0.04, 0.09], [tx, h + 0.1, 0.09], 0.008, tap);
  B.rod([tx, h + 0.04, -0.09], [tx, h + 0.1, -0.09], 0.008, tap);
}

// ───────────────────────────── קישוט ─────────────────────────────

// צמח בעציץ: עציץ קרמיקה, אדמה, וגושי עלווה (שני קונוסים לכל גוש) — עץ קטן אם h>1.0, שיח אחרת
function plant(B, w, d, h, o) {
  const R0 = Math.min(w, d) / 2, pr = clamp(R0 * 0.62, 0.1, 0.26), ph = clamp(h * 0.3, 0.18, 0.45);
  const pot = o.pot ?? C.cream, soil = 0x5a4a3b;
  B.cyl(pr * 0.78, ph, 0, ph / 2, 0, pot, K.lacquer, 12, false, pr);
  B.flat(circle(pr, 12), ph, pot, K.lacquer, true, [circle(pr - 0.012, 12)]);
  basin(B, circle(pr - 0.012, 12), circle(pr - 0.02, 12), ph, ph - 0.035, shade(pot, 0.8), K.lacquer, soil);
  const R = rng(o.seed ?? Math.round(h * 113 + w * 17));
  const greens = [0x6b7a52, 0x7d8a5f, 0x5e6b48, 0x8a9468, 0x72805a];
  const stem = 0x6a5e48;
  const blob = (x, y, z, r, hh, col) => {
    B.push(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((R() - 0.5) * 0.5, R() * 6.28, (R() - 0.5) * 0.5)).setPosition(x, y, z));
    B.cyl(r * 0.25, hh * 0.45, 0, -hh * 0.225, 0, col, K.leaf, 8, false, r);
    B.cyl(r, hh * 0.55, 0, hh * 0.275, 0, col, K.leaf, 8, false, r * 0.12);
    B.pop();
  };
  const top = h, fy = ph - 0.03;
  if (h > 1.0) {   // עץ קטן: גזע + כתר
    const cr = clamp(Math.max(R0, h * 0.2), 0.24, 0.45), cy = top - cr * 0.9;
    B.rod([0, fy, 0], [0.02, cy, 0.01], 0.018, stem, K.wood, 5);
    B.rod([0.015, cy - cr * 0.9, 0.01], [-cr * 0.45, cy - cr * 0.2, 0.05], 0.011, stem, K.wood, 5);
    const nb = 9;
    for (let i = 0; i < nb; i++) {
      const a = (i / nb) * 6.28 + R() * 0.5, rr = i === 0 ? 0 : cr * (0.4 + R() * 0.25);
      const y = cy + (i === 0 ? cr * 0.2 : (R() - 0.5) * cr * 0.9);
      blob(Math.cos(a) * rr, y, Math.sin(a) * rr, cr * (0.55 + R() * 0.2), cr * (0.9 + R() * 0.4), greens[i % greens.length]);
    }
  } else {         // שיח עלים רחבים
    const cr = clamp(R0 * 0.9, 0.15, 0.4), nb = 8;
    for (let i = 0; i < nb; i++) {
      const a = (i / nb) * 6.28 + R() * 0.6, rr = i < 2 ? cr * 0.15 : cr * (0.4 + R() * 0.3);
      const hh = (top - ph) * (0.55 + R() * 0.35);
      blob(Math.cos(a) * rr, ph + hh * 0.5, Math.sin(a) * rr, cr * (0.32 + R() * 0.15), hh, greens[i % greens.length]);
    }
  }
}

// תמונה מופשטת: מסגרת (4 פסים), קנבס שקוע ו-2–3 מלבני צבע חמים. מרכז בגובה opt.y (1.5), h = גובה התמונה
function art(B, w, d, h, o) {
  const cy = o.y ?? 1.5, y0 = cy - h / 2, y1 = cy + h / 2, f = clamp(Math.min(w, h) * 0.04, 0.018, 0.04);
  const fr = o.frame ?? C.oak2, fk = K.wood;
  fbox(B, w, f, d, 0, y1 - f, 0, fr, fk, S_N);
  fbox(B, w, f, d, 0, y0, 0, fr, fk, S_N);
  fbox(B, f, h - 2 * f, d, -w / 2 + f / 2, y0 + f, 0, fr, fk, { nz: true, top: true, bottom: true });
  fbox(B, f, h - 2 * f, d, w / 2 - f / 2, y0 + f, 0, fr, fk, { nz: true, top: true, bottom: true });
  const zc = d / 2 - 0.008, ix0 = -w / 2 + f, ix1 = w / 2 - f, iy0 = y0 + f, iy1 = y1 - f;
  zquad(B, ix0, ix1, iy0, iy1, zc, o.paper ?? 0xf0ebe1);
  const R = rng(o.seed ?? Math.round(w * 41 + h * 13));
  const warm = [0xc4805e, 0xd6b27a, 0xc5aba1, 0x9c6b52, 0xb59a7a, 0xa5aa91];
  const m = Math.min(ix1 - ix0, iy1 - iy0) * 0.13, W = ix1 - ix0 - 2 * m, H = iy1 - iy0 - 2 * m;
  const L = ix0 + m, Bt = iy0 + m, s = Math.floor(R() * warm.length);
  // מלבן גדול, פס צר גבוה, ריבוע קטן חופף
  const r1 = [L, L + W * (0.5 + R() * 0.15), Bt, Bt + H * (0.45 + R() * 0.2)];
  const xs = L + W * (0.62 + R() * 0.12), r2 = [xs, Math.min(xs + W * 0.16, L + W), Bt + H * 0.15, Bt + H];
  const r3 = [L + W * (0.25 + R() * 0.15), 0, Bt + H * (0.5 + R() * 0.15), 0];
  r3[1] = r3[0] + W * 0.28; r3[3] = Math.min(r3[2] + W * 0.28, Bt + H);
  zquad(B, r1[0], r1[1], r1[2], r1[3], zc + 0.0012, warm[s % warm.length]);
  zquad(B, r2[0], r2[1], r2[2], r2[3], zc + 0.0012, warm[(s + 1) % warm.length]);
  if ((o.shapes ?? 3) > 2) zquad(B, r3[0], r3[1], r3[2], r3[3], zc + 0.0024, warm[(s + 2) % warm.length]);
}

// שטיח: בסיס דק בצבע שוליים, שדה פנימי בהיר ושני פסים דקים
function rug(B, w, d, h, o) {
  const c = o.color ?? C.fabric, th = Math.min(h, 0.03);
  fbox(B, w, th, d, 0, 0, 0, shade(c, 0.86), K.fabric, S_B);
  const b = Math.min(0.12, Math.min(w, d) * 0.08);
  yquad(B, -w / 2 + b, w / 2 - b, -d / 2 + b, d / 2 - b, th + 0.0006, shade(c, 1.06), K.fabric);
  const s = b * 0.45;
  for (const [x0, x1, z0, z1] of [[-w / 2 + s, w / 2 - s, -d / 2 + s, -d / 2 + s + 0.012], [-w / 2 + s, w / 2 - s, d / 2 - s - 0.012, d / 2 - s]]) yquad(B, x0, x1, z0, z1, th + 0.0006, shade(c, 1.0), K.fabric);
}

// גוף תאורה תלוי: רוזטה בתקרה (h = גובה התקרה), כבל, אהיל קוני (kind lamp) ודיסק מפזר זוהר מתחת
function ceilingLamp(B, w, d, h, o) {
  const drop = o.drop ?? 0.75, R = clamp(Math.min(w, d) / 2, 0.12, 0.35), sh = R * 0.8;
  const yb = h - drop, shadeC = o.color ?? 0xece4d4, mc = o.metal ?? C.brass;
  B.cyl(0.06, 0.025, 0, h - 0.0125, 0, mc, K.metal, 10, true);
  B.rod([0, h - 0.025, 0], [0, yb + sh, 0], 0.004, C.dark, K.plain, 4);
  B.cyl(0.03, 0.04, 0, yb + sh + 0.02, 0, mc, K.metal, 8, true);
  B.cyl(R, sh, 0, yb + sh / 2, 0, shadeC, K.lamp, 12, false, R * 0.28);
  B.flat(circle(R * 0.28, 12), yb + sh, shadeC, K.lamp, true);
  B.flat(circle(R - 0.004, 12), yb + 0.004, 0xfff4e0, K.lamp, false);
  B.cyl(R + 0.003, 0.008, 0, yb + 0.004, 0, mc, K.metal, 12, false);
}

// ספסל מרופד לפינת אוכל (צמוד לקיר מאחור): בסיס בצבע חול, בסיס כהה שקוע, כרית מושב וכריות גב מוטות
function banquette(B, w, d, h, o) {
  const fab = o.color ?? C.olive, base = o.base ?? C.sand, sy = 0.38;
  fbox(B, w - 0.02, 0.06, d - 0.06, 0, 0, -0.03, C.dark, K.plain, S_BN);
  fbox(B, w, sy - 0.06, d, 0, 0.06, 0, base, K.lacquer, { nz: true });
  const z0 = -d / 2 + 0.1, sd = d - 0.1 + 0.01;
  fbox(B, w - 0.01, 0.075, sd, 0, sy, z0 + sd / 2, fab, K.fabric, { bottom: true, nz: true });
  fbox(B, w - 0.05, 0.015, sd - 0.05, 0, sy + 0.075, z0 + sd / 2, fab, K.fabric, S_B);
  const n = Math.max(1, Math.round(w / 0.65)), cw = w / n, bh = h - sy - 0.09 - 0.02, t = -0.12;
  for (let i = 0; i < n; i++) {
    tiltX(B, -w / 2 + (i + 0.5) * cw, sy + 0.09, -d / 2 + 0.01 + Math.sin(-t) * bh, t);
    fbox(B, cw - 0.012, bh, 0.09, 0, 0, 0.045, shade(fab, 1.03), K.fabric, S_BN);
    B.pop();
  }
}

// ───────────────────────────── ייצוא ─────────────────────────────

const BUILDERS = {
  bed, sofa: (B, w, d, h, o) => sofa(B, w, d, h, o, w < 1.4 ? 2 : 3), armchair: (B, w, d, h, o) => sofa(B, w, d, h, o, 1),
  chair, table, desk, officechair, wardrobe, bookcase,
  cabinet: (B, w, d, h, o) => kitchenRun(B, w, d, h, { ...o, upper: false, sink: o.sink ?? null, hob: o.hob ?? null }),
  oven, hob: (B, w, d, h, o) => hob(B, w, d, h, o), fridge, washer, toilet, vanity, shower, bathtub,
  plant, art, rug, ceilingLamp, kitchenRun, banquette,
};

export const FURNITURE_KINDS = Object.keys(BUILDERS);

// בונה רהיט אחד במערכת המקומית הנוכחית של B (להזזה/סיבוב: B.at(x, y, z, ry) … B.pop())
export function addFurniture(B, kind, w, d, h, opt = {}) {
  const def = DEF[kind] || [1, 1, 1];
  w = w > 0 ? w : def[0]; d = d > 0 ? d : def[1]; h = h > 0 ? h : def[2];
  const f = BUILDERS[kind];
  if (!f) { fbox(B, w, h, d, 0, 0, 0, C.oak, K.wood, S_B); return; }
  f(B, w, d, h, opt || {});
}
