#!/usr/bin/env node
// כלי השירות עוצרים לפני השחקן, וממשיכים כשהוא זז; מי שעומד 20 שנ' — לא נועל את השדה.   node tests/airport/you_node.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), A = 'src/systems/traffic/airport/', I = (p) => import(path.join(ROOT, p));
const src = fs.readFileSync(path.join(ROOT, 'tests/airport/live60.mjs'), 'utf8');
const { airportLayout } = await I(A + 'layout.js'), { createOps } = await I(A + 'ops.js'), { createGroundSim } = await I(A + 'ground/sim.js'), { createNoseSim } = await I(A + 'bigload_sim.js'), { createParking } = await I(A + 'parking.js');
const { withPax } = await I(A + 'pax.js'), { createRngHub } = await I('src/core/rng.js');
const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8'));
for (const f of w.parts || []) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
const L = airportLayout(w), LIV = eval(src.match(/const LIV = (\[[^\]]+\])/)[1]);
const hub = createRngHub(3), ctx = { rng: (n) => hub('traffic:' + n), warn: (m) => { throw new Error(m); } }, emit = () => {}; let h = 0;
const fleet = { add: () => ++h, remove() {}, set() {}, liveries: () => LIV, brand: () => false };
const sim = createGroundSim({ layout: L, rng: ctx.rng('airport-ground'), emit }), V = []; const ground = withPax(sim, { emit });
const ops = createOps({ ctx, layout: L, fleet, emit, ground, nose: createNoseSim(L, { seed: 3, emit }), park: createParking({ ctx, layout: L, fleet }) });
const list = () => sim.debug().vehicles || sim.debug().v || sim.debug(), dt = 1 / 20; let t = 0; const step = (s) => { for (let k = 0; k < s / dt; k++) { ops.update(dt); t += dt; } };
const you = { ok: false, x: 0, y: L.ground, z: 0, h: 0, car: false }; sim.you(you); step(60);
let n = 0, stop = 0, go = 0, pass = 0, near = 1e9; const gaps = [];
const find = (id) => list().find((v) => v.id === id);
for (let tries = 0; tries < 400 && n < 24; tries++) {
  step(3); const c = list().filter((v) => v.v > 3 && !V.includes(v.id)); if (!c.length) continue; const v = c[0], x0 = v.x, z0 = v.z; V.push(v.id);
  // ישר לפניו 14 מ': מי שממשיך ישר יגיע אליו
  you.x = v.x + Math.sin(v.h) * 14; you.z = v.z - Math.cos(v.h) * 14; you.h = v.h; you.car = n % 2 === 1; you.ok = true; let min = 1e9, held = false;
  for (let k = 0; k < 12; k++) { step(0.5); const q = find(v.id); if (!q) break; const d = Math.hypot(q.x - you.x, q.z - you.z); min = Math.min(min, d); if (q.v < 0.05 && d < 12) held = true; }
  const q = find(v.id); if (!q || !held) { you.ok = false; continue; }   // פנה לפני השחקן, או שעצר ליעדו
  n++; stop++; gaps.push(+min.toFixed(1)); near = Math.min(near, min); const a = { x: q.x, z: q.z };
  if (n % 3 === 0) { step(24); const r = find(v.id); if (!r || Math.hypot(r.x - a.x, r.z - a.z) > 3) pass++; you.ok = false; } else { you.ok = false; step(6); const r = find(v.id); if (!r || Math.hypot(r.x - a.x, r.z - a.z) > 3) go++; }
}
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) process.exitCode = 1; };
ok(n >= 12, `כלים שנפגשו בשחקן: ${n}`); ok(near > 2, `המרחק הקטן ביותר ממרכז הכלי לשחקן: ${near.toFixed(1)} מ' (${gaps.join(' ')})`);
ok(go >= Math.floor(n * 2 / 3) * 0.8, `השחקן זז, והכלי המשיך: ${go} מתוך ${n - Math.floor(n / 3)}`); ok(pass >= Math.floor(n / 3) * 0.6, `השחקן נשאר, ואחרי 20 שנ' הכלי עבר: ${pass} מתוך ${Math.floor(n / 3)}`);
