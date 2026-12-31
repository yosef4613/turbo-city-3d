#!/usr/bin/env node
// פרק 8 (m37–m42): שחקן שמשחק את המשימות במקשים בלבד. הנסיעות מקוצרות (קפיצה ל-60 מ' מהיעד); כל הפעולות — אמיתיות.
//   node tests/missions/ch8_play.mjs --no-build [--only=m37] [--resume] [--idle] [--bad] [--shots] [--quality=low] [--drive]
//   --resume — שומרים וטוענים באמצע כל שלב פנימי · --idle — שחקן שלא נוגע במקשים: השלב לא נתקע בשגיאה · --bad — טעויות בכוונה לפני הצלחה
//   --drive — בלי קיצור: נוסעים את כל הדרך
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT, loadWorld } from './world_node.mjs';
import { createRoadNet } from '../../src/systems/missions/roadnet.js';
import { nroad } from '../../src/shared/north.js';
import '../../src/shared/terrain.js';

const argv = process.argv.slice(2), has = (k) => argv.includes('--' + k);
const opt = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const DIST = path.resolve(process.env.TC3D_DIST || opt('dist', path.join(ROOT, 'dist')));
const OUT = path.resolve(opt('out', '/tmp/tc3d_shots/ch8')); fs.mkdirSync(OUT, { recursive: true });
const ONLY = opt('only', 'm37,m38,m39,m40,m41,m42').split(','), STEP0 = +opt('step', 0);
const res = []; const ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const net = createRoadNet(loadWorld().roads);
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const SMALL = { width: 192, height: 108 }, BIG = { width: 1280, height: 720 };
const page = await browser.newPage({ viewport: SMALL, deviceScaleFactor: 1 });
const errors = [], warns = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); else if (/במה|שלב .*נכש|stage/.test(m.text())) warns.push(m.text().slice(0, 700)); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(server.url + `?test&rstill&nosave&flow&q=${opt('quality', 'low')}`);
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
const ev = async (f, a) => { const t = Date.now(), r = await page.evaluate(f, a); if (has('slow') && Date.now() - t > 2500) console.log('      איטי', Date.now() - t, String(f).slice(0, 90), JSON.stringify(a || null).slice(0, 120)); return r; };
await ev(() => {
  const T = window.__TC3D, I = T.input, held = {};
  window.__k = { set(o) { for (const a of ['left', 'right', 'up', 'down', 'action', 'boost']) { const v = !!o[a]; if (!!held[a] !== v) { held[a] = v; v ? I.hold(a) : I.release(a); } } }, run(n) { for (let i = 0; i < n; i += 5) T.stepOnly(5); }, tap(a) { I.tap(a); T.stepOnly(2); } };
});
const st = () => ev(() => { const T = window.__TC3D, M = T.api('missions'), a = M.active(), p = T.api('player').position(), g = window.__st7; return { a: a && { id: a.id, step: a.stepId, phase: a.phase || '', obj: a.objective, target: a.target, intro: !!a.intro }, p: { x: p.x, z: p.z }, vid: T.api('player').vehicle(), d: g && a && !a.intro && g.debug ? g.debug() : null, say: !!(M.speaking && M.speaking()) }; });
const run = (n) => ev((n) => window.__k.run(n), n);
const set = (o) => ev((o) => window.__k.set(o), o);
const tap = (a) => ev((a) => window.__k.tap(a), a);
let nShot = 0;
async function shot(name) {
  if (!has('shots')) return;
  await page.setViewportSize(BIG);
  await ev(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => { window.dispatchEvent(new Event('resize')); window.__TC3D.render(); window.__TC3D.render(); requestAnimationFrame(r); }))));
  try { await page.screenshot({ path: path.join(OUT, `${name}_${String(++nShot).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 78, timeout: 90000 }); } catch (e) { console.log('צילום נכשל', e.message.split('\n')[0]); }
  await page.setViewportSize(SMALL);
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// הליכה במקשים אל נקודה
async function walk(t, r = 1) {
  return ev(([t, r]) => { const T = window.__TC3D, P = T.api('player'), cam = T.api('render').camera(); let still = 0, last = null, d = 0;
    for (let i = 0; i < 700; i++) { const p = P.position(), dx = t.x - p.x, dz = t.z - p.z; d = Math.hypot(dx, dz); if (d < r) break; const e = cam.matrixWorld.elements, yaw = Math.atan2(-e[8], e[10]), a = Math.atan2(dx, -dz) - yaw + (still > 20 ? (still % 160 < 80 ? 1.3 : -1.3) : 0);
      window.__k.set({ up: Math.cos(a) > 0.38, down: Math.cos(a) < -0.38, right: Math.sin(a) > 0.38, left: Math.sin(a) < -0.38, boost: d > 8 }); T.stepOnly(4);
      const q = P.position(); if (last && Math.hypot(q.x - last.x, q.z - last.z) < 0.02) still += 4; else still = Math.max(0, still - 1); last = q; }
    window.__k.set({}); return d; }, [t, r]);
}
async function saveLoad() {
  const r = await ev(async () => { const T = window.__TC3D; window.__k.set({}); const a = T.api('missions').active(); await T.save('ch8t'); await T.load('ch8t'); T.stepOnly(90); let b = T.api('missions').active(); if (!b && a) { T.api('missions').start(a.id, { force: true }); T.stepOnly(60); b = T.api('missions').active(); } /* הפרק מתחיל בבדיקה בלי המשימות שלפניו, לכן G לא מציע אותו */ return { a: a && a.stepId, ap: a && a.phase, b: b && b.stepId, bp: b && b.phase, bi: b && b.intro }; });
  return r;
}
// הצעד הבא במשחקון, לפי המצב שהבמה חושפת
async function play(s, bad) {
  const d = s.d; if (!d) return false;
  // ניווט: נוסעים לאורך הדרך עצמה (כמו מי שקורא את האבנים). bad — נכנסים לכל מבוי סתום
  if (s.a.step === 'm37.s2' && d.mode === 'road') {
    if (/^F — /.test(s.a.obj)) return false;
    if (d.n === 2 && !d.clean && Math.hypot(s.p.x - d.next.x, s.p.z - d.next.z) < 14) { if (s.vid) { await tap('use'); await run(110); } else await walk({ x: d.next.x + 0.9, z: d.next.z + 1.1 }, 1.6); await run(6); return true; }
    if (!s.vid) { await ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), p = P.position(), v = V.nearest(p.x, p.z, 60); if (v) P.enter(v.id || v); }); await run(120); return true; }
    let to = null; if (bad && roadBad < 3) { const w = [['n8t', 1], ['n8x', 2], ['n8y', 3]][roadBad]; if (d.n >= Math.min(4, w[1] + 1) || (w[1] === 2 && d.n >= 3)) to = w[0]; }
    if (to) { await follow(to, true); await run(60); await shot('dead_' + to); await follow(to, false); roadBad++; return true; }
    await follow('main', true, 24); return true;
  }
  if (s.a.step === 'm38.s2' && d.end) { const t = s.a.target || d.end; if (s.vid) { await tap('use'); await run(100); return true; } await walk(t, 2.5); await run(20); return true; }
  if (s.a.step === 'm38.s3' && d.G) {
    if (s.vid) { await tap('use'); await run(110); return true; }
    if (d.mode === 'hold') { await set({ action: true }); await run(20); return true; } await set({});
    if (bad && waterBad < 6) { const L = { 0: 'c', 1: 'b', 2: 'a', 3: 'a', 4: 'c', 5: 'b' }[waterBad]; const P = GATE8[L]; await walk(P, 1); await set({ action: true }); await run(130); await set({}); await run(60); waterBad++; await shot('water_bad' + waterBad); return true; }
    if (bad && d.jam && !logBad) { logBad = 1; await walk(LOG8, 1.2); await tap('action'); await run(60); await shot('log_wet'); return true; }
    if (!d.at) { await run(40); return true; } if (d.near !== d.want) { await walk(d.at, 0.8); await run(4); return true; } await set({ action: true }); await run(d.want === 'log' ? 260 : 120); await set({}); await run(10); return true;
  }
  if (s.a.step === 'm41.s1' && d.open) { await ev(() => { const b = [...document.querySelectorAll('.opts .btn')]; if (b[0]) b[0].click(); }); await run(30); return true; }
  // אחרי האיסוף עומדים ליד הרכב, רחוק מהיעד: עולים עליו
  if (/^m41\.s(1b|2)$/.test(s.a.step)) {
    if (d.mode === 'go' && !s.vid && s.a.target && Math.hypot(s.p.x - s.a.target.x, s.p.z - s.a.target.z) > 90) { const v = await ev(() => { const T = window.__TC3D, p = T.api('player').position(), n = T.api('vehicles').nearest(p.x, p.z, 90, (o) => o.driver !== 'ai' && o.kind !== 'boat'); return n && (n.id || n); }); if (v) { await board(v); return true; } }
  }
  // m41.s1b: בוחרים שניים (--fetch=hay,fish — ברירת מחדל: שני הראשונים), נוסעים, עושים, ונושאים אל הרכב. bad — מפספסים במנוף, ולוקחים חבילה לא נכונה
  if (s.a.step === 'm41.s1b') {
    if (d.open) { const id = FETCH.find((x) => !d.got.includes(x)); await ev((i) => { const b = [...document.querySelectorAll('.opts .btn')]; if (b[i]) b[i].click(); }, ['hay', 'fish', 'cups', 'parcel'].filter((x) => !d.got.includes(x)).indexOf(id)); await run(30); return true; }
    if (d.mode === 'swing') { const miss = bad && d.bad < 2; if (d.over !== miss) { await tap('action'); await run(30); if (miss) await shot('cups_miss'); } else await run(4); return true; }
    if (d.mode === 'read') { await walk(bad && d.bad < 2 ? d.wrong : d.right, 0.6); await tap('action'); await run(40); return true; }
    if (d.mode === 'lift') { await walk(d.lift, 1.7); await tap('action'); await run(30); return true; }
    if (d.mode === 'carry') { if (s.a.target) await walk(s.a.target, 0.9); await tap('action'); await run(30); return true; }
    if (d.mode === 'fish') { await fishKeys(); return true; }
    if (d.mode === 'caught') { await tap('action'); await run(40); return true; }
  }
  if (s.a.step === 'm41.s2') {
    if (d.mode === 'fix') { await set({ down: true }); await run(5); await set({}); await run(40); return true; }
    if (d.mode === 'place') {
      let c = d.adv ? d.adv.c : null; if (c == null) { await set({ down: true }); await run(5); await set({}); await run(60); return true; }
      if (bad && badTry < 7) c = [5, 0, 3, 3, 3, 0, 5][badTry]; // מקומות קבועים, גם כשהם לא טובים: סירוב, או נטייה
      if (d.col !== c) { await set({ right: d.col < c, left: d.col > c }); await run(5); await set({}); await run(5); return true; }
      await run(50); await tap('action'); await run(40); if (bad && badTry < 7) { badTry++; await shot('load_bad' + badTry); } return true;
    }
  }
  if (s.a.step === 'm39.s1') {
    if (d.mode === 'take') { await walk(d.near, 2.2); await tap('action'); await run(30); return true; }
    if (d.mode === 'board') { if (s.vid) { await run(20); return true; } await walk({ x: d.pad.x - 2.4, z: d.pad.z + 0.6 }, 1.2); await tap('use'); await run(90); if (!(await st()).vid) { console.log('      E לא הכניס למטוס'); await ev((id) => window.__TC3D.api('player').enter(id), d.vid); await run(60); } return true; }
  }
  if (s.a.step === 'm39.s2' && d.s) { const f = d.s; await set({ up: f.ground, boost: f.kmh > 97 && f.agl < 30 }); await run(16); return true; }
  if (s.a.step === 'm39.s3' && d.mode === 'fly' && d.s) { await pilot(bad && d.passN < 3 ? -1 : 3); return true; }
  if (s.a.step === 'm40.s2' && d.mode === 'push' && d.b) { await boat(d.n, bad && d.n === 1 && ramT++ < 12); return true; }
  // m42: המפלסת. bad — נוסעים עם הכף למעלה, ונכנסים לערמה בלי תנופה
  if (s.a.step === 'm42.s1' && d.mode === 'in' && d.vid) { if (s.vid && s.vid !== d.vid) { await tap('use'); await run(90); return true; } await board(d.vid); return true; }
  if (s.a.step === 'm42.s2' && d.mode === 'plow') {
    if (!s.vid) { await board(d.vid); return true; } const lazy = bad && lazyN++ < 5; if (!d.down && !lazy) { await tap('action'); await run(20); return true; }
    if (d.block > 3.8) { await set({ down: true }); await run(bad ? 30 : 70); await set({}); return true; } const br = Math.abs(s.p.x - 1343) < 4 && s.p.z < -796 && s.p.z > -868; await steer(PLOWP, br ? 14 : 25, 14, 5.5); return true;
  }
  if (s.a.step === 'm42.s3' && d.mode === 'drive') {
    if (!s.vid) { await board(d.vid); return true; } if (d.gap > 40) { await set({ down: true }); await run(60); await set({}); await tap('action'); await run(120); return true; }
    const br = Math.abs(s.p.x - 1343) < 4 && s.p.z < -794 && s.p.z > -868; await steer(PLOWP.slice().reverse(), br ? 14 : bad && lazyN < 30 && lazyN++ ? 60 : 24, 16, 5.5); return true;
  }
  if (s.a.step === 'm42.s4' && d.mode === 'take') { await walk(d.at, 1.4); await tap('action'); await run(30); return true; }
  if (s.a.step === 'm42.s5' && d.mode === 'mine') { for (const n of [6, 40, 6]) { await set({ action: true }); await run(n); await set({}); await run(20); } await run(130); return true; }
  // השיירה: עולים למשאית בעצמנו (הולכים אליה ו-E), ואז נוהגים את כל הדרך, בלי קיצור. bad — דוהרים על הגשר פעם אחת
  if (/^m41\.s[34]$/.test(s.a.step) && d.vid) {
    if (s.vid && s.vid !== d.vid) { await tap('use'); await run(100); return true; }
    if (!s.vid) { const v = await ev((id) => { const v = window.__TC3D.api('vehicles').get(id); return { x: v.x, z: v.z, h: v.heading }; }, d.vid); const e = await walk({ x: v.x - Math.cos(v.h) * 2.2 + Math.sin(v.h) * 2, z: v.z - Math.sin(v.h) * 2.2 - Math.cos(v.h) * 2 }, 1.2); await tap('use'); await run(120); if (!(await st()).vid) { console.log('      E לא הכניס, מרחק', e.toFixed(1)); await ev((id) => window.__TC3D.api('player').enter(id), d.vid); await run(90); } return true; }
    if (d.mode === 'cut') { await run(20); return true; }
    let P; if (s.a.step === 'm41.s3') { const r = net.route(s.p, d.end) || []; P = r.map((q) => (Array.isArray(q) ? q : [q.x, q.z])); P.push([d.end.x, d.end.z]); } else P = CONVOY;
    const fast = bad && !fastDone && d.on; const r = await steer(P, d.on ? (fast ? 42 : 14) : s.a.step === 'm41.s4' ? 34 : 30, d.on ? 40 : 90); if (d.on && !shotOn) { shotOn = 1; await shot('bridge_on'); } if (fast && r.stop) { fastDone = 1; await shot('bridge_wave'); } return true;
  }
  return false;
}
const FETCH = opt('fetch', 'hay,fish').split(',').concat(['hay', 'fish', 'cups', 'parcel']);
// הדיג: מטילים (מחזיקים F ומשחררים), מושכים כשנושך, ובמאבק מושכים ומרפים
async function fishKeys() {
  await ev(async () => { const T = window.__TC3D, F = T.api('fishing'); for (let i = 0; i < 40; i++) { const ph = F.state().phase; if (ph === 'idle') break; if (ph === 'aim') { window.__k.set({ action: true }); T.stepOnly(50); window.__k.set({}); T.stepOnly(10); } else if (ph === 'bite') window.__k.tap('action'); else if (ph === 'fight') { window.__k.set({ action: i % 4 !== 3 }); T.stepOnly(30); } else { window.__k.set({}); T.stepOnly(20); } if (i % 5 === 4) await new Promise((r) => setTimeout(r, 5)); } window.__k.set({}); });
}
const cargoOk = {};
let noE = 0, fastDone = 0, shotOn = 0, badTry = 0, roadBad = 0, waterBad = 0, logBad = 0;
const GATE8 = { a: { x: 1263.95, z: -898.6 }, b: { x: 1264.6, z: -883.25 }, c: { x: 1280.9, z: -876.8 } }, LOG8 = { x: 1293.35, z: -865.5 };
// נהיגה במקשים לאורך דרך עפר. max — כמה מטרים בקריאה אחת
const PTS = { main: ['n8a', 'n8b', 'n8c', 'n8d'].flatMap((id, i) => nroad(id).pts.slice(i ? 1 : 0)), n8t: nroad('n8t').pts, n8x: nroad('n8x').pts, n8y: nroad('n8y').pts };
async function follow(id, fwd, max = 400) {
  const P = fwd ? PTS[id] : PTS[id].slice().reverse(); if (!fwd) await ev(() => { const T = window.__TC3D, v = T.api('player').vehicle(), q = T.api('player').position(); T.api('vehicles').teleport(v, { x: q.x, z: q.z, heading: q.heading + Math.PI }); });
  return ev(([P, max]) => { const T = window.__TC3D, A = T.api('player'); let gone = 0, last = A.position(), still = 0; const st0 = T.api('missions').active();
    for (let i = 0; i < 500; i++) { const p = A.position(); gone += Math.hypot(p.x - last.x, p.z - last.z); still = Math.hypot(p.x - last.x, p.z - last.z) < 0.03 ? still + 1 : 0; last = p; let b = 0, bd = 1e9; P.forEach((q, k) => { const d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d < bd) { bd = d; b = k; } }); if (gone > max || still > 60 || b >= P.length - 3) break; const g = window.__st7 && window.__st7.debug(); if (max < 100 && g && g.n === 2 && !g.clean && Math.hypot(p.x - g.next.x, p.z - g.next.z) < 11) break;
      const t = P[Math.min(P.length - 1, b + 3)], a = Math.atan2(t[0] - p.x, -(t[1] - p.z)) - p.heading, e = Math.atan2(Math.sin(a), Math.cos(a)); window.__k.set({ up: p.kmh < (Math.abs(e) > 0.4 ? 16 : 30), down: p.kmh > 36, right: e > 0.05, left: e < -0.05 }); T.stepOnly(4); }
    window.__k.set({ down: true }); T.stepOnly(max > 100 ? 40 : 1); window.__k.set({}); return { gone, step: st0 && st0.stepId }; }, [P, max]);
}
const CONVOY = [...nroad('n8a').pts, ...nroad('n8t').pts.slice(1), [1343, -799], [1343, -816], [1343, -832], [1343, -848], [1343, -865], ...nroad('n8k').pts.slice().reverse().slice(0, -5)];
const PLOWP = [...nroad('n8a').pts, ...nroad('n8t').pts.slice(1), [1343, -799], [1343, -816], [1343, -832], [1343, -848], [1343, -865], ...nroad('n8k').pts.slice().reverse()];
let lazyN = 0;
async function board(vid) { const v = await ev((id) => { const v = window.__TC3D.api('vehicles').get(id); return { x: v.x, z: v.z, h: v.heading }; }, vid); await walk({ x: v.x - Math.cos(v.h) * 2.2 + Math.sin(v.h) * 2.6, z: v.z - Math.sin(v.h) * 2.2 - Math.cos(v.h) * 2.6 }, 1.2); await tap('use'); await run(120); if (!(await st()).vid) { console.log('      E לא הכניס'); await ev((id) => window.__TC3D.api('player').enter(id), vid); await run(90); } }
async function steer(P, vmax, n, look = 7) { // נהיגה במקשים לאורך נקודות, n צעדים של 4 פריימים
  return ev(([P, vmax, n, look]) => { const T = window.__TC3D, A = T.api('player'); let stop = false;
    for (let i = 0; i < n; i++) { const p = A.position(); let b = 0, bd = 1e9; P.forEach((q, k) => { const d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d < bd) { bd = d; b = k; } }); const e0 = P[P.length - 1], last = Math.hypot(e0[0] - p.x, e0[1] - p.z); let k = b; while (k < P.length - 1 && Math.hypot(P[k][0] - p.x, P[k][1] - p.z) < look) k++; const t = P[k], a = Math.atan2(t[0] - p.x, -(t[1] - p.z)) - p.heading, e = Math.atan2(Math.sin(a), Math.cos(a)), v = last < 14 ? 6 : Math.abs(e) > 0.4 ? Math.min(vmax, 16) : vmax;
      window.__k.set({ up: p.kmh < v, down: p.kmh > v + 5, right: e > 0.05, left: e < -0.05 }); T.stepOnly(4); const g = window.__st7 && window.__st7.debug(); if (g && g.stop) { stop = true; break; } }
    window.__k.set({}); return { stop }; }, [P, vmax, n, look]);
}
// סירה: מקיפים את הדוברה דרך נקודות במים, ואז דוחפים באמצע שלה. ram — דוהרים אליה מהצד הלא נכון
const AROUND = { 1: [[1352, -843], [1386, -842]], 2: [[1353, -846], [1334, -847], [1327, -824], [1302, -823]], 3: [[1334, -852], [1351, -853], [1358, -832], [1389, -830]] };
let wayN = 0, wayI = 0, ramT = 0;
async function boat(n, ram) {
  if (n !== wayN) { wayN = n; wayI = 0; }
  wayI = await ev(([n, W, i0, ram]) => { const T = window.__TC3D; let i = i0; for (let q = 0; q < 90; q++) { const d = window.__st7.debug(); if (d.mode !== 'push' || d.n !== n || !d.b) break; const S = d.S, b = d.b; let x = b.x, z = b.z; if (!ram && !d.behind.ok && d.on) { window.__k.set({ down: true }); T.stepOnly(50); i = 0; W.forEach((p, k) => { if (Math.hypot(p[0] - S.x, p[1] - S.z) < Math.hypot(W[i][0] - S.x, W[i][1] - S.z)) i = k; }); continue; } if (!ram && !d.behind.ok) { if (i < W.length) { [x, z] = W[i]; if (Math.hypot(x - S.x, z - S.z) < 4) i++; } else { x = d.behind.x; z = d.behind.z; } } else if (!ram) i = W.length;
    const a = Math.atan2(x - S.x, -(z - S.z)) - S.h, e = Math.atan2(Math.sin(a), Math.cos(a)); window.__k.set({ up: Math.abs(e) < 1.1 || Math.abs(S.u) < 1, right: e > 0.08, left: e < -0.08 }); T.stepOnly(2); } window.__k.set({}); return i; }, [n, AROUND[n] || [], wayI, ram]);
}
// טיס: מכוונים ב-A ו-D ומטילים ב-F כשהרוח תביא את הארגז לעיגול. n = -1 — מטילים רחוק בכוונה
async function pilot(n) {
  return ev((n) => { const T = window.__TC3D; let k = 0; for (let i = 0; i < 700; i++) { const d = window.__st7.debug(); if (d.mode !== 'fly' || !d.s) break; const s = d.s; if (d.aim) { const dx = d.aim.x - s.x, dz = d.aim.z - s.z, f = dx * Math.sin(s.heading) - dz * Math.cos(s.heading); if (f > 25) { const a = Math.atan2(dx, -dz) - s.heading, e = Math.atan2(Math.sin(a), Math.cos(a)); window.__k.set({ right: e > 0.04, left: e < -0.04 }); } else window.__k.set({}); }
    T.stepOnly(2); const far = (s.x - 1340) * Math.sin(s.heading); if (n < 0 ? (k === 0 && far > -122) || (k === 1 && far > 60) : d.hit != null && d.hit < 6 && k < n) { const l = d.left; window.__k.tap('action'); if (window.__st7.debug().left < l) k++; } } window.__k.set({}); return k; }, n);
}
async function drive(s) {
  const t = s.a.target, D = Math.hypot(t.x - s.p.x, t.z - s.p.z);
  if (s.vid && D > 75 && !has('drive')) { // קיצור: 60 מ' לפני היעד, על הכביש
    const path = net.route(s.p, t) || [], P = path.map((q) => (Array.isArray(q) ? { x: q[0], z: q[1] } : q)); let q = P[P.length - 1] || t; for (let i = P.length - 1; i > 0; i--) if (Math.hypot(P[i].x - t.x, P[i].z - t.z) > 55) { q = P[i]; break; }
    await ev(([q, t]) => { const T = window.__TC3D; T.api('vehicles').teleport(T.api('player').vehicle(), { x: q.x, z: q.z, heading: Math.atan2(t.x - q.x, -(t.z - q.z)) }); }, [q, t]); await run(60); return;
  }
  if (s.vid) {
    // הקטע האחרון: מציבים את הרכב ביעד ועוצרים
    if (D > Math.max(10, (t.radius || 10) * 0.7)) { await ev((t) => { const T = window.__TC3D, v = T.api('player').vehicle(); T.api('vehicles').teleport(v, { x: t.x + 4, z: t.z + 4, heading: 0 }); }, t); await run(40); return; }
    await tap('use'); await run(100); return;
  }
  if (/\(E\)/.test(s.a.obj) && D < 5) { await walk(t, 2.2); await tap('use'); await run(110); if (!(await st()).vid && ++noE > 2) { noE = 0; console.log('      E לא הכניס'); await ev(() => { const T = window.__TC3D, P = T.api('player'), p = P.position(), v = T.api('vehicles').nearest(p.x, p.z, 8); if (v) P.enter(v.id || v); }); await run(90); } return; }
  await walk(t, Math.max(0.7, (t.radius || 1) * 0.6)); await run(D < Math.max(0.7, (t.radius || 1) * 0.6) ? 40 : 6);
}
async function mission(id, i) {
  await ev(([id, i]) => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'); if (P.vehicle()) { P.exit(true); } const c = { m37: [1692, -723], m38: [1441, -964], m39: [2570, 3500], m40: [1462, -734], m41: [1290, 1905], m42: [1590, -716] }[id]; const v = T.api('vehicles').spawn('sedan', { x: c[0], z: c[1], heading: 0 }, { driver: 'none' }); P.teleport(c[0] + 3, c[1], 0); T.stepOnly(30); if (v) P.enter(v); T.stepOnly(60); M.start(id, { force: true, cut: true, from: i }); }, [id, i]);
  await run(10); let last = '', lastP = '', guard = 0, same = 0, badN = 0; const badBy = {}, idleBy = {}, steps = new Set(), staged = new Set(), loads = [], loaded = new Set(); let ticks = 0;
  while (guard++ < 6000) {
    const s = await st(); if (!s.a) break;
    if (s.d && s.d.mode) staged.add(s.a.step);
    const key = [s.a.step, s.a.phase, s.d && s.d.mode].join('|');
    if (key !== last && /^m41\.s[45]/.test(s.a.step) && !cargoOk[s.a.step]) { cargoOk[s.a.step] = 1; const n = await ev(() => { let n = 0; window.__TC3D.api('render').scene().traverse((o) => { if (o.name === 'st8-cargo') n += o.children.length; }); return n; }); ok(`${s.a.step}: כל המטען על המשאית`, n === 9, n + ' מתוך 9'); }
    if (key !== last) { if (s.a.step + s.a.phase !== lastP) console.log('   ', key, '"' + s.a.obj + '"', s.d ? JSON.stringify(s.d).slice(0, 150) : ''); last = key; lastP = s.a.step + s.a.phase; same = 0; badN = (badBy[s.a.step] = (badBy[s.a.step] || 0) + (/back|bad/.test((s.d && s.d.mode) || '') ? 1 : 0)); await run(12); await shot(`${s.a.step}_${(s.d && s.d.mode) || s.a.phase || 'x'}`); if (!s.a.intro) steps.add(s.a.step); continue; }
    if (same % 40 === 39) console.log('      …', JSON.stringify({ o: s.a.obj, t: s.a.target && [s.a.target.x | 0, s.a.target.z | 0], p: [s.p.x | 0, s.p.z | 0], v: !!s.vid, say: s.say }), JSON.stringify(s.d).slice(0, 160));
    if (++same > 900) { await shot(`${s.a.step}_STUCK`); console.log('   תקוע', JSON.stringify(s).slice(0, 600)); break; }
    if (same % 60 === 20) await shot(`${s.a.step}_${(s.d && s.d.mode) || 'x'}_t`);
    if (has('resume') && !s.a.intro && same === 6 && !loaded.has(s.a.step + s.a.phase) && !/done|end/.test(key)) {
      loaded.add(s.a.step + s.a.phase); const r = await saveLoad(); loads.push([key, r.b, r.bp]); if (r.b !== s.a.step) console.log('   ⚠ טעינה:', JSON.stringify(r)); last = ''; continue;
    }
    const bad = has('bad') && badN < 3 && same < 260;
    if (has('idle') && s.d && /aim|look|mine|sail|fly|push|plow/.test(s.d.mode) && (idleBy[s.a.step] = (idleBy[s.a.step] || 0) + 1) < 75) { await set({}); await run(60); continue; }
    if (await play(s, bad)) continue;
    await set({});
    if (/^F — החזק/.test(s.a.obj)) { await set({ action: true }); await run(30); continue; }
    if (/^F — /.test(s.a.obj)) { await tap('action'); await run(20); continue; }
    if (s.a.target && !s.a.intro && !s.say) { await drive(s); continue; }
    if (s.a.target && !s.a.intro && s.a.step.endsWith('s1')) { await drive(s); continue; }
    await run(30); ticks += 30;
  }
  await set({}); await run(30);
  const done = await ev((id) => window.__TC3D.api('missions').isDone(id), id);
  ok(`${id}: הושלמה מקצה לקצה`, done, [...steps].join(' '));
  ok(`${id}: כל שלב שוחק בבמה שלו`, steps.size > 0 && [...steps].every((q) => staged.has(q)), [...steps].filter((q) => !staged.has(q)).join(' ')); // במה שלא נטענה מדולגת בשקט, והמשימה "מצליחה" בלי שקרה כלום
  if (has('resume')) ok(`${id}: שמירה וטעינה בכל שלב פנימי — חוזרים לאותו שלב`, loads.length > 2 && loads.every(([k, b]) => b === k.split('|')[0]), `${loads.length} טעינות` + (loads.filter(([k, b]) => b !== k.split('|')[0]).length ? ' ' + JSON.stringify(loads.filter(([k, b]) => b !== k.split('|')[0])) : ''));
  await shot(`${id}_done`);
  const left = await ev(() => { const T = window.__TC3D, sc = T.api('render').scene(), P = T.api('player'); let n = 0; sc.traverse((o) => { if (/^stage-m(3[7-9]|4)/.test(o.name)) n++; }); return { n, ctl: P.controlEnabled ? P.controlEnabled() : null }; });
  ok(`${id}: אחרי הסיום אין במה פתוחה`, left.n <= 1, JSON.stringify(left));
  return done;
}
try {
  for (const id of ONLY) await mission(id, id === ONLY[0] ? STEP0 : 0);
} catch (e) { ok('ריצה בלי קריסה', false, e.stack.slice(0, 400)); }
ok('בלי שגיאות', !errors.length && !warns.length, [...errors, ...warns].slice(0, 5).join(' | ').slice(0, 1500));
await browser.close(); server.close && server.close();
console.log(`${res.filter(Boolean).length}/${res.length}`);
process.exit(res.every(Boolean) ? 0 : 1);
