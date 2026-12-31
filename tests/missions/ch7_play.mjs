#!/usr/bin/env node
// פרק 7 (m31–m36): שחקן שמשחק את שש המשימות במקשים בלבד. הנסיעות מקוצרות (קפיצה ל-60 מ' מהיעד); כל הפעולות — אמיתיות.
//   node tests/missions/ch7_play.mjs --no-build [--only=m31] [--resume] [--idle] [--bad] [--shots] [--quality=low] [--drive]
//   --resume — שומרים וטוענים באמצע כל שלב פנימי · --idle — שחקן שלא נוגע במקשים: השלב לא נתקע בשגיאה · --bad — טעויות בכוונה לפני הצלחה
//   --drive — בלי קיצור: נוסעים את כל הדרך
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT, loadWorld } from './world_node.mjs';
import { createRoadNet } from '../../src/systems/missions/roadnet.js';

const argv = process.argv.slice(2), has = (k) => argv.includes('--' + k);
const opt = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const DIST = path.resolve(process.env.TC3D_DIST || opt('dist', path.join(ROOT, 'dist')));
const OUT = path.resolve(opt('out', '/tmp/tc3d_shots/ch7')); fs.mkdirSync(OUT, { recursive: true });
const ONLY = opt('only', 'm31,m32,m33,m34,m35,m36').split(','), STEP0 = +opt('step', 0);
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
const ev = (f, a) => page.evaluate(f, a);
await ev(() => {
  const T = window.__TC3D, I = T.input, held = {};
  window.__k = { set(o) { for (const a of ['left', 'right', 'up', 'down', 'action', 'boost', 'handbrake']) { const v = !!o[a]; if (!!held[a] !== v) { held[a] = v; v ? I.hold(a) : I.release(a); } } }, run(n) { for (let i = 0; i < n; i += 5) T.stepOnly(5); }, tap(a) { I.tap(a); T.stepOnly(2); } };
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
  const r = await ev(async () => { const T = window.__TC3D; window.__k.set({}); const a = T.api('missions').active(); await T.save('ch7t'); await T.load('ch7t'); T.stepOnly(90); let b = T.api('missions').active(); if (!b) { T.input.tap('mission'); T.stepOnly(60); b = T.api('missions').active(); } return { a: a && a.stepId, ap: a && a.phase, b: b && b.stepId, bp: b && b.phase, bi: b && b.intro }; });
  return r;
}
// הצעד הבא במשחקון, לפי המצב שהבמה חושפת
let nScope = 0, far2 = false; const K_LONG = () => has('long'); // --long: ב-m35 בוחרים את הדרך הארוכה והשקטה
async function play(s, bad) {
  const d = s.d;
  if (s.a.step === 'm31.s2' && d && d.mode === 'aim') {
    const g = d.gates[d.n], nx = d.gates[d.n + 1], S = d.ship, D = Math.hypot(g.x - S.x, g.z - S.z);
    let to = Math.atan2(g.x - S.x, -(g.z - S.z)); if (nx && D < 45) to = Math.atan2(nx.x - S.x, -(nx.z - S.z));
    const want = bad ? { x: S.x + 90, z: S.z - 120 } : { x: S.x + Math.sin(to) * 120, z: S.z - Math.cos(to) * 120 }, dx = want.x - d.aim.x, dz = want.z - d.aim.z, h = d.camH, r = Math.cos(h) * dx + Math.sin(h) * dz, f = Math.sin(h) * dx - Math.cos(h) * dz;
    await set({ right: r > 6, left: r < -6, up: f > 6, down: f < -6 }); await run(6); return true;
  }
  if (s.a.step === 'm32.s2' && d && d.mode === 'look' && d.goal) { const x = d.goal.u - d.u, y = d.goal.v - d.v; await set({ right: x > 0.8, left: x < -0.8, up: y > 0.8, down: y < -0.8 }); await run(4); return true; }
  if (s.a.step === 'm32.s3' && d && d.mode === 'mine') {
    const i = d.mine.length, v = bad ? 1 - d.word[i] : d.word[i];
    await set({}); await run(6); await set({ action: true }); await run(v ? 32 : 8); await set({}); await run(4); return true;
  }
  if (d && d.b && (d.mode === 'sail' || d.mode === 'ready')) {
    const b = d.b, T = (r, f) => Math.atan2(r - b.r, f - b.f); let h = b.h, o = {};
    if (s.a.step === 'm33.s3') h = T(0, 1.75);
    else if (s.a.step === 'm33.s5') { h = T(0, 1.75); if (d.off && !bad) o.down = true; if (bad) o.up = true; }
    else if (s.a.step === 'm33.s6') h = bad ? T(0.6, 0.1) : Math.abs(b.r) > 0.1 && b.f < -0.2 ? T(-0.05, b.f + 0.45) : T(0, 1.6);
    const e = wrap(h - b.h); await set({ ...o, right: e > 0.06, left: e < -0.06 }); await run(3); return true;
  }
  // --- m34: סירה וכננת ---
  if (s.a.step === 'm34.s2' && d && d.mode === 'sail' && s.vid) {
    const w = d.way, D = Math.hypot(w.x - s.p.x, w.z - s.p.z);
    if (D > 150 && !has('drive')) { await ev((w) => { const T = window.__TC3D, v = T.api('player').vehicle(), p = T.api('player').position(), a = Math.atan2(w.x - p.x, -(w.z - p.z)); T.api('vehicles').teleport(v, { x: w.x - Math.sin(a) * 120, z: w.z + Math.cos(a) * 120, heading: a }); }, w); await run(30); return true; }
    const v = await ev(() => { const T = window.__TC3D, v = T.api('vehicles').get(T.api('player').vehicle()); return v && { h: v.heading, s: v.speed }; }); if (!v) return false;
    const e = wrap(Math.atan2(w.x - s.p.x, -(w.z - s.p.z)) - v.h); await set({ up: v.s < (D < 60 ? 6 : 16), down: d.n === 2 && D < 30 && v.s > 3, right: e > 0.08, left: e < -0.08 }); await run(6); return true;
  }
  // הצלילה: שוחים אל הפתח ואל צד הארגז (d.goal — היעד הבא), מחזיקים F, ובסוף שתי משיכות
  if (s.a.step === 'm34.s2b' && d && d.mode === 'swim' && d.p && d.goal) {
    if (d.done[0] && d.done[1]) { await set({}); if (d.tug < 2) await tap('action'); await run(20); return true; }
    if (d.near >= 0) { await set({ action: true }); await run(10); return true; }
    const g = d.goal, dx = g.x - d.p.x, dz = g.z - d.p.z, D = Math.hypot(dx, dz), e = wrap(Math.atan2(dx, -dz) - d.yaw);
    await set({ up: Math.abs(e) < 0.6 && D > 0.5, right: e > 0.08, left: e < -0.08, handbrake: g.y > d.p.y + 0.4 || (!d.inside && D > 3.2 && d.p.y < g.y + 1.6) }); await run(4); return true;
  }
  if (s.a.step === 'm34.s3' && d && d.mode === 'lift') { const w = d.wave; await set({ action: bad ? true : !(w.on || w.soon) }); await run(6); return true; }
  // --- m35: מסוק עם מטען ---
  const longWay = !!K_LONG(); if (d && d.road === 'long' && d.s && Math.hypot(d.s.x - d.way.long2.x, d.s.z - d.way.long2.z) < 65) far2 = true;
  if (s.a.step === 'm35.s2' && d && d.mode === 'cut') { await set({}); await run(10); return true; }
  if (s.a.step === 'm35.s2' && d && d.gust > 0 && d.gust < 5.8 && !bad) { const v = await ev((id) => { const v = window.__TC3D.api('vehicles').get(id); return v ? v.speed : 0; }, d.s.vid); await set({ down: v > 1.5, up: v < -1.5 }); await run(4); return true; }
  if (s.a.step === 'm35.s2' && d && d.s && /hook|fly|hill|place/.test(d.mode)) {
    const q = d.s, L = d.L, to = d.mode === 'hook' ? d.cradle : d.mode === 'hill' && (d.road !== 'short') && !(d.road === 'long' && Math.hypot(q.x - d.way.long2.x, q.z - d.way.long2.z) < 65) && !far2 ? (!d.road ? (longWay ? d.way.long : d.way.short) : d.way.long2) : d.site, dx = to.x - (d.mode === 'place' ? q.x : q.x), dz = to.z - q.z, D = Math.hypot(dx, dz), o = {};
    if (0) { await ev(([t, y]) => { const T = window.__TC3D, v = T.api('player').vehicle(), p = T.api('player').position(), a = Math.atan2(t.x - p.x, -(t.z - p.z)); T.api('vehicles').teleport(v, { x: t.x - Math.sin(a) * 520, z: t.z + Math.cos(a) * 520, heading: a, y }); }, [to, d.top + 45]); await run(20); return true; }
    const wantY = d.mode === 'hook' ? d.cradle.y + d.LH + 7 : d.mode === 'fly' ? 60 : d.mode === 'hill' ? Math.max(q.y - q.agl + 32, d.top + d.LH + d.ROPE + 12 - D * 0.12) : d.top + d.LH + d.ROPE + (D < 2.5 && L.a < 0.12 ? 0.4 : 5);
    const h = Math.atan2(dx, -dz), e = D > 5 ? wrap(h - q.heading) : 0, v = q.kmh / 3.6, f = Math.sin(q.heading) * dx - Math.cos(q.heading) * dz, want = Math.max(-3, Math.min(bad ? 30 : 16, f * 0.22));
    o.right = e > 0.06; o.left = e < -0.06; const vf = await ev((id) => { const v = window.__TC3D.api('vehicles').get(id); return v ? v.speed : 0; }, q.vid);
    if (Math.abs(e) < 0.7 || D < 5) { o.up = vf < want - 0.3; o.down = vf > want + 0.5; } o.boost = q.y < wantY - 0.6 && q.vs < 3.5; o.handbrake = q.y > wantY + 0.7 && q.vs > -(q.y - wantY > 8 ? 4 : 1.2); void v;
    await set(o); await run(4); return true;
  }
  // --- m36: פנסים, ואור מעל אור ---
  if (s.a.step === 'm36.s2' && d && d.mode === 'aim') { if (bad) { await set({}); await tap('action'); await run(20); return true; } if (d.on && Math.abs(d.yaw) < 0.03 && Math.abs(d.pit) < 0.03) { await set({}); await tap('action'); await run(6); return true; } await set({ right: d.yaw < -0.02, left: d.yaw > 0.02, up: d.pit < -0.02, down: d.pit > 0.02 }); await run(3); return true; }
  if (s.a.step === 'm36.s3' && d && d.mode === 'steer') { const x = d.u + d.v * 0.8; await set(bad ? { right: true } : { right: x < -2, left: x > 2 }); await run(5); return true; }
  return false;
}
async function drive(s) {
  const t = s.a.target, D = Math.hypot(t.x - s.p.x, t.z - s.p.z);
  if (s.vid && D > 75 && !has('drive')) { // קיצור: 60 מ' לפני היעד, על הכביש
    const path = net.route(s.p, t) || [], P = path.map((q) => (Array.isArray(q) ? { x: q[0], z: q[1] } : q)); let q = P[P.length - 1] || t; for (let i = P.length - 1; i > 0; i--) if (Math.hypot(P[i].x - t.x, P[i].z - t.z) > 55) { q = P[i]; break; }
    await ev(([q, t]) => { const T = window.__TC3D; T.api('vehicles').teleport(T.api('player').vehicle(), { x: q.x, z: q.z, heading: Math.atan2(t.x - q.x, -(t.z - q.z)) }); }, [q, t]); await run(60); return;
  }
  if (s.a.step === 'm35.s2') { if (!s.vid) { if (D > 5) { await ev((t) => window.__TC3D.api('player').teleport(t.x + 4, t.z + 1, 0), t); await run(30); } await tap('action'); await run(60); return; } }
  if (s.vid) {
    // הקטע האחרון: מציבים את הרכב ביעד ועוצרים
    if (D > Math.max(10, (t.radius || 10) * 0.7)) { await ev((t) => { const T = window.__TC3D, v = T.api('player').vehicle(); T.api('vehicles').teleport(v, { x: t.x + 4, z: t.z + 4, heading: 0 }); }, t); await run(40); return; }
    await tap('use'); await run(100); return;
  }
  await walk(t, Math.max(0.7, (t.radius || 1) * 0.6)); await run(6);
}
async function mission(id, i) {
  await ev(([id, i]) => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'); if (P.vehicle()) { P.exit(true); } const c = { m31: [1040, 2268], m32: [3290, 1150], m33: [1700, 2010], m34: [1066, 1366], m35: [1066, 1366], m36: [3290, 1150] }[id]; const v = T.api('vehicles').spawn('sedan', { x: c[0], z: c[1], heading: 0 }, { driver: 'none' }); P.teleport(c[0] + 3, c[1], 0); T.stepOnly(30); if (v) P.enter(v); T.stepOnly(60); M.start(id, { force: true, cut: true, from: i }); }, [id, i]);
  if (id !== 'm30') await ev(() => window.__TC3D.api('missions').setFlag && window.__TC3D.api('missions').setFlag('lighthouse_lit', true));
  await ev(([id, i]) => { const M = window.__TC3D.api('missions'); if (id === 'm36' && i > 2) M.setFlag('light2_lit', true); if (id > 'm33') M.setFlag('light2_site', true); if (id > 'm34') M.setFlag('light2_walls', true); if (id > 'm35') M.setFlag('light2_tower', true); }, [id, i]);
  await run(10); let last = '', guard = 0, same = 0, badN = 0; const badBy = {}, idleBy = {}, steps = new Set(), loads = [], loaded = new Set(); let ticks = 0;
  while (guard++ < 6000) {
    const s = await st(); if (!s.a) break;
    const key = [s.a.step, s.a.phase, s.d && s.d.mode].join('|');
    if (key !== last) { console.log('   ', key, '"' + s.a.obj + '"', s.d ? JSON.stringify(s.d).slice(0, 150) : ''); last = key; same = 0; badN = (badBy[s.a.step] = (badBy[s.a.step] || 0) + (/back|bad|slip/.test((s.d && s.d.mode) || '') || s.a.phase === 'slip' ? 1 : 0)); await run(12); await shot(`${s.a.step}_${(s.d && s.d.mode) || s.a.phase || 'x'}`); if (!s.a.intro) steps.add(s.a.step); continue; }
    if (++same > 900) { await shot(`${s.a.step}_STUCK`); console.log('   תקוע', JSON.stringify(s).slice(0, 600)); break; }
    if (same % 60 === 20) await shot(`${s.a.step}_${(s.d && s.d.mode) || 'x'}_t`);
    if (has('resume') && !s.a.intro && same === 6 && !loaded.has(key) && !/done|end/.test(key)) {
      loaded.add(key); const r = await saveLoad(); loads.push([key, r.b, r.bp]); if (r.b !== s.a.step) console.log('   ⚠ טעינה:', JSON.stringify(r)); last = ''; continue;
    }
    if (s.d && s.d.mode === 'scope' && !s.d.lit && has('shots') && nScope < 1) { await run(2); continue; } else if (s.d && s.d.mode === 'scope' && nScope < 1) { nScope++; await run(6); await shot('scope_lit'); }
    const bad = has('bad') && badN < 3 && same < (s.a.step === 'm36.s2' ? 6 : 260);
    if (has('idle') && s.d && /aim|look|mine|sail|lift|steer|swim|ready/.test(s.d.mode) && (idleBy[s.a.step] = (idleBy[s.a.step] || 0) + 1) < 75) { await set({}); await run(60); continue; }
    if (await play(s, bad)) continue;
    await set({});
    if (/^F — החזק/.test(s.a.obj)) { await set({ action: true }); await run(30); continue; }
    if (/^F — /.test(s.a.obj)) { await tap('action'); await run(20); continue; }
    if (s.a.target && !s.a.intro && !s.say) { await drive(s); continue; }
    if (s.a.target && !s.a.intro && s.a.step.endsWith('s1') && id !== 'm33') { await drive(s); continue; }
    await run(30); ticks += 30;
  }
  await set({}); await run(30);
  const done = await ev((id) => window.__TC3D.api('missions').isDone(id), id);
  ok(`${id}: הושלמה מקצה לקצה`, done, [...steps].join(' '));
  if (has('resume')) ok(`${id}: שמירה וטעינה בכל שלב פנימי — חוזרים לאותו שלב`, loads.length > 2 && loads.every(([k, b]) => b === k.split('|')[0]), `${loads.length} טעינות` + (loads.filter(([k, b]) => b !== k.split('|')[0]).length ? ' ' + JSON.stringify(loads.filter(([k, b]) => b !== k.split('|')[0])) : ''));
  await shot(`${id}_done`);
  const left = await ev(() => { const T = window.__TC3D, sc = T.api('render').scene(), P = T.api('player'); let n = 0; sc.traverse((o) => { if (/^stage-m3/.test(o.name)) n++; }); return { n, ctl: P.controlEnabled ? P.controlEnabled() : null }; });
  ok(`${id}: אחרי הסיום אין במה פתוחה`, left.n <= 1, JSON.stringify(left));
  return done;
}
try {
  for (const id of ONLY) await mission(id, id === ONLY[0] ? STEP0 : 0);
  if (ONLY.includes('m33')) { const f = await ev(() => { const M = window.__TC3D.api('missions'); const P = window.__TC3D.api('player'); if (P.vehicle()) P.exit(true); P.teleport(3420, 590, 0.5); window.__k.run(200); let g = null; window.__TC3D.api('render').scene().traverse((o) => { if (o.name === 'light2-site') g = { x: Math.round(o.position.x), y: Math.round(o.position.y), z: Math.round(o.position.z) }; }); return { flag: M.flag('light2_site'), g }; }); await run(60); await shot('site'); ok('אחרי m33: היסוד של האור השני עומד על הגבעה', f.flag && f.g, JSON.stringify(f)); }
  if (ONLY.includes('m36')) { const f = await ev(() => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'); if (P.vehicle()) P.exit(true); P.teleport(3420, 590, 0.5); window.__k.run(260); let lv = 0, beam = false; T.api('render').scene().traverse((o) => { if (o.name === 'light2-site') lv = o.userData.level; if (o.name === 'light2-beam') beam = o.visible; }); return { lit: M.flag('light2_lit'), north: M.flag('north_call'), lv, beam }; }); if (has('shots')) await ev(() => { const T = window.__TC3D; T.api('player').cameraCut({ x: 3372, y: 176, z: 650, lx: 3398, ly: 168, lz: 624, fov: 56, duration: 60, then: 'hold' }); window.__k.run(20); }); await shot('site_lit'); ok('אחרי m36: המגדל השני עומד ומאיר בלילה', f.lit && f.north && f.lv === 3 && f.beam, JSON.stringify(f)); }
  const f = await ev(() => { const M = window.__TC3D.api('missions'); return { m30: M.isDone('m30'), sc: M.flag('story_complete') }; });
  void f;
} catch (e) { ok('ריצה בלי קריסה', false, e.stack.slice(0, 400)); }
ok('בלי שגיאות', !errors.length && !warns.length, [...errors, ...warns].slice(0, 5).join(' | ').slice(0, 1500));
await browser.close(); server.close && server.close();
console.log(`${res.filter(Boolean).length}/${res.length}`);
process.exit(res.every(Boolean) ? 0 : 1);
