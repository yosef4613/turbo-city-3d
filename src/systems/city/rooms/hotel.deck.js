// מלון המפרש — גג התצפית: מנחת המסוקים בגובה 134 מ', מעל הים (r4-inside-towers). מגיעים במעלית מהלובי.
import { HOTEL, section } from './hotel_plan.js';

const h = 0.82 * HOTEL.H, Y = HOTEL.Y + h + 0.1, X = section(h).ax - 12, Z = HOTEL.Z, R = 10.2;
export const ROOF = { x: X, y: Y, z: Z };
const FROM = Math.PI / 2; // המבנה ממזרח למנחת
export default ({ world, ctx }) => {
  // r5-fly: השחקן יכול לנחות כאן — כשיש על המנחת כלי טיס אמיתי, המסוק של המלון לא שם
  const taken = () => { try { return !!ctx.api('vehicles').air.occupant('sail_hotel'); } catch { return false; } };
  const STAT = [{ minX: X - 1.6, maxX: X + 3.6, minZ: Z - 1.1, maxZ: Z + 1.1, top: Y + 3 }];
  const poi = (id) => (world.poi || []).find((p) => p.id === id);
  // שלטי כיוון אמיתיים: זווית ומרחק מהגג אל המקום
  const marks = [['lighthouse', 'המגדלור'], ['marina', 'המרינה'], ['sky_tower', 'מגדל הרקיע'], ['port_gate', 'הנמל'], ['airport_terminal', 'שדה התעופה'], ['old_town_market', 'השוק']]
    .map(([id, name]) => { const p = poi(id); return p ? { name, a: Math.atan2(p.x - X, -(p.z - Z)), d: Math.hypot(p.x - X, p.z - Z) } : null; }).filter(Boolean);
  const P = (a, r) => [X + Math.sin(a) * r, Z - Math.cos(a) * r];
  const scopes = marks.filter((m) => ['המגדלור', 'מגדל הרקיע', 'הנמל'].includes(m.name));
  return {
    id: 'hotel_roof', name: 'גג התצפית', ground: (x, z) => (Math.hypot(x - X, z - Z) < R - 0.5 || (x > X && x < X + 13.4 && Math.abs(z - Z) < 1.7) ? Y : null),
    variant: () => (taken() ? 1 : 0),
    get boxes() { return taken() ? null : STAT; },
    spots: { main: { x: X + 9.6, z: Z, heading: -FROM } },
    actions: [
      { id: 'down', x: X + 12.6, z: Z, r: 1.6, text: 'מעלית — לרדת', run: (D) => D.menu('לאן יורדים?', [{ label: 'הלובי', run: () => { D.leave(HOTEL_LIFT[0], HOTEL_LIFT[1], FROM); } }, { label: 'המסעדה, קומה 33', run: () => { D.room('hotel', { room: 'restaurant' }); } }, { label: 'קומת החדרים, קומה 24', run: () => { D.room('hotel', { room: 'corridor' }); } }]) },
      ...scopes.map((m, i) => { const p = P(m.a, R - 1.5); return { id: 'scope' + i, x: p[0], z: p[1], r: 1.5, text: 'משקפת — ' + m.name, sub: `${(m.d / 1000).toFixed(1)} ק"מ`, run: (D) => D.scope({ x: p[0] + Math.sin(m.a) * 0.7, y: Y + 1.6, z: p[1] - Math.cos(m.a) * 0.7, yaw: m.a, pitch: -0.08 }) }; }),
      { id: 'heli', x: X - 0.6, z: Z + 2.2, r: 1.7, when: () => !taken(), text: 'המסוק של המלון', run: () => 'הטייס יצא לארוחת צהריים במסעדה. השאיר פתק: "לא לגעת בכפתורים"' },
    ],
    build(g, { col, PL, LAMP, K }) {
      const w = col('#F6F4EE'), steel = col('#C9D2D6'), red = col('#C8372D'), glass = col('#9FCBD6'), dark = col('#2C3A42'), teal = col('#1E8C96');
      // מעקה זכוכית מסביב, מסעד לבן, ונקודות אור
      for (let k = 0; k < 40; k++) {
        const a0 = (k / 40) * Math.PI * 2, a1 = ((k + 1) / 40) * Math.PI * 2, p = P(a0, R), q = P(a1, R); if (Math.abs(p[1] - Z) < 1.9 && p[0] > X) continue;
        g.beam(p[0], Y + 1.1, p[1], q[0], Y + 1.1, q[1], 0.09, w, PL); g.beam(p[0], Y + 0.6, p[1], q[0], Y + 0.6, q[1], 0.04, steel, PL); g.beam(p[0], Y, p[1], p[0], Y + 1.1, p[1], 0.07, w, PL);
        if (k % 4 === 0) g.box(p[0], Y + 0.05, p[1], 0.22, 0.22, 0.14, 0, col('#FFD9A0'), LAMP);
      }
      // המעבר אל המבנה ופתח המעלית
      g.box(X + 11.8, Y - 0.35, Z, 4.4, 3.8, 0.34, 0, w, PL, { bottom: true });
      for (const s of [-1, 1]) g.beam(X + 9.8, Y + 1.1, Z + s * 1.85, X + 13.6, Y + 1.1, Z + s * 1.85, 0.09, w, PL);
      g.box(X + 14, Y, Z, 0.7, 3.6, 3.1, 0, w, PL); g.box(X + 13.62, Y, Z, 0.08, 2.0, 2.4, 0, teal, PL); g.box(X + 13.6, Y + 2.55, Z, 0.08, 2.0, 0.3, 0, col('#FFE6A6'), LAMP);
      // משקפות על עמוד, ולוח כיוון נמוך ליד כל אחת
      for (const m of scopes) { const p = P(m.a, R - 0.7); g.cyl(p[0], Y, p[1], 0.16, 0.09, 1.25, 8, steel, PL); g.beam(p[0] - Math.sin(m.a) * 0.3, Y + 1.38, p[1] + Math.cos(m.a) * 0.3, p[0] + Math.sin(m.a) * 0.42, Y + 1.38, p[1] - Math.cos(m.a) * 0.42, 0.24, teal, PL); }
      // המסוק: גוף, חופה, זנב, מגלשיים ורוטור
      if (taken()) return;
      const y = Y + 0.55; g.box(X, y, Z, 2.6, 1.6, 1.5, 0, w, PL, { bottom: true }); g.box(X - 1.6, y + 0.1, Z, 1.0, 1.4, 1.15, 0, glass, [K.GLASS, 7520, 1.2, 1], { bottom: true }); g.box(X, y + 0.45, Z, 2.62, 1.62, 0.22, 0, red, PL, { noTop: true });
      g.beam(X + 1.2, y + 1.0, Z, X + 4.6, y + 1.3, Z, 0.36, w, PL); g.box(X + 4.6, y + 1.1, Z, 0.5, 0.1, 1.2, 0, red, PL); g.beam(X + 4.6, y + 0.9, Z + 0.15, X + 4.6, y + 2.3, Z + 0.15, 0.08, dark, PL);
      g.cyl(X, y + 1.5, Z, 0.18, 0.12, 0.45, 8, dark, PL); for (const a of [0.4, 0.4 + Math.PI / 2]) g.beam(X - Math.cos(a) * 4.2, y + 1.95, Z - Math.sin(a) * 4.2, X + Math.cos(a) * 4.2, y + 1.95, Z + Math.sin(a) * 4.2, 0.16, dark, PL);
      for (const s of [-1, 1]) { g.beam(X - 1.6, Y + 0.1, Z + s * 1.0, X + 1.6, Y + 0.1, Z + s * 1.0, 0.09, dark, PL); for (const o of [-0.8, 0.8]) g.beam(X + o, Y + 0.1, Z + s * 1.0, X + o, y + 0.1, Z + s * 0.6, 0.07, dark, PL); }
    },
  };
};
export const HOTEL_LIFT = [785.6, 1700.4];
