// כלי רכב — הגלגל (סבב 7, "כמו אמיתי"): צמיג בפרופיל מסובב (דופן בולטת, כתפיים מעוגלות, חריצי סוליה, פס כיתוב בהיר בדופן),
// חישוק עם עומק (חישורים קעורים מהשפה אל טבור שקוע), אומים, מכסה מרכזי חלק (בלי סמלים), תוף פנימי כהה, ודיסק בלם מאוורר
// שנראה בין החישורים. גאומטריה אחת לגלגל ('detail': color, aMR, aGrp), משותפת לכל הרכבים מאותו (r, tw, style, lod)
// — InstancedMesh של 4 ב-index.js. הציר — x; המרכז בראשית; פני החישוק בצד ‎+x (הגלגלים השמאליים מסובבים ב-π סביב Y).
// buildWheel(r, tw, style, lod, info?) — r רדיוס חיצוני, tw רוחב הצמיג; info לא משנה את הגאומטריה (המטמון לפי המפתח בלבד).
// lod: false/0 מלא (≤ 1000 משולשים — ×4 לרכב; המשולשים בפני החישוק ובכתף, התוף והגב מינימליים) · 1 קרוב, ~40–70 מ' (≤ 320)
// · true/2 רחוק (≤ 120).
// ל-L0 מוצמד userData.tcAlt → ה-L1 של אותו גלגל (ולהפך) — look.js מחליף לפי המרחק.
// סגנונות: alloy (ברירת המחדל, 5 חישורים) · twin5 (5 זוגות, שני גוונים) · multi (15 חישורים דקים) · sport (5 חישורי Y, גרפיט,
// צמיג נמוך) · offroad (6 חישורים עבים, צמיג שטח) · aero/turbine (כיסוי אוויר שטוח של חשמלית) · steel (פלדה לבנה עם צלחת כרום,
// קלאסי) · van (פלדה כסופה עם חורים) · truck (פלדה, 10 חורי יד, טבור בולט) · bus (פלדה, כיסוי טבור מבריק).
import { GeoBuilder, lin } from './geo.js';

const TAU = Math.PI * 2;
const M = (hex, metal, rough) => ({ c: lin(hex), mr: [metal, rough] });

// ---------- החומרים ----------
const RUB = {
  side: M('#2a2b2e', 0, 0.72), // דופן — גומי סאטן (מבליט את הבליטה)
  tread: M('#232427', 0, 0.9),
  groove: M('#0c0d0e', 0, 0.96),
  band: M('#34363a', 0, 0.86), // פס הכיתוב (בלי טקסט) — מט ובהיר מעט
  lug: M('#2c2d30', 0, 0.88),
};
const MET = {
  barrel: M('#2c2e31', 0.55, 0.58), // התוף הפנימי של החישוק (בצל)
  shield: M('#121314', 0.2, 0.85), // מגן האבק מאחורי הבלם
  disc: M('#8a8e93', 0.95, 0.4), // משטח החיכוך של הדיסק
  discEdge: M('#5d6166', 0.9, 0.5),
  vent: M('#1b1c1e', 0.5, 0.7), // פתחי האוורור בשפת הדיסק
  hat: M('#4a4d52', 0.85, 0.5),
  chrome: M('#e4e8eb', 1, 0.08),
  nut: M('#cfd4d9', 1, 0.18),
  nutDark: M('#2a2c30', 0.8, 0.3),
  hole: M('#0b0c0d', 0, 0.9),
};
// גימורי החישוק
const FIN = {
  silver: M('#c3c8cd', 0.86, 0.3), silverD: M('#8f959b', 0.85, 0.4),
  hyper: M('#aeb4ba', 0.95, 0.22), hyperD: M('#7d8389', 0.9, 0.32),
  mach: M('#d9dde1', 1, 0.26), // משטח מכורסם (מבריק; לא מראה — בלילה בלי "טבעת" זוהרת)
  graph: M('#40444a', 0.75, 0.32), graphD: M('#26292d', 0.7, 0.42),
  gun: M('#8e949a', 0.85, 0.34), gunD: M('#5a5f65', 0.8, 0.42),
  black: M('#17191c', 0.35, 0.42),
  white: M('#ece7da', 0.05, 0.36), whiteD: M('#c9c4b8', 0.05, 0.45),
  steel: M('#aab0b6', 0.6, 0.4), steelD: M('#7e848a', 0.6, 0.5),
  truck: M('#d6d7d2', 0.3, 0.38), truckD: M('#a9aaa5', 0.3, 0.48),
  aero: M('#2e3136', 0.45, 0.34), aeroL: M('#8f969d', 0.8, 0.3),
};

