// בתי הכנסת בשכונות והישיבה (r8-shuls) — הכניסות. החוץ: shuls_exterior.js (נבנה עם העיר); הפנים: shul_market / shul_old / shul_fresh / shul_yeshiva על shul_parts ו-shul_day.
// הצירים בפנים הם אותם צירים כמו בחוץ (shared/shuls.js). נכנסים ויוצאים בהליכה; בלילה נעול, בשבת פתוח.
import { SHULS, floorY, doorAt, openNow, phase, SEDARIM, hhmm } from '../../../shared/shuls.js';

const HELLO = {
  market: 'ברוך הבא לבית הכנסת בשוק. השמש שמח לכל עזרה, ולוח הזמנים בכניסה.', old: 'בית הכנסת הישן. הרימו את העיניים אל הכיפה.',
  fresh: 'ברוך הבא לבית הכנסת החדש. לוח הזמנים והכיור בכניסה.', yeshiva: 'היכל הלימוד. הולכים בנחת, לומדים בקול.',
};
const ROW = { market: ['אבן', 'ספרים', 'מניין'], old: ['כיפה', 'חלונות', 'מניין'], fresh: ['אור', 'עץ', 'מניין'], yeshiva: ['היכל', 'חברותא', 'חצר'] };
export default ({ building, H, env, ctx }) => {
  ctx.on('core:ready', () => { try { const V = ctx.api('vehicles'); for (const q of (env.shuls && env.shuls.STATICS) || []) V.addStatic(q.pts, q.h, q.id, q.base); } catch (e) { ctx.warn('בתי הכנסת — התנגשות: ' + (e && e.message)); } });
  // האנשים שבחוץ: נטענים פעם אחת, בזמן פנוי אחרי העלייה (לא תוך כדי נסיעה)
  let crowd = null; ctx.on('core:ready', () => { const load = () => import('./shuls_crowd.js').then((m) => { crowd = m.createShulCrowd(ctx, H); }).catch((e) => ctx.warn('בתי הכנסת — האנשים בחוץ: ' + (e && e.message))); if (ctx.defer && !(ctx.sync ?? ctx.test)) ctx.defer(load, { key: 'shuls-crowd', maxWaitMs: 8000 }); else load(); });
  const t = () => ctx.clock || { day: 1, tod: 12 }, night = () => t().tod < 6 || t().tod >= 18.6;
  return SHULS.filter((s) => building(s.id)).map((s, i) => {
    const y = floorY(s, H), d = doorAt(s), door = (w, o) => ({ y, bare: true, w, leafH: 2.6, halfW: w / 2 - 0.12, ...o });
    const doors = [{ id: 'main', ...d, ...door(2.5, { leafO: -0.42, see: { w: 2.4, h: 2.6, o: -0.4 } }), to: { room: s.key === 'fresh' ? 'foyer' : s.key === 'market' ? 'entry' : 'hall', at: [0, -1.9], yaw: 0 } }];
    if (s.dining) doors.push({ id: 'dining', ...doorAt(s, s.dining.x0, -6, Math.PI / 2), ...door(2.2, { leafO: -0.3, leafH: 2.6, see: { w: 2.1, h: 2.6, o: -0.3 } }), to: { room: 'dining', at: [s.dining.x0 + 2.2, 6], yaw: Math.PI / 2 } });
    return { id: s.id, ...(i ? null : { tick: (dt) => { if (crowd) crowd.step(dt); }, paint: () => { if (crowd) crowd.frame(); }, crowd: () => crowd }), file: 'shul_' + s.key, key: s.key, name: s.name, x: d.wx, z: d.wz, y, sub: 'נכנסים בשקט…', row: ROW[s.key], icon: '✡', bg: 'radial-gradient(ellipse at 50% 40%,#6b4a2a 0%,#3f2817 52%,#1a1009 100%)', hello: HELLO[s.key],
      night, variant: () => (night() ? 'n' : 'd'), open: () => openNow(s.key, t().day, t().tod), phase: () => phase(s.key, t().day, t().tod), hours: () => (s.key === 'yeshiva' ? SEDARIM.map((q) => q[0] + ' ' + hhmm(q[1])).join(' · ') : ''), doors };
  });
};
