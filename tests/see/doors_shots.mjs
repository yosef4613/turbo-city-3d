#!/usr/bin/env node
// כל הדלתות במשחק, בצילום: 25 מ' ו-9 מ' מבחוץ (הדלת פתוחה), ומבט מבפנים אל הדלת. לטבלה ב-docs/v2/r5-see-through.md ולהוכחה.
//   TC3D_DIST=<בנייה> node tests/see/doors_shots.mjs --out <תיקייה> [--ids mall,rooms:fire] [--tod 12] [--q low] [--part 0/4] [--list] [--no-in]
// נכנסים בהליכה אמיתית (מקש קדימה) דרך walkDoor; מבפנים מסתובבים אל הדלת במקשים. מדפיס שורת JSON לכל דלת.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv.slice(2), arg = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; };
const OUT = path.resolve(arg('out', '/tmp/doors')), TOD = arg('tod', '12'), Q = arg('q', 'low'), [PI, PN] = arg('part', '0/1').split('/').map(Number), IDS = arg('ids', '').split(',').filter(Boolean);
fs.mkdirSync(OUT, { recursive: true });
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 450 } }); page.setDefaultTimeout(240000);
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await page.goto(`${server.url}?test&nosave&nomenu&rq=${Q}&quality=${Q}&tod=${TOD}${arg('qs', '')}`);
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
await page.addStyleTag({ content: '.tcui{display:none!important}' });
const list = await page.evaluate(() => {
  const T = window.__TC3D, P = T.api('player'), C = T.api('city'), H = T.api('home'), G = T.api('growth'), L = [];
  T.api('traffic').setDensity(0); if (P.mode() === 'drive') P.exit(); T.step(40);
  const add = (id, name, s) => { if (s) L.push({ id, name, x: s.x, z: s.z, out: s.out }); };
  C.mall().gates().forEach((g, i) => add('mall:' + i, 'קניון טורבו', g));
  for (const p of C.rooms().places()) for (const d of p.doors) add('rooms:' + p.id + ':' + d.id + (d.hidden ? ':hidden' : ''), p.name, { x: d.sill[0], z: d.sill[1], out: d.out });
  add('skytower', 'מגדל הרקיע', C.skytower().sill());
  { const d = C.synagogue().door(); const a = [d.x, d.z], o = C.synagogue().toWorld(0, 1), b = C.synagogue().toWorld(0, 0); add('synagogue', 'בית הכנסת הגדול', { x: a[0], z: a[1], out: [o[0] - b[0], o[1] - b[1]] }); }
  C.terminal().sills().forEach((g) => add('terminal:' + g.id, 'הטרמינל', g));
  add('home', 'הבית', H.house8 ? H.house8().sill() : H.sill && H.sill());
  try { add('neighbor', 'בית השכן', H.neighbor().sill()); } catch { /* */ }
  try { const I = G.interior(); for (const p of I.places()) (p.gates || []).forEach((g, i) => add('garage:' + p.id + ':' + i, p.name, { x: g.sill.x, z: g.sill.z, out: g.out })); } catch (e) { L.push({ id: 'garage-err', err: String(e) }); }
  const seen = new Set(); for (const d of C.inside().doors()) { if (seen.has(d.brand)) continue; seen.add(d.brand); add('shop:' + d.brand, d.name, { x: d.x, z: d.z, out: [d.nx, d.nz] }); }
  return L;
});
if (av.includes('--list')) { for (const d of list) console.log(JSON.stringify(d)); await browser.close(); process.exit(0); }
const todo = (IDS.length ? list.filter((d) => IDS.some((q) => d.id.startsWith(q))) : list).filter((d) => !av.includes('--resume') || !fs.existsSync(path.join(OUT, d.id.replace(/[^\w-]+/g, '_') + '_c_in.jpg'))).filter((_, i) => i % PN === PI);
const shot = async (n) => { await page.evaluate(() => window.__TC3D.render()); await page.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 72 }); };
for (const d of todo) {
  if (d.err) { console.log(JSON.stringify(d)); continue; }
  const f = d.id.replace(/[^\w-]+/g, '_'), t0 = Date.now(), row = { id: d.id, name: d.name };
  try {
    const cam = (r, side) => page.evaluate(({ d, r, side }) => {
      const T = window.__TC3D, P = T.api('player'), [ox, oz] = d.out, ux = -oz, uz = ox, x = d.x + ox * r + ux * side, z = d.z + oz * r + uz * side;
      P.teleport(d.x + ox * 3.1 + ux * 2.2, d.z + oz * 3.1 + uz * 2.2, Math.atan2(-ox, oz)); T.stepOnly(20); const y = P.position().y;
      T.api('render').setCameraOverride({ x, y: y + (r > 12 ? 2.4 : 1.9), z, lx: d.x, ly: y + 1.9, lz: d.z, fov: r > 12 ? 40 : 55 }); T.step(6); T.stepOnly(20); T.step(1);
    }, { d, r, side });
    if (!av.includes('--only-in')) { await cam(25, 5); await shot(f + '_a25'); await cam(9, 2.5); await shot(f + '_b9'); }
    await page.evaluate(() => window.__TC3D.api('render').setCameraOverride(null));
    if (!av.includes('--no-in')) {
      row.in = await page.evaluate(async (d) => {
        const T = window.__TC3D, P = T.api('player'), [ox, oz] = d.out, R = T.api('render'), lay = () => R.camera().layers.mask !== 1;
        P.teleport(d.x + ox * 4, d.z + oz * 4, Math.atan2(-ox, oz)); T.stepOnly(10); T.input.hold('up'); let n = 0; for (; n < 500 && !lay(); n += 4) { T.stepOnly(4); if (n % 40 === 0) await new Promise((r) => setTimeout(r, 0)); } T.input.release('up');
        const t = performance.now(); while (!lay() && performance.now() - t < 60000) { T.stepOnly(1); await new Promise((r) => setTimeout(r, 20)); }
        const C = T.api('city'), H = T.api('home'); const busy = () => ['rooms', 'mall', 'terminal', 'inside', 'synagogue'].some((k) => { try { return C[k]().state() === 'entering'; } catch { return false; } }) || !!document.querySelector('[data-rooms-veil]'); void H;
        while (busy() && performance.now() - t < 60000) { T.stepOnly(1); await new Promise((r) => setTimeout(r, 30)); }
        await new Promise((r) => setTimeout(r, 900)); T.step(5); if (!lay()) return false;
        T.input.hold('left'); T.stepOnly(86); T.input.release('left'); for (let i = 0; i < 8; i++) { T.stepOnly(6); } T.step(3); return true;
      }, d);
      if (row.in) { await shot(f + '_c_in'); await page.evaluate(async () => { // יוצאים דרך ה-api של המקום (ההליכה החוצה נבדקת בבדיקות של כל מקום)
        const T = window.__TC3D, C = T.api('city'), out = () => T.api('render').camera().layers.mask === 1, tr = async (f) => { try { await f(); } catch { /* */ } };
        for (const k of ['rooms', 'mall', 'terminal', 'skytower', 'inside', 'synagogue']) if (!out()) await tr(() => C[k]().exit());
        if (!out()) await tr(() => T.api('growth').interior().exit()); if (!out()) await tr(() => T.api('home').exit());
        for (let i = 0; i < 60 && !out(); i++) { T.stepOnly(2); await new Promise((r) => setTimeout(r, 50)); } T.step(3);
      }); row.outAgain = await page.evaluate(() => window.__TC3D.api('render').camera().layers.mask === 1); }
      if (row.in && !row.outAgain) { console.log(JSON.stringify({ ...row, note: 'לא יצא — טוענים מחדש' })); await page.reload(); await page.waitForFunction(() => document.body.dataset.state === 'ready'); await page.addStyleTag({ content: '.tcui{display:none!important}' }); await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'); T.api('traffic').setDensity(0); if (P.mode() === 'drive') P.exit(); T.step(40); }); }
    }
  } catch (e) { row.err = String(e && e.message).slice(0, 200); }
  row.sec = Math.round((Date.now() - t0) / 1000); console.log(JSON.stringify(row));
}
if (errs.length) console.log('שגיאות בדף: ' + errs.slice(0, 5).join(' | '));
await browser.close(); process.exit(0);
