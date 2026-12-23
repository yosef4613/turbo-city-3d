// תנועה — החברות הגדולות של טורבו (economy/assets.js, group 'company'): אחרי הקנייה רואים אותן נוסעות וטסות בעיר.
//   co_bus — שלושת הקווים נוסעים ב-turbo_citybus (transit.js) · co_taxi — המוניות בתנועה הן turbo_taxi (index.js)
//   co_air — שתי חברות בשדה התעופה והמטוס שמעל העיר בעטיפה של טורבו (airport/turbo_livery.js, transit.js)
// הבעלות נקראת מ-economy.own פעם בשנייה (ולא רק מהאירוע): כך זה עובד גם אחרי טעינת שמירה, ובגיבוי פשוט אין חברות.
// ההחלפה לא קורית מול העיניים: מי שמחליף בודק visible; רק מיד אחרי טעינת שמירה (מאחורי המסך) מחליפים הכול — fresh().
const IDS = ['co_bus', 'co_taxi', 'co_air'];

export function createCompanies(ctx) {
  const has = { co_bus: false, co_taxi: false, co_air: false };
  let t = 1e9, freshT = 0;
  function read() {
    let own = null;
    try { const E = ctx.api('economy'); own = E && typeof E.own === 'function' ? E.own : null; } catch { own = null; }
    for (let i = 0; i < IDS.length; i++) { let v = false; if (own) { try { v = own(IDS[i]) === true; } catch { v = false; } } has[IDS[i]] = v; }
  }
  const ev = (e) => { if (e && e.id in has) t = 1e9; };
  ctx.on('business:bought', ev);
  ctx.on('business:sold', ev);
  ctx.on('core:loaded', () => { t = 1e9; freshT = 0.5; });
  return {
    has,
    /** מחזיר true פעם בשנייה (וגם מיד אחרי קנייה, מכירה או טעינה) — הזמן לבדוק אם יש מה להחליף */
    update(dt) {
      if (freshT > 0) freshT -= dt;
      t += dt;
      if (t < 1) return false;
      t = 0;
      read();
      return true;
    },
    /** חצי שנייה אחרי טעינת שמירה: מותר להחליף גם מה שמול המצלמה */
    fresh: () => freshT > 0,
  };
}
