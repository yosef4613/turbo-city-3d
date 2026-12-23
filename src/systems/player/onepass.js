// r3-interior-cam: יוסף בתוך מבנים (הבית, הטרמינל, הקניון, המוסך…). הדמות כולה כבר חומר אחד וקריאת ציור אחת (human_mat.js);
// כאן — אותו חומר ואותה תוכנית שיידר, עם אור מילוי חזק יותר: בתוך מבנה השמש חסומה, ובלי זה רק אור השמיים (כחול) מגיע.
import { makeHumanMaterial } from './human_mat.js';

export function createOnePass(char) {
  const fill = { value: 0.07 }, m = makeHumanMaterial('yosef-onepass', fill);
  m.userData.fill = fill; // הבתים והמגדל מגבירים בלילה (shared/interior_surf.js · lightHero)
  m.map = char.material.map;
  m.envMapIntensity = 0.34;
  return m;
}
