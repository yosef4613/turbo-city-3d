// r9-planes: מה שתלוי מתחת למסוקי העבודה ומה שמחכה בים: מכולה עם רצועות, כבל, שנורקל, מחלץ בחליפה כתומה, סירת גומי עם ניצול.
// הכול צבע לקודקוד וחומר אחד. create*() מחזיר Object3D מוסתר.
import * as THREE from 'three';
let mat = null; const material = () => (mat = mat || Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.06 }), { name: 'air-work' }));
const c = new THREE.Color();
function kit() {
  const P = [], N = [], C = [], I = [];
  const put = (g, hex) => { const o = P.length / 3; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); c.set(hex); for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b); for (const i of g.index.array) I.push(i + o); g.dispose(); };
  const K = {
    raw: put,
    box(w, h, l, x, y, z, hex) { const g = new THREE.BoxGeometry(w, h, l); g.translate(x, y, z); put(g, hex); return K; },
    ball(r, x, y, z, hex, sy = 1, sz = 1) { const g = new THREE.SphereGeometry(r, 12, 8); g.scale(1, sy, sz); g.translate(x, y, z); put(g, hex); return K; },
    rod(a, b, r, hex, r2 = r) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r2, r, d.length(), 8, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); put(g, hex); return K; },
    ring(rx, rz, tube, y, hex) { const g = new THREE.TorusGeometry(1, tube, 8, 28); g.rotateX(Math.PI / 2); g.scale(rx, 1, rz); g.computeVertexNormals(); g.translate(0, y, 0); put(g, hex); return K; },
    mesh(name) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const m = new THREE.Mesh(g, material()); m.name = name; m.castShadow = m.receiveShadow = true; m.visible = false; return m; },
  };
  return K;
}
/** מכולה 6 מ' (y=0 בתחתית) */
export function container(hex = '#d0622a', dark = '#a34a1d') {
  const K = kit().box(2.3, 2.4, 5.9, 0, 1.25, 0, hex);
  for (let i = 0; i < 15; i++) for (const s of [-1, 1]) K.box(0.06, 2.1, 0.17, s * 1.17, 1.25, -2.66 + i * 0.38, hex);
  for (const s of [-1, 1]) { for (const y of [0.08, 2.45]) K.box(0.13, 0.15, 6.05, s * 1.14, y, 0, dark); for (const t of [-1, 1]) K.box(0.17, 2.55, 0.17, s * 1.13, 1.27, t * 2.96, dark); for (const x of [0.28, 0.75]) K.rod([s * x, 0.2, 3], [s * x, 2.3, 3], 0.025, '#c9ced2'); }
  return K.mesh('air-container');
}
/** ארבע רצועות מפינות המכולה אל הוו (נקודת האפס — הוו; המכולה 6.4 מ' מתחתיו) */
export function slings() { const K = kit(); for (const s of [-1, 1]) for (const t of [-1, 1]) K.rod([s * 1.1, -3.85, t * 2.9], [0, 0, 0], 0.035, '#e8c53a'); return K.ball(0.16, 0, 0, 0, '#30363b').mesh('air-slings'); }
/** כבל ביחידה אחת כלפי מטה (מותחים ב-scale.y) */
export const cable = (r = 0.03, hex = '#22272b') => kit().rod([0, 0, 0], [0, -1, 0], r, hex).mesh('air-cable');
/** אדם תלוי ברתמה או יושב בסירה: גבר בחליפת הצלה. y=0 — הוו שעל החזה */
export function man(suit = '#e8641e', helmet = '#f3f3ee') {
  return kit().box(0.4, 0.58, 0.25, 0, -0.32, 0, suit).box(0.36, 0.2, 0.24, 0, -0.68, 0, suit).box(0.44, 0.06, 0.28, 0, -0.18, 0, '#1d2226').box(0.44, 0.06, 0.28, 0, -0.44, 0, '#d9dde0')
    .ball(0.125, 0, 0.13, -0.01, '#d2a27e', 1.15).ball(0.15, 0, 0.18, 0.02, helmet, 0.95).rod([0, -0.02, 0], [0, 0.05, 0], 0.06, '#d2a27e')
    .rod([-0.24, -0.1, 0], [-0.33, -0.38, -0.08], 0.062, suit).rod([-0.33, -0.38, -0.08], [-0.16, -0.3, -0.3], 0.052, suit).rod([0.24, -0.1, 0], [0.33, -0.38, -0.08], 0.062, suit).rod([0.33, -0.38, -0.08], [0.16, -0.3, -0.3], 0.052, suit)
    .rod([-0.1, -0.74, 0], [-0.13, -1.06, -0.26], 0.085, suit).rod([-0.13, -1.06, -0.26], [-0.12, -1.45, -0.06], 0.066, suit).rod([0.1, -0.74, 0], [0.13, -1.1, -0.16], 0.085, suit).rod([0.13, -1.1, -0.16], [0.12, -1.5, 0.05], 0.066, suit)
    .box(0.12, 0.1, 0.27, -0.12, -1.5, -0.1, '#15181b').box(0.12, 0.1, 0.27, 0.12, -1.55, 0.01, '#15181b').mesh('air-man');
}
export function raft() { return kit().ring(1.25, 1.75, 0.3, 0.1, '#f08a24').ring(1.05, 1.5, 0.14, 0.42, '#f4b03a').box(1.9, 0.08, 2.8, 0, -0.05, 0, '#30363b').box(0.5, 0.18, 0.4, 0.45, 0.1, 0.7, '#c8312b').mesh('air-raft'); }
/** משטחי ההמראה של מסוקי העבודה: עיגולי בטון עם H ומספר לבן, ברשת אחת */
export function padsMesh(list, stand = null) {
  const K = kit();
  if (stand) { // r10-planes: רחבת בטון של הסילון הגדול — תפרים, קו צהוב אל ציר ההסעה, ופס עצירה לגלגל האף (אותה רשת, בלי קריאת ציור נוספת)
    const { x0, x1, z0, z1 } = stand.box, y = stand.y, put = (w, l, x, z, dy, hex) => { const g = new THREE.BoxGeometry(w, 0.04, l); g.translate(x, y + dy, z); K.raw(g, hex); }, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    put(x1 - x0, z1 - z0, cx, cz, 0, '#b9b6ae'); for (let x = x0 + 6; x < x1 - 1; x += 6) put(0.07, z1 - z0, x, cz, 0.012, '#8f8d86'); for (let z = z0 + 6; z < z1 - 1; z += 6) put(x1 - x0, 0.07, cx, z, 0.012, '#8f8d86');
    put(0.22, z1 - z0 - 6, stand.x, cz + 3, 0.02, '#f0c22c'); put(3.4, 0.26, stand.x, stand.nose, 0.022, '#f0c22c'); for (const x of [x0 + 0.5, x1 - 0.5]) put(0.18, z1 - z0 - 1, x, cz, 0.02, '#c8312b'); put(x1 - x0 - 1, 0.18, cx, z0 + 0.5, 0.02, '#c8312b');
  }
  for (const p of list) { const at = (g, hex) => { g.translate(p.x, p.y, p.z); K.raw(g, hex); }; at(new THREE.CylinderGeometry(p.r, p.r + 0.5, 0.16, 40), '#7f8588'); const ring = new THREE.RingGeometry(p.r - 0.75, p.r - 0.35, 40); ring.rotateX(-Math.PI / 2); ring.translate(0, 0.1, 0); at(ring, '#f1f1ea'); for (const [w, l, x, z] of [[0.95, p.r * 0.86, -p.r * 0.25, 0], [0.95, p.r * 0.86, p.r * 0.25, 0], [p.r * 0.4, 0.95, 0, 0]]) { const b = new THREE.BoxGeometry(w, 0.02, l); b.translate(x, 0.1, z); at(b, p.hex || '#f5b700'); } }
  return K.mesh('air-work-pads');
}