// ---------- הסגנונות ----------
// ar — רדיוס שפת החישוק / r (פרופיל הצמיג) · lip — מיקום פני השפה (חלק מחצי הרוחב) · tyre — סוג הצמיג
// sp — חישורים: n, kind (single | twin | y), wH/wL חצי רוחב בטבור/בשפה (חלק מרדיוס החישוק), dep — עומק הקעירות, th — עובי
// face/side — גימור פני החישור ודפנותיו · lipF — גימור השפה · cap — המכסה המרכזי · disc — רדיוס הדיסק (חלק מהחישוק)
// cover — חישוק "דיסק" בלי חישורים (steel | van | truck | bus | aero)
const ST = {
  alloy: { ar: 0.66, lip: 0.74, tyre: 'road', sp: { n: 5, kind: 'single', wH: 0.13, wL: 0.22, dep: 0.2, th: 0.034 }, face: FIN.silver, side: FIN.silverD, lipF: FIN.silver, cap: FIN.silver, ring: FIN.black, disc: 0.8, lugs: 5 },
  twin5: { ar: 0.68, lip: 0.76, tyre: 'road', sp: { n: 5, kind: 'twin', wH: 0.065, wL: 0.09, gap: 0.16, dep: 0.22, th: 0.03 }, face: FIN.mach, side: FIN.graphD, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.8, lugs: 5, flatTop: true },
  multi: { ar: 0.7, lip: 0.78, tyre: 'road', sp: { n: 15, kind: 'single', wH: 0.036, wL: 0.05, dep: 0.13, th: 0.026 }, face: FIN.hyper, side: FIN.hyperD, lipF: FIN.mach, cap: FIN.hyper, ring: FIN.black, disc: 0.8, lugs: 5 },
  sport: { ar: 0.74, lip: 0.86, tyre: 'sport', sp: { n: 5, kind: 'y', wH: 0.12, wL: 0.072, gap: 0.2, dep: 0.24, th: 0.032 }, face: FIN.graph, side: FIN.graphD, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.86, lugs: 5 },
  offroad: { ar: 0.53, lip: 0.6, tyre: 'at', sp: { n: 6, kind: 'single', wH: 0.17, wL: 0.2, dep: 0.07, th: 0.04 }, face: FIN.gun, side: FIN.gunD, lipF: FIN.mach, cap: FIN.black, ring: FIN.gun, disc: 0.78, lugs: 6, hub: 0.46 },
  aero: { ar: 0.71, lip: 0.8, tyre: 'road', cover: 'aero', lipF: FIN.aero, lugs: 5 },
  steel: { ar: 0.54, lip: 0.64, tyre: 'classic', cover: 'steel', lipF: FIN.white, lugs: 5 },
  van: { ar: 0.6, lip: 0.68, tyre: 'road', cover: 'van', lipF: FIN.steel, lugs: 6 },
  truck: { ar: 0.62, lip: 0.6, tyre: 'truck', cover: 'truck', lipF: FIN.truck, lugs: 10 },
  bus: { ar: 0.62, lip: 0.6, tyre: 'truck', cover: 'bus', lipF: FIN.truck, lugs: 10 },
  // אופניים (r3-car-types): צמיג דק, חישוק גבוה, 20 חישורי תיל, בלי דיסק ובלי מגן אבק — רואים דרך הגלגל
  bicycle: { ar: 0.9, lip: 0.7, tyre: 'classic', sp: { n: 20, kind: 'single', wH: 0.014, wL: 0.012, dep: 0.3, th: 0.004 }, face: FIN.silver, side: FIN.silverD, lipF: FIN.silver, cap: FIN.silver, ring: FIN.black, disc: 0.5, lugs: 0, hub: 0.14, noDisc: true },
};
const ALIAS = { turbine: 'aero', mesh: 'multi', classic: 'steel' };
// הצמיגים: te — קצה הסוליה (חלק מחצי הרוחב), gx/gw — מיקום החריצים ההיקפיים וחצי רוחבם, sq — כתף מרובעת, lugs — גושי שטח בכתף
const TY = {
  road: { te: 0.74, gx: 0.36, gw: 0.07 },
  sport: { te: 0.8, gx: 0.34, gw: 0.08, sq: true },
  classic: { te: 0.7, gx: 0.34, gw: 0.06 },
  at: { te: 0.8, gx: 0.3, gw: 0.08, sq: true, lugs: 16 },
  truck: { te: 0.82, gx: 0.38, gw: 0.07, sq: true },
};

