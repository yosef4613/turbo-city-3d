#!/usr/bin/env node
// r4-gfx-inside2 — ברכב: נסיעה איטית אל תוך השער הגדול של המוסך מכניסה פנימה בלי כפתור; עצירה מולו — לא. (נסיעה מהירה לא נבדקת כאן.)
// שימוש: TC3D_DIST=<בנייה> node tests/inside2/drivein.mjs
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const server = await serve(path.resolve(process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.setDefaultTimeout(400000);
await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12');
await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 300000 });
const r = await page.evaluate(async () => {
  const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), G = T.api('growth'), out = {}; T.api('traffic').setDensity(0);
  const nap = (ms) => new Promise((q) => setTimeout(q, ms));
  for (const [stage, id] of [[1, 'old'], [4, 'compound']]) {
    G.setStage(stage); T.step(20); for (let i = 0; i < 40; i++) { T.step(2); await nap(40); }
    const d = G.interior().places().find((p) => p.id === id).door, fx = Math.sin(d.heading), fz = -Math.cos(d.heading);
    const run = async (max, from, side, sec) => {
      if (P.mode() === 'foot') { const vid = V.spawn('sedan', { x: d.x - fx * from, z: d.z - fz * from, heading: d.heading }, {}); T.step(5); if (P.enter) P.enter(vid); T.step(120); }
      const vid = P.vehicle(); if (!vid) return { err: 'לא ברכב' };
      V.teleport(vid, { x: d.x - fx * from - fz * side, z: d.z - fz * from + fx * side, heading: d.heading }); T.step(20);
      for (let i = 0; i < sec * 15; i++) { const v = P.position().kmh || 0; if (v < max) T.input.hold('up'); else T.input.release('up'); T.step(4); await nap(5); if (G.interior().state() !== 'out') break; }
      T.input.release('up'); for (let i = 0; i < 60 && G.interior().state() === 'entering'; i++) { T.step(2); await nap(50); }
      const q = P.position(), res = { inside: G.interior().inside(), past: +((q.x - d.x) * fx + (q.z - d.z) * fz).toFixed(1), kmh: +(q.kmh || 0).toFixed(0), mode: P.mode() };
      return res;
    };
    out[id + ':עצירה מולו'] = await run(0, 8, 0, 3);
    out[id + ':איטי'] = await run(9, 11, 0, 9);
    const b = out[id + ':איטי']; if (b.inside) { G.interior().exit(); T.step(20); await nap(500); b.after = P.mode(); }
  }
  return out;
});
let fail = 0; for (const k in r) { const want = k.includes('איטי'), okk = r[k].inside === want; if (!okk) fail++; console.log((okk ? '✓ ' : '✗ ') + k + ' — ' + JSON.stringify(r[k])); }
await browser.close(); process.exit(fail ? 1 : 0);
