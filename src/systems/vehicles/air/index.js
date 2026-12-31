// כלי טיס לשחקן (r5-fly, מכונה 74): מסוק ומטוס קל. חלק ממערכת vehicles: כלי טיס הוא "רכב" רגיל עם kind: 'air' — אותו vid,
// אותו player.enter / exit, אותו vehicles.get / state / setColor / saveState — והפיזיקה, הציור, המצלמה והמד כאן.
//
// ---- החוזה: ctx.api('vehicles').air ----
// types() → ['heli_light', 'plane_light'] · spec(type) → {id, name, air: 'heli'|'plane', len, w, h, reach, vmax, seats, rent, lic, colors}
// is(vid | type) → bool
// pads() → [{id, name, kind: 'heli'|'plane'|'runway'|'sea', x, y, z, r, heading, high}] · pad(id) → הרשומה או null (למשל home לפני רמה 7)
// nearestPad(x, z, 'heli'|'plane') · padAt(x, z, y) · registerPad({id, name, kind, x, z, y?, r?, heading?}) · removePad(id)
// occupant(padId) → vid שעומד על המנחת או null · clearPad(padId) → מפנה כלי טיס בלי טייס
// spawn(type, padId | {x, z, y?, heading, alt?}, {color?, driver?}) → vid | null (null — המנחת לא קיים או תפוס)
// enter(vid) → true | 'סיבה' · exit() → {ok, why?, pad?} · canExit(vid) → {ok, why} — רק על קרקע מוצקה ובעצירה
// current() → vid של כלי הטיס שהשחקן מטיס, או null
// state(vid) → {vid, type, air, x, y, z, heading, alt (מעל הים), agl (מעל המשטח), kmh, vs, spool, thr, ground, pad, water, damage, warn, mode, from}
// mode() → 'easy' | 'real' · setMode(m) — נשמר בהגדרות (flightMode)
// setLook(vid, {color, accent, logo}) · look(vid) · prepare(types) → Promise (הדגמים נבנים ב-Worker) · ready(types) — r5-air-shop
// setGate(fn) — fn({vid, type}) → true | 'סיבה': הרישיון / הבעלות של מכונה 75 (ברירת מחדל: מותר). נבדק ב-E ובכל enter
// מטוס ים (r9-planes, amph בסוג; water.js): afloat(vid) — עומד או שט על המים · state: amph, gear (1 הגלגלים בחוץ) · canExit — רק כשיש חוף או מזח עד ~6 מ'
// recover(vid, padId?) → {x, z, heading, pad}: מתוקן ומוצב במנחת (המנחת שממנו יצא, או הקרוב)
// setClub(on) — מסוק ומטוס של מועדון הטיסה מחכים בשדה (ברירת מחדל: כן; 75 יכולה לכבות)
// אירועים: 'air:enter' {vid, type} · 'air:exit' {vid, type, pad} · 'air:takeoff' {vid, type, pad} · 'air:land' {vid, type, pad, vs, hard} ·
//   'air:crash' {vid, type} · 'air:recovered' {vid, type, pad} · 'air:mode' {mode} · 'air:gate' {vid, type, why} · 'air:pad' {pad, free}
import * as THREE from 'three';
import { AIR } from './types.js';
import { mkInfo } from '../specs.js';
import { createPads } from './pads.js';
import { feelOf } from './feel.js';
import { createFlight, newState } from './fly.js';
import { buildAircraft, SEATS } from './models.js';
import { createParked } from './parked.js';
import { flightView, setFlightView } from '../../../shared/flight_view.js';
import { prepareShop, shopReady } from './models_shop.js'; // r5-air-shop
import { createAirHud } from './hud.js';
import { createShadow } from './shadow.js';
import { createActor } from './actor.js'; // r9-planes
import { floatY, blocked, shoreSpot, bob } from './water.js'; // r9-planes: מטוס ים

const KMH = 3.6;
const r2 = (x) => Math.round(x * 100) / 100;

