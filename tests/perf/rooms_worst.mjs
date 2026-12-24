#!/usr/bin/env node
// הזווית הגרועה ביותר בכל חדר של מבני rooms: 5 נקודות × 8 כיוונים, עם המצלמה, יוסף והאנשים. נכשל מעל 45 קריאות ציור או 60 אלף משולשים.
//   TC3D_DIST=<בנייה> node tests/perf/rooms_worst.mjs station,distribution,tech [--q high]
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv.slice(2), iq = av.indexOf('--q'), Q = iq < 0 ? 'high' : av[iq + 1], ids = (av[0] && !av[0].startsWith('--') ? av[0] : 'station,distribution,tech').split(',');
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(600000); page.on('pageerror', (e) => { bad++; console.log('✗ שגיאה', e.message); });
  await page.goto(`${server.url}?test&nosave&nomenu&rstill&quality=low&rq=low&tod=12`); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  await page.evaluate((q) => window.__TC3D.settings.set('quality', q), Q);
  for (const id of ids) {
    const out = await page.evaluate(async (id) => {
      const T = window.__TC3D, RM = T.api('city').rooms(), R = T.api('render'), res = []; if (RM.inside()) { RM.exit(); T.stepOnly(10); }
      await RM.enter(id, { force: true }); for (let i = 0; i < 30; i++) T.stepOnly(2); await new Promise((r) => setTimeout(r, 800));
      const W = RM.R().walker;
      for (const S of RM.plan()) for (const m of S.rooms) {
        let calls = null, tris = null;
        for (const [fx, fz] of [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) {
          const x = m.x0 + (m.x1 - m.x0) * fx, z = m.z0 + (m.z1 - m.z0) * fz; if (W.blocked(x, z, S.i, 0.27)) continue;
          for (let k = 0; k < 8; k++) {
            RM.walkTo(x, z, (k * Math.PI) / 4, S.i); for (let j = 0; j < 4; j++) { T.stepOnly(8); T.render(); } // המצלמה מתייצבת
            const s = R.stats(), e = { at: `${x.toFixed(1)},${z.toFixed(1)},${k * 45}°`, calls: s.calls, tris: s.triangles }; if (!calls || e.calls > calls.calls) calls = e; if (!tris || e.tris > tris.tris) tris = e;
          }
        }
        if (calls) res.push({ room: m.id, calls, tris });
      }
      return res;
    }, id);
    const c = Math.max(...out.map((q) => q.calls.calls)), t = Math.max(...out.map((q) => q.tris.tris)), ok = c <= 45 && t <= 60000; if (!ok) bad++;
    console.log(`${ok ? '✓' : '✗'} ${id}: עד ${c} קריאות ו-${t} משולשים`); for (const q of out) console.log(`    ${q.room.padEnd(10)} ${q.calls.calls} (${q.calls.at}) · ${q.tris.tris} (${q.tris.at})`);
  }
} finally { await browser.close(); server.close && server.close(); }
process.exit(bad ? 1 : 0);
