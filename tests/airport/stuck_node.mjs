#!/usr/bin/env node
// r10-airport (188): מי עומד עכשיו ולמה — כל מטוס שלא חונה וכל כלי בדרך, אחרי T שניות. node tests/airport/stuck_node.mjs <עץ> <זרע> <שניות> ; node tests/airport/stuck_node.mjs . 1 1300
const [,, R0, seed, T] = process.argv, ROOT = (await import('node:path')).resolve(R0 || '.'); const fs = await import('node:fs'); process.argv = ['node', 'x'];
const I = (p) => import(ROOT + '/src/systems/traffic/airport/' + p), { airportLayout } = await I('layout.js'), { createOps } = await I('ops.js'), { createGroundSim } = await I('ground/sim.js'), { createNoseSim } = await I('bigload_sim.js'), { withPax } = await I('pax.js').catch(() => ({ withPax: (s) => s })), { createRngHub } = await import(ROOT + '/src/core/rng.js');
const D = ROOT + '/data/world/', w = JSON.parse(fs.readFileSync(D + 'world.json')); for (const f of w.parts) { const d = JSON.parse(fs.readFileSync(D + f)).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
const L = airportLayout(w), hub = createRngHub(+seed), ctx = { rng: (n) => hub('traffic:' + n), warn: (m) => { throw new Error(m); } }; let h = 0;
const LIV = ['aurelia:0', 'sunbeak:0', 'zebrano:0', 'coral:0', 'tidewind:0', 'mirage:0', 'confetti:0', 'skyline:0', 'crateway:0', 'boxline:0', 'swiftpak:0', 'pelicarga:0'], emit = () => {};
const g = withPax(createGroundSim({ layout: L, rng: ctx.rng('airport-ground'), emit }), { emit }), ops = createOps({ ctx, layout: L, fleet: { add: () => ++h, remove() {}, set() {}, liveries: () => LIV, brand: () => false }, emit, ground: g, nose: createNoseSim(L) });
for (let k = 0; k < T * 60; k++) ops.update(1 / 60);
for (const p of ops.atc.live()) if (p.phase !== 'parked') console.log(p.id, p.type, p.stand && p.stand.id, p.phase, 't', Math.round(p.t), 'v', p.v.toFixed(2), 'n', Math.round(p.nx), Math.round(p.nz), 'clear', g.clearFor(p), 'ready', g.ready(p));
for (const v of g.debug().vehicles) if (v.state === 'drive' || v.state === 'leave') console.log('  ', v.kind, v.name, v.state, v.stand, Math.round(v.x), Math.round(v.z));
