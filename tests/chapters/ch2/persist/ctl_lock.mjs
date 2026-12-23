#!/usr/bin/env node
// [סבב 7, פרק 2, סוכן C] אימות: טעינה באמצע (כמו "טען" באפליקציית השמירה בטלפון — core.load, אותו מסלול כמו T.load)
// כשהשליטה נעולה — בספירה של המירוץ (m06), בהתקנה במוסך (m08), ובאמצע שיחה עם דמות (m06 שוקי). השמירה שנטענת: שמירה
// "רגילה" מקודם (נסיעה חופשית ליד המוסך). בודקים: אחרי הטעינה אפשר לנהוג (W במקלדת אמיתית) ולצאת מהרכב (F),
// והאם השיחה של הדמות ממשיכה לרוץ ("רפאים") — שורות, מצלמה.
// שימוש: node tests/chapters/ch2/persist/ctl_lock.mjs
import fs from 'node:fs';
import { launch, openTest, toChapter2, ok, log, summary } from './lib.mjs';

const PARTS = String(process.argv.find((a) => a.startsWith('--parts=')) || '--parts=A,B,C').slice(8).split(',');
const browser = await launch();
const G = await openTest(browser);
const { ev, step } = G;
await toChapter2(G);
await step(60);
await ev(() => window.__TC3D.save('free'));
// נסיעה במקלדת: W שלוש שניות משחק → המהירות
async function canDrive() {
  await ev(() => window.__TC3D.step(30));
  await G.page.keyboard.down('KeyW');
  let kmh = 0;
  for (let i = 0; i < 6; i++) { await step(30); kmh = Math.max(kmh, await ev(() => { const T = window.__TC3D; const v = T.api('vehicles').get(T.api('player').vehicle()); return v ? v.kmh : -1; })); }
  await G.page.keyboard.up('KeyW');
  await step(60);
  return kmh;
}
const ctl = () => ev(() => window.__TC3D.api('player').controlEnabled());
const back = () => ev(() => window.__TC3D.load('free'));
let a = null, k = 0;
// השלבים לפי הסוג בנתונים, לא לפי מספר — הסיפור מתעדכן
const CH2 = JSON.parse(fs.readFileSync(new URL('../../../../data/story/missions_ch2.json', import.meta.url), 'utf8')).missions;
const idx = (id, type) => CH2.find((m) => m.id === id).steps.findIndex((q) => q.type === type);
const RACE = idx('m06', 'race'), BUILD = idx('m08', 'garage_build'), TALK = idx('m06', 'talk');

