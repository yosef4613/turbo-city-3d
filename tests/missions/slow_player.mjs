// "שחקן שמתעכב", לבדיקות שמשחקות מהר: בכל פעם שהשליטה אצל השחקן ומצב הסצנה (פסים, בלי מפה ויעד) עוד על המסך,
// ממתינים עד 4.6 שנ' לפני הפעולה הבאה — כך השומר של player/rescue.js מגלה קולנוע שנשכח פתוח, ולא מפספס אותו כי הבדיקה כבר רצה הלאה.
// שימוש: await page.evaluate(slowPlayer) אחרי הטעינה; ולהאזין לקונסול: /מצב הסצנה נשאר פתוח/
export const STUCK = /מצב הסצנה נשאר פתוח/;
export const slowPlayer = () => {
  const T = window.__TC3D, step = T.step.bind(T), A = (id) => T.api(id);
  const idle = () => {
    const U = A('ui'), P = A('player'), M = A('missions'); if (!U.sceneOn || !U.sceneOn() || P.cameraMode() === 'cut' || (M.speaking && M.speaking()) || (M.inScene && M.inScene())) return false;
    if (P.controlEnabled()) return !(P.puppetOn && P.puppetOn());
    try { const R = A('city').rooms().inside() && A('city').rooms().R(); return !!R && !R.locked && !R._sheet; } catch { return false; }
  };
  T.step = (n) => { const r = step(n); for (let i = 0; i < 46 && idle(); i++) step(6); return r; };
};
