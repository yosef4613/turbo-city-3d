// שעון המשחק. מתקדם רק בצעדי הסימולציה (דטרמיניסטי).
// t — שניות סימולציה מאז ההתחלה. tod — השעה ביום (0–24). day — מספר היום (מ-1).
// scale — דקות משחק לכל שנייה אמיתית (ברירת מחדל 1: יום שלם = 24 דקות אמיתיות).
// השעון רץ ברצף, בלי עצירות ובלי דילוגים. ימי השבוע (ראשון עד חמישי, בלי שישי ושבת) — shared/shabbat.js.
// אירועים: 'clock:hour' {hour, day} · 'clock:phase' {phase, prev} (dawn|day|dusk|night)

export function phaseOf(tod) {
  if (tod >= 5 && tod < 7) return 'dawn';
  if (tod >= 7 && tod < 18) return 'day';
  if (tod >= 18 && tod < 20) return 'dusk';
  return 'night';
}

export function createClock(bus, { tod = 17, day = 1, scale = 1 } = {}) {
  // catchUp (סבב 6, r6-flow): true בצעד סימולציה שאחריו יש עוד צעד באותו פריים (מחשב איטי: 2–6 צעדים לפריים).
  // מערכת יכולה לדלג בו על עבודה שרק התמונה צריכה (או על רכבים רחוקים) — בלי להאט את המשחק. בצעדים ידניים (בדיקות) — תמיד false.
  const c = { t: 0, tod, day, scale, frozen: false, catchUp: false };
  let lastHour = Math.floor(tod);
  let lastPhase = phaseOf(tod);
  let shown = null; // view(h): השעה שרואים בלבד (מצב צילום) — בלי אירועים, בלי שמירה, והשעון עצמו לא זז

  function advance(dt) {
    c.t += dt;
    if (c.frozen) return;
    c.tod += (dt * c.scale) / 60;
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

  function set(hours, d = c.day) {
    c.tod = ((hours % 24) + 24) % 24;
    c.day = d;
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
      const v = shown ?? c.tod, h = Math.floor(v); // מה שרואים בשמיים (view)
      const mm = Math.floor((v - h) * 60);
      return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
    },
    save: () => ({ t: c.t, tod: c.tod, day: c.day, scale: c.scale }),
    load(s) {
      if (!s) return;
      // שמירה פגומה (null / טקסט במקום מספר) — לא מקלקלת את השעון
      const num = (v, d) => (Number.isFinite(v) ? v : d);
      c.t = Math.max(0, num(s.t, c.t));
      c.scale = num(s.scale, 0) > 0 ? s.scale : c.scale;
      set(num(s.tod, c.tod), Math.max(1, Math.round(num(s.day, c.day))));
    },
  };
}
