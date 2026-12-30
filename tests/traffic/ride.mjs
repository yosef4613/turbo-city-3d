#!/usr/bin/env node
// (r7-trains) נוסעים ברכבת כמו שחקן, בהליכה רגילה בלבד. חלקים (כל אחד כדקה): --part=stairs (כל הכניסות בכל התחנות, הלוך וחזור) ·
// --part=ride (עולים, מסתובבים בין הקרונות, יושבים, יורדים בתחנה הבאה, שמירה בדרך) · --part=fleet (סוגים, מרווחים, לוח זמנים, החלפה לפי השעה)
//   TC3D_DIST=<בנייה> node tests/traffic/ride.mjs [--part=…]
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), PART = (process.argv.find((a) => a.startsWith('--part=')) || '').slice(7).split(',').filter(Boolean), want = (p) => !PART.length || PART.includes(p);
let pass = 0, fail = 0; const ok = (n, c, i = '') => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function open(tod = 10) {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(240000); page.errs = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errs.push(m.text()); }); page.on('pageerror', (e) => page.errs.push('pageerror: ' + e.message));
  await page.goto(`${server.url}?test&nomenu&rstill&seed=7&rq=low&tod=${tod}`); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  await page.evaluate(() => {
    const T = window.T = window.__TC3D, H = window.H = {}; H.P = () => T.api('player'); H.R = () => T.api('traffic').rail(); H.W = () => H.R().walk; H.pos = () => { const p = H.P().position(); return { x: p.x, y: p.y, z: p.z }; };
    H.foot = () => { if (H.P().mode() !== 'foot') { const v = H.P().vehicle(); H.P().exit(); T.simOnly(200); if (v) T.api('vehicles').despawn(v); } };
    H.walk = (f, r = 0.3, max = 700, run = false) => { let n = 0, d = 9; for (; n < max; n++) { const [x, z] = f(), p = H.P().position(); d = Math.hypot(x - p.x, z - p.z); if (d < r) break; H.P().view(Math.atan2(x - p.x, -(z - p.z)), -0.1); T.input.hold('up'); if (run) T.input.hold('boost'); T.simOnly(1); } T.input.release('up'); T.input.release('boost'); T.simOnly(4); return d < r; };
    H.at = (E, a, b) => [E.x + E.ux * a + E.nx * b, E.z + E.uz * a + E.nz * b]; H.wp = (u, lx, lz) => { const c = Math.cos(u.h), s = Math.sin(u.h); return [u.x + lx * c - lz * s, u.z + lx * s + lz * c]; };
    H.toP = (id, dir, ds = -5) => H.W().toPlatform(H.R().stations.findIndex((s) => s.id === id), dir, ds);
    H.wait = (f, sec) => { for (let i = 0; i < sec * 4; i++) { if (f()) return true; T.simOnly(15); } return !!f(); };
  });
  return page;
}
const jobs = [];
if (want('stairs')) jobs.push(async () => {
  const page = await open(); await page.evaluate(() => H.foot());
  const list = await page.evaluate(() => H.R().stations.flatMap((S) => S.plan.exits.map((_, k) => [S.id, k])));
  ok('לכל תחנה יש מדרגות אל הרציף', new Set(list.map((q) => q[0])).size === 8, `${list.length} כניסות`);
  for (const [id, k] of list) {
    const r = await page.evaluate(([id, k]) => {
      const S = H.R().stations.find((s) => s.id === id), E = S.plan.exits[k], q = (a, b, m) => H.walk(() => H.at(E, a, b), 0.35, m, true), w = E.ex.walk, L = Math.hypot(w[0] - E.x, w[1] - E.z) || 1, d = Math.min(5, L); H.P().teleport(E.x + ((w[0] - E.x) / L) * d, E.z + ((w[1] - E.z) / L) * d, 0); T.simOnly(20);
      const p = H.pos(), a = (p.x - E.x) * E.ux + (p.z - E.z) * E.uz, b = (p.x - E.x) * E.nx + (p.z - E.z) * E.nz, sd = b >= 0 ? 1 : -1;
      const up = (Math.abs(b) > 1.6 || a > 2.4 || a < -0.3 ? q(1.2, sd * 2.1, 400) : true) && q(1.1, sd * 0.8, 200) && q(0.9, -0.75, 200) && q(-E.run - 0.9, -0.75, 500) && q(-E.run - 0.9, 0.75, 200) && q(0.6, 0.75, 500) && q(0.6, -E.D - 1.5, 500), top = H.pos().y, kind = H.W().state();
      const dn = q(0.6, 0.75, 500) && q(-E.run - 0.9, 0.75, 500) && q(-E.run - 0.9, -0.75, 200) && q(1.1, -0.75, 500) && q(1.2, sd * 2.4, 300), low = H.pos().y; return { up, top: +top.toFixed(2), y: +E.y.toFixed(2), on: kind.on, dn, low: +low.toFixed(2), gy: +E.gy.toFixed(2) };
    }, [id, k]);
    ok(`${id} · כניסה ${k + 1}: מהרחוב לרציף ובחזרה`, r.up && Math.abs(r.top - r.y) < 0.1 && r.on === 2 && r.dn && Math.abs(r.low - r.gy) < 1, JSON.stringify(r));
  }
  const x = await page.evaluate(() => { H.toP('st_center', 1, 34.6); T.simOnly(4); const S = H.R().stations.find((s) => s.id === 'st_center'), P = H.R().path, q = P.at(S.s + 34.6, {}); const a = H.walk(() => [q.x + q.tz * 6, q.z - q.tx * 6], 0.4, 500); return { a, y: H.pos().y - S.plan.y, s: H.W().state() }; });
  ok('תחנת המרכז: עוברים בין הרציפים בלוחות העץ', x.a && Math.abs(x.y) < 0.1, JSON.stringify(x)); 
  for (const [id, name] of [['st_airport', 'terminal'], ['st_mall', 'mall']]) {
    const l = await page.evaluate(([id, name]) => { const S = H.R().stations.find((s) => s.id === id), K = S.plan.link, P = H.R().path, q = P.nearest(K.x, K.z); H.toP(id, -1, q.s - S.s); T.simOnly(4); const C = T.api('city'), pl = name === 'mall' ? C.mall() : C.terminal(); let went = 0; const f = pl.enter; pl.enter = () => { went++; return true; }; const a = H.walk(() => [K.x + K.ux * 0.8, K.z + K.uz * 0.8], 0.4, 500); H.walk(() => [K.x + K.ux * (K.L + 1), K.z + K.uz * (K.L + 1)], 0.5, 900, true); pl.enter = f; const p = H.pos(); return { a, went, y: +(p.y - K.y).toFixed(2), t: +((p.x - K.x) * K.ux + (p.z - K.z) * K.uz).toFixed(1), L: +K.L.toFixed(1) }; }, [id, name]);
    ok(`${id}: הולכים במעבר המקורה ונכנסים בדלת שבקצה (${name})`, l.a && l.went === 1 && Math.abs(l.y) < 0.1, JSON.stringify(l));
  }
  ok('בלי שגיאות (מדרגות)', !page.errs.length, page.errs.slice(0, 3).join(' | ')); await page.close();
});
if (want('ride')) jobs.push(async () => {
  const page = await open(); const money = await page.evaluate(() => { H.foot(); T.api('economy').add(100, 'test'); H.toP('st_port', 1); T.simOnly(5); return T.api('economy').money(); });
  const w = await page.evaluate(() => { const S = H.R().stations.find((s) => s.id === 'st_port'), t0 = T.state().simT || 0; let n = 0; const got = H.wait(() => { n++; H.tr = H.R().trains.find((t) => t.at === S && t.dir === 1 && t.door > 0.9); return H.tr; }, 80); void t0; return { got, sec: n / 4, kind: H.tr && H.tr.kind }; });
  ok('מי שמחכה על הרציף — רכבת מגיעה תוך פחות מ-80 שנ\'', w.got && w.sec < 80, JSON.stringify(w));
  const b = await page.evaluate(() => { const p = H.pos(); let B = null, bd = 1e9; for (const u of H.tr.units) if (u.plan) for (const d of u.plan.doors) { const q = H.wp(u, 3.4, d.z), r = Math.hypot(q[0] - p.x, q[1] - p.z); if (r < bd) { bd = r; B = [u, d]; } } H.u = B[0]; H.d = B[1]; const a = H.walk(() => H.wp(H.u, 3.4, H.d.z), 0.3, 500, true) && H.walk(() => H.wp(H.u, 0, H.d.z), 0.25, 300); return { a, in: H.W().aboard() }; });
  ok('נכנסים בדלת בהליכה, בלי כפתור', b.a && !!b.in, JSON.stringify(b));
  const r = await page.evaluate(() => { const y0 = [], o = { off: 0 }; H.wait(() => H.tr.v > 6, 60); const p0 = H.pos(); for (let i = 0; i < 600; i++) { T.simOnly(1); const a = H.W().aboard(); if (!a) { o.off++; continue; } const q = H.wp(H.tr.units[a.car], a.lx, a.lz), p = H.pos(); y0.push(Math.hypot(q[0] - p.x, q[1] - p.z)); } const p1 = H.pos(); return { ...o, moved: Math.hypot(p1.x - p0.x, p1.z - p0.z), slip: Math.max(...y0), a: H.W().aboard(), v: H.tr.v }; });
  ok('הרכבת לוקחת את השחקן איתה, בלי להחליק', r.off === 0 && r.moved > 40 && r.slip < 0.02 && Math.abs(r.a.lz - b.in.lz) < 0.3, JSON.stringify(r)); ok('הכרטיס חויב פעם אחת', (await page.evaluate(() => T.api('economy').money())) === money - 12);
  const c = await page.evaluate(() => { const a0 = H.W().aboard().car, dir = a0 > 0 ? -1 : 1, u = () => H.tr.units[a0], n = () => H.tr.units[a0 + dir]; const m = H.walk(() => H.wp(u(), 0, dir * 9.4), 0.4, 700) && H.walk(() => H.wp(n(), 0, -dir * 7), 0.4, 700); return { m, a0, a: H.W().aboard(), v: H.tr.v }; });
  ok('הולכים בין הקרונות בזמן הנסיעה', c.m && c.a && c.a.car !== c.a0, JSON.stringify(c));
  const s = await page.evaluate(() => { const i = H.W().aboard().car, u = H.tr.units[i], q = u.plan.seats.filter((k) => k.win !== false).sort((x, y) => Math.abs(x.z - H.W().aboard().lz) - Math.abs(y.z - H.W().aboard().lz))[0]; H.walk(() => H.wp(u, 0, q.z), 0.3, 500); T.input.tap('action'); T.simOnly(200); const sit = H.W().state().seat, pp = H.P().puppetPos(), sv = T.save('rail-t') || 1; void sv; T.simOnly(5); T.input.tap('action'); T.simOnly(10); return { sit, pp: !!pp, up: !H.W().state().seat && H.P().controlEnabled() && !H.P().puppetOn(), on: !!H.W().aboard() }; });
  ok('יושבים ליד חלון וקמים', s.sit && s.pp && s.up && s.on, JSON.stringify(s));
  const e = await page.evaluate(() => { const got = H.wait(() => H.tr.at && H.tr.door > 0.9, 100), a = H.W().aboard(), u = H.tr.units[a.car], d = u.plan.doors.reduce((x, y) => (Math.abs(x.z - a.lz) < Math.abs(y.z - a.lz) ? x : y)), at = H.tr.at && H.tr.at.id; const m = H.walk(() => H.wp(u, 0, d.z), 0.25, 700, true) && H.walk(() => H.wp(u, 3.5, d.z), 0.3, 300); T.simOnly(60 * 26); return { got, at, m, st: H.W().state(), ab: H.tr.aboard, gone: !H.tr.at }; });
  ok('יורדים בתחנה הבאה, והרכבת ממשיכה בלעדינו', e.got && e.at === 'st_oldtown' && e.m && e.st.on === 2 && !e.ab && e.gone, JSON.stringify(e)); ok('בלי שגיאות (נסיעה)', !page.errs.length, page.errs.slice(0, 3).join(' | ')); await page.close();
});
if (want('fleet')) jobs.push(async () => {
  const page = await open(10); const f = await page.evaluate(() => { H.foot(); H.P().teleport(2500, 2300, 0); T.simOnly(5); return H.R().trains.map((t) => ({ id: t.id, kind: t.kind, dir: t.dir, n: t.units.length, len: Math.round(t.len) })); });
  const kinds = new Set(f.map((t) => t.kind)); ok('ביום: עירונית, בינעירונית וקיטור על המסילה', kinds.has('urban') && kinds.has('ic') && kinds.has('steam'), JSON.stringify(f)); ok('אורך כל רכבת נוסעים מתאים לרציף (72 מ\')', f.filter((t) => t.kind !== 'cargo').every((t) => t.len <= 72));
  const g = await page.evaluate(() => { const R = H.R(), P = R.path; let min = 1e9, who = ''; const stops = {}, bad = []; const t0 = performance.now(); for (let i = 0; i < 900 && performance.now() - t0 < 45000; i++) { T.simOnly(30); for (const a of R.trains) { if (a.at) (stops[a.kind] = stops[a.kind] || new Set()).add(a.at.id); for (const b of R.trains) if (a !== b && a.dir === b.dir) { const d = a.dir > 0 ? P.wrap(b.s - b.len / 2 - a.s - a.len / 2) : P.wrap(a.s - a.len / 2 - b.s - b.len / 2); if (d < min) { min = d; who = a.id + b.id; } if (d > P.L - 60) bad.push(a.id + b.id); } } } return { min: Math.round(min), who, bad: bad.slice(0, 4), stops: Object.fromEntries(Object.entries(stops).map(([k, v]) => [k, [...v]])), kinds: R.trains.map((t) => t.kind), tod: T.state().tod }; });
  ok('שום רכבת לא נוגעת בזו שלפניה', !g.bad.length && g.min >= 12, JSON.stringify(g)); ok('הבינעירונית עוצרת רק בתחנות שלה', (g.stops.ic || []).every((s) => ['st_airport', 'st_port', 'st_center', 'st_mall', 'st_sports'].includes(s)) && (g.stops.ic || []).length > 0);
  const b = await page.evaluate(() => { const R = H.R(), i = 3, L = R.departures(i).map((q) => ({ id: q.T.id, kind: q.kind, dir: q.dir, t: q.t })), first = L[0]; let n = 0; const T0 = R.trains.find((t) => t.id === first.id); H.wait(() => { n += 0.25; return T0.at && T0.at === R.stations[i]; }, 260); return { first, real: n }; });
  ok('השעה שבלוח תואמת להגעה בפועל (עד 15 שנ\')', Math.abs(b.first.t - b.real) < 15, JSON.stringify(b));
  const n = await page.evaluate(() => { T.setTime(20); T.simOnly(60 * 4); const k = H.R().trains.find((t) => t.id === 'S'), far = Math.sqrt(k.near); H.wait(() => k.kind === 'cargo', 60); return { kind: k.kind, far, vis: k.units.every((u) => u.grp.parent), len: k.len }; });
  ok('בערב במקום הקיטור נוסעת רכבת משא', n.kind === 'cargo', JSON.stringify(n)); ok('בלי שגיאות (צי)', !page.errs.length, page.errs.slice(0, 3).join(' | ')); await page.close();
});
try { for (const j of jobs) await j(); } finally { await browser.close(); server.close && server.close(); }
console.log(`\n${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