// ---------- כלים ----------
// משולש עם נורמלים לכל קודקוד; הכיוון (סדר הקודקודים) נקבע לפי הנורמלים — כך שהפנים תמיד פונות החוצה
function triN(B, P, N, a, i0, i1, i2) {
  const p0 = P[i0], p1 = P[i1], p2 = P[i2];
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
  const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
  const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
  if (cx * cx + cy * cy + cz * cz < 1e-14) return; // משולש מנוון (על הציר)
  const s = cx * (N[i0][0] + N[i1][0] + N[i2][0]) + cy * (N[i0][1] + N[i1][1] + N[i2][1]) + cz * (N[i0][2] + N[i1][2] + N[i2][2]);
  const o = s >= 0 ? [i0, i1, i2] : [i0, i2, i1];
  for (const j of o) B.vert(P[j][0], P[j][1], P[j][2], N[j][0], N[j][1], N[j][2], Array.isArray(a) ? a[j] : a);
}
function quadN(B, P, N, a) { triN(B, P, N, a, 0, 1, 2); triN(B, P, N, a, 0, 2, 3); }
// מרובע שטוח: נורמל מהמכפלה הווקטורית, בכיוון hint
function quadF(B, P, a, hint) {
  const n = faceN(P[0], P[1], P[2], hint);
  quadN(B, P, [n, n, n, n], a);
}
function triF(B, p0, p1, p2, a, hint) {
  const n = faceN(p0, p1, p2, hint);
  triN(B, [p0, p1, p2], [n, n, n], a, 0, 1, 2);
}
function faceN(p0, p1, p2, hint) {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
  const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
  let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  const l = Math.hypot(nx, ny, nz) || 1;
  nx /= l; ny /= l; nz /= l;
  if (hint && nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
  return [nx, ny, nz];
}
const P3 = (x, rho, ang) => [x, rho * Math.cos(ang), rho * Math.sin(ang)];
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

// גוף סיבוב סביב ציר x. prof — [[ρ, x], …]; att(i, k) או att[i] — החומר של הרצועה i (בין נקודה i ל-i+1) בקטע k
// (null — מדלגים; זוג [התחלה, סוף] — מעבר צבע לאורך הרצועה); hard — אינדקסים של נקודות עם קפל חד.
// הנורמלים אנליטיים (חלקים גם בפחות קטעים).
function lathe(B, prof, seg, att, hard = null, a0 = 0) {
  const n = prof.length, bn = [];
  for (let i = 0; i < n - 1; i++) {
    const dr = prof[i + 1][0] - prof[i][0], dx = prof[i + 1][1] - prof[i][1];
    const l = Math.hypot(dr, dx) || 1;
    bn.push([dx / l, -dr / l]); // [nρ, nx] — הצד "השמאלי" של כיוון ההתקדמות בפרופיל
  }
  const nAt = (i, s) => {
    const j = i + s;
    if (j === 0 || j === n - 1 || (hard && hard.has(j))) return bn[i];
    const o = s ? bn[i + 1] : bn[i - 1], c = bn[i];
    const x = c[0] + o[0], y = c[1] + o[1], l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  };
  const cs = [], sn = [];
  for (let k = 0; k <= seg; k++) { const t = a0 + (k / seg) * TAU; cs.push(Math.cos(t)); sn.push(Math.sin(t)); }
  for (let i = 0; i < n - 1; i++) {
    const [r0, x0] = prof[i], [r1, x1] = prof[i + 1];
    const na = nAt(i, 0), nb = nAt(i, 1);
    for (let k = 0; k < seg; k++) {
      let a = typeof att === 'function' ? att(i, k) : att[i];
      if (!a) continue;
      if (Array.isArray(a)) a = [a[0], a[1], a[1], a[0]];
      const c0 = cs[k], s0 = sn[k], c1 = cs[k + 1], s1 = sn[k + 1];
      quadN(B,
        [[x0, r0 * c0, r0 * s0], [x1, r1 * c0, r1 * s0], [x1, r1 * c1, r1 * s1], [x0, r0 * c1, r0 * s1]],
        [[na[1], na[0] * c0, na[0] * s0], [nb[1], nb[0] * c0, nb[0] * s0], [nb[1], nb[0] * c1, nb[0] * s1], [na[1], na[0] * c1, na[0] * s1]], a);
    }
  }
}

// דיסקה שטוחה (מניפה) בגובה x, פונה ל-sgn·x
function fan(B, x, rho, seg, a, sgn = 1, a0 = 0) {
  const n = [sgn, 0, 0];
  for (let k = 0; k < seg; k++) {
    const t0 = a0 + (k / seg) * TAU, t1 = a0 + ((k + 1) / seg) * TAU;
    triN(B, [[x, 0, 0], P3(x, rho, t0), P3(x, rho, t1)], [n, n, n], a, 0, 1, 2);
  }
}

// מנסרה משושה לאורך x (אום): מרכז ב-(ρ, ang), מ-x0 עד x1
function nut(B, rho, ang, rn, x0, x1, a, sides = 6) {
  const c = P3(0, rho, ang);
  const pts = [];
  for (let k = 0; k < sides; k++) {
    const t = (k / sides) * TAU + 0.3;
    pts.push([c[1] + rn * Math.cos(t), c[2] + rn * Math.sin(t)]);
  }
  for (let k = 0; k < sides; k++) {
    const p = pts[k], q = pts[(k + 1) % sides];
    const mid = [0, (p[0] + q[0]) / 2 - c[1], (p[1] + q[1]) / 2 - c[2]];
    quadF(B, [[x0, p[0], p[1]], [x1, p[0], p[1]], [x1, q[0], q[1]], [x0, q[0], q[1]]], a, mid);
  }
  // הראש: משושה שטוח, הנורמלים בשוליים נוטים מעט החוצה (נראה מעוגל)
  const nn = pts.map((p) => norm([1, (p[0] - c[1]) * 0.6 / rn, (p[1] - c[2]) * 0.6 / rn]));
  const tp = pts.map((p) => [x1, p[0], p[1]]);
  for (const [i, j, k] of [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5]]) triN(B, [tp[i], tp[j], tp[k]], [nn[i], nn[j], nn[k]], a, 0, 1, 2);
}

