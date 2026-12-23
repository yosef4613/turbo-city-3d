// הדיג הגדול — הדגמים. **גרסה זמנית של מכונה 84 (צורות פשוטות)** — מכונה 86 מחליפה את הקובץ הזה כולו, באותו ממשק:
//   fishMesh(id, len)  → { group, swim(t, speed), flop(t), dispose() }   len בס"מ. הראש אל ‎-Z, הגב אל ‎+Y, הראשית באמצע הגוף
//   rodMesh(id)        → { group, tip, bend(k, side), reel(angle), dispose() }
//        הראשית — מקום היד הראשית (ימין) על הידית; החכה לאורך ‎+Y; הסליל והטבעות בצד ‎-Z (כשהחכה מוטה קדימה — למטה).
//        tip — Object3D בקצה (זז עם הכיפוף). bend: k ‏0..1 — מתכופפת אל ‎-Z; side ‎-1..1 — גם אל X. handle — כמה מ' מהראשית אחורה עד סוף הידית
//   rig(kind)          → { group, dispose() }   kind: 'float' | 'sinker' | 'spinner' | 'spoon' | 'plug' | 'jig'. float: הראשית בקו המים
//   line()             → { mesh, set(ax,ay,az, bx,by,bz, sag), dispose() }   חוט אחד, קריאת ציור אחת, קואורדינטות עולם
//   createFx()         → { group, splash(x, y, z, size), ripple(x, y, z, size), update(dt), dispose() }
// חומר אחד לכל הדגמים (material()) — תוכנית שיידר אחת; עוד שתיים: החוט והאדוות.
import * as THREE from 'three';

let shared = null, users = 0;
export function material() {
  if (!shared) shared = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05, side: THREE.DoubleSide });
  return shared;
}
const C = (h) => new THREE.Color(h);

/** בונה גאומטריה אחת עם צבע לכל קודקוד */
function builder() {
  const P = [], N = [], K = [], I = [];
  const v = (x, y, z, nx, ny, nz, c) => { P.push(x, y, z); N.push(nx, ny, nz); K.push(c.r, c.g, c.b); return P.length / 3 - 1; };
  const b = {
    // צינור לאורך טבעות [{x,y,z, rx, ry, c}] שמאונכות ל-axis ('y' | 'z'); col(ring, angle)
    tube(R, n, axis, col, caps = true) {
      const at = R.map((r) => { const row = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, s = Math.sin(a), k = Math.cos(a); row.push(axis === 'z' ? v(r.x + s * r.rx, r.y + k * r.ry, r.z, s, k, 0, col(r, a)) : v(r.x + s * r.rx, r.y, r.z + k * r.ry, s, 0, k, col(r, a))); } return row; });
      for (let j = 0; j < at.length - 1; j++) for (let i = 0; i < n; i++) { const a = at[j][i], q = at[j][i + 1], c = at[j + 1][i], d = at[j + 1][i + 1]; I.push(a, c, q, q, c, d); }
      if (caps) for (const e of [0, at.length - 1]) { const r = R[e], m = v(r.x, r.y, r.z, 0, axis === 'y' ? (e ? 1 : -1) : 0, axis === 'z' ? (e ? 1 : -1) : 0, col(r, 0)); for (let i = 0; i < n; i++) I.push(m, at[e][i], at[e][i + 1]); }
      return b;
    },
    tri(a, q, c, k1, k2 = k1, k3 = k1) { const n = new THREE.Vector3().subVectors(new THREE.Vector3(...q), new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c), new THREE.Vector3(...a))).normalize(); I.push(v(...a, n.x, n.y, n.z, k1), v(...q, n.x, n.y, n.z, k2), v(...c, n.x, n.y, n.z, k3)); return b; },
    done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); return g; },
  };
  return b;
}
function meshOf(g, name) { users++; const m = new THREE.Mesh(g, material()); m.name = name; m.castShadow = false; m.receiveShadow = false; return m; }
const freeMesh = (m) => { m.geometry.dispose(); if (--users <= 0 && shared) { users = 0; shared.dispose(); shared = null; } };

