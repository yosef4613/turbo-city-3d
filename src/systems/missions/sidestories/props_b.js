// חפצים של סיפורי הצד של מכונה 80 (הספר, המכולה והאופניים, קו 5, התחנה, הגמ"ח).
// כל חפץ = רשת אחת עם צבעי קודקוד (AO לפי גובה), ועוד לוח מצויר אחד אם יש כיתוב. כך הסימנים שנשארים בעולם עולים 1–2 קריאות ציור.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { registerProp, makeProp, canvasTex, plane, text } from '../actions/props.js';

const TAU = Math.PI * 2, _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
let MAT = null;
const mat = () => (MAT = MAT || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.08, side: THREE.DoubleSide }));

/** בונה רשת אחת מהרבה צורות: box / cyl / torus / bar (מוט בין שתי נקודות) */
export function forge() {
  const L = [];
  const put = (g0, x, y, z, color, o = {}) => {
    const g = g0.index ? g0.toNonIndexed() : g0;
    if (g !== g0) g0.dispose();
    g.deleteAttribute('uv');
    g.computeBoundingBox();
    const y0 = g.boundingBox.min.y, h = g.boundingBox.max.y - y0 || 1, P = g.attributes.position, N = g.attributes.normal, col = new Float32Array(P.count * 3);
    _c.set(color);
    for (let i = 0; i < P.count; i++) { const k = (0.72 + 0.28 * ((P.getY(i) - y0) / h)) * (N.getY(i) > 0.7 ? 1.08 : N.getY(i) < -0.7 ? 0.6 : 1); col[i * 3] = _c.r * k; col[i * 3 + 1] = _c.g * k; col[i * 3 + 2] = _c.b * k; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)), _s));
    L.push(g);
    return F;
  };
  const F = {
    box: (w, h, d, x, y, z, c, o) => put(new THREE.BoxGeometry(w, h, d), x, y, z, c, o),
    cyl: (r, h, x, y, z, c, o = {}) => put(new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg || 10), x, y, z, c, o),
    torus: (r, t, x, y, z, c, o = {}) => put(new THREE.TorusGeometry(r, t, o.t2 || 5, o.seg || 18, o.arc || TAU), x, y, z, c, o),
    bar(a, b, t, c) {
      const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(), g = new THREE.CylinderGeometry(t, t, len, 6);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
      return put(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, c);
    },
    geo: (g, x, y, z, c, o) => put(g, x, y, z, c, o),
    mesh() { const g = mergeGeometries(L, false); for (const x of L) x.dispose(); const me = new THREE.Mesh(g, mat()); me.userData.geo = g; return me; },
  };
  return F;
}
const wrap = (mesh, size, extra = {}) => {
  const group = new THREE.Group(), own = [];
  if (mesh) group.add(mesh);
  return { group, size, height: size[1], ...extra, own, dispose() { group.traverse((m) => { if (m.userData.geo) m.userData.geo.dispose(); for (const x of m.userData.own || []) x.dispose && x.dispose(); }); } };
};
const board = (w, h, px, draw, o) => plane(w, h, canvasTex(px, Math.round((px * h) / w), draw), { ds: true, r: 0.8, ...(o || {}) });

