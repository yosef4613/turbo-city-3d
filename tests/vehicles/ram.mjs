// פגיעה ברכב חונה — כמה הוא נדחף (Node, שנייה אחת; אותו קוד של physics.js ו-collide.js). node tests/vehicles/ram.mjs
import * as THREE from 'three';
import { mkInfo, TYPES } from '../../src/systems/vehicles/specs.js';
import { derive, initDyn, stepFull, headingOfQ } from '../../src/systems/vehicles/physics.js';
import { collidePair } from '../../src/systems/vehicles/collide.js';
import { flatGround, makeEnv } from './sim.mjs';
const mk = (t, x, z, heading, driver, E) => { const info = mkInfo(t); const v = { id: t + z, type: t, info, ph: derive(info, {}), p: new THREE.Vector3(), q: new THREE.Quaternion(), prevP: new THREE.Vector3(), prevQ: new THREE.Quaternion(), vel: new THREE.Vector3(), w: new THREE.Vector3(), controls: {}, driver, tier: 'full', heading, speed: 0, upg: {}, dents: [], damage: 0 }; initDyn(v, { x, z, heading }, E.ground); return v; };
let bad = 0;
// פוגע, חונה, כיוון החונה, קמ"ש, תזוזה סבירה (מ')
for (const [a, b, side, kmh, lo, hi] of [['sedan', 'hatch', Math.PI / 2, 50, 1.5, 6], ['sedan', 'hatch', 0, 50, 1.5, 6], ['truck', 'hatch', Math.PI / 2, 40, 4, 16], ['sedan', 'hatch', Math.PI / 2, 90, 6, 18], ['sedan', 'truck', Math.PI / 2, 50, 0.1, 1.5]]) {
  const E = makeEnv(flatGround()); const hits = []; E.hit = (v, k, o, dv) => hits.push(v.type + ':' + dv.toFixed(1));
  const A = mk(a, 0, 0, 0, 'ai', E), B = mk(b, 0, -8, side, 'none', E);
  A.vel.set(0, 0, -kmh / 3.6); A.speed = kmh / 3.6; const x0 = B.p.clone();
  for (let i = 0; i < 240; i++) { A.controls = { brake: hits.length ? 1 : 0 }; for (const v of [A, B]) { v.prevP.copy(v.p); stepFull(v, 1 / 60, E); v.heading = headingOfQ(v.q); } collidePair(A, B, E); }
  const d = B.p.distanceTo(x0), pass = d >= lo && d <= hi;
  if (!pass) bad++;
  console.log(`${pass ? '✓' : '✗'} ${a} → ${b} ${side ? 'מהצד' : 'מאחור'} ב-${kmh} קמ"ש: נדחף ${d.toFixed(2)} מ' (${lo}–${hi}), מכות ${hits.slice(0, 4).join(' ')}`);
}
process.exit(bad ? 1 : 0);
