// סירה צמודה לרציף (דוח התקיעות ch4-6, m19/m23): הסירה נוצרת לצד הרציף הקרוב — הולך רגל על הדק מגיע אליה (פחות מ-4 מ'),
// במים עמוקים מספיק, החרטום לכיוון הים. קוד טהור: areas (world.areas), isWater(x,z), heightAt(x,z).
const MIN_DEPTH = -1.2; // מתחת לזה הסירה (שוקע 0.45 מ') לא נוגעת בקרקעית

// סירות התפאורה של המרינה (traffic/ships_q.js ‏buildMarinaQ, זרע קבוע) קשורות משני צדי הרציפים, והסירה של השחקן נוצרה
// בתוך אחת מהן. ברציף הדרומי יש רווח פנוי של 18 מ' (x 846.4–865.1): קושרים שם, הירכתיים אל הדק והחרטום אל המים הפתוחים
const BERTHS = { pier_3: { x: 855.7, z: 1190.9, heading: Math.PI } };

export function dockPose(areas, near, isWater, heightAt, maxD = 200) {
  if (!near || !Array.isArray(areas)) return null;
  let best = null, bd = maxD;
  for (const a of areas) {
    if (a.kind !== 'pier' || !Array.isArray(a.poly) || a.poly.length < 4) continue;
    const cx = a.poly.reduce((s, p) => s + p[0], 0) / a.poly.length, cz = a.poly.reduce((s, p) => s + p[1], 0) / a.poly.length;
    const d = Math.hypot(cx - near.x, cz - near.z);
    if (d < bd) { bd = d; best = { a, cx, cz }; }
  }
  if (!best) return null;
  const fix = BERTHS[best.a.id];
  if (fix && isWater(fix.x, fix.z) && (!heightAt || heightAt(fix.x, fix.z) < MIN_DEPTH)) return { ...fix, dock: best.a.id };
  const P = best.a.poly;
  const e0 = [P[1][0] - P[0][0], P[1][1] - P[0][1]], e1 = [P[2][0] - P[1][0], P[2][1] - P[1][1]];
  const l0 = Math.hypot(e0[0], e0[1]), l1 = Math.hypot(e1[0], e1[1]);
  const [e, L, W] = l0 >= l1 ? [e0, l0, l1] : [e1, l1, l0];
  if (!(L > 1)) return null;
  const ux = e[0] / L, uz = e[1] / L;
  const A = [best.cx + (ux * L) / 2, best.cz + (uz * L) / 2], B = [best.cx - (ux * L) / 2, best.cz - (uz * L) / 2];
  // הקצה שביבשה; מכאן "לכיוון הים"
  const aw = isWater(A[0], A[1]), bw = isWater(B[0], B[1]);
  let land, sx, sz;
  if (!aw && bw) { land = A; sx = -ux; sz = -uz; } else { land = B; sx = ux; sz = uz; }
  const nx = -sz, nz = sx;
  const off = W / 2 + 1.7;
  for (let along = 16; along <= L - 3; along += 4) {
    for (const side of [1, -1]) {
      const x = land[0] + sx * along + nx * off * side, z = land[1] + sz * along + nz * off * side;
      if (!isWater(x, z)) continue;
      const h = heightAt ? heightAt(x, z) : -2;
      if (!(h < MIN_DEPTH)) continue;
      return { x, z, heading: Math.atan2(sx, -sz), dock: best.a.id };
    }
  }
  return null;
}
