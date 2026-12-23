// היכל התערוכות — המקום בעיר והדלת (הכניסה מבחוץ בנויה ב-entrance_civic.js). הפנים: expo.js
import { civicDoor } from './entrance_civic.js';
export default ({ H, world, env }) => {
  const d = civicDoor('stadium', { world, env }, { to: { room: 'hall', at: [0, -1.9], yaw: 0 }, inside: { x: 0, z: 0 } });
  return d && { id: 'expo', name: 'היכל התערוכות', x: d.wx, z: d.wz, y: H(d.x, d.z), row: ['רכבים', 'מנועים', 'דוכנים', 'קפה'], icon: '◉', bg: 'radial-gradient(ellipse at 50% 40%,#1d4a6b 0%,#0f2435 55%,#081119 100%)', hello: 'היכל התערוכות. הבמה במרכז, העלונים מימין, והמנועים משמאל.', world, doors: [d] };
};
