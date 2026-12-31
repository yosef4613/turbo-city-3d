// שער אחד לכל האזורים הרחוקים (r8-smooth): אזור שהשחקן רחוק ממנו לא עולה כלום — לא זיכרון, לא זמן טעינה ולא צעד.
// המרחקים נבדקים במקום אחד, פעם בחצי שנייה (ומיד אחרי קפיצה למקום אחר), לפי הקרוב מבין השחקן והמצלמה.
//   const R = createRegion(ctx, { id, gap: (x, z) => מ' מגבול האזור, near, show, awake, build: function* () {…}, done, poll });
//     near  — מתחילים לבנות: רחוק מספיק כדי לסיים בנסיעה מהירה לפני שהאזור נראה; עד SLICE מ"ש לפריים
//     show  — מכאן האזור כבר אמור להיראות (קפיצה למקום, טעינת שמירה): בונים מהר יותר
//     awake — [כניסה, יציאה]: בתוך הטווח update ו-frame של האזור רצים. R.awake — הבעלים בודק רק אותו
//   R.want()  — מישהו צריך את האזור גם מרחוק (תמונה בטלפון): נבנה ברקע
//   await R.init() — בטעינה. ctx.sync (בדיקות דטרמיניסטיות) — בונים מיד; במשחק — לא בונים כלום
// הבנייה — גנרטור: yield אחרי כל 2–4 מ"ש, yield של הבטחה — מחכים לה. אזור שנבנה נשאר.
import { runSteps } from './interior_loader.js';

const EVERY = 30, JUMP = 60, SLICE = 4, FAST = 14, LOAD = 40; // צעדים בין בדיקות · מ' · מ"ש לפריים: רגיל, כשכבר אמורים לראות, במסך הטעינה
/** קבוצה שלא נראית יוצאת מהסצנה לגמרי (three עובר על כל עצם שבסצנה, גם מוסתר: סריקה בכל מעבר ציור, ומטריצות), וחוזרת לאותו מקום.
 *  מהמסך של הטעינה לא מוציאים כלום — שם השיידרים מתקמפלים לפי מה שבסצנה */
const homes = new WeakMap();
export function inScene(ctx, o, on) {
  if (on) { const p = homes.get(o); if (p && !o.parent) p.add(o); } else if (o.parent && !ctx.sync && ctx.engine && ctx.engine.ready) { homes.set(o, o.parent); o.parent.remove(o); }
}
/** שם השלב הנוכחי בבנייה — לדוח הצעדים הארוכים (__TC3D.regions()) */
export const stepMark = { at: '' };
const all = new Set(), P = { x: 0, y: 0, z: 0 };
let tick = 0, lx = 1e9, lz = 1e9;

export function createRegion(ctx, o) {
  const st = { id: o.id, state: 'none', ms: 0, worst: 0, steps: 0, by: '' };
  let gone = false, wait = null;
  const R = {
    id: o.id, gap: 1e9, awake: false, ready: false, stats: st, ctx,
    near(g) {
      const q = o.awake || [330, 360]; R.gap = g; const w = g < (R.awake ? q[1] : q[0]); if (w !== R.awake) { R.awake = w; if (o.wake) o.wake(w); }
      if (o.poll) o.poll(g); if (g < o.near) R.want('near');
    },
    at: (x, z) => o.gap(x, z),
    want(by = 'want') {
      if (st.state !== 'none' || gone) return wait; st.state = 'building'; st.by = by; const t0 = performance.now();
      const pace = () => (!ctx.engine.ready ? { ms: LOAD, frame: false } : { ms: R.gap < o.show ? FAST : SLICE, frame: true });
      wait = runSteps(o.build(), { pace, stop: () => gone, on: (d) => { st.ms += d; st.steps++; if (d > st.worst) { st.worst = d; st.worstAt = st.steps; } if (d > 4) (st.slow || (st.slow = [])).push([st.steps, Math.round(d), stepMark.at]); } })
        .then((ok) => { if (ok) finish(t0); }, (e) => { st.state = 'failed'; ctx.warn('אזור ' + o.id + ': ' + (e && e.message)); });
      return wait;
    },
    urgent: () => st.state === 'building' && R.gap < o.show,
    waiting: () => wait,
    async init() { all.add(R); if (!ctx.sync) return; const t0 = performance.now(), it = o.build(); st.state = 'building'; let v, t = t0; for (;;) { const r = it.next(v); v = undefined; if (r.done) break; if (r.value && typeof r.value.then === 'function') v = await r.value; if (performance.now() - t > 12) { await new Promise((q) => setTimeout(q)); t = performance.now(); } if (gone) return; } finish(t0); },
    dispose() { gone = true; all.delete(R); },
  };
  function finish(t0) { R.ready = true; st.state = 'ready'; st.wall = Math.round(performance.now() - t0); if (o.done) o.done(); }
  return R;
}

function check(ctx) {
  const pl = ctx.api('player'); if (!pl || !pl.positionInto) return; const p = pl.positionInto(P) || P, r = ctx.api('render'), cam = r && r.camera ? r.camera() : null, e = cam && cam.matrixWorld.elements;
  lx = p.x; lz = p.z; for (const R of all) { let g = R.at(p.x, p.z); if (e) g = Math.min(g, R.at(e[12], e[14])); R.near(g); }
}
/** בכל צעד (core/main.js) */
export function stepRegions(ctx) {
  if (!all.size) return; const pl = ctx.api('player'); if (!pl || !pl.positionInto) return; pl.positionInto(P);
  if (++tick % EVERY && Math.abs(P.x - lx) < JUMP && Math.abs(P.z - lz) < JUMP) return; check(ctx);
}
/** סוף מסך הטעינה: אזור שהשחקן כבר לידו (שמירה) נבנה לפני שהמסך יורד */
export async function settleRegions(ctx) { if (!all.size) return; check(ctx); await Promise.all([...all].filter((R) => R.urgent()).map((R) => R.waiting())); }
export const regionStats = () => Object.fromEntries([...all].map((R) => [R.id, { ...R.stats, gap: Math.round(R.gap), awake: R.awake }]));
