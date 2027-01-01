// "הנשר" והים שלה (מכונה 66, m19–m20): כל התפאורה בקוד.
//   · בעולם, תמיד (WORLD): התורן שיוצא מהמים והמצוף המסומן (450,2720), והסלעים ליד האי עם מעבר צר ביניהם
//   · מתחת למים (buildDive): אוניית עץ ישנה עם נשר מגולף, קרקעית, פני הים מלמטה, קרני אור, להקת דגים ובועות —
//     סצנה בשכבה משלה (כמו חדרי הפנים), כך שבצלילה מציירים רק אותה
//   · עזרים לסירות: מצופים מתנדנדים, צוללנים בסירה, מנוף קטן, דולפין, רסס
// הכול דטרמיניסטי: בלי Math.random. צבעי קודקוד עם הצללה אפויה; חומרים רגילים בלבד.
import { flightView as FV } from '../../../shared/flight_view.js';
import * as THREE from 'three';
import { boatOutline } from '../../vehicles/mesh_boat.js';
import { addFx, removeFx } from '../jobs/fx.js';
import { dockPose } from '../dock.js';
import { drain } from '../../../shared/slice.js';

export const WRECK = { x: 450, z: 2720 };
// הסלעים ליד האי: שני מקבצים ומעבר ביניהם (x≈664), מצפון לדרך הביתה
export const ROCKS = {
  gate: { x: 664, z: 2212, half: 11 },
  list: [
    { x: 643, z: 2226, r: 6.2, h: 7.4 }, { x: 634, z: 2210, r: 7.4, h: 9.8 }, { x: 645, z: 2196, r: 4.4, h: 4.2 }, { x: 622, z: 2222, r: 4.6, h: 3.4 }, { x: 634, z: 2243, r: 2.8, h: 1.3 },
    { x: 684, z: 2224, r: 5.8, h: 6.2 }, { x: 694, z: 2208, r: 7.0, h: 8.8 }, { x: 682, z: 2194, r: 3.8, h: 3.6 }, { x: 706, z: 2222, r: 4.2, h: 3.0 }, { x: 679, z: 2240, r: 2.2, h: 1.0 },
  ],
  shoal: { x: 583, z: 2205 }, // כאן הסירה הרודפת עולה על שרטון (קרקעית רדודה אמיתית של האי)
};

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647 / 7); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = (t) => t * t * (3 - 2 * t); return lerp(lerp(hash(i, j), hash(i + 1, j), s(u)), lerp(hash(i, j + 1), hash(i + 1, j + 1), s(u)), s(v)); };
const C = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// ---------- בונה רשת: משולשים עם צבע (והצללה אפויה) ----------
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _nm = new THREE.Matrix3();
class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  // tri: נקודות [x,y,z], צבע אחד או שלושה, uv רשות
  tri(a, b, c, col, uv) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const cs = Array.isArray(col[0]) ? col : [col, col, col];
    [a, b, c].forEach((q, i) => { this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.c.push(...cs[i]); if (uv) this.u.push(uv[i][0], uv[i][1]); else this.u.push(0.5, 0.06); });
  }
  quad(a, b, c, d, col, uv) {
    const cs = Array.isArray(col[0]) ? col : [col, col, col, col];
    this.tri(a, b, c, [cs[0], cs[1], cs[2]], uv && [uv[0], uv[1], uv[2]]); this.tri(a, c, d, [cs[0], cs[2], cs[3]], uv && [uv[0], uv[2], uv[3]]);
  }
  // add: גאומטריה של three, מיקום/סיבוב/קנה מידה, וצבע (קבוע או fn(x,y,z,nx,ny,nz))
  add(g0, o, col) { return drain(this.addSteps(g0, o, col)); }
  // אותו דבר במנות (yield כל 128 קודקודים), לבנייה דחויה. nm מקומית: בין המנות בונים אחרים משתמשים ב-_nm
  *addSteps(g0, o, col) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...(o.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]), o.order || 'YXZ')), new THREE.Vector3(...(o.s || [1, 1, 1])));
    if (o.m) m.premultiply(o.m);
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      if ((i & 127) === 127) yield;
      _v.fromBufferAttribute(P, i).applyMatrix4(m); _w.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      this.p.push(_v.x, _v.y, _v.z); this.n.push(_w.x, _w.y, _w.z);
      this.c.push(...(typeof col === 'function' ? col(_v.x, _v.y, _v.z, _w.x, _w.y, _w.z) : col)); this.u.push(0.5, 0.06);
    }
    if (g !== g0) g.dispose();
    g0.dispose();
    return this;
  }
  // מוט בין שתי נקודות
  rod(a, b, r0, r1, col, seg = 6) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
    const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    return this.add(g, { m }, col);
  }
  box(w, h, d, o, col) { return this.add(new THREE.BoxGeometry(w, h, d), o, col); }
  // אפיית אור (לחומר בלי תאורה): k(nx,ny,nz,x,y,z) → מכפיל
  bake(fn) { for (let i = 0; i < this.p.length; i += 3) { const k = fn(this.n[i], this.n[i + 1], this.n[i + 2], this.p[i], this.p[i + 1], this.p[i + 2]); this.c[i] *= k; this.c[i + 1] *= k; this.c[i + 2] *= k; } return this; }
  transform(m) {
    _nm.getNormalMatrix(m);
    for (let i = 0; i < this.p.length; i += 3) {
      _v.set(this.p[i], this.p[i + 1], this.p[i + 2]).applyMatrix4(m); this.p[i] = _v.x; this.p[i + 1] = _v.y; this.p[i + 2] = _v.z;
      _w.set(this.n[i], this.n[i + 1], this.n[i + 2]).applyMatrix3(_nm).normalize(); this.n[i] = _w.x; this.n[i + 1] = _w.y; this.n[i + 2] = _w.z;
    }
    return this;
  }
  build(uv = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.computeBoundingSphere();
    return g;
  }
}
const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const ball = (r, a = 10, b = 8) => new THREE.SphereGeometry(r, a, b);
const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);

// חומר אחד לכל התפאורה בעולם (צבעי קודקוד) — נשאר בזיכרון, אין מה להדר באמצע משחק
let seaMat = null, foamMat = null;
export const seaMaterial = () => seaMat || (seaMat = Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide }), { name: 'ch4-sea' }));
export const foamMaterial = () => foamMat || (foamMat = Object.assign(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false }), { name: 'ch4-foam' }));

// ================= העולם: התורן, המצוף, הסלעים =================
function* mastSteps() {
  const G = new Geo(), wd = C('#6d5a45'), dark = C('#3f342a'), alg = C('#3d5236');
  const wood = (x, y, z) => mix(mix(wd, dark, 0.35 + 0.35 * noise2(y * 2.2, x * 9 + z * 7)), alg, smooth(1.3, -0.2, y) * 0.85);
  const tilt = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.1, 0, -0.17));
  const T = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(tilt).toArray();
  G.rod(T(0, -5, 0), T(0, 9.2, 0), 0.3, 0.15, wood, 9);
  const gy = (x) => 4.9 - x * 0.8; // המנור: קורה אחת, רק בצד אחד, ונטויה חזק למעלה (אין קורה שחוצה את התורן)
  G.rod(T(0, gy(0), 0.18), T(-3.1, gy(-3.1), 0.18), 0.13, 0.08, wood, 7);
  G.add(new THREE.CylinderGeometry(0.75, 0.6, 0.2, 10), { p: T(0, 7.0, 0), r: [0.1, 0, -0.17] }, wood); // הסלסלה של הצופה
  for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; G.rod(T(Math.cos(a) * 0.68, 7.05, Math.sin(a) * 0.68), T(Math.cos(a) * 0.78, 7.6, Math.sin(a) * 0.78), 0.035, 0.03, wood, 4); yield; }
  yield;
  // שארית המפרש: רצועות בד קרועות
  const cv = C('#b9ae93'), cv2 = C('#7d745f');
  for (let i = 0; i < 5; i++) {
    const x0 = -2.9 + i * 0.55, x1 = x0 + 0.5, L = 0.7 + 2.3 * hash(i, 3), y0 = gy(x0), y1 = gy(x1), bz = 0.34 + 0.3 * hash(i, 9);
    G.quad(T(x0, y0, 0.2), T(x1, y1, 0.2), T(x1 - 0.08, y1 - L * 0.55, bz), T(x0 + 0.05, y0 - L * 0.6, bz), [cv, cv, cv2, cv2]);
    G.tri(T(x0 + 0.05, y0 - L * 0.6, bz), T(x1 - 0.08, y1 - L * 0.55, bz), T(x0 + 0.2, y0 - L, bz * 0.6), [cv2, cv2, mul(cv2, 0.7)]);
  }
  yield;
  const rope = C('#4b4234');
  G.rod(T(-3.0, gy(-3), 0.18), T(0, 8.8, 0), 0.025, 0.025, rope, 4);
  G.rod(T(0, 8.4, 0), [3.4, -0.6, 2.4], 0.025, 0.025, rope, 4); G.rod(T(0, 8.4, 0), [2.6, -0.6, -3.2], 0.025, 0.025, rope, 4);
  yield;
  // ראש התורן: שבשבת בצורת נשר
  const br = C('#a87f35');
  G.add(ball(0.17, 8, 6), { p: T(0, 9.35, 0), s: [1, 1, 1.5] }, br); G.add(cone(0.06, 0.2, 5), { p: T(0, 9.42, -0.33), r: [-1.6, 0, 0] }, C('#d8b25a'));
  for (const s of [-1, 1]) G.tri(T(0, 9.42, 0.08), T(s * 0.75, 9.85, 0.26), T(0, 9.3, 0.3), br);
  yield;
  // שני שחפים על המנור
  const wh = C('#eef0ee'), gr = C('#8b949b'), yl = C('#e8a531');
  for (const [x, h] of [[-2.35, 0.4], [-3.0, -0.7]]) {
    yield;
    const q = T(x, gy(x) + 0.2, 0.18), m = new THREE.Matrix4().makeRotationY(h).setPosition(...q);
    G.add(ball(0.13, 8, 6), { m, p: [0, 0.02, 0], s: [0.8, 0.8, 1.6] }, (px, py, pz, nx, ny) => (ny > 0.15 ? gr : wh)); G.add(ball(0.075, 7, 6), { m, p: [0, 0.17, -0.14] }, wh); G.add(cone(0.022, 0.1, 4), { m, p: [0, 0.16, -0.24], r: [-1.57, 0, 0] }, yl);
  }
  yield;
  // המצוף: שחור־צהוב, עם שני כדורים (סכנה מבודדת), פנס ושלט
  const bx = 9.5, bz = 6, blk = C('#1c1f23'), ylw = C('#f0b400'), red = C('#c8281e');
  G.add(new THREE.CylinderGeometry(1.05, 0.75, 0.9, 14), { p: [bx, 0.15, bz] }, (x, y) => (y < 0.15 ? mul(blk, 1.4) : ylw));
  G.add(new THREE.CylinderGeometry(0.32, 0.8, 2.1, 10), { p: [bx, 1.6, bz] }, (x, y) => (y > 1.2 && y < 2.2 ? red : blk));
  for (const y of [3.05, 3.6]) G.add(ball(0.24), { p: [bx, y, bz] }, blk);
  G.rod([bx, 2.6, bz], [bx, 3.9, bz], 0.05, 0.05, blk, 5);
  G.box(1.5, 0.62, 0.06, { p: [bx, 1.72, bz + 0.72], r: [0, 0, 0] }, C('#f4f1e6')); for (const e of [-0.45, 0.45]) { G.tri([bx + e - 0.2, 1.5, bz + 0.76], [bx + e + 0.2, 1.5, bz + 0.76], [bx + e, 1.92, bz + 0.76], red); } G.box(0.1, 0.26, 0.02, { p: [bx, 1.79, bz + 0.76] }, blk); G.box(0.1, 0.09, 0.02, { p: [bx, 1.55, bz + 0.76] }, blk);
  yield;
  return G.build();
}

// מחולל: בבת אחת ~40 מ"ש (10 סלעים) — נבנה במנות (buildRocks)
function* rocksSteps(list) {
  const G = new Geo(), F = new Geo();
  const a = C('#8d8274'), b = C('#5c544b'), wet = C('#2e2c29'), alg = C('#4d5a34'), guano = C('#cfc9ba');
  for (let k = 0; k < list.length; k++) {
    const q = list[k];
    yield;
    const g = ico(1, 4), P = g.attributes.position, sx = 1 + 0.25 * (hash(k, 1) - 0.5), sz = 1 + 0.3 * (hash(k, 2) - 0.5);
    for (let i = 0; i < P.count; i++) {
      if ((i & 127) === 127) yield;
      _v.fromBufferAttribute(P, i);
      const an = Math.atan2(_v.z, _v.x), n = noise2(_v.x * 2.1 + k * 9, _v.z * 2.1 + _v.y * 1.7 + 5) * 0.55 + noise2(_v.x * 5.3 + _v.y * 4.1 + k, _v.z * 5.1) * 0.22;
      const ledge = 0.95 + 0.05 * Math.sign(Math.sin(_v.y * 11 + k * 2 + an * 0.9)); // מדרגות שכבה
      const r = (0.62 + n * 1.15) * ledge * (_v.y > 0 ? 1 - 0.25 * _v.y : 1);
      P.setXYZ(i, _v.x * q.r * sx * r, _v.y > 0 ? Math.pow(_v.y, 0.9) * q.h * (0.7 + 1.5 * noise2(_v.x * 3.1 + k * 7, _v.z * 3.1)) : _v.y * 5, _v.z * q.r * sz * r);
    }
    yield;
    g.computeVertexNormals();
    yield* G.addSteps(g, { p: [q.x, -0.25, q.z] }, (x, y, z, nx, ny) => {
      let c = mix(b, a, clamp(0.25 + 0.7 * ny + 0.5 * (noise2(x * 0.9, z * 0.9 + y) - 0.5)));
      if (y > q.h * 0.72 && ny > 0.55) c = mix(c, guano, 0.75 * noise2(x * 1.7, z * 1.7));
      c = mix(c, alg, smooth(0.95, 0.35, y) * smooth(-0.2, 0.25, y) * 0.75); c = mix(c, wet, smooth(0.45, -0.1, y));
      return mul(c, 0.62 + 0.38 * smooth(-0.3, q.h * 0.7, y));
    });
    // קצף סביב הסלע: טבעת לא סדירה
    yield;
    const n = 26, w = C('#f2f8f8'), o = C('#9fc4c6');
    for (let i = 0; i < n; i++) {
      const at = (j, e) => { const t = (j / n) * TAU, r = q.r * (0.86 + 0.24 * noise2(Math.cos(t) * 2 + k * 3, Math.sin(t) * 2)) * e + (e > 1 ? 0.6 + 0.9 * hash(j % n, k) : 0); return [q.x + Math.cos(t) * r * sx, 0.3, q.z + Math.sin(t) * r * sz]; };
      F.quad(at(i, 0.8), at(i + 1, 0.8), at(i + 1, 1.12), at(i, 1.12), [w, w, o, o]);
    }
  }
  yield;
  const rocks = G.build();
  yield;
  return { rocks, foam: F.build() };
}

