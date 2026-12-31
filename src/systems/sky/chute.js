// הקפיצה: יציאה → נפילה חופשית → פתיחה (F, או לבד בגובה בטוח) → גלישה → נחיתה → קיפול. במים — שוחים לחוף; על גג — עומדים עליו.
// יוסף הוא player.puppet, והמקום שלו מגיע לשאר המשחק דרך player.setAloft. מהירות הירידה תמיד חסומה לפי המרחק מהקרקע: אי אפשר להיפגע.
import * as THREE from 'three';
import { canopy, gear, HANG } from './chute_mesh.js';
import { skyPose } from './poses.js';
import { windAt } from './wind.js';
import { cl, lerp, wrap, damp, smooth, fx, fz, cloth } from './kit.js';
import { setSkyView } from '../../shared/flight_view.js';

export const OPEN_AT = 105, MIN_JUMP = 32, HIP = 0.95; const LOW = 150;
export function createChute({ ctx, call, store, cfg, hud, sfx }) {
  const P = () => ctx.api('player'), A = () => (ctx.api('vehicles') || {}).air, inp = ctx.input;
  const M = { mode: 'fall', open: 0, side: 0, fwd: 0, flare: 0, sway: 0, crouch: 0 }, pose = { pose: skyPose(M) }, E3 = new THREE.Euler(0, 0, 0, 'YXZ'), H3 = new THREE.Vector3(), Fl = { y: 0, kind: 'ground', water: false }, F2 = { y: 0 }, W = {}, V0 = {};
  let S = null, rig = null, wing = null, wingKey = '', roof = null, t = 0;
  const pool = [];
  const specOf = (m) => cfg.chutes.find((q) => q.id === m) || cfg.chutes[0];
  /** בונה את הציוד ומהדר את השיידרים — לפני הקפיצה הראשונה */
  async function prepare() {
    const c = store.chute || { model: 'anan', color: 'gold' }, m = specOf(c.model), key = c.model + '|' + c.color; if (key === wingKey) return;
    const warm = !wing; if (!wing) { wing = canopy(c.color, m.span, m.chord); call('render', 'add', wing.group); } else wing.paint(c.color, m.span, m.chord);
    if (rig) rig.dispose(); rig = gear(c.color); wingKey = key;
    if (warm) { const g = new THREE.Group(); for (const o of Object.values(rig.parts)) g.add(o); call('render', 'add', g); wing.group.visible = true; try { await call('render', 'prepare', g); await call('render', 'prepare', wing.group); } catch { /* */ } if (!S) { wing.group.visible = false; } g.removeFromParent(); if (S) P().wearParts(rig.parts); }
  }
  const floor = (x, z, y, out) => A().floor(x, z, y, out);
  const depth = (x, z) => (call('world', 'isWater', x, z) ? (call('world', 'waterLevel', x, z) || 0) - (call('world', 'heightAt', x, z) || 0) : 0);

  /** o: {x, y, z, heading, vx, vy, vz, from: 'heli'|'plane'|'ship'|'balloon'|'deck'|'roof'|'course', course} */
  function start(o) {
    if (S) return false; if (roof) offRoof(false);
    call('city', 'decks') && call('city', 'decks').close(); const c = store.chute || { model: 'anan', color: 'gold' };
    S = { ph: 'fall', x: o.x, y: o.y, z: o.z, px: o.x, py: o.y, pz: o.z, vx: o.vx || 0, vy: o.vy ?? 1.5, vz: o.vz || 0, yaw: o.heading || 0, pyaw: o.heading || 0, view: P().viewInto({}).yaw, vp: -0.45, orbit: 0, pitch: 0, roll: 0, rollP: 0, t: 0, pt: 0, open: 0, spec: specOf(o.course ? 'anan' : c.model), from: o.from || 'heli', course: !!o.course, y0: o.y, top: 0, cam: null, fov: 72, warned: 0, tele: 0, max: 0, turn: 0, wall: 0, kick: 0, mark: o.mark || null };
    floor(S.x, S.z, S.y + 1, Fl); S.agl = S.y - Fl.y; S.agl0 = S.agl; S.low = S.agl < LOW; Object.assign(M, { mode: 'fall', open: 0, side: 0, fwd: 0, flare: 0, sway: 0, crouch: 0 });
    P().view(S.yaw, -0.45); S.view = S.yaw; P().setControlEnabled(false); prepare(); P().setAloft(live); sync(); P().setAction('custom', pose); body(1 / 60); const mine = S;
    Promise.resolve(P().costume({ accessories: [] })).then(() => { if (S === mine) P().wearParts(rig.parts); });
    hud.show(true); sfx('whoosh', 0.9); S.wind = call('audio', 'play', 'wind', { loop: true, volume: 0.5 }); if (call('missions', 'flag') === undefined) { /* */ }
    ctx.emit('sky:jump', { from: S.from, agl: Math.round(S.agl) }); if (S.course) hud.tip('*W* לצלול · *S* להאט · *A D* לפנות · *F* לפתוח', 6); else if (store.n.jumps < 3) hud.tip(S.low ? 'קפיצה נמוכה. המצנח נפתח מיד' : '*F* פותח את המצנח. הוא גם נפתח לבד בזמן', 5);
    return true;
  }
  // מה שהשחקן ושאר המשחק רואים: אובייקט אחד חי
  const live = { x: 0, y: 0, z: 0, heading: 0, safe: () => { const o = S || live, ok = P().canStand(o.x, o.z); return ok ? { x: o.x, z: o.z, heading: live.heading } : P().roadSpot(o.x, o.z); } }, view = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, agl: 0 };
  function sync() { live.x = S.x; live.y = S.y; live.z = S.z; live.heading = S.yaw; view.x = S.x; view.y = S.y; view.z = S.z; view.vx = S.vx; view.vy = S.vy; view.vz = S.vz; view.agl = S.agl; setSkyView(view, Fl.kind === 'roof' ? call('world', 'heightAt', S.x, S.z) || 0 : Fl.y); }

  function open(auto) {
    if (!S || S.ph !== 'fall') return false; S.ph = 'canopy'; S.pt = 0; S.kick = 1; S.auto = auto; sfx('whoosh', 1); sfx('pop', 0.8); call('audio', 'move', S.wind, { volume: 0.25 });
    ctx.emit('sky:open', { auto, agl: Math.round(S.agl) }); if (auto && !S.low) hud.tip('המצנח נפתח לבד. תמיד בזמן', 2.6); else if (store.n.jumps < 4 || S.course) hud.tip('*A D* פונים · *W* מהר יותר · *S* מאט, ורך לנחיתה', 6); return true;
  }
  const ray = (x, y, z, h, far) => { O.x = x; O.y = y; O.z = z; D.x = fx(h); D.z = fz(h); const q = call('city', 'raycast', O, D, far); return q && Math.abs(q.normal.y) < 0.7 ? q : null; }, O = { x: 0, y: 0, z: 0 }, D = { x: 0, y: 0, z: 0 };

  function step(dt) {
    t += dt; if (!S) { if (roof) roofStep(dt); return; } S.t += dt; S.pt += dt; S.px = S.x; S.py = S.y; S.pz = S.z; S.pyaw = S.yaw; S.rollP = S.roll;
    const dn = (a) => inp.down(a), f = (dn('up') ? 1 : 0) - (dn('down') ? 1 : 0), s = (dn('right') ? 1 : 0) - (dn('left') ? 1 : 0), v0 = P().viewInto(V0), dy = wrap(v0.yaw - S.view); S.view = v0.yaw; S.vp = cl(v0.pitch, -1.2, 0.5);
    M.side = damp(M.side, s, 5, dt); M.fwd = damp(M.fwd, f, 4, dt);
    if (S.ph === 'fall' || S.ph === 'canopy') air(dt, f, s, dy); else if (S.ph === 'land') landStep(dt); else if (S.ph === 'swim') swim(dt, f, s, dy);
    if (!S) return; sync(); body(dt); view3(dt); paint(); 
  }
  function air(dt, f, s, dy) {
    windAt(S.agl, ctx.clock.day, t, W); const fall = S.ph === 'fall';
    if (fall) {
      // נפילה: מאוזנים ~44 מ"ש, צלילה 58, מאטים 36; הגוף שט קדימה ולצדדים
      const term = f > 0 ? 58 : f < 0 ? 36 : 44, q = S.vy / term; S.vy -= 9.81 * (1 - Math.min(1.6, q * q * (S.vy < 0 ? 1 : -1))) * dt; if (S.vy < -term) S.vy = damp(S.vy, -term, 1.2, dt);
      S.turn = damp(S.turn, s * 1.5, 3, dt); S.yaw = wrap(S.yaw + S.turn * dt); S.orbit = wrap(S.orbit + dy); if (!dy) S.orbit = damp(S.orbit, 0, 0.5, dt);
      const g = f > 0 ? 19 : f < 0 ? 1 : 7; S.vx = damp(S.vx, fx(S.yaw) * g + W.x * 0.8, 0.9, dt); S.vz = damp(S.vz, fz(S.yaw) * g + W.z * 0.8, 0.9, dt); S.pitch = damp(S.pitch, f > 0 ? -0.62 : f < 0 ? 0.2 : 0.04, 2.6, dt); S.roll = damp(S.roll, -S.turn * 0.36, 4, dt);
    } else {
      const c = S.spec, k = S.open = Math.min(1, S.open + dt / 1.35); M.open = k; const near = S.agl < 7, flare = f < 0 && near; S.flare = damp(S.flare || 0, flare ? 1 : 0, 5, dt); M.flare = S.flare; if (flare && S.agl < 5) S.soft = true;
      const sp = (f > 0 ? c.speed + 5 : f < 0 ? c.speed * 0.42 : c.speed) * smooth(0.3, 1, k) * (1 - 0.6 * S.flare), sink = lerp(f > 0 ? c.sink + 3.6 : f < 0 ? c.sink * 0.8 : c.sink, 1.1, Math.max(S.flare, near ? smooth(5, 1, S.agl) * 0.75 : 0));
      S.turn = damp(S.turn, (s + (S.auto2 || 0)) * c.turn * smooth(0.5, 1, k), 2.4, dt); S.yaw = wrap(S.yaw + S.turn * dt); S.orbit = wrap(S.orbit + dy); if (!dy && (s || f)) S.orbit = damp(S.orbit, 0, 0.7, dt); S.v = damp(S.v ?? Math.hypot(S.vx, S.vz) * 0.5, sp, 1.4, dt);
      S.vy = damp(S.vy, -sink, S.vy < -9 ? 2.6 : 2, dt); S.wx = damp(S.wx || 0, W.x * smooth(2, 25, S.agl) * 0.8, 1, dt); S.wz = damp(S.wz || 0, W.z * smooth(2, 25, S.agl) * 0.8, 1, dt); S.vx = fx(S.yaw) * S.v + S.wx; S.vz = fz(S.yaw) * S.v + S.wz;
      S.roll = damp(S.roll, -S.turn * 0.52, 2.2, dt); S.pitch = damp(S.pitch, f > 0 ? -0.2 : f < 0 ? 0.16 : 0, 1.6, dt); S.kick = damp(S.kick, 0, 1.6, dt); avoid(dt, s);
    }
    // גבול העולם: הרוח מחזירה פנימה
    const north = S.x > 700 && S.x < 3300, zx = S.x < 40 ? 40 - S.x : S.x > 3960 ? 3960 - S.x : 0, zz = S.z < (north ? -1500 : 40) ? 1 : S.z > 3960 ? 3960 - S.z : 0; if (zx || zz) { if (zx * S.vx < 0) S.vx *= 0.9; if (zz * S.vz < 0) S.vz *= 0.9; S.vx += Math.sign(zx) * 9 * dt; S.vz += Math.sign(zz) * 9 * dt; S.yaw = wrap(S.yaw + cl(wrap(Math.atan2(2000 - S.x, -(1800 - S.z)) - S.yaw), -1, 1) * dt); }
    walls(dt);
    // החסם: לעולם לא מגיעים לקרקע מהר
    floor(S.x + S.vx * dt, S.z + S.vz * dt, S.y + 1.2, Fl); const agl = S.y - Fl.y; if (fall && !S.course && agl < Math.max(OPEN_AT, -S.vy * 2.1)) { if (S.t > (S.low ? 0.55 : 0.2)) open(true); } else if (fall && S.course && agl < 150) open(true);
    S.vy = Math.max(S.vy, -(1.6 + Math.max(0, agl) * (S.ph === 'fall' ? 1.25 : 0.95))); S.x += S.vx * dt; S.z += S.vz * dt; S.y += S.vy * dt; S.agl = S.y - Fl.y; S.max = Math.max(S.max, -S.vy);
    if (fall && inp.pressed('action')) { inp.consume('action'); open(false); }
    if (S.y <= Fl.y + 0.02 && S.vy <= 0) touch();
  }
  // לפני קיר פונים לבד אל הצד הפנוי (כשהשחקן לא פונה בעצמו)
  function avoid(dt, s) {
    if ((S.look = (S.look || 0) - dt) > 0) return; S.look = 0.12; S.auto2 = 0; if (S.agl < 4) return; const v = Math.max(6, Math.hypot(S.vx, S.vz)), h = Math.atan2(S.vx, -S.vz), q = ray(S.x, S.y + 1.5, S.z, h, v * 2.6 + 6); if (!q || s) return;
    let best = 0, bd = q.distance; for (const a of [0.5, -0.5, 1, -1, 1.6, -1.6]) { const w = ray(S.x, S.y + 1.5, S.z, h + a, v * 2.6 + 6), d = w ? w.distance : 1e9; if (d > bd + 2) { bd = d; best = Math.sign(a); if (!w) break; } } S.auto2 = best * 1.6;
  }
  function walls(dt) {
    const v = Math.hypot(S.vx, S.vz), R = S.ph === 'canopy' ? 2.4 : 1.1; if (v < 0.2) return; const h = Math.atan2(S.vx, -S.vz); let hit = null;
    for (const [a, y] of [[0, 1], [0.7, 1], [-0.7, 1], [0, S.ph === 'canopy' ? HANG : 0.3]]) { const q = ray(S.x, S.y + y, S.z, h + a, R + v * dt + 0.2); if (q && (!hit || q.distance < hit.distance)) hit = q; } if (!hit) { S.wall = Math.max(0, S.wall - dt); return; }
    let nx = hit.normal.x, nz = hit.normal.z; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (nx * S.vx + nz * S.vz > 0) { nx = -nx; nz = -nz; } const n = -(nx * S.vx + nz * S.vz); S.vx += nx * n * 1.3; S.vz += nz * n * 1.3; S.wall += dt;
    const push = Math.max(0, R - hit.distance); S.x += nx * Math.min(push, 5 * dt + 0.02); S.z += nz * Math.min(push, 5 * dt + 0.02);
    const side = -nz * fx(S.yaw) - nx * fz(S.yaw) * -1 > 0 ? 1 : -1, th = Math.atan2(-nz * side + nx * 0.4, -(nx * side + nz * 0.4)); S.yaw = wrap(S.yaw + cl(wrap(th - S.yaw), -3 * dt, 3 * dt)); if (S.wall > 3) { S.x += nx * 1.5; S.z += nz * 1.5; S.wall = 0; }
  }
  // ---------- הנחיתה ----------
  function touch() {
    const v = Math.hypot(S.vx, S.vz), d = depth(S.x, S.z); S.y = Fl.y; S.land = { kind: Fl.kind, soft: !!S.soft && v < 7, v: +(-S.vy).toFixed(1), x: S.x, z: S.z };
    if (Fl.water && d > 0.75) { S.ph = 'swim'; S.pt = 0; S.y = Fl.y; S.level = Fl.y; S.vx = S.vz = S.vy = 0; S.flat = S.open; sfx('splash', 0.9); call('audio', 'stop', S.wind); S.wind = null; P().setAction('swim'); hud.tip('שוחים אל החוף: *W* קדימה · *F* להזעיק סירה', 6); store.n.water++; ctx.emit('sky:land', { ...S.land, water: true, from: S.from }); return; }
    S.ph = 'land'; S.pt = 0; S.run = Math.min(3.4, v * 0.45); S.vy = 0; S.lyaw = S.yaw; M.mode = 'land'; M.crouch = 0; sfx('land', S.land.soft ? 0.35 : 0.6); call('audio', 'stop', S.wind); S.wind = null; S.flat = S.open || 0.4;
  }
  function landStep(dt) {
    M.crouch = damp(M.crouch, S.pt < 0.28 ? (S.land.soft ? 0.55 : 1) : 0, S.pt < 0.28 ? 14 : 4, dt); S.run = damp(S.run, 0, 2.6, dt); S.roll = damp(S.roll, 0, 6, dt); S.pitch = damp(S.pitch, 0, 6, dt); S.flat = Math.max(0, S.flat - dt / 1.7);
    const nx = S.x + fx(S.lyaw) * S.run * dt, nz = S.z + fz(S.lyaw) * S.run * dt; floor(nx, nz, S.y + 0.9, F2); if (Math.abs(F2.y - S.y) < 0.6 && !ray(S.x, S.y + 0.9, S.z, S.lyaw, 1.1) && !(F2.water && depth(nx, nz) > 0.4)) { S.x = nx; S.z = nz; S.y = F2.y; } else S.run = 0;
    if (S.pt > 0.75 && S.pt < 0.8 && !S.packed) { S.packed = true; sfx('cloth', 0.6); } if (S.pt > 1.75 || (S.pt > 0.9 && (inp.down('up') || inp.down('left') || inp.down('right')))) finish();
  }
  function swim(dt, f, s, dy) {
    S.flat = Math.max(0, S.flat - dt / 2.4); S.yaw = wrap(S.yaw + s * 1.7 * dt + dy); S.v = damp(S.v || 0, f > 0 ? 2.6 : 0.25, 2, dt); const nx = S.x + fx(S.yaw) * S.v * dt, nz = S.z + fz(S.yaw) * S.v * dt; if (!ray(S.x, S.y + 0.6, S.z, S.yaw, 0.9)) { S.x = cl(nx, 5, 3995); S.z = nz; } else S.v = 0; S.vx = fx(S.yaw) * S.v; S.vz = fz(S.yaw) * S.v; S.agl = 0; S.roll = S.pitch = 0;
    S.y = S.level + (call('render', 'waveAt', S.x, S.z) || 0) * 0.6; const d = depth(S.x, S.z); if (S.pt > 1 && d < 0.55 && P().canStand(S.x + fx(S.yaw) * 1.2, S.z + fz(S.yaw) * 1.2)) { S.x += fx(S.yaw) * 1.2; S.z += fz(S.yaw) * 1.2; finish(); return; }
    if ((inp.pressed('action') && S.pt > 0.4) || S.pt > 75) { inp.consume('action'); const r = P().roadSpot(S.x, S.z); call('ui', 'fade', true, 300); S.x = r.x; S.z = r.z; S.yaw = r.heading || 0; S.y = call('world', 'heightAt', r.x, r.z) || 0; finish(true); call('ui', 'fade', false, 700); call('ui', 'toast', 'סירת החוף הביאה אותך ליבשה', { icon: 'anchor', ms: 3200 }); }
  }
  function strip() { if (S && S.wind) call('audio', 'stop', S.wind); P().wearParts(null); P().costume(null); P().setAction(null); P().puppet(null); P().cameraCut(null); if (wing) wing.group.visible = false; hud.show(false); setSkyView(null); }
  /** עומדים: מחזירים את השליטה. גג — מרפסת זמנית; מנחת גבוה — המרפסת שלו */
  function finish(ferried) {
    const q = S, L = q.land || { kind: 'ground' }; strip(); S = null; const p = P(); p.setAloft(null); p.setControlEnabled(true); store.n.jumps++; if (L.soft) store.n.soft++; if (q.agl0 > 380) store.n.high++;
    const pad = L.kind === 'pad' && A().padAt(q.x, q.z, q.y), dk = call('city', 'decks'); let x = q.x, z = q.z, on = false;
    if (pad && pad.deck && dk) { p.teleport(x, z, q.yaw); on = dk.open(pad.deck, { at: { x, z, heading: q.yaw } }); }
    const g = call('world', 'heightAt', x, z) || 0; if (!on && (L.kind === 'roof' || L.kind === 'pad') && q.y - g > 2.2) { onRoof(x, q.y, z, q.yaw); on = true; store.n.roof++; }
    if (!on) { if (!ferried && !p.canStand(x, z)) { let o = null; for (let r = 1; r < 9 && !o; r += 1) for (let i = 0; i < 12 && !o; i++) { const a = (i / 12) * 6.283, u = x + Math.sin(a) * r, w = z + Math.cos(a) * r; if (p.canStand(u, w) && Math.abs((call('world', 'heightAt', u, w) || 0) - q.y) < 1.5) o = { x: u, z: w }; } const w = o || p.roadSpot(x, z); x = w.x; z = w.z; } p.teleport(x, z, q.yaw, q.y); }
    p.view(q.yaw, -0.2); if (!q.land || !q.land.water) ctx.emit('sky:land', { ...L, from: q.from, course: q.course, agl: Math.round(q.agl0), roof: !!roof, max: Math.round(q.max * 3.6), x, z }); ctx.emit('sky:done', { from: q.from, course: q.course, x, z, kind: L.kind, soft: L.soft });
  }
  // ---------- על הגג ----------
  function onRoof(x, y, z, h) {
    const O3 = { x: 0, y: 0, z: 0 }, DN = { x: 0, y: -1, z: 0 }, memo = new Map();
    const at = (u, w) => { const k = Math.round(u * 3) * 100003 + Math.round(w * 3); if (memo.has(k)) return memo.get(k); O3.x = u; O3.z = w; O3.y = y + 2.4; const q = call('city', 'raycast', O3, DN, 4.4), v = q && q.point.y > y - 1.2 && q.point.y < y + 0.7 ? q.point.y : null; if (memo.size > 6000) memo.clear(); memo.set(k, v); return v; };
    const gr = call('world', 'heightAt', x, z) || 0; roof = { x, y, z, at, h: y - gr, vid: null }; P().setPlatform({ ground: at, boxes: null, sky: true }); P().teleport(x, z, h); call('ui', 'prompt', prompt()); hud.tip('נחתת על גג! הולכים עליו כרגיל', 3);
  }
  const prompt = () => (roof.h >= MIN_JUMP && store.chute ? { keys: ['F'], text: 'לקפוץ מהגג במצנח', sub: 'R — לרדת במדרגות לרחוב' } : { keys: ['F'], text: 'לרדת במדרגות לרחוב', sub: '' });
  function offRoof(street) { if (!roof) return; const r = roof; roof = null; P().setPlatform(null); call('ui', 'prompt', null); if (street) { const o = P().roadSpot(r.x, r.z); call('ui', 'fade', true, 250); P().teleport(o.x, o.z, o.heading); call('ui', 'fade', false, 600); } }
  function roofStep() {
    const p = P().positionInto(V0); if (call('player', 'mode') !== 'sky' || Math.hypot(p.x - roof.x, p.z - roof.z) > 260 || Math.abs(p.y - roof.y) > 4) { const q = roof; roof = null; if (P().platform()) P().setPlatform(null); call('ui', 'prompt', null); void q; return; }
    if (call('ui', 'isOpen')) return; const jump = roof.h >= MIN_JUMP && store.chute;
    if (jump && inp.pressed('radio')) { inp.consume('radio'); offRoof(true); return; } if (!inp.pressed('action')) return; inp.consume('action'); if (!jump) { offRoof(true); return; }
    // אל השפה בכיוון המבט, ומעבר לה
    let h = p.heading, d = 0; for (const a of [0, 0.6, -0.6, 1.2, -1.2, 2, -2, Math.PI]) { let k = 1; while (k < 60 && roof.at(p.x + fx(p.heading + a) * k, p.z + fz(p.heading + a) * k) != null) k += 0.7; if (!d || k < d - 6) { d = k; h = p.heading + a; } }
    const x = p.x + fx(h) * (d + 1.6), z = p.z + fz(h) * (d + 1.6), y = roof.y + 1.2; start({ x, y, z, heading: h, vx: fx(h) * 7, vy: 3, vz: fz(h) * 7, from: 'roof' });
  }

  // ---------- הגוף, הכנף והמצלמה ----------
  function body(dt) {
    if (S.ph === 'swim') { P().setAction('swim'); P().puppet({ x: S.x, y: S.y - 1.02, z: S.z, heading: S.yaw, swim: true, speed: 0, visible: true, sync: ip }); return; }
    const hang = S.ph === 'canopy' ? S.open : 0; if (S.ph === 'canopy') { M.mode = S.open < 0.42 ? 'fall' : 'canopy'; if (M.mode === 'canopy' && !S.up) { S.up = true; } } S.lift = S.ph === 'canopy' ? smooth(0.1, 0.6, S.open) : S.ph === 'land' ? 1 : 0; M.sway = damp(M.sway, S.kick * Math.sin(S.pt * 4.2) + S.turn * 0.2, 5, dt); void hang; P().setAction('custom', pose);
    P().puppet({ x: S.x, y: S.y, z: S.z, heading: S.yaw, pitch: 0.0001, roll: 0, speed: S.ph === 'land' ? S.run : 0, visible: true, noShade: S.ph !== 'land', sync: ip }); if (S.ph !== 'land') { /* הגוף הזה באוויר — בלי צל מגע */ }
  }
  // מקום חלק בין צעדי הסימולציה, וסיבוב סביב האגן
  function ip(q, a) {
    if (!S) return; const x = lerp(S.px, S.x, a), y = lerp(S.py, S.y, a), z = lerp(S.pz, S.z, a), h = S.pyaw + wrap(S.yaw - S.pyaw) * a, r = lerp(S.rollP, S.roll, a); if (S.ph === 'swim') { q.x = x; q.y = y - 1.02; q.z = z; q.heading = h; return; }
    const pi = S.ph === 'canopy' ? S.pitch * S.lift + (1 - S.lift) * S.pitch + S.kick * 0.5 * S.lift * Math.sin(S.pt * 3.1) * (S.pt < 2.6 ? 1 : 0) : S.pitch, ro = S.ph === 'canopy' ? r * 1.0 : r; H3.set(0, HIP, 0).applyEuler(E3.set(pi, -h, ro, 'YXZ')); q.x = x - H3.x; q.y = y + HIP - H3.y; q.z = z - H3.z; q.heading = h; q.pitch = pi || 0.0001; q.roll = ro;
  }
  const _c = new THREE.Vector3();
  function frame(alpha) {
    if (!S || !wing) return; const g = wing.group, on = S.ph === 'canopy' || ((S.ph === 'land' || S.ph === 'swim') && S.flat > 0.02); g.visible = on; if (!on) return;
    const x = lerp(S.px, S.x, alpha), y = lerp(S.py, S.y, alpha), z = lerp(S.pz, S.z, alpha), h = S.pyaw + wrap(S.yaw - S.pyaw) * alpha, r = lerp(S.rollP, S.roll, alpha), k = S.ph === 'canopy' ? S.open : S.flat, br = Math.sin(t * 2.3) * 0.012; g.rotation.order = 'YXZ';
    if (S.ph === 'canopy') { // נפרש: רצועה צרה מעל הראש → כנף מלאה עם "נשימה"
      const w = smooth(0.18, 0.86, k), pop = k < 1 ? 1 + 0.14 * Math.sin(smooth(0.5, 1, k) * Math.PI) : 1; g.scale.set(lerp(0.09, 1, w) * pop + br, lerp(0.35, 1, smooth(0, 0.4, k)), lerp(0.25, 1, w) - br); g.rotation.set(S.pitch * 0.7 - S.kick * 0.35 * Math.sin(S.pt * 3.1), -h, r * 1.15); _c.set(0, 1.38 - HIP, 0).applyEuler(E3.set(S.pitch * 0.4, -h, r, 'YXZ')); g.position.set(x + _c.x, y + HIP + _c.y, z + _c.z);
    } else { // נופל לאחור, מתרוקן ונאסף אל הידיים
      const q = 1 - k, back = S.ph === 'swim' ? 1 : smooth(0, 0.3, q), gone = smooth(0.4, 0.95, q); g.rotation.set(lerp(0, -1.38, back), -h, 0); const s = lerp(1, 0.08, gone); g.scale.set(s * (1 + 0.1 * back), lerp(1, 0.75, back) * lerp(1, 0.15, gone), s * lerp(1, 0.3, back)); g.position.set(x, y + lerp(1.38, 0.35, back) + 0.5 * gone * (S.ph === 'swim' ? 0 : 1), z);
    }
  }
  function view3(dt) {
    const c = S.cam, fall = S.ph === 'fall', sp = Math.hypot(S.vx, S.vz), h = S.yaw + S.orbit, k = S.ph === 'canopy' ? smooth(0.1, 0.9, S.open) : S.ph === 'fall' ? 0 : 1, gnd = S.ph === 'land' || S.ph === 'swim', close = gnd ? 1 : k * smooth(26, 5, S.agl);
    // נפילה: מעל הגב, והקרקע ממלאת את התמונה · מצנח: רחוק יותר, רואים את כל הכנף · נחיתה: יורדים אליו
    const d = lerp(lerp(4.4, 11.5, k), 6.2, close), el = lerp(lerp(0.86, 0.2, k), 0.3, close) - cl(S.vp + 0.45, -0.6, 0.8) * 0.9, ly = lerp(lerp(0.4, 3.3, k), 1.25, close), ah = lerp(1.6, 1.2, k); const e = cl(el, -0.35, 1.35);
    const to = { x: S.x - fx(h) * d * Math.cos(e), y: S.y + ly + d * Math.sin(e), z: S.z - fz(h) * d * Math.cos(e), lx: S.x + fx(h) * ah, ly: S.y + lerp(ly * 0.8, ly, k), lz: S.z + fz(h) * ah }; if (!gnd || S.agl > 0.5) { /* */ } { const g = Math.max(call('world', 'heightAt', to.x, to.z) || 0, S.ph === 'swim' ? S.level : -99) + 0.6; if (to.y < g) to.y = g; }
    { const dx = to.x - to.lx, dy = to.y - to.ly, dz = to.z - to.lz, L = Math.hypot(dx, dy, dz); O.x = to.lx; O.y = to.ly; O.z = to.lz; const q = call('city', 'raycast', O, { x: dx / L, y: dy / L, z: dz / L }, L + 0.4); if (q && q.distance < L + 0.4) { const s = Math.max(0.6, q.distance - 0.5) / L; to.x = to.lx + dx * s; to.y = to.ly + dy * s; to.z = to.lz + dz * s; } }
    if (!c) { const m = call('render', 'camera'); S.cam = { ox: m ? m.position.x - S.x : to.x - S.x, oy: m ? m.position.y - S.y : 3, oz: m ? m.position.z - S.z : to.z - S.z, lx: fx(h) * 2, ly: 0.8, lz: fz(h) * 2, k: 0 }; const q = S.cam, L = Math.hypot(q.ox, q.oy, q.oz); if (!(L < 14)) { const e = 14 / (L || 1); q.ox = (q.ox || 0) * e; q.oy = Math.max(2, (q.oy || 0) * e); q.oz = (q.oz || 0) * e; } }
    // היחס לגוף מוחלק, לא המקום בעולם: אין פיגור במהירות של 200 קמ"ש
    const q = S.cam; q.k = Math.min(1, q.k + dt / 1.1); const a = 1 - Math.exp(-(2 + 5 * q.k) * dt), b = 1 - Math.exp(-9 * dt); q.ox += (to.x - S.x - q.ox) * a; q.oy += (to.y - S.y - q.oy) * a; q.oz += (to.z - S.z - q.oz) * a; q.lx += (to.lx - S.x - q.lx) * b; q.ly += (to.ly - S.y - q.ly) * b; q.lz += (to.lz - S.z - q.lz) * b;
    const sh = fall ? cl(-S.vy / 58) * 0.028 : S.kick * 0.05, jx = Math.sin(t * 47) * sh, jy = Math.sin(t * 59 + 1) * sh; S.fov = damp(S.fov, fall ? 66 + 20 * cl(-S.vy / 58) : 61 + 4 * cl(sp / 16), 2.4, dt); if (S.wind && (S.sw = (S.sw || 0) - dt) <= 0) { S.sw = 0.15; call('audio', 'move', S.wind, { volume: fall ? 0.45 + 1.1 * cl(-S.vy / 55) : 0.3 + 0.25 * cl(sp / 16) }); }
    const cut = { x: S.x + q.ox + jx, y: S.y + q.oy + jy, z: S.z + q.oz, lx: S.x + q.lx + jx, ly: S.y + q.ly, lz: S.z + q.lz }; if (!S.cutOn) { S.cutOn = true; P().cameraCut({ ...cut, fov: S.fov, duration: 1e9, then: 'hold', blend: 0.001 }); } else P().cameraMove(cut.x, cut.y, cut.z, cut.lx, cut.ly, cut.lz, S.fov);
  }
  function paint() {
    const fall = S.ph === 'fall'; hud.step(1 / 60); if (S.ph === 'land' || S.ph === 'swim') { hud.paint({ alt: 0, rows: [], wind: null, bar: null }); return; }
    if (!fall && !S.tipL && S.agl < 26 && (store.n.jumps < 4 || S.course)) { S.tipL = true; hud.tip('להחזיק *S* ולנחות רך', 4); }
    hud.paint({ alt: Math.max(0, S.agl), warn: fall && S.agl < 160, bar: fall ? cl((S.agl - OPEN_AT) / Math.max(60, S.agl0 - OPEN_AT)) : null, rows: [[fall ? 'נפילה' : 'ירידה', Math.round(-S.vy * 3.6) + ' קמ"ש'], ['קדימה', Math.round(Math.hypot(S.vx, S.vz) * 3.6) + ' קמ"ש']], wind: { rel: wrap(W.h - S.yaw - S.orbit), v: W.v } });
  }
  return {
    prepare, start, open, step, frame, on: () => !!S, roof: () => !!roof, wear: () => rig, mat: cloth, specOf,
    keys() {
      if (roof) return roof.h >= MIN_JUMP && store.chute ? [['F', 'לקפוץ במצנח', true], ['R', 'לרדת לרחוב'], ['W A S D', 'הליכה']] : [['F', 'לרדת לרחוב', true], ['W A S D', 'הליכה']]; if (!S) return null;
      return S.ph === 'fall' ? [['F', 'לפתוח את המצנח', true], ['W', 'לצלול'], ['S', 'להאט'], ['A D', 'לפנות'], ['עכבר', 'להסתכל']] : S.ph === 'canopy' ? [['A D', 'לפנות', true], ['W', 'מהר יותר'], ['S', 'להאט ולנחות רך', S.agl < 30], ['עכבר', 'להסתכל']] : S.ph === 'swim' ? [['W', 'לשחות', true], ['A D', 'לפנות'], ['F', 'סירה לחוף']] : [['W', 'ללכת']];
    },
    state: () => (S ? { ph: S.ph, x: S.x, y: S.y, z: S.z, yaw: S.yaw, vx: S.vx, vy: S.vy, vz: S.vz, agl: S.agl, open: S.open, t: S.t, from: S.from, kind: Fl.kind, course: S.course } : roof ? { ph: 'roof', x: roof.x, y: roof.y, z: roof.z, h: roof.h } : null),
    /** עוצרים הכול ומחזירים את יוסף לקרקע (טעינה, מעצר, קפיצה במפה) */
    abort(why) { if (roof) { offRoof(why !== 'load'); return true; } if (!S) return false; const o = live.safe(); strip(); S = null; P().setAloft(null); P().setControlEnabled(true); if (why !== 'load' && why !== 'cut') P().teleport(o.x, o.z, o.heading || 0); return true; },
    put(o) { if (S) { Object.assign(S, o); S.px = S.x; S.py = S.y; S.pz = S.z; floor(S.x, S.z, S.y + 1, Fl); S.agl = S.y - Fl.y; } },
    dispose() { if (wing) wing.dispose(); if (rig) rig.dispose(); wing = rig = null; void pool; },
  };
}
