// כלי רכב — המרכב בקוד: "לופט" (חתכי רוחב לאורך הרכב) מהמידות האמיתיות של המחצבה, חלונות כהים, פנסים, גריל, מראות, לוחיות,
// ופרטים לכל דגם (ניידת, מונית, אמבולנס, כבאית, אוטובוס, משאית, גרר). הצירים המקומיים: x ימינה, y למעלה, z אחורה (החרטום ב-‎-L/2),
// הראשית — על הקרקע מתחת למרכז הרכב. התוצאה: shell (צבע), glass, detail, lights, glow + נקודות הגלגלים.
import * as THREE from 'three';
import { GeoBuilder, lin, roundRectShape } from './geo.js';

const C = {
  under: lin('#141618'), black: lin('#0d0f11'), trim: lin('#1b1e22'), grille: lin('#0b0c0e'), chrome: lin('#d9dee3'),
  plate: lin('#f2c230'), plateInk: lin('#1a1a1a'), white: lin('#f1f1ee'), headLens: lin('#cfd7de'), tailLens: lin('#6a0b10'),
  amber: lin('#e08a1a'), revLens: lin('#e8e8e8'), sirenR: lin('#a01010'), sirenB: lin('#1030a8'), rubber: lin('#1a1b1d'),
  wood: lin('#8a6a45'), woodD: lin('#6e5236'), sack: lin('#c9b07a'), tonneau: lin('#26292d'), metalD: lin('#4a4f55'), silver: lin('#b9bfc5'),
  steel: lin('#9aa2a8'), red: lin('#c41e1e'), sign: lin('#f5c400'),
};
const A = {
  under: { c: C.under, mr: [0, 0.95] }, black: { c: C.black, mr: [0, 0.55] }, trim: { c: C.trim, mr: [0, 0.45] }, grille: { c: C.grille, mr: [0.3, 0.5] },
  chrome: { c: C.chrome, mr: [1, 0.12] }, plate: { c: C.plate, mr: [0, 0.4] }, ink: { c: C.plateInk, mr: [0, 0.6] }, rubber: { c: C.rubber, mr: [0, 0.9] },
  silver: { c: C.silver, mr: [0.9, 0.3] }, steel: { c: C.steel, mr: [0.8, 0.4] }, metalD: { c: C.metalD, mr: [0.6, 0.5] },
};
const paint = { c: [1, 1, 1], m: 1 };
const fixed = (c) => ({ c: typeof c === 'string' ? lin(c) : c, m: 0 });

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const NS = 22; // נקודות בחתך (צד אחד): 0 — מרכז התחתית … 21 — מרכז הגג

// ---------- הצורה: פונקציות של d (מרחק מהחרטום) ----------
function makeShape(dm, ds, kind) {
  const L = dm.L, W = dm.W, H = dm.H, r = dm.wd / 2;
  const dA = dm.of, dB = dm.of + dm.wb;
  const k0 = dm.hood, k1 = k0 + dm.ws, k2 = k1 + dm.roof, k3 = k2 + dm.rw;
  const Hr = H - 0.02;
  const cowl = Math.min(dm.belt + 0.035, Hr - 0.05);
  const boxy = dm.rw < 0.06;
  const deck = boxy ? Hr : dm.tail;
  const isCar = kind === 'car' && ds.zf > 0.06;
  const frF = Math.max(0.05, Math.min(0.4, ds.zf * L * 0.9));
  const frR = Math.max(0.04, Math.min(0.3, ds.zr * L * 0.75));
  // "הנסיגה" של החרטום/הזנב לפי הגובה: הפגוש הכי קדימה, מכסה המנוע נסוג ומתעגל
  const recTopF = isCar ? Math.min(0.2, ds.zf * L * 0.6) : 0.05, recBotF = isCar ? 0.08 : 0.03;
  const recTopR = isCar ? Math.min(0.16, ds.zr * L * 0.9) : 0.03, recBotR = isCar ? 0.07 : 0.03;
  const yRefF = dm.gc + (dm.nose - dm.gc) * 0.45, yRefR = dm.gc + (dm.tail - dm.gc) * 0.48;
  const recF = (y) => (y > yRefF ? recTopF * Math.min(1, (y - yRefF) / Math.max(0.05, dm.nose - yRefF)) ** 2 : recBotF * Math.min(1, (yRefF - y) / Math.max(0.05, yRefF - dm.gc)) ** 2);
  const recR = (y) => (y > yRefR ? recTopR * Math.min(1, (y - yRefR) / Math.max(0.05, dm.tail - yRefR)) ** 2 : recBotR * Math.min(1, (yRefR - y) / Math.max(0.05, yRefR - dm.gc)) ** 2);
  const ra = r * 1.1 + 0.035;
  const tumble = ds.tumble != null ? ds.tumble : 0.17;
  const archTop = (d) => {
    let y = 0;
    for (const da of [dA, dB]) {
      const u = Math.abs(d - da) / (ra * 1.45);
      if (u < 1) y = Math.max(y, (r + ra + 0.05) * (0.5 + 0.5 * Math.cos(u * Math.PI)) + 0.0);
    }
    return y;
  };
  function ytop(d) {
    let y;
    if (d < k0) y = dm.nose + (cowl - dm.nose) * Math.pow(d / Math.max(k0, 1e-3), 1.25);
    else if (d < k1) { const t = (d - k0) / dm.ws; y = cowl + (Hr - cowl) * (1 - Math.pow(1 - t, 1.55)); }
    else if (d < k2) { const t = (d - k1) / dm.roof; y = Hr + 0.022 * (1 - (2 * t - 1) ** 2) * Math.min(1, dm.roof); }
    else if (d < k3 && !boxy) { const t = (d - k2) / dm.rw; y = Hr - (Hr - deck) * Math.pow(t, 1.45); }
    else y = deck + (boxy ? 0 : 0.015 * Math.sin(Math.PI * Math.min(1, (d - k3) / Math.max(0.1, L - k3))));
    if (d < frF) { const u = 1 - d / frF; y -= Math.min(isCar ? 0.13 : 0.06, (y - dm.gc) * 0.16) * (1 - Math.sqrt(Math.max(0, 1 - u * u))); }
    if (d > L - frR) { const u = 1 - (L - d) / frR; y -= Math.min(0.12, (y - dm.gc) * 0.1) * (1 - Math.sqrt(Math.max(0, 1 - u * u))); }
    return y;
  }
  function ybot(d) {
    let y = dm.gc + 0.03;
    const fo = dm.of * 0.85, ro = (L - dB) * 0.85;
    if (d < fo) y += Math.min(0.12, dm.nose * 0.15) * (1 - d / fo) ** 2;
    if (d > L - ro) y += Math.min(0.22, dm.tail * 0.2) * (1 - (L - d) / ro) ** 2;
    for (const da of [dA, dB]) {
      const q = Math.abs(d - da);
      if (q < ra) y = Math.max(y, r + Math.sqrt(ra * ra - q * q));
    }
    return y;
  }
  function taperY(d, y) {
    let t = 1;
    const zf = ds.zf * L, zr = ds.zr * L;
    const dF = d - recF(y), dR = d + recR(y);
    if (dF < zf) { const u = Math.max(0, dF / zf); t = Math.min(t, Math.pow(1 - Math.pow(1 - u, ds.pf), 1 / ds.pf)); }
    if (dR > L - zr) { const u = Math.max(0, (L - dR) / zr); t = Math.min(t, Math.pow(1 - Math.pow(1 - u, ds.pr), 1 / ds.pr)); }
    return t;
  }
  function taper(d) {
    let t = 1;
    const zf = ds.zf * L, zr = ds.zr * L;
    if (d < zf) { const u = Math.max(0, d / zf); t = Math.min(t, Math.pow(1 - Math.pow(1 - u, ds.pf), 1 / ds.pf)); }
    if (d > L - zr) { const u = Math.max(0, (L - d) / zr); t = Math.min(t, Math.pow(1 - Math.pow(1 - u, ds.pr), 1 / ds.pr)); }
    return t;
  }
  const flare = (d) => {
    let f = 0;
    for (const da of [dA, dB]) { const u = Math.abs(d - da) / (ra * 1.5); if (u < 1) f = Math.max(f, 0.5 + 0.5 * Math.cos(u * Math.PI)); }
    return f * (ds.fl || 0.6) * 0.022;
  };
  // חתך הרוחב בצד ימין: 22 נקודות [x,y] ומקדם תא הנוסעים g (0 — מכסה/תא מטען, 1 — חלונות)
  function section(d) {
    const tp = 1;
    const hw0 = W / 2, hw = hw0;
    const yt = ytop(d);
    const ft = archTop(d);
    const yBeltRaw = Math.min(dm.belt, yt);
    const g = smooth(0.0, 0.2, yt - dm.belt);
    const yShoulder = Math.max(yBeltRaw, Math.min(ft, dm.belt + 0.02));
    let yb = Math.min(ybot(d), yShoulder - 0.12);
    const hwBot = Math.max(0, hw - 0.035 * tp);
    const rc = Math.max(0.01, Math.min(0.11, (yShoulder - yb) * 0.28)) * tp + 0.001;
    const pts = new Array(NS);
    pts[0] = [0, yb];
    pts[1] = [hwBot * 0.5, yb];
    pts[2] = [Math.max(0, hwBot - rc), yb];
    pts[3] = [Math.max(0, hwBot - rc * 0.29), yb + rc * 0.29];
    pts[4] = [hwBot, yb + rc];
    const fx = flare(d) * tp;
    const sr = Math.min(0.08, (yShoulder - yb) * 0.25) * tp + 0.002;
    const ySideTop = yShoulder - sr * (1 - g);
    for (let k = 5; k <= 11; k++) {
      const t = (k - 4) / 7;
      const y = yb + rc + (ySideTop - yb - rc) * t;
      const bulge = Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5);
      pts[k] = [hwBot + (hw - hwBot) * bulge + fx * Math.sin(Math.PI * Math.min(1, t * 1.2)), y];
    }
    // הגרסה עם חלונות (G)
    const hwTop = hw * (1 - tumble) * (0.92 + 0.08 * tp);
    const yT = Math.max(yt, yShoulder + 0.02);
    const rr = Math.min(0.09, Math.max(0.02, (yT - yShoulder) * 0.3)) * tp + 0.002;
    const G = [];
    G[12] = [hw - 0.012 * tp, yShoulder + 0.012];
    for (let k = 13; k <= 17; k++) {
      const t = (k - 13) / 4;
      const y = yShoulder + 0.012 + (yT - rr - yShoulder - 0.012) * t;
      G[k] = [(hw - 0.028 * tp) + (hwTop - (hw - 0.028 * tp)) * t + 0.012 * Math.sin(Math.PI * t) * tp, y];
    }
    G[18] = [hwTop - rr * 0.29, yT - rr * 0.29];
    G[19] = [hwTop - rr, yT];
    G[20] = [(hwTop - rr) * 0.5, yT + 0.018 * tp];
    G[21] = [0, yT + 0.024 * tp];
    // הגרסה בלי חלונות (D): כתף מעוגלת ומכסה — המרכז נמוך מהכנפיים כשיש קשת בולטת
    const D = [];
    const yS = ySideTop;
    const ar = [[0.08, 0.38], [0.29, 0.71], [0.62, 0.93], [1, 1]];
    for (let q = 0; q < 4; q++) D[12 + q] = [hw - sr * ar[q][0], yS + sr * ar[q][1]];
    const edgeX = Math.max(0, hw - sr), edgeY = yS + sr;
    for (let k = 16; k <= 21; k++) {
      const t = (k - 15) / 6;
      const x = edgeX * (1 - t);
      const u = edgeX > 1e-4 ? x / edgeX : 0;
      const yc = Math.min(edgeY + 0.03, Math.max(yt, yb + 0.1));
      D[k] = [x, yc + (edgeY - yc) * Math.pow(u, 2.4) + 0.012 * (1 - u * u) * tp];
    }
    for (let k = 12; k <= 21; k++) pts[k] = [D[k][0] + (G[k][0] - D[k][0]) * g, D[k][1] + (G[k][1] - D[k][1]) * g];
    for (let k = 0; k < NS; k++) pts[k][0] *= taperY(d, pts[k][1]);
    return { pts, g, hw: hw0 * taperY(d, yShoulder), yt, yb, yShoulder };
  }
  return { L, W, H, r, dA, dB, k0, k1, k2, k3, Hr, deck, boxy, section, ytop, taper, archTop, ra, recTopF, recTopR };
}

