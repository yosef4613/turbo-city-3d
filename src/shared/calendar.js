// לוח השנה של המשחק: איזה תאריך עברי יש היום, איזה חג מתקרב, ומתי שבת וחג. מקום אחד לכל המשחק; החישוב עצמו — hebcal.js.
//
// יום משחק → תאריך. עוגן אחד (a ↔ abs), וממנו יום אחרי יום. בקצב המשחק: במוצאי שבת עוברים לשבוע הבא שיש בו חג או הכנות
//   (קפיצה של שבועות שלמים, מאחורי המסך השחור של השבת, ולכן ימי השבוע תמיד נכונים לתאריך). שנה שלמה ≈ 13 שבועות משחק.
//   בתאריך האמיתי (real, מההגדרות): מתחילים בתאריך של היום וממשיכים יום אחרי יום, בלי קפיצות; בכל טעינה חוזרים לתאריך של היום.
// משחק חדש: ה׳ באדר ב׳ תשפ״ז, יום ראשון. שמירה ישנה בלי לוח: התאריך האמיתי של היום (היום הקרוב באותו יום בשבוע).
// התאריך העברי מתחלף בשקיעה (18:00), כמו בלוח.
// המצב נשמר עם השעון (core/clock.js). אין כאן ctx: גם shabbat.js, העונות והבדיקות ב-Node קוראים מכאן.
import { toAbs, fromAbs, leap, dateText, letters, solar } from './hebcal.js';

export const SUNSET = 18; // שעת השקיעה במשחק
const START = toAbs(5787, 13, 5);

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
// שבוע (לפי יום ראשון שלו) שמשחקים בו: לפחות 3 ימי חול של חג או הכנות, או השבוע הראשון של תמוז — כדי שיהיה גם קיץ
function weekOn(sun) {
  let n = 0;
  for (let i = 0; i < 7; i++) { const a = sun + i, q = fromAbs(a); if (q.m === 4 && q.d === 5) return true; if (!restOf(a) && feastOf(a)) n++; }
  return n >= 3;
}
function nextDate(abs, real) {
  if (real || abs % 7 !== 6 || restOf(abs + 1)) return abs + 1; // ראשון שהוא חג צמוד לשבת — לא מדלגים עליו
  for (let s = abs + 1; s < abs + 200; s += 7) if (weekOn(s)) return s;
  return abs + 1;
}

