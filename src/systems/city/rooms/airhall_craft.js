// כלי טיס לתצוגה באולם "טורבו אוויר": אותו דגם בדיוק שטסים בו (vehicles/air/models.js), מומר לחומר של ערכת החדרים (צבע לקודקוד).
// קריאת ציור אחת לכלי, ועוד אחת לסמל שעל הזנב. בלי תוכנית שיידר חדשה ובלי קוד צורה כפול.
import * as THREE from 'three';
import { RoomGeo } from './kit_geo.js';
import { m } from './kit_mat.js';
import { expMat } from './kit_signs.js';
import { mkInfo } from '../../vehicles/specs.js';
import { buildAircraft } from '../../vehicles/air/models.js';

const FLAT = m('flat', '#ffffff'), S8 = (v) => Math.min(255, Math.max(0, Math.sqrt(Math.max(0, v)) * 255));
const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _p = new THREE.Vector3(), _v = new THREE.Vector3();
// "אור סטודיו" אפוי: כמו הרכבים במגה־מוטורס (mega.js) — בהיר כלפי מעלה, ופס החזרה על הכתפיים
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const spec = (ny) => 0.012 + 0.16 * sm(0.3, 0.56, ny) * (1 - 0.9 * sm(0.62, 0.86, ny)) + 0.02 * sm(0.9, 1, ny), diff = (ny) => 0.68 + 0.46 * Math.max(0, ny) - 0.3 * Math.max(0, -ny);

/** ממיר דגם של vehicles/air לרשת אחת. מחזיר {geo, logos: [{geo, map}]} */
function convert(type, look) {
  const info = mkInfo(type), M = buildAircraft(info, look); if (M.setLook) M.setLook(look); else if (M.paint) M.paint.color.set(look.color);
  M.anim({ spool: 0, dt: 0, t: 0, pitch: 0, roll: 0, yawR: 0, thr: 0, ground: true, vs: 0, vf: 0, alt: 0, yaw: 0, far: false }); M.group.updateMatrixWorld(true);
  const g = new RoomGeo(40000), logos = []; g.room('*'); g.at(0, 0, 0, 0); const mt = { ...FLAT, r: 0, g: 0, b: 0, gloss: 0, glow: 0, kind: 0 }, inst = new THREE.Matrix4();
  M.group.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.userData.blur || /^air-(disc|tail-disc|dash|glow)$/.test(o.name)) return; for (let q = o; q; q = q.parent) if (!q.visible && q !== o) return; if (!o.visible) return;
    const geo = o.geometry, P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.color, ix = geo.index, mats = Array.isArray(o.material) ? o.material : [o.material], n = ix ? ix.count : P.count, copies = o.isInstancedMesh ? o.count : 1;
    const AP = geo.attributes.aPaint, AO = geo.attributes.aAO, MR = geo.attributes.aMR; // הדגמים של r5-fly בנויים בחומרי הרכבים: הצבע והגימור יושבים בתכונות הקודקוד
    if (o.userData.logo || o.name === 'air-decal') { const c = geo.clone().applyMatrix4(o.matrixWorld); logos.push({ geo: c, map: mats[0].map }); return; }
    for (let k = 0; k < copies; k++) {
      _m.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, inst); _m.multiply(inst); } _n.getNormalMatrix(_m); const flip = _m.determinant() < 0, map = new Int32Array(P.count).fill(-1);
      const vert = (i, mat) => { if (map[i] >= 0) return map[i]; _p.fromBufferAttribute(P, i).applyMatrix4(_m); _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); const c = mat.color, glass = mat.transparent || (mat.name && /glass/.test(mat.name)), met = MR ? MR.getX(i) : mat.metalness || 0, ny = _v.y; let r = c.r, gg = c.g, b = c.b; if (C && mat.vertexColors) { r *= C.getX(i); gg *= C.getY(i); b *= C.getZ(i); }
        if (AP) { const k = AP.getW(i), o1 = AO ? AO.getX(i) : 1; r = (AP.getX(i) * (1 - k) + r * k) * o1; gg = (AP.getY(i) * (1 - k) + gg * k) * o1; b = (AP.getZ(i) * (1 - k) + b * k) * o1; }
        const gl = 1 - (MR ? MR.getY(i) : AP ? 0.3 : mat.roughness ?? 0.5), s = spec(ny) * (0.35 + gl) , d = diff(ny); if (glass) { const t = 0.03 + 0.3 * sm(0.1, 0.62, ny); r = 0.014 + t * 0.62; gg = 0.022 + t * 0.78; b = 0.032 + t * 0.92; } else { r = r * d + s; gg = gg * d + s; b = b * d + s * 1.03; } const em = mat.emissive ? Math.max(mat.emissive.r, mat.emissive.g, mat.emissive.b) * (mat.emissiveIntensity ?? 1) : 0;
        mt.r = S8(r); mt.g = S8(gg); mt.b = S8(b); mt.gloss = Math.round(255 * (glass ? 1 : gl * (0.5 + 0.5 * met))); mt.glow = em > 0.2 ? 160 : 0; return (map[i] = g.v(_p.x, _p.y, _p.z, _v.x, _v.y, _v.z, 0, 0, mt, 1, 1)); };
      const groups = geo.groups && geo.groups.length && mats.length > 1 ? geo.groups : [{ start: 0, count: n, materialIndex: 0 }];
      for (const G of groups) { const mat = mats[G.materialIndex] || mats[0]; if (mat.visible === false) continue; for (let t = G.start; t + 2 < Math.min(n, G.start + G.count); t += 3) { const a = vert(ix ? ix.getX(t) : t, mat), b = vert(ix ? ix.getX(t + 1) : t + 1, mat), c = vert(ix ? ix.getX(t + 2) : t + 2, mat); if (flip) g.tri(a, c, b); else g.tri(a, b, c); } }
    }
  });
  return { geo: g.build().geo, logos, dispose: () => M.dispose() };
}
export function craftMesh(c, look, mat, parent, U) {
  const group = new THREE.Group(); parent.add(group); let me = null, own = [];
  const setup = (o) => { o.layers.mask = parent.layers.mask; o.castShadow = o.receiveShadow = false; o.frustumCulled = false; o.userData.shadow = false; o.userData.tcShadowSet = true; return o; };
  function clear() { if (me) { me.removeFromParent(); me.geometry.dispose(); me = null; } for (const o of own) { if (o.removeFromParent) o.removeFromParent(); (o.geometry || o).dispose(); if (o.material) o.material.dispose(); } own = []; }
  function build(v) {
    const q = convert(c.type, v); clear(); me = setup(new THREE.Mesh(q.geo, mat)); me.name = 'air-hall-' + c.id; group.add(me);
    for (const l of q.logos) { if (!l.map) continue; const n = l.geo.attributes.position.count; l.geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1.1), 3)); const mm = new THREE.MeshBasicMaterial({ map: l.map, vertexColors: true, alphaTest: 0.4 }); mm.fog = false; mm.name = 'rooms-signs'; expMat(mm, U); const o = setup(new THREE.Mesh(l.geo, mm)); group.add(o); own.push(o); }
    own.push({ dispose: q.dispose }); // הדגם המקורי (והציור של הסמל) משתחרר עם ההחלפה
  }
  setup(group); build(look);
  return { group, set: build, spin() {}, tris: () => (me ? me.geometry.index.count / 3 : 0), dispose() { clear(); group.removeFromParent(); } };
}
