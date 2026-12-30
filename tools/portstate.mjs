// מצב הנמל לאורך זמן (r5-port): node tools/portstate.mjs <dist> [שניות] [x,z של השחקן] — שגיאות, מצב הפנקס, ומשאיות הכביש
import { chromium } from 'playwright';
import path from 'node:path';
import { serve } from './serve.mjs';
const [, , dist, secs = '300', tp = '1225,2700'] = process.argv;
const s = await serve(path.resolve(dist), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { if (/error|warning/.test(m.type()) && !/GL Driver|KHR_/.test(m.text())) console.log(m.type(), m.text().slice(0, 400)); });
await p.goto(`${s.url}?test&tod=11&quality=low`);
await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 120000 });
const [x, z] = tp.split(',').map(Number);
await p.evaluate(([x, z]) => { const T = window.__TC3D; T.api('player').teleport(x, z, 0); T.step(5); }, [x, z]);
for (let t = 0; t < +secs; t += 60) {
  const ms = await p.evaluate(() => { const T = window.__TC3D, a = performance.now(); for (let i = 0; i < 6; i++) T.step(600); return Math.round(performance.now() - a); });
  const h = await p.evaluate(() => window.__TC3D.state().traffic.transit);
  console.log(t + 60, ms + 'ms', JSON.stringify(h.harbor), JSON.stringify(h.freight));
}
await b.close(); s.close?.(); process.exit(0);
