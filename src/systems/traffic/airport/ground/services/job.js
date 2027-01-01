// עבודת "שירותי קרקע": השחקן נוהג באחד הכלים
import { standOriginZ } from '../../layout.js';
import { planFor } from '../plan.js';
import { wrapA, dAng } from './util.js';

export function createJob(G) {
  const { ZR, C, tas, stats, drive, legsOf, dispatch } = G;
  // ---------- עבודת "שירותי קרקע": השחקן נוהג באחד הכלים ----------
  // claim(kind) — בוחר מטוס אמיתי שצריך עכשיו את השירות ושומר אותו לשחקן (הכלי האוטומטי לא נשלח):
  //   'fuel' — לתדלק (המכלית מול הכנף), 'bags' — לפרוק מזוודות לעגלות ולהביא לדלת הכבודה, 'push' — לדחוף מטוס מהשער.
  // player(pose) — בכל צעד מהמשימה: { x, z, h, v } של הרכב של השחקן; מחזיר { phase, pct, target, pose? }.
  //   phase: 'drive' (לנסוע ליעד) → 'work' (תדלוק / פריקה) → 'deliver' (מזוודות לדלת) / 'wait' (הגורר מחכה לאישור)
  //   → 'hooked' (הגורר צמוד לגלגל האף — pose: איפה הרכב צריך להיות) → 'done'.  release() — ביטול (הכלי האוטומטי חוזר לעבודה).
  let PJ = null;
  const pending = new Map();   // plane.id → { name, kind } — שירות שהשחקן לקח למטוס שעוד לא הגיע לעמדה
  const KIND_OF = { fuel: 'fuel', bags: 'train', push: 'push' };
  // opts.now — רק מה שקורה בקרוב: מטוס חונה, או כזה שכבר נוחת / מסיע לעמדה (עד ~2.5 דקות; לא אחד שעוד בגישה).
  //   r8-story-c: "רק חונה" השאיר לשחקן כמעט תמיד דחיפה — מטוס מגיע כל ~5.5 דקות, והכלי האוטומטי יוצא אליו מיד
  const onRoad = (v) => v.state === 'drive' && v.z > ZR - 4;   // הכלי האוטומטי עוד בכביש השירות — אפשר להחזיר אותו לחניון
  function claim(kind, opts) {
    if (PJ) release();
    const name = kind === 'bags' ? 'unload' : kind;
    let best = null;
    for (const ta of tas.values()) {
      if (ta.gone || ta.player || ta.done[name]) continue;
      const p = ta.plane;
      if (kind === 'push') {
        if (p.phase !== 'parked' || !ta.ready) continue;
        if (ta.push && ta.push.state !== 'drive' && ta.push.state !== 'pivot' && ta.push.state !== 'hooked') continue;
        const sc = (ta.pushReq ? 1e6 : 0) + p.t;   // מי שכבר ממתין לגורר — קודם
        if (!best || sc > best.sc) best = { ta, sc };
        continue;
      }
      const sv = ta.P.svc[name]; if (!sv || (ta.veh[name] && !onRoad(ta.veh[name]))) continue;
      if (p.phase !== 'parked' && p.phase !== 'docking') continue;
      const wait = sv.at - ta.t;              // עוד כמה שנ׳ השירות מתחיל
      if (wait < -20 || wait > 260) continue;
      const sc = -Math.abs(wait - 60);
      if (!best || sc > best.sc) best = { ta, sc };
    }
    // אין מטוס חונה שצריך את השירות עכשיו — מטוס שבדרך לעמדה (בגישה / בהסעה): השחקן מחכה לו ליד העמדה
    if (!best && kind !== 'push' && G.planes) {
      const soon = opts && opts.now ? ['flare', 'rollout', 'taxi_in'] : ['approach', 'flare', 'rollout', 'taxi_in'];
      let arr = null;
      for (const p of G.planes) {
        if (!p.stand || tas.has(p.id) || !soon.includes(p.phase)) continue;
        if (pending.has(p.id)) continue;
        const P0 = planFor(p.stand, p.type, standOriginZ(p.stand, p.type), C);
        if (!P0.svc[name]) continue;
        const sc = p.phase === 'taxi_in' ? 3 : p.phase === 'approach' ? 1 : 2;
        if (!arr || sc > arr.sc) arr = { p, P0, sc };
      }
      if (!arr) return null;
      const sv0 = arr.P0.svc[name], pos0 = sv0.pos;
      pending.set(arr.p.id, { name, kind });
      PJ = { kind, name, ta: null, plane: arr.p, phase: 'drive', t: 0, target: { ...(sv0.wait || { x: pos0.x, z: pos0.z, h: pos0.h }) }, veh: null, trail: [], pct: 0, wait: true };
      PJ.veh = { id: 'GP' + G.nextId(), kind: KIND_OF[kind], player: true, ta: null, sv: sv0, name, legs: [], x: pos0.x, z: pos0.z, h: pos0.h, v: 0, state: 'player', anim: { lift: 0, ramp: 0, hose: 0, pivot: 0, doors: 0 }, carts: kind === 'bags' ? [0, 0] : [], scale: sv0.scale || 1, crew: [], t: 0 };
      const s0 = arr.p.stand;
      return { kind, plane: arr.p.id, type: arr.p.type, stand: s0.id, standName: s0.name, gate: s0.gate || null, target: { ...PJ.target }, arriving: true,
        door: { x: C.bagDoor.x, z: C.bagDoor.z + 3 }, depot: { x: C.gate.x, z: C.gate.z - 18, h: Math.PI } };
    }
    if (!best) return null;
    const ta = best.ta, sv = ta.P.svc[name];
    // הכלי האוטומטי שכבר בדרך — חוזר לחניון דרך כביש השירות
    const old = ta.veh[name]; if (old) { if (kind === 'push') ta.push = null; ta.veh[name] = null; old.ta = null; old.state = 'leave'; drive(old, legsOf([{ pts: [[old.x, old.z], [old.x, ZR], [C.gate.x - 6, ZR]], r: 4 }]), () => { old.state = 'gone'; }); }
    ta.player = { name, kind };
    // דחיפה: הסדים והקונוסים נאספים כבר עכשיו, ולא רק כשהמגדל בוחר את המטוס — השחקן לא מחכה מחובר
    if (kind === 'push' && !ta.pushReq) { ta.pushReq = true; ta.tReq = G.simT; G.rampAgent(ta, 'clear'); }
    const pos = sv.pos;
    PJ = { kind, name, ta, phase: kind === 'push' && !ta.pushReq ? 'drive' : 'drive', t: 0, target: { x: pos.x, z: pos.z, h: pos.h }, veh: null, trail: [], pct: 0 };
    const veh = { id: 'GP' + G.nextId(), kind: KIND_OF[kind], player: true, ta, sv, name, legs: [], x: pos.x, z: pos.z, h: pos.h, v: 0, state: 'player', anim: { lift: 0, ramp: 0, hose: 0, pivot: 0, doors: 0 }, carts: kind === 'bags' ? [0, 0] : [], scale: sv.scale || 1, crew: [], t: 0 };
    PJ.veh = veh;
    const s = ta.stand;
    return { kind, plane: ta.id, type: ta.type, stand: s.id, standName: s.name, gate: s.gate || null, target: { ...PJ.target },
      door: { x: C.bagDoor.x, z: C.bagDoor.z + 3 }, depot: { x: C.gate.x, z: C.gate.z - 18, h: Math.PI } };
  }
  function release() {
    if (!PJ) return;
    if (PJ.plane) pending.delete(PJ.plane.id);
    const ta = PJ.ta;
    if (ta && ta.player) {
      ta.player = null;
      // השירות לא נעשה — הכלי האוטומטי יוצא מיד (אם עוד צריך)
      if (!ta.gone && !ta.done[PJ.name] && PJ.name !== 'push') { const sv = ta.P.svc[PJ.name]; if (sv) dispatch(ta, PJ.name, sv); }
      else if (!ta.gone && PJ.name === 'push' && ta.pushReq && !ta.push && ta.plane.phase === 'parked') G.push.sendTug(ta);   // השחקן ויתר — גורר אוטומטי בא במקומו
      if (PJ.name === 'unload' && PJ.veh && PJ.veh.carts) { /* המזוודות שכבר ירדו נשארות */ }
    }
    PJ = null;
  }
  function stepPlayer(pose, dt) {
    if (!PJ) return null;
    const P = PJ, v = P.veh, ta = P.ta;
    P.t += dt;
    if (pose && P.phase !== 'hooked') {
      v.x = pose.x; v.z = pose.z; v.h = pose.h; v.v = pose.v || 0;
      // עקבות (לעגלות שנגררות אחרי הטרקטור)
      const last = P.trail[P.trail.length - 1];
      if (!last || Math.hypot(last.x - v.x, last.z - v.z) > 0.4) { P.trail.push({ x: v.x, z: v.z, h: v.h, s: last ? last.s + Math.hypot(last.x - v.x, last.z - v.z) : 0 }); if (P.trail.length > 200) P.trail.shift(); }
      v.trail = { pts: P.trail, s0: 0 }; v.ts = P.trail.length ? P.trail[P.trail.length - 1].s : 0;
    }
    if (!ta) {   // המטוס עוד בדרך לעמדה — מחכים לו (הזמן לא רץ)
      if (!P.plane || P.plane.phase === 'gone' || !P.plane.stand) { P.phase = 'done'; P.lost = true; return { phase: 'lost', pct: 0, target: P.target, plane: P.plane ? P.plane.id : null, planePhase: 'gone', wait: true }; }
      return { phase: P.phase, pct: 0, target: P.target, pose: null, plane: P.plane.id, planePhase: P.plane.phase, wait: true };
    }
    const near = (r, ang) => Math.hypot(v.x - P.target.x, v.z - P.target.z) < r && Math.abs(v.v) < 1.2 && (ang == null || Math.abs(dAng(v.h, P.target.h)) < ang);
    if (P.kind === 'fuel') {
      if (P.phase === 'drive' && near(4, 0.5)) { P.phase = 'work'; P.t = 0; v.state = 'work'; }
      if (P.phase === 'work') {
        if (!near(5.5)) { P.phase = 'drive'; v.anim.hose = 0; v.state = 'player'; }
        else { if (P.t > 3) v.anim.hose = Math.min(1, v.anim.hose + dt / 3); P.pct = Math.min(1, P.t / 24); if (P.pct >= 1) { P.phase = 'done'; v.anim.hose = 0; ta.done.fuel = true; stats.fuelled++; stats.playerJobs++; ta.player = null; } }
      }
    } else if (P.kind === 'bags') {
      if (P.phase === 'drive' && near(4.5)) { P.phase = 'work'; P.t = 0; v.state = 'work'; v.t = 0; v.name = 'unload'; v.sv = ta.P.svc.unload; }
      if (P.phase === 'work') {
        if (!near(6)) { P.phase = 'drive'; v.state = 'player'; }
        else {
          v.t += dt; G.bags.step(v, dt);
          P.pct = ta.bags.nDown ? ta.bags.down / ta.bags.nDown : 1;
          if (ta.bags.down >= ta.bags.nDown && !(v.flying && v.flying.length)) { P.phase = 'deliver'; v.state = 'player'; ta.done.unload = true; P.target = { x: C.bagDoor.x, z: C.bagDoor.z + 3, h: 0 }; }
        }
      }
      if (P.phase === 'deliver' && Math.hypot(v.x - P.target.x, v.z - P.target.z) < 9) {
        P.phase = 'done'; stats.playerJobs++; ta.player = null; v.carts = [0, 0];
        G.bags.delivered(ta, true);
      }
    } else if (P.kind === 'push') {
      const p = ta.plane;
      const pp = ta.P.svc.push;
      if (P.phase === 'drive' && near(3, 0.6)) { P.phase = 'hooked'; v.state = 'player'; }
      if (P.phase === 'hooked') {
        const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
        v.x = p.nx + fx * pp.off; v.z = p.nz + fz * pp.off; v.h = wrapA(p.heading + Math.PI);
        P.pose = { x: v.x, z: v.z, h: v.h };
      }
      P.pct = p.phase === 'pushback' ? 0.5 : p.phase === 'start' ? 1 : P.phase === 'hooked' ? 0.1 : 0;
    }
    return { phase: P.phase, pct: P.pct, target: P.target, pose: P.pose || null, plane: ta.id, planePhase: ta.plane.phase, wait: false };   // המטוס בעמדה — אפשר להתחיל
  }
  /** מטוס שהשחקן חיכה לו נעצר בעמדה — הסבב ta שייך עכשיו לעבודה */
  function adopt(ta) {
    const pc = pending.get(ta.id); if (!pc) return;
    pending.delete(ta.id); ta.player = { name: pc.name, kind: pc.kind };
    if (!PJ || PJ.plane !== ta.plane) return;
    const sv = ta.P.svc[pc.name], q = sv.pos;
    PJ.ta = ta; PJ.wait = false; PJ.target = { x: q.x, z: q.z, h: q.h }; PJ.veh.ta = ta; PJ.veh.sv = sv;
  }
  return {
    get PJ() { return PJ; }, adopt,
    /** הכלי של השחקן לציור (או null) */
    veh: () => (PJ && PJ.veh && PJ.phase !== 'done' ? PJ.veh : null),
    api: {
      claim, release, step: stepPlayer, active: () => (PJ ? { kind: PJ.kind, phase: PJ.phase, plane: PJ.ta ? PJ.ta.id : PJ.plane.id, pct: PJ.pct, target: { ...PJ.target }, planePhase: (PJ.ta ? PJ.ta.plane : PJ.plane).phase } : null),
      hooked: () => (PJ && PJ.kind === 'push' && PJ.phase === 'hooked' && PJ.ta.cleared && PJ.ta.plane.phase === 'parked' ? PJ.ta.plane : null),
      /** המטוס p בדרך, והשחקן (me) מחכה לו במקום המסומן מחוץ לכנף — לא עוצרים בגללו */
      expects: (p, me) => !!(PJ && !PJ.ta && PJ.plane === p && Math.hypot(me.x - PJ.target.x, me.z - PJ.target.z) < 7),
      prefer: (p) => !!(PJ && PJ.kind === 'push' && PJ.ta.plane === p),
    },
  };
}
