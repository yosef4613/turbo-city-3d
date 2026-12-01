#!/usr/bin/env node
// בדיקה מהירה (לפיתוח): מצב האובייקטים של שדה התעופה בסצנה. node tests/airport/city_debug.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
await page.goto(`${server.url}?test&tod=22`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
const r = await page.evaluate(() => {
  const T = window.__TC3D; const R = T.api('render');
  R.setCameraOverride({ x: 1800, y: 260, z: 3900, lx: 1800, ly: 0, lz: 3560, fov: 60 }); T.step(2); T.render();
  const s = R.scene(); const o = s.getObjectByName('airport-city');
  const out = { inScene: !!o, visible: o && o.visible, parentChain: [] };
  let p = o; while (p) { out.parentChain.push(p.name + ':' + p.visible + ':' + p.layers.mask); p = p.parent; }
  out.children = o ? o.children.map((c) => `${c.name}/${c.type}/${c.visible}/${c.layers.mask}`) : [];
  const L = s.getObjectByName('airport-lights');
  if (L) out.lights = { n: L.geometry.attributes.position.count, bs: L.geometry.boundingSphere, u: Object.fromEntries(Object.entries(L.material.uniforms).map(([k, v]) => [k, v.value])), prog: !!R.renderer().properties.get(L.material).currentProgram };
  out.cam = R.camera().layers.mask;
  out.ap = o.userData.airport.stats();
  // קריאות הציור של האובייקטים שלנו: הפרש בין מוצג למוסתר, בכמה נקודות מצלמה
  const cams = { apron: { x: 1900, y: 95, z: 3600, lx: 1900, ly: 0, lz: 3440 }, gate: { x: 1700, y: 14, z: 3485, lx: 1735, ly: 6, lz: 3438 }, field: { x: 1800, y: 260, z: 3900, lx: 1800, ly: 0, lz: 3560 } };
  out.diff = {};
  for (const [k, c] of Object.entries(cams)) {
    R.setCameraOverride({ ...c, fov: 50 }); T.step(1); T.render(); T.render();
    const a = R.stats(); o.userData.airport.force = false;
    T.render(); T.render(); const b = R.stats(); o.userData.airport.force = null;
    out.diff[k] = { on: a.calls, off: b.calls, tri: a.triangles - b.triangles };
  }
  out.warns = T.events(200).filter((e) => /warn|error/.test(e.type)).slice(-5);
  return out;
});
console.log(JSON.stringify(r, null, 1));
console.log(errs.slice(0, 10).join('\n'));
await browser.close(); await server.close();
