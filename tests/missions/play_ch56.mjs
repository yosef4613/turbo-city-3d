#!/usr/bin/env node
// שחקן אמיתי לפרקים 5–6 (m21–m30): משחק ברצף, במקשים בלבד — נוהג (חיצים), הולך (חיצים ביחס למצלמה), E לרכב, F לפעולה, G להתחלה.
// מצלם כל שינוי של צעד/שלב, וכל --every שניות משחק בנסיעה. מודד לכל משימה: זמן, דקות דיבור, השתיקה הארוכה ביותר ("זמן מת"), טלפורטים.
// שימוש: node tests/missions/play_ch56.mjs --dist=/tmp/x [--from=m21] [--upto=m30] [--step=N] [--shots] [--every=20] [--quality=low] [--resume]
//   --resume — יוצאים מהרכב, מתרחקים, שומרים וטוענים באמצע כל צעד נסיעה (חסינות)
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT, loadWorld } from './world_node.mjs';
import { LESSON } from '../../src/systems/missions/actions/ch6_deed.js';
import { createRoadNet } from '../../src/systems/missions/roadnet.js';

const argv = process.argv.slice(2);
const opt = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const has = (k) => argv.includes('--' + k);
const FROM = opt('from', 'm21'), UPTO = opt('upto', 'm30'), STEP0 = opt('step', null) === null ? null : +opt('step', 0); // --step=0: להתחיל את המשימה ישר, בלי הרצף שלפניה
const EVERY = +opt('every', 25), SHOTS_ON = has('shots');
const DIST = path.resolve(opt('dist', process.env.TC3D_DIST || path.join(ROOT, 'dist')));
const OUT = path.resolve(opt('out', '/tmp/tc3d_shots/play56'));
fs.mkdirSync(OUT, { recursive: true });
const world = loadWorld();
const net = createRoadNet(world.roads);
const results = [];
let seqC = 0;
const ok = (name, cond, info = '') => { results.push(!!cond); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const log = (...a) => console.log('   ', ...a);

const BOT = `
window.__p = (() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), I = T.input;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const keys = {};
  const set = (k, v) => { if (!!keys[k] !== !!v) { keys[k] = v; v ? I.hold(k) : I.release(k); } };
  const off = () => { for (const k in keys) set(k, false); };
  // ---- יומן דיבור ----
  const V0 = { talk: 0, gap: 0, maxGap: 0, maxGapAt: '', lines: [], on: new Set(), seq: (T.events(1)[0] || { seq: 0 }).seq, marks: [], t: 0, mAcc: 0, msgs: -1, read: 0 };
  function audit(n) {
    const a = M.active();
    for (const e of T.events(120)) { if (e.seq <= V0.seq) continue; V0.seq = e.seq;
      if (e.type === 'audio:voice-start') { V0.on.add(e.payload.id); V0.lines.push([Math.round(V0.t / 60), a ? a.stepId : '', e.payload.lineId || '']); }
      if (e.type === 'audio:voice-end') V0.on.delete(e.payload.id);
      if (e.type === 'mission:failed') V0.marks.push('נכשל:' + (e.payload.code || ''));
      if (e.type === 'vehicle:collision' && e.payload.vid === P.vehicle() && (e.payload.impulse || 0) > 4) { const q = P.position(); V0.marks.push('מכה ' + Math.round(e.payload.impulse) + ' ' + (e.payload.other || '') + (e.payload.otherVid ? '/' + ((V.get(e.payload.otherVid) || {}).driver || '') : '') + ' ' + Math.round(q.x) + ',' + Math.round(q.z)); }
      if (e.type === 'mission:action') V0.marks.push(e.payload.action + ':' + e.payload.prop);
    }
    if (!a) return;
    V0.t += n;
    // הודעת טקסט: 4 שניות קריאה — גם היא תוכן
    if ((V0.mAcc += n) >= 30) { V0.mAcc = 0; const m = (T.state().ui || {}).messages || 0; if (m > V0.msgs && V0.msgs >= 0) { V0.read = 240; V0.lines.push([Math.round(V0.t / 60), a.stepId, 'הודעה']); } V0.msgs = m; }
    if (V0.read > 0) V0.read -= n;
    // שורה שעוד לא הוקלטה היא כתובית בלי קול — גם היא תוכן, ולא שתיקה
    const c = M.speaking && M.speaking(); if (c && c.id !== V0.cur && !V0.on.size && c.kind !== 'msg' && !V0.lines.some((l) => l[2] === c.id)) V0.lines.push([Math.round(V0.t / 60), a.stepId, c.id + '(כתובית)']); V0.cur = c && c.id;
    const talking = V0.on.size > 0 || V0.read > 0 || !!c;
    if (talking) { V0.talk += n; V0.gap = 0; } else { V0.gap += n; if (V0.gap > V0.maxGap) { V0.maxGap = V0.gap; V0.maxGapAt = a.stepId + (a.phase ? '/' + a.phase : ''); } }
  }
  const step = (n) => { T.stepOnly(n); audit(n); };
  const run = (n) => { while (n > 0) { const k = Math.min(10, n); step(k); n -= k; } };
  const key = (a) => (a ? [a.id, a.stepId, a.phase || '', a.need || '', a.intro ? 'i' : ''].join('|') : 'none');
  // ---- נהיגה ----
  function drive(pts, o) {
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = lens[lens.length - 1], k0 = key(M.active()), t0 = (M.active() || {}).target;
    const tk = (t) => (t ? Math.round(t.x) + ',' + Math.round(t.z) : '');
    let s = 0, i = 1, ticks = 0, stuck = 0, rev = 0, revs = drive.k === k0 ? drive.revs || 0 : 0, unstuck = 0, maxK = 0;
    const at = (d) => { d = Math.max(0, Math.min(total, d)); let j = 1; while (j < pts.length - 1 && lens[j] < d) j++; const t = (d - lens[j - 1]) / Math.max(1e-6, lens[j] - lens[j - 1]); return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]; };
    const N = 5;
    while (ticks < (o.max || 1500)) {
      const vid = P.vehicle(), v = vid && V.get(vid);
      if (!v) { off(); return { why: 'novehicle', ticks }; }
      let best = 1e18, bs = s;
      for (let j = Math.max(1, i - 2); j < Math.min(pts.length, i + 14); j++) {
        const ax = pts[j - 1][0], az = pts[j - 1][1], dx = pts[j][0] - ax, dz = pts[j][1] - az, L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((v.x - ax) * dx + (v.z - az) * dz) / L2)), d = (v.x - ax - dx * t) ** 2 + (v.z - az - dz * t) ** 2;
        if (d < best) { best = d; bs = lens[j - 1] + Math.sqrt(L2) * t; i = j; }
      }
      s = Math.max(s, bs);
      const spd = Math.abs(v.speed || 0), left = total - s, look = 6 + spd * 0.6;
      const tp = at(s + look), err = wrap(Math.atan2(tp[0] - v.x, -(tp[1] - v.z)) - v.heading);
      const a2 = at(s + look + 25), curv = Math.abs(wrap(Math.atan2(a2[0] - tp[0], -(a2[1] - tp[1])) - Math.atan2(tp[0] - v.x, -(tp[1] - v.z))));
      let vmax = (o.speed || 20) * (curv > 1.2 ? 0.35 : curv > 0.7 ? 0.5 : curv > 0.35 ? 0.75 : 1);
      if (!o.race) { vmax = Math.min(vmax, 3 + Math.sqrt(Math.max(0, left - (o.stop || 4))) * 2.2); if (left < 30 && o.slow) vmax = Math.min(vmax, 3); if (left < (o.stop || 4) + 1) vmax = 0; } else {
        // מירוץ: בולמים לפני הפנייה לפי החדות שלה והמרחק אליה, כמו נהג סביר (קודם נכנסו לפניות ב-118 קמ"ש והחמיצו אותן)
        vmax = o.speed || 20;
        const hd = (a, c) => Math.atan2(c[0] - a[0], -(c[1] - a[1]));
        for (let q = 6; q <= 96; q += 6) { if (s + q + 12 > total) break; const b = Math.abs(wrap(hd(at(s + q), at(s + q + 12)) - hd(at(s + q - 12), at(s + q)))), vc = b > 1 ? 7 : b > 0.6 ? 9 : b > 0.35 ? 13 : b > 0.2 ? 18 : b > 0.1 ? 25 : 99; vmax = Math.min(vmax, Math.sqrt(vc * vc + 2 * 4.5 * Math.max(0, q - 6))); }
        if (Math.abs(err) > 0.6) vmax = Math.min(vmax, 8);
      }
      maxK = Math.max(maxK, Math.round(spd * 3.6));
      if (spd < 0.8 && ticks > 60 && vmax > 0) stuck += N; else stuck = Math.max(0, stuck - N);
      if (stuck > 150 && !rev) { rev = 80; stuck = 0; revs++; drive.k = k0; drive.revs = revs; }
      if (revs >= 3) { const q = at(s + 14), q2 = at(s + 18); V.teleport(vid, { x: q[0], z: q[1], heading: Math.atan2(q2[0] - q[0], -(q2[1] - q[1])) }); revs = drive.revs = 0; unstuck++; }
      if (rev > 0) { rev -= N; set('up', false); set('down', true); set(err > 0 ? 'left' : 'right', true); set(err > 0 ? 'right' : 'left', false); }
      else { set('down', vmax === 0 ? spd > 0.3 : spd > vmax + 2); set('up', spd < vmax); set('left', err < -0.06); set('right', err > 0.06); }
      step(N); ticks += N;
      const a = M.active();
      if (key(a) !== k0) { off(); return { why: 'step', ticks, s, total, maxK, unstuck }; }
      if (o.retarget && tk(a && a.target) !== tk(t0) && ticks > 90) { off(); return { why: 'retarget', ticks, s, total, maxK, unstuck }; }
      if (vmax === 0 && spd < 1.2) { off(); return { why: 'end', ticks, s, total, maxK, unstuck }; }
    }
    if (!o.keep) off();
    return { why: 'slice', ticks, s, total, maxK, unstuck };
  }
  // ---- הליכה במקשים (ביחס למצלמה) ----
  function walk(t, o) {
    o = o || {};
    const cam = T.api('render').camera(), k0 = key(M.active());
    let ticks = 0, still = 0, last = null, jumps = 0;
    // כמה פעמים כבר עקפנו בדרך אל אותו יעד — נשמר בין הקריאות (קודם התאפס בכל פרוסה, והבודק נתקע לנצח בין שני רכבים חונים ב-m27)
    const tk = Math.round(t.x) + ',' + Math.round(t.z); let det = walk.tk === tk ? walk.det : 0; walk.tk = tk; walk.det = det;
    while (ticks < (o.max || 1500)) {
      const p = P.position(), dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
      if (d < (o.r || 1)) { off(); return { why: 'end', ticks, jumps }; }
      const e = cam.matrixWorld.elements, yaw = Math.atan2(-e[8], e[10]);
      const rel = wrap(Math.atan2(dx, -dz) - yaw) + (still > 20 ? (still % 80 < 40 ? 1.2 : -1.2) : 0);
      set('up', Math.cos(rel) > 0.38); set('down', Math.cos(rel) < -0.38); set('right', Math.sin(rel) > 0.38); set('left', Math.sin(rel) < -0.38);
      set('boost', d > 8);
      step(4); ticks += 4;
      const q = P.position();
      if (last && Math.hypot(q.x - last.x, q.z - last.z) < 0.02) still += 4; else still = Math.max(0, still - 2);
      last = q;
      // רועד מול מכשול בלי להתקדם (m27, חצר הבנייה): לא התקרבנו חצי מטר ב-3 שנ' — גם זו תקיעה
      if (walk.pk !== tk) { walk.pk = tk; walk.pd = 1e9; walk.pt = 0; }
      if (d < walk.pd - 0.5) { walk.pd = d; walk.pt = 0; } else if ((walk.pt += 4) > 180) { walk.pt = 0; walk.pd = 1e9; still = 61; }
      // תקוע מול מכשול: עוקפים בקשת (90° לצד אחד, ובפעם הבאה לצד השני, כל פעם רחוק יותר) — כמו שחקן; רק אחרי 4 ניסיונות מקפיצים
      if (still > 60) {
        still = 0; walk.det = ++det;
        if (det > 4) { P.teleport(t.x, t.z, 0); jumps++; walk.det = det = 0; step(4); }
        else { const a = Math.atan2(dx, -dz) + (det % 2 ? 1.45 : -1.45), L = 5 + det * 4; for (let i = 0; i < 60 + det * 50; i += 4) { const w = P.position(), ee = cam.matrixWorld.elements, y2 = Math.atan2(-ee[8], ee[10]), r2 = wrap(a - y2); set('up', Math.cos(r2) > 0.38); set('down', Math.cos(r2) < -0.38); set('right', Math.sin(r2) > 0.38); set('left', Math.sin(r2) < -0.38); step(4); ticks += 4; if (Math.hypot(w.x - q.x, w.z - q.z) > L) break; } }
      }
      if (key(M.active()) !== k0) { off(); return { why: 'step', ticks, jumps }; }
    }
    off();
    return { why: 'slice', ticks, jumps };
  }
  return { drive, walk, step, run, key, off, tap: (a) => { I.tap(a); audit(1); }, hold: (a) => I.hold(a), release: (a) => I.release(a), V0 };
})();`;

const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const SMALL = { width: 192, height: 108 }, BIG = { width: 960, height: 540 };
const page = await browser.newPage({ viewport: SMALL, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(server.url + `?test&rstill&nosave&flow&q=${opt('quality', 'low')}`);
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
// --keeper: קודם לילה של "שומר האור" (נכנסים למגדלור ויוצאים באמצע), ואז המשימות — כדי להראות שהן בדיוק כמו קודם
if (has('keeper')) ok('לפני המשימות: לילה של "שומר האור", ויציאה באמצע', await page.evaluate(async () => {
  const T = window.__TC3D, C = T.api('city'), k = C.keeper(), pump = async (f, n = 900) => { for (let i = 0; i < n && !f(); i++) { T.simOnly(2); await new Promise((r) => setTimeout(r, 12)); } return f(); }; let d = null;
  k.start({ mode: 'easy', fresh: true }).then((r) => { d = r; }); await pump(() => d !== null); const G = k.run().G; for (const n in G.LEVELS) for (const q of Object.values(G.LEVELS[n].puzzles)) G.S.solved[q.id] = 1;
  k.run().go(4); await pump(() => C.rooms().inside()); await pump(() => false, 30); k.stop(); await pump(() => C.rooms().state() === 'out', 200); await pump(() => false, 30); let left = 0; T.api('render').scene().traverse((o) => { if (/keeper/.test(o.name)) left++; });
  delete k.mem().S; return !left && !k.active() && !T.api('missions').flag('lighthouse_lit') && C.rooms().state() === 'out';
}));
await page.addScriptTag({ content: BOT });
const ev = (fn, a) => page.evaluate(fn, a);
const run = (n) => ev((n) => window.__p.run(n), n);
const tap = (a) => ev((a) => window.__p.tap(a), a);
const st = () => ev(() => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'); const p = P.position(), vid = P.vehicle(), v = vid && V.get(vid), sp = v && V.spec(v.type); return { tick: T.state().tick, a: M.active(), avail: M.available(), p: { x: p.x, z: p.z, h: p.heading }, vid, vtype: v && v.type, dmg: v ? v.damage : 0, boat: !!(sp && sp.kind === 'boat'), obj: (T.state().ui || {}).objective, retry: T.state().missions.retry, ctl: P.controlEnabled() }; });
let shotN = 0;
async function shot(name) {
  if (!SHOTS_ON) return;
  await page.setViewportSize(BIG);
  // הקנבס מתרוקן בשינוי הגודל — מחכים לאירוע ולשני פריימים, ורק אז מציירים
  await ev(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => { window.dispatchEvent(new Event('resize')); window.__TC3D.render(); window.__TC3D.render(); requestAnimationFrame(r); }))));
  const f = path.join(OUT, `${name.slice(0, 3)}_${String(++shotN).padStart(3, '0')}_${name.replace(/[^\w.-]+/g, '_').slice(4)}.jpg`);
  try { await page.screenshot({ path: f, type: 'jpeg', quality: 80, timeout: 90000 }); } catch (e) { log('צילום נכשל ' + e.message.split('\n')[0]); }
  await page.setViewportSize(SMALL);
}
const roadPath = (a, b) => { const r = net.route(a, b); const p = r && r.length ? r.map((q) => (Array.isArray(q) ? q : [q.x, q.z])) : [[a.x, a.z]]; p.push([b.x, b.z]); return p; };

let lessonP = null, lessonI = 0;
function lessonPath() {
  if (lessonP) return lessonP;
  const g = world.poi.find((q) => q.id === 'garage_turbo'), pts = FROM >= 'm21' ? [net.nearest(1640, 3016), ...LESSON.PARK, { x: 2045, z: 2252 }, { x: 2011.5, z: 1775 }, LESSON.FINISH] : [net.nearest(g.x, g.z), { x: 1146, z: 2254 }, { x: 1180, z: 2378 }, ...LESSON.LOT, { x: 1462, z: 2421 }, ...LESSON.PARK, { x: 2045, z: 2252 }, { x: 2011.5, z: 1775 }, LESSON.FINISH], P = [];
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], q = (b.raw ? null : net.route(a, b)) || [[a.x, a.z], [b.x, b.z]]; for (let j = 1; j < q.length; j++) { const n = Math.max(1, Math.round(Math.hypot(q[j][0] - q[j - 1][0], q[j][1] - q[j - 1][1]) / 4)); for (let k = 0; k <= n; k++) { const c = [q[j - 1][0] + ((q[j][0] - q[j - 1][0]) * k) / n, q[j - 1][1] + ((q[j][1] - q[j - 1][1]) * k) / n], l = P[P.length - 1]; if (!l || Math.hypot(l[0] - c[0], l[1] - c[1]) > 0.5) P.push(c); } } }
  return (lessonP = P);
}
async function enterCar(vid) {
  const v = await ev((vid) => { const v = window.__TC3D.api('vehicles').get(vid); return v && { x: v.x, z: v.z, h: v.heading }; }, vid);
  if (!v) return false;
  const s = await st();
  if (s.vid === vid) return true;
  // התחלה מאמצע הסיפור: הרכב בקצה השני של העיר. בסיפור האמיתי יוסף כבר לידו — לא הולכים ברגל 2 ק"מ (12 דקות משחק ריקות)
  if (Math.hypot(v.x - s.p.x, v.z - s.p.z) > 150) { if (s.vid) { await tap('use'); await run(100); } await ev((v) => window.__TC3D.api('player').teleport(v.x + Math.cos(v.h) * 4, v.z + Math.sin(v.h) * 4, v.h), v); await run(60); return enterCar(vid); }
  if (s.vid) { await tap('use'); await run(100); }
  // כמו שחקן: אם הרכב כבר ביד — E מיד, בלי להקיף אותו (הבודק נתקע 200 שניות מול האמבולנס ב-m22)
  if (!s.vid && Math.hypot(v.x - s.p.x, v.z - s.p.z) < 5) { await tap('use'); await run(150); if ((await st()).vid === vid) return true; }
  // כמו שחקן: ניגשים לצד הקרוב ולוחצים E — יוסף מקיף לבד אל הדלת
  const near = (s.p.x - v.x) * Math.cos(v.h) + (s.p.z - v.z) * Math.sin(v.h) > 0 ? 1 : -1;
  for (let k = 0; k < 3; k++) {
    const side = near * (k % 2 ? -2.2 : 2.2);
    for (let j = 0; j < 8; j++) { const r = await ev(([t, o]) => window.__p.walk(t, o), [{ x: v.x + Math.cos(v.h) * side, z: v.z + Math.sin(v.h) * side }, { r: 1.2 }]); if (r.why !== 'slice') break; const q = (await st()).p; if (Math.hypot(v.x - q.x, v.z - q.z) < 4.7) break; /* סירה: אי אפשר להקיף אותה — לוחצים מהרציף */ }
    await tap('use'); await run(110);
    if ((await st()).vid === vid) return true;
  }
  log('⚠ E ליד הרכב לא הכניס — כפייה');
  await ev((vid) => window.__TC3D.api('player').enter(vid), vid);
  await run(100);
  return true;
}

