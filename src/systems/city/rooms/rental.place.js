// השכרת הרכב — מחסן 782, דרך הטרמינל, ליד תחנת הרכבת של נמל התעופה. הלוגו מהמשחק הקודם (quarry/brands · rental). הפנים: rental.js, ההשכרה עצמה: rental_shop.js
import { front } from './entrance_make.js';
import { createRent } from './rental_shop.js';
export default (h) => {
  const p = front(h, {
    bid: 782, i: 2, logo: 'rental', world: h.world, sign: { text: 'השכרת הרכב', sub: 'שוכרים לשעות · מחזירים כאן · הפיקדון חוזר', bg: '#12324a', fg: '#fdf1d6', fg2: '#f2a33a', ac: '#f2a33a', w: 9, h: 1.7 },
    id: 'rental', name: 'השכרת הרכב', row: ['בוחרים', 'נוסעים', 'מחזירים'], icon: '🚗', bg: 'radial-gradient(ellipse at 50% 40%,#2f7fa8 0%,#14405c 50%,#071722 100%)',
    hello: 'השכרת הרכב. בוחרים רכב ליד הדלפק, הוא מחכה בחוץ, ומחזירים אותו לכאן לפני שהזמן נגמר.', door: { w: 5.2, view: 'showroom', color: '#12324a', accent: '#f2a33a' },
  });
  if (p) { p.rent = createRent(h.ctx, p); p.tick = p.rent.step; }
  return p;
};
