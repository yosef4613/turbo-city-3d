// עזרים לתסריטי הבודק (סבב 5): דפדפן SwiftShader, משחק רגיל (בלי ?test), צילומים ל-/tmp/r5.
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
export const OUT = process.env.R5_OUT || '/tmp/r5';
export async function open(q = '?nosave', { w = 960, h = 540, dpr = 1, dir = 'play' } = {}) {
  const server = await serve('/home/user/turbo-city-3d/' + dir, 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  const log = [];
  page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GL Driver|KHR_parallel/.test(m.text()))) log.push(m.type() + ': ' + m.text().slice(0, 300)); });
  const t0 = Date.now();
  await page.goto(server.url + q);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
  console.log(`עלה ב-${((Date.now() - t0) / 1000).toFixed(1)} שנ' (${q})`);
  const sleep = (ms) => page.waitForTimeout(ms);
  const shot = async (name) => { await page.screenshot({ path: `${OUT}/${name}.png` }); };
  const hud = () => page.evaluate(() => (document.getElementById('hud').innerText || '').replace(/\s+/g, ' ').slice(0, 600));
  const vis = (sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent || getComputedStyle(e).position === 'fixed').map((e) => e.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean), sel);
  const key = async (k, ms = 80) => { await page.keyboard.down(k); await sleep(ms); await page.keyboard.up(k); };
  const close = async () => { await browser.close(); await server.close(); };
  return { page, log, sleep, shot, hud, vis, key, close, browser };
}
// משחק חדש כמו שחקן: עכבר על "משחק חדש" → משבצת 1 → הסרט → Enter לדילוג (חוזרים עד שהסרט נסגר)
// fixDown: לחיצה ושחרור של חץ למטה — עוקף את מקש החץ התקוע (R5-01) כשבודקים דברים אחרים
export async function newGame(g, { fixDown = true, skip = true } = {}) {
  const { page, sleep } = g;
  await page.getByText('משחק חדש').click(); await sleep(800); await page.getByText('משבצת ריקה').first().click();
  await page.waitForFunction(() => { const f = document.querySelector('.tco-film'); return f && f.classList.contains('on'); }, null, { timeout: 60000 });
  if (!skip) return;
  for (let i = 0; i < 20; i++) {
    await sleep(2500);
    const on = await page.evaluate(() => document.querySelector('.tco-film').classList.contains('on'));
    if (!on) break;
    await page.keyboard.press('Enter');
  }
  await sleep(2000);
  if (fixDown) { await page.keyboard.down('ArrowDown'); await sleep(100); await page.keyboard.up('ArrowDown'); }
}

// ===== מצב בדיקה עם מקלדת אמיתית (?test&rstill&keys): צעדים ידניים, המקשים ב-page.keyboard =====
const CODE = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', handbrake: 'Space', boost: 'ShiftLeft' };
export function keyState(page) {
  const k = {};
  return {
    async set(a, v) { if (!!k[a] !== !!v) { k[a] = !!v; v ? await page.keyboard.down(CODE[a]) : await page.keyboard.up(CODE[a]); } },
    async off() { for (const a in k) await this.set(a, false); },
  };
}
// מצב הרכב של השחקן אחרי n צעדים
export const stepState = (page, n) => page.evaluate((n) => {
  const T = window.__TC3D; if (n) T.step(n);
  const P = T.api('player'), V = T.api('vehicles'), vid = P.vehicle(), v = vid && V.get(vid), tm = vid && V.telemetry(vid), p = P.position();
  return { t: T.state().tick, vid, x: v ? v.x : p.x, y: v ? v.y : p.y, z: v ? v.z : p.z, h: v ? v.heading : p.heading, spd: v ? v.speed : 0, pitch: tm ? tm.pitch : 0, roll: tm ? tm.roll : 0, air: tm ? tm.airborne : false, ground: tm ? tm.onGround : true, dmg: v ? v.damage : 0 };
}, n);
const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
// נהיגה לאורך קו במקלדת: מחזירה דגימות. o.speed מ'/ש', o.until(s) עצירה, o.N צעדים לדגימה
export async function driveLine(page, pts, o = {}) {
  const ks = keyState(page), N = o.N || 3, out = [];
  let i = 1;
  for (let k = 0; k < (o.max || 3000); k++) {
    const s = await stepState(page, N); out.push(s);
    while (i < pts.length - 1 && Math.hypot(pts[i][0] - s.x, pts[i][1] - s.z) < 8 + Math.abs(s.spd) * 0.4) i++;
    const [tx, tz] = pts[i];
    const err = wrap(Math.atan2(tx - s.x, -(tz - s.z)) - s.h);
    if (i === pts.length - 1 && Math.hypot(tx - s.x, tz - s.z) < 6) break;
    if (o.until && o.until(s, out)) break;
    const v = o.speed || 16;
    await ks.set('up', s.spd < v); await ks.set('down', s.spd > v + 3);
    await ks.set('left', err < -0.04); await ks.set('right', err > 0.04);
  }
  await ks.off();
  return out;
}
