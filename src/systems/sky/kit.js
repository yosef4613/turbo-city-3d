// כלי הבנייה של השמיים: גאומטריה בצבע לקודקוד, וחומר אחד לכל מה שטס (מצנח, כדור, ספינה).
import * as THREE from 'three';
const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);
export const C = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), smooth = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const fx = (h) => Math.sin(h), fz = (h) => -Math.cos(h);
export const ils = (n) => '₪' + new Intl.NumberFormat('he-IL').format(Math.round(n));
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  add(g, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}, col = [1, 1, 1]) {
    const P = g.attributes.position, N = g.attributes.normal, I = g.index, base = this.p.length / 3;
    _m.compose(_v.set(...p), _q.setFromEuler(_e.set(...r)), new THREE.Vector3(...s)); _n.getNormalMatrix(_m);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i); _v.set(x, y, z).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z);
      _v.set(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z); this.c.push(...(typeof col === 'function' ? col(x, y, z) : col));
    }
    if (I) for (let i = 0; i < I.count; i++) this.i.push(base + I.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(base + i);
    g.dispose(); return this;
  }
  box(x, y, z, w, h, d, col, ry = 0) { return this.add(new THREE.BoxGeometry(w, h, d), { p: [x, y, z], r: [0, ry, 0] }, col); }
  rod(a, b, r, col, seg = 5, r2 = r) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), L = d.length() || 1e-3, g = new THREE.CylinderGeometry(r2, r, L, seg, 1); g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); return this.add(g, { p: a }, col); }
  build(extra) { const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); if (extra) extra(g, f); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
let mat = null;
/** בד, חבלים ונצרים: צבע לקודקוד, משני הצדדים */
export const cloth = () => mat || (mat = Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { name: 'sky-cloth' }));
export function mesh(geo, name, m = cloth()) { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = o.receiveShadow = false; o.userData.shadow = false; o.userData.tcShadowSet = true; return o; }
