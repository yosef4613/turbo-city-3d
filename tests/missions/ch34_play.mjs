#!/usr/bin/env node
// משחק משימות כמו שחקן (ברירת מחדל m11–m20) ומצלם כל צעד, עם ה-HUD — לבמאי ולבונים. מבוסס על playthrough_ch46.mjs.
//  · נהיגה / שיט / הליכה במקשים אמיתיים (__TC3D.input). טלפורט רק כשתקועים ברגל יותר מ-20 שנ' (נרשם כממצא).
//  · צילומים JPG ‏1280×720: תחילת כל שלב, כל שינוי phase/need, כל 15 שנ' משחק בתנועה, ו-1.5 / 4 שנ' אחרי פעולה/שיחה.
//  · דוח: <shots>/report.json (מתעדכן בכל שלב חדש) — לכל שלב זמן, מרחק, זמן מת, שורות שהושמעו, כישלונות, תקיעות, טלפורטים; ושורת סיכום למשימה.
// שימוש:
//   npx vite build --outDir /tmp/dist
//   node tests/missions/ch34_play.mjs --dist=/tmp/dist --shots=/tmp/shots [--from=m11 --upto=m20] [--step=N] [--hold] [--headed]
//   --from/--upto  טווח משימות (מה שלפני --from מסומן כהושלם)    --step=N  מתחילים את --from מהשלב ה-N (0 = הראשון)
//   --max-min=N    תקרת זמן אמת לכל הריצה (ברירת מחדל 10 דק'; המתנה למנעול לא נספרת). מה שלא הספיק — "לא נבדק"
//   --hold         גם לחיצות F רגילות מוחזקות שנייה (פעולות "החזק" מוחזקות תמיד עד הסוף)
// שלב שלא נגמר אחרי 6 דקות אמת (או 7 דקות משחק) — נכפה ונרשם. משימה שנכשלה פעמיים — נכפית.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { loadWorld } from './world_node.mjs';
import { createRoadNet } from '../../src/systems/missions/roadnet.js';

