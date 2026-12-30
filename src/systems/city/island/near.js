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
import { MOOR } from '../../../shared/moorings.js'; // r6-moored
import { createBoatDraw, moorBoats } from './boatdraw.js'; // r7-villas
import { westGround, westProps } from './west.js'; // הרחבה המערבית: מסלול הנחיתה ומרפסת התצפית

const VIS = { high: 800, medium: 620, low: 420 }; // פרטים קטנים (villas וכו') — מרחק התצוגה של גוש
const SHADOW_D = 220; // מ' — מעבר לזה גוש לא מטיל צל
const BOAT_NEAR = 65; // מ' — קרוב מזה לסירה של הגוש: הסירות שלו בפרטים מלאים (r7-villas)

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
  const draw = createBoatDraw(ctx);
  for (const j of villaJobs({ env, plan, mats, ctx, draw })) add(j);

  for (const j of [...resortJobs(mats, draw), ...lightJobs(mats)]) add(j); // פנס המפרץ, המלון, המרינה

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
    if (j.parts) moorBoats(geo, j.parts);
    m.matrixAutoUpdate = false;
    m.receiveShadow = true; m.castShadow = !!j.shadow;
    m.userData.tcShadowSet = true;
    root.add(m);
    const c = { mesh: m, x: j.x, z: j.z, r: j.r, vis: j.vis || 0, shadow: !!j.shadow, parts: j.parts, lod: j.lod || null, close: null };
    if (c.lod) { // r7-villas: הצל של הסירות — מהצלליות הקלות, גם כשמקרוב מצוירות בפרטים מלאים
      pickRange(c, false);
      m.onBeforeShadow = () => geo.setDrawRange(0, c.lod.near);
      m.onAfterShadow = () => pickRange(c, c.close);
    }
    chunks.push(c);
  }
  // r7-villas: טווח הציור של גוש עם סירות — מרחוק [צלליות + גוש], מקרוב [גוש + פרטים]
  function pickRange(c, close) {
    c.close = close;
    if (close) c.mesh.geometry.setDrawRange(c.lod.far, Infinity); else c.mesh.geometry.setDrawRange(0, c.lod.near);
  }
  const isClose = (c, cp) => { const R = c.close ? BOAT_NEAR + 15 : BOAT_NEAR; for (const [x, z] of c.lod.at) if (Math.abs(cp.x - x) < R && Math.abs(cp.z - z) < R) return true; return false; };
  let cur = null;
  const work = (deadline) => {
    if (dead) return false;
    while (true) {
      if (!cur) {
        if (!jobs.length) return false;
        const k = jobs.findIndex((j) => !j.ready || j.ready()); // גוש שהסירות שלו עוד נבנות ב-Worker מחכה, והאחרים נבנים בינתיים
        if (k < 0) return true;
        cur = build(jobs.splice(k, 1)[0]);
      }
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
        if (c.lod && c.mesh.visible) { const close = isClose(c, cp); if (close !== c.close) pickRange(c, close); }
        if (c.shadow) c.mesh.castShadow = d < SHADOW_D; // גוש רחוק לא נכנס למעברי הצל (ב-high — עוד קריאה לכל שכבת צל)
      }
    },
    dispose() {
      dead = true;
      draw.dispose();
      for (const c of chunks) { root.remove(c.mesh); c.mesh.geometry.dispose(); if (c.parts) for (const p of c.parts) { const s = MOOR.get(p[0]); if (s) s.parts.delete(p[3]); } }
      chunks.length = 0;
    },
  };
}
