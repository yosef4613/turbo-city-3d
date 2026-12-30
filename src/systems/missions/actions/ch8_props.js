// החפצים של משימות הבית (h1–h3): מזרן, מנורת עמידה, שמיכה, קורות, תיבת הטלסקופ והטלסקופ, מגשי האוכל, מפת המפרץ, עוגה,
// כיסא הנדנדה של זאב, פנסי המנחת, ארון החשמל, פיגומים ומנוף. הכול מצויר בקוד, מחומרים משותפים (jobs/fx.js mat).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { registerProp } from './props.js';
import { box, cyl, sphere, mat, beam } from '../jobs/fx.js';

const V = (x, y, z) => ({ x, y, z });
const V3S = new THREE.Vector3(0.92, 0.95, 1.2); // פלפל: מאורך מעט (הכדור עצמו מוקטן ב-scale — מכפילים, לא מחליפים)
const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const rod = (a, b, r, m) => { const o = cyl(r, 1, m); beam(o, a, b, r); return o; };
const none = () => {};
// מיזוג: כל הרשתות של קבוצה (לפי חומר) לרשת אחת — חפץ של 20 חלקים = 1–3 קריאות ציור
export function bake(g) {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), by = new Map(), kill = [];
  g.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) { const q = o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(q); kill.push(o); } });
  for (const o of kill) o.removeFromParent();
  for (const [m, list] of by) {
    const mesh = new THREE.Mesh(mergeGeometries(list.map((q) => { const n = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k); return n; })), m);
    mesh.castShadow = true; mesh.userData.baked = true; g.add(mesh);
  }
  return g;
}
export const unbake = (g) => g.traverse((o) => { if (o.userData.baked) o.geometry.dispose(); });
const M = {
  wood: () => mat('#8a5f3c', { r: 0.75, m: 0 }), dark: () => mat('#5b3d27', { r: 0.8, m: 0 }), pine: () => mat('#d2ab72', { r: 0.8, m: 0 }),
  steel: () => mat('#9aa1a8', { r: 0.4, m: 0.7 }), iron: () => mat('#2e3338', { r: 0.55, m: 0.5 }), brass: () => mat('#c9a24a', { r: 0.3, m: 0.85 }),
  cream: () => mat('#efe6d3', { r: 0.95, m: 0 }), blue: () => mat('#4f7aa6', { r: 0.95, m: 0 }), red: () => mat('#a8402f', { r: 0.85, m: 0 }),
  white: () => mat('#f4f1ea', { r: 0.6, m: 0 }), yellow: () => mat('#f0b429', { r: 0.6, m: 0.1 }), rope: () => mat('#b59a6a', { r: 1, m: 0 }),
  warm: () => mat('#ffe2a8', { r: 0.6, m: 0, e: 0xffc766, ei: 1.6 }),
};

// ---------- מזרן: open(0) — מגולגל וקשור בחבל, open(1) — פרוש ---------- (הבסיס ב-y=0, לאורך ציר z)
registerProp('mattress', () => {
  const g = new THREE.Group(), roll = new THREE.Group(), flat = new THREE.Group();
  g.add(roll, flat);
  roll.add(at(cyl(0.24, 0.92, M.cream()), 0, 0.24, 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 4; i++) roll.add(at(cyl(0.243, 0.07, M.blue()), -0.33 + i * 0.22, 0.24, 0, 0, 0, Math.PI / 2));
  for (const x of [-0.22, 0.22]) roll.add(at(cyl(0.252, 0.025, M.rope()), x, 0.24, 0, 0, 0, Math.PI / 2));
  for (const s of [-1, 1]) roll.add(at(cyl(0.13, 0.006, M.blue()), s * 0.462, 0.24, 0, 0, 0, Math.PI / 2));
  flat.add(at(box(0.94, 0.16, 1.88, M.cream()), 0, 0.08, 0));
  for (let i = 0; i < 5; i++) flat.add(at(box(0.05, 0.164, 1.884, M.blue()), -0.36 + i * 0.18, 0.08, 0));
  flat.add(at(box(0.6, 0.12, 0.36, M.white()), 0, 0.22, -0.68));
  bake(roll); bake(flat);
  flat.visible = false;
  return { group: g, size: [0.95, 0.48, 0.48], height: 0.48, open(k) { roll.visible = k < 0.5; flat.visible = k >= 0.5; }, dispose: () => unbake(g) };
});

registerProp('floor_lamp', () => {
  const g = new THREE.Group();
  g.add(at(cyl(0.15, 0.03, M.iron()), 0, 0.015, 0), at(cyl(0.014, 1.35, M.brass()), 0, 0.69, 0));
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 0.26, 14, 1, true), mat('#f3d9a4', { r: 0.9, m: 0, e: 0xffb84d, ei: 0.5, ds: true }));
  g.add(at(shade, 0, 1.42, 0), at(sphere(0.05, M.warm()), 0, 1.4, 0));
  return { group: g, size: [0.4, 1.55, 0.4], height: 1.55, dispose: () => shade.geometry.dispose() };
});

