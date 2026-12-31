#!/usr/bin/env node
// מירוצים וקפיצות (r8-story-c, בודק ד): הספירה אחרי ששוקי סיים לדבר, ביטול ב-G, הסמן לא נעלם בגלל משימת צד,
// אין קנסות תנועה באמצע מירוץ, ודריפט מתחיל בתוך האזור.
//   node tests/missions/side_races.mjs [--no-build] [--shots=dir]      (TC3D_DIST — הבנייה)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, readJson } from './world_node.mjs';
import { openGame } from './human/human.mjs';
const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1] || null;
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${c || !i ? '' : ' — ' + JSON.stringify(i)}`); };
const h = await openGame({ dist: DIST, shots: arg('shots'), params: '&nosave&nomenu', quiet: true }), ev = h.ev;
try {
  await h.skipTo('m16');
  await ev(() => {
    const T = window.__TC3D, M = T.api('missions'), X = window.X = { T, M, P: T.api('player'), V: T.api('vehicles'), E: T.api('economy'), said: [] };
    const U = T.api('ui'), f = U.toast; U.toast = (...a) => { X.said.push(String(a[0])); return f.apply(U, a); };
    X.st = (n) => window.__H.step(n); X.g = () => window.__H.tap('mission', 3);
    X.talk = () => !!T.api('npc').conversing() || M._comms.busy();
    T.api('police').clear('test'); T.setTime(11); X.st(60);
  });
  if (!(await h.status()).vid) await h.nearestCar(400);
  if (!(await h.status()).vid) await ev(() => { const p = X.P.position(), v = X.V.spawn('sedan', { x: p.x + 3, z: p.z, heading: 0 }, { driver: 'none' }); X.P.enter(v, true); X.st(30); });
  const R = readJson('data/activities/races.json').races.find((r) => r.id === 'race_promenade');
  // משימת צד פתוחה — והמירוץ עדיין מסומן
  const of = await ev(() => { X.M.abort(); X.st(60); return X.M.available().map((a) => a.id); });
  ok('יש גם משימת צד וגם מירוץ בסמנים', of.some((x) => x.startsWith('gig:')) && of.some((x) => x.startsWith('race:')), of);
  // הזינוק
  await ev((s) => { X.P.teleport(s.x, s.z, s.heading); X.st(60); X.M.start('race:race_promenade', { force: true }); X.st(5); }, R.start);
  const c = await ev(() => { const log = []; let t = 0, both = 0, cnt = -1, run = -1, talked = 0; while (t < 60 * 60 && run < 0) { X.st(5); t += 5; const a = X.M.active(), k = X.talk(); if (k) talked = t; if (a && a.phase === 'count') { if (cnt < 0) cnt = t; if (X.T.api('npc').conversing()) both++; } if (a && a.phase === 'run') run = t; } return { talked, cnt, run, both, log }; });
  ok('הספירה מתחילה אחרי ששוקי סיים לדבר', c.cnt > 60 && c.run > c.cnt && c.both === 0, c);
  if (h.shotsDir) await h.shot('start');
  const near = await ev(() => { const p = X.P.position(), h0 = p.heading, N = X.T.api('npc').get('shuki'); if (!N || N.visible === false) return null; const dx = N.x - p.x, dz = N.z - p.z; return { f: dx * Math.sin(h0) - dz * Math.cos(h0), r: Math.abs(dx * Math.cos(h0) + dz * Math.sin(h0)) }; });
  ok('שוקי לא עומד מול הרכב בזינוק', !near || near.f < 0 || near.f > 40 || near.r > 2.2, near);
  // תנועה: אדום ומהירות במירוץ — בלי קנס
  const pol = await ev(() => { const t = []; X.T.api('police').setEnabled(true); return X.T.api('police').fair().mission; });
  ok('המשטרה יודעת שזה מירוץ', pol === 'race:race_promenade', pol);
  // ביטול ב-G פעמיים
  const g = await ev(() => { X.said.length = 0; X.g(); X.st(30); const a1 = !!X.M.active(); X.g(); X.st(30); return { a1, a2: !!X.M.active(), said: X.said, ctl: X.P.controlEnabled() }; });
  ok('G פעמיים מבטל את המירוץ', g.a1 && !g.a2 && g.ctl && g.said.some((x) => /G שוב מבטל את המירוץ/.test(x)), g);
  const rv = await ev(() => { X.st(60 * 5); const p = X.P.position(); return X.V.list().filter((v) => v.driver === 'ai' && /rival|festival|shuki/.test(v.type) && Math.hypot(v.x - p.x, v.z - p.z) < 60).length; });
  ok('היריבים לא נשארים על הכביש', rv === 0, rv);
  // דריפט: מתחיל כשנכנסים לאזור, בלי קפיצה למרכז
  const dz = readJson('data/activities/races.json').races.find((r) => r.id === 'drift_port');
  const d = await ev((s) => { X.P.teleport(s.x, s.z, s.heading); X.st(60); const p0 = X.P.position(); X.M.start('race:drift_port', { force: true }); let i = 0; while (i++ < 700 && (X.M.active() || {}).phase !== 'run') X.st(5); const p = X.P.position(), a = X.M.active(); const r = { ph: a && a.phase, d: Math.hypot(p.x - p0.x, p.z - p0.z) }; X.said.length = 0; X.M.abort(); return r; }, dz.start);
  ok('דריפט: הספירה מתחילה בסמן, בלי נסיעה ובלי קפיצה', d.ph === 'run' && d.d < 15, d);
  ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 3));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.stack); }
await h.close(); console.log(bad ? `✗ ${bad} נכשלו` : '✓ הכול עבר'); process.exit(bad ? 1 : 0);
