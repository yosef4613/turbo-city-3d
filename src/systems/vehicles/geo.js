// כלי רכב — בונה גאומטריה: אוסף משולשים (בלי אינדקס) עם צבע לכל קודקוד, מסכת צבע (1 = צבע הרכב), מתכתיות/חספוס, וקבוצת אור.
// כל חלקי הרכב מתמזגים לכמה גאומטריות בלבד (≤ 6 קריאות ציור לרכב).
import * as THREE from 'three';
import { free } from '../../shared/free.js';

const _c = new THREE.Color();
// צבע (hex / '#rrggbb') → [r,g,b] לינאריים
export function lin(c) {
  _c.set(c);
  return [_c.r, _c.g, _c.b];
}

const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _m3 = new THREE.Matrix3();

// LOOK — נתוני מראה לכל דגם (סבב 7): buildCar ממלא, החומרים (paintMaterial) קוראים לפי הסוג:
// { gapsSide: [[z0,y0,z1,y1],…] מרווחי דלתות על הצד (במישור z–y, שני הצדדים), gapsTop: [[x0,z0,x1,z1],…] מכסה מנוע/תא מטען
//   (במישור x–z, מלמעלה), arches: [[z, r],…] מרכזי הקשתות ורדיוס, L, W, H, belt, gc } — הכול במערכת המקומית של הרכב.
export const LOOK = new Map();
// lookOf(type) — מהמטמון, ואם חסר — מחושב (mesh_car.js רושם את הפונקציה). כך החומרים מקבלים את הנתונים גם כשהגאומטריה
// נבנתה ב-Worker (geo_worker.js) — החישוב זול (צורה + פריסת דלתות, בלי גאומטריה)
let lookProvider = null;
export function setLookProvider(fn) { lookProvider = fn; }
export function lookOf(type) {
  let l = LOOK.get(type);
  if (!l && lookProvider) { l = lookProvider(type); if (l) LOOK.set(type, l); }
  return l || null;
}

// קבוצות האור (aGrp ברשת הפנסים): 0 פנסים ראשיים · 1 זנב/בלם · 2 רוורס · 3 איתות שמאל · 4 איתות ימין · 5 צופר אדום · 6 צופר כחול ·
// 7 עזר (שלט, תצוגה, ענבר) · 8/9 — לא אורות: הלוחית הקדמית/האחורית (טקסטורה מהאטלס)
export const LG = { head: 0, tail: 1, rev: 2, indL: 3, indR: 4, sirA: 5, sirB: 6, aux: 7, plateF: 8, plateR: 9 };
export const LIGHT_COLORS = ['#fff4e0', '#ff1a12', '#f4f4ff', '#ffa020', '#ffa020', '#ff1010', '#1a50ff', '#ffb020'];

