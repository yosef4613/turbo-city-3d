#!/usr/bin/env node
// דרך הגבעה מיושרת (r5-player-fix, src/shared/hillroad.js): משאית, גרר והטנדר הישן נוסעים בכל הדרך, עולים ויורדים, ביעד של 47 קמ"ש,
// בנתיב הימני, עם W/S/A/D בלבד — ולא יורדים ממנה, לא נעצרים ולא מתדרדרים. נהג סביר מאט רק בעיקולי הסיכה.
// וגם (Node): שיפוע הצד עד 6% בכל הדרך. שימוש: node tests/vehicles/hillroad.mjs [--no-build] [--dist <תיקייה>] [--cars truck,tow] [--wet] [--jump — רק בדיקות הקפיצה]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { heightAt, setHillRoad } from '../../src/shared/terrain.js';
import { HILL_ROAD as R } from '../../src/shared/hillroad.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const DIST = path.resolve(arg('--dist', process.env.TC3D_DIST || path.join(ROOT, 'dist')));
if (!argv.includes('--no-build') && !arg('--dist')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
// רחוב העננים, מהפינה שמול בית השכן ועד שפת דרך הגבעה, כל 4 מ'
const LANE = (() => { const P = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world/world.json'))).roads.edges.find((e) => e.name === 'רחוב העננים').pts.slice().reverse(), q = []; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); for (let j = 0; j < k; j++) q.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]); } return q; })();
const SAG = 0.094; // כמה הגלגל של sedan יורד מהמנוחה עד סוף הקפיץ (physics.js: comp0)
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const axis = [];
for (let i = 0; i < R.length; i += 4) axis.push([R[i], R[i + 1]]);
{
  let worst = 0, at = '';
  for (let i = 6; i + 7 < axis.length; i++) {
    const [x, z] = axis[i], dx = axis[i + 1][0] - axis[i - 1][0], dz = axis[i + 1][1] - axis[i - 1][1], l = Math.hypot(dx, dz), b = Math.abs(heightAt(x - (dz / l) * 7, z + (dx / l) * 7) - heightAt(x + (dz / l) * 7, z - (dx / l) * 7)) / 14;
    if (b > worst) { worst = b; at = `${Math.round(x)},${Math.round(z)}`; }
  }
  ok('שיפוע הצד עד 6% בכל הדרך', worst <= 0.06, `${(worst * 100).toFixed(1)}% ב-${at}`);
}
{ // הרחובות שמתחברים לדרך לא מטפסים ישר על הסוללה שלה (בגרסה הראשונה של היישור רחוב העננים הגיע ל-85%)
  const near = (x, z) => axis.some((p) => Math.hypot(p[0] - x, p[1] - z) < 34), bad = [];
  const steep = (e) => {
    let g = 0;
    for (let i = 1; i < e.pts.length; i++) {
      const a = e.pts[i - 1], b = e.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
      for (let s = 0; s + 3 <= l; s++) { const x = a[0] + dx * s, z = a[1] + dz * s; if (near(x, z)) g = Math.max(g, Math.abs(heightAt(x + dx * 3, z + dz * 3) - heightAt(x, z)) / 3); }
    }
    return g;
  };
  let n = 0;
  for (const e of JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world/world.json'))).roads.edges) {
    if (e.name === 'דרך הגבעה' || e.cls === 'highway') continue;
    setHillRoad(false); const before = steep(e); setHillRoad(true); const after = steep(e);
    if (after) n++;
    if (after > Math.max(0.28, before + 0.01)) bad.push(`${e.name} ${(before * 100).toFixed(0)}% → ${(after * 100).toFixed(0)}%`);
  }
  ok('הרחובות שיוצאים מהדרך: עד 28%, או לא יותר ממה שהיה', n > 4 && !bad.length, bad.join(' · ') || `${n} רחובות`);
}
{ // הנסיעה חלקה: בלי גל ובלי בליטה לאורך הנתיבים (הגרסה הראשונה: גל כל 4 מ' בדרך, ובליטה בראש רחוב העננים שהעיפה מכונית)
  const bend = (pts, off) => {
    let L = [], worst = 0, at = '';
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; for (let s = 0; s < l; s += 0.5) L.push([a[0] + tx * s - tz * off, a[1] + tz * s + tx * off]); }
    for (let n = 0; n < 40; n++) for (let i = 1; i + 1 < L.length; i++) L[i] = [(L[i - 1][0] + 2 * L[i][0] + L[i + 1][0]) / 4, (L[i - 1][1] + 2 * L[i][1] + L[i + 1][1]) / 4];
    const U = [L[0]]; let need = 1; // צעדים שווים של מטר
    for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = 0; while (l - s >= need) { s += need; U.push([a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l]); need = 1; } need -= l - s; }
    const H = U.map((p) => heightAt(p[0], p[1]));
    for (let i = 1; i + 1 < H.length; i++) { const k = Math.abs(H[i - 1] - 2 * H[i] + H[i + 1]); if (k > worst) { worst = k; at = U[i].map(Math.round).join(','); } }
    return [worst, at];
  };
  const a = [-2.6, 0, 2.6].map((o) => bend(axis, o)).sort((p, q) => q[0] - p[0])[0], b = [-1.6, 0, 1.6].map((o) => bend(LANE, o)).sort((p, q) => q[0] - p[0])[0];
  ok('בלי גלים ובליטות לאורך הנתיבים', a[0] < 0.07 && b[0] < 0.1, `דרך הגבעה ${a[0].toFixed(3)} ב-${a[1]}, רחוב העננים ${b[0].toFixed(3)} ב-${b[1]}`);
}
{ // רחוב העננים היה 38% בקו ישר; עכשיו הוא יורד לאורך הגבעה
  let g = 0; for (let i = 1; i < LANE.length; i++) g = Math.max(g, Math.abs(heightAt(...LANE[i]) - heightAt(...LANE[i - 1])) / Math.hypot(LANE[i][0] - LANE[i - 1][0], LANE[i][1] - LANE[i - 1][1]));
  ok('רחוב העננים: שיפוע עד 20%', g <= 0.2, `${(g * 100).toFixed(1)}%`);
}
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 160, height: 100 } });
  page.setDefaultTimeout(300000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(`${server.url}?test&nosave&nomenu&seed=3&tod=12`);
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  await page.waitForTimeout(1500);
  if (!argv.includes('--jump')) for (const car of arg('--cars', 'truck,tow,oldpickup').split(',')) for (const up of [true, false]) {
    const r = await page.evaluate(async ([car, axis, wet]) => {
      const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), C = T.api('city'), I = T.input, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      T.api('traffic').setDensity(0); T.api('render').setWeather(wet ? 'storm' : 'clear', 0.1);
      if (P.mode() === 'drive') P.exit(true);
      T.step(10);
      // הנתיב הימני: 2.6 מ' ימינה מהציר
      const L = axis.map((p, i) => { const a = axis[Math.max(0, i - 1)], b = axis[Math.min(axis.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / l) * 2.6, p[1] + ((b[0] - a[0]) / l) * 2.6]; });
      for (let n = 0; n < 3; n++) for (let i = 1; i + 1 < L.length; i++) L[i] = [(L[i - 1][0] + 2 * L[i][0] + L[i + 1][0]) / 4, (L[i - 1][1] + 2 * L[i][1] + L[i + 1][1]) / 4]; // בלי שבר בצומת
      const clear = (x, z) => { for (const v of V.list()) if (v.id !== id && Math.hypot(v.x - x, v.z - z) < 60) V.despawn(v.id); };
      let id = null;
      const h0 = Math.atan2(L[2][0] - L[0][0], -(L[2][1] - L[0][1]));
      clear(L[0][0], L[0][1]);
      id = V.spawn(car, { x: L[0][0], z: L[0][1], heading: h0 });
      for (let k = 0; k < 8 && V.get(id).driver !== 'player'; k++) { P.exit(true); T.step(20); P.teleport(L[0][0] + 3, L[0][1], h0); P.enter(id, true); T.step(20); }
      const o = { off: 0, offAt: [], min: 99, minAt: '', max: 0, stop: 0, t: 0, back: 0 };
      let i = 0, still = 0;
      for (let k = 0; k < 4500; k++) {
        const v = V.get(id), sp = v.speed;
        // הנקודה הקרובה, ומבט קדימה לפי המהירות
        while (i < L.length - 1 && Math.hypot(L[i + 1][0] - v.x, L[i + 1][1] - v.z) <= Math.hypot(L[i][0] - v.x, L[i][1] - v.z)) i++;
        const la = Math.min(L.length - 1, i + 1 + Math.round(Math.max(0, sp) / 6)), e = wrap(Math.atan2(L[la][0] - v.x, -(L[la][1] - v.z)) - v.heading);
        // כמה הדרך מסתובבת ב-36 המטרים הקרובים → המהירות בעיקול
        const j = Math.min(L.length - 2, i + 9), turn = Math.abs(wrap(Math.atan2(L[j + 1][0] - L[j][0], -(L[j + 1][1] - L[j][1])) - Math.atan2(L[Math.min(i + 1, L.length - 1)][0] - L[i][0], -(L[Math.min(i + 1, L.length - 1)][1] - L[i][1]))));
        const want = turn > 0.45 ? 8 : 13.05;
        I[e < -0.03 ? 'hold' : 'release']('left'); I[e > 0.03 ? 'hold' : 'release']('right');
        I[sp < want ? 'hold' : 'release']('up'); I[sp > want + 1 ? 'hold' : 'release']('down');
        T.engine.loop.step(3, false);
        if (k % 20 === 0) clear(v.x, v.z);
        if (k > 160) { if (!C.onRoad(v.x, v.z)) { o.off++; if (o.offAt.length < 4) o.offAt.push(Math.round(v.x) + ',' + Math.round(v.z) + ' (' + Math.min(...axis.map((p) => Math.hypot(p[0] - v.x, p[1] - v.z))).toFixed(1) + ' מ\' מהציר)'); } if (sp < o.min) { o.min = sp; o.minAt = Math.round(v.x) + ',' + Math.round(v.z); } if (sp < -0.5) o.back++; still = sp < 0.5 ? still + 1 : 0; if (still > 60) { o.stop++; break; } }
        o.max = Math.max(o.max, sp); o.t = (k * 3) / 60; o.i = i;
        if (i >= L.length - 4) { o.done = true; break; }
        if (k % 100 === 0) await new Promise((q) => setTimeout(q));
      }
      I.clear(); P.exit(true); V.despawn(id);
      return o;
    }, [car, up ? axis : axis.slice().reverse(), argv.includes('--wet')]);
    ok(`${car} ${up ? 'עולה' : 'יורד'}${argv.includes('--wet') ? ' בגשם' : ''}: כל הדרך, ולא יורד ממנה`, r.done && !r.off && !r.back, `${Math.round(r.t)} שנ', ${Math.round(r.min * 3.6)}–${Math.round(r.max * 3.6)} קמ"ש (הכי לאט ב-${r.minAt})${r.off ? `, מחוץ לכביש ב-${r.offAt.join(' ')}` : ''}${r.done ? '' : `, נעצר אחרי ${r.i * 4} מ'`}`);
  }
  // קפיצה: מכונית נמוכה ב-60 קמ"ש בכל הדרך, וב-40 ברחוב העננים (שם המהירות המותרת נמוכה). הרווח מתחת לכל גלגל
  // מחושב ממצב המרכב, פחות מהלך הקפיץ (sag) — שני גלגלי הסרן מרחפים יותר מ-5 ס"מ = כישלון
  // (גלגל פנימי אחד שמתרומם בעיקול סיכה הוא הטיית מרכב, לא קפיצה)
  for (const [name, pts, off, kmh] of [['דרך הגבעה עולה', axis, 2.6, 60], ['דרך הגבעה יורד', axis.slice().reverse(), 2.6, 60], ['רחוב העננים יורד', LANE, 1.6, 40], ['רחוב העננים עולה', LANE.slice().reverse(), 1.6, 40]]) {
    const r = await page.evaluate(async ([axis, off, kmh, SAG]) => {
      const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), W = T.api('world'), I = T.input, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      T.api('traffic').setDensity(0); T.api('render').setWeather('clear', 0.1); if (P.mode() === 'drive') P.exit(true); T.step(10);
      const L = axis.map((p, i) => { const a = axis[Math.max(0, i - 1)], b = axis[Math.min(axis.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / l) * off, p[1] + ((b[0] - a[0]) / l) * off]; });
      for (let n = 0; n < 3; n++) for (let i = 1; i + 1 < L.length; i++) L[i] = [(L[i - 1][0] + 2 * L[i][0] + L[i + 1][0]) / 4, (L[i - 1][1] + 2 * L[i][1] + L[i + 1][1]) / 4];
      let id = null; const clear = (x, z) => { for (const v of V.list()) if (v.id !== id && Math.hypot(v.x - x, v.z - z) < 60) V.despawn(v.id); };
      const h0 = Math.atan2(L[1][0] - L[0][0], -(L[1][1] - L[0][1])); clear(...L[0]); id = V.spawn('sedan', { x: L[0][0], z: L[0][1], heading: h0 });
      for (let k = 0; k < 8 && V.get(id).driver !== 'player'; k++) { P.exit(true); T.step(20); P.teleport(L[0][0] + 3, L[0][1], h0); P.enter(id, true); T.step(20); }
      const S = V.spec('sedan'), o = { gap: -9, at: '', max: 0, air: 0 }; let i = 0;
      for (let k = 0; k < 12000; k++) {
        const v = V.get(id), sp = v.speed, vm = kmh / 3.6; while (i < L.length - 1 && Math.hypot(L[i + 1][0] - v.x, L[i + 1][1] - v.z) <= Math.hypot(L[i][0] - v.x, L[i][1] - v.z)) i++;
        const la = Math.min(L.length - 1, i + 1 + Math.round(Math.max(0, sp) / 6)), e = wrap(Math.atan2(L[la][0] - v.x, -(L[la][1] - v.z)) - v.heading), j = Math.min(L.length - 2, i + 9), q = Math.min(i + 1, L.length - 1);
        const turn = L.length > 20 ? Math.abs(wrap(Math.atan2(L[j + 1][0] - L[j][0], -(L[j + 1][1] - L[j][1])) - Math.atan2(L[q][0] - L[i][0], -(L[q][1] - L[i][1])))) : 0, want = turn > 0.45 ? 8 : vm;
        I[e < -0.03 ? 'hold' : 'release']('left'); I[e > 0.03 ? 'hold' : 'release']('right'); I[sp < want ? 'hold' : 'release']('up'); I[sp > want + 1 ? 'hold' : 'release']('down');
        T.engine.loop.step(1, false); if (k % 60 === 0) clear(v.x, v.z);
        const w = V.get(id), t = V.telemetry(id), sh = Math.sin(w.heading), ch = Math.cos(w.heading), tp = Math.tan((t.pitch * Math.PI) / 180), tr = Math.tan((t.roll * Math.PI) / 180);
        if (k > 60) { if (t.airborne) o.air++; for (const f of [-1, 1]) { const F = (f * S.wb) / 2, G = [-1, 1].map((s) => { const R = s * S.w * 0.42; return w.y + F * tp + R * tr - W.heightAt(w.x + sh * F + ch * R, w.z - ch * F + sh * R) - SAG; }), g = Math.min(...G); if (g > o.gap) { o.gap = g; o.at = Math.round(w.x) + ',' + Math.round(w.z); } } }
        o.max = Math.max(o.max, sp * 3.6); if (i >= L.length - 2) { o.done = true; break; } if (k % 300 === 0) await new Promise((q2) => setTimeout(q2));
      }
      I.clear(); P.exit(true); V.despawn(id); return o;
    }, [pts, off, kmh, SAG]);
    ok(`אין קפיצה, ${name} ב-${kmh} קמ"ש`, r.done && r.gap < 0.05, `סרן באוויר עד ${(Math.max(0, r.gap) * 100).toFixed(1)} ס"מ ב-${r.at}, מהירות עד ${Math.round(r.max)}${r.done ? '' : ', לא הגיע'}`);
  }
  ok('0 שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
} finally { await browser.close(); server.close && server.close(); }
process.exit(bad ? 1 : 0);
