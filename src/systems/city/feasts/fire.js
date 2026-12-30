// האש של המדורות (ל"ג בעומר): לשונות אש רכות, זוהר על החול וניצוצות — חלקיקים מקנבס, כמו traffic/fire.js, אבל כל המדורות ברשת אחת
// (קריאת ציור אחת). החומר זהה בהגדרותיו לאלומת המגדלור (landmarks.js), ולכן אין תוכנית שיידר חדשה. בלי אור חי.
import * as THREE from 'three';

const TONGUE = 26, SPARK = 12, N = TONGUE + SPARK + 2; // לכל מדורה; ועוד זוהר על הקרקע והילה
const CELLS = 4; // לשון בהירה · לשון אדומה · זוהר רך · ניצוץ
const fr = (x) => x - Math.floor(x), h1 = (n) => fr(Math.sin(n * 127.1 + 11.7) * 43758.5453);

let tex = null;
function texture() {
  if (tex || typeof document === 'undefined') return tex;
  const S = 128, c = document.createElement('canvas'); c.width = S * CELLS; c.height = S;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, S); g.globalCompositeOperation = 'lighter';
  const blob = (x, y, r, col, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(0.5, `rgba(${col},${a * 0.45})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  // לשון: עיגולים רכים שהולכים וקטנים כלפי מעלה, על קו מתפתל
  const tongue = (k, body, core) => { for (let i = 0; i < 26; i++) { const t = i / 25, x = S * (k + 0.5) + Math.sin(t * 5 + k * 2) * 7 * t, y = S * (0.76 - t * 0.66), r = S * (0.21 * Math.pow(1 - t, 0.75) + 0.025); blob(x, y, r, body, 0.2); if (t < 0.62) blob(x, y + 6, r * 0.55, core, 0.2 * (1 - t)); } };
  tongue(0, '255,112,20', '255,226,130'); tongue(1, '214,52,10', '255,130,34');
  blob(S * 2.5, S * 0.5, S * 0.49, '255,120,36', 0.6); blob(S * 3.5, S * 0.5, S * 0.3, '255,190,90', 1);
  tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** fires: [{ x, y, z, k }] (k — גודל המדורה) → רשת אחת; mesh.userData.step(t, cam) בכל פריים שבו היא נראית */
export function createBonfires(fires) {
  const n = fires.length * N, P = new Float32Array(n * 12), T = new Float32Array(n * 8), I = new Uint16Array(n * 6), ox = fires[0].x, oy = fires[0].y, oz = fires[0].z;
  for (let i = 0; i < n; i++) {
    const j = i % N, c = j < 2 ? 2 : j < 2 + TONGUE ? (j % 3 === 0 ? 1 : 0) : 3, a = c / CELLS + 0.004, b = (c + 1) / CELLS - 0.004, flip = j % 2;
    T.set([flip ? b : a, 0.01, flip ? a : b, 0.01, flip ? a : b, 0.99, flip ? b : a, 0.99], i * 8); I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }
  const g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(P, 3); pos.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', pos); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, map: texture() });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'feast-fire'; mesh.position.set(ox, oy, oz); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false;
  mesh.castShadow = mesh.receiveShadow = false; mesh.userData.shadow = false; mesh.userData.tcShadowSet = true;
  mesh.userData.free = () => { g.dispose(); mat.dispose(); };
  mesh.userData.step = (t, cam) => {
    let o = 0;
    // מרובע עומד מול המצלמה: מרכז התחתית, רוחב, גובה, והטיה של הקצה (רוח)
    const put = (x, y, z, w, h, rx, rz, lx, lz) => { const a = (w / 2) * rx, b = (w / 2) * rz; P[o] = x - a; P[o + 1] = y; P[o + 2] = z - b; P[o + 3] = x + a; P[o + 4] = y; P[o + 5] = z + b; P[o + 6] = x + a + lx; P[o + 7] = y + h; P[o + 8] = z + b + lz; P[o + 9] = x - a + lx; P[o + 10] = y + h; P[o + 11] = z - b + lz; o += 12; };
    fires.forEach((f, q) => {
      const X = f.x - ox, Y = f.y - oy, Z = f.z - oz, k = f.k, dx = f.x - cam.x, dz = f.z - cam.z, L = Math.hypot(dx, dz) || 1, rx = -dz / L, rz = dx / L, beat = 0.9 + 0.07 * Math.sin(t * 9 + q) + 0.05 * Math.sin(t * 23.7 + q * 3), gust = 0.16 * Math.sin(t * 0.9 + q) + 0.1 * Math.sin(t * 2.3);
      const R = 3.4 * k * beat; P.set([X - R, Y + 0.09, Z - R, X + R, Y + 0.09, Z - R, X + R, Y + 0.09, Z + R, X - R, Y + 0.09, Z + R], o); o += 12;
      put(X, Y - 0.9 * k, Z, 5 * k * beat, 5 * k * beat, rx, rz, 0, 0);
      for (let i = 0; i < TONGUE; i++) {
        const s = q * 97 + i, sp = 0.75 + h1(s) * 0.7, u = fr(t * sp + h1(s + 31)), gen = Math.floor(t * sp + h1(s + 31)), a = h1(s + gen * 7.3) * 6.2832, r = Math.sqrt(h1(s + gen * 3.1)) * 0.78 * k;
        const in1 = 1 - r / (0.95 * k), life = Math.sin(Math.PI * Math.min(1, u * 1.08)), h = (1.0 + 1.75 * in1) * k * (0.35 + 0.65 * life) * beat, w = (0.95 + 0.5 * in1) * k * life * (1 - 0.35 * u);
        put(X + Math.cos(a) * r * (1 - 0.5 * u), Y + (0.02 + u * (0.55 + 0.8 * in1)) * k, Z + Math.sin(a) * r * (1 - 0.5 * u), w, h, rx, rz, gust * h * 0.5, 0.06 * h * Math.sin(t * 5 + i));
      }
      for (let i = 0; i < SPARK; i++) { const s = q * 53 + i + 500, sp = 0.28 + h1(s) * 0.25, u = fr(t * sp + h1(s + 9)), gen = Math.floor(t * sp + h1(s + 9)), a = h1(s + gen * 5.7) * 6.2832, r = 0.5 * k * h1(s + gen), e = 0.1 * (1 - u) * (0.6 + 0.4 * Math.sin(t * 17 + i)); put(X + Math.cos(a) * r + (gust * 2.4 + Math.sin(t * 2 + i) * 0.35) * u * k, Y + (1.3 + u * 4.2) * k, Z + Math.sin(a) * r + Math.cos(t * 1.7 + i) * 0.4 * u * k, e, e, rx, rz, 0, 0); }
    });
    pos.needsUpdate = true;
  };
  return mesh;
}
