#!/usr/bin/env node
// השוואת תמונה בין שתי בניות (r4-stall-gc): אותו רצף צעדים, אותה מצלמה — צילום של כל אחת, ואחוז הפיקסלים השונים.
// node tests/perf/gpu/ab.mjs <distA> <distB> [--q high] [--tods 12,22] [--size 640x360] [--out dir] [--stops bay,beach,center,port]
//   ‏--pa / --pb 'x=1' — פרמטרים לכתובת לכל צד (אפשר אותה בנייה פעמיים, עם דגל שונה)
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const [A, B] = argv;
const Q = arg('--q', 'high'), TODS = arg('--tods', '12,22').split(',').map(Number), OUT = arg('--out', null);
const [W, H] = arg('--size', '640x360').split('x').map(Number);
const ALL = { bay: [929, 8, 1650, 400, 4, 1700], beach: [929, 3, 1650, 700, 30, 1300], center: [0, 0, 0, 0, 0, 0, 'city_square'], port: [0, 0, 0, 0, 0, 0, 'port_containers'], hills: [3452, 8, 552, 2000, 60, 1800] };
const STOPS = arg('--stops', 'bay,beach,center,port').split(',');
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function shoot(dist, tag, extra) {
  const server = await serve(path.resolve(dist), 0);
  const out = {};
  for (const tod of TODS) {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    page.setDefaultTimeout(600000);
    await page.goto(server.url + `?test&nosave&rstill&rq=${Q}&tod=${tod}${extra ? '&' + extra : ''}`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready');
    for (const s of STOPS) {
      const r = await page.evaluate(async (st) => {
        const T = window.__TC3D, R = T.api('render'), P = T.api('player'), wd = T.api('world');
        R.setCameraOverride(null);
        const step = T.stepOnly || T.step;
        if (st[6]) {
          const p = wd.poi(st[6]), n = T.api('city').nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
          P.teleport(n.x, n.z, n.heading || 0); step(40);
        } else {
          P.teleport(st[0], st[2], 0); step(20);
          R.setCameraOverride({ x: st[0], y: wd.heightAt(st[0], st[2]) + st[1], z: st[2], lx: st[3], ly: st[4], lz: st[5], fov: 60 });
          step(6);
        }
        T.render();
        const url = R.canvas().toDataURL('image/png');
        const snap = T.state().systems?.render || {};
        return { url, calls: R.stats().calls, tris: R.stats().triangles, refl: snap.waterRefl };
      }, ALL[s]);
      out[s + '_' + tod] = r;
      if (OUT) fs.writeFileSync(path.join(OUT, `${s}_${tod}_${Q}_${tag}.png`), Buffer.from(r.url.split(',')[1], 'base64'));
    }
    await page.close();
  }
  await server.close();
  return out;
}
const a = await shoot(A, 'a', arg('--pa', '')), b = await shoot(B, 'b', arg('--pb', ''));
const pg = await browser.newPage();
for (const k of Object.keys(a)) {
  const d = await pg.evaluate(async ([u, v]) => {
    const px = async (s) => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const p = await px(u), q = await px(v); let n4 = 0, n16 = 0, max = 0, sum = 0;
    for (let i = 0; i < p.length; i += 4) { const m = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])); if (m > 4) n4++; if (m > 16) n16++; if (m > max) max = m; sum += p[i]; }
    const N = p.length / 4; return { n4: (100 * n4 / N).toFixed(2), n16: (100 * n16 / N).toFixed(2), max, mean: Math.round(sum / N) };
  }, [a[k].url, b[k].url]);
  console.log(k.padEnd(12), `שונה >4: ${d.n4}%  >16: ${d.n16}%  מרבי ${d.max}  בהירות ${d.mean} | קריאות ${a[k].calls} → ${b[k].calls} | משולשים ${a[k].tris} → ${b[k].tris} | השתקפות ${JSON.stringify(a[k].refl && a[k].refl.renders)} → ${JSON.stringify(b[k].refl && b[k].refl.renders)}`);
}
await browser.close();
