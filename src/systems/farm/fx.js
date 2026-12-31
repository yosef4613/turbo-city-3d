// החווה — חלקיקים של העבודה: אבק בחרישה, זרעים, טיפות מים, קש. קריאת ציור אחת, רק בזמן עבודה (count = 0 — מוסתר).
import * as THREE from 'three';
const N = 220;
const KIND = {
  plow: { c: [0.36, 0.22, 0.12], c2: [0.55, 0.4, 0.25], up: 1.3, side: 0.8, g: -4.5, life: 0.7, s: 0.13 },
  sow: { c: [0.85, 0.68, 0.32], c2: [0.95, 0.85, 0.55], up: 0.4, side: 0.5, g: -7, life: 0.45, s: 0.055 },
  water: { c: [0.45, 0.7, 0.92], c2: [0.8, 0.92, 1], up: 1.1, side: 1.3, g: -6, life: 0.6, s: 0.07 },
  milk: { c: [0.98, 0.98, 0.95], c2: [0.9, 0.92, 0.92], up: -0.6, side: 0.05, g: -5, life: 0.3, s: 0.03 },
  wool: { c: [0.97, 0.95, 0.9], c2: [0.88, 0.84, 0.76], up: 1.0, side: 0.7, g: -2.6, life: 0.9, s: 0.1 },
  harvest: { c: [0.9, 0.74, 0.3], c2: [0.7, 0.62, 0.25], up: 2.1, side: 1.1, g: -5, life: 0.8, s: 0.09 },
};
export function createFx() {
  const geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }); /* חומר רגיל: תוכנית שכבר קיימת, בלי אחת נוספת לחלקיקים */ mat.name = 'farm-fx';
  const m = new THREE.InstancedMesh(geo, mat, N); m.name = 'farm-fx'; m.setColorAt(0, new THREE.Color(1, 1, 1));
  m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
  const P = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, s: 0.1, g: -5, r: 0, y0: 0 }));
  let head = 0, live = 0;
  return {
    mesh: m,
    // n חלקיקים סביב (x, y, z), מפוזרים על פני rx × rz
    emit(kind, x, y, z, rx = 0.3, rz = 0.3, n = 3, floor = y) {
      const K = KIND[kind]; if (!K) return;
      for (let i = 0; i < n; i++) {
        const j = head, p = P[j]; head = (head + 1) % N;
        p.x = x + (Math.random() - 0.5) * 2 * rx; p.y = y; p.z = z + (Math.random() - 0.5) * 2 * rz; p.y0 = floor;
        p.vx = (Math.random() - 0.5) * 2 * K.side; p.vz = (Math.random() - 0.5) * 2 * K.side; p.vy = K.up * (0.5 + Math.random() * 0.7); p.g = K.g; p.t = 0; p.life = K.life * (0.7 + Math.random() * 0.6); p.s = K.s * (0.6 + Math.random() * 0.8); p.r = Math.random() * 6;
        const q = Math.random(), C = m.instanceColor.array; for (let k = 0; k < 3; k++) C[j * 3 + k] = K.c[k] + (K.c2[k] - K.c[k]) * q;
      }
      m.instanceColor.needsUpdate = true; live = 1;
    },
    frame(dt) {
      if (!live) { if (m.visible) { m.visible = false; m.count = 0; } return; }
      const M = m.instanceMatrix.array; let any = 0;
      for (let i = 0; i < N; i++) {
        const p = P[i], o = i * 16; let s = 0;
        if (p.t < p.life && p.s) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y = Math.max(p.y0 + 0.02, p.y + p.vy * dt); s = p.s * Math.max(0, 1 - (p.t / p.life) ** 3); any = 1; }
        const c = Math.cos(p.r) * s, n = Math.sin(p.r) * s;
        M[o] = c; M[o + 1] = 0; M[o + 2] = -n; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = s; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = n; M[o + 9] = 0; M[o + 10] = c; M[o + 11] = 0; M[o + 12] = p.x; M[o + 13] = p.y; M[o + 14] = p.z; M[o + 15] = 1;
      }
      live = any; m.count = N; m.visible = true; m.instanceMatrix.needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); m.dispose(); },
  };
}
