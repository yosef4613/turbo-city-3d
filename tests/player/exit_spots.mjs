#!/usr/bin/env node
// יוצאים מרכב שחונה צמוד (r8-cardoors): רכב מאחורי הדלת, רכב משמאל, בין שני רכבים, מוקף מארבעה צדדים, וקיר משמאל.
// תמיד בצד פנוי: לא בתוך רכב או קיר, לא מעבר לקיר, קרוב לרכב, ואפשר ללכת משם.   node tests/player/exit_spots.mjs [--no-build]   (‏TC3D_DIST — בנייה אחרת)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 256, height: 144 } });
await page.goto(server.url + '?test&nosave&nomenu&seed=3&rq=low&tod=12&weather=clear');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
const R = await page.evaluate(() => {
  const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), C = T.api('city'), out = [];
  T.api('traffic').setDensity(0); if (P.mode() === 'drive') P.exit(true); T.simOnly(120);
  const p0 = P.position(), road = C.nearestRoad(p0.x + 40, p0.z + 40, 300), made = [];
  const cols = (x, z, r) => (C.collidersNear(x, z, r) || []).filter((c) => !(c.h < 0.4) && c.maxX - c.minX > 0.3 && c.maxZ - c.minZ > 0.3);
  // קיר: צלע מערבית של בניין גדול, שלידה יש מקום לרכב
  const walls = []; for (let i = -6; i <= 6 && walls.length < 3; i++) for (let j = -6; j <= 6 && walls.length < 3; j++) for (const c of cols(p0.x + i * 40, p0.z + j * 40, 30)) {
    if (c.maxZ - c.minZ < 14 || c.maxX - c.minX < 8 || walls.some((w) => w.c.minX === c.minX)) continue;
    const z = (c.minZ + c.maxZ) / 2, x = c.minX - 1.35; if (cols(x - 1.5, z, 5).some((q) => q !== c && q.minX < x + 1.1 && q.maxX > x - 4 && q.minZ < z + 4 && q.maxZ > z - 4) || T.api('world').isWater(x, z)) continue;
    walls.push({ c, x, z }); if (walls.length >= 3) break;
  }
  const inCar = (x, z, r) => V.list().filter((o) => Math.hypot(o.x - x, o.z - z) < 14).find((o) => { const sp = V.spec(o.type), c = Math.cos(o.heading), s = Math.sin(o.heading), a = x - o.x, b = z - o.z; return Math.abs(a * c + b * s) < sp.w / 2 + r && Math.abs(-a * s + b * c) < sp.len / 2 + r; });
  function run(name, type, at, around, wall) {
    for (const id of made.splice(0)) V.despawn(id); T.simOnly(2);
    const c = Math.cos(at.h), s = Math.sin(at.h), w = (x, z) => ({ x: at.x + x * c - z * s, z: at.z + x * s + z * c }), sp = V.spec(type);
    const put = (t, x, z) => { const q = w(x, z), id = V.spawn(t, { ...q, heading: at.h }, { driver: 'none' }); made.push(id); return id; };
    const me = put(type, 0, 0); for (const f of around(sp)) put(...f);
    T.simOnly(40); const q = w(0, 9); P.teleport(q.x, q.z, 0); P.enter(me, true); T.simOnly(20);
    const v = V.get(me); P.exit(); T.simOnly(130);
    const p = P.position(), st = T.state().player.state, hit = inCar(p.x, p.z, 0.15), cl = cols(p.x, p.z, 6).find((k) => p.x > k.minX && p.x < k.maxX && p.z > k.minZ && p.z < k.maxZ), far = Math.hypot(p.x - v.x, p.z - v.z);
    let go = 0; for (let k = 0; k < 8 && go < 1.2; k++) { P.teleport(p.x, p.z, (k * Math.PI) / 4); T.input.hold('up'); T.simOnly(60); T.input.clear(); const e = P.position(); go = Math.max(go, Math.hypot(e.x - p.x, e.z - p.z)); T.simOnly(5); }
    const a = p.x - v.x, b = p.z - v.z;
    out.push({ name: `${name} · ${type}`, ok: P.mode() === 'foot' && !/exit/.test(st) && !hit && !cl && far < sp.len / 2 + 4 && go >= 1.2 && !(wall && p.x > wall.c.minX), at: [(a * c + b * s).toFixed(2), (-a * s + b * c).toFixed(2)].join(), go: go.toFixed(1), hit: hit && hit.type, wall: !!cl });
  }
  const at = { x: road.x, z: road.z, h: road.heading };
  for (const t of ['sedan', 'sport', 'minivan', 'truck']) {
    run('פנוי', t, at, () => []);
    run('רכב מאחורי הדלת', t, at, (sp) => [['sedan', -(sp.w / 2 + 1.0), (t === 'truck' ? -sp.len * 0.3 : 0.6) + 3.1]]);
    run('רכב צמוד משמאל', t, at, (sp) => [['sedan', -(sp.w / 2 + 1.3), 0]]);
    run('בין שני רכבים', t, at, (sp) => [['sedan', -(sp.w / 2 + 1.3), 0], ['sedan', sp.w / 2 + 1.3, 0]]);
    run('מוקף מארבעה צדדים', t, at, (sp) => [['sedan', -(sp.w / 2 + 1.3), 0], ['sedan', sp.w / 2 + 1.3, 0], ['sedan', 0, -(sp.len / 2 + 2.8)], ['sedan', 0, sp.len / 2 + 2.8]]);
  }
  for (const w of walls) for (const t of ['sedan', 'sport']) run('קיר משמאל', t, { x: w.x, z: w.z, h: Math.PI }, () => [], w); // החרטום דרומה: צד שמאל אל הקיר ממזרח
  return { out, walls: walls.length };
});
for (const r of R.out) ok(r.name, r.ok, `יצא אל ${r.at}, הלך ${r.go} מ'${r.hit ? ', בתוך ' + r.hit : ''}${r.wall ? ', בתוך קיר' : ''}`);
ok('נבדקו גם קירות', R.walls > 0, R.walls);
await browser.close(); await server.close(); process.exit(bad ? 1 : 0);
