// אולם המכס — מחסן 229 בדרך הנמל, מול שער הנמל. הדלת בקיר הצפוני, בין שני הדולבים. המותג customs (מהמשחק הקודם: מכס ושילוח D5, ועמדת השיקוף C6). הפנים: customs.js
import { wallSign, brandLogo } from './entrance_sign.js';
export default ({ world, H, edgeDoor, env }) => {
  const b = (world.buildings || []).find((q) => q.id === 229); if (!b) return null;
  const d = edgeDoor(b.poly, { near: { x: 1434, z: 2814 }, out: 2.2 }), logo = brandLogo(env, 'customs');
  wallSign(env, d, { logo, text: 'אולם המכס', sub: 'שיקוף מכולות · ארגזים שלא נאספו', w: 11.5, h: 2.9, y: 5.4, bg: '#123043', fg: '#f3e6c8', fg2: '#e5cc99', ac: '#c39e57' });
  return {
    id: 'customs', logo, name: 'אולם המכס', x: d.wx, z: d.wz, y: H(d.x, d.z), sub: 'נכנסים…', row: ['קבלה', 'שיקוף', 'בקרה', 'ארגזים'], icon: '▣', bg: 'radial-gradient(ellipse at 50% 40%,#2a5a78 0%,#123043 55%,#07141d 100%)',
    hello: 'אולם המכס: שער השיקוף ישר, והארגזים שאף אחד לא אסף מימין',
    doors: [{ id: 'main', ...d, kind: 'glass', view: 'towers', w: 5, color: '#123043', accent: '#e5cc99', label: 'כניסת קהל', labelFg: '#f3e6c8', to: { room: 'reception', at: [0, -1.8], yaw: 0 } }],
  };
};
