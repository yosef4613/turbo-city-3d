#!/usr/bin/env node
// צילומי אי הדקל והגשר האדום (r4-island): מהאוויר, מהטיילת, מהגבעות ומהכביש. צריך בנייה.
// node tests/city/island_shots.mjs <פלט> [--q low|high] [--tods 12,18.6,22] [--only air,prom] [--jpg]   · TC3D_DIST — תיקיית הבנייה
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { palmXZ, PALM_DISCS, PALM_RAMP } from '../../src/shared/palm.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.argv[2] || '/tmp/island_shots');
fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const Q = arg('--q', 'high'), JPG = process.argv.includes('--jpg');
const only = (arg('--only', '') || '').split(',').filter(Boolean);
const TODS = (arg('--tods', '12') || '12').split(',').map(Number);
const P = (s, l) => palmXZ(s, l), LT = PALM_DISCS[0];
// [x, y, z, lx, ly, lz] — y בעולם (מעל הים)
const at = (a, y, b, ly) => [a[0], y, a[1], b[0], ly, b[1]];
// הרחבה המערבית: u קדימה מתחילת הרמפה, l ימינה — [u, y, l, ...]
const WL = (u, l, y, u2, l2, y2) => { const f = [Math.sin(PALM_RAMP.heading), -Math.cos(PALM_RAMP.heading)], q = (a, b) => [PALM_RAMP.x + f[0] * a - f[1] * b, PALM_RAMP.z + f[1] * a + f[0] * b]; return at(q(u, l), y, q(u2, l2), y2); };
export const CAMS = {
  air: { cam: at(P(-560, 330), 260, P(-60, 0), 0), fov: 58 },
  top: { cam: at(P(-30, 10), 620, P(0, 0), 0), fov: 62 },
  prom: { cam: [902, 4.2, 1420, 470, 30, 850], fov: 60 },
  promfar: { cam: [905, 4.2, 1760, 470, 25, 950], fov: 58 },
  promzoom: { cam: [862, 3.4, 1330, 466, 34, 650], fov: 34 },
  hills: { cam: [3395, 186, 585, 420, 10, 800], fov: 26 },
  bridge: { cam: at(P(-880, 4), 6.5, P(-600, 0), 34), fov: 66 },
  deck: { cam: at(P(-640, 4.5), 25, P(-400, 0), 34), fov: 66 },
  under: { cam: [600, 5, 760, 440, 30, 700], fov: 62 },
  trunk: { cam: at(P(-262, 6), 5.5, P(-60, 0), 9), fov: 66 },
  frond: { cam: at(P(-139, 70), 5, P(-128, 170), 4), fov: 66 },
  villa: { cam: at(P(-150, 108), 9, P(-128, 128), 4), fov: 60 },
  villasea: { cam: at(P(-101, 164), 9, P(-112, 146), 4), fov: 58 },
  villaair: { cam: at(P(-190, 165), 30, P(-125, 130), 3), fov: 45 },
  villatip: { cam: at(P(130.4, -217.2), 7, P(102.2, -207.7), 3), fov: 60 },
  villadock: { cam: at(P(126.2, 172.1), 7, P(107.6, 165.3), 2), fov: 60 },
  villayacht: { cam: at(P(35.6, 166.5), 7, P(54.3, 173.2), 2), fov: 60 },
  beach: { cam: at(P(-172, 120), 4.5, P(-140, 60), 5), fov: 62 },
  marina: { cam: at(P(-200, 110), 13, P(-235, 10), 3), fov: 62 },
  light: { cam: at(P(LT.s + 60, LT.l + 45), 7, P(LT.s, LT.l), 17), fov: 62 },
  lightair: { cam: at(P(LT.s - 90, LT.l + 110), 48, P(LT.s, LT.l), 14), fov: 55 },
  lighttop: { cam: at(P(LT.s + 3.5, LT.l + 6), 33.4, [1500, 1400], 20), fov: 66 },
  lightdoor: { cam: at(P(LT.s + 11.5, LT.l + 14.5), 5, P(LT.s - 3, LT.l - 5), 9), fov: 62 },
  lightprom: { cam: [902, 4.2, 1420, 545, 26, 1067], fov: 40 },
  hotel: { cam: at(P(180, 60), 14, P(310, 0), 18), fov: 60 },
  hotelfront: { cam: at(P(286, 9), 5, P(327, -1), 17), fov: 72 },
  hoteldoor: { cam: at(P(314, 5.5), 4.6, P(329, -0.5), 6), fov: 66 },
  hotelpool: { cam: at(P(236, 52), 14, P(285, 24), 6), fov: 62 },
  hotelback: { cam: at(P(395, 60), 16, P(315, 0), 18), fov: 60 },
  gate: { cam: at(P(-296, 5), 5, P(-250, 0), 9), fov: 66 },
  kiosk: { cam: at(P(-240, 33), 6, P(-218, 20), 5), fov: 64 },
  docks: { cam: at(P(-215, 100), 6, P(-243, 50), 3), fov: 62 },
  ramp: { cam: at(P(-214, -160), 10, P(-245, -153), 3), fov: 58 },
  west: { cam: WL(2, 7, 26, 60, 0, 1), fov: 62 },
  westview: { cam: WL(62, 6, 6, 92, -6, 3), fov: 66 },
  tipair: { cam: at(P(95, -232), 34, P(108, -196), 2), fov: 50 },
  lotair: { cam: at(P(-172, 95), 26, P(-135, 105), 2), fov: 55 },
  hotelair: { cam: at(P(262, 0), 60, P(306, 0), 0), fov: 60 },
  ring: { cam: at(P(-30, 291), 5.2, P(-150, 252), 9), fov: 66 },
};
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' || /אי הדקל/.test(m.text())) errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${server.url}?test&tod=${TODS[0]}&rq=${Q}&q=${Q}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
  await page.addStyleTag({ content: '#app > *:not(#game) { visibility: hidden !important }' }).catch(() => {});
  for (const [id, c] of Object.entries(CAMS)) {
    if (only.length && !only.includes(id)) continue;
    const r = await page.evaluate(async (c) => {
      const T = window.__TC3D, [x, y, z, lx, ly, lz] = c.cam;
      T.api('player').teleport(930, 1640, 0);
      T.api('render').setCameraOverride({ x, y, z, lx, ly, lz, fov: c.fov });
      T.step(1);
      // הגרסה הקרובה נטענת בייבוא דינמי ונבנית בסוף צעד (במצב בדיקה — כל התור בבת אחת): מעט ציורים, הרבה המתנה
      for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 120)); T.step(16); const I = T.api('city').island(); if (i >= 1 && (!I || I.dist(x, z) > 900 || I.ready())) break; }
      T.step(1);
      const s = T.api('render').stats();
      return { near: (T.api('city').island() || { info: () => ({ near: null }) }).info().near, calls: s.calls, tris: s.triangles };
    }, c);
    for (const t of TODS) {
      await page.evaluate(async (t) => { const T = window.__TC3D; T.setTime(t); T.step(20); T.step(20); T.step(2); }, t);
      const f = path.join(OUT, `${id}_${Q}${TODS.length > 1 ? '_' + t : ''}.${JPG ? 'jpg' : 'png'}`);
      await page.screenshot({ path: f, ...(JPG ? { type: 'jpeg', quality: 80 } : {}) });
    }
    console.log(id, JSON.stringify(r));
  }
  if (errs.length) console.log('שגיאות:', [...new Set(errs)].slice(0, 8).join('\n'));
  await browser.close(); await server.close();
}
