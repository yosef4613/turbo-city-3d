// ארכיון העירייה — הלוגיקה. פונקציות טהורות: מצב + פעולה + זמן (שניות) → { s: מצב חדש, out: [תוצאות] }.
// בלי three, בלי קנבס, בלי שעון פנימי. התוצאות (out):
//   {type:'action', id}   → הבונה שולח rooms:action {place:'archive', id}
//   {type:'show', view…}  → תצוגה על המסך (כרטיס, מסמך, עמוד)
//   {type:'say', text} · {type:'sound', id} · {type:'money', amount} · {type:'gesture', who, id}
import { DOCS, SAFE, TOPICS, TOP_BOXES, POSTERS, LOG_PAGES, LOG_LINES, SLIDES, SLIDES_ALL, CARDS, COOK_BOOK, HANDS_FULL, DEED_DRAWER, CLERK_SILENT, SEARCH_LINES } from './archive_text.js';
import { FLOORS, STAIR, LADDER, LIGHTS, RETURN_ROUTE, HOURS, FLAGS, FACES, PEOPLE } from './archive_data.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const A = (id) => ({ type: 'action', id });
const res = (s, ...out) => ({ s, out });
const num = (v, d) => (Number.isFinite(v) ? v : d);

// ============================================================
// הליכה: גובה הרצפה בנקודה, לפי הגובה שבו השחקן נמצא עכשיו
// ============================================================
export const STEP_UP = 0.45, DROP_MAX = 0.9;
const inR = (f, x, z) => x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1;
export const stairY = (x) => STAIR.y0 + (STAIR.y1 - STAIR.y0) * clamp((x - STAIR.x0) / (STAIR.x1 - STAIR.x0), 0, 1);
// הרצפה הגבוהה ביותר שאפשר לעמוד עליה מגובה y. null = קיר, או נפילה (המרתף מתחת למדפים לא "מושך" למטה)
export function groundAt(x, z, y = 0) {
  let best = null;
  for (const f of FLOORS) {
    if (!inR(f, x, z)) continue;
    const g = f.ramp ? stairY(x) : f.y;
    if (g > y + STEP_UP || g < y - DROP_MAX) continue;
    if (best === null || g > best) best = g;
  }
  return best;
}
export function floorAt(x, z, y = 0) {
  const g = groundAt(x, z, y); if (g === null) return null;
  return FLOORS.find((f) => inR(f, x, z) && Math.abs((f.ramp ? stairY(x) : f.y) - g) < 1e-6)?.id ?? null;
}

