#!/usr/bin/env node
// מדידה מהירה של זיכרון ה-GPU והציור (לא בדיקה — כלי): node tests/perf/probe.mjs [quality=high] [dpr=1] [tod=12]
// מדפיס: pixelRatio, renderer.info.memory, תוכניות, קריאות ציור, טקסטורות (הערכת מ"ב), גיאומטריות, זמן פריים.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const [q = 'high', dpr = '1', tod = '12', extra = ''] = process.argv.slice(2);
// TC3D_DIST — בנייה אחרת (למשל של הגרסה הקודמת) להשוואה לפני/אחרי
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: (process.env.TC3D_GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']) });
const [VW, VH] = (process.env.TC3D_VIEW || '1280x720').split('x').map(Number);
const page = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: Number(dpr) });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text().slice(0, 200)); });
const t0 = Date.now();
await page.goto(server.url + `?test&tod=${tod}&rq=${q}${extra}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 180000 });
console.log('load ms', Date.now() - t0);
const r = await page.evaluate(() => {
  const T = window.__TC3D; const R = T.api('render'); const W = T.api('world');
  const p = W.poi('city_square');
  // רחוב במרכז העסקים בגובה עיניים (כמו s8_downtown) — הרבה חזיתות זו מאחורי זו
  const m = W.poi('mall') || p;
  R.setCameraOverride({ x: p.x, y: W.heightAt(p.x, p.z) + 1.7, z: p.z + 70, lx: m.x, ly: W.heightAt(m.x, m.z) + 35, lz: m.z, fov: 65 });
  T.step(3);
  const ren = R.renderer();
  const tex = new Map(), geos = new Set(); let objs = 0, meshes = 0, inst = 0, instCount = 0;
  const mats = new Set();
  R.scene().traverse((o) => {
    objs++;
    if (o.isMesh || o.isPoints || o.isLine) {
      meshes++; if (o.isInstancedMesh) { inst++; instCount += o.count; }
      geos.add(o.geometry);
      for (const m of [].concat(o.material)) {
        mats.add(m);
        for (const k in m) { const v = m[k]; if (v && v.isTexture) tex.set(v.uuid, v); }
        if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k].value; if (v && v.isTexture) tex.set(v.uuid, v); }
      }
    }
  });
  let texMB = 0; const tl = [];
  for (const t of tex.values()) {
    const im = t.image || {}; const w = im.width || 0, h = im.height || 0;
    const mb = (w * h * 4 * (t.generateMipmaps !== false ? 1.33 : 1)) / 1e6; texMB += mb;
    tl.push([t.name || t.constructor.name, w, h, +mb.toFixed(1)]);
  }
  tl.sort((a, b) => b[3] - a[3]);
  let geoMB = 0;
  for (const g of geos) { for (const k in g.attributes) geoMB += g.attributes[k].array.byteLength / 1e6; if (g.index) geoMB += g.index.array.byteLength / 1e6; }
  const info = ren.info;
  const by = {};
  for (const c of R.scene().children) {
    let mb = 0, n = 0, tri = 0; const seen = new Set();
    c.traverse((o) => { if (!o.geometry || seen.has(o.geometry)) return; seen.add(o.geometry); n++; const g = o.geometry;
      for (const k in g.attributes) mb += g.attributes[k].array.byteLength / 1e6; if (g.index) mb += g.index.array.byteLength / 1e6; });
    by[(c.name || c.type) + '#' + c.id] = [n, +mb.toFixed(1)];
  }
  return { by,
    pr: ren.getPixelRatio(), size: [ren.domElement.width, ren.domElement.height], mem: { ...info.memory }, programs: info.programs.length,
    stats: R.stats(), objs, meshes, inst, instCount, mats: mats.size, texCount: tex.size, texMB: +texMB.toFixed(1), geoMB: +geoMB.toFixed(1), top: tl.slice(0, 12),
  };
});
console.log(JSON.stringify(r));
// זמן פריים עם סנכרון (readPixels של פיקסל אחד מחכה לסוף הציור)
const tm = await page.evaluate(() => {
  const T = window.__TC3D; const gl = T.api('render').renderer().getContext(); const px = new Uint8Array(4);
  T.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const a = performance.now();
  for (let i = 0; i < 5; i++) { T.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  return (performance.now() - a) / 5;
});
console.log('avg frame ms (render only)', tm.toFixed(1));
console.log(errs.slice(0, 20).join('\n'));
await browser.close(); await server.close();
