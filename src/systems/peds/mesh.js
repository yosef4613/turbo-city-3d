// הולכי הרגל — הדמות: גאומטריה אחת לכל הדמויות (InstancedMesh), עם "שלד" ומורפים בשיידר, וציור הבגדים והפנים בשיידר הפיקסל.
//  · גאומטריה: גופים חלקים (טבעות מחוברות, קודקודים משותפים, נורמלים חלקים) — גו עם כתפיים משופעות, אגן, רגליים וזרועות מתחדדות,
//    כפות ידיים עם אגודל, נעליים, ראש עם לסת/מצח/אף/אוזניים. הצללה אפויה (AO) לכל קודקוד — עובדת גם ב-low.
//  · שלד: כל קודקוד שייך לחלק (P); הברך, המרפק, המותן וגב הזקן מתכופפים בהדרגה (מיזוג לפי גובה), האגן יורד לפי כף הרגל
//    שעל הקרקע (לכן הוא עולה ויורד פעמיים בכל מחזור, והרגליים לא מרחפות), כתפיים ואגן מסתובבים זה נגד זה.
//  · מורפים לכל מופע (iBody, iPants.w): רוחב, כרס, גודל ראש, כפיפות, אורך רגליים — ילד, רזה, רחב, זקן.
//  · בגדים ופנים: "משבצת" לכל קודקוד + דגלים לכל מופע; הפרטים (כפתורים, דש, עניבה, חגורה, עיניים, גבות, קו שיער, זקן, משקפיים,
//    פסים, ציצית) מצוירים לפי המיקום במנוחה — אותו ציור בקרוב וברחוק, ולכן אין קפיצת צבע במעבר ביניהם. מיטשטש לבד ממרחק.
//  · כיסויי הראש — גאומטריה אחת עם פרופיל לכל סוג (מגבעת, מצחייה, צמר, קסקט, כיפה גדולה/קטנה).
//  · אביזר שלא שייך למופע מתכווץ לנקודה (משולשים ריקים).
// כולם גברים, בחורים וילדים; לבוש צנוע (שרוולים, מכנסיים ארוכים). מרחב הדמות: Y למעלה, פנים אל ‎+Z, הקרקע ב-0, גובה 1.75.
import * as THREE from 'three';
import { planarAttrs } from '../../shared/planar.js';

// חלקים (שלד)
export const P = { TORSO: 0, HEAD: 1, LEGL: 2, LEGR: 3, FOOTL: 4, FOOTR: 5, ARL: 6, ARR: 7, CART: 8, UMB: 9, SKIRT: 10, HAT: 11, HELD: 12, CANE: 13, PHONE: 14, SHADOW: 15, BIKE: 16 };
// משבצות ציור
const S = { SKIN: 0, TOP: 1, PANTS: 2, SHOE: 3, HEAD: 4, ACC: 5, SHADOW: 6, METAL: 7, COLLAR: 8, BLACK: 9, SLEEVE: 10, SKIRT: 11, HAT: 12, HAIR: 13, PACK: 14, PELV: 15, HAND: 16, HELD: 17, NECK: 18, BOOK: 19, WOOD: 20, FRAME: 21, BIKE: 22 };
// דגלים (מספר שלם במופע, עד 23 סיביות — מדויק ב-float)
export const F = {
  HAT: 1, CAP: 2, KIPPAH: 4, BEARD: 8, BAG: 16, PACK: 32, CART: 64, UMB: 128, JACKET: 256,
  COAT: 512,        // מעיל ארוך (עד הברך)
  VEST: 1024,       // אפודה: גו בצבע iCoat, שרוולים בצבע החולצה
  SWEATER: 2048,    // סוודר / ז'קט ספורט: גו ושרוולים בצבע iCoat
  BEANIE: 4096, GLASSES: 8192, PEOT: 16384, TZITZIT: 32768, PHONE: 65536, CANE: 131072, BOOK: 262144, SHOPBAG: 524288,
  FLATCAP: 1048576, // קסקט
  LONG: 2097152,    // זקן מלא / כיפה גדולה
  TUCK: 4194304,    // חולצה בתוך המכנסיים (חגורה)
};
export const HELMET = F.HAT | F.CAP; // קסדת עבודה בצבע acc (שני הדגלים יחד — אין סיבית פנויה)
// סגנון הבגד (iCoat.w, מספר שלם): 0 רגיל, 1 עניבה / רוכסן, 2 אפודה זוהרת, 3 ז'קט ספורט עם פס
export const STYLE = { PLAIN: 0, TIE: 1, HIVIS: 2, SPORT: 3 };

// תנוחות (iAnim.z): r8-life הוסיפה 5–14. מי שיושב: SIT, SITTALK. הכול באותה תוכנית שיידר, בלי קריאת ציור
export const POSE = {
  NONE: 0, SIT: 1, UP: 2, CART: 3, WAVE: 4,
  TALK: 5,      // עומד ומדבר עם הידיים
  CARRY: 6,     // מחזיק משהו לפניו בשתי ידיים (ארגז, אלונקה)
  KNEEL: 7,     // כורע על ברך אחת, הידיים קדימה ולמטה
  ARRANGE: 8,   // מסדר סחורה: הידיים עולות ויורדות לסירוגין
  BIKE: 9,      // רוכב: האופניים חלק מהגאומטריה, הרגליים על הדוושות
  PUSH: 10,     // דוחף: נשען קדימה, הידיים ישרות
  CALL: 11,     // טלפון ליד האוזן
  POINT: 12,    // מצביע קדימה
  SITTALK: 13,  // יושב ומדבר / שותה
  HOLDHAND: 14, // ילד שנותן יד לאבא (יד שמאל למעלה)
  // הופעה (r8-pirchei). המידה 0..1 בתוך המספר עצמו — poseK(תנוחה, מידה); הקצב מגיע משלב ההליכה (iAnim.x), כשעומדים
  OFFER: 15,    // שתי ידיים נפתחות קדימה ולצדדים, כפות למעלה
  HEART: 16,    // יד ימין על הלב
  SWAY: 17,     // שתי ידיים למעלה, נעות יחד מצד לצד
  CLAP: 18,     // מחיאת כף על כל פעימה
  RAISE: 19,    // יד ימין עולה גבוה
};
export const poseK = (pose, k) => pose + (Math.max(0, Math.min(1, k)) - 0.5) * 0.98;

// המפרקים (גובה 1.75)
const HY = 0.9, KY = 0.48, AY = 0.085, SY = 1.385, SX = 0.170, EY = 1.115, NY = 1.5;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const sstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// הצללה אפויה לפי המיקום במנוחה: בתי שחי, מתחת לסנטר, בין הרגליים, מתחת לשולי הבגד
function bakeAO(part, tile, x, y, z, nx, ny) {
  const ax = Math.abs(x);
  let a = 1;
  if (tile === S.TOP) {
    a *= 1 - 0.42 * sstep(0.12, 0.17, ax) * sstep(1.0, 1.12, y) * (1 - sstep(1.22, 1.34, y));
    a *= 1 - 0.3 * sstep(1.43, 1.49, y);
    a *= 1 - 0.12 * (1 - sstep(0.96, 1.08, y));
  } else if (tile === S.PELV) a *= 0.72 + 0.28 * sstep(0.8, 0.94, y);
  else if (tile === S.SKIRT) a *= 1 - 0.25 * sstep(0.12, 0.17, ax);
  else if (tile === S.PANTS) {
    const inner = clamp01(-Math.sign(x) * nx);
    a *= 1 - 0.5 * inner * sstep(0.35, 0.85, y);
    a *= 1 - 0.28 * sstep(0.72, 0.88, y);
    a *= 1 - 0.15 * (1 - sstep(0.08, 0.2, y));
  } else if (part === P.ARL || part === P.ARR) {
    const inner = clamp01(-Math.sign(x) * nx);
    a *= 1 - 0.48 * inner * (1 - sstep(1.24, 1.38, y));
    if (tile === S.HAND) a *= 0.94;
  } else if (tile === S.NECK) a *= 0.62 + 0.1 * sstep(1.5, 1.46, y);
  else if (tile === S.HEAD) { a *= 0.6 + 0.4 * sstep(1.515, 1.575, y); if (ny < -0.6) a *= 0.8; }
  else if (tile === S.SHOE) a *= 0.75 + 0.25 * sstep(0, 0.05, y);
  return a;
}

class G {
  constructor() { this.pos = []; this.nrm = []; this.data = []; this.idx = []; }
  get n() { return this.pos.length / 3; }
  // גוף מטבעות: כל טבעת — מערך של n נקודות (מהחזית ‎+Z אל ‎+X), מלמטה למעלה. נורמלים חלקים. bot/top — נקודת סגירה
  loft(part, tile, flag, rings, { bot = null, top = null, open = false, ao = null } = {}) {
    const i0 = this.n, n = rings[0].length, V = [], T = [];
    for (const r of rings) for (const p of r) V.push(p);
    const m = open ? n - 1 : n;
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < m; i++) {
      const j = (i + 1) % n, A = k * n + i, B = k * n + j, C = (k + 1) * n + j, D = (k + 1) * n + i;
      T.push([A, B, C], [A, C, D]);
    }
    if (top) { const t = V.length, b = (rings.length - 1) * n; V.push(top); for (let i = 0; i < m; i++) T.push([b + i, b + ((i + 1) % n), t]); }
    if (bot) { const t = V.length; V.push(bot); for (let i = 0; i < m; i++) T.push([(i + 1) % n, i, t]); }
    const N = V.map(() => [0, 0, 0]);
    for (const [a, b, c] of T) {
      const A = V[a], B = V[b], C = V[c];
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const q of [a, b, c]) { N[q][0] += x; N[q][1] += y; N[q][2] += z; }
    }
    V.forEach((p, i) => {
      const q = N[i], l = Math.hypot(q[0], q[1], q[2]) || 1;
      const nx = q[0] / l, ny = q[1] / l, nz = q[2] / l;
      this.pos.push(p[0], p[1], p[2]); this.nrm.push(nx, ny, nz);
      this.data.push(part, tile, flag, ao != null ? ao : bakeAO(part, tile, p[0], p[1], p[2], nx, ny));
    });
    for (const t of T) this.idx.push(i0 + t[0], i0 + t[1], i0 + t[2]);
    return this;
  }
  // קופסה עם נורמלים שטוחים (אביזרים): [x0,x1],[y0,y1],[z0,z1]; tx,tz — היצרות למעלה; faces — אילו פאות
  box(part, tile, flag, x0, x1, y0, y1, z0, z1, { tx = 1, tz = 1, faces = 'fblrtd', ao = 1 } = {}) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const p = (x, y, z) => (y ? [cx + (x - cx) * tx, y1, cz + (z - cz) * tz] : [x, y0, z]);
    const q = {
      f: [p(x0, 0, z1), p(x1, 0, z1), p(x1, 1, z1), p(x0, 1, z1)], b: [p(x1, 0, z0), p(x0, 0, z0), p(x0, 1, z0), p(x1, 1, z0)],
      r: [p(x1, 0, z1), p(x1, 0, z0), p(x1, 1, z0), p(x1, 1, z1)], l: [p(x0, 0, z0), p(x0, 0, z1), p(x0, 1, z1), p(x0, 1, z0)],
      t: [p(x0, 1, z1), p(x1, 1, z1), p(x1, 1, z0), p(x0, 1, z0)], d: [p(x0, 0, z0), p(x1, 0, z0), p(x1, 0, z1), p(x0, 0, z1)],
    };
    for (const k of faces) this.poly(part, tile, flag, q[k], ao);
  }
  poly(part, tile, flag, pts, ao = 1) {
    const [A, B, C] = pts, i0 = this.n;
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
    for (const p of pts) { this.pos.push(p[0], p[1], p[2]); this.nrm.push(x / l, y / l, z / l); this.data.push(part, tile, flag, ao); }
    for (let i = 1; i + 1 < pts.length; i++) this.idx.push(i0, i0 + i, i0 + i + 1);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('aData', new THREE.Float32BufferAttribute(this.data, 4)); // חלק, משבצת, דגל, הצללה
    g.setIndex(this.idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.2);
    return g;
  }
}
// טבעת אליפטית-מרובעת: מרכז (cx, cz), רדיוס x, רדיוס קדימה/אחורה, e — כמה "מרובע" (2 = אליפסה)
function ring(n, y, rx, rf, rb = rf, cx = 0, cz = 0, e = 2, off = 0) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + off) / n) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    const px = Math.sign(s) * Math.abs(s) ** (2 / e), pz = Math.sign(c) * Math.abs(c) ** (2 / e);
    out.push([cx + (Math.abs(px) < 1e-6 ? 0 : px) * rx, y, cz + pz * (pz > 0 ? rf : rb)]);
  }
  return out;
}

