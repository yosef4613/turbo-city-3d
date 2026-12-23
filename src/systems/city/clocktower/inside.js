// מגדל השעון מבפנים (r4-fortress): גרמי המדרגות סביב הפיר, המשקולות והמטוטלת, וחדר המנגנון — גלגלי שיניים שמסתובבים לפי שעת
// המשחק ומניעים את המחוגים. קובץ נפרד בבנייה: נטען ונבנה (בחלקים, ctx.defer) רק כשמתקרבים. כל האור אפוי בקודקודים.
// 7 קריאות ציור: הבניין, 4 גלגלים גדולים, החלקים הקטנים (anim.js) — ורק כשהמצלמה בפנים או ליד הדלת.
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';
import { FONT } from '../brands.js';
import { signGeometry, signMaterial } from '../signs.js';
import { Mesher, IN } from '../mesher.js';
import { AnimMesh } from './anim.js';
import { TOWER as T, towerFrame, towerFlights, towerW } from '../../../shared/clocktower.js';

const C = {
  stone: col('#D8C49C'), stoneD: col('#B79F76'), step: col('#CDB88E'), wood: col('#7A5232'), woodD: col('#543721'), iron: col('#2F4A41'), ironD: col('#22312D'), brass: col('#D9A544'), brassL: col('#F0C56A'),
  steel: col('#8F9AA0'), rope: col('#B9A074'), lamp: col('#FFDCA0'), dial: col('#FBF0D2'), dark: col('#1E1B18'), lead: col('#6C7378'),
};

// גלגל שיניים במישור (y, b) סביב הציר a: מרכז מקומי [a, y, b]
export function gear(m, c, r, teeth, th, color, o = {}) {
  const [a, y, b] = c, a0 = a - th / 2, a1 = a + th / 2, h = o.tooth || (Math.PI * r) / teeth, ri = r * (o.rim || 0.82), hub = o.hub || Math.max(0.05, r * 0.16), sp = o.spokes || 6;
  const P = (k, rr, t) => [k, y + Math.cos(t) * rr, b + Math.sin(t) * rr], face = o.lf || 0.95, edge = o.le || 0.55;
  const seg = Math.max(18, Math.min(48, teeth));
  for (let i = 0; i < seg; i++) {
    const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1) / seg) * Math.PI * 2, tm = (t0 + t1) / 2, rd = [0, Math.cos(tm), Math.sin(tm)];
    for (const [k, d] of [[a0, -1], [a1, 1]]) m.quad(P(k, ri, t0), P(k, ri, t1), P(k, r, t1), P(k, r, t0), color, { out: [d, 0, 0], light: face });
    m.quad(P(a0, r, t0), P(a0, r, t1), P(a1, r, t1), P(a1, r, t0), color, { out: rd, light: edge });
    m.quad(P(a0, ri, t0), P(a0, ri, t1), P(a1, ri, t1), P(a1, ri, t0), color, { out: rd.map((q) => -q), light: edge * 0.6 });
  }
  for (let i = 0; i < teeth; i++) {
    const t = (i / teeth) * Math.PI * 2, w = (Math.PI / teeth) * (o.point ? 0.7 : 0.52), w1 = o.point ? w * 0.15 : w * 0.62, sk = o.point ? w * 1.1 : 0;
    for (const [k, d] of [[a0, -1], [a1, 1]]) m.quad(P(k, r, t - w), P(k, r, t + w), P(k, r + h, t + w1 + sk), P(k, r + h, t - w1 + sk), color, { out: [d, 0, 0], light: face * 1.05 });
    m.quad(P(a0, r + h, t - w1 + sk), P(a0, r + h, t + w1 + sk), P(a1, r + h, t + w1 + sk), P(a1, r + h, t - w1 + sk), color, { out: [0, Math.cos(t), Math.sin(t)], light: 0.9 });
    for (const s of [-1, 1]) m.quad(P(a0, r, t + s * w), P(a1, r, t + s * w), P(a1, r + h, t + s * w1 + sk), P(a0, r + h, t + s * w1 + sk), color, { out: [0, -Math.sin(t) * s, Math.cos(t) * s], light: 0.4 });
  }
  for (let i = 0; i < sp; i++) { // חישורים
    const t = (i / sp) * Math.PI * 2, w0 = r * 0.075, u = [Math.cos(t), Math.sin(t)], n = [-Math.sin(t), Math.cos(t)];
    const q = (k, rr, s) => [k, y + u[0] * rr + n[0] * s, b + u[1] * rr + n[1] * s], b0 = a0 + th * 0.2, b1 = a1 - th * 0.2;
    for (const [k, d] of [[b0, -1], [b1, 1]]) m.quad(q(k, hub * 0.8, -w0), q(k, hub * 0.8, w0), q(k, ri * 1.02, w0 * 0.7), q(k, ri * 1.02, -w0 * 0.7), color, { out: [d, 0, 0], light: face * 0.85 });
    for (const s of [-1, 1]) m.quad(q(b0, hub * 0.8, s * w0), q(b1, hub * 0.8, s * w0), q(b1, ri * 1.02, s * w0 * 0.7), q(b0, ri * 1.02, s * w0 * 0.7), color, { out: [0, n[0] * s, n[1] * s], light: 0.35 });
  }
  rod(m, [a0 - th * 0.35, y, b], [a1 + th * 0.35, y, b], hub, 12, o.hubCol || C.brassL, 0.8);
}
// מוט עגול לאורך ציר a או b או y
export function rod(m, p, q, r, seg, color, light = 0.7, caps = true) {
  const k = Math.abs(q[0] - p[0]) > 1e-6 ? 0 : Math.abs(q[1] - p[1]) > 1e-6 ? 1 : 2, u = (k + 1) % 3, w = (k + 2) % 3;
  const pt = (o, t, rr = r) => { const s = o.slice(); s[u] += Math.cos(t) * rr; s[w] += Math.sin(t) * rr; return s; };
  for (let i = 0; i < seg; i++) {
    const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1) / seg) * Math.PI * 2, tm = (t0 + t1) / 2, n = [0, 0, 0]; n[u] = Math.cos(tm); n[w] = Math.sin(tm);
    m.quad(pt(p, t0), pt(p, t1), pt(q, t1), pt(q, t0), color, { out: n, light: light * (0.6 + 0.4 * Math.max(0, n[1]) + 0.15 * Math.abs(n[0])) });
    if (caps) for (const [o, s] of [[p, -1], [q, 1]]) { const d = [0, 0, 0]; d[k] = s * Math.sign(q[k] - p[k]); m.tri(o, pt(o, t0), pt(o, t1), color, { out: d, light: light * 1.1 }); }
  }
}

