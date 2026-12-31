// הלובי של המגדלים, בנייני המשרדים ובנייני הדירות (r8-lobbies): כל דלת כניסה שנראית כאילו נכנסים בה — נכנסים בה.
// הדלתות: env.doorways (buildings.js · entrancePose — אותה דלת שמצוירת בחזית). הפנים משותפים: lobby.js, שלושה סוגים וארבע גרסאות.
// light — מקום קל (index.js): לא נבנה מראש מרחוק, זיכרון אחד לכולם, ונופל אם יש לידו חנות או מבנה גדול.
import { floorsOf, upPlace } from './upstairs.js';
import { roofPlan } from './roofs.js';
const NAME = { bank: 'בנק המפרץ — סניף המגדל', office: 'לובי המשרדים', stairs: 'בניין מגורים' };
const ROW = { bank: ['כספומט', 'דלפק', 'טרקלין'], office: ['קבלה', 'שלט הקומות', 'מעליות'], stairs: ['תיבות דואר', 'לוח הוועד', 'מדרגות'] };
export default ({ env, world, H }) => {
  let hs = null; const height = (bid) => (hs ||= new Map((world.buildings || []).map((b) => [b.id, b.h || 0]))).get(bid) || 0;
  const near = (d) => (env.signs || []).some((s) => { const x = (s.a[0] + s.c[0]) / 2 - d.x, z = (s.a[1] + s.c[1]) / 2 - d.z; return x * x + z * z < 196; });
  return (env.doorways || []).filter((d) => !near(d)).map((d) => { let F, P; const pl = {
    id: 'lobby_' + d.bid, file: 'lobby', memId: 'lobby', light: true, secret: true, type: d.kind, look: d.bid % 4, bid: d.bid,
    name: NAME[d.kind], x: d.x, z: d.z, y: d.y, row: ROW[d.kind], icon: d.kind === 'bank' ? '₪' : d.kind === 'office' ? '🏢' : '🏠',
    doors: [{ id: 'main', wx: d.x, wz: d.z, nx: d.nx, nz: d.nz, x: d.x + d.nx * 2, z: d.z + d.nz * 2, heading: (Math.atan2(-d.nx, d.nz) + Math.PI * 2) % (Math.PI * 2), y: d.y, bare: true, w: d.w, halfW: d.w / 2, leafH: Math.min(2.6, d.h - 0.05), leafO: 0.1, sill: 0.8 + d.deep,
      to: { room: 'lobby', at: [0, -1.8], yaw: 0 } }],
    // הקומות והגג — מחושבים רק כשנכנסים ללובי
    floors: () => (F ||= floorsOf(d.bid, height(d.bid), d.kind)), roof: () => (P === undefined ? (P = d.kind === 'bank' ? null : roofPlan(d, world, H)) : P),
    up: (id) => { const f = pl.floors().find((q) => q.id === id); return f ? upPlace(pl, f, { world, H }) : null; },
  }; return pl; });
};
