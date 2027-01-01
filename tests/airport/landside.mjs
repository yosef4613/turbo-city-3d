#!/usr/bin/env node
// בדיקות הצד של העיר של הטרמינל (airport/landside): פריסה (צמתים, פנוי בכניסה, מעבר הרכבת), נתוני עולם (תחנות אוטובוס), ובדפדפן —
// הבנייה, תחנות האוטובוס (transit:arrived), מחסום החניון, ביצועים (gate: קריאות ציור ומשולשים לפני/אחרי מול בנייה בסיסית) וצילומי יום/לילה.
// שימוש: node tests/airport/landside.mjs [--no-browser] [--no-bus] [--no-shots]
//   TC3D_DIST — תיקיית בנייה (ברירת מחדל: dist) · TC3D_BASE — בנייה בסיסית (בלי הצד של העיר) למדידת הפרש · TC3D_SHOTS — תיקיית צילומים
//   (ברירת מחדל: docs/v2/terminal_landside) · --bus-min N — דקות משחק להמתנה לאוטובוס (ברירת מחדל 14)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const has = (k) => process.argv.includes(k);
let fails = 0;
const ok = (name, cond, detail = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); if (!cond) fails++; };

// ---------- 1) נתוני העולם והפריסה (בלי דפדפן) ----------
const world = (() => {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world/world.json'), 'utf8')), w = { ...m };
  for (const p of m.parts) {
    const q = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world', p), 'utf8'));
    for (const k in q.data) {
      if (Array.isArray(q.data[k])) w[k] = (w[k] || []).concat(q.data[k]);
      else { w[k] = w[k] || {}; for (const kk in q.data[k]) w[k][kk] = Array.isArray(q.data[k][kk]) ? (w[k][kk] || []).concat(q.data[k][kk]) : q.data[k][kk]; }
    }
  }
  return w;
})();
const { airportLayout } = await import('../../src/systems/city/airport/layout.js');
const { landsideLayout, lotFree } = await import('../../src/systems/city/airport/landside/layout.js');
const L = airportLayout(world);
const S = landsideLayout(world, L);
ok('פריסה: נבנית מנתוני העולם', !!S);
const loop = world.bus.loops.find((l) => l.id === 'bus_2');
const tstops = (loop.stops || []).filter((s) => /term/.test(s.id));
ok('world.bus: שתי תחנות בקו 2 ליד הטרמינל (הורדה ואיסוף)', tstops.length === 2, tstops.map((s) => s.id + '@' + s.x + ',' + s.z).join(' '));
{
  // כל תחנה: על קשת 27 (שדרות שדה התעופה) — צד ימין של הנסיעה, ≤ 12 מ' מהציר
  const e = world.roads.edges[27];
  const near = (x, z) => { let b = 1e9; for (let i = 0; i + 1 < e.pts.length; i++) { const [ax, az] = e.pts[i], [bx, bz] = e.pts[i + 1]; const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (((bx - ax) ** 2 + (bz - az) ** 2) || 1))); b = Math.min(b, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az))); } return b; };
  ok('התחנות על שדרות שדה התעופה (קשת 27), 8–12 מ\' מהציר', tstops.every((s) => near(s.x, s.z) > 8 && near(s.x, s.z) < 12), tstops.map((s) => near(s.x, s.z).toFixed(1)).join(', '));
  ok('קו 2 עובר בקשת 27 בשני הכיוונים (התחנות משרתות הלוך וחזור)', loop.edges.filter((x) => x === 27).length === 2 && loop.dirs[loop.edges.indexOf(27)] === -loop.dirs[loop.edges.lastIndexOf(27)]);
}
ok('חניון: ≥ 150 מקומות; השכרה: ≥ 60', S.eastLot.stalls.length >= 150 && S.rentLot.stalls.length >= 60, `${S.eastLot.stalls.length} / ${S.rentLot.stalls.length}`);
ok('תור מוניות: 7 מוניות בנתיב', S.taxi.queue.length === 7 && S.cars.filter((c) => c.taxi).length === 7);
ok('רכבים חונים בעולם (spawns.parked) כוללים את החניון וההשכרה', world.spawns.parked.filter((p) => p.x > S.eastLot.x0 && p.z > S.eastLot.z0 && p.z < S.eastLot.z1).length > 60 && world.spawns.parked.filter((p) => p.x > S.rentLot.x0 && p.x < S.rentLot.x1 && p.z > S.rentLot.z0).length > 30);
ok('דקלים ופנסים בנתוני העולם בחזית', world.props.trees.filter((t) => t[2] === 'palm' && t[0] > 1690 && t[0] < 2110 && t[1] > 3340 && t[1] < 3376).length >= 8 && world.props.lamps.filter((l) => l[0] > 1690 && l[0] < 2110 && l[1] > 3352 && l[1] < 3376).length >= 3);
{
  // רכבים: כל רכב במגרש שלו (בלי חפיפה בין רכבים באותה שורה), לא על קווי העירייה
  const bad = [];
  for (let i = 0; i < S.cars.length; i++) for (let j = i + 1; j < S.cars.length; j++) { const a = S.cars[i], b = S.cars[j]; if (Math.hypot(a.x - b.x, a.z - b.z) < 2.2) bad.push([i, j]); }
  ok('אין שני רכבים חונים חופפים (מרחק ≥ 2.2 מ\')', bad.length === 0, bad.length ? JSON.stringify(bad.slice(0, 3)) : `${S.cars.length} רכבים`);
  const inLot = S.cars.filter((c) => c.lot === 'east').every((c) => c.x > S.eastLot.x0 && c.x < S.eastLot.x1 && c.z > S.eastLot.z0 && c.z < S.eastLot.z1);
  ok('רכבי החניון בתוך המגרש', inLot);
}
ok('לוח "פנוי/מלא": מספר המקומות הפנויים משתנה לפי השעה', lotFree(S, 8).free !== lotFree(S, 3).free && lotFree(S, 12).total === S.eastLot.stalls.length, `03:00 → ${lotFree(S, 3).free}, 08:00 → ${lotFree(S, 8).free}, 18:00 → ${lotFree(S, 18).free}`);
// בניית הגאומטריה בלי דפדפן: env מדומה שאוסף משולשים וגושי התנגשות
{
  const { Geo } = await import('../../src/systems/city/geo.js');
  const geos = [], cols = [];
  const env = { H: () => S.G, geo: (x, z, layer) => { const g = new Geo(); g.layer = layer; geos.push(g); return g; }, addCollider: (c) => cols.push(c), extra: [] };
  const sb = { panel() {}, box() {}, count: () => 0 };
  const Z = { S, env, B: sb, halos: [], colliders: cols, board: null };
  const { buildFront } = await import('../../src/systems/city/airport/landside/front.js');
  const { buildBusStops } = await import('../../src/systems/city/airport/landside/transit.js');
  const { buildParking } = await import('../../src/systems/city/airport/landside/parking.js');
  const { buildHotel } = await import('../../src/systems/city/airport/landside/hotel.js');
  const { buildWalkways } = await import('../../src/systems/city/airport/landside/walkway.js');
  let err = null;
  try { buildFront(Z); buildBusStops(Z); buildParking(Z); buildHotel(Z); buildWalkways(Z); } catch (e) { err = e; }
  ok('הבנאים רצים בלי שגיאה', !err, err ? String(err.stack || err).split('\n').slice(0, 3).join(' | ') : '');
  const tris = geos.reduce((a, g) => a + g.count / 3, 0);
  ok('משולשי האריחים של הצד של העיר ≤ 60,000', tris <= 60000, `${Math.round(tris)} משולשים`);
  // הכניסה פנויה: אף גוש התנגשות ברצועה x 1892–1908, z 3364–3376 (12 מ' לפני הדלת); המזרקה עומדת לפני כן — עוקפים אותה משני הצדדים (≥ 6 מ')
  const hits = cols.filter((c) => c.maxX > S.cx - 8 && c.minX < S.cx + 8 && c.maxZ > S.zN - 12 && c.minZ < S.zN).map((c) => c.id);
  ok('דלת הטרמינל פנויה: אין גוש התנגשות ב-x 1892–1908, z 3364–3376', hits.length === 0, hits.join(','));
  const ft = cols.find((c) => c.id === 'ls-fountain');
  ok('המזרקה: מעבר ≥ 6 מ\' משני צדיה בכיכר', ft && S.cx - ft.minX >= 4 && S.plaza.x0 <= ft.minX - 6 && S.plaza.x1 >= ft.maxX + 6);
  // מעבר הרכבת של מכונה 34: מעל 4.5 מ' ברצועה x 1880–1887.5, z 3295–3376 — אין שום גאומטריה
  const C0 = S.corridor, yMax = S.G + 4.5;
  let hi = 0, ex = null;
  for (const g of geos) for (let i = 0; i < g.count; i++) {
    const x = g.p[i * 3], y = g.p[i * 3 + 1], z = g.p[i * 3 + 2];
    if (x > C0.x0 && x < C0.x1 && z > C0.z0 && z < C0.z1 && y > yMax) { hi++; ex = ex || [x, y, z].map((v) => Math.round(v * 10) / 10); }
  }
  ok('הרצועה של המעבר המקורה (x 1880–1887.5) — בלי גאומטריה מעל 4.5 מ\'', hi === 0, hi ? `${hi} קודקודים, למשל ${ex}` : '');
  ok('עצים ופנסים: אף אחד לא ברצועה של המעבר', S.trees.concat(S.lamps).every((p) => !(p[0] >= C0.x0 - 2 && p[0] <= C0.x1 + 2 && p[1] >= C0.z0 && p[1] <= C0.z1)));
}

