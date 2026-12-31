#!/usr/bin/env node
// מצב קולנוע של סצנות (ui.cine): המשחק ממשיך לרוץ, לוח המחוונים וכרטיס המשימה נעלמים, והכול חוזר — גם אחרי Esc באמצע.
// שימוש: node tests/missions/cine.mjs --dist=/tmp/x
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const dist = (process.argv.find((a) => a.startsWith('--dist=')) || '--dist=' + (process.env.TC3D_DIST || 'dist')).slice(7);
const srv = await serve(path.resolve(dist), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
await p.goto(srv.url + '?test&rstill&nosave');
await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
const r = await p.evaluate(() => {
  const T = window.__TC3D, C = T.api('core'), M = T.api('missions'), U = T.api('ui'), o = {};
  const hud = () => document.querySelector('.tcui').dataset.hud || 'on', card = () => document.querySelector('.mbrief').classList.contains('on');
  M.start('m26', { force: true }); T.stepOnly(200); o.cardBefore = card();
  const t0 = T.state().t; U.cine(true); T.stepOnly(120);
  o.runs = T.state().t - t0 > 1.9; o.cine = hud() === 'cine'; o.cardHidden = !card();
  C.togglePause(); T.stepOnly(5); C.togglePause(); T.stepOnly(5); o.cineAfterPause = hud() === 'cine';
  U.cine(false); T.stepOnly(10); o.back = hud() === 'on' && C.mode() === 'play';
  return o;
});
let bad = 0;
for (const [k, v] of Object.entries(r)) { if (!v) bad++; console.log(`${v ? '✓' : '✗'} ${k}`); }
await b.close(); srv.close?.();
process.exit(bad ? 1 : 0);
