// התחנה המרכזית — בניין 360, שדרות העצמאות, ליד תחנת האוטובוס של הכיכר. הפנים: busstation.js (הנסיעה: trip.js, כמו ברכבת)
import { front, LOGO } from './entrance_make.js';
export default (h) => front(h, {
  bid: 360, i: 2, logo: LOGO.bus, sign: { text: 'התחנה המרכזית', sub: 'קו 1 · קו 2 · קו 3 · לכל העיר', bg: '#123c6b', fg: '#ffffff', fg2: '#ffd34d', ac: '#f5b700', w: 8.6, h: 1.7 },
  id: 'busstation', world: h.world, name: 'התחנה המרכזית', row: ['כרטיס', 'רציף', 'אבדות', 'נוסעים'], icon: '🚌', bg: 'radial-gradient(ellipse at 50% 40%,#2a6fb8 0%,#123c6b 52%,#081a30 100%)',
  hello: 'התחנה המרכזית. קונים כרטיס משמאל, והאוטובוס מחכה ברציף שממול.', door: { w: 5.4, view: 'station', color: '#123c6b', accent: '#f5b700' },
});
