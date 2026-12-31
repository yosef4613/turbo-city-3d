// הצפון — הגאומטריה הקבועה (r8-north): הרציף והחניה באגם, שביל ההליכה, המצפה, כיכר הכפר, מתחם הזינוק של הראלי והשלטים.
// הכול דרך env.geo / env.signBoard — אריחי עיר וגיליון שלטים. במשחק הבנייה רצה פעמיים (late.js): בטעינה (env.lay) רק מה שהעולם צריך —
// התנגשות, דקים, פנסים ואנשים, בלי גאומטריה; והגאומטריה עצמה — בצעדים, כשמתקרבים. בבדיקות סינכרוניות — פעם אחת, הכול.
// המידות והמקומות: src/shared/north.js. צורות העזר — של הפארקים (parks/prims.js).
import * as THREE from 'three';
import { K } from '../materials.js';
import { FONT } from '../brands.js';
import { LAMP_SODIUM } from '../lamps.js';
import { PL, LAMP, C, mul, quadC, triOut, slab, blob, tube } from '../parks/prims.js';
import { stepMark } from '../../../core/far_region.js';
import { dressVillage } from './village.js';
import { dressRally } from './rallysite.js';
import { LAKE, NPIER, TRAIL, TRAIL_W, NROADS, nroad, pad, HOUSES, shopFront, lakeEdge, rallyGates, NORTH_HUB, trailBenches, LOOK } from '../../../shared/north.js';

