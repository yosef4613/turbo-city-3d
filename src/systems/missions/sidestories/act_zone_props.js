// חפצים וסימנים של סיפורי האזורים (data/story/side/z_*.json) — מבוססים על סיפורי הזירה של המשחק הקודם.
// כל חפץ: רשת אחת בצבעי קודקוד (forge), ועוד לוח מצויר אחד אם יש כיתוב. סימנים חיים (code): z_lamp (פנס הסמטה), z_kite (עפיפון באוויר), z_flag (דגל ראש הגשר).
import * as THREE from 'three';
import { registerProp, canvasTex, plane, text, makeProp } from '../actions/props.js';
import { addFx, removeFx } from '../jobs/fx.js';
import { registerMark } from './world.js';
import { forge } from './props_b.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wrap = (mesh, size, extra = {}) => {
  const group = new THREE.Group();
  if (mesh) group.add(mesh);
  return { group, size, height: size[1], ...extra, dispose() { group.traverse((m) => { if (m.userData.geo) m.userData.geo.dispose(); for (const x of m.userData.own || []) x.dispose && x.dispose(); }); } };
};
const board = (w, h, px, draw, o) => plane(w, h, canvasTex(px, Math.round((px * h) / w), draw), { ds: true, r: 0.8, ...(o || {}) });
const put = (o, x, y, z) => { o.position.set(x, y, z); return o; };

// ---------- הפנס של סמטת הרימון ----------
// lit — דולק · hood — כובע פח שמכוון את האור למטה
registerProp('alley_lamp', (o = {}) => {
  const c = '#2b3138', f = forge().cyl(0.05, 3.0, 0, 1.5, 0, c).cyl(0.13, 0.18, 0, 0.09, 0, c).bar([0, 2.95, 0], [0, 3.15, 0.42], 0.03, c).cyl(0.03, 0.12, 0, 3.08, 0.42, c).torus(0.12, 0.018, 0, 2.6, 0.06, c);
  if (o.hood) f.cyl(0.34, 0.2, 0, 3.08, 0.42, '#8d6b2f', { r2: 0.06, seg: 14 });
  const p = wrap(f.mesh(), [0.5, 3.2, 0.8]);
  const m = new THREE.MeshStandardMaterial({ color: '#fff2c8', emissive: '#ffcf6a', emissiveIntensity: 0, roughness: 0.4 }), g = new THREE.SphereGeometry(0.11, 12, 8), b = put(new THREE.Mesh(g, m), 0, 2.93, 0.42);
  b.userData.own = [g, m]; p.group.add(b);
  // כתם אור על הרצפה (בלי אור חי)
  const pm = new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (q, w) => { const r = q.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,214,130,.75)'); r.addColorStop(1, 'rgba(255,214,130,0)'); q.fillStyle = r; q.fillRect(0, 0, w, w); }), transparent: true, depthWrite: false }), pg = new THREE.PlaneGeometry(o.hood ? 4 : 6.5, o.hood ? 4 : 6.5);
  const pool = put(new THREE.Mesh(pg, pm), 0, 0.05, 0.5); pool.rotation.x = -Math.PI / 2; pool.userData.own = [pg, pm, pm.map]; pool.renderOrder = 2; p.group.add(pool);
  p.light = (on) => { m.emissiveIntensity = on ? 2.4 : 0; m.color.set(on ? '#fff2c8' : '#6d6a60'); pool.visible = !!on; };
  p.light(o.lit !== false); p.group.traverse((q) => { q.userData.thin = true; }); // עמוד של 5 ס"מ: הצל שלו לא נראה, ועולה שתי קריאות
  return p;
});
registerProp('lamp_telescope', () => {
  const f = forge(); for (const a of [0, 2.1, 4.2]) f.bar([0, 0.75, 0], [Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36], 0.018, '#7a5535');
  f.bar([0, 0.68, -0.32], [0, 1.18, 0.36], 0.055, '#2f4f6b').bar([0, 1.18, 0.36], [0, 1.25, 0.46], 0.07, '#c8a24a').bar([0, 0.62, -0.4], [0, 0.68, -0.32], 0.03, '#1b1c1e');
  return wrap(f.mesh(), [0.7, 1.3, 0.9]);
});
// פנס אחד לכל הסיפור: דולק / כבוי לפי מה שקרה ולפי ההחלטה. 'timer' — נח בין 21:00 ל-22:00
registerMark('z_lamp', {
  on(E, w, pt) {
    const k = E.flag('ss_z_lamp.fixed') ? E.flag('ss_z_lamp.choice') : null, p = makeProp('alley_lamp', { hood: k === 'hood' });
    p.group.position.set(pt.x, pt.y, pt.z); p.group.rotation.y = -pt.h + Math.PI; E.api('render').add(p.group);
    return { p, k };
  },
  tick(E, w, h) {
    const fixed = E.flag('ss_z_lamp.fixed'), k = fixed ? E.flag('ss_z_lamp.choice') : null;
    if (k !== h.k) { h.k = k; if (k === 'hood') { const o = h.p, n = makeProp('alley_lamp', { hood: true }); n.group.position.copy(o.group.position); n.group.rotation.copy(o.group.rotation); E.api('render').remove(o.group); o.dispose(); E.api('render').add(n.group); h.p = n; } }
    const t = E.tod(), seen = E.flag('ss_z_lamp.seen'), dark = t >= 18 || t < 6, on = dark && (fixed ? (k === 'hood' || (seen && !(t >= 21 && t < 22))) : !!E.flag('ss_z_lamp.lit'));
    if (on !== h.on) { h.on = on; h.p.light(on); }
  },
  off(E, w, h) { if (h.p) { E.api('render').remove(h.p.group); h.p.dispose(); } },
});

