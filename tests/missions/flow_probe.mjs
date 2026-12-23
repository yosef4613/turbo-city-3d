#!/usr/bin/env node
// בדיקת זרימה של משימות הסיפור ברמת המנוע (מכונה 68). הבוט = playthrough_ch46 (נוהג באמת במקשים), ומעליו מקליט בתוך הדף
// שדוגם כל 5 צעדים: אירועים, שליטה, מצלמה, מסך מושחר, דמויות, מטרה. משחק משימה אחת (--m=m08) ואת הפתיחה של הבאה.
// משכי הדיבור: נמדדים מההקלטות עצמן (ffprobe) ומוזרקים ל-audio.say, כי בענן אין AudioContext והמשחק היה מנחש לפי אורך הטקסט.
// שימוש: TC3D_DIST=… node tests/missions/flow_probe.mjs --no-build --m=m03 [--out=dir]
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT, loadWorld } from './world_node.mjs';
import { createRoadNet } from '../../src/systems/missions/roadnet.js';
import { analyze } from './flow_probe_analyze.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const MID = arg('m', 'm03');
const NEXT = 'm' + String(+MID.slice(1) + 1).padStart(2, '0');
const OUT = path.resolve(arg('out', path.join(os.tmpdir(), 'tc3d_flow')));
// פיצול לריצות קצרות: --s=K מתחיל משלב K (אינדקס מ-0), --e=K עוצר אחרי שלב K (בלי המשימה הבאה)
const STEP = +arg('s', '0'), END = +arg('e', '99'), FROM = MID;
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
fs.mkdirSync(OUT, { recursive: true });
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) process.exit(1);
}

// ---------- משכי ההקלטות ----------
async function durations() {
  const file = path.join(OUT, 'durations.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file));
  const R = path.join(ROOT, 'data/voices/');
  const { decodeVoice } = await import(R + 'decode.js');
  const idx = JSON.parse(fs.readFileSync(R + 'index.json'));
  const packs = {}, out = {}, tmp = path.join(OUT, `x${process.pid}.ogg`);
  for (const k of Object.keys(idx).filter((k) => /^m\d\d\./.test(k))) {
    const p = idx[k];
    packs[p] ??= (await import(R + p)).default;
    if (!packs[p][k]) continue;
    fs.writeFileSync(tmp, Buffer.from(decodeVoice(packs[p][k])));
    const d = parseFloat(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', tmp]).stdout);
    if (d) out[k] = Math.round((d + 0.05) * 100) / 100;
  }
  fs.rmSync(tmp, { force: true });
  fs.writeFileSync(file, JSON.stringify(out));
  return out;
}

const world = loadWorld();
const net = createRoadNet(world.roads);
function roadPath(a, b) {
  const r = net.route(a, b);
  const pts = r && r.length ? r.map((p) => (Array.isArray(p) ? p : [p.x, p.z])) : [[a.x, a.z]];
  pts.push([b.x, b.z]);
  return pts;
}

// ---------- המקליט (בתוך הדף) ----------
const REC = ([DUR, NPCS]) => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), U = T.api('ui'), R = T.api('render'), A = T.api('audio');
  const say = A.say.bind(A);
  A.say = (who, text, opts) => { const id = opts && opts.lineId; return say(who, text, id && DUR[id] ? { ...opts, duration: DUR[id] } : opts); };
  let N = null; try { N = T.api('npc'); } catch { /* */ }
  const rec = window.__rec = { samples: [], events: [], on: false };
  let seq = 0, tick = 0;
  const r1 = (v) => Math.round(v * 10) / 10;
  const step0 = T.step.bind(T);
  function sample(d) {
    tick += d;
    const evs = T.events(300).filter((e) => e.seq > seq);
    for (const e of evs) {
      seq = e.seq;
      if (!/^(mission|npc|audio:voice|player|ui:phone|story|vehicle:(spawned|despawned))/.test(e.type)) continue;
      const q = e.payload || {};
      const o = { tick, type: e.type, p: JSON.parse(JSON.stringify(q, (k, v) => (k === 'path' || k === 'route' ? undefined : v))) };
      if (e.type === 'vehicle:spawned') { const v = T.api('vehicles').get(q.vid); if (v) { const c = R.camera().position; o.p.camD = r1(Math.hypot(v.x - c.x, v.z - c.z)); o.p.vtype = v.type; } }
      rec.events.push(o);
    }
    if (!rec.on) return;
    const p = P.position(), c = R.camera().position, a = M.active();
    const npcs = {};
    if (N && N.get) for (const id of NPCS) { const g = N.get(id); if (g) npcs[id] = [r1(g.x), r1(g.z)]; }
    const fwd = R.camera().getWorldDirection(c.clone());
    rec.samples.push({
      tick, x: r1(p.x), z: r1(p.z), v: r1(Math.abs(p.speed || 0)), vid: P.vehicle() || null, ctl: P.controlEnabled ? !!P.controlEnabled() : true,
      cam: [r1(c.x), r1(c.y), r1(c.z)], fwd: [fwd.x, fwd.z], fade: U.faded ? !!U.faded() : false, npcs, tp: window.__botTp || 0, walk: !!window.__botWalk,
      a: a ? { id: a.id, step: a.stepId, type: a.type, obj: a.objective, tg: a.target ? [Math.round(a.target.x), Math.round(a.target.z), a.target.radius] : null, intro: !!a.intro, need: a.need || null, phase: a.phase || null } : null,
      next: a ? null : ((M.storyNext() || {}).text || null), conv: N && N.conversing ? !!N.conversing() : false,
    });
  }
  T.step = (n = 1) => { let out; for (let k = 0; k < n; k += 5) { const d = Math.min(5, n - k); out = step0(d); sample(d); } return out; };
};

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
        if (other) { off(); window.__botTp = (window.__botTp||0)+1; P.exit(); T.step(60); const o = V.get(other); if (o) { P.teleport(o.x + 2.5, o.z, 0); T.step(3); P.enter(other); T.step(60); } return { why: 'swap', ticks, s, total, maxK, unstuck, trail, swapped: other, dmg: Math.round((v.damage || 0) * 100) }; }
      }
      if (revs >= 3) { const q = at(s + 12), q2 = at(s + 16); window.__botTp = (window.__botTp||0)+1; V.teleport(vid, { x: q[0], z: q[1], heading: Math.atan2(q2[0] - q[0], -(q2[1] - q[1])) }); revs = 0; unstuck++; T.step(2); }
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


