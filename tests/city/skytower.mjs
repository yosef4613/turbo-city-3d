#!/usr/bin/env node
// בדיקת מגדל הרקיע ואגם המזרקות (r3-skytower). צריך dist בנוי (או TC3D_DIST).
//   node tests/city/skytower.mjs [--shots <dir>] [--headed]
// בודק: נתוני העולם (8 הבניינים בגוש 191, המקום sky_tower, הכיכר, הדקלים והפנסים), הבנייה בעיר (כל החלקים בלי שגיאה),
// הגובה מול שאר העיר, התנגשות (המגדל, האגם, מבני השוק), המופע (מתחיל, סילונים זזים, קטעים, מוזיקה כשיש קול, נגמר),
// התחלה אוטומטית כשמגיעים לאגם, המפה והטלפון, ומחיר בקריאות ציור (עם/בלי המופע; מרחוק).
// --shots: צילומי יום / לילה / מופע מכמה מרחקים (לתיקייה — docs/v2/skytower/).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { mergeWorldPart } from '../../src/shared/worldload.js';
import { SKY, toWorld, sitePoi, EXTRA, twinCenters, EXTRA_POI } from '../../src/systems/city/skytower/layout.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SHOTS = arg('--shots', '');
let fails = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) fails++; console.log(`${cond ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };

// ---------- א. נתונים (Node) ----------
const dir = path.join(ROOT, 'data', 'world');
const W = JSON.parse(fs.readFileSync(path.join(dir, 'world.json'), 'utf8'));
for (const p of W.parts || []) mergeWorldPart(W, JSON.parse(fs.readFileSync(path.join(dir, p), 'utf8')));
const site = W.buildings.filter((b) => b.block === SKY.block);
const tower = site.find((b) => b.style === 'skytower');
ok('נתונים: 8 בניינים בגוש 191 (מגדל, ביתן, 6 מבני שוק)', site.length === 8 && !!tower && site.filter((b) => b.style === 'souk').length === 6 && site.filter((b) => b.style === 'skylobby').length === 1, site.map((b) => b.id + ':' + b.style).join(' '));
ok('נתונים: המזהים של הבניינים נשמרו (id = מקום במערך)', W.buildings.every((b, i) => b.id === i), W.buildings.length);
const others = Math.max(...W.buildings.filter((b) => !['skytower', 'twin'].includes(b.style)).map((b) => b.h));
const twinsH = Math.max(0, ...W.buildings.filter((b) => b.style === 'twin').map((b) => b.h));
ok('נתונים: המגדל גבוה פי 2 לפחות מכל בניין רגיל, וגבוה מבנייני הציון', tower && tower.h >= others * 2 && tower.h > twinsH * 1.5, `${tower && tower.h} מ' מול ${others} מ' (התאומים ${twinsH})`);
const poi = W.poi.find((p) => p.id === 'sky_tower');
ok('נתונים: המקום sky_tower ("מגדל הרקיע") ליד כביש', poi && poi.name === 'מגדל הרקיע' && Number.isFinite(poi.edge), poi ? `${poi.x},${poi.z} e${poi.edge}` : 'חסר');
ok('נתונים: הכיכר והדקלים', W.areas.some((a) => a.id === 'skytower_plaza') && W.props.trees.filter((t) => t[2] === 'palm' && Math.hypot(t[0] - SKY.C[0], t[1] - SKY.C[1]) < 95).length >= 20);
// משימות: אף יעד/נקודה של משימה לא בתוך המגרש
const inLotLocal = (x, z) => { const dx = x - SKY.C[0], dz = z - SKY.C[1], ca = Math.cos(SKY.ang), sa = Math.sin(SKY.ang); return Math.abs(dx * ca - dz * sa) < SKY.lotV && Math.abs(dx * sa + dz * ca) < SKY.lotS; };
let hits = [];
const walk = (o, f) => { if (Array.isArray(o)) { if (o.length >= 2 && typeof o[0] === 'number' && typeof o[1] === 'number' && inLotLocal(o[0], o[o.length === 3 ? 2 : 1])) hits.push(f); o.forEach((x) => walk(x, f)); } else if (o && typeof o === 'object') { if (typeof o.x === 'number' && typeof o.z === 'number' && inLotLocal(o.x, o.z)) hits.push(f + ':' + (o.id || '')); for (const k in o) walk(o[k], f); } };
for (const d of ['story', 'activities', 'jobs']) for (const f of fs.readdirSync(path.join(ROOT, 'data', d))) if (f.endsWith('.json')) walk(JSON.parse(fs.readFileSync(path.join(ROOT, 'data', d, f), 'utf8')), d + '/' + f);
ok('נתונים (שלב 2): התאומים, הכיפה והגלגל; 4 מקומות חדשים ליד כביש', W.buildings.filter((b) => b.style === 'twin').length === 2 && W.buildings.some((b) => b.lm === 'dome') && W.buildings.some((b) => b.lm === 'wheel') && EXTRA_POI.every((q) => W.poi.some((p) => p.id === q.id && Number.isFinite(p.edge))),
  EXTRA_POI.map((q) => q.id).join(','));
{
  const st = W.poi.find((p) => p.id === 'stadium'), dist = W.districts.find((d) => d.id === 'sports');
  const names = JSON.stringify([W.districts, W.poi, W.rail, W.bus, W.roads.edges.map((e) => e.name), W.areas.map((a) => a.name)]);
  ok('היכל התערוכות: השם במקום, ברובע ובתחנה; אין "אצטדיון" ו"קריית הספורט" בשמות', st && st.name === 'היכל התערוכות' && dist && dist.name === 'קריית התערוכות' && !/אצטדיון|קריית הספורט/.test(names), `${st && st.name} · ${dist && dist.name}`);
}
ok('נתונים: אין נקודה של משימה/פעילות בתוך המגרש', hits.length === 0, hits.slice(0, 5).join(' '));

// ---------- ב. בדפדפן ----------
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ headless: !process.argv.includes('--headed'), args: process.env.TC3D_GPU ? ['--use-gl=angle', '--ignore-gpu-blocklist'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function open(q, vw = 960, vh = 540) {
  const page = await browser.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); if (m.type() === 'warning' && /מגדל הרקיע/.test(m.text())) errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${server.url}?test&${q}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
  return { page, errs };
}
const [lx, lz] = toWorld(0, 30), [vx, vz] = toWorld(SKY.view[0], SKY.view[1]), [tx, tz] = toWorld(SKY.T[0], SKY.T[1]);
try {
  const { page, errs } = await open('tod=12');
  const r = await page.evaluate(([lx, lz, tx, tz, vx, vz, tw, dm, wh]) => {
    const T = window.__TC3D, C = T.api('city'), sk = C.skytower && C.skytower(), R0 = T.api('render');
    const out = { status: T.statuses().city, landmarks: T.state().city.landmarks, info: sk ? sk.info() : null };
    const ids = (x, z, r) => (C.collidersNear(x, z, r) || []).map((b) => b.id);
    out.colTower = ids(tx, tz, 4);
    out.colTwins = tw.map((c) => ids(c[0], c[1], 3));
    out.colDome = ids(dm[0], dm[1], 3);
    const stp = T.api('world').poi('stadium');
    out.expo = { poi: stp && stp.name, brandsSports: (() => { try { const b = T.api('city').brands ? T.api('city').brands() : null; return b && b.sports ? b.sports() : null; } catch (e) { return 'err'; } })() };
    const sk2 = C.skytower();
    R0.setCameraOverride({ x: wh[0] + 120, y: 40, z: wh[1] + 60, lx: wh[0], ly: 30, lz: wh[1], fov: 55 });
    T.step(2); const w0 = sk2.info().extras; T.step(600); const w1 = sk2.info().extras;
    out.wheel = { a0: w0.wheelAngle, a1: w1.wheelAngle, vis: w1.wheelVisible }; out.colLake = ids(lx, lz, 3); out.colView = ids(vx, vz, 1.5);
    out.poi = T.api('world').poi('sky_tower');
    const um = T.state().ui && T.state().ui.map;
    out.mapPoi = um ? um.sky : null;
    return out;
  }, [lx, lz, tx, tz, vx, vz, twinCenters(), EXTRA.dome.C, EXTRA.wheel.C]);
  ok('city פעיל', r.status === 'ok', r.status);
  const parts = ['skytower', 'souk', 'skylobby', 'lake', 'water', 'beacon', 'show', 'impostor', 'twins', 'dome', 'wheel', 'sail', 'expo'];
  const lmk = String(r.landmarks || '').split(',');
  ok('כל החלקים נבנו בלי שגיאה', parts.every((p) => lmk.includes(p)) && !lmk.some((p) => /^!(skytower|souk|skylobby|lake|water|beacon|show|impostor|twins|dome|wheel|sail|expo)$/.test(p)), lmk.filter((p) => parts.includes(p.replace('!', ''))).join(','));
  ok('המגדל: גובה הצריח בעולם', r.info && r.info.top - r.info.ground > 470, r.info && (r.info.top - r.info.ground).toFixed(0) + " מ'");
  ok('התנגשות: המגדל (1282)', r.colTower.includes(1282), r.colTower.join(','));
  ok('התנגשות: האגם (לא נכנסים למים)', r.colLake.includes('skytower-lake'), r.colLake.join(','));
  ok('התנגשות: התאומים (1118, 1126) והכיפה', r.colTwins[0].includes(1118) && r.colTwins[1].includes(1126) && r.colDome.length > 0, JSON.stringify([r.colTwins, r.colDome]));
  ok('היכל התערוכות: בלי סמלי קבוצות (sports)', r.expo.poi === 'היכל התערוכות' && !r.expo.brandsSports, JSON.stringify(r.expo));
  ok('הגלגל בטיילת מסתובב', r.wheel.vis && Math.abs(r.wheel.a1 - r.wheel.a0) > 0.1, JSON.stringify(r.wheel));
  ok('נקודת התצפית פנויה (אין קיר)', r.colView.length === 0, r.colView.join(','));
  ok('המקום בעולם', r.poi && r.poi.name === 'מגדל הרקיע');
  ok('במפה ובמיני־מפה (U.map.pois)', r.mapPoi === true, String(r.mapPoi));

  // המופע
  const s = await page.evaluate(([vx, vz]) => {
    const T = window.__TC3D, C = T.api('city'), R = T.api('render'), sk = C.skytower();
    const out = {};
    R.setCameraOverride({ x: vx, y: 8, z: vz + 6, lx: vx, ly: 40, lz: vz - 120, fov: 60 });
    T.step(2); T.render(); out.off = R.stats();
    out.started = sk.startShow(0);
    T.step(1);
    out.s0 = sk.show();
    const seen = new Set(); let maxActive = 0, maxH = 0;
    for (let k = 0; k < 66; k++) { T.step(60); const q = sk.show(); if (q.running) { seen.add(q.seg); maxActive = Math.max(maxActive, q.active); maxH = Math.max(maxH, q.maxH); } }
    out.segs = [...seen]; out.maxActive = maxActive; out.maxH = maxH;
    out.end = sk.show();
    out.restart = sk.startShow(0); T.step(1); T.step(60 * 20); T.render(); out.mid = sk.show();
    T.render(); out.on = R.stats(); const m = sk.jets(); m.visible = false; T.render(); out.off = R.stats(); m.visible = true;
    return out;
  }, [vx, vz]);
  ok('המופע מתחיל', s.started && s.s0 && s.s0.running, JSON.stringify(s.s0));
  ok('המופע: כל הקטעים (גל, קשתות, מרדף, עמודים, נדנוד, בנייה, שיא)', ['גל', 'קשתות', 'מרדף', 'עמודים', 'נדנוד', 'בנייה', 'שיא'].every((x) => s.segs.includes(x)), s.segs.join(','));
  ok('המופע: הסילונים זזים וגבוהים', s.maxActive >= 40 && s.maxH >= 30, `עד ${s.maxActive} סילונים פעילים, גובה עד ${s.maxH.toFixed(1)} מ'`);
  ok('המופע נגמר אחרי ~64 שניות', s.end && !s.end.running, JSON.stringify(s.end));
  ok('המופע: עד 4 קריאות ציור נוספות (רשת אחת — במעבר הראשי ובמעברי ה-post; רק בזמן מופע ליד האגם)', s.on.calls - s.off.calls <= 4, `${s.off.calls} → ${s.on.calls} (משולשים ${s.off.triangles} → ${s.on.triangles})`);
  ok('המופע: הרשת מוצגת בזמן המופע', s.mid.visible === true);

  // התחלה אוטומטית כשמגיעים לאגם (המצלמה ליד התצפית, בלי startShow)
  const a = await page.evaluate(([vx, vz]) => {
    const T = window.__TC3D, sk = T.api('city').skytower(), R = T.api('render');
    T.step(60 * 110); // אחרי סוף המופע הקודם + הצינון (40 שנ')
    R.setCameraOverride({ x: vx + 900, y: 30, z: vz, lx: vx, ly: 20, lz: vz, fov: 60 }); T.step(2);
    R.setCameraOverride({ x: vx, y: 2, z: vz, lx: vx, ly: 20, lz: vz - 100, fov: 60 }); T.step(2);
    const q0 = sk.show(); T.step(60 * 8); const q1 = sk.show();
    return { q0, q1 };
  }, [vx, vz]);
  ok('מגיעים לאגם → המופע מתחיל לבד תוך שניות', a.q1.running, `לפני: ${a.q0.running ? 'רץ' : 'בעוד ' + (a.q0.next - 0).toFixed(0)} · אחרי 8 שנ': ${a.q1.running ? a.q1.seg : 'לא רץ'}`);

  // מרחוק: הצללית — בלי רשתות משלנו מעבר לטווח (חוץ מאורות הצריח)
  const far = await page.evaluate(([tx, tz]) => {
    const T = window.__TC3D, R = T.api('render');
    const g = T.api('render').scene ? null : null; void g;
    R.setCameraOverride({ x: tx + 2600, y: 60, z: tz + 1400, lx: tx, ly: 200, lz: tz, fov: 50 }); T.step(2); T.render(); T.step(1);
    const c = R.camera();
    return { ...R.stats(), sky: T.api('city').skytower().info(), camFar: c.far, dT: Math.hypot(c.position.x - tx, c.position.z - tz) };
  }, [tx, tz]);
  ok('מרחוק (3 ק"מ): קריאות ציור סבירות', far.calls < 400, `${far.calls} קריאות, ${far.triangles} משולשים`);
  ok('מרחוק: הצללית מוצגת כשהמגדל מעבר לטווח הראייה', far.sky && (far.sky.far === (far.camFar < far.dT + 150)), JSON.stringify({ far: far.sky && far.sky.far, camFar: far.camFar, dT: Math.round(far.dT) }));
  ok('בלי שגיאות בקונסול', errs.length === 0, errs.slice(0, 3).join(' | '));
  await page.close();

  // ---------- ג. צילומים ----------
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    const G = 6;
    const cams = [
      { id: '01_skyline_day', tod: 12, cam: { x: tx - 1500, y: 40, z: tz + 1700, lx: tx, ly: 190, lz: tz }, fov: 45 },
      { id: '02_skyline_night', tod: 21.8, cam: { x: tx - 1500, y: 40, z: tz + 1700, lx: tx, ly: 190, lz: tz }, fov: 45 },
      { id: '03_far_river_day', tod: 17.2, cam: { x: tx + 300, y: 12, z: tz + 900, lx: tx, ly: 230, lz: tz }, fov: 55 },
      { id: '04_lake_view_day', tod: 11, cam: { x: toWorld(4, 72)[0], y: G + 1.7, z: toWorld(4, 72)[1], lx: tx, ly: G + 120, lz: tz }, fov: 72 },
      { id: '05_lake_view_dusk', tod: 19.0, cam: { x: toWorld(4, 72)[0], y: G + 1.7, z: toWorld(4, 72)[1], lx: tx, ly: G + 120, lz: tz }, fov: 72 },
      { id: '06_show_day', tod: 15, show: 46, cam: { x: vx + 4, y: G + 3, z: vz + 4, lx: lx, ly: G + 22, lz: lz - 20 }, fov: 62 },
      { id: '07_show_night', tod: 21.5, show: 60, cam: { x: vx + 4, y: G + 3, z: vz + 4, lx: lx, ly: G + 26, lz: lz - 20 }, fov: 62 },
      { id: '08_show_night_wide', tod: 21.5, show: 35, cam: { x: toWorld(30, 170)[0], y: 110, z: toWorld(30, 170)[1], lx: lx, ly: G + 25, lz: lz - 20 }, fov: 55 },
      { id: '09_aerial_day', tod: 16.5, cam: { x: tx + 260, y: 240, z: tz + 330, lx: tx, ly: 60, lz: tz + 40 }, fov: 50 },
      { id: '10_tower_up_night', tod: 22, cam: { x: tx + 70, y: G + 2, z: tz + 60, lx: tx, ly: G + 260, lz: tz }, fov: 70 },
      { id: '11_souk_arcade', tod: 17.5, cam: { x: toWorld(-21, 10)[0], y: G + 1.7, z: toWorld(-21, 10)[1], lx: toWorld(-27, 40)[0], ly: G + 4, lz: toWorld(-27, 40)[1] }, fov: 65 },
      { id: '13_twins_day', tod: 14, cam: { x: twinCenters()[0][0] - 150, y: 30, z: twinCenters()[0][1] - 260, lx: EXTRA.twins.M[0], ly: 140, lz: EXTRA.twins.M[1] }, fov: 55 },
      { id: '14_twins_night', tod: 21.8, cam: { x: twinCenters()[0][0] - 150, y: 30, z: twinCenters()[0][1] - 260, lx: EXTRA.twins.M[0], ly: 140, lz: EXTRA.twins.M[1] }, fov: 55 },
      { id: '15_dome_day', tod: 15.5, cam: { x: EXTRA.dome.C[0] + 70, y: 32, z: EXTRA.dome.C[1] + 130, lx: EXTRA.dome.C[0], ly: 20, lz: EXTRA.dome.C[1] }, fov: 55 },
      { id: '15b_dome_night', tod: 21.5, cam: { x: EXTRA.dome.C[0] + 70, y: 32, z: EXTRA.dome.C[1] + 130, lx: EXTRA.dome.C[0], ly: 20, lz: EXTRA.dome.C[1] }, fov: 55 },
      { id: '16_wheel_day', tod: 16, cam: { x: 985, y: 5, z: 1478, lx: 880, ly: 34, lz: 1452 }, fov: 62 },
      { id: '17_wheel_night', tod: 21.5, cam: { x: 985, y: 5, z: 1478, lx: 880, ly: 34, lz: 1452 }, fov: 62 },
      { id: '18_sail_day', tod: 17.5, cam: { x: 925, y: 6, z: 1760, lx: 778, ly: 70, lz: 1700 }, fov: 55 },
      { id: '19_sail_night', tod: 21.8, cam: { x: 925, y: 6, z: 1760, lx: 778, ly: 70, lz: 1700 }, fov: 55 },
      { id: '20_expo_day', tod: 15, cam: { x: 3400, y: 30, z: 3300, lx: 3100, ly: 10, lz: 3390 }, fov: 58 },
      { id: '21_expo_night', tod: 21.5, cam: { x: 3400, y: 30, z: 3300, lx: 3100, ly: 10, lz: 3390 }, fov: 58 },
      { id: '12_street_approach', tod: 13, cam: { x: toWorld(-60, 150)[0], y: G + 1.6, z: toWorld(-60, 150)[1], lx: tx, ly: G + 120, lz: tz }, fov: 65 },
    ];
    const only = (arg('--only', '') || '').split(',').filter(Boolean);
    for (const c of cams.filter((q) => !only.length || only.some((o) => q.id.startsWith(o)))) {
      const { page: p2, errs: e2 } = await open('tod=' + c.tod, 1600, 900);
      await p2.waitForTimeout(1200);
      const url = await p2.evaluate(([c]) => {
        const T = window.__TC3D, R = T.api('render'), sk = T.api('city').skytower();
        R.setCameraOverride({ ...c.cam, fov: c.fov });
        T.step(2);
        if (c.show != null) { sk.startShow(0); T.step(1); T.step(Math.round(60 * c.show)); }
        T.step(2); T.render();
        return R.canvas().toDataURL('image/jpeg', 0.8); // באותה משימה מיד אחרי הציור (בלי preserveDrawingBuffer)
      }, [c]);
      fs.writeFileSync(path.join(SHOTS, c.id + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
      const st = await p2.evaluate(() => window.__TC3D.api('render').stats());
      console.log(`  צילום ${c.id}: ${st.calls} קריאות, ${st.triangles} משולשים${e2.length ? ' · שגיאות: ' + e2.slice(0, 2).join(' | ') : ''}`);
      await p2.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
void sitePoi;
