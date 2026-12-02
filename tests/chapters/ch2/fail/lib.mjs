// סוכן B (פרק 2 — כישלונות ו"נסה שוב"): עזרים משותפים לתסריטים ב-tests/chapters/ch2/fail/.
// דפדפן SwiftShader אחד, dist של ה-worktree (בנייה אם חסר), מצב הבוט ?test&rstill&keys (המקשים ב-page.keyboard,
// הזמן ב-__TC3D.step), ומשקיף DOM שרושם כל הודעה שעלתה למסך (toast, כרזה, כתובית, שיחה, חלון "לנסות שוב?").
// קיצורי __TC3D — רק כדי להגיע למקום (start force / complete של משימות קודמות, טלפורט, setDamageMul, setWanted).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../../tools/serve.mjs';
import { loadWorld } from '../../../missions/world_node.mjs';
import { createRoadNet } from '../../../../src/systems/missions/roadnet.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
export const OUT = process.env.CH2_OUT || '/tmp/ch2/B';
fs.mkdirSync(OUT, { recursive: true });

export function build(force = false) {
  if (!force && fs.existsSync(path.join(ROOT, 'dist/index.html')) && !process.argv.includes('--build')) return;
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) throw new Error('vite build נכשל');
}

// ---------- רשת הכבישים ב-Node (מסלולים לנהג) ----------
let NET = null;
export function net() { if (!NET) NET = createRoadNet(loadWorld().roads); return NET; }
export function roadPath(a, b) {
  const r = net().route(a, b);
  const pts = r && r.length ? r.map((p) => (Array.isArray(p) ? p : [p.x, p.z])) : [[a.x, a.z]];
  pts.push([b.x, b.z]);
  return pts;
}

// ---------- המשקיף (נטען לפני הדף) ----------
const OBSERVER = `
(() => {
  const L = window.__seen = [];
  const t0 = performance.now();
  const txt = (el) => (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
  const push = (k, s) => { if (!s) return; const last = L.length && L[L.length - 1]; if (last && last.k === k && last.s === s) return; L.push({ k, s: s.slice(0, 220), ms: Math.round(performance.now() - t0), tick: window.__TC3D ? window.__TC3D.state().tick : null }); };
  const scan = (n) => {
    if (!(n instanceof Element)) return;
    const cls = n.classList;
    if (cls.contains('toast')) push('toast-dom', txt(n));
    else if (n.closest && n.closest('.toasts') && n.parentElement && n.parentElement.classList.contains('toast')) push('toast-dom', txt(n.parentElement));
  };
  const watchClass = (sel, k) => {
    const el = document.querySelector(sel);
    if (!el) return false;
    const mo = new MutationObserver(() => { if (el.classList.contains('on') || k === 'banner') push(k, txt(el)); });
    mo.observe(el, { attributes: true, childList: true, subtree: true, characterData: true });
    return true;
  };
  const boot = () => {
    const root = document.body;
    if (!root) return setTimeout(boot, 50);
    new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) scan(n); }).observe(root, { childList: true, subtree: true });
    const later = () => {
      const ok = watchClass('.choice', 'choice') & watchClass('.banner', 'banner') & watchClass('.subs', 'sub') & watchClass('.notif', 'notif');
      if (!ok) setTimeout(later, 300);
    };
    later();
  };
  boot();
})();
`;

