// חפצים שהנוסעים והעובדים מחזיקים: עיתון, ספר, טלפון, מגב, מזוודה שעומדת ליד הרגל; והמגשים שנוסעים במסועי הבידוק.
// הכול ברשתות עם צבע קודקוד (arrivals/bags.js), בלי תמונות.
import * as THREE from 'three';
import { join, rbox, rollerGeo, bagsMaterial } from './arrivals/bags.js';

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

let P = null;
/** kind → { geo, pos, rot } (מקומי לדמות: ‎-z קדימה). null — לא שלנו */
export function heldProp(kind) {
  if (!P) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 }); mat.fog = false;
    P = { mat, roll: null, paper: null, book: null, phone: null, mop: null };
  }
  const D = { // sit — הגובה כשיושבים
    paper: [paperGeo, [0, 0.8, -0.44], [-0.5, 0, 0]], book: [bookGeo, [0, 0.72, -0.4], [-0.85, 0, 0]], phonesit: [phoneGeo, [0, 0.72, -0.4], [-0.8, 0, 0]], phone: [phoneGeo, [0, 1.06, -0.4], [-0.75, 0, 0]],
    mop: [mopGeo, [0.12, 0, -0.52], [0.16, 0, 0]], bagstand: [rollerGeo, [0.42, 0, 0.06], [0, 0.35, 0]],
  }[kind];
  if (!D) return null;
  const key = D[0].name; if (!P[key]) P[key] = D[0]();
  const m = new THREE.Mesh(P[key], kind === 'bagstand' ? P.mat.clone() : P.mat); m.position.set(...D[1]); m.rotation.set(...D[2]); if (kind === 'phone' || kind === 'phonesit' || kind === 'book') m.rotation.y = 0;
  const g = new THREE.Group(); g.name = 'terminal-prop-' + kind; g.add(m); return g;
}