// מה שרואים בטלסקופ: עיגול שחור עם שבתאי והטבעת (תקריב, ss_page)
registerProp('saturn_view', () => {
  const p = makeProp('lamp_telescope'), t = board(1.5, 0.95, 1024, (g, w, h) => {
    g.fillStyle = '#04060b'; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.arc(w / 2, h / 2, h * 0.36, 0, TAU); g.clip(); g.fillStyle = '#0b1226'; g.fillRect(0, 0, w, h);
    let s = 7; for (let i = 0; i < 90; i++) { s = (s * 7919 + 13) % 99991; g.fillStyle = `rgba(255,255,255,${0.25 + (s % 7) / 12})`; g.fillRect(w * 0.27 + (s % 471), (s * 31) % h, 1.5 + (s % 3), 1.5 + (s % 3)); }
    g.translate(w / 2, h / 2); g.rotate(-0.32); const R = h * 0.1, ring = (a, b) => { for (const [k, c, q] of [[2.25, '#cdb27c', 9], [1.95, '#efd9a6', 13], [1.6, '#a98e5d', 7]]) { g.strokeStyle = c; g.lineWidth = q; g.beginPath(); g.ellipse(0, 0, R * k, R * k * 0.34, 0, a, b); g.stroke(); } };
    ring(Math.PI, TAU); const l = g.createLinearGradient(0, -R, 0, R); for (const [k, c] of [[0, '#e9cf98'], [0.3, '#f6e3b4'], [0.48, '#d9b877'], [0.62, '#f1d79f'], [1, '#b9935a']]) l.addColorStop(k, c); g.fillStyle = l; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); ring(0, Math.PI); g.restore();
    g.strokeStyle = '#1b2233'; g.lineWidth = 10; g.beginPath(); g.arc(w / 2, h / 2, h * 0.365, 0, TAU); g.stroke();
  }, { e: 0.9 });
  p.group.add(put(t, 0, 1.45, 0.3)); p.focus = { x: 0, y: 1.45, z: 0.3 }; return p;
});

registerProp('ladder', () => { const f = forge(); for (const x of [-0.24, 0.24]) f.bar([x, 0, 0.42], [x * 0.75, 1.75, 0.02], 0.026, '#c98a3a').bar([x, 0, -0.42], [x * 0.75, 1.75, -0.02], 0.022, '#a8702c'); for (let i = 1; i < 6; i++) f.box(0.44 - i * 0.02, 0.035, 0.09, 0, i * 0.3, 0.42 - i * 0.07, '#e0a652'); return wrap(f.mesh(), [0.6, 1.8, 0.9]); });
registerProp('bulb', () => wrap(forge().torus(0.001, 0.06, 0, 0.12, 0, '#fff6d8', { seg: 12, t2: 9 }).cyl(0.03, 0.06, 0, 0.04, 0, '#9aa0a6').mesh(), [0.12, 0.18, 0.12]));
registerProp('sit_box', () => wrap(forge().box(0.62, 0.46, 0.5, 0, 0.23, 0, '#9a7446').box(0.64, 0.05, 0.52, 0, 0.44, 0, '#7a5834').mesh(), [0.62, 0.46, 0.5]));
registerProp('mop', () => { const f = forge().bar([0, 0.08, 0], [0.12, 1.45, 0], 0.016, '#d8b13c').box(0.36, 0.05, 0.1, 0, 0.05, 0, '#4a8a7a'); for (let i = 0; i < 9; i++) f.box(0.03, 0.09, 0.14, -0.16 + i * 0.04, 0.045, 0, i % 2 ? '#e9e4d6' : '#d8d2c0'); return wrap(f.mesh(), [0.4, 1.5, 0.16]); });

