// נוסעים אמיתיים בצעד 'deliver' של הסיפור ושל משימות הצד (cargo: passenger / patient) — r3-companion-riders.
// עד עכשיו האיסוף היה "כניסה לרדיוס" בלי אף אחד שרואים. עכשיו: האנשים מחכים על המדרכה ומנופפים כשמתקרבים, עוצרים
// לידם — הם הולכים אל הרכב, הדלת נפתחת, הם נכנסים ויושבים (רואים אותם דרך החלון כל הנסיעה), וביעד יוצאים והולכים לדרכם.
// מי הנוסעים: הדמויות שמדברות בשורות האיסוף (onPickup) — דמות סיפור עם מראה (שמואל) מופיעה כמו שהיא; לקוח / מנשה —
// מראה כללי (גבר, בחור, סבא). מטופל (patient) — הולך לאט, נשען. לעולם לא אישה או בת (רק דמויות גברים / ילדים).
// ההליכה, הדלת, הישיבה והיציאה — בקוד המשותף לכל הנוסעים: player/npc/riders.js (npc.board / npc.alight).
import { look, sidewalk, mulberry } from './taxi.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const WAVE_R = 70, BOARD_MAX = 14; // שניות — אם משהו נתקע, יושבים בלי להמשיך לחכות
const SKIP = new Set(['yosef', 'yoni', 'rivi', 'mordechai', 'narrator']);
// מראה כללי לפי הדמות (מי שאין לו מראה ב-npc_looks.json)
const GENERIC = { menashe: 'elder', client: 'suit', patient: 'elder', driver: 'father', worker: 'father', tourist: 'tourist', kid: 'kid' };

function npcOf(E) { try { const N = E.api('npc'); return N && typeof N.board === 'function' ? N : null; } catch { return null; } }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// מי עולה: הדוברים של onPickup (בלי יוסף, ריבי וכו'), לכל היותר 3; אין דוברים — אדם אחד (נוסע / מטופל)
function castOf(s) {
  const out = [];
  for (const b of Array.isArray(s.board) ? s.board : []) if (typeof b === 'string' && !SKIP.has(b) && !out.includes(b)) out.push(b); // כתוב במפורש מי עולה (סיפורי הצד)
  const lines = (s.onPickup && s.onPickup.lines) || [];
  for (const l of lines) if (l && l.char && !SKIP.has(l.char) && !out.includes(l.char)) out.push(l.char);
  if (!out.length) out.push(s.cargo === 'patient' ? 'patient' : 'client');
  // המטופל קודם (במושב שליד הנהג); המלווה (שמואל) — מאחור
  if (s.cargo === 'patient') {
    const esc = out.filter((c) => c === 'shmuel');
    const rest = out.filter((c) => c !== 'shmuel');
    if (!rest.length) rest.push('patient');
    return [...rest, ...esc].slice(0, 3);
  }
  return out.slice(0, 3);
}

