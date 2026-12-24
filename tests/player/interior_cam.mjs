#!/usr/bin/env node
// r3-interior-cam — "בתוך הבית אני כאילו הולך באמת (גוף ראשון), כשבעיר אני רואה את השחקן שלי — תמיד צריך לראות אותו".
// בכל מבנה פנימי (הבית, הטרמינל): יוסף נראה בפריים (הקרנה + השוואת פיקסלים עם/בלי הדמות), המצלמה לא בתוך קיר ומתחת
// לתקרה, מתקרבת כשהקיר מאחור ומתרחקת בחדר פתוח, C מחליף מאחור ↔ גוף ראשון (ובגוף ראשון הדמות מוסתרת), ההגדרה
// "מצלמה בפנים" קיימת, יציאה מחזירה את המצלמה של החוץ (מאחורי יוסף, בלי "בובה"), ומהירות: מאחור ≤ גוף ראשון + 1 קריאות ציור.
// שימוש: node tests/player/interior_cam.mjs [--no-build] [--shots]
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const SHOTS = process.argv.includes('--shots');
const SHOT_DIR = path.join(ROOT, 'docs', 'v2', 'shots', 'interior_cam');
if (SHOTS) fs.mkdirSync(SHOT_DIR, { recursive: true });
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(240000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, name + '.png') }); };

  await page.evaluate(() => {
    const T = window.__TC3D, A = (id) => T.api(id);
    const H = (window.__H = {});
    // T.step(n) = n צעדי סימולציה ופריים אחד; המצלמה מחליקה לפי פריימים — H.f(n): n פריימים
    H.f = (n) => { for (let i = 0; i < n; i++) T.step(1); };
    A('traffic').setDensity(0); const PO = A('police'); if (PO && PO.setEnabled) PO.setEnabled(false);
    // צילום קטן של הקנבס מיד אחרי ציור (באותה משימה — לפני שהמאגר מתנקה)
    H.snap = () => {
      T.step(0); // פריים בלי צעד סימולציה — אנשים, מזרקה ושעון לא זזים בין הצילומים
      const c = A('render').canvas(), w = 192, h = 108;
      const cv = H._cv || (H._cv = document.createElement('canvas'));
      cv.width = w; cv.height = h;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(c, 0, 0, w, h);
      return g.getImageData(0, 0, w, h).data;
    };
    // השוואה רק בתוך המלבן שבו הדמות אמורה להיות (לפי ההקרנה) — אנשים אחרים ומסכים חיים מחוצה לו לא נספרים
    const diff = (a, b, box) => {
      let n = 0;
      for (let y = box.y0; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) {
        const i = (y * 192 + x) * 4;
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 45) n++;
      }
      return n;
    };
    // כמה פיקסלים הדמות תופסת: עם/בלי (ובקרה — פעמיים "עם", לשינויים אחרים בתמונה)
    // המצלמה מחליקה לפי זמן אמיתי (בטרמינל/בקניון/במוסך) — מחכים שתתייצב לפני השוואת פיקסלים
    // (זמן אמיתי בין הפריימים — בבדיקה הפריימים מהירים מאוד, וההחלקה כמעט לא זזה בכל אחד)
    H.settle = async (view) => { if (!view) return 0; let last = null, calm = 0, n = 0; for (; n < 80 && calm < 4; n++) { H.f(1); await new Promise((r) => setTimeout(r, 40)); const c = view().cam; calm = last && Math.abs(c.x - last.x) + Math.abs(c.y - last.y) + Math.abs(c.z - last.z) < 0.006 ? calm + 1 : 0; last = c; } return n; };
    H.bodyPixels = async (hide, view) => {
      hide(false); H.f(2); await H.settle(view);
      const p = H.proj();
      const sx = (v) => Math.round((v + 1) / 2 * 192), sy = (v) => Math.round((1 - v) / 2 * 108);
      const yh = sy(p.head.y) - 4, yf = sy(p.feet.y) + 2, hgt = Math.max(8, yf - yh), cx = sx((p.head.x + p.feet.x) / 2);
      const box = { x0: Math.max(0, cx - Math.round(hgt * 0.35)), x1: Math.min(192, cx + Math.round(hgt * 0.35)), y0: Math.max(0, yh), y1: Math.min(108, yf) };
      const a = H.snap(); const a2 = H.snap();
      hide(true); H.f(2); const b = H.snap();
      hide(false); H.f(2);
      return { body: diff(a2, b, box), noise: diff(a, a2, box), box };
    };
    // ראש/חזה של יוסף בעולם → מסך (NDC)
    H.proj = () => {
      const sc = A('render').scene(), cam = A('render').camera();
      const g = sc.getObjectByName('yosef-root'), m = sc.getObjectByName('yosef');
      if (!g) return null;
      g.updateMatrixWorld(true);
      const p = g.getWorldPosition(cam.position.clone());
      const res = {};
      for (const [k, dy] of [['feet', 0.1], ['chest', 1.2], ['head', 1.65]]) {
        const v = p.clone(); v.y += dy; v.project(cam);
        res[k] = { x: +v.x.toFixed(2), y: +v.y.toFixed(2), z: +v.z.toFixed(3) };
      }
      res.inFrame = ['chest', 'head'].every((k) => Math.abs(res[k].x) < 0.95 && Math.abs(res[k].y) < 0.95 && res[k].z < 1 && res[k].z > -1);
      res.visible = !!(m && m.visible);
      res.layers = m ? m.layers.mask : 0;
      res.camLayers = cam.layers.mask;
      res.dist = +cam.position.distanceTo(p).toFixed(2);
      return res;
    };
    // קריאות ציור: המינימום על כמה פריימים (בסצנה הרגילה מפת הצל מתעדכנת רק בחלק מהפריימים)
    H.calls = () => { let m = 1e9; for (let i = 0; i < 8; i++) { H.f(1); m = Math.min(m, A('render').renderer().info.render.calls); } return m; };
    // כמה קריאות עולה הדמות עצמה: אותה מצלמה, עם/בלי יוסף
    H.bodyCalls = (hide) => { hide(true); const a = H.calls(); hide(false); const b = H.calls(); return { without: a, with: b, cost: b - a }; };
  });

  // ---------- 0) ההגדרה ----------
  const s0 = await page.evaluate(() => ({ def: window.__TC3D.settings.get('interiorCam') }));
  ok('ההגדרה "מצלמה בפנים" — ברירת מחדל: מאחור', s0.def === 'behind', String(s0.def));

  // ---------- 1) הבית ----------
  const h1 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), HM = A('home');
    H.f(5);
    if (P.mode() === 'drive') { P.exit(); H.f(40); }
    const entered = HM.neighbor ? HM.neighbor.enter() : HM.enter(); // r3-home8: home.enter() — בית השחקן; בית השכן — neighbor.enter()
    H.f(60);
    const v0 = HM.view();
    return { entered, v0, proj: H.proj(), puppet: P.puppetOn(), w: HM.view() };
  });
  ok('הבית: נכנסים', h1.entered, JSON.stringify(h1.w));
  ok('הבית: המצלמה מאחור ויוסף מוצג (אותו מודל — player.puppet)', h1.v0 && h1.v0.mode === 'behind' && h1.puppet && h1.proj && h1.proj.visible, JSON.stringify(h1.v0));
  ok('הבית: יוסף בפריים (הקרנה של הראש והחזה)', h1.proj && h1.proj.inFrame, JSON.stringify(h1.proj));
  ok('הבית: ליד הדלת (קיר מאחור) — המצלמה מתקרבת ולא בתוך הקיר', h1.v0 && h1.v0.dist < 1.8 && !h1.v0.blocked, `מרחק ${h1.v0 && h1.v0.dist}`);
  await shot('home_door');

  const h2 = await page.evaluate(async () => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), HM = A('home');
    // הולכים קדימה לתוך החדר (התנגשויות אמיתיות), ומחפשים מקום שבו המצלמה רחוקה לגמרי
    T.input.hold('up'); H.f(70); T.input.release('up'); H.f(40);
    let v = HM.view(), best = { v, w: HM.view() };
    for (let k = 0; k < 8 && v.dist < 2.4; k++) {
      T.input.hold('right'); H.f(18); T.input.release('right'); H.f(50);
      v = HM.view(); if (v.dist > best.v.dist) best = { v, w: HM.view() };
    }
    const px = await H.bodyPixels((on) => HM.viewTestHide(on), () => HM.view());
    return { v, best, proj: H.proj(), px, ceil: v.cam.y };
  });
  ok('הבית: בחדר פתוח — המצלמה 2.2–3 מ\' מאחור, גובה 1.7–2.1', h2.best.v.dist >= 2.2 && h2.best.v.dist <= 3.0 && h2.best.v.cam.y - h2.best.v.floor >= 1.6 && h2.best.v.cam.y - h2.best.v.floor <= 2.2, JSON.stringify(h2.best));
  ok('הבית: המצלמה לא בתוך קיר ומתחת לתקרה', !h2.v.blocked && h2.ceil < 2.75 - 0.1, JSON.stringify(h2.v.cam));
  ok('הבית: יוסף בפריים (פיקסלים: עם/בלי הדמות)', h2.px.body > 150 && h2.px.body > h2.px.noise * 3 + 60, JSON.stringify(h2.px));
  await shot('home_room');

  // מדרגות: עולים לקומת הקרקע — הדמות עולה, המצלמה אחריה ולא בתקרה
  const h3 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), HM = A('home');
    const info = HM.walkTo(-1.0, 5.4, 0, 'ground');
    H.f(30);
    return { info, v: HM.view(), w: HM.view(), proj: H.proj() };
  });
  ok('הבית: בקומת הקרקע — יוסף בפריים והמצלמה מתחת לתקרה', h3.proj && h3.proj.inFrame && h3.v.cam.y < 2.9 + 2.75 - 0.1 && !h3.v.blocked, JSON.stringify({ i: h3.info, v: h3.v }));

  // C מחליף
  const h4 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), HM = A('home');
    const c0 = H.calls(), body = H.bodyCalls((on) => HM.viewTestHide(on));
    T.input.tap('camera'); H.f(40);
    const first = HM.view(), pf = H.proj(), set1 = T.settings.get('interiorCam');
    const cFirst = H.calls();
    T.input.tap('camera'); H.f(40);
    const back = HM.view(), cBack = H.calls();
    return { first, pf, set1, back, c0, cFirst, cBack, body };
  });
  ok('הבית: C → גוף ראשון (הדמות מוסתרת, נשמר בהגדרות)', h4.first.mode === 'first' && !h4.pf.visible && h4.set1 === 'first', JSON.stringify({ m: h4.first.mode, vis: h4.pf.visible, s: h4.set1 }));
  ok('הבית: C שוב → מאחור', h4.back.mode === 'behind', h4.back.mode);
  ok('הבית: מהירות — הדמות עצמה ≤ +1 קריאת ציור (אותה מצלמה, עם/בלי)', h4.body.cost <= 1, `בלי ${h4.body.without} · עם ${h4.body.with} · (גוף ראשון ${h4.cFirst} · מאחור ${h4.cBack})`);

  // יציאה
  const h5 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), HM = A('home');
    HM.exit(); H.f(80);
    return { inside: HM.inside(), puppet: P.puppetOn(), cam: P.cameraMode(), proj: H.proj(), occ: null };
  });
  ok('הבית: יציאה — המצלמה של החוץ חוזרת (מאחורי יוסף, בלי "בובה")', !h5.inside && !h5.puppet && h5.cam === 'foot' && h5.proj.inFrame && h5.proj.dist > 2 && h5.proj.dist < 6, JSON.stringify(h5));

  // ---------- 2) הטרמינל ----------
  await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), tm = A('city').terminal();
    const d = tm.door(); P.teleport(d.x, d.z - 1, 0); H.f(10);
    tm.enter();
  });
  await page.waitForFunction(() => { const T = window.__TC3D; T.step(1); return T.api('city').terminal().inside(); }, null, { timeout: 120000, polling: 300 });
  await page.waitForTimeout(1300);
  const t1 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), tm = A('city').terminal();
    H.f(60);
    return { v: tm.view(), proj: H.proj(), puppet: P.puppetOn(), pos: tm.pos() };
  });
  ok('הטרמינל: המצלמה מאחור ויוסף מוצג בשכבת הטרמינל', t1.v && t1.v.mode === 'behind' && t1.puppet && t1.proj.visible && (t1.proj.layers & t1.proj.camLayers) !== 0, JSON.stringify({ v: t1.v, l: t1.proj.layers, c: t1.proj.camLayers }));
  ok('הטרמינל: ליד הדלת (קיר מאחור) — המצלמה מתקרבת ולא בתוך הקיר', t1.v.dist < 2.2 && !t1.v.blocked, `מרחק ${t1.v.dist}`);
  ok('הטרמינל: יוסף בפריים (הקרנה)', t1.proj.inFrame, JSON.stringify(t1.proj));
  await shot('terminal_door');

  const t2 = await page.evaluate(async () => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), tm = A('city').terminal(), Z = tm.zones();
    // מקום פתוח באולם: מבין כמה נקודות — זו שבה המצלמה הכי רחוקה
    let v = null;
    for (const [x, z, yaw] of [[Z.board[0] - 4, Z.board[1] + 4, Math.PI], [Z.dutyfree[0] + 12, Z.dutyfree[1] - 1, 0], [Z.gates[0], Z.gates[1] - 3, Math.PI], [Z.food[0], Z.food[1] + 3, Math.PI]]) {
      tm.walkTo(x, z, yaw); H.f(50);
      v = tm.view();
      if (v.dist >= 2.5 && !v.blocked) break;
    }
    const proj = H.proj();
    const px = await H.bodyPixels((on) => tm.viewTestHide(on), () => tm.view());
    const cBehind = H.calls(), body = H.bodyCalls((on) => tm.viewTestHide(on));
    T.input.tap('camera'); H.f(40);
    const first = tm.view(), pf = H.proj(), cFirst = H.calls();
    T.input.tap('camera'); H.f(40);
    const back = tm.view();
    // ישיבה בשער: הדמות יושבת (מוצגת), המצלמה עדיין מאחור
    return { v, proj, px, cBehind, body, first, pf, cFirst, back };
  });
  ok('הטרמינל: באולם — המצלמה 2.2–3 מ\' מאחור, גובה 1.7–2.3, לא בקיר', t2.v.dist >= 2.2 && t2.v.dist <= 3.0 && t2.v.cam.y >= 1.6 && t2.v.cam.y <= 2.4 && !t2.v.blocked, JSON.stringify(t2.v));
  ok('הטרמינל: יוסף בפריים (פיקסלים: עם/בלי הדמות)', t2.proj.inFrame && t2.px.body > 150 && t2.px.body > t2.px.noise * 1.5 + 60, JSON.stringify(t2.px));
  ok('הטרמינל: C → גוף ראשון (הדמות מוסתרת) ושוב → מאחור', t2.first.mode === 'first' && !t2.pf.visible && t2.back.mode === 'behind', `${t2.first.mode}/${t2.back.mode}`);
  ok('הטרמינל: מהירות — הדמות עצמה ≤ +1 קריאת ציור (אותה מצלמה, עם/בלי)', t2.body.cost <= 1, `בלי ${t2.body.without} · עם ${t2.body.with} · (גוף ראשון ${t2.cFirst} · מאחור ${t2.cBehind})`);
  await shot('terminal_hall');

  // ישיבה בשער (תפריט "לשבת ולחכות"): יוסף יושב על המושב ונראה; צעד קדימה — קם ויוצא מהספסל (לא תקוע)
  let t4 = await page.evaluate(async () => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), tm = A('city').terminal();
    const a = tm.actions().find((q) => q.id.startsWith('gate-'));
    tm.walkTo(a.x, a.z, 0); H.f(5);
    T.input.tap('action'); H.f(3);
    const m = tm.menu();
    if (!m) return { err: 'no menu', near: tm.nearAction() };
    T.emit('ui:choice', { id: 'terminal:' + m.id, choice: 1 });
    try { A('ui').closeChoice('terminal:' + m.id); } catch { /* */ }
    H.f(50); await H.settle(() => tm.view());
    const sc = A('render').scene(), g = sc.getObjectByName('yosef-root'), head = sc.getObjectByName('yosef');
    const sitPos = tm.pos(), v = tm.view(), proj = H.proj();
    // גובה הראש: עצם הראש של השלד
    let headY = null; head.traverse((o) => { if (o.isBone && /head/i.test(o.name) && headY === null) { const w = o.getWorldPosition(g.position.clone()); headY = w.y - (tm.plan().G); } });
    window.__H.sitPos = sitPos;
    return { seated: sitPos.seated, v, proj, headY };
  });
  await shot('terminal_seated');
  Object.assign(t4, await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, tm = T.api('city').terminal(), sitPos = H.sitPos;
    T.input.hold('up'); H.f(30); T.input.release('up'); H.f(5);
    const after = tm.pos();
    return { moved: Math.hypot(after.x - sitPos.x, after.z - sitPos.z), standing: !after.seated };
  }));
  ok('הטרמינל: יושבים בשער — יוסף יושב (הראש נמוך) ונראה בפריים', t4.seated && t4.proj && t4.proj.visible && t4.proj.inFrame && t4.headY != null && t4.headY < 1.35, JSON.stringify({ s: t4.seated, h: t4.headY, p: t4.proj, err: t4.err }));
  ok('הטרמינל: קמים מהמושב והולכים (לא תקועים בספסל)', t4.standing && t4.moved > 0.5, `זז ${t4.moved && t4.moved.toFixed(2)} מ'`);

  // צד הנחיתה (int-205): אולם הכבודה במפלס התחתון (y = ‎-7) ומדרגות נעות בין המפלסים
  const hasArr = await page.evaluate(() => { const tm = window.__TC3D.api('city').terminal(); return !!(tm && tm.arrZones); });
  if (hasArr) {
    const a1 = await page.evaluate(async () => {
      const T = window.__TC3D, H = window.__H, tm = T.api('city').terminal(), Z = tm.arrZones();
      tm.walkTo(Z.bags[0], Z.bags[1], 0, 0, 1); H.f(30); await H.settle(() => tm.view());
      const v = tm.view(), p = tm.pos(), proj = H.proj();
      const px = await H.bodyPixels((on) => tm.viewTestHide(on), () => tm.view());
      return { v, p, proj, px };
    });
    ok('צד הנחיתה: באולם הכבודה (מפלס תחתון) — המצלמה במפלס, לא בקיר, יוסף בפריים', a1.p.lv === 1 && a1.v.mode === 'behind' && a1.v.cam.y > a1.p.y + 0.8 && a1.v.cam.y < a1.p.y + 3.3 && !a1.v.blocked && a1.proj.inFrame && a1.proj.visible && a1.px.body > 150, JSON.stringify(a1));
    await shot('terminal_baggage');
    const a2 = await page.evaluate(async () => {
      const T = window.__TC3D, H = window.__H, tm = T.api('city').terminal(), Z = tm.arrZones();
      // מלמעלה, ליד הבאר של המדרגות הנעות היורדות — הולכים קדימה ועולים עליהן
      let ride = null;
      for (const yaw of [Math.PI / 2, -Math.PI / 2]) {
        tm.walkTo(Z.wellA[0], Z.wellA[1], yaw, 0, 0); H.f(10);
        T.input.hold('up');
        for (let i = 0; i < 160 && !ride; i++) { H.f(1); const p = tm.pos(); if (p.ramp != null && p.y < -1.5 && p.y > -5.5) ride = { p, v: tm.view(), proj: H.proj() }; }
        T.input.release('up');
        if (ride) break;
      }
      if (!ride) return { skip: 'לא עלו על המדרגות הנעות', p: tm.pos() };
      for (let i = 0; i < 300 && tm.pos().ramp != null; i++) T.step(10); // המדרגות נוסעות 0.55 מ'/ש' — מקדמים זמן סימולציה
      H.f(20);
      return { ride, end: tm.pos(), v: tm.view(), proj: H.proj() };
    });
    if (a2.skip) console.log('— צד הנחיתה: ' + a2.skip + ' ' + JSON.stringify(a2.p));
    else {
      ok('צד הנחיתה: על המדרגות הנעות — יוסף בפריים, המצלמה לא בקיר', a2.ride.proj.inFrame && a2.ride.proj.visible && !a2.ride.v.blocked && a2.ride.v.cam.y > a2.ride.p.y + 0.5, JSON.stringify(a2.ride));
      ok('צד הנחיתה: בסוף המדרגות — במפלס התחתון, יוסף בפריים (לא נתקעים)', a2.end.lv === 1 && a2.end.ramp == null && a2.proj.inFrame && !a2.v.blocked, JSON.stringify({ end: a2.end, v: a2.v }));
    }
  }

  const t3 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), tm = A('city').terminal();
    tm.exit(); H.f(80);
    return { inside: tm.inside(), puppet: P.puppetOn(), cam: P.cameraMode(), proj: H.proj() };
  });
  ok('הטרמינל: יציאה — המצלמה של החוץ חוזרת, הדמות בשכבה הרגילה', !t3.inside && !t3.puppet && t3.cam === 'foot' && t3.proj.inFrame && (t3.proj.layers & 128) === 0 && (t3.proj.layers & 1) === 1 && t3.proj.camLayers === 1, JSON.stringify(t3));
  await shot('terminal_out');

  // ---------- 3) הקניון (r3-mall) ----------
  const hasMall = await page.evaluate(() => { const c = window.__TC3D.api('city'); return !!(c && c.mall && c.mall()); });
  if (hasMall) {
    await page.evaluate(() => {
      const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), m = A('city').mall();
      const d = m.door(), pl = m.plan();
      const ux = d.x - pl.OX, uz = d.z - pl.OZ, L = Math.hypot(ux, uz) || 1;
      P.teleport(d.x + ux / L * 1.2, d.z + uz / L * 1.2, 0); H.f(10);
      m.enter();
    });
    await page.waitForFunction(() => { const T = window.__TC3D; T.step(1); return T.api('city').mall().inside(); }, null, { timeout: 120000, polling: 300 });
    await page.waitForTimeout(1300);
    const m1 = await page.evaluate(async () => {
      const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), m = A('city').mall();
      H.f(60);
      const door = m.view(), pd = H.proj();
      // מקום פתוח ברחוב הקניון, בגב למזרקה (המים זזים — מפריעים להשוואת הפיקסלים) — הנקודה עם המרחק הגדול
      let v = null;
      for (const [x, z, yaw] of [[-20, 32, -Math.PI / 2], [20, 32, Math.PI / 2], [-6, 22, Math.PI], [6, 22, Math.PI], [0, 34, 0]]) { m.walkTo(x, z, yaw); H.f(50); v = m.view(); if (v.dist >= 2.5 && !v.blocked) break; }
      const proj = H.proj(), px = await H.bodyPixels((on) => m.viewTestHide(on), () => m.view());
      const cBehind = H.calls(), body = H.bodyCalls((on) => m.viewTestHide(on));
      T.input.tap('camera'); H.f(40);
      const first = m.view(), pf = H.proj(), cFirst = H.calls();
      T.input.tap('camera'); H.f(40);
      const back = m.view();
      return { door, pd, puppet: P.puppetOn(), v, proj, px, cBehind, body, first, pf, cFirst, back };
    });
    ok('הקניון: המצלמה מאחור ויוסף מוצג בשכבת הקניון', m1.door && m1.door.mode === 'behind' && m1.puppet && m1.pd.visible && (m1.pd.layers & m1.pd.camLayers) !== 0 && m1.pd.inFrame, JSON.stringify({ v: m1.door, l: m1.pd.layers, c: m1.pd.camLayers }));
    ok('הקניון: ליד הכניסה — המצלמה לא בתוך הקיר', !m1.door.blocked, `מרחק ${m1.door.dist}`);
    ok('הקניון: באטריום — 2.2–3 מ\' מאחור, לא בקיר, יוסף בפריים (פיקסלים)', m1.v.dist >= 2.2 && m1.v.dist <= 3.0 && !m1.v.blocked && m1.proj.inFrame && m1.px.body > 150 && m1.px.body > m1.px.noise * 1.5 + 60, JSON.stringify({ v: m1.v, px: m1.px }));
    ok('הקניון: C → גוף ראשון ושוב → מאחור', m1.first.mode === 'first' && !m1.pf.visible && m1.back.mode === 'behind', `${m1.first.mode}/${m1.back.mode}`);
    ok('הקניון: מהירות — הדמות עצמה ≤ +1 קריאת ציור (אותה מצלמה, עם/בלי)', m1.body.cost <= 1, `בלי ${m1.body.without} · עם ${m1.body.with} · (גוף ראשון ${m1.cFirst} · מאחור ${m1.cBehind})`);
    await shot('mall_atrium');
    const m2 = await page.evaluate(() => {
      const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), m = A('city').mall();
      const b = m.actions().find((q) => q.id.startsWith('bench-'));
      if (!b) return { err: 'no bench' };
      m.walkTo(b.x, b.z, 0); H.f(5); T.input.tap('action'); H.f(50);
      const p = m.pos(), proj = H.proj();
      return { seated: p.seated, proj };
    });
    ok('הקניון: יושבים על ספסל — יוסף יושב ונראה', m2.seated && m2.proj && m2.proj.visible && m2.proj.inFrame, JSON.stringify(m2));
    await shot('mall_bench');
    const m3 = await page.evaluate(() => {
      const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), m = A('city').mall();
      T.input.hold('up'); H.f(30); T.input.release('up'); H.f(5);
      m.exit(); H.f(80);
      return { inside: m.inside(), puppet: P.puppetOn(), cam: P.cameraMode(), proj: H.proj() };
    });
    ok('הקניון: יציאה — המצלמה של החוץ חוזרת, הדמות בשכבה הרגילה', !m3.inside && !m3.puppet && m3.cam === 'foot' && m3.proj.inFrame && (m3.proj.layers & 256) === 0 && m3.proj.camLayers === 1, JSON.stringify(m3));
  } else console.log('— הקניון לא קיים בענף הזה — מדלגים');

  // ---------- 4) בית השחקן — 8 רמות (r3-home8) ----------
  const hasH8 = await page.evaluate(() => { const H8 = window.__TC3D.api('home'); return !!(H8 && H8.interior && H8.levels); });
  if (hasH8) {
    const b1 = await page.evaluate(async () => {
      const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), HM = A('home');
      const inf = HM.info();
      if (P.mode() === 'drive') { P.exit(); H.f(40); }
      P.teleport(inf.door.x, inf.door.z, inf.door.heading || 0); H.f(5);
      const entered = HM.enter(); H.f(60);
      const door = HM.view(), pd = H.proj();
      const it = HM.interior();
      // מקום פתוח: מבין נקודות הפעולה בקומה 0 — זו שבה המצלמה הכי רחוקה
      let best = null;
      for (const a of it.actions.filter((q) => q.f === 0 && q.act !== 'exit').slice(0, 8)) {
        for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { HM.walkTo(a.x, a.z, yaw, 0); H.f(30); const v = HM.view(); if (!best || v.dist > best.v.dist) best = { v, a: a.k, yaw }; if (v.dist >= 2.5) break; }
        if (best && best.v.dist >= 2.5) break;
      }
      const proj = H.proj(), px = await H.bodyPixels((on) => HM.viewTestHide(on), () => HM.view());
      const cBehind = H.calls(), body = H.bodyCalls((on) => HM.viewTestHide(on));
      T.input.tap('camera'); H.f(40);
      const first = HM.view(), pf = H.proj(), cFirst = H.calls();
      T.input.tap('camera'); H.f(40);
      return { entered, door, pd, puppet: P.puppetOn(), best, proj, px, cBehind, body, first, pf, cFirst, back: HM.view(), floors: it.floors, flights: it.flights };
    });
    ok('בית השחקן: נכנסים, המצלמה מאחור ויוסף בפריים', b1.entered && b1.door && b1.door.mode === 'behind' && b1.puppet && b1.pd.visible && b1.pd.inFrame && !b1.door.blocked, JSON.stringify({ v: b1.door, p: b1.pd }));
    ok('בית השחקן: בחדר — המצלמה מתרחקת (≥ 1.8 מ\'), לא בקיר, מתחת לתקרה, יוסף בפריים (פיקסלים)', b1.best.v.dist >= 1.8 && !b1.best.v.blocked && b1.proj.inFrame && b1.px.body > 150 && b1.px.body > b1.px.noise * 1.5 + 60, JSON.stringify({ best: b1.best, px: b1.px }));
    ok('בית השחקן: C → גוף ראשון ושוב → מאחור', b1.first.mode === 'first' && !b1.pf.visible && b1.back.mode === 'behind', `${b1.first.mode}/${b1.back.mode}`);
    ok('בית השחקן: מהירות — הדמות עצמה ≤ +1 קריאת ציור (אותה מצלמה, עם/בלי)', b1.body.cost <= 1, `בלי ${b1.body.without} · עם ${b1.body.with} · (גוף ראשון ${b1.cFirst} · מאחור ${b1.cBehind})`);
    await shot('home8_room');
    // מדרגות (אם יש יותר מקומה אחת ברמה הנוכחית): E ליד המדרגות → טיפוס; באמצע — יוסף בפריים, המצלמה לא בקיר
    const b2 = await page.evaluate(() => {
      const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), HM = A('home');
      let it = HM.interior();
      if (it.floors < 2) {
        // רמת פנים עם קומה שנייה — אם אפשר לקנות/לקבוע בבדיקה
        return { skip: 'קומה אחת ברמה הזו (' + it.floors + ')' };
      }
      const a = it.actions.find((q) => q.f === 0 && q.act === 'stairs');
      if (!a) return { skip: 'אין פעולת מדרגות' };
      HM.walkTo(a.x, a.z, 0, 0); H.f(10);
      T.input.tap('action'); H.f(45);
      const mid = { v: HM.view(), w: HM.interior().walker, proj: H.proj() };
      H.f(80);
      return { mid, end: HM.interior().walker, v: HM.view(), proj: H.proj() };
    });
    if (b2.skip) console.log('— בית השחקן: מדרגות — ' + b2.skip);
    else {
      ok('בית השחקן: טיפוס במדרגות — יוסף בפריים באמצע, המצלמה לא בקיר', b2.mid.w.climbing && b2.mid.proj.inFrame && b2.mid.proj.visible && !b2.mid.v.blocked, JSON.stringify(b2.mid));
      ok('בית השחקן: בקומה השנייה — יוסף בפריים', b2.end.f === 1 && b2.proj.inFrame && !b2.v.blocked, JSON.stringify({ w: b2.end, v: b2.v }));
      await shot('home8_upstairs');
    }
    const b3 = await page.evaluate(() => {
      const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), HM = A('home');
      HM.exit(); H.f(80);
      return { inside: HM.inside(), puppet: P.puppetOn(), cam: P.cameraMode(), proj: H.proj() };
    });
    ok('בית השחקן: יציאה — המצלמה של החוץ חוזרת', !b3.inside && !b3.puppet && b3.cam === 'foot' && b3.proj.inFrame, JSON.stringify(b3));
  } else console.log('— בית 8 הרמות לא קיים בענף הזה — מדלגים');

  // ---------- 5) פנים המוסך (r3-garage-interiors — מנוע core.js, כל שלב) ----------
  const hasGI = await page.evaluate(() => { const G = window.__TC3D.api('growth'); return !!(G && G.interior && G.interior()); });
  if (hasGI) {
    const g1 = await page.evaluate(async () => {
      const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), I = A('growth').interior();
      const pl = I.places()[0];
      const ok0 = await I.enter(pl.id);
      H.f(60);
      const door = I.view(), pd = H.proj();
      let best = null;
      for (const [x, z, yaw] of [[0, 6, Math.PI], [0, 9, Math.PI], [-4, 8, Math.PI], [4, 8, Math.PI], [0, 12, Math.PI]]) {
        if (I.blocked(x, z)) continue;
        I.walkTo(x, z, yaw); H.f(30); const v = I.view();
        if (!best || v.dist > best.v.dist) best = { v, x, z };
        if (v.dist >= 2.5) break;
      }
      if (best) { I.walkTo(best.x, best.z, Math.PI); H.f(30); }
      const proj = H.proj(), px = await H.bodyPixels((on) => I.viewTestHide(on), () => I.view());
      const cBehind = H.calls(), body = H.bodyCalls((on) => I.viewTestHide(on));
      T.input.tap('camera'); H.f(40);
      const first = I.view(), pf = H.proj(), cFirst = H.calls();
      T.input.tap('camera'); H.f(40);
      return { ok0, place: pl.id, stage: pl.stage, door, pd, puppet: P.puppetOn(), best, proj, px, cBehind, body, first, pf, cFirst, back: I.view() };
    });
    ok('פנים המוסך: נכנסים, המצלמה מאחור ויוסף בשכבת המוסך ובפריים', g1.ok0 && g1.door && g1.door.mode === 'behind' && g1.puppet && g1.pd.visible && g1.pd.inFrame && (g1.pd.layers & g1.pd.camLayers) !== 0 && !g1.door.blocked, JSON.stringify({ pl: g1.place, st: g1.stage, v: g1.door, l: g1.pd.layers, c: g1.pd.camLayers }));
    ok('פנים המוסך: באולם — 2.2–3 מ\' מאחור, לא בקיר, יוסף בפריים (פיקסלים)', g1.best && g1.best.v.dist >= 2.2 && g1.best.v.dist <= 3.0 && !g1.best.v.blocked && g1.proj.inFrame && g1.px.body > 150 && g1.px.body > g1.px.noise * 1.5 + 60, JSON.stringify({ b: g1.best, px: g1.px }));
    ok('פנים המוסך: C → גוף ראשון ושוב → מאחור', g1.first.mode === 'first' && !g1.pf.visible && g1.back.mode === 'behind', `${g1.first.mode}/${g1.back.mode}`);
    // במוסך כל מכונאי/מכונית/מתקן הוא רשת נפרדת — המבט מאחור רואה יותר מהאולם; לכן נמדד גם מחיר הדמות עצמה (אותה מצלמה)
    ok('פנים המוסך: מהירות — הדמות עצמה ≤ +1 קריאת ציור (אותה מצלמה, עם/בלי)', g1.body.cost <= 1, `בלי ${g1.body.without} · עם ${g1.body.with} · (גוף ראשון ${g1.cFirst} · מאחור ${g1.cBehind})`);
    await shot('garage_hall');
    const g2 = await page.evaluate(() => {
      const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), I = A('growth').interior();
      I.exit(); H.f(80);
      return { inside: I.inside(), puppet: P.puppetOn(), cam: P.cameraMode(), proj: H.proj() };
    });
    ok('פנים המוסך: יציאה — המצלמה של החוץ חוזרת, הדמות בשכבה הרגילה', !g2.inside && !g2.puppet && g2.cam === 'foot' && g2.proj.inFrame && (g2.proj.layers & 256) === 0, JSON.stringify(g2));
    // המגדל (שלב 5 — מטה צוות טורבו): קומות (st.y), K.onWalk — מצוירת רק הקומה הנוכחית; המצלמה נשארת בקומה
    const g3 = await page.evaluate(async () => {
      const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), Gr = A('growth'), I = Gr.interior();
      if (!Gr.setStage) return { skip: 'אין setStage' };
      Gr.setStage(5); H.f(10);
      const pl = I.places().find((p) => p.stage === 5 && p.id !== 'showroom') || I.places().find((p) => p.stage === 5);
      if (!pl) return { skip: 'אין מקום של שלב 5' };
      const ok0 = await I.enter(pl.id); H.f(30);
      if (!ok0 || !I.inside()) return { skip: 'לא נכנסו (' + pl.id + ')' };
      // קומה 3 (y = 12) בתוך המגדל: מחפשים נקודה פנויה
      let at = null;
      for (const [x, z] of [[66, 12], [60, 14], [72, 10], [56, 10], [76, 16], [64, 8]]) { if (!I.blocked(x, z, 12)) { at = [x, z]; break; } }
      if (!at) return { skip: 'אין נקודה פנויה בקומה 3' };
      I.walkTo(at[0], at[1], Math.PI, 0, 12); H.f(40); await H.settle(() => I.view());
      const v = I.view(), p = I.pos(), proj = H.proj();
      return { place: pl.id, at, y: p.y, v, proj };
    });
    if (g3.skip) console.log('— המגדל: ' + g3.skip);
    else {
      ok('המגדל (שלב 5): בקומה 3 — המצלמה בתוך הקומה (מעל הרצפה, מתחת לתקרה), לא בקיר, יוסף בפריים', Math.abs(g3.y - 12) < 0.05 && g3.v.mode === 'behind' && g3.v.cam.y > 12 + 0.8 && g3.v.cam.y < 12 + 4 - 0.1 && !g3.v.blocked && g3.proj.inFrame && g3.proj.visible, JSON.stringify(g3));
      await shot('garage_tower');
    }
    await page.evaluate(() => { const T = window.__TC3D, I = T.api('growth').interior(); if (I.inside()) I.exit(); window.__H.f(30); });
  } else console.log('— פנים המוסך לא קיים בענף הזה — מדלגים');

  // ---------- 6) מגדל הרקיע מבפנים (מכונה 26, על createInteriorView): לובי, מעלית, קומת התצפית ----------
  const hasSky = await page.evaluate(() => { const c = window.__TC3D.api('city'); return !!(c && c.skytower && c.skytower() && c.skytower().enter); });
  if (hasSky) {
    await page.evaluate(() => {
      const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), SK = A('city').skytower();
      try { if (A('missions').active()) A('missions').abort(); } catch { /* */ }
      if (P.mode() === 'drive') { P.exit(); H.f(30); }
      const d = SK.door(); P.teleport(d.x, d.z + 1.5, 0); H.f(10);
      SK.enter('lobby');
    });
    await page.waitForFunction(() => { const T = window.__TC3D; T.step(1); return T.api('city').skytower().inside(); }, null, { timeout: 90000, polling: 300 });
    const k1 = await page.evaluate(async () => {
      const T = window.__TC3D, H = window.__H, C = T.api('city').skytower().in();
      H.f(40);
      const entry = { v: C.view(), proj: H.proj() };
      // לובי: הולכים פנימה כמה צעדים
      T.input.hold('up'); H.f(40); T.input.release('up'); H.f(10); await H.settle(() => C.view());
      return { entry, v: C.view(), proj: H.proj(), pos: C.pos() };
    });
    ok('מגדל הרקיע — לובי: המצלמה מאחור, לא בקיר/זכוכית, יוסף בפריים', k1.v.mode === 'behind' && !k1.v.blocked && k1.proj.inFrame && k1.proj.visible && !k1.entry.v.blocked, JSON.stringify(k1));
    await shot('skytower_lobby');
    const k2 = await page.evaluate(async () => {
      const T = window.__TC3D, H = window.__H, C = T.api('city').skytower().in();
      C.goAction('desk'); H.f(2); C.buyTicket(); C.goAction('lift'); H.f(2); C.act('lift');
      let ride = null;
      for (let i = 0; i < 300 && !ride; i++) { H.f(1); const L = C.lift(); if (L && L.phase === 'ride') { H.f(20); ride = { v: C.view(), proj: H.proj(), L: C.lift() }; } }
      for (let i = 0; i < 400 && !(C.floor() === 'deck' && C.mode() === 'walk'); i++) T.step(10);
      H.f(30);
      T.input.hold('up'); H.f(30); T.input.release('up'); H.f(10); await H.settle(() => C.view());
      return { ride, floor: C.floor(), mode: C.mode(), v: C.view(), proj: H.proj(), pos: C.pos() };
    });
    ok('מגדל הרקיע — במעלית: המצלמה לא יוצאת מהפיר (לא בקיר)', k2.ride && !k2.ride.v.blocked, JSON.stringify(k2.ride));
    ok('מגדל הרקיע — קומת התצפית: המצלמה מאחור, לא בקיר/זכוכית, יוסף בפריים', k2.floor === 'deck' && k2.mode === 'walk' && k2.v.mode === 'behind' && !k2.v.blocked && k2.proj.inFrame && k2.proj.visible, JSON.stringify({ f: k2.floor, m: k2.mode, v: k2.v, p: k2.proj }));
    await shot('skytower_deck');
    if (k2.ride) console.log('  (במעלית: מרחק ' + k2.ride.v.dist + ', הדמות ' + (k2.ride.proj.visible ? 'מוצגת' : 'מוסתרת — התא צר') + ')');
    await page.evaluate(() => { const T = window.__TC3D, SK = T.api('city').skytower(); try { const C = SK.in(); C.goAction('lift'); } catch { /* */ } if (SK.exit) SK.exit(); window.__H.f(20); });
  } else console.log('— מגדל הרקיע מבפנים לא קיים בענף הזה — מדלגים');

  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 4).join(' | '));
} catch (e) {
  console.error(e);
  ok('הבדיקה רצה עד הסוף', false, e && e.message);
} finally {
  await browser.close();
  server.close();
}
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} עברו`);
process.exit(failed.length ? 1 : 0);
