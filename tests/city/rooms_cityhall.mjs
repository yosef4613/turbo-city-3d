#!/usr/bin/env node
// העירייה מבפנים (מכונה 63) — בדיקה מהירה בלי דפדפן: התוכנית, ההליכה בשתי קומות, התור, המועצה, ראש העיר, הפקודות, הטקסטים, דגם העיר וציורים.
//   node tests/city/rooms_cityhall.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeWorldPart } from '../../src/shared/worldload.js';
const DIR = '../../src/systems/city/rooms/';
const D = await import(DIR + 'cityhall_data.js'), T = await import(DIR + 'cityhall_text.js'), L = await import(DIR + 'cityhall_logic.js'), ART = await import(DIR + 'cityhall_art.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf-8'));
let pass = 0, fail = 0;
const ok = (name, cond, info = '') => { const good = Array.isArray(cond) ? !cond.length : !!cond; if (good) pass++; else fail++; console.log(`${good ? '✓' : '✗'} ${name}${Array.isArray(cond) && cond.length ? ' — ' + cond.slice(0, 8).join(' | ') : info !== '' ? ' — ' + info : ''}`); };
const EPS = 0.021, T0 = Date.now();
const dup = (a) => a.filter((x, i) => a.indexOf(x) !== i);

/* ============ 1) התוכנית ============ */
const room = (id) => D.ROOMS.find((r) => r.id === id), item = (id) => D.ITEMS.find((i) => i.id === id);
const corners = (i) => { const c = Math.cos(i.ry), s = Math.sin(i.ry), w = i.w / 2, d = i.d / 2; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [i.x + x * c + z * s, i.z - x * s + z * c]); };
const sat = (P, Q, tol = 0.01) => { for (const S of [P, Q]) for (let i = 0; i < 4; i++) { const a = S[i], b = S[(i + 1) % 4], n = [b[1] - a[1], a[0] - b[0]], l = Math.hypot(...n), pr = (X) => X.map(([x, z]) => (x * n[0] + z * n[1]) / l), p = pr(P), q = pr(Q); if (Math.min(Math.max(...p), Math.max(...q)) - Math.max(Math.min(...p), Math.min(...q)) < tol) return false; } return true; };
const far = (x, z, Q) => { let ins = true, m = 1e9; for (let i = 0; i < 4; i++) { const a = Q[i], b = Q[(i + 1) % 4], ex = b[0] - a[0], ez = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez))); m = Math.min(m, Math.hypot(x - a[0] - ex * k, z - a[1] - ez * k)); if (ex * (z - a[1]) - ez * (x - a[0]) < 0) ins = false; } return ins ? 0 : m; };
const solid = D.ITEMS.filter((i) => !i.flat && !i.on && !i.wall && !i.hang);
ok('מזהים ייחודיים (חדרים, פתחים, חפצים, אנשים, פעולות)', [...dup(D.ROOMS.map((r) => r.id)), ...dup(D.OPENINGS.map((r) => r.id)), ...dup(D.ITEMS.map((r) => r.id)), ...dup(D.PEOPLE.map((r) => r.id)), ...dup(D.ACTIONS.map((r) => r.id))], `${D.ROOMS.length} חדרים · ${D.ITEMS.length} חפצים`);
ok('אין חפץ מחוץ לחדר שלו או גבוה מהתקרה', D.ITEMS.filter((i) => { const r = room(i.room); return !r || corners(i).some(([x, z]) => x < r.x0 - EPS || x > r.x1 + EPS || z < r.z0 - EPS || z > r.z1 + EPS) || (i.y || 0) < 0 || (i.y || 0) + i.h > r.h + EPS; }).map((i) => i.id));
const clash = []; for (const r of D.ROOMS) { const S = solid.filter((i) => i.room === r.id); S.forEach((a, k) => S.slice(k + 1).forEach((b) => { if (sat(corners(a), corners(b))) clash.push(a.id + '×' + b.id); })); }
ok('אין רהיטים שנכנסים זה בזה', clash);
ok('מה שמונח על רהיט באמת מונח עליו', D.ITEMS.filter((i) => i.on).filter((i) => { const b = item(i.on); return !b || Math.abs(i.y - (b.y || 0) - b.h) > 0.02 || corners(i).some(([x, z]) => far(x, z, corners(b)) > 0.03); }).map((i) => i.id));
const onIt = D.ITEMS.filter((i) => i.on);
ok('חפצים על שולחן לא עולים זה על זה', onIt.flatMap((a, k) => onIt.slice(k + 1).filter((b) => b.on === a.on && sat(corners(a), corners(b))).map((b) => a.id + '×' + b.id)));
const spans = (o) => [o.c - o.w / 2, o.c + o.w / 2];
ok('כל פתח בקיר שבין שני החדרים שלו, באותה קומה', D.OPENINGS.filter((o) => [o.a, o.b].some((id) => { if (id === 'street') return false; const r = room(id), [a, b] = spans(o), z = o.n === 'z', lo = z ? r.x0 : r.z0, hi = z ? r.x1 : r.z1, e = z ? [r.z0, r.z1] : [r.x0, r.x1]; return Math.abs(r.y - o.y) > EPS || a < lo - EPS || b > hi + EPS || !e.some((v) => o.at.some((q) => Math.abs(q - v) < EPS)) || o.y1 > r.h; })).map((o) => o.id));
const doorBox = (o) => { const [a, b] = spans(o), m = [o.at[0] - 0.9, o.at[1] + 0.9]; return o.n === 'z' ? [[a, m[0]], [b, m[0]], [b, m[1]], [a, m[1]]] : [[m[0], a], [m[1], a], [m[1], b], [m[0], b]]; };
ok('שום רהיט לא חוסם דלת (0.9 מ\' מכל צד)', D.OPENINGS.flatMap((o) => solid.filter((i) => [o.a, o.b].includes(i.room) && sat(corners(i), doorBox(o))).map((i) => i.id + '→' + o.id)));
const wallOf = (i) => { const r = room(i.room), f = [Math.round(Math.sin(i.ry)), Math.round(Math.cos(i.ry))]; return f[0] > 0 ? ['x', r.x0] : f[0] < 0 ? ['x', r.x1] : f[1] > 0 ? ['z', r.z0] : ['z', r.z1]; };
const hung = D.ITEMS.filter((i) => i.wall);
ok('מה שתלוי צמוד לקיר ופונה אל החדר', hung.filter((i) => { const [ax, v] = wallOf(i); return Math.abs((ax === 'x' ? i.x : i.z) - v) > 0.13; }).map((i) => i.id));
const flatRect = (i) => { const [ax, v] = wallOf(i), c = ax === 'x' ? i.z : i.x; return { ax, v, a: c - i.w / 2, b: c + i.w / 2, y0: i.y, y1: i.y + i.h }; };
const cross = (p, q) => p.ax === q.ax && Math.abs(p.v - q.v) < 0.3 && Math.min(p.b, q.b) - Math.max(p.a, q.a) > 0.01 && Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) > 0.01;
const badWall = []; hung.forEach((a, k) => { hung.slice(k + 1).forEach((b) => { if (a.room === b.room && cross(flatRect(a), flatRect(b))) badWall.push(a.id + '×' + b.id); }); for (const o of D.OPENINGS) if ([o.a, o.b].includes(a.room)) { const [p, q] = spans(o), v = o.at.find((x) => Math.abs(x - flatRect(a).v) < EPS); if (v !== undefined && cross(flatRect(a), { ax: o.n, v, a: p, b: q, y0: 0, y1: o.y1 })) badWall.push(a.id + '×' + o.id); } });
ok('שלטים ומסגרות לא עולים זה על זה ולא על דלת', badWall);

