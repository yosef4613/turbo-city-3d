// "סוד המבצר" — כלי הבנייה במסגרת המקומית של המבצר (a, y, b): חלקים קבועים, חלקים שזזים, לוחות מצוירים, להבות ומים. על הגאומטריה והחומר של העיר.
import * as THREE from 'three';
import { Out, part, plate, halos } from '../keeper/outbuild.js';
import { fortW, fortHeading, fortFrame } from '../../../shared/fortress.js';
import { Mesher, IN } from '../mesher.js';
import { K } from '../materials.js';
import { SIG } from './data.js';

export const FN = 'Rubik,"Arial Hebrew",Arial,sans-serif';
export const PAL = { stone: '#c79a63', stoneL: '#e2be88', stoneD: '#94683d', wood: '#8a5f38', woodD: '#5a3b22', iron: '#57504a', bronze: '#c08a3e', bronzeL: '#e0ad58', rope: '#c9a56a', ink: '#3a2413', teal: '#3fb6b0', red: '#a8452f', clay: '#c4774c' };
const H = () => 0, P2 = SIG.map((q) => new Path2D(q.d));
/** סימן בנאים על קנבס: מרכז, גודל, צבע, עובי */
export function sig(g, i, x, y, s, c = PAL.ink, w = 9) { g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 100, s / 100); g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.stroke(P2[i]); g.restore(); }
/** רקע של אבן חרוטה */
export function slab(g, w, h, c = '#d9b98a', e = '#a97b4a') { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.fillStyle = i % 2 ? 'rgba(90,55,25,.07)' : 'rgba(255,240,205,.09)'; const x = (i * 137.5) % w, y = (i * 91.7) % h; g.beginPath(); g.ellipse(x, y, 5 + (i % 7) * 4, 3 + (i % 5) * 2, i, 0, 7); g.fill(); } g.strokeStyle = e; g.lineWidth = Math.max(4, w * 0.018); g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth); }
export function text(g, t, x, y, px, c = PAL.ink, max = 1e9, wt = 800) { g.fillStyle = c; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = px; g.font = `${wt} ${s}px ${FN}`; while (g.measureText(t).width > max && s > 8) { s -= 1; g.font = `${wt} ${s}px ${FN}`; } g.fillText(t, x, y); }