const argv = process.argv.slice(2);
const opt = (name, def = '') => { const a = argv.find((x) => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : def; };
const DIST = opt('dist');
const SHOTS = opt('shots');
if (!DIST || !SHOTS) { console.error('חובה: --dist=<תיקיית build> --shots=<תיקיית צילומים>'); process.exit(2); }
const FROM = opt('from', 'm11'), UPTO = opt('upto', 'm20'), STEP = +opt('step', '0'), HOLD = argv.includes('--hold');
const STEP_REAL_MS = 6 * 60 * 1000, STEP_GAME_S = 420, SHOT_EVERY = 15 * 60;
fs.mkdirSync(SHOTS, { recursive: true });
const MAX_MIN = +opt('max-min', '10') || 10;
const DEADLINE = Date.now() + MAX_MIN * 60 * 1000;
const timeUp = () => Date.now() > DEADLINE;

const net = createRoadNet(loadWorld().roads);
function roadPath(a, b) {
  const r = net.route(a, b);
  const pts = r && r.length ? r.map((p) => (Array.isArray(p) ? p : [p.x, p.z])) : [[a.x, a.z]];
  pts.push([b.x, b.z]);
  return pts;
}

// ---------- בתוך הדף: מקליט, נהג, הולך ----------
const PAGE = `
window.__rec = (() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player');
  const R = { steps: {}, order: [], cur: null, seq: 0, voices: new Map(), lastTick: null, lastPos: null, lastObj: '', lastChange: 0, lastAction: 0, mission: null };
  R.seq = (T.events(1)[0] || { seq: 0 }).seq;
  const tick = () => T.state().tick;
  function step(key, info) {
    let s = R.steps[key];
    if (!s) {
      s = R.steps[key] = Object.assign({ key, type: '', objectives: [], phases: [], start: tick(), ticks: 0, deadTicks: 0, driveM: 0, walkM: 0, lines: [], fails: [], stuck: [], teleports: [], notes: [], shots: [], actions: [], arrived: null, end: null, forced: false }, info || {});
      R.order.push(key);
    }
    return s;
  }
  R.action = (name) => { R.lastAction = tick(); if (R.cur) R.cur.actions.push({ name, at: tick() - R.cur.start }); };
  R.sample = () => {
    const now = tick();
    const dt = R.lastTick == null ? 0 : Math.max(0, now - R.lastTick);
    R.lastTick = now;
    const a = M.active();
    // בלי משימה פעילה: לפני ההתחלה — <id>.pre; אחרי כישלון — ממשיכים להירשם על השלב שבו נכשלו
    const after = !a && R.cur && R.cur.mission === R.mission && !R.cur.key.endsWith('.pre');
    const key = a ? a.id + '.' + a.stepId.replace(/^.*?\\./, '') : after ? R.cur.key : (R.mission || 'none') + '.pre';
    if (!R.cur || R.cur.key !== key) {
      if (R.cur) {
        R.cur.end = now;
        // שלב נסיעה נגמר ברגע ההגעה — הדגימה לא תמיד תופסת את זה
        if (R.cur.arrived == null && (R.cur.type === 'drive_to' || R.cur.type === 'boat_to') && a && a.id === R.cur.mission) R.cur.arrived = now;
      }
      R.cur = step(key, { mission: a ? a.id : R.mission, type: a ? a.type : 'pre' });
      R.lastChange = now;
    }
    const s = R.cur;
    for (const e of T.events(300)) {
      if (e.seq <= R.seq) continue;
      R.seq = e.seq;
      const p = e.payload || {};
      if (e.type === 'audio:voice-start') { const l = { id: p.lineId || p.id, who: p.who, text: p.text, channel: p.channel, start: now, end: null }; R.voices.set(p.id, l); s.lines.push(l); }
      else if (e.type === 'audio:voice-end') { const l = R.voices.get(p.id); if (l) { l.end = now; R.voices.delete(p.id); } }
      else if (e.type === 'ui:phone-message' && p.app !== 'call' && p.text) s.lines.push({ id: p.lineId || 'msg', who: p.from || p.who, text: p.text, channel: 'msg', start: now, end: now });
      else if (e.type === 'mission:failed') s.fails.push(p.reason || p.code || '');
    }
    for (const [id, l] of R.voices) if (now - l.start > 60 * 30) { l.end = now; R.voices.delete(id); }
    const obj = a ? String(a.objective || '') : '';
    const norm = obj.replace(/[0-9:▰▱✓★]+/g, '') + '|' + (a ? (a.phase || '') + (a.need || '') : '');
    if (norm !== R.lastObj) { R.lastObj = norm; R.lastChange = now; }
    if (obj && !s.objectives.some((o) => o.replace(/[0-9:▰▱✓★]+/g, '') === obj.replace(/[0-9:▰▱✓★]+/g, ''))) s.objectives.push(obj);
    const ph = a ? [a.phase || '', a.need || ''].filter(Boolean).join('/') : '';
    if (ph && !s.phases.includes(ph)) s.phases.push(ph);
    const p = P.position(), vid = P.vehicle();
    if (R.lastPos) { const d = Math.hypot(p.x - R.lastPos.x, p.z - R.lastPos.z); if (d < 1.2 * Math.max(1, dt)) s[vid ? 'driveM' : 'walkM'] += d; }
    R.lastPos = { x: p.x, z: p.z };
    s.ticks += dt;
    const speaking = R.voices.size > 0;
    if (!speaking && now - R.lastChange > 180 && now - R.lastAction > 180) s.deadTicks += dt;
    if (a && a.target && !a.need && s.arrived == null && Math.hypot(p.x - a.target.x, p.z - a.target.z) <= (a.target.radius || 15) + 1) s.arrived = now;
    return { key, speaking };
  };
  // צעדים עם דגימה; fine — פריים לכל צעד (המצלמה זזה כמו אצל שחקן)
  R.step = (n, fine) => { const c = fine ? 1 : 15; for (let k = 0; k < n; k += c) { T.step(Math.min(c, n - k)); if (!fine || k % 15 === 0) R.sample(); } };
  return R;
})();

window.__bot = (() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), R = window.__rec;
  const I = T.input;
  const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
  const keys = {};
  const set = (k, v) => { if (!!keys[k] !== v) { keys[k] = v; v ? I.hold(k) : I.release(k); } };
  const off = () => { for (const k in keys) set(k, false); };
  const key = (a) => a ? [a.id, a.stepId, a.phase || '', a.need || '', a.intro ? 'i' : ''].join('|') : 'none';

  // נהיגה / שיט לאורך pts עד שינוי מצב / הגעה / תום המנה (o.max). o.st — המשך מהמנה הקודמת
  function drive(pts, o) {
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = lens[lens.length - 1];
    const k0 = key(M.active());
    const tkey = (t) => t ? Math.round(t.x) + ',' + Math.round(t.z) : '';
    const tg0 = tkey((M.active() || {}).target);
    const st = o.st || { s: 0, i: 1, stuck: 0, rev: 0, revs: 0, unstuck: 0, age: 0 };
    let ticks = 0;
    const N = 5;
    const end = (why, extra) => { if (why !== 'chunk') off(); return Object.assign({ why, ticks, s: st.s, total, st }, extra || {}); };
    const at = (d) => { d = Math.max(0, Math.min(total, d)); let j = 1; while (j < pts.length - 1 && lens[j] < d) j++; const t = (d - lens[j - 1]) / Math.max(1e-6, lens[j] - lens[j - 1]); return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]; };
    while (ticks < (o.max || 900)) {
      const vid = P.vehicle();
      const v = vid && V.get(vid);
      if (!v) return end('novehicle');
      let best = 1e18, bs = st.s;
      for (let j = Math.max(1, st.i - 2); j < Math.min(pts.length, st.i + 14); j++) {
        const ax = pts[j - 1][0], az = pts[j - 1][1], dx = pts[j][0] - ax, dz = pts[j][1] - az, L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((v.x - ax) * dx + (v.z - az) * dz) / L2));
        const d = (v.x - ax - dx * t) ** 2 + (v.z - az - dz * t) ** 2;
        if (d < best) { best = d; bs = lens[j - 1] + Math.sqrt(L2) * t; st.i = j; }
      }
      st.s = Math.max(st.s, bs);
      const spd = Math.abs(v.speed || 0), left = total - st.s, look = 6 + spd * 0.6;
      const tp = at(st.s + look);
      const err = wrap(Math.atan2(tp[0] - v.x, -(tp[1] - v.z)) - v.heading);
      const a1 = at(st.s + look), a2 = at(st.s + look + 25);
      const curv = Math.abs(wrap(Math.atan2(a2[0] - a1[0], -(a2[1] - a1[1])) - Math.atan2(a1[0] - v.x, -(a1[1] - v.z))));
      let vmax = (o.speed || 19) * (curv > 1.2 ? 0.35 : curv > 0.7 ? 0.5 : curv > 0.35 ? 0.75 : 1);
      const short = o.stopShort || 4;
      vmax = Math.min(vmax, 3 + Math.sqrt(Math.max(0, left - short)) * 2.2);
      if (o.slowEnd && left < 30) vmax = Math.min(vmax, 2.5);
      const endD = Math.hypot(pts[pts.length - 1][0] - v.x, pts[pts.length - 1][1] - v.z);
      if (!o.race && (left < short + 1 || endD < short + 1)) vmax = 0;
      if (o.race) vmax = Math.max(vmax, 12);
      if (spd < 0.8 && st.age > 60 && vmax > 0) st.stuck += N; else st.stuck = Math.max(0, st.stuck - N);
      if (st.stuck > 150 && !st.rev) { st.rev = 70; st.stuck = 0; st.revs++; }
      // אחרי 3 ניסיונות אחורה — חילוץ: 12 מ' קדימה על המסלול (נרשם כממצא)
      if (st.revs >= 3) {
        const q = at(st.s + 12), q2 = at(st.s + 16);
        R.cur.stuck.push({ kind: 'רכב', x: Math.round(v.x), z: Math.round(v.z) });
        V.teleport(vid, { x: q[0], z: q[1], heading: Math.atan2(q2[0] - q[0], -(q2[1] - q[1])) });
        R.cur.teleports.push({ why: 'חילוץ רכב', x: Math.round(q[0]), z: Math.round(q[1]) });
        st.revs = 0; st.unstuck++; T.step(2);
      }
      if (st.rev > 0) {
        st.rev -= N;
        set('up', false); set('down', true); set('left', err > 0); set('right', !(err > 0));
      } else {
        set('down', vmax === 0 ? spd > 0.3 : spd > vmax + 2);
        set('up', spd < vmax);
        set('left', err < -0.06); set('right', err > 0.06);
      }
      T.step(N); ticks += N; st.age += N;
      if (ticks % 15 === 0) R.sample();
      const a = M.active();
      if (key(a) !== k0 || (o.race && !o.chase && tkey(a && a.target) !== tg0)) return end('step');
      if (vmax === 0 && spd < 1.5) return end('end');
    }
    return end('chunk');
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
      else if (st.age - st.bestAt > 90) { st.dets++; st.detSign = -st.detSign; st.det = 45 + st.dets * 30; st.bestAt = Math.max(st.bestAt, st.age - 60 * 8); }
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
      R.sample();
      if (key(M.active()) !== k0) return end('step');
    }
    return end('chunk');
  }

  // נתיב מים (A* על רשת 16 מ')
  function waterPath(a, b) {
    const S = 16, N = Math.ceil(4000 / S), idx = (i, j) => j * N + i;
    const wet = new Map();
    const isW = (i, j) => { const k = idx(i, j); let v = wet.get(k); if (v === undefined) { v = !!W.isWater(i * S + S / 2, j * S + S / 2); wet.set(k, v); } return v; };
    const si = Math.floor(a.x / S), sj = Math.floor(a.z / S), gi = Math.floor(b.x / S), gj = Math.floor(b.z / S);
    const open = [[0, si, sj]], g = new Map([[idx(si, sj), 0]]), from = new Map();
    let best = [si, sj], bh = 1e9, n = 0;
    const push = (e) => { open.push(e); let c = open.length - 1; while (c > 0) { const q = (c - 1) >> 1; if (open[q][0] <= open[c][0]) break; [open[q], open[c]] = [open[c], open[q]]; c = q; } };
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let c = 0; for (;;) { let m = c; for (const k of [2 * c + 1, 2 * c + 2]) if (k < open.length && open[k][0] < open[m][0]) m = k; if (m === c) break; [open[m], open[c]] = [open[c], open[m]]; c = m; } } return top; };
    while (open.length && n++ < 60000) {
      const [, i, j] = pop();
      const h = Math.hypot(gi - i, gj - j);
      if (h < bh) { bh = h; best = [i, j]; }
      if (h < 1) break;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const x = i + di, y = j + dj;
        if ((!di && !dj) || x < 0 || y < 0 || x >= N || y >= N || !isW(x, y)) continue;
        let near = 0; for (const [u, w] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (!isW(x + u, y + w)) near = 2;
        const c = g.get(idx(i, j)) + Math.hypot(di, dj) + near;
        if (c < (g.get(idx(x, y)) ?? 1e18)) { g.set(idx(x, y), c); from.set(idx(x, y), [i, j]); push([c + Math.hypot(gi - x, gj - y), x, y]); }
      }
    }
    const out = [];
    for (let c = best; c; c = from.get(idx(c[0], c[1]))) out.unshift([c[0] * S + S / 2, c[1] * S + S / 2]);
    out[0] = [a.x, a.z];
    if (bh < 1.5) out.push([b.x, b.z]);
    return out.length > 1 ? out : [[a.x, a.z], [b.x, b.z]];
  }
  return { drive, walk, off, key, waterPath };
})();
`;

const server = await serve(path.resolve(DIST), 0);
const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(server.url + '?test&rstill');
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
await page.addScriptTag({ content: PAGE });

const ev = (fn, a) => page.evaluate(fn, a);
const st = () => ev(() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
  const p = P.position(), vid = P.vehicle(), v = vid ? V.get(vid) : null, sp = v && V.spec(v.type);
  return { tick: T.state().tick, a: M.active(), p: { x: p.x, z: p.z, h: p.heading }, vid, boat: !!(sp && sp.kind === 'boat'), kmh: p.kmh, retry: T.state().missions.retry };
});
const step = (n, fine) => ev(([n, f]) => window.__rec.step(n, f), [n, !!fine]);
const tap = (k) => ev((k) => { const T = window.__TC3D; window.__rec.action(k); T.input.tap(k); window.__rec.step(3); }, k);
const note = (text) => { console.log('    ! ' + text); return ev((t) => { window.__rec.sample(); window.__rec.cur.notes.push(t); }, text); };

