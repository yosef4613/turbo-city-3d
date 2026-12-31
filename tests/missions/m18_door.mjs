#!/usr/bin/env node
// m18, מחסן 228 בנמל: נכנסים ברגל מכל מקום בפתח שרואים, גם עם כוכבי משטרה, וגם כשרכב עומד ליד הדלת (הבעלים נתקע כאן, 30.12).
// שימוש: node tests/missions/m18_door.mjs <dist> [צילום_בסיס]
import { open } from './probe_lib.mjs';
const [dist = process.env.TC3D_DIST || 'dist', out] = process.argv.slice(2).filter((a) => !a.startsWith('--')); let bad = 0, n = 0;
const ok = (name, c, info) => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name}${info === undefined ? '' : ' — ' + JSON.stringify(info)}`); };
const h = await open(dist, '&q=low', { width: 640, height: 360 }), real = (ms) => h.page.waitForTimeout(ms);
await h.ev(() => {
  const T = window.__TC3D, A = T.api, I = T.input, RM = () => A('city').rooms(), D = () => RM().places().find((q) => q.id === 'port').doors[0], turn = (x, z) => (Math.atan2(x, -z) + Math.PI * 2) % (Math.PI * 2);
  window.__D = {
    at(dist, side) { const d = D(), [nx, nz] = d.out; return [d.sill[0] + nx * dist - nz * side, d.sill[1] + nz * dist + nx * side, turn(-nx, -nz)]; },
    st() { const P = A('player'), p = P.position(), d = D(), [nx, nz] = d.out, a = A('missions').active() || {}; return { step: a.stepId, state: RM().state(), room: RM().building(), to: +((p.x - d.sill[0]) * nx + (p.z - d.sill[1]) * nz).toFixed(2), side: +(-(p.x - d.sill[0]) * nz + (p.z - d.sill[1]) * nx).toFixed(2), wanted: A('police').wanted(), err: RM().err() }; },
    start() { A('police').clear('test'); A('missions').start('m18', { force: true, cut: true, from: 1 }); T.stepOnly(60); if (A('player').mode() !== 'foot') { A('player').exit(true); T.stepOnly(90); } },
    foot(dist, side) { const [x, z, hd] = this.at(dist, side); A('player').teleport(x, z, hd); T.stepOnly(30); },
    face() { const P = A('player'), p = P.position(), d = D(); P.teleport(p.x, p.z, turn(d.sill[0] - p.x, d.sill[1] - p.z)); T.stepOnly(4); },
    walk(k) { I.hold('up'); for (let i = 0; i < k && RM().state() === 'out'; i++) T.stepOnly(10); I.clear(); },
    say() { return (A('missions').active() || {}).objective; },
  };
});
const st = () => h.ev(() => window.__D.st());
const leave = async () => { if ((await st()).state === 'in') { await h.ev(() => window.__TC3D.api('city').rooms().exit()); await real(900); await h.ev(() => window.__TC3D.stepOnly(60)); } };
const go = async (name) => { await h.ev(() => window.__D.walk(60)); for (let i = 0; i < 20 && (await st()).state === 'entering'; i++) await real(500); await h.ev(() => window.__TC3D.stepOnly(30)); const b = await st(); ok(name, b.state === 'in' && b.room === 'port' && !b.wanted, b); if (b.state !== 'in' && out) await h.page.screenshot({ path: `${out}_${n}.png` }); await leave(); };
for (const [d, s, f] of [[10, 0], [10, 3], [10, -3], [5, 4, 1], [5, -4, 1]]) { await h.ev(([d, s, f]) => { window.__D.start(); window.__D.foot(d, s); if (f) window.__D.face(); }, [d, s, f]); if (!s) ok('ההוראה אומרת ללכת לתוך הפתח', /ישר לתוך הפתח/.test(await h.ev(() => window.__D.say())), await h.ev(() => window.__D.say())); await go(`ברגל, ${d} מ' מהדלת, ${s} מ' מהאמצע`); }
await h.ev(() => { window.__D.start(); window.__TC3D.api('police').setWanted(2, 'test'); window.__TC3D.stepOnly(10); window.__D.foot(6, 0); }); await go('שני כוכבים: המבנה של המשימה פתוח, והמרדף נגמר');
for (const [d, s, hd] of [[3, 0, 0], [3.5, 1.5, 0.6], [2.6, 0.8, 1.57], [5, 2, 0.4]]) {
  await h.ev(([d, s, hd]) => { window.__D.start(); const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), Q = window.__D.at(d, s); for (const v of V.list()) if (v.type === 'sport' && v.id !== P.vehicle()) V.despawn(v.id); /* הרכבים של המקרים הקודמים: בלי זה הרכב הבא נוצר בתוכם */ window.__D.foot(12, 0); const id = V.spawn('sport', { x: Q[0], z: Q[1], heading: Q[2] + hd }); T.stepOnly(60); P.enter(id, true); T.stepOnly(30); }, [d, s, hd]);
  if (!s) ok('בתוך הרכב ההוראה אומרת לצאת', /^צא מהרכב \(E\)/.test(await h.ev(() => window.__D.say())), await h.ev(() => window.__D.say()));
  await h.ev(() => { const T = window.__TC3D; T.api('player').exit(true); T.stepOnly(90); window.__D.face(); }); await go(`רכב ספורט ${d} מ' מהדלת`);
}
// הרכב עצר בדיוק על הסמן, צמוד לפתח, ויורדים ממנו רגיל (E, עם התנועה): יוסף בין הרכב לקיר, הולך אל הפתח ונכנס
for (const hd of [-2.99, 0.15, 1.57]) {
  await h.ev((hd) => { window.__D.start(); const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), g = T.api('missions').active().target; for (const v of V.list()) if (/^(sport|sedan)$/.test(v.type) && v.id !== P.vehicle() && Math.hypot(v.x - g.x, v.z - g.z) < 14) V.despawn(v.id); window.__D.foot(12, 0); const id = V.spawn('sedan', { x: g.x, z: g.z, heading: hd }); T.stepOnly(30); P.enter(id, true); T.stepOnly(30); P.exit(); T.stepOnly(110); window.__D.face(); }, hd); await go(`הרכב בדיוק על הסמן, בכיוון ${hd}`);
}
// (r8-walk-b) מלווה באמצע הפתח, גשם, רכב זר שחוסם אחרי טעינת שמירה, הכתובית, התריס, ו-F אחרי 8 שנ'
await h.ev(() => { window.__D.start(); const T = window.__TC3D, Q = window.__D.at(1.2, 0), N = T.api('city').npcs ? T.api('city').npcs() : T.api('npc'); if (N && N.spawn) N.spawn('yoni', { x: Q[0], z: Q[1], heading: Q[2] }); window.__D.foot(6, 0); }); await go('מלווה עומד באמצע הפתח');
await h.ev(() => { window.__D.start(); window.__TC3D.api('render').setWeather('rain'); window.__D.foot(6, 1.9); }); await go('בגשם');
for (const d of [2.6, 5]) {
  await h.ev((d) => { window.__D.start(); const T = window.__TC3D, V = T.api('vehicles'), Q = window.__D.at(d, 0); for (const v of V.list()) if (v.driver !== 'player' && Math.hypot(v.x - Q[0], v.z - Q[1]) < 14) V.despawn(v.id); V.spawn('sport', { x: Q[0], z: Q[1], heading: Q[2] + 1.57 }, { driver: 'none' }); window.__D.foot(d + 4, 0); T.save('disk'); T.load('disk'); T.stepOnly(40); const M = T.api('missions'); for (let i = 0; i < 20 && !M.active(); i++) { M.trigger('start'); T.stepOnly(30); } }, d);
  await go(`טעינת שמירה מול הדלת, ורכב חוסם ב-${d} מ'`);
}
await h.ev(() => { window.__D.start(); window.__D.foot(2.4, 0); window.__TC3D.stepOnly(60); }); await real(300);
const text = () => h.ev(() => { window.__TC3D.stepOnly(2); window.__TC3D.render(); return [...document.querySelectorAll('.actprompt.on')].map((e) => e.textContent).join(' '); });
{ const a = await text(), o = await h.ev(() => window.__TC3D.api('city').rooms().doorOpen('port', 'main')); ok('כתובית: ללכת ישר פנימה, בלי כפתור', /ישר פנימה, בלי כפתור/.test(a), a); ok('והתריס פתוח', o > 0.9, o); if (out) await h.page.screenshot({ path: `${out}_cue.png` });
  await h.ev(() => window.__TC3D.stepOnly(60 * 9)); const b = await text(); await h.ev(() => window.__TC3D.input.tap('action')); for (let i = 0; i < 20 && (await st()).state !== 'in'; i++) { await real(300); await h.ev(() => window.__TC3D.stepOnly(2)); } ok("עמדו 8 שנ': F מכניס", /להיכנס/.test(b) && (await st()).state === 'in', b); await leave(); }
// בלי משימה שמובילה לשם, כוכב עדיין נועל
await h.ev(() => { const T = window.__TC3D, M = T.api('missions'); if (M.active()) M.abort(true); T.stepOnly(30); window.__D.foot(6, 0); T.api('police').setWanted(1, 'test'); T.stepOnly(10); window.__D.walk(40); });
{ const b = await st(); ok('בלי משימה, כוכב עדיין נועל', b.state === 'out' && b.wanted > 0, b); }
ok('קונסול נקי', !h.errors.length, h.errors.slice(0, 2)); await h.close();
console.log(bad ? `נכשלו ${bad} מתוך ${n}` : `הכול עבר (${n})`); process.exit(bad ? 1 : 0);