// ---------- המנגנון (מקומי, מעל רצפת החדר): רדיוסים ומרכזים; השיניים נושקות (המרחק בין המרכזים = סכום הרדיוסים) ----------
export const TRAIN = {
  g1: { p: [-0.42, 1.3, -0.75], r: 0.95, z: 76 }, p2: { r: 0.25, z: 20 },
  g2: { p: [-0.12, 1.55, 0.42], r: 0.8, z: 64 }, p3: { r: 0.4, z: 32 },
  g3: { p: [0.16, 2.577, -0.2], r: 0.6, z: 48 }, p4: { r: 0.42, z: 34 },
  esc: { p: [0.3, 2.95, 0.75], r: 0.36, z: 21 },
};
// זוויות הגלגלים לפי שעת המשחק. הגלגל השני — סיבוב אחד לשעה (המחוג הגדול)
export function trainAngles(tod) {
  const m = (tod % 24) * Math.PI * 2, t3 = -m * (TRAIN.g2.r / TRAIN.p3.r), t4raw = -t3 * (TRAIN.g3.r / TRAIN.p4.r);
  const step = (Math.PI * 2) / TRAIN.esc.z, q = t4raw / step, f = Math.floor(q), e = q - f; // הסקפמנט: שן אחת בכל תנודה — קופץ ועוצר
  return { g1: -m * (TRAIN.p2.r / TRAIN.g1.r), g2: m, g3: t3, esc: (f + Math.min(1, Math.max(0, (e - 0.72) / 0.28))) * step, swing: Math.sin(q * Math.PI * 2), minute: (tod % 1) * Math.PI * 2, hour: ((tod % 12) / 12) * Math.PI * 2 };
}

