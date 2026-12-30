// לאן העולם "מסתכל" כשהמצלמה רחוקה מהשחקן (סרט הפתיחה): התנועה (traffic) והולכי הרגל (peds) חיים סביב הנקודה הזאת במקום סביב
// יוסף. מי שמפעיל — ui/opening/film.js; כשהסרט נגמר — off(). next — המקום של השוט הבא: רכבים מתחילים לנסוע שם עוד לפני החיתוך.
export const VIEW = { on: false, x: 0, z: 0, h: 0, next: null, cars: 1 };
export function lookAtWorld(p, next = null, cars = 1) {
  VIEW.cars = cars; // כמה רכבים (1 — כמו במשחק); בצילום מגבוה מספיק מעט
  if (!p) { VIEW.on = false; VIEW.next = null; return; }
  VIEW.on = true; VIEW.x = p.x; VIEW.z = p.z; VIEW.h = p.h || 0; VIEW.next = next;
}
