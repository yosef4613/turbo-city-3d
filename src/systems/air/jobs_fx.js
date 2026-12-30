// מה שרואים בעבודות האוויר: הארגזים (רשת אחת, צבע לקודקוד), וכרטיס הצילום. הכרטיס — מה שצויר על המסך באותו רגע, כמו בצילומים של "קול טורבו".
import * as THREE from 'three';
import './air.css';
let mat = null; const GEO = {};
const BOX = { // [רוחב, גובה, עומק, x, y, z, צבע]
  cooler: [[0.5, 0.34, 0.34, 0, 0.17, 0, '#C8312B'], [0.52, 0.07, 0.36, 0, 0.375, 0, '#F2F1EC'], [0.505, 0.1, 0.345, 0, 0.19, 0, '#F2F1EC'], [0.24, 0.03, 0.04, 0, 0.45, 0, '#1B1F24']],
  cake: [[0.54, 0.06, 0.54, 0, 0.03, 0, '#D9B45A'], [0.48, 0.16, 0.48, 0, 0.14, 0, '#FBF7EE'], [0.36, 0.15, 0.36, 0, 0.295, 0, '#F6E3D2'], [0.24, 0.14, 0.24, 0, 0.44, 0, '#FBF7EE'], [0.49, 0.03, 0.49, 0, 0.075, 0, '#E8A0A8'], [0.37, 0.03, 0.37, 0, 0.235, 0, '#E8A0A8']],
  part: [[0.86, 0.24, 0.3, 0, 0.12, 0, '#59636B'], [0.06, 0.26, 0.32, -0.28, 0.125, 0, '#F5B700'], [0.06, 0.26, 0.32, 0.28, 0.125, 0, '#F5B700'], [0.22, 0.03, 0.04, 0, 0.27, 0, '#1B1F24']],
};
function geoOf(kind) {
  if (GEO[kind]) return GEO[kind]; const P = [], N = [], C = [], I = [], c = new THREE.Color();
  for (const [w, h, l, x, y, z, hex] of BOX[kind] || BOX.part) { const b = new THREE.BoxGeometry(w, h, l), o = P.length / 3; b.translate(x, y, z); P.push(...b.attributes.position.array); N.push(...b.attributes.normal.array); c.set(hex); for (let i = 0; i < b.attributes.position.count; i++) C.push(c.r, c.g, c.b); for (const i of b.index.array) I.push(i + o); b.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return (GEO[kind] = g);
}
export function crate(kind) { if (!mat) { mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 }); mat.name = 'air-crate'; } const o = new THREE.Mesh(geoOf(kind), mat); o.name = 'air-crate'; o.castShadow = true; return o; }

const _v = new THREE.Vector3();
/** איפה נקודה בעולם נמצאת על המסך: {x, y, z} (‎-1..1; z<1 — לפני המצלמה) */
export function onScreen(cam, x, y, z) { if (!cam) return { x: 9, y: 9, z: 9 }; cam.updateMatrixWorld(); _v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); if (_v.z > -0.5) return { x: 9, y: 9, z: 9 }; _v.applyMatrix4(cam.projectionMatrix); return { x: _v.x, y: _v.y, z: 0 }; }

const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
/** הבזק, וכרטיס עם התמונה. shot() — מצייר פריים ומחזיר את הקנבס של המשחק */
export function photoCard({ title, stars, by }, shot) {
  for (const e of document.querySelectorAll('.airf')) e.remove();
  const el = h('div', 'airf'), card = h('div', 'airf-c'), cv = h('canvas'), row = h('div', 'airf-r'); el.dir = 'rtl'; el.dataset.air = 'photo'; cv.width = 480; cv.height = 270;
  row.append(h('b', '', title), h('i', '', '★'.repeat(stars) + '☆'.repeat(3 - stars))); card.append(cv, row, h('small', '', by)); el.append(h('div', 'airf-w'), card); document.body.appendChild(el);
  try { const src = shot(), W = src.width, H = src.height, w = Math.min(W, (H * 16) / 9), hh = (w * 9) / 16; cv.getContext('2d').drawImage(src, (W - w) / 2, (H - hh) / 2, w, hh, 0, 0, 480, 270); } catch { cv.remove(); }
  setTimeout(() => el.classList.add('in'), 30); setTimeout(() => el.classList.remove('in'), 3600); setTimeout(() => el.remove(), 4200); return el;
}
