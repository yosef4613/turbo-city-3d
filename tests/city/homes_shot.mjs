#!/usr/bin/env node
// צילום הבתים שקונים (r9-homes): מבחוץ, כל חדר, והמרפסת. TC3D_DIST=<בנייה> node tests/city/homes_shot.mjs casa_hills [--q low|high] [--tod 11] [--own] [--out תיקייה] [--only out,rooms,deck] [--view חדר:x,z,מעלות[,pitch]]…
import path from 'node:path'; import fs from 'node:fs'; import { chromium } from 'playwright'; import { fileURLToPath } from 'node:url'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv.slice(2), id = av[0];
const opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; }, own = av.includes('--own'), only = opt('only', 'out,rooms,deck').split(','), views = av.flatMap((a, i) => (a === '--view' ? [av[i + 1]] : []));
const out = opt('out', path.join(ROOT, 'docs', 'v2', 'r9-homes')), q = opt('q', 'low'), tod = opt('tod', '11'), tag = id.slice(5) + (own ? '_own' : '') + (tod === '11' ? '' : '_' + tod); fs.mkdirSync(out, { recursive: true });
const sv = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage({ viewport: { width: 1120, height: 630 } }); p.setDefaultTimeout(240000);
  p.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || /חדרים|בתים|מרפסת|shader/i.test(t)) console.log('[' + m.type() + ']', t.slice(0, 500)); }); p.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await p.goto(sv.url + `?test&nosave&nomenu&rstill&quality=${q}&rq=${q}&tod=${tod}`); await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state)); await p.addStyleTag({ content: '.tcui{display:none!important}' });
  const save = (n) => p.screenshot({ path: path.join(out, `${tag}_${n}.jpg`), type: 'jpeg', quality: 80 });
  const info = await p.evaluate(async ({ id, own }) => {
    const T = window.__TC3D, H = T.api('city').homes(), E = T.api('economy'); if (own) { T.emit('story:chapter', { chapter: 6 }); T.stepOnly(2); E.add(400000, 'test'); const r = E.homes().buy(id, true); if (!r.ok) return r; }
    const R = T.api('city').rooms(), d = R.door(id), P = T.api('player'), out = d; if (P.mode() === 'drive') P.exit(true); P.teleport(d.x + d.nx * 9, d.z + d.nz * 9, d.heading); T.step(60); await new Promise((r) => setTimeout(r, 1500)); T.step(200); return { ...out, list: H.list().find((q) => q.id === id), err: H.err };
  }, { id, own }); console.log(JSON.stringify(info));
  if (only.includes('out')) { const C = opt('cam') ? JSON.parse(opt('cam')) : [[5, 13, 3.6, 0, 2.2], [-9, 9, 3, 1, 2], [0, 5, 1.9, 0, 1.5]]; let i = 0;
    for (const [x, z, y, lx, ly] of C) { await p.evaluate(({ d, x, z, y, lx, ly }) => { const T = window.__TC3D, W = (a, c) => [d.wx + d.nz * a + d.nx * c, d.wz - d.nx * a + d.nz * c], a = W(x, z), b = W(lx, 0), h = T.api('player').position().y; T.api('render').setCameraOverride({ x: a[0], y: h + y, z: a[1], lx: b[0], ly: h + ly, lz: b[1], fov: 58 }); T.step(4); T.render(); }, { d: info, x, z, y, lx, ly }); await save('out' + i++); }
    await p.evaluate(() => { window.__TC3D.api('render').setCameraOverride(null); }); }
  if (only.includes('rooms') || views.length) {
    const ok = await p.evaluate(async (id) => { const R = window.__TC3D.api('city').rooms(); const r = await R.enter(id, { force: true }); return [r, R.err(), R.stats().enterMs]; }, id); console.log('כניסה', JSON.stringify(ok));
    const L = views.length ? views.map((v) => { const [r, s] = v.split(':'); return [r, ...s.split(',').map(Number)]; }) : await p.evaluate(() => window.__TC3D.api('city').rooms().plan().flatMap((s) => s.rooms.map((r) => [r.id, null])));
    for (const [room, x, z, yaw, pitch] of L) { await p.evaluate(({ room, x, z, yaw, pitch }) => { const T = window.__TC3D, R = T.api('city').rooms(), s = R.plan().find((q) => q.rooms.some((r) => r.id === room)), r = s.rooms.find((q) => q.id === room);
      const c = [r.x0 + 0.35, r.z1 - 0.35], e = [(r.x0 + r.x1) / 2 + (r.x1 - r.x0) * 0.12, (r.z0 + r.z1) / 2], X = x ?? c[0], Z = z ?? c[1]; R.walkTo(x == null ? (r.x0 + r.x1) / 2 : X, z == null ? (r.z0 + r.z1) / 2 : Z, 0, s.i); T.step(8); const a = yaw == null ? null : (yaw * Math.PI) / 180;
      R.R().shot({ x: X, y: s.y + 1.95, z: Z, fov: 74 }, a == null ? { x: e[0], y: s.y + 0.95, z: e[1] } : { x: X + Math.sin(a) * 5, y: s.y + 1.95 + (pitch || -0.8), z: Z - Math.cos(a) * 5 }, 99); T.step(10); T.render(); }, { room, x, z, yaw, pitch }); await save('in_' + room + (x == null ? '' : '_' + [x, z, yaw].join('_'))); }
    await p.evaluate(() => { const T = window.__TC3D, R = T.api('city').rooms(); R.R().shot({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }, 0); R.exit('main'); T.step(30); });
  }
  if (only.includes('deck')) { const ok = await p.evaluate(async (id) => { const T = window.__TC3D, D = T.api('city').decks(), r = D.open(id + '_deck'); T.step(60); await new Promise((q) => setTimeout(q, 400)); T.render(); return r; }, id); if (ok) { await save('deck0'); await p.evaluate(() => { const T = window.__TC3D, a = T.api('city').decks().actions().find((q) => q.id === 'scope'); if (a) { T.api('player').teleport(a.x, a.z, T.api('player').position().heading); T.step(40); T.render(); } }); await save('deck1'); } }
} finally { await b.close(); sv.close && sv.close(); }
process.exit(0);
