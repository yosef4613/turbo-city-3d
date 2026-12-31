// r9-planes: מסוקי העבודה של העיר, בלי שחקן: אמבולנס (מנחת בית החולים), כיבוי (עף לשרפות של traffic/fire.js), חילוץ (סיור מעל הים והגבעות,
// עם כננת) ותובלה (מכולה תלויה בין הנמל לשדה התעופה). הטיסה: work_fly.js · מה שתלוי: work_fx.js · הדגמים: vehicles.air.actor.
// לכל מסוק: rest (על המשטח) → רשימת צעדים (go / hover / land) → חזרה. לכל היותר שלושה באוויר. לא בשבת. בלי שמירה: בטעינה כולם על המשטח.
// api: hold(type, on) — השחקן מטיס עכשיו את הדגם הזה בעבודה, והשני לא מופיע · bases() · state() · send(id) — יציאה מיד (בדיקות)
import { WORK_PADS, AIR } from '../../shared/air_plan.js';
import { isShabbat } from '../../shared/shabbat.js';
import { newHeli, fly, rest } from './work_fly.js';

const G = 3, PADS = WORK_PADS;
const TYPE = { medevac: 'heli_medevac', fire: 'heli_fire', rescue: 'heli_rescue', cargo: 'heli_cargo' };
// מקומות פתוחים שהאמבולנס נקרא אליהם, ומסלול הסיור של החילוץ (ים, חוף וגבעות)
const CALLS = [[3160, 3640], [2700, 1720], [1700, 720], [1300, 1000], [2380, 2870], [3380, 2050], [1500, 2080]];
const PATROL = [[1500, 3700], [760, 3150], [560, 2500], [640, 1900, 'hoist'], [420, 1350], [700, 900], [1700, 420, 'hills'], [2700, 700, 'hills'], [3000, 1700]];
const PORT = [1348, 2800], YARD = [1497, 3486], ROPE = 8.6;