// ---------- החבילה של השכן ----------
// גדר עץ נמוכה סביב הדשא, ושער פתוח בצד הרחוב (‎+Z). [רוחב, עומק]
registerProp('yard_fence', (o = {}) => {
  const [W, D0] = o.size || [8.6, 8], f = forge(), c = '#f4efe2', run = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.26), al = Math.abs(x1 - x0) > 0.1; for (let i = 0; i <= n; i++) { const k = i / n, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k; f.box(al ? 0.11 : 0.03, 0.82, al ? 0.03 : 0.11, x, 0.43, z, c); } for (const y of [0.26, 0.64]) f.box(al ? L : 0.04, 0.07, al ? 0.04 : L, (x0 + x1) / 2, y, (z0 + z1) / 2, '#d9d0bc'); };
  const a = W / 2, b = D0 / 2, G = 0.8; run(-a, b, -G, b); run(G, b, a, b); run(-a, -b, a, -b); run(-a, -b, -a, b); run(a, -b, a, b); for (const x of [-G, G]) f.box(0.14, 1.15, 0.14, x, 0.575, b, '#3b857f').box(0.2, 0.06, 0.2, x, 1.18, b, '#2f6f6a');
  run(G + 0.02, b + 0.05, G + 0.02, b + 1.35); return wrap(f.mesh(), [W, 1.2, D0]);
});
// קרטון ארוך ושטוח: מדבקת משלוח "לכבוד השכן"
registerProp('flat_box', () => {
  const p = wrap(forge().box(1.2, 0.3, 0.6, 0, 0.15, 0, '#b98a58').box(1.21, 0.31, 0.07, 0, 0.15, 0, '#d9c39a').mesh(), [1.2, 0.3, 0.6], { heavy: true, focus: { x: 0, y: 0.3, z: 0 } });
  const lab = () => board(0.62, 0.24, 512, (g, w, h) => { g.fillStyle = '#fbf8ee'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1d2b45'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); text(g, 'לכבוד השכן', w / 2, h * 0.36, h * 0.34, '#1d2b45', 900); text(g, 'שולחן גן · שמונה סועדים', w / 2, h * 0.74, h * 0.17, '#8a3a1e', 700); }, { e: 0.1 });
  const a = put(lab(), 0, 0.306, 0.02); a.rotation.x = -Math.PI / 2; p.group.add(a, put(lab(), 0, 0.15, 0.302)); return p;
});
// שולחן לשמונה עם מפה, כוסות וקנקן; open(k) — נבנה: רגליים, לוח, ואז מה שעליו
registerProp('garden_table', (o = {}) => {
  const p = wrap(null, [2.6, 1.0, 1.9]), wood = '#9a6b3f';
  const legs = forge(); for (const x of [-1.0, 1.0]) for (const z of [-0.38, 0.38]) legs.box(0.08, 0.72, 0.08, x, 0.36, z, '#6b4a2a');
  const top = forge().box(2.4, 0.06, 1.0, 0, 0.75, 0, wood); for (const z of [-0.33, 0, 0.33]) top.box(2.4, 0.004, 0.012, 0, 0.782, z, '#6b4a2a');
  const rest = forge(); for (const z of [-0.8, 0.8]) { rest.box(2.2, 0.05, 0.3, 0, 0.45, z, wood); for (const x of [-0.95, 0.95]) rest.box(0.07, 0.43, 0.26, x, 0.215, z, '#6b4a2a'); }
  rest.box(0.7, 0.008, 1.02, 0, 0.785, 0, '#c4452a').cyl(0.09, 0.2, 0.05, 0.89, 0, '#d8dde0', { r2: 0.06 }).torus(0.055, 0.01, 0.16, 0.9, 0, '#d8dde0').cyl(0.16, 0.03, -0.55, 0.8, 0.1, '#f4efe2').box(0.2, 0.07, 0.14, -0.55, 0.85, 0.1, '#b8763a');
  for (const [x, z] of [[-0.8, -0.3], [-0.2, -0.32], [0.5, -0.3], [0.85, 0.28], [0.3, 0.32], [-0.85, 0.3]]) rest.cyl(0.035, 0.08, x, 0.82, z, '#e8c46a', { r2: 0.042 });
  const P = [legs, top, rest].map((f) => { const m = f.mesh(); p.group.add(m); return m; });
  p.open = (k) => { P[0].visible = k > 0.15; P[1].visible = k > 0.5; P[2].visible = k > 0.85; };
  p.open(o.building ? 0 : 1);
  return p;
});

// ---------- המשטח שהלך לאיבוד ----------
const crateInto = (f, y = 0, c = '#b98a58', h = 0.4) => { for (const [x, z, w, d] of [[-0.39, 0, 0.03, 0.56], [0.39, 0, 0.03, 0.56], [0, -0.28, 0.8, 0.03], [0, 0.28, 0.8, 0.03]]) for (let i = 0; i < 3; i++) f.box(w, h / 3 - 0.025, d, x, y + h / 6 + (i * h) / 3, z, c); f.box(0.78, 0.03, 0.56, 0, y + 0.015, 0, '#8a6440'); return f; };
const oranges = (f, y, s = 5) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { s = (s * 37 + 11) % 97; f.cyl(0.055, 0.09, -0.31 + i * 0.124, y + (s % 5) * 0.008, -0.2 + j * 0.132, s % 3 ? '#e8871e' : '#f0992f', { r2: 0.05, seg: 8 }); } return f; };
registerProp('orange_crate', () => wrap(oranges(crateInto(forge()), 0.36).mesh(), [0.82, 0.44, 0.6], { heavy: true }));
// ארגז עם חתולה וארבעה גורים על שמיכה
registerProp('cat_crate', (o = {}) => {
  const f = crateInto(forge()), ball = (x, y, z, r, c) => f.torus(0.001, r, x, y, z, c, { seg: 10, t2: 8 }), cat = (x, y, z, s, c, d = 0) => { const a = Math.cos(d), b = -Math.sin(d), at = (k, q = 0) => [x + (a * k - b * q) * s, z + (b * k + a * q) * s]; for (const [k, r, up] of [[-0.14, 0.115, 0.1], [-0.03, 0.12, 0.105], [0.09, 0.1, 0.1]]) { const [u, v] = at(k); ball(u, y + up * s, v, r * s, c); } const [hx, hz] = at(0.2), hy = y + 0.17 * s; ball(hx, hy, hz, 0.08 * s, c); const [nx, nz] = at(0.275); ball(nx, hy - 0.015 * s, nz, 0.028 * s, '#f3e6d6'); for (const k of [-1, 1]) { const [u, v] = at(0.19, 0.045 * k); f.cyl(0.026 * s, 0.055 * s, u, hy + 0.085 * s, v, c, { r2: 0.002, seg: 4 }); const [ex, ez] = at(0.268, 0.032 * k); ball(ex, hy + 0.022 * s, ez, 0.011 * s, '#1b1c1e'); } const [t0, t1] = at(-0.24), [t2, t3] = at(-0.1, 0.16); f.bar([t0, y + 0.07 * s, t1], [t2, y + 0.04 * s, t3], 0.024 * s, c); };
  f.box(0.74, 0.3, 0.52, 0, 0.15, 0, '#5f7f9a').box(0.5, 0.05, 0.08, 0.05, 0.31, 0.22, '#7b9ab4');
  cat(-0.05, 0.3, -0.08, 1, '#c98a4a', 0.15); cat(-0.24, 0.3, 0.15, 0.5, '#3a3632', 0.6); cat(-0.08, 0.3, 0.17, 0.5, '#c98a4a', -0.4); cat(0.09, 0.3, 0.15, 0.5, '#efe8dc', 0.9); cat(0.25, 0.3, 0.13, 0.5, '#8d857a', 2.6);
  return wrap(f.mesh(), [0.82, 0.55, 0.6], { heavy: true, focus: { x: 0, y: 0.32, z: 0.1 } });
});

// סככת יריעה מעל הארגז (open — נבנית: עמודים, ואז היריעה נמתחת)
registerProp('tarp_roof', (o = {}) => {
  const p = wrap(null, [2.2, 1.7, 1.7]), a = forge(), b = forge(), c = '#2f7fae'; for (const [x, z, h] of [[-1, -0.75, 1.35], [1, -0.75, 1.35], [-1, 0.75, 1.65], [1, 0.75, 1.65]]) a.box(0.07, h, 0.07, x, h / 2, z, '#8a6440').box(0.24, 0.12, 0.24, x, 0.06, z, '#7d8288');
  a.bar([-1, 1.35, -0.75], [1, 1.35, -0.75], 0.025, '#8a6440').bar([-1, 1.65, 0.75], [1, 1.65, 0.75], 0.025, '#8a6440'); b.box(2.3, 0.03, 1.72, 0, 1.53, 0, c, { rx: -0.196 }); for (const x of [-0.6, 0, 0.6]) b.box(0.05, 0.035, 1.72, x, 1.533, 0, '#f4f0e4', { rx: -0.196 }); b.box(2.2, 1.05, 0.03, 0, 0.82, -0.78, c);
  const m = [a.mesh(), b.mesh()]; p.group.add(...m); p.open = (k) => { m[0].visible = k > 0.2; m[1].visible = k > 0.65; }; p.open(o.building ? 0 : 1); return p;
});
// יריעה מקופלת חצי מעל ארגז
registerProp('tarp_half', () => wrap(forge().box(0.5, 0.025, 0.68, 0.22, 0.46, 0, '#2f7fae').box(0.025, 0.34, 0.68, 0.47, 0.3, 0, '#2f7fae').box(0.36, 0.2, 0.02, 0.27, 0.35, 0.34, '#2872a0').box(0.36, 0.2, 0.02, 0.27, 0.35, -0.34, '#2872a0').mesh(), [1, 0.5, 0.7]));

// המשרד של גרשון: ביתן פתוח לכיוון המדרכה, עם שולחן, טפסים ומפזר חום
registerProp('port_hut', () => {
  const w = '#d9d2bf', b = '#2f5f93', f = forge().box(2.6, 0.12, 2.4, 0, 0.06, 0.1, '#7d8288').box(2.6, 2.3, 0.08, 0, 1.25, -0.86, w).box(0.08, 2.3, 1.8, -1.26, 1.25, 0, w).box(0.08, 2.3, 1.8, 1.26, 1.25, 0, w).box(2.9, 0.12, 2.5, 0, 2.46, 0.15, b).box(2.6, 0.34, 0.08, 0, 2.24, 0.88, b);
  f.box(1.3, 0.06, 0.6, 0.5, 0.86, -0.5, '#8a6440').box(0.06, 0.76, 0.54, -0.1, 0.48, -0.5, '#6b4a2a').box(0.06, 0.76, 0.54, 1.1, 0.48, -0.5, '#6b4a2a'); for (let i = 0; i < 4; i++) f.box(0.24, 0.05 + i * 0.03, 0.32, 0.1 + i * 0.29, 0.92 + i * 0.015, -0.5, i % 2 ? '#f4f2ea' : '#e9dfc6');
  f.box(0.34, 0.42, 0.16, -0.95, 0.4, -0.5, '#c9ccd1').box(0.28, 0.28, 0.02, -0.95, 0.42, -0.41, '#e8742a').box(0.8, 0.6, 0.03, -0.6, 1.55, -0.8, '#8a6440').box(0.3, 0.4, 0.01, -0.78, 1.55, -0.78, '#f4f2ea').box(0.28, 0.36, 0.01, -0.42, 1.57, -0.78, '#ffe9a8');
  const p = wrap(f.mesh(), [2.6, 2.5, 2.4]);
  p.group.add(put(board(1.8, 0.28, 512, (g, W, H) => { g.fillStyle = '#2f5f93'; g.fillRect(0, 0, W, H); text(g, 'משרד הספירה', W / 2, H / 2, H * 0.62, '#ffffff', 900); }, { e: 0.12 }), 0, 2.24, 0.925)); return p;
});

// ---------- המשאית שלא יצאה ----------
// לוח השעונים: נורת אזהרה שצוירה בטוש
registerProp('dash_panel', () => {
  const p = wrap(forge().box(1.1, 0.5, 0.1, 0, 1.12, -0.03, '#23272c').box(1.2, 0.06, 0.24, 0, 1.4, 0, '#15181b').box(0.06, 0.86, 0.06, -0.4, 0.43, -0.04, '#3b3f44').box(0.06, 0.86, 0.06, 0.4, 0.43, -0.04, '#3b3f44').mesh(), [1.2, 1.45, 0.24], { focus: { x: 0, y: 1.12, z: 0.05 } });
  const t = board(1.0, 0.44, 768, (g, w, h) => {
    g.fillStyle = '#101418'; g.fillRect(0, 0, w, h);
    for (const [x, v] of [[0.24, 0.1], [0.76, 0.55]]) { g.strokeStyle = '#e9edf0'; g.lineWidth = 5; g.beginPath(); g.arc(w * x, h * 0.55, h * 0.36, Math.PI * 0.8, Math.PI * 2.2); g.stroke(); g.strokeStyle = '#ff9b3d'; g.lineWidth = 7; const a = Math.PI * (0.8 + 1.4 * v); g.beginPath(); g.moveTo(w * x, h * 0.55); g.lineTo(w * x + Math.cos(a) * h * 0.3, h * 0.55 + Math.sin(a) * h * 0.3); g.stroke(); }
    g.strokeStyle = '#e0261c'; g.fillStyle = '#e0261c'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 14; i++) { const a = (i / 14) * TAU, r = h * (0.13 + (i % 3) * 0.012); g.lineTo(w * 0.5 + Math.cos(a) * r, h * 0.36 + Math.sin(a) * r); } g.stroke(); text(g, '!', w * 0.5, h * 0.37, h * 0.2, '#e0261c', 900, 'ltr');
  }, { e: 0.35 });
  p.group.add(put(t, 0, 1.12, 0.024)); return p;
});
// המפה של זבולון: צורות במקום מילים
registerProp('map_board', (o = {}) => {
  const p = wrap(forge().box(0.08, 2.0, 0.08, -1.0, 1.0, -0.05, '#5a4632').box(0.08, 2.0, 0.08, 1.0, 1.0, -0.05, '#5a4632').box(2.2, 1.34, 0.04, 0, 1.3, 0, '#6b4a2a').mesh(), [2.2, 2.05, 0.16], { focus: { x: 0, y: 1.3, z: 0.05 } });
  const t = board(2.1, 1.24, 1024, (g, w, h) => {
    g.fillStyle = '#f1e6c8'; g.fillRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#5c6670'; g.lineWidth = 34; g.beginPath(); g.moveTo(w * 0.92, h * 0.84); g.bezierCurveTo(w * 0.7, h * 0.86, w * 0.72, h * 0.5, w * 0.5, h * 0.52); g.bezierCurveTo(w * 0.3, h * 0.54, w * 0.32, h * 0.26, w * 0.1, h * 0.3); g.stroke(); g.strokeStyle = '#ffe28a'; g.lineWidth = 4; g.setLineDash([22, 18]); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#4f8a4a'; g.beginPath(); g.arc(w * 0.76, h * 0.5, h * 0.1, 0, TAU); g.fill(); g.fillStyle = '#6b4a2a'; g.fillRect(w * 0.752, h * 0.57, w * 0.016, h * 0.12);
    g.strokeStyle = '#a83b30'; g.lineWidth = 12; g.beginPath(); g.moveTo(w * 0.42, h * 0.42); g.quadraticCurveTo(w * 0.52, h * 0.2, w * 0.62, h * 0.42); g.moveTo(w * 0.4, h * 0.42); g.lineTo(w * 0.64, h * 0.42); g.stroke();
    g.fillStyle = '#2f5f93'; g.beginPath(); g.moveTo(w * 0.29, h * 0.75); g.lineTo(w * 0.31, h * 0.45); g.lineTo(w * 0.35, h * 0.45); g.lineTo(w * 0.37, h * 0.75); g.fill(); g.fillStyle = '#ffd23f'; g.fillRect(w * 0.315, h * 0.49, w * 0.03, h * 0.05);
    g.strokeStyle = '#1f6fa5'; g.lineWidth = 9; for (const y of [0.52, 0.6]) { g.beginPath(); g.moveTo(w * 0.04, h * y); g.quadraticCurveTo(w * 0.08, h * (y - 0.05), w * 0.12, h * y); g.quadraticCurveTo(w * 0.16, h * (y + 0.05), w * 0.2, h * y); g.stroke(); }
    g.fillStyle = '#7a4522'; g.fillRect(w * 0.87, h * 0.6, w * 0.06, h * 0.09); g.lineWidth = 7; g.strokeStyle = '#7a4522'; g.beginPath(); g.arc(w * 0.94, h * 0.645, h * 0.03, -1.4, 1.4); g.stroke();
    text(g, o.text || 'המפה של זבולון', w * 0.5, h * 0.1, h * 0.12, '#4a2f1a', 900); text(g, o.sub || 'לא צריך לקרוא. צריך להסתכל.', w * 0.5, h * 0.93, h * 0.07, '#7a4a24', 700);
  }, { e: 0.08 });
  p.group.add(put(t, 0, 1.3, 0.026)); return p;
});

