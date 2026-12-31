#!/usr/bin/env node
// מבנה שיצאו ממנו משתחרר: אחרי הכניסה השנייה, כל כניסה נוספת לא מוסיפה צורות, טקסטורות או מאזינים, והמבנה עצמו (R) לא נשאר בזיכרון.
//   node tests/city/rooms_leak.mjs [מבנה…]   (dist בנוי, או TC3D_DIST; בלי שמות — כל המבנים)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }), errs = []; page.setDefaultTimeout(240000); page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=12');
  await page.waitForFunction(() => document.body.dataset.state === 'ready');
  const ids = await page.evaluate(() => {
    const T = window.__TC3D; T.api('traffic').setDensity(0); if (T.api('player').mode() === 'drive') { T.api('player').exit(); T.step(40); }
    // כל צורה שעלתה לכרטיס ועוד לא שוחררה (three נרשם ל-dispose שלה כשהוא מעלה אותה)
    let g; T.api('render').scene().traverse((o) => { if (!g && o.geometry) g = o.geometry; }); let E = g; while (E && !Object.prototype.hasOwnProperty.call(E, 'addEventListener')) E = Object.getPrototypeOf(E);
    const L = (window.__L = new Set()), a = E.addEventListener, d = E.dispatchEvent; E.addEventListener = function (t, f) { if (t === 'dispose' && this.isBufferGeometry) L.add(this); return a.call(this, t, f); }; E.dispatchEvent = function (e) { if (e && e.type === 'dispose') L.delete(this); return d.call(this, e); };
    return T.api('city').rooms().places().map((p) => p.id);
  });
  for (const id of ids.filter((i) => !only.length || only.includes(i)).concat(only.filter((i) => /^up_/.test(i))) /* קומות שמעל הלובי: רק בשם, up_<בניין>_<מספר> */) {
    const r = await page.evaluate(async (id) => {
      const T = window.__TC3D, R = T.api('city').rooms(), z = (t) => new Promise((q) => setTimeout(q, t)), out = { ok: true, ref: [], s: [] };
      const inScene = () => { const S = new Set(); T.api('render').scene().traverse((o) => { if (o.geometry) S.add(o.geometry); }); return S; };
      for (let i = 0; i < 4; i++) {
        R.enter(id, { force: true }); for (let k = 0; k < 900 && R.state() !== 'in'; k++) { T.step(1); await z(8); } if (R.state() !== 'in') return { ok: false, err: R.stats().err };
        out.ref.push(new WeakRef(R.R())); for (let k = 0; k < 300 && R.stats().waiting; k++) { T.step(1); await z(8); } for (let k = 0; k < 4; k++) { T.step(2); T.render(); await z(5); }
        R.exit(); for (let k = 0; k < 6; k++) { T.step(4); T.render(); await z(40); }
        const S = inScene(); let lost = 0; for (const g of window.__L) if (!S.has(g)) lost++;
        const I = T.api('render').renderer().info; out.s.push({ lost, tex: I.memory.textures, on: Object.values(T.listeners()).reduce((a, b) => a + b, 0) });
      }
      for (let i = 0; i < 4; i++) { gc(); await z(60); }
      return { ok: true, s: out.s, live: out.ref.slice(0, 3).filter((w) => w.deref()).length };
    }, id);
    if (!r.ok) { ok(id + ': נכנסים', false, r.err || ''); continue; }
    const a = r.s[1], b = r.s[3]; ok(`${id}: משתחרר ביציאה`, b.lost - a.lost <= 0 && b.tex - a.tex <= 0 && b.on <= a.on && r.live === 0, JSON.stringify({ ...r, ok: undefined }));
  }
  ok('בלי שגיאות', !errs.length, errs[0] || '');
} finally { await browser.close(); await server.close(); }
console.log(bad ? `${bad} נכשלו` : 'הכול עבר'); process.exit(bad ? 1 : 0);
