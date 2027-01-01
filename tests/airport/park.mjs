#!/usr/bin/env node
// המצפה של חניון המטוסים בדפדפן (189): מהחניה למדרגות, לסיפון ובחזרה (3 פעמים), המעקות עוצרים, חניה עם רכב, והמשקפת.
// node tests/airport/park.mjs [--no-build]   ‏TC3D_DIST — בנייה מוכנה ; ‏TC3D_SHOTS — לאן הצילומים
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { spawnSync } from 'node:child_process'; import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs'; import { LOOKOUT } from '../../src/shared/airfield_ext.js';
if (!LOOKOUT.on) { console.log('המצפה כבוי (LOOKOUT.on) — אין מה לבדוק'); process.exit(1); }
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'park'); fs.mkdirSync(OUT, { recursive: true });
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }); if (b.status !== 0) process.exit(1); }
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✔' : '✘'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } }), errors = []; page.setDefaultTimeout(400000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || /שדה התעופה:|חניון המטוסים/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=10'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 400000 });
  // המשחק נפתח ברכב: יוצאים ממנו קודם — אחרת teleport והמקש "קדימה" מזיזים את הרכב
  const mode = await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'); T.step(5); if (P.mode() === 'drive') { P.exit(); for (let i = 0; i < 40 && P.mode() !== 'foot'; i++) T.stepOnly(10); }
    const pos = () => { const p = P.position(); return [p.x, p.y, p.z].map((v) => +v.toFixed(2)); };
    window.H = { pos, tele(x, z, h) { P.teleport(x, z, h); T.stepOnly(8); return pos(); },
      // הולכים דרך הנקודות, בלי לקפוץ: רק הכיוון מתחלף
      walk(pts, max = 1100) { const out = []; for (const [x, z] of pts) { let p = P.position(), d = 99, top = p.y, low = p.y; P.teleport(p.x, p.z, Math.atan2(x - p.x, -(z - p.z))); T.input.hold('up'); for (let n = 0; n < max; n += 3) { T.stepOnly(3); p = P.position(); top = Math.max(top, p.y); low = Math.min(low, p.y); d = Math.hypot(p.x - x, p.z - z); if (d < 0.5) break; } T.input.release('up'); T.stepOnly(6); out.push({ hit: d < 0.5, d: +d.toFixed(2), at: pos(), top: +top.toFixed(2), low: +low.toFixed(2) }); } return out; } };
    return P.mode(); }); ok('השחקן ברגל', mode === 'foot', mode);
  const D = LOOKOUT.deck, S = LOOKOUT.stairs, P = LOOKOUT.pad, Q = LOOKOUT.stall, zc = (S.z0 + S.z1) / 2, J = JSON.stringify, W = (...a) => page.evaluate((a) => window.H.walk(...a), a), tele = (...a) => page.evaluate((a) => window.H.tele(...a), a);
  const shot = async (n, c = null) => { const u = await page.evaluate((c) => { const T = window.__TC3D; T.api('render').setCameraOverride(c); T.step(2); T.render(); return T.api('render').canvas().toDataURL('image/jpeg', 0.85); }, c); fs.writeFileSync(path.join(OUT, n + '.jpg'), Buffer.from(u.split(',')[1], 'base64')); };
  await tele(S.x1 + 9, P.z0 - 1, Math.PI);
  for (let i = 1; i <= 3; i++) {
    const a = await W([[S.x1 + 2.2, P.z1 + 0.6], [S.x1 + 1.6, zc], [D.x1 - 1, zc], [D.x0 + 2, zc]]), b = await W([[D.x1 - 1, zc], [S.x1 + 1.6, zc], [S.x1 + 2.2, P.z1 + 0.6], [S.x1 + 9, P.z0 - 1]]);
    const up = a[3].at, dn = b[3].at; ok(`סיבוב ${i}: מהחניה, במדרגות לסיפון, עד הקצה המערבי, ובחזרה לחניה`, [...a, ...b].every((q) => q.hit) && Math.abs(a[2].at[1] - D.y) < 0.06 && Math.abs(up[1] - D.y) < 0.06 && a[3].low > D.y - 0.06 && dn[1] > 2.95 && dn[1] < 3.4, J([a.map((q) => [q.d, ...q.at]), b.map((q) => [q.d, ...q.at])]));
    if (i === 1) await shot('walk_back');
  }
  // המעקות: צפון, דרום, מערב, ומזרח (ליד המדרגות)
  for (const [n, from, to, hold] of [['צפון', [2231, zc], [2231, 3936], (p) => p[2] > D.z0], ['דרום', [2233, zc], [2233, 3956], (p) => p[2] < D.z1], ['מערב', [2229, zc], [2220, zc], (p) => p[0] > D.x0], ['מזרח', [2256, 3946.9], [2263, 3946.9], (p) => p[0] < D.x1], ['המדרגות', [2261, zc], [2261, 3938], (p) => p[2] > S.z0 - 0.1]]) { const p0 = await tele(...from, 0), r = (await W([to], 240))[0]; ok(`מעקה ${n} עוצר`, hold(r.at) && r.at[1] > 3.8 && r.d > 1, J([p0, r.at])); }
  // מלמטה: הקיר והערוגה עוצרים, ולא "קופצים" אל הסיפון
  { await tele(2242, 3937.5, Math.PI); const r = (await W([[2242, 3945]], 240))[0]; ok('מלמטה הקיר עוצר', r.at[1] < 3.7 && r.at[2] < D.z0, J(r.at)); }
  // החניה: רכב נכנס למקום פנוי, עומד על האספלט, והרכבים החונים במקומם
  { const r = await page.evaluate(([x, z0, z, lift]) => { const T = window.__TC3D, V = T.api('vehicles'), C = T.api('city'), id = V.spawn('sedan', { x, z: z0, heading: Math.PI }, { driver: 'none' }); T.stepOnly(60); V.teleport(id, { x, z, heading: Math.PI }); T.stepOnly(90); const v = V.get(id); return { x: v.x, y: v.y, z: v.z, lift: C.standLift(x, z), g: T.api('world').heightAt(x, z), id, lift0: lift }; }, [Q.x + 6 * Q.step, 3927.5, Q.z, P.y]); ok('רכב חונה במקום פנוי', Math.hypot(r.x - (Q.x + 6 * Q.step), r.z - Q.z) < 0.6 && r.g + r.lift > P.y - 0.05 && r.y < 4.4, J(r)); }
  // המשקפת: F פותח, החץ מכוון, F סוגר
  { await tele(LOOKOUT.scopes[0][0], LOOKOUT.scopes[0][1] + 0.8, 0); const r = await page.evaluate(() => { const T = window.__TC3D, v = T.api('render').scene().getObjectByName('airport-city').userData.airport.airpark.view, t = (k, n = 1) => { T.input.hold(k); T.stepOnly(n); T.input.release(k); T.stepOnly(20); }; T.stepOnly(90); const o = []; t('action', 3); o.push(v.scope()); t('right', 60); const mid = v.scope(); t('action', 3); o.push(mid, v.scope(), T.api('player').mode()); return o; }); ok('המשקפת נפתחת ונסגרת ב-F', r[0] && r[1] && !r[2] && r[3] === 'foot', J(r)); }
  for (const [n, c] of Object.entries({ lookout: [2230, 7.2, 3943.6, 2232, 5, 3840, 60], deck: [2229, 7.3, 3946.6, 2256, 5.6, 3943, 70], sign: [2242, 7.3, 3944.6, 2242, 5.9, 3942.2, 60], road: [2268, 5, 3928, 2240, 5, 3945, 65], back: [2285, 10, 3962, 2240, 4, 3938, 60] })) await shot(n, { x: c[0], y: c[1], z: c[2], lx: c[3], ly: c[4], lz: c[5], fov: c[6] });
  ok('בלי שגיאות', !errors.length, errors.slice(0, 4).join(' | '));
} finally { await browser.close(); await server.close(); }
console.log(`צילומים: ${OUT}`); process.exit(bad ? 1 : 0);
