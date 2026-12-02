// ספרייה (לא תסריט) לתסריטי save_* / seq_* / perf_* של פרק 3 (סוכן 3 — שמירה, רצף, תנאים, ביצועים).
// שימוש: import { … } from './save_lib.mjs' — אין לה שורת הרצה משלה.
//
// מה יש כאן:
//  · open(q, o) — דפדפן SwiftShader + שרת על dist (TC3D_DIST; ברירת מחדל: /tmp/ch3/save/dist_nomin — בנייה בלי כיווץ, כמו ש-perf צריך).
//    המשחק כמו שהוא — בלי שום טלאי. ‏o.plant — מפתחות localStorage שנשתלים לפני הטעינה הראשונה בלבד (רענון אחר כך
//    טוען את מה שהמשחק עצמו שמר). במשחק הרגיל קוראים רק: HUD (DOM), צילומים, ו-localStorage (האחסון של הדפדפן).
//  · BOT — הנהג במקלדת אמיתית (העתק של tests/qa/r5/chapters.mjs), ו-player(page) — שחקן: G, F, נהיגה, הליכה, המתנה.
//  · census(page) — (‏?test בלבד, דרך __TC3D.api) ספירה: רכבים (לפי סוג ונהג), סמנים, דמויות, זיכרון JS, גאומטריות/טקסטורות/תוכניות.
//  · buildSave(o) — שמירה שבונים ביד (tc3d.save.<slot>): missions/economy/player/clock — כמו בתדריך.
//  · real(page) — עזרים למשחק הרגיל: "המשך"/"טען משחק" בעכבר, Esc → "שמירה", קריאת localStorage, טקסט ה-HUD.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
import { loadWorld } from '../../missions/world_node.mjs';
import { createRoadNet } from '../../../src/systems/missions/roadnet.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const DIST = path.resolve(process.env.TC3D_DIST || '/tmp/ch3/save/dist_nomin');
export const OUT = process.env.CH3_OUT || '/tmp/ch3/save';
export const VW = 240, VH = 135; // קטן — SwiftShader על 4 מעבדים משותפים
export const ARGS = ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'];
fs.mkdirSync(OUT, { recursive: true });

// ---------- ✓/✗ ----------
export function checker() {
  const results = [];
  const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); return !!cond; };
  const done = () => { const bad = results.filter((r) => !r.pass); console.log(bad.length ? `\n${bad.length} מתוך ${results.length} נכשלו` : `\nהכול עבר (${results.length})`); return bad.length ? 1 : 0; };
  return { results, ok, done };
}

let server = null;
export async function server0() { if (!server) server = await serve(DIST, 0); return server; }

export async function launch() { return chromium.launch({ args: ARGS }); }

// דף חדש (הקשר חדש — localStorage ריק). q: '?test&rstill&keys' / '' (המשחק הרגיל) …
export async function open(browser, q = '?test&rstill&keys&nosave', o = {}) {
  const srv = await server0();
  const context = await browser.newContext({ viewport: { width: o.w || VW, height: o.h || VH }, deviceScaleFactor: 1 });
  if (o.plant) {
    await context.addInitScript((data) => {
      try {
        if (sessionStorage.getItem('__planted')) return;
        sessionStorage.setItem('__planted', '1');
        localStorage.clear();
        for (const [k, v] of Object.entries(data)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      } catch { /* */ }
    }, o.plant);
  }
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const t0 = Date.now();
  await page.goto(srv.url + q);
  await waitReady(page);
  const ms = Date.now() - t0;
  return { page, context, errors, loadMs: ms, close: () => context.close() };
}
export async function waitReady(page, timeout = 300000) {
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout });
  const st = await page.evaluate(() => document.body.dataset.state);
  if (st !== 'ready') throw new Error('המשחק לא עלה: ' + st);
}

