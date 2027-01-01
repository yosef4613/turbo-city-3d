// מנגנון הטעינה של כל מקום שנכנסים אליו (r4-stall-doors, מכונה 46). המדריך לכותבי תוכן: docs/v2/interiors_guide.md.
// מקום נבנה בגנרטור, צעד אחרי צעד: כל yield הוא "נקודת נשימה" שבה המשחק ממשיך לרוץ. אותו גנרטור רץ בשלושה קצבים:
//   · ברקע — כשהשחקן מתקרב: פרוסה של עד 4 מ"ש אחרי כל פריים. העבודה הכבדה (גאומטריה, אפייה, דמויות) — ב-Worker.
//   · מאחורי מסך המעבר — פרוסות של עד 26 מ"ש, וביניהן הדפדפן מצייר, מטפל בקלט ומזין את השמע.
//   · מיד (ctx.sync — בדיקות דטרמיניסטיות) — הכול ברצף; אם אין בדרך הבטחות (Promise) התוצאה מוכנה באותה קריאה.
// ביציאה המקום נשאר בזיכרון (עד KEEP מקומות), והכניסה הבאה רק מחזירה אותו לסצנה.
//
// const L = createInteriorLoader(ctx, { id, build: function* (S) {… return T}, drop: (T) => {…}, variant: () => 'low', keep: true });
//   L.approach(d, speed?)  — בכל צעד בחוץ, עם המרחק לדלת: מתחיל בנייה ברקע (PREFETCH/CLOSE) ומפסיק כשמתרחקים
//   await L.ensure({ onProgress })  — מאחורי מסך המעבר: מסיים את הבנייה ומחזיר T (או זורק)
//   L.ensureNow()  — סינכרוני (ctx.sync); מחזיר T, או null אם הבנייה מחכה להבטחה
//   L.fail(e)  — ב-catch של ensure/run (במקום release+drop); toast(enterSay(e)) — ההודעה לשחקן
//   L.ready() · L.value() · L.drop()
//
// בתוך build:
//   yield;                                 — נשימה (לשים אחרי כל 2–4 מ"ש של עבודה; צעד אחד לעולם לא יותר מ-15)
//   yield 0.4;                             — נשימה + התקדמות (0..1) לפס
//   const geo = yield S.job('terminal.geo', args);   — עבודה ב-Worker (core/interior_jobs.js)
//   const m = yield import('./x.js');      — כל הבטחה
//   yield S.CLOSE;                         — מכאן עבודה בחוט הראשי ושיידרים: ברקע ממשיכים רק כשהשחקן קרוב
// בנסיעה הכול עומד — עבודות, בנייה וקומפילציה (מכונות 70, 44: פריימים ארוכים בנסיעה במרכז). מתחילים ברגל או בעמידה.
//   yield* S.texture(canvasTexture);       — העלאת אטלס גדול לכרטיס ברצועות
//   S.after(function* () {…});             — צעדים שלא חייבים לפני הכניסה (עוד דמויות): רצים ברקע אחרי שהמקום מוכן
//   yield* S.warm(group, { layer });       — גאומטריות, טקסטורות ותוכניות — לכרטיס, אחת־אחת, לפני הפריים הראשון
import * as THREE from 'three';
import { offload, offloadStats } from './interior_offload.js';
import { drawSig, meshProxy } from '../shared/mesh_proxy.js';

export const PREFETCH_R = 260;  // מ' מהדלת: העבודות ב-Worker
export const CLOSE_R = 110;     // מ' מהדלת: גם העבודה בחוט הראשי (בתקציב הרקע)
export const FAR_R = 420;       // התרחק: הבנייה ברקע נעצרת (ממשיכה כשחוזרים)
const KEEP = 2;                 // כמה מקומות נשארים בזיכרון
const BG_SLICE = 4;              // מ"ש לפריים ברקע, אחרי הפריים (רק בשניות שבהן מתקרבים לדלת; צעד בודד — עד 15)
const FG_SLICE = 26;            // מ"ש — פרוסה מאחורי מסך המעבר
const FG_COVERED = 44;          // … וכשהמסך כבר אטום (אין מה לצייר מאחוריו): פחות עצירות, ועדיין הרבה מתחת ל-100
const STILL_MS = 700;           // רכב שעומד כך הרבה זמן — כנראה חונים ונכנסים
const GAP_FRAMES = 3;           // ברקע: שיידר אחד בכל כמה פריימים (yield GAP)
const STUCK_MS = 60000;         // הבנייה לא התקדמה אף צעד הרבה זמן: מוותרים, והשליטה חוזרת לשחקן. מחשב חלש שמתקדם לאט — ממשיך
const NET_MS = 25000;           // מחכים לקובץ (או לעבודה) שלא מגיע — הרשת נתקעה: השליטה חוזרת, והבנייה ממשיכה ברקע
const STEP_WARN = 15;

