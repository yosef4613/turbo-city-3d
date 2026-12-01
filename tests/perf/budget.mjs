#!/usr/bin/env node
// כלי: לאן הולכים המשולשים וקריאות הציור — לכל רמת איכות, במבט רחוב במרכז העסקים (כמו s8) ובמבט מרדף (s7):
// סה"כ, בלי מעברי הצללים, ולפי מערכת (מסתירים כל קבוצה בסצנה ומודדים את ההפרש). ‏TC3D_DIST — בנייה אחרת.
// node tests/perf/budget.mjs [levels=high,medium,low]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const levels = (process.argv[2] || 'high,medium,low').split(',');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: (process.env.TC3D_GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']) });
for (const q of levels) {
  const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
  await page.goto(server.url + `?test&rstill&tod=12&rq=${q}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 180000 });
  const r = await page.evaluate(() => {
    const T = window.__TC3D; const R = T.api('render'); const W = T.api('world');
    const ren = R.renderer();
    const views = {};
    const p = W.poi('city_square'), m = W.poi('mall') || p;
    const VIEWS = {
      street: { x: p.x, y: W.heightAt(p.x, p.z) + 1.7, z: p.z + 70, lx: m.x, ly: W.heightAt(m.x, m.z) + 35, lz: m.z, fov: 65 },
      chase: { x: p.x + 8, y: W.heightAt(p.x, p.z) + 2.2, z: p.z + 160, lx: p.x, ly: W.heightAt(p.x, p.z) + 1.2, lz: p.z + 120, fov: 60 },
    };
    const measure = () => { T.render(); const s = R.stats(); return [s.calls, s.triangles]; };
    for (const [k, v] of Object.entries(VIEWS)) {
      R.setCameraOverride(v); T.step(3);
      const tot = measure();
      ren.shadowMap.autoUpdate = false;
      const noSh = measure();
      ren.shadowMap.autoUpdate = true;
      // לפי קבוצה: [קריאות, משולשים סה"כ, משולשים במעבר הראשי בלבד]; world ו-city — גם לפי תת-קבוצה
      const by = {};
      const kids = [];
      for (const c of R.scene().children) {
        if (!c.visible || c.isLight) continue;
        if ((c.name === 'world' || c.name === 'city') && c.children.length) {
          const groups = new Map();
          for (const k of c.children) { const key = c.name + '/' + (k.name || k.type).replace(/[-_]?\d.*$/, ''); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(k); }
          for (const [key, list] of groups) kids.push([key, list]);
        } else kids.push([c.name || c.type, [c]]);
      }
      ren.shadowMap.autoUpdate = false; const base = measure(); ren.shadowMap.autoUpdate = true;
      for (const [key, list] of kids) {
        const vis = list.map((o) => o.visible);
        list.forEach((o) => { o.visible = false; });
        const x = measure();
        ren.shadowMap.autoUpdate = false; const y = measure(); ren.shadowMap.autoUpdate = true;
        list.forEach((o, i) => { o.visible = vis[i]; });
        const d = [tot[0] - x[0], tot[1] - x[1], base[1] - y[1]];
        if (d[0] > 0 || d[1] > 0) by[key] = [d[0], Math.round(d[1] / 1000) + 'k', 'main ' + Math.round(d[2] / 1000) + 'k'];
      }
      views[k] = { calls: tot[0], tris: Math.round(tot[1] / 1000) + 'k', mainOnly: [noSh[0], Math.round(noSh[1] / 1000) + 'k'], by };
    }
    return views;
  });
  console.log(q, JSON.stringify(r));
  await page.close();
}
await browser.close(); await server.close();
