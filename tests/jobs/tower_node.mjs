#!/usr/bin/env node
// משמרות מגדל שלמות בלי דפדפן (כדקה, במקביל). node tests/jobs/tower_node.mjs [--seeds 12] [--only s1,s4] [--stats] [--root <עץ קוד אחר>]
// "בקר טוב" משחק כל משמרת בהרבה הגרלות: היא נגמרת, בלי אירוע, בלי מטוסים שנכנסים זה בזה, ונוחתים בה גם הדגמים החדשים.
// שלוש המשמרות הישנות — באותו בקר כמו תמיד. חמש המשמרות של "אחראי המגדל" (r10) — לפי advise של tower_logic.js, ונבדקים גם:
// הארגז על המסלול, המכלית, הרכב "עקוב אחריי", העמדה החלופית, המטוס הענק, טיסות ושירותים בזמן, ולוח השדה (בשתי הצורות: עם ground.turn ובלי).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const HERE = fileURLToPath(import.meta.url), av = process.argv, opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; };
const ROOT = isMainThread ? opt('root', path.resolve(path.dirname(HERE), '..', '..')) : workerData.root;
const mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const dt = 1 / 20;

async function setup() {
  const I = (p) => import(path.join(ROOT, 'src/systems', p));
  const { airportLayout } = await I('traffic/airport/layout.js'), { createOps } = await I('traffic/airport/ops.js'), { createGroundSim } = await I('traffic/airport/ground/sim.js'), { createShift } = await I('missions/jobs/careers/tower_logic.js');
  const B = await I('missions/jobs/careers/tower_board.js').catch(() => null);
  const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8')); for (const f of w.parts) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/jobs/tower.json'), 'utf8')), L = airportLayout(w);
  return { createOps, createGroundSim, createShift, B, cfg, L };
}
function field(K, seed) {
  let n = 0; const F = { add: () => ++n, remove() {}, set() {}, liveries: () => ['aurelia:0', 'sunbeak:0', 'zebrano:0', 'coral:0', 'crateway:0', 'boxline:0', 'mirage:0'] }, r = mul(seed);
  const ground = K.createGroundSim({ layout: K.L, rng: mul(seed + 50), emit() {} }), ops = K.createOps({ ctx: { rng: () => r }, layout: K.L, fleet: F, emit() {}, ground }), warm = 20 + (seed * 137) % 700;
  for (let t = 0; t < warm; t += dt) ops.update(dt);
  return { ops, ground, r };
}
// הבקר של שלוש המשמרות הישנות (כמו tower_bot.js)
function oldPick(sh, it) {
  const o = it.opts, j = sh.judge(it);
  if (it.req === 'land') { const doc = sh.S.items.find((q) => q.tag === 'doctor' && q.p !== it.p && q.p.phase === 'approach' && sh.eta(q.p) > sh.eta(it.p) && sh.eta(q.p) - sh.eta(it.p) < sh.GAP); return doc ? 2 : j.ok ? 0 : j.gap != null && !it.p.slow ? 1 : sh.eta(it.p) < 20 ? 2 : -1; }
  if (it.req === 'gate') return j.ok ? o.findIndex((q) => q.good) : o.length - 1;
  return j.ok || o.length < 2 ? 0 : o.length - 1;
}
function play(K, mode, seed) {
  const { ops, ground, r } = field(K, seed), atc = ops.atc, V = K.cfg.variants[mode], out = { mode, seed, seen: {}, ev: {}, used: {} };
  atc.start();
  let truck = -1, sweep = -1, sh; const board = V.rich ? K.B.createBoard({ atc, ground, over: null }) : null;
  sh = K.createShift({ atc, cfg: K.cfg, v: V, rng: r, ground, board, onTruck: () => { truck = 9; }, onEvent: (k) => { out.ev[k] = (out.ev[k] || 0) + 1; if (k === 'sweep') sweep = 13; } });
  let t = 0, min = 1e9, who = '';
  for (; t < V.time + 240 && !sh.S.done && sh.S.near < 3; t += dt) {
    ops.update(dt); sh.step(dt); if (truck > 0 && (truck -= dt) <= 0) sh.truckClear(); if (sweep > 0 && (sweep -= dt) <= 0) sh.swept();
    if (Math.round(t / dt) % 20) continue;
    if (board) { const R = board.rows(); if (!R.length) out.empty = (out.empty || 0) + 1; for (let i = 1; i < R.length; i++) if (R[i].late > 0 && !(R[i - 1].late > 0)) out.badSort = 1; }
    for (const it of sh.active().filter((q) => q.req && q.hold <= 0)) {
      const k = V.rich ? sh.advise(it) : oldPick(sh, it);
      if (k >= 0) { const o = it.opts[k]; out.used[o.alt ? 'alt' : o.id] = 1; sh.command(it, o); break; }
    }
    const P = atc.live().filter((q) => !['gone', 'parked', 'docking', 'undock'].includes(q.phase));
    for (const q of P) if (q.phase === 'rollout') out.seen[q.type] = 1;
    for (let a = 0; a < P.length; a++) for (let b = 0; b < a; b++) { const d = Math.hypot(P[a].x - P[b].x, P[a].z - P[b].z, (P[a].y - P[b].y) * 4); if (d < min) { min = d; who = `${Math.round(t)}ש׳ ` + [P[a], P[b]].map((q) => `${q.type.slice(3, 5)} ${q.phase} ${Math.round(q.x)},${Math.round(q.z)}`).join(' · '); } }
  }
  const S = sh.S;
  return { ...out, sec: Math.round(t), done: S.done, near: S.near ? (S.log.filter((q) => /כמעט/.test(q.text)).map((q) => q.t + ' ' + q.text)[0] || 'near') : '', min, who, wrong: S.wrong, miss: S.miss,
    open: S.done ? '' : sh.active().map((q) => `${q.p.type || q.kind} ${q.p.phase} ${Math.round(q.p.nx)},${Math.round(q.p.nz)} ${q.req || ''} ${q.why || ''}`).join(' | '), rep: V.rich ? sh.report() : null, total: sh.total, n: S.items.filter((q) => q.kind === 'arr' || q.kind === 'dep').length,
    late: S.items.filter((q) => q.scored && !q.onTime).map((q) => q.kind + (q.tag ? ':' + q.tag : '')), full: S.log.map((q) => q.t + " " + q.text), log: V.rich && (S.miss || S.wrong) ? S.log.filter((q) => !q.ok).map((q) => q.t + ' ' + q.text) : [], when: S.items.filter((q) => q.scored).map((q) => `${q.kind}${q.tag ? ':' + q.tag : ''}@${Math.round(q.born0 ?? q.born)}${q.p.stand ? '' : ''} ${Math.round(q.doneAt - q.due)}`) };
}

