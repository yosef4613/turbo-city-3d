#!/usr/bin/env node
// בדיקת כלי הרכב (PLAN.md סעיף 12.5): פותח את מגרש הניסוי (?test=vehicles) ב-Chromium ובודק דרך __TC3D:
// תאוצה 0–100, מרחק בלימה, רדיוס סיבוב, דריפט (בלם יד), קפיצה מרמפה (airborne/landed), יציבות בסלאלום (לא מתהפך),
// התנגשות בקיר ובבניין (בלי לעבור דרכם, נזק), רכב מול רכב, סירה, דטרמיניזם, ביצועים (60 רכבים), החוזה, ובלי שגיאות קונסול.
// צילומים (‎--shots): כל הדגמים מקרוב ביום ובלילה, רצף נהיגה ודריפט — לתיקייה מחוץ למאגר (TC3D_SHOTS).
// שימוש: node tests/vehicles/vehicles.mjs [--no-build] [--shots] [--headed]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'vehicles'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) { console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר: ' + SHOTS); process.exit(1); }
const argv = process.argv.slice(2);
const WANT_SHOTS = argv.includes('--shots');
if (WANT_SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}

const results = [];
const ok = (name, cond, info = '') => {
  results.push({ name, pass: !!cond, info });
  console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`);
};

const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({
  headless: !argv.includes('--headed'),
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
});

// עמוד קטן לבדיקות הפיזיקה (כל step מצייר פריים — בלי GPU זה איטי), עמוד מלא לצילומים
async function open(query, viewport = { width: 96, height: 64 }) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.exposeFunction('__vshot', async (name) => { if (WANT_SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png'), timeout: 180000 }); return true; });
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
  // עזרים בדף
  await page.evaluate(() => {
    const T = window.__TC3D, V = T.api('vehicles');
    const H = {
      T, V, R: T.api('render'),
      spot: (k) => V.testGround().spots[k],
      // רכב בדיקה: פיזיקה מלאה, נהג מחשב
      car(type, pose) { const id = V.spawn(type, pose, { driver: 'ai' }); V.physicsMode(id, 'full'); T.step(1); return id; },
      upY(id) { const o = V.object3d(id); const e = o.matrixWorld.elements; o.updateMatrixWorld(); return o.matrixWorld.elements[5]; },
      // מריץ צעדים עד שהתנאי מתקיים (או עד max)
      until(fn, max, k = 2) { for (let i = 0; i < max; i += k) { T.step(k); if (fn(i)) return i + k; } return -1; },
      // בלי ציור כבד: המצלמה לשמיים, ובלי אולם התצוגה
      quiet() { H.R.setCameraOverride({ x: 0, y: 3000, z: 0, lx: 0, ly: 6000, lz: 1, fov: 10 }); for (const v of V.list()) if (v.driver === 'none') V.despawn(v.id); },
      events: (type, n = 400) => T.events(n).filter((e) => e.type === type).map((e) => e.payload),
    };
    window.H = H;
  });
  return { page, errors };
}

try {
  const { page, errors } = await open('?test=vehicles&seed=1&tod=12');
  // ---- 0) עלייה וחוזה ----
  const base = await page.evaluate(() => {
    const { T, V } = window.H;
    T.step(2);
    const r = { statuses: T.statuses(), contract: T.contract(), types: V.types(), count: V.list().length, spec: V.spec('sport') };
    window.H.quiet();
    return r;
  });
  ok('מגרש הניסוי עולה, vehicles במצב ok', base.statuses.vehicles === 'ok', JSON.stringify(base.statuses));
  ok('ה-api לפי החוזה', Object.keys(base.contract).length === 0, JSON.stringify(base.contract));
  // r3-car-types: 19 הוותיקים + 32 של r7-cars2 + 3 סירות (ודו־גלגליים — אם נוספו)
  const BASE22 = ['hatch', 'sedan', 'jeep', 'pickup', 'sport', 'wedge', 'comet', 'suv', 'minivan', 'luxury', 'ev', 'oldpickup', 'taxi', 'police', 'ambulance', 'firetruck', 'bus', 'truck', 'tow', 'motorboat', 'yacht', 'fishboat'];
  ok('כל הדגמים: ≥ 54 סוגים, כולל 22 הוותיקים', base.types.length >= 54 && BASE22.every((t) => base.types.includes(t)), `${base.types.length}: ${base.types.join(',')}`);
  ok('אולם התצוגה: כל הדגמים חונים (חוץ מסוס הרכיבה)', base.count >= base.types.filter((t) => t !== 'horse').length, `${base.count} רכבים`);
  const ext = await page.evaluate(() => { const { V } = window.H; const id = V.spawn('sedan', V.testGround().spots.lane(3), { driver: 'none' }); const r = { door: V.setDoor(id, 'left', 0.5), seat: V.seat(id, 'driver'), doors: V.doors(id).length, st: V.state(id) }; V.despawn(id); return r; });
  ok('תוספות: setDoor, seat, doors, state', ext.door === true && ext.seat && Number.isFinite(ext.seat.eye.y) && ext.doors === 2 && ext.st && Number.isFinite(ext.st.rpm), JSON.stringify(ext.seat));
  // סבב 3: שדות ה-telemetry שנסגרו (nitro כמות 0..1, nitroOn, siren, brake, slip, drift), setColor, ולהבת הניטרו
  const tel = await page.evaluate(() => {
    const { V, T, car } = window.H;
    const id = car('wedge', V.testGround().spots.lane(2));
    const t0 = V.telemetry(id);
    const R = T.api('render');
    // המצלמה ליד הרכב (רכבים רחוקים מדי לא מעודכנים בציור)
    const look = () => { const g = V.get(id); R.setCameraOverride({ x: g.x + 6, y: g.y + 2, z: g.z + 6, lx: g.x, ly: g.y, lz: g.z, fov: 50 }); };
    const flame = () => { look(); T.render(); const o = V.object3d(id); const f = o && o.children.find((c) => c.renderOrder === 5); return f ? f.visible : null; };
    const f0 = flame();
    for (let i = 0; i < 6; i++) { V.setControls(id, { throttle: 1, boost: 1, brake: 0, steer: 0, handbrake: 0 }); T.step(5); }
    const t1 = V.telemetry(id), f1 = flame();
    V.setControls(id, { throttle: 0, boost: 0, brake: 1 }); T.step(4);
    const t2 = V.telemetry(id), f2 = flame();
    V.setColor(id, '#2f7fd1');
    const col = V.object3d(id).children[0].material.color.getHexString();
    const pol = V.spawn('police', V.testGround().spots.lane(4), { driver: 'ai' }); V.setSiren(pol, true); T.step(1);
    const sir = V.telemetry(pol).siren;
    V.despawn(id); V.despawn(pol);
    R.setCameraOverride(null);
    return { t0, t1, t2, f0, f1, f2, col, sir };
  });
  const al = await page.evaluate(() => { const { V } = window.H; return ['pickup_old', 'tow_truck', 'race_car', 'boat_motor', 'shuki_coupe'].map((t) => { const id = V.spawn(t, V.testGround().spots.lane(1), { driver: 'none' }); const g = V.get(id); V.despawn(id); return [t, g && g.type]; }); });
  ok('כינויי סוגים לתפקידי הסיפור', al.every(([, ty]) => !!ty) && al.find((a) => a[0] === 'tow_truck')[1] === 'tow' && al.find((a) => a[0] === 'boat_motor')[1] === 'motorboat', JSON.stringify(al));
  const keys = ['nitro', 'nitroOn', 'siren', 'brake', 'slip', 'drift'];
  ok('telemetry: כל השדות קיימים', keys.every((k) => k in tel.t0), keys.filter((k) => !(k in tel.t0)).join(','));
  ok('telemetry: nitro כמות 0..1, nitroOn בוליאני', tel.t0.nitro >= 0 && tel.t0.nitro <= 1 && typeof tel.t1.nitroOn === 'boolean' && tel.t1.nitroOn && tel.t1.nitro < tel.t0.nitro, `${tel.t0.nitro}→${tel.t1.nitro}, on=${tel.t1.nitroOn}`);
  ok('telemetry: brake 0..1 בבלימה, slip 0..1, drift מספר', tel.t2.brake > 0.5 && tel.t2.slip >= 0 && tel.t2.slip <= 1 && Number.isFinite(tel.t2.drift), JSON.stringify({ b: tel.t2.brake, s: tel.t2.slip, d: tel.t2.drift }));
  ok('setSiren → telemetry.siren', tel.sir === true);
  ok('setColor משנה את צבע המרכב', tel.col !== '' && tel.col !== 'ffffff', tel.col);
  ok('להבת ניטרו: מוסתרת → נראית כש-nitroOn → נכבית', tel.f0 === false && tel.f1 === true && tel.f2 === false, `${tel.f0}/${tel.f1}/${tel.f2}`);

  // ---- 1) תאוצה 0–100 ----
  const acc = await page.evaluate(() => {
    const { T, V, car, until, spot } = window.H;
    const out = {};
    for (const [t, lane] of [['hatch', 0], ['sedan', 1], ['sport', 2], ['wedge', 3], ['ev', 0], ['bus', 1], ['police', 2]]) {
      const id = car(t, spot('lane')(lane));
      V.setControls(id, { throttle: 1 });
      const target = t === 'bus' ? 60 : 100;
      const n = until(() => V.get(id).kmh >= target, 60 * 40);
      out[t] = { s: n / 60, target, gear: V.telemetry(id).gear };
      V.despawn(id);
    }
    return out;
  });
  // (סבב 4: החלפת הילוך שומרת שליש מהמומנט — הסדאן מהיר ב-0.3 שנ׳; הגבול התחתון ירד מ-6.5 ל-6)
  const range = { hatch: [7.5, 12], sedan: [6, 11], sport: [3.2, 6], wedge: [2.3, 4.6], ev: [3.8, 6.8], bus: [10, 30], police: [4.5, 8.5] };
  for (const [t, r] of Object.entries(acc)) ok(`תאוצה 0–${r.target} (${t})`, r.s > range[t][0] && r.s < range[t][1], `${r.s.toFixed(2)} שנ׳ (יעד ${range[t][0]}–${range[t][1]})`);

  // ---- 2) מהירות מרבית (ספורט, 25 שנ׳) ומרחק בלימה 100→0 ----
  const brake = await page.evaluate(() => {
    const { T, V, car, until, spot } = window.H;
    const id = car('sedan', spot('lane')(1));
    V.setControls(id, { throttle: 1 });
    until(() => V.get(id).kmh >= 100, 60 * 20);
    const a = V.get(id);
    V.setControls(id, { brake: 1 });
    const n = until(() => V.get(id).speed < 0.3, 60 * 10);
    const b = V.get(id);
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const drift = Math.abs(b.x - a.x);
    V.despawn(id);
    // מהירות מרבית
    const s = car('sport', spot('lane')(2));
    V.setControls(s, { throttle: 1 });
    let top = 0;
    for (let i = 0; i < 60 * 14; i += 6) { T.step(6); top = Math.max(top, V.get(s).kmh); }
    V.despawn(s);
    return { dist, t: n / 60, drift, top };
  });
  ok('בלימה 100→0 (סדאן)', brake.dist > 30 && brake.dist < 46, `${brake.dist.toFixed(1)} מ', ${brake.t.toFixed(2)} שנ׳, סטייה ${brake.drift.toFixed(2)} מ'`);
  ok('הבלימה ישרה (בלי סטייה)', brake.drift < 1, `${brake.drift.toFixed(2)} מ'`);
  ok('ספורט: מהירות גבוהה', brake.top > 200, `${brake.top} קמ"ש תוך 14 שנ׳`);

  // ---- 3) רדיוס סיבוב ----
  const turn = await page.evaluate(() => {
    const { T, V, car, spot } = window.H;
    const out = {};
    for (const t of ['hatch', 'sedan', 'bus']) {
      const sp = spot('skid');
      const id = car(t, { x: sp.x - 60, z: sp.z - 40, heading: 0 });
      V.setControls(id, { throttle: t === 'bus' ? 0.35 : 0.18, steer: 1 });
      T.step(60 * 6);
      const pts = [];
      for (let i = 0; i < 60 * 8; i += 6) { T.step(6); { const g = V.get(id); pts.push([g.x, g.z, g.kmh]); } }
      let cx = 0, cz = 0;
      for (const p of pts) { cx += p[0]; cz += p[1]; }
      cx /= pts.length; cz /= pts.length;
      const r = pts.reduce((a, p) => a + Math.hypot(p[0] - cx, p[1] - cz), 0) / pts.length;
      out[t] = { r, kmh: pts[pts.length - 1][2] };
      V.despawn(id);
    }
    return out;
  });
  const tr = { hatch: [3.8, 7], sedan: [4.2, 7.5], bus: [7, 14] };
  for (const [t, r] of Object.entries(turn)) ok(`רדיוס סיבוב (${t})`, r.r > tr[t][0] && r.r < tr[t][1], `${r.r.toFixed(2)} מ' ב-${r.kmh} קמ"ש (יעד ${tr[t][0]}–${tr[t][1]})`);

  // ---- 4) דריפט: בלם יד בפנייה, ואחר כך גז ונגד־היגוי ----
  const drift = await page.evaluate(() => {
    const { T, V, car, until, spot, upY } = window.H;
    const out = {};
    for (const t of ['sport', 'sedan']) {
      const sp = spot('start');
      const id = car(t, { x: sp.x + 40, z: sp.z, heading: 0 });
      V.setControls(id, { throttle: 1 });
      until(() => V.get(id).kmh >= 75, 60 * 15);
      const h0 = V.get(id).heading;
      let maxDrift = 0, minUp = 1, minKmh = 999;
      V.setControls(id, { throttle: 0.4, steer: 1, handbrake: 1 });
      for (let i = 0; i < 40; i += 2) { T.step(2); maxDrift = Math.max(maxDrift, Math.abs(V.telemetry(id).drift)); }
      // שומרים על הדריפט עם גז ונגד־היגוי חלקי
      V.setControls(id, { throttle: 0.85, steer: 0.35 });
      let held = 0;
      for (let i = 0; i < 90; i += 2) {
        T.step(2);
        const tm = V.telemetry(id);
        maxDrift = Math.max(maxDrift, Math.abs(tm.drift));
        if (Math.abs(tm.drift) > 12) held += 2;
        minUp = Math.min(minUp, upY(id));
        minKmh = Math.min(minKmh, tm.kmh);
      }
      // יציאה: היגוי ישר — הרכב מתייצב
      V.setControls(id, { throttle: 0.5 });
      const rec = until(() => Math.abs(V.telemetry(id).drift) < 4, 60 * 4);
      const turned = Math.abs(((V.get(id).heading - h0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      out[t] = { maxDrift, held: held / 60, minUp, minKmh, recover: rec / 60, turned: (turned * 180) / Math.PI };
      V.despawn(id);
    }
    return out;
  });
  for (const [t, d] of Object.entries(drift)) {
    ok(`דריפט (${t}): זווית החלקה`, d.maxDrift > 18 && d.maxDrift < 85, `מרבית ${d.maxDrift}°, נשמר ${d.held.toFixed(2)} שנ׳, מהירות מזערית ${d.minKmh} קמ"ש`);
    ok(`דריפט (${t}): מתייצב ולא מתהפך`, d.recover > 0 && d.recover < 3.5 && d.minUp > 0.85, `התייצב תוך ${d.recover.toFixed(2)} שנ׳, up.y ≥ ${d.minUp.toFixed(2)}`);
  }

  // ---- 5) קפיצה מהרמפה ----
  const jump = await page.evaluate(() => {
    const { T, V, car, until, spot, upY, events } = window.H;
    const sp = spot('ramp');
    const id = car('sedan', sp);
    V.setControls(id, { throttle: 1 });
    let minUp = 1;
    const n0 = T.events(1000).length;
    until(() => { minUp = Math.min(minUp, upY(id)); return V.get(id).z < sp.z - 280; }, 60 * 20);
    V.setControls(id, { brake: 1 });
    T.step(120);
    const air = events('vehicle:airborne').filter((e) => e.vid === id);
    const land = events('vehicle:landed').filter((e) => e.vid === id);
    const r = { air: air.length, land: land[0] || null, minUp, upEnd: upY(id), dmg: V.get(id).damage, n0 };
    V.despawn(id);
    return r;
  });
  ok('רמפה: airborne + landed', jump.air > 0 && !!jump.land, JSON.stringify(jump.land));
  ok('landed: גם airTime ו-dist (למשימות)', !!jump.land && Number.isFinite(jump.land.airTime) && Number.isFinite(jump.land.dist), JSON.stringify(jump.land));
  ok('רמפה: זמן באוויר ומרחק', jump.land && jump.land.airtime > 0.5 && jump.land.distance > 12, jump.land ? `${jump.land.airtime} שנ׳, ${jump.land.distance} מ'` : '');
  ok('רמפה: נוחת על הגלגלים', jump.minUp > 0.6 && jump.upEnd > 0.95, `up.y מזערי ${jump.minUp.toFixed(2)}, בסוף ${jump.upEnd.toFixed(3)}`);

  // ---- 6) יציבות: סלאלום חד במהירות גבוהה ----
  const slalom = await page.evaluate(() => {
    const { T, V, car, until, spot, upY } = window.H;
    const out = {};
    for (const t of ['suv', 'minivan', 'sport', 'truck']) {
      const sp = spot('start');
      const id = car(t, { x: sp.x + 10, z: sp.z + 40, heading: 0 });
      V.setControls(id, { throttle: 1 });
      until(() => V.get(id).kmh >= (t === 'truck' ? 70 : 110), 60 * 25);
      let minUp = 1;
      for (let k = 0; k < 10; k++) {
        V.setControls(id, { throttle: 0.6, steer: k % 2 ? 1 : -1 });
        for (let i = 0; i < 42; i += 3) { T.step(3); minUp = Math.min(minUp, upY(id)); }
      }
      V.setControls(id, { brake: 1 });
      T.step(120);
      out[t] = { minUp, end: upY(id) };
      V.despawn(id);
    }
    return out;
  });
  for (const [t, s] of Object.entries(slalom)) ok(`יציבות בסלאלום (${t}): לא מתהפך`, s.minUp > 0.6 && s.end > 0.95, `up.y מזערי ${s.minUp.toFixed(2)}`);

  // ---- 7) התנגשויות: קיר, בניין, רכב חונה ----
  const crash = await page.evaluate(() => {
    const { T, V, car, until, spot, events } = window.H;
    const out = {};
    // קיר בטון (z = מרכז-300)
    const w = spot('wall');
    const id = car('sedan', { x: w.x, z: w.z, heading: 0 });
    V.setControls(id, { throttle: 1 });
    let minZ = Infinity, maxKmh = 0;
    for (let i = 0; i < 60 * 8; i += 2) { T.step(2); const g = V.get(id); minZ = Math.min(minZ, g.z); maxKmh = Math.max(maxKmh, g.kmh); if (i > 60 * 6) V.setControls(id, { brake: 1 }); }
    const ev = events('vehicle:collision').filter((e) => e.vid === id);
    out.wall = { minZ, wallZ: w.z - 100, ev: ev.length, other: ev[0] && ev[0].other, impulse: ev[0] && ev[0].impulse, dmg: V.get(id).damage, maxKmh };
    V.despawn(id);
    // בניין
    const b = spot('building');
    const id2 = car('suv', { x: b.x, z: b.z, heading: 0 });
    V.setControls(id2, { throttle: 1 });
    let minZ2 = Infinity;
    for (let i = 0; i < 60 * 5; i += 2) { T.step(2); minZ2 = Math.min(minZ2, V.get(id2).z); }
    const ev2 = events('vehicle:collision').filter((e) => e.vid === id2 && e.other === 'building');
    out.building = { minZ: minZ2, face: b.z - 70 + 9, ev: ev2.length, dmg: V.get(id2).damage };
    V.despawn(id2);
    // רכב מול רכב חונה
    const s = spot('start');
    const parked = V.spawn('hatch', { x: s.x + 70, z: s.z - 120, heading: Math.PI / 2 }, { driver: 'none' });
    T.step(60);
    const p0 = V.get(parked);
    const id3 = car('sedan', { x: s.x + 70, z: s.z - 40, heading: 0 });
    V.setControls(id3, { throttle: 0.7 });
    until(() => V.get(id3).kmh > 45, 60 * 6);
    V.setControls(id3, { throttle: 0.3 });
    T.step(60 * 4);
    const p1 = V.get(parked);
    const ev3 = events('vehicle:collision').filter((e) => e.vid === id3 && e.other === 'vehicle');
    out.car = { moved: Math.hypot(p1.x - p0.x, p1.z - p0.z), ev: ev3.length, otherVid: ev3[0] && ev3[0].otherVid === parked, dmgA: V.get(id3).damage, dmgB: p1.damage };
    V.despawn(id3); V.despawn(parked);
    return out;
  });
  ok('קיר: אירוע התנגשות', crash.wall.ev > 0, `${crash.wall.ev} אירועים, impulse ${crash.wall.impulse}, ב-${crash.wall.maxKmh} קמ"ש`);
  ok('קיר: לא עובר דרכו', crash.wall.minZ > crash.wall.wallZ - 0.5, `z מזערי ${crash.wall.minZ.toFixed(2)}, הקיר ${crash.wall.wallZ.toFixed(2)}`);
  ok('קיר: נזק', crash.wall.dmg > 0.05, `נזק ${crash.wall.dmg}`);
  ok('בניין: התנגשות בלי לעבור דרכו', crash.building.ev > 0 && crash.building.minZ > crash.building.face - 0.6, `z מזערי ${crash.building.minZ.toFixed(2)}, החזית ${crash.building.face}`);
  ok('רכב מול רכב: אירוע עם otherVid, הרכב החונה זז', crash.car.ev > 0 && crash.car.otherVid && crash.car.moved > 0.5, `זז ${crash.car.moved.toFixed(2)} מ', נזק ${crash.car.dmgA}/${crash.car.dmgB}`);

  // ---- 7ב) נזק (סבב 4, משוב הבעלים: "עשן שחור ואש, ואין לי איך להמשיך"): מתון, setDamageMul, הושבת פעם אחת, repair, respawnNear ----
  const dmg = await page.evaluate(() => {
    const { T, V, car, spot, events } = window.H;
    if (typeof V.setDamageMul !== 'function' || typeof V.respawnNear !== 'function') return { missing: true };
    const w = spot('wall');
    // המאגר שומר 300 אירועים אחרונים — סופרים לפי המספר הסידורי (seq), לא לפי האורך (מאגר מלא = אורך קבוע)
    const lastSeq = () => { const e = T.events(1)[0]; return e ? e.seq : 0; };
    // נגיחה בקיר (‎z = w.z − 100) במהירות נתונה: מאיצים ומחזיקים מהירות עד ההתנגשות
    const crash = (id, kmh) => {
      V.teleport(id, { x: w.x, z: w.z - 35, heading: 0 }); T.step(2);
      const n0 = lastSeq();
      for (let i = 0; i < 60 * 9; i += 2) {
        const g = V.get(id);
        V.setControls(id, { throttle: g.kmh < kmh ? 1 : 0.25 });
        T.step(2);
        if (T.events(2000).some((e) => e.seq > n0 && e.type === 'vehicle:collision' && e.payload.vid === id)) break;
      }
      V.setControls(id, { brake: 1 }); T.step(40);
      return V.get(id).damage;
    };
    const a = car('sedan', { x: w.x, z: w.z, heading: 0 });
    const d1 = crash(a, 70), d3 = (crash(a, 70), crash(a, 70));
    V.despawn(a);
    const b = car('sedan', { x: w.x, z: w.z, heading: 0 });
    V.setDamageMul(b, 0.3);
    const dMul = crash(b, 70);
    V.despawn(b);
    // הושבת: מקדם 5, נגיחות עד ההשבתה — ואז עוד אחת
    const c = car('sedan', { x: w.x, z: w.z, heading: 0 });
    V.setDamageMul(c, 5);
    let k = 0; while (!V.state(c).damage || V.state(c).damage < 1) { crash(c, 90); if (++k > 12) break; }
    crash(c, 60);
    const destroyed = events('vehicle:destroyed', 2000).filter((e) => e.vid === c).length;
    V.setControls(c, { throttle: 1 }); T.step(120);
    const deadKmh = V.get(c).kmh;
    const rep = V.repair(c);
    V.setLights(c, true);
    V.setControls(c, { throttle: 1 }); T.step(150);
    const after = { kmh: V.get(c).kmh, damage: V.get(c).damage, lights: V.telemetry(c).lights };
    const n1 = lastSeq();
    V.setDamageMul(c, 5); crash(c, 80);
    const pose = V.respawnNear(c);
    const resp = T.events(2000).filter((e) => e.seq > n1 && e.type === 'vehicle:respawned' && e.payload.vid === c).length;
    const afterResp = V.get(c);
    V.despawn(c);
    return { d1, d3, dMul, k, destroyed, deadKmh, rep, after, pose, resp, respDmg: afterResp.damage };
  });
  ok('api הנזק: setDamageMul, respawnNear', !dmg.missing);
  if (!dmg.missing) {
  ok('נזק מתון: נגיחה בקיר ב-70 קמ"ש', dmg.d1 > 0.04 && dmg.d1 < 0.2, `נזק ${dmg.d1.toFixed(3)}`);
  ok('שלוש נגיחות ב-70 — עדיין בלי עשן (נזק < 0.6)', dmg.d3 < 0.6, `נזק ${dmg.d3.toFixed(3)}`);
  ok('setDamageMul(vid, 0.3): פחות נזק', dmg.dMul > 0 && dmg.dMul < dmg.d1 * 0.45, `${dmg.dMul.toFixed(3)} מול ${dmg.d1.toFixed(3)}`);
  ok('vehicle:destroyed נשלח פעם אחת בדיוק, והרכב המושבת לא נוסע', dmg.destroyed === 1 && dmg.deadKmh < 3, `${dmg.destroyed} אירועים אחרי ${dmg.k} נגיחות, מהירות עם גז ${dmg.deadKmh}`);
  ok('repair(vid): נזק 0, נוסע שוב, אורות פועלים', dmg.rep === true && dmg.after.damage === 0 && dmg.after.kmh > 10 && dmg.after.lights === true, JSON.stringify(dmg.after));
  ok('respawnNear(vid): מתוקן ומוצב, vehicle:respawned', dmg.pose && Number.isFinite(dmg.pose.x) && Number.isFinite(dmg.pose.heading) && dmg.resp === 1 && dmg.respDmg === 0, JSON.stringify(dmg.pose));
  }

  // ---- 8) סירה ----
  const boat = await page.evaluate(() => {
    const { T, V, car, until, spot, upY } = window.H;
    const lk = spot('lake');
    const id = car('motorboat', { x: lk.x, z: lk.z + 80, heading: 0 });
    T.step(60);
    const y0 = V.get(id).y;
    V.setControls(id, { throttle: 1 });
    const n = until(() => V.get(id).kmh >= 40, 60 * 15);
    V.setControls(id, { throttle: 1, steer: 1 });
    const h0 = V.get(id).heading;
    let minUp = 1;
    for (let i = 0; i < 120; i += 3) { T.step(3); minUp = Math.min(minUp, upY(id)); }
    const turned = Math.abs(((V.get(id).heading - h0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    const r = { y0, t40: n / 60, turned: (turned * 180) / Math.PI, minUp, kmh: V.get(id).kmh };
    V.despawn(id);
    return r;
  });
  ok('סירה: צפה על המים', Math.abs(boat.y0 - 0.55) < 0.8, `גובה ${boat.y0.toFixed(2)}`);
  ok('סירה: מאיצה ל-40 קמ"ש', boat.t40 > 0 && boat.t40 < 12, `${boat.t40.toFixed(2)} שנ׳`);
  ok('סירה: פונה ונשארת יציבה', boat.turned > 40 && boat.minUp > 0.8, `פנתה ${boat.turned.toFixed(0)}°, up.y ≥ ${boat.minUp.toFixed(2)}`);

  // ---- 8ב) גרירה ומים ----
  const misc = await page.evaluate(() => {
    const { T, V, car, until, spot, events } = window.H;
    const sp = spot('start');
    const tw = car('tow', { x: sp.x + 60, z: sp.z - 200, heading: 0 });
    const c = V.spawn('hatch', { x: sp.x + 60, z: sp.z - 190, heading: 0 }, { driver: 'none' });
    T.step(2);
    const att = V.attachTow(tw, c);
    V.setControls(tw, { throttle: 0.6 });
    T.step(180);
    const a = V.get(tw), b = V.get(c);
    const gap = Math.hypot(a.x - b.x, a.z - b.z);
    const towedEv = events('vehicle:towed').filter((e) => e.vid === c);
    V.setControls(tw, { brake: 1 }); T.step(90);
    V.detachTow(tw); T.step(30);
    const a2 = V.get(tw), b2 = V.get(c);
    const gap2 = Math.hypot(a2.x - b2.x, a2.z - b2.z);
    V.despawn(tw); V.despawn(c);
    // רכב נוסע לתוך האגם
    const lk = spot('lake');
    const w = car('sedan', { x: lk.x - 200, z: lk.z + 25, heading: Math.PI / 2 });
    V.setControls(w, { throttle: 0.8 });
    until(() => V.telemetry(w).inWater, 60 * 15);
    const wet = events('vehicle:in-water').filter((e) => e.vid === w).length;
    V.despawn(w);
    return { att, gap, gap2, towedEv: towedEv.length, moved: a.kmh, wet };
  });
  ok('גרירה: attachTow והרכב נשאר על המשטח', misc.att && misc.gap < 3 && misc.towedEv >= 1, `מרחק ${misc.gap.toFixed(2)} מ' ב-${misc.moved} קמ"ש`);
  ok('גרירה: detachTow מוריד מאחור', misc.gap2 > 5 && misc.gap2 < 12, `${misc.gap2.toFixed(2)} מ'`);
  ok('רכב נכנס למים: vehicle:in-water', misc.wet > 0);

  // ---- 9) ביצועים: 60 רכבים בתנועה ----
  const perf = await page.evaluate(() => {
    const { T, V, spot } = window.H;
    const s = spot('start');
    const ids = [];
    for (let i = 0; i < 60; i++) {
      const id = V.spawn(i % 3 ? 'sedan' : 'hatch', { x: s.x - 60 + (i % 10) * 14, z: s.z - 40 - Math.floor(i / 10) * 30, heading: 0 }, { driver: 'ai' });
      V.setControls(id, { throttle: 0.5, steer: (i % 5 - 2) * 0.05 });
      ids.push(id);
    }
    T.step(30);
    const t0 = performance.now();
    T.step(180);
    const wall = (performance.now() - t0) / 180;
    const p = V.perf();
    for (const id of ids) V.despawn(id);
    return { p, wall };
  });
  ok('ביצועים: ≤ 1.2 מ"ש ל-update עם 60 רכבים', perf.p.ms <= 1.2, `חציון ${perf.p.ms} מ"ש, אחוזון 90 ${perf.p.p90} (full ${perf.p.full}, simple ${perf.p.simple}, sleep ${perf.p.sleep}); צעד שלם ${perf.wall.toFixed(2)} מ"ש`);

  // ---- 10) משולשים וקריאות ציור לרכב ----
  const tri = await page.evaluate(() => {
    const { V } = window.H;
    const out = {};
    let maxT = 0, maxC = 0, worst = '';
    for (const v of V.list()) {
      const o = V.object3d(v.id);
      let t = 0, c = 0;
      o.traverse((m) => {
        if (!m.isMesh || !m.visible) return;
        const g = m.geometry;
        const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
        t += m.isInstancedMesh ? n * m.count : n;
        c++;
      });
      if (t > maxT) { maxT = t; worst = v.type; }
      maxC = Math.max(maxC, c);
      out[v.type] = Math.round(t);
    }
    return { maxT, maxC, worst, out };
  });
  // הגבול לרמה הקרובה, כולל גלגלים: עד 12,000 לגוף ועוד ארבעה גלגלים (3,900–4,500) = 16,500. משאית ואוטובוס: 18,000. זה הגבול הסופי, לא מעלים שוב.
  // עוברים על כל הדגמים ברשימה (בנייה ישירה), ולא רק על מה שעומד במקרה בעולם. סירות נבנות אחרת, ונספרות כשהן בעולם.
  // OLD — דגמים שחרגו עוד לפני הכלל: אסור להם לגדול מעבר למספר שלהם.
  const OLD = { semi: 18762, tanker: 20580, carrier: 19744, tractor: 17138, sixsix: 18934, monster: 21462, watertank: 20398, semi_turbo: 18626, tanker_turbo: 20616, carrier_turbo: 19156 };
  const SP = await import('../../src/systems/vehicles/specs.js'), MC = await import('../../src/systems/vehicles/mesh_car.js');
  const nTri = (g) => (g && g.attributes ? (g.index ? g.index.count : g.attributes.position.count) / 3 : 0), limit = (t) => OLD[t] || (/truck|bus/.test(SP.mkInfo(t).kind) ? 18000 : 16500);
  const road = SP.TYPES.filter((t) => SP.mkInfo(t).kind !== 'boat'), count = {};
  for (const t of road) { const i = SP.mkInfo(t), G = MC.buildCar(i, 0), n = G.wheels ? G.wheels.length : 0; count[t] = ['shell', 'glass', 'detail', 'lights'].reduce((q, k) => q + nTri(G[k]), 0) + (n ? n * nTri(MC.buildWheel(i.r, i.tw, i.ds.rim || 'alloy', 0, i)) : 0); }
  const over = road.filter((t) => !(count[t] > 0 && count[t] <= limit(t))), top = road.filter((t) => !OLD[t]).sort((x, y) => count[y] / limit(y) - count[x] / limit(x))[0];
  ok(`משולשים: כל ${road.length} הדגמים בגבול (16,500 לרכב, 18,000 למשאית ולאוטובוס)`, !over.length, over.length ? over.map((t) => `${t} ${count[t]} מתוך ${limit(t)}`).join(', ') : `הקרוב ביותר לגבול ${top} ${count[top]}`);
  const wOver = Object.keys(tri.out).filter((t) => tri.out[t] > limit(t) + 50); // 50 — הצל שמתחת לרכב ועזרים קטנים
  ok('משולשים: גם הרכבים שבעולם בגבול', !wOver.length, wOver.length ? wOver.map((t) => `${t} ${tri.out[t]}`).join(', ') : `המרבי ${Math.round(tri.maxT)} (${tri.worst})`);
  ok('רכב: ≤ 6 קריאות ציור', tri.maxC <= 6, `${tri.maxC}`);
  // ---- 10ב) פנסים: בכל דגם יש פנסים ראשיים, אחוריים ולוחיות, והם נדלקים (לילה / setLights) ----
  const lamps = await page.evaluate(async () => {
    const { V } = window.H;
    const bad = [], off = [];
    const cars = V.list().filter((v) => V.spec(v.type).kind !== 'boat');
    for (const v of cars) {
      const o = V.object3d(v.id);
      let head = 0, tail = 0, plate = 0;
      o.traverse((m) => {
        const a = m.geometry && m.geometry.attributes.aGrp, U = m.material && m.material.userData && m.material.userData.U;
        if (!a || !U || !U.uL) return;
        for (let i = 0; i < a.count; i++) { const g = Math.round(a.getX(i)); if (g === 0) head++; else if (g === 1) tail++; else if (g === 8 || g === 9) plate++; }
      });
      if (!head || !tail) bad.push(`${v.type}:${head}/${tail}`); // הלוחיות — בפירוט הקרוב (tests/vehicles/models.mjs)
      V.setLights(v.id, true);
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))));
    for (const v of cars) {
      let L = null;
      V.object3d(v.id).traverse((m) => { const U = m.material && m.material.userData && m.material.userData.U; if (U && U.uL && !L) L = U.uL.value; });
      if (!L || !(L[0] > 1) || !(L[1] > 0.2)) off.push(v.type + ':' + (L ? L[0] + '/' + L[1] : 'אין'));
      V.setLights(v.id, null);
    }
    return { n: cars.length, bad, off };
  });
  ok('פנסים ראשיים ואחוריים בכל רכב (כל רמת פירוט)', !lamps.bad.length, `${lamps.n} דגמים; חסר: ${lamps.bad.join(', ') || '—'}`);
  ok('הפנסים נדלקים (setLights / לילה) בכל דגם', !lamps.off.length, lamps.off.join(', ') || `${lamps.n} דגמים`);

  // ---- 11) דטרמיניזם: אותה סדרה פעמיים ----
  const runSeq = async () => {
    const { page: p2, errors: e2 } = await open('?test=vehicles&seed=4');
    const s = await p2.evaluate(() => {
      const { T, V, spot } = window.H;
      window.H.quiet();
      const sp = spot('start');
      const a = V.spawn('sport', sp, { driver: 'ai' }); V.physicsMode(a, 'full');
      const b = V.spawn('sedan', { x: sp.x + 8, z: sp.z - 30, heading: 0.3 }, { driver: 'ai' });
      V.setControls(a, { throttle: 1, steer: 0.2 }); V.setControls(b, { throttle: 0.6 });
      T.step(200);
      V.setControls(a, { throttle: 0.6, steer: -1, handbrake: 1 });
      T.step(60);
      V.setControls(a, { throttle: 1, steer: 0.4 });
      T.step(120);
      return JSON.stringify(T.state().vehicles) + JSON.stringify(V.telemetry(a));
    });
    await p2.close();
    return { s, e2 };
  };
  const d1 = await runSeq(), d2 = await runSeq();
  ok('דטרמיניזם (שתי ריצות זהות)', d1.s === d2.s);

  // ---- 12) צילומים ----
  const shotErrors = [];
  if (WANT_SHOTS) {
    const { page: sp, errors: se } = await open('?test=vehicles&seed=1&tod=12', { width: 1280, height: 720 });
    shotErrors.push(se);
    await sp.evaluate(async () => {
      const { T, V, R, spot } = window.H;
      const vs = V.list();
      const ang = [[-4.2, 1.45, -5.2], [4.6, 1.7, 4.8]];
      const shootAll = async (tag, only) => {
        for (const v of vs) {
          if (only && !only.includes(v.type)) continue;
          const sp = V.spec(v.type);
          const k = Math.max(1, sp.len / 4.6);
          const [ax, ay, az] = ang[0];
          R.setCameraOverride({ x: v.x + ax * k, y: v.y + ay * Math.max(1, sp.h / 1.5), z: v.z + az * k, lx: v.x, ly: v.y + sp.h * 0.42, lz: v.z, fov: 42 });
          T.render();
          await window.__vshot(`${tag}_${v.type}`);
        }
      };
      T.setTime(12);
      T.step(1);
      await shootAll('day');
      for (const t of ['sedan', 'sport']) {
        const sd = vs.find((v) => v.type === t);
        V.setDoor(sd.id, 'left', 1);
        R.setCameraOverride({ x: sd.x - 5.5, y: sd.y + 1.7, z: sd.z - 3, lx: sd.x, ly: sd.y + 0.8, lz: sd.z, fov: 45 });
        T.render(); await window.__vshot(`day_door_${t}`);
        V.setDoor(sd.id, 'left', 0);
      }
      const s = spot('showroom');
      R.setCameraOverride({ x: s.x - 60, y: 6, z: s.z - 26, lx: s.x - 30, ly: 0.8, lz: s.z, fov: 55 }); T.render(); await window.__vshot('day_row_a');
      R.setCameraOverride({ x: s.x + 50, y: 7, z: s.z - 30, lx: s.x + 25, ly: 1.2, lz: s.z, fov: 55 }); T.render(); await window.__vshot('day_row_b');
      T.setTime(22);
      T.step(1);
      for (const v of vs) V.setLights(v.id, true);
      for (const v of vs) if (['police', 'ambulance', 'firetruck'].includes(v.type)) V.setSiren(v.id, true);
      await shootAll('night', ['sedan', 'sport', 'police', 'taxi', 'ambulance', 'bus', 'wedge', 'luxury', 'yacht']);
      R.setCameraOverride({ x: s.x - 60, y: 6, z: s.z - 26, lx: s.x - 30, ly: 0.8, lz: s.z, fov: 55 }); T.render(); await window.__vshot('night_row_a');
      for (const v of vs) V.setLights(v.id, null);
      T.setTime(17.6);
      T.step(1);
      // רצף נהיגה ודריפט: מצלמת מרדף
      const sp = spot('start');
      const id = V.spawn('sport', { x: sp.x + 40, z: sp.z, heading: 0 }, { driver: 'ai', color: '#C8312B' });
      V.physicsMode(id, 'full');
      const chase = async (name, dist = 8.5, h = 2.6) => {
        const g = V.get(id);
        const hd = g.heading;
        R.setCameraOverride({ x: g.x - Math.sin(hd) * dist + Math.cos(hd) * 2.2, y: g.y + h, z: g.z + Math.cos(hd) * dist + Math.sin(hd) * 2.2, lx: g.x, ly: g.y + 0.8, lz: g.z, fov: 58 });
        T.render();
        await window.__vshot(name);
      };
      V.setControls(id, { throttle: 1 });
      for (let k = 0; k < 6; k++) { T.step(40); await chase(`drive_${k}`); }
      V.setControls(id, { throttle: 1, boost: 1 });
      for (let k = 0; k < 2; k++) { T.step(30); await chase(`nitro_${k}`, 7, 2); }
      V.setControls(id, { throttle: 0.4, steer: 1, handbrake: 1 });
      for (let k = 0; k < 3; k++) { T.step(14); await chase(`drift_${k}`, 9, 3.2); }
      V.setControls(id, { throttle: 0.9, steer: 0.3 });
      for (let k = 0; k < 4; k++) { T.step(18); await chase(`drift_${3 + k}`, 9, 3.2); }
      // סירות
      const lk = spot('lake');
      const b = V.spawn('motorboat', { x: lk.x + 40, z: lk.z + 60, heading: 0 }, { driver: 'ai' });
      V.physicsMode(b, 'full');
      V.setControls(b, { throttle: 1, steer: 0.2 });
      T.step(300);
      const g = V.get(b);
      R.setCameraOverride({ x: g.x + 9, y: g.y + 3.5, z: g.z + 6, lx: g.x, ly: g.y + 0.6, lz: g.z, fov: 50 }); T.render(); await window.__vshot('boat_motor_run');
      const yy = V.list().find((v) => v.type === 'yacht');
      R.setCameraOverride({ x: yy.x + 24, y: yy.y + 8, z: yy.z - 18, lx: yy.x, ly: yy.y + 2, lz: yy.z, fov: 50 }); T.render(); await window.__vshot('boat_yacht');
    });
    await sp.close();
  }
  const allE = errors.concat(d1.e2, d2.e2, ...shotErrors);
  ok('אין שגיאות בקונסול (מגרש הניסוי)', allE.length === 0, allE.slice(0, 3).join(' | '));
  await page.close();

  // ---- 13) העיר הרגילה: רכב השחקן נוסע, ובגיבוי של כל השאר ----
  {
    const { page: p3, errors: e3 } = await open('?test&seed=2&fallback=render,world,city,player,traffic,missions,economy,police,audio,ui,core');
    const r = await p3.evaluate(() => {
      const T = window.__TC3D;
      T.input.hold('up');
      const s = T.step(200);
      T.input.clear();
      return { st: T.statuses(), speed: s.player.speed, contract: T.contract() };
    });
    ok('vehicles מלא כשכל השאר בגיבוי', r.st.vehicles === 'ok' && r.speed > 5, `${JSON.stringify(r.st)} מהירות ${r.speed}`);
    ok('אין שגיאות (השאר בגיבוי)', e3.length === 0, e3.slice(0, 3).join(' | '));
    await p3.close();
  }
} catch (err) {
  ok('הבדיקה רצה עד הסוף', false, String(err && err.stack ? err.stack : err));
} finally {
  await browser.close();
  await server.close();
}

const failed = results.filter((r) => !r.pass);
if (WANT_SHOTS) console.log(`\nצילומים: ${SHOTS}`);
console.log(failed.length ? `נכשלו ${failed.length} מתוך ${results.length}` : `הכול עבר (${results.length} בדיקות)`);
process.exit(failed.length ? 1 : 0);
