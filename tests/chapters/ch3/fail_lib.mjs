// עזרים לתסריטי הכישלון של פרק 3 (סוכן 2 של r7-ch3): דפדפן SwiftShader, ‏?test&rstill&keys (צעדים ידניים, מקלדת אמיתית),
// רישום הודעות (toast / טלפון / שורות קול) מתוך הדף, צילומים ל-/tmp/ch3/fail.
// לא תסריט בפני עצמו — import { open } from './fail_lib.mjs'
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const OUT = process.env.CH3_FAIL_OUT || '/tmp/ch3/fail';
fs.mkdirSync(OUT, { recursive: true });

// סימון תוצאות: ✓/✗, וסיכום בסוף (יציאה ≠0 כשיש ✗)
export function checker(prefix = '') {
  const results = [];
  const ok = (name, cond, info = '') => {
    results.push({ name: prefix + name, pass: !!cond, info });
    console.log(`${cond ? '✓' : '✗'} ${prefix}${name}${info ? ' — ' + info : ''}`);
    return !!cond;
  };
  const summary = () => {
    const bad = results.filter((r) => !r.pass);
    console.log(bad.length ? `\n${bad.length} מתוך ${results.length} נכשלו` : `\nהכול עבר (${results.length})`);
    return bad.length;
  };
  return { ok, results, summary };
}

// ההקלטה בתוך הדף: כל toast / הודעת טלפון / שורת קול / choice — עם זמן משחק
const HOOK = `
(() => {
  if (window.__f) return;
  const T = window.__TC3D;
  const R = { toasts: [], phone: [], lines: [], choices: [], fails: [], starts: [], seq: 0 };
  const now = () => Math.round(T.state().t * 10) / 10;
  const U = T.api('ui');
  const wrapFn = (obj, name, fn) => { const o = obj[name]; obj[name] = function (...a) { try { fn(...a); } catch (e) {} return o.apply(this, a); }; };
  wrapFn(U, 'toast', (text) => R.toasts.push({ t: now(), text: String(text) }));
  wrapFn(U, 'phoneMessage', (who, text, o) => R.phone.push({ t: now(), who, text: String(text), app: (o && o.app) || 'messages', lineId: o && o.lineId }));
  wrapFn(U, 'choice', (id, q, opts) => R.choices.push({ t: now(), id, q, opts }));
  const A = T.api('audio');
  wrapFn(A, 'say', (who, text, o) => R.lines.push({ t: now(), who, text: String(text), lineId: o && o.lineId, kind: o && o.kind }));
  window.__f = R;
  // צעדים בלי ציור (input.tap של פעולה ריקה = loop.step(1, false)) — הציור ב-SwiftShader העמוס עולה ~1 שנ' לפריים;
  // פריים אחד מצויר בסוף (render=true) כדי שמערכות ה-frame (הממשק, הסמנים) יתקדמו
  window.__fs = (n, render = true) => { for (let i = 0; i < n - (render ? 1 : 0); i++) T.input.tap('qa_noop'); if (render) T.step(1); };
})();
`;

