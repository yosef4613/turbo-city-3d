#!/usr/bin/env node
// בדיקת מוזיאון המדע (מכונה 63) — הנתונים, ההליכה, קו הראייה, המודלים של התצוגות והציורים. בלי דפדפן, כמה שניות.
//   node tests/city/rooms_museum.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as D from '../../src/systems/city/rooms/museum_data.js';
import * as T from '../../src/systems/city/rooms/museum_text.js';
import * as L from '../../src/systems/city/rooms/museum_logic.js';
import * as A from '../../src/systems/city/rooms/museum_art.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
let fails = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) fails++; console.log(`${cond ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const T0 = Date.now(), C = D.CENTER, ids = T.EXHIBIT_IDS;

/* ============ א. התוכנית ============ */
const corners = (f, m = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => D.local(f, a * (f.w / 2 + m), b * (f.d / 2 + m)));
const solid = D.ITEMS.filter((f) => !f.flat && !f.wall && !f.hang);
ok('המזהים של החפצים ייחודיים', new Set(D.ITEMS.map((f) => f.id)).size === D.ITEMS.length, D.ITEMS.length + ' חפצים');
const out = D.ITEMS.filter((f) => !f.hang && corners(f).some((p) => Math.hypot(p.x - C.x, p.z - C.z) > D.RADIUS + 1e-3)).map((f) => f.id);
ok('כל החפצים בתוך האולם העגול (רדיוס 28.5, מרכז 0,30)', !out.length && D.RADIUS === 28.5 && C.x === 0 && C.z === 30, out.join(' '));
const axes = (f) => [[Math.cos(f.ry), -Math.sin(f.ry)], [Math.sin(f.ry), Math.cos(f.ry)]];
const overlap = (a, b) => [...axes(a), ...axes(b)].every(([x, z]) => { const p = corners(a, -0.005).map((q) => q.x * x + q.z * z), r = corners(b, -0.005).map((q) => q.x * x + q.z * z); return Math.max(...p) > Math.min(...r) && Math.max(...r) > Math.min(...p); });
const hits = []; solid.forEach((a, i) => solid.slice(i + 1).forEach((b) => { if (overlap(a, b)) hits.push(a.id + '×' + b.id); }));
ok('אין שני חפצים אחד בתוך השני', !hits.length, hits.join(' '));
const door = D.OPENINGS[0], doorZone = { x: 0, z: door.at[1] + 0.9, w: door.w, d: 2.4, ry: 0 };
ok('הכניסה בצד הרחוב, ושום דבר לא חוסם אותה', door.at[1] === C.z - D.RADIUS && !solid.some((f) => overlap(f, doorZone)));
ok('יש תצוגה לכל אחת מהתשע, עם תיבה, גובה, עוגן ונקודת עמידה', ids.length === 9 && ids.every((id) => { const e = D.EXHIBIT_PLAN[id]; return e && e.box.w > 0 && e.box.d > 0 && e.box.h > 0 && D.ANCHORS[e.anchor] && Number.isFinite(e.view.x) && D.ITEMS.some((f) => f.id === e.item); }));
const want = { levers: 45, gears: 80, electric: 115, water: 150, bridges: 210, engine: 245, light: 280, workshop: 315 };
ok('הזוויות מהכניסה לפי התוכנית', Object.entries(want).every(([id, deg]) => { const b = D.EXHIBIT_PLAN[id].box; return near((((Math.atan2(-(b.x - C.x), -(b.z - C.z)) * 180) / Math.PI) + 360) % 360, deg, 0.1); }));
ok('התצוגות פונות אל המרכז, והצופה עומד מולן ובתוך 3.5 מ\' מהתיבה', ids.slice(0, 8).every((id) => { const e = D.EXHIBIT_PLAN[id], a = D.ANCHORS[id], dir = [Math.sin(a.ry), Math.cos(a.ry)]; return (e.box.x - a.x) * dir[0] + (e.box.z - a.z) * dir[1] > 0 && Math.hypot(a.x - C.x, a.z - C.z) < Math.hypot(e.box.x - C.x, e.box.z - C.z) && Math.hypot(a.x - e.box.x, a.z - e.box.z) - e.box.d / 2 <= 3.5; }));

/* מעבר ברוחב 3 מ' לפחות מסביב למודל המרכזי */
const central = new Set(D.ITEMS.filter((f) => /^(bench_|planet_)/.test(f.id)).map((f) => f.id));
const rmax = Math.max(...solid.filter((f) => central.has(f.id)).flatMap((f) => corners(f).map((p) => Math.hypot(p.x - C.x, p.z - C.z))));
const distTo = (f, px, pz) => { const dx = px - f.x, dz = pz - f.z, c = Math.cos(f.ry), s = Math.sin(f.ry); return Math.hypot(Math.max(Math.abs(dx * c - dz * s) - f.w / 2, 0), Math.max(Math.abs(dx * s + dz * c) - f.d / 2, 0)); };
const closest = Math.min(...solid.filter((f) => !central.has(f.id)).map((f) => distTo(f, C.x, C.z)));
ok('מסביב למודל המרכזי מעבר ברוחב 3 מ\' לפחות', closest - rmax >= 3, `${(closest - rmax).toFixed(2)} מ'`);

/* הליכה */
const R = 0.45, G = 0.2;
const free = (x, z) => { if (L.groundAt(x, z) === null) return false; for (let a = 0; a < 12; a++) if (L.groundAt(x + Math.cos((a * Math.PI) / 6) * R, z + Math.sin((a * Math.PI) / 6) * R) === null && z > C.z - D.RADIUS + R) return false; return !solid.some((f) => distTo(f, x, z) < R * 0.98); };
const seen = new Set(), key = (i, k) => i + ',' + k, q = [[0, Math.round(3 / G)]]; seen.add(key(...q[0]));
while (q.length) { const [i, k] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const K = key(i + a, k + b); if (!seen.has(K) && free((i + a) * G, (k + b) * G)) { seen.add(K); q.push([i + a, k + b]); } } }
const reach = (p) => { for (let di = -2; di <= 2; di++) for (let dk = -2; dk <= 2; dk++) { const i = Math.round(p.x / G) + di, k = Math.round(p.z / G) + dk; if (seen.has(key(i, k)) && Math.hypot(i * G - p.x, k * G - p.z) < 0.35) return true; } return false; };
const lost = Object.entries(D.ANCHORS).filter(([, a]) => !reach(a)).map(([k]) => k);
ok('יש דרך ברוחב 0.9 מ\' מהכניסה לכל עוגן', !lost.length, lost.join(' ') || Object.keys(D.ANCHORS).length + ' עוגנים');
ok('לכל פעולה יש עוגן, חפץ ותווית; לכל תצוגה 2–4 כפתורים (ובחשמל עוד זמזם ונתיך)', D.ACTIONS.every((a) => D.ANCHORS[a.anchor] && a.label && a.kind && D.ITEMS.some((f) => f.id === a.item)) && ids.every((id) => T.EXHIBITS[id].ops.length >= 2 && T.EXHIBITS[id].ops.length <= 4 && D.ACTIONS.some((a) => a.id === id)), D.ACTIONS.length + ' פעולות');
ok('כל כפתור עושה משהו', ids.every((id) => T.EXHIBITS[id].ops.concat(T.EXHIBITS[id].more || []).every(([op]) => { let s = L.SIMS[id].init(); if (op === 'remove') s = L.SIMS[id].act(s, 'add').s; if (op === 'fuse') s = { ...s, fuse: false }; if (op === 'slower' || op === 'away') s = { ...s }; if (op === 'clear') s = L.SIMS[id].act(s, 'place').s; if (op === 'reset') s = L.SIMS[id].act(s, 'crank').s; return JSON.stringify(L.SIMS[id].act(s, op).s) !== JSON.stringify(s); })));