// ============================================================
// משימה 11: החיפוש אחרי היומן. מכונה 66 מנגנת את השורות; כאן המצב, הכרטיסים והאירועים
// ============================================================
export const MARK_AFTER = 20, NUDGE_AFTER = 45, OPEN_T = 1.4, FLIP_T = 0.55;
export const findInit = (save) => {
  const v = save || {};
  return { active: !!v.active, entered: !!v.entered, ships: !!v.ships, maps: !!v.maps, told: !!v.told, found: !!v.found, carrying: !!v.carrying && !v.placed,
    placed: !!v.placed, read: !!v.read, visitors: !!v.visitors, line: -1, page: v.read ? LOG_PAGES.length - 1 : 0, flipAt: null, foundAt: null, last: null, pulls: { ...(v.pulls || {}) } };
};
export const findSave = (s) => { const { active, entered, ships, maps, told, found, carrying, placed, read, visitors, pulls } = s; return { active, entered, ships, maps, told, found, carrying, placed, read, visitors, pulls }; };
// השלב הבא, ואיזה עוגן לסמן אחרי MARK_AFTER שניות בלי התקדמות. told — מישהו בארכיון אמר "מתכונים"
export function findStep(s) {
  if (!s.active) return null;
  if (s.read) return s.visitors ? null : 'archive_desk';
  if (s.found) return s.placed ? null : 'reading_desk';
  return s.maps || s.told ? 'shelf_recipes' : s.ships ? 'map_table' : 'shelf_ships';
}
export function findHint(s, t) {
  const step = findStep(s), idle = s.last === null ? 0 : t - s.last;
  // nudge — הכרך בולט קצת מהמדף, למי שעוד מחפש
  return { step, mark: step && (idle >= MARK_AFTER || (s.told && !s.found)) ? step : null, nudge: step === 'shelf_recipes' && idle >= NUDGE_AFTER ? ease((idle - NUDGE_AFTER) / 2) : 0 };
}
export function findAct(s0, a, t) {
  const s = { ...s0, pulls: { ...s0.pulls } }, out = [];
  const step = () => { s.last = t; };
  switch (a.type) {
    case 'begin': return res({ ...findInit(), active: true, last: t });
    case 'end': s.active = false; s.carrying = false; s.line = -1; return res(s);
    case 'enter':
      if (s.last === null) s.last = t;
      if (!s.active || s.entered) return res(s);
      s.entered = true; step();
      return res(s, A('enter'), { type: 'gesture', who: 'clerk', id: 'enter', at: t, text: [CLERK_SILENT.look, CLERK_SILENT.point] });
    // שואלים מישהו בארכיון: הארכיונאי שולח לתחנה הבאה, והכורך במרתף יודע איפה היומן (הבעלים, 30.12)
    case 'ask': {
      const L = SEARCH_LINES[a.who]; if (!s.active || !L) return res(s0);
      const k = s.read ? (s.visitors ? null : 'visitors') : s.found ? 'desk' : findStep(s) === 'shelf_recipes' || a.who === 'binder' ? 'recipes' : s.ships ? 'maps' : 'ships';
      if (!k || !L[k]) return res(s0);
      if (k === 'recipes' && !s.told) { s.told = true; step(); out.push(A('told')); }
      return res(s, ...out, { type: 'line', text: L[k] });
    }
    case 'shelf': {
      const T = a.topic; if (!TOPICS[T]) return res(s0);
      if (s.active && !s.found && T === 'recipes') {
        // גם אם הגיע לכאן בלי הרמזים — היומן נמצא
        s.found = s.carrying = true; s.foundAt = t; step();
        return res(s, A('logbook_found'), { type: 'sound', id: 'book_open' }, { type: 'show', view: 'volume', title: COOK_BOOK.title, sub: COOK_BOOK.sub });
      }
      if (s.active && !s.found && T === 'ships') {
        if (!s.ships) { s.ships = true; step(); out.push(A('ships_empty')); }
        return res(s, ...out, { type: 'show', view: 'card', card: 'shipsBack', text: CARDS.shipsBack.text });
      }
      if (s.active && s.carrying) return res(s, { type: 'say', text: HANDS_FULL });
      const i = s.pulls[T] || 0, books = TOPICS[T].books;
      s.pulls[T] = (i + 1) % books.length;
      return res(s, { type: 'sound', id: 'book_pull' }, { type: 'show', view: 'book', topic: T, title: books[i % books.length] });
    }
    case 'map_table':
      if (!s.active || s.found) return res(s0);
      if (!s.maps) { s.maps = true; step(); out.push(A('maps_card')); }
      return res(s, ...out, { type: 'show', view: 'card', card: 'maps', text: CARDS.maps.text });
    case 'reading_desk':
      if (s.carrying) { s.carrying = false; s.placed = true; s.page = 0; s.flipAt = t; step(); return res(s, { type: 'sound', id: 'book_place' }, { type: 'show', view: 'logbook', page: 0 }); }
      if (s.placed || s.read || a.flag) return res(s, { type: 'show', view: 'logbook', page: s.page });
      return res(s0);
    case 'visitors_book':
      // לפני הקריאה מונח נייר סופג על שורה אחת (barak:false)
      if (s.active && s.read && !s.visitors) { s.visitors = true; step(); out.push(A('visitors_book')); }
      return res(s, ...out, { type: 'show', view: 'visitors', barak: s.visitors || !!a.flag, close: s.active && s.visitors });
    case 'logbook_line': s.line = a.line === null || a.line === undefined ? -1 : clamp(Math.trunc(num(a.line, -1)), -1, LOG_LINES.length - 1); return res(s);
    default: return res(s0);
  }
}
// הזמן: הדפים מתהפכים לעמוד האחרון, ואז logbook_read
export function findTick(s0, t) {
  if (s0.active && s0.last === null) s0 = { ...s0, last: t };
  if (!s0.placed || s0.read) return res(s0);
  if (s0.flipAt === null) return res({ ...s0, flipAt: t }); // נטען משמירה באמצע הדפדוף
  const last = LOG_PAGES.length - 1, page = clamp(Math.floor((t - s0.flipAt) / FLIP_T), 0, last);
  if (page === s0.page && page < last) return res(s0);
  const s = { ...s0, page }, out = [];
  for (let p = s0.page; p < page; p++) out.push({ type: 'sound', id: 'page' });
  if (page === last) { s.read = true; s.last = t; out.push(A('logbook_read'), { type: 'show', view: 'logbook', page: last }); }
  return res(s, ...out);
}
export const volumeOpen = (s, t) => (s.foundAt === null ? (s.found ? 1 : 0) : ease((t - s.foundAt) / OPEN_T));
export const flipK = (s, t) => (s.read || s.flipAt === null ? 0 : clamp(((t - s.flipAt) / FLIP_T) % 1, 0, 1));
// מה מונח איפה: לבונה. flag = הדגל logbook_found של הסיפור
export function logbookPlace(s, flag) {
  if (s.active) return s.carrying ? 'hand' : s.placed ? 'reading_desk' : 'cook_book';
  return flag ? 'ships_shelf' : 'hidden';
}
export function shipsCard(s, flag) { return logbookPlace(s, flag) === 'ships_shelf' ? 'returned' : s.active && s.ships ? 'shipsBack' : 'shipsFront'; }

