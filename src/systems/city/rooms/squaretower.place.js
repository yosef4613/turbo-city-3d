// מגדל הכיכר — בניין 1317, רחוב הנחושת: השלט היחיד בעיר שהדלת מתחתיו הייתה סגורה. הלוגו מהמשחק הקודם. הפנים: squaretower.js
import { front } from './entrance_make.js';
import { viewFrom } from './kit_view.js';
export default (h) => {
  const p = front(h, {
    bid: 1317, i: 1, signed: true, logo: 'squaretower', sign: { text: 'מגדל הכיכר', sub: 'משרדים · דגם העיר · מנקי החלונות', bg: '#042b27', fg: '#f0dcc0', fg2: '#c19f77', ac: '#c19f77', h: 1.5 },
    id: 'squaretower', world: h.world, name: 'מגדל הכיכר', row: ['לובי', 'מעלית', 'דלי', 'נוף'], icon: '🏙', bg: 'radial-gradient(ellipse at 50% 35%,#2f7a6c 0%,#0b3d37 50%,#021513 100%)',
    hello: 'מגדל הכיכר. דגם העיר באמצע, והמעלית עולה אל מנקי החלונות.', door: { w: 4.4, view: 'towers', color: '#042b27', accent: '#c19f77' },
  });
  if (p) { const d = p.doors[0]; p.views = [viewFrom({ wx: d.wx, wz: d.wz, nx: d.nx, nz: d.nz }, h.H(d.x, d.z) + 34, { storey: 1, side: 'n' })]; } // הנוף האמיתי מהקומה שבה מנקים
  return p;
};
