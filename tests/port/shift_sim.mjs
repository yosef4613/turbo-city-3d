#!/usr/bin/env node
// המשמרות מול הפנקס — בלי דפדפן (‎~10 שנ'): נהג מנוף מדומה (לוחץ רק לפי מה שהלוח מראה) על מנופי החצר והרציף, עם ירידות
// וביטולים אקראיים באמצע הרמה, ומשאית שחקן שמבטלת בכל שלב. בודק: ההרמות מצליחות, כל מכולה אצל מחזיק אחד, ואף נעילה לא נשארת.
import { createPortSim } from '../../src/systems/port/sim.js';
import { createShift } from '../../src/systems/port/shift.js';
import { BAYS, ROWS } from '../../src/systems/port/plan.js';
let fails = 0;
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; };
const V = process.argv.includes('-v');
for (const seed0 of (process.argv.includes('--many') ? (process.argv[process.argv.indexOf('--many') + 1] || '').split(',').filter(Boolean).map(Number).concat([]).length ? process.argv[process.argv.indexOf('--many') + 1].split(',').map(Number) : Array.from({ length: 30 }, (_, i) => 101 + i * 977) : [5, 77, 4242])) {
  let seed = seed0;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const groundAt = () => 2.6;
  const sim = createPortSim({ rng: { next: rnd }, groundAt, rail: { x: 1310, z: 3070, y: 3.27 }, crossClear: () => true });
  const slots = [];
  for (const z of [-52, -26, 0, 26]) for (let k = 0; k < 3; k++) slots.push({ x: -3 + k * 2.6, y: 12, z });
  const sh = { kind: 'container', x: 1182, z: 2700, h: 0, t: 0, obj: { userData: { liveSlots: slots, info: { B: 24 } } }, phases: [{ kind: 'dock', t: 600 }, { kind: 'away', t: 60 }], ph: 0 };
  [2648, 2674, 2700, 2726].forEach((z, k) => sim.addSts({ k, z, y0: 2.7 }));
  sim.setTrain({ at: true, y: 4.6, want: 0, ready: () => true });
  const truckV = { x: 1300, z: 2700, heading: 0, speed: 0 };
  const ctx = { api: (id) => (id === 'vehicles' ? { getInto: (v, o) => Object.assign(o, truckV), carry() {}, object3d: () => null } : { play() {}, collidersNear: () => [] }) };
  const road = { ready: () => true, setRoom() {}, trucks: [], dests: [{ D: { id: 'w', name: 'w', kind: 'door', d1: 1738, d2: 1708, face: 3332, road: 3345 }, leg: {}, go: { s0: 0, s1: 900 }, back: { s0: 0, s1: 900 } }] };
  const shift = createShift({ ctx, sim, road, groundAt });
  let t = 0, req = null, rt = 5;
  const step = () => {
    t += 1 / 60;
    sh.t = t % 660; sh.ph = sh.t < 600 ? 0 : 1;
    sim.shipLoads([sh]); sim.setShip(sh.ph === 0 ? { sh, docked: sh.t < 550 } : null);
    for (let k = 0; k < 4; k++) if (sim.S.wagons[k] && rnd() < 0.0004) { sim.kill(sim.S.wagons[k]); sim.S.wagons[k] = null; }
    // משאיות כביש רגילות מזמינות כל הזמן מכולות 20 — גם מהמנוף שהשחקן מפעיל
    if (!req && (rt -= 1 / 60) <= 0) { rt = 12; req = sim.requestRoad(); if (req) { const z = req.z; req.load({ x: 1241.5, z, y: 3.76, ready: () => true, got: (u) => { sim.kill(u); req = null; } }); } }
    sim.step(1 / 60); shift.step(1 / 60);
  };
  const dups = () => {
    const seen = new Set(); let bad = 0;
    const hold = (u) => { if (!u) return; if (seen.has(u)) bad++; seen.add(u); };
    for (const r of sim.S.cells) for (const c of r) { if (c.rsv < 0) bad++; c.us.forEach(hold); c.us.forEach((u, i) => { if (Math.abs(u.y - sim.cellY(c, i)) > 0.05) bad++; }); }
    sim.S.tractors.forEach((q) => hold(q.cargo)); sim.S.cranes.forEach((c) => hold(c.cargo)); sim.S.buf.forEach(hold); sim.S.wagons.forEach(hold); hold(H && H.t.cargo);
    for (const L of sim.S.loads.values()) L.forEach(hold);
    if (seen.size !== sim.S.units.size) bad++;
    return bad;
  };
  let H = null, bad = 0, lifts = { rtg: 0, sts: 0 }, slow = 0, jam = 0, jams = 0, aborts = 0, long = 0;
  // נהג: מעלה, נוסע, מיישר, מוריד, F
  function drive(C, secs, stopAt = 0, goal = 3) {
    let n = 0, t0 = t;
    for (let i = 0; i < secs * 60; i++) {
      const q = C.state(), inp = { f: 0, r: 0, y: 0 };
      if (q.job) {
        const far = Math.abs(q.f) + Math.abs(q.r) > 1.2, k = (v) => (v > 0.33 ? 1 : v < -0.33 ? -1 : 0);
        if (q.ok) { const r = C.act(); if (r === 'release') { n++; long = Math.max(long, t - t0); t0 = t; if (V) console.log('  הרמה', C.kind, Math.round(t), JSON.stringify(C.snapshot().job)); } } else if (far && C.c.y < C.c.travel - 0.3) inp.y = 1; else { inp.f = k(q.f); inp.r = k(q.r); if (q.al && q.ready) inp.y = -1; }
      } else t0 = t;
      // מיושר ומורידים, אבל משהו מתחת חוסם מעל היעד — הרמה שאי אפשר לסיים
      if (inp.y < 0 && q.al && !q.seat && C.c.vy === 0) { if (++jam === 240) { jams++; if (V) console.log('  חסום', JSON.stringify(C.snapshot().job), q.dy.toFixed(2)); } } else jam = 0;
      C.step(inp, 1 / 60); step();
      if (i % 60 === 0) bad += dups();
      if (stopAt && i > stopAt * 60) return n;
      if (!stopAt && n >= goal) return n;
    }
    slow++;
    return n;
  }
  for (let i = 0; i < 3600; i++) step();
  for (let round = 0; round < 10; round++) {
    if (round % 3 === 2) for (let i = 0; i < 700 * 60 && shift.bestSts(2) < 0; i++) step(); // מחכים לאונייה
    const k = round % 3 === 2 ? shift.bestSts(2) : -1, goal = k >= 0 ? 2 : 3;
    const C = k >= 0 ? shift.crane('sts', k) : shift.crane('rtg', round % sim.rtg.length);
    C.hold(true); for (let i = 0; i < 60; i++) step();
    C.take();
    lifts[C.kind] += drive(C, 420, rnd() < 0.35 ? 5 + rnd() * 30 : 0, goal);
    if (C.c.cargo) aborts++;
    C.leave();
    if (C.c.manual || C.c.open) bad++;
    // משאית של שחקן: מזמינה, ומבטלת בשלב אקראי
    H = shift.haul(); H.bind('v');
    if (H.order('w')) {
      const q = H.stopAt(), num = H.box.num, w = rnd() * 60;
      truckV.x = q.x; truckV.z = q.z; H.step(0); H.load();
      for (let i = 0; i < w * 60; i++) { H.step(1 / 60); step(); if (i % 60 === 0) bad += dups(); }
      void num;
    }
    H.end(); H = null; truckV.x = 1300;
    for (let i = 0; i < 1500; i++) { step(); if (i % 60 === 0) bad += dups(); }
  }
  if (V) console.log(JSON.stringify({ q: sim.rtg.map((c) => [c.manual, c.ph, c.y.toFixed(1), c.a.toFixed(1), c.job && { tr: !!c.job.tr, here: c.job.tr && c.job.tr.stop && c.job.tr.stop.here, out: c.job.out, can: !!c.job.can, st: c.job.u.stage }, c.queue.map((q) => (q.tr ? 'tr' + (q.out ? 'out' : 'in') + (q.tr.stop ? q.tr.stop.here : '-') : 'road'))]), tr: sim.S.tractors.map((q) => [q.i, q.x.toFixed(0), q.z.toFixed(0), q.lat.toFixed(1), q.wait.toFixed(0), q.cargo ? 1 : 0, q.stop && q.stop.kind, q.stop && q.stop.here, !!q.retry, !!q.toRail]), stats: sim.S.stats }));
  const m0 = sim.S.stats.stackOut + sim.S.stats.stackIn;
  for (let i = 0; i < 60 * 300; i++) step();
  bad += dups();
  let locks = 0, rsv = 0; for (let b = 0; b < BAYS; b++) for (let k = 0; k < ROWS.length; k++) { if (sim.S.cells[b][k].lock) locks++; rsv += sim.S.cells[b][k].rsv; }
  const pend = sim.rtg.reduce((n, c) => n + c.queue.length + (c.job ? 1 : 0), 0);
  console.log(`— זרע ${seed0}: הרמות ${JSON.stringify(lifts)}, ביטולים עם מכולה באוויר ${aborts}, ההרמה הארוכה ${Math.round(long)} שנ'`);
  ok(lifts.rtg >= 8 && lifts.sts >= 2, 'השחקן מרים מכולות אמיתיות בשני סוגי המנופים');
  ok(slow === 0, `אף משמרת לא נתקעה מעל 7 דקות (${slow})`);
  ok(jams === 0, `אין הרמה חסומה מעל היעד (${jams})`);
  ok(bad === 0, `כל מכולה אצל מחזיק אחד, הערימות תקינות (${bad})`);
  ok(locks <= pend && rsv <= pend, `אין נעילות תלויות (${locks}/${rsv}, עבודות בתור ${pend})`);
  ok(sim.S.stats.stackOut + sim.S.stats.stackIn > m0 + 4, 'הנמל ממשיך לבד אחרי הכול');
}
console.log(fails ? `נכשלו ${fails}` : 'הכול עבר');
process.exit(fails ? 1 : 0);
