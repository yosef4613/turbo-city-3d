#!/usr/bin/env node
// r9-planes: תנועת השדה בלי דפדפן (שניות). node tests/airport/ops_node.mjs [--min 60] [--seeds 6] [--trace]
// r10-flights: הקצב — 45 תנועות ב-30 דקות. הכלל של המסלול: אחד בלבד נוחת, ממריא או מפנה (עד 4 מ' גובה); מי שעולה לקו ההמראה — רק כשהאחר כבר 350 מ' לפניו.
// בודק: כל סוגי המטוסים נוחתים וממריאים, לא עומדים בלי סוף, אין שני מטוסים על המסלול, ומטוסים נוסעים לא נכנסים זה בזה ולא בחונים.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), I = (p) => import(path.join(ROOT, 'src/systems/traffic/airport', p)), av = process.argv, opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : +av[i + 1]; };
const { airportLayout, PLANE_INFO } = await I('layout.js'), { createOps } = await I('ops.js'), { createGroundSim } = await I('ground/sim.js'), { createNoseSim } = await I('bigload_sim.js');
const { ideal } = await import(path.join(ROOT, 'tests/airport/ideal_ground.mjs'));
const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8')); for (const f of w.parts) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
const L = airportLayout(w), mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
if (av.includes('--ga') && !PLANE_INFO['AC-BJ-01']) { PLANE_INFO['AC-BJ-01'] = { cls: 'A', L: 20.9, noseZ: -3, mainZ: 8.5, span: 20, H: 6, fw: 2.2, fh: 2.2, zb: 0.8, door: 0.2, he: '', vr: 58, vapp: 60, acc: 2.9, dec: 2.8 }; PLANE_INFO['AC-PR-01'] = { cls: 'A', L: 8.3, noseZ: -1.5, mainZ: 1.7, span: 11, H: 2.7, fw: 1.1, fh: 1.3, zb: 0.6, door: 0.3, he: '', vr: 30, vapp: 33, acc: 2, dec: 2.2, fixed: true }; }
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const seen = {}, moves = [], hits = new Set(); let gaps = [], both = 0, stuck = 0, trucks = 0, twins = 0; const twin = new Set();
const only = opt('seed', 0);   // --seed N — הגרלה אחת (להרצה במקביל)
let rate = 1e9, maxWait = 0, maxAir = 0, arounds = 0;
for (let seed = only || 1; seed <= (only || opt('seeds', 6)); seed++) {
  let n = 0; const F = { add: () => ++n, remove() {}, set() {}, liveries: () => ['aurelia:0', 'sunbeak:0', 'zebrano:0', 'coral:0', 'tidewind:1', 'skyline:0', 'crateway:0', 'boxline:0', 'mirage:0', 'confetti:0', 'swiftpak:0', 'pelicarga:0'] };
  const nose = createNoseSim(L, { seed, emit() {} }), ops = createOps({ ctx: { rng: () => mul(seed) }, layout: L, fleet: F, emit() {}, ground: av.includes('--ideal') ? ideal() : createGroundSim({ layout: L, rng: mul(seed + 50), emit() {} }), nose }), ph = {}, since = {}, stand = {}, n0 = moves.length; let last = 0, dt = 1 / 20;
  for (let t = 0; t < opt('min', 40) * 60; t += dt) {
    ops.update(dt); if (Math.round(t / dt) % 10) continue; const P = ops.atc.live(); let on = 0; if (n > 0 && Math.round(t / dt) % 200 === 0) for (const a of P) for (const b of P) if (a.id < b.id && a.type === b.type && String(a.livery) === String(b.livery) && a.stand && b.stand && Math.hypot(a.stand.x - b.stand.x, a.stand.zNose - b.stand.zNose) < 90) { twins++; twin.add(`${a.type} ${a.livery} ${a.stand.id}/${b.stand.id}`); }
    for (const p of P) {
      if (['taxi_out', 'hold', 'taxi_in'].includes(p.phase) && p.v < 0.5) { const k = p.id + (p.phase === 'taxi_in' ? 'i' : 'o'); maxWait = Math.max(maxWait, stand[k] = (stand[k] || 0) + dt * 10); }
      if (p.around && p.phase === 'climb' && ph[p.id] !== 'climb') arounds++;
      if ((p.phase === 'approach' || p.phase === 'flare')) maxAir = Math.max(maxAir, p.t - 150);
      if (ph[p.id] !== p.phase) { if (av.includes('--trace')) console.log(Math.round(t), p.id, p.type, p.phase); if ((p.phase === 'climb' && !p.around) || p.phase === 'rollout') { const k = p.phase === 'climb' ? 'dep' : 'arr'; (seen[p.type] = seen[p.type] || { arr: 0, dep: 0 })[k]++; gaps.push(t - last); last = t; moves.push(k); } ph[p.id] = p.phase; since[p.id] = t; }
      if (['pushback', 'taxi_out', 'taxi_in', 'hold', 'lineup'].includes(p.phase) && t - since[p.id] > 420) stuck++;
      if (['roll', 'rotate', 'rollout'].includes(p.phase) || (p.phase === 'taxi_in' && p.z > L.runway.z - L.runway.w / 2)) on++;
      if (p.phase === 'lineup') for (const q of P) if (q !== p && ['roll', 'rotate', 'rollout', 'lineup', 'flare'].includes(q.phase) && Math.abs(q.x - p.x) < 350) on += 2;
      // קצות הכנף והזנב של מטוס נוסע מול גוף ומייצב של האחרים
      if (['pushback', 'taxi_out', 'taxi_in'].includes(p.phase)) for (const q of P) if (q !== p && q.phase !== 'gone' && q.y < 5 && p.y < 5) {
        const pt = (o, lx, lz) => { const c = Math.cos(o.heading), s = Math.sin(o.heading); return [o.nx + lx * c - lz * s, o.nz + lx * s + lz * c]; }, i = p.info, k = q.info, A = [[i.span / 2, i.mainZ + 6], [-i.span / 2, i.mainZ + 6], [0, i.noseZ], [0, i.noseZ + i.L]], B = []; for (let z = k.noseZ; z <= k.noseZ + k.L; z += 4) B.push([0, z]); B.push([k.span * 0.17, k.noseZ + k.L * 0.93], [-k.span * 0.17, k.noseZ + k.L * 0.93], [k.span / 2, k.mainZ + 6], [-k.span / 2, k.mainZ + 6]);
        for (const a of A) for (const b of B) { const x = pt(p, ...a), y = pt(q, ...b); if (Math.hypot(x[0] - y[0], x[1] - y[1]) < 2.2) hits.add(`${Math.round(t)}s ${p.type}(${p.phase}) ${q.type}(${q.phase}) ${Math.round(x[0])},${Math.round(x[1])}`); }
      }
    }
    if (on > 1) both++;
  }
  trucks += nose.state().n; const M = (moves.length - n0) * 30 / opt('min', 40); rate = Math.min(rate, M); console.log(`  הגרלה ${seed}: ${M.toFixed(1)} תנועות ב-30 דק׳`);
}
ok('כל הסוגים נחתו והמריאו', Object.keys(PLANE_INFO).filter((t) => L.stands.some((s) => s.types.includes(t))).every((t) => seen[t] && seen[t].arr && seen[t].dep), JSON.stringify(seen));
gaps.sort((a, b) => a - b); ok('הקצב: 45 תנועות ב-30 דק׳', rate >= 45, `${rate.toFixed(1)} בהגרלה החלשה`);
ok('אף מטוס לא עומד בהסעה מעל 120 שנ׳', maxWait <= 120, `${Math.round(maxWait)} שנ׳`); ok('אף מטוס לא מחכה באוויר מעל 90 שנ׳', maxAir <= 90, `${Math.round(Math.max(0, maxAir))} שנ׳, סיבובים נוספים: ${arounds}`);
ok('בין תנועה לתנועה: חציון עד 60 שנ׳, ומקסימום עד 150', gaps[gaps.length >> 1] <= 60 && gaps[gaps.length - 1] <= 150, `${Math.round(gaps[gaps.length >> 1])} / ${Math.round(gaps[gaps.length - 1])} שנ׳, ${moves.length} תנועות`);
ok('אף מטוס לא תקוע', !stuck, String(stuck)); ok('אין שני מטוסים זהים (סוג וצבעים) בעמדות שכנות', !twins, [...twin].slice(0, 5).join(' | ')); ok('אין שניים על המסלול (נוחת / ממריא / מפנה), והעולה לקו רחוק מהם', !both, String(both)); ok('מטוסים לא נכנסים זה בזה', !hits.size, [...hits].slice(0, 6).join(' | ')); ok('משאיות נכנסו למטען הכבד וחזרו', trucks > 0, String(trucks));
process.exitCode = bad ? 1 : 0;
