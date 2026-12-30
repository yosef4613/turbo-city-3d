// מטרו עבודות מתכת — מחסן 232 בשדרות הנהר, על הדרך מהמוסך לנמל. הדלת בקיר שפונה לשדרה, בין שני הדולבים. המותג metal (מהמשחק הקודם: C4-FAB). הפנים: metal.js
import { wallSign, brandLogo } from './entrance_sign.js';
export default ({ world, H, edgeDoor, env, ctx }) => {
  const b = (world.buildings || []).find((q) => q.id === 232); if (!b) return null;
  const d = edgeDoor(b.poly, { near: { x: 1290.2, z: 2472.6 }, out: 2.2 }), logo = brandLogo(env, 'metal');
  wallSign(env, d, { logo, text: 'מטרו עבודות מתכת', sub: 'חיתוך · כיפוף · ריתוך · פחחות רכב', w: 13, h: 3.1, y: 6.4, u: 0.6, bg: '#221b1a', fg: '#ebc7a3', fg2: '#f3e3d0', ac: '#b3160b' });
  // הפח נשמר לפי הרכב: תיקון מלא במוסך (או גרר) מוחק את הרישום, ומכה חדשה אפשר שוב ליישר
  const clear = (vid) => { let m; try { m = ctx.api('city').rooms().mem('metal'); } catch { return; } if (m && m.tin && m.tin.vid === vid) delete m.tin; };
  ctx.on('vehicle:damaged', (e) => { if (e && e.damage === 0) clear(e.vid); });
  return {
    id: 'metal', logo, name: 'מטרו עבודות מתכת', x: d.wx, z: d.wz, y: H(d.x, d.z), sub: 'נכנסים…', row: ['מכבש', 'חיתוך', 'ריתוך', 'פחחות'], icon: '⚙', bg: 'radial-gradient(ellipse at 50% 40%,#7a2a18 0%,#33201b 55%,#120d0c 100%)',
    hello: 'מטרו עבודות מתכת: הפחחות משמאל, והמכבש ישר. לא נוגעים בכלום שזוהר.',
    doors: [{ id: 'main', ...d, kind: 'bay', view: 'depot', w: 6, color: '#4a2420', accent: '#ff7a3a', label: 'כניסה · פחחות רכב', labelBg: '#860e06', labelFg: '#ffe9d2', to: { room: 'hall', at: [0, -1.8], yaw: 0 } }],
  };
};
