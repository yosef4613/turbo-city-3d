// החווה — הכללים בלבד (בלי three ובלי מנוע): מצב כל חלקה, העבודה עליה, הצמיחה לפי השעון, התיק והמכירה.
// מהמשחק הקודם (074v_farm.js, 074v_farm_plots.js): 11 גידולים, זמנים, מחירי זרעים, יבול ומחיר ליחידה, קטיף ביד 0.6 שנ' ליחידה,
// קציר במכונה 40 ₪ ו-‎+2 יחידות, "נמוכים בלבד" ליד אורות הגישה. נוסף: חרישה והשקיה, עבודה שמתקדמת על פני החלקה, 4 שלבים שרואים.
// phase של חלקה: raw (שלף) → plowed (חרוש) → sown (זרוע, מחכה למים) → growing (מושקה) → [ready לפי הזמן] → קציר → raw.
// op — עבודה באמצע: { kind:'plow'|'sow'|'water'|'harvest', by:'hand'|'tractor', cells:Uint8Array, n } — אילו משבצות כבר נעשו.
import { PLOTS } from '../../shared/farm.js';

export const CELL = 2; // מ'
export const OPS = { raw: 'plow', plowed: 'sow', sown: 'water', ready: 'harvest' };
export const OP_NAME = { plow: 'חרישה', sow: 'זריעה', water: 'השקיה', harvest: 'קציר' };
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

