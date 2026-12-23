// בדיקת חיבורי הכבישים — הספרייה: בונה את רשת הכבישים בדיוק כמו המשחק (prepareRoads + buildRoads מ-src/systems/city/roads.js)
// עם "מקליט" במקום BufferGeometry, ומסווג כל משולש: כביש / שוליים / מדרכה / אי (כיכר) / אבן שפה / סימון.
// אחר כך כל הבדיקות רצות על המשולשים (פוליגון מול פוליגון, בדגימת נקודות) ועל גרף הכבישים.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepareRoads, buildRoads, ROAD_LIFT, CURB_H } from '../../src/systems/city/roads.js';
import { makeDeckFn } from '../../src/systems/city/bridges.js';
import { K } from '../../src/systems/city/materials.js';
import { heightAt, pointInPoly } from '../../src/shared/terrain.js';
import { mergeWorldPart } from '../../src/shared/worldload.js';
import { extendWorld } from '../../src/shared/bigbridges.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export function loadWorldSync() {
  const dir = path.join(ROOT, 'data', 'world');
  const w = JSON.parse(fs.readFileSync(path.join(dir, 'world.json'), 'utf8'));
  for (const n of w.parts || []) mergeWorldPart(w, JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')));
  extendWorld(w); // (r4-bridges) הכביש של גשר המגדלים — נוסף בטעינה, כמו במשחק (world/index.js)
  return w;
}

// ---------- מקליט גאומטריה ----------
class Rec {
  constructor(owner, layer, out) { this.owner = owner; this.layer = layer; this.out = out; }
  triAuto(a, b, c, col, par) { this.out.push({ o: this.owner, l: this.layer, k: par ? par[0] : 0, a, b, c, f: false }); }
  quadAuto(a, b, c, d, col, par, fa) {
    const f = fa !== undefined && this.layer === 'ground';
    this.out.push({ o: this.owner, l: this.layer, k: par ? par[0] : 0, a, b, c, f });
    this.out.push({ o: this.owner, l: this.layer, k: par ? par[0] : 0, a, b: c, c: d, f });
  }
  beam() {}
}

const area2 = (t) => Math.abs((t.b[0] - t.a[0]) * (t.c[2] - t.a[2]) - (t.c[0] - t.a[0]) * (t.b[2] - t.a[2])) / 2;

/** בונה את הכל: מחזיר { world, net, tris, grid, ... } */
export function buildNet(world = loadWorldSync()) {
  const H = (x, z) => { const h = heightAt(x, z); return Number.isFinite(h) ? h : 0; };
  const districts = (world.districts || []).map((d) => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of d.poly || []) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    return { id: d.id, poly: d.poly || [], minX, maxX, minZ, maxZ };
  });
  const districtAt = (x, z) => {
    for (const d of districts) {
      if (x < d.minX || x > d.maxX || z < d.minZ || z > d.maxZ) continue;
      if (pointInPoly(x, z, d.poly)) return d.id;
    }
    return 'rural';
  };
  const deckY = makeDeckFn(world, H);
  const net = prepareRoads(world, { H, district: districtAt, deckY });
  // סדר הקריאות ל-env.geo ב-buildRoads: קשתות (3 קריאות) ואז צמתים (2)
  const owners = [];
  for (const q of net.E) if (q.draw && q.draw.length >= 2) owners.push({ t: 'e', id: q.e.id }, { t: 'e', id: q.e.id }, { t: 'e', id: q.e.id });
  for (const j of net.J) if (j.type !== 'none' && j.type !== 'smooth') owners.push({ t: 'n', id: j.ni }, { t: 'n', id: j.ni });
  const raw = [];
  let call = 0;
  const env = { H, geo: (x, z, layer) => new Rec(owners[call++] || { t: '?', id: -1 }, layer, raw) };
  const { signalHeads } = buildRoads(net, env);
  // רמת הכביש בנקודה (לסיווג מוגבה/לא)
  const deckAt = (q, x, z) => {
    let best = null, bd = Infinity;
    for (const s of q.draw || q.samples) { const d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < bd) { bd = d; best = s; } }
    return best && best.deck != null ? best.deck + ROAD_LIFT : null; // (סבב 5) deck = הגובה הפיזי; המשטח ROAD_LIFT מעליו
  };
  const tris = [], curbs = [], marks = [];
  for (const t of raw) {
    const cx = (t.a[0] + t.b[0] + t.c[0]) / 3, cz = (t.a[2] + t.b[2] + t.c[2]) / 3, cy = (t.a[1] + t.b[1] + t.c[1]) / 3;
    const ar = area2(t);
    if (t.l === 'walls') continue;
    if (ar < 1e-4) {
      // דופן אנכית (אבן שפה / דופן חיצונית): הקטע התחתון
      if (t.l !== 'ground') continue;
      const ys = [t.a, t.b, t.c];
      ys.sort((p, q) => p[1] - q[1]);
      // שני הקודקודים השונים בתנוחה
      const pts = [];
      for (const p of [t.a, t.b, t.c]) if (!pts.some((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) < 1e-3)) pts.push(p);
      const ext = Math.max(t.a[1], t.b[1], t.c[1]) - Math.min(t.a[1], t.b[1], t.c[1]);
      if (pts.length === 2 && ext > 0.05 && t.k === K.CURB) {
        // לכל קצה של הדופן: הגובה הנמוך והגבוה בקצה הזה (במשולש — בקצה אחד שני קודקודים, בשני אחד)
        const yr = (P) => { const ys = [t.a, t.b, t.c].filter((v) => Math.hypot(v[0] - P[0], v[2] - P[2]) < 1e-3).map((v) => v[1]); return [Math.min(...ys), Math.max(...ys)]; };
        const [lo0, hi0] = yr(pts[0]), [lo1, hi1] = yr(pts[1]);
        curbs.push({ o: t.o, k: t.k, x0: pts[0][0], z0: pts[0][2], x1: pts[1][0], z1: pts[1][2], y: cy, lo0, hi0, lo1, hi1, ymin: Math.min(lo0, lo1), ymax: Math.max(hi0, hi1) });
      }
      continue;
    }
    const q = t.o.t === 'e' ? net.E[t.o.id] : null;
    // הגובה מעל פני הכביש — לפי הקודקודים (הכביש בנוי בדיוק על H+ROAD_LIFT או על הסיפון), המינימום מבין השלושה
    const lvl = (p) => (q && q.e.bridge ? (deckAt(q, p[0], p[2]) ?? H(p[0], p[2]) + ROAD_LIFT) : H(p[0], p[2]) + ROAD_LIFT);
    const rise = Math.max(t.a[1] - lvl(t.a), t.b[1] - lvl(t.b), t.c[1] - lvl(t.c)); // מדרכה: לפחות קודקוד אחד על אבן השפה
    let cls;
    if (t.l === 'marks') cls = 'mark';
    else if (t.k === K.GRASS || (t.o.t === 'n' && t.k === K.CURB)) cls = 'island';
    else if (t.o.t === 'e' && t.f) cls = 'road';                       // הרצועה עצמה (quad עם קואורדינטות פנים)
    else if (t.k === K.PAVERS) cls = 'walk';
    else if (t.k === K.ASPHALT || t.k === K.DIRT || t.k === K.CONCRETE) cls = t.o.t === 'e' ? 'shoulder' : 'road';
    else if (rise > CURB_H * 0.7) cls = 'walk';                         // אבן (עתיקה): לפי הגובה
    else cls = t.o.t === 'e' ? 'shoulder' : 'road';
    const rec = { o: t.o, cls, k: t.k, y: cy, ya: t.a[1], yb: t.b[1], yc: t.c[1], ax: t.a[0], az: t.a[2], bx: t.b[0], bz: t.b[2], cx: t.c[0], cz: t.c[2],
      minX: Math.min(t.a[0], t.b[0], t.c[0]), maxX: Math.max(t.a[0], t.b[0], t.c[0]), minZ: Math.min(t.a[2], t.b[2], t.c[2]), maxZ: Math.max(t.a[2], t.b[2], t.c[2]), area: ar };
    t.cls = cls;
    if (cls === 'mark') marks.push(rec); else tris.push(rec);
  }
  const grid = new Grid(8);
  tris.forEach((t, i) => grid.add(t, i));
  return { world, net, H, raw, tris, curbs, marks, grid, signalHeads, districtAt };
}

