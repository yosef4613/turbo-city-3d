// דמויות הסיפור, הנוסעים והאנשים שבתוך המבנים — אותו מחולל של יוסף (../human.js), לפי data/story/npc_looks.json.
// buildNpc(look, {lods:[0,1]}) → {root, bones, lods, setLod, setMouth, setBlink, setGaze, setBrow, setHand, triangles, points, dispose …}
import { buildHuman, buildHumanSteps } from '../human.js';
import { setHumanFill } from '../human_mat.js';
import { ALL_BONES, B } from '../rig.js';

export const NPC_BONES = ALL_BONES;
export { B };
export const buildNpc = (look = {}, opts = {}) => buildHuman(look, { lods: opts.lods || [0, 1] });
// בחלקים (function*): לקהל שנבנה ברקע — const g = buildNpcSteps(look, {lods}); let r; do r = g.next(); while (!r.done); r.value = הדמות
export const buildNpcSteps = (look = {}, opts = {}) => buildHumanSteps(look, { lods: opts.lods || [0, 1] });
export const setNpcFill = setHumanFill;
