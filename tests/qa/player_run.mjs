#!/usr/bin/env node
// "ריצת שחקן" — 10 דקות משחק (זמן סימולציה) במצב ?test: נהיגה בכל הרובעים, הליכה ברגל ומשימה.
// בודקת: אין שגיאות קונסול/מערכות · אין נפילה מתחת לקרקע · אין רכב תקוע לנצח (של השחקן ושל התנועה) ·
// אין דליפת זיכרון (renderer.info.memory + JS heap — באותה נקודה בהתחלה ובסוף) · אין קפיצות זמן מעל 500 מ"ש.
// צריך dist בנוי (npm run build). שימוש:
//   node tests/qa/player_run.mjs [--minutes 10] [--tod 15] [--weather rain] [--headed] [--report out.json]
// קוד יציאה 0 = הכול עבר. בלי צילומים במאגר (TC3D_SHOTS או <tmp>/tc3d_shots/qa).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'qa'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) throw new Error('הצילומים חייבים להיות מחוץ למאגר');
fs.mkdirSync(SHOTS, { recursive: true });
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const MINUTES = Number(arg('--minutes', 10));
const TOD = Number(arg('--tod', 15));
const WEATHER = arg('--weather', '');
const STEPS_TOTAL = Math.round(MINUTES * 60 * 60); // 60 צעדים לשנייה
const CHUNK = Number(arg('--chunk', 30)); // צעדים לכל קריאה (ופריים אחד) — 0.5 שנ'; ב-swiftshader הציור הוא רוב הזמן
const HITCH_MS = 500;

// הסדר: מתחילים במרכז, עוברים בכל 7 הרובעים העירוניים (+ אי וכפר), חוזרים למרכז (בדיקת זיכרון באותה נקודה).
const LEGS = [
  { name: 'מרכז העסקים', poi: 'city_square', to: 'mall' },
  { name: 'העיר העתיקה', poi: 'old_town_market', to: 'fire_station' },
  { name: 'המרינה והטיילת', poi: 'marina', to: 'promenade' },
  { name: 'האי', poi: 'island_harbor', to: 'island_bridge' },
  { name: 'הנמל ושדה התעופה', poi: 'port_gate', to: 'airport_terminal' },
  { name: 'הספורט', poi: 'stadium', to: 'gas_station_3' },
  { name: 'הפרברים', poi: 'gas_station_4', to: 'hospital' },
  { name: 'הגבעות', poi: 'hills_road_top', to: 'gas_station_2' },
  { name: 'הכפר והכביש הטבעתי', poi: 'ring_road_north', to: 'radio_station' },
  { name: 'חזרה למרכז', poi: 'city_square', to: 'mall', memCheck: true },
];

