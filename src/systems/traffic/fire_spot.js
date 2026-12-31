// שריפה — איפה: בוחרים בניין שכבאית באמת יכולה להגיע אליו. בלי three ובלי דפדפן (נבדק ב-node: tests/traffic/fire.mjs).
// לכל בניין: חזית מול נתיב ימני, מקום לעצור לידה, ומפת מרחקים לאחור (דייקסטרה) מכל רחוב אל נקודת העצירה — כך יודעים מאיפה
// הכבאית מגיעה ב-30–60 שנ', ומה הפנייה הבאה מכל נתיב (גם אם היא סטתה מהדרך).
import { hash1, pointAt, project } from './lanes.js';
import { SITE } from '../../shared/homesite.js';

const STYLES = new Set(['house', 'apartment', 'stone', 'white', 'office', 'fisher', 'glass', 'tower']);
// ליד מי לא: המוסך והבית של השחקן, בית החולים, ותחנת הכיבוי עצמה
const KEEP = { garage_turbo: 140, hospital: 90, fire_station: 90, airport_terminal: 150 };
const WB = 4.8; // בסיס הגלגלים של הכבאית: פנייה חדה מדי — רק כשאין ברירה
// מגדלי מגורים עם מרפסות עמוקות סביב (city/buildings.js, resid): האש הייתה נבלעת בתוך המרפסות
const balconies = (b) => (b.style === 'tower' || b.style === 'glass') && hash1(b.id * 101 + 377) < 0.2;
const o = { s: 0, d: 0, i: 0, dist: 0 }, p0 = { x: 0, z: 0, tx: 0, tz: 0, i: 0 };

