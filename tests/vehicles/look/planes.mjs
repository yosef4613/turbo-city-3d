#!/usr/bin/env node
// מראה המטוסים (סבב 4) — מצלמות קבועות בשדה התעופה, ב-low וב-high, ביום ובלילה; מאותן נקודות לפני ואחרי.
// node tests/vehicles/look/planes.mjs [--out <dir>] [--only id,id] [--q low,high] [--day|--night] [--tod 12]
// TC3D_DIST — תיקיית הבנייה (ברירת מחדל dist). לכל צילום נרשמים גם קריאות הציור והמשולשים (של כל הסצנה ושל הצי).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const OUT = path.resolve(arg('--out', '/tmp/tc3d-look/planes'));
fs.mkdirSync(OUT, { recursive: true });
const only = arg('--only', '').split(',').filter(Boolean);
const quals = arg('--q', 'low,high').split(',');
const times = argv.includes('--day') ? ['day'] : argv.includes('--night') ? ['night'] : ['day', 'night'];
const TOD = { day: Number(arg('--tod', 14)), night: 21.5 };   // --tod 12 — בדיקה קצרה בזמן העבודה (1–2 מצלמות)

// cam(L, put) → {x,y,z,lx,ly,lz,fov}; ‏put(type, livery, x, z, heading, extra) מציב מטוס נוסף (מרכז הגלגלים הראשיים); הכול יחסית לפריסת השדה
const ON = '{ nav: 1, beacon: 1, taxi: 1 }';
const SHOTS = [
  { id: 'gate', name: 'מטוס בשער מקרוב', cam: `const s = L.stands[2]; return { x: s.x + 27, y: L.ground + 5, z: s.zNose + 14, lx: s.x - 1, ly: L.ground + 5, lz: s.zNose + 14 - 6, fov: 55 };` },
  { id: 'front34', name: '¾ קדמי', cam: `const x = 1850, z = L.taxi.z + 6; put('AC-NB-01', 'aurelia:0', x, z, Math.PI / 2, ${ON}); return { x: x + 33, y: L.ground + 5, z: z + 21, lx: x + 7, ly: L.ground + 4, lz: z, fov: 45 };` },
  { id: 'cockpit', name: 'חרטום ותא טייס', cam: `const x = 1850, z = L.taxi.z + 6; put('AC-MW-01', 'tidewind:1', x, z, Math.PI / 2, ${ON}); return { x: x + 43, y: L.ground + 5.5, z: z + 13, lx: x + 26, ly: L.ground + 5, lz: z, fov: 42 };` },
  { id: 'tail', name: 'זנב', cam: `const x = 1850, z = L.taxi.z + 6; put('AC-NB-01', 'coral:0', x, z, Math.PI / 2, ${ON}); return { x: x - 33, y: L.ground + 6, z: z + 17, lx: x - 9, ly: L.ground + 5.4, lz: z, fov: 45 };` },
  { id: 'marks', name: 'סמלים על מטוסים צבעוניים (גב, מנוע, צד)', cam: `const x = 1850, z = L.taxi.z + 6, V = window.__MARKS || ['sunbeak:1', 'coral:1']; put('AC-NB-01', V[0], x, z, Math.PI / 2, ${ON}); put('AC-NB-01', V[1], x - 8, z - 44, Math.PI / 2, ${ON}); return { x: x + 2, y: L.ground + 6, z: z + 34, lx: x - 3, ly: L.ground + 5, lz: z, fov: 62 };` },
  { id: 'engine', name: 'מנוע מקרוב', cam: `const x = 1850, z = L.taxi.z + 6; put('AC-NB-01', 'skyline:0', x, z, Math.PI / 2, ${ON}); return { x: x + 14, y: L.ground + 2.2, z: z + 11, lx: x + 5, ly: L.ground + 2.2, lz: z + 4.6, fov: 45 };` },
  { id: 'wing', name: 'מתחת לכנף: כני נסע ובטן', cam: `const x = 1850, z = L.taxi.z + 6; put('AC-MW-01', 'sunbeak:0', x, z, Math.PI / 2, ${ON}); return { x: x + 17, y: L.ground + 1.8, z: z + 17, lx: x - 2, ly: L.ground + 2.8, lz: z + 2, fov: 55 };` },
  { id: 'top', name: 'מלמעלה: כנפיים', cam: `const x = 1850, z = L.taxi.z + 6; put('AC-NB-01', 'aurelia:0', x, z, Math.PI / 2, ${ON}); return { x: x - 16, y: L.ground + 17, z: z + 26, lx: x + 1, ly: L.ground + 3, lz: z + 2, fov: 48 };` },
  { id: 'tpcargo', name: 'טורבו־פרופ, סילון אזורי ומטען', cam: `const x = 1850, z = L.taxi.z + 6; put('AC-TP-01', 'skyline:0', x + 16, z + 6, 2.1, ${ON}); put('AC-CG-01', 'crateway:0', x - 30, z - 6, 2.0, ${ON}); return { x: x + 40, y: L.ground + 6, z: z + 26, lx: x + 5, ly: L.ground + 4, lz: z, fov: 50 };` },
  { id: 'apron', name: 'מרחוק על הרחבה', cam: `const s = L.stands[4]; return { x: s.x + 60, y: L.ground + 9, z: s.zNose + 215, lx: s.x - 20, ly: L.ground + 6, lz: s.zNose + 20, fov: 34 };` },
  { id: 'lod', name: 'הרמה הרחוקה (330 מ׳, זום)', cam: `const s = L.stands[2]; return { x: s.x + 90, y: L.ground + 14, z: s.zNose + 345, lx: s.x - 5, ly: L.ground + 6, lz: s.zNose + 25, fov: 16 };` },
  { id: 'air', name: 'באוויר', cam: `const r = L.runway, x = r.x0 + 500, y = L.ground + 60, z = r.z;
      put('AC-NB-01', 'sunbeak:0', x, z, Math.PI / 2, { nav: 1, beacon: 1, strobe: 1, landing: 1 }, { y, pitch: 0.12, roll: -0.2, gear: 0 });
      put('AC-MW-01', 'zebrano:0', x - 70, z - 40, Math.PI / 2, { nav: 1, beacon: 1, landing: 1 }, { y: y + 6, pitch: 0.05, gear: 1 });
      return { x: x + 34, y: y - 9, z: z + 34, lx: x - 10, ly: y + 5, lz: z - 6, fov: 55 };` },
  { id: 'city', name: 'המטוס שמעל העיר (transit.js)', cam: `const g = window.__TC3D.api('render').scene().getObjectByName('transit'), o = g.children.find((c) => c.userData.strobe && c.userData.info.id === 'AC-TP-01'), p = o.position, h = -o.rotation.y, f = [Math.sin(h), -Math.cos(h)];
      return { x: p.x + f[0] * 24 - f[1] * 20, y: p.y - 3, z: p.z + f[1] * 24 + f[0] * 20, lx: p.x + f[0] * -7, ly: p.y + 3, lz: p.z - f[1] * 7, fov: 50 };` },
];
const list = only.length ? SHOTS.filter((s) => only.includes(s.id)) : SHOTS;

