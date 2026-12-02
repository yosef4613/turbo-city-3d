import path from 'node:path';
import fs from 'node:fs';
import { chromium } from 'playwright';
const ROOT = '/home/user/turbo-city-3d';
const { serve } = await import(ROOT + '/tools/serve.mjs');
const OUT = process.env.TC3D_SHOTS || '/tmp/tc3d_shots/brands'; fs.mkdirSync(OUT, { recursive: true });
const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const tod = process.argv[2] || 13;
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`${server.url}?test&tod=${tod}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
const BR = () => { const s = window.__TC3D.api('render').scene(); const o = s.getObjectByName('brands-city'); return o ? o.userData.brands : null; };
const info = await page.evaluate(`(${BR})() && { atlas: (${BR})().atlas(), sports: (${BR})().sports(), local: (${BR})().local(), streets: (${BR})().streets(), spots: (${BR})().spots() }`);
console.log(JSON.stringify(info, null, 1));
const shots = JSON.parse(process.argv[3] || '[]');
for (const s of shots) {
  if (s.spawn) await page.evaluate(([s]) => { const V = window.__TC3D.api('vehicles'); for (const v of s.spawn) V.spawn(v.type, { x: v.x, z: v.z, heading: v.heading || 0 }, { driver: 'none' }); }, [s]);
  if (s.tod != null) await page.evaluate((t) => { const T = window.__TC3D; T.setTime(t); }, s.tod);
  if (s.camFn) s.cam = await page.evaluate(`(() => { const B = (${BR})(); const T = window.__TC3D; return (${s.camFn})(B, T); })()`);
  if (s.pre) console.log('pre', JSON.stringify(await page.evaluate(`(() => { const B = (${BR})(); const T = window.__TC3D; const S = T.api('render').scene(); return (${s.pre})(B, T, S); })()`)));
  await page.evaluate(([s]) => { const T = window.__TC3D; T.api('render').setCameraOverride({ ...s.cam, fov: s.fov || 55 }); }, [s]);
  for (let i = 0; i < (s.steps || 8); i++) await page.evaluate(() => { window.__TC3D.step(30); window.__TC3D.render(); });
  await page.waitForTimeout(s.wait || 1500);
  for (let i = 0; i < 6; i++) await page.evaluate(() => { window.__TC3D.step(10); window.__TC3D.render(); });
  if (s.camFn && s.follow) { s.cam = await page.evaluate(`(() => { const B = (${BR})(); const T = window.__TC3D; return (${s.camFn})(B, T); })()`); await page.evaluate(([s]) => { window.__TC3D.api('render').setCameraOverride({ ...s.cam, fov: s.fov || 55 }); }, [s]); }
  const url = await page.evaluate(() => { const T = window.__TC3D; T.render(); return T.api('render').canvas().toDataURL('image/png'); });
  fs.writeFileSync(path.join(OUT, s.id + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  console.log('shot', s.id, JSON.stringify(await page.evaluate(`({p:(${BR})().perf(), a:(${BR})().atlas(), s:(${BR})().streets().inPool, w:(${BR})().wraps(), d:(${BR})().decode()})`)));
}
console.log(errs.slice(0, 20).join('\n'));
await browser.close(); server.close && server.close();
process.exit(0);
