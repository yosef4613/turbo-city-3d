// תחנת הכיבוי — הכניסה מבחוץ. בחזית שלושה שערים אדומים מצוירים (landmarks.js, fire) ב-0.2, 0.5 ו-0.8 מאורך הקיר; הדלת באמצע הרווח שבין שניים מהם.
export default ({ building, poi, H, edgeDoor }) => {
  const b = building('fire_station'), p = poi('fire_station'); if (!b || !p) return null;
  let d = null, bd = 1e9;
  for (let i = 0; i < b.poly.length; i++) { const m = edgeDoor(b.poly, { i, t: 0.5 }), q = Math.hypot(m.wx - p.x, m.wz - p.z); if (q < bd) { bd = q; d = edgeDoor(b.poly, { i, t: 0.35, out: 2.1 }); } }
  return {
    id: 'fire', name: 'תחנת הכיבוי', x: b.poly[0][0], z: b.poly[0][1], y: H(d.x, d.z), sub: 'נכנסים…', row: ['אולם הכבאיות', 'מוקד', 'עמוד הגלישה'], icon: '▲', bg: 'radial-gradient(ellipse at 50% 40%,#a8362c 0%,#4c1712 55%,#1c0807 100%)',
    hello: 'תחנת הכיבוי — הכבאיות לפניך, המוקד משמאל, והעמוד בסוף האולם',
    doors: [{ id: 'main', ...d, kind: 'glass', view: 'fire', w: 3.3, color: '#8e2a22', label: 'תחנת הכיבוי · כניסה', labelBg: '#8e2a22', to: { room: 'hall', at: [0, 0], yaw: 0 }, inside: { x: 0, z: 0 } }],
  };
};
