// כלים משותפים לפרקים 1–2 (מכונה 65): מכסה מנוע פתוח, דמויות, וחפצים שמצוירים בקוד.
import * as THREE from 'three';
import { box, cyl, mat, groundY } from '../jobs/fx.js';

export const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const fwdX = (h) => Math.sin(h), fwdZ = (h) => -Math.cos(h);
export const headingOf = (dx, dz) => Math.atan2(dx, -dz);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export function npcOf(E) { try { const N = E.api('npc'); return N && typeof N.get === 'function' ? N : null; } catch { return null; } }
export const player = (E) => E.api('player');
export function specOf(E, vid) { const V = E.api('vehicles'); const v = vid && V.get(vid); return (v && V.spec && V.spec(v.type)) || { len: 4.8, w: 1.85 }; }

// נקודה ביחס לרכב: ימינה / קדימה (מטרים)
export function carPoint(E, vid, right, fwd) {
  const v = E.api('vehicles').get(vid);
  if (!v) return null;
  const h = v.heading;
  return { x: v.x + Math.cos(h) * right + fwdX(h) * fwd, z: v.z + Math.sin(h) * right + fwdZ(h) * fwd, h };
}

// דמות שעומדת בנקודה ופונה אל יעד; כבר קיימת — הולכת לשם
export function standAt(E, id, x, z, face, look) {
  const N = npcOf(E);
  if (!N) return false;
  const h = face ? headingOf(face.x - x, face.z - z) : 0;
  const g = N.get(id);
  if (g && Math.hypot(g.x - x, g.z - z) < 30 && !g.rider) { if (Math.hypot(g.x - x, g.z - z) > 0.7) N.walkTo(id, x, z); return true; }
  return N.spawn(id, { x, z, heading: h, look });
}

// מכסה מנוע פתוח מעל המודל של הרכב: המכסה מורם, ומתחתיו תא המנוע. מחזיר { set(k), dispose }
export function openHood(E, vid, color) {
  const V = E.api('vehicles');
  const obj = V.object3d ? V.object3d(vid) : null;
  const sp = specOf(E, vid);
  if (!obj) return null;
  const L = sp.len || 4.8, W = sp.w || 1.85, d = sp.d || {};
  const y = (Number(d.nose) || 1.0) + 0.02, hl = clamp(Number(d.hood) || 1.3, 0.8, 1.6) * 0.86;
  const g = new THREE.Group();
  g.name = 'story-hood';
  const front = -L / 2 + 0.14; // המודל: קדימה = ‎-Z
  const dark = mat('#15171a', { r: 0.85 }), steel = mat('#8c9096', { m: 0.8, r: 0.35 }), red = mat('#a8322a', { r: 0.5 }), rub = mat('#23262a', { r: 0.8 });
  const bay = box(W * 0.76, 0.05, hl, dark); bay.position.set(0, y, front + hl / 2); g.add(bay);
  const eng = box(W * 0.36, 0.14, hl * 0.52, steel); eng.position.set(0, y + 0.08, front + hl * 0.5); g.add(eng);
  const cap = box(W * 0.2, 0.05, hl * 0.4, red); cap.position.set(0, y + 0.17, front + hl * 0.5); g.add(cap);
  const bat = box(0.22, 0.16, 0.18, rub); bat.position.set(W * 0.27, y + 0.09, front + hl * 0.72); g.add(bat);
  const hose = cyl(0.03, hl * 0.6, rub); hose.rotation.x = Math.PI / 2; hose.position.set(-W * 0.25, y + 0.1, front + hl * 0.45); g.add(hose);
  // הציר ליד השמשה; נפתח כלפי מעלה
  const piv = new THREE.Group(); piv.position.set(0, y + 0.02, front + hl); g.add(piv);
  const lid = box(W * 0.8, 0.045, hl, mat(color || '#2f6fb0', { m: 0.35, r: 0.4 })); lid.position.set(0, 0, -hl / 2); piv.add(lid);
  const rod = cyl(0.012, 0.62, steel); rod.position.set(W * 0.3, y + 0.32, front + hl * 0.62); rod.rotation.x = -0.35; g.add(rod);
  obj.add(g);
  const set = (k) => { piv.rotation.x = 1.05 * smooth(k); bay.visible = eng.visible = cap.visible = bat.visible = hose.visible = k > 0.08; rod.visible = k > 0.95; g.visible = k > 0.01; };
  set(0);
  return { group: g, set, dispose() { g.removeFromParent(); } };
}

export { groundY };