// ---------- העפיפון של המזח ----------
const kiteFace = (s) => board(1.0, 1.25, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w - 4, h * 0.38); g.lineTo(w / 2, h - 4); g.lineTo(4, h * 0.38); g.closePath(); g.save(); g.clip(); g.fillStyle = '#f2b92d'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8402f'; g.fillRect(w / 2, 0, w / 2, h * 0.38); g.fillRect(0, h * 0.38, w / 2, h); g.restore();
  g.fillStyle = 'rgba(255,250,232,.94)'; g.fillRect(w * 0.13, h * 0.28, w * 0.74, h * 0.2); if (s) text(g, s, w / 2, h * 0.385, s.length > 8 ? h * 0.1 : h * 0.125, '#1d2b45', 900);
}, { transparent: true, e: 0.25 });
registerProp('kite', (o = {}) => { const p = wrap(null, [1.0, 1.25, 0.1]), t = kiteFace(o.text || ''); t.position.y = 0.62; t.rotation.x = -0.35; p.group.add(t); return p; });
registerMark('z_kite', {
  on(E, w, pt) {
    const s = E.flag('ss_z_kite.choice') === 'miss' ? 'מתגעגע' : 'הכול בסדר', g = new THREE.Group(), k = new THREE.Group(), f = kiteFace(s); f.scale.setScalar(4.6); k.add(f);
    const tail = forge(); for (let i = 0; i < 7; i++) tail.box(0.34, 0.12, 0.02, (i % 2 ? 0.08 : -0.08), -3.6 - i * 0.6, 0, i % 2 ? '#d8402f' : '#2f7fae', { rz: i % 2 ? 0.5 : -0.5 }); tail.bar([0, -2.8, 0], [0, -7.6, 0], 0.012, '#f4f0e4'); const tm = tail.mesh(); k.add(tm);
    k.position.set(-9, 21, 6); g.add(k);
    const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.1, 0), new THREE.Vector3(-3.6, 8, 2.4), new THREE.Vector3(-9, 21, 6)]), lm = new THREE.LineBasicMaterial({ color: '#f4f0e4' }), line = new THREE.Line(lg, lm); g.add(line);
    g.position.set(pt.x, pt.y, pt.z); E.api('render').add(g);
    let t = 0; const fx = { frame(dt) { t += dt; k.position.set(-9 + Math.sin(t * 0.7) * 1.3, 21 + Math.sin(t * 1.1) * 0.7, 6 + Math.cos(t * 0.5)); k.lookAt(pt.x + 6, pt.y + 1.6, pt.z); k.rotateZ(Math.sin(t * 1.3) * 0.14); tm.rotation.z = Math.sin(t * 2) * 0.12; const a = lg.attributes.position; a.setXYZ(2, k.position.x, k.position.y, k.position.z); a.needsUpdate = true; } };
    line.frustumCulled = false; g.updateMatrixWorld(true); fx.frame(0); addFx(fx);
    return { g, fx, own: [lg, lm, tm.userData.geo, ...f.userData.own] };
  },
  off(E, w, h) { if (h.fx) removeFx(h.fx); if (h.g) E.api('render').remove(h.g); for (const x of h.own || []) if (x && x.dispose) x.dispose(); },
});

