// חפצים שהנוסעים והעובדים מחזיקים: עיתון, ספר, טלפון, מגב, מזוודה שעומדת ליד הרגל; והמגשים שנוסעים במסועי הבידוק.
// הכול ברשתות עם צבע קודקוד (arrivals/bags.js), בלי תמונות.
import * as THREE from 'three';
import { join, rbox, rollerGeo, cartGeo, bagsMaterial } from './arrivals/bags.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r, l, s = 8) => new THREE.CylinderGeometry(r, r, l, s);
function paperGeo() {
  const L = [];
  for (const e of [-1, 1]) {
    const R = [0, e * 0.28, 0], at = (x, y, w, h, c, z = 0.004) => { const a = e * 0.28, X = e * 0.145 + x; L.push([box(w, h, 0.002), c, X * Math.cos(a) + z * Math.sin(a), y, -X * Math.sin(a) * 1 + z * Math.cos(a), R]); };
    at(0, 0, 0.285, 0.4, '#ece6d6', 0); for (const s of [-1, 1]) { at(0, 0.165, 0.24, 0.03, '#23262b', 0.004 * s); at(-0.06, 0.07, 0.11, 0.11, e > 0 ? '#5f7f96' : '#8a7a5c', 0.004 * s); for (let i = 0; i < 6; i++) at(0.07, 0.11 - i * 0.024, 0.1, 0.008, '#8d8a82', 0.004 * s); for (let i = 0; i < 7; i++) at(0, -0.03 - i * 0.022, 0.24, 0.008, '#8d8a82', 0.004 * s); }
  }
  return join(L);
}
const bookGeo = () => join([[box(0.16, 0.23, 0.012), '#7a2f33', -0.08, 0, 0.012, [0, 0.25, 0]], [box(0.16, 0.23, 0.012), '#7a2f33', 0.08, 0, 0.012, [0, -0.25, 0]], [box(0.145, 0.21, 0.02), '#f0e8d4', -0.075, 0, 0.026, [0, 0.25, 0]], [box(0.145, 0.21, 0.02), '#f0e8d4', 0.075, 0, 0.026, [0, -0.25, 0]]]);
const phoneGeo = () => join([[rbox(0.078, 0.155, 0.01, 0.004, 1), '#17191c'], [box(0.068, 0.138, 0.002), '#9fd0ee', 0, 0, 0.006]]);
const mopGeo = () => join([[cyl(0.014, 1.3), '#c9a24a', 0, 0.72, 0], [box(0.5, 0.05, 0.13), '#2f7fbf', 0, 0.05, 0], [box(0.52, 0.03, 0.17), '#e8e4d8', 0, 0.016, 0]]);