// ---------- דגים: [גובה, רוחב (חלק מהאורך), גב, בטן, סנפירים] ----------
const LOOK = {
  'FS-LK-01': [0.32, 0.17, '#7a6430', '#e0c277', '#a8683a'], 'FS-LK-02': [0.4, 0.15, '#5d6b63', '#c9d2c4', '#6d7a80'], 'FS-LK-03': [0.22, 0.2, '#43433c', '#d6d2c0', '#4a4840'],
  'FS-LK-04': [0.24, 0.13, '#5f7348', '#e9c7b4', '#c98a68'], 'FS-LK-05': [0.17, 0.11, '#4f6636', '#e2dca6', '#a5743a'], 'FS-LK-06': [0.075, 0.06, '#3d3a26', '#bfb27a', '#3d3a26'],
  'FS-LK-07': [0.24, 0.14, '#7c6f3f', '#e6d9a8', '#b8763f'], 'FS-LK-08': [0.26, 0.16, '#6d7547', '#dcd9b2', '#6b6a4a'], 'FS-LK-09': [0.16, 0.13, '#565a58', '#d9d6ca', '#565a58'],
  'FS-SE-01': [0.21, 0.09, '#2f5f86', '#e8eef2', '#8fa4b2'], 'FS-SE-02': [0.2, 0.12, '#1f6a72', '#eef2f0', '#5a7a80'], 'FS-SE-03': [0.41, 0.14, '#7e8c97', '#eef1f2', '#8a939c'],
  'FS-SE-04': [0.25, 0.14, '#5f6f7a', '#eef0ee', '#7a868e'], 'FS-SE-05': [0.33, 0.2, '#6b4a2f', '#cda878', '#7a5636'], 'FS-SE-06': [0.29, 0.21, '#1c3557', '#dfe6ea', '#e2c23c'],
  'FS-SE-07': [0.13, 0.09, '#4d626e', '#eaf0f2', '#35464f'], 'FS-SE-08': [0.18, 0.13, '#26344f', '#cfd8de', '#26344f'], 'FS-SE-09': [0.26, 0.14, '#d3503c', '#f6cdb8', '#eeb14a'],
  'FS-SE-10': [0.22, 0.15, '#66757e', '#e8ecec', '#7f8a90'], 'FS-SE-11': [0.36, 0.13, '#6f7048', '#d5cfa0', '#8a7f48'], 'FS-SE-12': [0.1, 0.07, '#4a3a22', '#c9a653', '#4a3a22'],
  'FS-SE-13': [0.5, 0.12, '#8c7f45', '#ddd3a0', '#6d6438'], 'FS-SE-14': [0.44, 0.4, '#8d7a4b', '#f3eee0', '#b89a55'], 'FS-SE-15': [0.17, 0.09, '#3c7a86', '#eef3f3', '#9db0b8'],
};
export function fishMesh(id, len) {
  const [H, W, bc, wc, fc] = LOOK[id] || LOOK['FS-LK-01'], L = len / 100, back = C(bc), belly = C(wc), fin = C(fc), dark = C('#14181a'), white = C('#f4f4ee');
  const long = H < 0.11, beak = id === 'FS-SE-08', b = builder(), n = 12, R = [], S = 11;
  const prof = (u) => (long ? Math.min(1, u * 9) * Math.min(1, (1.02 - u) * 3) : Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.75) * 0.94 + 0.06 * (1 - u));
  const end = long ? 1 : 0.84;
  for (let i = 0; i <= S; i++) { const u = i / S, p = Math.max(0.05, prof(u)); R.push({ x: 0, y: 0, z: (-0.5 + u * end) * L, rx: (W / 2) * L * p, ry: (H / 2) * L * p }); }
  const mix = new THREE.Color();
  b.tube(R, n, 'z', (r, a) => { const k = Math.cos(a); return mix.copy(belly).lerp(back, Math.min(1, Math.max(0, k * 0.9 + 0.35))).clone(); });
  const zt = (-0.5 + end) * L, h = H * L * 0.5;
  if (!long) { b.tri([0, 0, zt - 0.03 * L], [0, h * 0.95, 0.5 * L], [0, 0, 0.42 * L], back, fin, fin).tri([0, 0, zt - 0.03 * L], [0, 0, 0.42 * L], [0, -h * 0.95, 0.5 * L], back, fin, fin); }
  b.tri([0, h * 0.85, -0.12 * L], [0, h * (long ? 1.6 : 1.5), 0.05 * L], [0, h * 0.6, 0.24 * L], back, fin, fin).tri([0, -h * 0.75, 0.08 * L], [0, -h * 1.35, 0.18 * L], [0, -h * 0.5, 0.26 * L], belly, fin, fin);
  for (const s of [-1, 1]) {
    b.tri([s * W * 0.42 * L, -h * 0.15, -0.2 * L], [s * W * 0.78 * L, -h * 0.45, -0.05 * L], [s * W * 0.42 * L, -h * 0.5, -0.15 * L], belly, fin, fin);
    const ez = -0.4 * L, er = Math.max(0.0035, H * L * (long ? 0.12 : 0.065)), ex = s * (W / 2) * L * prof(0.1 / end) * 0.93, ey = h * 0.2;
    for (const [q, col, o] of [[1.5, white, 0], [1, dark, 0.0015]]) for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, c = ((i + 1) / 6) * 6.283; b.tri([ex + s * (o + 0.001), ey, ez], [ex + s * o, ey + Math.cos(a) * er * q, ez + Math.sin(a) * er * q], [ex + s * o, ey + Math.cos(c) * er * q, ez + Math.sin(c) * er * q], col); }
  }
  if (beak) b.tube([{ x: 0, y: 0.01 * L, z: -0.47 * L, rx: 0.018 * L, ry: 0.01 * L }, { x: 0, y: 0.01 * L, z: -0.82 * L, rx: 0.002, ry: 0.002 }], 5, 'z', () => back);
  const g = b.done(), mesh = meshOf(g, 'fish-' + id), base = g.attributes.position.array.slice(), pos = g.attributes.position;
  const group = new THREE.Group(); group.add(mesh);
  // הגוף מתפתל: הזזה לצד, גדלה אל הזנב
  const wave = (ph, amp) => { const a = pos.array; for (let i = 0; i < a.length; i += 3) { const u = base[i + 2] / L + 0.5; a[i] = base[i] + Math.sin(ph - u * (long ? 9 : 4.2)) * amp * L * (0.12 + u * u); } pos.needsUpdate = true; };
  return { group, len: L, swim: (t, speed = 1) => wave(t * (5 + 7 * speed), 0.07 + 0.05 * Math.min(1, speed)), flop: (t) => wave(t * 17, 0.1 * Math.max(0, Math.sin(t * 1.9)) + 0.015), dispose() { group.removeFromParent(); freeMesh(mesh); } };
}

