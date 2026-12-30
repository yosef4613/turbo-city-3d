#!/usr/bin/env node
// צילומי הים החי: node tests/sea/life_shots.mjs <תיקייה> [--q low] [--tod 11] [שם:x,z,heading:cx,cy,cz,lx,ly,lz …] — TC3D_DIST=<בנייה>
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : A.splice(i, 2)[1]; };
const q = opt('q', 'low'), tod = opt('tod', '11'), W = +opt('w', 1280), H = +opt('h', 720), out = A.shift(); fs.mkdirSync(out, { recursive: true });
const server = await serve(path.resolve(process.env.TC3D_DIST || 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } }); page.on('pageerror', (e) => console.log('PAGEERR', e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 1500)); });
await page.goto(`${server.url}?test&rq=${q}&tod=${tod}`); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 400000 });
await page.addStyleTag({ content: '#hud{display:none!important}' });
for (const s of A) {
  const [name, at, cam] = s.split(':'), [x, z, h] = at.split(',').map(Number), C = cam ? (cam[0] === '@' ? cam.slice(1).split(',') : cam.split(',').map(Number)) : null;
  const r = await page.evaluate(([x, z, h, C]) => { const T = window.__TC3D, P = T.api('player'), R = T.api('render'); T.input.clear(); if (P.vehicle && P.vehicle()) P.exit(true); P.teleport(x, z, h); R.setCameraOverride(null); T.step(60); if (C) R.setCameraOverride({ x: C[0], y: C[1], z: C[2], lx: C[3], ly: C[4], lz: C[5] }); T.engine.loop.step(200, false); if (C && typeof C[0] === 'string') { const F = T.api('sealife').fish().filter((f) => f.site === C[0]), a = F[0], b = F.slice(0, 5).reduce((q, f) => [q[0] + f.x / 5, q[1] + f.z / 5], [0, 0]); R.setCameraOverride({ x: b[0] + +C[1], y: +C[2], z: b[1] + +C[1] * 0.4, lx: b[0], ly: 0.2, lz: b[1] }); if (!a) return 'no fish'; } T.step(3); T.render(); return { p: P.position(), s: T.api('sealife').stats(), tu: T.api('sealife').turtles(), calls: R.stats().calls }; }, [x, z, h, C]);
  await page.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 82 }); console.log(name, JSON.stringify(r));
}
await browser.close(); server.close(); process.exit(0);