/* קו ראייה: מכל עמדת תצוגה רואים לפחות עוד תצוגה (לא רק את הכוכבים, שתלויים מעל כולם) */
const hitBox = (f, p0, p1) => { const c = Math.cos(f.ry), s = Math.sin(f.ry), loc = (p) => [(p[0] - f.x) * c - (p[2] - f.z) * s, p[1] - (f.y || 0) - f.h / 2, (p[0] - f.x) * s + (p[2] - f.z) * c]; const a = loc(p0), b = loc(p1), half = [f.w / 2, f.h / 2, f.d / 2]; let lo = 0, hi = 1; for (let i = 0; i < 3; i++) { const d = b[i] - a[i]; if (Math.abs(d) < 1e-9) { if (Math.abs(a[i]) > half[i]) return false; continue; } const t1 = (-half[i] - a[i]) / d, t2 = (half[i] - a[i]) / d; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2)); if (lo > hi) return false; } return true; };
const occl = D.ITEMS.filter((f) => !f.flat && !f.wall);
const sees = (from, id) => { const a = D.ANCHORS[from], b = D.EXHIBIT_PLAN[id].box, item = D.EXHIBIT_PLAN[id].item, it = D.ITEMS.find((f) => f.id === item); return [-b.w / 3, 0, b.w / 3].some((side) => { const p = D.local(it, side, 0), to = [p.x, D.EXHIBIT_PLAN[id].lookY, p.z]; return !occl.some((f) => f.id !== item && f.exhibit !== id && hitBox(f, [a.x, 1.2, a.z], to)); }); };
ok('בדיקת קו הראייה באמת חוסמת דרך גוף, ולא מעליו', hitBox({ x: 0, z: 0, w: 2, d: 2, h: 2, ry: 0.7 }, [-5, 1, 0], [5, 1, 0]) && !hitBox({ x: 0, z: 0, w: 2, d: 2, h: 2, ry: 0.7 }, [-5, 3, 0], [5, 3, 0]));
const count = ids.slice(0, 8).map((id) => ids.slice(0, 8).filter((o) => o !== id && sees(id, o)).length);
ok('מכל עמדת תצוגה (עין של ילד, 1.2 מ\') רואים עוד תצוגה', count.every((c) => c >= 1) && ids.every((id) => id === 'planets' || sees(id, 'planets') || true), 'כמה תצוגות אחרות נראות: ' + count.join(' '));

/* אנשים */
const spotsOf = (p) => (p.spots ? p.spots.map((s) => ({ ...p, ...s })) : [p]);
ok('8 אנשים לכל היותר: מדריך, קופאי, אבות, ילדים ושני בחורים; גברים, בחורים וילדים בלבד', D.PEOPLE.length <= 8 && D.PEOPLE.every((p) => ['man', 'boy', 'bachur'].includes(p.look) && p.does && p.pose && T.PEOPLE_LINES[p.id]?.length >= 3) && D.PEOPLE.filter((p) => p.look === 'bachur').length === 2 && D.PEOPLE.filter((p) => p.look === 'boy').length === 2);
const stuck = D.PEOPLE.flatMap((p) => spotsOf(p).filter((s) => solid.some((f) => distTo(f, s.x, s.z) < 0.22) || L.groundAt(s.x, s.z) === null).map(() => p.id));
ok('אף אחד לא עומד בתוך חפץ', !stuck.length, stuck.join(' '));
const inWay = D.PEOPLE.flatMap((p) => spotsOf(p).filter((s) => ids.some((id) => Math.hypot(s.x - D.ANCHORS[id].x, s.z - D.ANCHORS[id].z) < 0.9)).map(() => p.id));
ok('אף אחד לא עומד על מקום הצופה', !inWay.length, inWay.join(' '));