const now = () => performance.now();
const isP = (x) => !!x && typeof x.then === 'function';
// הבטחה עם תקרה: אחרי NET_MS נזרקת שגיאה עם late (ההבטחה עצמה ממשיכה, והניסיון הבא מוצא אותה מוכנה)
export const LATE_SAY = 'הטעינה נתקעה — אפשר לנסות שוב בעוד רגע', FAIL_SAY = 'אי אפשר להיכנס כרגע';
export const enterSay = (e) => (e && e.late ? LATE_SAY : FAIL_SAY);
const lateErr = () => Object.assign(new Error('הקובץ לא הגיע'), { late: true });
export function arrive(p) {
  let t = 0;
  return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(lateErr()), NET_MS); })]).finally(() => clearTimeout(t));
}
const kept = [];                // [{ id, drop, busy }] — הישן ראשון
const ALL = new Map();
export const interiorSnapshot = () => ({ offload: { ...offloadStats }, places: Object.fromEntries([...ALL].map(([k, m]) => [k, m.stats()])) });
export const interiorStats = { places: {}, offload: offloadStats };

// נשימה: מחזיר את החוט לדפדפן (ציור, קלט, שמע) וחוזר מיד אחר כך — גם בלשונית מוסתרת, שבה אין requestAnimationFrame
let chan = null; const resumeQ = [];
export function breathe() {
  if (typeof MessageChannel === 'undefined') return new Promise((r) => setTimeout(r, 0));
  if (!chan) { chan = new MessageChannel(); chan.port1.onmessage = () => { const f = resumeQ.shift(); if (f) f(); }; }
  return new Promise((r) => { resumeQ.push(r); chan.port2.postMessage(0); });
}
export const nextFrame = () => new Promise((r) => {
  let done = false; const f = () => { if (!done) { done = true; r(); } };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(f, 0));
  setTimeout(f, 120);
});

const CLOSE = Symbol('close');
export const GAP = Symbol('gap');

// השחקן נוסע עכשיו (מעל קמ"ש ספורים, ועד STILL_MS אחרי שעצר), או באוויר: כדור פורח, ספינת אוויר, מצנח (r10: עצירה של 450 מ"ש מעל העיר). מחושב פעם אחת לפריים, לכל המקומות
let drvAt = -1e9, drv = false, moveAt = -1e9;
export function driving(ctx) {
  const t = now(); if (t - drvAt < 15) return drv;
  drvAt = t; drv = false;
  try { const P = ctx.api('player'); const m = P ? P.mode() : ''; if (m === 'drive') { if (Math.abs(P.position().speed || 0) > 1) moveAt = t; drv = t - moveAt < STILL_MS; } else if (m === 'sky') drv = true; } catch { /* */ }
  return drv;
}
const frames = async (n) => { for (let i = 0; i < n; i++) await nextFrame(); };

// מריץ גנרטור של צעדים בקצב נתון, גם מחוץ ל"מקום": pace() → { ms — כמה עבודה ברצף, frame — לחכות לפריים (רקע) או רק לנשום
// (מאחורי מסך) }. צעד שמחזיר הבטחה — מחכים לה. stop() → true מבטל. מחזיר true כשהסתיים
export async function runSteps(it, { pace = () => ({ ms: BG_SLICE, frame: true }), stop = null, on = null } = {}) {
  let v;
  for (;;) {
    const p = pace();
    await (p.frame ? nextFrame() : breathe());
    if (stop && stop()) { try { it.return(); } catch { /* */ } return false; }
    const t0 = now();
    do {
      const s0 = now(), r = it.next(v); v = undefined;
      if (on) on(now() - s0);
      if (r.done) return true;
      if (r.value === GAP && p.frame) { await frames(GAP_FRAMES - 1); break; }
      if (isP(r.value)) { v = await r.value; break; }
    } while (now() - t0 + 1 < p.ms);
  }
}


