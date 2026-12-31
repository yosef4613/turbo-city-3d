// תקציר משימה לכרטיס ההוראות של הממשק (ui/help): מה עושים, לאן, כמה זמן, באיזה רכב ומה מקבלים.
// קוד טהור: מקבל את ההגדרה של המשימה (הצורה הפנימית של story.js) ומחזיר עובדות בלבד — הניסוח בעברית נעשה ב-ui.
// הטקסטים עצמם (summary, hint/objective, label) — מתוך data/story/*.json ומ-side.js, בלי לכתוב אותם מחדש.
import { ROLES } from './story.js';
import { requirement } from './steps.js';

const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);

/**
 * @param def  ההגדרה של המשימה (normalizeDef / side.js)
 * @param [opt.placeName]  (spec) → שם המקום (POI → השם מ-world; נקודה → label)
 */
export function missionBrief(def, opt = {}) {
  const placeName = opt.placeName || ((s) => (typeof s === 'string' ? s : (s && s.label) || ''));
  const nm = (s) => { try { return s ? String(placeName(s) || '') : ''; } catch { return ''; } };
  const steps = def.steps || [];
  const out = {
    id: def.id, title: def.title || def.name || def.id, kind: def.kind || 'custom', job: def.job || null, chapter: def.chapter || 0,
    giver: def.giver || null, summary: def.summary || '', note: def.note || '', startPlace: def.start && def.start.at ? nm(def.start.at) : '',
    card: def.card !== false, // false — בלי כרטיס בתחילת המשימה (פתיחה מצולמת; J פותח אותו תמיד)
    steps: [], places: [], timeSec: 0, vehicles: [], onFoot: false, driving: false, boat: false,
    reward: { money: num(def.reward && def.reward.money), unlock: [...((def.reward && def.reward.unlock) || [])] },
  };
  const addPlace = (n) => { if (n && !out.places.includes(n)) out.places.push(n); };
  const addVeh = (role) => { const r = ROLES[role]; const n = r ? r.name : ''; if (n && !out.vehicles.includes(n)) out.vehicles.push(n); if (r && r.boat) out.boat = true; };
  for (const s of steps) {
    const st = { type: s.type, objective: s.objective || s.hint || '', place: '', timeLimit: 0 };
    // זמן בשניות: timeLimit, או time מספרי (ב-drive_to ‏time הוא שעה ביום — מחרוזת, לא נספר)
    st.timeLimit = num(s.timeLimit) || (typeof s.time === 'number' ? num(s.time) : 0);
    if (s.type === 'deliver') {
      const a = nm(s.pickup), b = nm(s.dropoff);
      addPlace(a); addPlace(b);
      st.place = b || a;
      if (s.cargo) st.cargo = typeof s.cargo === 'string' ? s.cargo : '';
      if (s.fragile) st.fragile = true;
    } else if (s.type === 'race') {
      const r = s.route || [];
      st.place = nm(r[r.length - 1]);
      addPlace(st.place);
      st.laps = s.laps || 1;
      st.mustWin = !!s.mustWin;
      st.clock = !!s.clock; // לבד, נגד השעון (r8-north)
      if (s.drift) { st.drift = s.drift.scoreTarget; st.timeLimit = s.drift.timeLimit || 0; } else if (!(s.rivals || []).length) st.solo = true;
    } else if (s.type === 'collect') {
      const it = (s.items || [])[0];
      st.place = it ? nm(it.poi || it.near || it) : '';
      addPlace(st.place);
      st.items = (s.items || []).length;
    } else if (s.type === 'chase') {
      st.mode = s.mode || 'escape';
      st.stars = s.stars || 0;
      if (s.poi) { st.place = nm(s.poi); addPlace(st.place); }
    } else if (s.type === 'stunt') {
      st.place = nm(s.at);
      addPlace(st.place);
      st.minSpeed = num(s.minSpeed);
    } else if (s.type === 'wait_time') {
      st.skippable = !!s.skippable;
    } else if (s.poi || s.at) {
      st.place = nm(s.poi || s.at);
      addPlace(st.place);
    }
    if (s.interact) st.interact = String(s.interact);
    if (st.timeLimit && !out.timeSec) out.timeSec = st.timeLimit;
    let req = null;
    try { req = requirement(s); } catch { req = null; }
    if (req) {
      if (req.role) addVeh(req.role);
      if (req.boat) out.boat = true;
      if (req.foot) out.onFoot = true;
      if (req.vehicle) out.driving = true;
    }
    if (s.enterVehicle) addVeh(s.enterVehicle);
    if (/^(drive_to|ch3_ride|ch3_rockfall|ch3_quarter)$/.test(s.type) && !s.onFoot && !req) out.driving = true;
    out.steps.push(st);
  }
  // def.brief — כשהשלבים לא מספרים את זה נכון: { where, vehicles: [], keys: [[מקש, טקסט]] } (רכב שעוד לא נבנה, יעד שרק באמצע)
  const B = def.brief || {};
  if (B.where) out.places = [].concat(B.where);
  if (B.vehicles) { out.vehicles = B.vehicles.slice(); out.driving = true; }
  if (B.keys) out.keys = B.keys;
  if (B.time) out.time = String(B.time); // מה מגביל את הזמן, כשאין שעון (m44: היאכטה נסחפת)
  // משימות צד: ההצעה (quote) כבר יודעת את הזמן
  if (!out.timeSec && def.quote && num(def.quote.timeLimit)) out.timeSec = num(def.quote.timeLimit);
  return out;
}
