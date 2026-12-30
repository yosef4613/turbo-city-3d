#!/usr/bin/env node
// ביקורת הסיפור (מכונה 69): משחק את משימות הסיפור ברצף, במקשים, ורושם ציר זמן — בכל 0.2 שנ' משחק: נסיעה / דיבור / פעולה / שקט.
// אורך כל שורה = אורך ההקלטה האמיתית (story_durs.mjs, מוזרק דרך globalThis.__DUR; צריך בנייה עם tests/review/story_build.sh).
// ברגל: ההליכה היא קפיצה קצרה אחרי שהזמן האמיתי שלה עבר. הנהג הוא בוט: זמני הנסיעה הם הערכה של שחקן זהיר.
// שימוש: TC3D_DIST=<dist> node tests/review/story_play.mjs --from=m01 --upto=m10 --out=<json> [--shots]
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT, loadWorld } from '../missions/world_node.mjs';
import { createRoadNet } from '../../src/systems/missions/roadnet.js';

const argv = process.argv.slice(2);
const UPTO = (argv.find((a) => a.startsWith('--upto=')) || '--upto=m30').slice(7);
const OUT = (argv.find((a) => a.startsWith('--out=')) || '--out=/tmp/story_timeline.json').slice(6);
const DURS = process.env.TC3D_DURS ? JSON.parse(fs.readFileSync(process.env.TC3D_DURS, 'utf8')) : {};
const SHOTS_ON = argv.includes('--shots');
const FROM = (argv.find((a) => a.startsWith('--from=')) || '--from=m01').slice(7);
const STEP = +((argv.find((a) => a.startsWith('--step=')) || '').slice(7) || 0); // עם --from: מתחילים מהשלב הזה (start force) // לניפוי: מדלגים (complete) על מה שלפני
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'playthrough'));
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) process.exit(1);
}
const world = loadWorld();
const net = createRoadNet(world.roads);
// מסלול על הכבישים (כמו ה-GPS) — [[x,z], …]
function roadPath(a, b) {
  const r = net.route(a, b);
  const pts = r && r.length ? r.map((p) => (Array.isArray(p) ? p : [p.x, p.z])) : [[a.x, a.z]];
  pts.push([b.x, b.z]);
  return pts;
}