// kind → [הסוג ברשת, מקום, סיבוב, נצבע?] (מקומי לדמות: ‎-z קדימה)
const HELD = {
  suitcase: [0, [0.32, 0, 0.34], [0.32, 0, 0], 1], bagstand: [0, [0.42, 0, 0.06], [0, 0.35, 0], 1], trolley: [1, [0, 0, -0.95], [0, 0, 0], 1],
  paper: [2, [0, 0.8, -0.44], [-0.5, 0, 0], 0], book: [3, [0, 0.72, -0.4], [-0.85, 0, 0], 0], phonesit: [4, [0, 0.72, -0.4], [-0.8, 0, 0], 0], phone: [4, [0, 1.06, -0.4], [-0.75, 0, 0], 0], mop: [5, [0.12, 0, -0.52], [0.16, 0, 0], 0],
};
/** כל החפצים שביד — קריאת ציור אחת: createHeld(group) → make(kind, color) מחזיר עוגן ריק, ו-begin/add/end ממלאים את המופעים בכל פריים */
export function createHeld(group, max = 80) {
  const geo = join([rollerGeo, cartGeo, paperGeo, bookGeo, phoneGeo, mopGeo].map((f, k) => [f(), null, 0, 0, 0, null, k])), mat = bagsMaterial(), iv = new THREE.InstancedBufferAttribute(new Float32Array(max), 1), mesh = new THREE.InstancedMesh(geo, mat, max);
  geo.setAttribute('iVar', iv); mesh.name = 'terminal-held'; mesh.frustumCulled = false; mesh.count = 0; mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); group.add(mesh);
  const M = new THREE.Matrix4(); let n = 0;
  return {
    mesh,
    make(kind, color) { const D = HELD[kind]; if (!D) return null; const g = new THREE.Group(); g.name = 'terminal-prop-' + kind; g.position.set(...D[1]); g.rotation.set(...D[2]); g.updateMatrix(); g.userData.inst = true; g.userData.k = D[0]; g.userData.tint = !!D[3]; g.userData.color = new THREE.Color(D[3] ? color || '#2f7fbf' : '#ffffff'); return g; },
    begin() { n = 0; },
    add(m, base) { if (n >= max) return; mesh.setMatrixAt(n, M.multiplyMatrices(base, m.matrix)); mesh.setColorAt(n, m.userData.color); if (iv.array[n] !== m.userData.k) { iv.array[n] = m.userData.k; iv.needsUpdate = true; } n++; },
    end() { mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; } },
    dispose() { group.remove(mesh); geo.dispose(); mat.dispose(); mesh.dispose(); },
  };
}
/** מזוודה אחת לבד (המזוודה של יוסף בטיול) */
export function soloBag(color) { const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.08, color }); mat.fog = false; return new THREE.Mesh(rollerGeo(), mat); }