const SEA = { api: null, defer: null, root: null, mast: null, rocks: null, foam: null, cols: [], stat: [], t: 0, q: false };
function seaRoot() {
  if (SEA.root) return SEA.root;
  const R = SEA.api('render');
  SEA.root = new THREE.Group(); SEA.root.name = 'ch4-sea';
  if (R && R.add) R.add(SEA.root);
  return SEA.root;
}
function dropMesh(k) { const m = SEA[k]; if (!m) return; m.removeFromParent(); m.geometry.dispose(); SEA[k] = null; }
// כמו buildRocks: עד deadline; true — יש עוד
function buildMast(deadline = Infinity) {
  if (SEA.mast || !SEA.mastWanted) return false;
  const it = SEA.mastIt || (SEA.mastIt = mastSteps());
  let st = it.next();
  while (!st.done) { if (performance.now() >= deadline) return true; st = it.next(); }
  SEA.mastIt = null;
  const m = new THREE.Mesh(st.value, seaMaterial());
  m.name = 'eagle-mast'; m.position.set(WRECK.x, 0, WRECK.z); m.castShadow = true; m.receiveShadow = true;
  seaRoot().add(m); SEA.mast = m;
  return false;
}
function dropMast() { SEA.mastWanted = false; SEA.mastIt = null; dropMesh('mast'); }
// מתקדם עד deadline; true — יש עוד. הרשתות וההתנגשות נכנסות רק כשהכול מוכן (אין מצב חצי־בנוי)
function buildRocks(deadline = Infinity) {
  if (SEA.rocks || !SEA.rocksWanted) return false;
  const it = SEA.rocksIt || (SEA.rocksIt = rocksSteps(ROCKS.list));
  let st = it.next();
  while (!st.done) { if (performance.now() >= deadline) return true; st = it.next(); }
  SEA.rocksIt = null;
  const g = st.value, m = new THREE.Mesh(g.rocks, seaMaterial()), f = new THREE.Mesh(g.foam, foamMaterial());
  m.name = 'island-rocks'; m.castShadow = true; m.receiveShadow = true; f.name = 'island-rocks-foam'; f.renderOrder = 2;
  seaRoot().add(m, f); SEA.rocks = m; SEA.foam = f;
  const Cy = SEA.api('city');
  if (Cy && Cy.addSolid) for (const q of ROCKS.list) { const r = q.r * 0.72, b = Cy.addSolid({ id: `ch4-rock-${q.x}-${q.z}`, minX: q.x - r, maxX: q.x + r, minZ: q.z - r, maxZ: q.z + r, y0: -3, y1: q.h, h: q.h + 3 }); if (b) SEA.cols.push(b); }
  return false;
}
function dropRocks() {
  SEA.rocksWanted = false; SEA.rocksIt = null;
  dropMesh('rocks'); dropMesh('foam');
  const Cy = SEA.api && SEA.api('city');
  for (const b of SEA.cols.splice(0)) if (Cy && Cy.removeSolid) Cy.removeSolid(b);
}
// נקרא מ-WORLD.tick (כל חצי שנייה) וגם מהשלבים של m19/m20 (גיבוי עד שהחיבור במנוע מגיע)
export function seaTick(api, dt = 0.5) {
  if (api) SEA.api = api;
  if (!SEA.api) return;
  if (SEA.foam) { SEA.t += dt; SEA.foam.position.y = 0.06 * Math.sin(SEA.t * 1.1); }
  let p = null;
  try { p = SEA.api('player').position(); } catch { p = null; }
  if (!p || !Number.isFinite(p.x)) return;
  const later = (key, fn, maxWaitMs = 1500) => { if (SEA.defer) SEA.defer((deadline) => fn(deadline) === true, { key, maxWaitMs }); else fn(); };
  const dm = Math.hypot(p.x - WRECK.x, p.z - WRECK.z), dr = Math.hypot(p.x - ROCKS.gate.x, p.z - ROCKS.gate.z);
  // r5-fly: חולפים מהר באוויר — לא בונים (בנייה של 8–16 מ"ש)
  if (dm < 900 && !SEA.mast && !FV.fast) {
    SEA.mastWanted = true;
    if (dm < 150) buildMast(); else later('ch4-mast', buildMast, 100);
  } else if (dm > 1050) dropMast();
  if (dr < 400 && !SEA.rocks && !FV.fast) {
    SEA.rocksWanted = true;
    // כבר ממש ליד (קפיצה למקום): ההתנגשות נדרשת עכשיו — מסיימים במקום. אחרת במנות; maxWaitMs קצר שגם בפריימים מלאים זה יתקדם
    if (dr < 150) buildRocks(); else later('ch4-rocks', buildRocks, 100);
  } else if (dr > 520) dropRocks();
}
// חימום מראש: קבוצה נסתרת (לא מצוירת אף פעם) עם רשת זעירה לכל צירוף חומר + סוג רשת של m19/m20. הקומפילציה של מסך הטעינה
// (render/precompile) עוברת גם על נסתרים — כך אין תוכנית שיידר חדשה באמצע משחק, והקבוצה מחזיקה את התוכניות בחיים
function buildWarm() {
  if (SEA.warm || typeof document === 'undefined') return;
  const root = new THREE.Group(); root.name = 'ch4-warm'; root.visible = false; root.position.set(WRECK.x, -60, WRECK.z);
  const c = document.createElement('canvas'); c.width = c.height = 4; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const G = new Geo(); G.box(0.1, 0.1, 0.1, {}, [1, 1, 1]); const g = G.build(), gu = G.build(true), pl = new THREE.PlaneGeometry(0.1, 0.1), B = (o) => new THREE.MeshBasicMaterial(o), D2 = THREE.DoubleSide;
  const put = (geo, m, n = 0, sh = false) => { const o = n ? new THREE.InstancedMesh(geo, m, n) : new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = sh; o.frustumCulled = false; root.add(o); return o; };
  SEA.warmSea = put(g, seaMaterial(), 0, true); put(g, seaMaterial(), 1, true); put(g, foamMaterial());
  const plate = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, side: D2, forceSinglePass: true });
  // שלטים ולוחות של המשימות וסיפורי הצד (props.js plane, act_zone_props z_flag): שני צדדים, אטום, שקוף ועם סף. בלי זה: עצירה של חצי שנייה בנסיעה ליד המאפייה
  const D3 = (o) => put(pl, new THREE.MeshStandardMaterial({ map: t, side: D2, ...o })); D3({}); D3({ transparent: true, alphaTest: 0.3 });
  // דוכני הדיג (fishing/life: קופסאות בצבע אחד) וזוהר של פנס (st7_kit glow)
  put(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshLambertMaterial({ color: 0xffffff }));
  root.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
  put(pl, plate); put(pl, B({ color: 0xffffff }), 1); put(pl, B({ transparent: true, depthWrite: false }), 1); // לוח השם, רסס, עשן ובועות
  const pn = new THREE.PlaneGeometry(0.1, 0.1); pn.deleteAttribute('normal'); put(pn, B({ map: t, transparent: true, depthWrite: false, side: D2, forceSinglePass: true })); put(pl, B({ map: t, alphaTest: 0.5, side: D2 })); // הזרם, חצי המפה
  const wood = B({ map: t, vertexColors: true, side: D2 }); put(gu, wood); put(gu, wood, 1); // האונייה והקרקעית, עשב ודגים
  put(g, B({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); put(gu, B({ map: t, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: D2, fog: false, forceSinglePass: true })); // הכיפה והקרניים
  put(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0xd9391f, roughness: 0.8 })); // החוט והחבל
  const R = SEA.api('render'); if (R && R.add) R.add(root);
  SEA.warm = root;
}
// חימום לפני הסצנה שבה יוסף הוא "בובה" (החוט, הקפיצה, הכננת), ולפני הצלילה (אורות אחרים = תוכניות אחרות). בהתקרבות, לא ברגע עצמו
export function heat(E, D = null) {
  const R = E.api('render'), PL = E.api('player'), r = R && R.renderer && R.renderer(), sc = r && R.scene(), cam = r && R.camera(); if (!r || !r.compile || !cam) return false;
  const y = sc.getObjectByName('yosef'), had = PL.puppetOn && PL.puppetOn(), p = PL.position();
  if (!had) PL.puppet({ x: p.x, y: p.y, z: p.z, heading: p.heading || 0, visible: false });
  try {
    if (y) r.compile(y, cam, sc);
    if (D) {
      const L = cam.layers.mask, v = D.root.visible; cam.layers.set(DIVE_LAYER); if (!D.root.parent && R.add) R.add(D.root); D.root.visible = true;
      // (D.root כבר בסצנה: traverseVisible ריק — אחרת האורות נספרים פעמיים והתוכניות לא מתאימות לציור)
      const all = { traverseVisible() {}, traverse(f) { D.root.traverse(f); if (y) y.traverse(f); if (SEA.warmSea) f(SEA.warmSea); } };
      try { r.compile(all, cam, sc); if (r.initTexture) D.root.traverse((o) => { if (o.material && o.material.map) r.initTexture(o.material.map); }); } finally { cam.layers.mask = L; D.root.visible = v; }
    }
  } catch (e) { console.warn('ch4: חימום נכשל', e && e.message); } finally { if (!had) PL.puppet(null); }
  return true;
}
export const WORLD = {
  init(ctx) { SEA.api = (id) => ctx.api(id); SEA.defer = typeof ctx.defer === 'function' ? (f, o) => ctx.defer(f, o) : null; buildWarm(); },
  tick(dt) { seaTick(null, dt); },
  dispose() { if (!SEA.api) return; dropMast(); dropRocks(); if (SEA.warm) { SEA.warm.removeFromParent(); SEA.warm = SEA.warmSea = null; } if (SEA.root) { const R = SEA.api('render'); if (R && R.remove) R.remove(SEA.root); SEA.root.removeFromParent(); SEA.root = null; } },
};

