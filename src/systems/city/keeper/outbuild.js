// כלי הבנייה בחוץ (r9-keeper): אותה שפה כמו ערכת החדרים (at / box / cyl / rod, הפנים אל ‎-z, yaw כמו heading), על הגאומטריה והחומר של העיר — בלי שיידר חדש ובלי אורות.
// הצבע האחרון בכל פונקציה: '#rrggbb' או ['#rrggbb', זוהר 0..1] — כמה הוא מואר בלילה (אור פנסים אפוי); lamp — נורה.
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';

const cc = new Map(), C = (c) => { let v = cc.get(c); if (!v) cc.set(c, v = col(c)); return v; };
export class Out {
  constructor(H) { this.g = new Geo(2048); this.H = H; this.k = 0.16; this.at(0, 0); }
  /** ראשית מקומית בעולם; y — ברירת מחדל: הקרקע */
  at(x, z, yaw = 0, y) { this.x = x; this.z = z; this.yaw = yaw; this.y = y ?? this.H(x, z); this.c = Math.cos(yaw); this.s = Math.sin(yaw); return this; }
  P(lx, lz) { return [this.x + lx * this.c - lz * this.s, this.z + lx * this.s + lz * this.c]; }
  par(c) { return Array.isArray(c) ? (c[1] === 'lamp' ? [K.LAMP, 0, 3, 0] : [K.PLAIN, 0, 3, c[1]]) : [K.PLAIN, 0, 3, this.k]; }
  box(lx, y, lz, w, h, d, c) { const p = this.P(lx, lz); this.g.box(p[0], this.y + y, p[1], w, d, h, this.yaw, C(Array.isArray(c) ? c[0] : c), this.par(c), { bottom: true }); return this; }
  cyl(lx, y, lz, r0, r1, h, c, seg = 10) { const p = this.P(lx, lz); this.g.cyl(p[0], this.y + y, p[1], r0, r1, h, seg, C(Array.isArray(c) ? c[0] : c), this.par(c)); return this; }
  rod(a, b, t, c) { const p = this.P(a[0], a[2]), q = this.P(b[0], b[2]); this.g.beam(p[0], this.y + a[1], p[1], q[0], this.y + b[1], q[1], t * 2, C(Array.isArray(c) ? c[0] : c), this.par(c)); return this; }
  ball(lx, y, lz, r, c, sy = 1, seg = 12) { for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 6, b = a + Math.PI / 6; this.cyl(lx, y + Math.sin(a) * r * sy, lz, Math.max(0.002, Math.cos(a) * r), Math.max(0.002, Math.cos(b) * r), (Math.sin(b) - Math.sin(a)) * r * sy, c, seg); } return this; }
  /** מרובע מנקודות מקומיות [x, y, z] (שני הצדדים) */
  quad(a, b, c, d, cl) { const w = [a, b, c, d].map((q) => { const p = this.P(q[0], q[2]); return [p[0], this.y + q[1], p[1]]; }), k = C(Array.isArray(cl) ? cl[0] : cl), p = this.par(cl); this.g.quadAuto(w[0], w[1], w[2], w[3], k, p); this.g.quadAuto(w[3], w[2], w[1], w[0], k, p); return this; }
  /** אבן: גוש לא סדיר */
  rock(lx, y, lz, rx, ry, rz, c, seed = 1) {
    const N = 9, R = 5, P = (i, j) => { const a = (i / N) * 2 * Math.PI, e = (j / R) * Math.PI / 2, q = 0.82 + 0.3 * Math.abs(Math.sin(seed * 7.1 + i * 2.7 + j * 4.3)), r = Math.cos(e) * q; return [lx + Math.cos(a) * r * rx, y + Math.sin(e) * ry * (0.9 + 0.15 * Math.sin(seed + i)), lz + Math.sin(a) * r * rz]; };
    const base = Array.isArray(c) ? c[0] : c, w = Array.isArray(c) ? c[1] : this.k;
    for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) { const s = 0.82 + 0.3 * (((i * 13 + j * 7 + seed * 5) % 10) / 10), k = C(base).slice ? C(base).map((v) => Math.min(1, v * s)) : C(base), q = [P(i % N, j), P((i + 1) % N, j), P((i + 1) % N, j + 1), P(i % N, j + 1)].map((v) => { const p = this.P(v[0], v[2]); return [p[0], this.y + v[1], p[1]]; }); this.g.quadAuto(q[3], q[2], q[1], q[0], k, [K.PLAIN, 0, 3, w]); }
    return this;
  }
  lantern(lx, y, lz, on = true) { this.cyl(lx, y, lz, 0.11, 0.11, 0.05, '#8a6a30').cyl(lx, y + 0.05, lz, 0.08, 0.09, 0.2, on ? ['#ffd27a', 'lamp'] : '#4a4438', 8).cyl(lx, y + 0.25, lz, 0.13, 0.03, 0.1, '#8a6a30'); return this; }
  mesh(mat, name) { const m = new THREE.Mesh(this.g.build(), mat); m.name = name || 'keeper'; m.castShadow = false; m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; return m; }
}
/** חלק שזז: בנוי סביב (0,0,0) ומונח במקום. fn(o) */
export function part(H, mat, x, y, z, yaw, fn) { const o = new Out(H); o.at(0, 0, 0, 0); fn(o); const m = o.mesh(mat); m.position.set(x, y, z); m.rotation.y = -yaw; return m; }
/** לוח מצויר: draw(g, w, h) בקנבס; הפנים אל ‎-z המקומי. redraw() */
export function plate(own, w, h, px, draw, o = {}) {
  const cv = document.createElement('canvas'); cv.width = px; cv.height = Math.round((px * h) / w); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(Math.PI), new THREE.MeshBasicMaterial({ map: t, transparent: !!o.clear, color: o.tint || '#b9b0a0', side: THREE.DoubleSide, depthWrite: !o.clear }));
  m.userData.shadow = false; m.userData.tcShadowSet = true; m.redraw = () => { const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; draw(g, cv.width, cv.height); t.needsUpdate = true; }; m.redraw(); own.push(t, m.material); return m;
}
/** הילות של פנסים: רשת אחת של ריבועים שפונים למצלמה (סביב ציר Y), חומר אחד */
let GT = null;
export function halos(own, list) {
  if (!GT) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,214,140,.9)'); q.addColorStop(0.25, 'rgba(255,180,90,.35)'); q.addColorStop(1, 'rgba(255,160,70,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); GT = new THREE.CanvasTexture(cv); GT.colorSpace = THREE.SRGBColorSpace; }
  const mat = new THREE.SpriteMaterial({ map: GT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); own.push(mat); const G = new THREE.Group();
  for (const [x, y, z, s] of list) { const p = new THREE.Sprite(mat); p.position.set(x, y, z); p.scale.set(s, s, 1); p.userData.shadow = false; G.add(p); } return G;
}
/** כתם אור על הקרקע סביב פנס, צמוד לשיפוע */
export function pools(own, H, list) {
  const P = [], U = [], I = []; for (const [x, z, r] of list) { const n = 6, b = P.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const px = x + (i / n - 0.5) * 2 * r, pz = z + (j / n - 0.5) * 2 * r; P.push(px, H(px, pz) + 0.07, pz); U.push(i / n, j / n); } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = b + i * (n + 1) + j; I.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); } }
  halos(own, []); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const mat = new THREE.MeshBasicMaterial({ map: GT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -3 }); own.push(mat); const m = new THREE.Mesh(g, mat); m.userData.shadow = false; m.userData.tcShadowSet = true; m.renderOrder = 2; return m;
}
