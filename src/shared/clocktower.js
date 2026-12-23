// מגדל השעון בכיכר העיר (r4-fortress) — הפריסה המשותפת, בלי three: המיקום, המידות, המדרגות והרצפות שהולכים עליהן.
// העיר (הציור), השחקן (volumes), העולם (נקודה במפה) והבדיקות — כולם מכאן.
// המקום: הרבע הדרומי־מערבי של כיכר העיר, 33 מ' מהמזרקה ויותר מ-13 מ' מכל כביש; הדלת פונה מזרחה, אל המזרקה.
import { heightAt } from './terrain.js';
import { createVolume } from './volumes.js';

export const TOWER = {
  id: 'clock_tower', name: 'מגדל השעון', x: 1935.5, z: 1741, ax: 0.99827, az: -0.0588, // הציר a — מזרחה, לאורך הכיכר
  H: 4.6, IN: 3.4,          // חצי הרוחב: מבחוץ, מבפנים
  plinth: 5.5,
  base: 0.3,                // הרצפה מעל פני הכיכר
  mech: 23.5,               // רצפת חדר המנגנון והמרפסת (מעל הרצפה)
  dial: 28.35, dialR: 2.35,  // מרכז לוחות השעון ורדיוסם
  roomTop: 31.6,            // תקרת חדר המנגנון, רצפת הפעמונים
  bells: 38.2, roof: 45.6,  // ראש קשתות הפעמון, חוד הגג
  bal: 6.05,                // חצי הרוחב של המרפסת
  door: { w: 1.7, h: 3.1 }, // פתח הכניסה (דופן a+)
  exitDoor: { w: 1.2, h: 2.25 }, // הפתח אל המרפסת (דופן a+)
  stairW: 1.1, rise: 2.35, flights: 10,
};
const T = TOWER;
export const towerFrame = { x: T.x, z: T.z, ax: T.ax, az: T.az };
export const towerFloorY = () => heightAt(T.x, T.z) + 0.13 + T.base;
export function towerW(a, b) { return [T.x + T.ax * a - T.az * b, T.z + T.az * a + T.ax * b]; }

