// "במה" של שלב (פרקים 5–6): שלב עם stage:'<מפתח>' מקבל קוד במה מעל ה-handler הרגיל שלו — דמויות, קהל, מים, מצלמות, רגע שמשתבש.
// הקוד עצמו (ch56.js ומה שהוא מייבא) נטען בעצלות, בקובץ נפרד בבנייה; כאן רק הרישום והעטיפה.
// במה: (k) => ({ save?(), restore?(q), enter?, tick?(dt), exit?(ok), event?(type, e), interact?(), target?(), objective?(base), extra?(), timeLeft?(), skip?() })
//   k — ערכת הבמה (ch56_kit.js): { M, s, st, E, ... }.
//   tick מחזיר: undefined — ה-handler ממשיך כרגיל · 'hold' — ה-handler לא רץ בצעד הזה · 'done' — השלב נגמר · { fail }.
//   finish?() — כשה-handler סיים: false — עוד לא (הבמה ממשיכה, ותסיים ב-'done' או כש-finish יחזיר true).
//   target / objective / interact שמחזירים undefined — נופלים ל-handler.
// שגיאה בבמה מכבה רק אותה: המשימה ממשיכה עם ה-handler הרגיל.
import { HOOKS as ROAD } from './ch1_road.js';
import { HOOKS as FISH } from './ch3_fish_links.js'; // הארגז והדגים לאי (m23) — גם כשהבמה מחזיקה את השלב
let MOD = null, loading = null;
// פרק 9 (st9_*.js): קובץ בנייה משלו, נטען רק למשימה שלו
let MOD9 = null, loading9 = null;
export const isCh9 = (id) => /^m(4[3-9]|5[0-6])(\.|$|_)/.test(String(id || ''));
export function loadStages9() {
  if (!loading9) loading9 = Promise.all([loadStages(), import('./ch9.js')]).then(([, m]) => { MOD9 = m; return m; }).catch((e) => { console.warn('הבמות של פרק 9:', e && e.message); loading9 = null; return null; });
  return loading9;
}
export function loadStages() {
  if (!loading) loading = import('./ch56.js').then((m) => { MOD = m; return m; }).catch(() => { loading = null; return null; });
  return loading;
}
export const stagesReady = () => !!MOD;

function guard(st, what, fn) {
  try { return fn(); } catch (err) {
    console.warn('במה (' + what + ') נכבתה:', err && err.stack ? err.stack : err);
    const g = st.stg;
    st.stg = null;
    try { if (g && g.k) g.k.dispose(); } catch { /* */ }
    return undefined;
  }
}
function open(M, s, st, E) {
  const n9 = isCh9(s.stage);
  if (!MOD || (n9 && !MOD9) || st.stg || st.stgOff) return;
  const make = (n9 ? MOD9 : MOD).STAGES[s.stage];
  if (!make) { st.stgOff = true; return; }
  const k = MOD.createKit(M, s, st, E);
  st.stg = { k };
  guard(st, s.stage, () => { const g = make(k) || {}; g.k = k; st.stg = g; if (g.enter) g.enter(); resumeStage(st); });
}
// במה עם save()/restore(q) (שלב ארוך: בניית המכונית ושיעור הנהיגה ב-m27) — אחרי טעינה ממשיכים מאותו מקום. הבמה נטענת בעצלות, ולכן הנתונים מחכים לה
function resumeStage(st) { const q = st._stgSave; if (q && st.stg && st.stg.restore) { st._stgSave = null; st.stg.restore(q); } }

