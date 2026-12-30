// דג תלת־ממדי פשוט (צבעי קודקודים, בלי טקסטורה) לפי אותו פרופיל של הציור (draw.js). משמש כשאין דגם של מכונה 86
// (models/index.js) — ואותו ממשק: fishMesh(id, len) → {group, swim(t, speed), flop(t), dispose()}.
// הדג שוכב לאורך X, האף בכיוון ‎+X, הגב למעלה. len בס"מ; הגודל בעולם — מטרים.
import * as THREE from 'three';
import { profile } from './draw.js';

const RINGS = 16, SIDES = 10;
let MAT = null;
export function fishMaterial() { if (!MAT) MAT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); return MAT; }

export function fishGeometry(sp, L) {
  const h = profile(sp), pos = [], col = [], idx = [];
  const back = new THREE.Color(sp.back), belly = new THREE.Color(sp.belly), fin = back.clone().multiplyScalar(1.15), c = new THREE.Color();
  const eel = sp.girth < 0.08, thick = sp.feature === 'puff' ? 0.9 : sp.feature === 'flat' ? 0.22 : eel ? 0.9 : 0.46;
  const bill = sp.feature === 'bill' ? 0.2 : sp.feature === 'snout' ? 0.05 : 0;
  const tailL = eel ? 0.04 : sp.tail === 'lunate' ? 0.15 : 0.17;
  const bodyL = L * (1 - tailL - bill * 0.9), x0 = L / 2 - L * bill * 0.9;
  const wz = (t) => (eel ? Math.sin(t * Math.PI * 2.4 + 0.4) * L * 0.05 * Math.min(1, t * 2) : 0);
  const X = (t) => x0 - t * bodyL;
  const v = (x, y, z, color) => { pos.push(x, y, z); col.push(color.r, color.g, color.b); return pos.length / 3 - 1; };
  const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233 + sp.len) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i <= RINGS; i++) {
    const t = i / RINGS, r = h(t) * L, rz = Math.max(0.002, r * thick);
    for (let j = 0; j < SIDES; j++) {
      const a = (j / SIDES) * Math.PI * 2, sy = Math.cos(a);
      c.copy(belly).lerp(back, THREE.MathUtils.smoothstep(sy, -0.25, 0.45));
      if (sp.pattern === 'bars' && i % 2 === 0 && sy > -0.2) c.multiplyScalar(0.72);
      else if (sp.pattern === 'wave' && i % 2 === 0 && sy > 0.3) c.multiplyScalar(0.55);
      else if (sp.pattern === 'spots' && hash(i, j) > 0.72) c.multiplyScalar(hash(j, i) > 0.3 ? 0.62 : 1.35);
      else if (sp.pattern === 'scale' && (i + j) % 2 === 0) c.multiplyScalar(0.9);
      if (i === 3 && sp.feature !== 'flat' && !eel) c.multiplyScalar(0.8); // קו הזים
      v(X(t), sy * r, Math.sin(a) * rz + wz(t), c);
    }
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) {
    const a = i * SIDES + j, b = i * SIDES + ((j + 1) % SIDES), d = a + SIDES, e = b + SIDES;
    idx.push(a, d, b, b, d, e);
  }
  // סגירת האף
  { const n = v(X(0) + L * 0.012, 0, 0, back); for (let j = 0; j < SIDES; j++) idx.push(n, j, (j + 1) % SIDES); }
  const tri = (p, color) => { const a = v(...p[0], color); for (let i = 1; i < p.length - 1; i++) { const b = v(...p[i], color), cc = v(...p[i + 1], color); idx.push(a, b, cc); } };
  // זנב
  {
    const tx = X(1), e = h(1) * L, W = L * tailL, S = Math.max(sp.girth * 0.5 * L * (sp.tail === 'lunate' ? 1.5 : 1), L * 0.07), z = wz(1);
    if (sp.tail === 'round') tri([[tx + 0.01, e, z], [tx - W * 0.6, S * 0.8, z], [tx - W, 0, z], [tx - W * 0.6, -S * 0.8, z], [tx + 0.01, -e, z]], fin);
    else if (sp.tail === 'square') tri([[tx + 0.01, e, z], [tx - W, S * 0.85, z], [tx - W * 0.85, 0, z], [tx - W, -S * 0.85, z], [tx + 0.01, -e, z]], fin);
    else { const n = sp.tail === 'lunate' ? 0.25 : 0.45; tri([[tx + 0.01, e, z], [tx - W, S, z], [tx - W * n, 0, z]], fin); tri([[tx + 0.01, -e, z], [tx - W * n, 0, z], [tx - W, -S, z]], fin); tri([[tx + 0.01, e, z], [tx - W * n, 0, z], [tx + 0.01, -e, z]], fin); }
  }
  // סנפיר גב, בטן וחזה
  const finAt = (a, b, rise, s) => tri([[X(a), s * h(a) * L * 0.85, wz(a)], [X((a + b) / 2) - L * 0.04, s * (h((a + b) / 2) * L + rise * L), wz((a + b) / 2)], [X(b), s * h(b) * L * 0.85, wz(b)]], fin);
  if (eel) { finAt(0.35, 0.98, 0.012, 1); finAt(0.5, 0.98, 0.008, -1); }
  else {
    finAt(sp.feature === 'snout' ? 0.66 : sp.feature === 'bill' ? 0.2 : 0.3, sp.feature === 'snout' ? 0.84 : sp.feature === 'bill' ? 0.42 : 0.58, sp.feature === 'bill' ? sp.girth : Math.max(0.05, sp.girth * 0.3), 1);
    finAt(0.66, 0.84, Math.max(0.035, sp.girth * 0.2), -1);
    for (const s of [-1, 1]) { const zz = h(0.28) * L * thick; tri([[X(0.27), -h(0.27) * L * 0.2, s * zz], [X(0.4), -h(0.4) * L * 0.55, s * (zz + L * 0.05)], [X(0.28), -h(0.28) * L * 0.55, s * zz]], fin); }
  }
  // חרב / חוטם / שפמים
  if (bill) tri([[X(0.03), h(0.03) * L * 0.4, 0], [L / 2, 0, 0], [X(0.03), -h(0.03) * L * 0.2, 0]], back);
  if (sp.feature === 'barb' || sp.feature === 'whisk') { const k = sp.feature === 'whisk' ? 1.8 : 1, dk = back.clone().multiplyScalar(0.7); for (const s of [-1, 1]) tri([[X(0.04), -h(0.04) * L * 0.4, s * h(0.04) * L * thick], [X(0.02), -h(0.04) * L * 0.55, s * h(0.04) * L * thick], [X(0.08) - L * 0.04, -L * 0.07 * k, s * L * 0.05 * k]], dk); }
  // עיניים
  {
    const white = new THREE.Color('#f4efd8'), black = new THREE.Color('#101010'), t = 0.09, er = L * (sp.girth > 0.3 ? 0.028 : eel ? 0.012 : 0.019);
    for (const s of [-1, 1]) {
      const y = h(t) * L * 0.34, z = s * (h(t) * L * thick * 0.95 + 0.002) + wz(t);
      const disc = (rr, zz, color, dx = 0) => { const n = 8, mid = v(X(t) + dx, y, zz, color), ring = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; ring.push(v(X(t) + dx + Math.cos(a) * rr, y + Math.sin(a) * rr, zz, color)); } for (let i = 0; i < n; i++) idx.push(mid, ring[i], ring[(i + 1) % n]); };
      disc(er, z, white); disc(er * 0.55, z + s * 0.002, black, er * 0.15);
    }
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  G.setIndex(idx);
  G.computeVertexNormals();
  return G;
}

export function fishMesh(sp, lenCm) {
  const L = Math.max(0.12, (lenCm || sp.len) / 100);
  const group = new THREE.Group(); group.name = 'fish-' + sp.id;
  const mesh = new THREE.Mesh(fishGeometry(sp, L), fishMaterial());
  mesh.userData.shadow = false;
  group.add(mesh);
  return {
    group, length: L,
    swim(t, speed = 1) { mesh.rotation.y = Math.sin(t * 7 * speed) * 0.09; },
    flop(t) { mesh.rotation.y = Math.sin(t * 17) * 0.28; mesh.rotation.z = Math.sin(t * 11) * 0.14; },
    still() { mesh.rotation.set(0, 0, 0); },
    dispose() { mesh.geometry.dispose(); group.removeFromParent(); },
  };
}
