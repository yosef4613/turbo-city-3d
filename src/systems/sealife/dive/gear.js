// ציוד הצלילה של יוסף: חליפה מלאה (מהצוואר עד כפות הידיים והרגליים), מסכה, בלון אוויר וסנפירים. מחובר לעצמות (player.wearParts).
import * as THREE from 'three';
import { Geo, C } from './reef_geo.js';
import { mergeColor } from './gear_mat.js';

export const SUIT = { outfit: { top: 'overalls', main: '#15232e', trousers: '#15232e', shirt: '#15232e', trim: '#ff8a2a', shoes: '#0f1a22', sole: '#0f1a22' }, accessories: [], glasses: null };
export function diverParts() {
  const mk = (f, name) => { const G = new Geo(); f(G); const g = G.build(); g.deleteAttribute('aSway'); const m = new THREE.Mesh(g, mergeColor()); m.name = 'dive-' + name; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.userData.shadow = false; return m; };
  const bk = C('#11181d'), or = C('#ff7a1f'), st = C('#e8b22c'), mt = C('#9aa5ab'), gl = C('#7fd6ea');
  const head = mk((G) => { // מסכה: מסגרת, זכוכית בהירה ורצועה; ולידה וסת הנשימה
    G.add(new THREE.TorusGeometry(0.052, 0.0115, 7, 20), { p: [0, 0.066, -0.103], s: [1.42, 0.86, 1.25] }, or); G.add(new THREE.CylinderGeometry(0.05, 0.05, 0.008, 20), { p: [0, 0.066, -0.108], r: [Math.PI / 2, 0, 0], s: [1.42, 1, 0.86] }, gl); G.add(new THREE.TorusGeometry(0.098, 0.0075, 5, 26), { p: [0, 0.07, -0.004], r: [Math.PI / 2, 0, 0], s: [0.98, 1.16, 1.9] }, bk);
    G.add(new THREE.CylinderGeometry(0.026, 0.022, 0.034, 12), { p: [0, -0.012, -0.118], r: [Math.PI / 2, 0, 0] }, bk); G.add(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 12), { p: [0, -0.012, -0.137], r: [Math.PI / 2, 0, 0] }, or);
    let a = [0.026, -0.012, -0.116]; for (const q of [[0.08, -0.03, -0.1], [0.12, -0.07, -0.03], [0.1, -0.12, 0.07], [0.05, -0.16, 0.14]]) { G.rod(a, q, 0.0085, 0.0085, bk, 6); a = q; }
  }, 'mask');
  const chest = mk((G) => { // בלון על הגב, רתמה וברז
    G.add(new THREE.CapsuleGeometry(0.082, 0.36, 5, 16), { p: [0, 0.03, 0.225] }, st); G.add(new THREE.CylinderGeometry(0.084, 0.084, 0.05, 16), { p: [0, 0.12, 0.225] }, bk); G.add(new THREE.CylinderGeometry(0.084, 0.084, 0.05, 16), { p: [0, -0.1, 0.225] }, bk); G.add(new THREE.CylinderGeometry(0.03, 0.036, 0.07, 10), { p: [0, 0.32, 0.225] }, mt); G.rod([-0.05, 0.33, 0.225], [0.05, 0.33, 0.225], 0.014, 0.014, mt, 8);
    G.add(new THREE.BoxGeometry(0.2, 0.34, 0.03), { p: [0, 0.03, 0.135] }, bk);
    for (const s of [-1, 1]) { G.rod([s * 0.1, 0.17, 0.14], [s * 0.115, 0.235, 0.03], 0.017, 0.017, bk, 6); G.rod([s * 0.115, 0.235, 0.03], [s * 0.115, 0.16, -0.115], 0.017, 0.017, bk, 6); G.rod([s * 0.115, 0.16, -0.115], [s * 0.12, -0.08, -0.13], 0.017, 0.015, or, 6); }
    G.add(new THREE.TorusGeometry(0.15, 0.016, 6, 26), { p: [0, -0.12, 0.0], r: [Math.PI / 2, 0, 0], s: [1.06, 0.86, 1.4] }, bk);
  }, 'tank');
  const fin = () => mk((G) => { const g = new THREE.BufferGeometry(), V = [], I = [], n = 6; for (let i = 0; i <= n; i++) { const t = i / n, w = 0.052 + 0.062 * t ** 0.8, z = -0.07 - 0.42 * t, y = -0.055 - 0.05 * t; for (const s of [-1, -0.33, 0.33, 1]) V.push(s * w, y + (Math.abs(s) > 0.9 ? 0.012 : 0), z + (Math.abs(s) < 0.5 && i === n ? 0.04 : 0)); if (i < n) for (let k = 0; k < 3; k++) { const a = i * 4 + k; I.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); } } g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); G.add(g, {}, (x, y, z) => (Math.abs(x) > 0.05 && z < -0.12 ? bk : or)); G.add(new THREE.CapsuleGeometry(0.052, 0.14, 4, 10), { p: [0, -0.035, -0.05], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.85] }, bk); }, 'fin');
  const parts = { head, chest, footL: fin(), footR: fin() };
  return { parts, layer(l) { for (const o of Object.values(parts)) o.layers.enable(l); }, dispose() { for (const o of Object.values(parts)) { o.removeFromParent(); o.geometry.dispose(); } } };
}
