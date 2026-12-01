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

export class GeoBuilder {
  constructor() {
    this.pos = []; this.nor = []; this.uv = []; this.col = []; this.msk = []; this.mr = []; this.grp = [];
  }
  get count() { return this.pos.length / 3; }
  // a = { c:[r,g,b], m:0|1, mr:[metal,rough], g:group }
  vert(x, y, z, nx, ny, nz, a, u = 0, w = 0) {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.uv.push(u, w);
    const c = a.c || [1, 1, 1];
    this.col.push(c[0], c[1], c[2]);
    this.msk.push(a.m ? 1 : 0);
    const mr = a.mr || [0, 0.6];
    this.mr.push(mr[0], mr[1]);
    this.grp.push(a.g || 0);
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
  // kind: 'paint' (position, normal, uv, aPaint) | 'detail' (color, aMR, aGrp) | 'plain'
  build(kind) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    if (kind === 'paint') {
      g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      const n = this.count, pa = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        pa[i * 4] = this.col[i * 3]; pa[i * 4 + 1] = this.col[i * 3 + 1]; pa[i * 4 + 2] = this.col[i * 3 + 2]; pa[i * 4 + 3] = this.msk[i];
      }
      g.setAttribute('aPaint', new THREE.BufferAttribute(pa, 4));
      g.setAttribute('aDoor', new THREE.Float32BufferAttribute(this.grp, 1));
    } else if (kind === 'plain') {
      g.setAttribute('aDoor', new THREE.Float32BufferAttribute(this.grp, 1));
    } else if (kind === 'detail') {
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
      g.setAttribute('aMR', new THREE.Float32BufferAttribute(this.mr, 2));
      g.setAttribute('aGrp', new THREE.Float32BufferAttribute(this.grp, 1));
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
