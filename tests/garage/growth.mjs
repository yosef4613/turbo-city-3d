#!/usr/bin/env node
// מוסך טורבו גדל (growth) — כל השלבים, הקנייה והתנאים, אתר הבנייה, המעבר (ה-POI garage_turbo עובר למתחם), משימות שמתחילות או
// נגמרות במוסך אחרי המעבר (m25, ‏m27, ‏m04 — הפותר של tests/missions), שמירה וטעינה, המדד מול מגה, הצי ברחובות, ובלי שגיאות.
// צילומים: docs/v2/garage_growth/ (או TC3D_SHOTS). שימוש: node tests/garage/growth.mjs [--no-build] [--shots2x]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(ROOT, 'docs', 'v2', 'garage_growth'));
fs.mkdirSync(SHOTS, { recursive: true });
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const DPR = process.argv.includes('--shots2x') ? 2 : 1;
const solverSrc = fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8');

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: DPR });
  page.setDefaultTimeout(300000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&nosave&nomenu&tod=12');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
  await page.addScriptTag({ content: solverSrc });

  // מצלמה: עין ומבט (x,z בעולם; y — מעל הקרקע במבט)
  const shot = async (name, eye, look, fov = 55) => {
    await page.evaluate(async ([eye, look, fov]) => {
      const T = window.__TC3D, W = T.api('world');
      const ey = W.heightAt(eye[0], eye[2]) + eye[1], ly = W.heightAt(look[0], look[2]) + look[1];
      try { T.api('ui').closePhone(); } catch (e) { /* */ }
      T.api('player').teleport(eye[0], eye[2], 0);
      T.api('render').setCameraOverride({ x: eye[0], y: ey, z: eye[2], lx: look[0], ly, lz: look[2], fov });
      T.step(30);
      // שהשטח והבניינים ייטענו סביב המצלמה
      for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 120)); T.step(4); }
    }, [eye, look, fov]);
    await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 82 });
  };
  const ev = (fn, arg) => page.evaluate(fn, arg);
  // פנים: כניסה למקום, צילומים מנקודות מקומיות (x, z, yaw, pitch), יציאה
  const inside = async (place, views, prefix) => {
    const r = await page.evaluate(async (place) => {
      const T = window.__TC3D, I = T.api('growth').interior();
      if (!I) return { err: 'אין מנוע פנים' };
      const ok = await I.enter(place);
      T.step(10);
      return { ok, inside: I.inside(), info: I.info(), actions: I.actions().map((a) => a.id) };
    }, place);
    for (const [name, x, z, yaw, pitch, yy] of views) {
      await page.evaluate(async ([x, z, yaw, pitch, yy]) => { const T = window.__TC3D, I = T.api('growth').interior(); I.walkTo(x, z, yaw, pitch, yy); T.step(4); for (let i = 0; i < 3; i++) { await new Promise((r) => setTimeout(r, 80)); T.step(2); } }, [x, z, yaw, pitch, yy]);
      await page.screenshot({ path: path.join(SHOTS, prefix + '_' + name + '.jpg'), type: 'jpeg', quality: 84 });
    }
    const walk = await page.evaluate((v0) => {
      const T = window.__TC3D, I = T.api('growth').interior();
      I.walkTo(v0[1], v0[2], v0[3], 0); T.step(2);
      const p0 = I.pos();
      if (!p0) return { moved: 0, out: false, after: I.inside(), err: 'לא נכנסו לפנים' };
      T.input.hold('up'); T.step(60); T.input.release('up');
      const p1 = I.pos() || p0;
      const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      const out = I.exit(); T.step(10);
      return { moved, out, after: I.inside() };
    }, views[0]);
    return { ...r, ...walk };
  };

  // 1) ההתחלה: שלב 1, ה-POI במקום המקורי
  const s1 = await ev(() => {
    const T = window.__TC3D, Gr = T.api('growth'), W = T.api('world');
    T.step(40);
    const p = W.poi('garage_turbo');
    return { stage: Gr.stage(), poi: p && { x: p.x, z: p.z }, status: T.statuses().growth, stages: Gr.stages().length, inv: Gr.invest(2), contract: T.contract() };
  });
  ok('המערכת עלתה (growth: ok), 5 שלבים', s1.status === 'ok' && s1.stages === 5, s1.status);
  ok('שלב 1 — המוסך של זאב, ה-POI במקומו (1414, 2185)', s1.stage === 1 && s1.poi && Math.hypot(s1.poi.x - 1414, s1.poi.z - 2185.4) < 1, JSON.stringify(s1.poi));
  ok('השקעה בשלב 2 נחסמת בלי התנאים (משימה, עבודות, כסף)', !s1.inv.ok && s1.inv.reasons.length >= 2, s1.inv.reasons.join(' · '));
  ok('ה-api לפי החוזה', !s1.contract.growth, JSON.stringify(s1.contract.growth || ''));

  // 1ב) הפנים של שלב 1 — הסדנה של זאב
  const in1 = await inside('old', [['entry', -4.8, 1.8, Math.PI, -0.12], ['pit_van', -2.2, 3.2, -2.58, -0.25], ['toolwall', -3.2, 13.8, Math.PI, -0.1], ['office', 6.4, 13.2, 2.5, -0.12]], 'interior1');
  ok('פנים שלב 1: נכנסים לסדנה של זאב (בור, קיר כלים, ספסל, משרד, צמיגים, מכונאי)', in1.ok && in1.inside && ['pit', 'toolwall', 'bench', 'office', 'tires', 'crew', 'shelf'].every((p) => in1.info.parts.includes(p)), JSON.stringify(in1.info && in1.info.parts));
  ok('פנים שלב 1: הולכים בפנים ויוצאים', in1.moved > 1 && in1.out && !in1.after, `זז ${in1.moved && in1.moved.toFixed(1)} מ'`);

  // 2) התנאים לשלב 2: m02 + m08, ‏5 עבודות, כסף
  const s2 = await ev(() => {
    const T = window.__TC3D, Gr = T.api('growth'), M = T.api('missions'), E = T.api('economy');
    for (const id of ['m02', 'm08']) { M.start(id, { force: true }); T.step(2); M.complete(); T.step(2); }
    for (let i = 0; i < 5; i++) T.emit('job:completed', { job: 'taxi', pay: 200, id: 'job.t' + i });
    E.add(80000, 'test');
    T.step(5);
    const m0 = E.money();
    const inv = Gr.invest(2);
    const building = Gr.info().build;
    const m1 = E.money();
    const msgs = T.api('ui').messages ? null : null;
    Gr.finishBuild(); T.step(10);
    return { inv, building: !!building, paid: m0 - m1, stage: Gr.stage() };
  });
  ok('שלב 2: ההשקעה עוברת, 2,000 ₪ יורדים, אתר בנייה', s2.inv.ok && s2.paid === 2000 && s2.building, JSON.stringify(s2));
  ok('שלב 2 נפתח אחרי הבנייה', s2.stage === 2);
  const fl2 = await ev(() => { const T = window.__TC3D; return { flag: T.api('missions').flag('growth_stage'), ev: T.events(400).filter((e) => e.type === 'growth:stage').map((e) => e.payload.stage) }; });
  ok('מעבר שלב: האירוע growth:stage {stage} נשלח והדגל growth_stage במשימות מתעדכן (משימות הצמיחה g2–g5)', fl2.flag === 2 && fl2.ev.includes(2), JSON.stringify(fl2));
  await page.waitForFunction(() => { const s = window.__TC3D.api('growth').site(); return s && s.parts && s.parts.includes('annex'); }, null, { timeout: 60000 }).catch(() => {});
  const site2 = await ev(() => window.__TC3D.api('growth').site());
  ok('שלב 2 בעולם: חזית משופצת, אולם 3 התאים, מתקן הרמה ומכונאים', site2 && ['renovated', 'annex', 'lift'].every((p) => site2.parts.includes(p)) && site2.parts.some((p) => p.startsWith('crew')), JSON.stringify(site2 && site2.parts));
  ok('שלב 2: קירות החדרים נרשמו להתנגשות', site2 && site2.statics >= 3, `statics ${site2 && site2.statics}`);
  await shot('stage2_annex_street', [1452, 7, 2164], [1430, 2, 2194], 60);
  await shot('stage2_bays_close', [1436, 2.2, 2180], [1434, 1.2, 2196], 70);

  const in2 = await inside('old', [['entry', -4.8, 1.8, Math.PI, -0.12], ['reception', 6.0, 7.4, 0.75, -0.15], ['ghall_bays', 21, 2.2, Math.PI, -0.18], ['ghall_lift', 19.2, 3.4, -2.4, 0.05], ['rooms', 21, 8.6, Math.PI, -0.05], ['paintbooth', 21, 12.4, Math.PI, -0.12]], 'interior2');
  ok('פנים שלב 2 (GHALL): 3 תאים, גג שקוף, 3 חדרים, קבלה וקופה, תא צבע, צמיגים', in2.ok && ['bays3', 'glassroof', 'reception', 'paintbooth', 'tires', 'lift', 'crew', 'screen'].every((p) => in2.info.parts.includes(p)), JSON.stringify(in2.info && in2.info.parts));
  ok('פנים שלב 2: הולכים ויוצאים', in2.moved > 1 && in2.out && !in2.after, `זז ${in2.moved && in2.moved.toFixed(1)} מ'`);

  // 3) שלב 3: הסניף. דרגת מקצוען (XP) + m15
  const s3 = await ev(() => {
    const T = window.__TC3D, Gr = T.api('growth'), M = T.api('missions'), E = T.api('economy');
    const blocked = Gr.invest(3);
    for (let i = 0; i < 30; i++) T.emit('job:completed', { job: 'delivery', pay: 1000, id: 'job.d' + i });
    M.start('m15', { force: true }); T.step(2); M.complete(); T.step(2);
    const inv = Gr.invest(3);
    // הבנייה נגמרת לבד: שעת משחק אחת קדימה
    const t0 = T.state().tod;
    T.setTime(t0 + 1.2); T.step(62);
    const W = T.api('world');
    const b = W.poi('turbo_branch');
    return { blocked, inv, stage: Gr.stage(), rank: E.career().rank, branch: b && { x: b.x, z: b.z } };
  });
  ok('שלב 3 נחסם לפני m15 ודרגת מקצוען', !s3.blocked.ok, s3.blocked.reasons.join(' · '));
  ok('שלב 3: הבנייה נגמרת לבד אחרי שעת משחק', s3.inv.ok && s3.stage === 3, JSON.stringify(s3));
  ok('שלב 3: POI חדש של הסניף (turbo_branch) ליד רחוב האפרסק', s3.branch && Math.hypot(s3.branch.x - 2669, s3.branch.z - 1400) < 6, JSON.stringify(s3.branch));
  await page.waitForFunction(() => { const s = window.__TC3D.api('growth').site(); return s && s.parts.includes('branch'); }, null, { timeout: 60000 }).catch(() => {});
  await shot('stage3_branch', [2712, 14, 1372], [2648, 3, 1398], 58);
  // 3ב) הפנים של שלב 3 — תחנת החילוץ: 4 תאים, ציוד חילוץ, חדר כוננות, מלתחה (data/garage/interiors.json)
  const in3 = await inside('branch', [['entry', 0, 3, Math.PI, -0.1], ['bays', 0, 2, Math.PI, -0.12], ['back_wall', -4, 18, Math.PI, -0.1], ['bay4_lift', 9, 3, 3.4, -0.05], ['standby', 17, 13, 3.14, -0.1], ['standby_map', 17, 12, -1.57, -0.08], ['wash', 17, 5.5, Math.PI, -0.1]], 'interior3');
  ok('פנים שלב 3: 4 תאים (גרר, אמבולנס, שירות דרכים, מתקן הרמה), ציוד חילוץ, חדר כוננות עם מפה ומטבחון, מלתחה וכניסה', in3.ok && in3.inside && ['ambulance', 'hoist', 'lift', 'rescuegear', 'citymap', 'radiodesk', 'kitchenette', 'standby', 'washroom', 'entry'].every((p) => in3.info.parts.includes(p)), JSON.stringify(in3.info && in3.info.parts));
  ok('פנים שלב 3: הולכים ויוצאים', in3.moved > 1 && in3.out && !in3.after, `זז ${in3.moved && in3.moved.toFixed(1)} מ'`);

  // 4) שלב 4: אתר הבנייה → המעבר
  const s4a = await ev(() => {
    const T = window.__TC3D, Gr = T.api('growth'), M = T.api('missions');
    M.start('m20', { force: true }); T.step(2); M.complete(); T.step(2);
    const inv = Gr.invest(4);
    T.step(4);
    return { inv, build: Gr.info().build, poi: T.api('world').poi('garage_turbo') };
  });
  ok('שלב 4: ההשקעה עוברת → אתר בנייה (3 שעות)', s4a.inv.ok && s4a.build && s4a.build.id === 4, JSON.stringify(s4a.inv));
  ok('בזמן הבנייה ה-POI עוד במוסך הישן', s4a.poi && Math.hypot(s4a.poi.x - 1414, s4a.poi.z - 2185.4) < 1);
  await page.waitForFunction(() => { const s = window.__TC3D.api('growth').site(); return s && s.parts.includes('site'); }, null, { timeout: 60000 }).catch(() => {});
  await shot('stage4_construction', [1690, 40, 2930], [1630, 4, 3005], 58);
  const s4 = await ev(() => {
    const T = window.__TC3D, Gr = T.api('growth'), W = T.api('world');
    const t0 = T.state().tod;
    T.setTime(t0 + 3.3); T.step(62);
    const p = W.poi('garage_turbo');
    return { stage: Gr.stage(), poi: p && { x: p.x, z: p.z }, lot: Gr.lot(), index: Gr.index() };
  });
  ok('שלב 4: המתחם נפתח והמוסך עבר (POI garage_turbo במתחם)', s4.stage === 4 && s4.poi && Math.hypot(s4.poi.x - s4.lot.x, s4.poi.z - s4.lot.z) < 10, JSON.stringify(s4.poi));
  await page.waitForFunction(() => { const s = window.__TC3D.api('growth').site(); return s && s.parts.includes('compound') && s.parts.includes('museum'); }, null, { timeout: 60000 }).catch(() => {});
  const site4 = await ev(() => window.__TC3D.api('growth').site());
  ok('שלב 4 בעולם: אולם 8 תאים + תא צבע, משרד, והמוסך הישן — מוזיאון', site4 && ['compound', 'office', 'museum'].every((p) => site4.parts.includes(p)), JSON.stringify(site4 && site4.parts));
  ok('אין ירידה בתאים: שלב 2 — 3, שלב 3 — +4 (סניף), שלב 4 — 8 במתחם (+4 בסניף +3 במוזיאון)', site2.bays === 3 && site4.bays >= 15, `שלב 2: ${site2.bays}, שלב 4: ${site4.bays}`);
  await shot('stage4_compound', [1700, 32, 2928], [1626, 3, 3008], 60);
  await shot('stage4_hall_bays', [1612, 2.5, 2994], [1606, 2.2, 3030], 72);
  await shot('stage4_museum_old_garage', [1436, 5, 2166], [1418, 2.5, 2192], 60);
  // 4ב) הפנים של שלב 4 — המתחם: אולם 8 תאים + תא צבע, מחסן חלקים, קבלה, משרד מנהל העבודה, חדר אוכל, מלתחה (data/garage/interiors.json)
  const in4 = await inside('compound', [['entry', 0, 2.6, Math.PI, -0.1], ['hall', 0, 3, Math.PI, -0.12], ['lift_bay1', -25, 3, 3.4, -0.1], ['pit_bay2', -25.3, 5.5, Math.PI, -0.5], ['engine_bay4', -8.5, 4.5, 3.4, -0.15], ['dyno_bay8', 19, 4, Math.PI, -0.15], ['paint_booth', 30, 5, 2.2, -0.1], ['parts', -26, 18, Math.PI, -0.02], ['tires', 20, 18, Math.PI, -0.05], ['reception', 54, 9, Math.PI, -0.1], ['jobs_board', 64, 12, Math.PI, -0.05], ['foreman', 41, 10, Math.PI, -0.1], ['canteen', 80, 8, Math.PI, -0.1]], 'interior4');
  ok('פנים שלב 4: אולם 9 פתחים (8 תאים + תא צבע), בור, מתקן הרמה, מחסן חלקים, קבלה, לוח עבודות, משרד מנהל העבודה, חדר אוכל, מלתחה', in4.ok && in4.inside && ['hall', 'pit', 'lift', 'paintbooth', 'parts', 'tires', 'reception', 'jobsboard', 'waiting', 'foreman', 'canteen', 'lockers'].every((p) => in4.info.parts.includes(p)) && in4.info.moving >= 15, JSON.stringify(in4.info && in4.info.parts));
  ok('פנים שלב 4: הולכים ויוצאים', in4.moved > 1 && in4.out && !in4.after, `זז ${in4.moved && in4.moved.toFixed(1)} מ'`);

  // 4ב) F — תפריט המקום (ui/places.js): המוסך במקום החדש, ותפריט משלו לסניף
  const pl = await ev(() => {
    const T = window.__TC3D, P = T.api('player'), W = T.api('world'), U = T.api('ui');
    if (P.vehicle()) { P.exit(); T.step(60); }
    const g = W.poi('garage_turbo');
    P.teleport(g.x + 6, g.z - 6, 0); T.step(30);
    const atGarage = T.state().ui.place;
    const b = W.poi('turbo_branch');
    P.teleport(b.x + 2, b.z + 3, 0); T.step(30);
    const atBranch = T.state().ui.place;
    T.input.tap('action'); T.step(6);
    const app = T.state().ui.phoneApp;
    U.closePhone(); T.step(4);
    return { atGarage, atBranch, app };
  });
  ok('F במקום החדש של המוסך — "המוסך של טורבו"', pl.atGarage === 'garage', JSON.stringify(pl));
  ok('F בסניף — תפריט משלו ("טורבו גדל" בטלפון)', pl.atBranch === 'turbo_branch' && pl.app === 'growth', JSON.stringify(pl));

  // 5) משימות שמתחילות / נגמרות במוסך — אחרי המעבר
  const ms = await ev(async () => {
    const T = window.__TC3D, M = T.api('missions'), W = T.api('world');
    const g = W.poi('garage_turbo');
    const out = {};
    for (const id of ['m25', 'm27', 'm04']) {
      if (M.active()) M.abort();
      T.step(5);
      const r = await window.__solveMission(id, {});
      out[id] = { ok: r.ok, why: r.why, forced: r.forced.length };
      T.step(10);
    }
    return out;
  });
  ok('m25 (מתחיל במוסך) — נפתרת אחרי המעבר', ms.m25 && ms.m25.ok, JSON.stringify(ms.m25));
  ok('m27 (שלב במוסך) — נפתרת אחרי המעבר', ms.m27 && ms.m27.ok, JSON.stringify(ms.m27));
  ok('m04 (גרירה אל המוסך) — נפתרת אחרי המעבר', ms.m04 && ms.m04.ok, JSON.stringify(ms.m04));

  // 6) שמירה וטעינה
  const sv = await ev(() => {
    const T = window.__TC3D, Gr = T.api('growth'), W = T.api('world');
    const saved = T.save('growth');
    Gr.setStage(1); T.step(5);
    const back = W.poi('garage_turbo');
    const loaded = T.load('growth'); T.step(10);
    const p = W.poi('garage_turbo');
    return { saved, loaded, stage: Gr.stage(), back: back && Math.round(back.x), poi: p && Math.round(p.x) };
  });
  ok('שמירה וטעינה: חוזרים לשלב 4 והמוסך שוב במתחם', sv.stage === 4 && sv.back === 1414 && Math.abs(sv.poi - 1640) < 10, JSON.stringify(sv));

  // 7) שלב 5: המטה, ועוקפים את מגה
  const s5 = await ev(() => {
    const T = window.__TC3D, Gr = T.api('growth'), M = T.api('missions');
    for (const id of ['m09', 'm18', 'm25', 'm30']) { if (M.active()) M.abort(); M.start(id, { force: true }); T.step(2); M.complete(); T.step(2); }
    const before = Gr.index();
    const inv = Gr.invest(5);
    T.step(5);
    Gr.finishBuild(); T.step(10);
    return { inv, stage: Gr.stage(), before, after: Gr.index() };
  });
  ok('שלב 5: מטה צוות טורבו נפתח', s5.inv.ok && s5.stage === 5, JSON.stringify(s5.inv));
  ok('המדד: לפני המטה מגה גדול יותר, אחרי — טורבו עוקף', !s5.before.passed && s5.after.passed, `לפני ${s5.before.turbo}/${s5.before.mega}, אחרי ${s5.after.turbo}/${s5.after.mega}`);
  await page.waitForFunction(() => { const s = window.__TC3D.api('growth').site(); return s && s.parts.includes('hq'); }, null, { timeout: 60000 }).catch(() => {});
  const site5 = await ev(() => window.__TC3D.api('growth').site());
  ok('שלב 5: 13 תאים במטה (8 + אולם השירות המהיר 5)', site5 && site5.bays - site4.bays === 5, `${site5 && site5.bays} סה"כ בעולם`);
  ok('שלב 5 בעולם: מגדל, מנחת עם מסוק, אולם תצוגה, שלט ענק', site5 && ['tower', 'helipad', 'showroom', 'billboard'].every((p) => site5.parts.includes(p)), JSON.stringify(site5 && site5.parts));
  ok('המגדל גבוה ממגה־מוטורס (12 מ\')', site5 && site5.towerTop - site5.hallFloor > 30, `${site5 && Math.round(site5.towerTop - site5.hallFloor)} מ'`);
  await shot('stage5_hq', [1720, 45, 2905], [1636, 12, 3010], 60);
  await shot('stage5_showroom', [1596, 4, 2986], [1594, 2, 3046], 66);
  await shot('stage5_helipad', [1700, 60, 2960], [1678, 33, 2990], 55);
  // 5ב) הפנים של שלב 5 — המטה: אולם 9 פתחים ברמה גבוהה, מגדל 8 קומות (מעלית ומדרגות הליכה), גג עם מסוק; אולם תצוגה; אולם שירות מהיר (תאים 9–13)
  await ev(() => { const T = window.__TC3D; try { T.api('police').clear('test'); } catch (e) { /* */ } T.step(5); });
  const in5 = await inside('compound', [['hall', 0, 3, Math.PI, -0.12, 0], ['link', 42, 10, 0, -0.05, 0], ['lobby', 66, 6, Math.PI, -0.08, 0], ['f1_control', 66, 15, 1.5708, -0.02, 4], ['f2_meeting', 60, 9, 2.6, -0.05, 8], ['f3_shabtai', 60, 8, Math.PI, -0.05, 12], ['f4_yosef', 78, 10, 2.9, -0.05, 16], ['f5_trophies', 60, 12, 1.5708, -0.02, 20], ['f6_library', 60, 8, Math.PI, -0.05, 24], ['f7_heli_lounge', 60, 8, Math.PI, -0.05, 28], ['roof_helipad', 66, 20, 0.2, -0.05, 32]], 'interior5');
  ok('פנים שלב 5: אולם 9 פתחים, לובי, 7 קומות (בקרה, ישיבות, שבתאי, יוסף, גביעים, ספרייה, מנחת) וגג', in5.ok && in5.inside && ['hall', 'pit', 'paintbooth', 'lobby', 'screen', 'control', 'meeting', 'shabtai', 'yosef', 'trophies', 'library', 'heli', 'roof'].every((p) => in5.info.parts.includes(p)), JSON.stringify(in5.info && in5.info.parts));
  ok('פנים שלב 5: הולכים ויוצאים', in5.moved > 1 && in5.out && !in5.after, `זז ${in5.moved && in5.moved.toFixed(1)} מ'`);
  const tw = await ev(async () => {
    const T = window.__TC3D, I = T.api('growth').interior(); const o = {};
    await I.enter('compound'); T.step(5);
    o.lift = I.run('lift_up_0'); T.step(2); o.liftY = I.pos().y;                                                  // מעלית: קומה 0 → 1
    I.walkTo(57.3, 23.0, Math.PI, 0, 0); T.step(2); T.input.hold('up'); T.step(240); T.input.release('up'); o.stairsY = I.pos().y;   // מדרגות הליכה: 0 → 4
    I.walkTo(60.7, 23.0, Math.PI, 0, 28); T.step(2); T.input.hold('up'); T.step(240); T.input.release('up'); o.roofY = I.pos().y;   // מדרגות: קומה 7 → הגג (32)
    o.exit = I.exit(); T.step(5); return o; });
  ok('פנים שלב 5: מעלית מקומה 0 לקומה 1, מדרגות הליכה מקומה 0 לקומה 1 וקומה 7 אל הגג', tw.liftY === 4 && Math.abs(tw.stairsY - 4) < 0.05 && Math.abs(tw.roofY - 32) < 0.05 && tw.exit, JSON.stringify(tw));
  // גבול ציור: בפנים המגדל קריאות הציור (draw calls) לא עולות על אלה של הפנים של שלב 2 — מצויר רק הקומה הנוכחית
  const callsAt = (place, pts) => ev(async ([place, pts]) => {
    const T = window.__TC3D, I = T.api('growth').interior(); const out = [];
    await I.enter(place); T.step(5);
    for (const [x, z, yaw, y] of pts) { I.walkTo(x, z, yaw, -0.05, y); T.step(4); await new Promise((r) => setTimeout(r, 800)); T.step(3); await new Promise((r) => setTimeout(r, 500)); const st = T.api('render').stats(); out.push([st.calls, st.triangles]); }
    I.exit(); T.step(5); return out; }, [place, pts]);
  const c2 = await callsAt('old', [[-4.8, 1.8, Math.PI, undefined], [20, 6, Math.PI, undefined]]);
  const c5 = await callsAt('compound', [[66, 8, Math.PI, 0], [66, 15, 1.5708, 4], [60, 9, 2.6, 8], [60, 8, Math.PI, 12], [78, 10, 2.9, 16], [72, 8, 3.3, 20], [60, 8, Math.PI, 24], [60, 8, Math.PI, 28], [66, 20, 0.2, 32]]);
  const max2 = Math.max(...c2.map((c) => c[0])), max5 = Math.max(...c5.map((c) => c[0])), maxT5 = Math.max(...c5.map((c) => c[1])), maxT2 = Math.max(...c2.map((c) => c[1]));
  ok('פנים שלב 5: בכל קומה של המגדל קריאות הציור ≤ שלב 2 (מצויר רק הקומה הנוכחית)', max5 <= max2 + 1 && maxT5 <= maxT2, `שלב 2: ${max2} קריאות / ${maxT2} משולשים · מגדל: ${max5} / ${maxT5}`);
  const inSh = await inside('showroom', [['entry', 0, 2.4, Math.PI, -0.1], ['turntable', -6, 3, 2.6, -0.1], ['flagships', 10, 3, 3.4, -0.08], ['sales', 0, 10, 0.4, -0.05]], 'interior5_showroom');
  ok('פנים שלב 5 — אולם תצוגה: במה מסתובבת ורכבי הדגל', inSh.ok && inSh.inside && ['showroom', 'turntable'].every((p) => inSh.info.parts.includes(p)), JSON.stringify(inSh.info && inSh.info.parts));
  ok('פנים שלב 5 — אולם תצוגה: הולכים ויוצאים', inSh.moved > 1 && inSh.out && !inSh.after, `זז ${inSh.moved && inSh.moved.toFixed(1)} מ'`);
  const inFa = await inside('fast', [['entry', 0, 2.0, Math.PI, -0.1], ['bays', -6, 3, 3.4, -0.1], ['bays_right', 8, 3, 2.8, -0.08]], 'interior5_fast');
  ok('פנים שלב 5 — אולם שירות מהיר: תאים 9–13', inFa.ok && inFa.inside && ['fast', 'lift', 'crew'].every((p) => inFa.info.parts.includes(p)), JSON.stringify(inFa.info && inFa.info.parts));
  ok('פנים שלב 5 — אולם שירות מהיר: הולכים ויוצאים', inFa.moved > 1 && inFa.out && !inFa.after, `זז ${inFa.moved && inFa.moved.toFixed(1)} מ'`);

  // 7ב) האפליקציה בטלפון
  const app = await ev(() => {
    const T = window.__TC3D, U = T.api('ui');
    U.openPhone('growth'); T.step(5);
    const txt = document.querySelector('.tcui') ? document.querySelector('.tcui').innerText : '';
    return { open: U.isOpen ? U.isOpen() : null, vs: txt.includes('מגה־מוטורס'), all: txt.includes('מטה צוות טורבו'), txt: txt.slice(0, 200) };
  });
  ok('אפליקציית "טורבו גדל": המדד והשלבים', app.vs && app.all, app.txt.replace(/\s+/g, ' ').slice(0, 120));
  await page.screenshot({ path: path.join(SHOTS, 'phone_growth_app.jpg'), type: 'jpeg', quality: 85 });
  await ev(() => { const T = window.__TC3D; T.api('ui').closePhone(); T.step(3); });

  // 8) הצי ברחובות (r4-gfx-inside2): כלי הצי מחליפים רכבים רגילים — 4/7/11/15 לפי השלב, עד מחצית התנועה, גם בזמן משימה
  const fleetRun = (stage, mission) => ev(async ([stage, mission]) => {
    const T = window.__TC3D, Gr = T.api('growth'), M = T.api('missions');
    if (M.active()) M.abort();
    T.api('render').setCameraOverride(null);
    Gr.setStage(stage);
    T.api('player').teleport(2000, 1715, 0);
    for (let i = 0; i < 6; i++) { T.step(120); await new Promise((r) => setTimeout(r, 30)); }
    if (mission) { M.start(mission, { force: true }); T.step(2); T.api('player').teleport(1000, 2000, 0); for (let i = 0; i < 6; i++) { T.step(120); await new Promise((r) => setTimeout(r, 30)); } }
    const f = Gr.fleet(), active = !!M.active();
    if (mission && M.active()) M.abort();
    return { ...f, active };
  }, [stage, mission]);
  const brief = (f) => `want ${f.want}, cap ${f.cap}, count ${f.count}, תנועה ${f.traffic}/${f.target}, ${f.types.join(',')}`;
  const full = (f) => f.cap > 0 && f.count <= f.target / 2 + 2 && f.count >= Math.ceil(f.cap * 0.6) && f.traffic <= f.target + 3;
  const f2 = await fleetRun(2);
  ok('הצי של טורבו ברחובות כבר בשלב 2 (4 טנדרים וואנים, בתוך התנועה ולא בנוסף)', f2.want === 4 && full(f2), brief(f2));
  const f5 = await fleetRun(5);
  ok('שלב 5: צי גדול עם משאיות, עד מחצית התנועה', f5.want === 15 && full(f5) && f5.count > f2.count && f5.types.some((t) => /truck/.test(t)), brief(f5));
  const fm = await fleetRun(5, 'm04');
  ok('הצי ברחובות גם בזמן משימה פעילה', fm.active && full(fm), brief(fm));
  // יציאה מהשער לעבודות: ליד המתחם — כלי צי נוסע מהחניה אל הכביש ומתחלף ברכב AI; ויש נתיב יציאה פנוי (exitPath)
  const dep = await ev(async () => {
    const T = window.__TC3D, Gr = T.api('growth'), L = Gr.lot();
    T.api('player').teleport(L.x - 45, L.z - 10, 0);
    const seen = [];
    for (let i = 0; i < 160 && !seen.includes('gone'); i++) { T.step(30); await new Promise((r) => setTimeout(r, 40)); const d = (Gr.site().departs || []).find((e) => e.site === 'compound'); if (d && !seen.includes(d.state)) seen.push(d.state); }
    const s = Gr.site();
    return { seen, departs: s.departs, exitPath: (s.exitPath || []).length, parked: s.fleetParked, tris: s.fleetTris };
  });
  ok('כלי צי יוצא מהשער לעבודות, ויש exitPath', dep.seen.includes('driving') && dep.seen.includes('gone') && dep.exitPath >= 5, JSON.stringify(dep));

  const errs = await ev(() => window.__TC3D.errors());
  ok('אין שגיאות מערכת', !errs.growth && !errs.world && !errs.ui, JSON.stringify(errs).slice(0, 300));
  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (err) {
  ok('הבדיקה רצה עד הסוף', false, String(err && err.stack ? err.stack : err));
} finally {
  await browser.close();
  await server.close();
}
const failed = results.filter((r) => !r.pass);
console.log(`\nצילומים: ${SHOTS}`);
console.log(failed.length ? `נכשלו ${failed.length} מתוך ${results.length}` : `הכול עבר (${results.length} בדיקות)`);
process.exit(failed.length ? 1 : 0);
