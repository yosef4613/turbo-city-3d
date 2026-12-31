// "האור השני" על הגבעה (פרק 7, מכונה 125): מה שרואים בעיר, לפי הדגל האחרון שדולק:
//   light2_site (אחרי m33) — יסוד אבן, פיגום ושלט · light2_walls (אחרי m34) — הקירות עומדים, פתוח למעלה ·
//   light2_tower (באמצע m35) — עדשה, כיפה ודלת, חשוך · light2_lit (באמצע m36) — אלומה והילה בכל לילה.
// נבנה פעם אחת לכל מצב, ורק כשהשחקן קרוב (900 מ', ומגדל גמור 1800 מ'). ההילה והאלומה — רק בלילה. בלי דגל — כלום.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addFx, removeFx } from '../jobs/fx.js';

export const SITE = { x: 3398, z: 624, r: 5.2 }; // מתחת לתצפית (מדרום לחניון של הרכבל), מעל הבית של יוסף
export const TOP = 9.35; // גובה הטבעת של העדשה, מעל היסוד
let ctx = null, G = null, wait = 0, lvl = 0, L2 = null, fxo = null;
const flag = (n) => { try { const M = ctx.api('missions'); return !!(M && M.flag && M.flag(n)); } catch { return false; } };

const gy = (x, z) => { const C = ctx.api('city'), r = C && C.heightOnRoad ? C.heightOnRoad(x, z) : null; return Number.isFinite(r) && r != null ? r : ctx.api('world').heightAt(x, z); };
// גובה היסוד (מעל הים)
export function siteY() { let y = -1e9; for (let i = 0; i < 12; i++) y = Math.max(y, gy(SITE.x + Math.cos(i * 0.52) * SITE.r, SITE.z + Math.sin(i * 0.52) * SITE.r)); return y; }

// העדשה: זכוכית עם טבעות (פרנל) במסגרת פליז. רדיוס 0.62, גובה 1.36, הראשית בתחתית. glow(0..1) — האור שבתוכה
export function makeLens() {
  const P = [[0.16, 0.1]]; for (let i = 0; i < 11; i++) { const t = (i + 0.5) / 11, r = 0.2 + 0.4 * Math.sin(Math.PI * (0.1 + 0.8 * t)), y = 0.1 + i * 0.105; P.push([r, y + 0.012], [r + 0.045, y + 0.05], [r - 0.012, y + 0.1]); } P.push([0.16, 1.27]);
  const gg = new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), 22);
  const gm = new THREE.MeshStandardMaterial({ color: 0xbfe9f0, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.62, emissive: 0xffe2a0, emissiveIntensity: 0.05, side: THREE.DoubleSide, forceSinglePass: true });
  const L = [], o = new THREE.Object3D(), put = (g, x, y, z, rx = 0) => { g = g.index ? g.toNonIndexed() : g; o.position.set(x, y, z); o.rotation.set(rx, 0, 0); o.updateMatrix(); g.applyMatrix4(o.matrix); L.push(g); };
  for (const y of [0.05, 1.31]) put(new THREE.CylinderGeometry(0.6, 0.62, 0.09, 22), 0, y, 0);
  put(new THREE.TorusGeometry(0.655, 0.025, 6, 26), 0, 0.68, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; put(new THREE.CylinderGeometry(0.022, 0.022, 1.26, 6), Math.cos(a) * 0.66, 0.68, Math.sin(a) * 0.66); }
  const fg = mergeGeometries(L, false); for (const g of L) g.dispose();
  const fm = new THREE.MeshStandardMaterial({ color: 0xc99a3e, roughness: 0.35, metalness: 0.6 });
  const g = new THREE.Group(), a = new THREE.Mesh(fg, fm), b = new THREE.Mesh(gg, gm); a.castShadow = true; b.renderOrder = 3; g.add(a, b); g.name = 'light2-lens';
  g.userData.own = [gg, gm, fg, fm]; g.userData.glow = (k) => { gm.emissiveIntensity = 0.05 + k * 1.5; gm.opacity = 0.62 + 0.3 * k; };
  return g;
}

