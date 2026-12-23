#!/usr/bin/env node
// r4-gfx-inside2 — צילומי הפנים (מוסך בכל השלבים, הבית ברמות 1–8, בית השכן, הטרמינל, מגדל הרקיע) מהמצלמה הרגילה של השחקן (מאחורי יוסף).
// אותם שמות ואותן נקודות תמיד — כדי להשוות לפני ואחרי. לכל צילום נרשמים גם קריאות ציור, משולשים וזמן הבנייה (stats.json).
// שימוש: node tests/inside2/shots.mjs --dist <בנייה> --out <תיקייה> [--q low|high] [--tod 12] [--only garage1,home8,…] [--dpr 1]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const DIST = path.resolve(arg('dist', 'dist')), OUT = path.resolve(arg('out', 'shots-out')), Q = arg('q', 'low'), TOD = +arg('tod', 12), DPR = +arg('dpr', 1);
const W = +arg('w', 1280), Hh = +arg('h', 720), JQ = +arg('jq', 80), TAG = arg('tag', '');
const only = arg('only', '') ? arg('only', '').split(',') : null, view = arg('view', '');
fs.mkdirSync(OUT, { recursive: true });
const P = Math.PI;
// [שם, x, z, כיוון, זווית, גובה] — מקומי למקום. pi = פונים אל העומק
const GARAGE = {
  garage1: { stage: 1, place: 'old', views: [['entry', -4.8, 1.8, P, -0.05], ['bay2', 1.2, 4.0, 2.6, -0.08], ['tools', -4.2, 12.6, P, -0.05], ['office', 6.6, 13.6, 2.6, -0.08], ['back', 0.5, 15.4, 0.35, -0.08]] },
  garage2: { stage: 2, place: 'old', views: [['entry', -4.8, 1.8, P, -0.05], ['recept', 6.4, 8.2, 0.7, -0.05], ['hall', 14.6, 7.0, P / 2, -0.06], ['bays', 21, 2.0, P, -0.06], ['parts', 16.1, 12.6, P, -0.05]] },
  garage3: { stage: 3, place: 'branch', views: [['entry', null], ['mid', 0, 8, P, -0.05], ['left', 0, 8, P / 2, -0.05], ['right', 0, 8, -P / 2, -0.05]] },
  garage4: { stage: 4, place: 'compound', views: [['entry', null], ['mid', 0, 9, P, -0.05], ['left', 0, 9, P / 2, -0.05], ['right', 0, 9, -P / 2, -0.05]] },
  garage5: { stage: 5, place: 'compound', views: [['entry', null], ['mid', 0, 9, P, -0.05], ['left', 0, 9, P / 2, -0.05], ['right', 0, 9, -P / 2, -0.05]] },
  // המטה: לובי וקומות 1–8 (הגובה = קומה×4), אולם התצוגה והשירות המהיר
  garage5t: { stage: 5, place: 'compound', views: [
    ['f0lobby', 66, 6.5, P, -0.05, 0], ['f0desk', 62, 12, 2.2, -0.05, 0], ['f0wait', 62, 14, -2.2, -0.05, 0], ['f1screens', 64.5, 17.6, 1.9, -0.05, 4], ['f1desks', 60, 18.5, 2.6, -0.05, 4], ['f2table', 57, 9.5, 2.5, -0.08, 8], ['f2side', 77, 18, -1.9, -0.05, 8],
    ['f3plans', 64, 18, -1.9, -0.05, 12], ['f3engine', 66, 9.5, P, -0.08, 12], ['f4desk', 65, 9, 2.6, -0.05, 16], ['f4books', 62, 15, -1.9, -0.05, 16], ['f5cup', 66, 8.5, P, -0.03, 20], ['f5wall', 72, 14, 2.2, -0.03, 20], ['f6books', 62, 14, -1.7, -0.05, 24], ['f6lounge', 66, 16, 1.0, -0.05, 24],
    ['f7lounge', 66, 16, 0.9, -0.05, 28], ['f7lockers', 64, 12, -2.5, -0.05, 28], ['f8heli', 58, 7, 2.4, 0.0, 32], ['f8back', 74, 20, -2.4, 0.0, 32]] },
  garage5s: { stage: 5, place: 'showroom', views: [['entry', null], ['left', -3, 4, 1.9, -0.05], ['right', 3, 4, -1.9, -0.05], ['back', 5.5, 17.5, 0.6, -0.05], ['sales', 6, 17, 2.4, -0.05]] },
  garage5f: { stage: 5, place: 'fast', views: [['entry', null], ['left', 0, 4, 2.2, -0.05], ['right', 0, 4, -2.2, -0.05], ['tools', -5, 14.5, 2.6, -0.05], ['side', 0, 3.2, P / 2, -0.05]] },
  // שלב 4: אגף הקבלה, חדר האוכל והמחסן
  garage4r: { stage: 4, place: 'compound', views: [['lobby', 59.7, 8.5, P, -0.05], ['desk', 62, 13, -2.6, -0.05], ['wait', 56, 14, -2.3, -0.05], ['jobs', 66, 20, 2.6, -0.05], ['foreman', 41.5, 14, P, -0.05], ['canteen', 78, 8, 2.4, -0.05], ['lockers', 81, 21, P, -0.05], ['parts', -24, 19, P, -0.05], ['tools', 0, 21.5, P, -0.05], ['tires', 19, 20.5, P, -0.05], ['pit', -28, 5, 2.7, -0.08], ['paint', 33.8, 4.2, P, -0.05]] },
};
const HOME = {};
for (let n = 1; n <= 8; n++) HOME['home' + n] = { level: n };
const all = [...Object.keys(GARAGE), ...Object.keys(HOME), 'neighbor', 'terminal', 'skytower'];
const todo = only || all;
const stats = {};