// ---------- חכות ----------
const ROD = {
  'rod-l1': [4.0, '#3e5a37', '#e9e3cf', '#2e2e2c', 0], 'rod-l2': [3.6, '#8b97a2', '#d23a3a', '#c9a06a', 1], 'rod-l3': [2.4, '#22272e', '#2f6fd0', '#c9a06a', 1.15], 'rod-l4': [3.3, '#4d4030', '#f2efe6', '#262626', 1.3], 'rod-l5': [4.2, '#d9822b', '#f4ef4a', '#1e1e1e', 1.6],
  'SR-JIG': [1.9, '#16324a', '#e8c33a', '#222222', 1.5], 'SR-TROLL': [2.1, '#262a2e', '#d23a3a', '#222222', 1.8], 'SR-DEEP': [2.4, '#b4521c', '#f4ef4a', '#1e1e1e', 2.2],
};
export function rodMesh(id) {
  const [L, blank, tipc, grip, rk] = ROD[id] || ROD['rod-l1'], b = builder(), H = 0.34 + (L > 3 ? 0.12 : 0), up = L - H, n = 6, R = [], cb = C(blank), ct = C(tipc), cg = C(grip), metal = C('#c3c9ce'), dk = C('#23272b');
  const seg = 18, r0 = 0.0105 + L * 0.0012;
  b.tube([{ x: 0, y: -H, z: 0, rx: 0.017, ry: 0.017 }, { x: 0, y: -0.1, z: 0, rx: 0.015, ry: 0.015 }, { x: 0, y: 0.1, z: 0, rx: 0.016, ry: 0.016 }, { x: 0, y: 0.24, z: 0, rx: 0.012, ry: 0.012 }], 8, 'y', () => cg);
  for (let i = 0; i <= seg; i++) { const u = i / seg, r = r0 * (1 - u * 0.86); R.push({ x: 0, y: 0.2 + u * (up - 0.2), z: 0, rx: r, ry: r, u }); }
  b.tube(R, n, 'y', (r) => (r.u > 0.93 ? ct : cb), false);
  if (rk) for (const u of [0.25, 0.45, 0.63, 0.78, 0.9, 0.99]) { const y = 0.2 + u * (up - 0.2), s = 0.02 * (1.25 - u) * rk; b.tri([0, y - 0.004, -r0 * (1 - u * 0.86)], [-s, y, -s * 1.8], [s, y, -s * 1.8], metal); }
  if (rk) { b.tube([{ x: -0.03 * rk, y: 0, z: -0.075 * rk, rx: 0.001, ry: 0.001 }, { x: 0, y: -0.02 * rk, z: -0.075 * rk, rx: 0.03 * rk, ry: 0.03 * rk }, { x: 0, y: 0.03 * rk, z: -0.075 * rk, rx: 0.03 * rk, ry: 0.03 * rk }], 10, 'y', () => dk); b.tube([{ x: 0, y: 0.03 * rk, z: -0.075 * rk, rx: 0.024 * rk, ry: 0.024 * rk }, { x: 0, y: 0.055 * rk, z: -0.075 * rk, rx: 0.026 * rk, ry: 0.026 * rk }], 10, 'y', () => metal); b.tri([0, 0.015, -0.01], [0, -0.015, -0.01], [0, 0, -0.06 * rk], dk); }
  const g = b.done(), mesh = meshOf(g, 'rod-' + id), base = g.attributes.position.array.slice(), pos = g.attributes.position, group = new THREE.Group(), tip = new THREE.Object3D(); group.add(mesh, tip);
  let handle = null;
  if (rk) { const h = builder().tube([{ x: -0.045 * rk, y: 0, z: 0, rx: 0.005, ry: 0.005 }, { x: -0.045 * rk, y: 0.05 * rk, z: 0, rx: 0.005, ry: 0.005 }, { x: -0.06 * rk, y: 0.055 * rk, z: 0, rx: 0.011, ry: 0.011 }, { x: -0.075 * rk, y: 0.055 * rk, z: 0, rx: 0.011, ry: 0.011 }], 5, 'y', () => metal).done(); handle = meshOf(h, 'reel-handle'); handle.position.set(0, 0, -0.075 * rk); group.add(handle); }
  let lk = -1, ls = 0;
  function bend(k, side = 0) {
    if (Math.abs(k - lk) < 0.002 && Math.abs(side - ls) < 0.004) return;
    lk = k; ls = side;
    const a = pos.array, y0 = 0.3, S = up - y0;
    for (let i = 0; i < a.length; i += 3) { const u = Math.max(0, (base[i + 1] - y0) / S), d = k * S * 0.62 * Math.pow(u, 2.3); a[i] = base[i] + d * side * 0.8; a[i + 1] = base[i + 1] - k * k * S * 0.3 * Math.pow(u, 3); a[i + 2] = base[i + 2] - d; }
    pos.needsUpdate = true;
    tip.position.set(k * S * 0.62 * side * 0.8, up - k * k * S * 0.3, -k * S * 0.62);
  }
  bend(0);
  return { group, tip, handle: H, len: L, bend, reel(ang) { if (handle) handle.rotation.x = ang; }, dispose() { group.removeFromParent(); freeMesh(mesh); if (handle) freeMesh(handle); } };
}

