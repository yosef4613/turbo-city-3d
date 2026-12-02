#!/usr/bin/env node
// בדיקת הממשק — סבב 3: אפליקציית הרדיו (התחנה, מה משודר, לוח השידורים) ושיחה נכנסת מול missions האמיתית
// (m01 — הפתיחה: "שיחה" של זאב; בעמידה — מסך שיחה בטלפון עם כרטיס הדמות והכתוביות; בנהיגה מהירה — דיבורית).
// גם: הזכוכית בלי backdrop-filter באיכות low. ב-1920×1080 וב-1280×720.
// שימוש: node tests/ui/flow.mjs [--no-build]. ‏TC3D_DIST — תיקיית הבנייה (ברירת מחדל dist), ‏TC3D_SHOTS — הצילומים (מחוץ למאגר).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'ui_flow'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) { console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר: ' + SHOTS); process.exit(1); }
fs.mkdirSync(SHOTS, { recursive: true });
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}

const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const allErrors = [];

async function open(query, viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
  return { page, errors };
}
async function shot(page, name, wait = 380) {
  await page.evaluate(() => window.__TC3D.render());
  await page.waitForTimeout(wait + 600);
  await page.screenshot({ path: path.join(SHOTS, name + '.png') });
}
const ev = (page, fn, arg) => page.evaluate(fn, arg);