// ---------- פתיחה ----------
export async function open(q = '?test&rstill&keys&nosave&tod=12', { w = 192, h = 108, init = null } = {}) {
  build();
  const server = await serve(path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
  if (init) await page.addInitScript(init.fn, init.arg);
  await page.addInitScript({ content: OBSERVER });
  const t0 = Date.now();
  await page.goto(server.url + '/' + q);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 400000 });
  console.log(`[עלה ב-${((Date.now() - t0) / 1000).toFixed(0)} שנ' · ${q}]`);
  // במצב בדיקה: גם מה שנשלח ל-ui (הודעות טלפון/שיחה, toast) — לפני שה-ui מחליט אם להציג או לדחות (busy)
  await page.evaluate(() => {
    const T = window.__TC3D; if (!T) return;
    const U = T.api('ui'), L = window.__seen;
    const tick = () => T.state().tick;
    for (const [name, k] of [['phoneMessage', 'msg'], ['toast', 'toast']]) {
      const orig = U[name];
      if (typeof orig !== 'function') continue;
      U[name] = function (a, b, c) { try { L.push({ k: k === 'msg' ? (c && c.app === 'call' ? 'call' : 'msg') : 'toast', s: (k === 'msg' ? (a || '') + ': ' : '') + String(k === 'msg' ? b : a).slice(0, 200), tick: tick(), api: true }); } catch { /* */ } return orig.apply(this, arguments); };
    }
    // רכבי AI שנוצרו (יריבים / מטרות) — רק רישום
    const V = T.api('vehicles'), sp = V.spawn;
    window.__aiSpawned = [];
    V.spawn = function (type, pose, opts) { const id = sp.apply(this, arguments); try { const p = T.api('player').position(); const d = pose ? Math.hypot(pose.x - p.x, pose.z - p.z) : 1e9; if (opts && opts.driver === 'ai' && d < 25 && opts.livery !== 'police') window.__aiSpawned.push({ id, type, tick: tick(), d: Math.round(d) }); } catch { /* */ } return id; };
  });
  const g = mk(page, { server, browser, errors, w, h });
  return g;
}

function mk(page, { server, browser, errors, w, h }) {
  const ev = (fn, a) => page.evaluate(fn, a);
  const step = (n) => ev((n) => { window.__TC3D.step(n); }, n);
  // מקש אמיתי: לחיצה, 2 צעדים, שחרור, 2 צעדים
  const tap = async (code, hold = 2) => { await page.keyboard.down(code); await step(hold); await page.keyboard.up(code); await step(2); };
  const shot = async (name, big = true) => {
    if (big) await page.setViewportSize({ width: 960, height: 540 });
    await ev(() => { window.__TC3D.render(); window.__TC3D.render(); });
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    if (big) await page.setViewportSize({ width: w, height: h });
    return path.join(OUT, name + '.png');
  };
  // מצב מלא: משימה, רכב, חלון, הודעות
  const info = () => ev(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), W = T.api('world');
    const a = M.active(), vid = P.vehicle(), v = vid && V.get(vid), tm = vid && V.telemetry(vid), p = P.position();
    const ch = document.querySelector('.choice.on');
    const obj = document.querySelector('.objective.on');
    const st = T.state();
    const x = v ? v.x : p.x, z = v ? v.z : p.z;
    const road = (() => { try { const r = T.api('city').roadGraph ? null : null; return r; } catch { return null; } })();
    return {
      tick: st.tick, tod: +st.tod.toFixed(2),
      a: a ? { id: a.id, i: a.index, step: a.stepId, type: a.type, phase: a.phase || null, need: a.need || null, obj: a.objective, tl: a.timeLeft ?? null, intro: !!a.intro, target: a.target ? [Math.round(a.target.x), Math.round(a.target.z)] : null } : null,
      retry: st.missions.retry, avail: st.missions.available,
      mode: P.mode(), vid, vtype: v ? v.type : null, dmg: v ? +(+v.damage).toFixed(2) : null, destroyed: v ? !!v.destroyed : null,
      wet: tm ? !!tm.inWater : (W.isWater(x, z) ? 'foot-in-water' : false), water: !!W.isWater(x, z),
      roll: tm ? +((tm.roll || 0) * 57.3).toFixed(0) : null, pitch: tm ? +((tm.pitch || 0) * 57.3).toFixed(0) : null,
      pos: [Math.round(x), +(v ? v.y : p.y || 0).toFixed(1), Math.round(z)], h: +(v ? v.heading : p.heading).toFixed(2), kmh: v ? Math.round(Math.abs(v.speed) * 3.6) : 0,
      choice: ch ? ch.innerText.replace(/\s+/g, ' ').trim().slice(0, 90) : null,
      objective: obj ? obj.innerText.replace(/\s+/g, ' ').trim().slice(0, 120) : null,
      wanted: T.api('police').wanted ? T.api('police').wanted() : null,
      ctl: P.controlEnabled ? P.controlEnabled() : null,
      npcs: V.list ? V.list().filter((o) => o.driver === 'ai' && /coupe|shuki|rival/.test(o.type)).length : null,
    };
  });
  let seenMark = 0;
  // ההודעות שעלו למסך מאז הקריאה הקודמת
  const seen = async () => { const L = await ev((k) => (window.__seen || []).slice(k), seenMark); seenMark += L.length; return L; };
  let evSeq = 0;
  const events = async (re = '.') => {
    const L = await ev(([s, re]) => window.__TC3D.events(400).filter((e) => e.seq > s && new RegExp(re).test(e.type)).map((e) => ({ seq: e.seq, type: e.type, p: e.payload })), [evSeq, re]);
    return L;
  };
  const markEvents = async () => { evSeq = await ev(() => (window.__TC3D.events(1)[0] || { seq: 0 }).seq); };
  const close = async () => { await browser.close(); await server.close(); };
  return { page, ev, step, tap, shot, info, seen, events, markEvents, close, errors, browser, server };
}

