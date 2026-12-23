// "קול טורבו" — המקום בעיר והדלת (הכניסה מבחוץ בנויה ב-entrance_civic.js). הפנים: radio.js
import { civicDoor } from './entrance_civic.js';
export default ({ H, world, env }) => {
  const d = civicDoor('radio_station', { world, env }, { to: { room: 'lobby', at: [-0.75, -1.7], yaw: 0 } });
  return d && { id: 'radio', name: 'קול טורבו', x: d.wx, z: d.wz, y: H(d.x, d.z), row: ['אולפן', 'הקלטות', 'חידון', 'מוזיקה'], icon: '◉', bg: 'radial-gradient(ellipse at 50% 40%,#1f5563 0%,#122c38 55%,#0a141d 100%)', hello: 'קול טורבו, 101.7. מעבר לזכוכית — האולפן', doors: [d] };
};
