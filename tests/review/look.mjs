#!/usr/bin/env node
// סיור הצילום הקבוע של מבקר המראה (מכונה 71): אותה מצלמה, אותה שעה ואותו מזג אוויר בכל ריצה, כדי להשוות גרסה מול גרסה.
// צילום:   node tests/review/look.mjs --dist <בנייה> --out <תיקייה> [--set out,play,close,in] [--q low|medium|high] [--only regex] [--shard 0/2]
// גיליון:  node tests/review/look.mjs --sheet <תיקיית לפני> <תיקיית אחרי> --out <תיקייה> [--only regex]   (זוגות "לפני | אחרי", עד 250KB)
//   out — רחוב, הולך רגל ואוויר, במצלמה קבועה · play — מצלמת המשחק עצמה (נוהג והולך) · close — דמויות ורכבים מקרוב
//   eye — מגובה עין: אנשים מ-1–4 מ', רגליים וגלגלים על כל סוג משטח, והחניה לצד המדרכה (‎--tod 12 או 22)
//   in — כל מקום עם פנים: הולכים אל הדלת, נכנסים, מצלמים מהכניסה ומהאמצע, ויוצאים בהליכה. ‏report_in.json: איפה נכנסים ואיפה לא.
// המסך: 1366×768, כמו אצל הבעלים. התנועה והאנשים מופיעים כמו במשחק, ולכן הם לא זהים בין צילום לצילום.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const av = process.argv.slice(2), arg = (k, d) => (av.includes('--' + k) ? av[av.indexOf('--' + k) + 1] : d);
const DIST = path.resolve(process.env.TC3D_DIST || arg('dist', 'dist')), OUT = path.resolve(arg('out', '/tmp/look')), Q = arg('q', 'low');
const SETS = arg('set', 'out,play,close,in').split(','), ONLY = arg('only') ? new RegExp(arg('only')) : null, [SI, SN] = arg('shard', '0/1').split('/').map(Number);
const W = 1366, H = 768, ARGS = ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];
fs.mkdirSync(OUT, { recursive: true });

if (av.includes('--sheet')) { // זוגות לפני | אחרי
  const [a, b] = [av[av.indexOf('--sheet') + 1], av[av.indexOf('--sheet') + 2]], br = await chromium.launch({ args: ARGS }), p = await br.newPage({ viewport: { width: 1640, height: 484 } });
  for (const f of fs.readdirSync(b).filter((f) => /\.jpg$/.test(f) && (!ONLY || ONLY.test(f)))) {
    const im = (d) => (fs.existsSync(path.join(d, f)) ? `<img src="data:image/jpeg;base64,${fs.readFileSync(path.join(d, f)).toString('base64')}">` : '<div class="no">לא היה קיים</div>');
    await p.setContent(`<style>body{margin:0;background:#14181d;color:#fff;font:600 17px Arial;direction:ltr;display:flex;gap:4px}figure{margin:0;width:818px}img,.no{width:818px;height:460px;display:block}.no{display:grid;place-items:center;background:#333}figcaption{height:24px;direction:rtl;text-align:center}</style><figure>${im(a)}<figcaption>לפני</figcaption></figure><figure>${im(b)}<figcaption>אחרי</figcaption></figure>`);
    let q = 84, buf; do { buf = await p.screenshot({ type: 'jpeg', quality: q }); q -= 6; } while (buf.length > 250000 && q > 40);
    fs.writeFileSync(path.join(OUT, f), buf);
  }
  await br.close(); process.exit(0);
}

