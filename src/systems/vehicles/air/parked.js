// כלי טיס שחונה (מנוע כבוי, בלי טייס) מעבר ל-NEAR מ': הגוף, הפרטים, הזכוכית והרוטורים ברשת אחת, בחומר הפרטים של הרכבים — קריאת ציור אחת במקום 6–9.
// הסמל על הזנב נשאר רשת משלו עד LOGO מ'. מקרוב, ובכל טיסה — הדגם המלא. הרשת נבנית פעם אחת לכל מראה, לא יותר מאחת בכל BUILD_GAP שניות.
import * as THREE from 'three';
import { detailMaterial } from '../materials.js';

export const NEAR = 17, LOGO = 46; const BACK = 2, BUILD_GAP = 0.25;
const SKIP = /^(air-)?(disc|tail-disc|blur|dash|glow|decal|logo|lamps)$/, _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _p = new THREE.Vector3(), _v = new THREE.Vector3(), _i = new THREE.Matrix4();

/** מאחד את הרשתות של הדגם לגאומטריה אחת (position, normal, color, aMR, aGrp). lit — אור פנימי של ההאנגר (0 בחוץ) */
export function mergeCraft(group, lit = 0) {
  const parts = []; let nv = 0, ni = 0; group.updateMatrixWorld(true); _i.copy(group.matrixWorld).invert();
  group.traverse((o) => { if (!o.isMesh || SKIP.test(o.name) || o.userData.logo || o.userData.blur || !o.geometry.attributes.position) return; const g = o.geometry, n = g.attributes.position.count; parts.push(o); nv += n; ni += g.index ? g.index.count : n; });
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), R = new Float32Array(nv * 2), G = new Float32Array(nv), I = new Uint32Array(ni), k = 1 + lit; let v0 = 0, i0 = 0;
  for (const o of parts) {
    const A = o.geometry.attributes, ix = o.geometry.index, m = o.material, n = A.position.count, glass = m.transparent || /glass/.test(m.name || ''), c = m.color; _m.multiplyMatrices(_i, o.matrixWorld); _n.getNormalMatrix(_m);
    for (let i = 0; i < n; i++) {
      const j = v0 + i; _p.fromBufferAttribute(A.position, i).applyMatrix4(_m); _v.fromBufferAttribute(A.normal, i).applyMatrix3(_n).normalize(); P[j * 3] = _p.x; P[j * 3 + 1] = _p.y; P[j * 3 + 2] = _p.z; N[j * 3] = _v.x; N[j * 3 + 1] = _v.y; N[j * 3 + 2] = _v.z;
      let r = c ? c.r : 1, g = c ? c.g : 1, b = c ? c.b : 1, met = m.metalness || 0, rough = m.roughness ?? 0.5;
      if (glass) { r = 0.012; g = 0.017; b = 0.022; met = 0; rough = 0.08; } else {
        if (A.aPaint) { const w = A.aPaint.getW(i), ao = A.aAO ? A.aAO.getX(i) : 1; r = (A.aPaint.getX(i) * (1 - w) + r * w) * ao; g = (A.aPaint.getY(i) * (1 - w) + g * w) * ao; b = (A.aPaint.getZ(i) * (1 - w) + b * w) * ao; met = 0; rough = m.roughness > 0.5 ? 0.85 : 0.28; } else if (A.color) { r *= A.color.getX(i); g *= A.color.getY(i); b *= A.color.getZ(i); }
        if (A.aMR) { met = A.aMR.getX(i); rough = A.aMR.getY(i); }
        r *= k; g *= k; b *= k;
      }
      C[j * 3] = r; C[j * 3 + 1] = g; C[j * 3 + 2] = b; R[j * 2] = met; R[j * 2 + 1] = rough; G[j] = A.aGrp ? A.aGrp.getX(i) : 0;
    }
    const cnt = ix ? ix.count : n; for (let i = 0; i < cnt; i++) I[i0 + i] = v0 + (ix ? ix.getX(i) : i); v0 += n; i0 += cnt;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aMR', new THREE.BufferAttribute(R, 2)); g.setAttribute('aGrp', new THREE.BufferAttribute(G, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
}

export function createParked() {
  let next = 0;
  /** vis — הרשומה של הרכב. מחזיר true כשהרשת האחת מוצגת (ואז אין צורך בהנפשה). t — שניות */
  function frame(vis, d, still, t) {
    const L = vis.low, want = still && d > (L && L.on ? NEAR - BACK : NEAR); if (!want) { if (L && L.on) show(vis, false); return false; }
    const key = vis.lookKey || '', lit = vis.grp.userData.airLit || 0;
    if (!L || L.key !== key || L.lit !== lit) { if (t < next) { if (L && L.on) show(vis, false); return false; } next = t + BUILD_GAP; build(vis, key, lit); }
    if (!vis.low.on) show(vis, true); if (vis.low.logo) vis.low.logo.visible = d < LOGO; return true;
  }
  function build(vis, key, lit) {
    if (vis.low) drop(vis);
    const mesh = new THREE.Mesh(mergeCraft(vis.grp, lit), detailMaterial()); mesh.name = 'air-parked'; mesh.castShadow = mesh.receiveShadow = true;
    let logo = null; vis.grp.traverse((o) => { if (o.userData.logo) logo = o; }); vis.low = { mesh, key, lit, on: false, logo: null, src: logo, saved: null };
  }
  function show(vis, on) {
    const L = vis.low; if (L.on === on) return; L.on = on;
    if (on) { L.saved = vis.grp.children.slice().map((o) => [o, o.visible]); for (const [o] of L.saved) o.visible = false; vis.grp.add(L.mesh); L.mesh.visible = true; if (L.src && L.saved.some(([o, w]) => o === L.src && w)) { L.logo = L.src; L.src.visible = true; } } else { L.mesh.removeFromParent(); for (const [o, w] of L.saved || []) o.visible = w; L.logo = null; L.saved = null; }
  }
  function drop(vis) { if (!vis.low) return; show(vis, false); vis.low.mesh.geometry.dispose(); vis.low = null; }
  return { frame, drop };
}
