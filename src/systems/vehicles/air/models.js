// הדגמים (זמני — גוף פשוט; הדגמים המלאים בדרך). החוזה שהמודול הראשי משתמש בו:
// buildAircraft(info, { color }) → { group (הראשית על הקרקע מתחת למרכז, החרטום ב-‎-Z), paint (חומר הצבע: .color),
//   anim({ spool 0..1, dt, t, pitch, roll, yawR, thr, ground }) — רוטור/מדחף/הגאים, lights({ nav, strobe, landing, night, t }), cockpit(on) — מבט מבפנים, dispose() }
// SEATS[type] → { seat: {x, y, z}, eye: {x, y, z}, door: {x, z}, pass: [{x, y, z}…] } במערכת המקומית
import * as THREE from 'three';
import { SEATS_SHOP, buildShop } from './models_shop.js'; // r5-air-shop

export const SEATS = {
  heli_light: { seat: { x: 0.36, y: 0.62, z: -1.0 }, eye: { x: 0.36, y: 1.72, z: -0.95 }, door: { x: 1.75, z: -0.9 } },
  plane_light: { seat: { x: -0.3, y: 0.62, z: -0.35 }, eye: { x: -0.3, y: 1.72, z: -0.3 }, door: { x: -1.9, z: 0.5 } },
  ...SEATS_SHOP,
};

export function buildAircraft(info, { color, accent, logo }) {
  const shop = buildShop(info, { color, accent, logo }); if (shop) return shop;
  const group = new THREE.Group(), own = [];
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.2 }), dark = new THREE.MeshStandardMaterial({ color: '#22272c', roughness: 0.7 }), glass = new THREE.MeshStandardMaterial({ color: '#7fb4c8', roughness: 0.1, transparent: true, opacity: 0.45 });
  own.push(paint, dark, glass);
  const box = (m, w, h, l, x, y, z, p = group) => { const g = new THREE.BoxGeometry(w, h, l); own.push(g); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  let spin = null, tail = null;
  if (info.air === 'heli') {
    box(paint, 1.3, 1.0, 2.6, 0, 1.0, -0.2); box(glass, 1.25, 0.8, 1.8, 0, 1.75, -0.7); box(paint, 0.25, 0.3, 5, 0, 1.7, 3.4); box(paint, 0.08, 1.3, 0.6, 0, 2.0, 5.8);
    for (const s of [-1, 1]) box(dark, 0.08, 0.08, 3, s * 1.05, 0.05, -0.2);
    spin = new THREE.Group(); spin.position.set(0, 3.1, 0); group.add(spin); box(dark, 10, 0.04, 0.25, 0, 0, 0, spin);
    tail = new THREE.Group(); tail.position.set(-0.2, 1.8, 5.8); group.add(tail); box(dark, 0.03, 1.4, 0.12, 0, 0, 0, tail);
  } else {
    box(paint, 1.15, 1.1, 4.0, 0, 1.2, -1.2); box(glass, 1.1, 0.6, 1.8, 0, 1.95, -0.6); box(paint, 0.5, 0.6, 3.4, 0, 1.35, 2.5); box(paint, 11, 0.14, 1.5, 0, 2.3, -0.5); box(paint, 3.4, 0.08, 0.9, 0, 1.4, 4.0); box(paint, 0.1, 1.3, 1, 0, 2.0, 4.1);
    for (const [x, z] of [[0, -2.4], [-1.2, 0.3], [1.2, 0.3]]) box(dark, 0.15, 0.4, 0.4, x, 0.2, z);
    spin = new THREE.Group(); spin.position.set(0, 1.3, -3.3); group.add(spin); box(dark, 1.9, 0.14, 0.04, 0, 0, 0, spin);
  }
  return {
    group, paint,
    anim(s) { if (info.air === 'heli') { spin.rotation.y += s.spool * 30 * s.dt; tail.rotation.x += s.spool * 60 * s.dt; } else spin.rotation.z += s.spool * (20 + 40 * s.thr) * s.dt; },
    lights() {}, cockpit() {},
    dispose() { for (const o of own) o.dispose(); },
  };
}