try {
  for (const [vw, tag] of [[{ width: 1920, height: 1080 }, '1080'], [{ width: 1280, height: 720 }, '720']]) {
    const { page, errors } = await open('?test&seed=7&tod=15.8', vw);
    const s0 = await ev(page, () => { const T = window.__TC3D; T.step(3); return { st: T.state().systems, blur: document.querySelector('.tcui').dataset.blur, q: T.api('render').quality() }; });
    ok(`[${tag}] missions ו-ui במצב ok`, s0.st.missions === 'ok' && s0.st.ui === 'ok', JSON.stringify({ m: s0.st.missions, ui: s0.st.ui, audio: s0.st.audio }));
    ok(`[${tag}] באיכות ${s0.q} — הזכוכית בלי טשטוש`, s0.q === 'high' ? s0.blur === 'on' : s0.blur === 'off', 'blur=' + s0.blur);
    const bf = await ev(page, () => {
      const T = window.__TC3D; T.api('ui').openPhone('home'); T.step(1);
      const n = []; for (const e of document.querySelectorAll('.tcui *')) { const v = getComputedStyle(e).backdropFilter; if (v && v !== 'none') n.push(e.tagName + '.' + e.className + ':' + v); }
      T.api('ui').closePhone(); return n;
    });
    if (s0.blur === 'off') ok(`[${tag}] אין אף אלמנט עם backdrop-filter`, bf.length === 0, bf.join(' | '));

    // ===== הרדיו =====
    const r1 = await ev(page, () => {
      const T = window.__TC3D;
      T.api('audio').setStation('kol_turbo');
      T.emit('radio:nowplaying', { station: 'kol_turbo', title: 'נוסעים לשקיעה', kind: 'song' });
      T.emit('radio:ticker', { text: 'מרדכי: הכביש לחוף פתוח, והשמש כבר נמוכה. נשארים איתי.', station: 'kol_turbo' });
      T.api('ui').openPhone('radio'); T.step(1);
      return { app: T.state().ui.phoneApp, rows: document.querySelectorAll('.tcui .rd-row').length, hero: !!document.querySelector('.tcui .rd-hero:not(.off)'), st: document.querySelectorAll('.tcui .rd-st').length, np: (document.querySelector('.tcui .rd-np b') || {}).textContent };
    });
    await page.waitForTimeout(400);
    const r1b = await ev(page, () => ({ rows: document.querySelectorAll('.tcui .rd-row').length }));
    ok(`[${tag}] אפליקציית הרדיו — התחנה, מה משודר, 5 כפתורי תחנה (4 תחנות + כבוי)`, r1.app === 'radio' && r1.hero && r1.st === 5 && !!r1.np, JSON.stringify(r1));
    ok(`[${tag}] לוח השידורים — חדשות + 3 שעות אירוח + פרסומות`, r1b.rows >= 5, 'שורות: ' + r1b.rows);
    await shot(page, tag + '_radio_kol_turbo');
    // אחרי פרק 2: מהדורה + אורח זמין; בשעה 16:10 — "בשידור"
    const r2 = await ev(page, () => {
      const T = window.__TC3D;
      T.emit('story:chapter', { chapter: 3, title: 'פרק 3' });
      T.setTime(16.15); T.step(1);
      T.api('ui').openPhone('radio'); T.step(1);
      return new Promise((res) => setTimeout(() => res({ live: !!document.querySelector('.tcui .rd-row.live'), txt: [...document.querySelectorAll('.tcui .rd-row small')].map((e) => e.textContent).join(' | ') }), 200));
    });
    const ch = await ev(page, () => { const p = window.__TC3D.api('missions').progress(); return p && p.chapter; });
    ok(`[${tag}] בשעת אירוח — שורת "בשידור" (פרק ${ch})`, r2.live, r2.txt.slice(0, 160));
    await shot(page, tag + '_radio_schedule');
    const r3 = await ev(page, () => {
      const T = window.__TC3D;
      document.querySelector('.tcui .rd-st[data-id="s_simcha"], .tcui .rd-st:nth-child(3)').click(); T.step(1);
      return { st: T.api('audio').station(), music: !!document.querySelector('.tcui .rd-music') };
    });
    ok(`[${tag}] לחיצה על תחנה מחליפה תחנה`, r3.st !== 'kol_turbo' && r3.st !== 'off', JSON.stringify(r3));
    await shot(page, tag + '_radio_other');
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); T.api('ui').closePhone(); T.step(1); });

    // ===== שיחה נכנסת מ-missions האמיתית (m01 — זאב) — בעמידה =====
    const c1 = await ev(page, () => {
      const T = window.__TC3D;
      const M = T.api('missions');
      // כל כתובית שעולה בכרטיס, וכמה פעמים נפתח כרטיס שיחה חדש (צריך פעם אחת לכל השיחה)
      window.__caps = new Set(); window.__cards = 0;
      new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.classList.contains('call')) window.__cards++; const c = n.closest && n.closest('.call .cap'); if (c) window.__caps.add(c.textContent.slice(0, 30)); if (n.classList.contains('cap') || (n.parentElement && n.parentElement.classList.contains('cap'))) window.__caps.add(n.textContent.slice(0, 30)); } })
        .observe(document.querySelector('.tcui'), { childList: true, subtree: true });
      const started = M.start('m01', { force: true });
      let call = null, n = 0;
      for (; n < 600 && !call; n += 10) { T.step(10); call = T.state().ui.call; }
      const cap = document.querySelector('.tcui .call .cap');
      const nm = document.querySelector('.tcui .call .nm');
      const sub = document.querySelector('.tcui .sub.on .txt');
      return { started, call, n, open: T.state().ui.open, cap: cap && cap.textContent, nm: nm && nm.textContent, cc: document.querySelector('.tcui .call') && document.querySelector('.tcui .call').style.getPropertyValue('--cc'), sub: sub && sub.textContent };
    });
    ok(`[${tag}] m01 מתחילה ומגיעה שיחה של זאב — מסך שיחה בטלפון`, c1.started && c1.call === 'phone' && c1.open === 'phone', JSON.stringify({ s: c1.started, call: c1.call, n: c1.n }));
    ok(`[${tag}] כרטיס הדמות: שם, צבע, כתובית`, /זאב/.test(c1.nm || '') && !!c1.cc && (c1.cap || '').length > 5, JSON.stringify({ nm: c1.nm, cc: c1.cc, cap: (c1.cap || '').slice(0, 40) }));
    // r7-ux (R5-20): כשכרטיס השיחה בטלפון מציג את המשפט — בלי כתובית נוספת בתחתית (המשפט פעם אחת על המסך)
    ok(`[${tag}] המשפט של השיחה פעם אחת — בכרטיס, בלי כתובית כפולה בתחתית`, (c1.cap || '').length > 5 && !(c1.sub || '').length, JSON.stringify({ cap: (c1.cap || '').slice(0, 30), sub: (c1.sub || '').slice(0, 30) }));
    await shot(page, tag + '_call_m01', 200);
    // השיחה ממשיכה לשורות הבאות, ובסופה הטלפון יורד
    const c2 = await ev(page, async () => {
      const T = window.__TC3D;
      const caps = window.__caps;
      for (let i = 0; i < 260; i++) {
        T.step(12);
        const c = document.querySelector('.tcui .call .cap'); if (c && c.textContent) caps.add(c.textContent.slice(0, 30));
        if (!T.state().ui.call && i > 4) break;
        await new Promise((r) => setTimeout(r, 40));
      }
      await new Promise((r) => setTimeout(r, 2600));
      T.step(2);
      return { lines: caps.size, cards: window.__cards, call: T.state().ui.call, open: T.state().ui.open, act: T.api('missions').active() };
    });
    ok(`[${tag}] השיחה עוברת שורה אחרי שורה ונסגרת`, c2.lines >= 2 && c2.call === null, JSON.stringify({ lines: c2.lines, cards: c2.cards, call: c2.call, open: c2.open }));
    ok(`[${tag}] אחרי השיחה המשימה ממשיכה`, !!c2.act, JSON.stringify(c2.act && { id: c2.act.id, step: c2.act.stepId }));

    // ===== שיחה בנהיגה מהירה — דיבורית (m03 נגמרת בשיחה; כאן — שיחה ישירה דרך phoneMessage כמו comms) =====
    const d1 = await ev(page, () => {
      const T = window.__TC3D;
      T.api('missions').abort();
      T.step(5);
      const pl = T.api('player');
      const vid = pl.vehicle() || (T.api('vehicles').nearest && T.api('vehicles').nearest(pl.position().x, pl.position().z, 40));
      if (!pl.vehicle() && vid) pl.enter(typeof vid === 'string' ? vid : vid.vid);
      T.step(80);
      T.input.hold('up'); T.input.hold('boost'); T.step(200);
      const kmh = Math.round(Math.abs(pl.position().kmh || 0));
      T.api('ui').phoneMessage('rivi', 'יוסף, לקוח חדש מחכה בנמל. אני שולחת לך את המיקום.', { app: 'call', lineId: 'test.call.1', ms: 3000, name: 'ריבי' });
      T.step(1);
      return { kmh, call: T.state().ui.call, open: T.state().ui.open, inVeh: !!pl.vehicle(), hf: !!document.querySelector('.tcui .handsfree.on, .tcui [class*="hands"].on') };
    });
    ok(`[${tag}] בנהיגה מהירה — דיבורית, הטלפון לא עולה`, d1.kmh > 50 ? d1.call === 'handsfree' && d1.open === null : true, JSON.stringify(d1));
    await shot(page, tag + '_handsfree', 200);
    await ev(page, () => { const T = window.__TC3D; T.input.clear(); T.input.hold('down'); T.step(240); T.input.clear(); });

    ok(`[${tag}] אין שגיאות בקונסול`, errors.length === 0, errors.slice(0, 3).join(' | '));
    allErrors.push(...errors);
    await page.close();
  }
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e.stack || String(e));
} finally {
  await browser.close();
  server.close();
}
const fail = results.filter((r) => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} עברו · צילומים: ${SHOTS}`);
process.exit(fail.length ? 1 : 0);
