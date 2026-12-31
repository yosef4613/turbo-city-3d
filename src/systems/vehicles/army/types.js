// רכבי הבסיס (r9-base). לא נכנסים ל-TYPES של vehicles (מוסך, תנועה, חניות, אולם התצוגה), כמו כלי הטיס: spawn / spec / get עובדים עליהם כרגיל.
// form: 'army' — הציור והנהיגה כאן (host.js). turn — קצב הסיבוב במקום (רד' לשנייה), acc / brk — מ"ש²
export const ARMY = {
  army_tank: {
    q: 'AR-TK-01', name: 'טנק', cat: 'work', kind: 'truck', form: 'army', seats: 1, mass: 62000, power: 1100, vmax: 18.5, drive: 'awd', mu: 1.1, gears: 4, colors: ['#6f6a4d'],
    d: { L: 7.7, W: 3.86, H: 2.72, wb: 4.6, of: 1.5, wd: 0.86, gc: 0.46, nose: 1.2, belt: 1.5, tail: 1.6, hood: 1.4, ws: 0.3, roof: 4, rw: 0, trunk: 0.3 }, tyre: 0.62, ds: { feat: [] },
    army: { tracked: true, turn: 0.95, acc: 3.4, brk: 8, rev: 6 },
  },
  army_apc: {
    q: 'AR-PC-01', name: 'נושא צוות', cat: 'work', kind: 'truck', form: 'army', seats: 1, mass: 17000, power: 620, vmax: 29, drive: 'awd', mu: 0.92, gears: 6, colors: ['#6f6a4d'],
    d: { L: 7.5, W: 2.96, H: 2.62, wb: 4.0, of: 1.4, wd: 0.56, gc: 0.52, nose: 1.0, belt: 1.4, tail: 1.6, hood: 1.4, ws: 0.4, roof: 4, rw: 0, trunk: 0.3 }, tyre: 0.4, ds: { feat: [] }, army: { seat: { x: -0.55, y: 0.95, z: -1.9, eye: { x: -0.55, y: 2.5, z: -2.5 } } },
  },
  army_jeep: {
    q: 'AR-JP-01', name: 'ג׳יפ צבאי', cat: 'work', kind: 'truck', form: 'army', seats: 2, mass: 1750, power: 190, vmax: 36, drive: 'awd', mu: 1.0, gears: 5, colors: ['#6f6a4d'],
    d: { L: 4.35, W: 1.96, H: 2.0, wb: 2.61, of: 0.85, wd: 0.43, gc: 0.4, nose: 1.0, belt: 1.05, tail: 1.05, hood: 1.4, ws: 0.4, roof: 1.6, rw: 0, trunk: 0.3 }, tyre: 0.27, ds: { feat: [] }, army: { seat: { x: -0.42, y: 0.5, z: 0.24, eye: { x: -0.42, y: 1.62, z: 0.12 } } },
  },
  army_truck: {
    q: 'AR-TR-01', name: 'משאית צבאית', cat: 'work', kind: 'truck', form: 'army', seats: 2, mass: 13500, power: 420, vmax: 26, drive: 'awd', mu: 0.9, gears: 6, colors: ['#6f6a4d'],
    d: { L: 7.9, W: 2.5, H: 3.1, wb: 4.85, of: 1.3, wd: 0.6, gc: 0.6, nose: 1.8, belt: 1.8, tail: 1.8, hood: 0.4, ws: 0.4, roof: 4, rw: 0, trunk: 0.3 }, tyre: 0.42, ds: { feat: [] }, army: { seat: { x: -0.62, y: 1.45, z: -2.75, eye: { x: -0.62, y: 2.3, z: -3.95 } } },
  },
};
