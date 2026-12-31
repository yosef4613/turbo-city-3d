// קורא את data/story/*.json לפי data/story/SCHEMA.md והופך אותם לצורה הפנימית של המנוע (זו ש-register מקבל).
// הצורה הפנימית: { id, title, chapter, order, giver, kind, summary, start:{after,delay,at,time,weather,requireMoney},
//   intro, steps:[{id,type,objective,...שדות השלב מה-SCHEMA}], reward:{money,unlock[]}, done:[פעולות], fail }
// שלב בצורת הגיבוי ({target:{poi|x,z,radius}, objective}) — נהיה drive_to.

// "תפקידי" הרכבים בסיפור → סוגים אפשריים ב-vehicles (הראשון שקיים ב-vehicles.types() נבחר).
// הסוגים האמיתיים של vehicles עוד לא ידועים — לכן רשימה: שם התפקיד, מזהה מהמחצבה, וסוג כללי של הגיבוי.
export const ROLES = {
  pickup_old: { types: ['pickup_old', 'gvan', 'VH-GV-01', 'pickup', 'van'], name: 'הטנדר הישן של זאב', color: 0x2f6fb0 },
  tow_truck: { types: ['tow_truck', 'VS-TW-01', 'tow'], name: 'הגרר', color: 0xe06a1a },
  race_car: { types: ['race_car', 'sport'], name: 'מכונית המירוץ', color: 0xf2a33a },
  ambulance: { types: ['ambulance', 'VS-AM-01'], name: 'האמבולנס', color: 0xffffff },
  apron: { types: ['maint', 'servicevan', 'pickup'], name: 'כלי הרחבה', color: 0xf2b01e },   // שירותי קרקע (jobs/ground.js) — במקומו מצויר הכלי האמיתי
  port_semi: { types: ['semi', 'conttruck'], name: 'ראש התורן', color: 0x1f5fa8 },   // הובלה כבדה בנמל
  port_truck: { types: ['conttruck', 'truck'], name: 'משאית המכולות', color: 0x1f5fa8 },   // משמרות בנמל (jobs/port.js)
  boat_motor: { types: ['boat_motor', 'motor', 'motorboat', 'boat'], name: 'הדולפין', boat: true, color: 0xf4f4f0 },
  villa_yacht: { types: ['boat_y46'], name: 'היאכטה', boat: true, color: 0x1d1f22, custom: { stripe: '#f2c230' } }, // m44: היאכטה של הווילה (villa126) שנסחפה
  water_tanker: { types: ['watertank', 'tanker', 'truck'], name: 'מכלית המים', color: 0x3f8fc4 }, // m45: מובילים אחריה את הפילים
  speedboat_mm: { types: ['speedboat_mm', 'motorboat', 'motor', 'boat'], name: 'הסירה של מגה־מוטורס', boat: true, color: 0x151515, custom: { stripe: '#c8202a', gel: '#17191d' } },
  shuki_coupe: { types: ['shuki_coupe', 'sport'], name: 'הקופה של שוקי', color: 0xe6402e },
  old_coupe: { types: ['muscle', 'sport'], name: 'הקופה של זאב', color: 0x1f5fa8 }, // m06: חיכתה עשרים שנה מתחת לכיסוי
  taxi_one: { types: ['oldtaxi', 'taxi'], name: 'מונית 1', color: 0xa8925e }, // סיפור הצד "הרכב באסם"
  grey_sedan: { types: ['grey_sedan', 'sedan'], name: 'הרכב האפור', color: 0x8a8f96 },
  mm_truck: { types: ['mm_truck', 'truck'], name: 'המשאית של מגה־מוטורס', color: 0x1f56b8, livery: 'mega_motors' },
  gideon_gt: { types: ['gideon_gt', 'wedge', 'sport'], name: 'המכונית של גדעון', color: 0x111111 },
  mm_black_suv: { types: ['mm_black_suv', 'suv', 'sedan'], name: 'ג׳יפ שחור', color: 0x0d0d0d },
  festival_racer_1: { types: ['festival_racer_1', 'comet', 'sport'], name: 'נהג מהפסטיבל', color: 0x2fb36b },
  festival_racer_2: { types: ['festival_racer_2', 'sport'], name: 'נהג מהפסטיבל', color: 0x8e5bd6 },
  radio_van: { types: ['radio_van', 'minivan', 'van'], name: 'הניידת של קול טורבו', color: 0xf2a33a },
  broken_car: { types: ['sedan', 'hatch'], name: 'הרכב התקוע', color: 0x9a3b2b },
  north_plow: { types: ['heavytow', 'turbo_flatbed', 'truck'], name: 'המפלסת', color: 0xf5b700 }, // m42: "הכפית"
  north_truck: { types: ['turbo_flatbed', 'heavytow', 'truck'], name: 'המשאית לצפון', color: 0xf5b700 }, // m41: שיירה לכפר הנשר
  rival: { types: ['sport', 'sedan'], name: 'יריב', color: 0x3a7bd5 },
  // m24: הג׳יפ של הדייגים באי ("המפתחות בפנים") — מחכה ליד נמל הדייגים, ובו רודפים אחרי גדעון מהמגדלור
  police_block: { types: ['police', 'sedan'], name: 'ניידת במחסום' },
  works_truck: { types: ['truck'], name: 'משאית עבודות', color: 0xf2a33a }, // m28: "עבודות בגשר, נתיב אחד"
  // סיפורי הצד (sidestories/act_side_b.js)
  zevulun_truck: { types: ['truck'], name: 'המשאית של זבולון', color: 0x2f5f93 }, // z_truck
  bus5: { types: ['bus'], name: 'האוטובוס של קו 5', color: 0x2f6fb0 },
  gemach_van: { types: ['minivan', 'van'], name: 'הרכב של הגמ"ח', color: 0x5f7f9a },
  yosef_own: { types: ['hatch', 'sedan'], name: 'הרכב הצהוב שלך', color: 0xffc828 }, // גמ"ח הרכבים: יוסף נותן את הרכב שלו, לא את הגרר
  gideon_red: { types: ['luxury', 'sedan'], name: 'הרכב האדום של גדעון', color: 0xc8102e, livery: 'mega_motors' },
  island_jeep: { types: ['island_jeep', 'jeep', 'suv'], name: 'הג׳יפ של הנמל', color: 0x4f6b3a },
};

