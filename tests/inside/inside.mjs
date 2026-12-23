#!/usr/bin/env node
// הפנים של העסקים בעיר (city/inside): ממשחק חדש (?test) — דלתות בעיר (מאות, לא בתוך בניינים) → ברגל לדלת של "דף ועט" →
// "F — להיכנס" → F → מסך מעבר → בפנים: רק שכבת הפנים, בלי שליטה לשחקן, תקציב משולשים וקריאות ציור, מוכר.
// לכל סוג חדר ב-kinds(): נכנסים, הולכים מהדלת לנקודת הקנייה בהתנגשויות אמיתיות, F פותח תפריט עם מחירים, קנייה מורידה
// את הכסף, אין יציאה דרך הקירות, חוזרים לדלת, F יוצא לרחוב והשליטה חוזרת → 6 כניסות ויציאות בלי דליפה → בלי שגיאות.
// שימוש: node tests/inside/inside.mjs [--no-build]   (‎TC3D_DIST=<בנייה> — תיקיית הבנייה)
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = process.env.TC3D_DIST || path.join(ROOT, 'dist');
const MAX_TRIS = 8000, MAX_CALLS = 45, LAYER = 1 << 8;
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
  if (d && d.id) DEFS[d.id] = { W: d.W, D: d.D };
}

