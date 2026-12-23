#!/usr/bin/env node
// צילומי "לפני/אחרי" למראה כלי הרכב בתוך המשחק עצמו (לא באולם התצוגה) — מצלמות קבועות ודטרמיניסטיות.
// node tests/vehicles/look/ingame.mjs [--q low|high] [--t 12,21.5] [--only street,player,police,seat,port,boats,airport,train]
//   [--out <dir>] · TC3D_DIST — תיקיית הבנייה (ברירת מחדל dist) · TC3D_GPU=1 — כרטיס מסך אמיתי
// כל סצנה בעמוד חדש (כך ש---only לא משנה את התוצאה). המצלמה: player.cameraCut (המצלמה היחידה שמזיזה את render.camera,
// כך שגם רמת הפירוט של הרכבים נקבעת לפיה); player ו-seat — מצלמות המשחק עצמן.
// ‎?rq= כופה איכות — וגם מבטל את "חצי הרזולוציה" של GPU בתוכנה (render/index.js); נבדק ומודפס בכל צילום.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const Q = arg('--q', 'low');
const TIMES = String(arg('--t', '12')).split(',').map(Number);
const OUT = path.resolve(arg('--out', '/tmp/tc3d-ingame'));
const SCENES = ['street', 'player', 'police', 'seat', 'port', 'boats', 'airport', 'train', 'service', 'bus', 'square'];
const ONLY = arg('--only', null)?.split(',').map((s) => (s === 'taxi' ? 'street' : s));
const bad = (ONLY || []).filter((s) => !SCENES.includes(s));
if (bad.length) { console.error('סצנות לא מוכרות: ' + bad.join(', ') + ' · קיימות: ' + SCENES.join(', ')); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });

// עזרים שרצים בתוך העמוד
function helpers() {
  const T = window.__TC3D;
  const H = (window.__H = {});
  H.T = T;
  H.V = () => T.api('vehicles'); H.P = () => T.api('player'); H.R = () => T.api('render'); H.Tr = () => T.api('traffic');
  H.raf = () => new Promise((r) => requestAnimationFrame(r));
  H.run = async (n, chunk = 1) => { for (let k = 0; k < n; k += chunk) { T.step(Math.min(chunk, n - k)); if (k % (chunk * 10) === 0) await H.raf(); } };
  H.ground = (x, z) => { const g = T.api('world').raycastGround(x, z); return Number.isFinite(g) ? g : 0; };
  H.cam = (p) => H.P().cameraCut({ ...p, duration: 1e9, then: 'hold' });
  // הרחוב הקבוע: קטע ישר (180 מ') במרכז העסקים, נוסעים דרומה. along — מטרים מתחילת הקטע, side — ימינה מהציר
  const A = [2105.8, 1755.4], B = [2116.3, 1935.1];
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), f = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], rt = [-f[1], f[0]];
  H.heading = Math.atan2(f[0], -f[1]);
  H.at = (along, side = 0) => [A[0] + f[0] * along + rt[0] * side, A[1] + f[1] * along + rt[1] * side];
  H.cars = [];
  // רכב במקום קבוע: along, side, ‏flip — נגד הכיוון
  H.spawn = (type, along, side, flip = false, color) => {
    const [x, z] = H.at(along, side);
    const id = H.V().spawn(type, { x, z, heading: H.heading + (flip ? Math.PI : 0) }, { driver: 'ai', ...(color ? { color } : {}) });
    if (id) { H.V().setControls(id, { throttle: 0, brake: 1, steer: 0, handbrake: 1 }); H.cars.push({ type, id }); }
    return id;
  };
  // התמהיל הקבוע: קרובים (<40 מ' מהמצלמה), בינוניים (40–68), רחוקים (>70). המצלמה ב-along=4
  H.mix = () => {
    H.Tr().clearArea(...H.at(80), 200);
    [['taxi', 14, 2.6], ['polo', 17, -2.6, true], ['delivan', 25, 2.6], ['motorbike', 23, -1.6, true], ['exec', 34, -2.7, true], ['crossover', 37, 2.6],
      ['courier', 48, 2.6], ['limo', 52, -2.7, true], ['citivan', 59, 2.6], ['evhatch', 65, -2.7, true], ['taxi', 69, 2.6],
      ['lighttruck', 82, -2.8, true], ['offpickup', 90, 2.6], ['polo', 102, -2.7, true], ['exec', 116, 2.6], ['delivan', 132, -2.7, true], ['crossover', 150, 2.6]]
      .forEach((c) => H.spawn(...c));
  };
  // רכב השחקן ומשם ממשיכים
  H.playerAt = async (along, side) => { const [x, z] = H.at(along, side); H.P().teleport(x, z, H.heading); await H.run(30); };
}

