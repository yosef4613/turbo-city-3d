// טעינת העולם: world.json + החלקים (world_1.json …) → אובייקט אחד שלם.
// fetchJson(name) → Promise<object>. בדפדפן: name => fetch(base + name).then(r => r.json())
import { addPalm } from './palm.js';
import { addMallTrees } from './mall_grounds.js';
import { addHospitalTrees } from './hospital_grounds.js';
export function mergeWorldPart(world, part) {
  const walk = (dst, src) => {
    for (const k of Object.keys(src)) {
      const v = src[k];
      if (Array.isArray(v)) { if (!Array.isArray(dst[k])) dst[k] = []; for (const x of v) dst[k].push(x); }
      else if (v && typeof v === 'object') { if (!dst[k] || typeof dst[k] !== 'object') dst[k] = {}; walk(dst[k], v); }
      else dst[k] = v;
    }
  };
  walk(world, part.data || {});
  if (part.part === part.of) { addPalm(world); addMallTrees(world); addHospitalTrees(world); } // אי הדקל והגשר האדום (r4-island), והעצים שסביב הקניון — אחרי החלק האחרון
  return world;
}
export async function loadWorld(fetchJson) {
  const world = await fetchJson('world.json');
  const parts = await Promise.all((world.parts || []).map(n => fetchJson(n)));
  for (const p of parts) mergeWorldPart(world, p);
  return world;
}
