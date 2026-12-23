// שלב "בתוך מבנה" (type: 'room') — הכול מהנתונים, בלי קוד לסיפור. המבנים: מערכת החדרים (city/rooms, docs/v2/rooms_kit.md).
// בחוץ: "היכנס ל…" והסמן על הדלת, נכנסים בהליכה. בפנים: הדמויות והחפצים של הסיפור, ופעולות לפי הסדר; כל אחת — מקום מסומן, F,
// תנועה שרואים, ואז השורות (המצלמה עוברת לדובר). הקואורדינטות — מטרים בתוך המבנה: [x, z, yaw], z שלילי = פנימה, yaw 0 = פנימה.
//   { type: 'room', room: 'archive', door?, name: 'הארכיון', hint, hand?: חפץ שביד בכניסה, exit?: false,
//     people: [{ char, at: [x,z,yaw], room, sit?, use?: 'chief' (דמות שכבר במבנה), if? }],  props: [{ id, prop: {kind…}, at: [x,z,yaw], y, room, if? }],
//     acts: [{ at: [x,z], room, r?, text: 'לפתוח את המגירה', hint?, if?,
//              sec?, doing?: 'מחפשים…', pose?, sfx?,                               — עבודה: כמה זמן, מה כתוב, איזו תנוחה
//              take?: id, put?: id, putAt?: [x,z,yaw], y?, show?: [id], hide?: [id], — חפצים (take: מהחדר ליד; put: מהיד לחדר; empty: true — היד מתרוקנת)
//              flag?: 'x' | { x: v }, go?: [{ char, at }], gesture?: { char, kind },
//              wear?: { char, id } (חפץ על הראש),
//              shot?: { from: [x,y,z], look: [x,y,z], fov? }, lines?: […],
//              away?: (בשלב) [id] — אנשי המבנה שמפנים את הבמה; mutual?: [א, ב] — שתי דמויות שמדברות זו עם זו ולא עם יוסף; linger?: שניות של מבט בלי מילים, spin?: id — החפץ מסתובב לאורך העבודה (open מ-0 עד 1), back?: { char, lines } — עומד עם הגב כל השורות האלה, phone?: true — שיחה בטלפון, spot?: [x,z,yaw] — לאן יוסף זז בזמן השורות,
//              ובשורה: shot — צילום לשורה אחת, stand: { char, at } — הדמות מסתובבת / עוברת כשהשורה מתחילה, give: { char, prop } — חפץ ליד שלה (prop: null — מורידה), hide: [id],
//              choice?: { flag, q, options: [{ id, label, lines, if }] } }] }
//   auto: true — קורה לבד, בלי F (מישהו פונה ליוסף כשנכנסים) · group: 'a' — פעולות סמוכות עם אותו שם נעשות בכל סדר ·
//   pick: 'who=boy' — פעולות סמוכות עם pick הן חלופות: עושים אחת, והיא קובעת את הדגל (החלטה שעושים בידיים).
// הפנים לא נטענו — אותן פעולות קורות ליד הדלת, כדי שהסיפור אף פעם לא ייתקע.
import { condOk } from './cond.js';
import { REAL as K, KEY } from '../actions/real.js';
import { giveHand, dropHand, here } from '../actions/kit.js';
import { roomsOf, gate, ring, hold, letGo, cut, wanted } from '../actions/ch1_rooms.js';
import { makeProp } from '../actions/props.js';

const LIVE = { R: null, people: new Map(), props: new Map(), spot: new Map() }; // מה שהסיפור שם בחדר בביקור הזה
// film: 'שם' בפעולה — רגע מצולם בקוד של הסיפור (act_*.js): registerFilm(שם, ({E, R, people, a, done}) => …); בלי פנים — מדלגים ישר לשורות
const FILMS = new Map();
export const registerFilm = (name, fn) => FILMS.set(name, fn);
const P3 = (a) => ({ x: a[0], z: a[1], yaw: a[2] || 0 });
const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const storeyOf = (R, o) => { if (o.storey != null) return o.storey; const r = o.room && R.B && R.plan && R.plan.roomOf ? R.plan.roomOf.get(o.room) : null; return r ? r.storey.i : 0; };