const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({
  headless: !argv.includes('--headed'),
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'],
});
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const consoleErrors = [];
// מדידת הזיכרון אחרי איסוף זבל: בלי זה נמדד גם מה שעוד לא פונה, ואותה בנייה נתנה פעם 682 ופעם 814 מ"ב
const cdp = await page.context().newCDPSession(page);
const mem = async () => { for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage'); return page.evaluate(() => window.__QA.mem()); };
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message.slice(0, 300)));
page.on('requestfailed', (r) => consoleErrors.push('requestfailed: ' + r.url()));
page.on('crash', () => { consoleErrors.push('הדף קרס (crash)'); console.log('!! הדף קרס'); });
await page.goto(`${server.url}?test&nosave&tod=${TOD}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });

// כלי עזר בתוך הדף
await page.evaluate(({ weather }) => {
  const T = window.__TC3D;
  const A = (id) => T.api(id);
  const Q = (window.__QA = { log: [], fails: [], route: null, wp: 0, stuckT: 0, recoverT: 0, aiSeen: {}, below: 0, legSteps: 0 });
  if (weather) A('render').setWeather(weather, 0);
  Q.mem = () => {
    const r = A('render').renderer && A('render').renderer();
    const m = r && r.info ? r.info.memory : {};
    return { geometries: m.geometries || 0, textures: m.textures || 0, programs: r && r.info && r.info.programs ? r.info.programs.length : 0, heap: (performance.memory && performance.memory.usedJSHeapSize) || 0 };
  };
  Q.pos = () => A('player').position();
  Q.ground = (x, z) => {
    const w = A('world');
    const g = (w.raycastGround && w.raycastGround(x, z));
    return Number.isFinite(g) ? g : w.heightAt(x, z);
  };
  Q.simT = 0;
  Q.fail = (kind, msg) => { if (Q.fails.length < 200) Q.fails.push({ kind, msg, t: Math.round(Q.simT) }); };
  // קפיצה לכביש ליד POI, בנתיב הימני
  Q.goto = (poiId) => {
    const p = A('world').poi(poiId);
    if (!p) { Q.fail('setup', 'אין POI ' + poiId); return false; }
    const nr = A('city').nearestRoad(p.x, p.z, 200) || { x: p.x, z: p.z, heading: p.heading || 0 };
    const h = nr.heading;
    A('player').teleport(nr.x + Math.cos(h) * 2, nr.z + Math.sin(h) * 2, h);
    return true;
  };
  Q.setRoute = (poiId) => {
    const p = A('world').poi(poiId); const me = Q.pos();
    Q.route = p ? A('city').route({ x: me.x, z: me.z }, { x: p.x, z: p.z }) : null;
    Q.wp = 0; Q.stuckT = 0;
    return Q.route ? Q.route.length : 0;
  };
  // נהג אוטומטי פשוט: מכוון לנקודה הבאה במסלול
  Q.drive = () => {
    const me = Q.pos();
    if (!Q.route || Q.wp >= Q.route.length) { T.input.clear(); return 'done'; }
    let [tx, tz] = Q.route[Q.wp];
    while (Math.hypot(tx - me.x, tz - me.z) < 9 && Q.wp < Q.route.length - 1) { Q.wp++; [tx, tz] = Q.route[Q.wp]; }
    if (Q.wp >= Q.route.length - 1 && Math.hypot(tx - me.x, tz - me.z) < 12) { T.input.clear(); Q.wp = Q.route.length; return 'done'; }
    const want = Math.atan2(tx - me.x, -(tz - me.z)); // 0 = צפון, עם כיוון השעון
    const d = Math.atan2(Math.sin(want - me.heading), Math.cos(want - me.heading));
    T.input.clear();
    if (Q.recoverT > 0) { T.input.hold('down'); T.input.hold(d > 0 ? 'left' : 'right'); return 'recover'; }
    const sharp = Math.abs(d) > 0.6;
    if (!sharp || me.kmh < 18) T.input.hold('up');
    if (sharp && me.kmh > 35) T.input.hold('down');
    if (d > 0.06) T.input.hold('right'); else if (d < -0.06) T.input.hold('left');
    return 'drive';
  };
  // הליכה ברגל לכיוון נקודה
  Q.walk = (tx, tz) => {
    const me = Q.pos();
    const want = Math.atan2(tx - me.x, -(tz - me.z));
    const d = Math.atan2(Math.sin(want - me.heading), Math.cos(want - me.heading));
    T.input.clear(); T.input.hold('up');
    if (d > 0.15) T.input.hold('right'); else if (d < -0.15) T.input.hold('left');
  };
  // בדיקות לכל צעד-חלק
  Q.check = (dt, phase) => {
    Q.simT += dt;
    const me = Q.pos();
    if (!me || !Number.isFinite(me.x) || !Number.isFinite(me.y) || !Number.isFinite(me.z)) { Q.fail('nan', 'מיקום השחקן לא מספר: ' + JSON.stringify(me)); return; }
    const g = Q.ground(me.x, me.z);
    const water = A('world').isWater && A('world').isWater(me.x, me.z);
    if (Number.isFinite(g) && !water && me.y < g - 1.5) {
      Q.below += dt;
      if (Q.below > 0.5) Q.fail('below-ground', `${phase}: השחקן ${(g - me.y).toFixed(1)} מ' מתחת לקרקע ב-(${me.x.toFixed(0)},${me.z.toFixed(0)})`);
    } else Q.below = 0;
    if (me.y < -30) Q.fail('fell', `${phase}: נפל לגובה ${me.y.toFixed(1)}`);
    // רכב השחקן תקוע (מחזיקים גז ולא זזים)
    if (phase === 'drive') {
      if (Q.recoverT > 0) Q.recoverT -= dt;
      if (Math.abs(me.kmh) < 2) Q.stuckT += dt; else Q.stuckT = Math.max(0, Q.stuckT - dt);
      if (Q.stuckT > 4 && Q.recoverT <= 0) { Q.recoverT = 1.5; Q.recoveries = (Q.recoveries || 0) + 1; }
      if (Q.stuckT > 25) { Q.fail('player-stuck', `רכב השחקן תקוע 25 שנ' ב-(${me.x.toFixed(0)},${me.z.toFixed(0)}) גם אחרי ניסיון חילוץ`); Q.stuckT = 0; Q.wp = Q.route ? Q.route.length : 0; }
    }
    // רכבי תנועה: תקוע = לא זז 2 מ' במשך 120 שנ' סימולציה
    const now = Q.simT;
    for (const v of A('vehicles').list()) {
      if (v.driver !== 'ai') continue;
      const s = Q.aiSeen[v.id];
      if (!s || Math.hypot(v.x - s.x, v.z - s.z) > 2) Q.aiSeen[v.id] = { x: v.x, z: v.z, t: now, rep: false, below: s ? s.below : false };
      else if (!s.rep && now - s.t > 120) { s.rep = true; Q.fail('ai-stuck', `רכב תנועה ${v.id} (${v.type}) לא זז 120 שנ' ב-(${v.x.toFixed(0)},${v.z.toFixed(0)})`); }
      if (Number.isFinite(v.y)) {
        const gv = Q.ground(v.x, v.z);
        const seen = Q.aiSeen[v.id];
        if (Number.isFinite(gv) && v.y < gv - 2 && !(A('world').isWater && A('world').isWater(v.x, v.z)) && !seen.below) {
          seen.below = true; Q.fail('ai-below-ground', `רכב ${v.id} (${v.type}) ${(gv - v.y).toFixed(1)} מ' מתחת לקרקע/גשר ב-(${v.x.toFixed(0)},${v.z.toFixed(0)}), y=${v.y.toFixed(1)}`);
        }
      }
    }
    const errs = T.errors && T.errors();
    if (errs && Object.keys(errs).length) {
      const s = JSON.stringify(errs).slice(0, 300);
      if (s !== Q.lastErr) { Q.lastErr = s; Q.fail('system-error', s); }
    }
  };
}, { weather: WEATHER });

