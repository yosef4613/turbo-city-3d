// כסף ומוסך (economy) — המערכת המלאה. החוזה: PLAN.md סעיף 12.9. הנתונים: data/economy/econ.json.
// הכסף (הכנסות והוצאות עם סיבה והיסטוריה), המוסך של טורבו (שדרוגים 3 רמות, תיקון, צבע, קניית רכבים — עם תצוגה לפני קנייה),
// הנכסים לקנייה (holdings.js: 45 נכסים ו-4 חברות, הרשימה ב-assets.js), 5 העבודות (שכר לפי מרחק/זמן/מקום, XP ודרגות), פתיחת יכולות לפי הסיפור.
// לא נוגעת ב-DOM: המסך של המוסך הוא של ui (אפליקציית המוסך בטלפון) — כאן הנתונים (garageView) והפעולות.
// התצוגה לפני קנייה: רכב תצוגה על "במה מסתובבת" מול המוסך (vehicles.spawn + teleport) ומצלמה עליו (player.cameraCut).
import { PARTS, MAX_LEVEL, quoteJob, rankInfo, repairPrice, assetLock, partEffect, statBars, damage01, storyXp } from './model.js';
import { createHoldings, MALL } from './holdings.js';
import { createLive } from './live.js';
import { createPortMark } from './port_mark.js';
import { createShowroom } from './showroom.js';
import { createTuning } from './tuning.js';
import { createInstaller } from './install.js';
import { createDemo } from './demo.js';
import { createStyle } from './style.js'; // חישוקים וגג (r5-careers)
import { createFuel } from './fuel.js'; // דלק ותדלוק (r5-careers)
import { createAdmire } from './admire.js'; // אנשים ברחוב מגיבים לרכב מעוצב (r9-mygarage)
import { createSummon } from './summon.js'; // הרכב שלי מגיע אליי (r9-mygarage)
import { createTow } from './towservice.js'; // שירות הגרירה בטלפון (r5-careers)

const HIST_MAX = 40;
const TAKE_R = 60;    // מ' — רכב שלך שקרוב אליך: נכנסים אליו במקום; רחוק יותר — מביאים אותו למוסך
const TOW_FEE = 150;  // גרירה ותיקון של רכב שלך שהושבת או טבע (כמו player/rescue.js)
const FREE_ROAM = ['garage', 'garage_upgrades', 'jobs:taxi', 'jobs:delivery', 'jobs:tow', 'jobs:ambulance', 'jobs:ground', 'jobs:port', 'jobs:races'];
// כשאין ב-vehicles את הדגם המבוקש (גרסת הגיבוי) — הסוג הקרוב
const TYPE_FALLBACK = { hatch: 'hatch', sedan: 'sedan', pickup: 'van', minivan: 'van', jeep: 'van', ev: 'sedan', suv: 'van', sport: 'sport', luxury: 'sedan', wedge: 'sport', comet: 'sport', oldpickup: 'van', tow: 'tow', racecar: 'sport' };
const UNLOCK_TEXT = { garage: 'נפתח במשימה 2 — המפתחות', garage_upgrades: 'נפתח במשימה 8 — השדרוג של שבתאי', lighthouse_on: 'נפתח אחרי המירוץ הגדול' };

