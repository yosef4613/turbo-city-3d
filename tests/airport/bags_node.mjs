#!/usr/bin/env node
// המזוודות מקצה לקצה, בלי דפדפן (שניות): node tests/airport/bags_node.mjs [--min 60] [--seeds 2] [--list]
// לכל מטוס שיצא: נמסרו = מוינו = עלו לעגלות = עלו לבטן. מזוודה עם תג נעקבת מהדלפק ועד הבטן. הרכבות באולם לא נכנסות זו בזו, ולא נתקעות.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), I = (p) => import(path.join(ROOT, 'src/systems/traffic/airport', p)), av = process.argv, opt = (k, d) => { const i = av.indexOf('--' + k); return i > 0 ? +av[i + 1] : d; };
const { airportLayout } = await I('layout.js'), { createOps } = await I('ops.js'), { createGroundSim } = await I('ground/sim.js'), { createNoseSim } = await I('bigload_sim.js'), { bayOf } = await import(path.join(ROOT, 'src/shared/bag_hall.js'));
const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8')); for (const f of w.parts) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
const L = airportLayout(w), mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const X0 = L.terminal.x0, ZF = L.terminal.zFace, rows = [], evs = { in: 0, out: 0 }, crash = new Map(), stages = []; let stuck = 0, late = 0, sig = [], flights = 0, held = [], tagDone = null;
for (let seed = 1; seed <= opt('seeds', 2); seed++) {
  let n = 0, T = 0; const F = { add: () => ++n, remove() {}, set() {}, liveries: () => ['aurelia:0', 'sunbeak:0', 'zebrano:0', 'coral:0', 'tidewind:1', 'skyline:0', 'crateway:0', 'boxline:0', 'mirage:0', 'confetti:0', 'swiftpak:0', 'pelicarga:0'] };
  const out = new Map(), emit = (k, e) => { if (k === 'airport:bags') { evs[e.dir]++; if (e.dir === 'out') out.set(e.plane, { ...e, t: T }); } else if (k === 'airport:bagtag') stages.push([Math.round(e.t), e.stage, e.he]); };
  const g = createGroundSim({ layout: L, rng: mul(seed + 50), emit }), B = g.bags, ops = createOps({ ctx: { rng: () => mul(seed) }, layout: L, fleet: F, emit() {}, ground: g, nose: createNoseSim(L) }), ph = {}, still = new Map(), dt = 1 / 15; let tag = null;
  for (let i = 0; (T = i * dt) < opt('min', 60) * 60; i++) {
    ops.update(dt);
    if (seed === 1 && !tag && T > 300) for (const F1 of B.flow.flights.values()) if (F1.out == null && B.eta(F1.plane, -34) != null && F1.picked < 4) { tag = 'TC-10001'; B.reserve(F1.plane); B.drop(F1.plane, tag, -34); tagDone = F1.plane; break; }
    if (i % 8) continue;
    const V = g.debug().vehicles;
    // הרכבות באולם: אף אחת לא נכנסת באחרת, ואף אחת לא עומדת מעל 90 שנ' במקום
    const H = V.filter((v) => v.kind === 'train' && v.z < ZF + 2), W = V.filter((v) => v.kind === 'train' && v.state !== 'work' && v.z >= ZF + 2);
    for (const a of W) { const q = still.get(a.id); if (!q || Math.hypot(q.x - a.x, q.z - a.z) > 0.5) still.set(a.id, { x: a.x, z: a.z, t: T }); else if (T - q.t > 200) { stuck++; q.t = T; if (av.includes('--list')) console.log('תקוע בחוץ', a.name, T | 0, Math.round(a.x - X0 - 210), Math.round(a.z - ZF + 52)); } }
    for (const a of H) { for (const b of H) if (a.id < b.id && Math.hypot(a.x - b.x, a.z - b.z) < 1.9) crash.set(a.id + b.id, `${a.name}/${b.name} ${(a.x - X0 - 210).toFixed(0)},${(a.z - ZF + 52).toFixed(0)}`); const q = still.get(a.id); if (!q || Math.hypot(q.x - a.x, q.z - a.z) > 0.5) still.set(a.id, { x: a.x, z: a.z, t: T }); else if (T - q.t > 90) { stuck++; q.t = T; if (av.includes('--list')) console.log('תקוע', a.name, a.state, T | 0); } }
    for (const p of ops.atc.live()) {
      if (ph[p.id] === p.phase) continue; const was = ph[p.id]; ph[p.id] = p.phase;
      if (p.phase === 'pushback' && p.visit !== 'in' && p.stand && bayOf(p.stand.id)) { flights++; const o = out.get(p.id), s = g.snapshot().stands.find((q) => q.plane === p.id); rows.push({ id: p.id, stand: p.stand.id, n: o ? o.n : null, up: s ? s.bags[1] : null, out: o ? Math.round(o.t) : null, t: Math.round(T) }); } void was;
    }
  }
  const X = B.flow.total; held.push(X); sig.push(JSON.stringify([X, g.snapshot().stats.bagsUp]));
}
if (av.includes('--list')) console.table(rows);
const miss = rows.filter((r) => r.n != null && r.up !== r.n), none = rows.filter((r) => r.n == null);
ok('כל מטוס שיצא: המזוודות שיצאו מהאולם הן אלה שעלו לבטן', !miss.length && rows.length > 5, `${flights} יציאות, ${miss.length} שונות ${JSON.stringify(miss.slice(0, 3))}`);
ok('כל מטוס שיצא קיבל רכבת מהאולם (חוץ ממי שחנה בהתחלה)', none.every((r) => +r.id.slice(2) <= 11), `${none.length} בלי`);
ok('נמסרו = מוינו = עלו לעגלה, בכל רכבת שיצאה', held.every((X) => X.carted >= X.left && X.sorted === X.carted && X.delivered >= X.carted), JSON.stringify(held));
ok('רכבות נכנסות ויוצאות מהאולם', evs.in > 3 && evs.out > 3, JSON.stringify(evs)); ok('הרכבות באולם לא נכנסות זו בזו', !crash.size, [...crash.values()].slice(0, 6).join(' | ')); ok('אף רכבת לא תקועה, באולם וברחבה', !stuck, String(stuck));
const S = stages.map((q) => q[1]); ok('מזוודה עם תג: מהדלפק ועד הבטן', ['wall', 'in', 'sort', 'cart', 'ride', 'stand', 'hold'].every((k, i, A) => S.includes(k) && (!i || S.indexOf(k) > S.indexOf(A[i - 1]))), stages.map((q) => q.join(' ')).join(' ← '));
process.exitCode = bad ? 1 : 0;
