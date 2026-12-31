// r9-planes: העמסת המטען הכבד דרך האף. משאית עם מכולה באה מאחורי ההאנגר, עולה בכבש אל תוך המטוס, מורידה את המכולה, יוצאת ברוורס
// ונוסעת לדרכה; אחריה באה הבאה. ops.js קורא update(dt, plane, on) בכל צעד (on — האף פתוח ועומדים בעמדה), clear() — אף משאית לא על הכבש או בפנים.
// הציור: שני InstancedMesh (משאית, מכולה), רק כשיש העמסה והמצלמה קרובה. בלי מצב אקראי.
import * as THREE from 'three';
import { createNoseSim } from './bigload_sim.js';

const SEE = 420;

export function createNoseLoad({ ctx, root, layout }) {
  const gY = layout.ground + 0.07;
  const group = new THREE.Group(); group.name = 'airport-nose-load'; group.visible = false; root.add(group);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
  const mk = (g) => { const m = new THREE.InstancedMesh(g, mat, 1); m.count = 1; m.visible = false; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.userData.tcShadowSet = true; m.matrixAutoUpdate = false; group.add(m); return m; };
  const truck = mk(truckGeo()), box = mk(boxGeo());
  const me = {}, sim = createNoseSim(layout, () => { const P = ctx.api('player'); return P && P.positionInto && P.positionInto(me) ? me : null; }), T = sim.T;
  const m4 = new THREE.Matrix4(), e = new THREE.Euler(0, 0, 0, 'YXZ'), qt = new THREE.Quaternion(), ps = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  function frame() {
    let on = T.st !== 'idle';
    if (on) { try { const c = ctx.api('render').camera(); on = Math.hypot(c.position.x - T.x, c.position.z - T.z) < SEE; } catch { /* בלי מצלמה */ } }
    group.visible = on; truck.visible = on; box.visible = on && T.load;
    if (!on) return;
    e.set(T.pitch, -T.h, 0, 'YXZ'); m4.compose(ps.set(T.x, gY + T.y, T.z), qt.setFromEuler(e), one);
    truck.setMatrixAt(0, m4); truck.instanceMatrix.needsUpdate = true; if (T.load) { box.setMatrixAt(0, m4); box.instanceMatrix.needsUpdate = true; }
  }
  return {
    update: sim.update, clear: sim.clear, state: sim.state, frame,
    dispose() { root.remove(group); truck.geometry.dispose(); box.geometry.dispose(); truck.dispose(); box.dispose(); mat.dispose(); },
  };
}

// ---- הדגמים (החזית ל-‎-Z, y=0 בקרקע): תיבות עם שיפוע לחזית וגלגלים, צבע לקודקוד ----
function mesh() {
  const P = [], N = [], C = [], I = [], c = new THREE.Color();
  const put = (g, hex, k = 1) => { const o = P.length / 3; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); c.set(hex); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const s = k * (0.82 + 0.18 * Math.min(1, a.getY(i) / 1.6)); C.push(c.r * s, c.g * s, c.b * s); } for (const i of g.index.array) I.push(i + o); g.dispose(); };
  return {
    // slant — כמה הפאה הקדמית העליונה נסוגה
    box(w, h, l, x, y, z, hex, slant = 0) { const g = new THREE.BoxGeometry(w, h, l), a = g.attributes.position; if (slant) { for (let i = 0; i < a.count; i++) if (a.getY(i) > 0 && a.getZ(i) < 0) a.setZ(i, a.getZ(i) + slant); g.computeVertexNormals(); } g.translate(x, y, z); put(g, hex); },
    wheel(r, w, x, y, z) { const g = new THREE.CylinderGeometry(r, r, w, 14); g.rotateZ(Math.PI / 2); g.translate(x, y, z); put(g, '#17191b'); const h = new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 10); h.rotateZ(Math.PI / 2); h.translate(x, y, z); put(h, '#9aa1a7'); },
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; },
  };
}
function truckGeo() {
  const m = mesh();
  m.box(2.3, 1.15, 1.75, 0, 1.18, -3.35, '#f0b323', 0.06); m.box(2.24, 0.95, 1.6, 0, 2.2, -3.28, '#f0b323', 0.34);   // תא הנהג
  m.box(2.0, 0.66, 0.05, 0, 2.2, -3.945, '#0f1a22', 0); m.box(2.3, 0.56, 0.78, 0, 2.22, -3.2, '#0f1a22', 0.1);          // שמשות
  m.box(2.34, 0.3, 0.16, 0, 0.72, -4.24, '#2a2e32'); m.box(0.34, 0.16, 0.06, -0.8, 1.02, -4.22, '#f6f3e4'); m.box(0.34, 0.16, 0.06, 0.8, 1.02, -4.22, '#f6f3e4');
  m.box(0.5, 0.12, 0.2, 0, 2.76, -3.1, '#ff9a1f'); for (const s of [-1, 1]) { m.box(0.1, 0.42, 0.22, s * 1.3, 2.2, -3.95, '#1b1f23'); m.box(0.3, 0.05, 0.9, s * 0.98, 0.92, -1.6, '#3a4046'); }
  m.box(0.9, 0.22, 6.6, 0, 0.92, 0.95, '#2f3539'); m.box(2.36, 0.16, 6.5, 0, 1.13, 1.1, '#6a7177'); for (const s of [-1, 1]) m.box(0.05, 0.1, 6.5, s * 1.19, 1.13, 1.1, '#e0a81c'); // שלדה ומשטח
  m.box(2.3, 0.7, 0.08, 0, 1.55, -2.18, '#525a60'); m.box(0.3, 0.14, 0.05, -0.95, 0.95, 4.33, '#c22a20'); m.box(0.3, 0.14, 0.05, 0.95, 0.95, 4.33, '#c22a20');
  for (const s of [-1, 1]) for (const z of [-2.95, 2.05, 3.2]) m.wheel(0.5, 0.36, s * 0.98, 0.5, z);
  return m.geo();
}
function boxGeo() {
  const m = mesh(), z = 1.1, y = 1.22, h = 2.0;
  m.box(2.24, h, 5.9, 0, y + h / 2, z, '#2c6f9e'); // קורות וצלעות של מכולה
  for (let i = 0; i < 15; i++) for (const s of [-1, 1]) m.box(0.05, h - 0.3, 0.17, s * 1.135, y + h / 2, z - 2.66 + i * 0.38, '#357fb3');
  for (const s of [-1, 1]) { m.box(0.1, 0.13, 6.0, s * 1.12, y + 0.07, z, '#235a80'); m.box(0.1, 0.13, 6.0, s * 1.12, y + h - 0.05, z, '#235a80'); for (const t of [-1, 1]) m.box(0.15, h + 0.04, 0.15, s * 1.1, y + h / 2, z + t * 2.93, '#235a80'); for (const x of [0.25, 0.7]) m.box(0.045, h - 0.25, 0.05, s * x, y + h / 2, z + 2.98, '#c3c8cc'); }
  return m.geo();
}
