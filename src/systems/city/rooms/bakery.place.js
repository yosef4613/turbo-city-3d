// מאפיית הגחלת — בניין 544 בדרך השוק, מול השוק. הפנים: bakery.js
import { front, LOGO } from './entrance_make.js';
export default (h) => front(h, {
  bid: 544, i: 0, logo: LOGO.ember, sign: { text: 'מאפיית הגחלת', sub: 'תנור אבן · חלות · לחם מהלילה', bg: '#4a1f10', fg: '#ffe6b8', fg2: '#ffb868', ac: '#e8762c', w: 6.6, h: 1.4 },
  id: 'bakery', name: 'מאפיית הגחלת', row: ['לישה', 'קליעה', 'תנור', 'חם!'], icon: '🥖', sub: 'כבר מריחים…', bg: 'radial-gradient(ellipse at 50% 60%,#c4622a 0%,#5a2813 50%,#1c0c06 100%)',
  hello: 'מאפיית הגחלת. הדלפק כאן, והתנור מאחור. מי שלש — אוכל.', room: 'shop', door: { w: 3.8, view: 'shop', color: '#5a2813', accent: '#ffb868' },
});