export function createInteriorLoader(ctx, spec) {
  const { id, build, drop: dropT = () => {}, variant = () => '', keep = true } = spec;
  const st = { id, state: 'none', mode: '', steps: 0, ms: 0, worst: 0, worstAt: '', worstLater: 0, builds: 0, hits: 0, fgMs: 0 };
  interiorStats.places[id] = st;
  let gen = null, T = null, key = '', pend = null, sendV, sendErr = null, near = false, bgOn = false, label = '', prog = 0;
  let onProg = null, waiters = [], later = [], laterOn = null;
  const api = (n) => { try { return ctx.api(n); } catch { return null; } };
  const rcall = (fn) => { const R = api('render'); try { return R && typeof R[fn] === 'function' ? R[fn]() : null; } catch { return null; } };

  const S = {
    CLOSE, GAP,
    sync: !!ctx.sync,
    // עבודה ב-Worker; direct — אותה עבודה בחוט הראשי, סינכרונית (לבנייה "מיד" של ctx.sync)
    job: (name, args, direct) => (ctx.sync && direct ? direct() : offload(name, args)),
    label(t) { mark(); label = t; },
    texture: (tex, o) => textureSteps(rcall('renderer'), tex, o),
    // עדכון של חלק מאטלס שכבר עלה (למשל שלט שצויר אחרי הכניסה): canvas — החלק, x, y — הפינה שלו בקנבס של האטלס; last — לבנות מיפים
    patch: (tex, canvas, x, y, last) => patchTexture(rcall('renderer'), tex, canvas, x, y, last),
    // עבודה שלא מעכבת את הכניסה: ברקע, אחרי ש-build הסתיים (גם כשהשחקן כבר בפנים). ב-ctx.sync אין "אחר כך" — לבדוק S.sync
    after: (g) => { later.push(g); },
    warm: (group, o = {}) => warmSteps(ctx, group, o),
  };

  // כמה זמן לקח כל שלב (label): קיר, חוט ראשי, ובאיזה קצב — לכלי המעברים
  let lt = 0, lm0 = 0;
  function mark() { const t = now(); if (lt) st.log.push(`${label || 'התחלה'}: ${Math.round(t - lt)} (חוט ראשי ${Math.round(st.ms - lm0)}) ${st.mode}`); lt = t; lm0 = st.ms; }
  function begin() {
    st.log = []; lt = now(); lm0 = 0;
    gen = build(S); T = null; pend = null; sendV = undefined; sendErr = null; prog = 0; label = '';
    key = String(variant()); st.state = 'building'; st.steps = 0; st.ms = 0; st.worst = 0; st.builds++;
  }
  function settle(err) {
    mark(); lt = 0; gen = null; pend = null;
    if (err) { T = null; st.state = 'none'; later = []; } else { st.state = 'ready'; prog = 1; runLater(); }
    const W = waiters; waiters = [];
    for (const w of W) (err ? w.reject(err) : w.resolve(T));
  }
  // מה שנדחה (S.after): פרוסה קטנה בכל פריים. מפסיק אם המקום השתחרר
  function runLater() {
    if (laterOn || !later.length) return;
    const mine = laterOn = {}; let it = null, v;
    const next = () => nextFrame().then(() => {
      if (laterOn !== mine) return false;
      if ((ctx.engine && ctx.engine.covered) || (!busy && driving(ctx))) { next(); return false; } // קודם הכניסה; ולא תוך כדי נסיעה
      const deadline = now() + BG_SLICE / 2;
      do {
        if (!it) { const g = later.shift(); if (!g) { laterOn = null; return false; } it = g(); v = undefined; }
        const t0 = now(); let r;
        try { r = it.next(v); } catch (e) { ctx.warn('פנים ' + id + ': המשך — ' + (e && e.message)); it = null; continue; }
        const ms = now() - t0; if (ms > st.worstLater) st.worstLater = Math.round(ms * 10) / 10;
        v = undefined;
        if (r.done) { it = null; continue; }
        if (r.value === GAP) { frames(GAP_FRAMES - 1).then(next); return false; }
        if (isP(r.value)) { r.value.then((x) => { v = x; next(); }, () => { it = null; next(); }); return false; }
      } while (now() + 1 < deadline);
      next(); return true;
    });
    next();
  }
  // צעד אחד. מחזיר: 'done' | 'gap' (שיידר: ברקע ממתינים כמה פריימים) | 'wait' (הבטחה) | 'close' (עוצרים ברקע עד שקרובים) | 'ok'
  function step() {
    const t0 = now();
    let r;
    try {
      if (sendErr) { const e = sendErr; sendErr = null; r = gen.throw(e); } else { const v = sendV; sendV = undefined; r = gen.next(v); }
    } catch (e) { settle(e || new Error('הבנייה נכשלה')); return 'done'; }
    const ms = now() - t0;
    st.steps++; st.ms += ms;
    if (ms > st.worst) { st.worst = Math.round(ms * 10) / 10; st.worstAt = label || '#' + st.steps; }
    if (r.done) { T = r.value; settle(null); return 'done'; }
    const v = r.value;
    if (v === CLOSE) return 'close';
    if (v === GAP) return 'gap';
    if (typeof v === 'number') { prog = Math.max(prog, v); if (onProg) onProg(prog); return 'ok'; }
    if (isP(v)) {
      const g = gen; pend = v;
      const back = (ok, x) => { if (gen !== g) return; pend = null; if (ok) sendV = x; else sendErr = x instanceof Error ? x : new Error(String(x)); if (st.mode === 'bg') pumpBg(); };
      v.then((x) => back(true, x), (e) => back(false, e));
      return 'wait';
    }
    if (v !== undefined) sendV = v; // ערך מוכן (‏S.job סינכרוני) — חוזר לגנרטור
    return 'ok';
  }

  // ---------- ברקע ----------
  // לא דרך ctx.defer: התור שם נעצר על העבודה הראשונה כשהפריים מלא, ובמחשב חלש כל פריים מלא — הבנייה לא הייתה מתקדמת.
  // כאן: פרוסה אחת אחרי כל פריים, ולא יותר מ-BG_SLICE
  let atClose = false;
  const bgIdle = () => st.mode !== 'bg' || !gen || !!pend || (atClose && !near) || driving(ctx) || !!(ctx.engine && ctx.engine.covered) || inOther();
  // השחקן בתוך מקום אחר: לא בונים ברקע (הדמויות המשותפות היו עוברות לכאן מול עיניו). ממשיכים ב-approach אחרי היציאה
  function inOther() { for (const m of ALL.values()) if (m !== me && m.busy()) return true; return false; }
  function pumpBg() {
    if (bgOn || bgIdle()) return;
    bgOn = true;
    nextFrame().then(bgRun);
  }
  function bgRun() {
    bgOn = false;
    if (bgIdle()) return;
    if (ctx.engine && ctx.engine.film) { bgOn = true; setTimeout(bgRun, 400); return; } // סרט הפתיחה: אף אחד לא נכנס לשום מקום — אחריו
    const deadline = now() + BG_SLICE;
    do {
      const r = step();
      if (r === 'close') { atClose = true; if (!near) return; }
      if (r === 'gap') { bgOn = true; frames(GAP_FRAMES).then(bgRun); return; }
      if (r === 'done') { st.mode = ''; if (T) remember(); return; }
      if (r === 'wait') return;
    } while (now() + 1 < deadline);
    pumpBg();
  }
  function start() {
    if (st.state !== 'none' && key !== String(variant()) && !busy) drop(); // מוכן או באמצע בנייה — של רמה אחרת
    if (st.state === 'none') { begin(); atClose = false; }
  }

  // ---------- מאחורי מסך המעבר ----------
  let fg = null;
  async function pumpFg() {
    const t00 = now(); let alive = t00, late = false;
    try {
      while (gen) {
        const t0 = now();
        let r = 'ok';
        const slice = ctx.engine && ctx.engine.covered ? FG_COVERED : FG_SLICE;
        while (gen && !pend && now() - t0 < slice) { r = step(); alive = now(); if (r === 'wait' || r === 'done') break; }
        if (!gen) break;
        if (now() - alive > STUCK_MS) { const g = gen; settle(new Error('הבנייה נתקעה')); try { g.return(); } catch { /* */ } break; }
        // הרשת נתקעה: הכניסה מוותרת, ומה שכבר נבנה נשאר — ממשיכים ברקע כשהקובץ יגיע
        if (pend && now() - alive > NET_MS) { late = true; const W = waiters.filter((w) => w.fg); waiters = waiters.filter((w) => !w.fg); for (const w of W) w.reject(lateErr()); break; }
        if (pend) { const p = pend; await Promise.race([p.then(() => {}, () => {}), new Promise((q) => setTimeout(q, 1000))]); } else await breathe();
      }
    } finally { fg = null; st.mode = late && gen ? 'bg' : ''; if (st.mode) pumpBg(); st.fgMs = Math.round(now() - t00); }
  }

  let busy = false; // בשימוש עכשיו (השחקן בפנים) — לא מפנים מהזיכרון
  function remember() {
    const i = kept.findIndex((k) => k.id === id); if (i >= 0) kept.splice(i, 1);
    kept.push(me);
    for (let k = 0; k < kept.length && kept.length > KEEP;) { if (kept[k] !== me && !kept[k].busy()) kept[k].drop(); else k++; }
  }
  function drop() {
    const i = kept.indexOf(me); if (i >= 0) kept.splice(i, 1);
    if (gen) { const g = gen; settle(Object.assign(new Error('הבנייה בוטלה'), { cancelled: true })); try { g.return(); } catch { /* */ } }
    const old = T; T = null; st.state = 'none'; st.mode = ''; later = []; laterOn = null;
    if (old) { try { dropT(old); } catch (e) { ctx.warn('פנים ' + id + ': שחרור — ' + (e && e.message)); } }
  }

  const me = {
    id, busy: () => busy, drop,
    ready: () => st.state === 'ready' && key === String(variant()),
    value: () => T,
    stats: () => ({ ...st, progress: prog }),
    // בכל צעד בחוץ. d — מרחק לדלת (מ'). בבדיקות דטרמיניסטיות (ctx.sync) — לא בונים ברקע
    approach(d) {
      if (ctx.sync || busy || inOther()) return;
      near = d < CLOSE_R;
      if (d < PREFETCH_R) {
        if (st.mode === 'fg' || driving(ctx)) return; // בנסיעה לא נטען, לא נבנה ולא מתקמפל כלום; גם מה שהתחיל נעצר (bgIdle)
        if (st.state !== 'none' && key !== String(variant())) drop(); // הרמה השתנתה — בונים את החדשה
        if (st.state === 'ready') return;
        if (st.state === 'none') { if (failedAt && now() - failedAt < 30000) return; start(); waiters.push({ resolve() {}, reject(e) { if (e && e.cancelled) return; failedAt = now(); ctx.warn('פנים ' + id + ': הבנייה ברקע — ' + (e && e.message)); } }); }
        st.mode = 'bg'; pumpBg();
      } else if (d > FAR_R && st.mode === 'bg') st.mode = '';
    },
    // הכניסה: מסיים את מה שנשאר. onProgress(0..1)
    async ensure({ onProgress = null } = {}) {
      start();
      if (st.state === 'ready') { st.hits++; use(); return T; }
      onProg = onProgress; if (onProg) onProg(Math.max(0.1, prog));
      const p = new Promise((resolve, reject) => waiters.push({ resolve, reject, fg: true }));
      st.mode = 'fg';
      if (!fg) fg = pumpFg();
      try { const v = await p; use(); return v; } finally { onProg = null; }
    },
    ensureNow() {
      start();
      if (st.state === 'building') waiters.push({ resolve() {}, reject(e) { failedAt = now(); throw e; } });
      while (gen && !pend) step();
      if (st.state !== 'ready') return null;
      use(); return T;
    },
    // השחקן יצא: נשאר בזיכרון (או משתחרר, אם keep=false)
    release() { busy = false; if (!keep) drop(); else if (T) remember(); },
    // הכניסה נכשלה (catch של ensure): משתחרר ונמחק; רק מה שמחכה לרשת נשאר וממשיך ברקע
    fail(e) { me.release(); if (!(e && e.late && gen)) drop(); },
    // גנרטור קצר מאחורי מסך המעבר (למשל ההשתקפות לפי השעה), באותו קצב
    async run(it) { let t0 = now(), v; for (;;) { const r = it.next(v); v = undefined; if (r.done) return r.value; if (isP(r.value)) { v = await arrive(r.value); t0 = now(); } else if (now() - t0 > FG_SLICE && !ctx.sync) { await breathe(); t0 = now(); } } },
    // מה שנבנה כבר לא מתאים (רמה חדשה, תוכן שהשתנה)
    invalidate() { if (!busy) drop(); },
    // מה שמוצג עודכן במקום (סידור הבית תוך כדי ביקור): התוכן מתאים עכשיו ל-variant הנוכחי
    rekey() { if (T) key = String(variant()); },
  };
  let failedAt = 0;
  function use() { busy = true; if (keep) remember(); }
  ALL.set(id, me);
  return me;
}