const DAY = 12, SUN = 18.4, NIGHT = 22, at = (tod, wx) => ({ tod, wx });
// [שם, [x, y, z, lx, ly, lz], fov, שעות]. y מעל הקרקע (‏abs — מעל הים). שעה 'r' — גשם ביום
const OUTDOOR = [
  ['center_street', [2004, 1.7, 1690, 2016, 24, 1830], 66, [DAY, SUN, NIGHT, 'r']],
  ['city_square', [1985, 2.2, 1712, 1935, 18, 1741], 66, [DAY, NIGHT]],
  ['downtown_air', [2150, 120, 1900, 1990, 20, 1700], 55, [DAY, NIGHT]],
  ['hood_street', [2105, 1.7, 2290, 2185, 6, 2290], 66, [DAY, NIGHT, 'r']],
  ['hood_houses', [1587, 2, 2569, 1612, 4.5, 2622], 64, [DAY]],
  ['hood_air', [2160, 70, 2380, 2060, 0, 2260], 55, [16]],
  ['apartments', [2912, 2, 1692, 2856, 11, 1690], 66, [DAY, SUN]],
  ['oldtown', [1300, 1.7, 1955, 1355, 7, 1928], 62, [DAY, NIGHT]],
  ['market_square', [1330, 1.8, 1838, 1370, 5, 1816], 66, [DAY]],
  ['promenade', [915, 2, 1560, 960, 16, 1400], 62, [DAY, SUN, NIGHT]],
  ['beach', [880, 2, 1560, 850, 1, 1420], 64, [DAY]],
  ['sail_hotel', [902, 3, 1712, 780, 60, 1700], 62, [DAY, NIGHT]],
  ['marina', [1000, 6, 1240, 890, 1, 1120], 62, [DAY]],
  ['city_park', [2640, 1.7, 1560, 2710, 5, 1700], 64, [DAY]],
  ['north_park', [1600, 1.7, 640, 1690, 6, 740], 64, [DAY]],
  ['river_park', [3560, 6, 1830, 3640, 2, 1870], 60, [DAY]],
  ['port_street', [1395, 5, 2801, 1500, 7, 2806], 64, [DAY]],
  ['port_air', [1310, 30, 2720, 1150, 10, 2820], 58, [DAY, NIGHT]],
  ['tower_bridge', [1060, 14, 2700, 965, 26, 2860], 60, [DAY, NIGHT]],
  ['cable_bridge', [1330, 12, 2260, 1240, 30, 2340], 62, [DAY, SUN]],
  ['airport_front', [1850, 2, 3305, 1905, 9, 3353], 66, [DAY]],
  ['airport_apron', [1780, 5, 3520, 1910, 8, 3430], 62, [DAY, NIGHT]],
  ['hills_villas', [3173, 2.2, 788, 3222, 5, 815], 64, [DAY]],
  ['hills_view', [3427, 30, 572, 1961, 30, 1721], 36, [DAY, NIGHT]],
  ['fortress', [3440, 45, 520, 3530, 28, 372], 62, [DAY, SUN]],
  ['fortress_in', [3500, 'abs212', 400, 3560, 'abs214', 350], 66, [DAY]],
  ['palm_air', [760, 'abs230', 1500, 340, 'abs0', 1250], 58, [DAY, SUN]],
  ['palm_trunk', [394.8, 'abs5.5', 1014.8, 347.3, 'abs9', 1211.3], 66, [DAY, NIGHT]],
  ['palm_villas', [471.5, 'abs9', 1145.4, 486.6, 'abs4', 1171], 60, [DAY]],
  ['palm_hotel', [356.7, 'abs14', 1458.5, 271.2, 'abs18', 1573.4], 60, [DAY]],
  ['red_bridge', [471, 'abs25', 644.6, 417.3, 'abs34', 878.5], 66, [DAY, NIGHT]],
  ['red_bridge_shore', [640, 'abs7', 520, 460, 'abs30', 700], 60, [SUN]],
  ['synagogue', [1776.1, 'abs9', 1158.7, 1780.9, 'abs27', 1087.3], 68, [DAY, SUN, NIGHT]],
  ['synagogue_air', [1880.5, 'abs68', 1161.5, 1779.3, 'abs20', 1061.4], 52, [15]],
  ['garage_front', [1424, 2, 2172, 1413, 3.5, 2188], 66, [DAY]],
  ['hospital', [2640, 2, 1235, 2650, 10, 1285], 66, [DAY, NIGHT]],
  ['police_hq', [2370, 2, 1850, 2415, 9, 1866], 66, [DAY]],
  ['fire_station', [1521, 2, 1541, 1540, 4, 1558], 66, [DAY]],
  ['mall_front', [2262, 2, 1110, 2264, 8, 1150], 66, [DAY]],
  ['museum', [2672, 2.5, 1485, 2700, 10, 1532], 66, [DAY]],
  ['city_hall', [1912, 2, 1700, 1862, 13, 1706], 66, [DAY]],
  ['radio_station', [1752, 2, 1362, 1744, 10, 1328], 66, [DAY]],
  ['expo', [3322, 3, 3360, 3240, 10, 3440], 66, [DAY]],
  ['gas_station', [1200, 2, 1325, 1175, 3, 1300], 66, [DAY]],
  ['skytower', [2162, 2, 1775, 2162, 90, 1850], 78, [DAY, NIGHT]],
  ['lighthouse', [262, 4, 2085, 207, 18, 2050], 60, [DAY, NIGHT]],
  ['countryside', [3000, 3, 2300, 3120, 6, 2380], 64, [DAY]],
];
// צילום חד־פעמי: ‎--cam '["שם",[x,y,z,lx,ly,lz],fov,[12]]' (אפשר כמה, במערך של מערכים)
if (arg('cam')) { const c = JSON.parse(arg('cam')); OUTDOOR.splice(0, 1e9, ...(Array.isArray(c[0]) ? c : [c])); }
// מצלמת המשחק: [שם, מצב, x, z, כיוון (רד', 0 = צפון), שעות]
const PLAY = [
  ['drive_center', 'drive', 2008, 1700, Math.PI, [DAY, NIGHT]], ['drive_hood', 'drive', 2105, 2290, Math.PI / 2, [DAY]], ['drive_promenade', 'drive', 945, 1560, 0, [DAY, SUN]],
  ['walk_center', 'foot', 1985, 1712, -Math.PI / 2, [DAY]], ['walk_oldtown', 'foot', 1300, 1955, 1.1, [DAY]], ['walk_shops', 'foot', 2016, 1700, Math.PI, [DAY, NIGHT]],
];
const CARS = ['hatch', 'sedan', 'suv', 'sport', 'taxi', 'police', 'bus', 'truck', 'tow', 'ambulance', 'firetruck', 'minivan'];
const todName = (t) => (t === 'r' ? 'rain' : t < 17 ? 'day' : t < 19.5 ? 'sunset' : 'night');

