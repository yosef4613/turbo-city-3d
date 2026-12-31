#!/usr/bin/env node
// לוגואים עשירים (brands/art.js): במסך הטעינה — מה שליד השחקן; אחר כך כל השאר ברקע, גם בנסיעה, בהדבקות קצרות. בלי קובצי art_ — עובר מיד.
//   TC3D_DIST=<בנייה> node tests/city/art_logos.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${x !== '' ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`); };
const ids = fs.readdirSync(path.join(ROOT, 'quarry/brands/data')).filter((f) => /^art_/.test(f)).map((f) => f.slice(4, -3)); if (!ids.length) { console.log('✓ אין עדיין לוגואים כאלה'); process.exit(0); }
const s = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 800, height: 450 } }), err = [], req = [];
p.setDefaultTimeout(300000); p.on('pageerror', (e) => err.push(e.message)); p.on('request', (r) => { const m = /art_(\w+)-/.exec(r.url()); if (m) req.push(m[1]); });
await p.goto(s.url + '?test&nosave&nomenu&quality=low&tod=12'); await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
const st = () => p.evaluate(() => window.__TC3D.api('city').artLogos()), run = async (n) => { for (let k = 0; k < n; k++) { await p.evaluate(() => window.__TC3D.step(10)); await p.waitForTimeout(40); } };
const st0 = await st(), T0 = Date.now(); ok('במסך הטעינה נטענו רק מי שליד השחקן', !!st0 && st0.total > 0 && st0.done < st0.total, st0);
// בנסיעה אמיתית: הלוגואים ממשיכים להגיע, וכל הדבקה קצרה
await p.evaluate(() => { const T = window.__TC3D, C = T.api('city'), q = T.api('player').position(), r = C.nearestRoad(q.x, q.z, 200); if (r) T.api('player').teleport(r.x, r.z, r.heading || 0); T.step(5); T.input.hold('up'); });
// הדקה הראשונה: לוגואים רחוקים נטענים בהפסקות (עד רבע מהזמן), לא ברצף שתופס ליבה שלמה
let last = st0.done, t0 = Date.now(), quiet = 0; while (Date.now() - t0 < 24000) { await run(2); const q = await st(); if (!q.busy) quiet++; else quiet -= 1; last = q.done; }
ok('בהתחלה בהפסקות: פחות מלוגו לשנייה, ורוב הזמן בלי עבודה', last - st0.done < 24 && quiet > 0, { loaded: last - st0.done, quiet }); await p.evaluate(() => window.__TC3D.api('city').artLogos(true));
let top = 0, inDrive = 0, d0 = (await st()).done; for (let k = 0; k < 700; k++) { await run(1); const v = Math.abs(await p.evaluate(() => window.__TC3D.api('player').position().speed)), n = (await st()).done; top = Math.max(top, v); if (v > 5 && n > d0) inDrive += n - d0; d0 = n; if (n >= st0.total) break; if (v < 1 && k % 30 === 29) await p.evaluate(() => { const T = window.__TC3D, r = T.api('city').nearestRoad(2003 + Math.random() * 300, 1660, 300); if (r) T.api('player').teleport(r.x, r.z, r.heading || 0); }); }
const s1 = await st(), sec = (Date.now() - T0) / 1000; await p.evaluate(() => window.__TC3D.input.clear && window.__TC3D.input.clear());
ok('בנסיעה: הלוגואים ממשיכים להגיע', top > 5 && (inDrive > 0 || st0.total - st0.done < 3), { top: Math.round(top), inDrive }); ok('כולם על השלטים', s1.done >= st0.total, { ...s1, sec: Math.round(sec) }); ok('הדבקה בממוצע עד 1 מ"ש, ולכל היותר אחת למאה מעל 2 (רעש של המחשב)', s1.pasteAvg <= 1 && s1.over <= Math.ceil(s1.n / 100), { over: s1.over, avg: +s1.pasteAvg.toFixed(2), max: +s1.paste.toFixed(2), n: s1.n });
ok('בלי שגיאות', !err.length, err.slice(0, 2)); await b.close(); await s.close(); process.exit(bad ? 1 : 0);
