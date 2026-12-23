#!/usr/bin/env node
// מקומות הדיג: תכנון (בלי עץ על מזח, לא על שביל), והליכה אמיתית במקשים על 4 מזחי הבריכה, מזח הדיג והעמדות — הלוך ושוב, בלי ליפול למים.
// node tests/fishing/places.mjs [--plan] · TC3D_DIST — תיקיית הבנייה
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { planParks } from '../../src/shared/parks.js'; import { mergeWorldPart } from '../../src/shared/worldload.js'; import { pondHoles, JETTY, fishingSpots, pondWater } from '../../src/shared/fishing_places.js'; import { isWater, pointInPoly } from '../../src/shared/terrain.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const rd = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world', f), 'utf8')), world = rd('world.json'); for (const f of world.parts) mergeWorldPart(world, rd(f));
const plan = planParks(world), pk = plan.parks.find((p) => p.lake.fish), f = pk.lake.fish, spots = fishingSpots(plan), wy = pondWater(plan);
ok('4 מזחים וביתן בגן הרכבת', f.piers.length === 4 && !!f.kiosk, f.kiosk && `${f.kiosk.x.toFixed(0)}, ${f.kiosk.z.toFixed(0)}`);
{ const near = plan.near(f.kiosk.x, f.kiosk.z); ok('הביתן לא על שביל', near.d > near.p.w / 2 + 1.8, `${near.d.toFixed(1)} מ' מציר השביל`); }
{ const T = world.props.trees, H = pondHoles(f), hid = (t) => plan.keepOut.some((p) => pointInPoly(t[0], t[1], p)); const on = T.filter((t) => H.some((h) => t[0] > h[0] - 1 && t[0] < h[1] + 1 && t[1] > h[2] - 1 && t[1] < h[3] + 1) || Math.hypot(t[0] - f.kiosk.x, t[1] - f.kiosk.z) < 3).filter((t) => !hid(t)); ok('אין עץ על מזח או על הביתן', on.length === 0, String(on.length)); }
for (const p of f.piers) { const lp = pk.paths.find((q) => q.kind === 'lake'); let d = 1e9; for (const q of lp.pts) d = Math.min(d, Math.hypot(q[0] - p.foot[0], q[1] - p.foot[1])); if (d > 6) ok('המזח מתחיל ליד השביל ' + p.id, false, d.toFixed(1)); }
ok('15 עמדות עם מים לפניהן', spots.length === 15 && spots.every((s) => { const x = s.x + Math.sin(s.dir) * 5, z = s.z - Math.cos(s.dir) * 5; return s.water === 'pond' ? wy(x, z) != null : isWater(x, z); }), spots.filter((s) => { const x = s.x + Math.sin(s.dir) * 5, z = s.z - Math.cos(s.dir) * 5; return !(s.water === 'pond' ? wy(x, z) != null : isWater(x, z)); }).map((s) => s.id).join());
if (!process.argv.includes('--plan')) {
  const { chromium } = await import('playwright'), { serve } = await import('../../tools/serve.mjs'), server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), page = await b.newPage({ viewport: { width: 320, height: 180 } }), errs = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('response', (r) => { if (r.status() >= 400) console.log('  חסר:', r.status(), r.url()); }); page.on('console', (m) => { if (m.type() === 'error' || /דיג:/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(`${server.url}?test&tod=12&rq=low`); await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
  await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'); for (let i = 0; i < 400 && P.mode() !== 'foot'; i += 10) { if (i % 80 === 0) T.input.tap('use'); T.stepOnly(10); } });
  ok('יוסף ברגל', await page.evaluate(() => window.__TC3D.api('player').mode()) === 'foot');
  // הולך מ-a אל b במקש קדימה; מחזיר כמה התקדם (מ'), הגובה המזערי והסופי, והסטייה הצידה
  const walk = (a, c, y, sec = 14) => page.evaluate(([a, c, y, sec]) => {
    const T = window.__TC3D, P = T.api('player'), dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz), h = Math.atan2(dx, -dz); T.input.clear(); P.teleport(a[0], a[1], h, y); T.stepOnly(30); const y0 = P.position().y; T.input.hold('up'); let min = 1e9, u = 0, max = -1e9;
    for (let k = 0; k < sec * 6; k++) { T.stepOnly(10); const p = P.position(); u = ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / L; min = Math.min(min, p.y); max = Math.max(max, p.y); if (u > L) break; } T.input.clear(); T.stepOnly(20); const p = P.position(); return { u: +u.toFixed(2), L: +L.toFixed(2), y0: +y0.toFixed(2), min: +min.toFixed(2), max: +max.toFixed(2), y: +p.y.toFixed(2), x: +p.x.toFixed(2), z: +p.z.toFixed(2) }; }, [a, c, y, sec]);
  const off = (p, r) => [pk.lake.x + p.dx * r, pk.lake.z + p.dz * r];
  for (const p of f.piers) {
    const A = off(p, p.r1 + 1.2), B = off(p, p.tip + 0.55), go = await walk(A, B), beyond = await walk(B, off(p, p.tip - 6), p.y, 4), back = await walk(B, A, p.y), sd = await walk(off(p, p.r0 - 1), [off(p, p.r0 - 1)[0] - p.dz * 6, off(p, p.r0 - 1)[1] + p.dx * 6], p.y, 4);
    ok(`בריכה, מזח ${p.he}: הולכים עד הקצה`, go.u >= go.L - 0.4 && Math.abs(go.y - p.y) < 0.12, JSON.stringify(go)); ok('  לא נופלים מהקצה', beyond.u < 1.6 && beyond.min > p.y - 0.15, JSON.stringify(beyond)); ok('  לא נופלים מהצד', sd.u < 1.7 && sd.min > p.y - 0.15, JSON.stringify(sd)); ok('  חוזרים לשביל', back.u >= back.L - 0.4, JSON.stringify(back));
  }
  { const J = JETTY, A = [J.x0 + 3, J.z], B = [J.headX + 0.9, J.z], go = await walk(A, B, undefined, 40), bk = await walk(B, A, J.y, 40), be = await walk(B, [J.headX - 6, J.z], J.y, 4), sd = await walk([850, J.z], [850, J.z + 8], J.y, 4), hd = await walk([J.headX + 2, J.z], [J.headX + 2, J.z - 5], J.y, 6);
    ok('מזח הדיג: מהחול עד הראש', go.u >= go.L - 0.6 && Math.abs(go.y - J.y) < 0.12, JSON.stringify(go)); ok('  וחזרה', bk.u >= bk.L - 0.6 && bk.min > 1.6, JSON.stringify(bk)); ok('  המעקה עוצר בקצה ובצד', be.u < 1.5 && sd.u < 1.8 && be.min > J.y - 0.1 && sd.min > J.y - 0.1, JSON.stringify([be, sd])); ok('  הולכים לאורך הראש', hd.u > 4, JSON.stringify(hd)); }
  const st = await page.evaluate((S) => { const T = window.__TC3D, P = T.api('player'), o = []; for (const s of S) { P.teleport(s.x, s.z, s.dir, s.y); T.stepOnly(40); const p = P.position(); if (Math.abs(p.y - s.y) > 0.2 || Math.hypot(p.x - s.x, p.z - s.z) > 0.5) o.push([s.id, +(p.y - s.y).toFixed(2), +Math.hypot(p.x - s.x, p.z - s.z).toFixed(2)]); } return o; }, spots);
  ok('עומדים בכל 15 העמדות בגובה הנכון', st.length === 0, JSON.stringify(st)); ok('אין שגיאות', errs.length === 0, [...new Set(errs)].slice(0, 3).join(' | '));
  await b.close(); await server.close();
}
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
