#!/usr/bin/env node
// בדיקת "חבר לדרך ונוסעים אמיתיים" (r3-companion-riders): player/npc/riders.js · companion.js · missions/jobs/riders_story.js.
// שימוש: node tests/npc/riders.mjs [--no-build] [--no-shots]
//  א) המושבים בכל סוגי הרכבים (מכונית, טנדר, ג'יפ, גרר, אמבולנס, מונית, ספורט, אוטובוס, סירה; דו־גלגלי — אם קיים).
//  ב) יוני, החבר לדרך: מופיע ליד יוסף, הולך אחריו, נכנס איתו לרכב (דלת ימין נפתחת), יושב (חגורה) וזז עם הרכב,
//     מדבר (פה ופנייה ליוסף), ויוצא כשיוסף יוצא — וממשיך ללכת אחריו.
//  ג) מונית: הנוסע נכנס ויושב מקדימה — יוני עובר אחורה; ביעד הנוסע יוצא והולך.
//  ד) הסיפור (הנוסע של m05, נוסע מהכיכר לטרמינל): הנוסע מחכה, נכנס, יושב ברכב כל הנסיעה, ויוצא ביעד.
//  ה) אמבולנס: הפצוע על האלונקה בתוך האמבולנס כל הדרך למיון.
//  צילומים (jpeg, deviceScaleFactor 2) → docs/v2/riders/.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const SHOTS = path.join(ROOT, 'docs/v2/riders');
const SHOT = !argv.includes('--no-shots');
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
fs.mkdirSync(SHOTS, { recursive: true });
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const helperSrc = fs.readFileSync(path.join(ROOT, 'tests/jobs/helpers.js'), 'utf8');
const solverSrc = fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8');

async function open() {
  const page = await browser.newPage(SHOT ? { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 } : { viewport: { width: 256, height: 144 } });
  page.setDefaultTimeout(300000);
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test=missions');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });
  await page.addScriptTag({ content: solverSrc });
  await page.addScriptTag({ content: helperSrc });
  await page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), N = T.api('npc');
    const R = window.__rd = {};
    R.until = (fn, max = 3000, chunk = 5) => { let n = 0; while (!fn() && n < max) { T.step(chunk); n += chunk; } return fn(); };
    R.d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    R.car = (type, p, h) => { const vid = V.spawn(type, { x: p.x, z: p.z, heading: h || 0 }, { driver: 'none' }); T.step(2); return vid; };
    // מצלמה מהצד של הרכב (side: 1 — ימין, ‎-1 — שמאל), מעט מלפנים, בגובה החלון
    R.camCar = (vid, side = 1, dist = 4.2, fwd = 1.2, h = 1.6) => {
      const v = V.get(vid);
      const s = Math.sin(v.heading), c = Math.cos(v.heading);
      const x = v.x + c * side * dist + s * fwd, z = v.z + s * side * dist - c * fwd;
      P.cameraCut({ x, y: (v.y || 0) + h, z, lx: v.x, ly: (v.y || 0) + 1.05, lz: v.z, fov: 50, duration: 0, then: 'hold' });
      T.step(2); T.render();
    };
    R.camAt = (x, y, z, lx, ly, lz) => { P.cameraCut({ x, y, z, lx, ly, lz, fov: 50, duration: 0, then: 'hold' }); T.step(2); T.render(); };
    R.camOff = () => { try { P.cameraCut(null); } catch { /* */ } };
    R.park = (vid, x, z, h) => { V.teleport(vid, { x, z, heading: h }); T.input.clear(); T.step(20); };
    R.yoni = () => N.get('yoni');
  });
  return { page, errors };
}
const shot = async (page, name) => { if (!SHOT) return; await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 78 }); };
const sysErrors = (page) => page.evaluate(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.error).join('; ')));