// ---------- הגעה לפרק 2 ----------
// משלים (קיצור) את כל המשימות שלפני id, מחכה שתהיה זמינה, ומעמיד את השחקן ברכב (הטנדר מהמשחק או רכב ששמור לו).
export async function reach(g, id, { car = null, at = null } = {}) {
  const order = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10'];
  await g.ev((ids) => {
    const T = window.__TC3D, M = T.api('missions');
    if (M.active()) M.abort();
    for (const id of ids) if (!M.isDone(id)) { M.start(id, { force: true }); T.step(5); M.complete(); T.step(10); }
  }, order.slice(0, order.indexOf(id)));
  // ההשהיה של start.delay — זמן משחק אמיתי
  for (let k = 0; k < 60; k++) {
    const ok = await g.ev((id) => window.__TC3D.api('missions').available().some((a) => a.id === id), id);
    if (ok) break;
    await g.step(300);
  }
  // שחקן תקוע (ברגל במים / ברכב הרוס או טבוע) — קודם חזרה לכביש הקרוב (הבדיקה הבאה צריכה מצב נקי)
  const bad = await g.ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), vid = P.vehicle(), v = vid && V.get(vid), tm = vid && V.telemetry(vid), p = P.position();
    return (!vid && T.api('world').isWater(p.x, p.z)) || (v && (v.damage >= 0.999 || (tm && tm.inWater))) ? { x: p.x, z: p.z } : null; });
  if (bad) {
    const q = net().nearest(bad.x, bad.z, { maxDist: 600 });
    if (q) await g.ev(([x, z, h]) => { const T = window.__TC3D, P = T.api('player'); if (P.vehicle()) { P.exit(); T.step(60); } P.teleport(x, z, h || 0); T.step(30); }, [q.x, q.z, q.heading]);
  }
  await g.ev(([car, at]) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
    let vid = P.vehicle();
    if (car && (!vid || V.get(vid).type !== car)) {
      if (vid) { P.exit(); T.step(60); }
      const p = P.position();
      vid = V.spawn(car, { x: p.x + 4, z: p.z, heading: 0 }, { driver: 'none' });
      T.step(2); P.enter(vid); T.step(90);
      vid = P.vehicle();
    }
    if (!vid) { const p = P.position(); vid = V.spawn('oldpickup', { x: p.x + 4, z: p.z, heading: 0 }, { driver: 'none' }); T.step(2); P.enter(vid); T.step(90); vid = P.vehicle(); }
    if (at && vid) { V.teleport(vid, at); T.step(30); }
    if (vid) V.repair(vid);
  }, [car, at]);
  await g.markEvents();
  await g.seen();
}

