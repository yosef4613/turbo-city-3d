#!/usr/bin/env node
// בדיקת היכל התערוכות (מכונה 63) — הנתונים, הטקסטים, ההליכה, קווי הראייה, הלוגיקה, הרכבים והציורים. בלי דפדפן, כמה שניות.
//   node tests/city/rooms_expo.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as D from '../../src/systems/city/rooms/expo_data.js';
import * as L from '../../src/systems/city/rooms/expo_logic.js';
import * as C from '../../src/systems/city/rooms/expo_cars.js';
import * as ART from '../../src/systems/city/rooms/expo_art.js';
import { toStoreys, ryOf } from '../../src/systems/city/rooms/civic_build.js';
import { normalize } from '../../src/systems/city/rooms/kit.js';
import { RoomGeo } from '../../src/systems/city/rooms/kit_geo.js';
import { m } from '../../src/systems/city/rooms/kit_mat.js';
import { mkInfo } from '../../src/systems/vehicles/specs.js';
import { buildCar } from '../../src/systems/vehicles/mesh_car.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8'), json = (p) => JSON.parse(read(p));
const catalog = json('data/economy/econ.json').vehicles.list;
let fails = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) fails++; console.log(`${cond ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };
const T0 = Date.now();

// ---------- א. התוכנית ----------
// מלבן מסובב: {x, z, hw, hd, c, s}. ‏ry כמו rotation.y — הציר המקומי z פונה אל (sin, cos)
const box = (x, z, w, d, ry = 0) => ({ x, z, hw: w / 2, hd: d / 2, c: Math.cos(ry), s: Math.sin(ry) });
// f.round — עגול (הבמה): ברדיוס w/2
const bf = (f) => ({ ...box(f.x, f.z, f.w, f.d, ryOf(f)), round: !!f.round });
const corners = (b) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [b.x + i * b.hw * b.c + j * b.hd * b.s, b.z - i * b.hw * b.s + j * b.hd * b.c]);
const axes = (b) => [[b.c, -b.s], [b.s, b.c]];
const overlap = (a, b, m2 = 0.01) => (a.round ? dist(b, a.x, a.z) < a.hw - m2 : b.round ? dist(a, b.x, b.z) < b.hw - m2 : [...axes(a), ...axes(b)].every(([ax, az]) => { const pr = (q) => corners(q).map(([x, z]) => x * ax + z * az); const p = pr(a), q = pr(b); return Math.min(...p) < Math.max(...q) - m2 && Math.min(...q) < Math.max(...p) - m2; }));
const dist = (b, x, z) => { if (b.round) return Math.max(Math.hypot(x - b.x, z - b.z) - b.hw, 0); const dx = x - b.x, dz = z - b.z, u = dx * b.c - dz * b.s, v = dx * b.s + dz * b.c; return Math.hypot(Math.max(Math.abs(u) - b.hw, 0), Math.max(Math.abs(v) - b.hd, 0)); };
const R0 = D.ROOMS[0];
const out = D.FURNITURE.filter((f) => !(corners(bf(f)).every(([x, z]) => x >= R0.x0 - 0.02 && x <= R0.x1 + 0.02 && z >= R0.z0 - 0.02 && z <= R0.z1 + 0.02) && f.y >= 0 && f.y + f.h <= R0.h + 0.01)).map((f) => f.id);
ok('כל הרהיטים והחפצים בתוך האולם', !out.length, out.join(' ') || D.FURNITURE.length + ' פריטים');
ok('המזהים ייחודיים', new Set(D.FURNITURE.map((f) => f.id)).size === D.FURNITURE.length);
const solids = D.FURNITURE.filter((f) => f.solid);
const hits = []; for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) if (overlap(bf(solids[i]), bf(solids[j]))) hits.push(solids[i].id + '×' + solids[j].id);
ok('אין שני רהיטים אחד בתוך השני', !hits.length, hits.join(' '));
const onBad = D.FURNITURE.filter((f) => f.on).filter((f) => { const p = D.FURNITURE.find((q) => q.id === f.on); return !p || Math.abs(p.h - f.y) > 0.051 || !corners(bf(f)).every(([x, z]) => dist(bf(p), x, z) < 0.1); }).map((f) => f.id);
ok('מה שמונח על רהיט באמת מונח עליו', !onBad.length, onBad.join(' '));
const door = box(0, 2, 4, 3.4);
ok('פתח הכניסה פנוי', !solids.some((f) => overlap(bf(f), door)));

// ---------- ב. הליכה: עיגול ברדיוס 0.45 (מעבר 0.9) ----------
const G = 0.25, RAD = 0.45, boxes = solids.map(bf);
const free = (x, z, r = RAD) => x >= R0.x0 + r && x <= R0.x1 - r && z >= R0.z0 + 0.1 && z <= R0.z1 - r && !boxes.some((b) => Math.abs(x - b.x) < 12 && Math.abs(z - b.z) < 12 && dist(b, x, z) < r * 0.98);
const seen = new Set(), key = (i, k) => i * 4096 + k, q = [[0, Math.round(2 / G)]]; seen.add(key(...q[0]));
while (q.length) { const [i, k] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, z = k + b, K = key(x, z); if (!seen.has(K) && free(x * G, z * G)) { seen.add(K); q.push([x, z]); } } }
const reach = (a) => { for (let di = -2; di <= 2; di++) for (let dk = -2; dk <= 2; dk++) { const i = Math.round(a.x / G) + di, k = Math.round(a.z / G) + dk; if (seen.has(key(i, k)) && Math.hypot(i * G - a.x, k * G - a.z) < 0.4) return true; } return false; };
const lost = Object.entries(D.ANCHORS).filter(([, a]) => !reach(a)).map(([k]) => k);
ok('יש דרך ברוחב 0.9 מ\' מהכניסה לכל עוגן', !lost.length, lost.join(' ') || Object.keys(D.ANCHORS).length + ' עוגנים');
const need = ['ticket_desk', 'stage', 'engine_cut', ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => 'car_' + i), ...[1, 2, 3, 4, 5, 6].map((i) => 'booth_' + i)];
ok('כל העוגנים שבתוכנית קיימים', need.every((k) => D.ANCHORS[k]), need.length);
ok('לכל פעולה יש עוגן, תווית וסוג', D.ACTIONS.every((a) => D.ANCHORS[a.anchor] && a.label && a.kind), D.ACTIONS.length + ' פעולות');
ok('העוגן פונה אל מה שמסתכלים עליו', Object.values(D.ANCHORS).every((a) => { const f = D.FACE[a.face]; return (a.look[0] - a.x) * f[0] + (a.look[2] - a.z) * f[1] > 0; }));
const inSolid = D.PEOPLE.filter((p) => boxes.some((b) => dist(b, p.at.x, p.at.z) < 0.22)).map((p) => p.id);
ok('אף אחד לא עומד בתוך רהיט', !inSolid.length, inSolid.join(' '));
ok('אנשים: כולם עם עיסוק ושורות; ב-low עד 8', D.PEOPLE.every((p) => p.doing && p.name && L.personLines(p.id).length >= 2) && D.PEOPLE.filter((p) => !p.extra).length <= 8, D.PEOPLE.filter((p) => !p.extra).length + ' ב-low, ' + D.PEOPLE.length + ' בסך הכול');
ok('אנשים: גברים, בחורים וילדים בלבד', D.PEOPLE.every((p) => ['clerk', 'seller', 'worker', 'visitor', 'boy'].includes(p.look)));

// ---------- ג. קווי ראייה מהדלת ----------
const EYE = D.VIEWS.opening.eye;
const hitsBox = (b, h, p) => { for (let i = 1; i < 200; i++) { const k = i / 200, x = EYE[0] + (p[0] - EYE[0]) * k, y = EYE[1] + (p[1] - EYE[1]) * k, z = EYE[2] + (p[2] - EYE[2]) * k; if (y < h && dist(b, x, z) === 0) return true; } return false; };
const occl = solids.filter((f) => f.kind !== 'car_pad');
const clear = (p, skip = []) => !occl.some((f) => !skip.includes(f.id) && hitsBox(bf(f), f.y + f.h, p));
ok('הבמה פתוחה: רואים את רכב הדגל מהדלת', [[0, 1.4, 29], [-3, 1.4, 33], [3, 1.4, 33], [0, 1.8, 33]].every((p) => clear(p, ['stage'])));
let worst = 99;
for (let t = 0; t < 4; t++) {
  const show = D.showOf(t), cars = show.cars.map((c) => { const i = mkInfo(c.id); return { f: { ...box(c.slot.x, c.slot.z, i.w, i.len, c.slot.ry) }, h: D.PAD.h + i.h, c }; });
  for (const side of [-1, 1]) {
    const vis = cars.filter((me) => me.c.slot.side === side).filter((me) => [0, -0.35, 0.35].some((k) => { const i = mkInfo(me.c.id), p = [me.c.slot.x + Math.sin(me.c.slot.ry) * i.len * k, me.h - 0.1, me.c.slot.z + Math.cos(me.c.slot.ry) * i.len * k]; return clear(p) && !cars.some((o) => o !== me && hitsBox(o.f, o.h, p)); })).length;
    worst = Math.min(worst, vis);
  }
}
ok('שני טורי רכבים נראים מהדלת, בכל נושא (לפחות 3 מ-4 בכל טור)', worst >= 3, 'בטור הגרוע ביותר ' + worst);
ok('קורות גג גלויות לאורך האולם', D.FURNITURE.filter((f) => f.kind === 'roof_truss').length >= 5 && D.FURNITURE.filter((f) => f.kind === 'roof_truss').every((f) => f.y > 8));

// ---------- ד. התאמה לערכה ----------
{
  const st = toStoreys(D), plan = normalize({ id: 'expo', style: 'lobby', storeys: st });
  const S = plan.storeys[0];
  ok('civic_build.toStoreys + kit.normalize: אולם אחד, דלת ושני חלונות', S.rooms.length === 1 && S.doors.length === 1 && S.rooms[0].winList.length === 2, `${S.rooms.length} חדרים, ${S.doors.length} דלתות, ${S.rooms[0].winList.length} חלונות`);
}

// ---------- ה. תוכן ----------
const texts = []; const walk = (o) => { if (typeof o === 'string') texts.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(walk); };
for (const k of ['THEMES', 'HOST', 'BOOTHS', 'MEGA_WINK', 'PRIZE', 'HALL', 'UI', 'SPEC', 'TECH', 'CAFE', 'PEOPLE_LINES']) walk(D[k]);
ok('אין טקסט ריק או פגום', texts.every((s) => s.trim() && !/undefined|NaN|TODO/.test(s)), texts.length + ' טקסטים');
const banned = /(?<![א-ת])(ריבי|חני|אסתי|מלכי)(?![א-ת])|קולנוע|תאטרון|תיאטרון|סרט |כדורגל|ליגה|אצטדיון|(?<![א-ת])כנסיי?ה|מסגד|אבולוציה/;
ok('אין דמויות נשים ואין תוכן אסור', !texts.some((s) => banned.test(s)), texts.filter((s) => banned.test(s)).join(' | '));
ok('ארבעה נושאים, בכל אחד דגל ושמונה רכבים', D.THEMES.length === 4 && D.THEMES.every((t) => t.cars.length === 9 && new Set(t.cars.map((c) => c.id)).size === 9 && t.title && t.sub));
const all = D.THEMES.flatMap((t) => t.cars);
ok('רק דגמים קיימים, בצבע מהצבעים של הדגם, ועם שני משפטים', all.every((c) => { const i = mkInfo(c.id); return i && i.id === c.id && i.kind !== 'boat' && i.colors.some((x) => x.toLowerCase() === c.color.toLowerCase()) && c.facts.length === 2; }), all.filter((c) => !mkInfo(c.id)?.colors.some((x) => x.toLowerCase() === c.color.toLowerCase())).map((c) => c.id + ':' + mkInfo(c.id)?.colors.join(',')).join(' '));
const I = mkInfo;
ok('המספרים במשפטים נכונים מול הנתונים', I('comet').vmax * 3.6 > 300 && I('firetruck').mass > 9 * I('sedan').mass && I('micro').d.L < 3 && I('grandmpv').gears === 8 && ['mpv'].every((i) => I(i).seats === 8) && ['minivan', 'jogger', 'suv'].every((i) => I(i).seats === 7) && I('minivan').d.L <= I('sedan').d.L && I('maint').seats === 5 && ['sport', 'muscle', 'police'].every((i) => I(i).drive === 'rwd') && ['wedge', 'luxsuv', 'allroad'].every((i) => I(i).drive === 'awd') && I('hothatch').drive === 'fwd' && I('micro').drive === 'rwd');
ok('המציג: לפחות 12 משפטים שונים לכל נושא', D.HOST.length === 4 && D.HOST.every((a) => new Set(a).size >= 12), D.HOST.map((a) => a.length).join(' '));
const makers = [...read('src/systems/city/skytower/expo.js').match(/const MAKERS = (\[.*?\]);/s)[1].matchAll(/\['([^']+)', '([^']+)', '([^']+)'\]/g)].map((x) => x.slice(1));
ok('ששת הדוכנים — כמו MAKERS שעל הדגלים בחוץ (שם וצבעים)', makers.length === 6 && makers.every(([nm, bg, fg], i) => D.BOOTHS[i].name === nm && D.BOOTHS[i].bg === bg && D.BOOTHS[i].fg === fg));
ok('לכל דוכן: סמל, סיסמה, עלון של 4 סעיפים ושתי שורות', D.BOOTHS.every((b) => b.emblem && b.slogan && b.leaflet.points.length === 4 && b.lines.length === 2) && new Set(D.BOOTHS.map((b) => b.emblem)).size === 6);
const items = read('src/systems/city/mall/plan.js').match(/id: 'cafe'[\s\S]*?items: (\[\[.*?\]\])/)[1];
ok('התפריט והמחירים של קפה טורבו — כמו בקניון', JSON.stringify(L.CAFE_MENU.map((x) => [x.name, x.price])) === JSON.stringify(JSON.parse(items.replace(/'/g, '"'))), L.CAFE_MENU.map((x) => x.price).join('/'));

// ---------- ו. לוגיקה ----------
ok('התערוכה מתחלפת לפי היום ובמחזור של ארבעה', [1, 2, 3, 4, 5, 8, 9].map((d) => L.themeOf(d)).join() === '0,1,2,3,0,3,0' && L.themeOf(0) === 3 && L.themeOf(undefined) === 0 && L.themeOf(1, 2) === 2 && L.themeOf(1, 9) === 0);
ok('מפרט לכל רכב: שמונה שורות בלי ערך ריק', all.every((c) => L.specRows(c.id, catalog).length === 8 && L.specRows(c.id, catalog).every(([k, v]) => k && v && !/undefined|NaN/.test(v))));
ok('המחירים מקטלוג הכלכלה', L.specOf('comet', catalog).price === 17000 && L.specOf('firetruck', catalog).price === null);
ok('השוואה: מול הרכב של השחקן, ובלי רכב — מול הטנדר הישן', L.compare('comet', 'sedan', catalog).b.id === 'sedan' && L.compare('comet', null, catalog).b.id === 'oldpickup' && L.compare('comet', 'motorboat_x', catalog).rows[0].win === 1 && L.compare('bicycle', 'sedan', catalog).rows.find((r) => r.key === 'kg').win === 1 && L.compare('sedan', 'sedan', catalog).rows.every((r) => r.win === 0));
{
  let bad = 0, cnt = 0, rnd = 3; const rand = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  const inside = (d, e) => Math.abs(e[0]) < d.wid / 2 + 0.15 && Math.abs(e[2]) < d.len / 2 + 0.15 && e[1] < d.hei + 0.15;
  for (const c of all) {
    let s = L.camInit(c.id);
    for (const st of L.STATIONS) { s = L.camStation(s, st); for (let i = 0; i < 90; i++) { s = L.camStep(s, {}, 1 / 30); const p = L.camPose(s); cnt++; if (i > 75 && (inside(s.dims, p.eye) || p.eye[1] < 0.2 || !p.eye.every(Number.isFinite))) bad++; } if (s.goal) bad++; }
    for (let i = 0; i < 300; i++) { s = L.camStep(s, { yaw: rand() * 2 - 1, pitch: rand() * 2 - 1, zoom: rand() * 2 - 1 }, 0.05); const p = L.camPose(s); cnt++; if (inside(s.dims, p.eye) || p.eye[1] < 0.2) bad++; }
  }
  ok('מצלמה: בכל תחנה ובהקפה אקראית העין מחוץ לרכב ומעל הרצפה', !bad, bad + ' מתוך ' + cnt);
}
ok('דלת נפתחת רק בדגם שתומך — ובדיוק כמו בגאומטריה של המשחק', all.every((c) => L.hasDoor(c.id) === !!buildCar(mkInfo(c.id), 0).door));
{
  let s = L.camDoor(L.camInit('sport'), true); for (let i = 0; i < 60; i++) s = L.camStep(s, {}, 1 / 30); const open = L.camPose(s).door; s = L.camDoor(s); for (let i = 0; i < 60; i++) s = L.camStep(s, {}, 1 / 30);
  ok('דלת: נפתחת, נסגרת, ובאופנוע לא קורה כלום; תחנת "פנים" פותחת', open === 1 && L.camPose(s).door === 0 && L.camDoor(L.camInit('motorbike'), true).doorWant === false && L.camStation(L.camInit('sedan'), 'interior').doorWant === true && L.camStation(L.camInit('sedan'), 'nope').station === 'orbit');
}
{
  let s = L.stageInit(); const r = L.stageSelect(s, 3, 10); s = r.s; const a = L.stagePose(s, 10.1), mid = L.stagePose(s, 10 + L.SWAP_T / 2), b = L.stagePose(s, 20);
  ok('במה: ההחלפה יורדת ועולה, ומסתובבת', a.car === 0 && mid.drop > 0.99 && b.car === 3 && b.drop === 0 && !b.busy && L.stagePose(s, 21).angle !== b.angle && L.stageSelect(s, 5, 10.2).s === s && L.stageSelect(s, 99, 30).s === s && r.out.some((o) => o.id === 'stage'));
}
// מנוע
{
  const E = L.ENGINE, sparks = []; const prev = new Array(9).fill(false); let strokeOk = true, travel = [];
  for (let c = 1; c <= 8; c++) { let lo = 9, hi = -9; for (let a = 0; a < 720; a++) { const p = L.cylinder(c, a); lo = Math.min(lo, p.s); hi = Math.max(hi, p.s); const q2 = L.cylinder(c, a + 1), down = q2.s < p.s; if (p.phase > 5 && p.phase % 180 > 5 && p.phase % 180 < 175 && down !== (p.stroke === 'power' || p.stroke === 'intake')) strokeOk = false; if ((p.intake > 0) !== (p.stroke === 'intake') && p.phase % 180 > 1) strokeOk = false; if (p.exhaust > 0 && p.stroke !== 'exhaust') strokeOk = false; } travel.push(hi - lo); }
  for (let a = 0; a < 1440; a++) for (let c = 1; c <= 8; c++) { const s = L.cylinder(c, a).spark > 0; if (s && !prev[c] && a >= 720) sparks.push([a, c]); prev[c] = s; }
  const order = sparks.map((s) => s[1]), rot = order.indexOf(1), seq = [...order.slice(rot), ...order.slice(0, rot)].join('-');
  ok('מנוע: סדר הצתה 1-8-4-3-6-5-7-2, מצת כל 90 מעלות', seq === '1-8-4-3-6-5-7-2' && sparks.every((s, i) => !i || s[0] - sparks[i - 1][0] === 90), seq);
  ok('מנוע: בהצתה הבוכנה בנקודה העליונה', [1, 2, 3, 4, 5, 6, 7, 8].every((c) => L.cylinder(c, L.fireAt(c)).up > 0.999 && L.cylinder(c, L.fireAt(c) + 180).up < 0.001));
  ok('מנוע: מהלך הבוכנה = פעמיים רדיוס הארכובה', travel.every((t) => Math.abs(t - 2 * E.r) < 1e-4), (travel[0] * 1000).toFixed(1) + ' מ"מ');
  ok('מנוע: ירידה בעבודה וביניקה, עלייה בפליטה ובדחיסה, והשסתומים בזמן', strokeOk);
  let s = L.engineInit(); const sp = []; for (let i = 0; i < 4; i++) { const r = L.engineCycle(s); s = r.s; for (let j = 0; j < 90; j++) s = L.engineStep(s, 1 / 30); sp.push(Math.round(s.rpm)); }
  ok('מנוע: ארבעה מצבי קצב, ואפשר לעצור', sp.join() === '4,12,40,0', sp.join(' '));
}
// תיבה
{
  const R = ['1', '2', '3', '4', '5'].map(L.ratioOf);
  ok('תיבה: היחסים יורדים מהילוך להילוך, רביעי ישיר, אחורי הפוך', R.every((v, i) => !i || v < R[i - 1]) && L.ratioOf('4') === 1 && L.ratioOf('5') < 1 && L.ratioOf('R') < 0 && L.ratioOf('N') === 0, R.map((v) => v.toFixed(2)).join(' '));
  ok('תיבה: לכל זוג אותו מרחק צירים (55 שיניים), ויחס = שיניים', ['1', '2', '3', '5'].every((g) => L.GEARS.pairs[g][0] + L.GEARS.pairs[g][1] === 55) && L.GEARS.drive[0] + L.GEARS.drive[1] === 55 && Math.abs(L.ratioOf('1') - (33 / 22) * (39 / 16)) < 1e-9);
  let s = L.gearShift(L.gearInit(), '1', 0).s; const mid = L.gearPose(s, 0.6), end = L.gearPose(s, 2);
  ok('תיבה: מצמד → החלקה → שחרור, ואי אפשר להחליף באמצע', mid.clutch === 1 && mid.slide > 0 && mid.slide < 1 && end.clutch === 0 && end.engaged === '1' && L.gearShift(s, '3', 0.5).s === s && L.gearShift(s, 'Z', 9).s === s);
  s = { ...s, at: null }; const a = s.angOut, b = L.gearStep(s, 5, 0.1); ok('תיבה: גל היציאה מסתובב לפי היחס', Math.abs((b.angOut - a) - ((s.rpmIn / 60) * Math.PI * 2 * 0.1) / L.ratioOf('1')) < 1e-9);
  let g = L.gearInit(); const seq = []; for (let i = 0; i < 7; i++) { g = L.gearShift(g, null, i * 3).s; seq.push(g.gear); } ok('תיבה: מחזור מלא', seq.join() === '1,2,3,4,5,R,N');
}
// מתלה ושלדה
{
  const run = (mode) => { let s = { ...L.suspInit(), mode }, lo = 0, hi = 0, late = 0, maxSpring = 0; for (let i = 0; i < 600; i++) { s = L.suspStep(s, 1 / 60); const p = L.suspPose(s); hi = Math.max(hi, p.body); lo = Math.min(lo, p.body); maxSpring = Math.max(maxSpring, Math.abs(p.spring)); if (p.phase > 2.4) late = Math.max(late, Math.abs(p.body)); } return { hi, lo, late, maxSpring }; };
  const g = run('good'), w = run('worn'), st = run('stiff');
  ok('מתלה: בולם שחוק ממשיך לקפוץ, תקין נרגע', w.late > g.late * 3 && g.late < 0.012, `תקין ${(g.late * 100).toFixed(2)} ס"מ, שחוק ${(w.late * 100).toFixed(2)}`);
  ok('מתלה: מהלך הקפיץ בגבולות, והמצב יציב', [g, w, st].every((r) => r.maxSpring <= L.SUSP.travel + 1e-6 && r.hi < 0.3 && r.lo > -0.2));
  const a = L.suspStep(L.suspInit(), 0.1), b = [...Array(6)].reduce((s) => L.suspStep(s, 0.1 / 6), L.suspInit()); ok('מתלה: כמעט לא תלוי בקצב הפריימים', Math.abs(a.y - b.y) < 0.002);
  const [l, r] = L.ackermann(0.4), cot = (v) => 1 / Math.tan(v);
  ok('שלדה: אקרמן — הפנימי פונה יותר, וההפרש בקוטנגנס = מפסק/בסיס', r > l && Math.abs(cot(l) - cot(r) - L.CHASSIS.track / L.CHASSIS.wb) < 1e-9 && L.ackermann(-0.4)[0] === -r);
  const [dl, dr] = L.diffSpeeds(0.4); ok('שלדה: דיפרנציאל — החיצוני מהיר יותר, והממוצע נשמר', dl > 1 && dr < 1 && Math.abs((dl + dr) / 2 - 1) < 1e-12);
}
// עלונים, מוכרים, קפה, שמירה
{
  let s = L.leafletInit(), money = 0, acts = [];
  for (const i of [0, 0, 1, 2, 3, 4, 5, 5]) { const r = L.takeLeaflet(s, i); s = r.s; money += r.out.filter((o) => o.type === 'money').reduce((a, o) => a + o.amount, 0); acts.push(...r.out.filter((o) => o.type === 'action').map((o) => o.id)); s = L.leafletInit(JSON.parse(JSON.stringify(L.leafletSave(s)))); }
  ok('עלונים: ששה נאספים, הפרס פעם אחת, גם אחרי שמירה', money === D.PRIZE.money && s.got.length === 6 && acts.filter((a) => a === 'all_leaflets').length === 1 && acts.filter((a) => a === 'leaflet').length === 6);
  const wink = [1, 2, 3, 4, 5, 6].map((ch) => L.sellerLine(1, 1, { chapter: ch, done: [] }));
  ok('מגה־מוטורס: קריצה שונה בכל פרק ואחרי הסוף', new Set([...wink, L.sellerLine(1, 1, { chapter: 6, flags: { story_complete: true } })]).size === 7 && L.sellerLine(1, 0, {}) === D.BOOTHS[1].lines[0] && L.sellerLine(1, 1, null) === D.MEGA_WINK[1]);
  ok('הקריצה לא מגלה את סוד השטר והאי', !Object.values(D.MEGA_WINK).some((t) => /שטר|אוצר|חצי|מפה|האי/.test(t)));
  ok('קפה: קנייה רק כשיש כסף', L.cafeBuy(0, 100).ok && !L.cafeBuy(3, 10).ok && !L.cafeBuy(9, 999).ok);
  let e = L.expoDay(L.expoInit(), 3); e = L.expoCommand(e, 'stage', 4, 0).s; e = L.seeCar(e, 'bicycle').s; e.leaflets = L.takeLeaflet(e.leaflets, 2).s; e.ticket = true;
  const saved = JSON.stringify(L.expoSave(e)), back = L.expoInit(JSON.parse(saved));
  ok('שמירה: הלוך וחזור בלי הפסד, קטנה, ועמידה בזבל', JSON.stringify(L.expoSave(back)) === saved && saved.length < 400 && L.expoInit({ day: 'x', stage: { pick: 50 }, leaflets: { got: [9, 'a'] }, seen: [1, 'zzz'] }).seen.length === 0 && L.expoInit(null).stage.pick === 0, saved.length + ' תווים');
  ok('יום חדש מחזיר את רכב הדגל לבמה, אותו יום לא', L.expoDay(back, 3).stage.pick === 4 && L.expoDay(back, 4).stage.pick === 0);
  const th = L.expoCommand(back, 'theme', 1).s; ok('פקודות מבחוץ: theme ו-host_hidden, ומתאפסות בכניסה', L.themeNow(th) === 1 && L.themeNow(L.expoCommand(th, 'theme', null).s) === 2 && L.expoCommand(back, 'host_hidden', true).s.host_hidden && L.expoInit(L.expoSave(th)).force === null);
  ok('האנשים זזים', D.PEOPLE.every((p) => { const set = new Set(); for (let t = 0; t < 24; t += 0.5) { const q2 = L.personPose(p.id, t); set.add(q2.act + q2.yaw.toFixed(2)); } return set.size > 1; }));
}

