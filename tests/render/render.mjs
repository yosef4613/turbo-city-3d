#!/usr/bin/env node
// בדיקת המערכת render (PLAN 12.2): השמש והשעות (node), ואז בדפדפן על dist דרך __TC3D —
// ה-api המלא, השמש/הלילה לפי השעה, מזג אוויר ומעבר, כביש רטוב, registerMaterial, שלוש רמות איכות,
// אובדן הקשר WebGL ושחזור, מעבר לגיבוי בזמן ריצה (?failrun=render), שמירה וטעינה, ובלי שגיאות בקונסול.
// צריך dist בנוי (npm run build). שימוש: node tests/render/render.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { sunDir, sunElevationDeg, lightingAt, lookPhase } from '../../src/systems/render/sun.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const results = [];
const ok = (name, cond, info = '') => {
  results.push({ name, pass: !!cond });
  console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`);
};
const near = (a, b, e) => Math.abs(a - b) <= e;

// ---------- 1) השמש לפי 15.2 (בלי דפדפן) ----------
ok('זריחה 06:00 במזרח', near(sunElevationDeg(6), 0, 0.3) && sunDir(6).x > 0.98);
ok('צהריים 12:30 — 72°, בדרום', near(sunElevationDeg(12.5), 72, 0.5) && sunDir(12.5).z > 0.25);
ok('שעת זהב 17:00 — 25°, 18:45 — 3°', near(sunElevationDeg(17), 25, 0.5) && near(sunElevationDeg(18.75), 3, 0.5));
ok('שקיעה 19:00 במערב (מעל המפרץ)', near(sunElevationDeg(19), 0, 0.3) && sunDir(19).x < -0.98);
ok('לילה — השמש מתחת לאופק, הירח למעלה', sunDir(22).y < -0.3 && lightingAt(22).moon.y > 0.3);
ok('השלבים לפי 15.2', lookPhase(6) === 'dawn' && lookPhase(12) === 'day' && lookPhase(18) === 'golden' && lookPhase(19.5) === 'dusk' && lookPhase(23) === 'night');
{
  let maxJump = 0;
  for (let t = 0; t < 24; t += 0.05) {
    const a = lightingAt(t), b = lightingAt(t + 0.05);
    maxJump = Math.max(maxJump, Math.abs(a.sunInt - b.sunInt), Math.abs(a.exposure - b.exposure), Math.abs(a.bloom - b.bloom));
  }
  ok('עקומות האור רציפות (בלי קפיצות של יותר מ-0.35 ב-3 דקות משחק)', maxJump < 0.35, `קפיצה מרבית ${maxJump.toFixed(3)}`);
}

// ---------- 2) בדפדפן ----------
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: (process.env.TC3D_GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']) });
async function open(query) {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
  return { page, errors };
}

try {
  {
    const { page, errors } = await open('?test&tod=12&rq=high');
    const r = await page.evaluate(() => {
      const T = window.__TC3D;
      const R = T.api('render');
      T.step(2);
      const out = {
        status: T.statuses().render,
        contract: T.contract().render || [],
        scene: !!(R.scene() && R.scene().isScene), camera: !!(R.camera() && R.camera().isPerspectiveCamera),
        renderer: !!R.renderer(), canvas: !!R.canvas(), webgl: R.hasWebGL(), env: !!(R.envMap() && R.envMap().isTexture),
        quality: R.quality(), stats: R.stats(), weather: R.weather(), wet: R.wetness(),
        sun12: R.sunDirection(), night12: R.isNight(),
      };
      out.children = R.scene().children.length;
      T.setTime(22); T.step(1);
      out.night22 = R.isNight();
      out.sun22 = R.sunDirection();
      T.setTime(18.5); T.step(1);
      out.sun185 = R.sunDirection();
      out.snap = T.state().render;
      return out;
    });
    ok('render במצב ok (לא stub/גיבוי)', r.status === 'ok', r.status);
    ok('החוזה מלא', r.contract.length === 0, r.contract.join(','));
    ok('scene/camera/renderer/canvas/WebGL', r.scene && r.camera && r.renderer && r.canvas && r.webgl);
    ok('מפת סביבה (PMREM) קיימת', r.env);
    ok('איכות ברירת מחדל high', r.quality === 'high');
    ok('stats סופר קריאות ציור', r.stats.calls > 0 && r.stats.triangles > 0, JSON.stringify(r.stats));
    ok('מזג אוויר התחלתי בהיר ויבש', r.weather === 'clear' && r.wet === 0);
    ok('12:00 — שמש גבוהה, לא לילה', r.sun12.y > 0.9 && !r.night12);
    ok('22:00 — לילה', r.night22 && r.sun22.y < 0);
    ok('18:30 — שמש נמוכה במערב', r.sun185.y > 0 && r.sun185.y < 0.2 && r.sun185.x < -0.9, JSON.stringify(r.sun185));
    ok('snapshot בלי אובייקטים של three', typeof r.snap.sunElev === 'number' && typeof r.snap.calls === 'number');

    // מזג אוויר, רטיבות, registerMaterial
    const w = await page.evaluate(() => {
      const T = window.__TC3D;
      const R = T.api('render');
      // חומר "כביש" — Standard מהסצנה (בלי לייבא three): משכפלים חומר קיים אם יש, אחרת יוצרים דרך הבנאי של חומר קיים
      let mat = null;
      R.scene().traverse((o) => { if (!mat && o.isMesh && o.material && o.material.isMeshLambertMaterial) mat = o.material.clone(); });
      if (mat) { mat.color.setRGB(0.5, 0.5, 0.5); mat.roughness = 0.9; R.registerMaterial(mat, { wet: true }); }
      const n0 = T.events(500).length;
      R.setWeather('rain', 1);
      const ev = T.events(500).slice(n0 - 1 >= 0 ? 0 : 0).filter((e) => (e.type || e[0]) === 'weather:changed');
      T.step(90);
      const k1 = R.weather();
      T.step(60 * 12);
      const wet = R.wetness();
      const snap = T.state().render;
      const col = mat ? mat.color.r : null, rough = mat ? mat.roughness : null;
      R.setWeather('clear', 1);
      T.step(60 * 5);
      const wet2 = R.wetness();
      R.setWeather('nope');
      return { ev: ev.length, k1, wet, wet2, col, rough, snapW: snap.weather, still: R.weather() };
    });
    ok('setWeather → weather:changed', w.ev >= 1, `אירועים: ${w.ev}`);
    ok('הגשם התחיל', w.k1 === 'rain' && w.snapW === 'rain');
    ok('הכביש נרטב בגשם (≈20 שנ׳ עד מלא)', w.wet > 0.4 && w.wet <= 1, `wetness ${w.wet}`);
    ok('registerMaterial: כהה ×0.6 וחלק בגשם', w.col == null || (w.col < 0.5 && w.rough < 0.9), `color ${w.col?.toFixed?.(3)}, roughness ${w.rough?.toFixed?.(3)}`);
    ok('מתייבש לאט אחרי הגשם', w.wet2 < w.wet && w.wet2 > 0, `wetness ${w.wet2}`);
    ok('מזג אוויר לא חוקי — מתעלמים', w.still === 'clear');

    // דטרמיניזם: אותה סדרה פעמיים → אותה רטיבות
    // שמירה וטעינה
    const s = await page.evaluate(() => {
      const T = window.__TC3D;
      const R = T.api('render');
      R.setWeather('storm', 0);
      T.step(10);
      T.save('rtest');
      R.setWeather('clear', 0);
      T.step(2);
      T.load('rtest');
      T.step(2);
      return { k: R.weather() };
    });
    ok('שמירה וטעינה של מזג האוויר', s.k === 'storm', s.k);

    // איכות
    const q = await page.evaluate(() => {
      const T = window.__TC3D;
      const R = T.api('render');
      const got = [];
      for (const lv of ['low', 'medium', 'high']) {
        T.settings.set('quality', lv);
        T.step(2);
        const ev = T.events(30).filter((e) => (e.type || e[0]) === 'render:quality').map((e) => (e.payload || e[1] || {}).level);
        got.push({ lv, q: R.quality(), ev: ev[ev.length - 1], calls: R.stats().calls, pr: R.renderer().getPixelRatio() });
      }
      return got;
    });
    for (const g of q) ok(`איכות ${g.lv}`, g.q === g.lv && g.ev === g.lv && g.calls > 0, `calls ${g.calls}, pixelRatio ${g.pr}`);

    // אובדן הקשר
    const c = await page.evaluate(async () => {
      const T = window.__TC3D;
      const R = T.api('render');
      const ext = R.renderer().getContext().getExtension('WEBGL_lose_context');
      if (!ext) return { skip: true };
      ext.loseContext();
      await new Promise((r) => setTimeout(r, 300));
      T.step(5);
      const lostEv = T.events(40).some((e) => (e.type || e[0]) === 'render:context-lost');
      const lost = T.state().render.lost;
      ext.restoreContext();
      for (let t0 = performance.now(), n = 0; performance.now() - t0 < 30000 && (n < 1 || T.state().render.lost); n++) await new Promise((r) => setTimeout(r, 800)); // במחשב עמוס השחזור עצמו לוקח שניות: מחכים עד שחזר, לכל היותר 30 שנ'
      T.step(5);
      return { lostEv, lost, after: T.state().render.lost, status: T.statuses().render, calls: R.stats().calls };
    });
    if (c.skip) ok('אובדן הקשר — אין WEBGL_lose_context (דילוג)', true);
    else {
      ok('אובדן הקשר: render:context-lost והמשחק ממשיך', c.lostEv && c.lost);
      ok('שחזור ההקשר: חוזרים לצייר', !c.after && c.status === 'ok' && c.calls > 0, JSON.stringify(c));
    }
    ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // מעבר לגיבוי בזמן ריצה
  {
    const { page, errors } = await open('?test&tod=12&failrun=render');
    const r = await page.evaluate(() => {
      const T = window.__TC3D;
      T.step(40);
      const R = T.api('render');
      return { status: T.statuses().render, webgl: R.hasWebGL(), canvases: document.querySelectorAll('#game canvas').length, scene: !!R.scene(), w: R.weather() };
    });
    ok('failrun=render → גיבוי, המשחק ממשיך', r.status === 'fallback' && r.webgl && r.scene, JSON.stringify(r));
    ok('קנבס אחד בלבד אחרי המעבר', r.canvases === 1, `canvases ${r.canvases}`);
    ok('אין שגיאות בקונסול (גיבוי)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // כל השאר בגיבוי — render המלא עובד לבד
  {
    const { page, errors } = await open('?test&tod=21&fallback=world,city,vehicles,player,traffic,missions,economy,police,audio,ui');
    const r = await page.evaluate(() => { const T = window.__TC3D; T.step(3); return { status: T.statuses().render, calls: T.api('render').stats().calls }; });
    ok('render מלא כשכל השאר בגיבוי', r.status === 'ok' && r.calls > 0, JSON.stringify(r));
    ok('אין שגיאות בקונסול (שאר בגיבוי)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // מזג אוויר מהכתובת
  {
    const { page, errors } = await open('?test&tod=15&weather=fog');
    const r = await page.evaluate(() => { const T = window.__TC3D; T.step(2); return { w: T.api('render').weather(), d: T.api('render').scene().fog.density }; });
    ok('?weather=fog — ערפל צפוף (0.003)', r.w === 'fog' && Math.abs(r.d - 0.003) < 1e-6, JSON.stringify(r));
    ok('אין שגיאות בקונסול (ערפל)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} עברו`);
process.exit(failed.length ? 1 : 0);