if (has('--no-browser')) { console.log(fails ? `נכשלו ${fails}` : 'כל הבדיקות עברו (בלי דפדפן)'); process.exit(fails ? 1 : 0); }

// ---------- 2) בדפדפן ----------
const { chromium } = await import('playwright');
const { serve } = await import('../../tools/serve.mjs');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const BASE = process.env.TC3D_BASE ? path.resolve(process.env.TC3D_BASE) : null;
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(ROOT, 'docs/v2/terminal_landside'));
fs.mkdirSync(SHOTS, { recursive: true });
const server = await serve(DIST, 0);
const baseServer = BASE ? await serve(BASE, 0) : null;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function open(url, tod) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${url}?test&tod=${tod}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
  await page.waitForTimeout(1200);
  return { page, errs };
}
const cam = (page, c, fov = 60) => page.evaluate(([c, fov]) => { const T = window.__TC3D; T.api('render').setCameraOverride({ ...c, fov }); T.step(2); }, [c, fov]);
const stats = (page) => page.evaluate(() => { const T = window.__TC3D; T.render(); T.render(); const s = T.api('render').stats(); return { calls: s.calls, tris: s.triangles }; });
const AP = () => { const s = window.__TC3D.api('render').scene(); const o = s.getObjectByName('airport-city'); return o ? o.userData.airport : null; };

