// דמויות הסיפור, הנוסעים והאנשים שבתוך המבנים — אותו מחולל של יוסף (../human.js), לפי data/story/npc_looks.json.
// buildNpc(look, {lods:[0,1]}) → {root, bones, lods, setLod, setMouth, setBlink, setGaze, setBrow, setHand, triangles, points, dispose …}
import { buildHuman, buildHumanSteps, buildHumanGeometry, faceRig } from '../human.js';
import { setHumanFill, makeHumanMaterial } from '../human_mat.js';
import { ALL_BONES, B } from '../rig.js';

export const NPC_BONES = ALL_BONES;
export { B };
export const buildNpc = (look = {}, opts = {}) => buildHuman(look, { lods: opts.lods || [0, 1], geos: opts.geos || null });
// רק הרשתות (רץ גם ב-Worker: core/interior_jobs.js) — התוצאה חוזרת ל-buildNpc דרך opts.geos
export const buildNpcGeometry = (look = {}, lods = [0, 1]) => buildHumanGeometry(look, lods);
// בחלקים (function*): לקהל שנבנה ברקע — const g = buildNpcSteps(look, {lods}); let r; do r = g.next(); while (!r.done); r.value = הדמות
export const buildNpcSteps = (look = {}, opts = {}) => buildHumanSteps(look, { lods: opts.lods || [0, 1] });
export const setNpcFill = setHumanFill;
// לאנשים שבתוך מבנים: חומר הדמות (פנים, בד, צל) עם אור מילוי משלהם, והפעלת הפנים על שלד משוכפל
export { faceRig, makeHumanMaterial };
