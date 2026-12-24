// הקניון מבחוץ — הכניסה בחזית (landmarks.js · mall()): קיר הזכוכית בולט 1.45 מ' מקו הבניין (FRONT), ולפניו: פתח כניסה עם משקוף זהב,
// הצצה חמה פנימה, שתי כנפי זכוכית עם ידיות שנפתחות כשמתקרבים, לוח "כניסה" מעל הדלת, חופה עם עמודים ושטיח.
// הפתח, הלוח והכנפיים — קנבס אחד וחומר אחד (אותה תוכנית שיידר של דלתות החנויות). נראה עד 260 מ'.
// אותה כניסה בכל צד של הבניין (P.gates): גאומטריה וחומרים משותפים; כניסת צד נראית רק ממי שעומד בצד שלה, עד 150 מ'.
import * as THREE from 'three';
import { FRONT } from './plan.js';
/** קו הסף בחוץ (השחקן נעצר בזכוכית ב-1.77) */
export const SILL = 1.95;
const CW = 1024, CH = 640, IW = 640; // האטלס: 0..IW — הפנים (0..500) והלוח (500..640); IW..CW — הכנף
const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';

const RUG_Y = 0.06;
export function createEntrance(P) {
  const group = new THREE.Group();
  group.name = 'mall-entrance';
  const parts = [];
  const add = (geo, x, y, z) => { geo.translate(x, y, z); parts.push(geo); };
  // חופה (z שלילי — בחוץ)
  add(new THREE.BoxGeometry(14, 0.45, 4.6), 0, 4.65, -2.3);
  for (const x of [-6.6, 6.6]) add(new THREE.CylinderGeometry(0.15, 0.15, 4.45, 10), x, 2.22, -4.1);
  // הפתח: עמודים, משקוף ומפתן שבולטים מהזכוכית
  for (const x of [-2.95, 2.95]) add(new THREE.BoxGeometry(0.5, 4.25, 0.95), x, 2.12, -FRONT - 0.4);
  add(new THREE.BoxGeometry(6.4, 0.95, 0.95), 0, 3.85, -FRONT - 0.4);
  const frameGeo = mergeBoxes(parts);
  const fmat = new THREE.MeshStandardMaterial({ color: 0x1b2a4a, roughness: 0.45, metalness: 0.4 });
    // שטיח ושלט "כניסה" (טקסטורת קנבס קטנה)
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#25083f'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#f2c230'; g.fillRect(0, 112, 512, 8);
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 72px ${FONT}`; g.fillStyle = '#ffffff';
  g.fillText('קניון טורבו', 256, 60);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const smat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.6, roughness: 0.5 });
  const signGeo = new THREE.PlaneGeometry(6.4, 1.6).rotateY(Math.PI).translate(0, 5.1, -4.63);
  const mat2 = new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.95 });
  const rugGeo = new THREE.PlaneGeometry(4.6, 3.2).rotateX(-Math.PI / 2).translate(0, RUG_Y, -FRONT - 2.6);
  // הצצה פנימה + לוח + פסי זהב (רשת אחת), ושתי כנפיים
  const atlas = paint(), gmat = new THREE.MeshBasicMaterial({ map: atlas, transparent: true, side: THREE.DoubleSide, forceSinglePass: true });
  const zF = -FRONT - 0.89, gold = [IW + 4, CH - 30, IW + 20, CH - 20], Q = [];
  Q.push(quad(-2.72, 0.02, 2.72, 3.4, -FRONT - 0.06, [0, 0, IW, 500]), quad(-3.0, 3.44, 3.0, 4.26, zF, [0, 504, IW, 636]));
  for (const x of [-2.95, 2.95]) Q.push(quad(x - 0.07, 0.1, x + 0.07, 3.4, zF, gold));
  Q.push(quad(-3.2, 3.36, 3.2, 3.43, zF, gold), quad(-3.2, 4.27, 3.2, 4.33, zF, gold));
  const portalGeo = mergeQuads(Q);
  const leafGeo = [quad(-1.34, 0.04, 1.34, 3.36, 0, [IW + 24, 0, CW, CH]), quad(-1.34, 0.04, 1.34, 3.36, 0, [CW, 0, IW + 24, CH])].map((q) => mergeQuads([q]));
  const gates = P.gates.map((f, i) => {
    const g1 = new THREE.Group(), mesh = (geo, m, name, order = 0) => { const o = new THREE.Mesh(geo, m); o.name = name; o.renderOrder = order; o.castShadow = o.receiveShadow = false; g1.add(o); return o; };
    g1.name = 'mall-gate-' + i; g1.position.set(f.OX, f.G, f.OZ); g1.rotation.y = f.yaw; g1.visible = i === 0;
    // השם "קניון טורבו": בצפון ובמערב יש מעל הדלת חופה גדולה של הבניין (landmarks.js · mall: עד 6 מ', בגובה 5–5.8) שהסתירה אותו — שם הוא עומד על הקצה שלה
    const big = i === 0 || f.v[0] > 0.9;
    mesh(frameGeo, fmat, 'mall-entrance-frame'); { const n = mesh(signGeo, smat, 'mall-entrance-sign'); if (big) { n.scale.set(1.5, 1.5, 1); n.position.set(0, 6.95 - 5.1 * 1.5, 4.63 - 6.06); } } mesh(rugGeo, mat2, 'mall-entrance-rug'); mesh(portalGeo, gmat, 'mall-entrance-door', 2);
    const leaves = [-1, 1].map((s, k) => { const m = mesh(leafGeo[k], gmat, 'mall-entrance-leaf', 3); m.position.set(s * 1.36, 0, -FRONT - 0.3); return m; });
    group.add(g1);
    return { g: g1, leaves, open: 0 };
  });
  return {
    group,
    open: (i = 0) => gates[i].open,
    /** בלילה החשיפה בחוץ גבוהה יותר — הפתח המואר מתעמעם מעט. nf ‏0..1 */
    light(nf) { gmat.color.setScalar(1.15 - 0.45 * nf); },
    // i — הכניסה; d — מרחק השחקן ממנה; front — כמה הוא לפניה (מ', שלילי = מאחורי הקיר); amount — כמה הדלת פתוחה (core/walkdoor.js)
    update(i, d, front, amount) {
      const q = gates[i]; if (!q) return;
      q.g.visible = i === 0 ? d < 260 : d < 150 && front > 0;
      if (!q.g.visible) return;
      const o = amount || 0;
      if (o !== q.open) { q.open = o; q.leaves[0].position.x = -1.36 - o * 1.5; q.leaves[1].position.x = 1.36 + o * 1.5; }
    },
    dispose() { for (const o of [frameGeo, fmat, tex, smat, mat2, gmat, atlas, portalGeo, rugGeo, signGeo, ...leafGeo]) o.dispose(); },
  };
}

// מלבן שפונה החוצה (‎-z): uv — פיקסלים באטלס [שמאל, מעלה, ימין, מטה] כפי שרואים מבחוץ (מבחוץ ‎+x הוא שמאל)
function quad(x0, y0, x1, y1, z, [u0, v0, u1, v1]) { const U = (u) => u / CW, V = (v) => 1 - v / CH; return { p: [x1, y0, z, x0, y0, z, x0, y1, z, x1, y1, z], u: [U(u0), V(v1), U(u1), V(v1), U(u1), V(v0), U(u0), V(v0)] }; }
function mergeQuads(list) {
  const g = new THREE.BufferGeometry(), idx = []; list.forEach((_, i) => { const k = i * 4; idx.push(k, k + 1, k + 2, k, k + 2, k + 3); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((q) => q.p), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(list.flatMap((q) => q.u), 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(list.flatMap(() => [0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1]), 3));
  g.setIndex(idx); g.computeBoundingSphere(); return g;
}
function paint() {
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; const g = cv.getContext('2d'), H = 500, cx = IW / 2, hy = 250;
  // האטריום: תקרה, רצפה בהירה, שתי שורות חנויות בפרספקטיבה, גלריה, מזרקה ומנורות
  let q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#fff3d6'); q.addColorStop(0.5, '#f3d3a0'); q.addColorStop(0.52, '#e8d9bd'); q.addColorStop(1, '#f6ecd8'); g.fillStyle = q; g.fillRect(0, 0, IW, H);
  const pt = (x, y, t) => [cx + (x - cx) * t, hy + (y - hy) * t], poly = (c, P) => { g.fillStyle = c; g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
  const C = ['#2f6f8f', '#a8322c', '#2e7d4f', '#6a3b8a', '#d08a1e']; let t0 = 1.05;
  for (let i = 0; i < 5; i++) { const t1 = t0 * 0.74; for (const s of [-1, 1]) { const X = cx + s * 330, P = (y, t) => pt(X, y, t); poly('#fff6df', [P(120, t0), P(120, t1), P(470, t1), P(470, t0)]); poly(C[(i + (s > 0 ? 2 : 0)) % 5], [P(120, t0), P(120, t1), P(185, t1), P(185, t0)]); poly('#7a5030', [P(60, t0), P(60, t1), P(84, t1), P(84, t0)]); poly('#8a5a34', [P(120, t0), P(120, t0 * 0.985), P(470, t0 * 0.985), P(470, t0)]); } t0 = t1; }
  g.strokeStyle = 'rgba(150,110,70,.35)'; g.lineWidth = 2; for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(...pt(cx + i * 90, H + 40, 0.25)); g.lineTo(...pt(cx + i * 90, H + 40, 1.1)); g.stroke(); }
  g.fillStyle = '#cbb68e'; g.beginPath(); g.ellipse(cx, 372, 104, 26, 0, 0, 7); g.fill(); g.fillStyle = '#4fa3bd'; g.beginPath(); g.ellipse(cx, 366, 90, 19, 0, 0, 7); g.fill(); g.fillStyle = '#d9c8a4'; g.fillRect(cx - 9, 300, 18, 66); g.beginPath(); g.ellipse(cx, 304, 38, 9, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 4; for (const d of [-34, -16, 16, 34]) { g.beginPath(); g.moveTo(cx, 272); g.quadraticCurveTo(cx + d * 0.8, 258, cx + d, 304); g.stroke(); }
  for (const [x, y, r] of [[cx, 96, 90], [150, 60, 60], [490, 60, 60]]) { q = g.createRadialGradient(x, y, 3, x, y, r); q.addColorStop(0, 'rgba(255,252,235,1)'); q.addColorStop(0.3, 'rgba(255,240,200,.7)'); q.addColorStop(1, 'rgba(255,235,190,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  // הלוח מעל הדלת
  g.fillStyle = '#25083f'; g.fillRect(0, 500, IW, 140); g.fillStyle = '#ffffff'; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 92px ${FONT}`; g.fillText('כניסה', cx, 572); g.fillStyle = '#f2c230'; for (const s of [-1, 1]) { const x = cx + s * 205; g.beginPath(); g.moveTo(x - 30, 556); g.lineTo(x + 30, 556); g.lineTo(x, 598); g.fill(); }
  // הכנף: זכוכית עם ברק, מסגרת וידית (ליד האמצע של הדלת = הצד הימני כאן)
  const L = IW + 24, W = CW - L; g.fillStyle = 'rgba(170,205,215,.2)'; g.fillRect(L, 0, W, CH); g.fillStyle = 'rgba(255,255,255,.2)'; for (const [a, w] of [[120, 70], [230, 24]]) { g.beginPath(); g.moveTo(L + a, 0); g.lineTo(L + a + w, 0); g.lineTo(L + a + w - 120, CH); g.lineTo(L + a - 120, CH); g.save(); g.clip(); g.fillRect(L, 0, W, CH); g.restore(); }
  g.fillStyle = '#2b3137'; g.fillRect(L, 0, 20, CH); g.fillRect(CW - 20, 0, 20, CH); g.fillRect(L, 0, W, 16); g.fillRect(L, CH - 44, W, 44); g.fillStyle = '#e8c477'; g.fillRect(CW - 58, 250, 18, 190);
  g.fillStyle = '#d9a441'; g.fillRect(IW, CH - 40, 23, 40); // צבע הזהב של המשקוף
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function mergeBoxes(list) {
  const pos = [], nor = [], idx = [];
  let base = 0;
  for (const g of list) {
    const gi = g.index ? g : g;
    const p = gi.attributes.position.array, n = gi.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    if (gi.index) for (const v of gi.index.array) idx.push(v + base);
    base += p.length / 3;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  out.computeBoundingSphere();
  return out;
}
