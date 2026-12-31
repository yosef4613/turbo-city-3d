// מגרש היבוא (r9-import) — מה שזז: הרמפה בדופן "גלי הכרמל", ורכב חדש שיורד ממנה ונוסע למקום שלו במגרש, כל דקה-שתיים כשהשחקן קרוב.
// הרכב הוא הדגם האמיתי, מאותה רשת של הרכבים החונים (YARD.movers): 0 קריאות ציור. הפריסה — shared/importlot.js, הבנייה — city/importyard.js.
// YARD.live — למשמרות (missions/jobs/port.js): מקום פנוי, לשמור אותו, ולהעמיד בו רכב.
import * as THREE from 'three';
import { PORT, YARD } from '../../shared/portstate.js';
import { LOT, RAMP, CROSSING, arrivePath, rowName } from '../../shared/importlot.js';
import { makeRoute, at } from './plan.js';
import { mk } from './mesh.js';
import { spinWheel } from './trailer_mesh.js';
import { CARS } from '../city/street/parked_data.js';
import { NO_PLATE } from '../../shared/importheavy.js';
import { createSale } from './import_sale.js';

const NEAR = 330, V_MAX = 6.4, ACC = 1.6, BRAKE = 3.2, FIRST = 9, GAP = [65, 110], LEN = 4.8;
const WHITE = new THREE.Color(1, 1, 1);