const TAU = Math.PI * 2;
const GRAVEL = [K.DIRT, 0, 3, 0], PAVE = [K.PAVERS, 0, 3, 0], STONE = [K.STONE, 0, 3, 0];
const rng = (s) => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** מיד, בלי צעדים */
export function buildNorthStatic(env) { const it = northSteps(env); let r = it.next(); while (!r.done) r = it.next(); return r.value; }
export function* northSteps(env) {
  const H = env.H, W = (x, z) => env.geo(x, z, 'walls'), G = (x, z) => env.geo(x, z, 'ground');
  const stat = { boxes: 0, decks: 0, signs: 0 };
  // rail — גם רכבים נעצרים
  const collide = (x, z, hx, hz, y0, h, rail = true) => { env.addCollider({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, h, y0: y0 - 0.5, y1: y0 + h, rail, id: 'north:' + stat.boxes++ }, null); };
  const wood = C('#A9713F'), woodD = C('#7A4E2B'), woodL = C('#C08A55'), iron = C('#33403C'), stone = C('#D8C6A2'), stoneD = C('#B29C78');

  // ---------- שלט על שני עמודים: h — לאן הפנים שלו (0 צפון, עם השעון) ----------
  function sign(x, z, h, w, hh, up, draw, o = {}) {
    const y = H(x, z), g = W(x, z), rx = Math.cos(h), rz = Math.sin(h), fx = Math.sin(h), fz = -Math.cos(h);
    for (const s of [-1, 1]) { const px = x + rx * s * (w / 2 - 0.12) - fx * 0.09, pz = z + rz * s * (w / 2 - 0.12) - fz * 0.09; g.box(px, y - 0.3, pz, 0.12, 0.12, up + hh + 0.42, h, o.post || woodD, PL); }
    g.box(x - fx * 0.05, y + up - 0.05, z - fz * 0.05, w + 0.1, 0.07, hh + 0.1, h, o.post || woodD, PL, { bottom: true });
    const cell = env.signBoard.cell(Math.round(w * 210), Math.round(hh * 210), draw);
    env.signBoard.add(cell, new THREE.PlaneGeometry(w, hh), x + fx * 0.02, y + up + hh / 2, z + fz * 0.02, Math.PI - h, [0.12, 0.55]);
    collide(x, z, Math.abs(rx) * w / 2 + 0.12, Math.abs(rz) * w / 2 + 0.12, y, up + hh, false); stat.signs++;
  }
  // לוח עץ עם כותרת ושורות
  const board = (title, lines, tone = '#2f5d3a') => (g, w, h) => {
    g.fillStyle = '#6a4525'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3e7c9'; g.fillRect(10, 10, w - 20, h - 20); g.fillStyle = tone; const t = lines.length ? h * 0.36 : h - 20; g.fillRect(10, 10, w - 20, t);
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff8e2'; let s = Math.min(t * 0.72, 90); do { g.font = `900 ${s}px ${FONT}`; s -= 2; } while (g.measureText(title).width > w - 50 && s > 12); g.fillText(title, w / 2, 10 + t / 2);
    g.fillStyle = '#3b2a18'; lines.forEach((l, i) => { let q = Math.min(h * 0.13, 40); do { g.font = `700 ${q}px ${FONT}`; q -= 1; } while (g.measureText(l).width > w - 44 && q > 10); g.fillText(l, w / 2, t + 14 + (h - t - 26) * ((i + 0.5) / lines.length)); });
  };
  // תמרור כיוון ירוק: [שם, חץ]
  const guide = (rows) => (g, w, h) => {
    g.fillStyle = '#f6f6f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f6b45'; g.fillRect(7, 7, w - 14, h - 14); g.direction = 'rtl'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
    rows.forEach(([t, a], i) => {
      const y = 7 + ((h - 14) * (i + 0.5)) / rows.length, r = Math.min(44, ((h - 14) / rows.length) * 0.62); let s = r; do { g.font = `800 ${s}px ${FONT}`; s -= 1; } while (g.measureText(t).width > w - 118 && s > 12);
      g.textAlign = 'right'; g.fillText(t, w - 26, y); g.save(); g.translate(48, y); g.rotate({ up: 0, right: Math.PI / 2, left: -Math.PI / 2 }[a]); g.beginPath(); g.moveTo(0, -r * 0.62); g.lineTo(r * 0.5, 0); g.lineTo(r * 0.17, 0); g.lineTo(r * 0.17, r * 0.6); g.lineTo(-r * 0.17, r * 0.6); g.lineTo(-r * 0.17, 0); g.lineTo(-r * 0.5, 0); g.fill(); g.restore();
    });
  };

  // ---------- ספסל שפונה ל-h ----------
  function bench(x, z, h, y = H(x, z)) {
    const g = W(x, z), fx = Math.sin(h), fz = -Math.cos(h), a = h;
    for (const s of [-0.7, 0.7]) g.box(x + Math.cos(a) * s, y - 0.1, z + Math.sin(a) * s, 0.08, 0.46, 0.52, a, iron, PL, { noTop: true });
    slab(g, x, y + 0.42, z, 1.8, 0.46, 0.06, a, wood); slab(g, x - fx * 0.24, y + 0.56, z - fz * 0.24, 1.8, 0.06, 0.4, a, wood);
    const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); collide(x, z, (1.8 * c + 0.5 * s) / 2, (1.8 * s + 0.5 * c) / 2, y, 0.9, false);
  }
  const lamp = (x, z, y = H(x, z)) => {
    const g = W(x, z); g.cyl(x, y - 0.2, z, 0.09, 0.06, 2.9, 5, iron, PL, { noTop: true }); g.cyl(x, y + 2.62, z, 0.13, 0.2, 0.34, 6, C('#FFD9A0'), LAMP); g.cyl(x, y + 2.96, z, 0.27, 0.05, 0.2, 6, iron, PL);
    env.spots.push([x, z, 9, 0xffb35c, 0.6, LAMP_SODIUM, y + 2.8 - H(x, z)]); collide(x, z, 0.12, 0.12, y, 2.8);
  };
  // רצועת עפר או ריצוף לאורך קו, עם שוליים שיורדים אל הקרקע
  function ribbon(P, hw, c0, c1, par, lift = 0.07, y = null, from = 0, to = 1e9) {
    const n = P.length, N = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const at = (i, o, up) => { const x = P[i][0] + N[i][0] * o, z = P[i][1] + N[i][1] * o; return [x, (y ?? H(x, z)) + up, z]; }, cs = mul(c1, 0.9);
    for (let i = from; i + 1 < n && i < to; i++) {
      const g = G(P[i][0], P[i][1]), j = i + 1, k = 0.94 + 0.12 * ((i * 7) % 5) / 5, a = mul(c0, k), b = mul(c1, k);
      for (const s of [-1, 1]) {
        quadC(g, at(i, 0, lift + 0.012), at(j, 0, lift + 0.012), at(j, hw * s, lift), at(i, hw * s, lift), a, a, b, b, par);
        quadC(g, at(i, hw * s, lift), at(j, hw * s, lift), at(j, (hw + 0.6) * s, -0.34), at(i, (hw + 0.6) * s, -0.34), b, b, cs, cs, GRAVEL);
      }
    }
  }
  // עיגול ריצוף ישר בגובה y; rings: [r0, r1, צבע, חומר]
  function disc(x, z, y, rings, n = 32, skirt = 0.5) {
    const g = G(x, z), P = (t, r, up = 0) => [x + Math.cos(t) * r, y + up, z + Math.sin(t) * r];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU;
      for (const [r0, r1, c, par] of rings) { const q = mul(c, i % 2 ? 1 : 0.96); quadC(g, P(a, r0), P(b, r0), P(b, r1), P(a, r1), q, q, q, q, par); }
      const R = rings[rings.length - 1][1]; triOut(g, P(a, R), P(b, R), P(a, R + 0.12, -skirt), [x, y - 1, z], stoneD); triOut(g, P(b, R), P(b, R + 0.12, -skirt), P(a, R + 0.12, -skirt), [x, y - 1, z], stoneD);
    }
  }

  // ================= האגם =================
  if (!env.lay) for (let i = 0; i + 1 < TRAIL.length; i += 12) { ribbon(TRAIL, TRAIL_W, C('#C9A272'), C('#A9824F'), GRAVEL, 0.07, null, i, i + 12); yield; }
  for (const b of trailBenches()) bench(b.x, b.z, b.h);
  { // החניה: רחבת חצץ, גזעים שמסמנים את המקומות, ושלט
    const p = pad('parking'), y = H(p.x, p.z) + 0.09; ribbon([[1826, -452], [1846, -453], [1855.6, -453.5]], 4.2, C('#C3AD86'), C('#B79F76'), GRAVEL, 0.085); // הכניסה מהדרך
    disc(p.x, p.z, y, [[0, 6, C('#C3AD86'), GRAVEL], [6, 13.4, C('#B79F76'), GRAVEL]], 30, 0.6);
    const g = W(p.x, p.z);
    for (let i = 0; i < 6; i++) { const z = p.z - 9 + i * 3.4, x = p.x - 10.4; if (Math.abs(z - (NPIER.z - 0)) < 2.6 || Math.abs(z + 444) < 2) continue; tube(g, [x, y + 0.16, z - 1.1], [x, y + 0.16, z + 1.1], 0.17, 6, woodD, woodL); collide(x, z, 0.2, 1.1, y, 0.4); }
    // השלט "אגם הצפון" — ליד הכביש, פונה למי שמגיע מדרום
    sign(1868, -424, 2.75, 3.4, 1.5, 1.0, board('אגם הצפון', ['רציף דיג · שביל הליכה', 'קיוסק וחניה']));
    sign(NPIER.x0 + 4, NPIER.z - 3.4, Math.PI / 2, 2, 1.25, 0.9, board('הרציף', ['דגי האגם: אמנון, קרפיון, פורל', 'עמדת דיג בקצה', 'משתכשכים? רק ליד החוף'], '#1f6075'));
    for (const [x, z] of [[p.x - 11.5, p.z + 8], [p.x - 6, p.z - 12.4]]) lamp(x, z);
  }
  yield;
  stepMark.at = 'north pier';
  { // הרציף: קרשים, עמודים, מעקה בצדדים וראש רחב
    const q = NPIER, y = q.y, g = W(q.x1, q.z), r = rng(77), xe = q.x1, hx0 = xe, hx1 = xe - q.headD;
    const yF = H(q.x0 + 0.6, q.z) + 0.04;
    env.addDeck({ ei: -1, ax: q.x0 + 2.4, az: q.z, bx: q.x0, bz: q.z, ya: H(q.x0 + 2.4, q.z) + 0.02, yb: y, w: q.hw, ext: false, park: true });
    env.addDeck({ ei: -1, ax: q.x0, az: q.z, bx: hx0 - 0.4, bz: q.z, ya: y, yb: y, w: q.hw, ext: false, park: true });
    { const cx = (hx0 + hx1) / 2, w = q.headD / 2; env.addDeck({ ei: -1, ax: cx, az: q.z - q.headHW + w, bx: cx, bz: q.z + q.headHW - w, ya: y, yb: y, w, ext: false, park: true }); stat.decks += 3; } void yF;
    const plank = (x, z0, z1, w, yy) => g.box(x, yy - 0.07, (z0 + z1) / 2, w, z1 - z0, 0.07, 0, mul(woodL, 0.86 + r() * 0.24), PL);
    for (let x = q.x0 + 2.3; x > q.x0; x -= 0.42) { const t = (q.x0 + 2.4 - x) / 2.4; plank(x, q.z - q.hw, q.z + q.hw, 0.38, H(q.x0 + 2.4, q.z) + 0.02 + (y - H(q.x0 + 2.4, q.z) - 0.02) * t); }
    for (let x = q.x0 - 0.2; x > hx0; x -= 0.42) plank(x, q.z - q.hw, q.z + q.hw, 0.38, y);
    for (let x = hx0 - 0.2; x > hx1; x -= 0.42) plank(x, q.z - q.headHW, q.z + q.headHW, 0.38, y);
    for (const s of [-1, 1]) g.box((q.x0 + hx0) / 2, y - 0.27, q.z + s * (q.hw - 0.25), q.x0 - hx0, 0.14, 0.2, 0, woodD, PL);
    const post = (x, z, up = 1.02) => g.cyl(x, LAKE.y - 2.6, z, 0.12, 0.1, 2.6 + (y - LAKE.y) + up, 6, woodD, PL);
    const xs = []; for (let x = q.x0 - 0.3; x > hx0 - 0.1; x -= 2.9) xs.push(x);
    for (const s of [-1, 1]) {
      const z = q.z + s * q.hw; xs.forEach((x) => post(x, z)); post(hx0, z);
      for (const h of [0.55, 0.98]) g.beam(q.x0 - 0.3, y + h, z, hx0, y + h, z, 0.08, wood, PL);
      collide((q.x0 + hx0) / 2, z, (q.x0 - hx0) / 2, 0.09, y, 1.05);
      // הראש: עמודים נמוכים בפינות, ומעקה רק בצד החוף
      for (const x of [hx0, hx1]) post(x, q.z + s * q.headHW, 0.5);
      g.beam(hx0, y + 0.98, z, hx0, y + 0.98, q.z + s * q.headHW, 0.08, wood, PL); g.beam(hx0, y + 0.55, z, hx0, y + 0.55, q.z + s * q.headHW, 0.08, wood, PL); post(hx0, q.z + s * q.headHW);
      collide(hx0, q.z + s * (q.hw + q.headHW) / 2, 0.09, (q.headHW - q.hw) / 2, y, 1.05);
    }
    // ארגז ציוד, דלי ומחזיקי חכות; עמוד שעוצר רכב בכניסה
    g.box(hx0 - 0.6, y, q.z + 2.7, 0.7, 0.45, 0.4, 0, C('#3F6E8C'), PL, { topCol: C('#2F5670') }); g.cyl(hx0 - 0.6, y, q.z - 2.7, 0.16, 0.2, 0.32, 8, C('#D2683A'), PL, { topCol: C('#2F6C7A') });
    collide(hx0 - 0.6, q.z + 2.7, 0.36, 0.25, y, 0.4);
    for (const s of [-0.75, 0.75]) { const x = q.x0 + 2.9, z = q.z + s; g.cyl(x, H(x, z) - 0.2, z, 0.12, 0.12, 1, 7, woodD, PL, { topCol: C('#EDE3CC') }); collide(x, z, 0.13, 0.13, H(x, z), 0.8); }
    lamp(q.x0 + 1.2, q.z - q.hw - 0.5);
    { const x = hx1 + 0.35, z = q.z - q.headHW + 0.3; g.cyl(x, y, z, 0.05, 0.05, 1.7, 5, iron, PL, { noTop: true }); g.cyl(x, y + 1.7, z, 0.12, 0.16, 0.26, 6, C('#FFD9A0'), LAMP); env.spots.push([x, z, 8, 0xffb35c, 0.6, LAMP_SODIUM, y + 1.8 - H(x, z)]); }
  }
  yield;
  stepMark.at = 'north rocks';
  { // סלעים על קו המים
    const r = rng(4021);
    for (let i = 0; i < 90; i++) {
      const t = r() * TAU, k = 0.96 + r() * 0.1, x = LAKE.x + Math.cos(t) * LAKE.rx * k, z = LAKE.z + Math.sin(t) * LAKE.rz * k, e = lakeEdge(x, z);
      if (e < -3 || e > 3.5 || (Math.abs(z - NPIER.z) < 6 && x > LAKE.x)) continue; const s = 0.3 + r() * r() * 1.3;
      blob(W(x, z), x, H(x, z) - 0.1, z, s * 1.2, s * 0.8, s, r, e < 0.5 ? C('#9A8C74') : C('#C9BA98'), 5, 0.6); if (s > 0.8) collide(x, z, s * 0.8, s * 0.7, H(x, z), s * 0.7);
    }
  }

  yield;
  stepMark.at = 'north lookout';
  // ================= המצפה =================
  {
    const p = LOOK, y = H(p.x, p.z) + 0.12, g = W(p.x, p.z), P = (t, r) => [p.x + Math.cos(t) * r, p.z + Math.sin(t) * r];
    disc(p.x, p.z, y, [[0, 2.4, C('#C98A5A'), PAVE], [2.4, 8, C('#E2CFA6'), PAVE], [8, p.r, C('#C98A5A'), PAVE]], 36, 1.6);
    // רחבת החניה שבקצה הדרך
    disc(pad('lookout').x, pad('lookout').z - 6, H(p.x, pad('lookout').z) + 0.085, [[0, 9.6, C('#B9A47C'), GRAVEL]], 28, 0.6);
    // קיר אבן נמוך ומעקה סביב הקשת הדרומית
    const n = 22, a0 = -0.25, a1 = Math.PI + 0.25;
    for (let i = 0; i <= n; i++) {
      const t = a0 + ((a1 - a0) * i) / n, c = P(t, p.r - 0.25), u = t + Math.PI / 2;
      if (i < n) { const b = P(t + (a1 - a0) / n, p.r - 0.25), m = [(c[0] + b[0]) / 2, (c[1] + b[1]) / 2], L = Math.hypot(b[0] - c[0], b[1] - c[1]); g.box(m[0], y - 0.6, m[1], L + 0.06, 0.4, 1.1, Math.atan2(b[1] - c[1], b[0] - c[0]), i % 2 ? stone : mul(stone, 0.95), PL, { topCol: C('#EADCBC') }); g.beam(c[0], y + 1.02, c[1], b[0], y + 1.02, b[1], 0.07, iron, PL); }
      g.box(c[0], y + 0.5, c[1], 0.07, 0.07, 0.55, u, iron, PL); collide(c[0], c[1], 0.62, 0.62, y, 1.05);
    }
    // המשקפות
    for (const s of p.scopes) {
      const fx = Math.sin(s.h), fz = -Math.cos(s.h); g.cyl(s.x, y, s.z, 0.2, 0.14, 0.12, 10, iron, PL); g.cyl(s.x, y + 0.1, s.z, 0.07, 0.06, 1.1, 8, C('#4C6A72'), PL);
      g.box(s.x, y + 1.2, s.z, 0.34, 0.16, 0.12, s.h, iron, PL); for (const e of [-0.1, 0.1]) { const x = s.x + Math.cos(s.h) * e, z = s.z + Math.sin(s.h) * e; tube(g, [x - fx * 0.24, y + 1.4, z - fz * 0.24], [x + fx * 0.3, y + 1.36, z + fz * 0.3], 0.085, 8, C('#2F6E78'), C('#9FC7D2')); }
      collide(s.x, s.z, 0.2, 0.2, y, 1.4, false);
    }
    bench(p.x - 4.6, p.z + 1.2, Math.PI, y); bench(p.x + 4.6, p.z + 1.2, Math.PI, y);
    // סככת צל: ארבעה עמודי עץ, קורות ורפפות
    const sx = p.x, sz = p.z - 5.6;
    for (const a of [-2.6, 2.6]) for (const b of [-1.3, 1.3]) { g.box(sx + a, y, sz + b, 0.22, 0.22, 2.6, 0, woodD, PL); collide(sx + a, sz + b, 0.13, 0.13, y, 2.6); }
    for (const b of [-1.3, 1.3]) g.box(sx, y + 2.6, sz + b, 6.2, 0.18, 0.2, 0, woodD, PL); for (let a = -3; a <= 3.01; a += 0.5) g.box(sx + a, y + 2.8, sz, 0.12, 3.6, 0.14, 0, wood, PL);
    slab(g, sx, y + 0.42, sz, 3.6, 0.5, 0.08, 0, wood); for (const a of [-1.5, 1.5]) g.box(sx + a, y, sz, 0.12, 0.44, 0.42, 0, stoneD, PL); collide(sx, sz, 1.8, 0.28, y, 0.5, false);
    sign(p.x - 8.6, p.z - 6.2, Math.PI * 0.62, 2.7, 1.55, 0.95, board('מצפה הרכס', ['מכאן רואים את האגם, הכפר,', 'השדות, ובאופק — העיר כולה', 'משקפות: F']));
    lamp(p.x - 8.8, p.z - 1.5, y); lamp(p.x + 8.8, p.z - 1.5, y);
  }

  yield;
  stepMark.at = 'north square';
  // ================= הכפר =================
  {
    const v = pad('square'), y = H(v.x, v.z) + 0.47, g = W(v.x, v.z); // מעל הדשא של אי הכיכר (city/roads.js)
    // האי שבאמצע הכיכר: ריצוף, באר אבן עם גג רעפים, וספסלים (העץ — shared/north.js)
    disc(v.x, v.z, y, [[0, 2.2, C('#C98A5A'), PAVE], [2.2, 5.6, C('#E4D3AC'), PAVE]], 28, 0.3);
    const wx = v.x - 1.7, wz = v.z + 0.6; g.cyl(wx, y, wz, 1.02, 1.0, 0.85, 14, stone, [K.PLAIN, 0, 3, 0], { topCol: stoneD }); g.cyl(wx, y + 0.86, wz, 0.72, 0.72, 0.01, 14, C('#1F4B57'), PL);
    for (const s of [-1, 1]) g.box(wx + s * 0.9, y + 0.7, wz, 0.13, 0.13, 1.7, 0, woodD, PL); tube(g, [wx - 0.95, y + 1.75, wz], [wx + 0.95, y + 1.75, wz], 0.09, 8, wood, woodL); g.beam(wx, y + 1.7, wz, wx, y + 1.1, wz, 0.03, C('#C9B68B'), PL); g.cyl(wx, y + 0.92, wz, 0.13, 0.17, 0.24, 8, C('#8A5A32'), PL);
    { const t = C('#B4502F'), a = [wx - 1.35, y + 2.35, wz - 0.95], b = [wx + 1.35, y + 2.35, wz - 0.95], c = [wx + 1.35, y + 2.35, wz + 0.95], d = [wx - 1.35, y + 2.35, wz + 0.95], e = [wx - 1.2, y + 3.05, wz], f = [wx + 1.2, y + 3.05, wz], o = [wx, y + 2.4, wz]; for (const [p, q, r2] of [[a, b, f], [a, f, e], [d, c, f], [d, f, e], [a, d, e], [b, c, f]]) triOut(g, p, q, r2, o, t); for (const [p, q, r2] of [[a, b, c], [a, c, d]]) triOut(g, p, q, r2, [wx, y + 5, wz], mul(t, 0.5)); }
    collide(wx, wz, 0.95, 0.95, y, 2.2); bench(v.x + 1.2, v.z - 3.9, 0, y); bench(v.x + 0.6, v.z + 4.0, Math.PI, y);
    // שלט הכניסה לכפר — לפני הבתים הראשונים, ליד הדרך מהאגם
    { const P = nroad('village').pts, i = 13, a = P[i - 1], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; sign(P[i][0] - tz * 6.4, P[i][1] + tx * 6.4, Math.atan2(-tx, tz), 3, 1.35, 0.95, board('כפר האגם', ['מכולת · קפה · כיכר', 'נסיעה איטית, ילדים ברחוב'])); }
    { const P = nroad('climb').pts, i = 8, a = P[i - 1], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; sign(P[i][0] - tz * 6, P[i][1] + tx * 6, Math.atan2(-tx, tz), 2.8, 0.75, 1.5, guide([['מצפה הרכס', 'up']]), { post: iron }); }
  }

  yield;
  stepMark.at = 'north doors';
  // שבילי ריצוף אל הדלתות: מהדרך או מהכיכר אל החזית של החנויות
  for (const h of HOUSES) {
    if (!h.shop) continue; const f = shopFront(h);
    ribbon([f.door, [(f.door[0] + f.road[0]) / 2, (f.door[1] + f.road[1]) / 2], f.road], 1.7, C('#E6D6B2'), C('#CDB88C'), PAVE, 0.09);
  }

  yield;
  stepMark.at = 'north rally';
  // ================= הראלי =================
  {
    const gt = rallyGates(), s = gt[0], y = H(s.x, s.z), g = W(s.x, s.z), rx = Math.cos(s.heading), rz = Math.sin(s.heading), red = C('#D23B2E'), white = C('#F4F1E6'), D = 5.6;
    // שער הזינוק: שני מגדלי צינורות ושלט רחב משני הצדדים
    for (const e of [-1, 1]) {
      const x = s.x + rx * D * e, z = s.z + rz * D * e, y0 = H(x, z);
      for (const a of [-0.3, 0.3]) for (const b of [-0.3, 0.3]) g.box(x + rx * a - rz * b, y0 - 0.2, z + rz * a + rx * b, 0.09, 0.09, 5.4 + y - y0, s.heading, iron, PL);
      for (let k = 0; k < 5; k++) { const h = y + 0.2 + k * 1.02; for (const b of [-0.3, 0.3]) g.beam(x - rx * 0.3 - rz * b, h, z - rz * 0.3 + rx * b, x + rx * 0.3 - rz * b, h + 0.95, z + rz * 0.3 + rx * b, 0.05, k % 2 ? red : white, PL); }
      collide(x, z, 0.5, 0.5, y0, 5);
    }
    g.box(s.x, y + 4.1, s.z, D * 2 + 0.6, 0.3, 1.15, s.heading, C('#1D2B33'), PL, { bottom: true });
    const cell = env.signBoard.cell(1400, 150, (c, w, h) => {
      c.fillStyle = '#c8321f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#161616'; for (const x of [0, w - 160]) if (i < 8) c.fillRect(x + i * 20, j * 75, 20, 75); }
      c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = `900 104px ${FONT}`; c.fillText('ראלי היער', w / 2, h / 2 + 4); c.font = `800 44px ${FONT}`; c.fillText('זינוק', w - 215, h / 2 + 3); c.fillText('סיום', 215, h / 2 + 3);
    });
    for (const e of [1, -1]) { const h = s.heading + (e > 0 ? Math.PI : 0); env.signBoard.add(cell, new THREE.PlaneGeometry(D * 2 + 0.4, 1.12), s.x + Math.sin(h) * 0.17, y + 4.68, s.z - Math.cos(h) * 0.17, Math.PI - h, [0.15, 0.7]); }
    // קו הזינוק
    { const a = (u, v) => { const x = s.x + rx * u + rz * v, z = s.z + rz * u - rx * v; return [x, H(x, z) + 0.13, z]; }; for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) { const c = (i + j) % 2 ? white : C('#22262A'), u = -3 + i * 0.5, v = j * 0.5; quadC(G(s.x, s.z), a(u, v), a(u + 0.5, v), a(u + 0.5, v + 0.5), a(u, v + 0.5), c, c, c, c, [K.MARK, 0, 3, 0]); } }
    // ביתן השעון והדגל, ומחסומי צמיגים
    const hx = s.x + rx * 11, hz = s.z + rz * 11, hy = H(hx, hz); g.box(hx, hy - 0.2, hz, 3, 2.4, 2.5, s.heading, C('#E7DCC2'), PL); g.box(hx, hy + 2.3, hz, 3.7, 3.1, 0.16, s.heading, red, PL, { bottom: true }); g.box(hx - rx * 1.52, hy + 1, hz - rz * 1.52, 0.06, 1.7, 0.95, s.heading, C('#6FA6B8'), PL); collide(hx, hz, 1.9, 1.9, hy, 2.6);
    const tyres = (x, z, n2) => { const y0 = H(x, z); for (let i = 0; i < n2; i++) W(x, z).cyl(x, y0 - 0.05 + i * 0.27, z, 0.36, 0.36, 0.25, 9, i % 2 ? white : C('#23272B'), PL); collide(x, z, 0.36, 0.36, y0, n2 * 0.27); };
    for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const u = e * (6.6 + (i % 2) * 0.1), v = 4 + i * 2.2; tyres(s.x + rx * u + rz * v, s.z + rz * u - rx * v, 3); }
    // חיצי פנייה בעיקולים החדים: שלט אדום־לבן בצד החיצוני
    const arrows = env.signBoard.cell(300, 150, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#d0311f'; for (let i = 0; i < 3; i++) { const x = 20 + i * 95; c.beginPath(); c.moveTo(x, 12); c.lineTo(x + 40, 12); c.lineTo(x + 85, h / 2); c.lineTo(x + 40, h - 12); c.lineTo(x, h - 12); c.lineTo(x + 45, h / 2); c.fill(); } });
    let last = -99; stat.arrows = 0;
    for (const id of ['rallyA', 'rallyB', 'rallyC']) {
      yield;
      const P = nroad(id).pts;
      for (let i = 5; i + 5 < P.length; i++) {
        const a = Math.atan2(P[i][0] - P[i - 5][0], -(P[i][1] - P[i - 5][1])), b = Math.atan2(P[i + 5][0] - P[i][0], -(P[i + 5][1] - P[i][1])); let t = Math.atan2(Math.sin(b - a), Math.cos(b - a));
        if (Math.abs(t) < 0.3 || Math.abs(i - last) < 10) continue; last = i; const h0 = (a + b) / 2 + (Math.abs(b - a) > Math.PI ? Math.PI : 0), sd = t > 0 ? -1 : 1, x = P[i][0] + Math.cos(h0) * sd * 5.4, z = P[i][1] + Math.sin(h0) * sd * 5.4, y0 = H(x, z), face = a + Math.PI - sd * 0.2;
        if (NROADS.some((r) => r.pts.some((q) => Math.hypot(q[0] - x, q[1] - z) < 4.2))) continue;
        W(x, z).box(x - Math.sin(face) * 0.06, y0 - 0.2, z + Math.cos(face) * 0.06, 0.1, 0.06, 1.7, face, iron, PL);
        const geo = new THREE.PlaneGeometry(1.7, 0.85); if (t < 0) { const u = geo.attributes.uv; for (let q = 0; q < u.count; q++) u.setX(q, 1 - u.getX(q)); }
        env.signBoard.add(arrows, geo, x, y0 + 1.15, z, Math.PI - face, [0.15, 0.4]); collide(x, z, 0.15, 0.15, y0, 1.3, false); stat.arrows++;
        for (const o of [-1.3, 1.3]) { const bx = x + Math.sin(h0) * o * 1.5 + Math.cos(h0) * sd * 0.7, bz = z - Math.cos(h0) * o * 1.5 + Math.sin(h0) * sd * 0.7; tyres(bx, bz, 2); }
      }
      last = -99;
    }
  }

  yield;
  stepMark.at = 'north road signs';
  // ================= שילוט בדרך =================
  sign(NORTH_HUB[0] + 14, NORTH_HUB[1] - 9, -Math.PI / 2 - 0.1, 3.3, 1.75, 1.7, guide([['אגם הצפון', 'up'], ['כפר האגם', 'up'], ['ראלי היער', 'up']]), { post: iron });
  { const P = nroad('fields').pts, i = P.length - 9, a = P[i - 1], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; sign(P[i][0] - tz * 6.6, P[i][1] + tx * 6.6, Math.atan2(-tx, tz), 3.2, 1.2, 1.7, guide([['אגם וכפר', 'up'], ['ראלי היער', 'right']]), { post: iron }); }
  void STONE;
  // סיבוב 2: החצרות, השוליים, הכיכר, שערי הראלי והצופים
  // fine — פרטים קטנים: שכבת הפרטים של העיר (env.detail), נבנית רק מקרוב; עבודה אחת לכל 30 מ'
  const cells = new Map(), fine = (x, z, fn) => { const k = Math.floor(x / 30) + ',' + Math.floor(z / 30), c = cells.get(k); if (c) c.l.push(fn); else cells.set(k, { x, z, l: [fn] }); };
  const kit = { W, G, H, fine, collide, sign, board, bench, lamp, ribbon, disc, rng, stat };
  yield; stat.people = [...(yield* dressVillage(env, kit)), ...(yield* dressRally(env, kit))]; yield;
  for (const c of cells.values()) env.detail(c.x, c.z, (g) => { for (const fn of c.l) fn(g); }); stat.fine = cells.size;
  return stat;
}
