// דיג — המקומות (מכונה 86): שפת האבן, המזחים, הביתן והשלט של בריכת הדיג; מזח הדיג בטיילת; ציוד העמדות; מתלי הרשתות ושולחן המיון.
// הכול דרך env.geo — מתאחד לאריחי העיר: אפס קריאות ציור נוספות, גם כשלא דגים. המקומות והמידות: src/shared/fishing_places.js.
import * as THREE from 'three';
import { K } from '../../city/materials.js';
import { FONT } from '../../city/brands.js';
import { LAMP_SODIUM } from '../../city/lamps.js';
import { PL, LAMP, C, mul, quadC, triC, triOut, blob, blade, tube } from '../../city/parks/prims.js';
import { parkRng } from '../../../shared/parks.js';
import { NETPIER, NETMARKET, netpierDecks } from '../../../shared/trawl.js';
import { PIER, JETTY, RACKS, SORTING, dirXZ, pondDecks, jettyDecks, fishingSpots } from '../../../shared/fishing_places.js';

const TAU = Math.PI * 2, STONE = [K.STONE, 0, 3, 0], METAL = [K.METAL, 1, 3, 0], EM = [0.05, 0.55];
const WOOD = ['#B58A5C', '#A97D50', '#C09668', '#9E7449', '#B08659'], POST = '#6E4E31', DARK = '#54402C', ROPE = '#D9C79B';