const DUR = await durations();
const chars = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/characters.json'))).characters.map((c) => c.id).filter((c) => c !== 'yosef');
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(server.url + '?test&rstill&crew');
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
await page.addScriptTag({ content: BOT });
await page.evaluate(REC, [DUR, chars]);

const ev = (fn, a) => page.evaluate(fn, a);
const st = () => ev(() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
  const p = P.position(), vid = P.vehicle(), v = vid ? V.get(vid) : null;
  const S = T.state();
  return { tick: S.tick, tod: S.tod, a: M.active(), avail: M.available(), p: { x: p.x, z: p.z, h: p.heading }, vid, vtype: v ? v.type : null, money: T.api('economy').money(), retry: S.missions.retry, done: S.missions.done, ui: S.ui, comms: S.missions.comms };
});
const step = (n) => ev((n) => { window.__TC3D.step(n); }, n);
let seq = 0;
const evlog = [];
async function pullEvents() {
  const evs = await ev((s) => window.__TC3D.events(300).filter((e) => e.seq > s).map((e) => ({ seq: e.seq, type: e.type, p: e.payload })), seq);
  for (const e of evs) { seq = Math.max(seq, e.seq); evlog.push(e); }
  return evs;
}
const shot = async () => {};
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
  await ev((vid) => { window.__botTp = (window.__botTp||0)+1; window.__TC3D.api('player').enter(vid); }, vid);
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
  await ev(() => { window.__botWalk = true; });
  for (let k = 0; k < n; k += 60) await step(Math.min(60, n - k));
  await ev((t) => { window.__botWalk = false; window.__botTp = (window.__botTp||0)+1; window.__TC3D.api('player').teleport(t.x, t.z, 0); }, t);
  await step(10);
  return d;
}
async function driveTo(t, o = {}) {
  const s = await st();
  const pts = roadPath({ x: s.p.x, z: s.p.z }, t);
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

async function playMission(id, opts = {}) {
  let s = await st();
  // מחכים שתהיה זמינה (delay)
  let waited = 0;
  while (!s.avail.some((a) => a.id === id) && waited < 60 * 180) { await step(60); waited += 60; s = await st(); }
  const av = s.avail.find((a) => a.id === id);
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
  else await ev(() => window.__TC3D.input.tap('mission'));
  await step(5);
  s = await st();
  if (opts.startOnly) return !!(s.a && s.a.id === id);
  if (!s.a || s.a.id !== id) { ok(`${id}: G מתחיל`, false, JSON.stringify(s.a) + ' p=' + Math.round(s.p.x) + ',' + Math.round(s.p.z)); return false; }
  const seq0 = seq;
  const s0toasts = s.ui.toastsShown;
  let guard = 0, last = '', same = 0, fpress = 0;
  const seen = {};
  const realStart = Date.now();
  let lastMoney = s.money;
  while (guard++ < 1500) {
    s = await st();
    if (!s.a) break;
    if (Date.now() - realStart > 12 * 60 * 1000) { notes.push(`${id}: חריגה ממגבלת זמן אמת (12 דק׳) ב-${s.a.stepId}`); break; }
    if (s.a.id === MID && s.a.index > END) break;
    if (s.a.id !== id) { notes.push(`${id}: פעילה אחרת ${s.a.id}`); break; }
    const k = [s.a.stepId, s.a.phase, s.a.need, s.a.intro].join('|');
    if (k !== last && (seen[k] = (seen[k] || 0) + 1) > 6) { notes.push(`BOTFAIL ${id}/${s.a.stepId}: לולאה ${k} — נכפה שלב`); await ev(() => window.__TC3D.api('missions').trigger('force')); seen[k] = 0; continue; }
    if (k !== last) { log(`${((s.tick - t0) / 60).toFixed(0).padStart(4)} שנ׳ · ${s.a.stepId} ${s.a.type}${s.a.phase ? '/' + s.a.phase : ''}${s.a.need ? ' need=' + s.a.need : ''}${s.a.intro ? ' (פתיח)' : ''} — "${s.a.objective}"${s.a.target ? ` → ${Math.round(s.a.target.x)},${Math.round(s.a.target.z)} r${s.a.target.radius}` : ''}${s.ui.gps ? '' : ' [בלי GPS]'}`); last = k; same = 0; } else same++;
    if (same > (['chase', 'follow', 'race'].includes(s.a.type) ? 400 : 25)) { notes.push(`${id}: תקוע ב-${k}`); break; }
    const a = s.a;
    if (a.intro || a.type === 'talk') { await waitChange(60 * 90); continue; }
    if (a.need === 'role' || a.need === 'vehicle' || a.needVid) {
      const vid = a.needVid || (a.target && (await ev((t) => window.__TC3D.api('vehicles').nearest(t.x, t.z, 8), a.target)));
      if (vid) { await enterVehicle(vid); continue; }
    }
    if (a.need === 'foot' || a.need === 'exit') { await ev(() => window.__TC3D.input.tap('use')); await step(90); continue; }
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
    // שלב של F (שיחה/פעולה): לוחצים F, ואם זה לא עוזר — מחזיקים
    if (/^F — /.test(a.objective || '') && fpress < 6) { fpress++; await ev(() => window.__TC3D.input.tap('action')); await step(60); continue; }
    if ((a.type === 'install' || a.type === 'inspect' || a.type === 'collect' || a.phase) && !a.need && a.target && !s.vid && Math.hypot(a.target.x - s.p.x, a.target.z - s.p.z) < 4) {
      await ev(() => window.__TC3D.input.tap('action')); await ev(() => window.__TC3D.input.hold('action')); await step(180); await ev(() => window.__TC3D.input.release('action')); await step(30);
      if (++fpress > 24) { notes.push(`BOTFAIL ${id}/${a.stepId}: הבוט לא הצליח לבצע את הפעולה — נכפה`); await ev(() => window.__TC3D.api('missions').trigger('force')); fpress = 0; }
      continue;
    }
    // סירה: קו ישר במים (הבוט לא יודע לעקוף יבשה)
    if (a.target && s.vid && (await ev((v) => { const V = window.__TC3D.api('vehicles'); const sp = V.spec(V.get(v).type); return !!(sp && sp.kind === 'boat'); }, s.vid))) {
      const r = await ev(([pts]) => window.__bot.drive(pts, { speed: 16, stopShort: 6, max: 60 * 90 }), [[[s.p.x, s.p.z], [a.target.x, a.target.z]]]);
      log(`   שיט: ${Math.round(r.ticks / 60)} שנ׳ (${r.why}${r.unstuck ? ', חילוץ ×' + r.unstuck : ''})`);
      if (r.why === 'timeout' || r.unstuck) notes.push(`BOTFAIL ${id}/${a.stepId}: שיט — ${r.why} חילוץ ×${r.unstuck}`);
      await step(30);
      continue;
    }
    if (a.target) {
      const tg = a.target;
      // היעד הוא רכב (רדיוס קטן — "קח את הגרר"): נוסעים עד לידו ונכנסים אליו
      if ((tg.radius || 10) <= 5 && !a.phase) {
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
      const r = await driveTo({ x: tg.x, z: tg.z }, { stopShort: (tg.radius || 10) <= 3 ? 9 : Math.min(4, (tg.radius || 10) * 0.3), slowEnd: slow, speed: a.type === 'race' ? 30 : chase ? 30 : 19, race: (a.type === 'race' && a.phase === 'run') || chase, chase, max: chase ? 60 * 3 : 60 * 360 });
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


const save = async (extra) => {
  const rec = await ev(() => ({ samples: window.__rec.samples, events: window.__rec.events }));
  fs.writeFileSync(path.join(OUT, `${MID}.json`), JSON.stringify({ mid: MID, next: NEXT, notes, errors: errors.slice(0, 20), ...extra, ...rec }));
};
try {
  await step(60);
  for (let i = 1; i < +MID.slice(1); i++) await ev((id) => { const M = window.__TC3D.api('missions'); M.start(id, { force: true }); window.__TC3D.step(5); M.complete(); window.__TC3D.step(5); }, 'm' + String(i).padStart(2, '0'));
  // מחכים שהדיבור של המשימות שנכפו יסתיים
  for (let k = 0; k < 400; k++) { await step(60); const s = await st(); if (!s.comms && k > 70) break; }
  const av = (await st()).avail.find((a) => a.id === MID);
  if (av && av.x != null) { const q = net.nearest(av.x - 30, av.z, { maxDist: 200 }); if (q) { av.x = q.x; av.z = q.z; } }
  await ev((av) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); let vid = P.vehicle(); const at = av && av.x != null ? av : P.position(); if (!vid) { vid = V.spawn('sedan', { x: at.x, z: at.z }); T.step(2); P.enter(vid); T.step(60); } if (av && av.x != null) { V.teleport(vid, { x: at.x, z: at.z, heading: Math.PI / 2 }); T.step(60); } }, av || null);
  await ev(() => { window.__rec.events.length = 0; window.__rec.on = true; });
  const r = await playMission(MID);
  if (!r && END === 99) await ev((id) => { const M = window.__TC3D.api('missions'); if (M.active()) M.complete(); }, MID);
  await save({ completed: !!r, partial: true });
  if (END !== 99) throw new Error('עצירה מתוכננת אחרי שלב ' + END);
  const r2 = await playMission(NEXT, { startOnly: true });
  // 30 שנ׳ ראשונות של הבאה, עומדים
  await step(60 * 30);
  await save({ completed: !!r, nextStarted: !!r2 });
} catch (e) {
  console.error(e);
  await save({ crashed: e.message });
}
console.log('הערות:\n  ' + notes.join('\n  '));
await browser.close();
await server.close?.();
console.log(JSON.stringify(analyze(path.join(OUT, `${MID}.json`)), null, 1));
process.exit(0);