export async function open(q = '?test&rstill&keys&nosave&tod=10', { w = 320, h = 180, normal = false, init = null, save = null, slot = 'qa' } = {}) {
  const dist = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
  if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Error('אין dist — npx vite build --logLevel warn');
  const server = await serve(dist, 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const log = [];
  page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GL Driver|KHR_parallel|GPU stall|swiftshader|WebGL/i.test(m.text()))) log.push(m.type() + ': ' + m.text().slice(0, 300)); });
  if (init) await page.addInitScript(init.fn, init.arg);
  // שמירה שתולה (קיצור כדי להגיע לפרק 3): localStorage['tc3d.save.<slot>']
  if (save) await page.addInitScript((kv) => { try { if (!sessionStorage.getItem('qa.planted')) { for (const [k, v] of Object.entries(kv)) localStorage.setItem(k, v); sessionStorage.setItem('qa.planted', '1'); } } catch { /* */ } }, save);
  const t0 = Date.now();
  await page.goto(server.url + q);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
  const state = await page.evaluate(() => document.body.dataset.state);
  console.log(`   (העמוד עלה ב-${((Date.now() - t0) / 1000).toFixed(1)} שנ' · ${q} · ${state})`);
  const g = { page, log, browser, server, w, h, normal };
  g.ev = (fn, a) => page.evaluate(fn, a);
  g.sleep = (ms) => page.waitForTimeout(ms);
  g.close = async () => { try { await browser.close(); } catch { /* */ } try { await server.close(); } catch { /* */ } };
  if (normal) return g;
  await page.evaluate(HOOK);
  g.step = (n) => page.evaluate((n) => { window.__fs(n); }, n);
  // מקש אמיתי: לחיצה, 2 צעדים, שחרור, 2 צעדים
  g.fstep = (n) => page.evaluate((n) => { window.__fs(n, false); }, n); // בלי ציור בכלל
  g.tap = async (code, hold = 2) => { await page.keyboard.down(code); await g.fstep(hold); await page.keyboard.up(code); await g.fstep(2); };
  g.info = () => page.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), S = T.state();
    const a = M.active(), vid = P.vehicle(), v = vid && V.get(vid), tm = vid && V.telemetry(vid), p = P.position();
    const ch = document.querySelector('.choice.on');
    const Tr = T.api('traffic');
    const greys = V.list().filter((x) => x.type === 'sedan' && x.driver === 'ai' && !Tr.isAi(x.id)).map((x) => x.id); // רכבי משימה (לא תנועה)
    return {
      t: Math.round(S.t * 10) / 10, tod: S.tod,
      a: a ? { id: a.id, step: a.stepId, type: a.type, obj: a.objective, tl: a.timeLeft, need: a.need, intro: !!a.intro, tg: a.target ? { x: Math.round(a.target.x), z: Math.round(a.target.z), r: a.target.radius } : null } : null,
      retry: S.missions.retry, avail: S.missions.available, done: S.missions.done,
      choice: ch ? ch.innerText.replace(/\\s+/g, ' ').trim().slice(0, 90) : null,
      mode: P.mode(), vid, vtype: v ? v.type : null,
      x: Math.round(v ? v.x : p.x), z: Math.round(v ? v.z : p.z), y: +(v ? v.y : p.y || 0).toFixed(1), h: +(v ? v.heading : p.heading).toFixed(2),
      kmh: v ? Math.round(Math.abs(v.speed) * 3.6) : 0,
      dmg: v ? +(+v.damage).toFixed(3) : null, wet: tm ? !!tm.inWater : null,
      wanted: T.api('police').wanted(), money: T.api('economy').money(),
      gps: S.ui.gps ? [S.ui.gps.x, S.ui.gps.z] : null, markers: S.ui.markers, objective: S.ui.objective,
      greys, vehicles: V.list().length, comms: S.missions.comms,
      fade: !!document.querySelector('.fade.on, .tc-fade.on'),
      control: P.controlEnabled ? P.controlEnabled() : null,
    };
  });
  // מה נרשם מאז t0 (זמן משחק)
  g.rec = (since = 0) => page.evaluate((s) => { const R = window.__f; const f = (l) => l.filter((x) => x.t >= s); return { toasts: f(R.toasts), phone: f(R.phone), lines: f(R.lines), choices: f(R.choices) }; }, since);
  g.events = (types, since = 0) => page.evaluate(([types, s]) => window.__TC3D.events(400).filter((e) => types.includes(e.type) && e.seq > s).map((e) => ({ seq: e.seq, type: e.type, p: e.payload })), [types, since]);
  g.seq = () => page.evaluate(() => (window.__TC3D.events(1)[0] || { seq: 0 }).seq);
  g.shot = async (name, { big = true } = {}) => {
    if (big) await page.setViewportSize({ width: 960, height: 540 });
    await page.evaluate(() => { window.__TC3D.render(); window.__TC3D.render(); });
    await page.waitForTimeout(900); // מעבר ההשחרה (fade) של הממשק רץ בזמן אמת
    await page.evaluate(() => window.__TC3D.render());
    const file = `${OUT}/${name}.png`;
    await page.screenshot({ path: file });
    if (big) await page.setViewportSize({ width: w, height: h });
    return file;
  };
  g.errors = () => page.evaluate(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
  return g;
}

