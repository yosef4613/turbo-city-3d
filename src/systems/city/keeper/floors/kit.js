// כלים משותפים לקומות: להראות ולהסתיר חפץ, תנועה חלקה, לוח מצויר שקוף, ופסיק אדים.
import * as THREE from 'three';
import { expMat } from '../../rooms/kit_signs.js';
/** show(R, 'id', on) — חפץ של K.prop: מוסתר לגמרי, גם מהבדיקה של "מה רואים" בערכה */
export const show = (R, id, on) => { const o = R.props[id]; if (o) o.hidden = !on, o.visible = !!on; return o; };
/** ease: מקרב ערך ליעד. k — מהירות */
export const ease = (v, to, dt, k = 6) => v + (to - v) * Math.min(1, dt * k);
/** תנועה של חפץ ליעד {x, y, z, yaw?, rx?, rz?} */
export function glide(o, p, dt, k = 7) { if (p.x != null) o.position.x = ease(o.position.x, p.x, dt, k); if (p.y != null) o.position.y = ease(o.position.y, p.y, dt, k); if (p.z != null) o.position.z = ease(o.position.z, p.z, dt, k); if (p.yaw != null) o.rotation.y = ease(o.rotation.y, -p.yaw, dt, k); if (p.rx != null) o.rotation.x = ease(o.rotation.x, p.rx, dt, k); if (p.rz != null) o.rotation.z = ease(o.rotation.z, p.rz, dt, k); }
/** לוח מצויר עם שקיפות על קיר או חפץ: at {x, y, z, yaw} (y — המרכז, מהרצפה). draw(g, w, h). מוחזר: { o, redraw(), opacity(v) } */
export function decal(R, own, w, h, px, draw, at, storey, o = {}) {
  const cv = document.createElement('canvas'); cv.width = px; cv.height = Math.round((px * h) / w); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending }); mat.fog = false; expMat(mat, R.U);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(Math.PI), mat); m.userData.shadow = false; m.userData.tcShadowSet = true; m.renderOrder = 6; R.add(m, { ...at, storey }); own.push(t, mat, m.geometry);
  const q = { o: m, mat, redraw() { const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; draw(g, cv.width, cv.height); t.needsUpdate = true; }, opacity(v) { mat.opacity = v; m.visible = v > 0.01; } }; q.redraw(); return q;
}
/** אדים / עשן: n פסיקים שעולים ונעלמים. puff(x, y, z, {rise, color}) ואז step(dt) */
export function puffs(R, own, storey, n = 8) {
  const L = Array.from({ length: n }, () => { const d = decal(R, own, 0.5, 0.5, 64, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(240,244,248,.75)'); q.addColorStop(1, 'rgba(240,244,248,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); }, { x: 0, y: -50, z: 0 }, storey); d.opacity(0); return { d, t: 9 }; }); let i = 0;
  return { puff(x, y, z, o = {}) { const p = L[i++ % n]; p.t = 0; p.x = x + (Math.random() - 0.5) * 0.12; p.z = z + (Math.random() - 0.5) * 0.12; p.y = y; p.rise = o.rise || 0.8; p.d.mat.color.set(o.color || '#ffffff'); }, step(dt, cam) { for (const p of L) { if (p.t > 1.6) continue; p.t += dt; const k = p.t / 1.6; p.d.o.position.set(p.x, p.y + p.rise * k, p.z); p.d.o.scale.setScalar(0.5 + k * 1.3); p.d.o.rotation.y = cam || 0; p.d.opacity(p.t > 1.6 ? 0 : 0.7 * (1 - k)); } } };
}
export const dispose = (own) => { for (const o of own.splice(0)) if (o && o.dispose) o.dispose(); };
export const FN = 'Rubik,"Arial Hebrew",Arial,sans-serif';
