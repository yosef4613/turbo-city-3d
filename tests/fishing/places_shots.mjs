#!/usr/bin/env node
// צילומי מקומות הדיג בתוך המשחק. node tests/fishing/places_shots.mjs <פלט> [--q low|high] [--tods 12,22] [--only a,b] · TC3D_DIST — תיקיית הבנייה
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.resolve(process.argv[2]); fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, Q = arg('--q', 'low'), only = arg('--only', '').split(',').filter(Boolean), TODS = arg('--tods', '12').split(',').map(Number);
// [x, y, z, lx, ly, lz, fov] — y מעל הקרקע/המים בנקודה (rel) או בעולם
export const CAMS = {
  pond: [1262, 7, 1046, 1236, 0, 1015, 60, 1], pondair: [1236, 46, 1062, 1236, 0, 1016, 55, 1], pondpath: [1212, 1.9, 1034, 1240, 1, 1012, 64, 1],
  marina: [925, 9, 1072, 860, 1, 1110, 62], marinaair: [900, 110, 1230, 865, 0, 1120, 55], breakw: [806, 5, 1100, 797, 1, 1190, 64], pierroot: [948, 5, 1056, 905, 1.6, 1050, 62],
  prom: [935, 6, 1640, 880, 1, 1690, 64], ferry: [915, 7, 1250, 880, 1, 1228, 62], island: [585, 16, 1880, 520, 2, 1830, 60], islandair: [590, 70, 1930, 520, 0, 1840, 58],
  ...(JSON.parse(arg('--cams', '{}'))),
};
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } }), errs = []; page.on('console', (m) => { if (m.type() === 'error' || /דיג|הפארקים/.test(m.text())) errs.push(m.text().slice(0, 400)); }); page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${server.url}?test&tod=${TODS[0]}&rq=${Q}&q=${Q}`); await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
  await page.addStyleTag({ content: '#app > *:not(#game) { visibility: hidden !important }' });
  if (arg('--eval', '')) console.log(JSON.stringify(await page.evaluate(fs.readFileSync(arg('--eval'), 'utf8'))));
  for (const [id, c] of Object.entries(CAMS)) {
    if (only.length && !only.includes(id)) continue;
    const r = await page.evaluate(async (c) => { const T = window.__TC3D, W = T.api('world'); let [x, y, z, lx, ly, lz, fov, rel] = c; if (rel) { y += W.heightAt(x, z); ly += W.heightAt(lx, lz); }
      { const d = Math.hypot(lx - x, lz - z) || 1; T.api('player').teleport(x - ((lx - x) / d) * 14, z - ((lz - z) / d) * 14, 0); } T.api('render').setCameraOverride({ x, y, z, lx, ly, lz, fov }); T.step(1); for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 80)); T.step(8); } const s = T.api('render').stats(); return [s.calls, s.triangles]; }, c);
    for (const t of TODS) { if (TODS.length > 1) await page.evaluate((t) => { const T = window.__TC3D; T.setTime(t); T.step(20); T.step(20); T.step(2); }, t); await page.screenshot({ path: path.join(OUT, `${id}_${Q}${TODS.length > 1 ? '_' + t : ''}.jpg`), type: 'jpeg', quality: 82 }); }
    console.log(id, r.join(' / '));
  }
  if (errs.length) console.log('שגיאות:', [...new Set(errs)].slice(0, 8).join('\n')); await b.close(); await server.close();
}