// ---------- צילום ----------
const counters = {};
let lastShotTick = 0;
async function shot(tag) {
  const info = await ev(() => { window.__rec.sample(); return { key: window.__rec.cur.key, tick: window.__TC3D.state().tick }; });
  const base = `${info.key.replace('.', '_')}_${String(tag).replace(/[^\w-]+/g, '-')}`;
  counters[base] = (counters[base] || 0) + 1;
  const name = `${base}_${counters[base]}.jpg`;
  await ev(() => { for (let i = 0; i < 30; i++) window.__TC3D.render(); }); // המצלמה מתיישבת (בלי לקדם את המשחק)
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(250);
  await ev(() => { window.__TC3D.render(); window.__TC3D.render(); });
  await page.screenshot({ path: path.join(SHOTS, name), type: 'jpeg', quality: 80 });
  await page.setViewportSize({ width: 192, height: 108 });
  await ev(([name, key]) => { const s = window.__rec.steps[key]; const a = window.__TC3D.api('missions').active(); if (s) s.shots.push({ file: name, t: Math.round((window.__TC3D.state().tick - s.start) / 60), objective: a ? a.objective : '' }); }, [name, info.key]);
  lastShotTick = info.tick;
  console.log('    [צילום] ' + name);
}
// אחרי פעולה / תחילת שיחה: 1.5 שנ' ו-4 שנ' (פריים לכל צעד — המצלמה הקרובה כמו אצל שחקן)
async function actionShots(tag) {
  await step(90, true); await shot(tag + '-1s5');
  await step(150, true); await shot(tag + '-4s');
}

