#!/usr/bin/env node
// ‏?gpuprobe&probepasses: זמן הכרטיס של כל מעבר לחוד. ב-SwiftShader אין שאילתת זמן, לכן כאן שעון מדומה: בודקים את הסדר (שאילתה אחת
// פתוחה בכל רגע, כל שאילתה נסגרת), ששלוש שכבות הצל, הסצנה וההגדלה מופיעות בשם, ושהכול חוזר בסוף. המספרים עצמם חסרי משמעות.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
const MODE = process.argv.includes('--scene') ? 'probescene' : 'probepasses'; // --scene: הסצנה לפי קבוצות ציור
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } }), errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
await page.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype, T = 0x88BF, st = (window.__tq = { begun: 0, ended: 0, bad: 0, cur: null }), t0 = new Map();
  const { getExtension, beginQuery, endQuery, getQueryParameter, getParameter } = P;
  P.getExtension = function (n) { return n === 'EXT_disjoint_timer_query_webgl2' ? { TIME_ELAPSED_EXT: T, GPU_DISJOINT_EXT: 0x8FBB } : getExtension.call(this, n); };
  P.beginQuery = function (t, q) { if (t !== T) return beginQuery.call(this, t, q); if (st.cur) st.bad++; st.cur = q; st.begun++; t0.set(q, [performance.now()]); };
  P.endQuery = function (t) { if (t !== T) return endQuery.call(this, t); if (!st.cur) st.bad++; else t0.get(st.cur).push(performance.now()); st.cur = null; st.ended++; };
  P.getQueryParameter = function (q, p) { const r = t0.get(q); return !r ? getQueryParameter.call(this, q, p) : p === this.QUERY_RESULT_AVAILABLE ? r.length > 1 : (r[1] - r[0]) * 1e6; };
  P.getParameter = function (p) { return p === 0x8FBB ? false : getParameter.call(this, p); };
});
await page.goto(server.url + '?rq=high&nomenu&nosave&gpuprobe&' + MODE + '&probespots=s2&probesec=5&rweak=1');
let r = null;
for (let i = 0; i < 240 && !r; i++) { r = await page.evaluate(() => { const q = JSON.parse(localStorage.getItem('tc3d.gpuprobe.last') || 'null'); return q && q.done ? q : null; }); if (!r) await page.waitForTimeout(1000); }
let fails = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; };
ok(!!r, 'הבדיקה הסתיימה');
if (r) {
  console.log(r.report);
  const rows = r.results[0].rows, by = (id) => (rows.find((x) => x.id === id) || {}).passes || [];
  if (MODE === 'probescene') {
    for (const id of ['scene', 'scenev', 'scenef', 'scenes', 'scene0']) { const L = by(id); ok(L.filter((p) => p[0].startsWith('סצנה:') && p[2] > 0).length >= 6, `${id}: ${L.length} שורות`); }
    ok(by('scene').some((p) => /MSAA/.test(p[0])), 'איחוד הדגימות נמדד לחוד');
  } else for (const id of ['passes', 'shcolor']) for (const k of ['tc-shadow-0', 'tc-shadow-1', 'tc-shadow-2', 'tc-scene', 'tc-ldr', 'קנבס']) ok(by(id).some((p) => p[0].startsWith(k)), `${id}: ${k}`);
}
const q = await page.evaluate(() => ({ ...window.__tq, cur: !!window.__tq.cur }));
ok(!q.bad && q.begun === q.ended && !q.cur, 'שאילתה אחת בכל רגע, כולן נסגרו ' + JSON.stringify(q));
ok(!errs.length, 'אין שגיאות ' + errs.slice(0, 3).join(' | '));
await browser.close(); console.log(fails ? `${fails} נכשלו` : 'הכול עבר'); process.exit(fails ? 1 : 0);