/* ============ 2) הליכה בשתי קומות ============ */
const G = 0.15, R = 0.45;
const free = (x, z, y, r = R) => { // עיגול ברדיוס 0.45 (מעבר ברוחב 0.9): יש רצפה מסביב ואין רהיט
  const g = L.groundAt(x, z, y); if (g === null) return null;
  for (let a = 0; a < 12; a++) if (L.groundAt(x + Math.cos(a * Math.PI / 6) * r * 0.97, z + Math.sin(a * Math.PI / 6) * r * 0.97, g) === null) return null;
  for (const i of solid) { if (Math.abs(room(i.room).y - g) > 1.2) continue; if (Math.hypot(i.x - x, i.z - z) < 6 && far(x, z, corners(i)) < r - 0.01) return null; }
  return g;
};
const key = (i, k, y) => i + ',' + k + ',' + (y > 2.1 ? 1 : 0), seen = new Map(), stack = [[0, Math.round(1.65 / G), 0]];
seen.set(key(...stack[0]), 0);
while (stack.length) { const [i, k, y] = stack.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const g = free((i + a) * G, (k + b) * G, y); if (g === null) continue; const K = key(i + a, k + b, g); if (!seen.has(K)) { seen.set(K, g); stack.push([i + a, k + b, g]); } } }
const reach = (x, z, y) => { for (let di = -2; di <= 2; di++) for (let dk = -2; dk <= 2; dk++) { const i = Math.round(x / G) + di, k = Math.round(z / G) + dk, g = seen.get(key(i, k, y)); if (g !== undefined && Math.abs(g - y) < 0.05 && Math.hypot(i * G - x, k * G - z) < 0.3) return true; } return false; };
ok('מהכניסה מגיעים לכל פעולה במסלול ברוחב 0.9 מ\'', D.ACTIONS.filter((a) => !reach(a.at.x, a.at.z, room(a.room).y)).map((a) => a.id), D.ACTIONS.length + ' פעולות');
ok('…ולכל עוגן', Object.entries(D.ANCHORS).filter(([, a]) => !reach(a.x, a.z, a.y)).map(([k]) => k), Object.keys(D.ANCHORS).length + ' עוגנים');
ok('…ולכל חדר', D.ROOMS.filter((r) => ![...seen].some(([k, g]) => { const [i, j] = k.split(',').map(Number); return Math.abs(g - r.y) < 0.05 && i * G > r.x0 && i * G < r.x1 && j * G > r.z0 && j * G < r.z1; })).map((r) => r.id));
ok('כל העוגנים שביקשה מכונת הסיפור קיימים', ['hall_door', 'info_desk', 'council_door', 'council_table', 'council_mayor', 'council_gideon', 'council_alon', 'council_yosef', 'council_seats', 'mayor_desk', 'city_model'].filter((k) => !D.ANCHORS[k]));
ok('עוגנים ופעולות בתוך החדר שלהם, והחפץ של הפעולה קיים', [...D.ACTIONS.filter((a) => !item(a.item)).map((a) => a.id), ...[...D.ACTIONS.map((a) => ({ id: a.id, room: a.room, ...a.at })), ...Object.entries(D.ANCHORS).map(([id, a]) => ({ ...a, id }))].filter((a) => { const r = room(a.room); return !r || a.x < r.x0 || a.x > r.x1 || a.z < r.z0 || a.z > r.z1; }).map((a) => a.id)]);
const walkLine = (P, y) => { const ys = [y]; for (let i = 1; i < P.length; i++) { const m = Math.ceil(Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) / 0.1); for (let j = 1; j <= m; j++) { const g = free(P[i - 1][0] + (P[i][0] - P[i - 1][0]) * j / m, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * j / m, y); if (g === null || Math.abs(g - y) > 0.2) return { fail: P[i], y, g }; y = g; ys.push(y); } } return { y, ys }; };
const route = [[0, 1.6], [0, 8.4], [0, 17.6], [0, 23.2], [0, 33.6]];
const up = walkLine(route, 0), down = walkLine([...route].reverse(), D.UP);
ok('עלייה מהדלת אל שולחן החתימה: רצופה, מגיעים ל-4.2', !up.fail && up.y === D.UP && up.ys.every((v, i, a) => !i || v >= a[i - 1] - 1e-9), JSON.stringify(up.fail || up.y));
ok('ירידה חזרה: רצופה, מגיעים ל-0', !down.fail && down.y === 0 && down.ys.every((v, i, a) => !i || v <= a[i - 1] + 1e-9), JSON.stringify(down.fail || down.y));
const d1 = D.ANCHORS.council_door, tb = item('sign_table'), line = walkLine([[d1.x, d1.z], [D.ANCHORS.council_table.x, D.ANCHORS.council_table.z]], D.UP);
ok('מדלת המועצה אל השולחן: קו ישר ופנוי, כ-12 מ\'', !line.fail && Math.abs(tb.z - d1.z - 12) < 0.8, (tb.z - d1.z).toFixed(1) + ' מ\'');
const cross1 = (a, b, y) => { let g = y; for (let k = 0; k <= 60; k++) { const n = L.groundAt(a[0] + (b[0] - a[0]) * k / 60, a[1] + (b[1] - a[1]) * k / 60, g); if (n === null) return false; g = n; } return true; };
ok('את המעקה לא עוברים: מצדי המדרגות, מלמטה ומלמעלה, ומקצה היציע', !cross1([4, 13], [0, 13], 0) && !cross1([-4, 13], [0, 13], 0) && !cross1([0, 13], [4, 13], L.stairY(13)) && !cross1([6, 18], [6, 16], D.UP) && !cross1([-6, 18], [-6, 16], D.UP));
ok('מתחת למדרגות אין מעבר, ומעל ריק אין רצפה', !cross1([0, 19], [0, 14], 0) && L.groundAt(0, 5, D.UP) === null && L.groundAt(20, 5, D.UP) === null && L.groundAt(12.2, 14, 0) === null && L.groundAt(-30, 5, 0) === null);
ok('מדרגה נוחה', D.STAIR.rise <= 0.18 && D.STAIR.tread >= 0.3, `${D.STAIR.steps} מדרגות ${D.STAIR.rise.toFixed(3)}×${D.STAIR.tread.toFixed(3)}`);

