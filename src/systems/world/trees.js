// העצים — בנויים בקוד (בלי מודלים ובלי קובצי תמונה): דקל, דולב (עץ רחוב), אלון, זית, אורן הצנובר, ברוש.
// הכתר: גושי ליבה (איקוסהדרון מעוות) + "כרטיסי עלים" — ריבועים עם מסכת עלים שמצוירת בקנבס בזמן הטעינה
// (alpha-test), כך שקו המתאר "עלוותי" ולא מצולע. כפות הדקל — רצועות עם ציור עלעלים.
// לכל סוג: LOD0 (קרוב) ו-LOD1 (בינוני). צבעי קודקוד (כולל הצללה עצמית), aSway (0 בגזע → 1 בקצות) לרוח,
// ונורמלים "כדוריים" לעלווה — הצללה רכה כמו של כתר אמיתי.
import * as THREE from 'three';
import { createNoise3D } from 'simplex-noise';

export const TREE_TYPES = ['palm', 'plane', 'oak', 'olive', 'pine', 'cypress'];

function mulberry(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const noise3 = createNoise3D(mulberry(7310));
const col = (hex) => new THREE.Color(hex);

// ---------- אטלס העלים (קנבס, 1024×256): עלים רחבים · מחטים · כף דקל · לבן מלא (לגזעים) ----------
// R = בהירות העלה, G = כיסוי (alpha). רקע שחור אטום — בלי בעיות premultiply במיפמפים.
export const ATLAS_CELLS = 4;
export const UV_OPAQUE = [0.875, 0.5];
const cellU = (k, u) => (k + u) / ATLAS_CELLS;
export function createLeafAtlas() {
  let cv = null;
  if (typeof document !== 'undefined') cv = document.createElement('canvas');
  else if (typeof OffscreenCanvas !== 'undefined') cv = new OffscreenCanvas(1024, 256);
  if (!cv) return null;
  cv.width = 1024; cv.height = 256;
  const g = cv.getContext('2d');
  if (!g) return null;
  const rnd = mulberry(77);
  // רקע: R בינוני (כדי שלא יהיו שוליים כהים בסינון), G = 0 (שקוף)
  g.fillStyle = 'rgb(190,0,0)'; g.fillRect(0, 0, 1024, 256);
  const fill = (r) => `rgb(${Math.round(r)},255,0)`;
  // 0: עלים רחבים — אשכול עגול
  // אשכולות של עלים (בהירים למעלה), עם קצוות "פרועים"
  for (let c = 0; c < 15; c++) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 78;
    const cx = 128 + Math.cos(a) * rr, cy = 128 + Math.sin(a) * rr;
    for (let i = 0; i < 16; i++) {
      const b = rnd() * Math.PI * 2, d = rnd() * 30;
      const x = cx + Math.cos(b) * d, y = cy + Math.sin(b) * d;
      g.save(); g.translate(x, y); g.rotate(b + (rnd() - 0.5));
      g.fillStyle = fill(175 + rnd() * 80 - ((y - 20) / 236) * 55);
      g.beginPath(); g.ellipse(6, 0, 13 + rnd() * 9, 6 + rnd() * 4, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }
  // 1: מחטים — צרורות קווים
  g.lineCap = 'round';
  for (let c = 0; c < 26; c++) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 92;
    const cx = 256 + 128 + Math.cos(a) * rr, cy = 128 + Math.sin(a) * rr;
    for (let k = 0; k < 16; k++) {
      const b = rnd() * Math.PI * 2, L = 12 + rnd() * 22;
      g.strokeStyle = fill(130 + rnd() * 120); g.lineWidth = 2 + rnd() * 1.5;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(b) * L, cy + Math.sin(b) * L); g.stroke();
    }
  }
  // 2: כף דקל — ציר מרכזי ועלעלים משני הצדדים (v לאורך הכף: למטה = הבסיס)
  const X0 = 512 + 128;
  g.strokeStyle = fill(120); g.lineWidth = 5;
  g.beginPath(); g.moveTo(X0, 256); g.lineTo(X0, 6); g.stroke();
  for (let y = 250; y > 10; y -= 5.5) {
    const t = (256 - y) / 256;
    const L = 118 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.06)), 0.7);
    for (const s of [-1, 1]) {
      g.strokeStyle = fill(160 + rnd() * 90); g.lineWidth = 3.2;
      g.beginPath(); g.moveTo(X0, y); g.quadraticCurveTo(X0 + s * L * 0.5, y - 10, X0 + s * L, y - 26 - rnd() * 8); g.stroke();
    }
  }
  // 3: לבן מלא
  g.fillStyle = '#fff'; g.fillRect(768, 0, 256, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapNearestFilter;
  return tex;
}