// כיסויי הראש: פרופיל לכל סוג — 8 טבעות [רדיוס, גובה]: 0 תחתית השוליים בפנים, 1 קצה תחתון, 2 קצה עליון, 3 השוליים ליד הכתר,
// 4 תחתית הכתר, 5 אמצע, 6 כתף הכתר, 7 המרכז. הסדר: מגבעת, מצחייה, צמר, קסקט, כיפה גדולה, כיפה קטנה
const HAT_PROF = [
  [[0.078, 1.692], [0.132, 1.694], [0.132, 1.699], [0.087, 1.705], [0.087, 1.703], [0.084, 1.768], [0.066, 1.812], [0, 1.800]],
  [[0.078, 1.698], [0.084, 1.694], [0.085, 1.699], [0.086, 1.701], [0.086, 1.699], [0.081, 1.745], [0.053, 1.780], [0, 1.790]],
  [[0.078, 1.676], [0.088, 1.676], [0.090, 1.680], [0.089, 1.712], [0.086, 1.712], [0.081, 1.752], [0.052, 1.788], [0, 1.798]],
  [[0.078, 1.698], [0.084, 1.695], [0.085, 1.700], [0.085, 1.703], [0.092, 1.703], [0.108, 1.735], [0.080, 1.768], [0, 1.774]],
  [[0.074, 1.722], [0.0745, 1.722], [0.075, 1.723], [0.075, 1.724], [0.075, 1.722], [0.064, 1.757], [0.037, 1.777], [0, 1.784]],
  [[0.060, 1.748], [0.0605, 1.748], [0.061, 1.749], [0.061, 1.749], [0.061, 1.747], [0.050, 1.768], [0.029, 1.778], [0, 1.782]],
  [[0.08, 1.70], [0.08, 1.70], [0.0828, 1.70], [0.0828, 1.70], [0.0828, 1.70], [0.075, 1.735], [0.060, 1.752], [0, 1.774]], // בלי כובע (רמה רחוקה)
  [[0.080, 1.690], [0.098, 1.688], [0.099, 1.694], [0.093, 1.700], [0.093, 1.699], [0.090, 1.762], [0.058, 1.806], [0, 1.817]], // קסדת עבודה (HAT + CAP יחד)
  [[0.080, 1.690], [0.128, 1.684], [0.129, 1.690], [0.098, 1.706], [0.098, 1.706], [0.096, 1.775], [0.066, 1.822], [0, 1.838]], // קסדת כבאי (HAT, CAP ו-FLATCAP יחד)
];
// ברמה הרחוקה אין שערות מתחת לכיפה — הכיפה עצמה יושבת על ראש הדמות
function hatGLSL() {
  const f = (v) => v.toFixed(4), out = [];
  for (const pr of HAT_PROF) {
    const seg = (a, b) => { const dr = pr[b][0] - pr[a][0], dy = pr[b][1] - pr[a][1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; };
    for (let k = 0; k < 8; k++) {
      let nn;
      if (k < 2) nn = [0, -1]; else if (k < 4) nn = [0.12, 0.99]; else if (k === 7) nn = [0, 1];
      else { const a = k > 4 ? seg(k - 1, k) : seg(k, k + 1), b = seg(k, k + 1); const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; nn = [x / l, y / l]; }
      out.push(`vec4(${f(pr[k][0])},${f(pr[k][1])},${f(nn[0])},${f(nn[1])})`);
    }
  }
  return `const vec4 HATP[72] = vec4[72](${out.join(',')});`;
}
const HATF = F.HAT | F.CAP | F.KIPPAH | F.BEANIE | F.FLATCAP;
// הכובע בגאומטריה: מעגל יחידה (x, z) ו-y = מספר הטבעת; הפרופיל בשיידר
function hatGeo(g, n, segs, flag = HATF) {
  const R = (k) => { const o = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; o.push([Math.sin(a), k, Math.cos(a)]); } return o; };
  for (const s of segs) {
    const top = s[s.length - 1] === 7 ? [0, 7, 0] : null;
    g.loft(P.HAT, S.HAT, flag, s.filter((k) => k !== 7).map(R), { top, ao: s[0] === 0 ? 0.45 : 1 });
  }
}

// צל המגע שמתחת לרגליים — render/contact.js (משותף לרכבים ולכל האנשים)
// רמה 0 (קרוב)
function nearGeometry() {
  const g = new G();
  // אגן (מכנסיים) וגו (חולצה/מעיל) — הקו ביניהם הוא קו החגורה
  g.loft(P.TORSO, S.PELV, 0, [ring(12, 0.845, 0.148, 0.098, 0.112, 0, 0, 2.4), ring(12, 0.962, 0.163, 0.106, 0.108, 0, 0, 2.3)], { bot: [0, 0.8, 0] });
  g.loft(P.TORSO, S.TOP, 0, [
    ring(12, 0.958, 0.166, 0.110, 0.110, 0, 0, 2.3), ring(12, 1.06, 0.163, 0.110, 0.103, 0, 0, 2.3), ring(12, 1.18, 0.168, 0.119, 0.112, 0, 0, 2.3),
    ring(12, 1.30, 0.175, 0.121, 0.122, 0, 0, 2.4), ring(12, 1.386, 0.169, 0.098, 0.110, 0, 0, 2.2), ring(12, 1.440, 0.120, 0.074, 0.090, 0, -0.004, 2), ring(12, 1.488, 0.062, 0.052, 0.062, 0, -0.006, 2)]);
  // שולי הבגד מתחת למותן (חולצה בחוץ, ז'קט, מעיל ארוך): הגובה נקבע בשיידר לפי הדגלים; y כאן = 0..1 לאורך
  g.loft(P.SKIRT, S.SKIRT, -F.TUCK, [ring(12, 0, 1, 1, 1, 0, 0, 2.3), ring(12, 0.5, 1, 1, 1, 0, 0, 2.3), ring(12, 1, 1, 1, 1, 0, 0, 2.3)], { ao: 0.92 });
  // רגליים ונעליים
  for (const [sd, leg, foot] of [[-1, P.LEGL, P.FOOTL], [1, P.LEGR, P.FOOTR]]) {
    const L = (y, rx, rf, rb, cx, cz = 0) => ring(8, y, rx, rf, rb, sd * cx, cz, 2.15);
    g.loft(leg, S.PANTS, 0, [L(0.07, 0.050, 0.056, 0.058, 0.090, -0.004), L(0.29, 0.056, 0.052, 0.064, 0.089), L(0.46, 0.058, 0.063, 0.058, 0.087), L(0.56, 0.063, 0.068, 0.064, 0.086), L(0.76, 0.078, 0.086, 0.088, 0.084), L(0.905, 0.074, 0.080, 0.092, 0.080)]);
    const to = sd * 0.14; // כף הרגל מעט החוצה
    const shoe = (y, k, zs, ys) => [[0, 0.172], [0.036, 0.138], [0.045, 0.06], [0.034, -0.05], [0, -0.082], [-0.034, -0.05], [-0.043, 0.06], [-0.032, 0.138]]
      .map(([x, z]) => { const X = x * k, Z = -0.02 + (z + 0.02) * zs; return [sd * 0.09 + X * Math.cos(to) + Z * Math.sin(to), ys ? y - Math.max(0, z) * ys : y, Z * Math.cos(to) - X * Math.sin(to)]; });
    g.loft(foot, S.SHOE, 0, [shoe(0, 1, 1), shoe(0.045, 0.97, 0.97, 0.05), shoe(0.115, 0.8, 0.52)]);
  }
  // זרועות: שרוול מהכתף (מתמזג בשיפוע) עד פרק היד, כף יד ואגודל
  for (const [sd, part] of [[-1, P.ARL], [1, P.ARR]]) {
    const A = (n, y, c, rx, rz, cz = 0) => ring(n, y, rx, rz, rz, sd * c, cz, 2);
    g.loft(part, S.SLEEVE, 0, [A(6, 0.875, 0.220, 0.030, 0.035, 0.004), A(6, 1.07, 0.210, 0.038, 0.044), A(6, 1.16, 0.203, 0.041, 0.047), A(6, 1.29, 0.187, 0.045, 0.053), A(6, 1.368, 0.170, 0.044, 0.056, -0.002), A(6, 1.408, 0.150, 0.034, 0.044, -0.005)], { top: [sd * 0.120, 1.428, -0.005] });
    g.loft(part, S.HAND, 0, [A(6, 0.733, 0.2195, 0.0115, 0.026, 0.011), A(6, 0.758, 0.2205, 0.0145, 0.036, 0.010), A(6, 0.825, 0.223, 0.018, 0.040, 0.006), A(6, 0.895, 0.220, 0.021, 0.026, 0.002)], { bot: [sd * 0.219, 0.725, 0.011] });
    const th = (y, x, z, q) => [[sd * x, y, z + q], [sd * x + q * 0.8, y, z - q * 0.6], [sd * x - q * 0.8, y, z - q * 0.6]];
    g.loft(part, S.HAND, 0, [th(0.800, 0.206, 0.045, 0.0085), th(0.862, 0.214, 0.026, 0.013)], { bot: [sd * 0.206, 0.788, 0.047], ao: 0.92 });
  }
  // צוואר וצווארון (פתוח מעט מלפנים)
  g.loft(P.TORSO, S.NECK, 0, [ring(6, 1.45, 0.056, 0.054, 0.060, 0, 0), ring(6, 1.55, 0.052, 0.052, 0.058, 0, 0.004)]);
  {
    const lo = ring(8, 1.472, 0.074, 0.068, 0.070, 0, -0.004), hi = ring(8, 1.514, 0.060, 0.058, 0.064, 0, -0.002);
    lo[0][1] = 1.452; lo[0][2] = 0.074; hi[0][1] = 1.464; hi[0][2] = 0.066; hi[1][1] = hi[7][1] = 1.507;
    g.loft(P.TORSO, S.COLLAR, 0, [lo, hi], { ao: 0.95 });
  }
  // ראש: לסת, לחיים, רכס מצח, עורף; השיער בולט החוצה (הצבע — בשיידר הפיקסל)
  headGeo(g, 14, [[1.521, 0.030, 0.074, 0.004], [1.548, 0.051, 0.089, 0.045], [1.590, 0.064, 0.091, 0.076], [1.630, 0.0705, 0.0905, 0.088], [1.664, 0.0745, 0.0875, 0.095], [1.700, 0.0745, 0.0915, 0.097], [1.734, 0.0655, 0.080, 0.088], [1.757, 0.044, 0.056, 0.062]], 1.765);
  // אף ואוזניים
  { const b = [0, 1.656, 0.086], t = [0, 1.6135, 0.1085], l = [-0.0165, 1.606, 0.088], r = [0.0165, 1.606, 0.088], d = [0, 1.6035, 0.09]; const i0 = g.n;
    for (const [p, n, ao] of [[b, [0, 0.35, 0.94], 1], [l, [-0.5, 0.05, 0.86], 0.9], [r, [0.5, 0.05, 0.86], 0.9], [t, [0, 0.05, 1], 1.06], [d, [0, -0.9, 0.4], 0.6]]) { g.pos.push(...p); g.nrm.push(...n); g.data.push(P.HEAD, S.SKIN, 0, ao); }
    g.idx.push(i0, i0 + 1, i0 + 3, i0, i0 + 3, i0 + 2, i0 + 3, i0 + 1, i0 + 4, i0 + 3, i0 + 4, i0 + 2); }
  for (const sd of [-1, 1]) {
    const lp = [[0.071, 1.671, -0.004], [0.073, 1.65, 0.006], [0.069, 1.619, 0.004], [0.071, 1.617, -0.01], [0.073, 1.644, -0.024], [0.072, 1.67, -0.022]].map(([x, y, z]) => [sd * x, y, z]);
    if (sd < 0) lp.reverse();
    g.loft(P.HEAD, S.SKIN, 0, [lp], { top: [sd * 0.086, 1.649, -0.013], ao: 0.9 });
  }
  hatGeo(g, 14, [[0, 1], [2, 3], [4, 5, 6, 7]]);
  // פאות (מסולסלות ליד האוזן)
  for (const sd of [-1, 1]) {
    const pr = (y, x, z, r) => [[sd * x + r, y, z + r * 0.7], [sd * x, y, z - r], [sd * x - r, y, z + r * 0.7]];
    g.loft(P.HEAD, S.HAIR, F.PEOT, [pr(1.575, 0.080, 0.018, 0.0085), pr(1.645, 0.075, 0.020, 0.0065)], { bot: [sd * 0.078, 1.525, 0.030], ao: 0.9 });
  }
  // תרמיל (הרצועות מצוירות על החולצה)
  g.loft(P.TORSO, S.PACK, F.PACK, [ring(8, 1.02, 0.135, 0.07, 0.075, 0, -0.185, 3.2), ring(8, 1.33, 0.13, 0.075, 0.055, 0, -0.175, 3.2)], { bot: [0, 0.99, -0.18], top: [0, 1.42, -0.15], ao: 0.95 });
  propsGeo(g, true);
  return g.geometry();
}
function headGeo(g, n, prof, topY) {
  const rings = prof.map(([y, rx, zf, zb]) => ring(n, y, rx, zf, zb, 0, 0, 2.15).map((p) => {
    // שיער: בולט 7–10 מ"מ מעל המצח, בצדדים ובעורף
    const front = p[2] > 0.045;
    const k = (front ? sstep(1.69, 1.735, y) : sstep(p[2] > -0.01 ? 1.64 : 1.56, p[2] > -0.01 ? 1.68 : 1.61, y)) * 0.009;
    const l = Math.hypot(p[0], p[2]) || 1;
    return [p[0] * (1 + k / l), y, p[2] * (1 + k / l)];
  }));
  g.loft(P.HEAD, S.HEAD, 0, rings, { bot: [0, prof[0][0] - 0.004, 0.036], top: [0, topY + 0.006, -0.008] });
}
// חפצים: עגלה, מטרייה, תיק/שקית, מקל, טלפון, ספר. מיקום ביחס ליד (HELD, CANE, PHONE) או לגוף
function propsGeo(g, near) {
  { // אופניים (רק בתנוחת BIKE): שני לוחות צמודים עם צללית, גלגלים שנראים גם מלפנים, כידון, אוכף וארגז משלוחים
    const y1 = 1.02, z0 = -0.88, z1 = 0.92;
    for (const [x, d] of near ? [[0.018, 1], [-0.018, -1]] : [[0, 1], [0, -1]]) g.poly(P.BIKE, S.BIKE, 0, d > 0 ? [[x, 0, z1], [x, 0, z0], [x, y1, z0], [x, y1, z1]] : [[x, 0, z0], [x, 0, z1], [x, y1, z1], [x, y1, z0]]);
    if (near) g.box(P.BIKE, S.BLACK, 0, -0.25, 0.25, 1.0, 1.028, 0.37, 0.4, { faces: 'fbtlr' });
    if (near) g.box(P.BIKE, S.BLACK, 0, -0.07, 0.07, 0.86, 0.91, -0.34, -0.08, { faces: 'fbtlr' });
    g.box(P.BIKE, S.ACC, 0, -0.21, 0.21, 0.74, 1.14, -0.86, -0.44, { faces: 'fbtlr' });
  }
  if (near) {
    // עגלת קניות: סל מתרחב (רשת מצוירת), קניות, ידית, רגליים
    g.box(P.CART, S.METAL, F.CART, -0.2, 0.2, 0.42, 0.84, 0.5, 1.02, { tx: 1.25, tz: 1.12, faces: 'fblrd' });
    g.box(P.CART, S.ACC, F.CART, -0.21, 0.21, 0.6, 0.78, 0.54, 1.0, { tx: 1.02, tz: 1.02, faces: 't' });
    // ידית ורגליים: לוחות דקים עם "חורים" בשיידר (רק המסגרת נשארת)
    for (const [z, y0, y1, w] of [[0.46, 0.80, 1.02, 0.25], [0.55, 0.02, 0.44, 0.20], [0.96, 0.02, 0.44, 0.20]]) for (const d of [1, -1])
      g.poly(P.CART, S.FRAME, F.CART, [[-w * d, y0, z], [w * d, y0, z], [w * d, y1, z], [-w * d, y1, z]]);
    // מטרייה מקומרת
    g.loft(P.UMB, S.ACC, F.UMB, [ring(8, 1.99, 0.56, 0.56, 0.56, 0.1, 0.12), ring(8, 2.15, 0.33, 0.33, 0.33, 0.1, 0.12)], { top: [0.1, 2.22, 0.12], ao: 1 });
    g.loft(P.UMB, S.ACC, F.UMB, [ring(8, 1.99, 0.56, 0.56, 0.56, 0.1, 0.12)], { bot: [0.1, 2.17, 0.12], ao: 0.45 });
    g.loft(P.UMB, S.BLACK, F.UMB, [ring(3, 1.17, 0.009, 0.009, 0.009, 0.19, 0.31), ring(3, 2.2, 0.007, 0.007, 0.007, 0.1, 0.12)], { ao: 1 });
    // מקל הליכה: מהיד עד הקרקע (y: ‏0 = היד, ‎-1 = הקרקע)
    g.loft(P.CANE, S.WOOD, F.CANE, [ring(3, -1, 0.009, 0.009, 0.009), ring(3, 0, 0.012, 0.012, 0.012)], { ao: 1 });
    g.box(P.CANE, S.WOOD, F.CANE, -0.013, 0.013, 0, 0.026, -0.06, 0.055, { faces: 'lrt' });
    // תיק יד / שקית קניות (המידות בשיידר) וידית
    g.box(P.HELD, S.HELD, F.BAG | F.SHOPBAG, -0.5, 0.5, -1, 0, -0.5, 0.5, { tx: 0.8, tz: 0.94, faces: 'fblrt' });
    g.box(P.HELD, S.BLACK, F.BAG | F.SHOPBAG, -0.06, 0.06, 0, 0.3, -0.2, 0.2, { faces: 'lr' });
    g.box(P.PHONE, S.BLACK, F.PHONE, -0.036, 0.036, -0.07, 0.075, -0.005, 0.005, { faces: 'fbrt' });
    // ספר מתחת לזרוע
    g.box(P.TORSO, S.BOOK, F.BOOK, -0.218, -0.178, 0.985, 1.21, 0.0, 0.17, { faces: 'fblrt' });
  } else {
    g.box(P.CART, S.METAL, F.CART, -0.21, 0.21, 0.3, 0.84, 0.5, 1.02, { tx: 1.2, faces: 'flrt' });
    g.loft(P.UMB, S.ACC, F.UMB, [ring(6, 1.99, 0.56, 0.56, 0.56, 0.1, 0.12)], { top: [0.1, 2.22, 0.12], ao: 1 });
    g.box(P.HELD, S.HELD, F.BAG | F.SHOPBAG, -0.5, 0.5, -1, 0, -0.5, 0.5, { faces: 'flr' });
  }
}

