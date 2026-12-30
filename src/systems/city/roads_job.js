// הכבישים של העיר ב-Worker (core/interior_jobs.js · 'city.roads'): אותו קוד של roads.js, על הנתונים ש-world שולח (shared/roads_args.js).
// חוזרים: הרשת (net) — עם הפניות הדדיות בין קשתות לחניות, ובלי הפניות לעולם (relinkNet מחזיר אותן); הגאומטריה לפי אריח ושכבה,
// בסדר שבו נוצרו (המערכים עוברים בלי העתקה); קופסאות ההתנגשות והסיפונים — city מוסיף אותם באותו סדר.
import { drain } from '../../shared/slice.js';
import { heightAt } from '../../shared/terrain.js';
import { districtIn, tileKeyOf } from '../../shared/roads_args.js';
import { prepareRoadsSteps, buildRoadsSteps } from './roads.js';
import { makeDeckFn } from './bridges.js';
import { Geo } from './geo.js';

const TILE = 500; // כמו ב-index.js
export function roadsNow({ world, districts, trees, piers }) {
  const H = (x, z) => { const h = heightAt(x, z); return Number.isFinite(h) ? h : 0; };
  const net = drain(prepareRoadsSteps(world, { H, district: (x, z) => districtIn(districts, x, z), deckY: makeDeckFn(world, H) }));
  const at = new Map(), geos = [], boxes = [], decks = [];
  const geo = (x, z, layer) => {
    const k = layer + tileKeyOf(x, z, TILE);
    let g = at.get(k);
    if (!g) { at.set(k, (g = new Geo())); geos.push([x, z, layer, g]); }
    return g;
  };
  const { signalHeads } = drain(buildRoadsSteps(net, { H, geo, world, trees, piers, addCollider: (b) => { boxes.push(b); }, addDeck: (d) => { decks.push(d); } }));
  // בלי הפניות לעולם ובלי פונקציות
  const { edges } = world.roads;
  net.E.forEach((q, i) => { if (q.pts === edges[i].pts) q.pts = null; if (q.e === edges[i]) q.e = null; else if (q.e.pts === edges[i].pts) q.e = { ...q.e, pts: null }; });
  for (const j of net.J) j.n = null;
  net.nodes = net.edges = net.classes = net.clearAt = null;
  const tr = [], out = geos.map(([x, z, layer, g]) => { const { cap, count, p, n, c, f, q } = g; if (count) tr.push(p, n, c, f, q); return count ? { x, z, layer, cap, count, p, n, c, f, q } : { x, z, layer, count }; });
  for (const k of ['FP', 'SH', 'WK']) for (const a of Object.values(net[k])) if (ArrayBuffer.isView(a) && a.byteLength === a.buffer.byteLength) tr.push(a);
  return { __raw: { net, signalHeads, geos: out, boxes, decks }, tr };
}
