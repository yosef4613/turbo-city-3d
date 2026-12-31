// ארבעת הדגמים הנוספים של "טורבו אוויר" (r5-air-shop, מכונה 75) — אותו מבנה כמו types.js. המידות מהמשחק הקודם:
// 014_A4_A3_H0_p279.js: AC-HL-06 (תיירות: אורך 12.64 עם הרוטור, רוטור 10.69), AC-HL-05 (מנהלים: 16.66, רוטור 13.8);
// 067_B3_B2_p417.js: AC-LT-01 (דו־מנועי: כנף 11.53, אורך 9.09, גובה 2.97), AC-BJ-01 (סילון עסקים: כנף 13.16, אורך 12.37, גובה 4.09).
import { TYPES_PLANES9 } from './types_r9_planes.js';
import { TYPES_HELIS9 } from './types_r9_helis.js';
import { TYPES10 } from './types_r10.js';
import { TYPES_ARMY_AIR } from '../army/air_types.js'; // r9-base
export const AIR_SHOP = {
  heli_tour: { q: 'AC-HL-06', name: 'מסוק תיירות', kind: 'air', air: 'heli', seats: 7, mass: 2400, power: 640, vmax: 69, drive: 'rwd', mu: 1, gears: 1, colors: ['#12293a', '#f3f3ee', '#c8262b'], a: { L: 10.7, W: 2.2, H: 3.6, reach: 5.35 }, rent: 350, lic: 'LIC-16', climb: 10.5, sink: 8 },
  heli_exec: { q: 'AC-HL-05', name: 'מסוק מנהלים', kind: 'air', air: 'heli', seats: 9, mass: 6400, power: 2300, vmax: 83, drive: 'rwd', mu: 1, gears: 1, colors: ['#1d2b44', '#f3f3ee', '#15181c'], a: { L: 13.8, W: 2.6, H: 4.5, reach: 6.9 }, rent: 600, lic: 'LIC-16', climb: 12.5, sink: 8.5 },
  plane_twin: { q: 'AC-LT-01', name: 'מטוס דו־מנועי', kind: 'air', air: 'plane', seats: 6, mass: 2300, power: 440, vmax: 92, drive: 'fwd', mu: 1, gears: 1, colors: ['#f3f3ee', '#c8262b', '#1f5fa8'], a: { L: 9.09, W: 2.8, H: 2.97, reach: 5.77 }, rent: 300, lic: 'LIC-14', climb: 10, sink: 8 },
  plane_jet: { q: 'AC-BJ-01', name: 'סילון עסקים', kind: 'air', air: 'plane', seats: 6, mass: 3900, power: 2600, vmax: 135, drive: 'fwd', mu: 1, gears: 1, colors: ['#e9ecee', '#12293a', '#15181c'], a: { L: 12.37, W: 2.9, H: 4.09, reach: 6.58 }, rent: 900, lic: 'LIC-14', climb: 17, sink: 11 },
  ...TYPES_PLANES9, ...TYPES_HELIS9, // r9-planes
  ...TYPES_ARMY_AIR,
  ...TYPES10, // r10-planes: גם מחליף את הדגמים הישנים שלמעלה (אותו מזהה)
};
