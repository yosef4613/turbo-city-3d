// סצנה או מיני־משחק של משימה נועלים את השליטה בכוונה. השומר (player/rescue.js) משחרר נעילה "בלי סיבה" אחרי 6 שניות —
// כאן רשום איזה שלב נעל. הרישום תקף רק כל עוד אותו שלב של אותה משימה פעיל: שלב שנגמר או נפל — השומר משחרר כרגיל.
let key = null;
const keyOf = (a) => (a ? a.id + '|' + a.stepId : null);
export function markSceneLock(active) { key = keyOf(active); }
export function clearSceneLock() { key = null; }
export const sceneLocked = (active) => !!key && key === keyOf(active);
