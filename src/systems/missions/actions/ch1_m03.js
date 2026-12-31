// משימה 3 — השלט: באמצע הדרך הרצועה משתחררת והשלט מחליק בארגז. עוצרים, יורדים ומהדקים, והשעון ממשיך לרוץ.
//   על deliver עם prop: "strap": { "at": 0.55, "seconds": 2.2, "say": {kind, lines} } — החלק מהדרך שנשאר כשהרצועה משתחררת.
import { box, mat, addFx, removeFx } from '../jobs/fx.js';
import { trunkStand } from '../jobs/delivery.js';
import { REAL } from './real.js';
import { trunkPointOf, shutTrunk } from '../jobs/delivery.js';
import { player, specOf, carPoint, D, clamp, headingOf } from './ch1_kit.js';

const rear = (E, vid) => trunkStand(E, vid); // ליד התא: מאחור, או מקדימה כשהמנוע מאחור
function straps(E, st) {
  const V = E.api('vehicles'), obj = V.object3d && V.object3d(st.vid), p = st.rp.list[0];
  if (!obj || !p || st.belts) return;
  st.belts = [-0.42, 0.42].map((dx) => {
    const b = box(0.06, 0.02, 0.34, mat('#f2b01e', { r: 0.6 }));
    b.position.set(p.group.position.x + dx, p.group.position.y + (p.height || 0.5) * p.group.scale.y + 0.02, p.group.position.z);
    obj.add(b);
    return b;
  });
}
// מחברים את השלט לחשמל: הוא מהבהב פעמיים ונדלק. אחרי טעינה באמצע — תולים אותו שוב במקום שלו
function hung(M, E) {
  const c = REAL.rt(E), d = M.def.steps.find((x) => x.prop && x.prop.kind === 'sign'); let p = c.placed.find((q) => q.kind === 'sign' && q.light);
  if (!p && d) { p = REAL.makeProp('sign', d.prop); p.kind = 'sign'; c.props.add(p); REAL.placeAt(c, p, d.prop.at); p.open(1); p.state = 'placed'; c.placed.push(p); }
  return p || null;
}
function glow(E, sign) {
  let t = 0; const q = sign.group.position, h = -sign.group.rotation.y, P = player(E); let rung = false; const fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
  const cam = (k) => P.cameraCut({ x: q.x + fx * (3.6 - 0.5 * k) + rx * 1.1, y: q.y + 1.7, z: q.z + fz * (3.6 - 0.5 * k) + rz * 1.1, lx: q.x - rx * 0.25, ly: q.y + 2.05, lz: q.z - rz * 0.25, fov: 46 });
  const f = addFx({ frame(dt) {
    t += Math.min(0.05, dt || 0.016); const on = !!sign.group.parent;
    if (on) sign.light(t < 0.1 ? 0.7 : t < 0.35 ? 0.1 : t < 0.45 ? 0.8 : t < 0.7 ? 0.2 : 1);
    if (on && t > 0.05) cam(Math.min(1, t / 3));
    if (on && !rung && t >= 0.7) { rung = true; E.play('ding'); }
    if (t >= 3.2 || !on) { removeFx(f); P.cameraCut(null); }
  } });
}
export const HOOKS = {
  'm03.s2': {
    enter(M, s, st, E) { st.sign = hung(M, E); },
    tick(M, s, st, E) { if (st.sign && st.lit && !st.shone) { st.shone = true; glow(E, st.sign); } return null; },
    objective: (M, s, st) => (st.shone ? 'השלט דולק!' : null),
  },
  '*': {
    tick(M, s, st, E, dt) {
      if (!s.strap || !st.rp || st.phase !== 'drop' || st.strapped) return null;
      const p = E.pos(), pr = st.rp.list[0];
      const left = st.drop ? D(p, st.drop) / (st.d0 || 1) : 0;
      if (!st.loose) {
        if (left > (s.strap.at || 0.55) || !p.vid || p.kmh < 20) return null;
        st.loose = 0.001; st.base0 = { x: pr.group.position.x, r: pr.group.rotation.y, z: pr.group.rotation.z };
        E.play('clank');
        if (s.strap.say) E.say(M, s.strap.say);
        M.dirty = true;
      }
      if (st.phase0 !== 'tie') {
        // השלט מחליק ומתנדנד לפי ההיגוי והמהירות
        st.loose += dt;
        const v = E.vehicle(p.vid || st.vid), sp = v ? Math.abs(v.speed || 0) : 0, k = Math.min(1, st.loose / 1.5) * clamp(sp / 9, 0.12, 1);
        pr.group.position.x = st.base0.x + Math.sin(st.loose * 2.6) * 0.17 * k;
        pr.group.rotation.y = st.base0.r + Math.sin(st.loose * 3.4) * 0.16 * k;
        pr.group.rotation.z = st.base0.z + Math.sin(st.loose * 5.2) * 0.05 * k;
        if ((st.ck = (st.ck || 0) + dt) > 1.5 && k > 0.4) { st.ck = 0; E.play('clank'); }
        if (st.drop && D(p, st.drop) < 60) { st.strapped = true; E.notify('הגענו, אבל השלט קיבל שריטה', { kind: 'warn' }); return null; }
        if (p.vid && p.kmh < 4) { st.phase0 = 'tie'; st.req = { foot: true }; M.dirty = true; } else { const l = s.time - (M.t - st.t0); if (s.time && l <= 0) return { fail: 'time' }; return 'wait'; }
      }
      // ברגל, מאחורי הרכב
      const at = rear(E, st.vid);
      if (!at) { st.strapped = true; return null; }
      trunkPointOf(E, st.vid); // התא נפתח כשמגיעים להדק
      if (p.vid && p.kmh > 6) { st.phase0 = null; st.req = null; return 'wait'; } // נסע שוב בלי להדק
      st.tieNear = !p.vid && D(p, at) < 2.3;
      if (st.tying && st.tieNear && (st.tieAuto || E.actionDown())) {
        st.tie = (st.tie || 0) + dt;
        const k = clamp(st.tie / (s.strap.seconds || 2.2), 0, 1);
        pr.group.position.x += (st.base0.x - pr.group.position.x) * Math.min(1, dt * 5);
        pr.group.rotation.y += (st.base0.r - pr.group.rotation.y) * Math.min(1, dt * 5);
        pr.group.rotation.z = st.base0.z;
        if (k > 0.45) straps(E, st);
        if (Math.floor(st.tie * 4) !== st.tk) { st.tk = Math.floor(st.tie * 4); E.play('gearShift'); M.dirty = true; }
        if (k >= 1) { shutTrunk(E, st.vid); st.strapped = true; st.tying = false; player(E).setAction(null); st.req = { vehicle: true, vid: st.vid }; E.play('clank'); E.notify('קשור חזק — לדרך', { kind: 'ok' }); M.dirty = true; return null; }
      } else if (st.tying) { st.tying = false; player(E).setAction(null); M.dirty = true; }
      const left2 = s.time ? s.time - (M.t - st.t0) : 1;
      return left2 <= 0 ? { fail: 'time' } : 'wait';
    },
    interact(M, s, st, E) {
      if (!s.strap || st.phase0 !== 'tie' || st.strapped || !st.tieNear) return false;
      const p = E.pos(), v = E.vehicle(st.vid);
      st.tying = true; st.tieAuto = !E.actionDown();
      if (v) player(E).teleport(p.x, p.z, headingOf(v.x - p.x, v.z - p.z));
      player(E).setAction('work');
      return true;
    },
    target(M, s, st, E) {
      if (!s.strap || st.phase0 !== 'tie' || st.strapped) return null;
      const at = rear(E, st.vid);
      return st.tieNear || !at ? false : { x: at.x, z: at.z, radius: 1.3, label: 'הארגז' };
    },
    objective(M, s, st) {
      if (!s.strap || !st.loose || st.strapped) return null;
      if (st.phase0 !== 'tie') return 'השלט מחליק! עצור בצד והדק אותו';
      return !st.tieNear ? 'לך אל הארגז מאחור' : st.tying ? `מהדק את הרצועה… ${Math.round(((st.tie || 0) / (s.strap.seconds || 2.2)) * 100)}%` : 'F — החזק: הדק את הרצועה';
    },
    exit(M, s, st, E) { if (st.belts) for (const b of st.belts) b.removeFromParent(); if (st.tying) player(E).setAction(null); },
  },
};