export default function create() {
  let ctx = null;
  let cfg = null;
  let storyMap = new Map(); // מזהה משימה → פרק
  let lastOfChapter = new Set();

  // ---- המצב (נשמר) ----
  let money = 500;
  const unlockedSet = new Set();
  const up = { engine: 0, brakes: 0, grip: 0, nitro: 0 };
  const ownedCars = new Set(); // מזהי דגמים (econ.vehicles.list) + 'story:<key>'
  let hold = null; // הנכסים — holdings.js
  let portMark = null; // הסמל של טורבו במסוף הנמל — port_mark.js
  let live = null; // אירועים ועובדים ליד העסקים — live.js
  let signsOn = 0, signsDirty = true; // "בבעלות טורבו" ליד הדלתות — owner_sign.js, מצויר בשלטי העיר
  const jobs = {}; // id → {xp, count, earned}
  const done = new Set(); // משימות שהסתיימו (למתנות ולפרק)
  let chapter = 1;
  let lastAbsHour = null, paidT = 0; // paidT — זמן המשחק (clock.t) של התשלום האחרון
  const fromHour = () => { paidT = ctx.clock.t - ((ctx.clock.tod % 1) * 60) / (ctx.clock.scale || 1); }; // התחילו באמצע שעה — החלק שעבר נחשב
  const hist = [];
  const stats = { earned: {}, spent: {} };

  // ---- מצב ריצה (לא נשמר) ----
  let freeRoam = false;
  let tick = 0;
  let appliedKey = '';
  const myCars = new Map(); // vid → מזהה דגם (רכבים שהמערכת הוציאה מהמוסך)
  const knownColor = new Map(); // vid → hex
  const carPaint = {}; // דגם שבבעלותך → הצבע ששילמת עליו (נשמר)
  let curCar = null; // הדגם שבבעלותך שהשחקן נוהג/נהג בו אחרון (נשמר — אחרי טעינה הרכב שלידו הוא אותו רכב, לא עוד אחד)
  let garage = { at: false, opened: false };
  let showroom = null;
  let demo = null;
  let style = null, fuel = null, tow = null; // r5-careers
  let tuning = null; // השדרוגים שרואים על הרכב (tuning.js)
  let admire = null, installWait = null; // installWait — ההתקנה מחכה שהשחקן יצא מהמוסך
  let summon = null; // הזמנת רכב שלי מהטלפון (summon.js)
  let installer = null; // הרכב על מתקן ההרמה (install.js)

  // ---------- עזר ----------
  const api_ = (id) => ctx.api(id);
  const fn = (id, name) => { const a = api_(id); const f = a && a[name]; return typeof f === 'function' ? f : null; };
  const call = (id, name, ...args) => { const f = fn(id, name); return f ? f(...args) : undefined; };
  const absHour = () => (ctx.clock.day - 1) * 24 + Math.floor(ctx.clock.tod);
  const cur = () => (freeRoam ? 6 : chapter);
  const isUnlocked = (f) => unlockedSet.has(f) || (freeRoam && FREE_ROAM.includes(f));

  function change(delta, reason, cat) {
    delta = Math.round(delta);
    if (!delta || !Number.isFinite(delta)) return;
    money = Math.max(0, money + delta);
    const c = cat || String(reason || '').split(':')[0] || 'other';
    const bucket = delta > 0 ? stats.earned : stats.spent;
    bucket[c] = (bucket[c] || 0) + Math.abs(delta);
    hist.push({ t: Math.round(ctx.clock.t), day: ctx.clock.day, tod: Math.round(ctx.clock.tod * 100) / 100, delta, reason: reason || '', money });
    if (hist.length > HIST_MAX) hist.shift();
    ctx.emit('money:changed', { money, delta, reason: reason || '' });
  }

  const jobXp = () => { let xp = 0; for (const s of Object.values(jobs)) xp += s.xp || 0; return xp; };
  // נעילת נכס (model.js assetLock). story — קנייה מהסיפור או מבדיקה (buyBusiness): בלי התנאי של משימה 2
  const lockOf = (a, story) => (a.trips && !story && (call('fishing', 'trawlTrips') || 0) < a.trips ? `אחרי ${a.trips} הפלגות עם הצוות (עשית ${call('fishing', 'trawlTrips') || 0})` : null) || assetLock(cfg, a, { ready: story || isUnlocked(cfg.businesses.firstNeed.unlock), chapter: cur(), xp: jobXp() });
  const priceOff = (p, off) => (off > 0 ? Math.round((p * (1 - Math.min(0.08, off))) / 10) * 10 : p);
  function lockReason(unlock, ch, price) {
    if (unlock && !isUnlocked(unlock)) return UNLOCK_TEXT[unlock] || 'עוד לא נפתח';
    if (ch && cur() < ch) return `נפתח בפרק ${ch}`;
    if (price != null && money < price) return 'אין מספיק כסף';
    return null;
  }

  // ---------- רכבים ----------
  const carById = (id) => cfg.vehicles.list.find((v) => v.id === id) || null;
  function resolveType(model) {
    const types = call('vehicles', 'types') || [];
    const cands = [model.type, model.id, model.q, ...(model.types || [])].filter(Boolean);
    for (const c of cands) if (types.includes(c)) return c;
    for (const c of cands) if (TYPE_FALLBACK[c] && types.includes(TYPE_FALLBACK[c])) return TYPE_FALLBACK[c];
    return cands[0];
  }
  // ערך הרכב (לתיקון): לפי הקטלוג או הסיפור
  function valueOfType(type) {
    const m = cfg.vehicles.list.find((v) => v.id === type || v.q === type);
    if (m && m.price) return m.price;
    for (const s of Object.values(cfg.vehicles.story)) if (s.types.includes(type)) return s.value;
    return cfg.repair.defaultValue;
  }
  const playerVid = () => call('player', 'vehicle') || null;

  function applyUpgrades(vid) {
    if (!vid) return;
    call('vehicles', 'setUpgrades', vid, { ...up });
    appliedKey = vid + ':' + PARTS.map((p) => up[p]).join('');
  }

  // ---------- עבודות ----------
  const jobId = (j) => (cfg.jobs.alias[j] || j);
  const jobState = (id) => jobs[id] || (jobs[id] = { xp: 0, count: 0, earned: 0 });
  function placeStyle(info) {
    if (info.style) return info.style;
    let p = null;
    const tgt = info.dropoff || info.to || info.poi;
    if (typeof tgt === 'string') p = call('world', 'poi', tgt);
    else if (tgt && Number.isFinite(tgt.x)) p = tgt;
    else if (Number.isFinite(info.x) && Number.isFinite(info.z)) p = info;
    if (!p) return null;
    const d = call('world', 'district', p.x, p.z);
    return d ? (typeof d === 'string' ? d : d.style || null) : null;
  }
  function quote(job, info = {}) {
    const id = jobId(job);
    const tod = ctx.clock.tod;
    const weather = call('render', 'weather');
    const full = {
      ...info,
      style: placeStyle(info),
      night: info.night != null ? info.night : tod >= 22 || tod < 5,
      storm: info.storm != null ? info.storm : weather === 'storm' || weather === 'rain',
      xp: jobState(id).xp,
    };
    return quoteJob(cfg, id, full);
  }

  // ---------- התצוגה לפני קנייה ----------
  function previewStart(kind, data) {
    if (!showroom) return null;
    // בזמן נסיעה — בלי מצלמה על הבמה (קודם המצלמה עזבה את הכביש והרכב המשיך לנסוע בלי שרואים)
    const mine = playerVid(), mv = mine ? call('vehicles', 'get', mine) : null;
    if (mv && Math.abs(mv.kmh || 0) > 12) { showroom.stop(); return null; }
    const res = showroom.start(kind, data);
    if (res) ctx.emit('garage:preview', { kind, id: data.id || data.part || data.color || null, price: data.price || 0 });
    return res;
  }

  // ---------- הקטלוגים ----------
  function upgradeCatalog() {
    const out = [];
    for (const part of cfg.upgrades.order) {
      const P = cfg.upgrades.parts[part];
      for (const L of P.levels) {
        const owned = up[part] >= L.level;
        const reason = owned ? null : up[part] !== L.level - 1 ? 'קודם הרמה הקודמת' : lockReason(L.unlock, L.chapter, L.price);
        out.push({ part, level: L.level, price: L.price, name: P.name + ' ' + L.level, title: L.name, desc: P.desc, icon: P.icon, owned, available: !owned && !reason, reason, effect: partEffect(cfg, part, L.level) });
      }
    }
    return out;
  }
  const chased = () => Number(call('police', 'wanted')) > 0;
  function paintCatalog() {
    const P = cfg.paint;
    const base = P.palette.map((c) => ({ id: c.id, name: c.name, hex: c.hex, price: P.price, special: false, locked: !isUnlocked('garage'), reason: isUnlocked('garage') ? null : UNLOCK_TEXT.garage }));
    const sp = P.special.map((c) => { const r = lockReason(c.unlock, c.chapter); return { id: c.id, name: c.name, hex: c.hex, price: c.price, special: true, note: c.note || '', locked: !!r, reason: r }; });
    return [...base, ...sp];
  }
  const colorOf = (vid) => { const st = call('vehicles', 'saveState', vid); return knownColor.get(vid) || (st && st.color) || null; };
  // הצבע של רכב שעוד לא נצבע: קבוע לדגם (מהצבעים שלו) — כדי שמה שרואים בסוכנות הוא מה שמקבלים
  function colorFor(id, m) {
    if (carPaint[id]) return carPaint[id]; if (m && m.color) return m.color;
    const spec = m && call('vehicles', 'spec', resolveType(m)), L = (spec && spec.colors) || []; if (!L.length) return undefined;
    let n = 7; for (const ch of String(id)) n = (n * 31 + ch.charCodeAt(0)) >>> 0; return L[n % L.length];
  }
  const sameColor = (vid, hex) => String(colorOf(vid) || '').toLowerCase() === String(hex).toLowerCase();
  function paintById(color) {
    if (!color) return null;
    const s = String(color).toLowerCase();
    return paintCatalog().find((c) => c.id === color || c.hex.toLowerCase() === s) || null;
  }
  function vehicleCatalog() {
    return cfg.vehicles.list.map((v) => {
      const owned = !!v.owned || ownedCars.has(v.id);
      const reason = owned ? null : lockReason('garage', v.chapter, v.price);
      return { id: v.id, q: v.q, type: resolveType(v), name: v.name, price: v.price, chapter: v.chapter, class: v.class, desc: v.desc, color: colorFor(v.id, v), custom: owned && tuning ? tuning.customOf(v.id) : null, owned, available: !owned && !reason, reason, vid: [...myCars].find(([, m]) => m === v.id)?.[0] || null };
    });
  }
  function ownedVehicles() {
    const out = [];
    for (const v of cfg.vehicles.list) if (v.owned || ownedCars.has(v.id)) out.push({ id: v.id, name: v.name, type: resolveType(v), color: colorFor(v.id, v), custom: tuning ? tuning.customOf(v.id) : null, story: false, vid: [...myCars].find(([, m]) => m === v.id)?.[0] || null });
    for (const [k, s] of Object.entries(cfg.vehicles.story)) if (ownedCars.has('story:' + k)) out.push({ id: 'story:' + k, name: s.name, type: resolveType({ id: s.types[0], types: s.types }), color: colorFor('story:' + k, modelOf('story:' + k)), custom: tuning && !s.boat ? tuning.customOf('story:' + k) : null, story: true, boat: !!s.boat, vid: [...myCars].find(([, m]) => m === 'story:' + k)?.[0] || null });
    return out;
  }
  function modelOf(id) {
    if (String(id).startsWith('story:')) { const s = cfg.vehicles.story[id.slice(6)]; return s ? { id: s.types[0], types: s.types, name: s.name, color: s.color } : null; }
    return carById(id);
  }

  // הרכב שלך שה-vid הזה הוא: מה שהוצאת מהמוסך; או הטנדר של סבא ורכב שהסיפור נתן — אותו דגם ואותו צבע, כשהם לא בחוץ.
  // רכב אחר מאותו דגם (מהרחוב, של משימה) אינו שלך, ולא מקבל את החלקים
  function idOf(vid) {
    if (!vid) return null; if (myCars.has(vid)) return myCars.get(vid);
    const v = call('vehicles', 'get', vid); if (!v || (vid !== playerVid() && vid !== call('player', 'lastVehicle'))) return null;
    const col = String(colorOf(vid) || '').toLowerCase(), hit = ownedVehicles().find((o) => o.type === v.type && !o.boat && (o.story || (carById(o.id) || {}).owned) && String(o.color || '').toLowerCase() === col && !(o.vid && call('vehicles', 'get', o.vid)));
    return hit ? hit.id : null;
  }
  const isMine = (id) => ownedCars.has(id) || !!(carById(id) && carById(id).owned);
  // ה-vid של רכב שבבעלותך אם הוא בחוץ (או null)
  function vidOf(id) {
    const vid = [...myCars].find(([, m]) => m === id)?.[0] || null;
    if (vid && !call('vehicles', 'get', vid)) { myCars.delete(vid); return null; }
    return vid;
  }
  function takeInfo(id) {
    const out = { reason: null, fee: 0, broken: false, far: false, garage: false };
    if (!isMine(id)) { out.reason = 'הרכב לא שלך'; return out; }
    const vid = vidOf(id), mine = playerVid();
    if (vid && vid === mine) { out.reason = 'אתה כבר נוהג ברכב הזה'; return out; }
    const P = call('player', 'position'), v = vid ? call('vehicles', 'get', vid) : null, me = mine ? call('vehicles', 'get', mine) : null;
    const d = P && v ? Math.hypot(v.x - P.x, v.z - P.z) : Infinity;
    if (v) { const tm = call('vehicles', 'telemetry', vid) || {}; out.broken = v.damage >= 1 || !!tm.inWater || !!call('world', 'isWater', v.x, v.z); if (out.broken) out.fee = Math.min(TOW_FEE, money); } // כמו R ברכב מושבת (player/rescue.js)
    if (!garage.at && d > TAKE_R) { out.reason = 'הרכב מחכה לך במוסך של טורבו'; out.garage = true; return out; }
    if (me && Math.abs(me.kmh || 0) > 6) { out.reason = 'קודם עוצרים את הרכב'; return out; }
    if (v) out.far = d > TAKE_R;
    return out;
  }

  // at — מקום המסירה של סוכנות הרכב (city/rooms/dealer_shop.js); בלעדיו — החניה מול המוסך
  function spawnOwned(id, at = null) {
    const m = modelOf(id);
    if (!m || !showroom) return null;
    const pose = at || showroom.parkingPose(myCars.size);
    if (!pose) return null;
    const color = colorFor(id, m);
    const vid = call('vehicles', 'spawn', resolveType(m), pose, { driver: 'none', color, custom: tuning ? tuning.customOf(id) || undefined : undefined });
    if (!vid) return null;
    myCars.set(vid, id); if (tuning) tuning.born(vid, id);
    if (color) knownColor.set(vid, color);
    if (style) style.applyTo(vid, id);
    if (summon && summon.damageOf(id) > 0) call('vehicles', 'setDamage', vid, summon.damageOf(id)); // הנזק לא נעלם כשהרכב חוזר למוסך
    return vid;
  }

  // ---------- ה-api ----------
  const api = {
    money: () => money,
    can: (amount) => Number.isFinite(amount) && money >= amount,
    add(amount, reason) {
      if (!(amount > 0) || !Number.isFinite(amount)) return false;
      change(amount, reason || 'other');
      return true;
    },
    spend(amount, reason) {
      if (!(amount > 0) || money < amount) return false;
      change(-amount, reason || 'other');
      return true;
    },
    history: (n = 10) => hist.slice(-Math.max(0, n)).reverse(),

    // --- המוסך: שדרוגים ---
    upgradeCatalog,
    upgrades: () => ({ ...up }),
    buyUpgrade(part) {
      if (!PARTS.includes(part) || up[part] >= MAX_LEVEL) return false;
      const L = cfg.upgrades.parts[part].levels[up[part]];
      if (lockReason(L.unlock, L.chapter, L.price)) return false;
      change(-L.price, 'garage:' + part, 'upgrade');
      up[part] = L.level;
      const vid = playerVid();
      applyUpgrades(vid);
      ctx.emit('garage:upgraded', { part, level: up[part], vid: vid || undefined });
      return true;
    },
    // --- תיקון וצבע --- (מהטלפון, בכל מקום; אבל לא באמצע מרדף — אחרת כל נזק נמחק בלחיצה)
    repairCost(vid) {
      const v = call('vehicles', 'get', vid);
      if (!v) return 0;
      return repairPrice(cfg, v.damage, valueOfType(v.type));
    },
    repair(vid) {
      if (!isUnlocked('garage') || chased()) return false;
      const cost = api.repairCost(vid);
      if (!(cost > 0) || money < cost) return false;
      change(-cost, 'garage:repair', 'repair');
      call('vehicles', 'repair', vid);
      ctx.emit('garage:repaired', { vid, cost });
      return true;
    },
    paintCatalog,
    paint(vid, color) {
      const c = paintById(color);
      if (!c || c.locked || !call('vehicles', 'get', vid) || sameColor(vid, c.hex) || chased()) return false; // לא גובים על הצבע שכבר יש
      const setColor = fn('vehicles', 'setColor');
      if (!setColor || money < c.price) return false;
      change(-c.price, 'garage:paint', 'paint');
      setColor(vid, c.hex);
      knownColor.set(vid, c.hex);
      if (myCars.has(vid)) carPaint[myCars.get(vid)] = c.hex;
      ctx.emit('garage:painted', { vid, color: c.hex });
      return true;
    },
    // --- מה שרואים על הרכב (tuning.js) ---
    tuneView: () => (tuning ? tuning.view() : null),
    tuneQuote: (order, perf) => (tuning ? tuning.quote(order || {}, perf || []) : null),
    /** "העיצוב שלי" (tuning.js): saveDesign(שם, המראה, צבע) → השם או false · dropDesign(i) · carValue(id) — ערך הרכב היום */
    saveDesign: (name, look, paint) => (tuning ? tuning.saveDesign(name, look, paint) : false), dropDesign: (i) => (tuning ? tuning.dropDesign(i) : false),
    carValue: (id) => { if (!tuning || !isMine(id)) return 0; const v = vidOf(id) && call('vehicles', 'get', vidOf(id)); return tuning.value(id, v ? v.damage : 0); },
    /** כמה דברים שרואים מותקנים על הרכב הזה (vid) — לאנשים ברחוב (economy/admire.js) */
    styledParts: (vid) => { const id = tuning && myCars.get(vid); return id ? tuning.styled(id) : 0; },
    // הפסים לפני ואחרי: parts — שדרוגי ביצועים, רמה אחת כל אחד
    tuneStats(parts = []) {
      const t = tuning && tuning.target(), spec = t && call('vehicles', 'spec', t.type), after = { ...up }; if (!spec) return null;
      for (const p of parts) if (PARTS.includes(p)) after[p] = Math.min(MAX_LEVEL, after[p] + 1);
      return { before: { ...statBars(spec, up, cfg), run: call('vehicles', 'runTest', t.type, up) || null }, after: { ...statBars(spec, after, cfg), run: call('vehicles', 'runTest', t.type, after) || null } };
    },
    // buyTune(הזמנה, {show}) → bool. show — הרכב עולה על המתקן והחלק מופיע תוך כדי העבודה (install.js); בלי — מיד
    buyTune(order, opts = {}) {
      if (!tuning) return false;
      const r = tuning.buy(order || {}, !!opts.show && !!installer, opts.perf || []); if (!r) { tuning.hold = null; return false; }
      if (opts.show && installer) { const fin = () => { tuning.hold = null; r.apply(); }; const go = () => { if (!installer.start(r.vid, { apply: fin, parts: r.lines.map((l) => l.part), done: opts.done })) fin(); }, I = call('growth', 'interior');
        if (I && I.inside && I.inside()) { installWait = { go, inside: I.inside, t: 0 }; I.exit(); } else go(); } // קנה מהדלפק שבתוך המוסך: יוצאים, והמתקן בחוץ
      return true;
    },
    tuneInstall: () => (installer ? installer.info() : null),
    // --- רכבים ---
    vehicleCatalog,
    ownedVehicles,
    // opts (סוכנות הרכב): {pose — איפה הרכב מחכה, color — הצבע שעמד בתצוגה}
    // off — הנחה (עד 8%): מגרש היבוא (r9-import)
    vehiclePrice(id, off = 0) { const m = carById(id); return m ? priceOff(m.price, off) : null; },
    buyVehicle(id, opts = {}) {
      const m = carById(id);
      if (!m || m.owned || ownedCars.has(id)) return false;
      const price = priceOff(m.price, opts.off);
      if (lockReason('garage', m.chapter, price)) return false;
      change(-price, 'vehicle:' + id, 'vehicle');
      ownedCars.add(id);
      if (/^#[0-9a-f]{6}$/i.test(opts.color || '')) carPaint[id] = opts.color;
      const vid = spawnOwned(id, opts.pose);
      ctx.emit('garage:vehicle', { id, type: resolveType(m), price, vid: vid || undefined });
      return true;
    },
    // הוצאת רכב שבבעלותך מהמוסך (הוא מחכה בחניה). enter — השחקן נכנס אליו: רק ליד המוסך או ליד הרכב עצמו, וכשעומדים
    // (כמו activateOwnedVehicle במשחק הקודם). הרכב מגיע אל השחקן — לא השחקן אל הרכב.
    takeVehicle(id, opts = {}) {
      if (!isMine(id)) return null;
      if (opts.enter && takeInfo(id).reason) return null;
      const T = opts.enter ? takeInfo(id) : null;
      let vid = vidOf(id);
      if (!vid) vid = spawnOwned(id);
      if (!vid || !opts.enter) return vid;
      if (T.fee > 0) change(-T.fee, 'rescue:tow', 'repair');
      if (T.broken) call('vehicles', 'repair', vid);
      if (T.far || T.broken) { const pose = showroom.parkingPose(0, vid); if (pose) call('vehicles', 'teleport', vid, pose); }
      if (playerVid()) call('player', 'exit');
      call('player', 'enter', vid);
      return vid;
    },
    // רכב שלך שנשאר ברחוב (city/street/left.js): ownedId(vid) → המזהה או null · adoptVehicle(id, vid) — אחרי טעינה הוא שוב שלך, עם הצבע והחלקים
    ownedId: (vid) => idOf(vid),
    adoptVehicle(id, vid) { const v = isMine(id) && call('vehicles', 'get', vid); if (!v) return false; const at = vidOf(id); if (at && at !== vid) return false; myCars.set(vid, id); return true; },
    // מה יקרה ב"הוצא מהמוסך": {reason — למה אי אפשר עכשיו (או null), fee — גרירה ותיקון לרכב מושבת, broken, far, garage — צריך לבוא למוסך}
    takeInfo: (id) => takeInfo(id),
    // --- תצוגה לפני קנייה ---
    previewUpgrade(part) {
      if (!PARTS.includes(part)) return null;
      const vid = playerVid();
      const v = vid ? call('vehicles', 'get', vid) : null;
      const spec = v ? call('vehicles', 'spec', v.type) : null;
      const next = Math.min(MAX_LEVEL, up[part] + 1);
      const L = cfg.upgrades.parts[part].levels[next - 1];
      const after = { ...up, [part]: next };
      const res = { kind: 'upgrade', part, level: next, price: up[part] >= MAX_LEVEL ? 0 : L.price, maxed: up[part] >= MAX_LEVEL, reason: up[part] >= MAX_LEVEL ? 'רמה מרבית' : lockReason(L.unlock, L.chapter, L.price), before: statBars(spec, up, cfg), after: statBars(spec, after, cfg), effect: partEffect(cfg, part, 1) };
      if (v) previewStart('upgrade', { part, price: res.price, vid, res });
      return res;
    },
    previewPaint(color, vid) {
      const c = paintById(color);
      if (!c) return null;
      vid = vid || playerVid();
      const v = vid ? call('vehicles', 'get', vid) : null;
      if (!v) return null;
      const r = previewStart('paint', { color: c.hex, id: c.id, price: c.price, type: v.type, vid, custom: tuning ? tuning.customOf(idOf(vid)) || undefined : undefined });
      return { kind: 'paint', color: c.hex, name: c.name, price: c.price, reason: c.locked ? c.reason : chased() ? 'בזמן מרדף אי אפשר לצבוע' : sameColor(vid, c.hex) ? 'זה כבר הצבע של הרכב' : money < c.price ? 'אין מספיק כסף' : null, vid: r ? r.vid : null };
    },
    previewVehicle(id) {
      const m = String(id).startsWith('story:') && ownedCars.has(id) ? { price: 0, ...modelOf(id) } : carById(id);
      if (!m) return null;
      const spec = call('vehicles', 'spec', resolveType(m));
      const owned = isMine(id);
      const r = previewStart('vehicle', { id, price: owned ? 0 : m.price, type: resolveType(m), color: owned ? colorOf(vidOf(id)) || colorFor(id, m) : colorFor(id, m) });
      return { kind: 'vehicle', id, name: m.name, price: m.price, owned, reason: owned ? null : lockReason('garage', m.chapter, m.price), stats: statBars(spec, {}, cfg), vid: r ? r.vid : null };
    },
    // הנתונים של דגם אחד, בלי להוציא רכב לבמה (ui/shop/carhall.js): אותם פסים כמו ב-previewVehicle
    vehicleStats(id) { const m = modelOf(id); return m ? statBars(call('vehicles', 'spec', resolveType(m)), {}, cfg) : null; },
    // הרכב שמשווים אליו: זה שנוהגים בו, או האחרון שנהגת בו (כשעומדים ברגל בסוכנות)
    compareVehicle() {
      const vid = playerVid() || call('player', 'lastVehicle'), v = vid ? call('vehicles', 'get', vid) : null, spec = v ? call('vehicles', 'spec', v.type) : null;
      return v ? { vid, type: v.type, name: (spec && spec.name) || v.type, color: colorOf(vid), stats: statBars(spec, up, cfg) } : null;
    },
    preview: () => (showroom ? showroom.info() : null),
    endPreview() { if (showroom) showroom.stop(); return true; },
    confirmPreview() {
      const p = showroom && showroom.current();
      if (!p) return false;
      let ok = false;
      if (p.kind === 'paint') ok = api.paint(p.data.vid, p.data.id);
      else if (p.kind === 'upgrade') ok = api.buyUpgrade(p.data.part);
      else if (p.kind === 'rim' || p.kind === 'roof') ok = api.buyStyle(p.kind, p.data.id);
      else if (p.kind === 'vehicle') ok = api.buyVehicle(p.data.id);
      if (ok) showroom.stop();
      return ok;
    },
    // כל מה שהמסך של המוסך צריך — בקריאה אחת
    garageView() {
      const vid = playerVid();
      const v = vid ? call('vehicles', 'get', vid) : null;
      const spec = v ? call('vehicles', 'spec', v.type) : null;
      return {
        open: garage.at, unlocked: { garage: isUnlocked('garage'), upgrades: isUnlocked('garage_upgrades') }, money, chapter: cur(),
        vehicle: v ? { vid, type: v.type, name: (spec && spec.name) || v.type, damage: damage01(v.damage), repairCost: api.repairCost(vid), stats: statBars(spec, up, cfg), color: colorOf(vid), custom: tuning ? tuning.customOf(idOf(vid)) : null } : null,
        upgrades: cfg.upgrades.order.map((part) => {
          const P = cfg.upgrades.parts[part];
          const next = upgradeCatalog().find((c) => c.part === part && c.level === up[part] + 1) || null;
          return { part, name: P.name, icon: P.icon, desc: P.desc, level: up[part], max: MAX_LEVEL, next };
        }),
        paints: paintCatalog(),
        // וגם הרכבים שקיבלת בסיפור (הגרר, מכונית המירוץ, "הנשר") — קודם הם לא הופיעו ואי אפשר היה להוציא אותם
        vehicles: [...ownedVehicles().filter((v) => v.story && !v.boat).map((v) => ({ id: v.id, q: null, type: v.type, name: v.name, price: 0, chapter: 1, class: 'story', desc: 'שלך — מהסיפור', color: v.color, custom: v.custom, owned: true, available: false, reason: null, vid: v.vid })), ...vehicleCatalog()],
        preview: showroom ? showroom.info() : null,
      };
    },

    // --- עבודות ---
    jobs() {
      return Object.entries(cfg.jobs.list).map(([id, j]) => {
        const s = jobs[id] || { xp: 0, count: 0, earned: 0 };
        const r = rankInfo(s.xp, cfg.jobs.ranks);
        return { id, name: j.name, unlocked: isUnlocked(j.unlock), rate: j.rate, rank: r.rank, rankName: r.name, xp: r.xp, next: r.next, progress: Math.round(r.progress * 100) / 100, count: s.count, earned: Math.round(s.earned) };
      });
    },
    jobQuote: (job, info) => quote(job, info || {}),
    // r7-hud: הדרגה הכללית לתצוגה (קריאה בלבד) — סכום ה-XP של כל העבודות, על אותה טבלת דרגות.
    // {xp, rank, name, lo (ה-XP בתחילת הדרגה), next (לדרגה הבאה, או null), progress 0..1, max (מספר הדרגות)}
    career() {
      const r = rankInfo(storyXp(done, storyMap) + jobXp() + (call('goals', 'xp') || 0), cfg.jobs.ranks); // הסיפור (model.js) + כל העבודות + ההישגים (לדרגה הכללית בלבד, לא לבונוס של עבודה)
      return { xp: r.xp, rank: r.rank, name: r.name, lo: cfg.jobs.ranks.xp[r.rank - 1] || 0, next: r.next, progress: Math.round(r.progress * 1000) / 1000, max: cfg.jobs.ranks.xp.length };
    },

    // --- פתיחת יכולות ---
    unlock(feature) {
      if (!feature || unlockedSet.has(feature)) return;
      unlockedSet.add(feature);
      ctx.emit('economy:unlocked', { feature });
      if (feature === 'garage_save' || feature === 'garage_upgrades') api.unlock('garage');
      if (feature.startsWith('vehicle:')) {
        const k = feature.slice(8);
        if (cfg.vehicles.story[k] && !ownedCars.has('story:' + k)) ownedCars.add('story:' + k);
      }
    },
    unlocked: (feature) => isUnlocked(feature),
    chapter: () => cur(),
  };

  // השלט על הסניף הראשי קבוע במקומו; על שאר הסניפים — קבוצה קטנה של שלטים שעוברת אל הסניפים שלך הקרובים לשחקן (owner_sign.js)
  function showSigns() {
    signsDirty = false;
    const main = [], more = [];
    for (const a of hold.list) if (hold.biz[a.id].owned && hold.mine(a.id, a.bid ?? a.id)) main.push(a.id);
    for (const q of hold.ownedList()) if (!q.main && !q.mall) more.push(q);
    signsOn = call('city', 'ownerSigns', main, more, call('player', 'position')) || 0;
  }
  // קנית במקום עצמו: הטלפון נסגר, והמצלמה מראה לרגע את החזית עם השלט החדש "בבעלות טורבו"
  function reveal(id, bid) {
    const inside = ['inside', 'mall', 'rooms', 'terminal'].some((k) => { const m = call('city', k); return !!(m && m.inside && m.inside()); });
    const a = api.asset(id), v = playerVid() ? call('vehicles', 'get', playerVid()) : null;
    if (inside || !a || (v && Math.abs(v.kmh || 0) > 6)) return;
    showSigns();
    call('ui', 'closePhone');
    // שלט על עמוד פונה אל הכביש — מבט מלפנים; שלט בולט מהקיר פונה לאורך הרחוב — מבט מהצד
    const [x, z, nx, nz] = hold.doorOf(id, bid), post = bid === a.bid ? a.post : 0, side = post ? post * 1.6 : 1.2, out = post ? 6.2 : 4.4, along = post ? side + 1.6 : 6.2;
    const y = call('world', 'heightAt', x, z) || 0, px = x + nx * out - nz * along, pz = z + nz * out + nx * along;
    call('player', 'cameraCut', { x: px, y: y + 2.3, z: pz, lx: x - nx - nz * side, ly: y + 2.2, lz: z - nz + nx * side, fov: 48, duration: 2.6, then: 'back', blend: 0.7 });
  }

  // ---------- אירועים ----------
  function onMissionCompleted(e) {
    if (!e || !e.id) return;
    const first = !done.has(e.id);
    done.add(e.id);
    if (e.id === 'm02') api.unlock('garage');
    const ch = storyMap.get(e.id);
    if (ch) chapter = Math.max(chapter, lastOfChapter.has(e.id) ? Math.min(6, ch + 1) : ch);
    const gift = first && cfg.upgrades.gifts[e.id];
    if (gift) {
      for (const p of PARTS) if (gift[p]) up[p] = Math.min(MAX_LEVEL, up[p] + gift[p]);
      applyUpgrades(playerVid());
      for (const p of PARTS) if (gift[p]) ctx.emit('garage:upgraded', { part: p, level: up[p], gift: true });
    }
  }
  function onJobCompleted(e) {
    if (!e || !e.job) return;
    const id = jobId(e.job);
    if (!cfg.jobs.list[id]) return;
    // הפרוטוקול: pay במטען = השכר שהשולח (missions) כבר שילם דרך add. economy מוסיפה את בונוס הדרגה ו-XP.
    // בלי pay — economy מחשבת (jobQuote) ומשלמת הכול.
    const s = jobState(id);
    const before = rankInfo(s.xp, cfg.jobs.ranks).rank;
    const rankMul = 1 + cfg.jobs.ranks.bonus * (before - 1);
    let pay, bonus;
    if (Number.isFinite(e.pay)) {
      pay = Math.max(0, Math.round(e.pay));
      bonus = Math.round((pay * (rankMul - 1)) / 10) * 10;
    } else {
      const q = quote(id, e);
      pay = q.pay; bonus = q.rankBonus;
      if (pay > 0) change(pay, 'job:' + id, 'job');
    }
    if (bonus > 0) change(bonus, 'job:' + id + ':rank', 'job');
    s.count++;
    s.earned += pay + bonus;
    s.xp += (pay + bonus) * cfg.jobs.ranks.xpPerPay;
    const r = rankInfo(s.xp, cfg.jobs.ranks);
    if (r.rank > before) ctx.emit('job:rank', { job: id, rank: r.rank, name: r.name });
  }
  function onHour(e) {
    const a = absHour();
    if (lastAbsHour == null) { lastAbsHour = a; return; }
    // שעה אחת לכל היותר: העסקים מכניסים על זמן שמשחקים (כמו במשחק הקודם — "דקה של משחק פעיל"), לא על קפיצת שעון.
    // קודם שינה עד הבוקר מילאה את כל הקופות בבת אחת — ושינה חוזרת נתנה כסף בלי סוף
    // ורק על מה ששוחק באמת: מי שמקפיץ את השעון (קפה 20 דקות, בישול, תספורת) מקבל לפי הדקות שעברו במשחק, ולא שעה שלמה.
    // אירוע בלי שעה (בדיקות) — שעה מלאה
    const played = e && Number.isFinite(e.hour) ? ((ctx.clock.t - paidT) * (ctx.clock.scale || 1)) / 60 + 0.02 : 1;
    const h = Math.max(0, Math.min(1, a - lastAbsHour, played));
    lastAbsHour = a; paidT = ctx.clock.t;
    hold.accrue(h);
    live.hour();
  }

  // ---------- המערכת ----------
  return {
    id: 'economy',
    needs: ['core'],
    async init(c) {
      ctx = c;
      cfg = await ctx.data.json('economy/econ.json');
      if (!cfg || !cfg.upgrades || !cfg.businesses || !cfg.jobs || !cfg.vehicles) throw new Error('econ.json חסר או פגום');
      money = cfg.startMoney;
      const tun = await ctx.data.json('economy/tuning.json');
      if (tun && tun.parts) tuning = createTuning({ ctx, cfg: tun, call, state: { up: () => up, idOf, colorOf, unlocked: () => isUnlocked('garage'), chapter: cur, atGarage: () => garage.at, chased, money: () => money, pay: (n, why) => change(-n, why, 'tuning'),
        paints: () => paintCatalog(), basePrice: (id) => (carById(id) || {}).price || (String(id).startsWith('story:') ? (cfg.vehicles.story[id.slice(6)] || {}).value : 0) || cfg.repair.defaultValue || 0, perfSpent: () => upgradeCatalog().reduce((a, c) => a + (c.owned ? c.price : 0), 0),
        setPaint(vid, id, hex) { const f = fn('vehicles', 'setColor'); if (!f || !call('vehicles', 'get', vid)) return; f(vid, hex); knownColor.set(vid, hex); carPaint[id] = hex; ctx.emit('garage:painted', { vid, color: hex }); },
        perfNext: (p) => { const n = upgradeCatalog().find((c) => c.part === p && c.level === up[p] + 1); return n ? { price: n.price, name: n.title, reason: n.reason === 'אין מספיק כסף' ? null : n.reason } : null; }, buyPerf: (p) => api.buyUpgrade(p) } });
      const chs = await ctx.data.json('story/chapters.json');
      if (chs && Array.isArray(chs.chapters)) {
        for (const ch of chs.chapters) {
          for (const id of ch.missions || []) storyMap.set(id, ch.num);
          if (ch.missions && ch.missions.length) lastOfChapter.add(ch.missions[ch.missions.length - 1]);
        }
      }
      hold = createHoldings({ ctx, cfg, call, money: () => money, change, lockReason, lockOf });
      Object.assign(api, hold.api); // הנכסים: businesses, buy, own, till, canBuyHere …
      showroom = createShowroom(ctx, cfg, { call, fn });
      {
        const H = { call, fn, change, money: () => money, myCars, playerVid, chased, unlocked: () => isUnlocked('garage'), palette: () => cfg.paint.palette, colorOf, preview: previewStart, tow: () => { const r = tow.api.towReason(); if (r) call('ui', 'toast', r, { kind: 'warn', icon: 'crane' }); else tow.api.orderTow(); }, parking: (vid) => showroom.parkingPose(0, vid), topUp: (vid, p) => { const f = fuel.api.fuel(vid); if (f && f.pct < p) fuel.api.setFuel(vid, p); } };
        style = createStyle(ctx, H); fuel = createFuel(ctx, H); tow = createTow(ctx, H);
        Object.assign(api, style.api, fuel.api, tow.api);
      }
      installer = createInstaller({ ctx, call, showroom });
      summon = createSummon({ ctx, call, isMine, modelOf, resolveType, vidOf, playerVid, myCars, customOf: (id) => (tuning ? tuning.customOf(id) : null), held: () => (installer && installer.info() ? installer.info().vid : null),
        spawnAt: (id, pose) => spawnOwned(id, pose), payTow: () => { const f = Math.min(TOW_FEE, money); if (f > 0) change(-f, 'rescue:tow', 'repair'); }, fallbackId: () => curCar || ([...ownedCars].filter((q) => !q.startsWith('story:')).pop() || (cfg.vehicles.list.find((v) => v.owned) || {}).id || [...ownedCars][0] || null) });
      Object.assign(api, summon.api);
      admire = createAdmire({ ctx, call, partsOf: (vid) => { const id = tuning && idOf(vid), c = id && tuning.customOf(id); return c ? { n: tuning.styled(id), rim: c.rim, spoiler: c.spoiler, wrap: c.wrap, stk: c.stk, exhaust: c.exhaust, calC: c.calC } : null; } }); api.admired = () => admire.info(); api.admireNow = () => admire.hurry();
      portMark = createPortMark(ctx, () => api.own('co_port'));
      live = createLive({ ctx, cfg, call, money: () => money, change, hold });
      Object.assign(api, live.api);
      await live.init();
      for (const t of ['business:bought', 'business:sold', 'city:ready']) ctx.on(t, () => { signsDirty = true; });
      for (const t of ['business:bought', 'business:sold', 'business:hired', 'business:fired']) ctx.on(t, () => live.changed());
      ctx.on('business:milestone', (e) => call('ui', 'toast', `${e.title}! מענק של ₪${e.bonus.toLocaleString('he-IL')}`, { kind: 'ok', icon: 'trophy', ms: 6000 }));
      ctx.on('business:bought', (e) => { if (e && e.at === 'place' && e.n === 1 && e.bid !== MALL) reveal(e.id, e.bid); });
      ctx.on('clock:hour', onHour);
      ctx.on('mission:completed', onMissionCompleted);
      ctx.on('job:completed', onJobCompleted);
      // דיג: ניסיון (XP) לכל תפיסה, בקצב של עבודה רגילה ולא לפי הכסף — אחרת דג יקר פותח נכסים מהר מדי. המספר מ-fishing (gear.json · pay.xp)
      ctx.on('fishing:landed', (e) => { if (e && e.xp > 0) { const s = jobState('fishing'); s.count++; s.xp += e.xp; } });
      ctx.on('fishing:trawl', (e) => { if (e && e.xp > 0) { const s = jobState('fishing'); s.count++; s.xp += e.xp; } }); // הפלגה שלמה בספינת הדיג (trawl.json · pay.xp)
      ctx.on('story:chapter', (e) => { if (e && Number.isFinite(e.chapter)) chapter = Math.max(chapter, Math.min(6, e.chapter)); });
      ctx.on('player:poi-enter', (e) => { if (e && e.poi === cfg.vehicles.spot.poi) { garage.at = true; } });
      ctx.on('player:poi-leave', (e) => {
        if (!e || e.poi !== cfg.vehicles.spot.poi) return;
        if (garage.opened) ctx.emit('garage:close', { poi: e.poi });
        garage = { at: false, opened: false };
        showroom.stop();
      });
      ctx.on('ui:phone', (e) => { if (e && e.open === false) showroom.stop(); });
      // מסך המוסך נפתח רק כשהשחקן מבקש: F ליד המוסך (ui/places.js), או האפליקציה בטלפון (בלי פתיחה אוטומטית בעצירה)
      ctx.on('ui:phone-app', (e) => {
        if (!e || e.app !== 'garage' || !garage.at || garage.opened || !isUnlocked('garage')) return;
        garage.opened = true;
        const vid = playerVid();
        ctx.emit('garage:open', { poi: cfg.vehicles.spot.poi, vid: vid || undefined });
      });
      ctx.on('growth:poi', () => { if (showroom && showroom.reset) showroom.reset(); });
      ctx.on('vehicle:despawned', (e) => { if (e) { fuel.despawned(e.vid); myCars.delete(e.vid); knownColor.delete(e.vid); if (tuning) tuning.gone(e.vid); showroom.despawned(e.vid); } });
      ctx.on('core:ready', () => {
        hold.ready(); signsDirty = true;
        lastAbsHour = absHour(); fromHour();
        const ms = ctx.status('missions');
        freeRoam = !ctx.test && ms !== 'ok';
      });
      if (ctx.test && ctx.params.get('test') === 'economy') demo = createDemo(ctx, api, { cfg, quote, state: () => ({ up, money, biz: hold.biz, jobs }) });
    },
    frame() { live.frame(); },
    update(dt) {
      tick++;
      live.update(dt);
      if (demo) demo.update(tick);
      showroom.update(tick);
      fuel.update(1 / 60);
      tow.update(1 / 60);
      if (installer) installer.update(dt);
      if (summon) summon.update(dt);
      if (installWait) { const w = installWait; if (!w.inside() || (w.t += dt) > 6) { installWait = null; w.go(); } }
      if (admire) admire.update(dt);
      if (portMark) portMark.update(1 / 60);
      if (tick % 15 !== 0) return;
      live.slowStep();
      if (signsDirty) showSigns();
      // השדרוגים — על כל רכב שהשחקן נוהג בו
      const vid = playerVid();
      const key = vid ? vid + ':' + PARTS.map((p) => up[p]).join('') : '';
      if (vid && key !== appliedKey) applyUpgrades(vid);
      if (!vid) appliedKey = ''; else { curCar = myCars.get(vid) || null; if (curCar && summon) summon.drove(curCar); }
      if (summon) summon.slow();
      if (tuning) { tuning.sync(vid); if (tick % 60 === 0) tuning.syncAll(myCars); }
      // איסוף אוטומטי של הקופה כשעוברים ליד עסק שלך (פעם בשנייה)
      if (tick % 60 === 0) {
        const p = call('player', 'position');
        if (p) hold.passBy(p);
        if (hold.ownedList().length) showSigns(); // השלטים שליד השחקן
      }
    },
    save() {
      return {
        v: 1, money, unlocked: [...unlockedSet], up: { ...up }, cars: [...ownedCars],
        biz: hold.save(), ms: hold.reached(), casa: hold.casa.save(), live: live.save(),
        jobs: Object.fromEntries(Object.entries(jobs).map(([k, s]) => [k, { xp: Math.round(s.xp), count: s.count, earned: Math.round(s.earned) }])),
        done: [...done], chapter, hist: hist.slice(-20), stats,
        style: style.save(), fuel: fuel.save(),
        paint: { ...carPaint }, tune: tuning ? tuning.save() : undefined, tune2: tuning ? tuning.saveMore() : undefined, call: summon ? summon.save() : undefined, car: curCar && [...myCars.values()].includes(curCar) ? curCar : null,
      };
    },
    load(s) {
      if (!s) return;
      // CH1-03: טעינה באותו סשן — הפתיחות והעבודות של השמירה בלבד (לא "מהעתיד")
      if (Array.isArray(s.unlocked)) { unlockedSet.clear(); for (const f of s.unlocked) unlockedSet.add(f); }
      if (s.up) for (const p of PARTS) up[p] = Math.max(0, Math.min(MAX_LEVEL, Math.round(s.up[p] || 0)));
      if (Array.isArray(s.cars)) { ownedCars.clear(); for (const id of s.cars) ownedCars.add(id); }
      hold.casa.load(s.casa); // שמירה ישנה — בלי בתים
      if (s.biz) { hold.load(s.biz, s.ms); live.load(s.live); signsDirty = true; }
      if (s.jobs) for (const k of Object.keys(jobs)) jobs[k] = { xp: 0, count: 0, earned: 0 };
      if (s.jobs) for (const [k, x] of Object.entries(s.jobs)) jobs[k] = { xp: x.xp || 0, count: x.count || 0, earned: x.earned || 0 };
      if (Array.isArray(s.done)) { done.clear(); for (const id of s.done) done.add(id); }
      if (Number.isFinite(s.chapter)) chapter = Math.max(1, Math.min(6, s.chapter));
      if (Array.isArray(s.hist)) { hist.length = 0; hist.push(...s.hist); }
      if (s.stats && s.stats.earned) { stats.earned = { ...s.stats.earned }; stats.spent = { ...(s.stats.spent || {}) }; }
      // הרכבים שעמדו בחניה לפני הטעינה — לא של השמירה הזאת; הרכב של השחקן עצמו נוצר ב-player
      for (const vid of [...myCars.keys()]) if (vid !== playerVid()) call('vehicles', 'despawn', vid);
      myCars.clear(); knownColor.clear();
      for (const k of Object.keys(carPaint)) delete carPaint[k];
      if (s.paint && typeof s.paint === 'object') for (const [k, h] of Object.entries(s.paint)) if (/^#[0-9a-f]{6}$/i.test(h)) carPaint[k] = h;
      tow.reset(); style.load(tuning ? null : s.style); fuel.load(s.fuel);
      if (installer) installer.finish();
      if (summon) summon.load(s.call);
      if (tuning) tuning.load(s.tune, s.style, s.tune2);
      curCar = typeof s.car === 'string' ? s.car : null;
      if (curCar) { const vid = playerVid() || call('player', 'lastVehicle'); if (vid) myCars.set(vid, curCar); }
      lastAbsHour = absHour(); fromHour();
      appliedKey = '';
      if (Number.isFinite(s.money)) {
        money = Math.max(0, Math.round(s.money));
        ctx.emit('money:changed', { money, delta: 0, reason: 'load' });
      }
    },
    snapshot() {
      const owned = Object.entries(hold.biz).filter(([, s]) => s.owned);
      return {
        money, chapter: cur(), freeRoam, up: { ...up },
        unlocked: [...unlockedSet].sort(),
        biz: { owned: owned.map(([k]) => k), branches: owned.reduce((n, [, s]) => n + s.br.length, 0), till: owned.reduce((a, [, s]) => a + Math.floor(s.till), 0) },
        signs: signsOn, live: live ? live.info() : null,
        jobs: Object.fromEntries(Object.entries(jobs).map(([k, s]) => [k, { xp: Math.round(s.xp), rank: rankInfo(s.xp, cfg.jobs.ranks).rank, count: s.count }])),
        cars: [...ownedCars], parked: myCars.size,
        preview: showroom ? showroom.info() : null,
        garage: { at: garage.at, opened: garage.opened },
        last: hist.length ? hist[hist.length - 1].reason : null,
        earned: Object.values(stats.earned).reduce((a, b) => a + b, 0), spent: Object.values(stats.spent).reduce((a, b) => a + b, 0),
        ...(demo ? { demo: demo.info() } : {}),
      };
    },
    dispose() {
      if (fuel) fuel.dispose();
      if (installer) installer.dispose();
      if (showroom) showroom.dispose();
      if (live) live.dispose();
      if (portMark) portMark.dispose();
      for (const vid of myCars.keys()) call('vehicles', 'despawn', vid);
      myCars.clear();
    },
    api,
  };
}
