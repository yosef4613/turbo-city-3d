// גלידת הכפר, בית החרושת — מחסן 227, דרך שדה התעופה. הלוגו מהמשחק הקודם (quarry/brands · icecream). הפנים: icefactory.js
import { front } from './entrance_make.js';
export default (h) => front(h, {
  bid: 227, i: 0, logo: 'icecream', sign: { text: 'גלידת הכפר', sub: 'בית החרושת · טועמים · ממציאים · קופאים', bg: '#8f1e30', fg: '#fbeccf', fg2: '#ffc9d6', ac: '#f58fb0', w: 12, h: 2.9, y: 6.2, out: 0.3 },
  id: 'icefactory', name: 'גלידת הכפר — בית החרושת', row: ['וניל', 'תות', 'פיסטוק', 'קררר'], icon: '🍦', bg: 'radial-gradient(ellipse at 50% 30%,#ffd9e6 0%,#d8577c 48%,#5c1428 100%)',
  hello: 'בית החרושת לגלידה. ממציאים טעם ליד הדוד הגדול. למקפיא נכנסים רק עם אפוד פוך!', room: 'bar', door: { w: 5, view: 'shop', color: '#8f1e30', accent: '#ffc9d6', label: 'כניסה · טעימות', labelBg: '#d8577c' },
});