// הפריימים הראשונים של המקום (עוד מאחורי המסך): שני פריימים אמיתיים, ולכל היותר ~0.3 שנ'
export async function settled(ctx, n = 2) { if (ctx.sync) return; for (let i = 0; i < n; i++) await nextFrame(); }

// מפת סביבה: 6 פאות של group לבדה (בלי הסצנה של העיר), אחת בכל צעד. o: { x, y, z, near?, far?, layer }
// o.ctx — קודם מחממים את התוכניות של הצילום (יעד ליניארי — אחרות משל המסך), כדי שהפאה הראשונה לא תקמפל הכול בבת אחת
export function* cubeSteps(renderer, scene, group, rt, o) {
  if (o.ctx) yield* warmSteps(o.ctx, group, { layer: o.layer || 0, target: rt });
  const cc = new THREE.CubeCamera(o.near || 0.3, o.far || 1000, rt);
  cc.children.forEach((c) => c.layers.set(o.layer || 0));
  cc.position.set(o.x, o.y, o.z);
  cc.coordinateSystem = renderer.coordinateSystem; cc.updateCoordinateSystem();
  cc.updateMatrixWorld(true);
  const sc = new THREE.Scene();
  sc.fog = scene.fog; sc.background = scene.background; sc.environment = scene.environment; sc.environmentIntensity = scene.environmentIntensity;
  if (group.parent) group.parent.updateMatrixWorld(); else group.updateMatrixWorld(true);
  const tex = rt.texture, mu = tex.mipmapsAutoUpdate;
  for (let f = 0; f < 6; f++) {
    const prev = renderer.getRenderTarget(), pf = renderer.getActiveCubeFace(), pm = renderer.getActiveMipmapLevel(), sh = renderer.shadowMap.autoUpdate;
    sc.children.push(group); // בלי להעביר אותה מהסצנה שלה
    renderer.shadowMap.autoUpdate = false; tex.mipmapsAutoUpdate = f === 5 ? mu : false;
    try { renderer.setRenderTarget(rt, f); if (renderer.autoClear === false) renderer.clear(); renderer.render(sc, cc.children[f]); } finally {
      renderer.setRenderTarget(prev, pf, pm); renderer.shadowMap.autoUpdate = sh; tex.mipmapsAutoUpdate = mu; sc.children.length = 0;
    }
    yield;
  }
  tex.needsPMREMUpdate = true;
}