const hitches = [];
const visited = new Set();
let stepsDone = 0;
let walls = [];
const chunkWhere = [];
let curLeg = '';

// מריץ n צעדים בחלקים, עם פעולה לכל חלק; מודד זמן קיר לכל חלק
async function run(nSteps, phase, actionJs) {
  const tr0 = Date.now();
  const out = await page.evaluate(({ nSteps, phase, actionJs, CHUNK }) => {
    const T = window.__TC3D, Q = window.__QA;
    const act = actionJs ? new Function('Q', 'T', actionJs) : null;
    const walls = [];
    let done = 0, status = '';
    while (done < nSteps) {
      if (act) status = act(Q, T) || status;
      const t0 = performance.now();
      T.step(CHUNK);
      walls.push(performance.now() - t0);
      done += CHUNK;
      Q.check(CHUNK / 60, phase);
      const d = T.api('world').district(Q.pos().x, Q.pos().z);
      if (d) (Q.districts = Q.districts || {})[d.id] = 1;
      if (status === 'done') break;
    }
    return { walls, done, status };
  }, { nSteps, phase, actionJs, CHUNK });
  stepsDone += out.done;
  if (process.env.QA_DEBUG) console.log(`    [${phase}] ${out.done} צעדים: ${Date.now() - tr0} מ"ש אמת, מתוכם step ${Math.round(out.walls.reduce((a, b) => a + b, 0))}`);
  for (let k = 0; k < out.walls.length; k++) chunkWhere.push(curLeg + '/' + phase);
  walls = walls.concat(out.walls);
  return out;
}