// G כמו שחקן, ומחכים לסוף הפתיח (שיחה) — עד שהשלב הראשון פעיל
export async function startByG(g, id) {
  await g.tap('KeyG');
  await g.step(10);
  const a = await g.ev(() => window.__TC3D.api('missions').active());
  if (!a || a.id !== id) throw new Error('G לא התחיל את ' + id + ': ' + JSON.stringify(a));
  return a;
}
// מחכה (צעדים) עד שהתנאי מתקיים בתוך הדף. מחזיר את מספר הצעדים
export async function waitFor(g, fnSrc, max = 60 * 60, chunk = 30) {
  let n = 0;
  while (n < max) {
    const ok = await g.ev(fnSrc);
    if (ok) return n;
    await g.step(chunk); n += chunk;
  }
  return -1;
}
// מעבר על שיחות (talk / פתיח): מחכים שהשלב יתחלף
export async function passTalks(g, max = 60 * 120) {
  let n = 0;
  while (n < max) {
    const a = await g.ev(() => window.__TC3D.api('missions').active());
    if (!a || !(a.intro || a.type === 'talk')) return a;
    await g.step(60); n += 60;
  }
  return g.ev(() => window.__TC3D.api('missions').active());
}

// ---------- הנהג (במקלדת אמיתית) ----------
const BOT = `
window.__bot = (() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
  const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
  const keys = { up: false, down: false, left: false, right: false, handbrake: false, boost: false };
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
    const at = (d) => { d = Math.max(0, Math.min(total, d)); let j = 1; while (j < pts.length - 1 && lens[j] < d) j++; const t = (d - lens[j - 1]) / Math.max(1e-6, lens[j] - lens[j - 1]); return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]; };
    const N = o.N || 8;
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
      const err = wrap(Math.atan2(tp[0] - v.x, -(tp[1] - v.z)) - v.heading);
      const a1 = at(s + look), a2 = at(s + look + 25);
      const h1 = Math.atan2(a1[0] - v.x, -(a1[1] - v.z)), h2 = Math.atan2(a2[0] - a1[0], -(a2[1] - a1[1]));
      const curv = Math.abs(wrap(h2 - h1));
      let vmax = (o.speed || 20) * (curv > 1.2 ? 0.35 : curv > 0.7 ? 0.5 : curv > 0.35 ? 0.75 : 1);
      vmax = Math.min(vmax, 3 + Math.sqrt(Math.max(0, left - (o.stopShort || 4))) * 2.2);
      if (o.slowEnd && left < 30) vmax = Math.min(vmax, 2.5);
      const endD = Math.hypot(pts[pts.length - 1][0] - v.x, pts[pts.length - 1][1] - v.z);
      if (!o.race && (left < (o.stopShort || 4) + 1 || endD < (o.stopShort || 4) + 1)) vmax = 0;
      if (o.race) vmax = Math.max(vmax, o.minRace || 12);
      maxK = Math.max(maxK, Math.round(spd * 3.6));
      if (spd < 0.8 && ticks > 60) stuck += N; else stuck = Math.max(0, stuck - N);
      if (stuck > 150 && !rev) { rev = 70; stuck = 0; revs++; }
      if (revs >= 3 && o.unstuck !== false) { const q = at(s + 12), q2 = at(s + 16); V.teleport(vid, { x: q[0], z: q[1], heading: Math.atan2(q2[0] - q[0], -(q2[1] - q[1])) }); revs = 0; unstuck++; T.step(2); }
      if (rev > 0) {
        rev -= N;
        await set('up', false); await set('down', true); await set(err > 0 ? 'left' : 'right', true); await set(err > 0 ? 'right' : 'left', false);
      } else {
        await set('down', vmax === 0 ? spd > 0.3 : spd > vmax + 2);
        await set('up', spd < vmax);
        await set('left', err < -0.06); await set('right', err > 0.06);
        await set('boost', !!o.boost && spd < vmax && Math.abs(err) < 0.15);
      }
      T.step(N);
      ticks += N;
      const a = M.active();
      if (!o.ignoreStep && (key(a) !== k0 || (o.race && tkey(a && a.target) !== tkey(tg0)))) { await off(); return { why: 'step', ticks, s, total, maxK, unstuck, ms: Math.round(performance.now() - rt0) }; }
      if (o.untilFn && window[o.untilFn] && window[o.untilFn]()) { await off(); return { why: 'until', ticks, s, total, maxK, unstuck }; }
      if (vmax === 0 && spd < 1.5) { await off(); return { why: 'end', ticks, s, total, maxK, unstuck, ms: Math.round(performance.now() - rt0) }; }
    }
    await off();
    return { why: ticks >= (o.max || 60 * 150) ? 'timeout' : 'novehicle', ticks, s, total, maxK, unstuck };
  }
  return { drive, off, key };
})();
`;
export async function bot(g) {
  await g.page.exposeFunction('kbd', (code, down) => (down ? g.page.keyboard.down(code) : g.page.keyboard.up(code))).catch(() => {});
  await g.page.addScriptTag({ content: BOT });
}
export async function driveTo(g, t, o = {}) {
  const p = await g.ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), vid = P.vehicle(), v = vid && V.get(vid), q = P.position(); return v ? { x: v.x, z: v.z } : { x: q.x, z: q.z }; });
  const pts = roadPath(p, t);
  return g.ev(([pts, o]) => window.__bot.drive(pts, o), [pts, o]);
}
// קיצור "להגיע למקום": טלפורט של הרכב לנקודה על הכביש, back מטרים לפני היעד לאורך המסלול מהמקום הנוכחי, ונהיגה משם
export async function approach(g, t, { back = 150, drive = true, o = {} } = {}) {
  const p = await g.ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), vid = P.vehicle(), v = vid && V.get(vid), q = P.position(); return v ? { x: v.x, z: v.z } : { x: q.x, z: q.z }; });
  const pts = roadPath(p, t);
  let acc = 0, k = pts.length - 1;
  while (k > 0 && acc < back) { acc += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); k--; }
  const a = pts[k], b = pts[Math.min(pts.length - 1, k + 1)];
  const h = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
  await g.ev(([x, z, h]) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); if (P.vehicle()) V.teleport(P.vehicle(), { x, z, heading: h }); else P.teleport(x, z, h); T.step(30); }, [a[0], a[1], h]);
  if (drive) return driveTo(g, t, { slowEnd: true, ...o });
  return null;
}
export async function drivePts(g, pts, o = {}) { return g.ev(([pts, o]) => window.__bot.drive(pts, o), [pts, o]); }

