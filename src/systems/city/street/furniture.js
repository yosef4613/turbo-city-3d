// (r4-gfx-streets) ריהוט הרחוב: הצבה. הדגמים — furniture_kinds.js; הציור — הרשת המשותפת של התפאורה (pull.js, אפס קריאות ציור).
// נקרא מ-props.js לפני set.finish. דטרמיניסטי לגמרי (hash1) — אותו עולם, אותו ריהוט.
//
// איפה: · תחנות האוטובוס (world.bus) · לפני חנויות, לפי מה שהן מוכרות (env.signs + types.js) · לאורך המדרכות — מקבצים לפי
// הרובע · ליד מעברי חצייה (בולרדים, פחים, לוחות מודעות) · הטיילת (ספסלים מול הים) · הרחבות (סביב המזרקה, דוכני השוק).
//
// חוקי ההצבה (free): לא על כביש ולא על שוליים (net.clearAt), לא על מעבר חצייה ובגישה אליו (3 מ'), לא בפס ההליכה (±0.65 מ'
// סביב אמצע המדרכה — שם הולכי הרגל), לא בתוך בניין/מבנה, לא מול מקום במפה (POI, ‏5 מ'), ולא חופף לפנס, רמזור, תמרור, עץ,
// שלט חוצות או פריט אחר. בלי התנגשות: כל פריט נשבר (city:prop-broken), כך שרכב לא נתקע.
import { palmXZ, PALM_AXIS } from '../../../shared/palm.js';
import { DEPOT_MOUTHS } from '../../../shared/depots.js';
import { openingAt } from '../../../shared/openings.js';
import { col, hash1, standY } from '../geo.js';
import { CURB_H } from '../roads.js';
import { KINDS, partsOf } from './furniture_kinds.js';
import { BIKE_COLORS, bikePart } from './parked_kinds.js';
import { T, typeOfBrand } from './types.js';
import { inStrip, shopDoors, BIG } from './door_clear.js';
import { SHULS, inLot } from '../../../shared/shuls.js';
import { mallFurniture } from '../../../shared/mall_grounds.js';
import { hospitalFurniture } from '../../../shared/hospital_grounds.js';

const CLS_BUS = 5, CLS_SMALL = 6;
const WALK = 0.65;          // חצי רוחב פס ההליכה
const DOOR = 1.2;           // חצי רוחב הדלת של חנות
const rot = (x, z) => [-z, x];
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > z !== P[j][1] > z && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
function sampleAt(S, s) {
  let lo = 0, hi = S.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m].s <= s) lo = m; else hi = m; }
  const a = S[lo], b = S[hi], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)));
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx: a.tx, tz: a.tz };
}
// רשת מרחבית פשוטה
class Hash {
  constructor(c) { this.c = c; this.m = new Map(); }
  put(x0, z0, x1, z1, o) { const c = this.c; for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) { const k = i * 100003 + j, l = this.m.get(k); if (l) l.push(o); else this.m.set(k, [o]); } }
  at(x, z) { return this.m.get(Math.floor(x / this.c) * 100003 + Math.floor(z / this.c)) || NONE; }
}
const NONE = [];
// "מה כבר תופס מקום": עיגולים [x, z, r] בתאים של 4 מ', במערכים שטוחים (עשרות אלפי רישומים בטעינה — בלי מפה ובלי מערך לכל תא).
// נקודה מחוץ לעולם נרשמת ונבדקת בתא הקצה — הבדיקה עצמה לפי המרחק, אז התוצאה זהה
const OC = 4, OW = 1250, OO = 125; // ‎-500..4500 מ'
const oc = (v) => { const i = Math.floor(v / OC) + OO; return i < 0 ? 0 : i >= OW ? OW - 1 : i; };
class Circles {
  constructor() { this.head = new Int32Array(OW * OW); this.c = new Float64Array(3 * 4096); this.n = 0; this.item = new Int32Array(32768); this.next = new Int32Array(32768); this.ne = 1; }
  // pad — כמה מעבר לרדיוס הנקודה עוד נבדקת מולו
  add(x, z, r, pad) {
    const t = this.n++, R = r + pad, i1 = oc(x + R), j1 = oc(z + R);
    if (t * 3 >= this.c.length) { const c = new Float64Array(this.c.length * 2); c.set(this.c); this.c = c; }
    this.c[t * 3] = x; this.c[t * 3 + 1] = z; this.c[t * 3 + 2] = r;
    for (let i = oc(x - R); i <= i1; i++) for (let j = oc(z - R); j <= j1; j++) {
      const e = this.ne++, k = i * OW + j;
      if (e >= this.item.length) { const big = (a) => { const b = new Int32Array(e * 2); b.set(a); return b; }; this.item = big(this.item); this.next = big(this.next); }
      this.item[e] = t; this.next[e] = this.head[k]; this.head[k] = e;
    }
  }
  /** נגמר — המאגרים בגודל שבאמת בשימוש */
  trim() { this.item = this.item.slice(0, this.ne); this.next = this.next.slice(0, this.ne); this.c = this.c.slice(0, this.n * 3); }
  // עיגול ברדיוס r ורווח gap סביב (x, z) נוגע במשהו?
  hit(x, z, r, gap) {
    const c = this.c;
    for (let e = this.head[oc(x) * OW + oc(z)]; e > 0; e = this.next[e]) { const o = this.item[e] * 3, d = r + c[o + 2] + gap, dx = c[o] - x, dz = c[o + 1] - z; if (dx * dx + dz * dz < d * d) return true; }
    return false;
  }
}