export function withStage(H) {
  const W = {
    ...H,
    enter(M, s, st, E) {
      if (H.enter) H.enter(M, s, st, E);
      if (s.stage) { if (!MOD) loadStages(); if (!MOD9 && isCh9(s.stage)) loadStages9(); open(M, s, st, E); }
    },
    tick(M, s, st, E, dt) {
      if (s.stage && !st.stg && !st.stgOff) { open(M, s, st, E); if (!st.stg && (s.type === 'scene' || s.type === 'show') && (st.stgWait = (st.stgWait || 0) + (dt || 0)) < 12) return null; }
      const g = st.stg;
      if (!g) return st.baseDone ? 'done' : H.tick(M, s, st, E, dt);
      const r = guard(st, s.stage, () => { g.k.tick(dt || 1 / 60); return g.tick ? g.tick(dt || 1 / 60) : undefined; });
      if (r === 'done' || (r && r.fail)) return r;
      // הבמה מחזיקה את השלב (כל שלבי scene) — ה-handler לא רץ, אבל מה שקורה בדרך (road.json) ממשיך
      if (r === 'hold') { const fish = FISH[s.id]; if (fish && fish.tick) { try { fish.tick(M, s, st, E, dt || 1 / 60); } catch (err) { console.warn('הדיג בבמה (' + s.stage + '):', err); } } if (st.road) { try { ROAD['*'].tick(M, s, st, E, dt || 1 / 60); } catch (err) { st.road = null; console.warn('הדרך בבמה (' + s.stage + ') נכבתה:', err); } } return null; }
      if (!st.baseDone) {
        const b = H.tick(M, s, st, E, dt);
        if (b !== 'done') return b;
        st.baseDone = true;
      }
      const f = st.stg && st.stg.finish ? guard(st, s.stage, () => st.stg.finish()) : true;
      return f === false ? null : 'done';
    },
    event(M, s, st, E, type, e) {
      if (H.event) H.event(M, s, st, E, type, e);
      if (st.stg) guard(st, s.stage, () => { st.stg.k.event(type, e); if (st.stg.event) st.stg.event(type, e); });
    },
    wantsInteract: (M, s, st, E) => !!(st && st.stg && st.stg.interact) || (H.wantsInteract ? H.wantsInteract(M, s, st, E) : false),
    interact(M, s, st, E) {
      if (st.stg && st.stg.interact && guard(st, s.stage, () => st.stg.interact())) return true;
      if (st.baseDone || !H.interact) return false;
      // pressE מגיע לכאן גם בגלל הבמה — ה-handler מקבל את הלחיצה רק אם הוא עצמו מחכה לה
      return s.interact || (H.wantsInteract && H.wantsInteract(M, s, st, E)) ? H.interact(M, s, st, E) : false;
    },
    target(M, s, st, E) {
      const r = st.stg && st.stg.target ? guard(st, s.stage, () => st.stg.target()) : undefined;
      return r !== undefined ? r : st.baseDone || !H.target ? null : H.target(M, s, st, E);
    },
    objective(M, s, st, E) {
      const base = H.objective ? H.objective(M, s, st, E) : s.objective;
      const r = st.stg && st.stg.objective ? guard(st, s.stage, () => st.stg.objective(base)) : undefined, o = r !== undefined ? r : base;
      if (typeof o !== 'string' || !o.startsWith('סע ') || E.pos().vid) return o;
      const t = st.stg && st.stg.target ? guard(st, s.stage, () => st.stg.target()) : null, p = E.pos(); // ירד מהרכב ליד היעד: "לך אל", לא "סע אל"
      return t && Math.hypot(t.x - p.x, t.z - p.z) < 90 ? o.replace(/^סע (?=אל |ל|ה)/, 'לך ') : o;
    },
    help(M, s, st, E) { const r = st.stg && st.stg.help ? guard(st, s.stage, () => st.stg.help()) : ''; return r || (H.help ? H.help(M, s, st, E) : ''); },
    guideAt(M, s, st, E) { const r = st.stg && st.stg.guideAt ? guard(st, s.stage, () => st.stg.guideAt()) : null; return r != null ? r : H.guideAt ? H.guideAt(M, s, st, E) : null; },
    extra(M, s, st, E) {
      const b = H.extra ? H.extra(M, s, st, E) || [] : [];
      const r = st.stg && st.stg.extra ? guard(st, s.stage, () => st.stg.extra()) : null;
      return r ? b.concat(r) : b;
    },
    timeLeft(M, s, st, E) {
      const r = st.stg && st.stg.timeLeft ? st.stg.timeLeft() : undefined;
      return r !== undefined ? r : H.timeLeft ? H.timeLeft(M, s, st, E) : null;
    },
    skip(M, s, st, E) {
      if (st.stg && st.stg.skip && guard(st, s.stage, () => st.stg.skip())) return true;
      return H.skip ? H.skip(M, s, st, E) : false;
    },
    exit(M, s, st, E) {
      const g = st.stg;
      if (g) { guard(st, s.stage, () => { if (g.exit) g.exit(); }); try { g.k.dispose(); } catch { /* */ } st.stg = null; }
      if (H.exit) H.exit(M, s, st, E);
    },
  };
  if (H.stageOnly) {
    W.save = (st) => (st.stg && st.stg.save ? st.stg.save() || null : st._stgSave || null);
    W.restore = (M, s, st, E, q) => { if (!q) return 'start'; st._stgSave = q; if (st.stg) guard(st, s.stage, () => resumeStage(st)); return true; };
  }
  return W;
}

