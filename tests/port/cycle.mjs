#!/usr/bin/env node
// "עומדים על הרציף 5 דקות ורואים מכולה אחת עושה את כל הדרך": השחקן עומד על הרציף, ועוקבים אחרי כל מכולה מרגע שעגורן הרציף
// תפס אותה באונייה. בודק: מכולה אחת לפחות מגיעה עד השער על משאית, ומכולה אחת עד הרכבת; אותה מכולה (מספר וצבע) בכל שלב;
// אין קפיצות במקום (רציפות כל רבע שנייה); המשאיות פורקות בעיר וחוזרות; מרחוק — בלי ציור; בלי שגיאות.
// שימוש: TC3D_DIST=<dist> node tests/port/cycle.mjs [--shots <dir>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const si = process.argv.indexOf('--shots'), SHOTS = si > 0 ? process.argv[si + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; };
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
try {
  const page = await browser.newPage({ viewport: SHOTS ? { width: 1280, height: 720 } : { width: 320, height: 180 } });
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /נמל/.test(m.text()))) errs.push(m.text().slice(0, 300)); });
  await page.goto(`${server.url}?test&tod=10&quality=low`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
  await page.evaluate(() => {
    const T = window.__TC3D; T.api('player').teleport(1198.5, 2712, 1.2); for (let i = 0; i < 14; i++) T.step(1); // הדגמים נבנים מנה בכל פריים
    const P = T.api('traffic').port(), S = P.sim.S;
    const W = window.__W = { t: 0, jumps: [], unseen: [], first: {}, track: new Map() };
    // האם המכולה מצוירת איפה שהפנקס אומר, וכמה זזה מאז הדגימה הקודמת
    W.run = (sec) => {
      for (let i = 0; i < sec * 4; i++) {
        T.simOnly(15); W.t += 0.25;
        for (const u of S.units) for (const b of u.boxes) {
          if (!b.hist.includes('sts')) continue;
          let x = u.x, z = u.z;
          if (u.wagon) { const q = P.rail.wagonPos(u.wagon - 1); x = q.x; z = q.z; } 
          const c = Math.cos(u.h), s = Math.sin(u.h); if (!u.truck && !u.wagon) { x -= s * b.oz; z += c * b.oz; }
          let k = W.track.get(b.id);
          if (!k) W.track.set(b.id, (k = { num: b.num, ci: b.ci, t0: W.t, log: [], st: '' }));
          else { const d = Math.hypot(x - k.x, z - k.z), real = !u.truck || !!u.truck.vid; /* משאית מחושבת בלבד — לא מצוירת, ומותר לה להתיישר על המסלול */ if (d > (u.truck ? 9 : 4.2) && real && k.real) W.jumps.push([b.num, k.st + '←' + u.stage, Math.round(d * 10) / 10, Math.round(W.t)]); }
          k.x = x; k.z = z; k.real = !u.truck || !!u.truck.vid;
          let st = u.stage; if (st === 'truck' && u.truck && u.truck.mode === 'go') st = 'gate';
          if (st !== k.st) { k.st = st; k.log.push(st + '@' + Math.round(W.t - k.t0)); if (!W.first[st]) W.first[st] = { num: b.num, x, z, t: W.t }; }
          if (k.num !== b.num || k.ci !== b.ci) W.jumps.push([b.num, 'הזהות השתנתה']);
        }
      }
      T.step(1);
      // כל מכולה שהפנקס מכיר ליד הנמל — צוירה בפריים הזה (גם אחרי שירדה מהאונייה)
      const dr = P.view.stats().draws;
      const ce = T.api('render').camera(), me = ce.matrixWorld.elements, ml = Math.hypot(me[8], me[10]), hid = (x, z) => ml > 0.6 && (x - ce.position.x) * -me[8] / ml + (z - ce.position.z) * -me[10] / ml < -69; // מאחורי המצלמה (מעל 70 מ') — לא מציירים בכוונה
      for (const u of S.units) { if (u.sh || (u.truck && !u.truck.vid)) continue; const q = u.wagon ? P.rail.wagonPos(u.wagon - 1) : u.truck || u; if (Math.hypot(q.x - 1250, q.z - 2790) > 380 || (u.truck && u.truck.hid) || (!u.truck && !u.wagon && hid(q.x, q.z))) continue; for (const b of u.boxes) if (b.dr !== dr) W.unseen.push([b.num, u.stage]); }
      return { t: W.t, first: W.first };
    };
  });
  const shot = async (name, c) => { if (!SHOTS) return; await page.evaluate((c) => { const T = window.__TC3D; T.api('render').setCameraOverride(c); T.step(2); }, c); await page.waitForTimeout(500); await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 80 }); await page.evaluate(() => window.__TC3D.api('render').setCameraOverride(null)); };
  const done = new Set();
  let r = null;
  for (let k = 0; k < 62; k++) {
    r = await page.evaluate(() => window.__W.run(10));
    for (const st of Object.keys(r.first)) if (!done.has(st)) {
      done.add(st); const f = r.first[st];
      const p = await page.evaluate((num) => { const P = window.__TC3D.api('traffic').port(), q = P.find(num); if (!q) return null; const u = q.u; if (u.wagon) return P.rail.wagonPos(u.wagon - 1); return { x: u.x, y: u.y, z: u.z }; }, f.num);
      if (p) await shot('cycle_' + done.size + '_' + st, { x: p.x + 17, y: (p.y || 4) + 9, z: p.z + 19, lx: p.x, ly: (p.y || 3) + 1, lz: p.z, fov: 50 });
    }
    if (r.first.gate && r.first.train && k > 12) break;
  }
  const R = await page.evaluate(() => ({ jumps: window.__W.jumps, unseen: window.__W.unseen, logs: [...window.__W.track.values()].map((k) => [k.num, ...k.log].join(' ')), snap: window.__TC3D.api('traffic').port().snapshot() }));
  const full = R.logs.filter((l) => /gate@/.test(l)), rail = R.logs.filter((l) => /train@/.test(l));
  const time = (l, st) => +l.match(new RegExp(st + '@(\\d+)'))[1];
  console.log(R.logs.slice(0, 14).join('\n'));
  ok(full.some((l) => time(l, 'gate') <= 300), 'מכולה אחת עושה את כל הדרך מהאונייה עד השער בפחות מ-5 דקות: ' + (full.sort((a, b) => time(a, 'gate') - time(b, 'gate'))[0] || 'אין'));
  ok(rail.length > 0, 'מכולה מהאונייה מגיעה לקרון ברכבת: ' + (rail[0] || 'אין'));
  ok(R.jumps.length === 0, 'בלי קפיצות ובלי החלפת זהות: ' + JSON.stringify(R.jumps.slice(0, 6)));
  ok(R.unseen.length === 0, 'כל מכולה בנמל מצוירת בכל שלב: ' + JSON.stringify(R.unseen.slice(0, 6)));
  ok(new Set(R.logs.map((l) => l.slice(0, 13))).size === R.logs.length, 'לכל מכולה מספר משלה');
  ok(R.snap.road && new Set(R.snap.road.map((t) => t.mode)).size >= 2, 'משאיות הכביש פעילות: ' + R.snap.road.map((t) => t.mode + '→' + t.dest).join(' · '));
  // רבע שעה ליד השער: אף משאית לא נתקעת בכניסה או בחצר
  const jam = await page.evaluate(() => { const T = window.__TC3D, P = T.api('traffic').port(); let m = 0, w = ''; for (let i = 0; i < 180; i++) { T.simOnly(300); for (const t of P.road.trucks) if (t.mode === 'port' && t.s < 20 && (t.wt || 0) > m) { m = t.wt; w = t.id; } } return { m: Math.round(m), w }; });
  ok(jam.m < 150, 'משאיות נכנסות לנמל בלי להיתקע (ההמתנה הארוכה ביותר ' + jam.m + ' שנ\')');
  // רחוק: בלי ציור, אבל הפנקס ממשיך
  const far = await page.evaluate(() => { const T = window.__TC3D; T.api('player').teleport(2900, 1300, 0); T.step(60); const P = T.api('traffic').port(); const a = P.sim.S.t; T.simOnly(1200); T.step(1); const b0 = P.view.stats().draws; T.step(120); return { dt: P.sim.S.t - a, draws: P.view.stats().draws - b0, trips: P.snapshot().road.reduce((n, t) => n + t.trips, 0) }; });
  ok(far.dt > 4 && far.draws === 0, 'רחוק מהנמל: הפנקס ממשיך לאט (רבע מהירות), ואין ציור ' + JSON.stringify(far));
  await page.evaluate(() => { window.__TC3D.simOnly(24000); });
  const trips = await page.evaluate(() => window.__TC3D.api('traffic').port().snapshot().road.map((t) => t.trips));
  ok(trips.filter((n) => n > 0).length >= 3, 'משאיות פרקו בעיר וחזרו: ' + trips.join(','));
  ok(errs.length === 0, 'אין שגיאות ' + errs.slice(0, 3).join(' | '));
} finally { await browser.close(); server.close?.(); }
console.log(fails ? `נכשלו ${fails}` : 'הכול עבר');
process.exit(fails ? 1 : 0);
