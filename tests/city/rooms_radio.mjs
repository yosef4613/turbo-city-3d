#!/usr/bin/env node
// "קול טורבו" מבפנים (מכונה 63) — בדיקה מהירה בלי דפדפן: התוכנית (רהיטים, פתחים, מסלולי הליכה, מבטים), הטקסטים והחידון מול נתוני המשחק,
// הנורה "בשידור" (כולל מול kolturbo.js האמיתי), הפקודות של הסיפור, וכל הפעולות עד התוצאה. שימוש: node tests/city/rooms_radio.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = '../../src/systems/city/rooms/';
const D = await import(DIR + 'radio_data.js'), T = await import(DIR + 'radio_text.js'), L = await import(DIR + 'radio_logic.js'), A = await import(DIR + 'radio_art.js');
const { createKolTurbo } = await import('../../src/systems/audio/kolturbo.js');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf-8'), J = (f) => JSON.parse(read(f));
let pass = 0, fail = 0;
const ok = (name, bad, info = '') => { const b = Array.isArray(bad) ? bad.length : !bad; if (b) fail++; else pass++; console.log(`${b ? '✗' : '✓'} ${name}${Array.isArray(bad) && bad.length ? ' — ' + bad.slice(0, 6).join(' | ') : info ? ' — ' + info : ''}`); };
const EPS = 0.021;

/* ============ 1) התוכנית ============ */
const room = (id) => D.ROOMS.find((r) => r.id === id), item = (id) => D.ITEMS.find((i) => i.id === id);
const corners = (i, pad = 0) => { const c = Math.cos(i.ry), s = Math.sin(i.ry), w = i.w / 2 + pad, d = i.d / 2 + pad; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [i.x + x * c + z * s, i.z - x * s + z * c]); };
const sat = (P, Q, tol = 0.01) => { for (const S of [P, Q]) for (let i = 0; i < 4; i++) { const [a, b] = [S[i], S[(i + 1) % 4]], n = [b[1] - a[1], a[0] - b[0]], l = Math.hypot(...n), pr = (X) => X.map(([x, z]) => (x * n[0] + z * n[1]) / l), p = pr(P), q = pr(Q); if (Math.min(Math.max(...p), Math.max(...q)) - Math.max(Math.min(...p), Math.min(...q)) < tol) return false; } return true; };
const ids = (L2) => L2.filter((x, i) => L2.indexOf(x) !== i);
const solid = D.ITEMS.filter((i) => !i.flat && !i.on && !i.wall);
ok('מזהים ייחודיים (רהיטים, אנשים, פעולות, פתחים)', [...ids(D.ITEMS.map((i) => i.id)), ...ids(D.PEOPLE.map((i) => i.id)), ...ids(D.ACTIONS.map((i) => i.id)), ...ids(D.OPENINGS.map((i) => i.id))], `${D.ROOMS.length} חדרים · ${D.ITEMS.length} רהיטים וחפצים`);
ok('אין רהיט מחוץ לחדר שלו, ולא גבוה מהתקרה', D.ITEMS.filter((i) => { const r = room(i.room); return !r || corners(i).some(([x, z]) => x < r.x0 - EPS || x > r.x1 + EPS || z < r.z0 - EPS || z > r.z1 + EPS) || (i.y || 0) + i.h > r.h; }).map((i) => i.id));
const clash = []; for (const r of D.ROOMS) { const S = solid.filter((i) => i.room === r.id); S.forEach((a, k) => S.slice(k + 1).forEach((b) => { if (a.under !== b.id && b.under !== a.id && !(/^cab_/.test(a.id) && /^cab_/.test(b.id)) && sat(corners(a), corners(b))) clash.push(a.id + '×' + b.id); })); }
ok('אין רהיטים שנכנסים זה בזה', clash);
ok('כל חפץ שמונח על רהיט באמת מונח עליו', D.ITEMS.filter((i) => i.on).filter((i) => { const b = item(i.on); if (!b || Math.abs((i.y || 0) - (b.y || 0) - b.h) > 0.02) return true; const c = Math.cos(b.ry), s = Math.sin(b.ry), dx = i.x - b.x, dz = i.z - b.z; return Math.abs(dx * c - dz * s) > b.w / 2 || Math.abs(dx * s + dz * c) > b.d / 2; }).map((i) => i.id));
const spans = (o) => [o.c - o.w / 2, o.c + o.w / 2];
ok('כל פתח נמצא בקיר שבין שני החדרים שלו', D.OPENINGS.filter((o) => [o.a, o.b].some((id) => { if (id === 'street') return false; const r = room(id), [a, b] = spans(o), z = o.n === 'z'; const lo = z ? r.x0 : r.z0, hi = z ? r.x1 : r.z1, e = z ? [r.z0, r.z1] : [r.x0, r.x1]; return a < lo - EPS || b > hi + EPS || !e.some((v) => o.at.some((q) => Math.abs(q - v) < EPS)) || o.y1 > r.h; })).map((o) => o.id));
const walk = D.OPENINGS.filter((o) => /door|open|cargo/.test(o.kind));
const doorBox = (o) => { const [a, b] = spans(o), z = o.n === 'z', m = [a, b, o.at[0] - 0.7, o.at[1] + 0.7]; return z ? [[m[0], m[2]], [m[1], m[2]], [m[1], m[3]], [m[0], m[3]]] : [[m[2], m[0]], [m[3], m[0]], [m[3], m[1]], [m[2], m[1]]]; };
ok('שום רהיט לא חוסם דלת (0.7 מ׳ מכל צד)', walk.flatMap((o) => solid.filter((i) => [o.a, o.b].includes(i.room) && sat(corners(i), doorBox(o))).map((i) => i.id + '→' + o.id)));
const wallOf = (i) => { const r = room(i.room), f = [Math.round(Math.sin(i.ry)), Math.round(Math.cos(i.ry))]; return f[0] > 0 ? ['x', r.x0] : f[0] < 0 ? ['x', r.x1] : f[1] > 0 ? ['z', r.z0] : ['z', r.z1]; };
const hung = D.ITEMS.filter((i) => i.wall && i.kind !== 'cabin_door' && !['cab_foam', 'phones_booth', 'wave_booth'].includes(i.id)).concat(D.CERT_SPOTS.map((c, k) => ({ ...c, id: 'cert' + k, room: 'lobby', d: 0.03 })));
ok('כל מה שתלוי צמוד לקיר ופונה אל החדר', hung.filter((i) => { const [ax, v] = wallOf(i); return Math.abs((ax === 'x' ? i.x : i.z) - v) > 0.13; }).map((i) => i.id));
const rect = (i) => { const [ax, v] = wallOf(i), c = ax === 'x' ? i.z : i.x; return { ax, v, a: c - i.w / 2, b: c + i.w / 2, y0: i.y, y1: i.y + i.h }; };
const cross = (p, q) => p.ax === q.ax && Math.abs(p.v - q.v) < 0.45 && Math.min(p.b, q.b) - Math.max(p.a, q.a) > 0.01 && Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) > 0.01;
const bad = []; hung.forEach((a, k) => { hung.slice(k + 1).forEach((b) => { if (a.room === b.room && cross(rect(a), rect(b))) bad.push(a.id + '×' + b.id); }); for (const o of D.OPENINGS) if ([o.a, o.b].includes(a.room)) { const [p, q] = spans(o); const v = o.at.find((x) => Math.abs(x - rect(a).v) < EPS); if (v != null && cross(rect(a), { ax: o.n, v, a: p, b: q, y0: o.y0 || 0, y1: o.y1 })) bad.push(a.id + '×' + o.id); } });
ok('שלטים, מסכים ותעודות לא עולים זה על זה ולא על חלון או דלת', bad);

