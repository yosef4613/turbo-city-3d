// בתי הכנסת בשכונות והישיבה מבחוץ (r8-shuls). הכול בגאומטריה של אריחי העיר ובחומר שלה (אפס קריאות ציור ואפס תוכניות נוספות), והשלטים באטלס של העיר.
// קשתות, ויטראז', כרכובים ושיניות — ערכת האבן של בית הכנסת הגדול (synagogue/kit.js), על הצירים של כל מגרש: v = x (ימינה כשמסתכלים פנימה), s = ‎-d (החוצה).
// קובץ משלו (shuls-out), city/index.js טוען אותו לפני הבנייה, ו-landmarks.js קורא לו. המידות: shared/shuls.js.
import * as THREE from 'three';
import { col } from '../geo.js';
import { K } from '../materials.js';
import { LAMP_SODIUM, LAMP_LED } from '../lamps.js';
import { Kit, ST } from '../synagogue/kit.js';
import { PADS } from '../../../shared/pads.js';
import { SHULS, toWorld, floorY, star, menorah } from '../../../shared/shuls.js';
import { drawView } from './entrance_view.js';

const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif', GOLD = col('#E2A936');
/** ערכת האבן על הצירים של מגרש אחד */
class SiteKit extends Kit {
  constructor(g, s, Y) { super(g); this.site = s; this.Y = Y; this.gold = GOLD; }
  nl(p) { const h = p[1] - this.Y; return h < -0.05 ? 0.25 : 0.42 * Math.exp(-h / 4.5) + 0.1; }
  _v(p, n, c, ao, nl, f0, f1, k, ex) {
    const { O, U, V } = this.site; if (ex === ST.glass) f0 += 0.31; // שלוש עמודות של שמשות — בלי פס אנכי יחיד באמצע
    this.g.v(O[0] + U[0] * p[0] - V[0] * p[2], p[1], O[1] + U[1] * p[0] - V[1] * p[2], U[0] * n[0] - V[0] * n[2], n[1], U[1] * n[0] - V[1] * n[2], c[0] * ao, c[1] * ao, c[2] * ao, f0, f1, k, this.seed, 1 + nl, ex);
  }
  /** משטח סיבוב (כיפה): prof = [[רדיוס, y]…] מלמטה למעלה */
  lathe(v, s, prof, seg, o) {
    for (let j = 0; j + 1 < prof.length; j++) {
      const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], nv = (i) => { const q = prof[Math.max(0, i - 1)], w = prof[Math.min(prof.length - 1, i + 1)], a = w[1] - q[1], b = q[0] - w[0], l = Math.hypot(a, b) || 1; return [a / l, b / l]; }, n0 = nv(j), n1 = nv(j + 1);
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2, rib = o.rib && i % o.rib === 0 ? 0.86 : 1;
        const P = (t, r, y, n, ao) => this._v([v + Math.cos(t) * r, y, s + Math.sin(t) * r], [Math.cos(t) * n[0], n[1], Math.sin(t) * n[0]], o.col, ao * rib, this.nl([0, y, 0]) * 0.8, t * 3, y - this.Y, o.k ?? K.ASHLAR, o.ex ?? ST.smooth);
        const A = 0.88 + 0.16 * (j / prof.length), C = 0.88 + 0.16 * ((j + 1) / prof.length);
        P(a, r0, y0, n0, A); P(b, r1, y1, n1, C); P(b, r0, y0, n0, A); P(a, r0, y0, n0, A); P(a, r1, y1, n1, C); P(b, r1, y1, n1, C);
      }
    }
  }
}
/** הכדור והמגן דוד שבראש הכיפה */
function finial(k, v, s, y, r = 0.95) {
  k.cyl(v, s, y, y + 0.9, 0.16, 0.09, 7, { col: GOLD, ex: ST.gold, nl: 0.8 }); k.ball(v, y + 0.55, s, 0.3, 10, 6);
  const W = k.plane([v - 2, s], [v + 2, s]), c = y + 0.9 + r, o = { col: GOLD, ex: ST.gold, nl: 0.9 };
  for (const back of [0, 1]) { const Q = back ? k.plane([v + 2, s], [v - 2, s]) : W; for (let q = 0; q < 2; q++) for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + q * Math.PI + (i * Math.PI * 2) / 3, b = a + (Math.PI * 2) / 3; k.bar(Q, 2 + Math.cos(a) * r, c + Math.sin(a) * r, 2 + Math.cos(b) * r, c + Math.sin(b) * r, r * 0.1, 0.06, 0, o); } }
}
const nameDraw = (text, bg, fg, frame) => (g, w, h) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = frame; g.lineWidth = h * 0.045; g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
  g.strokeStyle = fg; for (const x of [h * 0.55, w - h * 0.55]) star(g, x, h * 0.5, h * 0.22, h * 0.035);
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg; let fs = h * 0.56; g.font = `800 ${fs}px ${FONT}`; const max = w - h * 1.9, t = g.measureText(text).width; if (t > max) { fs *= max / t; g.font = `800 ${fs}px ${FONT}`; } g.fillText(text, w / 2, h * 0.53);
};

/** מה שעוצר רכב (vehicles.addStatic) מעבר לבניינים שברשימת העולם. נרשם ב-shuls.place.js */
export const STATICS = [];
export function buildShuls(world, T) {
  STATICS.length = 0; const done = [];
  for (const s of SHULS) if ((world.poi || []).some((p) => p.id === s.id)) { BUILD[s.key](common(s, T)); done.push(s.id); }
  return done;
}