// ============================================================
// עיון רגיל: לוקחים תיק מהמדף, מניחים על השולחן, קוראים
// ============================================================
export const readerInit = (v) => ({ carry: DOCS[v?.carry] ? v.carry : null, desk: null, read: (v?.read || []).filter((t) => DOCS[t]), all: !!v?.all });
export const readerSave = (s) => ({ carry: s.carry, read: s.read, all: s.all });
export const docOpen = (topic, flags = {}) => !!DOCS[topic] && (!DOCS[topic].flag || !!flags[DOCS[topic].flag]);
export function readerAct(s, a, flags = {}) {
  switch (a.type) {
    case 'take':
      if (a.topic === 'news') return res(s, { type: 'show', view: 'newspaper' });
      if (!DOCS[a.topic]) return res(s);
      if (!docOpen(a.topic, flags)) return res(s, { type: 'say', text: DOCS[a.topic].locked });
      return res({ ...s, carry: a.topic }, { type: 'sound', id: 'book_pull' });
    case 'place': {
      if (!s.carry) return res(s);
      const topic = s.carry, fresh = !s.read.includes(topic), n = { ...s, carry: null, desk: topic, read: fresh ? [...s.read, topic] : s.read };
      const out = [{ type: 'show', view: 'doc', topic }];
      if (fresh) out.push(A('doc_' + topic));
      if (!n.all && n.read.length === Object.keys(DOCS).length) { n.all = true; out.push(A('all_docs')); }
      return res(n, ...out);
    }
    case 'close': return res({ ...s, desk: null });
    case 'leave': return res({ ...s, desk: null, carry: null }); // יוצאים מהבניין — התיק חוזר למדף
    default: return res(s);
  }
}
// כל הדלפקים והמדפים במקום אחד: משימה 11 קודמת לעיון הרגיל
export function shelfAct(find, reader, topic, flags, t) {
  if (find.active) { const r = findAct(find, { type: 'shelf', topic }, t); return { find: r.s, reader, out: r.out }; }
  // אחרי משימה 11 היומן עומד במקומו במדף הספינות: לחיצה אחת פותחת אותו, והבאה שולפת ספר ותיק כרגיל
  if (topic === 'ships' && flags[FLAGS.logbook] && !find.pulls.log) return { find: { ...find, pulls: { ...find.pulls, log: 1 } }, reader, out: [{ type: 'sound', id: 'book_pull' }, { type: 'show', view: 'logbook', page: 0, browse: true }] };
  if (topic === 'ships' && find.pulls.log) find = { ...find, pulls: { ...find.pulls, log: 0 } };
  const a = findAct(find, { type: 'shelf', topic }, t), b = readerAct(reader, { type: 'take', topic }, flags);
  return { find: a.s, reader: b.s, out: [...a.out, ...b.out] };
}
export function deskAct(find, reader, flags, t) {
  if (find.active && (find.carrying || find.placed)) { const r = findAct(find, { type: 'reading_desk' }, t); return { find: r.s, reader, out: r.out }; }
  const r = readerAct(reader, { type: 'place' }, flags);
  return { find, reader: r.s, out: r.out };
}

