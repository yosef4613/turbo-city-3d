// ציור ואווירה — איכות אוטומטית ורזולוציה דינמית (לוגיקה טהורה, בלי three — נבדקת ב-node: tests/perf/perf.mjs,
// tests/perf/gpu/autoq.mjs).
// שתי שכבות:
//  1. הרזולוציה (r6-gpu — ‏HD 620, יעד 45 fps): בקר לפי זמן הפריים, יעד TARGET_MS (22 מ"ש). כל RES_WINDOW שניות —
//     החציון של זמני הפריימים בחלון (פריים בודד ארוך — איסוף זבל, טעינה — לא מוריד רזולוציה; פריימים ארוכים באמת,
//     גם 300–2500 מ"ש, נספרים: בחלון של 1.5 שנ' יש לפחות פריים אחד). מעל TARGET·HI — יורדים בצעד יחסי (המודל: חלק
//     PIX_FRAC מזמן הפריים תלוי בפיקסלים, כלומר ב-scale²), עד MAX_DOWN לצעד; מתחת ל-TARGET·LO — עולים ב-STEP_UP.
//     בין שני הגבולות — לא נוגעים (היסטרזיס). שינוי לכל היותר פעם בחלון (+RES_SETTLE), בקפיצות של QUANT (בלי ריצוד).
//     עלייה שמחזירה את הזמן מעל הגבול — חוזרים, והעלייה חסומה ל-UP_BLOCK שנ'. ירידה שלא שיפרה כמעט כלום (פחות
//     מ-MIN_GAIN מהצפוי, פעמיים ברציפות — הצוואר הוא CPU/דרייבר ולא הפיקסלים) — מחזירים את הצעד האחרון ולא יורדים
//     CPU_HOLD שנ' (אין טעם בתמונה מטושטשת שלא מאיצה כלום).
//  2. הרמה (low/medium/high) — כמו קודם: ברזולוציה המינימלית ועדיין איטי (2 חלונות) — רמה למטה; ברזולוציה מלאה ומהיר
//     (מתחת ל-1000/UP_FPS מ"ש) במשך UP_TIME שנ' — רמה למעלה "על תנאי" (נכשלה בתקופת הניסיון — חוזרים וחוסמים).
//  · חירום (סבב 4, בקשת הבעלים — 6–8 fps על HD 620): חלון של שנייה מתחת ל-EM_FPS — מיד low ורזולוציה EM_SCALE, אבל לא
//    מתחת לרצפה (minScale — ב-index.js לפי ~540 שורות; דוח הבודק R5-04).
//  · התחלה (דוח GPU v1-r6b: הפריים הראשון אחרי הטעינה ~1.3 שנ' → חירום ל-50% ולא חזר 25 שנ'): GRACE שניות בלי החלטות,
//    וכל החלטה רק אחרי MIN_FRAMES פריימים בחלון — פריים חריג בודד לא מוריד. עלייה מהירה (STEP_UP_FAST) כשיש מרווח.
export const LEVELS = ['low', 'medium', 'high'];
export const AQ = {
  // הרמה
  UP_FPS: 57,
  UP_TIME: 10, // שניות של קצב מלא (ברזולוציה מלאה) לפני עלייה ברמה
  SETTLE: 3, // שניות התייצבות אחרי שינוי רמה
  PROBATION: 8, // שניות ניסיון לרמה חדשה
  BLOCK_DOWN: 90,
  BLOCK_REVERT: 300,
  // הרזולוציה
  TARGET_MS: 22,
  RES_WINDOW: 1.5, // שניות לחלון
  RES_SETTLE: 0.5, // אחרי שינוי רזולוציה (הקצאת מאגרים) — לא מודדים
  HI: 1.12, // מעל 22·1.12 ≈ 24.6 מ"ש (‏~41 fps) — יורדים
  LO: 0.82, // מתחת ל-22·0.82 ≈ 18 מ"ש (‏~55 fps) — עולים
  QUANT: 0.05,
  MAX_DOWN: 0.75, // צעד ירידה: לכל היותר ×0.75 ברזולוציה (‏~×0.56 בפיקסלים)
  STEP_UP: 0.05,
  STEP_UP_FAST: 0.1, // כשזמן הפריים מתחת ל-FAST·יעד (‏~17.6 מ"ש — כולל vsync של 60Hz): עולים בצעדים כפולים
  FAST: 0.8,
  GRACE: 2, // שניות בהתחלה (הפריים הראשון אחרי הטעינה — 1–2 שנ' ב-HD 620) בלי שום החלטה
  MIN_FRAMES: 3, // החלטה (גם חירום) רק אחרי לפחות 3 פריימים בחלון; פריים חריג בודד — לא מוריד
  MAX_WIN: 5, // ...אבל לא מחכים יותר מ-5 שנ' (פחות מ-0.6 fps — כן מחליטים)
  PIX_FRAC: 0.6, // ההנחה: 60% מזמן הפריים — פיקסלים
  MIN_GAIN: 0.25,
  CPU_HOLD: 20,
  UP_BLOCK: 15,
  MIN_SCALE: 0.7,
  MAX_DT: 2.5, // פריים ארוך מזה (חזרה מלשונית מוסתרת, השהיה) — לא נספר בכלל
  // חירום
  EM_FPS: 30,
  EM_WINDOW: 1,
  EM_SCALE: 0.5,
  EM_SETTLE: 1,
  EM_MAX_DT: 2.5,
};

