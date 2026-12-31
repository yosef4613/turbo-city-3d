// העירייה (מכונה 63) — הלוגיקה: הליכה בשתי קומות, פקודות ושמירה, תור המספרים, השירותים, המועצה, ראש העיר, ספר האורחים,
// ודגם העיר שנבנה מנתוני העולם. פונקציות טהורות, הזמן (t, בשניות) תמיד פרמטר. בלי three ובלי DOM.
import { FLOORS, STAIR, PEOPLE, SEES, ITEMS } from './cityhall_data.js';
import { FLAGS, SERVICES, BIZ_NAMES, LOST_ITEMS, QUEUE_TEXT, PROPOSALS, MEMBERS, MAYOR_QUESTIONS, PLACE_NOTES, GUEST_BOOK, DESK_TEXT } from './cityhall_text.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const has = (flags, f) => !!(flags && flags[f]);

/* ===================== הליכה ===================== */
export const STEP_MAX = 0.4; // כמה אפשר לעלות או לרדת בצעד אחד
export const stairY = (z) => STAIR.y0 + (STAIR.y1 - STAIR.y0) * clamp((z - STAIR.z0) / (STAIR.z1 - STAIR.z0), 0, 1);
/** גובה הרצפה בנקודה (x,z) למי שנמצא עכשיו בגובה y; ‏null — אין שם רצפה (קיר, מעקה, אוויר) */
export function groundAt(x, z, y = 0) {
  let best = null;
  for (const f of FLOORS) {
    if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
    const g = f.ramp ? stairY(z) : f.y;
    if (Math.abs(g - y) > STEP_MAX) continue;
    if (best === null || Math.abs(g - y) < Math.abs(best - y)) best = g;
  }
  return best;
}

/* ===================== מצב, פקודות מבחוץ ושמירה ===================== */
const EXT0 = () => ({ signing: null, deed: false, mayorHidden: false, staffHidden: false });
const SAVE0 = () => ({ nTicket: 40, served: {}, bizName: '', permit: false, map: false, lost: 0, votes: {}, asked: [], guest: false, marked: '' });
export const stateNew = () => ({ ext: EXT0(), ticket: null, talk: null, mini: { place: 0 }, save: SAVE0() });
export const SIGNING = ['ready', 'pen_up', 'pen_down', 'cancelled'];
export function command(st, id, value) {
  const set = (k, v) => ({ ...st, ext: { ...st.ext, [k]: v } });
  if (id === 'signing') return value === null || SIGNING.includes(value) ? set('signing', value) : st;
  if (id === 'deed_placed') return typeof value === 'boolean' ? set('deed', value) : st;
  if (id === 'mayor_hidden') return typeof value === 'boolean' ? set('mayorHidden', value) : st;
  if (id === 'staff_hidden') return typeof value === 'boolean' ? set('staffHidden', value) : st;
  return st;
}
/** האירועים שהפקודה יצרה: הבונה שולח אותם ב-ctx.emit */
export const commandEvents = (before, after) => (!before.ext.deed && after.ext.deed ? ['deed_placed'] : []);
export const leave = (st) => ({ ...st, ext: EXT0(), ticket: null, talk: null });
export const save = (st) => JSON.parse(JSON.stringify(st.save));
/** טעינה: רק ערכים תקינים; פקודות, תור ושיחה שהיו באמצע לא נשמרים */
export function load(raw) {
  const st = stateNew(), r = raw && typeof raw === 'object' ? raw : {};
  const num = (x, v) => (Number.isFinite(x) && x >= 0 ? Math.floor(x) : v);
  const served = {}; for (const s of SERVICES) if (num(r.served?.[s.id], 0)) served[s.id] = num(r.served[s.id], 0);
  const votes = {};
  for (const p of PROPOSALS) { const v = r.votes?.[p.id]; if (v && (v.choice === 'yes' || v.choice === 'no')) votes[p.id] = { ...tally(p.id, v.choice), day: num(v.day, 0) }; }
  st.save = {
    nTicket: num(r.nTicket, 40), served, bizName: BIZ_NAMES.includes(r.bizName) ? r.bizName : '', permit: !!r.permit, map: !!r.map, lost: num(r.lost, 0), votes,
    asked: Array.isArray(r.asked) ? [...new Set(r.asked.filter((q) => MAYOR_QUESTIONS.some((m) => m.id === q)))] : [], guest: !!r.guest, marked: typeof r.marked === 'string' && PLACE_NOTES[r.marked] ? r.marked : '',
  };
  return st;
}

