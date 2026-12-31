// פרק 9: כל הבמות של st9_*.js (m43–m56). קובץ חדש נכנס לבד — אין רשימה לעדכן. נטען בעצלות מ-stage.js (loadStages9), אחרי ch56.
// לא לייבא מכאן בקוד שעולה בהתחלה. STAGES: המפתח מתחיל במזהה המשימה (m44_drift). מפתח כפול — נשאר הראשון, עם אזהרה.
let mods = {};
try { mods = import.meta.glob('./st9_*.js', { eager: true }); } catch { mods = {}; }
export const STAGES = {};
for (const f of Object.keys(mods).sort()) for (const [k, make] of Object.entries((mods[f] && mods[f].STAGES) || {})) {
  if (STAGES[k]) console.warn(`פרק 9: הבמה "${k}" כבר קיימת, ${f} מדולג`); else STAGES[k] = make;
}