// ---------- ספירה (הצטברות) ----------
export async function census(page, { gc = true } = {}) {
  return page.evaluate((gc) => {
    if (gc && window.gc) { window.gc(); window.gc(); }
    const T = window.__TC3D, A = (id) => T.api(id);
    const vl = A('vehicles').list() || [];
    const TR = A('traffic');
    const byType = {}, byDriver = {};
    for (const v of vl) { byType[v.type] = (byType[v.type] || 0) + 1; byDriver[v.driver] = (byDriver[v.driver] || 0) + 1; }
    // רכבים שלא של התנועה ולא של המשטרה ולא של השחקן: רכבי משימה (האפור — sedan עם נהג ai) ורכבים שנשארו בצד
    const own = vl.filter((v) => v.driver !== 'player' && v.type !== 'police' && !(TR && TR.isAi && TR.isAi(v.id)));
    const mk = A('ui').markers() || [];
    const npcs = (A('npc').list && A('npc').list()) || [];
    const R = A('render').renderer && A('render').renderer();
    const info = R && R.info ? { geo: R.info.memory.geometries, tex: R.info.memory.textures, prog: R.info.programs ? R.info.programs.length : 0 } : {};
    const scene = A('render').scene && A('render').scene();
    let objs = 0; if (scene) scene.traverse(() => { objs++; });
    return {
      t: Math.round(T.state().t * 10) / 10, vehicles: vl.length, byType, byDriver,
      grey: own.filter((v) => v.driver === 'ai' && (v.type === 'sedan' || v.type === 'VH-SD-02' || v.type === 'grey_sedan')).length,
      own: own.map((v) => `${v.id}:${v.type}:${v.driver}@${Math.round(v.x)},${Math.round(v.z)}`),
      markers: mk.length, markerIds: mk.map((m) => m.id), npcs: Array.isArray(npcs) ? npcs.length : 0, npcIds: Array.isArray(npcs) ? npcs : [],
      heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576 * 10) / 10 : null,
      ...info, sceneObjs: objs,
    };
  }, gc);
}

// ---------- מסלולים על רשת הכבישים (כמו ה-GPS) ----------
let net = null;
export function roadNet() { if (!net) net = createRoadNet(loadWorld().roads); return net; }
export function roadPath(a, b) {
  const r = roadNet().route(a, b);
  const pts = r && r.length ? r.map((p) => (Array.isArray(p) ? p : [p.x, p.z])) : [[a.x, a.z]];
  pts.push([b.x, b.z]);
  return pts;
}