// ---------- הנהג (בתוך הדף) ----------
const BOT = `
window.__bot = (() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), U = T.api('ui');
  const I = T.input;
  const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
  const keys = { up: false, down: false, left: false, right: false, handbrake: false };
  const set = (k, v) => { if (keys[k] !== v) { keys[k] = v; v ? I.hold(k) : I.release(k); } };
  const off = () => { for (const k in keys) set(k, false); };
  const key = (a) => a ? [a.id, a.stepId, a.phase || '', a.need || '', a.intro ? 'i' : ''].join('|') : 'none';
  // נהיגה לאורך path עד שהמצב של המשימה משתנה / הגעה / תקיעה
  function drive(pts, o) {
    o = o || {};
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = lens[lens.length - 1];
    const k0 = key(M.active());
    const tg0 = (M.active() || {}).target;
    const tkey = (t) => t ? Math.round(t.x) + ',' + Math.round(t.z) : '';
    let s = 0, i = 1, ticks = 0, stuck = 0, rev = 0, hits = 0, maxK = 0, unstuck = 0, revs = 0;
    const trail = [];
    const at = (d) => { d = Math.max(0, Math.min(total, d)); let j = 1; while (j < pts.length - 1 && lens[j] < d) j++; const t = (d - lens[j - 1]) / Math.max(1e-6, lens[j] - lens[j - 1]); return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]; };
    const N = 5;
    const rt0 = performance.now();
    while (ticks < (o.max || 60 * 150)) {
      const vid = P.vehicle();
      const v = vid && V.get(vid);
      if (!v) break;
      // התקדמות על הקו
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
      // מהירות רצויה: לפי העיקול קדימה ולפי המרחק לסוף
      let curv = 0;
      const a1 = at(s + look), a2 = at(s + look + 25);
      const h1 = Math.atan2(a1[0] - v.x, -(a1[1] - v.z)), h2 = Math.atan2(a2[0] - a1[0], -(a2[1] - a1[1]));
      curv = Math.abs(wrap(h2 - h1));
      let vmax = (o.speed || 20) * (curv > 1.2 ? 0.35 : curv > 0.7 ? 0.5 : curv > 0.35 ? 0.75 : 1);
      vmax = Math.min(vmax, 3 + Math.sqrt(Math.max(0, left - (o.stopShort || 4))) * 2.2);
      if (o.slowEnd && left < 30) vmax = Math.min(vmax, 2.5);
      const endD = Math.hypot(pts[pts.length - 1][0] - v.x, pts[pts.length - 1][1] - v.z);
      if (!o.race && (left < (o.stopShort || 4) + 1 || endD < (o.stopShort || 4) + 1)) vmax = 0;
      if (o.race) vmax = Math.max(vmax, 12);
      maxK = Math.max(maxK, Math.round(spd * 3.6));
      // תקיעה: נוסעים אחורה קצת
      if (spd < 0.8 && ticks > 60) stuck += N; else stuck = Math.max(0, stuck - N);
      if (ticks % 600 < N) trail.push([Math.round(v.x), Math.round(v.z), Math.round(spd * 3.6), Math.round(s), Math.round((v.damage || 0) * 100)]);
      if (stuck > 150 && !rev) { rev = 70; stuck = 0; revs++; }
      // אחרי 3 ניסיונות אחורה — כמו שחקן שמחלץ את עצמו: מקפיצים 12 מ' קדימה על המסלול
      // הרכב לא זז גם אחרי חילוץ (הרוס / חסום): כמו שחקן — יוצאים ולוקחים רכב אחר שעומד קרוב
      if (unstuck >= 3 && revs >= 3) {
        const other = V.nearest(v.x, v.z, 40, (o) => o.id !== vid && o.kind !== 'boat');
        if (other) { off(); P.exit(); T.step(60); const o = V.get(other); if (o) { P.teleport(o.x + 2.5, o.z, 0); T.step(3); P.enter(other); T.step(60); } return { why: 'swap', ticks, s, total, maxK, unstuck, trail, swapped: other, dmg: Math.round((v.damage || 0) * 100) }; }
      }
      if (revs >= 3) { const q = at(s + 12), q2 = at(s + 16); V.teleport(vid, { x: q[0], z: q[1], heading: Math.atan2(q2[0] - q[0], -(q2[1] - q[1])) }); revs = 0; unstuck++; T.step(2); }
      if (rev > 0) {
        rev -= N;
        set('up', false); set('down', true); set(err > 0 ? 'left' : 'right', true); set(err > 0 ? 'right' : 'left', false);
      } else {
        set('down', vmax === 0 ? spd > 0.3 : spd > vmax + 2);
        set('up', spd < vmax);
        set('left', err < -0.06); set('right', err > 0.06);
        set('handbrake', false);
      }
      T.step(N);
      ticks += N;
      const a = M.active();
      if (key(a) !== k0 || (o.race && !o.chase && tkey(a && a.target) !== tkey(tg0))) { off(); return { why: 'step', ticks, s, total, maxK, unstuck, trail, ms: Math.round(performance.now() - rt0) }; }
      if (o.until && o.until()) { off(); return { why: 'until', ticks, s, total, maxK, unstuck, trail }; }
      if (vmax === 0 && spd < 1.5) { off(); return { why: 'end', ticks, s, total, maxK, unstuck, trail }; }
    }
    off();
    return { why: ticks >= (o.max || 60 * 150) ? 'timeout' : 'novehicle', ticks, s, total, maxK, unstuck, trail };
  }
  return { drive, off, key };
})();
`;

const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.addInitScript((d) => { globalThis.__DUR = d; }, DURS);
await page.goto(server.url + '?test&rstill&crew&crewvoice');
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
await page.addScriptTag({ content: BOT });