export function createAutoQuality({ start = 'medium', scale = 1, maxLevel = 'high', minScale = AQ.MIN_SCALE, maxScale = 1, targetMs = AQ.TARGET_MS, lock = false } = {}) {
  const S = {
    level: LEVELS.includes(start) ? start : 'medium',
    scale,
    blocked: new Map(), // רמה → עד מתי חסומה (שניות שעון פנימי)
    maxIdx: Math.max(0, LEVELS.indexOf(maxLevel)),
    settle: AQ.SETTLE,
    probation: 0, // >0 — שניות שנותרו לניסיון של רמה חדשה
    probationFrom: null,
    changes: 0,
    lastFps: 0,
    lastMs: 0,
    history: [], // [{t, what, from, to, fps}]
    em: { t: 0, n: 0, lastN: 0 }, // חלון החירום
    since: 0, // שניות מאז השינוי האחרון
    // הרזולוציה
    rt: 0, rn: 0, rsettle: 0,
    slowAtMin: 0, // חלונות רצופים איטיים ברזולוציה המינימלית
    fastFull: 0, // שניות רצופות מהירות ברזולוציה המלאה
    down: null, // הירידה האחרונה {from, to, ms} — לבדיקה בחלון הבא
    up: null, // העלייה האחרונה {from} — "על תנאי"
    weak: 0, // ירידות רצופות שלא עזרו
    noDownUntil: 0,
    noUpUntil: 0,
    holdMul: 1,
    grace: AQ.GRACE,
  };
  const ring = new Float32Array(512); // זמני הפריימים בחלון (מ"ש)
  let clock = 0;
  const idx = (l) => LEVELS.indexOf(l);
  const q = (v) => Math.round(v / AQ.QUANT) * AQ.QUANT;
  const r2 = (v) => Math.round(v * 100) / 100;
  const note = (what, from, to) => {
    S.history.push({ t: Math.round(clock), what, from, to, fps: S.lastFps });
    if (S.history.length > 30) S.history.shift();
    S.changes++;
    S.since = 0;
    S.em.t = 0; S.em.n = 0;
    S.rt = 0; S.rn = 0;
  };
  const setLevel = (l, why) => {
    const from = S.level; S.level = l;
    note(why, from, l);
    S.settle = AQ.SETTLE; S.rsettle = AQ.SETTLE;
    S.slowAtMin = 0; S.fastFull = 0; S.down = null; S.up = null; S.weak = 0;
    return { level: l, scale: S.scale };
  };
  const setScale = (s, why = 'scale') => {
    const from = S.scale; S.scale = r2(s);
    note(why, from, S.scale);
    S.rsettle = AQ.RES_SETTLE;
    return { scale: S.scale };
  };
  const median = (n) => {
    const a = Array.from(ring.subarray(0, n)).sort((x, y) => x - y);
    return n % 2 ? a[n >> 1] : (a[n / 2 - 1] + a[n / 2]) / 2;
  };

  // lock (‏high ידני, יעד 25 מ"ש): במסך של 60Hz הפריימים מגיעים ב-16.7 או 33.3 — פריים של 24 מ"ש נותן תערובת, והחציון קופץ
  // בין השניים (למעלה-למטה בלי סוף). ממוצע בלי ה-10% הארוכים: הקצב האמיתי, ותקיעה בודדת עדיין לא מורידה.
  const trimmed = (n) => {
    const a = Array.from(ring.subarray(0, n)).sort((x, y) => x - y), k = Math.max(1, Math.ceil(n * 0.9));
    let s = 0; for (let i = 0; i < k; i++) s += a[i];
    return s / k;
  };

  // החירום יורד לרצפה — לא מתחתיה (דוח הבודק R5-04: הרצפה לא נאכפה, ו-640×360 מטושטש מדי)
  const emScale = () => Math.max(AQ.EM_SCALE, minScale);
  // חירום מותר: רמה גבוהה מ-low, או רזולוציה מעל המינימום — אלא אם כבר התברר שהפיקסלים לא הצוואר (cpu-bound)
  // lock (r4-fast2x): ‏high שנבחר ידנית — רק הרזולוציה זזה; הרמה אף פעם לא, גם לא בחירום
  const canEmergency = () => !lock && (S.level !== 'low' || (S.scale > emScale() + 1e-6 && clock >= S.noDownUntil));
  function emergency(f) {
    S.lastFps = Math.round(f * 10) / 10;
    for (let i = 1; i < LEVELS.length; i++) S.blocked.set(LEVELS[i], clock + AQ.BLOCK_DOWN);
    S.probation = 0; S.probationFrom = null;
    const wasLow = S.level === 'low', fromScale = S.scale;
    const from = S.level + '@' + S.scale;
    const es = emScale();
    S.level = 'low'; S.scale = es;
    note('emergency', from, 'low@' + es);
    S.rsettle = AQ.EM_SETTLE; S.settle = AQ.EM_SETTLE;
    S.slowAtMin = 0; S.fastFull = 0; S.up = null; S.weak = 0;
    // רק רזולוציה ירדה (כבר היינו ב-low) — בחלון הבא בודקים אם זה עזר; לא עזר → מחזירים מיד (צוואר CPU)
    S.down = wasLow && fromScale > es ? { from: fromScale, to: es, ms: 1000 / Math.max(f, 1e-3), em: true } : null;
    return { level: 'low', scale: es };
  }

  // dt — זמן אמיתי מאז הפריים הקודם (שניות). מחזיר null, או {level?, scale} כשצריך לשנות
  function feed(dt) {
    if (!(dt > 0) || dt > AQ.EM_MAX_DT) return null;
    clock += dt;
    if (S.grace > 0) { S.grace -= dt; return null; }
    S.since += dt;
    // חירום — לפני הכול (שנייה אחרי כל שינוי)
    if (S.since >= AQ.EM_SETTLE) {
      S.em.t += dt; S.em.n++;
      if (S.em.t >= AQ.EM_WINDOW) {
        const f = S.em.n / S.em.t;
        S.em.lastN = S.em.n;
        S.em.t = 0; S.em.n = 0;
        if (f < AQ.EM_FPS && S.em.lastN >= AQ.MIN_FRAMES && canEmergency()) return emergency(f);
      }
    }
    if (dt > AQ.MAX_DT) return null;
    if (S.settle > 0) S.settle -= dt;
    if (S.probation > 0) S.probation -= dt;
    if (S.rsettle > 0) { S.rsettle -= dt; return null; }
    if (S.rn < ring.length) ring[S.rn] = dt * 1000;
    S.rn++; S.rt += dt;
    if (S.rt < AQ.RES_WINDOW) return null;
    if (S.rn < AQ.MIN_FRAMES && S.rt < AQ.MAX_WIN) return null; // מעט מדי פריימים — מחכים עוד (פריים חריג בודד)
    const n = Math.min(S.rn, ring.length);
    const ms = lock ? trimmed(n) : median(n), win = S.rt;
    S.rt = 0; S.rn = 0;
    S.lastMs = Math.round(ms * 10) / 10;
    S.lastFps = Math.round(10000 / ms) / 10;
    const T = targetMs, hi = T * AQ.HI, lo = T * AQ.LO;

    // רמה חדשה שנכשלה בתקופת הניסיון — חוזרים מיד, וחוסמים אותה
    if (S.probation > 0 && S.probationFrom && ms > hi) {
      S.blocked.set(S.level, clock + AQ.BLOCK_REVERT);
      const back = S.probationFrom;
      S.probation = 0; S.probationFrom = null;
      return setLevel(back, 'revert');
    }
    if (S.probation <= 0) S.probationFrom = null;

    // הירידה האחרונה — האם עזרה?
    if (S.down) {
      const d = S.down; S.down = null;
      const expect = AQ.PIX_FRAC * (1 - (d.to / d.from) ** 2);
      const gain = (d.ms - ms) / d.ms;
      if (gain < AQ.MIN_GAIN * expect) S.weak += d.em ? 2 : 1; else S.weak = 0;
      if (S.weak >= 2) {
        S.weak = 0;
        S.noDownUntil = clock + AQ.CPU_HOLD * S.holdMul;
        S.holdMul = Math.min(6, S.holdMul * 2); // שוב ושוב צוואר CPU — מנסים לעתים רחוקות יותר
        if (d.from > S.scale) return setScale(Math.min(maxScale, d.from), 'cpu-bound');
      }
    }
    // העלייה האחרונה — "על תנאי"
    if (S.up) {
      const u = S.up; S.up = null;
      if (ms > hi) { S.noUpUntil = clock + AQ.UP_BLOCK; return setScale(u.from, 'scale-revert'); }
    }

    // חלון שכולו מתחת ל-EM_FPS — חירום גם כאן (החלון הזה מאפס את חלון החירום)
    if (ms > 1000 / AQ.EM_FPS && canEmergency()) return emergency(1000 / ms);
    if (ms > hi) {
      S.fastFull = 0;
      if (S.scale > minScale + 1e-6 && clock >= S.noDownUntil) {
        S.slowAtMin = 0;
        const k = Math.max(0.3, 1 - (ms - T) / (AQ.PIX_FRAC * ms));
        const f = Math.max(AQ.MAX_DOWN, Math.sqrt(k));
        let ns = Math.floor((S.scale * f + 1e-6) / AQ.QUANT) * AQ.QUANT;
        ns = Math.max(minScale, Math.min(ns, S.scale - AQ.QUANT));
        S.down = { from: S.scale, to: r2(ns), ms };
        return setScale(ns);
      }
      // ברזולוציה המינימלית (או "צוואר CPU") ועדיין איטי — אחרי 2 חלונות: רמה למטה
      if ((S.scale <= minScale + 1e-6 || clock < S.noDownUntil) && S.settle <= 0 && ++S.slowAtMin >= 2) {
        S.slowAtMin = 0;
        const i = idx(S.level);
        if (i > 0 && !lock) {
          S.blocked.set(S.level, clock + AQ.BLOCK_DOWN);
          S.scale = r2(Math.max(minScale, Math.min(maxScale, 0.85)));
          return setLevel(LEVELS[i - 1], 'down');
        }
      }
      return null;
    }
    S.slowAtMin = 0;
    if (ms < lo) {
      if (S.scale < maxScale - 1e-6) {
        S.fastFull = 0;
        if (clock < S.noUpUntil) return null;
        S.up = { from: S.scale };
        return setScale(Math.min(maxScale, q(S.scale + (ms < T * AQ.FAST ? AQ.STEP_UP_FAST : AQ.STEP_UP))));
      }
      // ברזולוציה המלאה ובקצב מלא — רמה למעלה (על תנאי)
      if (!lock && ms < 1000 / AQ.UP_FPS && S.settle <= 0) {
        S.fastFull += win;
        if (S.fastFull >= AQ.UP_TIME) {
          S.fastFull = 0;
          const i = idx(S.level);
          const next = LEVELS[i + 1];
          if (next && i + 1 <= S.maxIdx && !((S.blocked.get(next) || 0) > clock)) {
            S.probationFrom = S.level;
            S.probation = AQ.PROBATION + AQ.SETTLE;
            return setLevel(next, 'up');
          }
        }
      } else S.fastFull = 0;
      return null;
    }
    S.fastFull = 0;
    return null;
  }

  // הרצפה לפי גודל החלון (index.js: לפחות ~540 שורות אמיתיות) — מתעדכנת בשינוי גודל; מחזיר סקאלה חדשה אם השתנתה
  function setMinScale(m) {
    minScale = Math.max(0.25, Math.min(maxScale, m));
    if (S.scale < minScale - 1e-6) { S.scale = Math.round(minScale * 100) / 100; return S.scale; }
    return null;
  }

  return {
    feed,
    lock,
    setMinScale,
    get minScale() { return minScale; },
    get level() { return S.level; },
    get scale() { return S.scale; },
    get lastFps() { return S.lastFps; },
    get lastMs() { return S.lastMs; },
    get changes() { return S.changes; },
    history: () => S.history.slice(),
    blocked: () => [...S.blocked].filter(([, u]) => u > clock).map(([l]) => l),
  };
}
