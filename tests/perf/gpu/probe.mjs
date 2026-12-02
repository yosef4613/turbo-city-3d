#!/usr/bin/env node
// בדיקה מהירה (r6-gpu): renderOrder, שקיפות ומעבר הצל של הרשתות בסצנה, בתחנה אחת, כמו במחשב של הבעלים.
// node tests/perf/gpu/probe.mjs [--poi city_square] [--tod 12]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
await page.goto(server.url + `?test&rweak=1&rsoft=0&tod=${arg('--tod', 12)}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const r = await page.evaluate((poi) => {
  const T = window.__TC3D, R = T.api('render'), ren = R.renderer(), scene = R.scene();
  const p = T.api('world').poi(poi); const n = T.api('city').nearestRoad(p.x, p.z, 400);
  T.api('player').teleport(n.x, n.z, n.heading || 0); T.step(120); T.input.hold('up'); T.step(60); T.input.release('up');
  const seen = [];
  const orig = ren.renderBufferDirect.bind(ren);
  ren.renderBufferDirect = function (cam, sc, g, m, o, gr) {
    let top = o; while (top.parent && !top.parent.isScene) top = top.parent;
    seen.push([sc === null ? 'S' : sc === scene ? 'M' : 'P', top.name + '/' + (o.name || o.type), m.name || m.type, o.renderOrder, m.transparent ? 'T' : '', m.alphaTest ? 'A' : '', m.depthWrite ? '' : 'noZW'].join(' '));
    return orig(cam, sc, g, m, o, gr);
  };
  T.render(); T.step(1); T.render();
  const sm = ren.shadowMap;
  return { seen, sm: { enabled: sm.enabled, auto: sm.autoUpdate, needs: sm.needsUpdate }, snap: T.state().render.shadowCasters };
}, arg('--poi', 'city_square'));
console.log(JSON.stringify(r.sm), JSON.stringify(r.snap));
for (const s of r.seen) console.log(s);
await browser.close(); await server.close();
