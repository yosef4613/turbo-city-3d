// מסכת המים (water.js): חישוב טהור של קו החוף, העומק, הנהר והזרימה, ~0.45 שנ'. רץ ב-Worker מתחילת הטעינה (core/prebuild.js · 'water.mask'),
// ובלי Worker — אותו קוד בחוט הראשי. הנתונים קבועים (המצולעים של shared/terrain.js); אגמים בעולם — החישוב שוב, בחוט הראשי.
import { CRUISE_QUAY } from '../port/routes.js';
import { SEA_POLY, ISLAND_POLY, RIVER_POLY, RIVER_LINE, riverHalfWidth, RIVER_LENGTH, heightAt, isWater } from '../../shared/terrain.js';
import { PALM_POLYS } from '../../shared/palm.js';
import { free } from '../../shared/free.js';

export const MASK = { x0: -300, z0: -300, size: 4600, res: 1024 };
// הרשת הגסה: 128² תאים של ~36 מ' על המסכה. מחוץ למסכה — כמו בשיידר: ים ממערב ל-x=60
export const WGRID = { n: 128, cell: MASK.size / 128 };
// כמה מהגל מגיע לנקודה: לפי העומק (נמוג מ-8.5 מ' ל-1.5 מ' — כ-80 מ' מהחוף), ובנהר כמעט כלום
export function swellGain(depth, river) {
  const q = Math.min(1, Math.max(0, (depth - 1.5) / 7));
  return q * q * (3 - 2 * q) * (1 - 0.96 * river);
}

// ---------- המסכה ----------
function makeCanvas(n) {
  if (typeof document === 'undefined') return new OffscreenCanvas(n, n);
  const c = document.createElement('canvas');
  c.width = n; c.height = n;
  return c;
}
function polyPath(g, poly, k) {
  g.moveTo((poly[0][0] - MASK.x0) * k, (poly[0][1] - MASK.z0) * k);
  for (let i = 1; i < poly.length; i++) g.lineTo((poly[i][0] - MASK.x0) * k, (poly[i][1] - MASK.z0) * k);
  g.closePath();
}

