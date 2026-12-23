#!/usr/bin/env node
// פנס המפרץ, המרינה והמלון (r4-island): נכנסים ויוצאים בהליכה, והולכים על כל מה שנראה הליך. צריך בנייה (או TC3D_DIST).
// node tests/city/island_light.mjs [--shots <תיקייה>] [--loops 10]
// ההליכה אמיתית: "קדימה" (W) מוחזק, והכיוון — דרך המצלמה (teleport קובע אותה); הדלת נחצית בצעדים ולא בקריאה ל-api.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SHOTS = arg('--shots', ''), LOOPS = Number(arg('--loops', '10'));
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const ok = (n, c, i = '') => { if (!c) fails++; console.log(`${c ? '✔' : '✘'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 256, height: 144 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' || /אי הדקל/.test(m.text())) errs.push(m.text()); });
await page.goto(`${server.url}?test&tod=12&rq=low&q=low`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
const setup = await page.evaluate(() => {
  const T = window.__TC3D, P = T.api('player');
  if (P.mode() === 'drive') { P.exit(); for (let i = 0; i < 200 && P.mode() !== 'foot'; i++) T.step(5); }
  const I = T.api('city').island(), L = I.light();
  window.W = {
    // הולך מ-a ל-b בקו ישר (מחזיקים W; הכיוון נקבע פעם אחת). מחזיר איפה נגמר והגובה הנמוך ביותר בדרך
    async walk(a, b, max = 60, stop = null) {
      const h = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
      if (a) { P.teleport(a[0], a[1], h); T.step(2); }
      let minY = 1e9, maxY = -1e9, best = 1e9, t = 0;
      for (; t < max; t += 0.15) {
        T.step(9);
        const p = P.position(); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
        const d = Math.hypot(p.x - b[0], p.z - b[1]); best = Math.min(best, d);
        if (d < 0.6 || (stop && stop())) break;
      }
      const p = P.position(); return { left: Math.round(best * 100) / 100, minY: +minY.toFixed(2), maxY: +maxY.toFixed(2), y: +p.y.toFixed(2), x: p.x, z: p.z, t: +t.toFixed(1) };
    },
  };
  return { mode: P.mode(), light: !!L, door: L && L.door, top: L && L.topDoor, deckY: L && L.deckY, hotel: !!(I.hotelDoor && I.hotelDoor.halfW), progs: (() => { try { return T.api('render').stats().programs; } catch { return null; } })() };
});
ok('אי הדקל: יש פנס, דלת למלון, והשחקן ברגל', setup.mode === 'foot' && setup.light && setup.hotel, JSON.stringify({ mode: setup.mode, programs: setup.progs }));
await page.evaluate(async () => { const T = window.__TC3D, I = T.api('city').island(); T.api('player').teleport(I.light().x + 30, I.light().z + 24, 0); for (let i = 0; i < 40 && !I.ready(); i++) { T.step(16); await new Promise((r) => setTimeout(r, 120)); } }); // הגרסה הקרובה בנויה
await page.evaluate(() => window.__TC3D.input.hold('up'));

// ---------- נכנסים ויוצאים בהליכה ----------
const loops = await page.evaluate(async ({ n, d, top }) => {
  const T = window.__TC3D, L = T.api('city').island().light(), P = T.api('player'), out = [];
  const f = (o, k) => [o.x + Math.sin(o.heading) * k, o.z - Math.cos(o.heading) * k];
  for (let i = 0; i < n; i++) {
    const r = {};
    await window.W.walk(f(d, 3.6), f(d, -1), 8, () => L.mode !== 'idle');
    r.enter = L.mode === 'climb'; r.open = +L.open.toFixed(2);
    let t = 0; while (L.mode !== 'idle' && t < 8) { T.step(9); t += 0.15; }
    r.tUp = +t.toFixed(1); T.step(2); const p = P.position();
    r.up = L.up; r.y = +p.y.toFixed(2); r.dist = +Math.hypot(p.x - top.x, p.z - top.z).toFixed(2); r.ctl = P.controlEnabled(); r.hid = P.hidden();
    // ממשיכים ללכת קדימה — נעצרים במעקה ולא נופלים
    for (let k = 0; k < 8; k++) T.step(18); const q = P.position(); r.rail = +Math.hypot(q.x - L.x, q.z - L.z).toFixed(2); r.railY = +q.y.toFixed(2); r.stay = L.up && L.mode === 'idle';
    // חזרה אל הפתח: מסתובבים במקום והולכים פנימה
    P.teleport(q.x, q.z, top.heading + Math.PI); t = 0; while (L.mode === 'idle' && t < 6) { T.step(9); t += 0.15; }
    r.down = L.mode === 'descend'; t = 0; while (L.mode !== 'idle' && t < 8) { T.step(9); t += 0.15; }
    r.tDown = +t.toFixed(1); T.step(1); const e = P.position(); r.outY = +e.y.toFixed(2); r.outD = +Math.hypot(e.x - d.x, e.z - d.z).toFixed(2);
    for (let k = 0; k < 5; k++) T.step(18); r.again = L.mode === 'idle' && !L.up; r.ground = +P.position().y.toFixed(2);
    out.push(r);
  }
  return out;
}, { n: LOOPS, d: setup.door, top: setup.top, deckY: setup.deckY });
console.log('  מחזור ראשון:', JSON.stringify(loops[0]));
const all = (f) => loops.every(f);
ok(`נכנסים בהליכה ${LOOPS} פעמים ברצף, והדלת כבר פתוחה`, all((r) => r.enter && r.open > 0.6), JSON.stringify(loops[0]));
ok("העלייה עד 3.1 שנ', ומגיעים למרפסת 1.2 מ' מחוץ לפתח", all((r) => r.up && r.tUp <= 3.3 && Math.abs(r.y - setup.deckY) < 0.1 && r.dist > 0.9 && r.dist < 1.6 && r.ctl && !r.hid), loops.map((r) => r.y + '/' + r.dist).join(' '));
ok('הליכה קדימה נעצרת במעקה, בלי ליפול', all((r) => r.stay && r.rail < 6 && Math.abs(r.railY - setup.deckY) < 0.1), loops.map((r) => r.rail).join(' '));
ok('דרך הפתח של בית הפנס — יורדים, ויוצאים מחוץ לדלת על הקרקע', all((r) => r.down && r.tDown <= 2 && r.outD > 0.9 && r.outD < 1.8 && r.outY < 3), loops.map((r) => r.outY + '/' + r.outD).join(' '));
ok('בלי להיזרק חזרה פנימה', all((r) => r.again && r.ground < 3));

// סביב המרפסת, קפיצה ליד המעקה, ודילוג במקש
const around = await page.evaluate(async ({ d, top }) => {
  const T = window.__TC3D, L = T.api('city').island().light(), P = T.api('player');
  const f = (o, k) => [o.x + Math.sin(o.heading) * k, o.z - Math.cos(o.heading) * k];
  await window.W.walk(f(d, 3.6), f(d, -1), 8, () => L.mode !== 'idle'); for (let k = 0; k < 14; k++) T.step(18);
  let lo = 1e9, n = 0; const a0 = Math.atan2(top.z - L.z, top.x - L.x);
  for (let i = 0; i <= 24; i++) { const a = a0 + 0.35 + (i / 24) * 5.6, b = a + 0.24, r = 4.4; const w = await window.W.walk([L.x + Math.cos(a) * r, L.z + Math.sin(a) * r], [L.x + Math.cos(b) * r, L.z + Math.sin(b) * r], 4); lo = Math.min(lo, w.minY); if (w.left < 0.7 && L.up) n++; }
  return { lo, n, up: L.up };
}, { d: setup.door, top: setup.top, deckY: setup.deckY });
ok('הולכים סביב כל המרפסת', around.n === 25 && around.up && around.lo > setup.deckY - 0.1, JSON.stringify(around));
await page.evaluate(() => window.__TC3D.input.release('up'));
if (SHOTS) await page.setViewportSize({ width: 960, height: 540 });
if (SHOTS) for (const [n, tod] of [['balcony_day', 12], ['balcony_night', 21]]) { await page.evaluate(({ t, top }) => { const T = window.__TC3D; T.setTime(t); T.api('player').teleport(top.x + Math.sin(top.heading) * 1.4, top.z - Math.cos(top.heading) * 1.4, top.heading - 0.5); T.step(20); T.step(20); }, { t: tod, top: setup.top }); await page.screenshot({ path: path.join(SHOTS, n + '.png') }); }
await page.setViewportSize({ width: 256, height: 144 });
await page.evaluate(() => { const T = window.__TC3D; T.setTime(12); const I = T.api('city').island(); T.api('player').teleport(I.light().x + 60, I.light().z - 5, 0); T.step(30); });
// דרך האוטו לא נכנסים; קפיצה במפה אל הסף לא מכניסה
const jump = await page.evaluate((d) => { const T = window.__TC3D, L = T.api('city').island().light(), P = T.api('player'); P.teleport(d.x + Math.sin(d.heading) * 0.4, d.z - Math.cos(d.heading) * 0.4, d.heading + Math.PI); T.step(30); return { mode: L.mode, up: L.up }; }, setup.door);
ok('קפיצה במפה אל ליד הדלת לא מכניסה', jump.mode === 'idle' && !jump.up);

// ---------- הולכים על כל מה שנראה הליך ----------
const { WALKS } = await import('../../src/systems/city/island/resort.js');
await page.evaluate(() => window.__TC3D.input.hold('up'));
const path2 = async (name, pts, minY, tol = 0.8) => {
  let worst = 0, lo = 1e9; const bad = [];
  for (const L of [pts, pts.slice().reverse()]) for (let i = 0; i + 1 < L.length; i++) { const r = await page.evaluate(({ a, b }) => window.W.walk(a, b, 70), { a: L[i], b: L[i + 1] }); worst = Math.max(worst, r.left); lo = Math.min(lo, r.minY); if (r.left > tol) bad.push(`${i}: נשאר ${r.left} y ${r.y}`); }
  ok(name + ' — הלוך ושוב', worst <= tol && lo > minY, `שארית ${worst} · הכי נמוך ${lo} ${bad.join(' | ')}`);
};
for (let i = 0; i < 3; i++) await path2(`מרינה: רציף ${i + 1} מהיבשה עד הקצה`, WALKS.piers[i], 0.6);
await path2('מרינה: זרוע', WALKS.arm, 0.6); await path2('מרינה: הרציף היבש לכל אורכו', WALKS.quay, 2.4);
await path2('המלון: משטח הבריכה עד קצה הלגונה', WALKS.pool, 2.4); await path2('המלון: לאורך הבריכה', WALKS.pool2, 2.4);
const hd = await page.evaluate(() => { const d = window.__TC3D.api('city').island().hotelDoor, k = Math.hypot(...d.out); return [[d.at[0] + (d.out[0] / k) * 9, d.at[1] + (d.out[1] / k) * 9], [d.at[0] + (d.out[0] / k) * 0.9, d.at[1] + (d.out[1] / k) * 0.9]]; });
await path2('המלון: מהמזרקה עד הדלת הראשית', hd, 2.4);
const br = await page.evaluate(() => { const D = window.__TC3D.api('city').island().deck, a = D.at(D.L * 0.2), b = D.at(D.L * 0.3), l = 9.7; return [[a.x - a.tz * l, a.z + a.tx * l], [b.x - b.tz * l, b.z + b.tx * l]]; });
await path2('הגשר האדום: המדרכה, דרך המגדל', br, 8, 1.6);
await page.evaluate(() => window.__TC3D.input.release('up'));

// ---------- האלומה בלילה ----------
const beam = await page.evaluate(() => { const T = window.__TC3D, L = T.api('city').island().light(); T.api('missions').setFlag && T.api('missions').setFlag('lighthouse_lit', true); T.setTime(12); T.step(70); const day = L.on; T.setTime(22); T.step(70); const a = L.angle; T.step(30); return { day, on: L.on, turn: +(L.angle - a).toFixed(3), y: L.y }; });
ok('האלומה: כבויה ביום, דולקת ומסתובבת בלילה (בלי המשימה של המגדלור)', !beam.day && beam.on && beam.turn > 0.1, JSON.stringify(beam));
if (SHOTS) { // מהטיילת, ב-low, ברגע שהאלומה פרושה לרוחב
  await page.setViewportSize({ width: 960, height: 540 });
  await page.evaluate(() => { const T = window.__TC3D, L = T.api('city').island().light(), c = [902, 4.2, 1420], d = [L.x - c[0], L.z - c[2]], n = Math.hypot(...d); T.api('player').teleport(930, 1460, 0); T.api('render').setCameraOverride({ x: c[0], y: c[1], z: c[2], lx: L.x, ly: 40, lz: L.z, fov: 55 }); for (let i = 0; i < 120; i++) { T.step(4); if (Math.abs(Math.cos(L.angle) * d[0] + Math.sin(L.angle) * d[1]) / n < 0.35) break; } });
  await page.screenshot({ path: path.join(SHOTS, 'beam_prom.png') });
}
ok('בלי שגיאות', errs.length === 0, [...new Set(errs)].slice(0, 4).join(' | '));
console.log(fails ? `נכשלו ${fails}` : 'הכול עבר');
await browser.close(); await server.close();
process.exit(fails ? 1 : 0);
