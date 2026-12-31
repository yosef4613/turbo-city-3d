// ספינת האוויר מבחוץ ומגדל העגינה (r9-sky): גוף אחד (קריאת ציור), שלט הלוגו משני הצדדים (קריאה), והמדחפים. רחוק — גוף דל יותר.
import * as THREE from 'three';
import { Geo, C, mesh, cloth } from '../kit.js';
import { TURBO, turboLong, turboPlate, turboText } from '../../../shared/turbo_mark.js';
import { BALLOON as B, CAB, MAST, DOCK, NAME } from './plan.js';

const W = [0.93, 0.93, 0.9], NV = C('#12293A'), GD = C('#F5B700'), LG = C('#c3ccd0'), GL = C('#2a4a60'), RD = C('#D9362B'), BE = C('#2f6a9c');
/** הרדיוס לאורך הגוף: t — 0 האף … 1 הזנב */
export const hull = (t) => B.r * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t - 0.42) / (t < 0.42 ? 0.42 : 0.58), t < 0.42 ? 2.4 : 1.9)), 0.62);
// הדגם הרחוק: מעט טבעות, צפופות בדיוק איפה שהצורה מתעגלת והצבע מתחלף (אף זהוב, בטן כחולה, פס זהב)
const LT = [0, 0.008, 0.025, 0.044, 0.046, 0.1, 0.18, 0.29, 0.42, 0.55, 0.68, 0.8, 0.9, 0.965, 1], HA = [0, 22, 43.5, 44.5, 49.7, 50.7, 72, 96, 122, 150], LA = [...HA, 180, ...HA.slice().reverse().map((d) => 360 - d)].map((d) => (d * Math.PI) / 180);
export function shipGeo(hi) {
  const G = new Geo(), n = hi ? 40 : LT.length - 1, k = hi ? 48 : LA.length - 1, V = [], I = [], col = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { const t = hi ? i / n : LT[i], a = hi ? (j / k) * Math.PI * 2 : LA[j], r = hull(t) * (hi ? 1 - 0.008 * Math.abs(Math.sin(a * 8)) : 1); V.push(Math.sin(a) * r, B.y - Math.cos(a) * r, -B.len / 2 + t * B.len); const low = Math.cos(a), c = low > 0.72 ? BE : low > 0.64 ? GD : t < 0.045 ? GD : W; col.push(...c); if (i < n && j < k) { const q = i * (k + 1) + j, w = q + k + 1; I.push(q, q + 1, w, q + 1, w + 1, w); } }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal; let o = 0; { let s = 0; for (let i = 0; i < V.length / 3; i++) s += N.getX(i) * V[i * 3] + N.getY(i) * (V[i * 3 + 1] - B.y); if (s < 0) o = 1; } if (o) { for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; for (let i = 0; i < I.length; i += 3) { const q = I[i]; I[i] = I[i + 1]; I[i + 1] = q; } } G.p = V; G.n = Array.from(N.array); G.c = col; G.i = I; g.dispose(); }
  // סנפירים
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(12, 0); s.lineTo(13.5, 8.6); s.lineTo(7.4, 8.6); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: false }); g.deleteAttribute('uv'); g.translate(0, 0, -0.18); g.rotateY(-Math.PI / 2); g.translate(0, 4.6, B.len / 2 - 17.5); g.rotateZ(a); g.translate(0, B.y, 0); G.add(g, {}, (x, y, z) => { const r = Math.hypot(x, y - B.y); return r > 11.4 ? GD : z > B.len / 2 - 8 ? NV : W; }); }
  // התא: גוף, פס חלונות, אף מעוגל, מסגרות זהב, מחליקי עגינה
  const x = CAB.x + 0.22, z0 = CAB.z0 - 0.2, z1 = CAB.z1 + 0.2, L = z1 - z0, zc = (z0 + z1) / 2; G.box(0, -0.35, zc, 2 * x, 0.5, L, NV); G.box(0, 0.25, zc, 2 * x, 0.72, L, W); G.box(0, 1.68, zc, 2 * x - 0.06, 2.12, L - 0.06, GL); G.box(0, 2.98, zc, 2 * x, 0.5, L, W); G.box(0, 0.64, zc, 2 * x + 0.05, 0.08, L + 0.05, GD); G.box(0, 2.72, zc, 2 * x + 0.05, 0.08, L + 0.05, GD); if (hi) { for (let i = 0; i <= 16; i++) for (const s of [-1, 1]) G.box(s * x, 1.68, z0 + (L * i) / 16, 0.07, 2.1, 0.1, W); for (let i = 1; i < 6; i++) for (const z of [z0, z1]) G.box(-x + (2 * x * i) / 6, 1.68, z, 0.1, 2.1, 0.07, W); G.box(-x, 1.15, CAB.door.z, 0.12, 2.3, 1.7, LG); }
  G.add(new THREE.SphereGeometry(1, hi ? 20 : 8, hi ? 10 : 5, 0, Math.PI * 2, 0, Math.PI / 2), { p: [0, 3.2, 0], s: [x * 1.05, 1.6, L / 2 + 1.5] }, W);
  for (const s of [-1, 1]) { for (const z of [-5, 9]) { G.rod([s * x, 1.8, z], [s * 7.6, 2.6, z], 0.16, LG, 6); G.add(new THREE.CapsuleGeometry(0.78, 2.6, 4, hi ? 14 : 7), { p: [s * 8, 2.6, z], r: [Math.PI / 2, 0, 0] }, NV); G.add(new THREE.CylinderGeometry(2.05, 2.05, 0.7, hi ? 26 : 12, 1, true), { p: [s * 8, 2.6, z + 1.9], r: [Math.PI / 2, 0, 0] }, GD); } G.add(new THREE.SphereGeometry(0.22, 8, 6), { p: [s * (B.r - 0.02), B.y, -4] }, s < 0 ? RD : C('#2fbf62')); }
  return G.build();
}
/** לוח הלוגו: מונח על המעטפת, משני הצדדים (האותיות תמיד לקריאה) */
function logoGeo() { const P = [], N = [], U = [], I = [], n = 20, m = 8; for (const s of [-1, 1]) { const b = P.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const t = 0.2 + 0.44 * (i / n), a = Math.PI / 2 + (j / m - 0.5) * 1.02, r = hull(t) + 0.07; P.push(s * Math.sin(a) * r, B.y - Math.cos(a) * r, -B.len / 2 + t * B.len); N.push(s * Math.sin(a), -Math.cos(a), 0); U.push(s < 0 ? i / n : 1 - i / n, j / m); if (i < n && j < m) { const q = b + i * (m + 1) + j, w = q + m + 1; if (s < 0) I.push(q, w, q + 1, w, w + 1, q + 1); else I.push(q, q + 1, w, q + 1, w + 1, w); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; }
function logoTex() { const c = document.createElement('canvas'); c.width = 1024; c.height = 288; const g = c.getContext('2d'); g.fillStyle = '#f4f4ee'; g.fillRect(0, 0, 1024, 288); g.fillStyle = '#F5B700'; g.fillRect(0, 262, 1024, 12); g.fillRect(0, 14, 1024, 12); turboPlate(g, 40, 34, 944, 220); turboLong(g, 344, 44, 620, 200); turboText(g, 'העיר מלמעלה', 196, 146, 52, 264, TURBO.white, 1.1); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
/** מרחוק: הגוף והלוגו ברשת אחת. קודקוד של הגוף — uv.x שלילי: בלי תמונה ובלי זוהר */
function farGeo() {
  const a = shipGeo(false), b = logoGeo(), na = a.attributes.position.count, nb = b.attributes.position.count, g = new THREE.BufferGeometry(), J = (k, n) => { const o = new Float32Array((na + nb) * n), B2 = b.attributes[k], A2 = a.attributes[k]; if (A2) o.set(A2.array); else o.fill(-1, 0, na * n); if (B2) o.set(B2.array, na * n); else o.fill(1, na * n); g.setAttribute(k, new THREE.BufferAttribute(o, n)); };
  J('position', 3); J('normal', 3); J('color', 3); J('uv', 2); g.setIndex([...a.index.array, ...Array.from(b.index.array, (i) => i + na)]); g.computeBoundingSphere(); a.dispose(); b.dispose(); return g;
}
function farMat(tex) {
  const m = new THREE.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: 0x000000, vertexColors: true, side: THREE.DoubleSide }); m.name = 'sky-ship-far';
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'float tcLogo = step( -0.01, vMapUv.x );\n\tdiffuseColor.rgb *= mix( vec3( 1.0 ), texture2D( map, vMapUv ).rgb, tcLogo );').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= tcLogo;'); };
  m.customProgramCacheKey = () => 'sky-ship-far-1'; return m;
}
export function createShip() {
  const root = new THREE.Group(); root.name = 'sky-airship'; const hi = mesh(shipGeo(true), 'sky-airship-hull'), tex = logoTex(), fm = farMat(tex), lo = mesh(farGeo(), 'sky-airship-far', fm), lm = new THREE.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: 0x000000 }), logo = mesh(logoGeo(), 'sky-airship-logo', lm); lm.name = 'sky-logo';
  const G = new Geo(); for (let i = 0; i < 4; i++) G.add(new THREE.BoxGeometry(0.26, 1.9, 0.05), { p: [0, 0, 0] }, C('#30363b')); G.p.length = 0; G.n.length = 0; G.c.length = 0; G.i.length = 0; for (const s of [-1, 1]) for (const z of [-5, 9]) { for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; G.add(new THREE.BoxGeometry(0.3, 3.7, 0.06), { p: [s * 8, 2.6, z + 1.9], r: [0, 0, a] }, C('#39434a')); } } const props = mesh(G.build(), 'sky-airship-props'); void props; root.add(hi, lo, logo, props); lo.visible = false;
  return { root, hi, lo, logo, props, tex, frame(d, night) { const near = d < 300; hi.visible = logo.visible = near; lo.visible = !near; props.visible = d < 200; lm.emissive.setScalar(night * 0.55); fm.emissive.setScalar(night * 0.55); }, dispose() { root.removeFromParent(); for (const o of [hi, lo, logo, props]) o.geometry.dispose(); tex.dispose(); lm.dispose(); fm.dispose(); } };
}
/** מגדל העגינה: סורג, מעלית, משטח עם מעקה, גשרון ותורן */
/** lo — מרחוק: אותו מבנה ואותם צבעים, מוטות של שלוש פאות ובלי עמודוני המעקה */
export const mastGeo = (g0, lo = false) => { const it = mastSteps(g0, lo); let r = it.next(); while (!r.done) r = it.next(); return r.value; };
/** אותו דבר בחלקים קטנים (מחולל): כ-10 מ"ש בבת אחת מתחלקים על כמה צעדים */
export function* mastSteps(g0, lo = false) {
  const G = new Geo(), T = MAST.top, R = MAST.r, S = C('#dfe4e4'), D = C('#8d979b'), H = T - g0, HL = H - 0.6; const at = (y, a, r) => [Math.cos(a) * r, y, Math.sin(a) * r], rr = (y) => 2.9 - 1.2 * (y / H); void D;
  if (lo) { const rod = G.rod.bind(G); G.rod = (a, c, r, col) => rod(a, c, r, col, 3); } const lev = 9; for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2, b = a + Math.PI / 2; for (let k = 0; k < lev; k++) { yield; const y = (HL * k) / lev, y2 = (HL * (k + 1)) / lev; G.rod(at(y, a, rr(y)), at(y2, a, rr(y2)), 0.13, S, 6); G.rod(at(y, a, rr(y)), at(y2, b, rr(y2)), 0.06, k % 2 ? GD : S, 5); G.rod(at(y2, a, rr(y2)), at(y2, b, rr(y2)), 0.07, S, 5); } }
  G.box(0.4, HL / 2, -0.9, 1.4, HL, 1.3, C('#bcd3dd')); G.box(2.5, 1.5, 0, 2.2, 3, 2.6, NV); G.box(3.62, 1.25, 0, 0.08, 2.3, 1.5, GD);
  G.add(new THREE.CylinderGeometry(R, R - 0.5, 0.4, 28), { p: [0, H - 0.21, 0] }, C('#c9b48c')); G.add(new THREE.TorusGeometry(R, 0.16, lo ? 3 : 6, 36), { p: [0, H - 0.1, 0], r: [Math.PI / 2, 0, 0] }, GD); const gate = Math.asin(1 / R); for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, b = ((i + 1) / 28) * Math.PI * 2, mid = Math.atan2(Math.sin((a + b) / 2 - Math.PI), Math.cos((a + b) / 2 - Math.PI)); if (Math.abs(mid) < gate) continue; if (i % 3 === 0) yield; if (!lo) G.rod(at(H, a, R - 0.12), at(H + 1.1, a, R - 0.12), 0.035, S, 5); for (const y of [1.1, 0.55]) G.rod(at(H + y, a, R - 0.12), at(H + y, b, R - 0.12), y > 1 ? 0.045 : 0.022, y > 1 ? GD : S, 5); }
  G.box(0.4, H + 1.25, -2.5, 2.3, 2.5, 1.6, W); G.box(0.4, H + 1.1, -1.67, 1.3, 2.1, 0.06, C('#5d7f92')); G.box(0.4, H + 2.55, -2.5, 2.6, 0.14, 1.9, NV);
  const x1 = DOCK.x - CAB.door.x + 0.25 - MAST.x, z = DOCK.z - CAB.door.z - MAST.z; G.box((x1 - R + 0.4) / 2, H - 0.12, z, R + x1 < 0 ? Math.abs(x1 + R - 0.4) : 2, 0.16, 1.9, C('#a9905f')); for (const s of [-1, 1]) G.rod([-R + 0.1, H + 1.05, z + s * 0.95], [x1 + 0.1, H + 1.05, z + s * 0.95], 0.04, GD, 5);
  G.rod([3.2, H, 1.9], [3.2, H + 7, 1.9], 0.09, S, 6); G.add(new THREE.SphereGeometry(0.24, 8, 6), { p: [3.2, H + 7.1, 1.9] }, RD); return G.build();
}
export { NAME, cloth };