// האונייה של אבא: עוברת מול החוף, נעצרת כמעט, וצופרת שלוש פעמים. זמן הצפירות — בשלב ship, אחרי שהמצלמה ירדה מהעפיפון
registerMark('z_ship', {
  on(E, w, pt) {
    const T = E.api('traffic'), o = T && T.makeShip ? T.makeShip('container', 'גלי הים', 0) : null; if (!o) return {};
    const step = () => { try { const a = E.api('missions').active(); return a ? String(a.stepId || '').split('.')[1] : ''; } catch { return ''; } };
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); o.add(puff);
    const y = o.position.y; let z = pt.z + 190, t = 0, on = 0, n = 0, pf = 9;
    const horns = [w.horn ?? 4.6, (w.horn ?? 4.6) + 1.5, (w.horn ?? 4.6) + 3.0], clock = () => { try { return E.api('missions').time ? E.api('missions').time() : E.time(); } catch { return performance.now() / 1000; } }; let c0 = clock();
    const fx = { frame() {
      const c1 = clock(), dt = clamp(c1 - c0, 0, 1); c0 = c1; t += dt; const s = step(); // לפי שעון המשימה, כמו השורות
      if (s === 'ship') { const a = on; on += dt; if (a < 2.4 && on >= 2.4) z = pt.z + 9; z -= dt * 1.5; if (n < 3 && on >= horns[n]) { n++; pf = 0; try { E.play('horn'); } catch { /* */ } } } else z = Math.max(pt.z + 60, z - dt * 4);
      pf += dt; const k = Math.min(1, pf / 1.6); puff.visible = k < 1; puff.position.set(0, 31 + k * 12, 48 + k * 6); puff.scale.setScalar(2.5 + k * 7); puff.material.opacity = 0.85 * (1 - k);
      o.position.set(pt.x, y + Math.sin(t * 0.6) * 0.15, z); o.rotation.y = 0;
    } };
    fx.frame(0); E.api('render').add(o); addFx(fx); return { o, fx, puff };
  },
  off(E, w, h) { if (h.fx) removeFx(h.fx); if (!h.o) return; E.api('render').remove(h.o); h.puff.geometry.dispose(); h.puff.material.dispose(); for (const m of h.o.children) if (m.geometry && m !== h.puff) m.geometry.dispose(); },
});