// רמה 1 (רחוק): אותם חלקים, משבצות ומיקומים — הציור זהה, רק פחות צלעות
function farGeometry() {
  const g = new G();
  const R = (y, rx, rf, rb, cz = 0, e = 2.3) => ring(8, y, rx, rf, rb, 0, cz, e);
  g.loft(P.TORSO, S.TOP, 0, [R(0.958, 0.166, 0.112, 0.112), R(1.18, 0.170, 0.122, 0.116), R(1.32, 0.177, 0.124, 0.125), R(1.405, 0.160, 0.090, 0.104), R(1.5, 0.056, 0.05, 0.058)]);
  g.loft(P.SKIRT, S.SKIRT, 0, [ring(8, 0, 1, 1, 1, 0, 0, 2.3), ring(8, 1, 1, 1, 1, 0, 0, 2.3)], { ao: 0.92 }); // עם חולצה בפנים — זה האגן (בשיידר)
  for (const [sd, leg, foot] of [[-1, P.LEGL, P.FOOTL], [1, P.LEGR, P.FOOTR]]) {
    const L = (y, rx, rz, cx) => ring(4, y, rx * 1.18, rz * 1.18, rz * 1.18, sd * cx, 0, 2.6, 0.5);
    g.loft(leg, S.PANTS, 0, [L(0.07, 0.052, 0.058, 0.09), L(0.48, 0.060, 0.064, 0.087), L(0.88, 0.076, 0.086, 0.082)]);
    const x = sd * 0.09, o = sd * 0.02;
    const sh = (y0, y1, zf, zb, w) => [[x + o + w, y1, zf], [x + w, y0, zb], [x - w, y0, zb], [x + o - w, y1, zf]];
    g.loft(foot, S.SHOE, 0, [sh(0, 0, 0.155, -0.075, 0.040), sh(0.115, 0.050, 0.130, -0.055, 0.034)], { ao: 0.95, top: [x + o * 0.4, 0.105, 0.02] });
  }
  for (const [sd, part] of [[-1, P.ARL], [1, P.ARR]]) {
    const A = (y, c, r, n = 4) => ring(n, y, r, r * 1.12, r, sd * c, 0, 2.6, 0.5);
    g.loft(part, S.HAND, 0, [A(0.735, 0.220, 0.018), A(0.80, 0.220, 0.030), A(0.89, 0.220, 0.028)]);
    g.loft(part, S.SLEEVE, 0, [A(0.88, 0.220, 0.040), A(1.115, 0.206, 0.049), A(1.33, 0.182, 0.056), A(1.395, 0.160, 0.046)], { top: [sd * 0.125, 1.428, 0] });
  }
  g.loft(P.HEAD, S.HEAD, 0, [ring(8, 1.505, 0.040, 0.064, 0.040, 0, 0, 2.1), ring(8, 1.565, 0.062, 0.094, 0.066, 0, 0, 2.1), ring(8, 1.64, 0.076, 0.095, 0.094, 0, 0, 2.1), ring(8, 1.703, 0.079, 0.096, 0.103, 0, 0, 2.1)]);
  hatGeo(g, 8, [[2, 3], [4, 5, 6, 7]], 0); // בלי כובע — כיפת השיער (פרופיל 6)
  g.loft(P.TORSO, S.PACK, F.PACK, [ring(4, 1.02, 0.17, 0.09, 0.1, 0, -0.17, 2, 0.5), ring(4, 1.37, 0.16, 0.09, 0.08, 0, -0.16, 2, 0.5)], { ao: 0.95 });
  propsGeo(g, false);
  return g.geometry();
}

const f3 = (v) => v.toFixed(3);
const VERT_HEAD = /* glsl */ `
attribute vec4 aData;    // חלק, משבצת, דגל (שלילי = מוסתר כשהדגל דלוק), הצללה אפויה
attribute vec4 iShirt;   // rgb חולצה, w = דוגמה (0 חלק, 1 פסים דקים, 2 משבצות, 3 פסים רחבים, 4 יוקה)
attribute vec4 iPants;   // rgb מכנסיים, w = יחס אורך הרגליים (1 = מבוגר)
attribute vec4 iSkin;    // rgb עור, w = גוון השיער (0 שחור .. 1 לבן; 1..2 חום .. ג'ינג'י)
attribute vec4 iAcc;     // rgb אביזר (כיפה, כובע, תיק, מטרייה), w = דגלים
attribute vec4 iAnim;    // שלב ההליכה, משרעת, תנוחה (0 הליכה/עמידה, 1 ישיבה, 2 ידיים למעלה, 3 עגלה, 4 נפנוף), סיבוב הראש
attribute vec4 iCoat;    // rgb בגד עליון (או הצבע השני של החולצה), w = סגנון (STYLE)
attribute vec4 iBody;    // רוחב, כרס (מ'), גודל ראש, כפיפות הגב (רדיאן)
uniform float uPedTime;
varying vec3 vPedA;
varying vec3 vPedB;
varying vec4 vPedR;      // המיקום במנוחה + הצללה
flat varying highp ivec3 vPedI; // משבצת, דגלים, סגנון + 8 × דוגמה
${hatGLSL()}
mat3 rX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
`;

