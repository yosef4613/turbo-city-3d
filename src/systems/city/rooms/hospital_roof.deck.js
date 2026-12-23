// גג בית החולים — מנחת המסוקים (r5-fly). יורדים כאן מהמסוק, והמעלית יורדת אל הכניסה הראשית.
const R = 13;
export default ({ world, env }) => {
  const b = (world.buildings || []).find((q) => q.poi === 'hospital'); if (!b) return null;
  let a = 0, X = 0, Z = 0;
  for (let i = 0, n = b.poly.length; i < n; i++) { const p = b.poly[i], q = b.poly[(i + 1) % n], c = p[0] * q[1] - q[0] * p[1]; a += c; X += (p[0] + q[0]) * c; Z += (p[1] + q[1]) * c; }
  X /= 3 * a; Z /= 3 * a;
  const poi = (world.poi || []).find((p) => p.id === 'hospital') || { x: X, z: Z };
  let Y = null;
  const top = (ctx) => { if (Y == null) { const p = ctx.api('vehicles').air.pad('hospital'); if (p) Y = p.y; } return Y; };
  const LX = X + R + 1.2; // דלת המעלית, מזרחית לעיגול
  return {
    id: 'hospital_roof', name: 'מנחת בית החולים',
    ground: (x, z) => (Math.hypot(x - X, z - Z) < R || (x > X && x < LX && Math.abs(z - Z) < 1.6) ? Y : null),
    spots: { main: { x: X + R - 1, z: Z, heading: -Math.PI / 2 } },
    open: (D) => { top(D.ctx); },
    get y() { return Y; },
    actions: [{ id: 'down', x: X + R - 0.4, z: Z, r: 2, text: 'מעלית — לרדת לכניסה', run: (D) => { D.leave(poi.x, poi.z, Math.PI); } }],
    prepare: top,
    build(g, { col, PL, LAMP }) {
      const w = col('#F3F5F4'), steel = col('#B9C4C8'), teal = col('#2C7F92');
      for (let k = 0; k < 28; k++) {
        const a0 = (k / 28) * Math.PI * 2, a1 = ((k + 1) / 28) * Math.PI * 2, p = [X + Math.sin(a0) * R, Z - Math.cos(a0) * R], q = [X + Math.sin(a1) * R, Z - Math.cos(a1) * R];
        if (p[0] > X && Math.abs(p[1] - Z) < 2.4) continue;
        g.beam(p[0], Y + 1.05, p[1], q[0], Y + 1.05, q[1], 0.07, w, PL); g.beam(p[0], Y + 0.55, p[1], q[0], Y + 0.55, q[1], 0.04, steel, PL); g.beam(p[0], Y, p[1], p[0], Y + 1.05, p[1], 0.06, w, PL);
        if (k % 4 === 0) g.box(p[0], Y + 0.05, p[1], 0.2, 0.2, 0.14, 0, col('#9FFFC8'), LAMP);
      }
      g.box(LX + 0.6, Y, Z, 0.8, 3.4, 2.9, 0, w, PL); g.box(LX + 0.18, Y, Z, 0.08, 2.0, 2.3, 0, teal, PL); g.box(LX + 0.16, Y + 2.45, Z, 0.08, 1.8, 0.26, 0, col('#E9FFF4'), LAMP);
    },
  };
};
