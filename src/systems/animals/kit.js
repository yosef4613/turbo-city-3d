// בעלי החיים (r7-animals) — ערכת הבנייה: גוף חלק ממשיכת חתכים, בשתי תנוחות עם אותה טופולוגיה (A ו-B; השיידר עובר ביניהן),
// ומשקלי תנועה לכל קודקוד (material.js). קדימה = ‎+z, למעלה = ‎+y, הקרקע y=0, מטרים. בלי תמונות ובלי טקסטורות.
import * as THREE from 'three';

const TAU = Math.PI * 2;
export const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const hash = (x) => { const s = Math.sin(x * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
export const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
// תנועות: מצב לכל קודקוד
// (r8-safari) mane — כמו ראש, ונעלמת כש-iB.w = 0 (לביאה, גור); ear — אוזן גדולה סביב ציר אנכי: piv [x, z, y, z של הראש]; trunk — כמו ראש, ומתנדנד לצד לפי z שב-rig
export const RIG = { none: 0, head: 1, leg: 2, wing: 3, tail: 4, wave: 5, leash: 6, paw: 7, mane: 8, ear: 9, trunk: 10 };
// סוג הצבע (האלפא): פרווה (r פסים, g לבן, b הצללה) · צבע קבוע · צבע שאפשר לגוון לכל מופע · יונה: צוואר מתחלף ופסי הכנף
// (הסדר חשוב: האלפא נמתחת בין קודקודים, ולכן רק סוגים שכנים נוגעים זה בזה)
export const COAT = 0, FIX = 0.5, TINT = 0.8, IRID = 1;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// (r8-safari) גרסה רחוקה מאותן טבלאות בדיוק: פחות צלעות ופחות חתכים, בלי עיניים. farShape(() => lion()) → גאומטריה קטנה
let THIN = false;
export const isThin = () => THIN;
export function farShape(fn) { THIN = true; try { return fn(); } finally { THIN = false; } }
const thin = (K) => { const o = []; for (let i = 0; i < K; i++) if (i === 0 || i === K - 1 || (K <= 4 ? false : i % 2 === 0)) o.push(i); if (o.length < 3 && K > 2) o.splice(1, 0, K >> 1); return o; };

// נורמלים חלקים לפי המשולשים; ‏G (r8-herd, sculpt.js) — [נורמל של החלק השכן, משקל]: מיזוג בתפר
export function normals(P, I, G = null) {
  const nv = P.length / 3, N = new Float32Array(P.length);
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; }
  }
  for (let i = 0; i < nv; i++) {
    const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) N[i * 3 + k] /= l;
    if (G && G[i * 4 + 3] > 0) { const w = G[i * 4 + 3]; for (let k = 0; k < 3; k++) N[i * 3 + k] += (G[i * 4 + k] - N[i * 3 + k]) * w; const e = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) N[i * 3 + k] /= e; }
  }
  return N;
}

export class Body {
  constructor() { this.a = []; this.b = []; this.c = []; this.r = []; this.p = []; this.i = []; }

