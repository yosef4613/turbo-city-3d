#!/usr/bin/env node
// בדיקת הדלת בהליכה (src/core/walkdoor.js) — ב-Node, בלי דפדפן. node tests/core/walkdoor.mjs
import { walkDoor, arrive, policeShut, POLICE_SHUT, DOOR } from '../../src/core/walkdoor.js';
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? '✓ ' : '✗ ') + n + (x !== '' ? ' — ' + x : '')); if (!c) fail++; };
let clock = 1e6; performance.now = () => clock;
const prompts = []; const keys = { up: false, down: false }, hushed = new Set(); // hush: כמו src/core/input.js
const ctx = { api: () => ({ prompt: (p) => prompts.push(p) }), warn: console.log, input: { down: (k) => keys[k] && !hushed.has(k), hush: (k) => { if (keys[k]) hushed.add(k); } } };
const DT = 1 / 60;
// עולם קטן: דלת אחת, שני צדדים. בחוץ z<0 (out = [0,-1]); בפנים מערכת צירים משלה, הסף ב-z=0 והפנים z>0
function world(opt = {}) {
  const W = { where: 'out', p: { x: 0, z: -12, foot: true }, ins: 0, outs: 0, pre: 0, max: 0 };
  const at = [0, 0], out = [0, -1];
  W.enter = walkDoor(ctx, { id: 'e', name: 'הקניון', at, out, halfW: 1.2, side: 'enter', open: opt.open, preload: () => W.pre++, go: () => { W.ins++; W.where = 'in'; const a = arrive(at, out, 'enter'); W.p.x = a.x; W.p.z = a.z; } });
  W.exit = walkDoor(ctx, { id: 'x', at, out, halfW: 1.2, side: 'exit', go: () => { W.outs++; W.where = 'out'; const a = arrive(at, out, 'exit'); W.p.x = a.x; W.p.z = a.z; } });
  W.walk = (vx, vz, sec) => { for (let i = 0; i < sec * 60; i++) { clock += DT * 1000; W.p.x += vx * DT; W.p.z += vz * DT; W.tick(); } };
  W.tick = () => { (W.where === 'out' ? W.enter : W.exit).step(DT, W.p); (W.where === 'out' ? W.exit : W.enter).step(DT, null); W.max = Math.max(W.max, W.enter.amount); };
  return W;
}
{ const W = world(); W.walk(0, 2, 4); ok('רחוק מ-3.5 מ׳ — סגורה', W.enter.amount === 0, W.p.z.toFixed(1)); W.walk(0, 2, 1); ok('ב-3.5 מ׳ — נפתחת', W.enter.amount > 0.5, W.enter.amount.toFixed(2)); W.walk(0, 2, 1.2); ok('חוצים בהליכה → בפנים, פעם אחת', W.where === 'in' && W.ins === 1); ok('preload פעם אחת', W.pre === 1); }
{ const W = world(); W.p.x = 1.6; W.walk(0, 2, 7); ok('ליד הדלת, מחוץ לרוחב — לא נכנסים', W.ins === 0); }
{ const W = world(); W.p.foot = false; W.walk(0, 2, 7); ok('ברכב — לא נכנסים והדלת לא נפתחת', W.ins === 0 && W.max === 0); }
{ const W = world(); W.walk(0, 2, 6.3); ok('נכנס', W.where === 'in', W.p.z.toFixed(2)); W.walk(0, -2, 0.7); ok('הסתובב מיד — לא נזרק החוצה', W.where === 'in' && W.outs === 0); W.p.z = 1; W.walk(0, 2, 1); W.walk(0, -2, 1.8); ok('התרחק 1.5 מ׳ וחזר — יוצא', W.where === 'out' && W.outs === 1); }
// מקשים: hold מחזיק מקש לאורך ההליכה. הקיר עוצר 0.4 מ' אחרי הסף (כמו במשחק)
const wall = (W) => { const t = W.tick; W.tick = () => { if (W.where === 'out') W.p.z = Math.min(W.p.z, 0.4); else W.p.z = Math.max(W.p.z, -0.4); t(); }; return W; };
{ const W = wall(world()); keys.up = true; W.walk(0, 2, 6.05); W.walk(0, -2, 0.7); keys.up = false; W.walk(0, 0, 1.2); const idle = W.outs; keys.up = true; W.walk(0, -2, 0.2); keys.up = false; ok('הסתובב מיד, עזב ולחץ שוב מול הדלת — יוצא, לא נתקע', idle === 0 && W.outs === 1 && W.where === 'out', `${idle}/${W.outs}`); W.walk(0, 0, 2); ok('…ובחוץ עומד במקום — לא נכנס לבד', W.ins === 1 && W.where === 'out'); }
// S: הולכים רק כשהמשחק רואה את המקש לחוץ (מושתק אחרי המעבר עד שעוזבים)
const backS = (W, vz, sec) => { for (let i = 0; i < sec * 20; i++) W.walk(0, ctx.input.down('down') ? vz : 0, 0.05); };
{ const W = wall(world()); W.walk(0, 2, 6.05); W.walk(0, 2, 1); keys.down = true; for (let i = 0; i < 40 && !W.outs; i++) backS(W, -2, 0.05); backS(W, 2, 8); ok('יוצא אחורה עם S וממשיך להחזיק 8 שנ׳ (המצלמה התהפכה) — מעבר אחד, ונשאר בחוץ לפני הסף', W.outs === 1 && W.ins === 1 && W.where === 'out' && W.p.z < -1, `${W.ins}/${W.outs} ${W.p.z.toFixed(2)}`); keys.down = false; hushed.clear(); W.walk(0, 0, 1); ok('…עזב את S — נשאר בחוץ', W.ins === 1); keys.up = true; W.walk(0, -2, 0.6); W.walk(0, 2, 1.5); ok('…ובלחיצה חדשה הולך אל הדלת — נכנס', W.ins === 2); keys.up = false; }
{ const W = wall(world()); keys.down = true; for (let i = 0; i < 200 && !W.ins; i++) backS(W, 2, 0.05); backS(W, -2, 8); ok('נכנס אחורה עם S וממשיך להחזיק — נשאר בפנים', W.ins === 1 && W.outs === 0 && W.p.z > 1, `${W.ins}/${W.outs}`); keys.down = false; hushed.clear(); }
{ const W = wall(world()); keys.up = true; W.walk(0, 2, 6.05); W.walk(0, 2, 1); W.walk(0, -2, 2.3); W.walk(0, -2, 1); W.walk(0, 2, 2.6); ok('W לחוץ ברצף: יוצא, מסתובב אחרי 3 מ׳ וחוזר — נכנס', W.outs === 1 && W.ins === 2, `${W.ins}/${W.outs}`); keys.up = false; }
{ const W = wall(world()); keys.up = true; W.walk(0, 2, 6.05); W.walk(0, 2, 5); W.walk(0, -2, 6); ok('מחזיק W ברצף, מטייל בפנים וחוזר — יוצא', W.outs === 1); keys.up = false; }
{ const W = world(); let good = true; for (let k = 0; k < 10; k++) { const n = W.ins; for (let i = 0; i < 100 && W.ins === n; i++) W.walk(0, 2, 0.1); W.walk(0, 2, 0.5); if (W.where !== 'in') good = false; const m = W.outs; for (let i = 0; i < 100 && W.outs === m; i++) W.walk(0, -2, 0.1); W.walk(0, -2, 0.5); if (W.where !== 'out') good = false; } ok('10 פעמים הלוך ושוב, בלי להיזרק חזרה', good && W.ins === 10 && W.outs === 10, `${W.ins}/${W.outs}`); }
{ const W = world(); W.tick(); W.p.z = 0.5; W.tick(); W.walk(0, 0, 1); ok('קפיצה אל מעבר לסף — לא נכנסים', W.ins === 0); }
{ clock += 1e5; const W = world(); W.tick(); W.p.z = -0.9; W.tick(); W.walk(0, 0, 1); ok('קפיצה אל מול הדלת — לא נכנסים לבד', W.ins === 0); W.walk(0, 2, 0.6); ok('ואז צועד פנימה בעצמו — נכנס', W.ins === 1); }
{ clock += 1e5; const W = world(); W.p.z = 0; W.walk(0, 0, 1); ok('קפיצה במפה שנוחתת ממש על הסף — לא נכנסים', W.ins === 0); W.walk(0, 1, 0.3); ok('…וגם לא בצעד הראשון פנימה', W.ins === 0); W.walk(0, -2, 1.1); W.walk(0, 2, 1.2); ok('…התרחק 1.5 מ׳ וחזר — נכנס', W.ins === 1); }
{ clock += 1e5; const W = wall(world()); W.p.z = 0.1; W.walk(0, 0, 2); keys.down = true; W.walk(0, -2, 2); keys.down = false; ok('עומד על הסף ומתרחק — לא נכנס', W.ins === 0); }
{ clock += 1e5; const W = world(); W.p.z = -0.8; W.walk(0, 0, 0.5); ok('שמירה וטעינה ליד הדלת — עומדים, לא נכנסים', W.ins === 0 && W.enter.amount === 1); W.walk(0, 2, 0.6); ok('…צועדים פנימה — נכנסים', W.ins === 1); }
{ let why = 'סגור עד 08:00'; const W = world({ open: () => why }); W.walk(0, 2, 6.2); ok('סגור — לא נכנסים, והשלט אומר למה', W.ins === 0 && W.max === 0 && prompts.some((p) => p && p.text === why)); why = true; W.p.z = -5; W.walk(0, 2, 3); ok('נפתח — נכנסים', W.ins === 1); }
{ clock += 1e5; const W = world(); W.walk(0, 2, 6.05); W.walk(0, 0, 0.2); ok('נכנס בטעות', W.where === 'in'); keys.up = true; W.walk(0, -2, 0.65); ok('לוחץ מיד על הדלת — עוד לא', W.where === 'in'); W.walk(0, 0, 0.5); ok('…ואחרי שנייה היא נפתחת, בלי להתרחק קודם', W.where === 'out' && W.outs === 1, W.outs); keys.up = false; W.walk(0, 0, 3); ok('ולא חוזר פנימה לבד', W.ins === 1); }
{ const W = world(); W.enter.dispose(); W.walk(0, 2, 7); ok('dispose', W.ins === 0); }
// r8-doors: המשטרה, היעד של המשימה, רוחב הפתח שרואים, ומשהו שחוסם את הדרך
{
  const S = { wanted: 1, target: null, ask: 0, D: null, player: { x: 0, z: 0, heading: Math.PI, speed: 2 } };
  const c = { ...ctx, api: (id) => ({ police: { wanted: () => S.wanted, clear: () => { S.wanted = 0; } }, missions: { active: () => { S.ask++; policeShut(c, [{ x: 0, z: 0 }]); return S.target ? { target: S.target } : null; } }, player: { positionInto: (o) => Object.assign(o, S.player) }, ui: { prompt: (p) => prompts.push(p) } })[id] };
  const run = (o, x, stopZ = 0.4) => { clock += 1e5; let ins = 0; const D = walkDoor(c, { id: 'p', name: '', at: [0, 0], out: [0, -1], halfW: 0.6, side: 'enter', go: () => ins++, ...o }), p = { x, z: -5, foot: true }; keys.up = true; for (let i = 0; i < 400 && !ins; i++) { clock += DT * 1000; p.z = Math.min(stopZ, p.z + 2 * DT); Object.assign(S.player, { x: p.x, z: p.z }); D.step(DT, p); } keys.up = false; const l = D.locked; D.dispose(); return { ins, l }; };
  let r = run({}, 0); ok('כוכב, בלי משימה — סגור', r.ins === 0 && r.l === POLICE_SHUT);
  S.target = { x: 1, z: -1 }; r = run({}, 0); ok('כוכב, והמשימה שולחת לכאן — פתוח, המרדף נגמר, ובלי שאלה בלולאה', r.ins === 1 && S.wanted === 0 && S.ask < 2000, S.ask);
  S.wanted = 1; S.target = { x: 40, z: 0 }; r = run({}, 0); ok('כוכב, והמשימה שולחת למקום אחר — סגור', r.ins === 0);
  r = run({ spots: [{ x: 0, z: 0 }, { x: 40, z: 0 }] }, 0); ok('דלת שנייה של אותו מבנה — פתוחה', r.ins === 1);
  S.wanted = 1; r = run({ police: false }, 0); ok('תחנת המשטרה — פתוחה', r.ins === 1); S.wanted = 0; S.target = null;
  r = run({}, 1.8); ok('מחוץ לרוחב — לא נכנסים בחצייה', run({}, 1.8, 9).ins === 0); r = run({ vis: 4 }, 1.8); ok('vis: נכנסים בכל הרוחב שרואים', r.ins === 1);
  { clock += 1e5; let outs = 0; const D = walkDoor(c, { id: 'q', at: [0, 0], out: [0, -1], halfW: 0.3, side: 'exit', go: () => outs++ }), p = { x: 0.1, z: 3, yaw: 0 }; keys.up = true; for (let i = 0; i < 260 && !outs; i++) { clock += DT * 1000; p.z = Math.max(0.12, p.z - 2 * DT); D.step(DT, p); } ok('פתח צר מבפנים, נתקע במשקוף — יוצא', outs === 1); outs = 0; Object.assign(p, { z: 3, yaw: 1.57 }); for (let i = 0; i < 260 && !outs; i++) { clock += DT * 1000; p.z = Math.max(0.12, p.z - 2 * DT); D.step(DT, p); } ok('…ומי שפונה הצדה — לא', outs === 0); keys.up = false; D.dispose(); }
  r = run({}, 0, -1.5); ok('נתקע 1.5 מ׳ לפני הסף והולך אל הדלת — נכנס', r.ins === 1); r = run({}, 0, -4.5); ok('נתקע רחוק, בלי משימה — לא', r.ins === 0);
}
ok('arrive: 1.2 מ׳ מעבר לסף, באותו כיוון', Math.abs(arrive([5, 5], [1, 0], 'exit').x - 5 - DOOR.ARRIVE) < 1e-9 && arrive([5, 5], [1, 0], 'enter').dir[0] === -1);
console.log(fail ? `נכשלו ${fail}` : 'הכול עבר'); process.exit(fail ? 1 : 0);
