// ציור ואווירה — המים: הים, המפרץ, נמל, המרינה והנהר — רשת אחת שעוקבת אחרי המצלמה (קריאת ציור אחת).
// - איפה יש מים: מסכה שנאפית פעם אחת בקנבס מהמצולעים של src/shared/terrain.js (מקור האמת של קו החוף),
//   כולל אגמים מ-world.json אם יש. ערוצים: R מרחק חתום מקו המים, G נהר, B עומק, A חוף חולי / רציף (bakeShore).
// - גלים: 4 גלי Gerstner בשיידר הקודקודים (משרעת לפי העומק ומזג האוויר, דועכים במרחק), ונורמלים עדינים
//   מטקסטורה שנוצרת בקוד (סכום גלי סינוס שלמים — מתאחה בלי תפרים).
// - צבע (מכונה 50): בליעה לפי העומק — רואים את החול ברדוד, טורקיז, כחול עמוק; השתקפות השמיים (ב-low — הקובייה
//   האפויה של sky.js, עם העננים), שביל שמש/ירח לפי שיפועי הגלים, שורות גלים שמתקדמות לחוף ונשברות, גלישה על החול,
//   אורות העיר כפסים אנכיים, עיגולי טיפות בגשם. הערפל של הסצנה חל גם כאן (atmo.js).
// - סערה: גל־על ארוך (SWELL) — גם render.waveAt לפיזיקה של הסירות.
// - דגימות טקסטורה לפיקסל ב-low: היו 9 (מסכה ×2, זרימה, גלים ×6); עכשיו 7 בים (מסכה ×3, גלים ×3, שמיים), ‏+1 זרימה
//   רק בנהר, ‏+1 גלים עדינים רק מקרוב; הקצף מאותן דגימות של הגלים (ערוצי B ו-A), והאניזוטרופיה 4 במקום 8.
// - השתקפות (סבב 4): ב-medium/high — מישורית, מצוירת לפני הציור הראשי (scene.onBeforeRender; בלי צלליות, בלי מעבר post נוסף;
//   עיוות לפי הנורמלים → "פסי אור" ארוכים בלילה). רק כשיש מים קרובים בכיוון המבט, ורק מה שיכול להשתקף במים
//   שבתמונה (פירוט ב-createWater): high — כמעט הכול, חצי רזולוציה, כל פריים; medium ו-GPU משולב (HD 620) — זולה:
//   שמיים, בניינים וציוני דרך גדולים, שליש/רבע רזולוציה, כל פריים שני/שלישי.
//   ב-low (ובלי מים קרובים) — בלי מעבר ציור: קו רקיע משוער לכיוון היבשה (דגימה של המסכה בכיוון ההשתקפות) עם חלונות
//   דולקים ופסי פנסים בלילה.
// בלי קובצי תמונה — הכול DataTexture/Canvas בזמן ריצה.
import * as THREE from 'three';
import { SEA_POLY, ISLAND_POLY, RIVER_POLY, RIVER_LINE, riverHalfWidth, RIVER_LENGTH, SEA_LEVEL, RIVER_LEVEL, heightAt, isWater } from '../../shared/terrain.js';
import { PALM_POLYS } from '../../shared/palm.js';
import { atmoUniforms } from './atmo.js';
import { buildSectors, sectorRange } from './water_cull.js';

export const MASK = { x0: -300, z0: -300, size: 4600, res: 1024 };
// מעל פני הים של המחולל: מונע "הבהוב" מול משטחים שטוחים בגובה 0 (קרקע הגיבוי, הים השטוח שלה ב-0.05)
export const SEA_Y = SEA_LEVEL + 0.25;
export const RIVER_Y = RIVER_LEVEL + 0.08;

// ---------- המסכה ----------
function makeCanvas(n) {
  const c = document.createElement('canvas');
  c.width = n; c.height = n;
  return c;
}
function polyPath(g, poly, k) {
  g.moveTo((poly[0][0] - MASK.x0) * k, (poly[0][1] - MASK.z0) * k);
  for (let i = 1; i < poly.length; i++) g.lineTo((poly[i][0] - MASK.x0) * k, (poly[i][1] - MASK.z0) * k);
  g.closePath();
}

const SWELL_N = 256;
// המרחק החתום מקו המים, העומק והחוף (מכונה 50; במקום שני טשטושים של הקנבס — קו החוף יצא חתוך ומדורג):
// R — מרחק חתום מקו המים, ‎±SHORE מ' (חיובי במים), מדויק מהמצולעים ולא מהפיקסלים; G — נהר (נמוג לתוך הים בשפך);
// B — שורש העומק (עד 22 מ', כמו heightAt); A — חוף טבעי (חול) מול רציף: בחוף הגלים מטפסים על החול, ברציף — מים עמוקים
const SHORE = 32, DEEP = 22;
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
    let be = 0;
    if (kind) {
      const s = w1 ? -6 : 6; // לצד היבשה
      be = heightAt(mx + nx * s, mz + nz * s) < 2.05 && Math.hypot(mx - 547, mz - 1800) > 45 ? 1 : 0; // המרינה והנמל גבוהים יותר; המזח של האי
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
    const sea = Math.min(DEEP, 0.085 * d + 0.0004 * d * d + (1 - beach[n]) * 3), riv = Math.min(3.2, 0.2 + 0.11 * d);
    out[q] = Math.round(Math.min(1, Math.max(0, 0.5 + (w ? d : -d) / (2 * SHORE))) * 255);
    out[q + 1] = Math.round(r * 255);
    out[q + 2] = w ? Math.round(Math.sqrt((sea + (riv - sea) * r) / DEEP) * 255) : 0;
    out[q + 3] = Math.round(beach[n] * 255);
  }
  return out;
}

