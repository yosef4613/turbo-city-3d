// הרכבים שבחניוני השדה, מרחוק (r10-landside): צורה פשוטה לכל רכב — גוף, חלונות, גג וצמיגים — ב-InstancedMesh אחד. קטנה מהדגם מכל צד, ולכן
// מוסתרת בתוכו כשהדגמים של street/yard_cars.js מצוירים, ונשארת מעבר לטווח שלהם (מהאוויר, ומקצה השדה). מי שנסע — נעלם גם מכאן.
import * as THREE from 'three';
import { CARS } from '../../street/parked_data.js';

/** list: [{ x, z, y, heading, type, color, q? }] — q: הידית של yard_cars */
export function createFarCars(list, H) {
  const P = [], N = [], Cc = [], q = (a, b, c, d, k) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; for (const p of [a, b, c, a, c, d]) { P.push(...p); N.push(n[0] / l, n[1] / l, n[2] / l); Cc.push(k, k, k); } };
  // יחידה: x ±0.5 (רוחב), z ±0.5 (אורך, החזית ב-‎-z), y 0–1
  const ring = (x, zf, zb, y) => [[-x, y, zf], [x, y, zf], [x, y, zb], [-x, y, zb]], wall = (lo, up, k) => { for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; q(lo[n], lo[i], up[i], up[n], k); } }, cap = (r, k) => q(r[0], r[3], r[2], r[1], k);
  const a = ring(0.44, -0.455, 0.455, 0.14), b = ring(0.45, -0.46, 0.46, 0.5), c = ring(0.42, -0.24, 0.4, 0.55), d = ring(0.335, -0.06, 0.29, 0.94); wall(a, b, 1); cap(b, 0.96); wall(c, d, 0.05); cap(d, 1);
  for (const z of [-0.3, 0.3]) for (const s of [-1, 1]) { const x = s * 0.456, w = 0.07; if (s > 0) q([x, 0, z + w], [x, 0, z - w], [x, 0.36, z - w], [x, 0.36, z + w], 0.03); else q([x, 0, z - w], [x, 0, z + w], [x, 0.36, z + w], [x, 0.36, z - w], 0.03); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 }), mesh = new THREE.InstancedMesh(geo, mat, list.length), m = new THREE.Matrix4(), e = new THREE.Euler(), Q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), k = new THREE.Color(), on = new Uint8Array(list.length).fill(1), cars = list.filter((c) => CARS[c.type]);
  const put = (i, show) => { const c = cars[i], D = CARS[c.type]; e.set(0, -c.heading, 0); Q.setFromEuler(e); p.set(c.x, (c.y ?? H(c.x, c.z) + 0.1) + 0.02, c.z); s.set(D.W, D.H * 0.97, D.L); if (!show) s.setScalar(0); mesh.setMatrixAt(i, m.compose(p, Q, s)); };
  cars.forEach((c, i) => { put(i, true); mesh.setColorAt(i, k.set(c.color || '#cccccc')); }); mesh.count = cars.length; mesh.computeBoundingSphere();
  mesh.name = 'landside-far-cars'; mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.tcShadowSet = true;
  let cur = 0;
  return { mesh, count: cars.length,
    /** מי נסע ומי חזר: מעט בכל פריים */
    sync(n = 48) { let ch = false; for (let j = 0; j < n; j++) { const i = cur = (cur + 1) % cars.length, h = cars[i].q, sl = h && h.slot, v = sl ? (sl.on || sl.vid ? 1 : 0) : 1; if (v !== on[i]) { on[i] = v; put(i, !!v); ch = true; } } if (ch) mesh.instanceMatrix.needsUpdate = true; return ch; },
    dispose() { geo.dispose(); mat.dispose(); mesh.dispose(); } };
}