// ---------- המעטפת ----------
function stations(S, ds, lod) {
  const L = S.L, list = [];
  const n = lod ? 18 : Math.round(Math.min(90, 30 + L * 5));
  for (let i = 0; i <= n; i++) list.push((i / n) * L);
  const zf = Math.max(0.15, ds.zf * L), zr = Math.max(0.15, ds.zr * L);
  const fr = lod ? [0.02, 0.15, 0.45] : [0.005, 0.02, 0.05, 0.1, 0.18, 0.3, 0.45, 0.65, 0.85];
  for (const u of fr) { list.push(u * zf); list.push(L - u * zr); list.push(u * zf + S.recTopF); list.push(L - u * zr - S.recTopR); }
  if (!lod) {
    for (const k of [S.k0, S.k1, S.k2, S.k3]) if (k > 0.01 && k < L - 0.01) list.push(k, k - 0.04, k + 0.04);
    for (const da of [S.dA, S.dB]) for (const u of [-1, -0.85, -0.6, -0.3, 0, 0.3, 0.6, 0.85, 1]) list.push(da + u * S.ra);
  }
  list.sort((a, b) => a - b);
  const out = [];
  for (const d of list) if (d >= 0 && d <= L && (!out.length || d - out[out.length - 1] > 0.012)) out.push(d);
  if (out[out.length - 1] < L) out.push(L);
  return out;
}

// מסווג פנים במעטפת → לאיזה חלק הן הולכות
function makeClassifier(S, info, opt) {
  const dm = info.d, ds = info.ds, feat = new Set(ds.feat || []);
  const L = S.L;
  const doors = info.doors ? info.doors.map(([x0, x1]) => [L - x1, L - x0]) : null;
  let bPillars = [];
  if (info.kind === 'bus') {
    for (let d = 0.95; d < L - 0.5; d += 1.32) bPillars.push(d);
  } else if (doors && doors.length > 1) bPillars = [(doors[0][0] + doors[1][1]) / 2];
  else if (doors) bPillars = [doors[0][1] + 0.02];
  else if ((ds.doors || 4) >= 4 && info.kind === 'car') bPillars = [S.dA + dm.wb * 0.5];
  else if (info.kind === 'car') bPillars = [Math.min(S.k2 - 0.25, S.dA + dm.wb * 0.62)];
  const busDoors = info.kind === 'bus' ? [[10.55, 11.75], [5.6, 6.8], [1.6, 2.8]].map(([x0, x1]) => [L - x1, L - x0]) : [];
  const belt = dm.belt;
  const livery = info.livery;
  const cut = opt.cabOnly;
  return function cls(dmid, ym, xm, row, g, nrmY, right) {
    if (row < 4 || (row === 4 && nrmY < -0.3)) return { to: 'detail', a: A.under };
    const isTop = g > 0.5;
    // אזור הארגז / כיסוי הארגז בטנדר
    if (!isTop && row >= 14 && dmid > S.k3 + 0.05 && (feat.has('tonneau') || feat.has('oldCargo'))) {
      return { to: 'detail', a: feat.has('oldCargo') ? { c: C.wood, mr: [0, 0.8] } : { c: C.tonneau, mr: [0, 0.7] } };
    }
    if (busDoors.length && right && row >= 5 && row <= 16) {
      for (const [a, b] of busDoors) if (dmid > a && dmid < b && ym > 0.32) {
        if (dmid < a + 0.06 || dmid > b - 0.06 || Math.abs(dmid - (a + b) / 2) < 0.03) return { to: 'detail', a: A.black };
        return { to: 'glass' };
      }
    }
    if (isTop && row >= 11) {
      if (row <= 12) return { to: 'detail', a: A.trim };
      if (row <= 16) {
        // חלונות צד
        const ty = Math.max(0, Math.min(1, (ym - belt) / Math.max(0.1, S.Hr - belt)));
        const aEdge = S.k0 + (S.k1 - S.k0) * ty + 0.06;
        const cEdge = S.boxy || info.kind !== 'car' ? L - 0.16 : S.k2 + (S.k3 - S.k2) * (1 - Math.max(0, Math.min(1, (ym - S.deck) / Math.max(0.1, S.Hr - S.deck)))) - 0.06;
        if (dmid > aEdge && dmid < cEdge && !cut) {
          for (const p of bPillars) if (Math.abs(dmid - p) < (info.kind === 'bus' ? 0.06 : 0.055)) return { to: 'detail', a: A.black };
          return { to: 'glass' };
        }
        if (cut && dmid > aEdge && dmid < L - 0.12) return { to: 'glass' };
        if (livery === 'bus') return { to: 'shell', a: fixed(C.white) };
        return { to: 'shell', a: paint };
      }
      // הגג והשמשות
      if (row >= 17) {
        if (dmid > S.k0 + 0.03 && dmid < S.k1 - 0.015 && row >= 17) return row === 17 ? { to: 'detail', a: A.trim } : { to: 'glass' };
        if (!S.boxy && dmid > S.k2 + 0.02 && dmid < S.k3 - 0.02 && row >= 17) return row === 17 ? { to: 'detail', a: A.trim } : { to: 'glass' };
        if (info.kind === 'bus' && dmid > L - 0.25) return row >= 18 ? { to: 'glass' } : { to: 'shell', a: fixed(C.white) };
        if ((feat.has('pano') || feat.has('glassRoof')) && row >= 19 && dmid > S.k1 + 0.1 && dmid < S.k2 - 0.12) return { to: 'glass' };
        if (feat.has('roofContrast') || feat.has('whiteRoof')) return { to: 'shell', a: fixed(feat.has('whiteRoof') ? '#f1efe6' : '#f1f1ee') };
        if (livery === 'bus' || livery === 'ambulance') return { to: 'shell', a: fixed(C.white) };
        return { to: 'shell', a: paint };
      }
    }
    // הצד התחתון: צבע הרכב + עיטור לפי סוג
    if (livery === 'police' && ym > belt - 0.32 && ym < belt - 0.13 && row >= 5) return { to: 'shell', a: fixed('#1f4fa8') };
    if (livery === 'police' && ym < belt - 0.38 && row >= 5 && row <= 7) return { to: 'shell', a: fixed('#1f4fa8') };
    if (livery === 'ambulance' && ym > belt - 0.3 && ym < belt - 0.1 && row >= 5) return { to: 'shell', a: fixed('#d02a2a') };
    if (livery === 'taxi' && ym > belt - 0.2 && ym < belt - 0.06 && row >= 6) return { to: 'shell', a: fixed(Math.floor(dmid / 0.1) % 2 ? '#15181c' : '#f1f1ee') };
    if (livery === 'fire' && ym > 1.0 && ym < 1.16 && row >= 5) return { to: 'shell', a: fixed('#f1f1ee') };
    if (livery === 'bus' && ym > 0.5 && ym < 0.62 && row >= 5) return { to: 'shell', a: fixed('#f1f1ee') };
    if (feat.has('cladding') && row <= 6 && ym < S.r * 1.6) return { to: 'detail', a: A.black };
    return { to: 'shell', a: paint };
  };
}