export class Grid {
  constructor(cell) { this.c = cell; this.m = new Map(); }
  key(i, j) { return i * 100003 + j; }
  add(t, idx) {
    const c = this.c;
    for (let i = Math.floor(t.minX / c); i <= Math.floor(t.maxX / c); i++)
      for (let j = Math.floor(t.minZ / c); j <= Math.floor(t.maxZ / c); j++) {
        const k = this.key(i, j);
        let a = this.m.get(k); if (!a) this.m.set(k, (a = [])); a.push(idx);
      }
  }
  at(x, z) { return this.m.get(this.key(Math.floor(x / this.c), Math.floor(z / this.c))) || []; }
}

// נקודה בתוך משולש, עם מרווח eps פנימה (מטר)
export function inTri(t, x, z, eps = 0.02) {
  const d1 = (x - t.bx) * (t.az - t.bz) - (t.ax - t.bx) * (z - t.bz);
  const d2 = (x - t.cx) * (t.bz - t.cz) - (t.bx - t.cx) * (z - t.cz);
  const d3 = (x - t.ax) * (t.cz - t.az) - (t.cx - t.ax) * (z - t.az);
  const neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
  if (neg && pos) return false;
  if (eps <= 0) return true;
  // מרחק מכל צלע ≥ eps
  const ed = (px, pz, qx, qz) => { const l = Math.hypot(qx - px, qz - pz) || 1; return Math.abs((qx - px) * (z - pz) - (qz - pz) * (x - px)) / l; };
  return ed(t.ax, t.az, t.bx, t.bz) >= eps && ed(t.bx, t.bz, t.cx, t.cz) >= eps && ed(t.cx, t.cz, t.ax, t.az) >= eps;
}

// כל המשולשים מהסוג cls שמכילים את הנקודה
export function hits(B, x, z, filter, eps = 0.02) {
  const out = [];
  for (const i of B.grid.at(x, z)) { const t = B.tris[i]; if (filter(t) && inTri(t, x, z, eps)) out.push(t); }
  return out;
}

// נקודות דגימה בתוך משולש (ממורכזות)
export function samplesIn(t, n = 2) {
  const out = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
    const a = (i + 0.5) / (n + 1.5), b = (j + 0.5) / (n + 1.5), c = 1 - a - b;
    if (c <= 0.05) continue;
    out.push([t.ax * a + t.bx * b + t.cx * c, t.az * a + t.bz * b + t.cz * c]);
  }
  return out;
}

// גובה המשטח של משולש בנקודה (מישור המשולש)
export function triY(t, x, z) {
  const den = (t.bz - t.cz) * (t.ax - t.cx) + (t.cx - t.bx) * (t.az - t.cz);
  if (Math.abs(den) < 1e-9) return t.y;
  const w0 = ((t.bz - t.cz) * (x - t.cx) + (t.cx - t.bx) * (z - t.cz)) / den;
  const w1 = ((t.cz - t.az) * (x - t.cx) + (t.ax - t.cx) * (z - t.cz)) / den;
  return w0 * t.ya + w1 * t.yb + (1 - w0 - w1) * t.yc;
}