// ---------- הנהג (בתוך הדף) — העתק של tests/qa/r5/chapters.mjs ----------
export const BOT = `
window.__bot = (() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
  const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
  const keys = { up: false, down: false, left: false, right: false, handbrake: false };
  const CODE = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', handbrake: 'Space', boost: 'ShiftLeft' };
  const set = async (k, v) => { if (keys[k] !== v) { keys[k] = v; await window.kbd(CODE[k], v); } };
  const off = async () => { for (const k in keys) await set(k, false); };
  const key = (a) => a ? [a.id, a.stepId, a.phase || '', a.need || '', a.intro ? 'i' : ''].join('|') : 'none';
  async function drive(pts, o) {
    o = o || {};
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = lens[lens.length - 1];
    const k0 = key(M.active());
    const tg0 = (M.active() || {}).target;
    const tkey = (t) => t ? Math.round(t.x) + ',' + Math.round(t.z) : '';
    let s = 0, i = 1, ticks = 0, stuck = 0, rev = 0, maxK = 0, unstuck = 0, revs = 0;
    const trail = [];
    const at = (d) => { d = Math.max(0, Math.min(total, d)); let j = 1; while (j < pts.length - 1 && lens[j] < d) j++; const t = (d - lens[j - 1]) / Math.max(1e-6, lens[j] - lens[j - 1]); return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]; };
    const N = o.N || 5;
    const rt0 = performance.now();
    while (ticks < (o.max || 60 * 150)) {
      const vid = P.vehicle();
      const v = vid && V.get(vid);
      if (!v) break;
      let best = 1e18, bs = s;
      for (let j = Math.max(1, i - 2); j < Math.min(pts.length, i + 14); j++) {
        const ax = pts[j - 1][0], az = pts[j - 1][1], bx = pts[j][0], bz = pts[j][1];
        const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
        let t = ((v.x - ax) * dx + (v.z - az) * dz) / L2; t = Math.max(0, Math.min(1, t));
        const px = ax + dx * t, pz = az + dz * t, d = (v.x - px) ** 2 + (v.z - pz) ** 2;
        if (d < best) { best = d; bs = lens[j - 1] + Math.sqrt(L2) * t; i = j; }
      }
      s = Math.max(s, bs);
      const spd = Math.abs(v.speed || 0);
      const left = total - s;
      const look = 6 + spd * 0.6;
      const tp = at(s + look);
      const want = Math.atan2(tp[0] - v.x, -(tp[1] - v.z));
      const err = wrap(want - v.heading);
      const a1 = at(s + look), a2 = at(s + look + 25);
      const h1 = Math.atan2(a1[0] - v.x, -(a1[1] - v.z)), h2 = Math.atan2(a2[0] - a1[0], -(a2[1] - a1[1]));
      const curv = Math.abs(wrap(h2 - h1));
      let vmax = (o.speed || 20) * (curv > 1.2 ? 0.35 : curv > 0.7 ? 0.5 : curv > 0.35 ? 0.75 : 1);
      vmax = Math.min(vmax, 3 + Math.sqrt(Math.max(0, left - (o.stopShort || 4))) * 2.2);
      if (o.slowEnd && left < 30) vmax = Math.min(vmax, 2.5);
      const endD = Math.hypot(pts[pts.length - 1][0] - v.x, pts[pts.length - 1][1] - v.z);
      if (!o.race && (left < (o.stopShort || 4) + 1 || endD < (o.stopShort || 4) + 1)) vmax = 0;
      if (o.race) vmax = Math.max(vmax, 12);
      maxK = Math.max(maxK, Math.round(spd * 3.6));
      if (spd < 0.8 && ticks > 60) stuck += N; else stuck = Math.max(0, stuck - N);
      if (ticks % 600 < N) trail.push([Math.round(v.x), Math.round(v.z), Math.round(spd * 3.6), Math.round(s), Math.round((v.damage || 0) * 100)]);
      if (stuck > 150 && !rev) { rev = 70; stuck = 0; revs++; }
      if (unstuck >= 3 && revs >= 3) {
        const other = V.nearest(v.x, v.z, 40, (o) => o.id !== vid && o.kind !== 'boat');
        if (other) { await off(); await window.kbd('KeyF', true); await window.kbd('KeyF', false); T.step(60); const o2 = V.get(other); if (o2) { P.teleport(o2.x + 2.5, o2.z, 0); T.step(3); P.enter(other); T.step(60); } return { why: 'swap', ticks, s, total, maxK, unstuck, trail, swapped: other, dmg: Math.round((v.damage || 0) * 100) }; }
      }
      if (revs >= 3) { const q = at(s + 12), q2 = at(s + 16); V.teleport(vid, { x: q[0], z: q[1], heading: Math.atan2(q2[0] - q[0], -(q2[1] - q[1])) }); revs = 0; unstuck++; T.step(2); }
      if (rev > 0) {
        rev -= N;
        await set('up', false); await set('down', true); await set(err > 0 ? 'left' : 'right', true); await set(err > 0 ? 'right' : 'left', false);
      } else {
        await set('down', vmax === 0 ? spd > 0.3 : spd > vmax + 2);
        await set('up', spd < vmax);
        await set('left', err < -0.06); await set('right', err > 0.06);
        await set('handbrake', false);
      }
      if (window.__beforeStep) window.__beforeStep(N);
      T.step(N);
      ticks += N;
      if (window.__afterStep) window.__afterStep(N);
      const a = M.active();
      if (key(a) !== k0 || (o.race && !o.chase && tkey(a && a.target) !== tkey(tg0))) { await off(); return { why: 'step', ticks, s, total, maxK, unstuck, trail, ms: Math.round(performance.now() - rt0) }; }
      if (o.until && o.until()) { await off(); return { why: 'until', ticks, s, total, maxK, unstuck, trail }; }
      if (vmax === 0 && spd < 1.5) { await off(); return { why: 'end', ticks, s, total, maxK, unstuck, trail }; }
    }
    await off();
    return { why: ticks >= (o.max || 60 * 150) ? 'timeout' : 'novehicle', ticks, s, total, maxK, unstuck, trail };
  }
  return { drive, off, key };
})();
`;

