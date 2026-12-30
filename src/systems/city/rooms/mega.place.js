// מגה־מוטורס — הכניסה מבחוץ: אמצע החזית לרחוב, ליד הנקודה 'mega_motors' של המשימות.
export default ({ building, poi, H, edgeDoor }) => {
  const b = building('mega_motors'), p = poi('mega_motors'); if (!b || !p) return null;
  const d = edgeDoor(b.poly, { near: p, out: 2.6 }), F = 0.92; d.wx += d.nx * F; d.wz += d.nz * F; // לפני הזכוכית של השער האדום (landmarks.js: portal, בולט 0.94 מ')
  const c = b.poly.reduce((a, q) => [a[0] + q[0] / b.poly.length, a[1] + q[1] / b.poly.length], [0, 0]);
  return {
    id: 'mega', name: 'מגה־מוטורס', x: c[0], z: c[1], y: H(d.x, d.z), sub: 'נכנסים…', row: ['אולם תצוגה', 'מוסך', 'הנהלה'], icon: '◆', bg: 'radial-gradient(ellipse at 50% 40%,#8f1f1c 0%,#3a1216 55%,#14090c 100%)',
    hello: 'מגה־מוטורס. הכול מבריק, הכול שקט, ואף אחד לא נוגע בכלום',
    doors: [{ id: 'main', ...d, camWall: true, recess: F, kind: 'glass', view: 'showroom', w: 5, color: '#dfe4e8', accent: '#ff5a4a', label: 'מגה־מוטורס · אולם תצוגה', labelBg: '#C8312B', to: { room: 'hall', at: [2.4, -1.9], yaw: 0 } }],
  };
};
