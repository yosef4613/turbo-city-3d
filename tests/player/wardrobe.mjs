#!/usr/bin/env node
// בגדים ותספורת (player/wardrobe.js): קונים בחנות → הכסף יורד, יוסף נראה אחרת מיד, זה נשמר ונטען, בלי דליפות ובלי קומפילציה.
// שימוש: node tests/player/wardrobe.mjs [--no-build] [--shots <תיקייה>] [--async]   (‎TC3D_DIST — בנייה אחרת; ‎--async — הלולאה האמיתית: הבנייה ב-Worker)
import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv;
if (!av.includes('--no-build')) execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });
const SH = av.includes('--shots') ? av[av.indexOf('--shots') + 1] : null, ASYNC = av.includes('--async'); if (SH) fs.mkdirSync(SH, { recursive: true });
let bad = 0, n = 0; const ok = (t, v, x = '') => { n++; if (!v) bad++; console.log((v ? '✓ ' : '✗ ') + t + (x !== '' ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : '')); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } }); page.setDefaultTimeout(200000);
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/KHR_parallel/.test(m.text())) return; if (m.type() === 'error' || /בגדים:|העסק:|THREE.*(shader|Program)/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12' + (ASYNC ? '&run&realidle' : '')); await page.waitForFunction(() => document.body.dataset.state === 'ready');
  await page.evaluate(() => {
    const T = window.__TC3D, A = (id) => T.api(id), I = () => A('city').inside(); const R = () => A('render').renderer();
    const W0 = () => A('player').wardrobe;
    window.H = { T, A, I, W: () => A('player').wardrobe, prog: () => R().info.programs.length, mem: () => ({ ...R().info.memory }),
      mesh: () => { let m = null; A('render').scene().traverse((o) => { if (o.isSkinnedMesh && o.name === 'yosef') m = o; }); return m; }, count: () => { let c = 0; A('render').scene().traverse((o) => { if (o.name === 'yosef') c++; }); return c; },
      step: (k = 30) => { T.step(k); T.render && T.render(); },
buy(id) { const x = W0().items().find((q) => q.id === id), cat = { shirt: 'חולצות', over: 'חליפות', trousers: 'מכנסיים', neck: 'עניבות', hat: 'כובעים', kippah: 'כיפות', glasses: 'משקפיים', hair: 'תספורת', beard: 'זקן' }[x.slot]; if (!I().openShop()) return null; const m0 = I().menu().options; void m0; void cat; return I().choose(new RegExp('^' + x.name)); },
    };
    try { A('traffic').setDensity(0); } catch { /* */ } A('police').setEnabled && A('police').setEnabled(false); T.step(5); if (A('player').mode() === 'drive') { A('player').exit(); T.step(40); } A('economy').add ? A('economy').add(5000, 'test') : 0;
    document.querySelectorAll('.tcui').forEach((e) => { e.style.opacity = 0; });
  });
  const wait = async (f, a) => { for (let i = 0; i < 160; i++) { if (await page.evaluate(f, a)) return true; await page.evaluate((s) => { if (!s) window.H.T.step(2); }, ASYNC); await page.waitForTimeout(60); } return false; };
  const shot = async (name, turn = 90) => { if (!SH) return; await page.evaluate((k) => window.H.step(k), turn); await page.waitForTimeout(150); await page.evaluate(() => window.H.step(1)); fs.writeFileSync(path.join(SH, name + '.jpg'), await page.screenshot({ type: 'jpeg', quality: 85 })); };
  const into = async (brand) => { await page.evaluate((b) => window.H.I().enter(b), brand); const r = await wait(() => window.H.I().inside()); await page.evaluate(() => { const H = window.H, a = H.I().actions()[0]; H.I().walkTo(0, 2.8, Math.PI); H.step(60); void a; }); return r; };
  const out = async () => { await page.evaluate(() => window.H.I().exit()); await wait(() => window.H.I().state() === 'out'); };
  const buy = async (item, cat) => {
    const r = await page.evaluate(([item]) => window.H.buy(item), [item, cat]);
    await wait(() => !window.H.W().busy()); return r;
  };

  const c0 = await page.evaluate(() => ({ items: window.H.W().items().length, worn: window.H.W().worn(), prog: window.H.prog(), count: window.H.count() }));
  ok('הקטלוג והמראה הרגיל', c0.items >= 41 && c0.worn.shirt === 'shirt-white' && c0.count === 1, c0);
  ok('נכנסים לחנות הבגדים', await into('dept'));
  await shot('00_before', 5);
  for (const [brand, list] of [['dept', ['suit-navy', 'tie-wine', 'hat-black', 'tr-navy']], ['sole', ['shoes-brown']], ['eyes', ['gl-round']], ['haircut', ['beard-full']]]) {
    if (brand !== 'dept') { await out(); ok('נכנסים: ' + brand, await into(brand)); }
    for (const id of list) {
      const a = await page.evaluate(() => { const m = window.H.mesh(); return { money: window.H.A('economy').money(), geo: m.geometry.uuid }; });
      const r = await buy(id);
      const b = await page.evaluate((id) => { const H = window.H, m = H.mesh(), x = H.W().items().find((q) => q.id === id); H.step(70); const vw = H.I().view(); return { dist: vw && vw.dist, body: vw && vw.body, money: H.A('economy').money(), geo: m.geometry.uuid, worn: x.worn, price: x.price, count: H.count(), vis: m.visible, layers: m.layers.mask, inside: H.I().inside() }; }, id);
      ok(`${brand}: ${id} — שולם, ויוסף נראה אחרת`, r && a.money - b.money === b.price && a.geo !== b.geo && b.worn && b.count === 1 && b.body && b.dist > 0.8, { ...b, r });
      if (id === 'suit-navy' || id === 'tr-navy' || brand !== 'dept') await shot(brand + '_' + id);
    }
  }
  const again = await page.evaluate(() => { const H = window.H, m0 = H.A('economy').money(); H.W().own('suit-navy'); return { owned: H.W().owned('suit-navy'), m0 }; });
  ok('מה שקנו נשאר בארון', again.owned);
  await out();
  const p1 = await page.evaluate(() => window.H.prog());
  console.log(`  – תוכניות שיידר: ${c0.prog} → ${p1} (כולל הכניסה הראשונה לחנויות)`);
  // דליפות: 6 החלפות הלוך ושוב
  const leak = await page.evaluate(async () => { const H = window.H, w = async (id) => { const p = H.W().wear(id); if (p) await p; H.step(2); }; await w('shirt-white'); H.W().own('shirt-sky'); await w('shirt-sky'); await w('shirt-white'); const a = H.mem(), pa = H.prog(); for (let i = 0; i < 3; i++) { await w('shirt-sky'); await w('shirt-white'); } return { a, b: H.mem(), pa, pb: H.prog() }; });
  ok('6 החלפות בלי דליפה ובלי קומפילציה', leak.b.geometries <= leak.a.geometries && leak.b.textures <= leak.a.textures && leak.pa === leak.pb, leak);
  const off = await page.evaluate(async () => { const H = window.H; const p = H.W().takeOff('hat'); if (p) await p; return { worn: H.W().worn(), ow: H.A('player').openWardrobe() }; });
  ok('מורידים כובע, והארון נפתח', !off.worn.hat && off.ow, off);
  const st = await page.evaluate(async () => { const H = window.H; H.T.save('wear'); await H.W().wear('shirt-sky'); const mid = H.W().worn().shirt; H.T.load('wear'); for (let i = 0; i < 40 && (H.W().busy() || H.W().worn().shirt !== 'shirt-white'); i++) await new Promise((r) => setTimeout(r, 50)); return { mid, now: H.W().worn() }; });
  ok('שמירה וטעינה', st.mid === 'shirt-sky' && st.now.shirt === 'shirt-white' && st.now.over === 'suit-navy', st);
  const of = await page.evaluate(async () => { const H = window.H, P = H.A('player'), g0 = H.mesh().geometry.uuid; if (!P.setOutfit) return null; const n0 = P.outfit(), a = P.setOutfit('turbo'), id = P.outfit(); for (let i = 0; i < 80 && H.W().busy(); i++) await new Promise((r) => setTimeout(r, 50)); H.step(2); const g1 = H.mesh().geometry.uuid, b = P.setOutfit('mine'); return { n0, a, id, changed: g0 !== g1, b, back: P.outfit(), over: H.W().worn().over, list: P.outfits().map((o) => o.id) }; });
  ok('הארון בבית: outfits / outfit / setOutfit מעל אותה מלתחה', of && of.n0 === 'mine' && of.a && of.id === 'turbo' && of.changed && of.b && of.back === 'mine' && of.over === 'suit-navy', of);
  await wait(() => !window.H.W().busy());
  // הארון בבית: אותו מלאי — מערכות, מה שנקנה בחנות, ופריט־פריט
  const home = await page.evaluate(async () => {
    const H = window.H, A = H.A, P = A('player'), hi = A('home').info(), w8 = async () => { for (let i = 0; i < 80 && H.W().busy(); i++) await new Promise((r) => setTimeout(r, 50)); };
    P.teleport(hi.door.x, hi.door.z, 0); H.T.step(20); await A('home').enter(); H.T.step(60); for (let i = 0; i < 60 && !(A('home').inside ? A('home').inside() : true); i++) { H.T.step(5); await new Promise((r) => setTimeout(r, 50)); }
    A('home').goToAction('wear'); H.T.step(4); H.T.input.tap('action'); H.T.step(4); const el = document.querySelector('.choice.on'); await w8(); for (let i = 0; i < 400 && [...document.querySelectorAll('.choice.on .sh-card .pic')].some((e) => !e.firstChild); i++) await new Promise((r) => setTimeout(r, 50)); const hp = document.querySelector('.actprompt'); return { menu: el ? el.textContent.replace(/\s+/g, ' ').slice(0, 900) : null, pics: [...document.querySelectorAll('.choice.on .sh-card .pic')].every((e) => e.firstChild), twice: (() => { const s = window.__TC3D.state().ui.shop, k = (s ? s.items : []).map((q) => q.group + '|' + q.name); return k.filter((x, i) => k.indexOf(x) !== i); })(), bare: [...document.querySelectorAll('.choice.on .sh-card')].filter((e) => !e.querySelector('.pic').firstChild).map((e) => e.textContent).slice(0, 6), hint: !!hp && getComputedStyle(hp).visibility !== 'hidden' };
  });
  ok('הארון: אין שני כרטיסים באותו שם באותה קבוצה', home.twice.length === 0, home.twice);
  ok('הבית: הארון פותח תפריט עם מה שנקנה', home.menu && /טורבו/.test(home.menu) && /הבגדים שקניתי/.test(home.menu) && /חליפה כחולה|חליפות, אפודות/.test(home.menu) && home.pics && !home.hint, { pics: home.pics, bare: home.bare, hint: home.hint, menu: (home.menu || '').slice(0, 200) });
  await page.keyboard.press('Digit4'); await page.evaluate(() => window.H.step(4)); await wait(() => !window.H.W().busy());
  const h1 = await page.evaluate(() => window.H.A('player').outfit()); await shot('98_home', 60);
  // הלוח נשאר פתוח, יוסף נראה מלפנים לידו, ואפשר להחליף שוב בלי לפתוח מחדש
  const stay = await page.evaluate(() => { const s = window.H.T.state().ui.shop; return s && { cur: s.cur, on: s.items.filter((q) => q.state).map((q) => q.name) }; });
  ok('הארון נשאר פתוח ומסמן מה לובשים', stay && stay.on.includes('חולצת צוות טורבו') && stay.cur === 'חולצת צוות טורבו', stay);
  await page.keyboard.press('Digit7'); await page.evaluate(() => window.H.step(4)); await wait(() => !window.H.W().busy());
  const h2 = await page.evaluate(() => ({ o: window.H.A('player').outfit(), over: window.H.W().worn().over })); await shot('98_home_suit', 60);
  ok('הבית: מחליפים בארון, וחוזרים לחליפה שנקנתה', h1 === 'turbo' && h2.o === 'mine' && h2.over === 'suit-navy', { h1, ...h2 });
  await page.keyboard.press('KeyE'); await page.evaluate(() => window.H.step(4)); ok('E סוגר את הארון', await page.evaluate(() => !document.querySelector('.choice.on')));
  await page.evaluate(() => { window.H.A('home').exit(); window.H.T.step(60); }); await wait(() => true);
  await shot('99_street', 30);
  ok('אין שגיאות', !errs.length, errs.slice(0, 4));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message.slice(0, 300)); } finally { await browser.close(); await server.close(); }
console.log(`${n - bad}/${n} עברו`); process.exit(bad ? 1 : 0);