// ---------- השחקן (מצב ‎?test&rstill&keys) ----------
// hooks: onKey(s, key) — בכל שינוי שלב/מצב; stepFn(n) — במקום T.step (למדידות)
export async function player(page, o = {}) {
  await page.exposeFunction('kbd', (code, down) => (down ? page.keyboard.down(code) : page.keyboard.up(code)));
  await page.addScriptTag({ content: BOT });
  const ev = (fn, a) => page.evaluate(fn, a);
  const st = () => ev(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
    const p = P.position(), vid = P.vehicle(), v = vid ? V.get(vid) : null;
    return { tick: T.state().tick, t: T.state().t, tod: T.state().tod, a: M.active(), avail: M.available(), p: { x: p.x, z: p.z, h: p.heading }, vid, vtype: v ? v.type : null, money: T.api('economy').money(), retry: T.state().missions.retry, done: T.state().missions.done, ui: T.state().ui, prog: M.progress() };
  });
  const TAPC = { use: 'KeyF', mission: 'KeyG', action: 'KeyE', phone: 'KeyP' };
  const tap = async (a) => { await page.keyboard.down(TAPC[a] || a); await page.keyboard.up(TAPC[a] || a); };
  const step = (n) => ev((n) => { window.__TC3D.step(n); }, n);
  let seq = await ev(() => (window.__TC3D.events(1)[0] || { seq: 0 }).seq);
  const evlog = [];
  async function pullEvents() {
    const evs = await ev((s) => window.__TC3D.events(300).filter((e) => e.seq > s).map((e) => ({ seq: e.seq, type: e.type, p: e.payload })), seq);
    for (const e of evs) { seq = Math.max(seq, e.seq); evlog.push(e); }
    return evs;
  }
  const log = (...a) => { if (!o.quiet) console.log('   ', ...a); };
  const notes = [];
  async function walkTo(t) {
    const s = await st();
    if (s.vid) { await tap('use'); await step(90); }
    const p = (await st()).p;
    const d = Math.hypot(t.x - p.x, t.z - p.z);
    const n = Math.round((d / 5) * 60);
    for (let k = 0; k < n; k += 60) await step(Math.min(60, n - k));
    await ev((t) => window.__TC3D.api('player').teleport(t.x, t.z, 0), t);
    await step(10);
    return d;
  }
  async function enterVehicle(vid) {
    const info = await ev((vid) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const v = V.get(vid); const p = P.position(); return v && { x: v.x, z: v.z, h: v.heading, d: Math.hypot(v.x - p.x, v.z - p.z), cur: P.vehicle() }; }, vid);
    if (!info) return false;
    if (info.cur === vid) return true;
    if (info.cur) { await tap('use'); await step(90); }
    await walkTo({ x: info.x + Math.cos(info.h) * 2.2, z: info.z + Math.sin(info.h) * 2.2 });
    for (let k = 0; k < 3; k++) {
      await tap('use');
      await step(120);
      if ((await ev(() => window.__TC3D.api('player').vehicle())) === vid) return true;
    }
    notes.push('F ליד הרכב לא הכניס אליו — ' + vid);
    await ev((vid) => window.__TC3D.api('player').enter(vid), vid);
    await step(90);
    return (await ev(() => window.__TC3D.api('player').vehicle())) === vid;
  }
  async function driveTo(t, oo = {}) {
    const s = await st();
    const pts = roadPath({ x: s.p.x, z: s.p.z }, t);
    return ev(([pts, oo]) => window.__bot.drive(pts, { ...oo }), [pts, oo]);
  }
  async function waitChange(maxTicks = 60 * 120) {
    const k0 = await ev(() => window.__bot.key(window.__TC3D.api('missions').active()));
    let n = 0;
    while (n < maxTicks) {
      await step(30); n += 30;
      const k = await ev(() => window.__bot.key(window.__TC3D.api('missions').active()));
      if (k !== k0) return n;
    }
    return n;
  }
  // מחכה שהמשימה תהיה זמינה (delay), נוסע לסמן ולוחץ G. מחזיר את ה-tick של ההתחלה, או null
  async function begin(id, { maxWait = 60 * 180, onWait } = {}) {
    let s = await st();
    let waited = 0;
    while (!s.avail.some((a) => a.id === id) && waited < maxWait) { if (onWait) await onWait(waited, s); await step(60); waited += 60; s = await st(); }
    const av = s.avail.find((a) => a.id === id);
    if (!av) return { ok: false, waited };
    if (av.x != null) {
      const d = Math.hypot(av.x - s.p.x, av.z - s.p.z);
      if (d > 20) {
        if (s.vid) { const r = await driveTo({ x: av.x, z: av.z }, { stopShort: 6, slowEnd: true }); log(`נסיעה לסמן ${id}: ${Math.round(r.s)} מ', ${Math.round(r.ticks / 60)} שנ׳ (${r.why})`); }
        else await walkTo({ x: av.x + 3, z: av.z });
      }
    }
    await tap('mission');
    await step(5);
    s = await st();
    return { ok: !!(s.a && s.a.id === id), waited, s };
  }
  // ממשיך לשחק את המשימה הפעילה עד שהיא נגמרת. hooks.onKey(s, k) בכל שינוי מצב
  async function play(id, hooks = {}) {
    let s = await st();
    const t0 = s.tick;
    let guard = 0, last = '', same = 0;
    while (guard++ < 1500) {
      s = await st();
      if (!s.a) break;
      if (s.a.id !== id) { notes.push(`${id}: פעילה אחרת ${s.a.id}`); break; }
      const k = [s.a.stepId, s.a.phase, s.a.need, s.a.intro].join('|');
      if (k !== last) {
        log(`${((s.tick - t0) / 60).toFixed(0).padStart(4)} שנ׳ · ${s.a.stepId} ${s.a.type}${s.a.phase ? '/' + s.a.phase : ''}${s.a.need ? ' need=' + s.a.need : ''}${s.a.intro ? ' (פתיח)' : ''} — "${s.a.objective}"${s.a.target ? ` → ${Math.round(s.a.target.x)},${Math.round(s.a.target.z)} r${s.a.target.radius}` : ''}${s.ui.gps ? '' : ' [בלי GPS]'}`);
        last = k; same = 0;
        if (hooks.onKey) { const r = await hooks.onKey(s, k); if (r === 'stop') return { stopped: true, s }; }
      } else same++;
      if (hooks.onIter) await hooks.onIter(s);
      if (same > (['chase', 'follow', 'race'].includes(s.a.type) ? 400 : 25)) { notes.push(`${id}: תקוע ב-${k}`); break; }
      const a = s.a;
      if (a.intro || a.type === 'talk') { await waitChange(60 * 90); continue; }
      if (a.need === 'role' || a.need === 'vehicle' || a.needVid) {
        const vid = a.needVid || (a.target && (await ev((t) => window.__TC3D.api('vehicles').nearest(t.x, t.z, 8), a.target)));
        if (vid) { await enterVehicle(vid); continue; }
      }
      if (a.need === 'foot' || a.need === 'exit') { await tap('use'); await step(90); continue; }
      if (a.type === 'stunt' && a.target && Number.isFinite(a.target.heading) && s.vid) {
        const tg = a.target, h = tg.heading, fx = Math.sin(h), fz = -Math.cos(h);
        const run = { x: tg.x - fx * 300, z: tg.z - fz * 300 };
        await driveTo(run, { stopShort: 6, slowEnd: true });
        if (hooks.onStunt) await hooks.onStunt('runup');
        await page.keyboard.down('ShiftLeft');
        const r = await ev(([pts]) => window.__bot.drive(pts, { speed: 45, race: true, max: 60 * 40 }), [[[run.x, run.z], [tg.x, tg.z], [tg.x + fx * 150, tg.z + fz * 150]]]);
        await page.keyboard.up('ShiftLeft');
        log(`   קפיצה: שיא ${r.maxK} קמ"ש (${r.why})`);
        await step(120);
        continue;
      }
      if (a.target) {
        const tg = a.target;
        if ((tg.radius || 10) <= 5) {
          const tv = await ev((t) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const id = V.nearest(t.x, t.z, 5); return id && id !== P.vehicle() ? id : null; }, tg);
          if (tv) {
            const p = (await st()).p;
            if (Math.hypot(tg.x - p.x, tg.z - p.z) > 25 && s.vid) await driveTo({ x: tg.x, z: tg.z }, { stopShort: 14, slowEnd: true });
            await enterVehicle(tv);
            continue;
          }
        }
        if (!s.vid) {
          const far = Math.hypot(tg.x - s.p.x, tg.z - s.p.z) > 150;
          const car = far && (await ev((p) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 80, (o) => o.driver !== 'ai'), s.p));
          if (car && (await enterVehicle(car))) continue;
          await walkTo({ x: tg.x, z: tg.z });
          await waitChange(60 * 3);
          continue;
        }
        const slow = a.type === 'deliver' || a.type === 'drive_to';
        const chase = a.type === 'chase' || a.type === 'follow';
        // שלב עם שעון (m11: 3:00) — נוהגים כמו שחקן שממהר (o.timedSpeed)
        const spd = chase ? 30 : a.timeLeft != null && o.timedSpeed ? o.timedSpeed : 19;
        const r = await driveTo({ x: tg.x, z: tg.z }, { stopShort: Math.min(4, (tg.radius || 10) * 0.3), slowEnd: slow, speed: spd, race: chase, chase, max: chase ? 60 * 3 : undefined });
        log(`   נהיגה: ${Math.round(r.s)}/${Math.round(r.total)} מ' ב-${Math.round(r.ticks / 60)} שנ׳ משחק, שיא ${r.maxK} קמ"ש (${r.why}${r.unstuck ? ', חילוץ ×' + r.unstuck : ''})`);
        if (r.why === 'swap') notes.push(`${id}/${a.stepId}: הרכב נתקע — עברנו לרכב אחר ${r.swapped}`);
        if (r.unstuck) notes.push(`${id}/${a.stepId}: הרכב נתקע ${r.unstuck} פעמים — ${JSON.stringify(r.trail.slice(-4))}`);
        if (r.why === 'end' || r.why === 'timeout') await step(90);
        continue;
      }
      await waitChange(60 * 30);
    }
    await pullEvents();
    s = await st();
    const ev2 = evlog.filter((e) => e.type === 'mission:completed' && e.p.id === id);
    return { completed: ev2.length > 0, secs: Math.round((s.tick - t0) / 60), s, failed: evlog.filter((e) => e.type === 'mission:failed' && e.p.id === id).map((e) => e.p.code) };
  }
  // כמו שחקן: נכשלה → G ("נסה שוב") עד tries פעמים
  async function playRetry(id, hooks = {}, tries = 3) {
    const fails = [];
    let r = null, secs = 0;
    for (let k = 0; k <= tries; k++) {
      r = await play(id, hooks);
      secs += r.secs;
      if (r.completed || r.stopped) break;
      await pullEvents();
      const f = evlog.filter((e) => e.type === 'mission:failed' && e.p.id === id).slice(-1)[0];
      fails.push(f ? f.p.code || f.p.reason : '?');
      const s = await st();
      log(`   נכשלה (${fails[fails.length - 1]}) — retry=${s.retry}`);
      if (k === tries) break;
      if (hooks.onFail) { const x = await hooks.onFail(r, fails); if (x === 'stop') break; }
      await step(60);
      await tap('mission');
      await step(10);
      const s2 = await st();
      if (!s2.a || s2.a.id !== id) { log('   G לא התחיל ניסיון חוזר: ' + JSON.stringify(s2.a)); break; }
    }
    return { ...r, secs, failed: fails };
  }
  return { page, ev, st, tap, step, walkTo, enterVehicle, driveTo, waitChange, begin, play, playRetry, pullEvents, evlog, notes, log };
}

