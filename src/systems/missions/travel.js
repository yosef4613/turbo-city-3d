// התזמון של הדיבור בנסיעה — חישוב טהור, בלי משחק ובלי דפדפן (tests/missions/travel_node.mjs).
// comms.js מחזיק את התור ואת הקולות; כאן מחליטים כמה לחכות לפני השורה הבאה, ועל אילו שורות מוותרים.
// הזמנים בשניות, המרחקים במטרים, המהירות במ"ש.

export const TRAVEL = {
  gapMin: 0.35, // ההפסקה הקצרה ביותר בין שורות
  gapMax: 6, // הארוכה ביותר (אותו דובר ממשיך לנושא הבא)
  gapTopic: 22, // דרך ארוכה, וכל ההפסקות כבר 6 שנ': עוד הפסקה לפני נושא חדש (אותו דובר ממשיך, או pause על השורה) — במקום דקות של שקט בסוף
  gapAnswer: 0.6, // אחרי שאלה — התשובה צמודה
  gapSwitch: 1.2, // הדובר מתחלף
  gapCall: 1.3, // בתוך שיחת טלפון: הכרטיס בממשק נסגר 1.6 שנ' אחרי סוף הקול, ואז השורה הבאה הייתה פותחת שיחה חדשה
  gapUnknown: 1.4, // אין הערכה של הזמן שנשאר
  tail: 4, // השורה האחרונה נגמרת כמה שניות לפני ההגעה
  arriveMax: 6, // אחרי ההגעה — לא מחכים לדיבור יותר מזה
  calm: 2, // אחרי מכה: כמה זמן בלי מכה עד שממשיכים
  settle: 0.8, // אחרי שחזרו לרכב
  cutEvery: 12, // קטיעה אחת לכל היותר בכל…
  heard: 0.6, // שורה שנשמעה פחות מהחלק הזה חוזרת מההתחלה
  eventTtl: 8, // שורת אירוע שלא הספיקה — פגה
  hardHit: 8, // מכה חזקה: שינוי מהירות במ"ש (כ-29 קמ"ש); המשחק מדווח מ-3
  hardGround: 11, // נחיתה / מדרכה (terrain) — רק מכה חזקה מאוד
  cruise: 14, // מהירות משוערת לפני שיש מדידה (50 קמ"ש)
};

export const readTime = (text) => Math.max(2.2, 0.8 + String(text || '').length * 0.055);

/** כמה זמן השורה נשמעת: אורך ההקלטה (data/voices/durations.json), או "קול המשחק" לפי הטקסט (כמו readTime של audio/voices.js) */
export function lineSec(line, durOf) {
  const d = durOf && line && line.id ? Number(durOf(line.id)) : NaN;
  if (d > 0) return line.clip > 0 ? Math.min(d, line.clip) : d; // clip — עוצרים את ההקלטה בשנייה הזאת
  return Math.max(readTime(line && line.text), 0.9 + String((line && line.text) || '').length * 0.06);
}

