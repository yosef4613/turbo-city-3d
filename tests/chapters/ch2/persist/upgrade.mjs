#!/usr/bin/env node
// [סבב 7, פרק 2, סוכן C] אימות שני: השדרוג שמותקן במוסך ב-m08 (מנוע ובלמים רמה 1 — steps.js wait_time/install) — האם הוא
// נשאר על הרכב עד ההקפה (m08.s4): אחרי יציאה וכניסה לרכב (F במקלדת), ואחרי שמירה וטעינה. השדרוג נקרא מהשמירה
// (vehicles.save → list[0].upg) ומ-economy.upgrades().
// שימוש: node tests/chapters/ch2/persist/upgrade.mjs
import { launch, openTest, toChapter2, ok, log, summary } from './lib.mjs';

const browser = await launch();
const G = await openTest(browser);
const { ev, step } = G;
await toChapter2(G);
const upg = () => ev(() => { const T = window.__TC3D; T.save('u'); const s = window.__lastSave; const l = (s && s.systems.vehicles && s.systems.vehicles.list) || []; return { car: l[0] ? l[0].upg : null, econ: T.api('economy').upgrades() }; });
await ev(() => { const T = window.__TC3D, M = T.api('missions'); for (const id of ['m06', 'm07']) { M.start(id, { force: true }); T.step(5); M.complete(); T.step(5); } for (let i = 0; i < 60; i++) T.step(60); M.start('m08', { force: true, from: 2 }); T.step(5); const a = M.active(); const t = a && a.target; if (t) T.api('vehicles').teleport(T.api('player').vehicle(), { x: t.x, z: t.z, heading: 0 }); T.step(30); });
for (let i = 0; i < 150; i++) { const a = await ev(() => window.__TC3D.api('missions').active()); if (a && a.stepId === 'm08.s4') break; await step(60); }
const a = await ev(() => window.__TC3D.api('missions').active());
const u0 = await upg();
log(`אחרי ההתקנה (${a && a.stepId}): ${JSON.stringify(u0)}`);
ok('ההתקנה שמה מנוע ובלמים רמה 1 על הרכב', u0.car && u0.car.engine >= 1 && u0.car.brakes >= 1, JSON.stringify(u0.car));
const vid = await ev(() => window.__TC3D.api('player').vehicle());
await G.tap('use'); await step(90);
const mid = await upg();
await G.enterVehicle(vid); await step(30);
const u1 = await upg();
log(`ברגל: ${JSON.stringify(mid)} · אחרי F חזרה לרכב: ${JSON.stringify(u1)}`);
ok('אחרי יציאה וכניסה (F, F) השדרוג עדיין על הרכב', u1.car && u1.car.engine >= 1 && u1.car.brakes >= 1, JSON.stringify(u1.car));
// מחדש: התקנה שוב (force from 2) ואז שמירה וטעינה
await ev(() => { const T = window.__TC3D, M = T.api('missions'); M.start('m08', { force: true, from: 2 }); T.step(30); });
for (let i = 0; i < 150; i++) { const b = await ev(() => window.__TC3D.api('missions').active()); if (b && b.stepId === 'm08.s4') break; await step(60); }
const u2 = await upg();
await ev(() => { const T = window.__TC3D; T.save('x'); T.step(30); T.load('x'); T.step(60); });
const u3 = await upg();
log(`התקנה שנייה: ${JSON.stringify(u2)} → אחרי שמירה וטעינה: ${JSON.stringify(u3)}`);
ok('אחרי שמירה וטעינה (באמצע m08, לפני ההקפה) השדרוג עדיין על הרכב', u3.car && u3.car.engine >= 1 && u3.car.brakes >= 1, JSON.stringify(u3.car));
await G.close(); await browser.close();
process.exit(summary() ? 1 : 0);
