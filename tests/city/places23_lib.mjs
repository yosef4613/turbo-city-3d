// משותף לבדיקות המקומות של 2.3: שרת, דפדפן, כניסה בהליכה, בחירה בתפריט, צילום (‎--shots תיקייה)
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export async function open() {
  const i = process.argv.indexOf('--shots'), SHOTS = i > 0 ? process.argv[i + 1] : ''; let fails = 0, n = 0;
  const ok = (name, c, info = '') => { n++; if (!c) fails++; console.log(`${c ? '✓' : '✗'} ${name}${info !== '' ? ' — ' + (typeof info === 'string' ? info : JSON.stringify(info)) : ''}`); };
  const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1100, height: 620 } }), errs = []; page.setDefaultTimeout(240000); page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || /חדרים|\[rooms\]|דף —/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=12'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
  await page.evaluate(() => {
    const T = window.__TC3D, RM = T.api('city').rooms(), H = (window.__H = { T, RM, s: (n) => T.stepOnly(n), R: () => RM.R(), money: () => T.api('economy').money() });
    // נכנסים ברגל דרך הדלת, במקש קדימה בלבד
    H.walkIn = async (id) => { const d = RM.places().find((p) => p.id === id).doors[0], P = T.api('player'); if (P.mode() === 'drive') P.exit(); P.teleport(d.x + d.out[0] * 2.4, d.z + d.out[1] * 2.4, d.heading); T.step(2); T.input.hold('up'); let n = 0; while (RM.state() === 'out' && n++ < 90) T.stepOnly(8); T.input.clear(); for (let i = 0; i < 800 && RM.state() === 'entering'; i++) await new Promise((r) => setTimeout(r, 20)); T.stepOnly(10); return RM.building(); };
    // הולכים אל הפעולה ולוחצים F
    H.f = (id) => { const a = RM.actions().find((q) => q.id === id); if (!a) return 'אין פעולה ' + id; RM.walkTo(a.x, a.z, 0, 0); T.stepOnly(3); const near = RM.near(); T.input.tap('action'); T.stepOnly(3); return near; };
    H.pick = (i) => { const b = [...document.querySelectorAll('.tcui .choice.on button')]; if (!b[i]) return null; const t = b[i].textContent; b[i].click(); T.stepOnly(2); return t; };
  });
  const ev = (f, a) => page.evaluate(f, a), shot = async (name) => { if (!SHOTS) return; await ev(() => { window.__TC3D.stepOnly(1); window.__TC3D.render(); }); await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 82 }); };
  return { ok, ev, shot, errs, done: async () => { ok('בלי שגיאות', !errs.length, errs.slice(0, 4).join(' | ')); await browser.close(); server.close && server.close(); console.log(`\n${n - fails}/${n}`); process.exit(fails ? 1 : 0); } };
}
