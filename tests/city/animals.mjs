#!/usr/bin/env node
// בעלי החיים (r7-animals, src/systems/animals). בונה (או TC3D_DIST / ‎--no-build), ובודק ב-low דרך __TC3D:
//  1. קיימים: יונים בכיכר, חתולים בעיר העתיקה, שחפים בחוף, כלב עם בעלים בפארק, דולפינים
//  2. עומדים במקום טוב: לא על כביש, לא מול דלת, לא במים ולא בקיר
//  3. בורחים: יונים וחתול מהולך רגל ומרכב; שום חיה לא בתוך המלבן של הרכב — גם בנסיעה מהירה ישר אליה
//  4. לילה וגשם: בלי ציפורים · 5. תקציב: עד 6 מינים בתמונה, קריאות ציור ומשולשים מול כבוי, מעבד · 6. בלי שגיאות
// שימוש: node tests/city/animals.mjs [--no-build] [--part=1 (קיום, מקום, תקציב, לילה) | --part=2 (בריחה)] — אפשר להריץ את שני החלקים במקביל
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist');
if (!process.env.TC3D_DIST && !process.argv.includes('--no-build')) execSync('npx vite build --logLevel warn', { cwd: ROOT, stdio: 'inherit' });
const part = (process.argv.find((a) => a.startsWith('--part=')) || '').slice(7); let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(DIST, 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } }), errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
await page.goto(server.url + '?test&rq=low&tod=11');
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 400000 });
await page.evaluate(() => {
  const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), A = T.api('animals'), C = T.api('city'), W = T.api('world');
  // צעדים בלי ציור (stepOnly מצייר פריים בכל קריאה — מאות פריימים בתור של הכרטיס)
  const quiet = (n) => T.engine.loop.step(n, false);
  window.H = {
    quiet,
    T, P, V, A, C, W, bad: { road: 0, door: 0, water: 0, wall: 0, n: 0 }, ex: [],
    go(q, n = 90) { const p = typeof q === 'string' ? W.poi(q) : q, r = q.raw ? p : C.nearestRoad(p.x, p.z, 400) || p; T.input.clear(); P.teleport(r.x, r.z, r.heading || 0); T.step(n); },
    audit() { const a = A.audit(); H.bad.n += a.total; for (const k of ['road', 'door', 'water', 'wall']) { H.bad[k] += a[k].length; for (const x of a[k]) if (H.ex.length < 4 && !(k === 'road' && x.state === 'run')) H.ex.push(k + ':' + x.kind + ' ' + x.state + ' ' + x.x.toFixed(1) + ',' + x.z.toFixed(1)); } },
    // חיה בתוך המלבן של הרכב של השחקן (וגובהו 1.6 מ')
    hit() { const v = V.get(P.vehicle()); if (!v) return 0; const s = V.spec(v.type), c = Math.cos(v.heading), n = Math.sin(v.heading); let h = 0; for (const a of A.near(v.x, v.z, 6)) { const dx = a.x - v.x, dz = a.z - v.z; if (Math.abs(dx * c + dz * n) < s.w / 2 + 0.1 && Math.abs(-dx * n + dz * c) < s.len / 2 + 0.1 && a.y < v.y + 1.5 && a.y > v.y - 2) { h++; if (H.ex.length < 8) H.ex.push('hit ' + a.kind + ' ' + a.state + ' v=' + (v.speed || 0).toFixed(1)); } } return h; },
  };
});
const ev = (f, a) => page.evaluate(f, a);
ok('המערכת עלתה', (await ev(() => H.T.statuses().animals)) === 'ok');
if (part !== '2') {
// ---------- 1 + 2 ----------
const r1 = await ev(() => {
  const o = {}, park = H.A.sites().walks;
  for (const [k, q] of [['square', 'city_square'], ['old', 'old_town_market'], ['beach', 'beach'], ['port', 'port_containers'], ['hills', 'garage_turbo'], ['park', park[0]]]) { H.go(q); const c = {}; for (let i = 0; i < 6; i++) { H.T.step(60); H.audit(); } for (const a of H.A.list()) c[a.kind] = (c[a.kind] || 0) + 1; c.owner = H.A.list('dog').filter((a) => a.owner).length; o[k] = c; }
  return { o, bad: H.bad, ex: H.ex };
});
ok('יונים בכיכר', r1.o.square.pigeon >= 8, JSON.stringify(r1.o.square)); ok('חתולים בעיר העתיקה', r1.o.old.cat >= 1, JSON.stringify(r1.o.old));
ok('שחפים בחוף ובנמל', r1.o.beach.gull >= 5 && r1.o.port.gull >= 3, `${r1.o.beach.gull} · ${r1.o.port.gull}`); ok('בפארק: כלב עם הבעלים', r1.o.park.owner >= 1, JSON.stringify(r1.o.park));
ok('לא על כביש, לא מול דלת, לא במים ולא בקיר', r1.bad.road + r1.bad.door + r1.bad.water + r1.bad.wall === 0, JSON.stringify(r1.bad) + ' ' + r1.ex.join(' | '));
// ---------- 5 (לפני הבריחה, בכיכר) ----------
const r5 = await ev(() => {
  H.go('city_square', 120); let draws = 0, dc = 0, dt = 0; const R = H.T.api('render'), heavy = () => { let c = 0, t = 0; for (let i = 0; i < 3; i++) { H.T.render(); const s = R.stats(); if (s.calls >= c) { c = s.calls; t = Math.max(t, s.triangles); } } return [c, t]; };
  for (const q of ['city_square', 'old_town_market', 'marina', 'beach']) { H.go(q, 60); const a = heavy(); draws = Math.max(draws, H.A.snapshot().stats.draws); H.A.setEnabled(false); const b = heavy(); H.A.setEnabled(true); dc = Math.max(dc, a[0] - b[0]); dt = Math.max(dt, (a[1] - b[1])); }
  H.T.step(30); H.T.timing(true); H.T.takeTiming(); H.T.step(120); const u = H.T.takeTiming(); for (let i = 0; i < 15; i++) H.T.render(); const f = H.T.takeTiming(); H.T.timing(false);
  return { draws, dc, dt, u: u.animals.u / 120, f: f.animals.f / 15 };
});
ok('עד 6 מינים בתמונה, ועד 6 קריאות ציור', r5.draws <= 6 && r5.dc <= 6, `מינים ${r5.draws} · קריאות +${r5.dc} · משולשים +${r5.dt}`); ok('משולשים ≤ 14 אלף', r5.dt <= 14000);
ok('מעבד ≤ 0.6 מ"ש לפריים', r5.u * 0.75 + r5.f <= 0.6, `צעד ${r5.u.toFixed(3)} · פריים ${r5.f.toFixed(3)}`);
// ---------- דולפינים, 4 ----------
const r4 = await ev(() => {
  H.go('beach', 60); H.A.place('dolphin', 700, 1600); H.T.step(30); H.T.render(); const dol = H.A.dolphins().length, R = H.T.api('render');
  const birds = () => H.A.list().filter((a) => ['pigeon', 'gull', 'songbird'].includes(a.kind)).length;
  R.setWeather('rain', 0); H.T.step(400); H.go('city_square', 200); const rain = birds(); R.setWeather('clear', 0); H.T.setTime(23); H.T.step(60); H.go('old_town_market', 200); return { dol, rain, night: birds(), cats: H.A.count('cat') };
});
ok('דולפינים במפרץ', r4.dol >= 1); ok('בגשם ובלילה הציפורים מסתתרות, והחתולים מעטים', r4.rain === 0 && r4.night === 0 && r4.cats <= 2, JSON.stringify(r4));
}
if (part !== '1') {
// ---------- 3 ----------
const foot = await ev(() => {
  const F = H.A.sites().flocks.find((f) => f.id.startsWith('city_square')), out = {}; H.go({ raw: 1, x: F.x + 14, z: F.z, heading: 0 }, 30); H.P.exit(); H.T.step(90);
  // הולכים ישר אל החיה; כיוון חסום (ספסל, אדנית) — מנסים כיוון אחר
  for (const kind of ['pigeon', 'cat']) for (let k = 0; k < 8 && !(out[kind] && out[kind].near < 3); k++) {
    const a = k * 0.8, x = F.x + Math.cos(a) * 9, z = F.z + Math.sin(a) * 9, h = Math.atan2(F.x - x, -(F.z - z)); H.P.teleport(x, z, h); H.P.view(h, 0); H.quiet(20);
    const ids = H.A.place(kind, F.x, F.z, { n: 5, r: 1.2 }); if (!ids) continue; let near = 99, min = 99; H.T.input.hold('up');
    for (let i = 0; i < 230; i++) { H.quiet(1); const q = H.P.position(); near = Math.min(near, Math.hypot(F.x - q.x, F.z - q.z)); for (const b of H.A.near(q.x, q.z, 6)) if (ids.includes(b.id) && b.y < q.y + 1.5) min = Math.min(min, Math.hypot(b.x - q.x, b.z - q.z)); }
    H.T.input.clear(); out[kind] = { k, near: +near.toFixed(2), min: +min.toFixed(2), st: H.A.list(kind).filter((b) => ids.includes(b.id)).map((b) => b.state) };
  }
  return out;
});
ok('יונים עפות מהולך רגל', foot.pigeon.near < 3 && foot.pigeon.min > 1.2, JSON.stringify(foot.pigeon)); ok('חתול מתרחק מהולך רגל', foot.cat.near < 3 && foot.cat.min > 0.9, JSON.stringify(foot.cat));
const car = await ev(() => {
  H.P.enter(H.P.lastVehicle()); H.quiet(150); let hits = 0, vmax = 0, runs = 0; const s0 = H.A.snapshot().stats, c = H.W.poi('city_square');
  const drive = (n) => { H.T.input.hold('up'); for (let i = 0; i < n; i++) { H.quiet(1); hits += H.hit(); const v = H.V.get(H.P.vehicle()); if (v) vmax = Math.max(vmax, Math.abs(v.speed || 0)); } H.T.input.release('up'); };
  H.go({ raw: 1, x: c.x - 35, z: c.z + 25, heading: Math.PI / 2 }, 20); H.A.place('pigeon', c.x - 12, c.z + 25, { n: 8, r: 2.5 }); drive(130); runs++;
  // מסלול ההמראה (ישר וארוך): חתול וכלב מונחים על המסלול, 45, 25 ו-14 מ' לפני רכב מהיר
  H.go({ raw: 1, x: 980, z: 3600, heading: Math.PI / 2 }, 10); drive(260);
  for (const gap of [45, 25, 14]) for (const kind of ['cat', 'dog']) { const v = H.V.get(H.P.vehicle()); H.A.place(kind, v.x + Math.sin(v.heading) * gap, v.z - Math.cos(v.heading) * gap, {}); drive(65); runs++; }
  H.T.input.clear(); const s1 = H.A.snapshot().stats; return { hits, vmax, runs, fled: s1.fled - s0.fled, leaps: s1.leaps - s0.leaps, ex: H.ex };
});
ok('שום חיה לא נפגעת מהרכב', car.hits === 0 && car.fled + car.leaps >= 4, JSON.stringify(car));
}
ok('בלי שגיאות', errors.length === 0 && (await ev(() => Object.keys(H.T.errors()).length)) === 0, errors.slice(0, 3).join(' | '));
if (part !== '1') { // העיר בגרסת הגיבוי: המשחק ממשיך בלי חיות, ובלי שהמערכת קורסת
  const p2 = await browser.newPage({ viewport: { width: 400, height: 260 } }); await p2.goto(server.url + '?test&rq=low&fallback=city'); await p2.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 200000 });
  const f = await p2.evaluate(() => { const T = window.__TC3D; T.engine.loop.step(200, false); return { st: T.statuses().animals, err: T.errors().animals || null, n: T.api('animals').count() }; }); ok('העיר בגיבוי: בלי חיות ובלי קריסה', f.st === 'ok' && !f.err && f.n === 0, JSON.stringify(f));
}
await browser.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
