// ארכיון העירייה — המקום בעיר והדלת (הכניסה מבחוץ בנויה ב-entrance_civic.js). הפנים: archive.js
import { civicDoor } from './entrance_civic.js';
export default ({ H, world, env }) => {
  const d = civicDoor('archive', { world, env }, { to: { room: 'hall', at: [0, -1.7], yaw: 0, storey: 1 }, inside: { x: 0, z: -0.5, storey: 1, r: 1.5 } });
  return d && { id: 'archive', name: 'ארכיון העירייה', x: d.wx, z: d.wz, y: H(d.x, d.z), row: ['ספינות', 'מפות', 'מכתבים', 'מתכונים'], icon: '▤', bg: 'radial-gradient(ellipse at 50% 40%,#5a4326 0%,#2b1d0f 55%,#140c05 100%)', hello: 'ששש… כאן כל העיר, מסודרת בתיבות', world, doors: [d] };
};
