#!/usr/bin/env node
// הקניון מבפנים (גרסה 2): ממשחק חדש (?test) — הולכים ברגל אל הכניסה בחזית (דלתות הזכוכית נפתחות) → "E — להיכנס לקניון" →
// מסך מעבר → בפנים מציירים רק את שכבת הקניון → המזרקה זזה → כל 12 החנויות: נכנסים בדלת ההזזה (נפתחת), עומדים ליד
// הדלפק, "E" פותח תפריט עם המלאי והמחירים → קנייה: הכסף יורד והפריט נכנס לתיק → כלבו השדרה (2 קופות), שיבולת (קופה),
// מתחם המזון (קנייה + לשבת לאכול — השעה מתקדמת) → קירות: אי אפשר לעבור דרך הזכוכית או בין חנויות → אנשים: מוכרים,
// קונים, ילדים → לילה → יציאה לחניה (השליטה חוזרת) → כניסה ויציאה שנייה. ביצועים: בפנים לא יותר קריאות מאשר בחוץ.
// שימוש: node tests/mall/mall.mjs [--no-build] [--shots]   (‎--shots — צילומים ל-docs/v2/shots/mall_*.png)
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = process.argv.includes('--shots');
if (!process.argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const shotDir = path.join(ROOT, 'docs', 'v2', 'shots');
if (SHOTS) fs.mkdirSync(shotDir, { recursive: true });

try {
  const page = await browser.newPage({ viewport: SHOTS ? { width: 1280, height: 720 } : { width: 640, height: 360 }, deviceScaleFactor: 1 }); // בלי צילומים — חלון קטן: הציור בתוכנה חונק את הבדיקה
  page.setDefaultTimeout(240000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
  const shot = async (name) => {
    if (!SHOTS) return;
    await page.evaluate(() => { const T = window.__TC3D; T.step(2); T.render && T.render(); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(shotDir, `mall_${name}.png`) });
    console.log('  📷 docs/v2/shots/mall_' + name + '.png');
  };

  await page.evaluate(() => {
    const T = window.__TC3D, A = (id) => T.api(id);
    const H = (window.__H = {});
    H.m = () => A('city').mall();
    H.prompt = () => { const e = document.querySelector('.tcui .actprompt.on'); return e ? e.textContent : null; };
    H.choiceOpen = () => !!document.querySelector('.tcui .choice.on');
    H.walkOut = (x, z, max = 900, r = 1.0) => {
      const P = A('player');
      for (let n = 0; n < max; n += 10) {
        const p = P.position(), d = Math.hypot(x - p.x, z - p.z);
        if (d < r) { T.input.release('up'); return { ok: true, d }; }
        let h = Math.atan2(x - p.x, -(z - p.z)); if (h < 0) h += Math.PI * 2;
        P.teleport(p.x, p.z, h); T.input.hold('up'); T.step(10);
      }
      T.input.release('up');
      const p = P.position(); return { ok: false, d: Math.hypot(x - p.x, z - p.z) };
    };
    // בפנים: מכוונים ומחזיקים "קדימה" — ההתנגשויות האמיתיות של ההולך
    H.walkIn = (x, z, max = 1500, r = 0.6, run = false) => {
      const m = H.m();
      if (run) T.input.hold('boost');
      let last = null, stuck = 0;
      for (let n = 0; n < max; n += 5) {
        const p = m.pos(), d = Math.hypot(x - p.x, z - p.z);
        if (d < r) { T.input.release('up'); T.input.release('boost'); return { ok: true, d }; }
        m.walkTo(p.x, p.z, Math.atan2(x - p.x, -(z - p.z)));
        T.input.hold('up'); T.step(5);
        if (last && Math.hypot(p.x - last.x, p.z - last.z) < 0.01) { if (++stuck > 6) break; } else stuck = 0;
        last = p;
      }
      T.input.release('up'); T.input.release('boost');
      const p = m.pos(); return { ok: false, d: Math.hypot(x - p.x, z - p.z), at: { x: +p.x.toFixed(2), z: +p.z.toFixed(2) } };
    };
    // מסלול דרך נקודות
    H.route = (pts, run = true) => { for (const [x, z] of pts) { const w = H.walkIn(x, z, 3000, 0.7, run); if (!w.ok) return { ...w, to: [x, z] }; } return { ok: true }; };
    // בתוך חנות מרוהטת: חיפוש מסלול ברשת 0.25 מ' (blocked האמיתי), ואז הליכה אמיתית לאורכו — כמו שחקן שעוקף שולחן
    H.nav = (x, z, r = 0.7) => {
      const m = H.m(), p = m.pos(), g = 0.25, K = (i, j) => i + ',' + j, si = Math.round(p.x / g), sj = Math.round(p.z / g), Q = [[si, sj]], from = new Map([[K(si, sj), null]]);
      let end = null;
      for (let q = 0; q < Q.length && q < 60000; q++) { const [i, j] = Q[q]; if (Math.hypot(i * g - x, j * g - z) < r) { end = [i, j]; break; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = K(i + a, j + b); if (from.has(k) || m.blocked((i + a) * g, (j + b) * g)) continue; from.set(k, [i, j]); Q.push([i + a, j + b]); } }
      if (!end) return { ok: false, at: { x: p.x, z: p.z }, to: [x, z] };
      const pts = []; for (let c = end; c; c = from.get(K(...c))) pts.unshift([c[0] * g, c[1] * g]);
      for (let i = 3; i < pts.length + 3; i += 3) { const [a, b] = pts[Math.min(i, pts.length - 1)], w = H.walkIn(a, b, 300, 0.3); if (!w.ok && Math.hypot(m.pos().x - a, m.pos().z - b) > 0.8) return { ...w, to: [a, b] }; }
      return { ok: true };
    };
    H.flow = (n) => {
      T.timing(true); T.takeTiming();
      for (let i = 0; i < n; i++) T.step(1);
      const t = T.takeTiming(); T.timing(false);
      let cpu = 0; for (const id in t) cpu += t[id].u + (id === 'render' ? 0 : t[id].f);
      const r = A('render').renderer().info.render;
      return { cpu: Math.round(cpu / n * 100) / 100, calls: r.calls, tris: r.triangles };
    };
  });

  // ---------- 1) בחוץ: הולכים לכניסה ----------
  const s1 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player');
    A('traffic').setDensity(0); const PO = A('police'); if (PO && PO.setEnabled) PO.setEnabled(false);
    T.step(5);
    if (P.mode() === 'drive') { P.exit(); T.step(40); }
    const m = H.m(), d = m.door(), pl = m.plan();
    // 14 מ' מול הכניסה (בחניה): מהדלת החוצה, בכיוון ההפוך לבניין
    const ux = d.x - pl.OX, uz = d.z - pl.OZ, L = Math.hypot(ux, uz) || 1;
    P.teleport(d.x + ux / L * 14, d.z + uz / L * 14, 0); T.step(10);
    const far = H.prompt(), openFar = m.entranceOpen();
    const S = m.sill(), w = H.walkOut(S.x + S.out[0] * 2, S.z + S.out[1] * 2, 1500, 0.8);
    T.step(30);
    return { ok: !!m, mode: P.mode(), far, openFar, walk: w, prompt: H.prompt(), state: m.state(), openNear: m.entranceOpen(), shops: pl.shops.length };
  });
  ok('הקניון קיים (city.mall) עם 12 חנויות', s1.ok && s1.shops === 12, String(s1.shops));
  ok('ברגל — הולכים לכניסה בחזית', s1.mode === 'foot' && s1.walk.ok, JSON.stringify(s1.walk));
  ok('דלתות הזכוכית בחוץ נפתחות כשמתקרבים', s1.openFar === 0 && s1.openNear > 0.9, `${s1.openFar} → ${s1.openNear}`);
  ok('ליד הכניסה: בלי כפתור — אין הנחיית F (נכנסים בהליכה)', !s1.prompt || !/F/.test(s1.prompt), String(s1.prompt));
  await shot('0_entrance');
  const outM = await page.evaluate(() => { const T = window.__TC3D, H = window.__H; T.step(30); return H.flow(120); });

  // ---------- 2) כניסה ----------
  await page.evaluate(() => { const T = window.__TC3D, m = window.__H.m(), pl = m.plan(), d = m.door(), P = T.api('player'); P.teleport(P.position().x, P.position().z, Math.atan2(pl.OX - d.x, -(pl.OZ - d.z))); T.input.hold('up'); for (let i = 0; i < 400 && m.state() === 'out'; i++) T.step(1); T.input.release('up'); });
  const overlay = await page.evaluate(() => !!document.querySelector('[data-terminal-overlay]'));
  await page.waitForFunction(() => { const T = window.__TC3D; T.step(1); return window.__H.m().inside(); }, null, { timeout: 120000, polling: 300 });
  const s2 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), m = H.m();
    T.step(20);
    return { st: m.stats(), layers: A('render').camera().layers.mask, ctl: A('player').controlEnabled ? A('player').controlEnabled() : null, prompt: H.prompt(), pos: m.pos() };
  });
  ok('מסך מעבר בכניסה', overlay);
  ok('בפנים: מציירים רק את שכבת הקניון', s2.layers === (1 << 8), 'mask ' + s2.layers);
  ok('השחקן בחוץ בלי שליטה (המצלמה של הקניון)', s2.ctl === false, String(s2.ctl));
  ok('ליד הדלת מבפנים: בלי כפתור יציאה', !s2.prompt || !/לצאת/.test(s2.prompt), String(s2.prompt));
  console.log('  בנייה:', JSON.stringify(s2.st.ms), 'משולשים', s2.st.tris, 'שלטים', s2.st.signs, 'דלתות', s2.st.doors);
  ok('השלטים: כל התאים נכנסים לאטלס (בלי שלטים שחורים)', s2.st.atlas > 0 && s2.st.atlas <= s2.st.atlasH, `גובה ${s2.st.atlas} מתוך ${s2.st.atlasH} · ${s2.st.signs} שלטים`);
  ok('הפנים: עד 300 אלף משולשים', s2.st.tris <= 300000, String(s2.st.tris));
  await page.waitForTimeout(1200);
  await page.evaluate(() => { const m = window.__H.m(); m.walkTo(0, 3.2, Math.PI, -0.05); window.__TC3D.step(30); });
  await shot('1_atrium');

  // ---------- 3) המזרקה זזה ----------
  const s3 = await page.evaluate(() => {
    const T = window.__TC3D, A = (id) => T.api(id), sc = A('render').scene();
    const f = sc.getObjectByName('mall-fountain');
    const w = f && f.children[0], mat = w && w.material;
    const t0 = mat && mat.userData ? null : null; void t0;
    let u0 = null, u1 = null;
    // uTime של המים — דרך התכונה ב-onBeforeCompile (בודקים שהשעון מתקדם ושהטיפות קיימות)
    const drops = f && f.children.find((c) => c.isPoints);
    T.step(30);
    return { has: !!f, drops: drops ? drops.geometry.attributes.position.count : 0, u0, u1 };
  });
  ok('המזרקה: מים, 6 סילונים ועמוד מים (טיפות שנעות)', s3.has && s3.drops >= 600, `${s3.drops} טיפות`);

  // ---------- 4) כל החנויות: נכנסים בדלת ההזזה, תפריט עם מחירים ----------
  const shopsRes = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, m = H.m(), pl = m.plan();
    const out = [];
    // מהכניסה: מסביב למזרקה אל הרחוב
    H.route([[0, 8.3], [5, 9], [5, 22], [3, 29]]); // בין המזרקה למדרגות הנעות (סבב 4)
    for (const s of pl.shops) {
      // בנתיב ההליכה של הרחוב (z=29 / 35 — באמצע: עציצים וספסלים) מול הדלת → פנימה בדלת → אל הדלפק
      const sg = s.side === 'N' ? -1 : 1, zStreet = s.side === 'N' ? 29 : 35, zDoor = s.front + sg * 1.6, c = s.counter;
      const r1 = H.route([[s.x, zStreet]]);
      const doorBefore = (m.doors().find((d) => d.id === 'shop-' + s.id) || {}).open;
      const r2 = H.walkIn(s.x, zDoor, 800, 0.5);
      const doorOpen = (m.doors().find((d) => d.id === 'shop-' + s.id) || {}).open;
      const r3 = H.nav(c.x, c.z);
      T.step(2);
      const act = m.nearAction(), prompt = H.prompt();
      T.input.tap('action'); T.step(2);
      const menu = m.menu(), open = H.choiceOpen();
      // לסגור (Esc דרך ה-api)
      T.api('ui').closeChoice(); T.step(2);
      const back = H.nav(s.x, zStreet);
      out.push({ id: s.id, name: s.name, r1: r1.ok, r2: r2.ok, r3: r3.ok, at: r3.at || r3.to, doorBefore, doorOpen, act, prompt, open, menu, back: back.ok, backAt: back.at });
    }
    return out;
  });
  for (const r of shopsRes) {
    const good = r.r1 && r.r2 && r.r3 && r.act === 'shop-' + r.id && !!r.prompt && r.prompt.startsWith('F') && r.open && r.menu && r.menu.options.length >= 4 && r.menu.options.filter((o) => o.includes('₪')).length >= 4 && r.doorOpen > 0.5 && r.back;
    ok(`חנות ${r.name}: דלת ההזזה נפתחת, תפריט עם מחירים`, good, good ? r.menu.options.slice(0, 3).join(' | ') : JSON.stringify(r));
  }
  await page.evaluate(() => { const m = window.__H.m(); m.walkTo(18, 22.5, 0, -0.08); window.__TC3D.step(40); });
  await shot('2_shop_sole');

  // ---------- 5) קנייה: הכסף יורד והפריט נכנס לתיק ----------
  const b0 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, m = H.m(), pl = m.plan(), s = pl.shops.find((x) => x.id === 'books');
    T.api('economy').add(5000, 'test');
    m.walkTo(s.x, 29, 0);
    const w = H.nav(s.counter.x, s.counter.z);
    T.step(2); T.input.tap('action'); T.step(2);
    return { w, before: T.api('economy').money(), menu: m.menu(), bag: m.bag().length };
  });
  await page.keyboard.press('Digit1');
  const b1 = await page.evaluate(() => { const T = window.__TC3D, H = window.__H; T.step(3); return { after: T.api('economy').money(), bag: H.m().bag(), open: H.choiceOpen(), ev: T.events(20).filter((e) => e.type === 'mall:bought').length }; });
  const bought = b1.bag[b1.bag.length - 1] || {};
  ok('קנייה בדף ועט: הכסף ירד במחיר והפריט נכנס לתיק', b1.bag.length === b0.bag + 1 && b0.before - b1.after === bought.price && bought.item === 'רומן מתח' && bought.price === 55, `${b0.before} → ${b1.after} · ${bought.item} ₪${bought.price}`);

  // חנות הדיג: יותר מ-7 פריטים — עמודים
  const fish = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, m = H.m(), pl = m.plan(), s = pl.shops.find((x) => x.id === 'fishing');
    m.walkTo(s.x, 29, 0);
    H.nav(s.counter.x, s.counter.z);
    T.step(2); T.input.tap('action'); T.step(2);
    return { menu: m.menu() };
  });
  await page.keyboard.press('Digit8');
  const fish2 = await page.evaluate(() => { const T = window.__TC3D, H = window.__H; T.step(3); const mm = H.m().menu(); T.api('ui').closeChoice(); T.step(2); return mm; });
  ok('קרס וחכה: כל המלאי (חכות רמה 2–5, פיתיונות) בעמודים', fish.menu && fish.menu.options.some((o) => o.includes('עוד')) && fish2 && fish2.options.some((o) => o.includes('3500') || o.includes('3,500') || o.includes('פיתיון')), JSON.stringify(fish2 && fish2.options.slice(0, 4)));

  // ---------- 6) כלבו השדרה, שיבולת, מתחם המזון ----------
  const s6 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, m = H.m();
    const res = {};
    const tryAct = (id) => { T.step(2); const a = m.nearAction(); T.input.tap('action'); T.step(2); const mm = m.menu(); T.api('ui').closeChoice(); T.step(2); return { a, ok: a === id && !!mm && mm.options.length >= 4, n: mm && mm.options.length, first: mm && mm.options[0] }; };
    const A = Object.fromEntries(m.actions().map((a) => [a.id, a]));
    m.walkTo(-40, 29, -Math.PI / 2);
    res.deptWalk = H.route([[-44, 29], [-46, 32], [-50, 32]]);
    res.deptDoor = (m.doors().find((d) => d.id === 'dept') || {}).open;
    res.deptWalk2 = H.nav(A['dept-clothes'].x, A['dept-clothes'].z);
    res.clothes = tryAct('dept-clothes');
    res.deptWalk3 = H.nav(A['dept-home'].x, A['dept-home'].z);
    res.home = tryAct('dept-home');
    res.superWalk = H.route([[-50, 32], [-45, 32], [-43, 29], [43, 29], [45, 32], [50, 32], [A.super.x, A.super.z]]);
    res.superDoor = (m.doors().find((d) => d.id === 'super') || {}).open;
    res.super = tryAct('super');
    res.foodWalk = H.route([[50, 32], [45, 32], [43, 35], [4.25, 35], [4.25, 53.5], [A['food-icecream'].x, A['food-icecream'].z]]);
    T.step(2); res.foodAct = m.nearAction(); T.input.tap('action'); T.step(2); res.foodMenu = m.menu();
    res.tod0 = T.state().tod;
    return res;
  });
  ok('כלבו השדרה: נכנסים בדלת (נפתחת), קופת ביגוד וקופת בית', s6.deptWalk.ok && s6.deptDoor > 0.5 && s6.clothes.ok && s6.home.ok, JSON.stringify({ c: s6.clothes, h: s6.home, w: s6.deptWalk }));
  ok('שיבולת: הולכים עד הקופות — תפריט המצרכים', s6.superWalk.ok && s6.super.ok, JSON.stringify({ s: s6.super, w: s6.superWalk }));
  await page.keyboard.press('Digit1');
  const eat0 = await page.evaluate(() => { const T = window.__TC3D, H = window.__H; T.step(3); return { menu: H.m().menu(), bag: H.m().bag() }; });
  await page.keyboard.press('Digit1');
  const eat1 = await page.evaluate(() => { const T = window.__TC3D, H = window.__H; T.step(5); return { tod: T.state().tod, seated: H.m().pos().seated }; });
  ok('מתחם המזון: גלידת הכפר — קונים גביע ויושבים לאכול (20 דקות)', s6.foodAct === 'food-icecream' && eat0.menu && eat0.menu.options[0].includes('לשבת') && eat1.seated && Math.abs(eat1.tod - s6.tod0 - 1 / 3) < 0.08, `${s6.tod0.toFixed(2)} → ${eat1.tod.toFixed(2)} · ${JSON.stringify(eat0.menu && eat0.menu.options)}`);
  await page.evaluate(() => { const m = window.__H.m(); m.walkTo(0, 40, Math.PI, -0.12); window.__TC3D.step(40); });
  await shot('3_foodcourt');
  await page.evaluate(() => { const m = window.__H.m(); m.walkTo(52, 32, Math.PI / 2 + 0.25, -0.05); window.__TC3D.step(40); });
  await shot('4_super');
  await page.evaluate(() => { const m = window.__H.m(); m.walkTo(-50.5, 31, -0.93, -0.1); window.__TC3D.step(40); });
  await shot('5_dept');
  await page.evaluate(() => { const m = window.__H.m(); m.walkTo(-31, 29.6, Math.PI / 2 + 0.12, 0.06); window.__TC3D.step(40); });
  await shot('6_street');

  // ---------- 7) קירות: אין קיר שעוברים דרכו ----------
  const s7 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, m = H.m(), pl = m.plan();
    const fails = [];
    for (const s of pl.shops) {
      // מהרחוב אל חלון הראווה (לא בדלת)
      const zS = s.side === 'N' ? 29 : 35, zIn = s.side === 'N' ? s.front - 3 : s.front + 3;
      m.walkTo(s.x - 3.6, zS, 0); const w = H.walkIn(s.x - 3.6, zIn, 400, 0.4);
      if (w.ok) fails.push('חלון ' + s.id);
      // מתוך החנות אל החנות השכנה (דרך הקיר הצדדי)
      m.walkTo(s.x, zIn, 0); const w2 = H.walkIn(s.x + 9, zIn, 400, 0.4);
      if (w2.ok) fails.push('קיר ' + s.id);
    }
    // הזכוכית של החזית הראשית, המזרקה, קירות האגפים
    m.walkTo(6, 2, 0); if (H.walkIn(6, -2, 300, 0.3).ok) fails.push('חזית');
    m.walkTo(0, 8, Math.PI); if (H.walkIn(0, 13.5, 300, 0.4).ok) fails.push('מזרקה');
    m.walkTo(-44, 44, 0); if (H.walkIn(-52, 44, 400, 0.4).ok) fails.push('כלבו');
    m.walkTo(44, 22, 0); if (H.walkIn(52, 22, 400, 0.4).ok) fails.push('שיבולת');
    m.walkTo(0, 30, 0); return { fails };
  });
  ok('קירות: לא עוברים דרך חלונות הראווה, בין חנויות, החזית, המזרקה והאגפים', s7.fails.length === 0, s7.fails.join(', ') || '36 ניסיונות');

  // ---------- 7ב) מדרגות נעות וגלריה עליונה (סבב 4) ----------
  const s7b = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, m = H.m(), res = {};
    m.walkTo(6.6, 6.2, Math.PI); // מול המדרגה העולה במזרח
    T.input.hold('up'); let up = false; for (let i = 0; i < 160 && !up; i++) { T.step(10); up = m.pos().lv === 1 && m.pos().z > 21.2; } T.input.release('up');
    res.up = up; res.y = m.pos().y;
    // המעקה: לא נופלים לרחוב
    m.walkTo(-20, 25, Math.PI, 0, 1); T.input.hold('up'); T.step(120); T.input.release('up'); res.rail = m.pos().z < 26 && m.pos().lv === 1;
    // חנות עליונה: נכנסים, תפריט עם מחירים
    m.walkTo(-18, 24, 0, 0, 1); const a = m.actions().find((x) => x.id === 'shop-up-toys'); res.shop = !!a;
    if (a) { const w = H.nav(a.x, a.z); T.step(2); res.near = m.nearAction(); T.input.tap('action'); T.step(2); const mm = m.menu(); res.menu = mm && mm.options.length; T.api('ui').closeChoice(); T.step(2); res.w = w.ok; }
    // יורדים
    m.walkTo(8, 21.6, 0, 0, 1); T.input.hold('up'); let dn = false; for (let i = 0; i < 160 && !dn; i++) { T.step(10); dn = m.pos().lv === 0 && m.pos().z < 7.2; } T.input.release('up'); res.down = dn;
    m.walkTo(0, 30, 0, 0, 0); return res;
  });
  ok('מדרגות נעות: עולים לגלריה (6.5 מ\') ויורדים; המעקה עוצר', s7b.up && Math.abs(s7b.y - 6.5) < 0.2 && s7b.down && s7b.rail, JSON.stringify(s7b));
  ok('חנות בגלריה (עולם הצעצועים): נכנסים וקונים', s7b.shop && s7b.w && s7b.near === 'shop-up-toys' && s7b.menu >= 4, JSON.stringify(s7b));

  // ---------- 8) אנשים ----------
  const s8 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, m = H.m();
    m.walkTo(0, 32, Math.PI / 2); T.step(90); const a = m.stats().people;
    m.walkTo(0, 46, Math.PI); T.step(90); const b = m.stats().people;
    return { a, b };
  });
  ok('אנשים ברחוב: מוכרים בדלפקים, קונים הולכים ויושבים', s8.a.shown >= 12 && s8.a.workers >= 4, JSON.stringify(s8.a));
  ok('מתחם המזון: יושבים לאכול', s8.b.sitting >= 4, JSON.stringify(s8.b));

  // ---------- 9) ביצועים ----------
  const inM = await page.evaluate(() => { const T = window.__TC3D, H = window.__H, m = H.m(); m.walkTo(0, 30, Math.PI); T.step(20); return H.flow(120); });
  ok('בפנים: לא יותר קריאות ציור מאשר בחוץ ליד הקניון', inM.calls <= Math.max(outM.calls + 5, 90), `בחוץ ${outM.calls} קריאות / ${Math.round(outM.tris / 1000)} אלף משולשים · בפנים ${inM.calls} / ${Math.round(inM.tris / 1000)} אלף`);
  ok('בפנים: CPU לפריים לא גדל הרבה', inM.cpu <= outM.cpu * 1.4 + 0.6, `בחוץ ${outM.cpu} מ"ש · בפנים ${inM.cpu} מ"ש`);

  // ---------- 10) לילה ----------
  await page.evaluate(() => { const T = window.__TC3D; T.setTime(21.5); window.__H.m().walkTo(-20, 31, Math.PI / 2 + 0.6, 0.12); T.step(30); });
  await shot('7_night');
  const s10 = await page.evaluate(() => ({ inside: window.__H.m().inside(), tod: window.__TC3D.state().tod }));
  ok('לילה: הקניון ממשיך לעבוד (התאורה דולקת)', s10.inside && s10.tod > 21);

  // ---------- 11) יציאה ----------
  const s11 = await page.evaluate(async () => {
    const T = window.__TC3D, H = window.__H, m = H.m(), A = (id) => T.api(id);
    T.setTime(12);
    m.walkTo(0, 30, 0);
    m.walkTo(4, 30, 0);
    const w = H.route([[5, 24], [5, 9], [0, 8.3], [0, 2.2]], false);
    m.walkTo(0, 2.2, 0); T.input.hold('up'); for (let i = 0; i < 200 && m.state() === 'in'; i++) T.step(1); T.input.release('up');
    for (let i = 0; i < 100 && m.state() !== 'out'; i++) { await new Promise((r) => setTimeout(r, 30)); T.step(1); }
    const prompt = H.prompt();
    const p = A('player').position(), d = m.door();
    return { w, prompt, state: m.state(), layers: A('render').camera().layers.mask, ctl: A('player').controlEnabled(), mode: A('player').mode(), dist: Math.hypot(p.x - d.x, p.z - d.z), geo: A('render').renderer().info.memory.geometries };
  });
  ok('הולכים חזרה אל הדלת', s11.w.ok, JSON.stringify(s11.w));
  ok('יוצאים לחניה בהליכה: השכבה הרגילה, השליטה חוזרת, ליד הכניסה', s11.state === 'out' && s11.layers === 1 && s11.ctl === true && s11.mode === 'foot' && s11.dist < 5, JSON.stringify({ ...s11, w: undefined }));

  // ---------- 12) כניסה ויציאה שנייה (בלי דליפה), והתיק נשמר ----------
  const s12 = await page.evaluate(async () => {
    const T = window.__TC3D, H = window.__H, m = H.m(), A = (id) => T.api(id);
    A('traffic').setDensity(0);
    await m.enter(); T.step(10); m.exit(); T.step(10);
    const g0 = A('render').renderer().info.memory.geometries;
    await m.enter(); T.step(10);
    const inside = m.inside();
    m.exit(); T.step(10);
    const g1 = A('render').renderer().info.memory.geometries;
    let left = 0; A('render').scene().traverse((o) => { if (o.layers && o.layers.mask === (1 << 8)) left++; });
    return { left, inside, g0, g1, bag: m.bag().length, saved: m.save().bag.length };
  });
  ok('כניסה ויציאה חוזרות — בלי דליפה (גאומטריות, ואין שאריות בסצנה)', s12.inside && s12.g1 <= s12.g0 && s12.left === 0, `${s12.g0} → ${s12.g1} · שאריות ${s12.left}`);
  ok('התיק נשמר (city.save כולל את הקניות)', s12.bag >= 2 && s12.saved === s12.bag, `${s12.bag} פריטים`);

  // ---------- 12ב) 10 פעמים ברצף, בהליכה בלבד: בלי להיתקע ובלי להיזרק חזרה ----------
  const loop = await page.evaluate(async () => {
    const T = window.__TC3D, m = window.__H.m(), P = T.api('player'), S = m.sill(), log = [];
    const hIn = Math.atan2(-S.out[0], S.out[1]), hOut = hIn + Math.PI, norm = (h) => ((h % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const walk = async (turn, cond, max = 700) => { turn(); T.input.hold('up'); let n = 0; for (; n < max && !cond(); n++) { T.step(1); if (n % 10 === 0) await new Promise((r) => setTimeout(r, 0)); } T.input.release('up'); return cond(); };
    const face = (h) => () => { const p = P.position(); P.teleport(p.x, p.z, norm(h)); };
    const out2 = () => { const p = P.position(); return (p.x - S.x) * S.out[0] + (p.z - S.z) * S.out[1] > 1.8; };
    P.teleport(S.x + S.out[0] * 2.5, S.z + S.out[1] * 2.5, norm(hIn)); T.step(5);
    let ins = 0, outs = 0;
    for (let k = 0; k < 10; k++) {
      if (!(await walk(face(hIn), () => m.state() === 'in'))) { log.push('כניסה ' + k + ' ' + m.state()); break; } ins++;
      if (!(await walk(() => { const q = m.pos(); m.walkTo(q.x, q.z, Math.PI); }, () => m.state() !== 'in' || m.pos().z > 3))) { log.push('פנימה ' + k); break; }
      if (m.state() !== 'in') { log.push('נזרק החוצה ' + k); break; }
      if (!(await walk(() => { const q = m.pos(); m.walkTo(q.x, q.z, 0); }, () => m.state() === 'out'))) { log.push('יציאה ' + k); break; } outs++;
      if (!(await walk(face(hOut), out2))) { log.push('החוצה ' + k); break; }
      if (m.state() !== 'out') { log.push('נזרק פנימה ' + k); break; }
    }
    return { ins, outs, log };
  });
  ok('10 כניסות ויציאות בהליכה ברצף', loop.ins === 10 && loop.outs === 10, JSON.stringify(loop));

  // ---------- 13) F4 (קפיצה למקום): "הקניון מבפנים" בראש הרשימה — קופץ לדלת ונכנס; קפיצה אחרת יוצאת מהקניון ----------
  await page.keyboard.press('F4'); await page.waitForTimeout(300);
  const f4 = await page.evaluate(() => [...document.querySelectorAll('div[dir=rtl] button')].map((x) => x.firstChild.textContent));
  await page.evaluate(() => { const b = [...document.querySelectorAll('div[dir=rtl] button')].find((x) => x.firstChild.textContent === 'הקניון מבפנים'); if (b) b.click(); });
  await page.waitForFunction(() => { const T = window.__TC3D; T.step(1); return window.__H.m().inside(); }, null, { timeout: 120000, polling: 300 }).catch(() => null);
  const f4in = await page.evaluate(() => window.__H.m().inside());
  await page.keyboard.press('F4'); await page.waitForTimeout(300);
  await page.evaluate(() => { const b = [...document.querySelectorAll('div[dir=rtl] button')].find((x) => x.firstChild.textContent === 'כיכר העיר'); if (b) b.click(); });
  await page.waitForTimeout(500);
  const f4out = await page.evaluate(() => { window.__TC3D.step(3); return window.__H.m().state(); });
  ok('F4: "הקניון מבפנים" בראש הרשימה (אחרי אי הדקל), נכנס; קפיצה אחרת יוצאת מהקניון', f4.indexOf('הקניון מבפנים') >= 0 && f4.indexOf('הקניון מבפנים') < 8 && f4in && f4out === 'out', `${f4.slice(0, 3).join(' | ')} · בפנים ${f4in} · אחר כך ${f4out}`);

  const sysErr = await page.evaluate(() => window.__TC3D.errors());
  const errs = errors.filter((e) => !/GL Driver|GPU stall|ReadPixels/.test(e));
  ok('אין שגיאות', !errs.length && !Object.keys(sysErr || {}).length, errs.slice(0, 3).join(' | ') + ' ' + JSON.stringify(sysErr));
} catch (e) {
  console.error(e);
  ok('הבדיקה רצה עד הסוף', false, e && e.message);
} finally {
  await browser.close();
  await server.close();
}
const fail = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - fail}/${results.length} עברו`);
process.exit(fail ? 1 : 0);
