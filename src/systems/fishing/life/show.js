// מה שרואים: צידנית, דוכן, והדגים שעוברים אחד־אחד מהצידנית אל הדלפק. משמש את הדוכנים בעולם (places.js), את חנויות הדיג
// שבתוך מבנים (קניון / חנות ברחוב — האובייקטים מתווספים לקבוצה של הפנים) ואת המסירה למטבח.
import * as THREE from 'three';
import { fishMesh as ownFish } from './fishgeo.js';

// דגמי מכונה 86 (models/index.js) — כשקיימים, משתמשים בהם; בלי הקובץ — הדגם שלנו
const MODELS = import.meta.glob ? import.meta.glob('../models/index.js') : {};
let M86 = null;
for (const load of Object.values(MODELS)) load().then((m) => { M86 = m; }).catch(() => {});

// דג בגודל נתון (ס"מ): תמיד לאורך X, ומוקטן/מוגדל לפי תיבת הגבולות (בלי להניח באילו יחידות המודל)
export function makeFish(sp, lenCm) {
  const L = Math.max(0.12, (lenCm || sp.len) / 100);
  if (M86 && M86.fishMesh) {
    try {
      const f = M86.fishMesh(sp.id, lenCm);
      const box = new THREE.Box3().setFromObject(f.group), s = box.getSize(new THREE.Vector3());
      const holder = new THREE.Group(), inner = new THREE.Group();
      inner.add(f.group); holder.add(inner);
      if (s.z > s.x) inner.rotation.y = Math.PI / 2;
      const k = L / Math.max(s.x, s.z, 1e-3); inner.scale.setScalar(k);
      return { group: holder, length: L, swim: (t, v) => f.swim && f.swim(t, v), flop: (t) => f.flop && f.flop(t), still: () => {}, dispose: () => { if (f.dispose) f.dispose(); holder.removeFromParent(); } };
    } catch { /* הדגם שלנו */ }
  }
  return ownFish(sp, lenCm);
}

const MATS = new Map(), SHARED = new Set(); // SHARED — החומרים של mat(), שמותר לאחד
export function mat(color, extra) {
  const k = color + (extra ? JSON.stringify(extra) : '');
  let m = MATS.get(k);
  if (!m) { m = new THREE.MeshLambertMaterial({ color, ...extra }); MATS.set(k, m); if (!extra) SHARED.add(m); }
  return m;
}
export function box(parent, w, h, d, color, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z); m.rotation.y = ry; m.userData.shadow = false; parent.add(m);
  return m;
}
// כל הקופסאות הקבועות של דוכן — לרשת אחת עם צבע לכל קודקוד: קריאת ציור אחת במקום כמעט מאה. לא נוגעים במה שיש לו חומר משלו
// (שלט, רשת, טבעות), במה שמוסתר, ובמה שזז (keep)
let BAKED = null;
export function bake(root, keep = []) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3(), list = [], P = [], Q = [], C = [], I = [];
  (function walk(o) { for (const c of o.children) { if (!c.visible || keep.includes(c)) continue; if (c.isMesh && !c.userData.ownMat && SHARED.has(c.material)) list.push(c); walk(c); } })(root);
  if (list.length < 3) return null;
  for (const m of list) {
    const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, base = P.length / 3, k = m.material.color; M.multiplyMatrices(inv, m.matrixWorld); N.getNormalMatrix(M);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); Q.push(v.x, v.y, v.z); C.push(k.r, k.g, k.b); }
    if (g.index) for (let i = 0; i < g.index.count; i++) I.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) I.push(base + i);
  }
  for (const m of list) { m.geometry.dispose(); m.removeFromParent(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  if (!BAKED) BAKED = new THREE.MeshLambertMaterial({ vertexColors: true });
  const out = new THREE.Mesh(g, BAKED); out.name = 'baked'; out.userData.shadow = false; root.add(out); return out;
}
export function disposeTree(o) {
  if (!o) return;
  o.traverse((n) => { if (n.geometry) n.geometry.dispose(); if (n.userData.ownMat && n.material) { if (n.material.map) n.material.map.dispose(); n.material.dispose(); } });
  o.removeFromParent();
}

// שלט קטן: מלבן עם טקסט מצויר (שתי פנים)
export function signBoard(lines, w = 1.4, h = 0.5, o = {}) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const g = c.getContext('2d');
  g.fillStyle = o.bg || '#6b4a2c'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = o.frame || '#d9b45a'; g.lineWidth = 12; g.strokeRect(8, 8, c.width - 16, c.height - 16);
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const rows = lines.length;
  lines.forEach((t, i) => {
    let px = Math.min(c.height / (rows + 0.6), i === 0 ? 92 : 60);
    g.font = `${i === 0 ? 900 : 700} ${px}px system-ui, Arial`;
    while (px > 16 && g.measureText(t).width > c.width - 50) { px -= 3; g.font = `${i === 0 ? 900 : 700} ${px}px system-ui, Arial`; }
    g.fillStyle = i === 0 ? (o.ink || '#fff4d6') : (o.ink2 || '#d8ecf4');
    g.fillText(t, c.width / 2, c.height * (i + 0.75) / (rows + 0.5));
  });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  m.userData.ownMat = true; m.userData.shadow = false;
  return m;
}