/* ===================== תור המספרים ===================== */
export const AHEAD = 3; // כמה אנשים לפניכם
export const waitFor = (n) => 8 + ((n * 5) % 13); // 8 עד 20 שניות
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
export const serviceById = (id) => SERVICES.find((s) => s.id === id);
export function takeTicket(st, serviceId, t) {
  const s = serviceById(serviceId);
  if (!s) return { st, ok: false, why: 'service' };
  if (st.ticket) return { st, ok: false, why: 'has', text: QUEUE_TEXT.has };
  const n = st.save.nTicket + 1;
  return { ok: true, text: fill(QUEUE_TEXT.ticket, { n, c: s.counter }), st: { ...st, ticket: { n, service: serviceId, counter: s.counter, t0: t, wait: waitFor(n) }, save: { ...st.save, nTicket: n } } };
}
/** מה על הלוח בזמן t: {now — המספר שנקרא, counter, mine, ready, left, history} */
export function queueView(st, t) {
  const k = st.ticket;
  if (!k) { const now = st.save.nTicket; return { now, counter: (now % 4) + 1, mine: null, ready: false, left: 0, history: [1, 2, 3].map((i) => ({ n: now - i, counter: ((now - i) % 4) + 1 })) }; }
  const step = clamp(Math.floor((Math.max(0, t - k.t0) / k.wait) * AHEAD + 1e-9), 0, AHEAD), now = k.n - AHEAD + step, ready = step === AHEAD;
  const at = (m) => (m === k.n ? k.counter : (m % 4) + 1);
  return { now, counter: at(now), mine: k.n, mineCounter: k.counter, ready, left: Math.max(0, k.wait - (t - k.t0)), history: [1, 2, 3].map((i) => ({ n: now - i, counter: at(now - i) })) };
}
/** קבלת שירות בדלפק. choice — לשם העסק: אחד מ-BIZ_NAMES. → {st, ok, why, text, gives} */
export function serve(st, counter, t, { choice = null, flags = {} } = {}) {
  const k = st.ticket;
  if (!k) return { st, ok: false, why: 'noTicket', text: QUEUE_TEXT.noTicket };
  if (k.counter !== counter) return { st, ok: false, why: 'wrong', text: fill(QUEUE_TEXT.wrong, { c: k.counter }) };
  const v = queueView(st, t);
  if (!v.ready) return { st, ok: false, why: 'early', text: fill(QUEUE_TEXT.early, { now: v.now }) };
  const s = serviceById(k.service), sv = { ...st.save, served: { ...st.save.served, [s.id]: (st.save.served[s.id] || 0) + 1 } };
  let text = s.done, gives = s.id;
  if (s.id === 'biz') {
    if (!BIZ_NAMES.includes(choice)) return { st, ok: false, why: 'choose', options: BIZ_NAMES };
    sv.bizName = choice; text = fill(s.done, { name: choice });
  } else if (s.id === 'map') sv.map = true;
  else if (s.id === 'permit') { sv.permit = true; if (has(flags, FLAGS.done)) text = 'אישור להשתתף בפסטיבל הבא: מאושר. מקדימים, כל הכבוד.'; }
  else { text = fill(s.done, { item: LOST_ITEMS[sv.lost % LOST_ITEMS.length] }); sv.lost += 1; }
  return { st: { ...st, ticket: null, save: sv }, ok: true, text, gives };
}