// כל סצנה: setup בעמוד → מחזירה רשימת צילומים [{name, cam?}] · cam — פונקציה בעמוד לפי שם
const SCENE = {
  async street() {
    const H = window.__H;
    await H.playerAt(0, -30); // רכב השחקן מחוץ לכביש, מאחורי המצלמה
    H.mix();
    const [x, z] = H.at(4, 1.4), [lx, lz] = H.at(40, 0.4);
    H.cam({ x, y: H.ground(x, z) + 3.1, z, lx, ly: H.ground(lx, lz) + 0.6, lz, fov: 55 });
    return ['street'];
  },
  async player() {
    const H = window.__H;
    await H.playerAt(8, 2.6);
    H.mix();
    await H.run(20);
    return ['player']; // מצלמת הרדיפה של המשחק, במרחק הרגיל
  },
  async police() {
    const H = window.__H;
    await H.playerAt(0, -30);
    H.Tr().clearArea(...H.at(60), 200);
    const id = H.spawn('police', 20, 2.2);
    H.V().setSiren(id, true); H.V().setLights(id, true);
    H.spawn('police', 33, -2.6, true); H.spawn('taxi', 48, 2.6); H.spawn('policebike', 25, -1.4);
    const [x, z] = H.at(13.6, -1.8), [lx, lz] = H.at(20.4, 2.3);
    H.cam({ x, y: H.ground(x, z) + 1.9, z, lx, ly: H.ground(lx, lz) + 0.7, lz, fov: 52 });
    return ['police'];
  },
  async seat() {
    const H = window.__H;
    await H.playerAt(8, 2.6);
    H.mix();
    // מצלמת "מושב הנהג" של המשחק (hood) — מקש המצלמה: chase → far → near → hood
    for (let k = 0; k < 4 && H.P().cameraMode() !== 'hood'; k++) { H.T.input.tap('camera'); await H.run(3); }
    if (H.P().cameraMode() !== 'hood') throw new Error('לא עברנו למצלמת המושב: ' + H.P().cameraMode());
    return ['seat'];
  },
  async port() {
    const H = window.__H;
    H.P().teleport(1262, 2815, 0);
    await H.run(240, 4);
    const fleet = H.T.state().traffic.transit.fleet;
    const s = fleet.find((f) => f.kind === 'container') || fleet[0];
    window.__ship = s;
    return ['port_near', 'port_wide'];
  },
  async boats() {
    const H = window.__H;
    H.P().teleport(975, 1180, 1.6);
    await H.run(30);
    const put = (type, x, z, heading) => H.V().spawn(type, { x, z, heading }, { driver: 'ai' });
    // מים פתוחים מדרום־מערב למזח (המרינה ברקע)
    put('motorboat', 757, 1268, 1.1); put('yacht', 718, 1262, 1.9); put('fishboat', 744, 1238, 0.6);
    H.cam({ x: 764, y: 5, z: 1279, lx: 737, ly: 0.5, lz: 1252, fov: 56 });
    return ['boats'];
  },
  async airport() {
    const H = window.__H;
    H.P().teleport(1900, 3340, 3.14);
    await H.run(360, 4);
    const planes = H.T.state().traffic.transit.airport.planes;
    const parked = planes.filter((p) => p.v < 0.1 && p.y < 8).sort((a, b) => Math.abs(a.x - 1900) - Math.abs(b.x - 1900));
    window.__plane = parked[0] || planes[0];
    return ['airport_near', 'airport_far'];
  },
  // כבאיות ואמבולנסים ברחוב, ואז תקריב לגלגלים
  async service() {
    const H = window.__H;
    await H.playerAt(0, -30);
    H.Tr().clearArea(...H.at(80), 200);
    H.spawn('firetruck', 22, 2.6); H.spawn('ambulance', 21, -2.9, true); H.spawn('pumper', 35, -2.9, true); H.spawn('boxamb', 36, 2.6);
    H.spawn('firetruck', 62, -2.9, true); H.spawn('ambulance', 60, 2.6); H.spawn('pumper', 92, 2.6); H.spawn('taxi', 50, 2.6);
    return ['service', 'service_side', 'service_wheels'];
  },
  // רכבים על הריצוף של כיכר העיר (הגלגלים לא נחתכים ברצפה)
  async square() {
    const H = window.__H;
    H.P().teleport(1930, 1740, 0); await H.run(60);
    for (const [t, x, z, h] of [['taxi', 1957, 1700, 1.2], ['police', 1961, 1704, 1.2], ['delivan', 1952, 1705, 1.2]]) { const id = H.V().spawn(t, { x, z, heading: h }, { driver: 'ai' }); H.V().setControls(id, { throttle: 0, brake: 1, steer: 0, handbrake: 1 }); }
    H.cam({ x: 1961, y: H.ground(1961, 1711) + 1.5, z: 1711, lx: 1957, ly: H.ground(1957, 1702) + 0.5, lz: 1702, fov: 60 });
    return ['square'];
  },
  // אוטובוסים עם פרסומת, מהצד ומאחור
  async bus() {
    const H = window.__H;
    await H.playerAt(0, -30);
    H.Tr().clearArea(...H.at(80), 200);
    for (let k = 1; k < 5; k++) H.spawn('bus', 24 + k * 15, 2.6);
    H.spawn('bus', 9, 2.6);
    H.spawn('bus', 24, -2.9, true); H.spawn('truck', 40, -2.9, true);
    await H.run(240, 4);
    return ['bus_side', 'bus_left', 'bus_truck', 'bus_rear'];
  },
  async train() {
    const H = window.__H;
    const tr = () => H.T.state().traffic.transit.trains;
    H.P().teleport(2034, 1240, 0);
    // מריצים עד שרכבת עומדת בתחנת המרכז (או בתחנה אחרת) עם דלתות פתוחות
    let a = null;
    for (let k = 0; k < 900 && !a; k++) { await H.run(30, 30); a = tr().find((t) => t.at === 'st_center' && t.door > 0.9); }
    if (!a) throw new Error('אף רכבת לא הגיעה לתחנה');
    window.__train = a.id;
    return ['train_station', 'train_ride'];
  },
};