  /**
   * חתכים [z, y, חצי עובי במישור הצד, חצי רוחב לצד, x]. o: n צלעות, B חתכים לתנוחה השנייה, hint/hintB (הציר של "חצי רוחב"),
   * col(u, d, p) → [r, g, b, a] (d — הכיוון מהמרכז, p — המקום), rig(u) → [מצב, משקל, z, w], piv [4], mirror — גם בצד השני
   */
  loft(A, o = {}) {
    if (THIN && o.fine) return this;
    const n = THIN ? Math.max(3, Math.min(6, Math.ceil((o.n || 8) * 0.45))) : o.n || 8, K = A.length, B = o.B || A, R = THIN ? thin(K) : null, KR = R ? R.length : K;
    const ring = (S, hint, i) => {
      const s = S[i], q = S[Math.max(0, i - 1)], e = S[Math.min(K - 1, i + 1)], X = (t) => t[4] || 0;
      const T = norm([X(e) - X(q), e[1] - q[1], e[0] - q[0]]);
      const side = norm(cross(hint, T)), up = cross(T, side), out = [];
      for (let j = 0; j < n; j++) {
        const g = (j / n) * TAU, c = Math.cos(g), k = Math.sin(g), sq = o.sq || 0; // sq — חתך מרובע מעט
        const f = 1 + sq * Math.abs(c * k) * 2, h = o.shape ? o.shape(i, c, -k) : null, a = h ? h[0] : c, b = h ? -h[1] : k; // shape — חתך שאינו אליפסה (heads.js)
        out.push([X(s) + (up[0] * a * s[3] + side[0] * b * s[2]) * f, s[1] + (up[1] * a * s[3] + side[1] * b * s[2]) * f, s[0] + (up[2] * a * s[3] + side[2] * b * s[2]) * f]);
      }
      return out;
    };
    const hA = o.hint || [1, 0, 0], hB = o.hintB || o.hint || [1, 0, 0];
    for (const m of o.mirror ? [1, -1] : [1]) {
      const base = this.a.length / 3;
      for (let q = 0; q < KR; q++) {
        const i = R ? R[q] : q;
        const ra = ring(A, hA, i), rb = B === A ? ra : ring(B, hB, i), u = i / (K - 1), rg = o.rig ? o.rig(u, i) : null, pv = o.piv || [0, 0, 0, 0];
        for (let j = 0; j < n; j++) {
          const pa = ra[j], pb = rb[j], g = (j / n) * TAU, s = A[i];
          const d = norm(sub(pa, [s[4] || 0, s[1], s[0]]));
          let na = pa, nb = pb;
          if (o.bump) { const w = o.bump(u, g, pa); na = [pa[0] + d[0] * w, pa[1] + d[1] * w, pa[2] + d[2] * w]; const e = norm(sub(pb, [B[i][4] || 0, B[i][1], B[i][0]])); nb = [pb[0] + e[0] * w, pb[1] + e[1] * w, pb[2] + e[2] * w]; }
          this.a.push(na[0] * m, na[1], na[2]); this.b.push(nb[0] * m, nb[1], nb[2]);
          const c = o.col(u, d, pa, i); this.c.push(c[0], c[1], c[2], c[3] ?? FIX);
          if (rg) this.r.push(rg[0], rg[1], (rg[2] || 0) + (m < 0 ? o.offM || 0 : 0), rg[3] || 0); else this.r.push(0, 0, 0, 0);
          this.p.push(o.pivMir ? pv[0] * m : pv[0], pv[1], pv[2], pv[3]);
        }
      }
      for (let i = 0; i + 1 < KR; i++) for (let j = 0; j < n; j++) {
        const a = base + i * n + j, b = base + (i + 1) * n + j, c = base + i * n + ((j + 1) % n), d = base + (i + 1) * n + ((j + 1) % n);
        if (m > 0) this.i.push(a, b, c, c, b, d); else this.i.push(a, c, b, c, d, b);
      }
    }
    return this;
  }

  /** אליפסואיד: מרכז [x, y, z], רדיוסים [x, y, z]; oB — ההיסט בתנוחה השנייה [dx, dy, dz] */
  blob(c, r, o = {}) {
    const k = o.k || 5, S = [], d = o.dB;
    for (let i = 0; i < k; i++) { const t = -Math.cos((i / (k - 1)) * Math.PI) , w = Math.max(0.03, Math.sqrt(Math.max(0, 1 - t * t))); S.push([c[2] + t * r[2], c[1], w * r[1], w * r[0], c[0]]); }
    return this.loft(S, { n: 6, ...o, B: d ? S.map((s) => [s[0] + d[2], s[1] + d[1], s[2], s[3], s[4] + d[0]]) : undefined });
  }

  /** עין: כדור קטן — קשתית, אישון (slit — אישון של חתול) ונקודת אור */
  eye(c, r, iris, o = {}) {
    if (THIN) return this;
    const slit = o.slit || 0;
    return this.blob(c, [r * 0.72, r, r], { n: 8, k: 6, mirror: true, ...o, col: (u, d, p) => {
      const fx = o.fwd ?? 0.55, v = norm([p[0] - c[0], p[1] - c[1], p[2] - c[2]]), f = v[0] * (1 - fx) + v[2] * fx, wide = slit ? Math.abs(v[0] * fx - v[2] * (1 - fx)) : 0;
      if (o.glint !== false && v[1] > 0.55 && f > 0.1) return [0.95, 0.95, 0.95, FIX];
      if (f < 0.12) return [0.03, 0.025, 0.02, FIX];
      if (slit ? wide < 0.3 : f > (o.pupil ?? 0.6)) return [0.012, 0.012, 0.015, FIX];
      return [...iris, FIX];
    } });
  }