registerProp('blanket', () => {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) g.add(at(box(0.44 - i * 0.012, 0.045, 0.32, i % 2 ? M.blue() : M.red()), 0, 0.025 + i * 0.047, 0));
  return { group: g, size: [0.44, 0.19, 0.32], height: 0.19, dispose: none };
});

registerProp('beam', () => {
  const g = new THREE.Group();
  for (const [x, y] of [[-0.07, 0.05], [0.07, 0.05], [0, 0.15]]) g.add(at(box(2.5, 0.09, 0.11, x ? M.pine() : M.wood()), 0, y, x * 0.9));
  for (const x of [-0.8, 0.8]) g.add(at(box(0.05, 0.21, 0.3, M.rope()), x, 0.1, 0));
  bake(g);
  return { group: g, size: [2.5, 0.22, 0.3], height: 0.22, dispose: () => unbake(g) };
});

// ---------- התיבה הארוכה של סבא, והטלסקופ: open(k) — החצובה נפתחת, הצינור עולה ומתיישר אל המפרץ ----------
registerProp('scope_box', () => {
  const g = new THREE.Group();
  g.add(at(box(1.3, 0.24, 0.3, M.dark()), 0, 0.12, 0), at(box(1.32, 0.05, 0.32, M.wood()), 0, 0.265, 0));
  for (const x of [-0.5, 0, 0.5]) g.add(at(box(0.05, 0.31, 0.33, M.brass()), x, 0.147, 0));
  g.add(at(box(0.16, 0.03, 0.03, M.brass()), 0, 0.17, 0.165));
  g.add(at(box(0.5, 0.012, 0.24, M.cream()), -0.3, 0.292, 0.01, 0, 0.12)); // האבק של ארבעים שנה, ופתק
  bake(g);
  return { group: g, size: [1.3, 0.3, 0.32], height: 0.3, dispose: () => unbake(g) };
});
registerProp('telescope', () => {
  const g = new THREE.Group();
  const legs = [];
  for (let i = 0; i < 3; i++) { const l = cyl(0.022, 1, M.dark()); l.userData.a = (i / 3) * Math.PI * 2 + 0.5; legs.push(l); g.add(l); }
  const head = new THREE.Group(); g.add(head);
  head.add(at(sphere(0.055, M.brass()), 0, 0, 0));
  const tube = new THREE.Group(); head.add(tube);
  const cylZ = (r, len, m, z) => at(cyl(r, len, m), 0, 0, z, Math.PI / 2, 0, 0);
  tube.add(cylZ(0.06, 0.62, M.dark(), -0.2), cylZ(0.05, 0.36, M.brass(), 0.26), cylZ(0.035, 0.16, M.brass(), 0.5));
  tube.add(cylZ(0.068, 0.05, M.brass(), -0.5), cylZ(0.066, 0.04, M.brass(), 0.08), cylZ(0.045, 0.03, M.iron(), 0.59));
  tube.add(cylZ(0.056, 0.01, mat('#9fd0e8', { r: 0.05, m: 0.4 }), -0.526));
  const set = (k) => {
    const s = 0.12 + 0.3 * k, h = 0.35 + 0.82 * k;
    head.position.y = h; tube.position.y = 0.08; tube.rotation.x = (1 - k) * 1.1; tube.scale.setScalar(0.6 + 0.4 * k);
    for (const l of legs) beam(l, V(Math.cos(l.userData.a) * s, 0, Math.sin(l.userData.a) * s), V(0, h, 0), 0.02);
  };
  set(0);
  return { group: g, size: [0.8, 1.35, 0.8], height: 1.3, open: set, dispose: none };
});

