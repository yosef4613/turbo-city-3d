// ספארי טורבו (r8-safari) — פארק חיות שנוסעים בו: כניסה, מסלול, אזור האריות עם שער כפול, תצפית, קיוסק ומרפאה.
// הפריסה — shared/safari.js · המבנים — site.js, site_build.js · החיות — herds.js, והדגמים — systems/animals/wild*.js.
// רחוק מהפארק: שום ציור ושום חישוב. החיות (הנתונים), המשימות, הרשימה והשמירה קיימות מהטעינה; הרשתות, הטקסטורות וההתנגשות נבנות
// כשמתקרבים, הרבה לפני שהפארק נראה (core/far_region.js).
import { BOUNDS, CLINIC, GATE, LION_GATES, NAMES, SAFARI, inLions, inSafari, loopAt, safL, safW } from '../../shared/safari.js';
import { createSite } from './site.js';
import { createHerds, KINDS } from './herds.js';
import { createPlay } from './play.js';
import { createPhotos } from './photo.js';
import { createRegion, stepMark } from '../../core/far_region.js';
import { warmSteps } from '../../core/interior_loader.js';
import { farShape } from '../animals/kit.js';
import { WILD } from '../animals/wild_table.js';

const VOICE = { elephant: 'elephant', lion: 'roar', rhino: 'grunt', hippo: 'grunt', camel: 'grunt', monkey: 'chatter', zebra: 'bray', pavo: 'pavo' }; let voiceAt = 0;
const PHOTO = {lion: [1.5, 2.5], elephant: [3.1, 4.8], giraffe: [5.1, 3.1], zebra: [1.9, 2.2], rhino: [1.8, 3.9], hippo: [1.6, 3.8], monkey: [0.7, 0.8], camel: [2.4, 3.3], ostrich: [2.4, 1.7], pavo: [1, 1.6], gazelle: [1.3, 1.1], ibex: [1.3, 1.1]}; // גובה ואורך של כל מין (מ')
const LIVE_R = 330, BUILD_R = 1500, SHOW_R = 700; // מ' מגבול הפארק. LIVE_R כולל דרך הכרמים, עד המקום של הזברה שברחה

