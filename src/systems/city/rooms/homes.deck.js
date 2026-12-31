// המרפסות האמיתיות של הבתים שקונים (r9-homes): עומדים על המרפסת שרואים מהרחוב, והעיר עצמה היא הנוף. המידות: shared/homes.js · deck.
import { HOMES, homeXZ, homeHeading } from '../../../shared/homes.js';

export default ({ env, ctx }) => HOMES.filter((h) => h.deck).map((h) => {
  const k = h.deck, d = h.door, yOf = () => (k.abs ? k.y : (env.homes && env.homes.get(h.id) ? env.homes.get(h.id).y : env.H(...homeXZ(h, 0, 1.4))) + k.y), [x0, z0, x1, z1] = k.r;
  const local = (X, Z) => { const a = X - d.wx, b = Z - d.wz; return [a * d.nz - b * d.nx, a * d.nx + b * d.nz]; };
  const hd = homeHeading(h), W = (x, z) => { const q = homeXZ(h, x, z); return { x: q[0], z: q[1] }; }, items = k.items || [];
  const view = k.face != null ? hd + k.face : hd + Math.PI / 2, own = () => { const E = ctx.api('economy'), Q = E && E.homes && E.homes(); return !!(Q && Q.own(h.id)); };
  const back = { id: 'in', ...W(k.at[0], k.at[1]), r: 1.3, text: 'להיכנס הביתה', run: (D) => { D.room(h.id, k.back); } };
  return {
    id: h.id + '_deck', name: h.name + ' — המרפסת',
    ground(X, Z) { const [x, z] = local(X, Z); return x > x0 && x < x1 && z > z0 && z < z1 ? yOf() : null; },
    spots: { main: { ...W(k.at[0], k.at[1]), heading: view } },
    variant: () => (own() ? 1 : 0),
    // הריהוט: [סוג, x, z] במסגרת הדלת
    build(g, H) {
      const Y = yOf(), a0 = Math.atan2(-d.nx, d.nz), B = (x, z, y, w, dp, hh, c, par = H.IN, a = 0) => { const q = W(x, z); g.box(q.x, Y + y, q.z, w, dp, hh, a0 + a, H.col(c), par); }, C = (x, z, y, r0, r1, hh, c, n = 10, par = H.IN) => { const q = W(x, z); g.cyl(q.x, Y + y, q.z, r0, r1, hh, n, H.col(c), par); };
      const T = {
        scope(x, z, a = 0) { const c = Math.cos(a), s = Math.sin(a), L = (u, y, w, dp, hh, q) => B(x + u * c, z + u * s, y, w, dp, hh, q, H.IN, a); for (let i = 0; i < 3; i++) { const t = i * 2.094; B(x + Math.cos(t) * 0.2, z + Math.sin(t) * 0.2, 0, 0.05, 0.05, 1.0, '#8a5a34'); } L(0, 0.98, 0.12, 0.12, 0.12, '#2b2f33'); L(0.12, 1.1, 1.05, 0.15, 0.15, '#f2efe6'); L(0.68, 1.08, 0.12, 0.19, 0.19, '#c9a24a'); L(-0.46, 1.13, 0.16, 0.09, 0.09, '#2b2f33'); },
        sofa(x, z, a = 0) { const c = Math.cos(a), s = Math.sin(a), L = (u, v, y, w, dp, hh, q) => B(x + u * c - v * s, z + u * s + v * c, y, w, dp, hh, q, H.IN, a); L(0, 0, 0.1, 2.1, 0.8, 0.24, '#b98a5a'); L(0, 0.02, 0.34, 1.98, 0.7, 0.14, '#f2ece0'); L(0, 0.36, 0.34, 2.1, 0.16, 0.52, '#f2ece0'); for (const q of [-0.6, 0.6]) L(q, 0.24, 0.5, 0.42, 0.14, 0.34, q < 0 ? '#2e9aa0' : '#e8a24a'); },
        table(x, z) { C(x, z, 0, 0.2, 0.2, 0.03, '#3a3d40'); C(x, z, 0.03, 0.04, 0.04, 0.4, '#3a3d40', 6); C(x, z, 0.42, 0.42, 0.42, 0.04, '#e9e0cc', 16); C(x + 0.1, z, 0.46, 0.05, 0.06, 0.12, '#c8714a', 8); C(x + 0.1, z, 0.56, 0.12, 0.04, 0.14, '#5f9a48', 6); },
        plant(x, z) { C(x, z, 0, 0.2, 0.27, 0.46, '#c8714a', 12); C(x, z, 0.44, 0.34, 0.42, 0.4, '#4f8a3c', 8); C(x, z, 0.84, 0.42, 0.06, 0.5, '#5f9a48', 8); },
        lamp(x, z) { C(x, z, 0, 0.1, 0.08, 0.04, '#3a3d40'); C(x, z, 0.04, 0.02, 0.02, 1.5, '#3a3d40', 5); C(x, z, 1.5, 0.12, 0.15, 0.26, '#ffe2a6', 10, own() ? H.LAMP : H.IN); },
        tub(x, z) { C(x, z, 0, 1.12, 1.12, 0.72, '#a87647', 20); C(x, z, 0.72, 1.18, 1.18, 0.07, '#e9dfc9', 20); C(x, z, 0.76, 0.94, 0.94, 0.05, '#6adde2', 20, own() ? [H.LAMP[0], 0, 3, 0] : H.PL); B(x, z - 1.4, 0, 0.9, 0.4, 0.36, '#a87647'); },
        // [x, z, רוחב, עומק, צבע]: שטיח חוץ
        mat(x, z, w, l, c) { B(x, z, 0.012, w, l, 0.012, '#f2ece0'); B(x, z, 0.02, w - 0.24, l - 0.24, 0.012, c); B(x, z, 0.028, w - 0.7, l - 0.7, 0.012, '#f2ece0'); B(x, z, 0.036, w - 0.82, l - 0.82, 0.012, c); },
        // פרגולה: ארבעה עמודים, קורות ולוחות צל, מטפס ירוק בפינות ונורות
        pergola(x, z, w, l) {
          const a = w / 2 - 0.12, b = l / 2 - 0.12, wd = '#b98a5a', dk = '#8a5a34';
          for (const i of [-1, 1]) for (const j of [-1, 1]) { B(x + i * a, z + j * b, 0, 0.16, 0.16, 2.6, dk); B(x + i * a, z + j * b, 0, 0.3, 0.3, 0.12, '#f2ece0'); for (const [y, r] of [[1.75, 0.2], [2.1, 0.26], [2.42, 0.34]]) C(x + i * a, z + j * b, y, r, r * 0.6, 0.4, '#5f9a48', 7); }
          for (const j of [-1, 1]) B(x, z + j * b, 2.6, w + 0.3, 0.12, 0.2, dk); for (const i of [-1, 1]) B(x + i * a, z, 2.6, 0.12, l + 0.3, 0.2, dk);
          const n = Math.round(w / 0.42); for (let i = 0; i <= n; i++) B(x - w / 2 + (i * w) / n, z, 2.8, 0.1, l + 0.5, 0.14, wd);
          for (let i = 1; i < 8; i++) C(x - a + (i * 2 * a) / 8, z - b, 2.46 - Math.sin((i / 8) * Math.PI) * 0.14, 0.05, 0.05, 0.1, '#ffe2a6', 6, own() ? H.LAMP : H.IN);
        },
        // אדנית ארוכה עם שיחים ופרחים
        box(x, z, w) { B(x, z, 0, w, 0.5, 0.5, '#f2ece0'); B(x, z, 0.48, w - 0.1, 0.4, 0.05, '#5b3d26'); const n = Math.round(w / 0.5); for (let i = 0; i < n; i++) { const u = x - w / 2 + ((i + 0.5) * w) / n; C(u, z, 0.5, 0.26, 0.12, 0.42 + (i % 3) * 0.1, i % 2 ? '#4f8a3c' : '#74ac4e', 7); if (i % 2) C(u, z, 0.9 + (i % 3) * 0.1, 0.13, 0.05, 0.12, i % 4 === 1 ? '#d4568c' : '#f2b63c', 6); } },
        dining(x, z) { B(x, z, 0.7, 2.2, 0.95, 0.06, '#b98a5a'); for (const [i, j] of [[-1, -0.38], [1, -0.38], [-1, 0.38], [1, 0.38]]) B(x + i, z + j, 0, 0.07, 0.07, 0.7, '#8a5a34'); for (const s of [-1, 1]) for (const u of [-0.7, 0, 0.7]) { B(x + u, z + s * 0.78, 0.42, 0.44, 0.42, 0.05, '#f2ece0'); B(x + u, z + s * 0.98, 0.45, 0.44, 0.05, 0.45, '#f2ece0'); for (const e of [-0.18, 0.18]) B(x + u + e, z + s * 0.78, 0, 0.04, 0.36, 0.42, '#8a5a34'); } },
      };
      if (k.slab) { const w = x1 - x0, dp = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; B(cx, cz, -0.3, w + 0.5, dp + 0.4, 0.3, '#d9d3c6'); for (let i = 0; i < Math.round(w / 1.1); i++) B(x0 + (i + 0.5) * (w / Math.round(w / 1.1)), cz, 0, w / Math.round(w / 1.1) - 0.03, dp + 0.2, 0.012, i % 2 ? '#b98f62' : '#c49a6c'); const rail = (x, z, a, b) => { B(x, z, 0.02, a, b, 0.12, '#2b3a48'); B(x, z, 1.08, a, b, 0.06, '#c9a24a'); const n = Math.round(Math.max(a, b) / 1.6); for (let i = 0; i <= n; i++) B(a > b ? x - a / 2 + (i * a) / n : x, a > b ? z : z - b / 2 + (i * b) / n, 0, 0.05, 0.05, 1.1, '#2b3a48'); }; rail(cx, z1 + 0.1, w + 0.4, 0.07); rail(x0 - 0.15, cz, 0.07, dp + 0.2); rail(x1 + 0.15, cz, 0.07, dp + 0.2); }
      for (const [t, ...a] of items) if (T[t]) T[t](...a);
    },
    boxes: (k.box || []).map(([x, z, w, l]) => { const q = W(x, z), a = Math.abs(d.nz), b = Math.abs(d.nx), X = (w * a + l * b) / 2, Z = (w * b + l * a) / 2; return { minX: q.x - X, maxX: q.x + X, minZ: q.z - Z, maxZ: q.z + Z, top: yOf() + 2.2 }; }).concat(items.filter(([t]) => t !== 'mat').flatMap(([t, x, z, w, l]) => (t === 'pergola' ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [t, x + i * (w / 2 - 0.12), z + j * (l / 2 - 0.12)]) : t === 'box' ? Array.from({ length: Math.round(w / 0.6) }, (_, i, a = 0) => [t, x - w / 2 + 0.3 + i * 0.6 + a, z]) : [[t, x, z]])).map(([t, x, z]) => { const q = W(x, z), r = { sofa: 0.75, tub: 1.15, dining: 1.0, scope: 0.35 }[t] || 0.3; return { minX: q.x - r, maxX: q.x + r, minZ: q.z - r, maxZ: q.z + r, top: yOf() + 1 }; })),
    actions: [back, ...(k.acts || []).map((a) => ({ id: a.id, ...W(a.at[0], a.at[1]), r: a.r || 1.2, text: a.text, sub: a.sub || '', run: (D) => { if (a.scope) { const q = W(a.scope[0], a.scope[1]); D.scope({ x: q.x, y: yOf() + 1.35, z: q.z, yaw: view, pitch: a.pitch ?? -0.05 }); return null; } return a.say; } }))],
  };
});
