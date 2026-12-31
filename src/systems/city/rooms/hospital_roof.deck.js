// גג בית החולים (r9-hospital): המעלית שבפנים מגיעה לכאן, והמעלית שכאן חוזרת פנימה. המנחת, שביל, גינת גג, ומרפסת תצפית על מרכז העיר.
// הציור — city/hospital/roof.js (חלק מהבניין, נראה גם מהאוויר). המידות — city/hospital/layout.js.
import { hospitalLayout } from '../hospital/layout.js';
import { buildHospitalRoof, roofItems, roofScopes } from '../hospital/roof.js';

const LIFT_IN = { at: [-25.6, -14], yaw: Math.PI / 2, door: 'main', keep: false }; // מבואת המעליות בפנים (rooms/hospital.js · LIFT). keep: false — הגוף עובר לדלת הראשית; אחרת הוא נופל מהגג אל תוך הבניין, נדחף הצידה, והפנים נסגרים
export default ({ world, env, ctx }) => {
  const L = hospitalLayout(world, env.H); if (!L) return null;
  const { roof: r, pad: p, lift: l } = L, Y = r.y, scopes = roofScopes(L, world), M = 0.5, door = l.x - l.w / 2;
  const taken = () => { try { return !!ctx.api('vehicles').air.occupant('hospital'); } catch { return false; } };
  const TOP = { bed: 1.2, tub: 2, bench: 0.9, lift: 3.6 };
  return {
    id: 'hospital_roof', name: 'גג בית החולים', L,
    ground: (x, z) => (x > r.x0 + M && x < r.x1 - M && z > r.z0 + M && z < r.z1 - M ? Y : null),
    boxes: roofItems(L).map(([kind, x, z, w, d]) => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, top: Y + TOP[kind] }))
      .concat(scopes.map((s) => ({ minX: s.x - 0.2, maxX: s.x + 0.2, minZ: s.z - 0.2, maxZ: s.z + 0.2, top: Y + 1.4 }))),
    spots: { main: { x: door - 1.6, z: l.z, heading: -Math.PI / 2 }, view: { x: r.x0 + 2.4, z: p.z + 2, heading: -Math.PI / 2 - 0.5 } },
    actions: [
      { id: 'down', x: door - 0.9, z: l.z, r: 2, text: 'מעלית — לרדת', run: (D) => D.menu('המעלית · עכשיו בגג', [
        { label: 'קומת כניסה — מודיעין, מיון, בית מרקחת', run: () => { D.room('hospital', { room: 'lifts', storey: 0, ...LIFT_IN }); } },
        { label: 'קומה 1 — אשפוז וילדים', run: () => { D.room('hospital', { room: 'lifts1', storey: 1, ...LIFT_IN }); } },
        { label: 'קומה 2 — קפיטריה, הדמיה, מרפאת ילדים', run: () => { D.room('hospital', { room: 'lifts2', storey: 2, ...LIFT_IN }); } }]) },
      ...scopes.map((s) => ({ id: 'scope-' + s.id, x: s.x + 0.9, z: s.z, r: 1.4, text: 'משקפת — ' + s.name, sub: s.d < 950 ? `${Math.round(s.d / 10) * 10} מ'` : `${(s.d / 1000).toFixed(1)} ק"מ`, run: (D) => D.scope({ x: s.x + Math.sin(s.a) * 0.7, y: Y + 1.6, z: s.z - Math.cos(s.a) * 0.7, yaw: s.a, pitch: s.pitch }) })),
    ],
    build(g) { buildHospitalRoof(g, L, scopes, true); },
    open(D) { if (!taken()) D.toast('הגג: המנחת לפניך, ומעבר לו מרפסת התצפית על העיר'); },
  };
};