export default function create() {
  let ctx = null, site = null, herds = null, play = null, photos = null, pending = null, region = null, on = false, tick = 0, dist = 1e9, simT = 0, idle = 0;
  const asked = []; // תמונות שביקשו לפני שהפארק נבנה: [מין, קנבס]
  const P = { x: 0, y: 0, z: 0, heading: 0, u: 0, v: 0, foot: true, vid: null, kmh: 0, speed: 0 };
  const A = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = A(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; };
  const heightAt = (x, z) => { const h = call('world', 'heightAt', x, z); return Number.isFinite(h) ? h : 0; };
  const night = () => ctx.clock.tod < 5.6 || ctx.clock.tod > 20.2;
  function readPose() {
    const pl = A('player'), p = pl && (pl.positionInto ? pl.positionInto(P) : pl.position()); if (!p) return false; if (p !== P) Object.assign(P, p);
    P.foot = pl.mode() === 'foot'; P.vid = P.foot ? null : pl.vehicle(); const q = safL(P.x, P.z); P.u = q[0]; P.v = q[1]; P.kmh = Math.abs(P.speed || 0) * 3.6;
    dist = Math.hypot(Math.max(BOUNDS.u0 - P.u, 0, P.u - BOUNDS.u1), Math.max(BOUNDS.v0 - P.v, 0, P.v - BOUNDS.v1)); return true;
  }
  function* build() {
    yield* herds.build(!!ctx.sync); yield* site.build();
    stepMark.at = 'statics'; const V = A('vehicles'); if (V && V.addStatic) { let n = 0; for (const s of site.statics) { V.addStatic(s.pts, s.h, s.id, s.base || 0); if (++n % 40 === 0) yield; } }
    stepMark.at = 'setWater'; yield* herds.waterSteps(site.y, heightAt(...safW(...CLINIC.bed)) + 0.86); yield;
    stepMark.at = 'upload'; if (!ctx.sync) { yield* warmSteps(ctx, site.group); yield* warmSteps(ctx, herds.group); site.release(); herds.fresh(); yield; } // בזמן משחק: רשת אחר רשת ורצועה אחר רצועה
  }
  function mount() {
    call('render', 'add', site.group); call('render', 'add', herds.group); site.show(); on = true; if (ctx.sync) { site.warmUp(); herds.warmUp(); }
    photos = createPhotos({ call, sync: ctx.sync, geoOf: (k) => herds.near[k].m.geometry, warn: (m) => ctx.warn(m) }); for (const [k, cv] of asked) photos.draw(k, cv); asked.length = 0;
  }
  const photo = (k, cv) => { if (photos) return photos.draw(k, cv); if (region && WILD[k]) { asked.push([k, cv]); region.want('photo'); } return false; };
  const gapAt = (x, z) => { const [u, v] = safL(x, z); return Math.hypot(Math.max(BOUNDS.u0 - u, 0, u - BOUNDS.u1), Math.max(BOUNDS.v0 - v, 0, v - BOUNDS.v1)); };
  // אזור האריות: שער כפול. הכנף הראשונה נפתחת כשמתקרבים, השנייה רק אחרי שהראשונה נסגרה
  const lock = { in: 0, out: 0 }; let held = false; // held — משימה מחזיקה את השערים פתוחים (m45: אין חשמל, ונחשון פותח ביד)
  function stepGates() {
    if (held) { for (const G of LION_GATES) for (const i of [0, 1]) site.setGate(`lion-${G.id}-${i}`, true); return; }
    for (const G of LION_GATES) {
      const a = `lion-${G.id}-0`, b = `lion-${G.id}-1`, qa = site.gate(a), qb = site.gate(b), s = -Math.sign(G.u[0] - G.u[1]), t = (P.u - G.u[0]) * s, w = !P.foot && Math.abs(P.v - G.v[0]) < 12, L = Math.abs(G.u[1] - G.u[0]); // t: 0 — הכנף הראשונה, L — השנייה
      let st = lock[G.id]; if (!w || t < -26 || t > L + 14) st = 0; else if (st === 0 && t > -20 && t < 3) st = 1; else if (st === 1 && t > 6.5 && t < L - 2) st = 2; else if (st === 2 && qa.open <= 0.01) st = 3; else if (st === 3 && t > L + 5) st = 4; else if (st === 4 && t < L + 1 && t > 0) st = 3;
      lock[G.id] = st; site.setGate(a, st === 1); site.setGate(b, st === 3);
      void qb;
    }
  }
  const api = {
    info: () => (ctx && readPose(), { ready: !!(site && site.ready), on, dist: Math.round(dist), inside: dist === 0, lions: inLions(P.u, P.v), night: ctx ? night() : false, herds: herds ? herds.info() : null, site: site ? site.info : null }),
    animals: () => (herds ? herds.snapshot() : []),
    near: (x, z, r) => (herds ? herds.list.filter((a) => !a.off && Math.hypot(a.x - x, a.z - z) < r).map(herds.pub) : []),
    site: () => site, herds: () => herds, /** משימה (m45): השערים פתוחים, ובלי המדריך, הצילום והקופה */ holdGates: (on) => { if (!!on === held) return; held = !!on; if (held && play) play.leave(); }, names: () => NAMES, gate: () => { const [x, z] = safW(GATE.u, GATE.v); return { x, z }; },
    loop: () => loopAt(P.u, P.v), ready: () => on,
    status: () => (play ? { ...play.save(), n: play.count(), total: KINDS.length, owned: play.owned(), feeding: play.feeding() ? play.feeding().st : null, tour: play.tour() ? [...play.tour().seen] : null, jeep: play.jeep(), ticket: play.ticket(), vet: play.vet.state() } : null),
    list: () => (play ? play.list() : []), play: () => play,
    // לאלבום של מצלמת הטלפון (r8-goals): מי שמצויר עכשיו, ועותק של הדגם לצללית
    photoList: (x, z, r = 200) => (herds && herds.group.visible ? herds.list.filter((a) => !a.off && !a.patient && Math.hypot(a.x - x, a.z - z) < r).map((a) => ({ kind: a.kind, x: a.x, y: a.y, z: a.z, h: PHOTO[a.kind][0] * a.k * (a.B > 0.5 && a.T.B === 'rest' ? 0.62 : 1), w: PHOTO[a.kind][1] * a.k })) : []),
    /** צולם במצלמת הטלפון: נכנס לרשימת הספארי כמו צילום ב-F */
    shot: (kind, stars) => { if (!play || !WILD[kind]) return false; play.onShot(kind, stars, 'phone'); return true; },
    // התמונה של המין, לכרטיס (קנבס): הדגם עצמו. false — עוד לא צולמה; היא תגיע אל הקנבס כשתהיה
    picture: photo,
    photoShape: (kind) => (WILD[kind] ? farShape(WILD[kind].make) : null),
  };
  return {
    id: 'safari', needs: ['world', 'economy'],
    async init(c) {
      ctx = c; if (ctx.params && ctx.params.get('safari') === '0') return;
      herds = createHerds({ keep: (g) => call('render', 'keepGeometry', g), H: heightAt, quality: () => call('render', 'quality') || 'low', sound: (kind, a, d) => { const id = VOICE[kind]; if (!id || performance.now() - voiceAt < 2600) return; voiceAt = performance.now(); try { call('audio', 'play', id, { x: a.x, z: a.z, volume: kind === 'lion' || kind === 'elephant' ? 0.75 : 0.45 }); } catch { /* */ } void d; } }); herds.data();
      site = createSite(ctx); play = createPlay({ ctx, call, herds, site, P, night, photo }); if (pending) { play.load(pending); pending = null; }
      region = createRegion(ctx, { id: 'safari', gap: gapAt, near: BUILD_R, show: SHOW_R, awake: [LIVE_R, LIVE_R + 30], build, done: mount, poll: () => play.vet.register(), wake: (w) => { if (!w) play.leave(); } });
      try { await region.init(); } catch (e) { ctx.warn('ספארי: האתר — ' + (e && e.message)); }
    },
    update(dt) {
      if (!region || !region.awake || !on) return; tick++; if (!readPose()) return;
      if (tick % 2 === 0) herds.step(dt * 2, P, night());
      if (dist < 30) { stepGates(); } site.stepGates(dt); if (!held) play.step(dt, dist); if (held) { site.setGate('ticket', true); site.setGate('exit', true); }
    },
    frame(alpha, real) { if (!on) return; if (region.gap < SHOW_R + 60) idle = 0; else if (++idle > 8) return; const cam = call('render', 'camera'), dt = Math.min(0.1, real || 0.016); if (!cam) return; site.frame(dt, cam); play.frame(dt); herds.frame((simT += dt), dt, cam, site.extra() + play.vet.extra()); },
    save: () => (play ? play.save() : pending || {}), load(s) { if (play) play.load(s); else pending = s; }, snapshot: () => api.info(),
    dispose() { if (region) region.dispose(); if (site && site.dispose) { const V = A('vehicles'); if (on && V && V.removeStatic) for (const s of site.statics) V.removeStatic(s.id); site.dispose(); } if (herds) herds.dispose(); },
    api,
  };
}
export { KINDS, SAFARI, inSafari };