  /** מוריד את כל מה שנבנה עד עכשיו (לפני הרגליים) */
  drop(dy) { for (const l of [this.a, this.b]) for (let i = 1; i < l.length; i += 3) l[i] -= dy; for (let i = 0; i < this.r.length; i += 4) { if (this.r[i] === RIG.head || this.r[i] === RIG.mane || this.r[i] === RIG.trunk) { this.p[i] -= dy; this.p[i + 2] -= dy; } else if (this.r[i] === RIG.wing) this.p[i + 1] -= dy; } return this; }

  scale(k) { for (const l of [this.a, this.b]) for (let i = 0; i < l.length; i++) l[i] *= k; for (let i = 0; i < this.p.length; i++) this.p[i] *= k; return this; }

  /** (r8-herd) משולשים מוכנים: P ‏[[x, y, z, …]], I; col(נקודה, i) → צבע; בלי תנועה, זהה בשתי התנוחות */
  mesh(P, I, col) {
    const b = this.n; P.forEach((p, i) => { this.a.push(p[0], p[1], p[2]); this.b.push(p[0], p[1], p[2]); const c = col(p, i); this.c.push(c[0], c[1], c[2], c[3] ?? FIX); this.r.push(0, 0, 0, 0); this.p.push(0, 0, 0, 0); }); for (const q of I) this.i.push(b + q); return this;
  }

  /** (r8-herd) כמה קודקודים יש עד עכשיו */
  get n() { return this.a.length / 3; }

  build(name) {
    const nv = this.a.length / 3, g = new THREE.BufferGeometry();
    // שני הנורמלים (A, B) בקידוד אוקטהדרלי בתכונה אחת — מספר התכונות בשיידר מוגבל ל-16, והמשחק מוסיף משלו
    const NA = normals(this.a, this.i, this.soft && this.soft.a), NB = normals(this.b, this.i, this.soft && this.soft.b), oct = new Int16Array(nv * 4), sg = (v) => (v >= 0 ? 1 : -1);
    for (let i = 0; i < nv; i++) [NA, NB].forEach((N, k) => { const x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2], l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / l, v = y / l; if (z < 0) { const q = (1 - Math.abs(v)) * sg(u); v = (1 - Math.abs(u)) * sg(v); u = q; } oct[i * 4 + k * 2] = Math.round(u * 32767); oct[i * 4 + k * 2 + 1] = Math.round(v * 32767); });
    const f = (l, k) => new THREE.BufferAttribute(new Float32Array(l), k);
    g.setAttribute('position', f(this.a, 3)); g.setAttribute('normal', f(NA, 3));
    g.setAttribute('aPosB', f(this.b, 3)); g.setAttribute('aNor', new THREE.BufferAttribute(oct, 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(Uint8Array.from(this.c, (v) => Math.round(clamp(v) * 255)), 4, true));
    g.setAttribute('aRig', f(this.r, 4)); g.setAttribute('aPiv', f(this.p, 4));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    g.name = name; g.userData = { tris: this.i.length / 3, verts: nv };
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    return g;
  }
}

/** איפה פני הראש בנקודה (x, y): ה-z הקדמי ביותר שבו החתך מכיל אותה — כדי שהעין תשב על הפנים ולא בתוכן */
export function faceZ(S, x, y) {
  for (let i = S.length - 1; i > 0; i--) for (let k = 0; k < 12; k++) {
    const t = k / 12, a = S[i], b = S[i - 1], f = (j) => a[j] + (b[j] - a[j]) * t;
    if ((x / f(3)) ** 2 + ((y - f(1)) / f(2)) ** 2 <= 1) return f(0);
  }
  return S[0][0];
}
