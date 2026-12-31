// שולי המפה (r8-map): מה שמעבר לשטח שנוסעים בו. העולם נגמר שם בקווים ישרים — שורת עצים צפופה לאורך הגבול (shared/world_edge.js),
// וחוף ישר מצפון ל-z=0. במפה: יער שגולש החוצה בכתמים ודועך, ומפרצים קטנים. רק ציור, ורק מחוץ לגבול: בתוך השטח הכול כמו בעולם.
import { edgeAt } from '../../../shared/world_edge.js';
import { NORTH as N } from '../../../shared/north.js';

const W = 4000;
const hash = (a, b) => { let x = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b); x ^= x >>> 15; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 13; return (x >>> 0) / 4294967296; };
const sm = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };
/** רעש חלק 0..1; c — גודל הכתם במטרים */
function noise(x, z, c, seed = 0) {
  const u = x / c + seed * 17.3, v = z / c - seed * 9.1, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}

/** קו החוף במפה מצפון ל-z=0: בעולם הוא ישר (x≈57). המפרצים נכנסים רק ליבשה, כדי שסירה שבים תמיד תצויר בים */
export const northShore = (z) => 57 + sm(10, 240, -z) * (330 * Math.max(0, noise(0, z, 420, 1) - 0.3) + 90 * noise(0, z, 170, 2) + 34 * noise(0, z, 62, 3) + 10 * noise(0, z, 24, 7));
/** המרחק מהחוף לציור הקרקע. c — המרחק של העולם (coastSigned), שהטבלה שלו נגמרת ב-z≈-320 */
export function shoreDist(x, z, c) {
  if (z >= -8 || x > 900) return z < -300 && x > 900 ? 200 : c;
  // המרחק הקרוב אל הקו עצמו — הוא מתפתל, והמרחק האופקי לבדו מעוות את פסי הצבע של המים
  let d = 1e9; const h = x - northShore(z), R = Math.min(330, Math.abs(h));
  if (R >= 330 && Math.abs(h) > 700) d = 320; else for (let t = -R; t <= R; t += 14) { const q = Math.min(0, z + t), e = Math.hypot(x - northShore(q), z - q); if (e < d) d = e; }
  d = Math.min(320, Math.min(d, Math.abs(h))); const s = h < 0 ? -d : d, k = sm(8, 70, -z);
  return c + (s - c) * k;
}

const patch = (x, z) => noise(x, z, 210, 5) * 0.68 + noise(x, z, 75, 6) * 0.32, grove = (x, z) => sm(0.58, 0.7, patch(x, z)); // חורשות מחוץ ליער

/** עצי העולם כפי שהמפה מציירת אותם: שורת הגבול מדוללת, ויער בכתמים מעבר לגבול. [[x, z, סוג]…] */
export function mapTrees(world) {
  const src = (world.props && world.props.trees) || [];
  if (!world.north) return src;
  const o = {}, out = [];
  for (const t of src) { // שורת הגבול: בצפיפות של היער בצפון, ובשאר — רק בתוך החורשות. בלי זה היא קו ישר
    if (edgeAt(t[0], t[1], o) && o.d < 13) { const f = t[1] < -200 && t[0] > 900 && t[0] < 3100 ? 0.3 : grove(t[0], t[1]) * 0.6; if (hash(t[0] * 10, t[1] * 10) >= f) continue; }
    out.push(t);
  }
  const KIND = ['oak', 'pine', 'oak', 'cypress', 'oak', 'olive'], ST = 15;
  for (let z = N.z0 - 330; z < W + 170; z += ST) for (let x = 60; x < W + 170; x += ST) {
    const inN = x > N.x0 && x < N.x1 && z > N.z0;
    if (inN || (z > 0 && z < W && x < W)) continue;
    const i = Math.round(x / ST), j = Math.round(z / ST), h = hash(i, j), px = x + (h - 0.5) * ST * 0.9, pz = z + (hash(j, i + 77) - 0.5) * ST * 0.9;
    if (px < northShore(pz) + 14) continue;
    // המרחק מהיער של הצפון, ומשאר הגבול
    const dn = Math.hypot(Math.max(0, N.x0 - px, px - N.x1), Math.max(0, N.z0 - pz, pz + 215)), dc = Math.hypot(Math.max(0, px - W), Math.max(0, -pz, pz - W));
    const n = patch(px, pz);
    // היער: צפוף ליד הגבול, ודועך במרחק שמשתנה לאורכו (40 עד 300 מ'); בשאר — חורשות קטנות
    const reach = 30 + 330 * sm(0.28, 0.8, n), wood = dn < reach ? 1 - sm(reach * 0.45, reach, dn) : 0, copse = sm(0.58, 0.7, n) * (1 - sm(50, 190, dc));
    if (hash(i + 501, j + 33) < Math.max(wood * 0.95, copse * 0.7)) out.push([px, pz, KIND[(h * 997 | 0) % KIND.length]]);
  }
  return out;
}
