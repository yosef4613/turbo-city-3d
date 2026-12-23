// מועדון הסירות של קפטן נחום (המרינה) — הדלת בחזית שפונה לרחוב (הצלע הקרובה לנקודה 'marina'), והרציף מאחור.
export default ({ building, poi, H, edgeDoor }) => {
  const b = building('marina'), p = poi('marina'); if (!b || !p) return null;
  const d = edgeDoor(b.poly, { near: p, out: 2 });
  const c = b.poly.reduce((a, q) => [a[0] + q[0] / b.poly.length, a[1] + q[1] / b.poly.length], [0, 0]), w = poi('shipwreck_site');
  return {
    id: 'marina', name: 'מועדון הסירות של נחום', x: c[0], z: c[1], y: H(d.x, d.z), wreck: w ? [w.x, w.z] : null, row: ['הגה', 'פעמון', 'מפת ים', 'רציף'], icon: '⚓',
    hello: 'מועדון הסירות. ריח של מלח, עץ ותה — וקפטן נחום.', bg: 'radial-gradient(ellipse at 50% 40%,#1f7f96 0%,#0f4358 55%,#061b26 100%)',
    doors: [{ id: 'main', ...d, kind: 'glass', view: 'club', w: 3.2, depth: 1.6, color: '#14506a', accent: '#ffe2a6', to: { room: 'club', at: [0, -1.8], yaw: 0 } }],
  };
};