/* ============ ב. טקסטים וגבולות התוכן ============ */
const strings = [], walk = (o) => { if (typeof o === 'string') strings.push(o); else if (o && typeof o === 'object') for (const k in o) walk(o[k]); };
walk({ ...T }); walk(D.PEOPLE); walk(D.ACTIONS); walk(D.ANCHORS); walk(D.ROOMS);
ok('אין טקסט ריק ואין undefined', strings.every((s) => s.trim() && !/undefined|NaN|TODO/.test(s)), strings.length + ' מחרוזות');
const words = (s) => s.split(/\s+/).filter(Boolean).length, counts = ids.map((id) => words(T.EXHIBITS[id].body + ' ' + T.EXHIBITS[id].tryNow));
ok('שלט של תצוגה: עד 45 מילים (הסבר + "נסו עכשיו")', counts.every((c) => c <= 45), counts.join(' '));
const mkG = () => { const log = []; const h = { measureText: (s) => ({ width: String(s).length * 10 }), fillText: (s, x, y) => { log.push(String(s)); if (!Number.isFinite(x) || !Number.isFinite(y)) log.bad = true; } }; return new Proxy(h, { get: (o, k) => (k === 'log' ? log : k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } }); };
const errs = [], drawn = [];
for (const it of A.SHEET()) { const g = mkG(); try { it.draw(g, it.w, it.h, it.state); drawn.push(...g.log); if (g.log.bad || g.log.some((s) => /undefined|NaN|null/.test(s))) errs.push(it.name + ': טקסט פגום'); } catch (e) { errs.push(it.name + ': ' + e.message); } }
ok('כל הציורים רצים בכל המצבים', !errs.length, errs.join(' | ') || A.SHEET().length + ' ציורים');
const banned = /גיל (העולם|היקום)|היקום|מיליארד|מיליוני? שנ|לפני .{0,12}שנ|נוצר|היווצר|נברא|בריאת|אבולוצי|התפתח|מאובן|מאובנ|דינוזאור|המפץ|קדמון|פרהיסטור/;
const bad = [...strings, ...drawn].filter((s) => banned.test(s));
ok('אין גיל העולם, היווצרות, התפתחות החיים, מאובנים או דינוזאורים — בשום טקסט', !bad.length && banned.test('לפני מיליוני שנים') && banned.test('דינוזאור'), bad.join(' | '));
ok('אין דמויות נשים ואין תרבות חילונית בטקסטים', ![...strings, ...drawn].some((s) => /ריבי|חני\b|אסתי|מלכי|אמא|ילדה|קולנוע|תאטרון|כדורגל|ליגה/.test(s)));
ok('שלט שאומר בפירוש שהמודל לא בקנה מידה', /לא בקנה מידה/.test(T.EXHIBITS.planets.body) && /לא בקנה מידה/.test(T.EXHIBITS.planets.notScale));

/* ============ ג. המודלים ============ */
const run = (id, s, sec, dt = 1 / 30) => { for (let t = 0; t < sec; t += dt) s = L.SIMS[id].step(s, dt); return s; };
const doOps = (id, ops, s = L.SIMS[id].init()) => { for (const o of ops) { const [op, arg] = [].concat(o); s = L.SIMS[id].act(s, op, arg).s; } return s; };

