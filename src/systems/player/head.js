// הראש של כל הדמויות — "ריאליזם מסוגנן". משטח אחד רציף: עור, שיער וזקן (כנפח אמיתי מעל העור), בלי קליפות ובלי תפרים.
// איך זה עובד מהר: הפנים הבסיסיות (צורות רכות — SDF: גולגולת, לחיים, לסת, אף, שפתיים) נדגמות פעם אחת לכל רמת פירוט ונשמרות;
// כל דמות מקבלת עיוות משלה (רוחב, לסת, אף, לחיים, גיל) + עובי שיער וזקן לפי הסגנון. גם מסכות הצבע (שפתיים, גבות, זקן, קמטים)
// מחושבות פעם אחת, וכל דמות רק מרכיבה מהן מפת צבע משלה (256²): צבע ב-RGB וחספוס ב-A.
// הפה: חריץ אמיתי עם חלל כהה ושיניים, שנפתח עם עצם הלסת. עיניים על עצמות (מבט), עפעפיים על עצמות (מצמוץ), גבות על עצם.
// מרחב: כמו הדמות (Y למעלה, מבט אל ‎-Z, ימין = ‎+X); המידות הפנימיות יחסית ל-HEAD_O (גובה העיניים).
import * as THREE from 'three';
import { B } from './rig.js';
import { EYE, MOUTH_Y, mouthY, C0, T_LO, headSdf, sdfNormal, rayR, dirOf, sOf, tOf, baseOf, masksOf, hairBottom, hairMask, hairThick, beardOf, beardShift } from './head_base.js';

import { MAT_CLOTH, MAT_SKIN, MAT_GLOSS, SEL, computeNormals, fixWindingRadial, flip, tube, lin, mix, mixc, mulc, clamp01, smooth, grid } from './npc/mesh.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const HEAD_O = [0, 1.673, 0.0];
export const JAW = [0, -0.018, 0.012]; // ציר הלסת (יחסית ל-HEAD_O)

// ---------- עיוות לכל דמות ----------
// f: {width, jaw, nose, cheeks, wrinkles, age(0..1), child, long, chin, brow}
function makeDeform(f) {
  const nk = f.nose === 'big' ? 1 : f.nose === 'round' ? 0.55 : f.nose === 'small' ? -0.6 : f.nose === 'hook' ? 0.8 : 0;
  const nw = f.nose === 'big' ? 0.22 : f.nose === 'round' ? 0.34 : f.nose === 'small' ? -0.1 : f.nose === 'hook' ? 0.06 : 0;
  const hook = f.nose === 'hook' ? 1 : f.nose === 'big' ? 0.45 : 0;
  const jw = (f.jaw || 1) - 1, ck = (f.cheeks ?? 0.4) - 0.4, wd = f.width || 1, age = f.age || 0, ch = f.child || 0;
  const lg = (f.long || 1) - 1, chn = f.chin || 0;
  return (x, y, z, o) => {
    const ax = Math.abs(x);
    const front = smooth(0.0, -0.05, z);
    let X = x * (1 + (wd - 1) * 0.6), Y = y, Z = z;
    // לסת וסנטר
    const low = smooth(-0.03, -0.085, y);
    X *= 1 + jw * 1.5 * low - ch * 0.08 * low;
    Z -= (jw * 0.05 + chn * 0.006) * smooth(-0.08, -0.1, y) * front * smooth(0.04, 0.0, ax);
    // לחיים: מלאות / שקועות
    const cg = Math.exp(-(((ax - 0.042) / 0.02) ** 2) - (((y + 0.034) / 0.026) ** 2)) * front;
    X += Math.sign(x) * cg * (ck * 0.012 + ch * 0.004 - age * 0.0015); Z -= cg * (ck * 0.008 + ch * 0.004);
    // אף
    const ng = Math.exp(-((x / 0.0165) ** 2)) * smooth(0.012, -0.024, y) * smooth(-0.051, -0.043, y) * front;
    if (ng > 0.001) {
      const tip = smooth(-0.005, -0.035, y);
      Z -= ng * (nk * (0.0025 + 0.0045 * tip) - ch * 0.004 * tip + hook * 0.0042 * Math.exp(-(((y + 0.008) / 0.012) ** 2)));
      Y -= ng * (nk * 0.0022 * tip + age * 0.0016 * tip - ch * 0.002 * tip);
      X += x * ng * tip * (nw + 0.12 * age);
    }
    // גיל: שקיות, קפלים ולחיים צונחות
    if (age > 0.3) {
      const a = (age - 0.3) / 0.7;
      const jowl = Math.exp(-(((ax - 0.036) / 0.014) ** 2) - (((y + 0.083) / 0.015) ** 2)) * smooth(-0.02, -0.05, z);
      X += Math.sign(x) * jowl * a * 0.0035; Y -= jowl * a * 0.004;
    }
    Y *= 1 + lg * smooth(0, -0.05, y) * 0.9;
    // ילד: פנים קצרות יותר, מצח גבוה
    if (ch) { Y *= 1 - 0.1 * ch * smooth(0.0, -0.06, y); Y += ch * 0.004 * smooth(0.04, 0.1, y); }
    o[0] = X; o[1] = Y; o[2] = Z;
    return o;
  };
}

