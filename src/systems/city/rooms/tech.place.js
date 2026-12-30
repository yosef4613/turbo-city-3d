// אופק טכנולוגיות — קמפוס ההייטק בשדרה (מותג tech, בניין 1327). הדלת במקום הכניסה הסגורה שמתחת לשלט, בקיר שפונה לרחוב. הפנים: tech.js
import { buildTech } from './tech_exterior.js';
import { wallSign, OVER_CANOPY } from './entrance_sign.js';

export default ({ world, H, edgeDoor, env }) => {
  const b = (world.buildings || []).find((q) => q.id === 1327); if (!b) return null;
  const d = edgeDoor(b.poly, { near: { x: 2270.35, z: 1912.8 }, out: 2 });
  try { buildTech(env, d); } catch { /* בלי חלונות הראווה — הדלת עובדת */ }
  const logo = (g, x, y, w, h) => !!(env.brands && env.brands.drawBrand && env.brands.drawBrand(g, 'tech', 'logo', x, y, w, h, 'contain'));
  wallSign(env, d, { w: 7.4, h: 1.55, y: OVER_CANOPY, out: 2.6, logo, text: 'אופק טכנולוגיות', sub: 'רובוט · רחפן · מדפסת · חדר האור', bg: '#0d1c22', fg: '#eafcff', fg2: '#5fe3f0', ac: '#5fe3f0' }); // מעל הגגונים, שיראו מהכביש
  return {
    id: 'tech', name: 'אופק טכנולוגיות', logo, x: d.wx, z: d.wz, y: H(d.x, d.z), icon: '◐', row: ['רובוט', 'רחפן', 'מדפסת', 'חדר האור'], hello: 'אופק טכנולוגיות — בונים את המחר. כאן מותר לגעת: ליד כל מוצג עמדת הפעלה.',
    bg: 'radial-gradient(ellipse at 50% 60%,#1f6f86 0%,#10323f 45%,#081319 100%)',
    doors: [{ id: 'main', ...d, kind: 'glass', view: 'towers', w: 4.6, color: '#132227', accent: '#5fe3f0', to: { room: 'lobby', at: [0, -1.8], yaw: 0 } }],
  };
};
