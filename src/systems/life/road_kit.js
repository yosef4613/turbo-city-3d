// ערכה להפתעות הדרך (r8-road): רשת אחת לכל הפתעה, שחלקיה זזים. נבנית במסך הטעינה ומחכה מוסתרת.
// החומר — של שלטי העיר (city/signs.js: אותה תוכנית שיידר), עם קנבס משלנו: פס צבעים מוצללים למעלה, ותאים של ציור וטקסט מתחתיו.
// מקומי: x ימינה, y למעלה, ‎-z קדימה. ה-root עומד בעולם ומסובב לפי הכיוון.
import * as THREE from 'three';
import { signMaterial, signGeometry } from '../city/signs.js';
import { PED_CROWDS } from '../../shared/ped_crowds.js';

export const PI = Math.PI;
const W = 1024, H = 512, SW = 16, SH = 64, CW = 256, CH = 128; // 128 צבעים בשתי שורות, ואחריהם 12 תאים של 256×128
const slots = new Map(), cells = new Map();
let cv = null, g2 = null, tex = null, mat = null;
export const FONT = '"Heebo","Assistant","Arial Hebrew",Arial,sans-serif';

function ctx2d() { if (!g2) { cv = document.createElement('canvas'); cv.width = W; cv.height = H; g2 = cv.getContext('2d', { willReadFrequently: false }); } return g2; }
function swatch(i, color) { // למטה כהה, למעלה בהיר: ההצללה אפויה בקואורדינטות
  const g = ctx2d(), x = (i % 64) * SW, y = Math.floor(i / 64) * SH, c = new THREE.Color(color), q = g.createLinearGradient(0, y + 4, 0, y + SH - 4), at = (k) => { const d = new THREE.Color().setRGB(c.r * k, c.g * k, c.b * k); return '#' + d.getHexString(); };
  q.addColorStop(0, at(1)); q.addColorStop(1, at(0.24)); g.fillStyle = q; g.fillRect(x, y, SW, SH); if (tex) tex.needsUpdate = true;
}
/** צבע קבוע (מספר), או שם של צבע שמשתנה (recolor) */
function slot(c) { let i = slots.get(c); if (i == null) { i = slots.size; if (i > 127) throw new Error('הפתעות הדרך: יותר מדי צבעים'); slots.set(c, i); swatch(i, typeof c === 'string' ? 0xffffff : c); } return i; }
export function recolor(name, color) { swatch(slot(name), color); }
/** תא טקסט: draw(g, w, h). קריאה חוזרת עם אותו שם מציירת מחדש */
export function cell(name, draw) {
  let i = cells.get(name); if (i == null) { i = cells.size; if (i > 11) throw new Error('הפתעות הדרך: אין תא פנוי'); cells.set(name, i); }
  const g = ctx2d(), x = (i % 4) * CW, y = 2 * SH + Math.floor(i / 4) * CH; g.save(); g.beginPath(); g.rect(x, y, CW, CH); g.clip(); g.translate(x, y); draw(g, CW, CH); g.restore(); if (tex) tex.needsUpdate = true;
  return i;
}
/** שורות טקסט ממורכזות בתא; כל אחת [טקסט, גודל, צבע] */
export function words(g, w, h, bg, rows, edge) {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); if (edge) { g.strokeStyle = edge; g.lineWidth = 8; g.strokeRect(5, 5, w - 10, h - 10); }
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; const all = rows.reduce((s, r) => s + r[1], 0); let y = (h - all * 1.06) / 2;
  for (const [t, size, c] of rows) { g.fillStyle = c; g.font = `900 ${size}px ${FONT}`; const m = g.measureText(t).width, k = Math.min(1, (w - 26) / m); if (k < 1) g.font = `900 ${Math.floor(size * k)}px ${FONT}`; g.fillText(t, w / 2, y + size * 0.55); y += size * 1.06; }
}
export function material() {
  if (mat) return mat;
  ctx2d(); tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return mat = signMaterial(tex);
}

// מה שנוסע ממש לפני השחקן עומד בתוך האלומה של הפנסים, ובלילה נשרף ללבן: לו חומר משלו (אותה תוכנית), שמתכהה כשהפנסים דולקים
let lit = null;
const beamMaterial = () => lit || (material(), lit = signMaterial(tex));
// גם ההחזר הלבן (F0) נשרף: "מתכת" מחוספסת וכהה מחזירה רק את הצבע שלה. ערכים בלבד, בלי קומפילציה
export function headlit(k) { if (!lit) return; lit.color.setScalar(k); lit.metalness = k < 1 ? 1 : 0.05; lit.roughness = k < 1 ? 1 : 0.55; }