export async function createInside({ ctx, env, Y }) {
  const g = new Geo(16384), m = new Mesher(towerFrame, g), I = T.IN, M = Y + T.mech, R1 = Y + T.roomTop, flights = towerFlights();
  const yieldNow = () => new Promise((r) => { if (ctx.sync ?? ctx.test) r(); else ctx.defer(() => { r(); }, { maxWaitMs: 400 }); });
  // אורות: פנס בכל פינה שנייה, אור יום מהדלת ומהלוחות
  const lamps = [[2.9, Y + 2.7, 1.5, 1.2]];
  flights.forEach((f, i) => { if (i % 2 === 1) lamps.push([f.corner[0] * 3.0, Y + f.h1 + 2.1, f.corner[1] * 3.0, 1.15]); });
  lamps.push([2.6, M + 3.1, -2.6, 1.5], [2.6, M + 3.1, 2.6, 1.5], [-2.0, M + 3.6, -2.8, 1.2], [0, M + 5.6, 0, 1.4]);
  const light = (a, y, b, na, ny, nb) => {
    let s = 0.13;
    for (const [la, ly, lb, k] of lamps) {
      const dy = ly - y; if (dy > 7 || dy < -7) continue;
      const da = la - a, db = lb - b, d2 = da * da + dy * dy + db * db, d = Math.sqrt(d2) || 1;
      s += (k * Math.max(0.18, (da * na + dy * ny + db * nb) / d)) / (1 + d2 * 0.42);
    }
    return Math.min(1.25, s);
  };
  m.set({ mode: IN, kind: K.ASHLAR, pat: 1, light });
  // קירות (מבפנים), עם הפתחים בדופן a+
  const ys = [Y - 0.15, Y + 6, Y + 12, Y + 18, M - 0.35];
  for (let i = 0; i + 1 < ys.length; i++) {
    const y0 = ys[i], y1 = ys[i + 1];
    for (const [ax, d] of [['a', -1], ['b', -1], ['b', 1], ['a', 1]]) {
      if (ax === 'a' && d === 1 && i === 0) { m.arch('b', I, -I, I, y0, y1, 0, T.door.w, Y + T.door.h - T.door.w / 2, -1, C.stone, { tess: 1.2 }); continue; }
      if (ax === 'a') m.wall(d * I, -I, d * I, I, y0, y1, C.stone, { out: [-d, 0, 0], tess: 1.15 }); else m.wall(-I, d * I, I, d * I, y0, y1, C.stone, { out: [0, 0, -d], tess: 1.15 });
    }
    await yieldNow();
  }
  // הרצפה, ודגם כוכב של אבן כהה במרכז
  m.top(-I - 0.08, -I - 0.08, I + 0.08, I + 0.08, Y, C.stoneD, { pat: 2, tess: 1.15 });
  for (let i = 0; i < 8; i++) { const t = (i * Math.PI) / 4, u = t - 0.35, w = t + 0.35; m.tri([0, Y + 0.012, 0], [Math.cos(u) * 0.7, Y + 0.012, Math.sin(u) * 0.7], [Math.cos(t) * 1.8, Y + 0.012, Math.sin(t) * 1.8], i % 2 ? C.stone : C.woodD, { kind: K.FINE, out: [0, 1, 0] }); m.tri([0, Y + 0.012, 0], [Math.cos(w) * 0.7, Y + 0.012, Math.sin(w) * 0.7], [Math.cos(t) * 1.8, Y + 0.012, Math.sin(t) * 1.8], i % 2 ? C.stoneD : C.dark, { kind: K.FINE, out: [0, 1, 0] }); }
  // המדרגות
  const n = 13, sw = T.stairW, e = I - sw;
  for (let k = 0; k < flights.length; k++) {
    const f = flights[k], alongA = Math.abs(f.b0 - f.b1) < 0.01, L = alongA ? f.a1 - f.a0 : f.b1 - f.b0, c = alongA ? f.b0 : f.a0, s = Math.sign(c), i0 = c - (s * sw) / 2, dir = Math.sign(L);
    const P = (u, y, w) => (alongA ? [f.a0 + u, y, w] : [w, y, f.b0 + u]), O = (du, y, dw) => (alongA ? [du, y, dw] : [dw, y, du]);
    for (let i = 0; i < n; i++) {
      const u0 = (L * i) / n, u1 = (L * (i + 1)) / n, h0 = Y + f.h0 + (T.rise * i) / n, h1 = Y + f.h0 + (T.rise * (i + 1)) / n;
      m.quad(P(u0, h1, i0), P(u1, h1, i0), P(u1, h1, c + (s * sw) / 2), P(u0, h1, c + (s * sw) / 2), C.step, { kind: K.FINE, out: [0, 1, 0] });
      m.quad(P(u0, h0, i0), P(u0, h1, i0), P(u0, h1, c + (s * sw) / 2), P(u0, h0, c + (s * sw) / 2), C.stoneD, { kind: K.FINE, out: O(-dir, 0, 0) });
      const lo = k === 0 ? Y : h0 - 0.42;
      m.quad(P(u0, lo, i0), P(u1, k === 0 ? Y : h1 - 0.42, i0), P(u1, h1, i0), P(u0, h1, i0), C.stone, { kind: K.FINE, out: O(0, 0, -s) });
    }
    if (k) m.quad(P(0, Y + f.h0 - 0.42, i0), P(L, Y + f.h1 - 0.42, i0), P(L, Y + f.h1 - 0.42, c + (s * sw) / 2), P(0, Y + f.h0 - 0.42, c + (s * sw) / 2), C.stoneD, { kind: K.FINE, out: [0, -1, 0], tess: 1.3 });
    // משטח הפינה
    const [ca, cb] = f.corner, a0 = Math.min(ca * e, ca * I), a1 = Math.max(ca * e, ca * I), b0 = Math.min(cb * e, cb * I), b1 = Math.max(cb * e, cb * I), h = Y + f.h1;
    m.box(a0, k === 0 ? Y : h - 0.42, b0, a1, h, b1, C.stone, { kind: K.FINE, tc: C.step, skip: k ? '+y' : '' });
    // מעקה ברזל: מוטות ומאחז יד
    for (let i = 0; i <= 5; i++) { const u = (L * i) / 5, y0 = Y + f.h0 + (T.rise * i) / 5; m.beam(P(u, y0 - 0.05, i0 + s * 0.05), P(u, y0 + 1.0, i0 + s * 0.05), 0.035, C.ironD); }
    m.beam(P(0, Y + f.h0 + 1.0, i0 + s * 0.05), P(L, Y + f.h1 + 1.0, i0 + s * 0.05), 0.07, C.wood);
    await yieldNow();
  }
  // מנורות קיר
  for (const [a, y, b] of lamps.slice(0, -1)) { m.box(a - 0.1, y - 0.16, b - 0.1, a + 0.1, y + 0.14, b + 0.1, C.lamp, { kind: K.FINE, light: 2.2, skip: '+y' }); m.box(a - 0.13, y + 0.14, b - 0.13, a + 0.13, y + 0.19, b + 0.13, C.ironD, { kind: K.FINE }); }
  // ---------- חדר המנגנון ----------
  const er = e;
  for (let b = -I, i = 0; b < I - 0.01; b += 0.34, i++) { const w = [0.86, 1.0, 0.93, 1.08, 0.8][i % 5], b1 = Math.min(I, b + 0.325); m.top(b < -er ? -I : -er, b, I, b1, M, C.wood.map((q) => q * w), { kind: K.FINE, tess: 1.3 }); }
  m.top(-er, -I, I + 0.05, I + 0.05, M - 0.03, C.dark, { kind: K.FINE, light: 0.3 });
  m.bottom(-er, -I, I, I, M - 0.35, C.woodD, { kind: K.FINE, tess: 1.6 });
  for (const b of [-2.4, -0.8, 0.8, 2.4]) m.box(-er, M - 0.62, b - 0.11, I, M - 0.35, b + 0.11, C.wood, { kind: K.FINE, skip: '+yY' });
  m.wall(-er, -er, -er, I, M - 0.35, M, C.woodD, { out: [-1, 0, 0], kind: K.FINE });
  for (let b = -er; b <= I; b += 0.95) m.box(-er - 0.03, M, b - 0.03, -er + 0.03, M + 1.0, b + 0.03, C.ironD, { kind: K.FINE });
  m.box(-er - 0.05, M + 0.98, -er, -er + 0.05, M + 1.05, I, C.wood, { kind: K.FINE, skip: '+y' });
  for (const [ax, d] of [['a', -1], ['b', -1], ['b', 1], ['a', 1]]) {
    if (ax === 'a' && d === 1) m.arch('b', I, -I, I, M, R1, 0, T.exitDoor.w, M + T.exitDoor.h - T.exitDoor.w / 2, -1, C.stone, { tess: 1.2 });
    else if (ax === 'a') m.wall(d * I, -I, d * I, I, M - 0.35, R1 + 0.05, C.stone, { out: [-d, 0, 0], tess: 1.15 }); else m.wall(-I, d * I, I, d * I, M - 0.35, R1 + 0.05, C.stone, { out: [0, 0, -d], tess: 1.15 });
    // הלוח מאחור: זכוכית חלבית מוארת, שנתות
    const N = 32, cy = Y + T.dial, k = I - 0.03, r = T.dialR * 0.96, pt = (rr, t, q) => (ax === 'a' ? [d * q, cy + Math.cos(t) * rr, Math.sin(t) * rr] : [Math.sin(t) * rr, cy + Math.cos(t) * rr, d * q]), out = ax === 'a' ? [-d, 0, 0] : [0, 0, -d];
    for (let i = 0; i < N; i++) { const t0 = (i / N) * Math.PI * 2, t1 = ((i + 1) / N) * Math.PI * 2; m.tri(pt(0, 0, k), pt(r, t0, k), pt(r, t1, k), C.dial, { kind: K.FINE, out, light: 0.98 }); m.quad(pt(r, t0, k - 0.06), pt(r, t1, k - 0.06), pt(r + 0.2, t1, k - 0.06), pt(r + 0.2, t0, k - 0.06), C.ironD, { kind: K.FINE, out }); }
    for (let i = 0; i < 12; i++) { const t = (i * Math.PI) / 6, w = 0.035; m.quad(pt(r * 0.8, t - w, k - 0.02), pt(r * 0.8, t + w, k - 0.02), pt(r * 0.95, t + w, k - 0.02), pt(r * 0.95, t - w, k - 0.02), C.dark, { kind: K.FINE, out, light: 0.4 }); }
  }
  await yieldNow();
  m.bottom(-I, -I, I, I, R1, C.woodD, { kind: K.FINE, tess: 1.6 });
  for (const b of [-2.2, 0, 2.2]) m.box(-I, R1 - 0.34, b - 0.14, I, R1, b + 0.14, C.wood, { kind: K.FINE, skip: '+yY' });
  // מסגרת המנגנון: שתי דפנות ברזל יצוק עם קשתות, על אדנים
  const fr = (a) => {
    const y0 = M, bx = (b0, y, b1, y1) => m.box(a - 0.05, y0 + y, b0, a + 0.05, y0 + y1, b1, C.iron, { kind: K.FINE, skip: '+y' });
    bx(-1.5, 0.18, 1.5, 0.36); bx(-1.5, 0.18, -1.36, 3.1); bx(1.36, 0.18, 1.5, 3.1); bx(-1.5, 3.0, 1.5, 3.16);
    m.beam([a, y0 + 0.4, -1.4], [a, y0 + 1.3, -0.75], 0.08, C.iron); m.beam([a, y0 + 0.4, 1.4], [a, y0 + 1.55, 0.42], 0.08, C.iron); m.beam([a, y0 + 1.55, 0.42], [a, y0 + 2.577, -0.2], 0.08, C.iron); m.beam([a, y0 + 2.577, -0.2], [a, y0 + 3.05, -0.2], 0.08, C.iron); m.beam([a, y0 + 1.3, -0.75], [a, y0 + 1.55, 0.42], 0.08, C.iron); m.beam([a, y0 + 2.95, 0.75], [a, y0 + 3.05, 0.75], 0.1, C.iron);
    for (const b of [-1.43, 1.43]) { m.cyl(a, y0 + 3.16, b, 0.09, 0.02, 0.24, 8, C.brass, { kind: K.FINE }); m.box(a - 0.14, y0, b - 0.16, a + 0.14, y0 + 0.18, b + 0.16, C.woodD, { kind: K.FINE }); }
  };
  fr(-0.85); fr(0.48);
  for (const b of [-1.43, 1.43]) for (const y of [0.3, 3.08]) m.beam([-0.85, M + y, b], [0.48, M + y, b], 0.09, C.iron);
  // תיבת כלים, שמן ושולחן עבודה קטן בפינה
  m.box(1.9, M + 0.78, -3.3, 3.3, M + 0.84, -2.65, C.wood, { kind: K.FINE }); for (const a of [2.0, 3.2]) for (const b of [-3.2, -2.75]) m.box(a - 0.04, M, b - 0.04, a + 0.04, M + 0.78, b + 0.04, C.woodD, { kind: K.FINE });
  m.box(2.1, M + 0.84, -3.2, 2.55, M + 1.06, -2.9, C.iron, { kind: K.FINE }); m.cyl(2.9, M + 0.84, -3.0, 0.08, 0.05, 0.22, 8, C.brass, { kind: K.FINE, cap: true });
  await yieldNow();

  const mat = env.mats.facade, group = new THREE.Group(); group.name = 'clocktower-inside';
  const mk = (geo, name) => { const q = new THREE.Mesh(geo, mat); q.name = name; q.matrixAutoUpdate = false; q.castShadow = false; q.receiveShadow = false; q.userData.tcShadowSet = true; group.add(q); return q; };
  const room = mk(g.build(), 'clocktower-room');
  await yieldNow();
  // הגלגלים הגדולים — כל אחד רשת קטנה סביב ראשיתו, מסתובבת במטריצה
  const gears = [], F0 = { x: 0, z: 0, ax: T.ax, az: T.az };
  const mkGear = (c, fn) => { const gg = new Geo(4096), gm = new Mesher(F0, gg); gm.set({ mode: IN, kind: K.FINE, pat: 1, light: 0.8 }); fn(gm); const w = towerW(c[0], c[2]); const q = mk(gg.build(), 'clocktower-gear'); q.userData.c = [w[0], M + c[1], w[1]]; gears.push(q); return q; };
  const TR = TRAIN;
  mkGear(TR.g1.p, (q) => { gear(q, [0, 0, 0], TR.g1.r, TR.g1.z, 0.11, C.brass, { spokes: 6 }); rod(q, [-0.62, 0, 0], [1.1, 0, 0], 0.05, 10, C.steel); rod(q, [0.32, 0, 0], [0.8, 0, 0], 0.24, 16, C.wood, 0.7); });
  await yieldNow();
  mkGear(TR.g2.p, (q) => { gear(q, [TR.g1.p[0] - TR.g2.p[0], 0, 0], TR.p2.r, TR.p2.z, 0.15, C.brassL, { rim: 0.6, spokes: 4 }); gear(q, [0, 0, 0], TR.g2.r, TR.g2.z, 0.09, C.brass, { spokes: 5 }); rod(q, [-0.9, 0, 0], [0.75, 0, 0], 0.045, 10, C.steel); });
  await yieldNow();
  mkGear(TR.g3.p, (q) => { gear(q, [TR.g2.p[0] - TR.g3.p[0], 0, 0], TR.p3.r, TR.p3.z, 0.12, C.brassL, { spokes: 4 }); gear(q, [0, 0, 0], TR.g3.r, TR.g3.z, 0.08, C.brass, { spokes: 5 }); rod(q, [-1.15, 0, 0], [0.45, 0, 0], 0.04, 10, C.steel); });
  mkGear(TR.esc.p, (q) => { gear(q, [TR.g3.p[0] - TR.esc.p[0], 0, 0], TR.p4.r, TR.p4.z, 0.1, C.brassL, { spokes: 4 }); gear(q, [0.36, 0, 0], TR.esc.r, TR.esc.z, 0.06, C.brass, { point: true, tooth: 0.1, spokes: 5 }); rod(q, [-1.3, 0, 0], [0.5, 0, 0], 0.035, 10, C.steel); });
  await yieldNow();
  // החלקים הקטנים: עוגן ומטוטלת, הציר האנכי, ארבעה צירים ללוחות עם צלליות המחוגים, המשקולת
  const g2 = new Geo(4096), a2 = new Mesher(towerFrame, g2), parts = [];
  a2.set({ mode: IN, kind: K.FINE, pat: 0, light: 0.8 });
  const wd = (a, b) => [T.ax * a - T.az * b, 0, T.az * a + T.ax * b];
  const part = (p, axis, fn) => { const s = g2.count; fn(); const w = towerW(p[0], p[2]); parts.push({ start: s, end: g2.count, p: [w[0], p[1], w[1]], axis }); return parts.length - 1; };
  const ea = TR.esc.p[0] + 0.36, ey = M + 3.44, eb = 0.75;
  const pend = part([ea, ey, eb], wd(1, 0), () => {
    a2.box(ea - 0.05, ey - 0.03, eb - 0.3, ea + 0.05, ey + 0.05, eb + 0.3, C.steel); a2.beam([ea, ey, eb - 0.28], [ea, ey - 0.2, eb - 0.25], 0.06, C.steel); a2.beam([ea, ey, eb + 0.28], [ea, ey - 0.2, eb + 0.25], 0.06, C.steel);
    a2.beam([ea + 0.3, ey, eb], [ea + 0.3, ey - 3.0, eb], 0.045, C.woodD); a2.beam([ea, ey, eb], [ea + 0.3, ey, eb], 0.05, C.steel);
    rod(a2, [ea + 0.24, ey - 3.0, eb], [ea + 0.36, ey - 3.0, eb], 0.26, 20, C.brassL, 1.0);
  });
  const dy = Y + T.dial - M; // גובה הצירים
  const c2 = TR.g2.p, vert = part([c2[0] - 0.75, M, c2[2]], [0, 1, 0], () => { rod(a2, [c2[0] - 0.75, M + 1.5, c2[2]], [c2[0] - 0.75, M + dy + 0.1, c2[2]], 0.04, 8, C.steel, 0.7); for (let i = 0; i < 4; i++) { const t = (i * Math.PI) / 2; a2.box(c2[0] - 0.75 + Math.cos(t) * 0.06 - 0.03, M + 2.2, c2[2] + Math.sin(t) * 0.06 - 0.03, c2[0] - 0.75 + Math.cos(t) * 0.06 + 0.03, M + 2.35, c2[2] + Math.sin(t) * 0.06 + 0.03, C.brass); } a2.cyl(c2[0] - 0.75, M + dy - 0.35, c2[2], 0.32, 0.16, 0.14, 16, C.brass, { light: 0.9, cap: true }); });
  // תיבת ההעברה והצירים האופקיים אל ארבעת הלוחות
  const hub = [c2[0] - 0.75, M + dy, c2[2]], spin = [];
  for (const [ax, d] of [['a', 1], ['a', -1], ['b', 1], ['b', -1]]) {
    const k = I - 0.12, P = (q, off = 0) => (ax === 'a' ? [d * q, hub[1] + 0, off] : [off, hub[1], d * q]);
    for (const kind of ['h', 'm']) {
      const L = kind === 'h' ? 1.25 : 1.9, w = kind === 'h' ? 0.12 : 0.08, q = k - (kind === 'h' ? 0.02 : 0.06);
      spin.push(part(P(q), ax === 'a' ? wd(d, 0) : wd(0, d), () => { // צללית המחוג על הזכוכית, ומשקל נגדי
        const pt = (u, v, z = 0) => (ax === 'a' ? [d * (q - z), hub[1] + v, u] : [u, hub[1] + v, d * (q - z)]);
        a2.quad(pt(-w, -0.5), pt(w, -0.5), pt(w * 0.5, L), pt(-w * 0.5, L), C.dark, { out: ax === 'a' ? [-d, 0, 0] : [0, 0, -d], light: 0.35 });
        if (kind === 'm') rod(a2, P(0.42), P(q), 0.035, 8, C.steel, 0.7, false);
      }));
    }
    part(P(0.4), ax === 'a' ? wd(d, 0) : wd(0, d), () => rod(a2, P(0.36), P(0.5), 0.2, 14, C.brass, 0.9));
  }
  part([0, 0, 0], [0, 1, 0], () => { a2.box(-0.22, hub[1] - 0.2, -0.22, 0.22, hub[1] + 0.2, 0.22, C.iron); a2.beam([hub[0], hub[1] - 0.12, hub[2]], [0, hub[1] - 0.12, 0], 0.1, C.iron); a2.beam([0, hub[1] + 0.2, 0], [0, R1, 0], 0.06, C.iron); });
  const drop = 17, wt = part([0.35, M, -0.75], [0, 1, 0], () => { // המשקולת: יורדת בפיר לאורך היום, ונמתחת בחצות
    a2.cyl(0.35, M - 1.9, -0.75, 0.24, 0.24, 1.1, 12, C.lead, { light: 0.75, cap: true }); a2.beam([0.35, M - 0.8, -0.75], [0.35, M - 0.6, -0.75], 0.08, C.steel);
  });
  const rope = part([0.35, M, -0.75], [0, 1, 0], () => { a2.beam([0.35, M - 0.65, -0.75], [0.35, M + 1.2, -0.75], 0.035, C.rope); });
  const works = new AnimMesh(g2, parts, mat, 'clocktower-works'); group.add(works.mesh);
  const ropeV = [parts[rope].start, parts[rope].end];
  // שלט הסבר
  let sign = null;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320;
  { const x = cv.getContext('2d'); x.fillStyle = '#f3e8cd'; x.fillRect(0, 0, 512, 320); x.strokeStyle = '#7a5232'; x.lineWidth = 12; x.strokeRect(6, 6, 500, 308); x.direction = 'rtl'; x.textAlign = 'center'; x.fillStyle = '#4a2f1a'; x.font = `900 46px ${FONT}`; x.fillText('כך עובד השעון', 256, 66); x.font = `600 27px ${FONT}`; ['המשקולת יורדת לאט בפיר ומסובבת', 'את הגלגל הגדול. המטוטלת משחררת', 'שן אחת בכל תנודה, ולכן הקצב קבוע.', 'הגלגל השני מסתובב פעם בשעה', 'ומזיז את המחוגים בארבעת הלוחות.'].forEach((s, i) => x.fillText(s, 256, 118 + i * 40)); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  { const [a, y, b, w, h] = [1.35, M + 1.55, 2.9, 1.5, 0.94], c = towerW(a, b), n = wd(0.35, -0.94), u = wd(-0.94, -0.35); const V = (s, t) => [c[0] - u[0] * s * w / 2, y + t * h / 2, c[1] - u[2] * s * w / 2];
    const q = [V(-1, -1), V(1, -1), V(1, 1), V(-1, -1), V(1, 1), V(-1, 1)], uv = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1];
    const ux = q[1][0] - q[0][0], uz = q[1][2] - q[0][2]; const facing = -uz * n[0] * -1 + ux * n[2]; // כיוון ההיקף
    const order = facing >= 0 ? [0, 1, 2, 3, 4, 5] : [0, 2, 1, 3, 5, 4], pos = [], nr = [], tu = [], em = [];
    for (const i of order) { pos.push(...q[i]); nr.push(n[0], 0, n[2]); tu.push(facing >= 0 ? uv[i * 2] : 1 - uv[i * 2], uv[i * 2 + 1]); em.push(0.75, 0); }
    sign = new THREE.Mesh(signGeometry(pos, nr, tu, em), signMaterial(tex)); sign.name = 'clocktower-sign'; sign.matrixAutoUpdate = false; sign.userData.tcShadowSet = true; sign.castShadow = false; group.add(sign);
  }
  const E = new THREE.Matrix4(), Q = new THREE.Quaternion(), AX = new THREE.Vector3(T.ax, 0, T.az), V3 = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  const last = {};
  return {
    group, tris: (g.count + g2.count) / 3 + gears.reduce((s, q) => s + q.geometry.attributes.position.count / 3, 0),
    angles: () => ({ ...last }),
    frame(t, tod, d, cam) {
      const high = cam ? cam.y > M - 4 : true;
      works.mesh.visible = d < 14; sign.visible = d < 14 && high; for (const q of gears) q.visible = d < 14 && high;
      if (d >= 14) return;
      const A = trainAngles(tod); Object.assign(last, A);
      [A.g1, A.g2, A.g3, A.esc].forEach((ang, i) => { const q = gears[i]; Q.setFromAxisAngle(AX, ang); q.matrix.compose(V3.fromArray(q.userData.c), Q, ONE); q.matrixWorldNeedsUpdate = true; });
      works.turn(pend, A.swing * 0.075);
      works.turn(vert, A.g2);
      for (let i = 0; i < 4; i++) { works.turn(spin[i * 2], -A.hour); works.turn(spin[i * 2 + 1], -A.minute); }
      const h = Math.round(-drop * (tod / 24) * 500) / 500;
      works.turn(wt, 0.0001, h);
      { const P = works.mesh.geometry.attributes.position.array; for (let v = ropeV[0]; v < ropeV[1]; v++) if (works.P[v * 3 + 1] < M) P[v * 3 + 1] = works.P[v * 3 + 1] + h; }
      works.flush();
    },
    dispose() { for (const q of group.children) q.geometry.dispose(); tex.dispose(); },
  };
}