/* ============ 3) אנשים ============ */
const spots = D.PEOPLE.flatMap((p) => (p.spots || [p]).map((s) => ({ ...p, seat: p.spots ? s.seat : p.seat, x: s.x, z: s.z })));
ok('אף אדם לא עומד בתוך רהיט, ומי שיושב — ליד הכיסא', spots.filter((p) => (p.seat ? far(p.x, p.z, corners(item(p.seat))) > 0.05 : solid.some((i) => i.room === p.room && far(p.x, p.z, corners(i)) < 0.2))).map((p) => p.id));
ok('אנשים לא עומדים איפה שהשחקן עומד', spots.flatMap((p) => D.ACTIONS.filter((a) => a.room === p.room && Math.hypot(a.at.x - p.x, a.at.z - p.z) < 0.7).map((a) => p.id + '×' + a.id)));
const st0 = L.stateNew();
const most = D.ROOMS.map((r) => { let m = 0; for (let t = 0; t < 130; t += 3) m = Math.max(m, L.peopleAt(st0, t, { room: r.id }).length); return [r.id, m]; });
ok('עד 8 דמויות יחד, ובכל חדר מישהו', most.every(([, m]) => m >= 1 && m <= 8), most.map((x) => x.join(':')).join(' '));
ok('גברים, בחורים וילדים בלבד', D.PEOPLE.filter((p) => !(p.char === 'mayor' || ['man', 'boy', 'bachur', 'old'].includes(p.look))).map((p) => p.id));
ok('לכל אדם יש מה לעשות ומה לומר', D.PEOPLE.filter((p) => p.char !== 'mayor' && !(p.does && (T.PEOPLE_LINES[p.id] || p.member))).map((p) => p.id));
const who = (st, opt) => L.peopleAt(st, 0, opt).map((p) => p.id);
ok('ראש העיר: מוסתר בפקודה, בזמן החתימה ובמשימות 26, 29, 30', who(st0, { room: 'office' }).includes('mayor') && !who(L.command(st0, 'mayor_hidden', true), { room: 'office' }).includes('mayor') && !who(L.command(st0, 'signing', 'ready'), { room: 'office' }).length && ['m26', 'm29', 'm30'].every((m) => !who(st0, { room: 'office', activeId: m }).includes('mayor')));
ok('staff_hidden מסתיר את כל הצוות', who(L.command(st0, 'staff_hidden', true), { room: 'council' }).length === 0 && !who(L.command(st0, 'staff_hidden', true), { room: 'hall' }).includes('info'));

