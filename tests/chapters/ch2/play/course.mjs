#!/usr/bin/env node
// [סבב 7, סוכן A — פרק 2] ניתוח המסלולים (Node, בלי דפדפן): המירוץ של m06 (טיילת → כביש מקביל → מרינה) והמעגל של m08.
// לכל מירוץ: קו הזינוק, השערים (רדיוס 18 מ'), אורך, סוגי הכבישים לאורך הקו של היריב, ומה ה-GPS של המשחק (src/systems/ui/gps.js,
// A* מהשער הקודם לבא) מציע לעומת הקו של המירוץ — כמה הוא סוטה ממנו, והאם יש שער שה-GPS לא מוביל דרכו.
// שימוש: node tests/chapters/ch2/play/course.mjs [--json]
import { readJson, loadWorld, makeEnv } from '../../../missions/world_node.mjs';
import { buildCourse } from '../../../../src/systems/missions/routes.js';
import { runLengths, pointAlong } from '../../../../src/systems/missions/roadnet.js';

// mapdata בונה Path2D (דפדפן) — בצומת מספיק דמה
globalThis.Path2D = class { moveTo() {} lineTo() {} closePath() {} rect() {} arc() {} quadraticCurveTo() {} bezierCurveTo() {} addPath() {} };
const { buildMap } = await import('../../../../src/systems/ui/mapdata.js');
const { createGps } = await import('../../../../src/systems/ui/gps.js');

const world = loadWorld();
const env = makeEnv(world, readJson('data/activities/places.json').places);
const M = buildMap(world);
const gps = createGps(M);
const ch2 = readJson('data/story/missions_ch2.json').missions;
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const out = {};

function distToPath(path, x, z) {
  let bd = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / L2; t = Math.max(0, Math.min(1, t));
    bd = Math.min(bd, Math.hypot(ax + dx * t - x, az + dz * t - z));
  }
  return bd;
}

export function courses() {
  for (const [mid, sid] of [['m06', 'm06.s3'], ['m08', 'm08.s4']]) {
    const s = ch2.find((m) => m.id === mid).steps.find((x) => x.id === sid);
    const c = buildCourse(s.route, env, { laps: s.laps || 1 });
    const path = c.path;
    const lens = runLengths(path);
    // סוגי הכבישים לאורך הקו (כל 10 מ')
    const cls = {};
    let bridges = 0, offRoad = 0;
    const L = lens[lens.length - 1];
    for (let d = 0; d < L; d += 10) {
      const p = pointAlong(path, d);
      const q = env.net.nearest(p.x, p.z, { maxDist: 30 });
      const k = q ? (q.tag ? q.cls + '/' + q.tag : q.cls) : 'off';
      cls[k] = (cls[k] || 0) + 10;
      if (q && q.bridge) bridges += 10;
      if (!q || q.dist > 6) offRoad += 10;
      if (env.isWater(p.x, p.z)) cls.water = (cls.water || 0) + 10;
    }
    // GPS: מהשער הקודם (או מקו הזינוק) לשער הבא — כמה רחוק המסלול של ה-GPS מהקו של המירוץ
    const legs = [];
    let prev = c.start;
    c.checkpoints.forEach((cp, i) => {
      const r = gps.route({ x: prev.x, z: prev.z }, { x: cp.x, z: cp.z });
      let maxDev = 0, at = null;
      if (r && r.pts) for (const [x, z] of r.pts) { const d = distToPath(path, x, z); if (d > maxDev) { maxDev = d; at = [Math.round(x), Math.round(z)]; } }
      legs.push({ i: i + 1, cp: [Math.round(cp.x), Math.round(cp.z)], label: cp.label || '', straight: Math.round(D(prev, cp)), gpsLen: r ? Math.round(r.len) : null, maxDev: Math.round(maxDev), at, onRoad: r ? !r.straight : false });
      prev = cp;
    });
    out[mid] = { start: { x: Math.round(c.start.x), z: Math.round(c.start.z), heading: +c.start.heading.toFixed(2) }, length: c.length, loop: c.loop, gates: c.checkpoints.length, pathPts: path.length, classes: cls, bridges, offRoad, legs, path };
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  courses();
  if (process.argv.includes('--json')) console.log(JSON.stringify(out, (k, v) => (k === 'path' ? undefined : v), 1));
  else {
    for (const [mid, o] of Object.entries(out)) {
      console.log(`\n== ${mid}: זינוק ${o.start.x},${o.start.z} (כיוון ${o.start.heading}) · אורך ${o.length} מ' · ${o.gates} שערים · ${o.loop ? 'לולאה' : 'קו'}`);
      console.log('   כבישים לאורך הקו (מ\'):', JSON.stringify(o.classes), '· על גשר', o.bridges, '· רחוק מכביש >6 מ\':', o.offRoad);
      for (const l of o.legs) console.log(`   שער ${l.i} ${l.cp}${l.label ? ' «' + l.label + '»' : ''}: קו ישר ${l.straight} מ', GPS ${l.gpsLen} מ'${l.onRoad ? '' : ' (קו ישר!)'}, סטייה מקו המירוץ עד ${l.maxDev} מ'${l.maxDev > 25 ? ' ב-' + l.at : ''}`);
    }
  }
}