export function createImports({ ctx, sim, road, roadAt, crossClear }) {
  const R0 = ctx.rng('import'), rng = () => R0.next(), S = { open: 0, wait: FIRST, car: null, near: false, n: 0 }, held = new Set(), sale = createSale(ctx);
  const city = () => { try { return ctx.api('city'); } catch { return null; } };
  const ship = () => (PORT.fleet || []).find((q) => q.kind === 'roro') || null;
  const docked = () => { const s = ship(); return !!s && s.phases[s.ph].kind === 'dock' && s.t > 4 && Math.abs(s.x + s.B / 2 - RAMP.x0) < 2.5; };
  const main = (q) => !q.lot; // מגרש הרכבים; האחרים — מסחריות, משאיות ואוטובוסים (shared/importheavy.js)
  const free = () => YARD.slots.filter((q) => !q.on && !held.has(q));
  // בשורה פגוש לפגוש נכנסים רק מהמעבר: המקום פנוי אם אין איש בינו לבין המעבר, וממלאים מהעומק החוצה
  let lanes = null; const laneOf = (q) => { if (!lanes) { lanes = new Map(); for (const o of YARD.slots) if (o.block) { const k = o.block + o.lane; if (!lanes.has(k)) lanes.set(k, []); lanes.get(k).push(o); } } return lanes.get(q.block + q.lane) || []; };
  const open = () => { const F = free(), S2 = new Set(F); return F.filter((q) => { return laneOf(q).every((o) => o === q || (o.ord < q.ord ? S2.has(o) : !S2.has(o))); }); };
  const P = { x: 0, z: 0, h: 0 }, Q = { x: 0, z: 0, h: 0 }, m = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  /** הגובה שעליו נוסעים: הרמפה, המעבר מעל הכביש, והבטון או האספלט (7 ס"מ מעל הקרקע) */
  const yAt = (x, z) => (x < RAMP.x1 && Math.abs(z - RAMP.z) < RAMP.hw + 1 ? (x < RAMP.x0 ? RAMP.y0 : RAMP.y0 + ((LOT.y - RAMP.y0) * (x - RAMP.x0)) / (RAMP.x1 - RAMP.x0)) : x > CROSSING.x0 && x < CROSSING.x1 ? roadAt(x, z) + 0.12 : LOT.y);

  /** רכב עומד במקום q: הפריט ברשת התפאורה, וקיר */
  function fill(q) {
    if (q.on) return; q.on = true; held.delete(q); const D = q.lot && CARS[q.type], hx = D ? D.L / 2 : 2.4, hz = D ? D.W / 2 : 0.95, C = city();
    if (YARD.set && q.item >= 0) YARD.set.setOff(q.item, false);
    if (C && C.addSolid) q.box = C.addSolid({ minX: q.x - hx, maxX: q.x + hx, minZ: q.z - hz, maxZ: q.z + hz, y0: LOT.y - 0.3, y1: LOT.y + 1.5 });
  }
  function empty(q) { if (!q.on || q.full) return; q.on = false; if (YARD.set && q.item >= 0) YARD.set.setOff(q.item, true); const C = city(); if (q.box && C && C.removeSolid) C.removeSolid(q.box); q.box = null; }

  function launch(lot) {
    const L = open().filter((q) => (!lot || q.lot === lot) && YARD.movers.has(q.type) && !laneOf(q).some((o) => held.has(o))); /* לא בשורה שהשחקן מביא אליה רכב */ if (!L.length || !YARD.set) return;
    const H = L.filter((o) => o.lot), T = H.length && (H.length === L.length || rng() < 0.35) ? H : L.filter(main); // כל רכב שלישי — ואן או משאית קטנה
    const q = T[Math.floor(rng() * T.length)], R = makeRoute(arrivePath(q), 5); held.add(q);
    S.car = { q, R, s: 0, v: 0, item: YARD.movers.get(q.type) }; S.n++;
    const c = new THREE.Color(q.hex); YARD.set.setTint(S.car.item, c.r, c.g, c.b + NO_PLATE * 2); pose(S.car); YARD.set.setOff(S.car.item, false);
  }
  function pose(c) {
    at(c.R, c.s, P); at(c.R, Math.max(0, c.s - 1.4), Q); const bx = Q.x, bz = Q.z; at(c.R, Math.min(c.R.L, c.s + 1.4), Q);
    const y0 = yAt(bx, bz), y1 = yAt(Q.x, Q.z), dx = Q.x - bx, dz = Q.z - bz, end = c.R.L - c.s < 0.02;
    if (end) { P.x = c.q.x; P.z = c.q.z; P.h = c.q.h; }
    const h = end ? c.q.h : Math.atan2(dx, -dz), l = Math.hypot(dx, dz) || 1;
    Z.set(-Math.sin(h), end ? 0 : -(y1 - y0) / l, Math.cos(h)).normalize(); X.set(Math.cos(h), 0, Math.sin(h)); Y.crossVectors(Z, X).normalize();
    m.makeBasis(X, Y, Z).setPosition(P.x, (y0 + y1) / 2 + 0.01, P.z); c.x = P.x; c.z = P.z; c.h = h; c.y = (y0 + y1) / 2; (c.M || (c.M = new THREE.Matrix4())).copy(m); YARD.set.setMatrix(c.item, m.elements);
  }
  // מישהו לפניו: השחקן, גורר של הנמל, או רכב של המשמרת
  function blocked(c, pl) {
    const sx = Math.sin(c.h), sz = -Math.cos(c.h), ahead = (x, z, w, far) => { const dx = x - c.x, dz = z - c.z, u = dx * sx + dz * sz, n = Math.abs(-dx * sz + dz * sx); return u > 0 && u < far && n < w; };
    const d = 5 + c.v * 1.5; if (pl && ahead(pl.x, pl.z, pl.half ? 2.6 : 1.7, d + pl.half)) return true;
    for (const t of sim.S.tractors) if (ahead(t.x, t.z, 3, d + 5) || ahead(t.x - Math.sin(t.th) * 7, t.z + Math.cos(t.th) * 7, 5, d + 4)) return true;
    // לפני רחוב הרציף: ממתינים שהכביש יתפנה
    return c.x < CROSSING.x0 + 1 && c.x > CROSSING.x0 - 5 && sx > 0.5 && !crossClear();
  }
  function step(dt, pl) {
    const d = pl ? Math.hypot(pl.x - 1310, pl.z - 2965) : 1e9; S.near = d < NEAR; const dk = docked(); if (S.near) sale.step(dt, pl);
    S.open = Math.max(0, Math.min(1, S.open + (dk ? dt : -dt) / 5));
    const c = S.car;
    if (!S.near) {
      if (c) { YARD.set.setOff(c.item, true); fill(c.q); S.car = null; S.wait = FIRST; }
      if (d > 520 && (S.scan = (S.scan || 0) + 1) % 60 === 0 && free().filter(main).length < 13) for (const q of YARD.slots) if (!q.full && q.on) empty(q); // המובילים לקחו, והמגרש מתמלא שוב (הסריקה של כל המקומות — פעם בשנייה)
      return;
    }
    if (!c) { if (S.open < 1 || !YARD.set) return; if ((S.wait -= dt) <= 0) { S.wait = GAP[0] + rng() * (GAP[1] - GAP[0]); launch(); } return; }
    const left = c.R.L - c.s; at(c.R, Math.min(c.R.L, c.s + 5), Q); let turn = Math.abs(Math.atan2(Math.sin(Q.h - c.h), Math.cos(Q.h - c.h)));
    const want = blocked(c, pl) ? 0 : Math.min(V_MAX, 2.2 + 4.2 * Math.max(0, 1 - turn * 1.1), c.x < RAMP.x1 + 2 ? 2.4 : 9, Math.max(0.35, Math.sqrt(2 * 0.8 * left)));
    c.v += Math.max(-BRAKE * dt, Math.min(ACC * dt, want - c.v)); c.s = Math.min(c.R.L, c.s + c.v * dt); pose(c);
    if (c.R.L - c.s < 0.02) { YARD.set.setOff(c.item, true); fill(c.q); S.car = null; }
  }

  // ---------- הרמפה והפתח ----------
  function rampGeo() { // ראשית בציר (הדופן), נמשכת לאורך ‎+x עד הרציף
    const b = mk(), L = RAMP.x1 - RAMP.x0, w = RAMP.hw; b.box(0, L, -0.16, 0, -w, w, '#59636a'); for (let i = 0; i < 9; i++) b.box(0.5 + i * 1.15, 0.62 + i * 1.15, 0, 0.03, -w + 0.3, w - 0.3, '#8d969d', { ao: 1 });
    for (const s of [-1, 1]) { b.box(0, L, 0, 0.32, s * w - 0.09, s * w + 0.09, '#efb310', { ao: 1 }); } b.box(L - 0.5, L + 0.25, -0.12, 0.02, -w, w, '#33383c'); return b.build('import');
  }
  function doorGeo() { const b = mk(), w = RAMP.hw + 0.35, H = RAMP.door; b.box(-0.12, 0.1, 0, H, -w, w, '#0c0f12', { ao: 1 }); for (const s of [-1, 1]) b.box(-0.1, 0.22, 0, H + 0.3, s * w - 0.16, s * w + 0.16, '#efb310', { ao: 1 }); b.box(-0.1, 0.22, H, H + 0.3, -w, w, '#efb310', { ao: 1 }); return b.build('import'); }
  const id = {}, M4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), ax = new THREE.Vector3(0, 0, 1);
  // הגלגלים של הרכב הנוסע: גלגל אמיתי שמסתובב לפי הדרך, מעל הגלגל שבדגם. רק מקרוב, וצורה אחת בפריים
  const rim = new Map(), WM = new THREE.Matrix4(), WR = new THREE.Matrix4(), WF = new THREE.Matrix4().makeRotationY(Math.PI);
  function wheels(K, c) {
    const D = CARS[c.q.type]; if (!D || !c.M || K.d2(c.x, c.z) > 60 * 60) return;
    let w = rim.get(c.q.type); if (w === undefined) { const P2 = spinWheel(c.q.type); rim.set(c.q.type, w = K.F.shape(P2)); for (const q of P2) q.g.dispose(); return; }
    WR.makeRotationX(-c.s / D.r); for (const [x, y, z] of D.wh) { WM.makeTranslation(x, y, z).multiply(WR); if (x < 0) WM.multiply(WF); K.F.put(w, WM.premultiply(c.M), WHITE); }
  }
  const extra = {
    active: () => false,
    draw(K) {
      if (S.car) wheels(K, S.car);
      if (!S.near || S.open <= 0) return;
      if (!id.door) { const g = doorGeo(); id.door = K.F.shape([{ g }]) + 1; g.dispose(); return; } if (!id.ramp) { const g = rampGeo(); id.ramp = K.F.shape([{ g }]) + 1; g.dispose(); return; }
      M4.compose(p3.set(RAMP.x0 - 0.02, RAMP.y0 - 0.02, RAMP.z), q4.identity(), one); K.F.put(id.door - 1, M4, WHITE);
      const e = S.open * S.open * (3 - 2 * S.open), down = -Math.atan2(RAMP.y0 - LOT.y - 0.05, RAMP.x1 - RAMP.x0); // מורמת (כמעט אנכית) ← יורדת אל הרציף
      M4.compose(p3.set(RAMP.x0, RAMP.y0, RAMP.z), q4.setFromAxisAngle(ax, 1.42 + (down - 1.42) * e), one); K.F.put(id.ramp - 1, M4, WHITE);
    },
  };

  const live = YARD.live = {
    sale,
    docked: () => S.open >= 1, name: rowName, state: () => ({ open: S.open, near: S.near, wait: S.wait, n: S.n, free: free().length, empty: free().filter(main).length, cars: YARD.slots.filter((q) => q.on && main(q)).length, lots: YARD.slots.reduce((o, q) => { if (q.lot && q.on) o[q.lot] = (o[q.lot] || 0) + 1; return o; }, {}), car: S.car ? { type: S.car.q.type, x: S.car.x, z: S.car.z, y: S.car.y, h: S.car.h, to: S.car.q.h, v: S.car.v, left: S.car.R.L - S.car.s, slot: S.car.q.i } : null }),
    /** מקומות למשמרת: n מקומות ריקים, כל אחד משורה אחרת. נשמרים עד fill או release */
    reserve(n, rnd) { const L = open().filter(main), out = []; while (out.length < n && L.length) { const q = L.splice(Math.floor(rnd() * L.length), 1)[0]; out.push(q); held.add(q); } return out; },
    release(q) { held.delete(q); }, fill, empty, launch: (lot) => { if (!S.car && YARD.set) launch(lot); },
    /** המוביל של השחקן: הרכבים שעליו מצוירים כמו על המובילים של העיר, ויורדים אחד אחד ביעד */
    carrier(vid, seed) {
      const V = ctx.api('vehicles'), r = road.rigs.add(vid, 'carrier_empty'), sp = V.spec('carrier_empty') || {}, t = { x: 0, z: 0, h: 0, front: (sp.len || 9) / 2, back: (sp.len || 9) / 2, cars: 4, trips: seed };
      r.cars = 4; r.seed = seed; let drop = null;
      return { unload() { if (drop) return; const v = V.get(vid); t.x = v.x; t.z = v.z; t.h = v.heading; drop = road.drops.start('car', t); }, step() { if (drop) r.cars = drop.done ? 0 : t.cars; return !!(drop && drop.done); }, left: () => r.cars, end() { if (drop && !drop.done) { const i = road.drops.live.indexOf(drop); if (i >= 0) road.drops.live.splice(i, 1); } if (!V.get(vid)) road.rigs.drop(vid); } };
    },
  };
  return {
    step, extra, live, sale,
    near(x, z, r, out) { const c = S.car; if (c && (c.x - x) ** 2 + (c.z - z) ** 2 < (r + 5) ** 2) out.push({ x: c.x, y: c.y, z: c.z, heading: c.h, len: LEN, w: 1.9, h: 1.5, side: c.v > 0.4, v: c.v }); },
    dispose() { if (S.car && YARD.set) YARD.set.setOff(S.car.item, true); if (YARD.live === live) YARD.live = null; },
  };
}