// שחרור כל מה ששמור (זיכרון נמוך, אובדן הקשר הציור)
export function dropAllInteriors() { for (const m of ALL.values()) if (!m.busy()) m.drop(); }

// ---------- לכרטיס המסך, צעד אחר צעד ----------
// אטלס גדול (קנבס): הקצאה בלי תוכן, ואז רצועות. בסוף — mipmaps. הטקסטורה נשארת CanvasTexture רגילה (needsUpdate עובד).
// כל מה ש-drawImage מקבל: קנבס, OffscreenCanvas (הקנבסים של quarry/brands), ImageBitmap, תמונה
const drawable = (i) => ['HTMLCanvasElement', 'OffscreenCanvas', 'ImageBitmap', 'HTMLImageElement'].some((k) => typeof globalThis[k] === 'function' && i instanceof globalThis[k]);
export function* textureSteps(renderer, tex, { rows = 256, until = Infinity } = {}) { // until — רק עד השורה הזאת (השאר יגיע ב-S.patch)
  const img = tex && tex.image;
  if (!renderer || !tex || !img || typeof renderer.initTexture !== 'function') return;
  const W = img.width, H = img.height, src = tex.source;
  if (!drawable(img) || H <= rows || W > renderer.capabilities.maxTextureSize || H > renderer.capabilities.maxTextureSize) { renderer.initTexture(tex); yield; return; }
  const mips = tex.generateMipmaps;
  const c = document.createElement('canvas'); c.width = W; c.height = rows;
  const g = c.getContext('2d', { willReadFrequently: true });
  const strip = new THREE.CanvasTexture(c);
  strip.colorSpace = tex.colorSpace; strip.generateMipmaps = false; strip.flipY = tex.flipY; strip.premultiplyAlpha = tex.premultiplyAlpha;
  strip.minFilter = strip.magFilter = THREE.LinearFilter;
  src.dataReady = false;
  try {
    tex.needsUpdate = true; renderer.initTexture(tex);
    yield;
    tex.generateMipmaps = false;
    const box = new THREE.Box2(), at = new THREE.Vector2();
    for (let y = 0; y < H && y < until; y += rows) {
      const h = Math.min(rows, H - y);
      g.clearRect(0, 0, W, rows); g.drawImage(img, 0, y, W, h, 0, 0, W, h);
      // רצועה חלקית בסוף: flipY הופך את כל הרצועה, לכן השורות שלה יושבות בתחתית הקנבס
      box.min.set(0, 0); box.max.set(W, h);
      at.set(0, tex.flipY ? H - y - h : y);
      if (h !== rows) { c.height = h; strip.dispose(); g.drawImage(img, 0, y, W, h, 0, 0, W, h); }
      renderer.copyTextureToTexture(strip, tex, box, at);
      yield GAP; // ברקע: רצועה אחת ואז פריימים בלי העלאה. לחוט הראשי רצועה עולה ~2 מ"ש, אבל לכרטיס משולב ~24 — 12 כאלה באותו פריים עצרו את התמונה ל-0.3 שנ'
    }
    if (mips) { tex.generateMipmaps = true; const one = document.createElement('canvas'); one.width = one.height = 1; one.getContext('2d').drawImage(img, 0, 0, 1, 1, 0, 0, 1, 1); const t1 = new THREE.CanvasTexture(one); t1.colorSpace = tex.colorSpace; t1.generateMipmaps = false; t1.flipY = tex.flipY; renderer.copyTextureToTexture(t1, tex, null, new THREE.Vector2(0, tex.flipY ? H - 1 : 0)); t1.dispose(); }
  } finally { src.dataReady = true; tex.generateMipmaps = mips; strip.dispose(); }
  yield;
}

