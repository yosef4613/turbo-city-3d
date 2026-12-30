#!/usr/bin/env node
// קצות העולם (shared/world_edge.js): נוסעים בגז מלא אל כל קצה שביבשה, ישר ובאלכסון — הרכב מאט, מסתובב, לא יוצא ולא נפגע; ואי אפשר לצאת ברגל.
// node tests/city/world_edge.mjs · TC3D_DIST — תיקיית הבנייה
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
import { edgeAt, edgeTrees } from '../../src/shared/world_edge.js'; import { isWater } from '../../src/shared/terrain.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
{ // החגורה רציפה: לאורך הגבול ביבשה אין פער של יותר מ-14 מ' בין עצים
  const T = edgeTrees(isWater), o = {}; let gap = 0, at = '';
  const scan = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0); for (let d = 20; d < L - 20; d += 5) { const x = x0 + ((x1 - x0) * d) / L, z = z0 + ((z1 - z0) * d) / L; let w = false; for (let a = 0; a < 6.3; a += 0.8) if (isWater(x + Math.cos(a) * 14, z + Math.sin(a) * 14)) w = true; if (w || isWater(x, z)) continue; let b = 99; for (const t of T) { const q = Math.abs(t[0] - x) + Math.abs(t[1] - z); if (q < b) b = q; } if (b > gap) { gap = b; at = `${Math.round(x)}, ${Math.round(z)}`; } } };
  scan(3993, 0, 3993, 4000); scan(0, 3993, 4000, 3993); scan(0, 7, 1000, 7); scan(3000, 7, 4000, 7); scan(1007, -1000, 1007, 0); scan(2993, -1000, 2993, 0); scan(1000, -993, 3000, -993);
  ok('חגורת היער רציפה', gap < 8, `${T.length} עצים, הפער הגדול ${gap.toFixed(1)} מ' ב-${at}`); void edgeAt; void o;
}
{ // הספארי (r8-safari) במזרח: שביל הנסיעה מחוץ לתחום ההאטה, וכל השטח, החיות והמים לפני הגדר (איחוד 3.3)
  const F = await import('../../src/shared/safari.js'), { EDGE } = await import('../../src/shared/world_edge.js'), o = {}, d = (u, v) => { const [x, z] = F.safW(u, v); return edgeAt(x, z, o) ? o.d : 99; };
  const loop = Math.min(...F.LOOP.map((p) => (Array.isArray(p) ? d(p[0], p[1]) : d(p.u, p.v)))), herd = Math.min(...Object.values(F.HERDS).flat().map((h) => d(h.u + h.r, h.v))), all = Math.min(d(F.BOUNDS.u1, F.BOUNDS.v0), d(F.BOUNDS.u1, F.BOUNDS.v1));
  ok('הספארי: השביל רחוק מההאטה, והחיות והשטח לפני הגדר', loop > EDGE.soft + 10 && herd > EDGE.soft && all > EDGE.wall + 3, `שביל ${loop.toFixed(0)}, חיות ${herd.toFixed(0)}, גבול השטח ${all.toFixed(1)} מ' מהקצה`);
}
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`${server.url}?test&nosave&nomenu&tod=11&q=low&rq=low`); await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
// [שם, x, z, כיוון]
const RUNS = [['מזרח', 3880, 2900, 1.57], ['מזרח באלכסון', 3880, 1150, 1.0], ['דרום', 2400, 3890, 3.14], ['דרום באלכסון', 1300, 3890, 2.5], ['צפון־מערב', 700, 110, 0], ['צפון־מזרח', 3500, 110, 0.4], ['הצפון', 1760, -940, 0], ['הצפון, מערב', 1052, -150, -1.57], ['הצפון, מזרח', 2948, -120, 1.57]];
for (const type of ['jeep', 'sport']) for (const [n, x, z, h] of RUNS) {
  if (type === 'sport' && !['מזרח', 'דרום באלכסון', 'הצפון'].includes(n)) continue;
  const r = await page.evaluate(({ type, x, z, h, n }) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), I = T.input; I.clear(); if (P.vehicle()) P.exit(true); P.teleport(x + 3, z, h); const vid = V.spawn(type, { x, z, heading: h }, { driver: 'none' }); P.enter(vid, true); T.stepOnly(30); I.hold('up');
    let far = -99, wet = false, top = 0, jump = 0, last = null; const v0 = V.get(vid), out = (v) => Math.max(v.x - 4000, v.z - 4000, v.z < 0 ? Math.max(1000 - v.x, v.x - 3000, -1000 - v.z) : v.x > 1000 && v.x < 3000 ? -99 : -v.z); void v0;
    for (let k = 0; k < n; k++) { T.stepOnly(6); const v = V.get(vid); far = Math.max(far, out(v)); top = Math.max(top, v.speed); if (W.isWater(v.x, v.z)) wet = true; if (last) jump = Math.max(jump, Math.hypot(v.x - last[0], v.z - last[1])); last = [v.x, v.z]; }
    I.clear(); const v = V.get(vid), res = { far: Math.round(far * 10) / 10, top: Math.round(top * 3.6), dmg: Math.round((v.damage || 0) * 100), at: [Math.round(v.x), Math.round(v.z)], jump: Math.round(jump * 10) / 10, wet }; P.exit(true); V.despawn(vid); return res;
  }, { type, x, z, h, n: z < 0 ? 100 : 230 }); // בצפון — 10 שניות: אחר כך מחליקים לאורך הגדר אל עצי היער הרגילים
  ok(`${n} (${type}): נעצר לפני היער, לא יוצא`, r.far <= -8 && r.far > -45 && r.jump < 9 && (r.dmg < 25 || r.wet), JSON.stringify(r));
}
const f = await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'), I = T.input, o = []; if (P.vehicle()) P.exit(true); for (const [x, z, h] of [[3970, 2900, 1.57], [2400, 3970, 3.14], [3500, 30, 0], [1900, -970, 0]]) { P.teleport(x, z, h); T.stepOnly(10); I.hold('up'); T.stepOnly(900); I.clear(); const p = P.position(); o.push([Math.round(p.x), Math.round(p.z)]); } return o; });
ok('ברגל: נעצרים בקצה היער', f[0][0] <= 3987 && f[1][1] <= 3987 && f[2][1] >= 13 && f[3][1] >= -987, JSON.stringify(f));
const c = await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'); P.teleport(1961, 1720, 6.2); T.step(30); T.step(2); return T.api('render').stats().calls; }); ok('כיכר העיר: בלי תוספת קריאות ציור', c <= 43, String(c));
const er = await page.evaluate(() => JSON.stringify(window.__TC3D.errors())); ok('בלי שגיאות', !errs.length && er === '{}', errs.join(' | ') + ' ' + er.slice(0, 300));
await browser.close(); server.close && server.close(); console.log(bad ? `נכשלו: ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
