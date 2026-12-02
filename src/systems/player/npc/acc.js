// אביזרים של דמויות הסיפור — חלק מהרשת של הדמות (אותם 3 חומרים, בלי קריאות ציור נוספות).
// כל אביזר צמוד לעצם אחת (או לשרשרת הגוף): כיפה, אוזניות, כובע קפטן, כובע שוטר, משקפיים, אף אדום, צעיף, עניבה,
// ממחטה בכיס, שעון, תג, מכשיר קשר, כתפיות, סמרטוט, עט, מפתח ברגים, שפופרת שרטוטים עם רצועה.
import * as THREE from 'three';
import { MAT_CLOTH, MAT_SKIN, MAT_GLOSS, smooth, gauss, lin, mixc, mulc, loft, blob, rotM, applyM, fixWindingRadial } from './mesh.js';
import { DIM } from '../character.js';

const GOLD = '#d6b25a';

export function addAccessories(K) {
  const { bld, B, C, L, q, acc, HC, HR, headPoint, faceZ, torsoFront, torsoBack, tw, strip, patch, age, headW } = K;
  const hiSeg = q.detail;
  const S = (a, b) => (hiSeg ? a : b);

  // טבעת סביב הראש בגובה el (מנורמל), במרחק נוסף d — לכובעים ולאוזניות
  const headRing = (el, d, seg, dy = 0) => {
    const pts = [];
    for (let k = 0; k < seg; k++) {
      const az = (k / seg) * Math.PI * 2;
      const p = headPoint(az, el);
      const dx = p[0] - HC[0], dz = p[2] - HC[2];
      const l = Math.hypot(dx, dz) || 1;
      pts.push([HC[0] + dx * (1 + d / l), p[1] + dy, HC[2] + dz * (1 + d / l)]);
    }
    return pts;
  };
  const ringsFromPts = (list) => {
    // list: [[pts, color], ...] → רשת אחת (כל הטבעות באותו מספר נקודות)
    const p = [], idx = [], cols = [];
    const seg = list[0][0].length;
    for (const [pts, col] of list) for (const pt of pts) { p.push(pt[0], pt[1], pt[2]); cols.push(col); }
    for (let j = 0; j < list.length - 1; j++) for (let k = 0; k < seg; k++) {
      const a = j * seg + k, b = j * seg + ((k + 1) % seg), c = (j + 1) * seg + k, d = (j + 1) * seg + ((k + 1) % seg);
      idx.push(a, c, b, b, c, d);
    }
    return { p, i: idx, cols };
  };
  const addRadial = (part, mat, center, w = headW) => {
    fixWindingRadial(part.p, part.i, center);
    let vi = 0;
    bld.add({ p: part.p, i: part.i, mat, w, color: () => part.cols[vi++] });
  };
  // דיסק (מכסה) בגובה y מעל טבעת נקודות
  const disc = (pts, col, mat, w = headW, up = 1) => {
    const p = [], idx = [];
    let cx = 0, cy = 0, cz = 0;
    for (const pt of pts) { p.push(...pt); cx += pt[0]; cy += pt[1]; cz += pt[2]; }
    const n = pts.length;
    p.push(cx / n, cy / n + 0.002 * up, cz / n);
    for (let k = 0; k < n; k++) idx.push(k, (k + 1) % n, n);
    // כיוון כלפי מעלה/מטה
    const ax = p[3] - p[0], ay = p[4] - p[1], az = p[5] - p[2];
    const bx = p[n * 3] - p[0], by = p[n * 3 + 1] - p[1], bz = p[n * 3 + 2] - p[2];
    const ny = az * bx - ax * bz;
    if (ny * up < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
    bld.add({ p, i: idx, mat, w, color: col });
  };

  // ===== כיפה =====
  if (acc.has('kippah') && !acc.has('captain_hat') && !acc.has('police_cap')) {
    const kp = [], ki = [];
    const tilt = acc.has('headphones') ? 1.0 : 1.15; // מתחת לקשת האוזניות — מעט אחורה
    const d0 = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt));
    const t1 = new THREE.Vector3(1, 0, 0), t2 = new THREE.Vector3().crossVectors(d0, t1);
    const R = S(4, 2), SS = S(20, 10);
    const lift = L.hair.style === 'curly' ? 0.026 : L.hair.style === 'bald_ring' ? 0.004 : 0.017;
    for (let r = 0; r <= R; r++) for (let k = 0; k < SS; k++) {
      const ang = (0.5 * r) / R, ph = (k / SS) * Math.PI * 2;
      const d = d0.clone().multiplyScalar(Math.cos(ang)).addScaledVector(t1, Math.cos(ph) * Math.sin(ang)).addScaledVector(t2, Math.sin(ph) * Math.sin(ang));
      const pp = headPoint(Math.atan2(d.x, d.z), Math.asin(d.y));
      const s2 = 1 + (lift - 0.004 * (r / R)) / Math.hypot(pp[0] - HC[0], pp[1] - HC[1], pp[2] - HC[2]);
      kp.push(HC[0] + (pp[0] - HC[0]) * s2, HC[1] + (pp[1] - HC[1]) * s2, HC[2] + (pp[2] - HC[2]) * s2);
    }
    for (let r = 0; r < R; r++) for (let k = 0; k < SS; k++) {
      const a = r * SS + k, b = r * SS + ((k + 1) % SS), c = (r + 1) * SS + k, d = (r + 1) * SS + ((k + 1) % SS);
      ki.push(a, b, c, b, d, c);
    }
    fixWindingRadial(kp, ki, HC);
    let vi = 0;
    bld.add({ p: kp, i: ki, mat: MAT_CLOTH, w: headW, color: () => { const r = Math.floor(vi++ / SS); return mulc(C.kippah, r === R ? 0.8 : 1 + 0.15 * (r === R - 1 ? 1 : 0)); } });
  }

  // ===== אוזניות (שדרן) =====
  if (acc.has('headphones')) {
    const dark = lin('#2a2d33'), pad = lin('#141518'), accent = C.trim;
    // קשת מעל הראש: מאוזן לאוזן במישור X–Y (מעט אחורה)
    const seg = S(16, 8);
    const rings = [];
    const zc = 0.012, ry = HR[1] + 0.03, rx = HR[0] + 0.022;
    for (let k = 0; k <= seg; k++) {
      const a = -Math.PI / 2 + (Math.PI * k) / seg;
      const cx = Math.sin(a) * rx, cy = HC[1] + 0.005 + Math.cos(a) * ry * (0.62 + 0.38 * Math.cos(a) ** 0.5);
      rings.push({ c: [cx, cy, zc], a: [Math.cos(a), -Math.sin(a), 0], b: [0, 0, 1], rx: 0.0042, rf: 0.012, rb: 0.012, n: 3 });
    }
    const band = loft(rings, 6, { capStart: true, capEnd: true });
    bld.add({ ...band, mat: MAT_GLOSS, w: headW, color: (x, y) => (y > HC[1] + 0.1 ? mulc(dark, 1.1) : dark) });
    for (const sx of [-1, 1]) {
      const cup = blob({ c: [sx * (HR[0] + 0.019), HC[1] - 0.004, zc], r: [0.016, 0.038, 0.032], n: 2.6, seg: S([10, 6], [6, 3]) });
      bld.add({ ...cup, mat: MAT_GLOSS, w: headW, color: (x) => (Math.abs(x) > HR[0] + 0.03 ? mixc(dark, accent, 0.35) : dark) });
      const cush = blob({ c: [sx * (HR[0] + 0.006), HC[1] - 0.004, zc], r: [0.007, 0.034, 0.029], n: 2.4, seg: S([8, 4], [5, 2]) });
      bld.add({ ...cush, mat: MAT_CLOTH, w: headW, color: pad });
    }
  }

  // ===== כובע קפטן / כובע שוטר =====
  const cap = (kind) => {
    const isCapt = kind === 'captain';
    const seg = S(22, 10);
    const crownC = isCapt ? lin('#f4f3ee') : C.main;
    const bandC = isCapt ? lin('#15171c') : mulc(C.main, 0.6);
    const base = headRing(0.28, 0.012, seg, 0.0);
    const bandTop = headRing(0.28, 0.013, seg, 0.034);
    // הכתר מתרחב למעלה וקדימה, נוטה מעט
    const expand = isCapt ? 0.03 : 0.018;
    const crown = bandTop.map((p) => {
      const dx = p[0] - HC[0], dz = p[2] - HC[2], l = Math.hypot(dx, dz) || 1;
      const front = Math.max(0, -dz / l);
      return [HC[0] + dx * (1 + expand / l), p[1] + 0.018 + 0.012 * front, HC[2] + dz * (1 + expand / l) - 0.008];
    });
    const crownTop = crown.map((p) => {
      const dx = p[0] - HC[0], dz = p[2] - HC[2] + 0.008;
      return [HC[0] + dx * 0.96, p[1] + 0.008, HC[2] + dz * 0.96 - 0.008];
    });
    const part = ringsFromPts([[base, bandC], [bandTop, bandC], [crown, crownC], [crownTop, crownC]]);
    addRadial(part, MAT_CLOTH, [HC[0], HC[1] + 0.06, HC[2]]);
    disc(crownTop, crownC, MAT_CLOTH);
    // מצחייה שחורה מבריקה
    const vp = [], vi = [];
    const VN = S(10, 5);
    for (let k = 0; k <= VN; k++) {
      const a = Math.PI - 1.05 + (2.1 * k) / VN;
      const p0 = headPoint(a, 0.28);
      const dx = p0[0] - HC[0], dz = p0[2] - HC[2], l = Math.hypot(dx, dz);
      const inner = [HC[0] + dx * (1 + 0.012 / l), p0[1] + 0.002, HC[2] + dz * (1 + 0.012 / l)];
      const reach = 0.055 * Math.cos((a - Math.PI) * 1.3);
      const outer = [inner[0] + (dx / l) * reach * 0.6, inner[1] - 0.018 * Math.cos((a - Math.PI) * 1.4), inner[2] + (dz / l) * reach];
      vp.push(...inner, ...outer);
    }
    for (let k = 0; k < VN; k++) { const a = k * 2; vi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const vpart = { p: vp, i: vi };
    bld.add({ ...vpart, mat: MAT_GLOSS, w: headW, color: lin('#0d0e10') });
    const back = { p: vp.slice(), i: vi.slice() };
    for (let k = 0; k < back.i.length; k += 3) { const t = back.i[k + 1]; back.i[k + 1] = back.i[k + 2]; back.i[k + 2] = t; }
    bld.add({ ...back, mat: MAT_GLOSS, w: headW, color: lin('#16181b') });
    // סמל בחזית
    const fp = headPoint(Math.PI, 0.28);
    const ez = fp[2] - 0.016 - (isCapt ? 0.004 : 0);
    const emb = blob({ c: [0, fp[1] + 0.03, ez], r: [isCapt ? 0.016 : 0.012, isCapt ? 0.011 : 0.013, 0.003], n: isCapt ? 2 : 3, seg: S([8, 3], [5, 2]) });
    bld.add({ ...emb, mat: MAT_GLOSS, w: headW, color: lin(GOLD) });
    if (isCapt) { // שרוך זהב מעל המצחייה
      const cord = blob({ c: [0, fp[1] + 0.008, fp[2] - 0.0125], r: [0.045, 0.0022, 0.004], seg: S([10, 2], [5, 2]),
        deform: (x, y, z) => [x, y, z + 0.022 * (x / 0.045) ** 2] });
      bld.add({ ...cord, mat: MAT_GLOSS, w: headW, color: lin(GOLD) });
    }
  };
  if (acc.has('captain_hat')) cap('captain');
  if (acc.has('police_cap')) cap('police');

  // ===== משקפיים =====
  if (L.glasses) {
    const gc = lin(L.glasses.color || '#1d2024');
    const round = L.glasses.style === 'round';
    const ey = 1.6855;
    const RS = S(14, 8);
    for (const sx of [-1, 1]) {
      const ex = sx * 0.0325;
      const ez = faceZ(ex, ey) - 0.0125;
      const rings = [];
      // מסגרת: לופט של צינור דק לאורך קו המסגרת
      const path = [];
      for (let k = 0; k <= RS; k++) {
        const a = (k / RS) * Math.PI * 2;
        let rx = round ? 0.0195 : 0.0235, ry = round ? 0.0185 : 0.0155;
        const c = Math.cos(a), s = Math.sin(a);
        const pw = round ? 2 : 4;
        const dx = rx * Math.sign(c) * Math.pow(Math.abs(c), 2 / pw), dy = ry * Math.sign(s) * Math.pow(Math.abs(s), 2 / pw);
        path.push([ex + dx, ey + dy - 0.001, ez + 0.003 * (dx * sx > 0 ? (dx * sx) / rx : 0)]);
      }
      for (let k = 0; k < path.length; k++) {
        const p0 = path[Math.max(0, k - 1)], p1 = path[Math.min(path.length - 1, k + 1)];
        const t = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
        const tl = Math.hypot(...t) || 1;
        const a = [t[0] / tl, t[1] / tl, t[2] / tl];
        // ציר שני: ניצב לכיוון ול-Z
        const bv = [a[1], -a[0], 0];
        rings.push({ c: path[k], a: [0, 0, 1], b: bv, rx: round ? 0.0016 : 0.0022, rf: 0.0014, rb: 0.0014, n: 2 });
      }
      const frame = loft(rings, 4);
      bld.add({ ...frame, mat: MAT_GLOSS, w: headW, color: gc });
      // זרוע: מהקצה החיצוני לאוזן
      const ox = ex + sx * (round ? 0.0195 : 0.0235);
      const tr = [];
      for (let k = 0; k <= 4; k++) {
        const t = k / 4;
        const x = ox + sx * (HR[0] + 0.006 - Math.abs(ox)) * Math.min(1, t * 2.2);
        tr.push({ c: [x, ey + 0.003 - 0.004 * t * t, ez + (0.012 + 0.1) * t], rx: 0.0012, rf: 0.0016, rb: 0.0016, n: 2, a: [0, 1, 0], b: [sx, 0, 0] });
      }
      const temple = loft(tr, 4);
      bld.add({ ...temple, mat: MAT_GLOSS, w: headW, color: gc });
    }
    const bridge = blob({ c: [0, ey + 0.004, faceZ(0, ey + 0.004) - 0.011], r: [0.009, 0.0014, 0.0016], seg: [6, 2],
      deform: (x, y, z) => [x, y + 0.002 * (1 - (x / 0.009) ** 2), z] });
    bld.add({ ...bridge, mat: MAT_GLOSS, w: headW, color: gc });
  }

  // ===== אף אדום (ליצן רפואי) =====
  if (acc.has('clown_nose')) {
    const ny = 1.676 + (-0.25) * 0.112 + 0.001;
    const nz = faceZ(0, ny) - 0.009;
    const nose = blob({ c: [0, ny, nz], r: [0.0155, 0.0148, 0.0145], seg: S([12, 8], [6, 4]) });
    bld.add({ ...nose, mat: MAT_GLOSS, w: headW, color: (x, y, z) => mulc(lin('#d8231f'), 1 - 0.15 * smooth(0.0, 0.012, y - ny)) });
  }

  // ===== עניבה: קשר =====
  if (acc.has('tie') && hiSeg) {
    const ky = 1.49;
    const knot = blob({ c: [0, ky, torsoFront(0, ky) - 0.012], r: [0.0115, 0.013, 0.007], n: 2.4, seg: [6, 4] });
    bld.add({ ...knot, mat: MAT_CLOTH, w: () => [[B.chest, 0.5], [B.neck, 0.5]], color: mulc(C.trim, 0.92) });
  }

  // ===== צעיף =====
  if (acc.has('scarf')) {
    const sc = C.trim, sc2 = mixc(C.trim, lin('#f1f1ee'), 0.6);
    const seg = S(16, 8);
    const rings = [];
    for (const [y, r] of [[1.468, 0.086], [1.49, 0.088], [1.515, 0.082], [1.535, 0.075]]) rings.push({ c: [0, y, 0.016], rx: r * 1.08, rf: r * 1.02, rb: r, n: 2.2 });
    const wrap = loft(rings, seg);
    bld.add({ ...wrap, mat: MAT_CLOTH, w: (x, y) => [[B.neck, 0.6], [B.chest, 0.4]], color: (x, y) => (Math.abs(y - 1.49) < 0.006 ? sc2 : sc) });
    // שני קצוות תלויים לפני החזה (מעל הז'קט)
    for (const sx of [-1, 1]) {
      const path = [];
      for (let y = 1.47; y >= (sx < 0 ? 1.06 : 1.1); y -= 0.035) path.push([sx * (0.052 + 0.01 * (1.47 - y)), y]);
      strip(path, 0.024, { lift: 0.0085, color: (x, y) => (y < 1.13 && Math.sin(y * 260) > 0.3 ? sc2 : sc) });
    }
  }

  // ===== ממחטה בכיס הז'קט =====
  if (acc.has('pocket_square') && hiSeg) {
    const y = 1.345, x = -0.095;
    const sq = blob({ c: [x, y, torsoFront(x, y) - 0.004], r: [0.016, 0.009, 0.003], n: 2, seg: [6, 3],
      deform: (px, py, pz) => [px, py + 0.006 * Math.abs(Math.sin(px * 280)), pz] });
    bld.add({ ...sq, mat: MAT_CLOTH, w: () => [[B.chest, 1]], color: mixc(C.trim, lin('#ffffff'), 0.25) });
  }

  // ===== שעון =====
  if (acc.has('watch')) {
    const x = -DIM.shoulderX, y = DIM.wristY + 0.028;
    const band = loft([0, 1, 2].map((j) => ({ c: [x, y - 0.007 + j * 0.007, 0.01], rx: 0.028, rf: 0.025, rb: 0.025, n: 2 })), S(10, 6));
    bld.add({ ...band, mat: MAT_GLOSS, w: () => [[B.foreArmL, 0.7], [B.handL, 0.3]], color: lin('#b9bcc0') });
    const face = blob({ c: [x - 0.026, y, 0.01], r: [0.003, 0.012, 0.012], seg: [8, 3] });
    bld.add({ ...face, mat: MAT_GLOSS, w: () => [[B.foreArmL, 0.7], [B.handL, 0.3]], color: lin('#20252c') });
  }

  // ===== תג משטרה =====
  if (acc.has('badge')) {
    const x = -0.082, y = 1.375;
    const b = blob({ c: [x, y, torsoFront(x, y) - 0.005], r: [0.016, 0.019, 0.003], n: 3, seg: S([8, 3], [5, 2]),
      deform: (px, py, pz) => [px * (1 - 0.35 * smooth(0.0, -0.019, py)), py, pz] });
    bld.add({ ...b, mat: MAT_GLOSS, w: () => [[B.chest, 1]], color: lin(GOLD) });
    // כותפות
    for (const sx of [-1, 1]) {
      const ep = blob({ c: [sx * 0.13, 1.468, 0.012], r: [0.052, 0.006, 0.026], n: 3, seg: S([8, 3], [5, 2]), m: rotM(0, 0, sx * -0.22) });
      bld.add({ ...ep, mat: MAT_CLOTH, w: () => [[B.chest, 1]], color: mulc(lin('#1f2c44'), 1) });
      const st = blob({ c: [sx * 0.15, 1.47, -0.004], r: [0.007, 0.004, 0.007], seg: [5, 2] });
      bld.add({ ...st, mat: MAT_GLOSS, w: () => [[B.chest, 1]], color: lin(GOLD) });
    }
  }

  // ===== מכשיר קשר על הכתף =====
  if (acc.has('radio')) {
    const x = 0.105, y = 1.42;
    const r = blob({ c: [x, y, torsoFront(x, y) - 0.016], r: [0.016, 0.03, 0.011], n: 3.5, seg: S([8, 4], [5, 2]) });
    bld.add({ ...r, mat: MAT_GLOSS, w: () => [[B.chest, 1]], color: lin('#18191c') });
    const ant = blob({ c: [x + 0.008, y + 0.045, torsoFront(x, y) - 0.016], r: [0.0028, 0.018, 0.0028], seg: [5, 2] });
    bld.add({ ...ant, mat: MAT_GLOSS, w: () => [[B.chest, 1]], color: lin('#101113') });
  }

  // ===== כתפיות =====
  if (acc.has('suspenders')) {
    for (const sx of [-1, 1]) {
      const path = [];
      for (let y = 1.03; y <= 1.47; y += 0.04) path.push([sx * (0.08 + 0.01 * (y - 1.03)), y]);
      strip(path, 0.0115, { lift: 0.0032, color: C.trim });
      const bp = [];
      for (let y = 1.03; y <= 1.47; y += 0.04) bp.push([sx * (0.03 + 0.11 * (y - 1.03)), y]);
      strip(bp, 0.0115, { lift: 0.0032, back: true, color: mulc(C.trim, 0.9) });
    }
  }

  // ===== שפופרת שרטוטים על הגב, רצועה אלכסונית על החזה =====
  if (acc.has('blueprint_tube')) {
    const a = [0.1, 0.98], b = [-0.12, 1.48];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const rings = [];
    const n = S(6, 3);
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
      const z = torsoBack(x, y) + 0.046;
      rings.push({ c: [x, y, z], a: [Math.cos(0.42), Math.sin(0.42), 0], b: [0, 0, 1], rx: 0.04, rf: 0.04, rb: 0.04, n: 2, col: k === 0 || k === n ? 'cap' : 'tube' });
    }
    // לאורך הציר — הטבעות ניצבות לציר
    const ax = [(b[0] - a[0]) / len, (b[1] - a[1]) / len, 0];
    for (const r of rings) { r.a = [ax[1], -ax[0], 0]; r.b = [0, 0, 1]; }
    const tube = loft(rings, S(12, 6), { capStart: true, capEnd: true });
    bld.add({ ...tube, mat: MAT_GLOSS, w: () => tw(1.25), color: (x, y) => (Math.abs(y - a[1]) < 0.04 || Math.abs(y - b[1]) < 0.04 ? lin('#2c3038') : lin('#c9b48a')) });
    const path = [];
    for (let k = 0; k <= 8; k++) { const t = k / 8; path.push([0.15 - 0.27 * t, 1.42 - 0.38 * t]); }
    strip(path, 0.011, { lift: 0.004, color: lin('#2c3038') });
  }

  // ===== סמרטוט בכיס האחורי (מכונאי) =====
  if (acc.has('rag')) {
    const x = 0.095, y = 0.93;
    const r = blob({ c: [x, y, torsoBack(x, 0.95) + 0.006], r: [0.03, 0.055, 0.006], n: 2.2, seg: S([6, 5], [4, 3]),
      deform: (px, py, pz) => [px + 0.006 * Math.sin(py * 90), py, pz + 0.004 * Math.sin(px * 120)] });
    bld.add({ ...r, mat: MAT_CLOTH, w: () => [[B.hips, 1]], color: (px, py) => mulc(lin('#b8402f'), 0.85 + 0.15 * Math.sin(py * 200)) });
  }

  // ===== מפתח ברגים בכיס הצד =====
  if (acc.has('wrench')) {
    const x = 0.168, y = 0.92;
    const shaft = blob({ c: [x + 0.012, y, -0.02], r: [0.004, 0.07, 0.009], n: 3, seg: [5, 3] });
    bld.add({ ...shaft, mat: MAT_GLOSS, w: () => [[B.hips, 1]], color: lin('#a9adb2') });
    const head = blob({ c: [x + 0.012, y + 0.075, -0.02], r: [0.005, 0.018, 0.02], n: 2.5, seg: [6, 3] });
    bld.add({ ...head, mat: MAT_GLOSS, w: () => [[B.hips, 1]], color: lin('#a9adb2') });
  }

  // ===== עט בכיס החזה =====
  if (acc.has('pen') && hiSeg) {
    const x = -0.09, y = 1.35;
    const pen = blob({ c: [x, y, torsoFront(x, y) - 0.007], r: [0.0035, 0.024, 0.0035], seg: [5, 2] });
    bld.add({ ...pen, mat: MAT_GLOSS, w: () => [[B.chest, 1]], color: lin('#1e3f7a') });
  }
}
