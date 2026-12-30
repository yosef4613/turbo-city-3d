#!/usr/bin/env node
// הסוף של הסיפור במקשים בלבד: הצוק, נכנסים למגדלור בהליכה, מושכים את הידית (F), האור על העיר, הכתוביות עד סופן — והעיר ממשיכה.
// פעמיים: מחכים עד הסוף, ובפעם השנייה מדלגים (G). עם --race: גם המירוץ הגדול לפני כן.
//   node tests/missions/m30_end.mjs [--no-build] [--race] [--shots=dir]      (TC3D_DIST — הבנייה)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from './world_node.mjs';
import { openGame } from './human/human.mjs';
const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1] || null, has = (k) => process.argv.includes('--' + k);
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
if (!has('no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${c || !i ? '' : ' — ' + JSON.stringify(i)}`); };
const h = await openGame({ dist: DIST, shots: arg('shots'), params: '&nosave', quiet: true }), ev = h.ev;
const mode = () => ev(() => { const g = window.__m30; return g && g.debug ? g.debug().mode : null; });
try {
  await h.skipTo('m30'); await ev(() => window.__TC3D.api('missions')._doneForTest(['h1', 'h2', 'h3', 'g2', 'g3', 'g4'])); await h.save();
  if (has('race')) { const r = await h.play('m30', { force: true, maxFails: 4 }); ok('m30 מהזינוק ועד הסוף', r.ok, { why: r.why, fails: r.fails, secs: r.secs }); await h.load(); await h.step(60); }
  for (const skip of [false, true]) {
    const seen = new Set(), nm = skip ? 'בדילוג' : 'עד הסוף';
    if (skip) { await h.load(); await h.step(120); await ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); window.__H.step(30); }); }
    await ev(() => window.__TC3D.api('missions').start('m30', { force: true, from: 1 })); await h.step(10);
    let same = 0, last = '', shot = '';
    for (let g = 0; g < 160; g++) {
      const s = await h.status(); if (!s.a || s.a.id !== 'm30') break;
      const m = await mode(); if (m) seen.add(m);
      if (m === 'credits' && shot !== m) { shot = m; await h.real(1); await h.shot('credits_' + (skip ? 'skip' : 'full')); }
      const k = s.a.stepId + s.a.objective; same = k === last ? same + 1 : 0; last = k;
      if (skip && (m === 'finale' || m === 'credits')) { await h.step(40); await h.tap('mission'); await h.step(20); continue; }
      if (m === 'finale' || m === 'credits') { await h.step(120); continue; }
      await h.act(s, s.a, same);
    }
    ok(`הסוף ${nm}: הצוק, הידית, האור והכתוביות`, ['finale', 'credits'].every((x) => seen.has(x)) && (await ev(() => window.__TC3D.api('missions').isDone('m30'))), [...seen, last]);
    await h.step(300); await h.real(0.5);
    const e = await ev(() => { const T = window.__TC3D, P = T.api('player'), p = P.position(), R = T.api('city').rooms(), c = T.api('render').camera().position; T.render(); return { ctl: P.controlEnabled(), inside: R.inside(), cam: Math.hypot(c.x - p.x, c.z - p.z), x: p.x, z: p.z, faded: T.api('ui').faded(), done: T.state().missions.active }; });
    if (h.shotsDir) await h.shot('after_' + (skip ? 'skip' : 'full'));
    ok(`אחרי הסוף ${nm}: השליטה חזרה, המצלמה על יוסף, המסך פתוח`, e.ctl && e.cam < 25 && !e.faded, e);
    const p0 = await ev(() => { const R = window.__TC3D.api('city').rooms(); return R.where() || window.__TC3D.api('player').position(); }); await h.hold('up', 90);
    const p1 = await ev(() => { const R = window.__TC3D.api('city').rooms(); return R.where() || window.__TC3D.api('player').position(); });
    ok(`אחרי הסוף ${nm}: יוסף הולך`, Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.8, { p0, p1 });
  }
  ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 3));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.stack); }
await h.close(); console.log(bad ? `✗ ${bad} נכשלו` : '✓ הכול עבר'); process.exit(bad ? 1 : 0);