// ---------- האוכל של מלכי: מגש אחד, או ערימה של שלושה ----------
function trayInto(g, y, kind) {
  g.add(at(box(0.5, 0.03, 0.34, M.steel()), 0, y + 0.015, 0));
  for (const [w, d, x, z] of [[0.52, 0.02, 0, 0.17], [0.52, 0.02, 0, -0.17], [0.02, 0.34, 0.25, 0], [0.02, 0.34, -0.25, 0]]) g.add(at(box(w, 0.05, d, M.steel()), x, y + 0.03, z));
  const c = (h) => mat(h, { r: 0.8, m: 0 }), rn = (i) => { const q = Math.sin(i * 12.9898 + kind * 78.2) * 43758.5; return q - Math.floor(q); };
  if (kind % 3 === 0) { // פיתות, נשענות אחת על השנייה
    for (let i = 0; i < 8; i++) { const x = -0.175 + (i % 4) * 0.117, z = i < 4 ? -0.075 : 0.075; g.add(at(cyl(0.072, 0.02, c(i % 3 ? '#e8b45e' : '#dba24a')), x, y + 0.064 + (i % 2) * 0.012, z, 0.2, 0, 0.16), at(cyl(0.03, 0.021, c('#b0702e')), x + 0.012, y + 0.067 + (i % 2) * 0.012, z + 0.01, 0.2, 0, 0.16)); }
  } else if (kind % 3 === 1) { // פלפלים ממולאים — האמצעי, החריף
    for (let i = 0; i < 10; i++) { const x = -0.19 + (i % 5) * 0.095, z = i < 5 ? -0.075 : 0.075, s = sphere(0.046, c(i % 3 === 1 ? '#f08a1e' : '#dd3a24')); s.scale.multiply(V3S); g.add(at(s, x, y + 0.062, z), at(cyl(0.028, 0.016, c('#f3e3bd')), x, y + 0.104, z), at(box(0.012, 0.02, 0.012, c('#4f8a34')), x + 0.014, y + 0.116, z)); }
  } else { // סלט קצוץ
    g.add(at(box(0.46, 0.03, 0.3, c('#8fc25a')), 0, y + 0.04, 0));
    for (let i = 0; i < 54; i++) g.add(at(box(0.026, 0.02, 0.026, c(['#e2402e', '#a9d66b', '#f4f1df', '#5fa53c'][i % 4])), -0.21 + rn(i) * 0.42, y + 0.06 + rn(i + 90) * 0.014, -0.13 + rn(i + 40) * 0.26, rn(i) * 0.8, rn(i + 7) * 3, 0));
  }
}
// צלחת עם אוכל וכוס, לכל סועד
registerProp('plate', (o) => {
  const g = new THREE.Group(), c = (h) => mat(h, { r: 0.6, m: 0 });
  g.add(at(cyl(0.125, 0.012, c('#f7f5ee')), 0, 0.006, 0), at(cyl(0.085, 0.006, c('#e7ebee')), 0, 0.014, 0), at(cyl(0.05, 0.02, c('#e9c98d')), -0.03, 0.026, 0.02, 0.1), at(sphere(0.034, c(o.hot ? '#dd3a24' : '#f08a1e')), 0.045, 0.035, -0.02), at(box(0.05, 0.014, 0.04, c('#8fc25a')), 0.01, 0.024, -0.06), at(cyl(0.032, 0.1, c('#cfe6f2')), 0.17, 0.05, -0.1));
  bake(g); return { group: g, size: [0.36, 0.1, 0.26], height: 0.1, dispose: () => unbake(g) };
});
registerProp('tray', (o) => { const g = new THREE.Group(); trayInto(g, 0, o.n || 0); bake(g); return { group: g, size: [0.5, 0.1, 0.34], height: 0.12, dispose: () => unbake(g) }; });
// הדג של יוסף (h2): שלם על קרש עץ, עם לימון ועשבים — רק למי שתפס דג (m12 או לבד)
registerProp('fish_dish', () => {
  const g = new THREE.Group(), c = (h, r = 0.55) => mat(h, { r, m: 0 });
  const body = at(sphere(0.12, c('#c98a4a')), 0, 0.062, 0), belly = at(sphere(0.105, c('#e6bd84')), 0.004, 0.054, 0.012), head = at(sphere(0.05, c('#a96c38')), -0.155, 0.06, 0);
  for (const [m, x, y, z] of [[body, 1.45, 0.34, 0.52], [belly, 1.4, 0.3, 0.5], [head, 1.05, 0.72, 0.95]]) { m.scale.x *= x; m.scale.y *= y; m.scale.z *= z; } // sphere() כבר מוקטן לרדיוס
  g.add(at(box(0.56, 0.024, 0.26, c('#9a6a3c', 0.8)), 0, 0.012, 0), at(box(0.09, 0.024, 0.07, c('#8a5c32', 0.8)), 0.32, 0.012, 0), body, belly, head);
  for (const [z, y] of [[-0.035, -0.5], [0.035, 0.5]]) g.add(at(box(0.1, 0.012, 0.045, c('#b87a3e')), 0.2, 0.06, z, 0, y));
  g.add(at(sphere(0.009, c('#1d1a16')), -0.172, 0.083, 0.03));
  for (let i = 0; i < 4; i++) g.add(at(box(0.008, 0.008, 0.1, c('#8f5a2a')), -0.07 + i * 0.06, 0.101 - Math.abs(i - 1.5) * 0.004, 0, 0, 0.35)); // חריצים
  for (let i = 0; i < 3; i++) g.add(at(cyl(0.034, 0.01, c('#f3d24a')), -0.1 + i * 0.1, 0.03, 0.1, 0.12), at(cyl(0.025, 0.012, c('#faeea0')), -0.1 + i * 0.1, 0.031, 0.1, 0.12));
  for (let i = 0; i < 9; i++) g.add(at(box(0.04, 0.012, 0.016, c(i % 2 ? '#5f9a3c' : '#7fb84e')), -0.2 + i * 0.05, 0.03, -0.1 + (i % 3) * 0.012, 0, i * 1.3));
  bake(g); return { group: g, size: [0.62, 0.12, 0.26], height: 0.12, dispose: () => unbake(g) };
});
registerProp('trays', (o) => {
  const g = new THREE.Group(), rows = [];
  for (let i = 0; i < 3; i++) { const q = new THREE.Group(); trayInto(q, i * 0.125, 2 - i); bake(q); q.visible = i < (o.count3 ?? 3); rows.push(q); g.add(q); }
  return { group: g, size: [0.5, 0.36, 0.34], height: 0.38, left(n) { rows.forEach((q, i) => { q.visible = i < n; }); }, dispose: () => unbake(g) };
});

