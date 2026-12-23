#!/usr/bin/env node
// (r4-gfx-streets) המכוניות החונות (src/systems/city/street/parked.js): הצבה, פגיעה, מעבר בנתיב, כניסה ברגל, חזרה לתפאורה, שעות.
// node tests/city/parked.mjs   (‏TC3D_DIST — בנייה אחרת; בלי בנייה — dist חייב להיות קיים)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { fillAt } from '../../src/systems/city/street/parked.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const res = [];
const ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
ok('שעות: המרכז מתרוקן בלילה, הפרברים מתמלאים', fillAt('downtown', 12) > 0.7 && fillAt('downtown', 2) < 0.3 && fillAt('suburbs', 12) < 0.45 && fillAt('suburbs', 2) > 0.8 && fillAt('sports', 2) < 0.1);
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await page.goto(server.url + '?test&rq=low&tod=12');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
const r = await page.evaluate(() => {
  const T = window.__TC3D, C = T.api('city'), P = T.api('player'), V = T.api('vehicles'), W = T.api('world');
  T.step(4);
  const all = C.parkedSlots(), out = { c: C.parkedCars() };
  out.ratio = (d) => 0; delete out.ratio;
  const rt = (d) => { const L = all.filter((s) => s.d === d); return L.filter((s) => s.on).length / Math.max(1, L.length); };
  out.fill = { downtown: rt('downtown'), suburbs: rt('suburbs'), sports: rt('sports') };
  // בנתיב: הצד הפנימי של כל מכונית חונה ברחוב רחוק מהקו האמצעי (נתיב התנועה: עד 3.7 מ' לרכב)
  out.inLane = 0; out.min = 9;
  for (const s of all) { const n = C.nearestRoad(s.x, s.z, 12); if (!n) continue; const g = C.roadGraph().edges.find((e) => e.id === n.edgeId); if (g && g.cls === 'street' && n.dist < 6) { const e = n.dist - s.W; out.min = Math.min(out.min, e); if (e < 3.95) out.inLane++; } }
  // מכונית בודדת על רחוב, בלי רמזור ובלי שכנה צמודה מאחור, על קטע ישר
  const good = all.filter((s) => s.on && (s.d === 'downtown' || s.d === 'suburbs') && !all.some((o) => o !== s && o.on && Math.hypot(o.x - (s.x - Math.sin(s.h) * 12), o.z - (s.z + Math.cos(s.h) * 12)) < 10));
  const pt = (s, back, left) => { const fx = Math.sin(s.h), fz = -Math.cos(s.h); return [s.x - fx * back + fz * left, s.z - fz * back - fx * left]; };
  T.api('traffic').setDensity(0);
  // 1) נסיעה בנתיב ליד מכונית חונה — לא מפעילה אותה
  let s = good[0], a = pt(s, 22, 2.35);
  P.teleport(a[0], a[1], s.h); T.api('traffic').clearArea(s.x, s.z, 200); T.step(20);
  T.input.hold('up'); let maxLive = 0; for (let i = 0; i < 30; i++) { T.step(4); maxLive = Math.max(maxLive, s.vid ? 1 : 0); } T.input.clear();
  out.pass = { live: maxLive };
  // 2) נסיעה ישר לתוכה
  s = good[Math.floor(good.length / 2)]; a = pt(s, 24, 0.25);
  P.teleport(a[0], a[1], s.h); T.api('traffic').clearArea(s.x, s.z, 200); T.step(20);
  const p0 = { x: s.x, z: s.z }; let vid = null, tSpawn = 0;
  const sp = V.spawn; void sp;
  T.input.hold('up'); for (let i = 0; i < 60; i++) { T.step(4); if (s.vid) vid = s.vid; if (vid && i > 45) break; }
  T.input.clear();
  const g = vid ? V.get(vid) : null, me = V.get(P.vehicle());
  out.hit = { vid: !!vid, moved: g ? +Math.hypot(g.x - p0.x, g.z - p0.z).toFixed(2) : 0, damage: g && g.damage, me: me && +Math.hypot(me.x - a[0], me.z - a[1]).toFixed(1), type: s.type, off: !s.on };
  // 3) ברגל: עומדים צמוד — הופכת לרכב אמיתי; מתרחקים — חוזרת; חוזרים ונכנסים
  s = good[Math.floor(good.length / 3)]; a = pt(s, 0, 9);
  P.teleport(a[0], a[1], s.h); T.step(20); const ex = P.exit ? P.exit() : 'no-exit'; T.step(90);
  const b = pt(s, 0.3, s.W + 0.75);
  P.teleport(b[0], b[1], s.h); T.step(10);
  out.foot = { ex, mode: P.mode(), live: !!s.vid };
  T.step(60); const q = pt(s, 30, 9); P.teleport(q[0], q[1], s.h); T.step(140);
  out.back = { vid: s.vid, on: s.on };
  P.teleport(b[0], b[1], s.h); T.step(10);
  const v3 = s.vid, en = v3 ? P.enter(v3) : null; T.step(200);
  out.enter = { en, mode: P.mode(), mine: P.vehicle() === v3, slotFree: !s.on && !s.vid };
  // 4) זמן ההחלפה
  const t0 = performance.now(); const ids = ['sedan', 'hatch', 'suv'].map((t, i) => V.spawn(t, { x: s.x + 300 + i * 8, z: s.z, heading: 0 }, { driver: 'none', color: '#fff' })); out.spawnMs = +((performance.now() - t0) / 3).toFixed(1);
  ids.forEach((i) => V.despawn(i));
  out.end = C.parkedCars();
  return out;
});
ok('הוצבו מכוניות: יותר מ-2,000 מקומות', r.c && r.c.slots > 2000, JSON.stringify(r.c));
ok('התפוסה ב-12:00 לפי הרובע', Math.abs(r.fill.downtown - 0.78) < 0.08 && Math.abs(r.fill.suburbs - 0.38) < 0.08, JSON.stringify(r.fill));
ok('אף מכונית חונה לא בנתיב הנסיעה', r.inLane === 0, `${r.inLane}, הקרובה ביותר ${r.min.toFixed(2)} מ' מהאמצע`);
ok('נסיעה בנתיב ליד מכונית חונה לא מפעילה אותה', r.pass.live === 0);
ok('פגיעה: הופכת לרכב אמיתי ונדחפת', r.hit.vid && r.hit.moved > 0.3 && r.hit.off, JSON.stringify(r.hit));
ok('ברגל צמוד אליה — רכב אמיתי', r.foot.live, JSON.stringify(r.foot));
ok('התרחקו בלי לגעת — חוזרת לתפאורה', !r.back.vid && r.back.on, JSON.stringify(r.back));
ok('נכנסים אליה ונוהגים, והמקום מתפנה', r.enter.mine && r.enter.slotFree, JSON.stringify(r.enter));
console.log('  זמן יצירת רכב אמיתי:', r.spawnMs, 'מ"ש ·', JSON.stringify(r.end));
ok('אין שגיאות', !errs.length, errs.slice(0, 2).join(' | '));
await browser.close(); await server.close();
console.log(res.every(Boolean) ? `כל ${res.length} הבדיקות עברו` : `נכשלו ${res.filter((x) => !x).length} מתוך ${res.length}`);
process.exit(res.every(Boolean) ? 0 : 1);
