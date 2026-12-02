#!/usr/bin/env node
// [סבב 7, פרק 2, סוכן C] m06 (מירוץ בטיילת) ו-m07 (המטופל לבית החולים) בשעות שונות, בגשם/סערה ובתנועה צפופה.
// ההגעה (מותר): m01–m05 בכוח, ההתחלה מהשלב של המירוץ/ההסעה (start force from), השעה (T.setTime), מזג האוויר
// (render.setWeather — כמו ש-missions עושה), צפיפות התנועה (traffic.setDensity 2 — המרבי). הנהיגה עצמה — הבוט במקלדת.
// לכל תנאי: האם המשימה אפשרית (הבוט מסיים / כמה שערים / מקום / זמן / נוחות), וצילומים בקו הזינוק, בשער ובלילה
// (/tmp/ch2/C/cond_*.png) — לבדוק בעין שהשערים, הסמנים והיריב נראים.
// שימוש: node tests/chapters/ch2/persist/conditions.mjs [--only=m06] [--conds=night,storm] [--full=night,storm,dense]
import fs from 'node:fs';
import path from 'node:path';
import { launch, openTest, toChapter2, runActive, ok, log, arg, OUT, summary } from './lib.mjs';

const CONDS = {
  morning: { tod: 8.5, weather: 'clear', density: 1, label: 'בוקר 08:30' },
  noon: { tod: 12.5, weather: 'clear', density: 1, label: 'צהריים 12:30' },
  evening: { tod: 18.6, weather: 'clear', density: 1, label: 'ערב 18:36' },
  night: { tod: 22, weather: 'clear', density: 1, label: 'לילה 22:00' },
  storm: { tod: 22, weather: 'storm', density: 1, label: 'לילה + סערה' },
  rain: { tod: 12.5, weather: 'rain', density: 1, label: 'צהריים + גשם' },
  dense: { tod: 17.5, weather: 'rain', density: 2, label: 'ערב (שעת עומס) + גשם + תנועה ×2' },
};
const ONLY = String(arg('--only', 'm06,m07')).split(',');
const LIST = String(arg('--conds', 'morning,noon,evening,night,storm,dense')).split(',');
const FULL = String(arg('--full', 'night,storm,dense')).split(',');
const browser = await launch();
const out = [];
for (const c of LIST) {
  const C = CONDS[c];
  for (const id of ONLY) {
    const G = await openTest(browser);
    const { ev, step } = G;
    try {
      await toChapter2(G);
      if (id === 'm07') await ev(() => { const M = window.__TC3D.api('missions'); M.start('m06', { force: true }); window.__TC3D.step(5); M.complete(); window.__TC3D.step(5); });
      const from = id === 'm06' ? 2 : 2;
      await ev(([id, from, C]) => {
        const T = window.__TC3D;
        T.api('traffic').setDensity(C.density);
        T.api('render').setWeather(C.weather, 0);
        T.setTime(C.tod);
        T.api('missions').start(id, { force: true, from });
        T.step(10);
      }, [id, from, C]);
      // ליד ההתחלה של השלב (קו הזינוק / השוק) — בנסיעה קצרה אליו
      const a0 = await ev(() => window.__TC3D.api('missions').active());
      await ev((t) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), Cy = T.api('city'); const n = Cy.nearestRoad(t.x, t.z, 200) || { x: t.x, z: t.z, heading: 0 }; const h = n.heading || 0; V.teleport(P.vehicle(), { x: n.x - Math.sin(h) * 60, z: n.z + Math.cos(h) * 60, heading: h }); T.step(60); }, a0.target);
      const full = FULL.includes(c);
      const rec = { id, cond: c, label: C.label, full };
      let shots = 0, gates = 0;
      const t0 = Date.now();
      const r = await runActive(G, id, {
        retry: 0, adaptive: true, boost: true, raceSpeed: 34, deliverSpeed: 14, verbose: false,
        hook: async (s) => {
          const a = s.a;
          if (a.type === 'race' && a.phase === 'count' && !shots) { shots++; await step(30); rec.shotStart = await G.shot(`cond_${id}_${c}_start`); const st = await ev(() => { const s = window.__TC3D.state(); return { rivals: s.vehicles.list.filter((v) => v.type === 'sport' && v.driver === 'ai').length, weather: s.render && s.render.weather, cars: s.traffic && s.traffic.count, tod: s.tod }; }); Object.assign(rec, st); }
          if (a.type === 'deliver' && a.phase === 'drop' && !shots) { shots++; rec.shotPick = await G.shot(`cond_${id}_${c}_pickup`); const st = await ev(() => { const s = window.__TC3D.state(); return { weather: s.render && s.render.weather, cars: s.traffic && s.traffic.count, tod: s.tod }; }); Object.assign(rec, st); }
          return null;
        },
        every: async (s) => {
          const a = s.a;
          if (a.type === 'race' && a.phase === 'run') {
            const m = /נקודה (\d+)\/(\d+)/.exec(a.objective || '');
            if (m) { gates = +m[1] - 1; rec.gatesTotal = +m[2]; rec.place = (/מקום (\d)/.exec(a.objective) || [])[1]; }
            if (gates === 3 && !rec.shotGate) rec.shotGate = await G.shot(`cond_${id}_${c}_gate3`);
            if (!full && gates >= 4) return 'abort';
          }
          if (a.type === 'deliver' && a.phase === 'drop') {
            rec.comfort = +((/נוחות (\d+)%/.exec(a.objective || '') || [])[1] || 0);
            rec.timeLeft = a.timeLeft;
            if (!full && (a.timeLeft || 150) < 110) { rec.shotDrive = await G.shot(`cond_${id}_${c}_drive`); return 'abort'; }
          }
          return null;
        },
      });
      rec.completed = r.completed; rec.failed = r.failed; rec.secs = r.secs; rec.gates = gates; rec.realMin = Math.round((Date.now() - t0) / 60000);
      const evs = await ev(() => window.__TC3D.events(300).filter((e) => e.type === 'race:finished' || e.type === 'mission:failed' || e.type === 'mission:completed').map((e) => ({ t: e.type, p: e.payload })));
      rec.events = evs;
      const se = await G.sysErrors();
      rec.errors = se.concat(G.errors).slice(0, 3);
      rec.unstuck = G.notes.filter((n) => /נחלץ/.test(n)).length;
      out.push(rec);
      const fin = evs.find((e) => e.t === 'race:finished');
      ok(`${id} · ${C.label}${full ? '' : ' (חלקי)'}: ${r.completed ? 'הושלמה' : full ? 'לא הושלמה' : 'אפשרית עד ' + (id === 'm06' ? gates + ' שערים' : 'הדרך לבית החולים')}`, full ? r.completed || (fin && fin.p.place > 1) : gates >= 4 || id === 'm07',
        `${id === 'm06' ? `שערים ${gates}/${rec.gatesTotal || '?'} · מקום ${fin ? fin.p.place : rec.place} · זמן ${fin ? fin.p.time : '—'}` : `נוחות ${rec.comfort}% · נשאר ${rec.timeLeft} שנ'`} · ${r.failed && r.failed.length ? 'כישלון: ' + r.failed.join(',') : ''} · מכוניות ${rec.cars} · ${rec.weather} · ${rec.realMin} דק' אמת${rec.unstuck ? ' · חילוצי בוט ' + rec.unstuck : ''}${rec.errors.length ? ' · שגיאות: ' + rec.errors.join(' | ') : ''}`);
    } catch (e) { console.error(e); ok(`${id} · ${C.label}: בלי חריגה`, false, e.message); }
    await G.close();
  }
}
fs.writeFileSync(path.join(OUT, 'conditions.json'), JSON.stringify(out, null, 1));
await browser.close();
process.exit(summary() ? 1 : 0);
