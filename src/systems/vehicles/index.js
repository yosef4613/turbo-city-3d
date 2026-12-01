// המערכת המלאה (vehicles) — תיבנה בסבבים הבאים לפי החוזה ב-PLAN.md.
// עד אז: גרסת הגיבוי, מסומנת stub (הליבה מדווחת עליה במצב 'stub').
// הבונה של המערכת מחליף את הקובץ הזה במימוש מלא עם אותו api בדיוק.
import createFallback from './fallback.js';

export default function create() {
  const sys = createFallback();
  sys.stub = true;
  return sys;
}