// ---------- התיק של הקניון ----------
registerProp('note_bag', () => {
  const p = makeProp('kid_bag'); p.group.add(put(board(0.26, 0.17, 384, (g, w, h) => { g.fillStyle = '#fff6da'; g.fillRect(0, 0, w, h); text(g, 'למי שצריך.', w / 2, h * 0.34, h * 0.28, '#1d2b45', 900); text(g, 'בלי שאלות.', w / 2, h * 0.7, h * 0.24, '#8a3a1e', 800); }, { e: 0.12 }), 0, 0.27, 0.135)); p.focus = { x: 0, y: 0.26, z: 0.13 }; return p;
});
registerProp('help_cabinet', (o = {}) => {
  const f = forge().box(1.24, 0.08, 0.4, 0, 0.04, 0, '#1f4a47').box(1.3, 0.06, 0.45, 0, 0.09, 0, '#2f6f6a').box(1.3, 0.06, 0.45, 0, 1.75, 0, '#2f6f6a').box(0.05, 1.7, 0.45, -0.63, 0.92, 0, '#2f6f6a').box(0.05, 1.7, 0.45, 0.63, 0.92, 0, '#2f6f6a').box(1.26, 1.64, 0.02, 0, 0.92, -0.2, '#e9dfc6');
  for (const y of [0.62, 1.16]) f.box(1.22, 0.04, 0.42, 0, y, 0, '#3b857f');
  f.box(0.28, 0.32, 0.16, -0.4, 0.29, 0.02, '#2f6fb0').box(0.28, 0.34, 0.16, -0.02, 0.3, 0.02, '#c4452a').box(0.36, 0.14, 0.24, 0.38, 0.2, 0.02, '#5a4a34').box(0.4, 0.1, 0.26, -0.36, 0.7, 0.02, '#8a6a2f').box(0.38, 0.09, 0.26, -0.36, 0.8, 0.02, '#4a5f8a').box(0.05, 0.24, 0.18, 0.1, 0.77, 0.02, '#3f6b45').box(0.05, 0.26, 0.18, 0.16, 0.78, 0.02, '#7a2f2a').box(0.05, 0.23, 0.18, 0.22, 0.765, 0.02, '#d8b13c');
  for (let i = 0; i < 5; i++) f.cyl(0.012, 0.18, 0.4 + i * 0.025, 1.29, 0.04 - (i % 2) * 0.03, ['#e2b53a', '#c4452a', '#2f7fae', '#3f6b45', '#8e5bd6'][i], { seg: 6 }); f.cyl(0.07, 0.12, 0.45, 1.25, 0.03, '#d8dde0').box(0.34, 0.2, 0.22, -0.3, 1.29, 0.02, '#c49a62');
  const p = wrap(f.mesh(), [1.3, 2.15, 0.46]);
  p.group.add(put(board(1.3, 0.34, 768, (g, w, h) => { g.fillStyle = '#2f6f6a'; g.fillRect(0, 0, w, h); text(g, o.text || 'קח מה שצריך', w / 2, h * 0.36, h * 0.38, '#fff4dc', 900); text(g, o.sub || 'שים מה שאפשר', w / 2, h * 0.77, h * 0.22, '#ffe28a', 700); }, { e: 0.12 }), 0, 1.96, 0.12));
  return p;
});

// ---------- המשקפת של המגדל ----------
registerProp('binoc_case', () => {
  const p = wrap(forge().box(0.26, 0.2, 0.13, 0, 0.1, 0, '#6b3f22').box(0.27, 0.07, 0.14, 0, 0.18, 0, '#7a4a28').box(0.04, 0.05, 0.01, 0, 0.14, 0.072, '#c8a24a').cyl(0.07, 0.19, -0.075, 0.095, 0.02, '#6b3f22', { seg: 16 }).cyl(0.07, 0.19, 0.075, 0.095, 0.02, '#6b3f22', { seg: 16 }).box(0.02, 0.012, 0.3, -0.15, 0.01, 0.1, '#4a2a16', { ry: 0.5 }).mesh(), [0.3, 0.24, 0.17]);
  p.group.add(put(board(0.14, 0.06, 192, (g, w, h) => { g.fillStyle = '#6b3f22'; g.fillRect(0, 0, w, h); text(g, 'אילן', w / 2, h / 2, h * 0.75, '#e0bd62', 900); }), 0, 0.075, 0.096)); return p;
});
// המשקפת עצמה: שני צינורות, עדשות וגשר. קדימה = z+
registerProp('binoculars', () => {
  const f = forge().box(0.05, 0.03, 0.07, 0, 0.004, -0.01, '#2b2f33').cyl(0.012, 0.03, 0, 0.022, -0.01, '#c8a24a', { rx: Math.PI / 2, seg: 10 });
  for (const x of [-0.042, 0.042]) f.cyl(0.03, 0.12, x, 0, 0.045, '#1f2a24', { rx: Math.PI / 2, seg: 16 }).cyl(0.021, 0.07, x, 0, -0.045, '#2b2f33', { rx: Math.PI / 2, seg: 14 }).cyl(0.033, 0.02, x, 0, 0.1, '#8a6a2f', { rx: Math.PI / 2, seg: 16 }).cyl(0.026, 0.006, x, 0, 0.111, '#6fa3c8', { rx: Math.PI / 2, seg: 16 }).cyl(0.024, 0.016, x, 0, -0.084, '#15171a', { rx: Math.PI / 2, seg: 14 });
  return wrap(f.mesh(), [0.16, 0.07, 0.2]);
});
registerProp('binoc_stand', (o = {}) => {
  const f = forge().cyl(0.28, 0.06, 0, 0.03, 0, '#3b3f44', { seg: 16 }).cyl(0.06, 1.1, 0, 0.58, 0, '#2f5f93').box(0.12, 0.1, 0.12, 0, 1.16, 0, '#2b2f33');
  for (const x of [-0.085, 0.085]) f.cyl(0.07, 0.34, x, 1.3, -0.02, '#c3c9ce', { rx: Math.PI / 2 + 0.12, r2: 0.05, seg: 12 }).cyl(0.075, 0.03, x, 1.32, -0.19, '#15171a', { rx: Math.PI / 2 + 0.12, seg: 12 });
  if (o.step) f.box(0.7, 0.24, 0.42, 0, 0.12, 0.52, '#e2b53a');
  const p = wrap(f.mesh(), [0.7, 1.45, 0.9]); if (o.text) p.group.add(put(board(0.42, 0.16, 256, (g, w, h) => { g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, h); text(g, o.text, w / 2, h / 2, h * 0.5, '#1d2b45', 900); }), 0, 0.85, 0.075)); return p;
});