// משימות שביניהן ברצף (צמיחת המוסך, הבית) — לא שלנו: מסמנים שהושלמו, כדי להגיע למשימת הסיפור
async function between() {
  return ev(() => { const M = window.__TC3D.api('missions'), n = M.available().find((a) => a.kind === 'story' && !/^m\d\d$/.test(a.id)); if (!n || M.active()) return null; M.start(n.id, { force: true, cut: true }); window.__p.run(3); M.complete(); window.__p.run(120); return n.id; });
}
async function play(id) {
  // הזרימה האמיתית (flow): המשימה הבאה מתחילה לבד (chain), או בשיחה — עונים ב-G אחרי שהיא מצלצלת
  let s = await st(), w = 0;
  const step0 = STEP0 !== null && id === FROM;
  while (!(s.a && s.a.id === id) && w < 24000) {
    await run(60); w += 60; s = await st();
    if (s.a && s.a.id !== id) { log('התחילה משימה אחרת: ' + s.a.id); await ev((old) => { const M = window.__TC3D.api('missions'); if (old) M.complete(); else M.abort(); }, s.a.id < FROM); continue; } // משימה מוקדמת שנשארה פתוחה מהדילוג — מסיימים
    if (step0) break;
    if (w % 300 === 0) { const g = await between(); if (g) log('ברצף, לא שלנו: ' + g); else if (w >= 600) await tap('mission'); }
  }
  if (!step0 && !(s.a && s.a.id === id)) { ok(`${id}: התחילה`, false); return false; }
  await ev(() => { const v = window.__p.V0; v.talk = v.gap = v.maxGap = 0; v.lines = []; v.marks = []; v.t = 0; });
  // כמו ברצף: המעבר ממשימה למשימה כבר הביא את השחקן ברגל למקום ההתחלה (start.bridge.cut)
  if (step0) await ev((id) => { const T = window.__TC3D, P = T.api('player'), d = (T.api('missions').list ? T.api('missions').list() : []).find((q) => q.id === id), c = { m30: { x: 1968, z: 1754 } }[id] || (d && d.x != null ? d : null); if (c) { if (P.vehicle()) P.exit(true); P.teleport(c.x, c.z, 0); T.step(30); } }, id);
  if (step0) await ev(([id, k]) => window.__TC3D.api('missions').start(id, { force: true, cut: true, from: k }), [id, STEP0]);
  await run(5);
  const t0 = (await st()).tick, real0 = Date.now();
  let watch = 0, last = '', stepT = t0, guard = 0, same = 0, sinceShot = 0, tele = 0, prevTick = t0, fails = 0, resumed = '';
  const rows = [];
  while (guard++ < 2500) {
    s = await st();
    if (!s.a) {
      if (s.retry === id && fails < 6) { fails++; log('נכשלה — G, נסה שוב'); await shot(`${id}_fail`); await tap('mission'); await run(30); continue; }
      break;
    }
    if (Date.now() - real0 > 25 * 60000) { log('⚠ מעל 25 דק׳ אמת'); break; }
    const a = s.a, k = [a.stepId, a.phase || '', a.need || '', a.intro ? 'פתיח' : ''].join('|');
    if (k !== last) {
      if (last) rows.push([last, Math.round((s.tick - stepT) / 60)]);
      log(`${String(Math.round((s.tick - t0) / 60)).padStart(4)}ש ${k} "${s.obj || a.objective}"${a.target ? ' → ' + Math.round(a.target.x) + ',' + Math.round(a.target.z) + ' ר' + a.target.radius : ''}`);
      last = k; stepT = s.tick; same = 0;
      await run(20); await shot(`${id}_${a.stepId}_${a.phase || a.type}${a.need ? '_' + a.need : ''}`);
      sinceShot = s.tick;
      continue;
    }
    if (s.tick - sinceShot > EVERY * 60) { sinceShot = s.tick; await shot(`${id}_${a.stepId}_${a.phase || a.type}_t`); }
    if (s.tick - stepT > 60 * 90 && s.tick - (watch || 0) > 60 * 60) { watch = s.tick; log('   … ' + JSON.stringify(await ev(() => { const T = window.__TC3D, P = T.api('player').position(), C = T.api('city'), R = C.rooms && C.rooms(), a = T.api('missions').active() || {}; return { p: [Math.round(P.x), Math.round(P.z), +(P.y || 0).toFixed(1)], pl: T.state().player.state, room: R && R.state(), rb: R && R.building && R.building(), intro: a.intro, needVid: a.needVid, busy: (T.state().player.rescue || {}).busy }; })) + ' שליטה ' + s.ctl); }
    if (++same > 900 || s.tick - stepT > 60 * 60 * 12) { log('⚠ תקוע ב-' + k); await shot(`${id}_STUCK`); break; }
    const slice = EVERY * 30;
    if (has('resume') && resumed !== a.stepId && ['deliver', 'drive_to', 'boat_to', 'collect'].includes(a.type) && s.tick - stepT > 600 && s.vid && a.target) {
      resumed = a.stepId;
      await ev(() => { window.__p.off(); });
      if (!s.boat) { await tap('use'); await run(120); await ev((p) => window.__p.walk({ x: p.x + 25, z: p.z + 10 }, { max: 500 }), s.p); }
      const r = await ev(async () => { const T = window.__TC3D; const x = await T.save('t56'); const y = await T.load('t56'); window.__p.run(60); return { a: T.api('missions').active(), av: T.api('missions').available().map((q) => q.id), st: T.state().missions }; });
      log('שמירה+טעינה באמצע → ' + JSON.stringify(r).slice(0, 300));
      if (!r.a) { await tap('mission'); await run(30); }
      continue;
    }
    // בתוך חדר אמיתי (city.rooms): הולכים אל הפעולה של המשימה (id שמתחיל במזהה שלה) ולוחצים F
    const rm = await ev((id) => { const C = window.__TC3D.api('city'), R = C.rooms && C.rooms(); if (!R || R.state() === 'out') return null; if (R.building() === 'lighthouse') return { lh: true }; const q = R.actions().find((x) => String(x.id).startsWith(id + '_')); return { near: R.near(), list: R.actions().filter((x) => String(x.id).startsWith(id + '_')).map((x) => ({ id: x.id, x: x.x, z: x.z, storey: x.storey })), q: q && { id: q.id, x: q.x, z: q.z, storey: q.storey } }; }, id);
    // המגדלור: הבמה עצמה עובדת בתוך החדר. הולכים במקשים (סיבוב ואז קדימה) אל המטרה, וה-F מטופל למטה כרגיל
    if (rm && rm.lh && a.target && !/^F — /.test(s.obj || a.objective)) {
      await ev((t) => { const T = window.__TC3D, RM = T.api('city').rooms(), pl = RM.places().find((q) => q.id === 'lighthouse'), I = T.input, X = t.x - pl.x, Z = t.z - pl.z; let on = {};
        const key = (k, v) => { if (!!on[k] !== v) { on[k] = v; if (v) I.hold(k); else I.release(k); } };
        const goal = Z > -0.4 ? [0, -0.9] : [X, Z], pts = (RM.path(goal[0], goal[1]) || []).map((q) => (Array.isArray(q) ? q : [q.x, q.z])); pts.push([X, Z]); let w = 0;
        for (let i = 0; i < 600 && RM.state() === 'in'; i++) { const p = RM.pos(); while (w < pts.length - 1 && Math.hypot(pts[w][0] - p.x, pts[w][1] - p.z) < 0.35) w++; const dx = pts[w][0] - p.x, dz = pts[w][1] - p.z, d = Math.hypot(dx, dz), e = Math.atan2(Math.sin(Math.atan2(dx, -dz) - p.yaw), Math.cos(Math.atan2(dx, -dz) - p.yaw)); if (d < 0.35 && Z < 0 && w === pts.length - 1) break; key('left', e < -0.08); key('right', e > 0.08); key('up', Math.abs(e) < 0.5); T.stepOnly(1); }
        for (const k of ['left', 'right', 'up']) key(k, false); }, a.target);
      await page.waitForTimeout(200); await run(6); continue;
    }
    if (rm && !rm.lh) {
      // לא כל פעולה של המשימה זמינה עכשיו (when): ניגשים לכל אחת בתורה, ולוחצים F רק כשהיא זו שמופיעה על המסך
      let hit = false;
      for (const q of rm.list) { if (rm.near !== q.id) { await ev((q) => window.__TC3D.api('city').rooms().walkTo(q.x, q.z, 0, q.storey), q); await run(20); } if ((await ev(() => window.__TC3D.api('city').rooms().near())) === q.id) { await tap('action'); await run(25); hit = true; break; } }
      if (!hit && /צא מ/.test(s.obj || a.objective)) { await ev(() => window.__TC3D.api('city').rooms().exit()); await run(90); } // יוצאים (בלי ללכת עד הדלת — ההליכה בחדרים נבדקת ב-tests/city)
      else if (!hit) await run(30);
      await page.waitForTimeout(30);
      continue;
    }
    if (a.intro || (a.type === 'talk' && !/^F — /.test(a.objective)) || (!s.ctl && a.phase !== 'count' && !/^F — /.test(a.objective))) { await run(30); continue; }
    if (/^F — /.test(s.obj || a.objective) || /^F — /.test(a.objective)) {
      if (/החזק/.test(a.objective)) { await ev(() => window.__p.hold('action')); await run(60); await shot(`${id}_${a.stepId}_hold`); for (let i = 0; i < 40; i++) { await run(30); const b = await st(); if (!b.a || b.a.stepId !== a.stepId || (b.a.phase || '') !== (a.phase || '')) break; } await ev(() => window.__p.release('action')); await run(5); } else { await tap('action'); await run(25); }
      continue;
    }
    if (a.need === 'foot') { await tap('use'); await run(100); continue; }
    if (a.needVid || (a.need && a.target)) { const vid = a.needVid || (await ev((t) => window.__TC3D.api('vehicles').nearest(t.x, t.z, 8), a.target)); if (vid) { await enterCar(vid); continue; } }
    // שלב enterVehicle: המטרה היא הרכב עצמו (רדיוס 4)
    if ((a.type === 'drive_to' || a.need === 'role') && a.target && a.target.radius === 4) { const vid = await ev((t) => window.__TC3D.api('vehicles').nearest(t.x, t.z, 5), a.target); if (vid && vid !== s.vid) { await enterCar(vid); continue; } }
    if (/G — /.test(a.objective || '')) { await tap('mission'); await run(60); continue; }
    if (!a.target) { await run(30); continue; }
    const tg = a.target, d = Math.hypot(tg.x - s.p.x, tg.z - s.p.z);
    if (!s.vid) {
      if (d > 130) { const car = await ev((p) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 80, (o) => o.driver !== 'ai'), s.p); if (car) { await enterCar(car); continue; } }
      const r = await ev(([t, o]) => window.__p.walk(t, o), [{ x: tg.x, z: tg.z }, { r: Math.max(0.8, Math.min((tg.radius || 1) * 0.6, 8)), max: slice }]);
      tele += r.jumps || 0;
      if (r.why === 'end') {
        // דלת של חדר אמיתי: עוברים את הסף בהליכה, ומחכים שהחדר ייטען
        const dr = await ev((t) => { const C = window.__TC3D.api('city'), R = C.rooms && C.rooms(); if (!R) return null; for (const p of R.places()) for (const q of p.doors) if (!q.hidden && Math.hypot(q.x - t.x, q.z - t.z) < 2.5) return { x: q.sill[0] - q.out[0], z: q.sill[1] - q.out[1] }; return null; }, tg);
        if (dr) { await ev((t) => window.__p.walk(t, { r: 0.6, max: 160 }), dr); for (let i = 0; i < 60 && (await ev(() => window.__TC3D.api('city').rooms().state())) === 'entering'; i++) { await page.waitForTimeout(250); await run(2); } }
        await run(20);
      }
      continue;
    }
    const race = (a.type === 'race' && a.phase === 'run') || (a.type === 'scene' && a.phase === 'gates'), chase = a.type === 'chase' || a.type === 'follow';
    // השיעור של שוקי (m27.s7): נוסעים אחריו במסלול שלו (הקיצורים לא על כבישים), במהירות של נהג רגיל
    if (a.stepId === 'm27.s7' && a.phase === 'gates') {
      const L = lessonPath(); let bi = 0, bd = 1e9; L.forEach((q, i) => { if (i < lessonI || i > lessonI + 60) return; const e = Math.hypot(q[0] - s.p.x, q[1] - s.p.z); if (e < bd) { bd = e; bi = i; } }); lessonI = Math.max(lessonI, bi);
      if (bd > 25) { const r = await ev(([p, o]) => window.__p.drive(p, o), [roadPath(s.p, { x: L[bi][0], z: L[bi][1] }), { race: false, speed: 14, stop: 0, max: 300, keep: true }]); tele += r.unstuck || 0; continue; }
      const r = await ev(([p, o]) => window.__p.drive(p, o), [[[s.p.x, s.p.z], ...L.slice(Math.min(bi + 2, L.length - 1))], { race: false, speed: 17, stop: 0, max: 180, keep: true }]);
      tele += r.unstuck || 0; continue;
    }
    // --lose=N: הפסד מכוון — ב-N הניסיונות הראשונים עומדים אחרי 20 שניות עד שהמירוץ אבוד (כדי לבחון את ההקלה ב"נסה שוב")
    if (race && fails < +opt('lose', 0) && s.tick - stepT > 60 * 20) { await ev(() => window.__p.off()); await run(60); continue; }
    const pts = s.boat || (chase && d < 16) || (d < 25 && !a.line) ? [[s.p.x, s.p.z], [tg.x, tg.z]] : a.line || roadPath(s.p, tg);
    const r = await ev(([p, o]) => window.__p.drive(p, o), [pts, { race: race || chase, retarget: race, speed: race || chase ? 32 : 21, slow: !race && !chase, stop: Math.min(5, (tg.radius || 10) * 0.35), max: chase ? 90 : slice, keep: chase }]);
    if (race && has('trace')) { const q = await st(); log(`נתיב: ${Math.round(q.p.x)},${Math.round(q.p.z)} → ${Math.round(tg.x)},${Math.round(tg.z)} · ${r.why} · ${r.maxK} קמ"ש · ${(q.a && q.a.objective) || ''}` + (r.unstuck ? ' · חולץ' : '')); }
    // --trace: כל פגיעה וכל חילוץ — איפה, במה, ובאיזו עוצמה
    if (has('trace')) {
      const c = await ev((q0) => { const T = window.__TC3D, vid = T.api('player').vehicle(), E = T.events(300).filter((e) => e.type === 'vehicle:collision' && e.seq > q0 && e.payload && (e.payload.vid === vid || e.payload.other === vid)), v = vid && T.api('vehicles').get(vid); return { seq: (T.events(1)[0] || {}).seq || q0, l: E.map((e) => `${Math.round(e.payload.x)},${Math.round(e.payload.z)} ${e.payload.other}${e.payload.kind ? '/' + e.payload.kind : ''} ${Math.round(e.payload.impulse * 10) / 10}`), v: v && [Math.round(v.x), Math.round(v.z), v.type, Math.round((v.damage || 0) * 100)] }; }, seqC);
      seqC = c.seq; if (c.l.length || r.unstuck) log(`פגיעות: ${c.l.join(' · ')}${r.unstuck ? ' · חולץ ×' + r.unstuck : ''} · רכב ${JSON.stringify(c.v)} · ${(await st()).obj || ''}`);
      if (r.unstuck && SHOTS_ON) await shot(`${id}_stuck_${Math.round(s.p.x)}_${Math.round(s.p.z)}`);
    }
    tele += r.unstuck || 0;
    if (r.why === 'end') await run(40);
  }
  s = await st();
  const secs = Math.round((s.tick - t0) / 60);
  const done = await ev((id) => window.__TC3D.api('missions').isDone(id), id);
  const v = await ev(() => { const v = window.__p.V0; return { talk: v.talk, maxGap: v.maxGap, at: v.maxGapAt, lines: v.lines.length, list: v.lines, marks: v.marks }; });
  await run(60 * 6); await shot(`${id}_done`);
  log('תוכן: ' + v.list.map((l) => l[0] + 'ש ' + l[2]).join(' · '));
  ok(`${id}: הושלמה`, done, `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} · דיבור ${Math.round((v.talk / 60 / Math.max(1, secs)) * 100)}% · שתיקה ארוכה ${Math.round(v.maxGap / 60)}ש ב-${v.at} · שורות ${v.lines} · חילוצים ${tele} · כישלונות ${fails}`);
  log('פעולות: ' + v.marks.join(' '));
  log('זמנים: ' + rows.map(([k, t]) => k.replace(/\|+$/, '') + '=' + t).join(' · '));
  if (!done) await ev((id) => { const M = window.__TC3D.api('missions'); if (!M.active()) M.start(id, { force: true, cut: true }); M.complete(); }, id);
  await run(60);
  return done;
}

