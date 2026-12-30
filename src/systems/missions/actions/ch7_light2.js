// "האור השני" על הגבעה (פרק 7, מכונה 125): מה שרואים בעיר אחרי m33 — יסוד אבן עגול, פיגום, ערמת אבנים ושלט "כאן ייבנה האור השני".
// נבנה פעם אחת כשהדגל light2_site דולק (רשת אחת ושלט אחד), ורק כשהשחקן במרחק של עד 900 מ' ממנו. בלי הדגל — כלום.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const SITE = { x: 3398, z: 624, r: 5.2 }; // מתחת לתצפית (מדרום לחניון של הרכבל), מעל הבית של יוסף
let ctx = null, G = null, wait = 0;
const flag = (n) => { try { const M = ctx.api('missions'); return !!(M && M.flag && M.flag(n)); } catch { return false; } };

function build() {
  const W = ctx.api('world'), C = ctx.api('city'), L = [], c = new THREE.Color(), o = new THREE.Object3D();
  const gy = (x, z) => { const r = C && C.heightOnRoad ? C.heightOnRoad(x, z) : null; return Number.isFinite(r) && r != null ? r : W.heightAt(x, z); };
  let y = -1e9; for (let i = 0; i < 12; i++) y = Math.max(y, gy(SITE.x + Math.cos(i * 0.52) * SITE.r, SITE.z + Math.sin(i * 0.52) * SITE.r));
  const put = (g, col, x, yy, z, ry = 0, rx = 0, rz = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); o.position.set(x, yy, z); o.rotation.set(rx, ry, rz, 'YXZ'); o.updateMatrix(); g.applyMatrix4(o.matrix); c.set(col); const n = g.attributes.position.count, a = new Float32Array(n * 3), N = g.attributes.normal; for (let i = 0; i < n; i++) { const k = 0.8 + 0.2 * Math.max(0, N.getY(i)); a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); L.push(g); };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 8, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
  // היסוד: שתי מדרגות עגולות, ומעליהן שלוש שורות אבן של הקיר (פתח לדלת לכיוון הדרך)
  put(cyl(SITE.r, SITE.r + 0.2, 4.4, 28), '#b9a98a', 0, -1.95, 0); put(cyl(4.3, 4.3, 0.35, 28), '#cdbd9c', 0, 0.42, 0);
  const S = ['#d9c7a0', '#cdb98f', '#e2d2ae', '#c4b087'];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 18; i++) { const a = (i + (j % 2) * 0.5) / 18 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - 0.6), Math.cos(a - 0.6))) < 0.3 || (j === 3 && i % 3 !== 0)) continue; put(box(1.16, 0.5, 0.7), S[(i * 5 + j * 3) % 4], Math.cos(a) * 3.55, 0.86 + j * 0.53, Math.sin(a) * 3.55, -a + Math.PI / 2); }
  // פיגום מסביב, עם קרשים וסולם
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2, x = Math.cos(a) * 4.7, z = Math.sin(a) * 4.7, x2 = Math.cos(b) * 4.7, z2 = Math.sin(b) * 4.7, m = [(x + x2) / 2, (z + z2) / 2], len = Math.hypot(x2 - x, z2 - z), h = -Math.atan2(z2 - z, x2 - x);
    put(cyl(0.05, 0.05, 7.4, 6), '#8b949b', x, 3.7, z); for (const yy of [2.5, 4.9]) { put(box(len, 0.06, 0.06), '#8b949b', m[0], yy, m[1], h); put(box(len, 0.06, 0.06), '#d9a441', m[0], yy + 1, m[1], h); if (i !== 1) put(box(len, 0.05, 0.62), i % 2 ? '#b98a55' : '#a97d4c', m[0] * 0.93, yy - 0.02, m[1] * 0.93, h); } }
  // ערמת אבנים, שקי מלט ומריצה
  const py = gy(SITE.x + 7.6, SITE.z + 2) - y - 0.12, pz = gy(SITE.x + 7, SITE.z - 1.4) - y - 0.1;
  for (let i = 0; i < 9; i++) put(box(0.9, 0.42, 0.55), S[i % 4], 6.6 + (i % 3) * 0.95, py + 0.2 + Math.floor(i / 6) * 0.44, 1.6 + Math.floor((i % 6) / 3) * 0.66, (i % 2) * 0.08);
  for (let i = 0; i < 5; i++) put(box(0.62, 0.2, 0.4), '#b7b3a8', 6.7 + (i % 2) * 0.66, pz + 0.1 + Math.floor(i / 2) * 0.2, -1.4, i * 0.05);
  // רגלי השלט
  const sx = -6.4, sz = 5.2, sy = gy(SITE.x + sx, SITE.z + sz) - y;
  for (const e of [-1.9, 1.9]) put(box(0.14, 3.9, 0.12), '#7a5a38', sx + Math.cos(0.35) * e - 0.03, sy + 1.6, sz + Math.sin(0.35) * e - 0.1);
  const geo = mergeGeometries(L, false); for (const g of L) g.dispose();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.02 }), m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true;
  // השלט
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 384; const g = cv.getContext('2d'); g.fillStyle = '#14344f'; g.fillRect(0, 0, 768, 384); g.strokeStyle = '#e0b040'; g.lineWidth = 14; g.strokeRect(14, 14, 740, 356); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const F = (t, px, yy, col) => { g.font = `900 ${px}px Rubik,Heebo,Assistant,Arial,sans-serif`; g.fillStyle = col; g.fillText(t, 384, yy, 690); }; F('כאן ייבנה', 78, 108, '#ffffff'); F('האור השני', 118, 218, '#ffd56a'); F('על שם גרשון ברק · בעבודה: צוות טורבו וכל העיר', 34, 322, '#d8e6f0');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.18, side: THREE.FrontSide }), sg = new THREE.PlaneGeometry(4.4, 2.2), s = new THREE.Mesh(sg, sm);
  s.position.set(sx, sy + 2.5, sz); s.rotation.y = -0.35;
  G = new THREE.Group(); G.name = 'light2-site'; G.position.set(SITE.x, y, SITE.z); G.add(m, s); G.userData.own = [geo, mat, tex, sm, sg];
  G.userData.solid = C && C.addSolid ? C.addSolid({ id: 'light2-site', minX: SITE.x - 3.7, maxX: SITE.x + 3.7, minZ: SITE.z - 3.7, maxZ: SITE.z + 3.7, y0: y - 2, y1: y + 3, h: 5 }) : null;
  ctx.api('render').add(G);
}
function drop() { if (!G) return; const C = ctx.api('city'); if (G.userData.solid && C.removeSolid) C.removeSolid(G.userData.solid); ctx.api('render').remove(G); for (const q of G.userData.own) q.dispose(); G = null; }
export const WORLD = {
  init(c) { ctx = c; },
  tick() {
    if (++wait % 2) return; // פעם בשנייה
    const on = flag('light2_site'); if (!on) { if (G) drop(); return; }
    const p = ctx.api('player').position(); if (!p || !Number.isFinite(p.x)) return;
    const d = Math.hypot(p.x - SITE.x, p.z - SITE.z);
    if (!G && d < 900) build(); else if (G && d > 1100) drop();
  },
  dispose() { drop(); },
};
