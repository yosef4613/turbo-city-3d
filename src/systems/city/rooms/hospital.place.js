// בית החולים — הכניסות מבחוץ. הכניסה הראשית ומפרץ האמבולנסים בחזית לרחוב (הצלע הקרובה לנקודה 'hospital' של המשימות).
export default ({ building, poi, H, edgeDoor }) => {
  const b = building('hospital'), p = poi('hospital'); if (!b) return null;
  const main = edgeDoor(b.poly, { near: { x: p.x - 30, z: p.z }, out: 2.2 }), er = edgeDoor(b.poly, { near: { x: p.x, z: p.z }, out: 2.4, margin: 8 });
  { const F = 1.0; main.wx += main.nx * F; main.wz += main.nz * F; } // לפני קיר הזכוכית של קומת הקרקע, שבולט מעל המסד (קודם הוא כיסה את רוב הדלת)
  const c = b.poly.reduce((a, q) => [a[0] + q[0] / b.poly.length, a[1] + q[1] / b.poly.length], [0, 0]);
  return {
    id: 'hospital', name: 'בית החולים העירוני', x: c[0], z: c[1], y: H(main.x, main.z), sub: 'נכנסים…', row: ['מיון', 'אשפוז', 'בית מרקחת', 'מנחת'], icon: '✚', bg: 'radial-gradient(ellipse at 50% 40%,#2b7a86 0%,#12404c 55%,#07202a 100%)',
    hello: 'בית החולים העירוני — המודיעין מולך, המיון מימין, המעליות בקצה המסדרון',
    doors: [
      { id: 'main', ...main, camWall: true, kind: 'glass', view: 'clinic', w: 5.2, color: '#1f5f6b', label: 'בית החולים · כניסה', to: { room: 'lobby', at: [0, -1.8], yaw: 0 }, inside: { x: 0, z: -0.5 } },
      { id: 'er', ...er, kind: 'bay', view: 'er', w: 8, color: '#a83228', label: 'מיון · אמבולנסים', labelBg: '#c8372d', text: 'להיכנס — המיון', to: { room: 'bay', at: [27, -1.8], yaw: 0 }, inside: { x: 27, z: -0.5 }, exitText: 'לצאת אל האמבולנסים', r: 3 },
    ],
  };
};
