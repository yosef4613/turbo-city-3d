#!/usr/bin/env node
// בדיקת הקריירה "נהג אוטובוס" (missions/jobs/careers/bus.js): ארבעת המצבים מתחילתם ועד הסוף, ושני מצבי תקלה.
//   line — עוצרים בכל תחנה, F פותח, עולים ויורדים, F סוגר · school — ילד שרץ לתחנה, כולם נספרים והמלמד מאשר ·
//   airport — F מעמיס ומוריד מזוודות · express — מדלגים על תחנות ריקות ועוצרים כשצלצלו.
//   ביטול באמצע ומהר מדי: הכול מתנקה. דילוג על נוסעים שלוש פעמים — העבודה נכשלת.
// "נהיגה" בבדיקה: האוטובוס מוצב בתחנה (vehicles.teleport) — נבדקת הלוגיקה של התחנה, ותחנה אחת (line, השנייה) במקשים: גז, בלם ועצירה.
// שימוש: node tests/jobs/bus.mjs [--no-build] [--shots] [--only line,school]
import { openGame, results, ok, finish, build } from './career_helpers.mjs';

const argv = process.argv.slice(2);
build(argv);
const only = (argv[argv.indexOf('--only') + 1] || '').split(',');
const modes = argv.includes('--only') ? only : ['line', 'school', 'airport', 'express'];
const G = await openGame('?test&seed=3&tod=9&nomenu');
const { page, errors } = G;
try {
  const prep = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__jobs, M = T.api('missions');
    H.prepare(); T.api('economy').unlock('jobs:bus');
    const locked = M.jobs().find((j) => j.id === 'bus');
    const no = M.startJob('bus');
    M.license.grant('LIC-05'); T.step(200);
    return { locked, no, open: M.jobs().find((j) => j.id === 'bus') };
  });
  ok('בלי רישיון LIC-05 העבודה לא מתחילה', prep.locked && prep.locked.lic === 'LIC-05' && !prep.no, JSON.stringify(prep.locked));
  ok('אחרי הרישיון — פתוחה', prep.open && prep.open.available);
  for (const mode of modes) {
    const r = await page.evaluate(async (mode) => {
      const T = window.__TC3D, M = T.api('missions'), V = T.api('vehicles'), P = T.api('player'), EC = T.api('economy'), H = window.__jobs;
      const C = window.__career('bus'), dbg = C.debug, sleep = (ms) => new Promise((q) => setTimeout(q, ms));
      window.__force('bus', mode);
      const money0 = EC.money(), out = { mode, objs: [], stops: 0, skipped: 0, maxAboard: 0, maxPeople: 0, doors: 0, bagsHold: 0, runner: false, calls: 0 };
      if (!H.startJob('bus').ok) return { ...out, why: 'start' };
      for (let i = 0; i < 60 && !(dbg() && dbg().people >= 0 && T.api('render').scene().getObjectByName('bus-people')); i++) { T.step(2); await sleep(25); }
      out.crowd = !!T.api('render').scene().getObjectByName('bus-people');
      let lastI = -1;
      for (let k = 0; k < 900 && M.active(); k++) {
        const d = dbg(); if (!d) break;
        const a = M.active();
        if (out.objs[out.objs.length - 1] !== a.objective) out.objs.push(a.objective);
        out.maxAboard = Math.max(out.maxAboard, d.aboard); out.maxPeople = Math.max(out.maxPeople, d.people);
        out.bagsHold = Math.max(out.bagsHold, d.bags.filter((b) => b === 'hold').length);
        if (/רץ לתחנה/.test(a.objective)) out.runner = true;
        const vid = P.vehicle();
        if (d.phase === 'drive' && d.stop) {
          if (d.i !== lastI) {
            lastI = d.i;
            const dk = d.dock, far = (m) => V.teleport(vid, { x: dk.x - dk.f.x * m, z: dk.z - dk.f.z * m, heading: dk.heading });
            far(60); T.step(12);
            if (mode === 'express' && !dbg().need) {
              // נוסעים הלאה בלי לעצור
              T.input.hold('up');
              for (let q = 0; q < 200 && dbg() && dbg().i === lastI; q++) { T.step(10); if (q % 20 === 0) await sleep(0); }
              T.input.release('up'); out.skipped++; continue;
            }
            if (mode === 'line' && d.i === 1) {
              // נהיגה אמיתית: 60 מ' לפני התחנה, גז ואז בלם
              const I = T.input; let q = 0;
              I.hold('up'); for (; q < 400 && dbg().rel.along > 20; q++) T.step(2); I.release('up');
              for (; q < 900; q++) { const v = V.get(vid), a = dbg().rel.along; if (Math.abs(v.speed) < 0.4 && a < 4) break; const stopIn = (v.speed * v.speed) / 9; if (stopIn > a - 0.5) { I.release('up'); I.hold('down'); } else { I.release('down'); if (v.speed < 2.2) I.hold('up'); else I.release('up'); } T.step(2); }
              I.release('up'); I.release('down'); T.step(10);
              out.drove = { docked: dbg().docked, along: +dbg().rel.along.toFixed(1), gap: +dbg().rel.gap.toFixed(1), comfort: dbg().comfort };
              if (!dbg().docked) far(0);
            } else far(0);
            T.step(20);
          }
          if (dbg().docked) { M.trigger('interact'); out.doors++; out.stops++; T.step(10); } else T.step(6);
        } else if (d.phase === 'board') {
          if (/^F — (העמס|הורד)|F — סגור/.test(a.objective)) { M.trigger('interact'); T.step(20); } else T.step(20);
        } else T.step(20);
        if (k % 15 === 0) { T.render(); await sleep(0); }
        out.last = dbg() || out.last;
        if (out.last && T.api('render').info) out.calls = 0;
      }
      out.done = T.events(300).some((e) => e.type === 'mission:completed' && e.payload.id === 'job:bus');
      out.ev = (T.events(300).filter((e) => e.type === 'bus:done').pop() || {}).payload;
      out.paid = EC.money() - money0;
      if (M.active()) { out.stuck = M.active().objective; M.abort(); }
      // ההולכים האחרונים ממשיכים כמה שניות, ואז הכול נעלם
      for (let i = 0; i < 40; i++) { T.step(30); T.render(); }
      out.left = window.__leftovers(['bus-people', 'bus-gear', 'bus-bags', 'bus-school'], '.tc-bus');
      T.step(120);
      return out;
    }, mode);
    console.log('  ' + mode, JSON.stringify({ ...r, objs: undefined, last: undefined }));
    if (argv.includes('-v')) console.log(r.objs.join('\n   '));
    ok(`${mode}: הושלם ושולם`, r.done && r.paid > 0, r.done ? `₪${r.paid}` : JSON.stringify({ why: r.why, stuck: r.stuck, last: r.last }).slice(0, 600));
    ok(`${mode}: נוסעים אמיתיים עלו (דמויות), ושום דבר לא נשאר אחרי`, r.crowd && r.maxAboard > 1 && !r.left.length, `עד ${r.maxAboard} באוטובוס · ${r.left.join()}`);
    if (mode === 'line') ok('line: עצירה אמיתית במקשים — בתחנה, צמוד למדרכה', r.drove && r.drove.docked, JSON.stringify(r.drove));
    if (mode === 'school') ok('school: ילד רץ לתחנה, ואף אחד לא נשאר', r.runner && r.ev && r.ev.missed === 0, JSON.stringify(r.ev));
    if (mode === 'airport') ok('airport: המזוודות הועמסו לתא המטען', r.bagsHold >= 3, 'בתא: ' + r.bagsHold);
    if (mode === 'express') ok('express: תחנות ריקות — בלי לעצור ובלי קנס', r.skipped >= 2 && r.ev && r.ev.missed === 0, `דילוגים ${r.skipped} · עצירות ${r.stops}`);
  }
  // תקלות: סוגרים דלתות לפני שעלו; ביטול באמצע
  const bad = await page.evaluate(async () => {
    const T = window.__TC3D, M = T.api('missions'), V = T.api('vehicles'), P = T.api('player'), H = window.__jobs, C = window.__career('bus'), dbg = C.debug;
    window.__force('bus', 'line'); H.startJob('bus');
    for (let i = 0; i < 20; i++) { T.step(2); await new Promise((q) => setTimeout(q, 20)); }
    const out = { strikes: 0 };
    for (let n = 0; n < 6 && M.active() && dbg(); n++) {
      const d = dbg(); if (d.phase !== 'drive' || !d.stop) { T.step(30); continue; }
      V.teleport(P.vehicle(), { x: d.dock.x, z: d.dock.z, heading: d.dock.heading }); T.step(20);
      M.trigger('interact'); T.step(80); M.trigger('interact'); T.step(3); M.trigger('interact'); T.step(20);
      if (dbg()) out.strikes = Math.max(out.strikes, dbg().strikes);
    }
    T.step(30);
    out.failed = T.events(300).some((e) => e.type === 'mission:failed' && /bus/.test(e.payload.id)); out.active = !!M.active();
    if (M.active()) M.abort();
    T.step(60); T.render();
    out.left1 = window.__leftovers(['bus-people', 'bus-gear', 'bus-bags', 'bus-school'], '.tc-bus');
    H.startJob('bus'); for (let i = 0; i < 20; i++) { T.step(4); await new Promise((q) => setTimeout(q, 10)); }
    const d = dbg(); V.teleport(P.vehicle(), { x: d.dock.x, z: d.dock.z, heading: d.dock.heading }); T.step(30); M.trigger('interact'); T.step(150); T.render();
    out.mid = dbg().phase; M.abort(); T.step(30); T.render();
    out.left2 = window.__leftovers(['bus-people', 'bus-gear', 'bus-bags', 'bus-school'], '.tc-bus');
    out.ctl = P.controlEnabled();
    return out;
  });
  ok('שלוש תלונות — העבודה נכשלת והכול מתנקה', bad.failed && !bad.active && !bad.left1.length, JSON.stringify(bad));
  ok('ביטול כשהדלתות פתוחות — הכול מתנקה, השליטה אצל השחקן', bad.mid === 'board' && !bad.left2.length && bad.ctl, bad.left2.join());
  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message); }
await G.close();
finish();
