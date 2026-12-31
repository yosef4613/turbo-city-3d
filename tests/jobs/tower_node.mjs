#!/usr/bin/env node
// r9-planes: משמרות מגדל שלמות בלי דפדפן (שניות). node tests/jobs/tower_node.mjs [--seeds 12] [--trace] [--root <עץ קוד אחר>]
// "בקר טוב" (כמו tower_bot.js) משחק כל משמרת בהרבה הגרלות: היא נגמרת, בלי אירוע, בלי מטוסים שנכנסים זה בזה, ונוחתים בה גם הדגמים החדשים.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const av = process.argv, opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; }, ROOT = opt('root', path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')), I = (p) => import(path.join(ROOT, 'src/systems', p));
const { airportLayout } = await I('traffic/airport/layout.js'), { createOps } = await I('traffic/airport/ops.js'), { createGroundSim } = await I('traffic/airport/ground/sim.js'), { createShift } = await I('missions/jobs/careers/tower_logic.js');
const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8')); for (const f of w.parts) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/jobs/tower.json'), 'utf8')), L = airportLayout(w);
const mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const seen = {}, N = +opt('seeds', 12), dt = 1 / 20;
for (const mode of ['landing', 'taxi', 'special']) {
  const open = [], near = [], close = [], secs = [];
  for (let seed = 1; seed <= N; seed++) {
    let n = 0; const F = { add: () => ++n, remove() {}, set() {}, liveries: () => ['aurelia:0', 'sunbeak:0', 'zebrano:0', 'coral:0', 'crateway:0', 'boxline:0', 'mirage:0'] }, r = mul(seed);
    const ops = createOps({ ctx: { rng: () => r }, layout: L, fleet: F, emit() {}, ground: createGroundSim({ layout: L, rng: mul(seed + 50), emit() {} }) }), atc = ops.atc, warm = 20 + (seed * 137) % 700;
    for (let t = 0; t < warm; t += dt) ops.update(dt);
    atc.start(); let truck = -1, sh; sh = createShift({ atc, cfg, v: cfg.variants[mode], rng: r, onTruck: () => { truck = 9; } }); let t = 0, min = 1e9, who = '';
    for (; t < cfg.variants[mode].time + 240 && !sh.S.done && sh.S.near < 3; t += dt) {
      ops.update(dt); sh.step(dt); if (truck > 0 && (truck -= dt) <= 0) sh.truckClear();
      if (Math.round(t / dt) % 20) continue;
      for (const it of sh.active().filter((q) => q.req && q.hold <= 0)) {
        const o = it.opts, j = sh.judge(it); let k;
        if (it.req === 'land') { const doc = sh.S.items.find((q) => q.tag === 'doctor' && q.p !== it.p && q.p.phase === 'approach' && sh.eta(q.p) > sh.eta(it.p) && sh.eta(q.p) - sh.eta(it.p) < sh.GAP); k = doc ? 2 : j.ok ? 0 : j.gap != null && !it.p.slow ? 1 : sh.eta(it.p) < 20 ? 2 : -1; } else if (it.req === 'gate') k = j.ok ? o.findIndex((q) => q.good) : o.length - 1; else k = j.ok || o.length < 2 ? 0 : o.length - 1;
        if (k >= 0) { sh.command(it, o[k]); break; }
      }
      const P = atc.live().filter((q) => !['gone', 'parked', 'docking', 'undock'].includes(q.phase));
      for (const q of P) if (q.phase === 'rollout') seen[q.type] = (seen[q.type] || 0) + 1 / 20;
      for (let a = 0; a < P.length; a++) for (let b = 0; b < a; b++) { const d = Math.hypot(P[a].x - P[b].x, P[a].z - P[b].z, (P[a].y - P[b].y) * 4); if (d < min) { min = d; who = `${Math.round(t)}ש׳ ` + [P[a], P[b]].map((q) => `${q.type.slice(3, 5)} ${q.phase} ${Math.round(q.x)},${Math.round(q.z)}`).join(' · '); } }
    }
    secs.push(Math.round(t)); if (sh.S.near) near.push(`${seed}: ${sh.S.log.filter((q) => /כמעט/.test(q.text)).map((q) => q.text)[0]}`);
    if (!sh.S.done) open.push(`${seed}: ` + sh.active().map((q) => `${q.p.type || ''} ${q.p.phase} ${Math.round(q.p.nx)},${Math.round(q.p.nz)} ${q.req || ''} ${q.why || ''}`).join(' | '));
    if (min < 38) close.push(`${seed}: ${Math.round(min)} מ׳ ${who}`);
  }
  ok(`${mode}: כל המשמרות נגמרות`, !open.length, open.slice(0, 3).join(' ‖ ') || `${N} משמרות, ${Math.min(...secs)}–${Math.max(...secs)} שנ׳`);
  ok(`${mode}: בלי "כמעט אירוע" לבקר טוב`, !near.length, near.slice(0, 3).join(' ‖ ')); ok(`${mode}: אף מטוס לא קרוב מדי לאחר`, !close.length, close.slice(0, 4).join(' ‖ '));
}
ok('נוחתים גם הדגמים החדשים', !!seen['AC-XG-01'] && !!seen['AC-QJ-01'], Object.keys(seen).join(' '));
process.exitCode = bad ? 1 : 0;
