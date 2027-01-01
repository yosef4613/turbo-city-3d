// שירותי הקרקע — הציור: גאומטריות שנבנות בקוד (קופסאות קטומות, פרופילים, גלילים; צבעי קודקוד), בלי קבצים.
// "ערכה" = InstancedMesh אחד לכמה סוגים. r8-story-c: "שליפת קודקודים" — הגאומטריה של כל סוג היא שורה במרקם נתונים, והמופע
// (iKind) שולף רק את שלו. קודם כל מופע עיבד גם את הקודקודים של כל שאר הסוגים בערכה (מכווצים לנקודה); עכשיו אותה מכסת
// משולשים למופע הולכת כולה לדגם אחד — דגמים מפורטים פי 3–4, באותן קריאות ציור: כל הכלים — שתיים, החלקים הנעים — שתיים,
// העובדים — אחת, המזוודות — אחת, והצללים הרכים — אחת.
// לכל קודקוד גם חומר: חספוס (זכוכית/כרום מבריקים), מתכתיות, וזוהר (פנסים ומשואות — נדלקים בלילה, uNight).
// מערכת מקומית של כל דבר: ‎-Z קדימה, ‎+X ימינה, Y למעלה, המרכז על הקרקע (כמו המטוסים).
import * as THREE from 'three';
import { VEH } from './plan.js';

const C = {
  white: '#eef1f3', white2: '#d6dce1', grey: '#9aa3ab', dark: '#2b3138', tyre: '#1c1f23', glass: '#33506a',
  yellow: '#e8b92b', yellow2: '#b88c16', blue: '#2f6fb6', red: '#c8352e', orange: '#e47a24', chrome: '#c7ced4', lamp: '#fff4d0',
  belt: '#16191c', alu: '#b9c0c6', canopy: '#2e3640', amber: '#ffb020',
  tail: '#b3201c', trim: '#3c444c', rim: '#aab2b9', plate: '#f0c419', wand: '#ff8a1e',
};
const hex = (h) => new THREE.Color(h);
// חומר לפי הצבע: [חספוס, מתכתיות, זוהר]
const MAT = { [C.glass]: [0.08, 0.35, 0], [C.chrome]: [0.22, 0.85, 0], [C.alu]: [0.34, 0.6, 0], [C.tyre]: [0.92, 0, 0], [C.lamp]: [0.2, 0, 1], [C.amber]: [0.25, 0, 1], [C.tail]: [0.25, 0, 0.8], [C.wand]: [0.4, 0, 1] };
const PAINT = [0.42, 0.08, 0];