try {
  const { page, errors } = await open();

  // ---------- א) המושבים ----------
  console.log('— א) מושבים בכל סוגי הרכבים');
  const seats = await page.evaluate(() => {
    const T = window.__TC3D, V = T.api('vehicles'), N = T.api('npc'), P = T.api('player'), R = window.__rd;
    const p = P.position();
    const out = {};
    const types = ['hatch', 'sedan', 'jeep', 'pickup', 'oldpickup', 'sport', 'suv', 'minivan', 'taxi', 'police', 'ambulance', 'tow', 'truck', 'bus', 'firetruck'];
    // דגמים נוספים (מכונה 22) — כל מה שה-spec מכיר
    for (const t of (V.types ? V.types() : [])) if (!types.includes(t) && !/boat|yacht/.test(t)) types.push(t);
    let k = 0;
    for (const t of types) {
      if (!V.spec(t)) continue;
      const vid = R.car(t, { x: p.x + 30 + (k % 6) * 9, z: p.z + 30 + Math.floor(k / 6) * 12 }, 0);
      k++;
      if (!vid) continue;
      const sp = V.spec(t);
      out[t] = { kind: sp.form === 'bike' ? 'bike' : sp.kind, form: sp.form || null, n: sp.seats, seats: N.seats(vid).map((s) => s.id), front: N.seats(vid)[0] || null, len: sp.len, w: sp.w };
      V.despawn(vid);
    }
    return out;
  });
  const has = (t, ids) => seats[t] && ids.every((i) => seats[t].seats.includes(i));
  ok('מכונית (sedan): קדמי + 3 מאחור', has('sedan', ['front', 'rearR', 'rearL', 'rearM']), JSON.stringify(seats.sedan && seats.sedan.seats));
  ok('מונית: קדמי + מאחור (לנוסע ולילד)', has('taxi', ['front', 'rearR', 'rearL']));
  ok('ג׳יפ וטנדר: קדמי + מאחור', has('jeep', ['front', 'rearR']) && has('pickup', ['front', 'rearR']));
  ok('אמבולנס: מושב קדמי לחבר', has('ambulance', ['front']));
  ok('גרר ומשאית: רק קדמי (אין ספסל אחורי)', has('tow', ['front']) && seats.tow.seats.length === 1 && seats.truck && seats.truck.seats.length === 1, JSON.stringify([seats.tow && seats.tow.seats, seats.truck && seats.truck.seats]));
  ok('ספורט (2 מושבים): רק קדמי', has('sport', ['front']) && seats.sport.seats.length === 1);
  const inside = Object.entries(seats).filter(([, s]) => s.front && (Math.abs(s.front.x) > s.w / 2 || Math.abs(s.front.z) > s.len / 2));
  ok(`המושב הקדמי בתוך המרכב בכל ${Object.keys(seats).length} הדגמים`, !inside.length, inside.map(([t]) => t).join(','));
  const two = Object.entries(seats).filter(([, s]) => ['bike', 'moto', 'motorcycle', 'motorbike', 'scooter'].includes(s.kind));
  const atv = Object.entries(seats).filter(([, s]) => s.form === 'atv');
  if (atv.length) ok('טרקטורון: בלי נוסע', atv.every(([, s]) => !s.seats.length), atv.map(([t]) => t).join(','));
  if (two.length) ok('דו־גלגלי: הנוסע מאחורי הנהג (pillion); חד־מושבי (שליח, משטרה) — בלי נוסע', two.every(([, s]) => (s.n >= 2 ? s.seats.includes('pillion') : !s.seats.length)), two.map(([t]) => t).join(','));
  else console.log('· אין עדיין דו־גלגליים במשחק — הקוד מוכן (pillion) לכשיתווספו');

  // ---------- ב) יוני ----------
  console.log('— ב) יוני, החבר לדרך');
  const c1 = await page.evaluate(() => {
    const T = window.__TC3D, V = T.api('vehicles'), N = T.api('npc'), P = T.api('player'), R = window.__rd;
    const out = {};
    if (P.vehicle()) { P.exit(true); T.step(30); }
    T.step(10);
    out.api = N.companion({ joined: true, with: true });
    T.step(20);
    const y = R.yoni();
    out.spawned = !!y;
    const p = P.position();
    out.near0 = y ? Math.round(R.d(y, p) * 10) / 10 : null;
    // יוסף הולך 12 מ' — יוני אחריו
    P.teleport(p.x + Math.sin(p.heading) * 12, p.z - Math.cos(p.heading) * 12, p.heading);
    T.step(8);
    out.walkState = R.yoni().state;
    T.step(300);
    out.near1 = Math.round(R.d(R.yoni(), P.position()) * 10) / 10;
    out.comp = N.companion();
    return out;
  });
  ok('יוני מופיע ליד יוסף', c1.spawned && c1.near0 < 6, JSON.stringify(c1.api) + ' · ' + c1.near0 + ' מ\'');
  ok('יוסף הולך — יוני הולך אחריו', c1.walkState === 'walk' && c1.near1 < 4, `${c1.walkState} · ${c1.near1} מ'`);
  if (SHOT) {
    await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'), R = window.__rd; const p = P.position(); P.teleport(p.x + Math.sin(p.heading) * 5, p.z - Math.cos(p.heading) * 5, p.heading); T.step(40); const q = P.position(); R.camAt(q.x + Math.sin(q.heading) * 5 + Math.cos(q.heading) * 2.5, (q.y || 0) + 1.7, q.z - Math.cos(q.heading) * 5 + Math.sin(q.heading) * 2.5, q.x - Math.sin(q.heading) * 1, (q.y || 0) + 1.1, q.z + Math.cos(q.heading) * 1); });
    await shot(page, 'yoni_1_follows');
    await page.evaluate(() => window.__rd.camOff());
  }
  const c2 = await page.evaluate(() => {
    const T = window.__TC3D, V = T.api('vehicles'), N = T.api('npc'), P = T.api('player'), R = window.__rd;
    const out = { phases: [] };
    const p = P.position();
    const vid = R.car('sedan', { x: p.x + Math.cos(p.heading) * 3.2, z: p.z + Math.sin(p.heading) * 3.2 }, p.heading);
    out.vid = vid;
    P.enter(vid);
    let doorSeen = false;
    for (let i = 0; i < 400; i++) {
      T.step(2);
      const r = N.riding('yoni');
      const ph = r ? r.phase : 'none';
      if (out.phases[out.phases.length - 1] !== ph) out.phases.push(ph);
      if (ph === 'enter') { const st = V.state ? V.state(vid) : null; doorSeen = true; }
      if (ph === 'in' && P.mode() === 'drive') break;
    }
    out.doorSeen = doorSeen;
    T.step(30);
    const y = R.yoni();
    out.ride = y.ride === vid; out.state = y.state; out.belt = y.belt; out.seat = y.rider && y.rider.seat;
    out.dCar = Math.round(R.d(y, V.get(vid)) * 100) / 100;
    return out;
  });
  ok('יוסף נכנס לרכב — יוני הולך אל הדלת ונכנס (הדלת נפתחת)', c2.phases.includes('walk') && c2.phases.includes('enter') && c2.doorSeen, c2.phases.join('→'));
  ok('יוני יושב במושב שליד הנהג, עם חגורה', c2.ride && c2.state === 'sit' && c2.seat === 'front' && c2.belt && c2.dCar < 1.6, `${c2.seat} · ${c2.state} · חגורה ${c2.belt} · ${c2.dCar} מ' מהמרכז`);
  if (SHOT) { await page.evaluate((vid) => window.__rd.camCar(vid, 1, 3.6, 0.8, 1.5), c2.vid); await shot(page, 'yoni_2_in_car'); await page.evaluate(() => window.__rd.camOff()); }
  const c3 = await page.evaluate((vid) => {
    const T = window.__TC3D, V = T.api('vehicles'), N = T.api('npc'), P = T.api('player'), A = T.api('audio'), R = window.__rd;
    const out = {};
    // נסיעה אמיתית
    T.input.hold('up'); T.step(240); T.input.release('up');
    const v = V.get(vid);
    out.kmh = V.telemetry(vid).kmh;
    const y = R.yoni();
    out.stillIn = y.ride === vid && R.d(y, v) < 1.6;
    T.input.hold('down'); T.step(150); T.input.release('down'); T.step(60);
    // יוני מדבר (שורה שלו): פה ופנייה ליוסף
    A.say('yoni', 'יוסף, למה מחליפים שמן כל עשרת אלפים?', { lineId: 'test.yoni.1', kind: 'scene' });
    T.step(10);
    out.talking = R.yoni().talking;
    T.step(400);
    out.talkEnd = R.yoni().talking;
    return out;
  }, c2.vid);
  ok('נוסעים — יוני נשאר במושב וזז עם הרכב', c3.stillIn && c3.kmh > 15, `${c3.kmh} קמ"ש`);
  ok('יוני מדבר — אנימציית דיבור, ונגמרת בסוף השורה', c3.talking && !c3.talkEnd);
  const c4 = await page.evaluate((vid) => {
    const T = window.__TC3D, V = T.api('vehicles'), N = T.api('npc'), P = T.api('player'), R = window.__rd;
    const out = { phases: [] };
    P.exit();
    for (let i = 0; i < 300; i++) {
      T.step(2);
      const r = N.riding('yoni');
      const ph = r ? r.phase : 'none';
      if (out.phases[out.phases.length - 1] !== ph) out.phases.push(ph);
      if (ph === 'none' && i > 30) break;
    }
    T.step(120);
    out.d = Math.round(R.d(R.yoni(), P.position()) * 10) / 10;
    out.state = N.companion().state;
    return out;
  }, c2.vid);
  ok('יוסף יוצא — יוני יוצא אחריו (דלת) וממשיך ללכת איתו', c4.phases.includes('exit') && c4.state === 'foot' && c4.d < 5, c4.phases.join('→') + ` · ${c4.state} · ${c4.d} מ'`);

  // ---------- ג) מונית ----------
  console.log('— ג) מונית: הנוסע מקדימה, יוני עובר אחורה');
  const t1 = await page.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), V = T.api('vehicles'), N = T.api('npc'), P = T.api('player'), EC = T.api('economy'), R = window.__rd;
    const out = {};
    EC.unlock('jobs:taxi');
    if (M.active()) M.abort();
    if (!M.startJob('taxi')) return { err: 'startJob' };
    R.until(() => !M.active() || !M.active().intro, 2000, 10);
    if (P.vehicle()) { P.exit(true); T.step(20); }
    const p = P.position();
    const vid = R.car('taxi', { x: p.x + 3, z: p.z }, p.heading || 0);
    P.teleport(p.x + 4.2, p.z, 0); T.step(1); P.enter(vid, true); T.step(80);
    out.yoni0 = N.riding('yoni');
    const a = M.active();
    const px = N.get('taxi_pax');
    const tg = a.target;
    const dx = tg.x - px.x, dz = tg.z - px.z, dl = Math.hypot(dx, dz) || 1;
    const ux = -dz / dl, uz = dx / dl, rh = Math.atan2(ux, -uz);
    R.park(vid, px.x + (dx / dl) * 4, px.z + (dz / dl) * 4, rh);
    R.until(() => M.active() && M.active().phase === 'drop', 1500, 5);
    T.step(90);
    out.phase = M.active() && M.active().phase;
    out.pax = N.riding('taxi_pax'); out.yoni = N.riding('yoni');
    const g = N.get('taxi_pax');
    out.paxIn = g.ride === vid && g.state === 'sit' && R.d(g, V.get(vid)) < 2;
    out.kid = N.get('taxi_kid') ? N.riding('taxi_kid') : null;
    out.vid = vid;
    return out;
  });
  ok('הנוסע נכנס ויושב מקדימה', t1.paxIn && t1.pax && t1.pax.seat === 'front', JSON.stringify(t1.pax) + ' ' + t1.phase);
  ok('יוני עבר אחורה (לא נעלם)', t1.yoni && /^rear/.test(t1.yoni.seat), JSON.stringify([t1.yoni0, t1.yoni]) + (t1.kid ? ' · ילד: ' + JSON.stringify(t1.kid) : ''));
  if (SHOT) { await page.evaluate((vid) => window.__rd.camCar(vid, 1, 4.4, 0.4, 1.7), t1.vid); await shot(page, 'taxi_pax_front_yoni_back'); await page.evaluate(() => window.__rd.camOff()); }
  const t2 = await page.evaluate((vid) => {
    const T = window.__TC3D, M = T.api('missions'), N = T.api('npc'), R = window.__rd;
    const out = {};
    const a = M.active();
    R.park(vid, a.target.x, a.target.z, window.__TC3D.api('player').position().heading);
    R.until(() => !M.active() || M.active().phase === 'alight', 600, 2);
    T.step(30);
    out.alight = N.riding('taxi_pax');
    R.until(() => !M.active(), 600, 5);
    T.step(200);
    out.after = N.riding('taxi_pax');
    out.yoni = N.riding('yoni');
    return out;
  }, t1.vid);
  ok('ביעד: הנוסע יוצא והולך לדרכו', t2.alight && ['exit', 'out', 'leave'].includes(t2.alight.phase) && (!t2.after || t2.after.phase === 'leave'), JSON.stringify([t2.alight, t2.after]));
  ok('אחרי שהנוסע ירד — יוני עדיין ברכב', t2.yoni && t2.yoni.vid === t1.vid, JSON.stringify(t2.yoni));

  // ---------- ד) הסיפור: הנוסע של m05 ----------
  // הצעד לפי הנתונים (deliver עם cargo passenger) — מספרי הצעדים זזים כשהסיפור מתעדכן
  const RIDE = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/missions_ch1.json'), 'utf8')).missions.find((m) => m.id === 'm05').steps.find((q) => q.cargo === 'passenger').id;
  console.log('— ד) הסיפור: נוסע מהכיכר לטרמינל (' + RIDE + ')');
  const s1 = await page.evaluate((RIDE) => {
    const T = window.__TC3D, M = T.api('missions'), V = T.api('vehicles'), N = T.api('npc'), P = T.api('player'), R = window.__rd;
    const out = {};
    if (M.active()) M.abort();
    T.step(20);
    if (!M.start('m05', { force: true })) return { err: 'start' };
    for (let i = 0; i < 40; i++) {
      const a = M.active();
      if (!a) return { err: 'ended' };
      if (a.stepId === RIDE && !a.intro) break;
      M.advance(); T.step(10);
    }
    const a = M.active();
    out.step = a && a.stepId;
    T.step(10);
    const rid = N.list().find((id) => /^rider_/.test(id));
    out.rider = rid;
    if (!rid) return out;
    const g = N.get(rid);
    // ברכב של המשימה (אם היא דורשת), עוצרים ליד הנוסע
    window.__jobs.enterRole();
    let vid = P.vehicle();
    if (!vid) { const p = P.position(); vid = R.car('sedan', { x: p.x + 3, z: p.z }, 0); P.teleport(p.x + 4.2, p.z, 0); T.step(1); P.enter(vid, true); T.step(40); }
    out.need = M.active().need || null;
    const tg = M.active().target || a.target;
    const dx = tg.x - g.x, dz = tg.z - g.z, dl = Math.hypot(dx, dz) || 1;
    const ux = -dz / dl, uz = dx / dl, rh = Math.atan2(ux, -uz);
    R.park(vid, g.x + (dx / dl) * 4 - ux * 40, g.z + (dz / dl) * 4 - uz * 40, rh);
    T.step(10);
    out.waving = N.get(rid).waving;
    R.park(vid, g.x + (dx / dl) * 4, g.z + (dz / dl) * 4, rh);
    out.phases = [];
    for (let i = 0; i < 500; i++) {
      T.step(2);
      const r = N.riding(rid);
      const ph = r ? r.phase : 'none';
      if (out.phases[out.phases.length - 1] !== ph) out.phases.push(ph);
      if (M.active() && M.active().phase === 'drop') break;
    }
    out.phase = M.active() && M.active().phase;
    T.step(20);
    const g2 = N.get(rid);
    out.inCar = g2.ride === vid && g2.state === 'sit' && R.d(g2, V.get(vid)) < 2;
    out.vid = vid;
    return out;
  }, RIDE);
  ok(RIDE + ': הנוסע מחכה על המדרכה ומנופף', s1.rider && s1.waving, JSON.stringify([s1.step, s1.rider, s1.waving, s1.err, s1.need]));
  ok('עוצרים — הוא הולך, נכנס, ויושב ברכב; רק אז הנסיעה', s1.phases && s1.phases.includes('walk') && s1.phases.includes('enter') && s1.phase === 'drop' && s1.inCar, (s1.phases || []).join('→') + ' ' + s1.phase);
  if (SHOT && s1.vid) { await page.evaluate((vid) => window.__rd.camCar(vid, 1, 4.0, 0.6, 1.6), s1.vid); await shot(page, 'story_m05_passenger_in_car'); await page.evaluate(() => window.__rd.camOff()); }
  const s2 = await page.evaluate(([vid, rid, RIDE]) => {
    const T = window.__TC3D, M = T.api('missions'), V = T.api('vehicles'), N = T.api('npc'), P = T.api('player'), R = window.__rd;
    const out = {};
    // נסיעה קצרה: הוא עדיין ברכב
    T.input.hold('up'); T.step(120); T.input.release('up'); T.input.hold('down'); T.step(120); T.input.release('down'); T.step(30);
    out.stillIn = N.get(rid) && N.get(rid).ride === vid;
    const a = M.active();
    R.park(vid, a.target.x, a.target.z, P.position().heading);
    out.phases = [];
    for (let i = 0; i < 300; i++) {
      T.step(2);
      const r = N.riding(rid);
      const ph = r ? r.phase : 'none';
      if (out.phases[out.phases.length - 1] !== ph) out.phases.push(ph);
      if (!M.active() || M.active().stepId !== RIDE) break;
    }
    out.next = M.active() ? M.active().stepId : 'done';
    // m05.s8 "forgot": הוא כבר לא ברכב, ורץ אל הטרמינל (מתרחק מהרכב) בלי לשים לב למזוודה
    const at = () => { const g = N.get(rid); return g ? { x: g.x, z: g.z, ride: g.ride || null, state: g.state } : null; };
    T.step(30); const p0 = at(); T.step(240); const p1 = at();
    const car = V.get(vid);
    out.after = p0 && p1 ? { ride: p1.ride, state: p1.state, moved: Math.round(R.d(p0, p1) * 10) / 10, from: Math.round(R.d(p0, car) * 10) / 10, to: Math.round(R.d(p1, car) * 10) / 10, obj: M.active() && M.active().objective } : null;
    // המטרה בתוך הרכב היא "צא מהרכב"; אחרי שיוצאים — המזוודה שבתא המטען
    if (out.after) { out.after.inCar = out.after.obj; for (let i = 0; i < 40 && P.mode() !== 'foot'; i++) { P.exit(); T.step(10); } T.step(20); out.after.obj = M.active() && M.active().objective; }
    return out;
  }, [s1.vid, s1.rider, RIDE]);
  ok('בנסיעה הנוסע ברכב; ביעד יוצא, והצעד נגמר', s2.stillIn && s2.phases.includes('exit') && s2.next !== RIDE, s2.phases.join('→') + ' → ' + s2.next);
  ok('m05.s8: הנוסע לא ברכב, רץ אל הטרמינל, והמטרה — המזוודה', !!s2.after && !s2.after.ride && s2.after.moved > 3 && s2.after.to > s2.after.from && /המזוודה/.test(s2.after.obj || ''), JSON.stringify(s2.after));

  // ---------- ה) אמבולנס ----------
  console.log('— ה) אמבולנס: הפצוע בתוך האמבולנס');
  const a1 = await page.evaluate(async () => {
    const T = window.__TC3D, M = T.api('missions'), V = T.api('vehicles'), P = T.api('player'), N = T.api('npc'), H = window.__jobs;
    const out = {};
    if (M.active()) M.abort();
    T.step(20);
    T.api('economy').unlock('jobs:ambulance');
    const st = H.startJob('ambulance');
    if (!st.ok) return st;
    await H.ambLook();
    H.ambLoad({});
    out.phase = H.phase();
    T.step(30); T.render();
    const S = T.api('render').scene();
    const pt = S.getObjectByName('amb-patient'), str = S.getObjectByName('amb-stretcher');
    const vid = P.vehicle(), sp = V.spec(V.get(vid).type);
    const loc = (o) => { const v = V.get(vid); const dx = o.position.x - v.x, dz = o.position.z - v.z; return { x: dx * Math.cos(v.heading) + dz * Math.sin(v.heading), z: -dx * Math.sin(v.heading) + dz * Math.cos(v.heading) }; };
    out.vis = !!(pt && pt.visible && str && str.visible);
    out.loc = pt ? loc(pt) : null;
    out.half = { w: sp.w / 2, l: sp.len / 2 };
    // נוסעים — עדיין בפנים
    T.input.hold('up'); T.step(150); T.input.release('up'); T.step(10); T.render();
    out.loc2 = pt ? loc(pt) : null;
    out.yoni = N.riding('yoni');
    out.vid = vid;
    return out;
  });
  const inBox = (l, h) => l && Math.abs(l.x) < h.w && Math.abs(l.z) < h.l;
  ok('אמבולנס: אחרי הטעינה הפצוע על האלונקה בתוך האמבולנס', a1.phase === 'transport' && a1.vis && inBox(a1.loc, a1.half), JSON.stringify([a1.phase, a1.loc, a1.half, a1.why]));
  ok('בנסיעה למיון הפצוע נשאר בפנים', inBox(a1.loc2, a1.half || {}), JSON.stringify(a1.loc2));
  ok('יוני יושב מקדימה באמבולנס', a1.yoni && a1.yoni.vid === a1.vid && a1.yoni.seat === 'front', JSON.stringify(a1.yoni));
  if (SHOT && a1.vid) { await page.evaluate((vid) => window.__rd.camCar(vid, 1, 4.6, -1.5, 2.0), a1.vid); await shot(page, 'ambulance_patient_inside'); await page.evaluate(() => window.__rd.camOff()); }

  const se = await sysErrors(page);
  ok('אין שגיאות מערכת', !se.length && !errors.length, [...se, ...errors].slice(0, 4).join(' | '));
} catch (e) {
  console.error(e);
  ok('הבדיקה רצה עד הסוף', false, String(e && e.message));
} finally {
  await browser.close();
  server.close();
}
const pass = results.filter((r) => r.pass).length;
console.log(`\n${pass}/${results.length} עברו`);
process.exit(pass === results.length ? 0 : 1);