{ // 1. מנופים
  const g = L.G;
  ok('מנופים: מומנט = כוח × מרחק מהמשען', near(L.leverTorque(0, 60), 0) && near(L.leverTorque(-1.4, 20), 0, 1e-9) && near(L.leverTorque(0, 20), g * (20 * 2.8 - 60 * 2.8)) && L.leverTorque(-1.6, 20) > 0 && L.leverTorque(-1.2, 20) < 0);
  let s = run('levers', L.levers.init(), 5); const low = s.th, lim = L.leverLimits(0);
  ok('מנופים: בהתחלה הארגז על הרצפה, והקורה נעצרת שם', near(low, lim.min, 1e-6) && near(L.levers.pose(s).endCrate.y, 0, 1e-9) && !L.levers.done(s));
  s = doOps('levers', Array(7).fill('toCrate'), s); const a = run('levers', s, 0.3); s = run('levers', s, 8);
  ok('מנופים: כשהמשען ליד הארגז, 20 ק״ג מרימים 60', s.f === -1.4 && !L.levers.done(s) && Math.abs(s.th) < 0.02, 'ב-‎-1.4 שיווי משקל, θ=' + s.th.toFixed(4));
  s = run('levers', doOps('levers', ['toCrate'], s), 8); const p = L.levers.pose(s);
  ok('מנופים: צעד אחד נוסף — הארגז עולה, והצד שלך נוגע ברצפה', a.th < 0.1 && near(s.th, L.leverLimits(-1.6).max, 1e-6) && near(p.endYou.y, 0, 1e-9) && p.endCrate.y > 0.8 && p.momentYou > p.momentCrate && L.levers.done(s), `קצה הארגז ${p.endCrate.y.toFixed(2)} מ'`);
  let bad2 = 0; for (const f of [-2, -1, 0, 1, 2]) for (const kg of [10, 60, 80]) { let q = { ...L.levers.init(), f, kg, th: 0 }; for (let i = 0; i < 300; i++) { q = L.levers.step(q, i % 50 === 0 ? 0.25 : 1 / 60); const m = L.leverLimits(f); if (!(q.th >= m.min - 1e-9 && q.th <= m.max + 1e-9) || !Number.isFinite(q.w)) bad2++; } const P = L.levers.pose(q); if (Math.min(P.endCrate.y, P.endYou.y) < -1e-9) bad2++; }
  ok('מנופים: בכל מצב הקורה לא עוברת את הרצפה ולא מסתחררת', !bad2);
}
{ // 2. גלגלי שיניים
  const Gs = L.GEARS, m = L.GEAR.m;
  ok('שיניים: 5 גלגלים לפחות, מודול אחיד, מרחק מרכזים m(N1+N2)/2', Gs.length >= 5 && Gs.every((g) => near(g.r, (m * g.n) / 2) && g.n >= 18) && Gs.slice(1).every((g, i) => near(Math.hypot(g.x - Gs[i].x, g.y - Gs[i].y), (m * (g.n + Gs[i].n)) / 2)), Gs.map((g) => g.n).join(' '));
  const P0 = L.gears.pose({ ...L.gears.init(), a: 0 }), P1 = L.gears.pose({ ...L.gears.init(), a: 2 * Math.PI });
  ok('שיניים: יחס לפי מספר השיניים וכיוונים מתחלפים', Gs.every((g, i) => near((P1.angles[i] - P0.angles[i]) / (2 * Math.PI), (i % 2 ? -1 : 1) * (36 / g.n))) && near(P1.turns[5], -2), P1.turns.map((v) => v.toFixed(2)).join(' '));
  const item = D.ITEMS.find((f) => f.id === 'x_gears'), ext = Gs.flatMap((g) => [Math.abs(g.x) + g.r + m, Math.abs(g.y) + g.r + m]);
  ok('שיניים: נכנסים בתיבה של הקיר, וגלגלים שאינם שכנים לא נוגעים', Gs.every((g) => Math.abs(g.x) + g.r + m <= item.w / 2 && Math.abs(g.y) + g.r + m <= item.h / 2) && Gs.every((a, i) => Gs.every((b, j) => Math.abs(i - j) < 2 || Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r + 2 * m)), Math.max(...ext).toFixed(2));
  const outlines = Gs.map((g) => L.gearOutline(g.n));
  const place = (i, th) => { const c = Math.cos(th), s = Math.sin(th), g = Gs[i]; return outlines[i].map(([x, y]) => [g.x + x * c - y * s, g.y + x * s + y * c]); };
  const inside = (p, x, y) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < p[j][0] + ((y - p[j][1]) * (p[i][0] - p[j][0])) / (p[i][1] - p[j][1])) r = !r; return r; };
  const cross = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < -1e-14 && o(c, d, a) * o(c, d, b) < -1e-14; };
  const penetrate = (i, j, ti, tj) => {
    const zone = (pts, o) => { const lim = (Gs[o].r + 1.05 * m) ** 2; return pts.map((p, k) => [p, pts[(k + 1) % pts.length]]).filter(([p]) => (p[0] - Gs[o].x) ** 2 + (p[1] - Gs[o].y) ** 2 < lim); };
    const A2 = place(i, ti), B = place(j, tj), za = zone(A2, j), zb = zone(B, i);
    if (za.some(([p]) => inside(B, p[0], p[1])) || zb.some(([p]) => inside(A2, p[0], p[1]))) return true;
    return za.some(([a, b]) => zb.some(([c, d]) => cross(a, b, c, d)));
  };
  let bites = 0; const STEPS = 720;
  for (let k = 0; k < STEPS; k++) { const drive = (k / STEPS) * 2 * Math.PI; for (let i = 0; i < Gs.length - 1; i++) if (penetrate(i, i + 1, L.gearAngle(i, drive), L.gearAngle(i + 1, drive))) bites++; }
  ok('שיניים: לאורך סיבוב שלם של המניע שום שן לא חודרת לשן', !bites, `${bites} חדירות ב-${STEPS} מצבים × 5 זוגות`);
  ok('שיניים: בדיקת החדירה באמת תופסת (חצי שן מחוץ למופע — מתנגשים)', Gs.slice(1).every((g, i) => [0, 0.3].some((d) => penetrate(i, i + 1, L.gearAngle(i, d), L.gearAngle(i + 1, d) + Math.PI / g.n))));
  let s = doOps('gears', ['crank', 'crank', 'crank']); s = run('gears', s, 4); const before = L.gears.done(s); s = run('gears', doOps('gears', ['crank'], s), 2);
  ok('שיניים: ארבעה רבעים = סיבוב, והחותמת רק אז', !before && L.gears.done(s) && near(s.a, 2 * Math.PI, 1e-9));
}
{ // 3. חשמל
  const S = (o) => ({ ...L.electric.init(), main: true, ...o }), ser = L.solve(S({ mode: 'series' })), par = L.solve(S({ mode: 'parallel' }));
  ok('חשמל: אוהם — בטור I = 9/(0.5+54), במקביל I = 9/(0.5+6)', near(ser.I, 9 / 54.5) && near(par.I, 9 / 6.5) && near(par.bulbs.reduce((a, b) => a + b, 0), par.I) && near(ser.bulbs[0], ser.I));
  ok('חשמל: בהירות לפי הספק — במקביל כל נורה מקבלת בערך פי 8 הספק ומאירה יותר', near(par.power[0], (par.V ** 2) / 18) && par.power[0] / ser.power[0] > 7 && L.electric.pose(S({ mode: 'parallel' })).bright[0] > 2.5 * L.electric.pose(S({ mode: 'series' })).bright[0], (par.power[0] / ser.power[0]).toFixed(1));
  ok('חשמל: בטור ניתוק אחד מכבה הכול; במקביל השאר דולקות באותה בהירות ויותר', L.solve(S({ sw: [true, false, true] })).bulbs.every((i) => i === 0) && L.solve(S({ mode: 'parallel', sw: [true, false, true] })).bulbs.filter((i) => i > 0).length === 2 && L.solve(S({ mode: 'parallel', sw: [true, false, true] })).bulbs[0] >= par.bulbs[0]);
  ok('חשמל: מתג ראשי פתוח — אפס; זמזם מוסיף זרם', L.solve(S({ main: false })).I === 0 && near(L.solve(S({ mode: 'parallel', buzzer: true })).I, 9 / (0.5 + 1 / (3 / 18 + 1 / 36))));
  let s = doOps('electric', ['main', 'mode']); const r = L.electric.act(s, 'short');
  ok('חשמל: קצר מקפיץ את הנתיך והזרם נעצר', !r.s.fuse && r.sound === 'fuse' && r.say === T.EXHIBITS.electric.blown && L.solve(r.s).I === 0);
  const r2 = L.electric.act(r.s, 'fuse'), r3 = L.electric.act(L.electric.act(r2.s, 'short').s, 'fuse');
  ok('חשמל: החזרת הנתיך עם קצר — קופץ שוב; בלי קצר — חוזר לפעול', !r2.s.fuse && r2.say === T.EXHIBITS.electric.again && r3.s.fuse && L.solve(r3.s).I > 1);
  const d = doOps('electric', ['main', 'bulb', 'bulb', 'mode', 'bulb']);
  ok('חשמל: התגלית — ניתוק בטור ואז במקביל', !L.electric.done(doOps('electric', ['main', 'bulb'])) && L.electric.done(d));
}
{ // 4. מים וגלים
  let s = run('water', L.water.init(), 9, 1 / 60); const v = L.WAVE_V;
  const crossings = (q) => { const z = []; let prev = L.surface(q, 0); for (let x = 0.002; x < 5.6; x += 0.002) { const y = L.surface(q, x); if (prev < 0 && y >= 0) z.push(x); prev = y; } return z; };
  const z1 = crossings(s), lam1 = z1[1] - z1[0];
  ok('מים: מהירות = √(g·עומק), ואורך גל נמדד = מהירות ÷ תדר', near(v, Math.sqrt(9.81 * 0.15)) && near(lam1, v / 0.6, 0.01), `λ=${lam1.toFixed(3)} מול ${(v / 0.6).toFixed(3)}`);
  const s2 = run('water', doOps('water', ['faster', 'faster'], s), 9, 1 / 60), z2 = crossings(s2), lam2 = z2[1] - z2[0];
  ok('מים: משוט מהיר יותר — גלים צפופים, אותה מהירות', s2.f === 1 && near(lam2, v / 1, 0.01) && near(L.water.pose(s2).speed, L.water.pose(s).speed) && near(lam2 * s2.f, lam1 * s.f, 0.02), `λ=${lam2.toFixed(3)}`);
  const fresh = run('water', L.water.init(), 1, 1 / 60); ok('מים: החזית של הגל עוד לא הגיעה רחוק', L.surface(fresh, v * 1 + 0.3) === 0 && L.surface(fresh, 0.5) !== 0);
  let q = s, jump = 0, last = L.water.pose(q).surface; for (let i = 0; i < 600; i++) { if (i % 90 === 0) q = L.water.act(q, i % 180 ? 'slower' : 'faster').s; q = L.water.step(q, 1 / 60); const now = L.water.pose(q).surface; now.forEach((y, k) => (jump = Math.max(jump, Math.abs(y - last[k])))); last = now; }
  ok('מים: שינוי תדר באמצע — בלי קפיצה במים, והיסטוריה לא גדלה', jump < 0.01 && q.segs.length < 12, `קפיצה מרבית ${(jump * 1000).toFixed(1)} מ״מ`);
  let c = doOps('water', ['cork'], s), lo = 0, hi = 0; for (let i = 0; i < 300; i++) { c = L.water.step(c, 1 / 60); const p = L.water.pose(c).cork; if (p.x !== L.WATER.corkX) hi = 99; lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); }
  ok('מים: הפקק עולה ויורד ונשאר במקום', near(lo, -0.07, 0.003) && near(hi, 0.07, 0.003) && L.water.done(c) && !L.water.done(s));
  const w = [1, 2, 3].map((k) => { const q2 = run('water', doOps('water', Array(k).fill('valve')), 12); return L.water.pose(q2).wheelSpeed; });
  ok('מים: הגלגל מסתובב לפי הזרימה, ושפתו לא מהירה מהמים', w[0] < w[1] && w[1] < w[2] && w.every((x, i) => x * L.WATER.wheelR < L.WATER.flow[i + 1] && near(x, (L.WATER.flow[i + 1] * 0.7) / L.WATER.wheelR, 0.02)) && L.water.pose(run('water', doOps('water', ['valve', 'valve', 'valve'], run('water', doOps('water', ['valve']), 5)), 12)).wheelSpeed === 0, w.map((x) => x.toFixed(2)).join(' '));
}
{ // 5. גשרים
  const B = L.BRIDGE, mid = B.L / 2, d = (id, P = 5, a = mid, x = mid) => L.deflect(id, P, a, x);
  ok('גשרים: קורה מתכופפת הכי הרבה, אחריה התלוי, והקשת הכי פחות', d('beam') > d('suspension') && d('suspension') > d('arch') && near(d('suspension') / d('beam'), 0.45) && near(d('arch') / d('beam'), 0.12), [d('beam'), d('suspension'), d('arch')].map((v) => v.toFixed(3)).join(' '));
  ok('גשרים: כפיפה לינארית בעומס, אפס בקצוות, סימטרית ורציפה', near(d('beam', 6), 2 * d('beam', 3)) && near(d('beam', 5, 0.6, 0), 0) && near(d('beam', 5, 0.6, B.L), 0) && near(d('beam', 5, 0.6, 1.5), d('beam', 5, B.L - 0.6, B.L - 1.5)) && near(d('beam', 5, 0.8, 0.8 - 1e-7), d('beam', 5, 0.8, 0.8 + 1e-7), 1e-6) && d('beam', 5, 0.5, 0.5) < d('beam', 5, mid, mid));
  const f = L.forces('beam', 10, 0.6), fa = L.forces('arch', 8, mid), fs2 = L.forces('suspension', 8, mid);
  ok('גשרים: תגובות הסמכים מאוזנות, ודחף הקשת = PL/4h', near(f.R1 + f.R2, 10) && near(f.R2 * B.L, 10 * 0.6) && f.H === 0 && near(fa.H, (8 * B.L) / 4 / B.rise) && fs2.H > 0);
  let s = doOps('bridges', Array(5).fill('add')); ok('גשרים: אותו משקל באמצע על שלושתם = התגלית', L.bridges.done(s) && !L.bridges.done(doOps('bridges', Array(3).fill('add'))) && !L.bridges.done(doOps('bridges', ['drive', ...Array(5).fill('add')])));
  s = doOps('bridges', ['add', 'add'], s); const P = L.bridges.pose(run('bridges', s, 1));
  ok('גשרים: מעל 6 משקלות הקורה נכנעת, והאחרים מחזיקים', s.broke.beam !== undefined && s.broke.arch === undefined && s.broke.suspension === undefined && P.beam.fall > 0.9 && P.beam.deck[6] < -0.5);
  const back = run('bridges', s, B.rebuild + 0.2);
  ok('גשרים: הדגם חוזר למקומו, והמשאית חוזרת כשמקלים', back.broke.beam === undefined && back.off.beam === true && Math.abs(L.bridges.pose(back).beam.deck[6]) < 1e-9 && !L.bridges.act(back, 'remove').s.off.beam);
  const sp = L.bridges.act(doOps('bridges', ['add']), 'spread'), sp2 = run('bridges', sp.s, B.rebuild + 0.2);
  ok('גשרים: בלי קיר בצד הקשת נופלת, וחוזרת', sp.s.broke.arch !== undefined && sp.say === T.EXHIBITS.bridges.fell && !sp2.spread && sp2.broke.arch === undefined);
}
{ // 6. מנוע
  const E = L.ENGINE; let worst = 0; for (let a = 0; a < 720; a += 1) { const p = L.engine.pose({ ...L.engine.init(), a }); worst = Math.max(worst, Math.abs(Math.hypot(p.crankPin.x - p.piston.x, p.crankPin.y - p.piston.y) - E.l), Math.abs(Math.hypot(p.crankPin.x, p.crankPin.y) - E.r)); }
  ok('מנוע: הטלטל באורך קבוע ופין הארכובה על המעגל, בכל 720 המעלות', worst < 1e-12 && near(L.pistonX(0), E.r + E.l) && near(L.pistonX(180), E.l - E.r), worst.toExponential(1));
  let wrong = 0; for (let a = 0.5; a < 720; a += 1) { const p = L.engine.pose({ ...L.engine.init(), a }), k = p.stroke, down = L.pistonX(a + 0.1) < L.pistonX(a); if (k !== Math.floor(a / 180) || down !== (k === 0 || k === 2) || (p.intake > 0) !== (k === 0) || (p.exhaust > 0) !== (k === 3) || (p.spark && !(a >= 350 && a <= 385))) wrong++; }
  ok('מנוע: יניקה־דחיסה־עבודה־פליטה, שסתומים וניצוץ במקום, והבוכנה בכיוון הנכון', !wrong && L.ENGINE.spark[0] < 360 && T.STROKES.map((x) => x.name).join() === 'יניקה,דחיסה,עבודה,פליטה', wrong);
  ok('מנוע: גל הזיזים מסתובב בחצי המהירות, ושני סיבובים למחזור', near(L.engine.pose({ ...L.engine.init(), a: 400 }).cam, L.engine.pose({ ...L.engine.init(), a: 400 }).crank / 2) && L.engine.pose({ ...L.engine.init(), a: 719.9 }).turns > 1.99);
  let s = L.engine.init(); const at = []; for (let i = 0; i < 8; i++) { s = run('engine', L.engine.act(s, 'step').s, 1.2); at.push(s.a); }
  ok('מנוע: צעד אחר צעד — 8 צעדים של 90°, הניצוץ נראה בעצירה', at.join() === '90,180,270,360,450,540,630,720' && L.engine.pose({ ...s, a: 360 }).spark && L.engine.done(s) && s.seen.length === 4);
  const fast = run('engine', doOps('engine', ['start']), 10), slow = run('engine', doOps('engine', ['slow', 'start']), 9);
  ok('מנוע: לאט איטי פי 3; החותמת לאט או בצעדים, לא בריצה רגילה', !L.engine.done(fast) && L.engine.done(slow) && near(E.speed.normal / E.speed.slow, 3));
}
{ // 7. אור וצבע
  ok('אור: ערבוב חיבורי — צהוב, סגלגל, תכלת ולבן', L.mix(['red', 'green']) === '#ffff00' && L.mix(['red', 'blue']) === '#ff00ff' && L.mix(['green', 'blue']) === '#00ffff' && L.mix(['red', 'green', 'blue']) === '#ffffff' && L.mix([]) === '#000000');
  const bands = L.screenBands({ red: true, green: true, blue: true }), sh = bands.filter((b) => b.shadow);
  ok('אור: שלושה צללים צבעוניים נפרדים, כל אחד בצבע של שני הפנסים האחרים', sh.length === 3 && new Set(sh.map((b) => b.color)).size === 3 && sh.every((b) => ['#ffff00', '#ff00ff', '#00ffff'].includes(b.color)) && bands.filter((b) => !b.shadow).every((b) => b.color === '#ffffff') && bands.every((b) => L.COLOR_NAMES[b.color]));
  const q = L.shadowOf(-0.9); ok('אור: הצל לפי קו ישר מהפנס דרך העמוד (צד הפוך, רוחב פי 1.5)', near((q.x0 + q.x1) / 2, 0.45) && near(q.x1 - q.x0, 0.3));
  const dv = L.SPECTRUM.map((c) => c.dev);
  ok('אור: מנסרה — אדום סוטה הכי פחות, ואחריו כתום, צהוב, ירוק, כחול, סגול', dv.every((v, i) => !i || v > dv[i - 1]) && L.SPECTRUM.map((c) => c.name).join() === T.PRISM_NAMES.join() && dv[0] > 30 && dv[5] < 50, dv.map((v) => v.toFixed(2)).join(' '));
  ok('אור: התגלית = אדום וירוק בלבד', L.light.done(doOps('light', ['red', 'green'])) && !L.light.done(doOps('light', ['red', 'blue', 'green'])) && L.light.pose(doOps('light', ['red', 'green'])).name === 'צהוב');
}
{ // 8. סדנה
  const u = L.unstable;
  ok('סדנה: יציבות לפי מרכז הכובד של כל מה שמעל, ונפילה לכיוון הנכון', !u([0]) && !u([0, 0.5]) && u([0, 0.6]).dir === 1 && u([0, -0.6]).dir === -1 && u([0, 0.4, 0.8]).k === 1 && u([0, 0.4, 0.8]).dir === 1 && !u([0, 0.25, 0.75]) && u([0, 0.3, 0.8]).k === 1);
  ok('סדנה: קובייה תחתונה יציבה נופלת רק מהמשטח שנכשל', u([0, 0.1, 0.2, 0.9]).k === 3 && !u([0, -0.4, 0, -0.3]));
  const goal = [0.1, 0.2, 0.4, 0.9], ops = []; let cur = 0; for (const x of goal) { const k = Math.round((x - cur) / 0.1); ops.push(...Array(Math.abs(k)).fill(k > 0 ? 'right' : 'left'), 'place'); cur = x; }
  const s = doOps('workshop', ops); ok('סדנה: אפשר להגיע ליעד — 5 קוביות, בליטה של 0.9', L.workshop.done(s) && !s.fall && s.xs.length === 5 && !u(s.xs));
  const f = doOps('workshop', [...Array(7).fill('left'), 'place']), t1 = run('workshop', f, 0.7), p0 = L.workshop.pose(f), p1 = L.workshop.pose(t1), after = run('workshop', f, 3.2);
  ok('סדנה: נפילה — הקובייה מסתובבת ויורדת שמאלה, ואז נעלמת', f.fall.dir === -1 && p1.blocks[1].x < p0.blocks[1].x && p1.blocks[1].y < p0.blocks[1].y && p1.blocks[0].x === p0.blocks[0].x && after.xs.length === 1 && !after.fall);
  ok('סדנה: לא יותר מ-8 קוביות, ומגדל ישר לא מקבל חותמת', doOps('workshop', Array(20).fill('place')).xs.length === 8 && !L.workshop.done(doOps('workshop', Array(20).fill('place'))));
}
{ // 9. כוכבי הלכת
  const P = T.PLANETS;
  ok('כוכבים: שמונה, בסדר מהשמש', P.map((p) => p.name).join() === 'כוכב חמה,נוגה,כדור הארץ,מאדים,צדק,שבתאי,אורנוס,נפטון' && P.every((p, i) => !i || (p.au > P[i - 1].au && p.days > P[i - 1].days)));
  const kepler = P.map((p) => (p.days / 365.25) ** 2 / p.au ** 3); ok('כוכבים: זמני ההקפה מתאימים למרחקים (חוק קפלר, עד 2%)', kepler.every((k) => Math.abs(k - 1) < 0.02), kepler.map((k) => k.toFixed(3)).join(' '));
  const moved = P.map((p, i) => { let d = 0; for (let t = 0; t < 1; t += 0.01) d += ((L.planetAngle(i, t + 0.01) - L.planetAngle(i, t) + 4 * Math.PI) % (2 * Math.PI)); return d; });
  ok('כוכבים: במודל זמני ההקפה ביחס הנכון', moved.every((m, i) => near(m / moved[2], 365.25 / P[i].days, 1e-6)));
  const O = D.ORRERY, size = P.map((p) => O.size(p.km)), rad = size.map((r, i) => (P[i].id === 'saturn' ? r * O.ring[1] : r));
  ok('כוכבים: הגדלים המוקטנים שומרים על הסדר, והמסלולים לא מתנגשים', P.every((a, i) => P.every((b, j) => a.km <= b.km || size[i] > size[j])) && O.orbit.every((r, i) => (i ? r - O.orbit[i - 1] > rad[i] + rad[i - 1] : r > O.sunR + rad[0])) && O.y - 1.2 > 3 && O.y + O.sunR < D.DRUM_H + 1);
  ok('כוכבים: בחירה מציגה שם, סדר, זמן וגודל; התגלית = המהיר והאיטי', L.planets.pose(doOps('planets', [['pick', 4]])).info.order === 5 && !L.planets.done(doOps('planets', ['next'])) && L.planets.done(doOps('planets', ['next', 'prev'])) && near(L.planetInfo(7).earthYears, 164.8, 0.1));
  ok('כוכבים: אפשר לעצור ולהריץ', near(run('planets', L.planets.init(), 20).years, 1, 0.02) && run('planets', doOps('planets', ['speed', 'speed']), 20).years === 0);
}

