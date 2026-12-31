#!/usr/bin/env node
// סצנות שמביימות בעצמן (לא דרך scenes.play): משחקים את המשימה מההתחלה כמו ב-missions.mjs, ובכל שורת דיבור מצלמים ובודקים —
// רואים את הדובר, אף אחד לא על הקו שבינו לבין המצלמה, אין דמות בתוך דמות או בתוך רכב, והכתובית לא על הפנים.
// שימוש: node tests/missions/staged.mjs --dist=<בנייה> [--ids=m05,m25] [--steps=m25.s2,m25.s4 (רק השלבים האלה מצולמים)] [--clean (כל הסיפור, בלי צילום: בכל פעם שסצנה מתחילה אין על המסך טלפון או כרטיס של שיחה קודמת, וכשהיא נגמרת הממשק חוזר)] [--paths (עם --clean: גם כישלון, G וטעינה באמצע כל סצנה)]   התמונות: TC3D_SHOTS
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT } from './world_node.mjs';
import { slowPlayer, STUCK } from './slow_player.mjs';
const arg = (k, d = '') => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
// שוטים שבכוונה אינם על הדובר: התקריב על השטר שיוסף קורא, הכיכר המלאה, ויוסף במרפסת המגדלור (כפיל בגובה, השחקן למטה)
const ART = ['m25.04', 'm29.04', 'm30.21'];
const STEPS = { m05: ['m05.s6'], m25: ['m25.s2', 'm25.s4'], m29: ['m29.s2', 'm29.s3'], m30: ['m30.s2', 'm30.s3'], g5: ['g5.s2', 'g5.s3', 'g5.s4', 'g5.s5'] };
const clean = process.argv.includes('--clean'), ALL = Array.from({ length: 30 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'));
const ids = arg('ids', (clean ? ALL : Object.keys(STEPS)).join()).split(','), only = arg('steps').split(',').filter(Boolean);
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'staged')); fs.mkdirSync(SHOTS, { recursive: true });
let n = 0, bad = 0; const ok = (name, c, info) => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name}${info === undefined ? '' : ' — ' + info}`); };
// הפותר של missions.mjs, בגרסה שמחכה: כל T.step עובר דרך __st, שעוצר לצלם ונותן לכל שורה להיאמר עד סופה
const solver = fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8')
  .replace('window.__solveMission = function solveMission', 'window.__solveMission = async function solveMission').replace('const tp = (t, h, center, r0) => {', 'const tp = async (t, h, center, r0) => {')
  .replace(/(?<![\w.])tp\(/g, 'await tp(').replace(/\bT\.step\(/g, 'await window.__st(');
const stepIndex = (id, step) => { for (let c = 1; c <= 6; c++) { const m = JSON.parse(fs.readFileSync(path.join(ROOT, `data/story/missions_ch${c}.json`), 'utf8')).missions.find((x) => x.id === id); if (m) return m.steps.findIndex((x) => x.id === step); } return 0; };
const PAGE = ([steps, clean]) => {
  const T = window.__TC3D, M = T.api('missions'), N = () => T.api('npc'), P = T.api('player'), V = T.api('vehicles'), cam = () => T.api('render').camera();
  const R = window.__stg = { steps, log: [], line: null, t: 0, next: 0, k: 0, idle: 0 };
  const who = () => { const p = P.position(), out = [{ id: 'yosef', x: p.x, y: p.y || 0, z: p.z, car: P.vehicle() }]; for (const id of N().list()) { const g = N().get(id); if (g) out.push({ id, x: g.x, y: g.y, z: g.z, car: g.ride, sit: g.state === 'sit' }); } return out; };
  const proj = (x, y, z) => { const c = cam(), m = c.matrixWorld.elements; if ((x - c.position.x) * -m[8] + (y - c.position.y) * -m[9] + (z - c.position.z) * -m[10] <= 0) return null; const v = c.position.clone().set(x, y, z).project(c); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 }; };
  // הראש האמיתי: עצם הראש של הדמות המצוירת (גובה, ישיבה ופנייה), ואם אין — הערכה לפי הגובה
  const boneOf = (a) => { const g = T.api('render').scene().getObjectByName(a.id === 'yosef' ? 'yosef-root' : 'npc-' + a.id); let b = null; if (g) g.traverse((o) => { if (!b && o.isBone && o.name === 'head') b = o; }); if (!b || a.car) return null; b.updateWorldMatrix(true, false); const e = b.matrixWorld.elements; return Math.hypot(e[12] - a.x, e[14] - a.z) < 1.2 ? { y: e[13] + 0.09, fx: -e[8], fz: -e[10] } : null; };
  function look(l) {
    const c = cam(); c.updateMatrixWorld(); const C = c.position, all = who(), me = all.find((a) => a.id === l.char), out = { id: l.id, char: l.char, kind: l.kind, step: (M.active() || {}).stepId, cam: [C.x, C.y, C.z].map((v) => +v.toFixed(2)), fov: Math.round(c.fov), cine: (document.querySelector('.tcui') || { dataset: {} }).dataset.hud || '', bad: [] };
    for (const a of all) if (Math.hypot(a.x - C.x, a.z - C.z) < 25) a.b = boneOf(a);
    // עוברי אורח שנכנסים לתמונה קרוב למצלמה
    try { for (const q of T.api('peds').near(C.x, C.z, 6) || []) if (Number.isFinite(q.x)) all.push({ id: 'עובר אורח', x: q.x, z: q.z, y: q.y || (me ? me.y : C.y - 1.6), ped: true }); } catch { /* */ }
    const head = (a) => (a.b ? a.b.y : a.y + (a.sit ? 1.15 : 1.6)), sub = document.querySelector('.tcui .sub.on, .subs .on'), sr = sub && sub.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    out.sub = sr ? [sr.left / W, sr.top / H, sr.right / W, sr.bottom / H].map((v) => +v.toFixed(2)) : null;
    out.near = all.filter((a) => !a.ped && Math.hypot(a.x - C.x, a.z - C.z) < 25).map((a) => { const q = proj(a.x, head(a), a.z); return [a.id, +Math.hypot(a.x - C.x, head(a) - C.y, a.z - C.z).toFixed(1), q ? [+q.x.toFixed(2), +q.y.toFixed(2)] : null]; });
    out.lift = me ? +((T.api('city').standLift && T.api('city').standLift(me.x, me.z)) || 0).toFixed(2) : 0;
    const inside = (q, m = 0) => q && q.x > m && q.x < 1 - m && q.y > m && q.y < 1 - m;
    const top = out.cine ? 0.1 : 0, face = (a) => a.b && (() => { const x = C.x - a.x, z = C.z - a.z, L = Math.hypot(x, z) * Math.hypot(a.b.fx, a.b.fz) || 1; return Math.round((Math.acos(Math.max(-1, Math.min(1, (x * a.b.fx + z * a.b.fz) / L))) * 180) / Math.PI); })();
    if (/^(rivi|client)$/.test(l.char) || l.kind === 'radio' || l.kind === 'call' || l.kind === 'msg') out.voice = true; // קול בלבד: אין את מי לראות
    else if (!me && l.char === 'mordechai') out.voice = true; // משדר: אם הוא לא על הבמה, הקול מהרדיו
    else if (!me) out.bad.push('אין דמות כזאת בעולם');
    else {
      const hy = head(me), q = proj(me.x, hy, me.z), dx = me.x - C.x, dy = hy - C.y, dz = me.z - C.z, L = Math.hypot(dx, dy, dz) || 1; out.dist = +L.toFixed(1);
      if (!inside(q, 0.02)) out.bad.push('הדובר מחוץ לתמונה'); else {
        const h = T.api('city').raycast(C, { x: dx / L, y: dy / L, z: dz / L }, L); if (h && h.distance < L - 0.45) out.bad.push('קיר בין המצלמה לדובר');
        if (sr && q.x * W > sr.left && q.x * W < sr.right && q.y * H > sr.top - 6 && q.y * H < sr.bottom) out.bad.push('הכתובית על הפנים');
        { const u = proj(me.x, hy + 0.17, me.z); if (L < 8 && u && u.y < top + 0.005) out.bad.push('הראש נחתך למעלה'); } out.face = face(me); if (out.face > 100) out.bad.push(`רואים את הגב של הדובר (${out.face}°)`);
        if (L > 14) out.bad.push('הדובר רחוק');
        for (const a of all) if (a !== me) { const ax = a.x - C.x, az = a.z - C.z, F = Math.hypot(dx, dz) || 1, k = (ax * dx + az * dz) / F, off = Math.abs(ax * dz - az * dx) / F; if (k > 0.25 && k < F - 0.35 && off < 0.24 && C.y + (dy * k) / F < head(a) + 0.18) out.bad.push(a.id + ' מסתיר את הדובר'); }
      }
    }
    for (const a of all) { const d = Math.hypot(a.x - C.x, a.z - C.z), q = proj(a.x, head(a), a.z); if (d < 0.6 && inside(q)) out.bad.push(a.id + ' צמוד לעדשה'); }
    const seen = all.filter((a) => !a.car && !a.ped && inside(proj(a.x, head(a), a.z)) && Math.hypot(a.x - C.x, a.z - C.z) < 20);
    seen.forEach((a, i) => { for (const b of seen.slice(i + 1)) if (Math.abs(a.y - b.y) < 1.2 && Math.hypot(a.x - b.x, a.z - b.z) < 0.42) out.bad.push(`${a.id} בתוך ${b.id}`);
      for (const v of V.list()) { const s = V.spec(v.type) || {}, dx = a.x - v.x, dz = a.z - v.z, cs = Math.cos(v.heading), sn = Math.sin(v.heading); if (Math.abs(dx * cs + dz * sn) < (s.w || 1.9) / 2 - 0.05 && Math.abs(-dx * sn + dz * cs) < (s.len || 4.6) / 2 - 0.05 && Math.abs(a.y - (v.y || a.y)) < 1.5) out.bad.push(`${a.id} בתוך הרכב ${v.type}`); } });
    return out;
  }
  // --clean: מה עוד רואים מהטלפון ומכרטיסי השיחה רגע אחרי שהמסך עבר למצב סצנה (0.35 שנ' אמיתיות — סוף ההחלקה)
  const junk = () => { const u = document.querySelector('.tcui'), out = []; const op = (e) => { let o = 1; for (let q = e; q && q !== document.body; q = q.parentElement) { const c = getComputedStyle(q); if (c.display === 'none' || c.visibility === 'hidden') return 0; o *= +c.opacity; } return o; };
    for (const [n, s] of [['הטלפון', '.phone-wrap .phone'], ['כרטיס הדיבורית', '.handsfree'], ['כרטיס ההוראות', '.helpl'], ['הודעה', '.notif']]) for (const e of u.querySelectorAll(s)) { const b = e.getBoundingClientRect(); if (b.width > 20 && b.height > 10 && b.top < innerHeight - 6 && b.bottom > 6 && b.left < innerWidth - 6 && b.right > 6 && op(e) > 0.15) { out.push(n); break; } } return out; };
  R.was = false; R.scenes = [];
  async function edge() {
    const u = document.querySelector('.tcui'), now = u.dataset.hud === 'cine', open = R.ph; R.ph = !!u.querySelector('.phone-wrap.on');
    if (now && !R.was) { const a = M.active(), l = M.speaking && M.speaking(); const raf = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); await raf(); await new Promise((r) => setTimeout(r, 350)); await raf(); /* המעבר מתחיל רק בציור הבא — בלי זה מודדים את האמצע שלו */ const o = { step: (a || {}).stepId || 'אחרי ' + R.last, line: l && l.id, before: open, bad: junk() }; R.scenes.push(o); if (o.bad.length) await window.__snap(`clean_${o.step}_${R.scenes.length}`); }
    if (M.active()) R.last = M.active().id; R.was = now;
    if (now && R.stop) { R.stop = false; throw new Error('EDGE'); }
  }
  window.__st = async (ticks) => {
    for (let left = ticks, wait = 0; left > 0 || wait > 0; ) {
      if (clean) { T.step(Math.min(6, left)); left -= 6; await edge(); if (left <= 0) return; continue; }
      T.step(6); left -= 6; if (left <= 0) wait -= 6;
      const l = M.speaking && M.speaking(), a = M.active(), on = l && a && R.steps.includes(a.stepId);
      if (!on) { if (!l) wait = Math.min(wait, 0); R.line = l ? l.id : null; continue; }
      if (R.line !== l.id) { R.line = l.id; R.t = 0; R.next = 54; R.k = 0; }
      R.t += 6; wait = R.t < 60 * 25 ? 6 : 0; // השורה נאמרת עד סופה: הפותר לא לוחץ F באמצע
      if (R.t >= R.next && R.k < 4) { const o = look(l); o.at = +(R.t / 60).toFixed(1); o.n = R.k++; R.next = R.t + 150; R.log.push(o); await window.__snap(`${o.step}_${l.id}_${o.n}_${l.char}`); }
    }
  };
};
const srv = await serve(path.resolve(arg('dist', process.env.TC3D_DIST || 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
// --clean: משפט באמצע על הטלפון, וסצנה מתחילה — בכל אחת מהדרכים שבהן נכנסים למצב סצנה. הטלפון יורד והמשפט ממשיך בכתובית; ושיחה שהרגע נגמרה לא משאירה טלפון
if (clean) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } }); await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await page.goto(srv.url + '?test&rstill&nosave'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
  const callers = ['shabtai', 'zeev', 'yoni', 'shuki', 'yaakov', 'nahum', 'menashe', 'shmuel']; // כל פעם מתקשר אחר: אותו אחד שחוזר מיד ממשיך בדיבורית
  for (const how of ['מנוע הסצנות', 'ui.cine', 'ui.scene', 'הבמה מדליקה לבד']) for (const over of [false, true]) {
    const r = await page.evaluate(async ([how, over, who]) => {
      const T = window.__TC3D, U = T.api('ui'), u = document.querySelector('.tcui'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), id = 'x' + Math.random(), text = 'משפט ארוך שנאמר עכשיו בטלפון';
      const set = (on) => (how === 'ui.cine' ? U.cine(on) : how === 'ui.scene' ? U.scene(on) : how === 'מנוע הסצנות' ? T.emit('scene:cine', { on }) : (u.dataset.hud = on ? 'cine' : ''));
      T.emit('audio:voice-start', { id, lineId: id, who, text, duration: 9, kind: 'call' }); await wait(700); const a = !!u.querySelector('.phone-wrap.on');
      if (over) { T.emit('audio:voice-end', { id }); for (let i = 0; i < 60 && !/הסתיימה/.test((u.querySelector('.call .lbl') || {}).textContent || ''); i++) await wait(50); }
      set(true); await wait(500); const s = u.querySelector('.sub.on .txt'), o = { a, on: !!u.querySelector('.phone-wrap.on'), sub: s ? s.textContent === text : false };
      if (!over) T.emit('audio:voice-end', { id }); await wait(2600); set(false); await wait(300); return o;
    }, [how, over, callers.shift()]);
    ok(`${how}: ${over ? 'שיחה שהרגע נגמרה — הטלפון יורד' : 'באמצע משפט — הטלפון יורד והמשפט ממשיך בכתובית'}`, r.a && !r.on && (over || r.sub), JSON.stringify(r));
  }
  await page.close();
}
for (const id of ids) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), errs = [], stuck = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (STUCK.test(m.text())) stuck.push(m.text().split(': ').pop()); });
  await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await page.exposeFunction('__snap', (name) => page.screenshot({ path: path.join(SHOTS, name + '.png') }).then(() => true, () => false));
  await page.goto(srv.url + '?test&rstill&nosave'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
  if (clean) await page.evaluate(slowPlayer);
  await page.evaluate(solver); await page.evaluate(PAGE, [only.length ? only : STEPS[id] || [], clean]);
  const r = await page.evaluate(async ([id, from]) => { if (from != null) window.__TC3D.api('missions').start(id, { force: true, from }); const r = await window.__solveMission(id, { noStart: from != null, maxTicks: 60 * 1500, patience: 120 }); return { ok: r.ok, why: r.why, forced: r.forced, steps: r.steps, log: window.__stg.log, scenes: window.__stg.scenes }; }, [id, id === 'm05' && !clean ? 6 : null]); // m05: מהמסירה לאלון; הפותר לא מחכה לטעינת האולפן
  if (clean) { // הקולנוע נשאר פתוח: השומר (player/rescue.js) סוגר אחרי 4 שנ' ורושם לקונסול — כל רישום הוא תקלה במקום שבו זה קרה
    ok(`${id}: אחרי כל סצנה ההוראות, המפה והיעד חוזרים`, !stuck.length, [...new Set(stuck)].join(' | '));
    if (process.argv.includes('--paths')) for (const step of [...new Set(r.scenes.map((o) => o.step))].filter((x) => x.startsWith(id + '.'))) for (const way of ['כישלון', 'G', 'טעינה']) {
      stuck.length = 0;
      const q = await page.evaluate(async ([id, from, way]) => {
        const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), R = window.__stg, u = document.querySelector('.tcui');
        T.api('ui').closeChoice && T.api('ui').closeChoice('missions:retry'); if (M.active()) M.abort(true); T.step(60); if (P.vehicle()) { P.exit(true); T.step(40); } R.was = false;
        if (!M.start(id, { force: true, from })) return { why: 'לא התחילה' };
        R.stop = true; try { await window.__solveMission(id, { noStart: true, maxTicks: 60 * 200, patience: 60 }); R.stop = false; return { why: 'הסצנה לא הגיעה מכאן' }; } catch (e) { if (e.message !== 'EDGE') return { why: e.message }; }
        T.step(30); if (way === 'כישלון') M.fail('test'); else if (way === 'G') T.input.tap('mission'); else { T.save('stg'); T.load('stg'); }
        for (let i = 0; i < 110; i++) { T.step(6); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 10)); }
        const a = M.active(); return { on: u.dataset.hud === 'cine', free: P.controlEnabled() && P.cameraMode() !== 'cut' && !(M.speaking && M.speaking()), step: a && a.stepId, objective: a && a.objective };
      }, [id, stepIndex(id, step), way]);
      if (q.why) { console.log(`  ${step} · ${way}: ${q.why}`); continue; }
      ok(`${step} · ${way} באמצע הסצנה: לא נשארים בקולנוע`, !stuck.length && !(q.on && q.free), JSON.stringify({ ...q, stuck: stuck.slice(0, 2) }));
    }
    const b = r.scenes.filter((o) => o.bad.length); ok(`${id}: ${r.scenes.length} סצנות מתחילות במסך נקי${r.scenes.some((o) => o.before) ? ` (ב-${r.scenes.filter((o) => o.before).length} הטלפון היה פתוח רגע קודם)` : ''}`, !b.length && !errs.length, b.map((o) => `${o.step}${o.line ? ' ' + o.line : ''}: ${o.bad.join(', ')}`).concat(r.ok ? [] : ['לא נגמרה: ' + r.why.slice(0, 160)], errs.slice(0, 2)).join(' | ')); await page.close(); continue; }
  console.log(`— ${id}: ${r.log.length} צילומים`); ok(`${id}: המשימה נגמרה`, r.ok && !errs.length, [r.why, ...r.forced, ...errs.slice(0, 2)].filter(Boolean).join(' | ').slice(0, 400));
  for (const o of r.log) { if (ART.includes(o.id)) o.bad = o.bad.filter((b) => !/מחוץ לתמונה|רחוק/.test(b)); ok(`${o.step} ${o.id} ${o.char} (${o.at} שנ')`, !o.bad.length, `${o.bad.join(' · ') || (o.voice ? 'קול בלבד' : 'תקין')}${o.dist ? ' · ' + o.dist + " מ'" : ''}${o.cine ? '' : ' · בלי מצב סצנה'}`); if (o.bad.length || process.argv.includes('--full')) console.log('    ' + JSON.stringify({ cam: o.cam, fov: o.fov, sub: o.sub, near: o.near }).slice(0, 700)); }
  await page.close();
}
await browser.close(); console.log(`${n - bad}/${n} עברו · צילומים: ${SHOTS}`); process.exit(bad ? 1 : 0);