// ================= מצופים מתנדנדים (InstancedMesh אחד) =================
// חץ על השלט: בכיוון ‎+X המקומי. מי שבא מ-‎+Z רואה חץ ימינה; מצוף מסובב בחצי סיבוב — שמאלה
function buoyGeo() {
  const G = new Geo(), or = C('#ff6a1a'), wh = C('#f6f4ec'), dk = C('#23282e'), gn = C('#0e6b4a');
  G.add(new THREE.CylinderGeometry(0.95, 0.62, 0.75, 14), { p: [0, 0.1, 0] }, (x, y) => (y > 0.1 ? or : mul(dk, 1.6)));
  G.add(new THREE.TorusGeometry(0.93, 0.13, 6, 16), { p: [0, 0.32, 0], r: [1.5708, 0, 0] }, dk);
  G.add(new THREE.CylinderGeometry(0.3, 0.72, 1.5, 10), { p: [0, 1.15, 0] }, (x, y) => (y > 0.85 && y < 1.45 ? wh : or));
  G.rod([0, 1.8, 0], [0, 3.35, 0], 0.05, 0.05, dk, 6);
  G.box(1.7, 0.95, 0.07, { p: [0, 2.75, 0] }, gn);
  G.box(1.8, 0.07, 0.1, { p: [0, 3.24, 0] }, wh); G.box(1.8, 0.07, 0.1, { p: [0, 2.26, 0] }, wh);
  for (const z of [0.045, -0.045]) { G.quad([-0.62, 2.62, z], [0.12, 2.62, z], [0.12, 2.88, z], [-0.62, 2.88, z], wh); G.tri([0.12, 2.4, z], [0.68, 2.75, z], [0.12, 3.1, z], wh); }
  G.add(ball(0.12, 8, 6), { p: [0, 3.42, 0] }, C('#ffd23f'));
  return G.build();
}
// list: [{x,z,h, s}] · tick(t): נדנוד. hide(i): מורידים מצוף
export function createBuoys(E, list, name = 'buoys') {
  const g = buoyGeo(), m = new THREE.InstancedMesh(g, seaMaterial(), Math.max(1, list.length)), o = new THREE.Object3D();
  m.name = 'ch4-' + name; m.castShadow = true; m.frustumCulled = false;
  const R = E.api('render');
  if (R && R.add) R.add(m);
  const kick = list.map(() => 0);
  const api = {
    list, mesh: m,
    kick(i) { kick[i] = 1; }, // סירה עברה ליד: המצוף מתנדנד חזק
    tick(t, dt = 1 / 60) {
      list.forEach((q, i) => {
        kick[i] = Math.max(0, kick[i] - dt * 0.35);
        const a = 0.06 + kick[i] * 0.3;
        o.position.set(q.x, 0.08 + 0.13 * Math.sin(t * 1.3 + i * 1.7), q.z);
        o.rotation.set(a * Math.sin(t * 1.9 + i), -(q.h || 0) + 0.05 * Math.sin(t * 0.6 + i), a * Math.cos(t * 1.6 + i * 2.1), 'YXZ');
        o.scale.setScalar(q.s || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    },
    dispose() { if (R && R.remove) R.remove(m); m.removeFromParent(); g.dispose(); m.dispose(); },
  };
  api.tick(0);
  return api;
}
// סימון העגינה: ארבעה מצופים קטנים וחבל ביניהם, ופסים על שפת הרציף
export function dockMarkGeo(w, l) {
  const G = new Geo(), y = C('#ffc400'), wh = C('#f7f4ea'), r = C('#d8391f');
  for (const x of [-w / 2, w / 2]) for (const z of [-l / 2, l / 2]) { G.add(ball(0.42, 10, 8), { p: [x, 0.16, z] }, (a, b) => (b > 0.16 ? y : r)); G.rod([x, 0.4, z], [x, 1.7, z], 0.03, 0.03, wh, 5); G.quad([x, 1.7, z], [x, 1.7, z + 0.55], [x, 1.35, z + 0.5], [x, 1.35, z], r); }
  const N = 12;
  for (let i = 0; i < N; i++) for (const x of [-w / 2, w / 2]) G.add(ball(0.13, 6, 5), { p: [x, 0.12, -l / 2 + (l * (i + 0.5)) / N] }, i % 2 ? wh : r);
  return G.build();
}
// השכן ששותה תה: שולחן קטן וכוס
export function teaGeo() {
  const G = new Geo(), wd = C('#8a5a33'), wh = C('#f3f0e6'), st = C('#2f6f86');
  G.add(new THREE.CylinderGeometry(0.33, 0.33, 0.04, 14), { p: [0, 0.62, 0] }, wd); G.rod([0, 0, 0], [0, 0.6, 0], 0.03, 0.03, C('#3a3f45'), 6); G.add(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 10), { p: [0, 0.02, 0] }, C('#3a3f45'));
  G.add(new THREE.CylinderGeometry(0.045, 0.035, 0.1, 10), { p: [0.1, 0.69, -0.08] }, C('#b8561f')); G.add(ball(0.11, 10, 8), { p: [-0.1, 0.74, 0.05], s: [1, 0.85, 1] }, st); G.add(cone(0.02, 0.14, 6), { p: [-0.23, 0.78, 0.05], r: [0, 0, 0.9] }, st); G.add(ball(0.025, 6, 5), { p: [-0.1, 0.85, 0.05] }, wh);
  // הכיסא שלו (המושב בגובה 0.45, מאחורי השולחן)
  G.box(0.46, 0.05, 0.44, { p: [0, 0.44, 0.72] }, st); G.box(0.46, 0.5, 0.04, { p: [0, 0.75, 0.95], r: [0.12, 0, 0] }, st);
  for (const x of [-0.2, 0.2]) for (const z of [0.54, 0.9]) G.rod([x, 0, z], [x, 0.44, z], 0.018, 0.018, wh, 5);
  return G.build();
}

// ================= צוללנים בסירה, מנוף, דולפין, רסס =================
// שלושה גברים בסירה של מגה־מוטורס: נהג ושני צוללנים עם בלונים. ילד של object3d של הסירה (קדימה ‎-Z)
export function crewGeo() {
  const G = new Geo(), sk = C('#b98262'), bl = C('#15181c'), ye = C('#e8b21c'), gy = C('#59636c'), rd = C('#b3201d');
  const man = (x, y, z, h, o) => {
    const m = new THREE.Matrix4().makeRotationY(h).setPosition(x, y, z), top = o.top;
    G.add(new THREE.CapsuleGeometry(0.2, 0.36, 3, 9), { m, p: [0, 0.42, 0], s: [1.12, 1, 0.8] }, top); // גוף
    G.add(ball(0.125, 10, 8), { m, p: [0, 0.98, -0.02], s: [0.92, 1.1, 1] }, (px, py, pz, nx, ny, nz) => (o.hood && (py > y + 1.02 || nx * -Math.sin(h) + nz * Math.cos(h) > 0.25) ? bl : sk));
    for (const s of [-1, 1]) {
      const hand = o.wheel ? [s * 0.16, 0.5, -0.5] : [s * 0.24, 0.12, -0.34];
      G.add(new THREE.CapsuleGeometry(0.062, 0.24, 2, 6), { m, p: [s * 0.27, 0.52, -0.08], r: [0.5, 0, s * 0.25] }, top); G.add(new THREE.CapsuleGeometry(0.052, 0.24, 2, 6), { m, p: [(s * 0.27 + hand[0]) / 2, (0.36 + hand[1]) / 2, (-0.16 + hand[2]) / 2], r: [1.1, 0, 0] }, top); G.add(ball(0.055, 6, 5), { m, p: hand }, sk);
      G.add(new THREE.CapsuleGeometry(0.085, 0.34, 2, 7), { m, p: [s * 0.12, 0.08, -0.24], r: [1.5, 0, 0] }, o.legs); G.add(new THREE.CapsuleGeometry(0.07, 0.3, 2, 6), { m, p: [s * 0.12, -0.16, -0.5], r: [0.15, 0, 0] }, o.legs);
    }
    if (o.tank) { G.add(new THREE.CapsuleGeometry(0.105, 0.44, 3, 9), { m, p: [0, 0.48, 0.27] }, ye); G.add(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 6), { m, p: [0, 0.83, 0.27] }, gy); G.box(0.2, 0.09, 0.05, { m, p: [0, 1.0, -0.12] }, C('#49a7c9')); }
    if (o.cap) { G.add(ball(0.135, 9, 6), { m, p: [0, 1.05, 0], s: [1, 0.62, 1.05] }, rd); G.box(0.2, 0.02, 0.16, { m, p: [0, 1.05, -0.17] }, rd); }
    if (o.beard) G.add(ball(0.1, 8, 6), { m, p: [0, 0.9, -0.06], s: [0.95, 0.8, 0.8] }, C('#2b221b'));
  };
  man(-0.45, 1.42, 0.3, 0, { top: C('#c3c8cc'), legs: C('#2a2f36'), wheel: true, cap: true, beard: true });
  man(0.52, 1.4, 1.5, -0.35, { top: bl, legs: bl, hood: true, tank: true });
  man(-0.5, 1.4, 1.62, 0.5, { top: bl, legs: bl, hood: true, tank: true });
  return G.build();
}
// מנוף קטן לירכתיים של "הדולפין" (ילד של הסירה)
export const DAVIT = { tip: [0.15, 3.25, 3.55] };
export function davitGeo() {
  const G = new Geo(), or = C('#e2571c'), st = C('#aab3ba'), dk = C('#2a2f35');
  G.add(new THREE.CylinderGeometry(0.16, 0.2, 0.12, 10), { p: [0.98, 1.06, 2.25] }, dk);
  G.rod([0.98, 1.05, 2.25], [0.9, 2.7, 2.4], 0.075, 0.065, or, 8); G.rod([0.9, 2.65, 2.4], DAVIT.tip, 0.06, 0.045, or, 8); G.rod([0.94, 1.9, 2.32], [0.52, 2.95, 2.96], 0.03, 0.03, st, 5);
  G.add(new THREE.CylinderGeometry(0.13, 0.13, 0.26, 12), { p: [0.98, 1.55, 2.1], r: [0, 0, 1.5708] }, C('#c9b27c')); for (const x of [0.84, 1.12]) G.add(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 12), { p: [x, 1.55, 2.1], r: [0, 0, 1.5708] }, st);
  G.add(new THREE.TorusGeometry(0.08, 0.03, 6, 12), { p: DAVIT.tip }, st);
  return G.build();
}
export function dolphinGeo() {
  const top = C('#4d6272'), bel = C('#d7dedf'), G = new Geo();
  const prof = [[-1.28, 0.02], [-1.15, 0.05], [-0.98, 0.075], [-0.9, 0.15], [-0.7, 0.235], [-0.35, 0.3], [0, 0.31], [0.4, 0.26], [0.8, 0.16], [1.1, 0.075], [1.25, 0.04]], S = 12;
  const at = (i, j) => { const [z, r] = prof[i], a = (j / S) * TAU, by = 0.1 * Math.cos((z + 0.1) * 1.25); return [Math.sin(a) * r * 0.92, by + Math.cos(a) * r - (z < -0.92 ? 0.05 : 0), z]; };
  const cl = (i, j) => { const a = (j / S) * TAU; return mix(bel, top, smooth(-0.55, 0.15, Math.cos(a) + (hash(i, 4) - 0.5) * 0.2)); };
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < S; j++) G.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), [cl(i, j), cl(i + 1, j), cl(i + 1, j + 1), cl(i, j + 1)]);
  G.tri([0, 0.38, -0.12], [0, 0.72, 0.32], [0, 0.34, 0.3], top); G.tri([0.01, 0.38, -0.12], [0.01, 0.34, 0.3], [0.01, 0.72, 0.32], top);
  for (const s of [-1, 1]) { G.tri([s * 0.22, 0, -0.5], [s * 0.66, -0.22, -0.12], [s * 0.24, -0.03, -0.24], top); G.tri([0, 0.0, 1.16], [s * 0.42, -0.02, 1.52], [0, -0.02, 1.36], top); G.add(ball(0.025, 6, 5), { p: [s * 0.15, 0.1, -0.84] }, C('#101418')); }
  return G.build();
}
// רסס וטיפות: burst(x,y,z,n,עוצמה)
export function createSpray(E, n = 48, smoke = false) {
  const g = smoke ? new THREE.IcosahedronGeometry(0.11, 1) : new THREE.TetrahedronGeometry(0.06), m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(smoke ? { color: 0x8d9296, transparent: true, opacity: 0.3, depthWrite: false } : { color: 0xe9f6f8 }), n), o = new THREE.Object3D(), P = [];
  for (let i = 0; i < n; i++) P.push({ t: 9, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, s: 1 });
  m.name = smoke ? 'ch4-smoke' : 'ch4-spray'; m.frustumCulled = false; m.count = n;
  const R = E.api('render'); if (R && R.add) R.add(m);
  let k = 0, live = 0;
  const put = (i) => { const q = P[i]; o.position.set(q.x, q.y, q.z); o.rotation.set(q.t * 5, q.t * 7 + i, 0); o.scale.setScalar(q.y < -0.4 || (smoke && q.t > 1.9) ? 0.0001 : smoke ? q.s * (0.5 + q.t * 0.85) * (1 - clamp(q.t / 1.9) ** 3) : q.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
  for (let i = 0; i < n; i++) put(i);
  m.visible = false;
  return {
    burst(x, y, z, c = 20, pw = 1) { for (let i = 0; i < c; i++) { const q = P[k = (k + 1) % n], a = hash(k, i, 7) * TAU, r = 0.4 + hash(k, i, 3); q.x = x; q.y = y; q.z = z; q.vx = Math.cos(a) * r * 1.8 * pw; q.vz = Math.sin(a) * r * 1.8 * pw; q.vy = (smoke ? 0.5 + 0.7 * hash(i, k, 5) : 2 + 3.2 * hash(i, k, 5)) * pw; if (smoke) { q.vx *= 0.35; q.vz *= 0.35; } q.s = (0.7 + 1.6 * hash(i, 11, k)) * Math.min(1.5, 0.5 + pw * 0.6); q.t = 0; } live = 2.4; m.visible = true; },
    drip(x, y, z) { const q = P[k = (k + 1) % n]; q.x = x + (hash(k, 1) - 0.5) * 0.6; q.z = z + (hash(k, 2) - 0.5) * 0.4; q.y = y; q.vx = q.vz = 0; q.vy = 0; q.s = 0.55; q.t = 0; live = 1.5; m.visible = true; },
    tick(dt) { if (live <= 0) return; live -= dt; for (let i = 0; i < n; i++) { const q = P[i]; q.t += dt; if (!smoke) q.vy -= 9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; put(i); } m.instanceMatrix.needsUpdate = true; if (live <= 0) m.visible = false; },
    dispose() { if (R && R.remove) R.remove(m); m.removeFromParent(); g.dispose(); m.material.dispose(); m.dispose(); },
  };
}
// הזרם: רצועת קצף שזורמת על המים לאורך קו (טקסטורה שנגללת)
export function createStream(E, pts, w = 15) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const q = c.getContext('2d'), r = rng(77);
  for (let i = 0; i < 46; i++) { const x = 8 + r() * 112, y = r() * 256, l = 26 + r() * 90, a = (0.25 + r() * 0.6) * Math.sin((x / 128) * Math.PI); for (const dy of [0, -256, 256]) { const g = q.createLinearGradient(0, y + dy, 0, y + dy + l); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.35, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(x, y + dy, 1.5 + r() * 3.5, l); } }
  const tex = new THREE.CanvasTexture(c); tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const p = [], uv = [], ix = []; let s = 0;
  pts.forEach((a, i) => { const b = pts[Math.min(pts.length - 1, i + 1)], z = pts[Math.max(0, i - 1)], dx = b[0] - z[0], dz = b[1] - z[1], L = Math.hypot(dx, dz) || 1; if (i) s += Math.hypot(a[0] - pts[i - 1][0], a[1] - pts[i - 1][1]); for (const e of [-1, 1]) { p.push(a[0] - (dz / L) * e * w / 2, 0.34, a[1] + (dx / L) * e * w / 2); uv.push(e < 0 ? 0 : 1, -s / 34); } if (i) { const k = i * 2; ix.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })); m.name = 'ch4-current'; m.renderOrder = 2;
  const R = E.api('render'); if (R && R.add) R.add(m);
  return {
    // האם הנקודה בתוך הזרם, והכיוון שלו
    at(x, z) { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), t = ((x - a[0]) * dx + (z - a[1]) * dz) / L; if (t < 0 || t > L) continue; const d = Math.abs((x - a[0]) * dz - (z - a[1]) * dx) / L; if (d < w / 2 + 2) return { dx: dx / L, dz: dz / L, k: 1 - smooth(w / 2 - 1, w / 2 + 2, d) }; } return null; },
    tick(dt) { tex.offset.y = (tex.offset.y + dt * 0.26) % 1; },
    dispose() { if (R && R.remove) R.remove(m); m.removeFromParent(); g.dispose(); tex.dispose(); m.material.dispose(); },
  };
}

// ================= מתחת למים =================
export const DIVE_LAYER = 14;
const SHIP = { L: 27, z0: 13, H: 5, W: 3.7 };
const SHIP_M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.035, 0.28, 0.13, 'YXZ')).setPosition(0, -17.6, 0);
const SHIP_I = SHIP_M.clone().invert();
const zu = (z) => (SHIP.z0 - z) / SHIP.L; // z → u (0 ירכתיים, 1 חרטום)
const uz = (u) => SHIP.z0 - u * SHIP.L;
const hullW = (u) => SHIP.W * (u > 0.58 ? Math.pow(Math.max(0, 1 - Math.pow((u - 0.58) / 0.42, 2.1)), 0.72) : u < 0.35 ? 0.7 + 0.3 * Math.sin((clamp(u) / 0.35) * 1.5708) : 1);
const keelY = (u) => (u > 0.8 ? 2.3 * Math.pow((u - 0.8) / 0.2, 2) : 0);
const deckY = (u) => SHIP.H + (u > 0.45 ? 1.35 * Math.pow((u - 0.45) / 0.55, 2) : 0.9 * Math.pow((0.45 - u) / 0.45, 2));
const secX = (s) => Math.pow(1 - Math.pow(1 - s, 2.4), 0.62);
const HATCH = { z0: -2.7, z1: 0.5, x: 1.3 };
const HOLD = { z0: -5.6, z1: 3.3, floor: 1.15 };
export const CHEST_AT = [1.15, 1.2, -3.7];
export const seabedY = (x, z) => -17.1 + 0.55 * noise2(x * 0.11 + 7, z * 0.11) + 0.22 * Math.sin(x * 0.7 + 2.2 * noise2(x * 0.2, z * 0.2)) * 0.5 - 0.5 * Math.exp(-((x * x + z * z) / 150)) + 0.0009 * Math.max(0, Math.hypot(x, z) - 18) ** 2 * 1.6;