// מצלמות לצילומים שתלויים במצב העולם (רצות בעמוד לפני כל צילום)
async function aim(name) {
  const H = window.__H;
  const look = (a, s, y, la, ls, ly, fov) => { const [x, z] = H.at(a, s), [lx, lz] = H.at(la, ls); H.cam({ x, y: H.ground(x, z) + y, z, lx, ly: H.ground(lx, lz) + ly, lz, fov }); };
  if (name === 'service') look(8, 0, 2.6, 30, 0, 1.4, 58);
  if (name === 'service_side') look(27, -9.5, 2.2, 22, 2, 1.7, 60);
  if (name === 'service_wheels') look(16.2, -0.6, 1.1, 19.5, 2.2, 0.6, 50);
  if (name === 'bus_side') look(27, -10, 2.4, 23, 2, 1.6, 64);
  if (name === 'bus_left') look(22, 11, 2.6, 22, -2.9, 1.6, 60);
  if (name === 'bus_truck') look(43, -10, 2.2, 40, -2, 1.7, 60);
  if (name === 'bus_rear') look(6, -2.6, 2.4, 30, 2, 1.6, 55);
  const car = (k) => H.R().scene().getObjectByName(`train-${window.__train}-${k}`);
  if (name === 'port_near' || name === 'port_wide') {
    const s = window.__ship;
    H.cam(name === 'port_near'
      ? { x: s.x - 62, y: 17, z: s.z + 78, lx: s.x, ly: 8, lz: s.z + 8, fov: 55 }
      : { x: s.x - 190, y: 55, z: s.z + 190, lx: s.x + 10, ly: 5, lz: s.z + 30, fov: 58 });
  }
  if (name === 'airport_near' || name === 'airport_far') {
    const p = window.__plane, h = p.heading * Math.PI / 180, f = [Math.sin(h), -Math.cos(h)], r = [-f[1], f[0]];
    // נקודת הייחוס — גלגל האף; אמצע המטוס כ-16 מ' מאחוריו
    const mid = [p.x - f[0] * 16, p.z - f[1] * 16];
    H.cam(name === 'airport_near'
      // מאחור ומהצד (האף פונה לטרמינל — מלפנים אין מקום)
      ? { x: mid[0] - f[0] * 30 - r[0] * 32, y: 9, z: mid[1] - f[1] * 30 - r[1] * 32, lx: mid[0], ly: 4, lz: mid[1], fov: 56 }
      : { x: p.x - 150, y: 34, z: p.z + 130, lx: p.x + 10, ly: 3, lz: p.z - 10, fov: 55 });
  }
  if (name === 'train_station' || name === 'train_ride') {
    if (name === 'train_ride') {
      for (let k = 0; k < 300; k++) { await H.run(30, 30); const t = H.T.state().traffic.transit.trains.find((q) => q.id === window.__train); if (t.v > 12 && !t.at) break; }
      await H.run(360, 30); // עוד 6 שניות — הרכבת כבר בדרך, מחוץ לתחנה
    }
    const c = car(0).position, c1 = car(1).position;
    let dx = c.x - c1.x, dz = c.z - c1.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; // כיוון הנסיעה
    const set = (side) => (name === 'train_station'
      ? { x: c.x + dx * 16 - dz * side, y: c.y + 7, z: c.z + dz * 16 + dx * side, lx: c.x - dx * 14, ly: c.y + 2, lz: c.z - dz * 14, fov: 55 }
      : { x: c.x + dx * 30 - dz * side, y: c.y + 8, z: c.z + dz * 30 + dx * side, lx: c.x - dx * 12, ly: c.y + 1.5, lz: c.z - dz * 12, fov: 52 });
    H.P().teleport(c.x - dz * 40, c.z + dx * 40, 0);
    H.cam(set(name === 'train_station' ? 17 : 20));
  }
}