const TEXW = 512; // קודקודים בשורה של המרקם (×3 טקסלים = 1536, בטווח של כל כרטיס)
/** בונה גאומטריה מקופסאות/גלילים, עם צבע וסוג לכל קודקוד */
class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.i = []; this.m = []; this.kind = 0; this.mt = PAINT; }
  _v(x, y, z, nx, ny, nz, col) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); this.k.push(this.kind); this.m.push(this.mt[0], this.mt[1], this.mt[2]); return this.p.length / 3 - 1; }
  /** קופסה: מרכז (x, y תחתית, z), מידות (sx רוחב, sy גובה, sz אורך), סיבוב סביב Y */
  box(x, y, z, sx, sy, sz, color, ry = 0, rx = 0) {
    const col = this._c(color);
    const hx = sx / 2, hz = sz / 2;
    const cy = Math.cos(ry), sy_ = Math.sin(ry), cx = Math.cos(rx), sx_ = Math.sin(rx);
    const T = (a, b, c) => { // מקומי → (x,y,z): קודם rx סביב X (בגובה התחתית), אחר כך ry
      const b2 = b * cx - c * sx_, c2 = b * sx_ + c * cx;
      return [x + a * cy + c2 * sy_, y + b2, z - a * sy_ + c2 * cy];
    };
    const N = (a, b, c) => { const b2 = b * cx - c * sx_, c2 = b * sx_ + c * cx; return [a * cy + c2 * sy_, b2, -a * sy_ + c2 * cy]; };
    const F = [
      [[1, 0, 0], [[hx, 0, hz], [hx, 0, -hz], [hx, sy, -hz], [hx, sy, hz]]],
      [[-1, 0, 0], [[-hx, 0, -hz], [-hx, 0, hz], [-hx, sy, hz], [-hx, sy, -hz]]],
      [[0, 1, 0], [[-hx, sy, hz], [hx, sy, hz], [hx, sy, -hz], [-hx, sy, -hz]]],
      [[0, -1, 0], [[-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz]]],
      [[0, 0, 1], [[-hx, 0, hz], [hx, 0, hz], [hx, sy, hz], [-hx, sy, hz]]],
      [[0, 0, -1], [[hx, 0, -hz], [-hx, 0, -hz], [-hx, sy, -hz], [hx, sy, -hz]]],
    ];
    for (const [nn, q] of F) {
      const nw = N(...nn);
      const shade = 0.82 + 0.18 * Math.max(0, nw[1]) + (nn[2] !== 0 ? 0.05 : 0);
      const cc = col.clone().multiplyScalar(shade);
      const ids = q.map((v) => { const w = T(...v); return this._v(w[0], w[1], w[2], nw[0], nw[1], nw[2], cc); });
      this.i.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
    }
    return this;
  }
  /** גליל לאורך ציר X (גלגלים) או Z (מכל): מרכז, רדיוס, אורך */
  cyl(x, y, z, r, len, axis, color, seg = 8, caps = true) {
    const col = this._c(color);
    const base = this.p.length / 3;
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      for (const e of [-0.5, 0.5]) {
        if (axis === 'x') this._v(x + e * len, y + ca * r, z + sa * r, 0, ca, sa, col);
        else this._v(x + ca * r, y + sa * r, z + e * len, ca, sa, 0, col);
      }
    }
    for (let s = 0; s < seg; s++) { const a = base + s * 2; this.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    // מכסים
    if (caps) for (const e of [-0.5, 0.5]) {
      const c0 = axis === 'x' ? this._v(x + e * len, y, z, Math.sign(e), 0, 0, col.clone().multiplyScalar(0.8)) : this._v(x, y, z + e * len, 0, 0, Math.sign(e), col.clone().multiplyScalar(0.9));
      const ring = [];
      for (let s = 0; s < seg; s++) {
        const a = (s / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        ring.push(axis === 'x' ? this._v(x + e * len, y + ca * r, z + sa * r, Math.sign(e), 0, 0, col.clone().multiplyScalar(0.8)) : this._v(x + ca * r, y + sa * r, z + e * len, 0, 0, Math.sign(e), col.clone().multiplyScalar(0.9)));
      }
      for (let s = 0; s < seg; s++) { const a = ring[s], b = ring[(s + 1) % seg]; if (e > 0) this.i.push(c0, a, b); else this.i.push(c0, b, a); }
    }
    return this;
  }
  _c(color) { if (typeof color !== 'string') return color; this.mt = MAT[color] || PAINT; return hex(color); }
  /** מצולע שטוח (מניפה) שפונה הלאה מהנקודה o (או בכיוון n) */
  face(pts, color, o, dir) {
    const col = this._c(color), [a, b, c] = pts;
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const d = dir || [a[0] + c[0] - 2 * o[0], a[1] + c[1] - 2 * o[1], a[2] + c[2] - 2 * o[2]], flip = nx * d[0] + ny * d[1] + nz * d[2] < 0;
    if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    const cc = col.clone().multiplyScalar(0.84 + 0.16 * Math.max(0, ny)), id = pts.map((p) => this._v(p[0], p[1], p[2], nx, ny, nz, cc));
    for (let k = 1; k < pts.length - 1; k++) if (flip) this.i.push(id[0], id[k + 1], id[k]); else this.i.push(id[0], id[k], id[k + 1]);
    return this;
  }
  /** גוף קמור מטבעות (כל טבעת — אותו מספר נקודות), עם מכסים */
  loft(rings, color, caps = 3) {
    const o = [0, 0, 0]; let n = 0; for (const r of rings) for (const p of r) { o[0] += p[0]; o[1] += p[1]; o[2] += p[2]; n++; } o[0] /= n; o[1] /= n; o[2] /= n;
    for (let q = 0; q < rings.length - 1; q++) { const a = rings[q], b = rings[q + 1]; for (let k = 0; k < a.length; k++) { const j = (k + 1) % a.length; this.face([a[k], a[j], b[j], b[k]], color, o); } }
    if (caps & 1) this.face(rings[0], color, o); if (caps & 2) this.face(rings[rings.length - 1], color, o);
    return this;
  }
  /** קופסה עם פינות אנכיות ושפה עליונה קטומות (y — התחתית) */
  cbox(x, y, z, sx, sy, sz, color, ch = 0.06) {
    const R = (yy, k) => { const a = sx / 2 - k, c = sz / 2 - k; return [[a, yy, c - ch], [a, yy, -c + ch], [a - ch, yy, -c], [-a + ch, yy, -c], [-a, yy, -c + ch], [-a, yy, c - ch], [-a + ch, yy, c], [a - ch, yy, c]].map((p) => [p[0] + x, p[1], p[2] + z]); };
    return this.loft([R(y, 0), R(y + sy - ch, 0), R(y + sy, ch)], color, 2);
  }
  /** פרופיל צד קמור [[z, y]…] ברוחב w, עם שפות קטומות בצדדים */
  prof(pts, w, color, ch = 0.06, x = 0) {
    const cz = pts.reduce((q, p) => q + p[0], 0) / pts.length, cy = pts.reduce((q, p) => q + p[1], 0) / pts.length;
    const R = (xx, k) => pts.map((p) => { const dz = cz - p[0], dy = cy - p[1], l = Math.hypot(dz, dy) || 1; return [x + xx, p[1] + dy / l * k, p[0] + dz / l * k]; });
    return this.loft([R(-w / 2, ch), R(-w / 2 + ch, 0), R(w / 2 - ch, 0), R(w / 2, ch)], color, 3);
  }
  /** מדבקה: מלבן דק על דופן — צד (sd = ±1, x הדופן), אחורי/קדמי (sd = ±1, z) */
  side(x, y0, y1, z0, z1, color, sk = 0) { return this.face([[x, y0, z0], [x, y0, z1], [x, y1, z1 - sk], [x, y1, z0 + sk]], color, null, [Math.sign(x), 0, 0]); }
  end(z, x0, x1, y0, y1, color, dir = Math.sign(z)) { return this.face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], color, null, [0, 0, dir]); }
  /** גלגל: צמיג עגול, חישוק בהיר שקוע וטבור (רק מהצד החיצוני) */
  wheel(x, z, r, w, sd, seg = 10) {
    const X = x + sd * w / 2, ri = r * 0.6, P = (rr, s, xx) => { const a = (s / seg) * Math.PI * 2; return [xx, r + Math.cos(a) * rr, z + Math.sin(a) * rr]; };
    this.cyl(x, r, z, r, w, 'x', C.tyre, seg, false);
    for (let s = 0; s < seg; s++) {
      this.face([P(r, s, X), P(r, s + 1, X), P(ri, s + 1, X + sd * 0.015), P(ri, s, X + sd * 0.015)], C.tyre, null, [sd, 0, 0]);
      this.face([P(ri, s, X + sd * 0.015), P(ri, s + 1, X + sd * 0.015), P(ri * 0.38, s + 0.5, X - sd * 0.05)], s % 2 ? C.rim : C.chrome, null, [sd, 0, 0]);
    }
    return this.face([0, 1, 2, 3, 4, 5].map((s) => P(ri * 0.45, s * seg / 6, X - sd * 0.03)), C.trim, null, [sd, 0, 0]);
  }
  /** סרנים במקומות zs; כנף כהה מעל כל גלגל (arch) */
  axles(zs, wid, r, w = 0.28, arch = true, seg = 10) {
    for (const z of zs) for (const sd of [-1, 1]) {
      this.wheel(sd * (wid / 2 - w / 2), z, r, w, sd, seg);
      if (arch) for (let k = 0; k < 4; k++) { // קשת הכנף: רצועה צרה מעל הגלגל
        const X = sd * (wid / 2 + 0.03), xi = sd * (wid / 2 - w), P = (q, rr, x) => { const a = 0.25 + q * 2.64 / 4; return [x, r + Math.sin(a) * rr, z + Math.cos(a) * rr]; };
        this.face([P(k, r * 1.12, X), P(k + 1, r * 1.12, X), P(k + 1, r * 1.3, X), P(k, r * 1.3, X)], C.trim, null, [sd, 0, 0]);
        this.face([P(k, r * 1.3, X), P(k + 1, r * 1.3, X), P(k + 1, r * 1.3, xi), P(k, r * 1.3, xi)], C.trim, [0, r, z]);
      }
    }
    return this;
  }
  /** משואה כתומה עגולה על בסיס */
  beacon(x, y, z) { this.box(x, y, z, 0.2, 0.05, 0.2, C.dark); this.vcyl(x, y + 0.05, z, 0.085, 0.15, C.amber, 6); return this; }
  vcyl(x, y, z, r, h, color, seg = 8) { const R = (yy, rr) => Array.from({ length: seg }, (_, s) => [x + Math.cos(s / seg * 6.2832) * rr, yy, z + Math.sin(s / seg * 6.2832) * rr]); return this.loft([R(y, r), R(y + h, r * 0.9)], color, 2); }
  /** מוט בין שתי נקודות (חתך מרובע) */
  rod(a, b, t, color) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = Math.abs(d[1]) > Math.abs(d[0]) + Math.abs(d[2]), h = t / 2;
    const R = (p) => (v ? [[-h, 0, -h], [h, 0, -h], [h, 0, h], [-h, 0, h]] : Math.abs(d[0]) > Math.abs(d[2]) ? [[0, -h, -h], [0, h, -h], [0, h, h], [0, -h, h]] : [[-h, -h, 0], [h, -h, 0], [h, h, 0], [-h, h, 0]]).map((q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]]);
    return this.loft([R(a), R(b)], color, 0);
  }
  /** מכל עגול: טבעות לאורך Z עם נורמלים חלקים */
  barrel(rings, color, caps = true) {
    const col = this._c(color), n = rings[0].length, cy = rings[0].reduce((q, p) => q + p[1], 0) / n, last = rings.length - 1;
    const id = rings.map((r, q) => r.map((p) => { const l = Math.hypot(p[0], p[1] - cy), e = !caps ? 0 : q < 2 ? -1 : q > last - 2 ? 1 : 0, nz = e * (q === 0 || q === last ? 1.6 : 0.8), k = Math.hypot(1, nz); return this._v(p[0], p[1], p[2], p[0] / l / k, (p[1] - cy) / l / k, nz / k, col); }));
    for (let q = 0; q < last; q++) for (let k = 0; k < n; k++) { const j = (k + 1) % n; this.i.push(id[q][k], id[q][j], id[q + 1][k], id[q][j], id[q + 1][j], id[q + 1][k]); }
    if (caps) { this.face(rings[0], color, null, [0, 0, -1]); this.face(rings[last], color, null, [0, 0, 1]); }
    return this;
  }
  /** אבק ואוויר חסום ליד הקרקע: מכהה את החלק התחתון */
  ground(k, y1) { for (let i = 0; i < this.p.length / 3; i++) { const t = Math.min(1, Math.max(0, this.p[i * 3 + 1] / y1)), f = k + (1 - k) * t; for (let c = 0; c < 3; c++) this.c[i * 3 + c] *= f; } }
  /** גאומטריה רגילה עם אינדקס (בלי שליפה מהמרקם) — לחניון המטוסים */
  plain() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); return g;
  }
  /** רצף לכל סוג במרקם; 3 טקסלים לקודקוד: (מקום, זוהר) · (נורמל, חספוס) · (צבע, מתכתיות). בלי אינדקס */
  pull(kinds) {
    const per = Array.from({ length: kinds }, () => []);
    for (const i of this.i) per[this.k[i]].push(i);
    const n = Math.max(...per.map((l) => l.length)), W = TEXW * 3, H = Math.ceil(n * kinds / TEXW), data = new Float32Array(W * H * 4);
    per.forEach((l, k) => l.forEach((i, j) => {
      const o = (k * n + j) * 12, p = i * 3;
      data.set([this.p[p], this.p[p + 1], this.p[p + 2], this.m[p + 2], this.n[p], this.n[p + 1], this.n[p + 2], this.m[p], this.c[p], this.c[p + 1], this.c[p + 2], this.m[p + 1]], o);
    }));
    const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
    tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); // רק מספר הקודקודים; המקום נשלף
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); // המופעים מפוזרים — לא חותכים לפי הגאומטריה
    g.userData = { tex, n, tris: per.map((l) => l.length / 3) };
    return g;
  }
}

