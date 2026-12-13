#!/usr/bin/env node
// צילומי בקרה של מערכת city: 8 נקודות הצילום (יום ולילה) ותקריבים — העיר העתיקה, מרכז העסקים, הגשר התלוי ועוד.
// צריך dist בנוי. הצילומים — מחוץ למאגר: TC3D_SHOTS (ברירת מחדל: <tmp>/tc3d_shots/city).
// שימוש: node tests/city/shots.mjs [--only id,id] [--day|--night] [--w 1600 --h 900] [--fixed] [--close]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'city'));
if (OUT.startsWith(ROOT + path.sep)) throw new Error('הצילומים חייבים להיות מחוץ למאגר');
fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const only = (arg('--only', '') || '').split(',').filter(Boolean);
const times = process.argv.includes('--day') ? ['day'] : process.argv.includes('--night') ? ['night'] : ['day', 'night'];
const W = Number(arg('--w', 1280)), H = Number(arg('--h', 720));
const fixed = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'shots', 'shots.json'), 'utf-8')).shots;
// תקריבים של city (יחסית ל-POI)
const close = [
  { id: 'c1_oldtown_street', name: 'רחוב בעיר העתיקה', road: true, from: { poi: 'old_town_market', dx: -60, dy: 1.7, dz: 60 }, to: { poi: 'old_town_market', dx: 10, dy: 6, dz: -10 }, fov: 62, day: 10.5, night: 21.5 },
  { id: 'c2_oldtown_roofs', name: 'גגות העיר העתיקה', from: { poi: 'old_town_market', dx: 80, dy: 45, dz: 90 }, to: { poi: 'old_town_market', dx: -40, dy: 0, dz: -30 }, fov: 55, day: 17.4, night: 22 },
  { id: 'c3_downtown_street', name: 'רחוב במרכז העסקים', road: true, from: { poi: 'city_square', dx: 90, dy: 1.7, dz: -90 }, to: { poi: 'city_square', dx: 140, dy: 30, dz: -260 }, fov: 65, day: 12, night: 22 },
  { id: 'c4_downtown_air', name: 'מרכז העסקים מלמעלה', from: { poi: 'city_square', dx: -260, dy: 140, dz: 260 }, to: { poi: 'city_square', dx: 80, dy: 20, dz: -120 }, fov: 50, day: 17.6, night: 22 },
  { id: 'c5_suspension', name: 'הגשר התלוי', from: { poi: 'river_bridge_suspension', dx: 110, dy: 18, dz: -50 }, to: { poi: 'river_bridge_suspension', dx: 0, dy: 16, dz: 0 }, fov: 55, day: 17.8, night: 21.5 },
  { id: 'c6_suspension_deck', name: 'על הגשר התלוי', from: { poi: 'river_bridge_suspension', dx: 0, dy: 1.6, dz: -75 }, to: { poi: 'river_bridge_suspension', dx: 4, dy: 8, dz: 40 }, fov: 62, day: 17.8, night: 21.5 },
  { id: 'c7_junction', name: 'צומת עם רמזורים מלמעלה', junction: true, fov: 55, day: 13, night: 22 },
  { id: 'c8_stadium', name: 'היכל התערוכות', from: { poi: 'stadium', dx: 160, dy: 70, dz: 170 }, to: { poi: 'stadium', dx: -200, dy: 0, dz: 0 }, fov: 50, day: 16.5, night: 22 },
  { id: 'c9_garage', name: 'המוסך של טורבו', facing: { poi: 'garage_turbo', back: 26, side: 8, dy: 3.5, look: 12, ly: 5 }, fov: 60, day: 15, night: 21 },
  { id: 'c10_marina', name: 'המרינה והטיילת', from: { poi: 'marina', dx: 60, dy: 20, dz: 140 }, to: { poi: 'marina', dx: -40, dy: 0, dz: -40 }, fov: 55, day: 17.8, night: 21.5 },
  { id: 'c11_suburbs', name: 'הפרברים', from: { poi: 'gas_station_2', dx: -60, dy: 30, dz: 80 }, to: { poi: 'gas_station_2', dx: 60, dy: 0, dz: -60 }, fov: 55, day: 16, night: 22 },
  { id: 'c12_terminal', name: 'הטרמינל ומגדל הפיקוח', facing: { poi: 'airport_terminal', back: 120, side: 60, dy: 22, look: 30, ly: 10 }, fov: 55, day: 14, night: 22 },
];
let list = process.argv.includes('--fixed') ? fixed : process.argv.includes('--close') ? close : [...fixed, ...close];
if (only.length) list = [...fixed, ...close].filter((s) => only.includes(s.id));