// ---------- הספר שחזר ----------
// כריכת עור עם פינות פליז. open: true — פתוח בעמוד השמות; write(n) — כמה שורות כתובות (0–8)
const NAMES = ['יהודה', 'שמעון', 'אליהו', 'ברוך', 'יעקב', 'אהרן', 'שלמה', 'נתנאל'];
registerProp('old_book', (o = {}) => {
  if (!o.open) {
    const m = forge().box(0.3, 0.012, 0.22, 0, 0.006, 0, '#5c2f1c').box(0.285, 0.05, 0.205, 0.004, 0.036, 0, '#e2d2a6').box(0.3, 0.012, 0.22, 0, 0.066, 0, '#6a3820').box(0.016, 0.066, 0.22, -0.15, 0.036, 0, '#4a2415')
      .box(0.04, 0.016, 0.04, 0.132, 0.067, 0.092, '#c8a24a').box(0.04, 0.016, 0.04, 0.132, 0.067, -0.092, '#c8a24a').mesh();
    const p = wrap(m, [0.3, 0.075, 0.22]);
    const t = board(0.2, 0.09, 256, (g, w, h) => { g.fillStyle = '#6a3820'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c8a24a'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); text(g, 'משפחת הדס', w / 2, h / 2, 40, '#e0bd62', 900); });
    t.rotation.x = -Math.PI / 2; t.position.set(0, 0.0735, 0); p.group.add(t);
    return p;
  }
  const m = forge().box(0.62, 0.012, 0.23, 0, 0.006, 0, '#5c2f1c').box(0.29, 0.03, 0.21, -0.15, 0.027, 0, '#e2d2a6').box(0.29, 0.03, 0.21, 0.15, 0.027, 0, '#eadcb4').mesh();
  const p = wrap(m, [0.62, 0.045, 0.23]);
  let n = o.write ?? 7;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 384;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    const g = cv.getContext('2d'); g.fillStyle = '#efe2bd'; g.fillRect(0, 0, 512, 384);
    if (o.fine) { // העמוד האחרון: כתב קטן של ילד, למטה
      g.save(); g.translate(256, 262); g.rotate(-0.025); text(g, 'אבד בשוק.', 0, -34, 34, '#4a2f1a', 500); text(g, 'חזר אחרי שבוע.', 6, 12, 34, '#4a2f1a', 500); text(g, 'אהרן, בן שתים־עשרה', -4, 60, 31, '#4a2f1a', 700); g.restore();
      g.fillStyle = 'rgba(74,47,26,.14)'; g.beginPath(); g.arc(120, 96, 40, 0, TAU); g.arc(120, 96, 34, 0, TAU, true); g.fill(); tex.needsUpdate = true; return;
    }
    for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(90,60,25,.35)'; g.fillRect(40, 62 + i * 41, 432, 2); if (i < n) { const part = Math.min(1, n - i); g.save(); g.beginPath(); g.rect(440 - 180 * part, i * 41, 180 * part + 72, 62); g.clip(); text(g, NAMES[i], 380 - (i % 3) * 14, 44 + i * 41, 27 + (i % 3) * 3, i === 7 ? '#16305e' : ['#3b2410', '#4a2f1a', '#2f2417'][i % 3], i % 2 ? 700 : 500); g.restore(); } if (i === 7 && n < 8) text(g, 'הערב', 110, 44 + i * 41, 20, '#7a4a24', 500); }
    tex.needsUpdate = true;
  };
  draw();
  const pg = plane(0.27, 0.2, tex, { ds: true, r: 0.9 }); if (pg.material.emissive) { pg.material.emissive.set('#ffffff'); pg.material.emissiveMap = tex; pg.material.emissiveIntensity = 0.38; } pg.rotation.x = -Math.PI / 2; pg.position.set(0.15, 0.0435, 0); p.group.add(pg);
  p.write = (k) => { if (k !== n) { n = k; draw(); } };
  // הכתיבה נראית אות אחרי אות (מימין לשמאל)
  p.open = (k) => p.write(7 + Math.round(Math.min(1, Math.max(0, (k - 0.12) / 0.8)) * 24) / 24);
  return p;
});
// הספר הפתוח על שולחן קטן: אצל הלל, ובכתיבה אצל סבא אהרן
const UP = new THREE.Vector3(0, 1, 0), LEAN = new THREE.Vector3(-0.4, 0.78, 0.48).normalize(); // העט נוטה שמאלה — לא מסתיר את מה שכבר נכתב
registerProp('book_table', (o = {}) => {
  const f = forge().box(0.86, 0.035, 0.52, 0, 0.76, 0, '#8a5f38').box(0.8, 0.07, 0.03, 0, 0.71, 0.2, '#6d4826').box(0.8, 0.07, 0.03, 0, 0.71, -0.2, '#6d4826');
  for (const x of [-0.37, 0.37]) for (const z of [-0.2, 0.2]) f.box(0.045, 0.74, 0.045, x, 0.37, z, '#6d4826');
  if (o.ink) f.box(0.05, 0.05, 0.05, -0.36, 0.80, -0.16, '#1d2740');
  const p = wrap(f.mesh(), [0.86, 0.82, 0.52]), b = makeProp('old_book', { open: true, write: o.write ?? 7, fine: o.fine });
  b.group.position.y = 0.778; if (!o.empty) p.group.add(b.group); p.open = b.open; p.write = b.write;
  if (o.ink) { // העט: שוכב ליד הספר, ובזמן הכתיבה הולך עם השורה השמינית
    const pen = new THREE.Group(), m = forge().box(0.011, 0.15, 0.011, 0, 0.1, 0, '#20242c').box(0.012, 0.03, 0.012, 0, 0.17, 0, '#c8a24a').cyl(0.0055, 0.028, 0, 0.014, 0, '#c8a24a', { r2: 0.0055, seg: 6 }).mesh();
    pen.add(m); p.group.add(pen); const lay = () => { pen.position.set(0.37, 0.787, 0.1); pen.rotation.set(-Math.PI / 2, 0, 0); }; lay();
    p.open = (k) => { b.open(k); const q = (k - 0.12) / 0.8; if (q <= 0 || q >= 1) { lay(); return; } pen.position.set(0.15 + (0.86 - 0.36 * q - 0.5) * 0.27, 0.823 + 0.004 * Math.abs(Math.sin(k * 60)), 0.076); pen.quaternion.setFromUnitVectors(UP, LEAN); };
  } p.focus = { x: 0.15, y: 0.82, z: 0 };
  const d0 = p.dispose; p.dispose = () => { b.dispose(); d0(); };
  return p;
});
// המדף "ספרים שמחפשים בית" ליד הדוכן
registerProp('book_shelf', (o = {}) => {
  const f = forge(), W = 1.5, C = '#7a5535', cs = ['#7a2f2a', '#2f4f6b', '#3f6b45', '#8a6a2f', '#4a2f5a', '#b08a4a', '#5a3a22'];
  for (const x of [-W / 2, W / 2]) f.box(0.05, 1.5, 0.32, x, 0.75, 0, C);
  for (const y of [0.12, 0.55, 0.98, 1.38]) f.box(W, 0.04, 0.32, 0, y, 0, C);
  f.box(W, 1.3, 0.02, 0, 0.77, -0.15, '#5e4027');
  let s = 7; const r = () => (s = (s * 73 + 41) % 101) / 101;
  for (const y of [0.14, 0.57, 1.0]) { let x = -W / 2 + 0.06; while (x < W / 2 - 0.12) { const w = 0.035 + r() * 0.035, h = 0.22 + r() * 0.12; if (r() > 0.14) f.box(w, h, 0.2, x + w / 2, y + h / 2, 0.02, cs[Math.floor(r() * 7)], { rz: r() > 0.86 ? 0.14 : 0 }); x += w + 0.006; } }
  const p = wrap(f.mesh(), [W, 1.75, 0.34]);
  const t = board(W, 0.32, 768, (g, w, h) => { g.fillStyle = '#f3e7c6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a5535'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); text(g, o.text || 'ספרים שמחפשים בית', w / 2, h / 2, 76, '#4a2f1a', 900); });
  t.position.set(0, 1.58, 0.02); p.group.add(t);
  return p;
});