// חישור: רצועה של חתכים מהטבור אל השפה. כל חתך: { phi, rho, x, w } (w — חצי רוחב הפנים, במטרים).
// הפנים (top) עם נורמלים חלקים לאורך הקעירות; שתי דפנות משופעות (th — העומק, bev — התרחבות הבסיס).
function spoke(B, secs, th, bev, aTop, aSide, flatTop, topOnly = false) {
  const S = secs.map((s) => {
    const al = s.w / s.rho, ab = (s.w + bev) / s.rho;
    return {
      tl: P3(s.x, s.rho, s.phi - al), tr: P3(s.x, s.rho, s.phi + al),
      bl: P3(s.x - th, s.rho, s.phi - ab), br: P3(s.x - th, s.rho, s.phi + ab),
      tg: [0, -Math.sin(s.phi), Math.cos(s.phi)], // הכיוון המשיקי (+phi)
    };
  });
  // נורמל הפנים בכל חתך — ממוצע של שני המקטעים הסמוכים
  const fn = [];
  for (let i = 0; i < S.length - 1; i++) fn.push(faceN(S[i].tl, S[i].tr, S[i + 1].tr, [1, 0, 0]));
  const vn = S.map((_, i) => norm(i === 0 ? fn[0] : i === S.length - 1 ? fn[fn.length - 1] : [fn[i - 1][0] + fn[i][0], fn[i - 1][1] + fn[i][1], fn[i - 1][2] + fn[i][2]]));
  const edge = (n, tg, sgn) => (flatTop ? n : norm([n[0] + tg[0] * 0.35 * sgn, n[1] + tg[1] * 0.35 * sgn, n[2] + tg[2] * 0.35 * sgn]));
  for (let i = 0; i < S.length - 1; i++) {
    const A = S[i], C = S[i + 1];
    quadN(B, [A.tl, A.tr, C.tr, C.tl], [edge(vn[i], A.tg, -1), edge(vn[i], A.tg, 1), edge(vn[i + 1], C.tg, 1), edge(vn[i + 1], C.tg, -1)], aTop);
    if (topOnly) continue;
    quadF(B, [A.bl, A.tl, C.tl, C.bl], aSide, sub(A.tl, A.tr));
    quadF(B, [A.tr, A.br, C.br, C.tr], aSide, sub(A.tr, A.tl));
  }
}

// ---------- הצמיג ----------
// הפרופיל מהחרוז הפנימי (‎-x) דרך הסוליה אל החרוז החיצוני (‎+x); הנורמל — לצד "השמאלי" של כיוון ההתקדמות = החוצה
function tyre(B, r, rimR, h, xl, T, seg, lv) {
  const sw = r - rimR;
  const sh = Math.min(sw * (T.sq ? 0.26 : 0.34), T.sq ? 0.034 : 0.045);
  const te = T.te * h;
  const P = [], A = [], hard = new Set();
  const add = (rho, x, a, hd) => { if (hd) hard.add(P.length); P.push([rho, x]); A.push(a); };
  if (lv === 0) {
    // הצד הפנימי (פונה אל הרכב — פשוט: חרוז → בליטה → קצה הסוליה, הכתף מעוגלת בנורמלים)
    add(rimR - 0.006, -0.8 * h, RUB.side);
    add(rimR + sw * 0.48, -h, RUB.tread);
    add(r, -te, RUB.tread);
    if (T.lugs) {
      // צמיג שטח: הסוליה — שלוש רצועות של גושים מתחלפים (בצבע; הגושים הבולטים — בכתף)
      add(r, -0.3 * te, RUB.tread);
      add(r, 0.3 * te, RUB.tread);
    } else {
      // הסוליה: שני חריצים היקפיים — רצועות כהות (בלי דפנות: אין סדקים בין הרצועות)
      const gx = T.gx * h, gw = T.gw * h;
      add(r, -gx - gw, RUB.groove);
      add(r, -gx + gw, RUB.tread);
      add(r, gx - gw, RUB.groove);
      add(r, gx + gw, RUB.tread);
    }
    // הצד החיצוני: כתף (מעוגלת בנורמלים), פס הכיתוב (בולט מעט), הבליטה המרבית, מגן השפה, והחרוז — מאחורי שפת החישוק
    add(r, te, RUB.tread);
    add(r - sh, 0.97 * h, RUB.side);
    add(rimR + sw * 0.74, h * 1.0, RUB.band, true);
    add(rimR + sw * 0.46, h * 1.012, RUB.side, true);
    add(rimR + 0.012, xl + 0.003, RUB.side);
    add(rimR - 0.004, xl - 0.02, RUB.side);
  } else if (lv === 1) {
    add(rimR - 0.004, -0.8 * h, RUB.side);
    add(rimR + sw * 0.5, -h, RUB.tread);
    add(r, -te, RUB.tread);
    add(r, te, RUB.side);
    add(rimR + sw * 0.5, h, RUB.side);
    add(rimR - 0.004, xl - 0.012, RUB.side);
  } else {
    add(rimR - 0.004, -0.85 * h, RUB.tread);
    add(r, -0.7 * h, RUB.tread);
    add(r, 0.7 * h, RUB.side);
    add(rimR - 0.004, xl - 0.008, RUB.side);
  }
  // הסוליה של צמיג השטח: גושים מתחלפים (צבע) — רק ברמה המלאה
  const att = T.lugs && lv === 0 ? (i, k) => (i >= 2 && i <= 4 && (k + (i === 3 ? 1 : 0)) % 2 ? RUB.groove : A[i]) : A;
  lathe(B, P, seg, att, hard, T.lugs ? Math.PI / seg : 0);
  if (T.lugs && lv === 0) shoulderLugs(B, r, h, te, sh, sw, T.lugs);
}