/* ===================== המועצה ===================== */
/** ספירת הקולות: המתלבט מצטרף לבחירה של השחקן */
export function tally(propId, choice) {
  const p = PROPOSALS.find((q) => q.id === propId), yes = [], no = [], why = {};
  let swing = null;
  for (const m of MEMBERS) {
    const v = p.votes[m.id];
    if (v.vote === 's') { swing = m.id; (choice === 'yes' ? yes : no).push(m.id); why[m.id] = v.why[choice === 'yes' ? 0 : 1]; }
    else { (v.vote === 'y' ? yes : no).push(m.id); why[m.id] = v.why; }
  }
  return { choice, yes, no, swing, why, passed: yes.length > no.length };
}
export function vote(st, propId, choice, day = 1) {
  if (!PROPOSALS.some((p) => p.id === propId) || (choice !== 'yes' && choice !== 'no')) return { st, ok: false, why: 'bad' };
  if (st.save.votes[propId]) return { st, ok: false, why: 'already', result: st.save.votes[propId] };
  const result = { ...tally(propId, choice), day };
  return { ok: true, result, st: { ...st, save: { ...st.save, votes: { ...st.save.votes, [propId]: result } } } };
}
export const openProposals = (st) => PROPOSALS.filter((p) => !st.save.votes[p.id]);
/** שורות לוח ההצבעות, לפי הסדר שבו הצביעו */
export const boardRows = (st) => Object.entries(st.save.votes).map(([id, r]) => ({ id, title: PROPOSALS.find((p) => p.id === id).title, yes: r.yes.length, no: r.no.length, passed: r.passed }));

/* ===================== ראש העיר ===================== */
const fits = (flags, x) => (!x.need || has(flags, x.need)) && (!x.until || !has(flags, x.until));
export const mayorQuestions = (flags = {}) => MAYOR_QUESTIONS.filter((q) => fits(flags, q));
export const versionFor = (q, flags = {}) => [...q.versions].reverse().find((v) => fits(flags, v));
export function mayorAsk(st, qid, flags = {}) {
  const q = mayorQuestions(flags).find((x) => x.id === qid);
  if (!q) return { st, ok: false };
  const asked = st.save.asked.includes(qid) ? st.save.asked : [...st.save.asked, qid];
  return { ok: true, st: { ...st, talk: { q: qid, parts: versionFor(q, flags).parts, i: 0 }, save: { ...st.save, asked } } };
}
export const mayorView = (st) => (st.talk ? { text: st.talk.parts[st.talk.i], n: st.talk.i + 1, of: st.talk.parts.length, last: st.talk.i === st.talk.parts.length - 1 } : null);
export const mayorNext = (st) => (!st.talk ? st : st.talk.i + 1 < st.talk.parts.length ? { ...st, talk: { ...st.talk, i: st.talk.i + 1 } } : { ...st, talk: null });
export const mayorExit = (st) => ({ ...st, talk: null });

/* ===================== ספר האורחים, שולחן החתימה ===================== */
export function signGuest(st) {
  if (st.save.guest) return { st, ok: false, text: GUEST_BOOK.again };
  return { ok: true, text: GUEST_BOOK.signed, st: { ...st, save: { ...st.save, guest: true } } };
}
export const guestEntries = (st) => GUEST_BOOK.entries.concat(st.save.guest ? [[st.save.bizName || GUEST_BOOK.mine[0], GUEST_BOOK.mine[1]]] : []);
/** מה על שולחן החתימה: contract: null | folder | open | torn · pen: null | table | hand · deed: null | table | wall */
export function deskView(st, flags = {}) {
  const sig = st.ext.signing, saved = has(flags, FLAGS.saved), sale = has(flags, FLAGS.sale);
  const contract = sig === 'cancelled' ? 'torn' : sig ? 'open' : saved ? null : sale ? 'open' : 'folder';
  const pen = sig === 'pen_up' ? 'hand' : sig ? 'table' : saved ? null : 'table';
  const deed = st.ext.deed ? (saved ? 'wall' : 'table') : saved ? 'wall' : null;
  return { contract, pen, deed };
}
export function deskText(v) { return v.deed === 'table' ? DESK_TEXT.deed : v.deed === 'wall' && !v.contract ? DESK_TEXT.framed : v.contract === 'torn' ? DESK_TEXT.torn : v.contract === 'open' ? DESK_TEXT.contract : DESK_TEXT.folder; }
/** האם חפץ מוצג */
export function visible(item, st, flags = {}) {
  if (!item.show) return true;
  const v = deskView(st, flags);
  if (item.show === 'saved') return has(flags, FLAGS.saved);
  if (item.show === 'deed') return v.deed === 'table';
  return item.kind === 'gold_pen' ? v.pen === 'table' : v.contract !== null;
}
export const actionOpen = (a, flags = {}) => a.show !== 'saved' || has(flags, FLAGS.saved);

