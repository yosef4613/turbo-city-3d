// הדיג משתלב בסיפור (בקשת הבעלים) — החיבורים שהם רשות. הדיג החובה: ch3_fishing.js (m12); הדג על השולחן: ch8_home.js (h2.s4).
//   m19.s1 — מי שדג בלילה: נחום מספר בדרך למרינה מה ראו מהמזח (מכין את m20)
//   m23.s2 — הארגז של נסים על הסיפון, לאי שהגשר אליו סגור · m23.s3 — מי שיש לו דגים בצידנית מחליט אם למסור גם אותם
// שיחות הלילה של נחום (פעם אחת לפרק): ../fish_lines.js. בלי מערכת הדיג — כלום מזה לא קורה, והמשימות כרגיל.
import * as THREE from 'three';
import { fishTalk } from '../fish_lines.js';

const api = (E) => { try { const F = E.api('fishing'); return F && typeof F.log === 'function' ? F : null; } catch { return null; } };
const flag = (E, k) => { try { return E.api('missions').flag(k); } catch { return null; } };

// ארגז קלקר עם קרח ושלושה דגים; רשת אחת, צבע לכל קודקוד
function crate() {
  const pos = [], col = [], C = new THREE.Color(), V = new THREE.Vector3();
  const add = (geo, color, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => {
    const g = geo.index ? geo.toNonIndexed() : geo, m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz)), P = g.attributes.position;
    const n = g.attributes.normal; C.set(color);
    for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(V.x, V.y, V.z); const k = 0.82 + 0.18 * Math.max(0, n.getY(i)); col.push(C.r * k, C.g * k, C.b * k); }
    if (g !== geo) g.dispose(); geo.dispose();
  };
  const w = '#eef3f6';
  add(new THREE.BoxGeometry(0.62, 0.03, 0.4), w, 0, 0.015, 0);
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.62, 0.24, 0.035), w, 0, 0.12, s * 0.185); add(new THREE.BoxGeometry(0.035, 0.24, 0.34), w, s * 0.293, 0.12, 0); }
  add(new THREE.BoxGeometry(0.62, 0.05, 0.008), '#2b6f8f', 0, 0.13, 0.206);
  add(new THREE.BoxGeometry(0.54, 0.02, 0.33), '#cfe6f2', 0, 0.17, 0);
  for (let i = 0; i < 16; i++) add(new THREE.BoxGeometry(0.05, 0.03, 0.04), i % 2 ? '#e8f4fa' : '#bcdcec', -0.23 + (i % 8) * 0.066, 0.188, i < 8 ? -0.09 : 0.1, i * 0.7);
  for (let i = 0; i < 3; i++) { const z = -0.085 + i * 0.085, r = (i - 1) * 0.08; add(new THREE.SphereGeometry(0.1, 10, 6), ['#8fa4b2', '#7d95a6', '#9aa9a0'][i], -0.03, 0.212, z, r, 1.75, 0.36, 0.42); add(new THREE.ConeGeometry(0.05, 0.09, 4), '#6f8696', 0.18, 0.212, z - 0.015, r, 1, 0.5, 0.6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 })); m.name = 'm23-fish-crate'; m.castShadow = true;
  return m;
}
let CR = null;
const dropCrate = () => { if (CR) { CR.removeFromParent(); CR.geometry.dispose(); CR.material.dispose(); CR = null; } };

const road19 = {
  tick(M, s, st, E) {
    if (st.fishSaid || M.stepT < 9 || E.busy(M)) return null;
    st.fishSaid = true;
    if (api(E) && flag(E, 'fish_night')) E.say(M, { kind: 'msg', lines: [fishTalk.boat] });
    return null;
  },
};
const boat23 = {
  tick(M, s, st, E) {
    if (!api(E)) return null;
    if (!CR || !CR.parent) {
      const V = E.api('vehicles'), vid = M.vehicles && M.vehicles.boat_motor, o = vid && V.object3d ? V.object3d(vid) : null;
      if (o) { dropCrate(); CR = crate(); CR.position.set(-0.45, 1.02, 0.55); CR.rotation.y = 0.12; o.add(CR); }
    }
    if (!st.fishSaid && M.stepT > 7 && !E.busy(M)) { st.fishSaid = true; E.say(M, { kind: 'msg', lines: [fishTalk.crate] }); }
    return null;
  },
};
const ASK = 'story:fish23';
const island23 = {
  enter(M, s, st, E) {
    const F = api(E); if (!F) return;
    const n = F.creel().filter((q) => q.keep !== false).length, sum = F.quote(1);
    st.fishAt = 0; st.fishN = n; st.fishSum = sum;
  },
  tick(M, s, st, E, dt) {
    if (st.fishN == null || st.fishDone) return null;
    if ((st.fishAt += dt) < 1.5) return null;
    st.fishDone = true;
    dropCrate();
    E.notify('הדייגים של האי לקחו את הארגז של נסים: "הלילה יש מה לאכול!"', { kind: 'ok', ms: 5000 });
    if (st.fishN) E.api('ui').choice(ASK, `למסור לאי גם את ${st.fishN === 1 ? 'הדג' : `${st.fishN} הדגים`} שבצידנית שלך?`, ['למסור לאי', 'לשמור אצלי']);
    return null;
  },
  exit() { dropCrate(); },
};
export const HOOKS = { 'm19.s1': road19, 'm23.s2': boat23, 'm23.s3': island23 };
export const FISH23 = ASK;
