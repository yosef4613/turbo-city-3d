#!/usr/bin/env node
// כלי: השוואת מצבי העומק — הפוך (ברירת המחדל, ‏EXT_clip_control) מול לוגריתמי (?rz=0) — בנקודות הצילום
// שבהן הבהוב עומק ייראה (קו רקיע רחוק, חוף, כביש). ‏node tests/perf/depthcmp.mjs <outdir> [ids=s1_skyline,s5_lighthouse,s4_hills]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = process.argv[2];
const ids = (process.argv[3] || 's1_skyline,s5_lighthouse,s4_hills').split(',');
fs.mkdirSync(OUT, { recursive: true });
const shots = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/shots/shots.json'), 'utf8')).shots.filter((s) => ids.includes(s.id));
const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: (process.env.TC3D_GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']) });
for (const mode of ['', '&rz=0']) {
  for (const shot of shots) {
    const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto(`${server.url}?test&rstill&rq=medium&tod=${shot.day}${mode}`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 180000 });
    const info = await page.evaluate((s) => {
      const T = window.__TC3D; const W = T.api('world');
      const P = (a) => { const p = W.poi(a.poi); return { x: p.x + (a.dx || 0), y: (W.heightAt(p.x, p.z) || 0) + (a.dy || 0), z: p.z + (a.dz || 0) }; };
      if (s.chase) return 'chase';
      const a = P(s.from), b = P(s.to);
      T.api('render').setCameraOverride({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: s.fov });
      T.step(2);
      const st = T.state().render;
      return { rz: st.reversedDepth, log: st.logDepth };
    }, shot);
    const file = path.join(OUT, `${shot.id}_${mode ? 'log' : 'rz'}.png`);
    await page.screenshot({ path: file });
    console.log(file, JSON.stringify(info), errs.length ? 'שגיאות: ' + errs[0] : '');
    await page.close();
  }
}
await browser.close(); await server.close();