/* ============ 4) פקודות, שולחן החתימה, שמירה ============ */
const put = L.command(st0, 'deed_placed', true);
ok('deed_placed שולח אירוע פעם אחת', L.commandEvents(st0, put).join() === 'deed_placed' && !L.commandEvents(put, L.command(put, 'deed_placed', true)).length);
ok('פקודה לא תקינה לא משנה דבר', L.command(st0, 'signing', 'x') === st0 && L.command(st0, 'deed_placed', 1) === st0 && L.command(st0, 'foo', 1) === st0);
const desk = (flags, ...cmds) => L.deskView(cmds.reduce((s, [i, v]) => L.command(s, i, v), st0), flags);
const eq = (a, contract, pen, deed) => a.contract === contract && a.pen === pen && a.deed === deed;
const SALE = { half_map_2: true }, SAVED = { half_map_2: true, island_saved: true };
ok('לפני שהמכירה ידועה: תיק סגור ועט', eq(desk({}), 'folder', 'table', null));
ok('אחרי m24: החוזה פתוח; בטקס העט עולה ויורד', eq(desk(SALE), 'open', 'table', null) && eq(desk(SALE, ['signing', 'pen_up']), 'open', 'hand', null) && eq(desk(SALE, ['signing', 'pen_down']), 'open', 'table', null) && eq(desk(SALE, ['deed_placed', true]), 'open', 'table', 'table') && eq(desk(SALE, ['signing', 'cancelled']), 'torn', 'table', null));
ok('אחרי island_saved: השטר על הקיר, השולחן פנוי', eq(desk(SAVED), null, null, 'wall') && eq(desk(SAVED, ['deed_placed', true]), null, null, 'wall'));
const shown = (flags) => D.ITEMS.filter((i) => i.show).filter((i) => L.visible(i, st0, flags)).map((i) => i.id).join(' ');
ok('החפצים המותנים', shown({}) === 'contract gold_pen' && shown(SAVED) === 'deed_frame torn_frame', shown({}) + ' / ' + shown(SAVED));
const full = L.command(L.command(L.command(put, 'signing', 'ready'), 'mayor_hidden', true), 'staff_hidden', true);
ok('יציאה מאפסת את כל הפקודות', JSON.stringify(L.leave(full).ext) === JSON.stringify(L.stateNew().ext));