const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const gpuArgs = process.env.TC3D_GPU ? ['--use-gl=angle', '--ignore-gpu-blocklist']
  : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ args: gpuArgs });
const results = [];
const SMALL = { width: 320, height: 180 }, FULL = { width: 1280, height: 720 };
let failed = 0;
try {
  for (const tod of TIMES) {
    for (const scene of SCENES) {
      if (ONLY && !ONLY.includes(scene)) continue;
      const t0 = Date.now();
      // ההכנה בקנבס קטן (אותו יחס 16:9) — ציור בתוכנה איטי; לגודל המלא עוברים רק לקראת הצילום
      const page = await browser.newPage({ viewport: SMALL, deviceScaleFactor: 1 });
      page.setDefaultTimeout(600000);
      const errs = [];
      page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
      try {
        await page.goto(server.url + `/?test&seed=7&rq=${Q}&tod=${tod}&weather=clear`);
        await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 300000 });
        await page.addStyleTag({ content: '*{visibility:hidden!important;cursor:none!important} html,body,canvas.tc-canvas,canvas.tc-canvas *{visibility:visible!important} #game,.tc-game{visibility:visible!important}' });
        await page.evaluate(`(${helpers})()`);
        // גאומטריות הרכבים נבנות ברקע — מחכים שיסתיימו (אחרת רכבים קרובים מצוירים בפירוט נמוך)
        const geoWait = () => page.waitForFunction(() => { const g = window.__TC3D.api('vehicles').perf().geo; window.__TC3D.step(1); return !g || g.done || g.failed || !g.queue; }, null, { polling: 250 });
        await page.evaluate(() => window.__H.run(60));
        await geoWait();
        const names = await page.evaluate(`(${SCENE[scene].toString().replace(/^async \w+\(/, 'async function (')})()`);
        for (const name of names) {
          await page.evaluate(`(${aim})(${JSON.stringify(name)})`);
          // מעבר המצלמה הרך (0.9 שנ׳) + טעינות ברקע (דגמים, לוגואים)
          await page.evaluate(() => window.__H.run(75));
          await geoWait();
          await page.waitForTimeout(1500);
          await page.setViewportSize(FULL);
          await page.evaluate(() => window.__H.run(6));
          const info = await page.evaluate(() => {
            const H = window.__H, T = H.T, cam = H.R().camera().position;
            T.render(); const a = H.R().stats(); T.render(); const b = H.R().stats();
            const s = a.calls > b.calls ? a : b;
            const bands = { near: 0, mid: 0, far: 0 };
            for (const v of H.V().list()) { const d = Math.hypot(v.x - cam.x, v.z - cam.z); if (d < 200) bands[d < 40 ? 'near' : d <= 70 ? 'mid' : 'far']++; }
            const c = document.querySelector('canvas.tc-canvas');
            return { calls: s.calls, tris: s.triangles, quality: H.R().quality(), pr: T.state().render?.pixelRatio, canvas: c ? `${c.width}x${c.height}` : '?', bands, cam: H.P().cameraMode() };
          });
          const file = `${name}_${Q}_${String(tod).replace('.', '_')}.png`;
          await page.screenshot({ path: path.join(OUT, file) });
          results.push({ file, scene: name, q: Q, tod, ...info });
          console.log(`${file}: קריאות ${info.calls} · משולשים ${Math.round(info.tris / 1000)}k · ${info.quality} pr=${info.pr} ${info.canvas} · מצלמה ${info.cam} · רכבים <40/40–70/>70 מ': ${info.bands.near}/${info.bands.mid}/${info.bands.far}`);
          if (info.quality !== Q || info.canvas !== '1280x720') { failed++; console.log('  ✗ איכות/רזולוציה לא כמבוקש'); }
          await page.setViewportSize(SMALL);
        }
      } catch (e) { failed++; console.log(`✗ ${scene} (${Q}, ${tod}): ${e.message.split('\n')[0]}`); }
      if (errs.length) console.log('  שגיאות עמוד: ' + errs.slice(0, 3).join(' | '));
      console.log(`  (${scene}: ${Math.round((Date.now() - t0) / 1000)} שנ׳)`);
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
fs.writeFileSync(path.join(OUT, `shots_${Q}_${TIMES.join('_')}${ONLY ? '_' + ONLY.join('-') : ''}.json`), JSON.stringify(results, null, 1));
process.exit(failed ? 1 : 0);