function build(level) {
  const C = ctx.api('city'), L = [], c = new THREE.Color(), o = new THREE.Object3D(), y = siteY(), done = level >= 3;
  const put = (g, col, x, yy, z, ry = 0, rx = 0, rz = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); o.position.set(x, yy, z); o.rotation.set(rx, ry, rz, 'YXZ'); o.updateMatrix(); g.applyMatrix4(o.matrix); c.set(col); const n = g.attributes.position.count, a = new Float32Array(n * 3), N = g.attributes.normal; for (let i = 0; i < n; i++) { const k = 0.8 + 0.2 * Math.max(0, N.getY(i)); a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); L.push(g); };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 8, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
  // היסוד: שתי מדרגות עגולות, ומעליהן שלוש שורות אבן של הקיר (פתח לדלת לכיוון הדרך)
  put(cyl(SITE.r, SITE.r + 0.2, 4.4, 28), '#b9a98a', 0, -1.95, 0); put(cyl(4.3, 4.3, 0.35, 28), '#cdbd9c', 0, 0.42, 0);
  const S = ['#d9c7a0', '#cdb98f', '#e2d2ae', '#c4b087'];
  const rows = level >= 2 ? 16 : 4, inset = (j) => (level >= 2 ? 3.55 - Math.max(0, j - 3) * 0.035 : 3.55);
  for (let j = 0; j < rows; j++) for (let i = 0; i < 18; i++) { const a = (i + (j % 2) * 0.5) / 18 * Math.PI * 2; if ((j < 4 && Math.abs(Math.atan2(Math.sin(a - 0.6), Math.cos(a - 0.6))) < 0.3) || (level < 2 && j === 3 && i % 3 !== 0) || ((j === 7 || j === 11) && i % 6 === 2)) continue; put(box(1.16 * inset(j) / 3.55 + 0.02, 0.5, 0.7), S[(i * 5 + j * 3) % 4], Math.cos(a) * inset(j), 0.86 + j * 0.53, Math.sin(a) * inset(j), -a + Math.PI / 2); }
  if (level >= 2) { put(cyl(3.75, 3.5, 0.3, 28), '#cdbd9c', 0, TOP - 0.22, 0); put(cyl(1.0, 1.05, 0.14, 24), '#c99a3e', 0, TOP, 0); }
  if (done) {
    // המרפסת, העמודים, הכיפה מהמסגרייה, הדלת והמדרגות של מגה־מוטורס
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; put(cyl(0.03, 0.03, 1, 5), '#2c3d4c', Math.cos(a) * 3.55, TOP + 0.4, Math.sin(a) * 3.55); }
    for (const h of [0.5, 0.9]) put(new THREE.TorusGeometry(3.55, 0.035, 5, 36), '#2c3d4c', 0, TOP + h, 0, 0, Math.PI / 2);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; put(cyl(0.06, 0.06, 2.7, 6), '#2c3d4c', Math.cos(a) * 1.75, TOP + 1.3, Math.sin(a) * 1.75); }
    put(cyl(2.05, 2.05, 0.18, 24), '#2c3d4c', 0, TOP + 2.68, 0); put(new THREE.SphereGeometry(1.95, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#b5533a', 0, TOP + 2.75, 0); put(cyl(0.05, 0.05, 1.1, 6), '#c99a3e', 0, TOP + 5.1, 0); put(new THREE.SphereGeometry(0.2, 10, 8), '#c99a3e', 0, TOP + 4.8, 0);
    const da = 0.6, dx = Math.cos(da), dz = Math.sin(da); put(box(1.5, 2.3, 0.16), '#6a4426', dx * 3.42, 1.72, dz * 3.42, -da + Math.PI / 2); put(box(1.75, 0.2, 0.75), '#cdbd9c', dx * 3.5, 2.98, dz * 3.5, -da + Math.PI / 2);
    for (let i = 0; i < 3; i++) put(box(1.5, 0.2, 0.42), '#3b5676', dx * (5.5 + i * 0.4), 0.02 - i * 0.2, dz * (5.5 + i * 0.4), -da + Math.PI / 2);
  }
  // פיגום מסביב, עם קרשים וסולם
  if (!done) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2, x = Math.cos(a) * 4.7, z = Math.sin(a) * 4.7, x2 = Math.cos(b) * 4.7, z2 = Math.sin(b) * 4.7, m = [(x + x2) / 2, (z + z2) / 2], len = Math.hypot(x2 - x, z2 - z), h = -Math.atan2(z2 - z, x2 - x);
    put(cyl(0.05, 0.05, 7.4, 6), '#8b949b', x, 3.7, z); for (const yy of [2.5, 4.9]) { put(box(len, 0.06, 0.06), '#8b949b', m[0], yy, m[1], h); put(box(len, 0.06, 0.06), '#d9a441', m[0], yy + 1, m[1], h); if (i !== 1) put(box(len, 0.05, 0.62), i % 2 ? '#b98a55' : '#a97d4c', m[0] * 0.93, yy - 0.02, m[1] * 0.93, h); } }
  // ערמת אבנים, שקי מלט ומריצה
  const py = gy(SITE.x + 7.6, SITE.z + 2) - y - 0.12, pz = gy(SITE.x + 7, SITE.z - 1.4) - y - 0.1;
  if (!done) for (let i = 0; i < 9; i++) put(box(0.9, 0.42, 0.55), S[i % 4], 6.6 + (i % 3) * 0.95, py + 0.2 + Math.floor(i / 6) * 0.44, 1.6 + Math.floor((i % 6) / 3) * 0.66, (i % 2) * 0.08);
  if (!done) for (let i = 0; i < 5; i++) put(box(0.62, 0.2, 0.4), '#b7b3a8', 6.7 + (i % 2) * 0.66, pz + 0.1 + Math.floor(i / 2) * 0.2, -1.4, i * 0.05);
  // רגלי השלט
  const sx = -6.4, sz = 5.2, sy = gy(SITE.x + sx, SITE.z + sz) - y;
  if (!done) for (const e of [-1.9, 1.9]) put(box(0.14, 3.9, 0.12), '#7a5a38', sx + Math.cos(0.35) * e - 0.03, sy + 1.6, sz + Math.sin(0.35) * e - 0.1);
  const geo = mergeGeometries(L, false); for (const g of L) g.dispose();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.02 }), m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true;
  // השלט, ובמגדל הגמור — הלוח שליד הדלת
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 384; const g = cv.getContext('2d'); g.fillStyle = '#14344f'; g.fillRect(0, 0, 768, 384); g.strokeStyle = '#e0b040'; g.lineWidth = 14; g.strokeRect(14, 14, 740, 356); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const F = (t, px, yy, col) => { g.font = `900 ${px}px Rubik,Heebo,Assistant,Arial,sans-serif`; g.fillStyle = col; g.fillText(t, 384, yy, 690); }; if (done) { F('האור של גרשון ברק', 82, 130, '#ffd56a'); F('הוא כיבה, כדי שיגיעו הביתה.', 52, 252, '#ffffff'); } else { F('כאן ייבנה', 78, 108, '#ffffff'); F('האור השני', 118, 218, '#ffd56a'); F('על שם גרשון ברק · בעבודה: צוות טורבו וכל העיר', 34, 322, '#d8e6f0'); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.18, side: THREE.FrontSide }), sg = new THREE.PlaneGeometry(done ? 1.3 : 4.4, done ? 0.65 : 2.2), s = new THREE.Mesh(sg, sm);
  if (done) { const a = PLAQUE.a; s.position.set(Math.cos(a) * 3.98, 1.95, Math.sin(a) * 3.98); s.rotation.y = -a + Math.PI / 2; } else { s.position.set(sx, sy + 2.5, sz); s.rotation.y = -0.35; }
  G = new THREE.Group(); G.name = 'light2-site'; G.position.set(SITE.x, y, SITE.z); G.add(m, s); G.userData.own = [geo, mat, tex, sm, sg]; lvl = level; G.userData.level = level;
  if (done) { const q = makeLens(); q.scale.setScalar(1.45); q.position.y = TOP + 0.08; G.add(q); G.userData.own.push(...q.userData.own); G.userData.lens = q; }
  G.userData.solid = C && C.addSolid ? C.addSolid({ id: 'light2-site', minX: SITE.x - 3.7, maxX: SITE.x + 3.7, minZ: SITE.z - 3.7, maxZ: SITE.z + 3.7, y0: y - 2, y1: y + (level >= 2 ? TOP : 3), h: level >= 2 ? 11 : 5 }) : null;
  ctx.api('render').add(G);
}
function drop() { if (!G) return; const C = ctx.api('city'); if (G.userData.solid && C.removeSolid) C.removeSolid(G.userData.solid); ctx.api('render').remove(G); for (const q of G.userData.own) q.dispose(); G = null; }