const order = Array.from({ length: 30 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'));
try {
  await run(30);
  for (const id of order) if (id < FROM) await ev((id) => { const M = window.__TC3D.api('missions'); M.start(id, { force: true, cut: true }); window.__p.run(3); M.complete(); window.__p.run(3); }, id);
  // כמו בסיפור האמיתי: לפני m21 המוסך כבר גדל ארבע פעמים (g2–g4) ועבר למתחם, והבית נקנה. בלי זה m25 ו-m27 נבדקו במוסך הישן
  if (FROM >= 'm21') await ev(() => { const T = window.__TC3D, M = T.api('missions'); for (const id of ['h1', 'g2', 'g3', 'h2', 'g4']) { try { if (!M.isDone(id)) { M.start(id, { force: true, cut: true }); window.__p.run(3); M.complete(); window.__p.run(3); } } catch { /* */ } } try { T.api('growth').grant(4); } catch { /* */ } window.__p.run(60); });
  // תור הדיבור של המשימות שדילגנו עליהן — מרוקנים (אחרת הפתיח הראשון מחכה דקות)
  await ev(() => { const T = window.__TC3D, M = T.api('missions'); T.setTime(16.5); for (let i = 0; i < 1500 && (T.state().missions.comms || M.active()); i++) { M.trigger("interact"); window.__p.run(12); } T.api('audio').stopVoice && 0; window.__p.run(120); });
  // משימה שנמשכת מהקודמת בלי חיתוך — מתחילים במקום שבו הקודמת נגמרה
  const AFTER = { m22: [2672, 1240], m23: [2672, 1240], m24: [552, 1796] }[FROM];
  if (AFTER) await ev((q) => { const T = window.__TC3D, P = T.api('player'); if (P.vehicle()) { P.exit(true); window.__p.run(10); } P.teleport(q[0], q[1], 0); window.__p.run(60); }, AFTER);
  // מתחילים ליד המוסך ברכב
  await ev((go) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), W = T.api('world'); if (T.api('missions').active() || go) return; const g = W.poi('garage_turbo'), r = W.nearestRoad(g.x, g.z, 60) || g; if (!P.vehicle()) { const v = V.spawn('oldpickup', { x: r.x, z: r.z, heading: r.heading || 0 }); P.teleport(r.x + 2, r.z, 0); P.enter(v); } window.__p.run(120); }, !!AFTER);
  for (const id of order) { if (id < FROM || id > UPTO) continue; console.log('— ' + id); await play(id); }
} catch (e) { console.error(e); ok('בלי חריגה', false, e.message); }
const se = await ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.slice(0, 2).map((x) => x.phase + ' ' + x.error).join('; ')));
ok('אין שגיאות מערכת', !se.length, se.join(' | '));
ok('אין שגיאות בקונסול', !errors.length, errors.slice(0, 4).join(' | '));
await browser.close(); await server.close?.();
process.exit(results.every(Boolean) ? 0 : 1);
