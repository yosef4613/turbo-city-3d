// עזרים משותפים לבדיקות פרק 1 (r7-ch1): ch1_save.mjs, ‏ch1_perf.mjs.
// דפדפן SwiftShader אחד, שרת סטטי ל-TC3D_DIST, וספריית עזר בתוך הדף (window.__ch1) — קיצורי __TC3D רק כדי להגיע למקום:
// טלפורט ברכב, G (trigger), דילוג — כל השאר (שיחות, איסוף, גרירה, הגעה) — המנוע האמיתי.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DIST = process.env.TC3D_DIST || path.join(ROOT, 'dist');
export const OUT = process.env.CH1_OUT || '/tmp/ch1/c';
fs.mkdirSync(OUT, { recursive: true });
export const GPU_ARGS = ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];

export function results() {
  const list = [];
  const ok = (name, cond, info = '') => { list.push({ name, pass: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); return !!cond; };
  const note = (s) => console.log('   · ' + s);
  return { list, ok, note, failed: () => list.filter((r) => !r.pass) };
}

export async function launch({ w = 640, h = 360 } = {}) {
  const server = await serve(DIST, 0);
  const browser = await chromium.launch({ args: GPU_ARGS });
  const errs = [];
  let ctx = null;
  let page = null;
  async function newPage(storage = null) {
    if (ctx) await ctx.close();
    ctx = await browser.newContext({ viewport: { width: w, height: h } });
    if (storage) {
      // לפני כל טעינה: localStorage של המשחק (משחק רגיל — כמו שחקן שחוזר מחר)
      await ctx.addInitScript((items) => { try { if (location.protocol !== 'http:' || sessionStorage.getItem('__ch1_init')) return; sessionStorage.setItem('__ch1_init', '1'); localStorage.clear(); for (const [k, v] of Object.entries(items)) localStorage.setItem(k, v); } catch (e) { /* about:blank */ } }, storage);
    }
    page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 240)); });
    return page;
  }
  async function goto(q) {
    const t0 = Date.now();
    await page.goto(server.url + q);
    await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
    const st = await page.evaluate(() => document.body.dataset.state);
    if (st !== 'ready') throw new Error('הדף לא עלה: ' + st);
    return (Date.now() - t0) / 1000;
  }
  const close = async () => { await browser.close(); await server.close(); };
  return { server, browser, errs, newPage, goto, close, get page() { return page; }, get ctx() { return ctx; } };
}

