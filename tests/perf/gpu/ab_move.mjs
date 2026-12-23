#!/usr/bin/env node
// השוואת תמונה בתנועה בין שתי בניות ב-low (r4-low): אותו רצף צעדים, אותה מצלמה — כל פריים מול הפריים המקביל, ומול הרעש של
// הבסיס מול עצמו (הרצה שנייה של A). תופס "קפיצות" של רמות פירוט, חורים במים בסיבוב, וחיתוך מוקדם מדי בשולי התמונה.
// node tests/perf/gpu/ab_move.mjs <distA> <distB> [--tods 12,22] [--scn a,b] [--out dir] [--pa/--pb 'x=1'] [--nonoise]
// תנאי הבעלים: 1280×720, ‏weak → קנבס 1024×576. המדד לכל תרחיש: הפריים הגרוע — אחוז הפיקסלים ששונים ביותר מ-16/255, והמשבצת
// הגרועה (16×16, הפרש ממוצע — עצם שקפץ נראה כאן גם כשהוא קטן). --out: שומר את הפריים הגרוע של כל תרחיש (a, b, הפרש).
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const [A, B] = argv;
const TODS = arg('--tods', '12,22').split(',').map(Number), OUT = arg('--out', null);
// drive — נהיגה אמיתית במצלמת המרדף (steps צעדים בין פריים לפריים) · pan — סיבוב מלא · fly — מצלמה שנוסעת ומסתובבת
const ALL = {
  drive_center: { poi: 'city_square', drive: 1, n: 14 },
  drive_old: { poi: 'old_town_market', drive: 1, n: 10 },
  drive_ring: { poi: 'ring_road_north', drive: 1, n: 14 },
  drive_bridge: { poi: 'river_bridge_suspension', drive: 1, n: 10 },
  drive_airport: { poi: 'airport_terminal', drive: 1, n: 10 },
  pan_beach: { x: 929, z: 1650, y: 3, pan: 16, pitch: -0.08 },
  pan_port: { poi: 'port_containers', y: 6, pan: 12, pitch: -0.1 },
  pan_hills: { poi: 'hills_lookout', y: 12, pan: 12, pitch: -0.2 },
  fly_promenade: { poi: 'promenade', y: 4, fly: 16, v: 6, w: 0.05 },
  fly_center: { poi: 'city_square', y: 3, fly: 16, v: 5, w: 0.03 },
};
const SCN = arg('--scn', Object.keys(ALL).join(',')).split(',');
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function run(dist, extra) {
  const server = await serve(path.resolve(dist), 0), out = {};
  for (const tod of TODS) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.setDefaultTimeout(900000);
    page.on('pageerror', (e) => console.log('שגיאה:', e.message));
    await page.goto(server.url + `?test&nosave&rstill&rweak=1&rsoft=0&tod=${tod}${extra ? '&' + extra : ''}`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready');
    for (const id of SCN) {
      out[id + '_' + tod] = await page.evaluate((c) => {
        const T = window.__TC3D, R = T.api('render'), W = T.api('world'), step = T.stepOnly || T.step, fr = [];
        T.input.clear(); R.setCameraOverride(null);
        const shot = () => { T.render(); const s = R.stats(); fr.push({ url: R.canvas().toDataURL('image/png'), calls: s.calls, tris: s.triangles, est: s.gpu && s.gpu.estMs }); };
        const p = c.poi ? W.poi(c.poi) : c; if (!p) return null;
        if (c.drive) {
          const n = T.api('city').nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
          T.api('player').teleport(n.x, n.z, n.heading || 0); step(90); T.input.hold('up');
          for (let i = 0; i < c.n; i++) { step(18); shot(); }
          T.input.release('up'); return fr;
        }
        T.api('player').teleport(p.x, p.z, 0); step(40);
        const n = c.pan || c.fly; let x = p.x, z = p.z, a = 0.3;
        for (let i = 0; i < n; i++) {
          a += c.pan ? (2 * Math.PI) / n : c.w;
          if (c.fly) { x += Math.sin(a) * c.v; z -= Math.cos(a) * c.v; }
          const y = Math.max(0, W.heightAt(x, z)) + c.y;
          R.setCameraOverride({ x, y, z, lx: x + Math.sin(a) * 50, ly: y + 50 * (c.pitch || -0.05), lz: z - Math.cos(a) * 50, fov: 60 });
          step(2); shot();
        }
        R.setCameraOverride(null);
        return fr;
      }, ALL[id]);
    }
    await page.close();
  }
  await server.close();
  return out;
}
const a = await run(A, arg('--pa', '')), b = await run(B, arg('--pb', ''));
const a2 = argv.includes('--nonoise') ? null : await run(A, arg('--pa', ''));
const pg = await browser.newPage();
const cmp = (u, v, want) => pg.evaluate(async ([u, v, want]) => {
  const px = async (s) => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height); };
  const P = await px(u), Q = await px(v), p = P.data, q = Q.data, w = P.width, h = P.height, bw = Math.ceil(w / 16), bs = new Float64Array(bw * Math.ceil(h / 16));
  let n4 = 0, n16 = 0;
  const D = want ? new ImageData(w, h) : null;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, m = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])); if (m > 4) n4++; if (m > 16) n16++; bs[(y >> 4) * bw + (x >> 4)] += m; if (D) { D.data[i] = D.data[i + 1] = D.data[i + 2] = Math.min(255, m * 4); D.data[i + 3] = 255; } }
  let bm = 0, bi = 0; for (let i = 0; i < bs.length; i++) if (bs[i] > bm) { bm = bs[i]; bi = i; }
  let url = null; if (D) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(D, 0, 0); url = c.toDataURL('image/png'); }
  return { n4: 100 * n4 / (w * h), n16: 100 * n16 / (w * h), block: bm / 256, at: [(bi % bw) * 16, Math.floor(bi / bw) * 16], url };
}, [u, v, want]);
const save = (n, url) => fs.writeFileSync(path.join(OUT, n), Buffer.from(url.split(',')[1], 'base64'));
for (const k of Object.keys(a)) {
  if (!a[k]) continue;
  const worst = { n16: -1 }, noise = { n16: 0, block: 0, n4: 0 }; let sum = 0, ns = 0, blk = 0;
  for (let i = 0; i < a[k].length; i++) {
    const d = await cmp(a[k][i].url, b[k][i].url, false); sum += d.n16; blk = Math.max(blk, d.block);
    if (d.n16 > worst.n16) Object.assign(worst, d, { i });
    if (a2) { const e = await cmp(a[k][i].url, a2[k][i].url, false); ns += e.n16; noise.n16 = Math.max(noise.n16, e.n16); noise.block = Math.max(noise.block, e.block); }
  }
  const N = a[k].length, avg = (r, f) => r[k].reduce((s, x) => s + (x[f] || 0), 0) / N, mx = (r, f) => Math.max(...r[k].map((x) => x[f] || 0));
  console.log(`${k.padEnd(18)} >16: ממוצע ${(sum / N).toFixed(2)}% (רעש ${(ns / N).toFixed(2)}%) גרוע ${worst.n16.toFixed(2)}% (רעש ${noise.n16.toFixed(2)}%) פריים ${worst.i} · משבצת ${blk.toFixed(0)} (רעש ${noise.block.toFixed(0)}) | קריאות ${avg(a, 'calls').toFixed(0)}→${avg(b, 'calls').toFixed(0)} (שיא ${mx(a, 'calls')}→${mx(b, 'calls')}) | משולשים ${(avg(a, 'tris') / 1000).toFixed(0)}→${(avg(b, 'tris') / 1000).toFixed(0)}k (שיא ${(mx(a, 'tris') / 1000).toFixed(0)}→${(mx(b, 'tris') / 1000).toFixed(0)}k)`);
  if (OUT) { const d = await cmp(a[k][worst.i].url, b[k][worst.i].url, true); save(`${k}_a.png`, a[k][worst.i].url); save(`${k}_b.png`, b[k][worst.i].url); save(`${k}_d.png`, d.url); }
}
await browser.close();