export function buildPlaces(plan, env) {
  const pk = plan.parks.find((p) => p.lake && p.lake.fish), H = env.H, stat = { tris: 0, colliders: 0 };
  const G = (x, z) => env.geo(x, z, 'walls');
  let nBox = 0;
  const collide = (x0, x1, z0, z1, y0, h) => { env.addCollider({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1), h, y0, y1: y0 + h, id: 'fish:' + nBox++, rail: true }, null); stat.colliders++; };
  // מסגרת מקומית: f קדימה (הכיוון a), s ימינה
  const frame = (x, z, a) => { const [fx, fz] = dirXZ(a), sx = -fz, sz = fx; return { x, z, a, fx, fz, sx, sz, ang: Math.atan2(sz, sx), at: (s, f) => [x + sx * s + fx * f, z + sz * s + fz * f] }; };
  // תיבה במסגרת: s, f המרכז; w לרוחב, d לעומק
  const box = (g, F, s, f, y, w, d, h, c, par = PL, o) => { const p = F.at(s, f); g.box(p[0], y, p[1], w, d, h, F.ang, typeof c === 'string' ? C(c) : c, par, o); };
  const P3 = (F, s, f, y) => { const p = F.at(s, f); return [p[0], y, p[1]]; };
  const hit = (F, s0, s1, f0, f1, y0, h) => { const q = [F.at(s0, f0), F.at(s1, f0), F.at(s1, f1), F.at(s0, f1)]; collide(Math.min(...q.map((p) => p[0])), Math.max(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[1])), y0, h); };
  const rnd = parkRng(8806);
  const plank = () => mul(C(WOOD[(rnd() * WOOD.length) | 0]), 0.9 + rnd() * 0.16);

  // ---------- קרשי דק לרוחב הקטע, עם רווח כהה ביניהם; ya→yb ----------
  function deck(F, f0, f1, hw, ya, yb, { step = 0.3, fascia = true, over = 0.05 } = {}) {
    const L = f1 - f0, n = Math.max(1, Math.round(L / step)), y = (f) => ya + ((yb - ya) * (f - f0)) / L;
    for (let i = 0; i < n; i++) {
      const a = f0 + (L * i) / n, b = a + (L / n) * 0.93, c = plank(), o = over * (0.4 + rnd() * 0.8), w = hw + o, g = G(...F.at(0, a)), e = mul(c, 0.86);
      quadC(g, P3(F, -w, a, y(a)), P3(F, w, a, y(a)), P3(F, w, b, y(b)), P3(F, -w, b, y(b)), e, c, c, e, PL);
      quadC(g, P3(F, -w, b, y(b)), P3(F, w, b, y(b)), P3(F, w, b, y(b) - 0.05), P3(F, -w, b, y(b) - 0.05), C(DARK), C(DARK), C(DARK), C(DARK), PL, false);
    }
    const g = G(...F.at(0, (f0 + f1) / 2)), d = C(DARK);
    quadC(g, P3(F, -hw, f0, ya - 0.05), P3(F, hw, f0, ya - 0.05), P3(F, hw, f1, yb - 0.05), P3(F, -hw, f1, yb - 0.05), d, d, d, d, PL);
    if (fascia) for (const s of [-1, 1]) { const o = P3(F, 0, (f0 + f1) / 2, ya - 0.1), A = P3(F, s * hw, f0, ya - 0.04), B = P3(F, s * hw, f1, yb - 0.04), c = C(POST); triOut(g, A, B, [A[0], A[1] - 0.2, A[2]], o, c); triOut(g, B, [B[0], B[1] - 0.2, B[2]], [A[0], A[1] - 0.2, A[2]], o, c); }
  }
  // כלונס עגול עם ראש בהיר ו(אם רוצים) ליפוף חבל
  function pile(F, s, f, y0, y1, r = 0.11, rope = false) {
    const [x, z] = F.at(s, f), g = G(x, z); g.cyl(x, y0, z, r * 1.08, r, y1 - y0, 7, C(POST), PL, { topCol: C('#C9AE86') });
    if (rope) g.cyl(x, y1 - 0.3, z, r + 0.03, r + 0.03, 0.14, 7, C(ROPE), PL, { noTop: true });
  }
  // חבל שנופל בקשת בין שתי נקודות
  function rope(a, b, sag, r = 0.018, c = ROPE, n = 5) { const g = G(a[0], a[2]); let p = a; for (let i = 1; i <= n; i++) { const t = i / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; tube(g, p, q, r, 3, C(c)); p = q; } }

  // ---------- שלטים ----------
  const cells = new Map();
  const cell = (k, w, h, draw) => { if (!env.signBoard) return null; let c = cells.get(k); if (!c) cells.set(k, (c = env.signBoard.cell(w, h, draw))); return c; };
  const text = (x, t, X, Y, px, col, wt = 900, al = 'center') => { x.direction = 'rtl'; x.textAlign = al; x.textBaseline = 'middle'; x.font = `${wt} ${px}px ${FONT}`; x.fillStyle = col; x.fillText(t, X, Y); };
  // a — הכיוון שאליו פני השלט
  const sign = (c, w, h, x, y, z, a, em = EM) => { if (c != null) env.signBoard.add(c, new THREE.PlaneGeometry(w, h), x, y, z, Math.PI - a, em); };
  // דג קטן לשלט: גוף, זנב, סנפיר ועין
  function icon(x, X, Y, L, [back, side, belly, hgt, tail]) {
    const h = L * hgt; x.save(); x.translate(X, Y); const gr = x.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0.1, back); gr.addColorStop(0.5, side); gr.addColorStop(0.95, belly);
    x.fillStyle = back; x.beginPath(); x.moveTo(-L * 0.12, -h * 0.4); x.quadraticCurveTo(L * 0.02, -h * 0.85, L * 0.2, -h * 0.3); x.fill();
    x.fillStyle = tail; x.beginPath(); x.moveTo(L * 0.32, 0); x.lineTo(L * 0.5, -h * 0.55 - 2); x.quadraticCurveTo(L * 0.43, 0, L * 0.5, h * 0.55 + 2); x.closePath(); x.fill();
    x.fillStyle = gr; x.beginPath(); x.moveTo(-L * 0.5, 0); x.bezierCurveTo(-L * 0.34, -h * 0.72, L * 0.12, -h * 0.62, L * 0.37, -h * 0.1); x.lineTo(L * 0.37, h * 0.1); x.bezierCurveTo(L * 0.12, h * 0.62, -L * 0.34, h * 0.72, -L * 0.5, 0); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(-L * 0.36, -h * 0.08, 2.6, 0, 7); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(-L * 0.36, -h * 0.08, 1.5, 0, 7); x.fill(); x.restore();
  }
  const numCell = (n) => cell('n' + n, 96, 96, (x, w, h) => { x.fillStyle = '#155E63'; x.fillRect(0, 0, w, h); x.strokeStyle = '#F3E6C2'; x.lineWidth = 5; x.strokeRect(6, 6, w - 12, h - 12); text(x, String(n), w / 2, h / 2 + 4, 58, '#FFF3D0'); });

  // ---------- ציוד של עמדה: מעמד לחכה, ארגז לשבת עליו, דלי, ומספר על עמוד. F — פני הדייג אל המים; e — כמה המים לפניו ----------
  function stand(F, y, n, { e = 0.65, post = true, side = 1 } = {}) {
    const g = G(F.x, F.z), iron = C('#4A5157');
    for (const s of [0.42]) { const a = P3(F, s * side, e, y), b = P3(F, s * side, e + 0.1, y + 0.6), k = C('#1B1E22'); tube(g, a, b, 0.024, 6, iron); g.cyl(a[0], y, a[2], 0.09, 0.07, 0.04, 7, iron, PL); for (const q of [-1, 1]) { const m = P3(F, s * side + q * 0.055, e + 0.11, y + 0.66), t = P3(F, s * side + q * 0.06, e + 0.12, y + 0.76); tube(g, b, m, 0.02, 5, k); tube(g, m, t, 0.02, 5, k, k); } }
    // ארגז עץ עם רצועות ומושב בד
    const s1 = -0.95 * side, f1 = -0.55; box(g, F, s1, f1, y, 0.62, 0.42, 0.36, '#9C7248', PL, { topCol: C('#2E6B73') }); for (const q of [-0.2, 0.2]) box(g, F, s1 + q, f1, y + 0.02, 0.07, 0.45, 0.335, '#7A5632', PL, { noTop: true });
    // דלי
    const [bx, bz] = F.at(0.98 * side, -0.35); g.cyl(bx, y, bz, 0.13, 0.17, 0.3, 9, C('#E0A81E'), PL, { topCol: C('#3E7F8C') });
    if (post) { const [px, pz] = F.at(1.32 * side, e - 0.1); g.box(px, y - 0.1, pz, 0.09, 0.09, 1.35, F.ang, C(POST), PL); const c = numCell(n), q = F.at(1.32 * side, e - 0.16); box(g, F, 1.32 * side, e - 0.1, y + 1.0, 0.36, 0.05, 0.36, '#155E63'); sign(c, 0.34, 0.34, q[0], y + 1.18, q[1], F.a + Math.PI); }
  }

  // ================= בריכת הדיג =================
  function pond(l) {
    const f = l.fish, wy = l.y;
    // שפת האבן: שתי שורות אבנים מסותתות סביב המים, עם פתח בכל מזח
    const R = l.ring, n = R.length, tone = ['#CFC2A6', '#BFB196', '#D8CDB4', '#B3A68C', '#C8BCA2'];
    const inPier = (x, z) => f.piers.some((p) => { const s = Math.abs((x - l.x) * -p.dz + (z - l.z) * p.dx), q = (x - l.x) * p.dx + (z - l.z) * p.dz; return q > 0 && s < PIER.hw + 0.3; });
    const at = (i, t, o) => { const a = R[i % n], b = R[(i + 1) % n], x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, d = Math.hypot(x - l.x, z - l.z); return [x + ((x - l.x) / d) * o, z + ((z - l.z) / d) * o]; };
    for (let i = 0; i < n; i++) {
      const a = R[i], b = R[(i + 1) % n], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.05));
      for (let k = 0; k < m; k++) {
        const t0 = (k + 0.03) / m, t1 = (k + 0.97) / m, mid = at(i, (t0 + t1) / 2, 0.2); if (inPier(mid[0], mid[1])) continue;
        const h = wy + 0.2 + rnd() * 0.06, w0 = -0.12 - rnd() * 0.08, w1 = 0.52 + rnd() * 0.12, c = C(tone[(rnd() * 5) | 0]), lo = mul(c, 0.62), hi = mul(c, 1.06), g = G(l.x, l.z);
        const A = at(i, t0, w0), B = at(i, t1, w0), D = at(i, t1, w1), E = at(i, t0, w1), v = (p, y) => [p[0], y, p[1]], o = [mid[0], wy - 0.3, mid[1]];
        quadC(g, v(A, h), v(B, h), v(D, h - 0.02), v(E, h - 0.02), hi, hi, c, c, STONE);
        for (const [p, q] of [[A, B], [D, E], [E, A], [B, D]]) { triOut(g, v(p, h), v(q, h), v(p, wy - 0.28), o, lo, STONE); triOut(g, v(q, h), v(q, wy - 0.28), v(p, wy - 0.28), o, lo, STONE); }
      }
    }
    // צמחי מים: גומא, סוף ואירוסים צהובים ליד המזחים
    for (const p of f.piers) for (const sd of [-1, 1]) for (let q = 0; q < 2; q++) {
      const s = sd * (2.6 + q * 2.1 + rnd() * 0.8), r = p.r0 - 1.0 - rnd() * 0.7 - Math.abs(s) * 0.12, x = l.x + p.dx * r - p.dz * s, z = l.z + p.dz * r + p.dx * s, g = G(l.x, l.z);
      for (let k = 0; k < 11; k++) blade(g, x + (rnd() - 0.5) * 0.9, wy - 0.12, z + (rnd() - 0.5) * 0.9, 0.05, 0.8 + rnd() * 1.0, rnd() * 6.28, (rnd() - 0.5) * 0.8, C(['#5F8F38', '#7FA648', '#4B7A32'][k % 3]));
      for (let k = 0; k < 4; k++) { const X = x + (rnd() - 0.5) * 0.7, Z = z + (rnd() - 0.5) * 0.7, y = wy + 0.75 + rnd() * 0.5; if (q) { blob(g, X, y, Z, 0.09, 0.1, 0.09, rnd, C('#F2C52E'), 4); } else g.cyl(X, y, Z, 0.045, 0.045, 0.28, 5, C('#6B4426'), PL); }
    }
    for (const d of pondDecks(f)) if (env.addDeck) env.addDeck(d);
    for (const p of f.piers) {
      const F = frame(l.x, l.z, Math.atan2(-p.dx, p.dz)); // קדימה = אל מרכז המים; f = ‎-r
      deck(F, -p.r1, -(p.r0 + 0.35), PIER.hw, p.yFoot, p.y, { step: 0.36 });
      deck(F, -(p.r0 + 0.35), -(p.tip + PIER.headD), PIER.hw, p.y, p.y);
      deck(F, -(p.tip + PIER.headD), -p.tip, PIER.headHW, p.y, p.y);
      for (const s of [-1, 1]) {
        pile(F, s * PIER.hw, -(p.r0 + 0.2), wy - 0.7, p.y + 0.75, 0.1, true); pile(F, s * PIER.hw, -(p.tip + PIER.headD + 0.35), wy - 0.7, p.y + 0.75, 0.1, true);
        pile(F, s * PIER.headHW, -(p.tip + 0.1), wy - 0.7, p.y + 0.16, 0.11); pile(F, s * PIER.headHW, -(p.tip + PIER.headD - 0.1), wy - 0.7, p.y + 0.75, 0.1, true);
        rope(P3(F, s * PIER.hw, -(p.r0 + 0.2), p.y + 0.62), P3(F, s * PIER.hw, -(p.tip + PIER.headD + 0.35), p.y + 0.62), 0.16);
        // שפה נמוכה בקצה
        box(G(l.x, l.z), F, s * PIER.headHW, -(p.tip + PIER.headD / 2), p.y, 0.09, PIER.headD, 0.09, POST);
      }
      const S = frame(p.end[0] + p.dx * 0.75, p.end[1] + p.dz * 0.75, F.a); stand(S, p.y, p.n, { e: 0.55, side: p.n % 2 ? 1 : -1 });
      // פנס נמוך בכניסה למזח
      const [lx, lz] = F.at(PIER.hw + 0.25, -(p.r0 + 1.4)), ly = H(lx, lz), g = G(lx, lz);
      g.box(lx, ly - 0.1, lz, 0.13, 0.13, 1.25, F.ang, C(POST), PL); g.box(lx, ly + 1.15, lz, 0.2, 0.2, 0.22, F.ang, C('#FFD9A0'), LAMP); g.box(lx, ly + 1.37, lz, 0.28, 0.28, 0.06, F.ang, C('#2E4438'), PL, { bottom: true });
      env.spots.push([lx, lz, 7, 0xffb35c, 0.55, LAMP_SODIUM, 1.3]); collide(lx - 0.12, lx + 0.12, lz - 0.12, lz + 0.12, ly - 0.2, 1.5);
    }
    if (f.kiosk) kiosk(f.kiosk);
    // לוח הדגים: בין הביתן למזח המזרחי, פונה אל השביל
    const pE = f.piers[1], bx = l.x + pE.dx * (pE.r1 - 0.5) + 0.1, bz = l.z - 4.6, by = H(bx, bz), F = frame(bx, bz, Math.PI / 2), g = G(bx, bz), W = 2.3, Hh = 1.38;
    for (const s of [-1, 1]) box(g, F, s * (W / 2 + 0.05), 0, by - 0.2, 0.12, 0.12, 2.5, POST);
    box(g, F, 0, 0, by + 0.8, W, 0.07, Hh, '#F4EAD2'); for (const s of [-1, 1]) { const a = P3(F, -W / 2 - 0.3, s * 0.34, by + 2.28), b = P3(F, W / 2 + 0.3, s * 0.34, by + 2.28), c = P3(F, W / 2 + 0.3, 0, by + 2.52), d = P3(F, -W / 2 - 0.3, 0, by + 2.52), k = C('#8C4A34'); quadC(g, a, b, c, d, k, k, mul(k, 1.12), mul(k, 1.12), PL); }
    const board = cell('board', 640, 384, (x, w, h) => {
      x.fillStyle = '#F6EED8'; x.fillRect(0, 0, w, h); x.fillStyle = '#155E63'; x.fillRect(0, 0, w, 66); text(x, 'הדגים שבבריכה', w / 2, 36, 40, '#FFF3D0');
      const L = [['קרפיון', '#5E4318', '#C08B35', '#F0DFA8', 0.4, '#C0532E'], ['אמנון', '#4E5647', '#9DA08C', '#E9E4CF', 0.48, '#59604F'], ['שפמנון', '#2E2F2A', '#757262', '#E4DFCF', 0.24, '#3C3B34'], ['פורל', '#4C5B3C', '#D8576B', '#F3F0E6', 0.32, '#7E7B58'], ['פייק', '#333F1E', '#74803C', '#F2EBCB', 0.23, '#8E5C2C'], ['צלופח', '#33341E', '#8B8244', '#E8DD9E', 0.12, '#4A4828'], ['בינית', '#5B5026', '#C0A052', '#F4ECCB', 0.3, '#D9793E'], ['קרפיון עשב', '#4D5634', '#AFAE80', '#F5F1DC', 0.33, '#5A5E40'], ['חדקן', '#4F4C42', '#97917F', '#F1ECDD', 0.22, '#6E6A5C']];
      L.forEach(([nm, ...c], i) => { const X = w - (((i % 3) + 0.5) * w) / 3, Y = 108 + Math.floor(i / 3) * 96; icon(x, X, Y, 132, c); text(x, nm, X, Y + 42, 23, '#2B2F2C', 700); });
    });
    { const q = F.at(0, 0.045), q2 = F.at(0, -0.045); sign(board, W - 0.1, Hh - 0.08, q[0], by + 0.8 + Hh / 2, q[1], F.a); sign(board, W - 0.1, Hh - 0.08, q2[0], by + 0.8 + Hh / 2, q2[1], F.a + Math.PI); }
    hit(F, -W / 2 - 0.12, W / 2 + 0.12, -0.12, 0.12, by - 0.3, 2.4);
  }

  // ---------- הביתן: עץ צבוע, דלפק פתוח אל המים, סוכך מפוספס, מדפים מלאים, חכות להשכרה וצידנית ----------
  function kiosk(k) {
    const F = frame(k.x, k.z, k.a), g = G(k.x, k.z), W = k.w, D = k.d, cor = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, f]) => H(...F.at((s * W) / 2, (f * D) / 2))), y = Math.max(...cor) + 0.12, lo = Math.min(...cor) - 0.3;
    const wall = '#2F7C82', trim = '#F4EAD2', in0 = '#C9A878', T = 0.1, ch = 1.05, top = 2.55, fr = D / 2;
    box(g, F, 0, 0, lo, W + 0.5, D + 0.5, y - lo, '#BDB09A', PL, { topCol: C('#C9A878') }); // משטח
    // קירות: גב, צדדים, חזית מתחת לדלפק ומעל הפתח — לוחות אופקיים בשני גוונים
    const boards = (s, f, w, d, y0, y1) => { const n = Math.max(1, Math.round((y1 - y0) / 0.21)); for (let i = 0; i < n; i++) box(g, F, s, f, y0 + ((y1 - y0) * i) / n, w, d, (y1 - y0) / n, mul(C(wall), i % 2 ? 1 : 0.9), PL, { noTop: i < n - 1 }); };
    boards(0, -fr + T / 2, W, T, y, y + top); for (const s of [-1, 1]) boards(s * (W / 2 - T / 2), 0, T, D - 0.02, y, y + top); boards(0, fr - T / 2, W, T, y, y + ch - 0.06); boards(0, fr - T / 2, W, T, y + 2.2, y + top);
    for (const s of [-1, 1]) for (const f of [-1, 1]) box(g, F, s * (W / 2 - 0.02), f * (fr - 0.02), y, 0.16, 0.16, top, trim);
    // פנים: קיר אחורי בהיר, מדפים עם קופסאות פיתיון, סלילי חוט וצנצנות
    { const a = P3(F, -W / 2 + 0.11, -fr + 0.12, y + 0.3), b = P3(F, W / 2 - 0.11, -fr + 0.12, y + 0.3), u = (p) => [p[0], y + top, p[2]], q = C(in0), o = P3(F, 0, -fr - 2, y + 1.4); triOut(g, a, b, u(b), o, mul(q, 0.62)); triOut(g, a, u(b), u(a), o, mul(q, 0.8)); for (const s of [-1, 1]) { const c = P3(F, s * (W / 2 - 0.11), fr - 0.12, y + 0.3), d = P3(F, s * (W / 2 - 0.11), -fr + 0.12, y + 0.3), k = P3(F, s * (W / 2 + 2), 0, y + 1.4); triOut(g, c, d, u(d), k, mul(q, 0.6)); triOut(g, c, u(d), u(c), k, mul(q, 0.7)); } }
    const goods = ['#D8432E', '#F2C52E', '#3B7DC4', '#F4F1E6', '#4E9A46', '#E8822A', '#7E4FA8', '#2FA7A0'];
    for (const sy of [1.12, 1.55, 1.98]) { box(g, F, 0, -fr + 0.32, y + sy, W - 0.3, 0.36, 0.04, '#8A623B', PL, { bottom: true }); for (let i = 0; i < 13; i++) { const s = -W / 2 + 0.36 + (i * (W - 0.72)) / 12, h = 0.12 + rnd() * 0.17, c = mul(C(goods[(rnd() * 8) | 0]), 0.82); if ((i + Math.round(sy * 10)) % 4 === 0) { const [x, z] = F.at(s, -fr + 0.34); g.cyl(x, y + sy + 0.04, z, 0.075, 0.075, h, 7, c, PL, { topCol: C('#E9E4D4') }); } else box(g, F, s, -fr + 0.34, y + sy + 0.04, 0.16, 0.2, h, c); } }
    // הדלפק: קרש עבה, מאזניים, צנצנת ותפריט
    box(g, F, 0, fr + 0.08, y + ch - 0.06, W + 0.12, 0.62, 0.075, '#D2A56A', PL, { bottom: true });
    { const [x, z] = F.at(-1.05, fr + 0.06); g.cyl(x, y + ch + 0.015, z, 0.15, 0.12, 0.16, 8, C('#E8E5DA'), PL); g.cyl(x, y + ch + 0.17, z, 0.2, 0.22, 0.04, 10, C('#B9C2C8'), METAL); const c = cell('dial', 64, 64, (q, w, h) => { q.fillStyle = '#E8E5DA'; q.fillRect(0, 0, w, h); q.beginPath(); q.arc(32, 32, 27, 0, 7); q.fillStyle = '#fff'; q.fill(); q.lineWidth = 3; q.strokeStyle = '#333'; q.stroke(); for (let i = 0; i < 12; i++) { const a = i * 0.5236; q.beginPath(); q.moveTo(32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20); q.lineTo(32 + Math.cos(a) * 25, 32 + Math.sin(a) * 25); q.stroke(); } q.strokeStyle = '#D8322B'; q.beginPath(); q.moveTo(32, 32); q.lineTo(44, 16); q.stroke(); }); const q = F.at(-1.05, fr + 0.2); sign(c, 0.17, 0.17, q[0], y + ch + 0.1, q[1], F.a); }
    for (let i = 0; i < 3; i++) { const [x, z] = F.at(0.75 + i * 0.24, fr + 0.02); g.cyl(x, y + ch + 0.015, z, 0.075, 0.075, 0.17, 7, C(['#8C5A34', '#E3B04A', '#6E9A3C'][i]), PL, { topCol: C('#D8432E') }); }
    // סוכך מפוספס
    { const n = 9, y0 = y + 2.3, y1 = y + 1.95, f0 = fr + 0.02, f1 = fr + 1.05; for (let i = 0; i < n; i++) { const s0 = -W / 2 - 0.1 + ((W + 0.2) * i) / n, s1 = s0 + (W + 0.2) / n, c = C(i % 2 ? '#F6F1E2' : '#D8583A'), d = mul(c, 0.8); quadC(g, P3(F, s0, f0, y0), P3(F, s1, f0, y0), P3(F, s1, f1, y1), P3(F, s0, f1, y1), c, c, c, c, PL); quadC(g, P3(F, s0, f1, y1), P3(F, s1, f1, y1), P3(F, s1, f1 + 0.01, y1 - 0.2), P3(F, s0, f1 + 0.01, y1 - 0.2), d, d, d, d, PL, false); triC(g, P3(F, s0, f0, y0 - 0.02), P3(F, s0, f1, y1 - 0.02), P3(F, s1, f1, y1 - 0.02), [0, -1, 0], d); triC(g, P3(F, s0, f0, y0 - 0.02), P3(F, s1, f1, y1 - 0.02), P3(F, s1, f0, y0 - 0.02), [0, -1, 0], d); } for (const s of [-1, 1]) tube(g, P3(F, (s * W) / 2, fr, y + 1.75), P3(F, (s * W) / 2, f1, y1), 0.025, 4, C('#E8E5DA')); }
    // גג רעפים דו־שיפועי עם גמלונים
    { const e = 0.35, yE = y + top - 0.02, yR = y + top + 0.95, c = C('#A9492F'), c2 = mul(c, 1.16), par = [K.TILES, 0, 3, 0], S = W / 2 + e; for (const s of [-1, 1]) { const a = P3(F, -S, s * (fr + e), yE - 0.14), b = P3(F, S, s * (fr + e), yE - 0.14), d = P3(F, S, 0, yR), q = P3(F, -S, 0, yR), up = s > 0 ? [a, b, d, q] : [b, a, q, d]; const L = Math.hypot(fr + e, yR - yE); const N = [F.fx * s * 0.55, 0.83, F.fz * s * 0.55], ux = b[0] - a[0], uz = b[2] - a[2], vx = q[0] - a[0], vy = q[1] - a[1], vz = q[2] - a[2], flip = -uz * vy * N[0] + (uz * vx - ux * vz) * N[1] + ux * vy * N[2] < 0; up.splice(0, 4, ...(flip ? [b, a, q, d] : [a, b, d, q])); while (g.count + 6 > g.cap) g.grow(); const uv = [[0, 0], [2 * S, 0], [2 * S, L], [0, L]]; for (const i of [0, 1, 2, 0, 2, 3]) g._pv(up[i], uv[i], N[0], N[1], N[2], ...(i > 1 ? c2 : c), par[0], par[1], par[2], par[3]); { const u = [P3(F, -S, s * (fr + e), yE - 0.17), P3(F, S, s * (fr + e), yE - 0.17), P3(F, S, 0, yR - 0.05), P3(F, -S, 0, yR - 0.05)], o = P3(F, 0, s * fr * 0.5, yE + 3); triOut(g, u[0], u[1], u[2], o, C(DARK)); triOut(g, u[0], u[2], u[3], o, C(DARK)); } }
      for (const s of [-1, 1]) { const a = P3(F, (s * W) / 2, -fr, yE), b = P3(F, (s * W) / 2, fr, yE), d = P3(F, (s * W) / 2, 0, yR - 0.1); triOut(g, a, b, d, P3(F, 0, 0, yE), C(trim)); } }
    // השלט על הגג
    { const c = cell('kiosk', 512, 96, (x, w, h) => { x.fillStyle = '#155E63'; x.fillRect(0, 0, w, h); x.strokeStyle = '#F2C52E'; x.lineWidth = 5; x.strokeRect(7, 7, w - 14, h - 14); text(x, 'ביתן הדיג', w / 2 + 40, h / 2 + 4, 56, '#FFF3D0'); icon(x, 92, h / 2, 118, ['#3A6E8C', '#E9EEF0', '#ffffff', 0.4, '#F2C52E']); }); const q = F.at(0, fr + 0.42); box(g, F, 0, fr + 0.38, y + top + 0.05, 2.5, 0.06, 0.5, '#155E63'); sign(c, 2.46, 0.46, q[0], y + top + 0.3, q[1], F.a, [0.08, 0.9]); }
    // מחירון בצד: מה מוכרים
    { const c = cell('kioskmenu', 256, 320, (x, w, h) => { x.fillStyle = '#23332E'; x.fillRect(0, 0, w, h); x.strokeStyle = '#A9814F'; x.lineWidth = 12; x.strokeRect(6, 6, w - 12, h - 12); text(x, 'ציוד לדיג', w / 2, 44, 34, '#F2C52E'); ['לחם ובצק', 'תולעים', 'תירס', 'חגבים', 'דגיגים', 'קונים דגים'].forEach((t, i) => text(x, t, w / 2, 94 + i * 36, 26, i === 5 ? '#8FE0C0' : '#F6F1E2', 700)); }); const sd = 1, q = F.at(sd * (W / 2 + 0.05), -0.1); box(g, F, sd * (W / 2 + 0.02), -0.1, y + 0.85, 0.05, 1.0, 1.24, '#A9814F'); sign(c, 0.96, 1.2, q[0], y + 1.47, q[1], F.a + sd * Math.PI / 2); }
    // חכות להשכרה במעמד, צידנית, ארגזים וגלגל הצלה
    { const s0 = -W / 2 - 0.36; box(g, F, s0, 0.15, y - 0.05, 0.3, 1.1, 0.12, POST); box(g, F, s0, 0.15, y + 0.75, 0.08, 1.1, 0.07, POST); for (const f of [-0.36, 0.66]) box(g, F, s0, f, y, 0.08, 0.08, 0.8, POST); ['#3e5a37', '#d23a3a', '#2f6fd0', '#d9822b'].forEach((c, i) => { const f = -0.2 + i * 0.24; tube(g, P3(F, s0 - 0.04, f, y + 0.07), P3(F, s0, f, y + 0.55), 0.024, 5, C('#C9A06A')); tube(g, P3(F, s0, f, y + 0.55), P3(F, s0 + 0.1, f + 0.05, y + 2.3), 0.013, 4, C(c)); }); }
    box(g, F, W / 2 + 0.42, fr - 0.35, y - 0.1, 0.62, 0.4, 0.44, '#1F6FB2', PL, { topCol: C('#F1F4F5') }); box(g, F, W / 2 + 0.4, -fr + 0.4, y - 0.1, 0.55, 0.5, 0.36, '#A97D50'); box(g, F, W / 2 + 0.44, -fr + 0.42, y + 0.26, 0.45, 0.42, 0.3, '#9C7248');
    { const [x, z] = F.at(-1.3, fr + 0.04); ringAt(g, x, y + 0.52, z, F, 0.27, 0.06); }
    env.spots.push([...F.at(0, fr + 0.9), 6.5, 0xffc27a, 0.4, LAMP_SODIUM, 2.4]); { const [x, z] = F.at(0, fr + 0.55); g.box(x, y + 2.02, z, 0.9, 0.1, 0.05, F.ang, C('#FFE2B0'), LAMP, { bottom: true }); }
    hit(F, -W / 2 - 0.55, W / 2 + 0.75, -fr - 0.05, fr + 0.4, lo, y - lo + 2.8);
  }
  function ringAt(g, x, y, z, F, R, r) { // גלגל הצלה על קיר
    const N = 12, n = 5; for (let i = 0; i < N; i++) { const a0 = (i / N) * TAU, a1 = ((i + 1) / N) * TAU, c = C(i % 3 ? '#F4F1E8' : '#E0472E'); for (let j = 0; j < n; j++) { const P = (a, b) => { const q = R + Math.cos(b) * r, h = Math.sin(b) * r; return [x + F.sx * Math.cos(a) * q + F.fx * h, y + Math.sin(a) * q, z + F.sz * Math.cos(a) * q + F.fz * h]; }, b0 = (j / n) * TAU, b1 = ((j + 1) / n) * TAU, o = [x + F.sx * Math.cos((a0 + a1) / 2) * R, y + Math.sin((a0 + a1) / 2) * R, z + F.sz * Math.cos((a0 + a1) / 2) * R], A = P(a0, b0), B = P(a1, b0), D = P(a1, b1), E = P(a0, b1); triOut(g, A, B, D, o, c); triOut(g, A, D, E, o, c); } }
  }

  // ================= מזח הדיג בטיילת =================
  function jetty() {
    const J = JETTY, F = frame(J.x0, J.z, -Math.PI / 2), L = J.x0 - J.x1, T = J.x0 - J.headX, y = J.y; // קדימה = מערבה
    deck(F, 0, J.ramp, J.hw, J.yFoot, y, { step: 0.34 }); deck(F, J.ramp, L, J.hw, y, y, { step: 0.34 }); deck(F, L, T, J.headHW, y, y, { step: 0.34 });
    for (const d of jettyDecks()) if (env.addDeck) env.addDeck(d);
    const rail = (s0, f0, s1, f1, n) => { // מעקה: עמודים, מאחז עליון וחבל
      for (let i = 0; i <= n; i++) { const t = i / n, s = s0 + (s1 - s0) * t, f = f0 + (f1 - f0) * t; box(G(...F.at(s, f)), F, s, f, y - 0.15, 0.11, 0.11, 1.12, POST); }
      const g = G(...F.at((s0 + s1) / 2, (f0 + f1) / 2)); tube(g, P3(F, s0, f0, y + 1.0), P3(F, s1, f1, y + 1.0), 0.055, 6, C('#C29A69')); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; rope(P3(F, s0 + (s1 - s0) * a, f0 + (f1 - f0) * a, y + 0.6), P3(F, s0 + (s1 - s0) * b, f0 + (f1 - f0) * b, y + 0.6), 0.08, 0.016, ROPE, 3); }
      hit(F, Math.min(s0, s1) - 0.06, Math.max(s0, s1) + 0.06, Math.min(f0, f1) - 0.06, Math.max(f0, f1) + 0.06, y - 0.4, 1.5);
    };
    const shoreF = 4.5; for (const s of [-1, 1]) { rail(s * J.hw, shoreF, s * J.hw, L, 16); rail(s * J.hw, L, s * J.headHW, L, 2); rail(s * J.headHW, L, s * J.headHW, T, 2); }
    rail(-J.headHW, T, J.headHW, T, 6);
    for (let f = 9; f < L; f += 5.6) for (const s of [-1, 1]) pile(F, s * (J.hw - 0.15), f, -3.4, y - 0.05, 0.14);
    for (const s of [-1, -0.34, 0.34, 1]) for (const f of [L + 0.4, T - 0.3]) pile(F, s * (J.headHW - 0.3), f, -3.8, y - 0.05, 0.16);
    // שער הכניסה: שני עמודים, קורה ושלט; גלגל הצלה
    const g = G(J.x0, J.z), yG = J.yFoot; for (const s of [-1, 1]) { pile(F, s * (J.hw + 0.12), 0.4, 1.2, yG + 2.9, 0.13, true); const p = F.at(s * (J.hw + 0.12), 0.4); collide(p[0] - 0.14, p[0] + 0.14, p[1] - 0.14, p[1] + 0.14, 1.2, 3); }
    box(g, F, 0, 0.4, yG + 2.55, J.hw * 2 + 0.9, 0.14, 0.16, POST, PL, { bottom: true }); box(g, F, 0, 0.4, yG + 2.0, 2.6, 0.07, 0.52, '#155E63');
    const c = cell('jetty', 512, 104, (x, w, h) => { x.fillStyle = '#155E63'; x.fillRect(0, 0, w, h); x.strokeStyle = '#F3E6C2'; x.lineWidth = 4; x.strokeRect(6, 6, w - 12, h - 12); text(x, 'מזח הדיג', w / 2 + 42, h / 2 + 4, 62, '#FFF3D0'); icon(x, 86, h / 2, 116, ['#2C5A6B', '#E9EEF0', '#ffffff', 0.3, '#8FA9B5']); });
    for (const f of [0.35, 0.45]) { const q = F.at(0, f < 0.4 ? f - 0.02 : f + 0.02); sign(c, 2.5, 0.5, q[0], yG + 2.26, q[1], f < 0.4 ? F.a + Math.PI : F.a, [0.08, 0.8]); }
    { const [x, z] = F.at(J.hw + 0.12, 0.22); ringAt(g, x, yG + 1.35, z, F, 0.3, 0.065); }
    // ספסלים ופנסים
    for (const f of [16, 28]) { const s = -J.hw + 0.32; box(G(...F.at(s, f)), F, s, f, y + 0.4, 0.4, 1.7, 0.07, '#B07A46', PL, { bottom: true }); for (const q of [-0.65, 0.65]) box(G(...F.at(s, f)), F, s, f + q, y, 0.34, 0.08, 0.4, DARK); hit(F, s - 0.2, s + 0.2, f - 0.85, f + 0.85, y, 0.5); }
    for (const [s, f] of [[J.hw, 12.5], [-J.hw, 25], [J.hw, 37], [-J.headHW, L + 2], [J.headHW, L + 2]]) { const p = F.at(s, f), q = G(...p); q.cyl(p[0], y, p[1], 0.06, 0.05, 2.75, 6, C('#2F4A46'), PL); q.box(p[0], y + 2.7, p[1], 0.24, 0.24, 0.26, 0, C('#FFD9A0'), LAMP); q.box(p[0], y + 2.96, p[1], 0.34, 0.34, 0.07, 0, C('#2F4A46'), PL, { bottom: true }); env.spots.push([p[0], p[1], 9, 0xffb35c, 0.6, LAMP_SODIUM, y + 2.6 - H(p[0], p[1])]); }
  }

  // ================= רציף הרשת (r9-trawler): מזח עץ ארוך, שספינת הדיג קשורה בצידו. shared/trawl.js =================
  function netpier() {
    const J = NETPIER, F = frame(J.x, J.z0, 0), L = J.z0 - J.z1, y = J.y, W = J.hw; // קדימה = צפונה
    deck(F, 0, J.ramp, W, J.yFoot, y, { step: 0.5 }); deck(F, J.ramp, L, W, y, y, { step: 0.5 }); for (const d of netpierDecks()) if (env.addDeck) env.addDeck(d);
    for (let f = 6; f < L; f += 5.2) for (const s of [-1, 1]) pile(F, s * (W - 0.12), f, -4.6, y + (f > 28 && s < 0 ? -0.05 : 0.5), 0.15, f % 2 > 1);
    const rail = (s, f0, f1, n) => { for (let i = 0; i <= n; i++) box(G(...F.at(s, f0)), F, s, f0 + ((f1 - f0) * i) / n, y - 0.15, 0.1, 0.1, 1.12, POST); tube(G(...F.at(s, (f0 + f1) / 2)), P3(F, s, f0, y + 1), P3(F, s, f1, y + 1), 0.05, 6, C('#C29A69')); for (let i = 0; i < n; i++) rope(P3(F, s, f0 + ((f1 - f0) * i) / n, y + 0.58), P3(F, s, f0 + ((f1 - f0) * (i + 1)) / n, y + 0.58), 0.07, 0.016, ROPE, 3); hit(F, s - 0.05, s + 0.05, f0, f1, y - 0.4, 1.5); };
    rail(W - 0.06, 5, L - 0.2, 20); rail(-W + 0.06, 5, 31.5, 10); for (const [a, b] of [[-W, W]]) { box(G(...F.at(0, L)), F, 0, L - 0.08, y, b - a, 0.14, 0.24, '#C9A25A'); hit(F, a, b, L - 0.12, L + 0.1, y - 0.4, 1.5); }
    // צד הספינה: שפה נמוכה, בולי קשירה, פגושים וחבלים
    for (const [a, b] of [[32, J.z0 - J.gap[1]], [J.z0 - J.gap[0], L - 0.4]]) { box(G(...F.at(-W, a)), F, -W + 0.08, (a + b) / 2, y, 0.16, b - a, 0.2, '#C9A25A'); hit(F, -W - 0.05, -W + 0.12, a, b, y - 0.4, 1.4); }
    for (const f of [34.5, 43.2, 50.5, 57]) { const [x, z] = F.at(-W + 0.4, f), g = G(x, z); g.cyl(x, y, z, 0.13, 0.16, 0.42, 9, C('#2F3A40'), PL); g.cyl(x, y + 0.36, z, 0.22, 0.2, 0.1, 9, C('#2F3A40'), PL); } for (const f of [33.6, 38, 42.4, 49, 54]) { const [x, z] = F.at(-W - 0.12, f); G(x, z).cyl(x, 0.5, z, 0.17, 0.17, 1.35, 8, C('#22282C'), PL); }
    // שער עם שלט, פנסים, ארגזים, רשתות וחביות
    const yG = J.yFoot; for (const s of [-1, 1]) { pile(F, s * (W + 0.14), 0.5, 1.2, yG + 3.1, 0.14, true); const p = F.at(s * (W + 0.14), 0.5); collide(p[0] - 0.14, p[0] + 0.14, p[1] - 0.14, p[1] + 0.14, 1.2, 3); } { const g = G(J.x, J.z0); box(g, F, 0, 0.5, yG + 2.72, W * 2 + 0.9, 0.15, 0.17, POST, PL, { bottom: true }); box(g, F, 0, 0.5, yG + 2.1, 3.0, 0.07, 0.56, '#12406E'); }
    const c = cell('netpier', 512, 96, (x, w, h) => { x.fillStyle = '#12406E'; x.fillRect(0, 0, w, h); x.strokeStyle = '#F3E6C2'; x.lineWidth = 4; x.strokeRect(6, 6, w - 12, h - 12); text(x, 'רציף הרשת', w / 2 + 40, h / 2 + 4, 58, '#FFF3D0'); icon(x, 84, h / 2, 112, ['#2C5A6B', '#E9EEF0', '#ffffff', 0.34, '#8FA9B5']); }); for (const f of [0.44, 0.56]) { const q = F.at(0, f); sign(c, 2.9, 0.54, q[0], yG + 2.38, q[1], f < 0.5 ? F.a + Math.PI : F.a, [0.08, 0.8]); }
    for (const [s, f] of [[W - 0.05, 9], [W - 0.05, 22], [W - 0.05, 35.5], [W - 0.05, 47.5], [W - 0.05, L - 1]]) { const p = F.at(s, f), q = G(...p); q.cyl(p[0], y, p[1], 0.06, 0.05, 3.1, 6, C('#2F4A46'), PL); q.box(p[0], y + 3.05, p[1], 0.24, 0.24, 0.26, 0, C('#FFD9A0'), LAMP); q.box(p[0], y + 3.31, p[1], 0.34, 0.34, 0.07, 0, C('#2F4A46'), PL, { bottom: true }); env.spots.push([p[0], p[1], 9, 0xffb35c, 0.6, LAMP_SODIUM, y + 2.95 - H(p[0], p[1])]); }
    [[W - 0.55, 13, '#2F7FD1'], [W - 0.5, 13.7, '#E2B32C'], [W - 0.55, 28.5, '#3E9A5B'], [W - 0.6, 41.6, '#2F7FD1'], [W - 0.55, 42.3, '#C43B2F']].forEach(([s, f, col2], i) => { for (let u = 0; u < 2 + (i % 2); u++) { box(G(...F.at(s, f)), F, s + u * 0.02, f, y + u * 0.29, 0.62, 0.44, 0.26, col2, PL, { topCol: mul(C(col2), 0.5) }); } hit(F, s - 0.32, s + 0.32, f - 0.25, f + 0.25, y - 0.2, 1); });
    for (const f of [18, 53.5]) { const [x, z] = F.at(W - 0.75, f), g = G(x, z); for (let q = 0; q < 6; q++) blob(g, x + (rnd() - 0.5) * 0.6, y - 0.04 + q * 0.06, z + (rnd() - 0.5) * 1.1, 0.4, 0.2, 0.42, rnd, C(q % 2 ? '#2F7A57' : '#3E9A72'), 6); for (let q = 0; q < 5; q++) blob(g, x + (rnd() - 0.5) * 0.9, y + 0.3, z + (rnd() - 0.5) * 1.3, 0.1, 0.11, 0.1, rnd, C(q % 3 ? '#E8822A' : '#F2E9D2'), 6); hit(F, W - 1.2, W - 0.3, f - 0.65, f + 0.65, y - 0.2, 0.8); }
    { const [x, z] = F.at(W - 0.7, 58.3); ringAt(G(x, z), x, y + 1.15, z, F, 0.3, 0.065); }
    // שלט הכוונה בסוף הסמטה, ושביל קרשים עד המזח
    { const D = frame(463.4, 1800.6, -0.35), g = G(463.4, 1800.6), y0 = H(463.4, 1800.6); for (const s of [-0.9, 0.9]) box(g, D, s, 0, y0 - 0.2, 0.1, 0.1, 2.3, POST); box(g, D, 0, 0, y0 + 1.25, 2.3, 0.08, 0.8, '#12406E'); const c2 = cell('netpier2', 512, 176, (x, w, h) => { x.fillStyle = '#12406E'; x.fillRect(0, 0, w, h); x.strokeStyle = '#F3E6C2'; x.lineWidth = 4; x.strokeRect(6, 6, w - 12, h - 12); text(x, 'רציף הרשת', w / 2, 62, 62, '#FFF3D0'); text(x, 'ספינת הדיג · שוק הדגים', w / 2, 128, 38, '#FFC46A', 700); }); for (const f of [-0.06, 0.06]) { const q = D.at(0, f); sign(c2, 2.26, 0.78, q[0], y0 + 1.65, q[1], f < 0 ? D.a + Math.PI : D.a, [0.08, 0.7]); } }
    const way = [[462.2, 1799], [459.4, 1792.4], [456.4, 1784.6], [453.4, 1777.4], [452, 1771.2]]; for (let i = 0; i + 1 < way.length; i++) { const [ax, az] = way[i], [bx, bz] = way[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.round(l / 0.62), a = Math.atan2(bx - ax, -(bz - az)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, Q = frame(x, z, a + (rnd() - 0.5) * 0.08); box(G(x, z), Q, (rnd() - 0.5) * 0.12, 0, H(x, z) - 0.05, 1.7, 0.44, 0.1, plank()); } }
    void NETMARKET;
  }

  // ================= מתלה הרשתות =================
  function rack(R, i) {
    const F = frame(R.x, R.z, R.a), y = H(R.x, R.z), g = G(R.x, R.z), W = R.w, top = 2.25;
    for (const s of [-1, 0, 1]) { const f = (s * W) / 2; for (const q of [-1, 1]) tube(g, P3(F, f, q * 0.62, y - 0.2), P3(F, f, -q * 0.05, y + top + 0.12), 0.055, 5, C(POST)); }
    tube(g, P3(F, -W / 2 - 0.35, 0, y + top), P3(F, W / 2 + 0.35, 0, y + top), 0.06, 6, C('#9C7248'), C('#C9AE86')); tube(g, P3(F, -W / 2 - 0.2, 0.34, y + 1.05), P3(F, W / 2 + 0.2, 0.34, y + 1.05), 0.04, 5, C('#9C7248'));
    // הרשתות: מעוינים של חוט דק, נופלות בקפלים; מצופי שעם למעלה ועופרות למטה
    const cols = [['#3E8E86', '#E8822A'], ['#C9B98C', '#D8432E'], ['#4C78A8', '#F2C52E']];
    for (let k = 0; k < 2; k++) {
      const s0 = -W / 2 + 0.15 + (k * W) / 2, s1 = s0 + W / 2 - 0.3, [cn, cf] = cols[(k + i) % 3], n = 14, m = 8, c = C(cn), low = (t) => 0.35 + 0.28 * Math.sin(t * 5 + k * 2);
      const P = (u, v) => { const t = u / n, w = v / m, fold = Math.sin(t * 17 + k) * 0.13 * (0.25 + w); return P3(F, s0 + (s1 - s0) * t, 0.09 + fold + w * 0.12, y + top - 0.02 - w * (top - low(t))); };
      const strand = (a, b, r) => { const d = [F.sx * r, r * 0.6, F.sz * r]; triOut(g, [a[0] - d[0], a[1] - d[1], a[2] - d[2]], [a[0] + d[0], a[1] + d[1], a[2] + d[2]], b, [a[0] - F.fx, a[1], a[2] - F.fz], c); triOut(g, [a[0] - d[0], a[1] - d[1], a[2] - d[2]], [a[0] + d[0], a[1] + d[1], a[2] + d[2]], b, [a[0] + F.fx, a[1], a[2] + F.fz], mul(c, 0.8)); };
      for (let v = 0; v < m; v++) for (let u = 0; u <= n; u++) { const o = v % 2; if (((u + o) % 2) === 0) { if (u < n) strand(P(u, v), P(u + 1, v + 1), 0.024); if (u > 0) strand(P(u, v), P(u - 1, v + 1), 0.024); } }
      for (let u = 0; u <= n; u += 2) { const p = P(u, 0), q = P(u, m); blob(g, p[0], p[1] - 0.05, p[2], 0.07, 0.1, 0.07, rnd, C(cf), 5); g.box(q[0], q[1] - 0.06, q[2], 0.05, 0.05, 0.08, F.ang, C('#6B7278'), METAL); }
    }
    // ערימת רשת, מצופים וחבל על הקרקע
    const [hx, hz] = F.at(W / 2 + 0.9, 0.35); for (let q = 0; q < 5; q++) blob(g, hx + (rnd() - 0.5) * 0.6, H(hx, hz) - 0.05 + q * 0.05, hz + (rnd() - 0.5) * 0.6, 0.42, 0.22, 0.4, rnd, C(q % 2 ? '#3E8E86' : '#5BA79C'), 6); for (let q = 0; q < 4; q++) blob(g, hx + (rnd() - 0.5) * 0.9, H(hx, hz) + 0.2, hz + (rnd() - 0.5) * 0.9, 0.1, 0.13, 0.1, rnd, C(q % 2 ? '#E8822A' : '#F2E9D2'), 5);
    hit(F, -W / 2 - 0.2, W / 2 + 0.2, -0.45, 0.5, y - 0.3, 2.4);
  }

  // ================= שולחן המיון עם הקרח =================
  function sorting() {
    const S = SORTING, F = frame(S.x, S.z, S.a), y = H(S.x, S.z), g = G(S.x, S.z), W = S.w, D = S.d, h = S.h;
    for (const s of [-1, 1]) for (const f of [-1, 1]) box(g, F, s * (W / 2 - 0.1), f * (D / 2 - 0.1), y - 0.15, 0.07, 0.07, h + 0.05, '#A9B1B7', METAL);
    box(g, F, 0, 0, y + 0.25, W - 0.2, D - 0.2, 0.04, '#A9B1B7', METAL, { bottom: true }); box(g, F, 0, 0, y + h - 0.12, W, D, 0.12, '#C6CDD2', METAL, { bottom: true, topCol: C('#DCE6EB') });
    for (const s of [-1, 1]) box(g, F, s * (W / 2 - 0.02), 0, y + h, 0.04, D, 0.12, '#B4BCC2', METAL); for (const f of [-1, 1]) box(g, F, 0, f * (D / 2 - 0.02), y + h, W, 0.04, 0.12, '#B4BCC2', METAL);
    for (const s of [-0.3, 0.3]) box(g, F, s * W * 0.55, 0, y + h, 0.03, D - 0.06, 0.1, '#B4BCC2', METAL);
    for (let i = 0; i < 46; i++) { const s = (rnd() - 0.5) * (W - 0.24), f = (rnd() - 0.5) * (D - 0.22), r = 0.05 + rnd() * 0.05, p = F.at(s, f); blob(g, p[0], y + h - 0.01, p[1], r, r * 0.9, r, rnd, C(['#F3FAFD', '#D3E9F2', '#BFDDEA'][i % 3]), 4, 0.7); }
    // ארגזי דגים מפלסטיק, מאזניים תלויים, צינור מים ודלי
    [['#2F7FD1', W / 2 + 0.55, -0.2, 0], ['#2F7FD1', W / 2 + 0.58, -0.18, 0.27], ['#E8822A', W / 2 + 0.52, 0.45, 0], ['#3E9A5B', -W / 2 - 0.6, 0.1, 0], ['#3E9A5B', -W / 2 - 0.57, 0.12, 0.27], ['#3E9A5B', -W / 2 - 0.61, 0.09, 0.54]].forEach(([c, s, f, u]) => { box(g, F, s, f, y + u, 0.62, 0.42, 0.25, c, PL, { topCol: mul(C(c), 0.45) }); box(g, F, s, f, y + u + 0.21, 0.66, 0.46, 0.05, mul(C(c), 1.15), PL, { topCol: mul(C(c), 0.45) }); });
    // סככה מפוספסת על ארבעה עמודים
    const T = 2.5, X = W / 2 + 0.55, Z = D / 2 + 0.55; for (const s of [-1, 1]) for (const f of [-1, 1]) box(g, F, s * X, f * Z, y - 0.2, 0.09, 0.09, T + 0.2, '#E8E2D0');
    const n = 8; for (let i = 0; i < n; i++) { const s0 = -X - 0.15 + ((2 * X + 0.3) * i) / n, s1 = s0 + (2 * X + 0.3) / n, c = C(i % 2 ? '#F6F1E2' : '#2C7A9C'), d = mul(c, 0.7); for (const q of [-1, 1]) { quadC(g, P3(F, s0, q * (Z + 0.2), y + T), P3(F, s1, q * (Z + 0.2), y + T), P3(F, s1, 0, y + T + 0.55), P3(F, s0, 0, y + T + 0.55), c, c, c, c, PL); const a = P3(F, s0, q * (Z + 0.2), y + T - 0.02), b = P3(F, s1, q * (Z + 0.2), y + T - 0.02), e = P3(F, s1, 0, y + T + 0.53), k = P3(F, s0, 0, y + T + 0.53); triC(g, a, b, e, [0, -1, 0], d); triC(g, a, e, k, [0, -1, 0], d); quadC(g, P3(F, s0, q * (Z + 0.2), y + T), P3(F, s1, q * (Z + 0.2), y + T), P3(F, s1, q * (Z + 0.21), y + T - 0.18), P3(F, s0, q * (Z + 0.21), y + T - 0.18), d, d, d, d, PL, false); } }
    const c = cell('sorting', 512, 80, (x, w, hh) => { x.fillStyle = '#F6F1E2'; x.fillRect(0, 0, w, hh); text(x, 'שולחן המיון · דגים טריים', w / 2, hh / 2 + 3, 40, '#1C4E66'); }), q = F.at(0, -(Z + 0.25)); sign(c, 2.6, 0.4, q[0], y + T + 0.12, q[1], F.a + Math.PI, [0.06, 0.7]); box(g, F, 0, -(Z + 0.21), y + T - 0.1, 2.66, 0.05, 0.44, '#1C4E66');
    { const [x, z] = F.at(0, 0); g.box(x, y + T - 0.1, z, 0.7, 0.12, 0.06, F.ang, C('#FFF0D0'), LAMP, { bottom: true }); env.spots.push([x, z, 8, 0xffe0b0, 0.7, LAMP_SODIUM, 2.3]); }
    hit(F, -W / 2 - 0.05, W / 2 + 0.05, -D / 2, D / 2, y - 0.2, h + 0.35); hit(F, W / 2 + 0.2, W / 2 + 0.9, -0.45, 0.7, y - 0.2, 0.75); hit(F, -W / 2 - 0.95, -W / 2 - 0.25, -0.15, 0.35, y - 0.2, 1);
  }

  if (pk) pond(pk.lake);
  jetty();
  netpier();
  RACKS.forEach(rack);
  sorting();
  // עמדות שעל מזחים קיימים (ובראש מזח הדיג): ציוד ומספר
  let n = 5;
  for (const s of fishingSpots(plan)) { if (s.water !== 'shore') continue; const F = frame(s.x, s.z, s.dir); stand(F, s.y, n++, { e: s.id.startsWith('jetty') ? 0.45 : 1.1, side: s.id === 'jetty_1' || s.id === 'marina_2' || s.id === 'marina_4' ? -1 : 1, post: true }); }
  return stat;
}
