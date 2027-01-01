// הרמפות של עשר הקפיצות (shared/ramps.js): הגוף — בגאומטריה של האריח (env.geo, בלי קריאות ציור נוספות), והמשטח — "סיפון" משופע לפיזיקה.
// בלי ייבוא מ-city (הכלים מגיעים מ-landmarks.js): כך הקובץ יושב ב-chunk של shared, והקובץ של city נשאר מתחת ל-1.3 מ"ב בלי מעגל ייבוא
import { RAMPS, rampAt } from '../../shared/ramps.js';

const UND = 0.05;

function one(env, R, { K, col, hash1 }) {
  const P = [K.PLAIN, 0, 3, 0.1], GL = [K.PLAIN, 0, 3, 0.5], LAMP = [K.LAMP, 0, 3, 0];
  const YEL = col('#FFC928'), BLK = col('#22242A'), WHITE = col('#F2EFE6'), RED = col('#C23B24'), AMB = col('#FFC36B'), DARK = col('#2B2F35');

  const g = env.geo(R.x, R.z, 'walls'), w = R.wid / 2, e = R.len;
  const [x0, z0] = [R.x, R.z], [xe, ze] = rampAt(R, e, 0), h0 = env.H(x0, z0), h1 = env.H(xe, ze);
  const ground = (u, l) => { const [x, z] = rampAt(R, u, l); return env.H(x, z); };
  const top = (u) => h0 + UND + ((h1 - h0 + R.rise) * u) / e; // הקרקע כמעט ישרה; הגובה בקצה נמדד מהקרקע שמתחתיו
  const at = (u, l, y) => { const [x, z] = rampAt(R, u, l); return [x, y, z]; };
  const q = (a, b, c, d, c1, p = P) => g.quadAuto(a, b, c, d, c1, p);
  const beam = (a, b, t, c1, p = P) => g.beam(a[0], a[1], a[2], b[0], b[1], b[2], t, c1, p);
  const box = (u, l, y, wd, dp, h, c1, p = P) => { const [x, z] = rampAt(R, u, l); g.box(x, y, z, wd, dp, h, R.heading, c1, p); };
  // פס של המשטח, מלמעלה (נגד כיוון השעון)
  const slab = (a, b, c1, l0 = -w, l1 = w, dy = 0, p = P) => q(at(a, l0, top(a) + dy), at(a, l1, top(a) + dy), at(b, l1, top(b) + dy), at(b, l0, top(b) + dy), c1, p);
  const under = (a, b, c1, t = 0.3) => q(at(a, w, top(a) - t), at(a, -w, top(a) - t), at(b, -w, top(b) - t), at(b, w, top(b) - t), c1);
  const side = (sd, a, b, c1, t = null) => { // דופן: מהמשטח עד הקרקע (או בעובי t)
    const l = sd * w, ya = t == null ? ground(a, l) - 0.1 : top(a) - t, yb = t == null ? ground(b, l) - 0.1 : top(b) - t;
    const A = at(a, l, ya), B = at(b, l, yb), C = at(b, l, top(b)), D = at(a, l, top(a));
    if (sd > 0) q(A, B, C, D, c1); else q(B, A, D, C, c1);
  };
  const face = (c1, c2, t = null, n = 8) => { // החזית בקצה: פסי אזהרה, נראית מהנחיתה
    for (let i = 0; i < n; i++) { const a = -w + (R.wid * i) / n, b = -w + (R.wid * (i + 1)) / n, y = (l) => (t == null ? ground(e, l) - 0.1 : top(e) - t); q(at(e, b, y(b)), at(e, a, y(a)), at(e, a, top(e)), at(e, b, top(e)), i % 2 ? c1 : c2); }
  };
  const arrows = (us, c1 = YEL) => { for (const u of us) for (const sd of [-1, 1]) {
    const a = [u, sd * (w - 1.1)], b = [u + 1.5, 0], c = [u + 2.1, 0], d = [u + 0.6, sd * (w - 1.1)], Q = ([x, l]) => at(x, l, top(x) + 0.03);
    if (sd < 0) q(Q(a), Q(b), Q(c), Q(d), c1, GL); else q(Q(d), Q(c), Q(b), Q(a), c1, GL);
  } };
  const lamps = () => { for (const sd of [-1, 1]) { const [x, y, z] = at(e, sd * w, top(e) + 0.12); g.box(x, y, z, 0.32, 0.32, 0.32, 0, AMB, LAMP); } };
  const edges = (c1, t = 0.2) => { for (const sd of [-1, 1]) beam(at(0, sd * w, top(0) + 0.06), at(e, sd * w, top(e) + 0.06), t, c1, GL); };
  // עמודי סימון בשני צדי הדרך אל הרמפה: אדום־לבן, 6–54 מ' לפניה (מחוץ לרוחב הנסיעה)
  for (const u of [-6, -22, -38, -54]) for (const sd of [-1, 1]) { const y = ground(u, sd * (w + 1.3)); const rd = env.roadDist ? env.roadDist(...rampAt(R, u, sd * (w + 1.3))) : null; if (rd && rd.dist < 0.6) continue; /* לא על כביש */ box(u, sd * (w + 1.3), y, 0.16, 0.16, 0.5, RED); box(u, sd * (w + 1.3), y + 0.5, 0.17, 0.17, 0.35, WHITE); }

  if (R.type === 'wood') {
    const A = col('#B9713A'), B = col('#9A5C2E'), D = col('#6E4424'), n = Math.round(e / 0.9);
    for (let i = 0; i < n; i++) slab((e * i) / n, (e * (i + 1)) / n, hash1(i * 7 + R.x) > 0.5 ? A : B);
    under(0.6, e, D, 0.16);
    for (const sd of [-1, 1]) side(sd, 0, e, D, 0.3);
    for (let u = 2.2; u < e + 0.1; u += (e - 2.2) / 3) for (const l of [-w + 0.15, 0, w - 0.15]) beam(at(Math.min(u, e - 0.12), l, ground(u, l) - 0.2), at(Math.min(u, e - 0.12), l, top(Math.min(u, e - 0.12)) - 0.12), 0.24, D);
    for (const l of [-w + 0.15, w - 0.15]) { beam(at(2.4, l, ground(2.4, l)), at(e * 0.62, l, top(e * 0.62) - 0.2), 0.14, B); beam(at(e * 0.62, l, ground(e * 0.62, l)), at(e - 0.2, l, top(e) - 0.2), 0.14, B); }
    face(YEL, BLK, 0.34); arrows([1.4, e * 0.42, e * 0.72]); edges(WHITE, 0.12);
  } else if (R.type === 'steel' || R.type === 'containers') {
    const S = col(R.type === 'steel' ? '#3E6FA8' : '#8A9199'), D = col('#4A5560');
    slab(0, e, S); under(0.5, e, D, 0.14);
    for (let u = 0.6; u < e; u += 0.8) slab(u, u + 0.09, D, -w, w, 0.015);
    for (const sd of [-1, 1]) { side(sd, 0, e, D, 0.26); for (let u = 3; u < e; u += 3.4) { beam(at(u, sd * (w - 0.1), ground(u, sd * w)), at(u, sd * (w - 0.1), top(u) - 0.1), 0.18, D); if (u + 3.4 < e + 1) beam(at(u, sd * (w - 0.1), ground(u, sd * w)), at(Math.min(e, u + 3.4), sd * (w - 0.1), top(Math.min(e, u + 3.4)) - 0.2), 0.1, D); } beam(at(e - 0.1, sd * (w - 0.1), ground(e, sd * w)), at(e - 0.1, sd * (w - 0.1), top(e) - 0.1), 0.2, D); }
    face(YEL, BLK, 0.3); arrows([1.2, e * 0.4, e * 0.7]); edges(YEL);
    if (R.type === 'steel') for (const sd of [-1, 1]) for (const u of [0.2, e]) { const l = sd * (w + 0.55), y = ground(u, l); beam(at(u, l, y), at(u, l, y + 6), 0.12, WHITE); const F = [at(u, l, y + 5.9), at(u, l + sd * 1.7, y + 5.5), at(u, l, y + 4.9)], c1 = u > 1 ? YEL : RED; g.triAuto(F[0], F[1], F[2], c1, GL); g.triAuto(F[2], F[1], F[0], c1, GL); }
    if (R.type === 'containers') { // שתי מכולות לרוחב, אחרי הקצה: מי שנוסע במהירות עובר מעליהן
      ['#C8312B', '#2F7FD1'].forEach((c1, i) => { const u = e + 1.9 + i * 2.55, y = ground(u, 0) - 0.02, [x, z] = rampAt(R, u, 0); g.box(x, y, z, 12.2, 2.44, 2.59, R.heading, col(c1), [K.CONTAINER, 0, 3, 0]); });
      const a = rampAt(R, e + 0.7, -6.1), b = rampAt(R, e + 5.7, 6.1), y = env.H(...rampAt(R, e + 3, 0));
      env.addCollider({ minX: Math.min(a[0], b[0]), maxX: Math.max(a[0], b[0]), minZ: Math.min(a[1], b[1]), maxZ: Math.max(a[1], b[1]), h: 2.59, id: 'stunt-boxes', y0: y - 0.3, y1: y + 2.55, rail: true });
    }
  } else if (R.type === 'bridge') { // גשר שלא נגמר: משטח בטון על עמודים, מעקות, וברזלים שיוצאים מהקצה
    const C = col('#B9B4A8'), D = col('#8E897E'), RUST = col('#8A4B2C');
    slab(0, e, C); under(0.8, e, D, 0.45);
    for (const sd of [-1, 1]) { side(sd, 0, e, D, 0.45); for (let u = 0.5; u < e - 0.6; u += 2.2) { const b = Math.min(e - 0.2, u + 1.9); beam(at(u, sd * (w + 0.12), top(u) + 0.3), at(b, sd * (w + 0.12), top(b) + 0.3), 0.34, Math.round(u / 2.2) % 2 ? WHITE : RED, GL); } }
    for (const u of [e * 0.5, e - 1.1]) { for (const l of [-w + 0.9, w - 0.9]) { const [x, z] = rampAt(R, u, l), y = ground(u, l) - 0.3; g.cyl(x, y, z, 0.42, 0.42, top(u) - 0.4 - y, 12, D, P); } beam(at(u, -w + 0.2, top(u) - 0.55), at(u, w - 0.2, top(u) - 0.55), 0.45, D); }
    for (let l = -w + 0.4; l < w; l += 0.62) beam(at(e, l, top(e) - 0.2), at(e + 0.75 + hash1(l * 91) * 0.5, l, top(e) - 0.26), 0.05, RUST);
    face(YEL, BLK, 0.45); arrows([1.2, e * 0.42, e * 0.72]);
  } else if (R.type === 'carrier') { // משאית מוביל: שני לוחות עלייה, משטח מורם, גלגלים, ותא נהג נמוך מתחת לקצה
    const B = col('#E8E4DA'), D = col('#4A5560'), CAB = col('#E06A1A');
    slab(0, e, D); for (const sd of [-1, 1]) { slab(0, e, B, sd > 0 ? w - 1.9 : -w + 0.35, sd > 0 ? w - 0.35 : -w + 1.9, 0.02); side(sd, 0, e, CAB, 0.32); }
    under(0.6, e, D, 0.3);
    for (let u = 0.8; u < e; u += 0.7) slab(u, u + 0.08, DARK, -w + 0.35, w - 0.35, 0.035);
    for (const sd of [-1, 1]) beam(at(3.2, sd * 1.0, ground(3.2, 0) + 0.75), at(e - 0.4, sd * 1.0, ground(e, 0) + 0.85), 0.3, DARK);
    for (const u of [4.4, 5.6, 6.8, e - 1.4]) for (const sd of [-1, 1]) { const l = sd * (w - 0.55), c = at(u, l, ground(u, l) + 0.48); for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.2832, b = ((k + 1) / 10) * 6.2832, r = 0.48, V = (t, dl) => at(u + Math.cos(t) * r, l + dl, c[1] + Math.sin(t) * r); q(V(a, 0.2), V(b, 0.2), V(b, -0.2), V(a, -0.2), DARK); g.triAuto(at(u, l + sd * 0.2, c[1]), V(sd > 0 ? b : a, sd * 0.2), V(sd > 0 ? a : b, sd * 0.2), DARK, P); } }
    const cu = e - 0.9, cy = ground(cu, 0); box(cu, 0, cy + 0.55, R.wid - 0.6, 2.3, Math.max(0.9, top(cu - 1.1) - cy - 1.0), CAB); box(cu + 1.17, 0, cy + 1.15, R.wid - 1.3, 0.06, 0.62, col('#24394c')); for (const sd of [-1, 1]) box(cu + 1.17, sd * (w - 0.9), cy + 0.68, 0.45, 0.08, 0.26, AMB, LAMP);
    for (const u of [7.2, 9.4]) beam(at(u, 0, ground(u, 0) + 0.8), at(u + 1.2, 0, top(u + 1.2) - 0.3), 0.26, WHITE); // הבוכנות שמרימות
    face(YEL, BLK, 0.32); arrows([2.2, e * 0.45, e * 0.72]); edges(YEL, 0.14);
  } else { // dirt: תל עפר עם מדרון לצדדים, גב תלול וסלעים
    const A = col('#A9814F'), B = col('#957041'), D = col('#7C5C36'), n = 8, sl = (u) => w + (top(u) - ground(u, 0)) * 0.95 + 0.25;
    for (let i = 0; i < n; i++) {
      const a = (e * i) / n, b = (e * (i + 1)) / n; slab(a, b, i % 2 ? A : B);
      for (const sd of [-1, 1]) { const p0 = at(a, sd * w, top(a)), p1 = at(b, sd * w, top(b)), p2 = at(b, sd * sl(b), ground(b, sd * sl(b)) - 0.1), p3 = at(a, sd * sl(a), ground(a, sd * sl(a)) - 0.1); if (sd > 0) q(p3, p2, p1, p0, i % 3 ? D : B); else q(p2, p3, p0, p1, i % 3 ? D : B); }
    }
    const bk = 1.5, G2 = (l) => at(e + bk, l, ground(e + bk, l) - 0.1), s1 = sl(e);
    q(G2(w), G2(-w), at(e, -w, top(e)), at(e, w, top(e)), D); g.triAuto(at(e, s1, ground(e, s1) - 0.1), G2(w), at(e, w, top(e)), D, P); g.triAuto(G2(-w), at(e, -s1, ground(e, -s1) - 0.1), at(e, -w, top(e)), D, P);
    for (let i = 0; i < 9; i++) { const u = 1.5 + hash1(i * 13 + R.x) * (e - 2), sd = i % 2 ? 1 : -1, l = sd * (sl(u) + 0.1 + hash1(i * 5) * 0.7), s = 0.3 + hash1(i * 31) * 0.5; const [x, z] = rampAt(R, u, l); g.box(x, ground(u, l) - 0.12, z, s, s * 0.8, s * 0.7, i, i % 3 ? col('#8D8574') : D, P); }
    arrows([1.6, e * 0.42, e * 0.72], WHITE); for (const sd of [-1, 1]) for (const u of [0.3, e * 0.5, e - 0.2]) { beam(at(u, sd * (w - 0.1), top(u) - 0.2), at(u, sd * (w - 0.1), top(u) + 0.75), 0.09, RED); beam(at(u, sd * (w - 0.1), top(u) + 0.5), at(u, sd * (w - 0.1), top(u) + 0.75), 0.11, WHITE); }
  }
  lamps();
  if (env.addDeck) {
    const s = (u0, u1, ya, yb, hw, ext) => { const a = rampAt(R, u0, 0), b = rampAt(R, u1, 0); return { ax: a[0], az: a[1], bx: b[0], bz: b[1], ya, yb, w: hw, ext, ramp: true }; };
    env.addDeck(s(0, e, top(0), top(e), w, false));
    env.addDeck(s(e + 0.05, e + 6, h1 - 1, h1 - 1, w + 1, true)); // ההמשך מתחת לקרקע — קצה הסיפון לא מתפשט כמישור (כמו rockslide.js)
  }
}

export function buildStuntRamps(env, kit) { for (const id in RAMPS) one(env, RAMPS[id], kit); return Object.keys(RAMPS).length; }
