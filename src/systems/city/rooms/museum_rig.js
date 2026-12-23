// מוזיאון המדע — החלקים הנעים של כל התצוגות ברשת אחת (קריאת ציור אחת), ועוד רשת אחת לאלומות אור והילות (חיבורית).
// לכל חלק יש שורה בטקסטורה קטנה: מטריצה (3 פיקסלים) וגוון+זוהר (פיקסל רביעי). השיידר קורא אותה לפי מספר החלק, כך שהמעבד מעדכן רק מספרים.
// החומר הוא החומר של הערכה (אותו אור אפוי), עם תוספת קטנה בשיידר הקודקודים.
//
// מרחב "הצופה" של תצוגה: X ימינה, Y למעלה, Z אל מי שעומד מולה.
import * as THREE from 'three';
import { RoomGeo } from './kit_geo.js';
import { createRoomMaterial } from './kit_mat.js';
import { m } from './civic_mat.js';

const W = 4;
const PART_GLSL = `attribute float aPart; uniform highp sampler2D uPart;
mat4 partM(out vec4 pt) { int i = int(aPart + 0.5); vec4 a = texelFetch(uPart, ivec2(0, i), 0), b = texelFetch(uPart, ivec2(1, i), 0), c = texelFetch(uPart, ivec2(2, i), 0); pt = texelFetch(uPart, ivec2(3, i), 0); return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0); }
`;

export function createRig(max = 420) {
  const data = new Float32Array(max * W * 4), tex = new THREE.DataTexture(data, W, max, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.name = 'museum-parts';
  const geos = { solid: new RoomGeo(26000), add: new RoomGeo(3000) }, marks = { solid: [], add: [] }, ids = new Map(), frames = new Map();
  for (const k in geos) geos[k].room('*');
  let n = 0;
  const E = new THREE.Matrix4(), L = new THREE.Matrix4(), S = new THREE.Matrix4(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), col = new THREE.Color(), cc = new Map();
  const rgb = (c) => { let v = cc.get(c); if (!v) { col.set(c); v = [Math.sqrt(col.r), Math.sqrt(col.g), Math.sqrt(col.b)]; if (cc.size < 400) cc.set(c, v); } return v; };
  const meshes = [];
  const rig = {
    /** המסגרת של תצוגה: נקודה בקומה וכיוון (כמו rotation.y) */
    frame(id, x, z, rotY, y = 0) { frames.set(id, new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z)); rig.cur = id; return rig; },
    use(id) { rig.cur = id; return rig; },
    /** חלק חדש: draw(g) במרחב של החלק. kind 'solid' | 'add' */
    part(id, draw, kind = 'solid') { if (n >= max) throw new Error('יותר מדי חלקים'); const g = geos[kind]; g.at(0, 0, 0, 0); const a = g.n; draw(g); marks[kind].push([a, g.n, n]); ids.set(id, { i: n++, f: frames.get(rig.cur) }); rig.set(id, {}); return rig; },
    /** הצבה: x,y,z · rx,ry,rz · s או sx,sy,sz · k (גזירה: y += k·x) · tint (צבע שכופל) · glow (תוספת זוהר) · off */
    set(id, o) {
      const p = ids.get(id); if (!p) return; const j = p.i * W * 4;
      if (o.off) { for (let q = 0; q < 12; q++) data[j + q] = 0; data[j + 3] = 0; data[j + 7] = -50; return; }
      const s = o.s ?? 1, sx = (o.sx ?? 1) * s, sy = (o.sy ?? 1) * s, sz = (o.sz ?? 1) * s;
      eu.set(o.rx || 0, o.ry || 0, o.rz || 0); L.makeRotationFromEuler(eu); L.setPosition(o.x || 0, o.y || 0, o.z || 0);
      S.set(sx, 0, 0, 0, (o.k || 0) * sx, sy, 0, 0, 0, 0, sz, 0, 0, 0, 0, 1);
      E.multiplyMatrices(p.f, L).multiply(S); const e = E.elements;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[j + r * 4 + c] = e[c * 4 + r];
      const t = o.tint ? rgb(o.tint) : null; data[j + 12] = t ? t[0] : 1; data[j + 13] = t ? t[1] : 1; data[j + 14] = t ? t[2] : 1; data[j + 15] = o.glow || 0;
    },
    has: (id) => ids.has(id),
    /** לבדיקות: מיקום וסיבוב של חלק (12 מספרים) */
    read: (id) => { const p = ids.get(id); return p ? Array.from(data.slice(p.i * W * 4, p.i * W * 4 + 16)).map((v) => +v.toFixed(4)) : null; },
    flush() { tex.needsUpdate = true; },
    count: () => n,
    /** U — המשותפים של המבנה, US — של הקומה. מחזיר את הרשתות */
    build(U, US, layer) {
      for (const kind of ['solid', 'add']) {
        const b = geos[kind].build(), nv = b.geo.attributes.position.count, a = new Float32Array(nv); for (const [x, y, i] of marks[kind]) a.fill(i, x, y); b.geo.setAttribute('aPart', new THREE.BufferAttribute(a, 1));
        const mat = kind === 'solid' ? solidMat(U, US, tex) : addMat(U, tex), me = new THREE.Mesh(b.geo, mat); me.name = 'museum-' + kind; me.frustumCulled = false; if (kind === 'add') me.renderOrder = 6;
        me.layers.set(layer); me.castShadow = me.receiveShadow = false; me.userData.shadow = false; me.userData.tcShadowSet = true; meshes.push(me); rig[kind + 'Tris'] = b.tris;
      }
      tex.needsUpdate = true; return meshes;
    },
    dispose() { for (const me of meshes) { me.removeFromParent(); me.geometry.dispose(); me.material.dispose(); } tex.dispose(); },
  };
  return rig;
}
function solidMat(U, US, tex) {
  const mat = createRoomMaterial(U, US), base = mat.onBeforeCompile; mat.name = 'museum-rig';
  mat.onBeforeCompile = (sh) => {
    base(sh); sh.uniforms.uPart = { value: tex };
    sh.vertexShader = PART_GLSL + sh.vertexShader.replace('vec4 rp = vec4(position, 1.0); vec3 rn = normal;', 'vec4 pt; mat4 pM = partM(pt); vec4 rp = pM * vec4(position, 1.0); vec3 rn = normalize(mat3(pM) * normal + vec3(0.0, 1e-5, 0.0)); transformed = rp.xyz;')
      .replace('vTint.a = aMat.z;', 'vTint = vec4(aTint.rgb * pt.rgb, clamp(aMat.z + pt.a, 0.0, 1.0));');
  };
  mat.customProgramCacheKey = () => 'museum-rig-1';
  return mat;
}
// החיבור לתמונה קורה אחרי המרת הצבע למסך, לכן העוצמה נכתבת בחזקת 2.2: אלומה של 0.1 נראית 0.1 ולא 0.35
function addMat(U, tex) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); mat.fog = false; mat.name = 'museum-glow';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uPart: { value: tex }, uExp: U.uExp });
    sh.vertexShader = PART_GLSL + 'attribute vec4 aTint; varying vec4 vC;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 pt; mat4 pM = partM(pt); transformed = (pM * vec4(position, 1.0)).xyz; vC = vec4(aTint.rgb * aTint.rgb * pt.rgb * pt.rgb, aTint.a * max(0.0, 1.0 + pt.a));');
    sh.fragmentShader = 'uniform float uExp; varying vec4 vC;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = pow(vC.rgb * vC.a, vec3(2.2)) * uExp; diffuseColor.a = 1.0;');
  };
  mat.customProgramCacheKey = () => 'museum-glow-1';
  return mat;
}

