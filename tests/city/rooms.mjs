#!/usr/bin/env node
// פנים המבנים (ערכת החדרים, r4-inside-kit): בחוץ — F ליד הדלת → בפנים: הולכים ברגליים (מקשים) לכל חדר בכל קומה, מפעילים כל פעולה,
// תפריטים, מעלית, זמן כניסה, שמירה בפנים, קריאות ציור, ויציאה מכל דלת.
// שימוש: node tests/city/rooms.mjs [מבנה…] [--no-build]   (TC3D_DIST — תיקיית בנייה)
import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!process.argv.includes('--no-build') && !process.env.TC3D_DIST) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
let pass = 0, fail = 0; const ok = (n, c, i = '') => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(240000); const errs = [];
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || (m.type() === 'warning' && /חדרים|\[rooms\]/.test(t))) errs.push(t); }); page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=12'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
  await page.evaluate(() => {
    const T = window.__TC3D, H = (window.__H = {}); H.R = () => T.api('city').rooms(); H.prompt = () => { const e = document.querySelector('.tcui .actprompt.on'); return e ? e.textContent : null; };
    // הולכים במקשים לאורך המסלול שהניווט מוצא
    H.walk = (x, z, max = 4000) => { const R = H.R(), P = R.path(x, z); if (!P) return { ok: false, why: 'אין מסלול' }; let n = 0; T.input.hold('boost'); for (const [px, pz] of P.slice(1)) { let last = 1e9, stuck = 0; for (;;) { const p = R.pos(), d = Math.hypot(px - p.x, pz - p.z); if (d < 0.13) break; if (n++ > max || stuck > 25) { T.input.clear(); return { ok: false, why: 'נתקע', at: [+p.x.toFixed(1), +p.z.toFixed(1)], to: [px.toFixed(1), pz.toFixed(1)] }; } if (d > last - 0.004) stuck++; else stuck = 0; last = d; R.face(Math.atan2(px - p.x, -(pz - p.z))); T.input.hold('up'); T.stepOnly(d > 0.5 ? 4 : 1); } } T.input.clear(); return { ok: true }; };
  });
  const places = (await page.evaluate(() => window.__H.R().places())).filter((p) => !only.length || only.includes(p.id)); ok('יש מבנים', places.length > 0, places.map((p) => p.id).join(', '));
  for (const pl of places) {
    errs.length = 0; const N = pl.name + ' · ';
    // F ליד הדלת, ברגל
    const out = await page.evaluate(async (pl) => { const T = window.__TC3D, d = pl.doors[0], P = T.api('player'); if (P.mode() === 'drive') P.exit(); P.teleport(d.x, d.z, d.heading); T.step(3); T.input.clear(); T.step(3); const pr = window.__H.prompt(), t0 = performance.now(); if (d.hidden) window.__H.R().enter(pl.id, { force: true }); else T.input.tap('action'); for (let i = 0; i < 400 && window.__H.R().state() !== 'in'; i++) await new Promise((r) => setTimeout(r, 50)); return { pr, st: window.__H.R().state(), ms: Math.round(performance.now() - t0), b: window.__H.R().building() }; }, pl);
    ok(N + 'F ליד הדלת → בפנים', out.st === 'in' && out.b === pl.id, `${out.pr} · ${out.ms} מ"ש`); if (out.st !== 'in') { console.log('   ', await page.evaluate(() => window.__H.R().err())); continue; }
    ok(N + 'זמן כניסה עד 6 שנ׳', out.ms < 6000, out.ms + ' מ"ש (עיבוד בתוכנה)');
    const st = await page.evaluate(async () => { const T = window.__TC3D; for (let i = 0; i < 200 && window.__H.R().stats().waiting; i++) await new Promise((r) => setTimeout(r, 30)); T.step(2); T.render(); const r = T.api('render').renderer().info.render; return { ...window.__H.R().stats(), calls: r.calls, trisF: r.triangles }; });
    ok(N + 'קריאות ציור בפנים ≤ 45', st.calls <= 45, `${st.calls} קריאות, ${st.trisF} משולשים, ${st.rooms} חדרים, ${st.people.total} דמויות`);
    const plan = await page.evaluate(() => window.__H.R().plan()), acts = await page.evaluate(() => window.__H.R().actions());
    for (const s of plan) {
      const res = await page.evaluate(({ s }) => {
        const T = window.__TC3D, R = window.__H.R(), W = R.R().walker, bad = [];
        const spot = (r) => { for (let k = 0; k < 60; k++) { const a = k * 2.4, q = Math.sqrt(k / 60) * 0.46, x = (r.x0 + r.x1) / 2 + Math.cos(a) * q * (r.x1 - r.x0), z = (r.z0 + r.z1) / 2 + Math.sin(a) * q * (r.z1 - r.z0); if (!W.blocked(x, z, s.i, 0.32) && W.roomAt(x, z, s.i) && W.roomAt(x, z, s.i).id === r.id) return [x, z]; } return null; };
        if (R.pos().storey !== s.i) { const a = R.actions().find((q) => q.storey === s.i && !q.exit), r0 = s.rooms.find((r) => a && r.id === a.room) || s.rooms[0], p = spot(r0); if (p) R.walkTo(p[0], p[1], 0, s.i); T.step(2); }
        for (const r of s.rooms) { const p = spot(r); if (!p) { bad.push(r.id + ': אין מקום לעמוד'); continue; } const w = window.__H.walk(p[0], p[1]); T.step(1); if (!w.ok) { bad.push(r.id + ': ' + w.why + ' ' + JSON.stringify([w.at, w.to])); R.walkTo(p[0], p[1], 0, s.i); } else if (R.pos().room !== r.id) bad.push(r.id + ': הגענו ל-' + R.pos().room); } return bad;
      }, { s }); ok(N + 'הליכה לכל חדר · ' + (s.id), !res.length, res.length ? res.join(' | ') : s.rooms.length + ' חדרים');
    }
    // הפעולות: מגיעים אליהן (הנחיה מופיעה) ומפעילים
    const A = acts.filter((a) => !a.exit), bad = [], used = {};
    for (const a of A) { const r = await page.evaluate(({ a }) => { const T = window.__TC3D, R = window.__H.R(); if (!R.inside()) return 'יצאנו'; const W = R.R().walker; let q = null; for (let k = 0; k < 40 && !q; k++) { const t = k * 2.4, d = a.r * 0.92 * Math.sqrt(k / 40), x = a.x + Math.cos(t) * d, z = a.z + Math.sin(t) * d; const rm = W.roomAt(x, z, a.storey); if (rm && (!a.room || rm.id === a.room) && !W.blocked(x, z, a.storey, 0.27)) q = [x, z]; } if (!q) return 'אי אפשר להגיע'; R.walkTo(q[0], q[1], 0, a.storey); T.step(2); const n = R.near(); R.run(a.id); T.step(4); const m = R.menu(); if (m) { const b = document.querySelector('.tcui .choice.on button'); if (!b) return 'התפריט לא נפתח'; T.api('ui').closeChoice && T.api('ui').closeChoice(); T.step(2); R.R() && T.emit('ui:choice', { id: 'x' }); } T.step(1); return n ? null : 'לא מוצעת (when / מרחק)'; }, { a }); if (r && r !== 'לא מוצעת (when / מרחק)') bad.push(a.id + ': ' + r); if (a.room) used[a.room] = (used[a.room] || 0) + 1; await page.evaluate(() => { const T = window.__TC3D; for (let i = 0; i < 3; i++) T.stepOnly(90); }); }
    ok(N + `כל הפעולות רצות (${A.length})`, !bad.length, bad.join(' | ')); const few = plan.flatMap((s) => s.rooms).filter((r) => (used[r.id] || 0) < 2).map((r) => r.id + ':' + (used[r.id] || 0)); console.log('   פעולות לחדר מתחת ל-2: ' + (few.join(', ') || 'אין'));
    const sv = await page.evaluate(() => { const T = window.__TC3D; T.save('t62'); const m = window.__H.R().save(); return { visits: m[window.__H.R().building()] && m[window.__H.R().building()].visits, inside: window.__H.R().inside() }; }); ok(N + 'שמירה בפנים', sv.visits >= 1 && sv.inside);
    for (const d of pl.doors) {
      const r = await page.evaluate(async ({ pl, d }) => { const T = window.__TC3D, R = window.__H.R(); if (!R.inside()) await R.enter(pl.id, { door: d.id, force: true }); const a = R.actions().find((q) => q.exit === d.id); if (!a) return { why: 'אין יציאה' }; R.walkTo(a.x, a.z, 0, a.storey); T.step(2); const near = R.near(); T.input.tap('action'); T.step(5); const p = T.api('player').position(); return { near, inside: R.inside(), d: Math.hypot(p.x - d.x, p.z - d.z), ctl: T.api('render').camera().layers.mask }; }, { pl, d }); ok(N + 'יציאה · ' + d.id, r.inside === false && r.d < 4 && r.ctl === 1, JSON.stringify(r)); }
    ok(N + 'בלי שגיאות', !errs.length, errs.slice(0, 4).join(' | ').slice(0, 600));
  }
} finally { await browser.close(); server.close && server.close(); }
console.log(`\n${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