const VIEWS = {
  plaza: { x: 1900, y: 7, z: 3322, lx: 1900, ly: 5, lz: 3376, fov: 75 },
  front: { x: 1900, y: 30, z: 3290, lx: 1900, ly: 6, lz: 3376, fov: 65 },
  porch: { x: 1893, y: 4.2, z: 3349, lx: 1900, ly: 6.2, lz: 3368, fov: 62 },
  taxi: { x: 2024, y: 8, z: 3338, lx: 2062, ly: 2, lz: 3362, fov: 70 },
  lot: { x: 2150, y: 28, z: 3288, lx: 2208, ly: 3, lz: 3340, fov: 65 },
  gate: { x: 2146, y: 5, z: 3349, lx: 2168, ly: 3, lz: 3345, fov: 65 },
  hotel: { x: 1640, y: 14, z: 3325, lx: 1620, ly: 8, lz: 3360, fov: 70 },
  rent: { x: 1652, y: 18, z: 3347, lx: 1600, ly: 2, lz: 3315, fov: 70 },
  bus: { x: 1902, y: 6.5, z: 3292, lx: 1900, ly: 2.5, lz: 3336, fov: 60 },
  aerial: { x: 1900, y: 150, z: 3190, lx: 1900, ly: 0, lz: 3370, fov: 62 },
  board: { x: 1936, y: 6, z: 3346, lx: 1952, ly: 7, lz: 3365, fov: 60 },
  air1: { x: 1985, y: 24, z: 3318, lx: 1928, ly: 4, lz: 3346, fov: 60 },
};

