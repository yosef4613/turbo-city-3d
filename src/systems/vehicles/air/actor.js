// r9-planes: מסוק בלי טייס־שחקן (מסוקי העבודה של העיר, air/work.js): אותו דגם שהשחקן מטיס, בלי פיזיקה ובלי רשומת רכב.
// createActor({ root, info, look }) → { group, set(pose, dt, view), ready(), dispose() }. pose: {x, y, z, h, pitch, roll, spool} · view: {d, night, t, show}
// הדגם נבנה ב-Worker (prepareShop). קרוב — הדגם המלא; מעבר ל-NEAR — גוף אחד (mergeCraft) ודיסק הלהבים: שתי קריאות ציור; מעבר ל-FAR — הגוף בלבד.
import * as THREE from 'three';
import { buildAircraft } from './models.js';
import { prepareShop, shopReady } from './models_shop.js';
import { mergeCraft } from './parked.js';
import { detailMaterial } from '../materials.js';

const NEAR = 42, FAR = 250, SEE = 1500;
export function createActor({ root, info, look = {} }) {
  const group = new THREE.Group(); group.name = 'air-actor-' + info.id; group.rotation.order = 'YXZ'; group.visible = false; root.add(group);
  let M = null, low = null, rot = [], rest = [], asked = false, gone = false, lowOn = false, oneOn = false, blurN = null;
  function build() {
    M = buildAircraft(info, { ...look }); group.add(M.group);
    M.group.traverse((o) => { if (!o.isMesh) return; if (/^rotor/.test(o.name)) rot.push(o); else if (o.userData.blur) blurN = o; });
    if (look.gear === 0 && M.gear) M.gear(0); // r9-base: מטוס שתמיד באוויר
    // הגוף הרחוק — בלי הרוטורים, שממשיכים להסתובב
    const names = rot.map((o) => o.name); for (const o of rot) o.name = 'disc'; const g = mergeCraft(M.group); rot.forEach((o, i) => { o.name = names[i]; });
    low = new THREE.Mesh(g, detailMaterial()); low.name = 'air-actor-low'; low.castShadow = low.receiveShadow = true; low.visible = false; M.group.add(low);
    rest = M.group.children.filter((o) => o !== low && o !== blurN && !rot.includes(o));
  }
  return {
    group, ready: () => !!M, model: () => M,
    set(p, dt, view) {
      const show = view.show !== false && view.d < SEE; group.visible = show && !!M;
      if (!show) return;
      if (!M) { if (shopReady([info.id])) { if (view.may !== false) { build(); group.visible = true; } else return false; } else { if (!asked) { asked = true; prepareShop([info.id]).catch(() => { asked = false; }); } return; } }
      if (gone) return;
      group.position.set(p.x, p.y, p.z); group.rotation.set(p.pitch, -p.h, p.roll);
      const far = lowOn ? view.d > NEAR - 4 : view.d > NEAR; if (far !== lowOn) { lowOn = far; for (const o of rest) { if (far) { o.userData.was = o.visible; o.visible = false; } else o.visible = o.userData.was !== false; } low.visible = far; }
      // מעבר ל-FAR, כשהלהבים מסתובבים מהר: הגוף האחד בלבד, בלי הדיסק השקוף ובלי הנפשה. ההנפשה שבכניסה ובחזרה מסדרת את הלהבים והפנסים
      const one = p.spool > 0.62 && view.d > (oneOn ? FAR - 15 : FAR); if (oneOn && !one && blurN) blurN.visible = true;
      if (!one || !oneOn) M.anim({ spool: p.spool, dt, t: view.t, pitch: p.pitch, roll: p.roll, yawR: 0, thr: 0.6, ground: p.spool < 0.5, vs: 0, vf: p.v || 0, alt: p.y, yaw: p.h, far: view.d > 160, ...(p.gear != null ? { gear: p.gear, burn: p.burn, canopy: 0 } : null) });
      if (one && !oneOn && blurN) blurN.visible = false; oneOn = one;
      M.lights({ on: p.spool > 0.05, night: view.night, landing: p.spool > 0.5 && !!p.low, t: view.t });
    },
    dispose() { gone = true; root.remove(group); if (low) low.geometry.dispose(); if (M) M.dispose(); M = null; },
  };
}
