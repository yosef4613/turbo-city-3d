// "טורבו אוויר" — אולם המכירה בשדה התעופה (r5-air-shop). שתי דלתות: מהעיר (צפון) ומהרחבה (דרום). המבנה מבחוץ: city/airport/aircenter.js · הפנים: airhall.js
import { AIR } from '../../../shared/air_plan.js';
export default ({ H, ctx }) => {
  const door = (id, p, nz, label, at, yaw, w) => ({ id, wx: p.x, wz: p.z, nx: 0, nz, x: p.x, z: p.z + nz * 1.6, heading: nz < 0 ? Math.PI : 0, kind: 'glass', view: 'showroom', w, depth: 2.4, color: '#12293A', accent: '#F5B700', label, y: AIR.G + 0.12, to: { room: 'hall', at, yaw } });
  void H;
  return {
    id: 'airhall', name: 'טורבו אוויר', x: AIR.doorN.x, z: AIR.doorN.z, y: AIR.G, row: ['מסוקים', 'מטוסים', 'בית ספר', 'האנגר'], icon: '✈', bg: 'radial-gradient(ellipse at 50% 40%,#2f6f95 0%,#12293a 55%,#081119 100%)',
    air: () => ctx.api('air'),
    hello: 'ברוכים הבאים לטורבו אוויר. ניגשים לכל כלי ורואים אותו מקרוב. בקטלוג של נתן יש עוד: מטוס ים, מטוס מנהלים, מסוק חדש וסילון ענק. הכיתה של אורי מימין.',
    doors: [door('north', AIR.doorN, -1, 'טורבו אוויר', [0, -1.9], 0, 5.6), door('south', AIR.doorS, 1, 'טורבו אוויר', [0, -42.1], Math.PI, 5)],
  };
};
