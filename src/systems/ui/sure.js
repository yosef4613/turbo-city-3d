// קנייה גדולה: שאלת אישור אחת, באותו כפתור. הלחיצה הראשונה שואלת, השנייה קונה.
// משותף למסכי הבחירה (menus.js), לאולם הרכב, לכיוונון ולאפליקציות של הטלפון.
export const BIG = 5000; // מעל ₪5,000
const GAP = 300; // מ"ש: לחיצה כפולה בטעות היא לא אישור
/** ask(key, price) → true: לקנות · false: נשאלה השאלה, ומחכים ללחיצה שנייה על אותו דבר */
export function createSure() {
  let on = null;
  return {
    get key() { return on ? on.key : null; },
    ask(key, price) {
      if (!(price > BIG)) { on = null; return true; }
      const t = performance.now();
      if (!on || on.key !== key || on.price !== price) { on = { key, price, t }; return false; }
      if (t - on.t < GAP) return false;
      on = null; return true;
    },
    off() { const had = !!on; on = null; return had; },
  };
}
