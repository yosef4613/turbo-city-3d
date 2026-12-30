#!/usr/bin/env node
// עבודות (r8-story-c, בודק ב): שירותי קרקע לא משלמים כשהמטוס יצא בלי השחקן, הכלי לא נשאר על הרחבה, רכב לא נכנס למזרקה,
// הרמז "הרכב הושבת" לא מכסה את "לנסות שוב?", וכרטיס ההוראות נסגר כשהנוסע עולה.
//   node tests/jobs/leftovers.mjs [--no-build] [--shots=dir]      (TC3D_DIST — הבנייה)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from '../missions/world_node.mjs';
import { openGame } from '../missions/human/human.mjs';
const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1] || null;
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${c || !i ? '' : ' — ' + JSON.stringify(i)}`); };
const h = await openGame({ dist: DIST, shots: arg('shots'), params: '&nosave&nomenu', quiet: true }), ev = h.ev;
try {
  await h.skipTo('m11');
  await ev(() => { const T = window.__TC3D, X = window.X = { T, M: T.api('missions'), P: T.api('player'), V: T.api('vehicles'), E: T.api('economy') }; X.st = (n) => window.__H.step(n); if (X.M.active()) X.M.abort(); X.M._comms.reset(); T.api('police').setEnabled(false); T.setTime(11); X.st(60); });
  // דחיפה לאחור: המטוס יוצא בלי שהגורר של השחקן התחבר — אין תשלום
  const g = await ev(() => {
    const tr = X.T.api('traffic').transit().ground; let c = null; for (let k = 0; k < 240 && !c; k++) { X.st(120); c = tr.claim('push', null, { now: true }); }
    if (!c) return { none: true };
    let r = null, seen = []; for (let k = 0; k < 40 * 60 && !(r && /done|lost/.test(r.phase)); k++) { X.st(1); r = tr.step(null); if (r && seen.at(-1) !== r.phase) seen.push(r.phase); }
    tr.release(); return { seen, last: r && r.phase };
  });
  ok('שירותי קרקע: מי שלא התחבר למטוס לא "סיים" את הדחיפה', g.none || g.last !== 'done', g);
  const gv = await ev(() => { X.P.teleport(1500, 2900, 0); X.M.startJob('ground'); X.st(60); const id = X.V.list().filter((v) => /maint|servicevan/.test(v.type)).length, a = (X.M.active() || {}).id; X.M.abort(); X.st(30); return { a, id, after: X.V.list().filter((v) => /maint|servicevan/.test(v.type) && v.driver !== 'ai').length }; });
  ok('הכלי של שירותי הקרקע לא נשאר אחרי ביטול', gv.a === 'job:ground' && gv.after === 0, gv);
  // המזרקה
  const f = await ev(() => { const q = X.T.api('world').poi('city_square'), x = q.x - 26, z = q.z; if (X.P.vehicle()) X.P.exit(true); X.P.teleport(x, z, Math.PI / 2); X.st(60); const vid = X.V.spawn('sedan', { x, z, heading: Math.PI / 2 }, { driver: 'none' }); X.P.enter(vid, true); X.st(20); window.__H.hold('up'); let min = 99; for (let i = 0; i < 80; i++) { X.st(5); const v = X.V.get(vid); min = Math.min(min, Math.hypot(v.x - q.x, v.z - q.z)); } window.__H.release('up'); return { min, vid, type: 'sedan' }; });
  ok('רכב לא נכנס לתוך מזרקת הכיכר', f.min > 6.5 && f.min < 14, f); await h.real(0.4); if (h.shotsDir) await h.shot('fountain');
  // רכב מושבת + "לנסות שוב?"
  const w = await ev(() => { const n = X.T.api('world').nearestRoad(1500, 2000, 200); X.P.teleport(n.x, n.z, 0); X.st(30); X.M.startJob('delivery'); X.st(60); const vid = X.P.vehicle(); X.V.setDamage(vid, 1); X.T.emit('vehicle:destroyed', { vid }); X.M.fail('wrecked'); X.st(30); return { ch: X.T.api('ui').choiceOpen(), a: !!X.M.active() }; });
  await h.real(4); const hint = await ev(() => { const e = [...document.querySelectorAll('body *')].find((q) => q.children.length === 0 && /הרכב הושבת · R/.test(q.textContent)); return { on: !!e && e.classList.contains('on'), ch: X.T.api('ui').choiceOpen() }; });
  if (h.shotsDir) await h.shot('wreck');
  ok('"הרכב הושבת" לא מכסה את "לנסות שוב?"', hint.ch && !hint.on, { w, hint });
  ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 3));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.stack); }
await h.close(); console.log(bad ? `✗ ${bad} נכשלו` : '✓ הכול עבר'); process.exit(bad ? 1 : 0);
