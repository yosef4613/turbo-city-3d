// החפצים של ערכת הפעולות (kit.js): דלת, פתח ברצפה, שער, תיבה, מגירות, ארגז, פח, שקים, קופסת חשמל, תקע, מתקן הרכבה,
// מפתח ברגים, מחסה, סימון על הרצפה — והכבל. הכול מצויר בקוד, בלי טקסטורות.
// ביצועים: כל חלק שזז לבד = רשת אחת מאוחדת עם צבעי קודקודים והצללה אפויה (כהה למטה); חומר אחד משותף לכולם,
// והגאומטריה נשמרת במטמון (אותו חפץ פעם שנייה — בלי בנייה ובלי הקצאה). לכן dispose רק מוציא מהסצנה.
// החזית של כל חפץ: ‎+Z. ‏open(k) / react(k): ‏0 סגור, 1 פתוח. ‏inside — איפה מונח מה שמתגלה; socket — לאן נכנס חלק.
import * as THREE from 'three';
import { mat } from '../jobs/fx.js';

let VMAT = null;
const vmat = () => VMAT || (VMAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.08 }));
const GEO = new Map();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

// חלקים: [צורה, צבע, [x,y,z], [rx,ry,rz]?] · צורה: ['b',w,h,d] קופסה · ['c',r,len,פאות?] גליל (עומד) · ['s',rx,ry,rz] כדור מתוח
function geoOf(parts) {
  const key = JSON.stringify(parts);
  let g = GEO.get(key);
  if (g) return g;
  const pos = [], nor = [], col = [], idx = [];
  for (const [f, color, at, rot] of parts) {
    const src = f[0] === 'b' ? new THREE.BoxGeometry(f[1], f[2], f[3]) : f[0] === 'c' ? new THREE.CylinderGeometry(f[1], f[1], f[2], f[3] || 10) : new THREE.SphereGeometry(1, 10, 7);
    _q.setFromEuler(_e.set(rot ? rot[0] : 0, rot ? rot[1] : 0, rot ? rot[2] : 0));
    _m.compose(_p.set(at[0], at[1], at[2]), _q, f[0] === 's' ? _s.set(f[1], f[2], f[3]) : _s.set(1, 1, 1));
    src.applyMatrix4(_m);
    const P = src.attributes.position, N = src.attributes.normal, base = pos.length / 3;
    _c.set(color);
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i), P.getY(i), P.getZ(i));
      nor.push(N.getX(i), N.getY(i), N.getZ(i));
      const ao = 0.74 + 0.26 * Math.min(1, Math.max(0, P.getY(i)) / 0.7); // הצללה אפויה: כהה ליד הרצפה
      col.push(_c.r * ao, _c.g * ao, _c.b * ao);
    }
    for (let i = 0; i < src.index.count; i++) idx.push(base + src.index.getX(i));
    src.dispose();
  }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  GEO.set(key, g);
  return g;
}
const part = (parts) => { const m = new THREE.Mesh(geoOf(parts), vmat()); m.castShadow = true; m.receiveShadow = true; return m; };
const pivot = (x, y, z, mesh) => { const g = new THREE.Group(); g.position.set(x, y, z); g.add(mesh); return g; };
const none = () => {};