/* ============ 5) תור, שירותים, מועצה, ראש העיר ============ */
const waits = [...Array(60).keys()].map((n) => L.waitFor(n + 40));
ok('ההמתנה 8–20 שניות', Math.min(...waits) >= 8 && Math.max(...waits) <= 20, Math.min(...waits) + '–' + Math.max(...waits));
let st = L.stateNew(), t = 100; const bad = [];
for (const s of T.SERVICES) {
  const a = L.takeTicket(st, s.id, t); st = a.st;
  if (!a.ok || L.takeTicket(st, s.id, t).why !== 'has') bad.push(s.id + ':take');
  if (L.serve(st, s.counter, t + 1).why !== 'early' || L.serve(st, (s.counter % 4) + 1, t + 25).why !== 'wrong') bad.push(s.id + ':early/wrong');
  const nows = [0, 0.34, 0.67, 1].map((k) => L.queueView(st, t + st.ticket.wait * k).now);
  if (!(nows[3] === st.ticket.n && nows.every((v, i) => !i || v > nows[i - 1])) || !L.queueView(st, t + st.ticket.wait).ready) bad.push(s.id + ':board ' + nows);
  t += st.ticket.wait; const r = L.serve(st, s.counter, t, { choice: T.BIZ_NAMES[1] });
  if (!r.ok || !r.text || /[{}]|undefined/.test(r.text)) bad.push(s.id + ':serve ' + r.why);
  st = r.st;
}
ok('4 דלפקים: מספר, לוח שמתקדם, שירות', bad);
ok('שם העסק, המפה והאישור נשמרים', st.save.bizName === T.BIZ_NAMES[1] && st.save.map && st.save.permit && st.save.lost === 1 && L.serve(st, 1, t).why === 'noTicket');
ok('רישום שם בלי לבחור לא מבזבז את המספר', (() => { const a = L.takeTicket(L.stateNew(), 'biz', 0).st, r = L.serve(a, 2, 30); return r.why === 'choose' && r.st.ticket && r.options.length >= 3; })());
ok('7 חברי מועצה, 7 הצעות, ולכל אחד נימוק לכל הצעה', T.MEMBERS.length === 7 && T.PROPOSALS.length >= 6 && T.PROPOSALS.every((p) => T.MEMBERS.every((m) => p.votes[m.id] && [p.votes[m.id].why].flat().every((w) => w && w.length > 8))));
ok('בכל הצעה הקול שלכם מכריע', T.PROPOSALS.filter((p) => !(L.tally(p.id, 'yes').passed && !L.tally(p.id, 'no').passed && L.tally(p.id, 'yes').yes.length === 4)).map((p) => p.id));
for (const [i, p] of T.PROPOSALS.entries()) st = L.vote(st, p.id, i % 2 ? 'no' : 'yes', 3).st;
ok('התוצאות בלוח, ואי אפשר להצביע פעמיים', L.boardRows(st).length === T.PROPOSALS.length && L.vote(st, 'speech', 'no').why === 'already' && !L.openProposals(st).length);
ok('שאלות לראש העיר: 6 לפחות בכל שלב בסיפור', [{}, { legend_heard: true }, SALE, SAVED, { ...SAVED, festival_open: true, story_complete: true }].every((f) => L.mayorQuestions(f).length >= 6));
const talkBad = []; for (const flags of [{}, SALE, SAVED]) for (const q of L.mayorQuestions(flags)) { let s = L.mayorAsk(st, q.id, flags).st, n = 0; const of = L.mayorView(s).of; while (L.mayorView(s) && n < 9) { n++; s = L.mayorNext(s); } if (n !== of || of < 2) talkBad.push(q.id); if (L.mayorExit(L.mayorAsk(st, q.id, flags).st).talk) talkBad.push(q.id + ':exit'); }
ok('כל תשובה בכמה חלקים, ואפשר לצאת באמצע', talkBad);
st = L.signGuest(st).st;
ok('ספר האורחים: חותמים פעם אחת', !L.signGuest(st).ok && L.guestEntries(st).length === T.GUEST_BOOK.entries.length + 1);
const round = L.load(JSON.parse(JSON.stringify(L.save(st))));
ok('שמירה וטעינה', JSON.stringify(L.save(round)) === JSON.stringify(L.save(st)));
ok('טעינה של זבל לא נופלת', JSON.stringify(L.save(L.load({ nTicket: 'x', votes: { speech: { choice: 'maybe' } }, bizName: 'אחר', asked: ['zz'] }))) === JSON.stringify(L.save(L.stateNew())) && !!L.load(null).save);