const server = await serve(DIST, 0), browser = await chromium.launch({ args: ARGS }), page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.setDefaultTimeout(240000); const errs = [];
page.on('pageerror', (e) => errs.push('pageerror ' + e.message + ' ' + String(e.stack).split('\n').slice(1, 4).join(' | '))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await page.goto(`${server.url}?test&nosave&nomenu&quality=${Q}&rq=${Q}&tod=${DAY}&weather=clear`);
await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''));
await page.evaluate(() => {
  const T = window.__TC3D, P = T.api('player'), nap = (ms) => new Promise((r) => setTimeout(r, ms)); try { T.api('police').setEnabled(false); } catch { /* */ }
  const st = document.createElement('style'); st.textContent = 'body.shot #app > *:not(#game){visibility:hidden!important}'; document.head.appendChild(st); document.body.classList.add('shot');
  const L = (window.__L = { nap, last: null });
  L.foot = async () => { for (let i = 0; i < 30 && P.mode() !== 'foot'; i++) { P.exit(); T.step(10); } return P.mode(); };
  L.time = (t) => { if (L.last === t) return; L.last = t; const R = T.api('render'); R.setWeather(t === 'r' ? 'rain' : 'clear', 0); T.setTime(t === 'r' ? 12 : t); };
  L.settle = async (n = 36, k = 2) => { for (let i = 0; i < n; i++) { T.step(k); await nap(25); } };
  L.cam = async (c, fov, keep) => { const W = T.api('world'), y = (v, x, z) => (typeof v === 'string' ? +v.slice(3) : (Math.max(0, W.heightAt(x, z) || 0) + v)), [x, a, z, lx, b, lz] = c, d = Math.hypot(lx - x, lz - z) || 1;
    if (!keep) P.teleport(x - (lx - x) / d * 28, z - (lz - z) / d * 28, Math.atan2(lx - x, -(lz - z))); // השחקן מאחורי המצלמה
    T.api('render').setCameraOverride({ x, y: y(a, x, z), z, lx, ly: y(b, lx, lz), lz, fov }); };
});
// הציור בענן איטי: מתייצבים במסך זעיר, ורק לצילום עצמו עוברים למסך המלא
const small = () => page.setViewportSize({ width: 342, height: 192 });
const snap = async (name) => { await page.setViewportSize({ width: W, height: H }); await page.evaluate(async () => { for (let i = 0; i < 3; i++) { window.__TC3D.step(1); await window.__L.nap(40); } }); let q = 86, b; do { b = await page.screenshot({ type: 'jpeg', quality: q }); q -= 8; } while (b.length > 400000 && q > 50); fs.writeFileSync(path.join(OUT, name + '.jpg'), b); await small(); console.log('📷', name, ((Date.now() - T00) / 1000).toFixed(0) + ' שנ׳'); };
const T00 = Date.now(); await small();
let k = 0; const mine = (n) => (!ONLY || ONLY.test(n)) && k++ % SN === SI;

