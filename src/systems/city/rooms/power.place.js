// חברת החשמל, חדר הפיקוד — בניין 365, שדרות העצמאות, ליד הכיכר. הלוגו מהמשחק הקודם (quarry/brands · power). הפנים: power.js
import { front } from './entrance_make.js';
export default (h) => front(h, {
  bid: 365, i: 0, logo: 'power', world: h.world, sign: { text: 'חברת החשמל', sub: 'חדר הפיקוד · ברק ביתי · טורבינה', bg: '#072128', fg: '#f9e4a2', fg2: '#eea928', ac: '#eea928', w: 7.8, h: 1.6 },
  id: 'power', name: 'חברת החשמל — חדר הפיקוד', row: ['מתג', 'עומס', 'טורבינה', 'אור!'], icon: '⚡', bg: 'radial-gradient(ellipse at 50% 40%,#2c6f7c 0%,#0b3540 48%,#031014 100%)',
  hello: 'חברת החשמל. חדר הפיקוד ישר, הטורבינה מימין. לא לגעת בסליל. טוב, אפשר, אבל עם היד השנייה בכיס.', door: { w: 4.8, view: 'towers', color: '#072128', accent: '#eea928' },
});
