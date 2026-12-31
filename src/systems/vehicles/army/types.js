// רכבי הבסיס (r9-base). לא נכנסים ל-TYPES של vehicles (מוסך, תנועה, חניות, אולם התצוגה), כמו כלי הטיס: spawn / spec / get עובדים עליהם כרגיל.
// form: 'army' — הציור והנהיגה כאן (host.js). turn — קצב הסיבוב במקום (רד' לשנייה), acc / brk — מ"ש²
export const ARMY = {
  army_tank: {
    q: 'AR-TK-01', name: 'טנק', cat: 'work', kind: 'truck', form: 'army', seats: 1, mass: 62000, power: 1100, vmax: 18.5, drive: 'awd', mu: 1.1, gears: 4, colors: ['#6f6a4d'],
    d: { L: 7.7, W: 3.86, H: 2.72, wb: 4.6, of: 1.5, wd: 0.86, gc: 0.46, nose: 1.2, belt: 1.5, tail: 1.6, hood: 1.4, ws: 0.3, roof: 4, rw: 0, trunk: 0.3 }, tyre: 0.62, ds: { feat: [] },
    army: { tracked: true, turn: 0.95, acc: 3.4, brk: 8, rev: 6 },
  },
};