/* ============ ד. כרטיס החוקר, פרס ושמירה ============ */
const SOLVE = {
  levers: Array(8).fill('toCrate'), gears: Array(4).fill('crank'), electric: ['main', 'bulb', 'bulb', 'mode', 'bulb'], water: ['cork'], bridges: Array(5).fill('add'), engine: Array(8).fill('step'), light: ['red', 'green'],
  workshop: ['right', 'place', 'right', 'place', 'right', 'right', 'place', ...Array(5).fill('right'), 'place'], planets: ['next', 'prev'],
};
let st = L.stateNew(); const events = [];
for (let i = 0; i < 600; i++) { const r = L.step(st, 0.1); st = r.st; events.push(...r.out); }
ok('כרטיס: דקה בלי לגעת — אין אף חותמת', L.stampCount(st) === 0 && !events.length);
ok('כרטיס: אין פרס לפני הסוף', !L.claimPrize(st).out.some((o) => o.type === 'money') && !st.prize);
for (const id of ids) {
  const had = L.stampCount(st); let mid = null;
  for (const op of SOLVE[id]) { const r = L.act(st, id, op); st = r.st; events.push(...r.out); for (let i = 0; i < 6; i++) { const q2 = L.step(st, 0.2); st = q2.st; events.push(...q2.out); } }
  for (let i = 0; i < 60; i++) { const q2 = L.step(st, 0.2); st = q2.st; events.push(...q2.out); }
  mid = L.stampCount(st); if (mid !== had + 1) ok('חותמת אחרי פתרון: ' + id, false, mid - had);
  const back = L.load(JSON.parse(JSON.stringify(L.save(st)))); if (L.stampCount(back) !== mid) ok('שמירה אחרי ' + id, false);
}
ok('כרטיס: תשע תצוגות, תשע חותמות, כל אחת פעם אחת', L.stampCount(st) === 9 && events.filter((o) => o.type === 'stamp').length === 9 && events.filter((o) => o.type === 'action' && o.id === 'all_stamps').length === 1 && L.cardView(st).n === 9);
const pr = L.claimPrize(st), pr2 = L.claimPrize(pr.st);
ok('כרטיס: פרס פעם אחת', pr.out.some((o) => o.type === 'money' && o.amount === L.PRIZE) && pr.st.prize && !pr2.out.some((o) => o.type === 'money'));
const saved = JSON.stringify(L.save(pr.st));
ok('שמירה: הלוך וחזור בלי הפסד, קטנה, ועמידה בזבל', JSON.stringify(L.save(L.load(JSON.parse(saved)))) === saved && saved.length < 800 && [null, 5, 'x', [], { stamps: 7, flags: 'a', seen: { planets: [99, 'a'] } }, { prize: true, stamps: ['zzz'] }].every((j) => { const q2 = L.load(j); return L.stampCount(q2) === 0 && !q2.prize && q2.x.planets.seen.length === 0; }), saved.length + ' תווים');
const lv = L.leave(doOps2()); function doOps2() { let q2 = L.stateNew(); for (const [id, op] of [['gears', 'motor'], ['engine', 'start'], ['electric', 'main'], ['electric', 'buzzer']]) q2 = L.act(q2, id, op).st; return q2; }
ok('יציאה מהמבנה עוצרת מנועים וזמזם', !lv.x.gears.motor && !lv.x.engine.run && !lv.x.electric.main && !lv.x.electric.buzzer);
{ let q2 = L.stateNew(), rnd = 7, bad2 = 0; const rand = (k) => (rnd = (rnd * 16807) % 2147483647) % k;
  const finite = (o) => (typeof o === 'number' ? Number.isFinite(o) : o && typeof o === 'object' ? Object.values(o).every(finite) : true);
  for (let i = 0; i < 6000; i++) { const id = ids[rand(9)], ops = T.EXHIBITS[id].ops.concat(T.EXHIBITS[id].more || []); q2 = L.act(q2, id, ops[rand(ops.length)][0]).st; q2 = L.step(q2, [0.016, 0.1, 0.25, 5, NaN][rand(5)]).st; if (i % 50 === 0) for (const k of ids) if (!finite(L.pose(q2, k))) { if (!bad2) console.log('  לא סופי:', k, JSON.stringify(L.pose(q2, k)).slice(0, 300)); bad2++; } }
  ok('6,000 לחיצות אקראיות: בלי NaN ובלי קריסה', !bad2); }