// גושי שטח בכתף החיצונית: גוש קצר וגוש ארוך לסירוגין, בולטים מעט מעל הכתף והדופן (הצד הפנימי — בצבע בלבד)
function shoulderLugs(B, r, h, te, sh, sw, n) {
  const up = 0.009, sg = 1;
  for (let k = 0; k < n; k++) {
    const ang = ((k + 0.5) / n) * TAU;
    const long = k % 2 === 0;
    const al = (0.42 * TAU) / n / 2; // חצי הרוחב הזוויתי
    const xIn = sg * te * (long ? 0.55 : 0.75), xEdge = sg * (te + (h - te) * 0.55), xSide = sg * (h * 0.99 + up * 0.4);
    const rTop = r + up * 0.55, rEdge = r - sh * 0.35 + up * 0.3, rLow = r - sh - sw * (long ? 0.22 : 0.13);
    const a0 = ang - al, a1 = ang + al;
    // הפנים העליונות (על הסוליה), השיפוע בכתף, והפנים בדופן
    const mid = P3(0, 1, ang);
    quadF(B, [P3(xIn, rTop - 0.003, a0), P3(xEdge, rTop, a0), P3(xEdge, rTop, a1), P3(xIn, rTop - 0.003, a1)], RUB.lug, mid);
    quadF(B, [P3(xEdge, rTop, a0), P3(xSide, rEdge, a0), P3(xSide, rEdge, a1), P3(xEdge, rTop, a1)], RUB.lug, [sg, mid[1], mid[2]]);
    quadF(B, [P3(xSide, rEdge, a0), P3(xSide * 0.985, rLow, a0), P3(xSide * 0.985, rLow, a1), P3(xSide, rEdge, a1)], RUB.lug, [sg, 0, 0]);
    // הקצוות (המשיקיים) של הכתף — יורדים אל תוך הגומי
    for (const [aa, s2] of [[a0, -1], [a1, 1]]) {
      const tg = [0, -Math.sin(aa) * s2, Math.cos(aa) * s2];
      quadF(B, [P3(xEdge, rTop, aa), P3(xSide, rEdge, aa), P3(sg * h * 0.96, r - sh - 0.004, aa), P3(xEdge, r - sh * 0.3 - 0.006, aa)], RUB.groove, tg);
    }
  }
}

// ---------- החישוק ----------
// השפה והתוף: מאחורי השפה (בתוך הצמיג) → קצה השפה → פני השפה → ירידה אל התוף → התוף הפנימי (כהה) עד הגב
function rimLathe(B, rimR, xl, h, lipA, seg, lv) {
  if (lv === 0) {
    const P = [[rimR + 0.008, xl - 0.008], [rimR + 0.003, xl + 0.004], [rimR - 0.015, xl + 0.003], [rimR - 0.034, -0.72 * h]];
    lathe(B, P, seg, [lipA, lipA, [lipA, MET.barrel]], new Set([2]));
  } else if (lv === 1) {
    const P = [[rimR + 0.005, xl], [rimR - 0.016, xl + 0.003], [rimR - 0.03, xl - 0.04]];
    lathe(B, P, seg, [lipA, MET.barrel], new Set([1]));
  } else {
    lathe(B, [[rimR + 0.004, xl], [rimR - 0.016, xl + 0.002]], seg, [lipA]);
  }
}

// דיסק הבלם (מסתובב עם הגלגל — נכון), "הכובע" שלו, ומגן האבק הכהה מאחור
function brake(B, rimR, f, xd, h, seg, vents = true) {
  const rd = rimR * f, ri = rd * 0.56;
  // פני החיכוך + השפה עם פתחי האוורור (קטעים כהים לסירוגין)
  lathe(B, [[rd - 0.004, xd], [ri, xd]], seg, [MET.disc]);
  if (vents) lathe(B, [[rd, xd - 0.03], [rd - 0.004, xd]], seg, (i, k) => (k % 2 ? MET.vent : MET.discEdge));
  // מגן האבק
  fan(B, -0.55 * h, rimR - 0.03, Math.max(10, seg >> 1), MET.shield, 1);
}

