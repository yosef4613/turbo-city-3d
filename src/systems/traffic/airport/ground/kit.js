// שירותי הקרקע — הערכה: בונה גאומטריה בקוד, אורז אותה, ומצייר כל מספר של דגמים בקריאת ציור אחת (r10-ramp).
//
// "מנות": כל דגם מחולק למנות של CH משולשים, והגאומטריה כולה היא שורה אחת של קודקודים במרקם נתונים. מופע אחד = מנה אחת
// (iA.x — הקודקוד הראשון שלה). כך משאית של 2,000 משולשים ומשאית רחוקה של 300 יושבות באותו InstancedMesh, ואף אחת
// לא משלמת על הדגם הגדול (קודם: כל מופע עיבד את מספר הקודקודים של הדגם הגדול בערכה, ולכן היו שש ערכות).
// קודקוד = 16 בתים (RGBA32UI, שליפה אחת; קודם 48 ושלוש שליפות):
//   x: px16 py16 · y: pz16, נורמל אוקטהדרלי 8+8 · z: צבע 8+8+8 (שורש של הליניארי), חומר 8 · w: מקום באטלס 16+16, או גלגל
// מערכת מקומית של כל דגם: ‎-Z קדימה, ‎+X ימינה, Y למעלה, המרכז על הקרקע.
import * as THREE from 'three';
import { REG, RIM_UV, drawAtlas, ATLAS_W, ATLAS_H } from './atlas.js';

const TEXW = 1024, R16 = 8;           // רוחב המרקם; הטווח של מקום: ‎±8 מ'
const COS = Math.cos(1.13);           // ~65°: קצוות קטומים מתעגלים, פינות של 90° נשארות חדות

/** החומרים: [חספוס, מתכתיות, השתקפות שמיים]. הזוהר וההבהוב — לפי המספר, בשיידר */
export const M = { paint: 0, matte: 1, glass: 2, chrome: 3, alu: 4, rubber: 5, head: 6, beacon: 7, tail: 8, mark: 9, cloth: 10, skin: 11, hivis: 12, led: 13, tyre: 14, rim: 15, belt: 16, work: 17, d10: 18, d1: 19, cabin: 20, flat: 21, busglass: 22, tint: 23 };
const MTAB = [[0.34, 0.06, 0.16], [0.78, 0, 0], [0.07, 0.1, 0.8], [0.2, 0.85, 0.35], [0.36, 0.6, 0.12], [0.93, 0, 0], [0.12, 0, 0.3], [0.2, 0, 0.2], [0.2, 0, 0.2], [0.4, 0, 0], [0.92, 0, 0], [0.7, 0, 0], [0.6, 0, 0], [0.4, 0, 0], [0.93, 0, 0], [0.35, 0.5, 0.08], [0.85, 0, 0], [0.2, 0, 0.3], [0.34, 0.06, 0], [0.34, 0.06, 0], [0.9, 0, 0], [0.9, 0, 0], [0.07, 0.1, 0.8], [0.55, 0, 0]];

export const C = {
  white: '#e9edef', white2: '#cfd6db', grey: '#8d969e', dark: '#272c32', black: '#121417', trim: '#3a4149', glass: '#1c2a36',
  yellow: '#f0b41c', yellow2: '#c58e10', navy: '#173a63', blue: '#2a6bb0', red: '#c02a24', orange: '#e8701a', green: '#2f8a4e', teal: '#137a80',
  chrome: '#c9d0d6', alu: '#aeb6bc', tyre: '#17191c', lamp: '#fff6da', amber: '#ff9d12', tail: '#c81812', canopy: '#2b333c', plate: '#f4c31a', belt: '#1a1d20', hose: '#1a1c1f', seat: '#20262d', wand: '#ff7a14',
};
const MAT = { [C.glass]: M.glass, [C.chrome]: M.chrome, [C.alu]: M.alu, [C.tyre]: M.rubber, [C.hose]: M.rubber, [C.lamp]: M.head, [C.amber]: M.beacon, [C.tail]: M.tail, [C.dark]: M.matte, [C.black]: M.matte, [C.trim]: M.matte, [C.seat]: M.matte, [C.belt]: M.matte, [C.wand]: M.led };

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const COL = new Map();
const rgb = (h) => { let c = COL.get(h); if (!c) { const n = parseInt(h.slice(1), 16); c = [lin((n >> 16 & 255) / 255), lin((n >> 8 & 255) / 255), lin((n & 255) / 255)]; COL.set(h, c); } return c; };
const u16 = (v) => Math.max(0, Math.min(65535, Math.round((v + R16) / (2 * R16) * 65535)));