const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const SF = path.join(OUT, 'stats.json'), stats = fs.existsSync(SF) ? JSON.parse(fs.readFileSync(SF, 'utf8')) : {};   // מצטבר — אפשר לפצל להרצות קצרות
try {
  for (const q of quals) for (const when of times) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error' || /הצי|fleet/.test(m.text())) errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`${server.url}/?test&seed=7&rq=${q}&tod=${TOD[when]}`);
    await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 400000 });
    await page.evaluate(() => {
      const L = globalThis.__airportLayout, F = globalThis.__airportFleet;
      const s = L.stands[3];
      window.__TC3D.api('render').setCameraOverride({ x: s.x, y: L.ground + 20, z: s.zNose + 120, lx: s.x, ly: L.ground, lz: s.zNose, fov: 45 });
      window.__extra = [];
      window.__put = (type, liv, x, z, heading, lights, o = {}) => { const h = F.add(type, liv); F.set(h, { x, y: L.ground + 0.07, z, heading, pitch: 0, roll: 0, gear: 1, lights, visible: true, ...o }); window.__extra.push(h); return h; };
    });
    await page.waitForFunction(() => { window.__TC3D.step(1); return globalThis.__airportFleet.debug().rows.every((r) => r.painted && r.logos); }, null, { timeout: 180000, polling: 400 }).catch(() => errs.push('הלוגואים לא נטענו'));
    for (const shot of list) {
      const url = await page.evaluate((src) => {
        const T = window.__TC3D, F = globalThis.__airportFleet, L = globalThis.__airportLayout;
        const C = new Function('L', 'put', src)(L, window.__put);
        T.api('render').setCameraOverride(C);
        T.step(2); T.render();
        const c = T.api('render').canvas(), u = c.toDataURL('image/png');
        const r = T.api('render').stats(), f = F.stats();
        while (window.__extra.length) F.remove(window.__extra.pop());
        return { u, calls: r.calls, tris: r.triangles, fleet: f };
      }, shot.cam);
      const name = `${shot.id}_${q}_${when}`;
      fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(url.u.split(',')[1], 'base64'));
      stats[name] = { calls: url.calls, tris: url.tris, fleet: url.fleet };
      console.log(`✓ ${name} — ${shot.name} · קריאות ${url.calls}, משולשים ${url.tris} · הצי ${url.fleet.calls}/${url.fleet.tris}`);
    }
    if (errs.length) { bad++; console.log('✗ ' + errs.slice(0, 4).join(' | ')); }
    await page.close();
  }
  fs.writeFileSync(SF, JSON.stringify(stats, null, 1));
} finally { await browser.close(); server.close(); }
console.log('צילומים: ' + OUT);
process.exit(bad ? 1 : 0);
