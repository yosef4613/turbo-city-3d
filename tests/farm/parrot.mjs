#!/usr/bin/env node
// התוכי של חנות החווה: מברך בכניסה, F לידו — מדבר, ומספר מי מחכה לטיפול; החנות עצמה עדיין נפתחת ב-F. --no-build [--shots=<תיקייה>]
import path from 'node:path';
import fs from 'node:fs';
import { start, ok, arg, shop } from './lib.mjs';
const dir = arg('shots', null); if (dir) fs.mkdirSync(dir, { recursive: true });
const S = await start({ query: 'quality=low&tod=11', viewport: { width: 1280, height: 720 } }), { page, step, key } = S, E = (f, a) => page.evaluate(f, a), sub = () => E(() => { const e = document.querySelector('.sub'); return e ? e.textContent : ''; });
const draw = (n = 6) => E((n) => { for (let i = 0; i < n; i++) { __F.st(1); __TC3D.render(); } }, n), prompt = () => E(() => { const e = document.querySelector('.actprompt'); return e && e.classList.contains('on') ? e.textContent : ''; });
await E(() => __F.go(25.3, 24.4, Math.PI)); await draw(12); const hi = await sub(); ok('נכנסים — התוכי אומר שלום', /שלום/.test(hi), hi); ok('הוא על המוט, מצויר', await E(() => { const b = __F.A('farm').herd().bird; return b.mesh.visible && b.near(); }));
if (dir) { await page.screenshot({ path: path.join(dir, 'parrot.png') }); await E(() => { const [x, z] = __F.W(25.1, 24.3), y = __F.A('farm').herd().bird.mesh.userData.y; const [a, b] = __F.W(25.35, 22.7); __F.A('render').setCameraOverride({ x, y: y + 1.65, z, lx: a, ly: y + 1.25, lz: b, fov: 42 }); }); await draw(3); await page.screenshot({ path: path.join(dir, 'parrot_near.png') }); await E(() => __F.A('render').setCameraOverride(null)); }
const p = await prompt(); await key(page, 'KeyF'); await draw(4); const a = await sub(); await E(() => { const r = __F.A('farm').herd().rules; r.S.pens.sheep.food = 0; }); await step(page, 100); await key(page, 'KeyF'); await draw(4); const b = await sub(); await key(page, 'KeyF'); await draw(4); const c = await sub(); ok('F לידו: מדבר, כל פעם דבר אחר', /קוקי/.test(p) && a !== b && b !== c, [p, a, b, c].join(' | ')); ok('ומספר מי מחכה לטיפול', /רוצים לאכול|מים|ביצים בקנים/.test(a + b + c));
await E(() => __F.go(21, 25)); await step(page, 20); await key(page, 'KeyF'); await page.waitForTimeout(600); ok('ליד הדלפק: החנות נפתחת כרגיל', !!(await shop(page)));
ok('בלי שגיאות', !S.errors.length, S.errors.slice(0, 3).join(' | ')); await S.end();