if (!isMainThread) {
  const K = await setup();
  parentPort.on('message', (j) => { if (!j) process.exit(0); let r; try { r = play(K, j.mode, j.seed); } catch (e) { r = { mode: j.mode, seed: j.seed, err: e.stack }; } parentPort.postMessage(r); });
  parentPort.postMessage(null);
} else {
  let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
  const K = await setup(), N = +opt('seeds', 12), all = Object.keys(K.cfg.variants), modes = opt('only', all.join(',')).split(',');
  const jobs = []; for (let s = 1; s <= N; s++) for (const mode of modes) jobs.push({ mode, seed: s });
  const res = [], n = Math.min(jobs.length, Math.max(1, +opt('jobs', Math.min(8, os.cpus().length))));
  await Promise.all(Array.from({ length: n }, () => new Promise((done, fail) => { const w = new Worker(HERE, { workerData: { root: ROOT } }); w.on('error', fail); w.on('message', (r) => { if (r) res.push(r); const j = jobs.shift(); w.postMessage(j || null); if (!j) done(); }); })));
  const seen = {};
  for (const mode of modes) {
    const R = res.filter((r) => r.mode === mode).sort((a, b) => a.seed - b.seed), V = K.cfg.variants[mode], secs = R.map((r) => r.sec), name = (r, x) => `${r.seed}: ${x}`;
    const err = R.filter((r) => r.err); if (err.length) { ok(`${mode}: רצה`, false, err[0].err); continue; }
    for (const r of R) Object.assign(seen, r.seen);
    ok(`${mode}: כל המשמרות נגמרות`, R.every((r) => r.done), R.filter((r) => !r.done).slice(0, 3).map((r) => name(r, r.open)).join(' ‖ ') || `${N} משמרות, ${Math.min(...secs)}–${Math.max(...secs)} שנ׳`);
    ok(`${mode}: בלי "כמעט אירוע" לבקר טוב`, R.every((r) => !r.near), R.filter((r) => r.near).slice(0, 3).map((r) => name(r, r.near)).join(' ‖ '));
    ok(`${mode}: אף מטוס לא קרוב מדי לאחר`, R.every((r) => r.min >= 38), R.filter((r) => r.min < 38).slice(0, 4).map((r) => name(r, `${Math.round(r.min)} מ׳ ${r.who}`)).join(' ‖ '));
    if (!V.rich) continue;
    const avg = (f) => R.reduce((a, r) => a + f(r), 0) / R.length, st = [1, 2, 3].map((k) => R.filter((r) => r.rep.stars === k).length);
    ok(`${mode}: כל הטיסות קרו, ורובן בזמן`, R.every((r) => r.n === r.total && r.rep.flights === r.total) && avg((r) => r.rep.onTime / r.rep.flights) > 0.85, `${R[0].total} טיסות · בזמן ${Math.round(avg((r) => r.rep.onTime / r.rep.flights) * 100)}% · שירותים ${Math.round(avg((r) => r.rep.svcOk))}/${Math.round(avg((r) => r.rep.svcAll))} · כוכבים ${st.join('/')}` + (R.some((r) => r.n !== r.total) ? ' · חסרות: ' + R.filter((r) => r.n !== r.total).map((r) => name(r, r.n)).join(' ') : ''));
    ok(`${mode}: בקר טוב מקבל שלושה כוכבים ברוב ההגרלות`, st[2] >= N * 0.7, R.filter((r) => r.rep.stars < 3).slice(0, 4).map((r) => name(r, `★${r.rep.stars} ${r.rep.onTime}/${r.rep.flights} ${r.rep.svcOk}/${r.rep.svcAll} ${r.late.join(',')} ${r.log.slice(0, 2).join(' ; ')}`)).join(' ‖ '));
    ok(`${mode}: לוח השדה מלא, ומי שמתעכב למעלה`, R.every((r) => !r.empty && !r.badSort));
    const kinds = new Set(V.script.map((q) => q[0])), tags = new Set(V.script.map((q) => q[3]).filter(Boolean)), want = [];
    if (kinds.has('debris')) want.push('stop', 'sweep', 'resume'); if (tags.has('tanker')) want.push('fuel'); if (tags.has('guest')) want.push('follow'); if (kinds.has('truck')) want.push('truck');
    if (want.length) ok(`${mode}: ${want.join(' · ')} — קרו בכל משמרת`, R.every((r) => want.every((k) => r.used[k])), R.filter((r) => !want.every((k) => r.used[k])).slice(0, 4).map((r) => name(r, want.filter((k) => !r.used[k]).join(','))).join(' ‖ '));
    if (tags.has('giant')) ok(`${mode}: המטוס הענק נחת`, R.every((r) => r.seen['AC-XG-01'] || r.seen['AC-LG-01']), R.map((r) => Object.keys(r.seen).join('/')).slice(0, 2).join(' ‖ '));
    if (av.includes('--stats')) for (const r of R) console.log('   ', JSON.stringify({ seed: r.seed, sec: r.sec, rep: r.rep, when: r.when.join(' | '), stars: r.rep.stars, log: r.log, full: av.includes("--full") ? r.full : undefined }));
  }
  if (modes.length > 3) ok('נוחתים גם הדגמים החדשים', !!seen['AC-XG-01'] && !!seen['AC-QJ-01'], Object.keys(seen).join(' '));
  if (K.B) { // לוח השדה בשתי הצורות, והנקודות מהפריסה
    const { ops, ground } = field(K, 4), atc = ops.atc, B = K.B, g0 = Object.create(ground); g0.turn = undefined; const ra = B.createBoard({ atc, ground: g0 }).rows(), rt = B.createBoard({ atc, ground }).rows(), g2 = Object.create(ground), vic = ra.filter((q) => q.here && !q.late).pop();
    g2.turn = (id) => { const s = ground.snapshot().stands.find((q) => q.plane === id); return s ? { flight: 'X', stand: s.stand, t: s.t, dwell: 400, services: [{ key: 'fuel', he: 'דלק', t0: 100, t1: id === vic.plane ? s.t - 60 : 9999, state: 'way' }, { key: 'water', he: 'מים', t0: 10, t1: 60, state: 'done' }] } : null; };
    let prio = null; g2.priority = (s, k) => { prio = s + k; return true; };
    const rb = B.createBoard({ atc, ground: g2 }).rows(), rc = B.createBoard({ atc, ground: null }).rows();
    ok('הלוח בלי ground.turn: שירותים לכל מטוס בעמדה', ra.filter((q) => q.here).length > 6 && ra.filter((q) => q.here && q.svc.length).length > 6, ra.filter((q) => q.here).map((q) => `${q.tag}:${q.svc.map((x) => x.state[0]).join('')}`).join(' '));
    if (ground.turn) ok('הלוח מהסבב האמיתי (ground.turn): שירותים בכל סבב פתוח', rt.filter((q) => q.here && q.svc.length > 1).length > 6, rt.filter((q) => q.here).map((q) => `${q.tag}:${q.svc.length}`).join(' '));
    ok('הלוח עם ground.turn: השירות שעבר את השעה — בשורה הראשונה', rb[0].plane === vic.plane && rb[0].late > 50 && rb[0].svc[0].state === 'way', `${rb[0].name} ${rb[0].late}`);
    ok('הלוח בלי שירותי קרקע: לא קורס', rc.length > 6);
    ok('עדיפות: רק כשהפונקציה קיימת', B.priority(ground, 'G4', 'fuel') === (ground.priority ? true : null) && B.priority(g2, 'G4', 'fuel') === true && prio === 'G4fuel');
    const pt = B.pointsOf(K.L), far = B.pointsOf({ ...K.L, gse: [{ id: 'east', name: 'מגרש המזרח', x0: 2264, z0: 3446, x1: 2280, z1: 3510 }], park: { box: { x0: 1005, x1: 2665, z0: 3672, z1: 3908 } }, cargo: { yard: {}, hall: { x0: 1403, x1: 1477, z0: 3421, z1: 3469 } } });
    ok('נקודות: המסלול, הציר, כל עמדה, המטען, המיון והכלים', ['rwy', 'taxi', 'cargo', 'hall', 'gse0'].every((id) => pt.some((q) => q.id === id)) && K.L.stands.every((s) => pt.some((q) => q.id === 's:' + s.id)), `${pt.length} נקודות`);
    ok('נקודות: אזור חדש בפריסה מופיע לבד', far.some((q) => q.id === 'park') && far.find((q) => q.id === 'gse0').name === 'מגרש המזרח' && Math.round(far.find((q) => q.id === 'cargo').x) === 1440);
  }
  process.exitCode = bad ? 1 : 0;
  console.log(bad ? `\n${bad} נכשלו` : '\nהכול עבר');
  process.exit(process.exitCode);
}
