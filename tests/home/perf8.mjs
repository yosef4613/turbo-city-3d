#!/usr/bin/env node
// בית השחקן — ביצועים במקום (r3-home8): קריאות ציור, משולשים וזמן CPU לפריים בנקודות קבועות ליד המגרש,
// כשהבית ברמה 1 וברמה 8 (בריכה, מזרקה, מסוק, 12 חניות), מבחוץ (קרוב ורחוק) ומבפנים. איכות low, יום.
// השוואה לפני/אחרי: TC3D_DIST=<בנייה ישנה> — בבנייה בלי בית השחקן נמדדות אותן נקודות (רק בית השכן).
// שימוש: node tests/home/perf8.mjs [--no-build] [--json out.json]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const DIST = process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist');
if (!process.env.TC3D_DIST && !argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) process.exit(1);
}
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(300000);
await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12');
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error');
// נקודות המצלמה (עולם): מהרחוב מול המגרש, מלמעלה-קרוב, ממרחק 250 מ'
const O = [3374, 803];
const VIEWS = [['street', [O[0] - 30, 8, O[1] + 26], [O[0] + 2, 3, O[1]]], ['near', [O[0] + 12, 20, O[1] + 40], [O[0] + 4, 2, O[1] - 2]], ['far', [O[0] - 180, 70, O[1] + 170], [O[0], 4, O[1]]]];
const out = {};
for (const lv of [1, 8]) {
  const has8 = await page.evaluate((lv) => { const H = window.__TC3D.api('home'); if (!H.setLevels) return false; H.setLevels(lv, lv); window.__TC3D.step(3); return true; }, lv);
  if (!has8 && lv === 8) break;
  for (const [name, e, l] of VIEWS) {
    const r = await page.evaluate(([e, l]) => {
      const T = window.__TC3D, R = T.api('render');
      const y0 = T.api('world').heightAt(e[0], e[2]);
      T.api('player').teleport(l[0] - 34, l[2] + 2, 0);
      R.setCameraOverride({ x: e[0], y: 111 + e[1], z: e[2], lx: l[0], ly: 111 + l[1], lz: l[2], fov: 55 });
      T.step(30);
      let c = 0, t = 0;
      for (let i = 0; i < 3; i++) { T.render(); const s = R.stats(); c = Math.max(c, s.calls); t = Math.max(t, s.triangles); }
      // CPU: frame של home (מ"ש) — ממוצע 60 פריימים
      const st = T.statuses ? null : null;
      const t0 = performance.now(); for (let i = 0; i < 30; i++) T.step(1); const ms = (performance.now() - t0) / 30;
      return { calls: c, tris: t, stepMs: Math.round(ms * 100) / 100 };
    }, [e, l]);
    out[`L${lv}_${name}`] = r;
    console.log(`רמה ${lv} · ${name}: ${r.calls} קריאות, ${Math.round(r.tris / 1000)} אלף משולשים, צעד ${r.stepMs} מ"ש`);
  }
  if (has8) {
    const r = await page.evaluate(() => {
      const T = window.__TC3D, H = T.api('home'), R = T.api('render');
      R.setCameraOverride(null);
      const i = H.info(); T.api('player').teleport(i.door.x, i.door.z, 0); T.step(3);
      H.enter(); T.step(10);
      let c = 0, t = 0;
      for (let k = 0; k < 3; k++) { T.render(); const s = R.stats(); c = Math.max(c, s.calls); t = Math.max(t, s.triangles); }
      const t0 = performance.now(); for (let k = 0; k < 30; k++) T.step(1); const ms = (performance.now() - t0) / 30;
      H.exit(); T.step(3);
      return { calls: c, tris: t, stepMs: Math.round(ms * 100) / 100, interior: H.stats().interior };
    });
    out[`L${lv}_inside`] = r;
    console.log(`רמה ${lv} · בפנים: ${r.calls} קריאות, ${Math.round(r.tris / 1000)} אלף משולשים, צעד ${r.stepMs} מ"ש`);
  }
}
if (argv.includes('--json')) fs.writeFileSync(argv[argv.indexOf('--json') + 1], JSON.stringify(out, null, 1));
await browser.close();
server.close && server.close();
process.exit(0);
