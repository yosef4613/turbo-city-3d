// בדיקת ערכת הפעולות (src/systems/missions/actions/kit.js): give · take · put · cable · fit · open · search · peek · hide.
// משימות ניסיון נרשמות עם missions.register ומשוחקות כמו שחקן: הולכים אל המטרה, F, מחזיקים F. לכל פעולה — האם הושלמה,
// מה קרה (mission:action), ומה רואים (צילום). אחר כך: ביטול באמצע, repair, save/restore, חפץ שנעלם, חדר (y), וניקוי מלא.
// שימוש: node tests/missions/kit.mjs [--no-build] [--dist=<תיקייה>] [--only=take,cable] [--no-shots]
// צילומים: $TC3D_SHOTS או ‎/tmp/w68/shots-kit
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serve } from '../../tools/serve.mjs';
import { collect, withChapters, makeHooksFor, worldInit, worldTick, worldDispose } from '../../src/systems/missions/actions/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const arg = (k) => (argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);
const only = arg('only').split(',').filter(Boolean);
const DIST = path.resolve(arg('dist') || process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const SHOTS = path.resolve(process.env.TC3D_SHOTS || '/tmp/w68/shots-kit');
const noShots = argv.includes('--no-shots');
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (n, c, info = '') => { if (c) pass++; else fail++; console.log(`${c ? '✓' : '✗'} ${n}${c || !info ? '' : ' — ' + info}`); };
const want = (k) => !only.length || only.includes(k);

// ---------- 1. איסוף קובצי הפרקים (Node, בלי דפדפן) ----------
if (want('index')) {
  const log = [], warns = [], w0 = console.warn;
  console.warn = (t) => warns.push(t);
  const boom = () => { throw new Error('x'); };
  const g = collect({
    './ch2_b.js': { HANDLERS: { b: { enter: () => log.push('b') }, t: { enter: boom } }, HOOKS: { 's.1': { enter: () => log.push('h2'), tick: () => 'done' } }, WORLD: { init: () => log.push('w2'), tick: () => log.push('t2'), dispose: () => log.push('d2') } },
    './ch1_a.js': { HANDLERS: { b: { enter: () => log.push('b1') } }, HOOKS: { '*': { enter: () => log.push('*') }, 's.1': { enter: () => log.push('h1'), exit: boom } }, WORLD: { init() {}, tick: boom, dispose: () => log.push('d1') } },
    './ch3_bad.js': { HANDLERS: 5, HOOKS: { 's.1': 7 } },
    './ch4_bad.js': { get HANDLERS() { throw new Error('ייצוא שבור'); } },
  });
  ok('index: HANDLERS, HOOKS ו-WORLD נאספים; קובץ שבור מדולג והשאר נטענים', g.handlers.b && g.hooks['s.1'].length === 2 && g.worlds.length === 2 && g.files.join() === './ch1_a.js,./ch2_b.js,./ch3_bad.js', g.files.join());
  const find = makeHooksFor(g.hooks);
  ok("index: hooksFor — '*' קודם, אותו מערך בכל קריאה", find('s.1') === find('s.1') && find('s.1').length === 3 && find('s.1')[0] === g.hooks['*'][0] && find('אחר').length === 1 && find('toString').length === 1);
  const W = withChapters({ t: { enter: () => log.push('t'), tick: () => null, exit: () => log.push('x') } }, g, find);
  W.t.enter({}, { id: 's.1' }, {}, {});
  const r = W.t.tick({}, { id: 's.1' }, {}, {}, 0.1);
  W.t.exit({}, { id: 's.1' }, {}, {});
  ok('index: התוספת רצה אחרי השלב, done מסיים, ושגיאה בתוספת לא עוצרת', log.join() === 't,*,h1,h2,x' && r === 'done', log.join());
  log.length = 0;
  W.b.enter({}, { id: 'q' }, {}, {});
  ok('index: התנגשות שם — אזהרה, הראשון נשאר, וסוג של המנוע לא נדרס', log.join() === 'b1,*' && warns.filter((x) => /כבר/.test(x)).length === 2, log.join() + ' ' + warns.length);
  log.length = 0;
  worldInit({}, g.worlds);
  for (let i = 0; i < 125; i++) worldTick(1 / 60, g.worlds);
  worldDispose(g.worlds);
  ok('index: WORLD — tick כל חצי שנייה, ושגיאה מכבה רק את הקובץ שלה', log.join() === 'w2,d1,t2,t2,t2,t2,d2' || log.join() === 'w2,t2,d1,t2,t2,t2,d2', log.join());
  console.warn = w0;
}

// ---------- 2. משימות הניסיון ----------
const L = (id, char, text) => ({ id: 'kit.' + id, char, text });
// shots: [שלב, שניות אחרי הלחיצה, שם]
const CASES = [
  { id: 'take', acts: ['take:parcel', 'take:keys'], near: 'old_town_market', steps: [
    { id: 'k.take', type: 'take', at: 'old_town_market', prop: { kind: 'parcel', label: 'הארגז', shape: 'crate', size: [0.5, 0.36, 0.38] }, keep: true },
    { id: 'k.take2', type: 'take', at: 'old_town_market', prop: { kind: 'keys', label: 'המפתחות' }, spot: 'table' }],
    shots: [['k.take', 0, 'take_0_before'], ['k.take', 0.72, 'take_1_bend'], ['k.take', 1.9, 'take_2_hold'], ['k.take2', 0.7, 'take_3_table']] },
  { id: 'put', acts: ['place:generator'], near: 'city_square', steps: [
    { id: 'k.put', type: 'put', at: 'city_square', prop: { kind: 'generator', label: 'הגנרטור' } }],
    shots: [['k.put', 0, 'put_0_mark'], ['k.put', 0.8, 'put_1_lower'], ['k.put', 1.7, 'put_2_done']] },
  { id: 'give', acts: ['receive:briefcase', 'give:briefcase', 'receive:paper'], near: 'garage_turbo', steps: [
    { id: 'k.give', type: 'give', from: 'zeev', to: 'yosef', at: 'garage_turbo', prop: { kind: 'briefcase', label: 'התיק' }, lines: [L('1', 'zeev', 'קח את התיק, ושמור עליו.')] },
    { id: 'k.give2', type: 'give', from: 'yosef', to: 'alon', at: 'garage_turbo', prop: { kind: 'briefcase', label: 'התיק' } },
    { id: 'k.give3', type: 'give', from: 'rivi', to: 'yosef', at: 'garage_turbo', prop: { kind: 'paper', label: 'המכתב' } }],
    shots: [['k.give', 0, 'give_0_wait'], ['k.give', 1.3, 'give_1_pass'], ['k.give2', 1.35, 'give_2_to_alon'], ['k.give2', 2.5, 'give_3_alon_holds'], ['k.give3', 0.9, 'give_4_table']] },
  { id: 'cable', acts: ['grab:plug', 'cable:cable'], near: 'promenade', steps: [
    { id: 'k.cable', type: 'cable', a: 'promenade', b: null, label: 'כבל החשמל', seconds: 2.4 }],
    shots: [['k.cable', 0, 'cable_0_before'], ['k.cable', 1.4, 'cable_1_grab'], ['walk', 0, 'cable_2_drag'], ['k.cable+', 1.2, 'cable_3_plug'], ['k.cable+', 2.3, 'cable_4_lit']] },
  { id: 'fit', acts: ['fit:gear', 'tighten:gear'], near: 'garage_turbo', steps: [
    { id: 'k.fit', type: 'fit', at: 'garage_turbo', prop: { kind: 'gear', label: 'גלגל השיניים', r: 0.2 }, into: 'המנוע', turns: 4 }],
    shots: [['k.fit', 0, 'fit_0_carry'], ['k.fit', 1.0, 'fit_1_insert'], ['k.fit+', 1.5, 'fit_2_turn'], ['k.fit+', 3.0, 'fit_3_tight']] },
  { id: 'open', acts: ['open:door', 'open:hatch', 'open:trunk', 'take:paper', 'open:gate'], near: 'archive', steps: [
    { id: 'k.door', type: 'open', at: 'archive', what: 'door', reveal: { kind: 'speaker', label: 'הרמקול' } },
    { id: 'k.hatch', type: 'open', at: 'promenade', what: 'hatch', reveal: 'briefcase' },
    { id: 'k.chest', type: 'open', at: 'old_town_market', what: 'chest', reveal: { kind: 'paper', label: 'המפה' }, take: true },
    { id: 'k.gate', type: 'open', at: 'city_square', what: 'gate' }],
    shots: [['k.door', 0, 'open_0_door'], ['k.door', 1.1, 'open_1_door'], ['k.door', 2.6, 'open_2_door_reveal'], ['k.hatch', 1.4, 'open_3_hatch'], ['k.hatch', 3.0, 'open_4_hatch_reveal'], ['k.chest', 2.6, 'open_5_chest'], ['k.gate', 2.0, 'open_6_gate']] },
  { id: 'search', acts: null, near: 'old_town_market', steps: [
    { id: 'k.search', type: 'search', at: 'old_town_market', spots: ['crate', 'drawer', 'bin', 'sacks'], found: { kind: 'keys', label: 'המפתח' } }],
    shots: [['k.search', 0, 'search_0'], ['k.search', 0.9, 'search_1_react'], ['k.search', 1.5, 'search_2_rummage']] },
  { id: 'peek', acts: ['peek:null', 'peeked:null'], near: 'garage_turbo', steps: [
    { id: 'k.peek', type: 'peek', at: 'garage_turbo', look: 'gideon', seconds: 4, show: [{ char: 'guard1', look: 'worker' }] }],
    shots: [['k.peek', 0, 'peek_0'], ['k.peek', 1.5, 'peek_1_corner'], ['k.peek', 3.4, 'peek_2_view']] },
  { id: 'hide', acts: ['hide:cover', 'hidden:null', 'hide:cover', 'hidden:null'], near: 'city_square', steps: [
    { id: 'k.hide', type: 'hide', at: 'city_square', r: 1.8, from: 'guard2', seconds: 8 },
    { id: 'k.hide2', type: 'hide', at: 'mega_motors', from: 'mm_black_suv', seconds: 9 }],
    shots: [['k.hide', 0, 'hide_0'], ['k.hide', 2.4, 'hide_1_cut'], ['k.hide', 4.9, 'hide_2_pass'], ['k.hide2', 3.2, 'hide_3_car'], ['k.hide2', 6, 'hide_4_car']] },
];

if (!argv.includes('--no-build') && !arg('dist') && !process.env.TC3D_DIST) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const server = await serve(DIST, 0);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const BIG = { width: 960, height: 540 }, SMALL = { width: 192, height: 108 };
try {
  const page = await browser.newPage({ viewport: SMALL, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test=missions&tod=' + (arg('tod') || '11'));
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
  await page.addStyleTag({ content: '.mbrief{display:none!important}' }); // כרטיס ההוראות מסתיר חצי צילום
  await page.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player');
    T.step(20);
    const K = (window.__kit = { n0: 0, presses: 0 });
    // משימה חדשה: יוסף ברגל, 9 מ' מהמקום
    K.start = (id, steps, near) => {
      if (M.active()) M.abort();
      if (P.vehicle()) P.exit();
      T.step(50);
      if (near) { const p = typeof near === 'string' ? T.api('world').poi(near) : near; P.teleport(p.x, p.z, p.heading || 0); T.step(5); }
      const h = M.realState().hist; K.n0 = h.length ? h[h.length - 1].n : 0; K.id = 'kit_' + id; K.presses = 0;
      M.register({ id: K.id, title: 'ניסיון: ' + id, start: { after: ['never'] }, steps });
      const r = M.start(K.id, { force: true });
      T.step(2);
      return r;
    };
    K.acts = () => (M.realState().hist || []).filter((e) => e.n > K.n0 && e.id === K.id).map((e) => e.action + ':' + e.prop);
    // צעד אחד של "שחקן": יוצא מהרכב, הולך אל המטרה, לוחץ F. מחזיר מה קרה
    K.go = (walk) => {
      const a = M.active();
      if (!a || a.id !== K.id) return { over: true };
      if (a.need === 'foot') { P.exit(); T.step(50); return { a }; }
      if (a.need === 'vehicle') { const V = T.api('vehicles'), v = a.needVid && V.get(a.needVid); if (v) { P.teleport(v.x + 1.2, v.z, v.heading); T.step(1); P.enter(a.needVid); T.step(120); } else T.step(10); return { a, walked: true }; }
      if (a.target) {
        const p = P.position(), d = Math.hypot(a.target.x - p.x, a.target.z - p.z);
        if (walk && d < 30 && d > 2) { const h = Math.atan2(a.target.x - p.x, -(a.target.z - p.z)); P.teleport(p.x + Math.sin(h) * d * walk, p.z - Math.cos(h) * d * walk, h); } else P.teleport(a.target.x, a.target.z, p.heading);
        T.step(3);
        return { a, walked: true };
      }
      if (/^[EF] — /.test(a.objective)) return { a, ready: true };
      T.step(10);
      return { a };
    };
    K.press = () => { K.presses++; return M.trigger('interact'); };
    K.fx = () => { const sc = T.api('render').scene(), n = (k) => { const g = sc.getObjectByName(k); return g ? g.children.length : 0; }; const N = T.api('npc'); return { root: !!sc.getObjectByName('real-actions'), left: n('real-actions-left'), npcs: N ? N.list() : [], ctrl: P.controlEnabled(), pose: P.action(), cut: !!P.cutNow(), guiding: P.guiding(), bar: M.realState().bar, geos: T.api('render').renderer().info.memory.geometries, progs: T.api('render').renderer().info.programs.length }; };
  });
  const frames = async (sec) => { await page.setViewportSize(SMALL); await page.evaluate((n) => { for (let i = 0; i < n; i++) window.__TC3D.step(1); }, Math.round(sec * 60)); };
  const snap = async (name) => { if (noShots) return; await page.setViewportSize(BIG); await page.evaluate(() => window.__TC3D.step(1)); await page.screenshot({ path: path.join(SHOTS, name + '.png'), timeout: 90000 }); await page.setViewportSize(SMALL); };

  const fx0 = await page.evaluate(() => window.__kit.fx());
  for (const C of CASES) {
    if (!want(C.id)) continue;
    const steps = JSON.parse(JSON.stringify(C.steps));
    if (C.id === 'cable') { const p = await page.evaluate(() => { const w = window.__TC3D.api('world').poi('promenade'); return { x: w.x, z: w.z }; }); steps[0].b = { x: p.x, z: p.z + 13, approx: true }; }
    ok(`${C.id}: מתחילה`, await page.evaluate(([i, s, n]) => window.__kit.start(i, s, n), [C.id, steps, C.near]));
    const objs = new Set();
    let guard = 0, done = false, dragShot = false, forced = '';
    const pressed = {};
    while (guard++ < 160) {
      const r = await page.evaluate((w) => window.__kit.go(w), C.id === 'cable' ? 0.5 : 0);
      if (r.over) { done = true; break; }
      objs.add(r.a.objective);
      if (C.id === 'cable' && r.a.phase === 'drag' && r.walked && !dragShot) { dragShot = true; const s = C.shots.find((x) => x[0] === 'walk'); await frames(0.5); await snap(s[2]); continue; }
      if (!r.ready) continue;
      const sid = r.a.stepId, k = (pressed[sid] = (pressed[sid] || 0) + 1);
      const key = sid + (k > 1 && C.id !== 'search' ? '+' : ''), shots = (C.shots || []).filter((x) => x[0] === key && (k <= 2) && !(C.id === 'search' && k > 1));
      let t = 0;
      if (shots.some((x) => x[1] === 0)) { await frames(0.9); await snap(shots.find((x) => x[1] === 0)[2]); }
      await page.evaluate(() => window.__kit.press());
      for (const [, at, name] of shots.filter((x) => x[1] > 0)) { await frames(at - t); t = at; await snap(name); }
      if (C.id === 'search' && !noShots) { await frames(2.45 - t); if ((await page.evaluate(() => window.__kit.acts())).some((x) => /^found/.test(x))) await snap('search_3_found'); }
      // עד שהשלב הפנימי נגמר
      const f = await page.evaluate(() => { const T = window.__TC3D, M = T.api('missions'); let n = 0; const o = []; while (n++ < 60 * 40 / 10) { T.step(10); const a = M.active(); if (!a) break; if (o[o.length - 1] !== a.objective) o.push(a.objective); if (/^F — /.test(a.objective) || a.target || a.need) break; } return { n, o }; });
      f.o.forEach((x) => objs.add(x));
      if (f.n > 239) { forced = sid; break; }
    }
    const acts = await page.evaluate(() => window.__kit.acts());
    ok(`${C.id}: הושלמה (${acts.join(' ')})`, done && !forced, forced || JSON.stringify(await page.evaluate(() => window.__TC3D.api('missions').active())));
    if (C.acts) ok(`${C.id}: הפעולות קרו`, acts.join(' ') === C.acts.join(' '), 'צפוי ' + C.acts.join(' '));
    const long = [...objs].filter((o) => o.length > 58);
    ok(`${C.id}: מטרות קצרות ומתחלפות`, objs.size > 1 && !long.length, long.join(' | '));
    console.log('   ' + [...objs].join(' | '));
  }

  // ---------- 3. עמידות ----------
  // משחק עד הסוף, בלי צילומים: {ok, n}
  await page.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), K = window.__kit;
    K.finish = (max = 400) => { let n = 0; while (n++ < max) { const r = K.go(0); if (r.over) return { ok: true, n }; if (r.ready) { K.press(); T.step(30); } } return { ok: false, n, a: M.active() }; };
    K.to = (cond, max = 200) => { let n = 0; while (n++ < max) { const a = M.active(); if (!a) return false; if (cond(a)) return true; const r = K.go(0); if (r.ready) { if (cond(M.active())) return true; K.press(); T.step(30); } } return false; };
    K.save = () => { const q = {}; M.trigger('kit:save', q); return JSON.parse(JSON.stringify(q.out || null)); };
    K.clean = () => { const f = K.fx(), bad = []; if (f.root) bad.push('root'); if (!f.ctrl) bad.push('שליטה'); if (f.pose) bad.push('תנוחה ' + f.pose); if (f.cut) bad.push('מצלמה'); if (f.bar) bad.push('פס'); if (f.guiding) bad.push('guide'); return bad.join(','); };
  });
  const P1 = 'city_square';
  const ONE = {
    take: { type: 'take', at: P1, prop: { kind: 'jerrycan', label: 'הג׳ריקן' } },
    put: { type: 'put', at: P1, prop: 'sack', spot: [1, 0] },
    give: { type: 'give', from: 'shuki', at: P1, prop: 'keys' },
    cable: { type: 'cable', a: P1, b: 'near', label: 'הכבל', seconds: 1.5 },
    fit: { type: 'fit', at: P1, prop: 'speaker', into: 'העמוד', turns: 3 },
    open: { type: 'open', at: P1, what: 'chest', reveal: 'paper' },
    search: { type: 'search', at: P1, spots: 4, found: 'keys', right: 2 },
    peek: { type: 'peek', at: P1, look: 'mall', seconds: 2 },
    hide: { type: 'hide', at: P1, from: 'guard9', seconds: 4 },
  };
  const DEEP = { cable: 'drag', fit: 'tight' };
  await page.setViewportSize(SMALL);
  for (const [k, S] of Object.entries(ONE)) {
    if (!want(k)) continue;
    const step = { id: 'one.' + k, ...S };
    if (step.b === 'near') { const p = await page.evaluate((n) => { const w = window.__TC3D.api('world').poi(n); return { x: w.x, z: w.z }; }, P1); step.b = { x: p.x + 9, z: p.z + 3, approx: true }; }
    const r = await page.evaluate(({ k, step, near, deep }) => {
      const T = window.__TC3D, M = T.api('missions'), K = window.__kit, P = T.api('player'), N = T.api('npc'), o = {};
      // ביטול באמצע הפעולה
      K.start('ab_' + k, [step], near);
      K.to((a) => /^F — /.test(a.objective));
      K.press(); T.step(40);
      o.mid = K.fx();
      M.abort(); T.step(40);
      o.abort = K.clean();
      // שמירה בשלב פנימי ← משימה חדשה ← שחזור ← עד הסוף
      K.start('sv_' + k, [step], near);
      if (deep) o.deep = K.to((a) => a.phase === deep);
      else if (k === 'search') { K.to((a) => /^F — /.test(a.objective)); K.press(); T.step(170); } else if (k === 'open') { K.to((a) => /^F — /.test(a.objective)); T.input.hold('action'); T.step(50); T.input.release('action'); T.step(20); }
      if (deep === 'tight') { K.to((a) => /^F — /.test(a.objective)); T.input.hold('action'); T.step(70); T.input.release('action'); T.step(20); }
      o.data = K.save();
      o.before = M.active() && M.active().objective;
      M.abort(); T.step(30);
      K.start('rs_' + k, [step], near);
      o.restored = M.trigger('kit:restore', { data: o.data });
      T.step(5);
      o.after = K.save();
      o.fin1 = K.finish();
      T.step(30);
      // תיקון: פעם אחת במקום, פעם שנייה המקום עובר אל יוסף; וחפץ/דמות שנעלמו
      K.start('rp_' + k, [step], near);
      if (deep) K.to((a) => a.phase === deep);
      const d0 = K.save();
      M.trigger('kit:repair'); T.step(5);
      o.phase1 = K.save().phase === d0.phase;
      M.trigger('kit:repair'); T.step(5);
      { const a = M.active(), p = P.position(); o.near = !a.target || Math.hypot(a.target.x - p.x, a.target.z - p.z) < 14; }
      const sc = T.api('render').scene(), rt = sc.getObjectByName('real-actions');
      if (rt) for (const g of rt.children.slice()) if (/^real-prop/.test(g.name)) rt.remove(g);
      if (k === 'give') N.despawn('shuki');
      T.step(90);
      o.fin2 = K.finish();
      T.step(60);
      o.clean = K.clean();
      return o;
    }, { k, step, near: P1, deep: DEEP[k] || null });
    ok(`${k}: ביטול באמצע — הכול חוזר`, !r.abort, r.abort);
    ok(`${k}: save/restore (${JSON.stringify(r.data)})`, r.restored && r.after.phase === r.data.phase && r.fin1.ok, JSON.stringify({ a: r.after, f: r.fin1, d: r.deep }));
    ok(`${k}: repair פעמיים וחפצים שנעלמו — נגמרת`, r.phase1 && r.near && r.fin2.ok, JSON.stringify({ p: r.phase1, n: r.near, f: r.fin2 }));
    ok(`${k}: ניקוי בסוף`, !r.clean, r.clean);
  }
  if (want('hide')) {
    const r = await page.evaluate((near) => {
      const T = window.__TC3D, M = T.api('missions'), K = window.__kit, P = T.api('player');
      K.start('early', [{ id: 'e', type: 'hide', at: near, seconds: 5 }], near);
      K.to((a) => /^F — /.test(a.objective)); K.press(); T.step(120);
      const in1 = M.active().objective, p = P.position();
      P.teleport(p.x + 7, p.z, 0); T.step(5);
      const out = M.active();
      return { in1, out: out && out.phase, fin: K.finish() };
    }, P1);
    ok('hide: יציאה מוקדמת מאפסת רק את ההסתתרות', /הישאר/.test(r.in1) && r.out === 'walk' && r.fin.ok, JSON.stringify(r));
  }
  // מקום רחוק: קודם נוסעים, הסמן על המקום, וברגל רק כשמגיעים. גם install ו-inspect של real.js
  if (want('far')) for (const S of [{ type: 'install', at: 'garage_turbo', prop: { kind: 'speaker' }, seconds: 1, label: 'הרכב' }, { type: 'inspect', at: 'garage_turbo', prop: { kind: 'parcel', label: 'הארגז' } }, { type: 'take', at: 'garage_turbo', prop: 'keys' }]) {
    const r = await page.evaluate((S) => {
      const T = window.__TC3D, M = T.api('missions'), K = window.__kit, P = T.api('player'), V = T.api('vehicles'), g = T.api('world').poi('garage_turbo'), o = {};
      K.start('far_' + S.type, [{ id: 'far.' + S.type, ...S }], 'mall');
      let a = M.active(); o.need0 = a.need; o.veh = a.needVid;
      const v = a.needVid && V.get(a.needVid); if (v) { P.teleport(v.x + 1.2, v.z, 0); T.step(1); P.enter(a.needVid); T.step(150); }
      a = M.active(); o.need1 = a.need || null; o.obj1 = a.objective; o.d1 = a.target && Math.hypot(a.target.x - g.x, a.target.z - g.z);
      if (a.target) { P.teleport(a.target.x, a.target.z, 0); T.step(40); }
      a = M.active(); o.need2 = a.need || null; o.tg2 = !!a.target;
      o.fin = K.finish(); T.step(30);
      return o;
    }, S);
    ok(`רחוק: ${S.type} — "${r.obj1}", סמן במקום, ואז ברגל`, r.need0 === 'vehicle' && !r.need1 && /^סע/.test(r.obj1) && r.d1 < 90 && r.need2 === 'foot' && r.tg2 && r.fin.ok, JSON.stringify(r));
  }
  // inspect: המצלמה תמיד בצד שהחפץ פונה אליו — גם כשניגשים מאחור. שלבים של הבדיקה עצמה: בסיפור השלבים האלה כבר פעולות אחרות
  // (m12.s2 — ch3_ring, ‏m16.s4 — port_stamp), והפעולה inspect נשארה כללית
  if (want('face')) for (const [sid, kind, at] of [['האבן', 'stone_rose', { x: 1475.3, z: 1732.8, near: 'old_town_market' }], ['המכולה', 'container', { x: 1408, z: 2795.6, near: 'port_gate' }]]) {
    const step = { id: 'face.' + kind, type: 'inspect', hint: 'בדוק', at, prop: { kind, label: sid }, lines: [], onDone: [] };
    for (const back of [false, true]) {
      const r = await page.evaluate(({ step, kind, back }) => {
        const T = window.__TC3D, M = T.api('missions'), K = window.__kit, P = T.api('player');
        const w = step.at, near = T.api('world').poi(w.near);
        K.start('face', [step], near);
        K.to((a) => !a.need && (a.target ? a.target.radius < 5 : true), 60);
        const g = T.api('render').scene().getObjectByName('real-prop-' + kind);
        g.updateWorldMatrix(true, false);
        const e = g.matrixWorld.elements, f = { x: e[8], z: e[10] };
        if (back) { P.teleport(e[12] - f.x * 2.2, e[14] - f.z * 2.2, 0); T.step(5); }
        K.to((a) => /^F — /.test(a.objective), 60); K.press(); T.step(3);
        const c = P.cutNow();
        return { cam: c && (c.x - e[12]) * f.x + (c.z - e[14]) * f.z };
      }, { step, kind, back });
      await frames(2.6); await snap(`face_${kind}_${back ? 'back' : 'front'}`);
      const e = await page.evaluate(() => { const K = window.__kit, r = K.finish(); window.__TC3D.step(30); return { r, c: K.clean() }; });
      ok(`inspect ${sid}${back ? ' (ניגשו מאחור)' : ''}: המצלמה מול הפנים של החפץ`, r.cam > 0.3 && e.r.ok, JSON.stringify({ r, e }));
    }
  }
  // ---------- 4. גובה (y) בלי הצמדה, ובתוך חדר ----------
  if (want('room')) {
    const r = await page.evaluate((near) => {
      const T = window.__TC3D, M = T.api('missions'), K = window.__kit, P = T.api('player');
      const w = T.api('world').poi(near); P.teleport(w.x, w.z, 0); T.step(5);
      const p = P.position();
      K.start('y', [{ id: 'y', type: 'take', at: { x: p.x + 3, y: p.y + 1.1, z: p.z, h: 0 }, prop: { kind: 'keys' } }], near);
      const q = M.realState().props.find((x) => x.kind === 'keys');
      const o = { dy: q && Math.abs(q.y - p.y - 1.1), fin: K.finish() };
      return o;
    }, P1);
    ok('y: החפץ בגובה שנכתב, בלי הצמדה, והפעולה נגמרת', r.dy < 0.03 && r.fin.ok, JSON.stringify(r));
    // בתוך הבית של יוסף: ההולך של הבית, חפץ מול הפנים, F
    await page.evaluate(() => { const T = window.__TC3D; T.api('home').enter(); for (let i = 0; i < 60; i++) T.step(1); });
    const pos = await page.evaluate(() => window.__TC3D.api('player').puppetPos());
    ok('חדר: יוסף בפנים', !!pos, JSON.stringify(pos));
    if (pos) {
      const h = pos.heading, at = { x: pos.x + Math.sin(h) * 1.1, y: pos.y, z: pos.z - Math.cos(h) * 1.1, h: h + Math.PI };
      const steps = [{ id: 'r1', type: 'take', at, prop: { kind: 'briefcase', label: 'התיק' }, spot: 'table', keep: true }, { id: 'r2', type: 'open', at, what: 'chest', reveal: 'paper' }];
      await page.evaluate((steps) => { const K = window.__kit, T = window.__TC3D, M = T.api('missions'); K.id = 'kit_room'; M.register({ id: 'kit_room', title: 'חדר', start: { after: ['never'] }, steps }); M.start('kit_room', { force: true }); T.step(3); }, steps);
      await frames(0.6); await snap('room_0');
      const o1 = await page.evaluate(() => { const a = window.__TC3D.api('missions').active(); return a && a.objective; });
      ok('חדר: קרוב לחפץ ואפשר לפעול', /^F — /.test(o1 || ''), o1);
      await page.evaluate(() => window.__kit.press()); await frames(0.8); await snap('room_1_take'); await frames(2);
      await page.evaluate(() => window.__kit.press()); await frames(1.5); await snap('room_2_open'); await frames(3);
      const e = await page.evaluate(() => { const T = window.__TC3D, a = T.api('missions').active(), inR = !!T.api('player').puppetPos(); if (a) T.api('missions').abort(); T.api('home').exit(); T.step(30); return { a, inR, clean: window.__kit.clean() }; });
      ok('חדר: שתי הפעולות הושלמו בפנים', !e.a && e.inR && !e.clean, JSON.stringify(e));
    }
  }
  // ---------- 5. ניקוי מלא: מתרחקים 400 מ' ----------
  {
    const r = await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'), p = P.position(); if (T.api('missions').active()) T.api('missions').abort(); const w = T.api('world').poi('mall'); P.teleport(w.x, w.z, 0); void p; for (let i = 0; i < 40; i++) T.step(20); for (let i = 0; i < 900; i++) T.step(1); return window.__kit.fx(); });
    const mine = r.npcs.filter((x) => /guard|passer|peek_/.test(x));
    ok('ניקוי: אין חפצים, אין דמויות שהבאנו, השליטה והמצלמה חופשיות', !r.root && !r.left && !mine.length && r.ctrl && !r.cut && !r.pose, JSON.stringify(r));
    console.log(`   גאומטריות: ${fx0.geos} → ${r.geos} · תוכניות שיידר: ${fx0.progs} → ${r.progs}`);
  }
  const se = await page.evaluate(() => { const e = window.__TC3D.errors(); return Object.entries(e).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')); });
  ok('אין שגיאות מערכת', !se.length, se.join(' | '));
  ok('אין שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
} finally {
  await browser.close();
  if (server.close) await server.close();
}
console.log(`\n${pass}/${pass + fail} עברו · צילומים: ${SHOTS}`);
process.exit(fail ? 1 : 0);
