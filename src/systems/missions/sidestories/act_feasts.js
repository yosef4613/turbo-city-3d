// החפצים של משימות החגים (data/story/side/feast_*.json): משלוח מנות, ארגז נורות, צרור קרשים, סכך, שתיל, דבש ושופר.
// כל השאר — שלבים רגילים של המנוע (deliver, install, cable…). מה שמשתנה בעיר (האורות נדלקים, הסוכה נבנית, השתיל נשאר) —
// דגל כללי ב-onDone, שתפאורת החגים קוראת (city/feasts/index.js · FLAGS).
import * as THREE from 'three';
import { registerProps } from '../actions/props.js';
import { mat, box, cyl, sphere } from '../jobs/fx.js';

const own = (g) => () => g.traverse((x) => { for (const d of x.userData.own || []) d.dispose(); });
const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const wrap = (g, size, height, extra) => ({ group: g, size, height, dispose: own(g), ...extra });

registerProps({
  // סלסלה עטופה בצלופן, עם סרט
  mishloach: (o) => {
    const g = new THREE.Group(), rib = mat(o.color || '#D8342C', { r: 0.5 }), cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 9, 1, true), mat('#D7C6EE', { r: 0.15 }));
    cone.userData.own = [cone.geometry];
    g.add(at(cyl(0.21, 0.2, mat('#B07A3E', { r: 0.9 })), 0, 0.1, 0)); g.add(at(cone, 0, 0.41, 0));
    ['#F2C14E', '#7A3FA0', '#2F8FD6'].forEach((c, i) => g.add(at(box(0.1, 0.16, 0.08, mat(c, { r: 0.6 })), Math.cos(i * 2.1) * 0.12, 0.24, Math.sin(i * 2.1) * 0.12, 0, i, 0)));
    g.add(at(sphere(0.05, rib), 0, 0.62, 0)); for (const s of [-1, 1]) g.add(at(sphere(0.045, rib), s * 0.075, 0.65, 0));
    return wrap(g, [0.44, 0.68, 0.44], 0.68);
  },
  // ארגז של נורות גדולות
  bulbs: () => {
    const g = new THREE.Group(), w = mat('#B98A52', { r: 0.9 }), y = mat('#FFD98A', { r: 0.25 });
    g.add(at(box(0.7, 0.05, 0.5, w), 0, 0.03, 0)); for (const s of [-1, 1]) { g.add(at(box(0.7, 0.26, 0.04, w), 0, 0.16, s * 0.24)); g.add(at(box(0.04, 0.26, 0.5, w), s * 0.34, 0.16, 0)); }
    for (let i = 0; i < 8; i++) { const x = -0.24 + (i % 4) * 0.16, z = i > 3 ? 0.11 : -0.11; g.add(at(sphere(0.075, y), x, 0.27, z)); g.add(at(cyl(0.03, 0.06, mat('#8F989F', { m: 0.6, r: 0.4 })), x, 0.18, z)); }
    return wrap(g, [0.7, 0.36, 0.5], 0.36);
  },
  planks: (o) => {
    const g = new THREE.Group(), n = o.n || 7;
    for (let i = 0; i < n; i++) g.add(at(box(1.5 - (i % 3) * 0.12, 0.05, 0.13, mat(['#A9774A', '#BE8C58', '#8C6238', '#C79A66'][i % 4], { r: 0.9 })), (i % 2) * 0.05, 0.04 + Math.floor(i / 3) * 0.06, -0.15 + (i % 3) * 0.15, 0, (i % 3) * 0.03, 0));
    for (const s of [-1, 1]) g.add(at(box(0.04, 0.19, 0.46, mat('#D8C9A2', { r: 0.9 })), s * 0.42, 0.1, 0));
    return wrap(g, [1.5, 0.22, 0.48], 0.22, { heavy: true });
  },
  schach: () => {
    const g = new THREE.Group();
    for (let i = 0; i < 11; i++) g.add(at(box(1.6 - (i % 3) * 0.15, 0.05, 0.1, mat(['#4E8B3A', '#6B9E44', '#3F7A33', '#7DAA52'][i % 4], { r: 0.95 })), (i % 2) * 0.08, 0.05 + Math.floor(i / 4) * 0.06, -0.2 + (i % 4) * 0.13, 0, ((i % 5) - 2) * 0.05, 0));
    return wrap(g, [1.6, 0.24, 0.55], 0.24, { heavy: true });
  },
  // שתיל בעציץ; open(k) — צומח מעט כשנוטעים
  sapling: (o) => {
    const g = new THREE.Group(), k = o.k || 1, leaf = mat(o.color || '#5E9A3E', { r: 0.9 });
    g.add(at(cyl(0.13, 0.22, mat('#B5653A', { r: 0.9 })), 0, 0.11, 0)); g.add(at(cyl(0.02, 0.6, mat('#6B4A2C', { r: 0.9 })), 0, 0.48, 0));
    g.add(at(sphere(0.17 * k, leaf), 0, 0.84, 0)); g.add(at(sphere(0.12 * k, leaf), 0.1, 0.72, 0.06)); g.add(at(sphere(0.11 * k, leaf), -0.09, 0.95, -0.04));
    return wrap(g, [0.36, 1.02, 0.36], 1.02);
  },
  honey: () => {
    const g = new THREE.Group(), w = mat('#B98A52', { r: 0.9 }), h = mat('#E09A1C', { r: 0.2 }), l = mat('#F4EBD6', { r: 0.8 });
    g.add(at(box(0.56, 0.18, 0.4, w), 0, 0.09, 0)); for (let i = 0; i < 6; i++) { const x = -0.17 + (i % 3) * 0.17, z = i > 2 ? 0.09 : -0.09; g.add(at(cyl(0.065, 0.14, h), x, 0.24, z)); g.add(at(cyl(0.055, 0.03, l), x, 0.325, z)); }
    return wrap(g, [0.56, 0.34, 0.4], 0.34);
  },
  // שופר: צינור מתעקל שמתרחב
  shofar: () => {
    const g = new THREE.Group(), P = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10; P.push([-0.26 + t * 0.48, 0.07 + 0.2 * Math.pow(Math.max(0, t - 0.35), 1.6) * 2.4, 0.013 + t * t * 0.045]); }
    for (let i = 0; i < 10; i++) { const [x0, y0, r0] = P[i], [x1, y1, r1] = P[i + 1], L = Math.hypot(x1 - x0, y1 - y0), G = new THREE.CylinderGeometry(r1, r0, L * 1.06, 8), m = new THREE.Mesh(G, mat(i > 7 ? '#5C4632' : i % 2 ? '#C9A66E' : '#BF9A60', { r: 0.45 })); m.userData.own = [G]; g.add(at(m, (x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2)); }
    return wrap(g, [0.52, 0.34, 0.12], 0.34);
  },
});

// צליל השופר במסירה (ראש השנה), והפעלת המתג בכיכר
const sound = (E, id, o) => { try { E.api('audio').play(id, o); } catch { /* */ } };
export const HOOKS = {
  'ss_feast_rosh.s4': { enter(M, s, st, E) { sound(E, 'shofar', { volume: 0.75 }); } },
  'ss_feast_hanuka.s4': { exit(M, s, st, E) { sound(E, 'clank', { volume: 0.5 }); } },
};
