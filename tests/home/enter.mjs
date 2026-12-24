#!/usr/bin/env node
// r9-home — "יש את הבית שלי אבל אין איך להיכנס": ממשחק חדש (?test) — הבית במפה ובמיני־מפה ("הבית שלי"), יעד GPS מהטלפון
// (לחיצה על "הבית שלי" ביעדים המהירים) → מסלול על הכבישים; בוט נוהג (הפיזיקה האמיתית) ב-400 המטרים האחרונים של המסלול,
// עוצר, יוצא ב-E והולך לדלת → הנחיה גדולה → כניסה ב-F; הליכה בפנים; יציאה (חוזרים לדלת, לא תקועים) → E לא מכניס הביתה,
// F כן → יציאה ב-E; E ליד הדלת עם רכב צמוד → לרכב (לא הביתה); מהרכב שעצר ליד הבית — F; חזרה לנהיגה. אין שגיאות.
// (המקשים כמו במשחק הקודם, 13.12: E — כניסה ויציאה מרכב, F — תפריט המקום)
// שימוש: node tests/home/enter.mjs [--no-build]
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(240000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });

  // עזרים בדף: הליכה לנקודה (מכוונים את הדמות ואת המצלמה ומחזיקים "קדימה"), ההנחיה הגדולה
  await page.evaluate(() => {
    const T = window.__TC3D, A = (id) => T.api(id);
    const H = (window.__H = {});
    // מקומי (של הבית) → עולם — כמו home.toWorld (info.x/z = המקומי ‎(-4, 0))
    H.w = (x, z) => { const i = A('home').neighbor.info(), c = Math.cos(i.rotY), s = Math.sin(i.rotY), o = [i.x - (-4) * c, i.z + (-4) * s]; return { x: o[0] + x * c + z * s, z: o[1] - x * s + z * c }; };
    // צועדים בכיוון h עד שהתנאי מתקיים (הדלת בהליכה — core/walkdoor.js)
    H.go = (h, cond, max = 500) => { const P = A('player'), p = P.position(); P.teleport(p.x, p.z, ((h % 6.2831853) + 6.2831853) % 6.2831853, p.y); T.input.hold('up'); let n = 0; for (; n < max && !cond(); n++) T.step(1); T.input.release('up'); T.step(3); return cond(); };
    H.prompt = () => { const e = document.querySelector('.tcui .actprompt.on'); return e ? e.textContent : null; };
    H.walkTo = (x, z, maxSteps = 900, r = 1.0) => {
      const P = A('player');
      for (let n = 0; n < maxSteps; n += 10) {
        const p = P.position();
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < r) { T.input.release('up'); return { ok: true, d, n }; }
        let h = Math.atan2(x - p.x, -(z - p.z)); if (h < 0) h += Math.PI * 2;
        P.teleport(p.x, p.z, h, p.y); // מסובבים במקום (כיוון ההליכה = כיוון המצלמה)
        T.input.hold('up'); T.step(10);
      }
      T.input.release('up');
      const p = P.position();
      return { ok: false, d: Math.hypot(x - p.x, z - p.z) };
    };
  });

  // 1) ממשחק חדש: הבית במפה, במיני־מפה וב-GPS של הטלפון
  const s1 = await page.evaluate(() => {
    const T = window.__TC3D; T.step(5);
    const p = T.api('player').position(), d = T.api('home').info().door;
    T.api('ui').openPhone('map'); T.step(1);
    const btn = document.querySelector('.phone-wrap [data-id="d_player_home"]');
    const label = btn ? btn.textContent : null;
    if (btn) btn.click();
    T.step(1);
    T.api('ui').closePhone(); T.step(1);
    return { mode: T.api('player').mode(), dist: Math.round(Math.hypot(p.x - d.x, p.z - d.z)), map: T.state().ui.map, label, gps: T.state().ui.gps, route: T.api('ui').gps(), door: d };
  });
  ok('משחק חדש — ברכב, רחוק מהבית', s1.mode === 'drive' && s1.dist > 1000, `${s1.dist} מ'`);
  ok('"הבית שלי" במפה ובמיני־מפה', s1.map && s1.map.home === true, JSON.stringify(s1.map));
  ok('בטלפון: "הבית שלי" ביעדים המהירים', !!s1.label && s1.label.includes('הבית שלי'), s1.label);
  const end = s1.route && s1.route.pts[s1.route.pts.length - 1];
  const endD = end ? Math.hypot(end[0] - s1.door.x, end[1] - s1.door.z) : 1e9;
  ok('GPS: מסלול על הכבישים עד ליד הבית', s1.gps && s1.gps.onRoads && s1.route && s1.route.pts.length > 5 && endD < 60, `אורך ${s1.gps && s1.gps.len} מ', ${s1.route && s1.route.pts.length} נק', הסוף ${Math.round(endD)} מ' מהדלת`);

  // 2) הבוט נוהג ב-~400 המטרים האחרונים של מסלול ה-GPS (פיזיקה אמיתית, בלי תנועה ומשטרה), עוצר
  const drv = await page.evaluate((route) => {
    const T = window.__TC3D, A = (id) => T.api(id), P = A('player'), V = A('vehicles');
    A('traffic').setDensity(0); const PO = A('police'); if (PO && PO.setEnabled) PO.setEnabled(false);
    const pts = route.pts;
    let acc = 0, i0 = pts.length - 1;
    while (i0 > 0 && acc < 400) { acc += Math.hypot(pts[i0][0] - pts[i0 - 1][0], pts[i0][1] - pts[i0 - 1][1]); i0--; }
    const hd = (a, b) => { let h = Math.atan2(b[0] - a[0], -(b[1] - a[1])); if (h < 0) h += Math.PI * 2; return h; };
    P.teleport(pts[i0][0], pts[i0][1], hd(pts[i0], pts[Math.min(pts.length - 1, i0 + 1)]));
    const vid = P.vehicle();
    for (let k = 0; k < 20; k++) { V.setControls(vid, { throttle: 0, brake: 0, steer: 0, handbrake: 1 }); T.input.tap('__noop'); }
    A('traffic').clearArea(pts[i0][0], pts[i0][1], 800);
    let idx = i0, steps = 0, stuck = 0, rescues = 0;
    const last = pts[pts.length - 1];
    const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
    for (; steps < 6000; steps++) {
      const g = V.get(vid);
      for (let k = idx; k < Math.min(pts.length, idx + 8); k++) if (Math.hypot(pts[k][0] - g.x, pts[k][1] - g.z) < Math.hypot(pts[idx][0] - g.x, pts[idx][1] - g.z)) idx = k;
      const dEnd = Math.hypot(last[0] - g.x, last[1] - g.z);
      // מטרה 9 מ' קדימה לאורך המסלול
      let j = idx, L = 0;
      while (j < pts.length - 1 && L < 9) { L += Math.hypot(pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1]); j++; }
      const want = Math.atan2(pts[j][0] - g.x, -(pts[j][1] - g.z));
      const steer = Math.max(-1, Math.min(1, wrap(want - g.heading) * 1.6));
      const vT = dEnd < 6 ? 0 : Math.min(12, 2 + dEnd * 0.5);
      const v = g.speed;
      const stop = dEnd < 6 || idx >= pts.length - 1;
      V.setControls(vid, { throttle: !stop && v < vT ? 0.55 : 0, brake: v > vT + 1 || (stop && v > 0.5) ? 0.6 : 0, steer, handbrake: stop && Math.abs(v) < 0.6 ? 1 : 0, boost: 0 });
      T.input.tap('__noop');
      if (stop && Math.abs(v) < 0.3) break;
      if (Math.abs(v) < 0.5 && steps > 120 && !stop) stuck++; else stuck = 0;
      if (stuck > 180) { rescues++; stuck = 0; const k = Math.min(pts.length - 2, idx + 6); P.teleport(pts[k][0], pts[k][1], hd(pts[k], pts[k + 1])); }
    }
    T.step(2);
    const g = V.get(vid), d = A('home').info().door;
    return { steps, rescues, kmh: Math.round(Math.abs(g.speed) * 3.6), toDoor: Math.round(Math.hypot(g.x - d.x, g.z - d.z)), toEnd: Math.round(Math.hypot(g.x - last[0], g.z - last[1])), vid };
  }, s1.route);
  // r2-unstuck: ה-GPS מוביל לתחילת השביל מול הרחוב (~25 מ' מהדלת) — הבוט עוצר שם (הוא עוצר כשהנקודה האחרונה במסלול היא הקרובה — עד ~15 מ' לפניה)
  ok('הבוט נסע לפי ה-GPS ועצר בתחילת השביל לבית', drv.kmh < 3 && drv.toEnd < 20 && drv.toDoor < 70 && drv.rescues === 0, JSON.stringify(drv));

  // 3) יוצאים מהרכב ב-E, הולכים לדלת ונכנסים בהליכה, בלי כפתור
  const s3 = await page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player'), Hm = T.api('home'), H = window.__H;
    T.input.tap('use'); T.step(150);
    const mode = P.mode();
    // r3-home8: קודם — הדלת של בית השחקן ("הבית שלי"): נכנסים, ויוצאים
    const d8 = Hm.info().door, p8 = Hm.poi();
    // בית השחקן: השביל מהרחוב (תחילת השביל → לאורך השביל → מול המדרגות → הדלת)
    H.walkTo(p8.x, p8.z, 900, 1.5);
    H.walkTo(p8.x + 30, p8.z, 900, 1.5);
    H.walkTo(d8.x, d8.z + 2.5, 900, 1.2);
    const w8 = H.walkTo(d8.x, d8.z, 900, 1.0);
    T.step(2);
    const pr8 = H.prompt();
    H.go(0, () => Hm.inside());
    const ch8 = Hm.inside() && T.events(10).some((e) => e.type === 'home:entered');
    Hm.exit(); T.step(3);
    // אחר כך — ביקור בבית השכן (הבית של יוסף), שנשאר כמו שהוא
    const d = Hm.neighbor.info().door;
    P.teleport(H.w(-19.5, -19.3).x, H.w(-19.5, -19.3).z, 0); T.step(3);
    // נכנסים מרחוב העננים: החניה, מדרגות החוץ, החצר והדלת (דגם 7)
    const via = [[-13, -19.3], [-8.6, -17], [-8.7, -8.6], [-9.4, -7.2], [-9.6, -5], [-10.05, -1.8], [-10.05, 0.3]].map(([x, z]) => { const q = H.w(x, z); return H.walkTo(q.x, q.z, 700, 0.3).ok; });
    const w = H.walkTo(d.x, d.z, 600, 0.35);
    w.via = via;
    T.step(2);
    const pr = H.prompt(), snap = T.state().ui.prompt;
    H.go(d.heading + Math.PI, () => Hm.inside());
    return { mode, w8, pr8, ch8, w, pr, snap, inside: Hm.inside(), ctrl: P.controlEnabled() };
  });
  ok('הולכים מהשביל עד הדלת של הבית שלי', s3.w8.ok, JSON.stringify(s3.w8));
  ok('בדלת הבית שלי: בלי כפתור — הולכים פנימה', !(s3.pr8 || '').includes('להיכנס') && s3.ch8, String(s3.pr8));
  ok('E — יוצאים מהרכב', s3.mode === 'foot');
  ok('הולכים מהכביש עד הדלת (לא נחסמים)', s3.w.ok, JSON.stringify(s3.w));
  ok('ליד דלת השכן: אין "F — לבקר"', !(s3.pr || '').includes('לבקר'), String(s3.pr));
  ok('חוצים את הסף — נכנסים לבית השכן', s3.inside && s3.ctrl === false);

  // 4) בפנים: הולכים, חוזרים לדלת, יוצאים בהליכה — חוזרים לדלת ולא תקועים
  const s4 = await page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player'), Hm = T.api('home'), H = window.__H;
    const a = T.state().home.walker;
    T.input.hold('up'); T.step(90); T.input.release('up');
    const b = T.state().home.walker;
    Hm.walkTo(-5.4, 0.89, -Math.PI / 2, 'basement'); T.step(2);
    T.input.hold('up'); for (let n = 0; n < 400 && Hm.inside(); n++) T.step(1); T.input.release('up'); T.step(3);
    const pr = H.prompt();
    const d = Hm.neighbor.info().door, p0 = P.position();
    const out = { walked: Math.hypot(b.x - a.x, b.z - a.z), pr, inside: Hm.inside(), ctrl: P.controlEnabled(), atDoor: Math.hypot(p0.x - d.x, p0.z - d.z) };
    // לא תקועים: הולכים 3 שניות לאורך החצר (מול הדלת, 4 מ' ממנה — הגדר)
    P.teleport(p0.x, p0.z, Math.PI, p0.y);
    T.input.hold('up'); T.step(180); T.input.release('up'); T.step(2);
    const p1 = P.position();
    out.moved = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    out.prAway = H.prompt();
    return out;
  });
  ok('הולכים בפנים', s4.walked > 1, s4.walked.toFixed(2));
  ok('אין "לצאת מבית השכן" בהנחיה', !(s4.pr || '').includes('לצאת מבית'), String(s4.pr));
  ok('יוצאים בהליכה — בדלת, עם שליטה', !s4.inside && s4.ctrl && s4.atDoor < 1.5, `atDoor=${s4.atDoor.toFixed(2)}`);
  ok('לא תקועים ביציאה (הולכים מהדלת)', s4.moved > 2.5, s4.moved.toFixed(2));
  ok('ההנחיה נעלמת כשמתרחקים', s4.prAway === null, String(s4.prAway));

  // 5) E ו-F ליד הדלת — לא נכנסים; בהליכה → בפנים; E ו-F ליד הדלת מבפנים — לא יוצאים
  const s5 = await page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player'), Hm = T.api('home'), H = window.__H;
    const d = Hm.neighbor.info().door;
    H.walkTo(d.x, d.z, 600, 0.35); T.step(2);
    T.input.tap('use'); T.step(5);
    const inE = Hm.inside(), modeE = P.mode();
    T.input.tap('action'); T.step(5);
    const inF = Hm.inside();
    { const U = T.api('ui'); U.closePhone && U.closePhone(); T.step(3); }
    const walked = H.go(d.heading + Math.PI, () => Hm.inside());
    Hm.walkTo(-6.9, 0.89, Math.PI / 2, 'basement'); T.step(2);
    T.input.tap('use'); T.step(5); T.input.tap('action'); T.step(5);
    const stay = Hm.inside(); Hm.exit(); T.step(3);
    return { inE, modeE, inF, walked, stay, mode: P.mode() };
  });
  ok('E ליד הדלת ברגל (בלי רכב) — לא נכנסים לבית השכן, נשארים ברגל', !s5.inE && s5.modeE === 'foot');
  ok('F ליד הדלת ברגל — לא נכנסים; בהליכה — כן', !s5.inF && s5.walked);
  ok('E ו-F ליד הדלת מבפנים — לא יוצאים', s5.stay && s5.mode === 'foot');

  // 6) רכב צמוד לדלת: E → לרכב (לא הביתה); בתוך הרכב שעצר ליד הבית: ההנחיה היחידה — E, לצאת מהרכב; F לא מכניס
  const s6 = await page.evaluate((vid) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), Hm = T.api('home'), H = window.__H;
    const i = Hm.neighbor.info();
    V.teleport(vid, { x: i.parking.x, z: i.parking.z, heading: i.parking.heading }); T.step(20);
    { const q = H.w(-6.4, -13.4); P.teleport(q.x, q.z, i.door.heading); } T.step(3); // בחניה, בצד הנהג
    const prCar = H.prompt();
    T.input.tap('use'); T.step(150);
    const intoCar = P.mode() === 'drive' && !Hm.inside();
    T.step(3);
    const prDrive = H.prompt();
    T.input.tap('action'); T.step(5);
    const inside = Hm.inside();
    T.input.tap('use'); T.step(150);
    const v = V.get(vid);
    return { prCar, intoCar, prDrive, inside, mode: P.mode(), carStays: !!v && v.driver !== 'player' && Math.hypot(v.x - i.parking.x, v.z - i.parking.z) < 3 };
  }, drv.vid);
  ok('רכב צמוד: אין "F — לבקר"', !(s6.prCar || '').includes('לבקר'), String(s6.prCar));
  ok('רכב צמוד: E נכנס לרכב, לא פנימה', s6.intoCar);
  ok('ברכב שעצר ליד בית השכן: "E — לצאת מהרכב", ו-F לא מכניס', !!s6.prDrive && s6.prDrive.includes('E') && s6.prDrive.includes('לצאת מהרכב') && !s6.inside, s6.prDrive);
  ok('E — יוצאים מהרכב, והוא מחכה בחניה', s6.mode === 'foot' && s6.carStays);

  // 7) חזרה לנהיגה: הולכים לרכב, E, נוסעים
  const s7 = await page.evaluate((vid) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), H = window.__H;
    const v = V.get(vid);
    H.walkTo(v.x, v.z, 600, 3.5);
    T.input.tap('use'); T.step(200);
    const mode = P.mode(), veh = P.vehicle();
    T.input.hold('up'); T.step(150); T.input.release('up'); T.step(2);
    return { mode, veh, kmh: Math.abs(P.position().kmh || 0) };
  }, drv.vid);
  ok('חזרה לנהיגה (E ליד הרכב, נוסעים)', s7.mode === 'drive' && s7.veh === drv.vid && s7.kmh > 3, JSON.stringify(s7));

  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e && e.message);
}
await browser.close();
server.close && server.close();
const fail = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - fail}/${results.length} עברו`);
process.exit(fail ? 1 : 0);