// שלט על שתי רגליים (סימן שנשאר ברחוב). text, sub, w, h, bg, fg, y — גובה תחתית הלוח
registerProp('sign_post', (o = {}) => {
  const W = o.w || 1.5, H = o.h || 0.6, y = o.y ?? 0.75, f = forge(), wood = o.leg || '#5a4632';
  for (const x of [-W / 2 + 0.08, W / 2 - 0.08]) f.box(0.07, y + H + 0.06, 0.07, x, (y + H + 0.06) / 2, -0.04, wood);
  if (!o.tilt) f.box(W + 0.1, H + 0.1, 0.04, 0, y + H / 2, 0, wood);
  const p = wrap(f.mesh(), [W + 0.1, y + H + 0.06, 0.14], { focus: { x: 0, y: y + H / 2, z: 0 } });
  const t = board(W, H, 768, (g, w, h) => { g.fillStyle = o.bg || '#4a2f1a'; g.fillRect(0, 0, w, h); g.strokeStyle = o.fg || '#ffe9a8'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24); const T = o.text || '', sz = Math.min(h * 0.34, (w * 1.55) / Math.max(6, T.length)); text(g, T, w / 2, h * (o.sub ? 0.38 : 0.5), sz, o.fg || '#ffe9a8', 900); if (o.sub) text(g, o.sub, w / 2, h * 0.76, Math.min(h * 0.18, (w * 1.6) / Math.max(8, o.sub.length)), '#ffffff', 700); }, { e: 0.1 });
  t.position.set(0, y + H / 2, 0.024);
  // tilt: השלט תלוי עקום, ומתיישר עם p.open(k)
  if (o.tilt) { const g = new THREE.Group(), b = forge().box(W + 0.1, H + 0.1, 0.04, 0, 0, 0, wood).mesh(); g.position.set(0, y + H / 2, 0); t.position.set(0, 0, 0.024); g.add(b, t); p.group.add(g); p.open = (k) => { g.rotation.z = o.tilt * (1 - k) * (1 + 0.25 * Math.sin(k * 14)); }; p.open(0); } else p.group.add(t);
  return p;
});

