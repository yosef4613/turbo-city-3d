// חדרי בריחה — הרישום. מסך הבחירה (hall.js), הטלפון, מסך הפתיחה וההפסקה קוראים מכאן בלבד.
//
// להוסיף חדר: קובץ אחד בתיקייה הזאת, ‎<שם>.def.js (כמו express.def.js). הוא נאסף לבד — לא צריך לגעת בשום קובץ אחר.
//   export default {
//     id: 'light', order: 2,
//     name: 'שומר האור', kick: 'המגדלור באי',            // השם, והשורה הקטנה שמעליו
//     text: 'שתי שורות על הסיפור.', stats: ['12 חידות', '40 דקות'],
//     diff: 2,                                            // קושי 1–3
//     color: ['#0c2b3c', '#7fd0e8'],                      // רקע הכרטיס, צבע ההדגשה
//     place: { id: 'station', near: 'תחנת הרכבת' },       // המבנה שבו נכנסים אליו בעולם (rooms), והשם שלו בעברית
//     photo: { place: 'express', cam: {x, y, z, fov}, look: {x, y, z}, storey: 0, prep(R)? }, // צילום אמיתי מתוך החדר (צירי המבנה). place — המזהה בערכת החדרים
//     poster(g, w, h) {},                                 // ציור קצר עד שהצילום מוכן
//     modes: [{ id, name, text }],                        // רמות לבחירה בהתחלה. בלי — מתחילים ישר
//     state(ctx, mem?) → { run: null | { label: 'קרון 3 · המסעדה', k: 0..1 }, best: null | { t: שניות, stars: 0..3 }, wins }
//                                                         // mem — הזיכרון מתוך השמירה, כשמסתכלים ממסך הפתיחה לפני שהמשחק נטען
//     shut(ctx) → '' | 'למה סגור עכשיו',                  // בלי — הכלל הכללי (gate)
//     start(ctx, { fresh, mode }) → Promise<true | 'הסיבה'>, // fresh — להתחיל מההתחלה; אחרת ממשיכים מאיפה שעצרו
//     side: { after?, at?, off?, who, lines, back, sms, pay }, // החדר כמשימת צד: סמן במפה, דמות שמזמינה, הזמנה בטלפון וסיום. כל השדות: missions/sidestories/escape.js
//                                                         // state().run.n / .of — כמה חידות נפתרו מתוך כמה (לרשימה בטלפון) · state().paid — כמה שולם בפועל בסיום הראשון
//   };

let DEFS = {}; try { DEFS = import.meta.glob('./*.def.js', { eager: true }); } catch { /* בדיקות Node */ }
export const ESCAPE_ROOMS = Object.values(DEFS).map((q) => q.default).filter(Boolean).sort((a, b) => (a.diff || 9) - (b.diff || 9) || (a.order || 9) - (b.order || 9));
export const escapeRoom = (id) => ESCAPE_ROOMS.find((r) => r.id === id) || null;

const call = (ctx, id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
export const roomsApi = (ctx) => call(ctx, 'city', 'rooms') || null;
// שיחה או מנוחה שמחכות במקום אחר לא נפגעות; שלב עם רכב, זמן או מרדף — כן (כמו הרכבת, rooms/rail_logic.js)
const FREE = new Set(['talk', 'scene', 'home_scene', 'home_sleep', 'home_put', 'home_film', 'home_leave', 'legend']);

/** הכלל לכל החדרים: '' — אפשר להיכנס עכשיו, אחרת הסיבה. משימה פעילה אף פעם לא נפגעת: החדר מחכה לה */
export function gate(ctx) {
  if (!roomsApi(ctx)) return 'העיר עוד נטענת. עוד רגע.';
  if ((call(ctx, 'police', 'wanted') || 0) > 0) return 'המשטרה מחפשת אותך. קודם מתרחקים ממנה.';
  const a = call(ctx, 'missions', 'active');
  if (a) { if (a.scene || a.locked) return 'רגע, עוד מדברים איתך.'; if (a.timeLeft != null || !FREE.has(a.type)) return `באמצע: ${a.title || 'משימה'}. החדר מחכה, קודם מסיימים אותה.`; }
  for (const [k, t] of [['inside', 'מהמבנה'], ['mall', 'מהקניון'], ['terminal', 'מהטרמינל'], ['skytower', 'מהמגדל']]) { const I = call(ctx, 'city', k); if (I && ((I.inside && I.inside()) || (I.state && !/^(out|idle)$/.test(I.state())))) return `קודם יוצאים החוצה ${t}.`; }
  if (call(ctx, 'home', 'inside')) return 'קודם יוצאים החוצה מהבית.';
  if (call(ctx, 'sealife', 'diving')) return 'קודם עולים מהמים.';
  const fp = call(ctx, 'city', 'funpark'); if (fp && fp.riding && fp.riding()) return 'קודם יורדים מהמתקן.';
  const v = call(ctx, 'player', 'position'); if (v && Math.abs(v.kmh || 0) > 4) return 'קודם עוצרים את הרכב.';
  return '';
}
export const shutWhy = (ctx, room) => { try { return (room.shut ? room.shut(ctx) : gate(ctx)) || ''; } catch { return ''; } };

/** נכנסים לחדר שהוא מבנה בערכת החדרים. אם יוסף כבר במבנה אחר (אולם התחנה) — יוצאים ממנו קודם, בלי לראות את הרחוב */
export async function enterPlace(ctx, place, o = {}) {
  const RM = roomsApi(ctx); if (!RM || !RM.has(place)) return 'החדר עוד לא מוכן';
  if (RM.building() === place) return true;
  if (RM.inside()) RM.exit();
  if (RM.state() !== 'out') return 'רגע, עוד נכנסים';
  return (await RM.enter(place, o)) || 'הדלת לא נפתחה. אפשר לנסות שוב';
}
/** הזיכרון של מבנה מתוך השמירה האחרונה — למסך הפתיחה, לפני שהמשחק נטען */
export function savedMem(ctx, place) {
  let best = null;
  for (const s of ['auto', 'slot1', 'slot2', 'slot3']) { try { let d = ctx.storage.get('save.' + s); if (typeof d === 'string') d = JSON.parse(d); if (d && d.systems && (!best || (d.at || 0) > (best.at || 0))) best = d; } catch { /* אין שמירה */ } }
  try { return (best && best.systems.city.rooms[place]) || null; } catch { return null; }
}