/* הליכה: רשת של 10 ס"מ, אדם ברוחב 0.9 מ' */
const STEP = 0.1, RAD = 0.45, X0 = -15, Z0 = -1, NX = 300, NZ = 270;
const free = new Uint8Array(NX * NZ);
const segs = solid.map((i) => corners(i));
const far = (x, z, Q) => { let ins = true, m = 1e9; for (let i = 0; i < 4; i++) { const [a, b] = [Q[i], Q[(i + 1) % 4]], ex = b[0] - a[0], ez = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez))); m = Math.min(m, Math.hypot(x - a[0] - ex * k, z - a[1] - ez * k)); if (ex * (z - a[1]) - ez * (x - a[0]) < 0) ins = false; } return ins ? 0 : m; };
const inRoom = (x, z) => D.ROOMS.some((r) => x >= r.x0 + RAD && x <= r.x1 - RAD && z >= r.z0 + RAD && z <= r.z1 - RAD) || walk.some((o) => { const [a, b] = spans(o), u = o.n === 'z' ? x : z, v = o.n === 'z' ? z : x; return o.kind !== 'cargo' && u >= a + RAD && u <= b - RAD && v >= o.at[0] - 0.5 && v <= o.at[1] + 0.5; });
const clear = (x, z) => inRoom(x, z) && segs.every((q) => far(x, z, q) >= RAD - 1e-6);
for (let i = 0; i < NX; i++) for (let k = 0; k < NZ; k++) free[k * NX + i] = clear(X0 + i * STEP, Z0 + k * STEP) ? 1 : 0;
const cell = (x, z) => Math.round((z - Z0) / STEP) * NX + Math.round((x - X0) / STEP);
const seen = new Uint8Array(NX * NZ), st = [cell(0, 1.6)]; seen[st[0]] = free[st[0]]; while (st.length) { const c = st.pop(); for (const n of [c - 1, c + 1, c - NX, c + NX]) if (free[n] && !seen[n]) { seen[n] = 1; st.push(n); } }
const near = (x, z) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (seen[cell(x + a * STEP, z + b * STEP)] && Math.hypot(a, b) * STEP <= 0.2) return true; return false; };
ok('מהכניסה מגיעים לכל פעולה במסלול ברוחב 0.9 מ׳', D.ACTIONS.filter((a) => !near(a.at.x, a.at.z)).map((a) => a.id), `${D.ACTIONS.length} פעולות`);
ok('…ולכל עוגן', Object.entries(D.ANCHORS).filter(([, a]) => { const p = a.stand || a; return !near(p.x, p.z); }).map(([k]) => k), Object.keys(D.ANCHORS).join(', '));
ok('…ולכל חדר', D.ROOMS.filter((r) => { for (let x = r.x0 + 0.5; x < r.x1; x += 0.3) for (let z = r.z0 + 0.5; z < r.z1; z += 0.3) if (seen[cell(x, z)]) return false; return true; }).map((r) => r.id));
ok('כל העוגנים שביקשו מכונות הסיפור קיימים', ['radio_door', 'studio_window', 'studio_guest', 'mordechai_mic', 'tech_desk', 'record_booth', 'store_speakers'].filter((k) => !D.ANCHORS[k]));
ok('כל פעולה, עוגן וכיסא בחדר הנכון, והחפץ קיים', [...D.ACTIONS.filter((a) => (!item(a.item) && !['certs', 'cargo'].includes(a.item)) || (a.seat && !item(a.seat))).map((a) => a.id), ...[...D.ACTIONS.map((a) => ({ id: a.id, room: a.room, ...a.at })), ...Object.entries(D.ANCHORS).map(([id, a]) => ({ ...a, id }))].filter((a) => { const r = room(a.room); return !r || a.x < r.x0 || a.x > r.x1 || a.z < r.z0 || a.z > r.z1; }).map((a) => a.id)]);
const people = D.PEOPLE.flatMap((p) => (p.spots || [p]).map((s) => ({ ...p, ...s })));
ok('אף אדם לא עומד בתוך רהיט או בדלת, ומי שיושב — על כיסא', people.filter((p) => (p.seat ? Math.hypot(item(p.seat).x - p.x, item(p.seat).z - p.z) > 0.1 : solid.some((i) => i.room === p.room && far(p.x, p.z, corners(i)) < 0.2) || walk.some((o) => far(p.x, p.z, doorBox(o)) < 0.25))).map((p) => p.id));
ok('אנשים לא עומדים איפה שהשחקן עומד', people.flatMap((p) => D.ACTIONS.filter((a) => a.room === p.room && Math.hypot(a.at.x - p.x, a.at.z - p.z) < 0.55).map((a) => p.id + '×' + a.id)));
ok('בכל חדר אדם אחד לפחות, שתי פעולות לפחות, ומשהו שזז', D.ROOMS.filter((r) => { const live = D.ITEMS.some((i) => i.room === r.id && i.live) || r.id === 'store'; return !people.some((p) => p.room === r.id) || D.ACTIONS.filter((a) => a.room === r.id).length < 2 || !live; }).map((r) => r.id));
const most = Object.entries(D.SEES).map(([r, S]) => { let m = 0; for (let t = 0; t < 95; t += 5) m = Math.max(m, L.peopleAt(L.stateNew(), t).filter((p) => S.includes(p.room)).length); return [r, m]; });
ok('עד 8 דמויות יחד מכל חדר', most.filter(([, m]) => m > 8).map((x) => x.join(':')), most.map((x) => x.join(':')).join(' '));

