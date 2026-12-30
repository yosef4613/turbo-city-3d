// הפארקים — הגאומטריה הקבועה (שבילים, רחבות, מזרקה, סוללת האגם, גשר, ערוגות, ספסלים, פנסים, פיקניק, פרגולה, שערים וטיילת הנהר).
// הכול דרך env.geo — מתאחד לאריחי העיר: אפס קריאות ציור נוספות; חפצים קטנים נעלמים לבד ברמות הפירוט הרחוקות (index.js),
// והמשטחים הרחבים (שביל, רחבה, אגם) נשארים — רואים את רשת השבילים גם מהרכבל. המידות והמקומות: src/shared/parks.js.
import * as THREE from 'three';
import { K } from '../materials.js';
import { FONT } from '../brands.js';
import { LAMP_SODIUM } from '../lamps.js';
import { parkRng } from '../../../shared/parks.js';
import { pondHoles } from '../../../shared/fishing_places.js';
import { PL, LAMP, C, mul, quadC, triC, triOut, slab, blob, flower, blade } from './prims.js';

const TAU = Math.PI * 2;
// כורכר בהיר (הסוג ASPHALT נותן גרגר עדין גם ב-low), ריצוף חם, ושביל עפר ביער
const GRAVEL = [K.DIRT, 0, 3, 0], PAVE = [K.PAVERS, 0, 3, 0], STONE = [K.STONE, 0, 3, 0], FLAT = [K.MARK, 0, 3, 0];
const LOOK = {
  gravel: { main: ['#E2CCA0', '#CDB386', PAVE], sub: ['#E6CC98', '#CBAA70', GRAVEL], edge: '#F3E8CF', lift: 0.075 },
  dirt: { main: ['#C49A66', '#A57C4C', GRAVEL], sub: ['#BC9260', '#9C7546', GRAVEL], edge: '#7B5533', lift: 0.075 },
  prom: { main: ['#E4CFA6', '#CCB183', PAVE], edge: '#F0E4CA', lift: 0.065 },
};
const FLOWERS = [['#E8337F', '#FFD83B', '#FFFFFF'], ['#E3342B', '#FFFFFF', '#FFC02E'], ['#7E3FC4', '#FF8A1F', '#FFE45C'], ['#FF6FA8', '#FFFFFF', '#D61F5E'], ['#3E6BE0', '#FFFFFF', '#FFD83B']];