// גרמי המדרגות: סביב הקירות, מהפינה (+,+) נגד השעון מלמעלה; כל גרם [a0,b0,h0,a1,b1,h1] על קו האמצע, מפינה לפינה
export function towerFlights() {
  const m = T.IN - T.stairW / 2, e = T.IN - T.stairW, out = []; // m — קו האמצע, e — קצה המשטח שבפינה
  const c = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let i = 0; i < T.flights; i++) {
    const p = c[i % 4], q = c[(i + 1) % 4], alongA = p[1] === q[1];
    const h0 = i * T.rise, h1 = h0 + T.rise;
    out.push(alongA ? { a0: p[0] * e, b0: p[1] * m, a1: q[0] * e, b1: q[1] * m, h0, h1, corner: q } : { a0: p[0] * m, b0: p[1] * e, a1: q[0] * m, b1: q[1] * e, h0, h1, corner: q });
  }
  return out;
}
export function towerVolume() {
  const Y = towerFloorY(), v = createVolume('clocktower', towerFrame, { enterY: Y, top: Y + T.mech });
  const I = T.IN, H = T.H, e = I - T.stairW, R = v.rect;
  // קומת הכניסה, הסף והמדרגה שלפניו
  v.floor(R(-I, -I, I, I), Y);
  v.floor(R(-T.plinth, -T.plinth, T.plinth, T.plinth), Y);
  const fl = towerFlights();
  fl.forEach((f, i) => {
    v.ramp(f.a0, f.b0, Y + f.h0, f.a1, f.b1, Y + f.h1, T.stairW / 2);
    const [ca, cb] = f.corner; // משטח הפינה
    v.floor(R(Math.min(ca * e, ca * I), Math.min(cb * e, cb * I), Math.max(ca * e, ca * I), Math.max(cb * e, cb * I)), Y + f.h1);
    // מעקה פנימי לאורך הגרם והמשטח (הפיר פתוח)
    const na = Math.abs(f.b0 - f.b1) < 0.01 ? 0 : -Math.sign(f.a0) * T.stairW / 2, nb = na ? 0 : -Math.sign(f.b0) * T.stairW / 2;
    v.wall(f.a0 + na, f.b0 + nb, f.a1 + na, f.b1 + nb, Y + f.h0 + (i ? 0 : 0.0), 1.0, 0.04, Y + f.h1, false);
  });
  // הגרם הראשון בנוי מלא מתחתיו — לא נכנסים תחתיו
  const f0 = fl[0], w0 = T.stairW / 2;
  v.wall(f0.a0, f0.b0 - w0, f0.a1, f0.b1 - w0, Y, 2.3, 0.04, Y, false);
  v.wall(-e, e, -e, I, Y, 1.6, 0.04, Y, false);
  // חדר המנגנון: הרצפה, חוץ מפתח המדרגות (גרם 10 לאורך דופן a-)
  const M = Y + T.mech;
  v.floor(R(-e, -I, I, I), M);
  v.floor(R(-I, -I, -e, -e), M);
  v.wall(-e, -e + 0.02, -e, I, M, 1.0, 0.05, M, false); // מעקה פתח המדרגות
  v.ceil(R(-I, -I, I, I), Y + T.roomTop);
  // המרפסת סביב
  const B = T.bal;
  v.floor(R(H, -B, B, B), M); v.floor(R(-B, -B, -H, B), M); v.floor(R(-H, H, H, B), M); v.floor(R(-H, -B, H, -H), M);
  v.floor(R(I - 0.05, -T.exitDoor.w / 2 - 0.25, H + 0.05, T.exitDoor.w / 2 + 0.25), M);
  const pb = B - 0.12;
  v.ring([[-pb, -pb], [pb, -pb], [pb, pb], [-pb, pb]], M, 1.05, 0.1);
  // הקירות (עוביים 1.2 מ'): מבפנים ומבחוץ, עם פתחים בדופן a+
  const wallSet = (y0, h, d) => {
    for (const s of [I, H]) {
      const t = 0.02;
      v.wall(-s, -s, s, -s, y0, h, t); v.wall(-s, s, s, s, y0, h, t); v.wall(-s, -s, -s, s, y0, h, t);
      if (!d) { v.wall(s, -s, s, s, y0, h, t); continue; }
      v.wall(s, -s, s, -d.w / 2, y0, h, t); v.wall(s, d.w / 2, s, s, y0, h, t);
      v.wall(s, -d.w / 2, s, d.w / 2, y0 + d.h, h - d.h, t); // המשקוף
    }
    if (d) for (const s of [-1, 1]) v.wall(I, (s * d.w) / 2, H, (s * d.w) / 2, y0, d.h, 0.02);
  };
  wallSet(Y - 0.6, T.mech + 0.55, { w: T.door.w, h: T.door.h + 0.6 });
  // הבסיס המשופע מבחוץ (עבה יותר)
  const Q = H + 0.32;
  v.wall(-Q, -Q, Q, -Q, Y - 0.6, 5, 0.02); v.wall(-Q, Q, Q, Q, Y - 0.6, 5, 0.02); v.wall(-Q, -Q, -Q, Q, Y - 0.6, 5, 0.02);
  for (const s of [-1, 1]) { v.wall(Q, s * Q, Q, (s * T.door.w) / 2, Y - 0.6, 5, 0.02); v.wall(H, (s * T.door.w) / 2, Q, (s * T.door.w) / 2, Y - 0.6, 5, 0.02); }
  wallSet(M - 0.05, T.roomTop - T.mech, T.exitDoor);
  // ציוד: מסגרת המנגנון באמצע החדר
  v.wall(-0.9, -1.5, -0.9, 1.5, M, 3.2, 0.35, M, false); v.wall(0.5, -1.5, 0.5, 1.5, M, 3.2, 0.35, M, false);
  return v;
}
export function towerPoi() { const p = towerW(T.H + 5, 0); return { id: T.id, kind: 'place', name: T.name, x: Math.round(p[0] * 10) / 10, z: Math.round(p[1] * 10) / 10, heading: 4.77, radius: 22 }; }
