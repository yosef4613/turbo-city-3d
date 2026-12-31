// בסיס הגבעה (r9-base) — הליבה: בנייה לפי מרחק, הכלים החונים, השער, האנשים והפעילויות (play.js). רחוק מהבסיס: בדיקת מרחק אחת בחצי שנייה.
import { BASE, GATE, PARK, RANGE, RUNWAY, HELI, inBase } from '../../shared/airbase.js';
import { createRegion, stepMark } from '../../core/far_region.js';
import { warmSteps } from '../../core/interior_loader.js';
import { createSite } from './site.js';
import { createPeople, GUARD, CHIEF, TANKER, PILOT1, RANGER, COOK } from './people.js';
import { GATES } from './course.js';
import { createPlay } from './play.js';

const BUILD_R = 1000, SHOW_R = 650, LIVE_R = 380, CARS_R = 330, E90 = Math.PI / 2;
// הכלים: [מפתח, סוג, אפשרויות]. מה שהשחקן לקח ועזב רחוק חוזר למקומו כשהוא מתרחק
const FLEET = [
  ['jet', 'plane_strike', { num: '07' }], ['jet2', 'plane_strike', { num: '12', canopy: 0, color: '#64665f' }], ['jet3', 'plane_strike', { num: '15', canopy: 1 }], ['jet4', 'plane_strike', { num: '21', canopy: 0, color: '#4d5863' }], ['tank', 'army_tank', {}], ['tank2', 'army_tank', {}], ['tank3', 'army_tank', {}],
  ['apc', 'army_apc', {}], ['truck', 'army_truck', {}], ['jeep', 'army_jeep', {}], ['heli', 'heli_army', {}],
];
const SPOT = { ...PARK, tank2: { x: 1080.3, z: 140, h: Math.PI }, tank3: { x: 1098.6, z: 140, h: Math.PI } };

