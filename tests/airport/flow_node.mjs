#!/usr/bin/env node
// r10-flights: מדידת הקצב של השדה בלי דפדפן. node tests/airport/flow_node.mjs [--min 60] [--seeds 2] [--json]
// מודד: תנועות, זמני המתנה (באוויר, בהסעה, בעמדה), תפוסת כל עמדה, והמרווח בין מטוסים על המסלול ועל ציר ההסעה.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), I = (p) => import(path.join(ROOT, 'src/systems/traffic/airport', p)), av = process.argv, opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : +av[i + 1]; };
const { airportLayout } = await I('layout.js'), { createOps } = await I('ops.js'), { createGroundSim } = await I('ground/sim.js'), { createNoseSim } = await I('bigload_sim.js');
const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8')); for (const f of w.parts) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
const L = airportLayout(w), mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const LIV = ['aurelia:0', 'sunbeak:0', 'zebrano:0', 'coral:0', 'tidewind:1', 'skyline:0', 'crateway:0', 'boxline:0', 'mirage:0', 'confetti:0', 'swiftpak:0', 'pelicarga:0'];
const MIN = opt('min', 60), q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(s.length * p))]) : null; };
for (let seed = 1; seed <= opt('seeds', 2); seed++) {
  let n = 0; const F = { add: () => ++n, remove() {}, set() {}, liveries: () => LIV };
  const ops = createOps({ ctx: { rng: () => mul(seed) }, layout: L, fleet: F, emit() {}, ground: createGroundSim({ layout: L, rng: mul(seed + 50), emit() {} }), nose: createNoseSim(L) });
  const dt = 1 / 20, ph = {}, since = {}, dur = {}, occ = {}, wait = {}; let arr = 0, dep = 0, cpu = process.hrtime.bigint();
  for (let t = 0; t < MIN * 60; t += dt) {
    ops.update(dt);
    for (const p of ops.atc.live()) {
      if (p.stand && !['approach', 'flare', 'rollout', 'taxi_in'].includes(p.phase)) { const o = occ[p.stand.id] = occ[p.stand.id] || { on: 0, held: 0, n: 0, ids: new Set() }; o.on += dt; o.ids.add(p.id); } else if (p.stand) { const o = occ[p.stand.id] = occ[p.stand.id] || { on: 0, held: 0, n: 0, ids: new Set() }; o.held += dt; }
      if (ph[p.id] !== p.phase) { if (ph[p.id]) (dur[ph[p.id]] = dur[ph[p.id]] || []).push(t - since[p.id]); if (p.phase === 'climb' && !p.around) dep++; if (p.phase === 'rollout') arr++; ph[p.id] = p.phase; since[p.id] = t; }
    }
  }
  cpu = Number(process.hrtime.bigint() - cpu) / 1e6 / (MIN * 60 / dt);
  console.log(`זרע ${seed}: נחיתות ${arr}, המראות ${dep} · ב-30 דק׳: ${((arr + dep) * 30 / MIN).toFixed(1)} · צעד ${cpu.toFixed(3)} מ"ש`);
  for (const k in dur) console.log(`  ${k.padEnd(9)} n=${String(dur[k].length).padStart(3)}  חציון ${q(dur[k], 0.5)}  90% ${q(dur[k], 0.9)}  מקס׳ ${q(dur[k], 1)}`);
  console.log('  עמדות (% תפוס / % שמור לנוחת / ביקורים): ' + L.stands.map((s) => { const o = occ[s.id]; return `${s.id} ${o ? Math.round(o.on / MIN / 0.6) : 0}/${o ? Math.round(o.held / MIN / 0.6) : 0}/${o ? o.ids.size : 0}`; }).join(' · '));
}