export function createSpots({ net, world, deckLift = () => 0, homes = () => [] }) {
  const all = [];
  for (const b of (world && world.buildings) || []) {
    if (b.poi || !b.poly || !STYLES.has(b.style) || (b.use === 'landmark') || (b.floors || 0) < 2 || b.use === 'hotel' || balconies(b) || (b.h || 0) > 95) continue; // בבניין גבוה — קומות 3–5, במקום שהמים מגיעים
    let x = 0, z = 0;
    for (const q of b.poly) { x += q[0]; z += q[1]; }
    all.push({ b, x: x / b.poly.length, z: z / b.poly.length });
  }
  const polys = ((world && world.buildings) || []).filter((b) => b.poly).map((b) => { let x = 0, z = 0; for (const q of b.poly) { x += q[0]; z += q[1]; } x /= b.poly.length; z /= b.poly.length; let r = 0; for (const q of b.poly) r = Math.max(r, Math.hypot(q[0] - x, q[1] - z)); return { b, x, z, r }; });
  const poi = (id) => ((world && world.poi) || []).find((p) => p.id === id);
  const station = poi('fire_station') || { x: 1537, z: 1555 };
  const away = Object.entries(KEEP).map(([id, r]) => ({ p: poi(id), r })).filter((k) => k.p);

  // הנתיבים לאחור: rev[id] = [נתיב, אורך, …] — מאיזה נתיב מגיעים אליו (פנייה, כיכר, או מעבר לנתיב השכן). ברמת הנתיב ולא הרחוב: ברחובות
  // קצרים אין זמן לעבור נתיב, והדרך צריכה להיות אפשרית מהנתיב שבו נוסעים. נבנה פעם אחת, בשריפה הראשונה (כמה אלפיות שנייה)
  let rev = null;
  // פנייה שהכבאית לא יכולה לקחת בלי לעלות על המדרכה (רדיוס ההיגוי שלה ~7 מ') — כאילו אין דרך; צרה סתם — רק כשאין ברירה
  const tight = (c) => (c.minR == null || c.minR >= WB / 0.55 + 1 ? 0 : c.minR < 6.6 ? 900 : 90);
  const turnCost = (c, T) => c.L + (c.blocked || T.blocked ? 900 : 0) + tight(c) + (c.turn === 'U' ? 400 : 0);
  function build() {
    rev = net.lanes.map(() => null);
    const put = (to, from, w) => { (rev[to] || (rev[to] = [])).push(from, w); };
    for (const ln of net.lanes) {
      if (ln.kind !== 'road' || !ln.main) continue;
      for (const side of [ln.left, ln.right]) if (side >= 0 && ln.L > 55) put(side, ln.id, 300); // (רכב כבד לא תמיד מספיק לעבור נתיב לפני הצומת — עדיף לצאת מהנתיב הנכון)
      for (const cid of ln.next) {
        const c = net.lanes[cid]; if (c.kind !== 'conn' || c.busOnly) continue;
        if (c.entryRing >= 0) { for (const q of net.rings[c.entryRing].ports) if (q.type === 'X' && q.conn != null) { const x = net.lanes[q.conn], T = net.lanes[x.to]; if (T.group !== (ln.group ^ 1)) put(T.id, ln.id, ln.L + 60 + x.L); } } else if (net.lanes[c.to].main) put(c.to, ln.id, ln.L + turnCost(c, net.lanes[c.to]));
      }
    }
  }
  /** D[מזהה נתיב] — המרחק מתחילת הנתיב ועד תחילת רחוב היעד (goal — קבוצת נתיבים), עד max מ'; אחרת Infinity. avoid — נתיבים שכבאית כבר נתקעה בהם */
  function distances(goal, avoid = null, max = 2200) {
    if (!rev) build();
    const D = new Float64Array(net.lanes.length).fill(Infinity), heap = [];
    const push = (it) => { heap.push(it); let i = heap.length - 1; while (i > 0) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; const t = heap[q]; heap[q] = heap[i]; heap[i] = t; i = q; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (let i = 0; ;) { const l = 2 * i + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1; if (m === i) break; const t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m; } } return top; };
    for (const id of net.groups.get(goal) || []) { D[id] = 0; push([0, id]); }
    while (heap.length) {
      const [d, id] = pop(); if (d > D[id]) continue;
      const l = rev[id]; if (l) for (let i = 0; i < l.length; i += 2) { const nd = d + l[i + 1] + (avoid && avoid.has(l[i]) ? 900 : 0); if (nd < max && nd < D[l[i]]) { D[l[i]] = nd; push([nd, l[i]]); } }
    }
    return D;
  }

  const segHit = (ax, az, bx, bz, P) => { for (let i = 0; i < P.length; i++) { const c = P[i], d = P[(i + 1) % P.length], rx = bx - ax, rz = bz - az, sx = d[0] - c[0], sz = d[1] - c[1], den = rx * sz - rz * sx; if (Math.abs(den) < 1e-9) continue; const t = ((c[0] - ax) * sz - (c[1] - az) * sx) / den, u = ((c[0] - ax) * rz - (c[1] - az) * rx) / den; if (t > 0.01 && t < 0.99 && u > 0 && u < 1) return true; } return false; };
  /** החזית שהכבאית עוצרת מולה: { x, z (אמצע הקיר), nx, nz, L, a, c, lane, s, out } או null */
  function facade(e) {
    const b = e.b, P = b.poly, n = P.length;
    let best = null;
    for (let i = 0; i < n; i++) {
      const a = P[i], c = P[(i + 1) % n], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz);
      if (L < 6) continue;
      const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      let nx = dz / L, nz = -dx / L;
      if ((mx - e.x) * nx + (mz - e.z) * nz < 0) { nx = -nx; nz = -nz; }
      const gx = Math.floor(mx / 40), gz = Math.floor(mz / 40), seen = new Set();
      for (let q = 0; q < 9; q++) for (const id of net.laneGrid.get((gx + (q % 3) - 1) * 1000 + gz + Math.floor(q / 3) - 1) || []) {
        if (seen.has(id)) continue; seen.add(id);
        const ln = net.lanes[id];
        if (ln.kind !== 'road' || ln.right >= 0 || !ln.main || ln.blocked || ln.bridge || ln.cls === 'highway' || ln.L < 52 || ln.gateS !== undefined) continue;
        project(ln, mx, mz, null, o);
        const s = Math.max(30, Math.min(ln.L - 17, o.s));
        if (Math.abs(s - o.s) > 9) continue;
        pointAt(ln, s, p0);
        const wx = mx - p0.x, wz = mz - p0.z, right = wx * -p0.tz + wz * p0.tx, out = -(wx * nx + wz * nz);
        if (right < 3.2 || right > 21 || out < 3.2 || Math.abs(p0.tx * nx + p0.tz * nz) > 0.45 || (best && out >= best.out)) continue;
        best = { x: mx, z: mz, nx, nz, L, a, c, lane: ln, s, out, tx: p0.tx, tz: p0.tz, px: p0.x, pz: p0.z };
      }
    }
    if (!best || deckLift(best.px, best.pz) > 0.6) return null;
    // שום בניין אחר לא עומד בין הכבאית לחזית
    for (const q of polys) { if (q.b === b || (q.x - best.x) ** 2 + (q.z - best.z) ** 2 > (q.r + 30) ** 2) continue; if (segHit(best.px, best.pz, best.x + best.nx * 0.3, best.z + best.nz * 0.3, q.b.poly)) return null; }
    return best;
  }
  const near = (x, z) => away.some((k) => Math.hypot(k.p.x - x, k.p.z - z) < k.r) || Math.hypot(SITE.ox - x, SITE.oz - z) < 160
    || homes().some((h) => h && Number.isFinite(h.x) && Math.hypot(h.x - x, h.z - z) < 140);

  return {
    station, distances, facade,
    count: () => all.length,
    byId: (id) => all.find((e) => e.b.id === id) || null,
    /** הבניינים שבטווח מהשחקן, בסדר מעורבב; skip — מזהים שנשרפו לאחרונה */
    around(x, z, r0, r1, rnd, skip = []) {
      const L = [];
      for (const e of all) { const d = Math.hypot(e.x - x, e.z - z); if (d >= r0 && d <= r1 && !skip.includes(e.b.id) && !near(e.x, e.z)) L.push(e); }
      for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
      return L;
    },
    /** מאיפה הכבאית יוצאת: רחוב שהדרך ממנו באורך [d0, d1], לא מול העיניים, ומכיוון תחנת הכיבוי. hidden(x, z) · clear(lane, s) */
    start(F, D, d0, d1, hidden, clear) {
      let best = null, bs = -1e9;
      const ux = station.x - F.px, uz = station.z - F.pz, ul = Math.hypot(ux, uz) || 1;
      for (const ln of net.lanes) {
        const d = D[ln.id];
        if (!(d < d1 + 200) || ln.group === F.lane.group || !ln.spawnable || ln.blocked || ln.bridge || ln.L < 34) continue;
        const total = d + F.s;
        // המקום על הרחוב שנותן את הדרך הקרובה ביותר לרצויה
        const s = Math.max(24, Math.min(ln.L - 12, total - (d0 + d1) / 2)), way = total - s;
        if (way < d0 || way > d1) continue;
        pointAt(ln, s, p0);
        if (deckLift(p0.x, p0.z) > 0.6 || !hidden(p0.x, p0.z) || !clear(ln, s)) continue;
        const vx = p0.x - F.px, vz = p0.z - F.pz, score = ((vx * ux + vz * uz) / ul) - (Math.hypot(station.x - p0.x, station.z - p0.z) < 200 ? -400 : 0);
        if (score > bs) { bs = score; best = { lane: ln, s, way }; }
      }
      return best;
    },
  };
}
