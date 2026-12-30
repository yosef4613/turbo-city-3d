#!/usr/bin/env node
// הנחיתה בסרט הפתיחה (הבעלים, 30.12: "המטוס נוחת בתוך הכביש"): הגלגלים על האספלט — לא בתוכו ולא מרחפים.
//   node tests/opening/film_landing.mjs [--no-build]     (TC3D_DIST — בנייה מוכנה)
// 1) החישוב (landing.js) על המסלול מ-data/world, כל 1/60 שנ': גישה בכ-3°, הרמת אף, נגיעה רכה ליד tdz, האף יורד לאט, האטה, בלי קפיצות.
// 2) במשחק: הקודקודים האמיתיים של הצמיגים מול האספלט המצויר (קרן מלמעלה), לאורך שני השוטים; בין שולי המסלול; אין מטוס אחר על המסלול.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { runwayOf, planePose, wheelsAt, GEAR } from '../../src/ui/opening/landing.js';
import { airportLayout } from '../../src/systems/city/airport/layout.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
if (!process.argv.includes('--no-build') && spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }).status !== 0) process.exit(1);
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const world = read('data/world/world.json'), film = read('data/opening/film.json');
for (const f of world.parts || []) for (const [k, v] of Object.entries(read('data/world/' + f).data)) if (Array.isArray(v)) world[k] = (world[k] || []).concat(v);
const L = airportLayout(world), rw = runwayOf(world, () => L.ground), D = Math.PI / 180;