// ---------- עזרי ציור ----------
/** תיבה סביב מרכז (x,y,z), עם תחתית */
export const bx = (g, x, y, z, w, h, d, mt, bev = 0, o) => g.box(x, y - h / 2, z, w, h, d, mt, { bottom: true, ao: 0.95, bev, ...o });
/** דיסק/טבעת עם ציר Z: r1 חיצוני, r0 פנימי (0 = דיסק), עובי t סביב z */
export function disc(g, x, y, z, r0, r1, t, mt, seg = 24, side = null) {
  const zf = z + t / 2, zb = z - t / 2, sm = side || mt;
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * 6.283185, b = ((i + 1) / seg) * 6.283185, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), P = (r, c, s, zz) => [x + r * c, y + r * s, zz], uv = (r, c, s) => [r * c, r * s];
    g.quad(P(r0, ca, sa, zf), P(r1, ca, sa, zf), P(r1, cb, sb, zf), P(r0, cb, sb, zf), [0, 0, 1], mt, [uv(r0, ca, sa), uv(r1, ca, sa), uv(r1, cb, sb), uv(r0, cb, sb)]);
    const cm = Math.cos((a + b) / 2), sn = Math.sin((a + b) / 2), L = (b - a) * r1;
    g.quad(P(r1, ca, sa, zb), P(r1, cb, sb, zb), P(r1, cb, sb, zf), P(r1, ca, sa, zf), [cm, sn, 0], sm, [[0, 0], [L, 0], [L, t], [0, t]], 0.9);
    if (r0 > 0.01) g.quad(P(r0, cb, sb, zb), P(r0, ca, sa, zb), P(r0, ca, sa, zf), P(r0, cb, sb, zf), [-cm, -sn, 0], sm, [[0, 0], [L, 0], [L, t], [0, t]], 0.7);
  }
}
/** מנסרה מתוך מצולע קמור/כוכבי סביב (cx,cy): pts [[x,y]…] נגד השעון, z0..z1 */
export function prism(g, pts, z0, z1, mt, side = null, c = null) {
  const n = pts.length, cx = c ? c[0] : pts.reduce((a, p) => a + p[0], 0) / n, cy = c ? c[1] : pts.reduce((a, p) => a + p[1], 0) / n;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 1e-6) continue;
    g.quad([cx, cy, z1], [a[0], a[1], z1], [b[0], b[1], z1], [cx, cy, z1], [0, 0, 1], mt, [[cx, cy], a, b, [cx, cy]]);
    g.quad([cx, cy, z0], [b[0], b[1], z0], [a[0], a[1], z0], [cx, cy, z0], [0, 0, -1], mt, [[cx, cy], b, a, [cx, cy]], 0.8);
    g.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], [dy / L, -dx / L, 0], side || mt, [[0, z0], [L, z0], [L, z1], [0, z1]], 0.9);
  }
}
/** כדור עם פסי רוחב: cols — חומרים מהקוטב העליון לתחתון */
export function bandBall(g, r, cols, seg = 20, rows = 14) {
  const f = (j) => cols[Math.min(cols.length - 1, Math.floor((j / rows) * cols.length))];
  for (let j = 0; j < rows; j++) { const mt = f(j), p0 = (j / rows) * Math.PI, p1 = ((j + 1) / rows) * Math.PI, row = [];
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * 6.283185, c = Math.cos(a), s = Math.sin(a), V = (p) => { const sp = Math.sin(p), cp = Math.cos(p); return g.v(sp * c * r, cp * r, sp * s * r, sp * c, cp, sp * s, a * r, p * r, mt, 0.82 + 0.18 * (cp * 0.5 + 0.5), 1); }; row.push([V(p0), V(p1)]); }
    for (let i = 0; i < seg; i++) { const [a, d] = row[i], [b, c] = row[i + 1]; g.tri(a, b, c); g.tri(a, c, d); } }
}
/** קשת/טבעת במישור XY או XZ ממוטות */
export function hoop(g, x, y, z, r, t, mt, seg = 32, plane = 'xz', a0 = 0, a1 = 6.283185, sides = 5) { const P = (a) => (plane === 'xz' ? [x + Math.cos(a) * r, y, z + Math.sin(a) * r] : [x + Math.cos(a) * r, y + Math.sin(a) * r, z]); for (let i = 0; i < seg; i++) g.rod(P(a0 + ((a1 - a0) * i) / seg), P(a0 + ((a1 - a0) * (i + 1)) / seg), t, mt, sides); }
/** הילה (לרשת החיבורית): דיסק שדועך לשוליים, פונה אל Z */
export function halo(g, r, mt, seg = 18) { for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.283185, b = ((i + 1) / seg) * 6.283185; g.quad([0, 0, 0], [Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(b) * r, Math.sin(b) * r, 0], [0, 0, 0], [0, 0, 1], mt, [[0, 0], [0, 0], [0, 0], [0, 0]], [1, 0, 0, 1]); } }
/** אלומה (לרשת החיבורית): חרוט מ-(0,0,0) למטה עד y=-h, עם רדיוסים, דועך */
export function cone(g, r0, r1, h, mt, a = 0.5, seg = 18) { for (let i = 0; i < seg; i++) { const u = (i / seg) * 6.283185, v = ((i + 1) / seg) * 6.283185, cu = Math.cos(u), su = Math.sin(u), cv = Math.cos(v), sv = Math.sin(v); g.quad([cu * r1, -h, su * r1], [cv * r1, -h, sv * r1], [cv * r0, 0, sv * r0], [cu * r0, 0, su * r0], [cu, 0, su], mt, [[0, 0], [0, 0], [0, 0], [0, 0]], [0, 0, a, a]); } }
/** גיד זורם: רצועה שטוחה בין שתי נקודות (לרשת החיבורית) ברוחב w, רך בצדדים; p, q — [x,y,z], e — כיוון הרוחב */
export function beam(g, p, q, w0, w1, e, mt, a0 = 0.6, a1 = 0.1) { for (const s of [-1, 1]) g.quad(p, q, [q[0] + e[0] * w1 * s, q[1] + e[1] * w1 * s, q[2] + e[2] * w1 * s], [p[0] + e[0] * w0 * s, p[1] + e[1] * w0 * s, p[2] + e[2] * w0 * s], [0, 0, 1], mt, [[0, 0], [0, 0], [0, 0], [0, 0]], [a0, a1, 0, 0]); }
export { m };
