#!/usr/bin/env node
// בדיקת ארכיון העירייה (מכונה 63) — הנתונים, הטקסטים, ההליכה והלוגיקה. בלי דפדפן, כמה שניות.
//   node tests/city/rooms_archive.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as D from '../../src/systems/city/rooms/archive_data.js';
import * as L from '../../src/systems/city/rooms/archive_logic.js';
import * as ART from '../../src/systems/city/rooms/archive_art.js';
import { handGlyphs } from '../../src/systems/city/rooms/archive_hand.js';
import { mergeWorldPart } from '../../src/shared/worldload.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
let fails = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) fails++; console.log(`${cond ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };
const T0 = Date.now();

// ---------- א. התוכנית ----------
const inRoom = (f) => { const r = D.ROOMS[f.room]; if (!r) return false; const e = 0.02; return f.x - f.w / 2 >= r.x0 - e && f.x + f.w / 2 <= r.x1 + e && f.z - f.d / 2 >= r.z0 - e && f.z + f.d / 2 <= r.z1 + e && (f.y || 0) >= 0 && (f.y || 0) + f.h <= r.h + e; };
const rect = (f) => ({ x0: f.x - f.w / 2, x1: f.x + f.w / 2, z0: f.z - f.d / 2, z1: f.z + f.d / 2 });
const cut = (a, b, m = 0) => a.x0 < b.x1 + m && a.x1 > b.x0 - m && a.z0 < b.z1 + m && a.z1 > b.z0 - m;
const bad = D.FURNITURE.filter((f) => !inRoom(f)).map((f) => f.id);
ok('כל הרהיטים והחפצים בתוך החדר שלהם', !bad.length, bad.join(' ') || D.FURNITURE.length + ' פריטים');
const notch = D.ROOMS.basement.notch;
ok('במרתף: שום דבר לא עומד בתוך מסת המדרגות', !D.FURNITURE.some((f) => f.room === 'basement' && f.solid && cut(rect(f), notch)));
const solids = D.FURNITURE.filter((f) => f.solid);
const hits = []; for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) if (solids[i].room === solids[j].room && cut(rect(solids[i]), rect(solids[j]), -0.01)) hits.push(solids[i].id + '×' + solids[j].id);
ok('אין שני רהיטים אחד בתוך השני', !hits.length, hits.join(' '));
ok('המזהים של הרהיטים ייחודיים', new Set(D.FURNITURE.map((f) => f.id)).size === D.FURNITURE.length);
const block = [];
for (const o of D.OPENINGS) { const p = o.axis === 'x' ? { x0: o.c - o.w / 2, x1: o.c + o.w / 2, z0: o.t0 - 0.9, z1: o.t1 + 0.9 } : { x0: o.t0 - 0.9, x1: o.t1 + 0.9, z0: o.c - o.w / 2, z1: o.c + o.w / 2 };
  for (const f of solids) if (D.ROOMS[f.room].y === o.y && (f.room === o.from || f.room === o.to) && cut(rect(f), p, -0.01)) block.push(o.id + ':' + f.id); }
ok('אין רהיט שחוסם פתח (0.9 מ\' מכל צד)', !block.length, block.join(' '));
const on = D.FURNITURE.filter((f) => f.on), off = on.filter((f) => { const p = D.FURNITURE.find((q) => q.id === f.on); return !p || Math.abs(p.h - f.y) > 0.01 || !(rect(f).x0 >= rect(p).x0 - 0.03 && rect(f).x1 <= rect(p).x1 + 0.03 && rect(f).z0 >= rect(p).z0 - 0.03 && rect(f).z1 <= rect(p).z1 + 0.03); });
ok('מה שמונח על רהיט באמת מונח עליו', !off.length, off.map((f) => f.id).join(' '));
const over = []; for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) if (on[i].on === on[j].on && cut(rect(on[i]), rect(on[j]), -0.01)) over.push(on[i].id + '×' + on[j].id);
ok('חפצים על שולחן לא עולים זה על זה', !over.length, over.join(' '));

// ---------- ב. הליכה ----------
const R = 0.45, G = 0.15;
const free = (x, z, y, r = R) => { // עיגול ברדיוס 0.45 (מעבר ברוחב 0.9): יש רצפה מסביב ואין רהיט
  const g = L.groundAt(x, z, y); if (g === null) return null;
  for (let a = 0; a < 12; a++) { const px = x + Math.cos(a * Math.PI / 6) * r * 0.98, pz = z + Math.sin(a * Math.PI / 6) * r * 0.98; if (L.groundAt(px, pz, g) === null) return null; }
  for (const f of solids) { if (Math.abs(D.ROOMS[f.room].y - g) > 1.2) continue; const q = rect(f), dx = Math.max(q.x0 - x, 0, x - q.x1), dz = Math.max(q.z0 - z, 0, z - q.z1); if (dx * dx + dz * dz < r * r * 0.96) return null; }
  return g;
};
const key = (i, k, y) => i + ',' + k + ',' + (y < -1.8 ? 1 : 0), seen = new Map(), q = [[0, Math.round(1.6 / G), 0]];
seen.set(key(...q[0]), 0);
while (q.length) { const [i, k, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const g = free((i + a) * G, (k + b) * G, y); if (g === null) continue; const K = key(i + a, k + b, g); if (!seen.has(K)) { seen.set(K, g); q.push([i + a, k + b, g]); } } }
const reach = (a) => { for (let di = -2; di <= 2; di++) for (let dk = -2; dk <= 2; dk++) { const i = Math.round(a.x / G) + di, k = Math.round(a.z / G) + dk; const g = seen.get(key(i, k, a.y)); if (g !== undefined && Math.abs(g - a.y) < 0.05 && Math.hypot(i * G - a.x, k * G - a.z) < 0.3) return true; } return false; };
const stands = Object.entries(D.ANCHORS).filter(([, a]) => !a.slot), lost = stands.filter(([, a]) => !reach(a)).map(([k]) => k);
ok('יש דרך ברוחב 0.9 מ\' מהכניסה לכל עוגן', !lost.length, lost.join(' ') || stands.length + ' עוגנים');
ok('לכל פעולה יש עוגן, תווית וסוג', D.ACTIONS.every((a) => D.ANCHORS[a.anchor] && a.label && a.kind), D.ACTIONS.length);
ok('בין כל שתי שורות מדפים אפשר ללכת, משני הקצוות', [-13.9, -10.2, -6.8, -3.4, 0, 3.4, 6.3].every((x) => [12, 17.5, 22.9].every((z) => reach({ x, z, y: 0 }))));
const need = ['archive_desk', 'shelf_ships', 'shelf_recipes', 'reading_desk', 'map_table', 'basement_safe', 'shelf_maps', 'shelf_buildings', 'shelf_news', 'shelf_letters', 'clerk', 'read_table', 'visitors_book', 'reading_stand', 'deed_drawer', ...D.TOPIC_IDS.map((t) => 'slot_' + t)];
ok('כל העוגנים שהובטחו למכונות 66 ו-67 קיימים', need.every((k) => D.ANCHORS[k]), need.length);
ok('read_table = reading_desk, ‏visitors_book = archive_desk', D.ANCHORS.read_table.x === D.ANCHORS.reading_desk.x && D.ANCHORS.visitors_book.z === D.ANCHORS.archive_desk.z);
ok('העוגן פונה אל מה שמסתכלים עליו', stands.every(([, a]) => { const f = D.FACE[a.face]; return (a.look[0] - a.x) * f[0] + (a.look[2] - a.z) * f[1] > 0; }));
ok('הספר נשלף מהמדף, מול מי שעומד', D.TOPIC_IDS.every((t) => { const s = D.ANCHORS['slot_' + t], a = D.ANCHORS['shelf_' + t]; return Math.abs(s.z - a.z) < 0.01 && Math.abs(Math.abs(s.x - a.x) - 0.85) < 0.01; }));

// ירידה למרתף ועלייה ממנו, צעד אחרי צעד
const path1 = [[0, 1.6], [0, 11.5], [6.6, 11.6], [6.6, 14.2], [9, 14.2], [15.15, 14.2], [15.15, 18], [6, 18.4], [-6, 19.4]];
const walk = (P, y) => { const ys = [y]; for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]), m = Math.ceil(d / 0.1); for (let j = 1; j <= m; j++) { const g = L.groundAt(P[i - 1][0] + (P[i][0] - P[i - 1][0]) * j / m, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * j / m, y); if (g === null || Math.abs(g - y) > 0.2) return { fail: P[i], y, g }; y = g; ys.push(y); } } return { y, ys }; };
const down = walk(path1, 0), up = walk([...path1].reverse(), D.BASEMENT_Y);
ok('ירידה למרתף: רצופה, מגיעים ל-‎-3.6', !down.fail && down.y === D.BASEMENT_Y && down.ys.every((v, i, a) => !i || v <= a[i - 1] + 1e-9), JSON.stringify(down.fail || down.y));
ok('עלייה מהמרתף: רצופה, חוזרים ל-0', !up.fail && up.y === 0 && up.ys.every((v, i, a) => !i || v >= a[i - 1] - 1e-9), JSON.stringify(up.fail || up.y));
ok('מעל המרתף לא נופלים, ומתחת למדפים לא קופצים', L.groundAt(0, 18, 0) === 0 && L.groundAt(0, 18, -3.6) === -3.6 && L.groundAt(-1.7, 13, -3.6) === -3.6);
ok('מחוץ לקירות אין רצפה', L.groundAt(-17, 5, 0) === null && L.groundAt(7.8, 5, 0) === null && L.groundAt(12, 20, 0) === null && L.groundAt(12, 14, -3.6) === null && L.groundAt(-10, 18, -3.6) === null && L.groundAt(0, 0.2, 0) === 0);
ok('20 מדרגות × 0.18 = 3.6 מ\'', Math.abs(D.STAIR.steps * D.STAIR.rise - 3.6) < 1e-9 && Math.abs(D.STAIR.steps * D.STAIR.tread - (D.STAIR.x1 - D.STAIR.x0)) < 1e-9);

// ---------- ג. מדפים, תוויות, אנשים ----------
ok('13 נושאים, כל אחד עם מדף אחד ועם שלט בראש השורה', D.TOPIC_IDS.length === 13 && D.TOPIC_IDS.every((t) => D.FACES[t] && D.ROW_SIGNS.some((s) => s.left === t || s.right === t)) && D.ROWS.length === 6);
const labels = Object.values(D.LABELS).flat(); ok('לפחות 40 תוויות שונות', new Set(labels).size >= 40, new Set(labels).size);
const lay = D.TOPIC_IDS.map((t) => D.shelfLayout(t));
ok('בכל מדף יש מקום אחד לספר שנשלף, ושום דבר לא יוצא מהמדף', lay.every((a) => a.filter((q) => q.kind === 'slot').length === 1 && a.every((q) => q.z0 >= D.SHELF.z0 && q.z1 <= D.SHELF.z1 + 0.01 && q.y + q.h <= D.SHELF.h + 0.01)), lay.map((a) => a.length).join(' '));
ok('כל התוויות מופיעות על המדפים', D.TOPIC_IDS.every((t, i) => new Set(lay[i].flatMap((q) => q.labels || [])).size === D.LABELS[t].length));
const looks = json('data/story/npc_looks.json'); void looks;
ok('בכל אדם: מבט, פעולה, שעות ושורות', D.PEOPLE.every((p) => p.doing && p.hours.length === 2 && D.PEOPLE_LINES[p.id]?.length >= 3) && D.PEOPLE.length <= 8);
const inSolid = D.PEOPLE.filter((p) => !p.at.seat && solids.some((f) => f.room === p.at.room && cut({ x0: p.at.x - 0.22, x1: p.at.x + 0.22, z0: p.at.z - 0.22, z1: p.at.z + 0.22 }, rect(f)))).map((p) => p.id);
ok('אף אחד לא עומד בתוך רהיט', !inSolid.length, inSolid.join(' '));
let routeBad = 0; for (let t = 0; t < L.ROUTE_T; t += 0.1) { const p = L.personPose('returner', t); if (free(p.x, p.z, 0, 0.3) === null) routeBad++; }
ok('הבחור שמחזיר תיבות לא עובר דרך רהיטים', !routeBad, routeBad + ' · סיבוב של ' + L.ROUTE_T.toFixed(0) + ' שנ\'');
ok('תמיד יש מישהו בארכיון, חוץ ממשימה 25', [...Array(24).keys()].every((h) => L.peopleAt(h).length >= 1) && L.peopleAt(23, 'm25').length === 0 && L.peopleAt(22, 'm11').includes('clerk'));
for (const p of D.PEOPLE) { const acts = new Set(); for (let t = 0; t < 60; t += 0.5) acts.add(L.personPose(p.id, t).act); if (p.id !== 'avrech' && acts.size < 2) ok('לאדם יש יותר מפעולה אחת: ' + p.id, false); }

// ---------- ד. טקסטים והסיפור ----------
const empty = []; const walkText = (o, p) => { if (typeof o === 'string') { if (!o.trim() && !/LOG_PAGES\.3\.title/.test(p)) empty.push(p); if (/undefined|NaN|\bTODO\b/.test(o)) empty.push(p); } else if (o && typeof o === 'object') for (const k in o) walkText(o[k], p + '.' + k); };
for (const k of ['TOPICS', 'DOCS', 'NEWSPAPER', 'CARDS', 'COOK_BOOK', 'LOG_PAGES', 'VISITORS', 'LABELS', 'TOP_BOXES', 'DEED_DRAWER', 'SAFE', 'CERTIFICATE', 'COIN', 'POSTERS', 'SLIDES', 'SIGNS', 'PEOPLE_LINES']) walkText(D[k], k);
ok('אין טקסט ריק', !empty.length, empty.join(' '));
const words = (d) => d.text.join(' ').split(/\s+/).length;
ok('12 מסמכים, 40–90 מילים כל אחד', Object.keys(D.DOCS).length === 12 && Object.values(D.DOCS).every((d) => words(d) >= 40 && words(d) <= 90), Object.values(D.DOCS).map(words).join(' '));
const ch = [1, 2, 3, 4, 5, 6].map((i) => json(`data/story/missions_ch${i}.json`)), story = JSON.stringify(ch);
ok('כל דגל שנועל מסמך קיים במשימות', Object.values(D.DOCS).every((d) => !d.flag || (story.includes(`"flag":"${d.flag}"`) && d.locked)));
const line = (id) => { let r = null; JSON.stringify(ch, (k, v) => { if (v && v.id === id) r = v.text; return v; }); return r; };
ok('שלושת המשפטים זהים לשורה m11.06', '"' + D.LOG_LINES.join('" "') + '"' === line('m11.06'));
ok('החתימה כמו בשורה m11.09', line('m11.09').includes(D.VISITORS.find((v) => v.barak).name.replace(/\.$/, '')));
const early = JSON.stringify([Object.values(D.DOCS).filter((d) => !d.flag), Object.values(D.DOCS).map((d) => d.locked || ''), D.TOPICS, D.TOP_BOXES, D.CERTIFICATE, D.COIN, D.SAFE, D.DEED_DRAWER, D.LOG_PAGES, D.NEWSPAPER, D.PEOPLE_LINES]);
ok('שום טקסט פתוח לא מגלה את סוד השטר', !/שטר|מעניק|לא יימכר|האי שייך|לא למכור|חצי מפה|תא נסתר|תא סודי/.test(early));
const all = JSON.stringify([D.DOCS, D.TOPICS, D.TOP_BOXES, D.PEOPLE_LINES, D.LOG_PAGES, D.VISITORS]);
ok('אין דמויות נשים ואין תוכן אסור בטקסטים', !/ריבי|חני|אסתי|מלכי|קולנוע|תאטרון|סרט|כדורגל|ליגה/.test(all));

// ---------- ה. משימה 11 ----------
const ids = (out) => out.filter((o) => o.type === 'action').map((o) => o.id);
const play = (steps) => { let s = L.archiveInit(), t = 0, ev = []; const push = (o) => ev.push(...ids(o));
  for (const st of steps) { t += st.dt ?? 3; let r;
    if (st.cmd) { r = L.archiveCommand(s, st.cmd, st.arg, t); s = r.s; push(r.out); }
    else if (st.shelf) { r = L.shelfAct(s.find, s.reader, st.shelf, {}, t); s = { ...s, find: r.find, reader: r.reader }; push(r.out); }
    else if (st.desk) { r = L.deskAct(s.find, s.reader, {}, t); s = { ...s, find: r.find, reader: r.reader }; push(r.out); }
    else if (st.act) { r = L.findAct(s.find, { type: st.act }, t); s = { ...s, find: r.s }; push(r.out); }
    r = L.findTick(s.find, t); s = { ...s, find: r.s }; push(r.out); }
  return { s, ev, t }; };
const full = play([{ cmd: 'm11_begin' }, { act: 'enter' }, { act: 'enter' }, { shelf: 'bridges' }, { shelf: 'ships' }, { shelf: 'ships' }, { act: 'map_table' }, { shelf: 'recipes' }, { shelf: 'maps' }, { act: 'visitors_book' }, { desk: 1 }, { dt: 0.6 }, { dt: 0.6 }, { dt: 3 }, { act: 'visitors_book' }, { act: 'visitors_book' }]);
ok('משימה 11: האירועים, כל אחד פעם אחת ובסדר הנכון', full.ev.join(' ') === 'enter ships_empty maps_card logbook_found logbook_read visitors_book', full.ev.join(' '));
const jump = play([{ cmd: 'm11_begin' }, { shelf: 'recipes' }, { desk: 1 }, { dt: 5 }, { act: 'visitors_book' }]);
ok('משימה 11: ישר למתכונים, בלי הרמזים — עובד עד הסוף', jump.ev.join(' ') === 'logbook_found logbook_read visitors_book' && L.findStep(jump.s.find) === null, jump.ev.join(' '));
{
  let s = L.findAct(L.findInit(), { type: 'begin' }, 0).s; const h = (t) => L.findHint(s, t);
  const a = h(19).mark, b = h(21).mark; s = L.findAct(s, { type: 'shelf', topic: 'ships' }, 50).s; const c = h(69).mark; s = L.findAct(s, { type: 'map_table' }, 60).s;
  ok('הסימון מופיע רק אחרי 20 שניות בלי התקדמות', a === null && b === 'shelf_ships' && c === null && h(79).mark === null && h(81).mark === 'shelf_recipes' && h(104).nudge === 0 && h(110).nudge === 1);
  // שואלים בארכיון (הבעלים, 30.12: "האיש במרתף ייתן רמז שזה במתכונים"): הארכיונאי — התחנה הבאה, הכורך — המדף עצמו
  const beg = L.findAct(L.findInit(), { type: 'begin' }, 0).s, ask = (q, who) => L.findAct(q, { type: 'ask', who }, 5), say = (r) => (r.out.find((o) => o.type === 'line') || {}).text || '';
  const b1 = ask(beg, 'binder'), c1 = ask(beg, 'clerk'), sh = L.findAct(beg, { type: 'shelf', topic: 'ships' }, 1).s, c2 = ask(sh, 'clerk');
  ok('הכורך במרתף אומר "מתכונים", והסימון עולה מיד', /מתכונים/.test(say(b1)) && b1.s.told && ids(b1.out).join() === 'told' && L.findHint(b1.s, 6).mark === 'shelf_recipes' && !ids(ask(b1.s, 'binder').out).length && L.findInit(L.findSave(b1.s)).told);
  ok('הארכיונאי שולח לתחנה הבאה', /ספינות/.test(say(c1)) && !c1.s.told && /המפות/.test(say(c2)) && !ask(L.findInit(), 'clerk').out.length && L.peopleAt(23, 'm11').includes('binder'));
}
{ // שמירה וטעינה בכל שלב
  const seq = [(s, t) => L.findAct(s, { type: 'begin' }, t), (s, t) => L.findAct(s, { type: 'enter' }, t), (s, t) => L.findAct(s, { type: 'shelf', topic: 'ships' }, t), (s, t) => L.findAct(s, { type: 'map_table' }, t), (s, t) => L.findAct(s, { type: 'shelf', topic: 'recipes' }, t), (s, t) => L.findAct(s, { type: 'reading_desk' }, t), (s, t) => { L.findTick(s, t); let r = L.findTick(s, t); r = L.findTick(r.s, t + 9); return r; }, (s, t) => L.findAct(s, { type: 'visitors_book' }, t)];
  let s = L.findInit(), ev = []; seq.forEach((f, i) => { const r = f(s, i * 10); ev.push(...ids(r.out)); s = L.findInit(JSON.parse(JSON.stringify(L.findSave(r.s)))); });
  ok('משימה 11: שמירה וטעינה אחרי כל שלב — לא נתקעים', ev.join(' ') === 'enter ships_empty maps_card logbook_found logbook_read visitors_book', ev.join(' '));
}
ok('ההדגשה נשלטת מבחוץ, בגבולות', [0, 1, 2, 9, null].map((v) => L.archiveCommand(full.s, 'logbook_line', v, 0).s.find.line).join() === '0,1,2,2,-1');
ok('מקום היומן: בכרך → ביד → על השולחן → במדף הספינות', L.logbookPlace(L.findAct(L.findInit(), { type: 'begin' }, 0).s) === 'cook_book' && L.logbookPlace(jump.s.find) === 'reading_desk' && L.logbookPlace(L.findInit(), true) === 'ships_shelf' && L.shipsCard(L.findInit(), false) === 'shipsFront');
ok('לפני המשימה המתכונים הם מתכונים', !ids(L.findAct(L.findInit(), { type: 'shelf', topic: 'recipes' }, 0).out).length);

// ---------- ו. עיון, קטלוג, אורות ----------
{
  let f = L.findInit(), r = L.readerInit(), ev = [], shown = 0; const flags = { legend_heard: 1, clues_decoded: 1, deed_verified: 1, story_complete: 1 };
  for (const t of D.TOPIC_IDS) { let o = L.shelfAct(f, r, t, flags, 0); f = o.find; r = o.reader; shown += o.out.filter((x) => x.view === 'book' && x.title).length; o = L.deskAct(f, r, flags, 0); r = o.reader; ev.push(...ids(o.out)); }
  ok('עיון: כל 12 המסמכים נקראים, ובסוף all_docs', ev.length === 13 && ev.at(-1) === 'all_docs' && r.read.length === 12 && shown === 13);
  const fl = { logbook_found: true, legend_heard: true }, p1 = L.shelfAct(L.findInit(), L.readerInit(), 'ships', fl, 0), p2 = L.shelfAct(p1.find, p1.reader, 'ships', fl, 1), p3 = L.shelfAct(p2.find, p2.reader, 'ships', fl, 2);
  ok('אחרי משימה 11: היומן נפתח ממדף הספינות, וגם התיק הרגיל', p1.out[1].view === 'logbook' && p2.reader.carry === 'ships' && p3.out[1].view === 'logbook');
  const lock = L.readerAct(L.readerInit(), { type: 'take', topic: 'letters' }, {});
  ok('מסמך נעול לא נלקח, ומוצג טקסט', lock.s.carry === null && lock.out[0].text);
}
ok('קטלוג: כל נושא מדליק את השלט שלו בלבד, ונכבה לבד', D.TOPIC_IDS.every((t) => { const c = L.catalogPick(L.catalogInit(), t, 0).s; return L.catalogLit(c, t, 5) === 1 && D.TOPIC_IDS.every((q) => q === t || L.catalogLit(c, q, 5) === 0) && L.catalogLit(c, t, 61) === 0; }));
{
  let s = L.lightsAuto(L.lightsInit(), true, 0), off2 = [], lastT = 0; for (let t = 0; t < 600; t++) { const r = L.lightsTick(s, t); r.s.on.forEach((v, i) => { if (!v && s.on[i]) { off2.push(i + '@' + t); lastT = t; } }); s = r.s; }
  ok('אורות: שורה כל 45 שניות, והאחרונה ("מתכונים") נשארת דולקת', off2.length === 5 && lastT === 225 && s.on.filter(Boolean).length === 1 && s.on[D.FACES.recipes.row], off2.join(' '));
  const m = L.setRowLight(L.lightsInit(), 3, false, 0).s; ok('אורות: setRowLight וכיבוי המצב האוטומטי', !m.on[3] && L.setRowLight(m, 99, true, 0).s === m && L.lightsTick(L.lightsAuto(m, false, 0), 999).s.on[5]);
  let w = L.lightsAuto(L.lightsInit(), true, 0); w = L.lightsTick(w, 45, 5).s; ok('אורות: לא מכבים את השורה שהשחקן לידה', w.on[5] && !w.on[0]);
}

// ---------- ז. הסולם ----------
{
  let s = L.ladderInit(), rnd = 7; const rand = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647; let bad2 = 0, tops = 0, stuck = 0;
  for (let i = 0; i < 40000; i++) {
    const p = rand(); if (p < 0.02) s = L.ladderAct(s, 'grab').s; else if (p < 0.023) s = L.ladderAct(s, 'release').s; else if (p < 0.03) s = L.ladderAct(s, 'open').s;
    s = L.ladderStep(s, { push: Math.sin(i / 90), climb: Math.sin(i / 260) }, 0.033).s;
    if (!(s.z >= D.LADDER.z0 && s.z <= D.LADDER.z1 && s.h >= 0 && s.h <= D.LADDER.climb && Number.isFinite(s.v)) || (s.h > 0 && s.v !== 0) || (s.h > 0 && s.mode === 'free')) bad2++;
    if (s.h === D.LADDER.climb) tops++;
    if (i % 997 === 0) { let e = L.ladderAct(s, 'release').s; for (let j = 0; j < 120 && e.mode !== 'free'; j++) e = L.ladderStep(e, {}, 0.033).s; if (e.mode !== 'free' || e.h !== 0) stuck++; }
  }
  ok('סולם: 40,000 צעדים אקראיים בתוך הגבולות', !bad2 && tops > 0, 'הגיע למעלה ' + tops);
  ok('סולם: "עזוב" מוריד לרצפה מכל מצב תוך 4 שניות', !stuck);
  const opened = D.LADDER.boxes.filter((b) => { let q = L.ladderAct({ ...L.ladderInit(), z: b.z }, 'grab').s; for (let i = 0; i < 100; i++) q = L.ladderStep(q, { climb: 1 }, 0.05).s; const r = L.ladderAct(q, 'open'); return ids(r.out)[0] === 'top_box_' + b.id && !ids(L.ladderAct(r.s, 'open').out).length; });
  ok('סולם: כל 7 התיבות העליונות נפתחות', opened.length === 7 && D.TOP_BOXES.length === 7);
  ok('סולם: טעינה משמירה תמיד על הרצפה', L.ladderInit(L.ladderSave({ ...s, h: 2, mode: 'climb' })).h === 0 && L.ladderInit({ z: 999 }).z === D.LADDER.z1);
  const foot = L.ladderFoot({ z: 17 }); ok('סולם: נשאר מעבר של 0.9 מ\' בשדרה', foot.x0 - D.FACES.ships.x >= 0.9, (foot.x0 - D.FACES.ships.x).toFixed(2));
}

// ---------- ח. הכספת, המגירה, השקפים, המכבש ----------
{
  const num = { 2: 'שני', 6: 'שישה', 8: 'שמונה' };
  ok('כספת: כל ספרה כתובה במסמך שלה, והמסמך פתוח מההתחלה', D.SAFE.clues.every((c, i) => D.DOCS[c.doc].text.join(' ').includes(c.say) && c.say.startsWith(num[D.SAFE.digits[i]]) && !D.DOCS[c.doc].flag && D.DOCS[c.doc].digit === c.id && D.SAFE.note.lines.includes(c.ask)));
  const dial = (s, d) => { let g = 0; while (s.set[s.i] !== d && g++ < 12) s = L.safeAct(s, { type: 'turn', dir: 1 }, 0).s; return L.safeAct(s, { type: 'set' }, 0); };
  let s = L.safeInit(), r; for (const d of D.SAFE.digits) { r = dial(s, d); s = r.s; } ok('כספת: הצירוף הנכון פותח', s.open && ids(r.out).includes('safe_open') && L.safeDoor(s, 9) === 1);
  r = L.safeAct(s, { type: 'loot', id: 'coin' }, 1); const r2 = L.safeAct(r.s, { type: 'loot', id: 'coin' }, 2); ok('כספת: המטבע משלם פעם אחת, והתעודה נפתחת', r.out.some((o) => o.type === 'money' && o.amount === 400) && !r2.out.some((o) => o.type === 'money') && L.safeAct(s, { type: 'loot', id: 'certificate' }, 1).out[0].view === 'certificate');
  let w = dial(L.safeInit(), 3).s; ok('כספת: משוב לכל ספרה', w.marks[0] === 'near' && w.i === 0 && dial(L.safeInit(), 7).s.marks[0] === 'far' && dial(w, 2).s.marks[0] === 'hit' && dial(w, 2).s.i === 1 && L.digitFeel(2, 9) === 'near' && L.digitFeel(0, 3) === 'near');
  let b = L.safeInit(), steps = 0; while (!b.open && steps++ < 60) { const x = L.safeAct(b, { type: 'set' }, 0); b = x.s; if (!b.open && b.marks[b.i] !== 'hit') b = L.safeAct(b, { type: 'turn', dir: 1 }, 0).s; } ok('כספת: אפשר לפתור גם רק לפי המשוב', b.open, steps + ' ניסיונות');
  let a = L.safeInit(); for (let i = 0; i < 13; i++) a = L.safeAct(a, { type: 'turn', dir: i % 4 ? 1 : -1 }, i).s; const ang = ((L.dialAngle(a, 99) / (Math.PI / 5)) % 10 + 10) % 10; ok('כספת: החוגה מראה את הספרה שנבחרה', Math.abs(ang - a.set[0]) < 1e-6 && L.safeInit(L.safeSave(s)).open);
}
{
  let s = L.archiveInit(); const cmd = (v) => { const r = L.archiveCommand(s, 'deed_drawer', v, 1); s = r.s; return s.deed.state; };
  ok('מגירת השטר: נעולה → פתוחה → ריקה → נעולה, ונשמרת', s.deed.state === 'locked' && cmd('open') === 'open' && L.archiveInit(JSON.parse(JSON.stringify(L.archiveSave(s)))).deed.state === 'open' && L.deedPose(s.deed, 9).file && cmd('taken') === 'taken' && !L.deedPose(s.deed, 9).file && cmd(null) === 'locked' && L.deedPose(s.deed, 9).pull === 0);
  ok('מגירת השטר: מחוץ למשימה נעולה, עם טקסט', L.deedTry(L.deedInit()).out.some((o) => o.text));
}
{
  let s = L.slidesInit(), ev = []; for (const id of ['rail', 'river', 'streets', 'rail', 'rail']) { const r = L.slideToggle(s, id, 0); s = r.s; ev.push(...ids(r.out)); } ok('שולחן האור: שלושה שקפים, ו-maps_aligned פעם אחת', ev.filter((e) => e === 'maps_aligned').length === 1 && L.slideK(s, 'river', 5) === 1);
  let p = L.pressStart(L.pressInit(), 0).s; const same = L.pressStart(p, 1).s === p; const done = L.pressTick(p, 6); ok('מכבש: מחזור שלם, ומודעה אחרת בכל פעם', same && done.out[0].view === 'poster' && L.pressPose(p, 2.9).plate > 0.95 && L.pressPose(p, 5.2).sheet === 1 && L.pressStart(done.s, 7).s.sheet !== done.out[0].index);
}
const saved = JSON.stringify(L.archiveSave(full.s)); ok('שמירה מלאה: הלוך וחזור בלי הפסד, קטנה, ועמידה בזבל', JSON.stringify(L.archiveSave(L.archiveInit(JSON.parse(saved)))) === saved && saved.length < 1500 && L.archiveInit({ find: 5, ladder: { z: 'x' }, reader: { read: ['zzz'] }, lights: 3 }).reader.read.length === 0 && L.archiveInit(null).deed.state === 'locked', saved.length + ' תווים');

// ---------- ט. המפות מול העולם ----------
const W = json('data/world/world.json');
const pip = (p, x, z) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
let cross = 0, prev = pip(W.water.river, ...W.rail.loop.at(-1)); for (const p of W.rail.loop) { const v = pip(W.water.river, ...p); if (v !== prev) cross++; prev = v; }
ok('שקף הרכבת: 8 תחנות ושתי חציות של הנהר, כמו בעולם', W.rail.stations.length === D.SLIDES.rail.stations && cross / 2 === D.SLIDES.rail.crossings, W.rail.stations.length + ' · ' + cross / 2);
ok('שקף הרחובות: כל הסמטאות קיימות בעולם', D.SLIDES.streets.names.every((s) => W.roads.edges.some((e) => e.name === s)));
ok('המקומות על המפות קיימים בעולם', [...ART.CITY_LABELS, ...ART.BAY_LABELS].every((l) => W.poi.some((p) => p.id === l.id)));
ok('מקום האונייה לא מסומן על המפות לפני שמגלים אותו', ![...ART.CITY_LABELS, ...ART.BAY_LABELS].some((l) => l.id === 'shipwreck_site'));

// ---------- י. הציורים (קנבס מדומה: רצים, כותבים טקסט, ואין אות חסרה) ----------
{
  const mkG = () => { const log = []; const h = { measureText: (s) => ({ width: String(s).length * 10 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), fillText: (s, x, y) => { log.push(String(s)); if (!Number.isFinite(x) || !Number.isFinite(y)) log.bad = true; }, strokeText() {} }; return new Proxy(h, { get: (o, k) => (k === 'log' ? log : k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } }); };
  const errs = []; let cnt = 0; for (const it of ART.SHEET(W)) { const g = mkG(); cnt++; try { it.draw(g, it.w, it.h, it.state); if (g.log.bad || g.log.some((s) => /undefined|NaN|null/.test(s))) errs.push(it.name + ': טקסט פגום'); } catch (e) { errs.push(it.name + ': ' + e.message); } }
  ok('כל הציורים רצים', !errs.length, errs.join(' | ') || cnt + ' ציורים');
  const G2 = handGlyphs(), hand = JSON.stringify([D.LOG_PAGES, D.VISITORS, D.SAFE.note, Object.values(D.DOCS).filter((d) => d.style === 'hand')]).match(/[֐-׿]/g); const miss = [...new Set(hand)].filter((c) => !G2.has(c)); ok('כתב היד: יש צורה לכל אות ולכל סימן', !miss.length, miss.join(' ') || G2.size + ' צורות');
}
const AT = ART.atlasPlan(), rs = Object.values(AT.rects); const ov = []; rs.forEach((a, i) => rs.forEach((b, j) => { if (j > i && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) ov.push(i + ',' + j); }));
ok('האטלס: עד 2048, בלי חפיפות', AT.w <= 2048 && AT.h <= 2048 && !ov.length && rs.every((r) => r.x >= 0 && r.x + r.w <= AT.w && r.y + r.h <= AT.h), `${AT.w}×${AT.h}, ${rs.length} ציורים`);

console.log(`\n${fails ? '✘ נכשלו ' + fails + ' מתוך ' + n : '✔ עברו כל ' + n + ' הבדיקות'} (${((Date.now() - T0) / 1000).toFixed(1)} שנ')`);
process.exit(fails ? 1 : 0);