// ---------- ציר הזמן ----------
await page.evaluate(() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
  const R = window.__REC = { rows: [], ev: [], seq: (T.events(1)[0] || { seq: 0 }).seq, tick: T.state().tick, fr: 0 };
  let speak = new Map();
  const raw = T.stepOnly;
  T.step = (n = 1) => {
    if (n <= 0) return raw(0);
    let left = n;
    while (left > 0) {
      const c = Math.min(left, 12); left -= c;
      T.stepQuiet(c); R.tick += c; R.fr += c;
      if (R.fr >= 24) { R.fr = 0; T.render(); }
      for (const e of T.events(120)) if (e.seq > R.seq) {
        R.seq = e.seq; const p = e.payload || {};
        if (e.type === 'audio:voice-start') { speak.set(p.id, 1); R.ev.push([R.tick, 'say', p.who, p.lineId, p.duration, p.text]); }
        else if (e.type === 'audio:voice-end') speak.delete(p.id);
        else if (/^(mission:(started|step|completed|failed|action|available)|ui:phone-message|ui:toast|police:(wanted|busted|escaped)|weather:changed|npc:(converse-start|converse-end|board|alight))$/.test(e.type)) R.ev.push([R.tick, e.type, JSON.stringify(p).slice(0, 260)]);
      }
      const a = M.active(), vid = P.vehicle(), v = vid && V.get(vid), p = P.position();
      const act = P.action ? P.action() : null;
      R.rows.push([R.tick, c, a ? a.id : '', a ? a.stepId : '', a ? (a.phase || '') + (a.need ? '!' + a.need : '') + (a.intro ? 'intro' : '') : '', vid ? 1 : 0, v ? Math.round(Math.abs(v.speed) * 3.6) : 0, speak.size ? 1 : 0, act ? 1 : 0, Math.round(p.x), Math.round(p.z)]);
    }
  };
  const tap = T.input.tap;
  T.input.tap = (k) => { tap(k); R.tick++; };
});
fs.mkdirSync(SHOTS, { recursive: true });

const ev = (fn, a) => page.evaluate(fn, a);
const st = () => ev(() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
  const p = P.position(), vid = P.vehicle(), v = vid ? V.get(vid) : null;
  return { tick: T.state().tick, tod: T.state().tod, a: M.active(), avail: M.available(), p: { x: p.x, z: p.z, h: p.heading }, vid, vtype: v ? v.type : null, money: T.api('economy').money(), retry: T.state().missions.retry, done: T.state().missions.done, ui: T.state().ui };
});
const step = (n) => ev((n) => { window.__TC3D.step(n); }, n);
let seq = await ev(() => (window.__TC3D.events(1)[0] || { seq: 0 }).seq);
const evlog = [];
async function pullEvents() {
  const evs = await ev((s) => window.__TC3D.events(300).filter((e) => e.seq > s).map((e) => ({ seq: e.seq, type: e.type, p: e.payload })), seq);
  for (const e of evs) { seq = Math.max(seq, e.seq); evlog.push({ ...e, tick: null }); }
  return evs;
}
async function shot(name) {
  if (!SHOTS_ON) return;
  await page.setViewportSize({ width: 960, height: 540 });
  await ev(() => window.__TC3D.render());
  await ev(() => window.__TC3D.render());
  await page.screenshot({ path: path.join(SHOTS, name + '.png') });
  await page.setViewportSize({ width: 192, height: 108 });
}

