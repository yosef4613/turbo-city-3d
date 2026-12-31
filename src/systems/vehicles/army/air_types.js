// כלי הטיס של בסיס הגבעה (r9-base): הנתונים והתחושה. מצטרפים ל-AIR ול-FEEL.
// v2 — המהירות עם המבער · airAcc / airBrk — תאוצה והאטה באוויר במצב קל (ברירת המחדל 6 ו-4.5)
export const TYPES_ARMY_AIR = {
  plane_strike: { q: 'AC-FJ-01', name: 'מטוס קרב', kind: 'air', air: 'plane', seats: 1, mass: 14500, power: 30000, vmax: 235, v2: 320, drive: 'fwd', mu: 1, gears: 1, colors: ['#5b5e5f', '#4d5863', '#64665f', '#454c52'], a: { L: 15.7, W: 3.6, H: 4.5, reach: 5.4 }, rent: 0, lic: 'LIC-14', climb: 42, sink: 26, army: true },
};
export const FEEL_ARMY_AIR = {
  plane_strike: { acc: 9.5, vR: 62, vStall: 52, turn: 0.62, roll: 3.4, bank: 1.22, brake: 13, airAcc: 26, airBrk: 20 }, // חד וחזק: ממריא בכ-250 מ' (acc — על המסלול, airAcc — באוויר)
};