// ---------- תבנית של חלק ----------
const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
/** part().add(גאומטריה, צבע, מקום, סיבוב, קנה מידה, { ao: כמה כהה למטה, em: זוהר ביום, night: זוהר בלילה }) · sign(תא, רוחב, גובה, …) */
export function part(own = false) {
  const T = { p: [], n: [], u: [], e: [], i: [], own };
  T.add = (g, color, at = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1], o = {}) => {
    const s = slot(color), k = T.p.length / 3, P = g.attributes.position, N = g.attributes.normal, u = ((s % 64) + 0.5) * SW / W, y0 = Math.floor(s / 64) * SH, ao = o.ao ?? 0.34;
    _m.compose(_p.set(...at), _q.setFromEuler(_e.set(...rot)), _s.set(...sc)); _n.getNormalMatrix(_m);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); T.p.push(_v.x, _v.y, _v.z); _w.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); T.n.push(_w.x, _w.y, _w.z);
      const d = Math.max(0, Math.min(1, ao * (0.5 - _w.y * 0.5) + (o.shade ? o.shade(_v) : 0))); // 0 — בהיר
      T.u.push(u, 1 - (y0 + 5 + d * (SH - 10)) / H); T.e.push(o.em ?? 0.03, o.night ?? 0);
    }
    if (g.index) for (const q of g.index.array) T.i.push(k + q); else for (let i = 0; i < P.count; i++) T.i.push(k + i);
    g.dispose(); return T;
  };
  T.sign = (c, w, h, at = [0, 0, 0], rot = [0, 0, 0], o = {}) => { // פונה אל ‎+z (אחורה — אל מי שבא מאחור)
    const x = (c % 4) * CW, y = 2 * SH + Math.floor(c / 4) * CH, u0 = (x + 2) / W, u1 = (x + CW - 2) / W, v1 = 1 - (y + 2) / H, v0 = 1 - (y + CH - 2) / H, k = T.p.length / 3;
    _m.compose(_p.set(...at), _q.setFromEuler(_e.set(...rot)), _s.set(1, 1, 1)); _n.getNormalMatrix(_m); _w.set(0, 0, 1).applyMatrix3(_n);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { _v.set(a * w / 2, b * h / 2, 0).applyMatrix4(_m); T.p.push(_v.x, _v.y, _v.z); T.n.push(_w.x, _w.y, _w.z); T.u.push(a < 0 ? u0 : u1, b < 0 ? v0 : v1); T.e.push(o.em ?? 0.12, o.night ?? 0.35); }
    T.i.push(k, k + 1, k + 2, k, k + 2, k + 3); return T;
  };
  return T;
}
export const G = {
  ball: (r = 1, w = 10, h = 7) => new THREE.SphereGeometry(r, w, h),
  dome: (r = 1, w = 12, h = 6) => new THREE.SphereGeometry(r, w, h, 0, PI * 2, 0, PI / 2),
  cyl: (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n),
  tube: (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n, 1, true),
  cone: (r, h, n = 10) => new THREE.ConeGeometry(r, h, n),
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  ring: (r, t, n = 14) => new THREE.TorusGeometry(r, t, 6, n),
  lathe: (pts, n = 14) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n),
  prism: (w, h, d) => { const a = w / 2, b = d / 2, p = [], T = (...q) => q.forEach((v) => p.push(...v)), A = [-a, 0, b], B = [a, 0, b], C = [0, h, b], X = [-a, 0, -b], Y = [a, 0, -b], Z = [0, h, -b]; T(A, B, C, Y, X, Z, B, Y, Z, B, Z, C, X, A, C, X, C, Z, X, Y, B, X, B, A); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }, // גג
  /** לוח דק מנקודות [x, y], שני צדדים */
  flat: (pts) => { const p = [], z = 0.012; for (const s of [1, -1]) for (let i = 1; i + 1 < pts.length; i++) { const t = s > 0 ? [pts[0], pts[i], pts[i + 1]] : [pts[0], pts[i + 1], pts[i]]; for (const q of t) p.push(q[0], q[1], z * s); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; },
};

