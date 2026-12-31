#!/usr/bin/env node
// בדיקת התנועה (traffic): בונה (אלא אם ‎--no-build), מגיש את dist ופותח בדפדפן (Playwright).
// 1) ?test=traffic — 60 רכבים פעילים, 10 דקות משחק בצעדים דטרמיניסטיים (5 דק' במרכז העסקים עם רמזורים, 5 דק' ליד כיכר):
//    0 קיפאונות מעל 20 שנ׳, 0 חפיפות בין רכבי מחשב, זמן update ממוצע ≤ 1.5 מ"ש, אוטובוסים ורכבת מגיעים לתחנות.
// 2) צילומים: צומת עם רמזור וכיכר — ביום ובלילה, הרכבת והמטוסים (לתיקייה מחוץ למאגר: TC3D_SHOTS).
// 3) דטרמיניזם (שתי ריצות זהות) · ?failrun=traffic → גיבוי בלי שגיאות · כל השאר בגיבוי → התנועה עובדת.
// שימוש: node tests/traffic/traffic.mjs [--no-build] [--fast] [--headed]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'traffic'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) { console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר: ' + SHOTS); process.exit(1); }
fs.mkdirSync(SHOTS, { recursive: true });
const argv = process.argv.slice(2), FAST = argv.includes('--fast');
if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
// מדידת זמן: כשהמחשב עמוס (עומס > מספר הליבות) — מדווחים ולא נכשלים. TC3D_STRICT=1 — תמיד נכשלים.
const LOADED = !process.env.TC3D_STRICT && os.loadavg()[0] > os.cpus().length;
const timing = (name, cond, info = '') => (LOADED && !cond ? console.log(`~ ${name} — ${info} (המחשב עמוס: ${os.loadavg()[0].toFixed(1)} על ${os.cpus().length} ליבות — לא נספר)`) : ok(name, cond, info));

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0); // TC3D_DIST — בנייה אחרת
const browser = await chromium.launch({
  headless: !argv.includes('--headed'),
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
});
async function open(query) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('response', (r) => { if (r.status() >= 400) console.log(`HTTP ${r.status()} ${r.url()}`); }); // איזה קובץ חסר
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });
  return { page, errors, state: await page.evaluate(() => document.body.dataset.state) };
}
// נקודה ליד צומת/כיכר — מחוץ לכביש, כדי שהשחקן (העומד) לא יחסום נתיב
const PLACE = () => {
  const T = window.__TC3D;
  const W = T.api('world').data();
  const C = T.api('city');
  const nodes = W.roads.nodes;
  const off = (x, z) => {
    for (const r of [26, 34, 44, 56]) for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      const nr = C.nearestRoad(px, pz, 40);
      if (!C.onRoad(px, pz) && (!nr || nr.dist > 13)) return { x: px, z: pz };
    }
    return { x: x + 30, z: z + 30 };
  };
  const sq = T.api('world').poi('city_square');
  // הצומת עם רמזור הקרוב לכיכר העיר
  let sig = null, bd = 1e18;
  for (const n of nodes) if (n.signal) { const d = (n.x - sq.x) ** 2 + (n.z - sq.z) ** 2; if (d < bd) { bd = d; sig = n; } }
  // הכיכר עם הכי הרבה זרועות
  const deg = new Map();
  for (const e of W.roads.edges) { deg.set(e.a, (deg.get(e.a) || 0) + 1); deg.set(e.b, (deg.get(e.b) || 0) + 1); }
  const rbs = nodes.filter((n) => n.kind === 'roundabout').sort((a, b) => (deg.get(b.id) || 0) - (deg.get(a.id) || 0));
  const rb = rbs[0];
  return { sig: { x: sig.x, z: sig.z, id: sig.id, stand: off(sig.x, sig.z) }, rb: { x: rb.x, z: rb.z, id: rb.id, r: rb.r, stand: off(rb.x, rb.z) }, sq: { x: sq.x, z: sq.z } };
};