// ---------- מכולה 118 ----------
// אופני ילדים אדומים: גלגלים, שלדה, כידון, סרט ופתק. אורך 1 מ'
export function bikeInto(f, x = 0, y = 0, z = 0, ry = 0, color = '#c9281f') {
  const c = Math.cos(ry), s = Math.sin(ry), P = (a, b, d = 0) => [x + a * c + d * s, y + b, z - a * s + d * c], R = 0.19;
  for (const a of [-0.31, 0.31]) { const q = P(a, R); f.torus(R - 0.02, 0.022, q[0], q[1], q[2], '#1b1c1e', { ry }); f.torus(R - 0.05, 0.008, q[0], q[1], q[2], '#d6d9dc', { ry, t2: 4 }); f.cyl(0.018, 0.09, q[0], q[1], q[2], '#c9ccd1', { rx: Math.PI / 2, ry: 0, seg: 6 }); for (let k = 0; k < 3; k++) { const t = (k * Math.PI) / 3; f.bar(P(a - Math.cos(t) * (R - 0.05), R - Math.sin(t) * (R - 0.05)), P(a + Math.cos(t) * (R - 0.05), R + Math.sin(t) * (R - 0.05)), 0.003, '#c9ccd1'); } }
  f.bar(P(-0.31, R), P(-0.05, R - 0.01), 0.013, color); f.bar(P(-0.05, R - 0.01), P(0.22, 0.47), 0.018, color); f.bar(P(-0.12, 0.46), P(0.22, 0.47), 0.016, color); f.bar(P(-0.05, R - 0.01), P(-0.14, 0.54), 0.016, color); f.bar(P(-0.31, R), P(-0.12, 0.45), 0.012, color);
  f.bar(P(0.31, R), P(0.21, 0.6), 0.016, color); f.bar(P(0.19, 0.61, -0.19), P(0.19, 0.61, 0.19), 0.013, '#d6d9dc'); for (const d of [-0.17, 0.17]) f.bar(P(0.18, 0.61, d - 0.035), P(0.18, 0.61, d + 0.035), 0.02, '#1b1c1e');
  f.bar(P(-0.24, 0.56), P(-0.05, 0.555), 0.042, '#23262b'); f.bar(P(-0.05, R - 0.01, -0.1), P(-0.05, R - 0.01, 0.1), 0.014, '#8d949b');
  const tag = P(0.1, 0.4, 0.03); f.box(0.09, 0.06, 0.006, tag[0], tag[1], tag[2], '#fff4dc', { ry });
}
registerProp('kid_bike', (o = {}) => { const f = forge(); bikeInto(f, 0, 0, 0, 0, o.color); return wrap(f.mesh(), [1.0, 0.68, 0.4], { heavy: true }); });
// ארגז נמוך שילד יושב עליו, ולידו תיק
registerProp('stool', () => { const f = forge().box(0.5, 0.05, 0.42, 0, 0.44, 0, '#8a5f38'); for (const x of [-0.2, 0.2]) for (const z of [-0.16, 0.16]) f.box(0.05, 0.42, 0.05, x, 0.21, z, '#6d4826'); return wrap(f.mesh(), [0.5, 0.46, 0.42]); });
registerProp('held_hat', () => { const f = forge().cyl(0.175, 0.018, 0, 0, 0, '#17181b', { seg: 24 }).cyl(0.1, 0.12, 0, 0.065, 0, '#1d1e22', { seg: 20 }).cyl(0.103, 0.03, 0, 0.026, 0, '#0c0d0f', { seg: 20 }); return wrap(f.mesh(), [0.35, 0.14, 0.35]); });
// הספסל שבנו מהגדר: אותן קרשים בהירות, משענת נמוכה ולא ישרה
registerProp('fence_bench', () => {
  const f = forge();
  for (let i = 0; i < 4; i++) f.box(1.9, 0.045, 0.1, 0, 0.44, -0.17 + i * 0.115, i % 2 ? '#c9b48e' : '#d8c6a2', { rz: (i - 1.5) * 0.004 });
  for (const x of [-0.78, 0.78]) f.box(0.07, 0.42, 0.42, x, 0.21, 0, '#a98a5c').box(0.06, 0.52, 0.05, x, 0.68, -0.25, '#a98a5c');
  for (let i = 0; i < 2; i++) f.box(1.9, 0.1, 0.03, 0, 0.7 + i * 0.16, -0.22, i ? '#d8c6a2' : '#c9b48e', { rz: i ? 0.012 : -0.01 });
  return wrap(f.mesh(), [1.9, 0.94, 0.5]);
});
registerProp('kid_seat', () => { const f = forge().box(0.46, 0.32, 0.4, 0, 0.16, 0, '#9a7043'); for (const y of [0.05, 0.16, 0.27]) f.box(0.49, 0.07, 0.42, 0, y, 0, '#b98a54'); return wrap(f.mesh(), [0.49, 0.32, 0.42]); });
// מטוס ישן על מעמד בכניסה לשדה התעופה: האף, תא הטייס ותחילת הגוף, חתוכים כמו במוזיאון
registerProp('plane_nose', () => {
  const f = forge(), R = 1.75, y = 3.1, W = '#eef1f3', B = '#1f4f8f';
  f.cyl(R, 6.2, 0, y, -2.1, W, { rx: Math.PI / 2, seg: 30 });
  { const g = new THREE.SphereGeometry(R, 30, 20); g.scale(1, 1, 1.45); f.geo(g, 0, y, 1, W); const t = new THREE.SphereGeometry(0.5, 16, 10); t.scale(1, 1, 0.5); f.geo(t, 0, y - 0.1, 3.36, '#3a4048'); }
  for (const s of [-1, 1]) {
    f.box(0.04, 0.34, 6.1, s * (R + 0.005), y - 0.1, -2.1, B);
    for (let i = 0; i < 7; i++) f.box(0.05, 0.4, 0.27, s * (R - 0.02), y + 0.42, -0.3 - i * 0.72, '#26303c');
    f.box(0.06, 1.7, 0.85, s * (R - 0.02), y + 0.12, 0.45, '#dfe4e8');
    f.box(0.66, 0.46, 0.06, s * 0.36, y + 1.02, 3.0, '#1c2630', { rx: -0.95, ry: s * 0.3 }); f.box(0.06, 0.44, 0.7, s * 1.0, y + 0.98, 2.5, '#1c2630', { rz: s * 0.62, ry: s * -0.42 });
  }
  f.cyl(0.09, 1.3, 0, 1.05, 1.2, '#8d949b'); for (const s of [-1, 1]) f.cyl(0.36, 0.2, s * 0.2, 0.62, 1.2, '#17181a', { rz: Math.PI / 2, seg: 16 });
  for (const z of [-3.6, -1.2]) { f.box(2.3, 0.18, 0.4, 0, 1.45, z, '#5b636b'); for (const s of [-1, 1]) f.box(0.18, 1.4, 0.3, s * 0.95, 0.72, z, '#5b636b'); }
  f.box(4.4, 0.24, 9.4, 0, 0.12, -1, '#a9a59b');
  f.cyl(R - 0.1, 0.1, 0, y, -5.16, '#4a5058', { rx: Math.PI / 2, seg: 28 });
  const m = f.mesh(); m.scale.setScalar(1.25); return wrap(m, [5.5, 6.2, 11.7]);
});
// ארגז עץ ועליו הספר הסגור
registerProp('book_crate', () => {
  const f = forge().box(0.62, 0.5, 0.46, 0, 0.25, 0, '#9a7043');
  for (const y of [0.06, 0.25, 0.44]) for (const z of [-0.236, 0.236]) f.box(0.66, 0.1, 0.02, 0, y, z, '#b98a54');
  for (const x of [-0.3, 0.3]) f.box(0.05, 0.52, 0.5, x, 0.26, 0, '#7c5630');
  const p = wrap(f.mesh(), [0.66, 0.6, 0.5]), b = makeProp('old_book', {}), d0 = p.dispose;
  b.group.position.y = 0.52; b.group.rotation.y = 0.25; p.group.add(b.group); p.dispose = () => { b.dispose(); d0(); };
  return p;
});
// שולחן קפה עגול בחוץ: שתי כוסות, סוכרייה, ושני כיסאות
registerProp('cafe_table', () => {
  const f = forge(), cyl = (r, h, x, y, z, c, r2 = r) => f.cyl(r, h, x, y, z, c, { r2, seg: 18 });
  cyl(0.37, 0.035, 0, 0.74, 0, '#f4efe4'); cyl(0.035, 0.7, 0, 0.37, 0, '#3d4247'); cyl(0.24, 0.03, 0, 0.015, 0, '#3d4247');
  for (const [x, z] of [[-0.16, 0.08], [0.17, -0.06]]) { cyl(0.075, 0.012, x, 0.764, z, '#ffffff'); cyl(0.032, 0.07, x, 0.805, z, '#ffffff', 0.042); cyl(0.037, 0.004, x, 0.84, z, '#4a2a16'); }
  cyl(0.045, 0.09, 0.02, 0.803, 0.18, '#c0392b'); cyl(0.047, 0.012, 0.02, 0.853, 0.18, '#d9dde0');
  for (const s of [-1, 1]) { const x = s * 0.74; f.box(0.4, 0.035, 0.4, x, 0.45, 0, '#8a2f2a'); f.box(0.035, 0.42, 0.4, x + s * 0.19, 0.68, 0, '#8a2f2a'); for (const a of [-0.17, 0.17]) for (const b of [-0.17, 0.17]) f.box(0.028, 0.44, 0.028, x + a, 0.22, b, '#3d4247'); }
  return wrap(f.mesh(), [1.9, 0.9, 0.75]);
});
registerProp('bikes_row', () => { const f = forge(); for (let i = 0; i < 6; i++) bikeInto(f, (i % 2) * 0.12 - 0.06, 0, -0.9 + i * 0.36, 0.08 * (i % 3 - 1)); return wrap(f.mesh(), [1.1, 0.7, 2.2], { heavy: true }); });
registerProp('bikes_rack', (o = {}) => {
  const f = forge(), n = o.count || 6, W = n * 0.55;
  f.bar([-W / 2, 0.5, -0.25], [W / 2, 0.5, -0.25], 0.022, '#9aa1a6'); f.bar([-W / 2, 0.06, -0.25], [W / 2, 0.06, -0.25], 0.022, '#9aa1a6');
  for (const x of [-W / 2, 0, W / 2]) f.bar([x, 0, -0.25], [x, 0.5, -0.25], 0.022, '#9aa1a6');
  for (let i = 0; i < n; i++) if (i !== (o.missing ?? 3)) bikeInto(f, -W / 2 + 0.28 + i * 0.55, 0, 0.12, Math.PI / 2);
  return wrap(f.mesh(), [W, 0.7, 1.1]);
});
registerProp('bolt_cutter', () => wrap(forge().bar([-0.05, 0.03, 0.3], [0.012, 0.03, -0.08], 0.013, '#c0392b').bar([0.05, 0.03, 0.3], [-0.012, 0.03, -0.08], 0.013, '#c0392b').box(0.022, 0.022, 0.12, 0.012, 0.03, -0.14, '#8d949b', { ry: 0.12 }).box(0.022, 0.022, 0.12, -0.012, 0.03, -0.14, '#8d949b', { ry: -0.12 }).cyl(0.022, 0.03, 0, 0.03, -0.08, '#55595e').mesh(), [0.14, 0.05, 0.5]));