const S8 = new Uint8Array(4097);
for (let k = 0; k <= 4096; k++) { const c = k / 4096; S8[k] = Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); }
const s8 = (c) => S8[(c <= 0 ? 0 : c >= 1 ? 1 : c) * 4096 | 0];

// מפת הראש של דמות אחת
const TEXC = new Map(); // מפתח מראה → {tex, n}
// px — הפיקסלים כבר חושבו ב-Worker (core/interior_jobs.js 'npc.all'); בלי — מחושבים כאן, בצעדים
export function* headTextureSteps(F, S, px = null) {
  const key = JSON.stringify([F.skin, F.hairC, F.browC, F.beardC, F.hair, F.beard, F.brow, F.age, F.wrinkles, F.child, S]);
  const hit = TEXC.get(key);
  if (hit) { hit.n++; return hit.tex; }
  yield;
  const D = px || (yield* headPixels(F, S));
  // דמות זהה נבנתה בין הצעדים
  const twin = TEXC.get(key);
  if (twin) { twin.n++; return twin.tex; }
  const tex = new THREE.DataTexture(D, S, S, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = 2;
  tex.name = 'human-face'; tex.needsUpdate = true;
  tex.userData = { key };
  TEXC.set(key, { tex, n: 1 });
  return tex;
}
// הפיקסלים של מפת הראש — חישוב טהור (רץ גם ב-Worker)
export function* headPixels(F, S) {
  const M = masksOf(S), n = S * S;
  const D = new Uint8Array(n * 4);
  const skin = F.skin, hair = F.hairC, brow = F.browC, bc = F.beardC;
  const lipC = mixc([skin[0] * 0.84, skin[1] * 0.62, skin[2] * 0.6], [0.38, 0.16, 0.13], 0.25);
  const red = [Math.min(1, skin[0] * 1.06), skin[1] * 0.74, skin[2] * 0.68];
  const bm = F.beard === 'goatee' ? M.goatee : F.beard === 'mustache' ? M.mus : M.beard;
  const dens = { full: 0.97, short: 0.9, goatee: 0.92, mustache: 0.95, stubble: 0.42, none: F.child || F.age < 0.01 ? 0 : 0.1 }[F.beard] ?? 0;
  const style = F.hair, wr = F.wrinkles || 0;
  const hl = new Float32Array(S);
  for (let tx = 0; tx < S; tx++) hl[tx] = style === 'none' ? 9 : hairBottom(style, M.az[tx]);
  const bt = 0.7 + 0.55 * F.brow;
  for (let o = 0; o < n; o++) {
    if (o && !(o & 0x1fff)) yield; // כל 32 שורות
    const tx = o % S, y = M.y[o];
    const p = M.pore[o];
    let k = 1 + 0.035 * p;
    let r = skin[0] * k, g = skin[1] * k, b = skin[2] * k;
    const bl = M.blush[o] * (0.55 + 0.4 * (F.child || 0));
    if (bl > 0.002) { r += (red[0] - r) * bl; g += (red[1] - g) * bl; b += (red[2] - b) * bl; }
    const e = M.eye[o] * (0.16 + 0.12 * F.age);
    if (e > 0.004) { r *= 1 - 0.5 * e; g *= 1 - 0.85 * e; b *= 1 - 0.7 * e; }
    let rough = 0.52 - 0.05 * M.blush[o] + 0.05 * p;
    const lm = M.lip[o];
    if (lm > 0.004) {
      const dy = (y - mouthY(M.x[o])) / 0.0013, kk = 0.8 * lm, sh = (y > MOUTH_Y ? 0.8 : 0.82) * (1 + 0.08 * p) * (1 - 0.62 * Math.exp(-dy * dy)); // קו הפה כהה
      r += (lipC[0] * sh - r) * kk; g += (lipC[1] * sh - g) * kk; b += (lipC[2] * sh - b) * kk;
      rough -= 0.12 * lm;
    }
    let ao = M.ao[o];
    if (wr > 0) ao *= 1 - 0.3 * wr * M.wr[o];
    r *= ao; const ag = ao * (0.86 + 0.14 * ao); g *= ag; b *= ag; // הצל בעור — חם
    // גבות
    const bd = M.browD[o] / bt;
    if (bd < 1.25) { const m = clamp01((1.2 - bd) * 1.7) * (0.62 + 0.55 * M.str[o]); const kk = m > 0.94 ? 0.94 : m; r += (brow[0] - r) * kk; g += (brow[1] - g) * kk; b += (brow[2] - b) * kk; rough += (0.8 - rough) * kk; }
    // זקן
    const bv = bm[o];
    if (bv > 0.01 && dens > 0) {
      const str = M.str[o];
      // קצה: קווצות בודדות (לא קו חד)
      let m = F.beard === 'none' || F.beard === 'stubble' ? bv * dens * (0.6 + 0.8 * (p + 0.5)) : clamp01((bv * 1.5 - 0.62 * (1 - str) - 0.05) * 1.15) * dens;
      if (m > 1) m = 1;
      const sh = F.beard === 'none' || F.beard === 'stubble' ? 1 : 0.5 + 1.05 * str + 0.45 * (M.str2[o] - 0.5);
      r += (bc[0] * sh - r) * m; g += (bc[1] * sh - g) * m; b += (bc[2] * sh - b) * m;
      rough += (0.72 - rough) * m;
    }
    // שיער
    const h = y - hl[tx];
    if (h > -0.006) {
      const str = M.str[o];
      let m = clamp01((h + 0.0025 - 0.0048 * (1 - str)) / 0.0042);
      if (style === 'bald_ring') m *= hairMask(style, M.az[tx], y, 0.005);
      if (m > 0) {
        const sh = 0.5 + 1.0 * str + 0.5 * (M.str2[o] - 0.5);
        const low = 0.72 + 0.28 * clamp01(h / 0.02); // המדורג בצדדים — מעט עור מציץ
        const kk = m * low;
        r += (hair[0] * sh - r) * kk; g += (hair[1] * sh - g) * kk; b += (hair[2] * sh - b) * kk;
        rough += ((style === 'slick' ? 0.36 : 0.6) - rough) * m;
      }
    }
    const q = o * 4;
    D[q] = s8(r); D[q + 1] = s8(g); D[q + 2] = s8(b); D[q + 3] = clamp(rough, 0.2, 1) * 255;
  }
  return D;
}
export function releaseHeadTexture(tex) {
  const e = tex && tex.userData && TEXC.get(tex.userData.key);
  if (e && --e.n <= 0) { TEXC.delete(tex.userData.key); tex.dispose(); }
}

// ---------- עפעפיים (קנוני, שמור) ----------
const LID_H = 1.22;
const lidUp = (s) => 0.43 * Math.pow(clamp01(1 - s * s), 0.55) + 0.0 + 0.04 * clamp(s, -1, 1);
const lidLo = (s) => -0.34 * Math.pow(clamp01(1 - s * s), 0.62) + 0.0 + 0.04 * clamp(s, -1, 1);
function skinAlong(cx, cy, cz, d, r0, r1) {
  let lo = r0, hi = r0;
  if (headSdf(cx + d[0] * r0, cy + d[1] * r0, cz + d[2] * r0) > 0) return r0;
  while (hi < r1) { hi += 0.0012; if (headSdf(cx + d[0] * hi, cy + d[1] * hi, cz + d[2] * hi) > 0) break; lo = hi; }
  for (let it = 0; it < 7; it++) { const m = (lo + hi) / 2; if (headSdf(cx + d[0] * m, cy + d[1] * m, cz + d[2] * m) > 0) hi = m; else lo = m; }
  return (lo + hi) / 2;
}
const LIDS = new Map();
function lidBase(upper, sx, NS) {
  const key = (upper ? 100 : 0) + NS * 2 + (sx > 0 ? 1 : 0);
  let L = LIDS.get(key);
  if (L) return L;
  const ex = sx * EYE.x, ey = EYE.y, ez = EYE.z, R = EYE.r;
  const rows = upper
    ? [[-0.03, 0.0001, 'lash'], [0.0, 0.0011, 'lash'], [0.075, 0.0017, 'lid'], [0.26, 0.0016, 'lid'], [0.44, 0.0004, 'skin'], [0.66, -0.0012, 'skin']]
    : [[0.0, 0.0002, 'wet'], [-0.05, 0.001, 'low'], [-0.2, 0.001, 'skin'], [-0.44, -0.0012, 'skin']];
  const p = [], n = [], uv = [], i = [], tag = [];
  for (const [dEl, dr0, tg] of rows) for (let k = 0; k <= NS; k++) {
    const s = -1.06 + (2.22 * k) / NS, q = clamp01(1 - s * s), h = s * LID_H;
    const el = (upper ? lidUp(s) : lidLo(s)) + dEl * (1 - 0.35 * (1 - q));
    const dr = dr0 > 0 ? dr0 * (0.15 + 0.85 * smooth(1.1, 0.7, Math.abs(s))) : dr0;
    const d = [Math.cos(el) * Math.sin(h) * sx, Math.sin(el), -Math.cos(el) * Math.cos(h)];
    const rs = skinAlong(ex, ey, ez, d, R - 0.004, R + 0.03);
    let rr, nn;
    const ns = sdfNormal(ex + d[0] * rs, ey + d[1] * rs, ez + d[2] * rs);
    if (dr < 0) { rr = Math.min(rs + dr, R + 0.0022); nn = ns; } else {
      rr = Math.max(R + dr, rs - 0.0004);
      rr = mix(rr, rs - 0.0004, smooth(0.9, 1.08, Math.abs(s)));
      rr = Math.min(rr, R + 0.0034);
      const t3 = smooth(R + dr - 0.0006, R + dr + 0.0004, rs);
      nn = [d[0] * (1 - t3) + ns[0] * t3, d[1] * (1 - t3) + ns[1] * t3, d[2] * (1 - t3) + ns[2] * t3];
      const l = Math.hypot(nn[0], nn[1], nn[2]) || 1; nn = [nn[0] / l, nn[1] / l, nn[2] / l];
    }
    const X = ex + d[0] * rr, Y = ey + d[1] * rr, Z = ez + d[2] * rr;
    p.push(X, Y, Z); n.push(nn[0], nn[1], nn[2]); tag.push(tg);
    const az = Math.atan2(X - C0[0], -(Z - C0[2])), e2 = Math.atan2(Y - C0[1], Math.hypot(X - C0[0], Z - C0[2]));
    uv.push(sOf(az), tOf(e2, az));
  }
  for (let ri = 0; ri < rows.length - 1; ri++) for (let k = 0; k < NS; k++) { const a = ri * (NS + 1) + k, b = a + 1, c = a + NS + 1, d = c + 1; i.push(a, c, b, b, c, d); }
  fixWindingRadial(p, i, [ex, ey, ez]);
  L = { p, n, uv, i, tag };
  LIDS.set(key, L);
  return L;
}

// ---------- הראש ----------
// F: {skin, hairC, browC, beardC, iris, sclera (לינארי), hair, beard, brow, age 0..1, wrinkles, width, jaw, nose, cheeks, long, chin, child, beardLen, covered, peyot, kippah}
// q: {head:[NA, NE], eye:bool, S}
export function* buildHead(bld, F, q) {
  const [NA, NE] = q.head, slit = !!q.eye;
  const b = baseOf(NA, NE, slit), nV = (NA + 1) * (NE + 1);
  const def = makeDeform(F), O = HEAD_O, t3 = [0, 0, 0];
  const bf = beardOf[F.beard] || beardOf.none, vol = F.beard === 'full' || F.beard === 'short' || F.beard === 'goatee' || F.beard === 'mustache';
  const p = new Array(nV * 3), cols = new Array(nV * 3), OFF = new Float32Array(nV);
  let top = 0;
  for (let v = 0, k = 0; v < nV; v++, k += 3) {
    const x = b.P[k], y = b.P[k + 1], z = b.P[k + 2], az = b.az[v];
    def(x, y, z, t3);
    const ht = F.hair === 'none' ? 0 : hairThick(F.hair, x, y, z, az, F.covered);
    let ox = 0, oy = 0, oz = 0;
    let off = ht;
    if (ht > 0) { ox = b.D[k] * ht; oy = b.D[k + 1] * ht; oz = b.D[k + 2] * ht; }
    let m = 0;
    if (vol && y < 0.012 && z < 0.03) {
      m = bf(x, y, z) * (F.beard === 'full' ? 1 : smooth(-0.13, -0.116, y + 0.004 * smooth(-0.07, 0.01, z)));
      if (m > 0.01) { const s = beardShift(F.beard, x, y, z, m, az, F.beardLen); ox += b.N[k] * s[0]; oy += b.N[k + 1] * s[0] - s[1]; oz += b.N[k + 2] * s[0] - s[2]; off = Math.max(off, s[0] + s[1]); }
    }
    OFF[v] = off;
    p[k] = t3[0] + ox + O[0]; p[k + 1] = t3[1] + oy + O[1]; p[k + 2] = t3[2] + oz + O[2];
    if (p[k + 1] > top) top = p[k + 1];
    let ao = 1;
    if (ht > 0) ao *= 0.86 + 0.14 * smooth(0, 0.05, y - hairBottom(F.hair, az));
    if (F.beard === 'full' && m > 0.1) ao *= 1 - 0.25 * smooth(-0.095, -0.115, y) * smooth(-0.07, -0.03, z);
    cols[k] = cols[k + 1] = cols[k + 2] = ao;
  }
  const i = [];
  const row = NA + 1;
  const slitJ = slit ? b.T.indexOf(T_LO) : -1;
  // רוחב הפתח: עד העמודה האחרונה שליד זוויות הפה
  let xe = 0;
  if (slit) for (let k = 0; k <= NA; k++) { const o = (slitJ * row + k) * 3, x = Math.abs(b.P[o]); if (b.P[o + 2] < 0 && x < 0.0272 && x > xe) xe = x; }
  for (let j = 0; j < NE; j++) for (let k = 0; k < NA; k++) {
    const a = j * row + k;
    if (j === slitJ) { const xm = Math.max(Math.abs(b.P[a * 3]), Math.abs(b.P[(a + 1) * 3])); if (xm <= xe + 1e-6 && b.P[a * 3 + 2] < 0) continue; } // פתח הפה
    i.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
  }
  // חיוך (ילדי המקהלה): זוויות הפה עולות ונמשכות מעט החוצה, והלחיים מתרוממות
  if (F.smile) for (let v = 0; v < nV; v++) {
    const k = v * 3, x = b.P[k], y = b.P[k + 1], ax = Math.abs(x); if (b.P[k + 2] > -0.04 || ax > 0.055) continue;
    const g1 = F.smile * Math.exp(-(((ax - 0.024) / 0.0105) ** 2) - (((y - MOUTH_Y) / 0.013) ** 2)), g2 = F.smile * Math.exp(-(((ax - 0.034) / 0.014) ** 2) - (((y - MOUTH_Y - 0.026) / 0.013) ** 2));
    p[k] += Math.sign(x) * 0.0022 * g1; p[k + 1] += 0.0062 * g1 + 0.0018 * g2; p[k + 2] -= 0.0022 * g2;
  }
  fixWindingRadial(p, i, [O[0] + C0[0], O[1] + C0[1], O[2] + C0[2]]);
  const nm = computeNormals(p, i), n = new Array(nV * 3);
  for (let v = 0, k = 0; v < nV; v++, k += 3) {
    const t = smooth(0.0002, 0.0014, OFF[v]);
    const nx = b.N[k] * (1 - t) + nm[k] * t, ny = b.N[k + 1] * (1 - t) + nm[k + 1] * t, nz = b.N[k + 2] * (1 - t) + nm[k + 2] * t;
    const l = Math.hypot(nx, ny, nz) || 1;
    n[k] = nx / l; n[k + 1] = ny / l; n[k + 2] = nz / l;
  }
  const HB = [[B.head, 1]];
  const loRow = slit ? slitJ : -1;
  const jawAt = (x, y, z, v) => {
    const ax = Math.abs(x);
    const jr = v >= 0 && slit ? (v / row | 0) : -1;
    const c = jr >= 0 ? (jr <= loRow ? 1 : 0) : (y < mouthY(x) ? 1 : 0);
    const down = smooth(-0.045, -0.092, y);
    // השפה התחתונה: הכי הרבה במרכז, אפס בזוויות הפה (פתח מעוגל); למטה מהשפה — כל הסנטר
    const u = slit ? ax / xe : ax / 0.0232, par = u < 1 ? Math.pow(1 - u * u, 0.65) : 0;
    const base = mix(1, down, smooth(0.018, 0.032, ax));
    const w = mix(c * mix(par, base, smooth(0, 0.02, mouthY(x) - y)), down, smooth(0.028, 0.046, ax));
    return w * smooth(0.025, -0.025, z);
  };
  bld.add({ p, i, n, uv: b.uv, cols, sel: SEL.FACE, mat: MAT_SKIN, rough: 0.55,
    w: (x, y, z, v) => {
      const k = v * 3, cx = b.P[k], cy = b.P[k + 1], cz = b.P[k + 2];
      const jw = jawAt(cx, cy, cz, v);
      if (jw > 0.004) return [[B.head, 1 - jw], [B.jaw, jw]];
      if (slit && cz < -0.05 && cy > 0.004 && cy < 0.045) { const bw = 0.85 * Math.exp(-(((cy - 0.019) / 0.0085) ** 2)) * smooth(0.06, 0.045, Math.abs(cx)); return bw > 0.01 ? [[B.head, 1 - bw], [B.brow, bw]] : HB; }
      return HB;
    } });

  yield;
  const D3 = (x, y, z) => { def(x, y, z, t3); return [t3[0] + O[0], t3[1] + O[1], t3[2] + O[2]]; };
  const pivots = { jaw: [JAW[0] + O[0], JAW[1] + O[1], JAW[2] + O[2]], brow: [0, 0.02 + O[1], -0.08 + O[2]] };

  // ===== עיניים =====
  for (const sx of [-1, 1]) {
    const c = D3(sx * EYE.x, EYE.y, EYE.z), R = EYE.r;
    const nmS = sx < 0 ? 'L' : 'R';
    pivots['lid' + nmS] = c; pivots['eye' + nmS] = c;
    const SG = slit ? (q.hand === 2 ? 14 : 10) : 6;
    // [זווית מהציר, צבע] — קווי צבע חדים בזכות טבעות כפולות
    const iris = F.iris, irisO = mulc(iris, 0.45), scl = F.sclera;
    const rings = slit ? [[0, BLK], [0.2, BLK], [0.2, mulc(iris, 1.5)], [0.4, iris], [0.48, irisO], [0.54, scl], [1.32, mulc(mixc(scl, F.skin, 0.4), 0.8)]]
      : [[0, BLK], [0.44, irisO], [0.44, scl], [1.2, mulc(scl, 0.85)]];
    const pp = [], nn = [], cc = [], ii = [];
    for (const [a, col] of rings) for (let k = 0; k <= SG; k++) {
      const th = (k / SG) * Math.PI * 2, sa = Math.sin(a), ca = Math.cos(a);
      const lx = sa * Math.cos(th), ly = sa * Math.sin(th), lz = -ca;
      const bulge = a < 0.5 ? 1.02 : 1;
      pp.push(c[0] + lx * R * bulge, c[1] + ly * R * bulge, c[2] + lz * R * bulge);
      nn.push(lx, ly, lz);
      // הצל של העפעף העליון על גלגל העין
      const sh = 1 - 0.42 * smooth(0.1, 0.62, ly);
      cc.push(col[0] * sh, col[1] * sh, col[2] * sh);
    }
    for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < SG; k++) { const a = j * (SG + 1) + k; ii.push(a, a + SG + 1, a + 1, a + 1, a + SG + 1, a + SG + 2); }
    fixWindingRadial(pp, ii, c);
    bld.add({ p: pp, i: ii, n: nn, cols: cc, mat: MAT_GLOSS, rough: 0.12, w: [[B['eye' + nmS], 1]] });
    if (slit) {
      // נקודת אור (לשני הגלגלים מאותו צד — כמו שמש אחת), ונקודה קטנה ממול
      for (const [gx, gy, gr, gk] of [[0.27, 0.27, 0.105, 1], [-0.2, -0.2, 0.05, 0.55]]) {
        const pg = [], ig = [], cg = [], ng = [];
        const g0 = [gx, gy, -Math.sqrt(1 - gx * gx - gy * gy)];
        for (let k = 0; k <= 6; k++) {
          const a = k === 6 ? 0 : (k / 6) * Math.PI * 2, rr = k === 6 ? 0 : gr;
          const lx = g0[0] + Math.cos(a) * rr, ly = g0[1] + Math.sin(a) * rr, lz = -Math.sqrt(Math.max(0, 1 - lx * lx - ly * ly));
          pg.push(c[0] + lx * R * 1.032, c[1] + ly * R * 1.032, c[2] + lz * R * 1.032); ng.push(lx, ly, lz);
          cg.push(gk, gk, gk);
        }
        for (let k = 0; k < 6; k++) ig.push(6, k, (k + 1) % 6);
        fixWindingRadial(pg, ig, c);
        bld.add({ p: pg, i: ig, n: ng, cols: cg, mat: MAT_GLOSS, rough: 0.3, w: [[B['eye' + nmS], 1]] });
      }
      for (const upper of [true, false]) {
        const NS = q.hand === 2 ? 10 : 8, L = lidBase(upper, sx, NS);
        const pl = [], cl = [];
        const lash = mulc(F.browC, 0.5), rt = (a) => [a[0] / F.skin[0], a[1] / F.skin[1], a[2] / F.skin[2]];
        const LC2 = { lash: rt(lash), lid: [0.97, 0.93, 0.91], wet: rt([F.skin[0] * 0.92, F.skin[1] * 0.72, F.skin[2] * 0.68]), low: [0.97, 0.9, 0.88], skin: [1, 1, 1] };
        // הסטת העין אחרי העיוות (הפנים רחבות יותר וכו')
        const dx = c[0] - (sx * EYE.x + O[0]), dy = c[1] - (EYE.y + O[1]), dz = c[2] - (EYE.z + O[2]);
        for (let v = 0; v < L.tag.length; v++) { pl.push(L.p[v * 3] + O[0] + dx, L.p[v * 3 + 1] + O[1] + dy, L.p[v * 3 + 2] + O[2] + dz); const lc = LC2[L.tag[v]]; cl.push(Math.min(1, lc[0]), Math.min(1, lc[1]), Math.min(1, lc[2])); }
        bld.add({ p: pl, i: L.i, n: L.n, uv: L.uv, cols: cl, sel: SEL.FACE, mat: MAT_SKIN, w: upper ? (x, y, z, v) => { const r = v / (NS + 1) | 0; const k = r < 4 ? 1 : r === 4 ? 0.5 : 0; return k === 1 ? [[B['lid' + nmS], 1]] : k ? [[B['lid' + nmS], k], [B.head, 1 - k]] : HB; } : HB });
      }
    }
  }

  yield;
  // ===== חלל הפה ושיניים: נבנה מהשפה של החריץ עצמו (בלי מרווחים) =====
  if (slit) {
    const ks = [];
    for (let k = 0; k <= NA; k++) { const o = (slitJ * row + k) * 3; if (b.P[o + 2] < 0 && Math.abs(b.P[o]) < 0.034) ks.push(k); }
    const vAt = (r, k) => { const o = ((slitJ + r) * row + k) * 3; return [p[o], p[o + 1], p[o + 2]]; };
    const pp = [], ii = [], ww = [], cc = [], nk = ks.length;
    const zb = Math.max(...ks.map((k) => Math.max(vAt(0, k)[2], vAt(1, k)[2]))) + 0.01; // קיר אחורי ישר — נראה מכל צד
    for (let r = 0; r < 4; r++) for (const k of ks) {
      const u = vAt(1, k), l = vAt(0, k), t = r / 3, in1 = r === 0 || r === 3 ? 0 : 1;
      const q0 = r < 2 ? u : l;
      const e = k === ks[0] || k === ks[nk - 1] ? 0 : 1; // בקצוות החלל נסגר אל זווית הפה
      pp.push(q0[0], q0[1] + e * (r === 1 ? 0.0045 : r === 2 ? -0.0045 : 0), in1 ? zb : q0[2]);
      const o = (slitJ * row + k) * 3, jw = jawAt(b.P[o], b.P[o + 1], b.P[o + 2], slitJ * row + k);
      ww.push(r < 2 ? HB : [[B.head, 1 - jw], [B.jaw, jw]]);
      cc.push(...(in1 ? [0.03, 0.006, 0.005] : [0.1, 0.028, 0.022])); void t;
    }
    for (let r = 0; r < 3; r++) for (let k = 0; k < nk - 1; k++) { const a = r * nk + k; ii.push(a, a + 1, a + nk, a + 1, a + nk + 1, a + nk); }
    { // הקיר האחורי פונה החוצה (‎-Z), אל מי שמסתכל לתוך הפה
      const m = (nk + (nk >> 1)) * 3, a = [pp[m + 3] - pp[m], pp[m + 4] - pp[m + 1]], d = [pp[m + nk * 3] - pp[m], pp[m + nk * 3 + 1] - pp[m + 1]];
      if (a[0] * d[1] - a[1] * d[0] > 0) { const f = flip(ii); for (let k = 0; k < ii.length; k++) ii[k] = f[k]; }
    }
    bld.add({ p: pp, i: ii, cols: cc, mat: MAT_CLOTH, rough: 0.9, w: (x, y, z, v) => ww[v] });
    const c = D3(0, MOUTH_Y, -0.0905);
    const teeth = grid(1, 6, (j, k) => { const a = -1 + k / 3; return [c[0] + a * 0.0138, c[1] + mouthY(a * 0.0138) - MOUTH_Y + (j ? 0.005 : -0.0017), c[2] + 0.0068 + 0.0085 * a * a]; });
    fixWindingRadial(teeth.p, teeth.i, [c[0], c[1], c[2] + 0.2]);
    bld.add({ p: teeth.p, i: teeth.i, mat: MAT_GLOSS, rough: 0.35, color: [0.56, 0.52, 0.45], w: HB });
  }

  // ===== אוזניים: משטח עם שפה (הליקס) מורמת, שקע הקונכייה ותנוך =====
  for (const sx of [-1, 1]) {
    const SG = slit ? (q.hand === 2 ? 14 : 11) : 7, rows = slit ? [0, 0.45, 0.72, 0.88, 1.0, 1.0, 0.8] : [0, 0.75, 1.0, 0.7];
    const base = D3(sx * 0.0715, -0.011, 0.012);
    const H = 0.0305 + 0.004 * F.age, W = 0.0175;
    const pp = [], cc = [], ii = [];
    for (let j = 0; j < rows.length; j++) for (let k = 0; k <= SG; k++) {
      const a = (k / SG) * Math.PI * 2, r = rows[j], back = slit ? j >= 5 : j >= 3;
      const cy = Math.sin(a), cz = Math.cos(a);
      // קו מתאר: עליון רחב ומעוגל, תנוך צר
      const wy = cy > 0 ? 1 : 1.04, wz = (cz > 0 ? 1.06 : 0.86) * (1 - 0.42 * smooth(-0.1, -0.95, cy));
      let ly = cy * r * H * wy, lz = cz * r * W * wz + 0.004 * cy * r;
      // עומק: שפה בולטת, קונכייה שקועה מאחורי תעלת השמע; התנוך שטוח
      let out = back ? 0.001 - 0.006 * (1 - r) : 0.0062 * smooth(0.4, 0.92, r) * smooth(-1.0, -0.2, cy) - 0.0035 * smooth(0.75, 0.2, r) + 0.0022 * Math.exp(-(((r - 0.72) / 0.12) ** 2)) * (cy > -0.4 ? 1 : 0.4);
      if (cz < -0.55 && Math.abs(cy) < 0.55 && !back) out -= 0.003 * r; // הקצה הקדמי נבלע בלחי
      const flare = 0.42;
      const X = out * Math.cos(flare) + (lz + W) * Math.sin(flare) * 0.62, Z = lz * Math.cos(flare) - out * 0.4;
      const tl = -0.16;
      pp.push(base[0] + sx * (X - 0.001), base[1] + ly * Math.cos(tl) - Z * Math.sin(tl), base[2] + ly * Math.sin(tl) + Z * Math.cos(tl));
      const in2 = back ? 0.3 : smooth(0.85, 0.3, r);
      const c1 = mulc([F.skin[0], F.skin[1] * 0.86, F.skin[2] * 0.82], 1 - 0.34 * in2);
      cc.push(c1[0], c1[1], c1[2]);
    }
    for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < SG; k++) { const a = j * (SG + 1) + k; ii.push(a, a + SG + 1, a + 1, a + 1, a + SG + 1, a + SG + 2); }
    // כיוון: פני האוזן החוצה
    let sc = 0;
    { const n2 = computeNormals(pp, ii); for (let k = 0; k <= SG; k++) sc += n2[(SG + 1 + k) * 3] * sx; }
    const def2 = computeNormals(pp, sc < 0 ? flip(ii) : ii);
    bld.add({ p: pp, i: sc < 0 ? flip(ii) : ii, n: def2, cols: cc, mat: MAT_SKIN, w: HB });
  }

  // ===== פאות: קווצה מסתלסלת לפני האוזן, יוצאת מתוך השיער =====
  if (F.peyot && slit) for (const sx of [-1, 1]) {
    const L = F.peyot, path = [], N2 = 9;
    for (let k = 0; k <= N2; k++) {
      const t = k / N2, w = smooth(0.15, 0.5, t);
      const a = D3(sx * 0.0695, 0.014 - L * t, -0.0065);
      path.push({ c: [a[0] + sx * (0.0035 + 0.0035 * Math.sin(Math.min(1, t * 1.3) * Math.PI) + 0.0028 * w * Math.sin(t * 15)), a[1], a[2] + 0.0036 * w * Math.cos(t * 15)], rs: 0.0032 * (1 - 0.55 * t), ru: 0.0056 * (1 - 0.55 * t) });
    }
    const tb = tube(path, 5, [1, 0, 0], { bulge: 1.2 });
    bld.add({ ...tb, mat: MAT_SKIN, sel: SEL.PLAIN, rough: 0.7, w: HB, color: (x, y, z, v) => mulc(F.hairC, 1.25 + 1.0 * ((v * 7) % 5) / 5) });
  }

  // נקודה על הראש (כולל שיער) לפי כיוון — לכיפה, לכובעים ולמשקפיים. az: 0 = קדימה
  const surf = (az0, el, extra = 0) => {
    const az = az0 > Math.PI ? az0 - 2 * Math.PI : az0;
    const d = dirOf(az, el), r = rayR(d[0], d[1], d[2]);
    const x = C0[0] + d[0] * r, y = C0[1] + d[1] * r, z = C0[2] + d[2] * r;
    def(x, y, z, t3);
    const h = (F.hair === 'none' ? 0 : hairThick(F.hair, x, y, z, az, F.covered)) + extra;
    return [t3[0] + d[0] * h + O[0], t3[1] + d[1] * h + O[1], t3[2] + d[2] * h + O[2]];
  };
  return { pivots, top, surf, point: D3 };
}
const BLK = [0.004, 0.004, 0.004];
