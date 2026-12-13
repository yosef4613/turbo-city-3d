// חנוכה במשחק: איזה לילה של חנוכה עכשיו (0 = לא חנוכה, 1–8 = הלילה).
// למשחק אין לוח שנה עברי (core/clock.js סופר רק ימים ושעות) — לכן לפי התאריך האמיתי במחשב, בלוח העברי של הדפדפן
// (Intl, calendar: 'hebrew'): הלילה הראשון — בערב של כ"ד כסלו (מדליקים נר אחד), השמיני — בערב של ב' טבת… כלומר
// ביום האזרחי שבו התאריך העברי הוא כ"ד כסלו + k (k = 0..7) — הלילה הוא k + 1. (כסלו של 29 או 30 יום — סופרים ימים, לא חודשים.)
// כפייה לבדיקות ולצילומים: ?hanukkah (הלילה האמיתי, ואם לא חנוכה — 8) · ?hanukkah=3 (לילה 3) · ?hanukkah=0 (כבוי).
const DAY = 86400000;
let fmt = null;
function hebParts(d) {
  try {
    if (!fmt) fmt = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long' });
    const p = fmt.formatToParts(d);
    const day = Number((p.find((x) => x.type === 'day') || {}).value);
    const month = String((p.find((x) => x.type === 'month') || {}).value || '');
    return Number.isFinite(day) ? { day, month } : null;
  } catch { return null; }
}

// הלילה לפי תאריך אזרחי (0 — לא חנוכה)
export function hanukkahNightOf(date) {
  const base = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  for (let k = 0; k <= 8; k++) {
    const h = hebParts(new Date(base.getTime() - k * DAY));
    if (h && /^Kislev/i.test(h.month) && h.day === 24) return k <= 7 ? k + 1 : 0;
  }
  return 0;
}

// params — URLSearchParams (או אובייקט עם has/get); now — לבדיקות
export function hanukkahNight(params, now = new Date()) {
  const has = params && typeof params.has === 'function' && params.has('hanukkah');
  if (has) {
    const v = params.get('hanukkah');
    if (v === '0' || v === 'off') return 0;
    const n = Math.round(Number(v));
    if (v && Number.isFinite(n) && n >= 1 && n <= 8) return n;
    return hanukkahNightOf(now) || 8;
  }
  return hanukkahNightOf(now);
}
