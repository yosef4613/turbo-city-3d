// פנים — הדלת: כניסה ויציאה בהליכה דרך המודול המשותף src/core/walkdoor.js (מכונה 46; הכלל: BRIEF_V2_COMMON סעיף 6), ודלת זכוכית
// שנפתחת בחזית החנות ברחוב (רשת אחת, רק ליד הדלת הקרובה). כל עוד המודול לא מוזג — null, והמארח חוזר להנחיית F.
import * as THREE from 'three';
const mod = Object.values(import.meta.glob('../../../core/walkdoor.js', { eager: true }))[0];
export const walkDoor = (mod && (mod.walkDoor || mod.default)) || null;

/** דלת הרחוב: חדר כהה־חם מאחור ושתי כנפי זכוכית שזזות הצידה. show(d, y) · open(0..1) · hide() */
export function createStreetDoor(add) {
  const g = new THREE.Group(); g.name = 'inside-street-door'; g.visible = false;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.5), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); back.position.set(0, 1.27, 0.03);
  const box = new THREE.BoxGeometry(0.97, 2.5, 0.04), mat = new THREE.MeshStandardMaterial({ color: 0x33424c, roughness: 0.15, metalness: 0.3 });
  const L = new THREE.Mesh(box, mat), R = new THREE.Mesh(box, mat); for (const m of [L, R]) m.position.set(0, 1.27, 0.07);
  for (const m of [back, L, R]) { m.castShadow = false; m.userData.tcShadowSet = true; }
  g.add(back, L, R); add(g);
  const place = (k) => { L.position.x = -0.485 - 0.9 * k; R.position.x = 0.485 + 0.9 * k; };
  return { show(d, y) { g.position.set(d.x - d.nx * 1.02, y, d.z - d.nz * 1.02); g.rotation.y = Math.atan2(d.nx, d.nz); g.visible = true; place(0); }, open: place, hide() { g.visible = false; } };
}
/** מעבר קצר (עד 0.35 ש') במקום מסך: חושך רגעי */
export function quickFade() {
  const el = document.createElement('div'); el.dataset.terminalOverlay = '1';
  Object.assign(el.style, { position: 'fixed', inset: 0, zIndex: 60, background: '#0b0806', opacity: 0, transition: 'opacity .14s ease', pointerEvents: 'none' });
  document.body.appendChild(el); requestAnimationFrame(() => { el.style.opacity = 1; });
  return { progress() {}, close(ms = 0) { setTimeout(() => { el.style.opacity = 0; setTimeout(() => el.remove(), 170); }, ms); } };
}
