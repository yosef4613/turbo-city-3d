// כלים משותפים לפרקים 1–2 (מכונה 65): מכסה מנוע פתוח, דמויות, וחפצים שמצוירים בקוד.
import * as THREE from 'three';
import { box, cyl, mat, beam, groundY } from '../jobs/fx.js';

export const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const fwdX = (h) => Math.sin(h), fwdZ = (h) => -Math.cos(h);
export const headingOf = (dx, dz) => Math.atan2(dx, -dz);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export function npcOf(E) { try { const N = E.api('npc'); return N && typeof N.get === 'function' ? N : null; } catch { return null; } }
export const player = (E) => E.api('player');
export function specOf(E, vid) { const V = E.api('vehicles'); const v = vid && V.get(vid); return (v && V.spec && V.spec(v.type)) || { len: 4.8, w: 1.85 }; }

// מצב סרט: בלי מפה ומחוונים, הכתוביות נשארות (כמו cutscene ב-ui)
export function cine(on) {
  const u = typeof document === 'undefined' ? null : document.querySelector('.tcui');
  if (!u) return;
  if (!document.getElementById('tc-cine')) { const c = document.createElement('style'); c.id = 'tc-cine'; c.textContent = '.tcui[data-hud="cine"] .helpl>:not(.helpscr){opacity:0!important}'; document.head.appendChild(c); }
  u.dataset.hud = on ? 'cine' : '';
}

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

// המרכב המצויר של הרכב: הצבע, וקו המכסה האמיתי שלו — מהחרטום עד השמשה (קרניים מלמעלה על הרשת, פעם אחת)
export function shellOf(obj) {
  let r = null;
  if (obj) obj.traverse((o) => { const m = o.material; if (!r && o.isMesh && m && m.color && m.userData && m.userData.U && m.userData.U.uDentP) r = o; });
  return r;
}
export function hoodLine(shell, front) {
  const def = { y0: 0.78, z0: front + 0.18, y1: 0.95, len: 1.15 };
  if (!shell) return def;
  // גובה המרכב ב-20 נקודות לאורך המכסה, על שני קווי x — במעבר אחד על המשולשים (קודם: 40 קרניים על כל המרכב, ‎~20 מ"ש בתחילת השלב)
  const N = 20, z0 = front + 0.12, dz = 0.09, xs = [0, 0.35], Y = new Float64Array(N).fill(-Infinity);
  const g = shell.geometry, pa = g.attributes.position, ix = g.index, end = Math.min((ix || pa).count, g.drawRange.start + g.drawRange.count), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], [A, B, C] = v;
  for (let t = g.drawRange.start; t + 2 < end; t += 3) {
    for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pa, ix ? ix.getX(t + k) : t + k);
    const x0 = Math.min(A.x, B.x, C.x), x1 = Math.max(A.x, B.x, C.x), za = Math.min(A.z, B.z, C.z), zb = Math.max(A.z, B.z, C.z), D = (B.z - C.z) * (A.x - C.x) + (C.x - B.x) * (A.z - C.z);
    if (!D || x1 < 0 || x0 > 0.35 || zb < z0 || za > z0 + dz * (N - 1)) continue;
    for (const x of xs) if (x >= x0 && x <= x1) for (let i = Math.max(0, Math.ceil((za - z0) / dz)); i < N && z0 + i * dz <= zb; i++) {
      const z = z0 + i * dz, a = ((B.z - C.z) * (x - C.x) + (C.x - B.x) * (z - C.z)) / D, b = ((C.z - A.z) * (x - C.x) + (A.x - C.x) * (z - C.z)) / D;
      if (a >= 0 && b >= 0 && a + b <= 1) { const y = a * A.y + b * B.y + (1 - a - b) * C.y; if (y > Y[i] && y < 4) Y[i] = y; }
    }
  }
  const top = (i) => (Y[i] > -Infinity ? Y[i] : null);
  const P = [];
  for (let i = 0; i < 20; i++) { const z = z0 + i * dz, y = top(i); if (y == null) continue; const q = P[P.length - 1]; if (P.length > 6 && q && y - q.y > 0.045) break; P.push({ z, y }); }
  if (P.length < 7) return def;
  const a = P[1], b = P[P.length - 1], len = clamp(b.z - a.z, 0.7, 1.55);
  let lift = 0; // המכסה קמור: מרימים את הקו כך שהמרכב לא יבצבץ
  const at = (z) => a.y + ((b.y - a.y) * (z - a.z)) / (b.z - a.z);
  for (const q of P) if (q.z >= a.z && q.z <= a.z + len) lift = Math.max(lift, q.y - at(q.z));
  return { y0: a.y + lift, z0: a.z, y1: at(a.z + len) + lift, len };
}