const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: Hh }, deviceScaleFactor: DPR });
page.setDefaultTimeout(300000);
page.on('pageerror', (e) => console.log('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' || /warn/.test(m.type())) console.log('[' + m.type() + '] ' + m.text().slice(0, 200)); });
await page.goto(`${server.url}?test&nosave&nomenu&quality=${Q}&tod=${TOD}`);
await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 300000 });
await page.evaluate(() => {
  const T = window.__TC3D;
  try { T.api('traffic').setDensity(0); T.api('police').setEnabled(false); } catch (e) { /* */ }
  // המצלמה מחליקה לפי זמן אמיתי — מחכים שתתייצב
  window.__settle = async (view) => {
    let last = null, calm = 0;
    for (let n = 0; n < 60 && calm < 3; n++) { T.step(1); await new Promise((r) => setTimeout(r, 30)); const v = view && view(); const c = v && v.cam; if (!c) { if (n > 25) break; continue; } calm = last && Math.abs(c.x - last.x) + Math.abs(c.y - last.y) + Math.abs(c.z - last.z) < 0.01 ? calm + 1 : 0; last = { x: c.x, y: c.y, z: c.z }; }
  };
  const st = document.createElement('style'); st.textContent = '[data-shot-hide]{visibility:hidden!important}'; document.head.appendChild(st);
});
const snap = async (name) => {
  if (view && !name.includes(view)) return;
  await page.waitForFunction(() => !document.querySelector('[data-garage-overlay]'), null, { timeout: 20000 }).catch(() => {});
  const s = await page.evaluate(() => { const T = window.__TC3D; T.step(1); const R = T.api('render'); let i = null; try { i = R.info ? R.info() : R.stats ? R.stats() : null; } catch (e) { /* */ } return i; });
  stats[name] = s && { calls: s.calls, tris: s.triangles ?? s.tris };
  if (process.argv.includes('--ms')) stats[name].ms = await page.evaluate(() => { const T = window.__TC3D, gl = T.api('render').canvas().getContext('webgl2'), b = new Uint8Array(4), a = []; for (let i = 0; i < 8; i++) { const t = performance.now(); T.step(1); if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); a.push(performance.now() - t); } a.sort((x, y) => x - y); return Math.round(a[3] * 10) / 10; });
  await page.screenshot({ path: path.join(OUT, name + (TAG ? '_' + TAG : '') + '.jpg'), type: 'jpeg', quality: JQ });
  console.log(name, JSON.stringify(stats[name]));
};

