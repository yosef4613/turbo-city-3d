// אזור התובלה של שדה התעופה (r10-cargo) — מה שעומד: המסוף שנכנסים אליו בהליכה, השערים, הריצוף והסימונים, עמודי התאורה והעובדים.
// המידות: CARGO ב-shared/airfield_ext.js. נקרא מ-airport/index.js, ליד buildAircenter. מה שנוסע (מנוף, גוררים, מעמיס, משאיות) — systems/traffic.
// קריאות ציור: 0 למבנים (אריח אחד, אטלס השלטים, שכבת הפרטים), ו-1–2 לעובדים כשקרובים. הבדיקה: tests/airport/cargo_hall.mjs.
import { makeKit } from './kit.js';
import { buildShell } from './shell.js';
import { buildInside } from './inside.js';
import { buildCargoGround } from './ground.js';
import { buildGates } from './gate.js';
import { buildLive } from './live.js';

export function* buildCargoSteps(L, env, ctx) {
  if (!L.cargo) return null;
  const kit = makeKit(env, L.ground), t0 = kit.walls.count + kit.ground.count + kit.marks.count;
  buildCargoGround(kit, L); yield; buildShell(kit); yield; buildInside(kit); yield; buildGates(kit); yield;
  const live = buildLive(kit, ctx), tris = Math.round((kit.walls.count + kit.ground.count + kit.marks.count - t0) / 3);
  return { ...live, stats: () => ({ tris, colliders: kit.colliders }) };
}
