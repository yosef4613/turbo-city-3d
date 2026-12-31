// עטיפה לצופה הדגמים: ארבע סירות הפנאי של התנועה בים (traffic/ships_q.js) עם החומר והאטלס האמיתיים.
// o: id — cruiser | yacht | yachtL | sloop | all | sil (ארבע צלליות שחורות מהצד) · liv · mode: near (merged) | far (body+glass של השכבה הרחוקה) | marina (הסירה הקשורה)
import { buildShipQ, createShipAtlas } from '/src/systems/traffic/ships_q.js';
let atlas = null;
export async function make(THREE, o) {
  if (!atlas) atlas = createShipAtlas();
  atlas.night(!!o.night);
  const grp = new THREE.Group(), ids = o.id === 'all' ? ['cruiser', 'yacht', 'yachtL', 'sloop'] : o.id === 'sil' ? ['cruiser', 'yacht', 'yachtL', 'sloop'] : [o.id];
  ids.forEach((k, i) => {
    const q = buildShipQ(k, '', o.mode === 'marina' ? null : atlas, o.liv || 0), g = new THREE.Group();
    if (!o.mode || o.mode === 'near') { const m = new THREE.Mesh(q.merged, atlas.mat); m.receiveShadow = true; g.add(m); } else {
      g.add(new THREE.Mesh(q.body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 })));
      g.add(new THREE.Mesh(q.glass, new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x6b9fd6, roughness: 0.25, metalness: 0.3 })));
    }
    if (o.id === 'sil') { g.position.z = [-33, -13, 15, 40][i]; g.traverse((m) => { if (m.isMesh) m.material = new THREE.MeshBasicMaterial({ color: '#000', map: atlas.tex, alphaTest: 0.45, toneMapped: false }); }); } else g.position.x = ids.length > 1 ? [-14, 0, 17, 32][i] : 0;
    grp.add(g);
  });
  if (o.id === 'sil') { const w = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false })); w.rotation.y = -Math.PI / 2; w.position.set(12, 100.02, 0); grp.add(w); }
  return grp;
}
