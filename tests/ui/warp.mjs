// F4 — קפיצה למקום (src/ui/warp.js): נפתח ב-F4, יש רשימה עם חיפוש, לחיצה מעבירה את השחקן לכביש ליד המקום, Esc סוגר
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let pass = 0, fail = 0;
const ok = (name, c, info = '') => { if (c) pass++; else fail++; console.log(`${c ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.url + '?test&keys&seed=7&tod=12');
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 90000 });
  await page.waitForFunction(() => window.__TC3D && window.__TC3D.api('player'), null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const p0 = await page.evaluate(() => window.__TC3D.api('player').position());
  await page.keyboard.press('F4');
  await page.waitForTimeout(300);
  const st = await page.evaluate(() => { const b = [...document.querySelectorAll('div[dir=rtl] button')]; const inp = document.querySelector('div[dir=rtl] input'); return { n: b.length, names: b.slice(0, 14).map((x) => x.firstChild.textContent), focus: document.activeElement === inp }; });
  ok('F4 פותח רשימת מקומות', st.n > 20, `${st.n} מקומות · ${st.names.join(' | ')}`);
  ok('תיבת החיפוש בפוקוס', st.focus);
  await page.keyboard.type('מגדלור');
  await page.waitForTimeout(150);
  const f = await page.evaluate(() => [...document.querySelectorAll('div[dir=rtl] button')].map((x) => x.firstChild.textContent));
  ok('חיפוש מסנן', f.length >= 1 && f.length < 6 && f.some((t) => /מגדלור/.test(t)), f.join(' | '));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  const r = await page.evaluate(() => { const T = window.__TC3D; const p = T.api('player').position(); const L = T.api('world').poi('lighthouse'); const vis = [...document.querySelectorAll('div[dir=rtl]')].some((d) => d.style.display === 'flex'); return { p, L, vis }; });
  const d = r.L ? Math.hypot(r.p.x - r.L.x, r.p.z - r.L.z) : -1;
  ok('Enter קופץ למגדלור (קרוב, והחלון נסגר)', r.L && d < 320 && !r.r && !r.vis && Math.hypot(r.p.x - p0.x, r.p.z - p0.z) > 50, `מרחק ${Math.round(d)} מ' · מ-(${Math.round(p0.x)},${Math.round(p0.z)}) ל-(${Math.round(r.p.x)},${Math.round(r.p.z)})`);
  await page.keyboard.press('F4'); await page.waitForTimeout(200);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  const closed = await page.evaluate(() => ![...document.querySelectorAll('div[dir=rtl]')].some((d) => d.style.display === 'flex' && d.querySelector('input')));
  ok('Esc סוגר', closed);
  ok('בלי שגיאות דף', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();

  // בלולאה האמיתית (r4-stall-warp): קפיצה רחוקה מאחורי מסך, קפיצה כפולה, ופנים→פנים במסך אחד רצוף
  const p2 = await browser.newPage({ viewport: { width: 480, height: 270 } });
  const errs2 = [];
  p2.on('pageerror', (e) => errs2.push(e.message));
  await p2.addInitScript(() => { const P = WebGL2RenderingContext.prototype, f = P.drawElements; window.__draws = 0; P.drawElements = function (...a) { window.__draws++; return f.apply(this, a); }; });
  await p2.goto(server.url + '?test&run&realidle&nosave&nomenu&rq=low&seed=7&tod=12');
  await p2.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
  await p2.waitForTimeout(2500);
  const go = (name) => p2.evaluate((name) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F4', key: 'F4', bubbles: true }));
    const b = [...document.querySelectorAll('div[dir=rtl] button')].find((x) => x.firstChild && String(x.firstChild.textContent).startsWith(name));
    if (!b) return false; b.click(); return true;
  }, name);
  // מהלחיצה ועד שהמסך נעלם: כמה פעמים נדלק, וכמה זמן נראה העולם באמצע
  const watch = (cond) => p2.evaluate(async (cond) => {
    const ok = new Function('return ' + cond), t0 = performance.now(); let on = false, n = 0, gap = 0, off = 0, fin = 0;
    while (performance.now() - t0 < 120000) {
      const c = !!document.querySelector('.tc-term-ov.on'), t = performance.now();
      if (c !== on) { on = c; if (c) { n++; if (off) gap += t - off; } else off = t; }
      if (!c && n && ok()) { if (!fin) fin = t; if (t - fin > 1500) break; } else fin = 0;
      await new Promise((r) => setTimeout(r, 20));
    }
    const d0 = window.__draws; await new Promise((r) => setTimeout(r, 1500));
    return { n, gap: Math.round(gap), ms: Math.round((off || t0) - t0), draws: window.__draws - d0, done: !!fin };
  }, cond);
  const near = (id) => `(() => { const T = window.__TC3D, p = T.api('player').position(), q = T.api('world').poi('${id}'); return Math.hypot(p.x - q.x, p.z - q.z) < 320; })()`;
  await go('המגדלור');
  const w1 = await watch(near('lighthouse'));
  ok('קפיצה רחוקה: מסך אחד, מגיעים, והציור חוזר', w1.done && w1.n === 1 && w1.draws > 0, JSON.stringify(w1));
  await go('כיכר העיר'); await p2.waitForTimeout(450); await go('שער הנמל');
  const w2 = await watch(near('port_gate'));
  ok('קפיצה כפולה: היעד האחרון, והציור חוזר', w2.done && w2.draws > 0, JSON.stringify(w2));
  await go('הקניון מבפנים');
  const w3 = await watch("window.__TC3D.api('city').mall().inside()");
  ok('לקניון מרחוק: מסך רצוף עד הפנים', w3.done && w3.gap < 60 && w3.draws > 0, JSON.stringify(w3));
  await go('הבית מבפנים');
  const w4 = await watch("window.__TC3D.api('home').inside() && !window.__TC3D.api('city').mall().inside()");
  ok('מהקניון לבית: מסך אחד רצוף', w4.done && w4.gap < 60 && w4.draws > 0, JSON.stringify(w4));
  await go('שער הנמל');
  const w5 = await watch(near('port_gate') + " && !window.__TC3D.api('home').inside()");
  ok('מהבית החוצה', w5.done && w5.draws > 0, JSON.stringify(w5));
  ok('בלי שגיאות דף (הלולאה האמיתית)', !errs2.length, errs2.slice(0, 3).join(' | '));
} finally { await browser.close(); server.close && server.close(); }
console.log(`\n${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
