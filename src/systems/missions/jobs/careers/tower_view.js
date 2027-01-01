// מגדל הפיקוח — מה שרואים ואיך מסתכלים: שער הכניסה, תא הבקרה, והמצלמה שבתוכו.
// המצלמה: עוקבת אחרי מטוס, עוברת לנקודה (מסלול, עמדה, מטען…), או חופשית — גרירת עכבר, מקשים, וגלגלת (המשקפת).
import * as THREE from 'three';
import { groundY, clamp, textSign, sceneGroup } from '../fx.js';
import { paintedGeo, paintMat } from './crowd.js';

export const CAB = { x: 2250, z: 3415, y: 43.7, r: 4.1, out: 8.6 }; // תא הבקרה (city/landmarks.js 'tower': הזכוכית בגובה 40.7–44.9)
export const DOOR = { x: 2250, z: 3398.6 };                    // שער העובדים בגדר, מצפון למגדל

export function gateMesh(E, title) {
  const g = sceneGroup(E, 'tower-gate'), y = groundY(E, DOOR.x, DOOR.z);
  const geo = paintedGeo([[0.22, 2.7, 0.35, -1.1, 1.35, 0, '#2c5f86'], [0.22, 2.7, 0.35, 1.1, 1.35, 0, '#2c5f86'], [2.42, 0.22, 0.4, 0, 2.75, 0, '#2c5f86'], [1.98, 2.6, 0.05, 0, 1.3, 0.4, '#15202a'], [1.98, 0.04, 0.9, 0, 0.03, 0, '#c9a227'], [0.5, 0.7, 0.25, 1.75, 1.15, 0, '#d9dde0'], [0.36, 0.2, 0.05, 1.75, 1.3, -0.14, '#39c07a']]);
  const m = new THREE.Mesh(geo, paintMat()); m.userData.own = [geo]; g.add(m);
  const s = textSign(['מגדל הפיקוח', title ? 'אחראי המגדל: יוסף' : 'כניסת בקרים'], { w: 2.8, h: 0.9, bg: '#12324a', fg: title ? '#ffd76a' : '#ffffff' });
  s.position.set(0, 3.35, -0.2); s.rotation.y = Math.PI; g.add(s);
  g.position.set(DOOR.x, y, DOOR.z);
  return g;
}
export function cabMesh(E) {
  const g = sceneGroup(E, 'tower-cab'), parts = [], N = 12, R = 6.2;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, b = ((i + 0.5) / N) * Math.PI * 2, // העמודים בין הכיוונים הראשיים — לא מול קו הגישה
      sx = Math.sin(a), cz = Math.cos(a);
    parts.push([0.13, 3.6, 0.13, Math.sin(b) * R, 0.2, Math.cos(b) * R, '#e4e6e4', b]);
    parts.push([3.3, 0.5, 0.16, sx * (R - 0.05), -2.35, cz * (R - 0.05), '#d5d8d6', a], [3.3, 0.35, 0.3, sx * R, 1.75, cz * R, '#3a4046', a]);
    parts.push([2.9, 0.09, 1.0, sx * (R - 0.85), -1.62, cz * (R - 0.85), '#7d5a3c', a], [2.7, 0.75, 0.7, sx * (R - 0.75), -2.05, cz * (R - 0.75), '#3f464d', a]);
    // מסכים ומנורות על הדלפק
    parts.push([0.78, 0.44, 0.05, sx * (R - 0.62) + Math.cos(a) * 0.62, -1.33, cz * (R - 0.62) - Math.sin(a) * 0.62, '#1d2a30', a, -0.35], [0.68, 0.35, 0.05, sx * (R - 0.645) + Math.cos(a) * 0.62, -1.325, cz * (R - 0.645) - Math.sin(a) * 0.62, i % 3 ? '#2f8f7d' : '#3d7fb8', a, -0.35]);
    parts.push([0.5, 0.05, 0.22, sx * (R - 1.1) - Math.cos(a) * 0.45, -1.55, cz * (R - 1.1) + Math.sin(a) * 0.45, '#c8ccce', a], [0.1, 0.16, 0.1, sx * (R - 1.0) + Math.cos(a) * 1.2, -1.5, cz * (R - 1.0) - Math.sin(a) * 1.2, i % 2 ? '#e8b13a' : '#d2493a', a]);
  }
  const geo = paintedGeo(parts), m = new THREE.Mesh(geo, paintMat());
  m.userData.own = [geo]; m.castShadow = false; g.add(m);
  g.position.set(CAB.x, CAB.y, CAB.z);
  return g;
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), FOV = [3.4, 58], BIG = 24, INSIDE = 37;
/** המבט מהתא. to — נקודה { x, y, z, w } ; follow(fn) — עוקבים (fn מחזיר { x, y, z, w, sky } או null) ; drag / zoom / keys — השחקן */
export function createLook(E, cab) {
  const V = { yaw: -Math.PI / 2, pitch: -0.1, fov: 46, wy: -Math.PI / 2, wp: -0.1, wf: 46, r: CAB.r, mode: 'free', fn: null, k: 1, free: 0, sky: false };
  function aim(p) {
    const dx = p.x - CAB.x, dz = p.z - CAB.z, d = Math.max(8, Math.hypot(dx, dz));
    V.wy = Math.atan2(dx, -dz); V.wp = clamp(Math.atan2(p.y - CAB.y, d), -1.25, 0.6);
    V.wf = clamp((Math.atan((p.w || 62) / Math.hypot(d, p.y - CAB.y)) * 360) / Math.PI / V.k, FOV[0], p.max || 48);
    V.sky = !!p.sky;
  }
  return {
    V,
    to(p) { V.mode = 'point'; V.fn = null; V.k = 1; V.pt = p; aim({ ...p, w: (p.w || 60) * 0.62, max: 56 }); V.free = 0; },
    follow(fn) { if (V.fn !== fn) V.k = 1; V.mode = 'item'; V.fn = fn; V.free = 0; },
    drag(dx, dy) { const s = (V.fov / 720) * (Math.PI / 180) * 1.25; V.wy -= dx * s; V.wp = clamp(V.wp + dy * s, -1.25, 0.6); V.mode = 'free'; V.fn = null; V.free = 0; V.sky = false; },
    zoom(n) { const f = Math.pow(0.84, n); V.k = clamp(V.k * f ** -1, 0.25, 12); if (V.mode !== 'item') V.wf = clamp(V.wf * f, ...FOV); V.free = 0; },
    keys(x, y, dt) { if (!x && !y) return; const s = (V.fov * 0.9 * Math.PI) / 180 * dt; V.wy += x * s; V.wp = clamp(V.wp + y * s, -1.25, 0.6); V.mode = 'free'; V.fn = null; V.free = 0; V.sky = false; },
    mag: () => 46 / V.fov, zoomed: () => V.fov < BIG,
    step(dt, first) {
      V.free += dt;
      if (V.mode === 'item' && V.fn) { const p = V.fn(); if (p) aim(p); }
      const k = first ? 1 : 1 - Math.exp(-(V.mode === 'free' ? 12 : 3.4) * dt);
      V.yaw += wrap(V.wy - V.yaw) * k; V.pitch += (V.wp - V.pitch) * k; V.fov += (V.wf - V.fov) * k;
      // במשקפת, וכל פעם שעוקבים אחרי מטוס באוויר — בלי עמודי החלון, ומחוץ לזכוכית: שום דבר לא חוצה את התמונה
      const inCab = V.fov > INSIDE && !V.sky && V.pitch > -0.34;
      if (cab) cab.visible = inCab;
      const wantR = inCab ? CAB.r : CAB.out; V.r = first ? wantR : V.r + (wantR - V.r) * Math.min(1, dt * 6);
      const P = E.api('player'), cp = Math.cos(V.pitch), sx = Math.sin(V.yaw), sz = -Math.cos(V.yaw), x = CAB.x + sx * V.r, z = CAB.z + sz * V.r;
      const lx = x + sx * cp * 100, ly = CAB.y + Math.sin(V.pitch) * 100, lz = z + sz * cp * 100;
      if (first || !P.cameraMove(x, CAB.y, z, lx, ly, lz, V.fov)) P.cameraCut({ x, y: CAB.y, z, lx, ly, lz, fov: V.fov, duration: 9999, then: 'hold', hard: true });
    },
  };
}

