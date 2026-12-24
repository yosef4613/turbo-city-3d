// אוטובוסי טורבו — מטה חברת האוטובוסים, בקומת הקרקע של המגדל (r5-biz-inside). הנכס: co_bus ב-economy/assets.js. הפנים: busco.js
import { levelOf, ownedOf } from './biz_props.js';
export default ({ world, H, edgeDoor, ctx }) => {
  const b = (world.buildings || []).find((q) => q.id === 298); if (!b) return null;
  const d = edgeDoor(b.poly, { near: { x: 2002.67, z: 1139.55 }, out: 2 });
  return {
    id: 'busco', name: 'אוטובוסי טורבו', x: d.wx, z: d.wz, y: H(d.x, d.z), row: ['קו 1', 'קו 2', 'קו 3', 'המוסך'], icon: '🚌', hello: 'אוטובוסי טורבו: כל העיר בקו אחד. או בשלושה.',
    bg: 'radial-gradient(ellipse at 50% 40%,#8a6a10 0%,#2a2208 60%,#0f0d06 100%)', variant: () => levelOf(ctx, 'co_bus') + (ownedOf(ctx, 'co_bus') ? 'o' : 'x'),
    doors: [{ id: 'main', ...d, kind: 'glass', view: 'lobby', w: 4, color: '#17181c', accent: '#f5b700', label: 'אוטובוסי טורבו', to: { room: 'hall', at: [0, -1.8], yaw: 0 } }],
  };
};