try {
  // ---------- 1) עומס: 10 דקות ----------
  {
    const { page, errors, state } = await open('?test=traffic&seed=3&tod=12');
    ok('עולה ב-?test=traffic', state === 'ready');
    const pl = await page.evaluate(PLACE);
    const info = await page.evaluate(() => ({ st: window.__TC3D.statuses().traffic, contract: window.__TC3D.contract() }));
    ok('traffic במצב ok והחוזה מלא', info.st === 'ok' && !info.contract.traffic, JSON.stringify(info));
    const MIN = FAST ? 2 : 10;
    const chunks = MIN * 6; // כל 10 שנ׳
    let agg = { maxJam: 0, jams20: 0, overlaps: 0, countSum: 0, countMin: 1e9, n: 0, perfAvg: 0, perfMax: 0, arrBus: 0, arrTrain: 0, signals: 0 };
    const t0 = Date.now();
    for (let c = 0; c < chunks; c++) {
      const s = await page.evaluate(({ c, chunks, pl }) => {
        const T = window.__TC3D;
        if (c === 0) T.api('player').teleport(pl.sig.stand.x, pl.sig.stand.z, 0);
        if (c === Math.floor(chunks / 2)) T.api('player').teleport(pl.rb.stand.x, pl.rb.stand.z, 0);
        const st = T.step(600);
        const ev = T.events(400);
        return { tr: st.traffic, ev: ev.filter((e) => e.type === 'transit:arrived' || e.type === 'traffic:signal').map((e) => [e.type, e.payload.kind || '', e.tick ?? e.t ?? 0, JSON.stringify(e.payload)]) };
      }, { c, chunks, pl });
      const tr = s.tr;
      agg.maxJam = Math.max(agg.maxJam, tr.maxJam);
      agg.jams20 = tr.jams20; agg.overlaps = tr.overlaps;
      if (c > 0) { agg.countSum += tr.count; agg.n++; agg.countMin = Math.min(agg.countMin, tr.traffic); }
      agg.perfAvg = tr.perf.avg; agg.perfMax = tr.perf.max;
      agg.last = tr;
      agg.ev = (agg.ev || new Set());
      for (const e of s.ev) agg.ev.add(e[3]);
      if (c % 6 === 5) console.log(`  ${((c + 1) / 6).toFixed(0)} דק': רכבים ${tr.count} · קיפאון מרבי ${tr.maxJam} שנ׳ · חפיפות ${tr.overlaps} · נעלמו ${tr.vanished} · update ${tr.perf.avg} מ"ש (${((Date.now() - t0) / 1000).toFixed(0)} שנ׳ אמיתיות)`);
    }
    const evs = [...agg.ev].map((x) => JSON.parse(x));
    const bus = evs.filter((e) => e.kind === 'bus').length, train = evs.filter((e) => e.kind === 'train').length, sigs = evs.filter((e) => e.state).length;
    ok(`${MIN} דקות משחק: 0 קיפאונות מעל 20 שנ׳`, agg.jams20 === 0 && agg.maxJam <= 20, `קיפאון מרבי ${agg.maxJam} שנ׳`);
    ok('0 חפיפות בין רכבי מחשב', agg.overlaps === 0, `${agg.overlaps}${agg.last.overlapEx ? ' ' + JSON.stringify(agg.last.overlapEx) : ''}`);
    ok('כ-60 רכבים פעילים', agg.countSum / Math.max(1, agg.n) >= 55 && agg.countMin >= 45, `ממוצע ${(agg.countSum / Math.max(1, agg.n)).toFixed(1)}, מינימום ${agg.countMin}`);
    timing('זמן update ממוצע ≤ 1.5 מ"ש (60 רכבים)', agg.perfAvg <= 1.5, `${agg.perfAvg} מ"ש (מרבי ${agg.perfMax})`);
    ok('אוטובוסים ורכבת מגיעים לתחנות (transit:arrived)', bus > 0 && (FAST || train > 0), `אוטובוס ${bus}, רכבת ${train}`);
    ok('רמזורים מתחלפים (traffic:signal)', sigs > 0, `${sigs}`);
    const tr = agg.last.transit;
    ok('תחבורה: 7 אוטובוסים, רכבת, מטוסים, אוניות', tr && tr.buses.length === 7 && !!tr.train && tr.planes.length >= 3 && tr.ships.length >= 4, JSON.stringify({ b: tr.buses.length, p: tr.planes, s: tr.ships }));
    const api = await page.evaluate(() => {
      const T = window.__TC3D, A = T.api('traffic');
      const sig = T.api('city').signals()[0];
      const n0 = A.count();
      const p = T.api('player').position();
      const cleared = A.clearArea(p.x, p.z, 120);
      const v = A.spawnAi('sedan', { x: p.x, z: p.z, heading: 0 }, { behavior: 'flee' });
      T.step(30);
      const isAi = A.isAi(v);
      A.release(v);
      return { n0, cleared, isAi, released: !A.isAi(v), sig: A.signal(sig.nodeId), dens: (A.setDensity(1.5), A.density()), tr: A.transit() };
    });
    ok('api: clearArea / spawnAi / isAi / release / signal / transit', api.isAi && api.released && ['green', 'yellow', 'red'].includes(api.sig) && api.dens === 1.5 && api.tr.buses === 7, JSON.stringify(api));
    // ---------- 2) צילומים ----------
    const shot = async (name, cam, tod) => {
      await page.evaluate(({ cam, tod }) => {
        const T = window.__TC3D;
        T.setTime(tod);
        const H = (x, z) => T.api('world').heightAt(x, z) || 0;
        T.api('render').setCameraOverride({ ...cam, y: cam.y + H(cam.x, cam.z), ly: cam.ly + H(cam.lx, cam.lz) });
        T.step(3);
        T.render();
      }, { cam, tod });
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(SHOTS, name + '.png') });
    };
    await page.evaluate((pl) => { window.__TC3D.api('player').teleport(pl.sig.stand.x, pl.sig.stand.z, 0); window.__TC3D.step(1200); }, pl);
    const jc = { x: pl.sig.x + 32, y: 22, z: pl.sig.z + 30, lx: pl.sig.x, ly: 0, lz: pl.sig.z, fov: 55 };
    await shot('t01_junction_day', jc, 12);
    await shot('t02_junction_night', jc, 22);
    await page.evaluate((pl) => { window.__TC3D.setTime(12); window.__TC3D.api('player').teleport(pl.rb.stand.x, pl.rb.stand.z, 0); window.__TC3D.step(1200); }, pl);
    const rc = { x: pl.rb.x + 40, y: 30, z: pl.rb.z + 36, lx: pl.rb.x, ly: 0, lz: pl.rb.z, fov: 55 };
    await shot('t03_roundabout_day', rc, 12);
    await shot('t04_roundabout_night', rc, 22);
    const tp = await page.evaluate(() => {
      const T = window.__TC3D;
      const W = T.api('world').data();
      const st = W.rail.stations[0];
      return { st, run: T.api('world').poi('airport_runway') };
    });
    await page.evaluate(({ st }) => { window.__TC3D.api('player').teleport(st.x + 40, st.z + 40, 0); window.__TC3D.step(60); }, tp);
    await shot('t05_rail_day', { x: tp.st.x + 45, y: 24, z: tp.st.z + 45, lx: tp.st.x, ly: 9, lz: tp.st.z, fov: 60 }, 16.5);
    await shot('t06_airport_day', { x: tp.run.x - 200, y: 40, z: tp.run.z - 160, lx: tp.run.x, ly: 10, lz: tp.run.z, fov: 60 }, 17.5);
    ok('אין שגיאות בקונסול (עומס + צילומים)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // ---------- 3) דטרמיניזם ----------
  {
    // משווים את הסימולציה בלבד. מצב הציור תלוי בשעון (Worker שמפענח לוגואים, צי המטוסים שנטען ברקע) ולא נכנס להשוואה:
    // זה מה שהפיל את הבדיקה לפעמים (port.logos ‏1 מול 2, ‏logosN ‏0 מול 4 כשהמחשב עמוס)
    const run = async (wait = 0) => {
      const { page, errors } = await open('?test=traffic&seed=5');
      if (wait) await page.waitForTimeout(wait);
      const r = await page.evaluate(() => {
        const s = window.__TC3D.step(900);
        const t = { ...s.traffic, transit: { ...s.traffic.transit } };
        delete t.perf; delete t.transit.airportDraw; delete t.transit.groundDraw; delete t.transit.wakes; // השובל — ציור בזמן אמת, לא סימולציה
        if (t.transit.port) { t.transit.port = { ...t.transit.port }; delete t.transit.port.logos; delete t.transit.port.logosN; }
        return { t, v: s.vehicles };
      });
      await page.close();
      return { r, errors };
    };
    const diff = (x, y, p = '', out = []) => {
      if (x && y && typeof x === 'object' && typeof y === 'object') for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) diff(x[k], y[k], p + '.' + k, out);
      else if (x !== y) out.push(`${p}: ${JSON.stringify(x)} / ${JSON.stringify(y)}`);
      return out;
    };
    // הריצה השנייה מתחילה 6 שנ' אחרי הטעינה — כך שתלות בשעון נתפסת תמיד, ולא רק במחשב עמוס
    const a = await run(), b = await run(6000);
    const df = diff(a.r, b.r);
    ok('דטרמיניסטי: שתי ריצות זהות (900 צעדים)', df.length === 0, df.slice(0, 5).join(' | '));
    ok('אין שגיאות בקונסול (דטרמיניזם)', a.errors.length + b.errors.length === 0, a.errors.concat(b.errors).slice(0, 3).join(' | '));
  }

  // ---------- 4) גיבוי ----------
  {
    const { page, errors } = await open('?test=traffic&failrun=traffic');
    const r = await page.evaluate(() => { const T = window.__TC3D; T.step(60); const s = T.step(60); return { st: s.systems.traffic, c: T.contract(), cnt: T.api('traffic').count() }; });
    ok('?failrun=traffic → גיבוי, המשחק ממשיך', r.st === 'fallback' && !r.c.traffic, JSON.stringify(r));
    ok('אין שגיאות בקונסול (failrun)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
  {
    const { page, errors } = await open('?test=traffic&fallback=render,world,city,vehicles,player,core,economy,missions,police,audio,ui');
    const r = await page.evaluate(() => { const s = window.__TC3D.step(600); return { st: s.systems.traffic, n: s.traffic.count, j: s.traffic.maxJam }; });
    ok('כל השאר בגיבוי → התנועה עובדת', r.st === 'ok' && r.n >= 40, JSON.stringify(r));
    ok('אין שגיאות בקונסול (שאר המערכות בגיבוי)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} catch (err) {
  ok('הבדיקה רצה עד הסוף', false, String(err && err.stack ? err.stack : err));
} finally {
  await browser.close();
  await server.close();
}
const failed = results.filter((r) => !r.pass);
console.log(`\nצילומים: ${SHOTS}`);
console.log(failed.length ? `נכשלו ${failed.length} מתוך ${results.length}` : `הכול עבר (${results.length} בדיקות)`);
process.exit(failed.length ? 1 : 0);
