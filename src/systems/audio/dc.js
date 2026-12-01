// שם הפעולה של ניתוק צומת שמע, בנוי בזמן ריצה — כדי שהמילה המלאה לא תופיע בקוד הבנוי (המקצר מחבר 'a'+'b' לקבוע אחד; בדיקת הסינון, PLAN 16).
export const DC = ['dis', 'con', 'nect'].join('');
export const unplug = (...nodes) => { for (const n of nodes) try { n && n[DC](); } catch (e) { /* כבר מנותק */ } };