/* ============ 6) טקסטים והסיפור ============ */
const empty = []; const scan = (o, p) => { if (typeof o === 'string') { if (!o.trim() || /undefined|NaN|\bTODO\b/.test(o)) empty.push(p); } else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) scan(v, p + '.' + k); };
scan({ ...T }, 'T'); scan(D.ACTIONS, 'A'); scan(D.PEOPLE, 'P'); ok('אין טקסט ריק', empty);
const ch = [1, 2, 3, 4, 5, 6].map((i) => J(`data/story/missions_ch${i}.json`)), story = JSON.stringify(ch);
const lineOf = (id) => { let r = null; JSON.stringify(ch, (k, v) => { if (v && v.id === id) r = v.text; return v; }); return r; };
ok('נוסח השטר כמו בשורה m25.04', lineOf('m25.04').includes(`"${T.DEED.text}"`) && T.DEED.text.includes(T.DEED.sign.split(' ')[0]));
ok('כל דגל קיים במשימות', Object.values(T.FLAGS).filter((f) => !story.includes(`"flag":"${f}"`)));
// מה שגלוי בשלב נתון: טקסטים בלי דגל, ועוד מה שהדגלים של השלב פותחים
const pick = (list, f) => [...list].reverse().find((v) => !v.need || f[v.need]);
const open = (f) => JSON.stringify([T.PEOPLE_LINES, T.SERVICES, T.PLACE_NOTES, T.PROPOSALS, T.GUEST_BOOK, T.SIGNS, T.SPEECH, T.HISTORY.map((h) => pick(h.versions, f)), pick(T.EVENTS.versions, f), L.mayorQuestions(f).map((q) => [q.q, L.versionFor(q, f)])]);
ok('לפני m24 אף טקסט לא מגלה מכירה, מלון או שטר', !/מלון|למכור|מכירה|יימכר|שטר|ברק השקעות/.test(open({ legend_heard: true }).replace(/מלון המפרש/g, '')));
ok('לפני m10 לא מסופר שהמגדלור כבה בסערה', !/סערה|הנשר״/.test(open({})));
ok('לפני island_saved אין שטר, מירוץ או הדלקת המגדלור', !/שטר|מירוץ|יידלק|נדלק!/.test(open({ legend_heard: true, half_map_2: true })));
const all = JSON.stringify([T, D.PEOPLE, D.ACTIONS]);
ok('אין נשים ואין תוכן מחוץ לתחום', !/ריבי|חני|אסתי|מלכי|קולנוע|תאטרון|סרט|כדורגל|כדורסל|ליגה|אצטדיון|הופעה|כנסיי|מסגד|מיליוני שנ|אבולוצ/.test(all));
ok('שמות חברי המועצה לא מתנגשים בדמויות הסיפור', T.MEMBERS.filter((m) => J('data/story/characters.json').characters.some((c) => c.name === m.name)).map((m) => m.name));