// ===== מקלדת: מצב המקשים (W/S/A/D/רווח/Shift) =====
const CODE = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', handbrake: 'Space', boost: 'ShiftLeft' };
export function keyState(page) {
  const k = {};
  return {
    async set(a, v) { if (!!k[a] !== !!v) { k[a] = !!v; v ? await page.keyboard.down(CODE[a]) : await page.keyboard.up(CODE[a]); } },
    async off() { for (const a in k) await this.set(a, false); },
  };
}
const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };

// נהיגה במקלדת לאורך מסלול [[x,z],…] (עם צעדי סימולציה ידניים). o.speed מ'/ש', o.until(s) עצירה בתוך הדף (מחרוזת פונקציה),
// o.max צעדים. מחזיר {why, ticks, maxK, x, z}
export async function drive(g, pts, o = {}) {
  const { page } = g;
  const ks = keyState(page);
  const N = o.N || 4;
  // אורכים מצטברים לאורך הקו — ההתקדמות (s) והנקודה במרחק נתון קדימה
  const lens = [0];
  for (let k = 1; k < pts.length; k++) lens.push(lens[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  const total = lens[lens.length - 1];
  const at = (d) => { d = Math.max(0, Math.min(total, d)); let j = 1; while (j < pts.length - 1 && lens[j] < d) j++; const t = (d - lens[j - 1]) / Math.max(1e-6, lens[j] - lens[j - 1]); return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]; };
  let i = 1, prog = 0, ticks = 0, maxK = 0, stuck = 0, rev = 0;
  const untilSrc = o.until ? o.until.toString() : null;
  let s;
  while (ticks < (o.max || 60 * 240)) {
    s = await page.evaluate(([N, untilSrc]) => {
      const T = window.__TC3D; window.__fs(N, (window.__dc = (window.__dc || 0) + 1) % 40 === 0);
      const P = T.api('player'), V = T.api('vehicles'), vid = P.vehicle(), v = vid && V.get(vid), p = P.position();
      const out = { vid, x: v ? v.x : p.x, z: v ? v.z : p.z, h: v ? v.heading : p.heading, spd: v ? v.speed : 0, a: T.api('missions').active() };
      out.stop = untilSrc ? !!(0, eval)('(' + untilSrc + ')')(out, T) : false;
      return out;
    }, [N, untilSrc]);
    ticks += N;
    if (!s.vid && !o.foot) { await ks.off(); return { why: 'novehicle', ticks, maxK, x: s.x, z: s.z, prog }; }
    if (s.stop) { await ks.off(); return { why: 'until', ticks, maxK, x: s.x, z: s.z, prog }; }
    const spd = Math.abs(s.spd);
    maxK = Math.max(maxK, Math.round(spd * 3.6));
    // ההתקדמות: ההיטל הקרוב על הקטעים הבאים
    let best = 1e18, bs = prog;
    for (let j = Math.max(1, i - 2); j < Math.min(pts.length, i + 14); j++) {
      const ax = pts[j - 1][0], az = pts[j - 1][1], dx = pts[j][0] - ax, dz = pts[j][1] - az, L2 = dx * dx + dz * dz || 1;
      let t = ((s.x - ax) * dx + (s.z - az) * dz) / L2; t = Math.max(0, Math.min(1, t));
      const d = (s.x - ax - dx * t) ** 2 + (s.z - az - dz * t) ** 2;
      if (d < best) { best = d; bs = lens[j - 1] + Math.sqrt(L2) * t; i = j; }
    }
    prog = Math.max(prog, bs);
    if (o.trail && ticks % 300 < N) o.trail.push([Math.round(s.x), Math.round(s.z), Math.round(spd * 3.6), Math.round(prog), i, rev > 0 ? 'R' : '']);
    const left = total - prog;
    const dEnd = Math.hypot(pts[pts.length - 1][0] - s.x, pts[pts.length - 1][1] - s.z);
    if ((left < (o.stopShort || 5) || dEnd < (o.stopShort || 5))) {
      await ks.set('up', false); await ks.set('left', false); await ks.set('right', false); await ks.set('boost', false);
      if (spd > 0.5 && !o.through) { await ks.set('down', true); continue; }
      await ks.off(); return { why: 'end', ticks, maxK, x: s.x, z: s.z, prog };
    }
    const off = Math.sqrt(best); // המרחק מהקו
    const look = 5 + spd * 0.45;
    const tp = at(prog + look);
    const err = wrap(Math.atan2(tp[0] - s.x, -(tp[1] - s.z)) - s.h);
    // מהירות לפי סך הפנייה בקטע שלפנינו (כמו נהג: מאטים לפני סיבוב חד) ולפי המרחק לסוף
    let turn = 0, prevH = null;
    const win = 15 + spd * 2.2;
    for (let d = 0; d <= win; d += 5) { const a = at(prog + d), b = at(prog + d + 5); if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.5) continue; const hh = Math.atan2(b[0] - a[0], -(b[1] - a[1])); if (prevH != null) turn = Math.max(turn, Math.abs(wrap(hh - prevH)) + (turn > 0 ? 0 : 0)); prevH = hh; }
    // סך הפנייה (לא רק המרבית) בחלון
    let tot = 0; prevH = null;
    for (let d = 0; d <= win; d += 5) { const a = at(prog + d), b = at(prog + d + 5); if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.5) continue; const hh = Math.atan2(b[0] - a[0], -(b[1] - a[1])); if (prevH != null) tot += Math.abs(wrap(hh - prevH)); prevH = hh; }
    let vmax = o.speed || 16;
    if (!o.noCurve) vmax = Math.min(vmax, tot > 1.6 ? 7 : tot > 1.0 ? 10 : tot > 0.6 ? 14 : tot > 0.3 ? 19 : 99);
    if (Math.abs(err) > 0.6) vmax = Math.min(vmax, 8);
    if (off > 7 && !o.noCurve) vmax = Math.min(vmax, 8); // יצאנו מהכביש — חוזרים לאט
    if (!o.through) vmax = Math.min(vmax, 3 + Math.sqrt(Math.max(0, left - 3)) * 2.2);
    if (spd < 0.8 && ticks > 90) stuck += N; else stuck = Math.max(0, stuck - N);
    if (stuck > 120 && rev <= 0) { rev = 70; stuck = 0; }
    if (rev > 0) {
      rev -= N;
      await ks.set('boost', false); await ks.set('up', false); await ks.set('down', true); await ks.set(err > 0 ? 'left' : 'right', true); await ks.set(err > 0 ? 'right' : 'left', false);
      continue;
    }
    await ks.set('boost', !!o.boost && spd < vmax);
    await ks.set('up', spd < vmax);
    await ks.set('down', spd > vmax + 2.5);
    await ks.set('left', err < -0.05);
    await ks.set('right', err > 0.05);
  }
  await ks.off();
  return { why: 'timeout', ticks, maxK, x: s && s.x, z: s && s.z, prog };
}

