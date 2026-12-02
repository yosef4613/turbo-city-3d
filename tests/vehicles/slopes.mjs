#!/usr/bin/env node
// שיפועים בעיר (סבב 4, משוב הבעלים: "הרכב צריך לזהות עלייה ולהטות את הרכב למעלה, ולא להמשיך באותה זווית ורק לעלות"):
// נהג אוטומטי שלוחץ על המקשים (W/S/A/D, כמו שחקן) נוסע על הגשר התלוי מעל הנהר, על גשר האי הארוך ועל הרחוב התלול
// והמפותל בגבעות. בכל דגימה: telemetry.pitch מול השיפוע של הכביש (המיתר בין הסרן הקדמי לאחורי — סיפון הגשר
// דרך city.heightOnRoad, אחרת world.heightAt). היעד: סטייה < 2° מהשיפוע (בהשהיה של עד 0.25 שנ׳ — בשבירות של הכביש
// הרכב מסתובב אחריהן בהדרגה). מדרגות (‎> 12 ס"מ) ושבירות חדות (‎> 12% במטר) בכביש — פגמים של הכביש (קצות גשרים; מכונת
// הכבישים מתקנת): מדלגים עליהם ומדווחים (מיקום וגובה). וגם: בלם יד מ-80 קמ"ש עוצר מהר.
// צריך dist בנוי. שימוש: node tests/vehicles/slopes.mjs [--no-build] [--car sedan]
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const CAR = arg('--car', 'sedan');
if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

