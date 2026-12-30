// שעון המשחק. מתקדם רק בצעדי הסימולציה (דטרמיניסטי).
// t — שניות סימולציה מאז ההתחלה. tod — השעה ביום (0–24). day — מספר היום (מ-1).
// scale — דקות משחק לכל שנייה אמיתית (ברירת מחדל 1: יום שלם = 24 דקות אמיתיות).
// שבת (shared/shabbat.js): השעון לא נכנס לשבת. בשקיעה של יום שישי הוא נעצר ב-17:59 ופולט 'clock:shabbat';
// מי ששומר על המעבר (keeper — missions/shabbat.js) מציג כרטיס וקורא ל-pass() → מוצאי שבת. בלי שומר — עובר לבד אחרי שנייה.
// חגים (shared/calendar.js): אותו דבר — מהערב שלפני החג ועד מוצאי החג, וכמה ימים צמודים בבת אחת.
// set() לשעה שבתוך השבת עובר לזמן המתאים אחריה. set(h, day, true) — בדיוק מה שביקשו (בדיקות וצילומים של בית הכנסת).
// אירועים: 'clock:hour' {hour, day} · 'clock:phase' {phase, prev} (dawn|day|dusk|night)

import { isShabbat, outOfShabbat, SUNSET } from '../shared/shabbat.js';
import { calendar } from '../shared/calendar.js';

export function phaseOf(tod) {
  if (tod >= 5 && tod < 7) return 'dawn';
  if (tod >= 7 && tod < 18) return 'day';
  if (tod >= 18 && tod < 20) return 'dusk';
  return 'night';
}

export function createClock(bus, { tod = 17, day = 1, scale = 1, today = null, real = null } = {}) {
  // catchUp (סבב 6, r6-flow): true בצעד סימולציה שאחריו יש עוד צעד באותו פריים (מחשב איטי: 2–6 צעדים לפריים).
  // מערכת יכולה לדלג בו על עבודה שרק התמונה צריכה (או על רכבים רחוקים) — בלי להאט את המשחק. בצעדים ידניים (בדיקות) — תמיד false.
  const c = { t: 0, tod, day, scale, frozen: false, catchUp: false, gate: 0, keeper: false };
  calendar.reset(); // התאריך העברי. today() — התאריך האמיתי (abs), או null בבדיקות; real() — ההגדרה "לפי התאריך של היום"
  if (real && real() && today) calendar.setReal(true, day, today());
  let lastHour = Math.floor(tod);
  let lastPhase = phaseOf(tod);
  let shown = null; // view(h): השעה שרואים בלבד (מצב צילום) — בלי אירועים, בלי שמירה, והשעון עצמו לא זז

  function advance(dt) {
    c.t += dt;
    if (c.frozen) return;
    if (c.gate) { c.gate += dt; if (!c.keeper && c.gate > 1) pass(); return; }
    const was = isShabbat(c.day, c.tod), prev = c.tod;
    c.tod += (dt * c.scale) / 60;
    if (!was && c.tod < 24 && isShabbat(c.day, c.tod)) { c.tod = prev; c.gate = 1e-6; bus.emit('clock:shabbat', { day: c.day }); return; }
    if (c.tod >= 24) {
      c.tod -= 24;
      c.day += 1;
    }
    const h = Math.floor(c.tod);
    if (h !== lastHour) {
      lastHour = h;
      bus.emit('clock:hour', { hour: h, day: c.day });
    }
    const p = phaseOf(c.tod);
    if (p !== lastPhase) {
      bus.emit('clock:phase', { phase: p, prev: lastPhase });
      lastPhase = p;
    }
  }

  function pass() { if (c.gate) set(SUNSET, c.day); } // set מעביר אל אחרי כל ימי המנוחה הצמודים
  function set(hours, d = c.day, exact = false) {
    c.tod = ((hours % 24) + 24) % 24;
    c.day = d;
    c.gate = 0;
    if (!exact) { const q = outOfShabbat(c.day, c.tod); c.day = q.day; c.tod = q.tod; }
    lastHour = Math.floor(c.tod);
    const p = phaseOf(c.tod);
    if (p !== lastPhase) {
      bus.emit('clock:phase', { phase: p, prev: lastPhase });
      lastPhase = p;
    }
  }

  return {
    advance,
    set,
    pass,
    /** מחכים לכניסת השבת (17:59 של יום שישי) */
    get gate() { return c.gate > 0; },
    set keeper(v) { c.keeper = !!v; },
    get t() { return c.t; },
    get tod() { return shown ?? c.tod; },
    view(h) { shown = Number.isFinite(h) ? ((h % 24) + 24) % 24 : null; },
    get day() { return c.day; },
    get phase() { return shown != null ? phaseOf(shown) : lastPhase; },
    get scale() { return c.scale; },
    set scale(v) { c.scale = v; },
    get frozen() { return c.frozen; },
    get catchUp() { return c.catchUp; },
    set catchUp(v) { c.catchUp = !!v; },
    set frozen(v) { c.frozen = !!v; },
    // "17:05"
    label() {
      const h = Math.floor(c.tod);
      const mm = Math.floor((c.tod - h) * 60);
      return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
    },
    save: () => ({ t: c.t, tod: c.tod, day: c.day, scale: c.scale }),
    load(s) {
      if (!s) return;
      // שמירה פגומה (null / טקסט במקום מספר) — לא מקלקלת את השעון
      const num = (v, d) => (Number.isFinite(v) ? v : d);
      c.t = Math.max(0, num(s.t, c.t));
      c.scale = num(s.scale, 0) > 0 ? s.scale : c.scale;
      const d = Math.max(1, Math.round(num(s.day, c.day)));
      calendar.setReal(!!(real && real() && today), d, today ? today() : 0);
      set(num(s.tod, c.tod), d);
    },
    /** הלוח לפי התאריך של היום (true) או לפי קצב המשחק (false) */
setRealDate(on) { if (!!on === calendar.real || !today || (on && !today())) return; calendar.setReal(on, c.day, on ? today() : 0); set(c.tod); },
    /** קדימה בזמן אל ההכנות של החג הבא מהסוג הזה (הטלפון) — כמו שינה ארוכה */
    jumpToFeast(id) { const d = calendar.dayOf(id, c.day, c.tod); if (!d) return false; set(c.tod, d); return true; },
  };
}