// מכסה מנוע פתוח מעל המודל של הרכב: המכסה מורם, ומתחתיו תא המנוע. מחזיר { set(k), dispose }
export function openHood(E, vid, color) {
  const V = E.api('vehicles');
  const obj = V.object3d ? V.object3d(vid) : null;
  const sp = specOf(E, vid);
  if (!obj) return null;
  const W = sp.w || 1.85, shell = shellOf(obj), H = hoodLine(shell, -(sp.len || 4.8) / 2);
  const w = W * 0.76, l = Math.hypot(H.len, H.y1 - H.y0);
  const g = new THREE.Group(), bay = new THREE.Group(); // g יושב על קו המכסה האמיתי של הרכב: z=0 בחרטום, z=l ליד השמשה
  g.name = 'story-hood';
  g.position.set(0, H.y0, H.z0); g.rotation.x = -Math.atan2(H.y1 - H.y0, H.len);
  const dark = mat('#0e1012', { r: 0.95 }), steel = mat('#8c9096', { m: 0.8, r: 0.35 }), red = mat('#a8322a', { r: 0.5 }), rub = mat('#23262a', { r: 0.8 });
  const put = (p, o, x, y, z) => { o.position.set(x, y, z); p.add(o); return o; };
  put(bay, box(w, 0.03, l, dark), 0, 0.012, l / 2);
  for (const q of [-1, 1]) put(bay, box(0.035, 0.05, l, rub), (q * w) / 2, 0.02, l / 2);
  put(bay, box(w, 0.05, 0.04, rub), 0, 0.02, 0.02);
  put(bay, box(w * 0.42, 0.1, l * 0.5, steel), 0, 0.07, l * 0.5);
  put(bay, box(w * 0.24, 0.05, l * 0.42, red), 0, 0.14, l * 0.5);
  for (let i = 0; i < 4; i++) put(bay, cyl(0.022, 0.07, rub), -w * 0.16, 0.14, l * (0.34 + i * 0.11));
  put(bay, box(0.2, 0.13, 0.17, rub), w * 0.37, 0.08, l - 0.17); put(bay, box(0.2, 0.02, 0.17, red), w * 0.37, 0.15, l - 0.17);
  const hose = put(bay, cyl(0.03, l * 0.62, rub), -w * 0.34, 0.07, l * 0.45); hose.rotation.x = Math.PI / 2;
  put(bay, cyl(0.04, 0.05, steel), -w * 0.34, 0.07, l * 0.2).rotation.x = Math.PI / 2; // החבק שמהדקים
  g.add(bay);
  const piv = new THREE.Group(); piv.position.set(0, 0.03, l); g.add(piv); // הציר ליד השמשה; נפתח כלפי מעלה
  put(piv, box(W * 0.8, 0.03, l, mat(shell ? '#' + shell.material.color.getHexString() : color || '#2f6fb0', { m: 0.35, r: 0.4 })), 0, 0.012, -l / 2);
  put(piv, box(W * 0.7, 0.02, l * 0.86, mat('#2b2e33', { r: 0.95 })), 0, -0.012, -l / 2);
  const rod = cyl(0.011, 1, steel); beam(rod, { x: w * 0.44, y: 0.02, z: l * 0.42 }, { x: w * 0.44, y: 0.03 + Math.sin(1.05) * l * 0.5, z: l - Math.cos(1.05) * l * 0.5 }, 0.011); g.add(rod);
  obj.add(g);
  const set = (k) => { piv.rotation.x = 1.05 * smooth(k); bay.visible = k > 0.05; rod.visible = k > 0.97; g.visible = k > 0.01; };
  set(0);
  return { group: g, set, dispose() { g.removeFromParent(); } };
}

export { groundY };