export function buildFurniture({ world, net, env, set, kindOf, P, addB, item, pose, signalHeads = [], stops = [] }) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  const count = {}, placed = [], benches = [], ids = {}, racks = [];

  // ---------- מה כבר תופס מקום ----------
  const occ = new Circles(), MR = 2.4; // כל עיגול נרשם בתאים שברדיוס r + MR
  const occupy = (x, z, r) => occ.add(x, z, r, MR);
  const pr = world.props || {};
  for (const t of pr.trees || []) occupy(t[0], t[1], 0.45);
  for (const l of pr.lamps || []) occupy(l[0], l[1], 0.35);
  for (const h of signalHeads) occupy(h.x, h.z, 0.45);
  for (const s of stops) occupy(s.x, s.z, 0.3);
  for (const b of pr.billboards || []) occupy(b.x, b.z, 1.2);
  const pois = new Hash(16);
  for (const p of world.poi || []) if (Number.isFinite(p.x)) pois.put(p.x - 5, p.z - 5, p.x + 5, p.z + 5, p);
  for (const id of ['city_square', 'mall', 'hospital', 'old_town_market']) { const p = (world.poi || []).find((q) => q.id === id); if (p) occupy(p.x + 18, p.z + 12, 1.6); } // עמודי "מוניות" (brands/local.js)
  // מקומות שהסיפור צריך פנויים (פרקים 1–2): פתח המוסך והקופה המכוסה, הכניסה לקניון, מטה המשטרה, האולם של גדעון
  for (const [x, z, r] of [[1419, 2184, 5], [1412, 2183, 4], [1404, 2183, 3.5], [2268, 1169, 5], [2281, 1172, 3], [2402.6, 1866.5, 3.5], [2426.7, 1730.5, 7]]) occupy(x, z, r);
  for (const [x, z, r] of DEPOT_MOUTHS) occupy(x, z, r); // הכניסות לרכב של החניונים והרציפים (r9-depots)
  const blds = new Hash(24);
  for (const b of world.buildings || []) {
    if (!b.poly || b.poly.length < 3) continue;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of b.poly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    blds.put(x0 - 1.5, z0 - 1.5, x1 + 1.5, z1 + 1.5, { poly: b.poly, x0: x0 - 1.5, z0: z0 - 1.5, x1: x1 + 1.5, z1: z1 + 1.5 });
  }
  // בתוך בניין (העיגול כולו) או בתוך מבנה אחר עם התנגשות (env.solidAt — רציפים, עמודי רכבל, מעקות…)
  const inBuilding = (x, z, r) => {
    for (const b of blds.at(x, z)) {
      if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
      if (inPoly(x, z, b.poly)) return true;
      for (const k of RING) if (inPoly(x + k[0] * r, z + k[1] * r, b.poly)) return true;
    }
    return !!(env.solidAt && env.solidAt(x, z, r));
  };
  // קטעי הכביש עם המדרכה שלהם — לפס ההליכה ולגובה הקרקע
  const segs = new Hash(24);
  net.E.forEach((q, ei) => {
    if (!q.draw || q.draw.length < 2) return;
    const R = q.hw + Math.max(q.sw || 0, 1.6) + 2;
    // קטעים ארוכים כל עוד הסטייה מהקו קטנה מ-6 ס"מ (הדגימות של הכביש צפופות — כל ~8 מ' ופחות)
    for (let i = 0, j = 1; i + 1 < q.draw.length; i = j) {
      const a = q.draw[i]; j = i + 1;
      while (j + 1 < q.draw.length) { const c = q.draw[j + 1], L = Math.hypot(c.x - a.x, c.z - a.z) || 1; let ok = L < 60; for (let k = i + 1; ok && k <= j; k++) ok = Math.abs((q.draw[k].x - a.x) * (c.z - a.z) - (q.draw[k].z - a.z) * (c.x - a.x)) / L < 0.06; if (!ok) break; j++; }
      const b = q.draw[j]; segs.put(Math.min(a.x, b.x) - R, Math.min(a.z, b.z) - R, Math.max(a.x, b.x) + R, Math.max(a.z, b.z) + R, { q, ei, ax: a.x, az: a.z, dx: b.x - a.x, dz: b.z - a.z, l2: (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1e-9 });
    }
  });
  const crossH = new Hash(16);
  for (const c of net.crossings || []) { const R = c.hw + 6; crossH.put(c.x - R, c.z - R, c.x + R, c.z + R, c); }
  const plazas = (world.areas || []).filter((a) => a.kind === 'plaza' && a.poly && a.poly.length > 2);
  // גובה הקרקע: על מדרכה — פני המדרכה; ברחבה — פני הרחבה; אחרת — משטח הבלוק (areas.js)
  const groundY = (x, z) => {
    const h = standY(env, x, z);
    for (const s of segs.at(x, z)) {
      if (!(s.q.sw > 0)) continue;
      const t = ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.l2;
      if (t < -0.1 || t > 1.1) continue;
      const d = Math.hypot(s.ax + s.dx * t - x, s.az + s.dz * t - z);
      if (d > s.q.hw - 0.2 && d < s.q.hw + s.q.sw + 0.05) return h + 0.1 + CURB_H;
    }
    for (const a of plazas) if (inPoly(x, z, a.poly)) return h + 0.13;
    return h + 0.05;
  };
  // הפס שמול דלת של חנות (door_clear.js): שום פריט לא עומד בו
  const strips = new Hash(8);
  for (const d of shopDoors(env).concat(BIG)) strips.put(d.x - 4, d.z - 4, d.x + 4, d.z + 4, d);
  const atDoor = (x, z, r) => { for (const d of strips.at(x, z)) if (inStrip(d, x, z, r)) return true; return false; };
  let doorHit = false; // הפריט האחרון נדחה רק בגלל דלת — מי שמציב מזיז אותו לאורך המדרכה, ולא מוותר עליו
  // נקודה פנויה לעיגול ברדיוס r. gap — רווח מפריטים אחרים; pass — לא לבדוק את פס ההליכה (רחבות)
  const freePt = (x, z, r, gap, pass) => {
    if (occ.hit(x, z, r, gap)) return false;
    if (openingAt(x, z, r + 0.4)) return false;
    for (const s of SHULS) if (Math.abs(x - s.O[0]) < 45 && Math.abs(z - s.O[1]) < 45 && inLot(s, x, z, r - 0.1)) return false; // המגרש והחומה של בית כנסת או ישיבה
    for (const p of pois.at(x, z)) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 25) return false;
    for (const s of segs.at(x, z)) {
      const t = ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.l2;
      if (t < 0 || t > 1) continue;
      const d = Math.hypot(s.ax + s.dx * t - x, s.az + s.dz * t - z);
      if (d < s.q.hw + r * 0.8 + 0.1) return false;
      if (!pass && s.q.sw >= 1.4 && Math.abs(d - (s.q.hw + s.q.sw / 2)) < WALK + r - 0.05) return false;
    }
    for (const c of crossH.at(x, z)) {
      const dx = x - c.x, dz = z - c.z, al = Math.abs(dx * c.tx + dz * c.tz), ac = Math.abs(-dx * c.tz + dz * c.tx);
      if (al < 3 + r && ac < c.hw + 5) return false;
    }
    if (net.clearAt && !net.clearAt(x, z)) return false;
    if (inBuilding(x, z, r + 0.05)) return false;
    if (atDoor(x, z, r)) { doorHit = true; return false; }
    return true;
  };
  // רחוק מכל כביש וגם מהשול הצר (0.6 מ') שלאורך סמטה — לפריטים ברחבות ובפינות (tests/roads/clean.mjs: obj_on_road)
  const offRoad = (x, z, m) => { for (const s of segs.at(x, z)) { const t = Math.max(0, Math.min(1, ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.l2)); if (Math.hypot(s.ax + s.dx * t - x, s.az + s.dz * t - z) < s.q.hw + m) return false; } return true; };
  const dir = (fx, fz) => Math.atan2(-fz, fx) - Math.PI / 2; // ‎−z המקומי → הכיוון (fx, fz) (כמו הספסלים של סבב 2)

  // ---------- הצבת פריט ----------
  // (fx, fz) — לאן הפנים. o: {gap, pass, y, key} ; מחזיר את הפריט או null
  function put(kind, x, z, fx, fz, o = {}) {
    const D = KINDS[kind]; doorHit = false;
    const ux = -fz, uz = fx; // הציר הארוך (x מקומי) — עד כדי סימן
    const n = Math.max(1, Math.ceil(D.hl / D.hd)), rr = D.hd, gap = o.gap ?? 0.12, pts = [];
    for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : -D.hl + rr + ((D.hl - rr) * 2 * i) / (n - 1); pts.push([x + ux * t, z + uz * t]); }
    for (const p of pts) if (!freePt(p[0], p[1], rr, gap, o.pass)) return null;
    const y = o.y ?? groundY(x, z);
    // מדרון תלול לאורך הפריט — לא (פריט ארוך מרחף בקצה)
    if (D.hl > 0.9 && !o.pass && Math.abs(env.H(x + ux * D.hl, z + uz * D.hl) - env.H(x - ux * D.hl, z - uz * D.hl)) > 0.22 * D.hl) return null;
    for (const p of pts) occupy(p[0], p[1], rr);
    const ang = dir(fx, fz), M = pose(x, y, z, ang);
    const it = item(kindOf('st:' + kind, () => partsOf(D, P)), M, null, D.cls || CLS_SMALL, D.sh || 0);
    const fam = FAMILY[kind] || kind, id = fam + ':' + (o.key != null ? o.key : 's' + (ids[fam] = (ids[fam] || 0) + 1));
    addB({ id, kind: fam, x, z, y, r: D.r, item: it, ang, M, broken: false, fall: 0, light: true });
    count[kind] = (count[kind] || 0) + 1;
    const rec = { kind, x, z, y, ang, hl: D.hl, hd: D.hd, id };
    placed.push(rec);
    if (kind === 'bench') benches.push({ x, z, y, ang, id });
    // (r8-bikes) שני הזוגות של המתקן — כל אחד פריט באותה רשת (בלי קריאת ציור) בצבע שלו: כשלוקחים אותו הוא כבה, ואופניים אמיתיים באותו צבע במקומו
    if (kind === 'bikes') {
      const top = kindOf('st:bikeHi', () => bikePart(0, P)), mid = kindOf('st:bikeMid', () => bikePart(1, P)), n = BIKE_COLORS.length;
      if (set.lod[top] == null) { set.setLod(mid, kindOf('st:bikeFar', () => partsOf(KINDS.bikeFar, P)), 14, true); set.setLod(top, mid, 7, true); }
      const c0 = Math.floor(hash1(Math.round(x * 7) + Math.round(z * 13) * 31) * n), c1 = (c0 + 1 + Math.floor(hash1(Math.round(x * 11) + Math.round(z * 5) * 17) * (n - 1))) % n;
      for (const [lx, lz, ci] of [[-0.75, -0.14, c0], [0.55, 0.15, c1]]) {
        const bx = x + lx * ux - lz * fx, bz = z + lx * uz - lz * fz, color = BIKE_COLORS[ci]; // ‎+x מקומי = (ux, uz), ‎+z = ‎−(fx, fz)
        racks.push({ id, x: bx, z: bz, y, heading: Math.atan2(ux, -uz), color, item: item(top, pose(bx, y, bz, ang), col(color), D.cls || CLS_SMALL, 'near') });
      }
    }
    return rec;
  }
  const RND = (a, b) => hash1((a | 0) * 7919 + b * 104729 + 13);

  // ---------- 1. תחנות אוטובוס ----------
  const busAt = [];
  for (const loop of (world.bus && world.bus.loops) || []) for (const st of loop.stops || []) {
    if (/_term_/.test(st.id)) continue; // תחנות הטרמינל — יש להן סככות משלהן (airport/landside)
    const fx = Math.sin(st.heading), fz = -Math.cos(st.heading), rx = -fz, rz = fx;
    // הקשת שהתחנה עליה: הקרובה ביותר שמקבילה לכיוון הנסיעה ושהתחנה בצד ימין שלה
    let best = null, bd = 16;
    for (const s of segs.at(st.x, st.z)) {
      const L = Math.sqrt(s.l2), par = (s.dx * fx + s.dz * fz) / L;
      if (Math.abs(par) < 0.8 || s.q.e.bridge || s.q.struct) continue;
      const t = Math.max(0, Math.min(1, ((st.x - s.ax) * s.dx + (st.z - s.az) * s.dz) / s.l2)), cx = s.ax + s.dx * t, cz = s.az + s.dz * t;
      const d = Math.abs(Math.hypot(cx - st.x, cz - st.z) - s.q.hw) + (((st.x - cx) * rx + (st.z - cz) * rz) < 0 ? 8 : 0);
      if (d < bd) { bd = d; best = { q: s.q, cx, cz, side: par > 0 ? 1 : -1 }; }
    }
    if (!best) continue;
    const q = best.q, S = q.samples && q.samples.length > 1 ? q.samples : null;
    if (!S) continue;
    // המיקום לאורך הקשת, ואז החלקה קדימה/אחורה עד שיש מקום
    let s0 = 0, sd = Infinity;
    for (let s = S[0].s; s <= S[S.length - 1].s; s += 1) { const p = sampleAt(S, s), d = Math.hypot(p.x - best.cx, p.z - best.cz); if (d < sd) { sd = d; s0 = s; } }
    const sw = q.sw || 0, off0 = sw ? q.hw : q.hw + (q.shoulder ? 1.6 : 0.6) + 0.35;
    const y0 = (p) => (sw ? standY(env, p[0], p[1]) + 0.1 + CURB_H : groundY(p[0], p[1]));
    let done = false;
    const tryAt = (s, full) => {
      if (s < S[0].s + 3.4 || s > S[S.length - 1].s - 3.4) return false;
      const p = sampleAt(S, s), [ex, ez] = rot(p.tx, p.tz), side = best.side, ox = ex * side, oz = ez * side;
      const at = (o) => [p.x + ox * o, p.z + oz * o];
      if (full) {
        const c = at(sw ? off0 + sw / 2 + WALK + 0.68 : off0 + 1.0), y = y0(c);
        return !!put('busStop', c[0], c[1], -ox, -oz, { y, key: st.id, gap: 0.05 });
      }
      // צר: עמוד התחנה בשורת השפה, וספסל בשורת הבניינים
      const c = at(sw ? off0 + 0.42 : off0 + 0.5), y = y0(c);
      if (!put('busPole', c[0], c[1], -ox, -oz, { y, key: st.id, gap: 0.05, pass: true })) return false;
      if (sw >= 2.4) for (const d of [1.6, -1.6, 3, -3, 4.5]) { const b = at(off0 + sw - 0.32), k = [b[0] + p.tx * d, b[1] + p.tz * d]; if (put('bench', k[0], k[1], -ox, -oz, { key: st.id })) break; }
      return true;
    };
    for (const full of [true, false]) { for (let d = 0; d <= 26 && !done; d += 1) done = tryAt(s0 - d, full) || (d > 0 && tryAt(s0 + d, full)); if (done) break; }
    if (done) { const l = placed[placed.length - 1]; busAt.push([l.x, l.z]); if (sw >= 2.4) { const f = [-Math.sin(l.ang), -Math.cos(l.ang)]; for (const d of [2.95, -2.75, 3.6, -3.4]) if (put('binCity', l.x - f[1] * d, l.z + f[0] * d, f[0], f[1])) break; } }
  }
  const nearBus = (x, z, r) => busAt.some((b) => Math.abs(b[0] - x) < r && Math.abs(b[1] - z) < r);

  // ---------- 2. לפני החנויות ----------
  // המקום הפנוי מהקיר: עד פס ההליכה של המדרכה (או מטר לפני הכביש בסמטה בלי מדרכה)
  for (const s of env.signs || []) {
    const dx = s.c[0] - s.a[0], dz = s.c[1] - s.a[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, nx = uz, nz = -ux;
    const mx = (s.a[0] + s.c[0]) / 2, mz = (s.a[1] + s.c[1]) / 2;
    let deep = 7;
    for (const g of [...new Set([...segs.at(mx, mz), ...segs.at(mx + nx * 5, mz + nz * 5)])]) {
      const t = ((mx - g.ax) * g.dx + (mz - g.az) * g.dz) / g.l2; if (t < 0 || t > 1) continue;
      const cx = g.ax + g.dx * t - mx, cz = g.az + g.dz * t - mz; if (cx * nx + cz * nz <= 0) continue;
      const d = Math.hypot(cx, cz) - g.q.hw;
      deep = Math.min(deep, g.q.sw >= 1.4 ? d - g.q.sw / 2 - WALK : d - 1.0);
    }
    if (deep < 0.5 || L < 4.5) continue;
    const type = typeOfBrand(s.brand), seed = (typeof s.bid === 'number' ? s.bid : 7) * 31 + 5, side = RND(seed, 1) < 0.5 ? 1 : -1;
    // u — לאורך הקיר מהאמצע (הדלת), v — המרחק מהקיר למרכז הפריט
    const at = (kind, u, v, face = 0, o) => {
      const D = KINDS[kind]; v = v ?? D.hd + 0.12;
      if (Math.abs(u) + D.hl > L / 2 + 0.4 || Math.abs(u) - D.hl < DOOR - 0.05 || v + D.hd > deep + 0.05) return null;
      const f = face ? [ux * face, uz * face] : [nx, nz];
      return put(kind, mx + ux * u + nx * v, mz + uz * u + nz * v, f[0], f[1], o);
    };
    // שורה של פריטים מאותו סוג מהדלת החוצה, לסירוגין משני הצדדים
    const row = (kind, n, v, step) => { const D = KINDS[kind], st = step || D.hl * 2 + 0.35; let k = 0; for (let i = 0; i < 8 && k < n; i++) { const e = (i % 2 ? -1 : 1) * side; if (at(kind, e * (DOOR + D.hl + 0.1 + (i >> 1) * st), v)) k++; } return k; };
    const flank = (kind, v) => { at(kind, DOOR + KINDS[kind].hl + 0.05, v); at(kind, -(DOOR + KINDS[kind].hl + 0.05), v); };
    const sign = () => { const kind = type === T.CAFE || type === T.RESTAURANT || type === T.ICECREAM || type === T.JUICE ? 'aboard' : 'aboardSale'; const v = Math.min(deep - 0.33, 1.7); for (const e of [side, -side]) { const D = KINDS.aboard; if (v > 0.35 && put(kind, mx + ux * e * (DOOR + 0.5) + nx * v, mz + uz * e * (DOOR + 0.5) + nz * v, ux * e, uz * e, { gap: 0.05 }) && D) return; } };
    if (type === T.GROCERY || type === T.FISH) { row('crates', deep > 1.1 ? 2 : 0); at('sacks', side * Math.min(L / 2 - 0.3, DOOR + 2.9)); if (RND(seed, 2) < 0.5) sign(); }
    else if (type === T.CAFE || type === T.RESTAURANT || type === T.ICECREAM || type === T.JUICE) {
      const um = type === T.RESTAURANT ? 'cafeRed' : RND(seed, 3) < 0.6 ? 'cafeTeal' : 'cafeRed';
      // תחת הסוכך — שולחנות צמודים לקיר; ברחבה שלפני המדרכה — שמשיות
      const wall = row('cafe', deep > 3.6 ? 1 : type === T.ICECREAM || type === T.JUICE ? 1 : 3, 0.62);
      if (deep > 3.6) row(um, 3, 2.75, 2.75);
      if (wall || deep > 1.3) sign();
    } else if (type === T.FLOWERS) { row('flowers', 2); at('pot', -side * (L / 2 - 0.5)); sign(); }
    else if (type === T.BOOKS) { row('books', 2); at('news', side * (DOOR + 2.3)); sign(); }
    else if (type === T.POST) { at('mailbox', side * (DOOR + 0.4)); at('news', -side * (DOOR + 0.6)); }
    else if (type === T.HOTEL || type === T.BANK) { flank(deep > 1.3 ? 'planter' : 'pot'); if (deep > 2) at('planterLong', side * Math.min(L / 2 - 1.1, 3.8)); }
    else if (type === T.PHARMACY || type === T.DENTAL || type === T.BARBER) { flank('pot'); if (RND(seed, 4) < 0.5) sign(); }
    else if (type === T.TOOLS) { at('sacks', side * (DOOR + 0.8)); if (RND(seed, 5) < 0.6) sign(); at('pot', -side * (DOOR + 0.5)); }
    else { const r = RND(seed, 6); if (r < 0.4) flank('pot'); else if (r < 0.7) { at('planterLong', side * (DOOR + 1.15)); sign(); } else { sign(); at('news', -side * (DOOR + 0.6)); } }
  }

  // ---------- 3. לאורך המדרכות ----------
  const sands = (world.areas || []).filter((a) => a.kind === 'sand' && a.poly);
  const seaSide = (x, z) => sands.some((a) => inPoly(x, z, a.poly)) || env.H(x, z) < -0.2;
  const CFG = { // d — רווח בין מקבצים; bol/bin/board/mail — הסיכוי בקצה שליד צומת; mix — סוגי המקבצים (סכום מצטבר)
    downtown: { d: 17, bol: 0.7, bin: 0.42, board: 0.05, mail: 0.1, meter: 0.55, mix: [['benchPlant', 0.3], ['planters', 0.5], ['bikes', 0.62], ['benchBin', 0.76], ['news', 0.84], ['recycle', 0.92], ['hydrant', 1]] },
    oldtown: { d: 15, bol: 0.8, bin: 0.5, board: 0.45, mail: 0.12, meter: 0.25, mix: [['benchPlant', 0.24], ['pots', 0.44], ['benchBin', 0.62], ['board', 0.74], ['recycle', 0.84], ['cabinet', 0.92], ['hydrant', 1]] },
    marina: { d: 18, bol: 0.5, bin: 0.42, board: 0.06, mail: 0.06, meter: 0.4, mix: [['benchBin', 0.28], ['planters', 0.5], ['bikes', 0.68], ['benchPlant', 0.84], ['recycle', 0.92], ['hydrant', 1]] },
    island: { d: 22, bol: 0.4, bin: 0.5, board: 0.3, mail: 0.12, meter: 0, mix: [['benchBin', 0.35], ['pots', 0.6], ['bikes', 0.75], ['recycle', 0.85], ['hydrant', 1]] },
    sports: { d: 26, bol: 0.3, bin: 0.5, board: 0.05, mail: 0, meter: 0, mix: [['benchBin', 0.5], ['bikes', 0.8], ['recycle', 1]] },
    suburbs: { d: 27, bol: 0.08, bin: 0.16, board: 0.1, mail: 0.07, meter: 0.04, mix: [['benchBin', 0.3], ['cabinet', 0.47], ['recycle', 0.63], ['hydrant', 0.76], ['benchPlant', 0.88], ['pots', 0.94], ['bikes', 1]] },
  };
  const jt = (ni) => { const j = net.J[ni]; return j && (j.type === 'junction' || j.type === 'round'); };
  for (const q of net.E) {
    const cfg = CFG[q.dist];
    if (!cfg || !q.samples || q.samples.length < 2 || !(q.sw >= 2.4) || q.e.bridge || q.struct || q.e.cls === 'highway') continue;
    const S = q.samples, s0 = S[0].s, s1 = S[S.length - 1].s, id = q.e.id, sw = q.sw, wide = sw >= 3.4;
    if (s1 - s0 < 9) continue;
    for (const side of [-1, 1]) {
      const key = id * 2 + (side > 0 ? 1 : 0);
      // הנחה: s — לאורך הקשת, row — 'c' שורת השפה, 'b' שורת הבניינים; out — הפנים החוצה (לבניין) במקום לכביש; along — לאורך
      const at0 = (kind, s, row = 'b', o = {}) => {
        doorHit = false;
        const D = KINDS[kind];
        if (s < s0 + 1.2 + D.hl || s > s1 - 1.2 - D.hl) return null;
        const p = sampleAt(S, s), [ex, ez] = rot(p.tx, p.tz), ox = ex * side, oz = ez * side;
        const off = row === 'c' ? q.hw + Math.max(0.42, D.hd + 0.18) : q.hw + sw - Math.max(0.24, D.hd + 0.02);
        const f = o.out ? 1 : -1, x = p.x + ox * off, z = p.z + oz * off;
        if (row === 'c' && nearBus(x, z, 9)) return null;
        return put(kind, x, z, ox * f, oz * f, o);
      };
      // מול דלת של חנות — אותו פריט, מעט הלאה לאורך המדרכה
      const at = (kind, s, row, o) => { const r = at0(kind, s, row, o); if (r || !doorHit) return r; for (const d of [0.8, -0.8, 1.4, -1.4, 2, -2, 2.7, -2.7, 3.5, -3.5]) { const q = at0(kind, s + d, row, o); if (q) { q.s = s + d; return q; } } return null; };
      // מזיז מעט לאורך עד שיש מקום (עצים ופנסים)
      const seek = (kind, s, row, o) => { for (const d of [0, 0.9, -0.9, 1.8, -1.8, 2.7, -2.7]) { const r = at0(kind, s + d, row, o); if (r) { r.s = s + d; return r; } } return at(kind, s, row, o); };
      const binK = q.dist === 'oldtown' || q.dist === 'island' ? 'binOld' : 'binCity', brdK = q.dist === 'oldtown' || q.dist === 'suburbs' ? 'noticeOld' : 'noticeCity';
      // הצד של הים?
      const pm = sampleAt(S, (s0 + s1) / 2), [mx2, mz2] = rot(pm.tx, pm.tz), far = q.hw + sw + 9;
      const sea = (q.dist === 'marina' || q.dist === 'island') && seaSide(pm.x + mx2 * side * far, pm.z + mz2 * side * far);

      // קצות הקשת ליד צומת
      for (const e of [0, 1]) {
        if (!jt(e ? q.e.b : q.e.a)) continue;
        const S1 = (d) => (e ? s1 - d : s0 + d), k = key * 2 + e;
        if ((e ? q.xwB : q.xwA) && RND(k, 11) < cfg.bol) for (let i = 0; i < 3; i++) at('bollard', S1(2.2 + i * 1.5), 'c');
        if (RND(k, 12) < cfg.bin) seek(binK, S1(5.4), 'b');
        if (RND(k, 13) < cfg.board) seek(brdK, S1(8.5), 'b');
        if (RND(k, 14) < cfg.mail) seek('mailbox', S1(6.8), 'b');
      }
      // מדי חניה — בשורת השפה
      if (!sea && RND(key, 21) < cfg.meter) for (let s = s0 + 13; s < s1 - 11; s += 19) at('meter', s, 'c', { out: true });

      if (sea) { // הטיילת: זוגות ספסלים מול הים, פח ביניהם, ומדי פעם אופניים/עציץ
        let k = 0;
        for (let s = s0 + 7; s < s1 - 6; s += 13, k++) {
          const m = k % 4;
          if (m === 3) { seek(RND(key, 40 + k) < 0.55 ? 'bikes' : 'planterLong', s, 'b', { out: true }); continue; }
          const a = seek('bench', s - 1.15, 'b', { out: true, key: 'p' + key + '_' + k }), t = a ? a.s : s - 1.15;
          at('bench', t + 2.3, 'b', { out: true, key: 'q' + key + '_' + k });
          if (m !== 1) at('binCity', t + 3.7, 'b') || at('binCity', t - 1.5, 'b'); else at('planter', t + 4.0, 'b');
        }
        continue;
      }
      // המקבצים שלאורך הרחוב — לסירוגין בין שני הצדדים
      let k = 0;
      for (let s = s0 + 9 + (side > 0 ? 0 : cfg.d * 0.5); s < s1 - 7; s += cfg.d, k++) {
        const S2 = s + (RND(key, 60 + k) - 0.5) * 5, r = RND(key, 100 + k), bid = id * 1000 + (side > 0 ? 500 : 0) + k;
        const what = cfg.mix.find((m) => r < m[1] + 1e-9)[0];
        const bench = () => { const b = seek('bench', S2, 'b', { key: bid }); return b; };
        switch (what) {
          case 'benchBin': { const b = bench(); if (b) at(binK, b.s + 1.45, 'b') || at(binK, b.s - 1.45, 'b'); break; }
          case 'benchPlant': { const b = bench(); if (b) { const pk = wide ? 'planter' : 'pot', d = wide ? 1.7 : 1.45; at(pk, b.s + d, 'b'); at(pk, b.s - d, 'b'); if (RND(key, 200 + k) < 0.4) at(binK, b.s + d + 1.0, 'b'); } break; }
          case 'planters': { const pk = wide ? (RND(key, 300 + k) < 0.5 ? 'planterLong' : 'planter') : 'pot', st = pk === 'planterLong' ? 3.1 : 2.5; for (let i = -1; i <= 1; i++) at(pk, S2 + i * st, 'b'); break; }
          case 'pots': for (let i = 0; i < 3; i++) at('pot', S2 + i * 1.3, 'b'); break;
          case 'bikes': { const b = seek('bikes', S2, 'b'); if (b && RND(key, 400 + k) < 0.4) at('bikes', b.s + 2.9, 'b'); break; }
          case 'recycle': { const b = seek('recycle', S2, 'b'); if (b && RND(key, 500 + k) < 0.5) at(binK, b.s + 1.35, 'b'); break; }
          case 'cabinet': { const b = seek('cabinet', S2, 'b'); if (b && RND(key, 600 + k) < 0.35) at('cabinet', b.s + 1.5, 'b'); break; }
          case 'news': { const b = seek('news', S2, 'b'); if (b) at(binK, b.s + 1.0, 'b'); break; }
          case 'board': seek(brdK, S2, 'b'); break;
          case 'hydrant': seek('hydrant', S2, 'c'); break;
          default: seek(binK, S2, 'b');
        }
      }
    }
  }

  // ---------- 4. הרחבות ----------
  const PZ = { pass: true, gap: 0.3 };
  for (const a of plazas) {
    if (a.id === 'skytower_plaza' || a.id === 'synagogue_plaza') continue; // עיצוב משלהן: האגם והמזרקות (skytower/), רחבת בית הכנסת — בלי דוכנים ובתי קפה (synagogue/)
    const cx = a.poly.reduce((s, p) => s + p[0], 0) / a.poly.length, cz = a.poly.reduce((s, p) => s + p[1], 0) / a.poly.length;
    const ax = a.poly[1][0] - a.poly[0][0], az = a.poly[1][1] - a.poly[0][1], al = Math.hypot(ax, az) || 1, ux = ax / al, uz = az / al, vx = -uz, vz = ux;
    const poi = (world.poi || []).find((p) => p.id === a.id);
    const pat = (kind, x, z, fx, fz, o) => (inPoly(x, z, a.poly) ? put(kind, x, z, fx, fz, { ...PZ, ...o }) : null);
    const loc = (u, v) => [cx + ux * u + vx * v, cz + uz * u + vz * v];
    if (a.id === 'market') {
      // השוק: שתי שורות דוכנים מפוספסים זו מול זו, עם מעבר רחב ביניהן; ארגזים ושקים לידם, ספסלים ועציצים בקצוות
      const kinds = ['stallRed', 'stallGreen', 'stallBlue'];
      for (const sd of [-1, 1]) for (let i = 0; i < 6; i++) {
        const u = -15 + i * 6, p = loc(u, sd * 7.5); pat(kinds[(i + (sd > 0 ? 1 : 0)) % 3], p[0], p[1], -vx * sd, -vz * sd);
        const c = loc(u + 2.35, sd * 7.7); pat(i % 2 ? 'sacks' : 'crates', c[0], c[1], -vx * sd, -vz * sd);
      }
      for (const e of [-1, 1]) for (const v of [-4, 0, 4]) { const p = loc(e * 22, v); pat(v ? 'bench' : 'planter', p[0], p[1], -ux * e, -uz * e, { key: v ? 'm' + e + '_' + v : null }); }
    } else {
      // כיכר: טבעת ספסלים ועציצים סביב המרכז (המזרקה — רדיוס 7.5), ושורות עציצים/ספסלים לאורך השוליים
      const big = al > 40, fc = poi && big ? [poi.x, poi.z] : [cx, cz], R = big ? 11.5 : 17, n = 12;
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2 + 0.2, x = fc[0] + Math.cos(t) * R, z = fc[1] + Math.sin(t) * R, s = big ? -1 : 1; // סביב המזרקה — אליה; בתצפית — החוצה, לנוף
        if (i % 3 === 2 && big) continue; // ארבעה פתחים להולכים
        const pl = big ? i % 3 === 1 : i % 2 === 1; pat(pl ? 'planter' : 'bench', x, z, Math.cos(t) * s, Math.sin(t) * s, { key: pl ? null : 'z' + a.id + i });
      }
      if (big) {
        for (let e = 0; e < a.poly.length; e++) {
          const A = a.poly[e], B = a.poly[(e + 1) % a.poly.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]), ex = (B[0] - A[0]) / L, ez = (B[1] - A[1]) / L;
          let nx = -ez, nz = ex; if ((cx - A[0]) * nx + (cz - A[1]) * nz < 0) { nx = -nx; nz = -nz; }
          for (let s = 10, k = 0; s < L - 9; s += 14, k++) { const x = A[0] + ex * s + nx * 6, z = A[1] + ez * s + nz * 6, m = k % 4; pat(['planterLong', 'bench', 'planterLong', 'binCity'][m], x, z, nx, nz, { key: m === 1 ? 'e' + a.id + e + '_' + k : null }); }
        }
        // שני דוכנים, שולחנות קפה עם שמשיות
        for (const [u, v, k] of [[-24, 16, 'stallRed'], [-20.5, 16, 'stallBlue'], [24, -17, 'stallGreen']]) { const p = loc(u, v); pat(k, p[0], p[1], -vx * Math.sign(v), -vz * Math.sign(v)); }
        for (const [u, v] of [[20, 14], [23.4, 15.4], [20.8, 18], [-21, -15], [-24.2, -17]]) { const p = loc(u, v); pat(u > 0 ? 'cafeTeal' : 'cafeRed', p[0], p[1], vx, vz); }
        for (const [u, v] of [[27, 6]]) { const p = loc(u, v); pat('bikes', p[0], p[1], ux, uz); }
      }
    }
  }

  // ---------- 5. רחבות סמטה שנשארו ריקות: מול תחנת הכיבוי, ובתחנת הרכבת של העיר העתיקה ----------
  // [סוג, x, z, לאן הפנים x, z]. put מוותר לבד על מקום תפוס (כביש, קיר, דלת, עמוד)
  for (const [k, x, z, fx, fz] of [...mallFurniture(world), ...SPOTS, ...hospitalFurniture(world)]) { const l = Math.hypot(fx, fz) || 1; put(k, x, z, fx / l, fz / l, { pass: true, gap: 0.25, key: 'sp' + Math.round(x) + '_' + Math.round(z) }); }

  // (r6-bikes) אי הדקל: אין לו תפריט ריהוט משלו — מתקני אופניים לאורך הגזע, ליד המרינה והמלון. בכל מקום: המרחק הראשון
  // מציר הגזע שפנוי (לא כביש, לא קיר), בצד המזרחי ואם אין — במערבי
  for (const s of [-270, -214, -120, -20, 80, 250]) {
    spot: for (const sd of [1, -1]) for (let l = 9; l <= 24; l += 1) {
      const [x, z] = palmXZ(s, l * sd);
      if (offRoad(x, z, 0.9) && put('bikes', x, z, -PALM_AXIS.e[0] * sd, -PALM_AXIS.e[1] * sd, { pass: true, gap: 0.25, key: 'palm' + s })) break spot;
    }
  }

  // ---------- 6. מפגשי סמטאות בעיר העתיקה: בפינות שבין הסמטאות — ספסל בין שני עציצים, אדנית או לוח מודעות ----------
  const ends = new Map();
  for (const q of net.E) {
    const pt = q.e.pts, n = pt && pt.length; if (!n || n < 2) continue;
    for (const [id, a, b] of [[q.e.a, pt[0], pt[1]], [q.e.b, pt[n - 1], pt[n - 2]]]) { let l = ends.get(id); if (!l) ends.set(id, (l = [])); l.push({ x: a[0], z: a[1], t: Math.atan2(b[1] - a[1], b[0] - a[0]), hw: q.hw, ok: !!q.alley && q.dist === 'oldtown' }); }
  }
  for (const [id, l] of ends) {
    if (l.length < 3 || l.some((e) => !e.ok)) continue;
    l.sort((a, b) => a.t - b.t);
    l.forEach((a, i) => {
      const b = l[(i + 1) % l.length], gap = (b.t - a.t + Math.PI * 2) % (Math.PI * 2); if (gap < 0.9) return;
      const t = a.t + gap / 2, dx = Math.cos(t), dz = Math.sin(t), d = Math.min(15, Math.max(a.hw, b.hw) / Math.max(0.35, Math.sin(Math.min(gap, Math.PI) / 2)) + 1.5), o = { pass: true, gap: 0.2 };
      const at = (k, s, e = 0) => { // מתרחקים מהמפגש עד שהפריט מחוץ לכביש ולשול
        for (let u = e; u < e + 4; u += 0.6) { const x = a.x + dx * (d + u) - dz * s, z = a.z + dz * (d + u) + dx * s; if (offRoad(x, z, KINDS[k].hl + 1.1)) return put(k, x, z, -dx, -dz, { ...o, key: 'al' + id + '_' + i + '_' + Math.round(s * 10) }); }
        return null;
      }, m = (Number(id) + i * 2) % 4;
      if (m === 0 || gap > 2.6) { at('bench', 0); at('pot', 1.5); at('pot', -1.5); } else if (m === 1) at('planterLong', 0); else if (m === 2) { at('noticeOld', 0, 0.3); at('pot', 1.4); } else { at('planter', 0); at('binOld', 1.2); }
    });
  }

  // ---------- 7. כביש הטבעת: עמודוני סימון לבן־אדום מאחורי המעקה, כל 40 מ' בכל צד ----------
  for (const q of net.E) {
    const D = q.draw; if (q.e.cls !== 'highway' || !D || D.length < 2 || q.e.bridge || q.struct || q.race) continue;
    for (let i = 0, next = 20; i + 1 < D.length; i++) { const p = D[i]; if (p.s < next || p.deck != null) continue; next = p.s + 40; for (const s of [-1, 1]) put('delin', p.x - p.tz * s * (q.hw + 2.2), p.z + p.tx * s * (q.hw + 2.2), -p.tx * s, -p.tz * s, { pass: true, key: 'dl' + q.e.id + '_' + i + '_' + s }); }
  }

  net.benches = benches; // (r3-pedestrians) הולכי הרגל יושבים עליהם (src/systems/peds) — {x, z, y, ang, id}; ‎−z המקומי = לאן פונים
  // "יש כאן ריהוט" — להולכי הרגל שמטיילים ברחבות (peds/sim.js plazaFree)
  occ.trim(); net.furnitureAt = (x, z, r = 0.45) => occ.hit(x, z, 0, r);
  return { count, placed, racks, items: placed.length, ms: t0 ? Math.round(performance.now() - t0) : 0 };
}
const SPOTS = [
  // תחנת הכיבוי: ברז כיבוי, ספסל ועציץ ליד הכבאית, ועוד מעבר לסמטה
  ['planterLong', 1514.4, 1562.6, 1, 0], ['hydrant', 1513.2, 1559.6, 0, -1], ['recycle', 1519.6, 1575.6, -1, 0], ['bench', 1512.2, 1566, 1, 0], ['planter', 1515.4, 1558.4, 0, -1],
  ['planterLong', 1520.4, 1545.2, 0, 1], ['bench', 1524.6, 1544.8, 0, 1], ['planterLong', 1528.6, 1544.4, 0, 1], ['planterLong', 1546.4, 1542.6, 0, 1], ['bench', 1550.6, 1542.2, 0, 1], ['planterLong', 1554.8, 1541.8, 0, 1], ['binCity', 1557.4, 1541.4, 0, 1],
  // תחנת הרכבת של העיר העתיקה: לאורך "סמטת הנפחים", ופינת קפה בצד הרחב
  ['planterLong', 1181.6, 1732, 0.76, 0.65], ['bench', 1178.4, 1735.8, 0.76, 0.65], ['planterLong', 1175.2, 1739.6, 0.76, 0.65], ['bench', 1171.6, 1743.6, 0.76, 0.65],
  ['planterLong', 1190.6, 1743.6, -0.76, -0.65], ['bench', 1187.2, 1747.6, -0.76, -0.65], ['planterLong', 1183.8, 1751.6, -0.76, -0.65], ['binOld', 1181.4, 1754.4, -0.76, -0.65],
  ['cafeTeal', 1194.6, 1750.4, 0, 1], ['cafeRed', 1198.2, 1754.6, 0, 1], ['cafeTeal', 1193.2, 1757.4, 0, 1], ['stallGreen', 1201.6, 1760.4, -1, 0], ['pot', 1190.2, 1761.8, 0, 1],
  ['bench', 1167.4, 1770.6, -0.84, -0.54], ['planterLong', 1164.8, 1774.6, -0.84, -0.54], ['bench', 1162.2, 1778.6, -0.84, -0.54], ['bikes', 1171.4, 1775.8, 0, -1],
];
const RING = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]];
// השם של הסוג באירוע השבירה (city:prop-broken) — הישנים נשארו: bench, bin, hydrant
const FAMILY = { binCity: 'bin', binOld: 'bin', stallRed: 'stall', stallGreen: 'stall', stallBlue: 'stall', cafeRed: 'cafe', cafeTeal: 'cafe', noticeOld: 'notice', noticeCity: 'notice', planterLong: 'planter', busStop: 'busstop', busPole: 'busstop', aboardSale: 'aboard' };