// הכיסא הגבוה של הפקח, עם לוחית
registerProp('tower_chair', () => {
  const f = forge().cyl(0.3, 0.05, 0, 0.03, 0, '#2b2f33', { seg: 16 }).cyl(0.045, 0.72, 0, 0.4, 0, '#c3c9ce').torus(0.24, 0.016, 0, 0.32, 0, '#c3c9ce').box(0.54, 0.1, 0.52, 0, 0.8, 0, '#7a2f2a').box(0.52, 0.66, 0.09, 0, 1.18, -0.25, '#7a2f2a', { rx: -0.08 }); for (const x of [-0.29, 0.29]) f.box(0.06, 0.05, 0.36, x, 1.02, 0, '#2b2f33').box(0.05, 0.2, 0.05, x, 0.92, 0.1, '#2b2f33');
  const p = wrap(f.mesh(), [0.64, 1.55, 0.6]), t = board(0.34, 0.13, 256, (g, w, h) => { g.fillStyle = '#d9b25a'; g.fillRect(0, 0, w, h); text(g, 'אילן', w / 2, h / 2, h * 0.74, '#2a1d10', 900); }); t.rotation.x = -0.08; p.group.add(put(t, 0, 1.36, -0.185)); return p;
});

// ---------- הדגל של ראש הגשר ----------
const flagFace = (old, mend) => canvasTex(384, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = old ? '#8fa9ba' : '#1d4f91'; g.fillRect(0, 0, w, h); g.strokeStyle = old ? '#e6dfcb' : '#ffffff'; g.lineWidth = 16; g.beginPath(); g.moveTo(w * 0.14, h * 0.62); g.quadraticCurveTo(w / 2, h * 0.12, w * 0.86, h * 0.62); g.moveTo(w * 0.1, h * 0.68); g.lineTo(w * 0.9, h * 0.68); for (const x of [0.3, 0.5, 0.7]) { g.moveTo(w * x, h * (x === 0.5 ? 0.38 : 0.45)); g.lineTo(w * x, h * 0.68); } g.stroke();
  if (old) { g.fillStyle = '#c98a4a'; g.fillRect(w * 0.7, h * 0.1, w * 0.18, h * 0.2); g.fillStyle = '#7a9a6a'; g.fillRect(w * 0.12, h * 0.74, w * 0.16, h * 0.16); g.strokeStyle = '#3b2a18'; g.lineWidth = 3; g.setLineDash([9, 6]); g.strokeRect(w * 0.7, h * 0.1, w * 0.18, h * 0.2); g.strokeRect(w * 0.12, h * 0.74, w * 0.16, h * 0.16); g.setLineDash([]); if (mend) { g.fillStyle = '#d8402f'; g.fillRect(w * 0.72, h * 0.62, w * 0.2, h * 0.26); g.strokeStyle = '#fff4dc'; g.lineWidth = 5; g.setLineDash([10, 7]); g.strokeRect(w * 0.735, h * 0.645, w * 0.17, h * 0.21); g.setLineDash([]); } g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(w, (i * h) / 9); g.lineTo(w - 12 - (i * 7) % 22, ((i + 0.5) * h) / 9); g.lineTo(w, ((i + 1) * h) / 9); g.fill(); } }
});
registerProp('flag_cloth', () => wrap(forge().box(0.78, 0.07, 0.54, 0, 0.035, 0, '#1d4f91').box(0.74, 0.06, 0.5, 0.01, 0.1, 0.005, '#2459a0').box(0.7, 0.05, 0.46, 0, 0.155, 0, '#1d4f91').box(0.7, 0.006, 0.06, 0, 0.183, 0.02, '#ffffff').box(0.05, 0.006, 0.2, -0.16, 0.184, -0.09, '#ffffff').box(0.05, 0.006, 0.2, 0.16, 0.184, -0.09, '#ffffff').mesh(), [0.8, 0.2, 0.56]));
registerMark('z_flag', {
  on(E, w, pt) {
    const set = E.flag('ss_z_flag.set'), k = set ? E.flag('ss_z_flag.choice') : 'old0', old = k !== 'both', g = new THREE.Group();
    const rope = k === 'old' ? '#f4efe2' : '#a8885a', pole = forge().bar([0.1, 0.9, 0.06], [0.09, 6.9, 0.03], k === 'old' ? 0.02 : 0.013, rope).torus(0.075, 0.03, 0.1, 1.28, 0.08, rope).torus(0.075, 0.03, 0.12, 1.19, 0.09, rope, { ry: 1.2 }).bar([0.1, 1.2, 0.08], [0.2, 0.86, 0.16], 0.018, rope).bar([0.1, 1.2, 0.08], [0.02, 0.9, 0.18], 0.018, rope).cyl(0.06, 7.2, 0, 3.6, 0, '#d8dde0', { r2: 0.04 }).cyl(0.22, 0.2, 0, 0.1, 0, '#6c757c').cyl(0.08, 0.1, 0, 7.25, 0, '#c8a24a').mesh(); g.add(pole);
    const fg = new THREE.PlaneGeometry(2.1, 1.4, 10, 1); fg.translate(1.05, 0, 0); const base = Float32Array.from(fg.attributes.position.array), tx = flagFace(old, k === 'old'), fm = new THREE.MeshStandardMaterial({ map: tx, side: THREE.DoubleSide, transparent: true, alphaTest: 0.3, roughness: 0.9 }), f = put(new THREE.Mesh(fg, fm), 0.05, 6.35, 0); g.add(f);
    let rg = null, rm = null, r = null, rb = null; if (!old) { rg = new THREE.PlaneGeometry(2.6, 0.22, 12, 1); rg.translate(1.3, 0, 0); rb = Float32Array.from(rg.attributes.position.array); rm = new THREE.MeshStandardMaterial({ color: '#c98a4a', side: THREE.DoubleSide, roughness: 0.9 }); r = put(new THREE.Mesh(rg, rm), 0.05, 4.7, 0); g.add(r); }
    g.position.set(pt.x, pt.y, pt.z); g.rotation.y = -pt.h; E.api('render').add(g);
    const wave = (geo, b, amp, t, sp, sag) => { const a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const x = b[i * 3]; a.setXYZ(i, x * (1 - sag * 0.35), b[i * 3 + 1] - sag * x * 0.55, Math.sin(x * 2.6 - t * sp) * amp * x); } a.needsUpdate = true; };
    let t = 0; const fx = { frame(dt) { t += dt; wave(fg, base, old ? 0.16 : 0.03, t, 5, old ? 0 : 0.85); if (r) wave(rg, rb, 0.17, t, 6, 0); } }; fx.frame(0); addFx(fx);
    return { g, fx, key: String(set) + k, own: [pole.userData.geo, fg, fm, tx, rg, rm] };
  },
  tick(E, w, h) { const set = E.flag('ss_z_flag.set'), k = String(set) + (set ? E.flag('ss_z_flag.choice') : 'old0'); if (k !== h.key) { this.off(E, w, h); Object.assign(h, this.on(E, w, { x: h.g.position.x, y: h.g.position.y, z: h.g.position.z, h: -h.g.rotation.y })); } },
  off(E, w, h) { if (h.fx) removeFx(h.fx); if (h.g) E.api('render').remove(h.g); for (const x of h.own || []) if (x && x.dispose) x.dispose(); },
});

