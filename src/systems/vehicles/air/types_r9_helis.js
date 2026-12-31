// r9-planes: הסוגים והתחושה של מסוקי העבודה (המבנה כמו types_shop.js ו-feel.js). המידות מהמשחק הקודם, 014_A4_A3_H0_p279.js:
// AC-HL-04 (13.8 / רוטור 13.8 — החילוץ; האמבולנס קטן ממנו: 13.6 עם הרוטור, רוטור 10.8), AC-HL-07 (כיבוי, גוף 13.77, 17.1 עם הרוטור, רוטור 14),
// AC-HL-03 (תובלה: 30.14 עם הרוטורים, רוטור 18.29, גוף 15.6), AC-HL-02 (משטרה, 12.6 עם הרוטור).
const heli = (q, name, o) => ({ q, name, kind: 'air', air: 'heli', drive: 'rwd', mu: 1, gears: 1, lic: 'LIC-16', ...o });
export const TYPES_HELIS9 = {
  heli_medevac: heli('AC-HL-04', 'אמבולנס אוויר', { seats: 4, mass: 3800, power: 1330, vmax: 74, colors: ['#f4d21f'], a: { L: 11.7, W: 2.6, H: 4.2, reach: 5.4 }, rent: 550, climb: 11.5, sink: 8.5 }),
  heli_fire: heli('AC-HL-07', 'מסוק כיבוי', { seats: 6, mass: 5400, power: 1840, vmax: 69, colors: ['#c81f1a'], a: { L: 13.77, W: 3.2, H: 4.7, reach: 7 }, rent: 650, climb: 9.5, sink: 7.5 }),
  heli_rescue: heli('AC-HL-04', 'מסוק חילוץ', { seats: 5, mass: 6400, power: 2500, vmax: 83, colors: ['#14171b'], a: { L: 13.8, W: 3.6, H: 4.6, reach: 6.9 }, rent: 650, climb: 12.5, sink: 9 }),
  heli_cargo: heli('AC-HL-03', 'מסוק תובלה', { seats: 6, mass: 22600, power: 7000, vmax: 83, colors: ['#17345f', '#f3f3ee', '#1f6f6a'], a: { L: 15.6, W: 3.8, H: 5.7, reach: 9.15 }, rent: 1400, climb: 9.5, sink: 7 }),
  heli_police: heli('AC-HL-02', 'מסוק משטרה', { seats: 5, mass: 2500, power: 710, vmax: 74, colors: ['#1c2430'], a: { L: 10.7, W: 2.3, H: 4.4, reach: 5.35 }, rent: 450, climb: 11.5, sink: 9 }),
};
export const FEEL_HELIS9 = {
  heli_medevac: { acc: 11.5, brake: 11, yaw: 1.0, resp: 2.7, bank: 0.85 }, // אמבולנס: מהיר אבל רך — יש חולה מאחור
  heli_fire: { acc: 8.8, brake: 9, yaw: 0.85, resp: 2.1, bank: 0.85 },     // כיבוי: כבד מהמים
  heli_rescue: { acc: 11, brake: 12.5, yaw: 1.15, resp: 3.2, bank: 0.95 }, // חילוץ: מדויק בריחוף
  heli_cargo: { acc: 6.2, brake: 6, yaw: 0.6, resp: 1.4, bank: 0.55 },     // תובלה: ענק, לוקח זמן לכל דבר
  heli_police: { acc: 9.4, brake: 11.5, yaw: 1.4, resp: 4.6, bank: 1.1 },  // משטרה: זריז, נוטה חזק בסיבוב
};
