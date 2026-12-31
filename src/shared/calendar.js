// לוח השנה של המשחק: איזה תאריך עברי יש היום, איזה חג מתקרב, ומתי שבת וחג. מקום אחד לכל המשחק; החישוב עצמו — hebcal.js.
//
// יום משחק → תאריך (החלטת המתאם, 30.12): כל עונה במשחק היא 7 ימים, מראשון עד שבת (אביב, קיץ, סתיו, חורף; shared/season.js), וכל עונה
//   מקבלת שבוע אמיתי אחד מהלוח העברי — שבוע שיש בו חג וההכנות שלו. יום השבוע והתאריך תמיד מתאימים. בין שבוע לשבוע התאריך קופץ קדימה, בחצות שבין מוצאי שבת לראשון.
//   המיפוי תלוי רק במספר היום: אין מה לשמור, ומה שמחר יהיה מחר ידוע כבר היום (התחזית נשענת על זה).
//   אביב: פסח, ל"ג בעומר, שבועות · קיץ: שבוע רגיל · סתיו: סוכות, ראש השנה, סוכות · חורף: חנוכה, פורים, ט"ו בשבט — וחוזר חלילה כל 3 שנים.
// בתאריך האמיתי (real, מההגדרות): מתחילים בתאריך של היום וממשיכים יום אחרי יום; בכל טעינה חוזרים לתאריך של היום.
// התאריך העברי מתחלף בשקיעה (18:00), כמו בלוח.
// אין כאן ctx: גם shabbat.js, העיר, הטלפון והבדיקות ב-Node קוראים מכאן.
import { toAbs, fromAbs, leap, dateText, letters } from './hebcal.js';

export const SUNSET = 18; // שעת השקיעה במשחק
const YEAR = 5788; // האביב הראשון של המשחק: השנה שבה לכל חג יש שבוע עם ימי הכנות

// main — היום הראשון של החג; before / after — כמה ימים לפניו ואחריו העיר מקושטת
const adar = (y) => (leap(y) ? 13 : 12);
export const FEASTS = [
  { id: 'rosh', name: 'ראש השנה', at: (y) => toAbs(y, 7, 1), before: 10, after: 1 },
  { id: 'sukkot', name: 'סוכות', at: (y) => toAbs(y, 7, 15), before: 4, after: 7 },
  { id: 'hanuka', name: 'חנוכה', at: (y) => toAbs(y, 9, 25), before: 6, after: 7 },
  { id: 'shvat', name: 'ט״ו בשבט', at: (y) => toAbs(y, 11, 15), before: 6, after: 0 },
  { id: 'purim', name: 'פורים', at: (y) => toAbs(y, adar(y), 14), before: 8, after: 1 },
  { id: 'pesach', name: 'פסח', at: (y) => toAbs(y, 1, 15), before: 11, after: 6 },
  { id: 'omer', name: 'ל״ג בעומר', at: (y) => toAbs(y, 2, 18), before: 7, after: 0 },
  { id: 'shavuot', name: 'שבועות', at: (y) => toAbs(y, 3, 6), before: 6, after: 0 },
];
export const FEAST = Object.fromEntries(FEASTS.map((f) => [f.id, f]));
// ימים שהשעון עובר בהם הלאה, כמו בשבת: [חודש, יום] → הסוג
const REST = { '7-1': 'rosh', '7-2': 'rosh', '7-10': 'kippur', '7-15': 'sukkot', '7-22': 'sukkot', '1-15': 'pesach', '1-21': 'pesach', '3-6': 'shavuot' };

const restCache = new Map();
/** 'shabbat' | סוג החג | null, לפי תאריך */
export function restOf(abs) {
  let r = restCache.get(abs);
  if (r === undefined) { const q = fromAbs(abs); r = REST[q.m + '-' + q.d] || (abs % 7 === 6 ? 'shabbat' : null); if (restCache.size > 4000) restCache.clear(); restCache.set(abs, r); }
  return r;
}
// החג שהתאריך נמצא בחלון שלו (החלונות לא חופפים)
const feastCache = new Map();
function feastOf(abs) {
  let r = feastCache.get(abs);
  if (r !== undefined) return r;
  r = null;
  const y = fromAbs(abs).y;
  for (const f of FEASTS) for (const yy of [y, y + 1]) { const m = f.at(yy); if (abs >= m - f.before && abs <= m + f.after) r = { f, main: m, year: yy }; }
  if (feastCache.size > 4000) feastCache.clear();
  feastCache.set(abs, r);
  return r;
}
// השבוע (יום ראשון שלו) שמראה חג: ימי חול של הכנות, ימי חול בתוך החג, והחג עצמו בתוך השבוע
function weekOf(f, main) {
  let best = 0, top = -1e9;
  for (const s of [main - (main % 7), main - (main % 7) - 7, main - (main % 7) + 7]) {
    let p = 0, d = 0;
    for (let i = 0; i < 7; i++) { const a = s + i; if (restOf(a)) continue; if (a >= main - f.before && a < main) p++; else if (a >= main && a <= main + f.after) d++; }
    const q = Math.min(p, 3) * 2 + Math.min(d, 2) * 1.5 + (main >= s && main < s + 7 ? 3 : 0) - (p ? 0 : 4) - (p + d < 3 ? 3 : 0);
    if (q > top) { top = q; best = s; }
  }
  return best;
}
const PLAN = [['pesach', 'omer', 'shavuot'], null, ['sukkot', 'rosh', 'sukkot'], ['hanuka', 'purim', 'shvat']];
const weeks = [];
/** שבוע המשחק i (מ-0) → { sun: התאריך של יום ראשון שלו, id: החג או null } */
function week(i) {
  if (weeks[i]) return weeks[i];
  const yr = Math.floor(i / 4), k = i % 4, ids = PLAN[k], y = YEAR + yr + (k > 1 ? 1 : 0);
  if (!ids) { const a = toAbs(y, 4, 5); return (weeks[i] = { sun: a - (a % 7), id: null }); }
  const f = FEAST[ids[yr % 3]];
  return (weeks[i] = { sun: weekOf(f, f.at(y)), id: f.id });
}

