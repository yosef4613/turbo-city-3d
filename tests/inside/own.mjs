#!/usr/bin/env node
// חנויות אמיתיות (r5-shops): שלוש החנויות החדשות (כובעים, תיקים, כלי בית), מה שקונים נשאר, עיצוב מגבעת בקיטור,
// וקניית החנות עצמה ליד הדלפק: לוח "למכירה" ← תשלום ← בעלות, עובד, ארגזי סחורה שמסדרים, לוח ברחוב, שמירה וטעינה.
// שימוש: node tests/inside/own.mjs [--no-build]   (‎TC3D_DIST=<בנייה>)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), DIST = process.env.TC3D_DIST || path.join(ROOT, 'dist');
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' }); if (b.status !== 0) process.exit(1); }
const res = [], ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + (typeof i === 'string' ? i : JSON.stringify(i)) : ''}`); };
{ // המלאי לפי השעה (owner.js · stockOf) — חישוב טהור, בלי דפדפן. שעה מוחלטת = יום × 24 + שעה
  const { stockOf } = await import('../../src/systems/city/inside/owner.js'), at = (d, h) => d * 24 + h, st = { shelved: at(1, 12) };
  const first = stockOf({}, at(1, 12)), same = stockOf(st, at(1, 20)), night = stockOf(st, at(2, 6.9)), morning = stockOf(st, at(2, 7.5)), late = stockOf(st, at(2, 9.5)), mine = stockOf({ shelved: at(2, 7.6) }, at(2, 8));
  ok('מלאי: משלוח ראשון מחכה לבעלים, ואחרי הסידור אין ארגזים והמלאי יורד', first.crates === 6 && same.crates === 0 && night.crates === 0 && night.level < same.level && same.level < 1, [first, same, night]);
  ok('מלאי: ב-7 בבוקר מגיעים ארגזים; ב-9 העובד כבר סידר; וגם יוסף יכול לסדר לפניו', morning.crates === 6 && late.crates === 0 && late.level > 0.9 && mine.crates === 0 && mine.level > 0.9, [morning, late, mine]);
}
const server = await serve(DIST, 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } }); page.setDefaultTimeout(180000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /העסק/.test(m.text()))) errors.push(m.text()); });
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12'); await page.waitForFunction(() => document.body.dataset.state === 'ready');
  const ev = (f, a) => page.evaluate(f, a);
  await ev(() => {
    const T = window.__TC3D, A = T.api, H = window.__H = { I: () => A('city').inside(), E: () => A('economy'), P: () => A('player') };
    try { A('traffic').setDensity(0); } catch { /* */ } try { A('police').setEnabled(false); } catch { /* */ }
    T.step(5); if (H.P().mode() === 'drive') { H.P().exit(); T.step(40); } T.emit('story:chapter', { chapter: 6 }); H.E().add(50000, 'test');
    H.biz = (b) => H.E().businesses().find((x) => x.brand === b);
    H.enter = (b) => { const z = H.biz(b), d = H.I().doors().find((x) => x.bid === z.building); H.d = d; if (!d) return false; H.P().teleport(d.x + d.nx, d.z + d.nz, 0); T.step(3); H.I().enter(d); return true; };
    H.go = (id) => { const a = H.I().actions().find((x) => x.id === id); if (!a) return null; H.I().walkTo(a.x, a.z, Math.PI); T.step(2); return H.I().nearAction(); };
    H.f = () => { T.input.tap('action'); T.step(1); return H.I().menu(); };
  });
  const enter = async (b) => { const r = await ev((b) => window.__H.enter(b), b); await page.waitForFunction(() => { window.__TC3D.step(1); return window.__H.I().inside(); }, null, { polling: 100 }); return r; };
  const leave = async () => { await ev(() => window.__H.I().exit()); await page.waitForFunction(() => { window.__TC3D.step(1); return window.__H.I().state() === 'out'; }, null, { polling: 100 }); };
  const settle = () => page.waitForFunction(() => { window.__TC3D.step(1); return !window.__H.P().wardrobe.busy(); }, null, { polling: 100 });

  // ---------- כובעים + קיטור ----------
  ok('כובעי הדר: דלת אמיתית, נכנסים', await enter('hats'));
  const hat = await ev(() => { const H = window.__H, I = H.I(), W = H.P().wardrobe, m0 = H.E().money(); I.openShop(); const t = I.menu(); I.choose(/^כובעים/); const list = I.menu(); I.choose(/רחבת שוליים/); return { t, n: list && list.options.length, paid: m0 - H.E().money(), worn: W.worn().hat }; });
  ok('קונים מגבעת: שילמו 320 והיא על יוסף', hat.paid === 320 && hat.worn === 'hat-wide', hat); await settle();
  ok('הכובעים, המצחיות והכיפות בתפריט', hat.t && ['כובעים', 'כיפות'].every((q) => hat.t.options.some((o) => o.includes(q))), hat.t && hat.t.options);
  const st = await ev(() => { const H = window.__H; const near = H.go('steam'), m = H.f(), l = H.I().choose(/למעלה/); return { near, m, l, brim: H.P().wardrobe.worn().brim, look: H.P().wardrobe.look().outfit.hatBrim }; });
  ok('קיטור: F ליד הדוד מעצב את השוליים', st.near === 'steam' && st.brim === 'brim-up' && st.look === 'up', st); await settle();

  // ---------- קניית החנות ----------
  const s0 = await ev(() => { const H = window.__H; return { near: H.go('owner'), own: H.I().own(), m: H.f(), money: H.E().money(), z: H.biz('hats') }; });
  ok('לוח "למכירה" ליד הדלפק: מחיר והכנסה בתפריט', s0.near === 'owner' && s0.m && s0.m.title.includes('₪600') && s0.m.title.includes('₪10'), s0.m && s0.m.title);
  const s1 = await ev(() => { const H = window.__H; H.I().choose(/לקנות את החנות/); window.__TC3D.step(30); const grant = window.__TC3D.events(300).filter((e) => e.type === 'business:milestone').reduce((n, e) => n + (e.data || e.payload || e).bonus, 0); return { money: H.E().money(), owned: H.E().own('hats'), own: H.I().own(), grant }; });
  // בעסק הראשון יש גם מענק על אבן הדרך (economy/holdings.js) — הוא נספר בנפרד
  ok('קנינו: הכסף ירד במחיר (פחות המענק על העסק הראשון) והחנות של יוסף', s1.owned && s1.grant > 0 && s0.money - s1.money === s0.z.price - s1.grant, [s0.money, s1.money, s1.grant]);
  const staff = await page.waitForFunction(() => { window.__TC3D.step(6); return window.__H.I().own().staff; }, null, { polling: 100, timeout: 30000 }).then(() => true, () => false); // הדמות נבנית ב-Worker
  ok('ארגזי סחורה הגיעו, והעובד הנוסף במקום', s1.own.crates === 6 && staff, { ...s1.own, staff });
  const s2 = await ev(() => { const H = window.__H, near = H.go('crates'); H.f(); window.__TC3D.step(240); return { near, crates: H.I().own().crates }; });
  ok('F ליד הארגזים: הסחורה עוברת למדפים', s2.near === 'crates' && s2.crates === 0, s2);
  const s3 = await ev(() => { const H = window.__H; H.go('owner'); return H.f(); });
  ok('אחרי הקנייה: תפריט ניהול (קופה, שדרוג, עובד, מכירה)', s3 && ['קופה', 'לשדרג', 'עובד', 'למכור'].every((q) => s3.options.some((o) => o.includes(q))), s3 && s3.options);
  const sv = await ev(() => { const s = window.__H.I().save(); window.__H.I().load(JSON.parse(JSON.stringify(s))); const old = { bag: [] }; const t = JSON.parse(JSON.stringify(s)); window.__H.I().load(old); window.__H.I().load(t); return t; });
  ok('שמירה: זוכרת מתי סידרו, ושמירה ישנה נטענת', sv.own && sv.own.hats && Number.isFinite(sv.own.hats.shelved), sv.own); await leave();

  // ---------- תיקים וכלי בית ----------
  ok('ארוז ומוכן: נכנסים', await enter('bags'));
  const bg = await ev(() => { const H = window.__H, I = H.I(); I.openShop(); const m = I.menu(), m0 = H.E().money(); I.choose(/תרמיל כחול/); return { m: m && m.options, paid: m0 - H.E().money(), again: (I.openShop(), I.menu().options.find((o) => /תרמיל כחול/.test(o))) }; });
  ok('קונים תרמיל: שולם, והוא אצל יוסף', bg.paid === 160 && /אצלך עכשיו/.test(bg.again || ''), bg); await leave();
  ok('בית יפה: נכנסים', await enter('homeware'));
  const hm = await ev(() => { const H = window.__H, I = H.I(); I.openShop(); const m0 = H.E().money(); I.choose(/קומקום/); I.openShop(); return { paid: m0 - H.E().money(), again: I.menu().options.find((o) => /קומקום/.test(o)), steams: I.own().steams }; });
  ok('קונים קומקום: שולם, והוא בבית', hm.paid === 120 && /כבר בבית/.test(hm.again || ''), hm); await leave();
  ok('בלי שגיאות', errors.length === 0, errors.slice(0, 4));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e && e.stack || e).slice(0, 700)); }
await browser.close(); console.log(`${res.filter(Boolean).length}/${res.length}`); process.exit(res.every(Boolean) ? 0 : 1);