/* ============ 7) דגם העיר ============ */
const world = J('data/world/world.json'); for (const p of world.parts) mergeWorldPart(world, J('data/world/' + p));
const t1 = Date.now(), m = L.cityModel(world), ms = Date.now() - t1;
ok('הדגם: עד 9,000 משולשים', m.triangles <= L.MODEL_BUDGET && m.positions.length === m.triangles * 9 && m.colors.length === m.triangles, `${m.triangles} משולשים, ${m.boxes} גושים, ${ms} מ״ש`);
ok('יש מים, חוף, כבישים ובניינים', ['water', 'coast', 'roads', 'buildings', 'island'].every((k) => m.counts[k] > 0), JSON.stringify(m.counts));
let out = 0, nan = 0, downFlat = 0; for (let i = 0; i < m.triangles; i++) { const p = m.positions.subarray(i * 9, i * 9 + 9); for (let k = 0; k < 9; k++) { if (!Number.isFinite(p[k])) nan++; else if (k % 3 !== 1 && Math.abs(p[k]) > 3.62) out++; } if (Math.abs(p[1] - p[4]) < 1e-6 && Math.abs(p[1] - p[7]) < 1e-6 && (p[5] - p[2]) * (p[6] - p[0]) - (p[3] - p[0]) * (p[8] - p[2]) < -1e-6) downFlat++; }
ok('הכול על השולחן, ומשטחים שטוחים פונים למעלה', !out && !nan && !downFlat, `${out} ${nan} ${downFlat}`);
ok('14 מקומות לבחירה לפחות, כולם poi אמיתי ובתוך הדגם', m.places.length >= 14 && m.places.every((p) => world.poi.some((q) => q.id === p.poi && q.name === p.name) && Math.abs(p.x) < 3.5 && Math.abs(p.z) < 3.5 && p.note), m.places.length);
const pl = (id) => m.places.find((p) => p.id === id);
ok('לצופה מהעוגן: צפון רחוק ומזרח מימין (‎-x)', pl('hills_lookout').z > pl('airport_terminal').z && pl('hills_lookout').x < pl('lighthouse').x);
let sm = L.stateNew(); sm = L.spinModel(sm, m, -1); const gt = L.gpsTarget(m, sm), poi = world.poi.find((p) => p.id === m.places[m.places.length - 1].id);
ok('סיבוב הדגם ויעד ל-GPS', gt.x === poi.x && gt.z === poi.z && gt.kind === 'user' && gt.label === poi.name && L.markPlace(sm, m).save.marked === poi.id);
ok('modelYaw מביא את המקום אל הצופה', m.places.every((p) => { const a = L.modelYaw(p), x = p.x * Math.cos(a) + p.z * Math.sin(a), z = -p.x * Math.sin(a) + p.z * Math.cos(a); return Math.abs(x) < 1e-6 && z <= 1e-6; }));

/* ============ 8) ציורים ============ */
const ctx = () => { const calls = [], grad = { addColorStop() {} }; return new Proxy({ calls }, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? (s) => ({ width: String(s).length * 7 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => grad : (...a) => { if (k === 'fillText') calls.push(a); }), set: (o, k, v) => { o[k] = v; return true; } }); };
const drawBad = []; for (const s of ART.SHEET({ model: m })) { const g = ctx(); try { s.draw(g, s.w, s.h, s.state); if (g.calls.some((c) => /undefined|NaN/.test(c[0]))) drawBad.push(s.name + ':text'); } catch (e) { drawBad.push(s.name + ':' + e.message); } }
ok('כל הציורים רצים', drawBad);
const at = ART.atlasPlan(), rs = Object.entries(at.rects);
ok('אטלס אחד עד 2048, בלי חפיפות', at.used <= 2048 && at.w === 2048 && rs.every(([, a], i) => a.x + a.w <= 2048 && rs.slice(i + 1).every(([, b]) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y)), `${rs.length} מלבנים, גובה ${at.used}`);
ok('לכל art בתוכנית יש ציור', D.ITEMS.filter((i) => i.art && typeof ART[i.art[0]] !== 'function').map((i) => i.id));

console.log(`\n${pass} עברו, ${fail} נכשלו · ${Date.now() - T0} מ״ש`);
process.exit(fail ? 1 : 0);
