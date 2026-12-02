#!/usr/bin/env node
// קריאות ציור ומשולשים לפי קבוצה (ראשי / צל) בנקודת צילום אחת, כמו במחשב של הבעלים (weak, low) — r6-gpu.
// node tests/perf/gpu/calls_at.mjs <shot-id> [day|night] [params]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const [id = 's4_hills', when = 'day', params = ''] = process.argv.slice(2);
const { shots } = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/shots/shots.json'), 'utf-8'));
const shot = shots.find((s) => s.id === id);
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.goto(`${server.url}?test&rweak=1&rsoft=0&tod=${shot[when]}${params ? '&' + params : ''}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const r = await page.evaluate((s) => {
  const T = window.__TC3D, R = T.api('render'), W = T.api('world'), ren = R.renderer();
  const P = (a) => { const p = W.poi(a.poi); const x = p.x + (a.dx || 0), z = p.z + (a.dz || 0); return { x, y: a.y != null ? a.y : (W.heightAt(x, z) || 0) + (a.dy || 0), z }; };
  const a = P(s.from), b = P(s.to);
  R.setCameraOverride({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: s.fov });
  T.step(30);
  const rec = {};
  const orig = ren.renderBufferDirect.bind(ren);
  ren.renderBufferDirect = function (cam, sc, g, m, o, gr) {
    let top = o; while (top.parent && !top.parent.isScene) top = top.parent;
    const k = (sc === null ? 'צל ' : sc === R.scene() ? '' : 'post ') + (top.name || top.type) + '/' + String(o.name || o.type).replace(/[-_]?\d[\d,_-]*$/, '');
    const e = rec[k] || (rec[k] = [0, 0]);
    e[0]++;
    const idx = g.index, cnt = idx ? idx.count : g.attributes.position ? g.attributes.position.count : 0;
    e[1] += Math.round((gr ? gr.count : Math.min(cnt, g.drawRange.count)) / 3) * (o.isInstancedMesh ? o.count : 1);
    return orig(cam, sc, g, m, o, gr);
  };
  T.render(); T.render();
  ren.renderBufferDirect = orig;
  const s2 = R.stats();
  return { calls: s2.calls, tris: s2.triangles, far: R.camera().far, view: T.state().render.viewRange, rows: Object.entries(rec).sort((x, y) => y[1][0] - x[1][0]).map(([k, v]) => `${v[0] / 2} ${k} (${Math.round(v[1] / 2000)}k)`) };
}, shot);
console.log(`${id} ${when}: קריאות ${r.calls}, משולשים ${(r.tris / 1e6).toFixed(2)}M, far ${r.far}, טווח ${r.view}`);
for (const row of r.rows.slice(0, 30)) console.log('  ' + row);
await browser.close(); await server.close();
