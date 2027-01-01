#!/usr/bin/env node
// r10-flights: מדידת הקצב של השדה בלי דפדפן. node tests/airport/flow_node.mjs [--min 60] [--seeds 2 | --seed 5] [--json]
// מודד: תנועות, זמני המתנה (באוויר, בהסעה, בעמדה), תפוסת כל עמדה, והמרווח בין מטוסים על המסלול ועל ציר ההסעה.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), I = (p) => import(path.join(ROOT, 'src/systems/traffic/airport', p)), av = process.argv, opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : +av[i + 1]; };
const { airportLayout, PLANE_INFO } = await I('layout.js'), { createOps } = await I('ops.js'), { createGroundSim } = await I('ground/sim.js'), { createNoseSim } = await I('bigload_sim.js');
const { ideal } = await import(path.join(ROOT, 'tests/airport/ideal_ground.mjs'));
const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8')); for (const f of w.parts) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
const L = airportLayout(w), mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
if (!PLANE_INFO['AC-BJ-01']) { PLANE_INFO['AC-BJ-01'] = { cls: 'A', L: 20.9, noseZ: -3, mainZ: 8.5, span: 20, H: 6, fw: 2.2, fh: 2.2, zb: 0.8, door: 0.2, he: '', vr: 58, vapp: 60, acc: 2.9, dec: 2.8 }; PLANE_INFO['AC-PR-01'] = { cls: 'A', L: 8.3, noseZ: -1.5, mainZ: 1.7, span: 11, H: 2.7, fw: 1.1, fh: 1.3, zb: 0.6, door: 0.3, he: '', vr: 30, vapp: 33, acc: 2, dec: 2.2, fixed: true }; }
const LIV = ['aurelia:0', 'sunbeak:0', 'zebrano:0', 'coral:0', 'tidewind:1', 'skyline:0', 'crateway:0', 'boxline:0', 'mirage:0', 'confetti:0', 'swiftpak:0', 'pelicarga:0'];
const MIN = opt('min', 60), q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(s.length * p))]) : null; };
for (let seed = opt('seed', 1); seed <= (av.includes('--seed') ? opt('seed', 1) : opt('seeds', 2)); seed++) {
  let n = 0; const F = { add: () => ++n, remove() {}, set() {}, liveries: () => LIV };
  const ops = createOps({ ctx: { rng: () => mul(seed) }, layout: L, fleet: F, emit() {}, ground: av.includes('--ideal') ? ideal() : createGroundSim({ layout: L, rng: mul(seed + 50), emit() {} }), nose: createNoseSim(L, { seed, emit() {} }) });
  const dt = 1 / 20, ph = {}, since = {}, dur = {}, occ = {}, wait = {}; let arr = 0, dep = 0, around = 0, cpu = process.hrtime.bigint();
  for (let t = 0; t < MIN * 60; t += dt) {
    ops.update(dt);
    for (const p of ops.atc.live()) {
      if (['taxi_out', 'hold', 'taxi_in'].includes(p.phase) && p.v < 0.5) { const k = (p.phase === 'taxi_in' ? 'in' : 'out') + p.id; wait[k] = (wait[k] || 0) + dt; }
      if (p.phase === 'climb' && p.around && ph[p.id] !== 'climb') around++;
      if (p.stand && !['approach', 'flare', 'rollout', 'taxi_in'].includes(p.phase)) { const o = occ[p.stand.id] = occ[p.stand.id] || { on: 0, held: 0, n: 0, ids: new Set() }; o.on += dt; o.ids.add(p.id); } else if (p.stand) { const o = occ[p.stand.id] = occ[p.stand.id] || { on: 0, held: 0, n: 0, ids: new Set() }; o.held += dt; }
      if (ph[p.id] !== p.phase) { if (ph[p.id]) (dur[ph[p.id]] = dur[ph[p.id]] || []).push(t - since[p.id]); if (p.phase === 'climb' && !p.around) dep++; if (p.phase === 'rollout') arr++; ph[p.id] = p.phase; since[p.id] = t; }
    }
  }
  cpu = Number(process.hrtime.bigint() - cpu) / 1e6 / (MIN * 60 / dt);
  console.log(`זרע ${seed}: נחיתות ${arr}, המראות ${dep} · ב-30 דק׳: ${((arr + dep) * 30 / MIN).toFixed(1)} · צעד ${cpu.toFixed(3)} מ"ש`);
  const W = (k) => Object.entries(wait).filter((e) => e[0].startsWith(k)).map((e) => e[1]);
  console.log(`  עמידה בהסעה (שנ', לכל מטוס): ליציאה 90% ${q(W('out'), 0.9)} מקס׳ ${q(W('out'), 1)} · לעמדה 90% ${q(W('in'), 0.9)} מקס׳ ${q(W('in'), 1)} · סיבובים נוספים ${around} · לחניון ${ops.moves ? ops.moves.stats.out : 0}, ממנו ${ops.moves ? ops.moves.stats.in : 0}`);
  for (const k in dur) console.log(`  ${k.padEnd(9)} n=${String(dur[k].length).padStart(3)}  חציון ${q(dur[k], 0.5)}  90% ${q(dur[k], 0.9)}  מקס׳ ${q(dur[k], 1)}`);
  console.log('  עמדות (% תפוס / % שמור לנוחת / ביקורים): ' + L.stands.map((s) => { const o = occ[s.id]; return `${s.id} ${o ? Math.round(o.on / MIN / 0.6) : 0}/${o ? Math.round(o.held / MIN / 0.6) : 0}/${o ? o.ids.size : 0}`; }).join(' · '));
}
