// חדרי בריחה — הרישום המשותף והמצב בזמן אמת. כל חדר רושם את עצמו; התפריט "חדרי בריחה" קורא מכאן. בלי תלות באף מערכת.
//   register({ id, name, sub, art, start(), state() → { lock: '' | 'למה נעול', saved: '' | 'איפה עוצרים', done, note } })
// ESC — מה קורה עכשיו: on (id של החדר הפעיל, או '') · dark (המגדלור חשוך רק בלילה של "שומר האור"; הדגל lighthouse_lit לא משתנה) · gold (אור זהוב)
// key(e) — המקלדת של חידה פתוחה: ui/index.js שואל אותה קודם
// ESC לא נשמר: טעינה, יציאה ותקלה מחזירות אותו להתחלה.
const list = new Map();
export const ESC = { on: '', dark: false, gold: false, key: null };
export function register(r) { list.set(r.id, r); return () => { if (list.get(r.id) === r) list.delete(r.id); }; }
export const escapeRooms = () => [...list.values()];
export const escapeRoom = (id) => list.get(id) || null;