// ---------- השחקן ----------
async function press(k, holdTicks = 0) {
  if (!holdTicks) return tap(k);
  await ev((k) => { window.__rec.action(k + ' (החזקה)'); window.__TC3D.input.hold(k); }, k);
  await step(holdTicks);
  await ev((k) => window.__TC3D.input.release(k), k);
}
const walkStates = {};
async function walk(t, stop, label, o = {}) {
  const key = label + ':' + Math.round(t.x / 4) + ',' + Math.round(t.z / 4);
  const r = await ev(([t, o]) => window.__bot.walk(t, o), [t, { stop, st: walkStates[key], max: 900, walkOnly: !!o.walkOnly }]);
  walkStates[key] = r.why === 'chunk' ? r.st : undefined;
  if (r.why === 'stuck') {
    const s = await st();
    const msg = `תקוע ברגל ב-(${Math.round(s.p.x)},${Math.round(s.p.z)}), ${Math.round(Math.hypot(t.x - s.p.x, t.z - s.p.z))} מ' מהיעד (${Math.round(t.x)},${Math.round(t.z)})`;
    console.log('    ! ' + msg);
    await shot('stuck-foot');
    await ev(([t, p]) => { const c = window.__rec.cur; c.stuck.push({ kind: 'ברגל', x: Math.round(p.x), z: Math.round(p.z), target: [Math.round(t.x), Math.round(t.z)] }); c.teleports.push({ why: 'תקוע ברגל', x: Math.round(t.x), z: Math.round(t.z) }); window.__TC3D.api('player').teleport(t.x, t.z, p.h || 0); window.__rec.lastPos = null; window.__rec.step(10); }, [t, s.p]);
  }
  return r;
}
async function exitCar() {
  if (!(await st()).vid) return true;
  await tap('use');
  for (let k = 0; k < 8 && (await st()).vid; k++) await step(30);
  await step(90);
  return !(await st()).vid;
}
async function enterVehicle(vid) {
  if ((await st()).vid === vid) return true;
  if (!(await exitCar())) return false;
  for (let k = 0; k < 12; k++) {
    const i = await ev((vid) => { const T = window.__TC3D, V = T.api('vehicles'), p = T.api('player').position(); const v = V.get(vid); if (!v) return null; const d = (V.doors ? V.doors(vid) : []).find((x) => x.role === 'driver'); return { door: d ? { x: d.x, z: d.z } : { x: v.x - Math.cos(v.heading) * 1.8, z: v.z - Math.sin(v.heading) * 1.8 }, d: Math.hypot(v.x - p.x, v.z - p.z) }; }, vid);
    if (!i) return false;
    if (i.d > 4.5) {
      const r = await walk(i.door, 1.2, 'door');
      if ((await st()).tick - lastShotTick >= SHOT_EVERY) await shot('walk');
      if (r.why === 'chunk') continue;
    }
    await tap('use');
    await step(200);
    if ((await st()).vid === vid) return true;
  }
  await note('E ליד הרכב לא הכניס אליו — נכנסנו בכוח (' + vid + ')');
  await ev((vid) => { window.__TC3D.api('player').enter(vid, true); window.__rec.step(30); }, vid);
  return (await st()).vid === vid;
}
const driveStates = {};
async function driveTo(t, o = {}) {
  const s = await st();
  const key = (o.id || '') + ':' + Math.round(t.x) + ',' + Math.round(t.z);
  let d = o.id && driveStates[key];
  if (!d) {
    const pts = o.pts || (s.boat ? await ev(([a, b]) => window.__bot.waterPath(a, b), [s.p, t]) : roadPath({ x: s.p.x, z: s.p.z }, t));
    d = { pts, st: null };
  }
  const left = Math.max(30, SHOT_EVERY - (s.tick - lastShotTick));
  const r = await ev(([pts, o]) => window.__bot.drive(pts, o), [d.pts, { ...o, pts: undefined, st: d.st, max: Math.min(o.max || left, left) }]);
  d.st = r.st;
  if (o.id) driveStates[key] = r.why === 'chunk' ? d : undefined;
  return r;
}

