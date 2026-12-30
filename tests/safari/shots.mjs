#!/usr/bin/env node
// צילומי הספארי מנקודות קבועות (מסגרת מקומית: u מזרחה, v דרומה — src/shared/safari.js), ומדידת קריאות ציור עם הפארק ובלעדיו.
// node tests/safari/shots.mjs <פלט> --dist <בנייה> [--q low] [--tod 10,22] [--only gate,lions] [--h 720]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs'; import { safW } from '../../src/shared/safari.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = path.resolve(process.argv[2] || '/tmp/safari_shots'); fs.mkdirSync(OUT, { recursive: true });
const Q = arg('--q', 'low'), TODS = arg('--tod', '10').split(',').map(Number), only = arg('--only', '').split(',').filter(Boolean), W = Number(arg('--w', 1280)), H = Number(arg('--h', 720));
// cam: [u, גובה מעל הקרקע, v, אל u, גובה, אל v]; who: [u, v] — איפה השחקן עומד (ברירת מחדל: רחוק מאחורי המצלמה)
export const SHOTS = [
  { id: 'gate', cam: [-6, 2.2, -14, 0, 4.6, 16] }, { id: 'booth', cam: [-3.6, 1.9, 44, 0.4, 2, 62] }, { id: 'yard', cam: [12, 3, 70, 46, 1.6, 36] }, { id: 'kiosk', cam: [32, 1.8, 43, 29.5, 2, 32], fov: 60 }, { id: 'clinic', cam: [73, 2, 50, 76, 2.4, 36], fov: 62 }, { id: 'clinic_in', cam: [76, 1.9, 36.4, 73, 1.2, 30], fov: 76 }, { id: 'clinic_in2', cam: [70, 2, 36, 80, 1, 30], fov: 76 },
  { id: 'deck', cam: [84, 4.7, 92, 78, 3.6, 112], fov: 66 }, { id: 'tower', cam: [91, 9.0, 80, 40, 0, 190], fov: 66 }, { id: 'deck_out', cam: [62, 2.4, 104, 86, 4.6, 92], fov: 64 },
  { id: 'giraffe', cam: [52, 2, 118, 74, 3, 132], fov: 60 }, { id: 'zebra', cam: [54, 1.8, 176, 74, 1, 188], fov: 54 }, { id: 'ostrich', cam: [50, 1.8, 222, 72, 1.3, 232], fov: 54 }, { id: 'gazelle', cam: [30, 1.7, 132, 12, 0.8, 154], fov: 54 }, { id: 'elephant', cam: [32, 2, 256, 0, 1.6, 238], fov: 58 }, { id: 'hippo', cam: [32, 2, 280, 62, 0.4, 305], fov: 52 },
  { id: 'rhino', cam: [2, 2, 312, 20, 1, 342], fov: 54 }, { id: 'camel', cam: [-30, 2, 322, -34, 1.2, 350], fov: 58 }, { id: 'lion_gate', cam: [-66, 2.2, 321, -90, 2.4, 324], fov: 64 }, { id: 'lion', cam: [-134, 1.6, 326, -133, 0.8, 304], fov: 46 }, { id: 'monkey', cam: [-66, 1.9, 184, -42, 1.4, 184], fov: 50 }, { id: 'ibex', cam: [-92, 2.2, 172, -122, 3.6, 159], fov: 56 }, { id: 'drive', cam: [44, 2, 134, 52, 1.4, 172], fov: 68 },
  { id: 'rhino2', cam: [14, 1.8, 303, 6, 1, 314], fov: 60 }, { id: 'hippo2', cam: [40, 1.9, 312, 58, 0.3, 305], fov: 48 }, { id: 'elephant2', cam: [33, 1.8, 250, 26, 1.6, 238], fov: 58 }, { id: 'lions2', cam: [-140, 1.6, 331, -142, 0.9, 319], fov: 52 }, { id: 'ibex2', cam: [-98, 2.2, 160, -116, 3, 159], fov: 50 }, { id: 'camel2', cam: [-32, 1.8, 316, -30, 1.3, 330], fov: 56 }, { id: 'monkey2', cam: [-62, 1.4, 190, -53, 0.5, 186], fov: 46 }, { id: 'pavo', cam: [34, 1.4, 42, 42, 0.5, 48], fov: 50 },
  { id: 'gate_far', cam: [-4, 1.7, -62, 0, 6, 14], fov: 60 }, { id: 'gate2', cam: [-5, 1.7, -16, 2, 5.5, 14], fov: 80 }, { id: 'road_a', cam: [8, 1.7, 100, 40, 1.4, 130], fov: 70 }, { id: 'road_b', cam: [51, 1.7, 160, 48, 1.4, 215], fov: 70 }, { id: 'road_c', cam: [36, 1.7, 256, 6, 1.4, 296], fov: 70 }, { id: 'road_d', cam: [-24, 1.7, 311, -84, 1.4, 322], fov: 70 }, { id: 'road_e', cam: [-116, 1.7, 329, -165, 1.4, 330], fov: 70 }, { id: 'road_f', cam: [-172, 1.7, 284, -128, 1.4, 260], fov: 70 }, { id: 'road_g', cam: [-76, 1.7, 236, -72, 1.4, 190], fov: 70 }, { id: 'road_h', cam: [-80, 1.7, 146, -40, 1.4, 108], fov: 70 },
  { id: 'hippo3', cam: [36, 1.7, 294, 60, 0.6, 300], fov: 44 }, { id: 'lions3', cam: [-168, 1.8, 292, -150, 0.8, 278], fov: 60 }, { id: 'elephants3', cam: [38, 1.9, 246, 18, 1.4, 236], fov: 62 }, { id: 'monkeys3', cam: [-66, 1.6, 196, -52, 0.8, 190], fov: 56 }, { id: 'pond', cam: [-60, 2, 124, -42, 0.3, 138], fov: 62 }, { id: 'mound', cam: [26, 2, 202, 8, 1, 214], fov: 60 }, { id: 'statue', cam: [-9, 2, 0, -16, 3, 11], fov: 60 },
  { id: 'ground_a', cam: [30, 9, 150, 10, 0, 185], fov: 62 }, { id: 'ground_b', cam: [-130, 14, 210, -100, 0, 180], fov: 66 },
  { id: 'air', cam: [70, 70, 20, -40, 0, 190], fov: 64 }, { id: 'air2', cam: [-190, 60, 400, -40, 0, 230], fov: 62 }, { id: 'far', cam: [10, 14, -160, 0, 4, 40], fov: 50 },
];
const server = await serve(path.resolve(arg('--dist', path.join(ROOT, 'dist'))), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } }), errs = []; page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', (e) => errs.push(e.stack || e.message));
await page.goto(`${server.url}?test&nosave&nomenu&tod=${TODS[0]}&q=${Q}&rq=${Q}${arg('--qs', '')}`); await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
await page.addStyleTag({ content: '#app > *:not(#game) { visibility: hidden !important }' }).catch(() => {});
{ const [x, z] = safW(-3, 30); await page.evaluate(({ x, z }) => { const T = window.__TC3D; T.api('traffic').setDensity(0); T.api('player').teleport(x, z, Math.PI); T.step(60); }, { x, z }); console.log(JSON.stringify(await page.evaluate(() => window.__TC3D.api('safari').info()))); }
for (const s of SHOTS.filter((x) => !only.length || only.includes(x.id))) for (const tod of TODS) {
  const [u, y, v, lu, ly, lv] = s.cam, [x, z] = safW(u, v), [lx, lz] = safW(lu, lv);
  const r = await page.evaluate(({ x, y, z, lx, ly, lz, tod, fov, steps }) => {
    const T = window.__TC3D, Wd = T.api('world'), R = T.api('render'), d = Math.hypot(lx - x, lz - z) || 1; T.setTime(tod); T.api('player').teleport(x - ((lx - x) / d) * 9, z - ((lz - z) / d) * 9, Math.atan2(lx - x, -(lz - z)));
    R.setCameraOverride({ x, y: Wd.heightAt(x, z) + y, z, lx, ly: Wd.heightAt(lx, lz) + ly, lz, fov }); T.step(steps); T.step(1); T.step(1); const S = T.api('safari'), s = S.site(), h = S.herds(), one = () => { T.step(1); const q = R.stats(); return [q.calls, Math.round(q.triangles / 100) / 10]; };
    const on = one(), pr = R.renderer().info.programs.length, inf = S.info().herds; let off = null; if (s && s.group && s.group.parent) { const v = s.group.parent; v.remove(s.group); v.remove(h.group); off = one(); v.add(s.group); v.add(h.group); T.step(1); }
    return { on, add: off && [on[0] - off[0], Math.round((on[1] - off[1]) * 10) / 10], pr, near: inf && inf.near };
  }, { x, y, z, lx, ly, lz, tod, fov: s.fov || 68, steps: Number(arg('--steps', 90)) });
  await page.screenshot({ path: path.join(OUT, `${s.id}_${Q}_${tod}.jpg`), type: 'jpeg', quality: 84, timeout: 120000 }); console.log(s.id, Q, tod, JSON.stringify(r));
}
console.log(JSON.stringify(await page.evaluate(() => { const T = window.__TC3D; return { st: T.statuses().safari, info: T.api('safari').info().site, meshes: T.api('safari').site()?.group?.children.map((m) => [m.name, m.visible, Math.round((m.geometry.attributes.position.count) / 3)]), err: JSON.stringify(T.errors()).slice(0, 1200) }; })));
for (const e of [...new Set(errs)].slice(0, 12)) console.log('שגיאה:', e.slice(0, 700)); await browser.close(); server.close && server.close();