// ============================================================
// הקטלוג: בוחרים מגירה, והשלט של המדף נדלק
// ============================================================
export const CATALOG_LIT = 60;
export const catalogInit = () => ({ topic: null, at: null });
export function catalogPick(s, topic, t) {
  if (!TOPICS[topic]) return res(s);
  return res({ topic, at: t }, { type: 'sound', id: 'drawer' }, { type: 'show', view: 'catalogCard', topic, text: TOPICS[topic].card }, A('catalog'));
}
// עוצמת האור של שלט הנושא (0..1), והמגירה: נפתחת, נשארת, נסגרת
export const catalogLit = (s, topic, t) => (s.topic !== topic || s.at === null || t - s.at > CATALOG_LIT ? 0 : ease((t - s.at) / 0.5) * (1 - ease((t - s.at - CATALOG_LIT + 1) / 1)));
export const drawerK = (s, topic, t) => (s.topic !== topic || s.at === null ? 0 : ease((t - s.at) / 0.35) * (1 - ease((t - s.at - 4) / 0.5)));

// ============================================================
// הסולם הנע. z — מקום על המסילה, h — גובה הרגליים. mode: free | hold | climb | down
// ============================================================
const LAD = { push: 2.6, drag: 1.9, vmax: 1.7, climb: 1.1, reach: 1.3, boxNear: 0.55 };
export const ladderInit = (v) => ({ z: clamp(num(v?.z, LADDER.start), LADDER.z0, LADDER.z1), v: 0, h: 0, mode: 'free', opened: (v?.opened || []).filter((id) => LADDER.boxes.some((b) => b.id === id)) });
export const ladderSave = (s) => ({ z: +s.z.toFixed(3), opened: s.opened }); // תמיד חוזרים מהשמירה על הרצפה
export const ladderNear = (s, x, z) => Math.abs(z - s.z) < LAD.reach && x > LADDER.railX - 2 && x < LADDER.railX;
export const ladderBox = (s) => { let b = null, d = LAD.boxNear; for (const q of LADDER.boxes) { const e = Math.abs(q.z - s.z); if (e <= d) { d = e; b = q; } } return b; };
export function ladderAct(s, type) {
  switch (type) {
    case 'grab': return s.mode === 'free' ? res({ ...s, mode: 'hold', v: 0 }, { type: 'sound', id: 'ladder_grab' }) : res(s);
    // "עזוב" עובד מכל מצב ומכל גובה: מלמעלה יורדים לבד עד הרצפה
    case 'release': return s.h > 0 ? res({ ...s, mode: 'down' }) : res({ ...s, mode: 'free' });
    case 'open': {
      const b = s.mode === 'climb' && s.h >= LADDER.climb - 0.05 ? ladderBox(s) : null;
      if (!b) return res(s, { type: 'say', text: s.h > 0 ? 'אין תיבה ליד היד. יורדים, מזיזים את הסולם, ועולים שוב.' : 'התיבות למעלה. צריך לטפס.' });
      const box = TOP_BOXES.find((q) => q.id === b.id), fresh = !s.opened.includes(b.id);
      return res(fresh ? { ...s, opened: [...s.opened, b.id] } : s, { type: 'sound', id: 'box_open' }, { type: 'show', view: 'topBox', id: b.id, title: box.title, text: box.text }, ...(fresh ? [A('top_box_' + b.id)] : []));
    }
    case 'reset': return res({ ...s, h: 0, v: 0, mode: 'free' }); // השחקן הועבר למקום אחר
    default: return res(s);
  }
}
// push: ‎-1..1 לאורך המסילה · climb: ‎-1..1
export function ladderStep(s0, input, dt) {
  dt = clamp(num(dt, 0), 0, 0.1);
  const s = { ...s0 }, out = [], push = clamp(num(input?.push, 0), -1, 1), climb = clamp(num(input?.climb, 0), -1, 1);
  if (s.mode === 'down') { s.v = 0; s.h = Math.max(0, s.h - LAD.climb * 1.2 * dt); if (s.h === 0) { s.mode = 'free'; out.push({ type: 'sound', id: 'step_floor' }); } return res(s, ...out); }
  if (s.mode === 'hold' || s.mode === 'climb') {
    // עולים רק כשהסולם עומד; כשעומדים עליו הוא לא נוסע
    if (climb && (s.h > 0 || Math.abs(s.v) < 0.05)) {
      const h = clamp(s.h + climb * LAD.climb * dt, 0, LADDER.climb);
      if (h === LADDER.climb && s.h < h) out.push({ type: 'gesture', who: 'player', id: 'ladder_top' });
      s.h = h;
    }
    s.mode = s.h > 0 ? 'climb' : 'hold';
  }
  if (s.h > 0) { s.v = 0; return res(s, ...out); }
  if (s.mode === 'hold') s.v += push * LAD.push * dt;
  const drag = LAD.drag * dt * (push && s.mode === 'hold' ? 0.35 : 1);
  s.v = Math.abs(s.v) <= drag ? 0 : s.v - Math.sign(s.v) * drag;
  s.v = clamp(s.v, -LAD.vmax, LAD.vmax);
  const z = s.z + s.v * dt;
  if (z < LADDER.z0 || z > LADDER.z1) { if (Math.abs(s.v) > 0.25) out.push({ type: 'sound', id: 'ladder_bump' }); s.v = 0; }
  s.z = clamp(z, LADDER.z0, LADDER.z1);
  return res(s, ...out);
}
// המקום של השחקן כשהוא על הסולם (הסולם נשען: למעלה קרוב יותר למדף)
export const ladderPose = (s) => { const k = s.h / LADDER.railY; return { x: LADDER.railX + LADDER.dir * LADDER.lean * (1 - k), y: s.h, z: s.z, face: '+x' }; };
export const ladderFoot = (s) => ({ x0: LADDER.railX - LADDER.lean, x1: LADDER.railX, z0: s.z - LADDER.w / 2, z1: s.z + LADDER.w / 2 });