export function createCalendar() {
  const S = { a: 1, abs: 0, off: 0, real: false };
  const int = (d) => Math.min(60000, Math.max(1, Math.floor(Number.isFinite(d) ? d : 1)));
  const absOf = (day) => { const d = int(day); if (S.real) return S.abs + d - S.a; const w = Math.floor((d - 1) / 7); return week(w).sun + ((d - 1) % 7); };
  // אחרי השקיעה — התאריך שאחרי של אותו יום, ולא התאריך של יום המשחק הבא: במוצאי השבת האחרונה של עונה הוא כבר שבוע אחר בלוח
  const eve = (day, tod) => absOf(day) + (tod >= SUNSET ? 1 : 0);

  const api = {
    dow: (day) => (((int(day) - 1 + S.off) % 7) + 7) % 7,
    absOf, eve,
    /** סוג המנוחה ביום המשחק: 'shabbat' | 'rosh' | 'kippur' | 'sukkot' | 'pesach' | 'shavuot' | null */
    rest: (day) => (api.dow(day) === 6 ? 'shabbat' : restOf(absOf(day))),
    /** החג של שבת שהיא גם חג (לכרטיס) */
    feastRest: (day) => { const r = REST[((q) => q.m + '-' + q.d)(fromAbs(absOf(day)))]; return r || null; },
    text: (day, tod, year = false) => dateText(eve(day, tod), year),
    date: (day, tod) => { const q = fromAbs(eve(day, tod)); return { ...q, text: dateText(q.abs), full: dateText(q.abs, true), year: letters(q.y) }; },
    /** שנת שמיטה: לא נוטעים ולא זורעים במשימות ובתפאורה של החגים */
    shmita: (day, tod) => fromAbs(eve(day, tod)).y % 7 === 0,
    /** מה מקושט עכשיו: null, או { id, name, during, n (היום בחג, מ-1), left (ימים עד החג), key (חג ושנה) } */
    feast(day, tod) {
      const e = eve(day, tod), r = feastOf(e);
      return r ? { id: r.f.id, name: r.f.name, during: e >= r.main, n: Math.max(0, e - r.main + 1), left: Math.max(0, r.main - e), key: r.f.id + r.year } : null;
    },
    /** שמונת החגים לפי הסדר מהיום: [{ id, name, abs, text, days (בעוד כמה ימי משחק), now }] */
    coming(day, tod) {
      const e = eve(day, tod), d0 = int(day) + (tod >= SUNSET ? 1 : 0);
      if (S.real) { const y = fromAbs(e).y; return FEASTS.map((f) => { let m = f.at(y); if (m + f.after < e) m = f.at(y + 1); return { id: f.id, name: f.name, abs: m, text: dateText(m), days: Math.max(0, m - e), now: e >= m - f.before && e <= m + f.after }; }).sort((a, b) => a.abs - b.abs); }
      const w0 = Math.floor((int(day) - 1) / 7), cur = feastOf(e), out = [];
      for (let i = w0; i < w0 + 14 && out.length < FEASTS.length; i++) {
        const w = week(i); if (!w.id || out.some((o) => o.id === w.id)) continue;
        const f = FEAST[w.id], y = fromAbs(w.sun + 3).y, m = [f.at(y), f.at(y + 1)].sort((a, b) => Math.abs(a - w.sun) - Math.abs(b - w.sun))[0];
        if (i === w0 && e > m + f.after) continue;
        out.push({ id: f.id, name: f.name, abs: m, text: dateText(m), days: Math.max(0, i * 7 + 1 + (m - w.sun) - d0), now: !!cur && cur.f.id === f.id && cur.main === m, week: i });
      }
      return out;
    },
    /** היום במשחק שבו מתחילות ההכנות של החג הבא מהסוג הזה: עד 4 ימים לפניו, ביום חול. 0 — כבר שם, או בתאריך האמיתי */
    dayOf(id, day, tod) {
      const q = S.real ? null : api.coming(day, tod).find((f) => f.id === id);
      if (!q || q.now) return 0;
      const d1 = q.week * 7 + 1; let i = Math.min(5, Math.max(0, q.abs - 4 - week(q.week).sun));
      const bad = (k) => { const a = week(q.week).sun + k; return !feastOf(a) || restOf(a) || (tod >= SUNSET && restOf(a + 1)); };
      while (i < 6 && bad(i)) i++;
      if (i >= 6) { i = 5; while (i > 0 && bad(i)) i--; }
      return d1 + i;
    },
    /** התאריך האמיתי של היום (abs), או קצב המשחק. בתאריך האמיתי גם יום השבוע הוא של היום */
    setReal(on, day, today) { S.real = !!on; S.a = int(day); S.abs = on ? today : 0; S.off = on ? (((today % 7) - ((S.a - 1) % 7)) + 7) % 7 : 0; },
    get real() { return S.real; },
    reset() { api.setReal(false, 1, 0); },
  };
  return api;
}
export const calendar = createCalendar();
