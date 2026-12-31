// החיים ברחוב — ההרכבה: השחקנים (cast), הכבישים (roads), האירועים (events + scenes) ואנשי הרחוב הקבועים (street).
import { createCast } from './cast.js';
import { createRoads } from './roads.js';
import { createEvents } from './events.js';
import { createStreet } from './street.js';
import { SCENES } from './scenes.js';
import { propMaterial } from './things.js';
import { createRoadside } from './road.js';

export const ROAD_API = ['road', 'roadStart', 'roadEnd', 'roadPrep', 'roadList', 'roadRoute', 'roadMem', 'roadReset'];
export function createLife(ctx) {
  const call = (id, fn, ...a) => { try { const A = ctx.api(id), f = A && A[fn]; return typeof f === 'function' ? f(...a) : undefined; } catch { return undefined; } };
  const mine = { x: 0, z: 0, heading: 0, speed: 0 };
  const stat = { points: 0, helped: 0, by: {}, last: null, ms: 0 };
  let cast = null, ev = null, on = true, folk = null, street = null, tick = 0, quiet = false, road = null;
  async function init() {
    if (ctx.status('city') !== 'ok' || ctx.status('peds') !== 'ok' || ctx.status('render') !== 'ok') return false;
    const roads = createRoads(ctx); if (!roads.init()) return false;
    let lines = {}; try { lines = (await ctx.data.json('life/lines.json')).lines; } catch { ctx.warn('אירועי הרחוב: אין שורות'); }
    propMaterial(); // הקנבס של החפצים מצויר עכשיו, ולא באמצע נסיעה
    cast = createCast(ctx, 'life-events');
    ev = createEvents({ ctx, call, cast, roads, scenes: SCENES, lines, stat });
    folk = createCast(ctx, 'life-street'); street = createStreet({ ctx, call, cast: folk, solid: ev.solid }); street.init();
    if (ctx.params.get('road') !== '0') { // הפתעות הדרך (r8-road)
      let rl = {}; try { rl = (await ctx.data.json('life/road.json')).lines; } catch { ctx.warn('הפתעות הדרך: אין שורות'); }
      const r = createRoadside({ ctx, call, lines: rl, info: () => ev.info() }); try { if (await r.init()) { road = r; ctx.on('story:road', () => r.storyShow()); } } catch (e) { ctx.warn('הפתעות הדרך לא עלו: ' + ((e && e.stack) || e)); }
    }
    return true;
  }
  const api = {
    info: () => ev.info(), startEvent: (id, near) => on && ev.start(id, near), endEvent: () => { ev.end('test'); return true; },
    scenes: () => SCENES.map((s) => ({ id: s.id, name: s.name })), stats: () => ({ points: stat.points, helped: stat.helped, by: { ...stat.by }, last: stat.last }),
    people: () => cast.list.length, setGap: (g) => { ev.setGap(g); return true; }, setEnabled: (v) => { on = !!v; if (!on) ev.end('off'); return on; }, groups: () => street.groups(), actors: () => folk.list.map((a) => ({ x: a.x, z: a.z, pose: a.pose })), site: (k, i) => street.find(k, i), street: () => ({ ...street.st, sites: street.sites(), people: folk.list.length }),
  };
  for (const k of ROAD_API) api[k] = (...a) => (road ? road.api[k](...a) : null);
  return {
    init, api,
    update(dt) { if (!on) return; const t0 = performance.now(); 
      if (++tick % 15 === 1) quiet = ev.away();
      const vid = call('player', 'vehicle'), v = vid ? ctx.api('vehicles').getInto(vid, mine) || mine : null; cast.setCar(v); folk.setCar(v);
      if (road) { road.update(dt); if (road.active() && ev.info().gap < 30) ev.setGap(30); }
      ev.update(dt); street.update(dt, quiet); cast.step(dt); folk.step(dt); stat.ms = stat.ms * 0.95 + (performance.now() - t0) * 0.05; },
    frame() { if (on) { ev.frame(); if (road) road.frame(); } },
    save: () => ({ points: stat.points, helped: stat.helped, by: stat.by, ev: ev.save(), road: road ? road.save() : undefined }),
    load(s) { s = s || {}; stat.points = Number(s.points) || 0; stat.helped = Number(s.helped) || 0; stat.by = s.by && typeof s.by === 'object' ? { ...s.by } : {}; ev.load(s.ev); if (road) road.load(s.road); },
    snapshot: () => ({ ready: true, ...ev.info(), points: stat.points, helped: stat.helped, people: cast.list.length, folk: folk.list.length, ms: +stat.ms.toFixed(3) }),
    dispose() { if (road) road.dispose(); street.clear(); folk.dispose(); ev.dispose(); cast.dispose(); },
  };
}
