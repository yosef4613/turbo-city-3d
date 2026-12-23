// אנשים לקריירות (נהג האוטובוס, מגדל הפיקוח): אותה דמות ואותה תוכנית שיידר של הולכי הרגל (peds/mesh.js), ולכן קבוצה שלמה —
// מחכים, הולכים, יושבים באוטובוס — היא קריאת ציור אחת (שתיים כשעומדים ממש לידם). גברים, בחורים וילדים בלבד (peds/sim.js makeLook).
// אדם (p): { L (מראה), x, y, z, yaw, ph, amp, pose, head, on (true — במערכת הרכב: x ימינה, y למעלה, z אחורה), path, pi, v, bag }
// yaw: 0 = פונה אל ‎+Z. pose: 0 עומד/הולך · 1 יושב · 4 מנופף.
import * as THREE from 'three';
import { PED_CROWDS } from '../../../../shared/ped_crowds.js';

const TAU = Math.PI * 2;
const NEAR_D = 20;
let mods = null;
/** טוען את מודול הולכי הרגל (כבר בזיכרון ברוב המקרים). null — אין, וממשיכים בלי דמויות */
export function loadPeople() {
  if (!mods) mods = Promise.all([import('../../../peds/mesh.js'), import('../../../peds/sim.js')]).then(([m, s]) => ({ ...m, makeLook: s.makeLook })).catch(() => null);
  return mods;
}

export function createCrowd(M, E, name, maxNear, maxFar) {
  const meshes = M.makePedMeshes(maxNear, maxFar, name);
  const group = new THREE.Group();
  group.name = name;
  group.add(meshes.near, meshes.far);
  PED_CROWDS.add(meshes.near); PED_CROWDS.add(meshes.far);
  const R = E.api('render');
  R.add(group);
  const list = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), s = new THREE.Vector3();
  let t = 0;
  function add(look, x, y, z, yaw = 0) {
    const L = M.pedBody(look);
    const p = { L, x, y, z, yaw, ph: list.length * 1.7, amp: 0, pose: 0, head: 0, on: false, path: null, pi: 0, v: L.v || 1.35, vCur: 0, hide: false };
    list.push(p);
    return p;
  }
  function remove(p) { const i = list.indexOf(p); if (i >= 0) list.splice(i, 1); }
  // הליכה לאורך p.path (נקודות {x, y?, z}) → true כשהגיע
  function walk(p, dt) {
    if (!p.path) return true;
    let d = p.v * dt;
    while (p.pi < p.path.length) {
      const b = p.path[p.pi], dx = b.x - p.x, dz = b.z - p.z, L = Math.hypot(dx, dz);
      if (L > 0.02) p.want = Math.atan2(dx, dz);
      if (L > d) { p.x += (dx / L) * d; p.z += (dz / L) * d; if (b.y != null) p.y += (b.y - p.y) * Math.min(1, d / L); break; }
      p.x = b.x; p.z = b.z; if (b.y != null) p.y = b.y;
      d -= L; p.pi++;
    }
    const dy = Math.atan2(Math.sin((p.want ?? p.yaw) - p.yaw), Math.cos((p.want ?? p.yaw) - p.yaw));
    p.yaw += dy * Math.min(1, dt * 9);
    p.amp = Math.min(1, p.amp + dt * 5);
    p.ph = (p.ph + (dt * p.v) / (1.45 * (p.L.h / 1.75)) * TAU) % (TAU * 1000);
    if (p.pi >= p.path.length) { p.path = null; return true; }
    return false;
  }
  function rest(p, dt) { p.amp = Math.max(0, p.amp - dt * 5); }
  function face(p, yaw, dt) { const d = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)); p.yaw += d * Math.min(1, dt * 6); }
  /** ציור: carM — מטריצת הרכב (למי ש-on), או null */
  function frame(dt, carM) {
    t += dt;
    const cam = R.camera && R.camera(), night = R.isNight && R.isNight();
    meshes.material.userData.time.value = t % 1000;
    meshes.material.userData.glow.value = night ? 0.16 : 0.07;
    let i = 0, j = 0;
    for (let k = 0; k < list.length; k++) {
      const p = list[k];
      if (p.hide) continue;
      const sc = p.L.h / 1.75;
      m.compose(pos.set(p.x, p.y, p.z), q.setFromAxisAngle(up, p.yaw), s.set(sc, sc, sc));
      if (p.on) { if (!carM) continue; m.premultiply(carM); }
      const e = m.elements;
      const d = cam ? Math.hypot(e[12] - cam.position.x, e[14] - cam.position.z) : 0;
      if (d > 170) continue;
      const nr = d < NEAR_D && i < maxNear && !(p.on && p.pose === 1);
      if (!nr && j >= maxFar) continue;
      const me = nr ? meshes.near : meshes.far, o = nr ? i++ : j++;
      m.toArray(me.instanceMatrix.array, o * 16);
      M.putPed(me.geometry.attributes, o, p.L, p.ph, p.amp, p.pose, p.head);
    }
    put(meshes.near, i); put(meshes.far, j);
  }
  function put(me, c) {
    me.count = c; me.visible = c > 0;
    if (!c) return;
    me.instanceMatrix.needsUpdate = true;
    const A = me.geometry.attributes;
    for (let k = 0; k < M.PED_ATTRS.length; k++) A[M.PED_ATTRS[k]].needsUpdate = true;
  }
  function dispose() {
    list.length = 0;
    for (const me of [meshes.near, meshes.far]) { PED_CROWDS.delete(me); me.geometry.dispose(); me.dispose(); }
    meshes.material.dispose();
    if (R.remove) R.remove(group);
    group.removeFromParent();
  }
  return { list, add, remove, walk, rest, face, frame, dispose, group };
}

