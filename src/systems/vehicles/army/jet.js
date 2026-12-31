// מטוס הקרב: מה שמעבר לערכה המשותפת של air/models_shop.js — חופה על ציר, להבת מבער וסמל הבסיס על הזנבות.
import { HELI_ARMY } from './heli_model.js';
import * as THREE from 'three';
import { geom, bake } from '../air/models_shop_kit.js';
// (בלי ייבוא מ-materials או מ-mesh_car: הקובץ הזה בצרור aircraft, ומעגל עם הצרור של המשחק מרוקן את JETS_ARMY בשקט. חומר הלהבה מגיע מ-models.js)
import { drawEmblem } from './emblem.js';
import { jetParts, jetHex } from './jet_model.js';

export const JETS_ARMY = {
  heli_army: HELI_ARMY,
  plane_strike: {
    make: jetParts, hex: jetHex, glass: 0.5,
    seat: { seat: { x: 0, y: 1.6, z: -3.55 }, eye: { x: 0, y: 2.86, z: -3.42 }, door: { x: -2.4, z: -3.9 } },
    dials: { dials: { o: [0, 2.402, -4.65], tilt: -0.2, pos: [[-0.1, 0.055, 0.047], [-0.27, 0, 0.09], [-0.1, -0.055, 0.047], [0.12, 0, 0.09], [0.29, 0.055, 0.047], [0.29, -0.055, 0.047]], plane: true } },
  },
};
// להבת המבער: שני חרוטים מקוננים. aT — 0 בפייה, 1 בקצה; aL — 0 חיצוני, 1 ליבה (materials.js · flameMaterial)
function burner() {
  const P = [], T = [], Ly = [], I = [];
  for (const [layer, r, len, seg] of [[0, 0.5, 5.4, 14], [1, 0.27, 3.4, 10]]) { const n = 7, o = P.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, q = r * (1 - t) ** 0.8 * (0.75 + 0.5 * Math.sin(Math.min(1, t * 2.2 + 0.25) * Math.PI * 0.5)); for (let j = 0; j < seg; j++) { const a = (j / seg) * Math.PI * 2; P.push(Math.cos(a) * q, Math.sin(a) * q, t * len); T.push(t); Ly.push(layer); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = o + i * seg + j, b = o + i * seg + ((j + 1) % seg); I.push(a, a + seg, b, b, a + seg, b + seg); } }
  return { pos: new Float32Array(P), aT: new Float32Array(T), aL: new Float32Array(Ly), idx: new Uint16Array(I) };
}
/** הנתונים הנוספים (מערכים בלבד, עובר גם מ-Worker) */
export function extraData(m, colorOf) {
  if (!m.canopy) return null;
  return { glass: bake(m.canopy.glass, () => true), frame: bake(m.canopy.frame, () => true, colorOf), at: m.hinge, nozzle: m.nozzle, flame: burner() };
}
export function dressJet(api, X, { group, detailM, keep, D }) {
  const pivot = new THREE.Group(); pivot.position.set(...X.at); pivot.name = 'canopy';
  // כחול־זהוב כהה ושקוף; אותה תוכנית שיידר של זכוכית כלי הטיס
  const glassM = keep(new THREE.MeshStandardMaterial({ color: '#2a2412', roughness: 0.05, metalness: 0.45, transparent: true, opacity: 0.56 }));
  const mk = (d, m, name, cast) => { const o = new THREE.Mesh(keep(geom(d)), m); o.position.set(-X.at[0], -X.at[1], -X.at[2]); o.name = name; o.castShadow = cast; pivot.add(o); return o; };
  const glass = mk(X.glass, glassM, 'canopy-glass', false); glass.renderOrder = 2; mk(X.frame, detailM, 'canopy-frame', true); group.add(pivot);
  const fg = keep(new THREE.BufferGeometry()); fg.setAttribute('position', new THREE.BufferAttribute(X.flame.pos, 3)); fg.setAttribute('aT', new THREE.BufferAttribute(X.flame.aT, 1)); fg.setAttribute('aL', new THREE.BufferAttribute(X.flame.aL, 1)); fg.setIndex(new THREE.BufferAttribute(X.flame.idx, 1)); fg.computeBoundingSphere();
  const flame = new THREE.Mesh(fg, glassM); flame.position.set(...X.nozzle); flame.name = 'blur'; flame.userData.blur = true; flame.visible = false; flame.renderOrder = 5; group.add(flame);
  api.paint.roughness = 0.72; api.paint.metalness = 0.08; // צבע מט של מטוס קרב
  let open = 0, set = false, burn = 0, num = '07';
  const pose = () => { pivot.rotation.x = -open * 0.72; };
  const anim0 = api.anim, cock0 = api.cockpit, look0 = api.setLook, disp0 = api.dispose; let logo = null; group.traverse((o) => { if (o.userData.logo) logo = o; });
  function paintLogo() { if (!logo || !logo.material.map) return; const cv = logo.material.map.image, g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.save(); g.scale(cv.width / (cv.height * D.aspect), 1); const w = cv.height * D.aspect; drawEmblem(g, w * 0.3, cv.height * 0.46, cv.height * 0.42, { mono: '#b9bec0' }); g.fillStyle = '#b9bec0'; g.font = `900 ${cv.height * 0.5}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, w * 0.74, cv.height * 0.5); g.restore(); logo.material.map.needsUpdate = true; }
  Object.assign(api, {
    anim(s) { anim0(s); const dt = s.dt || 0;
      if (s.canopy != null) { const w = s.canopy; if (!set) { open = w; set = true; pose(); } else if (open !== w) { open += Math.max(-dt / 2.2, Math.min(dt / 2.2, w - open)); pose(); } }
      const b = s.burn ? 1 : 0; burn += (b - burn) * Math.min(1, dt * 5); const on = burn > 0.03 && flame.material !== glassM; if (flame.visible !== on) flame.visible = on; if (on) flame.scale.set(1, 1, 0.35 + 0.65 * burn); },
    cockpit(on) { cock0(on); glass.visible = !on; },
    setLook(l = {}) { look0({ ...l, logo: 'air' }); if (l.num) num = l.num; paintLogo(); },
    flameWith(m) { flame.material = m; },
    canopy: (k) => { open = k; set = true; pose(); }, dispose() { disp0(); },
  });
  api.setLook({}); pose(); return api;
}
