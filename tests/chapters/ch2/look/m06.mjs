#!/usr/bin/env node
// [סוכן D] m06 "שוקי מאתגר" — מראה וחוויה: ההצעה בטלפון, G, הכרזה, הסמן במפה ובעולם (יום/לילה), שוקי פנים אל פנים,
// ספירה לאחור, שערי המירוץ בטיילת (יום/לילה, הבא מודגש), היריב, הצלחה, כישלון ("לנסות שוב?").
// מצב: ?test&rstill&keys — G/M/Esc במקלדת אמיתית; קיצורים (טלפורט, start force) רק כדי להגיע למקום.
// שימוש: npx vite build && R_OUT=/tmp/ch2/D node tests/chapters/ch2/look/m06.mjs
import { open } from './lib.mjs';

const g = await open('?test&rstill&keys', { w: 1280, h: 720 });
const { page, moment, step, evs, key, sleep } = g;
const E = (fn, a) => page.evaluate(fn, a);
const allEv = [];
const grab = async () => { const e = await evs(); allEv.push(...e); return e; };
try {
  // ---- הכנה: פרק 1 גמור, יוסף ברכב ליד המוסך ----
  console.log('prep:', await E(() => window.__h.prepCh1()));
  await E(() => { const h = window.__h; const gp = h.poi('garage_turbo'); h.car('pickup_old'); h.tp(gp.x + 30, gp.z + 30, 0); });
  await step(60);
  // ההצעה: m06 זמינה אחרי 45 שנ' — מחכים
  for (let i = 0; i < 8; i++) { await step(600, 300); const av = await E(() => window.__TC3D.api('missions').available().map((a) => a.id)); if (av.includes('m06')) break; }
  await step(30);
  await moment('m06_00_offer_notif', 'ההודעה "לחץ G כדי לענות" (טלפון)');
  await grab();
  // ---- G ----
  await key('KeyG');
  await step(20);
  await moment('m06_01_start_banner', 'הכרזת פרק 2 / המשימה אחרי G');
  await step(100);
  await moment('m06_02_intro_msgs', 'הודעות הפתיחה של שוקי + המטרה');
  await step(200);
  await moment('m06_03_intro_msgs2', 'הודעה שנייה');
  // ---- המפה ----
  await key('KeyM');
  await sleep(400);
  await moment('m06_04_map', 'המפה המלאה — הסמן של המטרה', { render: true });
  await key('Escape');
  await step(5);
  // ---- הסמן בעולם ----
  const tg = await E(() => window.__TC3D.api('missions').active().target);
  console.log('target s1:', JSON.stringify(tg));
  await E((tg) => { window.__h.facing(tg.x, tg.z, 90, Math.PI * 0.0); }, tg);
  await E(() => window.__TC3D.setTime(18));
  await step(40);
  await moment('m06_05_marker_world_dusk', 'הסמן בעולם, 90 מ\' לפני, 18:00');
  await E(() => window.__TC3D.setTime(22.5));
  await step(20);
  await moment('m06_06_marker_world_night', 'הסמן בעולם, לילה');
  await E(() => window.__TC3D.setTime(17));
  // ---- מגיעים: שוקי פנים אל פנים ----
  await E((tg) => { window.__h.facing(tg.x, tg.z, 8, 0); }, tg);
  await step(30);
  const conv = [];
  for (let i = 0; i < 60; i++) {
    await step(30);
    const e = await grab();
    const lines = e.filter((x) => x.type === 'npc:line' || x.type === 'audio:voice-start' || x.type === 'audio:voice-end');
    for (const l of lines) console.log('   ev', l.tick, l.type, JSON.stringify(l.p));
    const nl = e.find((x) => x.type === 'npc:line');
    if (nl) {
      await step(40);
      const chk = await E(() => window.__h.npcCheck('shuki'));
      const st = await E(() => window.__TC3D.state().npc.convo);
      conv.push({ line: nl.p.lineId, chk, st });
      console.log('   shuki:', JSON.stringify(chk), JSON.stringify(st));
      await moment('m06_1' + conv.length + '_shuki_' + (nl.p.lineId || ''), 'שוקי פנים אל פנים, שורה ' + nl.p.lineId);
    }
    if (e.some((x) => x.type === 'npc:converse-end')) break;
  }
  await step(30);
  await moment('m06_20_race_count', 'אחרי השיחה — ספירה לאחור / קו הזינוק');
  for (let i = 0; i < 6; i++) { await step(20); const a = await E(() => window.__TC3D.api('missions').active()); if (a && a.phase === 'run') break; }
  await moment('m06_21_race_go', '"צא!" — היריב לידנו, השער הראשון');
  // מבט על המסלול: שער נוכחי + הבא — מרחוק, ביום ובלילה
  const course = await E(() => { const a = window.__TC3D.api('missions').active(); return { t: a.target, obj: a.objective }; });
  console.log('race target:', JSON.stringify(course));
  const shotsGate = async (tag) => {
    const a = await E(() => window.__TC3D.api('missions').active());
    if (!a || !a.target) return;
    const t = a.target;
    const p = await E(() => window.__h.pos());
    const ang = Math.atan2(t.x - p.x, -(t.z - p.z));
    await E(([t, ang]) => window.__h.facing(t.x, t.z, 120, ang), [t, ang]);
    await step(30);
    await moment('m06_' + tag + '_far', 'השער הבא מ-120 מ\'');
    await E(([t, ang]) => window.__h.facing(t.x, t.z, 40, ang), [t, ang]);
    await step(20);
    await moment('m06_' + tag + '_near', 'השער מ-40 מ\'');
  };
  await shotsGate('22_gate1_day');
  // עוברים שערים בטלפורט (רק כדי להגיע) — וצילומים בשער 3 בלילה
  for (let k = 0; k < 30; k++) {
    const a = await E(() => window.__TC3D.api('missions').active());
    if (!a || a.id !== 'm06' || a.type !== 'race') break;
    if (k === 2) { await E(() => window.__TC3D.setTime(22.5)); await shotsGate('23_gate3_night'); await E(() => window.__TC3D.setTime(17.5)); }
    if (k === 4) { await moment('m06_24_race_hud', 'HUD במירוץ — מקום, נקודה'); }
    const t = a.target;
    await E((t) => window.__h.facing(t.x, t.z, 3, 0), t);
    await step(8);
    const e = await grab();
    if (e.some((x) => x.type === 'mission:completed' || x.type === 'mission:failed')) break;
  }
  await step(10);
  await moment('m06_30_success', 'מסך ההצלחה');
  await step(90);
  await moment('m06_31_success_2', 'אחרי 1.5 שנ\' — שיחת שוקי');
  await step(240);
  await moment('m06_32_success_3', 'אחרי 5.5 שנ\'');
  await step(600, 120);
  await moment('m06_33_after', 'אחרי 15 שנ\' — ריבי / מירוצים נפתחו');
  // ---- כישלון: היריב מגיע ראשון ----
  await E(() => { const M = window.__TC3D.api('missions'); M.start('m06', { force: true, from: 2 }); });
  await step(30);
  const st0 = await E(() => window.__TC3D.api('missions').active());
  console.log('retry race:', JSON.stringify(st0));
  // קו הזינוק
  if (st0 && st0.target) { await E((t) => window.__h.facing(t.x, t.z, 6, 0), st0.target); }
  for (let i = 0; i < 20; i++) { await step(30); const a = await E(() => window.__TC3D.api('missions').active()); if (a && a.phase === 'run') break; }
  // מחכים שהיריב יסיים (השחקן עומד), ואז עוברים את השערים
  for (let i = 0; i < 40; i++) { await step(300, 300); const e = await grab(); const s = await E(() => window.__TC3D.api('missions').active()); if (!s) break; const ob = s.objective || ''; if (i % 5 === 0) console.log('  wait rival', ob); const fin = await E(() => { const T = window.__TC3D; return T.state().missions; }); if (i > 22) break; }
  for (let k = 0; k < 30; k++) {
    const a = await E(() => window.__TC3D.api('missions').active());
    if (!a || a.type !== 'race') break;
    await E((t) => window.__h.facing(t.x, t.z, 3, 0), a.target);
    await step(8);
  }
  await step(10);
  await moment('m06_40_fail', 'כישלון — באנר, הודעה, "לנסות שוב?"');
  await step(120);
  await moment('m06_41_fail_2', 'כישלון +2 שנ\'');
  await step(300);
  await moment('m06_42_fail_3', 'כישלון +7 שנ\'');
  await grab();
} catch (e) {
  console.log('שגיאה בתסריט:', e.stack || e);
}
const vo = allEv.filter((x) => /audio:voice|npc:line|ui:phone|mission:|race:/.test(x.type));
console.log('\nאירועים:');
for (const x of vo) console.log(x.tick, x.type, JSON.stringify(x.p));
console.log('לוג:', g.log.slice(0, 20));
g.report.push({ events: allEv });
g.save('m06.json');
await g.close();
process.exit(0);