// ---------- גוף מקופסאות צבועות: גאומטריה אחת, צבע והצללה אפויים בקודקודים ----------
// parts: [w, h, l, x, y, z, '#צבע', סיבוב-Y?, סיבוב-X?]  (x,y,z — המרכז)
export function paintedGeo(parts) {
  const P = [], N = [], C = [], I = [];
  const mm = new THREE.Matrix4(), e = new THREE.Euler(), qq = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), c = new THREE.Color();
  const F = [[1, 0, 0, 0.86], [-1, 0, 0, 0.86], [0, 1, 0, 1.06], [0, -1, 0, 0.55], [0, 0, 1, 0.94], [0, 0, -1, 0.94]];
  for (const [w, h, l, x, y, z, col, ry = 0, rx = 0] of parts) {
    mm.compose(v.set(x, y, z), qq.setFromEuler(e.set(rx, ry, 0, 'YXZ')), one);
    c.set(col);
    for (const [nx, ny, nz, k] of F) {
      const i0 = P.length / 3, u = nx ? [0, 1, 0] : [1, 0, 0], w2 = nx ? [0, 0, 1] : ny ? [0, 0, 1] : [0, 1, 0];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const lx = (nx + u[0] * a + w2[0] * b) * w / 2, ly = (ny + u[1] * a + w2[1] * b) * h / 2, lz = (nz + u[2] * a + w2[2] * b) * l / 2;
        v.set(lx, ly, lz).applyMatrix4(mm); P.push(v.x, v.y, v.z);
        v.set(nx, ny, nz).applyQuaternion(qq); N.push(v.x, v.y, v.z);
        const g = k * (ny ? 1 : 0.9 + 0.12 * (ly / (h || 1) + 0.5));
        C.push(c.r * g, c.g * g, c.b * g);
      }
      // סדר הקודקודים לפי כיוון הנורמל
      const cr = [u[1] * w2[2] - u[2] * w2[1], u[2] * w2[0] - u[0] * w2[2], u[0] * w2[1] - u[1] * w2[0]];
      if (cr[0] * nx + cr[1] * ny + cr[2] * nz > 0) I.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); else I.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  return g;
}
let paintM = null;
export const paintMat = () => paintM || (paintM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05 }));
