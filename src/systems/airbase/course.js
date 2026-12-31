// מסלול המכשולים (r9-base): שערים לפי הסדר, שעון ומדליות. נכנסים לשער הזינוק בטנק — השעון מתחיל לבד.
import * as THREE from 'three';
import { makeMaterials } from '../city/materials.js';
import { Geo, createKit } from '../farm/site_kit.js';
import { FR } from './site.js';
export const GATES = [[1228, 275], [1285, 275], [1334, 275], [1382, 275], [1424, 276], [1448, 302], [1424, 330], [1372, 330], [1310, 330], [1262, 330], [1228, 352], [1238, 384], [1274, 385], [1326, 385], [1376, 385], [1440, 385]];
export const COURSE_MEDALS = [72, 88, 115]; // שניות: זהב, כסף, ארד
const R = 9;
export function createCourse({ H }) {
  const group = new THREE.Group(); group.name = 'airbase-course'; group.visible = false; let next = null, after = null, run = null, armed = true;
  const dirOf = (i) => { const a = GATES[Math.max(0, i - 1)], b = GATES[Math.min(GATES.length - 1, i + 1)]; return Math.atan2(b[0] - a[0], -(b[1] - a[1])); };
  function build() {
    if (next) return; const MATS = makeMaterials(), make = (c1, c2, glow) => { const g = new Geo(2048), k = createKit(() => 0, FR); k.g = g; for (const s of [-1, 1]) { k.box(s * 5.6, 0, 0, 0.9, 0.9, 0.4, '#8f8a7c'); k.cyl(s * 5.6, 0, 0, 0.11, 0.08, 5.2, 8, '#f1ede0'); k.box(s * (5.6 - 0.85), 0, 3.7, 1.6, 0.05, 1.3, c1, glow); k.box(s * (5.6 - 0.85), 0, 4.1, 1.62, 0.07, 0.5, c2, glow); } return new THREE.Mesh(g.build(), MATS.facade); };
    next = make('#f0b41e', '#c8312b', [9, 0, 3, 0]); after = make('#5f92b0', '#dfe7ea', undefined); for (const m of [next, after]) { m.castShadow = false; m.receiveShadow = false; m.userData.shadow = false; group.add(m); } place(0);
  }
  function put(m, i) { if (i >= GATES.length) { m.visible = false; return; } const [x, z] = GATES[i], h = dirOf(i); m.visible = true; m.position.set(x, Math.min(H(x + Math.cos(h) * 5.6, z + Math.sin(h) * 5.6), H(x - Math.cos(h) * 5.6, z - Math.sin(h) * 5.6)), z); m.rotation.y = -h; }
  function place(i) { if (!next) return; put(next, i); put(after, i + 1); }
  return {
    group, build, run: () => run, gate: () => GATES[run ? run.i : 0],
    stop() { run = null; armed = false; place(0); },
    /** p — מקום הטנק. מחזיר {start} / {gate} / {done, t} / {quit} / null */
    step(dt, p, inTank) {
      const d0 = Math.hypot(p.x - GATES[0][0], p.z - GATES[0][1]); if (!armed && d0 > 22) armed = true;
      if (!run) { if (inTank && armed && d0 < 7) { run = { i: 1, t: 0 }; place(1); return { start: true }; } return null; }
      run.t += dt; if (!inTank) { run.out = (run.out || 0) + dt; if (run.out > 1) { this.stop(); return { quit: true }; } } if (run.t > 400) { this.stop(); return { quit: true }; }
      const g = GATES[run.i]; if (Math.hypot(p.x - g[0], p.z - g[1]) < R) { run.i++; if (run.i >= GATES.length) { const t = run.t; this.stop(); return { done: true, t }; } place(run.i); return { gate: run.i - 1 }; } return null;
    },
  };
}
