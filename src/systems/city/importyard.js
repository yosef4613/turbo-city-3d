// מגרש היבוא (r9-import) — מה שעומד: אספלט וכביש גישה, שורות ומספרים, גדר ושערים, ביתן, דלפק מכירה, עמודי תאורה, שלטים, והרכבים.
// נקרא מ-portquay.js. הכול באריחי העיר ובגיליון השלטים — 0 קריאות ציור. הרכבים — אותם דגמים ואותן שלוש רמות של הרכבים החונים
// (street/parked.js, דרך env.showCars), ולכן עיצוב חדש של דגם נכנס לכאן לבד. מרחוק (מעבר לטווח הציור שלהם) — שתי קופסאות לכל רכב,
// שמוסתרות בתוך הדגם. הפריסה — shared/importlot.js; מה שזז — port/imports.js.
import * as THREE from 'three';
import { col, mixCol } from './geo.js';
import { K } from './materials.js';
import { FONT } from './brands.js';
import { LAMP_LED } from './lamps.js';
import { addDry } from '../../shared/dry.js';
import { CARS } from './street/parked_data.js';
import { LOT, WEST, ROAD_N, GATE_N, GATE_S, GATE_W, BOOTH, DESK, AISLES, BLOCKS, LANES, ROW, STAGE, SLOTS, RAMP } from '../../shared/importlot.js';
import { HSLOTS, SITE, GATE_VAN } from '../../shared/importheavy.js';
import { buildImportHeavy, heavyCar } from './importheavy.js';
import { YARD } from '../../shared/portstate.js';

