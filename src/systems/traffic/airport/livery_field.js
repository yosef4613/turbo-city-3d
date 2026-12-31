// שדה הצבע של עטיפות חברות התעופה — החלק החישובי של livery_q.js (מכונה 46: הופרד כמו שהוא), בלי קנבס ובלי DOM:
// רץ גם ב-Worker בזמן מסך הטעינה (prebuild.js). ‏rowPixels — כל הפיקסלים של הפיוזלאז׳ בשורה אחת של אטלס הצי.
import { AIRLINES } from '../../../../quarry/liveries/catalog.js';

const PI = Math.PI, TAU = PI * 2;
const mod = v => ((v % 1) + 1) % 1, frac = v => v - Math.floor(v), clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const col = n => (typeof n === 'number' ? '#' + n.toString(16).padStart(6, '0') : n);

/* ---- הקטלוג: הצבעים כמחרוזות ---- */
export const AIR = {};
for (const a of AIRLINES) {
  AIR[a.id] = Object.assign({}, a, { variants: a.variants.map(v => { const q = {}; for (const k in v) q[k] = ['b', 'u', 's', 't', 'm', 'eng', 'detail', 'coverageBase'].includes(k) ? col(v[k]) : v[k]; return q; }) });
}
/* ---- שדה הצבע של הפיוזלאז׳ (u: אף→זנב 0..1, v: היקף 0..1) ---- */
export function field(q, u, v) { const a = TAU * mod(v); return fieldAt(q, clamp(u, 0, 1), a, Math.cos(a)); }
// a = 2π·v, co = cos(a) — קבועים לכל שורת פיקסלים
function fieldAt(q, u, a, co) {
  const e = q.edition || 0; let c = q.b, cut, band, z;
  switch (q.style) {
    case 'aurelia':
      if (!e) { if (co < -0.72) c = q.u; if (co > 0.37 && co < 0.47) c = q.t; if (co > 0.51 && co < 0.54) c = q.s; }
      else { c = q.t; if (co < -0.35) c = q.u; cut = 0.48 - 0.22 * Math.sin(PI * u); if (Math.abs(co - cut) < 0.045) c = q.s; if (co > cut + 0.09 && co < cut + 0.14) c = q.detail; if (co > 0.8 && u > 0.16 && u < 0.84) c = q.m; }
      break;
    case 'sunbeak':
      c = e ? q.u : q.m; cut = 0.22 + 0.26 * Math.sin(PI * u * 1.5);
      if (co < -0.28) c = q.s; if (co > cut && co < cut + 0.2) c = e ? q.m : q.s;
      if (co > cut + 0.26 && co < cut + 0.32) c = q.detail; if (u < 0.035) c = q.t;
      break;
    case 'zebrano':
      z = u * (e ? 9.5 : 8.0) + 0.16 * co + 0.025 * Math.sin(a * 3); band = frac(z);
      c = band < 0.39 ? q.t : q.b; if (band > 0.39 && band < 0.445) c = q.detail;
      if (Math.floor(z) % 3 === 1 && band > 0.445 && band < 0.463) c = q.s;
      break;
    case 'zebrano2':   // סבב 2 (Graphite Edition)
      if (co < -0.25) c = q.u;
      if (u > 0.49) { c = q.t; band = frac((u + 0.085 * co) * 8.5); if (band < 0.28) c = q.b; else if (band < 0.4) c = q.detail; }
      if (u > 0.475 && u < 0.492) c = q.s;
      if (co < -0.14 && co > -0.29) c = q.s;
      break;
    case 'coral':
      if (!e) { cut = 0.29 + 0.045 * co; c = u < cut ? q.t : q.b; if (Math.abs(u - cut) < 0.026) c = q.m; if (co < -0.48) c = q.u; }
      else { c = q.t; if (co < -0.3) c = q.u; if (co > 0.57) c = q.m; cut = 0.18 + 0.18 * Math.sin(TAU * u); if (Math.abs(co - cut) < 0.055) c = q.s; }
      break;
    case 'tidewind':
      cut = 0.02 + 0.26 * Math.sin(u * PI * 2.5);
      if (!e) { if (co < cut) c = q.t; if (co > cut && co < cut + 0.19) c = q.s; if (co > cut + 0.22 && co < cut + 0.25) c = q.m; if (co < -0.7) c = q.u; }
      else { c = co > cut ? q.s : q.u; if (Math.abs(co - cut) < 0.032) c = q.m; if (co > 0.83) c = q.detail; }
      break;
    case 'mirage':
      if (!e) { if (u < 0.16 + 0.04 * co) c = q.s; if (co < -0.42) c = q.u; if (co > -0.42 && co < -0.33) c = q.m; }
      else { c = q.u; z = u + 0.14 * co; if ((z > 0.17 && z < 0.3) || (z > 0.61 && z < 0.74)) c = q.s; if ((z > 0.3 && z < 0.335) || (z > 0.74 && z < 0.77)) c = q.m; if (co < -0.6) c = q.t; }
      break;
    case 'confetti':
      z = frac(u * (e ? 2.8 : 2.4) + 0.17 * co + 0.025 * Math.sin(a * 2));
      if (!e) { c = z < 0.22 ? q.s : z < 0.43 ? q.t : z < 0.63 ? q.detail : z < 0.85 ? q.m : q.u; if (z < 0.014) c = q.b; }
      else { c = q.u; if (z < 0.18) c = q.s; else if (z < 0.28) c = q.detail; else if (z < 0.43) c = q.m; else if (z < 0.52) c = q.t; if (z > 0.51 && z < 0.525) c = q.b; }
      break;
    case 'skyline':
      if (!e) { if (co > 0.62) c = q.t; if (co > 0.55 && co < 0.58) c = q.m; if (co < -0.78) c = q.u; }
      else { c = co > 0.02 ? q.b : q.u; const roofs = [0.08, 0.25, 0.14, 0.42, 0.18, 0.32, 0.12, 0.38, 0.16, 0.27, 0.45, 0.15], roof = roofs[Math.min(11, Math.floor(u * 12))]; if (co > -0.07 && co < roof) c = q.s; if (co > -0.15 && co < -0.09) c = q.m; }
      break;
    case 'crateway':
      if (!e) { c = q.s; if (co < -0.37) c = q.u; if (co > 0.83) c = q.t; if (frac(u * 4.5 + 0.1 * co) < 0.035 && co > 0.1) c = q.detail; }
      else { c = q.u; z = frac(u * 3.5 + 0.16 * co); if (z < 0.23) c = q.s; if (z > 0.23 && z < 0.255) c = q.detail; if (co < -0.74) c = q.t; }
      break;
    case 'boxline':
      if (!e) { z = u + 0.06 * co; c = z < 0.28 ? q.s : z < 0.63 ? q.b : q.u; if (Math.abs(z - 0.28) < 0.016 || Math.abs(z - 0.63) < 0.016) c = q.m; }
      else { c = co > 0.08 ? q.b : q.s; if (co < -0.58) c = q.u; if (co > 0.1 && co < 0.16) c = q.t; }
      break;
    case 'swiftpak':
      z = u - 0.12 * Math.abs(co);
      if (!e) { c = q.s; if (co < -0.4) c = q.u; if ((z > 0.18 && z < 0.215) || (z > 0.61 && z < 0.65)) c = q.b; }
      else { if (u < 0.19 + 0.035 * co) c = q.s; if (z > 0.4 && z < 0.47) c = q.s; if (z > 0.49 && z < 0.515) c = q.t; if (co < -0.65) c = q.u; }
      break;
    case 'pelicarga': // r9-planes: הפס מתחת לשם החברה (הירוק שלו והירוק של השם היו נבלעים זה בזה)
      if (!e) { if (co < -0.4) c = q.u; if (co > -0.37 && co < -0.285) c = q.s; if (u < 0.045) c = q.s; }
      else { c = q.t; cut = 0.59 - 0.3 * Math.sin(PI * u); if (co > cut || co < -0.65) c = q.u; if (Math.abs(co - cut) < 0.06) c = q.m; }
      break;
  }
  return c;
}

