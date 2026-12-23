// כרטיס המעבורת — כל מה שהאולמות צריכים לדעת על ההפלגה, במקום אחד. ההפלגה עצמה שייכת למעבורת שבים (traffic), וכאן רק הכרטיס ולוח השעות.
// מי שמפעיל את ההפלגה: מאזין ל-'ferry:ticket' {from, to, price}, או קורא ticketOf(ctx) ומנקה עם useTicket(ctx) כשהנוסע עלה.
export const FARE = 40, FARE_CAR = 90; // מהמשחק הקודם: 40 ברגל, 90 עם רכב
export const SIDES = { city: { name: 'הטיילת', to: 'isle', at: 10 }, isle: { name: 'נמל הדייגים', to: 'city', at: 40 } }; // at — הדקה בכל שעה שבה יוצאים
/** המתג: כל עוד אין הפלגה אמיתית שלוקחת את הכרטיס — לא מוכרים אותו לשחקן (הכסף היה הולך לאיבוד). כשמחברים את המעבורת: on: true. בבדיקות (ctx.test) תמיד פתוח */
export const LINK = { on: false };
const NIGHT = [30, 330]; // 00:30–05:30 לא מפליגים
const store = (ctx) => { try { return ctx.api('city').rooms().mem('ferry'); } catch { return null; } };
export const ticketOf = (ctx) => { const m = store(ctx); return (m && m.ticket) || null; };
export function useTicket(ctx) { const m = store(ctx), t = m && m.ticket; if (t) { delete m.ticket; m.trips = (m.trips || 0) + 1; } return t || null; }
/** ההפלגות הבאות מצד from: [{min — דקה ביום, eta — בעוד כמה דקות}] */
export function sailings(from, tod, n = 4) { const now = tod * 60, o = []; for (let k = 0; k < 40 && o.length < n; k++) { const t = Math.floor(now / 60) * 60 + SIDES[from].at + k * 60, d = t % 1440; if (t <= now || (d >= NIGHT[0] && d < NIGHT[1])) continue; o.push({ min: d, eta: Math.max(1, Math.ceil(t - now)) }); } return o; }
export const hm = (min) => String(Math.floor(min / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(min % 60)).padStart(2, '0');
/** קונים כרטיס מהצד from. true — שולם ונשמר */
export function buyTicket(R, from) {
  const m = store(R.ctx); if (!m) return false; if (!LINK.on && !R.ctx.test) { R.toast('המעבורת עוד לא התחילה להפליג. בינתיים עוברים בגשר.', 'info', 4200); return false; } if (m.ticket && m.ticket.from === from) { R.toast('כבר יש לך כרטיס ל' + SIDES[SIDES[from].to].name, 'info'); return false; }
  if (!R.pay(FARE, 'ferry')) return false; m.ticket = { from, to: SIDES[from].to, price: FARE, day: R.ctx.clock.day }; m.spent = (m.spent || 0) + FARE; R.sfx('ding'); R.redraw('sail'); R.emit('ferry:ticket', { from, to: m.ticket.to, price: FARE }); return true;
}