export const storyRiders = {
  // נקרא ב-deliver.enter: האנשים מחכים על המדרכה ליד נקודת האיסוף
  enter(M, s, st, E) {
    st.rd = null;
    const N = npcOf(E);
    if (!N || !st.pick) return;
    const spot = sidewalk(E, st.pick, 1);
    if (!spot) return;
    const r = mulberry(hashStr((M.id || '') + (s.id || '')) || 1);
    const ids = [];
    const cast = castOf(s);
    cast.forEach((ch, i) => {
      const id = s.keepRiders ? ch : 'rider_' + ch; // keepRiders: הדמות עצמה עולה, ונשארת ברכב בסוף (השלב הבא מוציא אותה)
      const kind = GENERIC[ch] || (i === 0 ? 'bochur' : 'father');
      const lk = look(kind, r) || look('bochur', r);
      const off = (i - (cast.length - 1) / 2) * 0.95;
      const x = spot.x + Math.sin(spot.along || 0) * off, z = spot.z - Math.cos(spot.along || 0) * off;
      // דמות הסיפור (שמואל) — המראה שלה מ-npc_looks; הזהות נפרדת ('rider_shmuel') כדי לא להתנגש בשיחות הסיפור
      // דמות הסיפור כבר כאן (שמואל אחרי השיחה בשוק) — היא עצמה נכנסת לרכב, בלי כפיל
      const live = N.get(ch);
      // הלך לדרכו אחרי הסצנה? חוזר לחכות ליד הרכב (קרוב — הולך; רחוק — מופיע שם)
      if (live) {
        if (Math.hypot(live.x - x, live.z - z) > 9) { N.despawn(ch); N.spawn(ch, { x, z, heading: spot.heading }); } else if (N.walkTo) N.walkTo(ch, x, z);
        ids.push({ id: ch, ch, hurt: s.cargo === 'patient' && ch !== 'shmuel', live: true }); return; }
      const own = N.lookOf ? N.lookOf(ch) : null;
      if (N.spawn(id, { x, z, heading: spot.heading, look: own || lk })) ids.push({ id, ch, hurt: s.cargo === 'patient' && ch !== 'shmuel' });
    });
    st.rd = { N, spot, ids, phase: 'wait', t: 0, waving: false };
  },
  // pickup: מחכים ומנופפים · מחזיר true כשכולם בפנים (אז deliver ממשיך לנסיעה)
  pickup(M, s, st, E, dt, stopped) {
    const R = st.rd;
    if (!R || !R.ids.length) return stopped;
    const p = E.pos();
    if (R.phase === 'wait') {
      const near = D(p, R.spot) < WAVE_R;
      if (near !== R.waving) { R.waving = near; for (const q of R.ids) R.N.wave(q.id, near && !q.hurt); }
      if (near) for (const q of R.ids) R.N.lookAt(q.id, p.x, null, p.z);
      if (!stopped || !p.vid) return false;
      // עוצרים לידם — עולים
      R.phase = 'board'; R.t = 0; R.vid = p.vid;
      for (const q of R.ids) {
        R.N.wave(q.id, false);
        q.seat = R.N.board(q.id, { vid: p.vid, hurt: q.hurt, seat: q.hurt || q === R.ids[0] ? ['front', 'rearR', 'rearL', 'rearM'] : ['rearR', 'rearL', 'rearM', 'front'] });
      }
      E.notify(s.cargo === 'patient' ? 'עוזרים לו לעלות — חכה רגע' : 'הנוסע עולה… חכה רגע');
      return false;
    }
    if (R.phase === 'board') {
      R.t += dt;
      let all = true, lost = false;
      for (const q of R.ids) {
        if (!q.seat) continue; // אין מקום ברכב (רכב קטן) — הוא נשאר על המדרכה
        const r = R.N.riding(q.id);
        if (!r) lost = true;
        else if (r.phase !== 'in') all = false;
      }
      if (lost) {
        // נסעת לפני שכולם עלו — חוזרים למדרכה
        for (const q of R.ids) { R.N.unride(q.id); R.N.spawn(q.id, { x: R.spot.x, z: R.spot.z, heading: R.spot.heading }); q.seat = null; }
        R.phase = 'wait'; R.waving = false;
        E.notify('עצור לידם — הם חזרו למדרכה', { kind: 'warn' });
        return false;
      }
      if (all || R.t > BOARD_MAX) {
        if (!all) for (const q of R.ids) if (q.seat) { const r = R.N.riding(q.id); if (!r || r.phase !== 'in') { R.N.unride(q.id); R.N.board(q.id, { vid: R.vid, instant: true }); } }
        // מי שלא נכנס (אין מקום) — הולך משם
        for (const q of R.ids) if (!q.seat) R.N.despawn(q.id);
        R.phase = 'ride';
        return true;
      }
      return false;
    }
    return true;
  },
  // ביעד: יוצאים והולכים לדרכם (מטופל — אל הבניין, לאט); מחזיר true כשסיימו לצאת
  dropoff(M, s, st, E, dt) {
    const R = st.rd;
    if (!R || R.phase === 'done') return true;
    if (s.keepRiders && R.phase === 'ride') { R.phase = 'done'; R.kept = true; return true; }
    if (R.phase === 'ride') {
      R.phase = 'alight'; R.t = 0;
      const v = R.vid && E.api('vehicles').get(R.vid);
      R.ids.forEach((q, i) => setTimeout0(R, i * 0.45, () => R.N.alight(q.id, { leaveH: v ? v.heading + (q.hurt ? Math.PI / 2 : 0) : undefined })));
    }
    R.t += dt;
    for (const w of R.wait || []) if (!w.done && R.t >= w.at) { w.done = true; w.fn(); }
    if (R.t > 1.6 + 0.45 * (R.ids.length - 1)) { R.phase = 'done'; return true; }
    return false;
  },
  // יציאה מהצעד (הושלם / נכשל / בוטל)
  exit(M, s, st, E) {
    const R = st.rd;
    if (!R) return;
    if (R.kept) { st.rd = null; return; }
    for (const q of R.ids) {
      const r = R.N.riding(q.id);
      if (r && r.phase !== 'in' && r.phase !== 'walk' && r.phase !== 'enter') continue; // כבר יורד / הולך — riders.js ממשיך ומעלים אותו
      if (r && r.phase === 'in' && R.phase === 'alight') { R.N.alight(q.id, {}); continue; }
      // לא עלה (המשימה נגמרה באמצע) או נשאר ברכב — נעלם
      R.N.unride(q.id); R.N.despawn(q.id);
    }
    st.rd = null;
  },
};
function setTimeout0(R, at, fn) { (R.wait || (R.wait = [])).push({ at, fn, done: false }); }