export function roomLook(R, spec, o, layer) { // חפץ בתוך החדר
  const p = makeProp(spec.kind || 'parcel', { ...spec, ...K.propOpts(spec) });
  if (p.open && o.open != null) p.open(o.open);
  if (p.reveal && o.reveal != null) p.reveal(o.reveal);
  p.group.traverse((x) => { x.userData.tcShadowSet = true; });
  R.add(p.group, { x: o.at[0], y: o.y || 0, z: o.at[1], yaw: (o.at[2] || 0) + Math.PI, storey: storeyOf(R, o) });
  void layer;
  return p;
}
function release(c, P) { if (!P) return; if (P.held && P.give) { P.give(null); P.held = false; } if (P.side) { P.side = false; P.hold = false; } else if (P.remove) P.remove(); }
function sync(E, s, R, vis = {}) { // vis — מה שהוצג / הוסתר בפעולות של השלב (נשמר, כדי שטעינה באמצע תחזיר את החדר כמו שהיה)
  if (LIVE.R !== R) { LIVE.R = R; LIVE.people.clear(); LIVE.props.clear(); LIVE.spot.clear(); }
  const want = new Set();
  for (const id of s.away || []) { if (R.people.get(id)) R.people.hide(id, true); else LIVE.late = true; }
  for (const q of s.people || []) {
    if (!condOk(q.if)) continue;
    want.add(q.char);
    const spot = JSON.stringify(q.at || 0) + (q.room || ''), had = LIVE.people.get(q.char);
    if (LIVE.people.has(q.char) && LIVE.spot.get(q.char) === spot && !(q.use && !LIVE.people.get(q.char))) continue;
    if (had && !q.use && !had.side && (had.si ?? 0) === storeyOf(R, q)) { LIVE.spot.set(q.char, spot); if (q.sit) had.sit({ ...P3(q.at), sit: true, seatH: q.seatH }); else had.stand(P3(q.at)); continue; } // אותה דמות, מקום אחר באותה קומה
    if (had) release(q.char, had);
    LIVE.people.set(q.char, null); LIVE.spot.set(q.char, spot);
    const at = q.sit ? { ...P3(q.at), sit: true, seatH: q.seatH } : q.at;
    // use — מישהו שכבר חי במבנה (המפקד, השען) מקבל את התפקיד והקול, ואחרי הסיפור חוזר לשגרה
    if (q.use) { const P = R.people.get(q.use); if (!P) { LIVE.spot.delete(q.char); LIVE.late = true; /* עוד לא נבנה — ינסו שוב ב-tick */ continue; } if (P) { P.side = true; if (at) { P.path = null; if (q.sit) P.sit(at); else P.stand(P3(q.at)); } else P.hold = true; LIVE.people.set(q.char, P); } continue; }
    R.addPerson({ id: 'side_' + q.char, char: q.char, room: q.room, storey: q.storey, at }).then((P) => { if (LIVE.R === R && LIVE.people.has(q.char)) LIVE.people.set(q.char, P); else if (P && P.remove) P.remove(); }).catch((e) => E.warn('דמות בחדר: ' + q.char + ' ' + (e && e.message)));
  }
  for (const [c, P] of LIVE.people) if (!want.has(c)) { release(c, P); LIVE.people.delete(c); }
  const wp = new Set();
  for (const q of s.props || []) { if (!condOk(q.if)) continue; wp.add(q.id); { const o = LIVE.props.get(q.id); if (o && o.q !== q && JSON.stringify([o.q.at, o.q.y, o.q.room, o.q.prop]) !== JSON.stringify([q.at, q.y, q.room, q.prop])) { if (o.p) { R.remove(o.p.group); o.p.dispose(); } LIVE.props.delete(q.id); } } /* אותו שם, מקום אחר בשלב הבא */ if (!LIVE.props.has(q.id)) { const v = vis[q.id], on = v === undefined ? !q.hidden : !!v, o = { q, p: null }; LIVE.props.set(q.id, o); if (on) { o.p = roomLook(R, q.prop, { ...q, ...(v && typeof v === 'object' ? v : null) }); if (vis['open:' + q.id]) { if (o.p.open) o.p.open(1); if (o.p.reveal) o.p.reveal(1); } } } }
  for (const [id, o] of LIVE.props) if (!wp.has(id) && !o.keep) { if (o.p) { R.remove(o.p.group); o.p.dispose(); } LIVE.props.delete(id); }
}
const propOf = (id) => LIVE.props.get(id);
function hideProp(R, id) { const o = propOf(id); if (o && o.p) { R.remove(o.p.group); o.p.dispose(); o.p = null; } }
function showProp(R, id, to) { const o = propOf(id); if (!o || o.p) return; o.p = roomLook(R, o.q.prop, { ...o.q, ...to }); }