// ============================================================
// הכספת: חוגה 0–9, שלוש ספרות, משוב לכל ספרה
// ============================================================
export const DIAL_T = 0.22, DOOR_T = 1.6;
export const safeInit = (v) => ({ open: !!v?.open, paid: !!v?.paid, i: 0, set: [0, 0, 0], marks: v?.open ? ['hit', 'hit', 'hit'] : [null, null, null], turn: 0, from: 0, turnAt: null, openAt: null, tries: num(v?.tries, 0), seen: [...(v?.seen || [])] });
export const safeSave = (s) => ({ open: s.open, paid: s.paid, tries: s.tries, seen: s.seen });
const cyc = (a, b) => { const d = Math.abs(a - b) % 10; return Math.min(d, 10 - d); };
export const digitFeel = (i, d) => { const e = cyc(SAFE.digits[i], d); return e === 0 ? 'hit' : e === 1 ? 'near' : 'far'; };
export function safeAct(s, a, t) {
  if (a.type === 'loot') return s.open && a.id === 'coin' && !s.paid ? res({ ...s, paid: true }, { type: 'show', view: 'coin' }, { type: 'money', amount: SAFE.money }, { type: 'say', text: SAFE.thanks }, A('safe_coin'))
    : res(s, ...(s.open ? [{ type: 'show', view: a.id === 'coin' ? 'coin' : 'certificate' }] : []));
  if (s.open) return res(s);
  switch (a.type) {
    case 'turn': {
      const d = Math.sign(num(a.dir, 0)); if (!d) return res(s);
      const set = [...s.set], marks = [...s.marks]; set[s.i] = (set[s.i] + d + 10) % 10; marks[s.i] = null;
      return res({ ...s, set, marks, from: dialAngle(s, t), turn: s.turn + d, turnAt: t }, { type: 'sound', id: 'dial_tick' });
    }
    case 'pick': { // בחירת החלון (0..2)
      const i = clamp(Math.trunc(num(a.i, s.i)), 0, 2);
      return res({ ...s, i, from: dialAngle(s, t), turn: nearestTurn(s.turn, s.set[i]), turnAt: t });
    }
    case 'set': { // קובעים את הספרה: משוב, וממשיכים לחלון הבא שעוד לא נכון
      const f = digitFeel(s.i, s.set[s.i]), marks = [...s.marks]; marks[s.i] = f;
      const n = { ...s, marks, tries: s.tries + (f === 'hit' ? 0 : 1) }, out = [{ type: 'sound', id: 'safe_' + f }, { type: 'say', text: SAFE.feel[f] }];
      if (marks.every((m) => m === 'hit')) return res({ ...n, open: true, openAt: t }, ...out, { type: 'sound', id: 'safe_door' }, { type: 'say', text: SAFE.opened }, A('safe_open'));
      if (f === 'hit') { const i = [1, 2].map((k) => (s.i + k) % 3).find((k) => marks[k] !== 'hit'); n.i = i; n.from = dialAngle(s, t); n.turn = nearestTurn(s.turn, s.set[i]); n.turnAt = t; }
      return res(n, ...out);
    }
    case 'clue': return s.seen.includes(a.id) || !SAFE.clues.some((c) => c.id === a.id) ? res(s) : res({ ...s, seen: [...s.seen, a.id] });
    default: return res(s);
  }
}
const nearestTurn = (turn, d) => { const c = ((turn % 10) + 10) % 10; let e = d - c; if (e > 5) e -= 10; if (e < -5) e += 10; return turn + e; };
// הזווית של החוגה ברדיאנים (חיובי = נגד השעון, מול הפנים). הספרה שנבחרה נמצאת למעלה, מול המשולש
export function dialAngle(s, t) { const to = s.turn * Math.PI / 5; return s.turnAt === null ? to : s.from + (to - s.from) * ease((t - s.turnAt) / DIAL_T); }
export const safeDoor = (s, t) => (!s.open ? 0 : s.openAt === null ? 1 : ease((t - s.openAt) / DOOR_T));
// אילו שאלות בפתק כבר פתורות: לפי המסמכים שנקראו
export const safeClues = (read) => SAFE.clues.map((c) => ({ ...c, known: read.includes(c.doc) }));

