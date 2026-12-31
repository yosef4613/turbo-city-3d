// טורבו אוויר — הקניות, ההאנגר והרישיונות (טהור: בלי DOM ובלי three). הנתונים: data/air/air.json. הבדיקה: tests/air/logic_node.mjs
import { AIR } from '../../shared/air_plan.js';
export const BAYS = AIR.bays.length;
/** r10-planes: כלי גדול מההאנגר (big ב-air.json) — חונה בעמדה הגדולה שבחוץ */
export const bigStand = () => ({ x: AIR.big.x, y: AIR.G, z: AIR.big.z, h: AIR.big.h });
const hexOk = (h) => typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h);

export function createModel(cfg) {
  let own = [], lic = {}, quiz = {}, paid = {}, best = {}, seq = 1, lesson = {}, told = false, work = {};
  const craft = (id) => cfg.models.find((m) => m.id === id) || null;
  const byId = (id) => own.find((o) => o.id === id) || null;
  const logoOk = (l) => cfg.logos.some((q) => q.id === l);
  const freeBay = () => { for (let i = 0; i < BAYS; i++) if (!own.some((o) => o.bay === i)) return i; return -1; };
  const licenseFor = (m) => cfg.licenses[m.lic] || null;

  return {
    craft, byId, freeBay, licenseFor,
    list: () => own, count: () => own.length,
    /** למה אי אפשר לקנות (null — אפשר) */
    buyBlock(id, money, chapter) {
      const m = craft(id); if (!m) return 'הדגם לא קיים';
      if (chapter != null && chapter < m.chapter) return `נפתח בפרק ${m.chapter} של הסיפור`;
      if (freeBay() < 0) return 'ההאנגר מלא. אפשר למכור כלי בלוח ההאנגר';
      if (m.big && own.some((o) => craft(o.m).big)) return 'העמדה הגדולה תפוסה';
      if (money < m.price) return 'אין מספיק כסף';
      return null;
    },
    add(id, o = {}) {
      const m = craft(id), bay = freeBay(); if (!m || bay < 0) return null;
      const r = { id: 'air' + seq++, m: id, color: hexOk(o.color) ? o.color : m.color, accent: hexOk(o.accent) ? o.accent : m.accent, logo: logoOk(o.logo) ? o.logo : 'turbo', bay, at: m.big ? bigStand() : 'bay', dmg: 0 };
      own.push(r); return r;
    },
    remove(id) { const i = own.findIndex((o) => o.id === id); return i < 0 ? null : own.splice(i, 1)[0]; },
    sellPrice(id) { const o = byId(id), m = o && craft(o.m); return m ? Math.round(m.price * cfg.sell * (1 - 0.4 * (o.dmg || 0)) / 50) * 50 : 0; },
    /** המחיר של שינוי מראה: צבע (גוף או פס) ו/או סמל */
    lookPrice(o, n) { let p = 0; if ((n.color && n.color !== o.color) || (n.accent && n.accent !== o.accent)) p += cfg.fees.paint; if (n.logo && n.logo !== o.logo) p += cfg.fees.logo; return p; },
    look(id, n) { const o = byId(id); if (!o) return false; if (hexOk(n.color)) o.color = n.color; if (hexOk(n.accent)) o.accent = n.accent; if (logoOk(n.logo)) o.logo = n.logo; return true; },
    homeOk(id) { const o = byId(id), m = o && craft(o.m); return !!(m && m.home); },
    atHome: () => own.find((o) => o.at === 'home') || null,
    // ---- רישיונות ----
    has: (l) => !!lic[l], licenses: () => Object.fromEntries(Object.keys(cfg.licenses).map((k) => [k, !!lic[k]])), licInfo: (l) => lic[l] || null,
    grant(l, info = {}) { if (!cfg.licenses[l] || lic[l]) return false; lic[l] = { at: info.at || 1, stars: info.stars || 1 }; return true; },
    quizOk: (l) => !!quiz[l], setQuiz(l) { quiz[l] = true; }, paid: (l) => !!paid[l], setPaid(l, v = true) { if (v) paid[l] = true; else delete paid[l]; },
    told: () => told, setTold() { told = true; }, lessonDone: (k) => !!lesson[k], setLesson(k) { lesson[k] = true; },
    // ---- עבודות אוויר ----
    jobsN: () => Object.values(work).reduce((a, b) => a + b, 0), jobTimes: (id) => work[id] || 0, jobDone(id) { work[id] = (work[id] || 0) + 1; },
    best: (k) => best[k] || null, setBest(k, t, stars) { const b = best[k]; if (!b || stars > b.stars || (stars === b.stars && t < b.t)) best[k] = { t: Math.round(t), stars }; },
    /** מה חסר לפני המבחן המעשי: null — אפשר */
    examBlock(l) { const L = cfg.licenses[l]; if (!L) return 'אין רישיון כזה'; if (lic[l]) return 'הרישיון כבר שלך'; for (const n of L.needs) if (!lic[n]) return `קודם צריך רישיון ${cfg.licenses[n].name}`; if (!quiz[l]) return 'קודם עוברים את המבחן העיוני, במחשב שבכיתה'; return null; },
    /** מותר להטיס את הכלי הזה עכשיו: true או סיבה קצרה */
    canFly(o) { const m = craft(o.m); return lic[m.lic] ? true : `צריך רישיון ${cfg.licenses[m.lic].name}. בית הספר נמצא באולם של טורבו אוויר`; },
    save: () => ({ v: 1, seq, own: own.map((o) => ({ ...o, at: typeof o.at === 'object' ? { ...o.at } : o.at })), lic: { ...lic }, quiz: { ...quiz }, paid: { ...paid }, best: { ...best }, lesson: { ...lesson }, told, work: { ...work } }),
    reset() { own = []; lic = {}; quiz = {}; paid = {}; best = {}; lesson = {}; seq = 1; told = false; work = {}; },
    /** שמירה ישנה (בלי air), חלקית או פגומה — נטענת מה שתקין, והשאר ברירת מחדל */
    load(s) {
      this.reset(); if (!s || typeof s !== 'object') return;
      told = !!s.told; if (s.work && typeof s.work === 'object') for (const [k, n] of Object.entries(s.work)) if (/^[a-z_]{2,20}$/.test(k) && Number.isFinite(n) && n > 0) work[k] = Math.min(9999, Math.floor(n)); const used = new Set();
      for (const o of Array.isArray(s.own) ? s.own : []) {
        const m = o && craft(o.m); if (!m || own.length >= BAYS) continue;
        let bay = Number.isInteger(o.bay) && o.bay >= 0 && o.bay < BAYS && !used.has(o.bay) ? o.bay : -1; if (bay < 0) for (let i = 0; i < BAYS; i++) if (!used.has(i)) { bay = i; break; }
        used.add(bay);
        const at = o.at === 'home' && m.home ? 'home' : o.at && typeof o.at === 'object' && [o.at.x, o.at.y, o.at.z, o.at.h].every(Number.isFinite) ? { x: o.at.x, y: o.at.y, z: o.at.z, h: o.at.h } : m.big ? bigStand() : 'bay';
        own.push({ id: typeof o.id === 'string' ? o.id : 'air' + (own.length + 1), m: o.m, color: hexOk(o.color) ? o.color : m.color, accent: hexOk(o.accent) ? o.accent : m.accent, logo: logoOk(o.logo) ? o.logo : 'turbo', bay, at, dmg: Math.max(0, Math.min(1, +o.dmg || 0)), ...(o.fly ? { fly: true } : {}) });
      }
      const pick = (src, val) => { const r = {}; for (const k in cfg.licenses) if (src && src[k]) r[k] = val(src[k]); return r; };
      lic = pick(s.lic, (q) => ({ at: +q.at || 1, stars: Math.max(1, Math.min(3, +q.stars || 1)) })); quiz = pick(s.quiz, () => true); paid = pick(s.paid, () => true);
      for (const k of ['heli', 'plane']) { if (s.best && s.best[k] && Number.isFinite(s.best[k].t)) best[k] = { t: s.best[k].t, stars: +s.best[k].stars || 1 }; if (s.lesson && s.lesson[k]) lesson[k] = true; }
      seq = Math.max(1, +s.seq || 1, ...own.map((o) => (parseInt(o.id.slice(3), 10) || 0) + 1));
    },
  };
}