// בונה את המעטפת: רשת אינדקסית לנורמלים חלקים, ואז פירוק לחלקים לפי הסיווג
function loft(S, info, B, lod, opt = {}) {
  const ds = info.ds;
  const st = stations(S, ds, lod);
  const R = NS * 2 - 2;
  const nSt = st.length;
  const pos = new Float32Array(nSt * R * 3);
  const secs = [];
  for (let s = 0; s < nSt; s++) {
    const sec = S.section(st[s]);
    secs.push(sec);
    const z = st[s] - S.L / 2;
    for (let j = 0; j < R; j++) {
      const i = j < NS ? j : R - j; // ימין: 0..21, שמאל: 20..1
      const [x, y] = sec.pts[i];
      const sx = j < NS ? x : -x;
      pos.set([sx, y, z], (s * R + j) * 3);
    }
  }
  const idx = [];
  for (let s = 0; s < nSt - 1; s++) for (let j = 0; j < R; j++) {
    const a = s * R + j, b = s * R + ((j + 1) % R), c = (s + 1) * R + j, d = (s + 1) * R + ((j + 1) % R);
    // ימין (j<21): x חיובי — הכיוון כך שהנורמל החוצה
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const nor = g.attributes.normal.array;
  // תיקון: נורמלים בקו האמצע (x=0) — בלי רכיב x
  for (let s = 0; s < nSt; s++) for (const j of [0, NS - 1]) nor[(s * R + j) * 3] = 0;
  const cls = makeClassifier(S, info, opt);
  // הדלת הקדמית (לאנימציה בשיידר): טווח d, ציר בקצה הקדמי
  const fd = frontDoor(S, info);
  const doorOn = info.kind === 'car' && !opt.cabOnly && fd;
  const P = (k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
  const N = (k) => [nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]];
  for (let s = 0; s < nSt - 1; s++) {
    const gS = Math.max(secs[s].g, secs[s + 1].g) > 0.5 && Math.min(secs[s].g, secs[s + 1].g) > 0.25 ? 1 : 0;
    const dmid = (st[s] + st[s + 1]) / 2;
    for (let j = 0; j < R; j++) {
      const right = j < NS - 1;
      const row = right ? j : R - 1 - j; // הפנים בין row ל-row+1
      const ks = [s * R + j, (s + 1) * R + j, s * R + ((j + 1) % R), (s + 1) * R + ((j + 1) % R)];
      const pa = P(ks[0]), pd = P(ks[3]);
      const ym = (pa[1] + pd[1]) / 2, xm = Math.abs((pa[0] + pd[0]) / 2);
      const nn = N(ks[0]);
      const c = cls(dmid, ym, xm, row, gS, nn[1], right);
      const tgt = c.to === 'glass' ? B.glass : c.to === 'detail' ? B.detail : B.shell;
      let a = c.a || {};
      if (doorOn && row >= 4 && row <= 16 && dmid > fd[0] + 0.005 && dmid < fd[1] - 0.005) a = { ...a, g: right ? 2 : 1 };
      for (const k of [ks[0], ks[2], ks[1], ks[2], ks[3], ks[1]]) {
        const p = P(k), n = N(k);
        tgt.vert(p[0], p[1], p[2], n[0], n[1], n[2], a, p[2] * 6, p[1] * 6 + p[0] * 6);
      }
    }
  }
  g.dispose();
  return { st, secs };
}

// הדלת הקדמית: [d0, d1] מהחרטום
export function frontDoor(S, info) {
  const dm = info.d, ds = info.ds;
  if (!dm) return null;
  if (info.doors) return [S.L - info.doors[0][1], S.L - info.doors[0][0]];
  const d0 = S.k0 + (S.k1 - S.k0) * 0.55;
  return [d0, (ds.doors || 4) >= 4 ? S.dA + dm.wb * 0.5 : S.dA + dm.wb * 0.62];
}

// ---------- משטחים לפרטים ----------
export function surf(S) {
  // x של הצד בגובה y בתחנה d (מהחתך)
  function sideX(d, y, rows = [4, 17]) {
    const sec = S.section(Math.max(0, Math.min(S.L, d)));
    const p = sec.pts;
    let best = 0;
    for (let k = rows[0]; k < rows[1]; k++) {
      const [x0, y0] = p[k], [x1, y1] = p[k + 1];
      if ((y >= y0 && y <= y1) || (y >= y1 && y <= y0)) {
        const t = Math.abs(y1 - y0) < 1e-6 ? 0 : (y - y0) / (y1 - y0);
        best = Math.max(best, x0 + (x1 - x0) * t);
      }
    }
    return best;
  }
  // החזית: ה-d הקטן ביותר שבו הצד מגיע ל-x
  // סריקה גסה מהקצה פנימה ואז חיפוש בינארי (הקשתות שוברות מונוטוניות — לכן לא חיפוש בינארי על כל האורך)
  function frontD(x, y) {
    const end = Math.min(S.L * 0.5, S.dA + 0.2);
    let lo = 0, hi = -1;
    for (let d = 0; d <= end; d += 0.02) { if (sideX(d, y, [0, 21]) >= x) { hi = d; lo = Math.max(0, d - 0.02); break; } }
    if (hi < 0) return null;
    for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (sideX(m, y, [0, 21]) >= x) hi = m; else lo = m; }
    return hi;
  }
  function rearD(x, y) {
    const end = Math.max(S.L * 0.5, S.dB - 0.2);
    let lo = -1, hi = S.L;
    for (let d = S.L; d >= end; d -= 0.02) { if (sideX(d, y, [0, 21]) >= x) { lo = d; hi = Math.min(S.L, d + 0.02); break; } }
    if (lo < 0) return null;
    for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (sideX(m, y, [0, 21]) >= x) lo = m; else hi = m; }
    return lo;
  }
  function topY(d, x) {
    const p = S.section(d).pts;
    for (let k = 21; k > 10; k--) {
      const [x0, y0] = p[k], [x1, y1] = p[k - 1];
      if (x >= x0 && x <= x1) { const t = (x - x0) / Math.max(1e-6, x1 - x0); return y0 + (y1 - y0) * t; }
    }
    return p[11][1];
  }
  const z = (d) => d - S.L / 2;
  // נקודה ונורמל על החזית/האחור/הצד/הגג
  const F = (x, y) => { const d = frontD(Math.abs(x), y); return d == null ? null : [x, y, z(d)]; };
  const Rr = (x, y) => { const d = rearD(Math.abs(x), y); return d == null ? null : [x, y, z(d)]; };
  const Sd = (d, y, side = 1) => [side * sideX(d, y), y, z(d)];
  const Tp = (d, x) => [x, topY(d, Math.abs(x)), z(d)];
  return { sideX, frontD, rearD, topY, F, R: Rr, S: Sd, T: Tp };
}

// משטח "מודבק" על פני הרכב: רשת u×v של נקודות f(u,v), מוזזת החוצה לאורך הנורמל
// uvf(u,v) → [s,t] — קואורדינטות טקסטורה (ללוחית); בלי — 0,0
function decal(B, f, nu, nv, off, a, flip = false, uvf = null) {
  const grid = [];
  for (let i = 0; i <= nu; i++) {
    const row = [];
    for (let j = 0; j <= nv; j++) { const p = f(i / nu, j / nv); if (!p) return; row.push(p); }
    grid.push(row);
  }
  const nrm = (i, j) => {
    const p = grid[i][j];
    const pu = grid[Math.min(nu, i + 1)][j], pu0 = grid[Math.max(0, i - 1)][j];
    const pv = grid[i][Math.min(nv, j + 1)], pv0 = grid[i][Math.max(0, j - 1)];
    const ux = pu[0] - pu0[0], uy = pu[1] - pu0[1], uz = pu[2] - pu0[2];
    const vx = pv[0] - pv0[0], vy = pv[1] - pv0[1], vz = pv[2] - pv0[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    const sg = flip ? -1 : 1;
    return [sg * nx / l, sg * ny / l, sg * nz / l, p];
  };
  const V = [];
  for (let i = 0; i <= nu; i++) { const r = []; for (let j = 0; j <= nv; j++) { const [nx, ny, nz, p] = nrm(i, j); const t = uvf ? uvf(i / nu, j / nv) : [0, 0]; r.push([p[0] + nx * off, p[1] + ny * off, p[2] + nz * off, nx, ny, nz, t[0], t[1]]); } V.push(r); }
  const put = (q) => B.vert(q[0], q[1], q[2], q[3], q[4], q[5], a, q[6], q[7]);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const p00 = V[i][j], p10 = V[i + 1][j], p01 = V[i][j + 1], p11 = V[i + 1][j + 1];
    if (!flip) { put(p00); put(p10); put(p11); put(p00); put(p11); put(p01); } else { put(p00); put(p11); put(p10); put(p00); put(p01); put(p11); }
  }
}

// דיסקה עגולה בכיוון נורמל (פנס עגול, לוגו)
function disc(B, p, n, r, a, seg = 14) {
  const m = new THREE.Matrix4().lookAt(new THREE.Vector3(0, 0, 0), new THREE.Vector3(n[0], n[1], n[2]), Math.abs(n[1]) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0));
  m.setPosition(p[0], p[1], p[2]);
  // lookAt מכוון את ‎-Z אל היעד; המעגל פונה ל-+Z → הופכים
  m.multiply(new THREE.Matrix4().makeRotationY(Math.PI));
  B.addGeom(new THREE.CircleGeometry(r, seg), m, a);
}