/** list: תבניות. חלק עם own — רשת משלו (קריאת ציור, בלי עדכון קודקודים); כל השאר — ברשת אחת. blobs — כתמי צל על הקרקע */
export function rig(ctx, name, list, blobs = 0, beam = false) {
  const root = new THREE.Group(); root.name = 'road-' + name; root.visible = false;
  if (beam) for (const T of list) for (let i = 1; i < T.e.length; i += 2) T.e[i] = Math.min(1.1, Math.max(T.e[i], 0.16)); // החומר כהה בלילה, אז קצת אור משלו
  const M = beam ? beamMaterial() : material(), rest = list.filter((T) => !T.own), off = new Map(); let nv = 0, ni = 0; for (const T of rest) { off.set(T, nv); nv += T.p.length / 3; ni += T.i.length; }
  const mk = (geo, n) => { const o = new THREE.Mesh(geo, M); o.name = root.name + n; o.castShadow = false; o.receiveShadow = true; o.userData.tcShadowSet = true; root.add(o); return o; };
  let P = null, N = null, geo = null, batch = null;
  if (nv) {
    P = new Float32Array(nv * 3); N = new Float32Array(nv * 3); const U = new Float32Array(nv * 2), E = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let k = 0;
    for (const T of rest) { const o = off.get(T); U.set(T.u, o * 2); E.set(T.e, o * 2); N.set(T.n, o * 3); for (const q of T.i) I[k++] = q + o; }
    geo = signGeometry(P, N, U, E); geo.setIndex(new THREE.BufferAttribute(I, 1)); geo.attributes.position.setUsage(THREE.DynamicDrawUsage); geo.attributes.normal.setUsage(THREE.DynamicDrawUsage); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4, 0), 30); batch = mk(geo, '');
  }
  const mine = list.map((T, i) => { if (!T.own) return null; const q = signGeometry(T.p, T.n, T.u, T.e); q.setIndex(T.i); const o = mk(q, i); o.rotation.order = 'YXZ'; return o; });
  for (const T of list) { T.fp = Float32Array.from(T.p); T.fn = Float32Array.from(T.n); T.p = T.n = T.u = T.e = null; T.i = null; }
  let shade = null; if (blobs) { shade = new THREE.InstancedMesh(new THREE.BufferGeometry(), M, blobs); shade.count = 0; new THREE.Group().add(shade); } // רק המקומות (render/contact.js)
  ctx.api('render').add(root);
  const R = {
    root, draws: root.children.length, verts: nv, name,
    show(on) { if (root.visible === on) return; root.visible = on; if (shade) { if (on) PED_CROWDS.add(shade); else PED_CROWDS.delete(shade); } },
    place(x, y, z, h) { root.position.set(x, y, z); root.rotation.set(0, -h, 0); },
    set(j, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
      const o = mine[j]; if (o) { o.visible = true; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); return; }
      _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); const m = _m.elements, T = list[j], p = T.fp, n = T.fn, a1 = 1 / (sx * sx || 1), b1 = 1 / (sy * sy || 1), c1 = 1 / (sz * sz || 1); let k = off.get(T) * 3;
      for (let i = 0; i < p.length; i += 3, k += 3) {
        const a = p[i], b = p[i + 1], c = p[i + 2], u = n[i] * a1, v = n[i + 1] * b1, w = n[i + 2] * c1;
        P[k] = m[0] * a + m[4] * b + m[8] * c + m[12]; P[k + 1] = m[1] * a + m[5] * b + m[9] * c + m[13]; P[k + 2] = m[2] * a + m[6] * b + m[10] * c + m[14];
        N[k] = m[0] * u + m[4] * v + m[8] * w; N[k + 1] = m[1] * u + m[5] * v + m[9] * w; N[k + 2] = m[2] * u + m[6] * v + m[10] * w;
      }
    },
    /** קו דק בין שתי נקודות (החלק: קובייה באורך 1 לאורך ‎-z, מתחילה בראשית) */
    line(j, a, b, k = 1) { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], L = Math.hypot(x, y, z) || 0.01; R.set(j, a[0], a[1], a[2], Math.asin(y / L), Math.atan2(-x, -z), 0, k, k, L); },
    hide(j) { const o = mine[j]; if (o) { o.visible = false; return; } const T = list[j], k = off.get(T) * 3; P.fill(0, k, k + T.fp.length); },
    blob(j, x, y, z, k) { if (!shade) return; shade.setMatrixAt(j, _m.compose(_p.set(x, y, z), _q.identity(), _s.setScalar(k))); if (shade.count <= j) shade.count = j + 1; }, // בעולם
    commit() { if (geo) { geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true; } },
    dispose() { R.show(false); ctx.api('render').remove(root); if (geo) geo.dispose(); for (const o of mine) if (o) o.geometry.dispose(); if (shade) shade.dispose(); },
  };
  return R;
}
export const string = (c = 0xf2ead8, t = 0.02) => part().add(new THREE.BoxGeometry(t, t, 1), c, [0, 0, -0.5], [0, 0, 0], [1, 1, 1], { ao: 0 });
export const clampv = (v, a, b) => (v < a ? a : v > b ? b : v);
