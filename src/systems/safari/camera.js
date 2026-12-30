// הספארי — צילום החיות, במצלמה הקיימת של "צילום לקול טורבו" (missions/jobs/photo.js: המסגרת, ההבזק וכרטיס התמונה).
// F כשחיה בתמונה (ברכב — אחרי שמאטים): המצלמה פונה אליה, הבזק, והתמונה עצמה עולה על הכרטיס עם כוכבים. כל מין שצולם נכנס לרשימה.
import * as THREE from 'three';
import { hideAll, screen } from '../missions/jobs/photo.js';

const SNAP = 1.0, SHOW = 3.3, HEAD = { giraffe: 0.82, elephant: 0.6, ostrich: 0.75, hippo: 0.55 }, TALL = { giraffe: 4.7, elephant: 3, rhino: 1.8, hippo: 1.5, camel: 2.3, zebra: 1.8, lion: 1.3, ostrich: 2.3, gazelle: 1.1, ibex: 1.1, monkey: 0.6, peacock: 1 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), _v = new THREE.Vector3();
export function createCamera({ call, herds, names, sound, onShot }) {
  let S = null;
  const tall = (a) => TALL[a.kind] * a.k;
  /** החיה הכי טובה לצילום עכשיו: { a, d, x } או null. isNew(kind) — עוד לא ברשימה */
  function subject(P, isNew) {
    const cam = call('render', 'camera'); if (!cam) return null; let best = null;
    for (const a of herds.list) { if (a.off || a.patient) continue; const d = Math.hypot(a.x - P.x, a.z - P.z), far = 30 + tall(a) * 9; if (d > far) continue; _v.set(a.x, a.y + tall(a) * 0.55, a.z).applyMatrix4(cam.matrixWorldInverse); if (_v.z > -1) continue; _v.applyMatrix4(cam.projectionMatrix); if (Math.abs(_v.x) > 0.7 || Math.abs(_v.y) > 0.85) continue; const s = (isNew(a.kind) ? 0 : 1.2) + Math.abs(_v.x) + d / 60; if (!best || s < best.s) best = { a, d, x: Math.abs(_v.x), s }; }
    return best;
  }
  function shoot(P, q) {
    if (S) return false; const a = q.a, d = Math.max(1.5, q.d), stars = clamp(1 + (d < 10 + tall(a) * 4 ? 1 : 0) + (q.x < 0.28 || a.react > 0 ? 1 : 0), 1, 3), ex = P.x + ((a.x - P.x) / d) * (P.foot ? 0.6 : 2.4), ez = P.z + ((a.z - P.z) / d) * (P.foot ? 0.6 : 2.4), ey = P.y + (P.foot ? 1.65 : 1.75), h = tall(a), dd = Math.max(1.5, Math.hypot(a.x - ex, a.z - ez));
    const fov = clamp(((2 * Math.atan((h * 0.85) / dd) * 180) / Math.PI) * 1.35, 13, 62);
    S = { t: 0, a, stars, taken: false, kind: a.kind, locked: true }; a.react = Math.max(a.react, 3.4); a.cool = Math.max(a.cool, 6); if (a.T.B === 'show') a.wantB = 1; if (a.st) { a.st = 0; a.t = 4; }
    call('player', 'setControlEnabled', false); call('player', 'cameraCut', { x: ex, y: ey, z: ez, lx: a.x, ly: a.y + h * 0.52, lz: a.z, fov, duration: SHOW, then: 'back' }); return true;
  }
  // הזמן והרישום — בצעד המשחק; ההבזק והעתקת התמונה — בפריים
  function step(dt) { if (!S) return; S.t += dt; if (!S.got && S.t > SNAP) { S.got = true; sound('click'); onShot(S.kind, S.stars); } if (S.t >= SHOW) end(); }
  function frame() {
    if (!S) return; const U = screen(); if (!U) return;
    U.root.style.display = ''; U.box.style.display = 'none'; U.white.style.opacity = String(S.t < SNAP + 0.04 ? 0 : clamp(1 - (S.t - SNAP - 0.04) / 0.4, 0, 1));
    if (!S.taken && S.t > SNAP) {
      S.taken = true; const cv = call('render', 'canvas'), k = S.kind, st = S.stars;
      Promise.resolve().then(() => { try { const g = U.cv.getContext('2d'), W = cv.width, H = cv.height, w = Math.min(W, (H * 16) / 9), h = (w * 9) / 16; g.drawImage(cv, (W - w) / 2, (H - h) / 2, w, h, 0, 0, U.cv.width, U.cv.height); } catch { /* בלי תמונה */ } });
      U.title.textContent = names[k]; U.stars.textContent = '★'.repeat(st) + '☆'.repeat(3 - st); if (U.by) U.by.textContent = 'צילום: יוסף · ספארי טורבו';
    }
    U.card.style.display = S.taken && S.t > SNAP + 0.25 ? '' : 'none';
  }
  function end() { if (!S) return; S = null; const U = screen(); if (U && U.by) U.by.textContent = U.by0; hideAll(); call('player', 'setControlEnabled', true); call('player', 'cameraCut', null); }
  return { subject, shoot, step, frame, end, busy: () => !!S };
}
export { HEAD };