/* ===================== האנשים ===================== */
export const MAYOR_OUT = ['m26', 'm29', 'm30']; // במשימה 26 המשימה מציבה אותו; ב-29 וב-30 הוא בכיכר
export function mayorShown(st, activeId) { return !st.ext.mayorHidden && !st.ext.signing && !MAYOR_OUT.includes(activeId); }
/** איפה עומד אדם שעובר בין נקודות */
export function spotAt(person, t) {
  const L = person.spots;
  if (!L) return { i: 0, spot: person, left: Infinity };
  const all = L.reduce((a, s) => a + s.sec, 0); let k = ((t % all) + all) % all;
  for (let i = 0; i < L.length; i++) { if (k < L[i].sec) return { i, spot: L[i], left: L[i].sec - k }; k -= L[i].sec; }
  return { i: 0, spot: L[0], left: L[0].sec };
}
/** כל מי שמצויר כשהשחקן בחדר room */
export function peopleAt(st, t, { room = 'hall', activeId = null } = {}) {
  const see = SEES[room] || [room];
  return PEOPLE.filter((p) => see.includes(p.room) && (p.id !== 'mayor' || mayorShown(st, activeId)) && !(p.staff && st.ext.staffHidden))
    .map((p) => { const s = spotAt(p, t).spot; return { ...p, x: s.x, z: s.z, ry: s.ry, seat: p.spots ? s.seat : p.seat }; });
}
/** תנועת הידיים של ראש העיר בזמן האימון: k = 0..1 כמה הן גבוהות, turn = סיבוב קל */
export const mayorGesture = (t) => ({ k: 0.5 + 0.5 * Math.sin(t * 1.7) * Math.sin(t * 0.43 + 1), turn: 0.35 * Math.sin(t * 0.31), pause: t % 14 > 12 });
export const chandelierSway = (t) => 0.012 * Math.sin(t * 0.9);
/** החדר שבו נמצאת הנקודה */
export function roomAt(rooms, x, z, y) { return rooms.find((r) => Math.abs(r.y - y) < 1.5 && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) || null; }
export const itemById = (id) => ITEMS.find((i) => i.id === id);

/* ===================== דגם העיר =====================
   מטרים של העולם (X מזרח, Z דרום) → מטרים של הדגם סביב מרכז השולחן. הדגם מסובב ב-180°:
   מי שעומד בעוגן city_model ומביט אל +z רואה את הצפון רחוק ואת המזרח מימין. */
export const MODEL_PLACES = ['city_hall', 'city_square', 'archive', 'radio_station', 'garage_turbo', 'mega_motors', 'police_hq', 'hospital', 'fire_station', 'mall', 'old_town_market', 'science_museum', 'sky_tower', 'stadium', 'racetrack', 'airport_terminal', 'port_gate', 'island_harbor', 'lighthouse', 'marina', 'beach', 'promenade', 'hills_lookout'];
export const MODEL_SIZE = 7, MODEL_BUDGET = 9000;
export const MODEL_COLORS = ['#d5c99f', '#4f8fb3', '#ead79e', '#8fae66', '#5d5348', '#8a6a48', '#efe0c0', '#c2694a', '#9fb4c6', '#b9b3a6', '#efece4', '#d8b98c', '#56758c', '#f5f2ea', '#c23a2b', '#6b4a33', '#dcc4a0', '#ae5b3e'];
const C = { land: 0, water: 1, sand: 2, park: 3, road: 4, pier: 5, house: 6, old: 7, tower: 8, port: 9, white: 10, civic: 11, high: 12, lhWhite: 13, lhRed: 14, edge: 15, house2: 16, old2: 17 };
const WORLD = 4000, K = MODEL_SIZE / WORLD, KV = K * 2.6; // הגובה מוגזם, כמו בדגמים אמיתיים
export const toModel = (X, Z) => [-(X - WORLD / 2) * K, -(Z - WORLD / 2) * K];

