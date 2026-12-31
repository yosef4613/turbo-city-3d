#!/usr/bin/env node
// צילומי דגם מהירים (r9-base): שרת אחד ודפדפן אחד שנשארים פתוחים. שרת: node tools/planeview/quick.mjs --serve (ברקע)
// צילום: node tools/planeview/quick.mjs '<JSON של show>' --L אורך --cams front,rear,... --out קובץ.jpg [--cols 4] [--eval 'js'] — גיליון אחד
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv.slice(2), opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; }, PORT = 5299, CDP = 9333;
if (av.includes('--serve')) {
  const { createServer } = await import('vite'), { chromium } = await import('playwright');
  const s = await createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.js'), server: { port: PORT, strictPort: true, host: '127.0.0.1', hmr: false }, logLevel: 'error', cacheDir: '/tmp/planeview-vite', optimizeDeps: { entries: ['tools/planeview/index.html'], include: ['three', 'three/examples/jsm/objects/Sky.js', 'three-mesh-bvh'] } }); await s.listen();
  await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--remote-debugging-port=' + CDP] }); console.log('ready');
} else {
  const { chromium } = await import('playwright'), b = await chromium.connectOverCDP('http://127.0.0.1:' + CDP), W = +opt('w', 880), H = +opt('h', 520), ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }), p = await ctx.newPage(); p.setDefaultTimeout(25000);
  p.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text().slice(0, 600)); }); p.on('pageerror', (e) => console.log('[pageerror]', (e.stack || e.message).slice(0, 700)));
  try {
    const o = JSON.parse(av.find((a) => a.startsWith('{'))), L = +opt('L', o.L || 14), y0 = o.air || 0, C = { front: [[-L * 0.6, L * 0.2, -L * 0.85], [0, L * 0.09, 0], 36], front2: [[L * 0.62, L * 0.12, -L * 0.8], [0, L * 0.1, 0], 36], nose: [[0, L * 0.12, -L * 1.2], [0, L * 0.1, 0], 34], side: [[-L * 1.3, L * 0.12, 0], [0, L * 0.12, 0], 40], side2: [[L * 1.3, L * 0.12, 0], [0, L * 0.12, 0], 40], rear: [[L * 0.62, L * 0.24, L * 0.88], [0, L * 0.09, 0], 36], rear2: [[-L * 0.55, L * 0.14, L * 0.85], [0, L * 0.1, 0], 36], back: [[0, L * 0.16, L * 1.2], [0, L * 0.1, 0], 34], top: [[-L * 0.1, L * 1.35, L * 0.3], [0, 0, 0], 45], close: [[-L * 0.3, L * 0.2, -L * 0.5], [0, L * 0.13, -L * 0.15], 40], under: [[-L * 0.5, -L * 0.3, -L * 0.6], [0, 0, 0], 45] };
    await p.goto(`http://127.0.0.1:${PORT}/tools/planeview/index.html`); await p.waitForFunction(() => window.viewReady); console.log(JSON.stringify(await p.evaluate((q) => window.show(q), o))); if (opt('eval')) console.log('eval', JSON.stringify(await p.evaluate(opt('eval'))));
    const cams = opt('cam') ? opt('cam').split(';').map((s) => { const [a, t, f] = s.split(':'); return [a.split(',').map(Number), t.split(',').map(Number), +f || 40]; }) : opt('cams', 'front,front2,nose,side,rear,rear2,back,top').split(',').map((k) => C[k]), url = [];
    for (const [a, t, f] of cams) url.push(await p.evaluate(([a, t, f, y]) => { window.cam([a[0], a[1] + y, a[2]], [t[0], t[1] + y, t[2]], f); return window.snap().url; }, [a, t, f, y0]));
    const cols = Math.min(+opt('cols', 2), url.length), data = await p.evaluate(async ([U, cols, W, H]) => { const c = document.createElement('canvas'), n = Math.ceil(U.length / cols); c.width = W * cols; c.height = H * n; const g = c.getContext('2d'); for (let i = 0; i < U.length; i++) { const m = new Image(); m.src = U[i]; await m.decode(); g.drawImage(m, (i % cols) * W, Math.floor(i / cols) * H); } return c.toDataURL('image/jpeg', 0.84); }, [url, cols, W, H]);
    fs.writeFileSync(opt('out', '/tmp/quick.jpg'), Buffer.from(data.split(',')[1], 'base64'));
  } finally { await ctx.close(); process.exit(0); }
}