// מסלול על רשת הכבישים של המשחק (city.route) — [[x,z],…]
export async function roadPath(g, to, from = null) {
  return g.ev(([to, from]) => {
    const T = window.__TC3D, P = T.api('player'), p = from || P.position();
    const r = T.api('city').route({ x: p.x, z: p.z }, { x: to.x, z: to.z }) || [];
    const pts = r.map((q) => (Array.isArray(q) ? q : [q.x, q.z]));
    return pts.length > 1 ? [...pts, [to.x, to.z]] : [[p.x, p.z], [to.x, to.z]];
  }, [to, from]);
}

// הכנה: פרקים 1–2 (ו-m11… עד לפני `upto`) — start force + complete (קיצור כדי להגיע למקום), ואז מחכים לזמינות
export async function completeUpTo(g, upto) {
  await g.ev((upto) => {
    const T = window.__TC3D, M = T.api('missions');
    const all = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15'];
    for (const id of all) { if (id === upto) break; M.start(id, { force: true }); T.step(3); M.complete(); T.step(3); }
  }, upto);
  await g.step(30);
}

// השיחות שנשארו בתור מהקיצור (complete של פרקים 1–2) — מדלגים במקש E (כמו שחקן), עד שהתור ריק
export async function flushComms(g, max = 200) {
  for (let k = 0; k < max; k++) {
    const n = await g.ev(() => window.__TC3D.state().missions.comms);
    if (!n) return k;
    await g.tap('KeyE');
    await g.fstep(55);
  }
  return -1;
}