/** host: { ctx, list (Map), VL, spawn, despawn, damage(v, amt), emitHit(v, dv, x, z), wake(v), root } */
export function createAir(host) {
  // ctx מגיע רק ב-init של vehicles — ניגשים אליו דרך המארח
  const ctx = { api: (id) => host.ctx.api(id), emit: (t, p) => host.ctx.emit(t, p), warn: (m) => host.ctx.warn(m), get settings() { return host.ctx.settings; } };
  const api0 = (id) => { try { return ctx.api(id); } catch { return null; } };
  const pads = createPads(ctx);
  let gate = null, club = true, clubT = 0, clubIds = {};
  const W = () => ctx.api('world'), C = () => ctx.api('city');
  const _o = { x: 0, y: 0, z: 0 }, DOWN = { x: 0, y: -1, z: 0 };

  // המשטח שמתחת לנקודה (לא גבוה מ-y): קרקע, כביש/גשר/רציף, גג של בניין, מנחת גבוה, או מים
  function floor(x, z, y, out, v) { // v — רק מטוס ים (amph) מקבל כאן יחס אחר: הוא צף
    const w = W();
    let h = w.heightAt(x, z), kind = 'ground', water = false;
    if (!Number.isFinite(h)) h = 0;
    const fl = v && v.info.amph ? floatY(w, v, x, z) : null;
    if (fl != null) { if (h < fl) { h = fl; water = true; kind = 'water'; } } else if (w.isWater(x, z)) { const l = w.waterLevel() || 0; if (h < l - 0.05) { h = l; water = true; kind = 'water'; } }
    const g = w.raycastGround(x, z);
    if (Number.isFinite(g) && g > h && g <= y) { h = g; water = false; kind = 'deck'; }
    if (y - h > 3) {
      _o.x = x; _o.z = z; _o.y = Math.min(y, h + 620);
      const c = C(), hit = c.raycast ? c.raycast(_o, DOWN, _o.y - h) : null;
      if (hit && hit.point.y > h + 0.3) { h = hit.point.y; water = false; kind = 'roof'; }
      const p = pads.at(x, z, null, 1.2);
      if (p && p.high && p.y <= y && p.y > h - 1) { h = p.y; water = false; kind = 'pad'; }
    }
    { const p = pads.at(x, z, null, 0); if (p && !p.high && p.y > h && p.y <= y + 0.5 && p.y - h < 4) { h = p.y; water = false; kind = 'ground'; } } // המנחת בבית מוגבה מהקרקע (r5-air-shop)
    out.y = h; out.kind = kind; out.water = water;
    return out;
  }
  const flight = createFlight({
    floor,
    ray: (o, d, far) => { const c = C(); const h = c.raycast ? c.raycast(o, d, far) : null; return h; },
    padAt: (x, z, y) => pads.at(x, z, y, 3), runway: (x, z, m) => pads.runwayAt(x, z, m),
    mode, size: 4000, wall: (v, dir) => blocked(W(), v, dir),
    hit(v, dv, x, z) { host.emitHit(v, dv, x, z); if (dv > 3) hurt(v, Math.pow(dv - 3, 1.15) * 0.0072); },
    touch(v, vs, side, F) {
      const A = v.A, sea = v.info.amph && F && F.water, p = (sea ? pads.seaAt(v.p.x, v.p.z) : pads.at(v.p.x, v.p.z, v.p.y)) || pads.runwayAt(v.p.x, v.p.z, 4), easy = mode() === 'easy';
      if (sea) { const S = api0('audio'); if (S && S.play) S.play('splash', { x: v.p.x, y: v.p.y, z: v.p.z, volume: Math.min(1, 0.45 - vs * 0.12) }); v.splashT = 0.7; }
      const hard = vs < (v.info.air === 'plane' ? -4.2 : -3.4) || side > 7;
      A.padId = p ? p.id : null;
      if (hard && !easy) hurt(v, Math.min(0.9, (-vs - 3) * 0.07 + Math.max(0, side - 6) * 0.03));
      if (v.driver === 'player' && !v.destroyed && A.airT > 12) host.ctx.settings.set('flights', (host.ctx.settings.get('flights') || 0) + 1);
      if (v.driver === 'player' && !v.destroyed) { v.A.hardLand = !!hard; ctx.emit('air:land', { vid: v.id, type: v.type, pad: A.padId, vs: r2(vs), hard: !!hard }); }
      if (p && v.driver === 'player') A.from = p.id;
    },
    takeoff(v) {
      const A = v.A;
      if (v.driver === 'player') ctx.emit('air:takeoff', { vid: v.id, type: v.type, pad: A.padId });
      A.padId = null;
    },
  });
  function hurt(v, amt) {
    if (!(amt > 0) || v.destroyed) return;
    host.damage(v, amt);
    if (v.destroyed) { ctx.emit('air:crash', { vid: v.id, type: v.type }); v.A.deadT = 0; }
  }

  function mode() { return ctx.settings && ctx.settings.get('flightMode') === 'real' ? 'real' : 'easy'; }
  function setMode(m) { const k = m === 'real' ? 'real' : 'easy'; if (k !== mode()) { ctx.settings.set('flightMode', k); ctx.emit('air:mode', { mode: k }); } return k; }

  // ---------- הרשומה ברכבים ----------
  const isAir = (v) => !!v && v.info.kind === 'air';
  const recOf = (id) => { const v = host.list.get(id); return isAir(v) ? v : null; };
  // הפרמטרים שהחלקים המשותפים של vehicles קוראים (טלמטריה, זוגות, גרירה)
  function derive(info) {
    const m = info.mass;
    return { feel: feelOf(info), m, P: info.power * 1000, vmax: info.vmax, comY: 0, comZ: 0, comp0: 0, susp: 0, nitroCap: 1, redline: 2700, idle: 800, boat: false, air: true, big: false, I: [m * 4, m * 4, m * 2], invI: [1 / (m * 4), 1 / (m * 4), 1 / (m * 2)], mu: 1, wbG: 1, ratios: [1], N: 1 };
  }
  function init(v, pose) {
    v.p = new THREE.Vector3(); v.q = new THREE.Quaternion(); v.vel = new THREE.Vector3(); v.w = new THREE.Vector3(); v.prevP = new THREE.Vector3(); v.prevQ = new THREE.Quaternion();
    v.wheels = []; v.steer = 0; v.gear = 1; v.rpm = 0; v.shift = 0; v.dir = 1; v.revHold = 0; v.nitro = 0; v.nitroOn = false; v.air = false; v.airT = 0; v.airGap = 0; v.slip = 0; v.beta = 0; v.load = 0;
    v.onGround = true; v.flipT = 0; v.inWater = false; v.waterT = 0;
    v.A = newState(v.info);
    v.A.spool = 0;
    flight.place(v, pose);
    const p = pads.at(v.p.x, v.p.z, v.p.y);
    v.A.padId = p ? p.id : null; v.A.from = p ? p.id : null;
  }
  const parked = createParked(); // חונה ורחוק: רשת אחת (r5-air-shop)
  const lookKey = (v) => [v.color, v.look && v.look.accent, v.look && v.look.logo, v.look && v.look.num, v.look && v.look.canopy].join('|');
  function makeVisual(v) {
    const m = buildAircraft(v.info, { ...v.look, color: v.color });
    m.group.name = 'vehicle-' + v.id;
    host.root.add(m.group);
    v.vis = { grp: m.group, paint: m.paint, model: m, burnt: false, air: true };
  }
  function disposeVisual(v) { if (!v.vis) return; parked.drop(v.vis); host.root.remove(v.vis.grp); v.vis.model.dispose(); v.vis = null; }

  // ---------- צעד ----------
  function stepOne(v, dt) {
    const A = v.A; gearOf(v);
    if (A.home) { homeStep(v, dt); return; }
    // תקלה בטיסה לא מפילה את כל מערכת הרכבים לגיבוי
    try { flight.update(v, dt); } catch (e) { if (errs++ < 3) { ctx.warn('טיסה: ' + (e && (e.stack || e.message))); if (host.ctx.test) console.error('טיסה', e); } v.vel.set(0, 0, 0); return; }
    v.rpm = Math.round(A.spool * (v.info.air === 'heli' ? 2500 : 900 + 1700 * A.thr)); v.load = A.load; v.throttle = A.thr;
    // מים (מצב אמיתי) או התרסקות: רגע לראות מה קרה, ואז בחזרה למנחת — השחקן אף פעם לא נתקע
    if (v.driver === 'player' && ((A.wetT > 1.5) || (v.destroyed && (A.ground ? A.deadT > 2.4 && A.airT === 0 : A.deadT > 8)))) recover(v.id);
  }
  let errs = 0;
  // r9-sky: הטייס קפץ במצנח — הכלי טס לבד בחזרה למנחת. מטפס, פונה וטס; כשהוא רחוק מהעין (או מעל המנחת) הוא כבר עומד שם
  function goHome(vid) {
    const v = recOf(vid); if (!v) return null;
    const kind = v.info.air; let p = v.A.from && pads.get(v.A.from); if (p && ((kind === 'heli') !== (p.kind === 'heli') || (occupant(p.id) && occupant(p.id) !== vid))) p = null;
    if (!p) { let bd = Infinity; for (const q of pads.all()) { if ((kind === 'heli') !== (q.kind === 'heli') || /^hill_/.test(q.id) !== (AIR[v.type].lic === 'BASE')) continue; const oc = occupant(q.id); if (oc && oc !== vid) continue; const d = Math.hypot(q.x - v.p.x, q.z - v.p.z); if (d < bd) { bd = d; p = q; } } }
    if (!p) return null;
    v.A.home = { id: p.id, x: p.x, y: p.y, z: p.z, h: p.heading, t: 0 }; v.A.ground = false; host.wake(v);
    return { id: p.id, name: p.name, x: p.x, y: p.y, z: p.z, h: p.heading };
  }
  function homeStep(v, dt) {
    const A = v.A, H = A.home, P = api0('player'), q = P && P.positionInto ? P.positionInto(_ph) : null;
    if (v.driver === 'player') { A.home = null; return; }
    H.t += dt; const dx = H.x - v.p.x, dz = H.z - v.p.z, d = Math.hypot(dx, dz), far = !q || Math.hypot(q.x - v.p.x, q.z - v.p.z) > 420;
    if (d < 30 || (far && H.t > 3) || H.t > 40) { A.home = null; recover(v.id, H.id); A.spool = 0; return; }
    const heli = v.info.air === 'heli', turn = Math.atan2(Math.sin(Math.atan2(dx, -dz) - A.yaw), Math.cos(Math.atan2(dx, -dz) - A.yaw)), r = Math.max(-0.7, Math.min(0.7, turn)); A.spool = 1;
    A.yaw += r * dt; const sp = Math.min(v.ph.vmax * 0.8, Math.max(A.vf, heli ? 0 : v.ph.feel.vStall + 12) + 7 * dt); A.vf = sp; A.vs = Math.min(7, v.p.y < 560 ? 7 : 0);
    v.vel.set(Math.sin(A.yaw) * sp, A.vs, -Math.cos(A.yaw) * sp); v.p.addScaledVector(v.vel, dt); A.roll += (-r * 0.5 - A.roll) * Math.min(1, dt * 2); A.pitch += ((heli ? -0.16 : 0.12) - A.pitch) * Math.min(1, dt * 2); A.agl = 200; A.thr = 0.8; A.load = 0.7; v.speed = sp; v.air = true; v.onGround = false; flight.orient(v);
  }
  const _ph = {};
  const _pp = {};
  function update(dt) {
    // מצב הגובה לשאר המערכות (shared/flight_view.js)
    const fv = recOf(current());
    if (fv) { const h = W().heightAt(fv.p.x, fv.p.z); setFlightView(fv, W().isWater(fv.p.x, fv.p.z) ? Math.max(h, W().waterLevel() || 0) : h); } else if (flightView.on && !flightView.sky) setFlightView(null);
    // F על הקרקע — מצב קל / אמיתי
    const inp = host.ctx.input, me = inp && inp.pressed('action') ? recOf(current()) : null;
    const ui0 = me && api0('ui'); // r8-free: בזמן שמישהו מדבר F הוא "המשפט הבא". קודם הוא גם העביר את השחקן החדש למצב אמיתי
    if (me && me.A.ground && api0('player').controlEnabled() && !(ui0 && ui0.subtitleOn && ui0.subtitleOn())) {
      inp.consume('action');
      const m = setMode(mode() === 'real' ? 'easy' : 'real'), U = api0('ui');
      if (U && U.toast) U.toast(m === 'real' ? 'מצב אמיתי — תנע, הזדקרות ונחיתה קשה' : 'מצב קל — הייצוב והנחיתה הרכה פועלים', { kind: 'info', ms: 3200 });
    }
    // מועדון הטיסה: מסוק ומטוס מחכים בשדה התעופה כשהשחקן מתקרב
    if (club && (clubT -= dt) <= 0) {
      clubT = 1.1;
      const P = api0('player'), p = P && P.positionInto ? P.positionInto(_pp) : null;
      if (p) for (const [type, id] of [['heli_light', 'airport_heli'], ['plane_light', 'airport_ga']]) {
        const q = pads.get(id); if (!q) continue;
        const d = Math.hypot(q.x - p.x, q.z - p.z), vid = clubIds[id], v = vid && host.list.get(vid);
        if (d < 520 && !v && !occupant(id)) clubIds[id] = spawn(type, id, { club: true });
        else if (v && d > 700 && v.driver === 'none' && Math.hypot(v.p.x - p.x, v.p.z - p.z) > 700) { host.despawn(vid); clubIds[id] = null; }
      }
    }
  }

  // ---------- api ----------
  function occupant(padId) {
    const p = pads.get(padId); if (!p) return null;
    for (const v of host.VL) if (isAir(v) && Math.hypot(v.p.x - p.x, v.p.z - p.z) < p.r && Math.abs(v.p.y - p.y) < 4) return v.id;
    return null;
  }
  function poseOf(where) {
    if (typeof where !== 'string') return where && Number.isFinite(where.x) && Number.isFinite(where.z) ? where : null;
    const p = pads.get(where); return p ? { x: p.x, z: p.z, y: p.y, heading: p.heading } : null;
  }
  function spawn(type, where, opts = {}) {
    if (!AIR[type]) return null;
    const pose = poseOf(where); if (!pose) return null;
    if (typeof where === 'string' && occupant(where)) return null;
    const id = host.spawn(type, pose, opts);
    if (id && (opts.accent || opts.logo || opts.num || opts.canopy != null)) setLook(id, { accent: opts.accent, logo: opts.logo, num: opts.num, canopy: opts.canopy });
    return id;
  }
  /** המראה של כלי (r5-air-shop): {color, accent, logo: 'turbo' | 'air' | 'none'} */
  function setLook(vid, look) {
    const v = recOf(vid); if (!v) return false; const n = { ...v.look }; for (const k of ['accent', 'logo', 'num', 'canopy']) if (look[k] != null) n[k] = look[k]; v.look = n; if (look.color != null) v.color = look.color;
    const m = v.vis && v.vis.model; if (m) { parked.drop(v.vis); if (m.setLook) m.setLook({ ...n, color: v.color }); else if (m.paint) m.paint.color.set(v.color); } return true;
  }
  function current() { const P = api0('player'), id = P && P.vehicle ? P.vehicle() : null; return id && recOf(id) ? id : null; }
  function canEnter(vid, quiet) { // quiet — רק לשאול (שורת המקשים), בלי האירוע
    const v = recOf(vid); if (!v) return { ok: false, why: '' };
    if (v.destroyed) return { ok: false, why: 'כלי הטיס פגוע — מחזירים אותו למנחת' };
    if (gate) { let r = true; try { r = gate({ vid, type: v.type }); } catch (e) { ctx.warn('air gate: ' + (e && e.message)); } if (r !== true && r != null) { if (!quiet) ctx.emit('air:gate', { vid, type: v.type, why: String(r) }); return { ok: false, why: String(r) }; } }
    return { ok: true };
  }
  function enter(vid) { const r = canEnter(vid); if (!r.ok) return r.why || false; return !!api0('player').enter(vid); }
  function canExit(vid) {
    const v = recOf(vid); if (!v) return { ok: true };
    const A = v.A;
    if (!A.ground) return { ok: false, why: v.info.air === 'heli' ? 'קודם נוחתים — רווח יורד' : 'קודם נוחתים — רווח יורד, S מאט' };
    if (Math.abs(v.speed) > 2.5) return { ok: false, why: 'קודם עוצרים — S' };
    if (A.water && v.info.amph) return shoreSpot(W(), v) ? { ok: true } : { ok: false, why: 'עומדים על המים. מתקרבים לאט אל מזח או עולים על החוף, ואז E' };
    if (A.water) return { ok: false, why: 'אי אפשר לצאת כאן — מים' };
    if (A.floorKind === 'roof') return { ok: false, why: 'אין יציאה מהגג הזה — נוחתים במנחת או ברחוב' };
    return { ok: true };
  }
  // לאן השחקן יורד: { x, z, heading, y, deck } — deck: מרפסת של city.decks (מנחת גבוה)
  function exitSpot(vid) {
    const v = recOf(vid); if (!v) return null;
    const shore = v.info.amph && v.A.water ? shoreSpot(W(), v) : null; if (shore) { const q = pads.seaAt(v.p.x, v.p.z); return { ...shore, other: shore, heading: Math.atan2(shore.x - v.p.x, -(shore.z - v.p.z)), pad: q ? q.id : null, deck: null, shore: true }; }
    const p = pads.at(v.p.x, v.p.z, v.p.y), S = SEATS[v.type], c = Math.cos(v.A.yaw), s = Math.sin(v.A.yaw);
    const at = (lx, lz) => ({ x: v.p.x + lx * c - lz * s, z: v.p.z + lx * s + lz * c });
    const o = at(S.door.x, S.door.z), b = at(-S.door.x, S.door.z);
    return { ...o, other: b, heading: v.A.yaw + (S.door.x > 0 ? Math.PI / 2 : -Math.PI / 2), y: v.p.y, pad: p ? p.id : null, deck: p && p.high ? p.deck : null };
  }
  function state(vid) {
    const v = recOf(vid); if (!v) return null;
    const A = v.A;
    return {
      vid, type: v.type, air: v.info.air, len: v.info.len, vR: v.ph.feel.vR || 0, x: r2(v.p.x), y: r2(v.p.y), z: r2(v.p.z), heading: A.yaw, alt: r2(v.p.y), agl: r2(A.agl), kmh: Math.round(Math.abs(A.vf) * KMH), vs: r2(A.vs),
      spool: r2(A.spool), thr: r2(A.thr), ground: A.ground, floor: A.floorKind, pad: A.padId, water: A.water, amph: !!v.info.amph, gear: A.gearUp ? 0 : 1, damage: r2(v.damage), destroyed: v.destroyed, warn: A.warn, hard: !!A.hardLand, burn: !!A.burn, mode: mode(), from: A.from, pitch: r2(A.pitch), roll: r2(A.roll),
    };
  }
  function recover(vid, padId) {
    const v = recOf(vid); if (!v) return null;
    const kind = v.info.air;
    let p = (padId && pads.get(padId)) || (v.A.from && pads.get(v.A.from)) || null;
    if (p && (kind === 'plane') === (p.kind === 'heli')) p = null;
    if (p && p.kind === 'sea' && !v.info.amph) p = null;
    if (p && occupant(p.id) && occupant(p.id) !== vid) p = null;
    if (!p) { let bd = Infinity; for (const q of pads.all()) { if (q.kind === 'sea' && !v.info.amph) continue; if ((kind === 'heli') !== (q.kind === 'heli')) continue; if (/^hill_/.test(q.id) !== (AIR[v.type].lic === 'BASE')) continue; /* r9-base: כלי הבסיס חוזרים לבסיס, והשאר לשדה התעופה */ const oc = occupant(q.id); if (oc && oc !== vid) continue; const d = Math.hypot(q.x - v.p.x, q.z - v.p.z); if (d < bd) { bd = d; p = q; } } }
    if (!p) return null;
    const U = api0('ui'), go = () => {
      if (!host.list.has(vid)) return;
      host.repair(vid);
      flight.place(v, { x: p.x, z: p.z, y: p.y, heading: p.heading });
      v.A.padId = v.A.from = p.id; v.A.spool = v.driver === 'none' ? 0 : 0.5; host.wake(v);
      ctx.emit('air:recovered', { vid, type: v.type, pad: p.id });
    };
    go();
    if (v.driver === 'player' && U && U.toast) U.toast(`${v.info.name} תוקן וחזר אל ${p.name}`, { kind: 'info', ms: 3600 });
    return { x: p.x, z: p.z, heading: p.heading, pad: p.id };
  }
  const api = {
    types: () => Object.keys(AIR),
    spec(type) { const i = AIR[type] ? mkInfo(type) : null; return i ? { id: type, name: i.name, air: i.air, len: i.len, w: i.w, h: i.h, reach: i.a.reach, vmax: i.vmax, seats: i.seats, rent: AIR[type].rent, lic: AIR[type].lic, amph: !!i.amph, colors: i.colors.slice() } : null; },
    is: (x) => !!AIR[x] || !!recOf(x),
    afloat: (vid) => { const v = recOf(vid); return !!v && !!v.info.amph && v.A.ground && v.A.water; }, // r9-planes: מטוס ים שעומד או שט על המים
    pads: () => pads.all().map((p) => ({ ...p })),
    pad: (id) => { const p = pads.get(id); return p ? { ...p } : null; },
    padAt: (x, z, y) => { const p = pads.at(x, z, y); return p ? { ...p } : null; },
    nearestPad: (x, z, kind) => { const p = pads.nearest(x, z, kind); return p ? { ...p } : null; },
    registerPad: (p) => pads.add(p), removePad: (id) => pads.remove(id),
    occupant,
    clearPad(id) { const v = recOf(occupant(id)); if (!v || v.driver !== 'none') return false; host.despawn(v.id); return true; },
    /** מסוק עבודה שעף לבד (air/work.js): אותו דגם, בלי פיזיקה */
    actor: (type, look) => (AIR[type] ? createActor({ root: host.root, info: mkInfo(type), look }) : null),
    setLook, look: (vid) => { const v = recOf(vid); return v ? { ...v.look, color: v.color } : null; }, prepare: (types) => prepareShop(types), ready: (types) => shopReady(types),
    spawn, enter, canEnter, canExit, exitSpot, current, state, mode, setMode, recover,
    exit() { const id = current(); if (!id) return { ok: false, why: '' }; const r = canExit(id); if (!r.ok) return r; const s = exitSpot(id); return { ok: !!api0('player').exit(), pad: s && s.pad }; },
    /** r9-sky: המשטח שמתחת לנקודה → out {y, kind: ground|deck|roof|pad|water, water} */
    floor: (x, z, y, out = {}) => floor(x, z, y, out), goHome,
    setGate(fn) { gate = typeof fn === 'function' ? fn : null; },
    setClub(on) { club = !!on; if (!club) for (const k of Object.keys(clubIds)) { const v = clubIds[k] && host.list.get(clubIds[k]); if (v && v.driver === 'none') host.despawn(v.id); clubIds[k] = null; } return club; },
  };

  // ---------- ציור ----------
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion();
  const _e = new THREE.Euler(), _qb = new THREE.Quaternion();
  // r9-planes: הגלגלים בחוץ (1) או בפנים (0): על המים ומעליהם בפנים; אחרי ההמראה נכנסים, ולפני נחיתה יוצאים
  function gearOf(v) { const A = v.A; if (A.ground) A.gearUp = !!(A.water && v.info.amph); else if (v.info.amph && A.water) A.gearUp = true; else if (A.agl > 60 || (A.agl > 14 && A.vs > 0.3)) A.gearUp = true; else if (A.agl < 45 && A.vs < -0.2) A.gearUp = false; return A.gearUp ? 0 : 1; }
  const canopyOf = (v) => (v.driver !== 'none' || !A0(v) ? 0 : v.look && v.look.canopy != null ? v.look.canopy : 1), A0 = (v) => v.A.ground; // r9-base: החופה של מטוס קרב שחונה פתוחה
  let t = 0;
  function frameOne(v, alpha, dt, cam, night) {
    const g = v.vis.grp, A = v.A;
    g.position.copy(_p.copy(v.prevP).lerp(v.p, alpha)); g.quaternion.copy(_q.copy(v.prevQ).slerp(v.q, alpha));
    g.position.y += host.lift(v, g.position.x, g.position.z) * Math.max(0, 1 - A.agl / 2);
    const d = g.position.distanceTo(cam.position);
    g.visible = d < 1400 || v.driver === 'player';
    if (!g.visible) return;
    const M = v.vis.model, fold = M.gear ? gearOf(v) : null; if (M.canopy && !v.vis.canOn) { v.vis.canOn = true; M.canopy(canopyOf(v)); } if (M.gear && (!v.vis.gearOn || (v.driver === 'none' && A.spool < 0.02))) { M.gear(fold); v.vis.gearOn = true; }
    if (v.info.amph && A.water && A.ground) { const b = bob(api0('render'), v, d < 240); g.position.y += b.y; _e.set(b.p, 0, b.r); g.quaternion.multiply(_qb.setFromEuler(_e)); }
    v.vis.lookKey = lookKey(v) + (fold === 0 ? '|up' : ''); if (parked.frame(v.vis, d, v.driver === 'none' && A.ground && A.spool < 0.02 && !v.destroyed, t)) return;
    if (M.wantInside) { const E = (v.vis.eye9 ||= SEATS[v.type].eye), q = v.driver === 'player' && d < Math.max(4.8, Math.hypot(E.x, E.y, E.z) + 1.2); /* r9-planes: בתובלה התא 6 מ' ממרכז הכלי */ if (q !== !!v.vis.inCab) { v.vis.inCab = q; M.cockpit(q); } }
    v.vis.model.anim({ spool: A.spool, dt, t, pitch: A.pitch, roll: A.roll, yawR: A.yawR, thr: A.thr, ground: A.ground, vs: A.vs, vf: A.vf, alt: v.p.y, yaw: A.yaw, far: d > 160, gear: fold, burn: A.burn, canopy: canopyOf(v) });
    v.vis.model.lights({ on: A.spool > 0.05, night, landing: A.spool > 0.5 && A.agl < 60, t });
    if (v.destroyed && !v.vis.burnt) { v.vis.paint.color.set('#2a2624'); v.vis.burnt = true; }
  }
  // המד, הסימונים והצל — רק לכלי הטיס של השחקן
  const hud = createAirHud({ api: { ...api, goal }, setting: (k) => host.ctx.settings.get(k) });
  let shadow = null;
  const sh = { air: '', x: 0, z: 0, floor: 0, agl: 0, yaw: 0, lift: 0, night: false };
  // היעד של המשימה (הסמן הראשי) — מסומן גם באוויר
  function goal() {
    let m = null; try { m = (ctx.api('ui').markers() || []).find((q) => q.id === 'mission:target' || q.id === 'air') || null; } catch { m = null; }
    return m ? { x: m.x, z: m.z, y: m.id === 'air' && m.y ? m.y : (m.y || W().heightAt(m.x, m.z) || 0) + 8, name: m.label || m.name || 'היעד' } : null;
  }
  function frame(dt, cam, night) {
    t += dt;
    const id = current(), v = id && recOf(id);
    if (cam) hud.frame(v ? state(id) : null, cam, dt);
    if (v && v.vis) {
      if (!shadow) shadow = createShadow(host.root);
      const g = v.vis.grp.position; sh.air = v.info.air; sh.x = g.x; sh.z = g.z; sh.floor = v.A.floor; sh.agl = g.y - v.A.floor; sh.yaw = v.A.yaw; sh.night = night;
      sh.lift = v.A.water || v.A.floorKind === 'roof' || v.A.floorKind === 'pad' ? 0.1 : host.lift(v, g.x, g.z); shadow.frame(sh);
    } else if (shadow) shadow.frame(null);
  }

  return { api, hud, isAir, derive, init, makeVisual, disposeVisual, stepOne, update, frame, frameOne, place(v, pose) { flight.place(v, pose); const p = v.A.ground && pads.at(v.p.x, v.p.z, v.p.y); v.A.padId = p ? p.id : null; if (p) v.A.from = p.id; }, seat: (type) => SEATS[type], pads };
}
