// r10-planes: הדגמים המודרניים של "טורבו אוויר". plane_twin / plane_canard / plane_jet — מזהים ישנים (קיימים בשמירות), דגם חדש; plane_gulf ו-heli_vip — חדשים.
// ההשראה לצורה בלבד: מטוס קל חד־מנועי, מטוס מנהלים עם מדחף אחד, סילון קטן, סילון מנהלים גדול, מסוק מנהלים. מוקטנים מעט כשצריך, שייכנסו למקומות בהאנגר (15 מ' ביניהם).
export const TYPES10 = {
  plane_twin: { q: 'AC-LT-01', name: 'מטוס קל', kind: 'air', air: 'plane', seats: 4, mass: 1630, power: 235, vmax: 92, drive: 'fwd', mu: 1, gears: 1, colors: ['#f3f3ee', '#c8262b', '#1f5fa8'], a: { L: 7.92, W: 2.6, H: 2.72, reach: 5.84 }, rent: 300, lic: 'LIC-14', climb: 10, sink: 8 },
  plane_canard: { q: 'AC-CN-01', name: 'מטוס מנהלים', kind: 'air', air: 'plane', seats: 9, mass: 4700, power: 900, vmax: 112, drive: 'fwd', mu: 1, gears: 1, colors: ['#f2f1ec', '#12293a', '#6e1f2a'], a: { L: 13.6, W: 3, H: 4.02, reach: 7.3 }, rent: 600, lic: 'LIC-14', climb: 13, sink: 9.5 },
  plane_jet: { q: 'AC-BJ-01', name: 'סילון קטן', kind: 'air', air: 'plane', seats: 8, mass: 7900, power: 3000, vmax: 135, drive: 'fwd', mu: 1, gears: 1, colors: ['#e9ecee', '#12293a', '#15181c'], a: { L: 14.5, W: 3, H: 4.65, reach: 7.25 }, rent: 900, lic: 'LIC-14', climb: 17, sink: 11 },
  plane_gulf: { q: 'AC-GX-01', name: 'סילון מנהלים גדול', kind: 'air', air: 'plane', seats: 16, mass: 40000, power: 16000, vmax: 150, drive: 'fwd', mu: 1, gears: 1, colors: ['#f2f1ec', '#12293a', '#1b1f24'], a: { L: 33.5, W: 5, H: 7.8, reach: 16.8 }, rent: 1800, lic: 'LIC-14', climb: 18, sink: 11.5 },
  heli_vip: { q: 'AC-HL-07', name: 'מסוק מנהלים', kind: 'air', air: 'heli', seats: 8, mass: 5700, power: 1900, vmax: 88, drive: 'rwd', mu: 1, gears: 1, colors: ['#1b1f24', '#f2f1ec', '#12293a'], a: { L: 13.4, W: 2.5, H: 4.4, reach: 6.7 }, rent: 700, lic: 'LIC-16', climb: 13, sink: 8.5 },
};
export const FEEL10 = {
  plane_twin: { acc: 7.6, vR: 33, vStall: 26, turn: 0.52, roll: 2.6, bank: 0.7, brake: 7.2 },     // קל, חד וזריז
  plane_canard: { acc: 9, vR: 41, vStall: 32, turn: 0.47, roll: 2.1, bank: 0.82, brake: 8.5 },    // מדחף אחד חזק, חלק ומהיר
  plane_jet: { acc: 11, vR: 50, vStall: 40, turn: 0.45, roll: 1.9, bank: 0.95, brake: 9.5 },      // סילון: מהיר מאוד, פנייה רחבה
  plane_gulf: { acc: 10, vR: 55, vStall: 44, turn: 0.39, roll: 1.4, bank: 0.8, brake: 9.5 },      // גדול ומהיר מכולם, מגיב לאט
  heli_vip: { acc: 12.4, brake: 12, yaw: 1.12, resp: 3.4, bank: 1.02 },                           // שקט, חד ומהיר
};