// חיתוך מצולע לריבוע המפה (סאת'רלנד־הודג'מן)
function clipSquare(poly) {
  let P = poly;
  for (const [ax, lim, keepLess] of [[0, 0, false], [0, WORLD, true], [1, 0, false], [1, WORLD, true]]) {
    const out = [], inside = (p) => (keepLess ? p[ax] <= lim : p[ax] >= lim);
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], ia = inside(a), ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) { const k = (lim - a[ax]) / (b[ax] - a[ax]); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
    }
    P = out;
    if (!P.length) break;
  }
  return P;
}
// דוגלס־פויקר
function simplifyLine(pts, tol) {
  if (pts.length < 3) return pts;
  const a = pts[0], b = pts[pts.length - 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  let far = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) { const p = pts[i], d = L ? Math.abs((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / L : Math.hypot(p[0] - a[0], p[1] - a[1]); if (d > far) { far = d; at = i; } }
  return far > tol ? simplifyLine(pts.slice(0, at + 1), tol).slice(0, -1).concat(simplifyLine(pts.slice(at), tol)) : [a, b];
}
function simplifyRing(ring, tol) {
  if (ring.length < 8) return ring;
  const h = ring.length >> 1;
  return simplifyLine(ring.slice(0, h + 1), tol).slice(0, -1).concat(simplifyLine(ring.slice(h).concat([ring[0]]), tol).slice(0, -1));
}
export const polyArea = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
// חיתוך אוזניים
export function earClip(poly) {
  const P = poly.filter((p, i) => { const q = poly[(i + 1) % poly.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; });
  if (P.length < 3) return [];
  const sign = polyArea(P) > 0 ? 1 : -1, idx = P.map((_, i) => i), out = [];
  const cross = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * sign;
  let guard = 0;
  while (idx.length > 3 && guard++ < 4000) {
    let cut = -1;
    for (let i = 0; i < idx.length; i++) {
      const a = P[idx[(i + idx.length - 1) % idx.length]], b = P[idx[i]], c = P[idx[(i + 1) % idx.length]];
      if (cross(a, b, c) <= 1e-9) continue;
      if (idx.some((j) => { const p = P[j]; return p !== a && p !== b && p !== c && cross(a, b, p) > 1e-9 && cross(b, c, p) > 1e-9 && cross(c, a, p) > 1e-9; })) continue;
      cut = i; break;
    }
    if (cut < 0) { // נקודה על קו ישר או מגע של המצולע בעצמו: מסירים את הקודקוד השטוח ביותר
      let best = 0, bv = Infinity;
      for (let i = 0; i < idx.length; i++) { const v = Math.abs(cross(P[idx[(i + idx.length - 1) % idx.length]], P[idx[i]], P[idx[(i + 1) % idx.length]])); if (v < bv) { bv = v; best = i; } }
      idx.splice(best, 1); continue;
    }
    out.push([P[idx[(cut + idx.length - 1) % idx.length]], P[idx[cut]], P[idx[(cut + 1) % idx.length]]]);
    idx.splice(cut, 1);
  }
  if (idx.length === 3) out.push([P[idx[0]], P[idx[1]], P[idx[2]]]);
  return out;
}

 // מעל זה בניין נשאר לבדו
// כניסה פנימה של מצולע: כל צלע זזה d מטרים אל תוך המצולע. null אם המצולע קטן או מתקפל
export function inset(poly, d) {
  const sg = polyArea(poly) > 0 ? 1 : -1, n = poly.length, out = [];
  const dir = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
  for (let i = 0; i < n; i++) {
    const p = poly[i], u = dir(poly[(i + n - 1) % n], p), v = dir(p, poly[(i + 1) % n]);
    const n1 = [-u[1] * sg, u[0] * sg], n2 = [-v[1] * sg, v[0] * sg], k = Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    out.push([p[0] + ((n1[0] + n2[0]) * d) / k, p[1] + ((n1[1] + n2[1]) * d) / k]);
  }
  for (let i = 0; i < n; i++) { const u = dir(poly[i], poly[(i + 1) % n]), v = dir(out[i], out[(i + 1) % n]); if (u[0] * v[0] + u[1] * v[1] < 0) return null; }
  return polyArea(out) * sg > 0 ? out : null;
}
const STYLE_COLOR = { stone: C.old, tower: C.tower, glass: C.tower, office: C.tower, warehouse: C.port, containers: C.port, hangar: C.port, control_tower: C.port, terminal: C.white, white: C.white, villa: C.white, civic: C.civic, hall: C.civic, stadium: C.civic, hospital: C.white, mall: C.civic };
const HIGH = 45; // מעל זה בניין עומד בנפרד, מעל הגוש שלו
const FILL = 0.14; // בלוק שהבניינים מכסים בו פחות מזה (שדות, גבעות) — מציגים את הבניינים עצמם
const inPoly = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > p[1] !== P[j][1] > p[1] && p[0] < ((P[j][0] - P[i][0]) * (p[1] - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const areaOf = (b) => Math.abs(polyArea(b.poly));
const mainStyle = (list) => { const m = {}; for (const b of list) m[b.style] = (m[b.style] || 0) + areaOf(b); return Object.entries(m).sort((a, b) => b[1] - a[1])[0][0]; };
const meanH = (list) => list.reduce((a, b) => a + b.h * areaOf(b), 0) / list.reduce((a, b) => a + areaOf(b), 0);
// תיבה אחת שמקיפה כמה בניינים, בכיוון הצלע הארוכה ביניהם
function around(list) {
  let ang = 0, big = 0;
  for (const b of list) for (let i = 0; i < b.poly.length; i++) { const p = b.poly[i], q = b.poly[(i + 1) % b.poly.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L > big) { big = L; ang = Math.atan2(q[1] - p[1], q[0] - p[0]); } }
  const c = Math.cos(ang), s = Math.sin(ang), u = [], v = [];
  for (const b of list) for (const p of b.poly) { u.push(p[0] * c + p[1] * s); v.push(-p[0] * s + p[1] * c); }
  const u0 = Math.min(...u), u1 = Math.max(...u), v0 = Math.min(...v), v1 = Math.max(...v);
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([x, y]) => [x * c - y * s, x * s + y * c]);
}
// מפשט מצולע של בלוק עד שנשארות לכל היותר 7 פינות
const fewer = (ring, tol) => { let r = ring, t = tol; for (let i = 0; i < 6; i++, t *= 1.5) { r = simplifyRing(ring, t); if (r.length <= 7) break; } return r; };
const turn = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
export const crosses = (P) => P.some((a, i) => P.some((c, j) => { const b = P[(i + 1) % P.length], d = P[(j + 1) % P.length]; return j > i + 1 && !(i === 0 && j === P.length - 1) && turn(a, b, c) !== turn(a, b, d) && turn(c, d, a) !== turn(c, d, b); }));
const sharp = (P) => P.some((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]]; return (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1) > 0.77; }); // פינה חדה מ-40 מעלות
// הגושים של העיר: {pts (מטרים בעולם), h, color}. בלוק בנוי → מצולע הבלוק עצמו (פחות הכביש); השאר → תיבות לפי קרבה
function* cityBoxes(world, cell, tol) {
  const byBlock = new Map(), loose = [], boxes = [];
  for (const b of world.buildings) {
    if (b.north) continue; // הצפון (r8-north) — מחוץ לשולחן הדגם
    if (b.style === 'lighthouse') continue;
    if (b.block == null) loose.push(b); else { if (!byBlock.has(b.block)) byBlock.set(b.block, []); byBlock.get(b.block).push(b); }
  }
  let n = 0;
  for (const [id, list] of byBlock) {
    if (++n % 12 === 0) yield;
    const block = world.blocks[id], low = list.filter((b) => b.h < HIGH), covered = list.reduce((a, b) => a + areaOf(b), 0) / Math.abs(polyArea(block.poly));
    const wet = world.water.river.some((p) => inPoly(p, block.poly)); // הנהר עובר בתוך הבלוק: אין להניח עליו גוש
    let shape = !wet && covered >= FILL && low.length >= 3 ? inset(fewer(block.poly, tol), 9) : null;
    if (shape && (crosses(shape) || sharp(shape))) shape = null; // מצולע מתקפל או עם שפיץ נראה כמו שבר: עדיף תיבות
    if (!shape) { loose.push(...list); continue; }
    boxes.push({ pts: shape, h: meanH(low), color: STYLE_COLOR[mainStyle(low)] ?? C.house, alt: id % 2 });
    const tall = list.filter((b) => b.h >= HIGH).sort((a, b) => b.h - a.h)[0]; // המגדל הגבוה של הבלוק בולט מעל הגוש
    if (tall) boxes.push({ pts: around([tall]), h: tall.h, color: C.high });
  }
  const groups = new Map();
  // מגדלים: הגבוה בכל בלוק לבדו, השאר בגוש אחד — כדי שקו הרקיע יישאר בלי להכביד
  const top = new Map(); for (const b of loose) if (b.h >= HIGH && (!top.has(b.block) || b.h > top.get(b.block).h)) top.set(b.block, b);
  for (const b of loose) { const k = b.h >= HIGH ? (b.block == null || top.get(b.block) === b ? 'h' + b.id : 't' + b.block) : Math.floor(b.poly[0][0] / cell) + '_' + Math.floor(b.poly[0][1] / cell); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(b); }
  // תיבה גדולה בהרבה ממה שיש בתוכה מתכווצת אל המרכז, כדי שיישארו רווחים של רחובות
  const snug = (pts, area) => { const k = Math.min(1, Math.sqrt((area * 1.7) / Math.abs(polyArea(pts)))), c = pts.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]); return pts.map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]); };
  for (const g of groups.values()) boxes.push({ pts: snug(around(g), g.reduce((a, b) => a + areaOf(b), 0)), h: meanH(g), color: g[0].h >= HIGH ? C.high : STYLE_COLOR[mainStyle(g)] ?? C.house });
  return boxes;
}

