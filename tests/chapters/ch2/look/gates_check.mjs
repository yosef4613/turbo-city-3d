#!/usr/bin/env node
// [סוכן D] שערי המירוץ של m06 (הטיילת) ו-m08 (מסלול המירוצים) — בלי דפדפן: כל שער על כביש? לא במים? לא בתוך בניין?
// רוחב השער (R=9 מ' בציור, markers3d.js) מול רוחב הכביש, ומרחק בין שערים. אותו חישוב כמו המנוע (routes.js buildCourse).
// שימוש: node tests/chapters/ch2/look/gates_check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { loadWorld, makeEnv, ROOT } from '../../../missions/world_node.mjs';
import { buildCourse } from '../../../../src/systems/missions/routes.js';

const w = loadWorld();
const env = makeEnv(w);
const ch2 = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/missions_ch2.json'), 'utf8'));
const polys = (w.buildings || []).map((b) => b.poly).filter((p) => Array.isArray(p) && p.length > 2);
const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const distPoly = (x, z, p) => { let m = Infinity; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, az] = p[j], [bx, bz] = p[i]; const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); m = Math.min(m, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return m; };
for (const [mid, sid] of [['m06', 'm06.s3'], ['m08', 'm08.s4']]) {
  const s = ch2.missions.find((m) => m.id === mid).steps.find((x) => x.id === sid);
  const c = buildCourse(s.route, env, { laps: s.laps || 1 });
  console.log(`\n${mid} — ${c.checkpoints.length} שערים, אורך ${c.length} מ', התחלה (${Math.round(c.start.x)},${Math.round(c.start.z)})`);
  let prev = c.start;
  for (const [i, cp] of c.checkpoints.entries()) {
    const near = env.net.nearest(cp.x, cp.z, { maxDist: 40 });
    const water = env.isWater(cp.x, cp.z) && env.heightAt(cp.x, cp.z) < -0.3;
    let inside = false, minB = Infinity;
    for (const p of polys) { if (Math.abs(p[0][0] - cp.x) > 200 || Math.abs(p[0][1] - cp.z) > 200) continue; if (inPoly(cp.x, cp.z, p)) inside = true; minB = Math.min(minB, distPoly(cp.x, cp.z, p)); }
    const gap = Math.round(Math.hypot(cp.x - prev.x, cp.z - prev.z));
    prev = cp;
    console.log(`  ${i + 1}. (${Math.round(cp.x)},${Math.round(cp.z)}) ${cp.label || ''} · כביש ${near ? Math.round(near.d ?? Math.hypot(near.x - cp.x, near.z - cp.z)) + 'מ׳ ' + (near.cls || '') : 'אין'} · ${water ? 'מים!' : ''}${inside ? 'בתוך בניין!' : ''} · בניין קרוב ${Math.round(minB)} מ׳ (קשת R=9) · מהקודם ${gap} מ׳`);
  }
}
