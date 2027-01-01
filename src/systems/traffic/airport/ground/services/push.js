// הגורר: נשלח כשהמטוס נבחר להמראה, מתחבר לגלגל האף, צמוד אליו בדחיפה, מתנתק וחוזר
import { footOf } from '../plan.js';
import { wrapA, dAng } from './util.js';

export function createPush(G) {
  const { C, tas, stats, road, depot, walkTo, setTimeoutW, leave, ramp } = G;
  // ---------- הדחיפה ----------
  /** ops: המטוס עומד לצאת — הגורר יוצא לדרך והסדים נאספים (מחזיר true אם צריך לחכות) */
  function requestPush(p) {
    const ta = tas.get(p.id);
    if (!ta || ta.pushReq) return !!ta;
    ta.pushReq = true; ta.tReq = G.simT;
    if (ta.P.svc.push && !(ta.player && ta.player.name === 'push')) ta.wantTug = true;   // הסדרן שולח (sim.js) ; כשהגורר של השחקן — לא
    ramp.clearItems(ta);
    return true;
  }
  function sendTug(ta) {
    const sv = ta.P.svc.push, pool = depot.near('push', sv.xl, ta.stand); if (!pool.length) { stats.short++; return false; }
    for (const slot of [pool[0], pool.find((s) => s.yard !== pool[0].yard)]) {
      if (!slot) continue; const v = G.makeVehicle('push', ta, sv, { name: 'push', slot });
      if (!road.go(v, depot.toStand('push', slot, sv), () => { v.state = 'pivot'; v.t = 0; v.p0 = { x: v.x, z: v.z, h: v.h }; }, { max: 25, foot: footOf('push', sv.pos.x, sv.pos.z, sv.pos.h) })) continue;
      G.vehicles.push(v); slot.busy = 1; v.state = 'drive'; v.x = slot.x; v.z = slot.z; v.h = slot.h;
      ta.wantTug = false; ta.veh.push = v; ta.push = v; ta.by.push.v = v; ta.by.push.state = 'way'; ta.by.push.t0 = ta.t;
      return true;
    }
    return false;
  }
  function stepPivot(v, dt) {
    v.t += dt;
    const k = Math.min(1, v.t / 4), e = k * k * (3 - 2 * k), P = v.sv.pos, a = v.p0;
    v.x = a.x + (P.x - a.x) * e; v.z = a.z + (P.z - a.z) * e - Math.sin(Math.PI * e) * 0.8;
    v.h = wrapA(a.h + dAng(a.h, P.h) * e);
    if (k >= 1) { v.state = 'hooked'; v.t = 0; if (v.ta) { stats.hookWait = Math.round(G.simT - v.ta.tReq); const q = v.ta.by.push; q.state = 'work'; q.t1 = v.ta.t; } }
  }
  /** ops: הגורר מחובר, הסדים נאספו, וכל הכלים יצאו מהעמדה — אפשר להתחיל */
  function pushReady(p) {
    const ta = tas.get(p.id);
    if (!ta) return true;
    if (!ta.cleared || !ta.ready) return false;
    for (const q of ta.list) if (q.key !== 'push' && q.v && !q.left) return false;
    if (!ta.P.svc.push) return true;
    if (ta.player && ta.player.name === 'push') return !!(G.job.PJ && G.job.PJ.ta === ta && G.job.PJ.phase === 'hooked');
    return !!(ta.push && ta.push.state === 'hooked');
  }
  /** ops: הגורר פינה את הדרך שלפני האף */
  function noseClear(p) { const ta = tas.get(p.id), v = ta && ta.push; return !v || !v.detach || v.state === 'gone' || (v.p0 && v.ta.stand.ga ? v.z < C.ZE + 6 : Math.abs(v.z - C.ZW - 1.85) < 4); }
  function onUndock(p) {
    const ta = tas.get(p.id); if (!ta) return;
    // מי שעוד ליד המטוס — יוצא (חשמל, ומה שלא סיים)
    for (const [name, v] of Object.entries(ta.veh)) if (v && name !== 'push' && v.state === 'work') leave(ta, name, v);
    for (const it of ta.items) it.on = false;
    if (ta.push && (ta.push.state === 'hooked' || ta.push.state === 'pivot' || ta.push.state === 'drive')) { const v = ta.push; road.drop(v); v.state = 'push'; }
    if (ta.by.push) { ta.by.push.state = 'done'; ta.by.push.t1 = ta.t; ta.done.push = true; }
    // איש עם אוזניות הולך ליד האף בזמן הדחיפה
    const w = ta.headset;
    if (w && !w.gone) w.follow = (me) => {
      const v = G.job.PJ && G.job.PJ.ta === ta && G.job.PJ.kind === 'push' ? G.job.PJ.veh : ta.push; if (!v || (v.state !== 'push' && !v.player)) return false;
      const c = Math.cos(v.h), s = Math.sin(v.h);
      me.x = v.x + 2.6 * c + 1.0 * s; me.z = v.z + 2.6 * s - 1.0 * c; me.h = v.h; me.pose = p.phase === 'pushback' && p.v > 0.1 ? 'walk' : 'stand';
      return true;
    };
  }
  function stepPush(v, dt) {
    const p = v.ta.plane;
    v.t += dt;
    const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
    if (!v.detach) {
      v.x = p.nx + fx * v.sv.off; v.z = p.nz + fz * v.sv.off; v.h = wrapA(p.heading + Math.PI);
      // הדרך של הגורר הביתה נקבעת כבר בזמן הדחיפה, כדי שלא יחכה לפני האף: שעת היציאה — הניתוק המשוער
      if (p.phase !== 'pushback' || !p.path) return;
      const e = p.path[p.path.length - 1], left = (e.s - p.s) / 2.4 + HOLD;
      if (!v.trip && e.s - p.s < 60 && !(v.again > G.simT)) { v.again = G.simT + 1; const h = e.h + Math.PI, k = p.info.mainZ + v.sv.off + 2.9; plan(v, e.x + Math.sin(h) * k, e.z - Math.cos(h) * k, G.simT + left, 90); }
      if (v.trip) v.trip.tt = Math.min(-left, v.trip.tt + dt);
      return;
    }
    if (v.trip) v.trip.tt = Math.min(0, v.trip.tt + dt);
    // ניתוק: נסיגה קצרה מהאף, סיבוב במקום צפונה, ואל כביש השירות
    v.dt2 = (v.dt2 || 0) + dt;
    if (v.dt2 < BACK) { const sp = 1.9 * Math.min(1, v.dt2 * 1.4); v.x += fx * sp * dt; v.z += fz * sp * dt; return; }
    if (v.state === 'push') { v.state = 'pivot2'; v.p0 = { x: v.x, z: v.z, h: v.h }; v.t = 0; stats.pushes++; }
  }
  const BACK = 2.4, HOLD = 16;   // HOLD — הנעת המנועים, הניתוק והסיבוב, עד שהגורר נוסע
  // הביתה: לחניון שהדרך אליו מתפנה קודם (מזרח או מערב)
  function plan(v, x, z, at, max) {
    const alt = depot.near('push', x, v.ta.stand).find((s) => s.yard !== v.slot.yard), sp = v.ta.stand, pv = v.ta.P.svc.push, zr = pv.in[0][1];
    const via = sp.ga ? [[sp.x, z], [sp.x, zr], [pv.xl, zr]] : null;   // פרטיים: צפונה דרך העמדה שהתפנתה, ואל המסדרון שלה
    const R = [v.slot, alt].filter(Boolean).map((s) => ({ s, route: road.route(v, depot.fromPoint('push', s, x, z, via)) }));
    const b = road.best(v, R, at, max); if (!b || !road.go(v, null, () => { v.state = 'gone'; }, { at, max, route: b.route })) return false;
    if (b.s !== v.slot) { v.slot.busy = 0; v.slot = b.s; b.s.busy = 1; }
    return true;
  }
  function onPushEnd(p) {
    const ta0 = tas.get(p.id);
    // המטוס יצא בלי הגורר של השחקן (הדחיפה כבר התחילה לפני שלקחו את העבודה) — לא נחשב שהוא דחף
    if (ta0 && G.job.PJ && G.job.PJ.ta === ta0 && G.job.PJ.kind === 'push') { if (G.job.PJ.phase === 'hooked') { G.job.PJ.phase = 'done'; stats.playerJobs++; } else G.job.PJ.phase = 'lost'; stats.pushes++; ta0.gone = true; const w = ta0.headset; if (w && !w.gone) { w.follow = null; walkTo(w, [...(ta0.stand.ga ? [] : [[w.x, C.ZW - 2]]), [ta0.P.staffDoor.x, ta0.P.staffDoor.z]], () => { w.gone = true; }); } return; }
    const ta = ta0; if (!ta) return; if (!ta.push) { ta.gone = true; if (ta.headset) ta.headset.gone = true; return; }   // קל: נדחף ביד
    ta.push.detach = true; ta.push.h0 = p.heading;
    const w = ta.headset;
    if (w && !w.gone) { w.follow = null; const D = ta.P.staffDoor; setTimeoutW(w, 4, () => walkTo(w, ta.stand.ga ? [[ta.stand.x + 2, C.ZE], [D.x, D.z]] : [[w.x, C.ZW - 2], [D.x + 2, C.ZW - 2], [D.x, D.z]], () => { w.gone = true; })); }
    ta.gone = true;   // העמדה התפנתה
  }
  // סיבוב במקום אחרי הניתוק, ואז נסיעה הביתה
  function stepPivot2(v, dt) {
    v.t += dt; const k = Math.min(1, v.t / 2.2), q = v.trip ? v.trip.L[0].path[0] : null;
    v.h = wrapA(v.p0.h + dAng(v.p0.h, v.ta.stand.ga ? 1.5 * Math.PI : 0) * k); if (q) { v.x = v.p0.x + (q.x - v.p0.x) * k; v.z = v.p0.z + (q.z - v.p0.z) * k; }
    if (k < 1) return;
    if (v.trip && v.trip.tt > -2.5) { v.trip.tt = 0; v.state = 'leave'; return; }
    // הכביש עוד לא פנוי: מחכה במקום, והמטוס מחכה שיתפנה (ops: noseClear)
    if (v.trip) road.drop(v);
    v.state = 'wait'; v.again = 0;
  }
  /** צעד לגורר לפי המצב שלו; false — לא שלי */
  function step(v, dt) {
    // r9-planes: המטוס שלו הוסר באמצע דחיפה (תחילת משמרת במגדל) — הגורר לא נשאר על הציר וחוסם את כולם
    if (v.kind === 'push' && (v.state === 'push' || v.state === 'hooked' || v.state === 'pivot') && v.ta && v.ta.plane.phase === 'gone') { road.drop(v); v.state = 'gone'; return true; }
    if (v.state === 'push') stepPush(v, dt);
    else if (v.state === 'pivot2') stepPivot2(v, dt);
    else if (v.state === 'wait') { if (!(v.again > G.simT)) { v.again = G.simT + 0.3; if (plan(v, v.x, v.z, 0, 60)) { v.state = 'leave'; } } }
    else if (v.state === 'pivot') stepPivot(v, dt);
    else return false;
    return true;
  }
  return { requestPush, sendTug, pushReady, noseClear, onUndock, onPushEnd, step };
}
