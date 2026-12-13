// הצד של העיר — זרועות המחסום של החניון: קורה אדום־לבן על ציר; נפתחת (מתרוממת) כשרכב השחקן קרוב, ונסגרת אחרי כמה שניות.
import * as THREE from 'three';
import { builder } from './cars.js';

/** barriers: [{x, y, z, dir}] — ציר הזרוע (עולם); dir ‎+1 — הזרוע נמתחת ל-‎+z (נתיב הנכנסים), ‎-1 — ל-‎-z (היוצאים) */
export function buildBarriers(barriers, opts = {}) {
  const group = new THREE.Group();
  group.name = 'landside-barriers';
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1 });
  const arms = [];
  const len = opts.len || 4.5, seg = 0.55;
  for (const b of barriers) {
    const bd = builder();
    for (let i = 0, z = 0; z < len - 1e-6; i++, z += seg) {
      const e = Math.min(len, z + seg), c = i % 2 ? [0.93, 0.93, 0.9] : [0.78, 0.19, 0.17];
      if (b.dir > 0) bd.box(-0.06, -0.06, z, 0.06, 0.06, e, c); else bd.box(-0.06, -0.06, -e, 0.06, 0.06, -z, c);   // תיבה דקה לאורך z (הציר בראשית)
    }
    const mesh = new THREE.Mesh(bd.build(), mat);
    mesh.position.set(b.x, b.y, b.z);
    mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.tcShadowSet = true;
    group.add(mesh);
    arms.push({ mesh, open: 0, dir: b.dir, x: b.x, z: b.z });
  }
  return {
    group,
    // קרוב — לוכסן שמיעה: מפעילים לפי מרחק מנקודת העניין (px,pz); מחזיר true כשהזוית השתנתה
    update(dt, px, pz) {
      let ch = false;
      for (const a of arms) {
        const near = Number.isFinite(px) && Math.hypot(px - a.x, pz - a.z) < 13 && (pz - a.z) * a.dir > -1;
        const target = near ? 1 : 0, prev = a.open;
        a.open += Math.max(-dt * 0.6, Math.min(dt * 1.4, target - a.open));
        if (a.open !== prev) { a.mesh.rotation.x = -a.dir * a.open * 1.4; ch = true; }
      }
      return ch;
    },
    state: () => arms.map((a) => Math.round(a.open * 100) / 100),
  };
}
