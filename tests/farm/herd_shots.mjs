#!/usr/bin/env node
// צילומי חיות החווה והמכלאות. node tests/farm/herd_shots.mjs --no-build --q=low --tod=10 [--only=hens,pond] [--out=<תיקייה>]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { start, arg } from './lib.mjs';
const q = arg('q', 'low'), tod = arg('tod', '10'), only = arg('only', null), out = path.resolve(arg('out', path.join(os.tmpdir(), 'tc3d_shots', 'herd')));
fs.mkdirSync(out, { recursive: true });
const S = await start({ query: `quality=${q}&tod=${tod}`, viewport: { width: 1280, height: 720 } }), { page } = S, E = (f, a) => page.evaluate(f, a);
await page.addStyleTag({ content: '#hud{display:none!important}' });
// [שם, מצלמה (u, v, גובה), מבט (u, v, גובה), מקום השחקן]
const CAMS = [
  ['far', [-6, 120, 9], [28, 172, 0], [0, 118]], ['air', [30, 128, 34], [30, 178, 0], [30, 140]], ['hens', [11, 147.5, 2.4], [15, 159, 0.3], [2, 147]], ['coop', [13, 160.5, 1.3], [20, 158.6, 1], [3, 150]],
  ['sheep', [31, 160, 2.2], [45, 163, 0.4], [30, 150]], ['sheep2', [38, 163, 1.4], [50, 166, 0.6], [30, 150]], ['stable', [17, 168.5, 2.6], [18, 190, 1], [3, 169]], ['horse', [13, 179, 1.6], [20, 186, 0.9], [3, 169]],
  ['pond', [33.5, 184, 2.3], [46, 190, 0], [31, 182]], ['cows', [-34, 148.5, 2.6], [-55, 165, 0.6], [-30, 147]], ['cowshed', [-54, 184, 2.4], [-54, 198, 1], [-20, 180]],
];
await E(() => { __F.go(0, 140); __TC3D.stepOnly(60); for (let i = 0; i < 40; i++) __TC3D.render(); });
for (const [name, c, t, p] of CAMS) {
  if (only && !only.split(',').includes(name)) continue;
  const info = await E(([c, t, p]) => {
    const [x, z] = __F.W(c[0], c[1]), [a, b] = __F.W(t[0], t[1]), W = __F.A('world'), h = __F.A('farm').herd(); __F.A('player').teleport(...__F.W(p[0], p[1]), 0); __TC3D.stepOnly(8);
    __F.A('render').setCameraOverride({ x, y: W.heightAt(x, z) + c[2], z, lx: a, ly: W.heightAt(a, b) + t[2], lz: b, fov: 58 }); if (h) for (let i = 0; i < 500; i++) h.sim.step(1 / 30, null);
    for (let i = 0; i < 5; i++) __TC3D.render(); return __F.A('farm').herd().snapshot();
  }, [c, t, p]);
  await page.screenshot({ path: path.join(out, `${name}_${q}_${tod}.png`) }); console.log(name, JSON.stringify(info));
}
console.log(JSON.stringify(await E(() => { const i = __F.A('farm').site().info; return i; })), S.errors.slice(0, 5));
await S.browser.close(); process.exit(0);