// ===== הספרייה שבתוך הדף (מצב ?test) =====
export const LIB = `
window.__ch1 = (() => {
  const T = window.__TC3D;
  const A = (id) => T.api(id);
  const r1 = (x) => Math.round(x * 10) / 10;
  const r2 = (x) => Math.round(x * 100) / 100;
  const act = () => A('missions').active();
  function S() {
    const st = T.state();
    const P = A('player'), V = A('vehicles'), M = A('missions');
    const vid = P.vehicle(); const v = vid && V.get(vid); const p = P.position();
    const a = M.active();
    const mk = (A('ui').markers && A('ui').markers()) || [];
    const own = V.list().filter((o) => o.driver === 'none' || o.driver === 'player');
    return {
      tick: st.tick, tod: r2(st.tod), day: st.day, mode: A('core').mode(),
      act: a ? { id: a.id, i: a.index, step: a.stepId, type: a.type, need: a.need || null, intro: !!a.intro, phase: a.phase || null, tl: a.timeLeft ?? null, obj: a.objective, tg: a.target ? [Math.round(a.target.x), Math.round(a.target.z)] : null } : null,
      done: M.progress().done, flags: M.progress().flags, chapter: M.progress().chapter,
      avail: M.available().map((x) => x.id), money: A('economy').money(), unl: (st.economy.unlocked || []).slice().sort(),
      pl: { mode: P.mode(), vid, type: v ? v.type : null, x: r1(p.x), z: r1(p.z), dmg: v ? r1((v.damage || 0) * 100) : null },
      own: own.map((o) => ({ id: o.id, type: o.type, driver: o.driver, x: Math.round(o.x), z: Math.round(o.z) })),
      npcs: st.npc ? Object.keys(st.npc.npcs || {}) : [], conv: st.npc ? st.npc.conversing : null,
      marks: mk.map((m) => (m && m.id) || String(m)).sort(),
      gps: st.ui.gps ? [Math.round(st.ui.gps.x), Math.round(st.ui.gps.z)] : null, obj: st.ui.objective || '', call: st.ui.call || null, uiOpen: st.ui.open || null,
      wx: A('render').weather(), wet: A('render').wetness(), dens: A('traffic').density(),
      police: { en: st.police ? st.police.enabled : null, w: st.police ? st.police.wanted : null },
      comms: st.missions.comms, retry: st.missions.retry, speaking: st.audio ? st.audio.speaking : null, ctl: P.controlEnabled(),
      errs: Object.keys(T.errors() || {}).length ? T.errors() : null,
    };
  }
  function waitFor(pred, maxSec = 120, chunk = 30) { let k = 0; while (!pred() && k * chunk < maxSec * 60) { T.step(chunk); k++; } return { ok: !!pred(), sec: r1((k * chunk) / 60) }; }
  function clear(x, z) { try { A('traffic').clearArea(x, z, 40); } catch (e) { /* */ } }
  function drive(x, z, h) {
    clear(x, z);
    // player.teleport: ברכב — מזיז את הרכב (וגם מסיים "כניסה" שבאמצע; vehicles.teleport בזמן הכניסה לא תפס)
    A('player').teleport(x, z, h || 0);
    T.step(3);
  }
  function roadNear(x, z, max = 60) { const n = A('city').nearestRoad(x, z, max); return n && Math.hypot(n.x - x, n.z - z) < max ? n : { x, z, heading: 0 }; }
  function enterVid(vid) {
    const P = A('player');
    if (!vid || P.vehicle() === vid) return P.vehicle() === vid;
    if (P.vehicle()) { P.exit(); T.step(50); }
    const v = A('vehicles').get(vid); if (!v) return false;
    P.teleport(v.x + Math.cos(v.heading) * 2.6, v.z + Math.sin(v.heading) * 2.6, v.heading); T.step(3); P.enter(vid); T.step(70);
    return P.vehicle() === vid;
  }
  // הדרישה של השלב: ברגל / רכב התפקיד / רכב כלשהו
  function meetNeed() {
    const a = act(); if (!a || !a.need) return true;
    const P = A('player');
    if (a.need === 'foot') { P.exit(); T.step(60); }
    else if (a.need === 'role' && a.needVid) enterVid(a.needVid);
    else if (a.need === 'vehicle') { const n = A('vehicles').nearest ? A('vehicles').nearest(P.position().x, P.position().z, 80, (o) => o.kind !== 'boat') : null; if (n) enterVid(n); }
    T.step(10);
    return !(act() || {}).need;
  }
  // נסיעה למטרה (טלפורט ברכב, עצירה); גרירה — 9 מ' לפני הרכב התקוע, בכיוון שלו
  function toTarget() {
    const a = act(); if (!a || !a.target) return false;
    const t = a.target;
    if (a.type === 'deliver' && a.phase === 'pickup' && t.radius === 14) {
      const V = A('vehicles'); const pv = A('player').vehicle();
      const v = V.list().filter((o) => o.id !== pv && o.driver === 'none').sort((p, q) => Math.hypot(p.x - t.x, p.z - t.z) - Math.hypot(q.x - t.x, q.z - t.z))[0];
      if (v) { drive(v.x + Math.sin(v.heading) * 9.5, v.z - Math.cos(v.heading) * 9.5, v.heading); T.step(40); return true; }
    }
    const n = roadNear(t.x, t.z, Math.max(6, (t.radius || 15) * 0.7));
    drive(n.x, n.z, n.heading || 0); T.step(40);
    return true;
  }
  const key = () => { const a = act(); return a ? [a.id, a.index, a.phase || '', a.need || '', a.intro ? 'i' : ''].join('|') : 'none'; };
  // צעד אחד במשימה כמו שחקן מהיר: שיחה — מחכים; דרישה — ממלאים; מטרה — "נוסעים"
  function advance(maxSec = 150) {
    const k0 = key();
    const a = act(); if (!a) return { why: 'none' };
    if (a.intro || a.type === 'talk') { const w = waitFor(() => key() !== k0, maxSec); return { why: 'talk', sec: w.sec, ok: w.ok }; }
    if (a.need) { meetNeed(); if (key() !== k0) return { why: 'need' }; }
    // "קח את הגרר" (enterVehicle): המטרה היא הרכב עצמו (רדיוס 4) — נכנסים אליו (F), לא נוסעים לתוכו
    if (a.type === 'drive_to' && a.target && a.target.radius === 4) {
      const t = a.target; const pv = A('player').vehicle();
      const v = A('vehicles').list().filter((o) => o.id !== pv && o.driver === 'none').sort((p, q) => Math.hypot(p.x - t.x, p.z - t.z) - Math.hypot(q.x - t.x, q.z - t.z))[0];
      if (v && Math.hypot(v.x - t.x, v.z - t.z) < 6) { enterVid(v.id); const w = waitFor(() => key() !== k0, 10, 10); return { why: 'enter', ok: w.ok }; }
    }
    // הוראה עם מקש ("F — החזק: פתח את מכסה המנוע", "R — הדלק את הרדיו"): לוחצים כמו שחקן; "החזק" — עד שההוראה מתחלפת
    const obj = () => { const q = act(); return q ? (q.objective || '').replace(/[\d.%]+/g, '') : ''; };
    const o0 = obj(), moved = () => key() !== k0 || obj() !== o0;
    const kq = /^([EFRH]) — /.exec(a.objective || '');
    if (kq) {
      const f = (type) => window.dispatchEvent(new KeyboardEvent(type, { code: 'Key' + kq[1], key: kq[1].toLowerCase(), bubbles: true }));
      const hold = kq[1] === 'H' || /החזק/.test(a.objective);
      const on = () => { const o = (act() || {}).objective || ''; return key() === k0 && (o.startsWith(kq[1] + ' — ') || /%/.test(o)); };
      f('keydown'); if (hold) waitFor(() => !on(), 10, 15); else T.step(6); f('keyup'); T.step(15);
      const w = waitFor(moved, 4, 10);
      return { why: 'key', ok: w.ok };
    }
    // ברגל, למשהו קטן (ג'ריקן, סולם, קצה של כבל): עומדים לידו בדיוק, לא על הכביש הקרוב
    if (a.target && a.target.radius < 6 && !A('player').vehicle()) {
      A('player').teleport(a.target.x, a.target.z, A('player').position().heading || 0); T.step(20);
      return { why: 'walk', ok: waitFor(moved, 6, 10).ok };
    }
    if (!a.target) return { why: 'wait', ok: waitFor(moved, 30, 10).ok };
    toTarget();
    const w = waitFor(() => key() !== k0, 20, 10);
    return { why: 'target', ok: w.ok, sec: w.sec };
  }
  // עד סוף המשימה (או עד שהמצב שלה מקיים pred)
  function runMission(id, pred, maxSteps = 90) {
    let same = 0, last = '';
    for (let k = 0; k < maxSteps; k++) {
      const a = act();
      if (!a || a.id !== id) return { done: A('missions').isDone(id), k };
      if (pred && pred(a)) return { at: true, k };
      const k0 = key() + '|' + (a.objective || '').replace(/[\d.%]+/g, '');
      same = k0 === last ? same + 1 : 0; last = k0;
      if (same >= 6) return { stuck: k0, obj: a.objective, tg: a.target };
      advance();
    }
    return { stuck: key() };
  }
  // התחלת המשימה הבאה כמו שחקן: נוסעים לסמן ולוחצים G, או G לשיחה
  function startNext(id) {
    const av = A('missions').available().find((x) => !id || x.id === id);
    if (!av) return false;
    if (av.x != null) { const n = roadNear(av.x, av.z, 30); drive(n.x, n.z, n.heading || 0); T.step(40); }
    const r = A('missions').trigger('G'); T.step(10);
    return r;
  }
  function waitAvail(id, maxSec = 90) { return waitFor(() => A('missions').available().some((x) => x.id === id), maxSec, 15); }
  function waitIdle(maxSec = 120) { return waitFor(() => !T.state().npc.conversing && !T.state().missions.comms, maxSec); }
  // גוש השמירה של משבצת (מהאחסון שבזיכרון): hasSave → JSON.parse(raw)
  function blob(slot) {
    const orig = JSON.parse; let last = null;
    JSON.parse = function (s, ...r) { if (typeof s === 'string' && s.includes('"systems"') && s.includes('"clock"')) last = s; return orig.call(this, s, ...r); };
    try { A('core').hasSave(slot); } finally { JSON.parse = orig; }
    return last;
  }
  // טעינת גוש לדף (save('inj') עם JSON.stringify שמחזיר את הגוש, ואז load)
  function inject(raw, slot = 'inj') {
    const orig = JSON.stringify;
    JSON.stringify = function (v, ...r) { if (v && typeof v === 'object' && v.systems && v.clock && v.v === 1) return raw; return orig.call(this, v, ...r); };
    try { T.save(slot); } finally { JSON.stringify = orig; }
    return T.load(slot);
  }
  function countNear(type, x, z, r) { return A('vehicles').list().filter((o) => o.type === type && o.driver !== 'traffic' && Math.hypot(o.x - x, o.z - z) < r).length; }
  return { T, A, S, waitFor, drive, roadNear, enterVid, meetNeed, toTarget, advance, runMission, startNext, waitAvail, waitIdle, blob, inject, countNear, act, key };
})();
true;
`;
