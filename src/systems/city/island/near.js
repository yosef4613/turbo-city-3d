// הגרסה הקרובה של אי הדקל והגשר — נטענת בייבוא דינמי כשמתקרבים (index.js), ונבנית במנות קטנות דרך ctx.defer.
// חומרים: רק אלה של העיר (mats.ground, mats.facade) — אין תוכניות שיידר חדשות באמצע נסיעה.
import * as THREE from 'three';
import { Geo } from '../geo.js';
import { PALM, PALM_RAMP } from '../../../shared/palm.js';
import { groundSteps } from './ground.js';
import { bridgeSteps } from './bridge.js';
import { villaJobs } from './villas.js';
import { lightJobs } from './light.js'; // פנס המפרץ
import { resortJobs } from './resort.js'; // המלון, המרינה והשער
import { build as buildRamp } from './ramp.js';
import { MOOR, moorPart } from '../../../shared/moorings.js'; // r6-moored
import { westGround, westProps } from './west.js'; // הרחבה המערבית: מסלול הנחיתה ומרפסת התצפית

const VIS = { high: 800, medium: 620, low: 420 }; // פרטים קטנים (villas וכו') — מרחק התצוגה של גוש
const SHADOW_D = 220; // מ' — מעבר לזה גוש לא מטיל צל

export function createNear({ root, world, env, ctx, D, plan }) {
  const mats = env.mats;
  const chunks = []; // { mesh, x, z, r, far }
  const jobs = [];
  let dead = false, left = 0;
  // job: { name, x, z, r, mat, shadow, fn(g) — מחולל או פונקציה שממלאת Geo }
  const add = (j) => { jobs.push(j); left++; };
  add({ name: 'ground', x: PALM.C[0], z: PALM.C[1], r: 1e9, mat: mats.ground, fn: (g) => groundSteps(g, {}) });
  add({ name: 'ramp', x: PALM_RAMP.x, z: PALM_RAMP.z, r: 12, mat: mats.facade, shadow: true, vis: 620, fn: buildRamp });
  add({ name: 'west', x: PALM_RAMP.x, z: PALM_RAMP.z, r: 95, mat: mats.ground, fn: westGround });
  add({ name: 'westprops', x: PALM_RAMP.x, z: PALM_RAMP.z, r: 95, mat: mats.facade, shadow: true, fn: westProps });
  // הגשר בשלושה גושים: ב-low גוש רחוק נמזג לאובך של טווח הראייה — שם נשארת הצללית הרחוקה (far.js), שלא דועכת
  if (D) for (const range of [[0, 0.36], [0.36, 0.64], [0.64, 1]]) {
    const c = D.at((D.L * (range[0] + range[1])) / 2);
    add({ name: 'bridge' + range[0], x: c.x, z: c.z, r: (D.L * (range[1] - range[0])) / 2, mat: mats.facade, shadow: true, vis: 620, fn: (g) => bridgeSteps(g, D, { range, water: (x, z) => ctx.api('world').isWater(x, z), H: env.H }) });
  }
  for (const j of villaJobs({ env, plan, mats, ctx })) add(j);

  for (const j of [...resortJobs(mats), ...lightJobs(mats)]) add(j); // פנס המפרץ, המלון, המרינה

  function* build(j) {
    const g = new Geo(4096);
    const it = j.fn(g);
    if (it && typeof it.next === 'function') yield* it;
    if (!g.count) return;
    yield;
    const geo = yield* g.buildSteps();
    yield;
    const m = new THREE.Mesh(geo, j.mat);
    m.name = 'city-island-' + j.name + (j.mat === mats.ground ? '-ground' : '');
    if (j.parts) for (const [id, a, b] of j.parts) moorPart(id, 'near', geo, a, b);
    m.matrixAutoUpdate = false;
    m.receiveShadow = true; m.castShadow = !!j.shadow;
    m.userData.tcShadowSet = true;
    root.add(m);
    chunks.push({ mesh: m, x: j.x, z: j.z, r: j.r, vis: j.vis || 0, shadow: !!j.shadow, parts: j.parts });
  }
  let cur = null;
  const work = (deadline) => {
    if (dead) return false;
    while (true) {
      if (!cur) { const j = jobs.shift(); if (!j) return false; cur = build(j); }
      let r;
      try { r = cur.next(); } catch (e) { ctx.warn('אי הדקל: ' + (e && e.message)); r = { done: true }; }
      if (r.done) { cur = null; left--; }
      if (performance.now() >= deadline) return true;
    }
  };
  ctx.defer(work, { key: 'island-near', maxWaitMs: 400 });

  return {
    stats: () => ({ chunks: chunks.length, left, tris: chunks.reduce((n, c) => n + c.mesh.geometry.attributes.position.count / 3, 0) }),
    ready: () => left === 0,
    frame(night, t, cp, q) {
      const v = VIS[q] || VIS.high;
      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i];
        if (c.r > 1e8) { c.mesh.visible = true; continue; }
        const d = Math.hypot(cp.x - c.x, cp.z - c.z) - c.r;
        c.mesh.visible = d < Math.max(v, c.vis);
        if (c.shadow) c.mesh.castShadow = d < SHADOW_D; // גוש רחוק לא נכנס למעברי הצל (ב-high — עוד קריאה לכל שכבת צל)
      }
    },
    dispose() {
      dead = true;
      for (const c of chunks) { root.remove(c.mesh); c.mesh.geometry.dispose(); if (c.parts) for (const p of c.parts) { const s = MOOR.get(p[0]); if (s) s.parts.delete('near'); } }
      chunks.length = 0;
    },
  };
}