// ריסוק: מעמידים את הרכב 30 מ' מבניין גדול קרוב ונוסעים לתוכו במקלדת עד שנעצר (סבב r5, s11)
export async function ram(g, { rounds = 3, until = null, label = '' } = {}) {
  const box = await g.ev(() => { const T = window.__TC3D, C = T.api('city'), P = T.api('player'), v = T.api('vehicles').get(P.vehicle());
    const bs = (C.collidersNear(v.x, v.z, 200) || []).filter((b) => b.maxX - b.minX > 10 && b.maxZ - b.minZ > 10 && !b.rail);
    bs.sort((a, b) => Math.hypot((a.minX + a.maxX) / 2 - v.x, (a.minZ + a.maxZ) / 2 - v.z) - Math.hypot((b.minX + b.maxX) / 2 - v.x, (b.minZ + b.maxZ) / 2 - v.z));
    const b = bs[0]; return b && { cx: (b.minX + b.maxX) / 2, cz: (b.minZ + b.maxZ) / 2, hx: (b.maxX - b.minX) / 2, hz: (b.maxZ - b.minZ) / 2 }; });
  const out = [];
  for (let r = 0; r < rounds && box; r++) {
    const ok = await g.ev(([b, r]) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), vid = P.vehicle(); if (!vid) return false;
      const side = r % 4, dx = [1, 0, -1, 0][side], dz = [0, 1, 0, -1][side];
      V.teleport(vid, { x: b.cx + dx * (b.hx + 30), z: b.cz + dz * (b.hz + 30), heading: Math.atan2(-dx, dz) }); T.step(20); return true; }, [box, r]);
    if (!ok) break;
    await g.page.keyboard.down('KeyW');
    let mx = 0;
    for (let k = 0; k < 60; k++) {
      const s = await g.ev(() => { const T = window.__TC3D; T.step(6); const v = T.api('vehicles').get(T.api('player').vehicle()); return v ? Math.abs(v.speed) : 0; });
      mx = Math.max(mx, s); if (mx > 5 && s < 1) break;
    }
    await g.page.keyboard.up('KeyW');
    await g.step(30);
    const s = await g.info();
    out.push({ r, peak: Math.round(mx * 3.6), dmg: s.dmg, a: s.a && s.a.obj, choice: s.choice });
    if (label) console.log(`   ${label} מכה ${r}: ${Math.round(mx * 3.6)} קמ"ש · נזק ${s.dmg} · ${s.a ? s.a.obj : 'אין משימה'} · ${s.choice || ''}`);
    if (!s.a || s.choice || (until && (await g.ev(until)))) break;
  }
  return out;
}

