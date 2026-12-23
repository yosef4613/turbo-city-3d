#!/usr/bin/env node
// סיור בכל מסכי הממשק: טלפון (כל האפליקציות), מפה, F1, הפסקה, הגדרות, בחירה, F4 — צילום + בדיקת חריגה/חיתוך אוטומטית.
// שימוש: node tests/qa/world/phone_tour.mjs [WxH,WxH…] [שמות מסכים…]
import { start } from './lib.mjs';
const views = (process.argv[2] || '1366x625,1920x1080').split(',').map((v) => v.split('x').map(Number));
const only = process.argv.slice(3);
const g = await start({ query: 'seed=5&steps', view: views[0] });
const page = g.page, ev = g.ev;
await g.step(30);
await ev(() => { const T = window.__TC3D; try { T.api('economy').unlock?.('garage'); T.api('economy').addMoney?.(25000, 'test'); } catch { /* */ }
  T.api('ui').phoneMessage('rivi', 'בוקר טוב יוסף. יש חבילה שמחכה בשוק, ומרדכי שואל אם אתה מגיע.'); T.api('ui').phoneMessage('zeev', 'הטנדר מוכן. בוא כשנוח.'); });
await g.step(10);
// בדיקה: טקסט שנחתך, אלמנט מחוץ לחלון, כתב קטן
const check = (sel) => ev((sel) => {
  const out = [], W = innerWidth, H = innerHeight; const root = document.querySelector(sel); if (!root) return ['אין ' + sel];
  for (const e of root.querySelectorAll('*')) {
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own) continue;
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (!r.width || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    const t = e.textContent.trim().slice(0, 40);
    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && cs.overflow !== 'visible') out.push('נחתך: ' + t);
    let z = 1; for (let p = e; p && p.nodeType === 1; p = p.parentElement) z *= parseFloat(getComputedStyle(p).zoom) || 1;
    const px = parseFloat(cs.fontSize) * z; if (px < 8.5) out.push('קטן ' + px.toFixed(1) + ': ' + t);
    if (r.left < -1 || r.right > W + 1) out.push('מחוץ לרוחב: ' + t);
  }
  return [...new Set(out)].slice(0, 12);
}, sel);
const want = (n) => !only.length || only.includes(n);
for (const [W, H] of views) {
  await page.setViewportSize({ width: W, height: H }); await page.waitForTimeout(200); await g.step(2);
  const snap = async (name, sel) => { await page.waitForTimeout(450); await g.shot(`t${H}_${name}`); console.log(H, name, JSON.stringify(sel ? await check(sel) : [])); };
  if (want('phone')) {
    await ev(() => window.__TC3D.api('ui').openPhone()); await g.step(4); await snap('phone_home', '.phone');
    for (const a of ['team', 'contacts', 'msg', 'map', 'garage', 'growth', 'radio', 'business', 'flights', 'house', 'save', 'settings', 'journal']) {
      await ev((a) => window.__TC3D.api('ui').openPhone(a), a); await g.step(4); await snap('app_' + a, '.phone .pbody');
      const more = await ev(() => { const b = document.querySelector('.phone .pbody'); const m = b.scrollHeight - b.clientHeight; b.scrollTop = m; return m; });
      if (more > 60 && H === views[0][1]) await snap('app_' + a + '_end', '.phone .pbody');
    }
    await ev(() => window.__TC3D.api('ui').closePhone()); await g.step(20);
  }
  if (want('map')) { await page.keyboard.press('KeyM'); await g.step(2); await snap('map', '.fullmap .ui'); await page.keyboard.press('KeyM'); await g.step(4); }
  if (want('f1')) { await page.keyboard.press('F1'); await g.step(2); await snap('f1', '.helpscr'); await page.keyboard.press('F1'); await g.step(4); }
  if (want('pause')) {
    await page.keyboard.press('Escape'); await g.step(2); await snap('pause', '.menu .inner');
    for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await g.step(2);
    for (const tab of ['sound', 'gfx', 'ctl', 'keys']) { await ev((t) => document.querySelector(`.set-nav [data-tab="${t}"]`)?.click(), tab); await g.step(1); await snap('set_' + tab, '.set-wrap'); }
    await page.keyboard.press('Escape'); await g.step(2); await page.keyboard.press('Escape'); await g.step(4);
    console.log('מצב אחרי שני Esc:', await ev(() => window.__TC3D.api('core').mode()));
  }
  if (want('misc')) {
    await ev(() => window.__TC3D.api('ui').choice('t1', 'לנסות שוב את המשימה?', ['כן, עכשיו', 'לא עכשיו'])); await g.step(3); await snap('choice', '.choice');
    await page.keyboard.press('Digit2'); await g.step(3);
    await page.keyboard.press('F4'); await page.waitForTimeout(150); await snap('f4'); await page.keyboard.press('Escape'); await g.step(2);
    await ev(() => { const T = window.__TC3D; T.emit('police:wanted', { level: 2, prev: 0, reason: 'test' }); T.emit('police:busted', { fine: 1200 }); T.emit('job:completed', { job: 'taxi', pay: 1450 }); T.emit('mission:step', { id: 'x', index: 0, objective: 'סע אל המוסך של זאב בעיר העתיקה', target: { x: 1200, z: 1500 } }); T.api('ui').subtitle('זאב', 'תסתכל שמאלה, לכיוון המפרץ. האי ההוא, עם המגדל הלבן — זה המגדלור.', 9000); }); await g.step(20); await snap('busted', '.hud');
    await ev(() => window.__TC3D.emit('police:wanted', { level: 0, prev: 2 })); await g.step(400);
  }
}
if (g.errors.length) console.log('שגיאות:', g.errors.slice(0, 5));
await g.end();