// המכולה: 6.1×2.6×2.44, הדלתות ב-+Z המקומי (מול מי שעומד). open(k) — קודם המנעול נופל, אחר כך שתי הדלתות
registerProp('container_big', (o = {}) => {
  const W = 2.44, H = 2.6, L = 6.1, col = o.color || '#b23b2e', dk = '#7a241b', f = forge();
  f.box(W, 0.16, L, 0, 0.08, 0, '#2b2f33').box(0.07, H - 0.2, L, -W / 2 + 0.035, H / 2 + 0.05, 0, col).box(0.07, H - 0.2, L, W / 2 - 0.035, H / 2 + 0.05, 0, col).box(W, 0.07, L, 0, H - 0.035, 0, col).box(W, H - 0.2, 0.07, 0, H / 2 + 0.05, -L / 2 + 0.035, col).box(W - 0.14, 0.03, L - 0.1, 0, 0.18, 0, '#8a6a45');
  for (let z = -L / 2 + 0.25; z < L / 2 - 0.1; z += 0.3) for (const x of [-W / 2 - 0.015, W / 2 + 0.015]) f.box(0.04, H - 0.4, 0.14, x, H / 2 + 0.02, z, dk);
  for (const x of [-W / 2 + 0.07, W / 2 - 0.07]) for (const z of [-L / 2 + 0.07, L / 2 - 0.07]) f.box(0.16, H, 0.16, x, H / 2, z, '#3a1c17');
  // 20 האופניים (~25 מ"ש) נבנים רק כשהמכולה נפתחת: כמה בכל צעד בזמן שהמנעול נופל, ולכל המאוחר כשהדלת זזה
  let fb = forge(), nb = 0, bikes = null; const load = (n) => { if (bikes) return; for (const e = Math.min(20, nb + n); nb < e; nb++) { const i = nb; bikeInto(fb, (i % 2 ? 0.52 : -0.52), 0.2 + Math.floor(i / 10) * 0.86, L / 2 - 1.1 - (i % 10 >> 1) * 0.72, Math.PI / 2 + (i % 3 - 1) * 0.05); } if (nb === 20) { bikes = fb.mesh(); fb = null; bikes.visible = false; p.group.add(bikes); } };
  f.box(2.1, 0.04, 4.2, 0, 1.03, 0.2, '#a9865a');
  const p = wrap(f.mesh(), [W, H, L], { heavy: true, hand: 1.25, reach: L / 2 + 0.5, inside: { x: 0, y: 1.1, z: L / 2 - 1 }, focus: { x: 0, y: 1.3, z: L / 2 } });
  const num = board(1.0, 0.42, 384, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); text(g, o.number || '118', w / 2, h / 2, 130, '#fff4dc', 900, 'ltr'); });
  const doors = [-1, 1].map((sd) => {
    const d = new THREE.Group(), q = forge().box(W / 2 - 0.03, H - 0.28, 0.07, (-sd * W) / 4, 0, 0, col);
    for (const x of [0.32, 0.88]) q.bar([-sd * x, -H / 2 + 0.2, 0.06], [-sd * x, H / 2 - 0.2, 0.06], 0.02, '#c3c9ce');
    q.box(0.3, 0.05, 0.05, -sd * 0.9, -0.15, 0.09, '#c3c9ce');
    d.add(q.mesh()); d.position.set((sd * W) / 2, H / 2 + 0.05, L / 2 + 0.02); p.group.add(d); return d;
  });
  num.position.set(-W / 4 - 0.0, 0.62, 0.045); doors[1].add(num);
  const lock = forge().box(0.12, 0.13, 0.05, 0, 0, 0, '#9a5a2a').torus(0.045, 0.012, 0, 0.09, 0, '#7d868c').mesh(); lock.position.set(0, 1.2, L / 2 + 0.15); p.group.add(lock);
  // סגורה: הגוף, הדלתות והמנעול הם רשת אחת (קריאת ציור אחת, ועוד המספר). מהרגע שהמנעול נופל — החלקים עצמם
  const parts = [p.group.children[0], ...doors.map((d) => d.children[0]), lock], shut = new THREE.Mesh(undefined, parts[0].material); shut.castShadow = shut.receiveShadow = true;
  const pack = () => { p.group.updateMatrixWorld(true); const inv = p.group.matrixWorld.clone().invert(), l = parts.map((m) => m.geometry.clone().applyMatrix4(inv.clone().multiply(m.matrixWorld))), g = mergeGeometries(l, false); for (const x of l) x.dispose(); return g; };
  doors[0].rotation.y = doors[1].rotation.y = 0; { const g = pack(); if (g) { shut.geometry = shut.userData.geo = g; p.group.add(shut); } }
  num.userData.thin = true; // לוח צמוד לדלת: בלי צל משלו (actions/props.js)
  p.open = (k) => {
    const a = Math.min(1, k / 0.3), b = Math.max(0, (k - 0.35) / 0.65), one = !(k > 0) && !!shut.parent; shut.visible = one; for (const m of parts) m.visible = !one;
    lock.position.y = 1.2 - 1.12 * a * a; lock.rotation.z = a * 1.3;
    doors[0].rotation.y = -b * 1.9; doors[1].rotation.y = b * 1.9; if (k > 0) load(b > 0 ? 20 : 2); if (bikes) bikes.visible = b > 0; // מאחורי דלתות סגורות לא מציירים אותם (23 אלף משולשים, ועוד פעם בצל)
  };
  p.open(o.opened ? 1 : 0);
  return p;
});