export const KIT_PROPS = {
  // ארון שירות עם דלת; o.depth — עומק (צמוד לקיר: דק), o.color — צבע הדלת
  door: (o) => {
    const g = new THREE.Group(), D = o.depth || 0.75, c = o.color || '#2f6d6a', w = '#8d9296', dk = '#1d2124';
    g.add(part([
      [['b', 1.24, 2.24, 0.05], dk, [0, 1.12, -D]], [['b', 0.09, 2.24, D], w, [-0.575, 1.12, -D / 2]], [['b', 0.09, 2.24, D], w, [0.575, 1.12, -D / 2]],
      [['b', 1.32, 0.1, D + 0.12], '#74797d', [0, 2.28, -D / 2 + 0.02]], [['b', 1.24, 0.06, D], '#5c6063', [0, 0.03, -D / 2]],
      ...(D > 0.5 ? [[['b', 1.04, 0.04, D - 0.12], '#6f5a41', [0, 0.78, -D / 2 - 0.02]]] : []),
    ]));
    const leaf = pivot(-0.52, 0.07, 0.0, part([
      [['b', 1.04, 2.1, 0.055], c, [0.52, 1.05, 0.03]], [['b', 0.78, 0.74, 0.02], '#3c827e', [0.52, 1.6, 0.06]], [['b', 0.78, 0.74, 0.02], '#3c827e', [0.52, 0.56, 0.06]],
      [['b', 0.05, 0.2, 0.03], '#d8d9da', [0.94, 1.02, 0.07]], [['b', 0.16, 0.035, 0.035], '#d8d9da', [0.88, 1.04, 0.11]],
      [['b', 0.06, 0.16, 0.07], '#4d5154', [0.0, 0.3, 0.02]], [['b', 0.06, 0.16, 0.07], '#4d5154', [0.0, 1.8, 0.02]],
    ]));
    g.add(leaf);
    return { group: g, size: [1.3, 2.33, D], height: 2.33, reach: 0.8, hand: 1.05, inside: { x: 0.05, y: D > 0.5 ? 0.8 : 0.9, z: -D * 0.5 }, open(k) { leaf.rotation.y = -k * 1.95; }, dispose: none };
  },
  // פתח ברצפה עם מכסה פלדה
  hatch: () => {
    const g = new THREE.Group(), st = '#6d7378', dk = '#121416';
    g.add(part([
      [['b', 1.16, 0.1, 0.1], st, [0, 0.05, 0.48]], [['b', 1.16, 0.1, 0.1], st, [0, 0.05, -0.48]], [['b', 0.1, 0.1, 0.96], st, [-0.53, 0.05, 0]], [['b', 0.1, 0.1, 0.96], st, [0.53, 0.05, 0]],
      [['b', 0.98, 0.02, 0.88], dk, [0, 0.02, 0]], [['b', 0.5, 0.03, 0.05], '#a4a9ad', [0, 0.05, 0.3]], [['b', 0.5, 0.03, 0.05], '#a4a9ad', [0, 0.04, 0.12]],
    ]));
    const lid = pivot(0, 0.1, -0.46, part([
      [['b', 1.04, 0.05, 0.94], '#e0b02a', [0, 0.025, 0.46]], [['b', 0.9, 0.012, 0.08], '#2a2c2e', [0, 0.055, 0.2]], [['b', 0.9, 0.012, 0.08], '#2a2c2e', [0, 0.055, 0.46]], [['b', 0.9, 0.012, 0.08], '#2a2c2e', [0, 0.055, 0.72]],
      [['b', 0.24, 0.05, 0.05], '#d8d9da', [0, 0.08, 0.84]],
    ]));
    g.add(lid);
    return { group: g, size: [1.16, 0.18, 1.06], height: 0.18, reach: 1.0, low: true, hand: 0.2, inside: { x: 0, y: 0.05, z: 0.04 }, open(k) { lid.rotation.x = -k * 1.85; }, dispose: none };
  },
  // שער דו־כנפי של סורגים
  gate: () => {
    const g = new THREE.Group(), bk = '#2c3a44', gd = '#c79a3c';
    g.add(part([[['b', 0.24, 2.2, 0.24], '#b9b1a1', [-1.62, 1.1, 0]], [['b', 0.24, 2.2, 0.24], '#b9b1a1', [1.62, 1.1, 0]], [['b', 0.34, 0.1, 0.34], '#d6cfbf', [-1.62, 2.25, 0]], [['b', 0.34, 0.1, 0.34], '#d6cfbf', [1.62, 2.25, 0]]]));
    const leaf = (s) => {
      const L = [[['b', 1.44, 0.07, 0.05], bk, [s * 0.72, 0.18, 0]], [['b', 1.44, 0.07, 0.05], bk, [s * 0.72, 1.0, 0]], [['b', 1.44, 0.07, 0.05], bk, [s * 0.72, 1.82, 0]], [['b', 0.07, 1.8, 0.06], bk, [s * 0.04, 1.0, 0]], [['b', 0.07, 1.8, 0.06], bk, [s * 1.41, 1.0, 0]], [['b', 0.06, 0.24, 0.1], gd, [s * 1.34, 1.05, 0.05]]];
      for (let i = 1; i < 7; i++) { L.push([['b', 0.035, 1.75, 0.035], bk, [s * i * 0.2, 1.0, 0]]); L.push([['b', 0.05, 0.09, 0.05], gd, [s * i * 0.2, 1.92, 0], [0, Math.PI / 4, 0]]); }
      return part(L);
    };
    const a = pivot(-1.48, 0, 0, leaf(1)), b = pivot(1.48, 0, 0, leaf(-1));
    g.add(a, b);
    return { group: g, size: [3.5, 2.3, 0.3], height: 2.3, reach: 0.9, hand: 1.05, inside: { x: 0, y: 0, z: -1.2 }, open(k) { a.rotation.y = k * 1.5; b.rotation.y = -k * 1.5; }, dispose: none };
  },
  // תיבה עם מכסה (כללית, ריקה מבפנים)
  trunk: (o) => {
    const g = new THREE.Group(), wd = o.color || '#7a5230', ir = '#8c8f8f', dk = '#241a11';
    g.add(part([
      [['b', 0.86, 0.05, 0.52], wd, [0, 0.03, 0]], [['b', 0.86, 0.4, 0.04], wd, [0, 0.22, 0.24]], [['b', 0.86, 0.4, 0.04], wd, [0, 0.22, -0.24]], [['b', 0.04, 0.4, 0.48], wd, [-0.41, 0.22, 0]], [['b', 0.04, 0.4, 0.48], wd, [0.41, 0.22, 0]],
      [['b', 0.78, 0.02, 0.44], dk, [0, 0.07, 0]], [['b', 0.06, 0.42, 0.55], ir, [-0.3, 0.215, 0]], [['b', 0.06, 0.42, 0.55], ir, [0.3, 0.215, 0]], [['b', 0.5, 0.36, 0.43], dk, [0, 0.2, 0]],
    ]));
    const lid = pivot(0, 0.42, -0.26, part([[['b', 0.9, 0.12, 0.55], wd, [0, 0.06, 0.27]], [['b', 0.06, 0.14, 0.57], ir, [-0.3, 0.06, 0.27]], [['b', 0.06, 0.14, 0.57], ir, [0.3, 0.06, 0.27]], [['b', 0.12, 0.13, 0.04], '#d2a63f', [0, 0.02, 0.56]]]));
    g.add(lid);
    return { group: g, size: [0.9, 0.55, 0.56], height: 0.55, reach: 0.72, low: true, hand: 0.45, inside: { x: 0, y: 0.39, z: 0 }, open(k) { lid.rotation.x = -k * 1.9; }, react(k) { lid.rotation.x = -k * 1.9; }, dispose: none };
  },
  // ---- מקומות חיפוש: react(k) ----
  drawer: () => {
    const g = new THREE.Group(), c = '#64727d', f = '#7f8f9b', h = '#e2e4e6';
    g.add(part([[['b', 0.72, 0.05, 0.5], c, [0, 0.985, 0]], [['b', 0.72, 0.05, 0.5], c, [0, 0.03, 0]], [['b', 0.04, 0.96, 0.5], c, [-0.34, 0.5, 0]], [['b', 0.04, 0.96, 0.5], c, [0.34, 0.5, 0]], [['b', 0.72, 0.96, 0.03], '#3a434a', [0, 0.5, -0.235]],
      [['b', 0.64, 0.28, 0.44], f, [0, 0.2, 0.02]], [['b', 0.64, 0.28, 0.44], f, [0, 0.5, 0.02]], [['b', 0.2, 0.03, 0.04], h, [0, 0.24, 0.26]], [['b', 0.2, 0.03, 0.04], h, [0, 0.54, 0.26]]]));
    const d = part([[['b', 0.64, 0.27, 0.03], f, [0, 0.81, 0.235]], [['b', 0.6, 0.02, 0.42], '#2a3035', [0, 0.7, 0.02]], [['b', 0.02, 0.2, 0.42], c, [-0.3, 0.79, 0.02]], [['b', 0.02, 0.2, 0.42], c, [0.3, 0.79, 0.02]], [['b', 0.2, 0.03, 0.04], h, [0, 0.83, 0.27]], [['b', 0.22, 0.03, 0.28], '#e9e4d2', [-0.12, 0.72, 0.02], [0, 0.2, 0]]]);
    g.add(d);
    return { group: g, size: [0.72, 1.01, 0.5], height: 1.01, reach: 0.78, hand: 0.82, inside: { x: 0.08, y: 0.74, z: 0.3 }, react(k) { d.position.z = 0.36 * k; }, dispose: none };
  },
  crate: () => {
    const wd = '#a9824f', dk = '#8a673c', g = new THREE.Group(), all = new THREE.Group(); g.add(all);
    all.add(part([[['b', 0.66, 0.5, 0.03], wd, [0, 0.27, 0.27]], [['b', 0.66, 0.5, 0.03], wd, [0, 0.27, -0.27]], [['b', 0.03, 0.5, 0.52], wd, [-0.315, 0.27, 0]], [['b', 0.03, 0.5, 0.52], wd, [0.315, 0.27, 0]], [['b', 0.62, 0.28, 0.52], '#4a3a25', [0, 0.16, 0]],
      [['b', 0.68, 0.07, 0.025], dk, [0, 0.12, 0.292]], [['b', 0.68, 0.07, 0.025], dk, [0, 0.42, 0.292]], [['b', 0.07, 0.5, 0.025], dk, [-0.3, 0.27, 0.295]], [['b', 0.07, 0.5, 0.025], dk, [0.3, 0.27, 0.295]]]));
    const lid = pivot(-0.33, 0.53, 0, part([[['b', 0.7, 0.035, 0.6], dk, [0.33, 0.017, 0]], [['b', 0.7, 0.025, 0.07], wd, [0.33, 0.045, 0.2]], [['b', 0.7, 0.025, 0.07], wd, [0.33, 0.045, -0.2]]]));
    all.add(lid);
    return { group: g, size: [0.7, 0.58, 0.6], height: 0.58, reach: 0.74, hand: 0.6, inside: { x: 0, y: 0.32, z: 0 }, react(k) { const a = Math.min(1, k * 2.2), b = Math.max(0, k * 1.8 - 0.8); all.position.x = 0.16 * a; all.rotation.y = -0.2 * a; lid.rotation.z = 1.75 * b; }, dispose: none };
  },
  bin: () => {
    const g = new THREE.Group(), c = '#3e7a4c', dk = '#2a5735';
    g.add(part([[['c', 0.27, 0.78, 14], c, [0, 0.41, 0]], [['c', 0.285, 0.05, 14], dk, [0, 0.78, 0]], [['c', 0.285, 0.05, 14], dk, [0, 0.3, 0]], [['c', 0.25, 0.02, 14], '#15201a', [0, 0.81, 0]]]));
    const lid = pivot(0, 0.82, -0.27, part([[['c', 0.29, 0.06, 14], dk, [0, 0.03, 0.27]], [['b', 0.18, 0.05, 0.04], '#cfd3cf', [0, 0.08, 0.27]]]));
    g.add(lid);
    return { group: g, size: [0.58, 0.9, 0.58], height: 0.9, reach: 0.74, hand: 0.86, inside: { x: 0, y: 0.8, z: 0.02 }, react(k) { lid.rotation.x = -1.7 * k; }, dispose: none };
  },
  sacks: () => {
    const g = new THREE.Group(), c = '#b39b6b', d = '#a28a5b';
    g.add(part([[['s', 0.34, 0.15, 0.22], c, [-0.26, 0.15, 0.02]], [['s', 0.34, 0.15, 0.22], d, [0.3, 0.15, -0.02], [0, 0.3, 0]], [['b', 0.05, 0.05, 0.06], '#6d5634', [0.6, 0.17, -0.1]]]));
    const top = part([[['s', 0.34, 0.15, 0.22], c, [0, 0.38, 0], [0, -0.2, 0]], [['b', 0.05, 0.05, 0.06], '#6d5634', [-0.33, 0.4, 0.07]]]);
    g.add(top);
    return { group: g, size: [1.2, 0.54, 0.48], height: 0.54, reach: 0.74, hand: 0.45, inside: { x: 0, y: 0.3, z: 0.02 }, react(k) { top.position.set(0.52 * k, 0.1 * Math.sin(k * Math.PI) - 0.02 * k, 0.06 * k); top.rotation.z = -0.35 * k; }, dispose: none };
  },
  // ---- כבל ----
  jbox: () => {
    const g = new THREE.Group(), y = '#e0a92c', dk = '#23272a';
    g.add(part([[['b', 0.12, 0.62, 0.1], '#7d8388', [0, 0.31, -0.04]], [['b', 0.4, 0.05, 0.3], '#5c6266', [0, 0.025, -0.04]], [['b', 0.46, 0.52, 0.2], y, [0, 0.88, -0.04]], [['b', 0.5, 0.05, 0.25], '#b8871d', [0, 1.16, -0.04]], [['c', 0.085, 0.05, 14], dk, [0, 0.84, 0.075], [Math.PI / 2, 0, 0]], [['c', 0.055, 0.06, 12], '#0b0c0d', [0, 0.84, 0.08], [Math.PI / 2, 0, 0]], [['b', 0.16, 0.12, 0.01], '#f4f1e6', [-0.11, 1.03, 0.065]], [['b', 0.03, 0.09, 0.012], '#c0261c', [-0.11, 1.03, 0.068], [0, 0, 0.5]]]));
    const red = mat('#5a1512', { e: 0xff2a1a, ei: 0.9 }), green = mat('#165a22', { e: 0x2aff55, ei: 1.5 });
    const lamp = new THREE.Mesh(geoOf([[['b', 0.07, 0.07, 0.03], '#ffffff', [0.13, 1.03, 0.07]]]), red);
    g.add(lamp);
    return { group: g, size: [0.5, 1.19, 0.3], height: 1.19, reach: 0.72, hand: 0.95, socket: { x: 0, y: 0.84, z: 0.16 }, open(k) { lamp.material = k > 0.5 ? green : red; }, dispose: none };
  },
  plug: (o) => {
    const g = new THREE.Group();
    g.add(part([[['c', 0.05, 0.15, 10], o.color || '#d9541e', [0, 0, 0], [Math.PI / 2, 0, 0]], [['c', 0.062, 0.03, 10], '#1d1f21', [0, 0, -0.03], [Math.PI / 2, 0, 0]], [['c', 0.036, 0.05, 8], '#cfd3d6', [0, 0, -0.095], [Math.PI / 2, 0, 0]]]));
    return { group: g, size: [0.12, 0.12, 0.2], height: 0.06, dispose: none };
  },
  // ---- הרכבה ----
  // מתקן עם שקע מלפנים; open(k) — הברגים נכנסים פנימה
  mount: () => {
    const g = new THREE.Group(), b = '#4c6a86', dk = '#22282d', st = '#aab1b6';
    g.add(part([[['b', 1.0, 0.1, 0.62], '#3b4248', [0, 0.05, 0]], [['b', 0.9, 0.62, 0.5], b, [0, 0.4, -0.02]], [['b', 0.96, 0.05, 0.56], st, [0, 0.735, -0.02]], [['b', 0.84, 0.72, 0.18], b, [0, 1.1, -0.18]], [['b', 0.9, 0.05, 0.24], st, [0, 1.48, -0.18]], [['b', 0.52, 0.5, 0.02], dk, [0, 1.08, -0.085]],
      [['b', 0.6, 0.04, 0.05], st, [0, 1.35, -0.07]], [['b', 0.04, 0.54, 0.05], st, [-0.3, 1.08, -0.07]], [['b', 0.04, 0.54, 0.05], st, [0.3, 1.08, -0.07]], [['c', 0.05, 0.3, 10], '#c9772d', [-0.32, 0.45, 0.26], [0, 0, Math.PI / 2]], [['c', 0.05, 0.3, 10], '#c9772d', [0.3, 0.3, 0.26], [0, 0, Math.PI / 2]]]));
    const L = [];
    for (const x of [-0.3, 0.3]) for (const y of [0.86, 1.3]) { L.push([['c', 0.034, 0.03, 6], '#e8d48a', [x, y, 0.04], [Math.PI / 2, 0, 0]]); L.push([['c', 0.016, 0.1, 8], '#cfd3d6', [x, y, -0.01], [Math.PI / 2, 0, 0]]); }
    const bolts = part(L); bolts.position.z = 0.11; bolts.visible = false; g.add(bolts);
    return { group: g, size: [1.0, 1.5, 0.62], height: 1.5, reach: 0.72, hand: 1.08, socket: { x: 0, y: 0.77, z: 0.12 }, open(k) { bolts.visible = k > 0; bolts.position.z = 0.11 * (1 - k); }, dispose: none };
  },
  wrench: () => {
    const g = new THREE.Group(), c = '#c4c9cd';
    g.add(part([[['b', 0.035, 0.018, 0.24], c, [0, 0, -0.02]], [['b', 0.03, 0.024, 0.08], c, [-0.028, 0, -0.17], [0, 0.4, 0]], [['b', 0.03, 0.024, 0.08], c, [0.028, 0, -0.17], [0, -0.4, 0]], [['b', 0.044, 0.026, 0.1], '#c0261c', [0, 0, 0.07]]]));
    return { group: g, size: [0.09, 0.03, 0.34], height: 0.03, dispose: none };
  },
  // ---- מחסה, וסימון על הרצפה ----
  cover: () => {
    const wd = '#a07a49', dk = '#7f5f37', L = [];
    for (const [x, y, z, w, h, d, r] of [[-0.42, 0.36, 0, 0.8, 0.72, 0.7, 0.05], [0.44, 0.33, 0.03, 0.78, 0.66, 0.68, -0.08], [-0.2, 0.98, 0, 0.72, 0.5, 0.6, -0.12], [0.52, 0.86, 0.02, 0.5, 0.4, 0.5, 0.2]]) {
      L.push([['b', w, h, d], wd, [x, y, z], [0, r, 0]]);
      for (const s of [-1, 1]) { L.push([['b', w + 0.03, 0.08, d + 0.03], dk, [x, y + s * (h / 2 - 0.06), z], [0, r, 0]]); L.push([['b', 0.08, h, d + 0.025], dk, [x + s * (w / 2 - 0.04) * Math.cos(r), y, z - s * (w / 2 - 0.04) * Math.sin(r)], [0, r, 0]]); }
    }
    const g = new THREE.Group();
    g.add(part(L));
    return { group: g, size: [1.7, 1.24, 0.75], height: 1.24, dispose: none };
  },
  // מסגרת צהובה דקה (אטומה) על המקום המסומן; o.w × o.d
  outline: (o) => {
    const w = o.w || 0.8, d = o.d || 0.7, y = '#ffd23f', L = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { L.push([['b', w * 0.32, 0.012, 0.05], y, [sx * w * 0.34, 0.012, sz * d / 2]]); L.push([['b', 0.05, 0.012, d * 0.32], y, [sx * w / 2, 0.012, sz * d * 0.34]]); }
    const g = new THREE.Group(), m = part(L);
    m.castShadow = false; g.add(m);
    return { group: g, size: [w, 0.02, d], height: 0.02, noShadow: true, dispose: none };
  },
  ringmark: (o) => {
    const r = o.r || 2, L = [], n = 18;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; L.push([['b', (Math.PI * 2 * r / n) * 0.55, 0.012, 0.07], '#ffd23f', [Math.cos(a) * r, 0.014, Math.sin(a) * r], [0, -a + Math.PI / 2, 0]]); }
    const g = new THREE.Group(), m = part(L);
    m.castShadow = false; g.add(m);
    return { group: g, size: [r * 2, 0.02, r * 2], height: 0.02, noShadow: true, dispose: none };
  },
};

