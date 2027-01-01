// עזרי חשבון משותפים לסימולציית הקרקע (קוד טהור)
export const TAU = Math.PI * 2;
export const wrapA = (a) => ((a % TAU) + TAU) % TAU;
export const dAng = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const r1 = (x) => Math.round(x * 10) / 10;
/** נקודה מקומית (dx, dz) של כלי → עולם */
export const side = (v, dx, dz) => { const c = Math.cos(v.h), s = Math.sin(v.h); return [v.x + dx * c - dz * s, v.z + dx * s + dz * c]; };