/** o: כלי העזר של portquay.js — flat, rect, arrow, top (הגובה המצויר), lift (רישום משטח מעל הקרקע) */
export function buildImportYard({ env, board, flat, rect, arrow, top, lift, M }) {
  const PM = [K.PLAIN, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0], CONC = [K.CONCRETE, 0, 3, 0], ASPH = [K.ASPHALT, 0, 3, 0], GLS = [K.GLASS, 7613, 3.4, 1];
  const C = { white: col('#eef0ee'), off: col('#d5d9d9'), blue: col('#1f6fb0'), navy: col('#173f6b'), yellow: col('#f0b818'), black: col('#1d1f21'), steel: col('#8c9298'), dark: col('#33383c'), red: col('#c8312b'), lamp: col('#fff2d6'), cool: col('#f4f8ff'), glass: col('#7fb2c4'), conc: col('#b4afa5'), concD: col('#8f8b83'), film: col('#e9eef0'), filmD: col('#cfd8dc'), wood: col('#a97f4d'), under: col('#1c1e20'), lens: col('#c9d0d6'), shade: col('#8f989f'), tyre: col('#17191b') };
  // הצל שמתחת לכלי: כהה באמצע ונמוג אל האספלט בשפה (צבע קודקוד) — בלי מסגרת חדה
  const softShade = (g, x, z, hx, hz, yy) => { const a = [0.009, 0.01, 0.011], b = asph[0], e = 0.55, i = 0.02, R = (d) => [[x - hx - d, z - hz - d], [x + hx + d, z - hz - d], [x + hx + d, z + hz + d], [x - hx - d, z + hz + d]], I = R(-i), O = R(e), V = ([X, Z], k) => g.v(X, yy, Z, 0, 1, 0, k[0], k[1], k[2], 0, 0, ...ASPH); V(I[0], a); V(I[2], a); V(I[1], a); V(I[0], a); V(I[3], a); V(I[2], a); for (let j = 0; j < 4; j++) { const n = (j + 1) % 4; V(O[j], b); V(I[j], a); V(I[n], a); V(O[j], b); V(I[n], a); V(O[n], b); } };
  const L = LOT, Y = L.y, asph = [col('#4a4d50'), col('#474a4d'), col('#4d5053')], my = Y + M;
  const solid = (minX, maxX, minZ, maxZ, h, id) => env.addCollider({ minX, maxX, minZ, maxZ, h, id: 'import-' + id, y0: Y - 0.3, y1: Y + h }, null);
  const mark = (xa, xb, za, zb, c = C.white, y = my) => { for (let z = za; z < zb - 0.01; z += 30) { const e = Math.min(zb, z + 30); rect(env.geo((xa + xb) / 2, (z + e) / 2, 'marks'), xa, xb, z, e, y, c); } };

  // ---------- הקרקע: משבצות של 14 מ' עם גוונים קלים, ושפת בטון ----------
  for (let x = L.x0; x < L.x1; x += 14) for (let z = L.z0, i = 0; z < L.z1; z += 14, i++) { const b = Math.min(L.x1, x + 14), e = Math.min(L.z1, z + 14); rect(env.geo((x + b) / 2, (z + e) / 2, 'ground'), x, b, z, e, Y, asph[(i * 2 + Math.round(x / 14)) % 3], ASPH); }
  for (let x = WEST.x0; x < WEST.x1; x += 9.2) for (let z = WEST.z0, i = 0; z < WEST.z1; z += 16.6, i++) { const b = Math.min(WEST.x1, x + 9.2), e = Math.min(WEST.z1, z + 16.6); rect(env.geo((x + b) / 2, (z + e) / 2, 'ground'), x, b, z, e, Y + M, asph[(i * 2 + Math.round(x)) % 3], ASPH); } // (r9-import3) ההרחבה מערבה, מעל הבטון של החצר
  lift([[WEST.x0, WEST.z0], [WEST.x1, WEST.z0], [WEST.x1, WEST.z1], [WEST.x0, WEST.z1]], 0.07 + M);
  lift([[L.x0, L.z0], [L.x1, L.z0], [L.x1, L.z1], [L.x0, L.z1]], 0.07);
  for (const [a, b, c, d] of [[L.x0 - 0.3, L.x1 + 0.3, L.z0 - 0.3, L.z0], [L.x0 - 0.3, GATE_S.x - GATE_S.hw, L.z1, L.z1 + 0.3], [GATE_S.x + GATE_S.hw, L.x1 + 0.3, L.z1, L.z1 + 0.3], [L.x0 - 0.3, L.x0, GATE_W.z + GATE_W.hw + 0.4, L.z1], [WEST.x0 - 0.3, WEST.x0, WEST.z0 - 0.3, WEST.z1 + 0.3], [WEST.x0, WEST.x1, WEST.z0 - 0.3, WEST.z0], [WEST.x0, WEST.x1, WEST.z1, WEST.z1 + 0.3], [L.x1, L.x1 + 0.3, L.z0, L.z1]]) env.geo((a + b) / 2, (c + d) / 2, 'walls').box((a + b) / 2, Y - 0.6, (c + d) / 2, b - a, d - c, 0.62, 0, C.conc, CONC);
  // כביש הגישה: מהאספלט של דרך הנמל, מעל המדרכה המונמכת, ועד השער
  { const R = ROAD_N, zs = []; for (let z = R.z0; z < R.z1; z += z < 2814 ? 0.75 : 4) zs.push(z); zs.push(R.z1 + 0.05);
    const yy = zs.map((z) => { let y = -1e9; for (const x of [R.x0, (R.x0 + R.x1) / 2, R.x1]) for (let d = z < 2814 && z > R.z0 ? -0.8 : 0; d <= (z < 2814 && z > R.z0 ? 0.8 : 0); d += 0.1) y = Math.max(y, top(x, z + d)); /* אבן השפה צרה: דוגמים צפוף, שלא תבלוט */ return z > R.z1 - 1 ? Y : y; });
    for (let i = 0; i + 1 < zs.length; i++) {
      const za = zs[i], zb = zs[i + 1], f = (x, z) => (Math.abs(z - za) < 1e-6 ? yy[i] : yy[i + 1]), g = env.geo((R.x0 + R.x1) / 2, (za + zb) / 2, 'ground'), m = env.geo((R.x0 + R.x1) / 2, (za + zb) / 2, 'marks'), fm = (x, z) => f(x, z) + M;
      flat(g, [[R.x0, za], [R.x1, za], [R.x1, zb], [R.x0, zb]], f, asph[i % 3], ASPH);
      for (const [a, b] of [[R.x0 + 0.15, R.x0 + 0.3], [R.x1 - 0.3, R.x1 - 0.15]]) flat(m, [[a, za], [b, za], [b, zb], [a, zb]], fm, C.white);
      if (za > 2813 && i % 2) flat(m, [[1392.93, za], [1393.07, za], [1393.07, zb], [1392.93, zb]], fm, C.white);
      for (const x of [R.x0, R.x1]) g.quadAuto([x, yy[i] - 0.4, za], [x, yy[i + 1] - 0.4, zb], [x, yy[i + 1], zb], [x, yy[i], za], C.concD, CONC);
      lift([[R.x0, za], [R.x1, za], [R.x1, zb], [R.x0, zb]], Math.max(0.07, (yy[i] + yy[i + 1]) / 2 - env.H(1393, (za + zb) / 2)));
    }
  }

  const rtl = (c, t, x, y, size, color, w = 900, maxW = 9e9) => { c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; let q = size; do { c.font = `${w} ${q}px ${FONT}`; q -= 2; } while (q > 12 && c.measureText(t).width > maxW); c.fillText(t, x, y); };
  const cell = (w, h, draw, maxW) => (board ? board.cell(w, h, draw, maxW) : null), plate = (c, w, h, x, y, z, yaw, em = [0.12, 0.95]) => { if (board && c) board.add(c, new THREE.PlaneGeometry(w, h), x, y, z, yaw, em); };

  // ---------- הסימונים: מקומות, מספרי שורות, חיצים במעברים ----------
  // קו דק בין שורה לשורה, מספר ליד כל שורה חמישית, ואות הגוש על הקרקע ועל עמוד בפינה שליד המעבר האמצעי (r9-import2)
  const letters = new Map(BLOCKS.map((b) => [b.id, cell(192, 192, (c, W, H) => { c.fillStyle = '#173f6b'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.strokeRect(10, 10, W - 20, H - 20); rtl(c, b.id, W / 2, H / 2 + 8, 150, '#ffffff', 900, W - 40); }, 192)]));
  for (const b of BLOCKS) {
    const L2 = LANES.filter((q) => q.block === b.id), { x0, x1 } = L2[0], za = L2[0].z - b.step / 2, zb = L2[L2.length - 1].z + b.step / 2, e = b.side === 'B' ? x0 : x1, o = b.side === 'B' ? -1 : 1, up = b.side === 'C' ? my + M : my;
    for (const q of L2) mark(x0, x1, q.z - b.step / 2 - 0.04, q.z - b.step / 2 + 0.04, C.white, up); mark(x0, x1, zb - 0.04, zb + 0.04, C.white, up);
    if (b.walk) { const z = L2[b.walk].z - b.step; for (const f of [-1, 1]) mark(x0, x1, z + f * 1.12 - 0.05, z + f * 1.12 + 0.05, C.yellow); for (let x = x0 + 1; x < x1 - 1; x += 2.4) mark(x, x + 1.2, z - 0.22, z + 0.22); } // מעבר ההליכה: שני קווים צהובים ופסים
    for (const q of L2) if (q.lane === 0 || q.lane % 5 === 4) digits(q.lane + 1, e + o * 0.75, q.z, 1.0);
    if (board) { const g = new THREE.PlaneGeometry(2.6, 2.6); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); board.add(letters.get(b.id), g, (x0 + x1) / 2 + o * 4.6, my + 0.05, za - 2.1, 0, [0.3, 0.5]); }
    const px = e - o * 0.7, pz = za - 0.55, g = env.geo(px, pz, 'walls'); g.cyl(px, Y - 0.05, pz, 0.07, 0.07, 3.1, 6, C.steel, PM, { noTop: true }); g.box(px, Y + 3.0, pz, 1.2, 0.08, 1.2, 0, C.navy, PM, { bottom: true });
    plate(letters.get(b.id), 1.1, 1.1, px, Y + 3.6, pz - 0.05, Math.PI); plate(letters.get(b.id), 1.1, 1.1, px, Y + 3.6, pz + 0.05, 0); solid(px - 0.1, px + 0.1, pz - 0.1, pz + 0.1, 3, 'sign-' + b.z + b.side);
  }
  for (let i = 0; i <= ROW.cars.length; i++) { const x = ROW.x + (i - 0.5) * ROW.step; mark(x - 0.05, x + 0.05, ROW.z - 2.6, ROW.z + 2.6); }
  function digits(num, x, z, h, dy = my) { // ספרות שבע־מקטעים על האספלט, נקראות מהצפון
    const SEG = [0b1110111, 0b0100100, 0b1011101, 0b1101101, 0b0101110, 0b1101011, 0b1111011, 0b0100101, 0b1111111, 0b1101111], w = h * 0.5, t = h * 0.13, s = String(num), g = env.geo(x, z, 'marks');
    [...s].forEach((ch, i) => { const cx = x + (s.length > 1 ? (i ? -1 : 1) * w * 0.68 : 0), q = SEG[+ch], bar = (x0, x1, a, b) => rect(g, cx - x1, cx - x0, z - b, z - a, dy + 0.002, C.yellow); /* מי שבא מהשער מביט דרומה: ימין שלו — מערב */
      if (q & 1) bar(-w / 2, w / 2, -h / 2, -h / 2 + t); if (q & 2) bar(-w / 2, -w / 2 + t, -h / 2, 0); if (q & 4) bar(w / 2 - t, w / 2, -h / 2, 0); if (q & 8) bar(-w / 2, w / 2, -t / 2, t / 2); if (q & 16) bar(-w / 2, -w / 2 + t, 0, h / 2); if (q & 32) bar(w / 2 - t, w / 2, 0, h / 2); if (q & 64) bar(-w / 2, w / 2, h / 2 - t, h / 2); });
  }
  for (const x of [AISLES.main, AISLES.mid]) for (const z of [2890, 2910, 2940, 2962, 2988, 3010, 3042]) arrow(x, z, x === AISLES.mid ? 1 : -1, 'z', my);
  mark(GATE_N.x - 4, GATE_N.x + 4, L.z0 + 1, L.z0 + 1.35); mark(L.x0 + 1.05, L.x0 + 1.4, GATE_W.z - 3.4, GATE_W.z + 3.4);
  for (let x = 1400; x < 1440; x += 6) mark(x, x + 3, GATE_W.z - 0.08, GATE_W.z + 0.08, C.yellow);
  { const a = 1384.6, z0 = GATE_W.z - 4.2, z1 = GATE_W.z + 4.2; rect(env.geo(1387, GATE_W.z, 'ground'), a, L.x0, z0, z1, Y, asph[1], ASPH); lift([[a, z0], [L.x0, z0], [L.x0, z1], [a, z1]], 0.07); } // מהבטון של חצר המכולות אל השער

  // ---------- הגדר: עמודים, לוח תחתון ושלושה מוטות. פתוחה בשני השערים ----------
  const fence = (ax, az, bx, bz, id) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 20)), alongX = Math.abs(bx - ax) > Math.abs(bz - az);
    for (let i = 0; i < n; i++) {
      const x0 = ax + ((bx - ax) * i) / n, z0 = az + ((bz - az) * i) / n, x1 = ax + ((bx - ax) * (i + 1)) / n, z1 = az + ((bz - az) * (i + 1)) / n, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, l = len / n, g = env.geo(cx, cz, 'marks'); // שכבה שלא מטילה צל: מוטות דקים וקופסאות שמוסתרות
      const bar = (y, h, t, c, o) => g.box(cx, Y + y, cz, alongX ? l : t, alongX ? t : l, h, 0, c, PM, o);
      bar(0, 0.32, 0.12, C.conc); for (const y of [0.75, 1.2, 1.65]) bar(y, 0.035, 0.035, C.steel, { bottom: true }); bar(2.1, 0.06, 0.06, C.blue, { bottom: true });
      const k = Math.max(1, Math.round(l / 5)); for (let j = 0; j < k + (i === n - 1 ? 1 : 0); j++) g.box(x0 + ((x1 - x0) * j) / k, Y, z0 + ((z1 - z0) * j) / k, 0.09, 0.09, 2.2, 0, C.blue, PM);
    }
    solid(Math.min(ax, bx) - 0.12, Math.max(ax, bx) + 0.12, Math.min(az, bz) - 0.12, Math.max(az, bz) + 0.12, 2.2, id);
  };
  const a = GATE_N, w = GATE_W, x0 = L.x0 + 0.15, x1 = L.x1 - 0.15, z0 = L.z0 + 0.15, z1 = L.z1 - 0.15;
  fence(a.x + a.hw + 0.4, z0, x1, z0, 'fence-n'); fence(x1, z0, x1, z1, 'fence-e'); fence(GATE_S.x + GATE_S.hw, z1, x1, z1, 'fence-s'); { const u = WEST.x0 + 0.15; fence(u, z0, x0, z0, 'fence-n2'); fence(u, z0, u, GATE_VAN.z - GATE_VAN.hw, 'fence-w'); fence(u, GATE_VAN.z + GATE_VAN.hw, u, WEST.z1 - 0.15, 'fence-w3'); /* המעבר אל המסחריות */ fence(u, WEST.z1 - 0.15, x0, WEST.z1 - 0.15, 'fence-s2'); } fence(x0, w.z + w.hw, x0, z1, 'fence-w2');

  // ---------- השער: שני עמודים, קורה ושלט גדול; שער הזזה פתוח ----------
  const main = cell(1024, 208, (c, W, H) => { c.fillStyle = '#173f6b'; c.fillRect(0, 0, W, H); c.fillStyle = '#f0b818'; c.fillRect(0, H - 16, W, 16); rtl(c, 'מגרש היבוא', W / 2, 78, 118, '#ffffff', 900, W - 60); rtl(c, 'רכבים חדשים, ישר מהאונייה', W / 2, 158, 50, '#ffd24a', 700, W - 60); }, 1024);
  { const g = env.geo(a.x, L.z0, 'walls'); for (const e of [-1, 1]) { const x = a.x + e * (a.hw + 0.35) + (e < 0 ? 0.6 : 0); g.box(x, Y - 0.2, z0, 0.42, 0.42, 6.1, 0, C.navy, PM); g.box(x, Y, z0, 0.6, 0.6, 0.9, 0, C.yellow, PM); solid(x - 0.3, x + 0.3, z0 - 0.3, z0 + 0.3, 6, 'post' + e); }
    g.box(a.x + 0.3, Y + 4.75, z0, 9.1, 0.3, 1.5, 0, C.navy, PM, { bottom: true }); for (const e of [-3, 0, 3]) g.box(a.x + 0.3 + e, Y + 4.66, z0, 1.4, 0.24, 0.08, 0, C.cool, LAMP, { bottom: true });
    plate(main, 8.8, 1.46, a.x + 0.3, Y + 5.5, z0 - 0.17, Math.PI); plate(main, 8.8, 1.46, a.x + 0.3, Y + 5.5, z0 + 0.17, 0);
    for (const y of [0.25, 1.0, 1.75]) g.box(a.x + a.hw + 5, Y + y, z0 + 0.3, 8.4, 0.07, 0.09, 0, C.yellow, PM, { bottom: true }); for (let i = 0; i < 7; i++) g.box(a.x + a.hw + 0.9 + i * 1.38, Y + 0.12, z0 + 0.3, 0.06, 0.05, 1.8, 0, C.yellow, PM); }
  { const g = env.geo(L.x0, w.z, 'walls'), t = cell(640, 160, (c, W, H) => { c.fillStyle = '#c8312b'; c.fillRect(0, 0, W, H); rtl(c, 'כניסה מהרציף', W / 2, H / 2 + 5, 92, '#ffffff', 900, W - 40); }, 512);
    for (const e of [-1, 1]) { const z = w.z + e * w.hw; g.box(x0, Y - 0.2, z, 0.3, 0.3, 4.6, 0, C.navy, PM); solid(x0 - 0.2, x0 + 0.2, z - 0.2, z + 0.2, 4, 'post-w' + e); } g.box(x0, Y + 3.7, w.z, 0.2, w.hw * 2, 0.75, 0, C.navy, PM, { bottom: true });
    plate(t, 2.9, 0.72, x0 - 0.12, Y + 4.08, w.z, -Math.PI / 2); plate(t, 2.9, 0.72, x0 + 0.12, Y + 4.08, w.z, Math.PI / 2); }
  // השער הדרומי: המעבר הראשי ממשיך בדרך הסלולה אל הרחבה של רכבת המשא
  { const S = GATE_S, g = env.geo(S.x, L.z1, 'walls'), t = cell(640, 160, (c, W, H) => { c.fillStyle = '#173f6b'; c.fillRect(0, 0, W, H); rtl(c, 'רכבת משא', W / 2, H / 2 + 5, 96, '#ffffff', 900, W - 40); }, 512);
    for (const e of [-1, 1]) { const x = S.x + e * S.hw; g.box(x, Y - 0.2, z1, 0.3, 0.3, 4.9, 0, C.navy, PM); solid(x - 0.2, x + 0.2, z1 - 0.2, z1 + 0.2, 4, 'post-s' + e); } g.box(S.x, Y + 4.0, z1, S.hw * 2, 0.2, 0.75, 0, C.navy, PM, { bottom: true });
    plate(t, 2.9, 0.72, S.x, Y + 4.38, z1 - 0.12, Math.PI); plate(t, 2.9, 0.72, S.x, Y + 4.38, z1 + 0.12, 0); mark(S.x - 3, S.x + 3, L.z1 - 1.4, L.z1 - 1.05); }

  // ---------- הביתן והדלפק: בניין קטן עם חלונות, סככה ושלט "קונים כאן" ----------
  { const { x, z } = BOOTH, g = env.geo(x, z, 'walls'), w = 4.6, d = 3.4;
    g.box(x, Y - 0.1, z, w + 0.6, d + 0.6, 0.25, 0, C.concD, CONC); g.box(x, Y + 0.15, z, w, d, 1.0, 0, C.white, PM, { noTop: true }); g.box(x, Y + 0.95, z, w + 0.05, d + 0.05, 0.16, 0, C.blue, PM); g.box(x, Y + 1.15, z, w - 0.1, d - 0.1, 1.15, 0, C.glass, GLS, { noTop: true });
    for (const e of [-1, 1]) for (const f of [-1, 1]) g.box(x + e * (w / 2 - 0.09), Y + 1.1, z + f * (d / 2 - 0.09), 0.18, 0.18, 1.3, 0, C.white, PM); g.box(x, Y + 2.3, z, w + 1.2, d + 1.0, 0.22, 0, C.navy, PM, { bottom: true, topCol: C.off });
    g.box(x + 1.2, Y + 2.52, z - 0.5, 0.9, 0.7, 0.5, 0, C.off, PM); addDry('import-booth', [[x - w / 2 - 0.6, z - d / 2 - 0.5], [x + w / 2 + 0.6, z - d / 2 - 0.5], [x + w / 2 + 0.6, z + d / 2 + 0.5], [x - w / 2 - 0.6, z + d / 2 + 0.5]], Y - 1, Y + 2.3);
    solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 2.6, 'booth');
    const t = cell(640, 160, (c, W, H) => { c.fillStyle = '#f0b818'; c.fillRect(0, 0, W, H); rtl(c, 'קונים כאן', W / 2, H / 2 + 5, 100, '#1d1f21', 900, W - 40); }, 512); plate(t, 2.8, 0.7, x, Y + 2.9, z + d / 2 + 0.56, 0);
    g.box(x, Y + 2.52, z + d / 2 + 0.45, 3, 0.12, 0.74, 0, C.navy, PM);
    const q = DESK; g.box(q.x - 1.4, Y, z + d / 2 + 0.62, 2.6, 0.55, 1.02, 0, C.blue, PM, { topCol: C.wood }); solid(q.x - 2.7, q.x - 0.1, z + d / 2 + 0.3, z + d / 2 + 0.95, 1.1, 'desk');
    if (env.spots) env.spots.push([x, z + 3, 11, 0xfff2d6, 0.9, LAMP_LED, 2.8]); }

  // ---------- עמודי תאורה: 18 מ', ארבעה זרקורים — באמצע הגב אל גב, מחוץ לכל נתיב ----------
  for (const [x, z] of [1406, 1434.6].flatMap((x) => [2877.2, 2924.4, 2973.6, 3021.8, 3064.6].map((z) => [x, z])).concat([[1372.3, GATE_VAN.z + GATE_VAN.hw + 0.4], [1380, 2974.6]])) {
    const g = env.geo(x, z, 'walls'), h = 18; g.cyl(x, Y - 0.1, z, 0.42, 0.36, 0.8, 8, C.yellow, PM); g.cyl(x, Y + 0.6, z, 0.2, 0.1, h - 0.6, 6, C.off, PM, { noTop: true }); g.box(x, Y + h - 0.1, z, 2.6, 0.16, 0.16, 0, C.steel, PM, { bottom: true });
    for (const e of [-1.1, -0.4, 0.4, 1.1]) g.box(x + e, Y + h - 0.42, z, 0.5, 0.34, 0.3, 0, C.cool, LAMP, { bottom: true, topCol: C.dark, topPar: PM });
    solid(x - 0.42, x + 0.42, z - 0.42, z + 0.42, 3, 'mast' + Math.round(x + z)); if (env.spots) env.spots.push([x, z, 34, 0xf4f8ff, 0.8, 0, h]);
  }

  // ---------- הרכבים ----------
  // מרובע שפונה החוצה ממרכז הרכב
  function quadOut(g, a, b, c, d, color, m) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], out = n[0] * (a[0] + c[0] - 2 * m[0]) + n[1] * (a[1] + c[1] - 2 * m[1]) + n[2] * (a[2] + c[2] - 2 * m[2]) > 0; if (out) g.quadAuto(a, b, c, d, color, PM); else g.quadAuto(a, d, c, b, color, PM); }
  const list = env.showCars = env.showCars || [], y = Y + 0.01;
  YARD.slots = SLOTS.map((q) => ({ ...q, y: q.x < L.x0 ? y + M : y, on: q.full, item: -1, box: null })).concat(HSLOTS.map((q, i) => ({ ...q, i: SLOTS.length + i, y: SITE.y + 0.01, on: q.full, item: -1, box: null }))); YARD.movers = new Map(); YARD.set = null;
  // קירות: שורות מלאות ורצופות — קיר אחד לכל הגוש. בגוש שממנו מעמיסים — קיר לכל רכב
  for (const b of BLOCKS) { const L2 = LANES.filter((q) => q.block === b.id); for (let i = 0, j; i < L2.length; i = j) { j = i + 1; if (!L2[i].full) continue; while (j < L2.length && L2[j].full && L2[j].z - L2[j - 1].z < b.step * 1.3) j++; /* מעבר ההליכה נשאר פתוח */ solid(L2[i].x0, L2[i].x1, L2[i].z - 0.95, L2[j - 1].z + 0.95, 1.5, 'cars' + b.z + b.side + i); } }
  const whole = new Set(LANES.filter((q) => q.full).map((q) => q.block + q.lane));
  // מי שהחזית שלו (fr) או הגב שלו (bk) חשופים: רק הקצוות של כל שורה פגוש לפגוש. לאחרים לא בונים את מה שאיש לא רואה. וצל אחד לכל שורה
  { const L2 = new Map(); for (const q of YARD.slots) { q.fr = q.bk = !q.block; if (q.full && q.block && CARS[q.type]) { const k = q.block + q.lane; if (!L2.has(k)) L2.set(k, []); L2.get(k).push(q); } }
    for (const l of L2.values()) { l.sort((a, b) => a.x - b.x); const a = l[0], b = l[l.length - 1], xa = a.x - CARS[a.type].L / 2, xb = b.x + CARS[b.type].L / 2, W2 = Math.max(...l.map((q) => CARS[q.type].W)) / 2; if (a.h > 0) { b.fr = true; a.bk = true; } else { a.fr = true; b.bk = true; } for (let x = xa, n = Math.max(1, Math.round((xb - xa) / 30)), i = 0; i < n; i++) { const w = (xb - xa) / n / 2; softShade(env.geo(x + w * (2 * i + 1), a.z, 'marks'), x + w * (2 * i + 1), a.z, w, W2, a.lot ? a.y - 0.002 : my - 0.006 + (a.y - y)); } } }
  // קופסה לאורך הכלי בלי תחתית: דפנות, גג (top), ורק הקצוות שמבקשים
  const slab = (g, P, u0, u1, w, y0, y1, k, top, f, b) => { const h = w / 2, m = P((u0 + u1) / 2, 0, (y0 + y1) / 2); for (const s of [-h, h]) quadOut(g, P(u0, s, y0), P(u1, s, y0), P(u1, s, y1), P(u0, s, y1), k, m); if (top) quadOut(g, P(u0, -h, y1), P(u1, -h, y1), P(u1, h, y1), P(u0, h, y1), k, m); if (f) quadOut(g, P(u1, -h, y0), P(u1, h, y0), P(u1, h, y1), P(u1, -h, y1), k, m); if (b) quadOut(g, P(u0, -h, y0), P(u0, h, y0), P(u0, h, y1), P(u0, -h, y1), k, m); };
  // סוכך כסוף בתוך השמשה: לוח צמוד לזכוכית, קטן ממנה מכל צד, לפי הקו של הדגם (parked_data.js)
  const shade = (g, P, c, q) => {
    const T = c.sec, H = c.H, low = T.filter((k) => k[0] < 0 && k[4] < H * 0.7).reduce((m, k) => Math.max(m, k[4]), 0) || H * 0.55, zAt = (h) => { for (let i = 0; i + 1 < T.length && T[i][0] < 0; i++) if (T[i][4] <= h && T[i + 1][4] > h) return T[i][0] + ((T[i + 1][0] - T[i][0]) * (h - T[i][4])) / (T[i + 1][4] - T[i][4]); return null; };
    const h0 = low + (H * 0.92 - low) * 0.22, h1 = low + (H * 0.92 - low) * 0.8, za = zAt(h0), zb = zAt(h1); if (za == null || zb == null) return; const w = c.W * 0.31, w2 = c.W * 0.27, o = 0.035;
    quadOut(g, P(-za + o, -w, h0 + o), P(-za + o, w, h0 + o), P(-zb + o, w2, h1 + o), P(-zb + o, -w2, h1 + o), C.shade, P(-0.5, 0, 0.5));
  };
  for (const q of YARD.slots) {
    if (q.lot) { heavyCar(q, list, { env, slab, shade, C, PM, quadOut }); continue; }
    list.push({ lot: true, near: q.block ? (q.fr ? 3 : q.full ? 9 : 6) : 1, cut: q.block ? (q.full && !q.fr && !q.bk ? 30 : 15) : 2, off: !q.full, type: q.type, hex: q.hex, x: q.x, y: q.y, z: q.z, h: q.h, got: (it, set) => { q.item = it; YARD.set = set; } });
    if (!q.full) continue;
    const c = CARS[q.type]; if (!c) continue;
    const fx = Math.round(Math.sin(q.h)), fz = -Math.round(Math.cos(q.h)), dx = fx ? c.L : c.W, dz = fx ? c.W : c.L; // החזית; והרוחב לאורך x ו-z
    if (!q.block || !whole.has(q.block + q.lane)) solid(q.x - dx / 2, q.x + dx / 2, q.z - dz / 2, q.z + dz / 2, 1.5, 'car' + q.i);
    const g = env.geo(q.x, q.z, 'marks'), P = (u, w, h) => [q.x + fx * u - fz * w, y + h, q.z + fz * u + fx * w], hex = col(q.hex), S = c.sec; // u — קדימה, w — ימינה
    if (!q.block) softShade(g, q.x, q.z, dx / 2, dz / 2, my - 0.006 + (q.y - y)); // הכתם הכהה מתחת לרכב
    // מרחוק: גוף ותא, קטנים מהדגם מכל צד
    const bx = (u, l, w, yy, h, c0, o, sw = 0) => g.box(q.x + fx * u - fz * sw, y + yy, q.z + fz * u + fx * sw, fx ? l : w, fx ? w : l, h, 0, c0, PM, o);
    slab(g, P, -c.L / 2 + 0.475, c.L / 2 - 0.475, c.W - 0.42, 0.3, 0.3 + c.H * 0.34, hex, true, q.fr, q.bk); /* הפינות נסוגות, שלא יבצבצו מעל הפנסים של הדגם המלא */ { // התא: חלונות כהים משופעים וגג בצבע הרכב
      const y0 = 0.3 + c.H * 0.34, y1 = c.H * 0.93, a0 = c.L * 0.2, a1 = -c.L * 0.4, b0 = c.L * 0.02, b1 = -c.L * 0.3, w0 = c.W * 0.4, w1 = c.W * 0.31, lo = [P(a0, -w0, y0), P(a0, w0, y0), P(a1, w0, y0), P(a1, -w0, y0)], up = [P(b0, -w1, y1), P(b0, w1, y1), P(b1, w1, y1), P(b1, -w1, y1)], mid = P(-0.2, 0, y0);
      for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; quadOut(g, lo[k], lo[n], up[n], up[k], C.black, mid); } quadOut(g, up[0], up[1], up[2], up[3], hex, mid);
    }
    if (q.fr) { const zf = Math.abs(c.wh[0][2]), F = (w0, w1, y0, y1, k) => quadOut(g, P(c.L / 2 - 0.46, w0, y0), P(c.L / 2 - 0.46, w1, y0), P(c.L / 2 - 0.46, w1, y1), P(c.L / 2 - 0.46, w0, y1), k, [q.x, y, q.z]); // מרחוק: גריל, פנסים, צמיגים קדמיים ותחתית כהה
      F(-0.42, 0.42, 0.42, 0.62, C.black); for (const s of [-1, 1]) { F(s * 0.5, s * (c.W * 0.5 - 0.24), 0.56, 0.68, C.lens); bx(zf, 0.5, 0.2, 0.02, 0.5, C.tyre, { noTop: true }, s * (c.W / 2 - 0.2)); } bx(0, c.L - 1.0, c.W * 0.58, 0.1, 0.24, C.under, { noTop: true }); }
    if ((q.i * 7 + q.lane * 3) % 5 > 2) { // בחלק מהרכבים רק מדבקה על המכסה
      const k = S.find((e) => e[4] < c.H * 0.86 && e[0] > -c.L / 2 + c.L * 0.14) || S[1], yy = k[4] + 0.035, u = -k[0]; g.quadAuto(P(u - 0.2, 0.62, yy), P(u + 0.2, 0.62, yy), P(u + 0.2, 0.1, yy), P(u - 0.2, 0.1, yy), C.film, PM); continue;
    }
    if ((q.i * 7 + q.lane * 3) % 5 === 2) continue;
    shade(g, P, c, q);
  }
  // המוביל שעומד ליד גוש ההעמסה, עמוס
  { const x = 1402.6, z = 3062.6, c = CARS.carrier; list.push({ lot: true, type: 'carrier', hex: '#1f5fa8', x, y, z, h: Math.PI / 2 }); solid(x - c.L / 2, x + c.L / 2, z - c.W / 2, z + c.W / 2, 3.4, 'carrier'); }
  // הרכב שנוסע מהאונייה: אחד לכל דגם שיש לו מקום ריק (port/imports.js מזיז אותו)
  for (const type of new Set(YARD.slots.filter((q) => !q.full).map((q) => q.type))) list.push({ lot: true, mover: true, off: true, type, hex: '#F1F1EE', x: RAMP.x1, y, z: RAMP.z, h: 0, got: (it, set) => { YARD.movers.set(type, it); YARD.set = set; } });

  // ---------- הבמה שליד דרך הנמל: שלושה רכבי תצוגה, שלט, ותאורה ----------
  { const T = STAGE, x0 = T.x - T.w / 2, x1 = T.x + T.w / 2, z0 = T.z - T.d / 2, z1 = T.z + T.d / 2; let g0 = -1e9, g1 = 1e9; for (const x of [x0, T.x, x1]) for (const z of [z0, T.z, z1]) { const t = top(x, z); g0 = Math.max(g0, t); g1 = Math.min(g1, t); }
    const y1 = g0 + T.h, g = env.geo(T.x, T.z, 'walls'); g.box(T.x, g1 - 0.3, T.z, T.w, T.d, y1 - g1 + 0.3, 0, C.navy, PM, { topCol: C.off }); g.box(T.x, y1 - 0.13, z0 - 0.03, T.w - 0.3, 0.07, 0.08, 0, C.cool, LAMP); // פס אור בחזית
    T.cars.forEach(([type, hex], i) => list.push({ lot: true, type, hex, x: T.x + (i - 1) * T.step, y: y1 + 0.01, z: T.z + 0.1, h: T.turn }));
    for (const e of [-1, 1]) { g.box(T.x + e * 4.3, y1, z1 - 0.3, 0.2, 0.2, 3.7, 0, C.navy, PM); g.box(T.x + e * 2.4, y1 + 3.72, z1 - 0.62, 0.9, 0.5, 0.1, 0, C.cool, LAMP, { bottom: true, topCol: C.dark, topPar: PM }); }
    g.box(T.x, y1 + 2.2, z1 - 0.3, 8.9, 0.16, 1.5, 0, C.navy, PM, { bottom: true }); plate(main, 8.8, 1.46, T.x, y1 + 2.95, z1 - 0.39, Math.PI);
    env.addCollider({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: 2.4, id: 'import-stage', y0: g1 - 0.3, y1: y1 + 1.5 }, null); if (env.spots) env.spots.push([T.x, T.z - 1, 13, 0xfff2d6, 1, LAMP_LED, 3.6]); }
  buildImportHeavy({ env, board, rect, arrow, top, flat, lift, M, mark, digits, fence, solid, cell, plate, rtl, C, PM, LAMP, CONC, ASPH, GLS, asph });
}