export function createCalendar() {
  const S = { a: 1, abs: START, off: 0, real: false };
  let run = [START]; // run[i] — התאריך של יום a+i
  const int = (d) => Math.max(1, Math.floor(Number.isFinite(d) ? d : 1));
  const anchor = (day, abs, real) => { S.a = int(day); S.abs = abs; S.real = !!real; S.off = (((abs % 7) - ((S.a - 1) % 7)) + 7) % 7; run = [abs]; };
  const absOf = (day) => {
    const i = int(day) - S.a;
    if (i < 0) return S.abs + i;
    if (i > 5000) return S.abs + i; // שמירה פגומה: בלי לולאה ארוכה
    while (run.length <= i) run.push(nextDate(run[run.length - 1], S.real));
    return run[i];
  };
  const eve = (day, tod) => (tod >= SUNSET ? absOf(int(day) + 1) : absOf(day));
  const near = (day, abs) => { const w = (int(day) - 1 + S.off) % 7, d = (((w - (abs % 7)) % 7) + 10) % 7 - 3; return abs + d; };

  const api = {
    dow: (day) => (((int(day) - 1 + S.off) % 7) + 7) % 7,
    absOf, eve,
    /** סוג המנוחה ביום המשחק: 'shabbat' | 'rosh' | 'kippur' | 'sukkot' | 'pesach' | 'shavuot' | null */
    rest: (day) => (api.dow(day) === 6 ? 'shabbat' : restOf(absOf(day))),
    /** החג של שבת שהיא גם חג (לכרטיס) */
    feastRest: (day) => { const r = REST[((q) => q.m + '-' + q.d)(fromAbs(absOf(day)))]; return r || null; },
    text: (day, tod, year = false) => dateText(eve(day, tod), year),
    date: (day, tod) => { const q = fromAbs(eve(day, tod)); return { ...q, text: dateText(q.abs), full: dateText(q.abs, true), year: letters(q.y) }; },
    /** מה מקושט עכשיו: null, או { id, name, during, n (היום בחג, מ-1), left (ימים עד החג), key (חג ושנה) } */
    feast(day, tod) {
      const e = eve(day, tod), r = feastOf(e);
      return r ? { id: r.f.id, name: r.f.name, during: e >= r.main, n: Math.max(0, e - r.main + 1), left: Math.max(0, r.main - e), key: r.f.id + r.year } : null;
    },
    /** שמונת החגים לפי הסדר מהיום: [{ id, name, abs, text, days (בעוד כמה ימי משחק), now }] */
    coming(day, tod) {
      const e = eve(day, tod), y = fromAbs(e).y, d0 = int(day) + (tod >= SUNSET ? 1 : 0);
      return FEASTS.map((f) => { let m = f.at(y); if (m + f.after < e) m = f.at(y + 1); let n = 0; while (n < 400 && absOf(d0 + n) < m) n++; return { id: f.id, name: f.name, abs: m, text: dateText(m), days: n, now: e >= m - f.before && e <= m + f.after }; }).sort((a, b) => a.abs - b.abs);
    },
    /** מעביר את הלוח אל ההכנות של החג הקרוב מהסוג הזה: עד 4 ימים לפניו, ביום חול (גם יום השבוע מתחלף). false — כבר שם */
    jumpTo(id, day, tod) {
      const q = api.coming(day, tod).find((f) => f.id === id), f = FEAST[id];
      if (!q || q.now) return false;
      let t = q.abs - Math.min(4, f.before);
      while (t < q.abs - 1 && (restOf(t) || (tod >= SUNSET && restOf(t + 1)))) t++;
      anchor(day, t, S.real);
      return true;
    },
    /** התאריך האמיתי של היום (abs) או קצב המשחק. בתאריך האמיתי גם יום השבוע הוא של היום */
    setReal(on, day, today) { if (on) anchor(day, today, true); else anchor(day, absOf(day), false); },
    get real() { return S.real; },
    /** המקום בשנה לעונות: ‏0 = תחילת האביב, 1 קיץ, 2 סתיו, 3 חורף (עד 4) */
    seasonPos(day, tod) {
      const s = solar(eve(day, tod)) + ((tod >= SUNSET ? tod / 24 - 1 : tod / 24) / 365);
      const K = [[-0.075, 3], [0.155, 4], [0.4, 5], [0.7, 6], [0.915, 7], [1.155, 8]]; // סוף פברואר, סוף מאי, אמצע ספטמבר, תחילת דצמבר
      for (let i = 1; i < K.length; i++) if (s < K[i][0]) return (K[i - 1][1] + (s - K[i - 1][0]) / (K[i][0] - K[i - 1][0])) % 4;
      return 0;
    },
    save: () => ({ a: S.a, abs: S.abs, real: S.real ? 1 : 0 }),
    /** today — abs של היום האמיתי, או null (בבדיקות). שמירה בלי לוח: ליד התאריך של היום */
    load(o, day, today = null) {
      const ok = o && Number.isFinite(o.a) && Number.isFinite(o.abs) && o.abs > 1e6 && o.abs < 4e6;
      if (ok && o.real && today != null) anchor(day, today, true);
      else if (ok) anchor(o.a, Math.round(o.abs), o.real);
      else { api.reset(); if (today != null) anchor(day, near(day, today), false); }
    },
    reset() { anchor(1, START, false); },
  };
  return api;
}
export const calendar = createCalendar();
