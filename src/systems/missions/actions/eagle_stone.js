// הנשר של הכיכר (m52, פרק 9, מכונה 134): פסל אבן שהמייסד הזמין לפני מאה שנה. הוא עומד בכיכר העיר לתמיד, והמקור מצביע צפונה.
// כאן הדגם — אותו נשר מתחת למים, על החבל ובכיכר. מתי הוא עומד שם: ch8_square.js.
import { sceneGroup, groundY } from '../jobs/fx.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// צובר צורות פשוטות לרשת אחת (בלי לייבא את ch6_deed.js: הקובץ הזה נטען גם מחוץ לפרקים)
const BX = new THREE.BoxGeometry(1, 1, 1), CY = new THREE.CylinderGeometry(0.5, 0.5, 1, 14), SP = new THREE.SphereGeometry(0.5, 16, 12), O = new THREE.Object3D(), K = new THREE.Color();
function batch() {
  const L = [], put = (g0) => (c, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) => { const g = g0.clone(); g.deleteAttribute('uv'); O.position.set(x, y, z); O.rotation.set(rx, ry, rz, 'YXZ'); O.scale.set(w, h, d); O.updateMatrix(); g.applyMatrix4(O.matrix); K.set(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([K.r, K.g, K.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); L.push(g); };
  return { box: put(BX), cyl: put(CY), sph: put(SP), mesh({ r = 0.85 } = {}) { const g = mergeGeometries(L, false), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: 0 }), o = new THREE.Mesh(g, m); for (const q of L) q.dispose(); o.castShadow = o.receiveShadow = true; o.userData.own = [g, m]; return o; } };
}

