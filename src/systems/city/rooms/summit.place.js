// קפה הפסגה — מגדל תצפית ליד התחנה העליונה של הרכבל (מותג cable: "התחנה העליונה של הרכבל וקפה הפסגה"). מבחוץ: summit_exterior.js, מבפנים: summit.js.
// הנוף מהחלונות אמיתי: kit_view.js מצלם את העיר מהגובה של בית הקפה. המקומות שסומנו במשקפת חוזרים למפה אחרי טעינה.
import * as THREE from 'three';
import { summitSite, buildSummit, CAFE } from './summit_exterior.js';
import { markPlaces } from './summit_plan.js';

export default ({ world, env, ctx }) => {
  const S = summitSite(world); S.THREE = THREE; buildSummit(env, S);
  const logo = (g, x, y, w, h) => !!(env.brands && env.brands.drawBrand && env.brands.drawBrand(g, 'cable', 'logo', x, y, w, h, 'contain'));
  const rooms = () => { try { return ctx.api('city').rooms(); } catch { return null; } };
  const remark = () => setTimeout(() => { const R = rooms(), m = R && R.mem('summit'); if (m) markPlaces(ctx, world, m.marks || []); }, 0);
  ctx.on('core:loaded', remark);
  let back = 0; const cabins = (on) => { try { ctx.api('city').cablecar().hide(!on); } catch { /* */ } };
  return {
    id: 'summit', name: 'קפה הפסגה', logo, site: S, x: S.door.wx, z: S.door.wz, y: S.floor, icon: '☕', row: ['הרכבל', 'האח', 'המאפים', 'הנוף'], sub: 'עוד רגע רואים את כל העיר…', hello: 'קפה הפסגה. המעלית עולה אל בית הקפה — ואל הנוף.',
    bg: 'radial-gradient(ellipse at 50% 40%,#0b6a64 0%,#063a38 60%,#041b1c 100%)', cafeY: CAFE, viewYaw: S.yaw + 0.12,
    // הקרונות האמיתיים נעים מול החלון (summit.js), ולכן לא נכנסים לצילום הנוף הקפוא
    get views() { cabins(false); clearTimeout(back); back = setTimeout(() => cabins(true), 5000); return [{ storey: 1, side: 'n', x: S.eye.x, y: S.eye.y, z: S.eye.z, yaw: S.yaw + 0.12, pitch: -0.14 }]; }, cabins,
    doors: [{ id: 'main', ...S.door, sill: 0.9, kind: 'glass', view: 'lobby', w: 3.4, color: '#04514e', accent: '#f2d28e', label: 'קפה הפסגה', to: { room: 'hall', at: [0, -1.8], yaw: 0 } }],
  };
};
