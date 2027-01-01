// הגורר: נשלח כשהמטוס נבחר להמראה, מתחבר לגלגל האף, צמוד אליו בדחיפה, מתנתק וחוזר
import { wrapA, dAng } from './util.js';

export function createPush(G) {
  const { ZR, C, tas, stats, takeSlot, newVehicle, drive, legsOf, walkTo, setTimeoutW, leave, rampAgent } = G;
  // ---------- הדחיפה ----------
  /** ops: המטוס נבחר להמראה — שולחים גורר (מחזיר true אם צריך לחכות לו) */
  function requestPush(p) {
    const ta = tas.get(p.id);
    if (!ta || ta.pushReq) return !!ta;
    ta.pushReq = true; ta.tReq = G.simT;
    if (ta.player && ta.player.name === 'push') { rampAgent(ta, 'clear'); return true; }   // הגורר — של השחקן
    sendTug(ta);
    // איש הרחבה אוסף את הסדים והקונוסים (אחרון — סד האף)
    rampAgent(ta, 'clear');
    return true;
  }
  function sendTug(ta) {
    const sv = ta.P.svc.push;
    const slot = takeSlot('push');
    const v = newVehicle('push', ta, sv, { name: 'push', slot });
    ta.veh.push = v; ta.push = v;
    drive(v, legsOf([sv.arrive]), () => { v.state = 'pivot'; v.t = 0; v.p0 = { x: v.x, z: v.z, h: v.h }; });
  }
  function stepPivot(v, dt) {
    v.t += dt;
    const k = Math.min(1, v.t / 4), e = k * k * (3 - 2 * k), P = v.sv.pos, a = v.p0;
    v.x = a.x + (P.x - a.x) * e; v.z = a.z + (P.z - a.z) * e - Math.sin(Math.PI * e) * 0.8;
    v.h = wrapA(a.h + dAng(a.h, P.h) * e);
    if (k >= 1) { v.state = 'hooked'; v.t = 0; if (v.ta) stats.hookWait = Math.round(G.simT - v.ta.tReq); }
  }
  /** ops: הגורר מחובר והסדים נאספו — אפשר להתחיל */
  function pushReady(p) {
    const ta = tas.get(p.id);
    if (!ta) return true;
    if (ta.player && ta.player.name === 'push') return !!(G.job.PJ && G.job.PJ.ta === ta && G.job.PJ.phase === 'hooked' && ta.cleared);
    return !!(ta.push && ta.push.state === 'hooked' && ta.cleared);
  }
  function ready(p) { const ta = tas.get(p.id); return !ta || ta.ready; }
  /** לוח הטיסות: בעוד כמה שניות הסבב בעמדה צפוי להיגמר (0 — מוכן) */
  function readyIn(p) { const ta = tas.get(p.id); if (!ta || ta.ready) return 0; return Math.max(5, ta.P.S.dwell - ta.t); }
  function onUndock(p) {
    const ta = tas.get(p.id); if (!ta) return;
    // מי שעוד ליד המטוס — יוצא (חשמל, ומה שלא סיים)
    for (const [name, v] of Object.entries(ta.veh)) if (v && name !== 'push' && (v.state === 'work')) { ta.done[name] = true; leave(ta, name, v); }
    for (const it of ta.items) it.on = false;
    if (ta.push && (ta.push.state === 'hooked' || ta.push.state === 'pivot' || ta.push.state === 'drive')) { const v = ta.push; v.state = 'push'; v.legs = []; }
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
      return;
    }
    // ניתוק: רוורס 5 מ' (הרחק מהמטוס), סיבוב במקום, ונסיעה צפונה אל כביש השירות ומשם לחניון
    v.dt2 = (v.dt2 || 0) + dt;
    if (v.dt2 < 3) { const sp = 1.6 * Math.min(1, v.dt2); v.x += fx * sp * dt; v.z += fz * sp * dt; return; }
    if (!v.legs.length) {
      v.state = 'pivot2';
      const x0 = v.x, z0 = v.z;
      v.legs = legsOf([{ pts: [[x0, z0 - 1], [x0, ZR], [C.gate.x - 6, ZR]], r: 5 }]);
      v.p0 = { x: x0, z: z0, h: v.h };
      v.t = 0;
      stats.pushes++;
    }
  }
  function onPushEnd(p) {
    const ta0 = tas.get(p.id);
    // המטוס יצא בלי הגורר של השחקן (הדחיפה כבר התחילה לפני שלקחו את העבודה) — לא נחשב שהוא דחף
    if (ta0 && G.job.PJ && G.job.PJ.ta === ta0 && G.job.PJ.kind === 'push') { if (G.job.PJ.phase === 'hooked') { G.job.PJ.phase = 'done'; stats.playerJobs++; } else G.job.PJ.phase = 'lost'; stats.pushes++; ta0.gone = true; const w = ta0.headset; if (w && !w.gone) { w.follow = null; walkTo(w, [[w.x, ZR - 2], [ta0.P.staffDoor.x, ta0.P.staffDoor.z]], () => { w.gone = true; }); } return; }
    const ta = ta0; if (!ta || !ta.push) return;
    ta.push.detach = true;
    const w = ta.headset;
    if (w && !w.gone) { w.follow = null; const D = ta.P.staffDoor; setTimeoutW(w, 4, () => walkTo(w, [[w.x, ZR - 2], [D.x + 2, ZR - 2], [D.x, D.z]], () => { w.gone = true; })); }
    ta.gone = true;   // העמדה התפנתה
  }
  // סיבוב במקום אחרי הניתוק, ואז נסיעה
  function stepPivot2(v, dt) {
    v.t += dt;
    const k = Math.min(1, v.t / 3), a = v.p0, q = v.legs[0].path[0];
    v.h = wrapA(a.h + dAng(a.h, q.h) * k);
    if (k >= 1) { v.state = 'leave'; v.li = 0; v.s = 0; v.v = 0; v.then = () => { v.state = 'gone'; }; }
  }
  /** צעד לגורר לפי המצב שלו; false — לא שלי */
  function step(v, dt) {
    // r9-planes: המטוס שלו הוסר באמצע דחיפה (תחילת משמרת במגדל) — הגורר לא נשאר על הציר וחוסם את כולם
    if (v.kind === 'push' && (v.state === 'push' || v.state === 'hooked' || v.state === 'pivot') && v.ta && v.ta.plane.phase === 'gone') { v.state = 'gone'; return true; }
    if (v.state === 'push') stepPush(v, dt);
    else if (v.state === 'pivot') stepPivot(v, dt);
    else return false;
    return true;
  }
  return { requestPush, sendTug, pushReady, onUndock, onPushEnd, step, stepPivot2 };
}