// ---------- מה פתוח עכשיו ----------
function open(s, st) {
  const A = s.acts || [], out = [];
  for (let i = 0; i < A.length; i++) {
    const a = A[i];
    if (st.done.has(i) || (!out.length && !condOk(a.if))) continue;
    if (!out.length) { out.push(i); if (!a.group && !a.pick) return out; continue; }
    const f = A[out[0]];
    if (a.group ? a.group !== f.group : !a.pick || !f.pick || a.pick.split('=')[0] !== f.pick.split('=')[0]) break;
    if (condOk(a.if)) out.push(i);
  }
  return out;
}
function clearActs(st) { const R = st.R; if (!R) return; for (const id of st.ids || []) R.removeAction(id); st.ids = []; ring(R, 0, 0, 0, false); R.goal = null; }
function offer(M, s, st, E) {
  const R = st.R, w = (st.win = open(s, st));
  clearActs(st);
  if (!w.length || !R) { E.stepChanged(M); return; }
  for (const i of w) {
    const a = s.acts[i];
    if (a.auto) continue;
    const id = `${s.id}.a${i}`;
    st.ids.push(id);
    R.addAction({ id, room: a.room, storey: a.storey, at: a.at, r: a.r || 1.5, first: true, text: a.text, sub: a.sub, run: () => { run(M, s, st, E, i); } });
  }
  const f = s.acts[w[0]];
  if (!f.auto && w.length === 1) { ring(R, f.at[0], f.at[1], storeyOf(R, f)); R.goal = { x: f.at[0], z: f.at[1], act: st.ids[0] }; }
  E.stepChanged(M);
}

