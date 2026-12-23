// זיהוי קפיצה אמיתית — לשלב stunt ולקפיצות הצד.
// 1) vehicle:airborne / vehicle:landed (vehicles האמיתי) — המקור המועדף, עם distance ו-airtime מהפיזיקה.
// 2) בלי האירועים (גיבוי של vehicles / מערכת שלא פולטת): לפי גובה הגוף מעל הקרקע (telemetry.airborne, או y מול world.heightAt).
// 3) כשבעיר אין רמפה פיזית (city.ramps() ריק/חסר) — רק הקפיצה המדומה נספרת; (city לא מציב את data/activities/stunts.json): "קפיצה מדומה" — רק במהירות המלאה (לא 85%),
//    בכיוון הרמפה (±35°) ועל הרמפה עצמה; המרחק מחושב בקליעה בליסטית מרמפה של 2.4 מ'. כשיש רמפה — רק טיסה אמיתית.
const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };

export function createJumpWatch(E) {
  let sawEvents = false;
  let air = null; // {x, z, kmh, t, src}
  let softAir = null;
  let t = 0;
  let land = null;
  let slowPass = false, wrongPass = false;
  const rampsInWorld = () => {
    const c = E.api('city');
    return !!(c && typeof c.ramps === 'function' && (c.ramps() || []).length);
  };
  function heightAir(p) {
    const V = E.api('vehicles');
    const tm = V.telemetry ? V.telemetry(p.vid) : null;
    if (tm && typeof tm.airborne === 'boolean' && typeof tm.onGround === 'boolean') return tm.airborne;
    const v = V.get(p.vid);
    if (!v || !Number.isFinite(v.y)) return false;
    const h = E.api('world').heightAt(v.x, v.z);
    return Number.isFinite(h) && v.y - h > 1.6;
  }
  return {
    // לכל אירוע של vehicles; מחזיר {distance, airtime, kmh, x0, z0} בנחיתה
    event(type, e, p) {
      if (!p.vid || e.vid !== p.vid) return null;
      // אין רמפות פיזיות בעיר: טיסה אמיתית (רכס בכביש) נספרת אם היא עומדת בתנאים, אבל קפיצונת קצרה לא מכשילה
      // (soft) ולא מבטלת את הקפיצה המדומה
      if (!rampsInWorld()) {
        if (type === 'vehicle:airborne') softAir = { x: p.x, z: p.z, kmh: p.kmh, t };
        else if (type === 'vehicle:landed' && softAir) {
          const a = softAir; softAir = null;
          return { distance: e.distance ?? Math.hypot(p.x - a.x, p.z - a.z), airtime: e.airtime ?? t - a.t, kmh: a.kmh, x0: a.x, z0: a.z, soft: true };
        }
        return null;
      }
      if (type === 'vehicle:airborne') { sawEvents = true; air = { x: p.x, z: p.z, kmh: p.kmh, t, src: 'event' }; return null; }
      if (type === 'vehicle:landed') {
        sawEvents = true;
        if (!air) return null;
        const a = air; air = null;
        return { distance: e.distance ?? Math.hypot(p.x - a.x, p.z - a.z), airtime: e.airtime ?? t - a.t, kmh: a.kmh, x0: a.x, z0: a.z };
      }
      return null;
    },
    // כל צעד; מחזיר נחיתה (כמו event) כשאין אירועים, או קפיצה מדומה מעל רמפה בלי גוף פיזי
    tick(dt, p, ramp, minSpeed) {
      t += dt;
      if (!p.vid) { air = null; return null; }
      if (!sawEvents && rampsInWorld()) {
        const up = heightAir(p);
        if (up && !air) air = { x: p.x, z: p.z, kmh: p.kmh, t, src: 'height' };
        else if (!up && air && air.src === 'height') {
          const a = air; air = null;
          if (t - a.t > 0.15) return { distance: Math.hypot(p.x - a.x, p.z - a.z), airtime: t - a.t, kmh: a.kmh, x0: a.x, z0: a.z };
        }
      }
      // ramp.real — רמפה פיזית (אי הדקל): שופטים רק את הטיסה האמיתית
      if (!ramp || air || rampsInWorld() || ramp.real) { land = null; return null; }
      const d = Math.hypot(p.x - ramp.x, p.z - ramp.z);
      const dh = Number.isFinite(ramp.heading) ? Math.abs(wrap(p.heading - ramp.heading)) : 0;
      const along = dh < 0.8 || (ramp.both && dh > Math.PI - 0.8); // both — רמפת הסיפור: משני הכיוונים
      if (d < 8 && along && p.kmh >= (minSpeed || 0) && !land) land = { t, kmh: p.kmh };
      // עבר על הרמפה בכיוון ההפוך / מהצד — פעם אחת לכל מעבר: משוב, לא שתיקה
      if (d < 8 && !along && p.kmh > 15 && !wrongPass && !land) {
        wrongPass = true;
        return { distance: 0, airtime: 0, kmh: p.kmh, x0: ramp.x, z0: ramp.z, wrong: true };
      }
      // מעבר איטי על הרמפה (CH3-F-01) — פעם אחת לכל מעבר: משוב "מהר יותר", לא שתיקה
      if (d < 8 && along && p.kmh < (minSpeed || 0) && p.kmh > 8 && !slowPass && !land) {
        slowPass = true;
        return { distance: 0, airtime: 0, kmh: p.kmh, x0: ramp.x, z0: ramp.z, slow: true };
      }
      if (d > 14) { slowPass = false; wrongPass = false; }
      // ממתינים רגע: אם הייתה טיסה אמיתית (רמפה פיזית) — היא גוברת
      if (land && t - land.t > 0.6) {
        const v = land.kmh / 3.6, k = land; land = null;
        const vy = v * Math.sin(0.3), vx = v * Math.cos(0.3); // רמפה של ~17°
        const ta = (vy + Math.sqrt(vy * vy + 2 * 9.81 * 2.4)) / 9.81;
        return { distance: Math.round(vx * ta * 10) / 10, airtime: Math.round(ta * 100) / 100, kmh: k.kmh, x0: ramp.x, z0: ramp.z, virtual: true };
      }
      return null;
    },
    reset() { air = null; land = null; },
  };
}
