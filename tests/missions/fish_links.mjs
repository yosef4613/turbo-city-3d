// הדיג בסיפור — החיבורים שהם רשות: m19 (מה ראו מהמזח), m23 (הארגז לאי, והדגים מהצידנית), ושיחות הלילה של נחום.
// שימוש: node tests/missions/fish_links.mjs --dist=<בנייה> [--shots=<תיקייה>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const SHOTS = opt('shots', null); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const s = await serve(opt('dist', process.env.TC3D_DIST || 'dist'), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
async function open() {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text()); });
  await p.goto(s.url + '?test&nosave&nomenu&quality=low&tod=21');
  await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
  await p.addScriptTag({ content: fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'solver.js'), 'utf8') });
  await p.evaluate(() => {
    const T = window.__TC3D; T.api('traffic').setDensity(0); try { T.api('police').setEnabled(false); } catch { /* */ }
    window.__fishN = (n) => { const F = T.api('fishing'); for (let i = 0; i < n; i++) F.land(F.engine().catchFish({ rod: 'rod-l1', bait: 'bait-bread', water: 'shore', zone: 'pier', easy: true }, Math.random), { water: 'shore' }); };
    window.__msg = []; const U = T.api('ui');
    for (const k of ['message', 'subtitle', 'toast', 'notify', 'choice']) { const f = U[k]; if (typeof f === 'function') U[k] = function (...a) { window.__msg.push(k + ': ' + a.map((x) => (typeof x === 'string' ? x : x && x.text ? x.text : '')).join(' ')); return f.apply(this, a); }; }
    window.__find = (t) => window.__msg.some((m) => m.includes(t)) || T.events(200).some((e) => JSON.stringify(e.payload || '').includes(t)) || (document.body.innerText || '').includes(t);
  });
  return p;
}
const shot = async (p, n) => { if (SHOTS) { await p.evaluate(() => { window.__TC3D.render(); }); await p.screenshot({ path: `${SHOTS}/${n}.jpg`, type: 'jpeg', quality: 85 }); } };
try {
  for (const night of [true, false]) {
    const p = await open();
    const r = await p.evaluate((night) => {
      const T = window.__TC3D, M = T.api('missions'); if (night) { window.__fishN(1); T.step(5); }
      M.start('m19', { force: true, from: 0 }); let seen = false; for (let i = 0; i < 60 * 40 && !seen; i += 30) { T.step(30); seen = window.__find('סירה של מגה־מוטורס'); }
      return { seen, a: M.active() && M.active().stepId, flag: !!M.flag('fish_night') };
    }, night);
    ok(night ? 'm19: מי שדג בלילה שומע מנחום על הסירה' : 'm19: מי שלא דג — לא שומע', r.seen === night && r.flag === night, JSON.stringify(r));
    ok('m19: בלי שגיאות', !p.errs.length, p.errs.slice(0, 2).join(' | ')); await p.close();
  }
  for (const [n, yes] of [[3, true], [0, false]]) {
    const p = await open();
    const r = await p.evaluate(async (n) => {
      const T = window.__TC3D, M = T.api('missions'), F = T.api('fishing'), V = T.api('vehicles'), out = {}; window.__fishN(n);
      const st = await (await fetch('./data/story/missions_ch5.json')).json(), k = st.missions.find((m) => m.id === 'm23').steps.findIndex((q) => q.id === 'm23.s2');
      M.start('m23', { force: true, from: k }); T.step(120);
      { const P = T.api('player'); for (let i = 0; i < 6; i++) { const a = M.active(), v = a && a.needVid && V.get(a.needVid); if (!v) break; if (P.vehicle() && P.vehicle() !== v.id) P.exit(true); P.teleport(v.x, v.z, 0); T.step(1); P.enter(v.id, true); T.step(60); } out.boat = !!P.vehicle(); }
      let c = null; const find = () => { c = null; T.api('render').scene().traverse((o) => { if (o.name === 'm23-fish-crate') c = o; }); return c; };
      for (let i = 0; i < 40 && !find(); i++) { T.step(30); await new Promise((q) => setTimeout(q, 20)); }
      out.crate = !!c; for (let i = 0; i < 60 * 25 && !window.__find('ארגז דגים'); i += 30) T.step(30); out.said = window.__find('ארגז דגים');
      return out;
    }, n);
    ok(`m23 (${n} דגים): הארגז של נסים על הסיפון, ונחום מספר`, r.crate && r.said, JSON.stringify(r));
    if (n) await shot(p, 'm23_crate');
    const q = await p.evaluate(async () => {
      const T = window.__TC3D, M = T.api('missions'), F = T.api('fishing'), E = T.api('economy'), out = { creel0: F.creel().length, quote: F.quote(1) }; window.__msg.length = 0;
      const st = await (await fetch('./data/story/missions_ch5.json')).json(), k = st.missions.find((m) => m.id === 'm23').steps.findIndex((z) => z.id === 'm23.s3');
      { const P = T.api('player'); if (P.vehicle()) P.exit(true); } M.start('m23', { force: true, from: k }); for (let i = 0; i < 40; i++) { T.step(15); await new Promise((z) => setTimeout(z, 10)); }
      out.took = window.__find('לקחו את הארגז'); out.asked = window.__msg.some((m) => /^choice: story:fish23/.test(m)); out.m0 = E.money();
      if (out.asked) { dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Digit1', key: '1', bubbles: true })); T.step(60); }
      out.creel = F.creel().length; out.paid = E.money() - out.m0; return out;
    });
    ok(yes ? 'm23: שואלים, והדגים נמסרים תמורת המחיר המלא ועוד 150' : 'm23: בלי דגים — לא שואלים', yes ? q.took && q.asked && q.creel === 0 && q.paid === q.quote + 150 : q.took && !q.asked, JSON.stringify(q));
    ok('m23: בלי שגיאות', !p.errs.length, p.errs.slice(0, 2).join(' | ')); await p.close();
  }
  {
    const p = await open();
    const r = await p.evaluate(() => {
      const T = window.__TC3D, M = T.api('missions'), out = {}, wait = (sec, t) => { for (let i = 0; i < sec * 60; i += 60) { T.step(60); if (M.active()) M.abort(); T.setTime(21); if (window.__find(t)) return true; } return false; };
      out.before = wait(70, 'מקום לידי על המזח'); // לפני m12 — לא מתקשר
      for (let n = 1; n <= 12; n++) { const id = 'm' + String(n).padStart(2, '0'); M.start(id, { force: true }); T.step(3); if (M.active()) M.complete(); T.step(3); if (M.active()) M.abort(); }
      T.api('render').setWeather('clear', 0); out.call = wait(420, 'מקום לידי על המזח'); out.flag = !!M.flag('fish_call_3');
      return out;
    });
    ok('שיחת לילה: לא לפני m12, ופעם אחת אחריה', !r.before && r.flag, JSON.stringify(r));
    ok('שיחות: בלי שגיאות', !p.errs.length, p.errs.slice(0, 2).join(' | ')); await p.close();
  }
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message.slice(0, 300)); }
await b.close();
console.log(bad ? `${bad} נכשלו` : 'הכול עבר');
process.exit(bad ? 1 : 0);
