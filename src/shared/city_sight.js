// האם מקום בעולם מוסתר לגמרי מאחורי הבניינים (r8-fast) — אותו חישוב של העיר (city/occlusion.js), למערכות אחרות.
// החישוב של הפריים הקודם, ולכן התיבה מקבלת שוליים. כשההסתרה כבויה, או שהעיר עוד לא נבנתה — תמיד "רואים".
let occ = null, from = null;
/** citySight(scene) → { hides(x0, x1, z0, z1, top) } — true: אף חלק של התיבה (מהקרקע ועד top) לא בתמונה */
export function citySight(scene) {
  return {
    hides(x0, x1, z0, z1, top) {
      if (!occ || !from || !from.parent) { from = scene() && scene().getObjectByName('city'); occ = from && from.userData.occl; if (!occ) return false; }
      return !!(occ.active && occ.seen) && !occ.seen(x0, x1, z0, z1, top);
    },
  };
}