registerProp('cake', () => {
  const g = new THREE.Group();
  g.add(at(cyl(0.17, 0.015, M.white()), 0, 0.01, 0), at(cyl(0.13, 0.09, mat('#e8a23c', { r: 0.8, m: 0 })), 0, 0.06, 0), at(cyl(0.132, 0.02, mat('#fff3d8', { r: 0.7, m: 0 })), 0, 0.11, 0));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(at(cyl(0.028, 0.012, mat('#f58a1f', { r: 0.6, m: 0 })), Math.cos(a) * 0.085, 0.126, Math.sin(a) * 0.085)); }
  bake(g);
  return { group: g, size: [0.34, 0.14, 0.34], height: 0.14, dispose: () => unbake(g) };
});

// ---------- מפת המפרץ (שוכבת על השולחן; הקורא מסתכל מכיוון ‎+z) ----------
registerProp('bay_map', () => {
  const c = document.createElement('canvas'); c.width = 768; c.height = 576;
  const q = c.getContext('2d');
  q.fillStyle = '#e9dcb9'; q.fillRect(0, 0, 768, 576);
  q.fillStyle = '#b9d2d3'; q.beginPath(); q.moveTo(0, 0); q.lineTo(560, 0); q.bezierCurveTo(500, 130, 640, 220, 560, 330); q.bezierCurveTo(500, 420, 620, 480, 590, 576); q.lineTo(0, 576); q.fill();
  q.strokeStyle = '#6b5a3a'; q.lineWidth = 3; q.stroke();
  q.fillStyle = '#d9c391'; q.beginPath(); q.ellipse(150, 250, 74, 96, 0.3, 0, 7); q.fill(); q.stroke();
  q.strokeStyle = '#4d7f8a'; q.lineWidth = 5; q.lineCap = 'round';
  for (const [x, y, a] of [[320, 150, 0.2], [360, 210, 0.35], [300, 330, 1.35], [350, 390, 1.5], [420, 120, 0.1], [250, 430, 1.2]]) { q.save(); q.translate(x, y); q.rotate(a); q.beginPath(); q.moveTo(-34, 0); q.quadraticCurveTo(0, -16, 34, 0); q.lineTo(22, -10); q.moveTo(34, 0); q.lineTo(22, 10); q.stroke(); q.restore(); }
  q.strokeStyle = '#a8311f'; q.lineWidth = 9; q.beginPath(); q.moveTo(268, 478); q.lineTo(312, 522); q.moveTo(312, 478); q.lineTo(268, 522); q.stroke();
  q.lineWidth = 4; q.setLineDash([12, 10]); q.beginPath(); q.moveTo(560, 90); q.quadraticCurveTo(470, 330, 312, 490); q.stroke(); q.setLineDash([]);
  q.fillStyle = '#4a3b22'; q.textAlign = 'center'; q.direction = 'rtl';
  q.font = '700 40px Arial'; q.fillText('המפרץ', 410, 290); q.font = '700 30px Arial'; q.fillText('האי', 150, 256); q.fillText('"הנשר"', 200, 545); q.fillText('המרינה', 660, 96);
  q.strokeStyle = '#4a3b22'; q.lineWidth = 6; q.strokeRect(10, 10, 748, 556);
  for (const x of [256, 512]) { q.fillStyle = 'rgba(80,60,30,.13)'; q.fillRect(x - 3, 0, 6, 576); } q.fillRect(0, 285, 768, 6);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.72), m);
  p.rotation.x = -Math.PI / 2; p.position.y = 0.006;
  const g = new THREE.Group(); g.add(p);
  // משקולות בפינות: מצפן פליז, ספל, אבן
  g.add(at(cyl(0.045, 0.03, M.brass()), -0.42, 0.022, -0.3), at(cyl(0.035, 0.07, M.white()), 0.42, 0.04, -0.3), at(box(0.07, 0.04, 0.06, mat('#8d8a80', { r: 1, m: 0 })), 0.42, 0.025, 0.3));
  return { group: g, size: [0.96, 0.08, 0.72], height: 0.08, dispose() { tex.dispose(); m.dispose(); p.geometry.dispose(); } };
});