// ---------- הכלים ----------
// תא נהג של משאית: פרופיל עם שמשה נטויה, חלונות צד, דלתות, מראות, פנסים, סבכה, פגוש ומשואה. z — הקצה הקדמי
function truckCab(b, z, w, y0, h, len, col, stripe) {
  const zf = z, zb = z + len, ym = y0 + h * 0.5, yt = y0 + h, sl = 0.24;
  b.prof([[zb, y0], [zf, y0], [zf, ym], [zf + sl, yt - 0.06], [zf + sl + 0.12, yt], [zb, yt]], w, col, 0.07);
  const gl = (y) => zf + sl * (y - ym) / (yt - 0.06 - ym) - 0.012, a = ym + 0.05, c = yt - 0.14, hw = w / 2;
  b.face([[-hw + 0.12, a, gl(a)], [hw - 0.12, a, gl(a)], [hw - 0.18, c, gl(c)], [-hw + 0.18, c, gl(c)]], C.glass, null, [0, 0, -1]);
  for (const sd of [-1, 1]) {
    const X = sd * (hw + 0.008);
    b.face([[X, ym + 0.02, zf + 0.22], [X, ym + 0.02, zb - 0.3], [X, yt - 0.18, zb - 0.3], [X, yt - 0.18, zf + 0.42]], C.glass, null, [sd, 0, 0]);
    b.side(X, y0 + 0.08, yt - 0.12, zb - 0.24, zb - 0.215, C.trim); b.side(X, y0 + 0.08, ym, zf + 0.16, zf + 0.185, C.trim);  // קווי הדלת
    b.side(X + sd * 0.004, ym - 0.16, ym - 0.1, zb - 0.5, zb - 0.32, C.dark);                                             // ידית
    if (stripe) b.side(X + sd * 0.002, ym - 0.34, ym - 0.2, zf + 0.1, zb - 0.08, stripe);
    b.rod([sd * (hw - 0.03), yt - 0.3, zf + 0.3], [sd * (hw + 0.2), yt - 0.34, zf + 0.1], 0.035, C.dark); b.box(sd * (hw + 0.2), yt - 0.74, zf + 0.08, 0.13, 0.42, 0.07, C.dark); // מראה
    b.end(zf - 0.012, sd * hw - sd * 0.52, sd * hw - sd * 0.1, y0 + 0.2, y0 + 0.42, C.trim, -1);
    b.end(zf - 0.02, sd * hw - sd * 0.47, sd * hw - sd * 0.2, y0 + 0.23, y0 + 0.39, C.lamp, -1); b.end(zf - 0.02, sd * hw - sd * 0.18, sd * hw - sd * 0.11, y0 + 0.23, y0 + 0.39, C.amber, -1);
    b.box(sd * (hw - 0.14), y0 - 0.2, zf + len * 0.55, 0.3, 0.05, 0.5, C.trim);                                          // מדרגה
  }
  for (let k = 0; k < 3; k++) b.end(zf - 0.014, -hw + 0.62, hw - 0.62, y0 + 0.2 + k * 0.1, y0 + 0.26 + k * 0.1, C.dark, -1);
  b.box(0, y0 - 0.2, zf + 0.02, w * 0.98, 0.26, 0.26, C.trim); b.end(zf - 0.12, -0.26, 0.26, y0 - 0.13, y0 - 0.01, C.plate, -1);
  for (const x of [-0.3, 0.35]) b.rod([x, a - 0.01, gl(a) - 0.02], [x + 0.38, a + 0.3, gl(a + 0.3) - 0.02], 0.025, C.dark);                 // מגבים
  b.beacon(0, yt, zf + len * 0.55);
}
// ירכתיים: פנסים אחוריים, לוחית ופסי אזהרה אדום־לבן. z — הדופן האחורי
function tail(b, z, w, y, warn = true) {
  for (const sd of [-1, 1]) { const x = sd * (w / 2 - 0.3); b.end(z + 0.012, x - 0.2, x + 0.2, y - 0.02, y + 0.2, C.dark, 1); b.end(z + 0.02, x - 0.17, x - 0.02, y + 0.01, y + 0.17, C.tail, 1); b.end(z + 0.02, x + 0.01, x + 0.08, y + 0.01, y + 0.17, C.amber, 1); b.end(z + 0.02, x + 0.1, x + 0.17, y + 0.01, y + 0.17, C.lamp, 1); }
  b.end(z + 0.015, -0.26, 0.26, y + 0.02, y + 0.15, C.plate, 1);
  if (warn) hazard(b, z + 0.013, w * 0.94, y - 0.24, y - 0.08, 10, C.red, C.white, 1);
}
// פסים אלכסוניים על דופן קדמי/אחורי
function hazard(b, z, w, y0, y1, n, c1, c2, dir) {
  const s = w / n, k = s * 0.45;
  for (let i = 0; i < n; i++) { const x = -w / 2 + i * s, a = i ? k : 0, c = i < n - 1 ? k : 0; b.face([[x - a / 2, y0, z], [x + s - c / 2, y0, z], [x + s + c / 2, y1, z], [x + a / 2, y1, z]], i % 2 ? c2 : c1, null, [0, 0, dir]); }
}
export const VEH_S = ['tug', 'belt', 'gpu', 'push'];
export const VEH_L = ['fuel', 'cater', 'stairs', 'bus'];
function buildVehicles(which, raw = false) {
  const b = new Builder();
  const on = (k) => { const i = which.indexOf(k); if (i < 0) return false; b.kind = i; return true; };
  // 0 טרקטור מזוודות: מכסה מנוע משופע, מושב, הגה, מסגרת בטיחות וחופה
  if (on('tug')) {
    const { L, W } = VEH.tug, F = -L / 2, B = L / 2;
    b.prof([[B, 0.3], [F + 0.05, 0.3], [F, 0.42], [F, 0.62], [B, 0.62]], W, C.yellow, 0.05);
    b.prof([[F + 1.1, 0.6], [F + 0.02, 0.6], [F + 0.04, 0.98], [F + 0.22, 1.12], [F + 1.1, 1.2]], W * 0.84, C.yellow, 0.07);
    b.prof([[F + 1.22, 0.6], [F + 1.08, 0.6], [F + 1.08, 1.3], [F + 1.22, 1.24]], W * 0.8, C.dark, 0.03);                 // לוח המחוונים
    b.cbox(0, 0.62, B - 0.45, W * 0.96, 0.42, 0.85, C.yellow2, 0.05);
    b.cbox(0, 0.62, 0.32, 0.62, 0.36, 0.5, C.dark, 0.06); b.prof([[0.72, 0.9], [0.56, 0.9], [0.62, 1.5], [0.74, 1.5]], 0.58, C.dark, 0.05); // מושב וגב
    b.rod([0, 1.18, F + 1.2], [0, 1.36, F + 1.45], 0.05, C.dark); b.box(0, 1.34, F + 1.47, 0.38, 0.04, 0.05, C.dark); b.box(0, 1.34, F + 1.47, 0.05, 0.04, 0.34, C.dark); // הגה
    for (const sx of [-1, 1]) {
      const x = sx * (W / 2 - 0.08);
      b.rod([x, 0.62, F + 1.05], [x * 0.94, 1.9, F + 1.3], 0.06, C.dark); b.rod([x, 1.0, B - 0.12], [x * 0.94, 1.9, B - 0.3], 0.06, C.dark);
      b.end(F - 0.012, sx * 0.52 - 0.13, sx * 0.52 + 0.13, 0.72, 0.9, C.trim, -1); b.end(F - 0.016, sx * 0.52 - 0.1, sx * 0.52 + 0.1, 0.74, 0.88, C.lamp, -1);
      b.side(sx * (W / 2 + 0.006), 0.42, 0.5, F + 0.9, B - 0.75, C.dark);
      for (let k = 0; k < 3; k++) b.side(sx * (W * 0.42 + 0.006), 0.74 + k * 0.1, 0.79 + k * 0.1, F + 0.35, F + 0.8, C.dark);  // תריסי המנוע
    }
    for (let k = 0; k < 3; k++) b.end(F + 0.008 + k * 0.006, -0.34, 0.34, 0.7 + k * 0.09, 0.75 + k * 0.09, C.dark, -1);
    b.cbox(0, 1.88, (F + 1.3 + B - 0.3) / 2, W, 0.09, B - 0.3 - F - 1.3 + 0.35, C.canopy, 0.04); b.beacon(0, 1.96, B - 0.45);
    hazard(b, B + 0.012, W * 0.92, 0.68, 0.84, 8, C.dark, C.yellow, 1);
    for (const sx of [-1, 1]) b.end(B + 0.014, sx * 0.58 - 0.08, sx * 0.58 + 0.08, 0.88, 0.99, C.tail, 1);
    b.box(0, 0.34, B + 0.12, 0.26, 0.08, 0.28, C.dark); b.vcyl(0, 0.42, B + 0.18, 0.035, 0.12, C.chrome, 6);                  // וו גרירה
    b.axles([-L * 0.32, L * 0.32], W + 0.06, 0.3, 0.24);
  }
  // 1 מסוע — השלדה (המסוע עצמו בחלקים): נמוכה, תא נהג פתוח משמאל מאחור, רגלי הרמה
  if (on('belt')) {
    const { L, W } = VEH.belt, F = -L / 2, B = L / 2, cz = B - 1.1, cx = -W / 2 + 0.44;
    b.prof([[B, 0.32], [F + 0.25, 0.32], [F, 0.46], [F, 0.66], [B, 0.74]], W, C.white, 0.06);
    b.cbox(0, 0.7, 0.2, W * 0.5, 0.14, L * 0.8, C.trim, 0.03);
    b.cbox(cx, 0.7, cz, 0.84, 0.52, 1.5, C.white, 0.05);                                                                    // תא: גוף
    b.loft([[[cx - 0.4, 1.22, cz - 0.7], [cx + 0.4, 1.22, cz - 0.7], [cx + 0.4, 1.22, cz + 0.6], [cx - 0.4, 1.22, cz + 0.6]], [[cx - 0.38, 1.86, cz - 0.48], [cx + 0.38, 1.86, cz - 0.48], [cx + 0.38, 1.86, cz + 0.55], [cx - 0.38, 1.86, cz + 0.55]]], C.glass, 0);
    for (const x of [-0.4, 0.4]) { b.rod([cx + x, 1.2, cz - 0.7], [cx + x * 0.95, 1.88, cz - 0.48], 0.06, C.white); b.rod([cx + x, 1.2, cz + 0.6], [cx + x * 0.95, 1.88, cz + 0.55], 0.06, C.white); }
    b.cbox(cx, 1.86, cz + 0.03, 0.92, 0.09, 1.24, C.white, 0.04); b.beacon(cx, 1.94, cz + 0.3);
    b.cbox(W / 2 - 0.42, 0.7, cz, 0.76, 0.42, 1.7, C.white2, 0.05);                                                         // תיבת המנוע
    for (let k = 0; k < 4; k++) b.side(W / 2 - 0.03, 0.78 + k * 0.07, 0.815 + k * 0.07, cz - 0.6, cz + 0.6, C.dark);
    for (const sd of [-1, 1]) {
      const X = sd * (W / 2 + 0.006);
      b.side(X, 0.5, 0.6, F + 0.3, B - 0.1, C.blue);
      b.rod([sd * 0.4, 0.8, -0.6], [sd * 0.4, 1.0, F + 1.6], 0.09, C.chrome);                                              // בוכנות ההרמה
      b.end(F - 0.012, sd * 0.76 - 0.13, sd * 0.76 + 0.13, 0.5, 0.63, C.lamp, -1);
    }
    b.cbox(0, 0.34, F - 0.02, W, 0.2, 0.2, C.dark, 0.04); hazard(b, F - 0.13, W * 0.9, 0.36, 0.48, 8, C.dark, C.yellow, -1); // פגוש גומי
    tail(b, B, W, 0.5, false);
    b.axles([-L * 0.27, L * 0.27], W + 0.04, 0.32, 0.26);
  }
  // 2 מכלית דלק: תא משופע, מכל אלומיניום עגול עם כיפות וחישוקים, מעבר עם מעקה, סולם, ארון משאבה וגלגלת צינור
  if (on('fuel')) {
    const { L, W } = VEH.fuel, F = -L / 2, B = L / 2, z0 = F + 2.85, z1 = B - 0.35, cy = 1.98, rx = 1.17, ry = 1.02, sg = 14;
    b.box(0, 0.55, 0.4, 1.0, 0.36, L - 1, C.dark);
    truckCab(b, F, W, 0.72, 1.85, 2.2, C.white, C.red);
    const R = (z, k) => Array.from({ length: sg }, (_, s) => [Math.cos(s / sg * 6.2832) * rx * k, cy + Math.sin(s / sg * 6.2832) * ry * k, z]);
    b.barrel([R(z0, 0.55), R(z0 + 0.14, 0.86), R(z0 + 0.36, 1), R(z1 - 0.36, 1), R(z1 - 0.14, 0.86), R(z1, 0.55)], C.alu);
    for (const z of [z0 + 1.1, z1 - 1.1]) b.barrel([R(z - 0.05, 1.012), R(z + 0.05, 1.012)], C.chrome, false);
    for (const sd of [-1, 1]) {
      b.prof([[z1 - 0.1, 0.86], [z0 + 0.2, 0.86], [z0 + 0.2, 1.3], [z1 - 0.1, 1.3]], 0.5, C.white, 0.05, sd * (W / 2 - 0.27));   // ארגזי הצד
      const X = sd * (W / 2 - 0.012);
      b.side(X, 0.96, 1.08, z0 + 0.25, z1 - 0.15, C.red);
      for (const z of [z0 + 1.5, z0 + 2.9]) b.side(X + sd * 0.004, 0.9, 1.27, z, z + 0.03, C.trim);
      b.rod([sd * 0.36, 3.02, z0 + 0.5], [sd * 0.36, 3.02, z1 - 0.5], 0.06, C.trim); // שולי המעבר
      b.rod([sd * 0.2, 0.95, B - 0.04], [sd * 0.2, 2.98, B - 0.34], 0.05, C.trim);      // סולם אחורי
    }
    for (let k = 0; k < 6; k++) b.rod([-0.2, 1.12 + k * 0.32, B - 0.07 - k * 0.046], [0.2, 1.12 + k * 0.32, B - 0.07 - k * 0.046], 0.04, C.trim);
    b.box(0, 2.98, (z0 + z1) / 2, 0.66, 0.05, z1 - z0 - 1, C.trim); for (const z of [z0 + 1.4, z1 - 1.4]) b.vcyl(0, 3.03, z, 0.24, 0.1, C.chrome, 6); // פתחי המילוי
    b.cyl(-W / 2 + 0.18, 1.62, F + 2.62, 0.44, 0.42, 'x', '#1b1e21', 8);   // גלגלת הצינור
    b.box(0, 0.5, B - 0.17, W * 0.96, 0.42, 0.34, C.white); tail(b, B, W * 0.94, 0.7);
    b.axles([F + 1.25], W, 0.48, 0.32, true, 10); b.axles([B - 2.6, B - 1.35], W, 0.48, 0.32, false, 8);
  }
  // 3 קייטרינג — שלדה, תא נהג, מיכלי צד ורגלי ייצוב (התא המתרומם בחלקים)
  if (on('cater')) {
    const { L, W } = VEH.cater, F = -L / 2, B = L / 2;
    for (const sd of [-1, 1]) b.box(sd * 0.45, 0.6, 1.0, 0.16, 0.26, L - 2, C.dark);
    truckCab(b, F, W, 0.68, 1.5, 1.9, C.white, C.red);
    b.cbox(0, 0.98, 0.95, W * 0.95, 0.14, L - 2.1, C.trim, 0.03);
    for (const sd of [-1, 1]) {
      b.cbox(sd * (W / 2 - 0.32), 0.5, 0.5, 0.5, 0.46, 1.5, C.white2, 0.05); b.side(sd * (W / 2 - 0.062), 0.68, 0.76, -0.2, 1.2, C.red);
      for (const z of [F + 2.35, B - 0.7]) { b.box(sd * (W / 2 - 0.12), 0.3, z, 0.12, 0.7, 0.12, C.yellow); b.box(sd * (W / 2 - 0.12), 0.24, z, 0.32, 0.06, 0.32, C.trim); } // רגלי ייצוב
      b.rod([sd * 0.7, 1.12, 2.2], [sd * 0.7, 1.24, -0.8], 0.1, C.chrome);
    }
    b.cbox(0, 0.55, B - 0.14, W * 0.95, 0.42, 0.26, C.trim, 0.04); tail(b, B, W * 0.94, 0.74);
    b.axles([F + 1.05, B - 1.65], W, 0.46, 0.34);
  }
  // 4 מדרגות ניידות — שלדה נמוכה, תא בצד, תיבת מנוע ורגלי ייצוב (הגרם בחלקים)
  if (on('stairs')) {
    const { L, W } = VEH.stairs, F = -L / 2, B = L / 2, cz = B - 1.15;
    b.prof([[B, 0.36], [F + 0.3, 0.36], [F, 0.5], [F, 0.74], [B, 0.92]], W * 0.92, C.white, 0.06);
    b.cbox(0, 0.86, cz, W * 0.86, 0.5, 1.7, C.white, 0.06);
    const g = (y, k) => [[-W * 0.41 + k, y, cz - 0.78 + k * 3], [W * 0.41 - k, y, cz - 0.78 + k * 3], [W * 0.41 - k, y, cz + 0.76], [-W * 0.41 + k, y, cz + 0.76]];
    b.loft([g(1.34, 0), g(1.96, 0.05)], C.glass, 0);
    g(1.32, 0).forEach((p, i) => b.rod(p, [g(1.98, 0.05)[i][0], 1.98, g(1.98, 0.05)[i][2]], 0.08, C.white));
    b.cbox(0, 1.95, cz + 0.05, W * 0.88, 0.1, 1.66, C.white, 0.04); b.beacon(W * 0.3, 2.04, cz + 0.4);
    for (const sd of [-1, 1]) {
      const X = sd * (W * 0.46 + 0.006);
      b.side(X, 0.56, 0.68, F + 0.35, B - 0.1, C.blue); b.side(sd * (W * 0.43 + 0.006), 0.92, 1.3, cz - 0.1, cz - 0.075, C.trim); b.side(sd * (W * 0.43 + 0.006), 1.16, 1.21, cz - 0.05, cz + 0.12, C.dark);
      for (const z of [F + 0.6, 0.6]) { b.box(sd * (W / 2 - 0.1), 0.2, z, 0.12, 0.6, 0.12, C.yellow); b.box(sd * (W / 2 - 0.1), 0.12, z, 0.34, 0.06, 0.34, C.trim); }
      b.rod([sd * 0.7, 0.8, 1.4], [sd * 0.7, 1.25, -1.2], 0.11, C.chrome);
      b.end(F - 0.012, sd * 0.86 - 0.14, sd * 0.86 + 0.14, 0.54, 0.68, C.lamp, -1);
    }
    b.cbox(0, 0.36, F + 0.02, W * 0.94, 0.16, 0.22, C.dark, 0.04); hazard(b, F - 0.1, W * 0.86, 0.38, 0.5, 10, C.dark, C.yellow, -1);
    tail(b, B, W * 0.9, 0.62, false);
    b.axles([-L * 0.3, L * 0.3], W, 0.4, 0.3);
  }
  // 5 אוטובוס רחבה: פרופיל מעוגל, רצועת חלונות עם עמודים, דלתות כפולות, שלט יעד, מראות ומזגנים
  if (on('bus')) {
    const { L, W, H } = VEH.bus, F = -L / 2, B = L / 2, hw = W / 2;
    b.prof([[B, 0.4], [F + 0.12, 0.4], [F, 0.7], [F + 0.02, 1.3], [F + 0.22, H - 0.2], [F + 0.5, H], [B - 0.2, H], [B, H - 0.2]], W, C.white, 0.1);
    b.face([[-hw + 0.16, 1.2, F + 0.002], [hw - 0.16, 1.2, F + 0.002], [hw - 0.2, H - 0.42, F + 0.15], [-hw + 0.2, H - 0.42, F + 0.15]], C.glass, null, [0, 0, -1]);
    b.face([[-0.8, H - 0.38, F + 0.155], [0.8, H - 0.38, F + 0.155], [0.8, H - 0.2, F + 0.205], [-0.8, H - 0.2, F + 0.205]], C.dark, null, [0, 0, -1]);
    b.face([[-0.6, H - 0.34, F + 0.155], [0.6, H - 0.34, F + 0.155], [0.6, H - 0.24, F + 0.185], [-0.6, H - 0.24, F + 0.185]], C.amber, null, [0, 0, -1]); // שלט
    const doors = [-L * 0.28, L * 0.18];
    for (const sd of [-1, 1]) {
      const X = sd * (hw + 0.008);
      b.side(X, 1.2, H - 0.42, F + 0.45, B - 0.4, C.glass); b.side(X + sd * 0.002, 0.72, 0.94, F + 0.12, B - 0.12, C.blue); b.side(X + sd * 0.002, 0.98, 1.02, F + 0.12, B - 0.12, C.blue);
      for (let k = 1; k < 9; k++) b.side(X + sd * 0.005, 1.2, H - 0.42, F + 0.45 + k * (L - 0.85) / 9 - 0.035, F + 0.45 + k * (L - 0.85) / 9 + 0.035, C.trim);
      for (const z of doors) { // דלתות כפולות
        b.side(X + sd * 0.01, 0.5, H - 0.36, z - 0.78, z + 0.78, C.trim);
        for (const q of [-1, 1]) { b.side(X + sd * 0.016, 1.0, H - 0.46, z + q * 0.37 - 0.29, z + q * 0.37 + 0.29, C.glass); b.side(X + sd * 0.016, 0.58, 0.92, z + q * 0.37 - 0.29, z + q * 0.37 + 0.29, C.white2); b.side(X + sd * 0.022, 1.2, 1.7, z + q * 0.07 - 0.015, z + q * 0.07 + 0.015, C.yellow); }
      }
      b.end(F - 0.004, sd * (hw - 0.2) - 0.18, sd * (hw - 0.2) + 0.06, 0.74, 0.92, C.lamp, -1); b.end(F - 0.004, sd * (hw - 0.52) - 0.1, sd * (hw - 0.52) + 0.1, 0.76, 0.9, C.amber, -1);
      b.rod([sd * (hw - 0.1), H - 0.3, F + 0.2], [sd * (hw + 0.24), H - 0.42, F - 0.1], 0.04, C.dark); b.box(sd * (hw + 0.24), H - 0.92, F - 0.1, 0.18, 0.5, 0.08, C.dark);
    }
    b.end(B + 0.008, -hw + 0.35, hw - 0.35, 1.5, H - 0.4, C.glass, 1); for (let k = 0; k < 4; k++) b.end(B + 0.008, -0.6, 0.6, 1.0 + k * 0.09, 1.045 + k * 0.09, C.dark, 1);
    tail(b, B, W, 0.66, false); b.cbox(0, 0.36, F + 0.08, W * 0.96, 0.2, 0.2, C.trim, 0.04);
    for (const z of [-L * 0.2, L * 0.25]) { b.cbox(0, H - 0.01, z, 1.5, 0.28, 2.3, C.white2, 0.08); for (const q of [-0.5, 0.5]) b.vcyl(0, H + 0.26, z + q, 0.32, 0.03, C.dark, 8); }
    b.axles([F + 2.5, B - 2.9], W + 0.02, 0.48, 0.3, true, 12);
  }
  // 6 יחידת חשמל קרקעית: ארגז עם פינות קטומות, תריסים, לוח שעונים, גלגלת כבל ומוט גרירה
  if (on('gpu')) {
    const { L, W, H } = VEH.gpu, F = -L / 2, B = L / 2;
    b.box(0, 0.26, 0.1, W * 0.9, 0.12, L - 0.1, C.dark);
    b.cbox(0, 0.36, 0.12, W, H - 0.36, L - 0.24, C.yellow, 0.09);
    for (const sd of [-1, 1]) {
      const X = sd * (W / 2 + 0.006);
      for (let k = 0; k < 6; k++) b.side(X, 0.62 + k * 0.1, 0.675 + k * 0.1, 0.1, 1.2, C.dark);
      b.side(X, 0.55, 1.2, -1.0, -0.98, C.trim); b.side(X, 0.55, 1.2, -0.16, -0.14, C.trim); b.side(X + sd * 0.004, 0.86, 0.92, -0.36, -0.22, C.dark);
      b.side(X + sd * 0.002, 0.4, 0.5, F + 0.3, B - 0.2, C.white);
    }
    b.end(F + 0.232, -0.5, 0.5, 0.75, 1.2, C.trim, -1); for (let k = 0; k < 3; k++) b.end(F + 0.226, -0.42 + k * 0.3, -0.2 + k * 0.3, 0.98, 1.14, k === 1 ? '#3fdc6a' : C.white, -1); b.end(F + 0.226, 0.1, 0.4, 0.8, 0.9, C.red, -1);
    b.rod([0, 0.36, F + 0.3], [0, 0.36, F - 0.75], 0.1, C.dark); b.box(0, 0.33, F - 0.78, 0.24, 0.06, 0.16, C.chrome);
    b.cyl(-W / 2 - 0.1, 0.8, -0.58, 0.3, 0.16, 'x', '#1b1e21', 10); b.cyl(-W / 2 - 0.1, 0.8, -0.58, 0.34, 0.03, 'x', C.yellow2, 10);
    b.vcyl(0.55, H - 0.02, 0.95, 0.07, 0.3, C.chrome, 6); b.beacon(-0.5, H - 0.01, 0.9);                                       // ארובה ומשואה
    for (const z of [-0.5, 0.6]) b.rod([-0.3, H + 0.03, z], [0.3, H + 0.03, z], 0.05, C.trim);
    tail(b, B - 0.0, W, 0.56, false);
    b.axles([-L * 0.27, L * 0.3], W + 0.1, 0.25, 0.2);
  }
  // 7 גורר דחיפה: שלדה נמוכה ורחבה, תא עם שמשות מכל הצדדים, גריל, כנפיים, פסי אזהרה ומוט גרירה
  if (on('push')) {
    const { L, W } = VEH.push, F = -L / 2, B = L / 2, cz = B - 1.35;
    b.prof([[B, 0.36], [F + 0.2, 0.36], [F, 0.5], [F, 0.95], [F + 0.25, 1.1], [B - 0.1, 1.16], [B, 1.02]], W, C.yellow, 0.08);
    b.box(0, 1.1, -0.75, W * 0.62, 0.12, 2.3, C.yellow2); for (let k = 0; k < 6; k++) b.face([[-W * 0.23, 1.226, -1.66 + k * 0.3], [W * 0.23, 1.226, -1.66 + k * 0.3], [W * 0.23, 1.226, -1.54 + k * 0.3], [-W * 0.23, 1.226, -1.54 + k * 0.3]], C.dark, null, [0, 1, 0]); // מכסה המנוע ותריסים
    const g = (y, k) => [[-W * 0.36 + k, y, cz - 0.8 + k * 3], [W * 0.36 - k, y, cz - 0.8 + k * 3], [W * 0.36 - k, y, cz + 0.8 - k * 2], [-W * 0.36 + k, y, cz + 0.8 - k * 2]];
    b.cbox(0, 1.12, cz, W * 0.75, 0.26, 1.7, C.white, 0.04); b.loft([g(1.36, 0), g(2.0, 0.07)], C.glass, 0);
    g(1.34, 0).forEach((p, i) => b.rod(p, [g(2.02, 0.07)[i][0], 2.02, g(2.02, 0.07)[i][2]], 0.085, C.white));
    b.cbox(0, 1.98, cz + 0.05, W * 0.74, 0.11, 1.6, C.white, 0.05); b.beacon(0, 2.08, cz + 0.2);
    for (const sd of [-1, 1]) {
      b.box(sd * 0.7, 2.09, cz + 0.65, 0.26, 0.14, 0.08, C.trim); b.end(cz + 0.695, sd * 0.7 - 0.1, sd * 0.7 + 0.1, 2.11, 2.21, C.lamp, 1);          // זרקורי עבודה לאחור
      b.side(sd * (W / 2 + 0.006), 0.62, 0.8, F + 0.35, B - 0.3, C.dark); b.side(sd * (W / 2 + 0.01), 0.66, 0.76, -0.55, 0.55, C.white);
      b.rod([sd * (W / 2 - 0.12), 1.14, F + 0.5], [sd * (W / 2 - 0.12), 1.42, F + 0.5], 0.04, C.chrome); b.rod([sd * (W / 2 - 0.12), 1.4, F + 0.5], [sd * (W / 2 - 0.12), 1.4, 0.35], 0.04, C.chrome); b.rod([sd * (W / 2 - 0.12), 1.14, 0.35], [sd * (W / 2 - 0.12), 1.42, 0.35], 0.04, C.chrome);
      b.box(sd * (W / 2 - 0.02), 0.4, cz - 0.1, 0.16, 0.06, 0.6, C.trim);
      b.end(F - 0.012, sd * 1.05 - 0.16, sd * 1.05 + 0.16, 0.74, 0.9, C.lamp, -1);
    }
    for (let k = 0; k < 4; k++) b.end(F - 0.01, -0.7, 0.7, 0.72 + k * 0.055, 0.75 + k * 0.055, C.dark, -1);
    b.box(0, 0.38, F - 0.06, W, 0.28, 0.2, C.trim); hazard(b, F - 0.17, W * 0.92, 0.4, 0.61, 9, C.dark, C.yellow, -1);
    hazard(b, B + 0.013, W * 0.92, 0.42, 0.62, 9, C.dark, C.yellow, 1); tail(b, B, W, 0.76, false); b.box(0, 0.42, B + 0.12, 0.3, 0.1, 0.26, C.dark);
    if (!raw) b.rod([0, 0.53, F - 0.1], [0, 0.53, F - 2.7], 0.15, C.yellow2); if (!raw) b.cyl(0, 0.5, F - 1.3, 0.16, 0.12, 'x', C.tyre, 8); if (!raw) b.box(0, 0.46, F - 2.7, 0.42, 0.12, 0.16, C.chrome); // מוט הגרירה (אל גלגל האף)
    b.axles([-L * 0.27, L * 0.27], W + 0.02, 0.46, 0.36, true, 10);
  }
  b.ground(0.7, 1.3);
  return raw ? b.plain() : b.pull(which.length);
}

