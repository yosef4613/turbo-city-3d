// מלון הדקל (אי הדקל) — הכניסות מבחוץ: הדלת הראשית בין רגלי הקשת (מצוירת ונעה ב-island/resort.js), ודלת הבריכה בקצה האגף המזרחי, מול הבריכה והלגונה.
import { HOTEL_DOORS } from '../island/resort.js';

export default ({ world, H }) => {
  if (!world.palm) return null;
  const { main, pool } = HOTEL_DOORS;
  return {
    id: 'palmhotel', name: 'מלון הדקל', x: main.x, z: main.z, y: H(main.x, main.z), sub: 'ברוכים הבאים…', row: ['קבלה', 'בית קפה', 'חדר אוכל', 'בית כנסת', 'חדרים'], icon: '★',
    bg: 'radial-gradient(ellipse at 50% 40%,#1fa39b 0%,#0f5f63 55%,#06282c 100%)', hello: 'מלון הדקל — הקבלה מימין, חדר האוכל והבריכה משמאל, והמעליות ליד האקווריום',
    // ברכב לא נכנסים: ההנחיה היחידה ליד הדלת היא לצאת מהרכב
    open: (ctx) => { try { return ctx.api('player').mode() === 'drive' ? 'נכנסים ברגל — E לצאת מהרכב' : true; } catch { return true; } },
    doors: [
      { id: 'main', ...main, photoAt: 7, draw: false, see: { w: 3.1, h: 2.9, o: -0.092 }, w: 3, pass: 3, label: 'מלון הדקל', to: { room: 'lobby', at: [0, -1.8], yaw: 0 }, inside: { x: 0, z: 0 } },
      { id: 'pool', ...pool, kind: 'glass', w: 3.2, depth: 2.2, color: '#d9a441', accent: '#ffe2a6', canopy: '#1fa39b', label: 'הבריכה · כניסה למלון', labelBg: '#137a78', labelFg: '#fff3d2', to: { room: 'dining', at: [-21, -1.8], yaw: 0 }, inside: { x: -21, z: 0 } },
    ],
  };
};
