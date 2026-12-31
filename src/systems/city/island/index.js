// אי הדקל והגשר האדום (מכונה 57, r4-island). המחבר: שורה אחת ב-city/index.js (withIsland).
// כאן רק מה שצריך תמיד: ההתנגשויות (קופסאות — זולות) והצללית הרחוקה (far.js, קריאת ציור אחת). כל הגרסה הקרובה — קרקע, מגדלי הגשר,
// וילות, מזחים, מרינה, מלון ופנס המפרץ — ב-near.js: קובץ נפרד שנטען רק כשמתקרבים, ונבנה במנות דרך ctx.defer (core/idle.js).
// הכבישים, הפנסים, הדקלים והרכבים החונים הם חלק מהעולם (shared/palm.js → addPalm) והמערכות הרגילות מטפלות בהם.
import * as THREE from 'three';
import { PALM, PALM_R, PALM_RAMP, palmPlan, palmXZ, palmDist } from '../../../shared/palm.js';
import { deckLine, bridgeColliders, bridgeLights } from './bridge.js';
import { buildFar } from './far.js';
import { dockDecks, lotFrame, frameXZ } from './decks.js';
import { villaLooks, gateOf, FOUNT } from './villaspec.js';
import { OPEN_LOTS } from '../../../shared/homes.js'; // r9-homes
import { createLight, lightColliders, lightFar, lightSign } from './light.js';
import { resortColliders, hotelFar, marinaFar, resortSigns, hotelLeaves, HOTEL_DOOR } from './resort.js';
import { rampDecks } from './ramp.js';
import { rampSides } from './west.js';

// מרחק הטעינה והשחרור של הגרסה הקרובה — ממרכז האי / מקו הגשר (מ' מעבר לשפה)
const LOAD = { high: 900, medium: 700, low: 520 }, FREE = 500;