// מקדם את הסיפור עד לפני המשימה id (start force + complete — "קיצור כדי להגיע למקום"), עם הכסף והדגלים של המשחק
export async function skipTo(page, id) {
  return page.evaluate((id) => {
    const T = window.__TC3D, M = T.api('missions');
    const order = M.list().filter((m) => m.kind === 'story').map((m) => m.id);
    for (const m of order) {
      if (m >= id) break;
      if (M.isDone(m)) continue;
      M.start(m, { force: true }); T.step(3); M.complete(); T.step(3);
    }
    return M.progress();
  }, id);
}

// רכב לשחקן ליד נקודה (טלפורט — קיצור)
export async function carAt(page, x, z, heading = 0, type = null) {
  return page.evaluate(([x, z, h, type]) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), C = T.api('city');
    const n = C.nearestRoad ? C.nearestRoad(x, z, 300) : null;
    const q = n ? { x: n.x, z: n.z, heading: Number.isFinite(n.heading) ? n.heading : h } : { x, z, heading: h };
    let vid = P.vehicle();
    if (vid && type && (V.get(vid) || {}).type !== type) { P.exit && P.exit(); T.step(30); V.despawn(vid); vid = null; }
    if (!vid) { vid = V.spawn(type || 'sedan', q, { driver: 'none' }); T.step(2); P.teleport(q.x + 2, q.z, 0); T.step(2); P.enter(vid); T.step(30); }
    V.teleport(vid, q); T.step(20);
    return { vid, type: (V.get(vid) || {}).type, ...q };
  }, [x, z, heading, type]);
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export function writeJson(file, obj) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(obj)); }

