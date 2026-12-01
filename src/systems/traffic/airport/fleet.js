// שדה התעופה החי — הצי (ציור המטוסים). STUB זמני: קופסה לכל מטוס. המימוש המלא מחליף את הקובץ (אותו api).
// api:
//   createFleet({ ctx, root }) → fleet
//   fleet.add(type, livery) → handle (מספר)          type: 'AC-NB-01' | 'AC-MW-01' | 'AC-RJ-01' | 'AC-TP-01' | 'AC-CG-01'
//   fleet.remove(handle)
//   fleet.set(handle, pose)   pose: { x, y, z  — מרכז הגלגלים הראשיים על הקרקע (נקודת הסיבוב בהמראה),
//                                     heading (0 צפון, עם כיוון השעון), pitch (אף למעלה +), roll (ימין למטה +),
//                                     gear 0..1 (1 = למטה), lights: { nav, beacon, strobe, landing, taxi } (בוליאני), visible }
//   fleet.frame(cam {x,y,z}, night 0..1, t שניות) — LOD, מטריצות, אורות
//   fleet.liveries() → מזהי העטיפות ; fleet.stats() → { calls, tris } ; fleet.dispose()
import * as THREE from 'three';
import { PLANE_INFO } from './layout.js';

export function createFleet({ root }) {
  const group = new THREE.Group();
  group.name = 'airport-fleet';
  root.add(group);
  const items = new Map();
  let next = 1;
  const mat = new THREE.MeshStandardMaterial({ color: 0xeeeeee });
  return {
    add(type) {
      const t = PLANE_INFO[type] || PLANE_INFO['AC-NB-01'];
      const m = new THREE.Mesh(new THREE.BoxGeometry(t.fw, t.fh, t.L), mat);
      const g = new THREE.Group(); m.position.set(0, t.zb + t.fh / 2, t.noseZ + t.L / 2 - t.mainZ); g.add(m);
      group.add(g);
      const h = next++; items.set(h, { g, t }); return h;
    },
    remove(h) { const it = items.get(h); if (it) { group.remove(it.g); it.g.children[0].geometry.dispose(); items.delete(h); } },
    set(h, p) {
      const it = items.get(h); if (!it) return;
      it.g.position.set(p.x, p.y, p.z); it.g.rotation.set(p.pitch || 0, -(p.heading || 0), -(p.roll || 0), 'YXZ'); it.g.visible = p.visible !== false;
    },
    frame() {},
    liveries: () => ['aurelia:0'],
    stats: () => ({ calls: items.size, tris: items.size * 12 }),
    dispose() { root.remove(group); for (const h of [...items.keys()]) this.remove(h); mat.dispose(); },
  };
}
