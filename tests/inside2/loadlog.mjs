#!/usr/bin/env node
// r4-gfx-inside2 — כניסה ראשונה וכניסה חוזרת: זמן, חוט ראשי והצעד הארוך של כל שלב (T.interiors()). TC3D_DIST=<בנייה> node tests/inside2/loadlog.mjs
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const server = await serve(path.resolve(process.env.TC3D_DIST || 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.setDefaultTimeout(300000);
await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12'); await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''));
const r = await page.evaluate(async () => {
  const T = window.__TC3D, nap = (ms) => new Promise((q) => setTimeout(q, ms)), G = T.api('growth'), tm = T.api('city').terminal(), sk = T.api('city').skytower(), out = [], t = {};
  G.setStage(5); T.step(10); await nap(1500);
  const go = async (id, enter, exit) => { for (let i = 0; i < 2; i++) { const t0 = performance.now(); await enter(); (t[id] || (t[id] = [])).push(Math.round(performance.now() - t0)); T.step(3); exit(); T.step(5); await nap(500); } };
  await go('garage:compound', () => G.interior().enter('compound'), () => G.interior().exit());
  await go('terminal', () => tm.enter(), () => tm.exit());
  await go('skytower', () => sk.enter('lobby'), () => sk.exit());
  const P = T.interiors().places; for (const k in t) out.push(`${k}: כניסה ראשונה ${t[k][0]} מ"ש, חוזרת ${t[k][1]} · חוט ראשי ${Math.round(P[k].ms)} · הצעד הארוך ${P[k].worst} (${P[k].worstAt})\n   ` + P[k].log.join('\n   '));
  return out;
});
for (const l of r) console.log(l); await browser.close(); process.exit(0);