// ---------- הכלים המשותפים לכל מגרש ----------
function common(s, T) {
  const { env, board, upQ } = T, gh = env.H, [cx, cz] = toWorld(s, 0, 2), Y = floorY(s, gh), g = env.geo(cx, cz, 'walls'), gr = env.geo(cx, cz, 'ground'), k = new SiteKit(g, s, Y);
  const XZ = (v, q) => toWorld(s, v, -q), H = (v, q) => gh(...XZ(v, q)), a0 = XZ(0, 0), a1 = XZ(1, 0), ang = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]);
  const C = {
    s, T, env, g, gr, k, Y, H, XZ, ang, low: Y - 2.2,
    box(v, q, y, w, dp, h, c, par = [K.PLAIN, 0, 3, 0], opt) { const p = XZ(v, q); g.box(p[0], y, p[1], w, dp, h, ang, col(c), par, opt); },
    /** התנגשות של מלבן [v0, v1, s0, s1]; st — עוצר גם רכב (כשאינו בניין של העולם) */
    solid(r, y0, y1, id, st = true) { const R = [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]].map((p) => XZ(...p)), xs = R.map((p) => p[0]), zs = R.map((p) => p[1]); env.addCollider({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), h: y1 - y0, id, y0, y1, exact: true }, R); if (st) STATICS.push({ id: 'shul:' + s.key + ':' + STATICS.length, h: y1 - y0, base: y0, pts: R }); },
    /** ריצוף שצמוד לקרקע (lift) */
    pave(v0, v1, q0, q1, lift, c, par = [K.STONE, 0, 3, 9], st = 2.6) { const n = Math.max(1, Math.round((v1 - v0) / st)), m = Math.max(1, Math.round((q1 - q0) / st)), P = (v, q) => { const p = XZ(v, q); return [p[0], gh(p[0], p[1]) + lift, p[1]]; }; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = v0 + ((v1 - v0) * i) / n, b = v0 + ((v1 - v0) * (i + 1)) / n, e = q0 + ((q1 - q0) * j) / m, f = q0 + ((q1 - q0) * (j + 1)) / m; upQ(gr, P(a, e), P(b, e), P(b, f), P(a, f), col(c), par, 1); } },
    /** משטח ישר בגובה הרצפה לפני הדלת, עם מדרגה נמוכה סביבו, והכף של יוסף עליו */
    stoop(v0, v1, q1, c) { const o = { col: col(c), ex: ST.smooth }; k.box(v0, v1, 0, q1, Y - 0.9, Y, o); k.box(v0 - 0.35, v1 + 0.35, 0, q1 + 0.35, Y - 0.9, Y - 0.09, o); const c0 = XZ(0, 0), r = XZ(1, 0), f = XZ(0, 1); PADS.add({ fr: { cx: c0[0], cz: c0[1], r: [r[0] - c0[0], r[1] - c0[1]], f: [f[0] - c0[0], f[1] - c0[1]], p: XZ }, u0: v0, v0: 0, u1: v1, v1: q1, nu: 1, nv: 1, lift: 0, y: Y }); },
    /** שלט / ציור על מישור שפונה החוצה (dir 1) או הצידה: מרכז (v, q), תחתית y */
    sign(px, py, draw, w, h, v, q, y, em = [0.12, 0.6], nrm = [0, 1]) { if (!board) return; const p = XZ(v, q), f = XZ(v + nrm[0], q + nrm[1]); board.add(board.cell(px, py, draw, px), new THREE.PlaneGeometry(w, h), p[0], y + h / 2, p[1], Math.atan2(f[0] - p[0], f[1] - p[1]), em); },
    /** מה שמאחורי דלת: הפנים המצוירות (עד שהצילום האמיתי מוכן), וכנפי עץ פתוחות אל הקירות */
    door(v, w, h, dep, wood = '#7a4a2a') {
      C.sign(384, Math.round((384 * h) / w), (x, a, b) => drawView(x, a, b, 'lobby'), w, h, v, -dep + 0.03, Y, [0.3, 0.55]);
      for (const m of [-1, 1]) { C.box(v + m * (w / 2 - 0.04), -dep / 2, Y, 0.08, dep - 0.04, h, wood); for (const y of [0.25, 1.35]) C.box(v + m * (w / 2 - 0.095), -dep / 2, Y + y, 0.04, dep - 0.24, 0.85, '#5d3720'); }
      k.quad([v - w / 2, Y + 0.012, -dep], [v + w / 2, Y + 0.012, -dep], [v + w / 2, Y + 0.012, 0.1], [v - w / 2, Y + 0.012, 0.1], { col: col('#cdbd9c'), ex: ST.smooth, out: [0, 1, 0] });
      env.spots && env.spots.push([...XZ(v, 1.2), 7, 0xffdda0, s.key === 'yeshiva' ? 0.2 : 0.35, LAMP_SODIUM, Y + 3.2]);
    },
    lantern(v, q, y) { C.box(v, q, y, 0.22, 0.22, 0.34, '#ffd89a', [K.LAMP, 0, 3, 0]); C.box(v, q, y + 0.34, 0.32, 0.32, 0.07, '#2d2822'); C.box(v, q, y - 0.05, 0.28, 0.28, 0.05, '#2d2822'); },
    post(v, q, h = 3.6) { const p = XZ(v, q), y = gh(p[0], p[1]); g.cyl(p[0], y - 0.2, p[1], 0.09, 0.055, h + 0.2, 8, col('#2d2822'), [K.PLAIN, 0, 3, 0]); C.lantern(v, q, y + h); env.spots && env.spots.push([p[0], p[1], 11, 0xffe2b0, 0.55, LAMP_LED, h]); C.solid([v - 0.12, v + 0.12, q - 0.12, q + 0.12], y - 0.3, y + h, 'shul:post'); },
    bench(v, q, w = 1.9, along = true) { const y = H(v, q) + 0.08; for (const m of [-1, 1]) C.box(v + (along ? m * (w / 2 - 0.2) : 0), q + (along ? 0 : m * (w / 2 - 0.2)), y - 0.2, along ? 0.16 : 0.42, along ? 0.42 : 0.16, 0.62, '#d8c49a'); C.box(v, q, y + 0.42, along ? w : 0.5, along ? 0.5 : w, 0.08, '#6f4a2c'); C.solid(along ? [v - w / 2, v + w / 2, q - 0.25, q + 0.25] : [v - 0.25, v + 0.25, q - w / 2, q + w / 2], y - 0.3, y + 0.5, 'shul:bench'); },
    /** כד עם שיח */
    pot(v, q, c = '#b9774a') { const p = XZ(v, q), y = Math.max(gh(p[0], p[1]) + 0.1, 0); g.cyl(p[0], y, p[1], 0.26, 0.36, 0.55, 10, col(c), [K.PLAIN, 0, 3, 0], { topCol: col('#4a3626') }); g.cyl(p[0], y + 0.5, p[1], 0.2, 0.43, 0.32, 10, col('#3f6f36'), [K.PLAIN, 0, 3, 0], { noTop: true }); g.cyl(p[0], y + 0.82, p[1], 0.43, 0.3, 0.26, 10, col('#4f8a42'), [K.PLAIN, 0, 3, 0], { noTop: true }); g.cyl(p[0], y + 1.08, p[1], 0.3, 0.06, 0.13, 10, col('#5f9a4e'), [K.PLAIN, 0, 3, 0]); C.solid([v - 0.3, v + 0.3, q - 0.3, q + 0.3], y - 0.2, y + 1, 'shul:pot'); },
    /** חומה נמוכה מ-a ל-b */
    fence(a, b, h, c, t = 0.4, capC = '#e6d5ae') { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 5)), al = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]); for (let i = 0; i < n; i++) { const p = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n], q = [a[0] + ((b[0] - a[0]) * (i + 1)) / n, a[1] + ((b[1] - a[1]) * (i + 1)) / n], y = Math.max(H(...p), H(...q)), r = al ? [Math.min(p[0], q[0]), Math.max(p[0], q[0]), p[1] - t / 2, p[1] + t / 2] : [p[0] - t / 2, p[0] + t / 2, Math.min(p[1], q[1]), Math.max(p[1], q[1])]; k.box(...r, y - 0.9, y + h, { col: col(c), ex: ST.ashlar }); k.box(r[0] - 0.06, r[1] + 0.06, r[2] - 0.06, r[3] + 0.06, y + h, y + h + 0.12, { col: col(capC), ex: ST.smooth }); C.solid(r, y - 1, y + h + 0.1, 'shul:fence'); } },
  };
  return C;
}
const roofO = (c = '#b8ab92') => ({ col: col(c), k: K.ROOF, ex: 0, nl: 0.05, out: [0, 1, 0] });
const flatRoof = (k, r, y, c) => k.quad([r[0], y, r[2]], [r[1], y, r[2]], [r[1], y, r[3]], [r[0], y, r[3]], roofO(c));
/** ארבעת הקירות של גוף מלבני; ops: { S, N, E, W } — פתחים, u משמאל לימין כשמסתכלים מבחוץ */
function shell(k, r, y0, y1, ops, o) {
  const [a, b, c, d] = r, F = { S: [[a, d], [b, d]], E: [[b, d], [b, c]], N: [[b, c], [a, c]], W: [[a, c], [a, d]] }, W = {};
  for (const q in F) W[q] = k.wall(F[q][0], F[q][1], y0, y1, ops[q] || [], o); return W;
}
const plinth = (k, r, y0, y1, c) => k.skirt(r, [[0.14, y0], [0.14, y1 - 0.06, 1], [0.06, y1, 1.05], [0, y1, 1]], { col: col(c), ex: ST.smooth });

