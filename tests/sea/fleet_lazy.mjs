#!/usr/bin/env node
// הסירות העוגנות לא מתחממות לפני התפריט: רחוק מהמרינה אין להן תוכנית, ובדרך אליה הן מתקמפלות מוסתרות, לפני שהן נראות. TC3D_DIST=<בנייה> node tests/sea/fleet_lazy.mjs
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const s = await serve(process.env.TC3D_DIST || 'dist', 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: 320, height: 180 } }), errs = [];
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
let bad = 0; const ok = (t, c, x = '') => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + t + (x !== '' ? ' — ' + x : '')); };
await p.goto(s.url + '?test&realidle&nosave&nomenu&rq=low&tod=12&seed=3'); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const look = () => p.evaluate(() => { const T = window.__TC3D, R = T.api('render'); let f = null; R.scene().traverse((o) => { if (o.name === 'boats-fleet') f = o; }); return { in: !!f, vis: !!f && f.visible, n: R.renderer().info.programs.filter((q) => /boats-fleet/.test(q.cacheKey + q.name)).length, d: Math.round(Math.hypot(R.camera().position.x - 888, R.camera().position.z - 1050)) }; });
const go = async (x, z, n = 12) => { await p.evaluate(([x, z]) => { const P = window.__TC3D.api('player'); if (P.mode() === 'drive') P.exit(true); P.teleport(x, z, Math.atan2(888 - x, z - 1050)); }, [x, z]); for (let i = 0; i < n; i++) { await p.evaluate(() => window.__TC3D.step(6)); await p.waitForTimeout(80); } };
let r = await look(); ok('בהתחלה: אין לסירות תוכנית', !r.in && r.n === 0, JSON.stringify(r));
await go(2300, 1300); r = await look(); ok('רחוק (1.4 ק"מ): עדיין אין', r.n === 0, JSON.stringify(r));
await go(2150, 1100, 40); r = await look(); ok('עומדים ב-1.26 ק"מ: מתקמפלות, ועוד לא נראות', r.n > 0 && !r.vis, JSON.stringify(r)); const n0 = r.n;
await go(1240, 1080, 1); let k = 0; for (; k < 150; k++) { await p.evaluate(() => window.__TC3D.step(6)); await p.waitForTimeout(80); r = await look(); if (r.vis) break; } ok('ב-350 מ\': הסירות מוצגות', r.vis, `אחרי ${k * 6} צעדים ` + JSON.stringify(r) + ' ' + JSON.stringify(await p.evaluate(() => window.__TC3D.api('boats').info().fleet || null))); ok('בלי תוכנית חדשה ברגע ההופעה', r.n === n0, `${n0} → ${r.n}`);
ok('בלי שגיאות', !errs.length, errs.slice(0, 2).join(' | ')); await br.close(); console.log(bad ? 'נכשלו ' + bad : 'הכול עבר'); process.exit(bad ? 1 : 0);
