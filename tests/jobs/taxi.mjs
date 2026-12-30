#!/usr/bin/env node
// בדיקת עבודת המונית (src/systems/missions/jobs/taxi.js). שימוש: node tests/jobs/taxi.mjs [--no-build] [--no-shots]
//  א) Node: התעריף (פתיחה, למטר, מינימום, לילה) והטיפ (נוחות, בונוס נקי, הגעה מוקדמת, איחור) · כל נסיעה — שורות ויעד קיים.
//  ב) ?test=missions — נסיעה שלמה ונקייה: נוסע מחכה ומנופף → עולה (הולך, נכנס, יושב) → מונה על המסך → יורד,
//     משלם מונה + טיפ, אומר תודה והולך משם (ואחר כך נעלם).
//  ג) נסיעה פרועה: נהיגה אמיתית (המונה רץ), אור אדום אמיתי ברמזור, ומכות — הנוחות יורדת והטיפ יורד (עד 0).
//  ה) נוסעים עם אופי: נוסע שקט (בקשה במונה, מבקש לכבות את הרדיו, צפירות ובלימות מורידות את הטיפ, פירוט הטיפ) מול
//     נסיעה שקטה ונקייה; ממהר לטיסה לא נפגע מצפירה כמו השקט · שורת הבקשה בכרטיס ההוראות ·
//     ורואים את זה: נאחז במכה/בלימה, הממהר מסתכל בשעון, ובסוף נסיעה טובה — יד על הלב.
//  ד) צילומים (deviceScaleFactor 2) ל-TC3D_SHOTS או ל-‎/tmp/tc3d_shots/taxi: הנוסע מחכה · הנוסע ברכב · הנוסע יורד.
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { applySite } from '../../src/systems/city/synagogue/layout.js';
import { applyShuls } from '../../src/shared/shuls.js';
import { mergeWorldPart } from '../../src/shared/worldload.js';
import { TARIFF, TIP, TYPES, RIDES, PENALTY, fareFor, tipFor, tipBreakdown } from '../../src/systems/missions/jobs/taxi.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'taxi'));
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
// העולם כמו במשחק: כל החלקים, והמגרש של בית הכנסת הגדול (great_synagogue)
function loadWorld() {
  const dir = path.join(ROOT, 'data/world'), rd = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), W = rd('world.json');
  for (const p of W.parts || []) mergeWorldPart(W, rd(p));
  return applyShuls(applySite(W));
}

