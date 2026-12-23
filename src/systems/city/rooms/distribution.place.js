// מרכז ההפצה D4 — מחסן 234, מצפון לנמל. הדלת בקיר הארוך שפונה לרחוב המנופים. הפנים: distribution.js
import * as THREE from 'three';
export default ({ world, H, edgeDoor, env }) => {
  const b = (world.buildings || []).find((q) => q.id === 234); if (!b) return null;
  const d = edgeDoor(b.poly, { i: 0, t: 0.2, out: 2.2 }), g = edgeDoor(b.poly, { i: 0, t: 0.2 });
  const logo = (x, a, c, w, h) => !!(env.brands && env.brands.drawBrand && env.brands.drawBrand(x, 'distribution', 'logo', a, c, w, h, 'contain'));
  // השלט הגדול על המחסן, מעל הכניסה
  if (env.signBoard) {
    const cell = env.signBoard.cell(1000, 250, (x, w, h) => {
      x.fillStyle = '#36091d'; x.fillRect(0, 0, w, h); x.fillStyle = '#de6715'; x.fillRect(0, h * 0.9, w, h * 0.1); x.fillStyle = '#f0d4ab'; x.fillRect(w - h * 1.24, h * 0.06, h * 1.18, h * 0.78);
      if (!logo(x, w - h * 1.2, h * 0.08, h * 1.1, h * 0.74)) { x.fillStyle = '#de6715'; x.fillRect(w - h * 0.95, h * 0.2, h * 0.6, h * 0.5); }
      x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#f0d4ab'; x.font = `900 ${h * 0.46}px "Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif`; x.fillText('מרכז ההפצה D4', (w - h * 1.26) / 2, h * 0.47, w - h * 1.4);
    }, 1000), y = H(d.x, d.z) + 7.2;
    env.signBoard.add(cell, new THREE.PlaneGeometry(9.6, 2.4), g.wx + g.nx * 0.22, y, g.wz + g.nz * 0.22, Math.atan2(g.nx, g.nz), [0.35, 0.95]);
  }
  return {
    id: 'distribution', name: 'מרכז ההפצה D4', x: d.wx, z: d.wz, y: H(d.x, d.z), logo, row: ['מיון', 'רציף', 'חדר בקרה'], icon: '📦', bg: 'radial-gradient(ellipse at 50% 40%,#7a2c22 0%,#36091d 55%,#14040b 100%)',
    hello: 'מרכז ההפצה D4: כל חבילה בעיר עוברת כאן. קו המיון הידני — מימין',
    doors: [{ id: 'main', ...d, kind: 'bay', view: 'depot', w: 5.4, depth: 2.6, color: '#8a3a16', accent: '#ffb25a', label: 'כניסה', to: { room: 'hall', at: [0, -1.8], yaw: 0 } }],
  };
};