ok('הבדיקה עצמה רואה מכשולים: מרכז כל רהיט חסום, והקיר חוסם מבט', solid.filter((i) => far(i.x, i.z, corners(i)) !== 0 || free[cell(i.x, i.z)]).map((i) => i.id));
/* המבטים: קרן מהעין אל המטרה; רהיט חוסם אם הקרן עוברת בו מתחת לגובהו, וקיר חוסם אם אין שם זכוכית */
function blocked(eye, to, skip) {
  for (let k = 0.02; k < 0.985; k += 0.004) {
    const x = eye[0] + (to[0] - eye[0]) * k, y = eye[1] + (to[1] - eye[1]) * k, z = eye[2] + (to[2] - eye[2]) * k;
    for (const i of D.ITEMS) if (!skip.includes(i.id) && !i.flat && i.kind !== 'mic_arm' && y > (i.y || 0) && y < (i.y || 0) + i.h && far(x, z, corners(i)) === 0) return i.id;
    if (!D.ROOMS.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) && !D.OPENINGS.some((o) => { const [a, b] = spans(o), u = o.n === 'z' ? x : z, v = o.n === 'z' ? z : x; return u >= a && u <= b && v >= o.at[0] && v <= o.at[1] && y >= (o.y0 || 0) && y <= o.y1; })) return 'קיר ' + x.toFixed(1) + ',' + z.toFixed(1);
  }
  return null;
}
ok('…קרן שעוברת בקיר או בדלפק נחסמת', blocked([-10, 1.6, 3], [-10, 1.6, 13], []) && blocked([-3, 0.9, 3.6], [-8, 0.9, 3.6], []));
for (const [name, v] of Object.entries(D.VIEWS)) ok(`המבט "${name}" פתוח אל ${v.sees.join(', ')}`, v.sees.map((id) => { const i = id === 'mordechai' ? { x: -0.8, z: 15.2, y: 1.15, h: 0.2 } : item(id); const b = blocked(v.eye, [i.x, i.y + i.h / 2, i.z], [id, 'chair_host', 'chair_guest']); return b && id + ' ← ' + b; }).filter(Boolean));

{ const S = { core: 'play', player: 'foot', station: L.SID };
  ok('audio.onAir: כשהוא קיים הוא המקור לנורה (גם ברגל), ושורת משימה קודמת לו', L.onAir({ ...S, air: true }).on && !L.onAir({ ...S, air: false }).on && L.onAir({ ...S, air: false, radioLine: true }).on && !L.onAir(S).on); }