export const RIVAL_COLORS = [0x3a7bd5, 0x2fb36b, 0x8e5bd6, 0xe6402e, 0xf5b700, 0x20b2aa];

const DEFAULT_RADIUS = { drive_to: 20, deliver: 15, boat_to: 30, collect: 6 };

// שלב מהצורה של הגיבוי / register → הצורה של SCHEMA
export function normalizeStep(s, i) {
  const step = { ...s };
  if (!step.id) step.id = 's' + (i + 1);
  if (!step.type) step.type = step.trigger && !step.target ? 'manual' : 'drive_to';
  if (step.target && step.type === 'drive_to' && !step.poi && !step.at) {
    if (step.target.poi) step.poi = step.target.poi;
    else step.at = { x: step.target.x, z: step.target.z };
    if (step.target.radius && !step.radius) step.radius = step.target.radius;
  }
  step.objective = step.objective ?? step.hint ?? '';
  if (!step.radius && DEFAULT_RADIUS[step.type]) step.radius = DEFAULT_RADIUS[step.type];
  return step;
}

export function normalizeDef(def) {
  const d = { ...def };
  d.title = d.title || d.name || d.id;
  d.chapter = d.chapter || 0;
  d.kind = d.kind || 'custom';
  d.start = { after: [], delay: 0, ...(d.start || {}) };
  d.steps = (d.steps || []).map(normalizeStep);
  d.reward = d.reward || {};
  d.done = d.done || [];
  return d;
}

