// דפוס אות וצבע — בניין 590 בדרך השוק, ליד הארכיון. הפנים: printhouse.js
import { front, LOGO } from './entrance_make.js';
export default (h) => front(h, {
  bid: 590, i: 0, logo: LOGO.ink, sign: { text: 'דפוס אות וצבע', sub: 'שלטים · הזמנות · בזמן שמחכים', bg: '#f4f2ea', fg: '#17181c', fg2: '#c4245f', ac: '#19a7d8', w: 7.8, h: 1.6 },
  id: 'printhouse', name: 'דפוס אות וצבע', row: ['כחול', 'אדום', 'צהוב', 'שחור'], icon: '🖨', bg: 'linear-gradient(100deg,#0f86b4 0%,#0f86b4 25%,#c4245f 25%,#c4245f 50%,#d7a400 50%,#d7a400 75%,#17181c 75%)',
  hello: 'דפוס אות וצבע. בוחרים מילים וצבע ליד המכונה, והשלט יוצא רטוב.', room: 'studio', door: { w: 4.6, view: 'shop', color: '#17181c', accent: '#19a7d8' },
});
