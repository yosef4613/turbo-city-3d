#!/usr/bin/env node
// החיבורים בין עבודות, סיפור, דיג, כסף ושמירה (r8-story-c, בודק ה): כל שורה כאן היא תקלה שקרתה.
//   node tests/missions/side_links.mjs [--no-build] [--only=tow,retry,cargo,load,fish,pay,cut,lapse,truck,refund]      (TC3D_DIST — הבנייה)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from './world_node.mjs';
import { openGame } from './human/human.mjs';
import { addJobs } from './human/jobs.mjs';
const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1] || null;
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), only = (arg('only') || '').split(',').filter(Boolean);
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${c || !i ? '' : ' — ' + (typeof i === 'string' ? i : JSON.stringify(i))}`); };
const want = (k) => !only.length || only.includes(k);
const h = addJobs(await openGame({ dist: DIST, shots: arg('shots'), params: '&flow&nosave', quiet: true }));
const ev = h.ev;
await ev(() => {
  const T = window.__TC3D, M = T.api('missions'), X = window.X = { T, M, P: T.api('player'), V: T.api('vehicles'), E: T.api('economy'), said: [] };
  const U = T.api('ui'); for (const k of ['toast', 'showObjective', 'subtitle']) { const f = U[k]; if (f) U[k] = (...a) => { X.said.push(k + ': ' + String(k === 'subtitle' ? a[1] : a[0])); return f.apply(U, a); }; }
  X.st = (n) => { while (n > 0) { T.engine.loop.step(Math.min(10, n), false); n -= 10; } };
  X.g = () => { T.input.tap('mission'); X.st(3); };
  X.until = (fn, sec) => { for (let k = 0; k < sec * 6; k++) { X.st(10); if (fn()) return (k + 1) / 6; } return -1; };
  X.fin = (id) => { M.start(id, { force: true, cut: true }); X.st(4); M.complete(); X.st(4); };
  X.hush = () => M._comms.reset();
  X.upto = (to) => { for (let k = 0; k < 60; k++) { let nx = null; for (let w = 0; w < 40 && !nx; w++) { const a = M.active(); nx = a ? a.id : (M.storyNext() || {}).id; if (!nx) X.st(60); } if (!nx || nx === to) break; X.fin(nx); X.hush(); } if (M.active()) M.abort(); X.hush(); T.api('police').clear('test'); T.api('police').setEnabled(false); X.st(60); X.hush(); X.said.length = 0; };
  X.clean = () => { if (M.active()) M.abort(); X.hush(); X.st(60); X.said.length = 0; };
});
h.markerJob = async (id) => ((await ev((id) => { const r = X.M.startJob(id); X.st(10); return r; }, id)) ? null : 'startJob נכשל');
const job = (id, until) => h.playJob(id, { how: 'marker', id, keep: true, shots: false, onStep: (q, s) => (until(s.a) ? 'stop' : null) });
// נהיגה בקפיצות: הרכב מוצב ~70 מ' לפני היעד, ומשם נוסעים
const drive0 = h.driveTo;
h.driveTo = async (t, op = {}) => { const s = await h.status(); if (s.vid && s.v && s.v.kind !== 'boat' && !op.pts && Math.hypot(t.x - s.p.x, t.z - s.p.z) > 160) { const r = await h.road(s.p, t); let L = 0, i = r.length - 1; while (i > 1 && L < 70) { L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); i--; } const a = r[i], b = r[Math.min(r.length - 1, i + 1)]; await ev(([a, b]) => { const c = X.T.api('traffic').clearArea; if (c) c(a[0], a[1], 40); X.P.teleport(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1]))); X.st(30); }, [a, b]); } return drive0(t, op); };
try {
  await ev(() => { X.upto('m16'); X.T.setTime(11); X.st(30); }); await h.save();
  const fresh = async () => { await h.load(); await ev(() => { X.clean(); X.T.setTime(11); }); if (!(await h.status()).vid) await h.nearestCar(300); };
  if (want('cargo') || want('retry') || want('load')) {
    await fresh();
    const r = await job('delivery', (a) => a.type === 'dlv_drive' && a.phase === 'drive');
    ok('משלוח: החבילות ברכב', r.why === 'נעצר בבדיקה', r.why);
    const c = await ev(() => { const cargo = X.P.vehicle(); X.P.exit(true); X.st(20); const p = X.P.position(), q = X.V.spawn('sedan', { x: p.x + 5, z: p.z + 3, heading: 0 }, { driver: 'none' }); X.P.enter(q, true); X.st(30); const k = X.V.get(cargo), n = X.T.api('world').nearestRoad(k.x + 180, k.z + 60, 300); X.P.teleport(n.x, n.z, 0); X.st(60); X.P.exit(true); X.st(90); const a = X.M.active(), v = X.V.get(cargo); return { d: Math.hypot(a.target.x - v.x, a.target.z - v.z), obj: a.objective }; });
    ok('ברגל, אחרי שנסעו ברכב אחר: הסימון על הרכב שהחבילות בו', c.d < 8, c);
    const sv = await ev(() => { X.T.save('mid'); X.said.length = 0; X.T.load('mid'); X.st(60 * 12); return { a: X.M.active() && X.M.active().id, said: X.said }; });
    ok('נטענה שמירה מאמצע עבודה — נאמר שהיא לא נשמרה', !sv.a && sv.said.some((x) => /לא נשמרה באמצע/.test(x)), sv);
  }
  if (want('retry')) {
    await fresh();
    const r = await ev(() => { const o = X.M.available().find((a) => /^(job|gig|race|photo):/.test(a.id) && a.id !== 'job:taxi' && Number.isFinite(a.x)); X.M.startJob('taxi'); X.st(30); const id = (X.M.active() || {}).id; X.P.teleport(o.x, o.z, 0); X.st(10); X.said.length = 0; X.M.fail('damage'); X.st(60); const obj = X.said.filter((x) => x.startsWith('showObjective')).pop(); X.g(); X.st(20); return { id, obj, now: (X.M.active() || {}).id, said: X.said.slice(0, 6) }; });
    ok('אחרי כישלון על סמן אחר: כתוב "נסה שוב", וזה מה ש-G עושה', /נסה שוב/.test(r.obj || '') && r.now === r.id && !!r.id, r);
  }
  if (want('tow')) {
    await fresh();
    const r = await job('tow', (a) => a.phase === 'tow'); ok('גרר: הרכב הועמס', r.why === 'נעצר בבדיקה', r.why);
    const n0 = await ev(() => ((X.E.jobs() || []).find((x) => x.id === 'tow') || {}).count || 0);
    const q = await ev(() => { X.st(120); const truck = X.P.vehicle(); X.P.exit(true); X.st(20); const p = X.P.position(), id = X.V.spawn('sedan', { x: p.x + 5, z: p.z, heading: 0 }, { driver: 'none' }); X.P.enter(id, true); X.st(20); let n = null; for (let k = 0; k < 24 && !n; k++) { const x = p.x + Math.cos(k / 3.8) * 900, z = p.z + Math.sin(k / 3.8) * 900; if (x < 300 || z < 300 || x > 3700 || z > 3700) continue; n = X.T.api('world').nearestRoad(x, z, 80); if (n && Math.hypot(n.x - p.x, n.z - p.z) < 760) n = null; } X.P.teleport(n.x, n.z, 0); X.st(180); return { truck }; });
    let last = '', lastK = '', same = 0;
    for (let g = 0; g < 160; g++) { const s = await h.status(); if (!s.a) break; const k = s.a.stepId + s.a.phase + s.a.need; last = `${k} ${s.a.objective}`; if (s.a.need && s.a.needVid && s.vid !== s.a.needVid) { if (s.vid) { if (Math.hypot(s.a.target.x - s.p.x, s.a.target.z - s.p.z) > 30) await h.driveTo(s.a.target, { stopShort: 14 }); await h.exitCar(); } await h.enterCar(s.a.needVid); continue; } await h.actJob(s, s.a, k === lastK ? ++same : (same = 0)); lastK = k; if (s.a.phase === 'drop' || s.a.phase === 'lowering') await h.step(200); }
    const e = await ev((truck) => ({ n: ((X.E.jobs() || []).find((x) => x.id === 'tow') || {}).count || 0, a: X.M.active() && X.M.active().objective, old: !!X.V.get(truck), said: X.said.filter((x) => /ירד מהגרר|הושלמה|נכשלה/.test(x)) }), q.truck);
    ok('גרר: הלכו לגרר אחר — אפשר לסיים את העבודה', !e.a && e.n === n0 + 1, { ...e, last }); ok('הגרר הישן לא נשאר עם רכב עליו', !e.old);
  }
  if (want('pay')) {
    await h.load();
    const r = await ev(() => { X.clean(); const g0 = X.E.money(); X.E.add(3000, 'בדיקה'); X.M.start('m19', { force: true, cut: true }); X.st(5); X.E.spend(X.E.money() - 300, 'קנייה'); for (let i = 0; i < 12 && X.M.active() && X.M.active().id === 'm19' && X.E.money() === 300; i++) { X.M.advance(); X.st(10); } return { g0, money: X.E.money(), said: X.said.filter((x) => /שילמת/.test(x)) }; });
    ok('חסר כסף באמצע m19: משלמים מה שיש, ואומרים', r.money === 0 && r.said.length === 1, r);
  }
  if (want('truck')) {
    await h.load();
    // גוררי הרציף (port/sim.js, גרסה 3): עומדים 14 מ' לפני גורר שנוסע. ציור מדי פעם: העגורנים נעים בפריימים
    const once = () => ev(() => {
      X.clean(); if (X.P.vehicle()) X.P.exit(true); X.P.teleport(1262, 2744, 0);
      const T0 = () => ((X.T.state().traffic.transit || {}).harbor || {}).tractors || [], go = (n) => { for (let k = 0; k < n; k++) { X.st(10); if (k % 12 === 0) X.T.render(); } };
      go(30); let on = -1, f = null; for (let k = 0; k < 400 && on < 0; k++) { const a = T0(); go(2); const b = T0(); for (let i = 0; i < b.length; i++) { const dx = b[i][0] - a[i][0], dz = b[i][1] - a[i][1], d = Math.hypot(dx, dz); if (d > 0.9 && Math.abs(dx) < 0.3 && b[i][1] > 2630 && b[i][1] < 2760) { on = i; f = [dx / d, dz / d]; break; } } }
      if (on < 0) return { on };
      const q = T0()[on], px = q[0] + f[0] * 16, pz = q[1] + f[1] * 16; X.P.teleport(px, pz, 0); X.st(6); const p1 = X.P.position(); let min = 1e9; for (let i = 0; i < 40; i++) { go(1); const t = T0()[on]; min = Math.min(min, Math.hypot(t[0] - px, t[1] - pz)); }
      const held = T0()[on]; go(6); const h2 = T0()[on], still = Math.hypot(h2[0] - held[0], h2[1] - held[1]) < 0.3, me = X.P.position(), pushed = Math.hypot(me.x - p1.x, me.z - p1.z);
      X.P.teleport(1262, 2744, 0); let e = held; for (let k = 0; k < 40 && Math.hypot(e[0] - held[0], e[1] - held[1]) <= 3; k++) { go(12); e = T0()[on]; } /* יכול לחכות קודם לעגורן */ return { on, side: +Math.abs(held[0] - q[0]).toFixed(1), min: +min.toFixed(1), still, pushed: +pushed.toFixed(2), free: Math.hypot(e[0] - held[0], e[1] - held[1]) > 3 };
    });
    let r = await once(); for (let k = 0; k < 4 && r.on >= 0 && r.side > 1 && r.pushed < 0.5; k++) r = await once(); // side — הגורר עבר נתיב אל העגורן שלו ועקף אותנו בצד: בוחרים אחר
    ok('גורר בנמל עוצר לפני השחקן ולא דוחף אותו, וממשיך כשהוא זז', r.on >= 0 && r.min > 4.5 && r.still && r.pushed < 0.5 && r.free, r);
  }
  if (want('lapse')) {
    await h.load();
    const r = await ev(() => { X.clean(); X.upto('m20'); X.st(300); X.T.setTime(12); X.st(20); const t0 = X.T.api('core').time().tod; X.M.start('m20', { force: true, cut: false }); X.st(70); const mid = X.T.api('core').time().tod; X.M.abort(); X.st(5); const t1 = X.T.api('core').time().tod; X.st(240); return { t0, mid, t1, t2: X.T.api('core').time().tod }; });
    ok('משימה הופסקה כשהשעון רץ אליה: השעון חוזר ולא ממשיך לרוץ', Math.abs(r.mid - r.t0) > 0.3 && Math.abs(r.t1 - r.t0) < 0.2 && Math.abs(r.t2 - r.t0) < 0.4, r);
  }
  if (want('refund')) { // שילמו על השלב מהטלפון, והמשימה שלו התחילה לפני שהבנייה נגמרה: הכסף חוזר, פעם אחת
    await h.load();
    const r = await ev(() => {
      X.clean(); const G = X.T.api('growth'); X.M._doneForTest(['m16', 'm17', 'm18', 'm19', 'm20', 'm21', 'm22', 'm23', 'm24', 'm25', 'm26', 'm27', 'm28', 'm29', 'm30', 'h2', 'h3', 'g2', 'g3', 'g4']);
      G.setStage(4); for (let i = 0; i < 12; i++) X.T.emit('job:completed', { job: 'taxi', pay: 1000, id: 'job.t' + i }); X.E.add(60000, 'בדיקה'); X.T.setTime(6.5); X.st(30);
      const m0 = X.E.money(), inv = G.invest(5), m1 = X.E.money(); X.M.start('g5', { force: true }); X.st(10);
      const led = []; X.T.on && X.T.on('money:changed', (e) => led.push(e.reason + ' ' + e.delta)); for (let i = 0; i < 400 && (X.M.active() || {}).type === 'grow'; i++) X.st(20);
      return { m0, m1, inv, m2: X.E.money(), stage: G.stage(), step: (X.M.active() || {}).stepId, led, said: X.said.filter((x) => /מחזיר/.test(x)) };
    });
    ok('המטה: שילמו מראש, והכסף חזר פעם אחת כמו שנאמר', r.m1 < r.m0 && Math.abs(r.m2 - r.m0) < 1500 && r.stage === 5 && r.said.length === 1, r);
  }
  if (want('fish') || want('cut')) {
    await h.load(); await ev(() => { X.clean(); X.upto('m21'); }); await ev(() => window.__TC3D.save('b'));
    await ev(() => { X.fin('m21'); X.hush(); const F = X.T.api('fishing'), s = F.spots().find((q) => q.water === 'pond'); if (X.P.vehicle()) X.P.exit(true); X.P.teleport(s.x, s.z, 0); X.st(10); F.start(s.id); });
    for (let i = 0; i < 8; i++) { await ev(() => X.st(5)); await new Promise((q) => setTimeout(q, 150)); }
    const r = await ev(() => { const F = X.T.api('fishing'), b0 = F.busy(), a0 = X.until(() => X.M.active(), 25), b1 = F.busy(); F.stop(); X.st(30); const b2 = F.busy(); return { b0, a0, b1, b2, a1: X.until(() => (X.M.active() || {}).id === 'm22', 30) }; });
    ok('m22 לא מתחילה באמצע דיג, ומתחילה כשמסיימים', r.b0 && r.a0 < 0 && r.b1 && r.a1 >= 0, r);
    const c = await ev(() => { X.clean(); X.upto('m25'); X.fin('m25'); X.hush(); let n = 0; while (n++ < 1500 && !X.T.api('ui').faded()) X.st(1); const okk = X.M.startJob('delivery'); X.st(120); return { n, okk, a: (X.M.active() || {}).id }; });
    ok('בזמן מעבר של הסיפור לא מתחילה עבודה', c.n < 1500 && !c.okk && c.a === 'm26', c);
  }
  ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.stack); }
await h.close(); console.log(bad ? `✗ ${bad} נכשלו` : '✓ הכול עבר'); process.exit(bad ? 1 : 0);
