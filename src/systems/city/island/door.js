// דלת שעוברים בה בהליכה, בלי מקש (BRIEF_V2_COMMON סעיף 6). מימוש מקומי קטן, באותה חתימה בדיוק של src/core/walkdoor.js (מכונה 46):
// כשהמודול המשותף יגיע — מחליפים את שורת ה-import ב-light.js ומוחקים את הקובץ הזה.
// out — הכיוון החוצה; side 'enter' — עוברים כשחוצים את הסף מבחוץ פנימה, 'exit' — מבפנים החוצה. רק ברגל, רק בתוך רוחב הדלת.
const OPEN_R = 3.5, REARM = 1.5, PRELOAD_R = 25, JUMP = 2;

export function walkDoor(ctx, { id, name, at, out, halfW = 0.8, y = null, side = 'enter', open = null, preload = null, go }) {
  const n = Math.hypot(out[0], out[1]) || 1, ox = out[0] / n, oz = out[1] / n, sg = side === 'exit' ? -1 : 1;
  let px = NaN, pz = NaN, armed = true, loaded = false, told = false, dead = false;
  const ui = (p) => { try { ctx.api('ui').prompt(p); } catch { /* בלי ui */ } };
  const quiet = () => { if (told) { told = false; ui(null); } };
  const door = {
    id, name, amount: 0,
    step(dt, pose) {
      if (dead) return;
      const ok = pose && pose.mode !== 'drive' && Number.isFinite(pose.x) && (y == null || !Number.isFinite(pose.y) || Math.abs(pose.y - y) < 2.2);
      let want = 0;
      if (ok) {
        const dx = pose.x - at[0], dz = pose.z - at[1], d = Math.hypot(dx, dz), s = (dx * ox + dz * oz) * sg, w = Math.abs(dx * oz - dz * ox);
        if (!loaded && d < PRELOAD_R) { loaded = true; if (preload) preload(); }
        const jump = !(Math.hypot(pose.x - px, pose.z - pz) < JUMP); // קפיצה במפה, טעינה, מעבר בדלת — לא הליכה
        if (jump) armed = d >= REARM; else if (d >= REARM) armed = true;
        const why = d < OPEN_R && open ? open() : true;
        if (d < OPEN_R && why === true) { want = 1; quiet(); } else if (d < OPEN_R - 1 && typeof why === 'string') { if (!told) { told = true; ui({ keys: [], text: name, sub: why }); } } else quiet();
        const s0 = ((px - at[0]) * ox + (pz - at[1]) * oz) * sg;
        px = pose.x; pz = pose.z;
        if (!jump && armed && why === true && s0 > 0 && s <= 0 && w <= halfW) { armed = false; px = pz = NaN; go(); }
      } else { px = pz = NaN; quiet(); }
      const k = 1 - Math.exp(-7 * dt); door.amount += (want - door.amount) * k;
      if (Math.abs(want - door.amount) < 0.004) door.amount = want;
    },
    dispose() { dead = true; quiet(); },
  };
  return door;
}
