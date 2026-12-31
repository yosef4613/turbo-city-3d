// הספרייה העירונית — בניין 359, פינת כיכר העיר. הלוגו מהמשחק הקודם (quarry/brands · library). הפנים: library.js
import { front } from './entrance_make.js';
export default (h) => front(h, {
  bid: 359, i: 0, logo: 'library', sign: { text: 'הספרייה העירונית', sub: 'קוראים · שומעים · לוחשים', bg: '#021314', fg: '#f8dca1', fg2: '#d9a55e', ac: '#b98139' },
  id: 'library', name: 'הספרייה העירונית', row: ['ששש…', 'מדף', 'סולם', 'סיפור'], icon: '📚', sub: 'נכנסים בשקט…', bg: 'radial-gradient(ellipse at 50% 35%,#7a5426 0%,#1f2f2a 52%,#04110f 100%)',
  hello: 'הספרייה העירונית. בדלפק מחכה ספר שצריך למצוא. בלחש, בבקשה.', door: { w: 5, view: 'lobby', color: '#0c2422', accent: '#f8dca1' },
});