// הטבור והמכסה: דופן הטבור → פני הטבור (עם האומים) → חריץ → המכסה (כיפה חלקה, בלי סמל)
function hub(B, hubR, capR, xh, st, seg, lv) {
  const cap = st.cap || FIN.black, ring = st.ring || FIN.black, face = st.face || st.lipF;
  if (lv === 0) {
    // פני הטבור (עם שיפוע בקצה), טבעת דקה, ומכסה שטוח וקמור מעט
    const P = [[hubR, xh - 0.006], [capR + 0.005, xh + 0.002], [capR, xh + 0.009], [0, xh + 0.013]];
    lathe(B, P, seg, [face, ring, cap], new Set([1, 2]));
  } else {
    lathe(B, [[hubR, xh - 0.01], [capR, xh + 0.004], [0, xh + 0.016]], seg, [face, cap], new Set([1]));
  }
}

// ---------- החישורים לפי הסגנון ----------
function spokes(B, st, rimR, xl, xh, hubR, lv) {
  const sp = st.sp, n = sp.n;
  const rIn = rimR - 0.016; // הקצה הפנימי של פני השפה
  const r0 = hubR - 0.004;
  const depth = xl - xh;
  // הקעירות: x(t) — שטוח ליד הטבור, יורד אל השפה (קערה)
  const xAt = (t) => xh - 0.003 + (depth + 0.003) * Math.pow(t, 1.7);
  const rAt = (t) => r0 + (rIn - r0) * t;
  const ts = lv === 0 ? (n > 6 || sp.kind !== 'single' ? [0, 0.45, 1] : [0, 0.3, 0.62, 1]) : [0, 1];
  const th = lv === 0 ? sp.th : 0.012, bev = lv === 0 ? sp.th * 0.35 : 0;
  const top = st.face, side = lv === 0 ? st.side : st.face;
  const mk = (phi, t, w) => ({ phi, rho: rAt(t), x: lv === 0 ? xAt(t) : xh + (xl - 0.01 - xh) * t, w });
  for (let k = 0; k < n; k++) {
    const phi = (k / n) * TAU;
    if (sp.kind === 'single') {
      spoke(B, ts.map((t) => mk(phi, t, rimR * (sp.wH + (sp.wL - sp.wH) * t))), th, bev, top, side, st.flatTop, lv > 0);
    } else if (sp.kind === 'twin') {
      // זוג חישורים: צמודים בטבור, נפרדים אל השפה
      for (const sg of [-1, 1]) {
        spoke(B, ts.map((t) => { const rho = rAt(t); const off = (rimR * (0.02 + sp.gap * t)) / rho; return mk(phi + sg * off, t, rimR * (sp.wH + (sp.wL - sp.wH) * t)); }), th, bev, top, side, st.flatTop, lv > 0);
      }
    } else if (sp.kind === 'y') {
      // חישור Y: גזע מהטבור עד ~40%, ומשם שני ענפים אל השפה
      const tt = [0, 0.44];
      spoke(B, tt.map((t) => mk(phi, t, rimR * sp.wH * (1 - 0.15 * t))), th, bev, top, side, st.flatTop, lv > 0);
      const tb = lv === 0 ? [0.38, 0.68, 1] : [0.38, 1];
      for (const sg of [-1, 1]) {
        spoke(B, tb.map((t) => { const rho = rAt(t); const u = (t - 0.38) / 0.62; const off = (rimR * sp.gap * Math.pow(u, 0.8)) / rho; return mk(phi + sg * off, t, rimR * sp.wL * (0.9 + 0.2 * u)); }), th, bev, top, side, st.flatTop, lv > 0);
      }
    }
  }
}