// מים קרובים: מעמיד את הרכב d מ' מהם בכיוון המים (מחזיר את המקום)
export async function faceWater(g, { back = 35, maxD = 900, deep = 20 } = {}) {
  return g.ev(([back, maxD, deep]) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), vid = P.vehicle(), v = V.get(vid);
    for (let d = 10; d < maxD; d += 5) for (let i = 0; i < 48; i++) { const h = (i / 48) * Math.PI * 2, x = v.x + Math.sin(h) * d, z = v.z - Math.cos(h) * d;
      if (W.isWater(x, z) && W.isWater(x + Math.sin(h) * deep, z - Math.cos(h) * deep) && W.isWater(x + Math.sin(h) * deep * 2, z - Math.cos(h) * deep * 2)) {
        V.teleport(vid, { x: v.x + Math.sin(h) * (d - back), z: v.z - Math.cos(h) * (d - back), heading: h }); T.step(30); return { d, h: +h.toFixed(2), water: [Math.round(x), Math.round(z)] }; } }
    return null; }, [back, maxD, deep]);
}

// מחכה לחלון "לנסות שוב?" (או לסוף המשימה)
export async function waitFail(g, max = 60 * 30) {
  return waitFor(g, () => { const T = window.__TC3D; return !T.api('missions').active() || !!document.querySelector('.choice.on'); }, max, 15);
}

export const fmt = (o) => JSON.stringify(o);
export function report(rows) { for (const r of rows) console.log((r.ok ? '✓ ' : '✗ ') + r.name + (r.info ? ' — ' + r.info : '')); }

