// הנכסים שקונים: 33 עסקים, 8 דירות, 4 קומות משרדים ו-4 חברות (assets.js) — קנייה ומכירה, קופה, רמות ועובד.
// קונים מכל מקום: בעסק עצמו, בכל סניף שלו, בבנק המפרץ או ישר מהטלפון (בקשת הבעלים, 30.12). מהמשחק הקודם (074v_econ.js): econTill / econCollect — קופה עם תקרה; econSell — 75%.
// הכול לפי שעות משחק (שעה = דקה אמיתית). כל קנייה — הנכס, שדרוג או עובד — מחזירה את עצמה ב-60, 75 או 90 דקות (econ.json · businesses.payback).
import { ASSETS } from './assets.js';
import { priceOf, incomeOf, upgradeOf, candidatesOf, tillAfter } from './model.js';

// עסק שהוחלף בין גרסאות — מי שקנה אותו לפני v2.0.4 מקבל את החדש ולא מאבד את הכסף
const RENAMED = { cinema: 'books' };
const BANK_BRAND = 'bay';
const fresh = () => ({ owned: false, till: 0, earned: 0, lv: 1, w: null });

export function createHoldings({ ctx, cfg, call, money, change, lockReason, lockOf }) {
  const has = (id) => !['missing', 'failed', 'fallback'].includes(ctx.status(id));
  const C = cfg.businesses, list = ASSETS.filter((a) => !a.needs || has(a.needs)); // חנות החווה — רק כשיש חווה
  const by = new Map(list.map((a) => [a.id, a]));
  const biz = {}; // id → {owned, till, earned, lv, w}
  for (const a of list) biz[a.id] = fresh();
  let reached = 0; // כמה אבני דרך כבר קיבלת (מכירה וקנייה חוזרת לא משלמות שוב)
  let slow = () => 1; // כמה מההכנסה נכנסת כשיש תקלה בעסק (live.js)

  const income = (a) => incomeOf(cfg, a, biz[a.id]);
  const capOf = (a) => income(a) * C.tillHours;
  const price = new Map(list.map((a) => [a.id, priceOf(cfg, a)]));

  // ---------- איפה השחקן: ליד הנכס, או בבנק המפרץ ----------
  let banks = null;
  function bankDoors() {
    if (!banks || !banks.length) banks = (call('city', 'shops') || []).filter((s) => s.brand === BANK_BRAND && s.sign).map((s) => ({ bid: s.bid, x: s.sign.x + s.sign.nx * 1.5, z: s.sign.z + s.sign.nz * 1.5 }));
    return banks;
  }
  const indoor = () => { const I = call('city', 'inside'); return I && I.inside && I.inside() ? I.stats() : null; };
  const indoorMall = () => { const M = call('city', 'mall'); return M && M.inside && M.inside() ? M : null; };
  function atBank() {
    const s = indoor();
    if (s) return s.brand === BANK_BRAND;
    const m = indoorMall();
    if (m) return m.nearAction() === 'shop-bay'; // הסניף של הקניון (C2-BANK במשחק הקודם)
    const p = call('player', 'position');
    return !!p && bankDoors().some((b) => (b.x - p.x) ** 2 + (b.z - p.z) ** 2 < C.bankRadius ** 2);
  }
  function atDoor(a, p) {
    if (!p) return false;
    const r = a.r || C.buyRadius;
    return (a.door[0] - p.x) ** 2 + (a.door[1] - p.z) ** 2 <= r * r;
  }
  /** איפה השחקן מול הנכס: 'place' (לידו או בתוכו) / 'bank' / null (רחוק — קונים מהטלפון או בסניף אחר) */
  function where(id) {
    const a = by.get(id);
    if (!a) return null;
    if (atDoor(a, call('player', 'position'))) return 'place';
    return atBank() ? 'bank' : null;
  }
  /** למה אי אפשר לקנות עכשיו (או null) */
  function why(id) {
    const a = by.get(id);
    if (!a) return 'הנכס לא קיים';
    if (biz[id].owned) return 'הנכס כבר שלך';
    return lockOf(a) || lockReason(null, 0, price.get(id));
  }

  const owned = () => list.reduce((n, a) => n + (biz[a.id].owned ? 1 : 0), 0);
  // אבן דרך: תואר ומענק (1, 5, 10, 20, 33 וכל 49 הנכסים)
  function milestone() {
    const M = C.milestones;
    while (reached < M.length && owned() >= M[reached].n) {
      const m = M[reached++];
      change(m.bonus, 'business:milestone:' + m.n, 'business');
      ctx.emit('business:milestone', { n: m.n, title: m.title, bonus: m.bonus });
    }
  }
  function take(id, at = null) {
    const a = by.get(id);
    if (!a || biz[id].owned || lockOf(a, true) || lockReason(null, 0, price.get(id))) return false;
    change(-price.get(id), 'business:buy:' + id, 'business');
    Object.assign(biz[id], fresh(), { owned: true, earned: biz[id].earned });
    ctx.emit('business:bought', { id, group: a.group, price: price.get(id), at });
    milestone();
    return true;
  }
  function collectOne(id, remote) {
    const s = biz[id];
    if (!s || !s.owned) return 0;
    let amount = Math.floor(s.till);
    if (amount <= 0) return 0;
    s.till -= amount;
    if (remote) amount = Math.floor(amount * (1 - C.remoteFee));
    if (amount <= 0) return 0;
    s.earned += amount;
    change(amount, 'business:' + id, 'business');
    ctx.emit('business:income', { id, amount });
    return amount;
  }

  const api = {
    // --- החוזה למכונות אחרות (docs/v2/r5-econ.md) ---
    /** כל 49 הנכסים (או קבוצה אחת: 'biz' / 'apt' / 'office' / 'company'), עם המצב שלהם */
    businesses(group) {
      const out = [];
      for (const a of list) {
        if (group && a.group !== group) continue;
        const s = biz[a.id], inc = income(a), pr = price.get(a.id);
        const lock = s.owned ? null : lockOf(a), reason = s.owned ? null : lock || lockReason(null, 0, pr);
        out.push({
          id: a.id, group: a.group, name: a.name, price: pr, income: inc, base: a.income, owned: s.owned, poi: null,
          brand: a.brand, type: a.type, kind: a.kind, colors: a.colors, slogan: a.slogan, note: a.note, chapter: a.chapter,
          till: Math.floor(s.till), cap: inc * C.tillHours, earned: Math.round(s.earned), sell: api.sellPrice(a.id),
          level: s.lv, worker: s.w, available: !s.owned && !reason, reason, locked: !!lock, x: a.door[0], z: a.door[1], building: a.bid, walkin: a.walkin || null,
        });
      }
      return out;
    },
    asset: (id) => by.get(id) || null,
    price: (id) => price.get(id) || 0,
    own: (id) => !!(biz[id] && biz[id].owned),
    till: (id) => (biz[id] && biz[id].owned ? Math.floor(biz[id].till) : 0),
    /** השחקן ליד הנכס, בתוכו, או בבנק המפרץ? הקנייה עצמה פתוחה מכל מקום (buy) */
    canBuyHere: (id) => !!where(id),
    buyWhere: (id) => where(id),
    whyNot: (id) => why(id),
    atBank: () => atBank(),
    /** הסניף הקרוב של בנק המפרץ: {x, z} (לנקודה שלפני הדלת) */
    nearestBank() {
      const p = call('player', 'position') || { x: 0, z: 0 };
      let best = null, bd = Infinity;
      for (const b of bankDoors()) { const d = (b.x - p.x) ** 2 + (b.z - p.z) ** 2; if (d < bd) { bd = d; best = b; } }
      return best && { x: best.x, z: best.z };
    },
    /** הקנייה של השחקן, מכל מקום. מחזיר {ok, reason} */
    buy(id) {
      const reason = why(id);
      if (reason) return { ok: false, reason };
      return { ok: take(id, where(id) || 'phone'), reason: null };
    },
    /** קנייה בלי סיבה חוזרת (סיפור, בדיקות) */
    buyBusiness: (id) => take(id),
    /** התואר עכשיו והבא: {owned, title, from, next: {n, title, bonus} | null} */
    /** מה שבבעלות עכשיו — המקור היחיד לכרטיס הכסף ולטלפון: {list, extra, n, rate (לשעה), waiting (בקופות)} */
    holdings() {
      const own = api.businesses().filter((b) => b.owned), sum = (k) => own.reduce((a, b) => a + (b[k] || 0), 0);
      // extra — פארק הטיילת (r8-park): נקנה ונאסף בקופה שלו. נספר עם כולם, אבל לא נאסף מהטלפון
      const F = call('city', 'funpark'), extra = F && F.own('park') ? [{ id: 'funpark', name: F.park.name, owned: true, income: F.manage.income(), till: F.manage.till(), cap: F.manage.income() * 16, colors: { accent: '#ef5a4c' } }] : [];
      return { list: own, extra, n: own.length + extra.length, rate: sum('income') + extra.reduce((a, b) => a + b.income, 0), waiting: sum('till') };
    },
    standing() {
      const M = C.milestones, cur = M[reached - 1];
      return { owned: owned(), title: cur ? cur.title : null, from: cur ? cur.n : 0, next: M[reached] || null };
    },
    sellPrice(id) {
      const a = by.get(id), s = biz[id];
      if (!a) return 0;
      let v = price.get(id);
      for (let l = 2; l <= s.lv; l++) v += upgradeOf(cfg, a, l).price;
      return Math.round(v * C.sell);
    },
    sellBusiness(id) {
      const s = biz[id];
      if (!s || !s.owned) return false;
      collectOne(id, false);
      const back = api.sellPrice(id);
      Object.assign(s, fresh(), { earned: s.earned });
      change(back, 'business:sell:' + id, 'business');
      ctx.emit('business:sold', { id, price: back });
      return true;
    },
    // איסוף הקופה. בלי id — כל הנכסים. ליד הנכס — הכול; מרחוק (remote, מהטלפון) — בעמלה של 10%
    collect(id, opts = {}) {
      let total = 0;
      const p = call('player', 'position');
      for (const a of id ? [by.get(id)].filter(Boolean) : list) {
        const near = !!(p && Math.hypot(p.x - a.door[0], p.z - a.door[1]) <= C.collectRadius);
        if (!near && !opts.remote) continue;
        total += collectOne(a.id, !near);
      }
      return total;
    },
    // --- רמות (1–3): כל רמה מוסיפה רבע מההכנסה; מה שמשתנה בחנות — city/rooms/biz* ---
    level: (id) => (biz[id] ? biz[id].lv : 0),
    /** השדרוג הבא: {level, price, add (₪ לשעה), reason} או null ברמה המרבית */
    nextUpgrade(id) {
      const a = by.get(id), s = biz[id];
      if (!a || !s.owned || s.lv >= C.levels) return null;
      const u = upgradeOf(cfg, a, s.lv + 1);
      return { ...u, reason: money() < u.price ? 'אין מספיק כסף' : null };
    },
    upgradeBusiness(id) {
      const u = api.nextUpgrade(id);
      if (!u || u.reason) return false;
      change(-u.price, 'business:upgrade:' + id, 'business');
      biz[id].lv = u.level;
      ctx.emit('business:upgraded', { id, level: u.level, price: u.price });
      return true;
    },
    // --- עובד: אחד לכל עסק, מתוך שלושה מועמדים קבועים ---
    /** [{id, name, trait, desc, add (₪ לשעה אחרי השכר), fee}] */
    candidates: (id) => (by.has(id) && by.get(id).group === 'biz' ? candidatesOf(cfg, by.get(id)) : []),
    worker: (id) => (biz[id] && biz[id].w ? api.candidates(id).find((c) => c.id === biz[id].w) || null : null),
    hire(id, wid) {
      const c = api.candidates(id).find((x) => x.id === wid);
      if (!c || !biz[id].owned || biz[id].w === wid || money() < c.fee) return false;
      change(-c.fee, 'business:hire:' + id, 'business');
      biz[id].w = wid;
      ctx.emit('business:hired', { id, worker: wid, name: c.name });
      return true;
    },
    fire(id) {
      if (!biz[id] || !biz[id].w) return false;
      biz[id].w = null;
      ctx.emit('business:fired', { id });
      return true;
    },
  };

  return {
    api, biz, list, by, income, change,
    setSlow(f) { slow = f; },
    /** תשלום לקופה (אירוע בעסק): עד התקרה, ולא פחות מ-0 */
    toTill(id, n) { const s = biz[id]; if (s && s.owned) s.till = Math.max(0, Math.min(Math.max(s.till, capOf(by.get(id))), s.till + n)); },
    accrue(hours) {
      if (!(hours > 0)) return;
      for (const a of list) {
        const s = biz[a.id];
        if (!s.owned) continue;
        const prev = s.till, inc = income(a), cap = inc * C.tillHours;
        s.till = Math.max(prev, tillAfter({ income: inc }, prev, hours * slow(a.id), C.tillHours));
        if (prev < cap && s.till >= cap) ctx.emit('business:full', { id: a.id, till: Math.round(s.till) });
      }
    },
    // איסוף אוטומטי של הקופה כשעוברים ליד נכס שלך (פעם בשנייה)
    passBy(p) {
      const R = C.collectRadius ** 2;
      for (const a of list) if (biz[a.id].till >= 1 && biz[a.id].owned && (p.x - a.door[0]) ** 2 + (p.z - a.door[1]) ** 2 <= R) collectOne(a.id, false);
    },
    save: () => Object.fromEntries(Object.entries(biz).filter(([, s]) => s.owned || s.earned).map(([k, s]) => [k, { owned: s.owned, till: Math.floor(s.till), earned: Math.round(s.earned), ...(s.lv > 1 ? { lv: s.lv } : {}), ...(s.w ? { w: s.w } : {}) }])),
    // שמירה ישנה (10 עסקים, בלי lv ו-w) — אותם מזהים, והשאר ריק
    reached: () => reached,
    load(b, ms) {
      for (const a of list) {
        const x = b[a.id] || b[Object.keys(RENAMED).find((k) => RENAMED[k] === a.id)];
        const s = Object.assign(biz[a.id], fresh());
        if (!x) continue;
        s.owned = !!x.owned; s.till = Math.max(0, Number(x.till) || 0); s.earned = Math.max(0, Number(x.earned) || 0);
        s.lv = Math.max(1, Math.min(C.levels, Math.round(x.lv) || 1));
        s.w = s.owned && candidatesOf(cfg, a).some((c) => c.id === x.w) ? x.w : null;
      }
      // שמירה ישנה: התואר לפי מה שכבר יש, בלי מענק רטרואקטיבי
      const n = owned(), have = C.milestones.filter((m) => m.n <= n).length;
      reached = Number.isFinite(ms) ? Math.max(0, Math.min(C.milestones.length, ms)) : have;
    },
  };
}