export function createRules(cfg) {
  const crops = cfg.crops, byId = Object.fromEntries(crops.map((c) => [c.id, c]));
  const plots = new Map();
  const S = { clock: 0, seeds: {}, bag: {}, n: { sown: 0, harvested: 0, sold: 0, earned: 0, machine: 0 }, pref: null, visited: false, apples: { ripeAt: 0 }, mkt: {} };
  let rev = 0;
  for (const p of PLOTS) plots.set(p.id, { p, nu: Math.round(p.w / CELL), nv: Math.round(p.d / CELL), phase: 'raw', crop: null, planted: 0, ready: 0, water: false, op: null, mine: false, told: false, rev: 0 });

  // ---------- מה גדל בחווה כשמגיעים בפעם הראשונה ----------
  // במשחק הקודם כל 20 החלקות התחילו מוכנות; כאן חלק מוכן, חלק גדל, חלק חרוש וחלק שלף — כדי לראות את כל השלבים (ולא 5,000 ₪ במתנה)
  const START = {
    'A6-WHEAT': 1, 'D1-GH-E-S': 1, 'C0-SUNFL': 1, 'A6-VEG': 1,
    'C1-SUNFL': 0.7, 'A6-CORN': 0.66, 'D1-GH-W-N': 0.75, 'D0-MELON': 0.35, 'D1-GH-E-N': 0.3, 'C1-WHEAT': 0.1,
    'C1-VEG': 'plowed', 'D1-FIELD': 'plowed', 'D1-GH-W-S': 'plowed', 'D0-POTATO': 'plowed',
  };
  function reset() {
    S.clock = 0; S.seeds = {}; S.bag = {}; S.n = { sown: 0, harvested: 0, sold: 0, earned: 0, machine: 0 }; S.pref = null; S.visited = false; S.apples = { ripeAt: 0 }; S.mkt = {};
    for (const [id, s] of plots) {
      const v = START[id];
      s.op = null; s.mine = false; s.told = true; s.crop = null; s.planted = 0; s.ready = 0; s.phase = v === 'plowed' ? 'plowed' : 'raw';
      if (typeof v === 'number') { const c = byId[s.p.def]; s.crop = c.id; s.phase = 'growing'; s.planted = -c.grow * v; s.ready = c.grow * (1 - v); }
      touch(s);
    }
  }
  const touch = (s) => { s.rev = ++rev; };

  // ---------- הזמן ----------
  const isReady = (s) => s.phase === 'growing' && S.clock >= s.ready;
  const progress = (s) => (s.phase !== 'growing' ? 0 : s.ready <= s.planted ? 1 : Math.min(1, Math.max(0, (S.clock - s.planted) / (s.ready - s.planted))));
  // 0 ריק · 1 נבט · 2 צעיר · 3 פריחה · 4 מוכן. זרוע ולא מושקה — נבטים קטנים (כדי לראות שמשהו נזרע)
  function stage(s) {
    if (s.phase === 'sown') return 1;
    if (s.phase !== 'growing') return 0;
    if (isReady(s)) return 4;
    const u = progress(s), T = cfg.stages;
    return u < T[0] ? 1 : u < T[1] ? 2 : 3;
  }
  const phase = (s) => (isReady(s) ? 'ready' : s.phase);
  const need = (s) => (s.op ? s.op.kind : OPS[phase(s)] || null);
  const fits = (s, crop) => { const c = byId[crop]; return !!c && c.kind === s.p.kind && (!s.p.low || cfg.low.includes(crop)); };
  const cropsFor = (s) => crops.filter((c) => fits(s, c.id));

  // ---------- עבודה ----------
  // מה אפשר לעשות עכשיו; מחזיר true או את הסיבה בעברית. crop — רק לזריעה
  function can(s, kind, by, crop, money = Infinity) {
    if (s.op) return s.op.kind === kind ? true : 'קודם מסיימים את ' + OP_NAME[s.op.kind];
    if (OPS[phase(s)] !== kind) return phase(s) === 'growing' ? 'עוד גדל' : 'לא עכשיו';
    if (by === 'tractor' && s.p.gh) return 'בחממה עובדים ביד';
    if (kind === 'sow') {
      if (!crop) return 'בוחרים מה לזרוע';
      if (!fits(s, crop)) return s.p.low && byId[crop] && byId[crop].kind === s.p.kind ? 'כאן זורעים רק גידולים נמוכים' : 'הגידול לא מתאים לחלקה הזאת';
      if (!(S.seeds[crop] > 0)) return 'אין זרעים של ' + byId[crop].name;
    }
    if (kind === 'harvest' && by === 'tractor') {
      if (!byId[s.crop].machine) return 'את ' + byId[s.crop].name + ' קוטפים ביד';
      if (money < cfg.machine.fee) return 'אין מספיק כסף לקציר בטרקטור';
    }
    return true;
  }
  function begin(s, kind, by, crop) {
    if (s.op) { s.op.by = by; return s.op; }
    if (kind === 'sow') { S.seeds[crop]--; if (S.seeds[crop] <= 0) delete S.seeds[crop]; s.crop = crop; }
    s.op = { kind, by, cells: new Uint8Array(s.nu * s.nv), n: 0 };
    touch(s);
    return s.op;
  }
  const total = (s) => s.nu * s.nv;
  const done01 = (s) => (s.op ? s.op.n / total(s) : 0);
  function cover(s, i) { if (!s.op || s.op.cells[i]) return false; s.op.cells[i] = 1; s.op.n++; touch(s); return true; }
  // ביד: עוברים שורה אחר שורה, הלוך וחזור — עד החלק k מהחלקה
  function coverTo(s, k) {
    if (!s.op) return;
    const N = total(s), m = Math.min(N, Math.floor(k * N + 1e-6));
    for (let q = 0; q < m; q++) { const j = Math.floor(q / s.nu), a = q % s.nu; cover(s, j * s.nu + (j & 1 ? s.nu - 1 - a : a)); }
  }
  const handSec = (s, kind) => (kind === 'harvest' ? Math.max(cfg.hand.min, byId[s.crop].yield * cfg.hand.perUnit) : cfg.work[kind] * (s.p.kind === 'beds' ? 0.7 : 1));
  // סיום העבודה → { kind, crop, units? }
  function finish(s) {
    const op = s.op; if (!op) return null;
    const c = byId[s.crop], out = { kind: op.kind, by: op.by, crop: s.crop };
    s.op = null;
    if (op.kind === 'plow') { s.phase = 'plowed'; s.crop = null; }
    else if (op.kind === 'sow') { s.phase = 'sown'; s.planted = S.clock; s.mine = true; s.told = false; S.n.sown++; if (s.p.gh) water(s); } // בחממה — טפטוף
    else if (op.kind === 'water') water(s);
    else if (op.kind === 'harvest') {
      out.units = c.yield + (op.by === 'tractor' ? cfg.machine.bonus : 0);
      S.bag[c.id] = (S.bag[c.id] || 0) + out.units; S.n.harvested += out.units; if (op.by === 'tractor') S.n.machine++;
      s.last = s.crop; s.phase = 'raw'; s.crop = null; s.planted = s.ready = 0;
    }
    touch(s);
    return out;
  }
  /** סיפור צד: חלקה ריקה, שאין בה גידול של השחקן, מתמלאת בגידול בשל */
  function ripen(s, crop) { if (s.op || s.phase === 'sown' || s.phase === 'growing' || !fits(s, crop)) return false; const c = byId[crop]; s.crop = crop; s.phase = 'growing'; s.planted = S.clock - c.grow; s.ready = S.clock; s.mine = false; s.told = true; touch(s); return true; }
  function water(s) { const c = byId[s.crop]; s.phase = 'growing'; s.planted = S.clock; s.ready = S.clock + c.grow; }

  // ---------- תפוחים ----------
  const applesRipe = () => S.clock >= S.apples.ripeAt;
  function pickApples() { if (!applesRipe()) return 0; S.apples.ripeAt = S.clock + cfg.apple.grow; S.bag.apple = (S.bag.apple || 0) + cfg.apple.yield; S.n.harvested += cfg.apple.yield; return cfg.apple.yield; }

  // ---------- קנייה ומכירה (הכסף — אצל מי שקורא) ----------
  const goods = Object.fromEntries((cfg.goods || []).map((g) => [g.id, g])); // התוצרת של החיות (r8-herd)
  const item = (id) => (id === 'apple' ? cfg.apple : byId[id] || goods[id]);
  // ביקוש: המחיר של המשחק הישן הוא המחיר המלא. מי שמוכר הרבה מאותו גידול מוריד אותו (cfg.market), והוא חוזר עם הזמן —
  // בלי זה 20 חלקות ברצף הרוויחו כמעט כמו כל העסקים בעיר יחד (tests/farm/balance_node.mjs)
  const M = cfg.market || { free: Infinity, step: 0, floor: 1, recover: 0 };
  const sat = (id) => { const m = S.mkt[id]; return m ? Math.max(0, m.n - ((S.clock - m.t) / 60) * M.recover) : 0; };
  const unit = (id, n, bonus) => Math.round(item(id).price * Math.max(M.floor, 1 - Math.max(0, n - (item(id).free || M.free)) * M.step) * (1 + bonus));
  const priceOf = (id, bonus = 0) => unit(id, sat(id), bonus);
  const sellValue = (id, k, bonus = 0) => { let sum = 0; const n = sat(id); for (let i = 0; i < k; i++) sum += unit(id, n + i, bonus); return sum; };
  function sell(id, all, bonus = 0) { const n = sat(id), k0 = all ? S.bag[id] || 0 : 1, sum = sellValue(id, Math.min(k0, S.bag[id] || 0), bonus), k = take(id, all); if (!k) return { n: 0, sum: 0 }; S.mkt[id] = { n: n + k, t: S.clock }; return { n: k, sum }; }
  function addBag(id, n) { if (item(id) && n > 0) S.bag[id] = Math.min(9999, (S.bag[id] || 0) + Math.floor(n)); }
  function addSeeds(id, n = 1) { S.seeds[id] = (S.seeds[id] || 0) + n; }
  function takeHome(id, n) { const have = S.bag[id] || 0, k = Math.max(0, Math.min(have, Math.floor(n) || 0)); if (k) { S.bag[id] = have - k; if (!S.bag[id]) delete S.bag[id]; } return k; }
  function take(id, all) { const have = S.bag[id] || 0, k = all ? have : Math.min(1, have); if (!k) return 0; S.bag[id] = have - k; if (!S.bag[id]) delete S.bag[id]; S.n.sold += k; return k; }

  // ---------- שמירה ----------
  function save() {
    const P = {};
    for (const [id, s] of plots) {
      const o = { f: s.phase };
      if (s.crop) o.c = s.crop;
      if (s.last) o.l = s.last;
      if (s.phase === 'growing' || s.phase === 'sown') { o.p = Math.round(s.planted * 10) / 10; o.r = Math.round(s.ready * 10) / 10; }
      if (s.mine) o.m = 1;
      if (s.told) o.t = 1;
      if (s.op) o.op = { k: s.op.kind, b: s.op.by, s: Array.from(s.op.cells).join('') };
      P[id] = o;
    }
    return { v: 1, clock: Math.round(S.clock * 10) / 10, plots: P, seeds: { ...S.seeds }, bag: { ...S.bag }, n: { ...S.n }, pref: S.pref, visited: S.visited, apples: S.apples.ripeAt, mkt: Object.fromEntries(Object.keys(S.mkt).filter((k) => sat(k) > 0).map((k) => [k, Math.round(sat(k) * 10) / 10])) };
  }
  const PH = new Set(['raw', 'plowed', 'sown', 'growing']);
  const cleanBag = (o, ok) => { const r = {}; for (const [k, v] of Object.entries(o || {})) if (ok(k) && num(v) >= 1) r[k] = Math.min(9999, Math.floor(v)); return r; };
  function load(d) {
    reset();
    if (!d || typeof d !== 'object' || !d.plots) return; // שמירה מלפני החווה — מצב התחלתי
    S.clock = Math.max(0, num(d.clock));
    S.seeds = cleanBag(d.seeds, (k) => byId[k]); S.bag = cleanBag(d.bag, (k) => !!item(k));
    for (const k of Object.keys(S.n)) S.n[k] = Math.max(0, num(d.n && d.n[k]));
    S.pref = byId[d.pref] ? d.pref : null; S.visited = !!d.visited; S.apples.ripeAt = num(d.apples);
    for (const [k, v] of Object.entries(d.mkt || {})) if (item(k) && num(v) > 0) S.mkt[k] = { n: Math.min(9999, v), t: S.clock };
    for (const [id, s] of plots) {
      const o = d.plots[id]; if (!o || !PH.has(o.f)) continue;
      const c = fits(s, o.c) ? o.c : null;
      s.phase = (o.f === 'sown' || o.f === 'growing') && !c ? 'raw' : o.f; s.crop = c; s.last = byId[o.l] ? o.l : undefined;
      s.planted = num(o.p); s.ready = num(o.r); s.mine = !!o.m; s.told = !!o.t; s.op = null;
      if (s.phase === 'growing') { const g = byId[c].grow; if (!(s.ready > s.planted) || s.ready - s.planted > g * 1.01) s.ready = s.planted + g; }
      if (o.op && OP_NAME[o.op.k] && typeof o.op.s === 'string' && o.op.s.length === total(s) && (o.op.k !== 'sow' || c) && (OPS[phase(s)] === o.op.k)) {
        s.op = { kind: o.op.k, by: o.op.b === 'tractor' ? 'tractor' : 'hand', cells: Uint8Array.from(o.op.s, (q) => (q === '1' ? 1 : 0)), n: 0 };
        s.op.n = s.op.cells.reduce((a, b) => a + b, 0);
      }
      touch(s);
    }
  }
  reset();
  return {
    S, plots, crops, byId, cfg, get: (id) => plots.get(id) || null, tick(sec) { if (sec > 0) S.clock += sec; }, reset,
    phase, stage, progress, isReady, need, fits, cropsFor, can, begin, ripen, cover, coverTo, finish, done01, total, handSec,
    left: (s) => (s.phase === 'growing' ? Math.max(0, Math.ceil(s.ready - S.clock)) : 0),
    applesRipe, pickApples, item, priceOf, sellValue, sell, addSeeds, addBag, take, takeHome, save, load, get rev() { return rev; }, bump() { for (const s of plots.values()) touch(s); },
  };
}
