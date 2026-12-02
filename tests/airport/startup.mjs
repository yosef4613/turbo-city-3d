#!/usr/bin/env node
// שדה התעופה — הדקה הראשונה של המשחק הרגיל (בלי ?test): כמה פריימים ארוכים, וכמה מגה־בייט עולים לכרטיס בהעלאות טקסטורה.
// מודד ב-requestAnimationFrame מרגע ש-body.dataset.state === 'ready', וסופר קריאות texImage2D / texSubImage2D / generateMipmap.
// שימוש: node tests/airport/startup.mjs [--dist dist] [--sec 45] [--query '?nosave&nomenu'] [--near] [--w 960 --h 540]
//   ב-swiftshader הציור עצמו איטי (~2 fps ב-960×540) — ‎--w 320 --h 180 כדי שהפריימים הארוכים של ההעלאות יבלטו
//   --near — קודם שומר משחק ליד הרחבה (‎?test), ואז עולה ממנו (בלי nosave) — כדי לבדוק את ההכנה בזמן מסך הטעינה.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const DIST = path.resolve(ROOT, arg('--dist', 'dist'));
const SEC = Number(arg('--sec', 45));
const NEAR = argv.includes('--near');
const QUERY = arg('--query', NEAR ? '?nomenu' : '?nosave&nomenu');

const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: Number(arg('--w', 960)), height: Number(arg('--h', 540)) }, deviceScaleFactor: 1 });
// ‎--sync: אחרי כל העלאה — gl.finish(), כדי למדוד כמה זמן היא באמת לוקחת בכרטיס (ב-swiftshader — במעבד)
await context.addInitScript((SYNC) => {
  const U = (window.__up = { t0: 0, log: [] });
  const P = WebGL2RenderingContext.prototype;
  const dims = (s) => (s && s.width ? [s.width, s.height] : null);
  const ti = P.texImage2D, ts = P.texSubImage2D, gm = P.generateMipmap;
  const run = (gl, f, a, kind, w, h) => {
    const t = performance.now();
    if (SYNC) gl.finish();
    const t1 = performance.now();
    const r = f.apply(gl, a);
    if (SYNC) gl.finish();
    if (kind) U.log.push([t, kind, w * h * 4, performance.now() - t1]);
    return r;
  };
  P.texImage2D = function (...a) {
    if (a.length === 6) { const d = dims(a[5]); return d ? run(this, ti, a, 'full', d[0], d[1]) : ti.apply(this, a); }
    return a[8] ? run(this, ti, a, 'full', a[3], a[4]) : ti.apply(this, a);
  };
  P.texSubImage2D = function (...a) {
    if (a.length === 7) { const d = dims(a[6]); return d ? run(this, ts, a, a[1] === 0 && a[2] === 0 && a[3] === 0 ? 'full' : 'sub', d[0], d[1]) : ts.apply(this, a); }
    return run(this, ts, a, 'sub', a[4], a[5]);
  };
  P.generateMipmap = function (...a) { return run(this, gm, a, 'mip', 0, 0); };
}, argv.includes('--sync'));

async function openGame(query) {
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const t0 = Date.now();
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 400000, polling: 50 });
  return { page, errors, loadSec: (Date.now() - t0) / 1000 };
}

try {
  if (NEAR) {
    // שמירה ליד הרחבה: הפריסה מ-?test, ואז שמירה מינימלית ('auto': השחקן ברגל מול הטרמינל) ב-localStorage — והמשחק עולה ממנה
    const { page } = await openGame('?test&seed=1');
    const at = await page.evaluate(() => {
      const g = window.__TC3D.api('render').scene().getObjectByName('airport-city');
      const L = g && g.userData.airport && g.userData.airport.layout;
      return L ? { x: (L.terminal.x0 + L.terminal.x1) / 2 + 40, z: L.terminal.zFace + 40 } : null;
    });
    if (!at) throw new Error('אין פריסה של שדה התעופה');
    await page.goto(server.url + '/__none__');
    await page.evaluate((at) => localStorage.setItem('tc3d.save.auto', JSON.stringify({ v: 1, at: Date.now(), clock: { tod: 12 }, systems: { player: { mode: 'foot', x: at.x, z: at.z, heading: Math.PI, cam: 0 } } })), at);
    await page.close();
    console.log('מתחילים ליד הרחבה:', JSON.stringify(at));
  }
  const { page, errors, loadSec } = await openGame(QUERY);
  console.log(`עלה אחרי ${loadSec.toFixed(1)} שנ׳ — מודדים ${SEC} שנ׳…`);
  const res = await page.evaluate((SEC) => new Promise((resolve) => {
    const U = window.__up, t0 = performance.now();
    const sec = Array.from({ length: SEC }, () => ({ n: 0, max: 0, long: 0 }));
    let last = t0, done = false;
    // גם אם הפריים האחרון ארוך מאוד — מסיימים לפי השעון
    setTimeout(() => tick(performance.now(), true), SEC * 1000 + 15000);
    function tick(now, force) {
      if (done) return;
      const dt = now - last; last = now;
      const i = Math.max(0, Math.floor((now - t0) / 1000));
      if (i >= SEC || force) {
        done = true;
        const ups = U.log.filter((e) => e[0] >= t0);
        const pre = U.log.filter((e) => e[0] < t0);
        const mb = (a, k) => Math.round(a.filter((e) => e[1] === k).reduce((s, e) => s + e[2], 0) / 1e5) / 10;
        const subs = {}; for (const e of ups) if (e[1] === 'sub') subs[e[2]] = (subs[e[2]] || 0) + 1;
        const ms = (a) => Math.round(a.reduce((s, e) => s + e[3], 0)), maxMs = Math.round(ups.reduce((m, e) => Math.max(m, e[3]), 0));
        const big = ups.filter((e) => e[2] >= 4e6).map((e) => [Math.round((e[0] - t0) / 100) / 10, e[1], Math.round(e[2] / 1e5) / 10, Math.round(e[3])]);
        resolve({ sec, ups: { full: mb(ups, 'full'), sub: mb(ups, 'sub'), mips: ups.filter((e) => e[1] === 'mip').length, big, subs, ms: ms(ups), maxMs },
          pre: { full: mb(pre, 'full'), sub: mb(pre, 'sub'), mips: pre.filter((e) => e[1] === 'mip').length } });
        return;
      }
      const s = sec[i]; s.n++; s.max = Math.max(s.max, Math.round(dt)); if (dt > 250) s.long++;
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }), SEC);
  const longFrames = res.sec.reduce((a, s) => a + s.long, 0), longSecs = res.sec.filter((s) => s.max >= 250).length;
  const frames = res.sec.reduce((a, s) => a + s.n, 0);
  console.log(`טעינה ${loadSec.toFixed(1)} שנ׳ · ${SEC} שנ׳: ${frames} פריימים, ${longFrames} פריימים מעל 250 מ"ש, ${longSecs} שניות עם פריים ≥250 מ"ש`);
  console.log('לפי שנייה (פריימים/הארוך):', res.sec.map((s) => `${s.n}/${s.max}`).join(' '));
  console.log('העלאות אחרי העלייה:', JSON.stringify(res.ups));
  console.log('העלאות בטעינה:', JSON.stringify(res.pre));
  console.log('שגיאות:', errors.length, errors.slice(0, 3).join(' | '));
  console.log('JSON ' + JSON.stringify({ frames, longFrames, longSecs, ups: res.ups, pre: res.pre, loadSec }));
} finally {
  await browser.close();
  await server.close();
}
