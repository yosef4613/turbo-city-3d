// משטרה — סירות: מ-★2, כשהשחקן בסירה. סירת מנוע רגילה (vehicles, אותה פיזיקה) בצבע לבן עם "משטרה" ופס אורות (fx.js).
// הנהג: ישר אל היעד כשהמים פתוחים; אחרת "מניפה" — הכיוון שבו הכי הרבה מים פתוחים והכי קרוב לכיוון היעד (גדות, רציפים, אי).
// הוגנות: עד הפגישה הראשונה היא מהירה מהשחקן (אחרת אף פעם לא היינו נפגשים), ואחריה — מעט איטית מסירת מנוע: אפשר לברוח.
import { clamp, lerp, wrapAngle, headingOf } from '../../core/util.js';

const LOOK = 70, STEP = 7; // כמה מטרים קדימה בודקים מים, וכל כמה
const FAN = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.9, -1.9, 2.5, -2.5, 3.14];

export function createBoats({ cfg, A }) {
  // מים שסירה שטה בהם: עמוקים מספיק, ולא רציף (מתחת לגשר — מותר)
  function deep(x, z) {
    const W = A('world');
    return W.isWater(x, z) && W.heightAt(x, z) < -0.9 && !(W.deckAt && W.deckAt(x, z) != null);
  }
  // כמה מטרים פתוחים מהנקודה בכיוון h (עד max), ברוחב של סירה
  function free(x, z, h, max) {
    const fx = Math.sin(h), fz = -Math.cos(h), sx = -fz * 2.2, sz = fx * 2.2;
    for (let d = STEP; d <= max; d += STEP) {
      const px = x + fx * d, pz = z + fz * d;
      if (!deep(px + sx, pz + sz) || !deep(px - sx, pz - sz)) return d - STEP;
    }
    return max;
  }

  // מקום לסירה חדשה: ahead — מלפנים (רחוק, או מאחורי עיקול), אחרת מאחורי השחקן. לא מול העיניים, ובמים פתוחים
  function findSpawn(P, { ahead, rng, sees, gap }) {
    let best = null, bs = Infinity;
    const a0 = rng.next() * 0.13;
    for (const r of ahead ? cfg.ahead : cfg.behind) for (let i = 0; i < 48; i++) {
      const a = a0 + (i / 48) * Math.PI * 2, x = P.x + Math.sin(a) * r, z = P.z - Math.cos(a) * r;
      if (x < 30 || z < 30 || x > 3970 || z > 3970 || !deep(x, z)) continue;
      const off = Math.abs(wrapAngle(a - P.heading));
      if (ahead ? off > 1.2 : off < 1.9) continue;
      if (sees(P, x, z) || gap(x, z)) continue;
      let ok = true;
      for (let k = 0; k < 6 && ok; k++) ok = deep(x + Math.sin(k * 1.047) * 9, z - Math.cos(k * 1.047) * 9);
      if (!ok) continue;
      const h = headingOf(P.x - x, P.z - z), f = free(x, z, h, 140);
      const s = (140 - f) + (ahead ? off * 60 : (Math.PI - off) * 30) + Math.abs(r - 200) * 0.05;
      if (s < bs) { bs = s; best = { x, z, heading: h, d: r }; }
    }
    return best;
  }

  // היעד: {x, z, vF, close}. informed — יודעים איפה השחקן
  const _g = { x: 0, z: 0, follow: false };
  function goal(u, P, informed, search, lastSeen, rng, t) {
    const g = _g;
    g.follow = false;
    if (u.role === 'leave') {
      const h = headingOf(u.cur.x - P.x, u.cur.z - P.z);
      g.x = u.cur.x + Math.sin(h) * 300; g.z = u.cur.z - Math.cos(h) * 300;
    } else if (informed) {
      // אל המקום שבו הוא יהיה, וקצת לצד (שתי סירות — אחת מכל צד, לא זו על זו)
      const d = Math.hypot(u.cur.x - P.x, u.cur.z - P.z), T = clamp(d / 22, 0, 3) * (d < 90 ? 0.8 : 1);
      const side = (u.seq & 1 ? 1 : -1) * clamp(d * 0.2, 4.5, 8);
      g.x = P.x + Math.sin(P.heading) * P.speed * T + Math.cos(P.heading) * side;
      g.z = P.z - Math.cos(P.heading) * P.speed * T + Math.sin(P.heading) * side;
      g.follow = true;
    } else if (search) {
      if (!u.searchPt || Math.hypot(u.searchPt.x - u.cur.x, u.searchPt.z - u.cur.z) < 25 || t - u.searchT > 20 || u.searchFor !== search) {
        let x = search.x, z = search.z;
        if (u.searchFor !== search && lastSeen) {
          const lead = clamp(Math.abs(lastSeen.speed) * 3, 0, search.r * 0.6);
          x = lastSeen.x + Math.sin(lastSeen.heading) * lead; z = lastSeen.z - Math.cos(lastSeen.heading) * lead;
        } else for (let k = 0; k < 8; k++) {
          const a = rng.range(0, Math.PI * 2), r = Math.sqrt(rng.next()) * search.r;
          x = search.x + Math.cos(a) * r; z = search.z + Math.sin(a) * r;
          if (deep(x, z)) break;
        }
        u.searchPt = { x, z }; u.searchT = t; u.searchFor = search;
      }
      g.x = u.searchPt.x; g.z = u.searchPt.z;
    } else { g.x = u.cur.x; g.z = u.cur.z; }
    return g;
  }

  const _c = { throttle: 0, brake: 0, steer: 0, handbrake: 0, boost: 0, reverse: 0 };
  // הבקרות לצעד הזה. o: {P, plen — אורך הסירה של השחקן, others — הניידות, tick, dt, t}
  function drive(u, v, g, o) {
    const { P, dt, tick } = o, c = _c, b = u.nav || (u.nav = { h: v.heading, free: LOOK, f0: LOOK, side: 0, stuckT: 0, revT: 0, met: false, moveT: o.t, mx: v.x, mz: v.z });
    c.throttle = c.brake = c.steer = c.handbrake = c.boost = c.reverse = 0;
    const gx = g.x - v.x, gz = g.z - v.z, gd = Math.hypot(gx, gz), d = Math.hypot(P.x - v.x, P.z - v.z);
    if (d < cfg.met) b.met = true;
    // הכיוון: 5 פעמים בשנייה
    if ((tick + u.seq * 5) % 12 === 0) {
      const hd = headingOf(gx, gz), need = Math.min(LOOK, gd);
      let best = -Infinity;
      for (let i = 0; i < FAN.length; i++) {
        const h = hd + FAN[i], f = free(v.x, v.z, h, need < STEP ? STEP : i ? LOOK : need);
        if (!i) b.f0 = f >= need - STEP ? LOOK : f; // כמה מים פתוחים ישר אל היעד
        if (!i && f >= need - STEP) { b.h = h; b.free = LOOK; break; }
        const s = 1.6 * Math.min(1, f / LOOK) + Math.cos(FAN[i]) + 0.5 * Math.cos(h - b.h);
        if (s > best) { best = s; b.nh = h; b.nf = f; }
      }
      if (best > -Infinity) { b.h = b.nh; b.free = b.nf; }
    }
    const ang = wrapAngle((gd < 12 && g.follow ? headingOf(gx, gz) : b.h) - v.heading), sp = v.speed;
    // המהירות
    const pS = Math.abs(P.speed), gap = (o.plen + u.spec.len) / 2 + 1.6;
    let vT = u.role === 'leave' ? 12 : 13;
    if (g.follow) {
      const vCap = u.spec.vmax * (b.met ? cfg.vmax : cfg.vmaxFar);
      vT = Math.min(vCap, Math.max(9, pS + lerp(0.8, 10, clamp((d - 22) / 90, 0, 1))));
      c.boost = !b.met && d > 70 && Math.abs(ang) < 0.3 ? 1 : 0;
      // השחקן עוצר — נעמדים לידו
      if (pS < 3 && d < 45) vT = Math.min(vT, clamp((d - gap) * 0.35, 0, 8));
    }
    if (b.free < 45) vT = Math.min(vT, Math.max(3.5, b.free * 0.28));
    if (Math.abs(ang) > 0.8) vT = Math.min(vT, 9);
    // סירה אחרת של המשטרה קרובה — זזים הצידה
    let st = clamp(ang * 1.7 - wrapAngle(u.cur.h - u.prev.h) / dt * 0.55, -1, 1);
    for (const q of o.others) {
      if (q === u || !q.boat) continue;
      const dx = q.cur.x - v.x, dz = q.cur.z - v.z;
      if (dx * dx + dz * dz < 144) st = clamp(st - Math.sign(dx * Math.cos(v.heading) + dz * Math.sin(v.heading) || 1) * 0.5, -1, 1);
    }
    // לא נכנסים בשחקן: בלימה לפי מהירות ההתקרבות
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), along = (P.x - v.x) * fx + (P.z - v.z) * fz;
    const closing = sp - P.speed * Math.cos(P.heading - v.heading);
    if (along > 0 && d < 40 && closing > 1 && Math.abs((P.x - v.x) * -fz + (P.z - v.z) * fx) < 5 && d - gap < closing * 1.6 + (closing * closing) / 5) vT = Math.min(vT, Math.max(0, sp - closing));
    // עלתה על שרטון / נתקעה ברציף — אחורה
    if (b.revT > 0) { b.revT -= dt; c.reverse = 1; c.throttle = sp > -3 ? 0.7 : 0; c.steer = b.side; return c; }
    // השחקן עומד על החוף / ברציף ואין מים עד אליו — מחכים מולו, לא עולים על החול
    if (g.follow && pS < 3 && d < cfg.reach && b.f0 < 14) vT = 0;
    const dv = vT - sp;
    if (vT < 0.6) { if (sp > 0.4) c.brake = clamp(sp * 0.5, 0.2, 1); else if (sp < -0.6) c.throttle = 0.3; } else if (dv > 0) c.throttle = clamp(0.2 + dv * 0.35, 0, 1);
    else if (dv < -0.8) c.brake = clamp(-dv * 0.3, 0, 1);
    c.steer = st;
    b.stuckT = c.throttle > 0.35 && Math.abs(sp) < 0.8 ? b.stuckT + dt : 0;
    if (b.stuckT > 1.6) { b.stuckT = 0; b.revT = 2.2; b.side = -Math.sign(ang) || 1; }
    return c;
  }

  return { deep, findSpawn, goal, drive };
}