/* ============ 2) הטקסטים והחידון ============ */
const empty = []; const scan = (o, p) => { if (typeof o === 'string') { if (!o.trim() || /undefined|NaN|\bTODO\b/.test(o)) empty.push(p); } else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) scan(v, p + '.' + k); };
scan({ ...T, WEEK: { ...T.WEEK, rows: T.WEEK.rows.map((r) => ({ ...r, friday: r.friday || 'x' })) } }, 'T'); scan(D.ACTIONS, 'A'); scan(D.PEOPLE, 'P'); ok('אין טקסט ריק', empty);
const Q = T.QUIZ, per = Object.keys(T.TOPICS).map((k) => Q.filter((q) => q.topic === k).length);
ok('החידון: 40 שאלות לפחות, 8 לפחות בכל נושא', Q.length >= 40 && per.every((n) => n >= 8), `${Q.length} שאלות (${per.join('/')})`);
ok('לכל שאלה 4 תשובות שונות והסבר, בלי מזהה או ניסוח כפול', [...Q.filter((q) => q.a.length !== 4 || new Set(q.a).size !== 4 || !q.why || !/\?$/.test(q.q)).map((q) => q.id), ...ids(Q.map((q) => q.id)), ...ids(Q.map((q) => q.q))]);
ok('כל נושא נפתח כבר בפרק 1', Object.keys(T.TOPICS).filter((k) => L.quizPool({ chapter: 1, done: [] }).filter((q) => q.topic === k).length < 5));
const lines = new Map(J('data/voices/QUEUE.json').queue.map((x) => [x.key, x])); for (const c of J('data/radio/mordechai.json').categories) for (const l of c.lines) if (!lines.has(l.id)) lines.set(l.id, { key: l.id, char: l.char || 'mordechai', text: l.text });
const world = J('data/world/world.json'), stations = J('data/radio/stations.json').stations, chars = new Map(J('data/story/characters.json').characters.map((c) => [c.id, c])), shows = J('data/radio/shows.json');
const showText = (id) => (shows.podcasts.concat(shows.talks, shows.news).find((x) => x.id === id).segments || []).map((s) => s.text || s.turns.map((t) => t.text).join(' ')).join(' ');
const inPoly = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > p.z !== P[j][1] > p.z && p.x < ((P[j][0] - P[i][0]) * (p.z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const chapOf = (key) => { const m = /^m(\d\d)/.exec(key); return m ? Math.ceil(+m[1] / 5) : 0; };
const srcBad = (q) => { const s = q.src; if (s.line) return !lines.get(s.line).text.includes(s.has) || chapOf(s.line) > (q.after || 0); if (s.char) return !JSON.stringify([chars.get(s.char).role, chars.get(s.char).personality]).includes(s.has.replace(/"/g, '\\"')); if (s.show) return !showText(s.show).includes(s.has); if (s.freq) return stations.find((x) => x.id === 'kol_turbo').freq !== s.freq; if (s.count) return (s.count === 'bus' ? world.bus.loops : world.rail.stations).length !== s.n; if (s.inside) return !inPoly(world.poi.find((p) => p.id === s.inside[0]), world.districts.find((d) => d.id === s.inside[1]).poly); return true; };
ok('כל שאלה על העיר מאומתת מול הנתונים, ולא מגלה פרק שעוד לא נגמר', Q.filter((q) => (q.topic === 'city' && !q.src) || (q.src && srcBad(q))).map((q) => q.id), `${Q.filter((q) => q.src).length} מאומתות`);
const c05 = Q.find((q) => q.id === 'c05'); ok('בשאלה "מה נמצא בעיר העתיקה" רק התשובה הנכונה נמצאת שם', ['airport_terminal', 'stadium', 'hills_lookout'].filter((id) => inPoly(world.poi.find((p) => p.id === id), world.districts.find((d) => d.id === 'oldtown').poly)), c05.a[0]);
ok('התחנות בשאלת התדר אינן "קול טורבו"', Q[0].a.slice(1).filter((f) => f === '101.7'));
{ const seenQ = new Set(); let st = L.stateNew(), rep = 0, cats = true; const prog = { chapter: 1, done: [], flags: { story_complete: true } };
  for (let k = 0; k < 12; k++) { const Z = L.quizNew(1000 + k, prog, st.save.seen); cats = cats && new Set(Z.qs.map((q) => q.topic)).size === 5; for (const q of Z.qs) { if (seenQ.has(q.id)) rep++; seenQ.add(q.id); } st.save.seen.push(...Z.qs.map((q) => q.id)); }
  ok('12 חידונים ברצף: 5 שאלות מ-5 נושאים, בלי אף חזרה', cats && rep === 0, `${seenQ.size} שאלות שונות`); }
const playQuiz = (st, seed, right, prog = { chapter: 2, done: [] }) => { let Z = L.quizNew(seed, prog, st.save.seen); for (let i = 0; i < 5; i++) { const v = L.quizView(Z); if (v.answers[v.good] !== v.correct) throw new Error('order'); Z = L.quizAnswer(Z, i < right ? v.good : (v.good + 1) % 4); if (!L.quizSay(Z)) throw new Error('say'); Z = L.quizNext(Z); } return { ...st, quiz: Z }; };
{ let st = L.stateNew(), r = L.quizFinish(playQuiz(st, 5, 0), 3); const zero = r.pay; r = L.quizFinish(playQuiz(r.st, 6, 5), 3); const full = r.pay; const say = L.quizSay(playQuiz(L.stateNew(), 5, 5).quiz); r = L.quizFinish(playQuiz(r.st, 7, 4), 3); const same = r.pay; r = L.quizFinish(playQuiz(r.st, 8, 3), 4);
  ok('הפרס: 0 נכונות לא מבזבז את היום, 5 נכונות = 100 ₪, שוב באותו יום = 0, ומחר יש שוב', zero === 0 && full === 100 && same === 0 && r.pay === 30 && r.st.save.best === 5 && /אלוף/.test(say)); }
const banned = /קולנוע|תאטרון|סרט|כדורגל|כדורסל|אצטדיון|הופעה|מיליוני שנ|מיליארד|אבולוצ|כנסיי|מסגד/; const all = JSON.stringify(T); ok('אין בתוכן מילים מחוץ לתחום', !banned.test(all), (banned.exec(all) || [''])[0]);
const women = ['rivi', 'chani', 'esti', 'malki']; ok('נשות הסיפור לא מופיעות כדמות או בתמונה', D.PEOPLE.filter((p) => women.includes(p.char) || !(p.char === 'mordechai' || ['man', 'boy', 'bachur', 'old'].includes(p.look))).map((p) => p.id));
const slots = JSON.parse(/SLOTS = (\[[^\]]+\])/.exec(read('src/systems/audio/shows.js'))[1]); ok('שעות האירוח בלוח השבועי הן השעות שבהן המשחק משדר אירוח', JSON.stringify(T.WEEK.rows.filter((r) => r.kind === 'talk').map((r) => parseInt(r.at, 10))) === JSON.stringify(slots), slots.join(', '));
const side = J('data/story/side.json').jobs.photo.spots.map((s) => s.id); ok('קיר התמונות = 12 מקומות הצילום של מרדכי', JSON.stringify([...side].sort()) === JSON.stringify(T.PHOTOS.map((p) => p.id).sort()));
const rec = J('data/voices/index.json'); ok('כל סליל בספרייה, ובדיקת המיקרופון, הם שורה מוקלטת של מרדכי', T.TAPES.map((t) => t.key).concat(T.MIC_CHECK_LINE).filter((k) => !rec[k] || !lines.get(k) || lines.get(k).char !== 'mordechai'));
ok('סליל של משימה נפתח רק אחרי המשימה', T.TAPES.filter((t) => /^m\d/.test(t.key) && t.key.slice(0, 3) !== t.need).map((t) => t.key));
const songs = new Set(stations[0].songTitles); ok('שמות השירים במיון הם שירים של התחנה', T.RECORDS.filter((r) => r.bin === 'songs' && !songs.has(r.name)).map((r) => r.name));

/* ============ 3) הנורה "בשידור" ============ */
const S0 = { station: 'kol_turbo', core: 'play', player: 'drive', ctx: 'running', phase: 'item', now: { source: 'podcast', kind: 'podcast', title: 'סיפורי העיר: ברוך' } };
const lampCases = [
  ['פודקאסט ברכב', {}, true], ['אחרי יציאה מהרכב (nowPlaying עדיין מלא)', { player: 'foot' }, false], ['ברגל, עם רמקול באולפן (monitor)', { player: 'foot', monitor: true }, true], ['הפסקה', { core: 'pause' }, false], ['סרטון', { core: 'cutscene' }, false], ['רדיו כבוי', { station: 'off', now: null }, false],
  ['תחנה אחרת', { station: 'classic', now: { source: 'yt', title: 'x' } }, false], ['רווח בין פריטים', { phase: 'break', now: { source: 'podcast', kind: 'host', title: '' } }, false], ['מרדכי מגשר', { phase: 'break', now: { source: 'podcast', kind: 'host', title: 'מרדכי' } }, true], ['שיר שעוד נטען', { phase: 'song', now: { source: 'podcast', kind: 'song', title: 'x', loading: true } }, false], ['שיר מתנגן', { phase: 'song', now: { source: 'podcast', kind: 'song', title: 'x', loading: false } }, true],
  ['מצב idle', { phase: 'idle' }, false], ['המלחין, שמע פועל', { now: { source: 'composer', title: 'כביש פתוח' } }, true], ['המלחין, השמע עוד לא נפתח', { ctx: 'none', now: { source: 'composer', title: 'כביש פתוח' } }, false], ['אין nowPlaying', { now: null }, false], ['מבזק של קול טורבו בתחנה אחרת', { station: 'classic', flash: true, now: { source: 'yt', title: 'x' } }, true], ['מבזק, אבל ברגל', { station: 'classic', flash: true, player: 'foot' }, false],
  ['שורת רדיו של משימה, ברגל', { player: 'foot', radioLine: true }, true], ['שורת רדיו כשהרדיו כבוי', { station: 'off', now: null, player: 'foot', radioLine: true }, true], ['שורת רדיו בהפסקה', { core: 'pause', radioLine: true }, false],
];
ok('onAir בכל המצבים', lampCases.filter(([, o, w]) => L.onAir({ ...S0, ...o }).on !== w).map((c) => c[0]), `${lampCases.length} מצבים`); ok('onAir בלי מצב', L.onAir(null).on === false);
{ // מול המנהל האמיתי של התחנה: מתחיל פודקאסט, ואז השחקן יוצא מהרכב
  let heard = true, t = 0, n = 0; const kt = createKolTurbo({ storage: null, listening: () => heard, audio: () => false, canPlay: () => true, now: () => t, rec: () => true, buffer: async () => null, say: () => 'v' + ++n, stopVoice() {}, busy: () => false, chapter: () => 0, draw: () => null, musicy: () => false, tod: () => 12, weather: () => 'clear', takeDue: () => null, atBreak: () => false, flash: () => null, makeChoir: () => null, memo: { blocked: () => true, good: () => false }, charName: () => '', est: () => 30, emit() {}, sync() {} });
  kt.setData(shows, null); for (let i = 0; i < 20; i++) { t += 0.25; kt.tick(0.25); } const s = () => ({ ...S0, player: heard ? 'drive' : 'foot', phase: kt.info().phase, now: { ...kt.nowPlaying(), source: 'podcast' } }); const a = L.onAir(s()); heard = false; for (let i = 0; i < 8; i++) { t += 0.25; kt.tick(0.25); } const b = L.onAir(s());
  ok('kolturbo.js האמיתי: ברכב דולק; אחרי יציאה nowPlaying עוד מראה את הפודקאסט, והנורה כבויה', a.on && !b.on && kt.nowPlaying().title && kt.info().phase === 'item', kt.nowPlaying().title); }
{ // אותם אירועים שנמדדו במשחק: משימה 5, ברגל
  const text = lines.get('m05.01').text, V = { id: 'vo19', who: 'mordechai', text, channel: 'dialog' }, K = { text: 'מרדכי: ' + text, station: 'kol_turbo' }; const run = (...e) => e.reduce((s, [a, b]) => L.sense(s, a, b), L.senseNew());
  const a = run(['audio:voice-start', V], ['radio:ticker', K]), b = run(['radio:ticker', K], ['audio:voice-start', V]), c = L.sense(a, 'audio:voice-end', { id: 'vo19' }), d = run(['audio:voice-start', { ...V, who: 'rivi' }]), e = run(['radio:ticker', K]), f = L.sense(c, 'audio:voice-start', { ...V, id: 'vo20' }), g = run(['audio:voice-start', { ...V, channel: 'radio' }], ['radio:ticker', { ...K, kind: 'host' }]);
  ok('מעקב: שורת רדיו של משימה מזוהה בכל סדר, ונגמרת עם הקול; שיחה רגילה, טקסט בלי קול ושדרן של הרדיו — לא', a.radioLine && b.radioLine && !c.radioLine && !d.radioLine && !e.radioLine && !f.radioLine && !g.radioLine); }
{ let p = L.lampTrack(null, { on: true, why: 'mission' }, 10); const gap = L.lampTrack(p, { on: false, why: 'foot' }, 10.5), late = L.lampTrack(p, { on: false, why: 'foot' }, 12), off = L.lampTrack(p, { on: false, why: 'forced' }, 10.1), car = L.lampTrack(L.lampTrack(null, { on: true, why: 'podcast' }, 10), { on: false, why: 'foot' }, 10.1);
  ok('הנורה לא מהבהבת בין שתי שורות, ונכבית אחרי 1.6 שנ׳; כיבוי של משימה ויציאה מהרכב — מיד', gap.on && !late.on && !off.on && !car.on); ok('בהירות: 0..1, עולה מהר ודועכת', L.lampLevel(true, 1) > 0.85 && L.lampLevel(true, 0) === 0 && L.lampLevel(false, 1) === 0 && L.lampLevel(false, 0.1) > 0.5); }

/* ============ 4) הפקודות של הסיפור ============ */
{ const foot = { ...S0, player: 'foot' }; let st = L.stateNew(); const seq = []; const lit = () => L.lamp(st, foot).on; seq.push(lit()); st = L.command(st, 'on_air', true); seq.push(lit()); st = L.command(st, 'on_air', false); seq.push(L.lamp(st, S0).on); st = L.command(st, 'on_air', null); seq.push(L.lamp(st, S0).on, lit()); st = L.command(st, 'on_air', true); st = L.leave(st); seq.push(lit());
  ok('on_air: true דולק, false כבוי גם בשידור, null חוזר למצב האמיתי, ויציאה מבטלת', JSON.stringify(seq) === JSON.stringify([false, true, false, true, false, false]));
  st = L.command(L.stateNew(), 'on_air', true); ok('on_air: ערך לא מוכר לא משנה, והכפייה לא נשמרת בשמירה', L.command(st, 'on_air', undefined) === st && L.command(st, 'on_air', 'x') === st && L.command(st, 'zzz', 1) === st && L.load(L.save(st)).ext.onAir === null);
  st = L.command(L.stateNew(), 'host_hidden', true); const hid = !L.peopleAt(st, 0).some((p) => p.id === 'mordechai'); st = L.leave(st); ok('host_hidden: מרדכי הקבוע מפנה את המקום, וחוזר אחרי יציאה', hid && L.peopleAt(st, 0).some((p) => p.id === 'mordechai') && L.hostWhere(L.command(st, 'host_hidden', true), 'm05') === 'hidden');
  ok('מרדכי בשידור חוץ במשימות 4, 26, 29, 30 ובאולפן במשימות 5 ו-21', ['m04', 'm26', 'm29', 'm30'].every((m) => L.hostWhere(st, m) === 'away') && ['m05', 'm21', null].every((m) => L.hostWhere(st, m) === 'in'));
  st = L.command(L.stateNew(), 'phones_blink', 6, 100); const started = (t) => [0, 1, 2, 3, 4, 5].filter((i) => L.phoneLamp(st, i, t) > 0).length, cnt = [100, 100.5, 101, 101.4, 101.9, 102.3].map(started); const blinks = new Set(); for (let t = 103; t < 105; t += 0.05) blinks.add(L.phoneLamp(st, 0, t)); const off = L.command(st, 'phones_blink', 0, 106), more = L.command(L.command(L.stateNew(), 'phones_blink', 2, 10), 'phones_blink', 3, 20);
  ok('phones_blink: הנורות נדלקות אחת אחרי השנייה, מהבהבות, 0 מכבה, תוספת לא מאתחלת, וערך חורג נחתך', JSON.stringify(cnt) === '[1,2,3,4,5,6]' && blinks.size === 2 && [0, 1, 2, 3, 4, 5].every((i) => L.phoneLamp(off, i, 106) === 0) && more.ext.since[0] === 10 && more.ext.since[2] === 20 && L.command(st, 'phones_blink', 99, 1).ext.phones === 6 && L.command(st, 'phones_blink', NaN, 1) === st && L.leave(st).ext.phones === 0, cnt.join(',')); 
  ok('כל הפקודות שבנתונים מוכרות ללוגיקה', Object.keys(D.COMMANDS).filter((k) => L.command(L.stateNew(), k, k === 'phones_blink' ? 3 : true, 5).ext === undefined || JSON.stringify(L.command(L.stateNew(), k, k === 'phones_blink' ? 3 : true, 5)) === JSON.stringify(L.stateNew()))); 
  ok('מרדכי: מסדר דפים, מדבר, ומקשיב לאורח', L.hostPose(false, null) === 'papers' && L.hostPose(true, { who: 'mordechai' }) === 'talk' && L.hostPose(true, { who: 'nahum' }) === 'listen'); }

/* ============ 5) הפעולות עד התוצאה ============ */
{ const early = L.recipients({ chapter: 1, done: [] }), full = L.recipients({ done: ['m30'] }); ok('הקלטה: 6 נמענים לפחות כבר בהתחלה, ו-8 ברכות לפחות', early.length >= 6 && full.length === T.PEOPLE_TO.length && T.GREETINGS.length >= 8, `${early.length}→${full.length} נמענים, ${T.GREETINGS.length} ברכות`);
  let R = L.recStart(L.recNew(), 'shabtai', 'luck', 10); const len = L.recLen(L.greetText('shabtai', 'luck')), at = (t) => L.recView(L.recStep(R, t), t); const ph = [10.5, 12.1, 13.1, 14.1, 15.1, 15.1 + len, 15.1 + len * 2].map(at);
  ok('הכנה ← 3, 2, 1 ← הקלטה ← השמעה חוזרת ← אישור', ph.map((v) => v.phase + (v.count || '')).join(' ') === 'prep count3 count2 count1 rec play review', ph.map((v) => v.phase).join(' → '));
  let st = { ...L.stateNew(), rec: L.recStep(R, 999) }; const a = L.recApprove(st, 100, 2); st = a.st; const none = [L.airStep(st, 120).air, L.airStep(st, 150, { speaking: true }).air, L.airStep(st, 150, { core: 'pause' }).air]; const air = L.airStep(st, 150);
  ok('אישור נכנס לתור; השידור אחרי 45 שנ׳, לא מעל דיבור ולא בהפסקה, ואז תשובה בטלפון', a.ok && none.every((x) => x === null) && /לשבתאי/.test(air.air.text) && air.air.reply && air.st.save.queue.length === 0 && air.st.save.nSent === 1, air.air.text);
  ok('בלי הכנה אין אישור, תור מלא נעצר ב-3, ושעון שחזר אחורה לא תוקע', !L.recApprove(L.stateNew(), 1, 1).ok && (() => { let s = L.stateNew(); for (let i = 0; i < 4; i++) { s = { ...s, rec: { phase: 'review', to: 'kids', greet: 'thanks', t0: 0 } }; const r = L.recApprove(s, 5000, 1); if (!r.ok) return i === 3 && r.why === 'full' && !!L.airStep(s, 10).air; s = r.st; } return false; })());
  ok('כל ברכה לכל נמען: טקסט מלא בשידור, בלי סימני מקום', T.PEOPLE_TO.flatMap((p) => T.GREETINGS.filter((g) => { const x = L.airText({ to: p.id, greet: g.id }); return !x || /[{}]|undefined/.test(x) || !x.startsWith('מרדכי: '); }).map((g) => p.id + '/' + g.id)));
  const w = Array.from({ length: 64 }, (_, i) => L.waveAt('שלום לכולם', i, 64)); ok('גל הקול בין 0 ל-1, קבוע לכל ברכה', w.every((x) => x >= 0 && x <= 1) && JSON.stringify(w) === JSON.stringify(Array.from({ length: 64 }, (_, i) => L.waveAt('שלום לכולם', i, 64)))); }
{ const g = [1, 2, 3, 4, 5, 6].map((c) => [0, 1].map((n) => L.guestLine({ chapter: c, done: ['m04'] }, n))); const after = L.guestLine({ chapter: 6, done: ['m30'], flags: {} }, 0); ok('כיסא האורח: שתי שורות שונות בכל פרק ואחרי הסיום, ושורה לפני שהכירו', new Set(g.flat()).size === 12 && !g.flat().includes(after) && L.guestLine({ chapter: 1, done: [] }, 3) === T.GUEST[1][0].text && L.guestLine(null) && L.guestLine({ chapter: 6, done: [] }, 0, true) === T.GUEST_AWAY); }
{ let M = L.mixNew(); T.MIXER.forEach((m, i) => { M = L.mixSet(M, i, (m.lo + m.hi) / 2); }); let s = L.sortNew(4), miss = L.sortPut(s, T.RECORDS.find((r) => r.id === s.list[0]).bin === 'news' ? 'songs' : 'news'); s = miss.S; const bins = new Set(); while (!s.done) { const b = T.RECORDS.find((r) => r.id === s.list[s.i]).bin; bins.add(b); s = L.sortPut(s, b).S; } ok('הקונסולה מגיעה לאיזון, והמיון נגמר (6 תקליטים, 3 סוגים)', !L.mixNew().done && M.done && !miss.ok && s.miss === 1 && bins.size === 3); }
{ let r = L.ideaPick(L.stateNew(), 'horn', 1); const again = L.ideaPick(r.st, 'soup', 1), next = L.ideaPick(r.st, 'soup', 2); let st = L.stateNew(); const sp = []; for (let i = 0; i < 4; i++) { const x = L.speakerTap(st); st = x.st; sp.push(x.say); } ok('רעיון אחד ביום על הלוח, והרמקול נבדק בארבעה שלבים', r.ok && r.say && !again.ok && next.ok && next.st.save.ideas.length === 2 && new Set(sp).size === 4 && L.coneAt(0.02) !== 0 && L.coneAt(3) === 0); }
{ const tp = T.TAPES[0], ln = lines.get(tp.key); ok('האזנה ובחירת תחנה: דרך ה-api הקיים, ולא מעל דיבור', L.listenStart(tp, ln, true).why === 'busy' && L.listenStart(tp, ln, false).say.lineId === tp.key && L.listenStart(tp, null, false).why === 'none' && L.stationPick(stations, 'kol_turbo', false).ok && !L.stationPick(stations, 'kol_turbo', true).ok && !L.stationPick(stations, 'zzz', false).ok && L.stationPick(stations, 'off', false).ok && L.tapes({ done: [] }).length >= 2 && L.tapes({ done: ['m30'] }).length === T.TAPES.length); }
ok('חלקים נעים: שעון, שניות, סלילים, דלת משא, מדי עוצמה', Math.abs(L.clockHands(15).h - Math.PI / 2) < 1e-9 && L.clockHands(15.5).m === Math.PI && Math.abs(L.secondsHand(75) - Math.PI / 2) < 1e-9 && L.reelAngle(2) > L.reelAngle(2, true) && L.cargoAt(true, 3) === 1 && L.cargoAt(false, 3) === 0 && L.vu(3, 0, false) < 0.06 && Array.from({ length: 200 }, (_, i) => L.vu(i / 7, 1, true)).every((v) => v >= 0 && v <= 1));
ok('מסך "עכשיו", איש הקבלה, רמקולי המקהלה והתמונות', L.nowView({ on: true, why: 'podcast' }, S0).title && L.nowView({ on: true, why: 'forced' }, {}).title === 'מרדכי' && !L.nowView({ on: false }, S0, true).on && [0, 1, 2].every((n) => L.deskSay(L.nowView({ on: false }, S0), false, n)) && L.choirSpeakers({ done: [] }) && !L.choirSpeakers({ done: ['m29'] }) && L.choirSpeakers({ done: ['m29', 'm30'] }) && L.photosOn(['photo_port']).filter((p) => p.on).length === 1);
{ let st = L.stateNew(); st.save.queue.push({ to: 'kids', greet: 'thanks', at: 5, day: 1 }); st.save.quizDay = 4; st.save.ideas = ['horn']; const b = L.load(JSON.parse(JSON.stringify(L.save(st)))); const junk = [null, 5, 'x', [], { seen: 5, queue: [{ to: 'zz' }, null], ideas: ['no'], best: 99, airedT: 'a' }].map((x) => L.load(x)); ok('שמירה וטעינה: הלוך ושוב זהה, וזבל לא נכנס', JSON.stringify(b.save) === JSON.stringify(st.save) && junk.every((j) => j.save.queue.length === 0 && j.save.ideas.length === 0 && j.save.best <= 5 && Number.isFinite(j.save.airedT))); }

/* ============ 6) הציורים ============ */
const arts = [...new Set(D.ITEMS.filter((i) => i.art).map((i) => i.art[0]))]; ok('לכל ציור שהתוכנית מבקשת יש פונקציה ומידה', arts.filter((a) => !A.SIZES[a] || typeof A.SIZES[a].fn !== 'function'), `${Object.keys(A.SIZES).length} סוגים`);
const area = Object.values(A.SIZES).filter((s) => s.n).reduce((a, s) => a + s.w * s.h * s.n, 0); ok('הציורים הקבועים נכנסים לאטלס אחד של 2048', area < 2048 * 2048 * 0.85, Math.round((area / 2048 / 2048) * 100) + '%');
ok('12 תעודות, והגופן זהה לזה של brands.js', T.CERTS.length === 12 && D.CERT_SPOTS.length === 12 && read('src/systems/city/brands.js').includes(A.FONT));
ok('בלי three ובלי ייבוא של הערכה בקובצי הנתונים, הלוגיקה והציור', ['data', 'text', 'logic', 'art'].filter((f) => /from '(three|.*kit)/.test(read(`src/systems/city/rooms/radio_${f}.js`))));
console.log(`\n${pass} עברו, ${fail} נכשלו`); process.exit(fail ? 1 : 0);
