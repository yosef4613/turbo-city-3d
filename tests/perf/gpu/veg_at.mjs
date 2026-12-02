#!/usr/bin/env node
// כמה צמחייה מצוירת (עצים קרובים, שיחים, קנים, billboard) וכמה קודקודים — בתחנות של השער, weak/low (r6-gpu).
// node tests/perf/gpu/veg_at.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
await page.goto(server.url + '?test&rweak=1&rsoft=0&tod=12' + (process.argv[2] ? '&' + process.argv[2] : ''));
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const r = await page.evaluate(() => {
  const T = window.__TC3D, W = T.api('world'), C = T.api('city'), sc = T.api('render').scene();
  const out = [];
  for (const id of ['city_square', 'old_town_market', 'river_bridge_suspension', 'port_containers', 'airport_terminal', 'ring_road_north', 'hills_lookout']) {
    const p = W.poi(id); if (!p) continue;
    const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
    T.api('player').teleport(n.x, n.z, n.heading || 0); T.step(90); T.render();
    let verts = 0, inst = 0; const parts = {};
    sc.traverse((o) => {
      if (!o.isInstancedMesh || !o.visible) return;
      let top = o; while (top.parent && !top.parent.isScene) top = top.parent;
      if (!/^world/.test(top.name)) return;
      const g = o.geometry; const vc = g.index ? g.index.count : g.attributes.position.count;
      parts[o.name] = o.count + '×' + vc;
      verts += o.count * vc; inst += o.count;
    });
    out.push({ id, verts, inst, parts, snap: (T.state().world || {}).veg || null });
  }
  return out;
});
for (const x of r) console.log(`${x.id}: קודקודים ${Math.round(x.verts / 1000)}k · מופעים ${x.inst} · ${Object.entries(x.parts).map(([k, v]) => k + ' ' + v).join(' · ')}`);
await browser.close(); await server.close();
