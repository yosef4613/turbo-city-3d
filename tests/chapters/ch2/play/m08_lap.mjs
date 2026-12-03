#!/usr/bin/env node
// [סבב 7, סוכן A — פרק 2] m08 "השדרוג של שבתאי": (א) נתוני הרכב לפני ההתקנה ואחריה — 0–100, מהירות אחרי 400 מ',
// בלימה 100–0 (מקלדת אמיתית על הכביש הישר הארוך ליד שדה התעופה, 1640→2156 ב-z=3345, בלי תנועה — רק מדידת הרכב);
// (ב) הקפות בשלב m08.s4 (מסלול המירוצים, יעד 95 שנ') בכמה סגנונות נהיגה, לפני השדרוג ואחריו (vehicles.setUpgrades —
// בדיוק מה ש-s3 עושה: מנוע ובלמים רמה 1). המשימה מתחילה ב-M.start(m08, {from: 3}) והרכב 40 מ' לפני הזינוק (רק כדי להגיע).
// שימוש: node tests/chapters/ch2/play/m08_lap.mjs [--car=oldpickup] [--styles=careful,reasonable,brisk,fast] [--plan=0:careful,1:fast] [--no-stats] [--no-install] [--no-laps]
import { launch, toChapter2, STYLES, writeJson } from './lib.mjs';
import { courses } from './course.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
const CAR = arg('car', 'oldpickup');
const STY = arg('styles', 'careful,reasonable,brisk,fast').split(',');
const C = courses().m08;
const out = { car: CAR, stats: {}, laps: [] };

const G = await launch();
const vid = await toChapter2(G, { car: CAR });
console.log(`עלה (${G.loadS.toFixed(0)} שנ'), רכב ${vid} ${CAR}`);

// ---------- (א) נתוני הרכב ----------
async function measure(label) {
  const r = await G.ev(async (vid) => {
    const T = window.__TC3D, V = T.api('vehicles'), TR = T.api('traffic');
    TR.setDensity(0); TR.clearArea(1900, 3345, 400); T.step(10);
    V.teleport(vid, { x: 1645, z: 3346.5, heading: Math.PI / 2 }); V.repair(vid); T.step(60);
    const kb = (c, d) => window.kbd(c, d);
    const spd = () => Math.abs(V.get(vid).speed);
    const keep = async () => { const v = V.get(vid); const e = (3346.5 - v.z); const want = Math.PI / 2 - Math.max(-0.3, Math.min(0.3, e * 0.05)); const err = Math.atan2(Math.sin(want - v.heading), Math.cos(want - v.heading)); await kb('KeyA', err < -0.02); await kb('KeyD', err > 0.02); };
    await kb('KeyW', true);
    let t = 0, t100 = null, d100 = null, x0 = V.get(vid).x, v400 = null, t400 = null;
    while (t < 60 * 40) {
      await keep(); T.step(2); t += 2;
      const v = V.get(vid), d = v.x - x0;
      if (t100 == null && spd() * 3.6 >= 100) { t100 = t / 60; d100 = d; }
      if (v400 == null && d >= 400) { v400 = spd() * 3.6; t400 = t / 60; }
      if (v400 != null && t100 != null) break;
      if (d > 500) break;
    }
    await kb('KeyW', false); await kb('KeyA', false); await kb('KeyD', false);
    // בלימה מ-100 (או מהמהירות שהגענו אליה): חוזרים, תאוצה עד 100, ואז S עד עצירה
    V.teleport(vid, { x: 1645, z: 3346.5, heading: Math.PI / 2 }); T.step(60);
    await kb('KeyW', true);
    let k = 0;
    while (spd() * 3.6 < 100 && k < 60 * 40) { await keep(); T.step(2); k += 2; }
    await kb('KeyW', false);
    const vb = spd() * 3.6, xb = V.get(vid).x;
    await kb('KeyS', true);
    let tb = 0;
    while (spd() > 0.3 && tb < 60 * 10) { await keep(); T.step(1); tb++; }
    await kb('KeyS', false); await kb('KeyA', false); await kb('KeyD', false);
    TR.setDensity(1);
    return { t100: t100 && +t100.toFixed(2), d100: d100 && Math.round(d100), v400: v400 && Math.round(v400), t400: t400 && +t400.toFixed(2), brakeFrom: Math.round(vb), brakeM: +(V.get(vid).x - xb).toFixed(1), brakeS: +(tb / 60).toFixed(2) };
  }, vid);
  console.log(`  ${label}: 0–100 ב-${r.t100 ?? '—'} שנ' (${r.d100 ?? '—'} מ') · 400 מ' ב-${r.t400} שנ', ${r.v400} קמ"ש · בלימה ${r.brakeFrom}→0 ב-${r.brakeM} מ' (${r.brakeS} שנ')`);
  return r;
}
const upgrade = (lv) => G.ev(([vid, lv]) => { window.__TC3D.api('vehicles').setUpgrades(vid, { engine: lv, brakes: lv }); }, [vid, lv]);
if (!argv.includes('--no-stats')) {
  await upgrade(0);
  out.stats.before = await measure('לפני השדרוג');
  await upgrade(1);
  out.stats.after = await measure('אחרי (מנוע+בלמים 1)');
  await upgrade(3);
  out.stats.max = await measure('מנוע+בלמים 3 (לשם השוואה)');
}

