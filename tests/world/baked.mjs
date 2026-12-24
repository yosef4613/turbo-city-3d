#!/usr/bin/env node
// המסכות שהבנייה מכינה (tools/bake_world.mjs): זהות בית מול בית לחישוב בדפדפן, והמשחק באמת משתמש בהן.
//   node tests/world/baked.mjs [<בנייה>]   (ברירת מחדל dist)
// העלייה הראשונה — עם הקובץ; השנייה — הקובץ חסום, ולכן המשחק מחשב לבד. כל טקסטורה גדולה שעולה לכרטיס חייבת להיות זהה.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const s = await serve(path.resolve(process.argv[2] || path.join(ROOT, 'dist')), 0);
const br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function run(mode) {
  const p = await br.newPage({ viewport: { width: 320, height: 180 } }), out = { log: [], errs: [], asked: 0 };
  p.setDefaultTimeout(180000);
  p.on('console', (m) => { if (/מסכות/.test(m.text())) out.log.push(m.text().slice(0, 160)); });
  p.on('pageerror', (e) => out.errs.push(e.message));
  await p.route(/baked\/world_masks\.json/, async (r) => {
    out.asked++;
    if (mode === 'none') return r.fulfill({ status: 200, contentType: 'application/json', body: 'null' });
    if (mode === 'old') { const j = await (await r.fetch()).json(); j.key = 'old'; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) }); }
    return r.continue();
  });
  await p.addInitScript(() => {
    const H = (window.__h = []), P = WebGL2RenderingContext.prototype;
    const hash = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let h = 0x811c9dc5; for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); return (h >>> 0).toString(16); };
    for (const k of ['texImage2D', 'texSubImage2D']) { const f = P[k]; P[k] = function (...a) { const y = a.slice(-2).find((q) => ArrayBuffer.isView(q)); if (y && y.byteLength >= 65536) H.push(k + ' ' + y.byteLength + ' ' + hash(y)); return f.apply(this, a); }; }
  });
  await p.goto(s.url + '?test&nosave&rq=low&seed=3');
  await p.waitForFunction(() => document.body.dataset.state === 'ready');
  out.tex = (await p.evaluate(() => { window.__TC3D.step(10); return { h: window.__h, w: window.__TC3D.state().world }; }));
  await p.close();
  return out;
}
const a = await run('file'), b = await run('none'), c = await run('old');
const same = (x, y) => [...x.tex.h].sort().join() === [...y.tex.h].sort().join() && JSON.stringify(x.tex.w) === JSON.stringify(y.tex.w);
const big = a.tex.h.filter((x) => / 16777216 /.test(x)).length;
const res = [
  ['המשחק מקבל את הקובץ (הטביעה תואמת)', a.asked > 0 && !a.log.some((l) => /מחשבים/.test(l)), a.log.join(' | ')],
  ['המסכות עלו לכרטיס, זהות לחישוב בדפדפן', big > 0 && same(a, b), `${a.tex.h.length} טקסטורות`],
  ['קובץ של נתונים אחרים — אזהרה, והמשחק מחשב לבד', c.log.some((l) => /מחשבים/.test(l)) && same(b, c), ''],
  ['בלי שגיאות', ![a, b, c].some((x) => x.errs.length), [a, b, c].flatMap((x) => x.errs).join(' | ')],
];
for (const [n, ok, i] of res) console.log(`${ok ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`);
await br.close(); await s.close(); process.exit(res.every((r) => r[1]) ? 0 : 1);
