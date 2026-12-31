// מפעל השוקולד קוביה — מחסן 225, שדרות האלונים, ליד תחנת הדלק של שדה התעופה. הפנים: choco.js
import { front, LOGO } from './entrance_make.js';
export default (h) => front(h, {
  bid: 225, i: 0, logo: LOGO.cube, sign: { text: 'קוביה', sub: 'מפעל השוקולד · יוצקים, ממלאים, אורזים', bg: '#33170b', fg: '#f6dcae', fg2: '#e0a553', ac: '#c98a3c', w: 12, h: 2.9, y: 5.4, out: 0.3 },
  id: 'choco', name: 'מפעל השוקולד קוביה', row: ['קקאו', 'יציקה', 'מילוי', 'קוביה'], icon: '🍫', bg: 'radial-gradient(ellipse at 50% 40%,#a5622c 0%,#4b2412 50%,#170903 100%)',
  hello: 'מפעל השוקולד קוביה. עוקבים אחרי הריח: היציקה ישר, ביקורת האיכות מימין.', room: 'shop', door: { w: 5, view: 'shop', color: '#33170b', accent: '#e0a553', label: 'חנות המפעל · סיור', labelBg: '#7a3f1c' },
});