const memSamples = [];
const t0 = Date.now();
const budget = (frac) => Math.round(STEPS_TOTAL * frac);
try {
  // חימום
  await run(120, 'idle');
  // משימה ופעולות ברגל נמדדות בנפרד: ~70% נהיגה, ~15% ברגל, ~15% משימה
  const perLeg = Math.floor(budget(0.7) / LEGS.length);
  for (const [i, leg] of LEGS.entries()) {
    curLeg = leg.name;
    const ok = await page.evaluate((p) => window.__QA.goto(p), leg.poi);
    if (!ok) continue;
    // ודא שאנחנו ברכב
    await page.evaluate(() => {
      const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
      if (P.mode() !== 'drive') {
        const me = P.position();
        let vid = V.nearest(me.x, me.z, 15);
        if (!vid) vid = V.spawn(V.types()[0], { x: me.x, z: me.z, heading: me.heading }, { driver: 'none' });
        P.enter(vid);
      }
    });
    await run(30, 'settle');
    if (i === 0 || leg.memCheck) memSamples.push({ leg: leg.name, ...(await mem()) });
    const n = await page.evaluate((to) => window.__QA.setRoute(to), leg.to);
    const r = await run(perLeg, 'drive', 'return Q.drive();');
    const st = await page.evaluate(() => ({ p: window.__QA.pos(), wp: window.__QA.wp, n: window.__QA.route ? window.__QA.route.length : 0 }));
    console.log(`• ${leg.name}: מסלול ${n} נק', הגיע ${st.wp}/${st.n}, ${r.status === 'done' ? 'הגיע ליעד' : 'נגמר הזמן'} (${(r.done / 60).toFixed(0)} שנ')`);
    if (i === 0) await page.screenshot({ path: path.join(SHOTS, 'qa_drive_downtown.png') });
  }

  curLeg = 'ברגל';
  // ברגל: יוצאים מהרכב והולכים 60 מ' לכל כיוון
  {
    const exited = await page.evaluate(() => { const P = window.__TC3D.api('player'); P.exit(); window.__TC3D.step(30); return P.mode(); });
    if (exited !== 'foot') await page.evaluate(() => window.__QA.fail('foot', 'player.exit() לא עבר להליכה'));
    const legs = [[40, 0], [0, 40], [-40, 0], [0, -40]];
    for (const [dx, dz] of legs) {
      await page.evaluate(([dx, dz]) => { const me = window.__QA.pos(); window.__QA.ft = [me.x + dx, me.z + dz]; }, [dx, dz]);
      await run(Math.floor(budget(0.15) / legs.length), 'foot', 'Q.walk(Q.ft[0], Q.ft[1]); return "";');
    }
    const moved = await page.evaluate(() => window.__QA.pos());
    console.log(`• ברגל: מצב ${exited}, מיקום (${moved.x.toFixed(0)},${moved.z.toFixed(0)})`);
    await page.evaluate(() => window.__TC3D.input.clear());
  }

  curLeg = 'משימה';
  // משימה: הראשונה בפרק 1 — מתחילים, ונוהגים/הולכים אל היעד של כל שלב
  {
    const m = await page.evaluate(() => {
      const M = window.__TC3D.api('missions');
      const list = M.list();
      const first = list.find((x) => x.chapter === 1 && x.status === 'available') || list.find((x) => x.chapter === 1) || list[0];
      if (!first) return { err: 'אין משימות' };
      const started = M.start(first.id, { force: true });
      window.__TC3D.step(30);
      return { id: first.id, title: first.title, started, active: M.active() };
    });
    console.log(`• משימה: ${m.id || ''} ${m.title || ''} — התחילה: ${m.started}`);
    if (!m.started) await page.evaluate((e) => window.__QA.fail('mission', 'missions.start נכשל: ' + e), JSON.stringify(m).slice(0, 200));
    const left = Math.max(2400, STEPS_TOTAL - stepsDone); // לפחות 40 שנ' למשימה
    let steps = 0, last = '';
    while (steps < left) {
      const a = await page.evaluate(() => {
        const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
        const act = M.active();
        if (!act) return { done: true };
        const tg = act.target;
        if (tg && Number.isFinite(tg.x)) {
          const me = P.position();
          const d = Math.hypot(tg.x - me.x, tg.z - me.z);
          if (d > 400) { // רחוק — קופצים קרוב ליעד ונוהגים את הסוף
            const nr = T.api('city').nearestRoad(tg.x + 150, tg.z, 300);
            if (P.mode() === 'drive' && nr) P.teleport(nr.x, nr.z, nr.heading);
          }
          // לפי המטרה: "צא מהרכב" → ברגל; "היכנס"/"סע"/"נהג" → ברכב (הקרוב, או רכב המשימה)
          const obj = act.objective || '';
          if (/צא מהרכב|ברגל|לך /.test(obj)) { if (P.mode() === 'drive') { P.exit(); T.step(60); } }
          else if (/היכנס|סע |נהג|הבא את/.test(obj) && P.mode() !== 'drive') {
            const vid = act.needVid || V.nearest(me.x, me.z, 25);
            if (vid) { const v = V.get(vid); if (v && Math.hypot(v.x - me.x, v.z - me.z) > 6) P.teleport(v.x + 3, v.z, 0); T.step(10); P.enter(vid); T.step(60); }
          }
          window.__QA.route = T.api('city').route({ x: P.position().x, z: P.position().z }, { x: tg.x, z: tg.z });
          window.__QA.wp = 0;
        }
        return { stepId: act.stepId, objective: act.objective, target: tg, mode: P.mode() };
      });
      if (a.done) { console.log('  · המשימה הסתיימה'); break; }
      const key = a.stepId + '|' + a.objective;
      if (key !== last) { console.log(`  · שלב ${a.stepId}: ${a.objective || ''} (${a.mode})`); last = key; }
      const r = await run(600, a.mode === 'drive' ? 'drive' : 'foot', a.target ? (a.mode === 'drive' ? 'return Q.drive();' : 'const t=Q.route&&Q.route[Math.min(Q.wp,Q.route.length-1)]; if(t){ if(Math.hypot(t[0]-Q.pos().x,t[1]-Q.pos().z)<4) Q.wp++; Q.walk(t[0],t[1]); } return "";') : '');
      steps += r.done;
      if (!a.target) await page.evaluate(() => { const M = window.__TC3D.api('missions'); window.__TC3D.input.tap('use'); });
    }
    const mres = await page.evaluate(() => {
      const M = window.__TC3D.api('missions');
      const ev = window.__TC3D.events(400).filter((e) => /^mission:/.test(e.type)).map((e) => e.type + (e.payload && e.payload.stepId ? ':' + e.payload.stepId : ''));
      return { active: M.active(), progress: M.progress(), ev: ev.slice(-15) };
    });
    console.log(`  · אירועי משימה: ${mres.ev.join(', ')}`);
  }

  // דגימה שלישית באותה נקודה: גידול נוסף מ"חזרה למרכז" עד כאן = דליפה (ולא רק מטמון של אזורים שנטענו)
  await page.evaluate(() => { window.__TC3D.api('player').exit(); window.__QA.goto('city_square'); });
  await run(60, 'idle');
  memSamples.push({ leg: 'סוף', ...(await mem()) });
  await page.screenshot({ path: path.join(SHOTS, 'qa_end.png') });
} catch (e) {
  consoleErrors.push('runner: ' + e.message.split('\n')[0].slice(0, 300));
  console.log('!! ' + e.message.split('\n')[0]);
}