// ============================================================
// מגירת השטר (משימות 25–26): נעולה / פתוחה / ריקה, נשלטת מבחוץ
// ============================================================
export const deedInit = (v) => ({ state: ['open', 'taken'].includes(v?.state) ? v.state : 'locked', at: null });
export const deedSave = (s) => ({ state: s.state });
// state: 'open' | 'taken' | null (נועל)
export function deedSet(s, state, t) {
  const n = state === 'open' || state === 'taken' ? state : 'locked';
  return n === s.state ? res(s) : res({ state: n, at: t }, { type: 'sound', id: n === 'locked' ? 'drawer_close' : n === 'open' ? 'drawer' : 'paper' });
}
export const deedTry = (s) => res(s, { type: 'sound', id: s.state === 'locked' ? 'drawer_locked' : 'paper' }, { type: 'say', text: s.state === 'locked' ? DEED_DRAWER.locked : s.state === 'open' ? DEED_DRAWER.open : DEED_DRAWER.empty });
// pull — כמה המגירה בחוץ; file — התיק בפנים (נעולה: לא רואים)
export const deedPose = (s, t) => { const k = s.at === null ? 1 : ease((t - s.at) / 0.5); return { pull: s.state === 'locked' ? (s.at === null ? 0 : 1 - k) : s.state === 'open' ? k : 1, file: s.state === 'open' }; };

// ============================================================
// שולחן האור: שלושה שקפים
// ============================================================
export const slidesInit = (v) => ({ on: { rail: false, river: false, streets: false }, at: { rail: null, river: null, streets: null }, all: !!v?.all });
export const slidesSave = (s) => ({ all: s.all });
export function slideToggle(s, id, t) {
  if (!SLIDES[id]) return res(s);
  const on = { ...s.on, [id]: !s.on[id] }, n = { ...s, on, at: { ...s.at, [id]: t } }, out = [{ type: 'sound', id: 'slide' }];
  if (on[id]) out.push({ type: 'say', text: SLIDES[id].text }, A('slide_' + id));
  if (on.rail && on.river && on.streets) { out.push({ type: 'say', text: SLIDES_ALL }); if (!n.all) { n.all = true; out.push(A('maps_aligned')); } }
  return res(n, ...out);
}
export const slideK = (s, id, t) => { const k = s.at[id] === null ? 1 : ease((t - s.at[id]) / 0.7); return s.on[id] ? k : s.at[id] === null ? 0 : 1 - k; };

// ============================================================
// המכבש: מסובבים, נלחץ, ויוצאת מודעה
// ============================================================
export const PRESS_T = 5.2;
export const pressInit = () => ({ at: null, next: 0, sheet: -1 });
export const pressStart = (s, t) => (s.at !== null && t - s.at < PRESS_T ? res(s) : res({ at: t, next: (s.next + 1) % POSTERS.length, sheet: s.next }, { type: 'sound', id: 'press' }, A('press')));
export function pressTick(s, t) { return s.at !== null && t - s.at >= PRESS_T ? res({ ...s, at: null }, { type: 'show', view: 'poster', index: s.sheet }) : res(s); }
export function pressPose(s, t) {
  const d = s.at === null ? 0 : clamp(t - s.at, 0, PRESS_T), seg = (a, b) => ease((d - a) / (b - a));
  return { roller: seg(0, 0.8) - seg(0.8, 1.6), wheel: (seg(1.6, 2.8) - seg(3.2, 4.2)) * Math.PI * 2, plate: seg(1.6, 2.8) - seg(3.2, 4.2), sheet: seg(4.2, PRESS_T), busy: s.at !== null };
}