// ---------- השחקן ----------
const log = (...a) => console.log('   ', ...a);
const timings = [];
const notes = [];
const msgCount = {}; // הודעות (toast / phone) לכל משימה
async function enterVehicle(vid) {
  // הולכים אל הרכב (זמן הליכה אמיתי) ולוחצים F
  const info = await ev((vid) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const v = V.get(vid); const p = P.position(); return v && { x: v.x, z: v.z, h: v.heading, d: Math.hypot(v.x - p.x, v.z - p.z), cur: P.vehicle() }; }, vid);
  if (!info) return false;
  if (info.cur === vid) return true;
  if (info.cur) { await ev(() => window.__TC3D.input.tap('use')); await step(90); }
  await walkTo({ x: info.x + Math.cos(info.h) * 2.2, z: info.z + Math.sin(info.h) * 2.2 });
  for (let k = 0; k < 3; k++) {
    await ev(() => window.__TC3D.input.tap('use'));
    await step(120);
    const cur = await ev(() => window.__TC3D.api('player').vehicle());
    if (cur === vid) return true;
  }
  notes.push('F ליד הרכב לא הכניס אליו — ' + vid);
  await ev((vid) => window.__TC3D.api('player').enter(vid), vid);
  await step(90);
  return (await ev(() => window.__TC3D.api('player').vehicle())) === vid;
}
async function walkTo(t) {
  const s = await st();
  if (s.vid) { await ev(() => window.__TC3D.input.tap('use')); await step(90); }
  const p = (await st()).p;
  const d = Math.hypot(t.x - p.x, t.z - p.z);
  // הליכה/ריצה ~5 מ'/שנ׳: הזמן עובר באמת, ואז השחקן במקום
  const n = Math.round((d / 5) * 60);
  for (let k = 0; k < n; k += 60) await step(Math.min(60, n - k));
  await ev((t) => window.__TC3D.api('player').teleport(t.x, t.z, 0), t);
  await step(10);
  return d;
}
const BOATS = /boat|yacht|dolphin|dinghy/;
async function waterPath(a, b) {
  return ev(([a, b]) => {
    const W = window.__TC3D.api('world'), C = 30, key = (i, j) => i + ',' + j;
    const wet = new Map(), isW = (i, j) => { const k = key(i, j); if (!wet.has(k)) { let ok = true; for (const [dx, dz] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) if (!W.isWater(i * C + dx, j * C + dz)) { ok = false; break; } wet.set(k, ok); } return wet.get(k); };
    const near = (p) => { const i0 = Math.round(p.x / C), j0 = Math.round(p.z / C); for (let r = 0; r < 8; r++) for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) if (isW(i, j)) return [i, j]; return [i0, j0]; };
    const s = near(a), g = near(b), open = [[0, ...s]], G = new Map([[key(...s), 0]]), from = new Map();
    let n = 0;
    while (open.length && n++ < 20000) {
      let m = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[m][0]) m = k;
      const [, i, j] = open.splice(m, 1)[0];
      if (i === g[0] && j === g[1]) break;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a2 = i + di, b2 = j + dj; if (a2 < -5 || b2 < -5 || a2 > 140 || b2 > 140 || !isW(a2, b2)) continue;
        const c = G.get(key(i, j)) + Math.hypot(di, dj), k = key(a2, b2);
        if (c < (G.get(k) ?? 1e9)) { G.set(k, c); from.set(k, [i, j]); open.push([c + Math.hypot(a2 - g[0], b2 - g[1]), a2, b2]); }
      }
    }
    const out = []; let c = g; while (c) { out.push([c[0] * C, c[1] * C]); c = from.get(key(...c)); }
    out.reverse(); out[0] = [a.x, a.z]; out.push([b.x, b.z]); return out;
  }, [a, b]);
}
async function driveTo(t, o = {}) {
  const s = await st();
  const boat = s.vid && (BOATS.test(s.vtype || '') || (await ev((v) => { const V = window.__TC3D.api('vehicles'), x = V.get(v), q = x && V.spec(x.type); return !!(q && q.kind === 'boat'); }, s.vid)));
  const pts = boat ? await waterPath({ x: s.p.x, z: s.p.z }, t) : roadPath({ x: s.p.x, z: s.p.z }, t);
  return ev(([pts, o]) => window.__bot.drive(pts, { ...o }), [pts, o]);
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

async function playMission(id) {
  let s = await st();
  // מחכים שתהיה זמינה (delay)
  let waited = 0;
  while (!(IDS.length && s.a && s.a.id === id) && !s.avail.some((a) => a.id === id) && waited < 60 * 180) { await step(60); waited += 60; s = await st(); }
  const av = s.avail.find((a) => a.id === id) || (IDS.length && s.a && s.a.id === id ? { id } : null);
  if (!av) { ok(`${id}: זמינה`, false, 'לא נפתחה אחרי ' + Math.round(waited / 60) + ' שנ׳'); return false; }
  if (s.vid && /tow|minivan|sport|race/.test(s.vtype || '') && id > 'm05' && !SHOTS_ON) {
    await ev(() => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), v = V.get(P.vehicle()); P.exit(true); const n = V.spawn('coupe', { x: v.x + 4, z: v.z + 4, heading: v.heading }, { driver: 'none' }) || V.spawn('sedan', { x: v.x + 4, z: v.z + 4, heading: v.heading }, { driver: 'none' }); V.despawn(v.id); T.step(5); if (n) P.enter(n, true); T.step(60); });
    s = await st(); notes.push(`${id}: הבוט החליף גרר/מיניוון לרכב פרטי (${s.vtype})`);
  }
  const t0 = s.tick;
  console.log(`— ${id}: מתחילים (${s.vid ? 'ברכב ' + s.vtype : 'ברגל'}, ${Math.round(s.p.x)},${Math.round(s.p.z)})`);
  // נוסעים אל הסמן (אם יש) ולוחצים G
  if (av.x != null) {
    const d = Math.hypot(av.x - s.p.x, av.z - s.p.z);
    if (d > 20) {
      if (s.vid) { const r = await driveTo({ x: av.x, z: av.z }, { stopShort: 6, slowEnd: true }); log(`נסיעה לסמן ${id}: ${Math.round(r.s)} מ', ${Math.round(r.ticks / 60)} שנ׳ (${r.why})`); }
      else await walkTo({ x: av.x + 3, z: av.z });
    }
  }
  if (STEP && id === FROM) await ev(([id, k]) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); T.api('missions').start(id, { force: true, from: k }); T.step(5); const a = T.api('missions').active(); const vid = P.vehicle(); if (a && a.target && vid) { V.teleport(vid, { x: a.target.x, z: a.target.z, heading: 0 }); T.step(30); } }, [id, STEP]);
  else if (!IDS.length) await ev(() => window.__TC3D.input.tap('mission'));
  await step(5);
  s = await st();
  if (!s.a || s.a.id !== id) { ok(`${id}: G מתחיל`, false, JSON.stringify(s.a) + ' p=' + Math.round(s.p.x) + ',' + Math.round(s.p.z)); return false; }
  const seq0 = seq;
  const s0toasts = s.ui.toastsShown;
  let guard = 0, last = '', same = 0, retries = 0;
  const realStart = Date.now();
  let lastMoney = s.money;
  while (guard++ < 1500) {
    s = await st();
    if (!s.a && s.retry && !s.done?.includes?.(id) && retries < 3) { retries++; log(`   נכשל — G, ניסיון ${retries + 1}`); await step(240); await ev(() => window.__TC3D.input.tap('mission')); await step(60); last = ''; same = 0; continue; }
    if (!s.a) break;
    if (Date.now() - realStart > 12 * 60 * 1000) { notes.push(`${id}: חריגה ממגבלת זמן אמת (12 דק׳) ב-${s.a.stepId}`); break; }
    if (s.a.id !== id) { notes.push(`${id}: פעילה אחרת ${s.a.id}`); break; }
    const k = [s.a.stepId, s.a.phase, s.a.need, s.a.intro].join('|');
    if (k !== last) { log(`${((s.tick - t0) / 60).toFixed(0).padStart(4)} שנ׳ · ${s.a.stepId} ${s.a.type}${s.a.phase ? '/' + s.a.phase : ''}${s.a.need ? ' need=' + s.a.need : ''}${s.a.intro ? ' (פתיח)' : ''} — "${s.a.objective}"${s.a.target ? ` → ${Math.round(s.a.target.x)},${Math.round(s.a.target.z)} r${s.a.target.radius}` : ''}${s.ui.gps ? '' : ' [בלי GPS]'}`); last = k; same = 0; } else same++;
    if (same > (['chase', 'follow', 'race'].includes(s.a.type) ? 400 : 40)) { notes.push(`${id}: תקוע ב-${k}`); break; }
    const a = s.a;
    if (a.intro || a.type === 'talk') { await waitChange(60 * 90); continue; }
    if (a.need === 'role' || a.need === 'vehicle' || a.needVid) {
      const vid = a.needVid || (a.target && (await ev((t) => window.__TC3D.api('vehicles').nearest(t.x, t.z, 8), a.target)));
      if (vid) { await enterVehicle(vid); continue; }
    }
    if (a.need === 'foot' || a.need === 'exit') { await ev(() => window.__TC3D.input.tap('use')); await step(90); continue; }

    // הפעולות האמיתיות: F ליד החפץ; התקנה — מחזיקים F עד שהשלב נגמר
    if (/^F — /.test(a.objective || '') || a.phase === 'work') {
      if (a.phase === 'work' || /החזק/.test(a.objective || '')) {
        await ev(() => window.__TC3D.input.hold('action'));
        await waitChange(60 * 20);
        await ev(() => window.__TC3D.input.release('action'));
      } else { await ev(() => window.__TC3D.input.tap('action')); await step(30); }
      continue;
    }
    if (a.type === 'wait_time' && !(a.phase === 'go' && a.target)) {
      // אפשר לדלג (G) — כמו שחקן שלא רוצה לחכות
      await step(120);
      await ev(() => window.__TC3D.input.tap('mission'));
      await waitChange(60 * 60);
      continue;
    }
    // קפיצה לקו זינוק רחוק (G) — כמו שחקן שלא רוצה לנסוע 3 ק"מ
    if (/^G — /.test(a.objective || '')) { await ev(() => window.__TC3D.input.tap('mission')); await step(60); continue; }
    // קפיצה: נוסעים לנקודת תנופה 300 מ' לפני הרמפה, ומשם בקו ישר דרכה במהירות מלאה (עם ניטרו)
    if (a.type === 'stunt' && a.target && Number.isFinite(a.target.heading) && s.vid) {
      const tg = a.target, h = tg.heading, fx = Math.sin(h), fz = -Math.cos(h);
      const run = { x: tg.x - fx * 300, z: tg.z - fz * 300 };
      await driveTo(run, { stopShort: 6, slowEnd: true });
      await ev(() => window.__TC3D.input.hold('boost'));
      const r = await ev(([pts]) => window.__bot.drive(pts, { speed: 45, race: true, max: 60 * 40 }), [[[run.x, run.z], [tg.x, tg.z], [tg.x + fx * 150, tg.z + fz * 150]]]);
      await ev(() => window.__TC3D.input.release('boost'));
      log(`   קפיצה: שיא ${r.maxK} קמ"ש (${r.why})`);
      await step(120);
      continue;
    }
    if (a.target) {
      const tg = a.target;
      // היעד הוא רכב (רדיוס קטן — "קח את הגרר"): נוסעים עד לידו ונכנסים אליו
      const hands = ['pick', 'load', 'unload', 'place', 'install', 'walk', 'look'].includes(a.phase);
      if (hands && !s.vid) { await walkTo({ x: tg.x, z: tg.z }); await step(20); continue; }
      if ((tg.radius || 10) <= 5) {
        const tv = await ev((t) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const id = V.nearest(t.x, t.z, 5); return id && id !== P.vehicle() ? id : null; }, tg);
        if (tv) {
          // ברגל ורחוק: קודם חוזרים לרכב הקרוב (שחקן לא הולך קילומטר ברגל)
          if (!s.vid && Math.hypot(tg.x - s.p.x, tg.z - s.p.z) > 150) {
            const car0 = await ev((p) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 120, (o) => o.driver !== 'ai' && o.kind !== 'boat'), s.p);
            if (car0 && car0 !== tv && (await enterVehicle(car0))) continue;
          }
          const p = (await st()).p;
          if (Math.hypot(tg.x - p.x, tg.z - p.z) > 25 && s.vid) await driveTo({ x: tg.x, z: tg.z }, { stopShort: 14, slowEnd: true });
          await enterVehicle(tv);
          continue;
        }
      }
      const onFootStep = !s.vid;
      if (onFootStep) {
        // רחוק — חוזרים לרכב הקרוב (כמו שחקן), ולא הולכים ק"מ ברגל
        const far = Math.hypot(tg.x - s.p.x, tg.z - s.p.z) > 150;
        const car = far && (await ev((p) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 80, (o) => o.driver !== 'ai'), s.p));
        if (car && (await enterVehicle(car))) continue;
        await walkTo({ x: tg.x, z: tg.z });
        await waitChange(60 * 3);
        continue;
      }
      if (a.type === 'follow' || (a.type === 'chase' && !/★/.test(a.objective))) {
        const d = Math.hypot(tg.x - s.p.x, tg.z - s.p.z);
        const lo = (a.target.min || 0) + 20, hi = Math.min(90, (a.target.max || 200) * 0.6);
        const sp = a.type === 'chase' ? 34 : d > hi ? 24 : d > lo + 15 ? 13 : 7;
        await driveTo({ x: tg.x, z: tg.z }, { speed: sp, stopShort: a.type === 'chase' ? 0 : lo, race: a.type === 'chase', chase: true, max: a.type === 'chase' ? 150 : 90 });
        if (a.type === 'follow' && d <= lo) await step(30);
        continue;
      }
      const slow = a.type === 'deliver' || a.type === 'drive_to';
      const chase = a.type === 'chase' || a.type === 'follow';
      const r = await driveTo({ x: tg.x, z: tg.z }, { stopShort: Math.min(4, (tg.radius || 10) * 0.3), slowEnd: slow, speed: a.type === 'race' ? 30 : chase ? 30 : 19, race: (a.type === 'race' && a.phase === 'run') || chase, chase, max: chase ? 60 * 3 : undefined });
      log(`   נהיגה: ${Math.round(r.s)}/${Math.round(r.total)} מ' ב-${Math.round(r.ticks / 60)} שנ׳ משחק, שיא ${r.maxK} קמ"ש (${r.why}${r.ms ? ', ' + Math.round(r.ms / 1000) + ' שנ׳ אמת' : ''}${r.unstuck ? ', חילוץ ×' + r.unstuck : ''})`);
      if (r.why === 'swap') notes.push(`${id}/${a.stepId}: הרכב נתקע (נזק ${r.dmg}%) — עברנו לרכב אחר ${r.swapped}`);
      if (r.unstuck) notes.push(`${id}/${a.stepId}: הרכב נתקע ${r.unstuck} פעמים — ${JSON.stringify(r.trail.slice(-4))}`);
      if (r.why === 'timeout') log('   מסלול: ' + JSON.stringify(r.trail));
      if (r.why !== 'step') {
        const s2 = await st();
        const dd = s2.a && s2.a.target ? Math.hypot(s2.a.target.x - s2.p.x, s2.a.target.z - s2.p.z) : -1;
        if (r.why === 'end' || r.why === 'timeout') {
          log(`   נסיעה: ${r.why} אחרי ${Math.round(r.ticks / 60)} שנ׳, מרחק מהמטרה ${Math.round(dd)} מ'`);
          // עומדים במקום — לפעמים צריך לעצור לגמרי
          await step(90);
          if (dd > 40 && r.why === 'timeout') { notes.push(`${id}/${a.stepId}: הנהג לא הגיע (${Math.round(dd)} מ')`); }
        }
      }
      continue;
    }
    // בורחים מהמשטרה: נוסעים מהר למקום רחוק, ומחליפים כיוון
    if (a.type === 'chase' && s.vid) {
      const far = [[3400, 1200], [2500, 3190], [600, 1500], [2200, 390], [3300, 3400]].sort((p, q) => Math.hypot(q[0] - s.p.x, q[1] - s.p.z) - Math.hypot(p[0] - s.p.x, p[1] - s.p.z))[same % 3];
      await driveTo({ x: far[0], z: far[1] }, { speed: 34, race: true, chase: true, max: 60 * 12 });
      continue;
    }
    // בלי מטרה (נוסעים/ממתינים)
    await waitChange(60 * 30);
  }
  await pullEvents();
  s = await st();
  const secs = Math.round((s.tick - t0) / 60);
  const evs = evlog.filter((e) => e.seq > seq0);
  const failed = evs.filter((e) => e.type === 'mission:failed' && e.p.id === id);
  const completed = evs.some((e) => e.type === 'mission:completed' && e.p.id === id);
  const toasts = s.ui.toastsShown - (s0toasts || 0);
  const phoneMsgs = evs.filter((e) => e.type === 'ui:phone-message' || e.type === 'audio:voice-start').length;
  timings.push({ id, secs, failed: failed.length, money: s.money - lastMoney });
  ok(`${id}: הושלמה במשחק המשולב (${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} דק׳${failed.length ? ', כישלונות: ' + failed.map((f) => f.p.reason).join(',') : ''})`, completed, completed ? '' : JSON.stringify(s.a));
  msgCount[id] = toasts;
  log(`   הודעות קצרות (toast) במשימה: ${toasts} · שורות קול/שיחה: ${phoneMsgs} · ${(toasts / Math.max(1, secs / 60)).toFixed(1)} הודעות לדקה`);
  return completed;
}

