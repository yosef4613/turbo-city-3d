#!/usr/bin/env node
// רכב מחובר לגרר: E מכל מקום לאורך השניים (התא, אמצע הגרר, מאחורי הכננת, הצד השני) מכניס לגרר — אף פעם לא לנגרר. אחרי הניתוק — כרגיל.
//   node tests/player/tow_enter.mjs   (dist בנוי, או TC3D_DIST)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
  const r = await page.evaluate(() => {
    const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), W = T.api('world'), out = {};
    if (P.vehicle()) { P.exit(); T.step(90); }
    const g = W.poi('stadium_lot') || W.poi('port_gate') || W.poi('garage_turbo'), q = W.nearestRoad(g.x, g.z, 120), h = Number.isFinite(q.heading) ? q.heading : 0;
    const f = [Math.sin(h), -Math.cos(h)], s = [Math.cos(h), Math.sin(h)];
    const tow = V.spawn('tow', { x: q.x, z: q.z, heading: h }), car = V.spawn('police', { x: q.x - f[0] * 7.2, z: q.z - f[1] * 7.2, heading: h });
    P.teleport(q.x + s[0] * 6, q.z + s[1] * 6, 0); T.step(30);
    out.on = V.attachTow(tow, car); T.step(60);
    const press = (along, side) => {
      const t = V.get(tow); P.teleport(t.x + f[0] * along + s[0] * side, t.z + f[1] * along + s[1] * side, 0); T.step(12);
      T.input.tap('use'); T.step(150); const id = P.vehicle(), w = id === tow ? 'גרר' : id === car ? 'נגרר' : id || 'כלום';
      if (id) { P.exit(); T.step(120); } return w;
    };
    out.cab = press(1.6, 2.4); out.mid = press(-1.5, 2.4); out.rear = press(-4.2, 2); out.side = press(-3, -2.4);
    V.detachTow(tow); T.step(30);
    const c = V.get(car); P.teleport(c.x + s[0] * 2.2, c.z + s[1] * 2.2, 0); T.step(12); T.input.tap('use'); T.step(150); out.after = P.vehicle() === car ? 'הרכב' : String(P.vehicle());
    return out;
  });
  ok('מחובר לגרר', r.on);
  for (const [k, n] of [['cab', 'ליד התא'], ['mid', 'באמצע הגרר'], ['rear', 'מאחור, ליד הכננת'], ['side', 'בצד השני, ליד הרכב הנגרר']]) ok(`E ${n}: נכנסים לגרר`, r[k] === 'גרר', r[k]);
  ok('אחרי הניתוק: נכנסים לרכב עצמו', r.after === 'הרכב', r.after);
  ok('אין שגיאות', !errors.length, errors[0] || '');
} finally { await browser.close(); await server.close(); }
console.log(bad ? `${bad} נכשלו` : 'הכול עבר');
process.exit(bad ? 1 : 0);
