#!/usr/bin/env node
// m18, מחסן 228, בעולם שאחרי m01–m17 באותו דף (שם הפותר נתקע ב-30.12: הכניסה למגה־מוטורס מ-m09 עוד נטענה): הרכב עוצר על הסמן, יורדים, והולכים במקשים אל הפתח. צריך להיכנס.
//   node tests/missions/m18_after17.mjs <בנייה> [--ids=m17]     (כל 17 המשימות: כ-4 דקות)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), dist = process.argv.slice(2).find((a) => !a.startsWith('--')) || process.env.TC3D_DIST || 'dist', idsArg = (process.argv.find((a) => a.startsWith('--ids=')) || '').slice(6);
const ids = idsArg ? idsArg.split(',') : Array.from({ length: 17 }, (_, i) => 'm' + String(i + 1).padStart(2, '0')); let bad = 0; const ok = (n, c, i) => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n} — ${JSON.stringify(i)}`); };
const server = await serve(path.resolve(dist), 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), page = await br.newPage({ viewport: { width: 640, height: 360 } });
await page.goto(server.url + '?test=missions'); await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 }); await page.addScriptTag({ content: fs.readFileSync(path.join(HERE, 'solver.js'), 'utf8') });
for (const id of ids) { const r = await page.evaluate((id) => window.__solveMission(id, {}), id); if (!r.ok || r.forced.length) ok(`${id} לפני`, false, [r.why, r.forced]); }
await page.evaluate(async () => { await window.__solveMission('m18', { onlyStep: 'm18.s1' }); });
const at = () => page.evaluate(() => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), a = M.active() || {}, p = P.position(), R = T.api('city').rooms(); return { step: a.stepId, say: a.objective, veh: !!P.vehicle(), room: R.building(), state: R.state(), me: [+p.x.toFixed(1), +p.z.toFixed(1)], target: a.target && [a.target.x, a.target.z], wanted: T.api('police').wanted(), err: R.err() }; });
ok('אחרי הבריחה: m18.s2, ברכב', (await at()).step === 'm18.s2' && (await at()).veh, await at());
// כמו הפותר: הרכב אל היעד, ועוד פעם כשהיעד עובר לפתח; ואז E ומקשים בלבד
await page.evaluate(() => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'); for (let i = 0; i < 6; i++) { const t = M.active().target; if (/^צא מהרכב/.test(M.active().objective)) break; P.teleport(t.x, t.z, P.position().heading); T.step(6); } T.input.tap('enter'); T.step(10); if (P.vehicle()) P.exit(); T.step(110); });
const b = await at(); ok('ירד ליד הפתח, וההוראה: ללכת ישר לתוך הפתח', !b.veh && /ישר לתוך הפתח/.test(b.say), b);
// מסתובבים במקשים (A/D) אל הפתח והולכים (W)
await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'), R = T.api('city').rooms(), d = R.places().find((q) => q.id === 'port').doors[0], I = T.input; for (let i = 0; i < 500 && R.state() === 'out'; i++) { const p = P.position(), e = Math.atan2(Math.sin(Math.atan2(d.sill[0] - p.x, -(d.sill[1] - p.z)) - p.heading), Math.cos(Math.atan2(d.sill[0] - p.x, -(d.sill[1] - p.z)) - p.heading)); I.release('left'); I.release('right'); if (Math.abs(e) > 0.12) I.hold(e > 0 ? 'right' : 'left'); if (Math.abs(e) < 1) I.hold('up'); else I.release('up'); T.step(2); } I.clear(); });
for (let i = 0; i < 60 && (await at()).state === 'entering'; i++) { await page.waitForTimeout(300); await page.evaluate(() => window.__TC3D.step(2)); }
const c = await at(); ok('הלך במקשים ונכנס למחסן, והמשימה התקדמה', c.state === 'in' && c.room === 'port' && c.step === 'm18.s3', c);
await br.close(); await server.close(); process.exit(bad ? 1 : 0);