function nrmAt(fn, u, v, h = 0.01) {
  const p = fn(u, v), pu = fn(u + h, v), pv = fn(u, v + h);
  const ux = pu[0] - p[0], uy = pu[1] - p[1], uz = pu[2] - p[2];
  const vx = pv[0] - p[0], vy = pv[1] - p[1], vz = pv[2] - p[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

// ---------- הפרטים ----------
// קבוצות האור: 0 פנסים ראשיים · 1 זנב/בלם · 2 רוורס · 3 איתות שמאל · 4 איתות ימין · 5 צופר אדום · 6 צופר כחול · 7 עזר (שלט, תצוגה, ענבר)
// 8/9 — לא אורות: הלוחית הקדמית/האחורית (טקסטורה מהאטלס; האחורית מוארת קלות כשהפנסים דולקים)
export const LG = { head: 0, tail: 1, rev: 2, indL: 3, indR: 4, sirA: 5, sirB: 6, aux: 7, plateF: 8, plateR: 9 };
export const LIGHT_COLORS = ['#fff4e0', '#ff1a12', '#f4f4ff', '#ffa020', '#ffa020', '#ff1010', '#1a50ff', '#ffb020'];

function details(S, info, B, glows, sf) {
  const dm = info.d, ds = info.ds, feat = new Set(ds.feat || []), kind = info.kind, L = S.L, W = S.W;
  const Fr = sf.F, Rr = sf.R, SD = sf.S, T = sf.T;
  const F = (x, y) => Fr(x, y) || Fr(x * 0.5, y) || [x, y, -L / 2];
  const R = (x, y) => Rr(x, y) || Rr(x * 0.5, y) || [x, y, L / 2];
  const lensH = { c: C.headLens, mr: [0.2, 0.08], g: LG.head };
  const lensT = { c: C.tailLens, mr: [0.1, 0.15], g: LG.tail };
  const nose = dm.nose, belt = dm.belt, gc = dm.gc;
  const big = kind !== 'car';
  // ---- חזית: גריל ופתחי אוויר ----
  const yG0 = gc + Math.max(0.12, (nose - gc) * 0.32), yG1 = nose - Math.max(0.05, (nose - gc) * 0.1);
  const front = (x0, x1, y0, y1, off, a, nu = 10, nv = 4, tgt = B.detail) => decal(tgt, (u, v) => Fr(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v), nu, nv, off, a, true);
  const rear = (x0, x1, y0, y1, off, a, nu = 10, nv = 4, tgt = B.detail) => decal(tgt, (u, v) => Rr(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v), nu, nv, off, a);
  // לוחיות: ברשת הפנסים עם UV של האטלס. מלפנים הצופה רואה את ‎+x מימינו → s הפוך (אחרת הטקסט במראה); מאחור — ישר
  const plateA = (g) => ({ c: [1, 1, 1], mr: [0, 0.38], g });
  // הלוחית כמעט שטוחה (לוחית אמיתית לא מתעקמת עם הפגוש): z נמשך אל ה-z שבמרכז — הקצוות רק בולטים קדימה/אחורה, לא נכנסים לגוף
  const flatPl = (fn, x0, x1, y0, y1) => {
    const ym = (y0 + y1) / 2, c = fn((x0 + x1) / 2, ym);
    return (u, v) => { const p = fn(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v); if (!p || !c) return p; const pc = fn((x0 + x1) / 2, y0 + (y1 - y0) * v) || c; return [p[0], p[1], pc[2] + (p[2] - pc[2]) * 0.3]; };
  };
  const plateFront = (x0, x1, y0, y1) => decal(B.lights, flatPl(Fr, x0, x1, y0, y1), 4, 1, 0.014, plateA(LG.plateF), true, (u, v) => [1 - u, v]);
  const plateRear = (x0, x1, y0, y1) => decal(B.lights, flatPl(Rr, x0, x1, y0, y1), 4, 1, 0.014, plateA(LG.plateR), false, (u, v) => [u, v]);
  const wAt = (y) => { let m = 0; for (let d = 0.02; d < S.dA - S.ra * 0.8; d += 0.04) m = Math.max(m, sf.sideX(d, y, [0, 21])); return m; };
  const flare = (p, n, size, g, col) => glows.push({ p, n, size, g, col });
  const headAt = [];
  const sup = feat.has('superFront');
  // משטח מודבק שהנורמל שלו פונה לכיוון want (מחליט לבד על הכיוון)
  const stick = (f, nu, nv, off, a, want, tgt = B.detail) => {
    const p0 = f(0.5, 0.5), pu = f(0.52, 0.5), pv = f(0.5, 0.52);
    if (!p0 || !pu || !pv) return;
    const ux = pu[0] - p0[0], uy = pu[1] - p0[1], uz = pu[2] - p0[2], vx = pv[0] - p0[0], vy = pv[1] - p0[1], vz = pv[2] - p0[2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    decal(tgt, f, nu, nv, off, a, n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0);
  };
  // רוחב מכסה המנוע (המשטח העליון) בתחנה d
  const topHW = (d) => S.section(Math.max(0.01, d)).pts[16][0];
  // ---- חזית של מכונית־על: פנסים דקים על המכסה בפינות, פתחי אוויר גדולים, שפתון (splitter), פתחי מכסה ----
  function superFront() {
    const k0 = S.k0;
    const dF = k0 * 0.14, dL = k0 * 0.17, slant = k0 * 0.12;
    const comet = feat.has('lightLine');
    const lampD = (u, v, e = 0) => dF - e + (dL + 2 * e) * v + slant * (1 - u);
    const lampX = (d, u, sx, e = 0) => { const hw = topHW(d); return sx * (hw * (comet ? 0.5 : 0.56) - e + (hw * 0.95 - hw * (comet ? 0.5 : 0.56) + 2 * e) * u); };
    const lamp = (sx, e) => (u, v) => { const d = lampD(u, v, e); return T(d, lampX(d, u, sx, e)); };
    for (const sx of [-1, 1]) {
      stick(lamp(sx, 0.012), 6, 2, 0.004, { c: lin('#2a2e33'), mr: [0.7, 0.3] }, [0, 1, 0]);
      stick(lamp(sx, 0), 6, 2, 0.009, lensH, [0, 1, 0], B.lights);
      // פס אור יום (DRL) לאורך הקצה הקדמי, ופס איתות בקצה החיצוני
      stick((u, v) => { const uu = 0.04 + u * 0.78, d = lampD(uu, 0.04 + v * 0.16); return T(d, lampX(d, uu, sx)); }, 5, 1, 0.012, { c: lin('#ffffff'), mr: [0, 0.2], g: LG.head }, [0, 1, 0], B.lights);
      stick((u, v) => { const uu = 0.84 + u * 0.16, d = lampD(uu, v); return T(d, lampX(d, uu, sx)); }, 1, 1, 0.012, { c: C.amber, mr: [0, 0.2], g: sx < 0 ? LG.indL : LG.indR }, [0, 1, 0], B.lights);
      const d = lampD(0.55, 0.5), p = T(d, lampX(d, 0.55, sx));
      const n0 = nrmAt((u, v) => T(d + (v - 0.5) * 0.04, lampX(d, 0.55, sx) + (u - 0.5) * 0.04), 0.5, 0.5);
      const n = n0[1] < 0 ? [-n0[0], -n0[1], -n0[2]] : n0;
      headAt.push([[p[0] + n[0] * 0.03, p[1] + n[1] * 0.03, p[2] + n[2] * 0.03 - 0.02], [0, 0.25, -1]]);
    }
    // "שביט": פס אור רציף בין הפנסים
    if (comet) stick((u, v) => { const x = (u - 0.5) * 2 * topHW(dF + slant) * 0.46, d = dF + slant + dL * 0.15 + v * 0.025; return T(d, x); }, 10, 1, 0.009, lensH, [0, 1, 0], B.lights);
    // פתחי אוויר בפגוש: שני צדדיים גדולים + מרכזי, עם צלעות
    const yb0 = S.section(Math.min(dm.of * 0.35, 0.25)).yb;
    const iy0 = yb0 + 0.035, iy1 = nose - Math.max(0.05, (nose - gc) * 0.2);
    const wI = Math.min(wAt(iy0), wAt(iy1)) * 0.9;
    const xa = W * 0.17;
    if (iy1 > iy0 + 0.05) {
      for (const sx of [-1, 1]) {
        const x0 = sx < 0 ? -wI : xa, x1 = sx < 0 ? -xa : wI;
        front(x0 - 0.015, x1 + 0.015, iy0 - 0.012, iy1 + 0.012, 0.005, A.trim, 6, 3);
        front(x0, x1, iy0, iy1, 0.009, { c: lin('#08090a'), mr: [0.2, 0.6] }, 6, 3);
        for (const t of [0.35, 0.68]) { const y = iy0 + (iy1 - iy0) * t; front(x0 + 0.01, x1 - 0.01, y - 0.007, y + 0.007, 0.014, A.trim, 6, 1); }
      }
      const cy1 = iy0 + (iy1 - iy0) * (comet ? 0.55 : 0.75);
      front(-xa + 0.05, xa - 0.05, iy0, cy1, 0.009, { c: lin('#08090a'), mr: [0.2, 0.6] }, 6, 2);
      front(-xa + 0.03, xa - 0.03, cy1, cy1 + 0.014, 0.012, A.trim, 6, 1);
    }
    // שפתון קדמי (splitter): משטח אופקי בולט + השפה שלו
    const sy = yb0 + 0.01, xs = Math.min(wAt(sy + 0.04) * 0.96, W * 0.47);
    const zAt = (x) => { const p = Fr(x, sy + 0.04) || Fr(x * 0.7, sy + 0.04); return p ? p[2] : -L / 2; };
    stick((u, v) => { const x = (u - 0.5) * 2 * xs; return [x, sy, zAt(x) - 0.07 + v * 0.3]; }, 12, 1, 0, A.black, [0, 1, 0]);
    stick((u, v) => { const x = (u - 0.5) * 2 * xs; return [x, sy - 0.03 + v * 0.03, zAt(x) - 0.07]; }, 12, 1, 0, A.black, [0, 0, -1]);
    // פתחי מכסה המנוע
    // פתחי מכסה: חריצים ארוכים לאורך הרכב (לא "עיניים")
    const vents = comet ? [[0.62, 0.9, 0.3, 0.34], [0.62, 0.9, 0.4, 0.44]] : [[0.5, 0.88, 0.16, 0.2], [0.5, 0.88, 0.25, 0.29], [0.5, 0.88, 0.34, 0.38]];
    for (const [a0, a1, b0, b1] of vents) for (const sx of [-1, 1]) {
      const f = (u, v) => { const d = k0 * (a0 + (a1 - a0) * v), hw = topHW(d); return T(d, sx * hw * (b0 + (b1 - b0) * u)); };
      stick(f, 1, 4, 0.004, { c: lin('#0a0b0c'), mr: [0.1, 0.7] }, [0, 1, 0]);
    }
  }
  if (sup) superFront();
  else {
    const gw = W * 0.5 * ({ wide: 0.62, big: 0.5, slit: 0.55, oval: 0.3, ribs: 0.62, intakes: 0.42, none: 0.4 }[ds.gr] || 0.5);
    if (ds.gr !== 'none') {
      const fr = { wide: [0.58, 0.86], big: [0.45, 0.88], slit: [0.74, 0.88], oval: [0.63, 0.86], ribs: [0.45, 0.88], intakes: [0.56, 0.8] }[ds.gr] || [0.55, 0.85];
      const gy0 = gc + (nose - gc) * fr[0], gy1 = gc + (nose - gc) * fr[1];
      if (gy1 > gy0 + 0.04) {
        front(-gw, gw, gy0, gy1, 0.01, A.grille);
        if (ds.gr === 'ribs' || ds.gr === 'big' || ds.gr === 'wide') {
          const n = ds.gr === 'ribs' ? 5 : 3;
          for (let k = 0; k <= n; k++) { const y = gy0 + (gy1 - gy0) * (k / n); front(-gw, gw, y - 0.008, y + 0.008, 0.015, ds.gr === 'ribs' || feat.has('chromeBumpers') ? A.chrome : A.silver, 6, 1); }
        }
        front(-gw - 0.02, gw + 0.02, gy1, gy1 + 0.018, 0.013, A.chrome, 10, 1);
      }
    }
    // פתח תחתון בפגוש + שפה
    const yI0 = gc + (nose - gc) * 0.1, yI1 = gc + (nose - gc) * 0.36;
    if (yI1 > yI0 + 0.03) front(-W * 0.36, W * 0.36, yI0, yI1, 0.005, A.grille, 8, 2);
    if (ds.gr === 'intakes') { front(-W * 0.46, -W * 0.3, yI0 + 0.02, yG1 - 0.04, 0.006, A.grille, 2, 2); front(W * 0.3, W * 0.46, yI0 + 0.02, yG1 - 0.04, 0.006, A.grille, 2, 2); }
    // לוחית קדמית
    const plW = big ? 0.52 : 0.52, plH = 0.11;
    if (kind !== 'boat') {
      const py = gc + (nose - gc) * 0.4;
      front(-plW / 2 - 0.012, plW / 2 + 0.012, py - 0.01, py + plH + 0.01, 0.008, A.trim, 2, 1);
      plateFront(-plW / 2, plW / 2, py, py + plH);
    }
    // ---- פנסים ראשיים ----
    const hy1 = nose - (big ? 0.12 : 0.035), hy0 = Math.max(gc + 0.18, hy1 - (big ? 0.43 : Math.max(0.07, (nose - gc) * 0.32)));
    // הרוחב הזמין בחזית בגובה הפנסים (לפני הקשת)
    const wH = Math.min(wAt(hy0), wAt(hy1));
    const hx1 = Math.min(W * 0.5 * 0.93, wH * 0.94), hx0 = Math.min(W * 0.5 * (ds.hl === 'round' ? 0.62 : 0.5), hx1 - 0.14);
    if (ds.hl === 'round' || ds.hl === 'quad') {
      const rr = Math.min(0.1, (hy1 - hy0) * 0.6) * (big ? 1.25 : 1);
      const cy = (hy0 + hy1) / 2;
      const xs = ds.hl === 'quad' ? [W * 0.5 * 0.58, W * 0.5 * 0.82] : [W * 0.5 * 0.72];
      for (const sx of [-1, 1]) for (const x of xs) {
        const fn = (u, v) => F(sx * (x + (u - 0.5) * 0.02), cy + (v - 0.5) * 0.02);
        const p = F(sx * x, cy), n0 = nrmAt(fn, 0.5, 0.5), n = n0[2] > 0 ? [-n0[0], -n0[1], -n0[2]] : n0; // תמיד קדימה (‎-z)
        const pp = [p[0] + n[0] * 0.022, p[1] + n[1] * 0.022, p[2] + n[2] * 0.022];
        disc(B.detail, [p[0] + n[0] * 0.016, p[1] + n[1] * 0.016, p[2] + n[2] * 0.016], n, rr * 1.18, A.chrome, 16);
        disc(B.lights, pp, n, rr, lensH, 16);
        headAt.push([pp, n]);
      }
    } else {
      const shape = ds.hl;
      const y0 = shape === 'slim' || shape === 'split' ? hy1 - Math.max(0.06, (hy1 - hy0) * 0.45) : hy0, y1 = hy1;
      for (const sx of [-1, 1]) {
        const a0 = sx < 0 ? -hx1 : hx0, a1 = sx < 0 ? -hx0 : hx1;
        front(a0 - 0.01, a1 + 0.01, y0 - 0.012, y1 + 0.012, 0.006, A.trim, 4, 2);
        front(a0, a1, y0, y1, 0.011, lensH, 5, 2, B.lights);
        // "עדשות" פנימיות כהות
        const m = (a0 + a1) / 2;
        front(m - 0.035, m + 0.035, y0 + (y1 - y0) * 0.2, y1 - (y1 - y0) * 0.2, 0.014, { c: lin('#2a2f35'), mr: [0.5, 0.2] }, 1, 1);
        const p = F(m, (y0 + y1) / 2);
        headAt.push([[p[0], p[1], p[2] - 0.03], [0, 0, -1]]);
        // איתות בקצה
        front(sx < 0 ? -hx1 : hx1 - 0.07, sx < 0 ? -hx1 + 0.07 : hx1, y0, y0 + Math.max(0.025, (y1 - y0) * 0.35), 0.0125, { c: C.amber, mr: [0, 0.2], g: sx < 0 ? LG.indL : LG.indR }, 1, 1, B.lights);
      }
      if (feat.has('lightLine')) front(-hx0, hx0, y1 - 0.02, y1, 0.011, lensH, 6, 1, B.lights);
    }
  }
  for (const [p, n] of headAt) flare(p, n, big ? 0.6 : 0.45, LG.head, LIGHT_COLORS[0]);
  if (!info.cabOnly) {
  // ---- פנסי זנב ----
  const ty1 = big ? gc + 1.05 : Math.min(S.deck, dm.tail) - 0.04, ty0 = ty1 - (ds.tl === 'line' ? 0.07 : ds.tl === 'vert' ? Math.min(big ? 0.55 : 0.3, ty1 - gc - 0.3) : 0.12);
  const wR = (y) => { let m = 0; for (let d = S.L - 0.02; d > S.dB + S.ra * 0.8; d -= 0.04) m = Math.max(m, sf.sideX(d, y, [0, 21])); return m; };
  const wT = Math.min(wR(ty0), wR(ty1));
  const tx1 = Math.min(W * 0.5 * 0.94, wT * 0.95), tx0 = Math.min(W * 0.5 * (ds.tl === 'vert' ? 0.74 : 0.55), tx1 - 0.12);
  const tailAt = [];
  if (ds.tl === 'round') {
    for (const sx of [-1, 1]) {
      const x = W * 0.5 * 0.78, cy = ty0 + 0.04;
      const fn = (u, v) => R(sx * (x + (u - 0.5) * 0.02), cy + (v - 0.5) * 0.02);
      const p = R(sx * x, cy), n1 = nrmAt(fn, 0.5, 0.5), n = n1[2] < 0 ? [-n1[0], -n1[1], -n1[2]] : n1; // תמיד אחורה (+z)
      disc(B.lights, [p[0] + n[0] * 0.012, p[1] + n[1] * 0.012, p[2] + n[2] * 0.012], n, 0.065, lensT, 14);
      tailAt.push([[p[0], p[1], p[2] + 0.03], [0, 0, 1]]);
    }
  } else {
    for (const sx of [-1, 1]) {
      const a0 = sx < 0 ? -tx1 : tx0, a1 = sx < 0 ? -tx0 : tx1;
      rear(a0 - 0.012, a1 + 0.012, ty0 - 0.012, ty1 + 0.012, 0.006, A.trim, 4, 2);
      rear(a0, a1, ty0, ty1, 0.011, lensT, 5, 2, B.lights);
      // רוורס ואיתות בתוך הפנס
      const m = (a0 + a1) / 2, w2 = Math.min(0.05, (a1 - a0) * 0.22);
      rear(m - w2, m + w2, ty0 + 0.005, ty0 + Math.max(0.025, (ty1 - ty0) * 0.35), 0.0125, { c: C.revLens, mr: [0, 0.2], g: LG.rev }, 1, 1, B.lights);
      const ix = sx < 0 ? a0 + 0.01 : a1 - 0.05;
      rear(ix, ix + 0.04, ty1 - Math.max(0.025, (ty1 - ty0) * 0.3), ty1 - 0.004, 0.0125, { c: C.amber, mr: [0, 0.2], g: sx < 0 ? LG.indL : LG.indR }, 1, 1, B.lights);
      const p = R(m, (ty0 + ty1) / 2);
      tailAt.push([[p[0], p[1], p[2] + 0.03], [0, 0, 1]]);
    }
    if (ds.tl === 'line') rear(-tx0, tx0, ty1 - 0.03, ty1 - 0.005, 0.011, lensT, 6, 1, B.lights);
  }
  for (const [p, n] of tailAt) flare(p, n, 0.3, LG.tail, LIGHT_COLORS[1]);
  // לוחית אחורית + פגוש תחתון
  const rpy = Math.min(ty0 - 0.14, gc + (Math.min(S.deck, dm.tail) - gc) * 0.45);
  rear(-0.272, 0.272, rpy - 0.01, rpy + 0.12, 0.008, A.trim, 2, 1);
  plateRear(-0.26, 0.26, rpy, rpy + 0.11);
  rear(-W * 0.42, W * 0.42, gc + (dm.tail - gc) * 0.14, gc + (dm.tail - gc) * 0.14 + 0.09, 0.008, A.trim, 10, 1);
  // מפזר אוויר אחורי (diffuser) עם צלעות — מכוניות־על
  if (feat.has('diffuser')) {
    const dy0 = gc + 0.02, dy1 = gc + Math.min(0.2, (dm.tail - gc) * 0.3);
    rear(-W * 0.4, W * 0.4, dy0, dy1, 0.009, { c: lin('#08090a'), mr: [0.2, 0.6] }, 10, 2);
    for (const fx of [-0.3, -0.15, 0.15, 0.3]) { const p = R(fx * W, (dy0 + dy1) / 2); B.detail.box(fx * W, (dy0 + dy1) / 2 - 0.01, p[2] - 0.1, 0.014, dy1 - dy0, 0.28, A.trim); }
  }
  // פליטה
  if (!info.ev) {
    // הפליטה יוצאת מהפגוש/המפזר — לא מתחת לתחתית המורמת של הזנב
    const ey = Math.max(gc + 0.11, S.section(L - 0.08).yb + 0.075);
    const xs = feat.has('centerExhaust') ? [-0.09, -0.03, 0.03, 0.09] : feat.has('quad') ? [-W * 0.38, -W * 0.3, W * 0.3, W * 0.38] : [-W * 0.3];
    for (const x of xs) {
      const p = R(x, ey + 0.05);
      B.detail.cyl(x, ey, p[2] - 0.02, 0.035, 0.035, 0.12, 'z', A.chrome, 10, true);
      B.detail.cyl(x, ey, p[2] - 0.03, 0.026, 0.026, 0.1, 'z', A.black, 8, false);
      (glows.ex || (glows.ex = [])).push([x, ey, p[2] + 0.03, xs.length > 2 ? 0.75 : 1]);
    }
  }
  }
  // ---- צד: מראות, פסי דלתות, ידיות, סף ----
  if (kind !== 'bus') {
    const md = S.k0 + (S.k1 - S.k0) * 0.25;
    for (const sx of [-1, 1]) {
      const p = SD(md, belt + 0.06, sx);
      const mw = big ? 0.12 : 0.17, mh = big ? 0.28 : 0.11;
      B.shell.rbox(p[0] + sx * (mw / 2 + 0.03), p[1] + mh / 2 + 0.02, p[2] + 0.04, mw, mh, 0.08, 0.035, paint, 2);
      B.detail.box(p[0] + sx * 0.03, p[1] + 0.02, p[2] + 0.05, 0.06, 0.04, 0.05, A.black);
      B.detail.box(p[0] + sx * (mw / 2 + 0.03), p[1] + mh / 2 + 0.02, p[2] + 0.081, mw * 0.85, mh * 0.8, 0.004, { c: lin('#7d8b96'), mr: [1, 0.05] });
    }
  } else {
    for (const sx of [-1, 1]) {
      const p = F(sx * W * 0.47, 2.3);
      B.detail.box(p[0] + sx * 0.18, 2.35, p[2] - 0.1, 0.36, 0.04, 0.04, A.black);
      B.detail.rbox(p[0] + sx * 0.38, 2.05, p[2] - 0.12, 0.08, 0.4, 0.14, 0.03, A.black, 2);
    }
  }
  // פסי דלתות (קווים כהים דקים על הצד) וידיות
  if (kind === 'car') {
    let doorEdges = [];
    if (info.doors) for (const [x0, x1] of info.doors) doorEdges.push(L - x1, L - x0);
    else if ((ds.doors || 4) >= 4) doorEdges = [S.k0 + (S.k1 - S.k0) * 0.55, S.dA + dm.wb * 0.5, S.dB - S.r * 1.15];
    else doorEdges = [S.k0 + (S.k1 - S.k0) * 0.55, S.dA + dm.wb * 0.62];
    const y0 = gc + 0.2, y1 = belt - 0.015;
    for (const sx of [-1, 1]) {
      for (const d of doorEdges) {
        if (d <= S.dA + S.ra * 0.9 && d >= S.dA - S.ra) continue;
        decal(B.detail, (u, v) => SD(d + (u - 0.5) * 0.008, y0 + (y1 - y0) * v, sx), 1, 5, 0.003, A.black, sx > 0);
      }
      for (let k = 0; k + 1 < doorEdges.length; k++) {
        const d = doorEdges[k + 1] - 0.18;
        if (d < doorEdges[k]) continue;
        decal(B.detail, (u, v) => SD(d + (u - 0.5) * 0.12, belt - 0.11 + (v - 0.5) * 0.025, sx), 2, 1, 0.008, feat.has('chromeLine') || feat.has('chromeBumpers') ? A.chrome : A.trim, sx > 0);
      }
      // פס כרום בקו החלונות
      if (feat.has('chromeLine')) decal(B.detail, (u, v) => SD(S.k0 + 0.6 + (S.k3 - S.k0 - 0.8) * u, belt - 0.01 + v * 0.012, sx), 8, 1, 0.004, A.chrome, sx > 0);
      // סף כהה
      decal(B.detail, (u, v) => SD(S.dA + S.ra + 0.02 + (S.dB - S.dA - 2 * S.ra - 0.04) * u, gc + 0.05 + v * 0.07, sx), 4, 1, 0.006, A.trim, sx > 0);
      if (feat.has('sideIntake')) decal(B.detail, (u, v) => SD(S.dB - S.ra - 0.55 + 0.42 * u, gc + 0.3 + v * 0.22, sx), 2, 2, 0.006, A.grille, sx > 0);
    }
  }
  // תוחמי קשתות: לוח כהה פנימי
  for (const da of [S.dA, S.dB]) for (const sx of [-1, 1]) {
    const x = sx * (W / 2 - info.tw - 0.06);
    // לא לבלוט מעל מכסה המנוע/הכנף: הנמוך ביותר של המשטח העליון לאורך הקשת (בצד הקשת)
    let top = Math.min(S.r * 2 + 0.04, S.ytop(da) - 0.08);
    for (let q = -1; q <= 1; q += 0.25) top = Math.min(top, sf.topY(Math.max(0.01, Math.min(L - 0.01, da + q * S.ra)), Math.abs(x) + 0.02) - 0.05);
    const bot = S.r * 0.35;
    if (top > bot + 0.1) B.detail.box(x, (top + bot) / 2, da - L / 2, 0.02, top - bot, S.ra * 2, A.under);
  }
  // ---- גג ----
  if (feat.has('rails')) for (const sx of [-1, 1]) {
    const x = sx * (S.section((S.k1 + S.k2) / 2).pts[19][0] - 0.03);
    const y = S.Hr + 0.03;
    B.detail.box(x, y + 0.03, (S.k1 + S.k2) / 2 - L / 2, 0.04, 0.035, dm.roof * 0.9, A.silver);
    for (const u of [0.08, 0.92]) B.detail.box(x, y + 0.005, S.k1 + dm.roof * u - L / 2, 0.035, 0.05, 0.08, A.black);
  }
  if (feat.has('fin')) B.detail.rbox(0, S.ytop(S.k2 - 0.2) + 0.035, S.k2 - 0.2 - L / 2, 0.04, 0.06, 0.16, 0.02, A.black, 2);
  if (feat.has('spoiler')) {
    const d = L - 0.12, y = S.ytop(d) + 0.01;
    decal(B.shell, (u, v) => [(u - 0.5) * W * 0.82, y + 0.035 + 0.01 * Math.sin(Math.PI * u), d - L / 2 - 0.02 + v * 0.1], 6, 1, 0, paint, true);
  }
  if (feat.has('wing')) {
    const d = L - 0.3, y = S.ytop(d) + 0.22;
    B.detail.box(0, y, d - L / 2, W * 0.86, 0.025, 0.26, A.black, 0, -0.12);
    for (const sx of [-0.32, 0.32]) B.detail.box(sx, y - 0.11, d - L / 2 + 0.04, 0.03, 0.22, 0.1, A.black);
  }
  if (feat.has('pushguard')) {
    const p = F(0, gc + 0.35);
    B.detail.box(0, gc + 0.33, p[2] - 0.08, W * 0.5, 0.05, 0.05, A.black);
    B.detail.box(0, gc + 0.55, p[2] - 0.08, W * 0.5, 0.05, 0.05, A.black);
    for (const sx of [-1, 1]) B.detail.box(sx * W * 0.22, gc + 0.45, p[2] - 0.07, 0.05, 0.34, 0.05, A.black);
  }
  if (feat.has('chromeBumpers')) {
    const pf = F(0, gc + 0.3), pr = R(0, gc + 0.35);
    B.detail.rbox(0, gc + 0.3, pf[2] - 0.04, W * 0.98, 0.14, 0.12, 0.05, A.chrome, 2);
    B.detail.rbox(0, gc + 0.35, pr[2] + 0.04, W * 0.98, 0.14, 0.12, 0.05, A.chrome, 2);
  }
  if (feat.has('spare')) {
    const p = R(0, belt - 0.1);
    const m = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, belt - 0.05, p[2] + 0.14);
    B.detail.addGeom(new THREE.CylinderGeometry(S.r, S.r, 0.24, 18), m, A.rubber);
    B.detail.cyl(0, belt - 0.05, p[2] + 0.27, S.r * 0.6, S.r * 0.6, 0.02, 'z', A.steel, 14);
  }
  if (feat.has('taxiSign')) {
    const d = (S.k1 + S.k2) / 2, y = S.ytop(d) + 0.02;
    B.detail.box(0, y + 0.02, d - L / 2, 0.5, 0.04, 0.2, A.black);
    B.lights.rbox(0, y + 0.11, d - L / 2, 0.42, 0.14, 0.16, 0.04, { c: C.sign, mr: [0, 0.3], g: LG.aux }, 2);
    glows.push({ p: [0, y + 0.11, d - L / 2], n: [0, 1, 0], size: 0.45, g: LG.aux, col: '#ffd040', omni: true });
  }
  if (feat.has('beacon') || feat.has('beaconAmber')) {
    const amber = feat.has('beaconAmber');
    const d = kind === 'car' && info.id !== 'ambulance' ? S.k1 + 0.22 : Math.max(S.k1 + 0.15, 0.4);
    const y = S.ytop(d) + 0.015;
    const bw = Math.min(W * 0.72, 1.3);
    B.detail.box(0, y + 0.02, d - L / 2, bw + 0.04, 0.04, 0.24, A.black);
    for (const sx of [-1, 1]) {
      const g = amber ? LG.aux : sx < 0 ? LG.sirA : LG.sirB;
      const col = amber ? C.amber : sx < 0 ? C.sirenR : C.sirenB;
      B.lights.rbox(sx * bw * 0.25, y + 0.09, d - L / 2, bw * 0.46, 0.1, 0.2, 0.04, { c: col, mr: [0, 0.1], g }, 2);
      glows.push({ p: [sx * bw * 0.25, y + 0.1, d - L / 2], n: [0, 1, 0], size: 0.55, g, col: amber ? '#ffa020' : LIGHT_COLORS[g], omni: true });
    }
    if (info.id === 'ambulance') for (const sx of [-1, 1]) {
      const g = sx < 0 ? LG.sirA : LG.sirB;
      B.lights.box(sx * (W / 2 - 0.12), S.Hr - 0.05, L / 2 - 0.05, 0.12, 0.08, 0.04, { c: sx < 0 ? C.sirenR : C.sirenB, mr: [0, 0.1], g });
      glows.push({ p: [sx * (W / 2 - 0.12), S.Hr - 0.05, L / 2 - 0.02], n: [0, 0, 1], size: 0.7, g, col: LIGHT_COLORS[g] });
    }
  }
  if (feat.has('destination')) {
    const p = F(0, S.Hr - 0.25);
    B.lights.box(0, S.Hr - 0.22, p[2] + 0.03, W * 0.7, 0.2, 0.02, { c: lin('#1a1405'), mr: [0, 0.3], g: LG.aux });
  }
  if (feat.has('oldCargo')) {
    const d0 = S.k3 + 0.25;
    const fy = dm.floor || 0.78;
    const crates = [[-0.35, 0.3, 0.42, 0.42, 0.4, C.wood], [0.32, 0.25, 0.5, 0.36, 0.5, C.woodD], [0.0, 1.05, 0.6, 0.3, 0.3, C.sack], [-0.42, 1.2, 0.36, 0.36, 0.34, lin('#d8402e')], [0.4, 1.25, 0.3, 0.3, 0.3, lin('#3f8a3a')]];
    for (const [x, dd, sx, sy, sz, c] of crates) B.detail.rbox(x, S.deck - 0.08 + sy / 2, d0 + dd - L / 2, sx, sy, sz, 0.03, { c, mr: [0, 0.85] }, 1);
    void fy;
  }
}

// ---------- משאיות: קבינה + תיבה/משטח/סולם ----------
function truckBack(S, info, B, glows) {
  const dm = info.d, feat = new Set(info.ds.feat || []), L = dm.L, W = dm.W;
  const cabL = dm.hood + dm.ws + dm.roof + 0.1;
  const z0 = cabL - L / 2 + 0.08, z1 = L / 2 - 0.02;
  const frameY = dm.gc + 0.45;
  // שלדה
  for (const sx of [-1, 1]) B.detail.box(sx * W * 0.3, frameY, (z0 + z1) / 2, 0.12, 0.22, z1 - z0, A.black);
  B.detail.box(0, frameY - 0.05, z1 - 0.1, W * 0.92, 0.18, 0.14, A.trim);
  const r = dm.wd / 2;
  const tailLight = (y) => {
    for (const sx of [-1, 1]) {
      B.lights.box(sx * W * 0.4, y, z1 + 0.01, 0.2, 0.09, 0.03, { c: C.tailLens, mr: [0, 0.2], g: LG.tail });
      B.lights.box(sx * W * 0.4 - sx * 0.14, y, z1 + 0.01, 0.07, 0.09, 0.03, { c: C.revLens, mr: [0, 0.2], g: LG.rev });
      glows.push({ p: [sx * W * 0.4, y, z1 + 0.06], n: [0, 0, 1], size: 0.5, g: LG.tail, col: LIGHT_COLORS[1] });
    }
  };
  if (feat.has('cargoBox') || feat.has('ladder')) {
    const bh = (dm.box || 3.2) - (dm.gc + 0.62);
    const by = dm.gc + 0.62 + bh / 2;
    const isFire = feat.has('ladder');
    const boxA = isFire ? paint : fixed('#eef0f1');
    B.shell.rbox(0, by, (z0 + z1) / 2, W, bh, z1 - z0, 0.05, boxA, 2);
    if (!isFire) {
      // פס צבע + קווי דלת אחורית
      decal(B.shell, (u, v) => [W / 2 + 0.004, dm.gc + 1.1 + v * 0.35, z0 + 0.2 + (z1 - z0 - 0.4) * u], 6, 1, 0, paint, true);
      decal(B.shell, (u, v) => [-W / 2 - 0.004, dm.gc + 1.1 + v * 0.35, z0 + 0.2 + (z1 - z0 - 0.4) * u], 6, 1, 0, paint);
      B.detail.box(0, by, z1 + 0.003, 0.02, bh * 0.94, 0.01, A.black);
      for (const sx of [-0.5, 0.5]) B.detail.box(sx * W * 0.5, by, z1 + 0.006, 0.04, bh * 0.85, 0.015, A.steel);
    } else {
      // תאי ציוד עם תריסים, סולם על הגג
      for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {
        const zc = z0 + 0.5 + k * ((z1 - z0 - 1) / 3.5);
        B.detail.box(sx * (W / 2 + 0.004), by - 0.1, zc + 0.6, 0.01, bh * 0.7, 1.15, { c: lin('#c9ced3'), mr: [0.8, 0.35] });
        for (let q = 0; q < 6; q++) B.detail.box(sx * (W / 2 + 0.008), by - 0.1 - bh * 0.3 + q * bh * 0.12, zc + 0.6, 0.006, 0.012, 1.1, A.metalD);
      }
      const ly = dm.box + 0.18;
      for (const sx of [-1, 1]) B.detail.box(sx * 0.42, ly, (z0 + z1) / 2 - 0.6, 0.07, 0.12, z1 - z0 + 1.6, A.silver);
      for (let k = 0; k < 18; k++) B.detail.box(0, ly, z0 - 1.3 + k * ((z1 - z0 + 1.6) / 17), 0.84, 0.03, 0.035, A.silver);
      B.detail.cyl(0, dm.box + 0.08, z1 - 1.2, 0.18, 0.18, 0.3, 'y', A.metalD, 12);
      B.detail.box(0, dm.gc + 0.75, z1 + 0.15, W * 0.9, 0.1, 0.25, A.steel);
    }
    tailLight(dm.gc + 0.85);
  }
  if (feat.has('flatdeck')) {
    const fy = dm.gc + 0.95;
    B.shell.rbox(0, fy, (z0 + z1) / 2 + 0.2, W * 0.98, 0.12, z1 - z0 - 0.3, 0.03, paint, 1);
    B.detail.box(0, fy + 0.065, (z0 + z1) / 2 + 0.2, W * 0.9, 0.012, z1 - z0 - 0.4, A.steel);
    for (let k = 0; k < 10; k++) B.detail.box(0, fy + 0.075, z0 + 0.5 + k * 0.45, W * 0.9, 0.01, 0.03, A.metalD);
    // זרוע הגרירה
    B.detail.box(0, fy + 0.6, z0 + 0.15, W * 0.9, 1.1, 0.12, A.black);
    B.detail.box(0, dm.gc + 0.55, z1 + 0.1, 0.18, 0.18, 0.5, A.metalD);
    B.detail.box(0, dm.gc + 0.42, z1 + 0.35, 1.2, 0.1, 0.12, A.black);
    tailLight(dm.gc + 0.75);
  }
  // כנפיים מעל הגלגלים האחוריים
  const zr = S.dB - L / 2;
  for (const sx of [-1, 1]) B.detail.box(sx * (W / 2 - 0.15), r * 2 + 0.06, zr, 0.34, 0.04, r * 2.5, A.black);
}

// ---------- הגלגל ----------
export function buildWheel(r, tw, style, lod) {
  const B = new GeoBuilder();
  const rimR = r * (style === 'sport' ? 0.74 : style === 'truck' ? 0.58 : 0.64);
  const seg = lod ? 10 : 24;
  // צמיג: פרופיל מסובב (Lathe סביב Y, ואז ציר X)
  const prof = [];
  const h = tw / 2, sh = Math.min(0.045, tw * 0.18);
  const pr = lod ? [[rimR, -h * 0.9], [r - sh, -h], [r, -h + sh], [r, h - sh], [r - sh, h], [rimR, h * 0.9]]
    : [[rimR, -h * 0.86], [rimR + (r - rimR) * 0.5, -h * 1.02], [r - sh, -h], [r - sh * 0.3, -h + sh * 0.5], [r, -h + sh], [r, -h * 0.35], [r - 0.006, -h * 0.3], [r - 0.006, -h * 0.22], [r, -h * 0.17], [r, h * 0.17], [r - 0.006, h * 0.22], [r - 0.006, h * 0.3], [r, h * 0.35], [r, h - sh], [r - sh * 0.3, h - sh * 0.5], [r - sh, h], [rimR + (r - rimR) * 0.5, h * 1.02], [rimR, h * 0.86]];
  for (const [x, y] of pr) prof.push(new THREE.Vector2(x, y));
  const toX = new THREE.Matrix4().makeRotationZ(-Math.PI / 2);
  B.addGeom(new THREE.LatheGeometry(prof, seg), toX, A.rubber);
  // חישוק
  const face = h * 0.62;
  const rimA = style === 'sport' ? { c: lin('#3a3d42'), mr: [0.85, 0.28] } : style === 'steel' ? { c: lin('#eeeae0'), mr: [0.3, 0.45] } : style === 'truck' ? { c: lin('#c7ccd1'), mr: [0.7, 0.35] } : { c: lin('#c8ccd0'), mr: [0.95, 0.22] };
  B.cyl(0, 0, 0, rimR, rimR, tw * 0.86, 'x', { c: lin('#2a2c2f'), mr: [0.6, 0.5] }, lod ? 10 : 24, true);
  const lipM = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(face, 0, 0);
  B.addGeom(new THREE.TorusGeometry(rimR - 0.012, 0.014, 4, lod ? 10 : 28), lipM, rimA);
  if (!lod) {
    // דיסק בלם מאחורי החישורים
    B.cyl(face - 0.08, 0, 0, rimR * 0.82, rimR * 0.82, 0.02, 'x', { c: lin('#6a6e72'), mr: [0.9, 0.45] }, 20);
    const n = style === 'sport' ? 10 : style === 'truck' ? 0 : style === 'steel' ? 0 : 5;
    for (let k = 0; k < n; k++) {
      const ang = (k / n) * Math.PI * 2;
      const len = rimR - 0.06;
      const m = new THREE.Matrix4().makeRotationX(ang).multiply(new THREE.Matrix4().makeTranslation(face - 0.01, len / 2 + 0.03, 0));
      B.addGeom(new THREE.BoxGeometry(0.035, len, style === 'sport' ? 0.03 : 0.065), m, rimA);
    }
    if (n === 0) {
      B.cyl(face - 0.015, 0, 0, rimR * 0.95, rimR * 0.95, 0.02, 'x', rimA, 24);
      const holes = style === 'truck' ? 8 : 6;
      for (let k = 0; k < holes; k++) {
        const ang = (k / holes) * Math.PI * 2;
        B.cyl(face, Math.cos(ang) * rimR * 0.62, Math.sin(ang) * rimR * 0.62, 0.04, 0.04, 0.012, 'x', { c: lin('#1a1c1e'), mr: [0, 0.8] }, 10);
      }
      if (style === 'steel') B.cyl(face + 0.01, 0, 0, rimR * 0.42, rimR * 0.36, 0.05, 'x', A.chrome, 18);
    }
    B.cyl(face + 0.006, 0, 0, rimR * 0.2, rimR * 0.16, 0.04, 'x', style === 'sport' ? A.black : rimA, 14);
    if (style !== 'steel') for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      B.cyl(face + 0.026, Math.cos(ang) * rimR * 0.11, Math.sin(ang) * rimR * 0.11, 0.009, 0.009, 0.012, 'x', A.chrome, 6);
    }
  } else {
    B.cyl(face, 0, 0, rimR, rimR, 0.02, 'x', rimA, 10);
  }
  return B.build('detail');
}

// ---------- הכניסה: בונה הכול לדגם ----------
export function buildCar(info, lod = false) {
  const B = { shell: new GeoBuilder(), glass: new GeoBuilder(), detail: new GeoBuilder(), lights: new GeoBuilder() };
  const glows = [];
  const dm = info.d, ds = info.ds;
  const isTruck = info.kind === 'truck';
  let S;
  if (isTruck) {
    // קבינה בלבד בלופט; התיבה בנפרד
    const cabL = dm.hood + dm.ws + dm.roof + 0.1;
    const cd = { ...dm, L: cabL, trunk: 0.05, rw: 0.02, tail: dm.H - 0.1 };
    const cds = { ...ds, zr: Math.min(0.08, 0.15 / cabL), pr: 6 };
    const full = makeShape(dm, ds, info.kind);
    S = makeShape(cd, cds, info.kind);
    // גלגלים וקשתות: הלופט רואה רק את הסרן הקדמי — האחורי מחוץ לקבינה
    const cab = { ...info, d: cd, ds: cds, doors: null };
    const offZ = (cabL - dm.L) / 2; // הזזת הקבינה קדימה
    const sub = { shell: new GeoBuilder(), glass: new GeoBuilder(), detail: new GeoBuilder(), lights: new GeoBuilder() };
    loft(S, cab, sub, lod, { cabOnly: true });
    if (!lod) details(S, { ...cab, kind: 'truck', tw: info.tw, cabOnly: true }, sub, glows, surf(S));
    for (const k of Object.keys(sub)) {
      const gg = k === 'lights' ? lightsGeo(sub[k]) : sub[k].build(k === 'shell' ? 'paint' : k === 'glass' ? 'plain' : 'detail');
      gg.translate(0, 0, offZ);
      appendGeo(B[k], gg);
    }
    for (const gw of glows) gw.p[2] += offZ;
    S = full;
    if (!lod) truckBack(S, info, B, glows); else truckBackLod(info, B);
  } else {
    S = makeShape(dm, ds, info.kind);
    loft(S, info, B, lod);
    if (!lod) details(S, info, B, glows, surf(S));
    else lodLights(S, info, B);
  }
  // פנסים בגרסה הרחוקה: אותם הבזקים (מספיק)
  const r = dm.wd / 2;
  const wx = dm.W / 2 - info.tw / 2 - 0.02 + (ds.pt || 0.3) * 0.02;
  const wheels = [];
  for (const [z, front] of [[info.zF, true], [info.zR, false]]) for (const sx of [-1, 1]) wheels.push({ x: sx * wx, y: r, z, r, front, left: sx < 0 });
  const out = {
    shell: B.shell.build('paint'), glass: B.glass.build('plain'), detail: B.detail.build('detail'), lights: lightsGeo(B.lights),
    glows, wheels, S, door: info.kind === 'car' ? frontDoor(S, info) : null,
    flame: !lod && glows.ex ? buildFlame(glows.ex) : null,
  };
  return out;
}

// רשת הפנסים + UV (הלוחיות לוקחות את התא שלהן מהאטלס)
export function lightsGeo(b) {
  const g = b.build('detail');
  g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
  return g;
}

function appendGeo(B, g) {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, pa = g.attributes.aPaint, mr = g.attributes.aMR, gr = g.attributes.aGrp, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const a = pa ? { c: [pa.getX(i), pa.getY(i), pa.getZ(i)], m: pa.getW(i) } : { c: c ? [c.getX(i), c.getY(i), c.getZ(i)] : [1, 1, 1], mr: mr ? [mr.getX(i), mr.getY(i)] : [0, 0.6], g: gr ? gr.getX(i) : 0 };
    B.vert(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), a, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
  }
  g.dispose();
}