// בונה עם מערכים מוקלדים שגדלים בהכפלה (בלי push ובלי המרות — בנייה מהירה, מעט איסוף זבל)
const LAYOUT = [['pos', 3], ['nor', 3], ['uv', 2], ['col', 3], ['msk', 1], ['mr', 2], ['grp', 1], ['ao', 1], ['tint', 1]];
export class GeoBuilder {
  constructor(cap = 4096) {
    this.n = 0; this.cap = cap;
    for (const [k, w] of LAYOUT) this['_' + k] = new Float32Array(cap * w);
  }
  get count() { return this.n; }
  _grow(min) {
    let cap = Math.ceil(this.cap * 1.5) + 16;
    while (cap < min) cap = Math.ceil(cap * 1.5);
    for (const [k, w] of LAYOUT) { const a = new Float32Array(cap * w); a.set(this['_' + k].subarray(0, this.n * w)); free(this['_' + k]); this['_' + k] = a; }
    this.cap = cap;
  }
  // המערכים בגודלם האמיתי (תצוגה, בלי העתקה)
  get pos() { return this._pos.subarray(0, this.n * 3); }
  get uv() { return this._uv.subarray(0, this.n * 2); }
  // a = { c:[r,g,b], m:0|1, mr:[metal,rough], g:group, ao: 0..1 (הסתרה — רק בגוף), t: סוג זכוכית (0 עדשת פנס, 1 חלון, 2 אטום) }
  vert(x, y, z, nx, ny, nz, a, u = 0, w = 0, ao) {
    const i = this.n;
    if (i >= this.cap) this._grow(i + 1);
    const P = this._pos, N = this._nor, U = this._uv, Cc = this._col, MR = this._mr;
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
    N[i * 3] = nx; N[i * 3 + 1] = ny; N[i * 3 + 2] = nz;
    U[i * 2] = u; U[i * 2 + 1] = w;
    const c = a.c;
    if (c) { Cc[i * 3] = c[0]; Cc[i * 3 + 1] = c[1]; Cc[i * 3 + 2] = c[2]; } else { Cc[i * 3] = 1; Cc[i * 3 + 1] = 1; Cc[i * 3 + 2] = 1; }
    this._msk[i] = a.m ? 1 : 0;
    const mr = a.mr;
    if (mr) { MR[i * 2] = mr[0]; MR[i * 2 + 1] = mr[1]; } else { MR[i * 2] = 0; MR[i * 2 + 1] = 0.6; }
    this._grp[i] = a.g || 0;
    this._ao[i] = ao !== undefined ? ao : a.ao != null ? a.ao : 1;
    this._tint[i] = a.t != null ? a.t : 1;
    this.n = i + 1;
  }
  // גאומטריה של three (עם אינדקס או בלי) אחרי מטריצה, עם תכונות קבועות
  addGeom(g, matrix, a) {
    const src = g.index ? g.toNonIndexed() : g;
    const p = src.attributes.position, n = src.attributes.normal, t = src.attributes.uv;
    if (matrix) _m3.getNormalMatrix(matrix);
    const flip = matrix && matrix.determinant() < 0;
    const cnt = p.count;
    const order = flip ? [0, 2, 1] : [0, 1, 2];
    for (let i = 0; i < cnt; i += 3) {
      for (const k of order) {
        const j = i + k;
        _v.fromBufferAttribute(p, j);
        if (n) _n.fromBufferAttribute(n, j); else _n.set(0, 1, 0);
        if (matrix) { _v.applyMatrix4(matrix); _n.applyMatrix3(_m3).normalize(); }
        this.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, a, t ? t.getX(j) : 0, t ? t.getY(j) : 0);
      }
    }
    if (src !== g) src.dispose();
    g.dispose();
  }
  box(cx, cy, cz, sx, sy, sz, a, ry = 0, rx = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(cx, cy, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
    this.addGeom(new THREE.BoxGeometry(sx, sy, sz), m, a);
  }
  // קופסה מעוגלת (פינות רכות) — לחלקים גדולים: תיבת משאית, מראות
  rbox(cx, cy, cz, sx, sy, sz, r, a, seg = 2, ry = 0) {
    this.addGeom(roundedBox(sx, sy, sz, r, seg), new THREE.Matrix4().makeRotationY(ry).setPosition(cx, cy, cz), a);
  }
  // קופסה עם פינות משופעות רכות — 44 משולשים: פאות שטוחות באמת (נורמל אחיד), והקימור רק בפס השפה ברוחב r (לא "כרית" כמו
  // rbox על קופסה גדולה). o: { ry, rx, rz, bot — חומר לקודקודים התחתונים (הצללה אפויה כלפי מטה), top — [sx, sz] הצרה של החלק העליון }
  cbox(cx, cy, cz, sx, sy, sz, r, a, o = {}) {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    r = Math.min(r, hx * 0.98, hy * 0.98, hz * 0.98);
    let m = null;
    if (o.ry || o.rx || o.rz) m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'));
    const tx = o.top ? o.top[0] : 1, tz = o.top ? o.top[1] : 1, bot = o.bot || a;
    // הקודקוד של פינה (sgn) על הפאה שהציר שלה ax
    const put = (g, ax) => {
      let x = g[0] * (ax === 0 ? hx : hx - r), z = g[2] * (ax === 2 ? hz : hz - r);
      const y = g[1] * (ax === 1 ? hy : hy - r);
      let nx = ax === 0 ? g[0] : 0, ny = ax === 1 ? g[1] : 0, nz = ax === 2 ? g[2] : 0;
      if (o.top) {
        const k = (y + hy) / sy;
        x *= 1 + (tx - 1) * k; z *= 1 + (tz - 1) * k;
        if (ax !== 1) { ny = ax === 0 ? (hx * (1 - tx)) / sy : (hz * (1 - tz)) / sy; const l = Math.hypot(1, ny); nx /= l; ny /= l; nz /= l; }
      }
      const a1 = g[1] < 0 ? bot : a;
      if (m) { _v.set(x, y, z).applyMatrix4(m); _n.set(nx, ny, nz).applyMatrix4(m); this.vert(_v.x + cx, _v.y + cy, _v.z + cz, _n.x, _n.y, _n.z, a1); } else this.vert(x + cx, y + cy, z + cz, nx, ny, nz, a1);
    };
    const tri = (q, flip) => { put(...q[0]); if (flip) { put(...q[2]); put(...q[1]); } else { put(...q[1]); put(...q[2]); } };
    for (let ax = 0; ax < 3; ax++) {
      const b = (ax + 1) % 3, c = (ax + 2) % 3;
      for (const s of [-1, 1]) {
        const g = (u, v) => { const k = [0, 0, 0]; k[ax] = s; k[b] = u; k[c] = v; return k; };
        const q = [[g(-1, -1), ax], [g(1, -1), ax], [g(1, 1), ax], [g(-1, 1), ax]];
        tri([q[0], q[1], q[2]], s < 0); tri([q[0], q[2], q[3]], s < 0);
      }
      // ארבע השפות שמקבילות לציר ax (בין הפאות b ו-c)
      for (const sb of [-1, 1]) for (const sc of [-1, 1]) {
        const g = (w) => { const k = [0, 0, 0]; k[ax] = w; k[b] = sb; k[c] = sc; return k; };
        const q = [[g(-1), b], [g(1), b], [g(1), c], [g(-1), c]], f = sb * sc > 0;
        tri([q[0], q[1], q[2]], f); tri([q[0], q[2], q[3]], f);
      }
    }
    for (const sx2 of [-1, 1]) for (const sy2 of [-1, 1]) for (const sz2 of [-1, 1]) {
      const g = [sx2, sy2, sz2];
      tri([[g, 0], [g, 1], [g, 2]], sx2 * sy2 * sz2 < 0);
    }
  }
  // גוף מעוגל לאורך מסלול (צינור פליטה, גפיים, מיכל דלק, מושב): pts — נקודות; rad — לכל נקודה רדיוס, או [rx, ry, e] (e —
  // סופר־אליפסה: 2 עגול, 3–4 "מרובע"); a — חומר או מערך לפי נקודה; o: { seg, cap0, cap1 — קצה מעוגל (true) או שטוח ('flat'),
  // ref — כיוון הציר rx (ברירת מחדל x) }. הנורמלים רציפים לאורך ולרוחב.
  sweep(pts, rad, a, o = {}) {
    const seg = o.seg || 8, ref = o.ref || [1, 0, 0];
    let P = pts, R = rad.map ? rad.map((q) => (Array.isArray(q) ? [q[0], q[1], q[2] || 2] : [q, q, 2])) : pts.map(() => [rad, rad, 2]);
    let A = Array.isArray(a) ? a.slice() : pts.map(() => a);
    const dir = (p, q) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / l, d[1] / l, d[2] / l]; };
    const flat0 = o.cap0 === 'flat', flat1 = o.cap1 === 'flat';
    const cap = (i, j) => { // קצה מעוגל: שתי טבעות
      const d = dir(P[j], P[i]), r = R[i], h = Math.min(r[0], r[1]) * (o.capK || 1);
      return [[0.7, 0.71], [1, 0.02]].map(([s, k]) => ({ p: [0, 1, 2].map((q) => P[i][q] + d[q] * h * s), r: [r[0] * k, r[1] * k, r[2]] }));
    };
    if (o.cap1 && !flat1) { const n = P.length - 1, c = cap(n, n - 1); for (const q of c) { P.push(q.p); R.push(q.r); A.push(A[n]); } }
    if (o.cap0 && !flat0) { const c = cap(0, 1); P = [c[1].p, c[0].p, ...P]; R = [c[1].r, c[0].r, ...R]; A = [A[0], A[0], ...A]; }
    // הטבעות במערך מוקלד אחד (בלי הקצאות לכל קודקוד — הבנייה רצה גם בחוט הראשי, ל-L1)
    const n = P.length, w = (seg + 1) * 6, G = new Float32Array(n * w), sn = new Float32Array(n * 2);
    for (let i = 0; i < n - 1; i++) {
      const a = P[i], b = P[i + 1], ds = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), dr = (R[i + 1][0] + R[i + 1][1] - R[i][0] - R[i][1]) / 2, l = Math.hypot(ds, dr) || 1;
      sn[i * 2] = ds / l; sn[i * 2 + 1] = -dr / l;
    }
    const cs = new Float32Array((seg + 1) * 2);
    for (let j = 0; j <= seg; j++) { const t = ((j % seg) / seg) * Math.PI * 2; cs[j * 2] = Math.cos(t); cs[j * 2 + 1] = Math.sin(t); }
    for (let i = 0; i < n; i++) {
      const p = P[i], T = dir(P[Math.max(0, i - 1)], P[Math.min(n - 1, i + 1)]);
      const k = ref[0] * T[0] + ref[1] * T[1] + ref[2] * T[2];
      let ux = ref[0] - T[0] * k, uy = ref[1] - T[1] * k, uz = ref[2] - T[2] * k;
      const l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
      const vx = T[1] * uz - T[2] * uy, vy = T[2] * ux - T[0] * uz, vz = T[0] * uy - T[1] * ux;
      const i0 = Math.max(0, i - 1) * 2, i1 = Math.min(n - 2, i) * 2, kr = sn[i0] + sn[i1], ks = sn[i0 + 1] + sn[i1 + 1];
      const rx = R[i][0], ry = R[i][1], e = R[i][2], ix = 1 / Math.max(rx, 1e-4), iy = 1 / Math.max(ry, 1e-4), e1 = 2 / e, e2 = 2 - 2 / e;
      for (let j = 0; j <= seg; j++) {
        const c = cs[j * 2], d = cs[j * 2 + 1];
        let pc = c, ps = d, nx = c * ix, ny = d * iy;
        if (e !== 2) {
          const ac = Math.abs(c), ad = Math.abs(d), sc = Math.sign(c), sd = Math.sign(d);
          pc = sc * ac ** e1; ps = sd * ad ** e1; nx = sc * ac ** e2 * ix; ny = sd * ad ** e2 * iy;
        }
        const nl = kr / (Math.sqrt(nx * nx + ny * ny) || 1), qx = pc * rx, qy = ps * ry;
        nx *= nl; ny *= nl;
        const mx = ux * nx + vx * ny + T[0] * ks, my = uy * nx + vy * ny + T[1] * ks, mz = uz * nx + vz * ny + T[2] * ks, ml = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
        const o = i * w + j * 6;
        G[o] = p[0] + ux * qx + vx * qy; G[o + 1] = p[1] + uy * qx + vy * qy; G[o + 2] = p[2] + uz * qx + vz * qy;
        G[o + 3] = mx / ml; G[o + 4] = my / ml; G[o + 5] = mz / ml;
      }
    }
    const put = (i, j) => { const o = i * w + j * 6; this.vert(G[o], G[o + 1], G[o + 2], G[o + 3], G[o + 4], G[o + 5], A[i]); };
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { put(i, j); put(i, j + 1); put(i + 1, j + 1); put(i, j); put(i + 1, j + 1); put(i + 1, j); }
    for (const [f, i, sg] of [[flat0, 0, -1], [flat1, n - 1, 1]]) if (f) {
      const T = dir(P[Math.max(0, i - 1)], P[Math.min(n - 1, i + 1)]), p = P[i], tx = T[0] * sg, ty = T[1] * sg, tz = T[2] * sg, a1 = A[i];
      const rim = (j) => { const o = i * w + j * 6; this.vert(G[o], G[o + 1], G[o + 2], tx, ty, tz, a1); };
      for (let j = 0; j < seg; j++) { this.vert(p[0], p[1], p[2], tx, ty, tz, a1); rim(sg > 0 ? j : j + 1); rim(sg > 0 ? j + 1 : j); }
    }
  }
  // גליל לאורך ציר: axis 'x'|'y'|'z'
  cyl(cx, cy, cz, r0, r1, len, axis, a, seg = 12, open = false) {
    const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, open);
    const m = new THREE.Matrix4();
    if (axis === 'x') m.makeRotationZ(-Math.PI / 2);
    else if (axis === 'z') m.makeRotationX(Math.PI / 2);
    m.setPosition(cx, cy, cz);
    this.addGeom(g, m, a);
  }
  // משולש בודד עם נורמל אחיד
  tri(p0, p1, p2, a) {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    this.vert(p0[0], p0[1], p0[2], nx, ny, nz, a);
    this.vert(p1[0], p1[1], p1[2], nx, ny, nz, a);
    this.vert(p2[0], p2[1], p2[2], nx, ny, nz, a);
  }
  quad(p0, p1, p2, p3, a) { this.tri(p0, p1, p2, a); this.tri(p0, p2, p3, a); }
  // הזזה של כל מה שנבנה עד עכשיו
  translate(x, y, z) {
    const P = this._pos;
    for (let i = 0; i < this.n * 3; i += 3) { P[i] += x; P[i + 1] += y; P[i + 2] += z; }
  }
  // צירוף בונה אחר (כל התכונות)
  append(o) {
    const m = this.n + o.n;
    if (m > this.cap) this._grow(m);
    for (const [k, w] of LAYOUT) this['_' + k].set(o['_' + k].subarray(0, o.n * w), this.n * w);
    this.n = m;
  }
  // הבונה לא ישמש שוב
  release() { for (const [k] of LAYOUT) free(this['_' + k]); }
  // kind: 'paint' (position, normal, uv, aPaint, aDoor, aAO) | 'detail' (color, aMR, aGrp) | 'plain' (aDoor, aTint)
  build(kind) {
    const n = this.n, cut = (k, w) => this['_' + k].slice(0, n * w);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(cut('pos', 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(cut('nor', 3), 3));
    if (kind === 'paint') {
      g.setAttribute('uv', new THREE.BufferAttribute(cut('uv', 2), 2));
      const pa = new Float32Array(n * 4), C = this._col, Mk = this._msk;
      for (let i = 0; i < n; i++) { pa[i * 4] = C[i * 3]; pa[i * 4 + 1] = C[i * 3 + 1]; pa[i * 4 + 2] = C[i * 3 + 2]; pa[i * 4 + 3] = Mk[i]; }
      g.setAttribute('aPaint', new THREE.BufferAttribute(pa, 4));
      g.setAttribute('aDoor', new THREE.BufferAttribute(cut('grp', 1), 1));
      g.setAttribute('aAO', new THREE.BufferAttribute(cut('ao', 1), 1));
    } else if (kind === 'plain') {
      g.setAttribute('aDoor', new THREE.BufferAttribute(cut('grp', 1), 1));
      g.setAttribute('aTint', new THREE.BufferAttribute(cut('tint', 1), 1));
    } else if (kind === 'detail') {
      g.setAttribute('color', new THREE.BufferAttribute(cut('col', 3), 3));
      g.setAttribute('aMR', new THREE.BufferAttribute(cut('mr', 2), 2));
      g.setAttribute('aGrp', new THREE.BufferAttribute(cut('grp', 1), 1));
    }
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

// קופסה מעוגלת: קופסה מחולקת שהקודקודים שלה "מעוגלים" לפי רדיוס — נורמלים חלקים בפינות
export function roundedBox(sx, sy, sz, r, seg = 2) {
  r = Math.min(r, sx / 2 - 1e-3, sy / 2 - 1e-3, sz / 2 - 1e-3);
  const g = new THREE.BoxGeometry(sx, sy, sz, seg * 2 + 1, seg * 2 + 1, seg * 2 + 1);
  const p = g.attributes.position, n = g.attributes.normal;
  const hx = sx / 2 - r, hy = sy / 2 - r, hz = sz / 2 - r;
  const v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // הנקודות הפנימיות מהחלוקה — פרוסות סביב הפינה
    c.set(Math.max(-hx, Math.min(hx, v.x)), Math.max(-hy, Math.min(hy, v.y)), Math.max(-hz, Math.min(hz, v.z)));
    const d = v.clone().sub(c);
    if (d.lengthSq() < 1e-12) continue;
    d.normalize();
    p.setXYZ(i, c.x + d.x * r, c.y + d.y * r, c.z + d.z * r);
    n.setXYZ(i, d.x, d.y, d.z);
  }
  return g;
}

// צורה דו־ממדית: מלבן מעוגל (לפנסים, לוחיות, גריל)
export function roundRectShape(w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