// ---------- קצה החוט ----------
export function rig(kind = 'float') {
  const b = builder(), red = C('#e2372b'), white = C('#f6f3ea'), gold = C('#e0b341'), steel = C('#cfd6da'), dk = C('#30363b');
  const ball = (r, y, k1, k2 = k1, ry = r, z = 0) => { const R = []; for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI; R.push({ x: 0, y: y - Math.cos(a) * ry, z, rx: Math.max(0.0005, Math.sin(a) * r), ry: Math.max(0.0005, Math.sin(a) * r), top: a > Math.PI / 2 }); } b.tube(R, 9, 'y', (q) => (q.top ? k2 : k1), false); };
  if (kind === 'float') { ball(0.055, 0.01, white, red, 0.07); b.tube([{ x: 0, y: 0.07, z: 0, rx: 0.009, ry: 0.009 }, { x: 0, y: 0.24, z: 0, rx: 0.007, ry: 0.007 }], 6, 'y', (r) => (r.y > 0.2 ? gold : red)); }
  else if (kind === 'sinker') ball(0.03, 0, dk, dk, 0.045);
  else if (kind === 'plug') { ball(0.018, 0, white, C('#2f6fa8'), 0.055); }
  else { const c = kind === 'spoon' ? gold : steel; ball(0.016, 0, c, c, kind === 'jig' ? 0.07 : 0.035); }
  const m = meshOf(b.done(), 'rig-' + kind), group = new THREE.Group(); group.add(m);
  return { group, dispose() { group.removeFromParent(); freeMesh(m); } };
}