export const SQUARE = { x: 1961, z: 1698 }, PLINTH = 1.25, EH = 2.75; // מצפון למזרקה · גובה הכן · גובה הנשר
/** הנשר: y=0 התחתית, פונה צפונה (‎-z). מוחזק בידיים של מי שמוסיף אותו; ‎dispose() */
export function makeEagle(wet = false) {
  const B = batch(), S = wet ? ['#7d7a6c', '#6b6a5e', '#8c8876', '#575a50'] : ['#a59c8a', '#8f8675', '#b9b09c', '#746c5d'], G = wet ? '#5f7a55' : '#8f9a78', bx = (...a) => B.box(...a), sp = (...a) => B.sph(...a);
  // סלע שהוא עומד עליו
  B.cyl(S[1], 1.75, 0.34, 1.6, 0, 0.17, 0.05); sp(S[3], 1.7, 0.5, 1.55, 0, 0.3, 0.05); sp(S[1], 0.9, 0.42, 0.8, -0.35, 0.42, 0.25, 0.5);
  // גוף זקוף, חזה בולט קדימה, ושורות נוצות
  sp(S[0], 0.98, 1.55, 1.0, 0, 1.28, 0.06, 0, 0.12); sp(S[2], 0.8, 1.15, 0.62, 0, 1.36, -0.26, 0, 0.1);
  for (let r = 0; r < 5; r++) for (let i = 0; i < 5; i++) { const a = (i - 2 + (r % 2) * 0.5) * 0.36, y = 0.86 + r * 0.24, w = 0.47 - Math.abs(r - 2) * 0.03; bx((r + i) % 2 ? S[2] : S[0], 0.17, 0.2, 0.05, Math.sin(a) * w, y, -Math.cos(a) * w - 0.05 + r * 0.01, -a, 0.22); }
  // כנפיים מקופלות: שלוש שכבות נוצות ארוכות מכל צד
  for (const s of [-1, 1]) {
    sp(S[1], 0.34, 0.86, 0.8, s * 0.47, 1.62, 0.06, 0, 0.1);
    for (let i = 0; i < 6; i++) bx(i % 2 ? S[3] : S[1], 0.08, 1.15 - i * 0.09, 0.17, s * (0.53 - i * 0.012), 1.22 - i * 0.05, -0.24 + i * 0.145, s * 0.05, 0.16 + i * 0.05, s * 0.05);
    for (let i = 0; i < 5; i++) bx(i % 2 ? S[0] : S[1], 0.07, 0.42, 0.18, s * 0.575, 1.72 - i * 0.03, -0.2 + i * 0.14, 0, 0.12, s * 0.09);
  }
  for (let i = -2; i <= 2; i++) bx(i % 2 ? S[1] : S[3], 0.17, 0.9, 0.06, i * 0.15, 0.72, 0.56 + Math.abs(i) * -0.03, i * -0.08, -0.32); // זנב
  // רגליים וטפרים
  for (const s of [-1, 1]) { sp(S[0], 0.34, 0.5, 0.38, s * 0.23, 0.72, -0.16); for (const d of [-0.11, 0, 0.11]) { sp('#8d7a4e', 0.09, 0.11, 0.28, s * 0.23 + d, 0.52, -0.42, d * -1.6); B.cyl('#4a4438', 0.045, 0.12, 0.045, s * 0.23 + d * 1.4, 0.48, -0.57, 0, 1.9); } }
  // צוואר, ראש, גבות ומקור כפוף
  sp(S[2], 0.56, 0.66, 0.58, 0, 2.06, -0.1, 0, 0.2); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; bx(i % 2 ? S[0] : S[2], 0.15, 0.3, 0.05, Math.sin(a) * 0.29, 1.9, -0.08 - Math.cos(a) * 0.29, -a, 0.2); }
  sp(S[2], 0.5, 0.46, 0.6, 0, 2.42, -0.2); sp(S[0], 0.42, 0.2, 0.5, 0, 2.57, -0.14);
  sp('#a8905a', 0.24, 0.22, 0.42, 0, 2.4, -0.54); sp('#a8905a', 0.2, 0.18, 0.26, 0, 2.36, -0.72, 0, 0.5); B.cyl('#8d7644', 0.1, 0.2, 0.1, 0, 2.25, -0.82, 0, 0.25);
  for (const s of [-1, 1]) { bx(S[1], 0.17, 0.07, 0.34, s * 0.17, 2.53, -0.36, s * 0.25, 0.22); sp('#2a261f', 0.08, 0.08, 0.08, s * 0.215, 2.45, -0.4); }
  // ירוקת במקומות שהים נגע בהם
  for (const [w, x, y, z] of [[0.5, 0.3, 0.42, 0.5], [0.3, -0.52, 1.0, 0.28], [0.24, 0.2, 1.95, 0.2], [0.4, -0.5, 0.36, -0.4]]) sp(G, w, 0.1, w * 0.8, x, y, z, w * 7);
  const m = B.mesh({ r: wet ? 0.6 : 0.88, m: 0 }); m.name = 'eagle-stone'; m.userData.dispose = () => { m.removeFromParent(); for (const q of m.userData.own) q.dispose(); }; return m;
}
/** הכן: שלוש מדרגות אבן, וחץ צפון קטן */
export function makePlinth() {
  const B = batch(); B.box('#d9cdb2', 3.6, 0.28, 3.6, 0, 0.14, 0); B.box('#cbbd9f', 2.9, 0.3, 2.9, 0, 0.43, 0); B.box('#e2d7bf', 2.2, 0.62, 2.2, 0, 0.87, 0); B.box('#b9ab8d', 2.4, 0.09, 2.4, 0, PLINTH - 0.05, 0);
  B.box('#8a6f3c', 0.09, 0.03, 0.9, 0, 0.6, -1.6); for (const s of [-1, 1]) B.box('#8a6f3c', 0.09, 0.03, 0.4, s * 0.13, 0.6, -1.92, s * -0.75);
  const m = B.mesh({ r: 0.9, m: 0 }); m.name = 'eagle-plinth'; m.userData.dispose = () => { m.removeFromParent(); for (const q of m.userData.own) q.dispose(); }; return m;
}
/** בונה את הכן (ואת הנשר, full) בכיכר. → { full, drop() } */
export function buildSquare(ctx, full) {
  const e = { api: (id) => ctx.api(id) }, G = sceneGroup(e, 'eagle-square'), p = makePlinth(), y = groundY(e, SQUARE.x, SQUARE.z), g = full ? makeEagle() : null; p.position.set(SQUARE.x, y, SQUARE.z); G.add(p); if (g) { g.position.set(SQUARE.x, y + PLINTH, SQUARE.z); G.add(g); }
  const C = ctx.api('city'), orig = C.collidersNear, out = [], box = { minX: SQUARE.x - 1.8, maxX: SQUARE.x + 1.8, minZ: SQUARE.z - 1.8, maxZ: SQUARE.z + 1.8, h: 3.9, id: 'eagle-square' }; let live = true;
  const near = function (x, z, r = 10, only) { const l = orig.call(C, x, z, r, only); if (!live || only === 'rail' || Math.abs(x - SQUARE.x) >= 2 + r || Math.abs(z - SQUARE.z) >= 2 + r) return l; out.length = 0; for (const b of l) out.push(b); out.push(box); return out; };
  C.collidersNear = near; return { full, drop() { live = false; if (C.collidersNear === near) C.collidersNear = orig; p.userData.dispose(); if (g) g.userData.dispose(); G.userData.dispose(); } };
}
export const topY = (E) => groundY(E, SQUARE.x, SQUARE.z) + PLINTH;