export class Builder {
  constructor() { this.models = []; this.cur = null; this.hi = true; this.lv = 0; }
  /** מתחיל דגם חדש. lv — רמת הפירוט: 0 מלא, 1 בינוני, 2 רחוק (אותו קוד בונה; חלקים קטנים מהסף פשוט לא נבנים) */
  model(name, lv = 0) { this.cur = { name, p: [], c: [], m: [], w: [], g: [], f: [], gid: 0, fid: 0, lamps: [] }; this.models.push(this.cur); this.lv = lv; this.hi = !lv; this.mt = null; return this; }
  _tri(a, b, c, col, mat, wa, wb, wc) { const q = this.cur; q.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); q.c.push(col); q.m.push(mat); q.w.push(wa, wb, wc); q.g.push(q.gid); q.f.push(q.fid); }
  _cm(color, mat) { return [rgb(color), mat != null ? mat : this.mt != null ? this.mt : MAT[color] != null ? MAT[color] : M.paint]; }
  /** כל מה שנבנה בתוך fn — חומר אחד */
  as(mat, fn) { const o = this.mt; this.mt = mat; fn(this); this.mt = o; return this; }
  /** מצולע קמור שטוח; o — נקודה שהוא פונה ממנה, או dir — כיוון. uv — [[u,v]…] באטלס */
  face(pts, color, o, dir, uv, mat) {
    const [col, mt] = this._cm(color, mat), [a, b, c] = pts;
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]); }
    const d = dir || [a[0] + c[0] - 2 * o[0], a[1] + c[1] - 2 * o[1], a[2] + c[2] - 2 * o[2]], flip = nx * d[0] + ny * d[1] + nz * d[2] < 0;
    const w = uv ? uv.map(([u, v]) => (((Math.round(u * 65535) << 16) | Math.round(v * 65535)) >>> 0)) : null;
    this.cur.fid++;
    for (let k = 1; k < pts.length - 1; k++) { const i = flip ? k + 1 : k, j = flip ? k : k + 1; if (!degen(pts[0], pts[i], pts[j])) this._tri(pts[0], pts[i], pts[j], col, mt, w ? w[0] : 0, w ? w[i] : 0, w ? w[j] : 0); }
    void b; return this;
  }
  grp() { this.cur.gid++; return this; }
  /** גוף קמור מטבעות (לכל טבעת אותו מספר נקודות), עם מכסים: 1 ראשון, 2 אחרון */
  loft(rings, color, caps = 3, mat) {
    if (this.lv) { let a = 9, b = -9, c = 9, d = -9, e = 9, f = -9; for (const r of rings) for (const p of r) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); e = Math.min(e, p[2]); f = Math.max(f, p[2]); } const q = [b - a, d - c, f - e].sort((x, y) => y - x); if (q[0] * q[1] < LOFT_MIN[this.lv]) return this; }
    this.grp();
    const o = [0, 0, 0]; let n = 0; for (const r of rings) for (const p of r) { o[0] += p[0]; o[1] += p[1]; o[2] += p[2]; n++; } o[0] /= n; o[1] /= n; o[2] /= n;
    for (let q = 0; q < rings.length - 1; q++) {
      const a = rings[q], b = rings[q + 1], oo = [0, 0, 0]; for (const p of a) for (let i = 0; i < 3; i++) oo[i] += p[i] / a.length / 2; for (const p of b) for (let i = 0; i < 3; i++) oo[i] += p[i] / b.length / 2;
      for (let k = 0; k < a.length; k++) { const j = (k + 1) % a.length; this.face([a[k], a[j], b[j], b[k]], color, oo, null, null, mat); }
    }
    if (caps & 1) this.face(rings[0], color, o, null, null, mat); if (caps & 2) this.face(rings[rings.length - 1], color, o, null, null, mat);
    return this;
  }
  /** קופסה (y — התחתית) */
  box(x, y, z, sx, sy, sz, color, mat) { const a = sx / 2, c = sz / 2, R = (yy) => [[x - a, yy, z - c], [x + a, yy, z - c], [x + a, yy, z + c], [x - a, yy, z + c]]; return this.loft([R(y), R(y + sy)], color, 3, mat); }
  /** קופסה עם פינות אנכיות ושפה עליונה מעוגלות; bot — גם התחתונה */
  cbox(x, y, z, sx, sy, sz, color, ch = 0.06, bot = false, mat) {
    if (this.lv === 2 || (this.lv && ch < 0.055)) return this.box(x, y, z, sx, sy, sz, color, mat);
    const R = (yy, k) => { const a = sx / 2 - k, c = sz / 2 - k; return [[a, yy, c - ch], [a, yy, -c + ch], [a - ch, yy, -c], [-a + ch, yy, -c], [-a, yy, -c + ch], [-a, yy, c - ch], [-a + ch, yy, c], [a - ch, yy, c]].map((p) => [p[0] + x, p[1], p[2] + z]); };
    return this.loft([...(bot ? [R(y, ch * 0.7), R(y + ch * 0.7, 0)] : [R(y, 0)]), R(y + sy - ch, 0), R(y + sy, ch)], color, bot ? 3 : 3, mat);
  }
  /** פרופיל צד קמור [[z, y]…] ברוחב w. ch — עיגול השפות; tw(y) — יחס הרוחב בגובה y (התכנסות כלפי הגג) */
  prof(pts, w, color, ch = 0.06, x = 0, tw = null, mat) {
    const cz = pts.reduce((q, p) => q + p[0], 0) / pts.length, cy = pts.reduce((q, p) => q + p[1], 0) / pts.length, T = tw || (() => 1);
    const R = (sd, back, k) => pts.map((p) => { const dz = cz - p[0], dy = cy - p[1], l = Math.hypot(dz, dy) || 1; return [x + sd * (w / 2 * T(p[1]) - back), p[1] + dy / l * k, p[0] + dz / l * k]; });
    if (this.lv === 2 || (this.lv && ch < 0.055)) ch = 0; if (!ch) return this.loft([R(-1, 0, 0), R(1, 0, 0)], color, 3, mat);
    const S = this.hi && ch >= 0.08 ? [[0, ch], [ch * 0.3, ch * 0.3], [ch, 0]] : [[0, ch], [ch, 0]];
    return this.loft([...S.map(([b, k]) => R(-1, b, k)), ...S.slice().reverse().map(([b, k]) => R(1, b, k))], color, 3, mat);
  }
  /** מלבן על דופן: side — 'R' ימין, 'L' שמאל, 'F' חזית, 'B' אחור, 'T' למעלה. at — מקום הדופן; (a0,a1) — לאורך (z או x), (b0,b1) — y (או z ל-T).
   *  reg — אזור באטלס: התוכן נקרא נכון למי שעומד מול הדופן */
  quad(side, at, a0, a1, b0, b1, color, reg, mat, sk = 0) {
    if (reg === 'lamps' || reg === 'tailL' || reg === 'tailR') { const m = (a0 + a1) / 2; this.cur.lamps.push([m, (b0 + b1) / 2, at, reg === 'lamps' ? 0 : 1]); }
    if (this.lv && (a1 - a0) * (b1 - b0) < QUAD_MIN[this.lv]) return this;
    this.grp();
    const P = side === 'R' || side === 'L' ? (a, b) => [at, b, a] : side === 'T' ? (a, b) => [a, at, b] : (a, b) => [a, b, at];
    const d = { R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, -1], B: [0, 0, 1], T: [0, 1, 0] }[side];
    const pts = [P(a0, b0), P(a1, b0), P(a1 - sk, b1), P(a0 + sk, b1)];
    let uv = null;
    if (reg) { const r = REG[reg]; if (!r) throw new Error('אין אזור באטלס: ' + reg); const mir = side === 'R' || side === 'F', ul = mir ? r[2] : r[0], ur = mir ? r[0] : r[2], top = side === 'T'; uv = top ? [[ul, r[1]], [ur, r[1]], [ur, r[3]], [ul, r[3]]] : [[ul, r[3]], [ur, r[3]], [ur, r[1]], [ul, r[1]]]; }
    return this.face(pts, color, null, d, uv, mat);
  }
  /** מצולע של 4 נקודות (שמאל־למטה, ימין־למטה, ימין־למעלה, שמאל־למעלה — כפי שרואים אותו מבחוץ) עם אזור באטלס */
  patch(p, color, dir, reg, mat) { this.grp(); const r = reg && REG[reg]; return this.face(p, color, null, dir, r ? [[r[0], r[3]], [r[2], r[3]], [r[2], r[1]], [r[0], r[1]]] : null, mat); }
  /** מספר הכלי: שתי ספרות, לפי המופע */
  num(side, at, a, b, h, color) { const w = h * 0.62, mir = side === 'R' || side === 'F' ? -1 : 1; this.quad(side, at, a - w / 2 - mir * w * 0.55, a + w / 2 - mir * w * 0.55, b, b + h, color, 'dig', M.d10); return this.quad(side, at, a - w / 2 + mir * w * 0.55, a + w / 2 + mir * w * 0.55, b, b + h, color, 'dig', M.d1); }
  /** גליל: ציר 'x' | 'y' | 'z', מרכז, רדיוס, אורך */
  cyl(x, y, z, r, len, axis, color, seg = 10, caps = 3, mat, r2 = r) {
    if (!this.hi) seg = Math.max(5, Math.round(seg * 0.6));
    const R = (e, rr) => Array.from({ length: seg }, (_, s) => { const a = (s + 0.5) / seg * 6.28319, c = Math.cos(a) * rr, d = Math.sin(a) * rr; return axis === 'x' ? [x + e * len, y + c, z + d] : axis === 'y' ? [x + c, y + e * len, z + d] : [x + c, y + d, z + e * len]; });
    return this.loft([R(-0.5, r), R(0.5, r2)], color, caps, mat);
  }
  /** מוט בין שתי נקודות, עובי t; מעוגל (seg צלעות) */
  rod(a, b, t, color, seg = 4, mat) {
    if (!this.hi) { if (t < (this.lv === 2 ? 0.11 : 0.05)) return this; seg = this.lv === 1 && t < 0.07 ? 3 : 4; }
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, n = d.map((v) => v / l), u0 = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u = cross(n, u0), ul = Math.hypot(...u); for (let i = 0; i < 3; i++) u[i] /= ul; const v = cross(n, u);
    const R = (p) => Array.from({ length: seg }, (_, s) => { const q = (s + 0.5) / seg * 6.28319, c = Math.cos(q) * t / 2 * (seg === 4 ? 1.3 : 1), e = Math.sin(q) * t / 2 * (seg === 4 ? 1.3 : 1); return [p[0] + u[0] * c + v[0] * e, p[1] + u[1] * c + v[1] * e, p[2] + u[2] * c + v[2] * e]; });
    return this.loft([R(a), R(b)], color, t > 0.07 ? 3 : 0, mat);
  }
  /** צינור/מעקה דרך כמה נקודות */
  pipe(pts, t, color, seg = 4, mat) { for (let i = 1; i < pts.length; i++) this.rod(pts[i - 1], pts[i], t, color, seg, mat); return this; }
  /** מכל עגול לאורך Z: [[z, קנה מידה]…], חצי רוחב rx, חצי גובה ry; pow — כמה הוא מרובע (2 אליפסה, 4 מלבן מעוגל) */
  barrel(st, cy, rx, ry, color, seg = 20, pow = 2, x = 0, mat, caps = 3) {
    if (pow < 1) {   // מלבן מעוגל: pow — רדיוס הפינה במטרים
      const n = this.lv === 2 ? 1 : this.hi ? 5 : 2, Q = [];
      for (let q = 0; q < 4; q++) for (let i = 0; i < n; i++) { const a = (q + (n > 1 ? i / (n - 1) : 0.5)) * Math.PI / 2, sx = q === 0 || q === 3 ? 1 : -1, sy = q < 2 ? 1 : -1; Q.push([sx * (rx - pow) + Math.cos(a) * pow, sy * (ry - pow) + Math.sin(a) * pow]); }
      return this.loft(st.map(([z, k]) => Q.map(([a, d]) => [x + a * (1 - (1 - k) * 0.5 / rx * ry), cy + d * k, z])), color, caps, mat);
    }
    if (!this.hi) seg = Math.round(seg * (this.lv === 2 ? 0.25 : 0.45));
    const R = ([z, k]) => Array.from({ length: seg }, (_, s) => { const a = (s + 0.5) / seg * 6.28319, c = Math.cos(a), d = Math.sin(a), q = pow === 2 ? 1 : (Math.abs(c) ** pow + Math.abs(d) ** pow) ** (-1 / pow); return [x + c * q * rx * k, cy + d * q * ry * k, z]; });
    return this.loft(st.map(R), color, caps, mat);
  }
  /** גלגל מסתובב: צמיג עם כתפיים, וחישוק (מהאטלס). steer — גלגל שפונה */
  wheel(x, z, r, w, sd, steer = false) {
    if (this.lv === 2) { const o = this.lv; this.lv = 0; this.box(x, 0, z, w, r * 1.9, r * 1.8, C.tyre, M.matte); this.lv = o; return this; }
    this.grp();
    const sg = this.hi ? 14 : 8, X = x + sd * w / 2, Xi = x - sd * w / 2, tx = rgb(C.tyre), rx = rgb(C.chrome), ww = packWheel(x, z, r, steer);
    const P = (rr, s, xx) => { const a = s / sg * 6.28319; return [xx, r + Math.cos(a) * rr, z + Math.sin(a) * rr]; };
    const q4 = (r0, x0, r1, x1, col, mt) => { for (let s = 0; s < sg; s++) { const a = P(r0, s, x0), b = P(r0, s + 1, x0), c = P(r1, s + 1, x1), d = P(r1, s, x1); this.cur.fid++; if (sd < 0) { this._tri(a, c, b, col, mt, ww, ww, ww); this._tri(a, d, c, col, mt, ww, ww, ww); } else { this._tri(a, b, c, col, mt, ww, ww, ww); this._tri(a, c, d, col, mt, ww, ww, ww); } } };
    const sh = r * 0.07;
    q4(r, Xi, r, X - sd * sh, tx, M.tyre);
    if (this.hi) { this.grp(); q4(r, X - sd * sh, r * 0.93, X, tx, M.tyre); q4(r * 0.93, X, r * 0.64, X + sd * 0.012, tx, M.tyre); this.grp(); q4(r * 0.64, X + sd * 0.012, r * 0.56, X - sd * 0.05, rx, M.rim); } else q4(r, X - sd * sh, r * 0.6, X, tx, M.tyre);
    this.grp();
    const ri = this.hi ? r * 0.56 : r * 0.6, xr = this.hi ? X - sd * 0.05 : X, c0 = [xr + sd * 0.02, r, z];
    for (let s = 0; s < sg; s++) { const a = P(ri, s, xr), b = P(ri, s + 1, xr); this.cur.fid++; if (sd < 0) this._tri(c0, b, a, rx, M.rim, ww, ww, ww); else this._tri(c0, a, b, rx, M.rim, ww, ww, ww); }
    return this;
  }
  /** סרנים במקומות zs; steer — אילו פונים; arch — כנף מעל הגלגל (צבע או null); dual — כפולים */
  axles(zs, wid, r, w = 0.28, { steer = [], arch = C.trim, dual = [], well = 0 } = {}) {
    zs.forEach((z, i) => { for (const sd of [-1, 1]) {
      const ww = dual.includes(i) ? w * 2.1 : w;
      this.wheel(sd * (wid / 2 - ww / 2), z, r, ww, sd, steer.includes(i));
      if (well && this.lv < 2) { const k = this.hi ? 14 : 8, q = Array.from({ length: k }, (_, s) => { const a = s / k * 6.28319; return [sd * (well / 2 + 0.005), Math.max(0.33, r + Math.cos(a) * r * 1.15), z + Math.sin(a) * r * 1.15]; }); this.grp(); this.face(q, C.black, null, [sd, 0, 0], null, M.matte); }   // בית הגלגל בדופן
      if (arch) { const n = this.hi ? 6 : 0, rr = r * 1.16, xo = sd * (wid / 2 + 0.035), xi = sd * (wid / 2 - ww - 0.04), P = (k, q, x) => { const a = 0.12 + k / n * 2.9; return [x, r + Math.sin(a) * q, z + Math.cos(a) * q]; }; this.grp();
        for (let k = 0; k < n; k++) { this.face([P(k, rr, xo), P(k + 1, rr, xo), P(k + 1, rr + 0.055, xo), P(k, rr + 0.055, xo)], arch, null, [sd, 0, 0]); this.face([P(k, rr + 0.055, xo), P(k + 1, rr + 0.055, xo), P(k + 1, rr + 0.055, xi), P(k, rr + 0.055, xi)], arch, [xo, r, z]); } }
      if (this.hi) this.box(sd * (wid / 2 - ww / 2), 0.16, z + r * 1.32, ww, r * 0.62, 0.025, C.black);   // מגן בוץ
    } });
    if (this.hi) for (const z of zs) this.cyl(0, r, z, 0.07, wid - 0.5, 'x', C.dark, 6, 0);
    return this;
  }
  /** משואה כתומה: בסיס וכיפה */
  beacon(x, y, z, s = 1) { this.cur.lamps.push([x, y + 0.13, z, 2]); if (this.lv === 2) return this; if (!this.hi) return this.box(x, y, z, 0.15 * s, 0.19 * s, 0.15 * s, C.amber, M.beacon); this.cyl(x, y + 0.02, z, 0.1 * s, 0.05, 'y', C.dark, 8); return this.cyl(x, y + 0.045 + 0.07 * s, z, 0.075 * s, 0.14 * s, 'y', C.amber, 8, 3, M.beacon, 0.055 * s); }
  /** הצללה אפויה: תחתית כהה, ולכלוך שמתחזק ליד הקרקע */
  soil(k = 0.62, y1 = 1.1, under = 0.4) { this.cur.soil = [k, y1, under]; return this; }

  /** אריזה: כל דגם מתחיל בתחילת מנה; הריפוד — משולשים ריקים */
  pack(CH) {
    let n = 0; const info = {};
    for (const q of this.models) { const t = q.g.length, k = Math.max(1, Math.ceil(t / CH)); info[q.name] = { at: n * CH * 3, chunks: k, tris: t, lamps: q.lamps }; n += k; }
    const H = Math.ceil(n * CH * 3 / TEXW), D = new Uint32Array(TEXW * H * 4);
    for (const q of this.models) {
      const N = weighted(q), at = info[q.name].at, [sk, sy, su] = q.soil || [1, 1, 1];
      for (let t = 0; t < q.g.length; t++) for (let v = 0; v < 3; v++) {
        const i = t * 3 + v, o = (at + i) * 4, x = q.p[i * 3], y = q.p[i * 3 + 1], z = q.p[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
        let f = ny < -0.4 ? su : 0.88 + 0.12 * Math.max(0, ny); if (y < sy) f *= sk + (1 - sk) * Math.max(0, y / sy);
        if (q.m[t] === M.head || q.m[t] === M.beacon || q.m[t] === M.tail || q.m[t] === M.rim) f = 1;
        const c = q.c[t], cc = (e) => Math.round(Math.sqrt(Math.min(1, c[e] * f)) * 255), [ox, oz] = oct(nx, ny, nz);
        D[o] = (u16(x) << 16 | u16(y)) >>> 0; D[o + 1] = (u16(z) << 16 | ox << 8 | oz) >>> 0; D[o + 2] = (cc(0) << 24 | cc(1) << 16 | cc(2) << 8 | q.m[t]) >>> 0; D[o + 3] = q.w[i] >>> 0;
      }
    }
    return { data: D, w: TEXW, h: H, info };
  }
}
const LOFT_MIN = [0, 0.035, 0.45], QUAD_MIN = [0, 0.045, 0.5];   // מ"ר: חלק קטן מזה לא נבנה ברמה הזאת
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const degen = (a, b, c) => { const n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]); return n[0] * n[0] + n[1] * n[1] + n[2] * n[2] < 1e-14; };
const oct = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / s, v = z / s; if (y < 0) { const a = (1 - Math.abs(v)) * (u >= 0 ? 1 : -1), b = (1 - Math.abs(u)) * (v >= 0 ? 1 : -1); u = a; v = b; } return [Math.round((u * 0.5 + 0.5) * 255), Math.round((v * 0.5 + 0.5) * 255)]; };
// גלגל: z של הציר 12 סיביות (‎±8), רדיוס 8 (עד 0.64), x ‏11 (‎±2), פונה 1
const packWheel = (x, z, r, steer) => ((Math.round((z + 8) / 16 * 4095) << 20) | (Math.round(r / 0.64 * 255) << 12) | (Math.round((x + 2) / 4 * 2047) << 1) | (steer ? 1 : 0)) >>> 0;
/** נורמלים: ממוצע משוקלל בשטח של הפאות השכנות באותה קבוצה, אם הזווית ביניהן קטנה מ-65° — משטחים גדולים נשארים ישרים והקצוות מתעגלים */
function weighted(q) {
  const T = q.g.length, E = q.fid + 1, F = new Float64Array(E * 3), L = new Float64Array(E), N = new Float32Array(T * 9), map = new Map(), p = q.p;
  for (let t = 0; t < T; t++) { const o = t * 9, e = q.f[t] * 3, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2]; F[e] += ay * bz - az * by; F[e + 1] += az * bx - ax * bz; F[e + 2] += ax * by - ay * bx; }
  for (let e = 0; e < E; e++) L[e] = Math.hypot(F[e * 3], F[e * 3 + 1], F[e * 3 + 2]) || 1e-12;
  const r = (v) => Math.round((v + 20) * 500), K = new Array(T * 3);
  for (let i = 0; i < T * 3; i++) { const t = (i / 3) | 0, k = K[i] = (q.g[t] * 20011 + r(p[i * 3])) * 20011 * 20011 + r(p[i * 3 + 1]) * 20011 + r(p[i * 3 + 2]), l = map.get(k), e = q.f[t]; if (!l) map.set(k, [e]); else if (!l.includes(e)) l.push(e); }
  for (let i = 0; i < T * 3; i++) { const a = q.f[(i / 3) | 0], o = a * 3; let x = 0, y = 0, z = 0; for (const e of map.get(K[i])) { const s = e * 3; if (F[o] * F[s] + F[o + 1] * F[s + 1] + F[o + 2] * F[s + 2] > COS * L[a] * L[e]) { x += F[s]; y += F[s + 1]; z += F[s + 2]; } } const l = Math.hypot(x, y, z) || 1; N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l; }
  return N;
}