// צובר משולשים (לא ממופתח) → BufferGeometry עם position, normal, color, uv, aSway
const UVO = { x: UV_OPAQUE[0], y: UV_OPAQUE[1] };
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = []; this.u = []; }
  tri(a, b, c, na, nb, nc, ca, cb, cc, sa, sb, sc, ua = UVO, ub = UVO, uc = UVO) {
    this.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    this.n.push(na.x, na.y, na.z, nb.x, nb.y, nb.z, nc.x, nc.y, nc.z);
    this.c.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    this.s.push(sa, sb, sc);
    this.u.push(ua.x, ua.y, ub.x, ub.y, uc.x, uc.y);
  }
  // צינור לאורך מסלול: path [Vector3], radii [r], radial — צלעות. colorFn(p, t) → Color, swayFn(p, t)
  tube(path, radii, radial, colorFn, swayFn, capTop = false) {
    const rings = [];
    for (let i = 0; i < path.length; i++) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
      const t = new THREE.Vector3().subVectors(b, a).normalize();
      const ref = Math.abs(t.y) < 0.95 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const u = new THREE.Vector3().crossVectors(t, ref).normalize();
      const v = new THREE.Vector3().crossVectors(t, u).normalize();
      const ring = [];
      for (let k = 0; k < radial; k++) {
        const ang = (k / radial) * Math.PI * 2;
        const nrm = u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(v, Math.sin(ang));
        ring.push({ p: path[i].clone().addScaledVector(nrm, radii[i]), n: nrm });
      }
      rings.push(ring);
    }
    const L = path.length - 1;
    for (let i = 0; i < L; i++) for (let k = 0; k < radial; k++) {
      const a = rings[i][k], b = rings[i][(k + 1) % radial], c = rings[i + 1][k], d = rings[i + 1][(k + 1) % radial];
      const ta = i / L, tb = (i + 1) / L;
      const ca = colorFn(a.p, ta), cb = colorFn(b.p, ta), cc = colorFn(c.p, tb), cd = colorFn(d.p, tb);
      const sa = swayFn(a.p, ta), sb = swayFn(b.p, ta), sc = swayFn(c.p, tb), sd = swayFn(d.p, tb);
      this.tri(a.p, c.p, b.p, a.n, c.n, b.n, ca, cc, cb, sa, sc, sb);
      this.tri(b.p, c.p, d.p, b.n, c.n, d.n, cb, cc, cd, sb, sc, sd);
    }
    if (capTop) {
      const top = path[L], r = rings[L], up = new THREE.Vector3(0, 1, 0), ct = colorFn(top, 1), st = swayFn(top, 1);
      for (let k = 0; k < radial; k++) this.tri(r[k].p, r[(k + 1) % radial].p, top, up, up, up, ct, ct, ct, st, st, st);
    }
  }
  // גוש: איקוסהדרון מעוות ברעש, נורמל כדורי סביב crown, צבע לפי colorFn
  blob(center, scale, detail, opts) {
    const g = new THREE.IcosahedronGeometry(1, detail);
    const pos = g.attributes.position;
    const { crown, amp = 0.22, freq = 1.3, colorFn, sway = 1, seed = 0, sphereK = 0.75 } = opts;
    const P = [], N = [];
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(pos, i);
      const nd = noise3(v.x * freq + seed, v.y * freq + seed * 0.7, v.z * freq - seed);
      v.multiplyScalar(1 + amp * nd);
      v.multiply(scale).add(center);
      P.push(v);
    }
    for (let i = 0; i < P.length; i += 3) {
      const fn = new THREE.Vector3().subVectors(P[i + 1], P[i]).cross(new THREE.Vector3().subVectors(P[i + 2], P[i])).normalize();
      for (let k = 0; k < 3; k++) {
        const sph = new THREE.Vector3().subVectors(P[i + k], crown);
        sph.y *= 1.4;
        sph.normalize();
        N.push(sph.multiplyScalar(sphereK).addScaledVector(fn, 1 - sphereK).normalize());
      }
    }
    for (let i = 0; i < P.length; i += 3) {
      const c0 = colorFn(P[i]), c1 = colorFn(P[i + 1]), c2 = colorFn(P[i + 2]);
      this.tri(P[i], P[i + 1], P[i + 2], N[i], N[i + 1], N[i + 2], c0, c1, c2, sway, sway, sway);
    }
    g.dispose();
  }
  // כרטיסי עלים על פני אליפסואיד: count, size (צלע מלאה), cell (0 עלים / 1 מחטים), upBias — נטייה לאופקי
  cards(center, scale, count, opts) {
    const { crown, colorFn, sway = 1, size = 1.5, cell = 0, seed = 1, upBias = 0, sphereK = 0.8 } = opts;
    const rnd = mulberry(seed * 7919 + 13);
    for (let i = 0; i < count; i++) {
      // נקודה על הספרה (פיזור אחיד בערך — ספירלת פיבונאצ'י עם רעש)
      const k = (i + 0.5) / count;
      const phi = Math.acos(1 - 2 * k), th = i * 2.399963 + rnd() * 0.8;
      const d = new THREE.Vector3(Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th));
      if (d.y < -0.6) d.y = -0.6 + rnd() * 0.2; // פחות כרטיסים מתחת
      d.normalize();
      const p = d.clone().multiply(scale).multiplyScalar(0.8 + rnd() * 0.25).add(center);
      // נורמל הכרטיס: כלפי חוץ, מוטה אקראית (ולמעלה ב-upBias)
      const nrm = d.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5 + upBias, rnd() - 0.5).multiplyScalar(0.9)).normalize();
      const ref = Math.abs(nrm.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const t1 = new THREE.Vector3().crossVectors(nrm, ref).normalize();
      const t2 = new THREE.Vector3().crossVectors(nrm, t1).normalize();
      const rot = rnd() * Math.PI * 2, cr = Math.cos(rot), sr = Math.sin(rot);
      const a1 = t1.clone().multiplyScalar(cr).addScaledVector(t2, sr), a2 = t1.clone().multiplyScalar(-sr).addScaledVector(t2, cr);
      const h = size * (0.8 + rnd() * 0.4) / 2;
      const q = [p.clone().addScaledVector(a1, -h).addScaledVector(a2, -h), p.clone().addScaledVector(a1, h).addScaledVector(a2, -h), p.clone().addScaledVector(a1, h).addScaledVector(a2, h), p.clone().addScaledVector(a1, -h).addScaledVector(a2, h)];
      const uv = [{ x: cellU(cell, 0), y: 0 }, { x: cellU(cell, 1), y: 0 }, { x: cellU(cell, 1), y: 1 }, { x: cellU(cell, 0), y: 1 }];
      const ns = q.map((v) => { const s = new THREE.Vector3().subVectors(v, crown); s.y *= 1.4; return s.normalize().multiplyScalar(sphereK).addScaledVector(nrm, 1 - sphereK).normalize(); });
      const cs = q.map((v) => colorFn(v));
      this.tri(q[0], q[1], q[2], ns[0], ns[1], ns[2], cs[0], cs[1], cs[2], sway, sway, sway, uv[0], uv[1], uv[2]);
      this.tri(q[0], q[2], q[3], ns[0], ns[2], ns[3], cs[0], cs[2], cs[3], sway, sway, sway, uv[0], uv[2], uv[3]);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.s, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// צבע עלווה: כהה למטה (צל עצמי), בהיר למעלה, עם רעש עדין
function foliageColor(base, y0, y1, dark = 0.5, k = 1) {
  const tmp = new THREE.Color();
  return (p) => {
    const t = Math.min(1, Math.max(0, (p.y - y0) / (y1 - y0)));
    const n = noise3(p.x * 0.9, p.y * 0.9, p.z * 0.9) * 0.1;
    return tmp.copy(base).multiplyScalar(k * (dark + (1 - dark) * (t * 0.55 + t * t * 0.45) + n)).clone();
  };
}
function trunkTone(base, y1, stripe = 0) {
  const tmp = new THREE.Color();
  return (p) => {
    const t = Math.min(1, p.y / y1);
    let k = 0.7 + 0.3 * t;
    if (stripe) k *= 0.86 + 0.14 * Math.sin(p.y * stripe);
    return tmp.copy(base).multiplyScalar(k).clone();
  };
}
const swayTrunk = (H, k = 0.15) => (p) => Math.min(1, Math.max(0, p.y / H)) ** 2 * k;
const curvePath = (pts, n) => new THREE.CatmullRomCurve3(pts).getPoints(n);

// ---------- הסוגים ----------
function palm(lod) {
  const b = new Builder();
  const H = 9.5, lean = 0.7;
  const path = curvePath([V(0, -0.3, 0), V(lean * 0.15, H * 0.35, 0), V(lean * 0.6, H * 0.7, 0), V(lean, H, 0)], lod ? 2 : 9);
  const radii = path.map((p) => 0.27 - 0.09 * Math.min(1, p.y / H));
  b.tube(path, radii, lod ? 4 : 7, trunkTone(col('#8A7457'), H, lod ? 0 : 19), swayTrunk(H, 0.12));
  const top = V(lean, H, 0);
  if (!lod) b.tube([V(lean, H - 0.9, 0), V(lean, H - 0.2, 0), V(lean, H + 0.25, 0)], [0.24, 0.38, 0.12], 7, () => col('#6E5A3E'), () => 0.15, true);
  const fronds = lod ? 9 : 16, segs = lod ? 2 : 5;
  const rnd = mulberry(91);
  const leafBase = col('#8FA454'), leafTip = col('#5E8E42');
  const up = V(0, 1, 0);
  for (let f = 0; f < fronds; f++) {
    const az = (f / fronds) * Math.PI * 2 + rnd() * 0.3;
    const el = (f % 3 === 0 ? 0.6 : f % 3 === 1 ? 0.2 : -0.15) + rnd() * 0.15;
    const L = 3.8 + rnd() * 0.8, droop = 2.0 + rnd() * 0.7;
    const dir = V(Math.cos(az), 0, Math.sin(az)), side = V(-Math.sin(az), 0, Math.cos(az));
    const pt = (t) => top.clone().addScaledVector(dir, L * t * Math.cos(el)).add(V(0, L * t * Math.sin(el) - droop * t * t, 0));
    const rows = [];
    for (let s = 0; s <= segs; s++) {
      const t = s / segs, c = pt(t), w = 0.95 * (1 - 0.25 * t);
      const cc = new THREE.Color().copy(leafBase).lerp(leafTip, t).multiplyScalar(0.8 + 0.25 * t + rnd() * 0.05);
      rows.push({ c: c.clone().add(V(0, 0.12 * w, 0)), l: c.clone().addScaledVector(side, w).add(V(0, -0.22 * w, 0)), r: c.clone().addScaledVector(side, -w).add(V(0, -0.22 * w, 0)), col: cc, s: 0.2 + 0.8 * t, v: t });
    }
    const nl = side.clone().multiplyScalar(0.35).add(up).normalize(), nr = side.clone().multiplyScalar(-0.35).add(up).normalize();
    const U = (u, v) => ({ x: cellU(2, u), y: v });
    for (let s = 0; s < segs; s++) {
      const A = rows[s], B = rows[s + 1];
      b.tri(A.c, A.l, B.c, nl, nl, nl, A.col, A.col, B.col, A.s, A.s, B.s, U(0.5, A.v), U(0, A.v), U(0.5, B.v));
      b.tri(A.l, B.l, B.c, nl, nl, nl, A.col, B.col, B.col, A.s, B.s, B.s, U(0, A.v), U(0, B.v), U(0.5, B.v));
      b.tri(A.c, B.c, A.r, nr, nr, nr, A.col, B.col, A.col, A.s, B.s, A.s, U(0.5, A.v), U(0.5, B.v), U(1, A.v));
      b.tri(A.r, B.c, B.r, nr, nr, nr, A.col, B.col, B.col, A.s, B.s, B.s, U(1, A.v), U(0.5, B.v), U(1, B.v));
    }
  }
  return { geo: b.geometry(), H: H + 1.4, R: 4.8 };
}

// עץ עם כתר של גושים + כרטיסי עלים
function blobTree(lod, spec) {
  const b = new Builder();
  const { H, r, lean = 0, trunk_c, leaf, blobs, crownC, y0, y1, branches = [], stripe = 0, dark = 0.5, amp = 0.24, mottled = false, cell = 0, upBias = 0, cards0 = 17, cards1 = 6, cardK = 1 } = spec;
  const trunkTop = V(lean, H, 0);
  const tp = curvePath([V(0, -0.3, 0), V(lean * 0.3, H * 0.5, lean * 0.1), trunkTop], lod ? 1 : 4);
  const bc = mottled
    ? (() => { const a = col(trunk_c), l = col('#CFC4A8'); return (p) => (noise3(p.x * 2.2, p.y * 1.6, p.z * 2.2) > 0.15 ? l.clone() : a.clone()).multiplyScalar(0.75 + 0.25 * Math.min(1, p.y / H)); })()
    : trunkTone(col(trunk_c), H, stripe);
  b.tube(tp, tp.map((p, i) => r * (1 - 0.35 * (i / (tp.length - 1)))), lod ? 4 : 6, bc, swayTrunk(H, 0.05));
  if (!lod) for (const br of branches) {
    const bp = curvePath([trunkTop.clone().add(V(0, -br.from, 0)), br.mid, br.to], 3);
    b.tube(bp, bp.map((p, i) => r * 0.55 * (1 - 0.6 * (i / (bp.length - 1)))), 5, bc, swayTrunk(H, 0.15));
  }
  const fc = foliageColor(col(leaf), y0, y1, dark);
  const core = foliageColor(col(leaf), y0, y1, dark, 0.62);
  const list = lod ? spec.lodBlobs : blobs;
  list.forEach((bl, i) => {
    const sw = 0.6 + 0.4 * ((bl.c.y - y0) / (y1 - y0));
    b.blob(bl.c, bl.s.clone().multiplyScalar(lod ? 0.85 : 0.75), 0, { crown: crownC, colorFn: core, sway: sw, seed: i * 3.1, amp: amp * 0.7 });
    const rAvg = (bl.s.x + bl.s.y + bl.s.z) / 3;
    b.cards(bl.c, bl.s, lod ? cards1 : Math.round(cards0 * cardK * Math.max(0.6, rAvg / 2.2)), { crown: crownC, colorFn: fc, sway: sw, size: rAvg * (lod ? 1.5 : 1.25), cell, seed: i + 1 + lod * 31, upBias });
  });
  return { geo: b.geometry(), H: y1 + 0.6, R: spec.R };
}

function plane(lod) {
  return blobTree(lod, {
    H: 4.8, r: 0.3, lean: 0.2, trunk_c: '#8F8670', mottled: true, leaf: '#73A34C', y0: 4.2, y1: 12, crownC: V(0.2, 8.4, 0), R: 4.6, dark: 0.5,
    branches: [{ from: 0.4, mid: V(1.4, 6.2, 0.4), to: V(2.2, 7.6, 0.6) }, { from: 0.2, mid: V(-0.9, 6.4, -0.5), to: V(-1.8, 7.8, -0.9) }],
    blobs: [{ c: V(0.2, 9.4, 0), s: V(3.0, 2.6, 3.0) }, { c: V(1.9, 7.6, 0.8), s: V(2.3, 2.0, 2.3) }, { c: V(-1.7, 7.9, -0.9), s: V(2.3, 2.1, 2.3) }, { c: V(0.0, 7.4, -2.0), s: V(2.1, 1.9, 2.0) }],
    lodBlobs: [{ c: V(0.2, 8.6, 0), s: V(3.6, 3.3, 3.6) }, { c: V(0.6, 7.3, 0.4), s: V(2.8, 2.0, 2.8) }],
  });
}
function oak(lod) {
  return blobTree(lod, {
    H: 3.0, r: 0.38, lean: -0.2, trunk_c: '#5E5244', leaf: '#5A8740', y0: 2.6, y1: 8.6, crownC: V(0, 5.6, 0), R: 5.0, dark: 0.48,
    branches: [{ from: 0.2, mid: V(1.3, 4.0, 0.5), to: V(2.4, 5.0, 0.8) }, { from: 0.1, mid: V(-1.1, 4.2, -0.4), to: V(-2.2, 5.1, -0.6) }, { from: 0.0, mid: V(0.2, 4.6, -1.2), to: V(0.3, 5.6, -2.0) }],
    blobs: [{ c: V(0, 6.6, 0), s: V(3.0, 2.2, 3.0) }, { c: V(2.3, 5.4, 0.9), s: V(2.3, 1.8, 2.2) }, { c: V(-2.2, 5.5, -0.7), s: V(2.3, 1.9, 2.3) }, { c: V(0.3, 5.2, -2.3), s: V(2.2, 1.7, 2.0) }],
    lodBlobs: [{ c: V(0, 5.9, 0), s: V(4.2, 2.8, 4.0) }, { c: V(0.5, 5.0, 0.6), s: V(3.0, 1.8, 3.0) }],
  });
}
function olive(lod) {
  return blobTree(lod, {
    H: 1.9, r: 0.3, lean: 0.35, trunk_c: '#6B6052', stripe: 7, leaf: '#93A374', y0: 1.6, y1: 5.4, crownC: V(0.3, 3.6, 0), R: 3.6, dark: 0.58, amp: 0.3, cardK: 1.3,
    branches: [{ from: 0.1, mid: V(1.1, 2.6, 0.4), to: V(1.6, 3.3, 0.8) }, { from: 0.0, mid: V(-0.5, 2.7, -0.6), to: V(-1.2, 3.4, -1.0) }],
    blobs: [{ c: V(0.4, 4.2, 0), s: V(2.1, 1.3, 2.0) }, { c: V(1.7, 3.5, 0.9), s: V(1.6, 1.1, 1.5) }, { c: V(-1.2, 3.6, -1.0), s: V(1.7, 1.2, 1.6) }, { c: V(0.0, 3.3, 1.5), s: V(1.4, 1.0, 1.4) }],
    lodBlobs: [{ c: V(0.3, 3.8, 0), s: V(2.9, 1.7, 2.8) }],
  });
}
function pine(lod) {
  // אורן הצנובר — גזע גבוה וכתר "מטרייה" רחב ושטוח
  return blobTree(lod, {
    H: 7.4, r: 0.32, lean: 0.9, trunk_c: '#6E5440', leaf: '#4D7D44', y0: 7.0, y1: 10.8, crownC: V(0.9, 8.6, 0), R: 5.8, dark: 0.6, amp: 0.2, cell: 1, upBias: 0.8, cardK: 1.4,
    branches: [{ from: 1.6, mid: V(2.0, 7.4, 0.6), to: V(2.9, 8.2, 1.0) }, { from: 1.2, mid: V(-0.4, 7.8, -0.9), to: V(-1.3, 8.4, -1.6) }],
    blobs: [{ c: V(0.9, 9.4, 0), s: V(3.3, 1.2, 3.3) }, { c: V(3.0, 8.7, 1.1), s: V(2.4, 1.0, 2.3) }, { c: V(-1.3, 8.8, -1.4), s: V(2.5, 1.0, 2.4) }, { c: V(0.7, 8.6, 2.6), s: V(2.2, 0.95, 2.2) }],
    lodBlobs: [{ c: V(0.9, 9.0, 0), s: V(5.0, 1.4, 5.0) }],
  });
}
function cypress(lod) {
  const b = new Builder();
  const H = 11.5, radial = lod ? 5 : 8, rings = lod ? 4 : 10;
  const leaf = col('#2F5A33');
  const tmp = new THREE.Color();
  b.tube([V(0, -0.3, 0), V(0, 1.0, 0)], [0.22, 0.2], 5, () => col('#5A4A3A'), () => 0);
  const path = [], radii = [];
  const prof = (t) => 1.05 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.95)), 0.75) * (1 - 0.35 * t);
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    path.push(V(0, 0.6 + t * (H - 0.6), 0));
    radii.push(i === rings ? 0.02 : prof(t) * 0.85);
  }
  const cfn = (p) => tmp.copy(leaf).multiplyScalar(0.55 + 0.5 * Math.min(1, p.y / H) + noise3(p.x * 1.4, p.y * 0.9, p.z * 1.4) * 0.08).clone();
  const sub = new Builder();
  sub.tube(path, radii, radial, (p) => cfn(p).multiplyScalar(0.8), (p, t) => 0.3 + 0.7 * t, true);
  for (let i = 0; i < sub.p.length; i += 3) {
    const x = sub.p[i], y = sub.p[i + 1], z = sub.p[i + 2];
    const k = 1 + 0.2 * noise3(x * 1.3, y * 0.8, z * 1.3);
    sub.p[i] = x * k; sub.p[i + 2] = z * k;
  }
  for (const key of ['p', 'n', 'c', 's', 'u']) for (const v of sub[key]) b[key].push(v);
  // כרטיסי מחטים לאורך הגוף — קו מתאר "פרוותי"
  const n = lod ? 0 : 7;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, y = 0.6 + t * (H - 0.6), rr = prof(t);
    b.cards(V(0, y, 0), V(rr * 0.9, 0.9, rr * 0.9), 5, { crown: V(0, y, 0), colorFn: cfn, sway: 0.3 + 0.7 * t, size: Math.max(0.7, rr * 1.4), cell: 1, seed: 40 + i, sphereK: 0.7 });
  }
  return { geo: b.geometry(), H: H + 0.4, R: 1.4 };
}

