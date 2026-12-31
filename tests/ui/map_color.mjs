#!/usr/bin/env node
// המפה הצבעונית (r8-map): המשבצות נבנות ב-Worker, הזיכרון בתוך התקרה, אין ציור משבצות בנסיעה, המפה נפתחת מהר,
// יום/לילה, ההגדרה "כהה" מחזירה את המפה הקודמת, ומה שמתווסף לעולם מופיע לבד.
// שימוש: node tests/ui/map_color.mjs [--no-build]   (TC3D_DIST, TC3D_SHOTS)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'map_color'));
fs.mkdirSync(SHOTS, { recursive: true });
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' }); if (b.status !== 0) process.exit(1); }
const results = [], ok = (n, c, i = '') => { results.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 }, deviceScaleFactor: 1 }); // קטן בזמן ההמתנה — העולם מצויר בתוכנה
const errors = [];
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || /המפה הצבעונית/.test(m.text())) errors.push(m.text()); });
await page.goto(server.url + '?test&seed=1&tod=12&rq=low&q=low');
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
const ev = (f, a) => page.evaluate(f, a), st = () => ev(() => { __TC3D.step(1); return __TC3D.api('ui').mapTiles(); });
const until = async (c, ms = 40000) => { const t = Date.now(); let q = await st(); while (!c(q) && Date.now() - t < ms) { await page.waitForTimeout(8); q = await st(); } return q; };
// הצבע במפה הפתוחה: חציון של ריבוע 41×41 פיקסלים סביב הנקודה (סמל, עץ או שם בודד לא קובעים)
const pix = (x, z) => ev(([x, z]) => { const c = document.querySelector('.tcui .fullmap > canvas'); __TC3D.api('ui').mapView(x, z, 0.6); __TC3D.step(1); const d = c.getContext('2d').getImageData(c.width / 2 - 20, c.height / 2 - 20, 41, 41).data; return [0, 1, 2].map((k) => { const a = []; for (let i = k; i < d.length; i += 4) a.push(d[i]); return a.sort((p, q) => p - q)[a.length >> 1]; }); }, [x, z]);

ok('ברירת המחדל — צבעונית', await ev(() => __TC3D.settings.get('mapStyle')) === 'color');
let q = await until((s) => s && s.usable && s.blobs >= 40);
ok('כל המפה מוכנה ברקע, בלי שנגענו במפה', q && q.usable && q.blobs >= 40 && !q.errors, JSON.stringify(q));
ok('כל הדמויות של המקומות המפורסמים, של היום', (q = await until((s) => s.sprites >= 14)).sprites >= 14, q.sprites); // של הלילה מצוירות אחרונות, או כשמחשיך

// נסיעה: אף משבצת חדשה לא מצוירת
const drive = await ev(() => {
  const T = __TC3D, V = T.api('vehicles'), P = T.api('player'), f = [0.0583, 0.9983], h = Math.atan2(f[0], -f[1]);
  const id = V.spawn('sedan', { x: 2105.8 + f[0] * 12 - f[1] * 2.6, z: 1755.4 + f[1] * 12 + f[0] * 2.6, heading: h }, { driver: 'none' });
  P.enter(id); for (let i = 0; i < 60 && (P.vehicle() !== id || P.mode() !== 'drive'); i++) T.step(5);
  T.input.hold('up'); for (let i = 0; i < 70; i++) T.step(1);
  return { a: T.api('ui').mapTiles().made, kmh: P.position().kmh };
});
await page.waitForTimeout(700); // מה שכבר נשלח — נגמר
const d2 = await ev(async () => { const T = __TC3D, u = T.api('ui'); T.step(1); const a = u.mapTiles().made; for (let i = 0; i < 120; i++) { T.step(1); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 15)); } T.input.release('up'); return { a, b: u.mapTiles().made, kmh: Math.round(T.api('player').position().kmh), hud: T.state().ui.perf }; });
ok('בנסיעה לא מצוירת אף משבצת', d2.a === d2.b && d2.kmh > 15, JSON.stringify({ ...drive, ...d2 }));
ok('העיגול: ציור הבסיס בפריים עד 2 מ"ש', d2.hud.off < 2, JSON.stringify(d2.hud));