// ---------- (ב) הקפות ----------
async function lap(style, lv) {
  await upgrade(lv);
  await G.ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); window.__TC3D.step(5); M.start('m08', { force: true, from: 3 }); window.__TC3D.step(5); });
  const h = C.start.heading, bx = C.start.x - Math.sin(h) * 40, bz = C.start.z + Math.cos(h) * 40;
  await G.ev(([vid, x, z, h]) => { const T = window.__TC3D, V = T.api('vehicles'); V.teleport(vid, { x, z, heading: h }); V.repair(vid); T.step(30); }, [vid, bx, bz, h]);
  let s = await G.st();
  await G.drive([[bx, bz], [C.start.x, C.start.z]], STYLES.careful, { stopShort: 1 });
  for (let k = 0; k < 40; k++) { s = await G.st(); if (s.a && s.a.phase === 'run') break; await G.step(10); }
  await G.events();
  const t0 = s.tick;
  const d = await G.drive(C.path, STYLES[style], { race: true, max: 60 * 200 });
  s = await G.st();
  const evs = await G.events();
  const fin = evs.find((e) => e.type === 'race:finished');
  const failed = evs.find((e) => e.type === 'mission:failed');
  const done = evs.find((e) => e.type === 'mission:completed');
  const gps = evs.filter((e) => e.type === '__gps' && e.p).map((e) => ({ t: +((e.tick - t0) / 60).toFixed(1), len: e.p.len, straight: e.p.straight, at: [e.p.px, e.p.pz] }));
  const coll = evs.filter((e) => e.type === 'vehicle:collision').map((e) => [e.p.other, e.p.impulse]);
  const r = { style, upg: lv, time: fin ? fin.p.time : null, result: done ? 'completed' : failed ? failed.p.reason : 'none', maxK: d.maxK, why: d.why, nitro: d.nit, collisions: coll, gpsOdd: gps.filter((g) => g.len > g.straight * 2.5 + 60), dmg: Math.round(s.dmg * 100) };
  console.log(`  הקפה ${style} שדרוג ${lv}: ${r.time ?? '—'} שנ' → ${r.result} (שיא ${r.maxK} קמ"ש, התנגשויות ${coll.length}${r.gpsOdd.length ? ', GPS מוזר: ' + JSON.stringify(r.gpsOdd) : ''})`);
  out.laps.push(r);
  return r;
}
// ---------- (ג) ההתקנה האמיתית (m08.s3) — והאם היא נשארת כשיוצאים מהרכב ונכנסים שוב ----------
if (!argv.includes('--no-install')) {
  await upgrade(0);
  await G.ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); window.__TC3D.step(5); M.start('m08', { force: true, from: 2 }); window.__TC3D.step(5); });
  let s = await G.st();
  const tg = s.a.target;
  await G.ev(([vid, x, z]) => { const T = window.__TC3D, V = T.api('vehicles'); V.teleport(vid, { x, z, heading: 0 }); T.step(30); }, [vid, tg.x, tg.z + 30]);
  s = await G.st();
  await G.drive([[s.p.x, s.p.z], [tg.x, tg.z]], STYLES.careful, { stopShort: 2 });
  for (let k = 0; k < 80; k++) { s = await G.st(); if (!s.a || s.a.stepId !== 'm08.s3') break; await G.step(20); }
  const upgOf = (sv) => ((sv && sv.systems.vehicles.list) || [])[0] || {};
  const afterInstall = upgOf(await G.saveData()).upg;
  const ev1 = await G.events();
  const toast = ev1.find((e) => e.type === '__toast' && /שדרוג/.test(e.p.text));
  await G.tap('KeyF', 90);
  const onFoot = await G.ev(() => window.__TC3D.api('player').vehicle());
  await G.tap('KeyF', 120);
  await G.step(40);
  const afterReenter = upgOf(await G.saveData()).upg;
  const econ = await G.ev(() => { const E = window.__TC3D.api('economy'); return E.upgrades ? E.upgrades() : null; });
  out.install = { step: s.a && s.a.stepId, afterInstall, toast: toast && toast.p.text, onFootVid: onFoot, afterReenter, economyLevels: econ };
  console.log(`  ההתקנה (s3): ${JSON.stringify(afterInstall)} (${toast ? toast.p.text : 'בלי הודעה'}) → יציאה וכניסה (F, F): ${JSON.stringify(afterReenter)} · economy: ${JSON.stringify(econ)}`);
  await G.ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); });
}
if (!argv.includes('--no-laps')) {
  // --plan=0:careful,1:reasonable,… (רמת שדרוג:סגנון); בלי — כל הסגנונות בשתי הרמות
  const PLAN = arg('plan', '') ? arg('plan', '').split(',').map((x) => x.split(':')) : [0, 1].flatMap((lv) => STY.map((st) => [lv, st]));
  for (const [lv, st] of PLAN) await lap(st, +lv);
}
writeJson(`m08_${CAR}.json`, out);
console.log('שגיאות:', G.errors.slice(0, 3));
await G.close();