// שמירה מינימלית למשחק הרגיל (בלי ?test, ה-localStorage אמיתי): פרקים 1–2 + מה שלפני `upto` הושלמו; השחקן ברכב ב-pose.
// נשתלת ב-save.slot1 + save.auto + המטא של המשבצות (opening.slots), כך ש"המשך" במסך הפתיחה טוען אותה
export function plantedSave(upto, { money = 3500, tod = 10, pose = null, vtype = 'pickup', flags = {} } = {}) {
  const all = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15'];
  const done = all.slice(0, all.indexOf(upto));
  const systems = {
    missions: { v: 1, done, flags, chapter: done.length >= 10 ? 3 : 2, readyIn: { [upto]: 3600 }, resume: {}, announced: [...done, upto] },
    economy: { v: 1, money, unlocked: ['garage', 'journal_pages', 'stunts'].slice(0, done.includes('m11') ? 2 : 1), up: { engine: 1, brakes: 1, grip: 0, nitro: 0 }, done, chapter: 3 },
  };
  if (pose) systems.player = { mode: 'drive', x: pose.x, z: pose.z, heading: pose.heading || 0, vtype, cam: 0 };
  const save = { v: 1, at: Date.now(), clock: { t: 3600, tod, day: 2, scale: undefined }, systems };
  const meta = { active: 'slot1', slot1: { chapter: 3, chapterTitle: '', place: 'טורבו סיטי', playSec: 3600, at: Date.now() } };
  return { 'tc3d.save.slot1': JSON.stringify(save), 'tc3d.save.auto': JSON.stringify(save), 'tc3d.opening.slots': JSON.stringify(meta) };
}

// השחקן ברכב (pickup — הטנדר הכחול של זאב, הרכב של יוסף מפרק 1), בנקודה ובכיוון
export async function carAt(g, pose, type = 'pickup') {
  return g.ev(([pose, type]) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
    let vid = P.vehicle();
    const cur = vid && V.get(vid);
    if (cur && cur.type !== type) { P.exit(); T.step(40); vid = null; }
    if (!vid) {
      vid = V.spawn(type, pose, { driver: 'none' });
      T.step(2);
      P.teleport(pose.x + 2, pose.z, 0); T.step(2);
      P.enter(vid); T.step(60);
    }
    V.teleport(vid, pose); T.step(20);
    V.repair(vid);
    return vid;
  }, [pose, type]);
}