// ============================================================
// אורות השורות
// ============================================================
export const lightsInit = (v) => ({ on: LIGHTS.rows.map((_, i) => v?.on?.[i] !== false), at: LIGHTS.rows.map(() => null), auto: null });
export const lightsSave = (s) => ({ on: s.on });
export function setRowLight(s, i, on, t) {
  if (!(i >= 0 && i < s.on.length) || s.on[i] === !!on) return res(s);
  const a = [...s.on], at = [...s.at]; a[i] = !!on; at[i] = t;
  return res({ ...s, on: a, at }, { type: 'sound', id: on ? 'light_on' : 'light_off' });
}
export const lightsAuto = (s, on, t) => ({ ...s, auto: on ? { next: t + LIGHTS.autoEvery } : null });
export const lightsAll = (s, t) => ({ ...s, on: s.on.map(() => true), at: s.at.map((v, i) => (s.on[i] ? v : t)), auto: null });
// playerRow — השורה שהשחקן נמצא לידה: לא מכבים אותה עליו, מדלגים לבאה
export function lightsTick(s, t, playerRow = -1) {
  if (!s.auto || t < s.auto.next) return res(s);
  const left = LIGHTS.autoOrder.filter((i) => s.on[i]), keep = LIGHTS.autoOrder.at(-1);
  const can = left.filter((i) => i !== keep);
  if (!can.length) return res({ ...s, auto: null });
  const i = can.find((k) => k !== playerRow);
  const n = { ...s, auto: { next: t + LIGHTS.autoEvery } };
  return i === undefined ? res(n) : setRowLight(n, i, false, t);
}
export const rowLightK = (s, i, t) => { const k = s.at[i] === null ? 1 : ease((t - s.at[i]) / 0.6); return s.on[i] ? k : 1 - k; };
export function rowAt(x, z) { if (z < 12 || z > 23.4) return -1; let b = -1, d = 1.8; for (const r of LIGHTS.rows) { const e = Math.abs(FACES_X[r.row] - x); if (e < d) { d = e; b = r.row; } } return b; }
const FACES_X = LIGHTS.rows.map((r) => { const f = Object.values(FACES).filter((q) => q.row === r.row && q.topic !== 'news'); return (f[0].x + f[1].x) / 2; });

// ============================================================
// השעון, שעות הפתיחה והאנשים
// ============================================================
// זוויות המחוגים ברדיאנים, עם כיוון השעון, מ-12 (0). tod — שעה בעשרוני
export const clockHands = (tod) => { const h = ((num(tod, 0) % 24) + 24) % 24; return { hour: ((h % 12) / 12) * Math.PI * 2, minute: (h % 1) * Math.PI * 2 }; };
export const isOpen = (tod) => tod >= HOURS.open && tod < HOURS.close;
const inHours = ([a, b], h) => (a < b ? h >= a && h < b : h >= a || h < b);
// מחוץ לשעות אפשר להיכנס בכל זאת; רק האנשים מתחלפים. במשימה 11 הארכיונאי והכורך נשארים עד הסוף
export const peopleAt = (tod, mission = null) => PEOPLE.filter((p) => !(p.notDuring || []).includes(mission) && (mission === 'm11' ? p.id !== 'guard' && (p.id === 'clerk' || p.id === 'binder' || inHours(p.hours, tod)) : inHours(p.hours, tod))).map((p) => p.id);

// תנוחה של כל אדם לפי הזמן. מחזיר {act, k} ולמי שהולך גם {x, z, face, moving, carry}
const ROUTE = (() => { const seg = []; let T = 0; const v = 0.95;
  RETURN_ROUTE.forEach((p, i) => { const q = RETURN_ROUTE[(i + 1) % RETURN_ROUTE.length]; if (p.wait) { seg.push({ t0: T, t1: T + p.wait, p, q: p }); T += p.wait; } const d = Math.hypot(q.x - p.x, q.z - p.z); seg.push({ t0: T, t1: T + d / v, p, q, walk: true, after: i }); T += d / v; });
  return { seg, T }; })();
