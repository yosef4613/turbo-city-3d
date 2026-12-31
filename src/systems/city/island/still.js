// צילום של וילה אחת באי הדקל כשהאי לא טעון (משרד התיווך, inside/homes_menu.js): הקרקע והווילה הזו בלבד, באותם חומרים.
// נבנה רק כשמסך הבתים מבקש, ומשתחרר ביציאה מהמשרד. השכנים — מהצללית הרחוקה (far.js), שנדלקת רק לצילום.
import * as THREE from 'three';
import { Geo } from '../geo.js';
import { groundSteps } from './ground.js';
import { oneVilla } from './villas.js';

function mesh(mat, fn) {
  const g = new Geo(4096), it = fn(g); if (it && it.next) while (!it.next().done) { /* */ }
  const b = g.buildSteps(); let r = b.next(); while (!r.done) r = b.next();
  const m = new THREE.Mesh(r.value, mat); m.name = 'island-still'; m.matrixAutoUpdate = false; m.castShadow = false; m.receiveShadow = false; m.userData.tcShadowSet = true; return m;
}
export function createStill(mats, plan) {
  let ground = null; const lots = new Map();
  return {
    get(id) { ground ||= mesh(mats.ground, (g) => groundSteps(g, {})); if (!lots.has(id)) lots.set(id, mesh(mats.facade, (g) => oneVilla(g, plan, id))); return [ground, lots.get(id)]; },
    dispose() { for (const m of [ground, ...lots.values()]) if (m) { m.removeFromParent(); m.geometry.dispose(); } ground = null; lots.clear(); },
  };
}
