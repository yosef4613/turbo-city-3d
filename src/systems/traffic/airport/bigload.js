// r9-planes: העמסת המטען הכבד דרך האף. משאית עם מכולה באה מאחורי ההאנגר, עולה בכבש אל תוך המטוס, מורידה את המכולה, יוצאת ברוורס
// ונוסעת לדרכה; אחריה באה הבאה. ops.js קורא update(dt, plane, on) בכל צעד (on — האף פתוח ועומדים בעמדה), clear() — אף משאית לא על הכבש או בפנים.
// הציור: שני InstancedMesh (משאית, מכולה), רק כשיש העמסה והמצלמה קרובה. בלי מצב אקראי.
import * as THREE from 'three';
import { filletPath, sampleAt } from './layout.js';

const V_ROAD = 7, V_RAMP = 2.4, SEE = 420, LEN = 8.8, RAMP0 = -1.96, RAMP1 = 7.1, DECK = 2.3; // הכבש: מהאף (z מקומי ביחס לקצה החרטום), וגובה הרצפה מעל הקרקע

export function createNoseLoad({ ctx, root, layout }) {
  const gY = layout.ground + 0.07, lane = layout.apron.z0 - 14, x0 = layout.terminal.x0 - 285; // נקודת המוצא: מאחורי ההאנגר
  const group = new THREE.Group(); group.name = 'airport-nose-load'; group.visible = false; root.add(group);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
  const mk = (g) => { const m = new THREE.InstancedMesh(g, mat, 1); m.count = 1; m.visible = false; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.userData.tcShadowSet = true; m.matrixAutoUpdate = false; group.add(m); return m; };
  const truck = mk(truckGeo()), box = mk(boxGeo());
  // st: idle → in → drop (המכולה נשארת בפנים) → out (ברוורס אל הדרך) → home
  const T = { st: 'idle', t: 0, s: 0, v: 0, path: null, x: x0, z: lane, h: Math.PI / 2, y: 0, pitch: 0, load: true, n: 0, stand: null };
  const q = {};
  const height = (z) => { const u = (z - T.nose - RAMP0) / (RAMP1 - RAMP0); return DECK * Math.max(0, Math.min(1, u)); };
  function place(rev) {
    sampleAt(T.path, T.s, q); T.x = q.x; T.z = q.z; T.h = rev ? q.h + Math.PI : q.h;
    const fz = -Math.cos(T.h) * 2.9, a = T.z + fz > lane + 8 ? height(T.z + fz) : 0, b = T.z - fz > lane + 8 ? height(T.z - fz) : 0;
    T.y = (a + b) / 2; T.pitch = Math.atan2(a - b, 5.8);
  }
  function drive(dt, rev) {
    const end = T.path[T.path.length - 1].s, near = Math.abs(T.x - T.stand) < 16; let v = near ? V_RAMP * (rev ? 0.85 : 1) : V_ROAD;
    const a = sampleAt(T.path, T.s, {}).h, b = sampleAt(T.path, T.s + 9, {}).h; if (Math.abs(Math.sin(b - a)) > 0.1) v = Math.min(v, 3.4);
    v = Math.min(v, Math.sqrt(Math.max(0.02, 1.8 * (end - T.s))));
    if (blocked(rev)) v = 0;   // השחקן עומד בדרך — מחכים לו
    T.v += Math.max(-3 * dt, Math.min(1.4 * dt, v - T.v)); T.s = Math.min(end, T.s + T.v * dt); place(rev);
    return end - T.s < 0.06;
  }
  const me = {};
  function blocked(rev) {
    try { const P = ctx.api('player'); if (!P || !P.positionInto || !P.positionInto(me)) return false; const s = rev ? -1 : 1, fx = Math.sin(T.h) * s, fz = -Math.cos(T.h) * s, dx = me.x - T.x, dz = me.z - T.z, a = dx * fx + dz * fz; return a > 0 && a < LEN / 2 + 5 && Math.abs(dx * fz - dz * fx) < 2.4 && Math.abs(me.y - gY - T.y) < 4; } catch { return false; }
  }
  function update(dt, p, on) {
    T.t += dt;
    if (p.stand) { T.stand = p.stand.x; T.nose = p.stand.zNose; }
    const X = T.stand;
    switch (T.st) {
      case 'idle': if (on && T.t > 6 && p.t > 24) { T.st = 'in'; T.s = 0; T.v = 0; T.load = true; T.path = filletPath([[x0, lane], [X, lane], [X, T.nose + 24]], 11, 1); place(false); } break;
      case 'in': if (!on && T.z < T.nose + RAMP0 - 6 && T.x < X - 20) { T.st = 'idle'; T.t = 0; break; } if (drive(dt, false)) { T.st = 'drop'; T.t = 0; } break;
      case 'drop': if (T.t > 5) T.load = false; if (T.t > 8) { T.st = 'out'; T.s = 0; T.v = 0; T.path = filletPath([[X, T.z], [X, lane], [X + 26, lane]], 11, 1); } break;
      case 'out': if (drive(dt, true)) { T.st = 'home'; T.s = 0; T.v = 0; T.path = [{ x: T.x, z: lane, h: 1.5 * Math.PI, s: 0 }, { x: x0, z: lane, h: 1.5 * Math.PI, s: T.x - x0 }]; } break;
      case 'home': if (drive(dt, false)) { T.st = 'idle'; T.t = 0; T.n++; } break;
      default: break;
    }
  }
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
    update, frame, clear: () => T.st === 'idle' || T.st === 'home' || (T.stand != null && T.z < T.nose + RAMP0 - 7),
    state: () => ({ st: T.st, x: T.x, y: gY + T.y, z: T.z, n: T.n, load: T.load }),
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
