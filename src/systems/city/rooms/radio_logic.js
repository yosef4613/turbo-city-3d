// "קול טורבו" מבפנים (מכונה 63) — מכונות המצבים והחישובים. פונקציות טהורות: הזמן והמצב הם פרמטרים, בלי three ובלי api.
// t — שניות משחק (ctx.clock.t), day — מספר היום (ctx.clock.day), prog — missions.progress(): {chapter, done[], flags}.
import { QUIZ, TOPICS, QUIZ_TEXT, PEOPLE_TO, GREETINGS, RECORD_TEXT, GUEST, GUEST_AWAY, IDEAS, TAPES, RECORDS, MIXER, SPEAKER_TEXT, DESK, KINDS, SIGNS, TICKER_IDLE, PHOTOS, TICKER_TUNE } from './radio_text.js';
import { PEOPLE } from './radio_data.js';

export const SID = 'kol_turbo';
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let r = Math.imul(s ^ (s >>> 15), 1 | s); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
export function hash(str) { let h = 2166136261; for (const c of String(str)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const shuffle = (a, R) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const doneSet = (prog) => new Set((prog && prog.done) || []);
const ended = (prog) => !!(prog && ((prog.flags && prog.flags.story_complete) || doneSet(prog).has('m30')));
/** כמה פרקים כבר נגמרו (0..6) */
export const chaptersDone = (prog) => (ended(prog) ? 6 : clamp((+(prog && prog.chapter) || 1) - 1, 0, 5));

/* ===================== הנורה "בשידור" =====================
   נבדק במשחק עצמו: כשיוצאים מהרכב הפודקאסט נעצר, אבל nowPlaying() ו-kolTurbo().phase ממשיכים להראות אותו כאילו הוא מתנגן.
   לכן הם לבדם לא מספיקים. "משדרת" = התחנה הנוכחית היא קול טורבו, היא נשמעת (ברכב, או monitor — רמקול באולפן, אם מכונה 42/43 תוסיף),
   ויש בה תוכן עכשיו. חוץ מזה: שורת רדיו של משימה (m05.01 …) נשמעת בכל מקום, גם ברגל, והיא שידור לכל דבר. */
/** onAir(מצב) → {on, why}. מצב: {station, core: core.mode(), player: player.mode(), ctx: audio.ctxState(), now: audio.nowPlaying(), phase: kolTurbo().phase, monitor, radioLine, flash} */
export function onAir(s) {
  const no = (why) => ({ on: false, why }), yes = (why) => ({ on: true, why });
  if (!s) return no('none');
  if (s.core && s.core !== 'play') return no('mode');                       // הפסקה, תפריט, סרטון
  if (s.radioLine) return yes('mission');
  if (typeof s.air === 'boolean') {                                          // audio.onAir() קיים: הוא יודע אם קול טורבו נשמעת עכשיו (גם ברדיו של החדר)
    if (s.air) return yes((s.now && s.now.kind) || 'live');
    return no(!s.station || s.station === 'off' ? 'off' : s.station !== SID ? 'station' : 'gap');
  }
  if (!s.station || s.station === 'off') return no('off');
  if (s.player !== 'drive' && !s.monitor) return no('foot');               // ברגל הרדיו עצור
  if (s.flash) return yes('flash');                                         // מבזק של קול טורבו שמתפרץ לתחנה אחרת
  if (s.station !== SID) return no('station');
  const n = s.now;
  if (!n) return no('silent');
  if (n.source === 'podcast') {
    if (s.phase === 'idle' || n.loading || !n.title) return no('gap');      // בין פריטים, או שיר שעוד נטען
    return yes(n.kind || 'podcast');
  }
  if (n.source === 'composer') return s.ctx === 'running' && n.title ? yes(n.kind || 'song') : no(s.ctx === 'running' ? 'gap' : 'silent');
  return no('source');
}

/** מעקב אחרי אירועי השמע: מי מדבר, ואם זו שורת רדיו של משימה. שורת רדיו (comms.js, kind 'radio') = דיבור + ticker בלי kind עם אותו טקסט, בכל סדר */
export const senseNew = () => ({ voice: null, ticks: [], radioLine: false, flash: false, ticker: '' });
export function sense(S, type, p) {
  p = p || {};
  const match = (v, L) => !!(v && v.text && L.some((x) => x.endsWith(': ' + v.text)));
  if (type === 'audio:voice-start') {
    const voice = { id: p.id, who: p.who || '', text: p.text || '', channel: p.channel || 'dialog' };
    return { ...S, voice, radioLine: voice.channel !== 'radio' && match(voice, S.ticks) };
  }
  if (type === 'audio:voice-end') {
    if (!S.voice || S.voice.id !== p.id) return S;
    const tail = ': ' + S.voice.text;
    return { ...S, voice: null, radioLine: false, ticks: S.ticks.filter((x) => !x.endsWith(tail)) };
  }
  if (type === 'radio:ticker') {
    const ticker = p.station === SID || !p.kind ? String(p.text || '') : S.ticker;
    if (p.kind) return { ...S, ticker };
    const ticks = S.ticks.concat(String(p.text || '')).slice(-4);
    return { ...S, ticker, ticks, radioLine: S.radioLine || !!(S.voice && S.voice.channel !== 'radio' && match(S.voice, ticks)) };
  }
  if (type === 'radio:flash') return { ...S, flash: !!p.on };
  return S;
}

/* ===================== פקודות מבחוץ (סיפור) ===================== */
const EXT0 = () => ({ onAir: null, hostHidden: false, phones: 0, since: [0, 0, 0, 0, 0, 0] });
const PHONE_GAP = 0.45, PHONE_HZ = 1.6;
/** on_air: true / false / null · host_hidden: true / false · phones_blink: 0..6. ערך לא מוכר — בלי שינוי */
export function command(st, id, value, t = 0) {
  const e = st.ext;
  if (id === 'on_air') return value === true || value === false || value === null ? { ...st, ext: { ...e, onAir: value } } : st;
  if (id === 'host_hidden') return typeof value === 'boolean' ? { ...st, ext: { ...e, hostHidden: value } } : st;
  if (id === 'phones_blink') {
    if (!Number.isFinite(value)) return st;
    const n = clamp(Math.round(value), 0, 6), since = e.since.slice();
    for (let i = e.phones, k = 0; i < n; i++, k++) since[i] = Math.max(t, i > 0 && e.phones > 0 ? since[i - 1] + PHONE_GAP : t + k * PHONE_GAP);   // נדלקות אחת אחרי השנייה
    return { ...st, ext: { ...e, phones: n, since } };
  }
  return st;
}
/** יציאה מהמבנה: כל מה שהמשימה כפתה מתבטל, ומה שהיה באמצע נעצר */
export function leave(st) { return { ...st, ext: EXT0(), rec: recNew(), quiz: null, seated: false }; }
/** הנורה: מה שהמשימה כפתה, ואם לא כפתה — המצב האמיתי */
export function lamp(st, s) { return st.ext.onAir === null ? onAir(s) : { on: st.ext.onAir, why: 'forced' }; }
/** בהירות הנורה אחרי שינוי: עולה ב-0.12 שנ׳, דועכת ב-0.5 שנ׳, ונושמת מעט */
export function lampLevel(on, sinceChange, t = 0) { const k = on ? smooth(sinceChange / 0.12) : 1 - smooth(sinceChange / 0.5); return clamp(k * (on ? 0.95 + 0.05 * Math.sin(t * 2.4) : 1)); }
/** הנורה לאורך זמן. בין שתי שורות של אותו שידור יש רווח קצר: מחזיקים עד 1.6 שנ׳ כדי שהנורה לא תהבהב. כיבוי של משימה, הפסקה ומעבר תחנה — מיד */
export function lampTrack(prev, L, t) {
  const p = prev || { on: false, since: -10, seen: -10, why: '' };
  if (L.on) return { on: true, since: p.on ? p.since : t, seen: t, why: L.why };
  const tail = p.on && t - p.seen < 1.6 && (L.why === 'gap' || (L.why === 'foot' && p.why === 'mission'));
  return tail ? p : { on: false, since: p.on ? t : p.since, seen: p.seen, why: L.why };
}
/** נורת טלפון i: 0..1 */
export function phoneLamp(st, i, t) {
  const e = st.ext; if (i >= e.phones || t < e.since[i]) return 0;
  return ((t - e.since[i]) * PHONE_HZ) % 1 < 0.55 ? 1 : 0.12;
}

/* ===================== מרדכי ושאר האנשים ===================== */
/* המשימות שבהן מרדכי לא באולפן: בניידת (4), מול העירייה (26), בכיכר (29), בקו הזינוק (30) */
export const HOST_OUT = ['m04', 'm26', 'm29', 'm30'];
/** איפה מרדכי: 'away' — בשידור חוץ; 'hidden' — המשימה מציבה אותו בעצמה; 'in' — במקומו */
export function hostWhere(st, activeId) { return st.ext.hostHidden ? 'hidden' : HOST_OUT.includes(activeId) ? 'away' : 'in'; }
/** מה מרדכי עושה: talk / listen (אורח או שיר בשידור) / papers (אין שידור) */
export function hostPose(on, voice) { return !on ? 'papers' : !voice || voice.who === 'mordechai' ? 'talk' : 'listen'; }
/** איפה עומד אדם שעובר בין נקודות: {i, spot, moving} */
export function spotAt(person, t) {
  const L = person.spots; if (!L) return { i: 0, spot: person, left: Infinity };
  const all = L.reduce((a, s) => a + s.sec, 0); let k = ((t % all) + all) % all;
  for (let i = 0; i < L.length; i++) { if (k < L[i].sec) return { i, spot: L[i], left: L[i].sec - k }; k -= L[i].sec; }
  return { i: 0, spot: L[0], left: L[0].sec };
}
/** כל מי שנמצא במבנה עכשיו, עם החדר והמקום */
export function peopleAt(st, t, activeId) {
  return PEOPLE.filter((p) => p.id !== 'mordechai' || hostWhere(st, activeId) === 'in').map((p) => { const s = spotAt(p, t).spot; return { ...p, room: s.room || p.room, x: s.x, z: s.z, ry: s.ry }; });
}

/* ===================== חידון ===================== */
export const QUIZ_N = 5, QUIZ_PAY = 10, QUIZ_BONUS = 50;
export const quizPool = (prog) => QUIZ.filter((q) => (q.after || 0) <= chaptersDone(prog));
/** חידון חדש: שאלה אחת מכל נושא, קודם שאלות שעוד לא נשאלו. seen — מזהים שכבר נשאלו */
export function quizNew(seed, prog, seen = []) {
  const R = rng(seed), pool = quizPool(prog), S = new Set(seen);
  const qs = shuffle(Object.keys(TOPICS), R).slice(0, QUIZ_N).map((topic) => {
    const all = pool.filter((q) => q.topic === topic), fresh = all.filter((q) => !S.has(q.id)), from = fresh.length ? fresh : all;
    const q = from[Math.floor(R() * from.length)];
    return { id: q.id, topic, order: shuffle([0, 1, 2, 3], R) };
  });
  return { qs, i: 0, right: 0, phase: 'ask', picked: null, seed };
}
export function quizView(Z) {
  const c = Z.qs[Z.i], q = QUIZ.find((x) => x.id === c.id);
  return { n: Z.i + 1, of: Z.qs.length, topic: TOPICS[q.topic], q: q.q, answers: c.order.map((k) => q.a[k]), good: c.order.indexOf(0), correct: q.a[0], why: q.why };
}
export function quizAnswer(Z, k) { if (Z.phase !== 'ask' || !(k >= 0 && k < 4)) return Z; const ok = Z.qs[Z.i].order[k] === 0; return { ...Z, phase: 'feedback', picked: k, ok, right: Z.right + (ok ? 1 : 0) }; }
export function quizNext(Z) { if (Z.phase !== 'feedback') return Z; return Z.i + 1 >= Z.qs.length ? { ...Z, phase: 'end' } : { ...Z, i: Z.i + 1, phase: 'ask', picked: null, ok: null }; }
/** מה מרדכי אומר אחרי תשובה / בסוף */
export function quizSay(Z) {
  if (Z.phase === 'end') return QUIZ_TEXT.end[Z.right];
  if (Z.phase !== 'feedback') return '';
  const v = quizView(Z), L = Z.ok ? QUIZ_TEXT.right : QUIZ_TEXT.wrong;
  return L[(Z.seed + Z.i) % L.length].replace('{a}', v.correct) + ' ' + v.why;
}
export const quizPrize = (right) => right * QUIZ_PAY + (right === QUIZ_N ? QUIZ_BONUS : 0);
/** סוף החידון: {st, pay}. פרס פעם ביום משחק; 0 נכונות לא מבזבז את הפרס של היום */
export function quizFinish(st, day) {
  const Z = st.quiz; if (!Z || Z.phase !== 'end') return { st, pay: 0 };
  let seen = st.save.seen.concat(Z.qs.map((q) => q.id)); seen = [...new Set(seen)];
  if (seen.length >= QUIZ.length) seen = Z.qs.map((q) => q.id);
  const pay = st.save.quizDay === day ? 0 : quizPrize(Z.right);
  return { pay, st: { ...st, quiz: null, save: { ...st.save, seen, quizDay: pay > 0 ? day : st.save.quizDay, best: Math.max(st.save.best, Z.right), plays: st.save.plays + 1 } } };
}

/* ===================== הקלטת ברכה =====================
   idle → prep → count (3, 2, 1) → rec → play → review → (אישור) idle, והברכה בתור. */
const PREP = 2, COUNT = 3, AIR_DELAY = 45, AIR_GAP = 60, Q_MAX = 3, SENT_MAX = 12;
export const recNew = () => ({ phase: 'idle', to: null, greet: null, t0: 0 });
export const recipients = (prog) => { const D = doneSet(prog); return PEOPLE_TO.filter((p) => !p.need || D.has(p.need) || ended(prog)); };
export function greetText(to, greet) { const p = PEOPLE_TO.find((x) => x.id === to), g = GREETINGS.find((x) => x.id === greet); return p && g ? g[p.form] : ''; }
export const recLen = (text) => clamp(2 + text.length * 0.06, 3.5, 7);
export function recStart(R, to, greet, t) { return (R.phase === 'idle' || R.phase === 'review') && greetText(to, greet) ? { phase: 'prep', to, greet, t0: t } : R; }
/** מתקדם לפי הזמן (גם קפיצת זמן גדולה עוברת את כל השלבים, ועוצרת ב-review) */
export function recStep(R, t) {
  const len = R.to ? recLen(greetText(R.to, R.greet)) : 0, D = { prep: [PREP, 'count'], count: [COUNT, 'rec'], rec: [len, 'play'], play: [len, 'review'] };
  while (D[R.phase] && t - R.t0 >= D[R.phase][0]) R = { ...R, phase: D[R.phase][1], t0: R.t0 + D[R.phase][0] };
  return R;
}
/** מה מציגים: {phase, count (3..1), k (0..1), text, words (כמה תווים כבר נאמרו)} */
export function recView(R, t) {
  const text = R.to ? greetText(R.to, R.greet) : '', len = recLen(text), dt = Math.max(0, t - R.t0), talk = R.phase === 'rec' || R.phase === 'play';
  const k = talk ? clamp(dt / len) : R.phase === 'review' ? 1 : 0;
  return { phase: R.phase, count: R.phase === 'count' ? Math.max(1, COUNT - Math.floor(dt)) : 0, k, text, words: Math.round(k * text.length) };
}
/** גובה גל הקול (0..1) בעמודה i מתוך n. קבוע לכל ברכה, עם רווחים בין המילים */
export function waveAt(text, i, n) {
  if (!text) return 0.04;
  const c = text[Math.floor((i / n) * text.length)] || ' ';
  if (/[\s.,!?]/.test(c)) return 0.06;
  const R = rng(hash(text) + i * 7919); return 0.28 + 0.72 * R() * (0.72 + 0.28 * Math.sin(i * 0.37));
}
/** אישור: נכנס לתור השידור. {st, ok, why} */
export function recApprove(st, t, day) {
  const R = st.rec; if (R.phase !== 'review') return { st, ok: false, why: 'phase' };
  if (st.save.queue.length >= Q_MAX) return { st, ok: false, why: 'full' };
  return { ok: true, st: { ...st, rec: recNew(), save: { ...st.save, queue: st.save.queue.concat({ to: R.to, greet: R.greet, at: t, day }) } } };
}
export function airText(q) {
  const p = PEOPLE_TO.find((x) => x.id === q.to), g = GREETINGS.find((x) => x.id === q.greet);
  return p && g ? RECORD_TEXT.air.replace('{to}', p.to).replace('{text}', g[p.form]).replace('{tail}', g.tail) : '';
}
/** השידור: כשעברו 45 שנ׳ מהאישור, אף אחד לא מדבר, ומרדכי פנוי. {st, air: {text, reply, from}} — את text שולחים ל-audio.ticker, ואת reply כהודעה */
export function airStep(st, t, { speaking = false, core = 'play' } = {}) {
  const q = st.save.queue[0];
  const since = (x) => (x > t ? Infinity : t - x);                            // שעון שחזר אחורה (שמירה אחרת) לא תוקע את התור
  if (!q || speaking || core !== 'play' || since(q.at) < AIR_DELAY || since(st.save.airedT) < AIR_GAP) return { st, air: null };
  const p = PEOPLE_TO.find((x) => x.id === q.to);
  const save = { ...st.save, queue: st.save.queue.slice(1), airedT: t, sent: st.save.sent.concat({ to: q.to, greet: q.greet, day: q.day }).slice(-SENT_MAX), nSent: st.save.nSent + 1 };
  return { st: { ...st, save }, air: { text: airText(q), to: q.to, reply: (p && p.reply) || null } };
}

/* ===================== כיסא האורח ===================== */
/** שורה של מרדכי לפי הפרק; n — כמה פעמים כבר ישבו (מתחלף בין השורות). away — מרדכי לא באולפן */
export function guestLine(prog, n = 0, away = false) {
  if (away) return GUEST_AWAY;
  const D = doneSet(prog), key = ended(prog) ? 'after' : clamp(+(prog && prog.chapter) || 1, 1, 6), L = GUEST[key];
  const early = L.filter((x) => x.before && !D.has(x.before)), use = early.length ? early : L.filter((x) => !x.before);
  return use[n % use.length].text;
}

/* ===================== פעולות קטנות ===================== */
/* הקונסולה: 4 מחוונים (0..1), כל אחד צריך להיות בפס הירוק */
export const mixNew = () => ({ v: [0.3, 0.9, 0.8, 0.15], done: false });
export function mixSet(M, i, v) { const w = M.v.slice(); w[i] = clamp(v); return { v: w, done: w.every((x, k) => x >= MIXER[k].lo && x <= MIXER[k].hi) }; }
/** מד עוצמה (0..1) לערוץ. live — יש שידור; בלי שידור המחט כמעט על האפס */
export function vu(t, ch, live, gain = 0.7) {
  if (!live) return 0.03 + 0.015 * Math.sin(t * 1.3 + ch);
  const a = Math.abs(Math.sin(t * 5.1 + ch * 1.7) * Math.sin(t * 2.3 + ch)), b = Math.abs(Math.sin(t * 11.7 + ch * 3.1));
  return clamp(gain * (0.32 + 0.5 * a + 0.3 * b));
}
/* המיון: שישה תקליטים, לפחות אחד מכל סוג */
export function sortNew(seed) {
  const R = rng(seed), by = ['songs', 'pods', 'news'].map((b) => shuffle(RECORDS.filter((r) => r.bin === b), R)[0]);
  const rest = shuffle(RECORDS.filter((r) => !by.includes(r)), R).slice(0, 3);
  return { list: shuffle(by.concat(rest), R).map((r) => r.id), i: 0, miss: 0, done: false };
}
export function sortPut(S, bin) {
  if (S.done) return { S, ok: false };
  const ok = RECORDS.find((r) => r.id === S.list[S.i]).bin === bin;
  if (!ok) return { S: { ...S, miss: S.miss + 1 }, ok };
  return { ok, S: { ...S, i: S.i + 1, done: S.i + 1 >= S.list.length } };
}
/* רעיון על הלוח: אחד ביום, עד ארבעה על הלוח */
export function ideaPick(st, id, day) {
  const x = IDEAS.find((i) => i.id === id); if (!x || st.save.ideaDay === day || st.save.ideas.includes(id)) return { st, ok: false };
  return { ok: true, say: x.say, st: { ...st, save: { ...st.save, ideaDay: day, ideas: st.save.ideas.concat(id).slice(-4) } } };
}
export const speakerTap = (st) => { const n = st.speaker % SPEAKER_TEXT.length; return { st: { ...st, speaker: st.speaker + 1 }, say: SPEAKER_TEXT[n], n }; };
/** תזוזת הממברנה (במטרים) אחרי לחיצה */
export const coneAt = (dt, n = 0) => (dt < 0 || dt > 1.2 ? 0 : 0.02 * Math.sin(dt * (n === 2 ? 40 : 75)) * Math.exp(-dt * 3));
/** דלת המשא: 0 סגורה .. 1 פתוחה (2.4 שנ׳) */
export const cargoAt = (open, dt) => (open ? smooth(dt / 2.4) : 1 - smooth(dt / 2.4));
/** זווית הסלילים ברדיאנים: זמן הריצה המצטבר; הסליל המלא לאט יותר */
export const reelAngle = (run, full = false) => run * (full ? 1.1 : 1.9);
/** מחוגים (רדיאנים עם כיוון השעון מ-12): שעון המשחק */
export const clockHands = (tod) => ({ h: ((tod % 12) / 12) * Math.PI * 2, m: (tod % 1) * Math.PI * 2 });
export const secondsHand = (t) => (Math.floor(((t % 60) + 60) % 60) / 60) * Math.PI * 2;

/* ===================== הספרייה והרדיו ===================== */
export const tapes = (prog) => { const D = doneSet(prog); return TAPES.filter((x) => !x.need || D.has(x.need) || ended(prog)); };
/** האזנה לסליל דרך audio.say({char, text, lineId}): לא קוטעים אף דיבור. line — audio.line(key) */
export function listenStart(tape, line, speaking) { return speaking ? { ok: false, why: 'busy' } : !tape || !line || !line.text ? { ok: false, why: 'none' } : { ok: true, say: { char: line.char, text: line.text, lineId: tape.key } }; }
/** בחירת תחנה דרך audio.setStation בלבד; באמצע דיבור מחכים */
export function stationPick(list, id, speaking) { return speaking ? { ok: false, why: 'busy' } : id === 'off' || (list || []).some((s) => s.id === id) ? { ok: true, id } : { ok: false, why: 'none' }; }

/* ===================== מסכים ושלטים ===================== */
/** המסך "עכשיו בשידור": {on, kind, title, sub} */
export function nowView(L, s, away) {
  if (!L.on) return { on: false, kind: SIGNS.idle, title: away ? SIGNS.away : SIGNS.idle, sub: away ? SIGNS.tag : SIGNS.idleSub };
  const n = (s && s.now) || {};
  if (L.why === 'mission' || L.why === 'forced') return { on: true, kind: KINDS.mission, title: 'מרדכי', sub: SIGNS.tag };
  if (L.why === 'flash') return { on: true, kind: KINDS.news, title: 'מבזק חדשות', sub: SIGNS.tag };
  return { on: true, kind: KINDS[L.why] || KINDS.show, title: n.episode || n.title || 'מרדכי', sub: n.series || n.credit || SIGNS.tag };
}
/** tune — אפשר לשמוע רדיו בחדר, והתחנה שנבחרה היא לא קול טורבו: מסבירים ליד הנורה */
export function tickerText(S, L, tune = false) { return L.on && S.ticker ? S.ticker : tune && !L.on ? TICKER_TUNE : TICKER_IDLE; }
export function deskSay(view, away, n = 0) { return n % 3 === 0 ? DESK.hello : n % 3 === 2 ? DESK.where : away ? DESK.away : view.on ? DESK.live.replace('{title}', view.title) : DESK.quiet; }
/** התמונות שעלו לקיר. photos — מזהים שצולמו */
export const photosOn = (photos) => PHOTOS.map((p) => ({ ...p, on: (photos || []).includes(p.id) }));
/** רמקולי המקהלה במחסן: נלקחו במשימה 29 וחזרו אחרי הפסטיבל (m30) */
export const choirSpeakers = (prog, pickedUp = false) => !pickedUp && (!doneSet(prog).has('m29') || ended(prog));
/** תווי המקהלה על שולחן השידור עד שמביאים אותם (side.delivery.08) */
export const choirSheets = (delivered) => !delivered;

/* ===================== המצב כולו, שמירה וטעינה ===================== */
const SAVE0 = () => ({ seen: [], quizDay: 0, best: 0, plays: 0, queue: [], sent: [], nSent: 0, airedT: -1e6, guest: 0, ideas: [], ideaDay: 0, photos: [] });
export const stateNew = () => ({ ext: EXT0(), rec: recNew(), quiz: null, seated: false, speaker: 0, save: SAVE0() });
export const save = (st) => JSON.parse(JSON.stringify(st.save));
/** טעינה: רק ערכים תקינים; כפייה, הקלטה וחידון שהיו באמצע לא נשמרים */
export function load(raw) {
  const st = stateNew(), d = st.save, r = raw && typeof raw === 'object' ? raw : {};
  const ids = (a, L) => (Array.isArray(a) ? [...new Set(a.filter((x) => L.some((y) => y.id === x)))] : []);
  const num = (x, v) => (typeof x === 'number' && Number.isFinite(x) ? x : v), greet = (x) => x && greetText(x.to, x.greet);
  const okList = (a, max) => (Array.isArray(a) ? a.filter(greet).slice(0, max) : []);
  st.save = {
    seen: ids(r.seen, QUIZ), quizDay: num(r.quizDay, 0), best: clamp(num(r.best, 0), 0, QUIZ_N), plays: num(r.plays, 0),
    queue: okList(r.queue, Q_MAX).map((q) => ({ to: q.to, greet: q.greet, at: num(q.at, 0), day: num(q.day, 1) })), sent: okList(r.sent, SENT_MAX).map((q) => ({ to: q.to, greet: q.greet, day: num(q.day, 1) })),
    nSent: num(r.nSent, 0), airedT: num(r.airedT, d.airedT), guest: num(r.guest, 0), ideas: ids(r.ideas, IDEAS).slice(-4), ideaDay: num(r.ideaDay, 0), photos: ids(r.photos, PHOTOS),
  };
  return st;
}
