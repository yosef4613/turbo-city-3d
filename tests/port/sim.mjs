#!/usr/bin/env node
// פנקס המכולות של הנמל — בלי דפדפן (‎~5 שנ'): 30 דקות סימולציה עם אוניות, רכבת ומשאיות מדומות.
// בודק: אין גוררים תקועים או חופפים, כל מכולה במקום אחד בלבד, מכולות מגיעות מהאונייה למשאית ולרכבת, וכמה זמן זה לוקח.
import { createPortSim } from '../../src/systems/port/sim.js';
let fails = 0;
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; };
for (const seed0 of [5, 77, 4242, 31337, 9]) {
  let seed = seed0;
  const rng = { next: () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; } };
  const sim = createPortSim({ rng, groundAt: () => 2.7, rail: { x: 1310, z: 3070, y: 3.27 }, crossClear: () => Math.floor(sim ? sim.S.t / 9 : 0) % 3 !== 0 });
  const slots = [];
  for (const z of [-52, -26, 0, 26]) for (let k = 0; k < 3; k++) slots.push({ x: -3 + k * 2.6, y: 12, z });
  const sh = { kind: 'container', x: 1182, z: 2700, h: 0, obj: { userData: { liveSlots: slots } }, phases: [{ kind: 'dock' }, { kind: 'away' }], ph: 0 };
  [2648, 2674, 2700, 2726].forEach((z, k) => sim.addSts({ k, z, y0: 2.7 }));
  sim.setTrain({ at: true, y: 4.6, want: 0, ready: () => true });
  let req = null, maxWait = 0, overlap = 0, dup = 0;
  const road = [], train = []; let gave = 0;
  for (let i = 0; i < 60 * 1800; i++) {
    const t = i / 60, cyc = t % 480;
    sh.ph = cyc < 300 ? 0 : 1;
    sim.shipLoads([sh]); sim.setShip(cyc < 300 ? { sh, docked: cyc < 250 } : null);
    if (cyc > 400 && cyc < 400.1) for (let k = 0; k < 4; k++) if (sim.S.wagons[k]) { const u = sim.S.wagons[k]; if (u.tq) train.push(u.tOn - u.tq); sim.kill(u); sim.S.wagons[k] = null; }
    if (cyc > 400.99 && cyc < 401.005 && t > 480 && process.argv.includes('--back')) for (let k = 0; k < 3; k++) if (!sim.S.wagons[k] && !sim.wagonPending.has(k)) { const u = sim.makeUnit(k ? '40' : '20'); u.back = true; u.busy = true; u.wagon = k + 1; sim.stage(u, 'train'); sim.S.wagons[k] = u; gave++; } // r10-cargo: חזרו משדה התעופה
    for (const u of sim.S.wagons) if (u && !u.tOn) u.tOn = t;
    if (!req && i % 900 === 0) { req = sim.requestRoad(); if (req) req.load({ x: 1241.5, z: req.z, y: 4, ready: () => true, got: (u) => { if (u.tq) road.push(t - u.tq); sim.kill(u); req = null; } }); }
    sim.step(1 / 60);
    if (i % 60) continue;
    for (const a of sim.S.tractors) { maxWait = Math.max(maxWait, a.wait); for (const b of sim.S.tractors) if (a.i < b.i && Math.hypot(a.x - b.x, a.z - b.z) < 3) { overlap++; if (process.argv.includes('-v')) console.log(t, [a, b].map((q) => [q.i, q.s.toFixed(0), 'v' + q.v.toFixed(1), q.x.toFixed(1), q.z.toFixed(1), 'lat' + q.lat.toFixed(1), q.stop && q.stop.kind].join(' ')).join(' | ')); } }
    const seen = new Set();
    const hold = (u) => { if (!u) return; if (seen.has(u)) dup++; seen.add(u); };
    for (const r of sim.S.cells) for (const c of r) c.us.forEach(hold);
    sim.S.tractors.forEach((q) => hold(q.cargo)); sim.S.cranes.forEach((c) => hold(c.cargo)); sim.S.buf.forEach(hold); sim.S.wagons.forEach(hold);
    for (const L of sim.S.loads.values()) L.forEach(hold);
    if (seen.size !== sim.S.units.size) dup++;
  }
  const med = (a) => (a.length ? Math.round(a.slice().sort((x, y) => x - y)[a.length >> 1]) : -1), min = (a) => Math.round(Math.min(...a));
  console.log(`— זרע ${seed0}: ${JSON.stringify(sim.S.stats)}`);
  ok(maxWait < 150, `אף גורר לא עומד יותר מ-150 שנ' (${Math.round(maxWait)})`);
  ok(overlap === 0, `אין גוררים חופפים (${overlap})`);
  ok(dup === 0, `כל מכולה אצל מחזיק אחד בדיוק (${dup})`);
  ok(sim.S.stats.sts >= 34, `עגורני הרציף פורקים (${sim.S.stats.sts})`);
  ok(road.length >= 10 && min(road) < 300, `אונייה ← משאית: ${road.length} מכולות, חציון ${med(road)} שנ', הקצר ${min(road)}`);
  if (gave) ok((sim.S.stats.railBack || 0) >= gave - 3, `מה שחזר ברכבת ירד לערימה (${sim.S.stats.railBack} מתוך ${gave})`);
  ok(sim.S.stats.railOut >= (gave ? 6 : 10), `קרונות הועמסו (${sim.S.stats.railOut}); מהאונייה לקרון: ${train.length}, הקצר ${train.length ? min(train) : '-'} שנ'`);
}
console.log(fails ? `נכשלו ${fails}` : 'הכול עבר');
process.exit(fails ? 1 : 0);