for (const id of todo) {
  const t0 = Date.now();
  try {
    if (GARAGE[id]) {
      const g = GARAGE[id];
      const r = await page.evaluate(async ({ stage, place }) => {
        const T = window.__TC3D, Gr = T.api('growth'); Gr.setStage(stage); T.step(4);
        const I = Gr.interior(); const ok = await I.enter(place); T.step(3); return { ok, info: I.info(), pos: I.pos(), acts: I.actions(), places: I.places().map((p) => p.id) };
      }, g);
      stats[id] = r.info; console.log(id, r.ok, 'ms', r.info.ms, 'tris', r.info.tris, 'signs', r.info.signs, 'moving', r.info.moving, r.places.join(','));
      const extra = process.argv.includes('--acts') ? r.acts.filter((a) => a.id !== 'exit').map((a) => ['act_' + a.id, a.x, a.z, null, -0.05, a.y]) : [];
      for (const [n, x, z, yaw, pitch, y] of [...g.views, ...extra]) {
        if (view && !(id + '_' + n).includes(view)) continue;
        await page.evaluate(async ([x, z, yaw, pitch, y]) => { const I = window.__TC3D.api('growth').interior(); if (x != null) I.walkTo(x, z, yaw == null ? undefined : yaw, pitch, y); await window.__settle(I.view); }, [x, z, yaw, pitch, y]);
        await snap(id + '_' + n);
      }
      await page.evaluate(() => { const T = window.__TC3D; T.api('growth').interior().exit(); T.step(3); });
    } else if (HOME[id]) {
      const r = await page.evaluate(async (n) => { const T = window.__TC3D, H = T.api('home'); H.setLevels(n, n); T.step(3); const t = performance.now(); const ok = H.enter(); const ms = performance.now() - t; T.step(3); await new Promise((r) => setTimeout(r, 900)); T.step(3); return { ok, ms: Math.round(ms), I: H.interior ? H.interior() : null }; }, HOME[id].level);
      stats[id] = { ms: r.ms, tris: r.I && r.I.tris }; console.log(id, r.ok, 'ms', r.ms, 'tris', r.I && r.I.tris, 'acts', r.I && r.I.actions.map((a) => a.f + ':' + a.k).join(','));
      const go = async (n, x, z, yaw, f) => { await page.evaluate(async ([x, z, yaw, f]) => { const H = window.__TC3D.api('home'); if (x != null) H.walkTo(x, z, yaw, f); await window.__settle(H.view); }, [x, z, yaw, f]); await snap(id + '_' + n); };
      await go('entry', null);
      const seen = new Set();
      for (const a of (r.I && r.I.actions) || []) { if (a.act === 'exit' || seen.has(a.k) || /stair/.test(a.k)) continue; seen.add(a.k); if (seen.size > 6) break;
        // עומדים 2.4 מ' מהחפץ ומסתכלים אליו — מהצד הפנוי הראשון
        const p = await page.evaluate(([a]) => { const H = window.__TC3D.api('home'), w = H.walker(); for (const d of [2.4, 1.8, 1.3]) for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4, x = a.x - Math.sin(an) * d, z = a.z + Math.cos(an) * d; if (w && w.free && w.free(x, z, a.f)) return [x, z, an]; } return null; }, [a]);
        if (p) await go(a.k + '_f' + a.f, p[0], p[1], p[2], a.f); }
      await page.evaluate(() => { const T = window.__TC3D; T.api('home').exit(); T.step(3); });
    } else if (id === 'neighbor') {
      await page.evaluate(async () => { const T = window.__TC3D, H = T.api('home'); H.neighbor.enter(); T.step(3); await new Promise((r) => setTimeout(r, 900)); T.step(3); });
      for (const [n, x, z, yaw, lv] of [['entry', null], ['living', -7.3, 0.89, -P / 2, 'basement'], ['mid', -3.9, 0.35, P / 2, 'basement'], ['ground', -1.4, 0.4, P / 2, 'ground'], ['ground2', -1.4, 0.4, -P / 2, 'ground']]) {
        await page.evaluate(async ([x, z, yaw, lv]) => { const H = window.__TC3D.api('home'); if (x != null) H.walkTo(x, z, yaw, lv); await window.__settle(H.view); }, [x, z, yaw, lv]); await snap('neighbor_' + n);
      }
      await page.evaluate(() => { const T = window.__TC3D; T.api('home').exit(); T.step(3); });
    } else if (id === 'terminal') {
      const r = await page.evaluate(async () => { const T = window.__TC3D; const tm = () => { const t = T.api('city').terminal; return typeof t === 'function' ? t() : t; }; window.__tm = tm; const t0 = performance.now(); await tm().enter(); for (let i = 0; i < 400 && !(tm().inside && tm().inside()); i++) { T.step(1); await new Promise((r) => setTimeout(r, 50)); } T.step(5); return { ms: Math.round(performance.now() - t0), inside: tm().inside(), keys: Object.keys(tm()) }; });
      console.log('terminal', JSON.stringify(r)); stats.terminal = { ms: r.ms };
      for (const [n, x, z, yaw, p, lv] of [['entry', null], ['checkin', 0, 6, P, -0.05, 0], ['checkin2', -30, 10, P * 0.8, -0.05, 0], ['security', 0, 19, P, -0.05, 0], ['hall', 0, 30, P / 2, -0.05, 0], ['shops', 20, 30, -P / 2, -0.05, 0], ['gates', 0, 42, P, -0.05, 0], ['belts', 60.5, 43.3, P / 2, -0.05, 1], ['arrivals', 104, 30, -P / 2, -0.05, 1]]) {
        if (view && !('terminal_' + n).includes(view)) continue;
        await page.evaluate(async ([x, z, yaw, p, lv]) => { const t = window.__tm(); if (x != null) t.walkTo(x, z, yaw, p, lv); window.__TC3D.step(20); await window.__settle(t.view); }, [x, z, yaw, p, lv]); await snap('terminal_' + n);
      }
      await page.evaluate(() => { const T = window.__TC3D; window.__tm().exit(); T.step(5); });
    } else if (id === 'skytower') {
      for (const fl of ['lobby', 'deck']) {
        const ms = await page.evaluate(async (fl) => { const T = window.__TC3D; const SK = T.api('city').skytower; const sk = typeof SK === 'function' ? SK() : SK; window.__sk = sk; if (sk.inside && sk.inside()) { sk.exit(); T.step(10); await new Promise((r) => setTimeout(r, 600)); } const t0 = performance.now(); await sk.enter(fl); for (let i = 0; i < 400 && !sk.in(); i++) { T.step(1); await new Promise((r) => setTimeout(r, 50)); } T.step(5); await new Promise((r) => setTimeout(r, 900)); T.step(5); return Math.round(performance.now() - t0); }, fl);
        const acts = await page.evaluate(() => window.__sk.in().actions());
        console.log('skytower', fl, ms, acts.map((a) => a.id).join(',')); stats['skytower_' + fl] = { ms };
        await page.evaluate(async () => window.__settle(window.__sk.in().view)); await snap('skytower_' + fl + '_entry');
        for (const a of acts) {
          await page.evaluate(async ([a]) => { const C = window.__sk.in(); C.walkTo(a.x * 0.62, a.z * 0.62, Math.atan2(a.x, -a.z)); window.__TC3D.step(3); await window.__settle(C.view); }, [a]); await snap('skytower_' + fl + '_' + a.id);
        }
      }
      await page.evaluate(() => { const T = window.__TC3D; window.__sk.exit(); T.step(5); });
    }
  } catch (e) { console.log('✗', id, e.message.slice(0, 400)); }
  console.log(id, 'סה"כ', ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
fs.writeFileSync(path.join(OUT, `stats_${Q}${TAG ? '_' + TAG : ''}.json`), JSON.stringify(stats, null, 1));
await browser.close(); server.close && server.close();
process.exit(0);