// ---------- חלקים נעים וקטנים ----------
export const BIG = ['ramp', 'box', 'flight', 'cart'];
export const SMALL = ['scissor', 'chock', 'cone', 'hose', 'wand'];
function buildParts(which, raw = false) {
  const b = new Builder();
  const on = (k) => { const i = which.indexOf(k); if (i < 0) return false; b.kind = i; return true; };
  // 0 מסוע: רצועה שחורה בין דפנות צהובות, גלילים בקצוות, צלעות ומעקה נמוך; הציר ברגל (z=0), נמשך קדימה (‎-Z)
  if (on('ramp')) {
    const len = VEH.belt.L - 0.3;
    b.box(0, 0.02, -len / 2, 0.84, 0.18, len, C.belt);
    for (const z of [0, -len]) b.cyl(0, 0.11, z, 0.12, 0.84, 'x', C.trim, 8);
    for (const sd of [-1, 1]) {
      b.prof([[0.1, -0.04], [-len - 0.1, -0.04], [-len - 0.1, 0.26], [0.1, 0.26]], 0.09, C.yellow, 0.015, sd * 0.5);
      b.side(sd * 0.548, 0.07, 0.15, -len + 0.3, -0.3, C.dark);
      for (let k = 0; k <= 6; k++) b.rod([sd * 0.5, 0.25, -0.35 - k * (len - 0.7) / 6], [sd * 0.5, 0.5, -0.35 - k * (len - 0.7) / 6], 0.035, C.chrome);
      b.rod([sd * 0.5, 0.5, -0.3], [sd * 0.5, 0.5, -len + 0.3], 0.045, C.chrome);
    }
    for (let k = 1; k < 20; k++) b.box(0, 0.2, -k * len / 20, 0.8, 0.018, 0.05, '#34393f');  // צלעות הרצועה
    for (let k = 1; k < 5; k++) b.box(0, -0.06, -k * len / 5, 0.96, 0.08, 0.1, C.trim);
  }
  // 1 תא הקייטרינג: פינות קטומות, פס אדום, דלת גליל, במה ומעקה מקדימה (‎-Z)
  if (on('box')) {
    b.cbox(0, 0, 0.5, 2.4, 2.5, 5.6, C.white, 0.08);
    for (const sd of [-1, 1]) {
      const X = sd * 1.208;
      b.side(X, 1.5, 1.86, -2.2, 3.2, C.red); b.side(X, 1.36, 1.43, -2.2, 3.2, C.red);
      for (let k = 0; k < 7; k++) b.side(X + sd * 0.004, 0.12, 2.36, -1.75 + k * 0.76, -1.72 + k * 0.76, C.white2);
      b.side(X + sd * 0.006, 0.1, 1.3, 2.2, 2.9, C.white2); b.side(X + sd * 0.01, 0.62, 0.7, 2.3, 2.42, C.dark);
      for (const z of [-2.35, -2.8, -3.25]) b.rod([sd * 1.05, 0.12, z], [sd * 1.05, 1.12, z], 0.05, C.yellow);
      for (const y of [0.62, 1.12]) b.rod([sd * 1.05, y, -2.3], [sd * 1.05, y, -3.27], 0.05, C.yellow);
    }
    b.box(0, 0, -2.75, 2.2, 0.12, 1.1, C.alu); for (let k = 0; k < 6; k++) b.box(0, 0.12, -2.35 - k * 0.17, 2.0, 0.012, 0.05, C.trim); b.box(0, 0.02, -3.32, 2.1, 0.14, 0.08, C.dark);
    for (const [z, dir] of [[-2.312, -1], [3.312, 1]]) { b.end(z, -0.85, 0.85, 0.12, 2.28, C.trim, dir); for (let k = 0; k < 9; k++) b.end(z + dir * 0.01, -0.8, 0.8, 0.15 + k * 0.235, 0.36 + k * 0.235, '#cfd5da', dir); }
    b.cbox(0, 2.49, 1.6, 1.1, 0.2, 0.9, C.white2, 0.05);
    for (const sd of [-1, 1]) b.end(3.316, sd * 1.06 - 0.06, sd * 1.06 + 0.06, 2.1, 2.3, C.tail, 1);
  }
  // 2 זרוע מספריים (קורה בגובה 1, מוטה לפי הסיבוב/הקנה מידה), עם צירים בקצוות ובאמצע
  if (on('scissor')) { b.box(0, 0, 0, 0.1, 1, 0.16, C.trim); for (const y of [0.01, 0.485, 0.96]) b.box(0, y, 0, 0.18, 0.03, 0.1, C.chrome); }
  // 3 גרם מדרגות: בגובה 1 (מתוח לפי הדלת), מהרגל (z=0) אל הבמה (‎-Z, 4.6 מ')
  if (on('flight')) {
    const n = 14, len = 4.6, st = (x, y, w, c) => b.face([[x, y, 0], [x, y + w, 0], [x, y + w + 0.92, -len], [x, y + 0.92, -len]], c, null, [Math.sign(x), 0, 0]);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, y = t * 0.92 + 0.015; b.box(0, y, -t * len, 1.15, 0.02, len / n + 0.04, C.alu); b.end(-t * len + len / n / 2 + 0.024, -0.57, 0.57, y, y + 0.02, C.yellow, 1); }
    for (const sd of [-1, 1]) {
      st(sd * 0.6, -0.06, 0.12, C.white); st(sd * 0.575, -0.06, 0.12, C.white); b.face([[sd * 0.575, 0.06, 0], [sd * 0.6, 0.06, 0], [sd * 0.6, 0.98, -len], [sd * 0.575, 0.98, -len]], C.white, null, [0, 1, 0]);
      for (let k = 0; k < 8; k++) { const t = k / 7; b.rod([sd * 0.59, t * 0.92, -t * len], [sd * 0.59, t * 0.92 + 0.3, -t * len], 0.045, C.chrome); }
      for (const h of [0.16, 0.3]) b.rod([sd * 0.59, h, 0.02], [sd * 0.59, 0.92 + h, -len], h > 0.2 ? 0.05 : 0.03, h > 0.2 ? C.yellow : C.chrome);
      for (const z of [-len - 0.62, -len - 1.2]) b.rod([sd * 0.66, 0.95, z], [sd * 0.66, 1.25, z], 0.045, C.chrome);
      for (const h of [1.1, 1.25]) b.rod([sd * 0.66, h, -len], [sd * 0.66, h, -len - 1.22], h > 1.2 ? 0.05 : 0.03, h > 1.2 ? C.yellow : C.chrome);
    }
    b.box(0, 0.93, -len - 0.62, 1.4, 0.03, 1.3, C.alu); b.box(0, 0.93, -len - 1.29, 1.42, 0.035, 0.08, C.dark); // במה ופגוש גומי
  }
  // 4 סד גלגל: טריז צהוב עם ידית
  if (on('chock')) { b.prof([[0.17, 0], [-0.17, 0], [-0.03, 0.2], [0.03, 0.2]], 0.5, C.yellow, 0.02); b.box(0, 0.2, 0, 0.16, 0.05, 0.03, C.dark); }
  // 5 קונוס כתום עגול עם שני פסים
  if (on('cone')) { b.box(0, 0, 0, 0.42, 0.04, 0.42, C.orange); const r = (y) => Array.from({ length: 8 }, (_, s) => [Math.cos(s * 0.7854) * (0.155 - y * 0.18), y, Math.sin(s * 0.7854) * (0.155 - y * 0.18)]); const ys = [0.04, 0.24, 0.36, 0.44, 0.54, 0.7]; for (let k = 0; k < 5; k++) b.loft([r(ys[k]), r(ys[k + 1])], k % 2 ? C.white : C.orange, k === 4 ? 2 : 0); }
  // 6 צינור (גליל באורך 1 לאורך ‎-Z, נמתח במטריצה)
  if (on('hose')) b.cyl(0, 0, -0.5, 0.06, 1, 'z', '#1b1e21', 8, false);
  // 7 מקל מכוון כתום (באורך 0.5 לאורך ‎-Y)
  if (on('wand')) { b.box(0, -0.14, 0, 0.05, 0.14, 0.05, C.dark); b.box(0, -0.5, 0, 0.065, 0.36, 0.065, C.wand); }
  // 8 עגלת מזוודות: משטח, דפנות סורג, גג כחול על עמודים, וילון מגולגל, מחזירי אור ומוט גרירה
  if (on('cart')) {
    const { L, W } = VEH.cart, F = -L / 2, B = L / 2;
    b.cbox(0, 0.4, 0, W, 0.16, L, C.trim, 0.03); b.box(0, 0.555, 0, W - 0.1, 0.012, L - 0.1, C.alu);
    for (const sd of [-1, 1]) {
      const x = sd * (W / 2 - 0.05);
      for (const sz of [-1, 1]) b.rod([x, 0.54, sz * (B - 0.05)], [x, 1.84, sz * (B - 0.05)], 0.07, C.alu);
      for (const y of [0.72, 0.9]) b.rod([x, y, F + 0.05], [x, y, B - 0.05], 0.04, C.alu);
      for (const q of [-0.7, 0, 0.7]) b.rod([x, 0.55, q], [x, 0.9, q], 0.035, C.alu);
      b.cyl(x, 1.74, 0, 0.07, L - 0.2, 'z', '#24507f', 6, false);
      b.side(sd * (W / 2 + 0.005), 0.45, 0.51, F + 0.15, F + 0.4, C.orange); b.side(sd * (W / 2 + 0.005), 0.45, 0.51, B - 0.4, B - 0.15, C.red);
    }
    for (const z of [F + 0.05, B - 0.05]) for (const y of [0.78, 1.05]) b.rod([-W / 2 + 0.05, y, z], [W / 2 - 0.05, y, z], 0.04, C.alu);
    b.cbox(0, 1.8, 0, W + 0.1, 0.1, L + 0.1, C.blue, 0.05);
    b.rod([0, 0.38, F + 0.1], [0, 0.34, F - 0.86], 0.09, C.dark); b.box(0, 0.32, F - 0.9, 0.2, 0.05, 0.14, C.chrome); b.box(0, 0.36, B + 0.08, 0.2, 0.06, 0.18, C.dark);
    b.axles([-L * 0.32, L * 0.32], W, 0.2, 0.16, false);
  }
  return raw ? b.plain() : b.pull(which.length);
}