// ---------- א) Node ----------
console.log('— א) תעריף, טיפ ונתונים');
ok('מינימום', fareFor(0, 0, false) === TARIFF.min, String(fareFor(0, 0, false)));
ok('פתיחה + למטר (2 ק"מ)', fareFor(2000, 0, false) === TARIFF.open + TARIFF.perM * 2000, String(fareFor(2000, 0, false)));
ok('זמן המתנה נספר', fareFor(2000, 60, false) > fareFor(2000, 0, false));
ok('תעריף לילה', Math.abs(fareFor(2000, 0, true) - fareFor(2000, 0, false) * TARIFF.night) < 0.02);
const tGood = tipFor(500, 100, { type: 'regular', hits: 0 });
ok('טיפ מלא בנסיעה מושלמת (כולל בונוס נקי)', tGood === Math.round((500 * TYPES.regular.tipMax + TIP.clean) / 5) * 5, String(tGood));
ok('בנסיעה קצרה הטיפ לא גדול מהמונה', tipFor(TARIFF.min, 100, { type: 'flight', early: true }) < TARIFF.min, String(tipFor(TARIFF.min, 100, { type: 'flight', early: true })));
ok('הגעה מוקדמת — עוד בונוס', tipFor(500, 100, { type: 'flight', early: true }) > tipFor(500, 100, { type: 'flight' }));
ok('נוחות נמוכה — בלי טיפ', tipFor(500, TIP.floor, { type: 'regular' }) === 0);
ok('איחור — בלי טיפ', tipFor(500, 100, { type: 'prayer', late: true }) === 0);
ok('מכה — בלי בונוס נקי', tipFor(500, 90, { type: 'regular', hits: 1 }) < tipFor(500, 90, { type: 'regular', hits: 0 }));
const world = loadWorld();
const pois = new Set((world.pois || world.poi).map((p) => p.id));
const side = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/side.json'), 'utf8'));
const vids = new Set(side.jobs.taxi.variants.map((v) => v.id));
const badRide = RIDES.filter((r) => !pois.has(r.dest) || !TYPES[r.type] || (r.from && !vids.has(r.from)) || (!r.from && !(r.board && r.thanks)) || r.dest === 'stadium');
ok(`${RIDES.length} נסיעות: יעד קיים, סוג מוכר, שורות לעלייה ולתודה`, !badRide.length, badRide.map((r) => r.id).join(','));
ok('שלושת הסוגים שהתבקשו: תפילה, טיסה, שקטה', ['prayer', 'flight', 'quiet'].every((t) => RIDES.some((r) => r.type === t)));
// נוסעים עם אופי: בקשה לכל סוג, ולמה כל סוג רגיש
ok('לכל סוג עם בקשה — שורת בקשה (תפילה, טיסה, שקטה, ילד)', ['prayer', 'flight', 'quiet', 'family'].every((t) => TYPES[t].request && TYPES[t].request.length > 5), ['prayer', 'flight', 'quiet'].map((t) => TYPES[t].request).join(' | '));
ok('השקט רגיש לצפירות, לבלימות ולרדיו יותר מכולם', ['horn', 'brake', 'radio'].every((k) => Object.values(TYPES).every((t) => t === TYPES.quiet || (t.tol[k] ?? 1) < TYPES.quiet.tol[k])), JSON.stringify(TYPES.quiet.tol));
ok('הממהרים (תפילה, טיסה) סובלים מהירות יותר מהשקט', TYPES.prayer.tol.speed < TYPES.quiet.tol.speed && TYPES.flight.tol.speed < TYPES.quiet.tol.speed);
ok('רדיו לא מפריע לנוסע רגיל / ממהר', ['regular', 'prayer', 'flight', 'rush'].every((t) => !TYPES[t].tol.radio));
const bq = tipBreakdown('quiet', { horn: 2, brake: 1, radio: 1, speed: 0 });
ok('פירוט הטיפ לשקט: צפירות, בלימות ורדיו', bq.length === 3 && bq.some((b) => b.name === 'צפירות' && b.n === 2) && bq.some((b) => b.kind === 'radio'), JSON.stringify(bq));
ok('פירוט הטיפ לממהר: רדיו לא נספר', !tipBreakdown('flight', { radio: 3, speed: 1 }).some((b) => b.kind === 'radio'));
ok('הטיפ עולה עם הנוחות (לכל סוג)', Object.keys(TYPES).filter((t) => t !== 'fan').every((t) => tipFor(500, 95, { type: t }) > tipFor(500, 60, { type: t }) && tipFor(500, 60, { type: t }) >= tipFor(500, 35, { type: t })));
ok('השקט נותן את הטיפ הגדול ביותר על נסיעה מושלמת', Object.keys(TYPES).every((t) => tipFor(500, 100, { type: t }) <= tipFor(500, 100, { type: 'quiet' })));