// ---------- החומר ----------
export const U = { uNight: { value: 0 }, uTime: { value: 0 }, uAtl: { value: null }, uSky: { value: new THREE.Color(0.5, 0.64, 0.8) } };
function kitMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.05 });
  const f = (v) => v.toFixed(3);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uVtx = { value: tex }; Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 iA;   // הקודקוד הראשון של המנה · סיבוב הגלגלים (או הרצועה) · היגוי · מצב: מספר הכלי + 100·אורות + 200·בלם + 400·משואה
uniform highp usampler2D uVtx;
uniform float uNight, uTime;
varying vec2 vAt; varying vec4 vKm; varying float vGlo;
const vec3 TCM[${MTAB.length}] = vec3[${MTAB.length}](${MTAB.map((q) => `vec3(${q.map(f).join(',')})`).join(',')});`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = tcN;')
      .replace('#include <begin_vertex>', 'vec3 transformed = tcP;')
      .replace('#include <color_vertex>', `int tcI = int(iA.x + 0.5) + gl_VertexID;
  uvec4 tcV = texelFetch(uVtx, ivec2(tcI & ${TEXW - 1}, tcI >> ${Math.log2(TEXW)}), 0);
  vec3 tcP = vec3(float(tcV.x >> 16u), float(tcV.x & 65535u), float(tcV.y >> 16u)) * ${(2 * R16 / 65535).toExponential(8)} - ${f(R16)};
  vec2 tcO = vec2(float((tcV.y >> 8u) & 255u), float(tcV.y & 255u)) / 127.5 - 1.0;
  vec3 tcN = vec3(tcO.x, 1.0 - abs(tcO.x) - abs(tcO.y), tcO.y); if (tcN.y < 0.0) tcN.xz = (1.0 - abs(tcN.zx)) * vec2(tcN.x >= 0.0 ? 1.0 : -1.0, tcN.z >= 0.0 ? 1.0 : -1.0); tcN = normalize(tcN);
  int tcM = int(tcV.z & 255u);
  vec3 tcC = vec3(float(tcV.z >> 24u), float((tcV.z >> 16u) & 255u), float((tcV.z >> 8u) & 255u)) / 255.0;
  vColor = vec4(tcC * tcC, 1.0);
  #ifdef USE_INSTANCING_COLOR
    if (tcM == ${M.tint}) vColor.rgb *= instanceColor.rgb;
  #endif
  vAt = vec2(float(tcV.w >> 16u), float(tcV.w & 65535u)) / 65535.0;
  float tcS = floor(iA.w + 0.5), tcNum = mod(tcS, 100.0), tcLi = step(99.5, mod(tcS, 200.0)), tcBr = step(199.5, mod(tcS, 400.0)), tcBe = step(399.5, tcS);
  if (tcM == ${M.d10}) vAt.x += floor(tcNum / 10.0) * ${((REG.dig[2] - REG.dig[0])).toFixed(6)};
  if (tcM == ${M.d1}) vAt.x += mod(tcNum, 10.0) * ${((REG.dig[2] - REG.dig[0])).toFixed(6)};
  if (tcM == ${M.belt}) vAt.y = vAt.y * 32.0 + iA.y;   // הרצועה של המסוע: צלעות שזזות (הצבע — בפרגמנט)
  if (tcM == ${M.tyre} || tcM == ${M.rim}) {   // גלגל: סיבוב סביב הציר, ואז היגוי
    float zc = float(tcV.w >> 20u) / 4095.0 * 16.0 - 8.0, r = float((tcV.w >> 12u) & 255u) / 255.0 * 0.64, xc = float((tcV.w >> 1u) & 2047u) / 2047.0 * 4.0 - 2.0;
    vec2 q = tcP.yz - vec2(r, zc);
    vAt = tcM == ${M.rim} ? vec2(${RIM_UV.map((v) => v.toFixed(6)).slice(0, 2).join(',')}) + q / r * vec2(${RIM_UV[2].toFixed(6)}, ${RIM_UV[3].toFixed(6)}) : vec2(0.0);
    float c = cos(iA.y), s = sin(iA.y);
    q = vec2(q.x * c + q.y * s, -q.x * s + q.y * c); tcN.yz = vec2(tcN.y * c + tcN.z * s, -tcN.y * s + tcN.z * c);
    tcP.yz = q + vec2(r, zc);
    if ((tcV.w & 1u) == 1u) { c = cos(iA.z); s = sin(iA.z); vec2 h = tcP.xz - vec2(xc, zc); tcP.xz = vec2(xc, zc) + vec2(h.x * c - h.y * s, h.x * s + h.y * c); tcN.xz = vec2(tcN.x * c - tcN.z * s, tcN.x * s + tcN.z * c); }
  }
  // הזוהר: משואה מסתובבת (הבזק כפול), פנסים ואורות בלם
  float tcPh = fract(uTime * 1.15 + tcNum * 0.37), tcFl = exp(-pow((tcPh - 0.18) * 11.0, 2.0)) + 0.7 * exp(-pow((tcPh - 0.42) * 11.0, 2.0));
  vGlo = tcM == ${M.beacon} ? 0.16 + tcBe * tcFl * mix(1.4, 3.2, uNight)
    : tcM == ${M.head} ? 0.12 + tcLi * mix(0.5, 2.6, uNight)
    : tcM == ${M.tail} ? 0.06 + tcLi * 0.9 * uNight + tcBr * mix(0.9, 1.8, uNight)
    : tcM == ${M.work} ? 0.1 + 2.6 * uNight * tcLi
    : tcM == ${M.led} ? mix(0.35, 1.6, uNight)
    : tcM == ${M.hivis} ? 0.06 + 0.16 * uNight
    : tcM == ${M.busglass} ? 3.2 * uNight * tcLi
    : tcM == ${M.cabin} ? 0.5 * uNight * tcLi
    : 0.0;
  vKm = vec4(TCM[tcM], float(tcM));`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vAt; varying vec4 vKm; varying float vGlo;\nuniform sampler2D uAtl; uniform float uNight; uniform vec3 uSky;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  { vec4 tcD = texture2D(uAtl, vAt);
    if (abs(vKm.w - ${f(M.belt)}) < 0.5) { float q = abs(fract(vAt.y) - 0.5), a = fwidth(vAt.y); diffuseColor.rgb *= mix(1.0 + 1.6 * (1.0 - smoothstep(0.09, 0.09 + a, q)), 1.35, clamp(a * 1.5, 0.0, 1.0)); }
    else diffuseColor.rgb = mix(diffuseColor.rgb, tcD.rgb, tcD.a * step(0.0001, vAt.x + vAt.y)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vKm.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vKm.y;')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * vGlo;
  if (vKm.z > 0.01) {   // השתקפות השמיים בזכוכית ובצבע — גם ב-low
    vec3 tcE = normalize(vViewPosition), tcR = inverseTransformDirection(reflect(-tcE, normal), viewMatrix);
    float tcF = pow(1.0 - max(0.0, dot(tcE, normal)), 3.0);
    vec3 tcK = mix(vec3(0.07, 0.075, 0.08), mix(vec3(0.5, 0.58, 0.66), vec3(0.16, 0.3, 0.5), clamp(tcR.y * 1.4, 0.0, 1.0)), smoothstep(-0.05, 0.07, tcR.y));
    totalEmissiveRadiance += tcK * vKm.z * (0.045 + 0.6 * tcF) * mix(1.0, 0.06, uNight);
  }`);
  };
  m.customProgramCacheKey = () => 'tc-ground-kit-3';
  m.name = 'ground-kit';
  return m;
}