// אטלס: סיבי עץ (למעלה), פס לבן (לצבע אחיד) ושם האונייה
function woodAtlas() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const q = c.getContext('2d'), r = rng(5);
  q.fillStyle = '#fff'; q.fillRect(0, 0, 512, 512);
  const y0 = 0, H = 384;
  q.fillStyle = '#cfcac2'; q.fillRect(0, y0, 512, H);
  for (let i = 0; i < 420; i++) { const y = r() * H, a = 0.06 + r() * 0.2; q.strokeStyle = r() < 0.7 ? `rgba(40,28,18,${a})` : `rgba(255,250,235,${a})`; q.lineWidth = 0.6 + r() * 2; q.beginPath(); q.moveTo(0, y); for (let x = 0; x <= 512; x += 64) q.lineTo(x, y + Math.sin(x * 0.02 + i) * 3); q.stroke(); }
  for (let i = 0; i < 26; i++) { const x = r() * 512, y = r() * H; q.fillStyle = 'rgba(28,20,14,.45)'; q.beginPath(); q.ellipse(x, y, 4 + r() * 7, 2 + r() * 3, 0, 0, TAU); q.fill(); }
  for (let i = 0; i < 90; i++) { q.fillStyle = `rgba(225,232,220,${0.1 + r() * 0.3})`; q.beginPath(); q.arc(r() * 512, r() * H, 1 + r() * 3, 0, TAU); q.fill(); }
  // השם על לוח העץ
  q.fillStyle = '#8b6a45'; q.fillRect(0, 388, 512, 92); q.strokeStyle = '#d8b25a'; q.lineWidth = 6; q.strokeRect(8, 396, 496, 76);
  q.fillStyle = '#ecd08a'; q.font = '800 64px "Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.direction = 'rtl'; q.fillText('הנשר', 256, 437);
  q.fillStyle = '#fff'; q.fillRect(0, 482, 512, 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function causticTex() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const q = c.getContext('2d'), im = q.createImageData(N, N), r = rng(21), P = [];
  for (let i = 0; i < 34; i++) P.push([r() * N, r() * N]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let a = 1e9, b = 1e9; const wx = x + 7 * Math.sin((y / N) * TAU * 2), wy = y + 7 * Math.sin((x / N) * TAU * 2);
    for (const p of P) { let dx = Math.abs(wx - p[0]) % N, dy = Math.abs(wy - p[1]) % N; if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy; const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const e = Math.sqrt(b) - Math.sqrt(a), v = 196 + 59 * Math.pow(Math.max(0, 1 - e / 24), 2.4), i = (y * N + x) * 4;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255;
  }
  q.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const UVW = (a, b, k) => { const o = 0.27 + (k % 7) * 0.1; return [a, o + b * 0.09]; }; // תא עץ: קרש אחד לאורך הסיבים

function shipGeo() {
  const G = new Geo();
  const w1 = C('#7c6246'), w2 = C('#54432f'), gn = C('#4f6b45'), inn = C('#3a2f24');
  const plank = (i, j, k = 0) => mix(mix(w1, w2, hash(i, j, k)), gn, 0.5 * hash(j, i, k + 3));
  const NU = 34, NS = 12;
  const pt = (u, s, sg, off = 0) => { const W = hullW(u), y = lerp(keelY(u), deckY(u), s); return [sg * (W * secX(s) + off), y - off * 0.4 * (1 - s), uz(u)]; };
  // חורים בגוף: גדול מימין מאחור, קטן ליד החרטום
  const gone = (u, s, sg) => {
    const j = 0.35 * (hash(Math.round(u * 60), Math.round(s * 24), sg + 2) - 0.5);
    if (sg > 0 && ((u - 0.235) / 0.12) ** 2 + ((s - 0.62) / 0.36) ** 2 < 1 + j) return true;
    if (sg > 0 && ((u - 0.8) / 0.045) ** 2 + ((s - 0.5) / 0.13) ** 2 < 1 + j) return true;
    return sg < 0 && ((u - 0.13) / 0.09) ** 2 + ((s - 0.86) / 0.2) ** 2 < 1 + j;
  };
  for (const sg of [-1, 1]) for (let i = 0; i < NU; i++) for (let k = 0; k < NS; k++) {
    const u0 = i / NU, u1 = (i + 1) / NU, s0 = k / NS, s1 = (k + 1) / NS;
    if (gone((u0 + u1) / 2, (s0 + s1) / 2, sg)) continue;
    const id = Math.floor((i + k * 3) / 5), base = mul(plank(k, id, sg + 1), 0.8 + 0.4 * hash(i, k, 8)), bot = mul(base, 0.42), top = mul(base, 1.12);
    const a = pt(u0, s0, sg, 0.09), b = pt(u1, s0, sg, 0.09), c = pt(u1, s1, sg), d = pt(u0, s1, sg), uv = [UVW(u0 * 5 % 1, 0, k), UVW(u0 * 5 % 1 + 0.14, 0, k), UVW(u0 * 5 % 1 + 0.14, 1, k), UVW(u0 * 5 % 1, 1, k)];
    if (sg > 0) G.quad(a, d, c, b, [bot, top, top, bot], [uv[0], uv[3], uv[2], uv[1]]); else G.quad(a, b, c, d, [bot, bot, top, top], uv);
    // הצד הפנימי (כהה) — רק באזור שרואים: המחסן והירכתיים השבורות
    if (u0 < 0.78) { const o = -0.1, A = pt(u0, s0, sg, o), B = pt(u1, s0, sg, o), D = pt(u1, s1, sg, o), F = pt(u0, s1, sg, o), ic = mul(inn, 0.55 + 0.5 * hash(k, id, 5)); if (sg > 0) G.quad(A, B, D, F, ic, uv); else G.quad(A, F, D, B, ic, [uv[0], uv[3], uv[2], uv[1]]); }
  }
  // צלעות (נראות בחורים ובמחסן)
  for (let i = 1; i < NU - 3; i += 2) for (const sg of [-1, 1]) { const u = i / NU; if (sg > 0 && u > 0.2 && u < 0.27) continue; for (let k = 1; k < 9; k++) G.rod(pt(u, k / 9, sg, -0.16), pt(u, (k + 1) / 9, sg, -0.16), 0.09, 0.09, mul(w2, 0.55 + 0.3 * hash(i, k)), 4); }
  // שדרית וחרטום
  for (let i = 0; i < NU; i++) G.rod([0, keelY(i / NU) - 0.05, uz(i / NU)], [0, keelY((i + 1) / NU) - 0.05, uz((i + 1) / NU)], 0.2, 0.2, mul(w2, 0.6), 5);
  G.rod([0, keelY(1) - 0.1, uz(1) + 0.05], [0, deckY(1) + 0.5, uz(1) - 0.35], 0.24, 0.2, mul(w1, 0.75), 6);
  // הסיפון: קרשים לאורך, פתח מרובע, שבר גדול מאחור מימין
  const NX = 11;
  for (let i = 0; i < NU - 1; i++) for (let k = 0; k < NX; k++) {
    const u0 = i / NU, u1 = (i + 1) / NU, W0 = hullW(u0) * 0.99, W1 = hullW(u1) * 0.99, f0 = (k / NX) * 2 - 1, f1 = ((k + 1) / NX) * 2 - 1, zc = uz((u0 + u1) / 2), xc = ((f0 + f1) / 2) * W0;
    if (zc > HATCH.z0 && zc < HATCH.z1 && Math.abs(xc) < HATCH.x) continue;
    const um = (u0 + u1) / 2, fm = (f0 + f1) / 2;
    if (((um - 0.235) / 0.1) ** 2 + ((fm - 0.85) / 0.75) ** 2 < 1 + 0.5 * (hash(i, k, 4) - 0.5) || hash(i, k, 17) > 0.965) continue;
    const y0 = deckY(u0), y1 = deckY(u1), dr = 0.05 * (hash(k, Math.floor(i / 4), 2) - 0.5), col = mul(plank(k, Math.floor((i + k * 2) / 4), 9), 1.25), dk = mul(col, 0.6);
    const uv = [UVW(u0 * 4 % 1, 0, k), UVW(u0 * 4 % 1, 1, k), UVW(u0 * 4 % 1 + 0.12, 1, k), UVW(u0 * 4 % 1 + 0.12, 0, k)];
    G.quad([f0 * W0, y0 + dr, uz(u0)], [f1 * W0 - 0.03, y0 + dr, uz(u0)], [f1 * W1 - 0.03, y1 + dr, uz(u1)], [f0 * W1, y1 + dr, uz(u1)], [col, dk, dk, col], uv);
  }
  const board = (w, h, d, p, r, c = 1, id = 0) => G.box(w, h, d, { p, r }, (x, y) => mul(plank(id, Math.round(y * 3), 6), c));
  // מסגרת הפתח
  const hy = deckY(zu(-1.1)) + 0.12, hz = (HATCH.z0 + HATCH.z1) / 2, hl = HATCH.z1 - HATCH.z0 + 0.3;
  for (const s of [-1, 1]) { board(0.2, 0.42, hl, [s * (HATCH.x + 0.1), hy, hz], [0, 0, 0], 1.35, 1); board(HATCH.x * 2 + 0.4, 0.42, 0.2, [0, hy, hz + (s * hl) / 2], [0, 0, 0], 1.35, 2); }
  board(1.2, 0.09, 2.4, [2.45, hy - 0.05, hz + 0.6], [0.05, 0.5, 0.12], 1.3, 3); // מכסה הפתח, זרוק בצד
  // מעקה הסיפון
  for (const sg of [-1, 1]) for (let i = 0; i < NU - 3; i++) {
    const u = i / NU, u2 = (i + 1) / NU; if (hash(i, sg + 4, 31) > 0.8 || (sg > 0 && u > 0.13 && u < 0.33)) continue;
    const a = [sg * hullW(u), deckY(u), uz(u)], b = [sg * hullW(u2), deckY(u2), uz(u2)], c = mul(w1, 0.8 + 0.3 * hash(i, 2));
    G.rod(a, [a[0], a[1] + 0.8, a[2]], 0.06, 0.05, c, 5); G.rod([a[0], a[1] + 0.82, a[2]], [b[0], b[1] + 0.82, b[2]], 0.075, 0.075, mul(c, 1.2), 5);
  }
  // המחסן: רצפה ושתי מחיצות
  for (let k = 0; k < 9; k++) board(0.62, 0.08, HOLD.z1 - HOLD.z0, [-2.6 + k * 0.65, HOLD.floor - 0.05, (HOLD.z0 + HOLD.z1) / 2], [0, 0, 0], 0.55 + 0.2 * hash(k, 1), k);
  for (const z of [HOLD.z0 - 0.1, HOLD.z1 + 0.1]) for (let k = 0; k < 11; k++) { const x = -3.2 + k * 0.64; board(0.6, 4.1, 0.1, [x, HOLD.floor + 1.9, z], [0, 0, 0.01 * (k % 3)], 0.5 + 0.2 * hash(k, 3), k + 20); }
  // ירכתיים מוגבהים, חלונות, הגה
  const Wt = hullW(0), dt = deckY(0);
  for (let k = 0; k < 9; k++) for (let i = 0; i < 10; i++) { const y0 = lerp(0.3, dt + 1.7, i / 10), y1 = lerp(0.3, dt + 1.7, (i + 1) / 10), s = clamp(y0 / dt, 0.06, 1), s2 = clamp(y1 / dt, 0.06, 1), f0 = (k / 9) * 2 - 1, f1 = ((k + 1) / 9) * 2 - 1, win = i === 7 && (k === 2 || k === 4 || k === 6), c = win ? C('#0e1a1c') : mul(plank(i, k >> 1, 12), 0.95); G.quad([f0 * Wt * secX(s), y0, SHIP.z0 + 0.1], [f1 * Wt * secX(s), y0, SHIP.z0 + 0.1], [f1 * Wt * secX(s2), y1, SHIP.z0 + 0.3], [f0 * Wt * secX(s2), y1, SHIP.z0 + 0.3], [mul(c, 0.7), mul(c, 0.7), c, c], win ? null : [UVW(k * 0.1, 0, i), UVW(k * 0.1 + 0.1, 0, i), UVW(k * 0.1 + 0.1, 1, i), UVW(k * 0.1, 1, i)]); }
  board(Wt * 1.9, 0.12, 3.6, [0, dt + 1.0, SHIP.z0 - 1.7], [0, 0, 0], 1.25, 5); board(Wt * 1.9, 1.05, 0.12, [0, dt + 0.5, SHIP.z0 - 3.45], [0, 0, 0], 0.9, 6);
  G.add(new THREE.TorusGeometry(0.52, 0.05, 6, 18), { p: [0, dt + 2.0, SHIP.z0 - 3.0] }, mul(w1, 1.2)); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; G.rod([0, dt + 2, SHIP.z0 - 3], [Math.cos(a) * 0.72, dt + 2 + Math.sin(a) * 0.72, SHIP.z0 - 3], 0.035, 0.03, mul(w1, 1.1), 5); }
  G.rod([0, dt + 1.0, SHIP.z0 - 2.85], [0, dt + 2.0, SHIP.z0 - 2.85], 0.12, 0.09, w2, 6);
  // לוח השם על החרטום (שני הצדדים)
  for (const sg of [-1, 1]) for (let i = 0; i < 6; i++) {
    // בצד ימין החרטום משמאל לעיניים שמסתכלות על הדופן, ולכן הטקסט מתהפך; v0/v1 — שורת השם באטלס
    const f0 = i / 6, f1 = (i + 1) / 6, P = (f, q) => pt(lerp(0.7, 0.86, f), q, sg, 0.24), v0 = 0.066, v1 = 0.238, wh = [1.15, 1.1, 1], U = (f) => (sg > 0 ? 1 - f : f);
    if (sg > 0) G.quad(P(f1, 0.78), P(f0, 0.78), P(f0, 0.95), P(f1, 0.95), wh, [[U(f1), v0], [U(f0), v0], [U(f0), v1], [U(f1), v1]]); else G.quad(P(f0, 0.78), P(f1, 0.78), P(f1, 0.95), P(f0, 0.95), wh, [[U(f0), v0], [U(f1), v0], [U(f1), v1], [U(f0), v1]]);
  }
  // תורן ראשי (עולה אל פני הים), תורן קדמי שבור ומוט החרטום
  const mz = 3.0;
  G.rod([0, 1, mz], [0.25, 19.5, mz + 0.4], 0.32, 0.2, (x, y, z) => mul(mix(w1, gn, 0.4 * noise2(y, x * 5)), 0.9), 9);
  const gy = (x) => 9.6 - x * 0.8; G.rod([0, gy(0), mz], [-3.3, gy(-3.3), mz], 0.14, 0.1, w1, 7); // המנור: רק בצד אחד, נטוי למעלה
  const cv = C('#a8a58d'); for (let i = 0; i < 5; i++) { const x = -3.1 + i * 0.6, l = 1 + 3.4 * hash(i, 5, 2), z = mz + 0.15 + 0.5 * hash(i, 8), y = gy(x); G.quad([x, y, mz + 0.1], [x + 0.55, y - 0.44, mz + 0.1], [x + 0.45, y - 0.4 - l * 0.8, z], [x + 0.06, y - 0.1 - l, z], [cv, cv, mul(cv, 0.6), mul(cv, 0.55)]); }
  const fz = -8.0, fd = deckY(zu(fz)); G.rod([0, 1.5, fz], [0.1, fd + 1.7, fz], 0.3, 0.27, w1, 8); G.rod([0.6, fd + 1.4, fz + 0.2], [9.5, 0.7, fz + 3.6], 0.26, 0.14, mul(w1, 0.9), 8);
  G.rod([0, deckY(1) + 0.1, uz(1) + 1.6], [0, deckY(1) + 2.3, uz(1) - 4.6], 0.2, 0.09, w1, 8);
  const rp = C('#5a5140'); G.rod([0.2, 17.5, mz + 0.4], [0, deckY(1) + 2.2, uz(1) - 4.3], 0.03, 0.03, rp, 4); for (const s of [-1, 1]) for (const d of [0.4, 1.3, 2.2]) G.rod([0.15, 13.5, mz + 0.3], [s * hullW(zu(mz - d)), deckY(zu(mz - d)) + 0.7, mz - d + 1.3], 0.03, 0.03, rp, 4);
  eagle(G);
  // צדפות, אלמוגים וחביות
  const cor = [C('#e0703a'), C('#c94f72'), C('#8a5fb0'), C('#e0b23a'), C('#d98f6a')], R = rng(314);
  for (let i = 0; i < 70; i++) { const u = R() * 0.93, s = 0.25 + R() * 0.72, sg = R() < 0.35 ? -1 : 1; if (gone(u, s, sg)) continue; const p = pt(u, s, sg, 0.1), c = cor[Math.floor(R() * 5)], r = 0.05 + R() * 0.1; for (let k = 0; k < 3; k++) G.add(ico(r * (1 - k * 0.22), 1), { p: [p[0], p[1] + (R() - 0.5) * 0.3, p[2] + (R() - 0.5) * 0.36], s: [1, 0.9, 1.3] }, mul(mix(c, w2, 0.35), 0.8)); if (R() < 0.5) for (let k = 0; k < 5; k++) G.rod(p, [p[0] + sg * (0.1 + R() * 0.3), p[1] + 0.2 + R() * 0.45, p[2] + (R() - 0.5) * 0.5], 0.035, 0.018, c, 4); }
  const barrel = (p, r, t = 1) => { G.add(new THREE.CylinderGeometry(0.3, 0.3, 0.8, 11), { p, r }, (x, y, z) => mul(mix(w1, w2, hash(Math.round(x * 9), Math.round(z * 9))), t)); };
  barrel([-1.9, HOLD.floor + 0.4, -4.7], [0, 0, 0], 0.8); barrel([-2.3, HOLD.floor + 0.4, -3.9], [0, 0, 0], 0.8); barrel([-1.5, HOLD.floor + 0.32, -3.5], [0, 0.5, 1.57], 0.8); barrel([2.1, HOLD.floor + 0.32, 2.2], [0, 1.2, 1.57], 0.8);
  for (const [x, z, a, s] of [[-2.2, 1.6, 0.2, 0.8], [-1.5, 2.4, 0.9, 0.65], [2.2, 0.9, 0.5, 0.6]]) board(s, s * 0.8, s, [x, HOLD.floor + s * 0.4, z], [0, a, 0], 0.8, 40);
  const jar = C('#b0764a'); for (const [x, z, a] of [[0.1, -5.0, 0], [0.6, -5.2, 0.4], [-0.6, -4.9, 1.4]]) { G.add(ball(0.24, 9, 8), { p: [x, HOLD.floor + 0.26, z], s: [1, 1.25, 1], r: [0, 0, a] }, jar); G.add(new THREE.CylinderGeometry(0.11, 0.08, 0.2, 8), { p: [x - Math.sin(a) * 0.36, HOLD.floor + 0.26 + Math.cos(a) * 0.36, z], r: [0, 0, a] }, jar); }
  return G;
}
// הנשר המגולף שעל החרטום: גוף מתוח קדימה, ראש נמוך עם מקור כפוף, וכנפיים ארוכות סחופות לאחור לאורך הגוף
function eagle(G) {
  const g1 = C('#d9a93f'), g2 = C('#7d5a20'), vd = C('#4f8a78'), bk = C('#f2cf6a'), wh = C('#efe3bd'), B = [0, deckY(1) + 0.35, uz(1) - 0.7];
  const gold = (x, y, z, nx, ny) => mix(mix(g2, g1, clamp(0.45 + 0.55 * ny + 0.3 * noise2(x * 6, y * 6 + z * 5))), vd, 0.4 * smooth(0.55, 0.9, noise2(x * 3 + 4, y * 3 + z * 2)));
  const pale = (x, y, z, nx, ny) => mix(mix(g1, wh, 0.75), g2, clamp(0.25 - 0.4 * ny));
  const at = (x, y, z) => [B[0] + x, B[1] + y, B[2] + z];
  G.add(ball(0.5, 14, 12), { p: at(0, -0.1, 0.25), s: [0.95, 1.05, 2.1], r: [0.62, 0, 0] }, gold); // גוף
  G.add(new THREE.CylinderGeometry(0.24, 0.44, 0.95, 12), { p: at(0, 0.62, -0.75), r: [-0.98, 0, 0] }, gold); // צוואר
  for (let r = 0; r < 7; r++) for (let k = -3; k <= 3; k++) { const a = k * 0.33 + (r % 2) * 0.16, t = r / 6, y = lerp(0.55, -0.75, t), z = lerp(-0.95, 0.35, t), R0 = lerp(0.3, 0.48, Math.sin(t * 2.4)); G.add(ball(0.13, 6, 5), { p: at(Math.sin(a) * R0, y - Math.cos(a) * R0 * 0.62, z - Math.cos(a) * R0 * 0.72), s: [0.85, 1.5, 0.55], r: [-0.8, 0, 0] }, gold); }
  G.add(ball(0.33, 14, 11), { p: at(0, 0.98, -1.22), s: [0.82, 0.84, 1.3], r: [-0.12, 0, 0] }, pale);
  for (let k = 0; k < 7; k++) { const a = (k - 3) * 0.5; G.add(cone(0.09, 0.42, 5), { p: at(Math.sin(a) * 0.24, 0.92 + Math.cos(a) * 0.17, -0.88), r: [1.75, 0, 0] }, pale); } // רעמת נוצות בעורף
  // המקור: חמש חוליות שמתעקלות מטה, ולסת תחתונה
  const bz = [[0.98, -1.5, 0.17], [1.0, -1.72, 0.15], [0.95, -1.92, 0.115], [0.83, -2.06, 0.075], [0.66, -2.1, 0.012]]; for (let k = 0; k < 4; k++) G.rod(at(0, bz[k][0], bz[k][1]), at(0, bz[k + 1][0], bz[k + 1][1]), bz[k][2], bz[k + 1][2], bk, 8);
  G.rod(at(0, 0.84, -1.45), at(0, 0.8, -1.82), 0.1, 0.03, mul(bk, 0.7), 6);
  for (const s of [-1, 1]) {
    G.add(ball(0.06, 8, 6), { p: at(s * 0.245, 1.04, -1.4) }, C('#120d08')); G.box(0.09, 0.085, 0.5, { p: at(s * 0.235, 1.16, -1.4), r: [-0.22, s * -0.22, s * -0.35] }, pale);
    for (let L = 0; L < 3; L++) for (let k = 0; k < 9 - L; k++) {
      const q = k / (8 - L), a = lerp(0.5, -0.42, q), len = [4.6, 2.9, 1.7][L] * (1 - 0.42 * q), wd = [0.27, 0.26, 0.24][L], x0 = s * (0.42 + L * 0.05), y0 = 0.42 - k * 0.1, z0 = -0.15 + k * 0.05;
      const dz = Math.cos(a), dy = Math.sin(a), out = (t) => s * (0.55 * Math.sin(Math.min(1, t * 1.25) * 1.57) * (1 - 0.3 * q) * Math.min(1, len / 3) + (2 - L) * -0.05 + 0.1), c0 = mix(g2, g1, 0.4 + 0.25 * L), c1 = mul(mix(g1, vd, 0.3 * hash(k, L)), 1.1);
      const Q = (t, e) => at(x0 + out(t), y0 + dy * t * len + dz * e * wd, z0 + dz * t * len - dy * e * wd);
      G.quad(Q(0, -0.6), Q(0.45, -1), Q(0.45, 1), Q(0, 0.6), [mul(c0, 0.5), mul(c1, 0.5), c1, c0]); G.quad(Q(0.45, -1), Q(0.85, -0.9), Q(0.85, 0.9), Q(0.45, 1), [mul(c1, 0.5), mul(c1, 0.55), c1, c1]); G.tri(Q(0.85, -0.9), Q(1, 0), Q(0.85, 0.9), [mul(c1, 0.55), c1, c1]);
    }
    G.add(ball(0.3, 10, 8), { p: at(s * 0.46, 0.32, -0.15), s: [0.75, 0.9, 1.7], r: [0.35, 0, 0] }, gold);
    for (let k = -1; k <= 1; k++) { G.rod(at(s * 0.24 + k * 0.1, -0.72, -0.05), at(s * 0.26 + k * 0.15, -0.95, -0.35), 0.06, 0.05, bk, 5); G.rod(at(s * 0.26 + k * 0.15, -0.95, -0.35), at(s * 0.26 + k * 0.16, -1.2, -0.36), 0.05, 0.01, bk, 5); }
  }
}
function bedGeo() {
  const G = new Geo(), sa = C('#c9bd96'), sb = C('#8f8c70'), gr = C('#3f5d3a'), N = 46, S = 100;
  const at = (i, j) => { const x = (i / N - 0.5) * S, z = (j / N - 0.5) * S; return [x, seabedY(x, z), z]; };
  const col = (p) => { const n = noise2(p[0] * 0.16 + 3, p[2] * 0.16), sh = Math.exp(-(((p[0]) / 5.5) ** 2 + ((p[2]) / 15) ** 2)); let c = mix(sa, sb, n); c = mix(c, gr, 0.55 * smooth(0.62, 0.8, noise2(p[0] * 0.09 + 40, p[2] * 0.09))); return mul(c, 1.5 * (1 - 0.6 * sh)); };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j), u = (p) => [p[0] * 0.13, p[2] * 0.13]; G.quad(a, b, c, d, [col(a), col(b), col(c), col(d)], [u(a), u(b), u(c), u(d)]); }
  const uvOf = (n0) => { for (let i = n0; i < G.p.length / 3; i++) { G.u[i * 2] = G.p[i * 3] * 0.13; G.u[i * 2 + 1] = G.p[i * 3 + 2] * 0.13; } };
  const n0 = G.p.length / 3, R = rng(99), ra = C('#6f6f66'), rb = C('#3f463f'), cs = [C('#e0703a'), C('#c94f72'), C('#8a5fb0'), C('#e0b23a')];
  for (let i = 0; i < 26; i++) {
    const a = R() * TAU, r = 11 + R() * 24, x = Math.cos(a) * r, z = Math.sin(a) * r * 1.1, s = 0.5 + R() * 1.7, y = seabedY(x, z);
    const g = ico(1, 2), P = g.attributes.position; for (let k = 0; k < P.count; k++) { _v.fromBufferAttribute(P, k); const f = 0.75 + 0.5 * noise2(_v.x * 2 + i, _v.z * 2 + _v.y); P.setXYZ(k, _v.x * f, _v.y * f, _v.z * f); } g.computeVertexNormals();
    G.add(g, { p: [x, y, z], s: [s, s * (0.6 + R() * 0.5), s] }, (px, py, pz, nx, ny) => mul(mix(rb, ra, clamp(0.3 + ny)), 1.5));
    for (let k = 0; k < 3; k++) { const c = cs[Math.floor(R() * 4)], cx = x + (R() - 0.5) * s * 1.5, cz = z + (R() - 0.5) * s * 1.5; for (let q = 0; q < 6; q++) { const b = R() * TAU, h = 0.4 + R() * 0.8; G.rod([cx, y + s * 0.3, cz], [cx + Math.cos(b) * 0.4, y + s * 0.4 + h, cz + Math.sin(b) * 0.4], 0.07, 0.03, mul(c, 1.3), 4); } }
  }
  // עוגן ושרשרת ליד החרטום
  const ir = C('#7a4a2c'), ax = 6.5, az = -15, ay = seabedY(ax, az) + 0.25; G.rod([ax, ay, az], [ax + 1.9, ay + 1.1, az + 0.3], 0.13, 0.1, ir, 7); G.rod([ax + 0.55, ay + 0.45, az - 1.0], [ax - 0.1, ay - 0.1, az], 0.12, 0.12, ir, 6); G.rod([ax - 0.1, ay - 0.1, az], [ax + 0.5, ay + 0.5, az + 1.05], 0.12, 0.12, ir, 6); G.add(new THREE.TorusGeometry(0.2, 0.05, 6, 12), { p: [ax + 2.0, ay + 1.2, az + 0.3] }, ir);
  uvOf(n0);
  return G;
}
const underLight = (nx, ny, nz, x, y) => (0.42 + 0.62 * clamp(0.5 + 0.5 * ny) + 0.12 * nx) * lerp(0.92, 1.25, clamp((y + 18) / 18));