export function line(n = 20) {
  const g = new THREE.BufferGeometry(), a = new Float32Array((n + 1) * 3); g.setAttribute('position', new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.LineBasicMaterial({ color: 0xf4f7f8, transparent: true, opacity: 0.8 }), mesh = new THREE.Line(g, m); mesh.frustumCulled = false; mesh.name = 'fishing-line';
  return {
    mesh,
    set(ax, ay, az, bx, by, bz, sag = 0) { for (let i = 0; i <= n; i++) { const u = i / n; a[i * 3] = ax + (bx - ax) * u; a[i * 3 + 1] = ay + (by - ay) * u - sag * 4 * u * (1 - u); a[i * 3 + 2] = az + (bz - az) * u; } g.attributes.position.needsUpdate = true; },
    dispose() { mesh.removeFromParent(); g.dispose(); m.dispose(); },
  };
}

// ---------- התזה ואדוות: טיפות (נקודות) וטבעות על המים, שתי קריאות ציור ----------
export function createFx() {
  const N = 90, RN = 10, group = new THREE.Group(); group.name = 'fishing-fx';
  const dg = new THREE.BufferGeometry(), dp = new Float32Array(N * 3).fill(-999); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3).setUsage(THREE.DynamicDrawUsage));
  const dm = new THREE.PointsMaterial({ color: 0xeaf6fb, size: 0.055, transparent: true, opacity: 0.9, depthWrite: false }), drops = new THREE.Points(dg, dm); drops.frustumCulled = false;
  const rg = new THREE.RingGeometry(0.86, 1, 28); rg.rotateX(-Math.PI / 2);
  const rm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false }), rings = new THREE.InstancedMesh(rg, rm, RN); rings.frustumCulled = false;
  const D = Array.from({ length: N }, () => ({ t: 0, vx: 0, vy: 0, vz: 0, y0: 0 })), Q = Array.from({ length: RN }, () => ({ t: 9, life: 1, x: 0, y: 0, z: 0, s: 1 })), M = new THREE.Matrix4(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
  let di = 0, ri = 0; for (let i = 0; i < RN; i++) rings.setMatrixAt(i, HIDE);
  group.add(drops, rings);
  const ripple = (x, y, z, size = 1) => { const q = Q[ri++ % RN]; q.t = 0; q.life = 1.1 + size * 0.5; q.x = x; q.y = y + 0.03; q.z = z; q.s = size; };
  return {
    group, ripple,
    splash(x, y, z, size = 1) {
      const n = Math.min(40, Math.round(10 + 16 * size));
      for (let i = 0; i < n; i++) { const k = di++ % N, a = i * 2.399, s = (0.3 + ((i * 7) % 10) / 14) * size, q = D[k]; dp[k * 3] = x; dp[k * 3 + 1] = y; dp[k * 3 + 2] = z; q.t = 1.4; q.vx = Math.cos(a) * s; q.vz = Math.sin(a) * s; q.vy = (1.4 + ((i * 13) % 10) / 6) * Math.sqrt(size); q.y0 = y - 0.05; }
      ripple(x, y, z, size); ripple(x, y, z, size * 0.55);
    },
    update(dt) {
      for (let k = 0; k < N; k++) { const q = D[k]; if (q.t <= 0) continue; q.t -= dt; q.vy -= 9.8 * dt; const i = k * 3; dp[i] += q.vx * dt; dp[i + 1] += q.vy * dt; dp[i + 2] += q.vz * dt; if (dp[i + 1] < q.y0) { q.t = 0; dp[i + 1] = -999; } }
      dg.attributes.position.needsUpdate = true;
      for (let i = 0; i < RN; i++) { const q = Q[i]; if (q.t < q.life) { q.t += dt; const s = (0.12 + 1.5 * (q.t / q.life)) * q.s; M.makeScale(s, 1, s).setPosition(q.x, q.y, q.z); rings.setMatrixAt(i, q.t < q.life ? M : HIDE); } }
      rings.instanceMatrix.needsUpdate = true;
    },
    dispose() { group.removeFromParent(); dg.dispose(); dm.dispose(); rg.dispose(); rm.dispose(); rings.dispose(); },
  };
}
