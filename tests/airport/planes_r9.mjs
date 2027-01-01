#!/usr/bin/env node
// r9-planes: צילומים בתוך המשחק של הדגמים בשדה, בדף אחד. TC3D_DIST=<בנייה> node tests/airport/planes_r9.mjs [--only a,b] [--q low|high] [--tod 14] [--out תיקייה] [--sec שניות סימולציה לפני]
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; }, out = opt('out', '/tmp/planes_r9'), q = opt('q', 'low'), only = opt('only', '').split(',').filter(Boolean); fs.mkdirSync(out, { recursive: true });
const st = (id, dx, y, dz, tx, ty, tz, fov = 45) => `const s = L.stands.find((q) => q.id === '${id}'); return { x: s.x + ${dx}, y: L.ground + ${y}, z: s.zNose + ${dz}, lx: s.x + ${tx}, ly: L.ground + ${ty}, lz: s.zNose + ${tz}, fov: ${fov} };`;
const ga = (x, y, z, tx, ty, tz, fov) => `const X = (L.taxi.x0 + L.taxi.x1) / 2 - 60, Z = L.taxi.z; if (!globalThis.__ga) { globalThis.__ga = 1; for (const [t, l, x, z] of [['AC-BJ-01','private:0',0,0],['AC-BJ-01','private:1',0,30],['AC-BJ-01','private:3',28,30],['AC-PR-01','private:0',36,0],['AC-PR-01','private:2',50,16],['AC-PR-01','private:3',50,0]]) { const h = F.add(t, l); F.set(h, { x: X + x, y: L.ground, z: Z + z, heading: Math.PI / 2, gear: 1, lights: { nav: 1, beacon: 1 }, visible: true }); } } return { x: X + ${x}, y: L.ground + ${y}, z: Z + ${z}, lx: X + ${tx}, ly: L.ground + ${ty}, lz: Z + ${tz}, fov: ${fov} };`;
const CAMS = {
  lg: st('G3', 46, 9, 74, 0, 6, 26, 50), lgnose: st('G3', 26, 5, 20, 0, 6, 8, 50), heavy: st('K1', -42, 8, -18, 0, 5, 14, 50), hold: st('K1', -5, 3.6, -14, 0, 4, 10, 55), heavyback: st('K1', 60, 16, 78, 0, 7, 26, 50),
  qj: st('G2', 24, 5, 44, 0, 3.5, 12, 45), tb: st('R2', 15, 4, 26, 0, 2.6, 6, 45), nb: st('G1', -21, 4, 30, 0, 4, 9, 45), mw: st('G6', 30, 6, 46, 0, 5, 16, 45),
  row: `return { x: 1800, y: L.ground + 46, z: 3590, lx: 1800, ly: L.ground, lz: 3450, fov: 62 };`, rowW: `return { x: 1500, y: L.ground + 60, z: 3600, lx: 1600, ly: L.ground, lz: 3450, fov: 60 };`,
  air: `const r = L.runway, a = [['AC-LG-01','mirage:0',0,0],['AC-HC-01','pelicarga:0',-90,-10],['AC-XG-01','sunbeak:0',150,30],['AC-XW-01','coral:0',-190,8],['AC-QJ-01','tidewind:1',62,16],['AC-TB-01','swiftpak:0',46,-22]]; for (const [t, l, x, y] of a) { const h = F.add(t, l); F.set(h, { x: r.x0 + 560 + x, y: L.ground + 95 + y, z: r.z + x * 0.25, heading: Math.PI / 2, pitch: 0.09, roll: 0.05, gear: 0, lights: { nav: 1, beacon: 1 }, visible: true }); } return { x: r.x0 + 610, y: L.ground + 92, z: r.z + 105, lx: r.x0 + 535, ly: L.ground + 92, lz: r.z, fov: 62 };`,
  // r10-ga: סילון מנהלים ומטוס קל על ציר ההסעה, מקרוב (ga1–ga6) ומרחוק; gaout0 / gaout — אותה מצלמה לפני שהם נוספו ואחרי, כשהם מאחורי הגב (אסור שתיתוסף קריאת ציור); gaair — באוויר
  gaout0: ga(150, 20, -30, 400, 4, -60, 50).replace('!globalThis.__ga', 'false'), gaout: ga(150, 20, -30, 400, 4, -60, 50), ga1: ga(23, 3, -13, 4.5, 2.5, 0, 42), ga2: ga(4, 2.6, -24, 7, 2.6, 0, 46), ga3: ga(-16, 6, 15, 6, 2.3, 0, 46), ga4: ga(44.5, 1.9, -7, 38.5, 1.25, 0, 45), ga5: ga(36, 1.7, -10, 37, 1.3, 0, 42), ga6: ga(29.5, 3, 7.5, 37.5, 1.2, 0, 42),
  gaall: ga(76, 9, 36, 27, 1, 12, 44), gafar: ga(70, 16, 215, 22, 1, 10, 22),
  gaair: `const r = L.runway, a = [['AC-BJ-01','private:0',0,0,0],['AC-PR-01','private:2',-6,-5,-17]]; for (const [t, l, x, y, z] of a) { const h = F.add(t, l); F.set(h, { x: r.x0 + 560 + x, y: L.ground + 90 + y, z: r.z + z, heading: Math.PI / 2, pitch: 0.1, roll: 0.12, gear: 0, lights: { nav: 1, beacon: 1, strobe: 1, landing: 1 }, visible: true }); } return { x: r.x0 + 580, y: L.ground + 88, z: r.z - 34, lx: r.x0 + 558, ly: L.ground + 89, lz: r.z - 6, fov: 48 };`,
};
const server = await serve(path.resolve(process.env.TC3D_DIST || 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }); page.setDefaultTimeout(200000);
  page.on('console', (m) => { if (m.type() === 'error' || /שדה|הצי|קרקע/.test(m.text())) console.log('[' + m.type() + ']', m.text().slice(0, 400)); }); page.on('pageerror', (e) => console.log('[pageerror]', (e.stack || '').slice(0, 500)));
  await page.goto(`${server.url}?test&nosave&nomenu&rstill&quality=${q}&rq=${q}&tod=${opt('tod', '14')}&seed=3`); await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''));
  await page.addStyleTag({ content: '.tcui{display:none!important}' });
  await page.evaluate((sec) => { const T = window.__TC3D; T.api('player').teleport(1700, 3470, 0); for (let i = 0; i < sec; i += 2) T.stepOnly(120); }, +opt('sec', 34));
  for (let i = 0; i < 30; i++) if (await page.evaluate(() => { window.__TC3D.step(1); return globalThis.__airportFleet.debug().rows.every((r) => r.logos || r.final); })) break; else await page.waitForTimeout(300);
  for (const [id, src] of Object.entries(CAMS)) {
    if (only.length && !only.includes(id)) continue;
    const r = await page.evaluate((src) => { const T = window.__TC3D, c = new Function('L', 'F', src)(globalThis.__airportLayout, globalThis.__airportFleet); T.api('render').setCameraOverride(c); for (let i = 0; i < 3; i++) T.step(1); T.render(); const s = T.api('render').stats(); return { url: T.api('render').canvas().toDataURL('image/jpeg', 0.85), calls: s.calls, tris: s.triangles }; }, src);
    const f = path.join(out, `${id}_${q}.jpg`); fs.writeFileSync(f, Buffer.from(r.url.split(',')[1], 'base64')); console.log(f, r.calls, r.tris);
  }
} finally { await browser.close(); server.close && server.close(); }
