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
ok('שעות: המרכז מתרוקן בלילה, הפרברים מתמלאים', fillAt('downtown', 12) > 0.8 && fillAt('downtown', 2) < 0.5 && fillAt('suburbs', 12) < 0.65 && fillAt('suburbs', 2) > 0.8 && fillAt('sports', 2) < 0.1);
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
  // בנתיב: הצד הפנימי של כל מכונית חונה ברחוב רחוק מהקו האמצעי (רחוב עם חניה: 2.1 מ' חניה, 3.4 מ' נתיב)
  out.inLane = 0; out.min = 9;
  for (const s of all) { const n = C.nearestRoad(s.x, s.z, 12); if (!n) continue; const g = C.roadGraph().edges.find((e) => e.id === n.edgeId); if (g && g.cls === 'street' && n.dist < 6) { const e = n.dist - s.W; out.min = Math.min(out.min, e); if (e < 3.2) out.inLane++; if (n.dist + s.W > 5.45) out.onWalk = (out.onWalk || 0) + 1; } }
  // התנועה עצמה, דקה של נסיעה במרכז ובפרברים: הרווח הצדדי הקטן ביותר בין רכב נוסע למכונית חונה
  out.gap = 9; out.beside = 0; out.stuck = 0;
  for (const d of ['downtown', 'suburbs']) {
    const L = all.filter((s) => s.on && s.d === d), c = L[L.length >> 1]; P.teleport(c.x + Math.cos(c.h) * -2.6, c.z - Math.sin(c.h) * 2.6, c.h); T.step(120);
    for (let i = 0; i < 60; i++) {
      T.step(30);
      for (const v of V.list()) {
        if (v.driver !== 'ai' || v.type === 'police' || Math.abs(v.speed) < 2) continue; // ניידת במרדף: ליד השחקן החונה הופכת לרכב אמיתי, רחוק ממנו — לא נבדק
        for (const s of all) {
          if (!s.on || Math.abs(s.x - v.x) > 6 || Math.abs(s.z - v.z) > 6) continue;
          const dx = v.x - s.x, dz = v.z - s.z, al = Math.abs(dx * Math.sin(s.h) - dz * Math.cos(s.h)), la = Math.abs(dx * Math.cos(s.h) + dz * Math.sin(s.h));
          if (al < s.L + 1.5) { out.beside++; const g = la - s.W - 0.95; if (g < out.gap) { out.gap = +g.toFixed(2); out.gapAt = [v.type, Math.round(v.x), Math.round(v.z), s.d, +Math.sin(v.heading - s.h).toFixed(2)]; } }
        }
      }
    }
  }
  // מכונית בודדת על רחוב, בלי רמזור ובלי שכנה צמודה מאחור, על קטע ישר
  const good = all.filter((s) => s.on && (s.d === 'downtown' || s.d === 'suburbs') && ![7, 14, 21, 28].some((b) => all.some((o) => o !== s && o.on && Math.hypot(o.x - (s.x - Math.sin(s.h) * b), o.z - (s.z + Math.cos(s.h) * b)) < 4.5)));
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
  T.input.hold('up'); for (let i = 0; i < 110; i++) { T.step(4); if (s.vid) vid = s.vid; const c = vid && V.get(vid); if (c && Math.hypot(c.x - p0.x, c.z - p0.z) > 0.4) break; }
  T.input.clear();
  const g = vid ? V.get(vid) : null, me = V.get(P.vehicle());
  out.hit = { vid: !!vid, moved: g ? +Math.hypot(g.x - p0.x, g.z - p0.z).toFixed(2) : 0, damage: g && g.damage, me: me && +Math.hypot(me.x - a[0], me.z - a[1]).toFixed(1), type: s.type, off: !s.on };
  // 2ב) מכונית חונה שנדחפה אל הנתיב ואין מישהו לידה — חוזרת למקום שלה (לפני כן התנועה עמדה מאחוריה כל עוד השחקן בסביבה)
  {
    const s2 = good[Math.floor(good.length * 0.7)], c2 = pt(s2, 0, 9);
    P.teleport(c2[0], c2[1], s2.h); T.step(20); if (P.mode() !== 'foot') P.exit(); T.step(120);
    const b2 = pt(s2, 0.3, s2.W + 0.75); P.teleport(b2[0], b2[1], s2.h); T.step(10);
    const id2 = s2.vid, q2 = pt(s2, -1.5, 2.6), w2 = pt(s2, 14, 9);
    out.pushed = { vid: !!id2 };
    if (id2) {
      P.teleport(w2[0], w2[1], s2.h); T.step(50); V.teleport(id2, { x: q2[0], z: q2[1], heading: s2.h + 0.8 }); T.step(60);
      const g1 = V.get(id2); out.pushed.d0 = +Math.hypot(g1.x - s2.x, g1.z - s2.z).toFixed(2);
      T.step(1200); const g2 = V.get(id2); out.pushed.d1 = g2 ? +Math.hypot(g2.x - s2.x, g2.z - s2.z).toFixed(2) : 0; out.pushed.on = s2.on || !!s2.vid;
    }
  }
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
ok('התפוסה ב-12:00 לפי הרובע', Math.abs(r.fill.downtown - 0.85) < 0.08 && Math.abs(r.fill.suburbs - 0.6) < 0.08, JSON.stringify(r.fill));
ok('אף מכונית חונה לא בנתיב הנסיעה', r.inLane === 0, `${r.inLane}, הקרובה ביותר ${r.min.toFixed(2)} מ' מהאמצע`);
ok('כל החונות על הכביש, אף אחת לא על המדרכה', !r.onWalk, `${r.onWalk || 0}`);
ok('רכבי התנועה עוברים ליד החונות עם רווח', r.beside > 100 && r.gap > -0.1 /* לפי רוחב 1.9 מ' לכל רכב */, `${r.beside} מפגשים, הרווח הקטן ביותר ${r.gap} מ' ${JSON.stringify(r.gapAt)}`);
ok('נסיעה בנתיב ליד מכונית חונה לא מפעילה אותה', r.pass.live === 0);
ok('פגיעה: הופכת לרכב אמיתי ונדחפת', r.hit.vid && r.hit.moved > 0.3 && r.hit.off, JSON.stringify(r.hit));
ok('נדחפה אל הנתיב — חוזרת למקום שלה', r.pushed.vid && r.pushed.d0 > 2 && r.pushed.d1 < 0.4 && r.pushed.on, JSON.stringify(r.pushed));
ok('ברגל צמוד אליה — רכב אמיתי', r.foot.live, JSON.stringify(r.foot));
ok('התרחקו בלי לגעת — חוזרת לתפאורה', !r.back.vid && r.back.on, JSON.stringify(r.back));
ok('נכנסים אליה ונוהגים, והמקום מתפנה', r.enter.mine && r.enter.slotFree, JSON.stringify(r.enter));
console.log('  זמן יצירת רכב אמיתי:', r.spawnMs, 'מ"ש ·', JSON.stringify(r.end));
// הכבאית שליד תחנת הכיבוי, במקשים כמו שחקן: מתקרבים ברגל, E, נוסעים, E
{
  const p = await browser.newPage({ viewport: { width: 320, height: 180 } });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(server.url + '?test&keys&blur=0&nosave&nomenu&quality=low&tod=12');
  await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
  const step = (n) => p.evaluate((n) => window.__TC3D.step(n), n);
  const key = async (k, n = 6) => { await p.keyboard.down(k); await step(n); await p.keyboard.up(k); await step(4); };
  const st = () => p.evaluate(() => { const T = window.__TC3D, P = T.api('player'), v = P.vehicle && P.vehicle(), g = v && T.api('vehicles').get(v), q = P.position(); return { mode: P.mode(), type: g ? g.type : null, x: q.x, z: q.z }; });
  await p.evaluate(() => { const T = window.__TC3D, V = T.api('vehicles'); T.api('traffic').setDensity(0); T.api('player').teleport(1513.2, 1564.2, Math.PI / 2); T.step(20); });
  if ((await st()).mode !== 'foot') { await key('KeyE'); await step(180); }
  await p.evaluate(() => { const T = window.__TC3D, V = T.api('vehicles'); for (const v of V.list()) { const g = typeof v === 'string' ? V.get(v) : v; if (g && Math.hypot(g.x - 1513, g.z - 1564) < 4) V.despawn(g.id || v); } T.api('player').teleport(1513.4, 1563.9, Math.PI / 2); T.step(20); });
  // הולכים אליה עד שהיא הופכת לרכב אמיתי (קרוב מ-1.15 מ')
  await p.keyboard.down('KeyW');
  for (let i = 0; i < 25; i++) { await step(8); if (await p.evaluate(() => { const V = window.__TC3D.api('vehicles'); return V.list().some((v) => { const g = typeof v === 'string' ? V.get(v) : v; return g && g.type === 'firetruck' && Math.hypot(g.x - 1517.6, g.z - 1567.4) < 2; }); })) break; }
  await p.keyboard.up('KeyW'); await step(20); await key('KeyE'); await step(400);
  const a = await st(); await key('KeyW', 200); const b = await st(); await key('Space', 200); await key('KeyE'); await step(240); const c = await st();
  ok('הכבאית במקשים: E נכנס, W נוסע, E יוצא', a.type === 'firetruck' && Math.hypot(a.x - b.x, a.z - b.z) > 5 && c.mode === 'foot', JSON.stringify([a.type, +Math.hypot(a.x - b.x, a.z - b.z).toFixed(1), c.mode]));
  await p.close();
}
ok('אין שגיאות', !errs.length, errs.slice(0, 2).join(' | '));
await browser.close(); await server.close();
console.log(res.every(Boolean) ? `כל ${res.length} הבדיקות עברו` : `נכשלו ${res.filter((x) => !x).length} מתוך ${res.length}`);
process.exit(res.every(Boolean) ? 0 : 1);