const DUMP = { missions: {} };
// --ids=g2,g3 — משימות מסוימות (צמיחה/בית), בהתחלה כפויה ליד המוסך
const IDS = (argv.find((a) => a.startsWith('--ids=')) || '').slice(6).split(',').filter(Boolean);
const order = IDS.length ? IDS : Array.from({ length: 30 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'));
console.log('העמוד עלה');
try {
  await step(60);
  await shot('00_start');
  for (const id of order) {
    if (IDS.length) await ev((id) => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'); if (/^g/.test(id)) M.setFlag('growth_stage', +id.slice(1)); let v = P.vehicle(); if (!v) { v = V.spawn('oldpickup', { x: 1380, z: 2180, heading: 0 }, { driver: 'none' }); P.enter(v, true); } V.teleport(v, { x: 1396, z: 2179, heading: 0 }); T.step(60); M.start(id, { force: true }); }, id);
    if (!IDS.length && FROM && id < FROM) {
      await ev((id) => { const M = window.__TC3D.api('missions'); M.start(id, { force: true }); window.__TC3D.step(5); M.complete(); window.__TC3D.step(5); }, id);
      continue;
    }
    if (!IDS.length && FROM && id === FROM) {
      // התור של השיחות מהמשימות שדולגו — מדלגים עליו (F), ומאפסים את ציר הזמן
      let quiet = 0;
      for (let k = 0; k < 900 && quiet < 40; k++) quiet = (await ev(() => { const T = window.__TC3D, n = window.__REC.ev.length; T.input.tap('action'); T.step(12); return window.__REC.ev.slice(n).some((e) => e[1] === 'say'); })) ? 0 : quiet + 1;
      await step(60 * 70);
      await ev(() => { window.__REC.rows = []; window.__REC.ev = []; });
      // ליד הסמן, ברכב
      const av = (await st()).avail.find((a) => a.id === id);
      if (av && av.x != null) { const q = net.nearest(av.x, av.z, { maxDist: 200 }); if (q) { av.x = q.x - 30; av.z = q.z; const q2 = net.nearest(q.x - 30, q.z, { maxDist: 200 }); if (q2) { av.x = q2.x - 30; av.z = q2.z; } } }
      if (av && av.x != null) await ev((av) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); let vid = P.vehicle(); if (!vid) { vid = V.spawn('oldpickup', { x: av.x + 30, z: av.z }); T.step(2); P.enter(vid); T.step(30); } V.teleport(vid, { x: av.x + 30, z: av.z, heading: 0 }); T.step(30); }, av);
    }
    const tickA = (await st()).tick, seqA = seq;
    const r = await playMission(id);
    await pullEvents();
    const failsA = evlog.filter((e) => e.seq > seqA && e.type === 'mission:failed' && e.p.id === id).map((e) => e.p.reason);
    const secsA = Math.round(((await st()).tick - tickA) / 60);
    if (failsA.length) { const pe = evlog.filter((e) => e.seq > seqA && /^(police|player|vehicle):/.test(e.type)).slice(-6).map((e) => e.type + ' ' + JSON.stringify(e.p || {}).slice(0, 120)); console.log('   אירועי משטרה/שחקן אחרונים: ' + pe.join(' | ')); }
    console.log(`סיכום ${id}: הושלמה=${r ? 'כן' : 'לא'}, נכפתה=${r ? 'לא' : 'כן'}, זמן=${secsA} שנ׳ (${Math.floor(secsA / 60)}:${String(secsA % 60).padStart(2, '0')}), כישלונות=${failsA.length ? failsA.join(',') : 'אין'}`);
    { const d = await ev(() => { const R = window.__REC; const o = { rows: R.rows, ev: R.ev }; R.rows = []; R.ev = []; return o; }); DUMP.missions[id] = { ...d, ok: r, secs: secsA, fails: failsA, notes: notes.splice(0) }; fs.writeFileSync(OUT, JSON.stringify(DUMP)); }
    if (SHOTS_ON) await shot(id + '_done');
    if (!r) {
      // לא נתקעים: כופים כדי להמשיך לבדוק את השאר
      await ev((id) => { const M = window.__TC3D.api('missions'); if (M.active()) M.complete(); else { M.start(id, { force: true }); M.complete(); } }, id);
      await step(30);
    }
    if (id === UPTO) break;
  }
} catch (e) {
  console.error(e);
  ok('בלי חריגה', false, e.message);
}
const se = await ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
ok('אין שגיאות מערכת', !se.length, se.join(' | '));
ok('אין שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
console.log('\nזמנים:', timings.map((t) => `${t.id} ${Math.floor(t.secs / 60)}:${String(t.secs % 60).padStart(2, '0')}`).join(' · '));
const chap = (lo, hi) => Math.round(timings.filter((t) => t.id >= lo && t.id <= hi).reduce((a, t) => a + t.secs, 0) / 60);
console.log(`פרק 4 (m16–m20): ${chap('m16', 'm20')} דק׳ · פרק 5 (m21–m25): ${chap('m21', 'm25')} דק׳ · פרק 6 (m26–m30): ${chap('m26', 'm30')} דק׳`);
if (notes.length) console.log('הערות:\n  ' + notes.join('\n  '));
await browser.close();
await server.close?.();
const bad = results.filter((r) => !r.pass);
console.log(bad.length ? `\n${bad.length} נכשלו` : '\nהכול עבר');
process.exit(bad.length ? 1 : 0);