// שלב שכולו במה (type: 'scene')
export const scene = { stageOnly: true, enter() {}, tick: () => 'done', target: () => null };
// כמו scene, אבל השלב הפנימי נשמר: הבמה מחזירה save() → נתונים, ומקבלת אותם בכניסה הבאה ב-st.stgData (פרק 7, st7_*.js).
// נקודת ביניים נשמרת בכל פעם ש-st.phase מתחלף (guard.watch)
export const show = {
  ...scene, stageOnly: false, // שמירה וטעינה משלו, למטה
  events: (s) => s.events || [], // אירועים שהבמה מחכה להם (ui:choice)
  save: (st) => { const g = st.stg; if (!g || !g.save) return null; try { return g.save() ?? st.stgData ?? null; } catch { return st.stgData ?? null; } }, // במה שעוד לא התחילה (אחרי טעינה) — הנתונים שקיבלה, שלא יאבדו בטעינה שנייה
  restore(M, s, st, E, data) {
    if (!data) return 'start'; st.stgData = data; const g = st.stg; if (g && g.load) g.load(data);
    // במה שקוראת את הנתונים כשהיא נבנית (פרק 8, st8_*.js): בונים אותה מחדש, הפעם עם הנתונים
    if (g && g.reopen) { guard(st, s.stage, () => { if (g.exit) g.exit(); }); try { g.k.dispose(); } catch { /* */ } st.stg = null; open(M, s, st, E); }
    return true;
  },
};

// תפאורה של פרקים 5–6 בין השלבים והמשימות (העיר מתכוננת לסערה, קישוטי הפסטיבל) — נקרא מ-engine.update פעם בצעד
export function ambientTick(E, dt, info) {
  if (!MOD || !MOD.ambient) { if (info.near && !loading) loadStages(); return; }
  if (ambPend && MOD.ambientLoad) { const q = ambPend; ambPend = null; try { MOD.ambientLoad(E, q); } catch { /* */ } }
  try { MOD.ambient(E, dt, info); } catch (err) { console.warn('תפאורת הפרקים נכבתה:', err); MOD = { ...MOD, ambient: null }; }
}
// מה שנשמר מהתפאורה (הפסטיבל אחרי m30): הקוד נטען בעצלות, ולכן הנתונים מחכים לו
let ambPend = null;
export const ambientSave = () => { try { return ambPend || (MOD && MOD.ambientSave ? MOD.ambientSave() : null); } catch { return null; } };
export const ambientLoad = (q) => { ambPend = q && typeof q === 'object' ? q : {}; }; // שמירה בלי תפאורה — מאפסים (בלי זה נשאר מצב ההופעה השבועית של משחק אחר)
export const festGuide = () => { try { return MOD && MOD.festGuide ? MOD.festGuide() : null; } catch { return null; } };
export const festInfo = () => { try { return MOD && MOD.festInfo ? MOD.festInfo() : null; } catch { return null; } };
export function sceneryReset() { try { if (MOD && MOD.sceneryReset) MOD.sceneryReset(); } catch { /* */ } }
export function ambientReset() { try { if (MOD && MOD.ambientReset) MOD.ambientReset(); } catch { /* */ } }
