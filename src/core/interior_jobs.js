// העבודות שה-Worker של הפנים יודע לבנות (r4-stall-doors). כל עבודה: שם → (args) → התוצאה (BufferGeometry ונתונים פשוטים בלבד).
// הקוד של עבודה חייב להיות "טהור": בלי document/window/canvas, בלי ctx, בלי Math.random, ובלי פונקציות בתוצאה.
// עבודה חדשה = שורה כאן. אותו קובץ משמש גם את החוט הראשי כשאין Worker (interior_worker_client.js).
export const JOBS = {
  // הקניון: כל הגאומטריה הקבועה + האור האפוי
  'mall.geo': async ({ b, poi, G }) => {
    const [{ makePlan }, { buildMall }] = await Promise.all([import('../systems/city/mall/plan.js'), import('../systems/city/mall/build.js')]);
    return buildMall(makePlan(b, poi, () => G));
  },
  // דמות: הרשתות של כל רמות הפירוט (השלד והחומרים נבנים בחוט הראשי — buildNpc(look, {lods, geos}))
  'npc.geo': async ({ look, lods }) => {
    const { buildNpcGeometry } = await import('../systems/player/npc/build.js');
    return buildNpcGeometry(look, lods);
  },
  // בעלייה (core/prebuild.js): הראש של יוסף, והנתונים של צי שדה התעופה (שדה הצבע של העטיפות והרשתות)
  'player.head': async (args) => (await import('../systems/player/head_job.js')).packHead(args),
  'airport.fleet': async () => (await import('../systems/traffic/airport/fleet_job.js')).buildFleetData(),
};
