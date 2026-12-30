// נטענים בדיוק על סף המגדלור (m24, m30): הולכים ישר עם W ונכנסים; ומי שרק עומד על הסף — נכנס לבד אחרי 10 שנ', ולא נתקע.
// שימוש: node tests/missions/door_after_load.mjs --dist=<בנייה>
import { openGame } from './human/human.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const h = await openGame({ dist: opt('dist', process.env.TC3D_DIST || 'dist'), quiet: true, params: '&persist&flow' }); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const inn = () => h.ev(() => window.__H.inRoom());
await h.ev(() => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'); T.step(20); if (M.active()) M.abort(); M._doneForTest(Array.from({ length: 23 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'))); T.setTime(23); M.start('m24', { force: true, cut: true }); T.stepOnly(30); if (P.vehicle()) P.exit(true); P.teleport(209, 2050, -Math.PI / 2); M.advance(); T.stepOnly(90); });
for (const [n, d] of [['עמד רחוק', 209], ['עמד על הסף', 205.2]]) {
  await h.ev((x) => { const T = window.__TC3D, P = T.api('player'); P.teleport(x, 2050, -Math.PI / 2); T.stepOnly(5); T.save('auto'); }, d);
  await h.reopen(); for (let k = 0; k < 20 && !(await h.status()).a; k++) await h.step(30);
  const s = await h.status(); await h.ev(([x, z]) => window.__H.look(x, z), [198, 2050]);
  await h.ev(() => window.__H.hold('up')); let t = 0; while (t < 8 && !(await inn())) { await h.step(15); t += 0.25; } await h.ev(() => window.__H.release('up'));
  ok(`${n}, דף חדש, W קדימה — בפנים`, await inn(), JSON.stringify({ step: s.a && s.a.stepId, x: +s.p.x.toFixed(1), sec: t }));
  if (await inn()) { await h.ev(() => { window.__TC3D.api('city').rooms().exit(); window.__TC3D.stepOnly(60); }); }
}
await h.ev(() => { const T = window.__TC3D, P = T.api('player'); P.teleport(205.4, 2051.2, -Math.PI / 2); T.stepOnly(60); });
if (await inn()) await h.ev(() => { window.__TC3D.api('city').rooms().exit(); window.__TC3D.stepOnly(60); });
{ let t = 0; while (t < 16 && !(await inn())) { await h.step(30); t += 0.5; } ok('רק עומדים ליד הדלת — נכנסים לבד', await inn(), t + " שנ'"); }
await h.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
