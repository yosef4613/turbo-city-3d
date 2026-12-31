// אביזרים של הדמויות — חלק מהרשת של הדמות (אותו חומר, בלי קריאות ציור נוספות). כל אביזר צמוד לעצם אחת (או לשרשרת הגוף):
// כיפה, מגבעת, כובע קפטן, כובע שוטר, כובע מצחייה, אוזניות, משקפיים, אף אדום, צעיף, ממחטה, שעון, תג, מכשיר קשר, כתפיות, ציצית,
// סמרטוט, עט, מפתח ברגים, שפופרת שרטוטים, תיק גב, סינר וכובע אופה. (עניבה — ב-human.js, מתחת לבגד העליון; פאות — ב-head.js.)
import { MAT_CLOTH, MAT_SKIN, MAT_GLOSS, smooth, gauss, lin, mixc, mulc, loft, blob, grid, tube, flip, rotM, fixWindingRadial, fixFacing } from './mesh.js';
import { DIM } from '../rig.js';

const GOLD = '#d6b25a';
const TAU = Math.PI * 2;

export function addAccessories(K) {
  const { bld, B, C, L, F, q, acc, head, torsoFront, torsoBack, frontZ, ringAt, bodyAt, tw, strip } = K;
  const hi = q.detail;
  const S = (a, b) => (hi ? a : b);
  const HW = [[B.head, 1]], CW = [[B.chest, 1]];
  const surf = head.surf;
  const HC = [0, 1.7, 0.012];
  // רשת סביב הראש; כיוון החוצה
  const addHead = (g, mat, color, rough) => { fixWindingRadial(g.p, g.i, HC); bld.add({ p: g.p, i: g.i, uv: undefined, mat, rough, color, w: HW }); };
  const both = (g, mat, color, rough, color2) => { bld.add({ p: g.p, i: g.i, mat, rough, color, w: HW }); bld.add({ p: g.p.slice(), i: flip(g.i), mat, rough, color: color2 || color, w: HW }); };

  // ===== כיפה: קטיפה, יושבת על השיער, מעט מאחור, עם שפה ותפרי פאנלים =====
  const hasHat = acc.has('captain_hat') || acc.has('police_cap') || acc.has('hat') || acc.has('cap') || acc.has('baker_hat');
  if (acc.has('kippah') && !hasHat) {
    const R = S(4, 2), SG = S(16, 8), size = L.outfit.kippahSize || 0.6;
    const tilt = L.outfit.kippahTilt ?? (acc.has('headphones') ? 0.52 : 0.4); // זווית אחורה מהקודקוד — נמוכה, כדי שהכיפה תיראה גם מלפנים
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    const g = grid(R, SG, (j, k) => {
      const edge = j === R, a = size * (edge ? 1.0 : (j / (R - 1)) * 0.985), ph = (k / SG) * TAU;
      // כיוון: סביב ציר מוטה אחורה (‎+Z)
      const x = Math.sin(a) * Math.cos(ph), y0 = Math.cos(a), z0 = Math.sin(a) * Math.sin(ph);
      const y = y0 * ct - z0 * st, z = y0 * st + z0 * ct;
      const p = surf(Math.atan2(x, -z), Math.asin(Math.max(-1, Math.min(1, y))), edge ? -0.0015 : 0.0052 + 0.0012 * (1 - a / size));
      return p;
    });
    fixWindingRadial(g.p, g.i, HC);
    const kc = C.kippah;
    bld.add({ p: g.p, i: g.i, mat: MAT_CLOTH, rough: 0.96, w: HW, color: (x, y, z, v) => { const j = v / (SG + 1) | 0, k = v % (SG + 1); return mulc(kc, (j >= R - 1 ? 0.75 : 1.1) * (hi && k % 3 === 0 && j > 0 ? 0.82 : 1)); } });
  }

  // ===== מגבעת שחורה: כתר עם קפל, סרט, ושוליים מעוגלים =====
  if (acc.has('hat')) {
    const SG = S(13, 10), hc = lin(L.outfit.hat || '#0d0d10'), rb = lin(L.outfit.hatBand || '#050506');
    const round = !!L.outfit.hatRound, brimF = L.outfit.hatBrim === 'up' ? 0.02 : L.outfit.hatBrim === 'flat' ? 0.002 : -0.012; // כתר עגול בלי קפל, והשוליים מלפנים (עיצוב בקיטור — player/wardrobe.js)
    const tiltB = 0.06;
    const base = []; // קו הישיבה על הראש
    for (let k = 0; k <= SG; k++) { const p = surf((k / SG) * TAU, 0.62 + 0.02 * Math.cos((k / SG) * TAU), 0.0055); base.push(p); }
    const cy = base.reduce((a, p) => a + p[1], 0) / base.length;
    const cx = 0, cz = 0.006;
    const rad = (k) => [base[k][0] - cx, base[k][2] - cz];
    const Y = (y, z) => cy + y + (z - cz) * -tiltB;
    const prof = [[0.0, 1.0], [0.004, 1.012], [0.03, 1.0], [0.0302, 0.99], [0.075, 0.955], [0.098, 0.9], [0.106, 0.8], [0.1, 0.5], [0.094, 0]];
    const pr = prof.filter((_, n) => n !== 1 && (hi || (n !== 3 && n !== 7)));
    const g = grid(pr.length - 1, SG, (j, k) => {
      const [y, s] = pr[j], [dx, dz] = rad(k);
      const front = Math.max(0, -dz / 0.1), x = dx * s, z = cz + dz * s;
      // צביטה בחזית וקפל לאורך הכתר
      const pinch = 1 - (round ? 0 : 0.16) * front * smooth(0.05, 0.1, y) * (Math.abs(x) > 0.02 ? 1 : 0.4);
      const dent = round ? 0.012 * (1 - s) * (1 - s) : -0.016 * Math.exp(-((x / 0.022) ** 2)) * smooth(0.085, 0.1, y);
      return [cx + x * pinch, Y(y + dent + (round ? 0 : 0.012) * front * smooth(0.05, 0.1, y), z), z];
    });
    addHead(g, MAT_CLOTH, (x, y, z, v) => { const j = v / (SG + 1) | 0; const [y0] = pr[j]; return y0 > 0.001 && y0 <= 0.0301 ? rb : mulc(hc, 1.25); }, 0.92);
    const BR = S(2, 1), W = L.outfit.hatWide || 0.066;
    const mk = (dy) => grid(BR, SG, (j, k) => {
      const t = j / BR, [dx, dz] = rad(k), l = Math.hypot(dx, dz), a = Math.atan2(dx, -dz);
      const w = W * t * (1 + 0.04 * Math.cos(2 * a)), z = cz + dz * (1 + w / l);
      const roll = 0.016 * t * t * Math.pow(Math.abs(Math.sin(a)), 2) + brimF * t * t * Math.max(0, Math.cos(a)) + 0.004 * t * t * Math.max(0, -Math.cos(a));
      return [dx * (1 + w / l), Y(roll + dy, z), z];
    });
    const b1 = mk(0.0012), b2 = mk(-0.0012);
    fixFacing(b1.p, b1.i, [0, 1, 0]); fixFacing(b2.p, b2.i, [0, -1, 0]);
    bld.add({ p: b1.p, i: b1.i, mat: MAT_CLOTH, rough: 0.9, color: (x, y, z, v) => mulc(hc, (v / (SG + 1) | 0) === BR ? 1.7 : 1.2), w: HW });
    bld.add({ p: b2.p, i: b2.i, mat: MAT_CLOTH, rough: 0.9, color: mulc(hc, 0.7), w: HW });
  }

  // ===== כובע קפטן / כובע שוטר / כובע מצחייה =====
  const capHat = (kind) => {
    const capt = kind === 'captain', SG = S(18, 12);
    const crownC = capt ? lin('#eceae2') : C.main, bandC = capt ? lin('#101218') : mulc(C.main, 0.5);
    const el = 0.6, base = [];
    for (let k = 0; k <= SG; k++) base.push(surf((k / SG) * TAU, el, 0.006));
    const cz = 0.006;
    const prof = [[0, 1, 0], [0.036, 1.02, 0], [0.0362, 1.03, 0], [0.056, 1.2, 0.35], [0.07, capt ? 1.36 : 1.3, 0.8], [0.078, capt ? 1.33 : 1.27, 1], [0.086, 0.9, 1], [0.088, 0, 1]];
    const pr = hi ? prof : prof.filter((_, n) => n !== 2 && n !== 3 && n !== 6);
    const g = grid(pr.length - 1, SG, (j, k) => {
      const [y, s, t] = pr[j], b = base[k], dx = b[0], dz = b[2] - cz, fr = -dz / (Math.hypot(dx, dz) || 1);
      return [dx * s, b[1] + y + t * 0.016 * fr, cz + dz * s - 0.004 * t];
    });
    addHead(g, MAT_CLOTH, (x, y, z, v) => { const j = v / (SG + 1) | 0; return pr[j][0] < 0.0361 ? bandC : mulc(crownC, 0.9 + 0.1 * smooth(0.05, 0.08, pr[j][0])); }, 0.75);
    const VN = S(12, 6);
    const vis = grid(2, VN, (j, k) => {
      const a = -1.12 + (2.24 * k) / VN, b = surf(a, el, 0.0062), t = j / 2, reach = 0.058 * Math.pow(Math.cos(a * 1.28), 0.8) * t;
      return [b[0] + Math.sin(a) * reach * 0.55, b[1] + 0.003 - 0.026 * t * t * Math.cos(a), b[2] - Math.cos(a) * reach];
    });
    fixFacing(vis.p, vis.i, [0, 1, 0]);
    both(vis, MAT_GLOSS, lin('#0b0c0e'), 0.16, lin('#0b0c0e'));
    const fp = surf(0, el, 0.006);
    const emb = blob({ c: [0, fp[1] + 0.022 + (capt ? 0.012 : 0.03), fp[2] - (capt ? 0.004 : 0.013)], r: [capt ? 0.017 : 0.013, capt ? 0.013 : 0.015, 0.004], n: capt ? 2 : 3, seg: S([8, 4], [5, 2]) });
    bld.add({ ...emb, mat: MAT_GLOSS, w: HW, rough: 0.25, color: lin(GOLD) });
    if (capt && hi) {
      for (const s of [-1, 1]) { const lf = blob({ c: [s * 0.024, fp[1] + 0.024, fp[2] - 0.001 + 0.004], r: [0.013, 0.004, 0.002], seg: [6, 2], m: rotM(0, 0, s * 0.45) }); bld.add({ ...lf, mat: MAT_GLOSS, w: HW, color: lin(GOLD) }); }
      const cd = grid(1, 12, (j, k) => { const a = -1.05 + (2.1 * k) / 12, b = surf(a, el, 0.0085); return [b[0], b[1] + 0.004 + j * 0.0065, b[2]]; });
      addHead(cd, MAT_GLOSS, lin(GOLD), 0.3);
    }
  };
  if (acc.has('captain_hat')) capHat('captain');
  if (acc.has('police_cap')) capHat('police');
  if (acc.has('cap')) {
    const SG = S(20, 10), cc = lin(L.outfit.cap || L.outfit.trim || '#1f4e79'), R = S(5, 3);
    const g = grid(R, SG, (j, k) => { const t = j / R, el = 0.52 + (Math.PI / 2 - 0.52) * Math.pow(t, 0.9); return surf((k / SG) * TAU, el, 0.006 + 0.007 * Math.sin(t * 2.4)); });
    addHead(g, MAT_CLOTH, (x, y, z, v) => mulc(cc, (v % (SG + 1)) % 4 === 0 ? 0.82 : 1), 0.9);
    const VN = S(10, 5);
    const vis = grid(2, VN, (j, k) => { const a = -0.95 + (1.9 * k) / VN, b = surf(a, 0.53, 0.0065), t = j / 2, reach = 0.068 * Math.pow(Math.cos(a * 1.45), 0.7) * t; return [b[0] + Math.sin(a) * reach * 0.35, b[1] + 0.002 - 0.018 * t * t, b[2] - Math.cos(a) * reach]; });
    fixFacing(vis.p, vis.i, [0, 1, 0]);
    both(vis, MAT_CLOTH, cc, 0.8, mulc(cc, 0.5));
  }

  // ===== אוזניות (שדרן) =====
  if (acc.has('headphones')) headset(K);

  // ===== משקפיים =====
  if (L.glasses) {
    const gc = lin(L.glasses.color || '#1d2024'), round = L.glasses.style === 'round', RS = S(10, 8);
    const eL = head.point(-0.0318, 0, -0.0772);
    const ey = eL[1] - 0.0015, nose = head.point(0, 0.002, -0.0915);
    const zf = nose[2] - 0.0035, rx = round ? 0.0205 : 0.0245, ry = round ? 0.0195 : 0.0155, pw = round ? 2 : 3.6;
    for (const sx of [-1, 1]) {
      const ex = sx * (Math.abs(eL[0]) + 0.0015);
      const P = (a, k = 1) => { const c = Math.cos(a), s = Math.sin(a), x = rx * k * Math.sign(c) * Math.pow(Math.abs(c), 2 / pw), y = ry * k * Math.sign(s) * Math.pow(Math.abs(s), 2 / pw); return [ex + x, ey + y, zf + 0.0055 * Math.max(0, (x * sx) / rx + 0.2)]; };
      const path = []; for (let k = 0; k <= RS; k++) path.push({ c: P((k / RS) * TAU), rs: round ? 0.0013 : 0.0019, ru: round ? 0.0013 : 0.0017 });
      const fr = tube(path, 3, [0, 0, 1], { capEnd: false, n: 2 });
      bld.add({ ...fr, mat: MAT_GLOSS, rough: 0.3, w: HW, color: gc });
      const ear = head.point(sx * 0.074, 0.004, 0.012), o = P(sx > 0 ? 0.25 : Math.PI - 0.25);
      const tr = []; for (let k = 0; k <= 4; k++) { const t = k / 4; tr.push({ c: [o[0] + (ear[0] + sx * 0.004 - o[0]) * Math.pow(t, 0.5), o[1] + (ear[1] + 0.004 - o[1]) * t - 0.012 * smooth(0.85, 1, t), o[2] + (ear[2] + 0.006 - o[2]) * t], rs: 0.0011, ru: 0.0017 }); }
      const tp = tube(tr, 4, [1, 0, 0], { n: 2.5 });
      bld.add({ ...tp, mat: MAT_GLOSS, rough: 0.3, w: HW, color: gc });
    }
    const br = []; for (let k = 0; k <= 4; k++) { const t = -1 + k / 2; br.push({ c: [t * (Math.abs(eL[0]) - rx + 0.002), ey + 0.003 + 0.0035 * (1 - t * t), zf - 0.0012], rs: 0.0013, ru: 0.0013 }); }
    bld.add({ ...tube(br, 4, [0, 0, 1], { n: 2 }), mat: MAT_GLOSS, rough: 0.3, w: HW, color: gc });
  }

  // ===== אף אדום (ליצן רפואי) =====
  if (acc.has('clown_nose')) {
    const n0 = head.point(0, -0.032, -0.113);
    const nose = blob({ c: [n0[0], n0[1], n0[2]], r: [0.0165, 0.0158, 0.0155], seg: S([14, 9], [7, 5]) });
    bld.add({ ...nose, mat: MAT_GLOSS, rough: 0.22, w: HW, color: lin('#d21f1b') });
  }

  // ===== צעיף: שתי כריכות ושני קצוות =====
  if (acc.has('scarf')) {
    const sc = C.trim, dk = mulc(C.trim, 0.72), SG = S(11, 8);
    for (const [y0, r0, w0] of [[1.507, 0.083, 0.02], [1.535, 0.076, 0.0175]]) {
      const ring = []; for (let k = 0; k <= SG; k++) { const a = (k / SG) * TAU; ring.push({ c: [Math.sin(a) * r0 * 1.04, y0 + 0.012 * Math.cos(a) * -1 + 0.012 * Math.cos(a) * 0 - 0.01 * Math.max(0, Math.cos(a)), 0.016 - Math.cos(a) * r0], rs: w0, ru: 0.0125 }); }
      const t = tube(ring, 5, [0, 1, 0], { capEnd: false, n: 2.2 });
      let vi = 0;
      bld.add({ ...t, mat: MAT_CLOTH, rough: 0.96, w: [[B.neck, 0.55], [B.chest, 0.45]], color: () => { const k = (vi++ / 5 | 0); return k % 3 === 0 ? dk : sc; } });
    }
    for (const sx of [-1, 1]) {
      const y1 = sx < 0 ? 1.1 : 1.16, NY = S(5, 4);
      const g = grid(NY, 3, (j, k) => { const t = j / NY, y = 1.5 + (y1 - 1.5) * t, x = sx * (0.034 + 0.014 * t) + (k - 1.5) * 0.017; return [x, y, torsoFront(x * 0.9, Math.min(y, 1.46)) - 0.011 - 0.006 * Math.sin((k / 3) * Math.PI) - 0.004 * Math.sin(t * 9 + k)]; });
      fixFacing(g.p, g.i, [0, 0, -1]);
      const col = (x, y) => (y < y1 + 0.02 ? mixc(sc, [1, 1, 1], 0.25) : Math.sin(y * 150) > 0.72 ? dk : sc);
      bld.add({ p: g.p, i: g.i, mat: MAT_CLOTH, rough: 0.96, color: col, w: (x, y) => tw(y) });
      bld.add({ p: g.p.slice(), i: flip(g.i), mat: MAT_CLOTH, rough: 0.96, color: mulc(sc, 0.5), w: (x, y) => tw(y) });
    }
  }

  // ===== ממחטה בכיס הז'קט =====
  if (acc.has('pocket_square') && hi) {
    const y = 1.346, x = -0.0975;
    const sq = blob({ c: [x, y, torsoFront(x, y) - 0.003], r: [0.018, 0.011, 0.003], n: 2, seg: [8, 3], deform: (px, py, pz) => [px, py + 0.007 * Math.abs(Math.sin(px * 260)), pz] });
    bld.add({ ...sq, mat: MAT_CLOTH, w: CW, color: mixc(C.trim, [1, 1, 1], 0.35) });
  }

  // ===== שעון =====
  if (acc.has('watch')) {
    const x = -DIM.shoulderX, y = DIM.wristY + 0.012, W = [[B.foreArmL, 0.55], [B.handL, 0.45]];
    const band = loft([0, 1].map((j) => ({ c: [x, y - 0.006 + j * 0.012, 0.01], rx: 0.0225, rf: 0.0275, rb: 0.0275, n: 2 })), S(12, 6));
    bld.add({ ...band, mat: MAT_GLOSS, rough: 0.45, w: W, color: lin('#2a1c14') });
    if (hi) {
      const face = blob({ c: [x - 0.0225, y, 0.01], r: [0.0042, 0.0145, 0.0145], n: 2.4, seg: [10, 4] });
      bld.add({ ...face, mat: MAT_GLOSS, rough: 0.2, w: W, color: (px, py, pz) => (Math.hypot(py - y, pz - 0.01) < 0.0095 ? lin('#f0efe9') : lin('#b9bcc0')) });
    }
  }

  // ===== תג וכותפות =====
  if (acc.has('badge')) {
    const x = -0.082, y = 1.378;
    const b = blob({ c: [x, y, torsoFront(x, y) - 0.004], r: [0.016, 0.0195, 0.0035], n: 3, seg: S([10, 4], [5, 2]), deform: (px, py, pz) => [px * (1 - 0.4 * smooth(0.0, -0.019, py)), py, pz] });
    bld.add({ ...b, mat: MAT_GLOSS, rough: 0.25, w: CW, color: lin(GOLD) });
    if (L.outfit.top === 'police_uniform') for (const sx of [-1, 1]) {
      const ep = blob({ c: [sx * 0.128, 1.4695, 0.012], r: [0.042, 0.0045, 0.022], n: 3.4, seg: S([8, 3], [5, 2]), m: rotM(0, 0, sx * -0.4) });
      bld.add({ ...ep, mat: MAT_CLOTH, w: CW, color: lin('#16213a') });
      if (hi) for (const d of [0.118, 0.14]) { const st = blob({ c: [sx * d, 1.4755 - (d - 0.118) * 0.42, 0.012], r: [0.0055, 0.0025, 0.0055], seg: [5, 2] }); bld.add({ ...st, mat: MAT_GLOSS, w: CW, color: lin(GOLD) }); }
    }
  }

  // ===== מכשיר קשר על הכתף =====
  if (acc.has('radio')) {
    const x = 0.1, y = 1.402, z = torsoFront(x, y) - 0.013;
    bld.add({ ...blob({ c: [x, y, z], r: [0.0165, 0.029, 0.0105], n: 4.5, seg: S([8, 4], [5, 2]) }), mat: MAT_GLOSS, rough: 0.5, w: CW, color: lin('#17181b') });
    bld.add({ ...tube([{ c: [x + 0.009, y + 0.026, z], rs: 0.0028, ru: 0.0028 }, { c: [x + 0.01, y + 0.062, z + 0.003], rs: 0.002, ru: 0.002 }], 5, [1, 0, 0]), mat: MAT_GLOSS, rough: 0.5, w: CW, color: lin('#101113') });
    if (hi) { const w = []; for (let k = 0; k <= 6; k++) { const t = k / 6, xx = x + 0.02 * t, yy = y - 0.03 - 0.22 * t; w.push({ c: [xx, yy, torsoFront(xx, yy) - 0.005 - 0.004 * Math.sin(t * 9)], rs: 0.0022, ru: 0.0022 }); } bld.add({ ...tube(w, 4, [1, 0, 0]), mat: MAT_CLOTH, w: (px, py) => tw(py), color: lin('#101113') }); }
  }

  // ===== כתפיות =====
  if (acc.has('suspenders')) for (const sx of [-1, 1]) {
    const a = [], b = [];
    for (let y = 1.03; y <= 1.462; y += 0.036) { a.push([sx * (0.082 + 0.012 * (y - 1.03) / 0.43), y]); b.push([sx * (0.03 + 0.15 * (y - 1.03)), y]); }
    strip(a, 0.012, { lift: 0.0032, color: C.trim });
    strip(b, 0.012, { lift: 0.0032, back: true, color: mulc(C.trim, 0.9) });
    if (hi) { const c = blob({ c: [sx * 0.082, 1.045, torsoFront(0.082, 1.045) - 0.0045], r: [0.009, 0.011, 0.003], n: 3, seg: [6, 2] }); bld.add({ ...c, mat: MAT_GLOSS, w: () => tw(1.04), color: lin('#c9ccd0') }); }
  }

  // ===== ציצית: ארבע קבוצות חוטים שיוצאות מתחת לחולצה, תלויות חופשי ומתנועעות עם הירך =====
  if (acc.has('tzitzit')) {
    // (r7-look) חוט בעובי של ממש: חוטים של 3 מ"מ היו דקים מפיקסל מרחק המשחק, ונראו כקווים לבנים שבורים ליד הכיסים.
    // עכשיו גדיל כרוך אחד, ומתחתיו שני ענפים עבים שיורדים צמודים ונפרדים רק בקצה — רצוף גם מ-6 מ', ובפחות משולשים
    const col = [0.72, 0.70, 0.64], M = q.hand === 2 ? 4 : S(3, 2);
    for (const sx of [-1, 1]) for (const [a0, len] of [[0.74, 0.17], [2.5, 0.19]]) {
      const th = sx < 0 ? B.thighL : B.thighR, W = (x, y) => { const w = 0.75 * smooth(1.0, 0.86, y); return [[B.hips, 1 - w], [th, w]]; };
      const at = (y, da, out) => { const p = ringAt(bodyAt(Math.max(0.93, y)), sx * (a0 + da), out); return [p[0], y, p[1]]; };
      for (let t = 0; t < (hi ? 2 : 1); t++) {
        const path = [], sg = t ? 1 : -1;
        for (let k = 0; k <= M; k++) {
          const f = k / M, y = 0.972 - (len - 0.045) * (t ? 0.9 : 1) * f, R = 0.0044 * (1 - 0.30 * f);
          path.push({ c: at(y, sg * (0.018 + 0.034 * f * f) * (hi ? 1 : 0), 0.011 + 0.013 * f + 0.003 * Math.sin(f * 5 + t * 2)), rs: R, ru: R });
        }
        bld.add({ ...tube(path, 4, [1, 0, 0]), mat: MAT_CLOTH, rough: 0.95, color: (x, y) => mulc(col, 0.86 + 0.14 * Math.sin(y * 260 + t * 2)), w: W });
      }
      // הגדיל הכרוך: עבה יותר, עם כריכות
      const kn = []; for (let k = 0; k <= 4; k++) { const y = 1.018 - 0.05 * k / 4, R = k === 4 ? 0.0066 : 0.0054; kn.push({ c: at(y, 0, 0.009 + 0.0008 * k), rs: R, ru: R }); }
      if (hi) bld.add({ ...tube(kn, 5, [1, 0, 0]), mat: MAT_CLOTH, rough: 0.95, color: (x, y) => mulc(col, 0.80 + 0.26 * ((Math.round((1.018 - y) / 0.0125) & 1) ? 1 : 0)), w: W });
    }
  }

  // ===== שפופרת שרטוטים על הגב, רצועה אלכסונית על החזה =====
  if (acc.has('blueprint_tube')) {
    const a = [0.1, 0.98], b = [-0.12, 1.48], n = S(5, 3), path = [];
    for (let k = 0; k <= n; k++) { const t = k / n; path.push({ c: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, torsoBack(0.06, 1.3) + 0.046], rs: 0.038, ru: 0.038 }); }
    path.unshift({ ...path[0], c: [path[0].c[0] + 0.002, path[0].c[1] - 0.004, path[0].c[2]], rs: 0.001, ru: 0.001 });
    const tb = tube(path, S(14, 7), [0, 0, 1], { bulge: 0.02, n: 2 });
    bld.add({ ...tb, mat: MAT_GLOSS, rough: 0.55, w: () => tw(1.25), color: (x, y) => (y < a[1] + 0.05 || y > b[1] - 0.05 ? lin('#23262d') : lin('#bfa676')) });
    const st = []; for (let k = 0; k <= 9; k++) { const t = k / 9; st.push([0.15 - 0.27 * t, 1.43 - 0.38 * t]); }
    strip(st, 0.0125, { lift: 0.004, color: lin('#23262d') });
  }

  // ===== תיק גב של ילד: גוף, כיס קדמי, ושתי רצועות על הכתפיים =====
  if (acc.has('backpack')) {
    const bc = lin(L.outfit.bag || '#2b62b8'), z = torsoBack(0, 1.27), bag = (c, r, col, n) => bld.add({ ...blob({ c, r, n, seg: S([10, 7], [6, 4]) }), mat: MAT_CLOTH, rough: 0.8, w: () => tw(1.27), color: col });
    bag([0, 1.265, z + 0.062], [0.132, 0.178, 0.066], bc, 3.6);
    bag([0, 1.19, z + 0.126], [0.1, 0.078, 0.022], mulc(bc, 0.72), 3.6);
    if (hi) bag([0, 1.385, z + 0.118], [0.075, 0.008, 0.012], lin('#e8c04a'), 3);
    for (const sx of [-1, 1]) {
      const f = [], b = [];
      for (let y = 1.13; y <= 1.462; y += 0.036) f.push([sx * (0.104 - 0.012 * (y - 1.13) / 0.33), y]);
      for (let y = 1.38; y <= 1.462; y += 0.027) b.push([sx * 0.09, y]);
      strip(f, 0.017, { lift: 0.005, color: mulc(bc, 0.8) }); strip(b, 0.017, { lift: 0.005, back: true, color: mulc(bc, 0.8) });
    }
  }

  // ===== אופה: סינר לבן מהחזה עד מעל הברך, וכובע גבוה =====
  if (acc.has('apron')) {
    const ac = lin(L.outfit.apron || '#fbfaf5'), R = S(12, 6), W = S(8, 4);
    const g = grid(R, W, (j, k) => {
      const y = 1.375 - 0.66 * (j / R), top = smooth(1.12, 1.2, y), half = 0.158 - 0.075 * top, x = -half + (2 * half * k) / W, yy = Math.max(0.95, y);
      return [x, y, torsoFront(x, yy) - 0.009 - 0.02 * smooth(0.95, 0.72, y)];
    });
    fixFacing(g.p, g.i, [0, 0, -1]);
    const wf = (x, y) => (y > 0.98 ? tw(y) : [[B.hips, 1]]);
    bld.add({ p: g.p, i: g.i, mat: MAT_CLOTH, rough: 0.95, color: (x, y) => mulc(ac, Math.abs(y - 1.035) < 0.022 ? 0.82 : 1), w: wf });
    bld.add({ p: g.p.slice(), i: flip(g.i), mat: MAT_CLOTH, rough: 0.95, color: mulc(ac, 0.75), w: wf });
  }
  if (acc.has('baker_hat')) {
    const hc = lin('#fbfaf5'), SG = S(20, 10);
    const band = grid(2, SG, (j, k) => { const p = surf((k / SG) * TAU, 0.6, 0.008); return [p[0], p[1] + 0.05 * (j / 2), p[2]]; });
    addHead(band, MAT_CLOTH, hc, 0.95);
    const t = surf(0, Math.PI / 2, 0);
    bld.add({ ...blob({ c: [0, t[1] + 0.045, t[2] + 0.012], r: [0.112, 0.062, 0.118], n: 2.3, seg: S([16, 9], [8, 5]), deform: (x, y, z) => { const q = hi ? 1 + 0.05 * Math.sin(Math.atan2(x, z) * 9) : 1; return [x * q, y, z * q]; } }), mat: MAT_CLOTH, rough: 0.95, w: HW, color: hc });
  }

  // ===== סמרטוט בכיס האחורי (מכונאי) =====
  if (acc.has('rag')) {
    const x = 0.095, y = 0.915, r = bodyAt(0.95), z = r[4] + r[3];
    const g = blob({ c: [x, y, z - 0.012], r: [0.032, 0.065, 0.006], n: 2.4, seg: S([8, 6], [4, 3]), deform: (px, py, pz) => [px + 0.007 * Math.sin(py * 80), py, pz + 0.005 * Math.sin(px * 130 + py * 30) - 0.25 * Math.max(0, -py) * 0.1] });
    bld.add({ ...g, mat: MAT_CLOTH, w: [[B.hips, 0.6], [B.thighR, 0.4]], color: (px, py) => mulc(lin('#b03a2a'), Math.sin(py * 260) > 0.6 ? 1.5 : 0.95) });
  }

  // ===== מפתח ברגים בכיס הצד =====
  if (acc.has('wrench')) {
    const x = 0.178, y = 0.9, W = [[B.hips, 0.5], [B.thighR, 0.5]], c = lin('#a9adb2');
    bld.add({ ...blob({ c: [x, y, -0.02], r: [0.0035, 0.075, 0.008], n: 3.5, seg: [6, 3] }), mat: MAT_GLOSS, w: W, color: c });
    bld.add({ ...blob({ c: [x, y + 0.08, -0.02], r: [0.0048, 0.017, 0.019], n: 2.5, seg: S([10, 4], [5, 2]), deform: (px, py, pz) => [px, py - 0.012 * gauss(pz, 0.006) * (py > 0 ? 1 : 0), pz] }), mat: MAT_GLOSS, w: W, color: c });
  }

  // ===== עט בכיס החזה =====
  if (acc.has('pen') && hi) {
    const x = -0.062, y = 1.362;
    bld.add({ ...blob({ c: [x, y, torsoFront(x, y) - 0.0045], r: [0.0032, 0.022, 0.0032], seg: [5, 2] }), mat: MAT_GLOSS, w: CW, color: lin('#1e3f7a') });
  }
  void MAT_SKIN; void F; void frontZ;
}

