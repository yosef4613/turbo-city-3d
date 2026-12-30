// משימה 1 — הטנדר של זאב נתקע בדרך: מאבד כוח, אדים מהמכסה, עוצרים בצד, יוצאים, ומתקנים עם המפתח השוודי.
//   { type: 'breakdown', vehicle, lines? } — הכוח נגמר תוך כדי נסיעה; השחקן מכוון ועוצר; יוסף יוצא לבד.
// התוספות: מכסה המנוע נפתח (effect 'hood'), והאדים נגמרים והמנוע מתניע (effect 'start').
import * as THREE from 'three';
import { addFx, removeFx, box, cyl, mat, groundY } from '../jobs/fx.js';
import { registerProps, makeProp } from './props.js';
import { npcOf, player, openHood, carPoint, standAt, clamp, D } from './ch1_kit.js';

// מפתח שוודי: ידית אדומה, לסת מתכווננת
registerProps({
  wrench: () => {
    const g = new THREE.Group();
    const st = mat('#b9bec4', { m: 0.85, r: 0.3 }), rd = mat('#b3281e', { r: 0.5 });
    const h = box(0.036, 0.2, 0.016, rd); h.position.y = 0.1; g.add(h);
    const n = box(0.03, 0.06, 0.014, st); n.position.y = 0.22; g.add(n);
    const j1 = box(0.03, 0.075, 0.018, st); j1.position.set(-0.024, 0.275, 0); g.add(j1);
    const j2 = box(0.02, 0.05, 0.018, st); j2.position.set(0.028, 0.275, 0); g.add(j2);
    const w = cyl(0.012, 0.02, st); w.rotation.z = Math.PI / 2; w.position.set(0.012, 0.235, 0.004); g.add(w);
    return { group: g, size: [0.09, 0.32, 0.02], height: 0.32, dispose() {} };
  },
});

let hood = null; // { h, k, want, fx, vid }
function hoodFor(E, vid, color) {
  if (hood && hood.vid === vid) return hood;
  hoodOff();
  const h = openHood(E, vid, color);
  if (!h) return null;
  hood = { h, k: 0, want: 0, vid, fx: null };
  hood.fx = addFx({ frame(dt) { const o = hood; if (!o) return; o.k += clamp(o.want - o.k, -dt * 1.8, dt * 1.4); o.h.set(o.k); if (!o.want && o.k <= 0) hoodOff(); } });
  return hood;
}
function hoodOff() { if (!hood) return; removeFx(hood.fx); hood.h.dispose(); hood = null; }

const breakdown = {
  enter(M, s, st, E) {
    st.vid = E.ensureRole(M, s.vehicle || 'pickup_old', null);
    st.req = { role: s.vehicle || 'pickup_old' };
    st.phase = 'sputter'; st.t = 0;
    const V = E.api('vehicles');
    if (V.setSteam) V.setSteam(st.vid, true);
    E.play('pop');
    if (s.say0) E.say(M, s.say0);
  },
  tick(M, s, st, E, dt) {
    const p = E.pos(), V = E.api('vehicles');
    st.t += dt;
    if (!p.vid) return 'done';
    const v = V.get(p.vid);
    const c = { throttle: 0, brake: 0, steer: 0, keys: 1 };
    const I = E.input || null;
    if (I) { c.steer = I.axis('x'); c.brake = I.down('down') ? 1 : 0; }
    // הכוח מגמגם שתי שניות ואז נגמר; אחרי 5 שנ' הטנדר נעצר גם בלי בלם
    if (st.phase === 'sputter') {
      c.throttle = Math.sin(st.t * 17) > 0.2 ? 0.5 : 0;
      if (Math.floor(st.t / 0.7) !== st.pops) { st.pops = Math.floor(st.t / 0.7); E.play('pop'); }
      if (st.t > 2) { st.phase = 'dead'; E.play('blowoff'); M.dirty = true; }
    } else if (st.t > 5) c.brake = Math.max(c.brake, 0.35);
    const kmh = Math.abs(v ? v.speed : 0) * 3.6;
    if (st.phase === 'dead' && kmh < 5) { c.brake = 1; c.handbrake = 1; c.keys = 0; } // נעצר לגמרי (S לא הופך לרוורס)
    V.setControls(p.vid, c);
    if (st.phase === 'dead' && kmh < 1.5) {
      st.still = (st.still || 0) + dt;
      if (st.still > 0.7) { player(E).exit(); return 'done'; }
    }
    return null;
  },
  target: () => null,
  objective(M, s, st) { return st.phase === 'dead' ? s.objective : s.objective0 || 'משהו לא בסדר במנוע…'; },
  exit() {},
};

// { type: 'radio_start' } — המנוע מת עד שמדליקים את הרדיו ("בלי מרדכי בבוקר, הטנדר הזה לא מסכים להתניע")
const radio_start = {
  enter(M, s, st, E) {
    st.phase = 'dead'; st.t = 0;
    try { E.api('audio').setStation('off'); } catch { /* */ }
  },
  tick(M, s, st, E, dt) {
    const p = E.pos(), V = E.api('vehicles'), A = E.api('audio');
    st.t += dt;
    if (!p.vid) return null;
    const I = E.input;
    if (st.phase === 'dead') {
      // מנסים גז — המצת מכחכח ולא קורה כלום
      V.setControls(p.vid, { brake: 1, handbrake: 1 });
      if (I && I.down('up') && st.t - (st.last || 0) > 1.4) { st.last = st.t; E.play('gearShift'); st.tries = (st.tries || 0) + 1; }
      if (!st.said && st.t > 0.8) { st.said = true; E.say(M, { kind: 'scene', lines: s.lines }); }
      const on = A.station && A.station();
      if (on && on !== 'off') { st.phase = 'roar'; st.t = 0; if (on !== 'kol_turbo') { try { A.setStation('kol_turbo'); } catch { /* */ } } E.play('tuning'); E.play('gearShift'); M.dirty = true; }
      return null;
    }
    V.setControls(p.vid, { throttle: 0.15, brake: 1, handbrake: 1 });
    return st.t > 1.1 ? 'done' : null;
  },
  target: () => null,
  objective(M, s, st) { return st.phase === 'dead' ? 'R — הדלק את הרדיו' : 'הופה! הוא מתניע!'; },
  exit() {},
};

