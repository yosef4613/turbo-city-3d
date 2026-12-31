#!/usr/bin/env node
// (r6-luxury) הרכבים של הבתים באי הדקל: בכל בית רכב בדרגה הנכונה, לא חופף לכלום, ויש לו דרך לכביש; ובמדגם — נכנסים עם מקשים אמיתיים ויוצאים לכביש.
// node tests/city/island_cars.mjs [--node] [--n 12] [--part 1/3] (מקביל: שליש מהמדגם בכל תהליך)   · TC3D_DIST — תיקיית הבנייה
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { palmPlan, palmXZ, palmDist, PALM } from '../../src/shared/palm.js';
import { villaValues } from '../../src/shared/villa_value.js';
import { villaCars, blockers, box, boxesHit, boxDist, CAR_SIZE, TIER_CARS, PALACE_2, PALACE_3, HOTEL_CARS, DRIVE } from '../../src/shared/villa_cars.js';
import { mkInfo } from '../../src/systems/vehicles/specs.js';
import { CARS } from '../../src/systems/city/street/parked_data.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const res = [];
const ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const done = () => { console.log(res.every(Boolean) ? `כל ${res.length} הבדיקות עברו` : `נכשלו ${res.filter((x) => !x).length} מתוך ${res.length}`); process.exit(res.every(Boolean) ? 0 : 1); };

// ---------- בלי דפדפן: כל 190 הבתים ----------
const plan = palmPlan(), val = villaValues(), cars = villaCars(), by = new Map(plan.lots.map((v) => [v.id, []]));
for (const c of cars) by.get(c.lot).push(c);
const price = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/economy/econ.json'), 'utf8')).vehicles.list.map((v) => [v.id, v.price]));
const used = [...new Set([...TIER_CARS.slice(1).flat(), ...PALACE_2, ...PALACE_3, ...HOTEL_CARS.map((h) => h[1])])];
{
  const bad = used.filter((t) => { const i = mkInfo(t), s = CAR_SIZE[t]; return !i || !s || Math.abs(i.len - s[0]) > 0.005 || Math.abs(i.w - s[1]) > 0.005; });
  ok('המידות בטבלה = המידות של הדגמים', !bad.length, bad.join(', '));
  ok('לכל דגם יש צורה חונה אפויה ומחיר בסוכנות', used.every((t) => CARS[t] && price[t] > 0), used.filter((t) => !CARS[t] || !price[t]).join(', '));
  const lo = TIER_CARS.map((l) => (l ? Math.min(...l.map((t) => price[t])) : 0)), hi = TIER_CARS.map((l) => (l ? Math.max(...l.map((t) => price[t])) : 0));
  ok('כל דרגה — רכבים יקרים מהדרגה שלפניה', [2, 3, 4, 5].every((t) => lo[t] > hi[t - 1]), lo.slice(1).map((a, i) => `${i + 1}: ${a}–${hi[i + 1]}`).join(' · '));
}
const has = plan.lots.filter((v) => by.get(v.id).length);
ok('בכל בית יש רכב', has.length === plan.lots.length, `${has.length} מתוך ${plan.lots.length}`);
const right = plan.lots.filter((v) => { const L = by.get(v.id), t = val[v.id].tier; return L.length && TIER_CARS[t].includes(L[0].type) && (v.tip ? L.length >= 2 && L.length <= 3 : L.length === 1); });
ok('הרכב בדרגה של הבית (ארמון: 2–3 רכבים, הראשון מכונית־על)', right.length === plan.lots.length, `${right.length} מתוך ${plan.lots.length}`);
{
  const B = blockers(plan), R = cars.map((c) => { const i = mkInfo(c.type); return box([c.s, c.l], c.f, i.len / 2, i.w / 2); }), hit = [], road = [], sea = [];
  // הסמטאות: המדרכה נגמרת 4.9 מ' מקו האמצע
  const segD = (p, L) => { let d = 1e9; for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1], x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y))); d = Math.min(d, Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t)); } return d; };
  R.forEach((b, i) => {
    const c = cars[i], n = `${c.lot}/${c.type}`;
    for (const [p, r] of B.pts) if (boxDist(b, p) < r) { hit.push(n + ' עץ/פנס'); break; }
    B.houses.forEach((h, j) => { if (boxesHit(b, h, -0.12)) hit.push(n + ' בית ' + j); });
    R.forEach((o, j) => { if (j > i && boxesHit(b, o, 0.2)) hit.push(n + ' רכב ' + cars[j].lot); });
    for (const [a, e] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const p = [b.c[0] + b.f[0] * b.hl * a - b.f[1] * b.hw * e, b.c[1] + b.f[1] * b.hl * a + b.f[0] * b.hw * e], w = palmXZ(p[0], p[1]);
      if (palmDist(w[0], w[1]) < PALM.BEACH) sea.push(n);
      if (plan.roads.some((L) => segD(p, L) < 4.8)) road.push(n);
    }
  });
  ok('אף רכב לא חופף לבית, לעץ, לפנס או לרכב אחר', !hit.length, `${cars.length - new Set(hit.map((h) => h.split(' ')[0])).size} מתוך ${cars.length} ${hit.slice(0, 5).join(' | ')}`);
  ok('אף רכב לא על הכביש או המדרכה', !road.length, road.slice(0, 5).join(' | '));
  ok('כולם על הרמה, לא על החוף', !sea.length, sea.slice(0, 5).join(' | '));
}
{ // הבעלים: כל בית נראה אחרת — מאגר של כמה דגמים וצבעים בכל דרגה, ואף פעם לא אותו דגם אצל שני שכנים (באותה סמטה, עד 24 מ')
  let n = 0; const same = [];
  for (const a of plan.lots) for (const b of plan.lots) if (a.id < b.id && a.fr === b.fr && Math.hypot(a.s - b.s, a.l - b.l) < 24) { n++; if (by.get(a.id).some((x) => by.get(b.id).some((y) => x.type === y.type))) same.push(`${a.id}/${b.id}`); }
  ok('אין שני שכנים עם אותו דגם', !same.length, `${n - same.length} מתוך ${n} זוגות ${same.slice(0, 5).join(' ')}`);
  const pool = [1, 2, 3, 4, 5].map((t) => { const T = [...new Set(cars.filter((c) => c.tier === t).map((c) => c.type))]; return [T.length, T.reduce((k, x) => k + new Set(CARS[x].col).size, 0)]; });
  ok('בכל דרגה לפחות 3 דגמים ו-15 צירופי דגם וצבע', pool.every(([a, b]) => a >= 3 && b >= 15), pool.map(([a, b], i) => `${i + 1}: ${a} דגמים, ${b} צירופים`).join(' · '));
}
if (process.argv.includes('--node')) done();