ok('המסלול של הסרט הוא המסלול של השדה', rw.x0 === L.runway.x0 && rw.x1 === L.runway.x1 && rw.z === L.runway.z && rw.w === L.runway.w && rw.tdz === L.runway.tdz && Math.abs(rw.y - L.runway.y) < 1e-6, `y ${rw.y}, tdz ${rw.tdz}`);
{
  let sink = 0, jump = 0, minA = 9, maxG = 0, low = 0, rate = 0, prev = null;
  for (let tt = -14; tt <= 14; tt += 1 / 60) {
    const w = wheelsAt(rw, tt), p = planePose(rw, tt);
    // תחתית הצמיג מתוך תנוחת המודל (לא מתוך w): ציר הגלגל אחרי הסיבוב פחות הרדיוס
    const tyre = p.y + GEAR.mainR * Math.cos(p.pitch) - GEAR.mainZ * Math.sin(p.pitch) - GEAR.mainR - rw.y;
    if (tt < -0.02) minA = Math.min(minA, tyre); else if (tt >= 0) maxG = Math.max(maxG, Math.abs(tyre));
    low = Math.min(low, tyre, p.noseH);
    if (prev) { jump = Math.max(jump, Math.abs(p.x - prev.p.x - (w.v + prev.w.v) / 120)); if (tt < 0) sink = (prev.w.h - w.h) * 60; else if (tt < 5) rate = Math.max(rate, (prev.p.pitch - p.pitch) * 60 / D); }
    prev = { p, w };
  }
  const g = Math.atan((wheelsAt(rw, -9).h - wheelsAt(rw, -7).h) / (wheelsAt(rw, -7).x - wheelsAt(rw, -9).x)) / D;
  ok('גישה בכ-3°', Math.abs(g - 3) < 0.2, g.toFixed(2) + '°');
  ok('הרמת אף לפני הנגיעה', wheelsAt(rw, -0.05).pitch > wheelsAt(rw, -6).pitch + 2 * D, `${(wheelsAt(rw, -6).pitch / D).toFixed(1)}° → ${(wheelsAt(rw, 0).pitch / D).toFixed(1)}°`);
  ok('נגיעה רכה, ליד tdz', sink > 0.2 && sink < 1.2 && Math.abs(wheelsAt(rw, 0).x - L.runway.tdz) < 5, `${sink.toFixed(2)} מ'/שנ'`);
  ok('באוויר עד הנגיעה, ומהנגיעה — על האספלט', minA > 0 && maxG < 1e-9 && low > -1e-9, `${minA.toFixed(3)} / ${maxG.toFixed(6)}`);
  ok('האף יורד לאט (עד 4° בשנייה) ונוגע', rate > 0.5 && rate < 4 && Math.abs(planePose(rw, 6).noseH) < 1e-6, rate.toFixed(1) + '°/שנ\'');
  ok('מאט, ובלי קפיצות', wheelsAt(rw, 8).v < 45 && jump < 0.05, `${wheelsAt(rw, 8).v.toFixed(0)} מ'/שנ' אחרי 8 שנ', קפיצה מרבית ${jump.toFixed(3)} מ'`);
}
const land = film.shots.map((s, i) => ({ s, i, a: (s.actors || []).find((x) => x.kind === 'plane') })).filter((x) => x.a);
ok('כל שוט של המטוס לפי המסלול (touch), בלי גבהים קבועים', land.length > 0 && land.every((x) => Number.isFinite(x.a.touch) && !x.a.path), land.map((x) => `${x.s.id}: ${x.a.touch}`).join(', '));
ok('השוטים רצופים בזמן הנחיתה', land.every((x, k) => !k || Math.abs(land[k - 1].s.dur - land[k - 1].a.touch + x.a.touch) < 1.5));

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), errs = [];
  page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(server.url + '?test&nosave&rq=low');
  await page.waitForFunction(() => document.body.dataset.state === 'ready');
  await page.waitForFunction(() => { window.__TC3D.emit('opening:query'); return window.__TC3D.events(4).some((e) => e.type === 'opening:status'); }, null, { polling: 400 });
  // מטוס של התנועה הרגילה כבר בדרך למסלול כשהסרט מתחיל (הנחיתה הראשונה, 15 שנ' אחרי תחילת הסימולציה)
  await page.evaluate(() => window.__TC3D.stepOnly(60 * 40));
  const before = await page.evaluate(() => window.__TC3D.api('traffic').transit().planes.filter((p) => ['approach', 'flare', 'rollout', 'climb'].includes(p.phase)).length);
  await page.evaluate(() => window.__TC3D.emit('opening:film', { slot: 'slot1' }));
  await page.waitForFunction(() => { window.__TC3D.emit('opening:query'); const e = window.__TC3D.events(30).reverse().find((x) => x.type === 'opening:status'); return e && e.payload.film.index >= 0; }, null, { polling: 200 });
  const rows = await page.evaluate((list) => {
    const T = window.__TC3D, out = [];
    for (const { i, dur } of list) for (let t = 0; t <= dur; t += 0.25) {
      T.emit('opening:pose', { i, t });
      const p = T.events(8).reverse().find((e) => e.type === 'opening:posed').payload.plane;
      const near = T.api('traffic').transit().planes.filter((q) => ['approach', 'flare', 'rollout', 'lineup', 'roll', 'rotate', 'climb'].includes(q.phase) && Math.hypot(q.x - p.x, q.z - p.z) < 3000).length;
      out.push({ i, t, ...p, near });
    }
    return out;
  }, land.map((x) => ({ i: x.i, dur: x.s.dur })));
  const touch = (r) => land.find((x) => x.i === r.i).a.touch;
  const air = rows.filter((r) => r.t < touch(r) - 0.1), gnd = rows.filter((r) => r.t >= touch(r));
  const mm = (a, k) => `${Math.min(...a.map((r) => r[k])).toFixed(3)}…${Math.max(...a.map((r) => r[k])).toFixed(3)}`;
  ok('במשחק: הצמיגים אף פעם לא מתחת לאספלט', rows.every((r) => r.main > -0.02 && r.nose > -0.02 && r.body > 0), `ראשיים ${mm(rows, 'main')}, אף ${mm(rows, 'nose')}, גוף ${mm(rows, 'body')}`);
  ok('במשחק: לא מרחף אחרי הנגיעה', gnd.length > 5 && gnd.every((r) => r.main < 0.03), mm(gnd, 'main'));
  ok('במשחק: באוויר לפני הנגיעה', air.length > 5 && air.every((r) => r.main > 0));
  ok('במשחק: בין שולי המסלול, ועל המסלול', gnd.every((r) => Math.abs(r.z - r.runway.z) + 18 < r.runway.w / 2 + 0.1 && r.x > r.runway.x0 + 20 && r.x < r.runway.x1 - 20), mm(gnd, 'x'));
  const wy = await page.evaluate(() => { const W = window.__TC3D.api('world'); return [950, 1250, 1400, 1600].map((x) => W.heightAt(x + 1, 3600)); });
  ok('הקרקע במסלול שטוחה, והאספלט 8 ס"מ מעליה', wy.every((y) => Math.abs(y + 0.08 - rows[0].runway.y) < 0.02), wy.join());
  ok('אין מטוס אחר על המסלול או בגישה', before > 0 && rows.every((r) => r.near === 0), `לפני הסרט: ${before} באוויר ליד השדה`);
  ok('בלי שגיאות', !errs.length, errs.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message); }
await browser.close(); await server.close();
process.exit(bad ? 1 : 0);
