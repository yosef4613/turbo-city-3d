#!/usr/bin/env node
// חניון המטוסים (189) בלי דפדפן: התנועה בין החניון לשערים יחד עם התנועה הרגילה של השדה. node tests/airport/park_node.mjs [--min 60] [--seeds 3] [--trace]
// בודק: לפחות 10 מעברים בשעה, אף שני מטוסים לא נוגעים, אף אחד לא על המסלול ולא מתחת למי שעובר מעל הדרך ההיקפית, אף תקיעה, הגורר לא נכנס למטוס, והשדה עצמו לא נפגע.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), I = (p) => import(path.join(ROOT, 'src/systems/traffic/airport', p)), av = process.argv, opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : +av[i + 1]; };
const { airportLayout } = await I('layout.js'), { createOps } = await I('ops.js'), { createGroundSim } = await I('ground/sim.js'), { createNoseSim } = await I('bigload_sim.js'), { createParking } = await I('parking.js');
const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8')); for (const f of w.parts) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
const L = airportLayout(w), R = L.runway, mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const LIV = ['aurelia:0', 'sunbeak:0', 'zebrano:0', 'coral:0', 'tidewind:1', 'skyline:0', 'crateway:0', 'boxline:0', 'mirage:0', 'confetti:0', 'swiftpak:0', 'pelicarga:0'];
const pt = (o, lx, lz) => { const c = Math.cos(o.heading), s = Math.sin(o.heading); return [o.nx + lx * c - lz * s, o.nz + lx * s + lz * c]; };
const spine = (o) => { const k = o.info, B = []; for (let z = k.noseZ; z <= k.noseZ + k.L; z += 4) B.push([0, z]); B.push([k.span * 0.17, k.noseZ + k.L * 0.93], [-k.span * 0.17, k.noseZ + k.L * 0.93], [k.span / 2, k.mainZ + 6], [-k.span / 2, k.mainZ + 6]); return B.map((b) => pt(o, ...b)); };
const tips = (o) => [[o.info.span / 2, o.info.mainZ + 6], [-o.info.span / 2, o.info.mainZ + 6], [0, o.info.noseZ], [0, o.info.noseZ + o.info.L]].map((b) => pt(o, ...b));
const hits = new Set(), cross = [], stuck = new Set(), tugs = new Set(), types = new Set(); let moves = 1e9, both = 0, gaps = [], held = 0, liv0 = null, longest = 0, pops = [], costIdle = 0, idleN = 0, under = 0;
const t0 = performance.now();
for (let seed = opt('from', 1), e = seed + opt('seeds', 3); seed < e; seed++) {
  let n = 0, parking = null; const gs = createGroundSim({ layout: L, rng: mul(seed + 50), emit() {} }), F = { add: () => ++n, remove() {}, set() {}, liveries: () => LIV };
  const ops = createOps({ ctx: { rng: () => mul(seed) }, layout: L, fleet: F, emit() {}, ground: gs, nose: createNoseSim(L), park: { movers: () => (parking ? parking.movers() : []), take: (p) => parking.take(p), settle: () => parking.settle() } });
  parking = createParking({ ctx: { rng: () => mul(seed + 90) }, layout: L, fleet: F, hooks: ops.parkHooks });
  if (!liv0) { const P = parking.planes(); liv0 = { n: P.length, types: new Set(P.map((p) => p.type)).size, air: new Set(P.map((p) => p.livery)).size, big: P.filter((p) => p.info.L > 70).length }; }
  const ph = {}, since = {}, dt = 1 / 20; let last = 0, k = 0;
  for (let t = 0; t < opt('min', 60) * 60; t += dt) {
    ops.update(dt); const idle = !parking.movers().length, q0 = idle ? performance.now() : 0; parking.update(dt); if (idle && !parking.movers().length) { costIdle += performance.now() - q0; idleN++; }
    if (++k % 10) continue;
    const M = parking.movers(), O = ops.atc.live(), P = [...O, ...parking.planes()]; let on = 0;
    for (const p of O) { p.T0 = 0; if (ph[p.id] !== p.phase) { if ((p.phase === 'climb' && !p.around) || p.phase === 'rollout') { gaps.push(t - last); last = t; } ph[p.id] = p.phase; since[p.id] = t; } if (['pushback', 'taxi_out', 'taxi_in', 'hold', 'lineup'].includes(p.phase) && t - since[p.id] > 420) stuck.add(`${seed}:${p.id} ${p.phase}`); if (['lineup', 'roll', 'rotate', 'rollout', 'flare'].includes(p.phase)) on++; }
    if (av.includes('--at') && Math.abs(t - opt('at', 0)) < 0.3) { for (const p of [...O.filter((q) => !['parked', 'approach'].includes(q.phase)), ...M]) console.log('   ', p.id, p.type, p.dir || '', p.phase, p.t.toFixed(0), Math.round(p.x), Math.round(p.z), 'nx', Math.round(p.nx), Math.round(p.nz), p.v.toFixed(2), p.stand && p.stand.id, p.cross || ''); console.log(JSON.stringify(parking.snapshot().tugs)); for (const v of gs.debug().vehicles) console.log('      ', v.id, v.kind, v.name, v.state, v.stand, Math.round(v.x), Math.round(v.z), v.h.toFixed(2)); }
    if (on > 1) both++;
    for (const p of M) {
      if (ph[p.id] !== p.phase) { if (av.includes('--trace')) console.log(seed, Math.round(t), p.id, p.type, p.dir, p.phase, p.stand && p.stand.id, p.gate && p.gate.id, Math.round(p.x), Math.round(p.z)); ph[p.id] = p.phase; since[p.id] = t; types.add(p.type); if (p.phase === 'p_call' || p.phase === 'start' || (p.phase === 'taxi_out' && p.dir === 'in')) p.T0 = t; }
      if (p.T0) longest = Math.max(longest, t - p.T0); if (t - since[p.id] > 600) stuck.add(`${seed}:${p.id} ${p.dir} ${p.phase} ${Math.round(p.x)},${Math.round(p.z)}`);
      if (p.v < 0.1 && p.phase === 'taxi_out') held += 0.5;
      // אף פעם לא על המסלול; וכשמישהו עובר מעל הדרך ההיקפית — אף אחד לא מתחתיו (הכנפיים של המטוס שבאוויר, והגוף, הכנפיים והזנב של מי שעל הקרקע)
      const B0 = spine(p); if (B0.slice(0, -4).some(([x, z]) => x > R.x0 && x < R.x1 && z > R.z - R.w / 2 && z < R.z + R.w / 2)) cross.push(`${seed}:${Math.round(t)} ${p.id} על המסלול`);
      for (const q of O) if ((q.phase === 'approach' || q.phase === 'climb' || q.phase === 'rotate' || q.phase === 'roll') && q.y < L.ground + 60 && (q.x < R.x0 || q.x > R.x1)) { under += 1; if (B0.some(([x, z]) => Math.abs(x - q.x) < 45 && Math.abs(z - q.z) < q.info.span / 2 + 3)) cross.push(`${seed}:${Math.round(t)} ${p.id} ${p.dir} מתחת ל-${q.type} ${q.phase} בגובה ${Math.round(q.y - L.ground)}`); }
      if (!p.cross && !p.crossed && (p.dir === 'in' ? p.nz > L.ring.holdW.z + 1.5 && p.x < 960 : p.nz < L.ring.holdE.z - 1.5 && p.x > 2700)) cross.push(`${seed}:${Math.round(t)} ${p.id} עבר את הקו בלי אישור ${p.dir} ${p.phase} ${p.nx.toFixed(1)},${p.nz.toFixed(1)}`);
      if (p.cross && p.v < 0.1 && p.s > p.sH + 3) cross.push(`${seed}:${Math.round(t)} ${p.id} עצר בתוך הרצועה`);
      const A = tips(p), S = spine(p); for (const q of P) if (q !== p && q.phase !== 'gone' && q.y < 6 && Math.hypot(q.x - p.x, q.z - p.z) < 120) { for (const [a, B] of [[A, spine(q)], [tips(q), S]]) for (const x of a) for (const y of B) if (Math.hypot(x[0] - y[0], x[1] - y[1]) < 1.2) hits.add(`${seed}:${Math.round(t / 10) * 10} ${p.type}(${p.phase}) ${q.type}(${q.phase}) ${Math.round(x[0])},${Math.round(x[1])}`); }
    }
    for (const g of parking.tugs()) if (g.mode === 'drive') for (const q of P) { if (q === g.p || q.phase === 'gone' || q.y > 6) continue; const c = Math.cos(q.heading), s = Math.sin(q.heading), dx = g.x - q.nx, dz = g.z - q.nz, lx = dx * c + dz * s, lz = -dx * s + dz * c, I = q.info; if (Math.abs(lx) < I.fw / 2 + 1.2 && lz > I.noseZ + 1 && lz < I.noseZ + I.L * 0.8) tugs.add(`${seed}: ${q.id} ${q.type} ${q.phase} ${Math.round(g.x)},${Math.round(g.z)}`); }
  }
  const s = parking.snapshot(); moves = Math.min(moves, s.in + s.out); console.log(`  זרע ${seed}: לחניון ${s.in}, לשערים ${s.out}, המתנות ${s.holds}, חונים ${s.parked}, בתנועה ${s.moving.length}`); pops.push(s.parked + s.moving.length);
}
const sec = (performance.now() - t0) / 1000;
ok('38–42 מטוסים, כל הסוגים וכל החברות, כולל ענקיים', liv0.n >= 38 && liv0.n <= 42 && liv0.types === 11 && liv0.air === 12 && liv0.big >= 3, JSON.stringify(liv0));
ok('לפחות 10 מעברים בשעה', moves >= Math.round(opt('min', 60) / 6), `${moves}, ${types.size} סוגים`);
ok('אף שני מטוסים לא קרובים מדי', !hits.size, [...hits].slice(0, 6).join(' | '));
ok('אף אחד לא עולה על המסלול, לא עוצר בקצה שלו ולא עומד מתחת לנוחת או לממריא', !cross.length, [...new Set(cross)].slice(0, 6).join(' | '));
ok('אף אחד לא תקוע', !stuck.size, `${[...stuck].slice(0, 5).join(' | ')} הארוך: ${Math.round(longest)} שנ׳`);
ok('הגורר לא נוסע לתוך מטוס', !tugs.size, [...tugs].slice(0, 5).join(' | '));
ok('אין שניים על המסלול', !both, String(both));
gaps.sort((a, b) => a - b); ok('התנועה הרגילה של השדה ממשיכה: חציון עד 4 דק׳, מקסימום עד 8', gaps[gaps.length >> 1] <= 240 && gaps[gaps.length - 1] <= 480, `${Math.round(gaps[gaps.length >> 1])} / ${Math.round(gaps[gaps.length - 1])} שנ׳, ${gaps.length} תנועות`);
ok('החניון נשאר מלא', pops.every((n) => n >= 36 && n <= 46), pops.join(', ')); ok('בלי תנועה — כמעט אפס עבודה בצעד', costIdle / idleN < 0.003, (1e3 * costIdle / idleN).toFixed(2) + ' מיקרו־שנ׳'); ok('פחות מדקה לשעת סימולציה', sec / opt('seeds', 3) < 60, sec.toFixed(1) + ' שנ׳');
process.exitCode = bad ? 1 : 0;
