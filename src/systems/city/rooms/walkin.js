// דלתות בהליכה (הכלל הקבוע, BRIEF_V2_COMMON סעיף 6): המודול המשותף הוא src/core/walkdoor.js (מכונה 46). עד שהוא מגיע ל-int-206 —
// אותה חתימה ואותה התנהגות כאן, כדי שהמבנים ייבנו כבר עכשיו. כשהקובץ קיים — הוא זה שרץ, והגרסה המקומית לא נוגעת בכלום.
const CORE = import.meta.glob('../../../core/walkdoor.js', { eager: true });
const M = Object.values(CORE)[0] || null;
const OPEN_R = 3.5, REARM = 1.5, PRELOAD_R = 25;

function localDoor(ctx, o) {
  let amount = 0, armed = false, last = null, loaded = false, told = 0;
  return {
    step(dt, p) {
      if (!p) return; const dx = p.x - o.at[0], dz = p.z - o.at[1], s = dx * o.out[0] + dz * o.out[1], u = Math.abs(-dx * o.out[1] + dz * o.out[0]), d = Math.hypot(dx, dz), from = o.side === 'enter' ? s : -s; // from > 0 — בצד שממנו באים
      if (!loaded && d < PRELOAD_R && o.preload) { loaded = true; try { o.preload(); } catch { /* */ } }
      const foot = !p.mode || p.mode === 'foot', near = foot && d < OPEN_R + o.halfW, why = near && o.open ? o.open() : true, ok = why === true, want = near && ok ? 1 : 0; amount += Math.sign(want - amount) * Math.min(Math.abs(want - amount), dt * 2.8);
      if (from > REARM || d > REARM + o.halfW + 1) armed = from > 0;
      if (near && !ok && u < o.halfW && from > 0 && from < 1 && ctx.clock.t - told > 4) { told = ctx.clock.t; try { ctx.api('ui').toast(String(why), { icon: 'info', ms: 2600 }); } catch { /* */ } }
      if (armed && ok && foot && last != null && last > 0 && from <= 0 && from > -1.2 && u < o.halfW) { armed = false; o.go(); }
      last = u < o.halfW + 0.4 ? from : null;
    },
    get amount() { return amount; }, dispose() {},
  };
}
export const walkDoor = M && M.walkDoor ? M.walkDoor : localDoor;
export const walkDoorSource = M ? 'core' : 'rooms';