export const SWELL_N = 256;
// המרחק החתום מקו המים, העומק והחוף (מכונה 50; במקום שני טשטושים של הקנבס — קו החוף יצא חתוך ומדורג):
// R — מרחק חתום מקו המים, ‎±SHORE מ' (חיובי במים), מדויק מהמצולעים ולא מהפיקסלים; G — נהר (נמוג לתוך הים בשפך);
// B — שורש העומק (עד 22 מ', כמו heightAt); A — חוף טבעי (חול) מול רציף: בחוף הגלים מטפסים על החול, ברציף — מים עמוקים
const SHORE = 32;
export const DEEP = 22;
function bakeShore(R, G, N, k, lakes) {
  const NN = N * N, px = 1 / k, BAND = SHORE + px * 1.5;
  const dist = new Float32Array(NN).fill(1e6), beach = new Float32Array(NN).fill(1);
  const wet = (x, z) => {
    const i = Math.floor((x - MASK.x0) * k), j = Math.floor((z - MASK.z0) * k);
    return i < 0 || j < 0 || i >= N || j >= N ? null : R[(j * N + i) * 4] > 127;
  };
  const seg = (ax, az, bx, bz, kind) => {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    if (L < 1e-3) return;
    const nx = -dz / L, nz = dx / L, mx = (ax + bx) / 2, mz = (az + bz) / 2, o = px * 1.6;
    const w1 = wet(mx + nx * o, mz + nz * o), w2 = wet(mx - nx * o, mz - nz * o);
    if (w1 === null || w2 === null || (w1 && w2) || (kind === 2 && !w1 && !w2)) return; // מחוץ למסכה, או קו שעובר בתוך מים (שפך הנהר)
    let be = 0; // 0 — רציף; חוף: 0.5 — החול מתחיל בגובה הים (אי הדקל), 1 — במדרגה של 1.8 מ' (היבשה). לפי זה המים עולים עליו
    if (kind) {
      const s = w1 ? -6 : 6; // לצד היבשה
      be = heightAt(mx + nx * s, mz + nz * s) < 2.05 && Math.hypot(mx - 547, mz - 1800) > 45 && !(Math.abs(mx - CRUISE_QUAY.face - 5) < 9 && mz > CRUISE_QUAY.z0 - 3 && mz < CRUISE_QUAY.z1 + 3) ? 0.5 + 0.5 * Math.min(1, Math.max(0, heightAt(mx + nx * s / 12, mz + nz * s / 12) / 1.6)) : 0; // המרינה והנמל גבוהים יותר; המזח של האי; רציף הנוסעים
    }
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - BAND - MASK.x0) * k)), i1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx) + BAND - MASK.x0) * k));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz) - BAND - MASK.z0) * k)), j1 = Math.min(N - 1, Math.ceil((Math.max(az, bz) + BAND - MASK.z0) * k));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = MASK.x0 + (i + 0.5) * px - ax, z = MASK.z0 + (j + 0.5) * px - az;
      let q = (x * dx + z * dz) / (L * L); q = q < 0 ? 0 : q > 1 ? 1 : q;
      const ex = x - q * dx, ez = z - q * dz, d = Math.sqrt(ex * ex + ez * ez), n = j * N + i;
      if (d < dist[n]) { dist[n] = d; beach[n] = be; }
    }
  };
  const poly = (P, kind) => {
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      if (Math.max(a[0], b[0]) < MASK.x0 || (a[0] < -1000 || b[0] < -1000)) continue; // הגבול המלאכותי של הים במערב
      const m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 24)), ux = (b[0] - a[0]) / m, uz = (b[1] - a[1]) / m;
      for (let q = 0; q < m; q++) seg(a[0] + ux * q, a[1] + uz * q, a[0] + ux * (q + 1), a[1] + uz * (q + 1), kind);
    }
  };
  const lk = Array.isArray(lakes) ? lakes.filter((p) => Array.isArray(p) && p.length > 2) : [];
  poly(SEA_POLY, 1); poly(ISLAND_POLY, 1); poly(RIVER_POLY, 0);
  for (const p of PALM_POLYS) poly(p, 2); // אי הדקל: מצולעים חופפים — רק השפה החיצונית היא קו חוף
  for (const p of lk) poly(p, 0);
  // מעבר לרצועה המדויקת — chamfer בשני מעברים (המרחק וסוג החוף הקרוב נמשכים אל עומק הים)
  const S2 = px * 1.3604, S1 = px * 0.9619;
  const pull = (n, o, c) => { const v = dist[o] + c; if (v < dist[n]) { dist[n] = v; beach[n] = beach[o]; } };
  for (let j = 1; j < N; j++) for (let i = 1; i < N - 1; i++) { const n = j * N + i; pull(n, n - 1, S1); pull(n, n - N, S1); pull(n, n - N - 1, S2); pull(n, n - N + 1, S2); }
  for (let j = N - 2; j >= 0; j--) for (let i = N - 2; i > 0; i--) { const n = j * N + i; pull(n, n + 1, S1); pull(n, n + N, S1); pull(n, n + N + 1, S2); pull(n, n + N - 1, S2); }
  const out = new Uint8Array(NN * 4);
  for (let n = 0, q = 0; n < NN; n++, q += 4) {
    const x = MASK.x0 + ((n % N) + 0.5) * px, d = dist[n];
    let w = R[q] > 127;
    if (d < 4 && !lk.length) w = isWater(x, MASK.z0 + (Math.floor(n / N) + 0.5) * px); // ליד הקו — הצד המדויק, לא לפי כיסוי הפיקסל
    const rv = G[q] > 127 || d < 4 && G[q] > 0 ? Math.min(1, Math.max(0, (x - 890) / 150)) : 0, r = rv * rv * (3 - 2 * rv);
    const sea = Math.min(DEEP, 0.085 * d + 0.0004 * d * d + (1 - Math.min(1, beach[n] * 2)) * 3), riv = Math.min(3.2, 0.2 + 0.11 * d);
    out[q] = Math.round(Math.min(1, Math.max(0, 0.5 + (w ? d : -d) / (2 * SHORE))) * 255);
    out[q + 1] = Math.round(r * 255);
    out[q + 2] = w ? Math.round(Math.sqrt((sea + (riv - sea) * r) / DEEP) * 255) : 0;
    out[q + 3] = Math.round(beach[n] * 255);
  }
  free(dist, beach);
  return out;
}