// ---------- חישוקי "דיסק" (בלי חישורים) ----------
function cover(B, st, r, rimR, xl, h, seg, lv) {
  const kind = st.cover;
  const rIn = rimR - 0.016;
  if (kind === 'aero') {
    // כיסוי אוויר של חשמלית: דיסקה כמעט שטוחה (קמורה מעט), טבעת בהירה, ולהבים מעוקלים בהירים ("טורבינה")
    const xf = xl - 0.006;
    if (lv === 2) { lathe(B, [[rIn, xl - 0.004], [rIn * 0.5, xf + 0.006], [0, xf + 0.01]], 10, [FIN.aero, FIN.aeroL]); return; }
    lathe(B, [[rIn, xl - 0.004], [rIn * 0.86, xf], [rIn * 0.3, xf + 0.008], [0, xf + 0.01]], lv === 0 ? seg : 12, [FIN.aero, FIN.aero, FIN.aero]);
    const nb = 10, steps = lv === 0 ? 5 : 1;
    for (let k = 0; k < nb; k++) {
      const a0 = (k / nb) * TAU;
      const pts = [];
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const rho = rIn * (0.36 + 0.56 * t), ang = a0 + 0.55 * t * t, w = (rIn * (0.035 + 0.05 * t)) / rho;
        const x = xf + 0.008 * (1 - (rho / rIn) ** 2) + 0.0035;
        pts.push([P3(x, rho, ang - w), P3(x, rho, ang + w)]);
      }
      for (let s = 0; s < steps; s++) quadF(B, [pts[s][0], pts[s][1], pts[s + 1][1], pts[s + 1][0]], FIN.aeroL, [1, 0, 0]);
    }
    fan(B, xf + 0.014, rIn * 0.2, lv === 0 ? 14 : 8, FIN.aeroL, 1);
    return;
  }
  // פלדה מוטבעת: ירידה מהשפה → טבעת שטוחה (עם חורים) → מדרגה מורמת → אזור הטבור
  const paint = kind === 'steel' ? FIN.white : kind === 'van' ? FIN.steel : FIN.truck;
  const paintD = kind === 'steel' ? FIN.whiteD : kind === 'van' ? FIN.steelD : FIN.truckD;
  const big = kind === 'truck' || kind === 'bus';
  const xr = xl - (big ? 0.07 : 0.045); // עומק הטבעת
  const rr0 = rIn - 0.012, rr1 = rimR * (big ? 0.52 : 0.6);
  const xc = xr + (big ? 0.03 : 0.022); // המרכז המורם
  const rc = rimR * (big ? 0.42 : 0.5);
  if (lv === 0) {
    lathe(B, [[rIn, xl + 0.003], [rr0 - 0.01, xr], [rr1 + 0.01, xr], [rc, xc], [rc * 0.6, xc]], seg,
      [paintD, paint, paint, paint], new Set([1, 2, 3]));
  } else if (lv === 1) {
    lathe(B, [[rIn, xl + 0.003], [rr0, xr], [rr1, xr], [rc, xc], [rc * 0.6, xc]], seg, [paintD, paint, paint, paint], new Set([1, 2]));
  } else {
    // רחוק: קערה אחת בגוון החישוק, והמרכז (כרום בפלדה הקלאסית)
    const ca = kind === 'steel' || kind === 'bus' ? MET.chrome : paintD;
    lathe(B, [[rIn, xl + 0.003], [rc, xc], [0, xc + 0.02]], 10, [paint, ca], new Set([1]));
    return;
  }
  // חורים (אוורור / ידיות): אליפסות כהות על הטבעת
  const nh = kind === 'truck' ? 10 : kind === 'bus' ? 8 : kind === 'van' ? 8 : 6;
  const rh = (rr0 + rr1) / 2, hw = (rr0 - rr1) * (big ? 0.36 : 0.34), ha = (TAU / nh) * (big ? 0.2 : 0.26);
  const hs = lv === 0 ? 6 : 4;
  for (let k = 0; k < nh; k++) {
    const ang = ((k + 0.5) / nh) * TAU;
    const P = [];
    for (let s = 0; s < hs; s++) { const t = (s / hs) * TAU; P.push(P3(xr + 0.0015, rh + Math.cos(t) * hw, ang + Math.sin(t) * ha)); }
    for (let s = 1; s < hs - 1; s++) triF(B, P[0], P[s], P[s + 1], MET.hole, [1, 0, 0]);
  }
  const lugs = st.lugs;
  const rl = rc * (big ? 0.78 : 0.7), rn = Math.min(0.016, Math.max(0.009, rimR * 0.05));
  if (kind === 'steel') {
    // צלחת כרום ("dog dish") מכסה את כל המרכז
    const R = rimR * 0.6;
    if (lv === 0) lathe(B, [[R + 0.002, xc - 0.004], [R, xc + 0.006], [R * 0.82, xc + 0.03], [R * 0.45, xc + 0.045], [0, xc + 0.048]], seg, [MET.chrome, MET.chrome, MET.chrome, MET.chrome], new Set([1]));
    else lathe(B, [[R, xc + 0.004], [R * 0.7, xc + 0.034], [0, xc + 0.046]], 12, [MET.chrome, MET.chrome]);
    return;
  }
  if (kind === 'bus') {
    // כיסוי טבור מבריק (כיפה) מעל האומים
    const R = rc * 0.98;
    if (lv === 0) lathe(B, [[R, xc], [R * 0.96, xc + 0.03], [R * 0.6, xc + 0.075], [R * 0.3, xc + 0.085], [0, xc + 0.088]], 20, [MET.chrome, MET.chrome, MET.chrome, MET.chrome], new Set([1]));
    else lathe(B, [[R, xc], [R * 0.6, xc + 0.07], [0, xc + 0.085]], 10, [MET.chrome, MET.chrome]);
    return;
  }
  // van / truck: אומים חשופים סביב טבור מרכזי
  if (lv === 0) for (let k = 0; k < lugs; k++) nut(B, rl, (k / lugs) * TAU, rn, xc - 0.004, xc + rn * 1.3, MET.nut);
  else for (let k = 0; k < lugs; k++) { const c = P3(xc + 0.006, rl, (k / lugs) * TAU); triF(B, [c[0], c[1] - rn, c[2] - rn], [c[0], c[1] + rn, c[2]], [c[0], c[1] - rn, c[2] + rn], MET.nut, [1, 0, 0]); }
  if (kind === 'truck') {
    // הטבור הבולט (כמו גלגל קדמי של משאית)
    const R = rl - rn * 1.6;
    if (lv === 0) lathe(B, [[R, xc], [R, xc + 0.05], [0, xc + 0.062]], 12, [MET.hat, FIN.truckD], new Set([1]));
    else lathe(B, [[R, xc], [R * 0.8, xc + 0.06], [0, xc + 0.065]], 8, [MET.hat, FIN.truckD]);
  } else {
    // ואן: מכסה מרכזי שחור קטן
    const R = rl - rn * 1.5;
    lathe(B, [[R, xc], [R * 0.9, xc + 0.012], [0, xc + 0.016]], lv === 0 ? 12 : 8, [FIN.black, FIN.black]);
  }
}