// ---------- הכלים של המגדל: רכב "עקוב אחריי", רכב הפינוי, המכלית, והארגז על המסלול ----------
// כל אחד — גאומטריה אחת וקריאת ציור אחת, ורק כשהוא בפעולה
const P = { // האף ל-‎-Z
  follow: [[1.9, 0.75, 4.4, 0, 0.75, 0, '#ffd21f'], [1.7, 0.7, 2.2, 0, 1.45, 0.3, '#22303a'], [1.74, 0.1, 2.24, 0, 1.85, 0.3, '#ffd21f'], [1.5, 0.55, 0.16, 0, 2.2, 1.0, '#14181b'], [1.3, 0.36, 0.05, 0, 2.2, 1.1, '#ffe98a'], [0.5, 0.3, 4.42, -0.72, 1.0, 0, '#15181a'], [0.5, 0.3, 4.42, 0.72, 1.0, 0, '#15181a'], [2.0, 0.6, 0.7, 0, 0.35, -1.4, '#17191b'], [2.0, 0.6, 0.7, 0, 0.35, 1.4, '#17191b'], [1.2, 0.14, 0.24, 0, 1.97, -0.4, '#ff9d2e']],
  sweep: [[2.2, 1.0, 5.6, 0, 0.95, 0, '#f08a24'], [2.1, 1.1, 1.7, 0, 1.9, -1.8, '#f4f5f4'], [2.14, 0.5, 1.2, 0, 2.05, -2.05, '#22303a'], [2.0, 0.7, 3.2, 0, 1.75, 0.9, '#e9ecee'], [2.3, 0.6, 0.9, 0, 0.42, -1.8, '#17191b'], [2.3, 0.6, 0.9, 0, 0.42, 1.8, '#17191b'], [2.9, 0.35, 0.5, 0, 0.3, -3.1, '#ffd21f'], [1.0, 0.18, 0.3, 0, 2.55, -1.8, '#ff6a2e']],
  tanker: [[2.4, 0.5, 9.4, 0, 0.85, 0, '#39434b'], [2.3, 1.9, 2.0, 0, 1.9, -3.6, '#f4f5f4'], [2.34, 0.7, 1.2, 0, 2.3, -4.05, '#22303a'], [2.3, 1.9, 6.4, 0, 2.05, 1.2, '#dfe5e8'], [2.34, 0.4, 6.44, 0, 2.0, 1.2, '#1d8f6d'], [2.5, 0.8, 1.0, 0, 0.45, -3.4, '#17191b'], [2.5, 0.8, 1.0, 0, 0.45, 2.0, '#17191b'], [2.5, 0.8, 1.0, 0, 0.45, 3.3, '#17191b']],
  crate: [[1.9, 1.3, 1.6, 0, 0.65, 0, '#a5713c'], [1.96, 0.16, 1.66, 0, 0.3, 0, '#6e4822'], [1.96, 0.16, 1.66, 0, 1.0, 0, '#6e4822'], [0.9, 0.6, 0.6, 1.7, 0.3, 0.5, '#2f6fb5'], [0.8, 0.5, 0.5, -1.5, 0.25, -0.6, '#c8472d']],
};
export function createCars(E, L) {
  const g = sceneGroup(E, 'tower-cars'), list = [], y0 = L.ground + 0.08;
  function add(kind, x, z, h = 0) {
    const geo = paintedGeo(P[kind]), m = new THREE.Mesh(geo, paintMat()); m.userData.own = [geo]; m.castShadow = false;
    const c = { kind, m, x, z, h, v: 0, path: null, i: 0, then: null, tick: null, dead: false }; g.add(m); list.push(c); place(c); return c;
  }
  function place(c) { c.m.position.set(c.x, y0, c.z); c.m.rotation.y = -c.h; }
  function drive(c, pts, v, then) { c.path = pts; c.i = 0; c.vMax = v; c.then = then || null; }
  function remove(c) { c.dead = true; g.remove(c.m); for (const o of c.m.userData.own) o.dispose(); const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); }
  function step(dt) {
    for (const c of list.slice()) {
      if (c.tick) { c.tick(c, dt); if (c.dead) continue; }
      if (c.path) {
        const q = c.path[c.i], dx = q[0] - c.x, dz = q[1] - c.z, d = Math.hypot(dx, dz), last = c.i === c.path.length - 1;
        const want = last ? Math.min(c.vMax, Math.sqrt(4 * d) + 0.4) : c.vMax; c.v += clamp(want - c.v, -4 * dt, 2.6 * dt);
        if (d > 0.05) c.h += wrap(Math.atan2(dx, -dz) - c.h) * Math.min(1, dt * 4);
        const m = Math.min(d, c.v * dt); if (d > 1e-6) { c.x += (dx / d) * m; c.z += (dz / d) * m; }
        if (d - m < (last ? 0.15 : 2)) { c.i++; if (c.i >= c.path.length) { c.path = null; c.v = 0; const f = c.then; c.then = null; if (f) f(c); if (c.dead) continue; } }
      }
      place(c);
    }
  }
  return { add, drive, remove, step, list, dispose() { for (const c of list.slice()) remove(c); g.userData.dispose(); } };
}
/** רכב "עקוב אחריי" לפני המטוס: על הנתיב שלו, עד הפנייה לעמדה */
export function leadPlane(C, c, p) {
  const at = (s) => { const A = p.path; if (!A) return null; for (let i = 1; i < A.length; i++) if (A[i].s >= s) return A[i]; return A[A.length - 1]; };
  c.tick = (me, dt) => {
    if (p.phase === 'gatewait' || !p.path) return;
    if (p.phase !== 'taxi_in' || p.path[p.path.length - 1].s - p.s < 96) { me.tick = null; C.drive(me, [[me.x - 60, me.z], [me.x - 90, me.z - 14]], 9, () => C.remove(me)); return; }
    const q = at(p.s + 34); if (!q) return;
    const k = Math.min(1, dt * 3); me.x += (q.x - me.x) * k; me.z += (q.z - me.z) * k; me.h += wrap(q.h - me.h) * Math.min(1, dt * 4);
  };
}
