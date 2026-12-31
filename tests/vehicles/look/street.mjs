#!/usr/bin/env node
// r3-car-types — צילומים לדוח: (1) אולם התצוגה עם 12 דגמים יחד (__showroom.grid), (2) רחוב בעיר עם תנועה מגוונת —
// המצלמה מעל המקום שבו יש הכי הרבה רכבים בטווח 45 מ', וספירת הסוגים שבתמונה.
// node tests/vehicles/look/street.mjs [--out <dir>] · TC3D_DIST — תיקיית הבנייה (ברירת מחדל dist)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const OUT = path.resolve(argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : '/tmp/tc3d-look');
fs.mkdirSync(OUT, { recursive: true });
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const W = 1280, H = 720;
try {
  // ---- 1) אולם התצוגה: 12 דגמים ---- (NO_SR=1 — רק הרחוב)
  if (!process.env.NO_SR) {
  const sr = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await sr.goto(server.url + '/showroom.html?ui=0&t=11&still=1');
  await sr.waitForFunction(() => window.__showroomReady, null, { timeout: 90000 });
  // השורה הראשונה (הקרובה למצלמה) — הקטנים
  const twelve = ['motorbike', 'courier', 'atv', 'policebike', 'polo', 'taxi', 'jeepopen', 'midengine', 'offpickup', 'delivan', 'limo', 'lighttruck'];
  const n12 = await sr.evaluate(async (l) => window.__showroom.grid(l, { cols: 4, dx: 7.5, dz: 8, yaw: -0.75, frames: 6 }), twelve);
  await sr.screenshot({ path: path.join(OUT, 'showroom_12.png') });
  await sr.evaluate(async (l) => window.__showroom.set({ t: 21.5 }) && window.__showroom.grid(l, { cols: 4, dx: 7.5, dz: 8, yaw: -0.75, frames: 6 }), twelve);
  await sr.screenshot({ path: path.join(OUT, 'showroom_12_night.png') });
  console.log(`אולם התצוגה: ${n12} דגמים → showroom_12.png, showroom_12_night.png`);
  await sr.close();
  }

  // ---- 2) רחוב עם תנועה ----
  const pg = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await pg.goto(server.url + '/?test&seed=7&tod=' + (process.env.TOD || 10.5) + (process.env.Q ? '&q=' + process.env.Q : ''));
  await pg.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });
  await pg.waitForTimeout(12000);
  if (process.env.MIX) await pg.evaluate((m) => { window.__mix = m.split(','); }, process.env.MIX); // MIX=a,b,c · TOD=22 · Q=low
  const info = await pg.evaluate(async () => {
    const T = window.__TC3D, V = T.api('vehicles'), R = T.api('render');
    // מרכז העסקים (כמו שער הביצועים): יוסף ליד הכביש, והתנועה מתמלאת סביבו
    const Wd = T.api('world'), C = T.api('city'), poi = Wd.poi(window.__stop || 'city_square');
    const n = poi ? C.nearestRoad(poi.x, poi.z, 400) || poi : { x: 0, z: 0 };
    if (poi) T.api('player').teleport(n.x, n.z, n.heading || 0);
    for (let k = 0; k < 30; k++) { T.step(30); await new Promise((r) => requestAnimationFrame(r)); }
    // מצלמת המעקב של יוסף (בעיר היא גוברת על setCameraOverride): כמה רכבים מתמהיל מרכז העסקים נוסעים לפניו בכביש,
    // ויוסף נוסע אחריהם — כך רואים בתמונה את הדגמים האמיתיים (לא "רכבים רחוקים")
    const me = V.list().find((v) => v.driver === 'player');
    const near = [];
    if (me) {
      const o = V.object3d(me.id); o.updateMatrixWorld();
      const e = o.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, f = [-e[8] / l, -e[10] / l], rt = [-f[1], f[0]];
      const mix = window.__mix || ['taxi', 'motorbike', 'delivan', 'polo', 'courier', 'exec', 'crossover', 'scooter', 'citivan', 'evhatch'];
      mix.forEach((t, i) => {
        const d = 14 + i * 7.5, side = i % 2 ? 1.7 : -1.7;
        const id = V.spawn(t, { x: me.x + f[0] * d + rt[0] * side, z: me.z + f[1] * d + rt[1] * side, heading: me.heading }, { driver: 'ai' });
        V.setControls(id, { throttle: 0.25, steer: 0 });
        near.push({ type: t, id });
      });
      T.input.hold('up');
      for (let k = 0; k < 8; k++) { T.step(10); await new Promise((r) => requestAnimationFrame(r)); }
      T.input.clear();
      for (let k = 0; k < 4; k++) { T.step(5); await new Promise((r) => requestAnimationFrame(r)); }
    }
    const types = {};
    for (const b of near) types[b.type] = (types[b.type] || 0) + 1;
    const A = V.list(); return { n: near.length, types, all: A.length, allTypes: [...new Set(A.map((v) => v.type))].length };
  });
  await pg.screenshot({ path: path.join(OUT, 'street_traffic.png') });
  console.log(`רחוב: ${info.n} רכבים בתמונה, ${Object.keys(info.types || {}).length} סוגים — ${JSON.stringify(info.types)}; בכל העיר הטעונה: ${info.all} רכבים, ${info.allTypes} סוגים`);
  await pg.close();
} finally {
  await browser.close();
  server.close();
}
