// כרטיס המעבורת — כל מה שהאולמות צריכים לדעת על ההפלגה, במקום אחד. ההפלגה עצמה שייכת למעבורת שבים (traffic), וכאן רק הכרטיס ולוח השעות.
// החיבור למעבורת של מכונה 82 (r5-port, port/ferry.js), בלי תלות ישירה:
//   ביציאה היא שולחת 'ferry:fare' {from: 'city'|'isle', car, paid: 0}. יש כרטיס מתאים — הוא נוצל כאן, ו-e.paid = 40; היא גובה רק את ההפרש (עם רכב: 50).
//   הלוח: ctx.api('traffic').ferry() → {side, docked, leavesIn, arrivesIn: {city, isle}, night} בשניות. אין — לוח קבוע לפי השעון, ולא מוכרים לשחקן.
import { DOCKS, FERRY } from '../../../shared/ferry.js';
export const FARE = 40, FARE_CAR = 90; // מהמשחק הקודם: 40 ברגל, 90 עם רכב
export const SIDES = { city: { name: 'הטיילת', to: 'isle', at: 10 }, isle: { name: 'נמל הדייגים', to: 'city', at: 40 } }; // at — הדקה בכל שעה שבה יוצאים
/** המתג: כל עוד אין הפלגה אמיתית שלוקחת את הכרטיס — לא מוכרים אותו לשחקן (הכסף היה הולך לאיבוד). כשמחברים את המעבורת: on: true. בבדיקות (ctx.test) תמיד פתוח */
export const LINK = { on: false };
/** מצב המעבורת עכשיו, או null כשהיא עוד לא במשחק */
export function live(ctx) { try { const f = ctx.api('traffic').ferry, s = typeof f === 'function' ? f() : null; return s && s.arrivesIn ? s : null; } catch { return null; } }
/** יש מעבורת במשחק (גם כשהיא לא מפליגה עכשיו: סערה, או עוד לא נבנתה — אז live מחזיר null) */
const linked = (ctx) => { try { return typeof ctx.api('traffic').ferry === 'function'; } catch { return false; } };
export const calm = (ctx) => !linked(ctx) || !!live(ctx);
export const open = (ctx) => LINK.on || !!ctx.test || linked(ctx);
const span = (s) => { const n = Math.max(1, Math.round(s)), m = Math.floor(n / 60), q = n % 60; return n < 3 ? 'רגע' : !m ? `${n} שניות` : m === 1 ? (q ? `דקה ו-${q} שניות` : 'דקה') : q ? `${m} דקות ו-${q} שניות` : `${m} דקות`; };
/** מתי עולים מהצד from, למשפט: "ב-12:10", "בעוד דקה" (עוגנת, ותצא) או "כשתגיע, בעוד 40 שניות" */
export function when(ctx, from, tod) {
  const s = live(ctx); if (!calm(ctx)) return 'כשהים יירגע'; if (!s) { const q = sailings(from, tod, 1)[0]; return 'ב-' + (q ? hm(q.min) : '05:40'); }
  if (s.docked && s.side === from) return s.night || !Number.isFinite(s.leavesIn) ? 'בבוקר, אחרי 05:30' : 'בעוד ' + span(s.leavesIn);
  return Number.isFinite(s.arrivesIn[from]) ? 'כשתגיע, בעוד ' + span(Math.min(FERRY.wait, s.arrivesIn[from])) : 'בבוקר, אחרי 05:30';
}
/** פעם אחת בטעינה: כרטיס שנקנה בדלפק מכסה את הנסיעה */
export function wireFare(ctx) { ctx.on('ferry:fare', (e) => { const t = e && !e.paid && ticketOf(ctx); if (t && t.from === e.from) { useTicket(ctx); store(ctx).sail = t; e.paid = t.price; } });
  // שמרו באמצע ההפלגה: אחרי טעינה עומדים על החוף שממנו יצאו, והכרטיס חוזר
  ctx.on('core:loaded', () => { const m = store(ctx); if (m && m.sail) m.ticket = { ...m.sail }; });
  ctx.on('ferry:arrived', () => { const m = store(ctx); if (!m || !m.sail) return; if (m.ticket && m.ticket.from === m.sail.from) delete m.ticket; delete m.sail; });
}
const NIGHT = [30, 330]; // 00:30–05:30 לא מפליגים
const store = (ctx) => { try { return ctx.api('city').rooms().mem('ferry'); } catch { return null; } };
export const ticketOf = (ctx) => { const m = store(ctx); return (m && m.ticket) || null; };
export function useTicket(ctx) { const m = store(ctx), t = m && m.ticket; if (t) { delete m.ticket; m.trips = (m.trips || 0) + 1; } return t || null; }
/** ההפלגות הבאות מצד from: [{min — דקה ביום, eta — בעוד כמה דקות}] */
export function sailings(from, tod, n = 4) { const now = tod * 60, o = []; for (let k = 0; k < 40 && o.length < n; k++) { const t = Math.floor(now / 60) * 60 + SIDES[from].at + k * 60, d = t % 1440; if (t <= now || (d >= NIGHT[0] && d < NIGHT[1])) continue; o.push({ min: d, eta: Math.max(1, Math.ceil(t - now)) }); } return o; }
export const hm = (min) => String(Math.floor(min / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(min % 60)).padStart(2, '0');
/** יש כרטיס ביד — עכשיו לאן? המזח מסומן במפה (מהאולם אין יציאה אל הים) */
function toPier(ctx, from) { try { const D = DOCKS[from === 'city' ? 'A' : 'B'], U = ctx.api('ui'); if (!ctx.api('missions').active()) U.setGps({ x: D.end[0] - D.u[0] * 6, z: D.end[1] - D.u[1] * 6, kind: 'user', label: 'מזח המעבורת' }); } catch { /* */ } }
/** קונים כרטיס מהצד from. true — שולם ונשמר */
export function buyTicket(R, from) {
  const m = store(R.ctx); if (!m) return false; if (!open(R.ctx)) { R.toast('המעבורת עוד לא התחילה להפליג. בינתיים עוברים בגשר.', 'info', 4200); return false; } if (!calm(R.ctx)) { R.toast('הים סוער. מוכרים שוב כשהמעבורת מפליגה.', 'info', 4200); return false; } if (m.ticket && m.ticket.from === from) { R.toast('כבר יש לך כרטיס ל' + SIDES[SIDES[from].to].name, 'info'); return false; }
  if (!R.pay(FARE, 'ferry')) return false; m.ticket = { from, to: SIDES[from].to, price: FARE, day: R.ctx.clock.day }; m.spent = (m.spent || 0) + FARE; toPier(R.ctx, from); R.sfx('ding'); R.redraw('sail'); R.emit('ferry:ticket', { from, to: m.ticket.to, price: FARE }); return true;
}
