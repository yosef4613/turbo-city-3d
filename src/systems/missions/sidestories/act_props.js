// חפצים של סיפורי הצד (הכול מצויר בקוד). כל חפץ: { group, size, height, open?(k), reveal?(k), dispose } — החזית ‎+Z, הבסיס ב-y=0.
// סיפור עם חפצים משלו: קובץ act_<שם>.js שקורא ל-registerProps.
import * as THREE from 'three';
import { registerProps, canvasTex, text, plane } from '../actions/props.js';
import { mat, box, cyl, sphere } from '../jobs/fx.js';

const own = (g) => () => g.traverse((x) => { for (const d of x.userData.own || []) d.dispose(); });
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

// לוחית / שלט קטן: lines — עד 4 שורות. o.brass — פליז חרוט; o.post — על עמוד
export function plaque(o) {
  const w = o.w || 0.5, h = o.h || 0.32, g = new THREE.Group(), L = o.lines || [o.text || ''], y0 = o.post ? o.postH || 1.05 : 0;
  const tex = canvasTex(512, Math.round(512 * (h / w)), (q, W, H) => {
    if (o.brass) { const gr = q.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#d9b865'); gr.addColorStop(0.5, '#f0d891'); gr.addColorStop(1, '#b98f3c'); q.fillStyle = gr; } else q.fillStyle = o.bg || '#f4efe2';
    q.fillRect(0, 0, W, H);
    q.strokeStyle = o.fg || (o.brass ? '#5a4212' : '#33424f'); q.lineWidth = 6; q.strokeRect(12, 12, W - 24, H - 24);
    const n = L.length, big = Math.min(H / (n + 0.6), W / Math.max(6, ...L.map((x) => x.length * 0.62)));
    L.forEach((t, i) => text(q, t, W / 2, (H * (i + 0.75)) / (n + 0.5), Math.round(big * (i ? 0.72 : 0.92)), o.fg || (o.brass ? '#3f2d08' : '#22303b'), i ? 600 : 900));
  });
  const back = box(w + 0.03, h + 0.03, 0.03, mat(o.brass ? '#7d5f24' : '#5c4a36', { r: 0.6, m: o.brass ? 0.5 : 0 })); g.add(at(back, 0, y0 + h / 2, 0));
  const f = plane(w, h, tex, { r: o.brass ? 0.35 : 0.8, m: o.brass ? 0.35 : 0, e: o.e ?? 0.12 }); g.add(at(f, 0, y0 + h / 2, 0.018));
  if (o.post) for (const x of w > 0.9 ? [-w * 0.38, w * 0.38] : [0]) g.add(at(cyl(0.03, y0 + 0.05, mat('#4c5258', { m: 0.6, r: 0.4 })), x, y0 / 2, -0.03));
  return { group: g, size: [w, h, 0.05], height: y0 + h, flat: true, dispose: own(g) };
}

registerProps({
  plaque,
  // מעטפה עם כיתוב (stand: עומדת ונשענת)
  envelope: (o) => {
    const g = new THREE.Group(), w = 0.26, h = 0.17;
    const tex = canvasTex(384, 252, (q, W, H) => {
      q.fillStyle = '#ead9b0'; q.fillRect(0, 0, W, H); q.strokeStyle = 'rgba(110,80,40,0.5)'; q.lineWidth = 3; q.strokeRect(4, 4, W - 8, H - 8);
      q.beginPath(); q.moveTo(6, 6); q.lineTo(W / 2, H * 0.44); q.lineTo(W - 6, 6); q.stroke();
      (o.lines || [o.label || '']).forEach((t, i) => text(q, t, W / 2, H * (0.62 + i * 0.2), 34, '#3b2a18', 700));
    });
    const p = plane(w, h, tex, { ds: true, r: 0.9, e: o.stand ? 0.15 : 0 }); if (o.stand) { p.rotation.x = -0.18; g.add(at(p, 0, h / 2, 0)); } else { p.rotation.x = -Math.PI / 2; g.add(at(p, 0, 0.008, 0)); } // stand — נשענת על משהו
    return { group: g, size: [w, 0.02, h], height: 0.02, flat: true, dispose: own(g) };
  },
  // קסדת כבאי ישנה
  helmet: (o) => {
    const g = new THREE.Group(), c = mat(o.color || '#a3261d', { r: 0.42, m: 0.15 }), br = mat('#c9a24a', { m: 0.6, r: 0.35 });
    const dome = sphere(0.15, c); dome.scale.set(0.27, 0.27, 0.33); g.add(at(dome, 0, 0.1, 0));
    const brim = cyl(0.19, 0.018, c); brim.scale.z = 0.47; g.add(at(brim, 0, 0.065, -0.025));
    const ridge = box(0.025, 0.05, 0.3, br); g.add(at(ridge, 0, 0.235, 0));
    const tex = canvasTex(128, 144, (q, W, H) => { q.fillStyle = '#c9a24a'; q.beginPath(); q.moveTo(8, 8); q.lineTo(W - 8, 8); q.lineTo(W - 14, H * 0.66); q.lineTo(W / 2, H - 6); q.lineTo(14, H * 0.66); q.closePath(); q.fill(); text(q, o.num || '9', W / 2, H * 0.44, 84, '#4b1410', 900, 'ltr'); });
    const sh = plane(0.11, 0.125, tex, { transparent: true, m: 0.3, r: 0.4 }); sh.rotation.x = -0.25; g.add(at(sh, 0, 0.17, 0.165));
    return { group: g, size: [0.38, 0.27, 0.46], height: 0.27, dispose: own(g) };
  },
  // ארונית פח ישנה עם דלת; open — הדלת נפתחת ורואים את המדף
  locker: (o) => {
    const g = new THREE.Group(), W = 0.62, H = 1.92, D = 0.46, c = mat(o.color || '#8d2f27', { r: 0.6, m: 0.25 }), dk = mat('#3a1613', { r: 0.8 }), st = mat('#b9bec2', { m: 0.7, r: 0.35 });
    g.add(at(box(W, H, 0.02, dk), 0, H / 2, -D + 0.01)); for (const s of [-1, 1]) g.add(at(box(0.02, H, D, c), (s * W) / 2, H / 2, -D / 2));
    for (const y of [0.02, 1.18, H - 0.01]) g.add(at(box(W, 0.025, D - 0.02, c), 0, y, -D / 2));
    const leaf = new THREE.Group(); leaf.position.set(-W / 2, 0, 0); g.add(leaf);
    leaf.add(at(box(W - 0.02, H - 0.04, 0.025, c), W / 2, H / 2, 0.012));
    for (let i = 0; i < 4; i++) leaf.add(at(box(0.3, 0.012, 0.01, dk), W / 2, H - 0.2 - i * 0.05, 0.028));
    leaf.add(at(box(0.03, 0.12, 0.03, st), W - 0.09, 1.0, 0.035)); leaf.add(at(cyl(0.018, 0.02, st), W - 0.09, 0.88, 0.03));
    const tex = canvasTex(256, 128, (q, w, h) => { q.fillStyle = '#e9e2cf'; q.fillRect(0, 0, w, h); text(q, o.num || '9', w * 0.8, h / 2, 88, '#8d2f27', 900, 'ltr'); if (o.label) text(q, o.label, w * 0.36, h / 2, 40, '#2b2b2b', 700); });
    leaf.add(at(plane(0.3, 0.15, tex, { r: 0.8 }), W / 2, 1.42, 0.027));
    return { group: g, size: [W, H, D], height: H, reach: 0.75, hand: 1.0, inside: { x: 0, y: 1.2, z: -D / 2 }, open(k) { leaf.rotation.y = -k * 1.9; }, dispose: own(g) };
  },
  // דלי פח (מים / חול)
  bucket: (o) => {
    const g = new THREE.Group(), c = mat(o.color || '#b3261e', { r: 0.5, m: 0.3 });
    g.add(at(cyl(0.15, 0.26, c), 0, 0.13, 0)); g.add(at(cyl(0.135, 0.01, mat(o.fill || '#4f93b8', { r: 0.1, m: 0.1 })), 0, 0.262, 0));
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.007, 5, 14, Math.PI), mat('#8b9094', { m: 0.7, r: 0.4 })); h.userData.own = [h.geometry]; g.add(at(h, 0, 0.25, 0));
    return { group: g, size: [0.32, 0.42, 0.32], height: 0.42, dispose: own(g) };
  },
});
