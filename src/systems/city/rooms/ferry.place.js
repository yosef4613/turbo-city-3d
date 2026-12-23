// המעבורת — שני אולמות נוסעים: 'ferry' בטיילת (ferry.js) ו-'ferry_isle' בנמל הדייגים שבאי, מבנה 12 (ferry_isle.js). הכרטיס: ferry_link.js.
// הדלת של הטיילת מוסתרת בינתיים (hidden): הביתן ייבנה כשייקבע מקום הרציף של המעבורת (מכונה 82). עד אז מגיעים לשם רק מהקוד.
import { PlaneGeometry } from 'three';

// האולם בטיילת כבוי (לא נרשם ולא נבנה ברקע) עד שהמעבורת של מכונה 82 (r5-port, port/ferry.js) מתמזגת ויש לו ביתן ודלת. בבדיקות: ?ferryhall
const HALL = typeof location !== 'undefined' && /[?&]ferryhall/.test(location.search);

export default ({ world, building, H, edgeDoor, env }) => {
  const out = [], pier = (world.areas || []).find((a) => a.id === 'ferry_pier'), row = ['כרטיסים', 'המתנה', 'הים'], bg = 'radial-gradient(ellipse at 50% 40%,#1f5f86 0%,#0d2c48 58%,#040f1e 100%)';
  if (pier && HALL) out.push({ id: 'ferry', world, name: 'מסוף המעבורת', x: 940, z: 1232, y: H(940, 1232), row, icon: '⛴', bg, hello: 'מסוף המעבורת. הקופה מימין, הים ישר, והזמן לאט.', doors: [{ id: 'main', x: 940, z: 1232, heading: Math.PI * 1.5, hidden: true, draw: false, to: { room: 'hall', at: [0, -1.8], yaw: 0 } }] });
  const b = building('island_harbor') || (world.buildings || []).find((q) => q.id === 12);
  if (b) {
    const d = edgeDoor(b.poly, { near: { x: 508.5, z: 1855.8 }, out: 2 }); // בחלק הפנוי של הקיר: באמצעו עומדים פנס רחוב ושלט על עמודים
    if (env.signBoard && Number.isFinite(d.wx)) { const cell = env.signBoard.cell(320, 252, (g, w, h) => { g.fillStyle = '#021833'; g.fillRect(0, 0, w, h); if (env.brands && env.brands.drawBrand) env.brands.drawBrand(g, 'ferry', 'logo', 0, 0, w, h, 'cover'); }), a = Math.atan2(-d.nx, d.nz); env.signBoard.add(cell, new PlaneGeometry(1.9, 1.5), d.wx - Math.cos(a) * 3.5 + d.nx * 0.14, H(d.wx + d.nx, d.wz + d.nz) + 1.95, d.wz - Math.sin(a) * 3.5 + d.nz * 0.14, Math.atan2(d.nx, d.nz), [0.5, 0.85]); }
    out.push({ id: 'ferry_isle', world, name: 'משרד הנמל ומחסן הדייגים', x: d.wx, z: d.wz, y: H(d.x, d.z), row: ['הגעה', 'משרד הנמל', 'מחסן הדייגים'], icon: '⚓', bg, hello: 'נמל הדייגים. משרד הנמל מימין, ובפנים סירה שלמה ורשת שמחכה לידיים.', doors: [{ id: 'main', ...d, kind: 'glass', view: 'club', w: 3.4, depth: 1.8, color: '#12314f', accent: '#ffd9a0', label: 'משרד הנמל · מעבורת', labelBg: '#12314f', labelFg: '#f3e3c7', to: { room: 'arrive', at: [0, -1.8], yaw: 0 } }] });
  }
  return out;
};
