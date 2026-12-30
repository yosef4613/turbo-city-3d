// הדיג הגדול — החישוב הנקי (בלי three, בלי מצב): איזה מין נושך, מתי, כמה הוא גדול, כמה הוא שוקל וכמה הוא שווה.
// הנוסחאות והמספרים מהמשחק הקודם כמו שהם: 057 (fishingSpeciesWeights, fishingSizeChances, fishSellValue, fishPriceRange),
// 074a (weights, effDepth, pickSize) — tests/fishing/engine.mjs משווה מול הקוד הישן עצמו.
// createFishEngine({ species, gear }) — הנתונים מ-data/fishing/{species,gear}.json. rnd — פונקציה 0..1 (בסימולציה: ctx.rng).
// water: 'pond' (בריכה/אגם) · 'shore' (מזח/חוף) · 'sea' (מהסירה)
import { priceOf } from './market.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const RARE = { 'FS-SE-05': 1, 'FS-SE-07': 1, 'FS-SE-12': 1 };   // לוקוס, ברקודה ומורנה — נדירים מהחוף
const ROCK = { 'FS-SE-05': 1, 'FS-SE-12': 1 };
export const WAITS = [2, 4, 6, 8, 10, 12];                      // שניות עד הנשיכה (fishingWaitMs)
export const SEA_TUNE = { w0: 2.2, w1: 4.4, reel: 1.25 };       // TUNE

/** חלק היום של הדגים: 'night' | 'dawn' (שחר ובין ערביים) | 'day' */
export const todOf = (h) => (h >= 20 || h < 5 ? 'night' : (h >= 5 && h < 8) || (h >= 17 && h < 20) ? 'dawn' : 'day');