export function createKit(env) {
  const own = [], root = new THREE.Group(), mat = env.mats.facade; root.name = 'fort-secret'; let water = null, pool = null;
  const add = (m, to = root) => { to.add(m); return m; }, yawOf = (d) => fortHeading(d[0], d[1]);
  const kit = {
    THREE, own, root, mat, add, yawOf,
    world: (a, y, b) => { const p = fortW(a, b); return new THREE.Vector3(p[0], y, p[1]); },
    group(name) { const g = new THREE.Group(); g.name = 'fort-secret-' + name; root.add(g); return g; },
    /** אוסף קבוע: o.at2(a, b, y, d) ואז box / cyl / rod … ; בסוף done(name) */
    out(k = 0.3) { const o = new Out(H); o.k = k; o.at2 = (a, b, y, d = [1, 0]) => { const p = fortW(a, b); return o.at(p[0], p[1], yawOf(d), y); }; o.done = (name, to) => add(o.mesh(mat, 'fort-secret-' + name), to); return o; },
    /** חלק שזז, בנוי סביב (0,0,0), הפנים אל d */
    mv(a, y, b, d, fn, k = 0.45, to = root) { const p = fortW(a, b), m = part(H, mat, p[0], y, p[1], yawOf(d), (o) => { o.k = k; fn(o); }); return add(m, to); },
    place(m, a, y, b) { const p = fortW(a, b); m.position.set(p[0], y, p[1]); },
    board(a, y, b, d, w, h, px, draw, o = {}, to = root) { const m = plate(own, w, h, px, draw, { tint: '#efe2c8', ...o }), p = fortW(a, b); m.position.set(p[0], y, p[1]); m.rotation.y = -yawOf(d); if (o.flat) { m.rotation.order = 'YXZ'; m.rotation.x = Math.PI / 2; } return add(m, to); },
    /** להבה: הילה וגוף. size 0 — כבויה */
    flame(a, y, b, to = root) { const p = fortW(a, b), g = new THREE.Group(); g.position.set(p[0], y, p[1]); const c = part(H, mat, 0, 0, 0, 0, (o) => { o.cyl(0, 0, 0, 0.24, 0.36, 0.3, ['#ff7a1e', 1.5], 9).cyl(0, 0.3, 0, 0.36, 0.02, 1.15, ['#ff9a2c', 1.7], 9).cyl(0, 0.1, 0.02, 0.2, 0.02, 0.85, ['#ffe08a', 2.2], 7); }), h = halos(own, [[0, 0.5, 0, 1]]); g.add(c, h); add(g, to); const s = { s: 0, v: 0 }; const seed = Math.abs(a * 3.1 + b * 7.7); return { g, set(v) { s.v = v; }, snap() { s.s = s.v; }, step(dt, t) { s.s += (s.v - s.s) * Math.min(1, dt * 2.5); const f = s.s * (0.9 + 0.1 * Math.sin(t * 9 + seed) + 0.07 * Math.sin(t * 23 + seed)); g.visible = s.s > 0.03; c.scale.set(0.7 + 0.5 * f, f * 1.15, 0.7 + 0.5 * f); h.children[0].scale.setScalar(7.5 * f); } }; },
    halo(list, to = root) { return add(halos(own, list.map(([a, y, b, s]) => { const p = fortW(a, b); return [p[0], y, p[1], s]; })), to); },
    /** אלומת אור: חרוט פתוח שנחלש כלפי מטה */
    beam(a, y0, b, y1, r0, r1, op = 0.2, color = '#cfe2ff', to = root) { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64; const g = cv.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, '#fff'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 4, 64); const t = new THREE.CanvasTexture(cv), M = new THREE.MeshBasicMaterial({ map: t, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, y0 - y1, 18, 1, true), M), p = fortW(a, b); m.position.set(p[0], (y0 + y1) / 2, p[1]); m.userData.shadow = false; m.userData.tcShadowSet = true; m.renderOrder = 4; own.push(t, M); return add(m, to); },
    /** מרקם מים אחד לכל המשטחים והמפלים; נע ב-waterStep */
    waterTex() { if (water) return water; const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#2b8c92'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 150; i++) { const x = (i * 71.3) % 256, y = (i * 113.9) % 256, l = 12 + (i % 9) * 6; g.strokeStyle = i % 3 ? 'rgba(180,240,240,.28)' : 'rgba(12,60,74,.35)'; g.lineWidth = 1.5 + (i % 3); for (const oy of [0, -256]) { g.beginPath(); g.moveTo(x, y + oy); g.quadraticCurveTo(x + 5, y + oy + l / 2, x - 2, y + oy + l); g.stroke(); } } water = new THREE.CanvasTexture(cv); water.wrapS = water.wrapT = THREE.RepeatWrapping; water.colorSpace = THREE.SRGBColorSpace; own.push(water); return water; },
    /** פני מים עומדים: כהים, עם רשת אור עדינה */
    poolTex() { if (pool) return pool; const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d'); g.fillStyle = '#1d5a63'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 260; i++) { const x = (i * 197.3) % 512, y = (i * 331.7) % 512, r = 14 + (i % 11) * 5; for (const ox of [0, -512, 512]) for (const oy of [0, -512, 512]) { if (x + ox < -80 || x + ox > 592 || y + oy < -80 || y + oy > 592) continue; g.strokeStyle = i % 3 ? 'rgba(150,226,226,.10)' : 'rgba(6,30,40,.20)'; g.lineWidth = 2 + (i % 4); g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.55, i, 0, 6.3); g.stroke(); } } pool = new THREE.CanvasTexture(cv); pool.wrapS = pool.wrapT = THREE.RepeatWrapping; pool.colorSpace = THREE.SRGBColorSpace; pool.anisotropy = 4; own.push(pool); return pool; },
    waterStep(dt) { if (pool) { pool.offset.x = (pool.offset.x + dt * 0.012) % 1; pool.offset.y = (pool.offset.y + dt * 0.02) % 1; } if (water) { water.offset.y = (water.offset.y + dt * 0.55) % 1; } },
    /** משטח/מפל מים מנקודות מקומיות [a, y, b] ×4; uv במטרים: v לאורך הזרימה (0→3, 1→2) */
    sheet(pts, o = {}, to = root) { const g = new THREE.BufferGeometry(), P = [], U = [], n = o.n || 1, L = (p, q) => Math.hypot(...p.map((v, i) => v - q[i])), w = L(pts[0], pts[1]) / (o.uv || 2.2), l = L(pts[0], pts[3]) / (o.uv || 2.6); for (let i = 0; i < n; i++) for (const [s, t] of [[0, i], [1, i], [1, i + 1], [0, i], [1, i + 1], [0, i + 1]]) { const k = t / n, q = [0, 1, 2].map((j) => (pts[0][j] * (1 - s) + pts[1][j] * s) * (1 - k) + (pts[3][j] * (1 - s) + pts[2][j] * s) * k), p = fortW(q[0], q[2]); P.push(p[0], q[1], p[1]); U.push(s * w, k * l); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); const M = new THREE.MeshBasicMaterial({ map: o.pool ? kit.poolTex() : kit.waterTex(), transparent: true, opacity: o.op ?? 0.85, side: THREE.DoubleSide, depthWrite: false, color: o.color || '#d8fffb', fog: o.fog !== false }); own.push(M); const m = new THREE.Mesh(g, M); m.userData.shadow = false; m.userData.tcShadowSet = true; m.renderOrder = o.order || 3; return add(m, to); },
    mesher(light, tint) { const m = new Mesher(fortFrame); m.set({ mode: IN, kind: K.MASON, pat: 0, light, shade: tint || null, tess: 1.8 }); m.done = (name, to = root) => { const q = new THREE.Mesh(m.g.build(), mat); q.name = 'fort-secret-' + name; q.userData.shadow = false; q.userData.tcShadowSet = true; q.castShadow = false; q.receiveShadow = false; return add(q, to); }; return m; },
    dispose() { root.traverse((o) => { if (o.geometry && !o.isSprite) o.geometry.dispose(); }); for (const o of own) if (o.dispose) o.dispose(); own.length = 0; root.clear(); },
  };
  return kit;
}
export const ease = (cur, to, dt, k = 3) => cur + (to - cur) * Math.min(1, dt * k);
export const toward = (cur, to, v) => cur + Math.sign(to - cur) * Math.min(Math.abs(to - cur), v);
