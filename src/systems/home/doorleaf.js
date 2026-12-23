// הכנף של דלת הכניסה (שני הבתים): רשת נפרדת שנפתחת לבד כשמתקרבים (core/walkdoor.js — amount), במקום הכנף הסגורה שהייתה בתוך
// הרשת של הבית. נראית גם מבפנים. סגורה — קריאת ציור אחת; פתוחה מבחוץ — ועוד לוח כהה מאחוריה (הבית ריק מבפנים עד שנכנסים).
import * as THREE from 'three';
import { createBuilder, K } from './geom.js';

const OPEN = 1.75; // רדיאנים (~100°), החוצה

// { mat, x, y, z — מרכז הכנף, בתחתית · ry — כיוון החוצה (sin ry, cos ry) · w, h, t, color, kind, boards (לוחות דקורטיביים) }
export function createDoorLeaf({ mat, x, y, z, ry = 0, w, h, t = 0.05, color, kind = K.wood, boards = false }) {
  const root = new THREE.Group(); root.name = 'home-door';
  root.position.set(x, y, z); root.rotation.y = ry;
  const hinge = new THREE.Group(); hinge.position.x = -w / 2; root.add(hinge);
  const B = createBuilder();
  B.box(w, h, t, w / 2, h / 2, 0, color, kind);
  if (boards) for (const yy of [0.35, 0.95, 1.5]) if (yy + 0.18 < h) for (const s of [-1, 1]) B.box(w - 0.2, 0.36, 0.02, w / 2, yy, s * (t / 2 + 0.005), color, K.wood);
  for (const s of [-1, 1]) B.box(0.05, 0.16, 0.05, w - 0.12, 1.02, s * (t / 2 + 0.03), 0xd4af37, K.metal);
  const leaf = new THREE.Mesh(B.build(), mat); leaf.name = 'home-door-leaf';
  leaf.castShadow = false; leaf.receiveShadow = true; leaf.userData.shadow = false; leaf.userData.tcShadowSet = true;
  hinge.add(leaf);
  const P = createBuilder();
  P.box(w + 0.04, h, 0.01, 0, h / 2, -t / 2 - 0.03, 0x3a2f26, K.plaster);
  const back = new THREE.Mesh(P.build(), mat); back.name = 'home-door-back';
  back.castShadow = false; back.userData.shadow = false; back.userData.tcShadowSet = true; back.visible = false;
  root.add(back);
  let a = -1, ins = false;
  return {
    group: root,
    // amount 0..1; inside — השחקן בפנים (מאחורי הדלת רואים את החדר / את הרחוב)
    set(amount, inside = false) {
      if (amount === a && inside === ins) return;
      a = amount; ins = inside;
      const e = amount * amount * (3 - 2 * amount);
      hinge.rotation.y = -OPEN * e;
      back.visible = !inside && amount > 0;
    },
    amount: () => Math.max(0, a),
    dispose() { leaf.geometry.dispose(); back.geometry.dispose(); },
  };
}
