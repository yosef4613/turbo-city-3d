// הצד של העיר של הטרמינל (landside) — נתוני עולם: תחנות אוטובוס בקו 2 ליד הטרמינל, דקלים ופנסים, רכבים חונים בחניון ובהשכרה.
// הפריסה עצמה (קוד טהור, משותף עם המשחק): src/systems/city/airport/landside/layout.js. רץ אחרי fixups ולפני הכתיבה.
// לא צורך את ה-RNG של המחולל (הפריסה מגרילה בעצמה עם זרע קבוע) — כל שאר העולם נשאר זהה.
import { airportLayout } from '../../src/systems/city/airport/layout.js';
import { landsideLayout } from '../../src/systems/city/airport/landside/layout.js';

const inBox = (x, z, b) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;

export function landsideData(world, log) {
  const L = airportLayout(world);
  const S = L && landsideLayout(world, L);
  if (!S) { log('landside: אין שדה תעופה בנתונים — דילוג'); return null; }

  // 1. תחנות אוטובוס בקו 2 (הקו כבר נוסע עד צומת הטרמינל וחוזר: קשת 27 בשני הכיוונים)
  const loop = world.bus.loops.find((l) => l.id === 'bus_2');
  let added = 0;
  if (loop) {
    for (const b of S.bus) {
      if (loop.stops.some((s) => s.id === b.id)) continue;
      loop.stops.push({ id: b.id, name: b.name, x: b.x, z: b.z, heading: b.headingOut });
      added++;
    }
  }

  // 2. ניקוי: פנסים ועצים קיימים בשטח של הצד של העיר (החזית, החניון, ההשכרה, המלון, הדרך) — מוחלפים בשלנו
  const T = L.terminal;
  const zones = [
    { x0: T.x0 - 140, x1: T.x1 + 10, z0: S.curbS - 1.2, z1: S.zN + 1 },                    // החזית + המלון
    { x0: S.eastLot.x0 - 24, x1: S.eastLot.x1 + 8, z0: S.eastLot.z0 - 6, z1: S.eastLot.z1 + 4 },
    { x0: S.rentLot.x0 - 8, x1: S.rentLot.x1 + 8, z0: S.rentLot.z0 - 6, z1: S.rentLot.z1 + 4 },
  ];
  const cut = (x, z) => zones.some((b) => inBox(x, z, b));
  const lampsBefore = world.props.lamps.length, treesBefore = world.props.trees.length;
  world.props.lamps = world.props.lamps.filter((p) => !cut(p[0], p[1]));
  world.props.trees = world.props.trees.filter((p) => !cut(p[0], p[1]));
  const lampsCut = lampsBefore - world.props.lamps.length, treesCut = treesBefore - world.props.trees.length;
  const lampsHave = new Set(world.props.lamps.map((p) => p[0] + ',' + p[1]));
  for (const p of S.lamps) { const k = p[0] + ',' + p[1]; if (!lampsHave.has(k)) { world.props.lamps.push(p); lampsHave.add(k); } }
  for (const t of S.trees) world.props.trees.push(t);
  for (const c of S.parked) world.spawns.parked.push(c);

  log(`landside: עצים בעולם ${world.props.trees.length} (לפני ${treesBefore}) · ${added} תחנות אוטובוס בקו 2 · +${S.trees.length} עצים (−${treesCut}) · +${S.lamps.length} פנסים (−${lampsCut}) · +${S.parked.length} רכבים חונים · חניון ${S.eastLot.stalls.length} מקומות, השכרה ${S.rentLot.stalls.length}`);
  return S;
}
