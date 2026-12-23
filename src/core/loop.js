// הלולאה: צעד סימולציה קבוע של 1/60 שנייה (update), ופריים לכל ציור (frame עם alpha לאינטרפולציה).
// עד MAX_STEPS צעדים לפריים, ובתקציב זמן (STEP_BUDGET_MS) — כך שגם ב-6–10 fps המשחק רץ במהירות אמיתית
// (קודם: 5 צעדים = "הילוך איטי" מתחת ל-12 fps — דוח ה-GPU של הבעלים). רק אם הסימולציה עצמה איטית מדי
// (התקציב נגמר) — המשחק מאט במקום "להתפוצץ" (בלי ספירלת מוות).
// במצב בדיקה הלולאה לא מריצה סימולציה לבד (manual) — רק step(n) מקדם אותה, כך שהתוצאה דטרמיניסטית.

// סבב 3, מהירות שלב 2 ("ספירלת מוות" ב-HD 620): כשהסימולציה עצמה יקרה, כל צעד השלמה מאריך את הפריים, שדורש
// עוד צעדים בפריים הבא… התקציב לפריים ירד ל-24 מ"ש (~40% מפריים של 16 fps), ואם צעד אחד לבד יקר (ממוצע נע) —
// מספר הצעדים המרבי נגזר מהתקציב מראש (לא רק "שוברים באמצע"). כשלא מספיקים — המשחק מאט מעט, הפריים לא מתארך.
// סבב 6 (r6-flow, "שהמשחק יזרום"): מדד זרימה — כל פריים נרשם (זמן בין פריימים לפי חותמות rAF, וזמן ה-CPU של
// המשחק: סימולציה + ציור + עבודה דחויה) במאגר טבעתי קבוע (בלי הקצאות). flow() מחזיר אחוזונים 50/95/99, המקסימום,
// וכמה פריימים מעל 33 / 50 מ"ש (גם לדקה). ‏flowReset() — מתחילים לספור מעכשיו (למשל בתחילת נסיעה).
export const STEP = 1 / 60;
const MAX_STEPS = 15; // 0.25 שנ׳ — כמו הגבול של real
const STEP_BUDGET_MS = 24; // זמן סימולציה מרבי לפריים
const FLOW_N = 8192; // ~2–3 דקות של פריימים

// אחוזונים ממאגר טבעתי: n הערכים האחרונים, דרך מערך עזר קבוע (נקרא לעיתים רחוקות — לוח האבחון, בדיקות)
function ringStats(buf, end, n, scratch) {
  const N = buf.length;
  n = Math.min(n, N);
  for (let k = 0; k < n; k++) scratch[k] = buf[(end - n + k + N) % N];
  const a = scratch.subarray(0, n);
  a.sort();
  const at = (p) => (n ? a[Math.min(n - 1, Math.floor(p * n))] : 0);
  let sum = 0, o33 = 0, o50 = 0;
  for (let k = 0; k < n; k++) { const v = a[k]; sum += v; if (v > 33.4) o33++; if (v > 50) o50++; }
  return { n, sumMs: sum, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: n ? a[n - 1] : 0, over33: o33, over50: o50 };
}

