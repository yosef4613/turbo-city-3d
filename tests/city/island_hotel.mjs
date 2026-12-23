#!/usr/bin/env node
// מלון הדקל מבפנים (r4-island): נכנסים בהליכה מהרחבה, עוברים בכל החדרים (גם בקומה 7, במעלית), יוצאים מכל דלת, 10 פעמים ברצף — בלי מקש ובלי להיתקע.
// node tests/city/island_hotel.mjs [--loops 10] [--q low|medium] [--shots <תיקייה>]   (TC3D_DIST — תיקיית בנייה)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const LOOPS = Number(arg('--loops', '10')), Q = arg('--q', 'low'), SHOTS = arg('--shots', '');
let fails = 0;
const ok = (n, c, i = '') => { if (!c) fails++; console.log(`${c ? '✔' : '✘'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 256, height: 144 } }); page.setDefaultTimeout(240000);
const errs = [], files = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || /אי הדקל|חדרים|\[rooms\]/.test(t)) errs.push(t); });
page.on('request', (r) => { if (/room-palmhotel|rooms-kit/.test(r.url())) files.push(r.url().split('/').pop()); });
await page.goto(`${server.url}?test&nosave&nomenu&tod=12&rq=${Q}&quality=${Q}`);
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));

const P0 = await page.evaluate(() => {
  const T = window.__TC3D, P = T.api('player'), RM = () => T.api('city').rooms(), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (P.mode() === 'drive') { P.exit(); for (let i = 0; i < 200 && P.mode() !== 'foot'; i++) T.step(5); }
  const pl = RM().places().find((p) => p.id === 'palmhotel');
  window.H = {
    T, P, RM, pl, sleep, programs: () => T.api('render').renderer().info.programs.length,
    // בחוץ: מתחילים k מ' לפני הסף והולכים קדימה (W) עד שנכנסים
    async walkIn(id, k = 9) {
      const d = pl.doors.find((q) => q.id === id); T.input.clear();
      P.teleport(d.sill[0] + d.out[0] * k, d.sill[1] + d.out[1] * k, d.heading); T.step(3);
      let open = 0, n = 0, drop = 0; const y0 = P.position().y; T.input.hold('up');
      while (RM().state() === 'out' && n++ < 160) { T.stepOnly(6); open = Math.max(open, RM().doorOpen('palmhotel', id)); drop = Math.max(drop, y0 - P.position().y); if (n % 20 === 0) await sleep(1); }
      T.input.clear(); const t0 = performance.now(); for (let i = 0; i < 900 && RM().state() === 'entering'; i++) await sleep(20);
      return { st: RM().state(), open: +open.toFixed(2), drop: +drop.toFixed(2), ms: Math.round(performance.now() - t0), at: RM().pos(), p: P.position(), sill: d.sill };
    },
    // בפנים: במקשים, לאורך המסלול שהניווט מוצא
    walk(x, z) {
      const R = RM(), path = R.path(x, z); if (!path) return 'אין מסלול'; let n = 0; T.input.hold('boost');
      for (const [px, pz] of path.slice(1)) { let last = 1e9, stuck = 0; for (;;) { const p = R.pos(); if (!p) { T.input.clear(); return 'יצאנו'; } const d = Math.hypot(px - p.x, pz - p.z); if (d < 0.14) break; if (n++ > 4000 || stuck > 25) { T.input.clear(); return `נתקע ב-${p.x.toFixed(1)},${p.z.toFixed(1)} בדרך ל-${px.toFixed(1)},${pz.toFixed(1)}`; } stuck = d > last - 0.004 ? stuck + 1 : 0; last = d; R.face(Math.atan2(px - p.x, -(pz - p.z))); T.input.hold('up'); T.stepOnly(d > 0.5 ? 4 : 1); } }
      T.input.clear(); return '';
    },
    async walkOut(id) {
      const R = RM(), e = R.exits().find((q) => q.id === id), w = H.walk(e.x - e.out[0] * 1.3, e.z - e.out[1] * 1.3); if (w) return { w, in: R.inside() };
      R.face(Math.atan2(e.out[0], -e.out[1])); T.input.hold('up'); let n = 0; while (R.inside() && n++ < 90) T.stepOnly(5); T.input.clear(); await sleep(70); T.step(6);
      const p = P.position(), d = pl.doors.find((q) => q.id === id);
      const back = RM().state(); return { w, in: R.inside(), back, d: +Math.hypot(p.x - d.sill[0], p.z - d.sill[1]).toFixed(2), y: +p.y.toFixed(2), ctl: P.controlEnabled(), mask: T.api('render').camera().layers.mask };
    },
    spot(r, i) { const W = RM().R().walker; for (let k = 0; k < 80; k++) { const a = k * 2.4, q = Math.sqrt(k / 80) * 0.46, x = (r.x0 + r.x1) / 2 + Math.cos(a) * q * (r.x1 - r.x0), z = (r.z0 + r.z1) / 2 + Math.sin(a) * q * (r.z1 - r.z0), m = W.roomAt(x, z, i); if (m && m.id === r.id && !W.blocked(x, z, i, 0.32)) return [x, z]; } return null; },
    async rooms(i) { const s = RM().plan()[i], out = []; for (const r of s.rooms) { const q = H.spot(r, i), w = q ? H.walk(q[0], q[1]) : 'אין איפה לעמוד'; T.step(1); T.render(); out.push([r.id, w || (RM().pos().room === r.id ? '' : 'הגענו ל-' + RM().pos().room)]); await sleep(1); } return out; },
    // לוחצים F ליד המעלית ובוחרים את הקומה בתפריט
    async lift(act) { const R = RM(), a = R.actions().find((q) => q.id === act), i = R.pos().storey, w = H.walk(...H.near(a, i)); T.step(1); const near = R.near(); T.input.tap('action'); T.stepOnly(1); T.step(1); const m = R.menu(); const b = document.querySelector('.tcui .choice.on button'); if (b) b.click(); T.step(2); T.stepOnly(80); T.step(2); return { w, near, m: m && m.title, storey: R.pos().storey, room: R.pos().room }; },
    near(a, i) { const W = RM().R().walker; for (let k = 0; k < 60; k++) { const t = k * 2.4, d = a.r * 0.8 * Math.sqrt(k / 60), x = a.x + Math.cos(t) * d, z = a.z + Math.sin(t) * d; if (W.roomAt(x, z, i) && !W.blocked(x, z, i, 0.32)) return [x, z]; } return [a.x, a.z]; },
  };
  return { pl, mode: P.mode(), island: !!T.api('city').island() };
});
ok('יש מלון עם שתי דלתות, והשחקן ברגל', P0.pl && P0.pl.doors.length === 2 && P0.mode === 'foot', JSON.stringify(P0.pl && P0.pl.doors.map((d) => d.id)));
ok('הפנים לא נטענו עד שמתקרבים', files.length === 0, files.join(' '));
await page.evaluate(async () => { const d = H.pl.doors[0]; H.P.teleport(d.x + d.out[0] * 30, d.z + d.out[1] * 30, d.heading); for (let i = 0; i < 60 && !H.T.api('city').island().ready(); i++) { H.T.step(16); await H.sleep(120); } });

// ---------- כניסה ראשונה ----------
const first = await page.evaluate(() => H.walkIn('main', 9));
ok('הולכים מהרחבה פנימה בלי מקש, והדלת נפתחת לפנינו', first.st === 'in' && first.open > 0.8 && first.drop < 0.3 && first.at.room === 'lobby', JSON.stringify(first));
ok('הפנים בקובץ משלו, שנטען רק עכשיו', files.some((f) => /room-palmhotel/.test(f)), files.join(' '));
if (first.st !== 'in') { console.log(await page.evaluate(() => H.RM().err())); }
const info = await page.evaluate(async () => { for (let i = 0; i < 300 && H.RM().stats().waiting; i++) await H.sleep(30); H.T.step(2); H.T.render(); const r = H.T.api('render').renderer().info.render; return { calls: r.calls, tris: r.triangles, programs: H.programs(), ms: H.RM().stats().ms, people: H.RM().stats().people.total }; });
ok('קריאות ציור בלובי עד 45', info.calls <= 45, JSON.stringify(info));

// ---------- כל החדרים ----------
const g = await page.evaluate(() => H.rooms(0)); ok('קומת הלובי: הולכים לכל חדר', g.length === 5 && g.every((r) => !r[1]), g.map((r) => r.join(' ')).join(' · '));
const up = await page.evaluate(() => H.lift('lift')); ok('במעלית לקומה 7', up.storey === 1 && up.room === 'floor' && !up.w, JSON.stringify(up));
const f7 = await page.evaluate(() => H.rooms(1)); ok('קומה 7: המסדרון, החדר, הרחצה והמרפסת', f7.length === 4 && f7.every((r) => !r[1]), f7.map((r) => r.join(' ')).join(' · '));
const rail = await page.evaluate(() => { const R = H.RM(); H.walk(-0.5, -12.3); R.face(0); H.T.input.hold('up'); H.T.stepOnly(120); H.T.input.clear(); const p = R.pos(); return { z: +p.z.toFixed(2), room: p.room, y: p.y }; });
ok('המעקה במרפסת עוצר', rail.room === 'balcony' && rail.z > -13.35, JSON.stringify(rail));
const down = await page.evaluate(() => H.lift('liftdown')); ok('חזרה במעלית ללובי', down.storey === 0 && down.room === 'lifts' && !down.w, JSON.stringify(down));

// ---------- הפעולות ----------
const acts = await page.evaluate(async () => {
  const R = H.RM(), bad = []; H.T.api('economy') && H.T.api('economy').earn && H.T.api('economy').earn(500, 'test'); let n = 0;
  for (const a of R.actions()) { if (/^lift/.test(a.id)) continue; const q = H.near(a, a.storey); R.walkTo(q[0], q[1], 0, a.storey); H.T.step(2); const near = R.near(); if (near !== a.id && !/^talk/.test(near || '')) bad.push(a.id + ': מוצע ' + near); R.run(a.id); H.T.step(2); if (R.menu()) { H.T.api('ui').closeChoice(); R.walkTo(q[0], q[1], 0, a.storey); const m = R.menu(); if (m) { const b = [...document.querySelectorAll('.tcui .choice.on button')].pop(); if (b) b.click(); } } for (let i = 0; i < 5; i++) H.T.stepOnly(90); H.T.step(1); n++; if (!R.inside()) { bad.push(a.id + ': יצאנו'); break; } }
  return { n, bad };
});
ok(`כל הפעולות (${acts.n})`, acts.n > 15 && !acts.bad.length, acts.bad.join(' | '));
const prog1 = await page.evaluate(() => H.programs()); ok('אפס תוכניות שיידר חדשות בזמן ההליכה בפנים', prog1 === info.programs, `${info.programs} → ${prog1}`);
await page.evaluate(() => { H.RM().walkTo(0, -8, Math.PI, 0); H.T.step(2); });
const out1 = await page.evaluate(() => H.walkOut('main')); ok('יוצאים בהליכה לרחבה', !out1.in && out1.back === 'out' && out1.d > 0.8 && out1.d < 2.2 && out1.ctl && out1.mask === 1 && out1.y > 2.4, JSON.stringify(out1));

// ---------- דלת הבריכה ----------
const pin = await page.evaluate(() => H.walkIn('pool', 6)); ok('נכנסים מדלת הבריכה אל חדר האוכל', pin.st === 'in' && pin.open > 0.8 && pin.at.room === 'dining', JSON.stringify(pin));
const cross = await page.evaluate(async () => ({ w: H.walk(0, -4), o: await H.walkOut('main') })); ok('נכנסים מהבריכה ויוצאים מהדלת הראשית', !cross.w && !cross.o.in && cross.o.d < 2.2, JSON.stringify(cross));
await page.evaluate(() => H.walkIn('main', 4)); const pout = await page.evaluate(() => H.walkOut('pool')); ok('יוצאים אל הבריכה', !pout.in && pout.d < 2.2 && pout.y > 2.4, JSON.stringify(pout));
const pool = await page.evaluate(async () => { // מהדלת, לאורך השביל, אל משטח הבריכה — הולכים באמת
  const { P, T } = H, d = H.pl.doors[1], u = [-H.pl.doors[0].out[0], -H.pl.doors[0].out[1]], v = [u[1], -u[0]], m = H.pl.doors[0], o = [m.sill[0] - u[0] * 22.6, m.sill[1] - u[1] * 22.6], s = Math.sign((d.sill[0] - o[0]) * v[0] + (d.sill[1] - o[1]) * v[1]), W = (a, b) => [o[0] + u[0] * a + v[0] * b * s, o[1] + u[1] * a + v[1] * b * s];
  const pts = [[d.sill[0] + d.out[0] * 1.6, d.sill[1] + d.out[1] * 1.6], W(-4.6, 29), W(-18, 18.5), W(-28.5, 17)], left = []; let lo = 9; T.input.hold('up');
  for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]]; P.teleport(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1]))); T.step(2); let best = 99; for (let t = 0; t < 26; t += 0.15) { T.step(9); const p = P.position(); lo = Math.min(lo, p.y); best = Math.min(best, Math.hypot(p.x - b[0], p.z - b[1])); if (best < 0.7) break; } left.push(+best.toFixed(2)); }
  T.input.clear(); return { left, lo: +lo.toFixed(2) };
});
ok('הולכים מהדלת עד הבריכה', pool.left.every((x) => x < 0.8) && pool.lo > 2.2, JSON.stringify(pool));

// ---------- 10 פעמים ברצף ----------
const loops = await page.evaluate(async (n) => { const L = []; for (let i = 0; i < n; i++) { const a = await H.walkIn('main', 4), b = a.st === 'in' ? await H.walkOut('main') : null; L.push({ in: a.st, room: a.at && a.at.room, ms: a.ms, out: b && !b.in && b.back === 'out' && b.d < 2.2 && b.ctl, w: b && b.w }); } return { L, programs: H.programs(), mem: H.T.api('render').renderer().info.memory }; }, LOOPS);
ok(`${LOOPS} כניסות ויציאות ברצף`, loops.L.length === LOOPS && loops.L.every((r) => r.in === 'in' && r.room === 'lobby' && r.out), loops.L.map((r) => (r.out ? '✔' : '✘') + r.ms).join(' '));
// דליפה: כל גאומטריה של הפנים משתחררת ביציאה. נשארים בכוונה מראות הדמויות (מטמון של הערכה), ורשת השלטים של כל קומה (הערכה לא משחררת אותה — קטנה, דווח)
const leak = await page.evaluate(async () => {
  const { T, RM, sleep } = H, R3 = T.api('render'), I = R3.renderer().info, a = [I.memory.textures, H.programs()], left = [];
  for (let i = 0; i < 3; i++) {
    await RM().enter('palmhotel', { force: true }); for (let k = 0; k < 300 && RM().stats().waiting; k++) await sleep(20); T.step(3); T.render(); const live = new Map();
    R3.scene().traverse((o) => { let p = o; while (p && p.name !== 'rooms-palmhotel') p = p.parent; if (p && o.geometry && !live.has(o.geometry)) { live.set(o.geometry, o.name || o.type); o.geometry.addEventListener('dispose', () => live.delete(o.geometry)); } });
    const n = live.size; RM().exit(); T.step(6); T.render(); await sleep(60); left.push([n, [...live.values()].filter((v) => !/^npc-|^rooms-signs/.test(v))]);
  }
  return { a, b: [I.memory.textures, H.programs()], left };
});
ok('כניסה חוזרת: בלי תוכניות שיידר חדשות ובלי דליפה', leak.b[1] === leak.a[1] && leak.b[0] <= leak.a[0] + 1 && leak.left.every((q) => q[0] > 20 && !q[1].length), JSON.stringify(leak));

// ---------- לא נכנסים בטעות ----------
const jump = await page.evaluate(() => { const d = H.pl.doors[0]; H.P.teleport(d.sill[0] + d.out[0] * 0.3, d.sill[1] + d.out[1] * 0.3, d.heading); H.T.step(30); return H.RM().state(); }); ok('קפיצה במפה אל ליד הדלת לא מכניסה', jump === 'out', jump);
ok('בלי שגיאות', !errs.length, [...new Set(errs)].slice(0, 4).join(' | ').slice(0, 700));
if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.setViewportSize({ width: 1280, height: 720 }); await page.addStyleTag({ content: '.tcui{display:none!important}' });
  for (const [n, id, k, side, tod, h] of [['out_main', 'main', 7, 2.6, 12, 2.6], ['out_door', 'main', 3.2, 0, 12, 1.9], ['out_pool', 'pool', 10, 4, 12, 3], ['out_night', 'main', 7, 2.6, 21, 2.6]]) { await page.evaluate(({ id, k, side, tod, h, n }) => { const d = H.pl.doors.find((q) => q.id === id), g = n === 'out_door' ? 1.8 : 6, y = 2.65; H.T.setTime(tod); H.P.teleport(d.sill[0] + d.out[0] * g - d.out[1] * (g > 2 ? 3 : 0), d.sill[1] + d.out[1] * g + d.out[0] * (g > 2 ? 3 : 0), d.heading); H.T.step(20); H.T.api('render').setCameraOverride({ x: d.sill[0] + d.out[0] * k - d.out[1] * side, y: y + h, z: d.sill[1] + d.out[1] * k + d.out[0] * side, lx: d.sill[0], ly: y + 1.9, lz: d.sill[1], fov: 60 }); H.T.step(20); H.T.step(10); }, { id, k, side, tod, h, n }); await page.screenshot({ path: path.join(SHOTS, `${n}_${Q}.jpg`), type: 'jpeg', quality: 82 }); } }
console.log(fails ? `נכשלו ${fails}` : 'הכול עבר');
await browser.close(); await server.close();
process.exit(fails ? 1 : 0);