// ---------- הדפדפן ----------
if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function open(query, vp = { width: 320, height: 180 }, dsf = 1) {
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: dsf });
  page.setDefaultTimeout(240000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 60000 });
  // עזרים בדף: התחלת עבודת מונית ברכב, מעבר לשלב, נסיעה אל המטרה
  await page.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), EC = T.api('economy');
    const H = window.__taxi = {};
    H.until = (fn, max = 3000, chunk = 5) => { let n = 0; while (!fn() && n < max) { T.step(chunk); n += chunk; } return fn(); };
    H.start = () => {
      EC.unlock('jobs:taxi');
      if (M.active()) M.abort && M.abort();
      if (!M.startJob('taxi')) return false;
      H.until(() => !M.active() || !M.active().intro, 2000, 10);
      if (!P.vehicle() || !V.get(P.vehicle()) || V.get(P.vehicle()).type !== 'sedan') {
        const p = P.position();
        if (P.vehicle()) { P.exit(); T.step(40); }
        const vid = V.spawn('sedan', { x: p.x + 4, z: p.z, heading: p.heading || 0 }, { driver: 'none' });
        P.teleport(p.x + 5.2, p.z, 0); T.step(1); P.enter(vid); T.step(60);
      }
      return true;
    };
    // עצירה ליד נקודה, בכיוון הכביש (כדי שהנוסע יבוא מהמדרכה)
    H.park = (x, z, h) => { const vid = P.vehicle(); V.teleport(vid, { x, z, heading: h }); T.input.clear(); T.step(30); };
    H.pax = () => T.api('npc').get('taxi_pax');
    H.kid = () => T.api('npc').get('taxi_kid');
    H.fares = () => T.events(400).filter((e) => e.type === 'taxi:fare').map((e) => e.payload);
    // מצלמה על הכביש (לא בתוך בניין): המועמד הראשון שעל כביש
    H.camOn = (cands, look, fov) => {
      const C = T.api('city');
      // קו ראייה פנוי: אף קופסת בניין (עד הגג שלה) לא חוצה את הקו מהמצלמה אל הנוסע
      const clear = (q) => {
        for (let i = 0; i <= 20; i++) {
          const t = i / 20, x = q.x + (look.x - q.x) * t, y = q.y + (look.y - q.y) * t, z = q.z + (look.z - q.z) * t;
          for (const bx of C.collidersNear(x, z, 1) || []) if (x > bx.minX - 0.3 && x < bx.maxX + 0.3 && z > bx.minZ - 0.3 && z < bx.maxZ + 0.3 && (bx.top == null || bx.top > y - 0.2)) return false;
        }
        return true;
      };
      const road = (q) => { try { return C.onRoad(q.x, q.z); } catch { return false; } };
      // גובה המצלמה — מעל הקרקע שמתחתיה (בגבעות הקרקע עולה), והקו לא עובר מתחת לקרקע
      const W = T.api('world');
      for (const q of cands) { const gh = W.heightAt(q.x, q.z); if (Number.isFinite(gh)) q.y = Math.max(q.y, gh + (q.y - look.y + 1)); }
      const above = (q) => { for (let i = 1; i < 20; i++) { const t = i / 20, x = q.x + (look.x - q.x) * t, z = q.z + (look.z - q.z) * t, y = q.y + (look.y - q.y) * t; const gh = W.heightAt(x, z); if (Number.isFinite(gh) && gh > y - 0.3) return false; } return true; };
      const clear0 = clear;
      const clearAll = (q) => clear0(q) && above(q);
      const c = cands.find((q) => road(q) && clearAll(q)) || cands.find(clearAll) || cands.find(road) || cands[0];
      H.lastCam = { c, look, n: cands.map((q) => [road(q), clear0(q), above(q)]) };
      P.cameraCut({ x: c.x, y: c.y, z: c.z, lx: look.x, ly: look.y, lz: look.z, fov: fov || 46, duration: 0, then: 'hold' });
      return c;
    };
    H.incidents = () => T.events(400).filter((e) => e.type === 'taxi:incident').map((e) => e.payload);
  });
  return { page, errors };
}
const sysErrors = (page) => page.evaluate(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.error).join('; ')));