// ---------- קו 5 ----------
registerProp('bench_line', (o = {}) => {
  const f = forge().box(1.9, 0.07, 0.46, 0, 0.46, 0, '#8a6440').box(1.9, 0.34, 0.06, 0, 0.78, -0.22, '#8a6440');
  for (const x of [-0.8, 0.8]) f.box(0.07, 0.95, 0.07, x, 0.47, -0.22, '#23405f').box(0.07, 0.44, 0.07, x, 0.22, 0.18, '#23405f');
  if (o.cap) f.cyl(0.13, 0.08, 0.62, 0.53, 0, '#23405f', { r2: 0.145 }).box(0.18, 0.015, 0.12, 0.62, 0.5, 0.14, '#15233a');
  const p = wrap(f.mesh(), [1.9, 0.95, 0.5]);
  const t = board(0.62, 0.12, 384, (g, w, h) => { g.fillStyle = '#c8a24a'; g.fillRect(0, 0, w, h); text(g, o.text || 'שמור לנוסעי קו 5', w / 2, h / 2, 40, '#2a2118', 900); });
  t.position.set(0, 0.8, -0.186); p.group.add(t);
  return p;
});
// תמרור תחנה על עמוד: עיגול עם 5 ולוח
registerProp('mega_sticker', () => { const p = wrap(null, [1.5, 0.5, 0.02]); p.group.add(board(1.5, 0.46, 512, (g, w, h) => { g.fillStyle = '#f7f7f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#b3131b'; g.fillRect(8, 8, w - 16, h - 16); text(g, 'מגה־מוטורס', w / 2, h * 0.42, h * 0.42, '#ffffff', 900); text(g, 'בחינם? אצלנו? כן.', w / 2, h * 0.78, h * 0.2, '#ffe08a', 700); })); return p; });
// הצידנית על שולחן נמוך: המכסה נפתח, ובפנים קרח כחול וקופסה לבנה
registerProp('cooler_table', () => {
  const f = forge().box(0.8, 0.04, 0.5, 0, 0.46, 0, '#8a5f38'); for (const x of [-0.34, 0.34]) for (const z of [-0.18, 0.18]) f.box(0.05, 0.44, 0.05, x, 0.22, z, '#6d4826');
  for (const s of [-1, 1]) { f.box(0.03, 0.26, 0.3, s * 0.205, 0.61, 0, '#2f7fb8'); f.box(0.44, 0.26, 0.03, 0, 0.61, s * 0.135, '#2f7fb8'); }
  f.box(0.38, 0.12, 0.24, 0, 0.55, 0, '#9fdcff').box(0.2, 0.09, 0.13, 0.02, 0.655, 0, '#ffffff').box(0.07, 0.004, 0.022, 0.02, 0.702, 0, '#d2342a').box(0.022, 0.004, 0.07, 0.02, 0.702, 0, '#d2342a');
  const p = wrap(f.mesh(), [0.8, 0.8, 0.5], { focus: { x: 0, y: 0.66, z: 0 } }), lid = new THREE.Group(), m = forge().box(0.45, 0.07, 0.31, 0, 0.035, 0.155, '#f4f7fa').box(0.28, 0.025, 0.03, 0, 0.085, 0.155, '#c9ccd1').mesh();
  lid.position.set(0, 0.74, -0.155); lid.add(m); p.group.add(lid); p.open = (k) => { lid.rotation.x = -1.9 * Math.min(1, k * 1.2); };
  return p;
});
// גדר עץ נמוכה: חצי מטר, שש שנים
registerProp('half_fence', () => { const f = forge(); for (let i = 0; i < 17; i++) f.box(0.12, 0.5 + 0.04 * (i % 3), 0.03, -3.2 + i * 0.4, 0.26, 0, i % 5 === 2 ? '#c9b48e' : '#d8c6a2', { rz: (i % 4 - 1.5) * 0.03 }); for (const y of [0.16, 0.38]) f.box(6.7, 0.06, 0.03, 0, y, -0.03, '#a98a5c'); return wrap(f.mesh(), [6.7, 0.55, 0.12]); });
registerProp('stop_sign', (o = {}) => {
  const f = forge().cyl(0.04, 2.7, 0, 1.35, 0, '#6c757c').cyl(0.16, 0.06, 0, 0.03, 0, '#3b3f44').box(1.2, 0.94, 0.03, 0, o.signY || 2.2, 0, '#4a525a');
  const p = wrap(f.mesh(), [1.2, 2.75, 0.12]);
  const t = board(1.16, 0.9, 768, (g, w, h) => {
    g.fillStyle = '#23405f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffd23f'; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(w * 0.84, h * 0.27, h * 0.16, 0, TAU); g.fill(); text(g, '5', w * 0.84, h * 0.28, h * 0.25, '#23405f', 900, 'ltr');
    text(g, o.text || 'התחנה האחרונה', w * 0.385, h * 0.28, h * 0.105, '#ffffff', 900);
    const words = String(o.sub || '').split(' '); let a = '', b = ''; for (const x of words) if ((a + x).length < 20 && !b) a += x + ' '; else b += x + ' ';
    text(g, a.trim(), w / 2, h * 0.62, h * 0.12, '#ffe9a8', 700); text(g, b.trim(), w / 2, h * 0.79, h * 0.12, '#ffe9a8', 700);
  }, { e: 0.12, ds: false });
  t.position.set(0, 2.2, 0.05); p.group.add(t);
  return p;
});

