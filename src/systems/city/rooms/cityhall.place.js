// העירייה — המקום בעיר והדלת (הכניסה מבחוץ בנויה ב-entrance_civic.js). הפנים: cityhall.js
import { civicDoor } from './entrance_civic.js';
export default ({ H, world, env }) => {
  const d = civicDoor('city_hall', { world, env }, { to: { room: 'hall', at: [0, -2.7], yaw: 0 }, inside: { x: 0, z: -0.5, r: 1.5 } });
  return d && { id: 'cityhall', name: 'העירייה', x: d.wx, z: d.wz, y: H(d.x, d.z), row: ['מודיעין', 'דלפקים', 'מועצה', 'לשכה'], icon: '♜', bg: 'radial-gradient(ellipse at 50% 40%,#7a5a2a 0%,#3a0a10 55%,#1c0508 100%)', hello: 'ברוכים הבאים לעירייה. שיש, נברשת, ואפילו תור קצר', world, doors: [d] };
};
