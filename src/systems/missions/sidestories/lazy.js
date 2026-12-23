// הקוד הייחודי של כל סיפור (act_<שם>.js: חפצים, שלבים, תפאורה, סימנים) — קובץ נפרד בבנייה, שנטען ברקע אחרי שהמשחק עלה.
// קובץ המשימות הראשי כבר ליד הגבול של 1.3 מ"ב; כאן אפשר להוסיף סיפורים בלי להאט את העלייה. חוזה הקובץ: actions/index.js.
// עד שהכול נטען אין הצעות של סיפורי צד, אין דמויות שמחכות ואין סימנים (index.js, ready).
import { collect, addChapters, worldInit } from '../actions/index.js';
import { HANDLERS } from '../steps.js';

let files = {};
try { files = import.meta.glob(['./act_*.js', '!./act_choice.js', '!./act_room.js', '!./act_props.js']); } catch { files = {}; } // ב-Node אין glob
let loading = null;
export function loadSideCode(ctx) {
  if (loading) return loading;
  loading = (async () => {
    const got = {};
    await Promise.all(Object.entries(files).map(async ([f, imp]) => { try { got[f] = await imp(); } catch (e) { console.error('סיפור צד — הקוד לא נטען:', f, e); } })); // קובץ שבור לא עוצר את האחרים
    const c = collect(got);
    addChapters(HANDLERS, c);
    worldInit(ctx, c.worlds);
    return c.files;
  })();
  return loading;
}