// טוען את כל הסיפור: {chapters, defs:[...], order:[id], chars:Map, lines:Map(id→{char,text})}
import { condOk } from './sidestories/cond.js';
import { loadSideStories } from './sidestories/load.js';
export async function loadStory(data) {
  const chapters = await data.json('story/chapters.json');
  const charsJ = await data.json('story/characters.json');
  const side = await data.json('story/side.json');
  const chars = new Map(((charsJ && charsJ.characters) || []).map((c) => [c.id, c]));
  const defs = [];
  const order = [];
  if (chapters && Array.isArray(chapters.chapters)) {
    for (const ch of chapters.chapters) {
      const file = String(ch.file || '').replace(/^data\//, '');
      const j = file ? await data.json(file) : null;
      const byId = new Map(((j && j.missions) || []).map((m) => [m.id, m]));
      // פרק שנכתב בכמה קבצים (פרק 9): files — הנוספים. קובץ או משימה שעוד לא קיימים — מדלגים, ומי שחיכה להם לא נתקע
      for (const f of ch.files || []) { const q = await data.json(String(f).replace(/^data\//, '')).catch(() => null); for (const m of (q && q.missions) || []) byId.set(m.id, m); }
      if (ch.files) for (const m of byId.values()) if (m.start && m.start.after) m.start.after = m.start.after.filter((id) => byId.has(id) || !(ch.missions || []).includes(id));
      if (ch.files && ch.missions) ch.missions = ch.missions.filter((id) => byId.has(id)); // הטלפון וסוף הפרק סופרים רק משימות שיש (אותו אובייקט אצל כולם)
      for (const mid of ch.missions || []) {
        const m = byId.get(mid);
        if (!m) continue;
        defs.push(normalizeDef({ ...m, kind: 'story', chapter: ch.num, title: m.name }));
        order.push(mid);
      }
    }
  }
  // משימות צמיחת המוסך (data/story/missions_growth.json): נפתחות כשהמוסך מגיע לשלב (start.growth) — לא חלק מסדר הסיפור
  try {
    const g = await data.json('story/missions_growth.json');
    for (const m of (g && g.missions) || []) defs.push(normalizeDef({ ...m, kind: 'growth', chapter: 0, title: m.name }));
  } catch { /* אין קובץ — אין משימות צמיחה */ }
  // משימות הבית (data/story/missions_home.json, מכונה 60) — אותה צורה
  try {
    const g = await data.json('story/missions_home.json');
    for (const m of (g && g.missions) || []) defs.push(normalizeDef({ ...m, kind: 'home', chapter: 0, title: m.name }));
  } catch { /* אין קובץ — אין משימות בית */ }
  // סיפורי הצד (data/story/side/*.json, sidestories/): אותה צורה, kind 'side' — לא חלק מסדר הסיפור
  const sides = (await loadSideStories(data).catch((e) => { console.warn('סיפורי הצד לא נטענו:', e); return []; })).map(normalizeDef);
  defs.push(...sides);
  // 30 המשימות הראשונות (פרס סוף הסיפור, מהדורות החדשות). פרק 7 ממשיך אחרי הסוף: chapters.json → finale אומר איפה הסיפור הראשון נגמר
  const fin = order.indexOf((chapters && chapters.finale) || ''), main = fin >= 0 ? order.slice(0, fin + 1) : order.slice();
  insertSlots(order, defs);
  const lines = new Map();
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== 'object') return;
    if (typeof o.id === 'string' && typeof o.text === 'string' && o.char !== undefined) lines.set(o.id, o);
    for (const k of Object.keys(o)) if (o[k] && typeof o[k] === 'object') walk(o[k]);
  };
  walk(defs);
  walk(side);
  return { chapters: (chapters && chapters.chapters) || [], meta: chapters || {}, defs, sides, order, main, chars, side, lines };
}

// המוסך והבית הם חלק חובה מהסיפור הראשי (החלטת הבעלים 23.12): start.slot = המשימה שאחריה הן נכנסות לרצף.
// בלי slot במשימת צמיחה — הנקודות שנקבעו: g2 אחרי m10, g3 אחרי m15, g4 אחרי m20, g5 אחרי m30; בית: h1 אחרי m05, h2 אחרי m19.
export const GROWTH_SLOTS = { h1: 'm05', g2: 'm10', g3: 'm15', h2: 'm19', g4: 'm20', g5: 'm30' };
export function insertSlots(order, defs) {
  const end = new Map(); // slot → המשימה האחרונה שנכנסה אחריו (שתיים באותו מקום — לפי הסדר בקבצים)
  // home לפני growth: h2 ו-g4 יכולות להיות סמוכות, והבית קודם
  const extra = defs.filter((d) => d.kind === 'home').concat(defs.filter((d) => d.kind === 'growth'));
  let left = extra.length;
  // slot יכול להצביע גם על משימה שנכנסת בעצמה (h1 אחרי g2) — עוברים שוב עד שאין מה להכניס
  for (let pass = 0; left && pass < 4; pass++) {
    for (const d of extra) {
      if (d.seq) continue;
      const slot = d.start.slot || GROWTH_SLOTS[d.id];
      const i = slot ? order.indexOf(end.get(slot) || slot) : -1;
      if (i < 0) continue;
      order.splice(i + 1, 0, d.id);
      end.set(slot, d.id);
      d.seq = true;
      left--;
    }
  }
  return order;
}

// צמיחת המוסך (docs/v2/MISSIONS_REAL.md §3): שורה יכולה להיות שונה לפי שלב המוסך — byStage: {"2": {id, char, text}, "4": {...}}.
// בכל השמעה נבחרת הגרסה של השלב הגבוה ביותר שהגענו אליו (לכל גרסה מזהה והקלטה משלה). המקור לשלב — המנוע (setStageSource).
let stageOf = () => 1;
export function setStageSource(fn) { if (typeof fn === 'function') stageOf = fn; }
export function lineForStage(l, stage) {
  if (!l || !l.byStage) return l;
  const st = stage != null ? stage : stageOf();
  let best = null, bk = 0;
  for (const [k, v] of Object.entries(l.byStage)) { const n = Number(k); if (n <= st && n > bk && v) { bk = n; best = v; } }
  if (!best) return l;
  const { byStage, ...rest } = l;
  void byStage;
  return { ...rest, ...best, char: best.char || l.char };
}
// שורה עם if — נאמרת רק כשהתנאי מתקיים (מה שהשחקן בחר)
const staged = (lines) => { const l0 = lines.some((l) => l && l.if) ? lines.filter((l) => condOk(l.if)) : lines; return l0.some((l) => l && l.byStage) ? l0.map((l) => lineForStage(l)) : l0; };

// קבוצת שורות מכל צורה: {kind, lines} · [שורות] · שורה אחת
export function asGroup(g, kind = 'scene') {
  if (!g) return null;
  if (Array.isArray(g)) return g.length ? { kind, lines: staged(g) } : null;
  if (g.lines) return g.lines.length ? { kind: g.kind || kind, lines: staged(g.lines) } : null;
  if (g.text) return { kind, lines: staged([g]) };
  return null;
}

// כל המקומות שהשלב מזכיר (לבדיקות ולהצגה)
export function stepPlaces(s) {
  const out = [];
  for (const k of ['poi', 'at', 'pickup', 'dropoff']) if (s[k]) out.push(s[k]);
  // ערכת הפעולות (actions/kit.js): שני קצות הכבל, מקומות החיפוש, מה שמציצים עליו (דמות — לא מקום)
  for (const k of ['a', 'b']) if (s[k] && s.type === 'cable') out.push(s[k]);
  if (Array.isArray(s.spots)) for (const q of s.spots) { const p = q && typeof q === 'object' ? q.at || (Number.isFinite(q.x) ? q : null) : null; if (p) out.push(p); }
  if (s.landAt) out.push(s.landAt);
  if (s.route) out.push(...s.route);
  if (s.target && s.target.route) out.push(...s.target.route);
  if (s.target && s.target.spawnNear) out.push(s.target.spawnNear);
  if (s.items) for (const it of s.items) out.push(it.poi || it);
  return out;
}

// כל השורות של משימה (לבדיקה ש"כל דמות ושורה קיימות")
export function defLines(def) {
  const out = [];
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== 'object') return;
    if (typeof o.id === 'string' && typeof o.text === 'string') out.push(o);
    for (const k of Object.keys(o)) if (o[k] && typeof o[k] === 'object') walk(o[k]);
  };
  walk(def);
  return out;
}