/* ---- שורה באטלס הצי: ‏v מ-0.05- עד 1.05 (שוליים נגד התפר בשדרה) ---- */
// ההיקף פרוס לא אחיד: הצדדים (שם החברה, הסמל, הפסים) מקבלים פי 1.5 שורות, הגג והבטן — פחות. rowV(v) → 0..1 בתוך השורה
// (גם fleet_mesh.js ממפה דרכה); ROW_KNOTS — הקפלים (שם יש קודקודים ברשת)
export const ROW_V0 = -0.05, ROW_V1 = 1.05;
export const ROW_KNOTS = [0.13, 0.38, 0.62, 0.87];
export const VK = [ROW_V0, ...ROW_KNOTS, ROW_V1], VY = [0];
const VW = [0.66, 1.5, 0.4667, 1.5, 0.66];
VW.forEach((w, i) => VY.push(VY[i] + w * (VK[i + 1] - VK[i])));
VY.forEach((y, i) => { VY[i] = y / VY[5]; });
VY[5] = 1;
const pw = (X, Y, x) => { let i = 0; while (i < X.length - 2 && x > X[i + 1]) i++; return Y[i] + ((x - X[i]) / (X[i + 1] - X[i])) * (Y[i + 1] - Y[i]); };
export const rowV = (v) => pw(VK, VY, v);
export const unrowV = (y) => pw(VY, VK, y);
/** הפיקסלים (RGBA) של הפיוזלאז׳ בשורה: אותו ערך בכל פיקסל כמו field(q, x/(W-1), unrowV(y/(H-1))) */
export function rowPixels(id, W, H) {
  const [a, b] = String(id).split(':'), q = AIR[a].variants[Number(b) || 0];
  const out = new Uint8ClampedArray(W * H * 4), px = new Uint32Array(out.buffer), rgba = new Map();
  const little = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  const pack = (h) => { const n = parseInt(h.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, l = n & 255; return little ? (255 << 24 | l << 16 | g << 8 | r) >>> 0 : (r << 24 | g << 16 | l << 8 | 255) >>> 0; };
  let last = null, lp = 0;
  for (let y = 0, k = 0; y < H; y++) {
    const ang = TAU * mod(unrowV(y / (H - 1))), co = Math.cos(ang);
    for (let x = 0; x < W; x++) {
      const c = fieldAt(q, clamp(x / (W - 1), 0, 1), ang, co);
      if (c !== last) { last = c; lp = rgba.get(c); if (lp === undefined) rgba.set(c, (lp = pack(c))); }
      px[k++] = lp;
    }
  }
  // שולי הפסים חלקים: פיקסל שלידו צבע אחר — ממוצע של 9 דגימות בתוכו (קודם: מדרגות, שראו מקרוב על הגוף)
  const src = px.slice(), rgb = new Map();
  const cof = (c) => { let v = rgb.get(c); if (!v) { const n = parseInt(c.slice(1), 16); rgb.set(c, (v = [n >> 16 & 255, n >> 8 & 255, n & 255])); } return v; };
  for (let y = 0; y < H; y++) {
    const A = [-1, 0, 1].map((d) => { const a = TAU * mod(unrowV(clamp((y + d / 3) / (H - 1), 0, 1))); return [a, Math.cos(a)]; });
    for (let x = 0; x < W; x++) {
      const i = y * W + x, c0 = src[i];
      if ((x === 0 || src[i - 1] === c0) && (x === W - 1 || src[i + 1] === c0) && (y === 0 || src[i - W] === c0) && (y === H - 1 || src[i + W] === c0)) continue;
      let r = 0, g = 0, b = 0;
      for (const [a, co] of A) for (let d = -1; d <= 1; d++) { const q3 = cof(fieldAt(q, clamp((x + d / 3) / (W - 1), 0, 1), a, co)); r += q3[0] * q3[0]; g += q3[1] * q3[1]; b += q3[2] * q3[2]; }
      out[i * 4] = Math.sqrt(r / 9); out[i * 4 + 1] = Math.sqrt(g / 9); out[i * 4 + 2] = Math.sqrt(b / 9);
    }
  }
  return out;
}
