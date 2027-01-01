// דלת הכבודה בחזית הרחבה, מבחוץ (x 1698). בפנים: baghall/. נטען עם העיר, ולכן קטן ובקובץ נפרד.
import * as THREE from 'three';
import { DOORS as D } from '../../../../shared/bag_hall.js';

// ---------- הדלת מבחוץ, בחזית הרחבה ----------
/** createRampDoor({ x, z, y }) — משקוף, חלל כהה, שלט, ותריס שנגלל. set(a) — 0..1 */
export function createRampDoor({ x, y, z }) {
  const g = new THREE.Group(), w = D.apron.w, h = D.apron.h, own = [], P = [], C = [], N = [], K = new THREE.Color(); g.name = 'terminal-bag-door'; g.position.set(x, y, z);
  const box = (bw, bh, bd, px, py, pz, c) => { const q = new THREE.BoxGeometry(bw, bh, bd).translate(px, py, pz).toNonIndexed(); K.set(c); for (let i = 0; i < q.attributes.position.count; i++) C.push(K.r, K.g, K.b); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); q.dispose(); };
  box(w, h, 0.05, 0, h / 2, 0.12, '#20262b'); box(w, 0.02, 0.06, 0, h * 0.74, 0.16, '#f4efda'); for (const e of [-1, 1]) { for (let i = 0; i < 7; i++) box(0.34, h / 7, 0.34, e * (w / 2 + 0.17), h / 7 * (i + 0.5), 0.2, i % 2 ? '#e2ae22' : '#1a1c1f'); box(0.24, 1.1, 0.24, e * (w / 2 + 0.75), 0.55, 1.1, '#e2ae22'); } box(w + 0.68, 0.4, 0.4, 0, h + 0.2, 0.2, '#1a1c1f'); box(w + 1.2, 0.1, 1.5, 0, h + 1.5, 0.8, '#dfe5e8');
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 }), frame = new THREE.Mesh(geo, mat), sg = new THREE.BoxGeometry(w, h, 0.06), q = sg.attributes.position, col = [];
  for (let i = 0; i < q.count; i++) { K.set('#99a2a8'); col.push(K.r, K.g, K.b); } sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const shut = new THREE.Mesh(sg, mat);
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 64; const c2 = cv.getContext('2d'); c2.fillStyle = '#10222e'; c2.fillRect(0, 0, 384, 64); c2.fillStyle = '#e2ae22'; c2.fillRect(0, 56, 384, 8); c2.fillStyle = '#fff6dc'; c2.direction = 'rtl'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.font = '900 38px "Rubik","Assistant","Heebo",Arial,sans-serif'; c2.fillText('מיון מזוודות · כבודה', 192, 30);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const sm = new THREE.MeshBasicMaterial({ map: tex }), sp = new THREE.PlaneGeometry(5.4, 0.9), sign = new THREE.Mesh(sp, sm); sign.position.set(0, h + 0.92, 0.3); g.add(frame, shut, sign); own.push(geo, mat, sg, sm, sp, tex);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.userData.shadow = false; o.userData.tcShadowSet = true; } });
  let a = -1; const api = { group: g, set(v) { if (Math.abs(v - a) < 1e-3) return; a = v; const s = Math.max(0.02, 1 - v); shut.scale.y = s; shut.position.set(0, h - h * s / 2, 0.2); }, dispose() { for (const o of own) o.dispose(); } }; api.set(0); return api;
}