try {
  // ----- בנייה ושגיאות -----
  const { page, errs } = await open(server.url, 12);
  const info = await page.evaluate((src) => { const ap = new Function('return (' + src + ')()')(); const l = ap && ap.landside; return l ? { stats: l.stats(), lot: l.lot(), barriers: l.barriers(), hasBoard: !!l.board() } : null; }, AP.toString());
  ok('הצד של העיר נבנה (lm.airport.landside)', !!info, info ? JSON.stringify(info.stats) : '');
  if (info) {
    ok('רכבים מוזמנים: ≥ 160', info.stats.cars >= 160, `${info.stats.cars}`);
    ok('לוח הטיסות החיצוני נבנה (createBoard)', info.hasBoard);
    ok('זמן בנייה ≤ 400 מ"ש', info.stats.buildMs <= 400, `${info.stats.buildMs} מ"ש`);
  }
  ok('אין שגיאות קונסול בעלייה', errs.length === 0, errs.slice(0, 3).join(' | '));
  const landsideErr = await page.evaluate(() => { const e = window.__TC3D.errors(); return JSON.stringify(e).slice(0, 300); });
  ok('אין שגיאות מערכת', landsideErr === '{}' || landsideErr === '[]' || /^\{\}$/.test(landsideErr), landsideErr);

  // ----- ביצועים: קריאות ציור ומשולשים, עם הצד של העיר ובלעדיו (force=false) -----
  const perf = {};
  for (const [v, c] of Object.entries({ plaza: VIEWS.plaza, front: VIEWS.front, lot: VIEWS.lot, aerial: VIEWS.aerial })) {
    await cam(page, c, c.fov);
    await page.evaluate((src) => { new Function('return (' + src + ')()')().landside.force = null; }, AP.toString());
    const on = await stats(page);
    await page.evaluate((src) => { new Function('return (' + src + ')()')().landside.force = false; }, AP.toString());
    const off = await stats(page);
    await page.evaluate((src) => { new Function('return (' + src + ')()')().landside.force = null; }, AP.toString());
    perf[v] = { on, off };
    console.log(`  ${v}: קריאות ${on.calls} (בלי: ${off.calls}), משולשים ${on.tris} (בלי: ${off.tris})`);
  }
  ok('קריאות ציור שהצד של העיר מוסיף (עצמאי, בלי אריחים) ≤ 5 (r10-landside: והרכבים מרחוק)', Object.values(perf).every((p) => p.on.calls - p.off.calls <= 5), Object.entries(perf).map(([k, p]) => `${k} +${p.on.calls - p.off.calls}`).join(' '));
  if (baseServer) {
    // השוואה הוגנת: שני הדפים נפתחים טריים ועוברים את אותו רצף (מצלמה → מדידה) — מדידה בדף שכבר עבר פעולות אחרות מעלה את הספירה
    const measure = async (url) => {
      const pg = await open(url, 12);
      const rows = {};
      for (const [v, c] of Object.entries({ plaza: VIEWS.plaza, front: VIEWS.front, lot: VIEWS.lot, aerial: VIEWS.aerial })) { await cam(pg.page, c, c.fov); rows[v] = await stats(pg.page); }
      await pg.page.close();
      return rows;
    };
    const A = await measure(server.url), Bm = await measure(baseServer.url);
    const rows = Object.keys(A).map((v) => [v, Bm[v].calls, A[v].calls, Bm[v].tris, A[v].tris]);
    for (const r of rows) console.log(`  gate ${r[0]}: קריאות לפני ${r[1]} → אחרי ${r[2]} (${r[2] - r[1] >= 0 ? '+' : ''}${r[2] - r[1]}) · משולשים לפני ${r[3]} → אחרי ${r[4]} (${r[4] - r[3] >= 0 ? '+' : ''}${r[4] - r[3]})`);
    ok('gate: תוספת קריאות ציור מול הבנייה הבסיסית ≤ 4 בכל המצלמות', rows.every((r) => r[2] - r[1] <= 4), rows.map((r) => `${r[0]} ${r[2] - r[1] >= 0 ? '+' : ''}${r[2] - r[1]}`).join(' '));
    ok('gate: תוספת משולשים ליד החזית ≤ 70,000', rows.filter((r) => r[0] !== 'aerial').every((r) => r[4] - r[3] <= 70000), rows.map((r) => `${r[0]} +${r[4] - r[3]}`).join(' '));
  }

  // ----- מחסום החניון: נפתח כשהשחקן קרוב -----
  {
    const r = await page.evaluate(([src, x, z]) => {
      const T = window.__TC3D; const ap = new Function('return (' + src + ')()')();
      T.api('render').setCameraOverride(null);
      T.api('player').teleport(2200, 3200, 0); T.step(30);
      const far = ap.landside.barriers();
      T.api('player').teleport(x, z, 0);
      for (let i = 0; i < 12; i++) T.step(30);
      const near = ap.landside.barriers();
      return { far, near };
    }, [AP.toString(), S.eastLot.entry.x - 3, S.road.z + 2.6]);
    ok('מחסום החניון: סגור כשרחוק, נפתח כשהשחקן קרוב', r.far.every((v) => v < 0.05) && r.near.some((v) => v > 0.9), JSON.stringify(r));
    await page.evaluate(() => { const T = window.__TC3D; T.api('player').teleport(1860, 3347.6, Math.PI / 2); T.step(30); });
  }

  // ----- צילומי יום -----
  const shot = async (p, name) => {
    const url = await p.evaluate(() => { const T = window.__TC3D; T.render(); T.render(); return T.api('render').canvas().toDataURL('image/jpeg', 0.82); });
    fs.writeFileSync(path.join(SHOTS, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
  };
  if (!has('--no-shots')) {
    for (const [name, c] of Object.entries(VIEWS)) { await cam(page, c, c.fov); await page.waitForTimeout(250); await shot(page, `${name}_day`); }
    console.log(`  צילומי יום → ${SHOTS}`);
  }
  await page.close();

  // ----- לילה -----
  {
    const n = await open(server.url, 22);
    const st = await n.page.evaluate(() => { const T = window.__TC3D; const c = T.api('city'); const o = c && c.stats ? c.stats() : null; return { night: o ? o.night : null, tod: T.state().tod }; });
    ok('לילה: השעה 22 והעיר בלילה', st.tod >= 21 && (st.night == null || st.night > 0.8), JSON.stringify(st));
    if (!has('--no-shots')) {
      for (const [name, c] of Object.entries(VIEWS)) { await cam(n.page, c, c.fov); await n.page.waitForTimeout(250); await shot(n.page, `${name}_night`); }
      console.log(`  צילומי לילה → ${SHOTS}`);
    }
    ok('לילה: אין שגיאות קונסול', n.errs.length === 0, n.errs.slice(0, 2).join(' | '));
    await n.page.close();
  }

  // ----- האוטובוסים עוצרים בתחנות הטרמינל -----
  if (!has('--no-bus')) {
    const minutes = Number(arg('--bus-min', 14));
    const b = await open(server.url, 12);
    const seen = new Set();
    const t0 = Date.now();
    for (let c = 0; c < minutes * 6; c++) {
      const evs = await b.page.evaluate(() => { const T = window.__TC3D; T.step(600); return T.events(300).filter((e) => e.type === 'transit:arrived' && e.payload.kind === 'bus').map((e) => e.payload.stop); });
      for (const s of evs) seen.add(s);
      if (seen.has('bus_2_term_in') && seen.has('bus_2_term_out')) break;
    }
    ok('אוטובוס קו 2 עוצר בתחנת ההורדה ובתחנת האיסוף של הטרמינל (transit:arrived)', seen.has('bus_2_term_in') && seen.has('bus_2_term_out'), `נראו: ${[...seen].filter((s) => s.startsWith('bus_2')).join(', ')} (${((Date.now() - t0) / 1000).toFixed(0)} שנ׳ אמיתיות)`);
    await b.page.close();
  }
} catch (e) {
  console.error(e); fails++;
} finally {
  await browser.close(); await server.close(); if (baseServer) await baseServer.close();
}
console.log(fails ? `נכשלו ${fails}` : 'כל הבדיקות עברו');
process.exit(fails ? 1 : 0);
