// המגדלור — הדלת בצד המזרחי של בסיס האבן, מול הנקודה 'lighthouse' של המשימות. הפנים: lighthouse.js · המרפסת: lighthouse.deck.js
import { col } from '../geo.js';
import { K } from '../materials.js';
export default ({ building, H, env, ctx }) => {
  const b = building('lighthouse'); if (!b) return null;
  const n = b.poly.length, cx = b.poly.reduce((s, q) => s + q[0], 0) / n, cz = b.poly.reduce((s, q) => s + q[1], 0) / n, r = Math.max(...b.poly.map((q) => Math.hypot(q[0] - cx, q[1] - cz)));
  const wx = cx + r + 1.16, x = wx + 1.7; // בסיס האבן רחב מהמגדל ב-1.2 מ' (landmarks.js)
  // בפתח רואים חושך ולוחות עץ, ולא את חזית הלובי המוארת של הערכה (המגדלור חשוך עד שמדליקים אותו)
  { const g = env.geo(wx, cz, 'walls'), y = H(wx + 1.2, cz), P = [K.PLAIN, 0, 3, 0]; g.box(wx + 0.105, y, cz, 1.7, 0.03, 2.7, Math.PI / 2, col('#14110d'), P); for (let i = 0; i < 5; i++) g.box(wx + 0.125, y, cz - 0.68 + i * 0.34, 0.29, 0.02, 1.0, Math.PI / 2, col(i % 2 ? '#5a3d24' : '#6b4a2c'), P); }
  // בסיס האבן רחב מקופסת ההתנגשות של המגדל: בלי זה המצלמה שמאחורי יוסף נכנסת לתוך הקיר כשיוצאים (מסך שחור)
  // (r7) הטבעת חובה: קופסה בלי טבעת לא נכנסת לרשת של city.raycast, והמצלמה לא רואה אותה
  { const x0 = wx - 1.2, x1 = wx + 0.16, z0 = cz - 2.2, z1 = cz + 2.2; env.addCollider({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: 5, id: 'lighthouse-base', y0: H(x, cz) - 1, y1: H(x, cz) + 5 }, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]); }
  return {
    id: 'lighthouse', name: 'המגדלור', x: cx, z: cz, y: H(x, cz), sub: 'הדלת כבדה. דוחפים…', row: ['חדר המכונה', 'חדר השעון', 'הפנס', 'המרפסת'], icon: '✦', bg: 'radial-gradient(ellipse at 50% 30%,#8a5a22 0%,#2b2418 48%,#0b0d12 100%)',
    hello: 'המגדלור — המנגנון ממול, והמדרגות משמאל לדלת עולות עד הפנס',
    mute: () => { const c = ctx.api('city'), k = c.keeper && c.keeper(); return !!k && k.door() !== true; }, // "שומר האור": המנעול שעל הדלת הוא חידה
    doors: [{ id: 'main', x, z: cz, heading: Math.PI * 1.5, wx, wz: cz, nx: 1, nz: 0, kind: 'plain', dark: true, w: 1.7, color: '#4a3220', accent: '#e8a94a', label: 'המגדלור', labelBg: '#23302e', labelFg: '#f3d79a', to: { room: 'mech', at: [0, -1.5], yaw: 0 } }],
  };
};