// ---------- ז. הרכבים: תקציב ----------
{
  const flat = m('flat', '#ffffff'); let maxFar = 0, maxNear = 0; const rows = [];
  for (const t of D.THEMES) {
    let far = 0, near = 0; const g = new RoomGeo(1000); g.room('*');
    for (const c of t.cars) { const k = C.carCost(c.id, c.color), car = C.expoCar(c.id, c.color); car.emit(g, flat, 'body', { x: 1, z: 2, yaw: 0.5 }); far += k.far.tris; near = Math.max(near, k.near.tris); maxNear = Math.max(maxNear, k.near.calls); }
    const built = g.build(); rows.push(`${t.id}: 9 רחוקים ${far}, קרוב עד ${near}`); maxFar = Math.max(maxFar, far + near);
    if (built.tris !== far) ok('emit כותב את כל המשולשים: ' + t.id, false, built.tris + ' מול ' + far);
    built.geo.dispose();
  }
  console.log('   ' + rows.join(' · '));
  ok('רכבים: 9 ברמה הרחוקה + אחד קרוב — הרבה מתחת ל-160 אלף משולשים', maxFar < 50000, maxFar + ' במקרה הגרוע');
  ok('רכבים: קריאות ציור — 9 רחוקים + עד 3 לקרוב, בתוך 45', 9 + maxNear <= 45, `9 + ${maxNear}`);
  let doors = true, size = true;
  for (const c of all) {
    const near = C.expoCar(c.id, c.color, { lod: 'near' }), i = mkInfo(c.id);
    if (L.hasDoor(c.id) !== (near.parts.doorL.g.length > 0 && near.parts.doorR.g.length > 0 && !!near.hinge)) doors = false;
    const p = C.expoCar(c.id, c.color).parts.body.p; let x = 0, z = 0, lo = 9; for (let k = 0; k < p.length; k += 3) { x = Math.max(x, Math.abs(p[k])); z = Math.max(z, Math.abs(p[k + 2])); lo = Math.min(lo, p[k + 1]); }
    if (x > i.w / 2 + 0.35 || z > i.len / 2 + 0.3 || lo < -0.05 || i.len > D.PAD.d + 0.01 || i.w > D.PAD.w || i.len > D.STAGE.r * 2) size = false;
  }
  ok('רכב קרוב: הדלתות בחלקים נפרדים בדיוק בדגמים שתומכים', doors);
  ok('כל רכב נכנס למשטח ולבמה, ועומד על הרצפה', size);
  ok("'real' דורש createCar ו-env (לא משנים את סביבת הרכבים של המשחק בטעות)", (() => { try { C.expoCar('sport', '#C8312B', { lod: 'real' }); return false; } catch { const g2 = C.expoCar('sport', '#C8312B', { lod: 'real', env: {}, createCar: (id) => ({ grp: id, dispose() {} }) }); return g2.group === 'sport'; } })());
}