export function createWork({ ctx, call, api }) {
  const A = () => { const v = api('vehicles'); return v && v.air && v.air.actor ? v.air : null; };
  const SEE_REST = 480; // מסוק שחונה על המשטח: רחוק מזה לא מצויר (באוויר — עד 1,500 מ')
  const eye = { on: false, x: 0, z: 0 }; // המצלמה בפריים האחרון
  const list = [], held = new Set(); let t = 0, built = false, fx = null, pads = null, buildT = 0;
  const water = (x, z) => !!call('world', 'isWater', x, z), level = () => call('world', 'waterLevel') || 0;
  const env = {
    ground(x, z) { const h = call('world', 'heightAt', x, z), w = level(); return water(x, z) ? Math.max(w, Number.isFinite(h) ? h : 0) : Number.isFinite(h) ? h : G; },
    ray(o, d, far) { const h = call('city', 'raycast', o, d, far); return h && Math.abs(h.normal.y) < 0.8 ? h.distance : Infinity; },
  };
  env.top = (x, z) => roof(x, z);
  const off = () => { const c = ctx.clock; return !!c && isShabbat(c.day, c.tod); };
  const fire = () => { const f = call('traffic', 'fire'); return f && f.spots9 ? f : null; };
  function roof(x, z) { const g = env.ground(x, z), h = call('city', 'raycast', { x, y: g + 260, z }, { x: 0, y: -1, z: 0 }, 260); return h && h.point ? Math.max(g, h.point.y) : g; }
  /** מקום פתוח ושטוח סביב נקודה (רדיוס r), או null */
  function open(x, z, r, reach = 90) {
    for (let k = 0; k < 60; k++) { const a = k * 2.4, q = Math.sqrt(k / 60) * reach, X = x + Math.sin(a) * q, Z = z + Math.cos(a) * q, g = env.ground(X, Z); if (water(X, Z)) continue; let ok = true;
      for (let i = 0; i < 9 && ok; i++) { const b = i * 0.785, m = i === 8 ? 0 : r, u = X + Math.sin(b) * m, v = Z + Math.cos(b) * m; if (water(u, v) || call('city', 'onRoad', u, v) || Math.abs(env.ground(u, v) - g) > 0.7 || Math.abs(roof(u, v) - g) > 0.8) ok = false; }
      if (ok && !(call('city', 'collidersNear', X, Z, r) || []).some((c) => X > c.minX - r && X < c.maxX + r && Z > c.minZ - r && Z < c.maxZ + r)) return { x: X, y: g, z: Z }; }
    return null;
  }
  /** המים הקרובים שאפשר לשאוב מהם */
  function dip(x, z) { for (let r = 40; r < 2600; r += 40) for (let i = 0, n = Math.max(8, Math.round(r / 25)); i < n; i++) { const a = i / n * 6.2832, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (!water(X, Z)) continue; let ok = true; for (let k = 0; k < 8 && ok; k++) ok = water(X + Math.sin(k * 0.785) * 16, Z + Math.cos(k * 0.785) * 16); if (ok && roof(X, Z) < level() + 1) return { x: X, y: level(), z: Z }; } return null; }

  function setup() {
    built = true;
    for (const id of Object.keys(TYPE)) {
      const p = id === 'medevac' ? null : PADS[id], H = newHeli(p ? p.x : 0, G + 0.16, p ? p.z : 0, Math.PI);
      list.push({ id, type: TYPE[id], H, pad: p ? { x: p.x, y: G + 0.16, z: p.z, h: Math.PI } : null, plan: [], i: 0, t: 0, next: { medevac: 45, cargo: 20, rescue: 90, fire: 3 }[id], n: 0, actor: null, hang: 0, span: 1, left: 0, hid: false, prev: { ...H } });
    }
    import('./work_fx.js').then((m) => { fx = { m, box: m.container(), sl: m.slings(), rope: m.cable(0.035), man: m.man(), hose: m.cable(0.11, '#1d2124') }; const S = call('render', 'scene'); for (const k of ['box', 'sl', 'rope', 'man', 'hose']) S.add(fx[k]); pads = m.padsMesh(Object.values(PADS).map((p) => ({ ...p, y: G + 0.08 })), { ...AIR.big, y: G + 0.045, nose: AIR.big.z + 12 }); pads.castShadow = false; S.add(pads); });
  }
  // המכולה: איפה היא נחה עכשיו (port / yard) או מי נושא אותה
  const load = { x: 0, y: 0, z: 0, h: 0, where: 'port', vx: 0, vz: 0, on: false };
  const go = (x, y, z, o = {}) => ({ k: 'go', x, y, z, ...o }), hover = (sec, o = {}) => ({ k: 'hover', sec, ...o }), land = (sec) => ({ k: 'land', sec });
  const home = (w) => [go(w.pad.x, w.pad.y + 5, w.pad.z, { h: w.pad.h }), { k: 'down', y: w.pad.y, home: true }];

  // ---------- התוכניות ----------
  const PLAN = {
    medevac(w) { const c = CALLS[(w.n * 3 + 1) % CALLS.length], s = open(c[0], c[1], 9); if (!s) return null; return [go(s.x, s.y + 6, s.z, { v: 62, h: 0 }), { k: 'down', y: s.y }, land(22), ...home(w)]; },
    rescue() { const out = []; for (let i = 0; i < PATROL.length; i++) { const [x, z, what] = PATROL[i], g = env.ground(x, z); if (what === 'hoist') out.push(go(x, g + 17, z, { v: 44 }), hover(26, { hoist: 15 })); else out.push(go(x, g + (what ? 70 : 42), z, { v: 46, pass: 70, cruise: g + (what ? 70 : 42) })); } return out.concat(home(this)); },
    cargo(w) { const from = load.where === 'port' ? w.port : w.yard, to = load.where === 'port' ? w.yard : w.port; if (!from || !to) return null; const y = 6.4 + ROPE + 0.3; return [go(from.x, from.y + y, from.z, { v: 50, h: 0 }), hover(5, { grab: true }), go(to.x, to.y + y + 3, to.z, { v: 34, h: 0, cruise: 95 }), { k: 'down', y: to.y + y, slow: true }, hover(4, { free: load.where === 'port' ? 'yard' : 'port' }), ...home(w)]; },
    fire(w, min = 0.25) { const f = fire(), s = f && f.spots9().find((q) => q.heat > min); if (!s) return null; const d = dip((s.x + w.H.x) / 2, (s.z + w.H.z) / 2) || dip(s.x, s.z); if (!d) return null; return [go(d.x, d.y + 6, d.z, { v: 60 }), hover(7, { suck: true }), { k: 'drop' }]; },
  };
  function dropAt(w) { const f = fire(), S = f ? f.spots9().filter((q) => q.heat > 0.02) : []; if (!S.length) return null; let x = 0, z = 0, y = -1e9; for (const s of S) { x += s.x; z += s.z; y = Math.max(y, s.y); } x /= S.length; z /= S.length; return { x, z, y: Math.max(roof(x, z), y) + 19 }; }

  function begin(w, plan) { w.force = false; w.plan = plan; w.i = 0; w.t = 0; w.mode = 'work'; w.n++; }
  function stepOne(w, dt) {
    const H = w.H; Object.assign(w.prev, H); w.t += dt;
    if (!w.pad) { const a = A(), p = a && a.pad('hospital'); if (!p) return; w.pad = { x: p.x, y: p.y, z: p.z, h: p.heading || 0 }; Object.assign(H, { x: p.x, y: p.y, z: p.z, h: w.pad.h }); }
    if (!w.plan.length) { // על המשטח
      rest(H, dt, w.warm > 0); if (w.warm > 0) { if (H.spool > 0.95 && (w.warm -= dt) <= 0) { w.warm = 0; const p = PLAN[w.id].call(w, w); if (p) begin(w, p); else w.next = 40; } return; }
      if (held.has(w.type) || off()) return;
      w.next -= dt; if (w.next > 0) return;
      if (w.id === 'fire') { const f = fire(); if (!f || !f.spots9().some((q) => q.heat > 0.25)) { w.next = 2; return; } } else if (!w.force && list.filter((q) => q.plan.length || q.warm > 0).length >= (lite ? 1 : 2)) { w.next = 12; return; }
      if (w.id === 'cargo' && !w.port) { w.port = open(PORT[0], PORT[1], 7, 120); w.yard = open(YARD[0], YARD[1], 7, 60); if (load.where === 'port' && w.port) Object.assign(load, w.port, { h: 0 }); if (!w.port || !w.yard) { w.next = 1e9; return; } }
      w.warm = 1.5; return;
    }
    const s = w.plan[w.i]; if (!s) { w.plan = []; return; } H.spool = 1; const nextStep = () => { w.i++; w.t = 0; w.suck = false; };
    switch (s.k) {
      case 'go': { const d = fly(H, s, dt, env); if (d < (s.pass || 1.6) && (s.pass || H.v < 1.2)) nextStep(); break; }
      case 'down': { const d = H.y - s.y; H.vx *= 1 - 3 * dt; H.vz *= 1 - 3 * dt; H.x += H.vx * dt; H.z += H.vz * dt; const v = Math.max(0.35, Math.min(s.slow ? 1.1 : 2.2, d * 0.5)); H.y = Math.max(s.y, H.y - v * dt); H.v = 0; H.pitch *= 1 - 2 * dt; H.roll *= 1 - 2 * dt; if (H.y <= s.y + 0.01) { if (s.home) { w.plan = []; w.next = { medevac: 210, cargo: 95, rescue: 260, fire: 3 }[w.id] + (w.n * 37) % 60; } else nextStep(); } break; }
      case 'land': rest(H, dt, true); if (w.t > s.sec) nextStep(); break;
      case 'hover': { rest(H, dt, true); H.y += Math.sin(t * 0.9) * 0.12 * dt; H.h += Math.sin(t * 0.5) * 0.02 * dt;
        if (s.grab && w.t > 2.5 && !load.on) { load.on = true; load.where = null; w.carry = true; }
        if (s.free && w.t > 1.5 && load.on) { load.on = false; load.where = s.free; load.y = env.ground(load.x, load.z); w.carry = false; }
        if (s.suck) { w.suck = true; const f = fire(); if (f && w.t > 1) f.air.spray(H.x, level(), H.z, dt); w.tank = 1; }
        if (s.hoist) w.hang = Math.max(0, Math.min(1, Math.min(w.t / 8, (s.sec - w.t) / 8))) * s.hoist;
        if (w.t > s.sec) { w.hang = 0; nextStep(); } break; }
      case 'drop': { // אל האש, מטיל, וחוזר לשאוב עד שהיא נגמרת
        const p = w.aim = dropAt(w) || w.aim; if (!p || (!dropAt(w) && !w.open)) { w.plan = home(w); w.i = 0; w.t = 0; break; }
        const d = fly(H, { ...p, v: 58 }, dt, env); if (!w.open) w.t = 0; if (d < 5) w.open = true;
        if (w.open) { const f = fire(); if (f && H.v < 12) f.air.drop(H.x, H.y - 0.5, H.z, H.vx, H.vz, env.ground(H.x, H.z) + 0.3, dt); w.tank = Math.max(0, w.tank - dt / 5.5); if (w.t > 5.5) { w.open = false; const n = PLAN.fire(w, 0.02); w.plan = n || home(w); w.i = 0; w.t = 0; } } break; }
      default: nextStep();
    }
    // השחקן בדרך למנחת של בית החולים: האמבולנס ממתין רחוק ולא יורד עליו
    if (s.home && w.id === 'medevac' && playerNear(w.pad, 60)) { fly(H, { x: w.pad.x + 70, y: w.pad.y + 40, z: w.pad.z + 70, v: 30 }, dt, env); w.i--; w.t = 0; }
  }
  function playerNear(p, r) { const v = call('player', 'vehicle'), a = v && A(), s = a && a.is(v) ? a.state(v) : null; return !!s && Math.hypot(s.x - p.x, s.z - p.z) < r; }
  // השחקן בעבודת אוויר שיעדה המנחת הזה (רופא, דם) — הקריאה פעם בשנייה
  let bt = -9, bv = false; function bound(p) { if (t - bt < 1) return bv; bt = t; const j = call('air', 'jobInfo'), q = j && [j.from, j.to].some((o) => o && Math.hypot(o.x - p.x, o.z - p.z) < 15); return (bv = !!q); }
  // ב-low וב-medium: מסוק עבודה אחד באוויר לכל היותר, ומעבר ל-SEE_AIR הוא לא מצויר. מסוק הכיבוי תמיד כרגיל
  const SEE_AIR = 600, light = () => { const q = call('render', 'quality'); return q === 'low' || q === 'medium'; }; let lite = false;
  const seeOf = (w) => (lite && w.id !== 'fire' ? SEE_AIR : 1500);
  // כמה צעדים בבת אחת: מסוק שחונה ולא מצויר — 10; באמצע קטע שיוט, רחוק מהמצלמה — 4, וכשהוא לא מצויר — 12. קרוב, ובכל פעולה אחרת — כל צעד
  function every(w) {
    if (!eye.on || !w.pad || (w.id === 'cargo' && load.on)) return 1; const H = w.H, d = Math.hypot(H.x - eye.x, H.z - eye.z);
    if (!w.plan.length) return !(w.warm > 0) && H.spool === 0 && d > SEE_REST + 220 ? 10 : 1;
    const s = w.plan[w.i]; return s && s.k === 'go' && d > 250 && Math.hypot(s.x - H.x, s.z - H.z) > 150 ? (d > seeOf(w) + 60 ? 12 : 4) : 1;
  }
  function update(dt0) {
    let dt = dt0; t += dt; if (!built) { if (A() && call('world', 'heightAt', 2000, 2000) != null) setup(); return; }
    for (const w of list) {
      if (held.has(w.type)) { if (w.plan.length || w.warm) reset(w); continue; }
      // רחוק: צעד אחד ארוך במקום כמה (every), קדימה בזמן, והציור עובר בין שתי הנקודות לאט (span, left) — התנועה חלקה ובלי פיגור
      if (w.left > 0) { w.left--; continue; }
      w.span = every(w); w.left = w.span - 1; dt = dt0 * w.span;
      if (w.id === 'medevac' && w.pad && !w.plan.length && !(w.warm > 0) && (playerNear(w.pad, 380) || bound(w.pad)) && !off()) { const s = open(CALLS[1][0], CALLS[1][1], 9); if (s) begin(w, PLAN.medevac.call(w, w) || home(w)); } // מפנה את המנחת לשחקן שמגיע
      stepOne(w, dt); if (w.id === 'cargo') swing(w, dt);
    }
  }
  function reset(w) { w.span = 1; w.left = 0; w.plan = []; w.warm = 0; w.next = 60; w.carry = w.open = w.suck = false; w.hang = 0; if (w.pad) Object.assign(w.H, newHeli(w.pad.x, w.pad.y, w.pad.z, w.pad.h)); if (w.id === 'cargo' && load.on) { load.on = false; load.where = 'yard'; if (w.yard) Object.assign(load, w.yard); } }
  // המכולה מתנדנדת אחרי המסוק (מטוטלת מרוסנת)
  function swing(w, dt) { if (!load.on) { load.vx = load.vz = 0; return; } const H = w.H, L = ROPE + 6.4, kx = (H.x - load.x) * 9.8 / L, kz = (H.z - load.z) * 9.8 / L; load.vx += (kx - (load.vx - H.vx) * 0.55) * dt; load.vz += (kz - (load.vz - H.vz) * 0.55) * dt; load.x += load.vx * dt; load.z += load.vz * dt; const dx = load.x - H.x, dz = load.z - H.z, d = Math.min(L * 0.6, Math.hypot(dx, dz)); load.y = Math.max(env.ground(load.x, load.z), H.y - Math.sqrt(L * L - d * d)); let dh = H.h - load.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); load.h += dh * Math.min(1, dt * 0.6); }

  // ---------- ציור ----------
  const P = {}; let snd = null, ft = 0;
  const lerpA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  function frame(alpha, real) {
    if (!built || !fx) return; const cam = call('render', 'camera'); if (!cam) return; const E = cam.matrixWorld.elements, cx = E[12], cy = E[13], cz = E[14], night = call('render', 'isNight') ? 1 : 0; ft += real; buildT -= real; eye.on = true; eye.x = cx; eye.z = cz; lite = light();
    pads.visible = Math.hypot(cx - 2600, cz - 3465) < 620; let nd = 1e9, nw = null, dtr = Math.min(0.1, real), seenLoad = false, hose = false, man = false, rope = false;
    for (const w of list) {
      if (!w.pad) continue; const H = w.H, q = w.prev, k = (w.span - 1 - w.left + alpha) / w.span; P.x = q.x + (H.x - q.x) * k; P.y = q.y + (H.y - q.y) * k; P.z = q.z + (H.z - q.z) * k; P.h = lerpA(q.h, H.h, k); P.pitch = H.pitch; P.roll = H.roll; P.spool = H.spool; P.v = H.v;
      const d = Math.hypot(P.x - cx, P.y - cy, P.z - cz), rests = !w.plan.length && !(w.warm > 0); if (!w.actor && d < (rests ? SEE_REST + 200 : seeOf(w))) { const a = A(); w.actor = a && a.actor(w.type, LOOK[w.id]); }
      const far = rests ? d > SEE_REST + 200 : d > seeOf(w) + 20 || (lite && w.id !== 'fire' && d > 60 && aside(E, P.x - cx, P.y - cy, P.z - cz, d)); if (w.actor && !(far && w.hid)) { w.hid = far; P.low = d < 1600 && H.y - env.ground(H.x, H.z) < 40; w.actor.set(P, dtr, { d, night, t: ft, show: !held.has(w.type) && !far && (!rests || d < SEE_REST), may: buildT <= 0 }); if (w.actor.ready() && !w.made) { w.made = true; buildT = 0.6; } }
      if (d < nd && H.spool > 0.2 && !held.has(w.type)) { nd = d; nw = w; }
      const vis = w.actor && w.actor.ready() && d < Math.min(700, seeOf(w) + 20) && !held.has(w.type);
      if (w.id === 'cargo' && w.port) { seenLoad = Math.hypot(load.x - cx, load.z - cz) < 800 && !(load.on && d > seeOf(w) + 20); if (load.on && vis) { rope = true; hang(fx.rope, P.x, P.y + 0.6, P.z, load.x, load.y + 6.4, load.z); fx.sl.position.set(load.x, load.y + 6.4, load.z); fx.sl.rotation.y = -load.h; } }
      if (w.id === 'fire' && w.suck && vis) { hose = true; const f = Math.sin(P.h), g = -Math.cos(P.h); fx.hose.position.set(P.x + f * 0.4, P.y + 0.3, P.z + g * 0.4); fx.hose.scale.set(1, Math.max(0.1, Math.min(1, w.t)) * (P.y - level() + 0.7), 1); }
      if (w.id === 'rescue' && w.hang > 0.2 && vis) { man = true; const o = SIDE(P, 1.75, -0.2), y = P.y + 2.6, sw = Math.sin(ft * 1.1) * 0.02 * w.hang; hang(fx.rope, o.x, y, o.z, o.x + sw, y - w.hang, o.z + sw); rope = true; fx.man.position.set(o.x + sw, y - w.hang, o.z + sw); fx.man.rotation.y = -P.h + Math.sin(ft * 0.4) * 0.8; }
    }
    fx.box.visible = seenLoad; if (seenLoad) { fx.box.position.set(load.x, load.y, load.z); fx.box.rotation.y = -load.h; } fx.sl.visible = rope && load.on; fx.rope.visible = rope; fx.hose.visible = hose; fx.man.visible = man;
    // הרעש: המסוק הקרוב בלבד
    if (nw && nd < 420) { const v = Math.min(1, nw.H.spool) * 0.85; if (!snd) snd = call('audio', 'play', 'heli', { loop: true, x: nw.H.x, y: nw.H.y, z: nw.H.z, volume: v, ref: 26, max: 430 }) || null; else call('audio', 'move', snd, nw.H.x, nw.H.y, nw.H.z); } else if (snd) { call('audio', 'stop', snd); snd = null; }
  }
  // הרבה מחוץ לתמונה (מעל 63 מעלות מכיוון המבט): לא מצויר ולא מונפש
  const aside = (E, x, y, z, d) => -(E[8] * x + E[9] * y + E[10] * z) < 0.45 * d;
  const SIDE = (p, x, z) => { const c = Math.cos(p.h), s = Math.sin(p.h); return { x: p.x + x * c - z * s, z: p.z + x * s + z * c }; };
  function hang(m, x0, y0, z0, x1, y1, z1) { const dx = x1 - x0, dy = y0 - y1, dz = z1 - z0, L = Math.hypot(dx, dy, dz); m.position.set(x0, y0, z0); m.scale.set(1, L, 1); m.rotation.set(Math.atan2(-dz, dy), 0, Math.atan2(dx, Math.hypot(dy, dz))); }
  const LOOK = { medevac: { logo: 'none' }, fire: { logo: 'none' }, rescue: { logo: 'none' }, cargo: { logo: 'turbo' } };
  return {
    update, frame, dip, open, roof, fx: () => fx, PADS,
    // לצילומים (tests/air/work_shots.mjs)
    open9: () => list.some((w) => w.open), ready9: (id) => { const w = list.find((q) => q.id === id); return !!(w && fx && w.actor && w.actor.ready()); }, pose9: (id) => ({ ...list.find((q) => q.id === id).H }),
    hold(type, on) { if (on) held.add(type); else held.delete(type); },
    send(id) { const w = list.find((q) => q.id === id); if (!w || w.plan.length) return false; w.next = 0; w.force = true; return true; },
    state: () => list.map((w) => ({ id: w.id, mode: w.plan.length ? (w.plan[w.i] || {}).k || 'end' : w.warm > 0 ? 'warm' : 'rest', i: w.i, n: w.n, x: Math.round(w.H.x), y: Math.round(w.H.y * 10) / 10, z: Math.round(w.H.z), v: Math.round(w.H.v), tank: w.tank || 0, load: w.id === 'cargo' ? load.where || 'air' : undefined })),
    reset() { for (const w of list) reset(w); }, dispose() { if (snd) call('audio', 'stop', snd); for (const w of list) if (w.actor) w.actor.dispose(); if (fx) for (const m of [fx.box, fx.sl, fx.rope, fx.man, fx.hose, pads]) { m.removeFromParent(); m.geometry.dispose(); } },
  };
}