export default function create() {
  let ctx = null, site = null, people = null, play = null, region = null, on = false, pending = null, tick = 0, dist = 1e9, t = 0, idle = 0, pads = false;
  const P = { x: 0, y: 0, z: 0, heading: 0, foot: true, vid: null, type: null, speed: 0 }, cars = {};
  const A = (id) => { try { return ctx.api(id); } catch { return null; } }, call = (id, fn, ...a) => { const s = A(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; };
  const H = (x, z) => { const h = call('world', 'heightAt', x, z); return Number.isFinite(h) ? h : 0; };
  const gapAt = (x, z) => Math.min(Math.hypot(Math.max(BASE.x0 - x, 0, x - BASE.x1), Math.max(BASE.z0 - z, 0, z - BASE.z1)), Math.hypot(Math.max(BASE.x0 - x, 0, x - 2112), Math.max(BASE.z0 - z, 0, z - 2)));
  function pose() { const pl = A('player'), p = pl && (pl.positionInto ? pl.positionInto(P) : pl.position()); if (!p) return false; if (p !== P) Object.assign(P, p); P.foot = pl.mode() === 'foot'; P.vid = P.foot ? null : pl.vehicle(); const v = P.vid && call('vehicles', 'get', P.vid); P.type = v ? v.type : null; dist = gapAt(P.x, P.z); return true; }
  function* build() { yield* site.build(); stepMark.at = 'statics'; const V = A('vehicles'); let n = 0; if (V && V.addStatic) for (const s of site.statics) { V.addStatic(s.pts, s.h, s.id, s.base || 0); if (++n % 40 === 0) yield; } people = createPeople(H); yield; stepMark.at = 'upload'; if (!ctx.sync) { yield* warmSteps(ctx, site.group); site.release(); yield; } }
  function mount() { call('render', 'add', site.group); call('render', 'add', people.group); site.show(); on = true; if (ctx.sync) site.warmUp(); play.mount(); }
  // מנחתים: המסלול משני הצדדים, הרחבה והמסוק — ל"הקרוב", לחזרה אחרי תקלה ולעזרת הנחיתה
  function addPads() {
    const a = A('vehicles') && A('vehicles').air; if (pads || !a || !a.registerPad) return; pads = true; const R = RUNWAY, y = BASE.y;
    a.registerPad({ id: 'hill_09', name: 'בסיס הגבעה — מזרחה', kind: 'runway', x: R.x0 + 70, z: R.z, y, r: R.w / 2, heading: E90, len: R.len }); a.registerPad({ id: 'hill_27', name: 'בסיס הגבעה — מערבה', kind: 'runway', x: R.x1 - 70, z: R.z, y, r: R.w / 2, heading: -E90, len: R.len });
    a.registerPad({ id: 'hill_apron', name: 'רחבת בסיס הגבעה', kind: 'plane', x: PARK.jet.x, z: PARK.jet.z, y, r: 9, heading: 0 }); a.registerPad({ id: 'hill_heli', name: 'מנחת בסיס הגבעה', kind: 'heli', x: HELI.x, z: HELI.z, y, r: 9, heading: 0 });
  }
  let carAt = 0, prep = null;
  function fleet() { // אחד בכל פעם, כדי שלא יהיה צעד ארוך
    const V = A('vehicles'); if (!V) return; const far = dist > CARS_R + 60;
    for (const [k, type, o] of FLEET) {
      const v = cars[k] && V.get(cars[k]), s = SPOT[k]; if (cars[k] && !v) cars[k] = null; const air = !!V.air.spec(type);
      if (v) { if (v.driver === 'none' && far && Math.hypot(v.x - P.x, v.z - P.z) > CARS_R) { V.despawn(cars[k]); cars[k] = null; } continue; }
      if (dist > CARS_R || (P.x - s.x) ** 2 + (P.z - s.z) ** 2 > 420 ** 2) continue; if (!V.spec(type)) continue;
      if (air && !V.air.ready([type])) { if (!prep) prep = V.air.prepare([type]).then(() => { prep = null; }, () => { prep = null; }); continue; }
      cars[k] = air ? V.air.spawn(type, { x: s.x, z: s.z, heading: s.h }, { color: o.color, num: o.num, canopy: o.canopy }) : V.spawn(type, { x: s.x, z: s.z, heading: s.h }, { driver: 'none' }); return;
    }
  }
  const api = {
    info: () => (ctx && pose(), { on, dist: Math.round(dist), inside: ctx ? inBase(P.x, P.z) : false, cars: { ...cars }, site: site ? site.info : null }), ready: () => on, site: () => site, play: () => play, status: () => (play ? play.status() : null), canFire: () => (play ? play.canFire() : false), pilot: () => (play ? play.status().ok : false), car: (k) => cars[k] || null, people: () => people,
    person: (k) => { const a = people && people.at({ GUARD, CHIEF, TANKER, PILOT1, RANGER, COOK }[k]); return a ? { x: a.x, z: a.z } : null; }, rangeInfo: () => ({ ...RANGE, targets: play.range.targets() }), gates: () => GATES, flyover: () => play.flight.startShow(), flyoverAt: () => play.flight.flyoverAt(), flightRings: () => play.flight.rings(), mates: () => play.flight.mates(),
  };
  return {
    id: 'airbase', needs: ['world', 'economy'],
    async init(c) {
      ctx = c; if (ctx.params && ctx.params.get('airbase') === '0') return; site = createSite(ctx); play = createPlay({ ctx, call, A, P, H, api, people: () => people, cars, spot: SPOT, dist: () => dist }); if (pending) { play.load(pending); pending = null; }
      region = createRegion(ctx, { id: 'airbase', gap: gapAt, near: BUILD_R, show: SHOW_R, awake: [LIVE_R, LIVE_R + 40], build, done: mount, poll: () => { addPads(); if (cars.tank || cars.jet) { pose(); if (dist > CARS_R) fleet(); } }, wake: (w) => { if (!w) play.leave(); } });
      try { await region.init(); } catch (e) { ctx.warn('בסיס הגבעה: ' + (e && (e.stack || e.message))); }
    },
    update(dt) {
      if (!region || !on || !(region.awake || play.busy())) return; tick++; if (!pose()) return;
      if (tick % 12 === 0) fleet(); const g = Math.hypot(P.x - (GATE.x - 4), P.z - GATE.z); if (tick % 6 === 0) site.openGate(g < 15); site.stepGate(dt); if (region.awake && people && tick % 2 === 0) people.step(dt * 2, ctx.clock.tod, P.foot ? P : null); play.step(dt, dist); void carAt;
    },
    frame(alpha, real) { if (!on) return; if (region.gap < 1100) idle = 0; else if (++idle > 8) return; const cam = call('render', 'camera'), dt = Math.min(0.1, real || 0.016); if (!cam) return; t += dt; site.frame(dt, cam); const nr = region.awake; if (people.group.visible !== nr) people.group.visible = nr; if (nr) people.frame(call('render', 'isNight') ? 1 : 0, t, cam.position); play.frame(dt, cam, t); },
    save: () => (play ? play.save() : pending || {}), load(s) { if (play) play.load(s); else pending = s; }, snapshot: () => ({ on, dist: Math.round(dist), ...(play ? play.status() : {}) }),
    dispose() { if (region) region.dispose(); if (site) { const V = A('vehicles'); if (on && V && V.removeStatic) for (const s of site.statics) V.removeStatic(s.id); site.dispose(); } if (people) people.dispose(); if (play) play.dispose(); }, api,
  };
}
