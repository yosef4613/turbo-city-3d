#!/usr/bin/env node
// בית השכן (דגם 7): הקרקע, הכניסה והכביש מתאימים לבית. נוסעים באמת — בגז ובהגה — מרחוב העננים לחניה, ויוצאים ברוורס חזרה לכביש;
// הולכים ברגל מהכביש אל הדלת דרך מדרגות החוץ; ובודקים שהמגרש לא נוגע בבניין, בכביש או בבית השחקן, ושאין מדרגה או ריחוף.
// שימוש: node tests/home/site7.mjs [--no-build]   (הבנייה — ל-TC3D_DIST או ל-dist)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { heightAt, pointInPoly } from '../../src/shared/terrain.js';
import { SITE, LOT, LANE, APRON, DECK, siteHeight, inLot } from '../../src/shared/homesite.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' }); if (b.status !== 0) process.exit(1); }
const results = [], ok = (name, cond, info = '') => { results.push(!!cond); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); }, json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));

// ---------- הנתונים ----------
const cfg = json('home/home.json'), W = (x, z) => [SITE.ox + x, SITE.oz + z], H = (x, z) => heightAt(...W(x, z)) - SITE.base;
ok('home.json מתאים ל-homesite.js', cfg.origin[0] === SITE.ox && cfg.origin[1] === SITE.oz && cfg.rotY === SITE.rotY && cfg.base === SITE.base && JSON.stringify(cfg.lot) === JSON.stringify(LOT));
{ const w0 = json('world/world.json'), B = json('world/world_1.json').data.buildings.filter((b) => b.poly && Math.hypot(b.poly[0][0] - SITE.ox, b.poly[0][1] - SITE.oz) < 90), foot = [...LOT, [APRON.x0, APRON.z0], [APRON.x1, APRON.z0]], hit = [], road = [];
  for (let x = -14.5; x <= 13; x += 0.5) for (let z = -22.4; z <= 12.7; z += 0.5) { if (!(inLot(x, z) || (z < -16 && x > APRON.x0 && x < APRON.x1))) continue; const [X, Z] = W(x, z); for (const b of B) if (pointInPoly(X, Z, b.poly)) hit.push(b.id); for (const e of w0.roads.edges) { const hw = w0.roads.classes[e.cls].width / 2; for (let i = 0; i + 1 < e.pts.length; i++) { const [a, b] = [e.pts[i], e.pts[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((X - a[0]) * dx + (Z - a[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(a[0] + dx * t - X, a[1] + dz * t - Z) < hw + 0.3) road.push(e.id); } } }
  ok('המגרש והרחבה לא נוגעים באף בניין ובאף כביש', !hit.length && !road.length && foot.length > 0, `בניינים ${[...new Set(hit)]} כבישים ${[...new Set(road)]}`);
  const h8 = json('home/house8.json'), L = h8.lot; let ch = 0, n = 0; for (let x = -52; x <= L.x1; x += 1) for (let z = L.z0; z <= (x >= -14 && x <= 24 ? 12.2 : L.z1); z += 0.5) { n++; if (siteHeight(h8.origin[0] + x, h8.origin[1] + z, 7) !== 7) ch++; }
  let vil = 0; for (const b of B) for (const p of b.poly) if (siteHeight(p[0], p[1], 7) !== 7) vil++;
  ok('הקרקע של בית השחקן (כולל השביל שלו) ושל הווילות השכנות לא השתנתה', !ch && !vil, `${n} נקודות, ${B.length} וילות`); }
{ let mx = 0, step = 0; for (let x = LANE.x0 - 2; x < LANE.x1 + 1; x += 0.1) { const d = Math.abs(H(x + 0.1, LANE.z) - H(x, LANE.z)); step = Math.max(step, d); mx = Math.max(mx, Math.abs(H(x + 1, LANE.z) - H(x, LANE.z))); }
  ok('הכניסה לרכב: שיפוע עד 14% ובלי מדרגה', mx < 0.14 && step < 0.03, `שיפוע ${(mx * 100).toFixed(1)}%, מדרגה ${step.toFixed(3)} מ'`);
  ok('החניה והרחבה ישרות', [[-9, -11], [8, -11], [0, -16], [-9, -21.5], [8, -21.5]].every(([x, z]) => Math.abs(H(x, z) - DECK) < 0.001)); }

// ---------- במשחק ----------
const server = await serve(DIST, 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(300000);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); }); page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&nosave&nomenu&tod=12&rq=low'); await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 300000 });
  await page.evaluate(({ SITE }) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), WD = T.api('world'); try { T.api('police').setEnabled(false); T.api('traffic').setDensity(0); } catch { /* */ }
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), keys = ['up', 'down', 'left', 'right', 'handbrake'], off = () => keys.forEach((k) => { try { T.input.release(k); } catch { /* */ } });
    const here = () => { const p = P.position(); return { x: p.x - SITE.ox, z: p.z - SITE.oz, y: p.y - SITE.base, h: p.heading, v: Math.abs(p.kmh != null ? p.kmh : (p.speed || 0) * 3.6), g: WD.heightAt(p.x, p.z) - SITE.base }; };
    // נהיגה: pts — נקודות מקומיות, dir ‎1 קדימה / ‎1- אחורה, max — קמ"ש
    window.__drive = async (pts, dir, max) => {
      let k = 0, still = 0, off0 = 9, off1 = -9, jump = 0, ly = null;
      for (let n = 0; n < 2400; n++) {
        const p = here(), t = pts[k], dx = t[0] - p.x, dz = t[1] - p.z, d = Math.hypot(dx, dz); if (d < (k === pts.length - 1 ? 1.3 : 2.2)) { k++; if (k === pts.length) break; continue; }
        const want = Math.atan2(dx, -dz), e = wrap(want - p.h - (dir < 0 ? Math.PI : 0)); off(); if (p.v < max) T.input.hold(dir > 0 ? 'up' : 'down'); if (Math.abs(e) > 0.05) T.input.hold((e > 0) === dir > 0 ? 'right' : 'left'); T.step(2);
        const q = here(); off0 = Math.min(off0, q.y - q.g); off1 = Math.max(off1, q.y - q.g); if (ly != null) jump = Math.max(jump, Math.abs(q.y - ly)); ly = q.y; still = q.v < 0.6 ? still + 1 : 0; if (still > 260) { off(); return { err: 'נתקע', k, at: q }; } if (n % 25 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      off(); T.input.hold('handbrake'); T.step(90); T.input.release('handbrake'); const q = here(); return { err: k === pts.length ? '' : 'לא הגיע', at: { x: +q.x.toFixed(2), z: +q.z.toFixed(2), y: +q.y.toFixed(2) }, low: +off0.toFixed(2), high: +off1.toFixed(2), jump: +jump.toFixed(3) };
    };
    window.__here = here;
    window.__car = (x, z, h) => { if (P.mode() !== 'drive') { const id = V.spawn('hatch', { x: SITE.ox + x, z: SITE.oz + z, heading: h }); P.enter(id); T.step(30); } V.teleport(P.vehicle(), { x: SITE.ox + x, z: SITE.oz + z, heading: h }); T.step(60); return { mode: P.mode(), id: P.vehicle() }; };
  }, { SITE });
  // רחוב העננים יורד דרומה; נכנסים שמאלה (מזרחה) אל החניה
  const c0 = await page.evaluate(() => window.__car(-18.8, -42, Math.PI + 0.1)); ok('הרכב על רחוב העננים', c0.mode === 'drive', JSON.stringify(c0));
  const r1 = await page.evaluate(() => window.__drive([[-19.4, -30], [-18.6, -23.5], [-15, -19.6], [-9, -19.2], [-3, -17.5], [3.5, -15.5]], 1, 14));
  ok('נוסעים מהכביש ונכנסים לחניה', !r1.err && Math.abs(r1.at.y - DECK) < 0.6, JSON.stringify(r1)); ok('הרכב על הקרקע לאורך כל הכניסה (לא שוקע, לא מרחף, לא קופץ)', !r1.err && r1.low > -0.35 && r1.high - r1.low < 0.5 && r1.jump < 0.2, `מעל הקרקע ${r1.low}…${r1.high}, קפיצה ${r1.jump}`);
  const r2 = await page.evaluate(() => window.__drive([[-3, -18], [-9, -19.3], [-15.5, -19.3], [-20.2, -18.9]], -1, 9)); ok('יוצאים ברוורס חזרה לכביש', !r2.err, JSON.stringify(r2));
  const r3 = await page.evaluate(async () => { const T = window.__TC3D, P = T.api('player'); window.__car(0, -14, Math.PI); T.input.hold('up'); T.step(240); T.input.release('up'); const q = window.__here(); return { z: +q.z.toFixed(2), y: +q.y.toFixed(2) }; }); ok('הרכב נעצר בקיר הבית (לא נכנס פנימה)', r3.z < -11.2 && r3.z > -14.5, JSON.stringify(r3));
  // ---------- הקירות התומכים של החצר, מהצד הנמוך: רכב מדרך הגבעה, ואחר כך ברגל ----------
  const r5 = await page.evaluate(async () => { const T = window.__TC3D, P = T.api('player'), o = []; for (const [x, z, h] of [[-8, 20.5, 0], [-1, 20.5, 0], [-19, 8, Math.PI / 2]]) { window.__car(x, z, h); T.input.hold('up'); T.step(200); T.input.release('up'); const q = window.__here(); o.push([+q.x.toFixed(2), +q.z.toFixed(2)]); } return o; });
  ok('רכב נעצר בקיר התומך', r5[0][1] > 13.2 && r5[1][1] > 13 && r5[2][0] < -13.6, JSON.stringify(r5));
  const r6 = await page.evaluate(async () => { const T = window.__TC3D, P = T.api('player'), N = T.api('home').neighbor, o = []; P.exit(); T.step(90); for (const [x, z, h] of [[-8, 14.6, 0], [-1.5, 14.6, 0], [-17, 9, Math.PI / 2], [15, 5, Math.PI * 1.5]]) { const w = N.toWorld(x, 0, z); P.teleport(w.x, w.z, h); T.step(20); T.input.hold('up'); T.step(240); T.input.release('up'); const p = P.position(), l = N.toLocal(p.x, p.z); o.push([+l.x.toFixed(2), +l.z.toFixed(2)]); } return o; });
  ok('ברגל נעצרים לפני הקיר התומך, ולא בתוכו', r6[0][1] > 12.95 && r6[1][1] > 12.75 && r6[2][0] < -13.75 && r6[3][0] > 13, JSON.stringify(r6));
  // ---------- ברגל: מהכביש, דרך החניה ומדרגות החוץ, אל הדלת ----------
  const r4 = await page.evaluate(async () => {
    const T = window.__TC3D, P = T.api('player'), H = T.api('home'), N = H.neighbor, map = N.map(), C = 0.05, O = N.info(); if (P.mode() === 'drive') { P.exit(); T.step(60); }
    const s = N.toWorld(-19.5, 0, -19.3); P.teleport(s.x, s.z, Math.PI / 2); T.step(30); let low = 9, high = -9;
    const loc = () => { const p = P.position(), l = N.toLocal(p.x, p.z); return { x: l.x, z: l.z, h: p.y - O.base, p }; }, go = async (L) => { let k = 0, still = 0, last = null; T.input.hold('up'); for (let n = 0; n < 5000; n++) { if (H.inside()) { T.input.release('up'); return ''; } const p = loc(); while (k < L.length - 1 && Math.hypot(L[k][0] - p.x, L[k][1] - p.z) < 0.2) k++; const e = L[L.length - 1]; if (Math.hypot(e[0] - p.x, e[1] - p.z) < 0.25) { T.input.release('up'); return ''; } const y = Math.atan2(L[k][0] - p.x, -(L[k][1] - p.z)); P.teleport(p.p.x, p.p.z, (y - O.rotY + 6 * Math.PI) % (2 * Math.PI), p.p.y); T.step(2); still = last && Math.hypot(last.x - p.x, last.z - p.z) < 0.004 ? still + 1 : 0; last = p; if (still > 60) { T.input.release('up'); return `נתקע ב-${p.x.toFixed(2)}, ${p.z.toFixed(2)}, ${p.h.toFixed(2)}`; } if (n % 30 === 0) await new Promise((r) => setTimeout(r, 0)); } T.input.release('up'); return 'לא הגיע בזמן'; };
    const e1 = await go([[-14, -19.3], [-8.6, -17.5], [-8.6, -15.2]]); if (e1) return { err: 'בדרך לחניה: ' + e1 }; const a = loc();
    // על מפת ההליכה: מהחניה אל מול הדלת הראשית
    const K = (i, j, h) => (i + 400) * 4000 + j + 2000 + Math.round(h / 0.7 + 3) * 5e7, i0 = Math.round(a.x / C), j0 = Math.round(a.z / C), Q = [[i0, j0, a.h, -1]], seen = new Set([K(i0, j0, a.h)]); let L = null;
    for (let q = 0; q < Q.length && !L; q++) { const [i, j, h] = Q[q]; if (Math.hypot(i * C + 9.1, j * C - 0.9) < 0.15 && h < 0.4) { L = []; for (let k = q; k >= 0; k = Q[k][3]) L.push([Q[k][0] * C, Q[k][1] * C]); L.reverse(); break; } for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const y = map.height((i + x) * C, (j + z) * C, h, 0.35, 0.35); if (y == null || map.inside((i + x) * C, (j + z) * C, y)) continue; const key = K(i + x, j + z, y); if (seen.has(key)) continue; seen.add(key); Q.push([i + x, j + z, y, q]); } }
    if (!L) return { err: 'אין מסלול מהחניה לדלת', cells: seen.size }; const e2 = await go(L); if (e2) return { err: 'במדרגות: ' + e2 }; const b = loc(); const e3 = await go([[-7.2, 0.9]]); return { err: e3, deck: +a.h.toFixed(2), yard: +b.h.toFixed(2), len: +(L.length * C).toFixed(1), inside: !!H.inside() };
  });
  ok('ברגל מהכביש: חניה → מדרגות החוץ → חצר → הדלת → בפנים', !r4.err && r4.inside && r4.deck > 2.7 && Math.abs(r4.yard) < 0.3, JSON.stringify(r4));
  ok('בלי שגיאות קונסול', !errors.length, errors.slice(0, 3).join(' | '));
} finally { await browser.close(); if (server.close) server.close(); }
const bad = results.filter((r) => !r).length; console.log(bad ? `נכשלו ${bad} מתוך ${results.length}` : `הכול עבר (${results.length} בדיקות)`); process.exit(bad ? 1 : 0);