// ---------- שמירה שבונים ביד (כמו בתדריך): tc3d.save.<slot> ----------
// המצב "בתחילת" כל משימה של פרק 3 — מה שהושלם, הדגלים, הכסף והפתיחות (לפי הנתונים: missions_ch1–3.json)
const BASE = {
  done: ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10'],
  flags: { team_named: true, chapter_done: 2, shuki_joined: true, shmuel_joined: true, shabtai_joined: true, gideon_refused: true, legend_heard: true },
  money: 3500,
  unlocked: ['phone_app', 'garage_save', 'jobs:tow', 'vehicle:tow_truck', 'jobs:delivery', 'jobs:taxi', 'jobs:races', 'jobs:ambulance', 'garage_upgrades'],
};
const AFTER = {
  m11: { flags: { logbook_found: true }, money: 300, unlocked: ['journal_pages'] },
  m12: { flags: { clue_old_town: true, clue_marina: true }, money: 350, unlocked: ['poi:marina_pier'] },
  m13: { flags: { gideon_suspected: true }, money: 400, unlocked: [] },
  m14: { flags: { clue_hills: true }, money: 500, unlocked: ['stunts'] },
  m15: { flags: { chapter_done: 3, clues_decoded: true }, money: 400, unlocked: [] },
};
export const CH3 = ['m11', 'm12', 'm13', 'm14', 'm15'];
// המצב לפני המשימה id (כל מה שלפניה בפרק 3 הושלם); id='end' — אחרי הפרק
export function stateBefore(id) {
  const st = { done: [...BASE.done], flags: { ...BASE.flags }, money: BASE.money, unlocked: [...BASE.unlocked] };
  for (const m of CH3) {
    if (m === id) break;
    st.done.push(m); Object.assign(st.flags, AFTER[m].flags); st.money += AFTER[m].money; st.unlocked.push(...AFTER[m].unlocked);
  }
  return st;
}
export function buildSave(id, { p, resume = {}, readyIn = {}, tod = 12, day = 3, t = 5000, announce = false, vtype = 'sport', mode = 'drive' } = {}) {
  const s = stateBefore(id);
  // announced: מה שכבר הוכרז (announce=true — כאילו ההודעה על המשימה הזמינה כבר הגיעה לטלפון)
  const announced = [...s.done, 'offer:race', 'offer:job', 'offer:photo', ...(announce ? [id] : [])];
  return {
    v: 1, at: Date.now(), clock: { t, tod, day, scale: 1 },
    systems: {
      missions: { v: 1, done: s.done, flags: s.flags, chapter: 3, readyIn, resume, announced },
      economy: { v: 1, money: s.money, unlocked: s.unlocked, up: { engine: 0, brakes: 0, grip: 0, nitro: 0 }, cars: [], done: s.done, chapter: 3 },
      player: { mode, x: p.x, z: p.z, heading: p.heading || 0, vtype: mode === 'drive' ? vtype : null, cam: 0 },
    },
  };
}

