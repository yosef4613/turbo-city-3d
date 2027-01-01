#!/usr/bin/env node
// (r3-rail) בדיקת הרכבות בדפדפן (Playwright על dist — צריך npm run build קודם):
// רכבות בשני הכיוונים (עירונית, בינעירונית, קיטור / משא) · נוסעות ועוצרות בתחנה הבאה · הדלתות נפתחות בזמן העצירה ונסגרות לפני היציאה ·
// גובה הקרון = הפרופיל (גם על הקרקע בשדה) · נוסעים יורדים כשהשחקן קרוב · בניית המסילה בעיר (תחנות, מסבכים, עמודי חשמל) ·
// רכבת המשא: טעינה בנמל, נסיעה, פריקה בשדה התעופה · בלי שגיאות בקונסול.
// שימוש: node tests/traffic/rail.mjs   (TC3D_DIST — בנייה אחרת)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const results = [];
const ok = (name, cond, info = '') => { results.push(!!cond); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(`${server.url}?test`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
  const trains = () => page.evaluate(() => window.__TC3D.step(1).traffic.transit.trains);
  const t0 = await trains();
  ok('רכבות בשני הכיוונים, מכמה סוגים', Array.isArray(t0) && t0.length >= 5 && t0[0].dir === 1 && t0[1].dir === -1 && new Set(t0.map((t) => t.kind)).size >= 3, JSON.stringify(t0 && t0.map((t) => [t.id, t.dir, t.next])));
  // המסילה בעיר
  const city = await page.evaluate(() => {
    const T = window.__TC3D, W = T.api('world').data();
    const R = W.rail;
    return { v: R.version, st: R.stations.length, piers: R.piers.length, y: Array.isArray(R.y) && R.y.length === R.loop.length };
  });
  ok('נתוני המסילה: גרסה 2, פרופיל, עמודים ותחנות', city.v === 2 && city.y && city.piers > 50 && city.st >= 8, JSON.stringify(city));
  // השחקן ליד התחנה הבאה של רכבת A — כדי שיהיו נוסעים
  const target = t0[0].next;
  const st = await page.evaluate((id) => window.__TC3D.api('world').data().rail.stations.find((s) => s.id === id), target);
  await page.evaluate((st) => { const e = st.exit || st; window.__TC3D.api('player').teleport(e.x, e.z, 0); }, st);
  let arrived = null, vmax = 0, moved = 0, prevS = t0[0].s;
  for (let i = 0; i < 300 && !arrived; i++) {
    const t = await page.evaluate(() => window.__TC3D.step(60).traffic.transit.trains);
    vmax = Math.max(vmax, ...t.filter((q) => q.kind === 'urban').map((q) => q.v));
    moved += Math.abs(t[0].s - prevS) > 3000 ? 0 : Math.abs(t[0].s - prevS); prevS = t[0].s;
    if (t[0].at === target) arrived = t[0];
  }
  ok('רכבת A נוסעת (עד 17 מ\'/ש) ועוצרת בתחנה הבאה', !!arrived && vmax > 8 && vmax <= 17.05 && moved > 70, `${st.name} · מהירות מרבית ${vmax} · ${Math.round(moved)} מ'`);
  // דלתות: נפתחות תוך 4 שנ', ונסגרות לפני היציאה
  await page.evaluate(() => window.__TC3D.step(240));
  const open = (await trains())[0];
  ok('הדלתות נפתחות בזמן העצירה', open.at === target && open.door > 0.95, `door=${open.door}`);
  await page.evaluate(() => window.__TC3D.step(990)); // 4+16.5 שנ' מתוך 22 — הדלת נסגרת ב-3.5 האחרונות
  const closing = (await trains())[0];
  let departed = null;
  for (let i = 0; i < 20 && !departed; i++) { const t = (await page.evaluate(() => window.__TC3D.step(30).traffic.transit.trains))[0]; if (!t.at && t.v > 0) departed = t; }
  ok('הדלתות נסגרות והרכבת יוצאת', closing.door < 0.5 && !!departed, `door לפני היציאה=${closing.door}`);
  // גובה הקרונות לפי הפרופיל: על הקרקע בשדה וגם על הגשר
  const prof = await page.evaluate(() => {
    const T = window.__TC3D, W = T.api('world');
    const out = [];
    const grp = [];
    const sc = T.api('render').scene ? T.api('render').scene() : null;
    if (sc) sc.traverse((o) => { if (/^train-[AB]-\d$/.test(o.name)) grp.push(o); });
    for (const o of grp) out.push({ n: o.name, x: o.position.x, y: o.position.y, z: o.position.z, g: W.heightAt(o.position.x, o.position.z) });
    return out;
  });
  const good = prof.length >= 6 && prof.every((p) => p.y - p.g > 0.3 && p.y - p.g < 13);
  ok('הקרונות על המסילה (מעל הקרקע, לא באוויר)', good, prof.slice(0, 6).map((p) => `${p.n}: ${(p.y - p.g).toFixed(1)} מ'`).join(' · '));
  // נוסעים: נבנו דמויות ליד התחנה
  const people = await page.evaluate(() => { const sc = window.__TC3D.api('render').scene ? window.__TC3D.api('render').scene() : null; let n = 0; if (sc) sc.traverse((o) => { if (o.name === 'rail-passenger') n++; }); return n; });
  ok('נוסעים בתחנה (כשהשחקן קרוב)', people > 0, `${people} דמויות במאגר`);
  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();
  // ---- רכבת המשא (דף חדש — מהתחלה) ----
  {
    const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.goto(`${server.url}?test`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
    // רכבת המשא: נטענת בנמל (העגורן מעביר מכולה לקרון), נוסעת לשדה התעופה, ושם המכולה נפרקת
    const fr0 = await page.evaluate(() => window.__TC3D.step(1).traffic.transit.freight);
    ok('רכבת משא קיימת ומתחילה בנמל', !!fr0 && fr0.at === 'fr_port', JSON.stringify(fr0));
    // (r5-port) המכולות הן של פנקס הנמל: ארבעה קרונות נטענים, הרכבת מתקדמת קרון־קרון אל מתחת לעגורן, ורק אז יוצאת
    let fr1 = fr0;
    for (let i = 0; i < 40 && fr1.at === 'fr_port'; i++) fr1 = await page.evaluate(() => window.__TC3D.step(600).traffic.transit.freight);
    ok('בנמל העגורן טוען את ארבעת הקרונות, והרכבת יוצאת', !!fr1 && fr1.loaded === 4 && fr1.at === null, JSON.stringify(fr1));
    const nums = await page.evaluate(() => window.__TC3D.state().traffic.transit.harbor.wagons);
    let fr2 = null;
    for (let i = 0; i < 40 && !(fr2 && fr2.at === 'fr_air'); i++) fr2 = await page.evaluate(() => window.__TC3D.step(300).traffic.transit.freight);
    ok('רכבת המשא מגיעה לשדה התעופה', !!fr2 && fr2.at === 'fr_air' && fr2.moved > 400, JSON.stringify(fr2));
    let fr3 = fr2;
    for (let i = 0; i < 40 && fr3.at === 'fr_air' && fr3.loaded; i++) fr3 = await page.evaluate(() => window.__TC3D.step(600).traffic.transit.freight);
    await page.evaluate(() => window.__TC3D.step(60 * 300)); // האחרונה עוד על העגורן כשהקרון כבר ריק (רחוק מהשחקן — רבע מהירות)
    const air = await page.evaluate((n) => { const P = window.__TC3D.api('traffic').port(); return n.map((q) => { const f = P.find(q); return f ? f.u.stage : 'נאספה'; }); }, nums);
    ok('בשדה התעופה העגורן פורק את כל המכולות — אותם מספרים שיצאו מהנמל', !!fr3 && !fr3.loaded && air.every((q) => /airport|airyard|tractor|rtg|loader|plane|נאספה/.test(q)), JSON.stringify({ fr3, nums, air }));
    ok('אין שגיאות בקונסול (רכבת משא)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} finally { await browser.close(); server.close && server.close(); }
const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} עברו`);
process.exitCode = pass === results.length ? 0 : 1;
