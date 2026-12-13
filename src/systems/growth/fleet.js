// הצי של צוות טורבו ברחובות (growth): 2/3/5 רכבים בצבעי טורבו לפי השלב — גרר, אמבולנס, מונית, משאית משלוח.
// נוסעים בתנועה הרגילה דרך traffic.spawnAi (נהג AI, התנהגות cruise) — בלי לגעת בקוד של התנועה.
// נוצרים על נתיב 140–320 מ' מהשחקן, מאחוריו (מחוץ לשדה הראייה), ונעלמים כשהם מתרחקים מעבר ל-650 מ'. בזמן משימה — לא נוצרים חדשים.
const TYPES = ['tow', 'ambulance', 'taxi', 'truck', 'tow'];
const TURBO = 0xF5B700;
const FAR = 650, MIN_R = 140, MAX_R = 320;

export function createFleet(ctx) {
  const cars = []; // {vid, type}
  let want = 0, cool = 0, spawned = 0, failed = 0;
  const A = (id) => { try { return ctx.api(id); } catch (e) { return null; } };
  const tmp = {};

  function playerPose() {
    const P = A('player');
    const p = P && P.position ? P.position() : null;
    return p && Number.isFinite(p.x) ? p : null;
  }
  function trySpawn(p) {
    const T = A('traffic'), W = A('world');
    if (!T || typeof T.spawnAi !== 'function' || !W || !W.nearestRoad) return false;
    const h = Number.isFinite(p.heading) ? p.heading : 0;
    for (let k = 0; k < 6; k++) {
      // מאחורי השחקן, בזווית אקראית של ±70°
      const a = h + Math.PI + (Math.random() - 0.5) * 2.4;
      const r = MIN_R + Math.random() * (MAX_R - MIN_R);
      const x = p.x + Math.sin(a) * r, z = p.z - Math.cos(a) * r;
      const road = W.nearestRoad(x, z, 40);
      if (!road || road.bridge || road.cls === 'highway' && Math.random() < 0.5) continue;
      const type = TYPES[cars.length % TYPES.length];
      const vid = T.spawnAi(type, { x: road.x, z: road.z, heading: road.heading }, { behavior: 'cruise', color: TURBO });
      if (vid) { cars.push({ vid, type }); spawned++; return true; }
    }
    failed++;
    return false;
  }
  function drop(i) {
    const c = cars[i];
    cars.splice(i, 1);
    try { const T = A('traffic'); if (T && T.release) T.release(c.vid); } catch (e) { /* */ }
    try { const V = A('vehicles'); if (V && V.get(c.vid) && V.get(c.vid).driver !== 'player') V.despawn(c.vid); } catch (e) { /* */ }
  }

  return {
    setCount(n) { want = Math.max(0, Math.min(5, n | 0)); while (cars.length > want) drop(cars.length - 1); },
    update(dt, tick) {
      if (tick % 30 !== 0) return;
      const p = playerPose();
      if (!p) return;
      const V = A('vehicles');
      for (let i = cars.length - 1; i >= 0; i--) {
        const v = V && (V.getInto ? V.getInto(cars[i].vid, tmp) : V.get(cars[i].vid));
        if (!v) { cars.splice(i, 1); continue; }
        if (v.driver === 'player') { cars.splice(i, 1); continue; } // השחקן לקח רכב מהצי — שלו
        if (Math.hypot(v.x - p.x, v.z - p.z) > FAR) drop(i);
      }
      if (cool > 0) { cool--; return; }
      const M = A('missions');
      // איכות נמוכה (שער הביצועים): עד 3 רכבי צי — כל רכב AI הוא עוד פיזיקה ונהג וירטואלי
      const R = A('render'), cap = R && R.quality && R.quality() === 'low' ? Math.min(3, want) : want;
      while (cars.length > cap) drop(cars.length - 1);
      if (cars.length < cap && !(M && M.active && M.active())) { trySpawn(p); cool = 3; }
    },
    info: () => ({ want, count: cars.length, spawned, failed, vids: cars.map((c) => c.vid), types: cars.map((c) => c.type) }),
    dispose() { while (cars.length) drop(cars.length - 1); },
  };
}
