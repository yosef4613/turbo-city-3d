#!/usr/bin/env node
// העונות (r8-seasons): אותו מקום באביב, בקיץ, בסתיו ובחורף, ומצבי מזג אוויר. אותה מצלמה, אותה שעה.
// שימוש: node tests/render/season_shots.mjs --dist <dir> --out <dir> [--q low] [--only hills,street] [--conds spring,winter,...] [--w 960 --h 540] [--script "js"]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { POINTS as LP } from './season_points.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const DIST = path.resolve(arg('dist', path.join(ROOT, 'dist'))), OUT = path.resolve(arg('out', '/tmp/tc3d_season'));
const W = +arg('w', 960), H = +arg('h', 540), q = arg('q', 'low');
fs.mkdirSync(OUT, { recursive: true });
// תנאי: [עונה, שעה, מזג אוויר, אבק שלג בעיר]
const CONDS = {
  spring: ['spring', 10.5, 'clear'], summer: ['summer', 10.5, 'clear'], autumn: ['autumn', 10.5, 'clear'], winter: ['winter', 10.5, 'clear'],
  mist: ['autumn', 6.8, 'clear'], rain: ['winter', 13, 'rain'], nightrain: ['winter', 21, 'rain'], storm: ['winter', 14, 'storm'], snow: ['winter', 8, 'snow'], base: [null, 10.5, 'clear'],
};
const only = arg('only', Object.keys(LP).join()).split(','), conds = arg('conds', 'spring,summer,autumn,winter').split(',');
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
let bad = 0; const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 1500)); });
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`${server.url}?test&rstill&nosave&rq=${q}&tod=12${arg('params', '') ? '&' + arg('params', '') : ''}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
for (const id of only) for (const c of conds) {
  const t0 = Date.now(), [sea, tod, kind] = CONDS[c];
  const r = await page.evaluate(({ s, sea, tod, kind }) => {
    const T = window.__TC3D, w = T.api('world'), R = T.api('render');
    const P = (a) => { const p = a.poi ? w.poi(a.poi) : { x: 0, z: 0 }, x = p.x + (a.dx || 0), z = p.z + (a.dz || 0); return { x, y: a.y != null ? a.y : (w.heightAt(x, z) || 0) + (a.dy || 0), z }; };
    T.setTime(tod); R.setWeather(kind, 0); if (R.setSeason) R.setSeason(sea);
    if (s.chase) {
      R.setCameraOverride(null);
      const p = P(s.chase); T.api('player').teleport(p.x, p.z, s.chase.heading || 0); T.input.hold('up'); T.stepOnly(s.chase.steps); T.input.clear();
      while (s.chase.cam && T.api('player').cameraMode() !== s.chase.cam) { T.input.tap('camera'); T.stepOnly(3); if ((window.__g = (window.__g || 0) + 1) > 12) break; }
      window.__g = 0; if (s.chase.cam) for (let i = 0; i < 40; i++) T.step(1);
    } else { const a = P(s.from), b = P(s.to); R.setCameraOverride({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: s.fov }); }
    const wet = kind === 'rain' || kind === 'storm';
    for (let i = 0; i < 60 && (wet ? R.wetness() < 0.95 : kind === 'snow' ? R.season().snowCity < 0.97 : R.wetness() > 0.02); i++) { T.stepOnly(60); if (kind === 'snow') T.render(); }
    T.setTime(tod); T.step(2);
    const n0 = R.renderer().info.programs.length;
    T.step(1); T.render();
    const st = R.stats(), sts = T.statuses();
    return { url: R.canvas().toDataURL('image/jpeg', 0.9), calls: st.calls, tris: st.triangles, prog: R.renderer().info.programs.length, neu: R.renderer().info.programs.length - n0, sea: R.season && R.season().id, mist: R.mist && R.mist(), down: Object.keys(sts).filter((k) => sts[k] === 'fallback') };
  }, { s: LP[id], sea, tod, kind });
  fs.writeFileSync(path.join(OUT, `${q}_${id}_${c}.jpg`), Buffer.from(r.url.split(',')[1], 'base64')); delete r.url;
  if (r.down.length || errs.length) { bad++; console.log('✗', errs.splice(0).slice(0, 3).join('\n'), r.down.join()); }
  console.log(q, id, c, JSON.stringify(r), Date.now() - t0 + 'ms');
}
await browser.close(); await server.close();
process.exit(bad ? 1 : 0);
