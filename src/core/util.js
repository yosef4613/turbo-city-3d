// כלים מתמטיים קטנים שכל המערכות רשאיות לייבא (קריאה בלבד — שינוי כאן רק דרך המתאם).
// כיוון (heading): ברדיאנים, 0 = צפונה (‎-Z), חיובי = עם כיוון השעון במבט מלמעלה (מזרחה = π/2).
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
// דעיכה מעריכית שלא תלויה בקצב הפריימים: damp(current, target, lambda, dt)
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const TAU = Math.PI * 2;
export const wrapAngle = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
export const angleLerp = (a, b, t) => a + wrapAngle(b - a) * t;
export const dist2 = (ax, az, bx, bz) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);
// כיוון → וקטור קדימה במישור XZ
export const forwardX = (h) => Math.sin(h);
export const forwardZ = (h) => -Math.cos(h);
export const headingOf = (dx, dz) => Math.atan2(dx, -dz);
export const KMH = 3.6; // מ"ש → קמ"ש
