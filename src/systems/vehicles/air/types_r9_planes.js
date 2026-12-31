// r9-planes: הסוגים והתחושה של מטוס הים והקנארד (המבנה כמו types_shop.js ו-feel.js). המידות: quarry/vehicles/planes.js, AC-AM-01 ו-AC-CN-01.
// amph — נוחת, שט וממריא גם מהמים: wl — גובה קו המים מעל תחתית הגלגלים, lift — כמה הגוף עולה בגלישה מהירה (מ')
export const TYPES_PLANES9 = {
  plane_sea: { q: 'AC-AM-01', name: 'מטוס ים', kind: 'air', air: 'plane', seats: 2, mass: 690, power: 75, vmax: 58, drive: 'fwd', mu: 1, gears: 1, colors: ['#f2f1ec', '#f5b700', '#c8262b'], a: { L: 7.01, W: 2.8, H: 2.47, reach: 5.31 }, rent: 260, lic: 'LIC-14', climb: 7, sink: 6.5, amph: { wl: 0.64, lift: 0.24 } },
  plane_canard: { q: 'AC-CN-01', name: 'מטוס עסקים', kind: 'air', air: 'plane', seats: 8, mass: 4900, power: 1270, vmax: 112, drive: 'fwd', mu: 1, gears: 1, colors: ['#f2f1ec', '#12293a', '#6e1f2a'], a: { L: 14.41, W: 3.2, H: 3.97, reach: 7.02 }, rent: 600, lic: 'LIC-14', climb: 13, sink: 9.5 },
};
export const FEEL_PLANES9 = {
  plane_sea: { acc: 5.8, vR: 23, vStall: 19, turn: 0.64, roll: 3.2, bank: 0.62, brake: 6 },         // שלדג: קל ואיטי, ממריא קצר — מהמסלול ומהמים
  plane_canard: { acc: 9, vR: 43, vStall: 34, turn: 0.47, roll: 2.1, bank: 0.82, brake: 8.5 },      // חץ: חלק ומהיר, כמעט סילון
};
