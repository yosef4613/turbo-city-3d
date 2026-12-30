// אטלסים שעוד לא בכרטיס כשהמשחק מתחיל (מכונה 91): הרכבות, האוניות, תפאורת פרק 3, דלתות הקניון והחנויות, המסוק. בלי זה כל אחד
// עולה שלם, עם מיפים, בפריים הראשון שרואים אותו — באמצע נסיעה (100–150 מ"ש בכרטיס משולב). כאן: ברקע מיד אחרי הטעינה, אטלס אחרי
// אטלס, רצועה אחת לכל כמה פריימים (textureSteps ב-interior_loader.js). מה שכבר עלה בינתיים — מדלגים.
import { GAP, runSteps, textureSteps } from './interior_loader.js';

const MIN_PX = 512 * 1024; // קטן מזה — זול מספיק לעלות בפעם הראשונה שרואים
const SLOTS = ['map', 'emissiveMap', 'alphaMap', 'normalMap', 'roughnessMap'];

function* lateSteps(renderer, scene) {
  const list = new Set();
  const up = (t) => { const q = renderer.properties.get(t); return !!q.__webglTexture && q.__version === t.version; };
  scene.traverse((o) => {
    const ms = o.material; if (!ms) return;
    for (const m of Array.isArray(ms) ? ms : [ms]) for (const k of SLOTS) {
      const t = m && m[k], im = t && t.isCanvasTexture ? t.image : null;
      if (im && im.width * im.height >= MIN_PX && t.version > 0 && !up(t)) list.add(t);
    }
  });
  yield GAP;
  for (const t of list) { if (!up(t)) yield* textureSteps(renderer, t); yield GAP; }
  return list.size;
}
export const uploadLate = (renderer, scene) => runSteps(lateSteps(renderer, scene));
