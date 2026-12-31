// קצות העולם (r8-north): איפה היבשה של המשחק נגמרת, ומה סוגר אותה — חגורת יער צפופה, ולפניה עצירה רכה שמסובבת את הרכב חזרה.
// במערב יש ים (rescue.js מטפל), ושום כביש לא מגיע לקצה: מגיעים אליו רק בנסיעת שטח. בלי three ובלי DOM.
// הצורה: הריבוע 0–4000, ובצפון עוד הרחבה (NORTH). המרחק והכיוון פנימה — לקטע הגבול הקרוב.
import { NORTH as N } from './north.js';

const W = 4000;
// [x0, z0, x1, z1] — קטעי הגבול שביבשה
const SEG = [[W, 0, W, W], [0, W, W, W], [0, 0, N.x0, 0], [N.x1, 0, W, 0], [N.x0, N.z0, N.x0, 0], [N.x1, N.z0, N.x1, 0], [N.x0, N.z0, N.x1, N.z0]];
export const EDGE = { soft: 28, stop: 15, foot: 14.4, wall: 13.4 }; // מ' מהגבול: מתחילים להאט, נעצרים, ועד לאן ברגל
const NEAR = 60;
const inside = (x, z) => x < W && z < W && (z >= 0 || (z > N.z0 && x > N.x0 && x < N.x1));
/** out ← { d — מ' עד הגבול (שלילי מחוץ לו), nx, nz — הכיוון פנימה }. false — רחוק מכל גבול (בדיקה זולה לכל צעד) */
export function edgeAt(x, z, out) {
  if (x < W - NEAR && z < W - NEAR && (z > NEAR || (x > N.x0 + NEAR && x < N.x1 - NEAR && z > N.z0 + NEAR))) return false;
  let b = 1e9, bx = 0, bz = 0;
  for (let i = 0; i < SEG.length; i++) {
    const s = SEG[i], dx = s[2] - s[0], dz = s[3] - s[1]; let t = ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = x - s[0] - dx * t, ez = z - s[1] - dz * t, d = ex * ex + ez * ez; if (d < b) { b = d; bx = ex; bz = ez; }
  }
  const d = Math.sqrt(b), k = inside(x, z) ? 1 : -1; if (d > NEAR && k > 0) return false;
  out.d = d * k; out.nx = d > 1e-6 ? (bx / d) * k : 0; out.nz = d > 1e-6 ? (bz / d) * k : 0;
  if (d <= 1e-6) { const cx = Math.min(x, W / 2) - x || 1e-3, cz = W / 2 - z, l = Math.sqrt(cx * cx + cz * cz); out.nx = cx / l; out.nz = cz / l; }
  return true;
}

const hash = (n) => { let x = Math.imul((n | 0) ^ 0x2f6b1d, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
/** העצים של החגורה: שורה מעורבת מאחורי הטרסה, ומאחוריה שורת ברושים צפופה. wet(x, z) — מים (terrain.isWater) */
export function edgeTrees(wet) {
  const out = [], o = {}; let id = 0;
  // [מ' מהגבול, מרווח, סוגים]
  for (const [off, gap, kinds] of [[9.5, 8, ['oak', 'cypress', 'olive', 'oak', 'pine']], [5, 6, ['cypress', 'cypress', 'cypress', 'oak']]]) for (const s of SEG) {
    const L = Math.hypot(s[2] - s[0], s[3] - s[1]), ux = (s[2] - s[0]) / L, uz = (s[3] - s[1]) / L;
    for (let d = off === 5 ? 3 : 0; d <= L; d += gap) {
      const h = hash(++id), h2 = hash(id + 90001), a = d + (h - 0.5) * gap * 0.5;
      for (const sd of [1, -1]) { // איזה צד הוא פנימה
        const x = s[0] + ux * a - uz * (off + (h2 - 0.5) * 1.6) * sd, z = s[1] + uz * a + ux * (off + (h2 - 0.5) * 1.6) * sd;
        if (!inside(x, z) || x < 3 || !edgeAt(x, z, o) || o.d < 1.5 || o.d < off - 1.5) continue;
        if (wet(x, z) || wet(x + 5, z) || wet(x - 5, z) || wet(x, z + 5) || wet(x, z - 5)) continue;
        out.push([Math.round(x * 10) / 10, Math.round(z * 10) / 10, kinds[id % kinds.length]]);
      }
    }
  }
  return out;
}
/** קו הטרסה (city/north/edge.js): רשימת קווים של נקודות כל ~4 מ', ‏EDGE.wall מ' מהגבול */
export function edgeLine(step = 4) {
  const out = [], o = {}, w = EDGE.wall; let cur = [];
  const cut = () => { if (cur.length > 1) out.push(cur); cur = []; };
  for (const s of SEG) {
    const L = Math.hypot(s[2] - s[0], s[3] - s[1]), ux = (s[2] - s[0]) / L, uz = (s[3] - s[1]) / L, n = Math.round(L / step), mx = (s[0] + s[2]) / 2, mz = (s[1] + s[3]) / 2, sd = inside(mx - uz * 5, mz + ux * 5) ? 1 : -1;
    for (let i = 0; i <= n; i++) { const a = (L * i) / n, x = s[0] + ux * a - uz * w * sd, z = s[1] + uz * a + ux * w * sd; if (x < 2 || !edgeAt(x, z, o) || o.d < w - 0.3) { cut(); continue; } cur.push([x, z]); } cut();
  }
  for (const [cx, a0] of [[N.x0, 0], [N.x1, Math.PI / 2]]) { const L = []; for (let i = 0; i <= 5; i++) { const a = a0 + (i / 5) * (Math.PI / 2); L.push([cx + Math.cos(a) * w, Math.sin(a) * w]); } out.push(L); } // סביב הפינות שבהן מתחיל הצפון
  return out;
}
/** מוסיף לעולם את החגורה (פעם אחת), ומפנה את העצים הישנים שבתוכה */
export function addEdge(world, wet) {
  if (!world || world.edge || !world.north || !world.props || !Array.isArray(world.props.trees)) return world;
  const T = edgeTrees(wet), o = {}, keep = world.props.trees.filter((t) => !(edgeAt(t[0], t[1], o) && o.d < 14)); world.props.trees.length = 0;
  for (const t of keep) world.props.trees.push(t); for (const t of T) world.props.trees.push(t);
  world.edge = { trees: T.length }; return world;
}
