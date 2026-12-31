// כלי עזר לבדיקות הדיג בדפדפן: פותח את המשחק ב-?test, ומשחק עם מקשי מקלדת אמיתיים (page.keyboard), צעד אחרי צעד.
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT } from './old.mjs';
export const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
export async function launch() {
  const server = await serve(DIST, 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  return { server, browser, close: async () => { await browser.close(); server.close(); } };
}
export async function open({ server, browser }, { query = '', w = 480, h = 270, quality = 'low', tod = 12 } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(180000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || /עוברת לגיבוי|הדיג לא נטען/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(`${server.url}?test&keys&nosave&nomenu&blur=0&seed=7&rq=${quality}&tod=${tod}${query}`);
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
  const g = {
    page, errors, time: 0,
    // צעדי סימולציה בלי ציור (הציור התוכנתי הוא כמעט כל הזמן), ופריים אחד בסוף — כדי שמה שזז לפי הציור יתעדכן; draw: false — בלי
    async step(sec, draw = false) { const n = Math.round(sec * 60); g.time += sec; await page.evaluate(([q, d]) => { window.__TC3D.engine.loop.step(q, d); }, [n, draw]); },
    // בלי T.state() (תמונת מצב של כל המערכות — איטי): רק מה שהדיג מחזיר ומה שכתוב על המסך
    snap: () => page.evaluate(() => { const T = window.__TC3D, F = T.api('fishing'), s = F.state(), H = document.querySelector('.fishhud.on'); return { phase: s.phase, state: s, busy: F.busy(), place: T.api('ui').placeNear(), hud: H ? [...H.querySelectorAll('.fh-do, .fh-row')].map((e) => e.textContent).join(' | ') : null, card: (document.querySelector('.fh-card.on') || {}).textContent || null }; }),
    full: () => page.evaluate(() => { const T = window.__TC3D, F = T.api('fishing'); return { own: Object.fromEntries(F.gear.list().map((i) => [i.id, i.count])), rod: F.gear.rod(), creel: F.creel(), log: F.log(), money: T.api('economy').money(), pos: T.api('player').position(), mode: T.api('player').mode(), control: T.api('player').controlEnabled(), trial: F.trialLeft() }; }),
    down: (k) => page.keyboard.down(k), up: (k) => page.keyboard.up(k),
    async press(k, sec = 0.1) { await page.keyboard.down(k); await g.step(sec); await page.keyboard.up(k); await g.step(0.05); if (/^Digit/.test(k) && (await page.evaluate(() => window.__TC3D.state().ui.digitPicks))) await g.press('KeyF', sec); }, // במסך עם מחירים מספר רק בוחר, ו-F קונה
    // יוצאים מהרכב (המשחק מתחיל בנסיעה) ועומדים ברגל בנקודה
    async at(x, z, heading = -Math.PI / 2) { if (await page.evaluate(() => { const P = window.__TC3D.api('player'); if (P.mode() !== 'foot') P.exit(); return P.mode() !== 'foot'; })) await g.step(2.5); await page.evaluate(([a, b, h]) => window.__TC3D.api('player').teleport(a, b, h), [x, z, heading]); await g.step(0.3); },
    async ready() { await page.evaluate(() => window.__TC3D.api('fishing').load()); await g.step(0.2); },
    // מחכה לשלב: צעדים בתוך הדף עד שמגיעים אליו (או עד max שניות)
    async until(phase, max = 30) { g.time += await page.evaluate(([L, m]) => { const T = window.__TC3D, F = T.api('fishing'); let t = 0; while (t < m && !L.includes(F.state().phase)) { T.engine.loop.step(3, false); t += 0.05; } return t; }, [[].concat(phase), max]); return g.snap(); },
    // מסך הבחירה (חכה ופיתיון) פתוח בתחילת הדיג: F סוגר אותו
    async menuOff() { if (await page.evaluate(() => !!window.__TC3D.api('fishing').state().menu)) await g.press('KeyF'); },
    async cast(hold = 0.7) { await g.menuOff(); await g.step(0.7); await g.down('KeyF'); await g.step(hold); await g.up('KeyF'); return g.until('wait', 5); },
    // המאבק כמו שחקן סביר: מחזיק F, עוזב כשהמד מתקרב לאדום, ומטה נגד הדג. הצעדים רצים בדף עד שצריך להחליף מקש; המקשים אמיתיים
    async fight(max = 60) {
      let held = false, side = null;
      for (let t = 0; t < max;) {
        const r = await page.evaluate(([h, sd]) => {
          const T = window.__TC3D, F = T.api('fishing'); let u = 0;
          for (;;) {
            const s = F.state(), f = s.fight; if (s.phase !== 'fight' || !f) return { u, end: true };
            const want = h ? f.T < 0.78 : f.T < 0.6, w2 = f.big && Math.abs(f.side) > 0.4 ? (f.side > 0 ? 'KeyA' : 'KeyD') : null;
            if (want !== h || w2 !== sd || u > 5) return { u, want, side: w2 };
            T.engine.loop.step(3, false); u += 0.05;
          }
        }, [held, side]);
        t += r.u; g.time += r.u;
        if (r.end) break;
        if (r.want !== held) { held = r.want; await (held ? g.down('KeyF') : g.up('KeyF')); }
        if (r.side !== side) { if (side) await g.up(side); if (r.side) await g.down(r.side); side = r.side; }
        await g.step(0.05); t += 0.05;
      }
      if (held) await g.up('KeyF'); if (side) await g.up(side);
      return g.snap();
    },
    shot: async (file) => { await page.evaluate(() => { const L = window.__TC3D.engine.loop; L.step(1, true); L.step(1, true); }); await page.screenshot({ path: file, type: file.endsWith('.jpg') ? 'jpeg' : 'png', ...(file.endsWith('.jpg') ? { quality: 82 } : {}) }); },
  };
  return g;
}