// הולך / נוסע אל נקודה מחוץ למשימה (אל סמן ההתחלה)
async function goTo(t, radius) {
  const t0 = Date.now();
  while (Date.now() - t0 < 4 * 60 * 1000 && !timeUp()) {
    const s = await st();
    const d = Math.hypot(t.x - s.p.x, t.z - s.p.z);
    if (d <= radius) return true;
    if (s.vid) {
      const r = await driveTo(t, { id: 'start', stopShort: 6, slowEnd: true });
      if (s.tick - lastShotTick >= SHOT_EVERY || r.why === 'chunk') await shot('drive');
      if (r.why === 'end') { await step(60); return true; }
    } else {
      if (d > 150) { const car = await ev((p) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 120, (o) => o.driver !== 'ai' && o.kind !== 'boat'), s.p); if (car && (await enterVehicle(car))) continue; }
      await walk(t, radius - 1, 'start');
      if ((await st()).tick - lastShotTick >= SHOT_EVERY) await shot('walk');
    }
  }
  return false;
}

async function playStep(id) {
  // פעולה אחת של השחקן לפי מה שעל המסך; מחזיר false כשאין משימה
  const s = await st();
  const a = s.a;
  if (!a || a.id !== id) return false;
  const obj = a.objective || '';
  const tg = a.target;
  const periodic = async (tag) => { if ((await st()).tick - lastShotTick >= SHOT_EVERY) await shot(tag); };

  if (a.intro) { await step(60); await periodic('intro'); return true; }
  if (/^F — החזק/.test(obj)) {
    await ev(() => { window.__rec.action('F (החזקה)'); window.__TC3D.input.hold('action'); });
    await actionShots('hold');
    for (let k = 0; k < 20 && /החזק|%/.test(((await st()).a || {}).objective || ''); k++) await step(30);
    await ev(() => window.__TC3D.input.release('action'));
    await step(10);
    return true;
  }
  if (/^F — /.test(obj)) {
    await shot('before-F');
    await press('action', HOLD ? 60 : 0);
    await actionShots(a.phase || 'F');
    const b = (await st()).a;
    if (b && b.objective === obj && /^F — /.test(b.objective)) { await note(`לחיצה על F לא עשתה כלום: "${obj}"`); await step(120); }
    return true;
  }
  if (/^E — /.test(obj) && !a.need) { await tap('use'); await step(90); return true; }
  if (a.need === 'foot' || a.need === 'exit') { await exitCar(); return true; }
  if (a.need === 'role' || a.need === 'vehicle' || a.needVid) {
    const vid = a.needVid || (await ev((t) => { const V = window.__TC3D.api('vehicles'), p = t || window.__TC3D.api('player').position(); return V.nearest(p.x, p.z, t ? 8 : 40); }, tg));
    if (vid) { await enterVehicle(vid); return true; }
    await note(`נדרש רכב (${a.need}) ואין רכב בסביבה: "${obj}"`);
    await step(300);
    return true;
  }
  if (a.type === 'talk') { await step(60); await periodic('talk'); return true; }
  if (a.type === 'wait_time' && !tg) {
    await step(120);
    if (/G — /.test(obj)) await tap('mission');
    await step(60);
    await periodic('wait');
    return true;
  }
  if (/^G — /.test(obj)) { await tap('mission'); await step(60); return true; }

  if (a.type === 'stunt' && tg && Number.isFinite(tg.heading) && s.vid) {
    const h = tg.heading, fx = Math.sin(h), fz = -Math.cos(h);
    if (/G — לנקודת התנופה/.test(obj)) { await tap('mission'); await step(90); await shot('runup'); }
    const p = (await st()).p;
    await ev(() => window.__TC3D.input.hold('boost'));
    const pts = [[p.x, p.z], [tg.x, tg.z], [tg.x + fx * 120, tg.z + fz * 120]];
    // צילום באוויר / ליד הרמפה
    await ev(([pts]) => window.__bot.drive(pts, { speed: 45, race: true, max: 60 * 3 }), [pts]);
    await shot('jump');
    await ev(([pts]) => window.__bot.drive(pts, { speed: 45, race: true, max: 60 * 8 }), [pts]);
    await ev(() => { window.__TC3D.input.release('boost'); window.__bot.off(); });
    await step(150);
    await shot('landed');
    return true;
  }

  if (a.type === 'chase' && !tg) {
    // בריחה בלי יעד: נוסעים רחוק ומהר
    if (!s.vid) { const car = await ev((p) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 80, (o) => o.driver !== 'ai'), s.p); if (car) await enterVehicle(car); else await step(120); return true; }
    if (!playStep.flee || Math.hypot(playStep.flee.x - s.p.x, playStep.flee.z - s.p.z) < 80) {
      const k = (playStep.fleeK = (playStep.fleeK || 0) + 1);
      const q = net.nearest(Math.max(300, Math.min(3700, s.p.x + Math.cos(k * 2.3) * 900)), Math.max(300, Math.min(3700, s.p.z + Math.sin(k * 2.3) * 900)), { maxDist: 500 });
      playStep.flee = q ? { x: q.x, z: q.z } : { x: 2000, z: 2000 };
    }
    await driveTo(playStep.flee, { id: 'flee', speed: 22, race: true, chase: true });
    await periodic('flee');
    return true;
  }

  if (tg) {
    const d = Math.hypot(tg.x - s.p.x, tg.z - s.p.z);
    if ((tg.radius || 10) <= 5) {
      const tv = await ev((t) => { const T = window.__TC3D, id = T.api('vehicles').nearest(t.x, t.z, 4); return id && id !== T.api('player').vehicle() ? id : null; }, tg);
      if (tv && /רכב|E\)/.test(obj)) {
        if (s.vid && d > 25) { await driveTo(tg, { id: 'car', stopShort: 14, slowEnd: true }); return true; }
        await enterVehicle(tv);
        return true;
      }
    }
    if (!s.vid) {
      if (d > 150 && !/ברגל/.test(obj)) {
        const car = await ev((p) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 120, (o) => o.driver !== 'ai'), s.p);
        if (car && (await enterVehicle(car))) return true;
      }
      const stop = Math.max(0.5, Math.min((tg.radius || 3) * 0.6, 6));
      if (d <= stop) await step(60);
      else await walk({ x: tg.x, z: tg.z }, stop, a.stepId, { walkOnly: /בשקט/.test(obj) });
      await periodic('walk');
      return true;
    }
    // ברגל נדרש (חפץ / בדיקה) והשלב בלי need — יוצאים מהרכב כשמגיעים
    if (tg.radius <= 3 && d < 25) { await exitCar(); return true; }
    if (a.type === 'follow') {
      if (d < 55 && !/סע אל/.test(obj)) { await step(30); }
      else await driveTo(tg, { stopShort: /סע אל/.test(obj) ? 20 : 45, speed: d > 90 ? 22 : 14, max: 150 });
      await periodic('follow');
      return true;
    }
    const race = a.type === 'race' && a.phase === 'run';
    const chase = a.type === 'chase' && !/marina|מרינה/.test(obj);
    if (a.phase === 'count') { await step(60); return true; }
    if (d <= Math.min(6, (tg.radius || 10) * 0.5) && !race && !chase) {
      await ev(() => window.__bot.off());
      await step(45);
      if (a.type === 'collect') { await actionShots('winch'); await step(60); }
      await periodic(a.phase || a.type);
      return true;
    }
    const r = await driveTo(tg, {
      id: chase ? undefined : a.stepId + (a.phase || ''), stopShort: Math.min(4, (tg.radius || 10) * 0.3),
      slowEnd: a.type === 'deliver' || a.type === 'drive_to', speed: race || chase ? 30 : 19,
      race: race || chase, chase, max: chase ? 180 : undefined,
    });
    await periodic(s.boat ? 'boat' : 'drive');
    if (r.why === 'end') await step(60);
    return true;
  }
  await step(60);
  await periodic(a.type);
  return true;
}

