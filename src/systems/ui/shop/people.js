// יוסף בסטודיו: אותה דמות, אותו שלד ואותה תנוחת עמידה כמו במשחק, במראה אחר (wardrobe.js · lookOf). הרשת נבנית ב-Worker.
//   subject: { wear: מראה מלא, key: מחרוזת למטמון, focus: 'head' | 'body' | 'legs' | 'feet' | 'all' }
import * as THREE from 'three';
import { characterSteps } from '../../player/character.js';
import { createBody } from '../../player/body.js';
import { offload } from '../../../core/interior_offload.js';

// y — הגובה שבמרכז, d — המרחק, up — כמה המצלמה גבוהה ממנו, yaw — הפנייה הצידה
const FRAME = {
  head: { y: 1.62, d: 1.42, up: 0.03, yaw: 0.45, asp: 0.8 }, hat: { y: 1.67, d: 1.5, up: 0.05, yaw: 0.5, asp: 0.8 }, top: { y: 1.76, d: 1.2, up: 0.42, yaw: 0.6, asp: 0.8 }, body: { y: 1.31, d: 2.6, up: 0.06, yaw: 0.38, asp: 0.7 }, legs: { y: 0.56, d: 3, up: 0.28, yaw: 0.45 }, feet: { y: 0.1, d: 1.35, up: 0.42, yaw: 0.85, asp: 0.8 }, all: { y: 0.92, d: 5, up: 0.12, yaw: 0.35, asp: 0.52 },
};
const nap = () => new Promise((r) => setTimeout(r, 0));

export function createPeople(ctx) {
  const sync = !!(ctx.sync ?? ctx.test);
  async function make(q, s) {
    let geos = null; if (!sync) { try { geos = await offload('npc.geo', { look: q.wear, lods: ['y'] }); } catch { /* נבנה כאן */ } }
    const it = characterSteps(q.wear, geos); let r, t = performance.now(); do { r = it.next(); if (!sync && !r.done && performance.now() - t > 5) { await nap(); t = performance.now(); } } while (!r.done);
    const char = r.value, body = createBody(char), g = new THREE.Group(), F = FRAME[q.focus] || FRAME.all; char.setPhones(false); char.mesh.visible = true; char.mesh.frustumCulled = false; char.mesh.castShadow = char.mesh.receiveShadow = false; char.mesh.layers.set(0);
    for (const m of char.materials) { if (m.envMap !== s.env) { m.envMap = s.env; m.needsUpdate = true; } }
    body.S.key = 'foot'; for (let i = 0; i < 40; i++) { body.S.t = 1.3 + i / 60; body.run(1 / 60); } g.add(char.mesh); g.rotation.y = 0; const w = new THREE.Group(); g.rotation.y = Math.PI; w.add(g); w.updateMatrixWorld(true);
    return { obj: w, size: new THREE.Vector3(0.62, 1.86, 0.44), yaw: F.yaw, frame: F, tris: char.triangles, dispose() { w.removeFromParent(); for (const m of char.materials) m.envMap = null; char.dispose(); } };
  }
  return { make };
}
