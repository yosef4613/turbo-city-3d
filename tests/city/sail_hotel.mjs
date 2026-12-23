#!/usr/bin/env node
// מלון המפרש: הליכה רצופה במקשים — מהטיילת, על הגשר והאי, דרך הדלת ובחזרה; נסיעה על הגשר; וצילומים.
//   TC3D_DIST=<תיקיית בנייה> node tests/city/sail_hotel.mjs [--walk-only] [--shots <dir>] [--tag before|after]
// הבעלים (23.12): "המלון הגדול באי בים אין לו כניסה אמיתית, והליכה על הגשר שלו נופלים למים, ואין לו חלונות ופנים".
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SHOTS = arg('--shots', ''), TAG = arg('--tag', 'after'), WALK = process.argv.includes('--walk-only');
const PART = arg('--part', ''); // bridge | in | ten | round | drive — חלק אחד (אפשר להריץ שניים במקביל)
const on = (p) => !PART || PART === p;
const ONLY_SHOTS = process.argv.includes('--shots-only');
let fails = 0;
const ok = (name, cond, info = '') => { if (!cond) fails++; console.log(`${cond ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function open(q, w = 320, h = 180) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(400000);
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto(`${server.url}?test&nosave&nomenu&${q}`);
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  await page.evaluate(() => {
    const T = window.__TC3D, A = (id) => T.api(id);
    A('traffic').setDensity(0); const PO = A('police'); if (PO && PO.setEnabled) PO.setEnabled(false);
    // הולכים במקשים אל נקודות: בכל רגע לוחצים קדימה וימינה/שמאלה לפי הכיוון של המצלמה — כמו שחקן
    window.__walk = (pts, { run = true, maxSteps = 9000 } = {}) => {
      const P = A('player'), log = []; let i = 0, n = 0, stuck = 0, last = null, minY = 1e9;
      for (; i < pts.length && n < maxSteps; n += 6) {
        const p = P.position(), [tx, tz] = pts[i];
        minY = Math.min(minY, p.y);
        if (Math.hypot(tx - p.x, tz - p.z) < 1.3) { i++; log.push([+p.x.toFixed(1), +p.y.toFixed(2), +p.z.toFixed(1)]); stuck = 0; continue; }
        const cam = A('render').camera(), e = cam.matrixWorld.elements, yaw = Math.atan2(-e[8], e[10]);
        let d = Math.atan2(tx - p.x, -(tz - p.z)) - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        for (const [k, on] of [['up', Math.abs(d) < 1.9], ['down', Math.abs(d) > 1.9], ['right', d > 0.35 && d < 2.8], ['left', d < -0.35 && d > -2.8], ['boost', run]]) T.input[on ? 'hold' : 'release'](k);
        T.stepOnly(6);
        const q = P.position();
        if (last && Math.hypot(q.x - last.x, q.z - last.z) < 0.02) stuck += 6; else stuck = 0;
        last = { x: q.x, z: q.z };
        if (stuck > 240) break;
      }
      T.input.clear(); T.stepOnly(10);
      const p = P.position();
      return { reached: i, of: pts.length, steps: n, at: [+p.x.toFixed(1), +p.y.toFixed(2), +p.z.toFixed(1)], minY: +minY.toFixed(2), mode: P.mode(), log };
    };
  });
  return { page, errs };
}
const CZ = 1700, SHORE = [905, 1704];
const bz = (x) => CZ + ((x - 807) / (SHORE[0] - 807)) * (SHORE[1] - CZ);
try {
  if (!ONLY_SHOTS) {
    const { page, errs } = await open('quality=low&tod=12');
    await page.evaluate(() => { const T = window.__TC3D; if (T.api('player').mode() === 'drive') { T.input.tap('use'); T.stepOnly(150); } });
    if (on('bridge') || WALK) {
    const r = await page.evaluate((pts) => {
      const T = window.__TC3D, P = T.api('player');
      P.teleport(914, 1704.3, -Math.PI / 2); T.step(30);
      return window.__walk(pts);
    }, [900, 880, 860, 845, 832].map((x) => [x, bz(x)]));
    ok('הליכה מהטיילת עד האי, על הגשר', r.reached === r.of && r.minY > 1.2, JSON.stringify(r));
    }
    if (!WALK && PART !== 'drive') {
      // פתיחה משותפת: כל חלק מתחיל ליד הדלת, ורץ לבד (--part in | ten | round)
      const near = () => page.evaluate(() => { const T = window.__TC3D; T.api('player').teleport(822, 1700.6, -Math.PI / 2); T.stepOnly(20); });
      if (on('in')) {
        await near();
        const w = await page.evaluate(() => {
          const T = window.__TC3D, P = T.api('player'), S = () => T.api('city').skytower().info().extras.hotel, out = {};
          out.in1 = window.__walk([[814, 1700.9], [806, 1700.9], [802.5, 1700.4]]); out.inside = S();
          out.lobby = window.__walk([[801.5, 1704.4], [793.5, 1703.8], [787, 1704.6], [785.6, 1700.4], [787, 1693.4], [794, 1693.2], [801.8, 1695], [802.5, 1700]], { run: false });
          out.out1 = window.__walk([[806, 1700.9], [814, 1700.9], [817, 1701]]); out.outside = S();
          P.teleport(816.5, 1700.9, 0); for (let i = 0; i < 30; i++) T.stepOnly(3); const far = S().door;
          P.teleport(812.6, 1700.9, 0); for (let i = 0; i < 30; i++) T.stepOnly(3); out.door = { far, near: S().door };
          return out;
        });
        ok('נכנסים ללובי בהליכה, בלי כפתור', w.in1.reached === w.in1.of && w.inside.inside, JSON.stringify([w.in1.at, w.inside]));
        ok('הולכים בלובי: קבלה, מעלית, פינת ישיבה', w.lobby.reached === w.lobby.of, JSON.stringify(w.lobby));
        ok('יוצאים בהליכה', w.out1.reached === w.out1.of && !w.outside.inside, JSON.stringify(w.out1.at));
        ok('הדלת סגורה מרחוק ונפתחת ליד', w.door.far < 0.05 && w.door.near > 0.95, JSON.stringify(w.door));
      }
      if (on('ten')) {
        await near();
        const t = await page.evaluate(() => {
          const T = window.__TC3D, S = () => T.api('city').skytower().info().extras.hotel, c0 = S().crossings; let good = 0;
          for (let i = 0; i < 10; i++) { const a = window.__walk([[805, 1700.9]]), ia = S().inside, b = window.__walk([[815, 1700.9]]), ib = S().inside; if (a.reached && b.reached && ia && !ib) good++; }
          return { good, crossings: S().crossings - c0 };
        });
        ok('עשר פעמים פנימה והחוצה', t.good === 10 && t.crossings === 20, JSON.stringify(t));
      }
      if (on('round')) {
        await near();
        const b = await page.evaluate(() => window.__walk([[832, 1700.4], [850, 1701.1], [870, 1702.2], [890, 1703.2], [903, 1703.9], [912, 1704.3]]));
        ok('חזרה על הגשר עד הטיילת', b.reached === b.of && b.minY > 1.2, JSON.stringify(b));
        await near();
        const r = await page.evaluate(() => window.__walk([[820, 1705], [820, 1716], [805, 1730], [783, 1734], [760, 1724], [751, 1700], [760, 1676], [783, 1666], [805, 1670], [822, 1683], [824, 1700]], { maxSteps: 12000 }));
        ok('הליכה מסביב לכל האי', r.reached === r.of && r.minY > 1.8, JSON.stringify(r));
      }
    }
    if (!WALK && on('up')) {
      const u = await page.evaluate(async () => {
        const T = window.__TC3D, P = T.api('player'), C = T.api('city'), out = {}, wait = (ms) => new Promise((r) => setTimeout(r, ms));
        P.teleport(786.2, 1700.4, -Math.PI / 2); for (let i = 0; i < 30; i++) { T.stepOnly(4); await wait(15); }
        for (let i = 0; i < 80 && !(C.skytower().info().extras.hotel.people > 3); i++) { T.stepOnly(2); await wait(60); }
        out.people = C.skytower().info().extras.hotel.people; out.near = T.state().ui && T.state().ui.place;
        T.input.tap('action'); T.stepOnly(6); return out;
      });
      await page.keyboard.press('Digit3'); // הבחירה השלישית בתפריט המעלית — גג התצפית (מקש אמיתי)
      Object.assign(u, await page.evaluate(async () => {
        const T = window.__TC3D, P = T.api('player'), C = T.api('city'), out = {}; T.stepOnly(12); out.choice = C.decks().active();
        if (!out.choice) C.decks().open('hotel_roof'); T.stepOnly(10); const a = P.position(); out.roofY = +a.y.toFixed(1);
        out.walk = window.__walk([[a.x - 4, 1703.4], [a.x - 9.6, 1706.4], [a.x - 16, 1705], [a.x - 16, 1695.4], [a.x - 8, 1693.4], [a.x - 2, 1697.5], [a.x, 1700]]);
        T.input.hold('boost'); out.edge = window.__walk([[a.x - 9.6, 1730]], { maxSteps: 500 }); out.scopes = C.decks().actions().length;
        C.decks().run('scope0'); T.stepOnly(5); out.scoping = C.decks().scoping(); T.input.tap('action'); T.stepOnly(5); out.scoped = C.decks().scoping();
        C.decks().close(); P.teleport(785.6, 1700.4, Math.PI / 2); T.stepOnly(10); out.lobbyY = +P.position().y.toFixed(2); out.platform = P.platform();
        out.enter = await C.rooms().enter('hotel', { keep: true, force: true, room: 'lifts', at: [-1.4, -1.6], yaw: 0 }); T.stepOnly(10); out.room = C.rooms().room(); C.rooms().exit('main'); T.stepOnly(20); const q = P.position(); out.back = [q.x, q.y, q.z].map((n) => +n.toFixed(1));
        return out;
      }));
      ok('אנשים בלובי', u.people >= 5, u.people);
      ok('המעלית: F → תפריט קומות → מקש 3 → הגג', u.choice === 'hotel_roof', JSON.stringify([u.near, u.choice]));
      ok('גג התצפית: עומדים בגובה 135 והולכים מסביב', u.roofY > 130 && u.walk.reached === u.walk.of && u.walk.minY > 130, JSON.stringify([u.roofY, u.walk]));
      ok('קצה הגג עוצר, לא נופלים', u.edge.minY > 130, JSON.stringify(u.edge.at));
      ok('משקפת נפתחת ונסגרת', u.scoping && !u.scoped, u.scopes + ' פעולות');
      ok('יורדים ללובי; לקומה 24 ובחזרה', u.lobbyY > 2 && u.lobbyY < 2.4 && !u.platform && u.enter && u.room === 'lifts' && Math.abs(u.back[0] - 786.6) < 1.6 && u.back[1] < 2.4, JSON.stringify([u.lobbyY, u.room, u.back]));
    }
    if (!WALK && on('drive')) {
      const c = await page.evaluate(() => {
        const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
        const vid = V.spawn ? V.spawn('sedan', { x: 912, z: 1704.2, heading: -Math.PI / 2 }) : null;
        if (!vid) return { err: 'spawn' };
        P.enter ? P.enter(vid, true) : null; T.step(30);
        const out = { vid, mode: P.mode() }; let minY = 9, maxX = 0;
        T.input.hold('up');
        for (let i = 0; i < 150; i++) { const v = V.get(vid); if (v.x < 834) break; if (Math.abs(v.speed) > 14) T.input.release('up'); else T.input.hold('up'); T.step(4); const q = V.get(vid); minY = Math.min(minY, q.y); maxX = Math.max(maxX, Math.abs(q.z - 1702)); }
        T.input.release('up'); T.input.hold('down'); T.step(70); T.input.clear(); T.step(60);
        const v = V.get(vid); out.at = [v.x, v.y, v.z].map((n) => +n.toFixed(1)); out.minY = +minY.toFixed(2); out.water = !!v.inWater; out.side = +maxX.toFixed(1);
        // פנייה חדה אל המעקה: לא נופלים
        V.teleport ? V.teleport(vid, { x: 880, z: 1702.5, heading: -Math.PI / 2 + 0.6 }) : null; T.step(20); T.input.hold('up'); T.step(150); T.input.clear(); T.step(60);
        const r = V.get(vid); out.rail = { at: [r.x, r.y, r.z].map((n) => +n.toFixed(1)), water: !!r.inWater };
        return out;
      });
      ok('רכב עולה על הגשר ומגיע לאי', !c.err && c.at[0] < 838 && c.minY > 1.2 && !c.water, JSON.stringify(c));
      ok('המעקה עוצר רכב', !c.err && c.rail.at[1] > 1.2 && !c.rail.water, JSON.stringify(c.rail));
    }
    ok('בלי שגיאות בקונסול', errs.length === 0, errs.slice(0, 3).join(' | '));
    await page.close();
  }
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    const cams = {
      promenade: { x: 912, y: 3.6, z: 1716, lx: 800, ly: 62, lz: 1700, fov: 70 },
      bridge: { x: 880, y: 4.4, z: 1703.4, lx: 800, ly: 22, lz: 1700, fov: 64 },
      side: { x: 830, y: 30, z: 1560, lx: 784, ly: 70, lz: 1700, fov: 62 },
      lobby: { x: 804.5, y: 4.4, z: 1701.5, lx: 786, ly: 5.6, lz: 1700, fov: 72 },
      door: { x: 828, y: 4.0, z: 1703, lx: 806, ly: 7.5, lz: 1700, fov: 66 },
      roof: { deck: 'hotel_roof', x: 763, y: 139.4, z: 1703.6, lx: 746, ly: 134.5, lz: 1696, fov: 70 },
      sea: { x: 640, y: 14, z: 1650, lx: 784, ly: 72, lz: 1700, fov: 62 },
    };
    for (const q of (arg('--q', 'low,high')).split(',')) for (const [id, tod] of [['day', 13], ['night', 21.5]]) {
      if (arg('--tod', '') && arg('--tod', '') !== id) continue;
      const { page } = await open(`quality=${q}&tod=${tod}`, 960, 540);
      for (const [name, c] of Object.entries(cams)) {
        if (arg('--cams', '') && !arg('--cams', '').split(',').includes(name)) continue;
        await page.evaluate(async (c) => {
          const T = window.__TC3D; T.api('player').teleport(914, 1704.3, -1.57);
          const D = T.api('city').decks && T.api('city').decks(); if (D) { if (c.deck) D.open(c.deck); else D.close(); }
          if (c.at) T.api('player').teleport(...c.at);
          T.api('render').setCameraOverride(c);
          for (let i = 0; i < 40; i++) { T.step(2); if (i % 8 === 0) await new Promise((r) => setTimeout(r, 30)); }
        }, c);
        await page.screenshot({ path: path.join(SHOTS, `${TAG}_${name}_${id}_${q}.jpg`), type: 'jpeg', quality: 82 });
      }
      await page.close();
    }
  }
} finally { await browser.close(); await server.close(); }
console.log(fails ? `נכשלו ${fails}` : 'הכול עבר');
process.exit(fails ? 1 : 0);
