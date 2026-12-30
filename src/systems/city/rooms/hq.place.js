// מגדל המטה — הלובי של בניין 342 (שדרות הנביאים), והסניף בבניין 1343 (רחוב התבור): אותם פנים (hq.js), זיכרון אחד. השלט שעל הבניין כבר קיים.
import { viewFrom } from './kit_view.js';
import { wallSign, OVER_CANOPY, brandLogo } from './entrance_sign.js';
export default ({ world, H, edgeDoor, env }) => [['hq', 342, 0], ['hq2', 1343, 2]].map(([id, bid, i]) => {
  const b = (world.buildings || []).find((q) => q.id === bid); if (!b) return null;
  const d = edgeDoor(b.poly, { i, out: 2.2 }), v = edgeDoor(b.poly, { i });
  wallSign(env, d, { w: 7.4, h: 1.55, y: OVER_CANOPY, out: 2.6, logo: brandLogo(env, 'hq'), text: 'מגדל המטה', sub: 'לשכת העבודה · קפה · הנהלה', bg: '#151916', fg: '#f3e6c8', fg2: '#e0b45a', ac: '#e0b45a' }); // מעל שני הגגונים: הם מסתירים מהכביש את השלט הישן
  return {
    id, file: 'hq', world, name: 'מגדל המטה — לשכת העבודה', x: d.wx, z: d.wz, y: H(d.x, d.z), row: ['לשכת העבודה', 'קפה', 'הנהלה'], icon: '🏛', bg: 'radial-gradient(ellipse at 50% 40%,#2f5a4a 0%,#152a24 55%,#0a1210 100%)',
    logo: (g, x, y, w, h) => !!(env.brands && env.brands.drawBrand && env.brands.drawBrand(g, 'hq', 'logo', x, y, w, h, 'contain')),
    hello: 'מגדל המטה: לשכת העבודה משמאל, קפה מימין, ובקצה המעליות להנהלה',
    // בשדרה מגדלים גבוהים חוסמים את החזית: מביטים מהפינה לאורך שדרות הנביאים. בסניף — הנהר והפארק
    views: [i ? viewFrom(v, H(v.wx + v.nx * 3, v.wz + v.nz * 3) + 29, { storey: 1, side: 'n' }) : { storey: 1, side: 'n', x: 1956, z: 1493, y: H(1956, 1493) + 31, yaw: 1.633 }],
    doors: [{ id: 'main', ...d, kind: 'glass', view: 'lobby', w: 5, color: '#151916', accent: '#e0b45a', canopy: '#262e35', to: { room: 'lobby', at: [0, -1.8], yaw: 0 } }],
  };
}).filter(Boolean);