// סיבוב איבר תלוי "קדימה" (‎+Z): rX(-a)
const VERT_RIG = /* glsl */ `
  vec3 pp = position; vec3 nn = normal;
  int fl = int(iAcc.w + 0.5);
  int need = int(floor(aData.z + 0.5));
  int part = int(aData.x + 0.5), tile = int(aData.y + 0.5);
  float ph = iAnim.x, amp = iAnim.y, sPh = sin(ph);
  int pose = int(iAnim.z + 0.5);
  bool sit = pose == 1 || pose == 13, bike = pose == 9, kneel = pose == 7;
  float wid = iBody.x, belly = iBody.y, hs = iBody.z, stoop = iBody.w, lr = iPants.w;
  float seed = fract(iSkin.x * 13.7 + iPants.x * 7.1 + iBody.x * 31.0 + iShirt.y * 5.3) * 6.2831;
  float still = 1.0 - clamp(amp * 2.5, 0.0, 1.0);
  bool outer = (fl & ${F.JACKET | F.COAT}) != 0;
  float puff = outer ? 1.055 : ((fl & ${F.SWEATER | F.VEST}) != 0 ? 1.035 : 1.0);
  vec3 rest = pp;
  bool hide = need > 0 ? (fl & need) == 0 : (need < 0 && (fl & -need) != 0);

  // ---- הרגליים: זוויות לכל רגל, והאגן יורד לפי כף הרגל הנמוכה ----
  vec2 lp = vec2(ph, ph + 3.14159);
  vec2 ls = sin(lp);
  vec2 th = amp * (0.40 * ls + 0.05) / mix(1.0, lr, 0.6);
  vec2 kn = amp * (0.84 * pow(max(vec2(0.0), sin(lp + 1.9)), vec2(1.4)) + 0.2 * max(vec2(0.0), -sin(2.0 * lp)) * step(0.0, ls) + 0.05) + 0.02;
  vec2 fw = amp * (0.26 * pow(max(vec2(0.0), ls), vec2(5.0)) - 0.72 * pow(max(vec2(0.0), sin(lp - 3.28)), vec2(3.0)));
  float shiftW = sin(uPedTime * 0.45 + seed) * still * (sit ? 0.0 : 1.0); // העברת משקל בעמידה
  th += still * vec2(0.05, -0.02) * sin(seed); kn += still * 0.09 * max(vec2(0.0), vec2(shiftW, -shiftW));
  float TL = ${f3(HY - KY)} * lr, SL = ${f3(KY - AY)} * lr;
  float lift = 0.0;
  if (sit) { th = vec2(1.5, 1.47); kn = vec2(1.42, 1.5) + 0.1 * sin(seed); fw = vec2(0.0); }
  else if (kneel) { th = vec2(1.42, 0.10); kn = vec2(1.40, 1.66); fw = vec2(0.0, -1.0); }
  if (bike) { // הרגליים על הדוושות: שתי עצמות אל נקודת הדוושה
    vec2 pf = vec2(0.235) + 0.165 * cos(lp), pd = vec2(0.66) + 0.165 * sin(lp), d2 = pf * pf + pd * pd, dd = sqrt(d2);
    kn = acos(clamp((d2 - TL * TL - SL * SL) / (2.0 * TL * SL), -1.0, 1.0));
    th = atan(pf, pd) + acos(clamp((TL * TL + d2 - SL * SL) / (2.0 * TL * dd), -1.0, 1.0));
    fw = vec2(-0.15); lift = 0.13;
  } else if (!sit) {
    vec2 sole = ${f3(AY)} * cos(fw) + max(vec2(0.075) * sin(fw), vec2(-0.12) * sin(fw));
    vec2 low = TL * cos(th) + SL * cos(th - kn) + sole;
    lift = max(low.x, low.y) - ${f3(HY)};
  }
  float HYe = ${f3(HY - AY)} * lr + ${f3(AY)};
  float comp = 1.765 / (HYe + 0.6 + 0.265 * hs);

  // ---- מורף הגוף: רוחב, כרס, נפח הבגד ----
  float bellW = exp(-pow((pp.y - 1.05) / 0.13, 2.0));
  float wUp = mix(wid, 1.0 + (wid - 1.0) * 0.45, smoothstep(1.2, 1.42, pp.y));
  float shX = ${f3(SX)} * (1.0 + (wid - 1.0) * 0.5) * (puff > 1.0 ? 1.03 : 1.0);
  float breath = sin(uPedTime * 1.5 + seed) * 0.0035 * still;

  // ---- עמוד השדרה: סיבוב נגדי של אגן וכתפיים, כפיפות ----
  float lean = 0.035 * amp + (sit ? -0.03 : 0.0) + stoop + (bike ? 0.42 : pose == 10 ? 0.50 : kneel ? 0.34 : pose == 8 ? 0.10 : 0.0);
  float twP = 0.10 * amp * sPh, twS = -0.15 * amp * sPh;
  if (bike) { twP = 0.0; twS = 0.0; }
  #define SPINE(q, nq) { float t_ = smoothstep(0.92, 1.38, q.y); mat3 r_ = rX(lean * t_) * rY(mix(twP, twS, t_)); vec3 pv_ = vec3(0.0, 0.95, 0.0); q = pv_ + r_ * (q - pv_); nq = r_ * nq; }

  // הכתף: נורמל אחד לחזה ולשרוול (אליפסואיד סביב מפרק הכתף), אחרת ההצללה נשברת בקו החיבור והזרוע נראית מודבקת
  if (tile == ${S.TOP} || tile == ${S.SLEEVE}) {
    float s_ = sign(position.x);
    vec3 d_ = (position - vec3(s_ * 0.10, 1.25, 0.0)) * vec3(1.0, 0.9, 2.2);
    nn = normalize(mix(nn, normalize(d_ + vec3(0.0, 1e-4, 0.0)), smoothstep(1.26, 1.35, position.y) * smoothstep(0.07, 0.13, abs(position.x)) * 0.9));
  }

  if (part == ${P.TORSO}) {
    if (tile == ${S.TOP} || tile == ${S.PELV}) {
      pp.x *= wUp * (1.0 + belly * 0.7 * bellW);
      pp.z *= mix(1.0, wUp, 0.75);
      pp.z += belly * bellW * smoothstep(-0.03, 0.09, pp.z) + breath * smoothstep(0.0, 0.08, pp.z);
      if (tile == ${S.TOP}) pp.xz *= mix(puff, 1.0, smoothstep(1.43, 1.48, pp.y));
      nn = normalize(nn + vec3(0.0, belly * 2.2 * (pp.y - 1.05) / 0.13 * bellW * step(0.02, pp.z), 0.0));
    } else if (tile == ${S.PACK} || tile == ${S.BOOK}) { pp.x *= wUp; pp.z *= mix(1.0, wUp, 0.75) * puff; }
    SPINE(pp, nn)
  } else if (part == ${P.HEAD} || part == ${P.HAT}) {
    if (part == ${P.HAT}) {
      int k = int(position.y + 0.5);
      int ty = (fl & ${F.HAT | F.CAP | F.FLATCAP}) == ${F.HAT | F.CAP | F.FLATCAP} ? 8 : (fl & ${F.HAT | F.CAP}) == ${F.HAT | F.CAP} ? 7 : (fl & ${F.HAT}) != 0 ? 0 : (fl & ${F.CAP}) != 0 ? 1 : (fl & ${F.BEANIE}) != 0 ? 2 : (fl & ${F.FLATCAP}) != 0 ? 3 : (fl & ${F.KIPPAH}) == 0 ? 6 : (fl & ${F.LONG}) != 0 || hs > 1.1 ? 4 : 5;
      bool farHat = need == 0; // ברמה הרחוקה הכיפה מצוירת על כיפת הראש
      if (farHat && ty > 3 && ty < 7) ty = 6;
      vec4 h = HATP[ty * 8 + k];
      vec2 d = position.xz;
      pp = vec3(d.x * h.x * (hs > 1.12 ? 1.06 : 1.0), h.y, d.y * h.x * 1.2);
      nn = normalize(vec3(d.x * h.z, h.w, d.y * h.z));
      bool rim = k == 1 || k == 2;
      if (ty == 0) { if (rim) { pp.y += 0.016 * d.x * d.x - 0.006 * d.y * d.y; pp.z -= d.y * 0.016; } if (k == 6) pp.x *= 1.0 - 0.22 * max(0.0, d.y); if (farHat) { if (k == 3) pp.y += 0.016; if (rim) pp.y -= 0.004; } }
      if (rim && (ty == 1 || ty == 3 || ty == 7)) { float v = smoothstep(0.55, 0.85, d.y); pp.z += v * (ty == 1 ? 0.078 : ty == 3 ? 0.05 : 0.034); pp.y -= v * 0.016; pp.x *= 1.0 - 0.12 * v; }
      if (rim && ty == 8) { float v = smoothstep(0.1, 0.95, -d.y); pp.z -= v * 0.045; pp.y -= v * 0.022; pp.x *= 1.0 - 0.10 * v; }
      if (ty == 3 && k > 3) { pp.z += 0.008; pp.y -= 0.010 * d.y; }
      // ילד: כיפה גדולה, קטיפה, עד קו השיער מלפנים — רואים אותה גם פנים אל פנים
      if (ty == 4 && hs > 1.12) { pp.xz *= 1.17; pp.y = 1.789 - (1.784 - pp.y) * 1.3; pp.y += 0.006 * d.y; pp.z -= 0.004; }
      else if (ty == 4 || ty == 5) { pp.y += (position.z > 0.0 ? -0.004 : 0.016) * d.y; pp.z -= 0.014; }
      rest = pp;
    } else if ((fl & ${F.BEARD}) != 0 && tile == ${S.HEAD}) {
      // זקן: הלסת והסנטר מתנפחים; זקן מלא גם יורד
      float b = smoothstep(1.615, 1.565, pp.y) * smoothstep(-0.02, 0.035, pp.z);
      bool lg = (fl & ${F.LONG}) != 0;
      pp += nn * b * (lg ? 0.013 : 0.007);
      if (lg) { float c = smoothstep(1.57, 1.517, pp.y) * smoothstep(-0.02, 0.05, pp.z); pp.y -= 0.075 * c; pp.z += 0.012 * c; pp.x *= 1.0 - 0.1 * c; }
    }
    if (hs > 1.12 && need == ${F.PEOT}) { pp.y = 1.648 - (1.648 - pp.y) * 0.5; pp.xz = mix(vec2(sign(pp.x) * 0.074, 0.018), pp.xz, 0.5); } // ילד: פאות דקות וקצרות (הראש שלו גדול פי 1.4 — הן נראו כמו שיער עד הלסת)
    if (hs > 1.12 && part == ${P.HEAD}) pp.x *= 1.0 + 0.07 * smoothstep(1.52, 1.60, pp.y); // ילד: פנים עגולות
    if (tile == ${S.HEAD} && (fl & ${F.HAT | F.CAP | F.BEANIE | F.FLATCAP}) != 0) { float c = smoothstep(1.665, 1.70, position.y); pp.xz *= 1.0 - 0.13 * c; pp.y -= 0.02 * smoothstep(1.71, 1.75, position.y); } // השיער נכנס מתחת לכובע
    vec3 pv = vec3(0.0, ${f3(NY)}, 0.0), nb = pv, dum = vec3(0.0);
    SPINE(nb, dum)
    float yaw = iAnim.w + still * 0.22 * sin(uPedTime * 0.31 + seed * 2.0) * step(abs(iAnim.w), 0.01);
    float pit = stoop * 0.35 + (bike || pose == 10 ? -0.36 : kneel ? 0.10 : pose == 8 ? 0.12 : 0.0) + ((fl & ${F.PHONE}) != 0 ? 0.30 : 0.02);
    mat3 r = rY(yaw) * rX(pit);
    pp = nb + vec3(0.0, -0.012, 0.004) + r * (pp - pv) * hs * 1.05; nn = r * nn;
  } else if (part >= ${P.LEGL} && part <= ${P.FOOTR}) {
    bool left = part == ${P.LEGL} || part == ${P.FOOTL};
    float a = left ? th.x : th.y, b = left ? kn.x : kn.y, f = left ? fw.x : fw.y;
    float sx = left ? -1.0 : 1.0;
    vec3 hip = vec3(sx * 0.086 * mix(1.0, wid, 0.8), ${f3(HY)}, 0.0);
    float lw = mix(1.0, wid, 0.8);
    pp.x = hip.x + (pp.x - sx * 0.086) * lw; pp.z *= lw;
    float Y = pp.y - ${f3(HY)};
    vec3 q = vec3(pp.x - hip.x, 0.0, pp.z);
    mat3 rt = rX(-a), rs = rX(-(a - b)); // ירך, שוק
    vec3 knee = hip + rt * vec3(0.0, -TL, 0.0);
    vec3 ank = knee + rs * vec3(0.0, -SL, 0.0);
    if (part >= ${P.FOOTL}) { mat3 r = rX(-f); pp = ank + r * vec3(q.x, pp.y - ${f3(AY)}, pp.z); nn = r * nn; }
    else {
      float wk = smoothstep(${f3(KY + 0.075)}, ${f3(KY - 0.075)}, pp.y), wh = smoothstep(0.93, 0.80, pp.y);
      vec3 t = hip + rt * vec3(q.x, Y * lr, q.z), s = knee + rs * vec3(q.x, (pp.y - ${f3(KY)}) * lr, q.z);
      vec3 h0 = hip + vec3(q.x, Y * lr, q.z);
      pp = mix(mix(h0, t, sit ? 1.0 : wh), s, wk);
      nn = normalize(mix(rt * nn, rs * nn, wk));
    }
  } else if (part == ${P.SKIRT}) {
    // שולי הבגד: 0 = השוליים התחתונים, 1 = המותן. עוקבים אחרי הירכיים
    float u = position.y;
    bool coat = (fl & ${F.COAT}) != 0;
    bool tuck = (fl & ${F.TUCK}) != 0;               // רק ברמה הרחוקה: האגן
    float hem = tuck ? 0.835 : coat ? 0.47 : (outer ? 0.79 : 0.855);
    float zs = position.z;
    if (sit) hem = coat && zs > 0.2 ? 0.56 : mix(0.80, 0.955, smoothstep(-0.3, 0.7, zs)); // בישיבה: מאחור תלוי, מלפנים על הברכיים / מתקפל
    float y = mix(hem, 0.972, u);
    float flare = coat ? 0.022 : 0.004;
    float bw = exp(-pow((y - 1.05) / 0.13, 2.0));
    vec2 rr = vec2(0.1665, 0.1105) + (1.0 - u) * flare + 0.007 * smoothstep(0.0, 0.5, 1.0 - u);
    pp = vec3(position.x * rr.x * wid * (1.0 + belly * 0.7 * bw), y, position.z * rr.y * mix(1.0, wid, 0.75) + belly * bw * smoothstep(-0.03, 0.09, position.z * 0.11));
    pp.xz *= puff + 0.004;
    nn = normalize(vec3(position.x / rr.x, coat ? 0.25 : 0.0, position.z / rr.y));
    rest = pp;
    float side = mix(th.x, th.y, smoothstep(-0.09, 0.09, pp.x));
    float fb = position.z > 0.0 ? max(th.x, th.y) : min(th.x, th.y);
    float a = mix(side, fb, 0.75 * abs(position.z)) * smoothstep(0.96, 0.80, y);
    if (sit) a = coat ? 1.5 * smoothstep(0.985, 0.88, y) * smoothstep(-0.1, 0.4, zs) : 0.0;
    vec3 hip = vec3(0.0, ${f3(HY)}, 0.0);
    mat3 r = rX(-a);
    vec3 q = pp - hip; q.y *= mix(1.0, lr, step(q.y, 0.0));
    pp = hip + r * q; nn = r * nn;
    if (sit && coat) { // כנפות המעיל מונחות על הירכיים ונשפכות לצדדים
      float d = (1.0 - u) * smoothstep(-0.1, 0.4, zs), e = smoothstep(0.10, 0.17, abs(position.x) * 0.17);
      pp.y -= d * (0.048 + 0.10 * e); pp.x *= 1.0 + 0.05 * d * e; nn = normalize(nn + vec3(sign(position.x) * e * d * 1.4, 0.0, 0.0));
    }
    if (y > 0.9) SPINE(pp, nn)
  } else if (part == ${P.SHADOW}) {
    pp.x *= wid; pp.z *= 0.82;
    if (bike) { pp.x *= 0.8; pp.z *= 3.4; } if (kneel) pp.z *= 1.5;
    if (sit) { pp.z += 0.24; pp.y = ${f3(HY)} - 0.45 / (length(instanceMatrix[1].xyz) * comp); } // הקרקע מתחת לספסל
  } else if (part == ${P.BIKE}) {
    hide = !bike; pp.y *= 1.0 / comp; pp.xz *= 1.0 / comp; pp.y -= lift;
  } else if (part != ${P.CART}) {
    // ---- זרועות ומה שבידיים ----
    bool right = part == ${P.ARR} || part == ${P.UMB} || (part == ${P.HELD} && (fl & ${F.UMB}) == 0 && pose != 4);
    float sd = right ? 1.0 : -1.0;
    float sw = right ? sPh : -sPh;
    float ar = 0.34 * amp * sw - 0.03, el = 0.20 + amp * (0.22 + 0.22 * sw), inw = 0.35, abd = 0.035 + (wid - 1.0) * 0.25;
    ar += still * 0.03 * sin(uPedTime * 0.8 + seed + sd);
    bool umb = (fl & ${F.UMB}) != 0;
    // עומדים בלי חפצים: שליש שלובי ידיים מלפנים, והשאר במרפק רפוי — לא כולם באותה עמידה זקופה
    if (pose == 0 && (fl & ${F.UMB | F.BAG | F.SHOPBAG | F.PHONE | F.CANE | F.BOOK | F.CART}) == 0) { float hc = still * step(4.2, seed); ar = mix(ar + 0.05 * still, 0.02 + 1.6 * belly, hc); el = mix(el + 0.10 * still, 0.98, hc); inw = mix(inw, 0.92, hc); abd = mix(abd, 0.13, hc); }
    if ((fl & ${F.BAG | F.SHOPBAG}) != 0 && right != (umb || pose == 4) && pose != 2) { ar *= 0.45; el = 0.08; }
    if (sit) { ar = 0.15 + 0.03 * sd; el = 0.99; inw = 0.42; abd = 0.10; }
    if (!right && (fl & ${F.PHONE}) != 0) { ar = 0.34 + 0.04 * sPh * amp; el = 1.62; inw = 0.62; }
    if (!right && (fl & ${F.CANE}) != 0 && !sit) { ar = 0.20 + 0.16 * amp * sw; el = 0.42; inw = 0.0; }
    if (!right && (fl & ${F.BOOK}) != 0) { ar = -0.10; el = 1.38; inw = 0.28; }
    if (right && umb) { ar = 0.18; el = 1.95; inw = 0.25; }
    if (pose == 2) { ar = 2.45; el = 0.45; abd = 0.3; inw = 0.0; }
    if (pose > 4) {
      float tk = uPedTime + seed * 3.0, w_ = smoothstep(-0.25, 0.35, sin(tk * 0.62)); // מדבר, נח, מדבר
      if (pose == 5) { ar = mix(ar, 0.30 + 0.14 * sin(tk * 2.3 + sd), w_); el = mix(el, 1.30 + 0.30 * sin(tk * 3.1 + sd * 0.9), w_); inw = 0.12; abd += 0.08 * w_; }
      else if (pose == 13) { ar = right ? mix(0.20, 0.42 + 0.12 * sin(tk * 2.3), w_) : 0.42; el = right ? mix(0.99, 1.38 + 0.28 * sin(tk * 3.0), w_) : 0.99 + 1.02 * smoothstep(0.80, 0.97, sin(tk * 0.37)); inw = right ? 0.10 : 0.42; abd = 0.10; }
      else if (pose == 6) { ar = 0.26; el = 1.22; inw = 0.10; abd = 0.10; }
      else if (kneel) { ar = 0.62 + 0.10 * sin(tk * 1.9 + sd * 1.2); el = 0.48 + 0.14 * sin(tk * 2.4 + sd); inw = 0.24; abd = 0.06; }
      else if (pose == 8) { float u_ = 0.5 + 0.5 * sin(tk * 1.7 + (right ? 0.0 : 2.4)); ar = mix(0.55, 1.50, u_); el = mix(1.05, 0.42, u_); inw = 0.10; }
      else if (bike) { ar = 1.02; el = 0.42; inw = 0.0; abd = 0.12; }
      else if (pose == 10) { ar = 1.62; el = 0.22; inw = 0.05; abd = 0.07; }
      else if (pose == 11 && right) { ar = 0.86; el = 2.30; inw = 0.30; abd = 0.24; }
      else if (pose == 12 && right) { ar = 1.46 + 0.04 * sin(tk * 2.0); el = 0.06; inw = 0.0; abd = 0.12; }
      else if (pose == 14 && !right) { ar = 0.10; el = 0.10; inw = 0.0; abd = 1.02; }
      else if (pose > 14) {
        float gk = smoothstep(0.02, 0.98, iAnim.z - float(pose) + 0.5), bt = iAnim.x;
        if (pose == 15) { ar = mix(ar, 0.72, gk); el = mix(el, 0.95, gk); inw = mix(inw, -0.55, gk); abd = mix(abd, 0.42, gk); }
        else if (pose == 16 && right) { ar = mix(ar, 0.42, gk); el = mix(el, 1.95, gk); inw = mix(inw, 1.05, gk); abd = mix(abd, 0.16, gk); }
        else if (pose == 17) { ar = mix(ar, 2.72, gk); el = mix(el, 0.28, gk); inw = 0.0; abd = mix(abd, 0.16 + 0.34 * sd * sin(bt), gk); }
        else if (pose == 18) { float c_ = pow(abs(cos(bt)), 1.5); ar = mix(ar, 0.78, gk); el = mix(el, 1.12, gk); inw = mix(inw, 0.62 - 0.55 * c_, gk); abd = mix(abd, 0.12 + 0.10 * c_, gk); }
        else if (pose == 19 && right) { ar = mix(ar, 2.70, gk); el = mix(el, 0.22, gk); inw = 0.0; abd = mix(abd, 0.24, gk); }
      }
    }
    if ((pose == 3 || (fl & ${F.CART}) != 0) && !sit) { ar = 0.52; el = 0.72; inw = 0.34; }
    if (pose == 4 && right) { ar = 2.35; el = 0.55; abd = 0.35 + 0.28 * sin(uPedTime * 9.0); inw = 0.0; }
    bool cart = (pose == 3 || (fl & ${F.CART}) != 0) && !sit;
    // יד שאוחזת (עגלה, תיק, מקל, טלפון, מטרייה): האצבעות מקופלות לאגרוף ולא מושטות לאורך החפץ
    bool grip = cart || (!sit && (fl & ${F.BAG | F.SHOPBAG}) != 0 && right != (umb || pose == 4) && pose != 2) || (!right && (fl & ${F.PHONE | F.CANE}) != 0) || (right && umb);
    if (tile == ${S.HAND} && grip) { float g_ = smoothstep(0.83, 0.77, pp.y); pp.y += g_ * (0.812 - pp.y) * 0.62; pp.x = sd * 0.218 + (pp.x - sd * 0.218) * (1.0 + 0.9 * g_); pp.z = 0.012 + (pp.z - 0.012) * (1.0 - 0.12 * g_); }
    vec3 S0 = vec3(sd * ${f3(SX)}, ${f3(SY)}, 0.0), E0 = vec3(sd * 0.206, ${f3(EY)}, 0.0);
    vec3 S1 = vec3(sd * shX, ${f3(SY)}, 0.0), dum = vec3(0.0);
    SPINE(S1, dum)
    mat3 ru = rX(-ar) * rZ(sd * abd), rf = ru * rY(-sd * inw) * rX(-el);
    vec3 eW = S1 + ru * (E0 - S0);
    vec3 hand = eW + rf * (vec3(sd * 0.221, 0.800, 0.012) - E0);
    if (part == ${P.ARL} || part == ${P.ARR}) {
      if (tile == ${S.SLEEVE}) { float cx = sd * mix(0.220, 0.176, smoothstep(0.87, 1.38, pp.y)); float k = puff * (outer ? 1.03 : 1.0) * mix(1.0, wid, 0.5); pp.x = cx + (pp.x - cx) * k; pp.z *= k; }
      float we = smoothstep(${f3(EY + 0.05)}, ${f3(EY - 0.05)}, pp.y);
      vec3 up = S1 + ru * (pp - S0), lo = eW + rf * (pp - E0);
      pp = mix(up, lo, we); nn = normalize(mix(ru * nn, rf * nn, we));
    } else if (part == ${P.HELD}) {
      bool shop = (fl & ${F.SHOPBAG}) != 0;
      vec3 sz = shop ? vec3(0.17, 0.33, 0.27) : vec3(0.075, 0.25, 0.36);
      vec3 q = position; float tp = shop ? 0.10 : 0.035;
      if (tile == ${S.BLACK}) q = vec3(q.x * 0.12, q.y * tp / 0.3 , q.z * (shop ? 0.4 : 0.3)); else q *= sz;
      q.y -= tp; rest = position;
      if (sit) hand = vec3(sd * 0.31, ${f3(HY)} - 0.46 / (length(instanceMatrix[1].xyz) * comp) + sz.y + tp, 0.26); // יושב: התיק על הקרקע לידו
      mat3 r = rX(sit ? 0.0 : -0.35 * min(ar + 0.03, 0.5)); pp = hand + r * q; nn = r * nn;
      if ((umb || pose == 4) && (fl & ${F.CANE | F.BOOK | F.PHONE}) != 0) hide = true; // היד השנייה תפוסה
    } else if (part == ${P.CANE}) {
      float gy = lift + ${f3(HY)};                 // גובה האגן מעל הקרקע ביחידות הדמות
      float drop = hand.y - (${f3(HY)} - gy);
      vec3 q = position; float t = clamp(-q.y, 0.0, 1.0);
      if (sit) hide = true;
      pp = hand + vec3(q.x, q.y < 0.0 ? q.y * drop : q.y, q.z + t * 0.05); 
    } else if (part == ${P.PHONE}) {
      mat3 r = rX(-0.75) * rY(3.14159); pp = hand + r * position + vec3(0.0, 0.05, -0.015); nn = r * nn;
    } else if (part == ${P.UMB}) { pp += hand - vec3(0.182, 1.265, 0.298); }
  }
  // נדנוד צד אל הרגל שעליה עומדים, והעברת משקל (גזירה — כפות הרגליים נשארות במקום)
  if (!sit) pp.x += (0.018 * amp * cos(ph) + 0.022 * shiftW) * clamp(pp.y / 0.9, 0.0, 1.0) * float(part != ${P.SHADOW} && part != ${P.CART});
  if (part != ${P.SHADOW} && part != ${P.CART}) pp.y += lift;
  pp *= part == ${P.CART} ? 1.0 : comp;
  if (hide) pp = vec3(0.0, 1.0, 0.0);
  if (tile == ${S.HEAD} && hs > 1.12) { rest.y = mix(1.655 + (rest.y - 1.643) * 0.90, rest.y, smoothstep(1.67, 1.71, rest.y)); rest.x *= 0.93; } // ילד: עיניים גדולות ונמוכות יותר

  // ---- צבעים: A ראשי, B משני (לפי המשבצת) ----
  float ht = iSkin.w;
  vec3 hairC = ht <= 1.0 ? mix(vec3(0.030, 0.024, 0.020), vec3(0.74, 0.73, 0.71), ht) : mix(vec3(0.075, 0.040, 0.022), vec3(0.38, 0.15, 0.045), ht - 1.0);
  bool over = (fl & ${F.JACKET | F.COAT | F.SWEATER | F.VEST}) != 0;
  vec3 A = iShirt.rgb, B = iCoat.rgb;
  if (tile == ${S.SKIN} || tile == ${S.HAND}) A = iSkin.rgb;
  else if (tile == ${S.NECK}) { A = iSkin.rgb; }
  else if (tile == ${S.HEAD} || tile == ${S.HAIR}) { A = iSkin.rgb; B = hairC; }
  else if (tile == ${S.TOP}) { if (over) { A = iCoat.rgb; B = iShirt.rgb; } }
  else if (tile == ${S.SKIRT}) { if (over) { A = iCoat.rgb; B = outer ? iPants.rgb : iShirt.rgb; } }
  else if (tile == ${S.SLEEVE}) { if (over && (fl & ${F.VEST}) == 0) { A = iCoat.rgb; B = iShirt.rgb; } }
  else if (tile == ${S.PANTS} || tile == ${S.PELV}) { A = iPants.rgb; B = iSkin.rgb; }
  else if (tile == ${S.ACC} || tile == ${S.HAT} || tile == ${S.HELD}) { A = iAcc.rgb; }
  else if (tile == ${S.BIKE}) A = vec3(0.55, 0.05, 0.03);
  else if (tile == ${S.PACK}) { A = outer ? iAcc.rgb : iCoat.rgb; }
  else if (tile == ${S.BOOK}) A = vec3(0.20, 0.045, 0.035);
  else if (tile == ${S.SHOE}) A = vec3(fract(seed * 1.7) * 0.35);
  bool farK = false;
  if (tile == ${S.HAT}) {
    if ((fl & ${F.HAT | F.CAP}) == ${F.HAT}) A = vec3(0.028, 0.028, 0.032);
    else if (need == 0 && (fl & ${HATF}) == 0) { A = (int(iCoat.w + 0.5) & 4) != 0 ? iSkin.rgb : hairC; tile = ${S.HAIR}; B = A; }
    else if (need == 0 && (fl & ${F.KIPPAH}) != 0) { B = hairC; farK = true; }
  }
  if (tile == ${S.SKIRT} && (fl & ${F.TUCK}) != 0) { tile = ${S.PELV}; A = iPants.rgb; }
  vPedA = A; vPedB = B;
  float ao = aData.w;
  if (outer && tile == ${S.PANTS}) ao *= 1.0 - 0.3 * smoothstep((fl & ${F.COAT}) != 0 ? 0.36 : 0.68, (fl & ${F.COAT}) != 0 ? 0.5 : 0.8, rest.y);
  if (tile == ${S.HEAD} && (fl & ${F.HAT | F.CAP | F.FLATCAP}) != 0) ao *= 1.0 - 0.35 * smoothstep(1.655, 1.70, rest.y);
  vPedR = vec4(rest, ao);
  vPedI = ivec3(tile, fl, int(iCoat.w + 0.5) + 8 * int(iShirt.w + 0.5) + (farK ? 64 : 0) + (hs > 1.12 ? 128 : 0));
  vec3 objectNormal = nn;
`;

