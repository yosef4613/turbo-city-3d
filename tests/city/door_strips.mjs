#!/usr/bin/env node
// פס פנוי מול כל דלת: ברוחב הדלת (1 מ' לכל צד) ועד 2 מ' מהמקום שבו יוסף עומד מולה. בלי מדחן, עמוד, פח, ספסל, עציץ, תמרור או עץ.
// שימוש: node tests/city/door_strips.mjs [--no-build] [--json <קובץ>]   (‎TC3D_DIST=<בנייה>)
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { execSync } from 'node:child_process'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv, J = av.includes('--json') ? av[av.indexOf('--json') + 1] : null;
if (!av.includes('--no-build')) execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0; const ok = (t, v, x = '') => { if (!v) bad++; console.log((v ? '✓ ' : '✗ ') + t + (x ? ' — ' + x : '')); };
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(240000);
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12'); await page.waitForFunction(() => document.body.dataset.state === 'ready');
  const r = await page.evaluate(() => {
    const T = window.__TC3D, C = T.api('city'), S = C.streetItems(), D = [], hits = [], count = {};
    for (const d of C.inside().doors()) D.push({ n: `${d.brand}/${d.bid}`, x: d.x - d.nx * 0.35, z: d.z - d.nz * 0.35, nx: d.nx, nz: d.nz, back: 0.75, w: 1 }); // הסף: 0.75 מ' מהחזית
    for (const p of C.rooms().places()) for (const d of p.doors) if (!d.hidden) D.push({ n: `${p.id}/${d.id}`, x: d.sill[0], z: d.sill[1], nx: d.out[0], nz: d.out[1], back: 0.3, w: Math.max(1, d.halfW || 1) });
    const all = S.items.map((q) => ({ ...q, r: Math.min(q.r || 0.2, 0.6) })).concat(S.trees.map((t, i) => ({ id: 'tree:' + i, kind: 'tree', x: t[0], z: t[1], r: 0.25 })));
    for (const q of all) count[q.kind] = (count[q.kind] || 0) + 1;
    for (const d of D) for (const q of all) {
      const X = q.x - d.x, Z = q.z - d.z; if (Math.abs(X) > 5 || Math.abs(Z) > 5) continue;
      const o = X * d.nx + Z * d.nz, a = -X * d.nz + Z * d.nx; if (o > -d.back && o < 2 + q.r && Math.abs(a) < d.w + q.r) hits.push({ door: d.n, id: q.id, kind: q.kind, x: q.x, z: q.z, a: +a.toFixed(2), o: +o.toFixed(2), nx: d.nx, nz: d.nz });
    }
    return { doors: D.length, hits, count, moved: S.moved, brands: [...new Set(C.inside().doors().map((d) => d.brand))] };
  });
  const { typeOfBrand, T } = await import('../../src/systems/city/street/types.js'), plain = r.brands.filter((b) => typeOfBrand(b) === T.GENERIC);
  ok('לכל מותג של חנות יש חלון ראווה משלו, ולא החלון הכללי', r.brands.length > 20 && !plain.length, `${r.brands.length} מותגים${plain.length ? ', בלי סוג: ' + plain.join(' ') : ''}`);
  const by = {}; for (const h of r.hits) (by[h.kind] = by[h.kind] || []).push(`${h.door} (${h.a}, ${h.o})`);
  ok('פס פנוי מול כל דלת: ברוחב הדלת, 2 מ׳', !r.hits.length, `${r.doors} דלתות, ${r.hits.length} חפצים בדרך${r.hits.length ? ': ' + Object.entries(by).map(([k, v]) => `${k} ×${v.length}: ${v.slice(0, 4).join(' ')}`).join(' | ') : ''}`);
  console.log('  ברחוב: ' + Object.entries(r.count).map(([k, v]) => `${k} ${v}`).join(' · '));
  console.log('  פנסים ורמזורים שזזו: ' + r.moved.map((m) => `${m[0]} ${Math.hypot(m[3] - m[1], m[4] - m[2]).toFixed(1)} מ׳`).join(' · '));
  if (J) fs.writeFileSync(J, JSON.stringify(r, null, 1));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message.slice(0, 300)); } finally { await browser.close(); await server.close(); }
process.exit(bad ? 1 : 0);
