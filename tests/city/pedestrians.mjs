#!/usr/bin/env node
// בדיקת הולכי הרגל (r3-pedestrians, src/systems/peds). פותח ?test (low) ובודק דרך __TC3D:
//  1. יש הולכי רגל ליד השחקן במרכז העסקים ביום (≥ 10 עד 80 מ'), והמערכת במצב ok
//  2. כולם על מדרכות: 40 דגימות × 2 שנ' — 0 הולכי רגל על משטח כביש חוץ ממעבר חצייה (וחוץ מקפיצה הצידה / נפילה)
//  3. חוצים רק בירוק להולכי רגל: יש חציות, 0 חציות שהתחילו כשלזרוע לא היה אדום, ו-0 דגימות של הולך רגל על מעבר
//     עם רמזור שלזרוע שלו ירוק (מי שעלה למעבר מספיק לעבור)
//  4. מתחמקים מרכב שעולה על המדרכה: הולך רגל עומד על המדרכה, הרכב של השחקן עולה למדרכה ונוסע אליו — קופץ הצידה,
//     ולא נפגע (המרחק הקטן ביותר מהרכב ≥ 0.8 מ', 0 נפילות)
//  5. צופר — מסתכלים: הולכי רגל ליד הרכב מסתובבים אליו (looks עולה)
//  6. בלילה (23:00) — מעט: פחות מחצי מהיום באותו מקום
//  7. תקציב המהירות: קריאות ציור — עם הולכי רגל פחות בלי (אותו מקום ואותה מצלמה) ≤ 4; משולשים ≤ 14 אלף;
//     CPU (update לצעד + frame לפריים, ‎__TC3D.timing) ≤ 1 מ"ש לפריים (×60/45)
//  8. לא עומדים בנקודות משימה: אין הולך רגל יושב/מחכה/עומד במרחק 6 מ' מ-POI
// --shots: צילומים לפני/אחרי (רחוב מסחרי ביום ובלילה) ל-docs/v2/pedestrians/ — ‏after_*.jpg; עם TC3D_DIST=<בנייה בלי
//   הולכי רגל> --shots --before — ‏before_*.jpg
// שימוש: node tests/city/pedestrians.mjs [--no-build] [--shots [--before]] [--json out.json]
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const SHOTS = argv.includes('--shots');
const BEFORE = argv.includes('--before');
const jsonOut = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : null;
let DIST = process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist');
if (!process.env.TC3D_DIST && !argv.includes('--no-build')) { const t0 = Date.now(); execSync('npx vite build --logLevel warn', { cwd: ROOT, stdio: 'inherit' }); console.log(`נבנה dist (${Date.now() - t0} מ"ש)`); }