export function createLoop({ update, frame, idle = null, manual = false, budgeted = false }) {
  let acc = 0;
  let last = 0;
  // הילוך איטי (הקפיצה ב-m14): כמה זמן סימולציה עובר בכל שנייה אמיתית. 1 — רגיל. rateLeft — שניות אמיתיות עד שחוזרים לבד ל-1
  let rate = 1, rateLeft = 0;
  let running = false;
  let rafId = 0;
  let ticks = 0;
  const fps = { value: 0, frames: 0, t: 0 };
  // מדידות הפריים האחרון (לאבחון; אותו אובייקט, בלי הקצאות): צעדים, זמן הסימולציה, זמן ה-frame, צעדים שוויתרנו עליהם
  // rawMs — הזמן האמיתי מאז הפריים הקודם (לפני החיתוך ל-0.25 שנ'; 0 בפריים הראשון ובצעדים ידניים)
  // stepLeft — כמה צעדים עוד נשארו בפריים הזה אחרי הצעד שרץ עכשיו (0 = האחרון; ‏clock.catchUp לפי זה)
  const stats = { steps: 0, simMs: 0, frameMs: 0, idleMs: 0, dropped: 0, stepAvg: 1, droppedTotal: 0, rawMs: 0, stepLeft: 0 };
  // מדד הזרימה: dt בין פריימים (מ"ש, לפני החיתוך ל-0.25 שנ׳) ו-CPU של המשחק בפריים (מ"ש)
  const flowDt = new Float32Array(FLOW_N), flowCpu = new Float32Array(FLOW_N), flowScratch = new Float32Array(FLOW_N);
  let flowI = 0, flowCount = 0;

  function stepOnce() {
    update(STEP);
    ticks++;
  }

  function tick(now) {
    if (!running) return;
    rafId = requestAnimationFrame(tick);
    const t = now / 1000;
    let real = last ? t - last : STEP;
    const rawMs = last ? real * 1000 : 0;
    stats.rawMs = rawMs;
    last = t;
    if (real > 0.25) real = 0.25; // חזרה מלשונית מוסתרת
    const tStart = performance.now();
    if (!manual) {
      if (rate !== 1 && (rateLeft -= real) <= 0) rate = 1;
      acc += real * rate;
      let n = 0;
      const t0 = tStart;
      // כמה צעדים נכנסים בתקציב לפי עלות צעד ממוצעת (לפחות 2: גם במחשב איטי מאוד המשחק לא "קופא")
      const cap = Math.max(2, Math.min(MAX_STEPS, Math.floor(STEP_BUDGET_MS / Math.max(0.05, stats.stepAvg))));
      const planned = Math.min(cap, Math.floor(acc / STEP));
      while (acc >= STEP && n < cap) {
        stats.stepLeft = Math.max(0, planned - n - 1);
        stepOnce();
        acc -= STEP;
        n++;
        if (performance.now() - t0 > STEP_BUDGET_MS) break;
      }
      const t1 = performance.now();
      if (n) stats.stepAvg += ((t1 - t0) / n - stats.stepAvg) * 0.1;
      stats.steps = n; stats.simMs = t1 - t0; stats.dropped = 0;
      if (acc >= STEP) { stats.dropped = Math.floor(acc / STEP); stats.droppedTotal += stats.dropped; acc = 0; } // לא הספקנו — מוותרים על השארית (מאטים) במקום לצבור חוב
    } else { stats.steps = 0; stats.simMs = 0; stats.dropped = 0; }
    fps.frames++;
    fps.t += real;
    if (fps.t >= 0.5) {
      fps.value = Math.round(fps.frames / fps.t);
      fps.frames = 0;
      fps.t = 0;
    }
    const tf = performance.now();
    frame(manual ? 0 : acc / STEP, real);
    const ti = performance.now();
    stats.frameMs = ti - tf;
    if (idle && !manual) idle(tStart, false);
    stats.idleMs = performance.now() - ti;
    // הפריים הראשון אחרי start (או אחרי לשונית מוסתרת, > 1 שנ׳) — לא נספר
    if (rawMs > 0 && rawMs < 1000) {
      flowDt[flowI] = rawMs; flowCpu[flowI] = stats.simMs + stats.frameMs + stats.idleMs;
      flowI = (flowI + 1) % FLOW_N; flowCount++;
    }
  }
  // מדד הזרימה מאז flowReset (או כל המאגר): dt — זמן בין פריימים, cpu — זמן ה-CPU של המשחק בפריים
  function flow(maxFrames = FLOW_N) {
    const n = Math.min(flowCount, maxFrames, FLOW_N);
    const dt = ringStats(flowDt, flowI, n, flowScratch);
    const cpu = ringStats(flowCpu, flowI, n, flowScratch);
    const min = dt.sumMs / 60000;
    const r1 = (x) => Math.round(x * 10) / 10;
    return {
      frames: n, seconds: r1(dt.sumMs / 1000), fps: dt.sumMs > 0 ? r1(n / (dt.sumMs / 1000)) : 0,
      p50: r1(dt.p50), p95: r1(dt.p95), p99: r1(dt.p99), max: r1(dt.max),
      over33: dt.over33, over50: dt.over50, over33PerMin: min > 0 ? r1(dt.over33 / min) : 0, over50PerMin: min > 0 ? r1(dt.over50 / min) : 0,
      cpu: { p50: r1(cpu.p50), p95: r1(cpu.p95), p99: r1(cpu.p99), max: r1(cpu.max) },
    };
  }

  return {
    start() {
      if (running) return;
      // ?test&budget: הפריימים — רק מ-step() (כלי המדידה); בלי לולאת rAF שמציירת פריימים נוספים בין הצעדים
      if (manual && budgeted) return;
      running = true;
      last = 0;
      rafId = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      cancelAnimationFrame(rafId);
    },
    // צעדים סינכרוניים (בדיקות). בסוף — פריים אחד כדי שהתמונה תתעדכן.
    // budgeted (?test&budget) — כמו פריים אמיתי: הפריים מצויר לפני העבודה הדחויה, שרצה בתקציב מתחילת הצעד,
    // ו-real = n צעדים (פריים של 45 fps = 1–2 צעדים). stats.simMs/frameMs/idleMs — כמו בלולאה.
    step(n = 1, render = true) {
      stats.rawMs = 0; stats.stepLeft = 0;
      if (budgeted) {
        const t0 = performance.now();
        for (let i = 0; i < n; i++) { stats.stepLeft = n - i - 1; stepOnce(); }
        const t1 = performance.now();
        if (render) frame(0, Math.max(1, n) * STEP);
        const t2 = performance.now();
        if (idle) idle(t0, true);
        stats.steps = n; stats.simMs = t1 - t0; stats.frameMs = t2 - t1; stats.idleMs = performance.now() - t2;
        return;
      }
      const t0 = performance.now();
      for (let i = 0; i < n; i++) stepOnce();
      if (idle) idle(t0, true);
      if (render) frame(0, STEP);
    },
    // k: 0.2–1 · sec: זמן אמיתי עד החזרה ל-1 (עד 6 שנ'). הצעד עצמו לא משתנה (1/60) — רק כמה צעדים בשנייה; step() הידני לא מושפע
    setRate(k, sec = 4) {
      k = Number(k); sec = Number(sec);
      rate = Number.isFinite(k) ? Math.min(1, Math.max(0.2, k)) : 1;
      rateLeft = Number.isFinite(sec) ? Math.min(6, Math.max(0, sec)) : 4;
      return rate;
    },
    get rate() { return rate; },
    flow,
    flowReset() { flowCount = 0; },
    get ticks() { return ticks; },
    get fps() { return fps.value; },
    stats,
    get manual() { return manual; },
    set manual(v) { manual = !!v; acc = 0; },
  };
}
