// רשימת קטעי הגשר ברשת הכבישים (עזר לבודק)
import { loadWorld } from '../../missions/world_node.mjs';
const w = loadWorld();
const R = w.roads;
console.log('roads keys', Object.keys(R));
const edges = R.edges || R.segments || [];
const br = edges.filter((e) => e.bridge);
console.log(br.length, JSON.stringify(br[0] || {}).slice(0, 400));
for (const e of br) {
  const p = e.points || e.pts || e.path;
  if (!p) continue;
  console.log(e.id, e.name || '', JSON.stringify(p[0]), JSON.stringify(p[p.length - 1]), p.length);
}