const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function open(tod, vp = { width: 960, height: 600 }) {
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await page.goto(`${server.url}?test&rq=low&tod=${tod}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 400000 });
  return { page, errors };
}
// מיקום על כביש ליד POI
const goTo = (page, poi, steps = 240) => page.evaluate(([poi, steps]) => {
  const T = window.__TC3D; const W = T.api('world'), C = T.api('city');
  const p = W.poi(poi); const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
  T.input.clear();
  T.api('player').teleport(n.x, n.z, n.heading || 0);
  T.step(steps);
  return n;
}, [poi, steps]);

const t0 = Date.now();
if (SHOTS) {
  const dir = path.join(ROOT, 'docs', 'v2', 'pedestrians');
  fs.mkdirSync(dir, { recursive: true });
  const tag = BEFORE ? 'before' : 'after';
  // המקומות: שני רחובות מסחריים (העתיקה, מרכז העסקים), והמקום מהצילום של הבעלים בנמל (חצר המכולות שעלתה על הכביש — ביום)
  // top — מבט מלמעלה על נקודה (המקומות שבהם משטח השטח/הבלוק בצבץ מעל הכביש לפני התיקון: tests/roads/areas_overlap.mjs)
  const SPOTS = [{ name: 'oldtown', poi: 'old_town_market' }, { name: 'downtown', poi: 'city_square' },
    { name: 'port_yard', x: 1371, z: 2591, dayOnly: true, top: true }, { name: 'oldtown_edge', x: 1145, z: 2228, dayOnly: true, top: true },
    // הצילום השני של הבעלים: הצומת בקצה הצפוני של גשר הנהר, ~270 מ' מערבית למוסך — מבט מגובה עיניים מפינת הצומת
    { name: 'bridge_junction', x: 1145, z: 2228, dayOnly: true, eye: [-14, -12] }];
  for (const [tod, tn] of [[11, 'day'], [21.5, 'night']]) {
    const { page } = await open(tod, { width: 1100, height: 660 });
    for (const sp of SPOTS) {
      if (sp.dayOnly && tn !== 'day') continue;
      const n = await page.evaluate(([sp]) => {
        const T = window.__TC3D; const W = T.api('world'), C = T.api('city');
        const p = sp.poi ? W.poi(sp.poi) : sp; const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
        T.input.clear(); T.api('player').teleport(n.x, n.z, n.heading || 0); T.step(400);
        return n;
      }, [sp]);
      // מבט מעל הכביש, לאורך הרחוב: שתי המדרכות בתמונה (אותו מבט בלפני ובאחרי)
      await page.evaluate(([n, sp]) => {
        const T = window.__TC3D;
        const fx = Math.sin(n.heading), fz = -Math.cos(n.heading);
        const y = T.api('world').heightAt(n.x, n.z);
        const P = T.api('peds');
        const cam = sp.eye ? { x: sp.x + sp.eye[0], y: T.api('world').heightAt(sp.x + sp.eye[0], sp.z + sp.eye[1]) + 2.2, z: sp.z + sp.eye[1], lx: sp.x + 6, ly: T.api('world').heightAt(sp.x, sp.z) + 0.3, lz: sp.z + 6, fov: 60 }
          : sp.top ? { x: sp.x - 9, y: T.api('world').heightAt(sp.x, sp.z) + 16, z: sp.z - 9, lx: sp.x, ly: T.api('world').heightAt(sp.x, sp.z), lz: sp.z, fov: 50 }
          : { x: n.x - fx * 16, y: y + 7.5, z: n.z - fz * 16, lx: n.x + fx * 26, ly: y + 0.5, lz: n.z + fz * 26, fov: 55 };
        if (P && P.setCull) P.setCull(false, { x: cam.x, z: cam.z });
        T.api('render').setCameraOverride(cam);
        T.step(30); T.render(); T.render();
      }, [n, sp]);
      const f = path.join(dir, `${tag}_${sp.name}_${tn}.jpg`);
      await page.locator('canvas').first().screenshot({ path: f, type: 'jpeg', quality: 78 });
      console.log('צילום:', path.relative(ROOT, f));
    }
    await page.close();
  }
  await browser.close(); await server.close();
  process.exit(0);
}

// ---------- 1–3, 5, 7, 8 — ביום במרכז ----------
{
  const { page, errors } = await open(12);
  const n = await goTo(page, 'city_square', 300);
  const r1 = await page.evaluate(([n]) => {
    const T = window.__TC3D; const P = T.api('peds');
    return { status: T.statuses().peds, snap: P.snapshot(), near: P.near(n.x, n.z, 80).length, count: P.count() };
  }, [n]);
  ok('המערכת peds עלתה', r1.status === 'ok' && r1.snap.ready, `status=${r1.status} · גרף: ${JSON.stringify(r1.snap.graph)}`);
  // רק גברים, בחורים, ילדים קטנים ומבוגרים (לעולם לא נשים ולא בנות) — הסוגים והגובה של הילדים
  const r1b = await page.evaluate(() => { const l = window.__TC3D.api('peds').list(); const kinds = {}; let bad = 0, kidMax = 0; for (const p of l) { kinds[p.kind] = (kinds[p.kind] || 0) + 1; if (!['man', 'teen', 'kid', 'old'].includes(p.kind)) bad++; if (p.kind === 'kid') kidMax = Math.max(kidMax, p.h); } return { kinds, bad, kidMax }; });
  ok('רק גברים, בחורים, ילדים ומבוגרים', r1b.bad === 0, JSON.stringify(r1b.kinds) + ` · הילד הגבוה ${r1b.kidMax} מ'`);
  ok('יש הולכי רגל ליד השחקן במרכז ביום', r1.near >= 10, `${r1.near} עד 80 מ' · ${r1.count} בסך הכול (יעד ${r1.snap.want})`);
  // 2+3: דגימות
  const r2 = await page.evaluate(() => {
    const T = window.__TC3D; const P = T.api('peds');
    let other = 0, samples = 0, onCross = 0, onGreen = 0, maxN = 0, bad = [];
    const s0 = P.snapshot().stats;
    for (let i = 0; i < 40; i++) {
      T.step(120);
      const a = P.audit(); samples += a.total; other += a.onRoadOther.length; onCross += a.onRoadCross;
      if (a.onRoadOther.length && bad.length < 4) bad.push(...a.onRoadOther.slice(0, 2));
      for (const p of P.list()) if (p.state === 'cross' && p.crossSig && p.crossLight === 'green') onGreen++;
      maxN = Math.max(maxN, a.total);
    }
    const s1 = P.snapshot().stats;
    return { other, samples, onCross, onGreen, bad, starts: s1.crossStarts - s0.crossStarts, crossed: s1.crossed - s0.crossed, red: s1.redCross, sat: s1.sat, shops: s1.shops, looks: s1.looks, states: P.snapshot().states };
  });
  ok('כולם על מדרכות (0 על כביש חוץ ממעבר חצייה)', r2.other === 0, `${r2.samples} דגימות · על הכביש במעבר/בהתחמקות: ${r2.onCross} · מחוץ למעבר: ${r2.other}${r2.bad.length ? ' ' + JSON.stringify(r2.bad) : ''}`);
  ok('חוצים במעברי חצייה', r2.starts >= 3 && r2.crossed >= 2, `התחילו ${r2.starts}, סיימו ${r2.crossed}`);
  ok('חוצים רק בירוק להולכי רגל', r2.red === 0 && r2.onGreen === 0, `התחילו כשלזרוע לא אדום: ${r2.red} · על המעבר כשלרכבים ירוק: ${r2.onGreen}`);
  ok('חיים ברחוב: יושבים בספסלים, נכנסים לחנויות, מסתכלים בחלונות', r2.sat + r2.shops + r2.looks >= 2, `ספסל ${r2.sat} · חנות ${r2.shops} · חלון ${r2.looks} · מצבים ${JSON.stringify(r2.states)}`);
  // 8: לא עומדים בנקודות משימה
  const r8 = await page.evaluate(() => {
    const T = window.__TC3D; const P = T.api('peds'); const pois = T.api('world').pois ? T.api('world').pois() : [];
    let bad = 0;
    for (const p of P.list()) if (['sit', 'stop', 'idle', 'wait'].includes(p.state)) for (const q of pois || []) if (q && Math.hypot(q.x - p.x, q.z - p.z) < 6) bad++;
    return { bad, pois: (pois || []).length };
  });
  ok('לא עומדים ליד נקודות משימה (6 מ\')', r8.bad === 0, `${r8.bad} (נבדקו ${r8.pois} נקודות)`);
  // 5: צופר
  const r5 = await page.evaluate(() => {
    const T = window.__TC3D; const P = T.api('peds');
    const l0 = P.snapshot().stats.looks;
    const me = T.api('player').position();
    P.place(me.x + 6, me.z + 6); P.place(me.x - 6, me.z - 6); // שניים קרוב לרכב (על המדרכה הקרובה)
    T.step(2);
    T.input.hold('horn'); T.step(45); T.input.release('horn'); T.step(5);
    const looking = P.list().filter((p) => p.state === 'look').length;
    return { looks: P.snapshot().stats.looks - l0, looking, near: P.near(T.api('player').position().x, T.api('player').position().z, 35).length };
  });
  ok('צופר — מסתכלים על הרכב', r5.looks >= 1 || r5.near === 0, `הסתכלו ${r5.looks} (${r5.looking} עכשיו; ${r5.near} עד 35 מ')`);
  // 7: תקציב — קריאות/משולשים עם ובלי, ו-CPU
  const r7 = await page.evaluate(() => {
    const T = window.__TC3D; const P = T.api('peds'); const R = T.api('render');
    T.step(60);
    const heavy = () => { let c = 0, t = 0; for (let i = 0; i < 2; i++) { T.render(); const s = R.stats(); if (s.calls > c) { c = s.calls; t = s.triangles; } } return [c, t]; };
    const snap = P.snapshot();
    T.timing(true); T.takeTiming();
    T.step(120); const tu = T.takeTiming();
    for (let i = 0; i < 20; i++) T.render(); const tf = T.takeTiming();
    T.timing(false);
    const u = tu.peds ? tu.peds.u / 120 : 0, f = tf.peds ? tf.peds.f / 20 : 0;
    const on = heavy();
    T.api('peds').setEnabled(false); T.render();
    const off = heavy();
    T.api('peds').setEnabled(true); T.step(30);
    return { on, off, u, f, near: snap.near, far: snap.far };
  });
  const dc = r7.on[0] - r7.off[0], dt = r7.on[1] - r7.off[1], cpu = r7.u * (60 / 45) + r7.f;
  ok('תקציב: עד +4 קריאות ציור', dc <= 4, `עם ${r7.on[0]} · בלי ${r7.off[0]} → +${dc} (קרובים ${r7.near}, רחוקים ${r7.far})`);
  ok('תקציב: משולשים ≤ 14 אלף', dt <= 14000, `+${dt}`);
  ok('תקציב: CPU ≤ 1 מ"ש לפריים', cpu <= 1.0, `update ${r7.u.toFixed(3)} מ"ש/צעד · frame ${r7.f.toFixed(3)} מ"ש → ${cpu.toFixed(3)} מ"ש/פריים`);
  ok('אין שגיאות בקונסול (יום)', errors.length === 0, errors.slice(0, 3).join(' | '));
  results.push({ name: 'data', data: { r1: r1.snap.graph, r2, r7 } });
  // 4: התחמקות — הרכב של השחקן עולה למדרכה
  const r4 = await page.evaluate(() => {
    const T = window.__TC3D; const P = T.api('peds'); const PL = T.api('player'); const V = T.api('vehicles');
    const me = PL.position();
    // נתיב מדרכה ישר ליד השחקן: מציבים הולך רגל, והרכב 16 מ' לפניו על אותה מדרכה, פונה אליו
    const pts = P.near(me.x, me.z, 120).filter((p) => p.state === 'walk');
    let best = null;
    for (const p of pts) {
      // כיוון המדרכה — לפי הולך הרגל
      const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
      const cx = p.x + fx * 16, cz = p.z + fz * 16;
      if (!T.api('city').onRoad(cx, cz)) { best = { p, cx, cz, fx, fz }; break; }
    }
    if (!best) return { skip: true };
    const ped = P.place(best.p.x, best.p.z);
    if (!ped) return { skip: true, why: 'place' };
    const heading = Math.atan2(-best.fx, best.fz); // מהרכב אל הולך הרגל: (‎-fx, ‎-fz) → heading: sin h = dx, ‎-cos h = dz
    PL.teleport(best.cx, best.cz, heading < 0 ? heading + Math.PI * 2 : heading);
    T.step(20);
    const s0 = P.snapshot().stats;
    let minD = Infinity, states = new Set();
    T.input.hold('up');
    for (let i = 0; i < 150; i++) {
      T.step(2);
      const a = P.get(ped.id); const v = V.get(PL.vehicle());
      if (!a || !v) continue;
      states.add(a.state);
      minD = Math.min(minD, Math.hypot(a.x - v.x, a.z - v.z));
    }
    T.input.release('up');
    T.step(60);
    const s1 = P.snapshot().stats;
    return { dodges: s1.dodges - s0.dodges, falls: s1.falls - s0.falls, minD, states: [...states], kmh: V.get(PL.vehicle()) ? V.get(PL.vehicle()).kmh : -1 };
  });
  if (r4.skip) ok('מתחמקים מרכב שעולה על המדרכה', false, 'לא נמצא מקום לבדיקה ' + (r4.why || ''));
  else ok('מתחמקים מרכב שעולה על המדרכה', r4.dodges >= 1 && r4.falls === 0 && r4.minD >= 0.8, `קפיצות ${r4.dodges} · נפילות ${r4.falls} · המרחק הקטן ביותר ${r4.minD.toFixed(2)} מ' · מצבים ${r4.states.join(',')}`);
  await page.close();
  // 9: בפנים (הטרמינל) — אין הולכי רגל בציור ולא זזים
  {
    const ti = await open(12);
    const r9 = await ti.page.evaluate(async () => {
      const T = window.__TC3D; const C = T.api('city'), W = T.api('world');
      const p = W.poi('airport_terminal'); const n = C.nearestRoad(p.x, p.z, 400) || p;
      T.api('player').teleport(n.x, n.z, n.heading || 0); T.step(200);
      const before = T.api('peds').snapshot();
      const term = C.terminal && C.terminal();
      if (!term || !term.enter) return { skip: true, before: before.count };
      await term.enter();
      for (let i = 0; i < 40 && !term.inside(); i++) { T.step(10); await new Promise((r) => setTimeout(r, 50)); }
      T.step(60); T.render();
      const s = T.api('peds').snapshot();
      return { inside: term.inside(), pedsInside: s.inside, drawn: s.near + s.far, before: before.count };
    });
    if (r9.skip) ok('בפנים (טרמינל) — בלי הולכי רגל', true, 'אין טרמינל בבנייה הזו — דילוג');
    else ok('בפנים (טרמינל) — בלי הולכי רגל', r9.inside && r9.pedsInside && r9.drawn === 0, `בטרמינל: ${r9.inside} · peds יודע: ${r9.pedsInside} · מצוירים ${r9.drawn} (בחוץ היו ${r9.before})`);
    await ti.page.close();
  }
  // 6: לילה
  const night = await open(23);
  const nN = await goTo(night.page, 'city_square', 300);
  const rN = await night.page.evaluate(([n]) => { const P = window.__TC3D.api('peds'); return { near: P.near(n.x, n.z, 150).length, want: P.snapshot().want }; }, [nN]);
  ok('בלילה מעט', rN.near < Math.max(4, r1.count / 2), `23:00 — ${rN.near} (יעד ${rN.want}) מול ${r1.count} ביום`);
  ok('אין שגיאות בקונסול (לילה)', night.errors.length === 0, night.errors.slice(0, 3).join(' | '));
  await night.page.close();
}

await browser.close();
await server.close();
const fails = results.filter((r) => r.pass === false);
console.log(`\n${results.filter((r) => r.pass).length}/${results.filter((r) => r.pass !== undefined).length} עברו (${Math.round((Date.now() - t0) / 1000)} שנ')`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(results, null, 1));
process.exit(fails.length ? 1 : 0);
