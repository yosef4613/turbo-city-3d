// משטרה — דוקרנים (רק ב-★5): רצועה לרוחב הכביש, לפני השחקן לאורך הדרך שבה הוא נוסע, עם מעבר פתוח בצד אחד ליד המדרכה.
// הוגנות: מונחת רק במקום שהשחקן לא רואה ורחוק מספיק להגיב (config.spikes.ahead), מסומנת בקונוסים מהבהבים (fx.js), על המפה,
// ובהודעה מאיזה צד לעקוף. דריכה: vehicles.setFlat — פחות אחיזה ומהירות, עד תיקון / גרירה (R). אחת בכל פעם, ולא למי שכבר מפונצ'ר.
import { clamp, lerp } from '../../core/util.js';

export function createSpikes({ cfg, A, playerSees, findAhead, emit }) {
  let cur = null; // הרצועה על הכביש
  let lastT = -99, n = 0;
  let px = 0, pz = 0, pOk = false; // מיקום השחקן בצעד הקודם
  const counts = { placed: 0, hits: 0, passed: 0 };

  // מנסים להניח. blocked(x,z) — מחסום קרוב מדי (לא שני מכשולים ברצף). true — הונחה
  function place(P, t, blocked) {
    const s = findAhead(P, cfg.ahead);
    if (!s || blocked(s.x, s.z) || A('world').raycastGround(s.x, s.z) - A('world').heightAt(s.x, s.z) > 0.6) return false; // לא על גשר (צר, מעקות)
    const gapSide = n % 2 ? 1 : -1; // ימין / שמאל בכיוון הנסיעה, לסירוגין
    const half = s.W / 2, gap = clamp(s.W * cfg.gapShare, cfg.gapMin, cfg.gapMax);
    const a = -gapSide * half, b = gapSide * (half - gap);
    const u0 = Math.min(a, b), u1 = Math.max(a, b);
    const rx = Math.cos(s.h), rz = Math.sin(s.h);
    n++;
    // לציור: קטעים של כמטר, כל אחד בגובה הכביש שלו, וקונוסים באלכסון לפני הרצועה — מובילים אל המעבר
    const W = A('world'), L = u1 - u0, k = Math.max(1, Math.round(L)), segs = [], cones = [];
    const at = (u, d) => { const x = s.x + rx * u + Math.sin(s.h) * d, z = s.z + rz * u - Math.cos(s.h) * d; return { x, y: W.raycastGround(x, z) || 0, z, down: false, a: 0 }; };
    for (let i = 0; i < k; i++) segs.push(at(u0 + (L * (i + 0.5)) / k, 0));
    for (let i = 0; i < 6; i++) cones.push(at(lerp(a, b, i / 5), lerp(-15, -1.5, i / 5)));
    const uGap = gapSide * (half - gap / 2);
    cur = {
      id: n, x: s.x, z: s.z, h: s.h, rx, rz, fx: Math.sin(s.h), fz: -Math.cos(s.h), u0, u1, gapSide, y: W.raycastGround(s.x, s.z) || 0, segs, segL: L / k, cones, down: 0,
      gx: s.x + rx * uGap, gz: s.z + rz * uGap, born: t, warned: false, hit: false, passed: false, d0: Math.round(Math.hypot(s.x - P.x, s.z - P.z)),
    };
    counts.placed++;
    emit('police:spikes', { x: Math.round(s.x), z: Math.round(s.z), side: gapSide > 0 ? 'right' : 'left' });
    return true;
  }

  function hit(P) {
    const V = A('vehicles');
    cur.hit = true;
    if (!V.setFlat || !V.setFlat(P.vid, 1)) return;
    counts.hits++;
    emit('police:spikes-hit', { vid: P.vid });
    emit('vehicle:prop-hit', { vid: P.vid, kind: 'spikes', dv: 2.2 }); // רעידת מצלמה קטנה
    A('ui').toast('עלית על דוקרנים — הצמיגים מפונצ\'רים. תיקון במוסך, או החזק R', { ms: 5200, kind: 'warn', icon: 'badge' });
  }

  return {
    current: () => cur,
    counts,
    clear() { cur = null; pOk = false; },
    reset() { cur = null; pOk = false; lastT = -99; },
    // בכל צעד: דריכה. in1 — ★5, המשטרה יודעת איפה השחקן, לא משטרה רכה
    update(P, t, tick, in1, blocked) {
      if (cur) {
        const s = cur, dx = P.x - s.x, dz = P.z - s.z;
        const along = dx * s.fx + dz * s.fz, u = dx * s.rx + dz * s.rz;
        if (pOk && !s.hit && P.mode === 'drive' && P.vid && Math.abs(P.y - s.y) < 2.5) {
          const a0 = (px - s.x) * s.fx + (pz - s.z) * s.fz;
          // חצו את הקו בצעד הזה (לא העברה), ואחד הגלגלים בתוך הרצועה
          if ((a0 < 0) !== (along < 0) && Math.abs(along - a0) < 4 && u + cfg.track > s.u0 && u - cfg.track < s.u1) hit(P);
        }
        // קונוס שנוסעים עליו נופל (רק מראה)
        if (along > -20 && along < 4 && P.mode === 'drive') for (const c of s.cones) if (!c.down && Math.abs(P.x - c.x) < 1.6 && Math.abs(P.z - c.z) < 1.6) { c.down = true; c.a = P.heading; s.down++; }
        if (along > 4 && !s.passed) { s.passed = true; if (!s.hit) counts.passed++; }
        // אזהרה: מתקרבים אליה בנסיעה, והדרך אליה פתוחה לעין
        const dir = Math.cos(P.heading - s.h), toward = dir * -along; // כמה מטרים עוד עד הרצועה, אם נוסעים אליה
        if (!s.warned && P.mode === 'drive' && toward > 0 && toward < cfg.warn && Math.abs(u) < 25 && Math.abs(dir) > 0.5) {
          s.warned = true;
          A('ui').toast(s.gapSide * dir > 0 ? 'דוקרנים לפניך — עקוף מימין!' : 'דוקרנים לפניך — עקוף משמאל!', { ms: 3000, kind: 'warn', icon: 'badge' });
        }
        // אוספים אותה: עברנו / התרחקנו / נגמר הזמן — ורק כשלא רואים
        if (tick % 15 === 7) {
          const d = Math.hypot(dx, dz);
          if (d > cfg.far || ((s.passed || !in1 || t - s.born > cfg.life) && d > 60 && !playerSees(P, s.x, s.z))) cur = null;
        }
      } else if (in1 && tick % 15 === 7 && t - lastT >= cfg.every && P.mode === 'drive' && P.vid && P.speed > cfg.minSpeed) {
        const V = A('vehicles'), tm = V.telemetry(P.vid);
        // לא הצליח (הכול מול העיניים) או כבר מפונצ'ר — מנסים שוב בעוד 3 שנ'
        lastT = tm && !(tm.flat > 0) && tm.kind !== 'boat' && place(P, t, blocked) ? t : t - cfg.every + 3;
      }
      px = P.x; pz = P.z; pOk = true;
    },
  };
}
