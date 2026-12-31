// השמשות של מגדל הכיכר: לכלוך (אבק, טיפות יבשות, מריחות, יונים) וקצף סבון אמיתי — בועות, נזילות ושקיפות. מצויר בקנבס, בלי קובץ תמונה.
// לכל שמשה מישור אחד ללכלוך ואחד לקצף. show(i, a, b): רואים רק את הרצועה שבין a ל-b (0 למטה, 1 למעלה), בלי למתוח את הציור.
import * as THREE from 'three';
import { expMat } from './kit_signs.js';
const W = 384, H = 448, PI2 = Math.PI * 2;
const rnd = (s) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const canvas = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
const spot = (g, x, y, r, rgb, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.6, `rgba(${rgb},${a * 0.55})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };

export function paintDirt(seed) {
  const c = canvas(), g = c.getContext('2d'), R = rnd(seed * 977 + 13);
  g.fillStyle = 'rgba(146,128,98,.3)'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) spot(g, R() * W, R() * H, 30 + R() * 90, R() < 0.5 ? '112,92,62' : '168,150,118', 0.08 + R() * 0.14); // אבק לא אחיד
  for (const y of [0, H]) { const q = g.createLinearGradient(0, y, 0, y ? H * 0.7 : H * 0.2); q.addColorStop(0, 'rgba(86,68,44,.62)'); q.addColorStop(1, 'rgba(86,68,44,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) { const x = R() * W, y = R() * H * 0.7, l = 30 + R() * 190; g.strokeStyle = `rgba(${R() < 0.6 ? '92,74,48' : '196,182,152'},${0.18 + R() * 0.25})`; g.lineWidth = 1 + R() * 3.4; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + R() * 5 - 2, y + l * 0.3, x + R() * 7 - 3, y + l * 0.7, x + R() * 6 - 3, y + l); g.stroke(); } // נזילות גשם שהתייבשו
  for (let i = 0; i < 260; i++) { const r = 1 + R() * 4.5, x = R() * W, y = R() * H; g.strokeStyle = `rgba(210,196,166,${0.2 + R() * 0.35})`; g.lineWidth = 0.8; g.beginPath(); g.arc(x, y, r, 0, PI2); g.stroke(); } // טיפות יבשות
  for (let i = 0; i < 3; i++) { const x = 50 + R() * (W - 100), y = 50 + R() * (H - 160), a = R() * 3; g.lineWidth = 13; g.strokeStyle = 'rgba(120,100,70,.26)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + k * 13 - 20, y, 46, a, a + 1.5); g.stroke(); } } // מריחה של סמרטוט ישן
  for (let i = 0; i < 4; i++) { const x = 40 + R() * (W - 80), y = 30 + R() * H * 0.55; g.fillStyle = 'rgba(240,238,226,.92)'; g.beginPath(); for (let k = 0; k <= 16; k++) { const a = (k / 16) * PI2, r = 8 + R() * 8; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 1.15); } g.fill(); for (let k = 0; k < 3; k++) { const l = 24 + R() * 70, q = x - 7 + k * 7; g.strokeStyle = 'rgba(240,238,226,.8)'; g.lineWidth = 2.5 + R() * 3; g.beginPath(); g.moveTo(q, y); g.lineTo(q + R() * 3, y + l); g.stroke(); } g.fillStyle = 'rgba(70,66,56,.75)'; g.beginPath(); g.arc(x + 2, y - 1, 3.5, 0, PI2); g.fill(); } // היונים
  return c;
}
export function paintFoam(seed) {
  const c = canvas(), g = c.getContext('2d'), R = rnd(seed * 331 + 7);
  g.fillStyle = 'rgba(206,230,244,.5)'; g.fillRect(0, 0, W, H);
  g.lineCap = 'round'; g.lineWidth = 34; for (let i = 0; i < 9; i++) { const y = 24 + i * 50; g.strokeStyle = `rgba(255,255,255,${0.3 + R() * 0.2})`; g.beginPath(); g.moveTo(-20, y + R() * 26); g.bezierCurveTo(W * 0.3, y - 34 + R() * 20, W * 0.7, y + 40 + R() * 20, W + 20, y + R() * 26); g.stroke(); } // תנועת המברשת
  for (let i = 0; i < 170; i++) spot(g, R() * W, R() * H, 14 + R() * 34, '255,255,255', 0.25 + R() * 0.4); // ענני קצף
  for (let i = 0; i < 900; i++) { const r = 2 + R() ** 2.4 * 17, x = R() * W, y = R() * H; g.strokeStyle = `rgba(${R() < 0.5 ? '104,158,194' : '255,255,255'},${0.5 + R() * 0.4})`; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, r, 0, PI2); g.stroke(); if (r > 4) { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.2, 0, PI2); g.fill(); } } // בועות, עם ברק קטן
  for (let i = 0; i < 26; i++) { const x = R() * W, y = H * 0.25 + R() * H * 0.6, l = 40 + R() * 110; const q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(255,255,255,.85)'); g.strokeStyle = q; g.lineWidth = 3 + R() * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + R() * 4 - 2, y + l); g.stroke(); } // נזילות
  return c;
}
/** at(i) → { x, y (מרכז), z } · w, h — גודל השמשה הנראית */
export function createPanes(R, n, at, w, h) {
  const list = [], mats = [], mat = (cv) => {
    const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const q = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }); q.fog = false; q.name = 'rooms-wash'; expMat(q, R.U); mats.push(q); return q;
  }, mk = (q, order, flip) => {
    const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), q), u = me.geometry.attributes.uv; if (flip) for (let k = 0; k < 4; k++) u.setX(k, 1 - u.getX(k)); me.renderOrder = order; me.name = 'rooms-wash'; me.frustumCulled = false; return me;
  }, dirt = [1, 2, 3].map((s) => mat(paintDirt(s))), foam = [1, 2].map((s) => mat(paintFoam(s))); // שלושה ציורי לכלוך ושני קצפים, ובהיפוך — כל שמשה נראית אחרת
  const band = (me, base, a, b) => { // הרצועה a..b מהגובה: הרשת וה-UV יחד
    me.visible = b - a > 0.004; if (!me.visible) return; const p = me.geometry.attributes.position, u = me.geometry.attributes.uv;
    for (let k = 0; k < 4; k++) { const v = k < 2 ? b : a; p.setY(k, base + (v - 0.5) * h); u.setY(k, v); } p.needsUpdate = u.needsUpdate = true;
  };
  for (let i = 0; i < n; i++) { const q = at(i), d = mk(dirt[i % 3], 5, i > 2), f = mk(foam[i % 2], 6, i % 4 > 1); R.add(d, { x: q.x, y: q.y, z: q.z, yaw: 0, storey: q.storey }); R.add(f, { x: q.x, y: q.y, z: q.z + 0.02, yaw: 0, storey: q.storey }); band(f, 0, 0, 0); list.push({ d, f }); }
  return {
    dirt: (i, a, b) => band(list[i].d, 0, a, b), foam: (i, a, b) => band(list[i].f, 0, a, b),
    dispose() { for (const q of list) for (const me of [q.d, q.f]) { me.removeFromParent(); me.geometry.dispose(); } for (const q of mats) { q.map.dispose(); q.dispose(); } list.length = 0; },
  };
}
