// הרוח בגובה: בכל שכבה היא נושבת לכיוון אחר, ומשתנה מיום ליום. מצנח, כדורים וספינת האוויר נסחפים בה. טהור ודטרמיניסטי.
export const LAYERS = [0, 45, 110, 180, 260, 360, 520]; // מ' מעל הקרקע: גבולות השכבות
const T = Math.PI * 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** הכיוון (heading, לאן נסחפים) והמהירות (מ"ש) של שכבה i ביום day */
export function layer(i, day = 1) {
  const base = ((day * 2.399) % T), h = base + i * 1.18 + 0.35 * Math.sin(day * 1.7 + i * 2.1);
  return { h: ((h % T) + T) % T, v: [1.1, 3.2, 4.4, 5.6, 6.4, 7.4, 8.2][i] || 8 };
}
/** הרוח בגובה agl → out {x, z, h, v}, חלק בין שכבות */
export function windAt(agl, day, t = 0, out = {}) {
  const n = LAYERS.length; let i = 0; while (i < n - 1 && agl > LAYERS[i + 1]) i++;
  const a = layer(i, day), b = layer(Math.min(n - 1, i + 1), day), hi = LAYERS[Math.min(n - 1, i + 1)], lo = LAYERS[i], k0 = hi > lo ? Math.max(0, Math.min(1, (agl - lo) / (hi - lo))) : 0;
  const k = k0 < 0.6 ? 0 : (k0 - 0.6) / 0.4, s = k * k * (3 - 2 * k), h = a.h + wrap(b.h - a.h) * s, v = (a.v + (b.v - a.v) * s) * (1 + 0.08 * Math.sin(t * 0.31));
  out.h = h; out.v = v; out.x = Math.sin(h) * v; out.z = -Math.cos(h) * v; return out;
}