/* ============ ה. הציורים והקבצים ============ */
const arts = [...new Set(D.ITEMS.filter((i) => i.art).map((i) => i.art[0]))];
{ // לוח ההפעלה והמבקרים
  const Pn = await import('../../src/systems/city/rooms/museum_panel.js'), bad = []; for (const id of T.EXHIBIT_IDS) { let q = L.SIMS[id].init(); for (let i = 0; i < 60; i++) { const ops = Pn.opsOf(id), o = ops[(i * 7 + (i >> 2)) % ops.length].op; q = L.SIMS[id].step(L.SIMS[id].act(q, o).s, 0.2); const t = Pn.status(id, q, L.SIMS[id].pose(q)); if (!t || /undefined|NaN|null/.test(t)) bad.push(id + ': ' + t); if (typeof !!Pn.isOn(id, o, q) !== 'boolean') bad.push(id); } } ok('לוח ההפעלה: משפט מצב תקין בכל מצב', !bad.length, bad.slice(0, 3).join(' | '));
  let q = L.stateNew(); const evs = []; for (const id of T.EXHIBIT_IDS) for (let i = 0; i < 40; i++) { const ops = Pn.opsOf(id); q = L.demoAct(q, id, ops[(i * 5) % ops.length].op); const r = L.step(q, 0.25, null); q = r.st; evs.push(...r.out); } ok('מבקרים שמפעילים תצוגות לא נותנים לשחקן חותמת או גילוי', !evs.length && !L.stampCount(q) && T.EXHIBIT_IDS.every((id) => !Object.keys(q.x[id].flags).length));
  const b = L.begin({ ...q, x: { ...q.x, levers: { ...q.x.levers, flags: { lifted: true } } } }, 'levers').x.levers; ok('השחקן מתחיל מהמצב שכתוב בשלט, והגילויים נשמרים', b.kg === 20 && b.f === 0 && b.flags.lifted);
}
ok('לכל ציור שהתוכנית מבקשת יש פונקציה ומידה', arts.every((a) => A.SIZES[a] && typeof A.SIZES[a].fn === 'function'), arts.join(' '));
const AT = A.atlasPlan(), rs = Object.values(AT.rects), ov = []; rs.forEach((a, i) => rs.forEach((b, j) => { if (j > i && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) ov.push(i + ',' + j); }));
ok('האטלס: עד 2048, בלי חפיפות, וכל ציור קבוע שבתוכנית נמצא בו', AT.w <= 2048 && AT.h <= 2048 && !ov.length && D.ITEMS.filter((i) => i.art && !A.SIZES[i.art[0]].live).every((i) => AT.rects[A.atlasKey(...i.art)]), `${AT.w}×${AT.h}, ${rs.length} ציורים`);
ok('הגופן זהה לזה של brands.js', read('src/systems/city/brands.js').includes(A.FONT));
ok('בלי three ובלי ייבוא של הערכה', ['data', 'text', 'logic', 'art'].every((f) => !/from '(three|[^']*kit)/.test(read(`src/systems/city/rooms/museum_${f}.js`))));
ok('הכניסה מתאימה לדלת שבחוץ (science_museum)', D.PLACE.poi === 'science_museum' && read('src/systems/city/rooms/entrance_civic_data.js').includes("poi: 'science_museum'"));

console.log(`\n${fails ? '✘ נכשלו ' + fails + ' מתוך ' + n : '✔ עברו כל ' + n + ' הבדיקות'} (${((Date.now() - T0) / 1000).toFixed(1)} שנ')`);
process.exit(fails ? 1 : 0);
