#!/usr/bin/env node
// השקית אחרי קנייה בקניון (דיווח של הבעלים: "כשקניתי פיתיון נתקעתי עם שקית"): קונים פיתיון ב"קרס וחכה" במקשים אמיתיים, השקית נראית ביד
// כמה שניות ונעלמת, התפריט נסגר, הולכים כרגיל, יוצאים מהקניון, ובביקור הבא (גם אחרי שמירה) היא לא חוזרת לבד.
// שימוש: node tests/mall/bag.mjs --no-build [--shots]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), SHOTS = process.argv.includes('--shots');
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: SHOTS ? { width: 1280, height: 720 } : { width: 640, height: 360 } }), errors = [];
  page.setDefaultTimeout(240000); page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  const ev = (f, a) => page.evaluate(f, a);
  const shot = async (n) => { if (SHOTS) { await ev(() => { window.__TC3D.step(1); window.__TC3D.render(); }); await page.screenshot({ path: `${process.env.TC3D_SHOTS || '/tmp'}/bag_${n}.png` }); } };
  await ev(() => {
    const T = window.__TC3D, H = window.__B = {}; H.m = () => T.api('city').mall();
    H.bag = () => { let v = null; T.api('render').scene().traverse((o) => { if (o.name === 'mall-bag') v = o.visible; }); return v; };
    H.enter = async () => { await H.m().enter(); for (let i = 0; i < 400 && !H.m().inside(); i++) { T.step(2); await new Promise((r) => setTimeout(r, 20)); } T.step(10); return H.m().inside(); };
    H.pos = () => { const s = H.m().pos(); return { x: s.x, z: s.z }; };
    H.secs = async (n) => { for (let i = 0; i < n * 10; i++) { T.step(6); T.render(); await new Promise((r) => setTimeout(r, 100)); } };
    T.api('economy').add(3000, 'test');
  });
  ok('נכנסו לקניון', await ev(() => window.__B.enter()));
  ok('בלי קנייה: אין שקית ביד', (await ev(() => window.__B.bag())) === false);
  const m0 = await ev(() => { const T = window.__TC3D, H = window.__B, s = H.m().plan().shops.find((q) => q.id === 'fishing'); H.m().walkTo(s.counter.x, s.counter.z, 0); T.step(3); T.input.tap('action'); T.step(2); return { m: H.m().menu(), money: T.api('economy').money() }; });
  let menu = m0.m; const seen = [];
  const pick = async (re) => { const i = menu ? menu.options.findIndex((o) => re.test(o)) : -1; if (i < 0) return null; const name = menu.options[i]; seen.push(name); await page.keyboard.press('Digit' + (i + 1)); await ev(() => window.__TC3D.step(3)); menu = await ev(() => window.__B.m().menu()); return name; };
  const BAIT = /^(פיתיון|תולע|דמוי)/;
  const item = await pick(BAIT);
  ok('בחרו פיתיון בתפריט', !!item, seen.join(' → '));
  const a = await ev(() => { window.__TC3D.render(); return { money: window.__TC3D.api('economy').money(), bag: window.__B.m().bag().slice(-1)[0], open: !!document.querySelector('.tcui .choice.on') }; });
  ok('הכסף ירד, ומה שנבחר הוא מה שנקנה', a.money < m0.money && !!a.bag && !!item && item.startsWith(a.bag.item), JSON.stringify(a));
  ok('מסך הקנייה נשאר פתוח לעוד קניות, ו-E יוצא', a.open && (await (async () => { await page.keyboard.press('KeyE'); return ev(() => { window.__TC3D.step(3); return !document.querySelector('.tcui .choice.on') && !window.__B.m().menu(); }); })()));
  await ev(() => window.__B.secs(0.5)); ok('השקית נראית ביד מיד אחרי הקנייה', (await ev(() => window.__B.bag())) === true); await shot('1_after');
  const p0 = await ev(() => window.__B.pos()); await ev(async () => { window.__TC3D.input.hold('down'); await window.__B.secs(1); window.__TC3D.input.release('down'); }); const p1 = await ev(() => window.__B.pos());
  ok('הולכים במקשים אחרי הקנייה', Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.5, JSON.stringify([p0, p1]));
  await ev(() => window.__B.secs(8)); ok('אחרי כמה שניות השקית כבר לא ביד', (await ev(() => window.__B.bag())) === false); await shot('2_later');
  const s = await ev(() => { const m = window.__B.m(), d = m.save(); m.load(d); return d.bag.length; });
  await ev(async () => { const T = window.__TC3D, m = window.__B.m(); m.exit(); for (let i = 0; i < 200 && m.inside(); i++) { T.step(2); await new Promise((r) => setTimeout(r, 20)); } T.step(20); });
  ok('יצאו מהקניון, והשליטה חזרה', await ev(() => !window.__B.m().inside() && window.__TC3D.api('player').mode() === 'foot'));
  ok('בביקור הבא: הפריט בתיק, ואין שקית ביד', (await ev(() => window.__B.enter())) && s > 0 && (await ev(async () => { await window.__B.secs(1); return window.__B.bag(); })) === false);
  ok('בלי שגיאות', !errors.length, errors.slice(0, 2).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 500)); }
await browser.close(); server.close?.(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
