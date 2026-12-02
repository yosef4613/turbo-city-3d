// ציור ואווירה — איכות אוטומטית ורזולוציה דינמית (לוגיקה טהורה, בלי three — נבדקת ב-node: tests/perf/autoq.mjs).
// מתחילים בבינונית. כל 2 שניות — ממוצע הפריימים בחלון:
//  · איטי (מתחת ל-DOWN_FPS בשני חלונות רצופים): קודם מורידים רזולוציה (עד MIN_SCALE), ורק אחר כך רמה.
//  · מהיר (מעל UP_FPS ב-UP_WINDOWS חלונות רצופים): מעלים רזולוציה עד 1, ואחר כך מנסים רמה גבוהה יותר "על תנאי":
//    אם בתוך תקופת הניסיון הקצב יורד — חוזרים, והרמה ההיא נחסמת ל-BLOCK_REVERT שניות (בלי "ריצוד" בין רמות).
//    רמה שירדנו ממנה בגלל איטיות — נחסמת ל-BLOCK_DOWN שניות.
//  · אחרי כל שינוי — זמן התייצבות (קומפילציה, הקצאת מאגרים) שבו לא מודדים.
//  · פריים ארוך במיוחד (חזרה מלשונית אחרת, השהיה) — לא נספר.
//  · חירום (סבב 4, בקשת הבעלים — 6–8 fps במשחק האמיתי על HD 620): חלון קצר של שנייה מתחת ל-EM_FPS (30) —
//    מיד ל-low ולרזולוציה EM_SCALE (0.5), בלי לחכות לחלונות של 2 שנ׳ ולירידה בצעדים. נספרים גם פריימים איטיים
//    מאוד (עד EM_MAX_DT) — בדיוק המצב שבו הבקר הרגיל לא ראה כלום. שנייה אחרי כל שינוי (לא 3).
export const LEVELS = ['low', 'medium', 'high'];
export const AQ = {
  WINDOW: 2, // שניות לחלון מדידה
  DOWN_FPS: 48,
  UP_FPS: 57,
  UP_WINDOWS: 5, // 10 שניות של קצב מלא לפני עלייה
  SETTLE: 3, // שניות התייצבות אחרי שינוי
  PROBATION: 8, // שניות ניסיון לרמה חדשה
  MIN_SCALE: 0.7,
  STEP_DOWN: 0.15,
  STEP_UP: 0.1,
  MAX_DT: 0.25,
  BLOCK_DOWN: 90,
  BLOCK_REVERT: 300,
  EM_FPS: 30, // חירום: מתחת לזה בחלון של EM_WINDOW — ישר ל-low ב-EM_SCALE
  EM_WINDOW: 1,
  EM_SCALE: 0.5,
  EM_SETTLE: 1, // שניות אחרי שינוי לפני שהחירום מודד
  EM_MAX_DT: 2.5, // פריים ארוך מזה (חזרה מלשונית מוסתרת) — לא נספר גם בחירום; פריים אמיתי של 1–2 שנ' (תקיעה ב-HD 620) — נספר
};

