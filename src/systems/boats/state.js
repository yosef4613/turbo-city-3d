// חנות הסירות — הכללים (קנייה, מכירה, שדרוג, דלק) והמצב שנשמר. טהור: בלי three ובלי עולם, נבדק גם ב-node.
// המקור: 074g_boatshop.js — buy / sell / rename / refuel / order (הספנה), והמצב P(). שמירה בלי השדה נטענת כרגיל, בלי סירות.
import { MOD, MODELS, NAMES, CLASS_HE, UP, upMax, upPrice, statsOf, sellValue, FUEL_PRICE } from './catalog.js';
import { freeBerth, berth, fits } from './berths.js';

const fmt = (n) => Math.round(n).toLocaleString('en-US') + ' ₪';
const HEX = /^#[0-9a-f]{6}$/i;
const int = (v, a, b) => Math.max(a, Math.min(b, Math.round(Number(v) || 0)));

export function createState({ money, spend, earn }) {
  let S = { v: 1, seq: 0, boats: [], job: null, stats: { bought: 0, sold: 0, upgrades: 0, trips: 0, tried: 0 } };
  const byId = (id) => S.boats.find((b) => b.id === id) || null;
  const no = (reason) => ({ ok: false, reason });
  const used = () => new Set(S.boats.map((b) => b.berth));
  const stats = (b) => statsOf(MOD[b.model], b.up);

  // רשומה תקינה בלבד: דגם מוכר, מעגן פנוי מהסוג הנכון, ערכים בטווח
  function clean(r, taken) {
    const m = r && MOD[r.model];
    if (!m || typeof r.id !== 'string') return null;
    let n = Number(r.berth), bt = berth(n);
    if (!bt || bt.kind !== 'mine' || !fits(m.cls, bt) || taken.has(n)) { bt = freeBerth(m.cls, taken); if (!bt) return null; n = bt.n; }
    taken.add(n);
    const u = r.up || {}, up = {};
    for (const c of ['engine', 'tank', 'fishing', 'elec']) up[c] = int(u[c], c === 'fishing' ? m.fish0 : 0, upMax(m, c));
    up.design = int(u.design, 0, 2); up.anti = u.anti ? 1 : 0;
    const lv = Array.isArray(r.lv) && HEX.test(r.lv[0]) && HEX.test(r.lv[1]) ? [r.lv[0], r.lv[1]] : m.liv[0].slice();
    const tank = statsOf(m, up).tank;
    const out = r.out && Number.isFinite(r.out.x) && Number.isFinite(r.out.z) ? { x: r.out.x, z: r.out.z, h: Number(r.out.h) || 0 } : null;
    return { id: r.id, model: m.id, name: String(r.name || NAMES[0]).slice(0, 14), berth: n, lv, up, fuel: Number.isFinite(r.fuel) ? Math.max(0, Math.min(tank, r.fuel)) : tank, paid: Math.max(0, Number(r.paid) || 0), out };
  }

  return {
    get data() { return S; },
    byId, stats, fmt,
    tank: (b) => stats(b).tank,
    value: (b) => sellValue(MOD[b.model], b.up),
    fuelCost: (b) => Math.ceil(Math.max(0, stats(b).tank - b.fuel) * FUEL_PRICE),
    canBuy(mid) {
      const m = MOD[mid];
      if (!m) return no('אין דגם כזה');
      const s = freeBerth(m.cls, used());
      if (!s) return no(`אין מקום פנוי במעגן שלך (${CLASS_HE[m.cls]}). אפשר למכור סירה`);
      if (money() < m.price) return no(`חסרים ${fmt(m.price - money())}`);
      return { ok: true, berth: s.n };
    },
    buy(mid, lv) {
      const c = this.canBuy(mid), m = MOD[mid];
      if (!c.ok) return c;
      if (!spend(m.price, 'boat:' + mid)) return no('אין מספיק כסף');
      const pair = Array.isArray(lv) ? lv : m.liv[lv | 0] || m.liv[0];
      const r = { id: 'b' + ++S.seq, model: mid, name: NAMES[(S.seq - 1) % NAMES.length], berth: c.berth, lv: pair.slice(0, 2), up: { engine: 0, tank: 0, fishing: m.fish0, elec: 0, design: 0, anti: 0 }, fuel: m.tank, paid: m.price, out: null };
      S.boats.push(r); S.stats.bought++;
      return { ok: true, boat: r };
    },
    sell(id) {
      const b = byId(id);
      if (!b) return no('אין סירה כזו');
      if (S.job && S.job.boat === id) return no('הסירה בעבודה אצל המכונאי');
      const v = this.value(b);
      earn(v, 'boat-sale:' + b.model);
      S.boats.splice(S.boats.indexOf(b), 1); S.stats.sold++;
      return { ok: true, value: v, boat: b };
    },
    rename(id, nm) {
      const b = byId(id);
      if (!b) return no('אין סירה כזו');
      nm = String(nm || '').replace(/[^֐-׿0-9 '"׳״-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
      if (nm.length < 2) return no('שם של 2 עד 14 אותיות בעברית');
      b.name = nm;
      return { ok: true, name: nm };
    },
    refuel(id) {
      const b = byId(id);
      if (!b) return no('אין סירה כזו');
      const need = stats(b).tank - b.fuel;
      if (need < 0.5) return no('המיכל מלא');
      // אין מספיק כסף למיכל מלא — ממלאים כמה שאפשר
      const pay = Math.min(this.fuelCost(b), Math.floor(money()));
      if (pay < 1 || !spend(pay, 'boat-fuel')) return no('אין מספיק כסף לתדלוק');
      const l = Math.min(need, pay / FUEL_PRICE);
      b.fuel = Math.min(stats(b).tank, b.fuel + l);
      return { ok: true, cost: pay, liters: Math.round(l), full: b.fuel > stats(b).tank - 0.5 };
    },
    // cat: engine | tank | fishing | elec (val — הדרגה הבאה), או paint (val — {hull, stripe, design})
    canOrder(id, cat, val) {
      const b = byId(id);
      if (!b || !UP[cat]) return no('אין שדרוג כזה');
      if (S.job) return no('המכונאי עובד עכשיו על סירה אחרת');
      const m = MOD[b.model];
      if (cat === 'paint') {
        const v = val || {};
        if ((v.hull && !HEX.test(v.hull)) || (v.stripe && !HEX.test(v.stripe))) return no('צבע לא מוכר');
        if ((v.hull || b.lv[0]) === b.lv[0] && (v.stripe || b.lv[1]) === b.lv[1] && (v.design == null || (v.design | 0) === (b.up.design || 0)) && b.up.anti) return no('זה הצבע והעיצוב שכבר על הסירה');
      } else if ((val | 0) !== (b.up[cat] || 0) + 1 || (val | 0) > upMax(m, cat)) return no((b.up[cat] || 0) >= upMax(m, cat) ? 'כבר בדרגה הגבוהה ביותר' : 'קודם הדרגה שלפניה');
      const price = upPrice(m, cat, cat === 'paint' ? 1 : val | 0);
      if (money() < price) return { ok: false, price, reason: `חסרים ${fmt(price - money())}` };
      return { ok: true, price };
    },
    order(id, cat, val) {
      const c = this.canOrder(id, cat, val);
      if (!c.ok) return c;
      if (!spend(c.price, 'boat-upgrade:' + cat)) return no('אין מספיק כסף');
      S.job = { boat: id, cat, val: cat === 'paint' ? { hull: (val || {}).hull || null, stripe: (val || {}).stripe || null, design: (val || {}).design == null ? null : int(val.design, 0, 2) } : val | 0, price: c.price, t: 0, sec: UP[cat].sec, applied: 0 };
      return { ok: true, price: c.price, job: S.job };
    },
    apply() {
      const J = S.job, b = J && byId(J.boat);
      if (!b || J.applied) return false;
      if (J.cat === 'paint') { if (J.val.hull) b.lv[0] = J.val.hull; if (J.val.stripe) b.lv[1] = J.val.stripe; if (J.val.design != null) b.up.design = J.val.design; b.up.anti = 1; } else b.up[J.cat] = J.val;
      J.applied = 1;
      return true;
    },
    finish() { const J = S.job; S.job = null; if (J) S.stats.upgrades++; return J; },
    save: () => JSON.parse(JSON.stringify(S)),
    load(s) {
      const d = s && typeof s === 'object' ? s : {}, taken = new Set(), ids = new Set();
      const boats = (Array.isArray(d.boats) ? d.boats : []).map((r) => (r && !ids.has(r.id) ? clean(r, taken) : null)).filter(Boolean).filter((b) => !ids.has(b.id) && ids.add(b.id));
      const st = d.stats || {};
      S = { v: 1, seq: Math.max(int(d.seq, 0, 1e6), boats.length), boats, job: null, stats: { bought: int(st.bought, 0, 1e6), sold: int(st.sold, 0, 1e6), upgrades: int(st.upgrades, 0, 1e6), trips: int(st.trips, 0, 1e6), tried: int(st.tried, 0, 1e6) } };
      const J = d.job;
      if (J && ids.has(J.boat) && UP[J.cat]) { S.job = { boat: J.boat, cat: J.cat, val: J.cat === 'paint' ? { ...(J.val || {}) } : int(J.val, 1, upMax(MOD[byId(J.boat).model], J.cat)), price: Number(J.price) || 0, t: Math.max(0, Number(J.t) || 0), sec: UP[J.cat].sec, applied: J.applied ? 1 : 0 }; }
    },
    models: () => MODELS,
  };
}
