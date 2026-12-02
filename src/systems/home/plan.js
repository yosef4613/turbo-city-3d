// הבית של יוסף — ניתוח התוכנית (data/home/model.json) לצורה שכל השכבות משתמשות בה:
// חדרים, קירות (מה הצד החיצוני), פתחים בכל קיר, המדרגות הפנימיות (מהלך U כמו במודל, גרסה 2), גבהים.
// כל הקואורדינטות כאן — של three במרחב המקומי של הבית: x = x של המודל, z = ‎-y של המודל, y למעלה.
import { pointIn } from './geom.js';

export const LEVEL = { basement: 0, ground: 2.9 }; // גובה הרצפה של כל קומה
export const WALL_H = 2.75;  // גובה הקיר/התקרה בכל קומה (התקרה של המרתף = תחתית התקרה בין הקומות)
export const SLAB = 0.15;    // עובי התקרה בין הקומות (2.75 → 2.9)
export const ROOF_Y = LEVEL.ground + WALL_H + 0.2; // 5.85 — פני הגג
export const CLAD = 0.05;    // עובי חיפוי האבן מבחוץ

const isBalcony = (r) => /מרפסת/.test(r.label);

export function buildPlan(model) {
  const floors = {};
  for (const id of ['basement', 'ground']) {
    const F = model.floors[id];
    const y0 = LEVEL[id];
    const rooms = F.rooms.map((r) => ({
      label: r.label, ext: !!r.ext, area: r.area,
      poly: r.poly.map((p) => [p[0], -p[1]]),
      balcony: isBalcony(r),
    }));
    for (const r of rooms) {
      let cx = 0, cz = 0, A = 0;
      const P = r.poly;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const f = P[j][0] * P[i][1] - P[i][0] * P[j][1];
        A += f; cx += (P[j][0] + P[i][0]) * f; cz += (P[j][1] + P[i][1]) * f;
      }
      r.center = Math.abs(A) > 1e-6 ? [cx / (3 * A), cz / (3 * A)] : [P[0][0], P[0][1]];
      if (!pointIn(r.center[0], r.center[1], P)) { // מצולע קעור — מרכז התיבה או נקודה פנימית
        let bx = 0, bz = 0; for (const p of P) { bx += p[0]; bz += p[1]; }
        r.center = [bx / P.length, bz / P.length];
      }
      r.indoor = !r.ext && !r.balcony;
    }
    const indoor = rooms.filter((r) => r.indoor);
    const inside = (x, z) => indoor.some((r) => pointIn(x, z, r.poly));
    const roomAt = (x, z) => rooms.find((r) => pointIn(x, z, r.poly)) || null;

    const bays = F.bays.map((b) => {
      const pts = b.pts.map((p) => [p[0], -p[1]]);
      return { id: b.id, x: b.x, z: -b.y, ang: b.ang, w: b.w, bot: b.bot, top: Math.min(b.top, 2.7), kind: b.kind, side: b.side, pts,
        dir: [Math.cos(b.ang), -Math.sin(b.ang)] };
    });

    const walls = F.walls.map((w, i) => {
      const ax = w[0], az = -w[1], bx = w[2], bz = -w[3];
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
      const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
      const t = Math.max(0.065, w[5]);
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      // איזה צד בתוך הבית: בודקים כמה נקודות לאורך הקיר
      let pin = 0, nin = 0;
      for (const f of [0.2, 0.5, 0.8]) {
        const px = ax + dx * f, pz = az + dz * f, o = t / 2 + 0.2;
        if (inside(px + nx * o, pz + nz * o)) pin++;
        if (inside(px - nx * o, pz - nz * o)) nin++;
      }
      const outSide = pin && !nin ? -1 : nin && !pin ? 1 : pin && nin ? 0 : 2; // 2 — שני הצדדים בחוץ (גדר/מעקה)
      // פתחים בקיר הזה
      const holes = [];
      for (const h of bays) {
        const dist = Math.abs((h.x - ax) * nx + (h.z - az) * nz);
        if (dist > t / 2 + 0.18) continue;
        if (Math.abs(h.dir[0] * ux + h.dir[1] * uz) < 0.78) continue;
        const ps = h.pts.map((p) => (p[0] - ax) * ux + (p[1] - az) * uz);
        const s = Math.max(0, Math.min(...ps)), e = Math.min(len, Math.max(...ps));
        if (e - s > 0.025) holes.push({ a: s, b: e, lo: Math.max(0, h.bot), hi: Math.min(w[4], h.top), bay: h });
      }
      return { i, ax, az, bx, bz, len, ux, uz, nx, nz, t, h: w[4], ext: !!w[6], mx, mz, outSide, holes };
    });
    // בקומת הקרקע: החניה העליונה (Driveway 1) שייכת לרחוב שבמודל המקורי — במגרש שלנו היא לא נבנית.
    // נשארות החצר העליונה (עם הפרגולה ומדרגות החוץ) והפטיו הקטן שלידה. קירות נמוכים שלא נוגעים בהן — לא נבנים.
    if (id === 'ground') {
      for (const r of rooms) if (r.ext && /Driveway/i.test(r.label)) r.dropped = true;
      const kept = rooms.filter((r) => (r.ext && !r.dropped) || r.balcony);
      for (const w of walls) {
        if (w.h >= 2) continue;
        const near = kept.some((r) => [0.3, -0.3].some((o) => pointIn(w.mx + w.nx * o, w.mz + w.nz * o, r.poly)));
        if (!near) w.dropped = true;
      }
    }
    // כל פתח — לאיזה קיר שייך (הראשון שמצא אותו)
    for (const w of walls) for (const h of w.holes) if (!h.bay.wall) h.bay.wall = w;
    floors[id] = { id, y0, rooms, indoor, walls, bays, inside, roomAt, furniture: F.furniture };
  }

  // ---------- המדרגות הפנימיות: מהלך U בין המרתף לקומת הקרקע (כמו applyArchitectureV2 במודל) ----------
  const B = floors.basement;
  const famDoor = B.bays.find((b) => b.id === '4852' && Math.abs(-b.z - 0.1323) < 0.08 && Math.abs(b.x + 4.1291) < 0.15);
  const jamb = famDoor ? Math.max(...famDoor.pts.map((p) => p[0])) : -3.715;
  const risers = 18, totalRise = LEVEL.ground, rise = totalRise / risers, landingAfter = 10, landingLen = 0.9, width = 1.625, well = 0.105;
  const xRight = 0.05, xLeft = jamb + 0.01, zN = -0.025, zS = zN + width; // three: z = ‎-y
  const fw = (width - well) / 2;
  const landingX = xRight - landingLen;
  const going1 = (landingX - xLeft) / (landingAfter - 1);
  const arrivalX = -2.6588;
  const upper = risers - landingAfter - 1;
  const going2 = (landingX - arrivalX) / upper;
  const stair = {
    xLeft, xRight, zN, zS, fw, rise, risers, landingAfter, landingX, going1, going2, arrivalX, upper, totalRise,
    landingH: rise * landingAfter,
    // הפתח בתקרה (בקומת הקרקע): מ-arrivalX עד xRight
    hole: [[arrivalX, zN], [xRight, zN], [xRight, zS], [arrivalX, zS]],
    // גובה ההליכה על המדרגות בנקודה (x,z) — null אם לא על המדרגות
    heightAt(x, z) {
      if (x < xLeft - 0.02 || x > xRight + 0.02 || z < zN - 0.02 || z > zS + 0.02) return null;
      if (x >= landingX) return rise * landingAfter; // הפודסט
      if (z <= zN + fw + well / 2) { // המהלך הראשון (צפוני): עולה מזרחה
        const k = Math.floor((x - xLeft) / going1) + 1;
        return Math.max(0, Math.min(landingAfter - 1, k)) * rise;
      }
      // המהלך החוזר (דרומי): עולה מערבה מהפודסט עד arrivalX
      if (x < arrivalX) return null;
      const k = Math.floor((landingX - x) / going2) + 1;
      return Math.min(totalRise, rise * (landingAfter + Math.max(0, Math.min(upper + 1, k))));
    },
  };

  // ---------- מדרגות החוץ (4988): מהחצר התחתונה לחצר העליונה, מסובבות ב-180° כמו במודל ----------
  const sf = (model.floors.basement.stairs || []).find((s) => s.id === '4988');
  const extStair = sf ? { x: sf.x, z: -sf.y, yaw: sf.ang + Math.PI, width: sf.width, depth: sf.depth, n: 16, rise: totalRise } : null;

  return { floors, stair, extStair };
}

// קצוות מצולע (לקווי מגע, מעקים)
export function polyEdges(poly) {
  const out = [];
  for (let i = 0; i < poly.length; i++) out.push([poly[i], poly[(i + 1) % poly.length]]);
  return out;
}