// ---------- פעולה אחת ----------
function run(M, s, st, E, i) {
  if (st.busy != null || st.done.has(i)) return;
  const a = s.acts[i], R = st.R;
  st.busy = i; st.auto = st.pw = 0;
  if (R) clearActs(st);
  E.stepChanged(M);
  const talk = () => { if (!st.gone) speak(M, s, st, E, a, a.lines, () => (a.choice ? ask(M, s, st, E, a.choice) : finish(M, s, st, E, i))); };
  // מי שהולך (go) — קודם מגיע, ואז מדברים (עד 6 שנ')
  const after = () => { if (st.gone) return; effects(M, s, st, E, a); if (st.R && a.go && a.goWait !== false) { hold(E, st.R); st.come = { who: list(a.go).map((g) => g.char), t: 0, then: talk }; } else talk(); };
  if (a.film && R && FILMS.has(a.film)) { hold(E, R); FILMS.get(a.film)({ E, M, s, st, a, R, people: LIVE.people, live: () => !st.gone && st.R === R, done: () => { if (!st.gone && st.R === R) after(); } }); return; }
  if (a.sec && R) {
    hold(E, R);
    if (a.pose !== null) K.setPose(E, a.pose || 'work', { prop: null });
    if (a.at && a.face !== false) turn(R, a.face || a.at);
    if (a.shot) cut(E, R, a.shot.from, a.shot.look, a.shot.fov || 46); // רואים את הידיים עובדות
    R.work(a.sec, a.doing || a.text + '…', () => { handBack(E); after(); }, { sfx: a.sfx });
  } else { if (R && a.face) turn(R, a.face); if (a.sfx) E.play(a.sfx); after(); }
}
const turn = (R, at) => { const dx = at[0] - R.st.x, dz = at[1] - R.st.z; if (Math.hypot(dx, dz) > 0.25) R.st.yaw = Math.atan2(dx, -dz); };
const handBack = (E) => { const c = K.cur(); if (c && c.hand && !c.hand.inCar) K.setPose(E, K.carryPose(c.hand.P || {}, c.hand), { prop: c.hand.group }); else K.setPose(E, null, { prop: null }); };
function effects(M, s, st, E, a) {
  const R = st.R, vis = (st.vis = st.vis || {});
  if (a.take) vis[a.take] = 0;
  for (const x of list(a.hide)) vis[x] = 0;
  for (const x of list(a.show)) vis[x] = 1;
  for (const x of list(a.open)) vis['open:' + x] = 1;
  // putAt — בחדר ובקומה של הפעולה (לא של המקום הראשון של החפץ)
  const to = a.put && a.putAt ? { at: a.putAt, y: a.y ?? 0, room: a.putRoom || a.room, storey: a.storey } : a.put && a.y != null ? { y: a.y } : null;
  if (a.put) vis[a.put] = to || 1;
  if (a.take) { const o = propOf(a.take); if (o || !R) { const sp = (o ? o.q : (s.props || []).find((x) => x.id === a.take) || {}).prop; if (R) hideProp(R, a.take); if (sp && a.keep !== false) giveHand(E, sp); E.emit('mission:action', { id: M.id, step: s.id, action: 'take', prop: a.take }); } }
  if (a.empty) dropHand(E); // מה שביד עבר למישהו / לכיס
  if (a.put) { dropHand(E); if (R) showProp(R, a.put, to); E.emit('mission:action', { id: M.id, step: s.id, action: 'place', prop: a.put }); }
  if (R) { for (const x of list(a.hide)) hideProp(R, x); for (const x of list(a.show)) showProp(R, x); }
  for (const x of list(a.open)) { const o = propOf(x); if (o && o.p) { if (o.p.open) o.p.open(1); if (o.p.reveal) o.p.reveal(1); } }
  if (a.pick) { const [k, v] = a.pick.split('='); flag(M, E, k, v ?? true); E.emit('side:choice', { id: M.id, step: s.id, choice: v }); }
  if (a.wear && R) { const P = LIVE.people.get(a.wear.char), sp = (s.props || []).find((x) => x.id === a.wear.id); if (P && sp) { hideProp(R, a.wear.id); vis[a.wear.id] = 0; wearOn(P, sp.prop); } }
  if (typeof a.flag === 'string') flag(M, E, a.flag, true); else for (const [k, v] of Object.entries(a.flag || {})) flag(M, E, k, v);
  for (const g of list(a.go)) { const P = LIVE.people.get(g.char); if (P && P.go) P.go(g.at, g.speed || 1.1); }
  for (const g of list(a.gesture)) { const P = LIVE.people.get(g.char); if (P && P.gesture) P.gesture(g.kind, g.sec || 2.5); }
  if (a.money) { const X = E.api('economy'); if (a.money > 0) X.add(a.money, 'mission:' + M.id); else X.spend(-a.money, 'mission:' + M.id); }
}
// כובע / קסדה על הראש של דמות בחדר (עצם הראש של השלד)
export function wearOn(P, spec) {
  const head = P.b && P.b.bones && P.b.bones.head; if (!head || P.worn) return;
  const p = makeProp(spec.kind, { ...spec }), k = spec.fit || 1;
  p.group.scale.setScalar(k); p.group.position.set(0, spec.lift ?? 0.09, 0.01); p.group.rotation.set(0, Math.PI, 0); // הפנים של הדמות ‎-Z
  const layer = head.layers.mask; p.group.traverse((x) => { x.layers.mask = layer; x.layers.enable(8); x.castShadow = x.receiveShadow = false; });
  head.add(p.group); P.worn = p;
}
const flag = (M, E, k, v) => E.setFlag(k.startsWith('ss_') ? k : M.id + '.' + k, v);