// ---------- שחקן־בוט: משחק את המשימה הפעילה עד שהיא מסתיימת / נכשלת ----------
// o.speed — נסיעה רגילה (מ'/ש'), o.raceSpeed — במירוץ, o.boost — ניטרו במירוץ, o.until(info) — עצירה מוקדמת
export async function play(g, o = {}) {
  let last = '', same = 0;
  for (let it = 0; it < (o.maxIter || 300); it++) {
    const s = await g.info();
    if (s.choice) return { why: 'choice', s };
    if (!s.a) return { why: 'ended', s };
    if (o.until && o.until(s)) return { why: 'until', s };
    const a = s.a;
    const k = [a.step, a.phase, a.need, a.intro].join('|');
    if (k !== last) { if (o.log !== false) console.log(`   · ${a.id} ${a.step} ${a.type}${a.phase ? '/' + a.phase : ''}${a.need ? ' need=' + a.need : ''} — "${a.obj}"${a.target ? ' → ' + a.target.join(',') : ''} [${s.pos[0]},${s.pos[2]} נזק ${s.dmg}]`); last = k; same = 0; } else same++;
    if (same > (o.sameMax || 60)) return { why: 'stuck', s };
    if (a.intro || a.type === 'talk') { await g.step(120); continue; }
    if (a.need === 'vehicle' || a.need === 'role') {
      const vid = await g.ev(() => { const T = window.__TC3D, a = T.api('missions').active(), V = T.api('vehicles'), P = T.api('player'); if (a.needVid) return a.needVid; const p = P.position(); return V.nearest(p.x, p.z, 60, (o) => o.kind !== 'boat' && o.driver !== 'ai') || V.nearest(p.x, p.z, 60, (o) => o.kind !== 'boat'); });
      if (vid) { await walkIn(g, vid); continue; }
      await g.step(60); continue;
    }
    if (a.type === 'wait_time' && a.phase !== 'go') { await g.step(120); await g.tap('KeyG'); await g.step(120); continue; }
    if (/^G — /.test(a.obj || '')) { await g.tap('KeyG'); await g.step(60); continue; }
    if (a.type === 'race' && a.phase === 'count') { await g.step(30); continue; }
    if (a.target) {
      const tg = { x: a.target[0], z: a.target[1] };
      const race = a.type === 'race' && a.phase === 'run';
      const slow = a.type === 'deliver' || a.type === 'drive_to' || a.type === 'wait_time';
      const r = await driveTo(g, tg, { stopShort: race ? 2 : 4, slowEnd: slow, speed: race ? (o.raceSpeed || 30) : (o.speed || 19), race, boost: race && !!o.boost, max: o.legMax || 60 * 90, minRace: o.minRace, N: race ? (o.raceN || o.N) : o.N });
      if (o.log !== false) console.log(`      ↳ ${r.why} ${Math.round(r.s)}/${Math.round(r.total)} מ' ${Math.round(r.ticks / 60)} שנ' שיא ${r.maxK} קמ"ש${r.ms ? ' (' + Math.round(r.ms / 1000) + ' שנ׳ אמת)' : ''}${r.unstuck ? ' חילוץ ×' + r.unstuck : ''} · "${((await g.info()).a || {}).obj || ''}"`);
      if (r.why === 'end' || r.why === 'timeout') await g.step(60);
      continue;
    }
    await g.step(120);
  }
  return { why: 'iter', s: await g.info() };
}
// הולכים לרכב ולוחצים F (הזמן עובר; הקפיצה ברגל — קיצור כמו בבוט של r5)
export async function walkIn(g, vid) {
  const cur = await g.ev(() => window.__TC3D.api('player').vehicle());
  if (cur === vid) return true;
  if (cur) { await g.tap('KeyF'); await g.step(90); }
  const v = await g.ev((vid) => { const V = window.__TC3D.api('vehicles'), v = V.get(vid), p = window.__TC3D.api('player').position(); return v && { x: v.x, z: v.z, h: v.heading, d: Math.hypot(v.x - p.x, v.z - p.z) }; }, vid);
  if (!v) return false;
  await g.step(Math.min(600, Math.round((v.d / 5) * 60)));
  await g.ev((v) => window.__TC3D.api('player').teleport(v.x + Math.cos(v.h) * 2.4, v.z + Math.sin(v.h) * 2.4, 0), v);
  await g.step(10);
  for (let k = 0; k < 3; k++) {
    await g.tap('KeyF'); await g.step(150);
    if ((await g.ev(() => window.__TC3D.api('player').vehicle())) === vid) return true;
  }
  return false;
}
// "1" על חלון "לנסות שוב?" (מקלדת אמיתית) ובדיקה של המצב אחרי
export async function retryKey(g, code = 'Digit1', settle = 180) {
  await g.tap(code);
  await g.step(settle);
  return g.info();
}
// רכב שלם, לא הפוך, לא במים, על כביש (מרחק מקו הכביש), כמה רחוק מנקודה
export async function sanity(g, ref = null) {
  const s = await g.info();
  const q = net().nearest(s.pos[0], s.pos[2], { maxDist: 200 });
  const fromRoad = q ? Math.round(Math.hypot(q.x - s.pos[0], q.z - s.pos[2]) * 10) / 10 : null;
  const out = { pos: s.pos, h: s.h, mode: s.mode, vtype: s.vtype, dmg: s.dmg, roll: s.roll, pitch: s.pitch, water: s.water, wet: s.wet, fromRoadCenter: fromRoad, choice: s.choice, step: s.a && s.a.step, phase: s.a && s.a.phase, obj: s.a && s.a.obj };
  if (ref) out.fromRef = Math.round(Math.hypot(ref.x - s.pos[0], ref.z - s.pos[2]));
  out.ok = s.mode === 'drive' && (s.dmg || 0) < 0.05 && Math.abs(s.roll || 0) < 30 && !s.water && (fromRoad == null || fromRoad < 9);
  return out;
}
