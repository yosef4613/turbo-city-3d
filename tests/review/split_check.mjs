#!/usr/bin/env node
// הקומפילציה המפוצלת (render/index.js: compileLater): כמה תוכניות במסך הטעינה וכמה אחריו, שהמשחק מתחיל רק כשהכול מוכן,
// ושבנסיעה לא נוספת אף תוכנית. כתובת רגילה עם מסך פתיחה (לא ‎?test). ‏node tests/review/split_check.mjs <בנייה> [--fast — לוחצים מיד] [--rate 5.2] [--split 0|1] [--part 0|1] [--brief] [--save x,z]
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d), FAST = argv.includes('--fast');
const s = await serve(argv[0], 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const cx = await br.newContext({ viewport: { width: 480, height: 270 } }), p = await cx.newPage(), errs = [];
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || /קומפילציה|נכשל|הגשה מוקדמת/.test(m.text())) errs.push(m.text().slice(0, 200)); });
await p.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype; const L = window.__L = { links: [], ready: 0 }; const f = P.linkProgram;
  P.linkProgram = function (x) { L.links.push(Math.round(performance.now())); return f.call(this, x); };
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () {};
});
// ‎--save x,z — קודם שומרים משחק במקום הזה (דף ‎?test&persist באותו דפדפן), ואז נכנסים דרך "המשך"
const SAVE = arg('--save', null);
if (SAVE) {
  const q = await cx.newPage(), [x, z] = SAVE.split(',').map(Number);
  await q.goto(s.url + '?test&persist&nomenu&rq=low'); await q.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
  console.log('נשמר', await q.evaluate(([x, z]) => { const T = window.__TC3D, P = T.api('player'); if (P.mode() === 'drive') { P.exit(); T.step(90); } P.teleport(x, z, 0); T.step(120); const ok = T.api('core').save('slot1') && T.api('core').save('auto'); const w = P.position(); return [ok, Math.round(w.x), Math.round(w.z)]; }, [x, z])); await q.close();
}
const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(arg('--rate', 1)) });
await p.goto(s.url + '?rq=low&diag' + (arg('--part','') ? '&part=' + arg('--part','') : '') + (arg('--split', '') ? '&split=' + arg('--split', '') : ''));
const btn = () => p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /משחק חדש/.test(x.textContent) && x.offsetParent !== null); return !!b; });
while (!(await btn())) await p.waitForTimeout(100);
const at = () => p.evaluate(() => ({ t: Math.round(performance.now()), n: window.__L.links.length, last: window.__L.links.at(-1), overlay: !!document.querySelector('.tc-gl-lost') && getComputedStyle(document.querySelector('.tc-gl-lost')).display !== 'none' && document.querySelector('.tc-gl-lost').textContent }));
const menu = await at(); console.log('מסך הפתיחה', JSON.stringify(menu));
console.log('מתי הוגשו (שניות → כמה עד אז):', await p.evaluate(() => { const l = window.__L.links, o = []; for (let t = 1000; t < l.at(-1) + 1000; t += 1000) { const n = l.filter((x) => x < t).length; if (n !== (o.at(-1) || [0, 0])[1]) o.push([t / 1000, n]); } return o.map((x) => x.join('→')).join('  '); }));
const BRIEF = argv.includes('--brief'); if (BRIEF) { console.log(errs.join('\n')); await br.close(); await s.close(); process.exit(0); } // רק עד מסך הפתיחה
if (!FAST) { let prev = -1, same = 0; while (same < 25) { await p.waitForTimeout(200); const a = await at(); same = a.n === prev ? same + 1 : 0; prev = a.n; } console.log('אחרי המתנה', JSON.stringify(await at())); }
// הלחיצה: אותו נתיב כמו שחקן — משחק חדש → משבצת ריקה → דילוג על הסרט
const click = (re) => p.evaluate((q) => { const b = [...document.querySelectorAll('button')].find((x) => new RegExp(q).test(x.textContent) && x.offsetParent !== null); if (b) b.click(); return !!b; }, re);
const modes = () => p.evaluate(() => (window.__TC3D ? window.__TC3D.api('core').mode() : document.body.className));
if (SAVE) console.log('המשך', await click('המשך')); else { await click('משחק חדש'); await p.waitForTimeout(300); console.log('משבצת', await click('משבצת ריקה')); }
let held = 0, n0 = 0;
for (let i = 0; i < 60; i++) { await p.waitForTimeout(250); await p.keyboard.press('Escape'); await click('דילוג|לדלג|דלג|המשך'); const a = await at(); if (a.overlay) held++; n0 = a.n; if (i % 10 === 0 || (SAVE && i < 8)) console.log(`+${((i + 1) * 0.25).toFixed(1)} שנ'`, JSON.stringify(a)); }
console.log(`שכבת "עוד רגע" נראתה ב-${held} דגימות; תוכניות ${n0}`);
await p.keyboard.down('ArrowUp'); await p.waitForTimeout(12000); await p.keyboard.up('ArrowUp');
const end = await at(); console.log('אחרי 12 שנ\' של נסיעה', JSON.stringify(end), end.overlay ? '✗ השכבה נשארה' : '✓ בלי שכבה', end.n === n0 ? '✓ אף תוכנית חדשה' : `✗ ${end.n - n0} תוכניות חדשות`);
console.log('שגיאות', errs.length, errs.slice(0, 5));
await br.close(); await s.close();