function hullBelow(col) {
  const b = { L: 6, B: 2.5, fb: 1, draft: 0.45, shape: { bow: 0.36, stern: 0.06, tr: 0.88, sheer: 0.3 } }, st = boatOutline(b), G = new Geo();
  const ring = (r) => { const [x, w] = r, u = (x + 3) / 6, k = -0.5 * (u > 0.75 ? Math.max(0.15, 1 - ((u - 0.75) / 0.25) ** 1.4 * 0.85) : 1); return [[-w, 0.35], [-w * 0.8, k * 0.35], [0, k], [w * 0.8, k * 0.35], [w, 0.35]].map(([a, y]) => [a, y, -x]); };
  for (let i = 0; i < st.length - 1; i++) { const a = ring(st[i]), c = ring(st[i + 1]); for (let k = 0; k < 4; k++) G.quad(a[k], a[k + 1], c[k + 1], c[k], mul(col, 0.7 + 0.15 * k)); }
  G.box(0.3, 0.8, 0.4, { p: [0, -0.35, 3.1] }, mul(col, 0.6));
  return G.build(true);
}

// הסצנה כולה. מחזיר {root, tick(dt, me, o), collide(p, r, st), hatchW, chestW, …}. הבנייה בחלקים: steps — מערך פונקציות
export function createDive(E) {
  const D = { root: new THREE.Group(), own: [], ready: false, t: 0 };
  D.root.name = 'ch4-dive'; D.root.position.set(WRECK.x, 0, WRECK.z); D.root.visible = false;
  const own = (x) => { D.own.push(x); return x; };
  const mesh = (g, m, name, order = 0) => { const o = new THREE.Mesh(own(g), m); o.name = name; o.renderOrder = order; D.root.add(o); return o; };
  let wood, sand, cau, atlas;
  const FOG = new THREE.Color(0x0b5a74), SILT = new THREE.Color(0x5b5a45);
  const steps = [
    () => { atlas = own(woodAtlas()); },
    () => { cau = own(causticTex()); wood = own(new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, side: THREE.DoubleSide })); sand = own(new THREE.MeshBasicMaterial({ map: cau, vertexColors: true, side: THREE.DoubleSide })); D.sand = sand; },
    () => { D._ship = shipGeo(); },
    () => { D.ship = mesh(D._ship.transform(SHIP_M).bake(underLight).build(true), wood, 'eagle-ship'); D._ship = null; },
    () => { D.bed = mesh(bedGeo().bake(underLight).build(true), sand, 'seabed'); },
    () => {
      // רקע: כיפה מדורגת
      const g = ball(62, 24, 18), c = [], P = g.attributes.position, a = C('#35b3c0'), b = [FOG.r, FOG.g, FOG.b], d = C('#04283a');
      for (let i = 0; i < P.count; i++) { const y = P.getY(i) / 62; c.push(...(y > 0 ? mix(b, a, smooth(0.05, 0.75, y)) : mix(b, d, smooth(0, -0.6, y)))); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      D.dome = mesh(g, own(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })), 'water-dome', -5); D.dome.position.y = -9;
      // פני הים מלמטה: אור שבור, בהיר מעל הראש
      const t = own(cau.clone()); t.repeat.set(9, 9); t.needsUpdate = true;
      const s = new THREE.CircleGeometry(46, 40), S = s.attributes.position, cc = [];
      for (let i = 0; i < S.count; i++) { const r = Math.hypot(S.getX(i), S.getY(i)) / 46; cc.push(...mix([0.24, 0.86, 0.9], [0.03, 0.26, 0.36], smooth(0, 0.5, r))); }
      s.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); s.rotateX(Math.PI / 2);
      D.surf = mesh(s, own(new THREE.MeshBasicMaterial({ map: t, vertexColors: true, side: THREE.DoubleSide })), 'sea-from-below', -4); D.surfTex = t;
    },
    () => {
      // קרני אור: כמה משטחים שקופים, והקרן הגדולה יורדת אל הפתח שבסיפון
      const c = document.createElement('canvas'); c.width = 64; c.height = 128; const q = c.getContext('2d');
      const im = q.createImageData(64, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const i = (y * 64 + x) * 4, e = Math.sin((x / 63) * Math.PI) ** 1.7 * (0.75 + 0.25 * Math.sin(x * 0.9)), v = e * Math.pow(1 - y / 127, 0.8); im.data[i] = 190; im.data[i + 1] = 245; im.data[i + 2] = 235; im.data[i + 3] = 255 * v; } q.putImageData(im, 0, 0);
      const t = own(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace;
      const G = new Geo(), h = new THREE.Vector3(0, deckY(zu(-1.1)) + 0.2, -1.1).applyMatrix4(SHIP_M), w = [1, 1, 1];
      const ray = (x, z, y1, w0, w1, a, k) => { const dx = Math.cos(a), dz = Math.sin(a), ox = 3.2, oz = -2.2, cc = mul(w, k); G.quad([x + ox - dx * w0, 0, z + oz - dz * w0], [x + ox + dx * w0, 0, z + oz + dz * w0], [x + dx * w1, y1, z + dz * w1], [x - dx * w1, y1, z - dz * w1], cc, [[0, 1], [1, 1], [1, 0], [0, 0]]); };
      for (const a of [0.2, 1.7]) ray(h.x, h.z, h.y - 3.4, 1.0, 1.35, a, 1.0);
      ray(9, -13, -16.5, 0.8, 1.8, 0.5, 0.55); ray(-9, -6, -16.5, 0.7, 1.7, 2.2, 0.5); ray(-6, 9, -16.5, 0.9, 2.0, 1.1, 0.45); ray(13, 3, -16.5, 0.7, 1.6, 0.9, 0.5); ray(4, -20, -16.5, 0.6, 1.5, 2.6, 0.5);
      D.rays = mesh(G.build(true), own(new THREE.MeshBasicMaterial({ map: t, vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, forceSinglePass: true })), 'light-shafts', 6);
      D.hatchL = new THREE.Vector3(0, deckY(zu(-1.1)), -1.1);
    },
    () => {
      // עשב ים: צרורות שמתנודדים
      const G = new Geo(), a = C('#2f5a30'), b = C('#86a94a'); for (let i = 0; i < 9; i++) { const t = (i / 9) * TAU, r = 0.1 + 0.16 * hash(i, 2), h = 0.8 + 1.3 * hash(i, 7), x = Math.cos(t) * r, z = Math.sin(t) * r, lx = Math.cos(t) * 0.22, lz = Math.sin(t) * 0.22, wx = Math.sin(t) * 0.05, wz = Math.cos(t) * 0.05; G.quad([x - wx, 0, z - wz], [x + wx, 0, z + wz], [x + lx + wx, h * 0.6, z + lz + wz], [x + lx - wx, h * 0.6, z + lz - wz], [a, a, b, b]); G.tri([x + lx - wx, h * 0.6, z + lz - wz], [x + lx + wx, h * 0.6, z + lz + wz], [x + lx * 1.4, h, z + lz * 1.4], [b, b, mul(b, 1.3)]); }
      const n = 64, m = new THREE.InstancedMesh(own(G.build(true)), wood, n), R = rng(8); m.name = 'seagrass'; m.frustumCulled = false; D.grass = m; D.grassAt = [];
      for (let i = 0; i < n; i++) { const c = Math.floor(i / 8), ca = c * 0.85 + 0.4, cr = 9 + (c % 3) * 5, x = Math.cos(ca) * cr + (R() - 0.5) * 4, z = Math.sin(ca) * cr * 1.3 + (R() - 0.5) * 4; D.grassAt.push([x, seabedY(x, z) - 0.05, z, 0.8 + R() * 1.1, R() * TAU]); }
      D.root.add(m);
      // דגים: להקה אחת שמסתובבת סביב התורן, ו-16 שמחכים במחסן ופורצים החוצה כשמתקרבים
      const F = new Geo(), si = C('#cfe0e6'), bk = C('#3d6f8f'), ye = C('#f0c23c');
      const ring = [[-0.2, 0.012, 0.02], [-0.12, 0.045, 0.075], [0.0, 0.05, 0.095], [0.12, 0.022, 0.05], [0.17, 0.01, 0.022]]; for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) { const pt = (r, j) => { const t = (j / 6) * TAU; return [Math.sin(t) * r[1], Math.cos(t) * r[2], r[0]]; }, cl = (j) => (Math.cos((j / 6) * TAU) > 0.3 ? bk : si); F.quad(pt(ring[i], k), pt(ring[i + 1], k), pt(ring[i + 1], k + 1), pt(ring[i], k + 1), [cl(k), cl(k), cl(k + 1), cl(k + 1)]); }
      F.tri([0, 0, 0.16], [0, 0.09, 0.27], [0, 0, 0.22], ye); F.tri([0, 0, 0.16], [0, 0, 0.22], [0, -0.09, 0.27], ye); F.tri([0, 0.09, -0.04], [0, 0.15, 0.08], [0, 0.07, 0.09], ye);
      const fm = new THREE.InstancedMesh(own(F.build(true)), wood, 60); fm.name = 'fish'; fm.frustumCulled = false; D.fish = fm; D.root.add(fm); D.fishP = []; for (let i = 0; i < 60; i++) D.fishP.push({ x: 0, y: -8, z: 0, px: 0, py: -8, pz: 0, sx: 0, sz: 0, a: R() * TAU, r: R(), k: 0.75 + R() * 0.7 });
      // בועות
      const bm = new THREE.InstancedMesh(own(ico(0.05, 1)), own(new THREE.MeshBasicMaterial({ color: 0xd6f7f5, transparent: true, opacity: 0.55, depthWrite: false })), 30); bm.name = 'bubbles'; bm.frustumCulled = false; bm.renderOrder = 7; D.bub = bm; D.root.add(bm); D.bubP = []; for (let i = 0; i < 30; i++) D.bubP.push({ x: 0, y: 99, z: 0, s: 0 });
    },
    () => {
      // הקורה שעל התיבה, הסירות מלמטה, החבל והוו
      const w2 = C('#6b563e'), B = new Geo(); B.box(3.6, 0.3, 0.34, {}, (x, y) => mul(w2, 0.85 + 0.3 * noise2(x * 3, y * 9))); D.beam = mesh(B.bake((nx, ny) => 0.55 + 0.45 * ny).build(true), wood, 'beam');
      D.boat = mesh(hullBelow(C('#8fa3a8')), wood, 'dolphin-hull'); D.boat2 = mesh(hullBelow(C('#1a2024')), wood, 'mm-hull'); D.boat2.visible = false;
      const H = new Geo(), ir = C('#c7ccce'); H.add(new THREE.TorusGeometry(0.1, 0.022, 7, 14, 4.2), { p: [0, -0.18, 0], r: [0, 0, 2.2] }, ir); H.rod([0, -0.08, 0], [0, 0.12, 0], 0.03, 0.03, ir, 6); H.add(new THREE.TorusGeometry(0.05, 0.018, 6, 10), { p: [0, 0.16, 0] }, ir); D.hook = mesh(H.build(true), wood, 'hook');
      const Q = new Geo(); Q.add(new THREE.CylinderGeometry(0.012, 0.012, 1, 5, 1), {}, C('#d9c79a')); D.rope = mesh(Q.build(true), wood, 'rope');
      // האור של הסצנה (לדמות): שמיים כחולים־ירוקים מלמעלה
      D.hemi = new THREE.HemisphereLight(0xa8f0ee, 0x1b4a55, 2.1); D.dir = new THREE.DirectionalLight(0xd8fff4, 1.5); D.dir.position.set(6, 20, -5); D.root.add(D.hemi, D.dir, D.dir.target);
      D.root.traverse((o) => { o.layers.set(DIVE_LAYER); if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.userData.shadow = false; } });
      D.ready = true;
    },
  ];
  D.buildStep = () => { const f = steps.shift(); if (f) f(); return steps.length > 0; };
  D.buildAll = () => { while (D.buildStep()); };
  D.fog = { color: FOG.clone(), density: 0.034 };

  const o3 = new THREE.Object3D(), L = new THREE.Vector3(), hatch = new THREE.Vector3(), tmp = new THREE.Vector3();
  D.toShip = (x, y, z, out) => out.set(x, y, z).applyMatrix4(SHIP_I); // מהמערכת של הצלילה (יחסית לאתר) אל האונייה
  D.toDive = (x, y, z, out = new THREE.Vector3()) => out.set(x, y, z).applyMatrix4(SHIP_M);
  // התנגשות: p במערכת הצלילה, r רדיוס, st.inside — בתוך המחסן. משנה את p
  D.collide = (p, r, st) => {
    const rad = Math.hypot(p.x, p.z); if (rad > 31) { p.x *= 31 / rad; p.z *= 31 / rad; }
    p.y = Math.min(p.y, -0.42); p.y = Math.max(p.y, seabedY(p.x, p.z) + r + 0.15);
    D.toShip(p.x, p.y, p.z, L);
    const u = zu(L.z), dy = deckY(clamp(u)), overH = Math.abs(L.x) < HATCH.x - r * 0.4 && L.z > HATCH.z0 + r * 0.4 && L.z < HATCH.z1 - r * 0.4;
    if (st.inside) {
      const col = L.y > dy - r - 0.15; // בצוואר הפתח
      if (col && (overH || st.neck)) { st.neck = true; L.x = clamp(L.x, -HATCH.x + r, HATCH.x - r); L.z = clamp(L.z, HATCH.z0 + r, HATCH.z1 - r); if (L.y > dy + 0.55) { st.inside = false; st.neck = false; } } else {
        st.neck = false; L.y = clamp(L.y, HOLD.floor + r, dy - r - 0.1); L.z = clamp(L.z, HOLD.z0 + r + 0.1, HOLD.z1 - r - 0.1);
        const s = clamp((L.y - keelY(clamp(u))) / (dy - keelY(clamp(u)))), w = hullW(clamp(u)) * secX(s) - r - 0.25; L.x = clamp(L.x, -w, w);
      }
    } else if (u > -0.03 && u < 1.0 && L.y < dy + r + 0.1 && L.y > keelY(clamp(u)) - r) {
      const s = clamp((L.y - keelY(clamp(u))) / (dy - keelY(clamp(u))), 0.05, 1), w = hullW(clamp(u)) * secX(s) + r + 0.12;
      if (Math.abs(L.x) < w) {
        if (overH) { L.x = clamp(L.x, -HATCH.x + r, HATCH.x - r); L.z = clamp(L.z, HATCH.z0 + r, HATCH.z1 - r); if (L.y < dy - 0.2) { st.inside = true; st.neck = true; } } else if (L.y > dy - 0.7) L.y = dy + r + 0.1; else L.x = Math.sign(L.x || 1) * w;
      }
    }
    L.applyMatrix4(SHIP_M); p.x = L.x; p.y = L.y; p.z = L.z;
    return p;
  };
  // me: מיקום השחקן (מערכת הצלילה) · o: {silt 0..1, lift: 0..1 הקורה, burst: bool, boat2: null|{x,z,h}, hookAt, dim}
  D.tick = (dt, me, o = {}) => {
    D.t += dt; const t = D.t;
    D.sand.map.offset.set(Math.sin(t * 0.13) * 0.12 + t * 0.012, Math.cos(t * 0.11) * 0.12); D.surfTex.offset.set(t * 0.03, Math.sin(t * 0.2) * 0.1);
    D.surf.position.set(me.x, 0.02 * Math.sin(t), me.z); D.dome.position.set(me.x, me.y * 0.4 - 5, me.z);
    const dim = o.dim || 0; D.rays.material.opacity = (0.5 + 0.1 * Math.sin(t * 0.7) + 0.05 * Math.sin(t * 1.9)) * (1 - 0.85 * dim);
    D.fog.color.copy(FOG).lerp(SILT, 0.75 * (o.silt || 0)).multiplyScalar(1 - 0.35 * dim); D.fog.density = 0.034 + 0.24 * (o.silt || 0);
    for (let i = 0; i < D.grassAt.length; i++) { const g = D.grassAt[i]; o3.position.set(g[0], g[1], g[2]); o3.rotation.set(0.16 * Math.sin(t * 0.9 + g[4]), g[4], 0.2 * Math.sin(t * 0.7 + g[0])); o3.scale.setScalar(g[3]); o3.updateMatrix(); D.grass.setMatrixAt(i, o3.matrix); } D.grass.instanceMatrix.needsUpdate = true;
    D.toDive(D.hatchL.x, D.hatchL.y, D.hatchL.z, hatch);
    D.bt = o.burst ? (D.bt || 0) + dt : 0;
    for (let i = 0; i < D.fishP.length; i++) {
      const f = D.fishP[i]; f.px = f.x; f.py = f.y; f.pz = f.z;
      if (i < 16 && !(D.bt > 5)) {
        if (!D.bt) { const a = t * (0.5 + f.r * 0.4) + f.a; f.x = hatch.x + Math.cos(a) * 0.9; f.y = hatch.y - 1.3 - f.r * 1.2; f.z = hatch.z + Math.sin(a) * 0.9; } else { const k = D.bt - f.r * 0.35; if (k > 0) { const s = 6 * k * Math.exp(-k * 0.25), a = f.a; f.x = hatch.x + Math.cos(a) * s * 0.75; f.z = hatch.z + Math.sin(a) * s * 0.75; f.y = hatch.y - 1 + Math.min(4.5, s * 0.9) * (0.7 + f.r * 0.4); } }
      } else { const a = t * 0.32 + (i / 44) * 1.9 + f.r * 0.4, R = 9.5 + 2.2 * Math.sin(t * 0.21 + i * 0.05) + f.r * 1.6; const x = Math.cos(a) * R - 1, z = Math.sin(a) * R * 1.15 - 3, y = -8.5 + 2.4 * Math.sin(a * 1.4 + 1) + (f.r - 0.5) * 2 + 0.3 * Math.sin(t * 2 + i); const dx = x - me.x, dz = z - me.z, dd = Math.hypot(dx, y - me.y, dz), pu = dd < 3.6 ? (3.6 - dd) * 0.9 : 0; f.sx += ((dx / (dd || 1)) * pu - f.sx) * Math.min(1, dt * 5); f.sz += ((dz / (dd || 1)) * pu - f.sz) * Math.min(1, dt * 5); f.x = x + f.sx; f.y = y; f.z = z + f.sz; }
      const vx = f.x - f.px, vy = f.y - f.py, vz = f.z - f.pz, h = Math.hypot(vx, vz); if (h > 1e-5) f.h = Math.atan2(-vx, -vz);
      o3.position.set(f.x, f.y, f.z); o3.rotation.set(clamp(Math.atan2(vy, h || 1e-3), -0.7, 0.7), (f.h || 0) + 0.22 * Math.sin(t * 11 + i * 1.3), 0, 'YXZ'); o3.scale.setScalar(f.k * 1.5); o3.updateMatrix(); D.fish.setMatrixAt(i, o3.matrix);
    }
    D.fish.instanceMatrix.needsUpdate = true;
    D.bubT = (D.bubT || 0) - dt; if (D.bubT <= 0 && o.mouth) { D.bubT = D.bubN % 5 < 3 ? 0.12 : 1.5; D.bubN = (D.bubN || 0) + 1; const b = D.bubP[D.bubN % 30]; b.x = o.mouth.x; b.y = o.mouth.y; b.z = o.mouth.z; b.s = 0.5 + 1.1 * hash(D.bubN, 3); }
    if (D.bubN === undefined) D.bubN = 0;
    for (let i = 0; i < 30; i++) { const b = D.bubP[i]; if (b.y < 0) { b.y += dt * (1.3 + b.s * 0.5); b.x += Math.sin(t * 5 + i) * dt * 0.25; } o3.position.set(b.x, b.y, b.z); o3.rotation.set(0, 0, 0); o3.scale.setScalar(b.y < -0.05 ? b.s : 0.0001); o3.updateMatrix(); D.bub.setMatrixAt(i, o3.matrix); } D.bub.instanceMatrix.needsUpdate = true;
    // הקורה: נשענת על התיבה, ומשתחררת כשמחברים את הוו
    const lf = o.lift || 0; D.toDive(CHEST_AT[0] - 0.1 + lf * 0.9, CHEST_AT[1] + 0.72 - lf * 0.42, CHEST_AT[2] + 0.05 - lf * 0.75, D.beam.position); D.beam.rotation.set(0.05, 0.28 + 0.5 - lf * 0.5, 0.42 - lf * 0.3, 'YXZ');
    D.boat.position.set(START.x - 1.8, 0.05 * Math.sin(t * 0.9), START.z - 2.5); D.boat.rotation.set(0.03 * Math.sin(t * 0.8), 2.4, 0.05 * Math.sin(t * 0.7));
    D.boat2.visible = !!o.boat2; if (o.boat2) { D.boat2.position.set(o.boat2.x, 0.04, o.boat2.z); D.boat2.rotation.y = -o.boat2.h; }
    // החבל: מהסירה אל הוו
    const hk = o.hookAt; D.hook.visible = D.rope.visible = !!hk; if (hk) { D.hook.position.copy(hk); tmp.set(D.boat.position.x, 0, D.boat.position.z); const len = tmp.distanceTo(hk); D.rope.position.copy(tmp).add(hk).multiplyScalar(0.5); D.rope.scale.set(1, len, 1); tmp.sub(hk).normalize(); D.rope.quaternion.setFromUnitVectors(o3.up, tmp); if (o.eye) { _v.set(o.eye.x, o.eye.y, o.eye.z).sub(hk); const al = clamp(_v.dot(tmp), 0, len); D.rope.visible = _v.addScaledVector(tmp, -al).length() > 0.7; } } // חבל שעובר ממש ליד המצלמה — לא מצויר
  };
  D.dispose = () => { const R = E.api('render'); if (R && R.remove) R.remove(D.root); D.root.removeFromParent(); for (const x of D.own) if (x && x.dispose) x.dispose(); D.own.length = 0; if (D.grass) D.grass.dispose(); if (D.fish) D.fish.dispose(); if (D.bub) D.bub.dispose(); };
  return D;
}
export const START = { x: 10.5, y: -1.1, z: -21, h: 0 }; // כניסת הצולל: מול החרטום, רואים את הנשר
export { SHIP_M };