function truckBackLod(info, B) {
  const dm = info.d, feat = new Set(info.ds.feat || []);
  const cabL = dm.hood + dm.ws + dm.roof + 0.1;
  const z0 = cabL - dm.L / 2 + 0.08, z1 = dm.L / 2 - 0.02;
  if (feat.has('flatdeck')) B.shell.box(0, dm.gc + 0.95, (z0 + z1) / 2, dm.W, 0.14, z1 - z0, paint);
  else {
    const bh = (dm.box || 3.2) - (dm.gc + 0.62);
    B.shell.box(0, dm.gc + 0.62 + bh / 2, (z0 + z1) / 2, dm.W, bh, z1 - z0, feat.has('ladder') ? paint : fixed('#eef0f1'));
  }
  B.detail.box(0, dm.gc + 0.45, (z0 + z1) / 2, dm.W * 0.7, 0.22, z1 - z0, A.black);
  for (const sx of [-1, 1]) B.lights.box(sx * dm.W * 0.4, dm.gc + 0.85, z1 + 0.01, 0.2, 0.09, 0.03, { c: C.tailLens, mr: [0, 0.2], g: LG.tail });
}

function lodLights(S, info, B) {
  const dm = info.d, W = dm.W, L = dm.L;
  const hy = dm.nose - 0.08, ty = Math.min(S.deck, dm.tail) - 0.08;
  const sf = surf(S);
  for (const sx of [-1, 1]) {
    const pf = sf.F(sx * W * 0.36, hy) || [sx * W * 0.36, hy, -L / 2], pr = sf.R(sx * W * 0.38, ty) || [sx * W * 0.38, ty, L / 2];
    B.lights.box(pf[0], pf[1], pf[2] + 0.03, W * 0.22, 0.08, 0.06, { c: C.headLens, mr: [0, 0.1], g: LG.head });
    B.lights.box(pr[0], pr[1], pr[2] - 0.03, W * 0.2, 0.07, 0.06, { c: C.tailLens, mr: [0, 0.1], g: LG.tail });
  }
}

