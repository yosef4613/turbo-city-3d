// גובה המשטח שרואים, מעל הגובה הפיזי: הכביש מצויר ~10 ס"מ מעל הקרקע של הסימולציה, המדרכה ~25 ס"מ, רחבה ~13 ס"מ —
// בלי התיקון הזה הנעליים של יוסף ושל דמויות הסיפור היו קבורות בתוך הריצוף בכל העיר. זה תיקון של הציור בלבד: הסימולציה,
// ההתנגשויות והמצלמה לא משתנות. lift(x, z, h) — כמה להרים דמות שהגובה הפיזי שלה h (0 … 0.45 מ').
// הנתונים: city.pedNet() (טביעת הרגל של הכבישים), נתיבי המדרכות של peds (laneAt) והשטחים של world (areas).
import { volumeFloor } from '../../shared/volumes.js';
const AREA = { plaza: 0.13, site: 0.08, parking: 0.08, apron: 0.07, yard: 0.07, runway: 0.08, taxiway: 0.075 };
const MAX = 0.45, CELL = 64;

export function createSurface(ctx) {
  let pn = null, grid = null, tried = 0;
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  function ready() {
    if (pn) return true;
    if (tried > 20) return false;
    tried++;
    const C = api('city'), W = api('world');
    pn = C && C.pedNet ? C.pedNet() : null;
    if (!pn) return false;
    grid = new Map();
    const d = W && W.data ? W.data() : null;
    for (const a of (d && d.areas) || []) {
      const up = AREA[a.kind], p = a.poly;
      if (!up || !Array.isArray(p) || p.length < 3) continue;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const q of p) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < z0) z0 = q[1]; if (q[1] > z1) z1 = q[1]; }
      const rec = { p, up };
      for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = i * 4096 + j, l = grid.get(k); if (l) l.push(rec); else grid.set(k, [rec]); }
    }
    return true;
  }
  function inside(p, x, z) {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
    return c;
  }
  return {
    lift(x, z, h) {
      if (!ready() || !Number.isFinite(h)) return 0;
      if (Math.abs(volumeFloor(x, z, h, -1e9) - h) < 0.05) return 0; // על רצפה של מבנה עם מפלסים: מה שרואים = הפיזי
      let up = 0;
      const road = pn.FP ? pn.FP.yAt(x, z, h + 0.1, 0.01) : null;
      if (road != null) up = road - h;
      else {
        const P = api('peds'), y = P && P.walkY ? P.walkY(x, z) : null; // מדרכה
        if (y != null) up = y - h;
        else { const l = grid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)); if (l) for (const a of l) if (a.up > up && inside(a.p, x, z)) up = a.up; }
      }
      return up > 0 && up <= MAX ? up : 0;
    },
  };
}