const summaries = [];
async function playMission(id) {
  console.log(`— ${id}`);
  await ev((id) => { window.__rec.mission = id; window.__rec.sample(); }, id);
  let s = await st();
  const tStart = s.tick;
  const avail = () => ev((id) => window.__TC3D.api('missions').available().find((a) => a.id === id) || null, id);
  let av = await avail(), waited = 0;
  while (!av && waited < 60 * 120) { await step(120); waited += 120; av = await avail(); }
  if (!av) {
    await note('המשימה לא נפתחה אחרי 2 דק׳ — נוסף כסף והותחלה בכוח');
    await ev((id) => { const T = window.__TC3D; T.api('economy').add(2000, 'test'); window.__rec.step(120); }, id);
    av = await avail();
  } else await shot('waiting');
  if (av && av.x != null && !(STEP && id === FROM)) await goTo({ x: av.x, z: av.z }, 20);
  if (STEP && id === FROM) await ev(([id, k]) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); T.api('missions').start(id, { force: true, from: k }); T.step(5); const a = T.api('missions').active(); const vid = P.vehicle(); if (a && a.target && vid) { V.teleport(vid, { x: a.target.x + 30, z: a.target.z, heading: 0 }); T.step(30); } window.__rec.lastPos = null; }, [id, STEP]);
  else { await tap('mission'); await step(10); }
  if (((await st()).a || {}).id !== id) {
    await note('G לא התחיל את המשימה — הותחלה בכוח');
    await ev((id) => { window.__TC3D.api('missions').start(id, { force: true }); window.__rec.step(10); }, id);
  }
  let lastKey = '', lastStep = '', stepReal = Date.now(), stepTick = 0, lastPk = '', fails = 0, forced = 0, guard = 0;
  while (guard++ < 3000) {
    if (timeUp()) {
      await note(`נגמרה תקרת הזמן (${MAX_MIN} דק') — ההמשך לא נבדק`);
      await ev(() => window.__bot.off());
      await shot('time-up');
      return { id, secs: Math.round(((await st()).tick - tStart) / 60), fails, forcedSteps: forced, partial: true };
    }
    s = await st();
    if (!s.a) {
      if (s.retry === id) {
        fails++;
        console.log(`    ✗ ${id} נכשלה (${fails})`);
        await step(90);
        await shot('failed');
        if (fails < 2) { await tap('mission'); await step(120); if ((await st()).a) continue; }
        await note('נכשלה פעמיים / לא חזרה מ"נסה שוב" — נכפתה');
        await ev((id) => { const M = window.__TC3D.api('missions'); M.start(id, { force: true }); M.complete(); window.__rec.step(30); }, id);
        forced++;
      }
      break;
    }
    if (s.a.id !== id) { await note('משימה אחרת פעילה: ' + s.a.id); break; }
    const a = s.a;
    const k = [a.stepId, a.phase || '', a.need || '', a.intro ? 'intro' : ''].join('|');
    if (k !== lastKey) {
      console.log(`    ${String(Math.round((s.tick - tStart) / 60)).padStart(4)} שנ׳ · ${a.stepId} ${a.type}${a.phase ? '/' + a.phase : ''}${a.need ? ' need=' + a.need : ''} — "${a.objective}"`);
      const newStep = a.stepId !== lastStep;
      lastKey = k;
      await step(newStep ? 30 : 6, true);
      const tag = a.intro ? 'intro' : a.phase || a.need || a.type;
      if (newStep) { lastStep = a.stepId; stepReal = Date.now(); stepTick = s.tick; await writeReport(); }
      await shot(newStep ? 'start-' + tag : tag);
      // שיחה (שמתחילה לבד) — גם אחרי 1.5 ו-4 שנ'
      if (a.type === 'talk' && !a.intro && !/^F — /.test(a.objective) && lastPk !== a.stepId) { lastPk = a.stepId; await actionShots('talk'); }
      continue;
    }
    if (Date.now() - stepReal > STEP_REAL_MS || s.tick - stepTick > STEP_GAME_S * 60) {
      await note(`השלב תקוע (${Math.round((s.tick - stepTick) / 60)} שנ' משחק, ${Math.round((Date.now() - stepReal) / 1000)} שנ' אמת) — נכפה. מטרה: "${a.objective}"`);
      await shot('forced');
      await ev(() => { window.__bot.off(); window.__rec.cur.forced = true; const M = window.__TC3D.api('missions'); if (window.__TC3D.api('missions').active().intro) M.advance(); else M.trigger('force'); window.__rec.step(30); });
      forced++;
      stepReal = Date.now(); stepTick = s.tick; lastKey = '';
      continue;
    }
    try { await playStep(id); }
    catch (e) { await note('חריגה בבוט: ' + e.message.split('\n')[0]); await step(120); }
  }
  await ev(() => window.__bot.off());
  await step(90, true);
  await shot('done');
  // אם המשימה עדיין פעילה (חריגה) — כופים
  if ((await st()).a) { await ev(() => { window.__TC3D.api('missions').complete(); window.__rec.step(30); }); forced++; await note('המשימה לא הסתיימה — נכפתה'); }
  const secs = Math.round(((await st()).tick - tStart) / 60);
  return { id, secs, fails, forcedSteps: forced };
}