const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: (process.env.TC3D_GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']) });
let errors = 0;
for (const shot of list) {
  for (const when of times) {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`${server.url}?test&tod=${shot[when]}`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
    // המותגים נטענים ברקע
    await page.waitForTimeout(1500);
    const res = await page.evaluate((s) => {
      const T = window.__TC3D;
      const W = T.api('world');
      const P = (a) => {
        const p = W.poi(a.poi);
        return p ? { x: p.x + (a.dx || 0), y: (W.heightAt(p.x + (a.dx || 0), p.z + (a.dz || 0)) || 0) + (a.dy || 0), z: p.z + (a.dz || 0) } : null;
      };
      if (s.chase) {
        const p = W.poi(s.chase.poi);
        T.api('player').teleport(p.x, p.z, s.chase.heading || 0);
        T.input.hold('up'); T.step(s.chase.steps || 120); T.input.clear();
        return 'ok';
      }
      if (s.junction) {
        const sig = T.api('city').signals();
        const c = T.api('world').poi('city_square');
        let best = null;
        for (const n of sig) { const d = Math.hypot(n.x - c.x, n.z - c.z); if (!best || d < best.d) best = { d, n }; }
        const n = best.n;
        T.api('render').setCameraOverride({ x: n.x + 28, y: 26, z: n.z + 34, lx: n.x, ly: 0, lz: n.z, fov: s.fov });
        T.step(2);
        return 'ok';
      }
      if (s.facing) {
        // מול הכניסה של המקום: לפי הכיוון של ה-POI (אל הבניין)
        const p = W.poi(s.facing.poi);
        const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
        const x = p.x - fx * s.facing.back + fz * s.facing.side, z = p.z - fz * s.facing.back - fx * s.facing.side;
        T.api('render').setCameraOverride({ x, y: W.heightAt(x, z) + s.facing.dy, z, lx: p.x + fx * s.facing.look, ly: W.heightAt(p.x, p.z) + s.facing.ly, lz: p.z + fz * s.facing.look, fov: s.fov });
        T.step(2);
        return 'ok';
      }
      let a = P(s.from), b = P(s.to);
      if (!a || !b) return 'אין POI';
      if (s.road) {
        // הצמדה לכביש הקרוב, והמבט לאורכו (לכיוון היעד)
        const r = T.api('city').nearestRoad(a.x, a.z, 200);
        if (r) {
          const fx = Math.sin(r.heading), fz = -Math.cos(r.heading);
          const sg = (b.x - r.x) * fx + (b.z - r.z) * fz >= 0 ? 1 : -1;
          a = { x: r.x, y: W.heightAt(r.x, r.z) + (s.from.dy || 1.7), z: r.z };
          b = { x: r.x + fx * sg * 120, y: a.y + 14, z: r.z + fz * sg * 120 };
        }
      }
      T.api('render').setCameraOverride({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: s.fov });
      T.step(2);
      return 'ok';
    }, shot);
    // הקנבס עצמו (בלי ה-HUD): ציור וקריאה באותה משימה — מהיר יותר מצילום מסך ב-SwiftShader
    const url = await page.evaluate(() => { const T = window.__TC3D; T.render(); const c = T.api('render').canvas(); return c ? c.toDataURL('image/png') : null; });
    const file = path.join(OUT, `${shot.id}_${when}.png`);
    if (url) fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    else await page.screenshot({ path: file, timeout: 400000 });
    const st = await page.evaluate(() => ({ city: window.__TC3D.state().city, stats: window.__TC3D.api('render').stats() }));
    const bad = res !== 'ok' || errs.length;
    if (bad) errors++;
    console.log(`${bad ? '✗' : '✓'} ${shot.id} ${when} — ${shot.name} · קריאות ${st.stats.calls}, משולשים ${st.stats.triangles}${res !== 'ok' ? ' — ' + res : ''}${errs.length ? ' — ' + errs.slice(0, 2).join(' | ') : ''}`);
    await page.close();
  }
}
await browser.close();
await server.close();
console.log(`צילומים: ${OUT}`);
process.exit(errors ? 1 : 0);
