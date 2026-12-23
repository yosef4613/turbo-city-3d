// הגשרים הגדולים (מכונה 58, r4-bridges):
//  · cable/ — גשר המיתרים על המסילה מעל שפך הנהר: עמוד לבן אחד משופע, מיתרים במניפה ומעבר להולכי רגל.
//  · tower/ — גשר המגדלים בפתח אגן הנמל: שני מגדלי אבן וכביש שנפתח לאוניות.
// כל גשר: גרסה פשוטה תמידית (קריאת ציור אחת או שתיים), והפירוט בקובץ נפרד שנטען רק כשמתקרבים.
// חוזה: create({ world, env, ctx }) → { group?, step?(dt), frame?(night, t, cp), info?() } או null. תקלה בגשר אחד לא עוצרת את העיר.
import { createCable } from './cable/index.js';
import { createTower } from './tower/index.js';
import { createFar } from './far.js';

export function withBigBridges(lm, { world, env, ctx }) {
  if (!lm) return lm;
  const done = lm.done || (lm.done = new Set());
  const parts = {};
  for (const [id, make] of [['cable', createCable], ['tower', createTower]]) {
    try {
      const p = make({ world, env, ctx });
      if (!p) continue;
      parts[id] = p; done.add('bridge-' + id);
      if (p.group) env.extra.push(p.group);
    } catch (e) { done.add('!bridge-' + id); try { ctx.warn('הגשרים הגדולים: ' + id + ' — ' + (e && e.message)); } catch { /* */ } }
  }
  // הגרסה הרחוקה של שניהם — רשת אחת
  let far = null; const { cable, tower } = parts;
  if (cable || tower) try { far = createFar({ mat: env.mats.facade, deck: tower && tower.deck, cable: cable && cable.lite }); env.extra.push(far.mesh); } catch (e) { done.add('!bridge-far'); try { ctx.warn('הגשרים הגדולים: רחוק — ' + (e && e.message)); } catch { /* */ } }
  const list = Object.values(parts);
  if (!list.length) return lm;
  const step0 = lm.step ? lm.step.bind(lm) : null, frame0 = lm.frame ? lm.frame.bind(lm) : null;
  lm.step = (dt) => { if (step0) step0(dt); for (let i = 0; i < list.length; i++) if (list[i].step) list[i].step(dt); };
  lm.frame = (night, t, cp, lh) => { if (frame0) frame0(night, t, cp, lh); for (let i = 0; i < list.length; i++) if (list[i].frame) list[i].frame(night, t, cp); if (far) far.set(tower ? tower.far.tower : 0, !!(cable && cable.far.lite), tower && tower.far.shadow); };
  lm.bigbridges = parts;
  return lm;
}
