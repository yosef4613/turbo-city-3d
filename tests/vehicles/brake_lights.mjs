#!/usr/bin/env node
// אורות הבלם, במקשים אמיתיים: רווח (בלם) מדליק, S (בלם יד) מדליק, W לא, רוורס לא (ומדליק כשבולמים אותו), רכב חונה לא — יום ולילה.
// node tests/vehicles/brake_lights.mjs [--m wagon,semi] [--shots dir]   (TC3D_DIST=בנייה)
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : d);
const OUT = arg('shots', ''); if (OUT) fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await browser.newPage({ viewport: { width: 800, height: 450 }, deviceScaleFactor: 1 }), errs = [];
p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(300000);
await p.goto(`${server.url}?test&keys&nosave&nomenu&seed=3&weather=clear&rq=medium&tod=${arg('tod', 12)}`);
await p.waitForFunction(() => document.body.dataset.state === 'ready');
const step = (k) => p.evaluate((k) => window.__TC3D.step(k), k);
const lit = () => p.evaluate(() => { const T = window.__TC3D, V = T.api('vehicles'), t = V.telemetry(T.api('player').vehicle()); const q = V.get(T.api('player').vehicle()); return { on: t.brakeLight, kmh: t.kmh, v: t.speed, hb: t.handbrake, drift: Math.abs(t.drift), h: q.heading, x: q.x, z: q.z, skid: t.slip }; });
const hold = async (keys, n) => { for (const k of keys) await p.keyboard.down(k); await step(n); const r = await lit(); return r; };
const up = async (keys) => { for (const k of keys) await p.keyboard.up(k); };
for (const t of arg('m', 'wagon,semi,motorbike').split(',')) {
  await p.evaluate(async (t) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), n = T.api('city').nearestRoad(985, 1180, 300);
    T.api('traffic').setDensity(0); if (P.mode() === 'drive') P.exit(true); for (const v of V.list()) V.despawn(v.id);
    P.teleport(n.x, n.z, n.heading || 0); T.step(30);
    const id = V.spawn(t, { x: n.x, z: n.z, heading: n.heading || 0 }, { driver: 'none', color: '#2a4f8f' }); P.enter(id, { instant: true }); T.step(60);
  }, t);
  const idle = await lit(); ok(`${t}: עומד בלי מקש — כבוי`, !idle.on);
  const go = await hold(['KeyW'], 320); ok(`${t}: W — נוסע, כבוי`, !go.on && go.kmh > 14, go.kmh + ' קמ"ש');
  if (OUT) await p.screenshot({ path: path.join(OUT, `${t}_1_go.png`) });
  await up(['KeyW']); const sp = await hold(['Space'], 12); ok(`${t}: רווח — דולק`, sp.on === true, sp.kmh + ' קמ"ש');
  if (OUT) await p.screenshot({ path: path.join(OUT, `${t}_2_space.png`) });
  ok(`${t}: רווח — בלם רגיל, לא בלם יד`, !sp.hb);
  await step(260); const st = await lit(); ok(`${t}: רווח עד העצירה — נשאר דולק`, st.on === true && st.kmh < 3, st.kmh + ' קמ"ש');
  await up(['Space']); await step(6); ok(`${t}: עזב — כבוי`, !(await lit()).on);
  await hold(['KeyW'], 150); await up(['KeyW']); const s = await hold(['KeyS'], 10); ok(`${t}: S — דולק`, s.on === true && s.v > 0, s.kmh + ' קמ"ש');
  ok(`${t}: S בנסיעה — בלם יד`, s.hb === true);
  await step(330); const rev = await lit(); ok(`${t}: S ממשיך לרוורס — כבוי`, !rev.on && rev.v < -1, rev.v.toFixed(1) + ' מ/ש');
  await up(['KeyS']); const w = await hold(['KeyW'], 4); ok(`${t}: W עוצר את הרוורס — דולק`, w.on === true && w.v < 0, w.v.toFixed(1) + ' מ/ש'); await up(['KeyW']);
  // רווח ברוורס עוצר ונשאר עומד; רווח עם הגה — פונה בלי החלקה, S עם הגה — מחליק. החיצים כמו האותיות
  await step(120); await up(['KeyW']); await hold(['Space'], 200); await up(['Space']); await hold(['ArrowDown'], 200); await up(['ArrowDown']); const r2 = await hold(['Space'], 200);
  ok(`${t}: ↓ אחורה, ורווח עוצר ונשאר עומד`, Math.abs(r2.v) < 0.3 && r2.on, r2.v.toFixed(2) + ' מ/ש'); await up(['Space']);
  const turn = async (key) => { await hold(['ArrowUp'], 420); await up(['ArrowUp']); const a = await lit(); let top = 0; await hold([key, 'ArrowRight'], 6); for (let i = 0; i < 8; i++) { await step(6); top = Math.max(top, (await lit()).drift); } const b = await lit(); await up([key, 'ArrowRight']); await hold(['Space'], 200); await up(['Space']); return { top, k0: a.kmh, k1: b.kmh }; };
  const A = await turn('Space'), B = await turn('ArrowDown');
  ok(`${t}: בפנייה: רווח בולם בלי להחליק, ↓ מחליק`, A.top < (t === 'semi' ? 15 : 12) && (B.top > A.top + 4 || t !== 'wagon'), `רווח ${A.top}° (${A.k0}→${A.k1}), ↓ ${B.top}° (${B.k0}→${B.k1})`);
  await p.evaluate(() => { window.__id = window.__TC3D.api('player').vehicle(); window.__TC3D.api('player').exit(true); window.__TC3D.step(30); });
  ok(`${t}: חונה — כבוי`, !(await p.evaluate(() => window.__TC3D.api('vehicles').telemetry(window.__id).brakeLight)));
}
ok('בלי שגיאות', !errs.length, errs.slice(0, 2).join(' | '));
await browser.close(); server.close?.(); console.log(bad ? `${bad} נכשלו` : 'הכול עבר'); process.exit(bad ? 1 : 0);