// ---------- המגשים ----------
function traysGeometry() {
  const L = [], T = (va) => { L.push([box(0.62, 0.02, 0.44), '#5a6874', 0, 0.012, 0, null, va]); for (const e of [-1, 1]) { L.push([box(0.02, 0.1, 0.44), '#7d8c99', e * 0.31, 0.055, 0, [0, 0, -e * 0.15], va]); L.push([box(0.62, 0.1, 0.02), '#7d8c99', 0, 0.055, e * 0.22, [e * 0.15, 0, 0], va]); } };
  const add = (va, g, c, x, y, z, r) => L.push([g, c, x, y, z, r || null, va]);
  T(0); add(0, rbox(0.34, 0.022, 0.24, 0.008, 1), '#aab1b6', -0.08, 0.04, 0); add(0, box(0.05, 0.003, 0.05), '#e8ecee', -0.08, 0.053, 0); add(0, rbox(0.078, 0.012, 0.155, 0.004, 1), '#17191c', 0.2, 0.034, 0.05); add(0, new THREE.TorusGeometry(0.032, 0.008, 5, 12), '#c9a24a', 0.2, 0.034, -0.1, [Math.PI / 2, 0, 0]);
  T(1); add(1, rbox(0.4, 0.12, 0.34, 0.05), '#31405a', -0.07, 0.085, 0); add(1, rbox(0.1, 0.09, 0.27, 0.04), '#2a1c14', 0.18, 0.07, 0.04); add(1, new THREE.TorusGeometry(0.06, 0.012, 5, 14), '#3a2a1e', -0.05, 0.155, 0.02, [Math.PI / 2, 0, 0]);
  T(2); add(2, rbox(0.38, 0.24, 0.32, 0.09), '#b5672a', 0, 0.14, 0); add(2, rbox(0.22, 0.08, 0.26, 0.03), '#8f4f1e', 0, 0.25, 0); add(2, box(0.2, 0.008, 0.012), '#1d1e20', 0, 0.293, 0);
  add(3, rbox(0.36, 0.23, 0.54, 0.06), '#27706f', 0, 0.12, 0); add(3, rbox(0.367, 0.015, 0.547, 0.006), '#1d1e20', 0, 0.12, 0); add(3, box(0.14, 0.02, 0.02), '#1d1e20', 0, 0.24, 0.24);
  T(4); add(4, cyl(0.17, 0.018, 18), '#14161a', -0.06, 0.035, 0); add(4, new THREE.CylinderGeometry(0.095, 0.11, 0.12, 16), '#14161a', -0.06, 0.1, 0); add(4, cyl(0.032, 0.17, 10), '#7fb8d8', 0.2, 0.055, 0, [Math.PI / 2, 0, 0]);
  return join(L);
}
const N = 8, Z0 = 19.95, LEN = 9.1;
/** createSecurity(group, lanes) — המגשים נוסעים במסוע (זזים ונעצרים), נכנסים למכונה ויוצאים מצדה השני; שער הגלאי נדלק ירוק כשעוברים בו */
export function createSecurity(group, lanes) {
  const geo = traysGeometry(), mat = bagsMaterial(), n = lanes.length * N, mesh = new THREE.InstancedMesh(geo, mat, n), iv = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  geo.setAttribute('iVar', iv); mesh.name = 'terminal-trays'; mesh.frustumCulled = false; for (let i = 0; i < n; i++) iv.array[i] = (i * 3 + Math.floor(i / N)) % 5;
  const lg = new THREE.BoxGeometry(1, 1, 1), lm = new THREE.MeshBasicMaterial({ color: 0xffffff }); lm.fog = false; const lights = new THREE.InstancedMesh(lg, lm, lanes.length * 3); lights.name = 'terminal-arch-lights'; lights.frustumCulled = false;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), K = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0), pass = lanes.map(() => 0);
  const st = lanes.map((l, i) => ({ s: i * 0.31, t: i * 1.3 }));
  lanes.forEach((ln, i) => { [[-0.45, 1.15, 0.03, 1.8, 0.1], [0.45, 1.15, 0.03, 1.8, 0.1], [0, 2.31, 0.9, 0.12, 0.76]].forEach(([dx, y, w, h, d], k) => { M.compose(V.set(ln.arch + dx, y, 24.55), Q, S.set(w, h, d)); lights.setMatrixAt(i * 3 + k, M); lights.setColorAt(i * 3 + k, K.set('#1f5f3a')); }); }); S.set(1, 1, 1);
  group.add(mesh, lights);
  let live = false;
  function put() {
    lanes.forEach((ln, i) => { for (let k = 0; k < N; k++) {
      const u = ((st[i].s + k / N) % 1), a = i * N + k, e = Math.min(1, u * 14, (1 - u) * 14); if (u * N < 0.06 && live) { iv.array[a] = (iv.array[a] * 2 + k + 1) % 5; iv.needsUpdate = true; }
      Q.setFromAxisAngle(Y, ((a * 37) % 10 - 5) * 0.02); M.compose(V.set(ln.belt, 0.768, Z0 + u * LEN), Q, S.setScalar(Math.max(0.001, e))); mesh.setMatrixAt(a, M); } }); mesh.instanceMatrix.needsUpdate = true;
  }
  put(); live = true;
  return {
    mesh, lights,
    /** עוברים בשער i */
    pass(i) { pass[i] = 1.6; },
    update(dt, near) {
      let ch = false; pass.forEach((p, i) => { const was = p > 0; if (!was) return; pass[i] = Math.max(0, p - dt); const on = pass[i] > 0; for (let k = 0; k < 3; k++) lights.setColorAt(i * 3 + k, on ? K.setRGB(0.25, 1.35, 0.5) : K.set('#1f5f3a')); ch = true; });
      if (ch) lights.instanceColor.needsUpdate = true;
      if (!near) return;
      for (const q of st) { q.t += dt; const c = q.t % 3.4; if (c < 2.3) q.s = (q.s + dt * 0.42 * Math.min(1, c * 3, (2.3 - c) * 3) / LEN) % 1; }
      put();
    },
    dispose() { group.remove(mesh, lights); geo.dispose(); mat.dispose(); mesh.dispose(); lg.dispose(); lm.dispose(); lights.dispose(); },
  };
}