// ---------- הכבל: צינור אחד, שקוע (קשת), נח על הקרקע כשהוא ארוך. set() בלי שום הקצאה ----------
const SEG = 30, RAD = 5;
export function createCable(color = '#22262b', radius = 0.022) {
  const n = (SEG + 1) * RAD;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = [];
  for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) { const a = i * RAD + j, b = i * RAD + ((j + 1) % RAD), c = a + RAD, d = b + RAD; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3), na = new THREE.BufferAttribute(nor, 3);
  pa.setUsage(THREE.DynamicDrawUsage); na.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pa); geo.setAttribute('normal', na); geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  const mesh = new THREE.Mesh(geo, mat(color, { r: 0.62, m: 0 }));
  mesh.castShadow = true;
  const group = new THREE.Group();
  group.name = 'real-prop-cable';
  group.add(mesh);
  const px = new Float32Array(SEG + 1), py = new Float32Array(SEG + 1), pz = new Float32Array(SEG + 1), gy = new Float32Array(SEG + 1);
  const ca = new Float32Array(RAD), sa = new Float32Array(RAD);
  for (let j = 0; j < RAD; j++) { ca[j] = Math.cos((j / RAD) * Math.PI * 2); sa[j] = Math.sin((j / RAD) * Math.PI * 2); }
  let ready = false, cur = 0, len = 0;
  return {
    group, kind: 'cable', size: [0.1, 0.1, 0.1], height: 0.1, mesh,
    length: () => len,
    // מ-a אל b (עולם); ground(x,z) → גובה הקרקע (נדגם לסירוגין, 4 נקודות בכל פעם)
    set(ax, ay, az, bx, by, bz, ground) {
      group.position.set(ax, ay, az);
      const dx = bx - ax, dy = by - ay, dz = bz - az;
      len = Math.sqrt(dx * dx + dz * dz);
      const L = Math.max(0.001, len), sag = 0.22 + L * 0.17, ox = -dz / L, oz = dx / L, wig = Math.min(0.34, L * 0.035);
      const cnt = ready ? 4 : SEG + 1;
      for (let q = 0; q < cnt; q++) { const i = ready ? (cur = (cur + 1) % (SEG + 1)) : q; const t = i / SEG; gy[i] = ground(ax + dx * t, az + dz * t) - ay; }
      ready = true;
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG, e = 4 * t * (1 - t), w = Math.sin(t * 9.4) * wig * e;
        px[i] = dx * t + ox * w; pz[i] = dz * t + oz * w;
        const y = dy * t - sag * e, f = Math.min(gy[i] + radius, Math.max(0, dy)); // לא "מטפס" על גדר נמוכה ליד המסלול
        py[i] = y > f ? y : f;
      }
      for (let i = 0; i <= SEG; i++) {
        const a = i > 0 ? i - 1 : 0, b = i < SEG ? i + 1 : SEG;
        let tx = px[b] - px[a], ty = py[b] - py[a], tz = pz[b] - pz[a];
        const tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        let sx = -tz, sz = tx; const sl = Math.sqrt(sx * sx + sz * sz);
        if (sl < 0.02) { sx = ox; sz = oz; } else { sx /= sl; sz /= sl; }
        const ux = -ty * sz, uy = sz * tx - sx * tz, uz = sx * ty;
        for (let j = 0; j < RAD; j++) {
          const k = (i * RAD + j) * 3, c = ca[j], s = sa[j], nx = sx * c + ux * s, ny = uy * s, nz = sz * c + uz * s;
          nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz;
          pos[k] = px[i] + nx * radius; pos[k + 1] = py[i] + ny * radius; pos[k + 2] = pz[i] + nz * radius;
        }
      }
      pa.needsUpdate = true; na.needsUpdate = true;
      geo.boundingSphere.center.set(dx / 2, dy / 2, dz / 2);
      geo.boundingSphere.radius = L / 2 + sag + 1;
    },
    dispose() { group.removeFromParent(); geo.dispose(); },
  };
}