const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const t0 = Date.now();
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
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
          if (I.blocked(x, z) || I.blocked((x + c.x) / 2, (z + c.z) / 2)) continue;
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
    // קירות: כל התאים הנגישים בתוך מידות החדר, ומנקודות קצה הולכים ישר אל כל קיר (ואל הפינות)
    H.walls = (W, D) => {
      const I = H.I(), cells = H.flood(), out = (p) => Math.abs(p.x) > W / 2 || p.z < 0 || p.z > D;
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
          I.walkTo(s.x, s.z, Math.atan2(dx, -dz)); T.input.hold('up'); tries++;
          for (let k = 0; k < 2; k++) { T.step(30); const p = I.pos(); if (out(p)) { fails.push(`${name}: ${p.x.toFixed(2)},${p.z.toFixed(2)}`); break; } }
          T.input.release('up');
        }
      }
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
  const doorFor = (brand) => s1.doors.find((d) => d.brand === brand) || s1.doors.find((d) => (CATALOG[d.brand] || {}).room === CATALOG[brand].room) || null;

  // ---------- 2) ברגל אל "דף ועט" ו-F ----------
  const books = s1.doors.find((d) => d.brand === 'books');
  ok('יש בעיר דלת של דף ועט (books)', !!books);
  if (!books) throw new Error('אין דלת books');
  const s2 = await page.evaluate((d) => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player');
    H.toDoor(d, 3);
    const p0 = P.position();
    T.input.hold('up'); for (let i = 0; i < 6; i++) T.step(10); T.input.release('up'); T.step(20);
    const p = P.position(), near = H.I().near();
    return { mode: P.mode(), moved: Math.hypot(p.x - p0.x, p.z - p0.z), dist: Math.hypot(p.x - d.x, p.z - d.z), prompt: H.prompt(), near: near && near.brand, state: H.I().state(), mem: H.mem() };
  }, books);
  ok('ברגל — כמה צעדים אל הדלת', s2.mode === 'foot' && s2.moved > 0.5 && s2.dist < 5, JSON.stringify({ moved: +s2.moved.toFixed(2), dist: +s2.dist.toFixed(2) }));
  ok('ליד הדלת: "F — להיכנס"', !!s2.prompt && s2.prompt.includes('F') && s2.prompt.includes('להיכנס') && s2.near === 'books', `${s2.prompt} · ${s2.near}`);
  const s2b = await page.evaluate(() => { const T = window.__TC3D, H = window.__H; T.input.tap('action'); return { overlay: H.overlay(), state: H.I().state() }; });
  ok('F: מסך מעבר מופיע', s2b.overlay, s2b.state);
  await page.waitForFunction(() => { window.__TC3D.step(1); return window.__H.I().inside(); }, null, { timeout: 30000, polling: 100 }).catch(() => {});
  const inState = await page.evaluate(() => window.__H.I().state());
  ok('נכנסים (state in)', inState === 'in', inState);
  const gone = await page.waitForFunction(() => !window.__H.overlay(), null, { timeout: 8000, polling: 100 }).then(() => true, () => false);
  ok('מסך המעבר נעלם', gone);
  // עומדים בחנות זמן מה (12 שנ' משחק): השליטה בשחקן שבחוץ חייבת להישאר נעולה — ואז "קדימה" מזיז רק את ההולך שבפנים
  const idle = await page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player');
    const n0 = T.events(200).filter((e) => e.type === 'player:unstuck').length;
    T.step(720);
    const ctl = P.controlEnabled(), p = P.position();
    T.input.hold('up'); for (let i = 0; i < 4; i++) T.step(30); T.input.release('up'); T.step(5);
    const q = P.position();
    return { state: window.__H.I().state(), ctl, outsideMoved: +Math.hypot(q.x - p.x, q.z - p.z).toFixed(2), unstuck: T.events(200).filter((e) => e.type === 'player:unstuck').length - n0 };
  });
  ok('12 שנ\' בתוך החנות: השחקן שבחוץ נשאר בלי שליטה ולא זז', idle.state === 'in' && idle.ctl === false && idle.outsideMoved < 0.05 && idle.unstuck === 0, JSON.stringify(idle));
  await page.evaluate(() => { if (window.__H.I().inside()) window.__H.I().exit(); window.__TC3D.step(12); });

  // ---------- 3+4) כל סוגי החדרים ----------
  for (const brand of s1.kinds) {
    const room = CATALOG[brand].room, def = DEFS[room], door = doorFor(brand);
    const use = door ? door.brand : brand;
    const tag = `[${room}]`;
    if (!door) console.log(`  ${tag} אין בעיר דלת לחדר הזה — נכנסים דרך enter('${brand}') בלבד`);
    try {
      const a = await page.evaluate(async ({ use, door }) => {
        const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), I = H.I();
        if (door) H.toDoor(door);
        const entered = await I.enter(use);
        if (!entered) return { entered, state: I.state() };
        T.step(30);
        const calls = [H.calls()];
        const P = A('player');
        return { entered, state: I.state(), layers: A('render').camera().layers.mask, ctl: P.controlEnabled(), st: I.stats(), calls, pos: I.pos(), prompt: H.prompt(), actions: I.actions(), views: I.views() };
      }, { use, door });
      ok(`${tag} נכנסים (enter)`, a.entered && a.state === 'in', `${use} · ${a.state}`);
      if (!a.entered) continue;
      // קריאות ציור: ליד הדלת, מכל נקודות המבט של החדר, ובנקודת הקנייה (אחרי ההליכה)
      const viewCalls = await page.evaluate((views) => { const T = window.__TC3D, H = window.__H, I = H.I(), p = I.pos(); const out = views.map((v) => { I.walkTo(v.x, v.z, v.yaw, v.pitch || 0); T.step(20); return H.calls(); }); I.walkTo(p.x, p.z, p.yaw); T.step(5); return out; }, a.views);
      ok(`${tag} בפנים: המצלמה רואה רק את שכבת הפנים`, a.layers === LAYER, 'mask ' + a.layers);
      ok(`${tag} השחקן בחוץ בלי שליטה`, a.ctl === false, String(a.ctl));
      ok(`${tag} עד ${MAX_TRIS} משולשים`, a.st.tris > 0 && a.st.tris <= MAX_TRIS, String(a.st.tris));
      ok(`${tag} יש מוכר`, a.st.people && a.st.people.workers >= 1, JSON.stringify(a.st.people));

      const services = a.actions.filter((x) => x.id !== 'exit');
      ok(`${tag} יש נקודת קנייה (ויציאה)`, services.length >= 1 && a.actions.some((x) => x.id === 'exit'), a.actions.map((x) => x.id).join(', '));
      if (services.length) {
        const s = services[0];
        const w = await page.evaluate((s) => { const T = window.__TC3D, H = window.__H, I = H.I(); const g = H.goTo(s.x, s.z); T.step(12); return { ...g, act: I.nearAction(), prompt: H.prompt(), calls: H.calls() }; }, s);
        ok(`${tag} מהדלת לנקודת הקנייה בהליכה`, w.ok, `${w.how} · מרחק ${w.d.toFixed(2)}${w.at ? ' ב-' + JSON.stringify(w.at) : ''}`);
        ok(`${tag} ליד הדלפק: הפעולה אינה יציאה, וההנחיה עם F`, !!w.act && w.act !== 'exit' && !!w.prompt && w.prompt.startsWith('F'), `${w.act} · ${w.prompt}`);
        const maxCalls = Math.max(...a.calls, ...viewCalls, w.calls);
        ok(`${tag} עד ${MAX_CALLS} קריאות ציור`, maxCalls <= MAX_CALLS, `${maxCalls} (דלת ${a.calls[0]} · מבטים ${viewCalls.join('/')} · דלפק ${w.calls})`);
        const m = await page.evaluate(() => { const T = window.__TC3D, H = window.__H; T.api('economy').add(5000, 'test'); T.input.tap('action'); T.step(3); return { menu: H.I().menu(), open: H.choiceOpen(), money: T.api('economy').money(), bag: H.I().bag().length }; });
        const priced = m.menu ? m.menu.options.filter((o) => /₪\s*\d/.test(o)) : [];
        ok(`${tag} F פותח תפריט עם מחירים`, m.open && priced.length >= 1, m.menu ? m.menu.options.slice(0, 4).join(' | ') : 'אין תפריט');
        if (priced.length) {
          await page.keyboard.press('Digit1');
          const b = await page.evaluate(() => { const T = window.__TC3D, H = window.__H; T.step(5); const r = { money: T.api('economy').money(), bag: H.I().bag() }; T.api('ui').closeChoice(); T.step(3); return r; });
          const price = Number((/₪\s*(\d+)/.exec(m.menu.options[0]) || [])[1]);
          ok(`${tag} קנייה: הכסף יורד במחיר והפריט בתיק`, price > 0 && m.money - b.money === price && b.bag.length === m.bag + 1, `${m.money} → ${b.money} · ${m.menu.options[0]}`);
        }
        await page.evaluate(() => { window.__TC3D.api('ui').closeChoice(); window.__TC3D.step(3); });
      }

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

      const wl = await page.evaluate((def) => window.__H.walls(def.W, def.D), def);
      ok(`${tag} אין יציאה דרך הקירות`, wl.fails.length === 0, wl.fails.slice(0, 4).join(' · ') || `${wl.tries} ניסיונות, ${wl.cells} תאים נגישים`);

      const ex = a.actions.find((x) => x.id === 'exit');
      const back = await page.evaluate((ex) => { const T = window.__TC3D, H = window.__H, I = H.I(); const g = H.goTo(ex.x, ex.z); T.step(12); return { ...g, act: I.nearAction(), prompt: H.prompt() }; }, ex);
      ok(`${tag} חוזרים לדלת בהליכה`, back.ok && back.act === 'exit' && !!back.prompt && back.prompt.includes('לצאת'), `${back.how} · ${back.act} · ${back.prompt}`);
      const o = await page.evaluate((door) => {
        const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player');
        T.input.tap('action'); T.step(10);
        const p = P.position();
        const r = { state: H.I().state(), layers: A('render').camera().layers.mask, ctl: P.controlEnabled(), mode: P.mode(), dist: door ? Math.hypot(p.x - door.x, p.z - door.z) : null, left: H.left() };
        // שליטה אמיתית: מסתובבים מהבניין והולכים (בלי דלת — מנסים 4 כיוונים, אולי עומדים מול קיר)
        const heads = door ? [Math.atan2(door.nx, -door.nz)] : [0, Math.PI / 2, Math.PI, -Math.PI / 2];
        r.moved = 0;
        for (const h of heads) {
          P.teleport(p.x, p.z, h); T.step(2);
          T.input.hold('up'); for (let i = 0; i < 4; i++) T.step(10); T.input.release('up'); T.step(5);
          const q = P.position(); r.moved = Math.max(r.moved, Math.hypot(q.x - p.x, q.z - p.z));
          if (r.moved > 0.4) break;
        }
        return r;
      }, door);
      ok(`${tag} F יוצא: חוזרים לרחוב ליד הדלת, עם שליטה`, o.state === 'out' && o.layers === 1 && o.ctl === true && o.mode === 'foot' && (o.dist === null || o.dist < 3) && o.moved > 0.4 && o.left === 0, JSON.stringify({ ...o, dist: o.dist && +o.dist.toFixed(2), moved: +o.moved.toFixed(2) }));
    } catch (e) {
      ok(`${tag} הבדיקה של החדר רצה עד הסוף`, false, e.message);
    } finally {
      await page.evaluate(() => { const T = window.__TC3D; T.input.clear(); T.api('ui').closeChoice(); if (window.__H.I().inside()) window.__H.I().exit(); T.step(5); });
    }
  }

  // ---------- 5) 6 כניסות ויציאות — בלי דליפה (אותה דלת, כדי שהעיר שמסביב לא תשתנה) ----------
  const s5 = await page.evaluate(async (d) => {
    const T = window.__TC3D, H = window.__H, I = H.I();
    H.toDoor(d); T.step(30);
    const out = [];
    for (let i = 0; i < 6; i++) {
      const entered = await I.enter('books'); T.step(20);
      const exited = I.exit(); T.step(30);
      out.push({ ok: entered && exited, ...H.mem(), left: H.left() });
    }
    return out;
  }, books);
  const base = s5[1], rest = s5.slice(2);
  ok('6 כניסות ויציאות חוזרות', s5.every((r) => r.ok));
  ok('בלי דליפה: גאומטריות לא גדלות אחרי הכניסה השנייה', rest.every((r) => r.g <= base.g), s5.map((r) => r.g).join(' → '));
  ok('בלי דליפה: טקסטורות לא גדלות אחרי הכניסה השנייה', rest.every((r) => r.t <= base.t), s5.map((r) => r.t).join(' → '));
  ok('אין שאריות inside-shop בסצנה', s5.every((r) => r.left === 0), s5.map((r) => r.left).join(','));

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