export const ROUTE_T = ROUTE.T;
const faceOf = (dx, dz) => (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? '+x' : '-x') : dz > 0 ? '+z' : '-z');
export function personPose(id, t, st = {}) {
  const cycle = (T, a) => { const u = ((t % T) + T) % T; return u < a ? Math.sin((u / a) * Math.PI) : 0; };
  switch (id) {
    case 'clerk': {
      const g = st.enterAt === undefined || st.enterAt === null ? -1 : t - st.enterAt; // המחווה בכניסה: מביט בשעון, מצביע על המדפים
      if (g >= 0 && g < 1.8) return { act: 'look_clock', k: Math.sin((g / 1.8) * Math.PI) };
      if (g >= 1.8 && g < 4.6) return { act: 'point_shelves', k: Math.sin(((g - 1.8) / 2.8) * Math.PI) };
      const k = cycle(17, 2.6); return k > 0 ? { act: 'look_clock', k } : { act: 'write', k: (t * 1.4) % 1 };
    }
    case 'researcher': { const k = cycle(11, 1.2); return k > 0 ? { act: 'turn_page', k } : { act: 'read', k: Math.sin(t * 0.35) * 0.5 + 0.5 }; }
    case 'avrech': return { act: 'trace_map', k: Math.sin(t * 0.5) * 0.5 + 0.5 };
    case 'binder': { const u = t % 12; return u < 7 ? { act: 'sew', k: (t * 0.8) % 1 } : { act: 'hammer', k: Math.abs(Math.sin(t * 5)) }; }
    case 'guard': { const k = cycle(23, 2); return k > 0 ? { act: 'look_clock', k } : { act: 'read', k: Math.sin(t * 0.3) * 0.5 + 0.5 }; }
    case 'returner': {
      const u = ((t % ROUTE.T) + ROUTE.T) % ROUTE.T, g = ROUTE.seg.find((q) => u < q.t1) || ROUTE.seg.at(-1), k = (u - g.t0) / (g.t1 - g.t0);
      if (!g.walk) return { act: g.p.act, k: Math.sin(k * Math.PI), x: g.p.x, z: g.p.z, face: g.p.face, moving: false, carry: g.p.act === 'put' || k > 0.5 };
      return { act: 'walk', k: (t * 1.6) % 1, x: g.p.x + (g.q.x - g.p.x) * k, z: g.p.z + (g.q.z - g.p.z) * k, face: faceOf(g.q.x - g.p.x, g.q.z - g.p.z), moving: true, carry: g.after < RETURN_ROUTE.length - 1 };
    }
    default: return { act: 'idle', k: 0 };
  }
}

// ============================================================
// הכול יחד: מצב אחד, שמירה וטעינה
// ============================================================
export const archiveInit = (v = {}) => { v = v && typeof v === 'object' ? v : {}; return { find: findInit(v.find), reader: readerInit(v.reader), catalog: catalogInit(), ladder: ladderInit(v.ladder), safe: safeInit(v.safe), deed: deedInit(v.deed), slides: slidesInit(v.slides), press: pressInit(), lights: lightsInit(v.lights) }; };
export const archiveSave = (s) => ({ v: 1, find: findSave(s.find), reader: readerSave(s.reader), ladder: ladderSave(s.ladder), safe: safeSave(s.safe), deed: deedSave(s.deed), slides: slidesSave(s.slides), lights: lightsSave(s.lights) });
// פקודות מבחוץ (מכונות 66 ו-67), במקום אחד
export function archiveCommand(s, id, arg, t) {
  const put = (k, r) => ({ s: { ...s, [k]: r.s }, out: r.out });
  switch (id) {
    case 'm11_begin': return put('find', findAct(s.find, { type: 'begin' }, t));
    case 'm11_end': return put('find', findAct(s.find, { type: 'end' }, t));
    case 'logbook_line': return put('find', findAct(s.find, { type: 'logbook_line', line: arg }, t));
    case 'row_light': return put('lights', setRowLight(s.lights, arg?.i, arg?.on, t));
    case 'row_lights_auto': return { s: { ...s, lights: arg ? lightsAuto(s.lights, true, t) : lightsAuto(s.lights, false, t) }, out: [] };
    case 'row_lights_all': return { s: { ...s, lights: lightsAll(s.lights, t) }, out: [] };
    case 'deed_drawer': return put('deed', deedSet(s.deed, arg, t));
    default: return { s, out: [] };
  }
}
export { FLAGS };