// השורות: יוסף עומד, המצלמה מעל הכתף של מי שמקשיב, מי שמדבר זז
function speak(M, s, st, E, a, lines, then) {
  const L = (lines || []).filter((l) => condOk(l.if));
  if (!L.length) {
    const out = () => { st.linger = false; if (st.gone) return; if (st.R) { letGo(E, st.R); handBack(E); } then(); };
    if (a && a.linger && st.R) { hold(E, st.R); if (a.shot) cut(E, st.R, a.shot.from, a.shot.look, a.shot.fov || 46); st.linger = true; st.R.after(a.linger, out); } else out();
    return;
  }
  const R = st.R;
  if (R) { hold(E, R, a.spot ? P3(a.spot) : null); if (a.spot) R.st.yaw = a.spot[2]; if (a.phone) st.phoning = true; st.talk = { a, who: null }; handBack(E); if (a.shot) cut(E, R, a.shot.from, a.shot.look, a.shot.fov || 46); }
  st.speaking = true; if (st.talk) st.talk.lines = L;
  E.say(M, { kind: 'scene', lines: L }, () => { if (st.gone) return; st.speaking = false; if (st.R) { hush(); letGo(E, st.R); } st.talk = null; then(); });
}
const hush = () => { for (const P of LIVE.people.values()) if (P && P.talk) { P.talk(false); P.look(null); } };
function talkTick(E, st) {
  const T = st.talk, R = st.R;
  if (!T || !R) return;
  const c = E.speaking(), who = c ? c.char : null;
  // צילום לשורה אחת: { …שורה, shot: { from, look, fov } } — ואחריה המצלמה חוזרת לדובר
  if (c && c.id !== T.id) { T.id = c.id; const l = (T.lines || []).find((x) => x.id === c.id); if (l && l.hide) for (const x of list(l.hide)) hideProp(R, x); if (l && l.give) { const P = LIVE.people.get(l.give.char); if (P && P.give) { P.give(l.give.prop ? makeProp(l.give.prop.kind, l.give.prop).group : null); P.held = !!l.give.prop; } } if (l && l.stand) { const P = LIVE.people.get(l.stand.char); if (P && P.stand) P.stand(P3(l.stand.at)); } if (l && l.shot) { cut(E, R, l.shot.from, l.shot.look, l.shot.fov || 46); T.one = true; } else if (T.one) { T.one = false; T.who = null; if (T.a.shot) cut(E, R, T.a.shot.from, T.a.shot.look, T.a.shot.fov || 46); } }
  if (who === T.who || !who || (LIVE.people.has(who) && !LIVE.people.get(who))) return; // עוד נבנה
  T.who = who;
  for (const [ch, P] of LIVE.people) if (P && P.talk) { const back = T.a.back && T.a.back.char === ch && T.a.back.lines.includes(c.id); if (back) { P.talk(false); P.faceT = null; P.look({ x: P.x + Math.sin(P.yaw), z: P.z - Math.cos(P.yaw) }); continue; } P.talk(ch === who); const o = T.a.mutual && T.a.mutual.includes(ch) ? LIVE.people.get(T.a.mutual.find((x) => x !== ch)) : null; if (o && Number.isFinite(o.x)) { P.faceT = { x: o.x, z: o.z }; P.look(P.faceT); } else P.look({ x: R.st.x, z: R.st.z }); }
  if (T.a.shot || T.one) return;
  // מי מולנו: הדובר, ואם יוסף מדבר — מי שדיבר לפניו או הקרוב
  let P = LIVE.people.get(who);
  if (P) T.other = P; else P = T.other || [...LIVE.people.values()].filter((q) => q && Number.isFinite(q.x)).sort((x, y) => Math.hypot(x.x - R.st.x, x.z - R.st.z) - Math.hypot(y.x - R.st.x, y.z - R.st.z))[0];
  if (!P || !Number.isFinite(P.x)) return;
  const dx = P.x - R.st.x, dz = P.z - R.st.z, d = Math.hypot(dx, dz);
  if (d < 0.5 || d > 6) return;
  const ux = dx / d, uz = dz / d, sx = -uz, sz = ux, tall = (P.b && P.b.height) || 1.75, h = P.state === 'sit' || (P.d && P.d.at && P.d.at.sit) ? 1.15 : Math.min(1.56, tall * 0.88); // ילד — המצלמה בגובה הפנים שלו
  turn(R, [P.x, P.z]);
  if (who === 'yosef') cut(E, R, [P.x - ux * 0.1 + sx * 0.75, 1.62, P.z - uz * 0.1 + sz * 0.75], [R.st.x, 1.5, R.st.z], 42);
  else cut(E, R, [R.st.x - ux * 0.35 + sx * 0.62, 1.68, R.st.z - uz * 0.35 + sz * 0.62], [P.x, h, P.z], 42);
}
function ask(M, s, st, E, c) {
  const o = c.options.filter((x) => condOk(x.if));
  st.ask = { c, o };
  if (c.shot && st.R) { hold(E, st.R); cut(E, st.R, c.shot.from, c.shot.look, c.shot.fov || 46); } // מה שמחליטים עליו — בתמונה
  E.api('ui').choice('side:' + s.id, c.q, o.map((x) => ({ id: x.id, label: x.label })), { keep: true });
}
function answer(M, s, st, E, id) {
  const q = st.ask; if (!q) return false;
  const o = q.o.find((x) => x.id === id); if (!o) return false;
  st.ask = null;
  if (q.c.shot && st.R) letGo(E, st.R);
  { const U = E.api('ui'); if (U.closeChoice) U.closeChoice('side:' + s.id); }
  flag(M, E, q.c.flag || 'choice', o.id);
  E.emit('side:choice', { id: M.id, step: s.id, choice: o.id });
  const i = st.busy;
  speak(M, s, st, E, s.acts[i], o.lines, () => finish(M, s, st, E, i));
  return true;
}
function finish(M, s, st, E, i) {
  st.done.add(i); st.phase = 'act' + st.done.size; // guard.js מצלם נקודת ביניים כשה-phase משתנה (G פעמיים, כישלון)
  const a = s.acts[i];
  if (a.pick) for (const k of st.win) st.done.add(k);
  st.busy = null;
  if (st.R) sync(E, s, st.R, st.vis);
  offer(M, s, st, E);
}