/** כלי או חלק אחד כגאומטריה רגילה (traffic/airport/park_draw.js). ‏'push' — בלי מוט הגרירה */
export const plainKit = (kind) => (VEH_S.includes(kind) || VEH_L.includes(kind) ? buildVehicles([kind], true) : buildParts([kind], true));
/** בנאי ריק לדברים נוספים באותו סגנון */
export const kitBuilder = () => new Builder();
export const KIT_COLORS = C;

// ---------- עובדים (גברים באפודים זוהרים; נוסעים — לבוש רגיל) ----------
const PEOPLE_KINDS = ['body', 'arm', 'pax', 'paxarm'];
function buildPeople() {
  const b = new Builder();
  const skin = '#c99673';
  const person = (vest) => {
    for (const sd of [-1, 1]) b.box(sd * 0.11, 0, 0, 0.16, 0.86, 0.2, '#262c35');       // רגליים
    for (const sd of [-1, 1]) b.box(sd * 0.11, 0, -0.04, 0.17, 0.08, 0.28, '#151515');   // נעליים
    if (vest) {
      b.box(0, 0.86, 0, 0.44, 0.6, 0.26, '#f06a1f');                                 // אפוד כתום
      b.box(0, 1.05, 0, 0.45, 0.07, 0.27, '#e9f0f2'); b.box(0, 1.25, 0, 0.45, 0.07, 0.27, '#e9f0f2'); // פסים מחזירי אור
      b.box(0, 0.86, 0, 0.45, 0.06, 0.27, '#e8e23a');
    } else {
      b.box(0, 0.86, 0, 0.44, 0.6, 0.26, '#ffffff');                                 // גוון לפי המופע
    }
    b.box(0, 1.46, 0, 0.16, 0.08, 0.16, skin);                                       // צוואר
    b.box(0, 1.52, 0, 0.23, 0.26, 0.25, skin);                                       // ראש
    if (vest) { for (const sd of [-1, 1]) b.box(sd * 0.13, 1.58, 0, 0.06, 0.13, 0.11, '#e8b92b'); b.box(0, 1.77, 0, 0.27, 0.03, 0.06, '#e8b92b'); } // אוזניות
    else b.box(0, 1.76, 0, 0.17, 0.05, 0.17, '#1d1f24');                             // כיפה
  };
  b.kind = 0; person(true);
  // זרוע: הציר בכתף, יורדת 0.64 מ' (‎-Y)
  b.kind = 1; b.box(0, -0.62, 0, 0.12, 0.62, 0.13, '#f06a1f'); b.box(0, -0.72, 0, 0.1, 0.12, 0.1, skin);
  b.kind = 2; person(false);
  b.kind = 3; b.box(0, -0.62, 0, 0.12, 0.62, 0.13, '#ffffff'); b.box(0, -0.72, 0, 0.1, 0.12, 0.1, skin);
  return b.pull(PEOPLE_KINDS.length);
}