function writeReport(extra = {}) {
  return ev(() => ({ steps: window.__rec.order.map((k) => window.__rec.steps[k]) })).then(({ steps }) => {
    const sec = (t) => Math.round(t / 6) / 10;
    const out = steps.map((s) => ({
      id: s.key, mission: s.mission, type: s.type, objective: s.objectives[0] || '', objectives: s.objectives, phases: s.phases,
      gameSec: sec(s.ticks), driveM: Math.round(s.driveM), walkM: Math.round(s.walkM), deadSec: sec(s.deadTicks),
      arrivedSec: s.arrived == null ? null : sec(s.arrived - s.start),
      lines: s.lines.map((l) => ({ id: l.id, who: l.who, channel: l.channel, text: l.text, startSec: sec(l.start - s.start), endSec: l.end == null ? null : sec(l.end - s.start), endedAfterArrival: s.arrived != null && (l.end == null || l.end > s.arrived) })),
      // חיובי — הדיבור נמשך אחרי ההגעה (שניות); שלילי — נגמר לפניה
      speechAfterArrivalSec: s.arrived != null && s.lines.some((l) => l.channel !== 'msg') ? sec(Math.max(...s.lines.filter((l) => l.channel !== 'msg').map((l) => l.end ?? s.start + s.ticks)) - s.arrived) : null,
      actions: s.actions, fails: s.fails, stuck: s.stuck, teleports: s.teleports, notes: s.notes, forced: s.forced, shots: s.shots,
    }));
    const missions = summaries.map((m) => {
      const mine = out.filter((s) => s.mission === m.id);
      const sum = (f) => Math.round(mine.reduce((x, s) => x + f(s), 0));
      return { ...m, deadSec: sum((s) => s.deadSec), driveM: sum((s) => s.driveM), walkM: sum((s) => s.walkM), lines: sum((s) => s.lines.length), stuck: sum((s) => s.stuck.length), teleports: sum((s) => s.teleports.length),
        summary: `${m.id}: ${m.secs} שנ' · מת ${sum((s) => s.deadSec)} שנ' · נסיעה ${sum((s) => s.driveM)} מ' · ברגל ${sum((s) => s.walkM)} מ' · שורות ${sum((s) => s.lines.length)} · כישלונות ${m.fails} · כפויים ${m.forcedSteps} · תקיעות ${sum((s) => s.stuck.length)}` };
    });
    fs.writeFileSync(path.join(SHOTS, 'report.json'), JSON.stringify({ from: FROM, upto: UPTO, ...extra, missions, steps: out }, null, 1));
    return missions;
  });
}