// ---------- להבת ניטרו: שני חרוטים מקוננים לכל פליטה (חיצוני כתום, ליבה כחלחלה) ----------
// aT — 0 בפתח הפליטה, 1 בקצה; aL — 0 חיצוני, 1 ליבה. הצבע והדעיכה בשיידר (materials.flameMaterial).
export function buildFlame(ex0) {
  // פליטות צמודות (פחות מ-12 ס"מ) מתאחדות ללהבה אחת
  const ex = [];
  for (const e of [...ex0].sort((a, b) => a[0] - b[0])) {
    const last = ex[ex.length - 1];
    if (last && Math.abs(e[0] - last[0] / last[4]) < 0.12) { last[0] += e[0]; last[4]++; last[3] = 1; } else ex.push([e[0], e[1], e[2], e[3], 1]);
  }
  for (const e of ex) e[0] /= e[4];
  const P = [], T = [], Ly = [], I = [];
  for (const [x, y, z, k] of ex) {
    for (const [layer, r, len, seg] of [[0, 0.085 * k, 0.95 * k, 10], [1, 0.042 * k, 0.5 * k, 8]]) {
      const rings = 5, base = P.length / 3;
      for (let i = 0; i <= rings; i++) {
        const t = i / rings, rr = r * (1 - t) ** 0.8 * (0.7 + 0.6 * Math.sin(Math.min(1, t * 2.2 + 0.25) * Math.PI * 0.5));
        for (let j = 0; j < seg; j++) {
          const a = (j / seg) * Math.PI * 2;
          P.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z + t * len); T.push(t); Ly.push(layer);
        }
      }
      for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
        const a = base + i * seg + j, b = base + i * seg + ((j + 1) % seg), c = a + seg, d = b + seg;
        I.push(a, c, b, b, c, d);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1));
  g.setAttribute('aL', new THREE.Float32BufferAttribute(Ly, 1));
  g.setIndex(I);
  g.computeBoundingSphere();
  return g;
}