// ---------- התחנה האחרונה ----------
const chalk = (g, w, h, mode) => {
  g.strokeStyle = '#f7f3e6'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round';
  const line = (...p) => { g.beginPath(); g.moveTo(p[0] * w, p[1] * h); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i] * w, p[i + 1] * h); g.stroke(); };
  const man = (x, y, s) => { g.beginPath(); g.arc(x * w, (y - 0.2 * s) * h, 0.05 * s * h, 0, TAU); g.stroke(); line(x, y - 0.15 * s, x, y); line(x, y, x - 0.03 * s, y + 0.12 * s); line(x, y, x + 0.03 * s, y + 0.12 * s); line(x - 0.05 * s, y - 0.06 * s, x + 0.05 * s, y - 0.1 * s); };
  if (mode === 'house') { line(0.12, 0.8, 0.12, 0.45, 0.3, 0.25, 0.48, 0.45, 0.48, 0.8, 0.12, 0.8); line(0.26, 0.8, 0.26, 0.6, 0.35, 0.6, 0.35, 0.8); g.strokeStyle = '#ffd76a'; line(0.18, 0.5, 0.24, 0.5); } else { line(0.06, 0.72, 0.06, 0.4, 0.44, 0.4, 0.52, 0.56, 0.52, 0.72, 0.06, 0.72); line(0.02, 0.86, 0.58, 0.86); for (const x of [0.15, 0.3, 0.44]) { g.beginPath(); g.arc(x * w, 0.78 * h, 0.05 * h, 0, TAU); g.stroke(); } g.strokeStyle = '#ffd76a'; line(0.12, 0.48, 0.2, 0.48); line(0.27, 0.48, 0.35, 0.48); }
  g.strokeStyle = '#a8d8ff'; man(0.7, 0.68, 1.25); g.strokeStyle = '#ffc2a0'; man(0.83, 0.74, 0.8);
  text(g, '18:25', w * 0.74, h * 0.16, h * 0.15, '#f7f3e6', 700, 'ltr');
};
registerProp('chalk_drawing', (o = {}) => {
  const f = forge().box(1.3, 1.6, 0.1, 0, 0.8, 0, '#4a4f55').box(1.4, 0.08, 0.2, 0, 0.04, 0, '#33373c'), p = wrap(f.mesh(), [1.4, 1.6, 0.2], { focus: { x: 0, y: 1.0, z: 0.1 } });
  const t = board(1.2, 0.9, 512, (g, w, h) => { g.fillStyle = '#4a4f55'; g.fillRect(0, 0, w, h); chalk(g, w, h, o.drawing); if (o.text) text(g, o.text, w * 0.3, h * 0.14, h * 0.1, '#ffd76a', 700); }, { e: 0.18 });
  t.position.set(0, 1.0, 0.056); p.group.add(t);
  return p;
});
registerProp('kids_bench', (o = {}) => {
  const f = forge().box(1.3, 0.06, 0.36, 0, 0.32, 0, '#e2b53a').box(1.3, 0.26, 0.05, 0, 0.56, -0.17, '#2f7fae');
  for (const x of [-0.55, 0.55]) f.box(0.07, 0.68, 0.06, x, 0.34, -0.17, '#c4452a').box(0.07, 0.3, 0.06, x, 0.15, 0.13, '#c4452a');
  const p = wrap(f.mesh(), [1.3, 0.7, 0.42]);
  const t = board(0.9, 0.2, 512, (g, w, h) => { g.fillStyle = '#2f7fae'; g.fillRect(0, 0, w, h); text(g, o.text || 'הספסל של דודי', w / 2, h / 2, 68, '#fff4dc', 900); });
  t.position.set(0, 0.57, -0.142); p.group.add(t);
  return p;
});
registerProp('kid_bag', () => wrap(forge().box(0.3, 0.36, 0.15, 0, 0.18, 0, '#2f6fb0').box(0.24, 0.15, 0.05, 0, 0.12, 0.09, '#f3d36a').box(0.05, 0.05, 0.02, -0.06, 0.13, 0.125, '#c4452a').box(0.05, 0.05, 0.02, 0.03, 0.13, 0.125, '#c4452a').torus(0.045, 0.01, 0, 0.38, 0, '#1f4a7a').mesh(), [0.3, 0.42, 0.2]));