// פתיחה: מעבד חלש (האטה פי 4)
await page.setViewportSize({ width: 1366, height: 768 });
await until((s) => s, 10);
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
const open = await ev(() => { const t0 = performance.now(); __TC3D.api('ui').openMap(); const a = performance.now() - t0; __TC3D.step(1); const s = __TC3D.api('ui').mapTiles(); return { open: Math.round(a), draw: s.drawMs, miss: s.miss }; });
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
ok('המפה נפתחת עד 0.3 שנייה במעבד איטי פי 4', open.open + open.draw < 300, JSON.stringify(open));
q = await until((s) => s.miss === 0);
ok('כל המשבצות של המסך הגיעו', q.miss === 0);
for (const [x, z, s] of [[2000, 2000, 0.17], [2100, 1750, 0.75], [1420, 2150, 1.7], [2150, 1880, 3.2], [900, 1300, 1.1], [3400, 600, 2.2]]) { await ev((v) => __TC3D.api('ui').mapView(...v), [x, z, s]); q = await until((r) => r.miss === 0); if (q.miss) break; }
ok('שש תצוגות, שלוש רמות זום — מלאות', q.miss === 0, q.miss);
ok('זיכרון המשבצות עד 12 מ"ב', q.peakMb <= 12, q.peakMb + ' מ"ב');

// הצבעים: ים כחול, דשא ירוק, נהר
const sea = await pix(150, 2900), grass = await pix(1280, 640), river = await pix(2300, 2230);
ok('הים כחול, הדשא ירוק', sea[2] > sea[0] + 60 && grass[1] > grass[2] + 40, JSON.stringify({ sea, grass, river }));
await page.screenshot({ path: path.join(SHOTS, 'day.png') });

// עסק בבעלות השחקן: כוכב משלו, כבר בזום בינוני, ולא בתוך "N חנויות"
const own = await ev(() => {
  const T = __TC3D, U = T.api('ui'), E = T.api('economy'), b = U.places().find((p) => p.src === 'shop'); T.step(1);
  E.add(9e7, 'test'); let id = null; for (const x of E.businesses()) if (E.buyBusiness(x.id)) { id = x.id; break; }
  U.closeMap(); U.openMap(); const m = U.places().filter((p) => p.mine && p.src !== 'special');
  if (m[0]) U.mapView(m[0].x, m[0].z, 0.6); T.step(1); return { id, mine: m.length, shown: U.mapTiles().owned, b: !!b };
});
ok('עסק שלך מסומן במפה בזום בינוני', own.id && own.mine > 0 && own.shown > 0, JSON.stringify(own));

// ההגדרה "כהה" — המפה הקודמת, בלי משבצות
await ev(() => __TC3D.settings.set('mapStyle', 'dark')); await st(); await st();
const dark = await pix(1280, 640), sd = await st();
ok('"כהה" — המפה הכהה של קודם', dark[0] < 60 && dark[1] < 70 && !sd.color, JSON.stringify(dark));
await ev(() => __TC3D.settings.set('mapStyle', 'color')); await st(); await until((r) => r.miss === 0);
const back = await pix(1280, 640);
ok('חזרה ל"צבעונית" מיד', back[1] > 110, JSON.stringify(back));

// לילה
await ev(() => __TC3D.setTime(22)); q = await until((r) => r.night && r.usable && r.miss === 0);
const nt = await pix(1280, 640);
q = await until((r) => r.sprites >= 28); ok('וגם הדמויות של הלילה', q.sprites >= 28, q.sprites);
ok('בלילה — גוון ערב, לא מסנוור', q.night && nt[0] + nt[1] + nt[2] < back[0] + back[1] + back[2] - 150, JSON.stringify(nt));
await page.screenshot({ path: path.join(SHOTS, 'night.png') });
ok('בלי שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close?.();
console.log(`${results.filter(Boolean).length}/${results.length}`);
process.exit(results.every(Boolean) ? 0 : 1);
