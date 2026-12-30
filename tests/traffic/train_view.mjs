#!/usr/bin/env node
// צילום מהיר של דגמי הרכבות בלי המשחק (כמה שניות): node tests/traffic/train_view.mjs --out <dir> --cars urban_head,urban_mid,urban_tail
//   [--views front,side,back,close,roof,inside,night,far,row] [--cam "x,y,z;x,y,z;fov"] [--night]   · --list — השמות והמשולשים · --atlas — ציור האטלס
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, has = (k) => process.argv.includes(k);
const OUT = path.resolve(arg('--out', '/tmp/train_view')); fs.mkdirSync(OUT, { recursive: true });
const TY = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) { bad++; console.log('שגיאה: ' + m.text()); } }); p.on('pageerror', (e) => { bad++; console.log('שגיאה: ' + e.message); });
  await p.goto(`http://localhost:${srv.address().port}/tests/traffic/train_view.html`); await p.waitForFunction(() => window.__ready, null, { timeout: 60000 });
  if (has('--list')) console.log(JSON.stringify(await p.evaluate(() => window.__tris())));
  if (has('--atlas')) fs.writeFileSync(path.join(OUT, 'atlas.jpg'), Buffer.from((await p.evaluate(() => window.__atlas())).split(',')[1], 'base64'));
  const V = { front: [[7.5, 2.6, -9], [0, 1.9, 4], 45], side: [[21, 3, 9], [0, 2, 9], 50], back: [[-6, 3, 30], [0, 2, 8], 50], close: [[4.2, 1.9, -2.4], [0, 1.6, 2.5], 55], roof: [[8, 9, -8], [0, 2, 8], 50], inside: [[0.05, 2.6, 13], [0, 2.1, 2], 70], night: [[7.5, 2.6, -9], [0, 1.9, 4], 45], far: [[24, 6, -26], [0, 2, 14], 40], row: [[26, 8, -14], [0, 1, 26], 55] };
  const cars = arg('--cars', '') ? arg('--cars').split(',') : null;
  if (cars) for (const v of arg('--cam') ? ['cam'] : arg('--views', 'front,side').split(',')) {
    let q = V[v]; if (v === 'cam') { const [a, c, f] = arg('--cam').split(';'); q = [a.split(',').map(Number), c.split(',').map(Number), Number(f || 45)]; }
    const t = await p.evaluate((o) => window.__shot(o), { names: cars, from: q[0], at: q[1], fov: q[2], night: v === 'night' || has('--night') ? 1 : 0, far: v === 'far' });
    const f = path.join(OUT, `${arg('--name', cars[0])}_${v}.jpg`); await p.screenshot({ path: f, type: 'jpeg', quality: 88 }); console.log(f, t);
  }
} finally { await b.close(); srv.close(); }
process.exit(bad ? 1 : 0);