// ---------- השקיעה מהרכס ----------
registerProp('tripod', (o = {}) => { const f = forge(); for (const a of [0, 2.1, 4.2]) f.bar([0, 1.15, 0], [Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42], 0.02, '#2b2f33'); f.box(0.12, 0.05, 0.12, 0, 1.17, 0, '#55595e'); if (!o.bare) f.box(0.24, 0.17, 0.13, 0, 1.29, 0, '#1b1c1e').cyl(0.055, 0.14, 0, 1.29, 0.12, '#33383d', { rx: Math.PI / 2 }); return wrap(f.mesh(), [0.85, 1.4, 0.85]); });
registerProp('photo_stand', (o = {}) => {
  const p = wrap(forge().box(0.07, 1.75, 0.07, -0.72, 0.87, -0.04, '#6b4a2a').box(0.07, 1.75, 0.07, 0.72, 0.87, -0.04, '#6b4a2a').box(1.6, 1.12, 0.04, 0, 1.2, 0, '#3a2a1c').mesh(), [1.6, 1.78, 0.14]);
  p.group.add(put(board(1.5, 1.02, 768, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h * 0.8); s.addColorStop(0, '#3f4f8a'); s.addColorStop(0.45, '#e0705a'); s.addColorStop(0.75, '#ffc25a'); g.fillStyle = s; g.fillRect(0, 0, w, h * 0.82); g.fillStyle = '#fff0b8'; g.beginPath(); g.arc(w * 0.34, h * 0.56, h * 0.09, 0, TAU); g.fill();
    g.fillStyle = '#2f5f7a'; g.fillRect(0, h * 0.58, w, h * 0.24); g.fillStyle = 'rgba(255,214,130,.6)'; for (let i = 0; i < 6; i++) g.fillRect(w * (0.34 - 0.05 + (i % 2) * 0.02), h * (0.6 + i * 0.033), w * (0.1 - i * 0.008), 4); g.fillStyle = '#2a2430'; g.beginPath(); g.moveTo(0, h * 0.82); g.lineTo(0, h * 0.72); g.quadraticCurveTo(w * 0.5, h * 0.66, w, h * 0.76); g.lineTo(w, h * 0.82); g.fill();
    if (o.men !== 0) { g.fillStyle = '#17131c'; for (const x of o.men === 1 ? [0.62] : [0.58, 0.68]) { g.beginPath(); g.arc(w * x, h * 0.5, h * 0.035, 0, TAU); g.fill(); g.fillRect(w * x - w * 0.02, h * 0.53, w * 0.04, h * 0.14); g.fillRect(w * x - w * 0.028, h * 0.455, w * 0.056, 7); } g.fillRect(w * 0.52, h * 0.66, w * 0.22, 9); }
    g.fillStyle = '#f7f0dc'; g.fillRect(0, h * 0.82, w, h * 0.18); text(g, o.text || 'התמונה הארבעים ואחת', w / 2, h * 0.915, h * 0.085, '#3b2a18', 800);
  }, { e: 0.14 }), 0, 1.2, 0.026)); return p;
});
export const HANDLERS = {};

// הווילון שזז כשמתקרבים (הבית של מנחם)
registerMark('z_curtain', {
  on(E, w, pt) {
    const g = new THREE.Group(), geo = new THREE.PlaneGeometry(0.62, 1.15, 6, 1), mats = []; for (const x of [-0.3, 0.3]) { const m = new THREE.MeshStandardMaterial({ color: '#c4452a', side: THREE.DoubleSide, roughness: 0.95 }); mats.push(m); const c = new THREE.Mesh(geo, m); c.position.x = x; g.add(c); }
    g.position.set(pt.x, pt.y + (w.up || 1.75), pt.z); g.rotation.y = -pt.h + Math.PI; E.api('render').add(g); const h = { g, geo, mats, k: 0, t: 0 };
    h.fx = { frame(dt) { h.t += dt; const want = h.near ? 0.34 + 0.1 * Math.sin(h.t * 5) : 0; h.k += (want - h.k) * Math.min(1, dt * 5); g.children[1].scale.x = 1 - h.k; g.children[1].position.x = 0.3 + h.k * 0.31; g.children[1].rotation.y = Math.sin(h.t * 7) * h.k * 0.25; } }; addFx(h.fx); return h;
  },
  tick(E, w, h, dt, me) { const d = Math.hypot(me.x - h.g.position.x, me.z - h.g.position.z); h.near = d < 13 && d > 2.5; },
  off(E, w, h) { if (h.fx) removeFx(h.fx); if (h.g) E.api('render').remove(h.g); h.geo.dispose(); h.mats.forEach((m) => m.dispose()); },
});
