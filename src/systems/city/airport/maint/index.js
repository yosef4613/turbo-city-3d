// אזור התחזוקה והתיקונים של המטוסים (r10-cargo): ארבעה האנגרים, מחסן חלקים והרצת מנועים. המידות: MAINT ב-shared/airfield_ext.js ו-plan.js.
// נקרא מ-airport/index.js, ליד buildAircenter. מבחוץ — אריח אחד, אטלס השלטים והתפאורה המשותפת; הפנים של M2 ו-M3 — live.js, רק מקרוב.
// דלת להאנגר M1 או M4 (184, גרירה פנימה): ctx.emit('airport:maint-door', { id: 'M1', open: true }) — כ-20 שנ', ו-false מחזיר. הבדיקה: tests/airport/maint.mjs.
import * as THREE from 'three';
import { G, brush } from './kit.js';
import { H } from './plan.js';
import { buildShell } from './shell.js';
import { buildYard } from './yard.js';
import { solidsOf } from './hangar_in.js';
import { buildLive } from './live.js';
import { signKit } from './signs.js';
import { LAMP_LED } from '../../lamps.js';
import { collect, split } from '../fine.js';

export function* buildMaintSteps(L, env, ctx) {
  if (!L.maint) return null;
  const tile = env.geo(H.M2.x1 + 5, H.M2.cz, 'walls'), g = collect(), t0 = g.count; let solids = 0;
  const sink = { solid(id, x0, x1, z0, z1, y1, y0) { solids++; env.addCollider({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: y1 - y0, id: 'maint-' + id, y0: G + y0, y1: G + y1, rail: true }, null); }, deck(ax, az, bx, bz, ya, yb, w) { env.addDeck({ ei: -1, ax, az, bx, bz, ya: G + ya, yb: G + yb, w, ext: false, park: true }); } };
  const S = { ...signKit(env.signBoard), ...sink, halos: [], tris: (t) => env.addColliderTris(t, 'maint'), spot: (x, z, r, h) => env.spots && env.spots.push([x, z, r, 0xf4f8ff, 0.8, LAMP_LED, h]), flood: (x, z, y) => (env.flood || (env.flood = [])).push({ x, z, y: G + y, h: y, sel: LAMP_LED, r: 17, noHalo: true }) };
  const b = brush(g, sink); buildShell(b, S); yield; buildYard(b, S); yield; solidsOf(sink); const live = buildLive(env, ctx), tris = Math.round((g.count - t0) / 3), fine = split(g, tile, env.mats, 'maint-fine'), frame = live.frame;
  const group = new THREE.Group(); group.name = 'maint'; group.add(live.group, fine.mesh);
  return { ...live, group, fine: { near: fine.tris, far: fine.far }, frame(night, t, cam) { frame(night, t, cam); if (cam) fine.see(cam); }, halos: S.halos, stats: () => ({ ...live.stats(), tile: tris, solids }) };
}