export function createFishEngine({ species, gear }) {
  const SP = species.species, byId = new Map(SP.map((s) => [s.id, s]));
  const { sizeScale: SCALE, sizeValue: VAL, sizeOdds: ODDS, sizes: SIZES } = species;
  const rods = new Map(gear.rods.map((r) => [r.id, r])), seaRods = new Map(gear.seaRods.map((r) => [r.id, r]));
  const baits = new Map(gear.baits.map((b) => [b.id, b])), weights = new Map(gear.weights.map((w) => [w.id, w]));
  const lvOf = (rod) => (typeof rod === 'number' ? clamp(rod | 0, 1, 5) : (rods.get(rod) || { lv: 1 }).lv);
  const rodLv = (lv) => gear.rods[lvOf(lv) - 1];
  const speciesOf = (water) => SP.filter((s) => s.water.includes(water));
  const pick = (rows, rnd) => { const sum = rows.reduce((n, r) => n + r.w, 0); let r = rnd() * sum; for (const x of rows) { r -= x.w; if (r <= 0) return x.q; } return rows.length ? rows[rows.length - 1].q : null; };
  const pct = (rows) => { const sum = rows.reduce((n, r) => n + r.w, 0) || 1; return rows.map((r) => ({ id: r.q.id, name: r.q.name, pct: (r.w / sum) * 100 })); };

  // לחם עובד בכל מקום (מתנת העמדה הראשונה); במים מלוחים הוא מושך כמו תולעת ים, בלי תוספת גודל
  function baitFits(rod, bait, water) {
    const b = baits.get(bait), r = rods.get(rod) || rodLv(rod);
    if (!b || !r) return false;
    if (b.water !== water && !(b.key === 'bread' && water === 'shore')) return false;
    if (b.lure) return r.kind === 'spin' || r.kind === 'surf';
    if (b.water === 'pond' && water === 'pond') return r.baits.includes(b.id);
    return r.kind !== 'spin';
  }
  // סיכויי הגודל באחוזים [קטן, בינוני, גדול, שיא]
  function sizeChances(rod, bait, water) {
    const b = baits.get(bait), shift = b && b.water === water && b.shift ? b.shift : [0, 0, 0, 0];
    const p = (ODDS[water] || ODDS.shore)[lvOf(rod) - 1].map((v, i) => Math.max(0.1, v + shift[i]));
    const sum = p.reduce((a, c) => a + c, 0);
    return p.map((v) => (v * 100) / sum);
  }
  function speciesWeights(rod, bait, water, zone = 'pier') {
    const lv = lvOf(rod), b = baits.get(bait), fav = rodLv(lv).fish;
    return speciesOf(water).filter((q) => lv >= q.minRod).map((q) => {
      let w = water === 'shore' ? q.shore[b && b.water === 'shore' ? b.index : 0] : q.pond[b && b.water === 'pond' ? b.key : 'bread'];
      if (water === 'shore') {
        if (RARE[q.id]) w *= 0.07;
        if (zone === 'rock' && ROCK[q.id]) w *= 1.8;
        if (zone === 'sand' && q.id === 'FS-SE-13') w *= 1.7;
      }
      return { q, w: Math.max(0.005, w) * (1 + (lv - 1) * q.quality * 0.1) * (fav.includes(q.id) ? 1.6 : 1) };
    });
  }
  const speciesChances = (rod, bait, water, zone) => pct(speciesWeights(rod, bait, water, zone));
  // הדג הראשון של שחקן חדש: רק מין ששומרים, לא קטן מדי ולא גדול מדי
  const easyRows = (rows) => { const e = rows.filter((r) => r.q.keep && r.q.base >= 28 && r.q.base <= 60); return e.length ? e : rows; };
  /** הסיכויים כמו שהם בהטלה הבאה (הלוח בזמן הדיג): species — אחוז לכל מין, מהגבוה לנמוך; size — [קטן, בינוני, גדול, שיא] */
  function odds({ rod, bait, water, zone, easy = false }) {
    const rows = speciesWeights(rod, bait, water, zone);
    return { species: pct(easy ? easyRows(rows) : rows).sort((a, b) => b.pct - a.pct), size: easy ? [0, 100, 0, 0] : sizeChances(rod, bait, water) };
  }

  const weightKg = (id, len) => { const q = byId.get(id); return q ? q.k * Math.pow(len / 100, 3) : 0; };
  const valueOf = (id, size, len) => { const q = byId.get(id); return q ? Math.max(8, Math.round((q.value * VAL[size] * len) / q.base)) : 0; };
  // טווח האורך והמחיר של מין בגודל מסוים (מחירון)
  function priceRange(id, size) {
    const q = byId.get(id), minLen = Math.max(12, Math.round(q.base * SCALE[size] * 0.88)), maxLen = Math.max(12, Math.round(q.base * SCALE[size] * 1.1));
    return { minLen, maxLen, minPrice: valueOf(id, size, minLen), maxPrice: valueOf(id, size, maxLen) };
  }
  // דג אחד: { id, name, size 0..3, sizeName, len (ס"מ), kg, value, keep }
  // valueOf, priceRange — המחירים של המשחק הקודם; ה-value של דג שנתפס כבר בשקלים של היום (market.js)
  function makeFish(q, size, rnd, minLen = 12) {
    const len = Math.max(minLen, Math.round(q.base * SCALE[size] * (0.88 + rnd() * 0.22))), kg = weightKg(q.id, len);
    return { id: q.id, name: q.name, size, sizeName: SIZES[size], len, kg: kg < 10 ? Math.round(kg * 100) / 100 : Math.round(kg * 10) / 10, value: gear.pay ? priceOf(gear.pay, valueOf(q.id, size, len)) : valueOf(q.id, size, len), keep: q.keep };
  }
  const rollSize = (p, rnd) => { let r = rnd() * 100; for (let i = 0; i < 4; i++) { r -= p[i]; if (r < 0) return i; } return 3; };

  /** דג מהחוף או מהבריכה. easy — הדג הראשון של שחקן חדש: קטן או בינוני, ורק מין ששומרים */
  function catchFish({ rod, bait, water, zone, easy = false }, rnd) {
    let rows = speciesWeights(rod, bait, water, zone);
    if (easy) rows = easyRows(rows);
    let size = rollSize(sizeChances(rod, bait, water), rnd);
    if (easy) size = 1;
    return makeFish(pick(rows, rnd), size, rnd, water === 'pond' ? 12 : 7);
  }
  /** שניות עד הנשיכה. far 0..1 — כמה רחוק הטילו (הטלה טובה: עד 30% פחות), tod — שעת היום */
  function waitSec({ far = 0.5, tod = 'day', wave = 0, easy = false } = {}, rnd) {
    if (easy) return 3 + rnd() * 1.5;
    const w = WAITS[Math.floor(rnd() * WAITS.length)];
    return Math.max(1.8, w * (1.1 - 0.3 * clamp(far, 0, 1)) * (tod === 'dawn' ? 0.8 : 1) * (wave > 1.4 ? 1.25 : 1));
  }

  // ---------- ים עמוק (sea/* — מכונה 85) ----------
  // cfg: { rod: 'SR-JIG', bait: 'sea-jig', weight: 'w150', depth, bottomMode }; sea: { wind (קשר), wave (מ'), storm }
  function effDepth(cfg, bottom, sea) {
    const w = weights.get(cfg.weight), drift = 1 - clamp((sea.wind - 8) * 0.025 + (sea.wave - 0.6) * 0.12, 0, 0.5);
    const mx = cfg.weight === 'w0' ? w.max : Math.round(w.max * drift), reel = seaRods.get(cfg.rod).cap * 0.9;
    return Math.max(1, Math.min(cfg.bottomMode ? bottom : cfg.depth, bottom, mx, reel));
  }
  // hab: 'reef' | 'shelf' | 'open' | 'blue' | null (לא מעל נקודה) · moving — הסירה בשיט איטי (טרולינג)
  function seaWeights(cfg, { hab = null, bottom, sea, hour, moving = false }) {
    const T = todOf(hour), rod = seaRods.get(cfg.rod), D = effDepth(cfg, bottom, sea), bk = baits.get(cfg.bait).key, rows = [];
    for (const q of speciesOf('sea')) {
      const s = q.sea;
      let w = (hab ? s.hab[hab] || 0 : 0.6) * (s.bait[bk] || 0), why = '';
      if (!w) { rows.push({ q, w: 0, why: 'לא בפיתיון הזה או במקום הזה' }); continue; }
      const dr = s.depthNight && T === 'night' ? s.depthNight : s.depth;
      if (s.bottom) {
        if (!(bottom >= dr[0] && bottom <= dr[1])) { w *= 0.05; why = 'התחתית לא בעומק שלו'; } else if (D < bottom - 8) { w *= 0.08; why = 'צריך להגיע לתחתית'; }
      } else if (D < dr[0] || D > dr[1]) { w *= 0.07; why = `לא בעומק שלו (${dr[0]}–${dr[1]} מ׳)`; }
      if (rod.cls < (s.rodNight && T === 'night' ? s.rodNight : s.rod)) { w *= 0.3; why = why || 'צריך חכה כבדה יותר'; }
      if (s.tod === 'dawn' && T === 'dawn') w *= 1.7;
      else if (s.tod === 'night') w *= T === 'night' ? 1.9 : 0.55;
      else if (s.tod === 'day' && T === 'day') w *= 1.3;
      else if (T === 'night') w *= 0.6;
      if (sea.wave < 0.5 && !s.bottom) w *= 0.8; else if (sea.wave < 1.6) w *= 1.2; else w *= 0.6;
      if (cfg.weight === 'w0') w *= bk === 'plug' && moving && !s.bottom ? 2.2 : 0.25;
      rows.push({ q, w, why });
    }
    return rows;
  }
  const seaOdds = (cfg, env) => { const rows = seaWeights(cfg, env), sum = rows.reduce((n, r) => n + r.w, 0) || 1; return rows.map((r) => ({ id: r.q.id, name: r.q.name, pct: (100 * r.w) / sum, why: r.why })).sort((a, b) => b.pct - a.pct); };
  /** שניות עד הנשיכה בים, או null — אין כאן נשיכות (עומק, פיתיון או מקום לא מתאימים) */
  function seaWaitSec(cfg, env, rnd) {
    const sum = seaWeights(cfg, env).reduce((n, r) => n + r.w, 0);
    return sum < 0.05 ? null : (SEA_TUNE.w0 + rnd() * SEA_TUNE.w1) / clamp(sum / 14, 0.35, 1.7);
  }
  function seaSizeChances(rod, bait) {
    const o = ODDS.sea[seaRods.get(rod).cls - 1].slice(), k = baits.get(bait).key;
    if (k === 'live' || k === 'chunk') { o[0] -= 8; o[2] += 5; o[3] += 3; }
    return o;
  }
  function seaCatch(cfg, env, rnd) {
    const rows = seaWeights(cfg, env).filter((r) => r.w > 0);
    return rows.length ? makeFish(pick(rows, rnd), rollSize(seaSizeChances(cfg.rod, cfg.bait), rnd), rnd) : null;
  }

  return {
    SIZES, species: (id) => byId.get(id) || null, list: () => SP.slice(), speciesOf, rod: (id) => rods.get(id) || seaRods.get(id) || null, bait: (id) => baits.get(id) || null,
    lvOf, baitFits, sizeChances, speciesChances, odds, weightKg, valueOf, priceRange, catchFish, waitSec,
    effDepth, seaWeights, seaOdds, seaWaitSec, seaSizeChances, seaCatch,
  };
}

/** משקל לתצוגה: "740 ג׳" / "3.4 ק״ג" / "27 ק״ג" */
/** בלי משקל דגים — בערך (לפי העין); עם משקל דגים — מדויק */
export const kgAbout = (kg) => 'כ-' + (kg < 1 ? Math.max(10, Math.round(kg * 20) * 50) + ' ג׳' : (kg < 5 ? Math.round(kg * 2) / 2 : Math.round(kg)) + ' ק״ג');
export const kgExact = (kg) => (kg < 1 ? Math.max(1, Math.round(kg * 1000)) + ' ג׳' : (kg < 10 ? kg.toFixed(2) : kg.toFixed(1)) + ' ק״ג');
export const kgText = (kg) => (kg < 1 ? Math.max(1, Math.round(kg * 1000)) + ' ג׳' : (kg < 10 ? kg.toFixed(1) : Math.round(kg)) + ' ק״ג');
