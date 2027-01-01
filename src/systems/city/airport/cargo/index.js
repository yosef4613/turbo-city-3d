// אזור התובלה של שדה התעופה (r10-cargo) — מה שעומד: המסוף שנכנסים אליו בהליכה, השערים, הריצוף והסימונים, עמודי התאורה והעובדים.
// המידות: CARGO ב-shared/airfield_ext.js. נקרא מ-airport/index.js, ליד buildAircenter. מה שנוסע (מנוף, גוררים, מעמיס, משאיות) — systems/traffic.
// קריאות ציור: 0 למבנים מרחוק (אריח אחד, אטלס השלטים, שכבת הפרטים), אחת לפרטים עד 280 מ' (fine.js), ו-1–2 לעובדים כשקרובים. הבדיקה: tests/airport/cargo_hall.mjs.
import * as THREE from 'three';
import { makeKit } from './kit.js';
import { buildShell } from './shell.js';
import { buildInside } from './inside.js';
import { buildCargoGround } from './ground.js';
import { buildGates } from './gate.js';
import { buildLive } from './live.js';
import { collect, split } from '../fine.js';

export function* buildCargoSteps(L, env, ctx) {
  if (!L.cargo) return null;
  const kit = makeKit(env, L.ground), tile = kit.walls; kit.walls = collect(); const t0 = kit.walls.count + kit.ground.count + kit.marks.count;
  buildCargoGround(kit, L); yield; buildShell(kit); yield; buildInside(kit); yield; buildGates(kit); yield;
  const live = buildLive(kit, ctx), tris = Math.round((kit.walls.count + kit.ground.count + kit.marks.count - t0) / 3), fine = split(kit.walls, tile, env.mats, 'cargo-fine'), frame = live.frame;
  const group = new THREE.Group(); group.name = 'cargo'; group.add(live.group, fine.mesh); // group של העובדים נכבה מרחוק, הפרטים לחוד
  return { ...live, group, frame(night, t, cam) { frame(night, t, cam); if (cam) fine.see(cam); }, fine: { near: fine.tris, far: fine.far }, stats: () => ({ tris, colliders: kit.colliders }) };
}