const FRAG_HEAD = /* glsl */ `
varying vec3 vPedA;
varying vec3 vPedB;
varying vec4 vPedR;
flat varying highp ivec3 vPedI;
uniform float uPedGlow;
uniform float uPedTime;
uniform float uPedSing; // 0..1 — המקהלה שרה: הפה נפתח ונסגר (דוגמה 5)
float pedRough = 0.85;
// ציור הבגדים והפנים לפי המיקום במנוחה (מ'). fw — גודל פיקסל: הקווים מתרככים ונעלמים ממרחק
vec3 pedPaint() {
  int tile = vPedI.x, fl = vPedI.y, style = vPedI.z & 3, pat = (vPedI.z >> 3) & 7;
  vec3 p = vPedR.xyz, A = vPedA, B = vPedB, c = A;
  float ax = abs(p.x), fw = max(max(fwidth(p.x), fwidth(p.y)), 1e-4) * 0.75;
  float near = 1.0 - smoothstep(0.004, 0.012, fw); // פרטים דקים
  bool kid = (vPedI.z & 128) != 0;
  #define IN(d) smoothstep(-fw, fw, (d))
  #define LINE(d, w) (IN((w) - abs(d)) * near)
  bool front = p.z > 0.0;
  if (tile == ${S.HEAD}) {
    pedRough = 0.7;
    bool bald = (vPedI.z & 4) != 0;
    // קו השיער: מצח, רקות, מעל האוזן, עורף
    float hl = p.z > 0.0 ? mix(1.652, 1.708 + 0.10 * ax, smoothstep(0.012, 0.055, p.z)) : mix(1.652, 1.572, smoothstep(0.0, -0.045, p.z));
    float hair = IN(p.y - hl);
    if (bald) hair *= 1.0 - IN(p.y - 1.70 - 0.02 * smoothstep(0.0, -0.09, p.z));
    c = A;
    c = mix(c, c * vec3(1.10, 0.86, 0.82), (kid ? 0.95 : 0.55) * smoothstep(0.03, 0.0, length(vec2(ax - 0.042, p.y - 1.612))) * step(0.03, p.z)); // לחיים
    if (p.z > 0.02) {
      // ממרחק 4–8 מ' עין היא פיקסל אחד ונמרחת: תווי הפנים גדלים מעט עם גודל הפיקסל (big), והפנים נשארות קריאות
      float big = 1.0 + 0.75 * smoothstep(0.0016, 0.0050, fw), bx = (ax - 0.0295) / mix(1.0, big, 0.6), ey = (p.y - 1.6555) / big;
      c *= 1.0 - 0.22 * smoothstep(0.026, 0.008, length(vec2(bx, (p.y - 1.659) * 1.3)));            // שקע העין
      float e = 1.0 - length(vec2(bx / 0.0135, (ey + 0.0005) / 0.0060));                             // לובן
      float ew = fw / 0.008;
      float white = smoothstep(-ew, ew, e);
      c = mix(c, vec3(0.56, 0.54, 0.51), white);
      float ir = 0.0064 - length(vec2(bx + 0.0005, ey));
      c = mix(c, vec3(0.035, 0.022, 0.016), IN(ir) * white);
      c = mix(c, A * 0.22, LINE(p.y - 1.6618 + bx * bx * 18.0, 0.0014) * step(abs(bx), 0.0145));     // עפעף
      float bwL = 0.0032 - 0.0009 * smoothstep(0.0, 0.018, abs(bx));
      c = mix(c, B * 0.8 + 0.004, IN(bwL * big - abs(p.y - (kid ? 1.6785 : 1.6745) - 0.0045 * (big - 1.0) + bx * bx * (kid ? 26.0 : 14.0))) * step(abs(bx), 0.0185) * 0.88); // גבות
      float sg = pat == 5 ? uPedSing : 0.0, my = kid ? p.y - 1.5795 - ax * ax * mix(17.0, 9.0, sg) : p.y - 1.5835 - ax * ax * 5.0, mw = kid ? mix(0.026, 0.017, sg) : 0.021; // ילד מחייך
      c = mix(c, A * vec3(0.82, 0.58, 0.54), IN(0.0058 * mix(1.0, big, 0.4) - abs(my)) * IN(mw - ax) * (0.75 + 0.12 * (big - 1.0)));          // שפתיים
      c = mix(c, A * 0.22, LINE(my, 0.0011) * IN(mw - ax));
      if (pat == 5 && uPedSing > 0.01) { // שרים: הפה פתוח, שיניים למעלה
        float op = uPedSing * (0.35 + 0.65 * abs(sin(uPedTime * 4.4 + A.r * 90.0))), sy = 0.0025 + 0.0125 * op, dy = p.y - 1.5775 - ax * ax * 15.0, e = 1.0 - length(vec2(ax / 0.0165, dy / sy));
        c = mix(c, A * vec3(0.78, 0.46, 0.42), IN((e + 0.32) * 0.008)); c = mix(c, vec3(0.13, 0.022, 0.02), IN(e * 0.008));
        c = mix(c, vec3(0.62, 0.60, 0.56), IN(e * 0.008) * IN(dy - sy * 0.42) * smoothstep(0.2, 0.5, op));
      }
      c *= 1.0 - 0.25 * smoothstep(0.008, 0.0, abs(p.y - 1.5985)) * smoothstep(0.02, 0.004, ax);     // צל מתחת לאף
    }
    if ((fl & ${F.BEARD}) != 0) {
      bool lg = (fl & ${F.LONG}) != 0;
      float ck = mix(1.600, 1.660, smoothstep(0.076, 0.012, p.z)) - (lg ? 0.0 : 0.006);              // קו הלחי
      float b = IN(ck - p.y) * smoothstep(-0.022, -0.008, p.z);
      float mth = IN(1.0 - length(vec2(ax / 0.0195, (p.y - 1.583) / 0.0062)) - 0.0) ;
      float mth2 = smoothstep(-0.2 - fw * 60.0, 0.2 + fw * 60.0, 1.0 - length(vec2(ax / 0.0195, (p.y - 1.583) / 0.0068)));
      float mus = IN(1.6035 - p.y + ax * 0.10) * step(p.y, 1.6);                                        // שפם
      b = max(b * IN(1.600 - ax * 0.0 - p.y + smoothstep(0.02, 0.04, ax) * 0.08), mus * IN(0.045 - ax) * step(0.03, p.z));
      b *= 1.0 - mth2;
      float st = 1.0 - (B.r > 0.3 ? 0.03 : 0.12) * (1.0 + sin(p.x * 900.0 + sin(p.y * 260.0) * 2.0)) * near;
      c = mix(c, B * st * (lg ? 1.0 : 1.25), b * (lg ? 0.98 : 0.9));
    }
    float hs = 1.0 - (B.r > 0.3 ? 0.025 : 0.11) * (1.0 + sin(p.x * 520.0 + sin(p.z * 160.0) * 1.6)) * near;
    if (kid) c *= pat == 5 ? vec3(1.16, 0.95, 0.76) : vec3(1.07, 0.98, 0.90);                         // אור חם על הפנים
    c = mix(c, B * hs, hair);
    if ((fl & ${F.GLASSES}) != 0) {
      vec2 g = vec2(ax - 0.0305, p.y - 1.654);
      float r = max(abs(g.x) / 0.0215, abs(g.y) / 0.0165), r2 = length(vec2(abs(g.x) / 0.0215, abs(g.y) / 0.0165));
      float d = (mix(r, r2, 0.55) - 1.0) * 0.018;
      float frame = IN(0.0021 - abs(d)) * step(0.03, p.z);
      frame = max(frame, IN(0.0016 - abs(p.y - 1.660)) * step(ax, 0.010) * step(0.03, p.z));
      frame = max(frame, IN(0.0018 - abs(p.y - 1.660)) * step(p.z, 0.066) * step(-0.012, p.z) * step(0.045, ax));
      c = mix(c, c * 0.88 + 0.05, IN(-d) * step(0.03, p.z));
      c = mix(c, vec3(0.018), frame * 0.95);
    }
    if (hair > 0.5) pedRough = 0.62;
  } else if (tile == ${S.TOP} || tile == ${S.SKIRT}) {
    bool jk = (fl & ${F.JACKET}) != 0, coat = (fl & ${F.COAT}) != 0, sw = (fl & ${F.SWEATER}) != 0, vs = (fl & ${F.VEST}) != 0;
    bool plain = !(jk || coat || sw || vs);
    // קפלים עדינים במותן ובבית השחי
    c *= 1.0 - 0.07 * near * (0.5 + 0.5 * sin(p.y * 118.0 + p.x * 34.0 + sin(p.x * 40.0) * 1.5)) * smoothstep(1.16, 1.0, p.y) * (coat ? 0.4 : 1.0);
    vec3 sh = plain ? A : B; // החולצה
    if (plain) {
      if (pat == 1) c = mix(c, B, 0.55 * near * smoothstep(0.55, 0.8, sin(p.x * 330.0)));
      else if (pat == 2) { float q = smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(p.x * 190.0)), r = smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(p.y * 190.0)); c = mix(c, B, 0.27 * mix(1.0, q + r, near)); }
      else if (pat == 3) c = mix(c, B, IN(sin(p.y * 62.0) * 0.016 - 0.004));
      else if (pat == 4) c = mix(c, B, IN(p.y - 1.27));
      if (front && pat != 3 && pat != 4) {
        c *= 1.0 - 0.30 * LINE(ax - 0.0165, 0.0013);                                                  // פס הכפתורים
        float by = mod(p.y - 0.03, 0.088) - 0.044;
        c = mix(c, A * 0.42 + 0.02, IN(0.0052 - length(vec2(p.x, by))) * near);
        float pk = max(abs(p.x - 0.082) - 0.036, abs(p.y - 1.245) - 0.042);                           // כיס
        if (tile == ${S.TOP}) c *= 1.0 - 0.22 * LINE(pk, 0.0013);
      }
      if (tile == ${S.TOP}) c = mix(c, A, IN(p.y - 1.462) * 0.6);
    } else if (sw || vs) {
      if (style == ${STYLE.HIVIS}) {
        float bnd = max(IN(0.024 - abs(p.y - 1.05)), IN(0.024 - abs(p.y - 1.19)) );
        bnd = max(bnd, IN(0.020 - abs(ax - 0.095)) * step(1.05, p.y));
        c = mix(c, vec3(0.60, 0.62, 0.62), bnd);
        if (front) c *= 1.0 - 0.4 * LINE(p.x, 0.002);
        c = mix(c, B, front ? IN((p.y - 1.33) * 0.42 - ax) : 0.0);
      } else if (style == ${STYLE.SPORT} || style == ${STYLE.TIE}) {                                  // ז'קט עם רוכסן
        if (style == ${STYLE.SPORT}) { c = mix(c, B, IN(p.y - 1.315 - ax * 0.12)); c = mix(c, vec3(0.75), IN(0.006 - abs(p.y - 1.308 - ax * 0.12))); }
        if (front) { c = mix(c, vec3(0.30), LINE(p.x, 0.0035)); c *= 1.0 - 0.35 * LINE(abs(p.x) - 0.006, 0.0015); }
        if (front && tile == ${S.TOP}) c *= 1.0 - 0.35 * LINE((ax - 0.10) - (p.y - 1.05) * 0.35, 0.002) * step(abs(p.y - 1.05), 0.05);
      } else {                                                                                       // סוודר / אפודה סרוגה: צווארון וי
        float v = (p.y - (vs ? 1.22 : 1.31)) * 0.40 - ax;
        if (front) { c = mix(c, A * 0.72, IN(v + 0.013)); c = mix(c, B, IN(v)); if (vs) { float by = mod(p.y, 0.075) - 0.0375; c *= 1.0 - 0.3 * LINE(p.x, 0.0015) * step(v, 0.0); } }
        else c = mix(c, B, IN(p.y - 1.468));
        if (front && pat == 5) c = mix(c, vec3(0.62, 0.36, 0.05), IN(0.013 + 0.012 * smoothstep(1.44, 1.24, p.y) - ax) * IN(v)); // עניבה (המקהלה)
        c *= 1.0 - 0.10 * near * smoothstep(0.2, 0.9, sin(p.x * 420.0)) * (front ? step(v, 0.0) : 1.0);
        if (tile == ${S.SKIRT}) c *= 1.0 - 0.18 * IN(0.895 - p.y);
      }
    } else {
      float lo = coat ? 1.20 : 1.10;                                                                  // הכפתור העליון
      float v = (p.y - lo) * (coat ? 0.24 : 0.23) - ax;                                              // המפתח בחזית
      if (front) {
        float lap = v + mix(0.0, 0.050, smoothstep(lo, lo + 0.14, p.y));
        c = mix(c, A * 1.35 + 0.006, IN(lap) * step(lo, p.y));                                        // דש
        c *= 1.0 - 0.55 * LINE(lap, 0.0022) * step(lo, p.y);
        c *= 1.0 - 0.5 * LINE(p.y - 1.375 + (ax - 0.09) * 0.55, 0.002) * IN(lap) * step(1.3, p.y);   // החריץ בדש
        vec3 s2 = B;
        s2 *= 1.0 - 0.25 * LINE(ax - 0.014, 0.0012);
        s2 = mix(s2, B * 0.4, IN(0.0045 - length(vec2(p.x, mod(p.y, 0.085) - 0.0425))) * near);
        if (style == ${STYLE.TIE}) s2 = mix(s2, vec3(0.035, 0.04, 0.075), IN(0.012 + 0.016 * smoothstep(1.44, 1.15, p.y) - ax));
        s2 *= 0.80 + 0.20 * smoothstep(0.0, 0.03, v);
        if (tile == ${S.TOP}) c = mix(c, s2, IN(v) * step(lo, p.y));
        c *= 1.0 - 0.55 * LINE(p.x - 0.010, 0.0022) * step(p.y, lo);                                  // סגירת המעיל
        float by = coat ? mod(p.y - lo, 0.13) : p.y - (lo - 0.012);
        if (p.y < lo && p.y > 0.7) c = mix(c, A * 0.3 + 0.03, IN(0.0085 - length(vec2(ax - (coat ? 0.045 : 0.0), coat ? by - 0.065 : (p.y > 1.0 ? by : p.y - 0.985)))) * near);
        c *= 1.0 - 0.45 * LINE(p.y - 0.955 - (ax - 0.11) * 0.15, 0.003) * step(0.065, ax) * step(ax, 0.150);  // כיס
        if (jk && tile == ${S.SKIRT}) c = mix(c, B * 0.55, IN((0.925 - p.y) * 0.42 - ax));            // הז'קט נפתח למטה
      } else {
        c = mix(c, B, IN(p.y - 1.478));
        c *= 1.0 - 0.4 * LINE(p.x, 0.0018) * step(p.y, coat ? 0.95 : 0.93);                           // שסע בגב
      }
    }
    if ((fl & ${F.PACK}) != 0 && front) c = mix(c, vec3(0.035), IN(0.017 - abs(ax - 0.105)) * IN(p.y - 1.08)); // רצועות התרמיל
  } else if (tile == ${S.SLEEVE}) {
    bool over = (fl & ${F.JACKET | F.COAT | F.SWEATER}) != 0;
    c *= 1.0 - 0.13 * near * (0.5 + 0.5 * sin(p.y * 150.0 + p.z * 60.0)) * smoothstep(0.09, 0.0, abs(p.y - 1.11)); // קפלי המרפק
    if (!over) {
      if (pat == 1 && (fl & ${F.VEST}) == 0) c = mix(c, B, 0.45 * near * smoothstep(0.55, 0.8, sin(p.z * 330.0)));
      else if (pat == 2 && (fl & ${F.VEST}) == 0) { float q = smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(p.z * 190.0)), r = smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(p.y * 190.0)); c = mix(c, B, 0.27 * mix(1.0, q + r, near)); }
      else if (pat == 3) c = mix(c, B, IN(sin(p.y * 62.0) * 0.016 - 0.004));
      c *= 1.0 - 0.25 * LINE(p.y - 0.925, 0.0016);
    } else {
      if (style == ${STYLE.SPORT} && (fl & ${F.SWEATER}) != 0) c = mix(c, vec3(0.75), IN(0.007 - abs(p.z)) * step(0.19, ax));
      if ((fl & ${F.JACKET | F.COAT}) != 0) c = mix(c, B, IN(0.889 - p.y));                           // חפת לבנה
      else c *= 1.0 - 0.2 * IN(0.915 - p.y);
    }
  } else if (tile == ${S.PELV}) {
    float belt = IN(p.y - 0.930);
    c = mix(c, vec3(0.020, 0.017, 0.015), belt);
    if (front) c = mix(c, vec3(0.42, 0.40, 0.36), belt * IN(0.018 - ax) * IN(0.011 - abs(p.y - 0.946)));
    if (front) c *= 1.0 - 0.35 * LINE(p.x, 0.0015);
  } else if (tile == ${S.PANTS}) {
    float cx = ax - 0.088;
    c *= 1.0 + 0.10 * near * LINE(cx, 0.003) * step(0.0, p.z);                                        // קפל הגיהוץ
    float wr = smoothstep(0.10, 0.0, abs(p.y - 0.48)) + 1.2 * smoothstep(0.24, 0.08, p.y);
    c *= 1.0 - 0.13 * near * wr * (0.5 + 0.5 * sin(p.y * 135.0 + p.x * 70.0 + p.z * 30.0));
    c *= 1.0 - 0.35 * LINE((ax - 0.125) - (p.y - 0.83) * 0.3, 0.002) * step(0.77, p.y) * step(0.0, p.z);
    if ((fl & ${F.TZITZIT}) != 0) {                                                                   // ציציות בצדדים
      float tx = p.z - 0.040 - 0.004 * sin(p.y * 46.0) - (p.y - 0.8) * 0.12;
      float t = max(IN(0.0019 - abs(tx)), max(IN(0.0017 - abs(tx - 0.0075 - (0.86 - p.y) * 0.06)), IN(0.0017 - abs(tx + 0.0065 + (0.86 - p.y) * 0.05))));
      c = mix(c, vec3(0.62, 0.61, 0.57), t * step(0.10, ax) * IN(p.y - 0.70) * near);
    }
  } else if (tile == ${S.SHOE}) {
    pedRough = 0.45;
    bool sport = (fl & ${F.TUCK | F.JACKET | F.COAT}) == 0 && pat != 5;
    c = sport ? (A.r > 0.24 ? vec3(0.33, 0.33, 0.34) : A.r > 0.10 ? vec3(0.10, 0.065, 0.04) : vec3(0.045, 0.048, 0.06)) : vec3(0.022, 0.019, 0.017);
    c = mix(c, sport ? vec3(0.48) : vec3(0.012), IN(0.017 - p.y));
    if (sport && p.z > 0.02 && p.z < 0.11) c = mix(c, vec3(0.5), 0.6 * LINE(mod(p.z, 0.022) - 0.011, 0.002) * step(0.05, p.y));
  } else if (tile == ${S.HAND}) {
    pedRough = 0.7;
    float fz = mod(p.z + 0.0095, 0.0175) - 0.00875;
    c *= 1.0 - 0.35 * LINE(fz, 0.0014) * step(p.y, 0.783);                                            // אצבעות
  } else if (tile == ${S.SKIN} || tile == ${S.NECK}) {
    pedRough = 0.7;
  } else if (tile == ${S.HAT}) {
    if ((fl & ${F.HAT | F.CAP}) == ${F.HAT | F.CAP}) { pedRough = 0.35; c *= 1.0 + 0.12 * near * IN(0.012 - ax) * step(1.71, p.y) - 0.3 * IN(1.699 - p.y); } // קסדה: רכס באמצע, שוליים
    else if ((fl & ${F.HAT}) != 0) {
      pedRough = 0.72;
      float rb = IN(p.y - 1.702) * IN(1.726 - p.y) * step(length(p.xz * vec2(1.0, 0.833)), 0.0895);
      c = mix(c, vec3(0.006), rb);
    } else if ((fl & ${F.CAP}) != 0) { c *= 1.0 - 0.25 * LINE(ax - 0.028, 0.0015); if (p.z > 0.1) c *= 0.7; }
    else if ((fl & ${F.BEANIE}) != 0) c *= 1.0 - 0.22 * near * smoothstep(0.0, 0.8, sin(atan(p.x, p.z) * 46.0)) - 0.12 * IN(1.712 - p.y);
    else if ((fl & ${F.FLATCAP}) != 0) c *= 1.0 - 0.18 * near * smoothstep(0.3, 0.9, sin(p.x * 260.0) * sin(p.z * 260.0));
    else {
      float r = length(vec2(p.x, (p.z + 0.016) * 0.833)), R = kid ? 0.088 : (fl & ${F.LONG}) != 0 ? 0.074 : 0.060;
      c = mix(c, c * 0.6 + 0.07, 0.55 * near * IN(r - R + 0.009));
      if ((vPedI.z & 64) != 0) c = mix(c, B, max(IN(r - R), IN(1.704 - p.y)));
    }
  } else if (tile == ${S.HAIR}) c = B;
  else if (tile == ${S.PACK}) {
    c *= 1.0 - 0.4 * LINE(p.y - 1.20 - 0.02 * cos(p.x * 12.0), 0.004);
    if (p.z < -0.2) c *= 1.0 - 0.4 * LINE(max(ax - 0.09, abs(p.y - 1.11) - 0.05), 0.003);
    pedRough = 0.75;
  } else if (tile == ${S.HELD}) {
    if ((fl & ${F.SHOPBAG}) != 0) { c = mix(vec3(0.72, 0.71, 0.68), A, IN(0.16 - abs(p.y + 0.55)) * step(abs(p.z), 0.52)); }
    else { c = vec3(0.045, 0.026, 0.016); c *= 1.0 - 0.45 * LINE(p.y + 0.34, 0.012); c = mix(c, vec3(0.5, 0.42, 0.2), IN(0.03 - length(vec2(p.z, p.y + 0.36))) * near); pedRough = 0.5; }
  } else if (tile == ${S.BOOK}) {
    c = mix(c, vec3(0.70, 0.66, 0.55), step(ax, 0.213) * step(0.183, ax));
    c = mix(c, vec3(0.55, 0.40, 0.14), LINE(max(abs(p.y - 1.10) - 0.085, abs(p.z - 0.085) - 0.06), 0.003));
  } else if (tile == ${S.METAL}) {
    float g = max(IN(0.006 - abs(mod(p.y, 0.05) - 0.025)), IN(0.006 - abs(mod(p.x + p.z, 0.05) - 0.025)));
    c = mix(vec3(0.09), vec3(0.55, 0.57, 0.60), mix(0.42, g, near)); pedRough = 0.45;
  } else if (tile == ${S.WOOD}) c = vec3(0.13, 0.062, 0.028);
  else if (tile == ${S.FRAME}) { // מסגרת העגלה: מוטות, ידית וגלגלים
    bool up = p.y > 0.7;
    if (up ? (p.y < 0.985 && abs(ax - 0.215) > 0.012) : (ax < 0.172 && abs(p.y - 0.13) > 0.012)) discard;
    c = up || p.y < 0.10 ? vec3(0.02) : vec3(0.42, 0.44, 0.46);
  } else if (tile == ${S.BIKE}) { // האופניים: צללית מצוירת על לוח (גלגלים, חישורים, שלדה) — השאר חתוך
    vec2 q = p.zy; const vec2 W0 = vec2(-0.52, 0.335), W1 = vec2(0.56, 0.335), CR = vec2(-0.04, 0.29), ST = vec2(-0.20, 0.86), HD = vec2(0.40, 0.88);
    #define SEG(a, b) length(q - (a) - ((b) - (a)) * clamp(dot(q - (a), (b) - (a)) / dot((b) - (a), (b) - (a)), 0.0, 1.0))
    vec2 dw = abs(q.x + 0.52) < abs(q.x - 0.56) ? q - W0 : q - W1; float rw = length(dw), t = max(0.0, fw * 0.8);
    float tyre = abs(rw - 0.315) - 0.022, rim = abs(rw - 0.285) - 0.008, hub = rw - 0.032;
    float spoke = max(rw - 0.29, abs(sin(atan(dw.y, dw.x) * 6.0 + 0.0)) * rw - 0.0045);
    float fr = min(min(SEG(CR, ST), SEG(CR, HD)), min(SEG(ST, HD), min(SEG(W0, CR), SEG(W0, ST - vec2(0.0, 0.10))))) - 0.017;
    fr = min(fr, min(SEG(W1, HD + vec2(-0.02, 0.10)) - 0.015, length(q - CR) - 0.075));
    float all = min(min(tyre, rim), min(hub, min(spoke, fr)));
    if (all > t) discard;
    c = fr <= min(tyre, rim) && fr < t ? A : tyre < t ? vec3(0.02) : vec3(0.45, 0.46, 0.48); pedRough = 0.5;
  } else if (tile == ${S.HAND}) { // קווי האצבעות והציפורניים — ציור בלבד
    float z = p.z - 0.010, k = smoothstep(0.800, 0.780, p.y) * near;
    c *= 1.0 - 0.34 * k * (1.0 - smoothstep(0.0007, 0.0024, abs(abs(z) - 0.0165) - 0.0002)) - 0.34 * k * (1.0 - smoothstep(0.0009, 0.0026, abs(z)));
    c *= mix(vec3(1.0), vec3(1.06, 0.93, 0.90), smoothstep(0.80, 0.74, p.y));
  } else if (tile == ${S.BLACK}) c = vec3(0.022);
  else if (tile == ${S.SHADOW}) {
    float r = length(p.xz) / 0.3;
    float d = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (r > 0.72 + 0.28 * d) discard;
    return vec3(0.075, 0.078, 0.09);
  }
  return c * vPedR.w;
}
`;

