// "אקספרס חצות" (חדר בריחה, r9-express) — הכניסה מתוך תחנת המרכז: אין לו דלת ברחוב. נכנסים מהרציף הסגור (station.js), מהטלפון או מהתפריט, ויוצאים לרציף.
export default ({ world, H, edgeDoor, ctx }) => {
  const b = (world.buildings || []).find((x) => x.id === 1265); if (!b || !world.rail || !(world.rail.stations || []).length) return null;
  const d = edgeDoor(b.poly, { near: { x: 2054, z: 1262 }, out: 2 }); let was = true, t = 0; // גם שמירה שנטענה לפני שהמבנים נבנו
  // שמירה שנעשתה בתוך הרכבת: אחרי הטעינה חוזרים לאותו קרון
  ctx.on('core:loaded', () => { t = 0; was = true; });
  return {
    id: 'express', world, name: 'אקספרס חצות', x: d.wx, z: d.wz, y: H(d.x, d.z), row: ['מטען', 'דואר', 'מסעדה', 'שינה', 'קטר'], icon: '🚂', sub: 'הרכבת האחרונה יוצאת…', bg: 'radial-gradient(ellipse at 50% 40%,#4a1524 0%,#1d0a18 55%,#07060f 100%)', noStreet: true, secret: true,
    tick(dt) {
      if (!was) return; const RM = ctx.api('city').rooms(), m = RM.mem('express'), r = m && m.run; if (!r || !r.inside || r.done) { was = null; return; }
      if (RM.state() !== 'out' || ctx.api('core').mode() !== 'play' || (ctx.engine && ctx.engine.covered)) return; if ((t += dt) < 0.6) return; was = null; RM.enter('express', { force: true });
    },
    doors: [{ id: 'main', ...d, hidden: true, draw: false, dark: true, to: { room: 'cargo', at: [2, -2], yaw: Math.PI / 2 } }],
  };
};