// ---------- כיסא הנדנדה של זאב (המושב בגובה 0.45, פונה אל ‎-z) עם שמיכה מקופלת; rock(k) — מתנדנד ----------
registerProp('rocker', () => {
  const g = new THREE.Group(), r = new THREE.Group(); g.add(r);
  const w = M.wood(), d = M.dark();
  for (const s of [-0.27, 0.27]) {
    let prev = null;
    for (let i = 0; i <= 8; i++) { const a = -0.62 + (i / 8) * 1.24, p = V(s, 0.9 - Math.cos(a) * 0.87, Math.sin(a) * 0.87); if (prev) r.add(rod(prev, p, 0.02, d)); prev = p; }
    r.add(rod(V(s, 0.08, -0.24), V(s, 0.66, -0.25), 0.02, w), rod(V(s, 0.06, 0.22), V(s, 1.16, 0.36), 0.022, w), at(box(0.06, 0.03, 0.54, w), s, 0.67, 0));
  }
  r.add(at(box(0.52, 0.04, 0.5, w), 0, 0.42, 0), rod(V(-0.27, 1.15, 0.36), V(0.27, 1.15, 0.36), 0.03, w), rod(V(-0.27, 0.56, 0.28), V(0.27, 0.56, 0.28), 0.018, w));
  for (let i = 0; i < 6; i++) { const x = -0.2 + i * 0.08; r.add(rod(V(x, 0.56, 0.28), V(x, 1.15, 0.36), 0.011, w)); }
  r.add(at(box(0.46, 0.05, 0.44, M.red()), 0, 0.46, 0));
  bake(r);
  const bl = new THREE.Group(); r.add(bl);
  for (let i = 0; i < 3; i++) bl.add(at(box(0.4, 0.04, 0.3, i % 2 ? M.cream() : M.blue()), 0, 0.51 + i * 0.042, 0));
  return { group: g, size: [0.6, 1.2, 0.85], height: 1.2, blanket: bl, rock(a) { r.rotation.x = a; }, dispose: () => unbake(g) };
});

