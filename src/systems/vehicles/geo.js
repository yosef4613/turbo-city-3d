// כלי רכב — בונה גאומטריה: אוסף משולשים (בלי אינדקס) עם צבע לכל קודקוד, מסכת צבע (1 = צבע הרכב), מתכתיות/חספוס, וקבוצת אור.
// כל חלקי הרכב מתמזגים לכמה גאומטריות בלבד (≤ 6 קריאות ציור לרכב).
import * as THREE from 'three';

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
    for (const [k, w] of LAYOUT) { const a = new Float32Array(cap * w); a.set(this['_' + k].subarray(0, this.n * w)); this['_' + k] = a; }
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
