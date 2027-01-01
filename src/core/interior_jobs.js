// העבודות שה-Worker של הפנים יודע לבנות (r4-stall-doors). כל עבודה: שם → (args) → התוצאה (BufferGeometry ונתונים פשוטים בלבד).
// הקוד של עבודה חייב להיות "טהור": בלי document/window/canvas, בלי ctx, בלי Math.random, ובלי פונקציות בתוצאה.
// שימו לב: מה שהבנייה כותבת לתוך הפרמטרים שלה (התוכנית) נשאר ב-Worker — להחזיר אותו בתוצאה.
// עבודה חדשה = שורה כאן. אותו קובץ משמש גם את החוט הראשי כשאין Worker (interior_worker_client.js).
export const JOBS = {
  // סוכנות הרכב: 12 הרכבים שבאולם, ברמה המלאה, מאוחדים (city/rooms/dealer_carsgeo.js)
  'dealer.cars': async ({ list }) => (await import('../systems/city/rooms/dealer_carsgeo.js')).carsGeo(list),
  // בית הכנסת הגדול: כל הגאומטריה, האור האפוי ושכבות העיטור (OffscreenCanvas; אין — אותה עבודה בחוט הראשי)
  'synagogue.geo': async ({ hi }) => {
    const { buildAll } = await import('../systems/city/synagogue/interior/build.js');
    const g = buildAll(hi); let r = g.next(); while (!r.done) r = g.next();
    return r.value;
  },
  // מפת האור והצל של הקניון ושל חנות (city/inside/roommap_calc.js)
  'inside.map': async (d) => (await import('../systems/city/inside/roommap_calc.js')).roomMapNow(d),
  // הטרמינל: האולם וצד הנחיתה (הפריסה L — נתונים בלבד) והמפה האפויה של שני המפלסים (terminal/build.js · buildTerminalAll)
  'terminal.geo': async ({ L }) => {
    const [{ makePlan }, { makeArrivals }, { buildTerminalAll }] = await Promise.all([import('../systems/city/airport/terminal/plan.js'),
      import('../systems/city/airport/terminal/arrivals/plan.js'), import('../systems/city/airport/terminal/build.js')]);
    const P = makePlan(L);
    return buildTerminalAll(P, L, makeArrivals(P));
  },
  // האנגרי התחזוקה בשדה התעופה (city/airport/maint/hangar_in.js): 'M2' | 'M3' — אולם שלם עם המטוס; 'far' — המטוסים בדגם הפשוט
  'maint.geo': async ({ id }) => (await import('../systems/city/airport/maint/hangar_in.js')).buildNear(id),
  // אולם מיון המזוודות שבטרמינל — רק הרשת (ההתנגשויות והאור כבר ב-'terminal.geo')
  'terminal.baghall': async () => (await import('../systems/city/airport/terminal/baghall/build.js')).bagHallGeo(),
  // מגדל הרקיע: הלובי, התצפית ותא המעלית — גאומטריה, אפייה ונתונים (skytower/interior_props.js)
  'skytower.geo': async (o) => {
    const { buildFloorData, buildCabData } = await import('../systems/city/skytower/interior_props.js');
    return { lobby: buildFloorData('lobby', o), deck: buildFloorData('deck', o), cab: buildCabData() };
  },
  // חיות הספארי (safari/herds.js): הדגם הקרוב והדגם הדק של מין אחד
  'safari.kind': async ({ kind }) => {
    const [{ WILD }, { farShape }] = await Promise.all([import('../systems/animals/wild_table.js'), import('../systems/animals/kit.js')]);
    return { near: WILD[kind].make(), far: farShape(WILD[kind].make) };
  },
  // דמות: הרשתות של כל רמות הפירוט (השלד והחומרים נבנים בחוט הראשי — buildNpc(look, {lods, geos}))
  'npc.geo': async ({ look, lods }) => {
    const { buildNpcGeometry } = await import('../systems/player/npc/build.js');
    return buildNpcGeometry(look, lods);
  },
  // דמות שלמה: הרשתות ופיקסלי הפנים — בחוט הראשי נשארים רק השלד והחומר
  'npc.all': async ({ look, lods }) => (await import('../systems/player/npc/build.js')).buildNpcAll(look, lods),
  // האטלס של ערכת החדרים (OffscreenCanvas; אין — אותו ציור בחוט הראשי)
  'rooms.atlas': async () => (await import('../systems/city/rooms/kit_atlas.js')).atlasPixels(),
  // בית השכן (home/n7): קומה אחת מבפנים, אטלס הטקסטורות (פיקסלים), והרשת הקרובה מבחוץ — פענוח של קובצי data/home/n7_*.nv
  'n7.floor': async ({ text }) => (await import('../systems/home/n7/interior7.js')).floorData(text),
  'n7.tex': async ({ text }) => (await import('../systems/home/n7/interior7.js')).texData(text),
  'n7.near': async ({ text }) => {
    const [{ openPack }, { extGeometry }] = await Promise.all([import('../systems/home/n7/decode.js'), import('../systems/home/n7/exterior7.js')]);
    const P = await openPack(text);
    return { near: extGeometry(P, 'near'), glass: extGeometry(P, 'glass') };
  },
  // בית השחקן: הפנים ברמת חוץ n ורמת פנים t (hb — גובה הרצפה, own — כלי הבית שיוסף קנה, fish — קיר השיאים של הדיג)
  'house8.int': async ({ cfg, n, hb, t, own, fish, deco, mine }) => {
    const [{ computeLayout }, { buildInterior8 }] = await Promise.all([import('../systems/home/house8/layout.js'), import('../systems/home/house8/interior8.js')]);
    return buildInterior8(computeLayout(cfg, n).main, hb, t, own, fish, deco, mine);
  },
  // בית השחקן מבחוץ (קנייה, הצצה): הרשת הקרובה, ו-far — גם הרחוקה. הגובה — השטח המשותף (shared/terrain.js), כמו world.heightAt
  'house8.ext': async ({ cfg, n, Y0, far }) => {
    const [{ computeLayout }, { buildHouse8, buildHouse8Far }, { heightAt }] = await Promise.all([import('../systems/home/house8/layout.js'), import('../systems/home/house8/shell.js'), import('../shared/terrain.js')]);
    const ground = (x, z) => heightAt(cfg.origin[0] + x, cfg.origin[1] + z) - Y0;
    const layout = computeLayout(cfg, n), b = buildHouse8(layout, cfg, ground);
    return { b, f: far ? buildHouse8Far(layout, cfg, ground, b.bases) : null };
  },
  // הדגמים של "טורבו אוויר" (vehicles/air/models_shop.js): מערכים בלבד
  'air.shop': async ({ id }) => (await import('../systems/vehicles/air/models_shop.js')).shopData(id),
  // רמת הביניים של דגם רכב (vehicles/mesh_car.js); הגלגל משותף לכמה דגמים ב-Worker — נשלח עותק
  'vehicle.l1': async ({ type }) => { const s = (await import('../systems/vehicles/mesh_car.js')).buildL1(type); if (s && s.wheel) { const u = { ...s.wheel.userData }; delete u.tcAlt; s.wheel = s.wheel.clone(); s.wheel.userData = u; } return s; }, // tcAlt — מצביע לגלגל הקרוב, שמצביע חזרה: האריזה נכנסה ללולאה ובנתה בחוט הראשי
  // העוצמה של הקלטה שפוענחה (audio/voices.js)
  'audio.gain': async ({ d, rate }) => (await import('../systems/audio/lib/loudness.js')).loudnessGain({ getChannelData: () => d, sampleRate: rate }),
  // המכוניות האמיתיות שעל המובילים (port/drop.js): דגם אחד ~40 מ"ש, באמצע נסיעה ליד הנמל
  'port.deck': async ({ type }) => (await import('../systems/port/trailer_mesh.js')).deckCar(type),
  // בעלייה: מפת הנורמלים של הגלים (render/water.js)
  'water.normal': async ({ n }) => (await import('../systems/render/water_normal.js')).normalPixels(n),
  // בעלייה: מסכת המים — חוף, עומק וזרימה (render/water_mask.js)
  'water.mask': async () => (await import('../systems/render/water_mask.js')).maskPixels(),
  // בעלייה (core/prebuild.js): דגמי התפאורה של העיר — מכוניות חונות, רכבי תצוגה וריהוט רחוב
  'city.kinds': async () => (await import('../systems/city/street/kinds_job.js')).buildKinds(),
  // בעלייה (core/prebuild.js): הגאומטריה הקרובה של הרכב שהשחקן מתחיל בו (vehicles/geo_pack.js — כמו geo_worker.js)
  'vehicle.near': async ({ type }) => (await import('../systems/vehicles/geo_pack.js')).packNear(type),
  // בעלייה (core/prebuild.js): הפיקסלים של טקסטורות הקרקע
  'world.ground': async () => (await import('../systems/world/ground_pixels.js')).groundPixels(),
  // בעלייה (core/prebuild.js): הנתונים של צי שדה התעופה (שדה הצבע של העטיפות והרשתות)
  // רשת הכבישים של העיר והגאומטריה שלה (~1 שנ' מעבד) — מתחיל ב-world, כשהנתונים מוכנים, ומחכה ל-init של city
  'city.roads': async (a) => (await import('../systems/city/roads_job.js')).roadsNow(a),
  'city.roads.load': async () => { await import('../systems/city/roads_job.js'); return null; }, // הקוד מוכן עוד לפני שהנתונים הגיעו
  'airport.fleet': async () => (await import('../systems/traffic/airport/fleet_job.js')).buildFleetData(),
  // שורה גמורה (עם הלוגו) של אטלס הצי — עבודה לכל שורה, כדי לא לעכב עבודות אחרות בתור. בחוט הראשי — null (fleet_rows.js)
  'airport.row': async ({ r }) => (await import('../systems/traffic/airport/fleet_rows.js')).buildRow(r),
};