function buildBag() {
  const b = new Builder();
  b.kind = 0;
  b.box(0, 0, 0, 0.55, 0.34, 0.4, '#ffffff');
  b.box(0, 0.34, 0, 0.16, 0.05, 0.05, '#dddddd');
  return b.pull(1);
}

/** חומר ששולף את הקודקודים של סוג המופע (iKind) מהמרקם של הערכה. חומר לכל ערכה, תוכנית שיידר אחת לכולן */
const NIGHT = { value: 0 };
export const setNight = (k) => { NIGHT.value = k; };
function kitMaterial(geo) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.08 }), { tex, n } = geo.userData;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uVtx = { value: tex }; sh.uniforms.uRow = { value: n }; sh.uniforms.uNight = NIGHT;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float iKind;\nuniform highp sampler2D uVtx;\nuniform float uRow;\nvarying vec3 vTcM;')
      .replace('#include <begin_vertex>', 'vec3 transformed = tcV0.xyz;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = tcV1.xyz;')
      // גוון המופע רק על קודקודים לבנים טהורים (המזוודות, בגדי הנוסעים) — לא על העור, הנעליים וכו'
      .replace('#include <color_vertex>', `int tcI = int(iKind + 0.5) * int(uRow + 0.5) + gl_VertexID;
  ivec2 tcP = ivec2((tcI % ${TEXW}) * 3, tcI / ${TEXW});
  vec4 tcV0 = texelFetch(uVtx, tcP, 0), tcV1 = texelFetch(uVtx, tcP + ivec2(1, 0), 0), tcV2 = texelFetch(uVtx, tcP + ivec2(2, 0), 0);
  vTcM = vec3(tcV1.w, tcV2.w, tcV0.w);
  vColor = vec4(tcV2.rgb, 1.0);
  #ifdef USE_INSTANCING_COLOR
    float tcMn = min(tcV2.r, min(tcV2.g, tcV2.b)), tcMx = max(tcV2.r, max(tcV2.g, tcV2.b));
    vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, step(0.8, tcMn) * step(tcMx - tcMn, 0.02));
  #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTcM;\nuniform float uNight;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vTcM.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vTcM.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vTcM.z * mix(0.25, 2.2, uNight);');
  };
  m.customProgramCacheKey = () => 'tc-ground-kit-2';
  m.name = 'ground-kit';
  return m;
}

/** ערכה: InstancedMesh עם תכונת iKind; set(i, kind, matrix, color?) */
export function makeKit(name, geo, kinds, cap) {
  const mat = kitMaterial(geo), KT = geo.userData.tris;
  const iKind = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
  iKind.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iKind', iKind);
  const mesh = new THREE.InstancedMesh(geo, mat, cap);
  mesh.name = 'ground-' + name;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.count = 0;
  mesh.userData.tcShadowSet = true; mesh.castShadow = false; mesh.receiveShadow = true; // (render לא מדליק צל — יש צללים רכים משלנו)
  mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  const K = Object.fromEntries(kinds.map((k, i) => [k, i]));
  let n = 0;
  const _c = new THREE.Color();
  return {
    mesh, K,
    begin() { n = 0; },
    add(kind, m, color) {
      if (n >= cap) return;
      mesh.setMatrixAt(n, m);
      iKind.array[n] = K[kind];
      mesh.setColorAt(n, color ? _c.set(color) : _c.setRGB(1, 1, 1));
      n++;
    },
    end() {
      mesh.count = n; mesh.visible = n > 0;
      if (n) { mesh.instanceMatrix.needsUpdate = true; iKind.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
      // (כמה מופעים בפועל — לדיווח)
      return n;
    },
    count: () => n, perInstance: geo.userData.n / 3,
    tris: () => (geo.userData.n / 3) * n, // מה שהכרטיס מעבד (כולל הריפוד עד הסוג הגדול בערכה)
    kindTris: () => Object.fromEntries(kinds.map((k, i) => [k, KT[i]])),
  };
}

/** צל רך: ריבוע עם מרקם עיגול מטושטש (מצויר בקוד), שקוף */
export function makeShadows(cap) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.38)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2 });
  mat.name = 'ground-shadow';
  const mesh = new THREE.InstancedMesh(geo, mat, cap);
  mesh.name = 'ground-shadows'; mesh.userData.tcShadowSet = true; mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.count = 0; mesh.renderOrder = 1;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  let n = 0;
  return {
    mesh, begin() { n = 0; },
    add(m) { if (n < cap) mesh.setMatrixAt(n++, m); },
    end() { mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = true; return n; },
    count: () => n,
  };
}

export function buildKits() {
  return {
    vehS: makeKit('vehS', buildVehicles(VEH_S), VEH_S, 64),
    vehL: makeKit('vehL', buildVehicles(VEH_L), VEH_L, 40),
    big: makeKit('big', buildParts(BIG), BIG, 80),
    small: makeKit('small', buildParts(SMALL), SMALL, 360),
    people: makeKit('people', buildPeople(), PEOPLE_KINDS, 260),
    bags: makeKit('bags', buildBag(), ['bag'], 700),
    shadows: makeShadows(220),
  };
}
