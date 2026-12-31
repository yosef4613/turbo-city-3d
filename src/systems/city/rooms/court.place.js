// בית המשפט — בניין 1403, רחוב המדפיסים, ליד מטה המשטרה. הלוגו מהמשחק הקודם (quarry/brands · court). הפנים: court.js
// כל קנס שהמשטרה גובה (מעצר, רמזור, אזהרה) נרשם כאן, ואפשר לערער עליו באולם.
import { front } from './entrance_make.js';
export default (h) => {
  const p = front(h, {
    bid: 1403, i: 0, logo: 'court', world: h.world, sign: { text: 'בית המשפט', sub: 'ערעור על קנסות · אולם · ארכיון', bg: '#0c0e1d', fg: '#e9c79d', fg2: '#b98a52', ac: '#815327', w: 8.4, h: 1.7 },
    id: 'court', name: 'בית המשפט', row: ['דוחות', 'אולם', 'ארכיון'], icon: '⚖', bg: 'radial-gradient(ellipse at 50% 35%,#4a4668 0%,#1c1e38 50%,#07080f 100%)',
    hello: 'בית המשפט. קיבלת קנס? בדלפק משמאל מערערים עליו. אין קנס? אפשר להיות שופט ליום אחד.', door: { w: 5, view: 'towers', color: '#0c0e1d', accent: '#e9c79d' },
  });
  const { ctx } = h, add = (kind) => (e) => { const sum = e && e.fine; if (!(sum > 0)) return; try { const M = ctx.api('city').rooms().mem('court'); M.fines = (M.fines || []).concat({ kind, sum: Math.round(sum), day: ctx.clock ? ctx.clock.day : 1 }).slice(-4); } catch { /* */ } };
  ctx.on('police:busted', add('מרדף שנגמר')); ctx.on('police:ticket', add('רמזור אדום')); ctx.on('police:warned', add('נהיגה פרועה'));
  return p;
};