export function buildStatic(plan, env) {
  const H = env.H, stat = { tris: 0, colliders: 0, spots: 0 };
  const W = (x, z) => env.geo(x, z, 'walls'), G = (x, z) => env.geo(x, z, 'ground');
  const collide = (x, z, hx, hz, y0, h) => { env.addCollider({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, h, y0: y0 - 0.5, y1: y0 + h }); stat.colliders++; };
  // קופסה מסובבת → AABB (קרוב: הצלעות קטנות)
  const collideR = (x, z, w, d, a, y0, h) => { const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); collide(x, z, (w * c + d * s) / 2, (w * s + d * c) / 2, y0, h); };

  // ---------- שביל: שתי רצועות (בהיר באמצע, כהה בשוליים) ושפת אבן שנקטעת בצמתים ----------
  function path(p, L, inside, others, k = 0) {
    const P = p.pts, n = P.length, A = p.kind === 'main' || p.kind === 'gate' || p.kind === 'lake' || p.kind === 'river' || !L.sub ? L.main : L.sub;
    const c0 = C(A[0]), c1 = C(A[1]), par = A[2], ec = C(L.edge), hw = p.w / 2, lift = L.lift + k * 0.0016, rnd = parkRng(n * 77 + k);
    const wide = p.kind === 'lake' || p.kind === 'gate' || p.w < 2.5, cm = [0, 1, 2].map((q) => (c0[q] * 0.6 + c1[q] * 0.4));
    const N = [];
    for (let i = 0; i < n; i++) {
      const a = P[p.closed && i === 0 ? n - 2 : Math.max(0, i - 1)], b = P[p.closed && i === n - 1 ? 1 : Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      N.push([-(b[1] - a[1]) / l, (b[0] - a[0]) / l]);
    }
    const J = P.map(() => 0.95 + rnd() * 0.1);
    if (p.closed) J[n - 1] = J[0];
    const at = (i, o, up) => { const x = P[i][0] + N[i][0] * o, z = P[i][1] + N[i][1] * o; return [x, H(x, z) + up, z]; };
    for (let i = 0; i + 1 < n; i++) {
      const j = i + 1;
      if (!(inside(P[i][0], P[i][1], -0.5) && inside(P[j][0], P[j][1], -0.5))) {
        const g = G(P[i][0], P[i][1]);
        // סביב האגם, בכניסות ובשבילים הצרים — שתי רצועות (שוליים כהים; רצועה צרה מ-1.2 מ' נעלמת לבד ברמה הרחוקה); השאר — מרובע אחד (הם מצוירים גם מרחוק)
        if (!wide) { const u = mul(cm, J[i]), v = mul(cm, J[j]); quadC(g, at(i, -hw, lift), at(j, -hw, lift), at(j, hw, lift), at(i, hw, lift), u, v, v, u, par); }
        else for (const s of [-1, 1]) quadC(g, at(i, 0, lift + 0.015), at(j, 0, lift + 0.015), at(j, hw * s, lift), at(i, hw * s, lift), mul(c0, J[i]), mul(c0, J[j]), mul(c1, J[j]), mul(c1, J[i]), par);
      }
      // השפה: ליד שביל אחר או רחבה — בחתיכות קצרות, ובלי החלק שעל השביל האחר
      const L0 = Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]);
      for (const s of [-1, 1]) {
        const mx = (P[i][0] + P[j][0]) / 2, mz = (P[i][1] + P[j][1]) / 2;
        const close = inside(mx, mz, L0 / 2 + hw + 0.4) || others(p, mx, mz, L0 / 2 + hw + 0.4);
        const m = close ? Math.max(1, Math.ceil(L0 / 0.6)) : 1;
        const e = (t, o, up) => { const x = P[i][0] + (P[j][0] - P[i][0]) * t + (N[i][0] + (N[j][0] - N[i][0]) * t) * o * s, z = P[i][1] + (P[j][1] - P[i][1]) * t + (N[i][1] + (N[j][1] - N[i][1]) * t) * o * s; return [x, H(x, z) + up, z]; };
        const cut = (q) => { if (!close) return false; const c = e((q + 0.5) / m, hw + 0.1, 0); return inside(c[0], c[2], 0.1) || others(p, c[0], c[2], 0.1); };
        for (let q = 0; q < m; q++) {
          if (cut(q)) continue;
          const t0 = q / m; while (q + 1 < m && !cut(q + 1)) q++; // חתיכות רצופות — מרובע אחד
          const t1 = (q + 1) / m;
          // אבן שפה משופעת — מרובע אחד (נורמל "אנכי" → נעלמת לבד מעבר ל-~165 מ' ב-low)
          const a = e(t0, hw - 0.03, lift + 0.05), b = e(t1, hw - 0.03, lift + 0.05), c = e(t1, hw + 0.13, -0.05), d = e(t0, hw + 0.13, -0.05);
          quadC(G(a[0], a[2]), a, b, c, d, ec, ec, ec, ec, STONE);
        }
      }
    }
  }

  function bench(b) {
    const g = W(b.x, b.z), y = H(b.x, b.z), a = b.a + Math.PI / 2, fx = Math.cos(b.a), fz = Math.sin(b.a), wood = C('#A9693A'), iron = C('#2F4A3C');
    for (const s of [-0.7, 0.7]) g.box(b.x + Math.cos(a) * s - fx * 0.04, y - 0.1, b.z + Math.sin(a) * s - fz * 0.04, 0.07, 0.5, 0.52, a, iron, PL, { noTop: true });
    slab(g, b.x, y + 0.42, b.z, 1.8, 0.46, 0.06, a, wood);
    slab(g, b.x - fx * 0.26, y + 0.56, b.z - fz * 0.26, 1.8, 0.06, 0.4, a, wood);
    collideR(b.x - fx * 0.06, b.z - fz * 0.06, 1.8, 0.55, a, y, 0.9);
  }
  function lamp(l) {
    const [x, z] = l, g = W(x, z), y = H(x, z), c = C('#27453A');
    g.cyl(x, y - 0.2, z, 0.11, 0.06, 3.1, 3, c, PL, { noTop: true });
    // העששית: 3 משולשים (סוג LAMP מצויר בכל המרחקים — נקודות האור בלילה)
    for (let i = 0; i < 3; i++) { const P = (k) => [x + Math.cos(k * 2.0944) * 0.27, y + 3.2, z + Math.sin(k * 2.0944) * 0.27]; triOut(g, P(i), P(i + 1), [x, y + 2.72, z], [x, y + 3.2, z], C('#FFD9A0'), LAMP); }
    for (let i = 0; i < 4; i++) { const P = (k) => [x + Math.cos(k * 1.5708) * 0.3, y + 3.2, z + Math.sin(k * 1.5708) * 0.3]; triOut(g, P(i), P(i + 1), [x, y + 3.44, z], [x, y + 3.2, z], c); }
    env.spots.push([x, z, 9.5, 0xffb35c, 0.6, LAMP_SODIUM, 3.0]); stat.spots++;
    collide(x, z, 0.14, 0.14, y, 3);
  }
  function bed(b, seed) {
    const g = W(b.x, b.z), gg = G(b.x, b.z), hi = C('#4F9C40'), rnd = parkRng(seed * 911 + 5), y = H(b.x, b.z), F = FLOWERS[b.h % FLOWERS.length], n = b.r > 1.8 ? 10 : 8, green = C('#3F8A34'), stone = C('#EADBBB');
    const P = (t, r, up) => { const x = b.x + Math.cos(t) * r, z = b.z + Math.sin(t) * r; return [x, H(x, z) + up, z]; };
    const top = [b.x, y + 0.34, b.z], o = [b.x, y - 1, b.z];
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * TAU, t1 = ((i + 1) / n) * TAU;
      // טבעת האבן והשיח הנמוך
      const a = P(t0, b.r + 0.06, -0.06), c = P(t1, b.r + 0.06, -0.06), f = P(t0, b.r - 0.1, 0.18), h = P(t1, b.r - 0.1, 0.18);
      triOut(g, a, c, f, o, stone); triOut(g, c, h, f, o, stone); // אבן שפה משופעת
      triC(gg, f, top, h, [0, 1, 0], i % 2 ? green : hi, FLAT); // בשכבת הקרקע: נעלם לבד ברמה הרחוקה
    }
    // הפרחים: מעוינים קטנים (2 משולשים) נטויים החוצה, בטבעות צבע; צפופים בשפה
    const rings = b.r > 1.8 ? 4 : 3;
    for (let k = 0; k < rings; k++) {
      const r = b.r * [0.8, 0.6, 0.38, 0.14][k], m = Math.max(3, Math.round((r * TAU) / 0.34)), cl = C(F[k % 3]);
      for (let i = 0; i < m; i++) { const t = (i / m) * TAU + rnd() * 0.2 + k * 0.4, rr = r + (rnd() - 0.5) * 0.2, x = b.x + Math.cos(t) * rr, z = b.z + Math.sin(t) * rr; flower(g, x, H(x, z) + 0.27 + (1 - rr / b.r) * 0.2 + rnd() * 0.09, z, 0.14 + rnd() * 0.05, t, 0.35 + rnd() * 0.3, i % 3 === 0 ? mul(cl, 0.86) : cl); }
    }
  }
  function table(t) {
    const g = W(t.x, t.z), y = H(t.x, t.z), w = C('#B07A46'), d = C('#8A5A32'), c = Math.cos(t.a), s = Math.sin(t.a);
    g.box(t.x, y + 0.72, t.z, 1.9, 0.8, 0.07, t.a, w, PL, { bottom: false });
    for (const q of [-0.72, 0.72]) g.box(t.x - s * q, y + 0.42, t.z + c * q, 1.9, 0.3, 0.06, t.a, w, PL);
    for (const q of [-0.65, 0.65]) g.box(t.x + c * q, y - 0.1, t.z + s * q, 0.09, 1.5, 0.56, t.a, d, PL, { noTop: true });
    for (const q of [-0.65, 0.65]) g.box(t.x + c * q, y + 0.42, t.z + s * q, 0.09, 0.3, 0.3, t.a, d, PL, { noTop: true });
    collideR(t.x, t.z, 1.9, 1.7, t.a, y, 0.8);
  }
  function plaza(p, S, seed) {
    const g = G(p.x, p.z), n = 28, dirt = S === LOOK.dirt;
    const rings = [[0, p.r * 0.36, dirt ? '#B98D5C' : '#E9D9B8', dirt ? GRAVEL : STONE], [p.r * 0.36, p.r * 0.44, dirt ? '#8C6238' : '#C4643C', dirt ? GRAVEL : PAVE], [p.r * 0.44, p.r * 0.92, dirt ? '#C79C68' : '#E6D3AC', dirt ? GRAVEL : STONE], [p.r * 0.92, p.r, dirt ? '#7B5533' : '#C4643C', PAVE]];
    const P = (t, r, up) => { const x = p.x + Math.cos(t) * r, z = p.z + Math.sin(t) * r; return [x, H(x, z) + up, z]; };
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * TAU, t1 = ((i + 1) / n) * TAU;
      for (const [r0, r1, c, par] of rings) { const cc = mul(C(c), i % 4 === 0 && r0 > p.r * 0.4 ? 0.9 : 1); quadC(g, P(t0, r0, 0.13), P(t1, r0, 0.13), P(t1, r1, 0.13), P(t0, r1, 0.13), cc, cc, cc, cc, par); }
      const a = P(t0, p.r, 0.13), b = P(t1, p.r, 0.13), o = [p.x, a[1] - 0.4, p.z], cd = C('#B9A27A');
      triOut(g, a, b, [a[0], a[1] - 0.25, a[2]], o, cd, PL); triOut(g, b, [b[0], b[1] - 0.25, b[2]], [a[0], a[1] - 0.25, a[2]], o, cd, PL);
    }
    const w = W(p.x, p.z), y = H(p.x, p.z) + 0.13;
    if (p.fountain) {
      const s0 = C('#EADCC0'), s1 = C('#F6EDD8'), s2 = C('#D9C7A2');
      // האגן: קיר חוץ ופנים, מושב אבן; שתי קערות ופרח אבן בראש
      const R = 4.9, n2 = 28;
      for (let i = 0; i < n2; i++) {
        const t0 = (i / n2) * TAU, t1 = ((i + 1) / n2) * TAU, q = (t, r, h) => [p.x + Math.cos(t) * r, y + h, p.z + Math.sin(t) * r], o = [p.x, y, p.z];
        quadC(w, q(t0, R, 0.62), q(t1, R, 0.62), q(t1, R - 0.55, 0.62), q(t0, R - 0.55, 0.62), s1, s1, s1, s1, PL);
        triOut(w, q(t0, R - 0.08, -0.2), q(t1, R - 0.08, -0.2), q(t0, R, 0.62), o, s0); triOut(w, q(t1, R - 0.08, -0.2), q(t1, R, 0.62), q(t0, R, 0.62), o, s0);
        const far = [p.x + Math.cos((t0 + t1) / 2) * 9, y, p.z + Math.sin((t0 + t1) / 2) * 9];
        triOut(w, q(t0, R - 0.55, 0), q(t1, R - 0.55, 0), q(t0, R - 0.55, 0.62), far, s2); triOut(w, q(t1, R - 0.55, 0), q(t1, R - 0.55, 0.62), q(t0, R - 0.55, 0.62), far, s2);
      }
      w.cyl(p.x, y, p.z, R - 0.5, R - 0.5, 0.28, 20, C('#2F8FA0'), PL);
      w.cyl(p.x, y, p.z, 0.9, 0.42, 1.35, 10, s0, PL, { noTop: true });
      w.cyl(p.x, y + 1.35, p.z, 0.42, 2.0, 0.42, 16, s1, PL, { topCol: C('#3C9FB0') });
      w.cyl(p.x, y + 1.77, p.z, 0.4, 0.24, 0.95, 8, s0, PL, { noTop: true });
      w.cyl(p.x, y + 2.72, p.z, 0.24, 1.05, 0.3, 12, s1, PL, { topCol: C('#3C9FB0') });
      w.cyl(p.x, y + 3.02, p.z, 0.2, 0.05, 0.5, 6, s0, PL);
      rows(circle(p.x, p.z, R, 20), y - 0.5, 1.2);
      for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU + 0.35; bench({ x: p.x + Math.cos(t) * p.r * 0.74, z: p.z + Math.sin(t) * p.r * 0.74, a: t + Math.PI }); }
      for (const t of [0.0, 1.57, 3.14, 4.71]) env.spots.push([p.x + Math.cos(t) * 3.2, p.z + Math.sin(t) * 3.2, 7, 0xffb35c, 0.6, LAMP_SODIUM, 2.4]);
    } else {
      // בלי מזרקה: ערוגה מוגבהת במרכז עם ספסל עגול
      bed({ x: p.x, z: p.z, r: 2.3, h: seed }, seed + 50);
      collide(p.x, p.z, 1.7, 1.7, y, 0.5);
      for (let i = 0; i < 5; i++) { const t = (i / 5) * TAU + 0.5; bench({ x: p.x + Math.cos(t) * p.r * 0.7, z: p.z + Math.sin(t) * p.r * 0.7, a: t + Math.PI }); }
    }
  }
  const circle = (x, z, r, n) => { const o = []; for (let i = 0; i < n; i++) o.push([x + Math.cos((i / n) * TAU) * r, z + Math.sin((i / n) * TAU) * r]); return o; };

  // ---------- האגם: משטח מים קבוע (נראה מרחוק; מקרוב מכוסה במים החיים — water.js), סוללת חלוקים, סלעים, קנים וגשר ----------
  function lake(l, seed) {
    const rnd = parkRng(seed), R = l.ring, n = R.length, g = G(l.x, l.z), w = W(l.x, l.z), wy = l.y, water = C('#2B8794'), shoal = C('#57A9A0');
    const out = (i, o) => { const p = R[i % n], d = Math.hypot(p[0] - l.x, p[1] - l.z) || 1; return [p[0] + ((p[0] - l.x) / d) * o, p[1] + ((p[1] - l.z) / d) * o]; };
    const V = (q, y) => [q[0], y, q[1]];
    const wet = C('#8B7F62'), peb = C('#CDBD98'), rim = C('#A9A070');
    const wid = []; for (let i = 0; i < n; i++) { const q = out(i, 1.8); wid.push(0.75 + 1.1 + 1.5 * Math.max(0, wy - H(q[0], q[1]))); }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, mid = (q) => [l.x + (R[q][0] - l.x) * 0.6, l.z + (R[q][1] - l.z) * 0.6];
      const a = V(R[i], wy - 0.1), b = V(R[j], wy - 0.1), c = V(mid(i), wy - 0.1), d = V(mid(j), wy - 0.1), o = [l.x, wy - 0.1, l.z];
      quadC(g, a, b, d, c, shoal, shoal, water, water, FLAT); triOut(g, c, d, o, [l.x, wy - 9, l.z], water, FLAT);
      const p0 = V(out(i, -0.5), wy - 0.16), p1 = V(out(j, -0.5), wy - 0.16), q0 = V(out(i, 0.7), wy + 0.14), q1 = V(out(j, 0.7), wy + 0.14);
      const e0 = out(i, wid[i]), e1 = out(j, wid[j]), r0 = V(e0, H(e0[0], e0[1]) + 0.03), r1 = V(e1, H(e1[0], e1[1]) + 0.03);
      quadC(g, p0, p1, q1, q0, wet, wet, peb, peb, GRAVEL); quadC(g, q0, q1, r1, r0, peb, peb, rim, rim, GRAVEL);
    }
    // בריכת הדיג: המזחים פתוחים, ושפת האבן שלה — ב-fishing/places
    const holes = l.fish ? pondHoles(l.fish) : null;
    const clear = (x, z, m) => (!l.bridge || Math.abs(z - l.bridge.az) > m) && !(holes && holes.some((h) => x > h[0] - 0.8 && x < h[1] + 0.8 && z > h[2] - 0.8 && z < h[3] + 0.8));
    const grey = ['#A79F90', '#8F897D', '#BDB29A', '#9C9384'].map(C);
    for (let i = 0; i < n; i++) {
      const o = 0.1 + rnd() * 0.7, [x, z] = out(i, o);
      if (!clear(x, z, 2.2)) continue;
      if (rnd() < (l.fish ? 0.2 : 0.62)) { const s = 0.35 + rnd() * 0.55; blob(w, x, wy - 0.12, z, s * 1.2, s * 0.8, s, rnd, grey[(rnd() * 4) | 0]); }
      // צברי קנים וסוף במקצת המקומות
      if (Math.sin(i * 0.9 + seed) > 0.25) for (let c = 0; c < 2; c++) {
        const [cx, cz] = out(i, -0.7 - rnd() * 0.9);
        if (!clear(cx, cz, 2.4)) continue;
        for (let k = 0; k < 6; k++) blade(w, cx + (rnd() - 0.5) * 0.7, wy - 0.15, cz + (rnd() - 0.5) * 0.7, 0.045, 0.9 + rnd() * 0.8, rnd() * 6.28, (rnd() - 0.5) * 0.7, C(k % 3 ? '#6E9A3C' : '#98B24E'));
        const hx = cx + (rnd() - 0.5) * 0.3, hz = cz + (rnd() - 0.5) * 0.3; w.cyl(hx, wy + 1.0 + rnd() * 0.3, hz, 0.05, 0.05, 0.3, 4, C('#6B4426'), PL, { noTop: true });
      }
    }
    // לא נכנסים למים: מצולע האגם חוסם (גובה הסוללה); הגשר משאיר מעבר
    rows(R.map((_, i) => out(i, 0.5)), wy - 1.2, 1.35, l.bridge ? l.bridge.az : null, holes);
    if (l.bridge) bridge(l.bridge, wy);
  }
  // מצולע קמור־בערך → פסי התנגשות של 1.2 מ'; gapZ — פתח של 2.8 מ' לגשר
  // holes — מלבנים [x0,x1,z0,z1] שנשארים פתוחים (המזחים)
  function rows(P, y0, h, gapZ = null, holes = null) {
    const put = (za, zb) => {
      const n = Math.max(1, Math.round((zb - za) / 1.2)), st = (zb - za) / n;
      for (let i = 0; i < n; i++) {
        const z0 = za + i * st, z = z0 + st / 2; let a = 1e9, b = -1e9;
        for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length]; if ((p[1] > z) === (q[1] > z)) continue; const x = p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]); a = Math.min(a, x); b = Math.max(b, x); }
        if (!(b > a)) continue;
        let iv = [[a, b]];
        if (holes) for (const q of holes) if (z > q[2] && z < q[3]) iv = iv.flatMap(([u, v]) => (q[1] <= u || q[0] >= v ? [[u, v]] : [[u, q[0]], [q[1], v]].filter((s) => s[1] - s[0] > 0.05)));
        for (const [u, v] of iv) { env.addCollider({ minX: u, maxX: v, minZ: z0, maxZ: z0 + st, h, y0, y1: y0 + h + 0.9 }); stat.colliders++; }
      }
    };
    let z0 = 1e9, z1 = -1e9; for (const p of P) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    if (holes) { const E = [z0, z1, ...holes.flatMap((q) => [q[2], q[3]])].filter((v) => v >= z0 && v <= z1).sort((a, b) => a - b); for (let i = 0; i + 1 < E.length; i++) if (E[i + 1] - E[i] > 0.02) put(E[i], E[i + 1]); } else if (gapZ == null) put(z0, z1); else { put(z0, gapZ - 1.4); put(gapZ + 1.4, z1); }
  }
  function bridge(b, wy) {
    const g = W(b.ax + 1, b.az), n = 16, L = b.bx - b.ax, hw = b.w / 2, ya = H(b.ax, b.az) + 0.1, yb = H(b.bx, b.bz) + 0.1, wood = C('#B98352'), dk = C('#8C5A34'), red = C('#C2452F');
    const y = (t) => ya + (yb - ya) * t + Math.max(0, Math.sin(Math.PI * t)) * (wy + 1.45 - (ya + yb) / 2), X = (t) => b.ax + L * t, z = b.az;
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, x0 = X(t0), x1 = X(t1), y0 = y(t0), y1 = y(t1), c = i % 2 ? wood : mul(wood, 0.92);
      // קרשים: שני גוונים לכל קטע
      const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2, c2 = mul(c, 0.93);
      quadC(g, [x0, y0, z - hw], [xm, ym, z - hw], [xm, ym, z + hw], [x0, y0, z + hw], c, c, c, c, PL); quadC(g, [xm, ym, z - hw], [x1, y1, z - hw], [x1, y1, z + hw], [xm, ym, z + hw], c2, c2, c2, c2, PL);
      for (const s of [-1, 1]) {
        const zz = z + s * hw, o = [x0, y0, z];
        triOut(g, [x0, y0, zz], [x1, y1, zz], [x0, y0 - 0.32, zz], o, dk); triOut(g, [x1, y1, zz], [x1, y1 - 0.32, zz], [x0, y0 - 0.32, zz], o, dk);
        g.beam(x0, y0 + 0.95, zz, x1, y1 + 0.95, zz, 0.1, red, PL); g.beam(x0, y0 + 0.5, zz, x1, y1 + 0.5, zz, 0.05, red, PL);
        if (i % 2 === 0) g.box(x0, y0 - 0.1, zz, 0.1, 0.1, 1.15, 0, red, PL);
      }
      if (env.addDeck) env.addDeck({ ei: -1, ax: x0, az: z, bx: x1, bz: z, ya: y0, yb: y1, w: hw + 0.1, ext: false, park: true });
    }
    for (const s of [-1, 1]) for (const t of [0.32, 0.68]) g.cyl(X(t), wy - 0.6, z + s * hw * 0.8, 0.13, 0.13, y(t) - wy + 0.6, 6, dk, PL, { noTop: true });
  }

  function pergola(p) {
    const g = W(p.x, p.z), c = Math.cos(p.a), s = Math.sin(p.a), wood = C('#F1E8D6'), beam = C('#C99A62'), rnd = parkRng(77), y0 = H(p.x, p.z), top = y0 + 2.75;
    const P = (u, v) => [p.x + c * u - s * v, p.z + s * u + c * v], n = 4;
    for (let i = 0; i < n; i++) for (const sd of [-1, 1]) {
      const [x, z] = P(-p.len / 2 + (p.len * i) / (n - 1), (sd * p.w) / 2), y = H(x, z);
      g.box(x, y - 0.2, z, 0.3, 0.3, top - y + 0.2, p.a, wood, PL, { noTop: true }); collide(x, z, 0.2, 0.2, y, 2.6);
    }
    for (const sd of [-1, 1]) { const [x, z] = P(0, (sd * p.w) / 2); g.box(x, top, z, p.len + 1, 0.16, 0.2, p.a, beam, PL, { bottom: true }); }
    for (let i = 0; i < 11; i++) { const [x, z] = P(-p.len / 2 + (p.len * i) / 10, 0); g.box(x, top + 0.2, z, 0.12, p.w + 1.2, 0.16, p.a, beam, PL, { bottom: true }); }
    // בוגנוויליה: עלים וגושי פריחה על הקורות ועל העמודים
    for (let i = 0; i < 16; i++) { const sd = i % 2 ? 1 : -1, [x, z] = P(-p.len / 2 + (p.len * i) / 15, sd * (p.w / 2) * (0.6 + rnd() * 0.5)); blob(g, x, top + 0.25 - (i % 5 === 0 ? 0.6 : 0), z, 0.75 + rnd() * 0.4, 0.42 + rnd() * 0.3, 0.65, rnd, C(i % 3 === 0 ? '#4E8B3A' : i % 3 === 1 ? '#D42E86' : '#E65AA6')); }
    for (const sd of [-1, 1]) { const [x, z] = P(1.6, sd * (p.w / 2 - 0.35)); bench({ x, z, a: p.a + (sd > 0 ? -Math.PI / 2 : Math.PI / 2) }); }
  }

  // ---------- שער כניסה: שני עמודי אבן, קורה ושלט עם שם הפארק ----------
  function gate(q, cell) {
    const nx = -Math.sin(q.a), nz = Math.cos(q.a), fx = Math.cos(q.a), fz = Math.sin(q.a), hw = q.w / 2 + 0.75, x = q.x + fx * 1.6, z = q.z + fz * 1.6, g = W(x, z), st = C('#E3D1AC'), cap = C('#F4EAD2'), a = Math.atan2(nz, nx);
    const y = Math.max(H(x + nx * hw, z + nz * hw), H(x - nx * hw, z - nz * hw));
    for (const s of [-1, 1]) {
      const px = x + nx * hw * s, pz = z + nz * hw * s, py = H(px, pz);
      g.box(px, py - 0.2, pz, 0.62, 0.62, y - py + 3.15, a, st, PL); g.box(px, y + 2.95, pz, 0.8, 0.8, 0.16, a, cap, PL, { bottom: true });
      g.cyl(px, y + 3.11, pz, 0.14, 0.2, 0.3, 6, C('#FFD9A0'), LAMP); env.spots.push([px, pz, 9, 0xffb35c, 0.6, LAMP_SODIUM, 3.2]);
      collide(px, pz, 0.36, 0.36, py, 3);
    }
    g.box(x, y + 3.35, z, hw * 2 + 1.6, 0.2, 0.18, a, C('#8A5A32'), PL, { bottom: true });
    g.box(x, y + 4.0, z, hw * 2 + 0.4, 0.2, 0.14, a, C('#8A5A32'), PL, { bottom: true });
    if (cell != null) {
      const ry = Math.atan2(-fx, -fz), W0 = hw * 2 + 0.1, em = [0.06, 0.75];
      g.box(x, y + 3.5, z, W0, 0.08, 0.52, a, C('#1F4A38'), PL);
      env.signBoard.add(cell, new THREE.PlaneGeometry(W0, 0.52), x - fx * 0.05, y + 3.77, z - fz * 0.05, ry, em);
      env.signBoard.add(cell, new THREE.PlaneGeometry(W0, 0.52), x + fx * 0.05, y + 3.77, z + fz * 0.05, ry + Math.PI, em);
    }
  }
  const signCell = (name) => (env.signBoard ? env.signBoard.cell(512, 52, (x, w, h) => { x.fillStyle = '#1F4A38'; x.fillRect(0, 0, w, h); x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 40px ${FONT}`; x.fillStyle = '#FFF3D0'; x.fillText(name, w / 2, h / 2 + 2); }) : null);

  // ---------- הרכבה ----------
  plan.parks.forEach((p, pi) => {
    const S = LOOK[p.surf] || LOOK.gravel, circles = [p.plaza, p.play];
    const inside = (x, z, m) => circles.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + m);
    const others = (self, x, z, m) => p.paths.some((q) => q !== self && distTo(q, x, z, q.w / 2 + m));
    p.paths.forEach((q, i) => path(q, S, inside, others, i));
    plaza(p.plaza, S, pi);
    lake(p.lake, 100 + pi * 7);
    p.beds.forEach((b, i) => bed(b, i + pi * 100));
    p.benches.forEach(bench); p.lamps.forEach(lamp); p.tables.forEach(table);
    for (const [x, z] of p.bins) { const y = H(x, z); W(x, z).cyl(x, y - 0.1, z, 0.24, 0.28, 0.95, 7, C('#2E6B4F'), PL, { topCol: C('#1B2A24') }); collide(x, z, 0.26, 0.26, y, 0.9); }
    if (p.pergola) pergola(p.pergola);
    const cell = signCell(p.name);
    p.gates.forEach((q) => gate(q, cell));
  });
  for (const q of plan.prom) {
    path(q, LOOK.prom, () => false, () => false);
    q.benches.forEach(bench); q.lamps.forEach(lamp);
    const rnd = parkRng(q.pts.length * 13), gr = ['#A79F90', '#BDB29A', '#8F897D'].map(C);
    for (const [x, z] of q.rocks) { const s = 0.45 + rnd() * 0.45, rx = x + (rnd() - 0.5) * 2.6, rz = z + (rnd() - 0.5) * 2.6; blob(W(x, z), rx, H(rx, rz) - 0.1, rz, s * 1.3, s * 0.75, s, rnd, gr[(rnd() * 3) | 0]); }
  }
  return stat;
}
// האם הנקודה בתוך מרחק m מציר השביל (עם גבולות מהירים)
function distTo(q, x, z, m) {
  const b = q.box || (q.box = q.pts.reduce((o, p) => [Math.min(o[0], p[0]), Math.max(o[1], p[0]), Math.min(o[2], p[1]), Math.max(o[3], p[1])], [1e9, -1e9, 1e9, -1e9]));
  if (x < b[0] - m || x > b[1] + m || z < b[2] - m || z > b[3] + m) return false;
  for (let i = 0; i + 1 < q.pts.length; i++) {
    const a = q.pts[i], c = q.pts[i + 1], dx = c[0] - a[0], dz = c[1] - a[1]; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1e-9); t = t < 0 ? 0 : t > 1 ? 1 : t;
    if (Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < m) return true;
  }
  return false;
}