// א. בספירה של המירוץ
if (PARTS.includes('A')) {
await ev((RACE) => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'); for (let i = 0; i < 60 && !M.available().some((a) => a.id === 'm06'); i++) T.step(60); M.start('m06', { force: true, from: RACE }); T.step(30); let a = M.active(); if (a.need && a.needVid) { if (P.vehicle()) { P.exit(true); T.step(5); } P.enter(a.needVid, true); T.step(5); a = M.active(); } const t = a.target; V.teleport(P.vehicle(), { x: t.x, z: t.z, heading: 0 }); for (let i = 0; i < 40 && P.controlEnabled(); i++) T.step(5); }, RACE);
a = await ev(() => window.__TC3D.api('missions').active());
log(`א. ${a.stepId}/${a.phase} שליטה=${await ctl()}`);
ok('א. באמצע הספירה השליטה באמת נעולה (אחרת אין מה לבדוק)', !(await ctl()), a.stepId + '/' + a.phase);
await back();
await step(60);
k = await canDrive();
ok('א. טעינה (כמו "טען" בטלפון) בספירה של המירוץ → אפשר לנהוג', k > 5 && (await ctl()), `controlEnabled=${await ctl()} · מהירות מרבית ב-W: ${k} קמ"ש`);
await step(60 * 30);
k = await canDrive();
ok('א. גם אחרי 30 שנ\' — אפשר לנהוג', k > 5, `${k} קמ"ש · controlEnabled=${await ctl()}`);
// F — יציאה מהרכב
await G.tap('use'); await step(90);
const mode = await ev(() => window.__TC3D.api('player').mode());
log(`   F → mode=${mode}`);
// מה מחזיר את השליטה? G — המשימה (m06) ממשיכה מהמירוץ: אם קו הזינוק קרוב — אי אפשר לנסוע אליו
const m06 = await ev(() => { const T = window.__TC3D; return T.api('missions').available().map((x) => x.id); });
log(`   זמינות: ${m06}`);
await ev(() => window.__TC3D.api('player').setControlEnabled(true));
await back(); await step(30);
}

// ב. בהתקנה במוסך (m08.s3)
if (PARTS.includes('B')) {
await ev((BUILD) => { const T = window.__TC3D, M = T.api('missions'); M.start('m06', { force: true }); T.step(5); M.complete(); M.start('m07', { force: true }); T.step(5); M.complete(); M.start('m08', { force: true, from: BUILD }); T.step(5); const a = M.active(); const t = (a && a.target) || T.api('world').poi('garage_turbo'); T.api('vehicles').teleport(T.api('player').vehicle(), { x: t.x, z: t.z, heading: 0 }); for (let i = 0; i < 80 && T.api('player').controlEnabled(); i++) T.step(5); }, BUILD);
a = await ev(() => window.__TC3D.api('missions').active());
log(`ב. ${a.stepId}/${a.phase || ''} "${a.objective}" שליטה=${await ctl()}`);
ok('ב. באמצע ההרכבה השליטה באמת נעולה', !(await ctl()), a.stepId + '/' + (a.phase || ''));
await back();
await step(60);
k = await canDrive();
ok('ב. טעינה באמצע ההתקנה במוסך → אפשר לנהוג', k > 5 && (await ctl()), `controlEnabled=${await ctl()} · ${k} קמ"ש`);
await ev(() => window.__TC3D.api('player').setControlEnabled(true));
await back(); await step(30);
}

// ג. באמצע שיחה עם שוקי (npc.converse) — השיחה ממשיכה אחרי הטעינה?
if (PARTS.includes('C')) {
await ev((TALK) => { const T = window.__TC3D, M = T.api('missions'); M.start('m06', { force: true, from: TALK }); T.step(30); const a = M.active(); if (a && a.target) { const P = T.api('player'); if (P.vehicle()) { P.exit(true); T.step(10); } P.teleport(a.target.x + 1.6, a.target.z, 0); } T.step(240); }, TALK);
const s0 = await ev(() => { const s = window.__TC3D.state(); return { conv: s.npc.conversing, convo: s.npc.convo, ctl: window.__TC3D.api('player').controlEnabled(), seq: window.__TC3D.events(1)[0].seq }; });
log(`ג. לפני הטעינה: ${JSON.stringify(s0)}`);
await back();
let lines = 0, cam = null;
for (let i = 0; i < 20; i++) {
  await step(60);
  const s = await ev((seq) => { const T = window.__TC3D, s = T.state(); return { conv: s.npc.conversing, cam: s.player.cam, ctl: T.api('player').controlEnabled(), lines: T.events(300).filter((e) => e.seq > seq && (e.type === 'npc:line' || (e.type === 'audio:voice-start' && /^m06/.test(e.payload.lineId || '')))).length, active: !!T.api('missions').active() }; }, s0.seq);
  lines = s.lines; cam = s.cam;
  if (i === 1 || !s.conv) { log(`   +${i + 1} שנ': משוחחת=${s.conv} שליטה=${s.ctl} מצלמה=${s.cam} שורות/קולות של m06 אחרי הטעינה=${s.lines} משימה פעילה=${s.active}`); if (!s.conv) break; }
}
ok('ג. אחרי טעינה באמצע שיחה — השיחה של שוקי לא ממשיכה (בלי שורות, בלי מצלמה)', lines === 0, `שורות/קולות של m06 אחרי הטעינה: ${lines}`);
k = await canDrive();
ok('ג. אחרי שהשיחה נגמרה — אפשר לנהוג', k > 5, `${k} קמ"ש`);
}
const se = await G.sysErrors();
ok('אין שגיאות מערכת', !se.length, se.join(' | '));
await G.close(); await browser.close();
process.exit(summary() ? 1 : 0);
