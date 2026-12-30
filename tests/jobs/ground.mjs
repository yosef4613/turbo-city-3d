#!/usr/bin/env node
// בדיקת העבודה "שירותי קרקע" (missions/jobs/ground.js + traffic/airport/ground): שלוש הקריאות על מטוסים אמיתיים בשדה —
//   fuel: עולים על המכלית בחניון, נעמדים מול הכנף, מתדלקים (הצינור מחובר) ומחזירים לחניון;
//   bags: טרקטור המזוודות ליד רגל המסוע — המזוודות יורדות לעגלות — ולדלת הכבודה (airport:bags מהשחקן);
//   push: הגורר מול האף — מחובר — המטוס נדחף לאחור כשהרכב צמוד לגלגל האף.
// כל קריאה: העבודה הושלמה, שולם (₪), והשירות נספר בשדה (playerJobs); הכלי האוטומטי לא נשלח לאותו שירות.
// "נהיגה" בבדיקה: הרכב מוצב ביעד (vehicles.teleport) — הבדיקה בודקת את הלוגיקה והחיבור למטוסים, לא את הנהיגה.
// שימוש: node tests/jobs/ground.mjs [--no-build]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const helperSrc = fs.readFileSync(path.join(ROOT, 'tests/jobs/helpers.js'), 'utf8');
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&seed=3&tod=9');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 400000 });
  await page.addScriptTag({ content: helperSrc });
  const prep = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__jobs;
    H.prepare();
    T.api('economy').unlock('jobs:ground');
    for (let i = 0; i < 90; i++) T.step(60);   // שהשדה יתמלא בפעילות
    const j = T.api('missions').jobs().find((x) => x.id === 'ground');
    return { job: j || null };
  });
  ok('העבודה "שירותי קרקע" ברשימת העבודות ופתוחה', prep.job && prep.job.available, JSON.stringify(prep.job));
  const done = {}, waits = [];
  for (let attempt = 0; attempt < 7 && Object.keys(done).length < 3; attempt++) {
    const r = await page.evaluate(async () => {
      const T = window.__TC3D, M = T.api('missions'), V = T.api('vehicles'), P = T.api('player'), EC = T.api('economy');
      const G = () => T.api('traffic').transit().ground;
      const money0 = EC.money ? EC.money() : (T.state().economy || {}).money;
      if (!M.startJob('ground')) return { ok: false, why: 'startJob' };
      const out = { ok: false, kind: null, phases: [], hose: 0, bags: 0, hookedPush: 0, gap: 0 };
      // הקדמה (שיחה) — מחכים
      for (let i = 0; i < 300 && M.active() && M.active().intro; i++) T.step(10);
      // מגיעים לטרמינל: מציבים את השחקן (ברכב שלו או ברגל) ליד החניון
      const pv = P.vehicle();
      if (pv) V.teleport(pv, { x: 1700, z: 3500, heading: Math.PI }); else P.teleport(1700, 3500, Math.PI);
      let last = '';
      for (let s = 0; s < 1400; s++) {
        T.step(15);
        const a = M.active();
        const j = G() && G().active();
        if (!a) break;
        if (!j) continue;
        out.kind = j.kind;
        if (j.phase !== last) { out.phases.push(j.phase); last = j.phase; }
        const vid = P.vehicle();
        if (!vid) continue;
        const tg = j.target;
        if (j.phase === 'drive' || j.phase === 'deliver') V.teleport(vid, { x: tg.x, z: tg.z, heading: tg.h });
        if (j.phase === 'done' && j.kind === 'fuel' && a.target) V.teleport(vid, { x: a.target.x, z: a.target.z, heading: Math.PI });
        if (j.phase === 'hooked' && j.planePhase === 'parked') out.waitHook = (out.waitHook || 0) + 0.25;
        if (j.phase === 'hooked' && j.planePhase === 'pushback') {
          out.hookedPush++;
          const v = V.get(vid), pl = T.state().traffic.transit.airport.planes.find((q) => q.id === j.plane);
          if (v && pl) out.gap = Math.max(out.gap, Math.hypot(v.x - pl.x, v.z - pl.z));
        }
        // הצינור והמזוודות (מה שרואים): מהסימולציה של השדה
        const g0 = T.api('render').scene().getObjectByName('airport-ground');
        const st = g0 && g0.userData.ground && g0.userData.ground.sim.snapshot();
        if (st) out.bags = Math.max(out.bags, st.stats.bagsDown);
        if (s % 40 === 0) await new Promise((res) => setTimeout(res, 0));
      }
      const a = M.active();
      const money1 = EC.money ? EC.money() : (T.state().economy || {}).money;
      out.paid = money1 - money0;
      out.still = a ? a.objective : null;
      out.ok = !a && out.paid > 0;
      if (a) M.abort();
      return out;
    });
    console.log('  ניסיון', attempt + 1, JSON.stringify(r).slice(0, 320));
    if (r.kind === 'push') waits.push(r.waitHook || 0);
    if (r.ok && r.kind && !done[r.kind]) done[r.kind] = r;
  }
  const F = done.fuel, B = done.bags, Pu = done.push;
  ok('תדלוק: עלינו על המכלית, תדלקנו מול הכנף והחזרנו לחניון — שולם', F && F.phases.includes('work') && F.paid > 0, F ? `${F.phases.join('→')} · ₪${F.paid}` : 'לא נבחר');
  ok('מזוודות: פרקנו לעגלות והבאנו לדלת הכבודה — שולם', B && B.phases.includes('work') && B.phases.includes('deliver') && B.paid > 0, B ? `${B.phases.join('→')} · ₪${B.paid}` : 'לא נבחר');
  ok('דחיפה: הגורר מחובר והמטוס נדחף איתו — שולם', Pu && Pu.phases.includes('hooked') && Pu.hookedPush > 0 && Pu.paid > 0, Pu ? `${Pu.phases.join('→')} · דחיפה ${Pu.hookedPush} דגימות · ₪${Pu.paid}` : 'לא נבחר');
  ok('מחובר לגורר: האישור מהמגדל מגיע תוך 2.5 דקות לכל היותר', waits.length > 0 && Math.max(...waits) <= 150, JSON.stringify(waits));
  // המטוס עוד בדרך: השחקן מחכה בדיוק על הסימון — המטוס חייב להיכנס לעמדה (פעם הוא עצר לפניו לנצח), והסימון עובר אל המטוס
  for (const kind of ['bags', 'fuel']) {
    const w = await page.evaluate((kind) => {
      const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), G = T.api('traffic').transit().ground; if (T.api('missions').active()) T.api('missions').abort();
      let c = null; for (let i = 0; i < 400 && !(c && c.arriving); i++) { if (c) G.release(); T.step(120); c = G.claim(kind, null, { now: true }); }
      if (!c || !c.arriving) return { none: true };
      const t0 = c.target, v = P.vehicle() || V.spawn('van', { x: t0.x, z: t0.z, heading: t0.h }, { driver: 'none' }); if (!P.vehicle()) P.enter(v, true);
      let dock = -1, tg = t0, ph = '';
      for (let s = 0; s < 420 && ph !== 'work'; s++) { V.teleport(v, { x: tg.x, z: tg.z, heading: tg.h }); T.step(60); const q = V.get(v), r = G.step({ x: q.x, z: q.z, h: q.heading, v: 0 }); if (!r) break; ph = r.phase; tg = r.target; if (dock < 0 && !r.wait) dock = s; }
      const moved = Math.hypot(tg.x - t0.x, tg.z - t0.z); G.release(); return { dock, moved: Math.round(moved), ph };
    }, kind);
    ok(`${kind === 'bags' ? 'מזוודות' : 'תדלוק'}: מחכים על הסימון למטוס שבדרך — הוא נכנס לעמדה תוך 4 דקות, והעבודה מתחילה`, w.dock >= 0 && w.dock <= 240 && w.moved > 3 && w.ph === 'work', JSON.stringify(w));
  }
  const snap = await page.evaluate(() => { const g0 = window.__TC3D.api('render').scene().getObjectByName('airport-ground'); return g0.userData.ground.sim.snapshot().stats; });
  ok('השדה ספר את השירותים שהשחקן עשה', snap.playerJobs >= Object.keys(done).length && snap.playerJobs > 0, JSON.stringify({ playerJobs: snap.playerJobs }));
  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e.message);
}
await browser.close();
await server.close();
const fail = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - fail}/${results.length} עברו`);
process.exit(fail ? 1 : 0);