// ---------- בדפדפן ----------
const { chromium } = await import('playwright'), { serve } = await import('../../tools/serve.mjs');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await browser.newPage({ viewport: { width: 320, height: 180 } }), errs = [];
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto(server.url + '?test&keys&blur=0&nosave&nomenu&quality=low&rq=low&tod=12');
await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const step = (n) => p.evaluate((n) => window.__TC3D.step(n), n);
const key = async (k, n = 6) => { await p.keyboard.down(k); await step(n); await p.keyboard.up(k); await step(4); };
// מחכים למצב עצמו (ברגל / נוהג), ולא למספר צעדים קבוע: הכניסה והיציאה תלויות גם בטעינות ברקע
const until = async (m, tries = 60) => { for (let i = 0; i < tries; i++) { if ((await p.evaluate(() => window.__TC3D.api('player').mode())) === m) return true; await step(12); await p.waitForTimeout(25); } return false; };
await step(4);
const S = await p.evaluate(() => { const C = window.__TC3D.api('city'); return { L: C.parkedSlots().filter((s) => s.villa != null).map((s) => ({ id: s.id, lot: s.villa, k: s.k, on: s.on, type: s.type, x: s.x, z: s.z, h: s.h, hex: s.hex, col: 0 })), hotel: C.parkedSlots().filter((s) => { const i = C.nearestRoad(s.x, s.z, 30); return s.villa == null && i && Math.hypot(s.x - i.x, s.z - i.z) < 30 && window.__TC3D.api('world').poi('palm_hotel') && Math.hypot(s.x - window.__TC3D.api('world').poi('palm_hotel').x, s.z - window.__TC3D.api('world').poi('palm_hotel').z) < 45; }).map((s) => s.type) }; });
ok('במשחק: כל הרכבים הוצבו ומצוירים', S.L.length === cars.length && S.L.every((s) => s.on), `${S.L.filter((s) => s.on).length} מתוך ${cars.length}`);
ok('במשחק: הרכבים שלפני המלון', S.hotel.length === HOTEL_CARS.length, S.hotel.join(', '));
{ // הרכב האמיתי עומד בגובה של התפאורה ושל השביל המצויר — לא שוקע ולא קופץ כשהוא מחליף אותה
  const low = await p.evaluate(([L, y]) => { const C = window.__TC3D.api('city'); return L.filter((s) => Math.abs(C.standLift(s.x, s.z) - y) > 0.015).map((s) => s.lot + '/' + s.type + ' ' + C.standLift(s.x, s.z).toFixed(3)); }, [S.L, DRIVE.lift]);
  ok('הגלגלים על השביל, לא בתוכו', !low.length, `${S.L.length - low.length} מתוך ${S.L.length} ${low.slice(0, 4).join(' | ')}`);
}
// מדגם: מכל דרגה, ענפים שונים, וגם הרכב השני של הארמון
const N = Number(arg('--n', 12)), pickN = [2, 2, 3, 2, 3], sample = [];
for (let t = 1; t <= 5; t++) { const L = S.L.filter((s) => val[s.lot].tier === t && (t < 5 ? s.k === 0 : true)); for (let i = 0; i < pickN[t - 1]; i++) sample.push(L[Math.floor(((i + 0.5) / pickN[t - 1]) * L.length)]); }
await p.evaluate(() => { window.__TC3D.api('traffic').setDensity(0); });
let good = 0; const log = [];
const [pi, pn] = arg('--part', '1/1').split('/').map(Number), mine = sample.slice(0, N).filter((_, i) => i % pn === pi - 1);
for (const s of mine) {
  const fx = Math.sin(s.h), fz = -Math.cos(s.h), W = CAR_SIZE[s.type][1] / 2;
  // ברגל, ליד דלת הנהג (שמאל), ואז E
  await p.evaluate(([x, z, h]) => { const T = window.__TC3D, P = T.api('player'); P.teleport(x, z, h); T.api('traffic').clearArea(x, z, 150); T.step(20); }, [s.x + fx * (CAR_SIZE[s.type][0] / 2 + 3), s.z + fz * (CAR_SIZE[s.type][0] / 2 + 3), s.h]);
  if ((await p.evaluate(() => window.__TC3D.api('player').mode())) !== 'foot') { await key('KeyE'); await until('foot'); await step(20); }
  await p.evaluate(([x, z, h, X, Z]) => { const T = window.__TC3D, V = T.api('vehicles'); const own = new Set(T.api('city').parkedSlots().map((q) => q.vid).filter(Boolean)); /* חונה שכבר הפך לרכב אמיתי כשהתקרבנו — לא מוחקים */ for (const g of V.list()) if (!own.has(g.id) && Math.hypot(g.x - X, g.z - Z) < 12) V.despawn(g.id); T.api('player').teleport(x, z, h); T.step(12); }, [s.x + fz * (W + 0.7), s.z - fx * (W + 0.7), s.h + Math.PI / 2, s.x, s.z]);
  await until('foot'); await step(30); await key('KeyE'); await until('drive'); await step(20);
  const at = () => p.evaluate(() => { const T = window.__TC3D, P = T.api('player'), id = P.vehicle && P.vehicle(), g = id && T.api('vehicles').get(id); if (!g) return null; const r = T.api('city').nearestRoad(g.x, g.z, 60); return { type: g.type, x: g.x, z: g.z, h: g.heading, v: g.speed, dmg: g.damage, road: r && r.dist, rh: r && r.heading }; });
  let g = await at(), why = '';
  const a0 = g;
  if (!g || g.type !== s.type || Math.hypot(g.x - s.x, g.z - s.z) > 1.5) why = 'לא נכנס: ' + JSON.stringify(g);
  else {
    // נוסעים כמו שחקן: ישר החוצה, ובכביש פונים לכיוון שמתרחק מקצה הסמטה
    let held = null, gas = false; const hold = async (k) => { if (held === k) return; if (held) await p.keyboard.up(held); if (k) await p.keyboard.down(k); held = k; };
    const pedal = async (on) => { if (on !== gas) { await p.keyboard[on ? 'down' : 'up']('KeyW'); gas = on; } };
    let inside = 0;
    for (let i = 0; i < 160 && g; i++) {
      let dh = 0;
      if (g.road < 6.5 || (val[s.lot].tip && g.road < 9)) { // אל כיוון הכביש, הקרוב לכיוון הנוכחי, עם תיקון לקו האמצע
        const n = await p.evaluate(([x, z]) => window.__TC3D.api('city').nearestRoad(x, z, 60), [g.x, g.z]);
        let q = n.heading; if (Math.cos(q - g.h) < 0) q += Math.PI;
        const sx = n.x - g.x, sz = n.z - g.z, side = sx * Math.cos(q) + sz * Math.sin(q); // חיובי — קו האמצע מימין
        dh = Math.atan2(Math.sin(q - g.h), Math.cos(q - g.h)) + Math.max(-0.5, Math.min(0.5, side * 0.12));
        if (g.road < 3.2 && Math.abs(Math.atan2(Math.sin(q - g.h), Math.cos(q - g.h))) < 0.5) inside++; else inside = 0;
        if (inside > 6) break;
      }
      await hold(dh > 0.08 ? 'KeyD' : dh < -0.08 ? 'KeyA' : null); await pedal(g.v < 4.2);
      await step(8); g = await at();
    }
    await hold(null); await pedal(false);
    if (inside <= 6) why = 'לא הגיע לכביש: ' + JSON.stringify(g); else if (g.dmg > 0.02) why = 'נפגע בדרך: ' + g.dmg;
    log.push(`${s.lot}·${s.type}·דרגה ${val[s.lot].tier}: ${a0 ? Math.hypot(g.x - a0.x, g.z - a0.z).toFixed(0) : '-'} מ'`);
  }
  if (why) { console.log(`   ✗ בית ${s.lot} (${s.type}): ${why}`); const f = arg('--shot', ''); if (f) await p.screenshot({ path: `${f}_${s.lot}.png` }); } else good++;
}
ok('מדגם במקשים: E נכנס, W/A/D יוצאים לכביש בלי פגיעה', good === mine.length, `${good} מתוך ${mine.length} · ${log.join(' · ')}`);
ok('אין שגיאות', !errs.length, errs.slice(0, 2).join(' | '));
await browser.close(); await server.close();
done();