const BUILDERS = { palm, plane, oak, olive, pine, cypress };

export function buildTreeGeometries() {
  const out = {};
  for (const t of TREE_TYPES) {
    const a = BUILDERS[t](0), b = BUILDERS[t](1);
    out[t] = { lod0: a.geo, lod1: b.geo, H: a.H, R: a.R };
  }
  return out;
}

// ---------- שיחים ודשא (צבע לבן — הגוון מגיע מצבע המופע) ----------
export function buildBushGeometry() {
  const b = new Builder();
  const white = col('#FFFFFF');
  const fc = (p) => white.clone().multiplyScalar(0.62 + 0.45 * Math.min(1, Math.max(0, p.y / 1.1)) + noise3(p.x * 3, p.y * 3, p.z * 3) * 0.1);
  const crown = V(0, 0.25, 0);
  b.blob(V(0, 0.5, 0), V(0.62, 0.5, 0.62), 0, { crown, colorFn: (p) => fc(p).multiplyScalar(0.75), sway: 0.4, seed: 1, amp: 0.25, sphereK: 0.92 });
  b.cards(V(0, 0.55, 0), V(0.75, 0.6, 0.75), 9, { crown, colorFn: fc, sway: 0.4, size: 0.95, cell: 0, seed: 3 });
  return b.geometry();
}
// קנים / עשב גבוה (גדות הנהר, דיונות)
export function buildReedGeometry() {
  const b = new Builder();
  const rnd = mulberry(5);
  const up = V(0, 1, 0);
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 0.25, lean = 0.15 + rnd() * 0.3, h = 1.1 + rnd() * 0.9, w = 0.035;
    const base = V(Math.cos(a) * r, 0, Math.sin(a) * r);
    const tip = base.clone().add(V(Math.cos(a) * lean, h, Math.sin(a) * lean));
    const s = V(-Math.sin(a) * w, 0, Math.cos(a) * w);
    const c0 = col('#FFFFFF').multiplyScalar(0.5), c1 = col('#FFFFFF').multiplyScalar(1.05);
    b.tri(base.clone().add(s), base.clone().sub(s), tip, up, up, up, c0, c0, c1, 0, 0, 1);
  }
  return b.geometry();
}
// גבעול דשא קרוב — 6 עלים דקים
export function buildGrassGeometry() {
  const b = new Builder();
  const rnd = mulberry(17);
  const up = V(0, 1, 0);
  for (let i = 0; i < 7; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 0.14, lean = 0.08 + rnd() * 0.18, h = 0.26 + rnd() * 0.24, w = 0.035 + rnd() * 0.02;
    const base = V(Math.cos(a) * r, -0.02, Math.sin(a) * r);
    const tip = base.clone().add(V(Math.cos(a) * lean, h, Math.sin(a) * lean));
    const s = V(-Math.sin(a) * w, 0, Math.cos(a) * w);
    const c0 = col('#FFFFFF').multiplyScalar(0.7), c1 = col('#FFFFFF').multiplyScalar(1.15);
    b.tri(base.clone().add(s), base.clone().sub(s), tip, up, up, up, c0, c0, c1, 0, 0, 1);
  }
  return b.geometry();
}