// אוזניות. behind — הקשת מאחורי העורף ולא מעל הראש (יוסף: לא נוגעת בכיפה, בשיער ובכובעים מהחנות)
export function headset({ bld, B, C, q, head }, { behind = false, accent = C.trim } = {}) {
  const hi = q.detail, S = (a, b) => (hi ? a : b), HW = [[B.head, 1]], surf = head.surf;
  const dark = lin('#23262c'), N = S(12, 8), path = [];
  const e0 = surf(Math.PI / 2, 0.0, 0.0);
  if (behind) for (let k = 0; k <= N; k++) {
    const u = (k / N) * 2 - 1, t = Math.abs(u), p = surf(Math.PI * (1 + u / 2), -0.34 * smooth(1, 0.45, t), 0.012); // מאוזן לאוזן, דרך העורף
    path.push({ c: [p[0] + Math.sign(-u) * 0.017 * smooth(0.6, 1, t), p[1] - 0.012 * smooth(0.45, 1, t), p[2] + 0.014 * smooth(0.6, 1, t)], rs: 0.007, ru: 0.0035 });
  } else for (let k = 0; k <= N; k++) {
    const a = -Math.PI / 2 + (Math.PI * k) / N; // מאוזן לאוזן
    const el = Math.max(0.05, Math.PI / 2 - Math.abs(a)), p = surf(a < 0 ? -Math.PI / 2 : Math.PI / 2, el, 0.012);
    const t = Math.abs(a) / (Math.PI / 2);
    path.push({ c: [Math.sign(a || 1) * Math.max(Math.abs(p[0]), t > 0.8 ? Math.abs(e0[0]) + 0.02 : 0), p[1], 0.012], rs: 0.0125, ru: 0.004 });
  }
  const band = tube(path, 6, behind ? [0, 1, 0] : [0, 0, 1], { capEnd: false, n: 3 });
  bld.add({ ...band, mat: MAT_GLOSS, rough: 0.4, w: HW, color: mulc(dark, 1.15) });
  for (const sx of [-1, 1]) {
    const x = Math.abs(e0[0]);
    const cup = blob({ c: [sx * (x + 0.027), e0[1] - 0.012, 0.014], r: [0.0135, 0.036, 0.031], n: 2.8, seg: S([10, 5], [6, 3]) });
    bld.add({ ...cup, mat: MAT_GLOSS, rough: 0.35, w: HW, color: (px) => (Math.abs(px) > x + 0.036 ? mixc(dark, accent, 0.55) : dark) });
    const cu = blob({ c: [sx * (x + 0.012), e0[1] - 0.012, 0.014], r: [0.011, 0.037, 0.032], n: 2.6, seg: S([8, 3], [5, 2]) });
    bld.add({ ...cu, mat: MAT_CLOTH, rough: 0.8, w: HW, color: lin('#101114') });
  }
}