// ================= עזרים משותפים ל-m19 ול-m20 =================
// חפץ שצמוד לסירה (ילד של object3d — זז ונוטה איתה): ensure(vid) בכל צעד; הסירה נעלמה — מתחבר לחדשה
export function createRig(geo, name) {
  const m = new THREE.Mesh(geo, seaMaterial()); m.name = 'ch4-' + name; m.castShadow = false; m.receiveShadow = true;
  return { mesh: m, ensure(E, vid) { const V = E.api('vehicles'), o = vid && V.object3d ? V.object3d(vid) : null; if (!o) { m.removeFromParent(); return false; } if (m.parent !== o) o.add(m); return true; }, dispose() { m.removeFromParent(); geo.dispose(); } };
}
// דברים שחיים לאורך כמה שלבים של אותה משימה ונמחקים כשהיא נגמרת / מופסקת / נטענת: scoped(E, M, 'buoys', () => obj)
const SCOPE = new Map();
let scopeFx = null;
export function scoped(E, M, key, make) {
  const k = M.id + ':' + key;
  if (!SCOPE.has(k)) SCOPE.set(k, { id: M.id, o: make() });
  if (!scopeFx) { let t = 0; scopeFx = addFx({ frame(dt) { t += dt; if (t < 0.4) return; t = 0; let a = null; try { a = E.api('missions').active(); } catch { a = null; } for (const [q, v] of [...SCOPE]) if (!a || a.id !== v.id) { SCOPE.delete(q); try { v.o.dispose(); } catch { /* */ } } if (!SCOPE.size) { removeFx(scopeFx); scopeFx = null; } } }); }
  return SCOPE.get(k).o;
}
export function unscope(M, key) { const k = M.id + ':' + key, v = SCOPE.get(k); if (v) { SCOPE.delete(k); v.o.dispose(); } }
export const peekScope = (M, key) => { const v = SCOPE.get(M.id + ':' + key); return v ? v.o : null; };