if (SETS.includes('out')) {
  const jobs = OUTDOOR.flatMap(([n, c, f, ts]) => ts.map((t) => ({ n: `${n}_${todName(t)}`, c, f, t }))).filter((j) => mine(j.n)).sort((a, b) => String(a.t).localeCompare(String(b.t)));
  for (const j of jobs) { await page.evaluate(async (j) => { const L = window.__L; L.time(j.t); await L.cam(j.c, j.f); await L.settle(j.t === 'r' ? 60 : 36); }, j); await snap(j.n); }
  await page.evaluate(() => window.__TC3D.api('render').setCameraOverride(null));
}
if (SETS.includes('play')) for (const [n, mode, x, z, h, ts] of PLAY) for (const t of ts) {
  const name = `play_${n}_${todName(t)}`; if (!mine(name)) continue;
  await page.evaluate(async ({ mode, x, z, h, t }) => { const T = window.__TC3D, P = T.api('player'), L = window.__L; L.time(t); T.api('render').setCameraOverride(null);
    if (mode === 'foot') { await L.foot(); P.teleport(x, z, h); await L.settle(20); T.input.hold('up'); await L.settle(8); T.input.release('up'); await L.settle(10); } else {
      const V = T.api('vehicles'), r = T.api('world').nearestRoad(x, z) || { x, z }; let v = P.vehicle(); if (!v) { v = V.spawn('sedan', { x, z, heading: h }, { driver: 'none' }); P.teleport(x + 2, z, h); P.enter && P.enter(v); T.step(60); } P.teleport(Number.isFinite(r.x) ? r.x : x, Number.isFinite(r.z) ? r.z : z, h); await L.settle(20); T.input.hold('up'); await L.settle(14); T.input.release('up'); } }, { mode, x, z, h, t });
  await snap(name);
}
if (SETS.includes('close')) {
  const spot = [1982, 1741]; // כיכר העיר: רחבה ישרה
  await page.evaluate(async () => { const L = window.__L; L.time(12); await L.foot(); });
  if (mine('people_yosef')) { await page.evaluate(async ([x, z]) => { const T = window.__TC3D, L = window.__L; T.api('player').teleport(x, z, Math.PI); await L.cam([x + 0.5, 1.6, z + 2.6, x, 1.05, z], 45, 1); await L.settle(20); }, spot); await snap('people_yosef');
    await page.evaluate(async ([x, z]) => { const L = window.__L; await L.cam([x + 0.25, 1.7, z + 0.95, x, 1.6, z], 42, 1); await L.settle(8); }, spot); await snap('people_yosef_face'); }
  const ids = await page.evaluate(async () => (await (await fetch('data/story/npc_looks.json').catch(() => null))?.json?.().catch(() => null)) || null).then((j) => (j ? Object.keys(j.characters || j).filter((q) => !/^(_|version|note)/.test(q)) : ['zeev', 'mordechai', 'shuki', 'shmuel', 'shabtai', 'gideon', 'nachum', 'alon', 'mayor', 'yoni']));
  for (let i = 0; i < ids.length; i += 4) { const g = ids.slice(i, i + 4), name = 'people_story_' + (i / 4 + 1); if (!mine(name)) continue;
    const r = await page.evaluate(async ([g, x, z]) => { const T = window.__TC3D, N = T.api('npc'), L = window.__L, o = []; T.api('player').teleport(x, z + 9, 0); T.step(5); g.forEach((id, i) => { try { o.push(id + ':' + !!N.spawn(id, { x: x + (i - (g.length - 1) / 2) * 1.05, z, heading: Math.PI })); } catch (e) { o.push(id + ':' + e.message); } }); await L.cam([x, 1.6, z + 3.4, x, 1.1, z], 48, 1); await L.settle(20); return o; }, [g, ...spot]); console.log(r.join(' ')); await snap(name);
    await page.evaluate((g) => g.forEach((id) => { try { window.__TC3D.api('npc').despawn(id); } catch { /* */ } }), g); }
  for (const c of CARS) { if (!mine('car_' + c)) continue;
    const big = /bus|truck|firetruck|tow/.test(c) ? 1.6 : 1;
    await page.evaluate(async ([c, x, z, big]) => { const T = window.__TC3D, V = T.api('vehicles'), L = window.__L; T.api('player').teleport(x + 2, z + 8 * big, 0); /* קרוב: רמת הפירוט של הרכב נקבעת לפי המרחק מהשחקן */ T.step(5); try { window.__v && V.despawn(window.__v); } catch { /* */ } window.__v = V.spawn(c, { x, z, heading: 0.9 }, { driver: 'none' }); await L.cam([x + 1.2 * big, 1.5 * big, z + 6.6 * big, x, 0.8 * big, z], 46, 1); await L.settle(16); }, [c, ...spot, big]); await snap('car_' + c); }
  await page.evaluate(() => { window.__TC3D.api('render').setCameraOverride(null); try { window.__TC3D.api('vehicles').despawn(window.__v); } catch { /* */ } });
}
if (SETS.includes('eye')) { // מגובה עין, במצלמה האמיתית (cameraCut — היא שקובעת גם את רמת הפירוט): אנשים, רגליים וגלגלים על כל משטח, חניה
  await page.evaluate(async () => { const T = window.__TC3D, P = T.api('player'), L = window.__L, W = T.api('world'); await L.foot(); T.api('peds').setDensity(2.5);
    L.g = (x, z) => { const a = W.raycastGround ? W.raycastGround(x, z) : NaN; return Number.isFinite(a) ? a : W.heightAt(x, z) || 0; };
    L.eye = (x, y, z, lx, ly, lz, fov) => P.cameraCut({ x, y, z, lx, ly, lz, fov, duration: 1e9, then: 'hold' });
    L.to = async (x, z, t) => { L.time(t); P.cameraCut(null, { jump: true }); P.teleport(x, z, 0); await L.settle(110, 6); };
    L.ped = async (st, dist, skip = 0, max = 60) => { const p0 = P.position(), l = T.api('peds').near(p0.x, p0.z, max).filter((a) => a.state === st).sort((a, b) => Math.hypot(a.x - p0.x, a.z - p0.z) - Math.hypot(b.x - p0.x, b.z - p0.z)), a = l[skip]; if (!a) return null;
      for (let i = 0; i < 6; i++) { const q = T.api('peds').get(a.id) || a, h = q.yaw, y = q.y, f = [Math.sin(h), -Math.cos(h)], sd = 0.35; const c = [q.x + (f[0] - f[1] * sd) * dist, q.z + (f[1] + f[0] * sd) * dist], c2 = [q.x - (f[0] - f[1] * sd) * dist, q.z - (f[1] + f[0] * sd) * dist], b = st === 'sit' || i < 9 ? c : c2; L.eye(b[0], y + 1.55, b[1], q.x, y + (dist < 1.6 ? 1.45 : st === 'sit' ? 0.75 : 0.95), q.z, dist < 1.6 ? 50 : 56); T.step(1); await L.nap(40); } return { id: a.id, kind: a.kind, n: l.length }; }; });
  // ‎--eyes '[["שם",x,y,z,lx,ly,lz,fov]]' — y מעל הקרקע; השחקן עומד 12 מ' מאחור
  const EYES = JSON.parse(arg('eyes', '[]'));
  const T1 = +arg('tod', 12), tn = todName(T1), eye = async (n, fn, a) => { const name = `eye_${n}_${tn}`; if (ONLY && !ONLY.test(name)) return; const r = await page.evaluate(fn, a); if (r) { await snap(name); if (r !== true) console.log('  ', JSON.stringify(r)); } else console.log('✗ אין', name); };
  for (const e of EYES) await eye(e[0], async ([[, x, y, z, lx, ly, lz, fov = 60], t]) => { const T = window.__TC3D, P = T.api('player'), L = window.__L, d = Math.hypot(lx - x, lz - z) || 1; L.time(t); P.cameraCut(null, { jump: true }); P.teleport(x - (lx - x) / d * 12, z - (lz - z) / d * 12, 0); await L.settle(70, 3); L.eye(x, L.g(x, z) + y, z, lx, L.g(lx, lz) + ly, lz, fov); await L.settle(16); return true; }, [e, T1]);
  if (!EYES.length && (!ONLY || /people/.test(arg('only')))) { await page.evaluate((t) => window.__L.to(1990, 1748, t), T1);
    await eye('people_1m', () => window.__L.ped('plaza', 1.3)); await eye('people_2m', () => window.__L.ped('walk', 2.2)); await eye('people_4m', () => window.__L.ped('walk', 4, 1)); await eye('people_sit', () => window.__L.ped('sit', 2.6, 0, 150)); await eye('people_wait', () => window.__L.ped('wait', 3.2, 0, 200));
    await eye('people_far', async () => { const T = window.__TC3D, L = window.__L, p = T.api('player').position(), y = L.g(p.x, p.z); T.api('player').teleport(p.x, p.z + 12, 0); L.eye(p.x, y + 1.65, p.z, p.x - 25, y + 1.2, p.z - 14, 40); await L.settle(10); return true; }); }
  const SURF = [['sidewalk', 2016, 1712], ['plaza', 1982, 1741], ['parkpath', 1640, 690], ['grass', 1660, 720], ['pier', 900, 1050], ['terminal', 1900, 3369], ['garage_yard', 1424, 2181], ['port_yard', 1250, 2800], ['lot', 3160, 3640], ['slope', 3420, 590], ['corner', 0, 0], ['platform', 0, 0]];
  if (!EYES.length) for (const [n, x, z] of SURF) await eye('floor_' + n, async ([n, x, z, t]) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), L = window.__L, D = T.api('world').data(); let y;
if (n === 'corner') { const c = (T.api('peds').crossings(2004, 1760, 250) || [])[0]; if (!c) return null; const a = c.cA || [c.x, c.z]; x = a.x ?? a[0]; z = a.z ?? a[1]; }
    if (n === 'platform') { const s = (D.rail.stations || [])[0]; x = s.x + 3; z = s.z; y = s.y + 1.2; }
    L.time(t); P.cameraCut(null, { jump: true }); P.teleport(x, z, 0.6, y); await L.settle(40, 3); const p = P.position(); let v = null; if (!['platform', 'corner', 'pier', 'terminal'].includes(n)) { v = V.spawn('sedan', { x: p.x + 3.1, z: p.z - 1.6, heading: 1.4 }, { driver: 'none' }); await L.settle(30, 2); }
    L.eye(p.x + 1.1, p.y + 0.8, p.z + 3.4, p.x + 1.5, p.y + 0.35, p.z, 58); await L.settle(14); const r = { x: +p.x.toFixed(1), z: +p.z.toFixed(1), y: +p.y.toFixed(2) }; if (v) L.kill = v; return r; }, [n, x, z, T1]).then(() => page.evaluate(() => { try { window.__L.kill && window.__TC3D.api('vehicles').despawn(window.__L.kill); window.__L.kill = null; } catch { /* */ } }));
  if (!EYES.length) for (const [n, x, z] of [['center', 2004, 1690], ['hood', 2105, 2290], ['promenade', 930, 1500]]) await eye('parking_' + n, async ([x, z, t]) => { const T = window.__TC3D, L = window.__L, l = T.api('city').parkedSlots().map((s) => ({ ...s, n: 0 })).filter((s) => Math.hypot(s.x - x, s.z - z) < 400); if (!l.length) return null;
    for (const a of l) a.n = l.filter((b) => Math.hypot(a.x - b.x, a.z - b.z) < 32).length - Math.hypot(a.x - x, a.z - z) / 80; l.sort((a, b) => b.n - a.n); const s = l[0], m = l.filter((b) => Math.hypot(s.x - b.x, s.z - b.z) < 32).sort((a, b) => Math.hypot(b.x - s.x, b.z - s.z) - Math.hypot(a.x - s.x, a.z - s.z))[0];
    const d = Math.hypot(m.x - s.x, m.z - s.z) || 1, u = [(m.x - s.x) / d, (m.z - s.z) / d]; L.time(t); T.api('player').cameraCut(null, { jump: true }); T.api('player').teleport(s.x - u[0] * 14, s.z - u[1] * 14, 0); await L.settle(50, 2); const c = [s.x - u[0] * 8 - u[1] * 3.6, s.z - u[1] * 8 + u[0] * 3.6], y = L.g(c[0], c[1]); L.eye(c[0], y + 1.9, c[1], s.x + u[0] * 6, y + 0.6, s.z + u[1] * 6, 58); await L.settle(14); return { x: Math.round(s.x), z: Math.round(s.z), n: Math.round(s.n) }; }, [x, z, T1]);
}
if (SETS.includes('in')) {
  const report = {};
  await page.evaluate(async () => {
    const T = window.__TC3D, P = T.api('player'), C = T.api('city'), L = window.__L, f = (o) => (typeof o === 'function' ? o() : o); await L.foot(); L.time(12); T.api('render').setCameraOverride(null); try { T.api('traffic').setDensity(0); } catch { /* */ }
    const H = T.api('home'), G = () => T.api('growth').interior(), tm = () => f(C.terminal), sk = () => f(C.skytower), D = (x, z, h) => ({ x, z, heading: h }), A = (window.__IN = {});
    const safe = (fn, d) => { try { const r = fn(); return r === undefined ? d : r; } catch { return d; } };
    const rooms = safe(() => C.rooms(), null), ins = safe(() => C.inside(), null);
    if (rooms) for (const p of rooms.places()) for (const d of p.doors) if (!d.hidden) A[p.id + (d.id === 'main' ? '' : '_' + d.id)] = { door: () => D(d.sill[0], d.sill[1], d.heading), inside: () => rooms.inside(), exit: () => rooms.exit(), info: () => rooms.stats(),
      views: () => rooms.plan().flatMap((s) => s.rooms.map((r) => [r.id, () => { const w = rooms.R().walker, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2; let b = null; for (const [ax, az] of [[r.x0 + 1.2, r.z1 - 1.2], [r.x1 - 1.2, r.z1 - 1.2], [r.x0 + 1.2, r.z0 + 1.2], [r.x1 - 1.2, r.z0 + 1.2]]) for (let k = 0; k < 5 && !b; k++) { const x = ax + ((cx - ax) * k) / 5, z = az + ((cz - az) * k) / 5; if (!w.blocked(x, z, s.i, 0.3)) b = [x, z]; } b = b || [cx, cz]; rooms.walkTo(b[0], b[1], Math.atan2(cx - b[0], -(cz - b[1])), s.i, 0); }])) };
    if (ins && ins.doors) { const seen = new Set(), kinds = new Set(ins.kinds()); for (const d of ins.doors()) { const b = d.brand; if (!kinds.has(b) || seen.has(b)) continue; seen.add(b); A['shop_' + b] = { door: () => D(d.x, d.z, Math.atan2(-d.nx, d.nz)), inside: () => ins.inside(), exit: () => ins.exit(), info: () => ins.stats(), views: () => ins.views().slice(0, 2).map((w, i) => ['mid' + i, () => ins.walkTo(w.x, w.z, w.yaw, w.pitch || 0)]) }; } }
    const m = safe(() => C.mall(), null); if (m) A.mall = { door: () => { const d = (m.door && m.door()) || m.info?.().door; let h = d.heading; if (!Number.isFinite(h)) { const q = { x: 2264.6, z: 1215 }; h = Math.atan2(q.x - d.x, -(q.z - d.z)); } return D(d.x, d.z, h); }, inside: () => m.inside(), force: () => m.enter(), exit: () => m.exit(), views: () => [['atrium', 0, 3.2, Math.PI], ['street', -2, 32, -1.57], ['food', 0, 40, Math.PI], ['super', 50, 30, 1.57], ['dept', -50, 32, -1.57]].map(([n, x, z, y]) => [n, () => m.walkTo(x, z, y, 0.02, 0)]) };
    if (safe(tm, null)) A.terminal = { door: () => ({ ...tm().door(), heading: Math.PI }), inside: () => tm().inside(), force: () => tm().enter(), exit: () => tm().exit(), views: () => [['checkin', 0, 6, Math.PI, 0], ['hall', 0, 30, 1.57, 0], ['gates', 0, 42, Math.PI, 0], ['belts', 60.5, 43.3, 1.57, 1], ['arrivals', 104, 30, -1.57, 1]].map(([n, x, z, y, l]) => [n, () => tm().walkTo(x, z, y, -0.05, l)]) };
    if (safe(sk, null)) A.skytower = { door: () => { const d = sk().door(); return D(d.x, d.z, sk().info().heading); }, inside: () => !!sk().in(), force: () => sk().enter('lobby'), exit: () => sk().exit(), views: () => { const c = sk().in(); return c.actions().slice(0, 3).map((a) => [a.id, () => c.walkTo(a.x * 0.62, a.z * 0.62, Math.atan2(a.x, -a.z))]); } };
    for (const [n, st, pl] of [['garage1', 1, 'old'], ['garage2', 2, 'old'], ['garage3', 3, 'branch'], ['garage4', 4, 'compound'], ['garage5', 5, 'compound'], ['garage5s', 5, 'showroom']]) A[n] = { pre: async () => { T.api('growth').setStage(st); T.step(10); for (let i = 0; i < 50; i++) { T.step(2); await L.nap(40); const s = T.api('growth').site(); if (s && (s.parts || st === 1)) break; } }, door: () => { const p = G().places().find((q) => q.id === pl); return p.door || p; }, inside: () => G().inside(), force: () => G().enter(pl), exit: () => G().exit(), views: () => [['mid', () => G().walkTo(pl === 'old' ? -4.2 : 0, pl === 'old' ? 6 : 9, Math.PI, -0.05)], ['left', () => G().walkTo(pl === 'old' ? -4.2 : 0, pl === 'old' ? 8 : 9, 1.57, -0.05)], ['right', () => G().walkTo(pl === 'old' ? 1.2 : 0, pl === 'old' ? 6 : 9, -1.57, -0.05)]] };
    for (const n of [1, 4, 8]) A['home' + n] = { pre: async () => { H.setLevels(n, n); T.step(10); await L.nap(400); }, door: () => ({ ...H.info().door, heading: 0 }), inside: () => !!H.inside() && !!H.walker(), force: () => H.enter(), exit: () => H.exit(), views: () => { const I = H.interior ? H.interior() : null, w = H.walker(), out = [], seen = new Set(); for (const a of (I && I.actions) || []) { if (a.act === 'exit' || /stair/.test(a.k) || seen.has(a.k) || out.length > 4) continue; seen.add(a.k); let p = null; for (const d of [2.4, 1.8, 1.3]) for (let k = 0; k < 8 && !p; k++) { const an = k * Math.PI / 4, x = a.x - Math.sin(an) * d, z = a.z + Math.cos(an) * d; if (w.free && w.free(x, z, a.f)) p = [x, z, an]; } if (p) out.push([a.k, () => H.walkTo(p[0], p[1], p[2], a.f)]); } return out; } };
    A.neighbor = { door: () => { const d = H.neighbor.info().door; return { ...d, heading: d.heading + Math.PI }; }, inside: () => !!H.inside(), force: () => H.neighbor.enter(), exit: () => H.exit(), views: () => [['living', () => H.walkTo(-6.3, 0.89, 1.57, 'basement')], ['ground', () => H.walkTo(-1.4, 0.4, 1.57, 'ground')]] };
    const s = safe(() => C.synagogue(), null); if (s) A.synagogue = { door: () => s.door(), inside: () => s.state() === 'in', exit: () => s.exit(), views: () => { const I = s.interior(); return [['narthex', 0, 9.2, 0.2], ['hall', 0, 18, 0.25], ['bima', 2.4, 24, 0.25], ['ark', 0, 54, 0.25]].map(([n, x, z, p]) => [n, () => I.walkTo(x, z, Math.PI, p)]); } };
    const until = async (fn, n) => { for (let i = 0; i < n; i++) { if (fn()) return true; T.step(3); await L.nap(12); } return !!fn(); };
    L.go = async (id) => { const a = A[id]; if (a.pre) await a.pre(); const d = a.door(), fx = Math.sin(d.heading), fz = -Math.cos(d.heading); a.d = { x: +d.x.toFixed(1), z: +d.z.toFixed(1) }; P.teleport(d.x - fx * 5, d.z - fz * 5, d.heading); await L.settle(30); };
    L.walkIn = async (id) => { const a = A[id], t = performance.now(); T.input.hold('up'); const ok = await until(a.inside, 330); T.input.release('up'); T.step(3); const p = P.position(); await L.settle(20); return { ok, ms: Math.round(performance.now() - t), stay: !!a.inside(), at: [+p.x.toFixed(1), +p.z.toFixed(1)] }; };
    L.force = async (id) => { const a = A[id]; if (!a.force) return false; try { a.force(); } catch { /* */ } const ok = await until(a.inside, 400); await L.settle(20); return ok; }; // 2.0.4: נכנסו בכפתור
    L.views = (id) => { try { A[id].vs = A[id].views(); return A[id].vs.map((v) => v[0]); } catch (e) { return ['!' + e.message]; } };
    L.view = async (id, i) => { try { A[id].vs[i][1](); await L.settle(24); return true; } catch (e) { return e.message; } };
  });
  const ids = (await page.evaluate(() => Object.keys(window.__IN))).filter((n) => mine('in_' + n));
  for (const id of ids) { const r = (report[id] = {});
    try {
      await page.evaluate((id) => window.__L.go(id), id); await snap(`in_${id}_0door`);
      Object.assign(r, await page.evaluate((id) => window.__L.walkIn(id), id)); r.door = await page.evaluate((id) => window.__IN[id].d, id);
      if (!r.ok) r.forced = await page.evaluate((id) => window.__L.force(id), id);
      await snap(`in_${id}_1entry`);
      if (r.ok || r.forced) { const vs = await page.evaluate((id) => window.__L.views(id), id); r.views = vs; for (let i = 0; i < Math.min(vs.length, +arg('maxviews', 4)); i++) { const v = await page.evaluate(([id, i]) => window.__L.view(id, i), [id, i]); if (v === true) await snap(`in_${id}_2${String.fromCharCode(97 + i)}_${vs[i]}`); else r.bad = v; }
        await page.evaluate((id) => { try { window.__IN[id].exit(); } catch { /* */ } }, id); await page.evaluate(() => window.__L.settle(16)); r.left = !(await page.evaluate((id) => !!window.__IN[id].inside(), id)); }
    } catch (e) { r.err = e.message.slice(0, 200); }
    console.log(id, JSON.stringify(r)); }
  fs.writeFileSync(path.join(OUT, `report_in_${SI}.json`), JSON.stringify(report, null, 1));
}
if (errs.length) console.log('שגיאות:', [...new Set(errs)].slice(0, 8).join('\n'));
await browser.close(); server.close && server.close(); process.exit(0);