try {
  // ---------- ב) נסיעה נקייה ----------
  console.log('— ב) נסיעה שלמה ונקייה');
  const { page, errors } = await open('?test=missions');
  const r = await page.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), EC = T.api('economy'), H = window.__taxi;
    const out = {};
    T.step(30);
    out.started = H.start();
    const a = M.active();
    out.phase0 = a && a.phase;
    out.paxSpawned = !!H.pax();
    const px = H.pax();
    // מתקרבים: 40 מ' מהנוסע — הוא מנופף
    const tg = a.target;
    const dx = tg.x - px.x, dz = tg.z - px.z, dl = Math.hypot(dx, dz) || 1;
    const ux = -dz / dl, uz = dx / dl, rh = Math.atan2(ux, -uz); // לאורך הכביש, והנוסע מימין
    H.park(px.x + (dx / dl) * 4 - ux * 40, px.z + (dz / dl) * 4 - uz * 40, rh);
    out.waving = H.pax().waving;
    out.kid = H.kid() ? { waving: H.kid().waving } : null;
    // עוצרים לידו
    H.park(px.x + (dx / dl) * 3.5, px.z + (dz / dl) * 3.5, rh);
    out.board = H.until(() => M.active() && M.active().phase === 'board', 300, 5);
    T.step(30);
    out.walking = H.pax().state;
    out.notWaving = !H.pax().waving;
    out.drop = H.until(() => M.active() && M.active().phase === 'drop', 900, 5);
    T.step(10);
    const v = V.get(P.vehicle()), g = H.pax();
    out.sit = g.state;
    out.inCar = Math.hypot(g.x - v.x, g.z - v.z);
    out.kidSit = H.kid() ? H.kid().state : null;
    const el = document.querySelector('.tc-taxi');
    out.meterEl = !!el;
    out.meterText = el ? el.querySelector('.fare').textContent : '';
    // נוסעים ליעד (טלפורט — נסיעה נקייה: בלי מכה), עוצרים
    const d = M.active().target;
    const before = EC.money();
    H.park(d.x, d.z, P.position().heading);
    out.alight = H.until(() => !M.active() || M.active().phase === 'alight', 300, 5);
    T.step(20);
    out.door = H.pax() && H.pax().state;
    out.sayText = el ? el.querySelector('.say').textContent : '';
    out.done = H.until(() => !M.active(), 600, 5);
    out.pay = EC.money() - before;
    out.fare = H.fares().slice(-1)[0];
    out.completed = T.events(300).some((e) => e.type === 'mission:completed' && e.payload.id === 'job:taxi');
    out.meterGone = !document.querySelector('.tc-taxi');
    // הולך משם ואחר כך נעלם
    T.step(60);
    const l = H.pax();
    out.leaving = l && l.state;
    const lp = l ? { x: l.x, z: l.z } : null;
    T.step(60);
    const l2 = H.pax();
    out.walked = lp && l2 ? Math.hypot(l2.x - lp.x, l2.z - lp.z) : 0;
    const p = P.position();
    H.park(p.x + 300, p.z, 0);
    T.step(60 * 5);
    out.gone = !H.pax();
    return out;
  });
  ok('העבודה התחילה, הנוסע מחכה על המדרכה', r.started && r.phase0 === 'pickup' && r.paxSpawned, JSON.stringify([r.started, r.phase0, r.paxSpawned]));
  ok('מתקרבים — הנוסע מנופף', r.waving, String(r.waving) + (r.kid ? ' ילד: ' + r.kid.waving : ''));
  ok('עוצרים לידו — הוא הולך אל הרכב', r.board && r.walking === 'walk' && r.notWaving, JSON.stringify([r.board, r.walking]));
  ok('הוא נכנס ויושב ברכב', r.drop && r.sit === 'sit' && r.inCar < 2.2, `${r.sit} ${r.inCar && r.inCar.toFixed(2)} מ' מהמרכז${r.kidSit ? ' · ילד: ' + r.kidSit : ''}`);
  ok('מונה על המסך', r.meterEl && /₪\s*\d+\.\d\d/.test(r.meterText), r.meterText);
  ok('ביעד: הוא יוצא מהרכב ואומר משהו', r.alight && r.door && r.sayText.length > 3, `${r.door} · "${r.sayText}"`);
  ok('התשלום = מונה + טיפ, והטיפ חיובי בנסיעה נקייה', r.done && r.completed && r.fare && r.fare.pay === r.fare.fare + r.fare.tip && r.fare.tip > 0 && r.pay >= r.fare.pay, JSON.stringify(r.fare) + ' קיבלת ₪' + r.pay);
  ok('המונה נעלם בסוף', r.meterGone);
  ok('הנוסע הולך משם, ונעלם כשמתרחקים', r.leaving === 'walk' && r.walked > 1 && r.gone, `${r.leaving} ${r.walked && r.walked.toFixed(1)} מ' · נעלם: ${r.gone}`);
  const clean = r.fare || {};

  // ---------- ג) נסיעה פרועה ----------
  console.log('— ג) נסיעה פרועה');
  const w = await page.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), H = window.__taxi;
    const out = {};
    out.started = H.start();
    let a = M.active();
    const px = H.pax();
    const tg = a.target;
    H.park(tg.x, tg.z, P.position().heading);
    out.drop = H.until(() => M.active() && M.active().phase === 'drop', 900, 5);
    const inc0 = H.incidents().length;
    // נהיגה אמיתית (המונה רץ), ואור אדום אמיתי: מחכים שהרמזור יתחלף לאדום ונכנסים לצומת במהירות
    const g = T.api('city').roadGraph();
    const tr = T.api('traffic');
    let red = null;
    for (const n of g.nodes.filter((x) => x.signal).slice(0, 12)) {
      for (const e of g.edges.filter((x) => (x.a === n.id || x.b === n.id) && x.pts.length > 4 && x.cls !== 'highway')) {
        const pts = e.a === n.id ? e.pts : e.pts.slice().reverse();
        let acc = 0, k = 1;
        for (; k < pts.length && acc < 45; k++) acc += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
        if (acc < 45) continue;
        const s = { x: pts[k - 1][0], z: pts[k - 1][1] };
        const h = Math.atan2(n.x - s.x, -(n.z - s.z));
        // הנהג כאן מחזיק רק גז, בלי הגה: צריך זרוע ישרה. בזרוע מתעקלת הוא עולה על המדרכה ונתקע בעמוד הרמזור לפני הצומת
        const off = Math.max(...pts.slice(0, k).map((q) => Math.abs((q[0] - s.x) * Math.cos(h) + (q[1] - s.z) * Math.sin(h))));
        if (off > 1) continue;
        red = { n, s, h };
        break;
      }
      if (red) break;
    }
    out.redNode = red && red.n.id;
    if (red) {
      // מחכים לתחילת האדום בזרוע הזו
      let prev = tr.signal(red.n.id, red.h + Math.PI), sw = 0;
      for (let i = 0; i < 200; i++) { T.step(30); const st = tr.signal(red.n.id, red.h + Math.PI); if (st === 'red' && prev !== 'red') { sw = 1; break; } prev = st; }
      out.redSwitch = sw;
      H.park(red.s.x, red.s.z, red.h);
      T.api('traffic').clearArea && T.api('traffic').clearArea(red.n.x, red.n.z, 70);
      T.input.hold('up');
      let maxK = 0;
      out.near = 1e9;
      for (let i = 0; i < 60; i++) {
        T.step(5);
        const pp = P.position();
        maxK = Math.max(maxK, pp.kmh || 0);
        const dn = Math.hypot(pp.x - red.n.x, pp.z - red.n.z);
        if (dn < out.near) { out.near = dn; out.nearKmh = Math.round(pp.kmh || 0); out.light = tr.signal(red.n.id, pp.heading + Math.PI); }
        if (Math.hypot(pp.x - red.s.x, pp.z - red.s.z) > 60) break;
      }
      T.input.release('up');
      out.maxKmh = Math.round(maxK);
    }
    // מכות (אירוע התנגשות של הרכב — כמו שהפיזיקה פולטת)
    const vid = P.vehicle();
    for (let i = 0; i < 3; i++) { T.emit('vehicle:collision', { vid, other: 'vehicle', otherVid: 'x', impulse: 14 }); T.step(90); }
    out.inc = H.incidents().slice(inc0).map((x) => x.kind);
    // ליעד
    a = M.active();
    const d = a.target;
    H.park(d.x, d.z, P.position().heading);
    H.until(() => !M.active(), 900, 5);
    out.fare = H.fares().slice(-1)[0];
    return out;
  });
  ok('בנסיעה האמיתית המונה רץ (מעל המינימום)', w.fare && w.fare.meters > 10 && w.fare.fare > TARIFF.min, w.fare && `${w.fare.meters} מ' · ₪${w.fare.fare} · עד ${w.maxKmh} קמ"ש`);
  ok('הרכב באמת נכנס לצומת, באדום ובמהירות', w.redSwitch === 1 && w.near < 9 && w.nearKmh > 25 && w.light === 'red', `צומת ${w.redNode} · ${w.near && w.near.toFixed(1)} מ' מהמרכז · ${w.nearKmh} קמ"ש · ${w.light}`);
  ok('אור אדום נתפס', w.inc.includes('red'), `צומת ${w.redNode} · ${w.inc.join(',')}`);
  ok('מכות נספרות', w.inc.filter((k) => k === 'hit').length >= 2, w.inc.join(','));
  ok('בנסיעה פרועה הנוחות והטיפ יורדים', w.fare && w.fare.comfort < clean.comfort && w.fare.tip < clean.tip && w.fare.pay === w.fare.fare + w.fare.tip, `נקייה: נוחות ${clean.comfort} טיפ ₪${clean.tip} · פרועה: נוחות ${w.fare && w.fare.comfort} טיפ ₪${w.fare && w.fare.tip}`);
  const se = await sysErrors(page);
  ok('אין שגיאות מערכת', !se.length && !errors.filter((e) => !/favicon|requestfailed/.test(e)).length, se.concat(errors).slice(0, 4).join(' | '));
  await page.close();

  // ---------- ה) נוסעים עם אופי ----------
  console.log('— ה) נוסעים עם אופי');
  const { page: cp, errors: cErr } = await open('?test=missions');
  const ch = await cp.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), A = T.api('audio'), H = window.__taxi;
    T.step(30);
    T.api('economy').unlock('jobs:taxi');
    // נסיעה מסוג מסוים: דרך jobs/gigs.js (אותו בנאי של המונית)
    const ride = (id, fn) => {
      if (M.active()) { M.abort(); T.step(5); }
      const def = window.__TC3D_GIGS.taxiDef(id);
      var seqS = (T.events(1)[0] || { seq: 0 }).seq;
      if (!def || !M.start(def.id, { def, force: true })) return { err: 'no start ' + id };
      H.until(() => !M.active() || !M.active().intro, 2000, 10);
      const out = { brief: M.brief() };
      const p = P.position();
      if (!P.vehicle()) { const vid = V.spawn('sedan', { x: p.x + 4, z: p.z, heading: p.heading || 0 }, { driver: 'none' }); P.teleport(p.x + 5.2, p.z, 0); T.step(1); P.enter(vid); T.step(60); }
      const tg = M.active().target;
      H.park(tg.x, tg.z, P.position().heading);
      out.drop = H.until(() => M.active() && M.active().phase === 'drop', 900, 5);
      const inc0 = H.incidents().length;
      fn && fn(out);
      out.inc = H.incidents().slice(inc0);
      out.gseq = out.gseq || 0;
      out.req = (document.querySelector('.tc-taxi .req') || {}).textContent || '';
      const d = M.active().target;
      H.park(d.x, d.z, P.position().heading);
      H.until(() => !M.active(), 900, 5);
      out.fare = H.fares().slice(-1)[0];
      out.gest = [...new Set([...((out.fare && out.fare.gestures) || []), ...T.events(300).filter((e) => e.seq > seqS && e.type === 'taxi:gesture').map((e) => e.payload.kind)])];
      return out;
    };
    const say = () => (document.querySelector('.tc-taxi .say') || {}).textContent || '';
    const honk = () => { T.input.hold('horn'); T.step(3); T.input.release('horn'); T.step(150); };
    const out = {};
    // (r4-island) נסיעות מלאות אל אי הדקל וממנו: איסוף, נסיעה, הורדה ותשלום
    out.isle = ['isle.hotel', 'isle.brit', 'isle.sunset'].map((id) => { const q = ride(id); return { id, err: q.err, drop: q.drop, fare: q.fare && q.fare.total != null ? q.fare.total : q.fare && (q.fare.pay || q.fare.fare), dest: q.brief && q.brief.note, x: Math.round(P.position().x), z: Math.round(P.position().z) }; });
    // שקט ונקי: הרדיו כבוי, בלי צפירות
    A.setStation('off');
    out.calm = ride('headache', () => { T.step(400); });
    // שקט ופרוע: רדיו דולק (מבקש לכבות), שתי צפירות, אחר כך מכבים — "תודה"
    const st = (A.stations()[0] || {}).id || 'kol_turbo';
    A.setStation(st);
    out.loud = ride('headache', (o) => {
      o.radioOn = A.station();
      let asked = false;
      for (let i = 0; i < 80 && !asked; i++) { T.step(10); asked = /לכבות את הרדיו/.test(say()); }
      o.asked = asked;
      T.step(60 * 9);
      honk(); honk();
      A.setStation('off');
      let thanks = false;
      for (let i = 0; i < 60 && !thanks; i++) { T.step(10); thanks = /תודה/.test(say()); }
      o.thanks = thanks;
    });
    // ממהר לטיסה וצפירה
    A.setStation('off');
    out.flight = ride('passport', (o) => {
      honk();
      o.hornInc = H.incidents().filter((x) => x.kind === 'horn').slice(-1);
      // מכה (כמו שהפיזיקה פולטת) — נאחז
      T.emit('vehicle:collision', { vid: P.vehicle(), other: 'vehicle', otherVid: 'x', impulse: 9 }); T.step(30);
      // הזמן אוזל — מסתכל בשעון (עד שנשאר פחות מ-60% מהזמן, ועוד קצת)
      const a0 = M.active(), tl0 = a0 && a0.timeLeft;
      H.until(() => !M.active() || (M.active().timeLeft != null && M.active().timeLeft < (tl0 || 60) * 0.6), 60 * 120, 30);
      T.step(60 * 4);
    });
    return out;
  });
  ok('אי הדקל: אל המלון, אל וילה, ומהמרינה לטיילת — נוסע נאסף, הגיע ושילם', (ch.isle || []).length === 3 && ch.isle.every((q) => !q.err && q.drop && q.fare > 0) && ch.isle.slice(0, 2).every((q) => Math.hypot(q.x - 335, q.z - 1270) < 380) && ch.isle[2].x > 800, JSON.stringify(ch.isle));
  const c = ch.calm || {}, l = ch.loud || {}, f = ch.flight || {};
  ok('הבקשה של הנוסע — בכרטיס ההוראות ובמונה', c.brief && /בלי צפירות/.test(c.brief.note) && /בקשה: .*בלי צפירות/.test(c.req), (c.brief && c.brief.note) + ' · ' + c.req);
  ok('נסיעה שקטה ונקייה: טיפ, ובלי פירוט של הורדות', c.fare && c.fare.tip > 0 && c.fare.breakdown && !c.fare.breakdown.length, JSON.stringify(c.fare));
  ok('רדיו דולק — הנוסע השקט מבקש לכבות', l.asked && l.radioOn && l.radioOn !== 'off', String(l.radioOn));
  ok('צפירות נספרות (H)', l.inc && l.inc.filter((x) => x.kind === 'horn').length >= 2, l.inc && l.inc.map((x) => x.kind + x.delta).join(','));
  ok('כיבו את הרדיו — "תודה"', l.thanks);
  ok('הטיפ של השקט יורד אחרי צפירות ורדיו, והפירוט מסביר למה', l.fare && l.fare.tip < c.fare.tip && l.fare.breakdown.some((b) => b.kind === 'horn'), `נקייה ₪${c.fare && c.fare.tip} · רועשת ₪${l.fare && l.fare.tip} · ${JSON.stringify(l.fare && l.fare.breakdown)}`);
  const hq = (l.inc || []).find((x) => x.kind === 'horn'), hf = (f.hornInc || []).concat(f.inc || []).find((x) => x.kind === 'horn');
  ok('צפירה מפריעה לממהר לטיסה הרבה פחות מלשקט', hq && hf && Math.abs(hf.delta) < Math.abs(hq.delta), `טיסה ${hf && hf.delta} · שקט ${hq && hq.delta}`);
  // רואים את זה: הנוסע נאחז במכה / בלימה, הממהר מסתכל בשעון, ובסוף נסיעה טובה — יד על הלב
  ok('במכה — הנוסע מגיב בתנועה (נאחז)', (l.gest || []).includes('brace') || (f.gest || []).includes('brace'), JSON.stringify({ quiet: l.gest, flight: f.gest }));
  ok('ממהר לטיסה — מסתכל בשעון', (f.gest || []).includes('watch'), JSON.stringify(f.gest));
  ok('נסיעה טובה — יד על הלב ביציאה ("תודה")', (c.gest || []).includes('thanks'), JSON.stringify(c.gest));
  ok('ממהר לטיסה — בקשה: שדה התעופה', f.brief && /שדה התעופה/.test(f.brief.note), f.brief && f.brief.note);
  const se2 = await sysErrors(cp);
  ok('אין שגיאות מערכת (ה)', !se2.length && !cErr.filter((e) => !/favicon|requestfailed/.test(e)).length, se2.concat(cErr).slice(0, 4).join(' | '));
  await cp.close();

  // ---------- ד) צילומים ----------
  if (!argv.includes('--no-shots')) {
    console.log('— ד) צילומים');
    fs.mkdirSync(SHOTS, { recursive: true });
    const { page: sp } = await open('?test&seed=5&tod=11', { width: 1280, height: 720 }, 2);
    const cam = (fn) => sp.evaluate(fn);
    // הנוסע מחכה: הרכב מתקרב, מצלמה נמוכה מהכביש אל המדרכה
    const s1 = await cam(() => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), H = window.__taxi;
      T.step(2); T.input.tap('action'); T.step(60);
      // לצילום — נסיעה שהיעד שלה פתוח (לא סמטאות השוק)
      let okStart = false;
      for (let k = 0; k < 12 && !okStart; k++) okStart = H.start() && /בטיילת|במרינה|בטרמינל|בקניון/.test(M.active().objective);
      if (!M.active()) return null;
      const a = M.active(), px = H.pax(), tg = a.target;
      const dx = tg.x - px.x, dz = tg.z - px.z, dl = Math.hypot(dx, dz) || 1;
      const ux = -dz / dl, uz = dx / dl, rh = Math.atan2(ux, -uz);
      H.park(px.x + (dx / dl) * 3.5 - ux * 21, px.z + (dz / dl) * 3.5 - uz * 21, rh); // מחוץ לרדיוס העצירה — עוד לא עולה
      T.step(60);
      const g = H.pax();
      const dX = dx / dl, dZ = dz / dl, cands = [];
      for (const [a, b] of [[4.5, 9], [3.5, 9], [5.5, 11], [3, 7]]) cands.push({ x: g.x + dX * a + ux * b, y: g.y + 1.7, z: g.z + dZ * a + uz * b });
      H.camOn(cands, { x: g.x - ux * 6 + dX * 1.5, y: g.y + 1.05, z: g.z - uz * 6 + dZ * 1.5 }, 52);
      T.step(20);
      return { waving: g.waving };
    });
    await sp.screenshot({ path: path.join(SHOTS, 'taxi_1_waiting.png') });
    ok('צילום: הנוסע מחכה', !!s1 && s1.waving, path.join(SHOTS, 'taxi_1_waiting.png'));
    // הנוסע ברכב: מצלמה מבחוץ מימין־קדימה, דרך החלון
    const s2 = await cam(() => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), H = window.__taxi;
      const g0 = H.pax(), a = M.active();
      const p = P.position();
      H.park(a.target.x, a.target.z, p.heading);
      H.until(() => M.active() && M.active().phase === 'drop', 900, 5);
      T.step(80); // שורת העלייה מופיעה במונה
      const v = V.get(P.vehicle()), g = H.pax();
      const h = v.heading, rx = Math.cos(h), rz = Math.sin(h), fx = Math.sin(h), fz = -Math.cos(h);
      const cx = v.x + rx * 3.6 + fx * 2.2, cz = v.z + rz * 3.6 + fz * 2.2;
      P.cameraCut({ x: cx, y: g.y + 1.45, z: cz, lx: g.x, ly: g.y + 0.95, lz: g.z, fov: 40, duration: 0, then: 'hold' });
      T.step(20);
      return { sit: g.state, x0: g0 && g0.x };
    });
    await sp.screenshot({ path: path.join(SHOTS, 'taxi_2_in_car.png') });
    ok('צילום: הנוסע ברכב', s2 && s2.sit === 'sit', path.join(SHOTS, 'taxi_2_in_car.png'));
    // הנוסע יורד: ביעד, באמצע היציאה — הדלת פתוחה
    const s3 = await cam(() => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), H = window.__taxi;
      const a = M.active();
      H.park(a.target.x, a.target.z, P.position().heading);
      H.until(() => !M.active() || M.active().phase === 'alight', 300, 1);
      T.step(30);
      const v = V.get(P.vehicle()), g = H.pax();
      const h = v.heading, rx = Math.cos(h), rz = Math.sin(h), fx = Math.sin(h), fz = -Math.cos(h);
      // מהכביש (צד הנהג, מלפנים או מאחור) אל הדלת הימנית
      const cands = [];
      for (const [r, f, y] of [[-2.6, 7.5, 2.3], [-2.6, -7.5, 2.3], [-1.6, 5.5, 1.9], [-1.6, -5.5, 1.9], [-1.2, 8.5, 2.6], [-1.2, -8.5, 2.6], [0.6, 5, 1.8], [0.6, -5, 1.8], [-2, 4, 6], [-2, -4, 6]]) cands.push({ x: v.x + rx * r + fx * f, y: g.y + y, z: v.z + rz * r + fz * f });
      H.camOn(cands, { x: g.x * 0.6 + v.x * 0.4, y: g.y + 0.95, z: g.z * 0.6 + v.z * 0.4 }, 44);
      T.step(34); // המצלמה מתייצבת; הנוסע באמצע היציאה
      return { state: H.pax() && H.pax().state, phase: M.active() && M.active().phase };
    });
    await sp.screenshot({ path: path.join(SHOTS, 'taxi_3_alight.png') });
    ok('צילום: הנוסע יורד', s3 && s3.phase === 'alight', path.join(SHOTS, 'taxi_3_alight.png') + ' ' + JSON.stringify(s3));
    await sp.close();
  }
} finally {
  await browser.close();
  server.close();
}
const failed = results.filter((x) => !x.pass);
console.log(`\n${results.length - failed.length}/${results.length} עברו`);
process.exit(failed.length ? 1 : 0);