/** דגם העיר: {size, positions (9 מספרים למשולש), colors (אינדקס ב-palette לכל משולש), triangles, counts, places} */
export function cityModel(world) {
  const g = cityModelSteps(world); let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
/** אותו חישוב בצעדים קצרים (yield בין החלקים), כדי לבנות ברקע בלי לעצור את המשחק */
export function* cityModelSteps(world) {
  const pos = [], col = [], counts = {};
  let part = 'land';
  const tri = (a, b, c, color) => { pos.push(...a, ...b, ...c); col.push(color); counts[part] = (counts[part] || 0) + 1; };
  // משולש שטוח בגובה y, תמיד פונה למעלה
  const flat = (p, q, r, y, color) => { const up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0; tri([p[0], y, p[1]], up ? [q[0], y, q[1]] : [r[0], y, r[1]], up ? [r[0], y, r[1]] : [q[0], y, q[1]], color); };
  const M = (p) => toModel(p[0], p[1]);
  const fillPoly = (poly, y, color, tol = 6) => { for (const t of earClip(simplifyRing(clipSquare(poly), tol))) flat(M(t[0]), M(t[1]), M(t[2]), y, color); };
  // תיבה: מצולע מרובע (בדגם), מ-y0 עד y1, בלי תחתית. 10 משולשים
  const prism = (pts, y0, y1, color, sideColor = color) => {
    const ccw = polyArea(pts) > 0 ? pts : [...pts].reverse(); // ב-(x,z): שטח חיובי
    for (let i = 1; i + 1 < ccw.length; i++) flat(ccw[0], ccw[i], ccw[i + 1], y1, color);
    walls(ccw, y0, y1, sideColor);
  };
  // קירות של מצולע, פונים החוצה
  const walls = (pts, y0, y1, color) => {
    const ccw = polyArea(pts) > 0 ? pts : [...pts].reverse();
    for (let i = 0; i < ccw.length; i++) { const a = ccw[i], b = ccw[(i + 1) % ccw.length]; tri([a[0], y0, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], color); tri([a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], color); }
  };
  // פס לאורך קו
  const ribbon = (line, width, y, color) => {
    for (let i = 0; i + 1 < line.length; i++) {
      const a = M(line[i]), b = M(line[i + 1]), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      if (L < 1e-4) continue;
      const nx = (-dz / L) * width / 2, nz = (dx / L) * width / 2, ex = (dx / L) * width * 0.3, ez = (dz / L) * width * 0.3; // הארכה קטנה סוגרת את המפרקים
      const p = [a[0] - ex + nx, a[1] - ez + nz], q = [b[0] + ex + nx, b[1] + ez + nz], r = [b[0] + ex - nx, b[1] + ez - nz], s = [a[0] - ex - nx, a[1] - ez - nz];
      flat(p, q, r, y, color); flat(p, r, s, y, color);
    }
  };
  const h = MODEL_SIZE / 2;
  prism([[-h, -h], [h, -h], [h, h], [-h, h]], -0.08, 0, C.land, C.edge);
  yield;
  part = 'water';
  fillPoly(world.water.sea, 0.004, C.water, 14);
  fillPoly(world.water.river, 0.006, C.water, 6);
  part = 'island';
  fillPoly(world.water.island, 0.012, C.land, 8);
  yield;
  part = 'areas';
  for (const a of world.areas) {
    const c = a.kind === 'park' ? C.park : a.kind === 'sand' ? C.sand : a.kind === 'pier' || a.kind === 'breakwater' ? C.pier : a.kind === 'plaza' ? C.sand : a.kind === 'runway' || a.kind === 'taxiway' ? C.road : a.kind === 'apron' || a.kind === 'yard' ? C.port : null;
    if (c !== null) fillPoly(a.poly, a.kind === 'runway' || a.kind === 'taxiway' ? 0.016 : a.kind === 'apron' || a.kind === 'yard' ? 0.013 : 0.015, c, 5);
  }
  yield;
  part = 'coast';
  const onEdge = (a, b) => [0, 1].some((k) => (Math.abs(a[k]) < 1 && Math.abs(b[k]) < 1) || (Math.abs(a[k] - WORLD) < 1 && Math.abs(b[k] - WORLD) < 1));
  for (const ring of [world.water.sea, world.water.island]) {
    const R = simplifyRing(clipSquare(ring), 14);
    for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; if (!onEdge(a, b)) ribbon([a, b], 0.035, 0.017, C.sand); }
  }
  yield;
  part = 'roads';
  for (const e of world.roads.edges) {
    if (e.north) continue;
    const w = e.cls === 'highway' ? 0.055 : e.cls === 'avenue' ? 0.042 : e.cls === 'street' && e.bridge ? 0.03 : 0;
    if (w) ribbon(simplifyLine(e.pts, 9), w, e.bridge ? 0.03 : 0.022, C.road);
  }
  // בניינים: אם עוברים את התקציב, מאחדים את הבודדים בתאים גדולים יותר
  part = 'buildings';
  const room = MODEL_BUDGET - col.length - 24, cost = (b) => b.pts.length - 2 + b.pts.length * 2;
  let boxes = [], used = 0;
  for (const [cell, tol] of [[45, 12], [75, 18], [90, 26], [120, 36], [160, 48], [220, 70]]) { used = cell; boxes = yield* cityBoxes(world, cell, tol); if (boxes.reduce((a, b) => a + cost(b), 0) <= room) break; }
  for (const b of boxes) {
    const color = b.alt && b.color === C.house ? C.house2 : b.alt && b.color === C.old ? C.old2 : b.color, top = 0.022 + b.h * KV, pts = b.pts.map(M);
    if (pts.length === 4) prism(pts, 0.01, top, color);
    else { for (const t of earClip(pts)) flat(t[0], t[1], t[2], top, color); walls(pts, 0.01, top, color); }
  }
  yield;
  part = 'landmarks';
  const lh = world.poi.find((p) => p.id === 'lighthouse'), [lx, lz] = toModel(lh.x, lh.z), sq = (r) => [[lx - r, lz - r], [lx + r, lz - r], [lx + r, lz + r], [lx - r, lz + r]];
  prism(sq(0.035), 0.012, 0.22, C.lhWhite); prism(sq(0.045), 0.22, 0.29, C.lhRed);
  const places = MODEL_PLACES.map((id) => {
    const p = world.poi.find((q) => q.id === id), [x, z] = toModel(p.x, p.z);
    const near = p.building != null ? world.buildings[p.building] : null;
    return { id, poi: id, name: p.name, note: PLACE_NOTES[id], x, z, y: 0.04 + (near ? near.h * KV : 0), world: [p.x, p.z] };
  });
  return { cell: used, size: MODEL_SIZE, palette: MODEL_COLORS, positions: Float32Array.from(pos), colors: Uint8Array.from(col), triangles: col.length, counts, boxes: boxes.length, places };
}
/** בחירת מקום בדגם: dir ‎±1 — מסובבים אל הבא. yaw — הסיבוב של הדגם שמביא את המקום אל הצופה (הצופה ב-‎-z) */
export function spinModel(st, mini, dir) {
  const n = mini.places.length, place = (((st.mini.place + dir) % n) + n) % n;
  return { ...st, mini: { place } };
}
export const modelYaw = (p) => Math.atan2(p.x, -p.z); // סיבוב סביב y (כמו rotation.y)
/** היעד ל-GPS: ‏ctx.api('ui').setGps(gpsTarget(mini, st)) */
export function gpsTarget(mini, st) { const p = mini.places[st.mini.place]; return { x: p.world[0], z: p.world[1], kind: 'user', label: p.name }; }
export const markPlace = (st, mini) => ({ ...st, save: { ...st.save, marked: mini.places[st.mini.place].id } });