export function withIsland(lm, { world, env: cityEnv, ctx }) {
  if (!lm || !world.palm) return lm;
  // הולכי רגל נעצרים בקופסאות של city (addCollider); רכבים — רק במצולעים של vehicles (addStatic) או בקופסאות rail. לכן כל קופסה עם
  // טבעת נאספת כאן, ונרשמת גם אצל הרכבים כמצולע מדויק בצעד הראשון (vehicles עולה אחרי city)
  const solids = [];
  const env = Object.create(cityEnv);
  env.addCollider = (box, ring) => { if (ring && ring.length > 2 && !box.rail) solids.push([ring, box.h, box.id, box.y0 || 0]); return cityEnv.addCollider(box, ring); };
  const done = lm.done || new Set(); lm.done = done;
  const warn = (m) => { try { ctx.warn('אי הדקל: ' + m); } catch (e) { /* */ } };
  const D = deckLine(env.net);
  const pl = palmPlan();
  try {
    bridgeColliders(D, env.addCollider);
    cityEnv.lampLights = (cityEnv.lampLights || []).concat(bridgeLights(D));
    for (const d of dockDecks(pl)) env.addDeck(d); // המרפסות, הכבשים והמזחים — הולכים עליהם באמת
    if (env.addDeck) for (const d of rampDecks()) env.addDeck(d); // קפיצת הפעלולים (ramp.js)
    rampSides(env);
    const looks = villaLooks();
    for (const v of pl.lots) {
      const m = [-v.dir[1], v.dir[0]], front = OPEN_LOTS.has(v.id) && v.tip ? -4.25 / (v.d / 2) : -1; // הארמון שקונים: עד הקיר האמיתי, והולכים מתחת לאכסדרה
      const ring = [[-1, front], [1, front], [1, 1], [-1, 1]].map(([a, b]) => palmXZ(v.s + (m[0] * a * v.w) / 2 + (v.dir[0] * b * v.d) / 2, v.l + (m[1] * a * v.w) / 2 + (v.dir[1] * b * v.d) / 2));
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (const [x, z] of ring) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, z); d = Math.max(d, z); }
      env.addCollider({ minX: a, maxX: c, minZ: b, maxZ: d, h: 6.5, y0: PALM.Y, y1: PALM.Y + 6.5, id: 'palm:v' + v.id }, ring);
      if (v.tip && !looks[v.id].style) { const F = lotFrame(v, 1), r = FOUNT.r, q = Array.from({ length: 8 }, (_, i) => frameXZ(F, Math.cos((i * Math.PI) / 4) * r, FOUNT.v + Math.sin((i * Math.PI) / 4) * r)), xs = q.map((w) => w[0]), zs = q.map((w) => w[1]); env.addCollider({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), h: 2, y0: PALM.Y - 0.3, y1: PALM.Y + 2, id: 'palm:f' + v.id, exact: true, whole: true }, q); }
      if (!OPEN_LOTS.has(v.id)) { // שער הגינה הסגור (villas.js · yard): עוצר את מי שהולך אל הדלת
        const G = gateOf(looks[v.id], v.tip), F = lotFrame(v, looks[v.id].flip), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => frameXZ(F, G.u + i * (G.w + 0.3), G.v + j * 0.12)), xs = q.map((w) => w[0]), zs = q.map((w) => w[1]);
        env.addCollider({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), h: 1.15, y0: PALM.Y - 0.3, y1: PALM.Y + 1.15, id: 'palm:g' + v.id, exact: true, whole: true }, q);
      }
    }
  } catch (e) { warn('התנגשויות — ' + (e && e.message)); }
  // פנס המפרץ (האלומה וההילה — כבר עכשיו, שהשיידר יתקמפל במסך הטעינה), המלון והמרינה
  let light = null;
  try { light = createLight({ ctx, sw: lightColliders(env), mats: env.mats }); env.extra.push(light.mesh, ...light.doors); lightSign(env); ctx.on('core:loaded', () => light.reset()); } catch (e) { warn('פנס המפרץ — ' + (e && e.message)); }
  let leaves = null;
  try { resortColliders(env); resortSigns(env); leaves = hotelLeaves(env.mats, () => (lm.rooms && lm.rooms.doorOpen ? lm.rooms.doorOpen('palmhotel', 'main') : 0)); env.extra.push(...leaves.meshes); } catch (e) { warn('המלון והמרינה — ' + (e && e.message)); }
  let far = null;
  try { far = buildFar(D, [lightFar, hotelFar, marinaFar]); env.extra.push(far); done.add('redbridge'); done.add('palm_island'); } catch (e) { done.add('!palm_island'); warn('הצללית — ' + (e && e.message)); }

  const root = new THREE.Group(); root.name = 'city-island'; root.matrixAutoUpdate = false;
  env.extra.push(root);
  let near = null, loading = false, quality = 'high';
  const A = D ? D.at(0) : null, B = D ? D.at(D.L) : null;
  // המרחק מהאי או מהגשר (0 — עליו)
  const distTo = (x, z) => {
    let d = Math.hypot(x - PALM.C[0], z - PALM.C[1]) - (PALM_R - 60);
    if (A) { const dx = B.x - A.x, dz = B.z - A.z; let t = ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz); t = t < 0 ? 0 : t > 1 ? 1 : t; d = Math.min(d, Math.hypot(x - A.x - dx * t, z - A.z - dz * t) - 30); }
    return Math.max(0, d);
  };
  let still = null; ctx.on('inside:exited', () => { const s = still; still = null; if (s) s.then((q) => q.dispose(), () => {}); });
  const api = {
    info: () => ({ near: near ? near.stats() : null, lots: pl.lots.length, docks: pl.docks.length, deck: D ? Math.round(D.at(D.L / 2).y * 10) / 10 : null, bridge: D ? Math.round(D.L) : 0 }),
    dist: distTo, plan: pl, deck: D, onIsland: (x, z) => palmDist(x, z) > 0,
    ramp: PALM_RAMP,
    light: () => (light ? light.api : null), hotelDoor: HOTEL_DOOR, // light: { on, angle, x, y, z, climb(), descend(), up }
    ready: () => !!(near && near.ready()),
    // צילום של וילה כשהאי לא טעון (still.js): { objs, before, after } ל-render.bake; null — האי כבר כאן
    async still(lot) { if (near) return null; still ||= import('./still.js').then((m) => m.createStill(env.mats, pl)); const objs = (await still).get(lot); let was = false; return { objs, before: () => { was = far && far.visible; if (far) far.visible = true; }, after: () => { if (far) far.visible = was; } }; },
  };
  const f0 = lm.frame, s0 = lm.step;
  let tick = 0;
  lm.frame = (night, t, cp, ...rest) => {
    if (f0) f0.call(lm, night, t, cp, ...rest); // כל הפרמטרים (המגדלור של הסיפור — כבוי עד שמתקנים אותו)
    if (!cp) return;
    if (light) light.frame(night, t, cp, rest[0] === true); // rest[0] — המגדלור של הסיפור דולק: עד אז כל המפרץ חשוך (m30)
    if (leaves) leaves.frame(cp, !!near);
    if (tick++ % 15 === 0) {
      try { quality = ctx.api('render').quality(); } catch { /* */ }
      const d = distTo(cp.x, cp.z);
      // בתוך העיר בגובה הרחוב הבניינים מסתירים את המפרץ — הצללית לא נשלחת לציור
      if (far) far.visible = !(cp.x > 1010 && cp.y < 30 && d > 420) && d < 5200;
      const lim = LOAD[quality] || LOAD.high;
      if (d < lim && !near && !loading) {
        loading = true;
        import('./near.js').then((m) => { near = m.createNear({ root, world, env, ctx, D, plan: pl }); }).catch((e) => warn('הטעינה הקרובה — ' + (e && e.message))).finally(() => { loading = false; });
      } else if (near && d > lim + FREE) { near.dispose(); near = null; }
    }
    if (near) near.frame(night, t, cp, quality);
  };
  let solidT = 0;
  const addSolids = () => {
    const V = ctx.api('vehicles');
    if (!V || typeof V.addStatic !== 'function') return ++solidT > 600;
    for (const q of solids) V.addStatic(q[0], q[1], q[2], q[3]);
    return true;
  };
  let solidDone = false;
  lm.step = (dt) => { if (s0) s0.call(lm, dt); if (!solidDone) solidDone = addSolids(); if (light) light.step(dt); if (near && near.step) near.step(dt); };
  lm.island = api;
  return lm;
}