// פנס המנחת: תיבה צהובה עם עדשה; on(k) — נדלק
registerProp('lantern', () => {
  const g = new THREE.Group();
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.1, 14), new THREE.MeshStandardMaterial({ color: 0xd8e6ea, emissive: 0xffe9b0, emissiveIntensity: 0, roughness: 0.2 }));
  g.add(at(box(0.32, 0.2, 0.32, M.yellow()), 0, 0.12, 0), at(box(0.36, 0.04, 0.36, M.iron()), 0, 0.02, 0), at(lens, 0, 0.27, 0));
  g.add(rod(V(-0.15, 0.22, 0), V(-0.15, 0.4, 0), 0.012, M.iron()), rod(V(0.15, 0.22, 0), V(0.15, 0.4, 0), 0.012, M.iron()), rod(V(-0.15, 0.4, 0), V(0.15, 0.4, 0), 0.016, M.iron()));
  return { group: g, size: [0.36, 0.4, 0.36], height: 0.42, on(k) { lens.material.emissiveIntensity = 3 * k; }, dispose() { lens.geometry.dispose(); lens.material.dispose(); } };
});
registerProp('lantern_crate', () => {
  const g = new THREE.Group();
  g.add(at(box(1.0, 0.08, 0.8, M.wood()), 0, 0.04, 0));
  for (const [w, d, x, z] of [[1, 0.05, 0, 0.4], [1, 0.05, 0, -0.4], [0.05, 0.8, 0.5, 0], [0.05, 0.8, -0.5, 0]]) g.add(at(box(w, 0.3, d, M.pine()), x, 0.2, z));
  return { group: g, size: [1.05, 0.36, 0.85], height: 0.36, dispose: none };
});

// ---------- ארון החשמל ליד הדלת: open(k) — הדלת הקטנה נפתחת, הנתיך השרוף יוצא והחדש נכנס, והנורית מתחלפת לירוק ----------
registerProp('fuse_box', () => {
  const g = new THREE.Group();
  g.add(at(box(0.42, 0.56, 0.12, mat('#7d858c', { r: 0.5, m: 0.4 })), 0, 0.28, -0.06), at(box(0.36, 0.5, 0.02, M.iron()), 0, 0.28, 0.005));
  const door = new THREE.Group(); door.position.set(-0.2, 0.28, 0.02); g.add(door);
  door.add(at(box(0.4, 0.54, 0.02, mat('#8f979e', { r: 0.5, m: 0.4 })), 0.2, 0, 0), at(box(0.12, 0.12, 0.004, M.yellow()), 0.2, 0.1, 0.012));
  const old = at(cyl(0.022, 0.12, mat('#3a2a20', { r: 0.9, m: 0 })), 0, 0.33, 0.04), fresh = at(cyl(0.022, 0.12, M.white()), 0, 0.33, 0.04);
  for (let i = 0; i < 3; i++) g.add(at(cyl(0.02, 0.1, M.white()), -0.1 + i * 0.1, 0.16, 0.035));
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3a22 }));
  g.add(old, fresh, at(led, 0.12, 0.46, 0.025));
  fresh.visible = false;
  return {
    group: g, size: [0.42, 0.56, 0.14], height: 0.56,
    open(k) {
      door.rotation.y = -2.1 * Math.min(1, k / 0.25);
      old.visible = k < 0.55; old.position.z = 0.04 + Math.max(0, k - 0.3) * 0.7; old.position.y = 0.33 - Math.max(0, k - 0.42) * 2;
      fresh.visible = k >= 0.62; fresh.position.z = 0.04 + Math.max(0, 0.85 - k) * 0.6;
      led.material.color.setHex(k >= 0.95 ? 0x4dff6a : 0xff3a22);
    },
    dispose() { led.geometry.dispose(); led.material.dispose(); },
  };
});

registerProp('hammer', () => { const g = new THREE.Group(); g.add(at(cyl(0.013, 0.3, M.wood()), 0, 0.1, 0), at(box(0.13, 0.045, 0.045, M.iron()), 0, 0.25, 0)); return { group: g, size: [0.13, 0.3, 0.05], height: 0.3, dispose: none }; });

