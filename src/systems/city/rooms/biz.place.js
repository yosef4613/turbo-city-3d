// דירות ומשרדים שאפשר לקנות — הדלתות בעיר והנוף מהחלונות. הפנים: ‎<id>.js (קובץ לכל בניין, על biz_common.js). הרשימה: biz_props.js
import { BUILDINGS, propsOf, levelOf, ownedOf } from './biz_props.js';
import { viewFrom } from './kit_view.js';

export default ({ world, H, edgeDoor, ctx }) => BUILDINGS.map((B) => {
  const b = (world.buildings || []).find((q) => q.id === B.bid); if (!b) return null;
  const d = edgeDoor(b.poly, { i: B.door, out: 2 }), v = edgeDoor(b.poly, { i: B.view }), y = H(d.x, d.z), P = propsOf(B.id), off = B.kind === 'office';
  return {
    id: B.id, name: B.name, x: d.wx, z: d.wz, y, sub: 'רגע, המעלית…', icon: off ? '🏢' : '🏠', row: P.map((p) => 'קומה ' + p.floor),
    bg: `radial-gradient(ellipse at 50% 40%,${B.color} 0%,#141c22 70%)`,
    variant: () => P.map((p) => levelOf(ctx, p.id) + (ownedOf(ctx, p.id) ? 'o' : 'x')).join(''), // אחרי שדרוג — המבנה נבנה מחדש
    views: P.map((p) => viewFrom(v, H(v.wx + v.nx * 3, v.wz + v.nz * 3) + p.y, { storey: p.storey, side: 'n', ...(p.view || {}) })),
    doors: [{ id: 'main', ...d, kind: off ? 'glass' : 'plain', view: 'lobby', w: off ? 4 : 2.4, color: B.color, accent: B.accent, label: B.name, to: { room: 'lobby', at: [0, -1.7], yaw: 0 } }],
  };
}).filter(Boolean);
