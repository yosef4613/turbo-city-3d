// תפאורת הסיום (m30): רשת אחת מהרבה קופסאות צבועות, שלטי בד, שערים, שערי נורות, חיצים וסרט הסיום. הכול מצויר בקוד, בלי אורות חיים.
// שחרור: הגאומטריה והטקסטורות רשומות ב-userData.own — גם sceneGroup.dispose וגם drop() כאן מנקים אותן.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundY } from './ch56_kit.js';

let MAT = null;
const setMat = () => MAT || (MAT = new THREE.MeshBasicMaterial({ vertexColors: true }));
const BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
BOX.deleteAttribute('uv');
const SHADE = [0.82, 0.7, 1, 0.45, 0.9, 0.75]; // הצללה קבועה לפי הפאה

export function batch() {
  const list = [], c = new THREE.Color(), e = new THREE.Euler(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), m4 = new THREE.Matrix4();
  const B = {
    // מרכז, מידות, צבע, סיבוב סביב Y, זוהר (0 — צבע לילה רגיל), סיבוב Z, סיבוב X
    box(x, y, z, w, h, l, color, ry = 0, glow = 0, rz = 0, rx = 0) {
      const g = BOX.clone();
      g.applyMatrix4(m4.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), s.set(w, h, l)));
      c.set(color);
      const n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const k = glow || 0.42 * SHADE[Math.floor(i / 6)]; a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      list.push(g);
      return B;
    },
    mesh() {
      if (!list.length) return null;
      const g = mergeGeometries(list, false), m = new THREE.Mesh(g, setMat());
      for (const o of list) o.dispose();
      m.userData.own = [g]; m.userData.shadow = false; m.castShadow = m.receiveShadow = false;
      return m;
    },
  };
  return B;
}
export function drop(o) { o.removeFromParent(); o.traverse((q) => { for (const x of q.userData.own || []) x.dispose(); q.userData.own = null; }); }