const isQuestion = (l) => /\?[\s"'״”’)]*$/.test(String((l && l.text) || ''));

/** טווח ההפסקה בין שתי שורות: {min, max}. prev — השורה האחרונה שנשמעה בשיחה (null — תחילת השיחה) */
export function gapRange(prev, line, kind) {
  if (!prev) return { min: 0, max: 0 };
  let max = TRAVEL.gapMax;
  if (isQuestion(prev)) max = TRAVEL.gapAnswer;
  else if (prev.char !== line.char) max = TRAVEL.gapSwitch;
  if (kind === 'call') max = Math.min(max, TRAVEL.gapCall);
  return { min: TRAVEL.gapMin, max };
}

/**
 * התוכנית מהרגע הזה: {gap — כמה לחכות לפני השורה הבאה, skip — אינדקסים שמוותרים עליהם עכשיו, spare — שניות שנשארו}.
 * lines: [{line, sec}] לפי הסדר · eta: שניות עד ההגעה (null — לא ידוע).
 * מחשבים מחדש לפני כל שורה, ולכן ויתור על שורה מאוחרת לא סופי: אם התפנה זמן — היא תישמע.
 */
export function planTravel({ lines, prev = null, kind = 'scene', eta = null }) {
  const on = lines.map((_, i) => i);
  const ranges = () => on.map((i, k) => gapRange(k ? lines[on[k - 1]].line : prev, lines[i].line, kind));
  const need = () => ranges().reduce((s, r) => s + r.min, 0) + on.reduce((s, i) => s + lines[i].sec, 0);
  const first = () => { const r = ranges()[0]; return r || { min: 0, max: 0 }; };
  if (eta == null || !Number.isFinite(eta)) {
    const r = first();
    return { gap: Math.max(r.min, Math.min(r.max, TRAVEL.gapUnknown)), skip: [], spare: 0 };
  }
  const skip = [];
  const drop = (can) => {
    for (let k = on.length - 1; k >= 0; k--) if (can(on[k], k)) { skip.push(on[k]); on.splice(k, 1); return true; }
    return false;
  };
  // אין מספיק זמן: קודם מוותרים על optional, מהסוף
  while (need() > eta - TRAVEL.tail && drop((i) => lines[i].line.optional && !lines[i].line.keep)) { /* */ }
  // שורת חובה (keep) בהמשך וגם בלי ה-optional אין זמן: מוותרים על שורות רגילות שלפניה, אבל לא על תשובה לשאלה שכבר נשאלה
  const lastKeep = () => { for (let k = on.length - 1; k >= 0; k--) if (lines[on[k]].line.keep) return k; return -1; };
  while (need() > eta && drop((i, k) => k < lastKeep() && !lines[i].line.keep && !(k === 0 && isQuestion(prev)))) { /* */ }
  const rs = ranges();
  const spare = eta - TRAVEL.tail - need();
  const cap = rs.reduce((s, r) => s + r.max - r.min, 0);
  const f = cap > 0 ? Math.max(0, Math.min(1, spare / cap)) : 0;
  const r = rs[0] || { min: 0, max: 0 };
  // נשאר הרבה זמן גם אחרי ההפסקות הרגילות: מחלקים אותו בין מעברי הנושא. לא בטלפון, ולא בין שאלה לתשובה
  const topic = (k) => { const before = k ? lines[on[k - 1]].line : prev, l = on[k] == null ? null : lines[on[k]].line; return !!(before && l && kind !== 'call' && !isQuestion(before) && (l.pause || before.char === l.char)); };
  let extra = 0;
  if (f >= 1 && topic(0)) {
    let n = 0;
    for (let k = 0; k < on.length; k++) if (topic(k)) n++;
    extra = Math.min(TRAVEL.gapTopic - TRAVEL.gapMax, Math.max(0, spare - cap) / (n + 1)); // +1: גם אחרי השורה האחרונה נשאר מעט
  }
  return { gap: r.min + f * (r.max - r.min) + extra, skip: skip.sort((a, b) => a - b), spare };
}

/** הזמן שנשאר עד ההגעה, לפי מהירות ממוצעת מתגלגלת (עצירה ברמזור לא הופכת את הדרך לאינסופית) */
export function createEta({ remaining, speed, cruise } = {}) {
  const base = cruise > 0 ? cruise : TRAVEL.cruise;
  let v = base;
  return {
    update(dt) {
      const s = speed ? Math.abs(Number(speed())) : NaN;
      if (Number.isFinite(s)) v += (s - v) * Math.min(1, dt / (s > v ? 5 : 10));
    },
    remaining() { const m = remaining ? remaining() : null; return m != null && Number.isFinite(Number(m)) ? Math.max(0, Number(m)) : null; },
    eta() { const m = this.remaining(); return m == null ? null : m / Math.max(v, base * 0.3); },
  };
}

/** מכה חזקה (קוטעת דיבור) — לא חיכוך, מדרכה או רעד של הכביש. e: האירוע vehicle:collision */
export const isHardHit = (e) => (Number(e && e.impulse) || 0) >= (e && e.other === 'terrain' ? TRAVEL.hardGround : TRAVEL.hardHit);

// שלבים שנוסעים בהם אל יעד קבוע — השורות שלהם מתפזרות לאורך הדרך
const NAV = new Set(['drive_to', 'boat_to', 'deliver', 'tow', 'ambulance']);
/** איך אומרים את הקבוצה g של השלב: 'travel' — שורות הנסיעה (גם הפתיח של משימה שמתחילה בנסיעה: intro) ·
 *  'event' — שורת אירוע דחופה (onMid, onDamage…) · null — רגיל. הודעות (msg) לא נזרקות בהגעה, ולכן אינן 'travel' */
export function sayHow(step, g, intro) {
  if (!step || !g || typeof g !== 'object') return null;
  const nav = NAV.has(step.type) && g.kind !== 'msg' ? 'travel' : null;
  if (intro && g === intro) return nav;
  for (const k of Object.keys(step)) {
    if (step[k] !== g) continue;
    if (k === 'say' || k === 'onPickup') return nav;
    return /^on[A-Z]/.test(k) || k === 'failSay' ? 'event' : null;
  }
  return null;
}

/**
 * sayAt — שורות לפי המקום בדרך, בכל שלב נסיעה: [{near: מקום, r} או {at: 0..1}, lines | say, kind].
 * place(near) → {x, z}. tick({x, z}, remaining) → הקבוצה שצריך לומר עכשיו, או null (אחת בכל פעם, וכל אחת פעם אחת).
 * at נמדד לפי המרחק שנשאר מול המרחק בתחילת הקטע (remaining: null — היעד לא ידוע, רק near פועל).
 */
export function createSayAt(list, place) {
  const items = (list || []).map((x) => {
    const g = x.lines || x.say;
    return { at: Number.isFinite(x.at) ? x.at : null, r: x.r || 80, pt: (x.near || (x.at && typeof x.at === 'object')) && place ? place(x.near || x.at) : null, // near: מקום; at יכול להיות גם נקודה {x, z} said: false,
      group: Array.isArray(g) ? { kind: x.kind || 'scene', lines: g } : g && g.lines ? { ...g, kind: x.kind || g.kind || 'scene' } : g && g.text ? { kind: x.kind || 'scene', lines: [g] } : null };
  }).filter((x) => x.group && x.group.lines.length);
  let d0 = null;
  return {
    left: () => items.filter((x) => !x.said).length,
    tick(p, remaining = null) {
      const known = remaining != null && Number.isFinite(remaining);
      if (known && (d0 == null || remaining > d0)) d0 = remaining;
      const prog = known && d0 > 0 ? 1 - remaining / d0 : null;
      for (const x of items) {
        if (x.said) continue;
        const hit = x.pt ? Math.hypot(p.x - x.pt.x, p.z - x.pt.z) <= x.r : x.at != null && prog != null && prog >= x.at;
        if (hit) { x.said = true; return x.group; }
      }
      return null;
    },
  };
}
