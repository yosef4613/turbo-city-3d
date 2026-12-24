#!/usr/bin/env node
// (מכונה 65) פרקים 1–2 כמו שחקן, כולל כל הפעולות ברגל (F, החזקת F), וצילום בכל שינוי מצב. נגזר מ-playthrough.mjs.
// זרימה מלאה של פרקים 1–2 במשחק המשולב (?test — כל המערכות האמיתיות), כמו שחקן:
// G ליד נקודת ההתחלה, נהיגה אמיתית במקשים (מעלה/מטה/ימינה/שמאלה) לאורך מסלול על רשת הכבישים, כניסה לרכב במקש F,
// המתנה לשיחות ולרדיו, משימה הבאה. בלי טלפורט ברכב. ברגל ובתוך מבנים — הליכה במקשים; כל קפיצה נרשמת בהערות.
// מודד כמה זמן משחק לוקחת כל משימה, סופר הודעות על המסך, ומצלם רגעים מרכזיים ביום ובלילה.
// שימוש: node tests/missions/playthrough.mjs [--no-build] [--upto=m10] [--shots] [--headed]
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT, loadWorld } from './world_node.mjs';
import { createRoadNet } from '../../src/systems/missions/roadnet.js';

const argv = process.argv.slice(2);
const UPTO = (argv.find((a) => a.startsWith('--upto=')) || '--upto=m10').slice(7);
const SHOTS_ON = argv.includes('--shots');
const FLOW = argv.includes('--newgame') || argv.includes('--flow'); // המעברים האמיתיים (שיחה, חיתוך לבוקר) גם בהתחלה מאמצע הסיפור
const FROM = (argv.find((a) => a.startsWith('--from=')) || '').slice(7);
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
  const keys = { up: false, down: false, left: false, right: false, handbrake: false, boost: false };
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
      { const q = M.active(); if (q && /עצור בצד/.test(q.objective || '')) vmax = 0; } // המשימה מבקשת לעצור באמצע הדרך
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
  const W = T.api('world'), extra = [];
  // מסלול ברגל: A* ברשת 1 מ' סביב השחקן, לפי הקופסאות של הבניינים, הרכבים והמים (מה שעין אנושית רואה)
  function footPath(tx, tz) {
    const p = P.position(), C = T.api('city'), R0 = 70;
    const dd = Math.hypot(tx - p.x, tz - p.z);
    const gx = dd > R0 - 8 ? p.x + (tx - p.x) / dd * (R0 - 8) : tx, gz = dd > R0 - 8 ? p.z + (tz - p.z) / dd * (R0 - 8) : tz;
    const N = R0 * 2 + 1, ox = p.x - R0, oz = p.z - R0, blk = new Uint8Array(N * N);
    const mark = (x, z) => { const i = Math.round(x - ox), j = Math.round(z - oz); if (i >= 0 && j >= 0 && i < N && j < N) blk[j * N + i] = 1; };
    const y = p.y || 0;
    for (const b of C.collidersNear(p.x, p.z, R0) || []) { const g = W.heightAt((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2); if (Number.isFinite(g) && g + (b.h || 8) < y - 0.1) continue; for (let x = Math.max(ox, b.minX - 0.6); x <= Math.min(ox + N, b.maxX + 0.6); x += 0.5) for (let z = Math.max(oz, b.minZ - 0.6); z <= Math.min(oz + N, b.maxZ + 0.6); z += 0.5) mark(x, z); }
    for (const b of extra) for (let x = Math.max(ox, b[0] - 0.45); x <= Math.min(ox + N, b[2] + 0.45); x += 0.5) for (let z = Math.max(oz, b[1] - 0.45); z <= Math.min(oz + N, b[3] + 0.45); z += 0.5) mark(x, z);
    for (const v of V.list() || []) { if (Math.abs(v.x - p.x) > R0 || Math.abs(v.z - p.z) > R0 || Math.abs(v.speed || 0) > 2) continue; const sp = V.spec(v.type) || { len: 4.6, w: 1.9 }, sn = Math.sin(v.heading), cs = Math.cos(v.heading); for (let a = -sp.w / 2 - 0.55; a <= sp.w / 2 + 0.56; a += 0.4) for (let l = -sp.len / 2 - 0.55; l <= sp.len / 2 + 0.56; l += 0.4) mark(v.x + cs * a + sn * l, v.z + sn * a - cs * l); }
    const water = (i, j) => { const x = ox + i, z = oz + j; return W.isWater(x, z) && !(W.deckAt && W.deckAt(x, z) != null) && W.heightAt(x, z) < -0.4; };
    const s0 = R0 * N + R0, ti = Math.round(gx - ox), tj = Math.round(gz - oz), g = new Float32Array(N * N).fill(1e9), prev = new Int32Array(N * N).fill(-1), open = [[0, s0]]; g[s0] = 0;
    let best = s0, bh = 1e9; const seen = new Uint8Array(N * N);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) blk[(R0 + dj) * N + R0 + di] = 0; // לא כלואים בתא של עצמנו
    while (open.length) {
      let m = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[m][0]) m = k;
      const [, c] = open[m]; open[m] = open[open.length - 1]; open.pop();
      if (seen[c]) continue; seen[c] = 1;
      const ci = c % N, cj = (c / N) | 0, h = Math.hypot(ci - ti, cj - tj); if (h < bh) { bh = h; best = c; } if (h < 1) break;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue; const q = j * N + i; if (blk[q] || seen[q] || water(i, j)) continue; if (di && dj && (blk[cj * N + i] || blk[j * N + ci])) continue; const ng = g[c] + (di && dj ? 1.414 : 1); if (ng < g[q]) { g[q] = ng; prev[q] = c; open.push([ng + Math.hypot(i - ti, j - tj), q]); } }
    }
    const out = []; for (let c = best; c !== -1 && c !== s0; c = prev[c]) out.push([ox + c % N, oz + ((c / N) | 0)]);
    out.reverse(); if (bh < 1.5 && dd <= R0 - 8) out.push([tx, tz]);
    return { path: out, reach: bh < 2, partial: dd > R0 - 8 };
  }
  // הליכה במקשים אל t. כיוון המצלמה נגזר מכיוון הדמות פחות זווית המקשים. o.st — המשך
  function walk(t, o) {
    const k0 = key(M.active());
    let p = P.position();
    const st = o.st || { yaw: p.heading, ang: 0, prevAng: 0, best: 1e9, bestAt: 0, age: 0, det: 0, detSign: 1, dets: 0 };
    let ticks = 0;
    const N = 9;
    const end = (why) => { if (why !== 'chunk') off(); return { why, ticks, st }; };
    while (ticks < (o.max || 900)) {
      if (P.vehicle()) return end('invehicle');
      p = P.position();
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d <= (o.stop || 1)) return end('arrived');
      if (d < st.best - 1) { st.best = d; st.bestAt = st.age; }
      if (st.age - st.bestAt > 60 * 20) return end('stuck');
      let off2 = 0;
      if (st.det > 0) { st.det -= N; off2 = st.detSign * 1.45; }
      else if (st.age - st.bestAt > 90) { st.dets++; st.detSign = -st.detSign; st.det = 45 + st.dets * 30; if (st.dets < 4) st.bestAt = Math.max(st.bestAt, st.age - 60 * 8); }
      const want = Math.atan2(t.x - p.x, -(t.z - p.z)) + off2;
      const rel = wrap(want - st.yaw);
      const oct = Math.round(rel / (Math.PI / 4));
      set('up', Math.abs(oct) <= 1);
      set('down', Math.abs(oct) >= 3);
      set('right', oct >= 1 && oct <= 3);
      set('left', oct <= -1 && oct >= -3);
      set('boost', !o.walkOnly && d > 8);
      const ang = ((keys.down ? (keys.right ? 3 : keys.left ? -3 : 4) : keys.up ? (keys.right ? 1 : keys.left ? -1 : 0) : keys.right ? 2 : -2) * Math.PI) / 4;
      const turned = Math.abs(wrap(ang - st.ang));
      st.ang = ang;
      T.step(N); ticks += N; st.age += N;
      if (turned < 0.9) st.yaw = wrap(P.position().heading - ang);
      if (key(M.active()) !== k0) return end('step');
    }
    return end('chunk');
  }

  // הליכה בתוך מבנה (חדרים): במקשים — קדימה ופניות — לאורך המסלול של החדר
  function room(t, o) {
    const RM = T.api('city').rooms();
    const k0 = key(M.active());
    let ticks = 0, best = 1e9, bestAt = 0, path = null, at = 0;
    const end = (why) => { off(); return { why, ticks }; };
    while (ticks < (o.max || 2400)) {
      if (!RM.inside()) return end('outside');
      const p = RM.pos();
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d <= (o.stop || 0.5)) return end('arrived');
      if (o.id && RM.near() === o.id) return end('arrived');
      // היעד של המשימה כבר הושג או התחלף (התיישב לבד, סצנה) — מפסיקים ללכת
      if (o.goal) { const g = RM.R() && RM.R().goal; if (!g || RM.R().locked || g.x !== t.x || g.z !== t.z || (g.storey != null && g.storey === p.storey && o.straight)) return end('arrived'); }
      if (d < best - 0.3) { best = d; bestAt = ticks; }
      if (ticks - bestAt > 60 * 12) return end('stuck');
      if (!path || ticks - at > 90) { const q = o.straight ? null : RM.path(t.x, t.z); path = (q || []).map((w) => (Array.isArray(w) ? { x: w[0], z: w[1] } : w)); path.push({ x: t.x, z: t.z }); at = ticks; }
      while (path.length > 1 && Math.hypot(path[0].x - p.x, path[0].z - p.z) < 0.45) path.shift();
      const w = path[0];
      const err = wrap(Math.atan2(w.x - p.x, -(w.z - p.z)) - p.yaw);
      set('left', err < -0.1); set('right', err > 0.1); set('up', Math.abs(err) < 0.7);
      T.step(3); ticks += 3;
      if (o.id && key(M.active()) !== k0) return end('step');
    }
    return end('chunk');
  }

  return { drive, off, key, walk, room, footPath };
})();
`;

const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(server.url + '?test&rstill' + (FLOW ? '&flow' : ''));
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
await page.addScriptTag({ content: BOT });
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
  await page.waitForTimeout(120); // שינוי הגודל מנקה את הקנבס פריים אחד (צילומים שחורים)
  await ev(() => window.__TC3D.render());
  await ev(() => window.__TC3D.render());
  await page.screenshot({ path: path.join(SHOTS, name + '.png') });
  await page.setViewportSize({ width: 192, height: 108 });
}

// ---------- השחקן ----------
const log = (...a) => console.log('   ', ...a);
const timings = [];
const notes = [];
let bolt = 0; const BOLT = [172, 141, 117]; // צעדים עד 40 נ״מ בכל בורג (ch2_m08.js, BOLTS)
const msgCount = {}; // הודעות (toast / phone) לכל משימה
async function enterVehicle(vid) {
  // הולכים אל הרכב (זמן הליכה אמיתי) ולוחצים F
  const info = await ev((vid) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const v = V.get(vid); const p = P.position(); return v && { x: v.x, z: v.z, h: v.heading, d: Math.hypot(v.x - p.x, v.z - p.z), cur: P.vehicle() }; }, vid);
  if (!info) return false;
  if (info.cur === vid) return true;
  if (info.cur) { await ev(() => window.__TC3D.input.tap('use')); await step(90); }
  // כבר ליד הרכב — קודם מנסים E; אחרת הולכים אל דלת הנהג
  if (info.d < 4.5) { await ev(() => window.__TC3D.input.tap('use')); await step(150); if ((await ev(() => window.__TC3D.api('player').vehicle())) === vid) return true; }
  const door = await ev((vid) => { const V = window.__TC3D.api('vehicles'), d = (V.doors ? V.doors(vid) : []).find((x) => x.role === 'driver'); return d ? { x: d.x, z: d.z } : null; }, vid);
  await walkTo(door || { x: info.x - Math.cos(info.h) * 1.8, z: info.z - Math.sin(info.h) * 1.8 }, 1.2);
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
// הליכה וריצה במקשים בלבד. נתקע — נרשם "קפיצה ברגל", ורק אז מועבר אל היעד
let jumps = 0;
async function walkTo(t, stop = 1) {
  let s = await st();
  if (s.vid) { await ev(() => window.__TC3D.input.tap('use')); await step(90); s = await st(); }
  const d = Math.hypot(t.x - s.p.x, t.z - s.p.z);
  // המסלול עוקף בניינים, דוכנים ורכבים (מה שעין רואה); נתקעים — מסלול חדש, עד שלוש פעמים
  for (let n = 0, bad = 0; n < 40 && bad < 3; n++) {
    const r = await ev(([t, stop]) => {
      const B = window.__bot, P = window.__TC3D.api('player'), f = B.footPath(t.x, t.z), pts = f.path.filter((_, i) => i % 3 === 2 || i === f.path.length - 1).map((c) => ({ x: c[0], z: c[1] }));
      if (f.reach && !f.partial) { pts.pop(); pts.push({ x: t.x, z: t.z }); }
      let ticks = 0, r = null;
      for (const q of pts) { const last = q === pts[pts.length - 1]; r = B.walk(q, { stop: last && !f.partial ? stop : 0.9, max: 420, walkOnly: Math.hypot(t.x - P.position().x, t.z - P.position().z) < 6 }); ticks += r.ticks; if (r.why !== 'arrived' || ticks > 1500) break; }
      B.off(); const p = P.position();
      return { why: r ? r.why : 'none', d: Math.hypot(t.x - p.x, t.z - p.z) };
    }, [t, stop]);
    if (r.why === 'step' || r.why === 'invehicle' || r.d <= stop + 0.3) { await step(10); return d; }
    if (r.why !== 'arrived') bad++;
  }
  const q = (await st()).p; jumps++;
  notes.push(`קפיצה ברגל: מ-(${Math.round(q.x)},${Math.round(q.z)}) אל (${Math.round(t.x)},${Math.round(t.z)})`); console.log('    ! ' + notes.at(-1));
  await ev((t) => { window.__bot.off(); window.__TC3D.api('player').teleport(t.x, t.z, 0); }, t);
  await step(10);
  return d;
}
// ---------- חדרים: נכנסים דרך הדלת, הולכים במקשים, יוצאים דרך הדלת ----------
const inRoom = () => ev(() => { const C = window.__TC3D.api('city'), RM = C.rooms && C.rooms(); return !!(RM && RM.inside()); });
async function enterDoor(id, which) {
  const door = await ev(([id, w]) => window.__TC3D.api('city').rooms().door(id, w), [id, which]);
  if (door) {
    const L = Math.hypot(door.nx, door.nz) || 1, nx = door.nx / L, nz = door.nz / L;
    await walkTo({ x: door.wx + nx * 2.5, z: door.wz + nz * 2.5 }, 1.2);
    for (let k = 0; k < 6 && !(await inRoom()); k++) {
      await ev((t) => window.__bot.walk(t, { stop: 0.3, max: 150, walkOnly: true }), { x: door.wx - nx * 2, z: door.wz - nz * 2 });
      for (let i = 0; i < 25 && !(await inRoom()); i++) { await page.waitForTimeout(150); await step(3); }
    }
    await ev(() => window.__bot.off());
  }
  if (await inRoom()) return;
  jumps++; notes.push('קפיצה: ההליכה בדלת לא הכניסה למבנה ' + id); console.log('    ! ' + notes.at(-1));
  await ev(([id, w]) => window.__TC3D.api('city').rooms().enter(id, { door: w }), [id, which]);
}
async function roomGo(g) {
  // קומה אחרת: היעד בראש המדרגות, באותו קו — עולים ישר
  const r = await ev((g) => { const p = window.__TC3D.api('city').rooms().pos(); return window.__bot.room(g, { stop: 0.45, max: 2400, id: g.act, goal: true, straight: g.storey != null && p.storey !== g.storey }); }, g);
  if (r.why === 'step') return;
  if (r.why === 'arrived' || r.why === 'outside') return;
  jumps++; const q = await ev(() => window.__TC3D.api('city').rooms().pos()); notes.push(`קפיצה בחדר: ${r.why} ב-(${q ? q.x.toFixed(1) + ',' + q.z.toFixed(1) : '-'}) בדרך אל (${g.x.toFixed(1)},${g.z.toFixed(1)})`); console.log('    ! ' + notes.at(-1));
  await ev((g) => { const RM = window.__TC3D.api('city').rooms(); if (RM.inside() && !RM.R().locked) RM.walkTo(g.x, g.z, 0, g.storey); }, g);
}
async function leaveRoom() {
  // מגה־מוטורס: מהקומה העליונה יורדים במדרגות (ch2_mega.js TOP, FOOT)
  if (await ev(() => { const RM = window.__TC3D.api('city').rooms(); return RM.inside() && RM.building() === 'mega' && RM.pos().storey === 1; })) {
    await ev(() => { const B = window.__bot; B.room({ x: 16.5, z: -15.8 }, { stop: 0.4 }); B.room({ x: 5.2, z: -15.8 }, { stop: 0.5, straight: true }); });
    await step(20);
  }
  for (let k = 0; k < 4 && (await inRoom()); k++) {
    const e = await ev(() => { const RM = window.__TC3D.api('city').rooms(), p = RM.pos(); return RM.exits().filter((e) => e.storey === p.storey).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] || null; });
    if (!e) break;
    const o = e.out || [0, 1], ox = Array.isArray(o) ? o[0] : o.x, oz = Array.isArray(o) ? o[1] : o.z;
    await ev(([a, b]) => { window.__bot.room(a, { stop: 0.5 }); window.__bot.room(b, { stop: 0.3, max: 300 }); }, [{ x: e.x - ox * 1.2, z: e.z - oz * 1.2 }, { x: e.x + ox * 1.5, z: e.z + oz * 1.5 }]);
    await step(60);
  }
  if (await inRoom()) { jumps++; notes.push('קפיצה: לא יצאנו מהמבנה בהליכה'); console.log('    ! ' + notes.at(-1)); await ev(() => window.__TC3D.api('city').rooms().exit()); }
}
async function driveTo(t, o = {}) {
  const s = await st();
  let pts = roadPath({ x: s.p.x, z: s.p.z }, t);
  if (o.race) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); const d = Math.hypot(t.x - s.p.x, t.z - s.p.z); if (L > d * 2 + 60) pts = [[s.p.x, s.p.z], [t.x, t.z]]; } // נקודת ביקורת קרובה: לא מקיפים את כל המסלול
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

// משימות הבית והמוסך שברצף (h1 אחרי m05…) — לא שלנו: נסגרות כאן, כדי שהמשימה הבאה של הפרק תיפתח. נרשם בהערות
async function skipHome(id) {
  for (let k = 0; k < 40; k++) {
    const r = await ev((id) => { const T = window.__TC3D, M = T.api('missions'), a = M.active(); if (a && a.id === id) return 'here'; if (M.available().some((q) => q.id === id)) return 'open'; const h = (a && /^[hg]\d/.test(a.id) && a.id) || (!a && (M.available().find((q) => /^[hg]\d$/.test(q.id)) || {}).id); if (!h) return null; if (!a) M.start(h, { force: true }); T.step(20); if (M.active() && M.active().id === h) M.complete(); T.step(60); return h; }, id);
    if (r === 'here' || r === 'open') return;
    if (r) notes.push(`${id}: ${r} נסגרה בלי לשחק`); else await step(60);
  }
}

async function playMission(id) {
  if (FLOW) await skipHome(id);
  let s = await st();
  const running = s.a && s.a.id === id; // כבר התחילה לבד (משחק חדש / שרשור)
  // מחכים שתהיה זמינה (delay)
  let waited = 0;
  while (!running && !s.avail.some((a) => a.id === id) && !(s.a && s.a.id === id) && waited < 60 * (id === FROM ? 20 : 180)) { await step(60); waited += 60; s = await st(); }
  // עם מעברים (?flow) המשימה מתחילה לבד — או שהטלפון מצלצל ועונים ב-G
  // הקול רץ בזמן אמת והמשחק מהר ממנו: קודם מחכים ששורות הסיום של המשימה הקודמת ייגמרו (עד דקה וחצי אמת), ואז סופרים
  if (FLOW) for (let k = 0; k < 300 && !(s.a && s.a.id === id) && await ev(() => window.__TC3D.api('audio').speaking() || window.__TC3D.api('missions')._comms.busy()); k++) { await page.waitForTimeout(300); await step(20); s = await st(); }
  if (FLOW) for (let k = 0; k < 90 && !(s.a && s.a.id === id); k++) { await step(60); s = await st(); if (!(s.a && s.a.id === id)) await ev(() => { if (/G לענות|G — לחזור/.test(document.body.textContent)) window.__TC3D.input.tap('mission'); }); }
  // התחלה מאמצע הסיפור: בלי המעברים (שיחה, "למחרת") המשימה הראשונה לא תמיד נפתחת לבד — מתחילים אותה, וממנה הכול במקשים
  if (id === FROM && !(s.a && s.a.id === id) && !s.avail.some((q) => q.id === id)) { await ev((id) => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); M.start(id, { force: true }); }, id); await step(30); s = await st(); notes.push(id + ': התחלה מאמצע הסיפור'); }
  const auto = s.a && s.a.id === id;
  const av = auto ? { x: null } : s.avail.find((a) => a.id === id);
  if (!av) { ok(`${id}: זמינה`, false, 'לא נפתחה אחרי ' + Math.round(waited / 60) + ' שנ׳'); return false; }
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
  else if (!auto) await ev(() => window.__TC3D.input.tap('mission'));
  await step(5);
  s = await st();
  if (!s.a || s.a.id !== id) { ok(`${id}: G מתחיל`, false, JSON.stringify(s.a) + ' p=' + Math.round(s.p.x) + ',' + Math.round(s.p.z)); return false; }
  const seq0 = seq;
  const s0toasts = s.ui.toastsShown;
  let guard = 0, last = '', same = 0;
  let lastMoney = s.money;
  let lastVid = s.vid || null;
  while (guard++ < 1500) {
    s = await st();
    if (!s.a) break;
    if (s.a.id !== id) { notes.push(`${id}: פעילה אחרת ${s.a.id}`); break; }
    const k = [s.a.stepId, s.a.phase, s.a.need, s.a.intro].join('|');
    if (k !== last) { log(`${((s.tick - t0) / 60).toFixed(0).padStart(4)} שנ׳ · ${s.a.stepId} ${s.a.type}${s.a.phase ? '/' + s.a.phase : ''}${s.a.need ? ' need=' + s.a.need : ''}${s.a.intro ? ' (פתיח)' : ''} — "${s.a.objective}"${s.a.target ? ` → ${Math.round(s.a.target.x)},${Math.round(s.a.target.z)} r${s.a.target.radius}` : ''}${s.ui.gps ? '' : ' [בלי GPS]'}`); last = k; same = 0; await shot(id + '_' + String(guard).padStart(3, '0') + '_' + s.a.stepId.replace(/.*\./, '') + '_' + (s.a.phase || '') + (s.a.need ? '_need-' + s.a.need : '') + (s.a.intro ? '_intro' : '')); } else same++;
    if (same > (['chase', 'follow', 'race'].includes(s.a.type) ? 400 : 25)) { notes.push(`${id}: תקוע ב-${k}`); break; }
    const a = s.a;
    // בתוך מבנה (city/rooms): הולכים אל R.goal של השלב (זמן הליכה אמיתי), לוחצים F אם צריך; אין יעד — מחכים, או יוצאים
    const room = await ev(() => { const C = window.__TC3D.api('city'), RM = C.rooms && C.rooms(); if (!RM || RM.state() === 'out') return null; const r = RM.R(), p = RM.pos(); return r ? { locked: !!r.locked, goal: r.goal || null, p } : { locked: true }; });
    if (room) {
      if (room.goal && !room.locked) { await roomGo(room.goal); await step(20); if (room.goal.act) await ev(() => window.__TC3D.input.tap('action')); }
      await page.waitForTimeout(60); await step(60);
      if (!room.goal && !room.locked && !a.intro && (a.need || a.target || /^צא /.test(a.objective || ''))) await leaveRoom();
      same = 0; continue;
    }
    if (a.target && /^הכניסה ל(בית החולים|תחנה|מגה־מוטורס)$|^המיון$|^החנות של התחנה$/.test(a.target.label || '') && !s.vid) { const l = a.target.label; await enterDoor(/חנות/.test(l) ? 'fuel_3' : /תחנה/.test(l) ? 'radio' : /מגה/.test(l) ? 'mega' : 'hospital', l === 'המיון' ? 'er' : 'main'); await step(10); continue; }
    if (a.intro || a.type === 'talk') { await waitChange(60 * 90); continue; }
    if (s.vid) lastVid = s.vid;
    if (a.need === 'role' || a.need === 'vehicle' || a.needVid) {
      let vid = a.needVid || (a.target && (await ev((t) => window.__TC3D.api('vehicles').nearest(t.x, t.z, 8), a.target)));
      // need=vehicle בלי מטרה: חוזרים לרכב האחרון (כמו שחקן שזוכר איפה החנה), ואם אין — לרכב פרטי קרוב
      if (!vid && a.need === 'vehicle') {
        vid = await ev(([lv, p]) => { const V = window.__TC3D.api('vehicles'); const v = lv && V.get(lv); if (v && (v.damage || 0) < 0.95) return lv; return V.nearest(p.x, p.z, 300, (o) => o.driver !== 'ai' && o.kind !== 'boat'); }, [lastVid, s.p]);
        if (vid) notes.push(`${id}/${a.stepId}: need=vehicle בלי סמן — הבוט חזר לרכב ${vid}`);
      }
      if (vid) { await enterVehicle(vid); continue; }
    }
    if (a.need === 'foot' || a.need === 'exit') { await ev(() => window.__TC3D.input.tap('use')); await step(90); continue; }
    if (/^R — /.test(a.objective || '')) { await step(240); await ev(() => window.__TC3D.input.tap('radio')); await step(60); continue; }
    if (/^רגע — /.test(a.objective || '')) { await step(30); continue; }
    // פעולה ברגל: "F — …" (הרם, העמס, מסור, בדוק) או "F — החזק: …" (התקנה)
    if (/^F — /.test(a.objective || '')) {
      if (/שחרר על/.test(a.objective)) { // מפתח המומנט: מחזיקים, ומשחררים כשהמחוג על 40
        await ev(() => window.__TC3D.input.hold('action')); await step(BOLT[bolt++ % BOLT.length]);
        if (bolt === 1) await shot(id + '_' + String(guard).padStart(3, '0') + '_bolt');
        await ev(() => window.__TC3D.input.release('action')); await step(90); continue;
      }
      if (/החזק/.test(a.objective)) {
        await ev(() => window.__TC3D.input.hold('action'));
        for (let n = 0; n < 60 * 20; n += 30) {
          await step(30);
          if (n === 90) await shot(id + '_' + String(guard).padStart(3, '0') + '_' + a.stepId.replace(/.*\./, '') + '_hold');
          const b = (await st()).a;
          if (!b || b.id !== id || b.stepId !== a.stepId || (b.phase !== a.phase && !/%/.test(b.objective || '')) || (n > 30 && !/F —|%|…/.test(b.objective || ''))) break;
        }
        await ev(() => window.__TC3D.input.release('action'));
      } else { await ev(() => window.__TC3D.input.tap('action')); await step(30); }
      continue;
    }
    if (a.type === 'wait_time') {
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
      if ((tg.radius || 10) <= 5 && a.type === 'drive_to' && /גרר|אמבולנס|ג׳יפ|היכנס/.test(a.objective || '')) {
        const tv = await ev((t) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const id = V.nearest(t.x, t.z, 5); return id && id !== P.vehicle() ? id : null; }, tg);
        if (tv) {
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

const order = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15'];
console.log('העמוד עלה');
try {
  if (argv.includes('--newgame')) {
    // כמו שחקן אמיתי: "משחק חדש" → הסרט → דילוג → משימה 1 מתחילה לבד, ברגל ליד הטרמינל
    await ev(() => window.__TC3D.emit('opening:film', { slot: 'slot1' }));
    await page.waitForTimeout(1500);
    await ev(() => window.__TC3D.emit('opening:skip'));
    for (let k = 0; k < 60; k++) { await page.waitForTimeout(500); if (await ev(() => !!window.__TC3D.api('missions').active())) break; }
    await step(20);
  } else await step(60);
  await shot('00_start');
  for (const id of order) {
    if (FROM && id < FROM) {
      await ev((id) => { // עם המעברים המשימה הבאה מתחילה לבד — חוזרים עד שזאת באמת נרשמה כגמורה
        const T = window.__TC3D, M = T.api('missions');
        for (let k = 0; k < 40 && !M.progress().done.includes(id); k++) { const a = M.active(); if (!a) M.start(id, { force: true }); else if (a.id !== id) M.abort(); T.step(10); if (M.active() && M.active().id === id) M.complete(); T.step(20); }
      }, id);
      continue;
    }
    if (FROM && id === FROM) {
      // שורות הסיום של כל מה שדילגנו עליו נגמרות קודם (אחרת הטלפון של המשימה הזאת מחכה אחריהן)
      if (FLOW) for (let k = 0; k < 120 && await ev(() => window.__TC3D.api('audio').speaking() || window.__TC3D.api('missions')._comms.busy()); k++) await step(60);
      // ליד הסמן, ברכב
      await step(60 * 70);
      const av = (await st()).avail.find((a) => a.id === id);
      if (av && av.x != null) { const q = net.nearest(av.x, av.z, { maxDist: 200 }); if (q) { av.x = q.x - 30; av.z = q.z; const q2 = net.nearest(q.x - 30, q.z, { maxDist: 200 }); if (q2) { av.x = q2.x - 30; av.z = q2.z; } } }
      if (av && av.x != null) await ev((av) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); let vid = P.vehicle(); if (!vid) { vid = V.spawn('oldpickup', { x: av.x + 30, z: av.z }); T.step(2); P.enter(vid); T.step(30); } V.teleport(vid, { x: av.x + 30, z: av.z, heading: 0 }); T.step(30); }, av);
    }
    const r = await playMission(id);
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
const ch1 = timings.filter((t) => t.id <= 'm05').reduce((a, t) => a + t.secs, 0), ch2 = timings.filter((t) => t.id > 'm05').reduce((a, t) => a + t.secs, 0);
console.log(`פרק 1: ${Math.round(ch1 / 60)} דק׳ · פרק 2: ${Math.round(ch2 / 60)} דק׳`);
console.log('קפיצות ברגל: ' + jumps);
if (notes.length) console.log('הערות:\n  ' + notes.join('\n  '));
await browser.close();
await server.close?.();
const bad = results.filter((r) => !r.pass);
console.log(bad.length ? `\n${bad.length} נכשלו` : '\nהכול עבר');
process.exit(bad.length ? 1 : 0);