// ---------- גאומטריית ההבזקים (glow) ----------
// כל הבזק: ריבוע שפונה למצלמה; ובנוסף שתי "אלומות" על הקרקע לפני הפנסים (aFlat=1)
export function buildGlow(glows, info) {
  const P = [], CR = [], G = [], SZ = [], CL = [], FL = [], DR = [];
  const quad = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  const col = new THREE.Color();
  for (const g of glows) {
    col.set(g.col);
    for (const [cx, cy] of quad) {
      P.push(g.p[0], g.p[1], g.p[2]); CR.push(cx, cy); G.push(g.g); SZ.push(g.size); CL.push(col.r, col.g, col.b); FL.push(g.omni ? 2 : 0); DR.push(g.n[0], g.n[1], g.n[2]);
    }
  }
  if (info && info.kind !== 'boat') {
    const L = info.len, W = info.w;
    col.set('#fff0d8');
    const len = info.kind === 'car' ? 16 : 18;
    for (const sx of [-0.28, 0.28]) {
      for (const [cx, cy] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) {
        P.push(sx * W, 0.03, -L / 2 - 0.3); CR.push(cx, cy); G.push(LG.head); SZ.push(W * 0.55); CL.push(col.r, col.g, col.b); FL.push(1); DR.push(sx * 1.5, 0, -len);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute(CR, 2));
  g.setAttribute('aGrp', new THREE.Float32BufferAttribute(G, 1));
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(SZ, 1));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(CL, 3));
  g.setAttribute('aFlat', new THREE.Float32BufferAttribute(FL, 1));
  g.setAttribute('aDir', new THREE.Float32BufferAttribute(DR, 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, -4), 22);
  return g;
}

export { roundRectShape };