const Q = await page.evaluate(() => ({ fails: window.__QA.fails, districts: Object.keys(window.__QA.districts || {}), recoveries: window.__QA.recoveries || 0 })).catch(() => ({ fails: [], districts: [] }));
await browser.close();
await server.close();

// קפיצות: חלק שזמן הקיר שלו גדול מהחציון ב-500 מ"ש ומעלה (ב-swiftshader הציור עצמו איטי — משווים לחציון)
const sorted = [...walls].sort((a, b) => a - b);
const median = sorted[Math.floor(sorted.length / 2)] || 0;
walls.forEach((w, i) => { if (i >= 10 && w - median > HITCH_MS) hitches.push({ i, ms: Math.round(w), simT: ((i * CHUNK) / 60).toFixed(1), where: chunkWhere[i] || '' }); });

const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const byKind = (k) => Q.fails.filter((f) => f.kind === k);
const fmt = (a) => a.slice(0, 3).map((f) => f.msg).join(' | ');
console.log(`\nזמן סימולציה: ${(stepsDone / 60 / 60).toFixed(1)} דק' · זמן אמת: ${((Date.now() - t0) / 60000).toFixed(1)} דק' · חציון חלק: ${median.toFixed(0)} מ"ש · חילוצים: ${Q.recoveries}`);
ok('אין שגיאות קונסול', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
ok('אין שגיאות מערכות (T.errors)', byKind('system-error').length === 0, fmt(byKind('system-error')));
ok('אין נפילה מתחת לקרקע (שחקן)', byKind('below-ground').length + byKind('fell').length + byKind('nan').length === 0, fmt([...byKind('below-ground'), ...byKind('fell'), ...byKind('nan')]));
ok('אין רכבי תנועה מתחת לקרקע', byKind('ai-below-ground').length === 0, `${byKind('ai-below-ground').length}: ` + fmt(byKind('ai-below-ground')));
ok('רכב השחקן לא נתקע לנצח', byKind('player-stuck').length === 0, fmt(byKind('player-stuck')));
ok('אין רכב תנועה תקוע לנצח (120 שנ\')', byKind('ai-stuck').length === 0, `${byKind('ai-stuck').length}: ` + fmt(byKind('ai-stuck')));
const m0 = memSamples[0], m1 = memSamples.find((m) => m.leg === 'חזרה למרכז');
if (m0 && m1) {
  const g = (m1.geometries - m0.geometries) / Math.max(1, m0.geometries), tx = (m1.textures - m0.textures) / Math.max(1, m0.textures);
  // אחרי סיור בכל העיר מותר מטמון (אזורים שנטענו) — רק מידע; הדליפה נבדקת בחזרה השנייה (למטה)
  console.log(`  זיכרון אחרי סיור בכל העיר (מידע): גאומטריות ${m0.geometries}→${m1.geometries} (${(g * 100).toFixed(0)}%), טקסטורות ${m0.textures}→${m1.textures} (${(tx * 100).toFixed(0)}%), תוכניות shader ${m0.programs}→${m1.programs}`);
  ok('לא נוצרות תוכניות shader בלי סוף (פי 1.5 לכל היותר)', m1.programs <= m0.programs * 1.5, `${m0.programs}→${m1.programs}`);
  const heap = m0.heap && m1.heap ? (m1.heap - m0.heap) / m0.heap : 0;
  ok('אין דליפת זיכרון JS (heap)', heap < 0.5, `${(m0.heap / 1e6).toFixed(0)}→${(m1.heap / 1e6).toFixed(0)} MB`);
  const m2 = memSamples.find((m) => m.leg === 'סוף');
  if (m2) ok('אין דליפת זיכרון GPU — לא ממשיך לגדול בחזרה השנייה לאותה נקודה', m2.geometries <= m1.geometries * 1.1 + 20 && m2.textures <= m1.textures * 1.1 + 4, `גאומטריות ${m1.geometries}→${m2.geometries}, טקסטורות ${m1.textures}→${m2.textures}`);
} else ok('מדידת זיכרון', false, 'חסרות דגימות');
ok(`אין קפיצות מעל ${HITCH_MS} מ"ש (מעל החציון)`, hitches.length === 0, `${hitches.length}: ` + hitches.slice(0, 5).map((h) => `${h.ms}ms@${h.simT}s ${h.where}`).join(', '));
ok('ביקור בכל הרובעים', Q.districts.length >= 7, Q.districts.join(','));
ok('משימה רצה', byKind('mission').length === 0, fmt(byKind('mission')));
const rep = arg('--report', '');
if (rep) fs.writeFileSync(rep, JSON.stringify({ results, fails: Q.fails, memSamples, hitches, consoleErrors, median }, null, 2));
const failed = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - failed}/${results.length} עברו`);
process.exit(failed ? 1 : 0);
