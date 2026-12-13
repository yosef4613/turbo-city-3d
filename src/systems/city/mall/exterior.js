// הקניון מבחוץ — הכניסה בחזית הקיימת (landmarks.js · mall()): חופה כחולה עם עמודים, מסגרת דלת ושתי כנפי זכוכית
// שנפתחות כשהשחקן מתקרב (ונסגרות כשהוא מתרחק), שטיח כניסה ושלט "כניסה". הכול בשכבת העולם, 3 רשתות (קריאות ציור)
// שנראות רק עד 260 מ'.
import * as THREE from 'three';
const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';

export function createEntrance(P) {
  const group = new THREE.Group();
  group.name = 'mall-entrance';
  group.position.set(P.OX, P.G, P.OZ);
  group.rotation.y = P.yaw;
  const parts = [];
  const add = (geo, x, y, z) => { geo.translate(x, y, z); parts.push(geo); };
  // חופה (z שלילי — בחוץ)
  add(new THREE.BoxGeometry(14, 0.45, 4.6), 0, 4.65, -2.3);
  for (const x of [-6.6, 6.6]) add(new THREE.CylinderGeometry(0.15, 0.15, 4.45, 10), x, 2.22, -4.1);
  // מסגרת הדלת
  add(new THREE.BoxGeometry(5.4, 0.35, 0.3), 0, 3.35, -0.12);
  for (const x of [-2.55, 2.55]) add(new THREE.BoxGeometry(0.3, 3.4, 0.3), x, 1.7, -0.12);
  const frameGeo = mergeBoxes(parts);
  const fmat = new THREE.MeshStandardMaterial({ color: 0x1b2a4a, roughness: 0.45, metalness: 0.4 });
  const frame = new THREE.Mesh(frameGeo, fmat); frame.name = 'mall-entrance-frame';
  // שטיח ושלט "כניסה" (טקסטורת קנבס קטנה)
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#25083f'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#f2c230'; g.fillRect(0, 112, 512, 8);
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 72px ${FONT}`; g.fillStyle = '#ffffff';
  g.fillText('כניסה לקניון', 256, 60);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const smat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.6, roughness: 0.5 });
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), smat);
  signMesh.position.set(0, 4.65, -4.62); signMesh.rotation.y = Math.PI;
  const mat2 = new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.95 });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.2).rotateX(-Math.PI / 2), mat2);
  rug.position.set(0, 0.03, -2.0);
  // כנפי הזכוכית
  const gmat = new THREE.MeshStandardMaterial({ color: 0xbfd6e0, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.35, depthWrite: false });
  const leafGeo = new THREE.BoxGeometry(2.4, 3.15, 0.06);
  const leaves = [-1, 1].map((s) => { const m = new THREE.Mesh(leafGeo, gmat); m.position.set(s * 1.2, 1.6, -0.12); m.renderOrder = 3; return m; });
  group.add(frame, signMesh, rug, ...leaves);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  let open = 0;
  return {
    group,
    open: () => open,
    // d — מרחק השחקן מהדלת; dt
    update(d, dt) {
      group.visible = d < 260;
      if (!group.visible) return;
      const want = d < 6 ? 1 : 0;
      const o = open + Math.sign(want - open) * Math.min(Math.abs(want - open), dt * (want ? 2.4 : 1.2));
      if (o !== open) { open = o; leaves[0].position.x = -1.2 - open * 2.2; leaves[1].position.x = 1.2 + open * 2.2; }
    },
    dispose() { frameGeo.dispose(); fmat.dispose(); tex.dispose(); smat.dispose(); mat2.dispose(); gmat.dispose(); leafGeo.dispose(); rug.geometry.dispose(); signMesh.geometry.dispose(); },
  };
}

function mergeBoxes(list) {
  const pos = [], nor = [], idx = [];
  let base = 0;
  for (const g of list) {
    const gi = g.index ? g : g;
    const p = gi.attributes.position.array, n = gi.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    if (gi.index) for (const v of gi.index.array) idx.push(v + base);
    base += p.length / 3;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  out.computeBoundingSphere();
  return out;
}