// הדילוג (complete) משאיר בתור את כל שיחות הסיום של המשימות שדולגו — מריצים אותן עד הסוף לפני שמתחילים למדוד,
// אחרת הן מתנגנות על המשימה הראשונה ומזייפות את המדידה
async function drainSkipped() {
  for (let k = 0; k < 400; k++) {
    const busy = await ev(() => { const T = window.__TC3D; T.step(120); return T.state().missions.comms > 0 || T.api('audio').speaking(); });
    if (!busy) break;
  }
  await ev(() => { const R = window.__rec; R.order.length = 0; R.steps = {}; R.cur = null; R.lastPos = null; R.lastTick = null; R.voices.clear(); R.seq = (window.__TC3D.events(1)[0] || { seq: 0 }).seq; });
}

// משימות המוסך והבית נכנסות לרצף אחרי הפרקים האלה והבאה בתור מחכה להן; כאן הן מדולגות (הן נבדקות ב-sequence.mjs וב-real_actions.mjs)
const SIDE_AFTER = { m05: 'h1', m10: 'g2', m15: 'g3', m19: 'h2', m20: 'g4' };
const skipMission = (id) => ev((id) => { const M = window.__TC3D.api('missions'); if (M.isDone(id)) return; M.start(id, { force: true }); window.__TC3D.step(5); M.complete(); window.__TC3D.step(5); }, id);
const order = Array.from({ length: 30 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'));
try {
  await step(60);
  for (const id of order) {
    if (id < FROM) { await skipMission(id); if (SIDE_AFTER[id]) await skipMission(SIDE_AFTER[id]); continue; }
    if (id === FROM) {
      // נקודת פתיחה: ברכב ליד המוסך, ואחרי שהשיחות מהדילוג נגמרו
      const g = await ev(() => window.__TC3D.api('world').poi('garage_turbo'));
      const q = g && net.nearest(g.x, g.z, { maxDist: 200 });
      await ev((q) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); if (q) { let vid = P.vehicle(); if (!vid) { vid = V.spawn('sedan', { x: q.x, z: q.z, heading: q.heading || 0 }); T.step(2); P.enter(vid, true); T.step(30); } V.teleport(vid, { x: q.x, z: q.z, heading: q.heading || 0 }); } window.__rec.mission = 'skip'; T.step(60); window.__rec.order.length = 0; window.__rec.steps = {}; window.__rec.cur = null; window.__rec.lastPos = null; }, q ? { x: q.x, z: q.z, heading: q.heading || 0 } : null);
    }
    if (id === FROM) await drainSkipped();
    const r = await playMission(id);
    summaries.push(r);
    const ms = await writeReport();
    console.log('סיכום ' + ms[ms.length - 1].summary + (r.partial ? ' · חלקי' : ''));
    if (id === UPTO) break;
    if (timeUp()) break;
    if (SIDE_AFTER[id]) await skipMission(SIDE_AFTER[id]);
  }
} catch (e) {
  console.error(e);
  summaries.push({ id: 'crash', secs: 0, fails: 0, forcedSteps: 0, error: e.message });
}
const notTested = order.filter((id) => id >= FROM && id <= UPTO && !summaries.some((m) => m.id === id));
if (notTested.length) console.log('לא נבדק: ' + notTested.join(', '));
const se = await ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; '))).catch(() => []);
const missions = await writeReport({ systemErrors: se, consoleErrors: errors.slice(0, 20), notTested }).catch(() => []);
console.log('\n' + missions.map((m) => 'סיכום ' + m.summary).join('\n'));
console.log('שגיאות מערכת: ' + (se.join(' | ') || 'אין') + ' · שגיאות קונסול: ' + errors.length);
console.log('דוח: ' + path.join(SHOTS, 'report.json'));
await browser.close();
await server.close?.();
process.exit(0);