export function createAutoQuality({ start = 'medium', scale = 1, maxLevel = 'high', minScale = AQ.MIN_SCALE } = {}) {
  const S = {
    level: LEVELS.includes(start) ? start : 'medium',
    scale,
    blocked: new Map(), // רמה → עד מתי חסומה (שניות שעון פנימי)
    maxIdx: Math.max(0, LEVELS.indexOf(maxLevel)),
    settle: AQ.SETTLE,
    win: { t: 0, n: 0 },
    slow: 0,
    fast: 0,
    probation: 0, // >0 — שניות שנותרו לניסיון של רמה חדשה
    probationFrom: null,
    changes: 0,
    lastFps: 0,
    history: [], // [{t, what, from, to, fps}]
    em: { t: 0, n: 0 }, // חלון החירום
    since: 0, // שניות מאז השינוי האחרון
  };
  let clock = 0;
  const idx = (l) => LEVELS.indexOf(l);
  const note = (what, from, to) => {
    S.history.push({ t: Math.round(clock), what, from, to, fps: S.lastFps });
    if (S.history.length > 30) S.history.shift();
    S.changes++;
    S.settle = AQ.SETTLE;
    S.slow = 0; S.fast = 0;
    S.win.t = 0; S.win.n = 0;
    S.em.t = 0; S.em.n = 0; S.since = 0;
  };
  const setLevel = (l, why) => { const from = S.level; S.level = l; note(why, from, l); return { level: l, scale: S.scale }; };
  const setScale = (s) => { const from = S.scale; S.scale = Math.round(s * 100) / 100; note('scale', from, S.scale); return { scale: S.scale }; };

  // dt — זמן אמיתי מאז הפריים הקודם. מחזיר null, או {level?, scale} כשצריך לשנות
  function feed(dt) {
    if (!(dt > 0) || dt > AQ.EM_MAX_DT) return null;
    clock += dt;
    S.since += dt;
    // חירום — לפני הכול (גם בזמן ההתייצבות הרגילה, שנייה אחרי שינוי)
    if (S.since >= AQ.EM_SETTLE) {
      S.em.t += dt; S.em.n++;
      if (S.em.t >= AQ.EM_WINDOW) {
        const f = S.em.n / S.em.t;
        S.em.t = 0; S.em.n = 0;
        const emScale = Math.min(AQ.EM_SCALE, minScale);
        if (f < AQ.EM_FPS && (S.level !== 'low' || S.scale > emScale + 1e-6)) {
          S.lastFps = Math.round(f * 10) / 10;
          for (let i = 1; i < LEVELS.length; i++) S.blocked.set(LEVELS[i], clock + AQ.BLOCK_DOWN);
          S.probation = 0; S.probationFrom = null;
          const from = S.level + '@' + S.scale;
          S.level = 'low'; S.scale = emScale;
          note('emergency', from, 'low@' + emScale);
          return { level: 'low', scale: emScale };
        }
      }
    }
    if (dt > AQ.MAX_DT) return null;
    if (S.settle > 0) { S.settle -= dt; return null; }
    if (S.probation > 0) S.probation -= dt;
    S.win.t += dt; S.win.n++;
    if (S.win.t < AQ.WINDOW) return null;
    const fps = S.win.n / S.win.t;
    S.lastFps = Math.round(fps * 10) / 10;
    S.win.t = 0; S.win.n = 0;
    if (fps < AQ.DOWN_FPS) { S.slow++; S.fast = 0; } else if (fps >= AQ.UP_FPS) { S.fast++; S.slow = 0; } else { S.slow = 0; S.fast = 0; }

    // רמה חדשה שנכשלה בתקופת הניסיון — חוזרים מיד, וחוסמים אותה
    if (S.probation > 0 && fps < AQ.DOWN_FPS && S.probationFrom) {
      S.blocked.set(S.level, clock + AQ.BLOCK_REVERT);
      const back = S.probationFrom;
      S.probation = 0; S.probationFrom = null;
      return setLevel(back, 'revert');
    }
    if (S.slow >= 2) {
      if (S.scale > minScale + 1e-6) return setScale(Math.max(minScale, S.scale - AQ.STEP_DOWN));
      const i = idx(S.level);
      if (i > 0) { S.blocked.set(S.level, clock + AQ.BLOCK_DOWN); S.scale = Math.max(minScale, 0.85); return setLevel(LEVELS[i - 1], 'down'); }
      S.slow = 0;
      return null;
    }
    if (S.fast >= AQ.UP_WINDOWS) {
      if (S.scale < 1 - 1e-6) return setScale(Math.min(1, S.scale + AQ.STEP_UP));
      const i = idx(S.level);
      const next = LEVELS[i + 1];
      if (next && i + 1 <= S.maxIdx && !((S.blocked.get(next) || 0) > clock)) {
        S.probationFrom = S.level;
        S.probation = AQ.PROBATION + AQ.SETTLE;
        return setLevel(next, 'up');
      }
      S.fast = 0;
    }
    if (S.probation <= 0) S.probationFrom = null;
    return null;
  }

  return {
    feed,
    get level() { return S.level; },
    get scale() { return S.scale; },
    get lastFps() { return S.lastFps; },
    get changes() { return S.changes; },
    history: () => S.history.slice(),
    blocked: () => [...S.blocked].filter(([, u]) => u > clock).map(([l]) => l),
  };
}
