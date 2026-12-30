/* ===== src/systems/audio/ambience.js — הקול של העיר: לפי הרובע, השעה ומזג האוויר (סבב 2) =====
   לולאות (בתת־הערוץ env של המערבל, בלי מרחב — "חדר" סביב המאזין): גלים (לפי כמה מים יש סביב — 16 דגימות של world.isWater),
   רוח (גבעות, האי והחוף; חזקה בסערה), גשם, צרצרים (לילה בפרברים, בשדות ובגבעות), זמזום תנועה (מרכז העסקים והעיר העתיקה; ביום יותר),
   (בלי קהל — קריית התערוכות, r3-skytower). צלילים בודדים במרחב: ציפורים ביום (פארקים, גבעות, פרברים, שדות), שחפים ליד המים, רעם בסערה (עם הד),
   צופר אונייה בנמל ובמרינה, מטוס ממריא ליד שדה התעופה. בתוך רכב — הכול שקט יותר (תא נוסעים).
   עדכון: פעמיים בשנייה; הדגימות של המים — פעם בשנייה. ===== */

const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const R = Math.random, rr = (a, b) => a + R() * (b - a);
const WIND = { hills: 0.4, island: 0.38, marina: 0.28, port_airport: 0.28, rural: 0.3, sports: 0.16, suburbs: 0.14, downtown: 0.12, oldtown: 0.1 };
const TRAFFIC = { downtown: 0.6, oldtown: 0.42, suburbs: 0.28, sports: 0.3, port_airport: 0.34, marina: 0.24, hills: 0.1, island: 0.05, rural: 0.06 };
const CRICKETS = { suburbs: 0.5, rural: 0.7, hills: 0.65, island: 0.5, oldtown: 0.18, marina: 0.15, sports: 0.2 };
const BIRDS = { hills: 1, rural: 1, suburbs: 0.7, island: 0.8, oldtown: 0.35, marina: 0.3, sports: 0.4, downtown: 0.15, port_airport: 0.2 };

export function createAmbience(S) {
  const st = { district: 'suburbs', water: 0, nearWater: 0, waterT: -99, distT: -99, next: { chirp: 0, gull: 0, thunder: 0, far: 0, ship: 0, jet: 0 }, levels: {} };

  /** env: { now, lis {x,y,z}, tod, weather, inCar, W (world api), duck (0..1) } */
  function tick(env) {
    const { now, lis, W } = env;
    if (W && now - st.distT > 1) {
      st.distT = now;
      try { const d = W.district && W.district(lis.x, lis.z); if (d && d.id) st.district = d.id; } catch (e) { /* בגיבוי */ }
    }
    if (W && W.isWater && now - st.waterT > 1) {
      st.waterT = now; let n = 0, near = 0;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, cx = Math.cos(a), sz = Math.sin(a);
        if (W.isWater(lis.x + cx * 40, lis.z + sz * 40)) { n++; near++; }
        if (W.isWater(lis.x + cx * 130, lis.z + sz * 130)) n++;
      }
      st.water = n / 16; st.nearWater = near / 8;
    }
    const d = st.district, tod = env.tod, w = env.weather || 'clear';
    const night = tod < 5.5 || tod > 20.5, dusk = (tod > 18.5 && tod <= 20.5) || (tod >= 5.5 && tod < 7);
    const day = !night;
    const cabin = env.inCar ? 0.5 : 1, rain = w === 'rain' ? 0.75 : w === 'storm' ? 1 : 0, storm = w === 'storm';
    const lv = {
      waves: Math.pow(st.water, 0.7) * (storm ? 1.25 : 0.85),
      wind: (WIND[d] || 0.15) * (env.inCar ? 0.6 : 1) + (storm ? 0.55 : w === 'cloudy' ? 0.06 : 0) + (lis.y > 60 ? 0.15 : 0),
      rain: rain * (env.inCar ? 0.75 : 1),
      crickets: night && rain < 0.5 ? (CRICKETS[d] || 0.1) : dusk ? (CRICKETS[d] || 0.1) * 0.35 : 0,
      traffic: (TRAFFIC[d] || 0.15) * (night ? 0.4 : dusk ? 0.8 : 1),
      crowd: 0, // (r3-skytower) בלי קהל: קריית הספורט היא עכשיו קריית התערוכות
    };
    for (const k in lv) {
      const g = cl(lv[k] * cabin * (env.duck == null ? 1 : env.duck), 0, 1.3); st.levels[k] = +g.toFixed(2);
      if (g < 0.01) continue;
      const p = k === 'waves' ? { size: cl(0.3 + st.water * 0.9), v: 1 } : k === 'wind' ? { gust: storm ? 1 : 0.2, v: 1 } : k === 'traffic' ? { br: night ? 0.3 : 0.7, v: 1 } : k === 'crowd' ? { ex: 0.2, v: 1 } : { v: 1 };
      S.loop('amb:' + k, k, p, { g, sub: 'env', prio: 1 });
    }
    // צלילים בודדים במרחב
    const N = st.next, around = (r0, r1, h) => { const a = R() * Math.PI * 2, r = rr(r0, r1); return { x: lis.x + Math.cos(a) * r, y: lis.y + h, z: lis.z + Math.sin(a) * r }; };
    const birds = BIRDS[d] || 0.2;
    if (day && !dusk && rain < 0.5 && now > N.chirp) { N.chirp = now + rr(2.5, 8) / Math.max(0.2, birds); if (R() < birds) S.play('chirp', { v: 0.55 * cabin }, { pos: around(10, 40, 6), ref: 12, max: 70, sub: 'env', prio: 1 }); }
    if (day && st.water > 0.12 && now > N.gull) { N.gull = now + rr(5, 14); S.play('gull', { v: 0.6 * cabin }, { pos: around(20, 60, 18), ref: 18, max: 120, sub: 'env', prio: 1 }); }
    // גשם רגיל: רעם רחוק ועמום (הברק הרחוק — render/weather.js far)
    if (w === 'rain' && now > N.far) { if (N.far > 0) S.play('thunder', { v: 0.28 * cabin }, { sub: 'env', prio: 2, echo: 0.6 }); N.far = now + rr(22, 55); }
    if (storm && now > N.thunder) { if (N.thunder > 0) S.play('thunder', { v: 0.9 }, { sub: 'env', prio: 3, echo: 0.4 }); N.thunder = now + rr(14, 40); }
    if ((d === 'port_airport' || d === 'marina') && st.water > 0.2 && now > N.ship) { if (N.ship > 0) S.play(d === 'marina' ? 'boatHorn' : 'shipHorn', { v: 0.8 }, { pos: around(250, 420, 10), ref: 150, max: 900, sub: 'env', prio: 2, echo: 0.45 }); N.ship = now + rr(70, 160); }
    if (d === 'port_airport' && now > N.jet) { if (N.jet > 0) S.play('takeoff', { v: 0.7, d: 9 }, { pos: around(400, 700, 120), ref: 300, max: 1400, sub: 'env', prio: 2 }); N.jet = now + rr(100, 220); }
  }
  return { tick, state: () => ({ district: st.district, water: +st.water.toFixed(2), levels: { ...st.levels } }) };
}
