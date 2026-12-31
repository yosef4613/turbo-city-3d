// אוניית הנוסעים (r7-cruise) — החיבור בין הפנים לאונייה האמיתית: איפה היא עכשיו, מתי עולים ומתי יורדים, וההפלגה הקצרה.
// השחקן עצמו נשאר (בשביל שאר המשחק) בראש הכבש; רק הפנים והמצלמה זזים עם האונייה. לכן שמירה, קפיצה במפה או משימה באמצע
// ההפלגה מחזירות אותו לרציף, והוא אף פעם לא נתקע בים. האונייה נכנסת לסיבוב קצר (port/fleet.js · tour) רק כשהוא עליה.
import { PORT } from '../../../shared/portstate.js';
import { CRUISE_QUAY as Q } from '../../port/routes.js';
import { Y0 } from './cruise_plan.js';

export const FARE = 180;       // ₪ — הפלגה קצרה, כולל ארוחה ותור בהגה
export const CALL = 24;        // שניות מההזמנה ועד שמפליגים
let ref = null, info = null;
export const ship = () => { if (!ref && PORT.fleet) ref = PORT.fleet.find((s) => s.kind === 'cruise') || null; return ref; };
/** cruisequay.js מוסר כאן את מצב הגשרון */
export const setQuay = (f) => { info = f; };
/** כלי השיט האחרים (למכ"ם) */
export const neighbours = () => (PORT.fleet || []).filter((q) => q !== ref && !q.hide && q.phases[q.ph].kind !== 'away');
const phase = (s) => s.phases[s.ph];
/** 'quay' — קשורה · 'tour' — ההפלגה הקצרה · 'sea' — יוצאת לים, רחוקה או חוזרת */
export function state() { const s = ship(); if (!s) return 'none'; const p = phase(s); return p.kind === 'dock' ? 'quay' : p.tour ? 'tour' : 'sea'; }
export const flapDown = () => !!(info && info().down);
/** שניות עד שמפליגים (ברציף) */
export const left = () => { const s = ship(); return s && phase(s).kind === 'dock' ? Math.max(0, phase(s).t - s.t) : 0; };
/** ההתקדמות של ההפלגה הקצרה 0..1, וכמה שניות נשארו בערך */
export function trip() { const s = ship(); if (!s || !phase(s).tour) return null; const L = phase(s).path.L; return { k: s.s / L, sec: Math.max(8, (L - s.s) / Math.max(4.5, phase(s).v * 0.82) + 22), wheel: s.s > phase(s).wheel[0] && s.s < phase(s).wheel[1] }; }
/** מחר בים: כמה שניות עד שהיא שוב ברציף */
export function back() {
  const s = ship(); if (!s) return 0; const p = phase(s); if (p.kind === 'dock') return 0; if (p.tour) return trip().sec;
  const t = (q, from = 0) => (q.path ? (q.path.L - from) / q.v + 30 : q.t - from); let n = t(p, p.path ? s.s : s.t); for (let i = s.ph + 1; i < 4; i++) n += t(s.phases[i]); if (s.ph !== 0) n += t(s.phases[0]); return n;
}
/** השחקן על האונייה: בפעם הבאה שהיא יוצאת — הפלגה קצרה ולא הים הפתוח */
export function aboard(on) { const s = ship(); if (s) s.tour = !!on; }
/** מפליגים בעוד sec שניות */
export function depart(sec = CALL, hold = 150) { const s = ship(); if (!s || phase(s).kind !== 'dock') return false; phase(s).t = Math.min(phase(s).t, s.t + Math.max(sec, 14)); phase(s).hold = hold; return true; }
/** משימה (m53): האונייה ברציף, ומחכה עוד sec שניות לפחות. הייתה בים — עוגנת עכשיו (קוראים רק כשהשחקן רחוק) */
export function berth(sec = 240, force) { const s = ship(); if (!s) return false; if (phase(s).kind !== 'dock') { if (!force) return false; s.ph = 1; s.s = s.t = s.v = s.vs = s.off = s.psi = s.rud = 0; } phase(s).t = Math.max(phase(s).t, s.t + sec); return true; }
/** חוזרים מיד לרציף: האונייה כמעט צמודה, והעגינה נגמרת מול העיניים */
export function skip() { const s = ship(); if (!s || !phase(s).tour) return false; const L = phase(s).path.L; s.s = Math.max(s.s, L - 9); s.v = s.vs = 0.8; s.off = s.psi = s.rud = 0; return true; }
/** ההגה: ‎-1 (שמאלה) … 1 (ימינה) */
export function rudder(v) { const s = ship(); if (s) s.rud = v; }
/** המקום של האונייה עכשיו → o {x, y, z, h}. dt — כמה זמן עבר מאז הצעד האחרון שלה (תנועה חלקה בין צעדים) */
export function pose(o) { const s = ship(); if (!s) return o; const m = s.vs || 0; void m; const q = s.obj && s.obj.position && s.placed ? s.obj : null; if (q) { o.x = q.position.x; o.z = q.position.z; o.h = -q.rotation.y; } else { o.x = s.x; o.z = s.z; o.h = s.h; } o.y = Y0; return o; }

/** למה אי אפשר לעלות עכשיו, או true */
export function canBoard() { const st = state(); if (st === 'none') return 'האונייה עוד לא הגיעה'; if (st !== 'quay') return 'כוכב הים בהפלגה, ' + when(back()); return flapDown() ? true : left() < 16 ? 'כוכב הים מפליגה עכשיו' : 'רגע, הגשרון עוד יורד'; }
/** למה אי אפשר לרדת עכשיו, או true */
export function canLeave() { const st = state(); if (st === 'tour') return 'אנחנו בים. יורדים כשחוזרים לרציף'; if (st !== 'quay') return true; return flapDown() ? true : left() < 16 ? 'הדלת סגורה, האונייה מפליגה' : 'רגע, הגשרון עוד יורד'; }
export const when = (s) => (s < 50 ? 'חוזרת ממש עכשיו' : s < 100 ? 'חוזרת בעוד כדקה' : `חוזרת בעוד ${Math.round(s / 60)} דקות`);

// ---------- שלט קצר בראש הכבש, כשהדלת סגורה ----------
let signed = '';
export function quayStep(ctx, call) {
  const p = call('player', 'position'), on = p && p.y > Q.ramp.head - 0.8 && Math.hypot(p.x - Q.ramp.x, p.z - 2201.9) < 3.4 && call('player', 'mode') === 'foot' && !(ctx.api('city').rooms() || {}).inside?.();
  let t = ''; if (on) { const c = canBoard(); if (c !== true) t = c; else if (left() < 60) t = `עולים עכשיו? האונייה מפליגה בעוד ${Math.max(5, Math.round((left() - 12) / 5) * 5)} שנ׳`; }
  if (t === signed) return; signed = t; call('ui', 'prompt', t ? { keys: [], text: t, sub: 'כוכב הים' } : null);
}