const BUILD = {
  // ---------- בשוק: שורת בתי אבן ישנה, צפופה. שתי קומות, חלונות קשת קטנים, כרכוב על זיזים, גג עם מעקה ושיניות נמוכות ----------
  market(C) {
    const { k, Y, s, env } = C, b = s.body, r = [b.x0, b.x1, -b.d1, 0], top = Y + b.h, st = { col: col('#D9BE8C'), ex: ST.ashlar, trimCol: col('#EBD8AE') }, Lt = { col: col('#EBD8AE'), ex: ST.smooth }, L = b.x1 - b.x0, m = L / 2;
    const up = [2.5, 5.6, 13.2, 16.3].map((u) => ({ u, w: 1.15, y0: Y + 5.1, ys: Y + 6.7, d: 0.32, trim: 0.26, trimOut: 0.12, key: false, seg: 8, noSill: true })), dn = [2.5, 5.6, 13.2, 16.3].map((u) => ({ u, w: 1.3, y0: Y + 1.35, ys: Y + 2.7, d: 0.34, trim: 0.28, trimOut: 0.13, key: false, seg: 8 }));
    const W = shell(k, r, C.low, top, { S: [...up, ...dn, { u: m, w: 2.5, y0: Y, ys: Y + 2.72, d: 0.6, trim: 0.42, trimOut: 0.2, key: false, fill: 'none', noSill: true, glow: 0.8, seg: 12 }], N: [4, 9, 14].map((u) => ({ u, w: 1.2, y0: Y + 5, ys: Y + 6.6, d: 0.3, seg: 8 })), E: [], W: [] }, st).S;
    // קשת הדלת: חצי עיגול ויטראז' מעל המשקוף
    const P = (u, y, d) => W.P(u, y, d), seg = 10; for (let i = 0; i < seg; i++) { const a = Math.PI * (1 - i / seg), q = Math.PI * (1 - (i + 1) / seg), e = 1.25; k.quad(P(m + Math.cos(a) * e, Y + 2.72 + Math.sin(a) * e, -0.5), P(m + Math.cos(q) * e, Y + 2.72 + Math.sin(q) * e, -0.5), P(m, Y + 2.72, -0.5), P(m, Y + 2.72, -0.5), { col: [1, 1, 1], ex: ST.glass, out: W.n, nl: 1, uv: [[Math.cos(a) * e, Math.sin(a) * e], [Math.cos(q) * e, Math.sin(q) * e], [0, 0], [0, 0]] }); }
    k.lump(W, m, Y + 2.62, 1.25, 0.14, -0.36, { col: col('#6d4527'), ex: ST.smooth }, -0.55);
    C.door(0, 2.5, 2.62, 0.55);
    // החלון העגול עם מגן הדוד, מעל השלט
    const ry = Y + 6.35; k.ring(W, m, ry, 0.98, 1.34, 0.2, 0, Lt, 20); for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, q = ((i + 1) / 20) * Math.PI * 2, e = 0.99; k.quad(P(m + Math.cos(a) * e, ry + Math.sin(a) * e, 0.03), P(m + Math.cos(q) * e, ry + Math.sin(q) * e, 0.03), P(m, ry, 0.03), P(m, ry, 0.03), { col: [1, 1, 1], ex: ST.glass, out: W.n, nl: 1, uv: [[Math.cos(a), Math.sin(a)], [Math.cos(q), Math.sin(q)], [0, 0], [0, 0]] }); }
    for (let q = 0; q < 2; q++) for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + q * Math.PI + (i * Math.PI * 2) / 3, e = a + (Math.PI * 2) / 3; k.bar(W, m + Math.cos(a) * 0.96, ry + Math.sin(a) * 0.96, m + Math.cos(e) * 0.96, ry + Math.sin(e) * 0.96, 0.06, 0.13, 0.03, Lt); }
    // רצועה בין הקומות, אומנות בפינות, כרכוב ומעקה
    for (const [a, e] of [[0, m - 2.1], [m + 2.1, L]]) k.lump(W, (a + e) / 2, Y + 4.25, (e - a) / 2, 0.26, 0.16, Lt);
    for (const u of [0.42, L - 0.42]) k.lump(W, u, C.low, 0.42, top - C.low - 0.7, 0.16, st);
    for (let i = 0; i < 17; i++) k.lump(W, 0.7 + (i * (L - 1.4)) / 16, top - 1.02, 0.13, 0.42, 0.26, Lt);
    k.skirt(r, [[0, top - 0.62, 0.6], [0.36, top - 0.54, 0.75], [0.36, top - 0.3, 1.06], [0.02, top - 0.24, 1.08]], Lt); plinth(k, r, C.low, Y + 0.75, '#BCA274');
    flatRoof(k, r, top - 0.28); k.parapet(r, 0.35, top - 0.3, top + 0.55, st); k.merlons([r[0], r[1], r[3] - 0.5, r[3]], top + 0.55, { w: 1.0, h: 0.46, t: 0.42, gap: 1.05, ball: 0, sides: 'S', o: { ...st, ex: ST.smooth } });
    // הצפיפות של השוק: ארובה, מחסן קטן ודוד על הגג
    k.box(-7.6, -4.4, -10.6, -7.2, top - 0.3, top + 2.1, st); flatRoof(k, [-7.7, -4.3, -10.7, -7.1], top + 2.12, '#a5482f'); C.box(5.4, -6, top - 0.3, 1.9, 1.0, 1.1, '#e9e6dc'); C.box(3.2, -9.5, top - 0.3, 0.6, 0.6, 1.7, '#c9ac78');
    C.sign(768, 128, nameDraw(s.name, '#4d2f1c', '#ffe2a6', '#c79a4a'), 4.5, 0.75, 0, 0.2, Y + 4.32);
    for (const v of [-2.3, 2.3]) { C.lantern(v, 0.42, Y + 2.55); C.box(v, 0.22, Y + 2.98, 0.06, 0.4, 0.06, '#2d2822'); }
    C.stoop(-1.9, 1.9, 0.75, '#cbb185'); C.bench(-6, 0.5, 2.2); C.pot(-3.1, 0.55); C.pot(3.1, 0.55); C.pot(6.7, 0.5, '#8f5a3a');
    C.solid([r[0], 3, r[2], 0], C.low, top, s.ids[0][0], false); C.solid([3, r[1], r[2], 0], C.low, top, s.ids[1][0], false); void env;
  },

  // ---------- הישן: אבן אפורה־דבש, חלונות קשת גבוהים, תוף וכיפת נחושת ירוקה, חצר קטנה בקצה הסמטה ----------
  old(C) {
    const { k, Y, s } = C, b = s.body, r = [b.x0, b.x1, -b.d1, 0], top = Y + b.h, st = { col: col('#D2BC93'), ex: ST.ashlar, trimCol: col('#E9DABB') }, Lt = { col: col('#E9DABB'), ex: ST.smooth }, L = b.x1 - b.x0, m = L / 2, cp = { col: col('#6FA596'), ex: ST.smooth, k: K.PLAIN, rib: 3 };
    const tall = (u) => ({ u, w: 1.7, y0: Y + 1.9, ys: Y + 5.1, d: 0.5, trim: 0.36, trimOut: 0.16, key: false, mull: 1, seg: 12, bars: [] }), side = [3.2, 9, 14.8].map(tall);
    const W = shell(k, r, C.low, top, { S: [tall(2.9), tall(L - 2.9), { u: m, w: 2.6, y0: Y, ys: Y + 2.72, d: 0.7, trim: 0.5, trimOut: 0.3, key: false, fill: 'none', noSill: true, glow: 0.8, seg: 14 }], E: side, W: side, N: [tall(3.2), tall(L - 3.2)] }, st), S = W.S, P = (u, y, d) => S.P(u, y, d);
    for (let i = 0; i < 12; i++) { const a = Math.PI * (1 - i / 12), q = Math.PI * (1 - (i + 1) / 12), e = 1.3; k.quad(P(m + Math.cos(a) * e, Y + 2.72 + Math.sin(a) * e, -0.6), P(m + Math.cos(q) * e, Y + 2.72 + Math.sin(q) * e, -0.6), P(m, Y + 2.72, -0.6), P(m, Y + 2.72, -0.6), { col: [1, 1, 1], ex: ST.glass, out: S.n, nl: 1, uv: [[Math.cos(a) * e, Math.sin(a) * e], [Math.cos(q) * e, Math.sin(q) * e], [0, 0], [0, 0]] }); }
    k.lump(S, m, Y + 2.62, 1.3, 0.14, -0.45, { col: col('#6d4527'), ex: ST.smooth }, -0.65); C.door(0, 2.6, 2.62, 0.65, '#6b4630');
    // הכניסה: שער בולט עם עמודים וכותרת מעוגלת
    for (const e of [-1, 1]) { k.cyl(e * 2.25, 0.62, Y, Y + 3.9, 0.24, 0.2, 12, { col: col('#EFE3C8'), ex: ST.smooth }); k.box(e * 2.25 - 0.36, e * 2.25 + 0.36, 0.26, 0.98, Y, Y + 0.3, Lt); k.box(e * 2.25 - 0.34, e * 2.25 + 0.34, 0.28, 0.96, Y + 3.85, Y + 4.15, Lt); }
    k.box(-2.75, 2.75, 0, 1.05, Y + 4.15, Y + 5.05, Lt); for (let i = 0; i < 10; i++) { const a = Math.PI * (1 - i / 10), q = Math.PI * (1 - (i + 1) / 10), X = (t) => Math.cos(t) * 2.75, Z = (t) => Y + 5.05 + Math.sin(t) * 1.35; for (const z of [1.0, 0.0]) if (z) k.quad([X(a), Y + 5.05, z], [X(q), Y + 5.05, z], [X(q), Z(q), z], [X(a), Z(a), z], { ...st, out: [0, 0, 1] }); k.quad([X(a), Z(a), 0], [X(a), Z(a), 1.05], [X(q), Z(q), 1.05], [X(q), Z(q), 0], { ...Lt, out: [Math.cos((a + q) / 2), 1, 0] }); }
    C.sign(320, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#b8862f'; menorah(g, w / 2, h * 0.97, h * 0.92, '#ffcf6a'); }, 1.35, 1.08, 0, 1.03, Y + 5.12, [0.1, 0.5]);
    C.sign(768, 128, nameDraw(s.name, '#24423d', '#ffe2a6', '#c79a4a'), 4.6, 0.76, 0, 1.08, Y + 4.22);
    for (const v of [r[0] + 0.5, r[1] - 0.5]) for (const q of [0]) { const u = v - r[0]; k.lump(S, u, C.low, 0.5, top - C.low - 0.6, 0.22, st); void q; }
    k.skirt(r, [[0, top - 0.75, 0.6], [0.24, top - 0.62, 0.8], [0.5, top - 0.38, 0.85], [0.5, top - 0.14, 1.08], [0.02, top - 0.06, 1.1]], Lt); plinth(k, r, C.low, Y + 0.95, '#A8946C');
    flatRoof(k, r, top - 0.1); k.parapet(r, 0.4, top - 0.12, top + 0.75, st); for (const v of [r[0] + 0.55, r[1] - 0.55]) for (const q of [r[2] + 0.55, r[3] - 0.55]) { k.box(v - 0.5, v + 0.5, q - 0.5, q + 0.5, top + 0.7, top + 1.5, Lt); k.lathe(v, q, [[0.5, top + 1.5], [0.46, top + 1.8], [0.28, top + 2.1], [0.02, top + 2.25]], 8, cp); }
    // התוף: שמונה צלעות עם חלון קשת בכל אחת, ומעליו הכיפה
    const cv = 0, cs = -9.4, R = 5.9, y1 = top + 2.7, cr = (i) => { const a = (Math.PI / 8) * (2 * i + 1); return [cv + Math.cos(a) * R, cs + Math.sin(a) * R]; };
    for (let i = 0; i < 8; i++) { const A = cr(i + 1), B = cr(i); k.wall(A, B, top - 0.1, y1, [{ u: Math.hypot(A[0] - B[0], A[1] - B[1]) / 2, w: 1.35, y0: top + 0.5, ys: top + 1.35, d: 0.3, trim: 0.24, trimOut: 0.1, key: false, seg: 8, noSill: true }], st); const o = 1.055, e = (p, f) => [cv + (p[0] - cv) * f, cs + (p[1] - cs) * f], a1 = e(A, o), b1 = e(B, o), n = [(A[0] + B[0]) / 2 - cv, 0, (A[1] + B[1]) / 2 - cs]; k.quad([a1[0], y1 - 0.12, a1[1]], [b1[0], y1 - 0.12, b1[1]], [b1[0], y1 + 0.26, b1[1]], [a1[0], y1 + 0.26, a1[1]], { ...Lt, out: n }); k.quad([a1[0], y1 + 0.26, a1[1]], [b1[0], y1 + 0.26, b1[1]], [cv, y1 + 0.26, cs], [cv, y1 + 0.26, cs], { ...Lt, out: [0, 1, 0] }); k.quad([a1[0], y1 - 0.12, a1[1]], [b1[0], y1 - 0.12, b1[1]], [B[0], y1 - 0.2, B[1]], [A[0], y1 - 0.2, A[1]], { ...Lt, ao: 0.6, out: [0, -1, 0] }); }
    const Rd = 5.35, prof = []; for (let i = 0; i <= 9; i++) { const t = (i / 9) * (Math.PI / 2) * 0.985; prof.push([Math.cos(t) * Rd, y1 + 0.26 + Math.sin(t) * 4.9]); } k.lathe(cv, cs, prof, 24, cp); finial(k, cv, cs, y1 + 5.1, 0.85);
    // החצר: ריצוף, חומה נמוכה עם פתח אל הסמטה, ספסלים, פנסים וכיור אבן
    C.pave(-8.4, 8.4, 0.1, 6.4, 0.12, '#cdb88f'); C.pave(-1.4, 1.4, 1.2, 6.5, 0.135, '#b79a68'); C.stoop(-2.9, 2.9, 1.25, '#d6c39c');
    C.fence([-8.4, 0.1], [-8.4, 6.2], 0.85, '#C9B180'); C.fence([8.4, 0.1], [8.4, 6.2], 0.85, '#C9B180');
    for (const e of [-1, 1]) C.fence([e * 8.4, 6.2], [e * 2.4, 6.2], 0.85, '#C9B180');
    for (const e of [-1, 1]) C.post(e * 8.0, 5.8, 3.2); C.bench(-7.1, 3.4, 2.2, false); C.bench(5, 1, 2.2); C.pot(-3.8, 1); C.pot(7.4, 1);
    { const y = C.H(-5.2, 0.7) + 0.1; C.box(-5.2, 0.6, y, 1.2, 0.6, 0.85, '#bfa678'); C.box(-5.2, 0.6, y + 0.85, 1.3, 0.7, 0.1, '#e9dabb'); C.box(-5.2, 0.15, y + 0.95, 1.2, 0.12, 0.7, '#d8c49a'); for (const e of [-0.3, 0.3]) C.box(-5.2 + e, 0.32, y + 1.3, 0.07, 0.22, 0.07, '#b8862f'); C.box(-5.45, 0.65, y + 0.95, 0.16, 0.16, 0.18, '#c98a3a'); C.solid([-5.85, -4.55, 0, 0.95], y - 0.3, y + 1, 'shul:basin'); }
    C.solid(r, C.low, top + 0.7, s.ids[0][0], false);
  },

  // ---------- החדש: נפח לבן נקי עם גג נטוי, קיר ויטראז' גבוה בין סנפירים, לוח אבן עם מנורה, גגון עץ ורחבה עם עצי זית ----------
  fresh(C) {
    const { k, Y, s } = C, b = s.body, d1 = -b.d1, hF = Y + b.h + 0.8, hB = Y + 7.4, wh = { col: col('#F1EEE6'), ex: ST.smooth }, W2 = { col: col('#E3DFD5'), ex: ST.smooth }, wood = '#b8834e', bz = '#8a6a3a';
    const [a, e] = [b.x0, b.x1], hAt = (q) => hB + (hF - hB) * (1 - q / d1);
    const Q = (p0, p1, y00, y01, y10, y11, o, out) => k.quad([p0[0], y00, p0[1]], [p1[0], y10, p1[1]], [p1[0], y11, p1[1]], [p0[0], y01, p0[1]], { ...o, out, ao: [0.84, 0.84, 1, 1] });
    // הקירות: צדדים עם חלונות גבוהים וצרים, הגג יורד אחורה
    for (const m of [-1, 1]) { const v = m < 0 ? a : e, n = 6; for (let i = 0; i < n; i++) { const q0 = (d1 * i) / n, q1 = (d1 * (i + 1)) / n, mid = (q0 + q1) / 2, hw = 0.42; const top = Math.min(hAt(q0), hAt(q1)) - 1.2;
      Q([v, q0], [v, mid + hw], C.low, hAt(q0), C.low, hAt(mid + hw), wh, [m, 0, 0]); Q([v, mid - hw], [v, q1], C.low, hAt(mid - hw), C.low, hAt(q1), wh, [m, 0, 0]); Q([v, mid + hw], [v, mid - hw], C.low, Y + 1.2, C.low, Y + 1.2, wh, [m, 0, 0]); Q([v, mid + hw], [v, mid - hw], top, hAt(mid + hw), top, hAt(mid - hw), wh, [m, 0, 0]);
      const x = v - m * 0.28; k.quad([x, Y + 1.2, mid + hw], [x, Y + 1.2, mid - hw], [x, top, mid - hw], [x, top, mid + hw], { col: [1, 1, 1], ex: ST.glass, out: [m, 0, 0], nl: 0.8, uv: [[-hw, 0], [hw, 0], [hw, top - Y], [-hw, top - Y]] }); for (const z of [-1, 1]) k.quad([v, Y + 1.2, mid + z * hw], [x, Y + 1.2, mid + z * hw], [x, top, mid + z * hw], [v, top, mid + z * hw], { ...W2, out: [0, 0, -z], ao: [1, 0.6, 0.6, 1] }); k.quad([v, Y + 1.2, mid - hw], [x, Y + 1.2, mid - hw], [x, Y + 1.2, mid + hw], [v, Y + 1.2, mid + hw], { ...W2, out: [0, 1, 0] }); } }
    Q([e, d1], [a, d1], C.low, hB, C.low, hB, wh, [0, 0, -1]);
    k.quad([a, hF, 0], [e, hF, 0], [e, hB, d1], [a, hB, d1], { ...roofO('#dedad0') }); for (const m of [-1, 1]) { const v = m < 0 ? a : e; k.quad([v, hF - 0.05, 0.9], [v, hB - 0.05, d1 - 0.3], [v, hB + 0.35, d1 - 0.3], [v, hF + 0.35, 0.9], { ...W2, out: [m, 0, 0] }); }
    // מצח הגג, שבולט קדימה
    k.box(a - 0.3, e + 0.3, 0, 0.95, hF - 0.02, hF + 0.42, { ...wh, skip: 'b' });
    // החזית: מימין קיר הוויטראז' בין סנפירים לבנים, משמאל קיר חלק עם הדלת
    const g0 = 2.5, g1 = e - 0.5, y0 = Y + 0.6, y1 = hF - 0.75, F = (v0, v1, a0, a1, o = wh, z = 0) => k.quad([v0, a0, z], [v1, a0, z], [v1, a1, z], [v0, a1, z], { ...o, out: [0, 0, 1], ao: [0.88, 0.88, 1, 1] });
    F(a, -1.4, C.low, hF); F(-1.4, 1.4, Y + 2.75, hF); F(1.4, g0, C.low, hF); F(-1.4, 1.4, C.low, Y); F(g0, g1, C.low, y0); F(g0, g1, y1, hF); F(g1, e, C.low, hF);
    k.quad([g0, y0, -0.45], [g1, y0, -0.45], [g1, y1, -0.45], [g0, y1, -0.45], { col: [1, 1, 1], ex: ST.glass, out: [0, 0, 1], nl: [0.75, 0.75, 1.1, 1.1], uv: [[0, 0], [g1 - g0, 0], [g1 - g0, y1 - y0], [0, y1 - y0]] });
    k.quad([g0, y0, -0.45], [g1, y0, -0.45], [g1, y0, 0], [g0, y0, 0], { ...W2, out: [0, 1, 0] }); k.quad([g0, y1, -0.45], [g1, y1, -0.45], [g1, y1, 0], [g0, y1, 0], { ...W2, out: [0, -1, 0], ao: 0.6 });
    for (let i = 0; i <= 7; i++) { const v = g0 + ((g1 - g0) * i) / 7; k.box(v - 0.09, v + 0.09, -0.45, 0.42, y0 - 0.1, y1 + 0.1, wh); }
    // הדלת וגגון העץ
    for (const m of [-1, 1]) k.quad([m * 1.4, Y, 0], [m * 1.4, Y, -0.55], [m * 1.4, Y + 2.75, -0.55], [m * 1.4, Y + 2.75, 0], { ...W2, out: [-m, 0, 0], ao: [1, 0.65, 0.65, 1] }); k.quad([-1.4, Y + 2.75, -0.55], [1.4, Y + 2.75, -0.55], [1.4, Y + 2.75, 0], [-1.4, Y + 2.75, 0], { ...W2, out: [0, -1, 0], ao: 0.7 });
    C.door(0, 2.8, 2.72, 0.55, wood); C.box(-0.1, 1.5, Y + 3.0, 4.8, 3.0, 0.22, wood, undefined, { bottom: true, topCol: col('#efeae0') }); C.box(-0.1, 3.02, Y + 2.98, 4.86, 0.07, 0.27, '#8d6034'); for (const v of [-2.35, 2.15]) { const p = C.XZ(v, 2.8), y = C.H(v, 2.8); C.g.cyl(p[0], y - 0.3, p[1], 0.07, 0.07, Y + 3 - y + 0.3, 8, col('#3a3d40'), [K.PLAIN, 0, 3, 0]); C.solid([v - 0.1, v + 0.1, 2.7, 2.9], y - 0.3, Y + 3, 'shul:post'); } for (const v of [-1.3, 0, 1.3]) C.box(v, 1.4, Y + 2.96, 0.5, 0.12, 0.04, '#fff2d6', [K.LAMP, 0, 3, 0], { bottom: true });
    C.sign(768, 112, nameDraw(s.name, '#f1eee6', '#5a4326', '#c79a4a'), 4.6, 0.67, -0.1, 3.08, Y + 3.24, [0.15, 0.75]);
    // לוח האבן הגבוה עם מנורת ברונזה
    const tw = [-10.6, -7, -7, 1.5], yt = Y + 13.6, sl = { col: col('#DCC596'), ex: ST.ashlar }; k.box(...tw, C.low, yt, sl); k.box(tw[0] - 0.12, tw[1] + 0.12, tw[2] - 0.12, tw[3] + 0.12, yt, yt + 0.25, wh);
    C.sign(512, 640, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = bz; menorah(g, w / 2, h * 0.97, h * 0.94, '#f3b54a'); }, 3.0, 3.75, -8.8, 1.56, Y + 7.2, [0.12, 0.7]); C.sign(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = bz; star(g, w / 2, h / 2, h * 0.44, h * 0.07); }, 1.4, 1.4, -8.8, 1.56, Y + 11.4, [0.12, 0.7]);
    C.env.spots && C.env.spots.push([...C.XZ(-8.8, 3), 9, 0xffe6bd, 0.6, LAMP_LED, Y + 1]);
    // הרחבה
    C.pave(-17, 16, 0.1, 11, 0.115, '#dfd6c4'); C.pave(-1.7, 1.7, 0.6, 11.6, 0.13, '#c3a57a'); C.stoop(-2.6, 2.4, 1.6, '#e3dccb');
    for (const [v, q] of [[-13.4, 7.4], [13, 7.4]]) { const y = C.H(v, q); k.box(v - 1.3, v + 1.3, q - 1.3, q + 1.3, y - 0.4, y + 0.45, { ...wh, skip: 'Y' }); k.quad([v - 1.3, y + 0.4, q - 1.3], [v + 1.3, y + 0.4, q - 1.3], [v + 1.3, y + 0.4, q + 1.3], [v - 1.3, y + 0.4, q + 1.3], { col: col('#6d8a4e'), k: K.PLAIN, ex: 0, out: [0, 1, 0] }); C.solid([v - 1.3, v + 1.3, q - 1.3, q + 1.3], y - 0.4, y + 0.45, 'shul:planter'); }
    C.bench(-9.4, 7.4, 2.6); C.bench(8.6, 7.4, 2.6); C.bench(6.6, 1.4, 2.4); for (const v of [-4.4, 4.4]) C.post(v, 9.9, 3.8);
    for (const v of [-15, -12, -9, -6, -3, 3, 6, 9, 12, 14.6]) { const y = C.H(v, 11.3); C.box(v, 11.3, y - 0.1, 0.18, 0.18, 0.95, '#3a3d40'); C.solid([v - 0.12, v + 0.12, 11.2, 11.4], y - 0.2, y + 0.9, 'shul:bollard'); }
    C.solid([a, e, d1, 0], C.low, hB, s.ids[0][0], false); C.solid(tw, C.low, yt, 'shul:slab');
  },

  // ---------- הישיבה: היכל לימוד גבוה, חדר אוכל מימין, פנימייה משמאל, אכסדרת קשתות סביב חצר עם עץ, חומה ושער אל הרחוב ----------
  yeshiva(C) {
    const { k, Y, s, T, g } = C, b = s.body, st = { col: col('#DCC290'), ex: ST.ashlar, trimCol: col('#F0E1BE') }, Lt = { col: col('#F0E1BE'), ex: ST.smooth }, tile = col('#B5563A'), top = Y + b.h;
    const roof = (r, y, h, over = 0.6) => { const [a, e, c, d] = [r[0] - over, r[1] + over, r[2] - over, r[3] + over], X = (v, q, yy) => { const p = C.XZ(v, q); return [p[0], yy, p[1]]; }, wide = e - a > d - c, i = (wide ? d - c : e - a) / 2, R1 = wide ? [a + i, (c + d) / 2] : [(a + e) / 2, c + i], R2 = wide ? [e - i, (c + d) / 2] : [(a + e) / 2, d - i];
      const P = [[a, c], [e, c], [e, d], [a, d]], f = (A, B, D, E) => { const l = Math.hypot(B[0] - A[0], B[1] - A[1]), m = Math.hypot(i, h), q = [X(...A, y), X(...B, y), X(...D, y + h), X(...E, y + h)], ux = q[1][0] - q[0][0], uz = q[1][2] - q[0][2], wx = q[2][0] - q[0][0], wz = q[2][2] - q[0][2], uv = [[0, 0], [l, 0], [D === E ? l / 2 : l - i, m], [D === E ? l / 2 : i, m]], up = uz * wx - ux * wz >= 0; if (D === E) { if (up) g.triAuto(q[0], q[1], q[2], tile, [K.TILES, 7, 3, 0], uv[0], uv[1], uv[2]); else g.triAuto(q[0], q[2], q[1], tile, [K.TILES, 7, 3, 0], uv[0], uv[2], uv[1]); } else if (up) g.quadAuto(...q, tile, [K.TILES, 7, 3, 0], ...uv); else g.quadAuto(q[0], q[3], q[2], q[1], tile, [K.TILES, 7, 3, 0], uv[0], uv[3], uv[2], uv[1]); };
      if (wide) { f(P[0], P[1], R2, R1); f(P[2], P[3], R1, R2); f(P[1], P[2], R2, R2); f(P[3], P[0], R1, R1); } else { f(P[1], P[2], R2, R1); f(P[3], P[0], R1, R2); f(P[0], P[1], R1, R1); f(P[2], P[3], R2, R2); }
      k.quad([a, y - 0.02, c], [e, y - 0.02, c], [e, y - 0.02, d], [a, y - 0.02, d], { col: col('#8a6238'), k: K.PLAIN, ex: 0, ao: 0.7, out: [0, -1, 0] }); };
    // היכל הלימוד
    const r = [b.x0, b.x1, -b.d1, 0], L = b.x1 - b.x0, m = L / 2, tall = (u) => ({ u, w: 1.9, y0: Y + 4.7, ys: Y + 7.3, d: 0.45, trim: 0.34, trimOut: 0.15, key: false, mull: 1, bars: [], seg: 10 });
    const W = shell(k, r, C.low, top, { S: [...[2.6, 7.3, 16.7, 21.4].map(tall), ...[2.6, 7.3, 16.7, 21.4].map((u) => ({ u, w: 1.5, y0: Y + 1.25, ys: Y + 2.35, d: 0.35, trim: 0.26, trimOut: 0.12, key: false, seg: 8 })), tall(m), { u: m, w: 2.7, y0: Y, ys: Y + 2.72, d: 0.6, trim: 0.42, trimOut: 0.2, key: false, fill: 'none', noSill: true, glow: 0.8, seg: 12 }], E: [3.4, 8.5, 13.6].map(tall), W: [3.4, 8.5, 13.6].map(tall), N: [4, 12, 20].map(tall) }, st), S = W.S, P = (u, y, d) => S.P(u, y, d);
    for (let i = 0; i < 10; i++) { const a = Math.PI * (1 - i / 10), q = Math.PI * (1 - (i + 1) / 10), e = 1.35; k.quad(P(m + Math.cos(a) * e, Y + 2.72 + Math.sin(a) * e, -0.5), P(m + Math.cos(q) * e, Y + 2.72 + Math.sin(q) * e, -0.5), P(m, Y + 2.72, -0.5), P(m, Y + 2.72, -0.5), { col: [1, 1, 1], ex: ST.glass, out: S.n, nl: 1, uv: [[Math.cos(a) * e, Math.sin(a) * e], [Math.cos(q) * e, Math.sin(q) * e], [0, 0], [0, 0]] }); }
    k.lump(S, m, Y + 2.62, 1.35, 0.14, -0.36, { col: col('#6d4527'), ex: ST.smooth }, -0.55); C.door(0, 2.7, 2.62, 0.55);
    k.skirt(r, [[0, top - 0.6, 0.6], [0.4, top - 0.4, 0.8], [0.4, top, 1.05], [0, top, 1.05]], Lt); roof(r, top, 3.6); plinth(k, r, C.low, Y + 0.8, '#AD8F5E');
    C.sign(320, 256, (q, w, h) => { q.clearRect(0, 0, w, h); q.strokeStyle = '#b8862f'; menorah(q, w / 2, h * 0.97, h * 0.92, '#ffcf6a'); }, 1.5, 1.2, 0, 0.06, Y + 8.55, [0.1, 0.5]);
    // חדר האוכל
    const D = s.dining, rd = [D.x0, D.x1, -D.d1, -D.d0], td = Y + D.h, low = (u) => ({ u, w: 1.7, y0: Y + 1.2, ys: Y + 2.8, d: 0.35, trim: 0.28, trimOut: 0.12, key: false, seg: 8 }), Ld = D.x1 - D.x0, wd = -D.d0 + D.d1;
    // הקיר שאל החצר (מערב): הדלת מול d = -6
    const du = D.d1 + 6; const Wd = shell(k, rd, C.low, td, { S: [2.6, 6.8, 11].map(low), E: [3, 8, 13].map(low), N: [3, 7, 11].map(low), W: [low(du - 5.2), low(du + 5), { u: du, w: 2.2, y0: Y, ys: Y + 2.66, d: 0.45, trim: 0.3, trimOut: 0.14, key: false, fill: 'blind', noSill: true, seg: 10 }] }, st).W;
    { const w = 2.2, vv = rd[0], q = 6; C.sign(384, 457, (x, a, e) => drawView(x, a, e, 'lobby'), w, 2.62, vv + 0.42, q, Y, [0.3, 0.55], [-1, 0]); for (const e of [-1, 1]) C.box(vv + 0.2, q + e * (w / 2 - 0.04), Y, 0.4, 0.08, 2.62, '#7a4a2a'); void Wd; C.sign(384, 88, nameDraw('חדר האוכל', '#4d2f1c', '#ffe2a6', '#c79a4a'), 2.6, 0.6, vv - 0.18, q, Y + 4.32, [0.12, 0.6], [-1, 0]); C.env.spots && C.env.spots.push([...C.XZ(vv - 1.4, q), 7, 0xffdda0, 0.35, LAMP_SODIUM, Y + 3]); }
    k.skirt(rd, [[0, td - 0.4, 0.7], [0.25, td - 0.28, 0.9], [0.25, td, 1.05], [0, td, 1.05]], Lt); roof(rd, td, 2.2, 0.5); plinth(k, rd, C.low, Y + 0.6, '#AD8F5E'); void Ld; void wd;
    { const v = 22, q = 0; C.box(v, q, td + 0.6, 0.9, 0.9, 2.4, '#d2b47e'); C.box(v, q, td + 3, 1.1, 1.1, 0.14, '#f0e1be'); } // ארובת המטבח
    // הפנימייה: שתי קומות, חלונות רגילים
    const N = s.dorm, rn = [N.x0, N.x1, -N.d1, -N.d0], tn = Y + N.h, sm = (u) => [0, 3.3].map((y) => ({ u, w: 1.15, y0: Y + 1.25 + y, ys: Y + 2.3 + y, d: 0.28, trim: 0.2, trimOut: 0.09, key: false, seg: 6 }));
    shell(k, rn, C.low, tn, { S: [...sm(2), ...sm(5.2)], W: [2.5, 6.4, 10.3, 14.2, 18.1].flatMap(sm).map((q) => ({ ...q, u: q.u + 0.6 })), E: [2.4, 6.4, 10.4].flatMap(sm), N: sm(3.6) }, st); k.skirt(rn, [[0, tn - 0.4, 0.7], [0.25, tn - 0.28, 0.9], [0.25, tn, 1.05], [0, tn, 1.05]], Lt); roof(rn, tn, 2, 0.5); plinth(k, rn, C.low, Y + 0.6, '#AD8F5E');
    // האכסדרה: שורת קשתות לפני ההיכל, עם גג רעפים נמוך
    const q1 = 2.9, yA = Y + 3.95, n = 5, w1 = (24.8 / n); { const A = [], u0 = 0; for (let i = 0; i < n; i++) A.push({ u: u0 + w1 * (i + 0.5), w: w1 - 0.9, y0: Y - 0.4, ys: Y + 1.42, d: 0.42, fill: 'none', noSill: true, seg: 12, trim: 0.18, trimOut: 0.07, key: false }); k.wall([-12.4, q1], [12.4, q1], Y - 0.4, yA + 0.3, A, st); k.wall([12.4, q1 - 0.42], [-12.4, q1 - 0.42], Y - 0.4, yA + 0.3, A.map((q) => ({ ...q, d: 0, trim: 0 })), st); }
    { const X = (v, q, y) => { const p = C.XZ(v, q); return [p[0], y, p[1]]; }, l = 24.8, h = Math.hypot(3.3, 0.9); g.quadAuto(X(-12.4, q1 + 0.4, yA + 0.25), X(12.4, q1 + 0.4, yA + 0.25), X(12.4, 0, yA + 1.1 - 0.55), X(-12.4, 0, yA + 1.1 - 0.55), tile, [K.TILES, 9, 3, 0], [0, 0], [l, 0], [l, h], [0, h]); k.quad([-12.4, yA + 0.22, q1 + 0.4], [12.4, yA + 0.22, q1 + 0.4], [12.4, yA + 0.4, 0], [-12.4, yA + 0.4, 0], { col: col('#8a6238'), k: K.PLAIN, ex: 0, ao: 0.75, out: [0, -1, 0] }); }
    for (let i = 0; i <= n; i++) { const v = Math.max(-12.2, Math.min(12.2, -12.4 + w1 * i)); C.solid([v - 0.45, v + 0.45, q1 - 0.42, q1], Y - 0.6, yA, 'shul:arcade'); }
    C.sign(768, 128, nameDraw('היכל הלימוד', '#4d2f1c', '#ffe2a6', '#c79a4a'), 3.0, 0.5, 0, q1 + 0.05, Y + 3.62);
    for (const v of [-7.4, 7.4]) C.lantern(v, 1.4, Y + 3.2);
    // החצר: ריצוף, עץ עם ספסל עגול, כיור לנטילת ידיים, ספסלים
    C.pave(-12.4, 12.4, 0.1, 19.1, 0.115, '#d6c6a4'); C.pave(-1.6, 1.6, 3.2, 19.4, 0.13, '#b79a68'); C.stoop(-12, 12, 2.95, '#d9c8a4');
    for (const [v, q] of [[-6.6, 11.6], [6.6, 11.6]]) { const p = C.XZ(v, q), y = C.H(v, q); g.cyl(p[0], y - 0.3, p[1], 1.75, 1.75, 0.75, 14, col('#d8c49a'), [K.PLAIN, 0, 3, 0], { topCol: col('#8a5a33') }); g.cyl(p[0], y + 0.45, p[1], 1.2, 1.2, 0.06, 12, col('#6d5236'), [K.PLAIN, 0, 3, 0]); C.solid([v - 1.5, v + 1.5, q - 1.5, q + 1.5], y - 0.3, y + 0.5, 'shul:tree'); }
    { const v = -11.8, q = 6.2, y = C.H(v, q) + 0.1; C.box(v, q, y, 0.9, 3, 0.85, '#bfa678'); C.box(v + 0.03, q, y + 0.85, 1, 3.1, 0.09, '#f0e1be'); C.box(v - 0.4, q, y + 0.94, 0.12, 3, 0.8, '#d8c49a'); for (const e of [-1, 0, 1]) { C.box(v - 0.2, q + e, y + 1.35, 0.3, 0.07, 0.07, '#b8862f'); C.box(v + 0.2, q + e + 0.3, y + 0.94, 0.15, 0.15, 0.17, '#c98a3a'); } C.solid([v - 0.5, v + 0.5, q - 1.5, q + 1.5], y - 0.3, y + 1, 'shul:basin'); }
    C.bench(-11.6, 15.6, 2.4, false); C.bench(11.6, 15.6, 2.4, false); for (const v of [-4.6, 4.6]) C.post(v, 17.6, 3.4); C.pot(-2.6, 3.7); C.pot(2.6, 3.7);
    // החומה והשער
    const qg = -s.gate.d, y0 = C.H(0, qg); for (const e of [-1, 1]) { C.fence([e * 12.5, qg], [e * 3, qg], 1.5, '#CDB07A'); C.fence([e * 12.5, qg], [e * 12.5, 14.2], 1.5, '#CDB07A'); }
    const Wg = k.wall([-3, qg + 0.4], [3, qg + 0.4], y0 - 0.6, y0 + 5.2, [{ u: 3, w: 3.8, y0: y0 - 0.6, ys: y0 + 2.5, d: 0.8, fill: 'none', noSill: true, trim: 0.36, trimOut: 0.14, key: false, seg: 14 }], st); k.wall([3, qg - 0.4], [-3, qg - 0.4], y0 - 0.6, y0 + 5.2, [{ u: 3, w: 3.8, y0: y0 - 0.6, ys: y0 + 2.5, d: 0, fill: 'none', noSill: true, seg: 14 }], st); for (const e of [-1, 1]) k.quad([e * 3, y0 - 0.6, qg - 0.4], [e * 3, y0 - 0.6, qg + 0.4], [e * 3, y0 + 5.2, qg + 0.4], [e * 3, y0 + 5.2, qg - 0.4], { ...st, out: [e, 0, 0] });
    k.box(-3.25, 3.25, qg - 0.65, qg + 0.65, y0 + 5.2, y0 + 5.5, { ...Lt, skip: 'b' }); for (const e of [-1, 1]) { k.box(e * 2.6 - 0.45, e * 2.6 + 0.45, qg - 0.4, qg + 0.4, y0 + 5.5, y0 + 6, Lt); k.ball(e * 2.6, y0 + 6.3, qg, 0.34, 10, 6); C.solid([e > 0 ? 1.95 : -3, e > 0 ? 3 : -1.95, qg - 0.4, qg + 0.4], y0 - 0.6, y0 + 5.2, 'shul:gate'); C.lantern(e * 2.45, qg + 0.62, y0 + 2.6); C.box(e * 0.65, qg, y0 - 0.1, 0.16, 0.16, 0.95, '#3a3d40'); C.solid([e * 0.65 - 0.1, e * 0.65 + 0.1, qg - 0.1, qg + 0.1], y0 - 0.2, y0 + 0.85, 'shul:bollard'); } void Wg;
    C.sign(768, 144, nameDraw(s.name, '#4d2f1c', '#ffe2a6', '#c79a4a'), 3.5, 0.66, 0, qg + 0.62, y0 + 4.5, [0.15, 0.7]);
    C.solid(r, C.low, top, s.ids[0][0], false); C.solid(rd, C.low, td, s.ids[1][0], false); C.solid(rn, C.low, tn, 'shul:dorm'); void T;
  },
};