// ---------- המשחק הרגיל: עכבר, מקלדת, HUD, localStorage (בלי __TC3D) ----------
export function real(page) {
  const S = {
    hud: () => page.evaluate(() => (document.getElementById('hud').innerText || '').replace(/\s+/g, ' ')),
    objective: () => page.evaluate(() => { const o = document.querySelector('#hud .objective'); return o && o.classList.contains('on') ? o.innerText.replace(/\s+/g, ' ').trim() : ''; }),
    subtitle: () => page.evaluate(() => { const o = document.querySelector('#hud .sub'); return o && o.classList.contains('on') ? o.innerText.replace(/\s+/g, ' ').trim() : ''; }),
    clock: () => page.evaluate(() => { const e = document.querySelector('#hud .time'); return e ? e.innerText.trim() : ''; }),
    money: () => page.evaluate(() => { const e = document.querySelector('#hud .money .v'); return e ? Number(e.innerText.replace(/[^\d]/g, '')) : null; }),
    ls: (slot = 'auto') => page.evaluate((k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, 'tc3d.save.' + slot),
    lsKeys: () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('tc3d.'))),
    titleVisible: () => page.evaluate(() => { const m = document.querySelector('.ttl-menu'); return !!(m && m.offsetParent); }),
    // מסך הפתיחה → "המשך" (עכבר); מחכה שהמסך ייסגר
    async continueGame() {
      const b = page.getByRole('button', { name: /^המשך/ }).first();
      await b.waitFor({ state: 'visible', timeout: 120000 });
      const label = (await b.innerText()).replace(/\s+/g, ' ');
      await b.click();
      await page.waitForFunction(() => { const m = document.querySelector('.ttl-menu'); return !(m && m.offsetParent); }, null, { timeout: 60000 });
      await page.waitForTimeout(2500);
      return label;
    },
    // "טען משחק" → רשימת המשבצות (טקסט); i ≥ 0 — לוחצים על המשבצת
    async loadPanel(i = -1) {
      const b = page.getByRole('button', { name: /^טען משחק/ }).first();
      if (!(await b.isVisible().catch(() => false))) return null;
      await b.click();
      await page.waitForTimeout(700);
      const rows = await page.evaluate(() => [...document.querySelectorAll('.tco-slot')].map((x) => x.innerText.replace(/\s+/g, ' ')));
      if (i >= 0) { await page.locator('.tco-slot').nth(i).click(); await page.waitForFunction(() => { const m = document.querySelector('.ttl-menu'); return !(m && m.offsetParent); }, null, { timeout: 60000 }); await page.waitForTimeout(2500); }
      else { await page.getByRole('button', { name: /^חזרה/ }).first().click().catch(() => {}); await page.waitForTimeout(400); }
      return rows;
    },
    // Esc → "שמירה" → (כרטיסי ההשהיה: המשימה, הכסף, השעה) → "המשך לשחק"; מחזיר גם את מה שנכתב ל-tc3d.save.auto
    async pauseSave() {
      await page.keyboard.press('Escape');
      const sb = page.getByRole('button', { name: /^שמירה/ }).first();
      await sb.waitFor({ state: 'visible', timeout: 20000 });
      await sb.click();
      await page.waitForTimeout(600);
      const cards = await page.evaluate(() => [...document.querySelectorAll('.pz-card')].map((c) => c.innerText.replace(/\s+/g, ' ')));
      await page.getByRole('button', { name: /^המשך לשחק/ }).first().click();
      await page.waitForTimeout(800);
      return { cards, save: await S.ls('auto') };
    },
    async key(code, ms = 120) { await page.keyboard.down(code); await page.waitForTimeout(ms); await page.keyboard.up(code); },
    // HH:MM ב-HUD → דקות (שעון המשחק: דקה בשעון = שנייה של סימולציה בקנה 1)
    async clockMin() { const c = await S.clock(); const m = /(\d+):(\d+)/.exec(c); return m ? +m[1] * 60 + +m[2] : null; },
  };
  return S;
}
// מה פעיל לפי שמירה (resume של משימה פעילה = השלב הנוכחי: save() מוסיף את M.ckpt.index)
export function saveInfo(j) {
  if (!j) return null;
  const m = j.systems.missions || {};
  return { t: Math.round(j.clock.t), tod: +j.clock.tod.toFixed(2), day: j.clock.day, done: m.done, flags: m.flags, resume: m.resume, readyIn: m.readyIn, money: j.systems.economy && j.systems.economy.money, unlocked: j.systems.economy && j.systems.economy.unlocked, p: j.systems.player && { x: Math.round(j.systems.player.x), z: Math.round(j.systems.player.z), mode: j.systems.player.mode, vtype: j.systems.player.vtype } };
}
