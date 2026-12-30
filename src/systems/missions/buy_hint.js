// "רמזים בכל מקום" (גרסה 2, דף הבחירות: "רמז לקנייה בכל איסוף ומשימה"): כשאוספים משהו (דף ביומן) או גומרים משימה
// ויש מספיק כסף לקנות משהו שקשור — שורת רמז קצרה: "יש לך ₪X — אפשר לקנות: …". כמו במשחק הקודם
// ("השלמת … — אפשר לקנות רישיון … (בטלפון או במועדון)", 074e_lic570 / 057 fishing) — אבל לכל מה שקונים: רכבים, שדרוגים ונכסים.
// מה "קשור": עבודה (משלוח, מונית, גרירה, אמבולנס) → רכב או שדרוג; משימת סיפור → שדרוג, אחר כך רכב; איסוף דף → נכס, אחר כך שדרוג.
// מתוך מה שאפשר לקנות עכשיו (available — נפתח וגם יש כסף) — היקר ביותר בקטגוריה (הצעד הבא המשמעותי).
// בלי הצפה: הבדיקה רצה 2.5 שנ' אחרי האירוע (אחרי שהשכר נכנס), לכל היותר רמז אחד ל-45 שנ', ולא אותו פריט פעמיים ב-6 דק'.
// בלי עבודה בכל פריים — רק באירוע ובטיימר שלו.
// לא ממליצים על מה שלא נכנס למשחק (הכללים הקבועים: קולנוע/תאטרון/הופעות, איצטדיונים) — גם אם קיים בנתונים
const BANNED = /קולנוע|תאטרון|תיאטרון|הופע|איצטדיון|אצטדיון|cinema|theat|stadium|concert/i;
const WHERE = { vehicle: 'בטלפון ← מוסך ← רכבים', upgrade: 'בטלפון ← מוסך', business: 'קונים במקום או בבנק · הרשימה בטלפון ← נכסים' };
const ICON = { vehicle: 'coin', upgrade: 'upgrades', business: 'home' };
const ORDER = {
  job: ['vehicle', 'upgrade', 'business'],
  story: ['upgrade', 'vehicle', 'business'],
  collect: ['business', 'upgrade', 'vehicle'],
};

export function createBuyHint(ctx, opts = {}) {
  const gap = opts.gap ?? 45, same = opts.same ?? 360, delay = opts.delay ?? 2.5;
  let t = 0, lastAt = -1e9, pending = null;
  const seen = new Map(); // מפתח פריט → זמן הרמז האחרון
  const log = [];
  const nf = new Intl.NumberFormat('he-IL');

  function catalog() {
    const EC = ctx.api('economy');
    const out = { vehicle: [], upgrade: [], business: [] };
    try {
      const gv = EC.garageView ? EC.garageView() : null;
      for (const v of (gv && gv.vehicles) || []) if (v.available && !v.owned) out.vehicle.push({ key: 'v:' + v.id, name: v.name, price: v.price });
      for (const u of (gv && gv.upgrades) || []) if (u.next && u.next.available) out.upgrade.push({ key: 'u:' + u.part + ':' + u.next.level, name: u.next.name || u.name, price: u.next.price });
    } catch { /* בלי מוסך */ }
    try {
      for (const b of (EC.businesses ? EC.businesses() : []) || []) if (b.available && !b.owned && !BANNED.test(`${b.id} ${b.name} ${b.type}`)) out.business.push({ key: 'b:' + b.id, name: b.name, price: b.price });
    } catch { /* בלי נכסים */ }
    return out;
  }

  // בחירה: הקטגוריה הראשונה בסדר שיש בה משהו שלא הוצע לאחרונה — היקר ביותר בה
  function pick(kind) {
    const cat = catalog();
    for (const c of ORDER[kind] || ORDER.story) {
      const list = cat[c].filter((x) => Number.isFinite(x.price) && x.price > 0 && t - (seen.get(x.key) ?? -1e9) > same);
      if (!list.length) continue;
      list.sort((a, b) => b.price - a.price);
      return { cat: c, ...list[0] };
    }
    return null;
  }

  function show(kind, why) {
    if (t - lastAt < gap) return null;
    const it = pick(kind);
    if (!it) return null;
    const money = ctx.api('economy').money() || 0;
    const text = `💡 ${why ? why + ' · ' : ''}יש לך ₪${nf.format(Math.floor(money))} — אפשר לקנות: ${it.name} (₪${nf.format(it.price)}) · ${WHERE[it.cat]}`;
    lastAt = t;
    seen.set(it.key, t);
    try { ctx.api('ui').toast(text, { kind: 'ok', icon: ICON[it.cat], ms: 5200 }); } catch { /* בלי ממשק */ }
    const rec = { t: Math.round(t * 10) / 10, kind, cat: it.cat, key: it.key, name: it.name, price: it.price, money: Math.floor(money), text };
    log.push(rec);
    if (log.length > 12) log.shift();
    ctx.emit('hint:buy', { cat: it.cat, key: it.key, name: it.name, price: it.price });
    return rec;
  }

  // אירוע → רמז מתוזמן (האחרון גובר: עבודה שהושלמה מגיעה עם mission:completed וגם job:completed)
  function on(type, e) {
    let kind = null, why = '';
    if (type === 'activity:collected') { kind = 'collect'; why = 'דף נאסף'; }
    else if (type === 'job:completed') { kind = 'job'; why = 'העבודה הושלמה'; }
    else if (type === 'mission:completed') { if (pending && pending.kind === 'job') return; kind = /^(job|race|photo):/.test(String(e && e.id)) ? 'job' : 'story'; why = 'המשימה הושלמה'; }
    if (!kind) return;
    pending = { kind, why, at: t + delay };
  }

  function update(dt) {
    t += dt;
    if (!pending || t < pending.at) return;
    // המשימה הבאה כבר התחילה, ויוסף ברגל באמצע פעולה (m02: "אפשר לקנות מכולת" בזמן שמרימים את התריס) — מחכים לנסיעה או לרגע פנוי
    if (pending.kind === 'story' && t < pending.at + 150) { try { if (ctx.api('missions').active() && !ctx.api('player').vehicle()) return; } catch { /* */ } }
    const p = pending; pending = null; show(p.kind, p.why);
  }

  return { on, update, show, snapshot: () => ({ count: log.length, last: log.length ? log[log.length - 1] : null, pending: !!pending, log: log.slice(-5) }) };
}