// ---------- הכניסה ----------
const PAIRS = new Map(); // "r:tw:style" → { l0, l1 }

function make(r, tw, sty, lv) {
  const st = ST[sty];
  const T = TY[st.tyre];
  const B = new GeoBuilder();
  const h = tw / 2;
  const rimR = r * st.ar;
  const xl = h * st.lip; // פני השפה
  // מספר הקטעים: מספיק לצללית (הנורמלים אנליטיים, כך שההצללה חלקה), וכפולה של מספר החישורים
  const n = st.sp ? st.sp.n : 5;
  const seg0 = n === 6 ? 18 : 20;
  const seg = lv === 0 ? seg0 : lv === 1 ? 12 : 10;
  tyre(B, r, rimR, h, xl, T, lv === 0 ? (T.lugs ? 18 : 20) : seg, lv);
  rimLathe(B, rimR, xl, h, st.lipF, lv === 0 ? seg0 : lv === 1 ? 12 : 10, lv);
  if (st.cover) {
    cover(B, st, r, rimR, xl, h, lv === 0 ? seg0 : 12, lv);
  } else {
    // הטבור שקוע בעומק הקעירות; האומים על פני הטבור
    const hubR = rimR * (st.hub || 0.38), capR = hubR * 0.42;
    const xh = xl - rimR * st.sp.dep;
    if (lv === 2) {
      // רחוק: פני החישוק כקערה בגוון החישוק עם מרכז כהה
      lathe(B, [[rimR - 0.016, xl], [hubR, xh + 0.01], [0, xh + 0.016]], 10, [st.side, st.cap || FIN.black]);
    } else {
      // מאחורי החישורים: הדיסק (L0) או רקע כהה (L1)
      if (st.noDisc) void 0; // אופניים: שקוף בין החישורים
      else if (lv === 0) brake(B, rimR, st.disc, xh - 0.045, h, seg0, st.sp.n < 10);
      else fan(B, xh - 0.03, rimR - 0.02, 10, MET.discEdge, 1);
      spokes(B, st, rimR, xl, xh, hubR, lv);
      hub(B, hubR, capR, xh, st, lv === 0 ? 12 : 10, lv);
      if (lv === 0) {
        const rn = Math.min(0.013, Math.max(0.0085, rimR * 0.045)), rl = (hubR + capR) / 2 + 0.002;
        // האומים בין החישורים (בכיסים)
        for (let k = 0; k < st.lugs; k++) nut(B, rl, ((k + 0.5) / st.lugs) * TAU, rn, xh - 0.002, xh + rn * 1.1, st.face === FIN.graph ? MET.nutDark : MET.nut);
      }
    }
  }
  const g = B.build('detail');
  g.userData.tcLv = lv;
  return g;
}

export function buildWheel(r, tw, style, lod, info) {
  void info; // הגאומטריה תלויה רק ב-(r, tw, style, lod) — היא משותפת בין דגמים
  let sty = ALIAS[style] || style;
  if (!ST[sty]) sty = 'alloy';
  const lv = !lod ? 0 : lod === 1 ? 1 : 2;
  if (lv === 2) return make(r, tw, sty, 2);
  const key = `${r.toFixed(4)}:${tw}:${sty}`;
  let e = PAIRS.get(key);
  if (!e) { e = { l0: null, l1: null }; PAIRS.set(key, e); }
  if (!e.l1) e.l1 = make(r, tw, sty, 1);
  if (lv === 1) return e.l1;
  if (!e.l0) {
    e.l0 = make(r, tw, sty, 0);
    e.l0.userData.tcAlt = e.l1;
    e.l1.userData.tcAlt = e.l0;
  }
  return e.l0;
}

// לבדיקות ולאולם התצוגה: שמות הסגנונות
export const WHEEL_STYLES = Object.keys(ST);