// נקודה על הכביש קרוב ל-(x,z), עם כיוון הנתיב (city.nearestRoad)
export async function onRoad(g, x, z, maxDist = 200) {
  return g.ev(([x, z, m]) => window.__TC3D.api('city').nearestRoad(x, z, m), [x, z, maxDist]);
}

// מחכה שהמשימה תהיה זמינה, מביא את הרכב (קיצור — טלפורט) ~12 מ' מהסמן שלה על הכביש, ולוחץ G (מקלדת). מחזיר info
export async function startAt(g, id, { type = 'pickup', off = 12 } = {}) {
  await waitUntil(g, new Function('T', `return T.state().missions.available.includes('${id}');`), 60 * 120, 60);
  const av = await g.ev((id) => window.__TC3D.api('missions').available().find((a) => a.id === id), id);
  if (!av) throw new Error(id + ' לא זמינה');
  if (av.x != null) {
    const r = await g.ev(([x, z, off]) => { const C = window.__TC3D.api('city'); const a = C.nearestRoad(x, z, 120); if (!a) return null; return C.nearestRoad(a.x + Math.sin(a.heading) * off, a.z - Math.cos(a.heading) * off, 40) || a; }, [av.x, av.z, off]);
    await carAt(g, { x: r.x, z: r.z, heading: r.heading }, type);
    await g.step(30);
  }
  await g.tap('KeyG');
  await g.step(20);
  return g.info();
}

// ממתין עד שהתנאי (מחרוזת פונקציה (info) בתוך הדף) מתקיים, בצעדים של n; מחזיר מספר צעדים
export async function waitUntil(g, cond, max = 60 * 60, n = 30) {
  const src = cond.toString();
  let k = 0;
  while (k < max) {
    const r = await g.ev(([src, n, k]) => { const T = window.__TC3D; window.__fs(n, k % 8 === 7); return !!(0, eval)('(' + src + ')')(T); }, [src, n, k / n]);
    k += n;
    if (r) return k;
  }
  return -1;
}

// עד שהמשימה נגמרת (או max): בשיחות — E כל ~2.5 שנ' (כמו שחקן שמדלג על שורות), ושלבי "ברגל" שהיעד שלהם קרוב — הליכה
export async function finishTalks(g, max = 60 * 300) {
  let k = 0;
  while (k < max) {
    const s = await g.info();
    if (!s.a) return true;
    if (s.a.type === 'talk' || s.a.intro) await g.tap('KeyE');
    await g.fstep(150);
    k += 154;
  }
  return false;
}

// מרדף במקלדת: נוסעים אל הרכב המטרה (a.target) — מסלול כביש כשהוא רחוק, ישר אליו כשהוא קרוב; עד שהשלב מתחלף
export async function chaseBot(g, { max = 60 * 240, speed = 30, stepId = null } = {}) {
  let ticks = 0, maxK = 0;
  const until = stepId ? new Function('o', `return !o.a || o.a.stepId !== '${stepId}';`) : undefined;
  while (ticks < max) {
    const s = await g.ev(() => { const T = window.__TC3D, a = T.api('missions').active(), p = T.api('player').position(); return { a, p }; });
    if (!s.a || (stepId && s.a.stepId !== stepId) || !s.a.target) return { why: 'step', ticks, maxK, a: s.a };
    const tg = s.a.target;
    const d = Math.hypot(tg.x - s.p.x, tg.z - s.p.z);
    const pts = d < 45 ? [[s.p.x, s.p.z], [tg.x, tg.z]] : await roadPath(g, { x: tg.x, z: tg.z });
    const r = await drive(g, pts, { speed: d < 45 ? Math.min(speed, 20) : speed, through: true, max: 90, stopShort: 2, until });
    ticks += r.ticks;
    maxK = Math.max(maxK, r.maxK);
    if (r.why === 'until' || r.why === 'novehicle') return { why: r.why, ticks, maxK };
  }
  return { why: 'timeout', ticks, maxK };
}
