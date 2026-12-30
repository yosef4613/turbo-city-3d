// סוכנות הרכב (r7-dealer) — הכניסות. החזית, המגרש והרכבים שבחוץ: dealer_exterior.js (נבנים עם העיר); הפנים: dealer.js; הקנייה ונסיעת המבחן: dealer_shop.js.
// הצירים בפנים הם אותם צירים כמו בחוץ (shared/dealer.js), ולכן מה שרואים דרך הזכוכית עומד באותו מקום גם מבפנים.
import { DEALER as D, floorY, doorAt, toWorld, headingOf } from '../../../shared/dealer.js';
import { brandLogo } from './entrance_sign.js';
import { createShop } from './dealer_shop.js';

const BAY_D = D.bayDoor; // הדלת הצדדית, אל סככת המסירה
export default ({ building, H, env, ctx }) => {
  if (!building(D.id)) return null;
  const y = floorY(H), d = doorAt(), a = toWorld(D.hall.x0, BAY_D), b = toWorld(D.hall.x0 - 1, BAY_D), nx = b[0] - a[0], nz = b[1] - a[1], shop = createShop(ctx);
  // הגדר, העמודים והרכבים שלמכירה עוצרים רכב נוסע
  ctx.on('core:ready', () => { try { const V = ctx.api('vehicles'); for (const q of (env.dealer && env.dealer.STATICS) || []) V.addStatic(q.pts, q.h, q.id, q.base); } catch (e) { ctx.warn('סוכנות הרכב — התנגשות: ' + (e && e.message)); } });
  return {
    id: 'dealer', name: D.name, logo: brandLogo(env, D.brand), x: d.wx, z: d.wz, y, sub: 'נכנסים…', row: ['אולם תצוגה', 'נסיעת מבחן', 'מסירה'], icon: '◆', bg: 'radial-gradient(ellipse at 50% 40%,#1c5d92 0%,#07355f 50%,#0a1a29 100%)',
    hello: 'ברוכים הבאים לסוכנות הרכב! ליד כל רכב F, ואצל זלמן כל הקטלוג. הקפה עלינו.', shop, tick: shop.step, variant: () => String(ctx.clock ? ctx.clock.day % 4 : 1),
    doors: [
      { id: 'main', ...d, y, bare: true, photoAt: 3.4, w: 5.2, halfW: 1.5, to: { room: 'hall', at: [0, -1.9], yaw: 0 } },
      { id: 'bay', x: a[0] + nx * 2.1, z: a[1] + nz * 2.1, heading: headingOf(Math.PI / 2), wx: a[0], wz: a[1], nx, nz, y, kind: 'plain', view: 'showroom', w: 2.4, color: '#07355f', accent: '#f2a33a', to: { room: 'hall', at: [D.hall.x0 + 1.9, -BAY_D], yaw: Math.PI / 2 } },
    ],
  };
};