// ---------- ח. הציורים (קנבס מדומה) ----------
{
  const mkG = () => { const log = []; const h = { measureText: (s) => ({ width: String(s).length * 10 }), createLinearGradient: () => ({ addColorStop() {} }), fillText: (s, x, y) => { log.push(String(s)); if (!Number.isFinite(x) || !Number.isFinite(y)) log.bad = true; } }; return new Proxy(h, { get: (o, k) => (k === 'log' ? log : k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } }); };
  const errs = []; const sheet = ART.SHEET(catalog);
  for (const it of sheet) { const g = mkG(); try { it.draw(g, it.w, it.h, it.state); if (g.log.bad || g.log.some((s) => /undefined|NaN|null/.test(s))) errs.push(it.name + ': טקסט פגום'); } catch (e) { errs.push(it.name + ': ' + e.message); } }
  ok('כל הציורים רצים', !errs.length, errs.slice(0, 4).join(' | ') || sheet.length + ' ציורים');
}
const AT = ART.atlasPlan(), rs = Object.values(AT.rects); const ov = []; rs.forEach((a, i) => rs.forEach((b, j) => { if (j > i && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) ov.push(i + ',' + j); }));
ok('האטלס: עד 2048, בלי חפיפות', AT.w <= 2048 && AT.h <= 1536 && !ov.length && rs.every((r) => r.x + r.w <= AT.w && r.y + r.h <= AT.h), `${AT.w}×${AT.h}, ${rs.length} ציורים`);

console.log(`\n${fails ? '✘ נכשלו ' + fails + ' מתוך ' + n : '✔ עברו כל ' + n + ' הבדיקות'} (${((Date.now() - T0) / 1000).toFixed(1)} שנ')`);
process.exit(fails ? 1 : 0);