// ---------- המגשים ----------
function traysGeometry() {
  const L = [], T = (va) => { L.push([box(0.62, 0.02, 0.44), '#5a6874', 0, 0.012, 0, null, va]); for (const e of [-1, 1]) { L.push([box(0.02, 0.1, 0.44), '#7d8c99', e * 0.31, 0.055, 0, [0, 0, -e * 0.15], va]); L.push([box(0.62, 0.1, 0.02), '#7d8c99', 0, 0.055, e * 0.22, [e * 0.15, 0, 0], va]); } };
  const add = (va, g, c, x, y, z, r) => L.push([g, c, x, y, z, r || null, va]);
  T(0); add(0, box(0.34, 0.022, 0.24), '#aab1b6', -0.08, 0.04, 0); add(0, box(0.05, 0.003, 0.05), '#e8ecee', -0.08, 0.053, 0); add(0, box(0.078, 0.012, 0.155), '#17191c', 0.2, 0.034, 0.05); add(0, new THREE.TorusGeometry(0.032, 0.008, 3, 7), '#c9a24a', 0.2, 0.034, -0.1, [Math.PI / 2, 0, 0]);
  T(1); add(1, rbox(0.4, 0.12, 0.34, 0.05, 2), '#31405a', -0.07, 0.085, 0); add(1, rbox(0.1, 0.09, 0.27, 0.04, 1), '#2a1c14', 0.18, 0.07, 0.04); add(1, new THREE.TorusGeometry(0.06, 0.012, 3, 8), '#3a2a1e', -0.05, 0.155, 0.02, [Math.PI / 2, 0, 0]);
  T(2); add(2, rbox(0.38, 0.24, 0.32, 0.09, 2), '#b5672a', 0, 0.14, 0); add(2, rbox(0.22, 0.08, 0.26, 0.03, 1), '#8f4f1e', 0, 0.25, 0); add(2, box(0.2, 0.008, 0.012), '#1d1e20', 0, 0.293, 0);
  add(3, rbox(0.36, 0.23, 0.54, 0.06, 2), '#27706f', 0, 0.12, 0); add(3, box(0.364, 0.015, 0.544), '#1d1e20', 0, 0.12, 0); add(3, box(0.14, 0.02, 0.02), '#1d1e20', 0, 0.24, 0.24);
  T(4); add(4, cyl(0.17, 0.018, 12), '#14161a', -0.06, 0.035, 0); add(4, new THREE.CylinderGeometry(0.095, 0.11, 0.12, 10), '#14161a', -0.06, 0.1, 0); add(4, cyl(0.032, 0.17, 10), '#7fb8d8', 0.2, 0.055, 0, [Math.PI / 2, 0, 0]);
  L.push([box(1, 1, 1), '#ffffff', 0, 0, 0, null, 5]);   // 5 — פס האור של הגלאי
  return join(L);
}
const N = 6, Z0 = 19.95, LEN = 9.1;
/** createSecurity(group, lanes) — המגשים נוסעים במסוע (זזים ונעצרים), נכנסים למכונה ויוצאים מצדה השני; שער הגלאי נדלק ירוק כשעוברים בו */
export function createSecurity(group, lanes) {
  const nt = lanes.length * N, n = nt + lanes.length * 3, geo = traysGeometry(), mat = bagsMaterial(), mesh = new THREE.InstancedMesh(geo, mat, n), iv = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  geo.setAttribute('iVar', iv); mesh.name = 'terminal-trays'; mesh.frustumCulled = false; for (let i = 0; i < n; i++) iv.array[i] = i < nt ? (i * 3 + Math.floor(i / N)) % 5 : 5;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), K = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0), pass = lanes.map(() => 0), OFF = new THREE.Color('#2f8a54');
  const st = lanes.map((l, i) => ({ s: i * 0.31, t: i * 1.3 }));
  for (let i = 0; i < nt; i++) mesh.setColorAt(i, K.set('#ffffff'));
  // האורות של הגלאי (שני הצדדים והמשקוף) — באותה רשת של המגשים
  lanes.forEach((ln, i) => { [[-0.45, 1.15, 0.03, 1.8, 0.1], [0.45, 1.15, 0.03, 1.8, 0.1], [0, 2.31, 0.9, 0.12, 0.76]].forEach(([dx, y, w, h, d], k) => { M.compose(V.set(ln.arch + dx, y, 24.55), Q, S.set(w, h, d)); mesh.setMatrixAt(nt + i * 3 + k, M); mesh.setColorAt(nt + i * 3 + k, OFF); }); }); S.set(1, 1, 1);
  group.add(mesh);
  let live = false;
  function put() {
    lanes.forEach((ln, i) => { for (let k = 0; k < N; k++) {
      const u = ((st[i].s + k / N) % 1), a = i * N + k, e = Math.min(1, u * 14, (1 - u) * 14); if (u * N < 0.06 && live) { iv.array[a] = (iv.array[a] * 2 + k + 1) % 5; iv.needsUpdate = true; }
      Q.setFromAxisAngle(Y, ((a * 37) % 10 - 5) * 0.02); M.compose(V.set(ln.belt, 0.768, Z0 + u * LEN), Q, S.setScalar(Math.max(0.001, e))); mesh.setMatrixAt(a, M); } }); mesh.instanceMatrix.needsUpdate = true;
  }
  put(); live = true;
  return {
    mesh,
    /** עוברים בשער i */
    pass(i) { pass[i] = 1.6; },
    update(dt, near) {
      let ch = false; pass.forEach((p, i) => { const was = p > 0; if (!was) return; pass[i] = Math.max(0, p - dt); const on = pass[i] > 0; for (let k = 0; k < 3; k++) mesh.setColorAt(nt + i * 3 + k, on ? K.setRGB(0.5, 3.4, 1.1) : OFF); ch = true; });
      if (ch) mesh.instanceColor.needsUpdate = true;
      if (!near) return;
      for (const q of st) { q.t += dt; const c = q.t % 3.4; if (c < 2.3) q.s = (q.s + dt * 0.42 * Math.min(1, c * 3, (2.3 - c) * 3) / LEN) % 1; }
      put();
    },
    dispose() { group.remove(mesh); geo.dispose(); mat.dispose(); mesh.dispose(); },
  };
}
