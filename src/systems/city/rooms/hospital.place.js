// בית החולים — הכניסות מבחוץ, בצפון. הראשית מול סוף רחוב המנגו, והמיון 27 מ' מימין לה — אותו מרחק ואותו צד כמו בפנים (hospital.js: lobby ב-0, bay ב-27).
import { DOORS, hospitalOrigin } from '../../../shared/hospital_grounds.js';
import { STATICS } from '../hospital/grounds.js';
export default ({ world, building, H, edgeDoor, ctx }) => {
  const b = building('hospital'), o = hospitalOrigin(world); if (!b || !o) return null;
  ctx.on('core:ready', () => { try { const V = ctx.api('vehicles'); for (const q of STATICS) V.addStatic(q.pts, q.h, q.id, q.base); } catch (e) { ctx.warn('בית החולים: הגדר לרכבים — ' + (e && e.message)); } });
  const main = edgeDoor(b.poly, { near: { x: o.x + DOORS.main, z: o.z }, out: 2.2 }), er = edgeDoor(b.poly, { near: { x: o.x + DOORS.er, z: o.z }, out: 2.4, margin: 8 });
  for (const d of [main, er]) { const F = 1.0; d.wx += d.nx * F; d.wz += d.nz * F; } // לפני חזית הזכוכית של שער הכניסה, שבולטת מהקיר
  const c = b.poly.reduce((a, q) => [a[0] + q[0] / b.poly.length, a[1] + q[1] / b.poly.length], [0, 0]);
  return {
    id: 'hospital', name: 'בית החולים העירוני', x: c[0], z: c[1], y: H(main.x, main.z), sub: 'נכנסים…', row: ['מיון', 'אשפוז', 'בית מרקחת', 'מנחת'], icon: '✚', bg: 'radial-gradient(ellipse at 50% 40%,#2b7a86 0%,#12404c 55%,#07202a 100%)',
    hello: 'בית החולים העירוני — המודיעין מולך, המיון מימין, המעליות בקצה המסדרון',
    doors: [
      { id: 'main', ...main, camWall: true, kind: 'glass', view: 'clinic', w: 5.2, color: '#1f5f6b', label: 'בית החולים · כניסה', to: { room: 'lobby', at: [0, -1.8], yaw: 0 }, inside: { x: 0, z: -0.5 } },
      { id: 'er', ...er, camWall: true, kind: 'bay', view: 'er', w: 8, color: '#a83228', label: 'מיון · אמבולנסים', labelBg: '#c8372d', text: 'להיכנס — המיון', to: { room: 'bay', at: [27, -1.8], yaw: 0 }, inside: { x: 27, z: -0.5 }, exitText: 'לצאת אל האמבולנסים', r: 3 },
    ],
  };
};