// ---------- אתר הבנייה: פיגום לאורך חזית, ומנוף עם קורה תלויה ----------
// פיגום: w לאורך x, גובה h, משטחים כל 2 מ' — מוזג לשני mesh-ים (מתכת, קרשים)
export function scaffold(w, h, lift = 2) {
  const g = new THREE.Group();
  const I = (m, list) => { for (const q of list) g.add(at(box(q[0], q[1], q[2], m), q[3], q[4], q[5], 0, 0, q[6] || 0)); };
  const steel = [], wood = [], n = Math.max(2, Math.round(w / 2.2));
  for (let i = 0; i <= n; i++) for (const z of [-0.5, 0.5]) steel.push([0.06, h + 1, 0.06, -w / 2 + (i * w) / n, (h + 1) / 2, z]);
  for (let y = lift; y <= h + 0.01; y += lift) {
    for (const z of [-0.33, 0, 0.33]) wood.push([w + 0.2, 0.05, 0.31, 0, y, z]);
    steel.push([w, 0.05, 0.05, 0, y + 0.95, 0.5], [w, 0.05, 0.05, 0, y + 0.5, 0.5]);
    for (let i = 0; i < n; i++) { const L = Math.hypot(w / n, lift); steel.push([L, 0.04, 0.04, -w / 2 + ((i + 0.5) * w) / n, y - lift / 2, 0.52, (i % 2 ? 1 : -1) * Math.atan2(lift, w / n)]); }
  }
  I(mat('#b9bfc4', { r: 0.6, m: 0.1 }), steel); I(M.pine(), wood);
  bake(g); g.userData.dispose = () => unbake(g);
  return g;
}
export function crane(H = 17) {
  const g = new THREE.Group(), y = M.yellow(), jib = new THREE.Group();
  for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) g.add(at(box(0.12, H, 0.12, y), x, H / 2, z));
  for (let k = 0; k < H / 1.4; k++) for (const s of [-0.5, 0.5]) { g.add(at(box(1.7, 0.07, 0.07, y), 0, 0.7 + k * 1.4, s, 0, 0, (k % 2 ? 1 : -1) * 0.95)); g.add(at(box(0.07, 0.07, 1.7, y), s, 0.7 + k * 1.4, 0, (k % 2 ? 1 : -1) * 0.95)); }
  g.add(at(box(2.2, 0.5, 2.2, mat('#8d8a83', { r: 1, m: 0 })), 0, 0.25, 0));
  jib.position.y = H; g.add(jib);
  jib.add(at(box(1.1, 1.3, 1.1, y), 0, 0.5, 0), at(box(0.9, 0.8, 0.1, mat('#6f9fb8', { r: 0.15, m: 0.3 })), 0, 0.6, 0.55), at(box(15, 0.16, 0.16, y), 6.6, 1.2, 0.3), at(box(15, 0.16, 0.16, y), 6.6, 1.2, -0.3), at(box(15, 0.12, 0.12, y), 6.6, 2.0, 0));
  for (let k = 0; k < 13; k++) jib.add(at(box(1.35, 0.06, 0.06, y), 0.1 + k * 1.1, 1.6, 0, 0, 0, (k % 2 ? 1 : -1) * 0.65));
  jib.add(at(box(5, 0.2, 0.8, y), -3, 1.2, 0), at(box(1.4, 1.3, 1.1, mat('#6d6a64', { r: 1, m: 0 })), -5, 0.7, 0), at(box(0.12, 2.6, 0.12, y), 0, 2.2, 0));
  jib.add(rod(V(0, 3.5, 0), V(12, 2, 0), 0.03, M.iron()), rod(V(0, 3.5, 0), V(-5, 1.3, 0), 0.03, M.iron()));
  { const j = new THREE.Group(); for (const c of [...jib.children]) j.add(c); bake(j); jib.add(j); jib.removeFromParent(); bake(g); g.add(jib); }
  const cable = cyl(0.02, 1, M.iron()), load = new THREE.Group();
  jib.add(cable, load);
  for (const z of [-0.18, 0, 0.18]) load.add(at(box(3.4, 0.14, 0.14, M.pine()), 0, 0, z));
  load.add(rod(V(-1.2, 0.05, 0), V(0, 1, 0), 0.015, M.iron()), rod(V(1.2, 0.05, 0), V(0, 1, 0), 0.015, M.iron()));
  bake(load);
  return { group: g, jib, dispose: () => unbake(g), set(ang, r, drop) { jib.rotation.y = ang; load.position.set(r, 1.2 - drop, 0); load.rotation.y = -ang; beam(cable, V(r, 1.1, 0), V(r, 2.2 - drop, 0), 0.018); }, H };
}
