// ערכת החדרים — בונה הגאומטריה: רשת אחת לכל קומה, עם רשימת אינדקסים נפרדת לכל חדר (כך מציירים רק חדרים שרואים — קריאת ציור אחת).
// מצב "עט": at(x, z, yaw) — כל הציור הבא במרחב המקומי של הרהיט (x ימינה, z אחורה, הפנים אל ‎-z, y מהרצפה).
import * as THREE from 'three';

export class RoomGeo {
  constructor(cap = 20000) {
    this.n = 0; this.cap = cap;
    this.p = new Float32Array(cap * 3); this.no = new Int8Array(cap * 4); this.uv = new Float32Array(cap * 2); this.mt = new Uint8Array(cap * 4); this.ti = new Uint8Array(cap * 4);
    this.rooms = new Map(); this.cur = null; this.ox = 0; this.oz = 0; this.oy = 0; this.c = 1; this.s = 0; this.yaw = 0;
  }
  room(id) { let a = this.rooms.get(id); if (!a) this.rooms.set(id, a = []); this.cur = a; return this; }
  at(x = 0, z = 0, yaw = 0, y = 0) { this.ox = x; this.oz = z; this.oy = y; this.yaw = yaw; this.c = Math.cos(yaw); this.s = Math.sin(yaw); return this; }
  // נקודה מקומית → הקומה
  P(lx, lz) { return [this.ox + lx * this.c - lz * this.s, this.oz + lx * this.s + lz * this.c]; }
  _grow() {
    this.cap *= 2; const g = (a, k, T) => { const b = new T(this.cap * k); b.set(a); return b; };
    this.p = g(this.p, 3, Float32Array); this.no = g(this.no, 4, Int8Array); this.uv = g(this.uv, 2, Float32Array); this.mt = g(this.mt, 4, Uint8Array); this.ti = g(this.ti, 4, Uint8Array);
  }
  v(lx, ly, lz, nx, ny, nz, u, w, m, ao, tint) {
    if (this.n >= this.cap) this._grow();
    const i = this.n++, c = this.c, s = this.s;
    this.p[i * 3] = this.ox + lx * c - lz * s; this.p[i * 3 + 1] = this.oy + ly; this.p[i * 3 + 2] = this.oz + lx * s + lz * c;
    this.no[i * 4] = Math.round((nx * c - nz * s) * 127); this.no[i * 4 + 1] = Math.round(ny * 127); this.no[i * 4 + 2] = Math.round((nx * s + nz * c) * 127);
    this.uv[i * 2] = u / m.tile; this.uv[i * 2 + 1] = w / m.tile;
    this.mt[i * 4] = m.layer; this.mt[i * 4 + 1] = m.gloss; this.mt[i * 4 + 2] = m.glow; this.mt[i * 4 + 3] = m.kind;
    this.ti[i * 4] = Math.min(255, m.r * tint); this.ti[i * 4 + 1] = Math.min(255, m.g * tint); this.ti[i * 4 + 2] = Math.min(255, m.b * tint); this.ti[i * 4 + 3] = Math.round(ao * 255);
    return i;
  }
  tri(a, b, c) { this.cur.push(a, b, c); }
  // מרובע a,b,c,d (נגד השעון מול הנורמל); uv — [[u,v]×4] במטרים; ao — מספר או [4]
  quad(a, b, c, d, n, m, uv, ao = 1, tint = 1) {
    const A = Array.isArray(ao);
    const i0 = this.v(a[0], a[1], a[2], n[0], n[1], n[2], uv[0][0], uv[0][1], m, A ? ao[0] : ao, tint);
    this.v(b[0], b[1], b[2], n[0], n[1], n[2], uv[1][0], uv[1][1], m, A ? ao[1] : ao, tint);
    this.v(c[0], c[1], c[2], n[0], n[1], n[2], uv[2][0], uv[2][1], m, A ? ao[2] : ao, tint);
    this.v(d[0], d[1], d[2], n[0], n[1], n[2], uv[3][0], uv[3][1], m, A ? ao[3] : ao, tint);
    this.cur.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }
  /** תיבה: מרכז (x,z), תחתית y, מידות w (x) · h (y) · d (z). o: {bev — שיפוע קצוות עליונים (מ'), top — חומר אחר למעלה, front — חומר אחר לפנים, bottom, noTop, ao, open} */
  box(x, y, z, w, h, d, m, o = null) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h;
    const b = o && o.bev ? Math.min(o.bev, w * 0.3, d * 0.3, h * 0.6) : 0, ys = y1 - b;
    const lo = o && o.ao != null ? o.ao : y < 0.12 ? 0.72 : 0.92;
    const ao = [lo, lo, 1, 1], F = (o && o.front) || m, T = (o && o.top) || m;
    const yv0 = y, yv1 = ys;
    // ‎-z (הפנים)
    this.quad([x1, y, z0], [x0, y, z0], [x0, ys, z0], [x1, ys, z0], [0, 0, -1], F, [[0, yv0], [w, yv0], [w, yv1], [0, yv1]], ao);
    this.quad([x0, y, z1], [x1, y, z1], [x1, ys, z1], [x0, ys, z1], [0, 0, 1], (o && o.back) || m, [[0, yv0], [w, yv0], [w, yv1], [0, yv1]], ao);
    this.quad([x0, y, z0], [x0, y, z1], [x0, ys, z1], [x0, ys, z0], [-1, 0, 0], m, [[0, yv0], [d, yv0], [d, yv1], [0, yv1]], ao);
    this.quad([x1, y, z1], [x1, y, z0], [x1, ys, z0], [x1, ys, z1], [1, 0, 0], m, [[0, yv0], [d, yv0], [d, yv1], [0, yv1]], ao);
    if (!(o && o.noTop)) this.quad([x0 + b, y1, z1 - b], [x1 - b, y1, z1 - b], [x1 - b, y1, z0 + b], [x0 + b, y1, z0 + b], [0, 1, 0], T, [[0, 0], [w, 0], [w, d], [0, d]], 1);
    if (b > 0) {
      const q = 0.707;
      this.quad([x1, ys, z0], [x0, ys, z0], [x0 + b, y1, z0 + b], [x1 - b, y1, z0 + b], [0, q, -q], T, [[0, 0], [w, 0], [w, b], [0, b]], 1, 1.06);
      this.quad([x0, ys, z1], [x1, ys, z1], [x1 - b, y1, z1 - b], [x0 + b, y1, z1 - b], [0, q, q], T, [[0, 0], [w, 0], [w, b], [0, b]], 1, 1.06);
      this.quad([x0, ys, z0], [x0, ys, z1], [x0 + b, y1, z1 - b], [x0 + b, y1, z0 + b], [-q, q, 0], T, [[0, 0], [d, 0], [d, b], [0, b]], 1, 1.06);
      this.quad([x1, ys, z1], [x1, ys, z0], [x1 - b, y1, z0 + b], [x1 - b, y1, z1 - b], [q, q, 0], T, [[0, 0], [d, 0], [d, b], [0, b]], 1, 1.06);
    }
    if (o && o.bottom) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], m, [[0, 0], [w, 0], [w, d], [0, d]], 0.8);
  }
  /** גליל אנכי: מרכז, רדיוס תחתון/עליון, גובה, צלעות */
  cyl(x, y, z, r0, r1, h, m, seg = 12, o = null) {
    const y1 = y + h, sl = Math.atan2(r0 - r1, h), cy = Math.cos(sl), sy = Math.sin(sl), lo = y < 0.12 ? 0.72 : 0.95, T = (o && o.top) || m;
    const ring = [];
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), u = a * Math.max(r0, r1); ring.push([this.v(x + c * r0, y, z + s * r0, c * cy, sy, s * cy, u, y, m, lo, 1), this.v(x + c * r1, y1, z + s * r1, c * cy, sy, s * cy, u, y1, m, 1, 1)]); }
    for (let i = 0; i < seg; i++) { const [a, b] = ring[i], [c, d] = ring[i + 1]; this.cur.push(a, b, d, a, d, c); }
    if (r1 > 0.004 && !(o && o.noTop)) { const c0 = this.v(x, y1, z, 0, 1, 0, 0, 0, T, 1, 1), f = this.n; for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; this.v(x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1, 0, 1, 0, Math.cos(a) * r1, Math.sin(a) * r1, T, 1, 1); } for (let i = 0; i < seg; i++) this.cur.push(c0, f + i + 1, f + i); }
    if (o && o.bottom) { const c0 = this.v(x, y, z, 0, -1, 0, 0, 0, m, 0.85, 1), f = this.n; for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; this.v(x + Math.cos(a) * r0, y, z + Math.sin(a) * r0, 0, -1, 0, Math.cos(a) * r0, Math.sin(a) * r0, m, 0.85, 1); } for (let i = 0; i < seg; i++) this.cur.push(c0, f + i, f + i + 1); }
  }
  /** מוט בין שתי נקודות (עגול, seg צלעות) */
  rod(a, b, r, m, seg = 6) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1, D = [dx / L, dy / L, dz / L];
    const up = Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let U = [D[1] * up[2] - D[2] * up[1], D[2] * up[0] - D[0] * up[2], D[0] * up[1] - D[1] * up[0]]; const ul = Math.hypot(...U) || 1; U = U.map((q) => q / ul);
    const W = [D[1] * U[2] - D[2] * U[1], D[2] * U[0] - D[0] * U[2], D[0] * U[1] - D[1] * U[0]];
    const ring = [];
    for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), n = [U[0] * c + W[0] * s, U[1] * c + W[1] * s, U[2] * c + W[2] * s]; ring.push([this.v(a[0] + n[0] * r, a[1] + n[1] * r, a[2] + n[2] * r, n[0], n[1], n[2], i * 0.1, 0, m, 1, 1), this.v(b[0] + n[0] * r, b[1] + n[1] * r, b[2] + n[2] * r, n[0], n[1], n[2], i * 0.1, L, m, 1, 1)]); }
    for (let i = 0; i < seg; i++) { const [p, q] = ring[i], [s, t] = ring[i + 1]; this.cur.push(p, s, t, p, t, q); }
  }
  /** כדור / אליפסואיד */
  ball(x, y, z, rx, ry, rz, m, seg = 12, rows = 8) {
    const f = this.n;
    for (let j = 0; j <= rows; j++) { const p = (j / rows) * Math.PI, sp = Math.sin(p), cp = Math.cos(p); for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); const n = [sp * c / rx, cp / ry, sp * s / rz], l = Math.hypot(...n) || 1; this.v(x + sp * c * rx, y + cp * ry, z + sp * s * rz, n[0] / l, n[1] / l, n[2] / l, a * rx, y + cp * ry, m, 0.8 + 0.2 * (cp * 0.5 + 0.5), 1); } }
    const w = seg + 1; for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = f + j * w + i; this.cur.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); }
  }
  /** משטח אנכי דק (תמונה, מסך, לוח): מרכז (x,z), תחתית y, פונה אל ‎-z המקומי */
  plane(x, y, z, w, h, m, o = null) { const u0 = (o && o.u) || 0; this.quad([x + w / 2, y, z], [x - w / 2, y, z], [x - w / 2, y + h, z], [x + w / 2, y + h, z], [0, 0, -1], m, [[u0, y], [u0 + w, y], [u0 + w, y + h], [u0, y + h]], (o && o.ao) || 1); }
  /** משטח אופקי */
  flat(x0, z0, x1, z1, y, m, up = true, ao = 1) {
    if (up) this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], m, [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], ao);
    else this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], m, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], ao);
  }
  /** rects — החדרים [{id, x0, z0, x1, z1}]: מה שחדר אחד צייר בתוך השטח של חדר אחר שייך לשניהם ('#א|ב'), כדי שלא ייעלם כשרואים רק אחד מהם */
  build(rects = null) {
    if (rects && rects.length > 1) for (const [id, a] of [...this.rooms]) {
      const own = rects.find((r) => r.id === id); if (!own) continue; const P = this.p, keep = [], over = new Map(), M = 0.15;
      for (let i = 0; i < a.length; i += 3) {
        const x = (P[a[i] * 3] + P[a[i + 1] * 3] + P[a[i + 2] * 3]) / 3, z = (P[a[i] * 3 + 2] + P[a[i + 1] * 3 + 2] + P[a[i + 2] * 3 + 2]) / 3; let k = null;
        if (x < own.x0 - M || x > own.x1 + M || z < own.z0 - M || z > own.z1 + M) for (const r of rects) if (r !== own && x > r.x0 + M && x < r.x1 - M && z > r.z0 + M && z < r.z1 - M) { k = '#' + id + '|' + r.id; break; }
        if (!k) keep.push(a[i], a[i + 1], a[i + 2]); else { let b = over.get(k); if (!b) over.set(k, b = []); b.push(a[i], a[i + 1], a[i + 2]); }
      }
      if (over.size) { this.rooms.set(id, keep); for (const [k, b] of over) { const c = this.rooms.get(k); if (c) for (const v of b) c.push(v); else this.rooms.set(k, b); } }
    }
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.no.slice(0, n * 4), 4, true));
    g.setAttribute('aUv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setAttribute('aMat', new THREE.BufferAttribute(this.mt.slice(0, n * 4), 4, true));
    g.setAttribute('aTint', new THREE.BufferAttribute(this.ti.slice(0, n * 4), 4, true));
    let total = 0; for (const a of this.rooms.values()) total += a.length;
    const T = n > 65535 ? Uint32Array : Uint16Array, all = new T(total), ranges = new Map();
    let o = 0; for (const [id, a] of this.rooms) { all.set(a, o); ranges.set(id, [o, a.length]); o += a.length; }
    const draw = new T(all); const ix = new THREE.BufferAttribute(draw, 1); ix.setUsage(THREE.DynamicDrawUsage);
    g.setIndex(ix); g.computeBoundingSphere();
    this.p = this.no = this.uv = this.mt = this.ti = null; this.rooms.clear();
    let key = '*';
    return {
      geo: g, tris: total / 3,
      // מציגים רק את החדרים שב-ids (Set), ומה ששייך לשני חדרים ('#א|ב') כשרואים אחד מהם — מעתיקים את האינדקסים שלהם לתחילת המאגר
      show(ids) {
        const k = [...ids].sort().join(','); if (k === key) return false; key = k;
        let w = 0; for (const [id, [a, len]] of ranges) if (id === '*' || ids.has(id) || (id[0] === '#' && id.slice(1).split('|').some((q) => ids.has(q)))) { draw.set(all.subarray(a, a + len), w); w += len; }
        ix.clearUpdateRanges(); ix.addUpdateRange(0, w); ix.needsUpdate = true; g.setDrawRange(0, w); return true;
      },
    };
  }
}
