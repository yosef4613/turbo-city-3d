#!/usr/bin/env node
// r10: טביעת אצבע של סימולציית הקרקע — כל מה שמצויר, הסטטיסטיקה והאירועים, כולל עבודת השחקן.
// node tests/airport/ground_trace.mjs [--min 40] [--seeds 3] → שורה לכל זרע. ריפקטור שלא משנה התנהגות = אותן שורות.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), I = (p) => import(path.join(ROOT, 'src/systems/traffic/airport', p)), opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : +process.argv[i + 1]; };
const { airportLayout } = await I('layout.js'), { createOps } = await I('ops.js'), { createGroundSim } = await I('ground/sim.js'), { createNoseSim } = await I('bigload_sim.js');
const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8')); for (const f of w.parts) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
const L = airportLayout(w), mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const num = (k, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v);
for (let seed = 1; seed <= opt('seeds', 3); seed++) {
  const H = createHash('sha1'); let n = 0, ev = 0, job = null, tj = 0, jobs = 0;
  const F = { add: () => ++n, remove() {}, set() {}, liveries: () => ['aurelia:0', 'sunbeak:0', 'zebrano:0', 'coral:0', 'tidewind:1', 'skyline:0'] };
  const g = createGroundSim({ layout: L, rng: mul(seed + 50), emit(t, p) { ev++; H.update(t + JSON.stringify(p, num)); } });
  const ops = createOps({ ctx: { rng: () => mul(seed) }, layout: L, fleet: F, emit() {}, ground: g, nose: createNoseSim(L) }), dt = 1 / 20;
  for (let i = 0; i < opt('min', 40) * 1200; i++) {
    ops.update(dt);
    if (i % 6000 === 3000) { job = g.job.claim(['fuel', 'bags', 'push'][(i / 6000 | 0) % 3], i % 12000 > 6000 ? { now: true } : undefined); tj = 0; if (job) jobs++; H.update(JSON.stringify(job, num)); }
    if (job) { tj += dt; const a = g.job.active(), T = a ? a.target : job.target, r = g.job.step({ x: T.x, z: T.z, h: T.h, v: 0 }, dt); if (i % 20 === 0) H.update(JSON.stringify(r, num)); if (!r || tj > 200 || r.phase === 'done' || r.phase === 'lost') { g.job.release(); job = null; } }
    if (i % 10) continue;
    g.visit((t, o) => H.update(t + JSON.stringify(t === 'veh' ? { ...o, v: 0 } : o, num)));
    if (i % 100 === 0) H.update(JSON.stringify([g.snapshot(), g.counts(), g.audit(), g.debug()], num));
  }
  console.log(seed, H.digest('hex').slice(0, 16), 'events', ev, 'jobs', jobs, JSON.stringify(g.snapshot().stats));
}
