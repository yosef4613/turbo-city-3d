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
const server = await serve(path.join(ROOT, 'dist'), 0);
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
      H.f(1);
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
    H.bodyPixels = (hide) => {
      hide(false); H.f(2);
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
    H.calls = () => { H.f(3); return A('render').renderer().info.render.calls; };
  });

  // ---------- 0) ההגדרה ----------
  const s0 = await page.evaluate(() => ({ def: window.__TC3D.settings.get('interiorCam') }));
  ok('ההגדרה "מצלמה בפנים" — ברירת מחדל: מאחור', s0.def === 'behind', String(s0.def));

  // ---------- 1) הבית ----------
  const h1 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), HM = A('home');
    H.f(5);
    if (P.mode() === 'drive') { P.exit(); H.f(40); }
    const entered = HM.enter();
    H.f(60);
    const v0 = HM.view();
    return { entered, v0, proj: H.proj(), puppet: P.puppetOn(), w: HM.view() };
  });
  ok('הבית: נכנסים', h1.entered, JSON.stringify(h1.w));
  ok('הבית: המצלמה מאחור ויוסף מוצג (אותו מודל — player.puppet)', h1.v0 && h1.v0.mode === 'behind' && h1.puppet && h1.proj && h1.proj.visible, JSON.stringify(h1.v0));
  ok('הבית: יוסף בפריים (הקרנה של הראש והחזה)', h1.proj && h1.proj.inFrame, JSON.stringify(h1.proj));
  ok('הבית: ליד הדלת (קיר מאחור) — המצלמה מתקרבת ולא בתוך הקיר', h1.v0 && h1.v0.dist < 1.6 && !h1.v0.blocked, `מרחק ${h1.v0 && h1.v0.dist}`);
  await shot('home_door');

  const h2 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), HM = A('home');
    // הולכים קדימה לתוך החדר (התנגשויות אמיתיות), ומחפשים מקום שבו המצלמה רחוקה לגמרי
    T.input.hold('up'); H.f(70); T.input.release('up'); H.f(40);
    let v = HM.view(), best = { v, w: HM.view() };
    for (let k = 0; k < 8 && v.dist < 2.4; k++) {
      T.input.hold('right'); H.f(18); T.input.release('right'); H.f(50);
      v = HM.view(); if (v.dist > best.v.dist) best = { v, w: HM.view() };
    }
    const px = H.bodyPixels((on) => HM.viewTestHide(on));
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
    const c0 = H.calls();
    T.input.tap('camera'); H.f(40);
    const first = HM.view(), pf = H.proj(), set1 = T.settings.get('interiorCam');
    const cFirst = H.calls();
    T.input.tap('camera'); H.f(40);
    const back = HM.view(), cBack = H.calls();
    return { first, pf, set1, back, c0, cFirst, cBack };
  });
  ok('הבית: C → גוף ראשון (הדמות מוסתרת, נשמר בהגדרות)', h4.first.mode === 'first' && !h4.pf.visible && h4.set1 === 'first', JSON.stringify({ m: h4.first.mode, vis: h4.pf.visible, s: h4.set1 }));
  ok('הבית: C שוב → מאחור', h4.back.mode === 'behind', h4.back.mode);
  ok('הבית: מהירות — מאחור ≤ גוף ראשון + 1 קריאות ציור', h4.cBack <= h4.cFirst + 1, `גוף ראשון ${h4.cFirst} · מאחור ${h4.cBack}`);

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

  const t2 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), tm = A('city').terminal(), Z = tm.zones();
    // מקום פתוח באולם: מבין כמה נקודות — זו שבה המצלמה הכי רחוקה
    let v = null;
    for (const [x, z, yaw] of [[Z.board[0] - 4, Z.board[1] + 4, Math.PI], [Z.dutyfree[0] + 12, Z.dutyfree[1] - 1, 0], [Z.gates[0], Z.gates[1] - 3, Math.PI], [Z.food[0], Z.food[1] + 3, Math.PI]]) {
      tm.walkTo(x, z, yaw); H.f(50);
      v = tm.view();
      if (v.dist >= 2.5 && !v.blocked) break;
    }
    const proj = H.proj();
    const px = H.bodyPixels((on) => tm.viewTestHide(on));
    const cBehind = H.calls();
    T.input.tap('camera'); H.f(40);
    const first = tm.view(), pf = H.proj(), cFirst = H.calls();
    T.input.tap('camera'); H.f(40);
    const back = tm.view();
    // ישיבה בשער: הדמות יושבת (מוצגת), המצלמה עדיין מאחור
    return { v, proj, px, cBehind, first, pf, cFirst, back };
  });
  ok('הטרמינל: באולם — המצלמה 2.2–3 מ\' מאחור, גובה 1.7–2.3, לא בקיר', t2.v.dist >= 2.2 && t2.v.dist <= 3.0 && t2.v.cam.y >= 1.6 && t2.v.cam.y <= 2.4 && !t2.v.blocked, JSON.stringify(t2.v));
  ok('הטרמינל: יוסף בפריים (פיקסלים: עם/בלי הדמות)', t2.proj.inFrame && t2.px.body > 150 && t2.px.body > t2.px.noise * 1.5 + 60, JSON.stringify(t2.px));
  ok('הטרמינל: C → גוף ראשון (הדמות מוסתרת) ושוב → מאחור', t2.first.mode === 'first' && !t2.pf.visible && t2.back.mode === 'behind', `${t2.first.mode}/${t2.back.mode}`);
  ok('הטרמינל: מהירות — מאחור ≤ גוף ראשון + 1 קריאות ציור', t2.cBehind <= t2.cFirst + 1, `גוף ראשון ${t2.cFirst} · מאחור ${t2.cBehind}`);
  await shot('terminal_hall');

  // ישיבה בשער (תפריט "לשבת ולחכות"): יוסף יושב על המושב ונראה; צעד קדימה — קם ויוצא מהספסל (לא תקוע)
  let t4 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), tm = A('city').terminal();
    const a = tm.actions().find((q) => q.id.startsWith('gate-'));
    tm.walkTo(a.x, a.z, 0); H.f(5);
    T.input.tap('action'); H.f(3);
    const m = tm.menu();
    if (!m) return { err: 'no menu', near: tm.nearAction() };
    T.emit('ui:choice', { id: 'terminal:' + m.id, choice: 1 });
    try { A('ui').closeChoice('terminal:' + m.id); } catch { /* */ }
    H.f(50);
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
    const m1 = await page.evaluate(() => {
      const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player'), m = A('city').mall();
      H.f(60);
      const door = m.view(), pd = H.proj();
      // האטריום: מקום פתוח (מזרקה מקדימה) — מחפשים את הנקודה עם המרחק הגדול
      let v = null;
      for (const [x, z, yaw] of [[-6, 22, 0], [6, 22, 0], [-20, 32, Math.PI / 2], [20, 32, -Math.PI / 2], [0, 34, 0]]) { m.walkTo(x, z, yaw); H.f(50); v = m.view(); if (v.dist >= 2.5 && !v.blocked) break; }
      const proj = H.proj(), px = H.bodyPixels((on) => m.viewTestHide(on));
      const cBehind = H.calls();
      T.input.tap('camera'); H.f(40);
      const first = m.view(), pf = H.proj(), cFirst = H.calls();
      T.input.tap('camera'); H.f(40);
      const back = m.view();
      return { door, pd, puppet: P.puppetOn(), v, proj, px, cBehind, first, pf, cFirst, back };
    });
    ok('הקניון: המצלמה מאחור ויוסף מוצג בשכבת הקניון', m1.door && m1.door.mode === 'behind' && m1.puppet && m1.pd.visible && (m1.pd.layers & m1.pd.camLayers) !== 0 && m1.pd.inFrame, JSON.stringify({ v: m1.door, l: m1.pd.layers, c: m1.pd.camLayers }));
    ok('הקניון: ליד הכניסה — המצלמה לא בתוך הקיר', !m1.door.blocked, `מרחק ${m1.door.dist}`);
    ok('הקניון: באטריום — 2.2–3 מ\' מאחור, לא בקיר, יוסף בפריים (פיקסלים)', m1.v.dist >= 2.2 && m1.v.dist <= 3.0 && !m1.v.blocked && m1.proj.inFrame && m1.px.body > 150 && m1.px.body > m1.px.noise * 1.5 + 60, JSON.stringify({ v: m1.v, px: m1.px }));
    ok('הקניון: C → גוף ראשון ושוב → מאחור', m1.first.mode === 'first' && !m1.pf.visible && m1.back.mode === 'behind', `${m1.first.mode}/${m1.back.mode}`);
    ok('הקניון: מהירות — מאחור ≤ גוף ראשון + 1 קריאות ציור', m1.cBehind <= m1.cFirst + 1, `גוף ראשון ${m1.cFirst} · מאחור ${m1.cBehind}`);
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
