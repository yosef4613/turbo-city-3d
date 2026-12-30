#!/usr/bin/env node
// מבנים פנימיים של V8 בסצנה (r4-stall-gc): כמה "maps" שונים יש לעצמים, לחומרים ולגאומטריות אחרי הטעינה. עצם ששימש אב־טיפוס
// (Object.create(o)) מקבל מבנה משלו, ואז כל לולאה על הסצנה רצה בלי המטמון של V8. תקין: עשרות; תקלה: מאות.
//   node tests/perf/shapes.mjs [תיקיית בנייה] [--q low] [--max 80]
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), arg = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d);
const dir = av[0] && !av[0].startsWith('--') ? av[0] : 'dist', MAX = +arg('--max', 80);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--js-flags=--allow-natives-syntax'] });
const srv = await serve(dir, 0), page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(600000);
await page.goto(`${srv.url}?test&realidle&rstill&nomenu&nosave&rq=${arg('--q', 'low')}&seed=3`); await page.waitForFunction(() => document.body.dataset.state === 'ready');
const r = await page.evaluate(() => {
  const T = window.__TC3D; T.stepOnly(120); T.render();
  const same = new Function('a', 'b', 'return %HaveSameMap(a, b)'), fast = new Function('o', 'return %HasFastProperties(o)');
  const R = T.api('render'), sc = typeof R.scene === 'function' ? R.scene() : R.scene, set = { objects: new Set(), materials: new Set(), geometries: new Set(), attributes: new Set() };
  sc.traverse((o) => { set.objects.add(o); for (const m of [].concat(o.material || [])) if (m) set.materials.add(m); const g = o.geometry; if (g) { set.geometries.add(g); for (const k in g.attributes) set.attributes.add(g.attributes[k]); } });
  const out = {};
  for (const k in set) { const maps = []; let slow = 0; for (const o of set[k]) { if (!fast(o)) slow++; if (!maps.some((m) => same(m, o))) maps.push(o); } out[k] = { n: set[k].size, shapes: maps.length, slow }; }
  return out;
});
await browser.close();
for (const k in r) console.log(`${k.padEnd(11)} ${r[k].n} · מבנים ${r[k].shapes} · מילון ${r[k].slow}`);
const ok = r.objects.shapes <= MAX; console.log(ok ? '✓' : `✗ יותר מ-${MAX} מבנים לעצמי הסצנה`); process.exit(ok ? 0 : 1);