// lakes === 'later' — המים נבנים לפני שהעולם נטען (render.init) ומוחלפים ב-world:loaded: טקסטורות של פיקסל אחד, בלי האפייה
function bareMask() {
  const px = (r, g, b, a) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType); t.needsUpdate = true; return t; };
  const n = WGRID.n * WGRID.n;
  return { mask: px(0, 0, 0, 0), flow: px(128, 128, 0, 255), grid: new Uint8Array(n), wdist: new Float32Array(n).fill(1e9) };
}
export function bakeMask(lakes) {
  if (lakes === 'later') return bareMask();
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
  const tex = new THREE.DataTexture(out, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  tex.name = 'tc-water-mask';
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
  const flow = new THREE.DataTexture(fdata, FN, FN, THREE.RGBAFormat, THREE.UnsignedByteType);
  flow.magFilter = flow.minFilter = THREE.LinearFilter;
  flow.generateMipmaps = false;
  flow.needsUpdate = true;
  flow.name = 'tc-water-flow';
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
  return { mask: tex, flow, grid, wdist: wd, swell };
}

// הרשת הגסה: 128² תאים של ~36 מ' על המסכה. מחוץ למסכה — כמו בשיידר: ים ממערב ל-x=60
export const WGRID = { n: 128, cell: MASK.size / 128 };
export function waterAt(grid, x, z) {
  const i = Math.floor((x - MASK.x0) / WGRID.cell), j = Math.floor((z - MASK.z0) / WGRID.cell);
  if (i < 0 || j < 0 || i >= WGRID.n || j >= WGRID.n) return x < 60;
  return grid[j * WGRID.n + i] === 1;
}
// המרחק המשוער (מטרים, בהערכת חסר של תא וחצי) למים הקרובים; מחוץ למסכה — 0 (לא יודעים)
export function waterDist(wdist, x, z) {
  const i = Math.floor((x - MASK.x0) / WGRID.cell), j = Math.floor((z - MASK.z0) / WGRID.cell);
  if (i < 0 || j < 0 || i >= WGRID.n || j >= WGRID.n) return 0;
  return Math.max(0, (wdist[j * WGRID.n + i] - 1.5) * WGRID.cell);
}

// ---------- טקסטורת הגלים (מתאחה) ----------
// RG — הנורמל האופקי (סטיית תקן קבועה), B — גובה, A — תחרת קצף (הקירות של תאי Worley, בשני גדלים). הגלים — רכסים חדים
// ועמקים רחבים (exp(sin)), רובם בערך לאותו כיוון; השיידר דוגם בסיבובים ובגדלים שונים, כך שהחזרה לא נראית.
let normalData = null; // הנתונים נשמרים — המים נבנים פעמיים בעלייה
function normalPixels(n) {
  if (normalData && normalData.length === n * n * 4) return normalData;
  let seed = 9173;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const TAU = Math.PI * 2, NN = n * n, H = new Float32Array(NN), DX = new Float32Array(NN), DY = new Float32Array(NN);
  // מספרי גל שלמים → הפאזה היא אינדקס שלם בטבלה (בלי sin לכל פיקסל)
  const T0 = new Float32Array(n), T1 = new Float32Array(n);
  for (let i = 0; i < n; i++) { const s = Math.sin((TAU * i) / n), e = Math.exp((s - 1) * 1.1); T0[i] = e; T1[i] = e * Math.cos((TAU * i) / n) * 1.1; }
  for (let w = 0; w < 64; w++) {
    const f = 2 + Math.pow(rnd(), 1.7) * 34, ang = (rnd() + rnd() - 1) * 1.45;
    const kx = Math.round(Math.cos(ang) * f), ky = Math.round(Math.sin(ang) * f), ph = Math.floor(rnd() * n);
    if (!kx && !ky) continue;
    const a = 1 / Math.pow(Math.hypot(kx, ky), 1.25);
    for (let y = 0, j = 0; y < n; y++) for (let x = 0; x < n; x++, j++) {
      const q = (((kx * x + ky * y + ph) % n) + n) % n, d = T1[q] * a;
      H[j] += T0[q] * a; DX[j] += d * kx; DY[j] += d * ky;
    }
  }
  let lo = 1e9, hi = -1e9, ss = 0;
  for (let j = 0; j < NN; j++) { if (H[j] < lo) lo = H[j]; if (H[j] > hi) hi = H[j]; ss += DX[j] * DX[j] + DY[j] * DY[j]; }
  const ks = 0.16 / Math.sqrt(ss / NN);
  const lace = new Float32Array(NN);
  for (const [c, amp, wide] of [[7, 0.62, 0.42], [17, 0.38, 0.5]]) {
    const gx = new Float32Array(c * c), gy = new Float32Array(c * c);
    for (let i = 0; i < c * c; i++) { gx[i] = rnd(); gy[i] = rnd(); }
    for (let y = 0, j = 0; y < n; y++) for (let x = 0; x < n; x++, j++) {
      const u = (x / n) * c, v = (y / n) * c, iu = Math.floor(u), iv = Math.floor(v);
      let f1 = 9, f2 = 9;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const q = ((iv + b + c) % c) * c + ((iu + a + c) % c), ex = iu + a + gx[q] - u, ey = iv + b + gy[q] - v, d = ex * ex + ey * ey;
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
      lace[j] += amp * Math.max(0, 1 - (Math.sqrt(f2) - Math.sqrt(f1)) / wide);
    }
  }
  const data = new Uint8Array(NN * 4), b8 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  for (let j = 0, q = 0; j < NN; j++, q += 4) {
    data[q] = b8(0.5 - DX[j] * ks); data[q + 1] = b8(0.5 - DY[j] * ks);
    data[q + 2] = b8((H[j] - lo) / (hi - lo)); data[q + 3] = b8(lace[j]);
  }
  normalData = data;
  return data;
}
export function makeNormalTexture(n = 256) {
  const t = new THREE.DataTexture(normalPixels(n), n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 2; // r4-fast2x: היה 8 — עד 8 קריאות לכל דגימה בפיקסל; גלים רחוקים ממילא ממוצעים
  t.needsUpdate = true;
  t.name = 'tc-water-normal';
  return t;
}

// ---------- הרשת: צפופה ליד המצלמה, דלילה עד האופק ----------
// r4-fast2x: ‏high ‏170×170 (היה 300×300): אותה צפיפות ליד המצלמה (2.4 מ'), ומשם מתרווח לפי דעיכת הגלים (נעלמים ב-140–420 מ').
// במשולשים של פיקסל־שניים ליד האופק ה-MSAA מצליל כל פיקסל כמה פעמים — השיידר של המים היה עולה כמעט כפול.
export function makeGrid(n, inner = n * 1.2, outer = 12500) {
  const idx = (u) => { const a = Math.abs(u); return Math.sign(u) * (inner * a + 900 * a * a * a + outer * Math.pow(a, 9)); };
  const pos = new Float32Array((n + 1) * (n + 1) * 3);
  for (let j = 0, p = 0; j <= n; j++) {
    const z = idx((j / n) * 2 - 1);
    for (let i = 0; i <= n; i++, p += 3) { pos[p] = idx((i / n) * 2 - 1); pos[p + 1] = 0; pos[p + 2] = z; }
  }
  const index = new Uint32Array(n * n * 6);
  for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
    index[q++] = a; index[q++] = c; index[q++] = b;
    index[q++] = b; index[q++] = c; index[q++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), outer * 1.5);
  return { geometry: g, spacing: inner * (2 / n) };
}

// ---------- גל־על (swell) — הסערה ----------
// גל אחד ארוך ממערב למזרח, מחזור 7 שנ' ואורך 72 מ' (מים עמוקים: g·T²/2π ≈ 76), עד 1.9 מ' משפל לפסגה. הזזה אנכית בלבד,
// כך שהגובה ב-(x, z) הוא נוסחה סגורה: אותה נוסחה כאן (swellHeight → render.waveAt, לפיזיקה של הסירות) ובשיידר
// (SWELL_GLSL) — tests/render/swell.mjs משווה ביניהן. השעון: ctx.clock.t (uSwellT), לא הזמן של render.
export const SWELL = { T: 7, L: 72, A: 0.95, dx: 0.98, dz: 0.199 };
const SW = { kx: (SWELL.dx * 2 * Math.PI) / SWELL.L, kz: (SWELL.dz * 2 * Math.PI) / SWELL.L, w: (2 * Math.PI) / SWELL.T };
const fl = (v) => v.toFixed(7);
export const SWELL_GLSL = /* glsl */`
float tcSwellPh( float x, float z, float t ) { return x * ${fl(SW.kx)} + z * ${fl(SW.kz)} - t * ${fl(SW.w)} + 0.9 * sin( z * 0.011 ) + 0.5 * sin( z * 0.029 + 1.0 ); }
float tcSwellAmp( float x, float z ) { return ${fl(SWELL.A)} * ( 0.86 + 0.14 * sin( x * 0.0047 + z * 0.0131 ) ); }
float tcSwellY( float ph ) { return cos( ph ) + 0.2 * cos( 2.0 * ph ) - 0.2; }
`;
export function swellHeight(x, z, t) {
  const ph = x * SW.kx + z * SW.kz - (t % SWELL.T) * SW.w + 0.9 * Math.sin(z * 0.011) + 0.5 * Math.sin(z * 0.029 + 1);
  return SWELL.A * (0.86 + 0.14 * Math.sin(x * 0.0047 + z * 0.0131)) * (Math.cos(ph) + 0.2 * Math.cos(2 * ph) - 0.2);
}
// כמה מהגל מגיע לנקודה: לפי העומק (נמוג מ-8.5 מ' ל-1.5 מ' — כ-80 מ' מהחוף), ובנהר כמעט כלום
export function swellGain(depth, river) {
  const q = Math.min(1, Math.max(0, (depth - 1.5) / 7));
  return q * q * (3 - 2 * q) * (1 - 0.96 * river);
}

const VERT = /* glsl */`
uniform sampler2D uMask;
uniform vec4 uBounds;
uniform vec4 uWaves[4];
uniform float uTime;
uniform float uWaveGain;
uniform float uSwell;
uniform float uSwellT;
uniform float uSeaY;
uniform float uRiverY;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vCrest;
#include <fog_pars_vertex>
#include <common>
#include <logdepthbuf_pars_vertex>
${SWELL_GLSL}
vec4 tcMask( vec2 xz ) {
	vec2 uv = ( xz - uBounds.xy ) * uBounds.z;
	if ( uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 ) return vec4( xz.x < 60.0 ? 1.0 : 0.0, 0.0, 1.0, 0.0 );
	return textureLod( uMask, uv, 0.0 );
}

void main() {
	vec4 wp = modelMatrix * vec4( position, 1.0 );
	vec4 m = tcMask( wp.xz );
	float river = m.g;
	float shore = ( m.r - 0.5 ) * 64.0;
	float depth = m.b * m.b * 22.0;
	float dist = length( wp.xz - cameraPosition.xz );
	float level = mix( uSeaY, uRiverY, river );
	// חוף חולי: החול מתחיל במדרגה של ~1.8 מ' מעל הים — בעשרת המטרים האחרונים פני המים עולים עם המדרון (הגל מטפס על
	// החול), ושם קו המים הוא הגלישה שבשיידר הפיקסלים ולא חיתוך ישר עם הקרקע. רק מקרוב, שם הרשת צפופה מספיק
	float lift = m.a * ( 1.0 - river ) * ( 1.0 - smoothstep( 1.0, 11.0, shore ) ) * ( 1.0 - smoothstep( 80.0, 160.0, dist ) );
	level += lift * 1.64;
	float amp = uWaveGain * mix( 0.4, 1.0, smoothstep( 0.5, 7.0, depth ) ) * ( 1.0 - 0.92 * river ) * ( 1.0 - smoothstep( 140.0, 420.0, dist ) ) * smoothstep( -4.0, 6.0, shore ) * ( 1.0 - 0.85 * lift );
	vec3 disp = vec3( 0.0 );
	vec3 nrm = vec3( 0.0, 1.0, 0.0 );
	float crest = 0.0;
	for ( int i = 0; i < 4; i ++ ) {
		vec4 w = uWaves[ i ];
		vec2 d = normalize( w.xy );
		float k = 6.28318 / w.w;
		float c = sqrt( 9.81 / k );
		float A = w.z * amp;
		float Q = A > 1e-4 ? clamp( 0.16 / ( k * A ), 0.0, 1.0 ) : 0.0;
		float f = k * ( dot( d, wp.xz ) - c * uTime );
		float cf = cos( f ), sf = sin( f );
		disp.x += Q * A * d.x * cf;
		disp.z += Q * A * d.y * cf;
		disp.y += A * sf;
		nrm.x -= d.x * k * A * cf;
		nrm.z -= d.y * k * A * cf;
		nrm.y -= Q * k * A * sf;
		crest += Q * k * A * sf;
	}
	// גל־העל: ההזזה עד היכן שיש לפחות ~3 קודקודים לגל; משם והלאה רק הנורמל (לכל פיקסל, ב-FRAG)
	if ( uSwell > 0.001 ) {
		float sg = smoothstep( 1.5, 8.5, depth ) * ( 1.0 - 0.96 * river ) * uSwell;
		disp.y += sg * tcSwellAmp( wp.x, wp.z ) * tcSwellY( tcSwellPh( wp.x, wp.z, uSwellT ) ) * ( 1.0 - smoothstep( 190.0, 340.0, dist ) );
	}
	wp.xyz += disp;
	wp.y += level;
	vWorld = wp.xyz;
	vNormalW = normalize( nrm );
	vCrest = crest;
	vec4 mvPosition = viewMatrix * wp;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <fog_vertex>
}
`;

const FRAG = /* glsl */`
uniform sampler2D uMask;
uniform sampler2D uFlow;
uniform sampler2D uNormal;
uniform vec4 uBounds;
uniform float uTime;
uniform float uWaveGain;
uniform float uSwell;
uniform float uSwellT;
uniform float uRain;
uniform float uFoamGain;
uniform vec3 uLightDir;
uniform vec3 uLightCol;
uniform vec3 uIrr;
uniform vec3 uSkyZenith;
uniform vec3 uSkyMid;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyGlow;
uniform float uSkyHaze;
uniform samplerCube uSkyCube;
uniform float uSkyOn;
uniform vec3 uShallow;
uniform vec3 uMid;
uniform vec3 uDeep;
uniform vec3 uRiver;
uniform vec3 uFoam;
uniform vec3 uSand;
uniform vec2 uWind;
uniform float uSpecPow;
uniform sampler2D uRefl;
uniform mat4 uReflMat;
uniform float uReflOn;
uniform float uSeaY;
uniform vec3 uCityLight;
uniform float uNight;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vCrest;
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#ifndef USE_FOG
uniform vec3 atmoSunDir;
uniform vec3 atmoSunColor;
uniform vec4 atmoParams;
#endif
${SWELL_GLSL}
float tcHash( float n ) { return fract( sin( n * 127.1 ) * 43758.5453 ); }
float tcHash2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }

// השמיים לכיוון r: ב-low — הקובייה האפויה (עם העננים), אחרת — אותן רצועות צבע כמו sky.js
vec3 tcSkyRefl( vec3 r ) {
	if ( uSkyOn > 0.5 ) return textureLod( uSkyCube, r, 0.0 ).rgb;
	float up = clamp( r.y, 0.0, 1.0 );
	float s = pow( max( dot( r, atmoSunDir ), 0.0 ), atmoParams.z );
	vec3 hor = mix( uSkyHorizon, atmoSunColor, clamp( s * atmoParams.w, 0.0, 1.0 ) );
	vec3 c = mix( mix( uSkyMid, uSkyZenith, smoothstep( 0.04, 0.72, up ) ), hor, exp( - up * uSkyHaze ) );
	float az = dot( normalize( r.xz + 1e-5 ), normalize( atmoSunDir.xz + 1e-5 ) ) * 0.5 + 0.5;
	return c + uSkyGlow * az * az * az * az * exp( - up * 6.0 );
}

// low: מה שמעבר למים (היבשה שממול) בלי מעבר ציור — שתי דגימות של המסכה לאורך קו המבט.
// ביום: רצועה כהה ורכה מתחת לקו החוף. בלילה: אורות העיר כפסים אנכיים ארוכים — העמודה לפי אזימוט המבט (יציבה, לא
// "רוחשת"), האורך לפי שיפוע המבט (גל נטוי מחזיר אור גבוה יותר ככל שמתקרבים), והגלים שוברים את הפס לרוחבו.
vec3 tcShoreRefl( vec3 V, vec3 R, vec3 sky, float dS, vec2 sl, float brk ) {
	vec2 d = - V.xz / max( length( V.xz ), 1e-4 );
	vec2 xz = vWorld.xz - uBounds.xy;
	float l1 = 1.0 - smoothstep( 0.05, 0.8, texture2D( uMask, clamp( ( xz + d * ( 60.0 + dS * 1.6 ) ) * uBounds.z, 0.0, 1.0 ) ).r );
	float l2 = 1.0 - smoothstep( 0.05, 0.8, texture2D( uMask, clamp( ( xz + d * 640.0 ) * uBounds.z, 0.0, 1.0 ) ).r );
	float land = max( l1, l2 * 0.85 );
	if ( land < 0.01 ) return sky;
	float az = atan( d.y, d.x ) * 57.2958;
	float hgt = 0.075 + 0.03 * sin( az * 0.31 ) + 0.02 * sin( az * 0.83 + 1.0 );
	float bld = land * ( 1.0 - smoothstep( hgt * 0.5, hgt * 1.5, R.y + sl.y * 0.12 ) );
	vec3 c = mix( sky, sky * 0.22 + uIrr * vec3( 0.13, 0.15, 0.13 ), bld * 0.72 );
	if ( uNight > 0.01 ) {
		float g = V.y, high = clamp( cameraPosition.y * 0.0045, 0.0, 0.24 ); // מגובה (גשר) רואים במים גם את החלונות הגבוהים
		vec3 li = vec3( 0.0 );
		// שתי שכבות: פסים רחבים ועמומים (קבוצות חלונות), ופסים צרים ובהירים (פנסים, שלטים)
		for ( int i = 0; i < 2; i ++ ) {
			float fi = float( i );
			float u = ( az + sl.x * ( 1.1 - 0.4 * fi ) ) * ( 0.42 + 0.63 * fi ) + fi * 13.7;
			float id = floor( u );
			float h1 = tcHash( id + fi * 57.0 ), h2 = tcHash( id * 1.7 + 11.3 ), h3 = tcHash( id * 2.3 + 5.1 );
			float x = ( u - id - 0.3 - 0.4 * h2 ) / mix( 0.17, 0.085, fi );
			float len = 0.05 + 0.17 * h3 * h3 + 0.03 * h1 + high;
			float up = g / len;
			// שולט בצבע: רובם ענבר חם, חלק לבן, ומעט שלטים צבעוניים
			vec3 tint = h2 < 0.72 ? uCityLight : ( h2 < 0.92 ? vec3( 1.0, 0.86, 0.66 ) : ( h2 < 0.955 ? vec3( 1.0, 0.22, 0.2 ) : vec3( 0.25, 0.75, 1.0 ) ) );
			li += tint * step( 0.34, h1 ) * ( 0.35 + 0.65 * h1 ) * exp( - x * x ) * exp( - up * up ) * mix( 0.75, 1.9, fi );
		}
		c += li * land * uNight * ( 0.3 + 1.0 * brk );
	}
	return c;
}

// עיגולי טיפות: תא לכל טיפה, טבעת שמתרחבת ודועכת; מחזיר שיפוע (xy) וברק (z)
vec3 tcDrops( vec2 p, float sc, float seed ) {
	vec2 q = p * sc, id = floor( q );
	float h = tcHash2( id + seed ), t = uTime * 1.25 + h * 7.0;
	float k = floor( t ), f = t - k;
	vec2 c = vec2( tcHash2( id + k * 3.1 + seed ), tcHash2( id - k * 1.7 + seed ) ) * 0.5 + 0.25;
	vec2 r = q - id - c;
	float l = length( r ), w = ( l - f * 0.24 ) * 26.0;
	float a = exp( - w * w * 0.5 ) * ( 1.0 - f ) * step( 0.45, tcHash2( id * 1.3 + k ) );
	return vec3( r / max( l, 1e-3 ) * a, a );
}

void main() {
	#include <logdepthbuf_fragment>
	vec2 p = vWorld.xz, px = dFdx( p ), py = dFdy( p );
	vec2 uv = ( p - uBounds.xy ) * uBounds.z;
	bool inside = uv.x >= 0.0 && uv.y >= 0.0 && uv.x <= 1.0 && uv.y <= 1.0;
	vec4 m = inside ? texture2D( uMask, uv ) : vec4( p.x < 60.0 ? 1.0 : 0.0, 0.0, 1.0, 0.0 );
	float s = ( m.r - 0.5 ) * 64.0; // מרחק חתום מקו המים (מ')
	if ( s < -4.5 ) discard;
	float river = m.g, sandy = m.a * ( 1.0 - m.g );
	float depth = m.b * m.b * 22.0;

	vec3 toCam = cameraPosition - vWorld;
	float dist = length( toCam );
	vec3 V = toCam / max( dist, 1e-3 );
	// כמה מטרים מכסה פיקסל לאורך המבט: פרטים קטנים ממנו נעלמים (בלי ריצוד), ונכנסים לרוחב של שביל השמש
	float foot = dist * 0.0019 / max( V.y, 0.02 );

	// הגלים: שלוש דגימות בגדלים ובסיבובים שונים (החזרה של כל אחת לא מתיישבת עם האחרות); הגדולה גם "משבי רוח" —
	// כתמים שבהם הים מחוספס או חלק יותר. בנהר — עם הזרימה
	vec2 drift = uWind;
	if ( river > 0.01 && inside ) drift = mix( uWind, ( textureLod( uFlow, uv, 0.0 ).xy * 2.0 - 1.0 ) * 1.6, river );
	vec4 a = texture2D( uNormal, p / 47.0 - drift * uTime * 0.026 );
	vec4 b = texture2D( uNormal, vec2( p.x * 0.819 + p.y * 0.574, p.y * 0.819 - p.x * 0.574 ) / 14.3 - vec2( drift.x * 0.9 + drift.y * 0.4, drift.y * 0.9 - drift.x * 0.4 ) * uTime * 0.055 );
	vec4 c = texture2D( uNormal, vec2( p.x * 0.53 - p.y * 0.848, p.y * 0.53 + p.x * 0.848 ) / 263.0 + uTime * 0.0011 );
	vec2 sa = a.xy * 2.0 - 1.0, sb0 = b.xy * 2.0 - 1.0, sc0 = c.xy * 2.0 - 1.0;
	vec2 sb = vec2( sb0.x * 0.819 - sb0.y * 0.574, sb0.x * 0.574 + sb0.y * 0.819 );
	vec2 sc = vec2( sc0.x * 0.53 + sc0.y * 0.848, sc0.y * 0.53 - sc0.x * 0.848 );
	float gust = smoothstep( 0.18, 0.62, c.b );
	float chop = mix( 0.62, 1.25, gust ) * mix( 0.8, 1.5, clamp( uWaveGain - 0.6, 0.0, 1.0 ) ) * mix( 1.0, 0.6, river );
	vec2 sl = ( sa * 0.30 + sb * mix( 0.24, 0.10, smoothstep( 0.3, 3.0, foot ) ) + sc * 0.10 ) * chop;
	// מקרוב: אדוות עדינות (דגימה רביעית, רק שם)
	float near = 1.0 - smoothstep( 0.05, 0.4, foot );
	float fine = 0.5;
	if ( near > 0.0 ) {
		vec4 dn = textureGrad( uNormal, vec2( p.y, - p.x ) / 3.9 + vec2( uTime * 0.05, - uTime * 0.035 ), vec2( px.y, - px.x ) / 3.9, vec2( py.y, - py.x ) / 3.9 );
		sl += vec2( 1.0 - 2.0 * dn.y, dn.x * 2.0 - 1.0 ) * 0.15 * chop * near;
		fine = mix( 0.5, dn.a, near );
	}
	float dropGlow = 0.0;
	if ( uRain > 0.02 && dist < 60.0 ) {
		vec3 dr = tcDrops( p, 1.3, 0.0 ) + tcDrops( p + 3.7, 2.1, 5.0 );
		float dk = min( uRain, 1.0 ) * ( 1.0 - smoothstep( 18.0, 60.0, dist ) );
		sl += dr.xy * 0.42 * dk;
		dropGlow = dr.z * dk;
	}

	// ---- החוף: גלישה על החול, שורות גלים, קצף ----
	float lace = b.a * 0.55 + fine * 0.45;
	float foam = 0.0, film = 1.0, front = 0.0;
	if ( sandy > 0.01 ) {
		float wob = ( a.b - 0.45 ) * 7.0 + ( c.b - 0.45 ) * 9.0;
		// הגלישה: קצה המים עולה ויורד על החול, כל קטע חוף בזמן שלו
		float run = sin( uTime * 0.62 + p.y * 0.021 + ( a.b - 0.5 ) * 3.0 );
		float e = s + 1.2 + run * 1.7 + ( b.b - 0.5 ) * 2.6;
		film = mix( 1.0, smoothstep( -0.4, 5.5, e ), sandy ); // שכבה דקה: רואים דרכה את החול הרטוב
		float edge = sandy < 0.5 ? 0.0 : smoothstep( -0.15, 0.1, e ) * ( 1.0 - smoothstep( 0.1, 1.5 + lace, e ) );
		// מתחת לקצה — חול רטוב שהמים נסוגו ממנו, מתייבש בהדרגה עד גוון החול היבש (film שלילי: 0 רטוב … ‎-1 יבש)
		if ( e < 0.0 && sandy > 0.5 ) {
			film = - max( 1.0 - smoothstep( -2.4, -0.4, e ), 1.0 - smoothstep( -3.4, -1.6, s + b.b ) ) - 0.001;
			// סוף הרצועה — בגרגירים, כי החול האמיתי לידו יכול להיות בצל
			if ( - film > 0.68 + 0.31 * tcHash2( floor( gl_FragCoord.xy ) ) ) discard;
		}
		// שורות הגלים: חזית שמתקדמת לחוף ומאחוריה קצף שמתפרק; כל גל נשבר במקום אחר לאורך החוף
		float x = s + wob * smoothstep( 2.0, 14.0, s );
		float ph = x / 10.5 + uTime * 0.115;
		float id = floor( ph ), fr = ph - id;
		float br = smoothstep( -0.25, 0.55, sin( dot( p, vec2( 0.019, 0.043 ) ) + id * 2.4 ) + ( a.b - 0.5 ) * 1.6 );
		float env = ( 1.0 - smoothstep( 8.0, 30.0, x ) ) * smoothstep( -0.5, 2.0, e );
		front = smoothstep( 0.0, 0.05, fr ) * ( 1.0 - fr ) * env * br;
		float tail = front * front;
		float lines = max( smoothstep( 0.80, 0.93, front ), smoothstep( 1.0 - tail * 1.1, 1.25 - tail * 1.1, lace ) );
		// מרחוק (השורות צרות מפיקסל) — הממוצע שלהן, בלי ריצוד
		lines = mix( lines, 0.22 * env * br, smoothstep( 2.0, 6.0, foot ) );
		foam = max( lines, edge * smoothstep( 0.12, 0.5, lace + edge * 0.35 ) ) * sandy;
	}
	// רציפים וגדות: פס קצף צר שנושם עם הגלים
	float wall = ( 1.0 - sandy ) * ( 1.0 - 0.75 * river ) * ( 1.0 - smoothstep( 0.0, 2.2 + a.b * 1.6, s ) );
	foam = max( foam, wall * smoothstep( 0.35, 0.75, lace + 0.25 * sin( uTime * 1.1 + a.b * 9.0 ) ) * 0.7 );
	// כבשים: פסגות שנשברות ברוח, במשבים; בסערה — הרבה
	float ch = a.b * 0.62 + b.b * 0.38 + vCrest * 0.35;
	float wth = mix( 0.80, 0.52, clamp( ( uWaveGain - 1.0 ) * 0.75, 0.0, 1.0 ) ) + ( 1.0 - gust ) * 0.12;
	foam = max( foam, smoothstep( wth, wth + 0.13, ch ) * smoothstep( 0.15, 0.55, lace + 0.15 ) * 0.85 * smoothstep( 1.5, 5.0, depth ) * ( 1.0 - river ) );
	// גל־העל: הנורמל לכל פיקסל, וקצף על הפסגה שנמרח לאחור (מערבה)
	float swc = 0.0;
	if ( uSwell > 0.001 ) {
		float sph = tcSwellPh( p.x, p.y, uSwellT );
		float sg = smoothstep( 1.5, 8.5, depth ) * ( 1.0 - 0.96 * river ) * uSwell * ( 1.0 - smoothstep( 14.0, 45.0, foot ) );
		float sn = sin( sph ), cs = cos( sph );
		sl += vec2( ${fl(SW.kx)}, ${fl(SW.kz)} ) * tcSwellAmp( p.x, p.y ) * ( sn + 0.8 * sn * cs ) * sg * 2.4; // ×2.4: תלול יותר מההזזה — שהגל ייקרא גם באור אפור
		swc = sg * cs;
		float lag = mod( 3.14159 - sph, 6.28318 ) - 3.14159; // 0 בפסגה, חיובי מאחוריה (מערב)
		float cap = smoothstep( -0.28, 0.0, lag ) * ( 1.0 - smoothstep( 0.05, 1.5, lag ) );
		float brs = smoothstep( 0.36, 0.62, c.b * 0.6 + a.b * 0.55 );
		foam = max( foam, sg * smoothstep( 0.35, 0.8, uSwell ) * brs * smoothstep( 1.0 - cap, 1.3 - cap, lace + 0.12 ) );
	}

	vec3 N = normalize( vNormalW + vec3( sl.x, 0.0, sl.y ) );
	float NdV = dot( N, V );
	NdV = min( 0.5 * ( NdV + sqrt( NdV * NdV + 0.006 ) ), 1.0 ); // צלע שפונה הלאה מהעין — רך, בלי קפיצה בגבול
	// פרנל של ים מחוספס: באופק רואים צלעות גלים ולא מראה — הים כחול ומובחן מהשמיים
	float rough = smoothstep( 0.1, 5.0, foot );
	float fres = 0.02 + 0.98 * pow( 1.0 - NdV, 5.0 ) * mix( 0.85, 0.6, rough );
	vec3 R = reflect( -V, N );
	R.y = abs( R.y ) + 0.05 * rough + 0.015;
	vec3 refl = tcSkyRefl( R );
	// uReflOn: 0 — משוער (low, או בלי מים קרובים בתמונה), 1 — מישורית; ביניהם — מעבר רך (סבב 4)
	vec3 pl = refl;
	if ( uReflOn > 0.001 ) {
		// מישורית: הנקודה על מישור המים, מוזזת לפי הנורמלים — יותר באנכי (פסי אור מתארכים), פחות למרחוק
		vec4 rc = uReflMat * vec4( vWorld.x, uSeaY, vWorld.z, 1.0 );
		vec2 ruv = rc.xy / max( rc.w, 1e-4 );
		float k = 0.11 / ( 1.0 + dist * 0.006 );
		ruv += vec2( sl.x * 0.35, sl.y * 1.0 + abs( sl.x ) * 0.4 ) * k;
		pl = texture2D( uRefl, clamp( ruv, 0.001, 0.999 ) ).rgb;
	}
	if ( uReflOn < 0.999 ) refl = tcShoreRefl( V, R, refl, s > 31.0 ? 32.0 + depth * 7.0 : max( s, 0.0 ), sl, smoothstep( 0.25, 0.75, b.b * 0.6 + a.b * 0.4 ) );
	refl = mix( refl, pl, uReflOn );

	// ---- גוף המים: האור נבלע לפי העומק — החול שמתחת נראה ברדוד, ומשם טורקיז → כחול עמוק ----
	float dp = depth * ( 1.0 + ( c.b - 0.45 ) * 0.7 * ( 1.0 - river ) ) * mix( 1.7, 1.0, V.y );
	vec3 T = exp( - dp * mix( vec3( 0.62, 0.115, 0.095 ), vec3( 1.5, 0.8, 1.0 ), river ) );
	vec3 scat = mix( uShallow, uMid, smoothstep( 0.8, 5.5, dp ) );
	scat = mix( scat, uDeep, smoothstep( 4.0, 19.0, dp ) );
	scat = mix( scat, uRiver, river );
	// ים סוער: ירוק־אפור ולא כחול
	scat = mix( scat, vec3( 0.045, 0.105, 0.105 ), clamp( uWaveGain - 1.1, 0.0, 1.0 ) * 0.75 );
	float sunUp = clamp( uLightDir.y, 0.0, 1.0 );
	// קווי אור על הקרקעית (caustics) — מתחרת הקצף, רק ברדוד ובשמש
	float caus = 1.0 + ( fine - 0.35 ) * 0.9 * near * exp( - dp * 0.7 ) * sunUp;
	vec3 bottom = uSand * 0.58 * caus;
	vec3 col = mix( scat * 0.62, bottom, T * T.g ) * uIrr;
	// צלע הגל: בהירה וירקרקה כשהאור עובר דרכה (מול השמש, בפסגות, ובחזית של גל נשבר)
	float back = pow( max( dot( V.xz, - normalize( uLightDir.xz + 1e-4 ) ), 0.0 ), 3.0 );
	float lit = clamp( ch - 0.35, 0.0, 1.0 ) * ( 0.25 + back ) + front * 0.35 + max( swc, 0.0 ) * 0.35;
	col += uShallow * uIrr * lit * 0.35 * ( 1.0 - river );
	col *= 1.0 - 0.18 * ( 0.5 - ch ) + 0.35 * swc;

	col = mix( col, refl, clamp( fres, 0.0, 0.8 ) );

	// ---- השמש / הירח: לפי השיפוע שצריך כדי להחזיר את האור לעין, מול השיפוע של הגל כאן ----
	// מקרוב — ניצוצות חדים על צלעות הגלים; מרחוק — הגלים קטנים מפיקסל, והשביל רחב ורציף. בשמש נמוכה הוא מתארך מעצמו
	vec3 H = normalize( uLightDir + V );
	vec2 dh = H.xz / max( H.y, 0.04 ) - N.xz / max( N.y, 0.2 );
	float vr = mix( 0.0016, 0.018, smoothstep( 0.02, 4.0, foot ) );
	float D = exp( - dot( dh, dh ) / vr ) / ( 3.1416 * vr );
	float Fh = 0.02 + 0.98 * pow( 1.0 - clamp( dot( V, H ), 0.0, 1.0 ), 5.0 );
	float spk = mix( smoothstep( 0.25, 0.75, fine * 0.5 + b.b * 0.7 ) * 1.7, 0.35 + 1.3 * smoothstep( 0.3, 0.62, a.b * 0.5 + b.b * 0.5 ), rough );
	float spec = min( D * Fh / ( 4.0 * max( NdV, 0.12 ) ) * spk, 9.0 );
	col += uLightCol * spec * ( 1.0 - 0.6 * uNight ) * smoothstep( -0.02, 0.05, uLightDir.y ) * smoothstep( 350.0, 750.0, uSpecPow ); // uSpecPow יורד בעננות — שמש מפוזרת, בלי ניצוצות

	// ---- קצף, וקצה המים על החול ----
	vec3 foamCol = uFoam * uIrr * ( 0.80 + 0.2 * lace ) * ( 1.0 + 0.45 * clamp( uWaveGain - 1.1, 0.0, 1.0 ) ) * ( 1.0 - 0.35 * uNight );
	foam = clamp( foam * uFoamGain, 0.0, 1.0 ) * ( 1.0 - smoothstep( 900.0, 2200.0, dist ) );
	if ( film < 1.0 ) {
		// חול רטוב: כהה יותר ומבריק מעט (מחזיר את השמיים), ונמוג לחול היבש
		float dryK = clamp( - film, 0.0, 1.0 );
		vec3 wet = uSand * uIrr * mix( vec3( 0.66, 0.62, 0.56 ), vec3( 1.0 ), dryK );
		wet = mix( wet, refl, ( 0.10 + 0.5 * fres ) * ( 1.0 - dryK ) );
		col = mix( wet, col, max( film, 0.0 ) );
	}
	col = mix( col, foamCol, foam * 0.92 );
	col += ( refl * 0.11 + uIrr * 0.02 ) * dropGlow * step( 0.0, film );

	gl_FragColor = vec4( min( max( col, vec3( 0.0 ) ), vec3( 6.0e4 ) ), 1.0 ); // בלי NaN/Inf (סבב 3)
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}
`;

// הגלים: [כיוון x, כיוון z, משרעת (מ'), אורך גל (מ')] — רגוע; uWaveGain מגדיל במזג אוויר סוער.
// הקצר — לפחות 3 קודקודים לגל גם ברשת של low (5.6 מ'); מה שקצר יותר — בטקסטורה
const WAVES = [
  [0.85, 0.53, 0.15, 47], [0.62, -0.3, 0.09, 31], [0.95, 0.12, 0.06, 23], [0.35, 0.9, 0.04, 17.5],
];

// weak — כרטיס מסך משולב חלש (השתקפות זולה בכל רמה) · refl — כפייה לבדיקות/השוואה: 'all' | 'full' | 'cheap' | 'off'
export function createWater({ quality = 'high', lakes = null, weak = false, refl = null, sectors = true } = {}) {
  const force = ['all', 'full', 'cheap', 'off'].includes(refl) ? refl : null;
  const baked = bakeMask(lakes);
  const normal = makeNormalTexture(256);
  const col = (h) => ({ value: new THREE.Color(h) });
  const uniforms = {
    uMask: { value: baked.mask },
    uFlow: { value: baked.flow },
    uNormal: { value: normal },
    uBounds: { value: new THREE.Vector4(MASK.x0, MASK.z0, 1 / MASK.size, 0) },
    uWaves: { value: WAVES.map((w) => new THREE.Vector4(w[0], w[1], w[2], w[3])) },
    uTime: { value: 0 },
    uWaveGain: { value: 1 },
    uRain: { value: 0 },
    uFoamGain: { value: 1 },
    uSeaY: { value: SEA_Y },
    uRiverY: { value: RIVER_Y },
    uLightDir: { value: new THREE.Vector3(0, 1, 0) },
    uLightCol: { value: new THREE.Color(1, 1, 1) },
    uAmbient: { value: new THREE.Color(0.3, 0.35, 0.4) },
    uSkyZenith: { value: new THREE.Color(0x4a90d9) },
    uSkyHorizon: { value: new THREE.Color(0xbfe3f5) },
    uSwell: { value: 0 }, // גל־העל: עוצמה (PRESETS.swell), והשעון — ctx.clock.t מודולו המחזור
    uSwellT: { value: 0 },
    // צבע המים לפי העומק: חול מתחת למים רדודים → טורקיז → ירוק־כחול → כחול עמוק (FRAG)
    uShallow: col(0x35cdbf),
    uMid: col(0x0f93a6),
    uDeep: col(0x0b4a86),
    uRiver: col(0x35887c),
    uFoam: col(0xf4fafa),
    uSand: col(0xe5d2a6),
    // האור על משטח אופקי (שמיים + שמש, חלקי π — כמו חומר מט של three): חול, קצף וגוף המים באותו אור כמו הקרקע
    uIrr: { value: new THREE.Color(0.5, 0.5, 0.5) },
    // השמיים להשתקפות: low — הקובייה האפויה (sky.js); בלי קובייה (medium/high) — אותן רצועות צבע בחישוב
    uSkyCube: { value: null },
    uSkyOn: { value: 0 },
    uSkyMid: { value: new THREE.Color(0x74b6f0) },
    uSkyGlow: { value: new THREE.Color(0, 0, 0) },
    uSkyHaze: { value: 9 },
    uWind: { value: new THREE.Vector2(0.8, 0.35) },
    uSpecPow: { value: 900 },
    uRefl: { value: null },
    uReflMat: { value: new THREE.Matrix4() },
    uReflOn: { value: 0 },
    uCityLight: col(0xffb866),
    uNight: { value: 0 }, // לפי בהירות השמיים בזנית (renderReflection) — אורות העיר נראים כשהשמיים כהים
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...atmoUniforms(),
  };
  const material = new THREE.ShaderMaterial({
    name: 'TcWater',
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    fog: true,
    lights: false,
  });
  material.alphaToCoverage = true;
  const sizes = { high: 170, medium: 130, low: 100 };
  // r4-low (water_cull.js): מצויר רק הטריז שבתמונה. ‏sectors = false (‏?wsec=0) — כל הרשת
  function newGrid(n) {
    const g = makeGrid(n), G = g.geometry;
    g.sec = sectors ? buildSectors(G.attributes.position.array, G.index.array, g.spacing) : null;
    if (g.sec) { G.setIndex(new THREE.BufferAttribute(g.sec.index, 1)); G.setDrawRange(0, g.sec.full); G.userData.full = g.sec.full; }
    return g;
  }
  let grid = newGrid(sizes[quality] || 200), coarse = null;
  const mesh = new THREE.Mesh(grid.geometry, material);
  // השם הזה — world מסתיר את המים הבסיסיים שלו כשהוא קיים בסצנה
  mesh.name = 'render:water';
  mesh.frustumCulled = false;
  mesh.userData.shadow = false;
  mesh.renderOrder = -10;

  // ---------- השתקפות מישורית (medium/high בלבד; ב-low — בלי מעבר ציור) ----------
  // סבב 4 (מהירות, HD 620): המעבר צייר את כל הסצנה פעם נוספת — כל הקריאות כפול 2, גם במרכז העסקים בלי מים בתמונה.
  //  · שער: מעבר רק כשיש מים עד cfg.dist מ' בכיוון המבט (הרשת הגסה, בלי חסימה); אחרת — ההשתקפות המשוערת של low,
  //    במעבר רך (uReflOn 0..1; בקפיצת מצלמה — מיד).
  //  · מה נכנס — לפי שמות הקבוצות בסצנה (בלי לגעת במערכות האחרות): מה שלא נכנס מוסתר רק לזמן המעבר ומוחזר בדיוק.
  //    תמיד בחוץ: המשטחים השטוחים (city-ground/marks/base — הפנים למעלה; מתחת למים רואים רק את הגב, כלומר רק קריאות
  //    ריקות) והגשם. אריחי הבניינים (גם הגשרים), הפרטים, השטח וציוני הדרך — רק אם יש מים בין המצלמה לבינם, בקטע שבו
  //    ההשתקפות שלהם נופלת (מ-d·h/(h+H) עד d; h — גובה המצלמה, H — הגובה העליון שלהם).
  //    'full' (high): כל השאר כמו קודם. 'cheap' (medium, וכל רמה בכרטיס משולב): רק שמיים, בניינים שגבוהים מספיק
  //    לזווית (minAng), ציוני דרך גדולים והרציפים — בלי רכבים, צמחייה, תפאורה, שטח, שלטים. האורות נשארים תמיד
  //    (אותו מצב תאורה → אותן תוכניות שיידר, בלי קומפילציה באמצע).
  //  · רזולוציה וקצב: high — חצי, כל פריים; medium — שליש, פריים כן פריים לא; משולב — רבע, כל פריים שלישי. בין
  //    העדכונים התמונה הקודמת נדגמת עם המטריצה שלה (עקבי); קפיצת מצלמה — עדכון מיד; שדה ראייה רחב ב-8% (שוליים לסיבוב).
  //  · ?wrefl=all|full|cheap|off — להשוואה ולבדיקות (all — ההתנהגות הקודמת: הכול, בלי שער).
  const REFL = {
    all: { high: { scale: 0.5, every: 1 }, medium: { scale: 0.36, every: 2 } },
    // dist — השער: מים עד כמה מטרים בכיוון המבט (+3 מ' לכל מטר גובה מעל 10, עד פי 2); minAng — גובה זוויתי מזערי
    // (רדיאנים) של אריח / ציון דרך; max — הכי הרבה אובייקטים מסוננים (הגדולים בזווית קודם)
    // r3-perf-gpu (high): כל פריים שני (כמו medium — התמונה הקודמת נדגמת עם המטריצה שלה, שוליים של 8% לסיבוב),
    // רזולוציה 0.42 (ההשתקפות מעוותת בגלים ממילא), ושער של 1,000 מ' (היה 1,800 — מים במרחק 1–1.8 ק"מ הם פס דק באופק,
    // וההשתקפות המשוערת שם כמעט זהה). המעבר היה ~13% מזמן הציור ב-high בכל תחנה ליד מים — ב-medium אין אותו שם בכלל.
    full: { high: { scale: 0.42, every: 2, dist: 1000, minAng: 0.012, max: 1e9 }, medium: { scale: 0.36, every: 2, dist: 1500, minAng: 0.012, max: 1e9 } },
    cheap: { high: { scale: 0.36, every: 2, dist: 900, minAng: 0.04, max: 14 }, medium: { scale: 0.33, every: 2, dist: 800, minAng: 0.045, max: 12 } },
    weak: { high: { scale: 0.3, every: 2, dist: 700, minAng: 0.05, max: 10 }, medium: { scale: 0.25, every: 3, dist: 600, minAng: 0.06, max: 8 } },
  };
  const FADE = 0.5; // שניות למעבר בין משוערת למישורית
  const JUMP = { d2: 12 * 12, cos: Math.cos(0.3) }; // קפיצת מצלמה: 12 מ' או ~17° מאז העדכון האחרון
  const LM_BIG = 18; // ציון דרך "גדול" (cheap): רדיוס בעולם במטרים
  let weakGpu = !!weak;
  let curQ = quality;
  function pickCfg(q) {
    if (q !== 'high' && q !== 'medium') return null;
    const m = force || (weakGpu ? 'weak' : q === 'high' ? 'full' : 'cheap');
    const c = REFL[m] && REFL[m][q];
    return c ? { ...c, mode: m === 'weak' ? 'cheap' : m } : null;
  }
  let reflCfg = pickCfg(quality);
  let rt = null, busy = false, calls = 0, lastRender = -1e9, lastT = -1;
  const reflCam = new THREE.PerspectiveCamera();
  reflCam.matrixAutoUpdate = true;
  const tmpV = new THREE.Vector3(), tmpT = new THREE.Vector3(), tmpL = new THREE.Vector3(), rotM = new THREE.Matrix4();
  const invP = new THREE.Matrix4(), q4 = new THREE.Vector4(), cp = new THREE.Vector4(), plane = new THREE.Plane();
  const UP = new THREE.Vector3(0, 1, 0);
  const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const lastPos = new THREE.Vector3(1e9, 0, 0), lastDir = new THREE.Vector3(0, 0, -1);
  const RS = { mode: reflCfg ? reflCfg.mode : 'off', gate: false, renders: 0, skipped: 0, hidden: 0, objects: 0, objectsIn: 0, scans: 0 };
  function ensureRT(renderer) {
    const db = renderer.getDrawingBufferSize(tmpV);
    const w = Math.max(64, Math.round(db.x * reflCfg.scale)), h = Math.max(64, Math.round(db.y * reflCfg.scale));
    if (rt && rt.width === w && rt.height === h) return;
    if (rt) { rt.setSize(w, h); return; }
    rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: true });
    rt.texture.name = 'tc-water-refl';
    // עומק הפוך: מאגר עומק צף (כמו post.js) — אחרת הדיוק מרחוק אובד
    if (renderer.capabilities.reversedDepthBuffer) { rt.depthTexture = new THREE.DepthTexture(w, h); rt.depthTexture.type = THREE.FloatType; }
    uniforms.uRefl.value = rt.texture;
  }

  // ---------- השער: האם יש מים קרובים בכיוון המבט ----------
  const G = { valid: false, on: false, x: 0, y: 0, z: 0, fx: 0, fz: 0, fov: 0, asp: 0, dist: 0 };
  function gate(camera, p) {
    const e = camera.matrixWorld.elements;
    let fx = -e[8], fz = -e[10];
    const fl = Math.sqrt(fx * fx + fz * fz);
    if (fl > 1e-3) { fx /= fl; fz /= fl; } else { fx = 0; fz = 0; }
    const dx0 = p.x - G.x, dy0 = p.y - G.y, dz0 = p.z - G.z;
    if (G.valid && dx0 * dx0 + dz0 * dz0 < 100 && Math.abs(dy0) < 6 && fx * G.fx + fz * G.fz > 0.985 &&
      camera.fov === G.fov && camera.aspect === G.asp && reflCfg.dist === G.dist) return G.on;
    // מגובה — המים הרחוקים תופסים יותר מהתמונה; פתוח → נסגר רק מעבר ל-1.25 מהמרחק (בלי הבהוב בנסיעה לאורך החוף)
    const base = reflCfg.dist;
    const D = Math.min(2 * base, base + 3 * Math.max(0, p.y - SEA_Y - 10)) * (G.valid && G.on ? 1.25 : 1), D2 = D * D, C = WGRID.cell;
    const hf = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    const cosH = fl > 1e-3 ? Math.cos(Math.min(Math.PI, hf + 0.3)) : -2;
    let on = false;
    // אין מים בטווח בכלל — בלי לסרוק
    if (waterDist(baked.wdist, p.x, p.z) <= D) for (let z = p.z - D; z <= p.z + D && !on; z += C) {
      for (let x = p.x - D; x <= p.x + D; x += C) {
        const dx = x - p.x, dz = z - p.z, d2 = dx * dx + dz * dz;
        if (d2 > D2 || !waterAt(baked.grid, x, z)) continue;
        const d = Math.sqrt(d2);
        if (d < 90 || dx * fx + dz * fz >= cosH * d) { on = true; break; }
      }
    }
    G.valid = true; G.on = on; G.x = p.x; G.y = p.y; G.z = p.z; G.fx = fx; G.fz = fz;
    G.fov = camera.fov; G.asp = camera.aspect; G.dist = base;
    return on;
  }

  // ---------- מה נכנס להשתקפות ----------
  const hideList = []; // מוסתרים תמיד במעבר (תתי־עצים בלי אורות)
  const cands = []; // נבדקים לפי המים שבין המצלמה לבינם: { o, cx, cz, r, top, pass }
  const info = new WeakMap(); // אובייקט → הקופסה בעולם (סטטיים; מחושב מחדש כשהגיאומטריה מתחלפת)
  const saved = [], savedVis = [];
  let nSaved = 0, scanSig = -1, scanAt = -1e9, filtGen = -1, scanGen = 0;
  const F = { x: 1e9, y: 0, z: 0 };
  const _b = new THREE.Box3(), _b2 = new THREE.Box3(), _m4 = new THREE.Matrix4();
  function hasLight(o) {
    if (o.isLight) return true;
    for (let i = 0; i < o.children.length; i++) if (hasLight(o.children[i])) return true;
    return false;
  }
  function hideExceptLights(o) {
    if (o.isLight) return;
    if (!hasLight(o)) { hideList.push(o); return; }
    for (let i = 0; i < o.children.length; i++) hideExceptLights(o.children[i]);
  }
  // הקופסה בעולם (InstancedMesh — כל המופעים; בלי לשנות את boundingBox של האובייקט עצמו)
  function worldBox(o, box) {
    box.makeEmpty();
    o.updateWorldMatrix(true, false);
    o.traverse((x) => {
      const g = x.geometry;
      if (!g || !(x.isMesh || x.isPoints || x.isLine)) return;
      if (!g.boundingBox) g.computeBoundingBox();
      if (x.isInstancedMesh) {
        for (let i = 0; i < x.count; i++) { x.getMatrixAt(i, _m4); box.union(_b2.copy(g.boundingBox).applyMatrix4(_m4.premultiply(x.matrixWorld))); }
      } else box.union(_b2.copy(g.boundingBox).applyMatrix4(x.matrixWorld));
    });
    return box;
  }
  function cand(o) {
    let e = info.get(o);
    if (!e || e.g !== (o.geometry || null) || e.n !== o.children.length) {
      worldBox(o, _b);
      if (_b.isEmpty()) return;
      e = { o, g: o.geometry || null, n: o.children.length, cx: (_b.min.x + _b.max.x) / 2, cz: (_b.min.z + _b.max.z) / 2,
        r: Math.hypot(_b.max.x - _b.min.x, _b.max.z - _b.min.z) / 2, top: _b.max.y, pass: true, score: 0, wet: false };
      // יש מים בתוך הקופסה? (למצלמה שבתוך האריח: בניין ומים שבתוכו — הקטע שביניהם בתוך הקופסה)
      for (let z = _b.min.z; z <= _b.max.z + WGRID.cell && !e.wet; z += WGRID.cell) for (let x = _b.min.x; x <= _b.max.x + WGRID.cell; x += WGRID.cell) {
        if (waterAt(baked.grid, Math.min(x, _b.max.x), Math.min(z, _b.max.z))) { e.wet = true; break; }
      }
      info.set(o, e);
    }
    cands.push(e);
  }
  function scan(scene, mode) {
    hideList.length = 0; cands.length = 0;
    const cheap = mode === 'cheap';
    for (const o of scene.children) {
      if (o === mesh || o.isLight || o.name === 'tc-sky') continue;
      if (o.name === 'tc-rain') { hideList.push(o); continue; }
      if (o.name === 'city') {
        for (const c of o.children) {
          const n = c.name || '';
          // (r4-island) אי הדקל והגשר: הצללית הרחוקה משתקפת (קריאה אחת, בכל רמה); הגושים המפורטים — לא (היו מוכפלים במעבר הזה)
          if (n === 'city-island') { hideList.push(c); continue; }
          if (n === 'city-island-far') continue;
          if (/^city-(ground|marks|base)-/.test(n)) hideList.push(c);
          else if (/^city-walls-/.test(n)) cand(c);
          else if (/^city-detail-/.test(n)) { if (cheap) hideList.push(c); else cand(c); }
          else if (n === 'city-landmarks') {
            for (const k of c.children) {
              // עם אור בתוכו — לא מסננים (האורות נשארים תמיד); ב-cheap — רק הגוף מוסתר
              if (hasLight(k)) { if (cheap) hideExceptLights(k); continue; }
              if (!cheap) { cand(k); continue; }
              const len0 = cands.length;
              cand(k);
              if (cands.length > len0 && cands[len0].r < LM_BIG) { cands.length = len0; hideList.push(k); }
            }
          } else if (cheap) hideExceptLights(c);
        }
        continue;
      }
      if (o.name === 'world') {
        for (const c of o.children) {
          if (c.name === 'world-areas') continue; // הרציפים ושובר הגלים (קריאה אחת)
          if (c.name === 'world-terrain' && !cheap) { for (const k of c.children) if (!hasLight(k)) cand(k); continue; }
          if (cheap) hideExceptLights(c);
        }
        continue;
      }
      if (cheap) hideExceptLights(o);
    }
    filtGen = -1; scanGen++;
    RS.scans++; RS.hidden = hideList.length; RS.objects = cands.length;
  }
  // חתימה זולה של מבנה הסצנה (אריחי פירוט נוספים/יורדים, אובייקטים חדשים) — סריקה מחדש כשמשתנה, ובכל מקרה כל ~10 שנ'
  function sceneSig(scene) {
    let s = scene.children.length;
    for (const o of scene.children) if (o.name === 'city' || o.name === 'world') { s = s * 31 + o.children.length; for (const c of o.children) if (c.name === 'city-landmarks' || c.name === 'world-terrain') s = s * 31 + c.children.length; }
    return s | 0;
  }

  // האם יש מים בקטע שבו נופלת ההשתקפות של האובייקט (3 קרניים: מרכז ושני צדדים)
  function passes(e, p, minAng) {
    const h = Math.max(0.5, p.y - SEA_Y), H = Math.max(1, e.top - SEA_Y);
    const dx = e.cx - p.x, dz = e.cz - p.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    const near = d - e.r;
    e.score = near <= 20 ? 1e9 : H / near;
    if (near <= 20) return e.wet; // המצלמה בתוך האריח / צמודה אליו — רק אם יש בו מים
    if (H / near < minAng) return false;
    const ux = dx / d, uz = dz / d, k = h / (h + H), STEP = 30;
    for (let s = -1; s <= 1; s++) {
      const ex = e.cx - uz * e.r * 0.7 * s, ez = e.cz + ux * e.r * 0.7 * s;
      const lx = ex - p.x, lz = ez - p.z, L = Math.sqrt(lx * lx + lz * lz) || 1;
      const vx = lx / L, vz = lz / L;
      const s1 = L + e.r * 0.6;
      for (let t = Math.max(0, (L - e.r) * k - 40); t <= s1; t += STEP) if (waterAt(baked.grid, p.x + vx * t, p.z + vz * t)) return true;
    }
    return false;
  }
  function filter(p) {
    const dx = p.x - F.x, dz = p.z - F.z, dy = p.y - F.y;
    if (filtGen === scanGen && dx * dx + dz * dz < 15 * 15 && Math.abs(dy) < 5) return;
    F.x = p.x; F.y = p.y; F.z = p.z; filtGen = scanGen;
    let n = 0;
    passing.length = 0;
    for (let i = 0; i < cands.length; i++) { const e = cands[i]; e.pass = passes(e, p, reflCfg.minAng); if (e.pass) passing[n++] = e; }
    // יותר מדי — רק הגדולים בזווית
    if (n > reflCfg.max) { passing.sort(byScore); for (let i = reflCfg.max; i < n; i++) passing[i].pass = false; n = reflCfg.max; }
    passing.length = 0;
    RS.objectsIn = n;
  }
  const passing = [];
  const byScore = (a, b) => b.score - a.score;
  function hide(o) {
    saved[nSaved] = o; savedVis[nSaved] = o.visible; nSaved++;
    o.visible = false;
  }

  // נקרא מ-scene.onBeforeRender של המצלמה הראשית (render/index.js): אחרי עדכון המטריצות ורמות הפירוט של הפריים, ולפני
  // ש-three פותח את מצב הציור של הסצנה. לכן ההשתקפות והציור הראשי חולקים אותו מצב אורות (renderStates[0]), ואף חומר לא
  // מחליף תוכנית ביניהם. קודם המעבר יצא מ-onBeforeRender של רשת המים — ציור מקונן עם מצב אורות שני: כל חומר מואר חישב
  // מחדש פרמטרים ומפתח תוכנית פעמיים בכל מעבר (~170 ק"ב זבל לצעד ב-high).
  function renderReflection(renderer, scene, camera) {
    if (busy) return;
    // המים לא מצוירים (מוסתרים, סצנה מוסתרת בקומפילציה המוקדמת, או מצב פנים — שכבה אחרת) — בלי השתקפות
    if (!mesh.visible || !scene.visible || !camera.layers.test(mesh.layers)) return;
    const z = uniforms.uSkyZenith.value;
    const lum = z.r * 0.2126 + z.g * 0.7152 + z.b * 0.0722;
    uniforms.uNight.value = 1 - Math.min(1, Math.max(0, (lum - 0.004) / 0.05));
    if (!reflCfg || !camera.isPerspectiveCamera) return;
    const tNow = uniforms.uTime.value;
    const dt = lastT < 0 ? 0 : Math.min(0.25, Math.max(0, tNow - lastT));
    lastT = tNow;
    calls++;
    const camPos = tmpL.setFromMatrixPosition(camera.matrixWorld);
    // מתחת למים / גבוה מאוד — בלי השתקפות (וגם בלי להשאיר תמונה ישנה)
    if (camPos.y < SEA_Y + 0.05) { uniforms.uReflOn.value = 0; return; }
    const ce = camera.matrixWorld.elements;
    const jump = camPos.distanceToSquared(lastPos) > JUMP.d2 || -(ce[8] * lastDir.x + ce[9] * lastDir.y + ce[10] * lastDir.z) < JUMP.cos;
    const all = reflCfg.mode === 'all';
    const on = all || gate(camera, camPos);
    RS.gate = on;
    const U = uniforms.uReflOn;
    if (!on) {
      // אין מים קרובים בתמונה: בלי מעבר — דועכים להשתקפות המשוערת (בקפיצה — מיד)
      U.value = jump || !rt ? 0 : Math.max(0, U.value - dt / FADE);
      if (jump) { lastPos.copy(camPos); lastDir.set(-ce[8], -ce[9], -ce[10]); }
      RS.skipped++;
      return;
    }
    if (rt && !jump && calls - lastRender < reflCfg.every) { U.value = Math.min(1, U.value + dt / FADE); return; }
    const fresh = jump || !rt; // קפיצה / מאגר חדש — ההשתקפות המישורית מיד, בלי מעבר רך
    busy = true;
    ensureRT(renderer);
    // המצלמה המשתקפת (כמו Reflector של three): מיקום ומטרה משתקפים במישור y = SEA_Y
    rotM.extractRotation(camera.matrixWorld);
    reflCam.position.set(camPos.x, 2 * SEA_Y - camPos.y, camPos.z);
    tmpT.set(0, 0, -1).applyMatrix4(rotM).add(camPos);
    reflCam.up.set(0, 1, 0).applyMatrix4(rotM).reflect(UP);
    reflCam.lookAt(tmpT.x, 2 * SEA_Y - tmpT.y, tmpT.z);
    reflCam.near = camera.near; reflCam.far = camera.far;
    reflCam._reversedDepth = !!camera.reversedDepth;
    reflCam.updateMatrixWorld();
    const P = reflCam.projectionMatrix;
    P.copy(camera.projectionMatrix);
    P.elements[8] *= -1; P.elements[12] *= -1;
    // עדכון לא בכל פריים — שוליים: שדה ראייה רחב יותר, כך שסיבוב קטן עד העדכון הבא לא "נמרח" בקצה
    if (reflCfg.every > 1 && !all) { P.elements[0] /= 1.08; P.elements[5] /= 1.08; }
    reflCam.projectionMatrixInverse.copy(P).invert();
    uniforms.uReflMat.value.copy(BIAS).multiply(P).multiply(reflCam.matrixWorldInverse);
    // מישור חיתוך אלכסוני (Lengyel): מה שמתחת למים לא נכנס להשתקפות. עובד גם בעומק הפוך (0..1).
    plane.setFromNormalAndCoplanarPoint(UP, tmpV.set(0, SEA_Y - 0.05, 0)).applyMatrix4(reflCam.matrixWorldInverse);
    cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = P.elements, rev = !!camera.reversedDepth;
    invP.copy(P).invert();
    q4.set(Math.sign(cp.x), Math.sign(cp.y), rev ? 0 : 1, 1).applyMatrix4(invP);
    const row4 = -q4.z; // השורה הרביעית של הטלה פרספקטיבית: (0,0,-1,0)
    const cq = cp.dot(q4);
    if (rev) { // z' = w - a·C
      const a = row4 / cq;
      e[2] = -a * cp.x; e[6] = -a * cp.y; e[10] = -1 - a * cp.z; e[14] = -a * cp.w;
    } else {   // z' = a·C - w
      const a = (2 * row4) / cq;
      e[2] = a * cp.x; e[6] = a * cp.y; e[10] = a * cp.z + 1; e[14] = a * cp.w;
    }
    reflCam.projectionMatrixInverse.copy(P).invert();

    // התוכן: הסתרה זמנית (מוחזר בסדר הפוך — בדיוק כמו שהיה)
    nSaved = 0;
    if (!all) {
      const sig = sceneSig(scene);
      if (sig !== scanSig || calls - scanAt > 600) { scanSig = sig; scanAt = calls; scan(scene, reflCfg.mode); }
      filter(camPos);
      for (let i = 0; i < hideList.length; i++) hide(hideList[i]);
      for (let i = 0; i < cands.length; i++) if (!cands[i].pass) hide(cands[i].o);
    }
    const prevRT = renderer.getRenderTarget();
    const prevShadow = renderer.shadowMap.autoUpdate;
    const prevXr = renderer.xr.enabled;
    const prevAuto = scene.matrixWorldAutoUpdate;
    hide(mesh);
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    // המטריצות בעולם כבר עודכנו בפריים הזה (scene.onBeforeRender רץ אחרי העדכון) — בלי מעבר נוסף על כל הסצנה
    scene.matrixWorldAutoUpdate = false;
    try {
      renderer.setRenderTarget(rt);
      renderer.state.buffers.depth.setMask(true);
      if (renderer.autoClear === false) renderer.clear();
      renderer.render(scene, reflCam);
    } finally {
      renderer.setRenderTarget(prevRT);
      scene.matrixWorldAutoUpdate = prevAuto;
      renderer.shadowMap.autoUpdate = prevShadow;
      renderer.xr.enabled = prevXr;
      for (let i = nSaved - 1; i >= 0; i--) { saved[i].visible = savedVis[i]; saved[i] = null; }
      nSaved = 0;
      busy = false;
    }
    if (camera.viewport) renderer.state.viewport(camera.viewport);
    lastRender = calls;
    lastPos.copy(camPos); lastDir.set(-ce[8], -ce[9], -ce[10]);
    RS.renders++;
    U.value = fresh ? 1 : Math.min(1, U.value + dt / FADE);
  }
  function applyCfg() {
    reflCfg = pickCfg(curQ);
    RS.mode = reflCfg ? reflCfg.mode : 'off';
    G.valid = false; scanSig = -1; filtGen = -1;
    if (!reflCfg) { uniforms.uReflOn.value = 0; if (rt) { rt.dispose(); rt = null; uniforms.uRefl.value = null; } }
    else if (rt) { rt.dispose(); rt = null; }
    lastPos.set(1e9, 0, 0);
  }

  let cam0 = null;
  const range = (g, cam) => { if (g.sec) sectorRange(g.sec, g.geometry, cam); };
  const out = {
    mesh,
    bare: lakes === 'later', // מסכה ריקה — חייבים להחליף לפני הציור הראשון
    uniforms,
    renderReflection,
    // r4-fast2x: מים מוסתרים לגמרי — רשת דלילה (6 אלף משולשים ולא 180 אלף): מספיקה לשאילתת ההסתרה של הפריים הבא
    setSeen(on) {
      if (!coarse) { coarse = newGrid(56); if (cam0) range(coarse, cam0); }
      const g = on ? grid.geometry : coarse.geometry;
      if (mesh.geometry !== g) mesh.geometry = g;
      if (!on) uniforms.uReflOn.value = 0;
    },
    // weak — כרטיס משולב חלש (render: WEAK_GPU): השתקפות זולה בכל רמה
    setQuality(q, isWeak = weakGpu) {
      grid.geometry.dispose();
      grid = newGrid(sizes[q] || 200);
      mesh.geometry = grid.geometry;
      curQ = q; weakGpu = !!isWeak;
      applyCfg();
    },
    // הרשת זזה עם המצלמה בקפיצות של צעד הרשת (בלי "שחייה" של הגלים)
    follow(cam) {
      const s = grid.spacing;
      mesh.position.set(Math.round(cam.position.x / s) * s, 0, Math.round(cam.position.z / s) * s);
      cam0 = cam;
      cam.updateMatrixWorld();
      range(grid, cam); if (coarse) range(coarse, cam);
    },
    reflStats: () => ({ ...RS, scale: reflCfg ? reflCfg.scale : 0, every: reflCfg ? reflCfg.every : 0, on: Math.round(uniforms.uReflOn.value * 100) / 100 }),
    // לבדיקות: המועמדים (אריחים / ציוני דרך) ומה נכנס, מנקודת הסינון האחרונה
    reflDebug: () => cands.map((e) => ({ name: e.o.name || e.o.type, near: Math.round(Math.hypot(e.cx - F.x, e.cz - F.z) - e.r), r: Math.round(e.r), top: Math.round(e.top), pass: e.pass })),
    // גובה גל־העל ב-(x, z) מעל המפלס הרגוע (מ') בזמן t — אותה נוסחה ואותה דעיכה לפי עומק כמו בשיידר הקודקודים.
    // בלי הקצאות. לא כולל את הגלים הקטנים (הם לפי הזמן של render) ואת דעיכת ההזזה הרחק מהמצלמה
    // גובה פני המים המצוירים מעל המפלס, עם הגלים הקטנים (אותה נוסחה כמו ב-VERT; r5-fish-core: המצוף, החוט והדג יושבים על המים
    // שרואים). depth — עומק המים במ'. קרוב למצלמה בלבד, בים פתוח מהחוף. הגל מזיז גם לצד — שני סיבובי תיקון
    surfaceAt(x, z, depth, t) {
      const W = uniforms.uWaves.value, T = uniforms.uTime.value, q = Math.min(1, Math.max(0, (depth - 0.5) / 6.5)), amp = uniforms.uWaveGain.value * (0.4 + 0.6 * q * q * (3 - 2 * q));
      let y = 0, dx = 0, dz = 0;
      for (let it = 0; it < 3; it++) {
        const px = x - dx, pz = z - dz; y = dx = dz = 0;
        for (let i = 0; i < 4; i++) {
          const w = W[i], l = Math.hypot(w.x, w.y), ux = w.x / l, uz = w.y / l, k = 6.28318 / w.w, A = w.z * amp, Q = A > 1e-4 ? Math.min(1, 0.16 / (k * A)) : 0;
          const f = k * (ux * px + uz * pz - Math.sqrt(9.81 / k) * T), c = Math.cos(f);
          dx += Q * A * ux * c; dz += Q * A * uz * c; y += A * Math.sin(f);
        }
      }
      return y + this.waveAt(x, z, t);
    },
    waveAt(x, z, t) {
      const A = uniforms.uSwell.value;
      if (!(A > 0.001)) return 0;
      const u = ((x - MASK.x0) / MASK.size) * SWELL_N - 0.5, v = ((z - MASK.z0) / MASK.size) * SWELL_N - 0.5;
      let g;
      if (u < 0 || v < 0 || u >= SWELL_N - 1 || v >= SWELL_N - 1) g = x < 60 ? 1 : 0;
      else {
        const i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, q = j * SWELL_N + i, K = baked.swell;
        g = (K[q] * (1 - fx) + K[q + 1] * fx) * (1 - fz) + (K[q + SWELL_N] * (1 - fx) + K[q + SWELL_N + 1] * fx) * fz;
      }
      return g > 0.001 ? g * A * swellHeight(x, z, t) : 0;
    },
    refreshTextures() { baked.mask.needsUpdate = true; baked.flow.needsUpdate = true; normal.needsUpdate = true; },
    dispose() {
      grid.geometry.dispose();
      if (coarse) coarse.geometry.dispose();
      material.dispose();
      baked.mask.dispose(); baked.flow.dispose(); normal.dispose();
      if (rt) { rt.dispose(); rt = null; }
      hideList.length = 0; cands.length = 0;
    },
  };
  // לכלי המדידה (tests/perf/calls.mjs): דרך הרשת בסצנה, בלי להרחיב את ה-api של render
  mesh.userData.reflStats = out.reflStats;
  mesh.userData.reflDebug = out.reflDebug;
  mesh.userData.first = false; // לבדיקה (low_check.mjs): סדר הציור הקודם — המים לפני הכבישים גם ב-low
  return out;
}