function patchTexture(renderer, tex, canvas, x, y, last = false) {
  if (!renderer || !tex || !tex.image) return;
  const t = new THREE.CanvasTexture(canvas), m = tex.generateMipmaps, H = tex.image.height;
  t.colorSpace = tex.colorSpace; t.generateMipmaps = false; t.flipY = tex.flipY; t.premultiplyAlpha = tex.premultiplyAlpha; t.minFilter = t.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = !!last && m;
  try { renderer.copyTextureToTexture(t, tex, null, new THREE.Vector2(x, tex.flipY ? H - y - canvas.height : y)); } finally { tex.generateMipmaps = m; t.dispose(); }
}

// כל הגאומטריות, הטקסטורות והתוכניות של group — כל אחת בצעד משלה. layer — שכבת הפנים (0: האורות של העיר).
// הקבוצה עוד לא חייבת להיות בסצנה. בלי ציור: הרשתות "מצוירות" בחומר פשוט עם חיתוך ריק — רק כדי ש-three יעלה את המאגרים.
let upScene = null, upMat = null, upCam = null;
// מאגרי הקודקודים של גאומטריה אחת — לכרטיס, בלי לצייר (render ריק עם drawRange 0)
export function uploadGeometry(renderer, g) {
  if (!upScene) { upScene = new THREE.Scene(); upMat = new THREE.MeshBasicMaterial({ fog: false, toneMapped: false }); upMat.name = 'tc-upload'; upMat.colorWrite = false; upMat.depthWrite = false; upCam = new THREE.PerspectiveCamera(); upCam.layers.enableAll(); }
  const m = new THREE.Mesh(g, upMat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.tcShadowSet = true;
  upScene.children.length = 0; upScene.children.push(m);
  const ac = renderer.autoClear, rt = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate, dr = [g.drawRange.start, g.drawRange.count];
  renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; g.setDrawRange(0, 0);
  try { renderer.render(upScene, upCam); } finally { renderer.autoClear = ac; renderer.shadowMap.autoUpdate = au; renderer.setRenderTarget(rt); g.setDrawRange(dr[0], dr[1]); upScene.children.length = 0; }
}
// target — מאגר היעד שאליו יצויר (מפת סביבה): three מקמפל תוכנית אחרת לכל מרחב צבע/מיפוי טונים, אז מחממים מול היעד הנכון.
//   lights — אורות אחרים מאלה שדולקים בקבוצה (המוסך: מספר הנורות הדלוקות משתנה לפי המקום), עם programsOnly — רק התוכניות.
//   בלי target — הציור הרגיל למסך. extra — עצמים שמצוירים גם הם במקום (יוסף), מול האורות שלו.
export function* warmSteps(ctx, group, { layer = 0, target = null, extra = null, lights: lit = null, programsOnly = false } = {}) {
  const R = ctx.api('render'), renderer = R && R.renderer ? R.renderer() : null, scene = R && R.scene ? R.scene() : null, cam = R && R.camera ? R.camera() : null;
  if (!renderer || !scene || !cam) return;
  const geos = new Map(), mats = new Map(), texs = new Set();
  const look = (o) => {
    if (!o.geometry || !o.material) return;
    if (!geos.has(o.geometry)) geos.set(o.geometry, o);
    for (const m of [].concat(o.material)) {
      const k = drawSig(o, m); // כולל morph (המדפים של המטוס), מופעים עם morph, אצווה עם צבע וצבע עם שקיפות
      if (!mats.has(k)) mats.set(k, [o, m]);
      for (const n of ['map', 'emissiveMap', 'alphaMap', 'normalMap', 'roughnessMap']) if (m[n] && m[n].isTexture && m[n].image) texs.add(m[n]);
    }
  };
  group.traverse(look);
  if (layer && !target) { const P = ctx.api('player'), pr = P && P.puppetMesh ? P.puppetMesh() : null; if (pr) look(pr); for (const x of extra || []) if (x) x.traverse(look); }
  // 1) מאגרים (עם target הם כבר עלו)
  if (!target && !programsOnly) for (const g of geos.keys()) { uploadGeometry(renderer, g); yield; }
  // 2) טקסטורות
  if (!target && !programsOnly) for (const t of texs) yield* textureOnce(renderer, t);
  // 3) תוכניות: מול האורות שיהיו בפועל (שכבת הפנים: רק האורות של הקבוצה)
  const c2 = cam.clone(false); c2.layers.set(layer);
  let ls = scene;
  if (layer) { ls = new THREE.Scene(); ls.fog = scene.fog; ls.environment = scene.environment; ls.environmentIntensity = scene.environmentIntensity; ls.updateMatrixWorld = () => {}; group.traverseVisible((o) => { if (o.isLight) ls.children.push(o); }); }
  const waits = [];
  for (const pair of mats.values()) {
    const [o, m] = pair, p = meshProxy(o); p.material = m; p.children = []; p.parent = null;
    const rt0 = renderer.getRenderTarget();
    if (target) renderer.setRenderTarget(target); // render עוטף את compile: בלי יעד הוא מקמפל מול מאגר ה-postfx או המסך, כמו הציור האמיתי
    try { waits.push(renderer.compileAsync(p, c2, ls)); } catch (e) { ctx.warn('חימום תוכנית — ' + (e && e.message)); } finally { if (target) renderer.setRenderTarget(rt0); }
    // render מנרמל את הבובה לפני הקומפילציה (variants.visit: צבע מופעים לבן, חומר לפי סוג הרשת) ורושם ב-userData המשותף שהרשת מוכנה.
    // בלי להעביר את זה לרשת עצמה היא מצוירת בלי הצבע: תוכנית אחרת מזו שחוממה, שמתקמפלת באמצע המשחק
    if (p.instanceColor && !o.instanceColor) o.instanceColor = p.instanceColor;
    pair[1] = p.material;
    yield GAP;
  }
  // תוכנית שעוד לא מוכנה חוסמת את החוט הראשי בציור שבא מיד. במחשב חלש הידור אחד לוקח עד ~20 שנ', ולכן מחכים לו כאן ולא שם
  yield Promise.race([Promise.all(waits).catch(() => {}), new Promise((r) => setTimeout(r, 20000))]);
  // 4) השימוש הראשון בכל תוכנית (‏three קורא אז את המשתנים שלה, ובדפדפן בלי קומפילציה מקבילה — מחכה לה): כל אחת בצעד משלה,
  //    עם חיתוך ריק — שום פיקסל לא נצבע. שכבה 0 — מול האורות של העיר, בלי שאר הסצנה
  if (!layer) {
    ls = new THREE.Scene(); ls.fog = scene.fog; ls.environment = scene.environment; ls.environmentIntensity = scene.environmentIntensity; ls.updateMatrixWorld = () => {};
    scene.traverseVisible((o) => { if (o.isLight && o.layers.test(c2.layers)) ls.children.push(o); });
    yield;
  }
  {
    const lights = ls.children.slice(), R2 = new THREE.Vector4();
    for (const [o, m] of mats.values()) {
      const p = meshProxy(o); p.material = m; p.children = []; p.parent = null; p.frustumCulled = false; p.visible = true; p.onBeforeRender = () => {}; p.layers = c2.layers;
      ls.children = lights.concat(p);
      const ac = renderer.autoClear, au = renderer.shadowMap.autoUpdate, st = renderer.getScissorTest();
      const buf = target || (R.sceneTarget ? R.sceneTarget() : null), rt0 = renderer.getRenderTarget();
      renderer.getScissor(R2); if (buf) renderer.setRenderTarget(buf); renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; renderer.setScissorTest(true); renderer.setScissor(0, 0, 0, 0);
      try { renderer.render(ls, c2); } catch (e) { ctx.warn('חימום ציור — ' + (e && e.message)); } finally { renderer.autoClear = ac; renderer.shadowMap.autoUpdate = au; renderer.setRenderTarget(rt0); renderer.setScissorTest(st); renderer.setScissor(R2); }
      yield GAP;
    }
  }
  ls.children = [];
}
const sent = new WeakMap(); // טקסטורה → הגרסה שכבר עלתה דרך textureOnce
function* textureOnce(renderer, t) {
  if (sent.get(t) === t.version) return;
  yield* textureSteps(renderer, t);
  sent.set(t, t.version);
}