// האור בלילה: הילה שרואים מכל העיר, ושתי אלומות שמסתובבות לאט. off(true) — הבמה של m36 מציירת בעצמה
let quiet = false;
export const mute = (v) => { quiet = !!v; if (L2) L2.visible = false; };
function light(on) {
  if (!on) { if (L2) L2.visible = false; return; }
  if (!L2) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), g = q.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,240,205,.7)'); g.addColorStop(0.55, 'rgba(255,225,160,.14)'); g.addColorStop(1, 'rgba(255,220,150,0)'); q.fillStyle = g; q.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: 0xffe6b0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.renderOrder = 6;
    const b = [], e = new THREE.Color(); for (const d of [1, -1]) { const k = new THREE.CylinderGeometry(9, 0.5, 260, 16, 1, true); k.translate(0, 130, 0); k.rotateZ(-d * Math.PI / 2); const P = k.attributes.position, a = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const v = 1 - Math.min(1, Math.abs(P.getX(i)) / 260); e.setRGB(1, 0.88, 0.62).multiplyScalar(v * 0.3); a.set([e.r, e.g, e.b], i * 3); } k.setAttribute('color', new THREE.BufferAttribute(a, 3)); b.push(k); }
    const bg = mergeGeometries(b, false); for (const k of b) k.dispose();
    const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, fog: false })); m.renderOrder = 5;
    L2 = new THREE.Group(); L2.name = 'light2-beam'; L2.add(s, m); L2.position.set(SITE.x, siteY() + TOP + 1.1, SITE.z); L2.userData = { s, m, own: [t, s.material, bg, m.material] };
    ctx.api('render').add(L2);
    fxo = addFx({ frame(dt) { if (!L2 || !L2.visible) return; m.rotation.y += dt * 0.35; const k = ctx.api('render').camera(), d = k ? k.position.distanceTo(L2.position) : 500; s.scale.setScalar(10 + d * 0.024); m.visible = d < 1500; m.material.opacity = 0.16 + 0.84 * Math.max(0, Math.min(1, (d - 25) / 260)); /* מקרוב היא נראתה כמו צינור לבן */ } });
  }
  L2.visible = true;
}
export const PLAQUE = { a: 1.02 }; // הזווית של הלוח, מימין לדלת
export const WORLD = {
  init(c) { ctx = c; },
  tick() {
    if (++wait % 2) return; // פעם בשנייה
    const want = flag('light2_lit') ? 4 : flag('light2_tower') ? 3 : flag('light2_walls') ? 2 : flag('light2_site') ? 1 : 0;
    if (!want) { if (G) drop(); light(false); return; }
    const p = ctx.api('player').position(); if (!p || !Number.isFinite(p.x)) return;
    const d = Math.hypot(p.x - SITE.x, p.z - SITE.z), R = want >= 3 ? 1800 : 900;
    if (G && Math.min(3, want) !== lvl) drop();
    if (!G && d < R) build(Math.min(3, want)); else if (G && d > R + 200) drop();
    const h = ctx.clock ? ctx.clock.tod : 12;
    const on = want === 4 && !quiet && (h > 18.8 || h < 5.6); light(on); if (G && G.userData.lens) G.userData.lens.userData.glow(on ? 1 : 0);
  },
  dispose() { drop(); if (L2) { ctx.api('render').remove(L2); for (const q of L2.userData.own) q.dispose(); L2 = null; removeFx(fxo); } },
};
