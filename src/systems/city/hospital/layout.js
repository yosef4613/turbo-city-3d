// בית החולים — מקור אחד למידות: הבניין, הגג, המנחת ומרפסת התצפית (r9-hospital). בלי THREE, כדי שגם vehicles/air/pads.js יקרא מכאן.
// הצד המערבי של הגג פונה למרכז העיר: מגדלי התאומים (מערב), הכיכר והעירייה, מגדל הרקיע (דרום-מערב).
export function hospitalLayout(world, H) {
  const b = (world.buildings || []).find((q) => q.poi === 'hospital'); if (!b) return null;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, g = -Infinity;
  for (const p of b.poly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); g = Math.max(g, H(p[0], p[1]) || 0); }
  const y0 = g + 0.05, roofTop = y0 + (b.h || 30), y = roofTop + 0.35;
  // משטח הגג שהולכים עליו, מעל המעקה הישן (ולכן שום דבר לא מסתיר). בולט 2 מ' מעבר לקיר המערבי
  const roof = { x0: x0 - 2, x1: x0 + 42, z0: z0 + 5, z1: z0 + 35, y };
  const zc = (roof.z0 + roof.z1) / 2;
  const pad = { x: x0 + 19, z: zc, y, r: 9 };
  const lift = { x: x0 + 38.6, z: zc, w: 4.4, d: 7 }; // בית המעלית, הדלת פונה מערבה
  return { b, x0, x1, z0, z1, y0, roofTop, roof, pad, lift };
}
