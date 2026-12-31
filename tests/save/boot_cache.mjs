#!/usr/bin/env node
// המטמון בין פתיחות (core/boot_cache.js): פתיחה שנייה, שנבנית מתוצאות שמורות, נותנת בדיוק אותו משחק. ורשומות פגומות, של בנייה אחרת,
// או אחרי עלייה שלא הסתיימה — לא בשימוש, והמשחק עולה כרגיל.   node tests/save/boot_cache.mjs [--dist תיקייה]
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0, n = 0; const ok = (c, m, x = '') => { n++; if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m + (x ? ' — ' + x : '')); };
const open = async (ctx) => {
  const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => {
    const P = WebGL2RenderingContext.prototype; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () {};
    window.__jobs = []; const O = Worker.prototype.postMessage; Worker.prototype.postMessage = function (m, ...r) { if (m && m.job && typeof m.job === 'string') window.__jobs.push(m.job); return O.call(this, m, ...r); };
  });
  await p.goto(server.url + '?test&nosave&nomenu&bootcache&rq=low&tod=12&seed=7'); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
  const r = await p.evaluate(() => {
    const T = window.__TC3D, jobs = window.__jobs.slice();
    // טביעה של כל מה שנבנה: המערכים של כל רשת וטקסטורה בסצנה, לפי הסדר
    let scene = T.api('render').renderer && T.api('world') ? null : null; for (const e of T.engine.scenes || []) scene = e;
    const root = scene || (T.api('render').scene && T.api('render').scene()); const seen = new Set(), out = {};
    const add = (k, a) => { if (!a || seen.has(a)) return; seen.add(a); const u = new Uint32Array(a.buffer, a.byteOffset, a.byteLength >> 2); let h = 0x811c9dc5; for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); const q = out[k] || (out[k] = { h: 0, n: 0, b: 0 }); q.h = Math.imul(q.h ^ h, 16777619) >>> 0; q.n++; q.b += a.byteLength; };
    if (root) root.traverse((o) => {
      let t = o; while (t.parent && t.parent !== root) t = t.parent; const k = (t.name || t.type) + '';
      const g = o.geometry; if (g) { for (const a of Object.keys(g.attributes)) add(k, g.attributes[a].array || (g.attributes[a].data && g.attributes[a].data.array)); if (g.index) add(k, g.index.array); }
      for (const m of [].concat(o.material || [])) for (const v of [...Object.values(m), ...Object.values(m.uniforms || {}).map((q) => q && q.value)]) if (v && v.isTexture && v.image && v.image.data && ArrayBuffer.isView(v.image.data) && v.image.data.byteOffset % 4 === 0) add('טקסטורות', v.image.data);
    });
    for (let i = 0; i < 40; i++) T.stepOnly(30); // 20 שנ' של תנועה, רכבות, נמל והולכי רגל
    const cars = T.api('vehicles').list().map((v) => [v.id, v.type, +v.x.toFixed(3), +v.z.toFixed(3)].join(' ')), tr = T.api('traffic');
    const trains = tr.trains ? tr.trains() : null, fleet = tr.fleet ? tr.fleet().map((f) => [f.name, +f.x.toFixed(2), +f.z.toFixed(2)].join(' ')) : null;
    return { jobs, out, cars, trains: JSON.stringify(trains), fleet, st: T.statuses(), errs: Object.keys(T.errors ? T.errors() : {}) };
  });
  await p.waitForTimeout(5000); await p.close(); return { ...r, page: errs };
};
const PRE = /^(world\.|city\.|water\.|vehicle\.near|airport\.fleet)/, preOf = (r) => r.jobs.filter((j) => PRE.test(j));
const same = (a, b, m) => {
  const d = Object.keys({ ...a.out, ...b.out }).filter((k) => JSON.stringify(a.out[k]) !== JSON.stringify(b.out[k])), t = Object.values(a.out).reduce((s, q) => s + q.b, 0);
  ok(Object.keys(a.out).length > 3 && !d.length, `${m}: כל הרשתות והטקסטורות זהות`, d.length ? 'שונה: ' + d.join(', ') : `${Object.keys(a.out).length} קבוצות, ${(t / 1e6).toFixed(0)} מ"ב`);
  const i = a.cars.findIndex((q, k) => q !== b.cars[k]); ok(a.cars.length === b.cars.length && i < 0, `${m}: אחרי 20 שנ' כל ${a.cars.length} הרכבים באותו מקום`, i < 0 ? '' : a.cars[i] + ' ≠ ' + b.cars[i]);
  ok(a.trains === b.trains && JSON.stringify(a.fleet) === JSON.stringify(b.fleet), `${m}: גם הרכבות והאוניות`);
  ok(!b.page.length && !Object.values(b.st).includes('fallback'), `${m}: בלי שגיאות ובלי גיבוי`, [...b.page, ...b.errs].slice(0, 2).join(' · '));
};
const ctx = await br.newContext({ viewport: { width: 320, height: 180 } }), page0 = async (f, a) => { const p = await ctx.newPage(); await p.goto(server.url + 'data/manifest.json'); const r = await p.evaluate(f, a); await p.close(); return r; };
const edit = (how) => page0((how) => new Promise((done) => { const r = indexedDB.open('tc3d-boot', 1); r.onsuccess = () => { const db = r.result, t = db.transaction('k', 'readwrite'), s = t.objectStore('k'), names = [], c = s.openCursor(); c.onsuccess = () => { const q = c.result; if (!q) return; names.push(q.key); const v = q.value; if (how === 'code') v.code = 'index-אחר.js'; if (how === 'data') v.data = v.data === '*' ? '*' : 'אחר'; if (how === 'junk') v.value = { x: 1 }; if (how) q.update(v); q.continue(); }; t.oncomplete = () => { db.close(); done(names); }; }; }), how);
const cold = await open(ctx), names = await edit('');
ok(names.length >= 25 && names.includes('city.roads') && names.includes('traffic.net'), `פתיחה ראשונה שמרה ${names.length} תוצאות`);
const warm = await open(ctx); ok(!preOf(warm).length, 'פתיחה שנייה: שום חישוב של הטעינה לא נשלח ל-Worker', preOf(cold).length + ' ← ' + preOf(warm).length); same(cold, warm, 'פתיחה שנייה');
await edit('code'); const c = await open(ctx); ok(preOf(c).length === preOf(cold).length - preOf(cold).filter((j) => j === 'city.roads.load').length, 'בנייה אחרת: מחושב מחדש', String(preOf(c).length)); same(cold, c, 'בנייה אחרת');
await page0(() => localStorage.setItem('tc3d.boot.try', '1')); const t = await open(ctx); ok(preOf(t).length === preOf(cold).length, 'העלייה הקודמת לא הסתיימה: מחושב מחדש', String(preOf(t).length));
await edit('junk'); await open(ctx); const j = await open(ctx); same(cold, j, 'רשומות פגומות, הפתיחה שאחריהן');
// גרסה חדשה: מה שנשאר מהקודמת נמחק, גם בשם שכבר לא קיים
await page0(() => new Promise((done) => { localStorage.setItem('tc3d.boot.have', 'index-ישן.js'); const r = indexedDB.open('tc3d-boot', 1); r.onsuccess = () => { const db = r.result, t = db.transaction('k', 'readwrite'), s = t.objectStore('k'); s.put({ code: 'index-ישן.js', data: '*', value: new Uint8Array(5e6) }, 'שם.ישן'); t.oncomplete = () => { db.close(); done(); }; }; }));
await open(ctx); const left = await page0(() => new Promise((done) => { const r = indexedDB.open('tc3d-boot', 1); r.onsuccess = () => { const out = [], c = r.result.transaction('k').objectStore('k').openCursor(); c.onsuccess = () => { const q = c.result; if (!q) { r.result.close(); done(out); return; } out.push([q.key, q.value.code]); q.continue(); }; }; }));
ok(left.length >= 25 && !left.some((q) => q[0] === 'שם.ישן') && new Set(left.map((q) => q[1])).size === 1, 'גרסה חדשה: הישן נמחק ולא מצטבר', `${left.length} רשומות, גרסה אחת`);
// אחסון שלא עובד — בחוט הראשי וב-Worker: חסום (זורק), לא עונה, ודיסק מלא
const BAD = { 'IndexedDB חסום': "IDBFactory.prototype.open = () => { throw new DOMException('חסום', 'SecurityError'); };", 'IndexedDB לא עונה': 'IDBFactory.prototype.open = () => ({});' };
for (const [name, js] of [...Object.entries(BAD), ['דיסק מלא', '']]) {
  const c2 = await br.newContext({ viewport: { width: 320, height: 180 } });
  if (js) { await c2.addInitScript(js); await c2.route(/interior_worker-[^/]*\.js/, async (r) => { const q = await r.fetch(); await r.fulfill({ response: q, body: js + (await q.text()) }); }); } else {
    const p = await c2.newPage(), cdp = await c2.newCDPSession(p); await cdp.send('Storage.overrideQuotaForOrigin', { origin: new URL(server.url).origin, quotaSize: 300000 }); c2.keep = p;
  }
  const t0 = Date.now(), r = await open(c2), n2 = r.jobs.length; ok(!r.page.length && !Object.values(r.st).includes('fallback') && n2 > 5, `${name}: המשחק עולה כרגיל`, `${((Date.now() - t0) / 1000).toFixed(0)} שנ' · ${[...r.page, ...r.errs].slice(0, 2).join(' · ')}`); same(cold, r, name);
  await c2.close();
}
await br.close(); await server.close(); console.log(bad ? `נכשלו ${bad} מתוך ${n}` : `הכול עבר (${n})`); process.exit(bad ? 1 : 0);
