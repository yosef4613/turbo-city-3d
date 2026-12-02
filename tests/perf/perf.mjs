#!/usr/bin/env node
// בדיקת היציבות והביצועים (סבב 3): צריך dist בנוי (npm run build). שימוש: node tests/perf/perf.mjs [--long]
// 1) node: הבקר של האיכות האוטומטית (autoq.js) — יורד ברזולוציה ואז ברמה, עולה בזהירות, חוזר מרמה שנכשלה.
// 2) דפדפן: ההגדרה quality='auto' (ברירת מחדל + הגירה מ-'high'), הבקר מחובר (?aq), כרטיס משולב מתחיל ב-low.
// 3) אובדן הקשר WebGL בכפייה (WEBGL_lose_context) ושחזור: התמונה חוזרת (לא שחורה), אין שגיאות, המערכות תקינות.
// 4) זיכרון: סיור מצלמה בכל העיר פעמיים — מספר הגיאומטריות/טקסטורות לא גדל בסיבוב השני (שחרור אריחים ופירוט).
// 5) מצב אבחון ?diag: הלוח עולה, בדיקת ביצועים קצרה (&benchsec) נותנת טבלה ל-6 ריצות, הדוח נשמר ונקרא ב-?diag&last;
//    בלולאה האמיתית — פיצול CPU/GPU לפריים (סבב 3, מהירות שלב 2).
// צילומים: TC3D_SHOTS או <scratchpad>/shots/r3/perf.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { createAutoQuality, AQ } from '../../src/systems/render/autoq.js';
import { createSettings } from '../../src/core/settings.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'perf'));
fs.mkdirSync(SHOTS, { recursive: true });
const LONG = process.argv.includes('--long');
// --only=3,4 — רק הסעיפים האלה בדפדפן · TC3D_DIST — בנייה אחרת (השוואה לגרסה הקודמת)
const ONLY = ((process.argv.find((a) => a.startsWith('--only=')) || '').slice(7)).split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(String(n));
const results = [];
const ok = (name, cond, info = '') => {
  results.push({ name, pass: !!cond });
  console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`);
};

// ---------- 1) הבקר ----------
{
  const feedFps = (aq, fps, sec) => { const out = []; for (let t = 0; t < sec; t += 1 / fps) { const r = aq.feed(1 / fps); if (r) out.push(r); } return out; };
  const a = createAutoQuality({ start: 'medium' });
  const d1 = feedFps(a, 30, 40);
  // r6-gpu: הבקר לפי זמן הפריים (יעד 22 מ"ש) יורד בצעדים יחסיים; 30 fps קבועים שלא תלויים ברזולוציה — הירידה "לא עוזרת"
  // (צוואר CPU) ולכן גם הרמה יורדת. העיקר: קודם רזולוציה, ורק אחריה רמה
  const iLvl = d1.findIndex((r) => r.level === 'low');
  ok('איטי: קודם רזולוציה, אחר כך רמה', iLvl > 0 && d1[0].scale < 1 && !d1[0].level && d1.slice(0, iLvl).every((r) => r.scale >= 0.7), JSON.stringify(d1));
  const b = createAutoQuality({ start: 'medium', scale: 0.7 });
  const u1 = feedFps(b, 60, 80);
  ok('מהיר: רזולוציה עולה עד 1 ואז רמה (על תנאי)', u1.some((r) => r.scale === 1) && u1.some((r) => r.level === 'high'), JSON.stringify(u1));
  const c = createAutoQuality({ start: 'medium' });
  feedFps(c, 60, 12 + AQ.SETTLE + (AQ.GRACE || 0));
  ok('עלייה ל-high אחרי 10 שנ׳ מלאות', c.level === 'high', c.level);
  const rv = feedFps(c, 30, 6);
  ok('רמה שנכשלה בתקופת הניסיון — חוזרים מיד', rv.length && rv[0].level === 'medium' && c.blocked().includes('high'), JSON.stringify(rv));
  feedFps(c, 60, 30);
  ok('הרמה שנכשלה חסומה (בלי ריצוד)', c.level === 'medium', c.level);
  const n = createAutoQuality({ start: 'low', scale: 0.8, minScale: 0.6 });
  const w = feedFps(n, 40, 30);
  ok('משולש חלש (40 fps): עד רזולוציה 60%, לא מתחת ל-low', n.level === 'low' && n.scale === 0.6, JSON.stringify(w));
  // חירום (סבב 4, m01 אצל הבעלים: 6–8 fps): מתחת ל-30 — תוך 2 שנ׳ ל-low ב-50%, גם מ-medium וגם בפריימים של 300 מ"ש
  const timed = (aq, fps, sec) => { let t = 0; for (; t < sec; t += 1 / fps) { const r = aq.feed(1 / fps); if (r) return { t: Math.round(t * 10) / 10, r }; } return null; };
  // r6-gpu: אחרי GRACE שניות בהתחלה (הפריים הראשון אחרי הטעינה), ולרצפה — לא מתחתיה (R5-04: max(EM_SCALE, minScale))
  const G = AQ.GRACE || 0;
  const e1 = timed(createAutoQuality({ start: 'medium' }), 8, 6 + G);
  ok('חירום: medium ב-8 fps → low ברצפה תוך 2 שנ׳ (אחרי ההתחלה)', e1 && e1.t <= 2 + G && e1.r.level === 'low' && e1.r.scale === Math.max(AQ.EM_SCALE, AQ.MIN_SCALE), JSON.stringify(e1));
  const e2 = timed(createAutoQuality({ start: 'low', scale: 0.8, minScale: 0.6 }), 3, 6 + G);
  ok('חירום: 3 fps (פריימים של 333 מ"ש נספרים) → הרצפה (60%) תוך 2 שנ׳', e2 && e2.t <= 2 + G && e2.r.scale === 0.6, JSON.stringify(e2));
  const e3 = createAutoQuality({ start: 'medium' });
  const e3r = feedFps(e3, 30, 6);
  ok('30 fps בדיוק — לא חירום (הירידה הרגילה)', !e3.history().some((h) => h.what === 'emergency'), JSON.stringify(e3r));
  const e4 = createAutoQuality({ start: 'low', scale: 0.8, minScale: 0.6 });
  feedFps(e4, 8, 3 + G);
  const e4r = feedFps(e4, 60, 30);
  ok('אחרי חירום — הרזולוציה חוזרת לעלות בקצב מלא', e4.scale > 0.6 && e4.level === 'low', JSON.stringify(e4r));
  const s = createAutoQuality({ start: 'medium' });
  let changes = 0;
  for (let i = 0; i < 600; i++) { if (s.feed(i % 50 === 0 ? 0.4 : 1 / 60)) changes++; }
  ok('פריימים ארוכים בודדים (לשונית, השהיה) — לא מורידים איכות', s.level !== 'low' && s.scale === 1, `${changes} שינויים, ${s.level}`);
}

// הגירת ההגדרות: 'high' שנשמר כברירת המחדל הישנה → 'auto'; בחירה אחרת נשמרת; גרסה 2 לא נוגעים
{
  const mk = (stored) => { const st = { v: stored, get: () => st.v, set: (k, v) => { st.v = v; } }; return createSettings(st, { emit() {} }); };
  ok('הגירה: high ישן → auto', mk({ quality: 'high', volumeMaster: 0.5 }).get('quality') === 'auto');
  ok('הגירה לגרסה 3: כל איכות ידנית ישנה → auto (פעם אחת)', mk({ quality: 'medium', settingsVersion: 2 }).get('quality') === 'auto' && mk({ quality: 'low' }).get('quality') === 'auto');
  ok('גרסה 3: בחירה מפורשת נשמרת', mk({ quality: 'high', settingsVersion: 3 }).get('quality') === 'high' && mk({ quality: 'low', settingsVersion: 3 }).get('quality') === 'low');
  ok('בלי הגדרות שמורות: auto', mk(null).get('quality') === 'auto');
}

// ---------- דפדפן ----------
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: (process.env.TC3D_GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']) });
async function open(query, viewport = { width: 480, height: 270 }, init = null, context = null) {
  const page = context ? await context.newPage() : await browser.newPage({ viewport });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  if (init) await page.addInitScript(init);
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
  return { page, errors };
}
// בהירות ממוצעת של 9 נקודות במסך (מיד אחרי ציור)
const BRIGHT = () => {
  const T = window.__TC3D; const gl = T.api('render').renderer().getContext();
  T.render();
  const px = new Uint8Array(4); let sum = 0;
  for (let i = 0; i < 9; i++) {
    gl.readPixels(Math.floor(gl.drawingBufferWidth * (0.2 + 0.3 * (i % 3))), Math.floor(gl.drawingBufferHeight * (0.2 + 0.3 * Math.floor(i / 3))), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    sum += px[0] + px[1] + px[2];
  }
  return sum / 27;
};

try {
  // ---------- 2) ההגדרה והבקר ----------
  if (want(2)) {
    const { page, errors } = await open('?test&rstill&tod=12');
    const r = await page.evaluate(() => {
      const T = window.__TC3D; const R = T.api('render');
      return { setting: T.settings.get('quality'), q: R.quality(), snap: T.state().render };
    });
    ok('ברירת המחדל של ההגדרה — auto', r.setting === 'auto', r.setting);
    ok('GPU בתוכנה: low בחצי רזולוציה (כמו קודם)', r.q === 'low' && r.snap.pixelRatio === 0.5, JSON.stringify({ q: r.q, pr: r.snap.pixelRatio }));
    ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
  if (want(2)) {
    // r6-gpu: חלון 1280×720 — הרצפה של הרזולוציה (540 שורות → 75%) מתחת להתחלה (80%); בחלון זעיר הרצפה היא 100%
    const { page, errors } = await open('?test&rstill&tod=12&aq&aqfast&rweak=1', { width: 1280, height: 720 });
    const r = await page.evaluate(() => {
      const T = window.__TC3D; const R = T.api('render');
      const s0 = T.state().render;
      const q0 = R.quality();
      // הבקר מקבל dt של צעד (1/60) — כלומר "60 fps": הרזולוציה עולה ל-100%. בכרטיס משולב הרמה נשארת low (maxLevel —
      // ב-medium המעבר הראשי 150–280 קריאות, והניסיון נגמר בירידה או בחירום; סבב 5 של r4-perf45).
      // המצלמה מביטה לשמיים (כמעט בלי ציור) — כדי ש-1800 פריימים ב-SwiftShader ייקחו שניות ולא דקות
      R.setCameraOverride({ x: 2000, y: 400, z: 2000, lx: 2000, ly: 2000, lz: 1990, fov: 30 });
      for (let i = 0; i < 600; i++) T.step(1);
      R.setCameraOverride(null);
      const s1 = T.state().render;
      return { q0, s0: { auto: s0.auto, res: s0.resScale, weak: s0.weak }, q1: R.quality(), s1: { res: s1.resScale, hist: s1.autoHistory } };
    });
    ok('כרטיס משולב (?rweak): האוטומטית מתחילה ב-low, רזולוציה 80%', r.q0 === 'low' && r.s0.auto && r.s0.weak && r.s0.res === 0.8, JSON.stringify(r.s0));
    ok('הבקר מחובר: בקצב מלא — הרזולוציה עולה ל-100%, הרמה נשארת low (כרטיס משולב)', r.s1.res === 1 && r.q1 === 'low', JSON.stringify(r.s1.hist));
    ok('אין שגיאות בקונסול (אוטומטית)', errors.length === 0, errors.slice(0, 3).join(' | '));
    // בחירה מפורשת של המשתמש מכבה את האוטומטית
    const m = await page.evaluate(() => { const T = window.__TC3D; T.settings.set('quality', 'medium'); T.step(2); const s = T.state().render; return { q: T.api('render').quality(), auto: s.auto, res: s.resScale }; });
    ok('בחירה ידנית (medium) — קבועה, בלי אוטומטית', m.q === 'medium' && !m.auto && m.res === 1, JSON.stringify(m));
    const back = await page.evaluate(() => { const T = window.__TC3D; T.settings.set('quality', 'auto'); T.step(2); const s = T.state().render; return { q: T.api('render').quality(), auto: s.auto }; });
    ok('חזרה ל-auto מפעילה שוב את הבקר', back.auto && back.q === 'low', JSON.stringify(back));
    await page.close();
  }

  // ---------- 3) אובדן הקשר ושחזור ----------
  if (want(6)) {
    // חירום במשחק האמיתי (סבב 4, m01 אצל הבעלים: 6–8 fps): לולאה רגילה (&run), כרטיס משולב מדומה (?rweak, ‏?rsoft=0 —
    // SwiftShader כאילו כרטיס אמיתי, בלי חצי הרזולוציה של "GPU בתוכנה"), המסך של הבעלים: 1280×720 ב-dpr 1.5.
    // SwiftShader בגודל הזה רחוק מ-30 fps — כמו HD 620: תוך כמה שניות low ב-50%, והקנבס אף פעם לא מעבר לגודל ה-CSS.
    const ctx6 = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
    const { page, errors } = await open('?test&run&aq&rsoft=0&rweak=1&tod=12', null, null, ctx6);
    const t0 = Date.now();
    const samples = [];
    let hit = null;
    while (Date.now() - t0 < 25000) {
      const s = await page.evaluate(() => { const T = window.__TC3D; const R = T.api('render'); const c = R.renderer().domElement; const st = T.state().render; return { q: R.quality(), res: st.resScale, w: c.width, h: c.height, pr: R.renderer().getPixelRatio(), hist: st.autoHistory }; });
      s.t = Math.round((Date.now() - t0) / 100) / 10;
      samples.push(s);
      if (!hit && s.q === 'low' && s.res <= 0.75 && (s.hist || []).some((h) => h.what === 'emergency')) hit = s;
      if (hit) break;
      await page.waitForTimeout(250);
    }
    const maxW = Math.max(...samples.map((s) => s.w)), maxH = Math.max(...samples.map((s) => s.h));
    // הזמן לפי שעון הבקר (סכום זמני הפריימים, כל פריים עד 0.25 שנ' — כמו בלולאה): ב-HD 620 (‏6–8 fps) זה גם הזמן האמיתי;
    // ב-SwiftShader פריים לוקח יותר מ-0.25 שנ', אז בשעון הקיר זה ארוך יותר
    const em = hit && (hit.hist || []).find((h) => h.what === 'emergency');
    // r6-gpu: אחרי 2 שנ' של התחלה (הפריים הראשון אחרי הטעינה), ולרצפה של 540 שורות (720 שורות CSS → 75%), לא ל-50%.
    // החלטה רק אחרי 3 פריימים בחלון (פריים חריג בודד לא מוריד) — ב-SwiftShader (~1 fps) זה עד 5 שנ'; ב-HD 620 (6–8 fps) — שנייה
    ok('חירום (משחק אמיתי, 1280×720 ‏dpr 1.5, כרטיס חלש): low ברצפה (75%), בלי להגיב לפריים בודד (שעון הבקר ≤ 8 שנ׳)', !!em && em.t <= 8, JSON.stringify({ wall: hit && hit.t, em, last: samples[samples.length - 1] }));
    ok('הקנבס לא גדול מגודל ה-CSS (לא 1920×1080 ולא 2880×1620)', maxW <= 1280 && maxH <= 720, `${maxW}×${maxH}`);
    ok('אין שגיאות בקונסול (חירום)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close(); await ctx6.close();
  }
  if (want(3)) {
    const { page, errors } = await open('?test&rstill&tod=12&rq=medium', { width: 480, height: 270 });
    const view = () => page.evaluate(() => {
      const T = window.__TC3D; const R = T.api('render'); const W = T.api('world');
      const p = W.poi('city_square');
      R.setCameraOverride({ x: p.x - 200, y: W.heightAt(p.x, p.z) + 160, z: p.z + 420, lx: p.x, ly: 20, lz: p.z, fov: 60 });
      T.step(2);
    });
    await view();
    const b0 = await page.evaluate(BRIGHT);
    await page.screenshot({ path: path.join(SHOTS, 'lose_before.png') });
    const lost = await page.evaluate(async () => {
      const T = window.__TC3D; const R = T.api('render');
      window.__ext = R.renderer().getContext().getExtension('WEBGL_lose_context');
      if (!window.__ext) return { skip: true };
      window.__ext.loseContext();
      await new Promise((r) => setTimeout(r, 400));
      T.step(10);
      return { lost: T.state().render.lost, ev: T.events(50).some((e) => e.type === 'render:context-lost'), st: T.statuses() };
    });
    if (lost.skip) ok('אין WEBGL_lose_context (דילוג)', true);
    else {
      ok('אובדן: render:context-lost, המשחק ממשיך (הסימולציה רצה, אין מעבר לגיבוי)', lost.lost && lost.ev && Object.values(lost.st).every((s) => s === 'ok' || s === 'stub'), JSON.stringify(lost));
      await page.evaluate(() => window.__ext.restoreContext());
      await page.waitForFunction(() => !window.__TC3D.state().render.lost, null, { timeout: 20000 });
      await page.evaluate(() => window.__TC3D.step(30));
      await view();
      const b1 = await page.evaluate(BRIGHT);
      const after = await page.evaluate(() => { const T = window.__TC3D; const s = T.state(); return { st: T.statuses(), restored: s.render.restoredCount, calls: s.render.calls, post: s.render.post, env: s.render.env, trees: s.world.treesFar + s.world.treesMid + s.world.treesNear }; });
      await page.screenshot({ path: path.join(SHOTS, 'lose_after.png') });
      ok('שחזור: חוזרים לצייר עם postfx, מפת סביבה, עצים', after.restored === 1 && after.calls > 0 && after.post && after.env && after.trees > 0, JSON.stringify(after));
      ok('שחזור: התמונה לא שחורה (בהירות דומה לפני)', b1 > 10 && b1 > b0 * 0.6 && b1 < b0 * 1.6, `לפני ${b0.toFixed(1)}, אחרי ${b1.toFixed(1)}`);
      ok('שחזור: כל המערכות תקינות', Object.values(after.st).every((s) => s === 'ok' || s === 'stub'), JSON.stringify(after.st));
      // פעם שנייה ברציפות — גם עובד
      const again = await page.evaluate(async () => {
        const T = window.__TC3D; window.__ext.loseContext(); await new Promise((r) => setTimeout(r, 300)); T.step(3);
        window.__ext.restoreContext(); await new Promise((r) => setTimeout(r, 1500)); T.step(5);
        return { lost: T.state().render.lost, restored: T.state().render.restoredCount, calls: T.state().render.calls };
      });
      ok('אובדן ושחזור שני', !again.lost && again.restored === 2 && again.calls > 0, JSON.stringify(again));
    }
    ok('אין שגיאות בקונסול (אובדן הקשר)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // ---------- 4) זיכרון בסיור ארוך ----------
  if (want(4)) {
    const { page, errors } = await open('?test&rstill&tod=12&rq=high', { width: 320, height: 180 });
    const rounds = LONG ? 3 : 2;
    const r = await page.evaluate((rounds) => {
      const T = window.__TC3D; const R = T.api('render'); const W = T.api('world');
      const ren = R.renderer();
      // מסלול סגור בכל העיר (כ-16 ק"מ = 10 דקות ב-100 קמ"ש): 24 נקודות על טבעת + מרכז
      const pts = [];
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; const rr = i % 2 ? 1500 : 900; pts.push([2000 + Math.cos(a) * rr, 2000 + Math.sin(a) * rr]); }
      const per = [];
      const heap = () => (performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0);
      for (let k = 0; k < rounds; k++) {
        let gmax = 0, tmax = 0;
        for (const [x, z] of pts) {
          const y = (W.heightAt(x, z) || 0) + 3;
          R.setCameraOverride({ x, y, z, lx: x + 50, ly: y, lz: z + 20, fov: 60 });
          T.step(3);
          gmax = Math.max(gmax, ren.info.memory.geometries); tmax = Math.max(tmax, ren.info.memory.textures);
        }
        per.push({ gmax, tmax, geo: ren.info.memory.geometries, tex: ren.info.memory.textures, heap: Math.round(heap()), detail: T.state().city.detailTiles, tiles: T.state().world.tiles });
      }
      return per;
    }, rounds);
    const first = r[0], last = r[r.length - 1];
    ok('זיכרון GPU: הגיאומטריות לא גדלות בסיבוב השני', last.gmax <= first.gmax * 1.05 + 5, JSON.stringify(r));
    ok('זיכרון GPU: הטקסטורות לא גדלות', last.tmax <= first.tmax + 2, `${first.tmax} → ${last.tmax}`);
    ok('אריחי פירוט משתחררים (לא כל העיר בפירוט מלא)', last.detail < 30, `אריחי פירוט: ${last.detail}`);
    ok('אין שגיאות בקונסול (סיור)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // ---------- 5) מצב אבחון ----------
  if (want(5)) {
    // הקשר דפדפן משותף — כדי שהדף השני (?diag&last) יראה את אותו localStorage
    const ctx5 = await browser.newContext({ viewport: { width: 200, height: 120 } });
    const { page, errors } = await open('?test&rstill&tod=12&rq=low&diag&benchsec=0.1&benchq=low', null, null, ctx5);
    const r = await page.evaluate(() => {
      const T = window.__TC3D; const D = T.diag;
      if (!D) return { none: true };
      T.step(2);
      const panel = !!document.querySelector('[data-tc-diag]');
      const started = D.startBench();
      let n = 0;
      while (D.benching && n < 3000) { T.step(1); n++; }
      const text = D.report();
      return { panel, started, n, rows: D.benchResult ? D.benchResult.rows.length : 0, text, q: T.settings.get('quality'), saved: !!localStorage.getItem('tc3d.diag.last'), ov: T.api('render').quality() };
    });
    if (r.none) ok('מצב אבחון עלה', false);
    else {
      ok('לוח האבחון מוצג', r.panel);
      ok('בדיקת ביצועים: ריצה לכל רמה × יום/לילה (בבדיקה: רק low → 2)', r.started && r.rows === 2, `${r.rows} שורות, ${r.n} צעדים`);
      ok('אחרי הבדיקה — ההגדרה חוזרת למה שהייתה', r.q === 'auto', r.q);
      ok('הדוח בעברית וכולל את הסעיפים', /כרטיס מסך/.test(r.text) && /בדיקת ביצועים/.test(r.text) && /הקשר WebGL/.test(r.text) && /זמן לפריים לכל מערכת/.test(r.text), r.text.split('\n').slice(0, 3).join(' / '));
      ok('הדוח נשמר ב-localStorage', r.saved);
      fs.writeFileSync(path.join(SHOTS, 'diag_report.txt'), r.text);
    }
    ok('אין שגיאות בקונסול (אבחון)', errors.length === 0, errors.slice(0, 3).join(' | '));
    // ?diag&last — דף חדש באותו הקשר (אותו localStorage): הדוח השמור מוצג
    await page.close();
    const { page: p2 } = await open('?test&rstill&rq=low&diag&last', null, null, ctx5);
    const last = await p2.evaluate(() => { const pre = document.querySelector('[data-tc-diag] pre'); return pre ? pre.textContent : ''; });
    ok('?diag&last מציג את הדוח השמור', /דוח אבחון/.test(last) && /בדיקת ביצועים/.test(last), last.slice(0, 60));
    await ctx5.close();
    // סבב 3 (מהירות שלב 2): הלולאה האמיתית (&run) — פיצול CPU/GPU לפריים, צעדי סימולציה, הקצאות וסיווג הקפיצות
    const { page: p3, errors: e3 } = await open('?test&run&rq=low&tod=12&diag', { width: 200, height: 120 });
    await p3.waitForTimeout(8000); // ב-SwiftShader פריים של העיר המלאה לוקח שנייה ויותר
    const sp = await p3.evaluate(() => { const D = window.__TC3D.diag; return { s: D.split(), text: D.report() }; });
    ok('פיצול לפריים: נמדדו פריימים, צעדי סימולציה וזמן CPU', sp.s.frames >= 2 && sp.s.steps > 0 && sp.s.sim + sp.s.fr > 0, JSON.stringify({ f: sp.s.frames, steps: +sp.s.steps.toFixed(2), sim: +sp.s.sim.toFixed(2), fr: +sp.s.fr.toFixed(2), gpu: sp.s.gpu, timer: sp.s.timer }));
    ok('הדוח כולל את הפיצול והצוואר', /פיצול לפריים/.test(sp.text) && /הצוואר:/.test(sp.text) && /קפיצות לפי סיבה/.test(sp.text), (sp.text.split('\n').find((l) => /פיצול/.test(l)) || '').slice(0, 160));
    ok('אין שגיאות בקונסול (אבחון בלולאה)', e3.length === 0, e3.slice(0, 3).join(' | '));
    await p3.close();
  }
} finally {
  await browser.close();
  await server.close();
}

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} עברו · צילומים: ${SHOTS}`);
process.exit(failed.length ? 1 : 0);
