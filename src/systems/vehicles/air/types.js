// דגמי כלי הטיס (r5-fly). המידות מהמשחק הקודם: 014_A4_A3_H0_p279.js (AC-HL-01 — מסוק קל, אורך 11.66 עם הרוטור, רוטור 10.06)
// ו-067_B3_B2_p417.js (AC-PR-01 — מטוס קל, כנף 11.0, אורך 8.28, גובה 2.72). האגרות והרישיונות: 074zv_flight.js, LICS ב-028.
// לא נכנסים ל-TYPES של vehicles (מוסך, תנועה, אולם תצוגה — רק כלי רכב); spec / spawn / get עובדים עליהם כרגיל.
// len / w / h — הגוף (בלי הרוטור); reach — חצי הרוחב הכולל (רוטור / כנף) להתנגשויות ולמקום פנוי במנחת.
import { AIR_SHOP } from './types_shop.js'; // ארבעת הדגמים של "טורבו אוויר" (r5-air-shop)
export const AIR = {
  heli_light: {
    q: 'AC-HL-01', name: 'מסוק קל', kind: 'air', air: 'heli', seats: 4, mass: 1100, power: 180, vmax: 61, drive: 'rwd', mu: 1, gears: 1,
    colors: ['#c8262b', '#f3f3ee', '#1f5fa8', '#15181c', '#f5b700', '#1f8a70'],
    a: { L: 9.1, W: 2.2, H: 3.3, reach: 5.03 }, rent: 250, lic: 'LIC-16', climb: 9, sink: 8,
  },
  plane_light: {
    q: 'AC-PR-01', name: 'מטוס קל', kind: 'air', air: 'plane', seats: 4, mass: 1050, power: 134, vmax: 69, drive: 'fwd', mu: 1, gears: 1,
    colors: ['#f3f3ee', '#c8262b', '#1f5fa8', '#f5b700', '#1f8a70', '#15181c'],
    a: { L: 8.28, W: 2.6, H: 2.72, reach: 5.5 }, rent: 200, lic: 'LIC-14', climb: 7.5, sink: 7,
  },
  ...AIR_SHOP,
};
export const AIR_ALIAS = { helicopter: 'heli_light', heli: 'heli_light', plane: 'plane_light', airplane: 'plane_light' };
