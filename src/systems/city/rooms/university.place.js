// האוניברסיטה — בניין 324, שדרות העצמאות. הלוגו מהמשחק הקודם (quarry/brands · university). הפנים: university.js
import { front } from './entrance_make.js';
export default (h) => front(h, {
  bid: 324, i: 0, logo: 'university', world: h.world, sign: { text: 'האוניברסיטה', sub: 'מעבדה · ספרייה · אולם · מצפה כוכבים', bg: '#350204', fg: '#edd2ab', fg2: '#c89350', ac: '#c89350', w: 9, h: 1.75 },
  id: 'university', name: 'האוניברסיטה', row: ['מעבדה', 'ספרייה', 'אולם', 'מצפה'], icon: '🎓', bg: 'radial-gradient(ellipse at 50% 35%,#8a3a24 0%,#4a0f0c 50%,#1c0203 100%)',
  hello: 'האוניברסיטה. המעבדה משמאל, הספרייה מימין, ובמעלית: אולם ההרצאות ומצפה הכוכבים שבכיפה.', door: { w: 5.2, view: 'towers', color: '#350204', accent: '#c89350' },
});