// ---------- גמ"ח הרכבים ----------
registerProp('battery', () => wrap(forge().box(0.3, 0.2, 0.18, 0, 0.1, 0, '#23272c').box(0.3, 0.03, 0.18, 0, 0.215, 0, '#c4452a').cyl(0.018, 0.04, -0.1, 0.25, 0.04, '#c9ccd1').cyl(0.018, 0.04, 0.1, 0.25, 0.04, '#c9ccd1').box(0.2, 0.02, 0.02, 0, 0.27, 0, '#1b1c1e').mesh(), [0.3, 0.28, 0.18], { heavy: true }));
// לוח עם תיבת מפתחות
registerProp('key_board', (o = {}) => {
  const f = forge().box(0.08, 2.1, 0.08, -0.85, 1.05, 0, '#6b4a2a').box(0.08, 2.1, 0.08, 0.85, 1.05, 0, '#6b4a2a').box(1.9, 0.08, 0.3, 0, 2.12, 0, '#6b4a2a').box(0.5, 0.3, 0.14, 0, 0.82, 0.04, '#2f5f93').box(1.62, 0.05, 0.05, 0, 0.6, 0, '#6b4a2a');
  for (const x of [-0.14, 0, 0.14]) f.torus(0.022, 0.005, x, 0.84, 0.13, '#c8a24a').box(0.01, 0.06, 0.006, x, 0.79, 0.13, '#c8a24a');
  const p = wrap(f.mesh(), [1.9, 2.2, 0.3]);
  const t = board(1.6, 0.95, 768, (g, w, h) => { g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2f5f93'; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20); text(g, o.text || 'גמ"ח אברהם', w / 2, h * 0.38, h * 0.26, '#1d2b45', 900); text(g, o.sub || 'קח. תחזיר מלא.', w / 2, h * 0.74, h * 0.15, '#2f5f93', 700); }, { e: 0.1 });
  t.position.set(0, 1.55, 0.05); p.group.add(t);
  return p;
});
// אותיות על דופן הרכב: open(k) — הצבע יורד והאותיות נגלות
registerProp('old_letters', (o = {}) => {
  const p = wrap(null, [1.7, 0.6, 0.02], { flat: true, focus: { x: 0, y: 0.3, z: 0 } });
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 256;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  let last = -1;
  p.open = (k) => {
    const q = Math.round(k * 24); if (q === last) return; last = q;
    const g = cv.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, 768, 256); g.fillStyle = '#e9e4d4'; g.fillRect(0, 0, 768, 256);
    text(g, 'גמ"ח אברהם', 384, 104, 112, '#1f3a63', 900); text(g, 'קח. תחזיר מלא.', 384, 204, 54, '#7a2f2a', 700);
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; g.beginPath();
    for (let i = 0; i < q * 3; i++) { const x = (i * 197) % 768, y = (i * 83) % 256; g.moveTo(x + 90, y); g.ellipse(x, y, 90, 46, (i % 5) * 0.3, 0, TAU); }
    g.fill(); tex.needsUpdate = true;
  };
  p.open(o.opened ? 1 : 0);
  const m = plane(1.7, 0.57, tex, { ds: true, transparent: true, r: 0.8 }); m.position.y = 0.3; p.group.add(m);
  return p;
});
// ---------- התרופה מהאוויר ----------
registerProp('cooler', () => wrap(forge().box(0.42, 0.26, 0.28, 0, 0.13, 0, '#2f7fb8').box(0.44, 0.07, 0.3, 0, 0.295, 0, '#f4f7fa').box(0.3, 0.025, 0.03, 0, 0.36, 0, '#c9ccd1').box(0.1, 0.1, 0.01, 0, 0.14, 0.145, '#ffffff').box(0.07, 0.02, 0.012, 0, 0.14, 0.15, '#d2342a').box(0.02, 0.07, 0.012, 0, 0.14, 0.15, '#d2342a').mesh(), [0.44, 0.37, 0.3]));
// H מסדינים על העשב: שלושה סדינים, חצי לבנים וחצי בפסים (צד אחד קצת עקום), ואבנים בפינות
registerProp('sheet_h', () => {
  const f = forge(), sheet = (x, z, w, l, ry, striped) => {
    const c = Math.cos(ry), s = Math.sin(ry), n = Math.max(1, Math.round(l / 0.5));
    for (let i = 0; i < n; i++) { const o = -l / 2 + (i + 0.5) * (l / n); f.box(w, 0.03, l / n, x + o * s, 0.05 + 0.012 * Math.sin(i * 1.7), z + o * c, striped && i % 2 ? '#3f7fbf' : '#f7f5ee', { ry }); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const u = a * (w / 2 - 0.12), v = b * (l / 2 - 0.12); f.box(0.24, 0.16, 0.2, x + u * c + v * s, 0.12, z - u * s + v * c, '#8d8678', { ry: a * b }); }
  };
  sheet(-1.7, 0, 1.2, 6.4, 0, false); sheet(1.8, 0.1, 1.2, 6.2, 0.09, true); sheet(-0.55, 0, 1.15, 1.5, Math.PI / 2, false); sheet(0.75, 0.05, 1.15, 1.4, Math.PI / 2, true);
  return wrap(f.mesh(), [5, 0.2, 6.6], { flat: true });
});
// המנחת שנשאר: משטח עגול, H שחציו בפסים, ארבעה פנסים
registerProp('hill_pad', () => {
  const f = forge().cyl(5.4, 0.12, 0, 0.0, 0, '#6d7378', { seg: 40 }).cyl(5.0, 0.125, 0, 0.004, 0, '#4b5157', { seg: 40 });
  for (let i = 0; i < 40; i++) { const a = (i * TAU) / 40; if (i % 2) f.box(0.5, 0.02, 0.18, Math.cos(a) * 4.7, 0.075, Math.sin(a) * 4.7, '#f2c21b', { ry: -a + Math.PI / 2 }); }
  f.box(0.6, 0.02, 4.2, -1.2, 0.078, 0, '#f7f5ee'); for (let i = 0; i < 8; i++) f.box(0.6, 0.02, 0.53, 1.2, 0.078, -1.84 + i * 0.527, i % 2 ? '#3f7fbf' : '#f7f5ee'); f.box(1.1, 0.02, 0.6, -0.45, 0.079, 0, '#f7f5ee').box(1.1, 0.02, 0.6, 0.55, 0.079, 0, '#3f7fbf');
  for (const [x, z] of [[4.3, 4.3], [-4.3, 4.3], [4.3, -4.3], [-4.3, -4.3]]) f.cyl(0.09, 0.34, x, 0.17, z, '#33383d').cyl(0.1, 0.09, x, 0.38, z, '#ffd76a');
  return wrap(f.mesh(), [10.8, 0.45, 10.8]);
});
registerProp('clothesline', () => {
  const f = forge(); for (const x of [-2.4, 2.4]) f.cyl(0.05, 2.0, x, 1.0, 0, '#7a5535').box(0.06, 0.06, 0.8, x, 1.95, 0, '#7a5535');
  for (const z of [-0.3, 0.3]) f.bar([-2.4, 1.95, z], [2.4, 1.95, z], 0.008, '#e9e4d4');
  f.box(1.7, 1.25, 0.02, -1.15, 1.32, 0.3, '#f7f5ee'); for (let i = 0; i < 6; i++) f.box(0.28, 1.25, 0.02, 0.45 + i * 0.28, 1.32, -0.3, i % 2 ? '#3f7fbf' : '#f7f5ee');
  return wrap(f.mesh(), [4.9, 2.05, 0.8]);
});
export const PROPS_B = true;
