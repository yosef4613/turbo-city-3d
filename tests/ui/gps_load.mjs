#!/usr/bin/env node
// טעינה באמצע המשחק: היעד שסומן ידנית במפה לא נשאר, והיעד של המשימה שנטענה מופיע.   node tests/ui/gps_load.mjs [--dist=]
import { openGame } from '../missions/human/human.mjs';
const h = await openGame({ quiet: true, dist: (process.argv.find((a) => a.startsWith('--dist=')) || '').slice(7) || process.env.TC3D_DIST });
let bad = 0; const ok = (n, c, i) => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n} — ${JSON.stringify(i)}`); };
const gps = () => h.ev(() => { const g = window.__TC3D.api('ui').gps(); return g && { x: Math.round(g.x), z: Math.round(g.z) }; });
const mark = () => h.ev(() => window.__TC3D.api('ui').setGps({ x: 1582, z: 2400, label: 'סימון' }, { user: true }));
await h.ev(() => window.__TC3D.save('g0')); await mark(); const a = await gps(); await h.ev(() => window.__TC3D.load('g0')); await h.step(60); const b = await gps();
ok('בלי משימה: הסימון נעלם אחרי הטעינה', a && a.x === 1582 && !b, { a, b });
await h.skipTo('m04'); await h.ev(() => window.__TC3D.api('missions').start('m04', { force: true })); await h.step(600);
for (let k = 0; k < 60 && !(await gps()); k++) await h.step(60);
const m0 = await gps(); await h.ev(() => window.__TC3D.save('g1')); await mark(); const m1 = await gps(); await h.ev(() => window.__TC3D.load('g1')); await h.step(300); const m2 = await gps(), t = (await h.status()).a;
ok('במשימה: אחרי הטעינה היעד הוא של המשימה', m0 && m1.x === 1582 && m2 && m2.x === m0.x && m2.z === m0.z, { m0, m1, m2, step: t && t.stepId });
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); await h.close(); process.exit(bad ? 1 : 0);
