#!/usr/bin/env node
// המגדלור חשוך עד סוף משימה 30: בודק את האלומה והזוהר האמיתיים בסצנה — בלילה, בתחילת המשחק, תוך כדי m23 ו-m29, ואחרי ההדלקה.
// שימוש: node tests/missions/lighthouse_dark.mjs --dist=/tmp/x
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const dist = (process.argv.find((a) => a.startsWith('--dist=')) || '--dist=' + (process.env.TC3D_DIST || 'dist')).slice(7);
const srv = await serve(path.resolve(dist), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 320, height: 180 } });
await p.goto(srv.url + '?test&rstill&nosave');
await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
const r = await p.evaluate(() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player');
  const lh = T.api('world').poi('lighthouse');
  const lit = () => { let v = null; T.api('render').scene().traverse((o) => { if (o.isSprite && Math.abs(o.scale.x - 34) < 0.1 && !/airport/.test(o.name)) { const w = o.getWorldPosition(o.position.clone()); if (Math.hypot(w.x - lh.x, w.z - lh.z) < 40) { let vis = true; for (let q = o; q; q = q.parent) vis = vis && q.visible; v = { vis, op: Math.round(o.material.opacity * 100) / 100 }; } } }); return v; };
  const at = (id) => { if (P.vehicle()) P.exit(); T.setTime(22); P.teleport(400, 1950, 0); T.stepOnly(150); T.render(); return { id, ...lit(), flags: [M.flag('lighthouse_lit'), M.flag('lighthouse_test'), T.api('economy').unlocked('lighthouse_on')] }; };
  const o = [at('start')];
  M.start('m23', { force: true }); o.push(at('m23')); M.abort();
  M.start('m29', { force: true }); o.push(at('m29')); M.abort();
  M.setFlag('lighthouse_lit', true); o.push(at('lit'));
  return o;
});
let bad = 0;
for (const x of r) { const on = !!x.vis && x.op > 0.05, want = x.id === 'lit'; if (on !== want) bad++; console.log(`${on === want ? '✓' : '✗'} ${x.id}: ${on ? 'דולק' : 'חשוך'} ${JSON.stringify(x)}`); }
await b.close(); srv.close?.();
process.exit(bad ? 1 : 0);
