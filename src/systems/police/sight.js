// משטרה — קו ראייה: האם קטע בין שתי נקודות (בגובה עיניים) חסום ע"י בניין.
// עובד מול city.collidersNear (קופסאות — קיים גם בגיבוי של city), בלי BVH, בלי הקצאות כבדות.

// חיתוך קטע (ax,az)→(bx,bz) עם מלבן, בשיטת slab. מחזיר true אם נחתך.
function segHitsBox(ax, az, bx, bz, b) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  if (Math.abs(dx) < 1e-9) { if (ax < b.minX || ax > b.maxX) return false; } else {
    let u0 = (b.minX - ax) / dx, u1 = (b.maxX - ax) / dx;
    if (u0 > u1) { const t = u0; u0 = u1; u1 = t; }
    t0 = Math.max(t0, u0); t1 = Math.min(t1, u1);
    if (t0 > t1) return false;
  }
  if (Math.abs(dz) < 1e-9) { if (az < b.minZ || az > b.maxZ) return false; } else {
    let u0 = (b.minZ - az) / dz, u1 = (b.maxZ - az) / dz;
    if (u0 > u1) { const t = u0; u0 = u1; u1 = t; }
    t0 = Math.max(t0, u0); t1 = Math.min(t1, u1);
    if (t0 > t1) return false;
  }
  return true;
}

// city — ה-api של city. minH — בניין נמוך מזה לא חוסם (גדר, ספסל).
export function lineClear(city, ax, az, bx, bz, minH = 2.5) {
  const mx = (ax + bx) / 2, mz = (az + bz) / 2;
  const r = Math.hypot(bx - ax, bz - az) / 2 + 2;
  const boxes = city.collidersNear(mx, mz, r);
  if (!boxes || !boxes.length) return true;
  // לא סופרים קופסה שאחד הקצוות בתוכה (רכב שנדחף לצד הבניין — לא "עיוור")
  for (const b of boxes) {
    if (!(b.h > minH)) continue;
    const inA = ax >= b.minX && ax <= b.maxX && az >= b.minZ && az <= b.maxZ;
    const inB = bx >= b.minX && bx <= b.maxX && bz >= b.minZ && bz <= b.maxZ;
    if (inA || inB) continue;
    if (segHitsBox(ax, az, bx, bz, b)) return false;
  }
  return true;
}