export function makePedMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0 });
  m.name = 'peds';
  m.userData.glow = { value: 0 }; // בלילה — מעט "אור" עצמי (פנסי הרחוב בעיר מזויפים, לא אורות אמיתיים)
  m.userData.time = { value: 0 }; // זמן לתנועות העמידה (נשימה, העברת משקל, נפנוף)
  m.userData.sing = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPedSing = m.userData.sing;
    sh.uniforms.uPedGlow = m.userData.glow;
    sh.uniforms.uPedTime = m.userData.time;
    sh.vertexShader = VERT_HEAD + sh.vertexShader
      .replace('#include <beginnormal_vertex>', VERT_RIG)
      .replace('#include <begin_vertex>', 'vec3 transformed = pp;');
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n vec3 pedC = pedPaint(); diffuseColor.rgb *= pedC;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = pedRough;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += pedC * uPedGlow;');
  };
  m.customProgramCacheKey = () => 'peds-v3';
  return m;
}

// תכונות המופע (vec4 כל אחת)
export const PED_ATTRS = ['iShirt', 'iPants', 'iSkin', 'iAcc', 'iAnim', 'iCoat', 'iBody'];

// לקהלים אחרים (בית הכנסת, גני השעשועים, המבצר): מראה פשוט ← כל תכונות המופע.
// L: { h, kind?, shirt, pants, skin, hair, acc, flags, coat?, style?, pat?, broad?, belly?, head?, stoop?, leg? } — מה שחסר מושלם לפי הגיל והגובה.
// L.hip — גובה האגן ביחידות הדמות: ישיבה = גובה המושב פחות L.hip × קנה המידה
export function pedBody(L) {
  const kid = L.kind === 'kid' || L.h < 1.45, old = L.kind === 'old', teen = !kid && (L.kind === 'teen' || L.kind === 'bochur' || L.kind === 'bachur');
  const v = (L.h * 971.3) % 1, w = (L.h * 377.7) % 1, t = clamp01((L.h - 1.08) / 0.34);
  L.broad ??= kid ? 1.02 - t * 0.12 + v * 0.06 : teen ? 0.84 + v * 0.12 : 0.92 + v * 0.2;
  L.belly ??= !kid && !teen && w > 0.55 ? 0.02 + v * 0.055 : 0;
  L.head ??= kid ? 1.42 - t * 0.2 : teen ? 1.03 : 1;
  L.leg ??= kid ? 0.82 + t * 0.08 : old ? 0.95 : 1;
  L.stoop ??= old ? 0.06 + w * 0.14 : 0;
  L.coat ??= L.acc; L.style ??= 0; L.pat ??= 0;
  L.hip = (0.9 * 1.765) / (0.815 * L.leg + 0.085 + 0.6 + 0.265 * L.head);
  return L;
}
const put4 = (at, i, a, b, c, d) => { const r = at.array, o = i * 4; r[o] = a; r[o + 1] = b; r[o + 2] = c; r[o + 3] = d; };
export function putPed(g, i, L, ph = 0, amp = 0, pose = 0, head = 0) {
  if (L.hip === undefined) pedBody(L);
  put4(g.iShirt, i, L.shirt[0], L.shirt[1], L.shirt[2], L.pat); put4(g.iPants, i, L.pants[0], L.pants[1], L.pants[2], L.leg);
  put4(g.iSkin, i, L.skin[0], L.skin[1], L.skin[2], L.hair); put4(g.iAcc, i, L.acc[0], L.acc[1], L.acc[2], L.flags);
  put4(g.iCoat, i, L.coat[0], L.coat[1], L.coat[2], L.style); put4(g.iBody, i, L.broad, L.belly, L.head, L.stoop);
  put4(g.iAnim, i, ph, amp, pose, head);
}

// InstancedMesh עם תכונות המופע; שתי רמות פירוט חולקות חומר אחד (תוכנית שיידר אחת). name — שם לקהל אחר (לא peds)
export function makePedMeshes(maxNear, maxFar, label = 'peds') {
  const mat = makePedMaterial();
  const mk = (geo, max, name) => {
    planarAttrs(geo, PED_ATTRS, max);
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.count = 0;
    m.frustumCulled = false; // הסינון לפי חרוט הראייה — ב-JS (רק מי שבתמונה נכנס למאגר)
    // לא מטילים צל במפת הצל (תוספת קריאות; ושיידר העומק לא מכיר את השלד) — יש צל רך בגאומטריה; כן מקבלים צל
    m.userData.shadow = false; m.castShadow = false; m.receiveShadow = true;
    m.name = name;
    return m;
  };
  return { near: mk(nearGeometry(), maxNear, label + '-near'), far: mk(farGeometry(), maxFar, label + '-far'), material: mat };
}
