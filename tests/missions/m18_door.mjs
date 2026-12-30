#!/usr/bin/env node
// m18, מחסן 228: נכנסים בהליכה, בלי כפתור, בכל מצב. (הבעלים, 30.12: "אי אפשר באמת להיכנס ואי אפשר להמשיך")
// node tests/missions/m18_door.mjs [--dist=] [--shots=] — מתחילים ליד הדלת, ואז רק מקש ההליכה
import { openB, ROOT } from './breaker/lib.mjs'; import path from 'node:path'; import fs from 'node:fs';
const only = process.argv.find((a) => a.startsWith('--only=')), opt = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
const h = await openB({ dist: opt('dist') || process.env.TC3D_DIST || path.join(ROOT, 'dist') }), shots = opt('shots'); let bad = 0, n = 0;
const ok = (t, c, i = '') => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${t}${i === '' ? '' : ' — ' + i}`); };
// side — מ' לצד מאמצע הפתח · far — כמה מ' מהסף · turn — זווית הליכה · car — רכב: [קדימה, לצד, כיוון ביחס לדלת, סוג]
const CASES = {
  'ישר אל האמצע': {}, 'שני מ\' וחצי לימין': { side: 2.5 }, 'שני מ\' וחצי לשמאל': { side: -2.5 }, 'באלכסון': { side: 4, far: 4, turn: 0.75 },
  'כוכב אחד': { stars: 1 }, 'שלושה כוכבים, בצד': { stars: 3, side: 2.3 },
  'רכב ספורט 2.6 מ\' מהדלת': { far: 7, car: [2.6, 0, 1.57, 'sport'] }, 'רכב ספורט 5 מ\' מהדלת': { far: 9, car: [5, 0, 1.57, 'sport'] },
  'משאית רחבה ליד הפתח': { far: 5, car: [2.6, 3.4, 0, 'van'] }, 'ברכב עד הדלת, ואז E': { drive: true }, 'מלווה שעומד באמצע הפתח': { npc: true, far: 6 }, 'גשם': { rain: true, side: 1.9 }, 'אחרי טעינת שמירה מול הדלת, עם רכב': { load: true, far: 7, car: [2.6, 0, 1.57, 'sport'] },
};
for (const [name, o] of Object.entries(CASES)) {
  if (only && !name.includes(only.slice(7))) continue;
  const r = await h.ev(async (o) => {
    const { T, P, V, M } = B, RM = T.api('city').rooms(), Po = T.api('police'); await B.clean(); if (RM.inside()) { RM.exit(); await B.wait(300); T.step(60); }
    await B.begin('m18', 1); for (let i = 0; i < 30 && P.vehicle(); i++) { P.exit(true); T.step(15); }
    const D = RM.places().find((p) => p.id === 'port').doors[0], [nx, nz] = D.out, at = (f, s) => [D.sill[0] + nx * f - nz * s, D.sill[1] + nz * f + nx * s], face = Math.atan2(-nx, nz);
    for (const v of V.list()) if (v.driver !== 'player' && Math.hypot(v.x - D.sill[0], v.z - D.sill[1]) < 14) V.despawn(v.id);
    if (o.rain) T.api('render').setWeather && T.api('render').setWeather('rain');
    if (o.car) { const [f, s, a, t] = o.car, [x, z] = at(f, s), T0 = V.types().includes(t) ? t : V.types().find((q) => /sport/.test(q)) || 'sedan'; V.spawn(T0, { x, z, heading: face + a }, { driver: 'none' }); }
    const [x, z] = at(o.far || 5, o.side || 0); P.teleport(x, z, face + (o.turn || 0)); T.step(20);
    if (o.load) { T.save('disk'); T.load('disk'); T.step(30); for (let i = 0; i < 20 && (!M.active() || M.active().id !== 'm18'); i++) { M.trigger('start'); T.step(30); } }
    if (o.npc) { const [x, z] = at(1.2, 0); T.api('npc').spawn('yoni', { x, z, heading: face }); T.step(10); }
    let carSay = ''; if (o.drive) { const [x, z] = at(1.6, 0), id = V.spawn('sedan', { x, z, heading: face }, { driver: 'none' }); P.enter(id, true); T.step(60); carSay = (M.active() || {}).objective; T.step(120); if (RM.state() !== 'out') return { inside: 'נכנס עם הרכב' }; T.input.tap('enter'); T.step(150); if (P.vehicle()) P.exit(true); const p = P.position(); P.teleport(p.x, p.z, Math.atan2(D.sill[0] - nx - p.x, -(D.sill[1] - nz - p.z))); T.step(10); }
    if (o.stars) { Po.setWanted(o.stars, 'test'); T.step(10); }
    const cue = (() => { T.step(5); T.render(); const e = document.querySelector('.actprompt.on'); return e ? e.textContent : ''; })();
    T.input.hold('up'); let t = 0; for (; t < 60 * 14 && RM.state() === 'out'; t += 3) { T.step(3); if (t % 60 === 0) await B.wait(4); } T.input.release('up');
    for (let i = 0; i < 200 && RM.state() !== 'in'; i++) { await B.wait(50); T.step(2); }
    const inside = RM.building(); for (let i = 0; i < 40 && (M.active() || {}).index === 1; i++) { T.step(20); await B.wait(20); }
    const p = P.position(); return { inside, sec: +(t / 60).toFixed(1), step: M.active() && M.active().index, id: M.active() && M.active().id, cue, carSay, wanted: Po.wanted(), d: [+(p.x - D.sill[0]).toFixed(1), +(p.z - D.sill[1]).toFixed(1)] };
  }, o);
  ok(name, r.inside === 'port' && r.id === 'm18' && r.step === 2 && !r.wanted && (!o.drive || /צא מהרכב/.test(r.carSay)), JSON.stringify(r));
}
// בלי ללכת: הכתובית, ואחרי 8 שנ' — F
const f = await h.ev(async () => { const { T, P, M } = B, RM = T.api('city').rooms(); await B.clean(); if (RM.inside()) { RM.exit(); await B.wait(300); T.step(60); } await B.begin('m18', 1); for (let i = 0; i < 30 && P.vehicle(); i++) { P.exit(true); T.step(15); }
  const D = RM.places().find((p) => p.id === 'port').doors[0], [nx, nz] = D.out; P.teleport(D.sill[0] + nx * 2.4, D.sill[1] + nz * 2.4, Math.atan2(-nx, nz)); T.step(60); const txt = () => { T.render(); const e = document.querySelector('.actprompt.on'); return e ? e.textContent : ''; }, a = txt(), open = RM.doorOpen('port', 'main'); for (let i = 0; i < 9; i++) { T.step(60); await B.wait(5); } const b = txt();
  T.input.tap('action'); T.step(3); for (let i = 0; i < 200 && RM.state() !== 'in'; i++) { await B.wait(50); T.step(2); } return { a, b, open, inside: RM.building() }; });
ok('כתובית מול הדלת, והדלת נפתחת', /ישר פנימה, בלי כפתור/.test(f.a) && f.open > 0.9, JSON.stringify(f)); ok("אחרי 8 שנ' F מכניס", /להיכנס/.test(f.b) && f.inside === 'port');
// מבנה שאינו היעד נשאר נעול כשיש כוכב
const l = await h.ev(async () => { const { T, P } = B, RM = T.api('city').rooms(); if (RM.inside()) { RM.exit(); await B.wait(300); T.step(60); } await B.clean(); T.api('police').setWanted(1, 'test'); T.step(10); const p = RM.places().find((q) => q.id === 'metal' || q.id === 'distribution'); return { id: p.id, shut: p.shut }; });
ok('מבנה שאינו היעד נשאר סגור עם כוכב', /משטרה/.test(l.shut), JSON.stringify(l));
if (shots) { fs.mkdirSync(shots, { recursive: true }); for (const [k, m] of [['far', 9], ['near', 2.6]]) { await h.ev(async (m) => { const { T, P, M } = B, RM = T.api('city').rooms(); await B.clean(); await B.begin('m18', 1); for (let i = 0; i < 30 && P.vehicle(); i++) { P.exit(true); T.step(15); } const D = RM.places().find((p) => p.id === 'port').doors[0], [nx, nz] = D.out; P.teleport(D.sill[0] + nx * m, D.sill[1] + nz * m, Math.atan2(-nx, nz)); T.step(90); await B.wait(600); T.step(5); }, m); await h.shot(path.join(shots, k + '.png')); } }
console.log(`\n${n - bad}/${n} עברו`); await h.close(); process.exit(bad ? 1 : 0);