// צידנית פתוחה עם קרח. מקור: מרכז התחתית
export function cooler() {
  const g = new THREE.Group(); g.name = 'cooler';
  const blue = '#1f6fb2', white = '#eef3f5';
  box(g, 0.82, 0.05, 0.46, blue, 0, 0.03, 0);
  for (const s of [-1, 1]) { box(g, 0.82, 0.36, 0.04, blue, 0, 0.22, s * 0.23); box(g, 0.04, 0.36, 0.46, blue, s * 0.41, 0.22, 0); box(g, 0.05, 0.06, 0.18, '#23282e', s * 0.45, 0.3, 0); }
  box(g, 0.86, 0.03, 0.5, white, 0, 0.405, 0).scale.set(1, 1, 0.001); // שפה
  for (let i = 0; i < 26; i++) { const a = (i * 137.5 * Math.PI) / 180, r = ((i * 29) % 10) / 10; const c = box(g, 0.09, 0.06, 0.09, i % 3 ? '#dff2fa' : '#c4e4f2', Math.cos(a) * r * 0.34, 0.31 + (i % 3) * 0.012, Math.sin(a) * r * 0.16, a); c.rotation.z = a * 0.3; }
  const lid = new THREE.Group(); box(lid, 0.86, 0.07, 0.5, white, 0, 0.035, 0.25); box(lid, 0.8, 0.012, 0.44, '#dbe4e8', 0, -0.004, 0.25);
  lid.position.set(0, 0.4, -0.25); lid.rotation.x = -1.9; g.add(lid);
  return g;
}

// ההעברה: fish = [{sp, len}], from/to — נקודות בקואורדינטות של parent. מחזיר {step(dt) → false כשנגמר, dispose()}
export function createTransfer(parent, fish, from, to, o = {}) {
  const root = new THREE.Group(); root.name = 'fish-transfer'; parent.add(root);
  const list = fish.slice(0, 8), dur = 0.62, gap = 0.34, hold = o.hold ?? 2.4;
  const items = list.map((f, i) => {
    const m = makeFish(f.sp, f.len);
    const k = Math.min(1, 0.7 / m.length); m.group.scale.multiplyScalar(k); // דג ענק — מוקטן לדלפק
    root.add(m.group); m.group.visible = false;
    const col = i % 4, row = Math.floor(i / 4);
    const dst = new THREE.Vector3(to.x + (to.ax ?? 1) * (col - 1.5) * 0.02 + (row ? 0.12 : -0.08), to.y + 0.05 + col * 0.012 + row * 0.02, to.z + (col - 1.5) * 0.17 * (to.spread ?? 1));
    return { m, t0: 0.25 + i * gap, dst, landed: false, rot: (i % 2 ? 1 : -1) * 0.12 };
  });
  let t = 0;
  const end = 0.25 + list.length * gap + dur + hold;
  const p = new THREE.Vector3(), a = new THREE.Vector3(from.x, from.y, from.z);
  return {
    root,
    count: items.length,
    step(dt) {
      t += dt;
      for (const it of items) {
        const u = (t - it.t0) / dur;
        if (u < 0) continue;
        it.m.group.visible = true;
        const k = Math.min(1, u), e = k * k * (3 - 2 * k);
        p.copy(a).lerp(it.dst, e); p.y += Math.sin(Math.PI * e) * 0.55;
        it.m.group.position.copy(p);
        it.m.group.rotation.set((1 - e) * 1.2, it.rot + (1 - e) * 1.6, 0);
        if (u < 1.6) it.m.flop(t); else it.m.still();
        // שוכב על הצד על הדלפק
        if (u >= 1) { it.m.group.rotation.x = -Math.PI / 2; if (!it.landed) { it.landed = true; if (o.onLand) o.onLand(); } }
      }
      return t < end;
    },
    dispose() { for (const it of items) it.m.dispose(); disposeTree(root); },
  };
}