// { mask, flow — פיקסלים; grid, wdist, swell — למעבד }
export function maskPixels(lakes = null) {
  const N = MASK.res, k = N / MASK.size;
  const sea = makeCanvas(N), g = sea.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  g.fillStyle = '#fff';
  g.beginPath(); polyPath(g, SEA_POLY, k); polyPath(g, ISLAND_POLY, k); g.fill('evenodd');
  g.fillStyle = '#000'; g.beginPath(); for (const p of PALM_POLYS) polyPath(g, p, k); g.fill('nonzero'); // אי הדקל (r4-island)
  const river = makeCanvas(N), gr = river.getContext('2d', { willReadFrequently: true });
  gr.fillStyle = '#000'; gr.fillRect(0, 0, N, N);
  gr.fillStyle = '#fff';
  gr.beginPath(); polyPath(gr, RIVER_POLY, k); gr.fill();
  // הכול ביחד (ים + נהר + אגמים)
  const all = makeCanvas(N), ga = all.getContext('2d', { willReadFrequently: true });
  ga.drawImage(sea, 0, 0);
  ga.globalCompositeOperation = 'lighter';
  ga.drawImage(river, 0, 0);
  if (Array.isArray(lakes)) {
    ga.fillStyle = '#fff';
    for (const p of lakes) if (Array.isArray(p) && p.length > 2) { ga.beginPath(); polyPath(ga, p, k); ga.fill(); }
  }
  ga.globalCompositeOperation = 'source-over';
  const R = ga.getImageData(0, 0, N, N).data;
  const G = gr.getImageData(0, 0, N, N).data;
  const out = bakeShore(R, G, N, k, lakes);
  // עותק למעבד של עוצמת גל־העל (swellGain) — 256², ל-waveAt (הפיזיקה של הסירות)
  const SN = SWELL_N, sp = N / SN, swell = new Float32Array(SN * SN);
  for (let j = 0; j < SN; j++) for (let i = 0; i < SN; i++) {
    let v = 0;
    for (let y = j * sp; y < (j + 1) * sp; y++) for (let x = i * sp; x < (i + 1) * sp; x++) { const q = (y * N + x) * 4, d = out[q + 2] / 255; v += swellGain(d * d * DEEP, out[q + 1] / 255); }
    swell[j * SN + i] = v / (sp * sp);
  }
  // כיוון הזרימה בנהר (RG = כיוון x,z ב-0..1), ברזולוציה נמוכה
  const FN = 512, fk = FN / MASK.size;
  const fl = makeCanvas(FN), gf = fl.getContext('2d', { willReadFrequently: true });
  gf.fillStyle = 'rgb(128,128,0)'; gf.fillRect(0, 0, FN, FN);
  gf.lineCap = 'round';
  let s = 0;
  for (let i = RIVER_LINE.length - 1; i > 0; i--) {
    // הקו מתחיל במזרח והנהר זורם מערבה, אל המפרץ: הזרימה = מנקודה i-1 אל i
    const a = RIVER_LINE[i - 1], b = RIVER_LINE[i];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    s += l;
    const w = riverHalfWidth(RIVER_LENGTH - s) * 2 + 30;
    gf.strokeStyle = `rgb(${Math.round((dx * 0.5 + 0.5) * 255)},${Math.round((dz * 0.5 + 0.5) * 255)},0)`;
    gf.lineWidth = w * fk;
    gf.beginPath();
    gf.moveTo((a[0] - MASK.x0) * fk, (a[1] - MASK.z0) * fk);
    gf.lineTo((b[0] - MASK.x0) * fk, (b[1] - MASK.z0) * fk);
    gf.stroke();
  }
  const F = gf.getImageData(0, 0, FN, FN).data;
  const fdata = new Uint8Array(FN * FN * 4);
  fdata.set(F);
  // רשת גסה למעבד (סבב 4, ההשתקפות): תא = 1 אם יש בו מים כלשהם (ים, נהר, אגם) — "האם יש מים בכיוון הזה"
  const GN = WGRID.n, per = N / GN, grid = new Uint8Array(GN * GN);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    let any = 0;
    for (let y = j * per; y < (j + 1) * per && !any; y++) for (let x = i * per; x < (i + 1) * per; x++) if (R[(y * N + x) * 4] > 127) { any = 1; break; }
    grid[j * GN + i] = any;
  }
  // המרחק (בתאים) מכל תא לתא המים הקרוב (chamfer בשני מעברים) — השער של ההשתקפות פוסל מיד כשאין מים בטווח
  const wd = new Float32Array(GN * GN), S2 = Math.SQRT2;
  for (let k = 0; k < GN * GN; k++) wd[k] = grid[k] ? 0 : 1e9;
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const k = j * GN + i;
    let v = wd[k];
    if (i > 0) v = Math.min(v, wd[k - 1] + 1);
    if (j > 0) { v = Math.min(v, wd[k - GN] + 1); if (i > 0) v = Math.min(v, wd[k - GN - 1] + S2); if (i < GN - 1) v = Math.min(v, wd[k - GN + 1] + S2); }
    wd[k] = v;
  }
  for (let j = GN - 1; j >= 0; j--) for (let i = GN - 1; i >= 0; i--) {
    const k = j * GN + i;
    let v = wd[k];
    if (i < GN - 1) v = Math.min(v, wd[k + 1] + 1);
    if (j < GN - 1) { v = Math.min(v, wd[k + GN] + 1); if (i < GN - 1) v = Math.min(v, wd[k + GN + 1] + S2); if (i > 0) v = Math.min(v, wd[k + GN - 1] + S2); }
    wd[k] = v;
  }
  return { mask: out, flow: fdata, grid, wdist: wd, swell };
}
