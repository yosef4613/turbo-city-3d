// כלי: פירוק קריאות הציור בכל תחנה של שער הביצועים (low) — לפי מעבר (ראשי / צל) ולפי שם הרשת (2 רמות בעץ הסצנה).
// node tests/perf/calls.mjs [tod=12] [stops=city_square,...] · ‏TC3D_DIST — בנייה אחרת
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const tod = Number(process.argv[2] || 12);
const STOPS = (process.argv[3] || 'city_square,old_town_market,river_bridge_suspension,port_containers').split(',');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
await page.goto(server.url + `?test&rq=low&tod=${tod}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const r = await page.evaluate(({ STOPS }) => {
  const T = window.__TC3D; const R = T.api('render'); const W = T.api('world'); const C = T.api('city');
  const ren = R.renderer();
  const orig = ren.renderBufferDirect.bind(ren);
  let rec = null;
  const top = (o) => { let x = o; let path = []; while (x && x.parent && x.parent.type !== 'Scene') { path.push(x.name || x.type); x = x.parent; } path.push(x ? (x.name || x.type) : '?'); return path.reverse().slice(0, 2).join('/').replace(/[-_]?\d[\d_-]*$/, ''); };
  ren.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    if (rec) {
      const pass = scene ? 'main' : 'shadow';
      const k = pass + ' ' + top(object).replace(/-\d+.*$/, '');
      const e = rec[k] || (rec[k] = [0, 0]);
      e[0]++;
      const idx = geometry.index; const cnt = idx ? idx.count : geometry.attributes.position ? geometry.attributes.position.count : 0;
      const inst = object.isInstancedMesh ? object.count : 1;
      e[1] += Math.round((group ? group.count : Math.min(cnt, geometry.drawRange.count)) / 3) * inst;
    }
    return orig(camera, scene, geometry, material, object, group);
  };
  const out = {};
  for (const id of STOPS) {
    const p = W.poi(id);
    const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
    T.input.clear();
    T.api('player').teleport(n.x, n.z, n.heading || 0);
    T.step(120); T.input.hold('up'); T.step(150);
    let best = null;
    for (let i = 0; i < 2; i++) { rec = {}; T.render(); const c = Object.values(rec).reduce((a, b) => a + b[0], 0); if (!best || c > best.c) best = { c, rec }; }
    rec = null;
    const rows = Object.entries(best.rec).sort((a, b) => b[1][0] - a[1][0]);
    const sum = (p) => rows.filter(([k]) => k.startsWith(p)).reduce((a, [, v]) => [a[0] + v[0], a[1] + v[1]], [0, 0]);
    out[id] = { total: best.c, main: sum('main'), shadow: sum('shadow'), rows: rows.map(([k, v]) => `${k}: ${v[0]} (${Math.round(v[1] / 1000)}k)`) };
  }
  T.input.clear();
  return out;
}, { STOPS });
for (const [id, v] of Object.entries(r)) {
  console.log(`\n== ${id}: ${v.total} קריאות · ראשי ${v.main[0]} (${Math.round(v.main[1] / 1000)}k) · צל ${v.shadow[0]} (${Math.round(v.shadow[1] / 1000)}k)`);
  console.log('  ' + v.rows.join('\n  '));
}
await browser.close(); await server.close();
