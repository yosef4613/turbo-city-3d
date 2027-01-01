// מה שזז באולם המיון: הרצועות של המסועים, המזוודות, הדלתות, והדלת הנגללת אל הרחבה. הרכבות עצמן — של שירותי הקרקע (ground).
//   הרצועות — רשת אחת עם טקסטורה קטנה שזזה (offset), בלי תוכנית שיידר חדשה. המזוודות — אותם דגמים של הסרטים בנחיתות,
//   מופעים: קריאת ציור לכל סוג שרואים. המקומות מ-bagflow (traffic/airport/ground), פונקציה של הזמן.
import * as THREE from 'three';
import { bagGeos } from '../arrivals/bags.js';
import { BAG_COLORS } from '../arrivals/belts.js';
import { BAYS, BELT, TRUNK as T, HALLBOX, INB, DOORS, ROLL } from '../../../../../shared/bag_hall.js';

const MAX = 90;
// רצועה: מלבן לאורך קו (x0,y0,z0)→(x1,y1,z1) ברוחב w; v של הטקסטורה — מטרים לאורך הקו
function strip(P, U, a, b, w, v0 = 0) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz), h = Math.hypot(dx, dz) || 1, px = -dz / h * w / 2, pz = dx / h * w / 2, e = 0.004;
  const A = [a[0] + px, a[1] + e, a[2] + pz], B = [a[0] - px, a[1] + e, a[2] - pz], C = [b[0] - px, b[1] + e, b[2] - pz], D = [b[0] + px, b[1] + e, b[2] + pz];
  for (const [q, u, v] of [[A, 0, v0], [C, 1, v0 + L], [B, 1, v0], [A, 0, v0], [D, 0, v0 + L], [C, 1, v0 + L]]) { P.push(...q); U.push(u, v); }
  return v0 + L;
}
export function createHallDyn(group, { glass, doorMat }) {
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 64; const g = cv.getContext('2d');
  g.fillStyle = '#26292c'; g.fillRect(0, 0, 32, 64); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#2e3236' : '#212427'; g.fillRect(0, i * 8, 32, 5); } g.fillStyle = '#3c4247'; g.fillRect(0, 0, 32, 3); g.fillStyle = '#1a1c1e'; g.fillRect(0, 0, 2, 64); g.fillRect(30, 0, 2, 64);
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.repeat.set(1, 0.9);
  const mat = new THREE.MeshBasicMaterial({ map: tex }); mat.fog = false;
  const P = [], U = [], w = BELT.w, lo = BELT.low, hi = BELT.high; let v = 0;
  v = strip(P, U, [HALLBOX.x1, lo, T.zIn], [T.x + w / 2, lo, T.zIn], w, v); v = strip(P, U, [T.x, lo, T.zIn + w / 2], [T.x, lo, T.zUp], w, v); v = strip(P, U, [T.x, lo, T.zUp], [T.x, hi, T.zTop], w, v); v = strip(P, U, [T.x, hi, T.zTop], [T.x, hi, T.zSort - w / 2], w, v); strip(P, U, [T.x - w / 2, hi, T.zSort], [T.end, hi, T.zSort], w, v);
  strip(P, U, [INB.x0, lo, INB.z], [INB.x1, lo, INB.z], w); for (const d of INB.dips) strip(P, U, [d, lo - 0.1, INB.z + 0.55], [d, -0.9, INB.zEnd], w);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); geo.computeBoundingSphere();
  const belt = new THREE.Mesh(geo, mat); belt.name = 'baghall-belts'; group.add(belt);

  const bmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.08 }); bmat.fog = false;
  const kinds = bagGeos(), bags = kinds.map((q, k) => { const m = new THREE.InstancedMesh(q, bmat, MAX); m.name = 'baghall-bags-' + k; m.frustumCulled = false; m.count = 0; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); return m; }), cnt = kinds.map(() => 0);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3(), K = new THREE.Color();

  // הדלתות: כנף אחת לכל דלת צוות (נגללת הצדה), ולרחבה — תריס של פסים שנגלל למעלה
  const D = DOORS, leafG = new THREE.BoxGeometry(1, 1, 1), SL = 9, leaves = new THREE.InstancedMesh(leafG, doorMat, 2 + SL); leaves.name = 'baghall-doors'; leaves.frustumCulled = false; group.add(leaves);
  const open = [0, 0, 0], shown = [-1, -1, -1];
  const put = (i, x, y, z, sx, sy, sz, c) => { leaves.setMatrixAt(i, M.compose(V.set(x, y, z), Q.identity(), S.set(sx, Math.max(0.001, sy), sz))); leaves.setColorAt(i, K.set(c)); };
  function setDoors() {
    if (open.every((o, i) => Math.abs(o - shown[i]) < 1e-3)) return; open.forEach((o, i) => { shown[i] = o; });
    put(0, D.land.x - 0.1, D.land.h / 2, D.land.z + open[0] * (D.land.w - 0.1), 0.07, D.land.h, D.land.w, '#8fa0ac'); put(1, D.air.x + open[1] * (D.air.w - 0.1), D.air.h / 2, D.air.z - 0.02, D.air.w, D.air.h, 0.07, '#8fa0ac');
    const h = D.apron.h / SL; for (let i = 0; i < SL; i++) { const y = h * (i + 0.5) + open[2] * D.apron.h; put(2 + i, D.apron.x, Math.min(y, D.apron.h + 0.45), D.apron.z - 0.12, D.apron.w, y > D.apron.h + 0.3 ? 0.001 : h - 0.03, 0.06, i % 3 ? '#c3cacf' : '#eab83a'); }
    leaves.instanceMatrix.needsUpdate = true; leaves.instanceColor.needsUpdate = true;
  }
  setDoors(); void glass; void ROLL; void BAYS;
  return {
    bags, belt, open,
    /** each — bags.each של הקרקע; now — שניות */
    update(now, each) {
      tex.offset.y = -((now * BELT.v * 0.9) % 1);
      cnt.fill(0);
      if (each) each((b, p) => {
        const k = b.k, n = cnt[k]; if (n >= MAX) return; cnt[k]++;
        E.set(-p.up, -(p.a + b.yaw) + Math.PI / 2, 0); Q.setFromEuler(E); if (p.up) { E.set(0, -p.a, 0); Q.setFromEuler(E).multiply(Q2.setFromAxisAngle(X, p.up)).multiply(Q3.setFromAxisAngle(Y, Math.PI / 2 - b.yaw)); }
        M.compose(V.set(p.x, p.y + 0.01, p.z), Q, S.setScalar(b.sc)); bags[k].setMatrixAt(n, M); bags[k].setColorAt(n, K.set(b.c === 8 ? '#ff5a24' : k === 3 ? '#c79c66' : BAG_COLORS[b.c % 8]));
      });
      bags.forEach((m, k) => { m.count = cnt[k]; m.visible = cnt[k] > 0; if (cnt[k]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } });
    },
    /** דלת i: לכיוון want (0/1) */
    door(i, want, dt, sp = 3.2) { const o = open[i]; open[i] = o + Math.sign(want - o) * Math.min(Math.abs(want - o), dt * sp); }, setDoors,
    count: () => cnt.reduce((a, b) => a + b, 0),
    dispose() { group.remove(belt, leaves, ...bags); for (const x of [geo, mat, tex, bmat, leafG, ...kinds]) x.dispose(); for (const m of bags) m.dispose(); leaves.dispose(); },
  };
}
const Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