const server = await serve(path.join(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let code = 1;
try {
  const page = await browser.newPage({ viewport: { width: 160, height: 100 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(`${server.url}?test&nosave&nomenu&seed=3&tod=12`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });

  // עזרים בדף: בחירת הכבישים, נהג אוטומטי במקשים, מדידה
  const routes = await page.evaluate((car) => {
    const T = window.__TC3D, A = (id) => T.api(id), V = A('vehicles'), P = A('player'), C = A('city'), W = A('world');
    const g = C.roadGraph();
    const len = (p) => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; };
    const rise = (e) => { let m = 0; for (const q of e.pts) { const y = C.heightOnRoad(q[0], q[1]); if (y != null) m = Math.max(m, y - W.heightAt(q[0], q[1])); } return m; };
    const bridges = g.edges.filter((e) => e.bridge && len(e.pts) > 80 && rise(e) > 5);
    const susp = bridges.filter((e) => e.bridge === 'suspension' || e.bridgeType === 'suspension').sort((a, b) => len(b.pts) - len(a.pts))[0] || bridges[0];
    const long = bridges.slice().sort((a, b) => len(b.pts) - len(a.pts))[0];
    // הרחוב התלול והמפותל: שיפוע ממוצע גבוה ופניות
    let hill = null, best = 0;
    for (const e of g.edges) {
      if (e.bridge || e.cls === 'dirt') continue;
      const p = e.pts, L = len(p); if (L < 150) continue;
      let climb = 0, turn = 0;
      for (let i = 1; i < p.length; i++) {
        climb += Math.abs(W.heightAt(p[i][0], p[i][1]) - W.heightAt(p[i - 1][0], p[i - 1][1]));
        if (i > 1) { const h0 = Math.atan2(p[i - 1][0] - p[i - 2][0], p[i - 1][1] - p[i - 2][1]), h1 = Math.atan2(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); turn += Math.abs(Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0))); }
      }
      const sc = (climb / L) * (turn > 1.5 ? 1.5 : 1);
      if (sc > best) { best = sc; hill = e; }
    }
    // כביש ישר וארוך בלי שיפוע — לבלם היד
    let flat = null, bl = 0;
    for (const e of g.edges) {
      if (e.bridge) continue;
      const p = e.pts, L = len(p); if (L < 260) continue;
      const a = p[0], b = p[p.length - 1];
      const straight = Math.hypot(b[0] - a[0], b[1] - a[1]) / L;
      const dh = Math.abs(W.heightAt(b[0], b[1]) - W.heightAt(a[0], a[1])) / L;
      if (straight > 0.995 && dh < 0.01 && L > bl) { bl = L; flat = e; }
    }
    const pack = (e) => (e ? { id: e.id, pts: e.pts, L: Math.round(len(e.pts)), type: e.bridge || null } : null);
    const H = (window.__SL = { car, vid: null });
    // פני הכביש: הסיפון (אם יש) או הקרקע — הגבוה מביניהם (כמו הפיזיקה)
    H.surf = (x, z) => { const t = W.heightAt(x, z); const b = C.heightOnRoad(x, z); return b != null && b > t - 0.5 ? Math.max(b, t) : t; };
    // מדרגה בכביש בין הסרן האחורי (‎-1 מ') לקדמי (‎+1 מ'): קפיצה של ‎> 12 ס"מ בין דגימות של 0.5 מ' — באג של הכביש
    // (קצות גשרים; מכונת הכבישים מתקנת). שם אי אפשר "לעקוב אחרי השיפוע", ולכן הדגימות האלה לא נספרות — ומדווחות.
    // וגם שבירה חדה: שינוי שיפוע של ‎> 12% בין מטר למטר (למשל ‎-20% → מישור בתחילת גשר) — גם זה פגם של הכביש
    H.step = (x, z, fx, fz, half) => {
      let prev = null, worst = 0, ps = null, kink = 0;
      for (let d = -half - 2; d <= half + 2.01; d += 0.5) {
        const y = H.surf(x + fx * d, z + fz * d);
        if (prev != null) worst = Math.max(worst, Math.abs(y - prev));
        prev = y;
      }
      for (let d = -half - 2; d <= half + 1.01; d += 1) {
        const s = H.surf(x + fx * (d + 1), z + fz * (d + 1)) - H.surf(x + fx * d, z + fz * d);
        if (ps != null) kink = Math.max(kink, Math.abs(s - ps));
        ps = s;
      }
      return kink > 0.12 ? Math.max(worst, 0.121) : worst;
    };
    H.steps = [];
    H.place = (pts, rev) => {
      const R = rev ? pts.slice().reverse() : pts.slice();
      // מתחילים 40 מ' לפני הקטע, בהמשך הקו שלו (על הכביש שמוביל אליו)
      const [x0, z0] = R[0], [x1, z1] = R[1];
      const d = Math.hypot(x1 - x0, z1 - z0) || 1, ux = (x1 - x0) / d, uz = (z1 - z0) / d;
      const sx = x0 - ux * 40, sz = z0 - uz * 40;
      const nr = C.nearestRoad(sx, sz, 30);
      const st = nr && Math.hypot(nr.x - sx, nr.z - sz) < 12 ? { x: nr.x, z: nr.z } : { x: x0, z: z0 };
      const heading = Math.atan2(ux, -uz);
      H.route = [[st.x, st.z], ...R];
      if (H.vid) { V.despawn(H.vid); H.vid = null; }
      if (P.mode() === 'drive') P.exit(true);
      T.step(10);
      P.teleport(st.x + 3, st.z + 3, heading); T.step(3);
      H.vid = V.spawn(H.car, { x: st.x, z: st.z, heading }, { driver: 'none' });
      T.step(3); P.enter(H.vid);
      for (let i = 0; i < 60 && P.mode() !== 'drive'; i++) T.step(10);
      T.step(20);
      A('render').setCameraOverride({ x: st.x, y: 3000, z: st.z, lx: st.x, ly: 6000, lz: st.z + 1, fov: 10 });
      H.wp = 1; H.samples = []; H.air = 0; H.t = 0; H.stepAt = null; H.steps = []; H.hist = [];
      return P.mode();
    };
    // נוסעים לאורך הקטע במהירות יעד, מקלידים כמו שחקן; דוגמים כל 2 צעדים
    H.drive = (vT, maxSteps) => {
      const I = T.input, info = V.spec(H.car);
      const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      const R = H.route;
      for (let k = 0; k < maxSteps; k += 2) {
        const me = P.position(), kmh = Math.abs(me.kmh);
        while (H.wp < R.length - 1 && Math.hypot(R[H.wp][0] - me.x, R[H.wp][1] - me.z) < 7) H.wp++;
        const end = R[R.length - 1];
        if (H.wp >= R.length - 1 && Math.hypot(end[0] - me.x, end[1] - me.z) < 8) { I.clear(); return 'done'; }
        const [tx, tz] = R[Math.min(H.wp, R.length - 1)];
        const err = wrap(Math.atan2(tx - me.x, -(tz - me.z)) - me.heading);
        const vt = Math.abs(err) > 0.4 ? Math.min(vT, 25) : vT;
        I.clear();
        if (kmh < vt - 2) I.hold('up'); else if (kmh > vt + 6) I.hold('down');
        if (err > 0.03) I.hold('right'); else if (err < -0.03) I.hold('left');
        T.step(2);
        H.t += 2 / 60;
        const v = V.get(H.vid), tel = V.telemetry(H.vid);
        const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), hb = info.wb / 2;
        // מדרגה בכביש — מדלגים עליה ועל 10 המטרים שאחריה (הרכב "נוחת" ממנה), ורושמים אותה
        const stp = H.step(v.x, v.z, fx, fz, hb);
        if (stp > 0.12) { if (!H.stepAt || Math.hypot(v.x - H.stepAt.x, v.z - H.stepAt.z) > 4) H.steps.push({ x: Math.round(v.x), z: Math.round(v.z), h: Math.round(stp * 100) / 100 }); H.stepAt = { x: v.x, z: v.z }; }
        if (H.stepAt && Math.hypot(v.x - H.stepAt.x, v.z - H.stepAt.z) < 15) continue;
        if (H.t < 2) continue; // התייצבות אחרי ההצבה והזינוק
        if (!tel.onGround) { H.air++; continue; }
        if (kmh < 5) continue;
        // הצפוי: המיתר בין הסרן הקדמי לאחורי על פני הכביש
        const hf = H.surf(v.x + fx * hb, v.z + fz * hb), hr = H.surf(v.x - fx * hb, v.z - fz * hb);
        const exp0 = (Math.atan2(hf - hr, info.wb) * 180) / Math.PI;
        // השיפוע משתנה בבת אחת בשבירה של הכביש (למשל מישור → 10% בחצי מטר); רכב אמיתי מסתובב אחריו — "האף מתרומם
        // בהדרגה". לכן: הסטייה מהשיפוע הקרוב ביותר שהיה ב-0.25 השניות האחרונות (8 דגימות)
        H.hist.push(exp0); if (H.hist.length > 8) H.hist.shift();
        let exp = exp0; for (const e of H.hist) if (Math.abs(tel.pitch - e) < Math.abs(tel.pitch - exp)) exp = e;
        H.samples.push([tel.pitch, exp, kmh, Math.round(v.x * 10) / 10, Math.round(v.z * 10) / 10, Math.round(hf * 100) / 100, Math.round(hr * 100) / 100, v.heading]);
      }
      I.clear();
      return 'steps';
    };
    H.stats = () => {
      const d = H.samples.map((s) => Math.abs(s[0] - s[1])).sort((a, b) => a - b);
      const slope = Math.max(0, ...H.samples.map((s) => Math.abs(s[1])));
      return { n: d.length, max: d.length ? d[d.length - 1] : 0, p95: d.length ? d[Math.floor(d.length * 0.95)] : 0, slope, air: H.air, steps: H.steps.slice() };
    };
    return { susp: pack(susp), long: pack(long), hill: pack(hill), flat: pack(flat) };
  }, CAR);
  console.log('הכבישים:', JSON.stringify({ susp: routes.susp && [routes.susp.id, routes.susp.L, routes.susp.type], long: routes.long && [routes.long.id, routes.long.L, routes.long.type], hill: routes.hill && [routes.hill.id, routes.hill.L], flat: routes.flat && [routes.flat.id, routes.flat.L] }));

  const legs = [
    // [שם, קטע, הפוך, מהירות, שיפוע מזערי שחייב להימדד]. סבב 5: סיפוני הגשרים נבנו מחדש בשיפוע עדין (≤ 6.6%,
    // כ-1.5°–2.5° בפועל), ולכן על הגשרים הדרישה 1° — מספיק כדי לוודא שהרכב באמת נוטה
    ['הגשר התלוי מעל הנהר', routes.susp, false, 50, 1],
    ['הגשר התלוי — בכיוון השני', routes.susp, true, 50, 0],
    ['גשר האי הארוך', routes.long, false, 60, 1],
    ['הרחוב התלול והמפותל בגבעות — עלייה', routes.hill, false, 35, 3],
    ['הרחוב התלול והמפותל בגבעות — ירידה', routes.hill, true, 35, 3],
  ];
  const allSteps = [];
  const only = arg('--only', '');
  for (const [name, r, rev, vT, minSlope] of legs.filter((l, i) => !only || only.split(',').includes(String(i + 1)))) {
    if (!r) { ok(name + ': נמצא בעיר', false); continue; }
    const mode = await page.evaluate(({ pts, rev }) => window.__SL.place(pts, rev), { pts: r.pts, rev });
    let st = 'steps';
    for (let i = 0; i < 14 && st !== 'done'; i++) st = await page.evaluate((vT) => window.__SL.drive(vT, 300), vT);
    const s = await page.evaluate(() => window.__SL.stats());
    if (argv.includes('--debug')) {
      const worst = await page.evaluate(() => { const H = window.__SL, T = window.__TC3D, C = T.api('city'), W = T.api('world'); return H.samples.map((s, i) => [Math.abs(s[0] - s[1]), i, s]).sort((a, b) => b[0] - a[0]).slice(0, 6).map(([d, i, s]) => { const prof = []; for (let k = -6; k <= 6; k += 1) { const x = s[3] + Math.sin(s[7]) * k, z = s[4] - Math.cos(s[7]) * k; const b = C.heightOnRoad(x, z), t = W.heightAt(x, z); prof.push((b != null ? 'B' + b.toFixed(2) : '') + '/T' + t.toFixed(2)); } return { d: +d.toFixed(2), i, pitch: s[0], exp: +s[1].toFixed(2), kmh: Math.round(s[2]), x: s[3], z: s[4], prof: prof.join(' ') }; }); });
      for (const w of worst) console.log('   ', JSON.stringify(w));
    }
    ok(`${name}: הרכב נוטה עם הכביש (סטייה < 2°)`, mode === 'drive' && st === 'done' && s.n > 40 && s.max < 2 && s.slope >= minSlope && s.air === 0, `סטייה מרבית ${s.max.toFixed(2)}° (95%: ${s.p95.toFixed(2)}°), שיפוע עד ${s.slope.toFixed(1)}°, ${s.n} דגימות, באוויר ${s.air} צעדים${st !== 'done' ? ', לא הגיע לסוף' : ''}`);
    if (s.steps.length) { allSteps.push(...s.steps.map((x) => ({ ...x, where: name }))); console.log(`   ⚠ מדרגות בכביש (לא נספרו; למכונת הכבישים): ${s.steps.map((x) => `(${x.x},${x.z}) ${x.h} מ'`).join(' · ')}`); }
  }
  // בלם יד מ-80 קמ"ש על כביש ישר אמיתי
  if (routes.flat) {
    const res = await page.evaluate((pts) => {
      const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), H = window.__SL, I = T.input;
      H.place(pts, false);
      for (let i = 0; i < 60 * 25 && Math.abs(P.position().kmh) < 80; i += 2) H.drive(120, 2);
      const a = V.get(H.vid), k0 = Math.abs(a.kmh);
      let n = 0; for (; n < 60 * 10; n++) { I.clear(); I.hold('handbrake'); T.step(1); if (Math.abs(V.get(H.vid).speed) < 0.3) break; }
      I.clear();
      const b = V.get(H.vid);
      return { k0, dist: Math.hypot(b.x - a.x, b.z - a.z), t: n / 60 };
    }, routes.flat.pts);
    // 80→0: ‏(80/100)² × 35–40 מ' ≈ 22–26 מ'
    ok('רווח (בלם יד) מ-80 קמ"ש על כביש בעיר: עוצר מהר', res.k0 >= 75 && res.dist < 30, `${res.k0.toFixed(0)} קמ"ש → 0 ב-${res.dist.toFixed(1)} מ', ${res.t.toFixed(2)} שנ׳`);
  } else ok('כביש ישר לבדיקת בלם היד', false);
  ok('אין שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
  code = results.every((r) => r.pass) ? 0 : 1;
} catch (e) {
  console.error(e);
} finally {
  await browser.close();
  server.close();
}
console.log(`\nשיפועים: ${results.filter((r) => r.pass).length}/${results.length} עברו`);
process.exit(code);
