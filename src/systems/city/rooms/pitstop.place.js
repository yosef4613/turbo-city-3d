// פיט־סטופ — המוסך המתחרה, אולם 701 בדרך הפיטים, ליד מסלול המירוצים. הפנים: pitstop.js
import { front, LOGO } from './entrance_make.js';
export default (h) => front(h, {
  bid: 701, i: 0, logo: LOGO.stop, sign: { text: 'פיט־סטופ', sub: 'המוסך הכי מהיר בעיר. לדעתם', bg: '#17181c', fg: '#ffffff', fg2: '#ff6a5c', ac: '#e2231a', w: 10, h: 2.5, y: 4.6, out: 0.3 },
  id: 'pitstop', name: 'מוסך פיט־סטופ', row: ['ג׳ק', 'אקדח', 'גלגל', 'צא!'], icon: '🏁', bg: 'repeating-linear-gradient(45deg,#17181c 0 42px,#e2231a 42px 84px)',
  hello: 'מוסך פיט־סטופ. הם בטוחים שהם מהירים יותר מהמוסך שלך. יש שעון על הקיר.', door: { w: 5.2, view: 'showroom', color: '#17181c', accent: '#e2231a', label: 'כניסה לפיטים', labelBg: '#e2231a' },
});
