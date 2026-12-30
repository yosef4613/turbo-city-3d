// החלק שלי — נקודת התחלה לפיתוח עצמי. מה שיש כאן עובד ונבדק, ומראה את ארבעת החיבורים שכמעט כל חלק חדש צריך:
//   1. נתונים   — data/extra/items.json (עורכים טקסטים בלי לגעת בקוד)
//   2. אירועים  — ctx.on(...) מקשיב למה שקורה במשחק, add(...) מוסיף שורה
//   3. מסך בעיר — screen.js מצייר את השורה האחרונה על מסך שעומד ברחוב
//   4. טלפון    — app.js הוא אפליקציה בטלפון (P) עם כל השורות
// הכללים של מערכת: PLAN.md, סעיף 12.0. רשימת האירועים: סעיף 12.13. ה-api של שאר המערכות: src/core/contracts.js.
import { createScreen } from './screen.js';

const MAX = 30; // כמה שורות נשמרות

export default function create() {
  let ctx = null, screen = null, conf = { title: 'החלק שלי', items: [] }, list = [], dirty = true;

  /** מוסיף שורה: לטלפון, למסך בעיר, ואם show — גם הודעה קצרה על המסך */
  function add(title, text, show = false) {
    list.unshift({ title: String(title), text: String(text || ''), day: ctx.clock.day, at: ctx.clock.label() });
    list.length = Math.min(list.length, MAX);
    dirty = true;
    if (show) ctx.api('ui').toast(title, { kind: 'info', icon: 'flag', ms: 3200 });
    ctx.emit('extra:added', { title });
    return list.length;
  }

  return {
    id: 'extra', needs: ['world', 'render', 'ui'],
    async init(c) {
      ctx = c;
      conf = (await ctx.data.json('extra/items.json')) || conf;
      list = conf.items.map((q) => ({ ...q, day: 1, at: '' }));
      screen = createScreen(ctx, conf.screen);

      // כאן מחברים את החלק לדברים שקורים במשחק. שלוש דוגמאות:
      ctx.on('mission:completed', () => add('משימה הושלמה', 'עוד צעד בסיפור של טורבו', false));
      ctx.on('weather:changed', (e) => { if (e && /rain|storm/.test(e.type || e.kind || e.weather || '')) add('גשם בעיר', 'סעו לאט, הכביש חלק'); });
      ctx.on('money:changed', (e) => { if (e && e.delta >= 5000) add('הכנסה גדולה', `₪${Math.round(e.delta).toLocaleString('he-IL')} נכנסו לקופה`); });
    },
    update() {},
    frame() { if (dirty && screen) { dirty = false; screen.draw(conf.title, list[0]); } }, // מציירים רק כשיש שורה חדשה, לא בכל פריים
    save: () => ({ list }),
    load(s) { if (s && Array.isArray(s.list)) { list = s.list.slice(0, MAX); dirty = true; } },
    snapshot: () => ({ n: list.length, first: list[0] ? list[0].title : null, screen: screen ? screen.at() : null }),
    dispose() { if (screen) screen.dispose(); screen = null; },
    api: { items: () => list, title: () => conf.title, add },
  };
}
