#!/usr/bin/env node
// הולכים ונוסעים מקצה לקצה הלוך ושוב (r4-island): הגשר האדום ברגל וברכב, ומזחים. לא נופלים למים ולא נתקעים.
// node tests/city/island_walk.mjs [--only walk,drive,docks]  · TC3D_DIST — תיקיית הבנייה
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { palmXZ } from '../../src/shared/palm.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const only = (process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : 'walk,drive,docks,solid').split(',');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
await page.goto(`${server.url}?test&tod=12&rq=low`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
// קו הליכה/נסיעה: כל PIECE מ' מציבים בתחילת הקטע ומתקדמים במקשים; מודדים שהגובה נשאר על הסיפון ושבאמת התקדמו
const run = (o) => page.evaluate(async (o) => {
  const T = window.__TC3D, P = T.api('player'), C = T.api('city'), W = T.api('world');
  const out = { min: 1e9, off: 0, prog: [], modes: new Set() };
  T.input.clear();
  for (let i = 0; i + 1 < o.pts.length; i++) {
    const a = o.pts[i], b = o.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), h = Math.atan2(dx, -dz);
    if (i === 0 || !o.cont) P.teleport(a[0], a[1], h);
    T.stepOnly(10);
    T.input.hold(o.key); if (o.key2) T.input.hold(o.key2);
    let best = 0, stuck = 0;
    for (let k = 0; k < o.max; k++) {
      T.stepOnly(o.n || 10);
      const p = P.position(), u = ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / L, g = W.raycastGround(p.x, p.z);
      out.min = Math.min(out.min, p.y); if (p.y < g - 0.6) out.off++;
      if (u > best + 0.02) { best = u; stuck = 0; } else if (++stuck > (o.n ? 4 : 12)) {
        // נעצרנו: מאחורי רכב תנועה — לא מכשול של הגשר
        const V = T.api('vehicles'), id = V.nearest(p.x, p.z, 14, (v) => v.id !== P.vehicle()), v = id ? V.get(id) : null;
        const box = (T.api('city').collidersNear(p.x, p.z, 4) || []).map((c) => String(c.id)).slice(0, 4);
        out.stops = (out.stops || []).concat([{ i, at: [Math.round(p.x), Math.round(p.z)], car: v ? v.type : null, box }]); if (v) out.cars = (out.cars || 0) + 1; break; }
      if (best >= L - 1) break;
      if (k % 12 === 11) await new Promise((r) => setTimeout(r, 0));
    }
    T.input.clear();
    out.prog.push(Math.round((100 * best) / L)); out.modes.add(P.mode());
    T.stepOnly(20);
  }
  out.modes = [...out.modes]; return out;
}, o);
const foot = () => page.evaluate(async () => { const T = window.__TC3D, P = T.api('player'); if (P.mode() !== 'foot') { for (let i = 0; i < 24 && P.mode() !== 'foot'; i++) { if (i % 8 === 0) T.input.tap('use'); T.stepOnly(15); } } return P.mode(); });
const deck = await page.evaluate(() => { const D = window.__TC3D.api('city').island().deck, o = []; for (let i = 0; i <= 8; i++) { const c = D.at(D.L * (0.03 + 0.94 * i / 8)); o.push([c.x, c.z, c.tx, c.tz]); } return o; });
const side = (l) => deck.map(([x, z, tx, tz]) => [x - tz * l, z + tx * l]);
const good = (r, y, p) => r.min > y && r.off === 0 && r.prog.every((v, i) => v >= p || (r.stops || []).some((q) => q.i === i && q.car));
const fmt = (r) => `התקדמות ${r.prog.join('/')}% · גובה מזערי ${r.min.toFixed(1)} · ${r.modes}${r.off ? ' · מתחת לסיפון ' + r.off : ''}${r.stops ? ' · עצירות ' + JSON.stringify(r.stops) : ''}`;
if (only.includes('drive')) {
  const go = await run({ pts: side(4), key: 'up', max: 60 }); ok('נסיעה על הגשר לאי', good(go, 1.5, 90), fmt(go));
  const bk = await run({ pts: side(-4).reverse(), key: 'up', max: 60 }); ok('נסיעה על הגשר חזרה', good(bk, 1.5, 90), fmt(bk));
}
if (only.includes('solid')) { // רכב לא עובר דרך וילה ולא דרך רגל של מגדל הגשר
  const T = await page.evaluate(() => { const I = window.__TC3D.api('city').island(), D = I.deck, c = D.at(D.L * 0.225); return { lots: I.plan.lots.filter((v) => v.id % 37 === 0).map((v) => [v.s, v.l, v.dir, v.d]), leg: [c.x, c.z, c.tx, c.tz] }; });
  const { palmXZ: X } = await import('../../src/shared/palm.js');
  const cases = T.lots.map(([s, l, d, dep]) => ({ a: X(s - d[0] * 11, l - d[1] * 11), b: X(s + d[0] * 11, l + d[1] * 11), lim: 11 - dep / 2 + 1 }));
  const [x, z, tx, tz] = T.leg; cases.push({ a: [x - tx * 16 - tz * 10.6, z - tz * 16 + tx * 10.6], b: [x + tx * 4 - tz * 18.6, z + tz * 4 + tx * 18.6], lim: 17, leg: true });
  const R = await page.evaluate(async (cases) => {
    const T = window.__TC3D, P = T.api('player'); if (P.mode() !== 'drive') { T.input.tap('use'); T.stepOnly(200); }
    const out = [];
    for (const c of cases) {
      const dx = c.b[0] - c.a[0], dz = c.b[1] - c.a[1], L = Math.hypot(dx, dz);
      P.teleport(c.a[0], c.a[1], Math.atan2(dx, -dz)); T.stepOnly(10); T.input.clear(); T.input.hold('up');
      let m = 0; for (let k = 0; k < 24; k++) { T.stepOnly(10); const p = P.position(); m = Math.max(m, ((p.x - c.a[0]) * dx + (p.z - c.a[1]) * dz) / L); }
      T.input.clear(); out.push({ mode: P.mode(), m: Math.round(m * 10) / 10, lim: c.lim, leg: !!c.leg });
    }
    return out;
  }, cases);
  ok('רכב נעצר בווילות וברגל של מגדל הגשר', R.every((q) => q.mode === 'drive' && q.m < q.lim), JSON.stringify(R));
}
if (only.includes('walk') || only.includes('docks')) ok('ירדנו מהרכב', (await foot()) === 'foot');
if (only.includes('walk')) {
  const go = await run({ pts: side(10), key: 'up', key2: 'boost', max: 180 }); ok('הליכה על מדרכת הגשר לאי', good(go, 1.5, 90), fmt(go));
  const bk = await run({ pts: side(-10).reverse(), key: 'up', key2: 'boost', max: 180 }); ok('הליכה על מדרכת הגשר חזרה', good(bk, 1.5, 90), fmt(bk));
}
if (only.includes('docks')) {
  const docks = await page.evaluate(() => window.__TC3D.api('city').island().plan.docks.map((d) => [d.a, d.b, d.dir]));
  // ‎--part i/n — חלק מהמזחים (להרצה במקביל)
  const [pi, pn] = (process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1] : '0/1').split('/').map(Number);
  let n = 0, tot = 0; const fail = [];
  for (const [di, [a, b, dir]] of docks.entries()) {
    if (di % pn !== pi) continue;
    tot++;
    const A = palmXZ(a[0] - dir[0] * 4, a[1] - dir[1] * 4), B = palmXZ(b[0] - dir[0] * 1.2, b[1] - dir[1] * 1.2);
    const o = { key: 'up', key2: 'boost', n: 24, max: 40 }, r = await run({ ...o, pts: [A, B] }), q = await run({ ...o, pts: [B, A] });
    if (good(r, 0.3, 88) && good(q, 0.3, 88)) n++; else fail.push([A.map(Math.round), fmt(r), fmt(q)]);
  }
  ok(`מזחים: הולכים עד הקצה וחזרה (חלק ${pi + 1}/${pn})`, n === tot, `${n}/${tot} ${JSON.stringify(fail.slice(0, 3))}`);
}
ok('אין שגיאות', !errs.length, errs[0] || '');
await browser.close(); await server.close(); process.exit(bad ? 1 : 0);
