#!/usr/bin/env node
// עליות בגבעות (r5-player-fix): הרכב הראשון של השחקן, הטנדר הישן, התדרדר אחורה בפנייה (3269,668) בדרך לתצפית (משימה 10).
// 1. זינוק מעמידה בעלייה, W בלבד והגה לפי הכביש, בכל קטע תלול (12% ומעלה) בכבישי הגבעות — ביבש ובגשם. מתקדם 10 מ' ב-7 שנ'.
// התחושה בכביש ישר נבדקת ב-handling.mjs (הטיפוס פועל רק מעל 12% ומתחת ל-9 מ"ש).
// צריך dist בנוי. שימוש: node tests/vehicles/climb.mjs [--no-build] [--dist <תיקייה>] [--car oldpickup]
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const CAR = arg('--car', 'oldpickup');
const DIST = path.resolve(arg('--dist', process.env.TC3D_DIST || path.join(ROOT, 'dist')));
if (!argv.includes('--no-build') && !arg('--dist')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
let bad = 0;
const ok = (n, c, info = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${info ? ' — ' + info : ''}`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 160, height: 100 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(`${server.url}?test&nosave&nomenu&seed=3&tod=12`);
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
  await page.evaluate((car) => {
    const T = window.__TC3D, A = (k) => T.api(k), V = A('vehicles'), P = A('player'), C = A('city'), W = A('world');
    const K = (window.__climb = {});
    A('traffic').setDensity(0);
    const I = T.input, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    K.cleared = 0;
    K.sit = (x, z, h) => {
      for (const v of V.list()) if (v.id !== K.id && Math.hypot(v.x - x, v.z - z) < 45) { V.despawn(v.id); K.cleared++; } // תנועה וחונים — לא חלק מהבדיקה
      P.teleport(x + 3, z, h);
      if (!K.id || !V.get(K.id)) K.id = V.spawn(car, { x, z, heading: h });
      V.teleport(K.id, { x, z, heading: h });
      for (let i = 0; i < 6 && V.get(K.id).driver !== 'player'; i++) { P.exit(true); T.step(20); P.teleport(x + 3, z, h); P.enter(K.id, true); T.step(20); }
      V.teleport(K.id, { x, z, heading: h });
    };
    // נהג: לאורך pts, עד מהירות max. מחזיר כמה מטרים התקדם לאורך הקו
    K.drive = (pts, max, sec, end) => {
      let i = 1, len = 0, low = 99;
      for (let k = 0; k < sec * 15; k++) {
        const v = V.get(K.id);
        while (i < pts.length - 1 && Math.hypot(pts[i][0] - v.x, pts[i][1] - v.z) < 7) i++;
        const e = wrap(Math.atan2(pts[i][0] - v.x, -(pts[i][1] - v.z)) - v.heading), m = Math.abs(e) > 0.5 ? Math.min(max, 5) : max;
        I[e < -0.05 ? 'hold' : 'release']('left'); I[e > 0.05 ? 'hold' : 'release']('right');
        I[v.speed < m ? 'hold' : 'release']('up'); I[v.speed > m + 1.5 ? 'hold' : 'release']('down');
        T.engine.loop.step(4, false);
        len += v.speed * 4 / 60; low = Math.min(low, v.speed);
        if (end && end(V.get(K.id))) { I.clear(); return { len, low, sec: k / 15, done: true }; }
      }
      I.clear(); return { len, low, done: false };
    };
    // כל הקטעים התלולים בכבישי הגבעות, בכיוון העלייה; דגימה כל ~40 מ'
    K.spots = [];
    for (const e of C.roadGraph().edges) {
      if (e.bridge || e.cls === 'dirt' || e.pts.length < 3) continue;
      for (const pts of [e.pts, e.pts.slice().reverse()]) {
        let acc = 40;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          acc += L;
          if (a[0] < 2900 || a[1] > 1250 || acc < 40 || L < 0.5) continue;
          const g = (W.heightAt(b[0], b[1]) - W.heightAt(a[0], a[1])) / L;
          let rest = 0; for (let j = i; j < pts.length - 1; j++) rest += Math.hypot(pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1]);
          if (g < 0.12 || rest < 22) continue;
          acc = 0; K.spots.push({ g, pts: pts.slice(i).map((p) => [p[0], p[1]]) });
        }
      }
    }
  }, CAR);
  // אחרי הטעינה הנהג נרשם ברכב רק כשמערכת הרכבים האמיתית עלתה: נסיעת חימום שלא נספרת
  await page.evaluate(async () => { const K = window.__climb, s = K.spots[0], [a, b] = s.pts; for (let k = 0; k < 3; k++) { K.sit(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1]))); K.drive(s.pts, 8, 3, null); await new Promise((q) => setTimeout(q, 500)); } });
  for (const wet of [false, true]) {
    const r = await page.evaluate(async (wet) => {
      const T = window.__TC3D, K = window.__climb;
      T.api('render').setWeather(wet ? 'storm' : 'clear', 0.1);
      const out = []; let steep = 0;
      for (const s of K.spots) {
        const [a, b] = s.pts;
        K.sit(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
        const d = K.drive(s.pts, 8, 7, null);
        steep = Math.max(steep, s.g);
        if (d.len < 10) out.push(`${a.map(Math.round)} ${Math.round(s.g * 100)}%: ${d.len.toFixed(1)} מ'`);
        await new Promise((q) => setTimeout(q));
      }
      return { n: K.spots.length, steep, out, wet: T.api('render').wetness() };
    }, wet);
    ok(`${CAR}: זינוק בעלייה ${wet ? 'בגשם' : 'ביבש'} ב-${r.n} מקומות (עד ${Math.round(r.steep * 100)}%)`, r.n > 20 && !r.out.length && (!wet || r.wet > 0.8), r.out.length ? `${r.out.length} נכשלו: ${r.out.slice(0, 8).join(' · ')}` : '');
  }
  for (const max of [5, 9]) {
    const r = await page.evaluate((max) => {
      const T = window.__TC3D, K = window.__climb;
      T.api('render').setWeather('clear', 0.1);
      const pts = T.api('city').route({ x: 3410, z: 760 }, { x: 3452, z: 552 }).map((p) => (Array.isArray(p) ? p : [p.x, p.z]));
      const i = pts.findIndex((p, k) => k > 30 && Math.abs(p[0] - 3343) < 8 && p[1] < 680 && p[1] > 660), q = pts.slice(i);
      K.sit(q[0][0], q[0][1], Math.atan2(q[1][0] - q[0][0], -(q[1][1] - q[0][1])));
      return K.drive(q, max, 45, (v) => v.z < 612 && v.y > 150);
    }, max);
    ok(`${CAR}: הפנייה (3269,668) אל התצפית ב-${Math.round(max * 3.6)} קמ"ש`, r.done, r.done ? `${r.sec.toFixed(0)} שנ'` : `נתקע, הגיע עד ${r.low.toFixed(1)} מ"ש`);
  }
  ok('0 שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
} finally { await browser.close(); server.close && server.close(); }
process.exit(bad ? 1 : 0);