// המקום של הסירה ליד המזח של המרינה (אותו חישוב כמו המנוע), והצד של הדק
export function marinaDock(E) {
  const W = E.api('world'), p = W.poi('marina') || { x: 975, z: 1180 };
  const d = dockPose((W.data() || {}).areas, p, (x, z) => E.isWater(x, z), W.heightAt, 200) || { x: 920, z: 1180.8, heading: -Math.PI / 2 };
  // sx/sz — הכיוון מהסירה אל הדק, edge — המרחק עד שפת הדק
  let sx = 0, sz = 0, edge = 3;
  for (let r = 1; r < 7 && !sx && !sz; r += 0.25) for (const [x, z] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (W.deckAt && W.deckAt(d.x + x * r, d.z + z * r) != null) { sx = x; sz = z; edge = r; break; }
  return { ...d, sx, sz, edge, deck: W.deckAt ? W.deckAt(d.x + sx * (edge + 0.5), d.z + sz * (edge + 0.5)) ?? 1.5 : 1.5 };
}
// נקודה מקומית בסירה (x ימינה, y למעלה, z אחורה) → עולם, לפי הסירה המצוירת
const _p = new THREE.Vector3(), _pq = new THREE.Quaternion();
export function onBoat(E, vid, x, y, z) {
  const V = E.api('vehicles'), o = V.object3d ? V.object3d(vid) : null;
  const v = V.get(vid);
  if (o && v) { o.getWorldQuaternion(_pq); _p.set(x, y, z).applyQuaternion(_pq); return { x: v.x + _p.x, y: (v.y || 0) + _p.y, z: v.z + _p.z }; } // המיקום מהסימולציה, הנטייה מהציור
  const s = Math.sin(v.heading), c = Math.cos(v.heading);
  return { x: v.x + x * c - z * s, y: (v.y || 0) + y, z: v.z + x * s + z * c };
}
export const BOAT = { role: 'boat_motor', boat: true };
// משחררים בלי למחוק (הדמות נשארת אחרי המשימה והולכת לדרכה)
export function release(M, key) { SCOPE.delete(M.id + ':' + key); }
// דולפין שקופץ מהמים: leap(x, z, כיוון) · tick(dt) — מחזיר true כשהוא באוויר
export function createDolphin(E) {
  const g = dolphinGeo(), m = new THREE.Mesh(g, seaMaterial()), R = E.api('render'); m.name = 'ch4-dolphin-animal'; m.visible = false; m.castShadow = true; m.rotation.order = 'YXZ';
  if (R && R.add) R.add(m);
  let q = null;
  return {
    mesh: m, busy: () => !!q,
    leap(x, z, h, o = {}) { q = { x, z, h, t: 0, T: o.T || 1.35, L: o.L || 6.5, H: o.H || 1.7, a: false, b: false }; m.visible = true; },
    tick(dt, spray) {
      if (!q) return false;
      q.t += dt; const k = q.t / q.T, y = -1.0 + (q.H + 1.0) * 4 * k * (1 - k), d = (k - 0.5) * q.L, fx = Math.sin(q.h), fz = -Math.cos(q.h);
      m.position.set(q.x + fx * d, y, q.z + fz * d); m.rotation.set(Math.atan2((q.H + 1) * 4 * (1 - 2 * k), q.L) * 0.95, -q.h, 0);
      if (!q.a && y > -0.1) { q.a = true; if (spray) spray.burst(m.position.x, 0.1, m.position.z, 14, 0.7); } if (q.a && !q.b && k > 0.6 && y < 0.1) { q.b = true; if (spray) spray.burst(m.position.x, 0.1, m.position.z, 24, 1); }
      if (k >= 1) { q = null; m.visible = false; }
      return true;
    },
    dispose() { if (R && R.remove) R.remove(m); m.removeFromParent(); g.dispose(); },
  };
}
// הדרך ברגל אל הסירה: מי שעוד לא על הרציף הולך קודם אל הכניסה שלו (בצד היבשה, באמצע הרוחב). על הרציף — null
let pierX = null;
export function pierWay(E, p) {
  const d = marinaDock(E), W = E.api('world'); if (!d.sz || !W.deckAt) return null;
  const zc = d.z + d.sz * (d.edge + 2.5);
  if ((W.deckAt(p.x, p.z) != null && Math.abs(p.z - zc) < 4) || Math.hypot(p.x - d.x, p.z - d.z) < 3.5) return null;
  // מועדון השייט עומד בין הטיילת לרציף — עוקפים אותו מדרום
  if (d.x < 940 && p.x > 961) return p.x > 973.5 && p.z < 1191.5 ? { x: 975.5, z: 1194, radius: 2, label: 'מסביב למועדון השייט' } : { x: 957, z: 1193.5, radius: 2, label: 'אל הרציף' };
  if (pierX == null) { pierX = d.x; for (let x = d.x; x < d.x + 90; x += 0.5) if (W.deckAt(x, zc) != null) pierX = x + 0.5; } // עד סוף הסיפון ולא עד התפר הראשון שבו: משם החץ הוביל את השחקן דרך פינה של מים, והוא נפל (m34)
  return Math.hypot(p.x - pierX - 1.5, p.z - zc) < 2.2 ? null : { x: pierX + 1.5, z: zc, radius: 1.8, label: 'הכניסה לרציף' };
}
// יוני (החבר לדרך) לא נכנס לסירה: נשאר במוסך עד סוף המשימה, וחוזר אחריה
export function noYoni(E, M) {
  const go = (on) => { try { const N = E.api('npc'); if (N && N.companion) N.companion({ with: on }); } catch { /* */ } };
  scoped(E, M, 'yoni', () => { go(false); return { dispose() { go(true); } }; });
}
// הרציף הדרומי עוצר סירות (פיזיקת הסירה מכירה רק קרקע). h נמוך: מי שהולך על הדק לא מרגיש אותו
export function pierSolid(E, M) {
  scoped(E, M, 'pier', () => { const C = E.api('city'), d = marinaDock(E), z = d.z + d.sz * (d.edge + 2.6), q = d.sz && C && C.addSolid ? C.addSolid({ id: 'ch4-pier3', minX: 840, maxX: 936, minZ: z - 2.3, maxZ: z + 2.3, y0: -4, y1: 0.95, h: 0.05 }) : null; return { dispose() { if (q && C.removeSolid) C.removeSolid(q); } }; });
}
// "הדולפין" על דופן הסירה, משני הצדדים, והשריטות שנחום מתגאה בהן (ילד של הסירה, קריאת ציור אחת)
export function createNamePlate() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const q = c.getContext('2d'), r = rng(12);
  q.fillStyle = '#17406f'; q.font = '800 74px "Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.direction = 'rtl'; q.fillText('הדולפין', 300, 60);
  q.strokeStyle = '#17406f'; q.lineWidth = 7; q.lineCap = 'round'; q.beginPath(); q.moveTo(60, 78); q.quadraticCurveTo(100, 18, 150, 60); q.moveTo(104, 40); q.lineTo(112, 20); q.moveTo(148, 60); q.lineTo(168, 48); q.moveTo(148, 60); q.lineTo(164, 76); q.stroke();
  for (let i = 0; i < 11; i++) { const x = 20 + r() * 440, y = 70 + r() * 46, l = 24 + r() * 80, a = -0.25 + r() * 0.4; for (const [w, k] of [[4.5, 'rgba(96,84,70,.75)'], [1.6, 'rgba(225,228,230,.95)']]) { q.strokeStyle = k; q.lineWidth = w; q.beginPath(); q.moveTo(x, y); q.lineTo(x + l * 0.6, y + l * 0.6 * a + 2); q.lineTo(x + l, y + l * a); q.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const p = [], u = [], n = [], z0 = -0.3, z1 = 2.2, y0 = 0.1, y1 = 0.7;
  for (const s of [-1, 1]) { const x0 = s * 1.222, x1 = s * 1.256, L = s > 0 ? [z1, z0] : [z0, z1]; /* הטקסט נקרא ישר משני הצדדים */ const A = [x0, y0, L[0]], B = [x0, y0, L[1]], C1 = [x1, y1, L[1]], D1 = [x1, y1, L[0]]; for (const [v, uv] of [[A, [0, 0]], [B, [1, 0]], [C1, [1, 1]], [A, [0, 0]], [C1, [1, 1]], [D1, [0, 1]]]) { p.push(...v); u.push(...uv); n.push(s, 0, 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.name = 'ch4-name';
  return { mesh: m, ensure(E, vid) { const V = E.api('vehicles'), o = vid && V.object3d ? V.object3d(vid) : null; if (!o) { m.removeFromParent(); return; } if (m.parent !== o) o.add(m); }, dispose() { m.removeFromParent(); g.dispose(); t.dispose(); m.material.dispose(); } };
}
export const namePlate = (E, M) => { const v = M.vehicles && M.vehicles.boat_motor; if (v) scoped(E, M, 'name', () => createNamePlate()).ensure(E, v); };
// חצי המפה: קלף ישן קרוע באלכסון — קו החוף, האי, הספינה הטרופה, ונתיב מקווקו שנקטע בקרע ליד המגדלור
export const HALF_MAP = { W: 768, H: 520 };
// הציור עצמו, גם ל-m24–m25 (ch5_secret.js): אותו חצי בדיוק. מחזיר את קו הקרע [[x, y], …]
export function paintHalfMap(q) {
  const { W, H } = HALF_MAP, r = rng(77), ink = '#4a2c12', F = '"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif';
  const tear = []; for (let i = 0; i <= 26; i++) { const k = i / 26; tear.push([W * (0.94 - 0.24 * k) + (r() - 0.5) * 26, H * k]); }
  const edge = () => { q.beginPath(); q.moveTo(10, 8); for (const [x, y] of tear) q.lineTo(x, Math.min(H - 8, Math.max(8, y))); q.lineTo(8, H - 10); q.closePath(); };
  q.save(); edge(); q.clip();
  q.fillStyle = '#ecd7a2'; q.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) { q.fillStyle = `rgba(150,100,45,${0.03 + r() * 0.05})`; q.beginPath(); q.arc(r() * W, r() * H, 10 + r() * 60, 0, 7); q.fill(); }
  q.fillStyle = 'rgba(200,160,90,.75)'; q.beginPath(); q.moveTo(0, 0); q.lineTo(W, 0); q.lineTo(W, 60); q.bezierCurveTo(620, 90, 560, 150, 470, 120); q.bezierCurveTo(380, 90, 330, 190, 220, 150); q.bezierCurveTo(140, 120, 100, 200, 0, 170); q.closePath(); q.fill(); q.strokeStyle = ink; q.lineWidth = 6; q.stroke();
  q.lineWidth = 2; q.strokeStyle = 'rgba(74,44,18,.45)'; for (let i = 0; i < 16; i++) { const x = 40 + r() * 600, y = 215 + r() * 230; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + 9, y - 9, x + 18, y); q.quadraticCurveTo(x + 27, y - 9, x + 36, y); q.stroke(); }
  q.fillStyle = 'rgba(200,160,90,.85)'; q.strokeStyle = ink; q.lineWidth = 5; q.beginPath(); q.ellipse(520, 300, 88, 44, -0.2, 0, 7); q.fill(); q.stroke(); // האי
  q.font = `700 30px ${F}`; q.fillStyle = ink; q.textAlign = 'center'; q.direction = 'rtl'; q.fillText('האי', 520, 310); q.fillText('"הנשר"', 300, 400);
  q.lineWidth = 6; q.beginPath(); q.moveTo(248, 322); q.quadraticCurveTo(300, 362, 352, 322); q.closePath(); q.stroke(); q.beginPath(); q.moveTo(296, 322); q.lineTo(306, 250); q.stroke(); q.beginPath(); q.moveTo(310, 254); q.quadraticCurveTo(346, 280, 340, 312); q.lineTo(303, 312); q.closePath(); q.fill(); // הספינה: תורן ומפרש
  q.strokeStyle = '#a3271c'; q.lineWidth = 7; q.setLineDash([20, 14]); q.beginPath(); q.moveTo(360, 300); q.bezierCurveTo(420, 210, 560, 200, W, 170); q.stroke(); q.setLineDash([]); // הנתיב שנקטע
  q.save(); q.translate(110, 270); q.strokeStyle = q.fillStyle = ink; q.lineWidth = 3; q.beginPath(); q.arc(0, 0, 46, 0, 7); q.stroke(); for (let i = 0; i < 4; i++) { q.rotate(Math.PI / 2); q.beginPath(); q.moveTo(0, -62); q.lineTo(10, 0); q.lineTo(-10, 0); q.closePath(); q.fill(); } q.restore(); // שושנת הרוחות
  q.font = `800 36px ${F}`; q.fillStyle = '#7a1c12'; q.fillText('המחצית השנייה — אצל האור', 278, 474);
  q.strokeStyle = 'rgba(110,70,30,.35)'; q.lineWidth = 4; for (const x of [250, 500]) { q.beginPath(); q.moveTo(x, 0); q.lineTo(x + 6, H); q.stroke(); }
  q.restore(); edge(); q.strokeStyle = 'rgba(120,75,30,.8)'; q.lineWidth = 9; q.stroke();
  return tear;
}
export function halfMapMat() {
  const c = document.createElement('canvas'); c.width = HALF_MAP.W; c.height = HALF_MAP.H; paintHalfMap(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, color: 0xf2ead8 }), d0 = m.dispose.bind(m); m.dispose = () => { t.dispose(); d0(); };
  return m;
}
// התיבה של "הנשר": קרשים, חישוקי ברזל עם מסמרות, מכסה קמור ונשר פליז על המכסה. מלבישים על החפץ 'chest' הקיים (המפה שבפנים נשארת)
export function dressChest(p) {
  const wd = C('#8a5a30'), wk = C('#5b3719'), ir = C('#7b8288'), br = C('#e3b23e'), bd = C('#9a7224'), in0 = C('#2a1a10'), base = new Geo(), lid = new Geo();
  const w = (x, y, z) => mix(wd, wk, 0.25 + 0.55 * noise2(x * 3 + 9, (y + z) * 26));
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { base.box(0.76, 0.115, 0.03, { p: [0, 0.07 + i * 0.12, s * 0.235] }, w); base.box(0.03, 0.115, 0.46, { p: [s * 0.37, 0.07 + i * 0.12, 0] }, w); }
  base.box(0.74, 0.03, 0.46, { p: [0, 0.02, 0] }, wk); base.box(0.7, 0.01, 0.42, { p: [0, 0.24, 0] }, in0);
  for (const x of [-0.27, 0.27]) { base.box(0.055, 0.375, 0.515, { p: [x, 0.19, 0] }, ir); for (const s of [-1, 1]) for (const y of [0.06, 0.19, 0.32]) base.add(ball(0.014, 6, 5), { p: [x, y, s * 0.26] }, br); }
  for (const s of [-1, 1]) for (const z of [-1, 1]) base.box(0.05, 0.38, 0.05, { p: [s * 0.37, 0.19, z * 0.235] }, bd); // פינות פליז
  for (const s of [-1, 1]) base.add(new THREE.TorusGeometry(0.06, 0.013, 6, 12), { p: [s * 0.395, 0.2, 0], r: [0, 1.5708, 0] }, br); // ידיות
  base.box(0.13, 0.13, 0.03, { p: [0, 0.3, -0.255] }, br); base.add(ball(0.02, 6, 5), { p: [0, 0.3, -0.272] }, in0);
  // המכסה הקמור (הציר מאחור; ‎-Z הוא הצד של המנעול). מרחב הציר: y=0.38, z=+0.235
  const R0 = 0.245, N = 9, arc = (k) => { const a = Math.PI * (k / N); return [Math.sin(a) * R0 * 0.72, -R0 * Math.cos(a)]; };
  for (let k = 0; k < N; k++) { const [y0, z0] = arc(k), [y1, z1] = arc(k + 1), c = w(k * 3, 1, k), c2 = mul(c, 0.72); lid.quad([-0.385, y0, z0], [-0.385, y1, z1], [0.385, y1, z1], [0.385, y0, z0], [c2, c, c, c2]); for (const x of [-0.27, 0.27]) lid.quad([x - 0.03, y0 * 1.05 + 0.006, z0 * 1.03], [x - 0.03, y1 * 1.05 + 0.006, z1 * 1.03], [x + 0.03, y1 * 1.05 + 0.006, z1 * 1.03], [x + 0.03, y0 * 1.05 + 0.006, z0 * 1.03], ir); for (const s of [-1, 1]) lid.tri([s * 0.385, 0, 0], [s * 0.385, y0, z0], [s * 0.385, y1, z1], mul(wk, 0.8)); }
  // הנשר: פרוש כנפיים, מצופה פליז
  const e = (x, z, d = 0.03) => [x, Math.sqrt(Math.max(0, 1 - (z / R0) ** 2)) * R0 * 0.72 + d, z], F = (a, b, c, k = 1) => lid.tri(e(...a), e(...b), e(...c), [mul(br, k), br, mul(br, 0.75)]);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x1 = s * (0.2 - i * 0.022), z1 = -0.1 + i * 0.038; F([s * 0.02, -0.05 + i * 0.02], [x1, z1], [s * 0.02, -0.02 + i * 0.022], 1 - i * 0.06); }
  F([-0.034, -0.08], [0.034, -0.08], [0, 0.09]); F([-0.045, 0.13], [0.045, 0.13], [0, 0.03], 0.8); lid.add(ball(0.026, 8, 6), { p: e(0, -0.09, 0.03), s: [1, 0.6, 1.2] }, br); F([0, -0.112], [0.012, -0.085], [0.055, -0.1]);
  lid.box(0.09, 0.09, 0.02, { p: [0, -0.02, -0.262] }, br);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15, side: THREE.DoubleSide, emissive: 0x3a2812, emissiveIntensity: 0.9 }), a = new THREE.Mesh(base.build(), m), lp = new THREE.Group(), l = new THREE.Mesh(lid.transform(new THREE.Matrix4().makeTranslation(0, 0, -0.235)).build(), m);
  lp.position.set(0, 0.38, 0.235); lp.add(l); a.castShadow = l.castShadow = true; a.receiveShadow = l.receiveShadow = true;
  const g = p.group, inside = g.children[g.children.length - 1]; for (const c of g.children) if (c !== inside) c.visible = false;
  // הצד הקדמי של החפץ המקורי הוא ‎+Z — מסובבים את המעטפת
  const shell = new THREE.Group(); shell.rotation.y = Math.PI; shell.add(a, lp); g.add(shell); p.inside = inside; inside.position.y = 0.27; if (inside.children[0]) { inside.children[0].material = p.mapMat = halfMapMat(); inside.children[0].castShadow = false; }
  const o0 = p.open, d0 = p.dispose; p.open = (k) => { o0(k); lp.rotation.x = k * 1.9; }; p.glow = () => {}; p.dispose = () => { a.geometry.dispose(); l.geometry.dispose(); m.dispose(); if (p.mapMat) p.mapMat.dispose(); d0(); };
  return p;
}
// הסלעים והקצף — גם לסלעים שליד המגדלור (m31, st7_ship.js)
export { rocksSteps };
