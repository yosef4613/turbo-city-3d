// כניסת השבת או החג: השעון נעצר ב-17:59 של יום שישי (core/clock.js). כשהשחקן פנוי — מסך שקט עם "שבת שלום", וממשיכים במוצאי שבת.
// באמצע משימה, שיחה, עבודה או קטע מצולם — מחכים עד שזה נגמר, והשעון עומד. ברכב נוסע: מחכים לעצירה, ואחרי 45 שנ' עוצרים אותו מאחורי המסך השחור.
import { restCard } from '../../shared/shabbat.js';
export function createShabbat(ctx, busy) {
  const api = (id) => ctx.api(id);
  ctx.clock.keeper = true;
  let t = -1, wait = 0, passed = false;
  const lock = (on) => { try { api('player').setControlEnabled(!on); } catch { /* */ } };
  const still = () => { // הרכב נעצר במקום, בלי מהירות
    try { const vid = api('player').vehicle(), v = vid && api('vehicles').get(vid); if (v && Math.abs(v.speed || 0) > 1) api('vehicles').teleport(vid, { x: v.x, z: v.z, heading: v.heading }); } catch { /* */ }
  };
  return {
    active: () => t >= 0,
    tick(dt) {
      if (t < 0) {
        if (!ctx.clock.gate) { wait = 0; return; }
        const p = api('player').position() || {}, moving = Math.abs(p.speed || 0) > 1.5 && api('player').vehicle();
        if (busy()) { wait = 0; return; }
        if (moving && (wait += dt) < 45) return;
        t = 0; passed = false; lock(true); api('ui').fade(true, 500);
        return;
      }
      t += dt;
      if (!passed && t > 0.6) { passed = true; still(); const card = restCard(ctx.clock.day); ctx.clock.pass(); if (api('ui').fadeText) api('ui').fadeText(card.title, card.sub); }
      if (t > 3.6) { t = -1; wait = 0; lock(false); api('ui').fade(false, 900); setTimeout(() => { try { if (t < 0 && api('ui').fadeText) api('ui').fadeText(null); } catch { /* */ } }, 1000); }
    },
  };
}