/** ערכה אחת מכל הדגמים של build(builder); CH — משולשים למנה, cap — מנות */
export function makeKit(name, build, CH, cap) {
  const make = () => { const b = new Builder(); build(b); return b.pack(CH); };
  let P = make();
  const info = P.info;
  const tex = new THREE.DataTexture(P.data, P.w, P.h, THREE.RGBAIntegerFormat, THREE.UnsignedIntType);
  tex.internalFormat = 'RGBA32UI'; tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const bytes = P.data.byteLength; P = null;
  tex.onUpdate = () => { tex.image.data = null; };                       // אחרי ההעלאה אין צורך בעותק בזיכרון
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CH * 9), 3)); // רק מספר הקודקודים; המקום נשלף
  geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(CH * 9), 3, true));   // בלי נורמלים three מצייר פאות שטוחות; הערך עצמו נשלף
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  const iA = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); iA.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iA', iA);
  const mat = kitMaterial(tex), mesh = new THREE.InstancedMesh(geo, mat, cap);
  mesh.name = 'ground-' + name;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.count = 0;
  mesh.userData.tcShadowSet = true; mesh.castShadow = false; mesh.receiveShadow = true;   // צללים רכים משלנו (makeShadows)
  mesh.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  const mA = mesh.instanceMatrix.array, cA = mesh.instanceColor.array, A = iA.array, white = [1, 1, 1];
  let n = 0, tri = 0, drop = 0;
  return {
    mesh, info, bytes, CH,
    begin() { n = 0; tri = 0; },
    /** מוסיף דגם: m — מטריצה, c — [r,g,b] ליניארי לקודקודי ה-tint, spin / steer / st — ראו iA */
    add(kind, m, c = white, spin = 0, steer = 0, st = 0) {
      const I = info[kind]; if (!I) return; const e = m.elements;
      if (n + I.chunks > cap) { drop++; return; }
      for (let k = 0; k < I.chunks; k++, n++) { const o = n * 16; for (let i = 0; i < 16; i++) mA[o + i] = e[i]; const q = n * 4; A[q] = I.at + k * CH * 3; A[q + 1] = spin; A[q + 2] = steer; A[q + 3] = st; cA[n * 3] = c[0]; cA[n * 3 + 1] = c[1]; cA[n * 3 + 2] = c[2]; }
      tri += I.tris;
    },
    end() {
      mesh.count = n; mesh.visible = n > 0;
      if (n) for (const [a, s] of [[mesh.instanceMatrix, 16], [iA, 4], [mesh.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * s); a.needsUpdate = true; }   // רק מה שמלא
      return n;
    },
    tris: () => n * CH, real: () => tri, dropped: () => drop,
    kindTris: () => Object.fromEntries(Object.entries(info).map(([k, v]) => [k, v.tris])),
    /** הקשר של הכרטיס אבד וחזר — הנתונים נבנים שוב */
    restore() { const q = make(); tex.image.data = q.data; tex.needsUpdate = true; },
    dispose() { mesh.dispose(); geo.dispose(); mat.dispose(); tex.dispose(); },
  };
}

/** האטלס של הכיתובים (atlas.js): קנבס אחד, עולה פעם אחת */
export function makeAtlas() {
  const cv = document.createElement('canvas'); cv.width = ATLAS_W; cv.height = ATLAS_H; drawAtlas(cv.getContext('2d'));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; t.premultiplyAlpha = false;
  U.uAtl.value = t; return t;
}