// שלט בד מצויר בקנבס, קריא משני הצדדים
export function banner(title, sub, w, h, bg = '#16305c') {
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = Math.round((1024 * h) / w);
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, q = H / 10;
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (let r = 0; r < 2; r++) for (let i = 0; i < W / q; i++) { g.fillStyle = (i + r) % 2 ? '#f7f4ea' : '#15171c'; g.fillRect(i * q, r * q, q, q); g.fillRect(i * q, H - (2 - r) * q, q, q); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  const font = getComputedStyle(document.documentElement).getPropertyValue('--tc-font') || 'Arial, sans-serif';
  const fit = (t, px, y, col) => { do { g.font = `900 ${px}px ${font}`; px -= 4; } while (g.measureText(t).width > W * 0.9 && px > 20); g.fillStyle = col; g.fillText(t, W / 2, y); };
  if (sub) { fit(title, H * 0.34, H * 0.41, '#ffd66b'); fit(sub, H * 0.2, H * 0.68, '#ffffff'); } else fit(title, H * 0.42, H * 0.52, '#ffd66b');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.MeshBasicMaterial({ map: tex }), grp = new THREE.Group();
  for (const s of [1, -1]) { const geo = new THREE.PlaneGeometry(w, h), o = new THREE.Mesh(geo, m); o.position.z = s * 0.06; if (s < 0) o.rotation.y = Math.PI; o.userData.own = [geo]; grp.add(o); }
  grp.userData.own = [tex, m];
  return grp;
}

// שער על כל רוחב הכביש: שני מגדלי מסבך, קורות, שלט ושורות נורות. at.h — כיוון הנסיעה
export function gantry(E, at, half, title, sub) {
  const G = new THREE.Group(), B = batch(), y0 = groundY(E, at.x, at.z), X = half + 0.9, H = 6.6;
  for (const s of [-1, 1]) {
    const g = groundY(E, at.x + Math.cos(at.h) * X * s, at.z + Math.sin(at.h) * X * s) - y0;
    for (const [a, b] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) B.box(s * X + a, (H + g) / 2, b, 0.1, H - g, 0.1, '#c9d2dc');
    for (let i = 0; i < 6; i++) B.box(s * X, g + 0.6 + i * 1.05, 0.3, 1.15, 0.07, 0.07, '#aeb8c4', 0, 0, i % 2 ? 0.8 : -0.8);
    B.box(s * X, g + 0.2, 0, 1.3, 0.4, 1.3, '#d8412f'); B.box(s * X, H + 0.25, 0, 0.5, 0.5, 0.5, '#fff0c0', 0, 1.5);
  }
  for (const z of [0.3, -0.3]) B.box(0, H, z, X * 2, 0.12, 0.12, '#c9d2dc');
  B.box(0, H - 2.3, 0, X * 2, 0.1, 0.1, '#c9d2dc');
  const n = Math.round(X * 4);
  for (let i = 0; i <= n; i++) for (const z of [-0.36, 0.36]) B.box(-X + (i / n) * X * 2, H + 0.16, z, 0.13, 0.13, 0.13, i % 2 ? '#ffd873' : '#fff6d8', 0, 1.6);
  G.add(B.mesh());
  const s = banner(title, sub, X * 2 - 1.4, 2.0);
  s.position.set(0, H - 1.15, 0); G.add(s);
  G.position.set(at.x, y0, at.z); G.rotation.y = -at.h;
  return G;
}
// קו משובץ על הכביש
export function checker(E, at, half) {
  const B = batch(), c = 0.55, n = Math.floor((half * 2) / c);
  for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) B.box((i - (n - 1) / 2) * c, 0.035, (r - 1) * c, c, 0.02, c, (i + r) % 2 ? '#f2f0e8' : '#17181b', 0, 0.6);
  const m = B.mesh(); m.position.set(at.x, groundY(E, at.x, at.z), at.z); m.rotation.y = -at.h;
  return m;
}
// שערי נורות על גשר: from..to — הקטע, השערים a..b מתוך n
export function arches(E, line, from, to, a, b, n) {
  const B = batch(), q0 = line.at(from + ((a + 0.5) / n) * (to - from)), y0 = groundY(E, q0.x, q0.z), COL = ['#ffd873', '#ff7a5c', '#7fd0ff', '#8ff0a8'];
  for (let i = a; i < b; i++) {
    const p = line.at(from + ((i + 0.5) / n) * (to - from)), y = groundY(E, p.x, p.z) - y0, R = line.half(from) + 0.3, H = 6.2;
    const put = (r, h, w, hh, c, glow) => B.box(p.x - q0.x + Math.cos(p.h) * r, y + h, p.z - q0.z + Math.sin(p.h) * r, w, hh, 0.12, c, -p.h, glow);
    for (const sd of [-1, 1]) { put(sd * R, H * 0.32, 0.14, H * 0.64, '#8e98a6'); for (let j = 0; j < 7; j++) put(sd * R, 0.8 + j * 0.5, 0.16, 0.16, COL[(i + j) % 4], 1.6); }
    for (let j = 0; j <= 26; j++) { const u = (j / 26) * Math.PI; put(-Math.cos(u) * R, H * 0.64 + Math.sin(u) * H * 0.42, 0.2, 0.2, COL[(i + (j >> 1)) % 4], 1.7); }
  }
  const m = B.mesh(); m.position.set(q0.x, y0, q0.z);
  return m;
}
// שלטי חיצים בצד החיצוני של פנייה חדה
export function chevrons(E, line, c) {
  const B = batch(), a = line.at(c.s), y0 = groundY(E, a.x, a.z), out = -c.dir, half = line.half(c.s);
  for (let i = 0; i < 4; i++) {
    const p = line.at(c.s - 4 + i * 5, out * (half + 1.2));
    if (E.api('city').onRoad(p.x, p.z)) continue;
    // פונה אל הנהג שמגיע
    const f = a.h, y = groundY(E, p.x, p.z) - y0, x = p.x - a.x, z = p.z - a.z, bx = -Math.sin(f) * 0.07, bz = Math.cos(f) * 0.07, rx = Math.cos(f), rz = Math.sin(f);
    B.box(x, y + 0.45, z, 0.12, 0.9, 0.12, '#8e98a6', -f); B.box(x, y + 1.35, z, 1.5, 1.0, 0.08, '#c4261d', -f, 0.75);
    for (const q of [-0.32, 0.22]) for (const up of [1, -1]) B.box(x + rx * q * c.dir + bx, y + 1.35 + up * 0.18, z + rz * q * c.dir + bz, 0.15, 0.52, 0.06, '#fff7ea', -f, 1.1, up * c.dir * 0.72);
  }
  const m = B.mesh(); if (m) m.position.set(a.x, y0, a.z);
  return m;
}
// סרט הסיום: שני חצאים על עמודי השער, נקרעים באמצע. cut() · tick(dt)
export function makeRibbon(E, a, half) {
  const root = new THREE.Group(), y = groundY(E, a.x, a.z), W = half + 0.5, parts = [];
  for (const sd of [-1, 1]) {
    const B = batch(), g = new THREE.Group();
    for (let i = 0; i < 12; i++) B.box((-sd * (i + 0.5) * W) / 12, 0, 0, W / 12, 0.3, 0.03, i % 2 ? '#f6f1e4' : '#e0301e', 0, 0.85);
    g.add(B.mesh()); g.position.set(a.x + Math.cos(a.h) * W * sd, y + 1.05, a.z + Math.sin(a.h) * W * sd); g.rotation.set(0, -a.h, 0, 'YXZ');
    root.add(g); parts.push({ g, sd });
  }
  const R = {
    root, torn: 0,
    cut() { if (!R.torn) R.torn = 0.001; },
    tick(dt) {
      if (!R.torn || R.torn > 3) return;
      const u = (R.torn += dt);
      for (const q of parts) { q.g.rotation.y = -a.h - q.sd * Math.min(1.35, u * 5) * (1 + 0.12 * Math.sin(u * 13) * Math.exp(-u)); q.g.rotation.z = q.sd * Math.min(1.1, Math.max(0, u - 0.35) * 1.5); }
    },
  };
  return R;
}
