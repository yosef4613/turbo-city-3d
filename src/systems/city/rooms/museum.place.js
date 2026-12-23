// מוזיאון המדע — המקום בעיר והדלת (הכניסה מבחוץ בנויה ב-entrance_civic.js, במבואה של הכיפה). הפנים: museum.js
import { civicDoor } from './entrance_civic.js';
export default ({ H, world, env }) => {
  const d = civicDoor('science_museum', { world, env }, { to: { room: 'hall', at: [0, -1.7], yaw: 0 } });
  return d && { id: 'museum', name: 'מוזיאון המדע', x: d.wx, z: d.wz, y: H(d.x, d.z), row: ['מנופים', 'גלגלי שיניים', 'חשמל', 'כוכבי לכת'], icon: '⚙', bg: 'radial-gradient(ellipse at 50% 40%,#1f6e8c 0%,#0e3a4c 55%,#071a24 100%)', hello: 'כאן מותר לגעת! ליד כל תצוגה: F', world, doors: [d] };
};
