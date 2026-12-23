// העבודות שה-Worker של הפנים יודע לבנות (r4-stall-doors). כל עבודה: שם → (args) → התוצאה (BufferGeometry ונתונים פשוטים בלבד).
// הקוד של עבודה חייב להיות "טהור": בלי document/window/canvas, בלי ctx, בלי Math.random, ובלי פונקציות בתוצאה.
// שימו לב: מה שהבנייה כותבת לתוך הפרמטרים שלה (התוכנית) נשאר ב-Worker — להחזיר אותו בתוצאה.
// עבודה חדשה = שורה כאן. אותו קובץ משמש גם את החוט הראשי כשאין Worker (interior_worker_client.js).
export const JOBS = {
  // הקניון: כל הגאומטריה הקבועה + האור האפוי
  'mall.geo': async ({ b, poi, G }) => {
    const [{ makePlan }, { buildMall }] = await Promise.all([import('../systems/city/mall/plan.js'), import('../systems/city/mall/build.js')]);
    const P = makePlan(b, poi, () => G), r = buildMall(P);
    r.counters = P.shops.map((s) => s.counter || null); // הבנייה קובעת את מקום הדלפקים בתוך התוכנית — מחזירים אותם
    return r;
  },
  // הטרמינל: האולם וצד הנחיתה (הפריסה L — נתונים בלבד) + האור האפוי של שלושתם; המדרגות — במנורות של שני המפלסים
  'terminal.geo': async ({ L }) => {
    const [{ makePlan }, { makeArrivals }, { buildTerminal, bake }, { buildArrivals }] = await Promise.all([import('../systems/city/airport/terminal/plan.js'),
      import('../systems/city/airport/terminal/arrivals/plan.js'), import('../systems/city/airport/terminal/build.js'), import('../systems/city/airport/terminal/arrivals/build.js')]);
    const P = makePlan(L), A = makeArrivals(P);
    const G = buildTerminal(P, L, [A.wells.A, A.wells.B]), AR = buildArrivals(P, A);
    bake(AR.lower, AR.lamps, A.Y + 4.5);
    bake(AR.esc, G.lamps.concat(AR.lamps), 6);
    return { G, AR };
  },
  // דמות: הרשתות של כל רמות הפירוט (השלד והחומרים נבנים בחוט הראשי — buildNpc(look, {lods, geos}))
  'npc.geo': async ({ look, lods }) => {
    const { buildNpcGeometry } = await import('../systems/player/npc/build.js');
    return buildNpcGeometry(look, lods);
  },
};
