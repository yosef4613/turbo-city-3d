// "שומר האור" — מערת הצדפים (קומה 0): הפתח שלה הוא המערה שבחוף האמיתי, מתחת למגדלור (keeper/levels/l1_build.js). נכנסים בהליכה דרך keeper/outside.js, ויוצאים אל החול שלפני הפתח.
import { live } from '../keeper/live.js';
import { AT } from '../keeper/levels/l1_island.js';
const night = () => (live.run && live.run.G ? live.run.G.S : null);
export default ({ H }) => {
  const [x, z] = AT.cave, wx = x + 0.6; // הסף (0.8 מ' מהקיר) יוצא בדיוק על קו הדלת של outside.js, והפתח פונה מערבה אל הים
  return { id: 'keepercave', name: 'מערת הצדפים', secret: true, noStreet: true, x, z, y: H(x - 2, z), sub: 'מערה זוהרת, מתחת למגדלור', row: ['קריסטלים', 'קרן ירח', 'צדפים'], icon: '✦', bg: 'radial-gradient(ellipse at 50% 45%,#1c7f8c 0%,#15305c 48%,#0a0f22 100%)',
    near: () => { const S = night(); return !!S && S.gold.length >= 10; }, variant: () => (night() ? night().mode : 'medium'),
    doors: [{ id: 'main', hidden: true, draw: false, x: wx - 1.7, z, heading: Math.PI / 2, wx, wz: z, nx: -1, nz: 0, w: 2.2, to: { room: 'cave', at: [0, -1.6], yaw: 0 } }] };
};