const truckOf = (M, E) => E.ensureRole(M, 'pickup_old', null);
// זאב עומד ליד המנוע, בצד הנוסע
function zeevAtHood(M, E, vid) {
  const p = carPoint(E, vid, 1.35, 2.75), f = carPoint(E, vid, 0, 2.2);
  if (p) standAt(E, 'zeev', p.x, p.z, f);
}
function steam(M, E, on) { const V = E.api('vehicles'), vid = truckOf(M, E); if (V.setSteam) V.setSteam(vid, on); return vid; }

export const HANDLERS = { breakdown, radio_start };
// הפתיחה: זאב והטנדר עומדים בדיוק איפה שראו אותם בסרט (data/opening/film.json, שוט terminal)
const ZEEV0 = { x: 1889.5, z: 3354.4 }, TRUCK0 = { x: 1895, z: 3350.8, heading: 1.5708 };
function stage0(M, E) {
  const V = E.api('vehicles');
  if (!M.vehicles.pickup_old || !V.get(M.vehicles.pickup_old)) {
    const near = V.nearest(TRUCK0.x, TRUCK0.z, 9, (v) => /pickup/.test(v.type) && v.driver !== 'ai');
    const vid = near || E.ensureRole(M, 'pickup_old', { x: TRUCK0.x, z: TRUCK0.z });
    if (vid) { M.vehicles.pickup_old = vid; if (!near) V.teleport(vid, TRUCK0); }
  }
  const N = npcOf(E), p = E.pos();
  if (N && (!N.get('zeev') || D(N.get('zeev'), ZEEV0) > 4)) N.spawn('zeev', { ...ZEEV0, heading: Math.atan2(p.x - ZEEV0.x, -(p.z - ZEEV0.z)) });
  return N;
}

// "תחפש את האיש היחיד שמחזיק מפתח שוודי": המפתח באמת ביד של זאב, עד שנפגשים
function swedish(st, E, on) {
  const N = npcOf(E);
  if (on) {
    if (st.key || !N || !N.hold || !N.get('zeev')) return;
    const p = makeProp('wrench', {}), g = p.group; g.rotation.x = Math.PI; g.position.set(0, 0.03, 0); // הידית בכף היד, הלסת בולטת קדימה
    if (N.hold('zeev', g) !== false) st.key = g;
  } else if (st.key) { try { if (N) N.hold('zeev', null); } catch { /* */ } st.key.removeFromParent(); st.key = null; }
}
export const HOOKS = {
  'm01.s1': {
    enter(M, s, st, E) { stage0(M, E); st.wv = 0; swedish(st, E, true); },
    tick(M, s, st, E, dt) {
      const N = npcOf(E), p = E.pos();
      if (N && N.get('zeev')) { N.lookAt('zeev', p.x, null, p.z); const far = D(p, ZEEV0) > 6; if (far !== st.far) { st.far = far; if (N.wave) N.wave('zeev', far); } }
      return null;
    },
    exit(M, s, st, E) { E.hush(M); swedish(st, E, false); { const P = E.api('player'); if (P && P.phoneCall) P.phoneCall(0); } /* נפגשו: הטלפון יורד מהאוזן */ const N = npcOf(E); if (N && N.wave && N.get('zeev')) N.wave('zeev', false); }, // נפגשו — הטלפון נסגר
  },
  'm01.s2': { enter(M, s, st, E) { stage0(M, E); } },
  // פותחים את המכסה (install קצר), מדברים מול הים, ומהדקים
  'm01.s5': {
    enter(M, s, st, E) { const vid = steam(M, E, true); st.vid = vid; const h = hoodFor(E, vid); if (h) h.want = 0; st.zt = 0; },
    tick(M, s, st, E, dt) { st.zt += dt; if (st.zt > 1.2 && !st.zdone) { st.zdone = true; zeevAtHood(M, E, st.vid); } if (hood && st.prog > 0) hood.want = clamp(st.prog / (s.seconds || 1), 0, 1); return null; },
    exit(M, s, st, E) { if (hood) hood.want = 1; E.play('clank'); },
  },
  'm01.s6': {
    enter(M, s, st, E) { const vid = steam(M, E, true); const h = hoodFor(E, vid); if (h) { h.want = 1; h.k = Math.max(h.k, 0.98); } },
    // "האי ההוא, עם המגדל" — הבמאי (scenes.js) מראה אותו מהמים, לפי act.shot שבשורה
  },
  'm01.s7': {
    enter(M, s, st, E) { const vid = steam(M, E, true); st.vid = vid; const h = hoodFor(E, vid); if (h) { h.want = 1; h.k = Math.max(h.k, 0.98); } st.tk = 0; if (npcOf(E) && !npcOf(E).get('zeev')) zeevAtHood(M, E, vid); },
    tick(M, s, st, E, dt) { if (st.holding) { st.tk -= dt; if (st.tk <= 0) { st.tk = 0.55; E.play('clank'); } } return null; },
    exit(M, s, st, E) { steam(M, E, false); if (hood) hood.want = 0; E.play('tuning'); },
  },
  'm01.s8': { enter(M, s, st, E) { steam(M, E, false); if (hood) hood.want = 0; } },
};
