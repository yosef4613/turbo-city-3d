#!/usr/bin/env node
// כמה עולה הדיג: קריאות ציור ומשולשים שמתווספים בזמן דיג (עד 12 ו-15 אלף), שיידרים חדשים באמצע דיג (0), וזמן כשלא דגים.
// TC3D_DIST=<בנייה> node tests/fishing/cost.mjs [--q=low] [--tod=12]
import { launch, open } from './kit.mjs';
const q = (process.argv.find((a) => a.startsWith('--q=')) || '--q=low').slice(4), L = await launch(), g = await open(L, { quality: q, tod: (process.argv.find((a) => a.startsWith('--tod=')) || '--tod=12').slice(6) }); let fail = 0;
const ok = (n, c, i) => { console.log(`${c ? '✓' : '✗'} ${n} — ${i}`); if (!c) fail++; };
await g.at(841, 1050); await g.ready(); await g.page.evaluate(() => window.__TC3D.api('fishing').load().then((m) => m.ready)); await g.step(1, true); await g.step(0.1, true);
// אותה תמונה בדיוק, פעם עם הדיג ופעם בלי: מסתירים את מה שהדיג הוסיף
const diff = () => g.page.evaluate(() => { const T = window.__TC3D, R = T.api('render').renderer(), S = T.api('render').scene(), loop = T.engine.loop; const mine = ['fishing-shore'].map((n) => S.getObjectByName(n)).filter(Boolean), rod = []; S.getObjectByName('yosef-root').traverse((o) => { if (/^rod-|^net$/.test(o.name)) rod.push(o); });
  // 4 פריימים, כל אחד נספר לבד (render מאפס את המונה בכל פריים), וממוצע: יש מעברים שמצוירים רק בכל פריים שני
  const run = () => { let c = 0, t = 0; for (let i = 0; i < 4; i++) { loop.step(0, true); c += R.info.render.calls; t += R.info.render.triangles; } return [c / 4, t / 4]; };
  run(); const L = [...mine, ...rod].map((o) => [o, o.layers.mask]); for (const [o] of L) o.traverse((c) => { c.userData.m0 = c.layers.mask; c.layers.mask = 0; }); const b = run(); for (const [o] of L) o.traverse((c) => { c.layers.mask = c.userData.m0; }); const a = run(); return { calls: a[0] - b[0], tris: a[1] - b[1], programs: R.info.programs.length, frame: a[0] }; });
const p0 = await g.page.evaluate(() => window.__TC3D.api('render').renderer().info.programs.length);
let max = { calls: 0, tris: 0 }; const see = async (n) => { const d = await diff(); console.log('  ' + n, JSON.stringify(d)); max.calls = Math.max(max.calls, d.calls); max.tris = Math.max(max.tris, d.tris); return d; };
await g.press('KeyF'); await g.step(1); await g.step(0.7, true); await see('הכנה'); await g.cast(); await g.step(0.5); await see('המתנה'); await g.until('bite', 20); await g.step(0.1); await see('נשיכה'); await g.press('KeyF'); await g.step(0.8, true); await see('מאבק');
await g.fight(); await g.step(0.6, true); await see('רשת'); await g.until('show', 6); await g.step(1, true); const e = await see('הדג ביד');
ok('עד 12 קריאות ציור', max.calls <= 12, max.calls); ok('עד 15 אלף משולשים', max.tris <= 15000, max.tris);
ok('אפס שיידרים חדשים מרגע שמתחילים לדוג', e.programs === p0, `${p0} → ${e.programs}`);
await g.press('KeyF'); await g.until('aim', 5); await g.press('KeyE'); await g.step(0.5);
const idle = await g.page.evaluate(() => { const T = window.__TC3D; T.api('player').teleport(1500, 1500, 0); T.engine.loop.step(120, false); T.timing(true); T.engine.loop.step(1200, false); const t = T.takeTiming().fishing || { u: 0, f: 0 }; T.timing(false); const S = T.api('render').scene(), o = S.getObjectByName('fishing-shore'); return { ms: (t.u + t.f) / 1200, visible: !!(o && o.visible) }; });
ok('כשלא דגים: כלום לא מצויר, והזמן זניח', !idle.visible && idle.ms < 0.02, `${idle.ms.toFixed(4)} מ"ש לצעד`);
console.log(g.errors.slice(0, 3).join(' | ')); await L.close(); process.exit(fail ? 1 : 0);
