// כלי הטיס של בסיס הגבעה (r9-base): הנתונים והתחושה. מצטרפים ל-AIR ול-FEEL.
// v2 — המהירות עם המבער · airAcc / airBrk — תאוצה והאטה באוויר במצב קל (ברירת המחדל 6 ו-4.5)
export const TYPES_ARMY_AIR = {
  heli_army: { q: 'AC-HL-08', name: 'מסוק צבאי', kind: 'air', air: 'heli', drive: 'rwd', mu: 1, gears: 1, lic: 'BASE', seats: 6, mass: 7800, power: 3000, vmax: 88, colors: ['#5d5e43'], a: { L: 14.2, W: 3.4, H: 4.7, reach: 7.4 }, rent: 0, climb: 13, sink: 9.5 },
  plane_strike: { q: 'AC-FJ-01', name: 'מטוס קרב', kind: 'air', air: 'plane', seats: 1, mass: 14500, power: 30000, vmax: 235, v2: 320, drive: 'fwd', mu: 1, gears: 1, colors: ['#65625a', '#5a5b55', '#6e6a5f', '#504e48'], a: { L: 15.7, W: 3.6, H: 4.5, reach: 5.4 }, rent: 0, lic: 'BASE', climb: 42, sink: 26, army: true },
};
export const FEEL_ARMY_AIR = {
  heli_army: { acc: 11.5, brake: 12, yaw: 1.15, resp: 3.0, bank: 1.0 }, // חזק ויציב
  plane_strike: { acc: 9.5, vR: 62, vStall: 52, turn: 0.62, roll: 3.4, bank: 1.22, brake: 13, airAcc: 26, airBrk: 20 }, // חד וחזק: ממריא בכ-250 מ' (acc — על המסלול, airAcc — באוויר)
};