const place = (s) => s.name || 'המבנה';
const doorPt = (E, s) => { const RM = roomsOf(E, s.room), d = RM && RM.door(s.room, s.door); return d ? { x: d.x, z: d.z, label: place(s) } : null; };
const mustExit = (M, s) => { if (s.exit != null) return s.exit; for (let k = M.index + 1; k < M.def.steps.length; k++) { const n = M.def.steps[k]; if (condOk(n.if)) return !(n.type === 'room' && n.room === s.room); } return true; };

export const HANDLERS = {
  room: {
    events: () => ['ui:choice'],
    wantsInteract: () => false,
    enter(M, s, st, E) {
      st.done = new Set(); st.ids = []; st.win = []; st.busy = null; st.R = null;
      Object.defineProperty(st, 'req', { configurable: true, enumerable: false, get() { if (st.R || here(E).room) return null; const d = doorPt(E, s); return d ? K.trip(E, st, d) : null; } });
      if (s.hand && !(K.cur() && K.cur().hand)) giveHand(E, s.hand);
      E.stepChanged(M);
    },
    tick(M, s, st, E, dt) {
      const RM = roomsOf(E, s.room);
      const g = RM ? gate(M, st, E, s.room, s.door, dt) : 'off';
      if (g === 'out') {
        if (st.R) { st.R = null; st.come = null; st.talk = null; st.ask = null; st.speaking = false; if (st.busy != null) { E.hush(M); st.busy = null; } LIVE.R = null; E.stepChanged(M); }
        return st.over ? 'done' : null;
      }
      if (g === 'in') {
        const R = RM.R();
        if (st.R !== R) { st.R = R; if (st.over) { offer(M, s, st, E); return null; } sync(E, s, R, st.vis); offer(M, s, st, E); }
      } else if (!st.win.length && !st.over) offer(M, s, st, E); // אין פנים: ליד הדלת
      if (LIVE.late && st.R && (st.lt = (st.lt || 0) + dt) > 0.4) { st.lt = 0; LIVE.late = false; sync(E, s, st.R, st.vis); }
      if (st.come) { const c = st.come; c.t += dt; if (c.t > 6 || (c.t > 0.3 && c.who.every((id) => { const P = LIVE.people.get(id); return !P || !P.path; }))) { st.come = null; c.then(); } return null; }
      if (st.talk) talkTick(E, st);
      if (st.phoning) { if (st.speaking) K.setPose(E, 'phone', { prop: null }); else { st.phoning = false; handBack(E); } } // הטלפון ליד האוזן כל השיחה
      { const a = st.busy != null && !st.speaking ? s.acts[st.busy] : null, o = a && a.spin && a.sec ? propOf(a.spin) : null; if (o && o.p && o.p.open) { st.spin = Math.min(1, (st.spin || 0) + dt / a.sec); o.p.open(st.spin); } else if (!a) st.spin = 0; }
      if (st.busy != null) { if (st.ask && !st.speaking && (st.re = (st.re || 0) - dt) < 0 && st.askClosed) { st.askClosed = false; ask(M, s, st, E, st.ask.c); } return null; }
      const w = open(s, st);
      if (!w.length) { if (st.over || !st.R || !mustExit(M, s)) return st.over && st.R ? null : 'done'; st.over = true; E.stepChanged(M); return null; }
      if (w.join() !== st.win.join()) { sync(E, s, st.R, st.vis); offer(M, s, st, E); }
      const a = s.acts[w[0]];
      if (a.auto && st.R && (st.pw = (st.pw || 0) + dt) < 5 && [...LIVE.people.values()].some((P) => !P)) return null; // מי שצריך להיות כאן עוד לא נכנס
      if ((a.auto || !st.R) && !E.busy(M) && (st.auto = (st.auto || 0) + dt) > (a.auto ? a.wait || 0.8 : 0.5)) run(M, s, st, E, a.pick && st.want ? w.find((k) => s.acts[k].pick.endsWith('=' + st.want)) ?? w[0] : w[0]);
      return null;
    },
    event(M, s, st, E, type, e) {
      if (type !== 'ui:choice' || !e || e.id !== 'side:' + s.id || !st.ask) return;
      if (e.expired || e.choice == null) { st.askClosed = true; st.re = 1.5; return; }
      answer(M, s, st, E, e.choice);
    },
    interact: () => false,
    manual(M, s, st, E, name, payload) {
      if (name !== 'choose') return false;
      if (st.ask) return answer(M, s, st, E, payload);
      const k = st.busy == null ? st.win.find((i) => (s.acts[i].pick || '').endsWith('=' + payload)) : null;
      if (k == null) return false;
      run(M, s, st, E, k); return true;
    },
    objective(M, s, st, E) {
      if (!st.R) { if (st.trip) return `סע אל ${place(s)}`; if (wanted(E)) return 'קודם תיפטר מהמשטרה — הדלת סגורה'; return s.hint && !st.over ? s.hint : `היכנס אל ${place(s)}`; }
      if (st.over) return 'צא החוצה';
      const a = s.acts[st.busy ?? st.win[0]];
      return (a && (a.hint || (a.auto ? s.inside : a.text))) || s.inside || s.hint;
    },
    target(M, s, st, E) { if (st.R) return null; const d = doorPt(E, s); if (!d) return null; return st.trip ? K.tripTarget(E, st, d, place(s)) : { x: d.x, z: d.z, radius: 1.5, label: 'הכניסה — ' + place(s) }; },
    save: (st) => ({ done: [...st.done], over: !!st.over, vis: st.vis || {} }),
    restore(M, s, st, E, d) { st.done = new Set((d && d.done) || []); st.over = !!(d && d.over); st.vis = (d && d.vis) || {}; if (st.done.size) st.phase = 'act' + st.done.size; },
    repair: () => true,
    exit(M, s, st, E) {
      st.gone = true;
      if (st.ask) { const U = E.api('ui'); if (U.closeChoice) U.closeChoice('side:' + s.id); }
      if (st.R) { clearActs(st); hush(); letGo(E, st.R); for (const id of s.away || []) if (st.R.people.get(id)) st.R.people.hide(id, false); }
      const n = M.def.steps.slice(M.index + 1).find((x) => condOk(x.if));
      if (!(n && n.type === 'room' && n.room === s.room)) for (const [c, P] of LIVE.people) if (P && P.side) release(c, P);
    },
    // לבדיקות (tests/missions/side_play.mjs): מה הצעד הבא של שחקן בפנים
    botState: (s, st) => ({ in: !!st.R, over: !!st.over, busy: st.busy != null, ask: !!st.ask, speaking: !!st.speaking, line: st.talk ? st.talk.id || null : null, linger: !!st.linger, n: st.done.size, room: s.room, door: s.door || null, ids: (st.ids || []).slice(), picks: st.win.map((i) => s.acts[i].pick || null), at: st.win.length ? s.acts[st.win[0]].at || null : null, inRoom: st.win.length ? s.acts[st.win[0]].room || null : null }),
  },
};
void KEY;
