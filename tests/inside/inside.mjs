#!/usr/bin/env node
// הפנים של העסקים בעיר (city/inside): ממשחק חדש (?test) — דלתות בעיר (מאות, לא בתוך בניינים) → נכנסים ויוצאים בהליכה
// דרך הדלת, בלי כפתור (core/walkdoor.js): אין הנחיית F בדלת, טלפורט לאזור הדלת ורכב לא מכניסים, 10 כניסות ויציאות ברצף.
// בפנים: רק שכבת הפנים, בלי שליטה לשחקן שבחוץ, תקציב משולשים וקריאות ציור, מוכר. לכל סוג חדר ב-kinds(): נכנסים בדלת,
// הולכים לדלפק בהתנגשויות אמיתיות, F פותח תפריט עם מחירים, קנייה מורידה את הכסף, אין יציאה דרך הקירות, יוצאים בהליכה.
// שני סיבובים על 6 מותגים — הסיבוב השני לא מוסיף גאומטריות או טקסטורות → בלי שגיאות.
// שימוש: node tests/inside/inside.mjs [--no-build] [--part a|b]   (‎TC3D_DIST=<בנייה> — תיקיית הבנייה)
//   --part a: הדלתות, ההליכה, הדליפות ו-6 החדרים הראשונים · --part b: שאר החדרים. בלי: הכול.
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
/** מקש מספר; במסך עם מחירים הוא רק בוחר, ואז F קונה */
const digit = async (page, n) => { await page.keyboard.press('Digit' + n); if (await page.evaluate(() => window.__TC3D.state().ui.digitPicks)) await page.keyboard.press('KeyF'); };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = process.env.TC3D_DIST || path.join(ROOT, 'dist');
const MAX_TRIS = 8000, MAX_CALLS = 45, LAYER = 1 << 8;
const PART = process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1] : '';
if (PART && PART !== 'a' && PART !== 'b') { console.error('--part a|b'); process.exit(1); }
if (!process.argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
// הקטלוג ומידות החדרים — ישירות מהמקור (לא מההולך, כדי שבדיקת הקירות לא תבדוק את ההולך מול עצמו)
const INSIDE = path.join(ROOT, 'src', 'systems', 'city', 'inside');
const imp = (f) => import(pathToFileURL(path.join(INSIDE, f)).href);
const { CATALOG } = await imp('catalog.js');
const DEFS = {};
for (const f of fs.readdirSync(path.join(INSIDE, 'rooms'))) {
  if (f === 'index.js' || !f.endsWith('.js')) continue;
  const d = (await imp('rooms/' + f)).default;
  if (d && d.id) DEFS[d.id] = { W: d.W, D: d.D, doorX: d.doorX || 0, maxTris: d.maxTris || MAX_TRIS }; // maxTris — תקציב מוצהר לאולם גדול
}

const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const t0 = Date.now();
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(240000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /העסק|פנים העסקים/.test(m.text()))) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });

  await page.evaluate(() => {
    const T = window.__TC3D, A = (id) => T.api(id);
    const H = (window.__H = {});
    H.I = () => A('city').inside();
    H.prompt = () => { const e = document.querySelector('.tcui .actprompt.on'); return e ? e.textContent : null; };
    H.choiceOpen = () => !!document.querySelector('.tcui .choice.on');
    H.overlay = () => !!document.querySelector('[data-terminal-overlay]');
    H.calls = () => A('render').renderer().info.render.calls;
    H.mem = () => { const m = A('render').renderer().info.memory; return { g: m.geometries, t: m.textures }; };
    H.left = () => { let n = 0; A('render').scene().traverse((o) => { if (o.name === 'inside-shop') n++; }); return n; };
    // ברחוב: עומדים מחוץ לדלת (out מ' ממנה), עם הפנים אל הבניין
    H.toDoor = (d, out = 0) => { const P = A('player'); if (P.mode() === 'drive') { P.exit(); T.step(40); } P.teleport(d.x + d.nx * out, d.z + d.nz * out, Math.atan2(-d.nx, d.nz)); T.step(12); };
    // הסף של דלת בחוץ: 0.75 מ' לפני החזית (d עצמה 1.1 מ' ממנה). gap — המרחק מהסף החוצה
    H.gap = (d) => { const p = A('player').position(); return (p.x - (d.x - d.nx * 0.35)) * d.nx + (p.z - (d.z - d.nz * 0.35)) * d.nz; };
    // ברחוב: פונים אל הבניין ומחזיקים "קדימה" — עד שעוברים את הדלת (או שנתקעים)
    H.walkThrough = (d, max = 600) => {
      const P = A('player'), p0 = P.position();
      P.teleport(p0.x, p0.z, Math.atan2(-d.nx, d.nz));
      let last = p0, stuck = 0, prompt = null;
      T.input.hold('up');
      for (let n = 0; n < max && H.I().state() === 'out'; n += 5) {
        T.step(5);
        if (H.I().state() !== 'out') break;
        const g = H.gap(d), t = H.prompt(); if (g < 2 && t) prompt = t;
        const p = P.position();
        if (Math.hypot(p.x - last.x, p.z - last.z) < 0.01) { if (++stuck > 8) break; } else stuck = 0;
        last = p;
      }
      T.input.release('up');
      return { entered: H.I().state() !== 'out', gap: +H.gap(d).toFixed(2), prompt };
    };
    // בפנים: פונים אל דלת היציאה ומחזיקים "קדימה" עד שבחוץ
    H.walkDoorOut = (doorX, max = 300) => {
      const I = H.I(), p = I.pos();
      I.walkTo(p.x, p.z, Math.atan2(doorX - p.x, p.z + 1));
      let prompt = null, last = p, stuck = 0;
      T.input.hold('up');
      for (let n = 0; n < max && I.state() === 'in'; n += 2) {
        T.step(2);
        if (I.state() !== 'in') break;
        const q = I.pos(); if (q.z < 1 && H.prompt()) prompt = H.prompt();
        if (Math.hypot(q.x - last.x, q.z - last.z) < 0.005) { if (++stuck > 15) break; } else stuck = 0;
        last = q;
      }
      T.input.release('up');
      return { exited: I.state() === 'out', at: I.pos(), prompt };
    };
    // מיד אחרי היציאה: איפה השחקן ביחס לסף, ולאן הוא פונה
    H.arrived = (d) => {
      const P = A('player'), p = P.position(), o = H.I().outAt(d), want = o.h, da = Math.atan2(Math.sin(p.heading - want), Math.cos(p.heading - want));
      return { narrow: o.narrow, gap: +H.gap(d).toFixed(2), side: +Math.abs(-(p.x - d.x) * d.nz + (p.z - d.z) * d.nx).toFixed(2), da: +Math.abs(da).toFixed(2), ctl: P.controlEnabled(), mode: P.mode(), layers: A('render').camera().layers.mask, left: H.left() };
    };
    // בפנים: מכוונים ומחזיקים "קדימה" — ההתנגשויות האמיתיות של ההולך
    H.walkIn = (x, z, r = 0.6, chunk = 8, max = 900) => {
      const I = H.I();
      let last = null, stuck = 0;
      for (let n = 0; n < max; n += chunk) {
        const p = I.pos(), d = Math.hypot(x - p.x, z - p.z);
        if (d < r) { T.input.release('up'); return { ok: true, d }; }
        I.walkTo(p.x, p.z, Math.atan2(x - p.x, -(z - p.z)));
        T.input.hold('up'); T.step(chunk);
        if (last && Math.hypot(p.x - last.x, p.z - last.z) < 0.01) { if (++stuck > 4) break; } else stuck = 0;
        last = p;
      }
      T.input.release('up');
      const p = I.pos(), d = Math.hypot(x - p.x, z - p.z);
      return { ok: d < r, d, at: { x: +p.x.toFixed(2), z: +p.z.toFixed(2) } };
    };
    // כל התאים (רשת 0.25 מ') שאפשר להגיע אליהם מהנקודה הנוכחית, לפי blocked() — כולל המסלול אליהם
    H.flood = () => {
      const I = H.I(), s = I.pos(), C = 0.25, key = (i, j) => i + ',' + j;
      const seen = new Map([[key(0, 0), { i: 0, j: 0, x: s.x, z: s.z, from: null }]]), q = [seen.get(key(0, 0))];
      for (let h = 0; h < q.length && q.length < 20000; h++) {
        const c = q[h];
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const i = c.i + di, j = c.j + dj, k = key(i, j);
          if (seen.has(k)) continue;
          const x = s.x + i * C, z = s.z + j * C;
          if (z < 0.3 || I.blocked(x, z) || I.blocked((x + c.x) / 2, (z + c.z) / 2)) continue; // z<0.3 — פתח הדלת: מי שמגיע אליו יוצא
          const n = { i, j, x, z, from: c }; seen.set(k, n); q.push(n);
        }
      }
      return q;
    };
    H.clear = (a, b) => { const I = H.I(), n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05); for (let k = 1; k <= n; k++) if (I.blocked(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n)) return false; return true; };
    // הליכה ליעד: קו ישר, ואם נתקעים — מסלול BFS (מקוצר לקטעים ישרים)
    H.goTo = (x, z, r = 0.6) => {
      const start = H.I().pos();
      const w = H.walkIn(x, z, r);
      if (w.ok) return { ...w, how: 'ישר' };
      const cells = H.flood();
      let goal = null, bd = 1e9;
      for (const c of cells) { const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; goal = c; } }
      if (bd >= r) return { ok: false, d: bd, how: 'אין מסלול', from: start };
      const route = []; for (let c = goal; c; c = c.from) route.unshift(c);
      for (let a = 0; a < route.length - 1;) {
        let b = route.length - 1; while (b > a + 1 && !H.clear(route[a], route[b])) b--;
        // נקודות הביניים בדיוק (5 ס"מ): סטייה גדולה יותר מורידה מהקו הפנוי ונתפסים בפינת רהיט
        const s = H.walkIn(route[b].x, route[b].z, 0.05, 2, 600);
        if (!s.ok) return { ok: false, d: s.d, at: s.at, how: 'BFS נתקע' };
        a = b;
      }
      const p = H.I().pos(), d = Math.hypot(x - p.x, z - p.z);
      return { ok: d < r, d, how: 'BFS' };
    };
    // קירות: כל התאים הנגישים בתוך מידות החדר, ומנקודות קצה הולכים ישר אל כל קיר (ואל הפינות).
    // לעבור את קו הקדמה מותר רק בפתח הדלת (±1 מ'); אם יצאנו דרכו — נכנסים שוב וממשיכים
    H.walls = async (W, D, doorX, brand, bid) => {
      const I = H.I(), again = I.doors().find((d) => d.bid === bid && d.brand === brand) || brand, /* אותו סניף: לפי המותג בלבד נכנסים לסניף הראשי */ cells = H.flood(), atDoor = (p) => Math.abs(p.x - doorX) <= 1;
      const out = (p) => Math.abs(p.x) > W / 2 || p.z > D || (p.z < 0 && !atDoor(p));
      const fails = [];
      const leak = cells.filter(out);
      if (leak.length) fails.push(`${leak.length} תאים נגישים מחוץ לחדר, למשל ${leak[0].x.toFixed(2)},${leak[0].z.toFixed(2)}`);
      const pick = (f) => cells.reduce((a, c) => (f(c) > f(a) ? c : a), cells[0]);
      const dirs = [[-1, 0, 'שמאל'], [1, 0, 'ימין'], [0, -1, 'חזית'], [0, 1, 'אחורי'], [-1, -1, 'פינה'], [1, -1, 'פינה'], [-1, 1, 'פינה'], [1, 1, 'פינה']];
      let tries = 0;
      for (const [dx, dz, name] of dirs) {
        // שתי נקודות התחלה ליד הקיר: הקרובה ביותר אליו בכל אחד משני קצותיו
        const starts = [pick((c) => (c.x * dx + c.z * dz) * 100 + (c.x * dz - c.z * dx)), pick((c) => (c.x * dx + c.z * dz) * 100 - (c.x * dz - c.z * dx))];
        for (const s of starts) {
          if (I.state() !== 'in') await I.enter(again);
          I.walkTo(s.x, s.z, Math.atan2(dx, -dz)); T.input.hold('up'); tries++;
          let last = s;
          for (let k = 0; k < 6; k++) {
            T.step(10);
            if (I.state() !== 'in') { if (!atDoor(last)) fails.push(`${name}: יצאו שלא דרך הדלת, ליד ${last.x.toFixed(2)},${last.z.toFixed(2)}`); break; }
            const p = I.pos(); last = p;
            if (out(p)) { fails.push(`${name}: ${p.x.toFixed(2)},${p.z.toFixed(2)}`); break; }
          }
          T.input.release('up');
        }
      }
      if (I.state() !== 'in') await I.enter(again);
      T.step(5);
      return { fails, tries, cells: cells.length };
    };
  });

  // ---------- 1) הדלתות בעיר ----------
  const s1 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id);
    A('traffic').setDensity(0); const PO = A('police'); if (PO && PO.setEnabled) PO.setEnabled(false);
    T.step(5);
    if (A('player').mode() === 'drive') { A('player').exit(); T.step(40); }
    const I = H.I(); if (!I) return null;
    const city = A('city'), doors = I.doors();
    const bad = doors.filter((d) => !Number.isFinite(d.x) || !Number.isFinite(d.z) || !Number.isFinite(d.nx) || !Number.isFinite(d.nz));
    let inB = null;
    if (typeof city.collidersNear === 'function') {
      inB = doors.filter((d) => [...city.collidersNear(d.x, d.z, 1)].some((b) => typeof b.id === 'number' && !b.rail && d.x > b.minX && d.x < b.maxX && d.z > b.minZ && d.z < b.maxZ)).map((d) => `${d.brand}#${d.bid}`);
    }
    return { n: doors.length, bad: bad.length, inB, kinds: I.kinds(), doors: doors.map((d) => ({ bid: d.bid, brand: d.brand, name: d.name, x: d.x, z: d.z, nx: d.nx, nz: d.nz })) };
  });
  ok('city.inside() קיים', !!s1);
  if (!s1) throw new Error('אין city.inside()');
  ok('בעיר מאות דלתות', s1.n >= 200, String(s1.n));
  ok('לכל דלת x,z (וכיוון) סופיים', s1.n > 0 && s1.bad === 0, `${s1.bad} פגומות`);
  if (s1.inB) ok('לפחות 95% מהדלתות לא בתוך בניין', s1.n > 0 && s1.inB.length <= s1.n * 0.05, `${s1.inB.length}/${s1.n} בתוך בניין${s1.inB.length ? ': ' + s1.inB.slice(0, 5).join(', ') : ''}`);
  else console.log('– דילוג: אין api לבדיקה אם נקודה בתוך בניין (city.collidersNear)');
  const rooms = s1.kinds.map((b) => (CATALOG[b] || {}).room);
  ok('kinds(): סוג אחד לכל חדר בנוי', s1.kinds.length >= 2 && new Set(rooms).size === s1.kinds.length && rooms.every((r) => DEFS[r]), rooms.join(', '));
  // דלת לכל סוג: של המותג עצמו, ואם אין בעיר — מותג אחר עם אותו חדר
  const doorsFor = (brand) => s1.doors.filter((d) => d.brand === brand).concat(s1.doors.filter((d) => d.brand !== brand && (CATALOG[d.brand] || {}).room === CATALOG[brand].room));

  // מחכים (עם צעדים) שהמעבר יסתיים
  const waitState = (want) => page.waitForFunction((want) => { window.__TC3D.step(1); return window.__H.I().state() === want; }, want, { timeout: 30000, polling: 60 }).then(() => true, () => false);
  // דלת שאפשר להגיע אליה ברגל: עומדים מולה וה"דלת הקרובה" היא שלה (בניין עם פנים גדולים קודם לחנות)
  const usableDoor = async (list) => {
    for (const d of list.slice(0, 12)) {
      if (await page.evaluate((d) => { const H = window.__H; H.toDoor(d, 3); window.__TC3D.step(10); const n = H.I().near(); return !!n && n.bid === d.bid; }, d)) return d;
    }
    return null;
  };
  // בתוך החנות → החוצה בהליכה. אם הדלת לא מגיבה: צעדים פנימה וניסיון שני (ונרשם)
  const leave = async (room) => {
    const doorX = DEFS[room].doorX;
    let w = await page.evaluate((x) => window.__H.walkDoorOut(x), doorX), retry = null;
    if (!w.exited) {
      retry = w.at;
      w = await page.evaluate((x) => { const H = window.__H; H.goTo(x, 2.6); return H.walkDoorOut(x); }, doorX);
    }
    return { ...w, retry, exited: w.exited && (await waitState('out')) };
  };

  // ---------- 2) בדלת של "דף ועט" ----------
  const booksAll = s1.doors.filter((d) => d.brand === 'books');
  const books = await usableDoor(booksAll);
  ok('יש בעיר דלת של דף ועט (books) שאפשר להגיע אליה', !!books, `${booksAll.length} דלתות`);
  if (!books) throw new Error('אין דלת books');
  const plain = await usableDoor(s1.doors.filter((d) => !d.biz && d.brand === 'books').concat(s1.doors.filter((d) => !d.biz && DEFS[(CATALOG[d.brand] || {}).room])));
  if (PART !== 'b') {
    // בחנות שאינה עסק של הכלכלה — אין שום הנחיית F (בעסק של הכלכלה מותרת הנחיית ניהול העסק, לא כניסה)
    const q = await page.evaluate(({ books, plain }) => {
      const T = window.__TC3D, H = window.__H, at = (d) => { H.toDoor(d, 0.6); T.step(30); return { prompt: H.prompt(), state: H.I().state() }; };
      return { books: at(books), plain: plain ? at(plain) : null };
    }, { books, plain });
    ok('ליד הדלת של דף ועט: אין הנחיית כניסה', q.books.state === 'out' && !/להיכנס/.test(q.books.prompt || ''), JSON.stringify(q.books));
    if (q.plain) ok('ליד דלת של חנות (לא עסק של הכלכלה): אין הנחיית F', q.plain.state === 'out' && !q.plain.prompt, `${plain.brand} · ${q.plain.prompt}`);

    const s2 = await page.evaluate((d) => {
      const H = window.__H; H.toDoor(d, 4.5);
      const from = +H.gap(d).toFixed(2), w = H.walkThrough(d);
      return { from, ...w };
    }, books);
    const inOk = await waitState('in');
    ok('הולכים מ-5 מ\' אל הדלת — נכנסים', s2.from >= 4.8 && s2.entered && inOk, JSON.stringify(s2));
    ok('בדרך פנימה: בלי הנחיית כניסה', !/להיכנס/.test(s2.prompt || ''), String(s2.prompt));
    if (!inOk) throw new Error('לא נכנסים בהליכה');
    const gone = await page.waitForFunction(() => !window.__H.overlay(), null, { timeout: 8000, polling: 100 }).then(() => true, () => false);
    ok('מסך המעבר נעלם', gone);

    // עומדים בחנות זמן מה (12 שנ' משחק): השליטה בשחקן שבחוץ חייבת להישאר נעולה
    const idle = await page.evaluate(() => {
      const T = window.__TC3D, P = T.api('player');
      const n0 = T.events(200).filter((e) => e.type === 'player:unstuck').length;
      T.step(720);
      const ctl = P.controlEnabled(), p = P.position();
      T.input.hold('up'); for (let i = 0; i < 4; i++) T.step(15); T.input.release('up'); T.step(5);
      const q = P.position();
      return { state: window.__H.I().state(), ctl, outsideMoved: +Math.hypot(q.x - p.x, q.z - p.z).toFixed(2), unstuck: T.events(200).filter((e) => e.type === 'player:unstuck').length - n0 };
    });
    ok('12 שנ\' בתוך החנות: השחקן שבחוץ נשאר בלי שליטה ולא זז', idle.state === 'in' && idle.ctl === false && idle.outsideMoved < 0.05 && idle.unstuck === 0, JSON.stringify(idle));
    const atExit = await page.evaluate((x) => { const T = window.__TC3D, H = window.__H; H.I().walkTo(x, 0.7, 0); T.step(20); return { prompt: H.prompt(), state: H.I().state() }; }, DEFS.books.doorX);
    ok('בפנים ליד הדלת: אין הנחיית "לצאת"', atExit.state === 'in' && !/לצאת/.test(atExit.prompt || ''), String(atExit.prompt));
    await page.evaluate(() => { window.__H.I().exit(); window.__TC3D.step(12); });
    await waitState('out');

    // 10 כניסות ויציאות ברצף: פנימה בהליכה, מיד מסתובבים והחוצה, מתרחקים, וחוזר חלילה
    await page.evaluate((d) => window.__H.toDoor(d, 4.5), books);
    const rows = [];
    for (let i = 0; i < 10; i++) {
      const w = await page.evaluate((d) => window.__H.walkThrough(d), books);
      if (!w.entered || !(await waitState('in'))) { rows.push({ i, fail: 'לא נכנסים', ...w }); break; }
      const o = await leave('books');
      if (!o.exited) { rows.push({ i, fail: 'לא יוצאים', at: o.at }); break; }
      const a = await page.evaluate((d) => window.__H.arrived(d), books);
      // נשארים בחוץ (לא נזרקים חזרה), ואז ממשיכים ישר בהליכה מהבניין
      const after = await page.evaluate((d) => {
        const T = window.__TC3D, H = window.__H, P = T.api('player');
        T.step(60);
        const still = H.I().state(), p = P.position();
        T.input.hold('up'); for (let k = 0; k < 40 && H.gap(d) < 3.5; k++) T.step(5); T.input.release('up'); T.step(10);
        const q = P.position();
        return { still, moved: +Math.hypot(q.x - p.x, q.z - p.z).toFixed(2), gap: +H.gap(d).toFixed(2), state: H.I().state() };
      }, books);
      rows.push({ i, ...a, after, retry: o.retry, exitPrompt: o.prompt });
    }
    const bad = (f) => rows.filter((r) => r.fail || !f(r)), show = (l) => (l.length ? JSON.stringify(l[0]) + ` (${l.length})` : '');
    const stuck = rows.filter((r) => r.fail || r.retry);
    ok('10 כניסות ויציאות בהליכה ברצף, בלי להיתקע', rows.length === 10 && !stuck.length, stuck.length ? `${stuck.length} מחזורים נתקעו, למשל ${JSON.stringify(stuck[0].retry || stuck[0])}` : '10/10');
    let l = bad((r) => r.gap > 1.4 && r.gap < 2 && r.side < 0.5);
    ok('אחרי יציאה: ברחוב, כ-1.6 מ\' מהסף', !l.length, show(l) || rows.map((r) => r.gap).join(' '));
    l = bad((r) => r.da < 0.25);
    ok('אחרי יציאה: עם הגב לבניין', !l.length, show(l));
    l = bad((r) => r.ctl === true && r.mode === 'foot' && r.layers === 1 && r.left === 0 && r.after.moved > 1);
    ok('אחרי יציאה: שליטה, שכבה רגילה, בלי שאריות', !l.length, show(l));
    l = bad((r) => r.after.still === 'out' && r.after.state === 'out');
    ok('אחרי יציאה: לא נזרקים חזרה פנימה', !l.length, show(l));
    l = bad((r) => !/לצאת/.test(r.exitPrompt || ''));
    ok('בדרך החוצה: בלי הנחיית "לצאת"', !l.length, show(l));

    // לידיעה (לא נספר): לפי walkdoor, אחרי מעבר הדלת דרוכה רק אחרי 1.5 מ' מהסף — מה קורה למי שמסתובב מיד וחוזר
    await page.evaluate((d) => window.__H.toDoor(d, 4.5), books);
    const quickIn = await page.evaluate((d) => window.__H.walkThrough(d), books);
    if (quickIn.entered && (await waitState('in')) && (await leave('books')).exited) {
      const back = await page.evaluate((d) => window.__H.walkThrough(d, 180), books);
      console.log(`  – לידיעה: מסתובבים מיד אחרי היציאה וחוזרים — ${back.entered ? 'נכנסים' : 'הדלת לא מגיבה (עומדים ' + back.gap + ' מ\' מהסף)'}`);
      if (back.entered) { await waitState('in'); await page.evaluate(() => { window.__H.I().exit(); window.__TC3D.step(5); }); await waitState('out'); }
    }

    // טלפורט אל אזור הדלת (0.3 מ' מהסף), בלי הליכה
    const tp = await page.evaluate((d) => {
      const T = window.__TC3D, H = window.__H, P = T.api('player'), out = [];
      for (const gap of [0.3, 0, -0.2]) {
        H.toDoor(d, 12); T.step(30);
        P.teleport(d.x + d.nx * (gap - 0.35), d.z + d.nz * (gap - 0.35), Math.atan2(-d.nx, d.nz)); T.step(120);
        out.push({ gap, state: H.I().state() });
      }
      return out;
    }, books);
    ok('טלפורט אל תוך אזור הדלת בלי הליכה — לא נכנסים', tp.every((r) => r.state === 'out'), JSON.stringify(tp));
    await page.evaluate(() => { if (window.__H.I().inside()) window.__H.I().exit(); });

    // ברכב: נוסעים אל הדלת
    const car = await page.evaluate((d) => {
      const T = window.__TC3D, H = window.__H, P = T.api('player'), V = T.api('vehicles');
      H.toDoor(d, 6);
      const p = P.position(), vid = V.spawn('van', { x: p.x + d.nx * 2, z: p.z + d.nz * 2, heading: Math.atan2(-d.nx, d.nz) }, { driver: 'none' });
      T.step(10); P.enter(vid);
      for (let i = 0; i < 40 && P.mode() !== 'drive'; i++) T.step(10);
      const mode = P.mode();
      P.teleport(d.x + d.nx * 7, d.z + d.nz * 7, Math.atan2(-d.nx, d.nz)); T.step(30);
      const g0 = +H.gap(d).toFixed(2); let gmin = g0, state = H.I().state();
      T.input.hold('up'); for (let i = 0; i < 40; i++) { T.step(5); gmin = Math.min(gmin, H.gap(d)); if (H.I().state() !== 'out') state = H.I().state(); } T.input.release('up');
      // ומונחים עם הרכב על הסף
      P.teleport(d.x - d.nx * 0.2, d.z - d.nz * 0.2, Math.atan2(-d.nx, d.nz)); T.step(120);
      if (H.I().state() !== 'out') state = H.I().state();
      P.teleport(d.x + d.nx * 14, d.z + d.nz * 14, 0); T.step(30); P.exit(); T.step(60);
      const r = { mode, from: g0, closest: +gmin.toFixed(2), state, after: P.mode() };
      V.despawn(vid); return r;
    }, books);
    ok('ברכב — לא נכנסים', car.mode === 'drive' && car.from - car.closest > 1 && car.state === 'out' && car.after === 'foot', JSON.stringify(car));
  }

  // ---------- 3+4) כל סוגי החדרים ----------
  const half = Math.min(6, Math.ceil(s1.kinds.length / 2)); // ל-a יש גם ההליכה והדליפות, ולכן פחות חדרים
  for (const brand of PART === 'a' ? s1.kinds.slice(0, half) : PART === 'b' ? s1.kinds.slice(half) : s1.kinds) {
    const room = CATALOG[brand].room, def = DEFS[room], door = await usableDoor(doorsFor(brand));
    const use = door ? door.brand : brand;
    const tag = `[${room}]`;
    ok(`${tag} יש בעיר דלת שאפשר להגיע אליה`, !!door || brand === 'fuel', /* תחנות הדלק — city/rooms (מכונה 64) */ `${doorsFor(brand).length} דלתות`);
    try {
      if (door) {
        const w = await page.evaluate((d) => { const H = window.__H; H.toDoor(d, 2.5); return H.walkThrough(d); }, door);
        const walked = w.entered && (await waitState('in'));
        ok(`${tag} נכנסים בהליכה דרך הדלת`, walked, `${use} · ${JSON.stringify(w)}`);
      }
      const a = await page.evaluate(async (use) => {
        const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), I = H.I();
        const entered = I.state() === 'in' || await I.enter(use); // בלי כניסה בהליכה — ממשיכים לבדוק את החדר דרך ה-api
        if (!entered) return { entered, state: I.state() };
        T.step(30);
        const calls = [H.calls()];
        const P = A('player');
        return { entered, state: I.state(), layers: A('render').camera().layers.mask, ctl: P.controlEnabled(), st: I.stats(), calls, pos: I.pos(), prompt: H.prompt(), actions: I.actions(), views: I.views() };
      }, use);
      ok(`${tag} בפנים`, a.entered && a.state === 'in', `${use} · ${a.state}`);
      if (!a.entered) continue;
      // קריאות ציור: ליד הדלת, מכל נקודות המבט של החדר, ובנקודת הקנייה (אחרי ההליכה)
      const viewCalls = await page.evaluate((views) => { const T = window.__TC3D, H = window.__H, I = H.I(), p = I.pos(); const out = views.map((v) => { I.walkTo(v.x, v.z, v.yaw, v.pitch || 0); T.step(20); return H.calls(); }); I.walkTo(p.x, p.z, p.yaw); T.step(5); return out; }, a.views);
      ok(`${tag} בפנים: המצלמה רואה רק את שכבת הפנים`, a.layers === LAYER, 'mask ' + a.layers);
      ok(`${tag} השחקן בחוץ בלי שליטה`, a.ctl === false, String(a.ctl));
      ok(`${tag} עד ${def.maxTris} משולשים`, a.st.tris > 0 && a.st.tris <= def.maxTris, String(a.st.tris));
      ok(`${tag} יש מוכר`, a.st.people && a.st.people.workers >= 1, JSON.stringify(a.st.people));

      const services = a.actions.filter((x) => x.id !== 'exit');
      ok(`${tag} יש נקודת קנייה`, services.length >= 1, a.actions.map((x) => x.id).join(', '));
      if (services.length) {
        const s = services[0];
        const w = await page.evaluate((s) => { const T = window.__TC3D, H = window.__H, I = H.I(); const g = H.goTo(s.x, s.z); T.step(12); return { ...g, act: I.nearAction(), prompt: H.prompt(), calls: H.calls() }; }, s);
        ok(`${tag} מהדלת לנקודת הקנייה בהליכה`, w.ok, `${w.how} · מרחק ${w.d.toFixed(2)}${w.at ? ' ב-' + JSON.stringify(w.at) : ''}`);
        ok(`${tag} ליד הדלפק: פעולת קנייה, וההנחיה עם F`, !!w.act && w.act !== 'exit' && !!w.prompt && w.prompt.startsWith('F'), `${w.act} · ${w.prompt}`);
        const maxCalls = Math.max(...a.calls, ...viewCalls, w.calls);
        ok(`${tag} עד ${MAX_CALLS} קריאות ציור`, maxCalls <= MAX_CALLS, `${maxCalls} (דלת ${a.calls[0]} · מבטים ${viewCalls.join('/')} · דלפק ${w.calls})`);
        const m = await page.evaluate(() => { const T = window.__TC3D, H = window.__H; T.api('economy').add(5000, 'test'); T.input.tap('action'); T.step(3); return { menu: H.I().menu(), open: H.choiceOpen(), money: T.api('economy').money(), bag: H.I().bag().length }; });
        // חנות לבוש (player/wardrobe.js): קודם קטגוריה, ואז הפריטים
        for (let k = 0; k < 2 && m.menu && !m.menu.options.some((o) => /₪\s*\d/.test(o)); k++) { await digit(page, 1); m.menu = await page.evaluate(() => { window.__TC3D.step(5); return window.__H.I().menu(); }); }
        const priced = m.menu ? m.menu.options.filter((o) => /₪\s*\d/.test(o)) : [];
        ok(`${tag} F פותח תפריט עם מחירים`, m.open && priced.length >= 1, m.menu ? m.menu.options.slice(0, 4).join(' | ') : 'אין תפריט');
        if (priced.length) {
          await digit(page, 1);
          const b = await page.evaluate(() => { const T = window.__TC3D, H = window.__H; T.step(5); const r = { money: T.api('economy').money(), bag: H.I().bag() }; T.api('ui').closeChoice(); T.step(3); return r; });
          const price = Number((/₪\s*(\d+)/.exec(m.menu.options[0]) || [])[1]);
          ok(`${tag} קנייה: הכסף יורד במחיר והפריט בתיק`, price > 0 && m.money - b.money === price && b.bag.length === m.bag + 1, `${m.money} → ${b.money} · ${m.menu.options[0]}`);
        }
        await page.evaluate(() => { window.__TC3D.api('ui').closeChoice(); window.__TC3D.step(3); });
      }

      // שירות (מספרה) מושיב על כיסא: קמים כמו שחקן — "קדימה" — לפני שממשיכים
      const up = await page.evaluate(() => { const T = window.__TC3D, I = window.__H.I(); if (!I.pos().seated) return null; T.input.hold('up'); T.step(20); T.input.release('up'); T.step(5); const p = I.pos(); return { seated: p.seated, blocked: I.blocked(p.x, p.z) }; });
      if (up) ok(`${tag} קמים מהכיסא בהליכה (לא נשארים תקועים בתוך הרהיט)`, !up.seated && !up.blocked, JSON.stringify(up));

      // רחוק מכל פעולה: אין הנחיה מהעיר שבחוץ, ו-F לא פותח כלום
      const far = await page.evaluate(() => {
        const T = window.__TC3D, H = window.__H, I = H.I(), acts = I.actions();
        const c = H.flood().find((c) => acts.every((a) => Math.hypot(c.x - a.x, c.z - a.z) > a.r + 0.2));
        if (!c) return null;
        I.walkTo(c.x, c.z, 0); T.step(20);
        const prompt = H.prompt();
        T.input.tap('action'); T.step(5);
        const r = { prompt, state: I.state(), menu: !!I.menu(), choice: H.choiceOpen(), phone: !!(T.state().ui || {}).open };
        if (r.phone) { T.input.tap('action'); T.step(5); }
        T.api('ui').closeChoice(); T.step(3);
        return r;
      });
      if (far) ok(`${tag} רחוק מהדלפק ומהדלת: בלי הנחיה, ו-F לא פותח כלום`, !far.prompt && far.state === 'in' && !far.menu && !far.choice && !far.phone, JSON.stringify(far));
      else console.log(`  ${tag} דילוג: אין בחדר נקודה שרחוקה מכל פעולה`);

      const wl = await page.evaluate(({ def, use, bid }) => window.__H.walls(def.W, def.D, def.doorX, use, bid), { def, use, bid: door ? door.bid : null });
      ok(`${tag} אין יציאה דרך הקירות`, wl.fails.length === 0 && wl.cells >= 100, wl.fails.slice(0, 4).join(' · ') || `${wl.tries} ניסיונות, ${wl.cells} תאים נגישים`);

      const back = await page.evaluate((x) => { const H = window.__H; return H.goTo(x, 1.35); }, def.doorX);
      ok(`${tag} חוזרים אל הדלת בהליכה`, back.ok, `${back.how} · ${back.d.toFixed(2)}`);
      const w = await leave(room);
      ok(`${tag} יוצאים בהליכה דרך הדלת`, w.exited && !w.retry && !/לצאת/.test(w.prompt || ''), w.retry ? `הדלת לא הגיבה, נעצרו ב-${JSON.stringify(w.retry)}` : String(w.prompt || ''));
      if (door && w.exited) {
        const o = await page.evaluate((door) => {
          const T = window.__TC3D, H = window.__H, P = T.api('player');
          const r = H.arrived(door), p = P.position();
          T.input.hold('up'); for (let i = 0; i < 4; i++) T.step(10); T.input.release('up'); T.step(5);
          const q = P.position(); r.moved = +Math.hypot(q.x - p.x, q.z - p.z).toFixed(2); r.state = H.I().state();
          return r;
        }, door);
        ok(`${tag} ברחוב ליד הדלת, עם שליטה`, o.state === 'out' && o.layers === 1 && o.ctl === true && o.mode === 'foot' && (o.narrow ? o.gap > -0.1 : o.gap > 1.4) && o.gap < 2 && o.da < 0.25 && o.left === 0 && o.moved > 0.4, JSON.stringify(o));
      }
    } catch (e) {
      ok(`${tag} הבדיקה של החדר רצה עד הסוף`, false, e.message);
    } finally {
      await page.evaluate(() => { const T = window.__TC3D; T.input.clear(); T.api('ui').closeChoice(); if (window.__H.I().inside()) window.__H.I().exit(); T.step(5); });
      await waitState('out');
    }
  }

  // ---------- 5) דליפות: שני המקומות האחרונים נשארים בזיכרון — הסיבוב השני על 6 מותגים לא מוסיף דבר ----------
  if (PART !== 'b') {
    const six = s1.kinds.slice(0, 6);
    const s5 = await page.evaluate(async ({ d, six }) => {
      const T = window.__TC3D, H = window.__H, I = H.I();
      const rounds = [];
      for (let r = 0; r < 2; r++) {
        const out = [];
        for (const brand of six) {
          const entered = await I.enter(brand); T.step(20);
          const exited = I.exit();
          for (let i = 0; i < 50 && I.state() !== 'out'; i++) T.step(1);
          H.toDoor(d, 3); T.step(30); // מודדים תמיד באותו מקום
          out.push({ brand, ok: entered && exited && I.state() === 'out', ...H.mem(), left: H.left() });
        }
        rounds.push(out);
      }
      return rounds;
    }, { d: books, six });
    const [r1, r2] = s5, last = r1[r1.length - 1];
    ok('שני סיבובים על 6 מותגים', six.length === 6 && r1.concat(r2).every((r) => r.ok), six.join(', '));
    ok('בלי דליפה: הסיבוב השני לא מוסיף גאומטריות', r2.every((r, i) => r.g <= Math.max(last.g, r1[i].g)) && r2[r2.length - 1].g <= last.g, `${r1.map((r) => r.g).join(' ')} | ${r2.map((r) => r.g).join(' ')}`);
    ok('בלי דליפה: הסיבוב השני לא מוסיף טקסטורות', r2.every((r, i) => r.t <= Math.max(last.t, r1[i].t)) && r2[r2.length - 1].t <= last.t, `${r1.map((r) => r.t).join(' ')} | ${r2.map((r) => r.t).join(' ')}`);
    ok('אין שאריות inside-shop בסצנה', r1.concat(r2).every((r) => r.left === 0), r1.concat(r2).map((r) => r.left).join(''));
  }

  // ---------- 6) שגיאות ----------
  const sysErr = await page.evaluate(() => window.__TC3D.errors());
  const errs = errors.filter((e) => !/GL Driver|GPU stall|ReadPixels/.test(e));
  ok('אין שגיאות קונסול', !errs.length && !Object.keys(sysErr || {}).length, errs.slice(0, 3).join(' | ') + ' ' + JSON.stringify(sysErr));
} catch (e) {
  console.error(e);
  ok('הבדיקה רצה עד הסוף', false, e && e.message);
} finally {
  await browser.close();
  await server.close();
}
const fail = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - fail}/${results.length} עברו · ${Math.round((Date.now() - t0) / 1000)} שנ'`);
process.exit(fail ? 1 : 0);
