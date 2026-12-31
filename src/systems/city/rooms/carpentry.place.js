// נגריית האלון — מחסן 236, רחוב המנופים, בדרך מהמוסך לנמל. הפנים: carpentry.js
import { front, LOGO } from './entrance_make.js';
export default (h) => front(h, {
  bid: 236, i: 0, logo: LOGO.oak, sign: { text: 'נגריית האלון', sub: 'שעונים · ארגזים · רהיטים · עבודת יד', bg: '#3b2412', fg: '#f3d9ae', fg2: '#d9a560', ac: '#7fae52', w: 11, h: 2.7, y: 5.2, out: 0.3 },
  id: 'carpentry', name: 'נגריית האלון', row: ['ניסור', 'חריטה', 'מסמר', 'קו־קו'], icon: '🪚', bg: 'radial-gradient(ellipse at 50% 40%,#b98246 0%,#5c3818 52%,#1f1207 100%)',
  hello: 'נגריית האלון. המסור ישר, המחרטה משמאל, ושולחן הבנייה מימין. מה שבונים — לוקחים הביתה.', door: { w: 4.6, view: 'depot', color: '#3b2412', accent: '#7fae52', label: 'נכנסים · זהירות, נסורת', labelBg: '#5c3818' },
});
