// מנוע המשימות: זמינות, התחלה (G ליד נקודת ההתחלה או מהטלפון), שלבים, הצלחה, כישלון ו"נסה שוב" מנקודת ביקורת,
// רכבי המשימה (נוצרים מחדש אם נעלמו), פעולות (SCHEMA: msg/call/radio/money/unlock/set_flag), שמירה.
// כללי חוויה: משימה לא מתחילה מעצמה · עד משימת סיפור אחת + 4 משימות צד זמינות · בלי הצפת הודעות (comms) ·
// מקום נגיש בלבד (places.js מצמיד לכביש) · הסיפור לא נשבר (כל משימה ניתנת לחידוש מנקודת הביקורת).
import { ESC } from '../../shared/escape_state.js';
import { cueOn, doorWork } from '../../core/walkdoor.js';
import { HANDLERS, requirement, riders, fmtTime } from './steps.js';
import { REAL, realEnd, realState, sceneHands, leftSave, leftLoad } from './actions/real.js';
import { KIT } from './actions/kit.js';
import { dockPose } from './dock.js';
import { ambientTick, ambientReset, ambientSave, ambientLoad, sceneryReset, festInfo, festGuide } from './actions/stage.js'; // התפאורה של פרקים 5–6
import { ROLES, asGroup, normalizeDef, setStageSource } from './story.js';
import { resolvePlace, toRoad, heb } from './places.js';
import { buildPath, buildCourse, alongRoads } from './routes.js';
import { createRoadNet } from './roadnet.js';
import { createComms } from './comms.js';
import { createSayAt, sayHow } from './travel.js';
import { createSide } from './side.js';
import { createScenes } from './scenes.js';
import { createCrew } from './crew_chatter.js';
import { missionBrief } from './brief.js';
import { createFlow, bridgeOf, bridgeDelay } from './flow.js';
import { createGoals } from './goals.js';
import { createGuide } from './guide.js'; // איפה בדיוק הדבר הבא, ומה עונים למי ששואל (r8-clear)
import { createGuard } from './guard.js';
import { createSideStories, rewardOf } from './sidestories/index.js';
import { createEscapeSides, HANDLERS as ESC_H } from './sidestories/escape.js'; // חדרי הבריחה כמשימות צד
import { condOk, setCondSource } from './sidestories/cond.js';
import { addCast } from './sidestories/load.js';
import { isWater as terrainIsWater } from '../../shared/terrain.js';

const START_RADIUS = 25;
// נקודת התחלה שרחוקה מהכביש (השוק — 30 מ', הכיכר — 44 מ'): הרדיוס גדל במרחק הזה, כדי ש-G יעבוד גם מהרכב שעל הכביש
function startR2(a, env) {
  if (a.r2 == null) {
    let extra = 0;
    const n = env && env.net && env.net.count ? env.net.nearest(a.at.x, a.at.z, { maxDist: 80 }) : null;
    if (n) extra = Math.min(40, Math.hypot(n.x - a.at.x, n.z - a.at.z));
    a.r2 = (START_RADIUS + extra) ** 2;
  }
  return a.r2;
}
const SIDE_LIMIT = 4;
const RESPAWN_FAR = 700;
const TOD = { dawn: 5.8, morning: 8.5, noon: 12.5, afternoon: 15.2, evening: 18.4, night: 21.5, midnight: 23.92 }; // midnight — m28: מרדכי אומר "חצות" כ-30 שנ' אחרי ההתחלה
const nfmt = new Intl.NumberFormat('he-IL');

export function createEngine(ctx, story, acts) {
  const api = (id) => ctx.api(id);
  const fast = ctx.params && ctx.params.get('test') === 'missions';
  // המעברים הזורמים (flow.js): בבדיקות (?test) כבויים, חוץ מ-?flow — הבדיקות הקיימות מתחילות משימות בעצמן
  const flowOn = !ctx.test || ctx.params.has('flow');
  const defs = new Map();
  const order = story.order.slice();
  const mainLast = (story.main || order)[(story.main || order).length - 1]; // m30: סוף הסיפור, גם כשהמטה (g5) בא אחריו
  for (const d of story.defs) defs.set(d.id, d);
  // סיפורי הצד: הדמויות שלהם, והתנאים (if) לפי הדגלים
  addCast(story.sides || [], story.chars, acts.npcLooks && acts.npcLooks.characters);
  const done = new Set();
  const flags = {};
  const readyAt = {}; // id → זמן שהתנאים התקיימו (שניות משחק)
  const resume = {}; // id → אינדקס השלב לחידוש
  const announced = new Set();
  let t = 0;
  let clkWant = null; // קצב השעון שהמשימה ביקשה
  let M = null; // המשימה הפעילה
  let retry = null; // {id, index, pose, def?}
  let chapter = 0;
  let storyAvail = []; // [{id, at}]
  let offers = []; // [{id, kind, at, def}]
  let availTick = 0;
  let uiTick = 0;
  let gps = null;
  let pos = null;
  let envCache = null;
  let promptNear = null;
  const trafficAi = new Set();
  const dynListeners = [];
  let rngS = null;
  const stats = { ms: 0, max: 0 };
  let markerIds = new Set();

  // hold — שיחה פנים אל פנים פעילה: השורה הבאה בתור מחכה לסוף השיחה, ולא נכנסת בין השורות שלה (r3-voice)
  const comms = createComms({ api, chars: story.chars, fast, hold: () => !!npcConv || scenes.active(), dur: (id) => (acts.voiceDur || {})[id], vid: () => (pos || readPos()).vid, beside, mouth: (c, on) => { try { const N = npcApi(), p = readPos(); if (N && N.get(c)) { N.talk(c, on); if (on) N.lookAt(c, p.x, null, p.z); } } catch { /* */ } },
    recorded: acts.voiceIndex ? (id) => !!acts.voiceIndex[id] : null }); // שורת סיפור בלי הקלטה — כתובית, בלי קול ממוחשב

  // ---------- סביבה: מקומות, רשת כבישים ----------
  function env() {
    if (envCache && envCache.net.count) return envCache;
    const w = api('world').data();
    const roads = (w && w.roads) || api('city').roadGraph() || null;
    const net = createRoadNet(roads && roads.edges ? roads : { nodes: [], edges: [] });
    envCache = {
      net,
      poi: (id) => api('world').poi(id),
      isWater: (x, z) => { const v = api('world').isWater(x, z); return v === undefined ? terrainIsWater(x, z) : v; },
      overrides: (acts.places && acts.places.places) || null,
    };
    return envCache;
  }
  const placeCache = new Map();
  const waterSpots = new Map();
  const courses = new Map();
  function place(spec, mode = 'road') {
    if (spec == null) return null;
    // מקומות קבועים (POI ונקודות מהסיפור) — פעם אחת; החיפוש במים יקר
    const key = typeof spec === 'string' ? spec + '|' + mode : spec.approx ? `${spec.x},${spec.z},${spec.near || ''}|${mode}` : null;
    if (key && placeCache.has(key)) return placeCache.get(key);
    const r = resolvePlace(spec, env(), mode);
    if (key && r && env().net.count) placeCache.set(key, r);
    return r;
  }
  // רכבים חונים (city/street/parked.js) לא עומדים על נקודות המשימה: בתחילת משימה — כל המקומות שלה (השחקן עוד רחוק),
  // וכשמתחלפת מטרה — גם המקום שלה, אם הוא לא מול העיניים. קודם השחקן ירד מהרכב ונלכד בין שני רכבים (m27)
  const parkSeen = new Set();
  let parkKey = '', parkT = 0;
  function clearParking(list, r) {
    const C = api('city'), pts = [];
    if (!C || typeof C.parkedClear !== 'function') return;
    for (const q of list) {
      if (!q || !Number.isFinite(q.x) || !Number.isFinite(q.z)) continue;
      const k = Math.round(q.x / 2) + ',' + Math.round(q.z / 2);
      if (!parkSeen.has(k)) { parkSeen.add(k); pts.push({ x: q.x, z: q.z }); }
    }
    if (pts.length) C.parkedClear(pts, r);
  }
  function clearMissionParking(def) {
    const specs = [def.start && def.start.at], out = [];
    for (const s of def.steps || []) for (const k of ['at', 'poi', 'pickup', 'dropoff', 'to']) if (typeof s[k] === 'string' || (s[k] && Number.isFinite(s[k].x))) specs.push(s[k]);
    for (const q of specs) if (q) for (const mode of ['road', 'foot']) { try { out.push(place(q, mode)); } catch { /* מקום של קובץ פרק — יטופל כשיהיה מטרה */ } }
    clearParking(out, 6);
  }
  function parkingTick(dt) {
    if ((parkT -= dt) > 0) return;
    parkT = 1;
    const q = currentTarget(), k = q ? Math.round(q.x) + ',' + Math.round(q.z) : '';
    if (!k || k === parkKey) return;
    parkKey = k;
    const p = pos || readPos();
    if (Math.hypot(q.x - p.x, q.z - p.z) > 45) clearParking([q], 5);
  }
  const placeName = (spec) => {
    if (typeof spec === 'string') { const p = api('world').poi(spec); return p ? p.name : spec; }
    return (spec && spec.label) || '';
  };

  function readPos() {
    const P = api('player');
    const p = P.position() || { x: 2000, z: 2000, heading: 0, speed: 0, kmh: 0 };
    const vid = P.vehicle() || null;
    pos = { x: p.x, z: p.z, y: p.y || 0, heading: p.heading || 0, speed: p.speed || 0, kmh: p.kmh || 0, mode: P.mode() || 'foot', vid };
    return pos;
  }

  // ---------- רכבים ----------
  let typesCache = null;
  function pickType(role) {
    const R = ROLES[role] || { types: [role] };
    const V = api('vehicles');
    if (!typesCache) typesCache = V.types() || [];
    for (const t2 of R.types) if (typesCache.includes(t2)) return t2;
    if (R.boat) for (const t2 of typesCache) { const sp = V.spec(t2); if (sp && sp.kind === 'boat') return t2; }
    return typesCache.includes('sedan') ? 'sedan' : typesCache[0] || 'sedan';
  }
  // רכב של צי טורבו (turbo_tow, turbo_ambulance…) הוא אותו כלי בצבעים אחרים: כשהמשימה מבקשת גרר — גם הגרר של טורבו נחשב
  const sameType = (type, want) => { if (type === want) return true; const sp = api('vehicles').spec(type); return !!(sp && sp.base === want); };
  // רכב מסוים של מישהו (הניידת של מרדכי, הקופה של זאב): גם הצבע שלו, לא רק הדגם. קודם כל מיניוואן ברחוב נחשב "הניידת של קול טורבו"
  const NAMED = new Set(['radio_van', 'old_coupe', 'pickup_old', 'race_car', 'island_jeep']);
  const hex = (c) => (typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : String(c || '').toLowerCase()); // vehicles מחזיר מחרוזת
  const fits = (role, v) => sameType(v.type, pickType(role)) && (!NAMED.has(role) || (ROLES[role] || {}).color == null || hex(v.color) === hex(ROLES[role].color));
  const boatTypes = new Map(); // סוג → סירה או לא (קבוע; נשאל בכל צעד)
  const isBoatType = (type) => { let b = boatTypes.get(type); if (b === undefined) { const sp = api('vehicles').spec(type); b = !!(sp && sp.kind === 'boat'); if (sp) boatTypes.set(type, b); } return b; };
  const hasBoats = () => { if (!typesCache) typesCache = api('vehicles').types() || []; return typesCache.some(isBoatType); };

  function shoulder(p, extra = 0) {
    if (!p) return null;
    const q = p.cls ? p : toRoad(p, null, env());
    const cls = (env().net.classes[q.cls] || {}).width || 10;
    const h = q.heading || 0;
    const off = cls / 2 - 1.3 + extra;
    return { x: q.x + Math.cos(h) * off, z: q.z + Math.sin(h) * off, heading: h };
  }

  function spawnPose(role, near) {
    const R = ROLES[role] || {};
    const p = near || readPos();
    if (R.boat && hasBoats()) {
      // ליד רציף — הסירה צמודה לדק (עולים אליה ברגל, דוח ch4-6 m19)
      const W = api('world'), dk = dockPose((W.data() || {}).areas, p, env().isWater, W.heightAt, 200);
      if (dk) return dk;
      const k = Math.round(p.x / 25) + ',' + Math.round(p.z / 25);
      if (!waterSpots.has(k)) waterSpots.set(k, resolvePlace({ x: p.x, z: p.z, approx: true }, { ...env(), poi: () => null }, 'water'));
      return waterSpots.get(k);
    }
    const q = toRoad({ x: p.x, z: p.z }, null, env());
    // לא על השחקן: קצת קדימה לאורך הכביש
    const s = shoulder(q, 0.5);
    if (near && near.poi) return s;
    // 9 מ' ישר מקצה הכביש יכולים לצאת ממנו (קצה הגשר: הרכב הופיע על החול, מתחת לכביש) — המקום הראשון שהוא באמת על כביש
    const C = api('city');
    for (const d of [9, -9, 16, -16, 24, -24, 34, -34]) {
      const a = { x: s.x + Math.sin(s.heading) * d, z: s.z - Math.cos(s.heading) * d, heading: s.heading };
      if (!C.onRoad || (C.onRoad(a.x, a.z) && !env().isWater(a.x, a.z))) return a;
    }
    return { x: s.x + Math.sin(s.heading) * 9, z: s.z - Math.cos(s.heading) * 9, heading: s.heading };
  }

  // כבר עומד שם רכב ריק (נשאר ממשימה קודמת, או שהשחקן חנה שם) — הרכב החדש מופיע לידו לאורך הכביש, לא בתוכו (h3: מכונית בתוך מכונית)
  function besideCars(pose, type) {
    if (!pose || isBoatType(type)) return pose;
    const L = api('vehicles').list(), hit = (x, z) => L.some((v) => Math.abs(v.x - x) < 5 && Math.hypot(v.x - x, v.z - z) < 3.5), h = pose.heading || 0;
    if (!hit(pose.x, pose.z)) return pose;
    for (const d of [7, -7, 13, -13, 19]) { const x = pose.x + Math.sin(h) * d, z = pose.z - Math.cos(h) * d; if (!hit(x, z) && !env().isWater(x, z)) return { ...pose, x, z }; }
    return pose;
  }

  function spawnVehicle(role, pose, opts = {}) {
    const type = opts.type || pickType(role);
    const R = ROLES[role] || {};
    let vid = null;
    if (opts.ai && opts.ai.route && opts.useTraffic) {
      // (כבוי) traffic.spawnAi מנווט רק אל סוף המסלול ולא דרך נקודות הביקורת — לכן המשימות נוהגות בעצמן (driver.js)
      vid = api('traffic').spawnAi(type, pose, { route: opts.ai.route, behavior: opts.ai.behavior || 'cruise' }) || null;
      if (vid) trafficAi.add(vid);
    }
    if (!opts.driver || opts.driver === 'none') pose = besideCars(pose, type);
    if (!vid) vid = api('vehicles').spawn(type, pose, { driver: opts.driver || 'none', color: opts.color ?? R.color, livery: R.livery }) || null;
    if (vid && R.custom) { try { api('vehicles').setCustom(vid, R.custom); } catch { /* צבע הגוף בלבד */ } }
    if (vid) roleLast.set(role, vid);
    return vid;
  }

  function vehicle(vid) { return vid ? api('vehicles').get(vid) : null; }

  // r8: הרכב האחרון של כל תפקיד, גם ממשימה קודמת. אם הוא עדיין עומד כאן — ממשיכים איתו, ולא מופיע תאום לידו
  // (m01→m02: שני טנדרים כחולים; m04→m05: הניידת שתוקנה, עם השלט, ולידה ניידת כתומה בלי שלט שנשלחים אליה)
  const roleLast = new Map();
  function sameCar(role, near) {
    const vid = roleLast.get(role), v = vid && vehicle(vid);
    if (!v || v.driver === 'ai' || (Number(v.damage) || 0) >= 0.9 || Math.abs(v.speed || 0) > 1.5 || !sameType(v.type, pickType(role))) return null;
    const p = readPos(), d = (q) => (q && Number.isFinite(q.x) ? Math.hypot(v.x - q.x, v.z - q.z) : 1e9);
    if (Math.min(d(p), d(near)) > 70) return null;
    const tm = api('vehicles').telemetry ? api('vehicles').telemetry(vid) : null;
    return tm && tm.inWater && tm.kind !== 'boat' ? null : vid;
  }
  function ensureRole(m, role, near) {
    const cur = m.vehicles[role];
    if (cur && vehicle(cur)) {
      // הרכב של המשימה נשאר בנהר משלב קודם — קודם מוציאים אותו לכביש (m02)
      const V = api('vehicles'), tm = V.telemetry ? V.telemetry(cur) : null;
      if (tm && tm.inWater && tm.kind !== 'boat' && V.respawnNear) V.respawnNear(cur);
      return cur;
    }
    const p = readPos();
    if (p.vid) {
      const v = vehicle(p.vid);
      if (v && (Number(v.damage) || 0) < 0.999 && fits(role, v) && (!ROLES[role] || !ROLES[role].boat || isBoatType(v.type) || !hasBoats())) { m.vehicles[role] = p.vid; return p.vid; }
    }
    const had = sameCar(role, near);
    if (had) { parked.delete(had); m.vehicles[role] = had; return had; }
    const pose = spawnPose(role, near);
    const vid = spawnVehicle(role, pose, { driver: 'none' });
    if (vid) m.vehicles[role] = vid;
    return vid;
  }

  function inRole(m, role) {
    const p = pos || readPos();
    if (!p.vid) return false;
    if (m.vehicles[role] === p.vid) return true;
    const v = vehicle(p.vid);
    if (v && (Number(v.damage) || 0) < 0.999 && fits(role, v)) { m.vehicles[role] = p.vid; return true; }
    return false;
  }

  function spawnNpc(m, role, pose, opts = {}) {
    if (!pose) return null;
    const vid = spawnVehicle(role, pose, opts);
    if (vid) m.npcs.push(vid);
    return vid;
  }

  // keep — המשימה הצליחה: רכב שעומד קרוב לשחקן לא נעלם מול העיניים (m13: הרכב האפור). הוא חונה, ומוסר כשמתרחקים
  const parked = new Set();
  function linger(vid, keep) {
    const v = keep && vehicle(vid), p = pos || readPos();
    if (!v || Math.abs(v.speed || 0) > 1.5 || Math.hypot(v.x - p.x, v.z - p.z) > 60 || parked.size >= 4) return false;
    try { const V = api('vehicles'); V.setControls(vid, { brake: 1, handbrake: 1 }); if (v.driver !== 'none') V.setDriver(vid, 'none'); } catch { return false; }
    parked.add(vid);
    return true;
  }
  function parkedTick() {
    const p = pos || readPos();
    for (const vid of parked) {
      const v = vehicle(vid);
      if (!v || p.vid === vid) { parked.delete(vid); continue; } // השחקן לקח אותו — שלו
      if (Math.hypot(v.x - p.x, v.z - p.z) > 110) { parked.delete(vid); api('vehicles').despawn(vid); }
    }
  }
  function cleanupVehicles(m, keep) {
    const V = api('vehicles');
    const pv = (pos || readPos()).vid;
    for (const vid of m.npcs) {
      if (vid === pv) continue;
      const ai = trafficAi.has(vid); // רכב שהושאל מהתנועה — לא נשאר חונה
      if (ai) { api('traffic').release(vid); trafficAi.delete(vid); }
      if (ai || !linger(vid, keep)) V.despawn(vid);
    }
    m.npcs = [];
    for (const [role, vid] of Object.entries(m.vehicles)) {
      if (vid === pv || !vehicle(vid)) continue;
      // רכב שהשחקן כבר נהג בו נשאר במקום (אולי ירצה לחזור אליו); רכב שלא נגעו בו — מוסר
      if (!m.touched.has(vid) && !linger(vid, keep)) V.despawn(vid);
      delete m.vehicles[role];
    }
  }

  // ---------- זמן, מזג אוויר, מצלמה ----------
  function isPhase(name) {
    const h = ctx.clock.tod;
    if (name === 'night') return h >= 20.5 || h < 5;
    if (name === 'midnight') return h >= 23.8 || h < 1;
    if (name === 'dawn') return h >= 5 && h < 7;
    if (name === 'morning') return h >= 6.5 && h < 11;
    if (name === 'noon') return h >= 11 && h < 15;
    if (name === 'evening') return h >= 17 && h < 20.5;
    return true;
  }
  // nextDay — "מחר": גם אם השעה הזאת עוד לפנינו היום, או שאנחנו כבר בה (start.nextDay)
  // אחרי חצות "מחר" הוא היום שכבר התחיל (m28 נגמרת ב-00:40, ו-m29 באותו ערב) — בלי זה דילגו על יממה שלמה
  function setTimeOfDay(name, next) {
    const nextDay = next && ctx.clock.tod >= 5;
    const late = name === 'night' && ctx.clock.tod >= 2 && ctx.clock.tod < 5; // עוד מעט בוקר — הלילה הזה לא יספיק למשימה (המגדלור נדלק ב-08:28)
    if (!TOD[name] || (isPhase(name) && !next && !late)) return;
    // זורם: השעון רץ קדימה כמה שניות (השמיים מתחלפים מול העיניים) — בלי מסך שחור באמצע המשחק
    if (flowOn) { const h = ctx.clock.tod; lapse = { from: h, len: ((TOD[name] - h + 24) % 24) + (nextDay && TOD[name] > h ? 24 : 0), day: ctx.clock.day, t: 0, sec: 2.6 }; return; }
    api('ui').fade(true, 350);
    // CH1-06: שעה מוקדמת מהנוכחית = למחרת (לא "בוקר טוב" באותו ערב)
    const now = api('core').time ? api('core').time() : null;
    if (now && Number.isFinite(now.tod) && Number.isFinite(now.day) && (nextDay || TOD[name] <= now.tod)) api('core').setTime(TOD[name], now.day + 1);
    else api('core').setTime(TOD[name]);
    api('ui').fade(false, 600);
  }
  let lapse = null;
  function lapseTick(dt) {
    const L = lapse;
    if (!L) return;
    L.t += dt;
    const k = Math.min(1, L.t / L.sec), e = k * k * (3 - 2 * k), at = L.from + L.len * e;
    api('core').setTime(at % 24, L.day + Math.floor(at / 24));
    if (k >= 1) lapse = null;
  }
  function weather(kind, sec = 12) { // sec — משך המעבר בשניות (m21: הסערה נבנית לאט, start.weatherSec)
    const k = kind === 'storm_ending' ? 'rain' : kind;
    api('render').setWeather(k, sec);
  }
  function cinematic(name) {
    if (name === 'lighthouse_on') setFlag('lighthouse_lit', true); // האלומה נדלקת עכשיו (city: רק אחרי ההדלקה)
    if (name === 'lighthouse_test') setFlag('lighthouse_test', true); // m28: הבהוב בדיקה קצר, ואז כבוי שוב עד m30
    const target = name === 'lighthouse_on' || name === 'lighthouse_test' ? api('world').poi('lighthouse') : name === 'festival_opening' ? api('world').poi('city_square') : null;
    const p = target || readPos();
    const h = api('world').heightAt(p.x, p.z) || 0;
    api('player').cameraCut({ x: p.x + 45, y: h + 28, z: p.z + 45, lx: p.x, ly: h + 12, lz: p.z, duration: 6, then: 'back' });
  }

  // ---------- דמויות פנים אל פנים (מערכת npc) ----------
  // שיחת scene עם דמות שקיימת ב-npc_looks — הדמות מופיעה במקום שלה (או מול יוסף), פונה אליו ומדברת (npc.converse:
  // מצלמה, קול, כתוביות). ריבי — רק בטלפון ובקול (חוק קבוע); מרדכי — באולפן, ברדיו או בשיחה; יוסף — לא דמות.
  const NO_NPC = new Set(['yosef', 'rivi', 'mordechai', 'client']);
  const REMOTE_NOTE = /בטלפון|בקשר|בשידור|מרחוק|ברדיו/; // כמו converse.js
  const npcLooks = (acts.npcLooks && acts.npcLooks.characters) || {};
  const npcOurs = new Map(); // char → זמן יצירה (כדי לסלק כשמתרחקים, ולא יותר מ-2)
  let npcConv = null; // {handle, onDone, m}
  function npcApi() {
    try { const n = ctx.status('npc') ? ctx.api('npc') : null; return n && typeof n.converse === 'function' ? n : null; } catch { return null; }
  }
  // הדמות נראית כאן עכשיו: עד 40 מ' מהשחקן (בנסיעה — 15), או יושבת איתו ברכב. אז היא לא מתקשרת אליו (comms.faceToFace)
  function beside(ch, max = 40) {
    const N = NO_NPC.has(ch) ? null : npcApi();
    try {
      const n = N && N.get(ch), p = readPos();
      if (!n || n.visible === false) return false;
      const r = N.riding && N.riding(ch);
      if (r && r.phase === 'in') return !!p.vid && r.vid === p.vid;
      return Math.hypot(n.x - p.x, n.z - p.z) <= (Math.abs(p.kmh || 0) < 12 ? max : Math.min(max, 15)) && Math.abs((n.y || 0) - (p.y || 0)) < 4;
    } catch { return false; }
  }
  function npcSpeaker(lines) {
    // הדמות הראשונה שיש לה מראה (מנשה — אין; שמואל לידו — יש)
    // שורה "בטלפון / בקשר / בשידור / מרחוק" — הדובר לא בסצנה (r3-voice: גדעון ב-m17, שבתאי ב-m20/m24)
    const l = (lines || []).find((x) => x && x.char && !NO_NPC.has(x.char) && npcLooks[x.char] && !REMOTE_NOTE.test(String(x.note || '')));
    return l ? l.char : null;
  }
  // r4-stall-warp: הדמויות שידברו פנים אל פנים במשימה — נבנות מראש, אחת בכל פריים (קודם: בפריים של השיחה)
  function prefetchCast(def) {
    const N = npcApi();
    if (!N || !N.prefetch) return;
    const ids = new Set();
    const see = (g) => { const q = g && asGroup(g); if (q && (q.kind || 'scene') === 'scene') { const ch = npcSpeaker(q.lines); if (ch) ids.add(ch); } };
    try {
      see(def.intro);
      for (const st of def.steps || []) { see(st.lines ? { kind: st.kind || 'scene', lines: st.lines } : null); see(st.scene); see(st.done); if (st.companion) ids.add(st.companion); }
      N.prefetch([...ids].slice(0, 5));
    } catch { /* ייבנו כשיופיעו */ }
  }
  // המקום של הדמות: הקרוב לשחקן מבין הבית שלה וה-alt (זאב — בטרמינל ב-m01); רחוק מכולם — מול יוסף
  function npcPoi(ch) {
    const sc = (npcLooks[ch] && npcLooks[ch].scene) || {};
    const p = readPos();
    let best = null, bd = 220 * 220;
    for (const id of [sc.poi, sc.alt]) {
      const q = id && api('world').poi(id);
      if (!q) continue;
      const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
      if (d < bd) { bd = d; best = id; }
    }
    return best;
  }
  function npcConverse(m, g, onDone) {
    const N = npcApi();
    const group = asGroup(g);
    if (group && !group.lines.length) return false; // כל השורות של דרך אחרת (if)
    if (!N || !group || (group.kind || 'scene') !== 'scene' || (g && g.npc === false && !(g.scene && g.scene.cast))) return false; // npc:false עם cast כתוב — סצנה בכל זאת (m08.s3)
    if (scenes.play(m, (g && g.scene) || null, group.lines, { onDone, owner: m ? m.id : '' })) return true;
    const ch = npcSpeaker(group.lines);
    if (!ch) return false;
    // לא יותר משתי דמויות בבת אחת
    for (const [id] of [...npcOurs].sort((a, b) => a[1] - b[1])) { if (npcOurs.size < 2 || id === ch) break; N.despawn(id); npcOurs.delete(id); }
    const poi = npcPoi(ch);
    // למשימה יש רכב משלה (הטנדר של m02) — הדמות בלי רכב התפאורה (חוסך ~6 קריאות ציור ולא מבלבל ברכב "שני")
    if (poi && !N.get(ch) && m && m.def.steps.some((st) => { const r = requirement(st); return r && (r.role || st.enterVehicle); })) N.scene(ch, { poi, prop: null });
    // הבית של הדמות רחוק (CH2-D01: שוקי בטיילת 231 מ', שמואל בבית החולים 1.45 ק"מ) — npc מציב אותה מול יוסף, על המדרכה
    const me = readPos();
    const at = { x: me.x, z: me.z, heading: me.heading };
    const handle = N.converse(ch, group.lines.map((l) => ({ id: l.id, char: l.char, text: l.text, note: l.note, name: l.name })), poi ? { poi, at } : { at });
    if (!handle) return false;
    npcOurs.set(ch, t);
    if (handle.done) { if (onDone) onDone(); return true; }
    npcConv = { handle, onDone, m };
    return true;
  }
  // מעמידים מראש את מי שמדברים איתו בשלב (talk) — מחזיר את המזהה שלו, או null כשאין דמות שרואים
  function npcStage(m, s, at) {
    const N = npcApi();
    if (!N || (s.kind || 'scene') !== 'scene' || s.npc === false) return null;
    const ch = npcSpeaker(s.lines);
    if (!ch) return null;
    const me = at || readPos(), g = N.get(ch);
    if (g && Math.hypot(g.x - me.x, g.z - me.z) < 60) return ch;
    if (g) { N.despawn(ch); npcOurs.delete(ch); }
    for (const [id] of [...npcOurs].sort((a, b) => a[1] - b[1])) { if (npcOurs.size < 3) break; N.despawn(id); npcOurs.delete(id); }
    // הבית של הדמות — רק אם הוא ממש כאן; אחרת על המדרכה ליד היעד
    const sc = (npcLooks[ch] && npcLooks[ch].scene) || {};
    const home = [sc.poi, sc.alt].find((id) => { const q = id && api('world').poi(id); return q && Math.hypot(q.x - me.x, q.z - me.z) < 45; });
    const h = Number(me.heading) || 0, k = at ? 0 : 7;
    const ok = N.scene(ch, home ? { poi: home, prop: null } : { at: { x: me.x + Math.sin(h) * k, z: me.z - Math.cos(h) * k, face: readPos() }, prop: null });
    if (!ok) return null;
    npcOurs.set(ch, t);
    return ch;
  }
  // יציאה מהמשימה (השלמה, כישלון, הפסקה, גם בקיצורים) באמצע שיחה פנים אל פנים — השיחה נעצרת והשליטה חוזרת
  function npcStop() {
    scenes.stop();
    const had = !!npcConv;
    npcConv = null;
    const N = npcApi();
    if (!N) return;
    let on = had;
    try { if (N.conversing && N.conversing()) { N.converse(null); on = true; } } catch { /* */ }
    if (on) { const P = api('player'); if (P && typeof P.setControlEnabled === 'function') P.setControlEnabled(true); }
  }
  function npcTick() {
    if (npcConv && npcConv.handle.done) { const c = npcConv; npcConv = null; if (c.onDone) c.onDone(); }
    if (!npcOurs.size || (++npcCheck % 30)) return;
    const N = npcApi();
    if (!N) return;
    const p = readPos();
    for (const [id] of npcOurs) {
      if (npcConv && npcConv.handle.id === id) continue;
      const g = N.get(id);
      if (!g) { npcOurs.delete(id); continue; }
      if (M && M.st && M.st.who === id && M.step.type === 'talk') continue; // מחכה לשחקן שהתרחק באמצע (steps.js talk) — לא נעלם
      if (Math.hypot(g.x - p.x, g.z - p.z) > 150) { N.despawn(id); npcOurs.delete(id); }
    }
  }
  let npcCheck = 0;

  // סצנות מבוימות (scenes.js): הליכה למקום, מצלמה, קול ופה
  const scenes = createScenes({ api, isWater: (x, z) => env().isWater(x, z), readPos: () => readPos(), npcLooks, emit: (t2, p) => ctx.emit(t2, p), notify: (text, o) => comms.notify(text, o), input: ctx.input,
    hands: sceneHands(() => E),
    recorded: (id) => !!(acts.voiceIndex && acts.voiceIndex[id]) });

  // ---------- דיבור ופעולות ----------
  function say(m, g, onDone) {
    const group = asGroup(g);
    if (!group) { if (onDone) onDone(); return; }
    const how = m && M === m ? sayHow(m.step || m.def.steps[0], g, m.def.intro) : null; // 'travel' — שורות נסיעה, 'event' — onMid / onDamage… (travel.js)
    const noRing = !!(m && m.answered && g === m.def.intro); // ענו לצלצול של flow.js — לא מצלצלים שוב
    if (how === 'travel') comms.playTravel(group, { ...travelOf(m), owner: m.id, onDone, resume: g.resume, noRing });
    else comms.play(group, { owner: m ? m.id : '', onDone, urgent: how === 'event', noRing });
  }
  // כמה נשאר עד היעד של השלב (קו אווירי × 1.3) ובאיזו מהירות נוסעים — לפיזור שורות הנסיעה
  function travelOf(m) {
    const s = m.step || m.def.steps[0], H = HANDLERS[s.type] || HANDLERS.drive_to; // בלי שלב — הפתיח, בדרך לשלב הראשון
    return {
      leg: s.id + (m.st && m.st.phase === 'drop' ? ':drop' : ''), // אחרי האיסוף — קטע דרך חדש
      foot: !!s.onFoot, cruise: s.onFoot ? 3.5 : 14, speed: () => (pos ? pos.speed : 0),
      remaining: () => {
        const tg = M === m && m.step === s && pos && H.target ? H.target(m, s, m.st, E) : null;
        return tg ? Math.max(0, Math.hypot(tg.x - pos.x, tg.z - pos.z) - (tg.radius || 0)) * 1.3 : null;
      },
    };
  }
  // שלבים שאומרים את שורות הדרך בעצמם (רק כשיוסף באמת בדרך) — אחרת כל שורה נאמרת פעמיים
  const OWN_SAY = new Set(['ss_bus', 'ss_fly', 'ss_busride', 'ss_escort']);
  // sayAt בכל שלב נסיעה (ל-follow יש משלו ב-steps.js): שורות לפי מקום או לפי ההתקדמות בדרך
  function sayAtTick(s) {
    const st = M.st;
    if (s.type === 'deliver' && st.phase === 'pickup') return;
    if (!st._sayAt) { st._sayAt = createSayAt(s.sayAt, (x) => place(x, s.type === 'boat_to' ? 'water' : 'road')); st._rem = travelOf(M).remaining; }
    const g = st._sayAt.tick(pos, s.type === 'chase' && st.mode !== 'escape' ? null : st._rem());
    if (g) comms.play(asGroup(g), { owner: M.id, urgent: true });
  }
  function runActions(list, owner) {
    for (const a of list || []) {
      if (!a || !a.do || !condOk(a.if)) continue;
      // after (שניות): נאמר אחר כך, כשהשחקן פנוי — לא על רגע השיא (פרסומת לצמיחה מיד אחרי הסיום). נשמר בשמירה
      if (a.after > 0) { later.push({ left: a.after, owner, a: { ...a, after: 0 } }); continue; }
      switch (a.do) {
        case 'msg': case 'call': case 'radio': comms.play({ kind: a.do, lines: a.lines || [] }, { owner: owner + ':done' }); break;
        case 'say': comms.play({ kind: a.kind || 'scene', lines: a.lines || [] }, { owner: owner + ':done' }); break;
        case 'money':
          if (a.amount > 0) api('economy').add(a.amount, 'mission:' + owner);
          else if (a.amount < 0) {
            const E0 = api('economy'), want = -a.amount;
            if (!E0.spend(want, 'mission:' + owner)) { // הוציאו את הכסף באמצע המשימה: משלמים מה שיש, ואומרים. קודם — חינם, בלי מילה
              const has = Math.max(0, Math.floor(E0.money())); if (has > 0) E0.spend(has, 'mission:' + owner);
              comms.notify(`שילמת ₪${nfmt.format(has)} מתוך ₪${nfmt.format(want)} — על השאר ויתרו לך הפעם`, { ms: 4500 });
            }
          }
          break;
        case 'unlock': api('economy').unlock(a.what); break;
        case 'set_flag': setFlag(a.flag, a.value === undefined ? true : a.value); break;
        case 'time': api('core').setTime(a.hour); break;
        case 'weather': weather(a.kind); break;
        case 'wanted': api('police').setWanted(a.level || 0, 'mission:' + owner); break;
        case 'ticker': api('audio').ticker(a.text || ''); break;
        case 'toast': comms.notify(a.text || ''); break;
        default: ctx.warn('פעולה לא מוכרת:', a.do);
      }
    }
  }
  const later = []; // {left, owner, a}
  function laterTick(dt) {
    if (!later.length) return;
    const x = later[0];
    if (x.left > 0) { x.left -= dt; return; }
    if (crewQuiet()) return;
    later.shift();
    runActions([x.a], x.owner);
  }
  function setFlag(name, value) {
    flags[name] = value;
    ctx.emit('story:flag', { name, value });
    if (name === 'storm') weather(value ? 'storm' : 'clear');
  }

  // ---------- עזרים לשלבים ----------
  const E = {
    warn: (...a) => ctx.warn(...a),
    carFor: (n, far = 60) => { const v = carForGate(pos || readPos(), n, far); return v ? v.id : null; }, // הרכב של השחקן אם יש בו מקום ל-n נוסעים, ואם לא — רכב שמחכה ליד
    api, env, place, pos: () => pos || readPos(), lastCar: () => { const v = ownCar(); return v && !isBoatType(v.type) ? v.id : lastCar; }, vehicle, ensureRole, inRole, spawnNpc, shoulder, makeRoom,
    roleVehicle: (m, role) => vehicle(m.vehicles[role]),
    say, sayRaw: (owner, g) => comms.play(asGroup(g), { owner }),
    notify: (text, o) => comms.notify(text, o), flash: (text, ms, kind) => comms.flash(text, ms, kind),
    emit: (type, e) => ctx.emit(type, e),
    scene: (spec, lines, o = {}) => scenes.play(M, spec, lines, o),
    camPath: (points, o) => scenes.camPath(points, o),
    busy: (m) => comms.busy(m.id), inScene: () => !!npcConv || scenes.active(),
    // שורות דרך של ch1_road.js: מתפזרות כמו say של השלב, נקטעות במכה, ונזרקות בהגעה
    roadSay: (m, g) => { const group = asGroup(g); if (group && M === m) comms.playTravel(group, { ...travelOf(m), owner: m.id, noRing: g.noRing }); },
    voiceDur: (id) => (acts.voiceDur || {})[id],
    react: (m, line, o) => comms.react(line, { owner: m ? m.id : '', ...o }), // תגובה קצרה בין שורות הנסיעה (מכה, צופר)
    travelSay: (m, g) => say(m, g), // שורות נסיעה מקוד של פרק: מתפזרות לפי המרחק כמו say של השלב
    input: ctx.input, // האובייקט עצמו (E.input.pressed('action'))
    time: () => t, // שניות משחק מתחילת הריצה
    lockMark: (on = true) => { if (M && M.st) M.st.stgLock = on ? (M.st.stgLock || 0) + 1 : 0; }, // "השליטה נעולה בכוונה, ומתקדמים" — rescue.js דרך active().locked
    hush: (m) => comms.cancel(m.id), // עוצר את מה שעוד לא נאמר (הטלפון נסגר כשנפגשים)
    npcLine: () => { const N = npcApi(); return N && N.conversing && N.conversing() ? npcIx : -1; },
    speaking: () => comms.current(), // מי מדבר עכשיו בתור של המשימות {id, char, kind} | null
    charName: (id) => comms.charName(id),
    setTimeOfDay, isPhase, weather, cinematic,
    isTrafficAi: (vid) => trafficAi.has(vid),
    canJump: () => ctx.status('vehicles') === 'ok',
    // שיחה פנים אל פנים עם דמות (npc.converse); false — אין דמות/מערכת, ואז מדברים כרגיל
    converse: (m, g, onDone) => npcConverse(m, g, onDone),
    stage: (m, s, at) => npcStage(m, s, at),
    npc: (id) => { const N = npcApi(); return N ? N.get(id) : null; },
    // מעבר מהיר (מסך מושחר) — השחקן וברכב שלו, אם יש
    travelTo: (pose) => teleportTo(pose), // player.teleport מזיז גם את הרכב, וגם באמצע הכניסה אליו (קודם הרכב קפץ בלי יוסף)
    play: (id) => api('audio').play(id, { volume: 0.7 }),
    courseFor(s) {
      if (!courses.has(s.id)) courses.set(s.id, buildCourse(s.route, env(), { laps: s.laps || 1, boat: !!s.boat }));
      return courses.get(s.id);
    },
    alongRoads: (pts) => alongRoads(pts, env().net),
    routePath: (places) => { const b = buildPath(places, env()); return b ? b.path : null; },
    fleePath(from, alleys) {
      const net = env().net;
      for (let k = 0; k < 8; k++) {
        const a = rng().next() * Math.PI * 2;
        const to = { x: Math.max(200, Math.min(3800, from.x + Math.cos(a) * 1100)), z: Math.max(200, Math.min(3800, from.z + Math.sin(a) * 1100)) };
        const cost = alleys ? (e, L) => L * (e.cls === 'lane' ? 0.6 : e.cls === 'street' ? 0.85 : 1.4) : undefined;
        const p = net.count ? net.route(from, to, { cost }) : null;
        if (p && p.length > 3) return p;
      }
      return [[from.x, from.z], [from.x + 600, from.z]];
    },
    rampFor(m, s) {
      const st = ((acts.stunts && acts.stunts.stunts) || []).find((x) => x.mission === m.id);
      if (st) return { x: st.ramp.x, z: st.ramp.z, heading: st.ramp.heading, approach: st.approach || null, oneWay: !!st.oneWay };
      return place(s.at, 'road');
    },
    stepChanged: (m) => { m.dirty = true; },
    isDone: (id) => done.has(id),
    rng: () => rng(),
    isWater: (x, z) => env().isWater(x, z),
    time: () => t, // זמן משחק, לקובצי הפרקים
    // נעילת שליטה בכוונה (סצנה, מיני־משחק) מתוך עזר שאין לו גישה ל-st: כל קריאה מקדמת את מונה ההתקדמות (active().locked), false — שחרור
    lockMark: (on = true) => { if (M && M.st) M.st.stgLock = on ? (M.st.stgLock || 0) + 1 : 0; },
    actionDown: () => !!(ctx.input && ctx.input.down && ctx.input.down('action')), // החזקת מקש הפעולה (התקנה)
    axis: (a) => (ctx.input && ctx.input.axis ? ctx.input.axis(a) : 0), // ההגה של השחקן (במות: רכב שמאט במים)
    nf: (n) => nfmt.format(n),
    tod: () => ctx.clock.tod, day: () => ctx.clock.day, clock: () => ctx.clock.t, quality: () => ctx.settings.get('quality'),
    setFlag: (name, v) => setFlag(name, v), flag: (name) => flags[name],
    kit: KIT, // עזרי הפעולות לקובצי הפרקים (actions/ch*.js)
  };
  // ---------- צמיחת המוסך (מכונה 28: data/garage/growth.json, האירוע growth:stage) ----------
  function growthStage() {
    try { const G = ctx.status('growth') ? ctx.api('growth') : null; const n = G && typeof G.stage === 'function' ? Number(G.stage()) : NaN; if (Number.isFinite(n) && n > 0) return n; } catch { /* */ }
    return Number(flags.growth_stage) || 1;
  }
  setStageSource(growthStage);
  // המוסך עבר למתחם אחר — garage_turbo במקום חדש: המקומות והמסלולים השמורים נמחקים (קודם המשימות הובילו למוסך הישן עד טעינה מחדש; 69/68)
  ctx.on('growth:poi', () => { placeCache.clear(); courses.clear(); });
  ctx.on('growth:stage', (e) => {
    const n = Number(e && (e.stage ?? e.to));
    if (Number.isFinite(n) && n > (Number(flags.growth_stage) || 1)) { flags.growth_stage = n; ctx.emit('story:flag', { name: 'growth_stage', value: n }); }
    refreshAvailability();
  });
  // ---------- המעבר ממשימה למשימה (flow.js) והרמזים (goals.js) ----------
  // מונה שעולה בכל שורה של סצנה: player/rescue.js יודע שהשליטה נעולה בכוונה, ומתי היא באמת נתקעה
  let sceneN = 1;
  let npcIx = -1; // השורה הנוכחית בשיחה פנים אל פנים
  ctx.on('npc:line', (e) => { sceneN++; npcIx = e && Number.isFinite(e.index) ? e.index : -1; });
  const director = () => scenes.active(); // סצנה מבוימת פעילה (scenes.js)
  // המוסך עבר (שלב 4) — garage_turbo במקום חדש: המקומות השמורים נמחקים
  ctx.on('growth:poi', () => { placeCache.clear(); });
  const flow = createFlow({
    story: () => (M || retry || guard.waking() ? null : storyAvail.find((a) => a.kind === 'story') || null),
    start: (id) => start(id),
    calm: () => { const w = crewQuiet(); if (w === 'talk' || w === 'voice') return 'talk'; return w || (lapse ? 'time' : ''); },
    hands: () => { try { return !!api('fishing').busy(); } catch { return false; } }, // חכה ביד או חלון החכות פתוח
    talking: () => comms.busy() || !!npcConv || director(),
    pos: () => pos || readPos(),
    startR2: (a) => startR2(a, env()),
    place: (spec) => place(spec, 'road'),
    ring: () => { api('audio').play('phoneRing', { volume: 0.8 }); syncStoryNext(); },
    missed: (name, a, first) => { syncStoryNext(); if (first) comms.notify(`שיחה שלא נענתה מ${name}. G — לחזור`, { ms: 4000 }); },
    show(ch, at) {
      const N = npcApi();
      if (!N || NO_NPC.has(ch) || !npcLooks[ch] || N.get(ch)) return !!(N && N.get(ch));
      const poi = npcPoi(ch), q = poi && api('world').poi(poi);
      const near = q && Math.hypot(q.x - at.x, q.z - at.z) < 60;
      const ok = N.scene(ch, near ? { poi, prop: null } : { at: { x: at.x, z: at.z, face: pos || readPos() }, prop: null });
      if (ok) npcOurs.set(ch, t);
      return !!ok;
    },
    npc: (ch) => { const N = npcApi(); return N ? N.get(ch) : null; },
    getOut: () => { try { api('player').exit(); } catch { /* */ } },
    name: (ch) => comms.charName(ch || 'rivi'),
    emit: (type, e) => { ctx.emit(type, e); if (type === 'story:ring') syncStoryNext(); },
  });
  let goalsT = 0; // הרמזים נבדקים 4 פעמים בשנייה, לא בכל צעד
  // "G — להתחיל את השלב מחדש" (goals.js): יציאה לשחקן שנתקע. לא בסצנה, בדיבור או במירוץ (שם יש קו זינוק)
  const canRestart = () => !!(M && M.step && !M.introWait && !cutting && defs.has(M.id) && M.step.type !== 'race' && !npcConv && !director() && !comms.busy(M.id));
  function restartStep(how) {
    if (!canRestart()) return false;
    guard.restart(how);
    goals.restarted();
    comms.notify('מתחילים את השלב מחדש', { ms: 2500, urgent: true });
    return true;
  }
  // השליטה נעולה (סרטון, סצנה של פרק): אין מה לרמוז. בתוך מבנה השליטה היא של ההולך בפנים — לא נעול. נעילה שנתקעה — player/rescue.js
  const locked = () => { const P = api('player'), ui = api('ui'); return !!(ui.isCine && ui.isCine()) || !!(P.controlEnabled && !P.controlEnabled() && !guard.building()); };
  const guide = createGuide({
    need: () => { const g = gate(); return g ? g.need : ''; },
    api, E, M: () => M, H: (s) => HANDLERS[s.type] || HANDLERS.drive_to, target: () => currentTarget(), objective: () => currentObjective(), pos: () => pos || readPos(), cur: () => REAL.cur(),
  });
  // ההנחיה של המקש במרכז המסך, והחץ על הדבר הבא: בתוך מבנה — תמיד (שם אין עמוד אור), בחוץ — רק למי שתקוע
  const KEY_FIRST = /^(?:[A-Z]|Space|Shift)(?:\/[A-Z])* — (?!הלאה|דל)/; let actShown = false;
  let shownPtr = false;
  function guideTick(dt) {
    const ui = api('ui');
    if (!ui.pointer) return;
    const busy = !M || !M.step || M.introWait || cutting || !!npcConv || director() || (M.st && (M.st.cine || M.st.seq)) || locked() || (ui.isOpen && ui.isOpen() === 'phone'); // הטלפון פתוח: F בוחר בו, ולא "F — קח את המגדש"
    // סצנה מסתירה את ההוראה, חוץ מרגע שבו השחקן צריך לפעול: מקש בתחילת ההוראה ("F — משוך בחוט", "A/D — בחר מזח") או מיני־משחק (צלילה)
    const ph = (M && M.st && M.st.phase) || '', doit = !!(M && M.step && M.obj && !M.introWait && (KEY_FIRST.test(M.obj) || (/^mini/.test(ph) && !/scene|show|end|lost|shake/.test(ph))));
    if (doit !== actShown && typeof document !== 'undefined') { const r = document.querySelector('.tcui'); if (r) { actShown = doit; if (doit) r.dataset.act = '1'; else delete r.dataset.act; } }
    const near = guide.tick(dt), k = busy ? null : guide.keys(M.obj);
    const room = api('city').rooms ? api('city').rooms() : null;
    if (ui.missionFoot) { const rq = M && M.step && requirement(M.step, M.st); ui.missionFoot(!!M && (!!(rq && rq.foot) || /^mini_/.test((M.st && M.st.phase) || ''))); }
    if (k) ui.missionPrompt({ keys: [k.key], text: k.text, over: !(room && room.inside && room.inside()) });
    else if (!busy && near && !cueOn() && !comms.busy()) ui.missionPrompt({ keys: ['F'], text: 'מה עכשיו? לשאול את ' + (/[a-z]/i.test(comms.charName(near)) ? 'האיש' : comms.charName(near)), small: true });
    else ui.missionPrompt(null);
    const loud = goals.loud(), inside = !busy && guide.me().room, q = !busy && (loud || inside) ? guide.point() : null;
    if (q || shownPtr) ui.pointer(q ? { ...q, loud } : null);
    shownPtr = !!q;
  }
  const goals = createGoals({
    canRestart,
    info() {
      if (!M || !M.step || M.introWait) return null;
      const g = gate();
      const st = M.st || {};
      const at = guide.point();
      const left = st.items ? st.items.filter((x) => !x.got).length : st.rp ? st.rp.placed + ':' + st.rp.list.filter((x) => x.state === 'shop').length : st.k || 0;
      return { key: `${M.id}|${M.index}|${st.phase || ''}|${typeof st.ph === 'string' ? st.ph : '' /* במרדף ph הוא כיוון הרכב: כל תזוזה איפסה את הרמז */}|${(st.w && (st.w.ph || st.w.stage)) || ''}|${g ? g.need : ''}|${left}`, step: M.step, target: currentTarget(), need: g ? g.need : '', pos: guide.me(), objective: M.obj, own: guide.own(), at, where: guide.where(at) };
    },
    slow: () => comms.busy(), // מדברים תוך כדי משחק — הזמן רץ לאט יותר, אבל רץ (הצוות מפטפט, והשחקן מחפש)
    idle: () => !!(M.st && (M.st.cine || M.st.seq || M.st.holding)) || locked() || !!npcConv || director() || api('ui').isOpen() || (api('core').mode() || 'play') !== 'play' || M.step.type === 'wait_time' || (M.step.type === 'talk' && (M.st || {}).phase !== 'walk' && !guide.point()), // שיחה שיש לה לאן ללכת (יעקב במשרד, m18.s3) — כן סופרים
    say: (text, loud) => {
      const ui = api('ui');
      if (ui.objectiveHint) ui.objectiveHint(text, loud); else if (text) comms.notify(text, { ms: 6000, urgent: true });
      if (loud && M && M.step) syncTargetMarker(currentTarget(), true); // המסלול במפה חוזר, גם אם השחקן כיוון את ה-GPS למקום אחר
    },
    emit: (type, e) => ctx.emit(type, { id: M ? M.id : '', ...e }),
  }, ctx.test && ctx.params.has('hintsec') ? { first: Number(ctx.params.get('hintsec')), loud: Number(ctx.params.get('hintsec')) } : {}); // ?hintsec — לבדיקות (clear.mjs)
  const rng = () => rngS || (rngS = ctx.rng('jobs'));
  const side = createSide(E, story.side, acts);
  // ---------- סיפורי הצד (sidestories/) ----------
  setCondSource({ flag: (n) => flags[n], done: (id) => done.has(id), later: (id) => done.has(id) && !(flags[id + '.day'] >= ctx.clock.day), phase: (n) => isPhase(n) });
  const sides = createSideStories(E, story.sides || [], {
    isDone: (id) => done.has(id), resumeAt: (id) => resume[id] ?? null, tod: () => ctx.clock.tod,
    active: () => (M ? { id: M.id, index: M.index } : null), talking: () => comms.busy() || !!npcConv || director(),
    calm: () => (cutting || lapse || retry ? 'busy' : crewQuiet()), start: (id) => start(id, { force: !M }),
  });
  // ---------- חדרי הבריחה כמשימות צד (sidestories/escape.js, השדה side ב-escape/*.def.js) ----------
  Object.assign(HANDLERS, ESC_H);
  const rooms9 = createEscapeSides(E, { ctx, isDone: (id) => done.has(id), active: () => !!M, calm: () => (cutting || lapse || retry ? 'busy' : crewQuiet()), told: (id) => announced.has('sms:' + id), tell: (id) => announced.add('sms:' + id),
    finish(def, pay, quiet) { done.add(def.id); flags[def.id + '.day'] = ctx.clock.day; if (quiet) return; ctx.emit('mission:completed', { id: def.id, reward: { money: pay } }); comms.notify(`${def.title} — הושלמה${pay ? ' · ₪' + nfmt.format(pay) : ''}`, { kind: 'ok', urgent: true, ms: 3500 }); refreshAvailability(); if (!ctx.test) api('core').save('auto'); } });
  for (const d of rooms9.defs) defs.set(d.id, normalizeDef(d));
  // השלב הבא שהתנאי שלו מתקיים (if — הסתעפות לפי מה שנבחר)
  // הסיפור לא נתקע על שלב אחד: אחרי הכישלון השני של זמן או נזק יש יותר זמן (25%) והמטען סובל יותר מכות (50%), ואחרי השלישי עוד פעם אחת — ולא יותר, כדי שיישאר מתח
  const stepFails = new Map(); // שלב → כמה פעמים נכשלו בו
  function eased(def, s) {
    const n = Math.min(2, ((s && stepFails.get(s.id)) || 0) - 1);
    if (n < 1) return s;
    const o = { ...s };
    if (Number.isFinite(s.time)) o.time = Math.round(s.time * (1 + 0.25 * n));
    if (Number.isFinite(s.timeLimit)) o.timeLimit = Math.round(s.timeLimit * (1 + 0.25 * n));
    if (Number.isFinite(s.timeTarget)) o.timeTarget = Math.round(s.timeTarget * (1 + 0.25 * n)); // המסלול של m08 על זמן
    if (Number.isFinite(s.maxDamage)) { o.maxDamage = s.maxDamage * (1 + 0.5 * n); }
    return o;
  }
  function stepFrom(def, i) { while (i < def.steps.length && !condOk(def.steps[i].if)) i++; return i; }

  // ---------- "הצוות מדבר" (crew_chatter.js): ריבי, שמואל ושוקי בין המשימות ----------
  // בבדיקות (?test) — כבוי, חוץ מ-?crew (‏?crewgap=שניות — מרווח קצר; ‏?crewvoice — כל שורה כאילו הוקלטה: "קול משחק").
  // שגיאה כאן מכבה רק את הפטפוט (crew = null), לא את המשימות.
  let crew = null, crewRng = null;
  const voiceIdx = (acts.voiceIndex && typeof acts.voiceIndex === 'object') ? acts.voiceIndex : {};
  const voiceOn = () => (ctx.settings.get('volumeVoice') ?? 1) > 0.02 && (ctx.settings.get('volumeMaster') ?? 1) > 0.02;
  function crewQuiet() {
    if (M) return 'mission';
    if (retry) return 'retry';
    if (comms.busy()) return 'talk';
    if (npcConv || scenes.active()) return 'npc';
    const mode = api('core').mode();
    if (mode && mode !== 'play') return 'mode';
    if (api('ui').isOpen()) return 'ui';
    if ((api('police').wanted() || 0) > 0) return 'police';
    const N = npcApi();
    if (N && N.conversing && N.conversing()) return 'npc';
    if (api('audio').speaking()) return 'voice';
    return '';
  }
  function crewSafe(fn) {
    if (!crew) return;
    try { fn(); } catch (err) { ctx.warn('"הצוות מדבר" נכבה:', err && err.message); crew = null; comms.cancel('crew'); }
  }
  if (acts.crew) {
    try {
      crew = createCrew({
        api, isDone: (id) => done.has(id), rng: () => crewRng || (crewRng = ctx.rng('crew')), pos: () => pos || readPos(),
        quiet: crewQuiet, play: (g) => comms.play(g, { owner: 'crew' }), cancel: () => comms.cancel('crew'), commsBusy: () => comms.busy(),
        emit: (type, e) => ctx.emit(type, e), setting: (k) => ctx.settings.get(k),
        enabled: !ctx.test || ctx.params.has('crew'), gap: Number(ctx.params.get('crewgap')) || 0,
        recorded: (key) => ctx.params.has('crewvoice') || (!!voiceIdx[key] && ctx.status('audio') === 'ok' && api('audio').ctxState() === 'running' && voiceOn()),
        open: () => ({ raceOpen: offers.some((o) => o.kind === 'race'), jobsOpen: offers.some((o) => o.kind === 'job') }),
        phase: () => ctx.clock.phase, tod: () => ctx.clock.tod,
      }, acts.crew);
    } catch (err) { ctx.warn('"הצוות מדבר" לא עלה:', err && err.message); crew = null; }
  }

  // ---------- זמינות ----------
  function defOf(id) {
    if (defs.has(id)) return defs.get(id);
    if (id.startsWith('race:')) return side.raceDef(id.slice(5));
    if (id.startsWith('photo:')) return side.photoDef(id.slice(6));
    return null;
  }
  function passed(id) {
    for (let k = order.indexOf(id) + 1; k < order.length; k++) if (done.has(order[k]) && !defs.get(order[k]).seq) return true;
    return false;
  }
  // שלב המוסך של משימת חובה נפתח מתוך הסיפור (growth.grant) — בלי לחסום על כסף, דרגה או עבודות
  function grantFor(d) {
    const n = d.start.growth || 0;
    // משימה שמביאה את השלב בעצמה (שלב grow, מכונה 60) — לא מקדימים אותה
    if (!d.seq || !n || growthStage() >= n || d.steps.some((x) => x.type === 'grow')) return;
    try { const G = ctx.status('growth') ? ctx.api('growth') : null; if (G && typeof G.grant === 'function') G.grant(n); } catch (err) { ctx.warn('growth.grant:', err && err.message); }
  }
  // פרק 9 (start.group): עד שלוש משימות של הקבוצה פתוחות יחד, והשחקן בוחר (missions/map9.js → pickStory). מי שהתחילו והופסקה — ראשונה
  const GROUP_OPEN = 3;
  function groupOpen(g) {
    const l = order.filter((id) => { const d = defs.get(id); return d.start.group === g && !done.has(id) && (d.start.after || []).every((a) => done.has(a)); });
    return l.sort((a, b) => (resume[b] != null) - (resume[a] != null)).slice(0, GROUP_OPEN);
  }
  function pickStory(id) {
    const d = defs.get(id); if (!d || !d.start.group || !groupOpen(d.start.group).includes(id)) return false;
    if (flags[d.start.group + '_pick'] !== id) { setFlag(d.start.group + '_pick', id); if (!M) refreshAvailability(); }
    return true;
  }
  function nextStory() {
    for (const id of order) {
      if (done.has(id)) continue;
      const d = defs.get(id);
      if (d.start.group) { const l = groupOpen(d.start.group), p = flags[d.start.group + '_pick']; if (!l.length) continue; return l.includes(p) ? p : l[0]; }
      // שמירה ישנה: מי שכבר עבר את הנקודה (משימת סיפור מאוחרת יותר הושלמה) לא נחסם — המוסך והבית מוצעים לו בצד
      if (d.seq && passed(id)) continue;
      return (d.start.after || []).every((a) => done.has(a)) ? id : null;
    }
    return null;
  }
  let seqDefs = [], seqN = -1;
  function refreshAvailability() {
    const prevIds = new Set([...storyAvail, ...offers].map((x) => x.id));
    storyAvail = [];
    const sid = nextStory();
    if (sid && (!M || M.id !== sid)) {
      const d = defs.get(sid);
      if (readyAt[sid] == null) readyAt[sid] = t;
      const money = api('economy').money() || 0;
      const waited = t - readyAt[sid] >= (flowOn ? bridgeDelay(d) : d.start.delay || 0) || resume[sid] != null;
      if (d.start.requireMoney && money < d.start.requireMoney) {
        if (!announced.has(sid + ':money')) { announced.add(sid + ':money'); comms.notify(`המשימה הבאה ("${d.title}") — צריך ₪${nfmt.format(d.start.requireMoney)}`, { ms: 4500 }); }
      } else if (waited) {
        grantFor(d); // האירוע growth:stage קורא לכאן שוב — לא מכניסים את אותה משימה פעמיים
        storyAvail = storyAvail.filter((x) => x.id !== sid);
        // CH1-08: המשך משימה שנשמרה באמצע — G מכל מקום (לא לנסוע חזרה לנקודת ההתחלה)
        storyAvail.push({ id: sid, at: d.start.at && resume[sid] == null ? place(d.start.at, 'road') : null, def: d, kind: 'story', resume: resume[sid] != null });
        // שאר הציורים הפתוחים: מסומנים במפה, ומתחילים גם מהם
        if (d.start.group) for (const id of groupOpen(d.start.group)) if (id !== sid) { const q = defs.get(id); if (q.start.at) storyAvail.push({ id, at: place(q.start.at, 'road'), def: q, kind: 'story', extra: true, resume: resume[id] != null }); }
      }
    }
    offers = []; // לפני הספירה — אחרת ההצעות של הפעם הקודמת ממלאות את המכסה
    // משימות נוספות שנרשמו (register) ומשימות צמיחת המוסך — זמינות כשהתנאים מתקיימים
    // המוסך והבית קודם: משימות צד שנרשמו (המבצר…) לא דוחקות אותם מהמכסה
    if (seqN !== defs.size) { seqN = defs.size; seqDefs = [...defs.values()].filter((d) => d.kind !== 'story' && d.kind !== 'side').sort((a, b) => !!b.seq - !!a.seq); } // נבנה מחדש רק כשנרשמה משימה
    for (const d of seqDefs) {
      if (d.kind === 'story' || d.kind === 'side' || done.has(d.id) || d.id === sid || (M && M.id === d.id)) continue;
      if (d.seq && !passed(d.id) && !(d.start.growth && growthStage() >= d.start.growth)) continue; // עוד יגיע ברצף
      if (!(d.start.after || []).every((a) => done.has(a))) continue;
      if (d.start.growth && growthStage() < d.start.growth) continue;
      if (storyAvail.length + offers.length >= 1 + SIDE_LIMIT) break;
      storyAvail.push({ id: d.id, at: d.start.at ? place(d.start.at, 'road') : null, def: d, kind: d.kind });
    }
    if (M) storyAvail = [];
    if (!M) {
      // שמירה ישנה: המוסך והבית מוצעים לצד הסיפור — הם באים על חשבון הצעות הצד, לא בנוסף אליהן
      // סיפורי הצד בנוסף לעבודות ולא על חשבונן (עד שניים: מה שהתחילו, ואז הקרובים) — כשהם תפסו מקום של עבודה, הגרר נעלם מהמפה ו-G לידו לא עשה כלום
      const tales = sides.offers();
      for (const o of side.offers(Math.max(1, 1 + SIDE_LIMIT - Math.max(1, storyAvail.length)))) {
        if (M && M.id === o.id) continue;
        const def = o.def();
        if (!def) continue;
        offers.push({ id: o.id, kind: o.kind, def, at: place(def.start.at, 'road') });
      }
      for (const o of tales) offers.push({ id: o.id, kind: 'side', def: o.def(), at: place(o.at, 'road'), resume: o.resume });
      part('חדרי בריחה', () => offers.push(...rooms9.offers()));
    }
    // הודעה אחת לכל משימה חדשה — לא יותר
    for (const a of [...storyAvail, ...offers]) {
      if (prevIds.has(a.id)) continue;
      ctx.emit('mission:available', { id: a.id, poi: typeof a.def.start.at === 'string' ? a.def.start.at : null });
      if (a.def.escape) continue; // ההזמנה שלו מגיעה בטלפון, כשעוברים ליד
      if (a.kind === 'story' && !announced.has(a.id)) {
        announced.add(a.id);
        crewSafe(() => crew.hush(15));
        const where = a.def.start.at ? placeName(a.def.start.at) : '';
        const br = bridgeOf(a.def).kind;
        if (flowOn && (br !== 'wait' || !where)) continue; // הטלפון מצלצל בעצמו / המשימה מתחילה לבד — בלי הודעה כתובה לפני
        if (flowOn) { api('ui').phoneMessage(a.def.giver || 'rivi', NO_NPC.has(a.def.giver) ? `"${a.def.title}" — סימנתי לך את המקום במפה: ${where}.` : `אני מחכה לך ${heb('ב', where)}. סימנתי לך במפה.`, { app: 'messages', mission: a.id, name: comms.charName(a.def.giver) }); continue; }
        api('ui').phoneMessage(a.def.giver || 'rivi', where ? `"${a.def.title}" — מחכה לך ${heb('ב', where)}. לחץ G כשתגיע.` : `"${a.def.title}" — לחץ G כדי לענות.`, { app: 'messages', mission: a.id, name: comms.charName(a.def.giver) });
      } else if (a.kind === 'side' && announced.has('offer:side') && !announced.has('offer:' + a.id)) { // כל סיפור נוסף — הודעה משלו, פעם אחת
        announced.add('offer:' + a.id);
        if (!a.resume) comms.notify(`"${a.def.title}" — מישהו מחכה לך, מסומן במפה`, { ms: 3500 });
      } else if (a.kind !== 'story' && !announced.has('offer:' + a.kind)) {
        announced.add('offer:' + a.kind); if (a.kind === 'side') announced.add('offer:' + a.id);
        crewSafe(() => crew.hush(10));
        comms.notify(a.kind === 'side' ? 'מישהו בעיר צריך אותך — הסיפורים מסומנים במפה' : a.kind === 'race' ? 'מירוצים של שוקי — מסומנים במפה' : a.kind === 'photo' ? 'מרדכי מבקש צילומים — "קול טורבו"' : 'עבודות חדשות בטלפון — "צוות טורבו"', { ms: 3500 });
      }
    }
    syncStartMarkers();
    syncStoryNext();
  }

  // "הבא בסיפור" (בקשת הבעלים, 04.12 — "אי אפשר להתקדם בסיפור"): כשאין משימה פעילה, השורה למעלה אומרת תמיד מה המשימה
  // הבאה ואיך מתחילים אותה. במיוחד משימה בלי מקום (שיחה — m12 אחרי m11): בלי זה הסימן היחיד היה הודעה אחת בטלפון,
  // והסמנים במפה הראו רק עבודות, מירוצים ודפי יומן. הדפים — צד; הסיפור לא תלוי בהם.
  function storyNext() {
    const sid = nextStory();
    if (!sid || (M && M.id === sid)) return null;
    const d = defs.get(sid);
    const a = storyAvail.find((x) => x.id === sid);
    const out = { id: sid, title: d.title, chapter: d.chapter || 0, giver: d.giver || null, giverName: comms.charName(d.giver || 'rivi') };
    if (a) {
      out.state = 'ready';
      out.call = !a.at;
      if (a.at) { out.x = a.at.x; out.z = a.at.z; out.place = placeName(d.start.at); }
    } else if (d.start.requireMoney && (api('economy').money() || 0) < d.start.requireMoney) { out.state = 'money'; out.need = d.start.requireMoney; }
    else { out.state = 'soon'; out.inSec = Math.max(1, Math.ceil((flowOn ? bridgeDelay(d) : d.start.delay || 0) - (t - (readyAt[sid] ?? t)))); }
    if (d.start.time) out.time = d.start.time;
    return out;
  }
  const CALLS_F = new Set(['rivi', 'chani', 'esti', 'malki']);
  function storyNextText(n) {
    if (!n) return '';
    // המשימה הבאה פותחת פרק: אומרים איזה פרק מחכה ומי יתקשר, ולא רק "קרוב אליך: עבודה"
    const ch = story.chapters.find((c) => (c.missions || [])[0] === n.id && !resume[n.id]), q = ch ? `פרק ${ch.num} · ${ch.name}` : `"${n.title}"`;
    const soon = () => { const b = bridgeOf(defs.get(n.id)) || {}, id = b.char || n.giver; return ch && b.kind === 'call' && id ? `${q} — ${comms.charName(id)} ${CALLS_F.has(id) ? 'תתקשר' : 'יתקשר'} עוד מעט` : ''; };
    if (flowOn) {
      const fs = flow.state();
      if (n.state === 'ready' && n.call && fs && fs.id === n.id && !resume[n.id]) {
        const who = fs.char ? comms.charName(fs.char) : n.giverName; // מי שבאמת מתקשר (m20: יעקב, לא נחום)
        if (fs.phase === 'ring') return `${who} על הקו · G לענות`;
        if (fs.phase === 'missed') return `${q} — שיחה שלא נענתה מ${who} · G לחזור`;
        if (fs.kind === 'call') return soon() || freeText();
      }
      if (n.state === 'soon' || (n.state === 'ready' && n.call && !resume[n.id] && !(fs && fs.id === n.id))) return soon() || freeText(); // הרגע שבין "נפתחה" לצלצול: קודם הבהב כאן "על הקו · לחץ G" לשנייה, ונעלם
      if (n.state === 'ready' && !n.call) return `${q} — ${heb('ל', n.place || 'הסמן במפה')} (מסומן במפה)`;
    }
    if (n.state === 'ready') return n.call ? `${q} — ${n.giverName} על הקו · לחץ G לענות` : `${q} — סע ${heb('ל', n.place || 'הסמן במפה')} (מסומן במפה) · G כשתגיע`;
    if (n.state === 'money') return `${q} — צריך ₪${nfmt.format(n.need)} · עבודות בטלפון (P)`;
    return `${q} — ${n.giverName} ${n.giver === 'rivi' ? 'תתקשר' : 'יתקשר'} בעוד ${n.inSec > 60 ? Math.ceil(n.inSec / 60) + " דק'" : Math.ceil(n.inSec / 10) * 10 + " שנ'"}`;
  }
  // בין משימות תמיד יש משהו לעשות, ובלי לחץ: העבודה / המירוץ הקרובים
  function freeText() {
    const p = readPos();
    let best = null, bd = 1500 * 1500;
    for (const o of offers) { if (!o.at) continue; const d = (o.at.x - p.x) ** 2 + (o.at.z - p.z) ** 2; if (d < bd) { bd = d; best = o; } }
    // המרחק מעוגל ל-100 מ' — השורה לא מתחלפת בכל שנייה
    return best ? `קרוב אליך: ${best.def.title} · ${Math.max(100, Math.round(Math.sqrt(bd) / 100) * 100)} מ'` : 'העיר פתוחה · עבודות בטלפון (P)';
  }
  let storyNextShown = null;
  // הכותרת הקטנה אומרת מה זה: עבודה קרובה היא לא "הבא בסיפור"; ואחרי סוף הסיפור השורה נשארת — כדי שהשחקן ידע מה לעשות
  const storyHead = (n, txt) => (!n ? 'העיר ממשיכה' : txt === freeText() ? 'בינתיים' : 'הבא בסיפור');
  function syncStoryNext() {
    const n = storyNext(), txt = M || retry ? '' : n ? storyNextText(n) : done.has(mainLast) ? freeText() : '';
    if (txt === storyNextShown) return;
    storyNextShown = txt;
    const U = api('ui');
    if (U && typeof U.storyNext === 'function') U.storyNext(txt || null, txt ? storyHead(n, txt) : null);
  }

  function syncStartMarkers() {
    const want = new Map();
    for (const a of [...storyAvail, ...offers]) {
      if (!a.at) continue;
      const color = a.kind === 'story' ? chapterColor(a.def.chapter) : a.kind === 'race' ? '#f2a33a' : a.kind === 'photo' ? '#f4f4f0' : a.kind === 'side' ? '#c58af0' : '#3ccf8e';
      want.set('m:' + a.id, { x: a.at.x, z: a.at.z, kind: a.kind === 'story' || a.kind === 'side' ? 'mission' : a.kind, label: a.def.title, color: a.color || color, ...(a.icon ? { icon: a.icon } : null) });
    }
    for (const id of markerIds) if (!want.has(id)) api('ui').removeMarker(id);
    for (const [id, mk] of want) api('ui').setMarker(id, mk);
    markerIds = new Set(want.keys());
  }
  const chapterColor = (n) => { const c = story.chapters.find((x) => x.num === n); return c ? c.color : '#2f7fe0'; };

  // ---------- התחלה ----------
  function start(id, opts = {}) {
    if (rooms9.isMine(id)) return !M && !cutting && rooms9.start(id);
    let def = opts.def || defOf(id);
    if (!def) {
      const o = offers.find((x) => x.id === id);
      def = o ? o.def : null;
    }
    if (!def) return false;
    if (M) {
      if (!opts.force) return false;
      abort(true);
    }
    // מעבר בין פרקים (bridge.cut: {at, time}): החשכה קצרה, מקום ושעה חדשים, והפתיח. רק ממשימה למשימה, לא בחידוש
    const cutTo = flowOn && !opts.cut && !opts.pose && !opts.from && resume[def.id] == null && def.start.bridge && def.start.bridge.cut;
    if (cutTo) {
      if (cutting) return false;
      if (!opts.force && !storyAvail.some((a) => a.id === id)) return false;
      cutting = { t: 0, id, opts: { ...opts, cut: true }, to: cutTo, day: def.start.nextDay };
      comms.cancel('crew');
      api('ui').fade(true, 450);
      return true;
    }
    if (!opts.force) {
      const ok = storyAvail.some((a) => a.id === id) || offers.some((a) => a.id === id) || (retry && retry.id === id);
      if (!ok) return false;
    }
    stats.max = 0;
    comms.cancel('crew');
    if (retry && retry.id !== id) dropRetry();
    autoRepair(def);
    tutorialPolice(def);
    promptNear = null; // ההנחיה "לחץ G" מתחלפת במטרת המשימה
    // שלב שלא קיים (שמירה פגומה, או משימה שהשתנתה בין גרסאות) — מההתחלה
    // עבודה חדשה — תמיד מההתחלה, לא מאמצע המשמרת הקודמת
    const want = opts.from ?? (defs.has(def.id) ? resume[def.id] ?? 0 : 0);
    const from = stepFrom(def, def.steps[want] ? want : 0) % def.steps.length;
    const resumed = !opts.pose && (opts.from != null || resume[def.id] != null); // המשך אחרי טעינה (guard.js) או משימה שהופסקה
    delete resume[def.id];
    retry = null;
    M = { id: def.id, def, index: -1, step: null, st: null, t: 0, stepT: 0, vehicles: {}, npcs: [], touched: new Set(), ckpt: null, obj: '', tkey: '', dirty: true, introWait: false, answered: flow.ringing() };
    clearMissionParking(def);
    // r7: "נסה שוב" מהשלב הראשון — אותו בוקר, לא עוד יממה (m27: כל ניסיון דילג יום שלם והשמיים רצו מול העיניים)
    if (def.start.time && opts.pose) { if (from === 0 && !isPhase(def.start.time) && TOD[def.start.time]) { lapse = null; api('core').setTime(TOD[def.start.time], ctx.clock.day); } }
    else if (def.start.time && !opts.cut) setTimeOfDay(def.start.time, def.start.nextDay && from === 0);
    if (def.start.weather) weather(def.start.weather, def.start.weatherSec);
    if (def.kind === 'story' && def.chapter && def.chapter !== chapter) {
      chapter = def.chapter;
      const ch = story.chapters.find((c) => c.num === chapter);
      ctx.emit('story:chapter', { chapter, title: ch ? ch.name : '', first: !ch || (ch.missions || [])[0] === def.id });
    }
    ctx.emit('mission:started', { id: def.id, title: def.title, chapter: def.chapter || 0, kind: def.kind, retry: !!opts.pose, resumed });
    prefetchCast(def);
    if (def.kind === 'job' || def.kind === 'race' || def.kind === 'photo') ctx.emit('job:started', { job: def.job || def.kind, id: def.id });
    // "נסה שוב" (r2-unstuck): קודם מזיזים את השחקן לתחילת השלב, ורק אז נכנסים לשלב — נקודת הביקורת החדשה נרשמת שם
    // (ולא במקום שבו נכשלו), והרכב של השלב מוצב לידו
    if (opts.pose) { teleportTo(opts.pose); M.retryPose = { x: opts.pose.x, z: opts.pose.z }; }
    // נקודת ההתחלה של המשימה — גיבוי לנקודת הביקורת כשנכשלים עוד בפתיח (לפני שנכנסו לשלב הראשון)
    { const sp = readPos(); M.startPose = { x: sp.x, z: sp.z, heading: sp.heading }; }
    api('ui').removeMarker('m:' + def.id);
    // הפתיח: חוסם רק אם השלב הראשון הוא שיחה
    const first = def.steps[from];
    if (def.intro && from === 0 && !opts.pose && !guard.resuming(def.id)) { // "נסה שוב" (pose) והמשך אחרי טעינה — בלי לשמוע שוב את כל הפתיח
      // CH1-11: פתיח פנים אל פנים לא עולה על שיחה של המשימה הקודמת ("הגענו…") — מחכים שהתור יתרוקן (עד 12 שנ')
      if (def.intro.kind === 'scene' && comms.busy()) {
        const m = M, blocking = first && (first.type === 'talk' || def.kind === 'race');
        M.introWait = true;
        M.afterQueue = () => {
          if (M !== m || !m.introWait) return;
          if (blocking) { const go = () => { if (M === m) { m.introWait = false; enterStep(from); } }; if (!npcConverse(m, def.intro, go)) say(m, def.intro, go); return; }
          m.introWait = false;
          if (!npcConverse(m, def.intro, null)) say(m, def.intro);
          enterStep(from);
        };
        refreshAvailability();
        return true;
      }
      // מירוץ: קודם שוקי מסיים לדבר, ורק אז הזינוק. קודם הספירה והזינוק קרו מאחורי הסצנה, והשחקן עוד הסתכל על שוקי
      if (first && (first.type === 'talk' || def.kind === 'race')) {
        M.introWait = true;
        const m = M;
        const go = () => { if (M === m) { m.introWait = false; enterStep(from); } };
        if (!npcConverse(M, def.intro, go)) say(M, def.intro, go);
        refreshAvailability();
        return true;
      }
      if (!npcConverse(M, def.intro, null)) say(M, def.intro);
    }
    enterStep(from);
    refreshAvailability();
    return true;
  }

  // לפני מעבר למקום אחר: יוצאים מכל מבנה שהשחקן בתוכו (h3 נגמרת במרפסת הבית — ו-m30 התחילה ברכב, עם המצלמה עוד בבית)
  function leaveInside() {
    const out = (I) => { if (I && typeof I.exit === 'function' && ((I.inside && I.inside()) || (I.state && I.state() !== 'out'))) I.exit(); };
    try { out(api('home')); } catch { /* */ }
    try { const G = api('growth'); if (G.interior) out(G.interior()); } catch { /* */ }
    for (const k of ['rooms', 'mall', 'terminal', 'skytower', 'inside']) { try { const C = api('city'); if (C[k]) out(C[k]()); } catch { /* */ } }
  }
  // יורדים מהרכב לפני מעבר. מסירה בלב ים אי אפשר לרדת (m34 נגמרת שם): מאחורי ההחשכה היא נקשרת במזח, ויורדים שם
  function getOut(P) {
    if (!readPos().vid || P.exit(true)) return;
    const v = vehicle(readPos().vid); if (!v || !isBoatType(v.type)) return;
    const W = api('world'), p = readPos(), d = dockPose((W.data() || {}).areas, p, env().isWater, W.heightAt, 2500);
    if (d) { api('vehicles').teleport(v.id, d); P.exit(true); }
  }
  // בתוך חדר (בית חולים, קניון, הבית): סמן של עבודה שברחוב לא נענה ל-G מבפנים
  function indoors() {
    const on = (I) => !!(I && I.inside && I.inside());
    try { if (on(api('home'))) return true; } catch { /* */ }
    for (const k of ['rooms', 'mall', 'skytower', 'inside']) { try { const C = api('city'); if (C[k] && on(C[k]())) return true; } catch { /* */ } }
    return false;
  }
  const outOffers = () => (indoors() ? offers.filter((o) => o.kind === 'side') : offers);
  // r8: אחרי מעבר לבוקר יוסף עמד עם הגב לקיר של המוסך, והמצלמה נדחקה אל העורף שלו (m05, m08, g2). בוחרים כיוון שיש בו מקום למצלמה מאחוריו
  function openHeading(x, z, h) {
    const y = (api('world').heightAt(x, z) || 0) + 1.7; let best = h, far = 0;
    for (const a of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
      let d = 6;
      try { const r = api('city').raycast({ x, y, z }, { x: -Math.sin(h + a), y: 0, z: Math.cos(h + a) }, 6); if (r && Number.isFinite(r.distance)) d = r.distance; } catch { return h; }
      if (d >= 5) return h + a;
      if (d > far) { far = d; best = h + a; }
    }
    return best;
  }
  let cutting = null; // {t, id, opts, to, phase}
  function cutTick(dt) {
    const c = cutting;
    if (!c) return;
    c.t += dt;
    if (c.t < 0.55) return;
    cutting = null;
    lapse = null;
    const T = TOD[c.to.time];
    if (T) { const now = ctx.clock.tod; api('core').setTime(T, ctx.clock.day + ((c.day && now >= 5) || T <= now ? 1 : 0)); }
    const q = c.to.at ? place(c.to.at, c.to.foot ? 'foot' : 'road') : null;
    let mine = null;
    if (q) {
      leaveInside();
      const P = api('player');
      if (c.to.car) {
        // מתחילים כבר ברכב: זה שנהג בו אחרון (לא סירה), ואם אין — רכב שמחכה שם
        const pose = safePose({ x: q.x, z: q.z, heading: q.heading || 0 });
        let v = vehicle(readPos().vid) || vehicle(lastCar);
        // vtype — רכב מסוים (m28: טנדר לגלגל הכבד, לא מכונית המירוץ של אתמול)
        const vt = c.to.vtype;
        if (!usableCar(v) || (vt && v.type !== vt)) v = vehicle(spawnVehicle('_wait', pose, { driver: 'none', ...(vt ? { type: vt } : null) }));
        if (v) { api('vehicles').teleport(v.id, pose); if (readPos().vid !== v.id) { getOut(P); P.enter(v.id, true); } }
        else P.teleport(q.x, q.z, q.heading || 0);
      } else {
        const last = readPos().vid || lastCar;
        if (readPos().vid && c.to.foot !== false) getOut(P);
        P.teleport(q.x, q.z, openHeading(q.x, q.z, q.heading || 0));
        if (!c.to.foot) mine = { last, q };
      }
      readPos();
    }
    start(c.id, c.opts);
    if (mine) bringCar(mine.last, mine.q, defOf(c.id));
    api('ui').fade(false, 700);
  }

  // מעבר שמסתיים ברגל רחוק מהרכב: הרכב של השחקן בא איתו וחונה ליד (m09: יוסף עמד מול המוסך, והרכב נשאר 2.3 ק"מ משם, במסלול
  // המירוצים). הרכב האחרון שנהג בו; אם איננו (רכב של משימה שנמחק, נהרס, סירה) — רכב שמחכה. לא על מקום ששלב במשימה צריך.
  const parkBy = (at) => shoulder(toRoad(at, null, env()) || { ...at, heading: 0 }, 0.5);
  // מקום חניה פנוי לאורך הכביש שליד q, 7 מ' לפחות מכל מה שב-busy
  function freePark(q, busy) {
    const base = toRoad({ x: q.x, z: q.z }, null, env()) || q, h = base.heading || 0;
    for (const d of [-10, 10, -14, 14, -18, 18, -23, 23, -28, 28, -36, 36]) {
      const c = parkBy({ x: base.x + Math.sin(h) * d, z: base.z - Math.cos(h) * d });
      if (Math.hypot(c.x - q.x, c.z - q.z) < 8 || busy.some((b) => b && Math.hypot(b.x - c.x, b.z - c.z) < 7)) continue;
      return c;
    }
    return parkBy({ x: base.x - Math.sin(h) * 14, z: base.z + Math.cos(h) * 14 });
  }
  // רכב של משימה עומד להופיע בדיוק ב-at: רכב ריק שכבר עומד שם (של השחקן, משמירה) זז לחניה פנויה — לא שני רכבים זה בתוך זה.
  // רכב שהשחקן או נוסע יושבים בו לא זז אף פעם; ורכב שהשחקן רואה מקרוב זז רק מאחורי החשכה קצרה
  const SEEN_R = 70;
  function occupied(u) {
    if ((u.driver && u.driver !== 'none') || u.id === readPos().vid) return true;
    const N = npcApi();
    if (N && N.riding) for (const id of N.list()) { const r = N.riding(id); if (r && r.vid === u.id) return true; }
    return false;
  }
  function seen(u) {
    const p = readPos();
    if (cutting || (api('ui').faded && api('ui').faded()) || Math.hypot(u.x - p.x, u.z - p.z) > SEEN_R) return false;
    const cam = api('render').camera && api('render').camera();
    if (!cam) return false;
    const e = cam.matrixWorld.elements, dx = u.x - e[12], dz = u.z - e[14], d = Math.hypot(dx, dz) || 1, l = Math.hypot(e[8], e[10]) || 1;
    return d < 6 || (-dx * e[8] - dz * e[10]) / d / l > 0.45;
  }
  function makeRoom(at, keep) {
    const V = api('vehicles'), own = new Set(M ? Object.values(M.vehicles) : []);
    let dark = false;
    for (const u of V.list()) {
      if (u.id === keep || own.has(u.id) || Math.hypot(u.x - at.x, u.z - at.z) > 6 || occupied(u)) continue;
      if (!dark && seen(u)) { dark = true; api('ui').fade(true, 0); }
      const pose = freePark(at, V.list().filter((b) => b.id !== u.id).concat([at, readPos()]));
      V.teleport(u.id, pose); clearParking([pose], 5);
    }
    if (dark) undark = 0.35; // נפתח בצעד מאוחר יותר (darkTick): החשכה ופתיחה באותו צעד לא מצוירות בכלל
  }
  let undark = 0;
  function darkTick(dt) { if (undark > 0 && (undark -= dt) <= 0) { undark = 0; if (!cutting) api('ui').fade(false, 420); } }
  function bringCar(vid, q, def) {
    let v = vehicle(vid);
    const busy = []; // לאורך הכביש שמול המקום (הכיוון של המקום עצמו — אל הרחוב)
    for (const s of (def && def.steps) || []) for (const k of ['at', 'poi', 'dropoff']) if (s[k]) { try { busy.push(place(s[k], 'foot')); } catch { /* מקום של קובץ פרק */ } }
    // כבר חונה כאן — נשאר, חוץ ממי שעומד על מקום ששלב צריך (m06: הקופה המכוסה הופיעה בתוך הרכב של השחקן, ודלת הנהג נחסמה)
    if (usableCar(v) && Math.hypot(v.x - q.x, v.z - q.z) < 60 && !busy.some((b) => b && Math.hypot(b.x - v.x, b.z - v.z) < 7)) return;
    for (const u of api('vehicles').list()) if (u.id !== vid) busy.push(u);
    const pose = freePark(q, busy);
    if (usableCar(v)) api('vehicles').teleport(vid, pose);
    else { v = vehicle(spawnVehicle('_wait', pose, { driver: 'none', type: 'pickup_old' })); if (!v) return; }
    clearParking([pose], 5);
    lastCar = v.id;
  }

  function teleportTo(pose) {
    api('ui').fade(true, 250);
    api('player').teleport(pose.x, pose.z, pose.heading || 0);
    api('ui').fade(false, 500);
  }

  // שעון לפי הדרך: timePer {mps, spare, min, max} — שניות לנהג איטי (mps מ/ש) מהמקום שבו יוסף עכשיו, ועוד spare. בלי מסלול — timeLimit הרגיל
  function timed(s) {
    const t = s && s.timePer; if (!t) return s;
    try {
      const p = readPos(), q = place(s.poi || s.at, 'road'), r = env().net.route({ x: p.x, z: p.z }, { x: q.x, z: q.z }); if (!r || r.length < 2) return s;
      const X = (c) => (Array.isArray(c) ? c : [c.x, c.z]); let L = 0; for (let k = 1; k < r.length; k++) { const a = X(r[k - 1]), b = X(r[k]); L += Math.hypot(b[0] - a[0], b[1] - a[1]); }
      return { ...s, timeLimit: Math.min(t.max, Math.max(t.min, Math.ceil((L / t.mps + t.spare) / 15) * 15)) };
    } catch { return s; }
  }
  function enterStep(i) {
    const s = eased(M.def, timed(M.def.steps[i])); // קודם השעון לפי הדרך, ואז ההקלה אחרי שני כישלונות
    M.index = i;
    M.step = s;
    M.exited = false;
    M.st = {};
    M.stepT = 0;
    const p = readPos();
    M.ckpt = { index: i, pose: { x: p.x, z: p.z, heading: p.heading } };
    const H = HANDLERS[s.type] || HANDLERS.drive_to;
    for (const [type, fn] of dynListeners.splice(0)) ctx.off(type, fn);
    if (H.events) for (const type of H.events(s)) {
      if (!type || BASE_EVENTS.includes(type)) continue;
      const fn = (e) => { if (M && M.step === s && H.event) { try { H.event(M, s, M.st, E, type, e); } catch (err) { stepCrash(err); } } };
      ctx.on(type, fn);
      dynListeners.push([type, fn]);
    }
    guard.before(); // נקודת ביניים: הרכבים חוזרים לפני שהשלב נבנה
    H.enter(M, s, M.st, E);
    if (M.def.roadblock && !M.roadblocked) { M.roadblocked = true; roadblock(M, M.def.roadblock); }
    const req = requirement(s);
    // CH1-10: שלב שדורש רכב — שורות הנסיעה מתחילות רק אחרי שנכנסים לרכב (tickMission)
    if (s.say && s.type !== 'wait_time' && !M.st.noSay) { if (req && (req.vehicle || req.role || req.boat) && gate()) M.st._pendSay = true; else say(M, s.say); }
    if (req && req.role) {
      // הרכב של השלב: ליד המקום של השלב הקודם (שם השחקן יהיה), או לידו עכשיו
      const vidR = ensureRole(M, req.role, M.retryPose || lastTarget(i) || null);
      // "נסה שוב": הרכב חזר למקום שבו נולד (m30: בכיכר), והשחקן לתחילת השלב, רחוק משם — הרכב בא אליו
      if (M.retryPose && vidR && readPos().vid !== vidR) {
        const v = vehicle(vidR), rp = M.retryPose;
        if (v && !isBoatType(v.type) && Math.hypot(v.x - rp.x, v.z - rp.z) > 60) { try { api('vehicles').teleport(vidR, safePose(spawnPose(req.role, rp))); } catch { /* נשאר במקומו, והסמן מוביל אליו */ } }
      }
      // "נסה שוב": יוסף ברגל → נכנס מיד לרכב הנכון שליד
      if (M.retryPose && vidR && !readPos().vid) { try { api('player').enter(vidR); } catch { /* */ } }
    } else if (s.type === 'drive_to' && s.onFoot && M.st.tg) {
      // הולכים ברגל אל רכב שנצטרך מיד אחר כך (הטנדר של זאב) — הרכב מחכה כבר ביעד
      for (let k = i + 1; k <= i + 2 && k < M.def.steps.length; k++) {
        const r2 = requirement(M.def.steps[k]);
        if (r2 && r2.role && !r2.boat) { ensureRole(M, r2.role, M.st.tg); break; }
        if (r2 && !r2.role) break;
      }
    }
    M.retryPose = null;
    M.dirty = true;
    { const m = M, st = M.st; guard.entered(); if (M !== m || M.st !== st) return; } // נקודת ביניים: השלב הפנימי
    emitStep();
  }

  // מחסום אמיתי בעולם (m23: "הגשר לאי סגור"): ניידות חונות לרוחב הכביש, עד סוף המשימה (נמחקות עם רכבי המשימה)
  function roadblock(m, rb) {
    const n = Math.max(1, Math.min(5, rb.count || 3)), h = rb.heading || 0, gap = rb.gap || 4.6;
    const rx = Math.cos(h), rz = Math.sin(h);
    for (let k = 0; k < n; k++) {
      const o = (k - (n - 1) / 2) * gap;
      spawnNpc(m, rb.car || 'police_block', { x: rb.x - rz * o, z: rb.z + rx * o, heading: h }, { driver: 'none' });
    }
  }

  function lastTarget(i) {
    for (let k = i - 1; k >= 0; k--) {
      const s = M.def.steps[k];
      const spec = s.dropoff || s.poi || s.at;
      if (spec) return place(spec, s.type === 'boat_to' ? 'water' : 'road');
    }
    return M.def.start.at ? place(M.def.start.at) : null;
  }

  // המטרה והסמן נשאלים גם מחוץ לצעד של המשימה (המסך, המפה, החילוץ). שגיאה כאן לא מפילה את כל המשימות: היא עוברת ל-stepCrash בצעד הבא
  let askErr = null;
  function asked(H, k, s) { if (!H[k]) return null; try { return H[k](M, s, M.st, E); } catch (err) { askErr = err; return null; } }

  function currentTarget() {
    if (!M || !M.step || M.introWait) return null;
    const s = M.step;
    const g = gate();
    // "צא מהרכב" — הסמן נשאר על היעד עצמו (קודם הוא נעלם יחד עם המסלול)
    if (g && (g.target || g.need !== 'foot')) return g.target;
    const H = HANDLERS[s.type] || HANDLERS.drive_to;
    const tg = asked(H, 'target', s);
    if (!tg) return null;
    const far = g ? null : farOnFoot(tg);
    if (far) return { x: far.x, z: far.z, radius: 4, label: 'הרכב שלך' };
    const out = { x: Math.round(tg.x * 10) / 10, z: Math.round(tg.z * 10) / 10, radius: tg.radius || 15 };
    if (tg.poi) out.poi = tg.poi;
    if (tg.label) out.label = tg.label;
    if (Number.isFinite(tg.heading) && (s.type === 'stunt' || tg.checkpoint)) out.heading = tg.heading;
    if (s.type === 'follow') { out.min = tg.min; out.max = tg.max; }
    return out;
  }
  const inGarage = () => { try { const I = api('growth').interior(); return !!(I && I.inside()); } catch { return false; } };
  function currentObjective() {
    if (!M || !M.step) return '';
    if (M.introWait) return M.def.title;
    if (inGarage() && currentTarget()) return 'צא מהמוסך דרך הפתח — היעד בחוץ'; // r5: בפנים המיקום קופא, והיעד נשאר "ישר לפניך"
    const g = gate();
    if (g) return g.objective;
    const s = M.step;
    const H = HANDLERS[s.type] || HANDLERS.drive_to;
    let o = H.objective ? asked(H, 'objective', s) ?? s.objective : s.objective;
    if (s.timeLimit && s.type !== 'deliver') o += ' · ' + fmtTime(s.timeLimit - M.stepT);
    if (o && !/^[FG] — /.test(o) && farOnFoot(asked(H, 'target', s))) return /^(צא מהרכב|לך|רוץ|גש|דבר)/.test(o) ? 'היכנס לרכב (E) וחזור למקום — הוא רחוק ברגל' : `היכנס לרכב (E) · ${o}`; // לא "היכנס לרכב · צא מהרכב"
    return o || M.def.title;
  }
  // ברגל, והיעד רחוק (יצאו מבניין, הרכב נהרס או נשאר מאחור): מסמנים את הרכב, ואם אין אחד קרוב — רכב מחכה בכביש.
  // קודם ראו "סע למגה־מוטורס" בלי שום רכב, 1–3 ק"מ מהיעד. זה רק כיוון: מי שהולך עד היעד ברגל מגיע וממשיך כרגיל
  const FAR = 300, FAR_AFTER = 5;
  let farS = null; // { m, on, since, at, vid }
  function farOnFoot(tg) {
    if (!M || !M.step || !tg || !Number.isFinite(tg.x) || !(M.def.kind === 'story' || M.def.kind === 'growth' || M.def.kind === 'home')) return null;
    const p = pos || readPos();
    if (!farS || farS.m !== M) farS = { m: M, since: null, at: -9, vid: null };
    const F = farS;
    if (t - F.at < 0.4 && F.at <= t) return F.vid ? vehicle(F.vid) : null;
    F.at = t;
    const r = requirement(M.step), d = Math.hypot(tg.x - p.x, tg.z - p.z);
    const ok = p.mode === 'foot' && !p.vid && Math.abs(p.kmh || 0) < 30 && d > (F.vid ? FAR - 60 : FAR) && !(r && (r.role || r.boat || r.vehicle)) && !npcConv && !director() && !cutting && !M.st.stgLock && !M.st.cine
      && !env().isWater(p.x, p.z) && !env().isWater(tg.x, tg.z) && !guard.indoors();
    if (!ok) { F.since = null; F.vid = null; return null; }
    if (F.since == null) F.since = t;
    if (t - F.since < FAR_AFTER) return null;
    const v = carForGate(p), was = F.vid;
    F.vid = v ? v.id : null;
    if (F.vid !== was) M.dirty = true;
    return v || null;
  }

  // נשארו בסירה מהמשימה הקודמת (m19, m20), והיעד ביבשה: קודם יורדים למזח
  const SEA = new Set(['m19', 'm20', 'm23', 'm24', 'm34', 'm40', 'm44']);
  function ashore(s, req) {
    const p = pos || readPos(), v = p.vid && vehicle(p.vid);
    if (!v || !isBoatType(v.type) || SEA.has(M.id) || /^grow$|_film$/.test(s.type) /* סרטון — רואים אותו מכל מקום */ || (M.def.kind !== 'story' && M.def.kind !== 'growth' && M.def.kind !== 'home')) return null;
    if (req && (req.boat || (req.role && ROLES[req.role] && ROLES[req.role].boat))) return null;
    const H = HANDLERS[s.type] || HANDLERS.drive_to;
    let q = null; try { q = H.target ? H.target(M, s, M.st, E) : null; } catch { /* */ }
    if (q && Number.isFinite(q.x) && (env().isWater(q.x, q.z) || Math.hypot(q.x - p.x, q.z - p.z) < 60)) return null;
    M.fromSea = true;
    const W = api('world'), d = dockPose((W.data() || {}).areas, p, env().isWater, W.heightAt, 1500), far = d && Math.hypot(d.x - p.x, d.z - p.z) > 22;
    return { need: 'ashore', objective: far ? 'הפלג אל המזח' : 'E — רד מהסירה', target: d ? { x: d.x, z: d.z, radius: 12, label: 'המזח' } : null };
  }
  // ירדו מהסירה בתחילת משימה ביבשה: הרכב של השחקן מחכה בכביש הקרוב
  function shoreTick(p) {
    if (!M || !M.fromSea || p.vid || p.mode !== 'foot' || env().isWater(p.x, p.z)) return;
    M.fromSea = false;
    const v = vehicle(lastCar);
    if (usableCar(v) && Math.hypot(v.x - p.x, v.z - p.z) < 120) return;
    bringCar(lastCar, toRoad({ x: p.x, z: p.z }, null, env()) || p, M.def);
    comms.notify('הרכב שלך מחכה בכביש, ליד המזח', { ms: 3500 });
  }

  // דרישת השלב לא מתקיימת → מטרה זמנית ("היכנס לגרר", "צא מהרכב")
  function gate() {
    const s = M.step;
    const req = requirement(s, M.st);
    const sh = ashore(s, req);
    if (sh) return sh;
    const p = pos || readPos();
    // נוסעים או מטען, והכלי בלי מקום בשבילם (אופניים, קטנוע, טרקטורון; שני נוסעים במשאית): קודם מחליפים רכב
    const n = req && req.role ? 0 : riders(s, M.st);
    if (n && p.vid && !(M.st.rd && M.st.rd.vid) && !roomFor(vehicle(p.vid), n)) {
      const v = carForGate(p, n);
      return { need: 'vehicle', vid: v ? v.id : null, objective: `${n === 'cargo' ? 'המטען לא נכנס כאן' : n > 1 ? 'אין כאן מקום לנוסעים' : 'אין כאן מקום לנוסע'} — היכנס למכונית (E)`, target: v ? { x: v.x, z: v.z, radius: 4, label: 'מכונית' } : null };
    }
    // עכשיו לא מבקשים "ברגל" (נוסעים לתחנה הבאה באיסוף) — המקום הקודם נשכח, אחרת בתחנה השנייה נשלחים חזרה לראשונה
    if (!req || !req.foot) M.st._footAt = null;
    if (!req) return null;
    if (req.foot) {
      if (p.mode === 'foot') { const f = M.st._footAt || (M.st._footAt = { x: 0, z: 0 }); f.x = p.x; f.z = p.z; return null; }
      if (!M.st._footAt) M.st._footAt = { x: p.x, z: p.z }; // כאן התבקש לרדת מהרכב
      // רחוק מהמקום (נסע משם, או נטען רחוק): קודם נוסעים אליו. קודם נאמר "צא מהרכב והמשך ברגל" גם 2 ק"מ משם
      let q = req.target || null;
      if (!q) { const H = HANDLERS[s.type] || HANDLERS.drive_to; try { q = H.target ? H.target(M, s, M.st, E) : null; } catch { q = null; } }
      if (q && Number.isFinite(q.x) && Math.hypot(q.x - p.x, q.z - p.z) > 90) return { need: '', far: true, objective: q.label ? `סע אל ${q.label}` : 'סע אל הסימון במפה', target: { x: q.x, z: q.z, radius: q.radius || 15, label: q.label } };
      // נסע משם באמצע, והשלב לא אומר לאן (הגרר של m04, המים של m22): חוזרים למקום שבו היה ברגל. קודם הסמן נסע יחד עם הרכב
      if (!q || !Number.isFinite(q.x)) { const b = M.st._footAt; if (b && Math.hypot(b.x - p.x, b.z - p.z) > 90) return { need: '', far: true, objective: 'חזור למקום שבו עצרת', target: { x: b.x, z: b.z, radius: 15, label: 'חזור לכאן' } }; }
      // גם למה יוצאים: "צא מהרכב (E) · והדק את השלט" — קודם נאמר רק "והמשך ברגל", והמשפט של השלב נעלם (r8-clear)
      const boat = isBoatType((vehicle(p.vid) || {}).type || ''), H = HANDLERS[s.type] || HANDLERS.drive_to;
      let o = ''; try { o = String((H.objective ? H.objective(M, s, M.st, E) : s.objective) || '').replace(/^[A-Z] — (החזק: )?/, '').split(' · ')[0].replace(/^סע (?=אל |ל|ה)/, 'לך '); } catch { /* */ }
      // בסירה, והמזח עוד לא בהישג יד (m23.s3: מגיעים עד 25 מ' מהנמל): E אומר "אי אפשר לצאת כאן", אז ההנחיה אומרת לאן
      if (boat && api('player').canLand && !api('player').canLand()) {
        const W = api('world'), d = dockPose((W.data() || {}).areas, p, env().isWater, W.heightAt, 200);
        return { need: 'foot', objective: 'התקרב למזח, ואז E — רד מהסירה', target: d ? { x: d.x, z: d.z, radius: 6, label: 'המזח' } : req.target || null };
      }
      if (boat && /^רד מהסירה/.test(o)) return { need: 'foot', objective: o, target: req.target || null };
      return { need: 'foot', objective: `${boat ? 'רד מהסירה' : 'צא מהרכב'} (E)${o && !/צא מהרכב|רד מהסירה/.test(o) ? ' · ' + o : ' והמשך ברגל'}`, target: req.target || null };
    }
    if (req.role && !(ROLES[req.role] && ROLES[req.role].boat && !hasBoats() && p.vid)) {
      if (inRole(M, req.role)) return null;
      const v = vehicle(M.vehicles[req.role]);
      const name = (ROLES[req.role] || {}).name || 'הרכב';
      return { need: 'role', vid: v ? v.id : null, objective: `היכנס ל${name.replace(/^ה/, '')} (E)`, target: v ? { x: v.x, z: v.z, radius: 4, label: name } : null };
    }
    if (req.boat && !p.vid) return { need: 'vehicle', objective: 'עלה לסירה (E)', target: null };
    if (req.vid && p.vid !== req.vid) {
      // המטען ברכב מסוים (הפעולות האמיתיות) — חוזרים אליו
      const v = vehicle(req.vid);
      if (v) return { need: 'vehicle', vid: req.vid, objective: req.name ? `חזור אל ${req.name} (E)` : req.rider ? 'חזור לרכב עם הנוסע (E)' : 'חזור לרכב עם המטען (E)', target: { x: v.x, z: v.z, radius: 4, label: req.name || (req.rider ? 'הנוסע' : 'המטען') } };
    }
    if (req.vehicle && !p.vid) {
      // סמן ו-GPS לרכב האחרון של השחקן; אין (או רחוק/הרוס) — רכב שמחכה ליד (STUCK #1)
      const own = vehicle(req.cargo), v = usableCar(own) ? own : carForGate(p, n); // cargo — הרכב שהחבילות בו, גם אם נסעו אחר כך באחר
      return { need: 'vehicle', vid: v ? v.id : null, objective: v && v === own ? 'חזור לרכב עם החבילות (E) — הוא מסומן במפה' : v ? 'חזור לרכב (E)' + whyCar() : 'היכנס לרכב (E)', target: v ? { x: v.x, z: v.z, radius: 4, label: 'הרכב שלך' } : null };
    }
    return null;
  }
  // "חזור לרכב (E) · סע למגדלור": גם למה. משפט ארוך או מקש אחר — בלי
  function whyCar() {
    const s = M.step, H = HANDLERS[s.type] || HANDLERS.drive_to;
    let o = ''; try { o = String((H.objective ? H.objective(M, s, M.st, E) : s.objective) || '').split(' · ')[0]; } catch { /* */ }
    return o && o.length < 52 && !/^[A-Z] — |רכב \(E\)|לרכב$/.test(o) ? ' · ' + o : ' — הוא מסומן במפה';
  }
  // הרכב האחרון שהשחקן נהג בו (מתעדכן ב-update)
  let lastCar = null;
  const usableCar = (v) => v && (Number(v.damage) || 0) < 0.95 && !isBoatType(v.type);
  // כמה נוסעים יושבים בסוג הזה (בלי הנהג ובלי המושב האחורי של אופנוע); באמבולנס יש מקום מאחור
  const roomOf = new Map();
  function roomFor(v, n) {
    if (!v) return false;
    if (!n) return true;
    if (n === 'cargo') { const sp = api('vehicles').spec(v.type); return !(sp && sp.form); }
    if (!roomOf.has(v.type)) { const V = api('vehicles'), sp = V.spec(v.type); roomOf.set(v.type, /ambulance/.test(v.type) || (sp && /ambulance/.test(sp.base || '')) ? 9 : V.seats ? V.seats(v.id).filter((q) => q.id !== 'driver' && q.id !== 'pillion').length : 9); }
    return roomOf.get(v.type) >= n;
  }
  // הרכב שלו גם אחרי טעינה, כשהוא ברגל (lastCar הוא רכב שנמחק): מה ש-player זוכר
  function ownCar() { const v = vehicle(lastCar); if (v) return v; const P = api('player'), id = P.lastVehicle && P.lastVehicle(); return id ? vehicle(id) : null; }
  function carForGate(p, n = 0, far = 400) {
    const v = ownCar();
    if (usableCar(v) && roomFor(v, n) && Math.hypot(v.x - p.x, v.z - p.z) < far) return v;
    let w = vehicle(M.vehicles._wait);
    if (!usableCar(w) || !roomFor(w, n) || Math.hypot(w.x - p.x, w.z - p.z) > far) {
      if (M.waitT && t - M.waitT < 2) return null; // לא ליצור כל פריים
      M.waitT = t;
      if (w && !M.touched.has(w.id)) api('vehicles').despawn(w.id); // הקודם, שנשאר רחוק
      const vid = spawnVehicle('_wait', spawnPose('_wait', null), { driver: 'none' });
      if (!vid) return null;
      M.vehicles._wait = vid;
      w = vehicle(vid);
      comms.notify('רכב מחכה לך כאן — הוא מסומן במפה', { ms: 3000 });
    }
    return w;
  }

  function emitStep() {
    if (!M || !M.step) return;
    const objective = currentObjective();
    const target = currentTarget();
    M.obj = objective;
    ctx.emit('mission:step', { id: M.id, index: M.index, stepId: M.step.id, objective, target });
    api('ui').showObjective(objective);
    syncTargetMarker(target, true);
  }

  // במירוץ הקו במפה הוא קו המירוץ עצמו עד השער הבא, ולא הניווט הרגיל (באי הוא עקף בסמטאות)
  function raceLine(target) {
    const F = M && M.step && M.step.type === 'race' && M.st && M.st.full;
    if (!F || F.length < 3) return null;
    const p = readPos(), near = (x, z) => { let b = 0, bd = 1e18; for (let i = 0; i < F.length; i++) { const d = (F[i][0] - x) ** 2 + (F[i][1] - z) ** 2; if (d < bd) { bd = d; b = i; } } return [b, bd]; };
    const [a, da] = near(p.x, p.z), [b] = near(target.x, target.z);
    if (b <= a || da > 60 * 60) return null;
    return [[p.x, p.z], ...F.slice(a + 1, b + 1).map((q) => [q[0], q[1]]), [target.x, target.z]];
  }
  function syncTargetMarker(target, force) {
    const key = target ? `${Math.round(target.x / 6)},${Math.round(target.z / 6)}` : '';
    if (!force && key === M.tkey) return;
    M.tkey = key;
    if (target) {
      api('ui').setMarker('mission:target', { x: target.x, z: target.z, kind: 'target', label: target.label || M.def.title, color: '#f2c14e' });
      const far = !gps || Math.hypot(gps.x - target.x, gps.z - target.z) > 25;
      if (far) { gps = { x: target.x, z: target.z }; api('ui').setGps({ ...gps, pts: raceLine(target) }); ctx.emit('ui:gps', { target: gps }); }
    } else {
      api('ui').removeMarker('mission:target');
      if (gps) { gps = null; api('ui').setGps(null); }
    }
    // נקודות נוספות (פריטים לאיסוף, נקודת הביקורת הבאה)
    const H = HANDLERS[M.step.type] || {};
    const extra = asked(H, 'extra', M.step) || [];
    const nx = asked(H, 'next', M.step);
    if (nx) extra.push({ ...nx, label: 'הבאה' });
    for (let k = 0; k < 6; k++) {
      const id = 'mission:extra:' + k;
      if (extra[k]) api('ui').setMarker(id, { x: extra[k].x, z: extra[k].z, kind: 'item', label: extra[k].label || '', color: '#f2c14e' });
      else api('ui').removeMarker(id);
    }
  }

  function clearMissionUi() {
    { const ui = api('ui'); if (ui.objectiveHint) ui.objectiveHint('', false); if (ui.missionPrompt) ui.missionPrompt(null); if (ui.missionFoot) ui.missionFoot(false); if (ui.pointer) ui.pointer(null); }
    realEnd(); // הפעולות האמיתיות: החפצים, מה ביד, התנוחה של יוסף
    api('ui').hideObjective();
    api('ui').removeMarker('mission:target');
    for (let k = 0; k < 6; k++) api('ui').removeMarker('mission:extra:' + k);
    if (gps) { gps = null; api('ui').setGps(null); }
  }

  function exitStep(ok) {
    const s = M.step;
    if (!s || M.exited) return;
    M.exited = true;
    guide.stepEnd();
    scenes.stop();
    const H = HANDLERS[s.type] || {};
    if (H.exit) H.exit(M, s, M.st, E);
    for (const [type, fn] of dynListeners.splice(0)) ctx.off(type, fn);
    if (ok && s.onDone) runActions(s.onDone, M.id);
  }

  function completeStep() {
    if (!M) return;
    comms.arrive(M.id); // הגיעו: שורות הנסיעה שנשארו נזרקות (חוץ מ-keep)
    const s = M.step;
    M.lastResult = M.st.result || (s.type === 'deliver' ? { timeLeft: M.st.timeLeft, time: s.time, dmg: M.st.dmg || 0 } : M.lastResult);
    exitStep(true);
    { const n = stepFrom(M.def, M.index + 1); if (n < M.def.steps.length) { enterStep(n); return; } }
    // השיחה של הסוף (outro) — לפני הודעת הסיום; השלב כבר נסגר, והמשימה עוד פעילה
    if (M.def.outro && !M.outro) {
      const m = M;
      m.outro = true;
      m.introWait = true; // בלי צעדים, בלי בדיקת רכב, בלי שער
      api('ui').hideObjective();
      api('ui').removeMarker('mission:target');
      const end = () => { if (M === m) finish(true); };
      if (!npcConverse(m, m.def.outro, end)) say(m, m.def.outro, end);
      return;
    }
    finish(true);
  }

  function quoteFor(def, lr) {
    if (def.kind === 'race') return api('economy').jobQuote('races', { prize: (def.reward && def.reward.money) || 0, place: lr.place || 1, id: def.id });
    if (def.kind !== 'job' || !def.quote) return null;
    const qd = def.quote;
    const drop = qd.dropoff ? place(qd.dropoff) : null;
    const dist = qd.distance || 0;
    const dmg = (lr.dmg || 0) / 100;
    return api('economy').jobQuote(def.job, {
      distance: dist, dist, timeLimit: qd.payTime || qd.timeLimit || 0, time: qd.payTime || qd.timeLimit || 0,
      timeLeft: lr.timeLeft, damage: dmg, smooth: Math.max(0, Math.min(1, 1 - dmg * 1.5)),
      district: drop ? (api('world').district(drop.x, drop.z) || {}).id || null : null, x: drop ? drop.x : null, z: drop ? drop.z : null,
    });
  }

  // הסיפור ממשיך ישר למשימה הבאה (bridge.chain) — בלי שלט "הושלמה" באמצע
  // המשימה האחרונה בפרק: {num, name, next: {num, name} | null}. אחרת null (r8-ch8: הבעלים סיים פרק ולא ראה שיש אחריו עוד אחד)
  function chapterEnd(def) {
    if (def.kind !== 'story') return null;
    const i = story.chapters.findIndex((c) => (c.missions || []).at(-1) === def.id), c = story.chapters[i], n = i >= 0 ? story.chapters[i + 1] : null;
    return c && c.missions.every((id) => done.has(id)) ? { num: c.num, name: c.name, next: n && n.missions && n.missions.length ? { num: n.num, name: n.name } : null } : null;
  }
  function chained(def) {
    if (!flowOn) return false;
    const i = order.indexOf(def.id), nx = i >= 0 ? defs.get(order[i + 1]) : null;
    return !!nx && !done.has(nx.id) && bridgeOf(nx).kind === 'chain';
  }
  function finish(ok, reason) {
    if (!M) return;
    const m = M;
    const def = m.def;
    policeBack(def);
    // כוכבים שהמשימה הזעיקה (m18, הבריחה מהקניון) נגמרים איתה: קודם, אחרי "לא עכשיו", השחקן נעצר ושילם קנס על משימה שכבר נגמרה
    { const Po = api('police'); if (!ok && reason !== 'busted' && Po.missionWanted && Po.missionWanted()) Po.clear('mission'); }
    if (ok) {
      exitStep(false);
      M = null;
      npcStop();
      const reward = rewardOf(def);
      let pay = reward.money || 0;
      if (def.payBonus && m.lastResult && m.lastResult.time) pay = Math.round((pay * (1 + def.payBonus * Math.max(0, m.lastResult.timeLeft / m.lastResult.time))) / 10) * 10;
      // שכר העבודות והמירוצים — לפי economy (jobQuote); הנוסחה של side.json רק כשאין לה תשובה (גיבוי)
      const q = quoteFor(def, m.lastResult || {});
      if (q && Number.isFinite(q.pay) && q.pay > 0) pay = q.pay;
      reward.money = pay;
      const before = api('economy').money();
      if (pay > 0) api('economy').add(pay, (def.kind === 'story' || def.kind === 'side' ? 'mission:' : 'job:') + def.id);
      for (const u of reward.unlock || []) api('economy').unlock(u);
      if (def.kind === 'story' || def.kind === 'custom' || def.kind === 'growth' || def.kind === 'home' || def.kind === 'side') done.add(def.id);
      if (def.kind === 'side') flags[def.id + '.day'] = ctx.clock.day; // cond.js: "later"
      for (const q of def.steps) stepFails.delete(q.id);
      delete resume[def.id];
      delete readyAt[def.id];
      runActions(def.done, def.id);
      cleanupVehicles(m, true);
      clearMissionUi();
      side.completed(def, m.lastResult);
      if (policeOff && def.id === 'm03') { api('police').setEnabled(true); policeOff = false; }
      const end = chapterEnd(def); if (end) comms.hush(end.next ? 30 : 60, def.id); // סוף פרק: רגע של שקט, ואז שיחות והודעות
      ctx.emit('mission:completed', { id: def.id, reward, quiet: chained(def) || !!def.quiet, chapterEnd: end }); // def.quiet — מבחן רישוי: כרטיס תוצאה משלו (licenses/center_exam.js)
      if (def.kind !== 'story' && def.kind !== 'custom' && def.kind !== 'license' && def.kind !== 'side') ctx.emit('job:completed', { job: def.job || def.kind, pay, id: def.id });
      // בעבודה: כל מה שנכנס, עם תוספת הדרגה והמוסך
      const got = def.kind === 'job' || def.kind === 'race' || def.kind === 'photo' ? Math.max(pay, api('economy').money() - before) : pay;
      if (!chained(def) && !def.quiet && !end) comms.notify(`${def.title} — הושלמה${got ? ' · ₪' + nfmt.format(got) : ''}${got > pay ? ' (עם תוספת הדרגה והמוסך)' : ''}`, { kind: 'ok', urgent: true, ms: 3500 });
      // STUCK #8: הגרר נשאר אצל השחקן מ-m04 — לומר שמותר להחליף
      if (def.id === 'm04') comms.notify('הגרר נשאר אצלך. כבד ואיטי? אפשר לקחת כל רכב פרטי חונה (E) — המשימות לא דורשות את הגרר', { ms: 6000 });
      if (def.kind === 'story' || def.kind === 'side' || def.seq) {
        if (mainLast === def.id) { flags.story_complete = true; ctx.emit('story:flag', { name: 'story_complete', value: true }); }
        if (!ctx.test) api('core').save('auto');
      }
    } else {
      const s = m.step;
      if (s && s.id && (reason === 'time' || reason === 'damage' || reason === 'slow') && (def.kind === 'story' || def.kind === 'growth' || def.kind === 'home')) stepFails.set(s.id, (stepFails.get(s.id) || 0) + 1);
      exitStep(false);
      M = null;
      if (reason === 'abort' && lapse) { const L = lapse; lapse = null; api('core').setTime(L.from, L.day); } // הופסקה כשהשעון רץ אליה — חוזר למקומו
      comms.cancel(def.id, reason === 'abort');
      npcStop();
      // רכב משימה הרוס שהשחקן לא בתוכו — מסולק (בניסיון החוזר נוצר חדש ושלם)
      if (reason === 'wrecked') { const pv = readPos().vid; for (const vid of missionVids(m)) { const v = vehicle(vid); if (v && vid !== pv && (Number(v.damage) || 0) >= 0.999) { api('vehicles').despawn(vid); m.touched.delete(vid); } } }
      if (reason !== 'abort') {
        // השורה לפי הסיבה בפועל (דוח ch4-6 שורה 5, באג הבעלים ב-m17): failSay רק כשהסיבה מתאימה (failSayReason), ואז בלי def.fail
        const fsOk = s && s.failSay && (s.failSayReason ? s.failSayReason === reason : reason !== 'busted' && reason !== 'wrecked');
        if (fsOk) comms.play(asGroup(s.failSay), { owner: 'fail:' + def.id });
        // בעבודה השורה היא על איחור, על מטען או על נוסע שהתייאש — לא אחרי מעצר או רכב שהושבת כשהנוסע בפנים
        // fail.on — הסיבות שהשורה נכונה בהן, fail.steps — השלבים ("גדעון חוצה ראשון" כשהרכב טבע לפני הזינוק). אחרת — רק ההודעה עם הסיבה
        else if (def.fail && !(def.kind === 'job' && (reason === 'busted' || reason === 'wrecked')) && (!def.fail.on || def.fail.on.includes(reason)) && (!def.fail.steps || (s && def.fail.steps.includes(s.id)))) comms.play(asGroup(def.fail), { owner: 'fail:' + def.id });
      }
      const slowBike = reason === 'time' && (vehicle(readPos().vid) || {}).type === 'bicycle';
      cleanupVehicles(m);
      clearMissionUi();
      side.failed(def);
      guard.failed(m, reason); // נקודת ביניים: "נסה שוב" ממשיך מהשלב הפנימי
      if (!m.ckpt && m.startPose) m.ckpt = { index: Math.max(0, m.index), pose: m.startPose }; // נכשלו בפתיח
      if (m.ckpt) {
        resume[def.id] = m.ckpt.index;
        if (reason !== 'abort') {
          // "נתפסת": המשטרה מעבירה את השחקן לתחנה (police_hq) — ההצעה לא נסגרת בגלל המרחק (היה: 1.5 ק"מ ו"נסה שוב" נעלם, m14)
          { const fp = readPos(); retry = { id: def.id, index: m.ckpt.index, pose: safePose(m.ckpt.pose), water: waterRetryPose(def, m.ckpt), def: defs.has(def.id) ? null : def, t0: t, at: reason === 'busted' ? null : { x: fp.x, z: fp.z }, busted: reason === 'busted', failAt: { x: fp.x, z: fp.z } }; }
          // r3-police-fair: אחרי "נתפסת" — חוזרים קרוב למקום שבו נעצרו (לא לתחילת שלב נסיעה ארוך), כשהשלב לא תלוי בנקודת ההתחלה
          if (reason === 'busted') { const fp = readPos(), st0 = def.steps[m.ckpt.index], cp = m.ckpt.pose; if (st0 && BUST_NEAR.has(st0.type) && cp && Math.hypot(cp.x - fp.x, cp.z - fp.z) > 150) retry.pose = safePose({ x: fp.x, z: fp.z, heading: fp.heading }); }
          comms.notify(`${def.title} — נכשלה${reasonOf(reason, def) ? ': ' + reasonOf(reason, def) : ''}${slowBike ? ' — באופניים זה לא יספיק, קח רכב' : ''}. G — נסה שוב`, { kind: 'warn', urgent: true, ms: 5000 });
          api('ui').choice('missions:retry', `${def.title} — לנסות שוב מנקודת הביקורת?`, ['נסה שוב', 'לא עכשיו']);
        }
      }
      ctx.emit('mission:failed', { id: def.id, reason: reasonOf(reason, def) || reason || '', code: reason || '', ...(loading ? { loaded: true } : {}) });
    }
    refreshAvailability();
  }
  const BUST_NEAR = new Set(['drive_to', 'deliver', 'collect']); // שלבי נסיעה — לא שיחה במקום / המתנה במקום
  const REASONS = { wrecked: 'הרכב הושבת', strikes: 'שלוש טעויות', vehicle: 'הכלי אבד', race: 'לא הגעת ראשון', time: 'נגמר הזמן', damage: 'המטען נפגע', lost: 'איבדת אותו', rocks: 'היאכטה הגיעה לסלעים', scared: 'העדר נבהל', slip: 'הכבל החליק', shy: 'הסוס התרחק', spotted: 'הבחינו בך', slow: 'לא מספיק מהר', busted: 'נתפסת', abort: 'המשימה הופסקה', exam: 'הציון נמוך מ-70', crash: 'התנגשות חזקה', left: 'הנוסע לא חיכה', score: 'לא הגעת לניקוד', fail: 'המשימה נכשלה' };
  const reasonOf = (reason, def) => (reason === 'left' && def && def.kind === 'license' ? 'יצאת מרכב המבחן' : REASONS[reason]); // 'left' — גם נוסע שהלך (מונית) וגם מי שיצא מרכב המבחן

  function abort(silent) {
    if (!M) return;
    const story = M.def.kind === 'story' || M.def.kind === 'custom' || M.def.kind === 'side';
    finish(false, 'abort');
    if (!silent) comms.notify(story ? 'המשימה הופסקה — אפשר לחזור אליה מהסמן במפה' : 'העבודה בוטלה — אפשר להתחיל שוב מהטלפון, ב"צוות טורבו"');
  }

  // ההצעה "לנסות שוב?" לא נשארת לנצח (R5-03): נסגרת כשמשימה אחרת מתחילה, אחרי 20 שנ', או כשמתרחקים 400 מ' ממקום הכישלון
  function dropRetry() {
    if (!retry) return;
    retry = null;
    const U = api('ui');
    if (U && typeof U.closeChoice === 'function') U.closeChoice('missions:retry');
  }
  function retryTick(p) {
    if (!retry || M) return;
    // אחרי "נתפסת": כשהמשטרה סיימה להעביר את השחקן (הוא רחוק ממקום הכישלון) — החלון "לנסות שוב?" מוצג שוב, פעם אחת, שם
    if (retry.busted && !retry.reshown && retry.failAt && Math.hypot(p.x - retry.failAt.x, p.z - retry.failAt.z) > 150) {
      retry.reshown = true;
      retry.t0 = t + 10; // r3-police-fair: בתחנה — 30 שנ' להחליט, ו-400 מ' מהתחנה (לא ממקום המעצר)
      retry.at = { x: p.x, z: p.z };
      const d = retry.def || defOf(retry.id);
      api('ui').choice('missions:retry', `${d ? d.title : ''} — לנסות שוב מנקודת הביקורת?`, ['נסה שוב', 'לא עכשיו']);
    }
    const far = retry.at && Math.hypot(p.x - retry.at.x, p.z - retry.at.z) > 400; // מהמקום שבו נכשלו, לא מנקודת הביקורת
    if (t - (retry.t0 || 0) > 20 || far) dropRetry();
  }
  function doRetry() {
    if (!retry || M) return false;
    const r = retry;
    { const pv = readPos().vid; const v = pv && vehicle(pv); if (v && (Number(v.damage) || 0) >= 0.8) api('vehicles').repair(pv); }
    // שלב של סירה (m20, m23): בסירה או ברגל — חוזרים למים ליד הרציף, לא לכביש. ברכב יבשתי — לכביש, והסירה מחכה ליד
    let pose = r.pose;
    if (r.water) { const pv = readPos().vid; const v = pv && vehicle(pv); if (!pv || (v && isBoatType(v.type))) pose = r.water; }
    return start(r.id, { force: true, from: r.index, def: r.def || undefined, pose });
  }

  // ---------- G / F (פעולה במשימה — F, כמו במשחק הקודם; E — רכב) ----------
  let cancelAsk = null; // {m, t} — G ראשון בעבודה
  // G על סמן של עבודה כשהסיפור מחכה: הסיפור קודם (מצלצל, שיחה שלא נענתה), והעבודה — ב-G שוב תוך SWAP_S, או מהטלפון.
  // הסיפור ממשיך עוד רגע (עד SOON_S): G ראשון רק מודיע, G שוב מתחיל את העבודה. סיפור שהופסק באמצע (resume) — העבודה שעומדים בה קודם.
  // ההנחיה על המסך (checkPrompt) לפי אותו סדר
  const SWAP_S = 4, SOON_S = 12;
  let jobAsk = null; // {id, t, m} — העבודה שמחכה ל-G שוב; m — המשימה שהתחילה במקומה (או null — הסיפור עוד לא התחיל)
  let swapped = null; // הסיפור שהוחלף בעבודה ב-G שוב: כשהעבודה נגמרת או מתבטלת, G באותו סמן מחזיר אליו (קודם G פתח שם עבודה אחרי עבודה)
  const callFirst = () => storyAvail.find((a) => !a.at && a.kind === 'story' && (!a.resume || a.id === swapped)) || null;
  function storySoon() { if (!flowOn) return null; const n = storyNext(); return n && n.state === 'soon' && n.inSec <= SOON_S ? n : null; }
  const startOffer = (o) => start(o.id, o.def && !defs.has(o.id) ? { def: o.def } : {});
  let gAt = -9; // הלחיצה הקודמת על G: מי שלוחץ מהר שוב ושוב לא מחליף את הסיפור בעבודה בלי לשים לב
  function pressG() {
    const calm = t - gAt > 0.7; gAt = t;
    if (cutting) return false; // ההחשכה של מעבר בסיפור: עוד רגע המשימה מתחילה
    if (M && jobAsk && jobAsk.m === M && calm && t - jobAsk.t < SWAP_S) {
      const id = jobAsk.id; jobAsk = null; swapped = M.id;
      abort(true); refreshAvailability();
      const o = offers.find((x) => x.id === id);
      return o ? startOffer(o) : false;
    }
    if (M) {
      const H = HANDLERS[M.step && M.step.type] || {};
      if (H.skip && M.step.skippable && H.skip(M, M.step, M.st, E)) return true;
      if (H.travel && H.travel(M, M.step, M.st, E)) return true;
      if (goals.offer() && restartStep()) return true;
      // סיפור צד: G פעמיים — עוצרים לעכשיו; המקום בסיפור נשמר והסמן נשאר במפה
      if (M.def.kind === 'side') {
        if (cancelAsk && cancelAsk.m === M && t - cancelAsk.t < 4) { cancelAsk = null; const name = M.def.title; abort(true); comms.notify(`"${name}" מחכה לך — אפשר להמשיך מאותו מקום מתי שתרצה`, { ms: 4000 }); return true; }
        cancelAsk = { m: M, t };
        comms.notify(`${M.def.title} — G שוב עוצר את הסיפור לעכשיו`, { ms: 3500 });
        return false;
      }
      // עבודה או מירוץ (לא סיפור): G פעמיים — מבטלים
      if (!defs.has(M.id) && M.step && (M.step.type !== 'race' || M.def.kind === 'race')) {
        if (cancelAsk && cancelAsk.m === M && t - cancelAsk.t < 4) { cancelAsk = null; const rc = M.def.kind === 'race', w = M.def.what || 'העבודה'; abort(true); comms.notify(rc ? 'המירוץ בוטל' : w + ' בוטלה', { ms: 2500 }); return true; }
        cancelAsk = { m: M, t };
        comms.notify(`${M.def.title} — G שוב מבטל את ${M.def.kind === 'race' ? 'המירוץ' : M.def.what || 'העבודה'}`, { ms: 3500 });
        return false;
      }
      comms.notify('משימה פעילה: ' + M.def.title);
      return false;
    }
    if (retry) return doRetry();
    const p = readPos();
    // הסדר: סמן של הסיפור כאן → שיחה של הסיפור (גם אחרי שלא נענתה) → עבודה/מירוץ שהסמן שלהם כאן → סיפור שהופסק באמצע.
    const nearest = (list) => {
      let best = null, bd = Infinity;
      for (const a of list) {
        if (!a.at) continue;
        const d = (a.at.x - p.x) ** 2 + (a.at.z - p.z) ** 2;
        if (d <= startR2(a, env()) && d < bd) { bd = d; best = a; }
      }
      return best;
    };
    const story = nearest(storyAvail);
    if (story) return start(story.id);
    { const mine = nearest(offers.filter((a) => a.kind === 'side' && a.resume)); if (mine) return start(mine.id); } // סיפור שהתחילו ועצרו כאן — לפני עבודה חדשה
    const call = storyAvail.find((a) => !a.at);
    const best = nearest(outOffers());
    const first = callFirst();
    if (first && best) {
      const ok = start(first.id);
      if (ok && M) { jobAsk = { id: best.id, t, m: M }; comms.flash(`ממשיכים את הסיפור · G שוב — ${best.def.title}`, SWAP_S * 1000); }
      return ok;
    }
    if (call && !best) return start(call.id);
    if (best) {
      const soon = storySoon();
      if (soon && !(jobAsk && !jobAsk.m && jobAsk.id === best.id && t - jobAsk.t < SWAP_S)) {
        jobAsk = { id: best.id, t, m: null };
        promptNear = null; checkPrompt(p); // השורה הקבועה מתחלפת מיד: "G שוב — …"
        return false;
      }
      jobAsk = null;
      return startOffer(best);
    }
    // אין כאן משימה — אומרים מה הבא בסיפור (ולמשימה עם מקום: יעד GPS אל נקודת ההתחלה). בקשת הבעלים: "G אומר שאין כלום"
    const n = storyNext();
    if (n) {
      if (n.state === 'ready' && !n.call && Number.isFinite(n.x)) api('ui').setGps({ x: n.x, z: n.z, kind: 'user', label: n.title });
      comms.notify(n.state === 'ready' && !n.call ? `הבא בסיפור: "${n.title}" — סע ${heb('ל', n.place || 'הסמן')}, ה-GPS מכוון לשם` : `${storyHead(n, storyNextText(n))}: ${storyNextText(n)}`, { ms: 4500 });
      return false;
    }
    if (done.has(mainLast)) {
      const p = readPos(), job = offers.filter((o) => o.at).map((o) => ({ o, d: (o.at.x - p.x) ** 2 + (o.at.z - p.z) ** 2 })).sort((a, b) => a.d - b.d)[0];
      if (job && job.d < 1500 * 1500) api('ui').setGps({ x: job.o.at.x, z: job.o.at.z, kind: 'user', label: job.o.def.title });
      comms.notify(`העיר ממשיכה. ${freeText()}`, { ms: 4500 }); return false;
    }
    comms.notify('אין כאן משימה. הטלפון (P) → "צוות טורבו"', { ms: 2500 });
    return false;
  }

  // F: פעולה במשימה / דילוג על משפט. מחזיר true אם עשה משהו — ואז F לא ממשיך לתפריט המקום (ui/places.js).
  // בלי משימה ליד מקום עם תפריט (המוסך, עסק) — F פותח את המקום, לא מדלג על שורת רדיו / צוות
  function pressE() {
    if (!M) { const ui = api('ui'); if (ui && ui.placeNear && ui.placeNear()) return false; }
    if (!M || !M.step || M.introWait) return comms.skip();
    const s = M.step;
    const H = HANDLERS[s.type] || {};
    if ((s.interact || (H.wantsInteract && H.wantsInteract(M, s, M.st, E))) && H.interact && H.interact(M, s, M.st, E)) { late.acted = true; return true; }
    if (s.interact && H.manual && H.manual(M, s, M.st, E, s.trigger)) return true;
    if (s.type === 'talk' || comms.busy(M.id)) { if (s.type === 'talk') late.dead = true; else late.acted = true; return comms.skip(); }
    return askNear();
  }
  // F ליד דמות של הסיפור באמצע שלב: היא אומרת מה עושים עכשיו, ולא שותקת (r8-clear)
  function askNear() {
    const ui = api('ui'); if (ui.placeNear && ui.placeNear()) return false; // ליד עמדת דיג או עסק F שייך למקום (וזו גם ההנחיה שרואים)
    const id = guide.near(), text = id && !comms.busy() && guide.answer();
    if (!text) return false;
    const p = pos || readPos();
    try { api('npc').lookAt(id, p.x, null, p.z); api('npc').gesture(id, 'point', 1.8); } catch { /* */ }
    comms.play({ kind: 'scene', lines: [{ id: 'ask.' + id, char: id, text }] }, { owner: 'ask' });
    ctx.emit('mission:ask', { id: M.id, stepId: M.step.id, char: id, text });
    return true;
  }

  // קירבה לנקודת התחלה → הזמנה אחת ("G — …"), לא יותר
  function checkPrompt(p) {
    if (M) return;
    // אחרי כישלון G הוא קודם כול "נסה שוב" (pressG) — וזה מה שכתוב, גם כשעומדים על סמן אחר
    if (retry) { if (promptNear !== 'retry') { const d = retry.def || defOf(retry.id); promptNear = 'retry'; api('ui').showObjective(`לחץ G — נסה שוב: ${d ? d.title : ''}`); } return; }
    let near = null;
    const callWaiting = storyAvail.some((a) => !a.at);
    for (const a of [...storyAvail, ...(callWaiting && flow.ringing() ? [] : [...outOffers()].sort((x, y) => !!(y.kind === 'side' && y.resume) - !!(x.kind === 'side' && x.resume)))]) if (a.at && (a.at.x - p.x) ** 2 + (a.at.z - p.z) ** 2 <= startR2(a, env())) { near = a; break; }
    // הנחיה קבועה כל עוד עומדים בנקודה (ברכב או ברגל) — לא הודעה חולפת שקל לפספס
    // על סמן של עבודה כשהסיפור מחכה — ההנחיה אומרת מה G באמת יעשה (pressG)
    const offer = near && offers.includes(near), first = offer ? callFirst() : null, soon = offer && !first ? storySoon() : null;
    const again = !!(soon && jobAsk && !jobAsk.m && jobAsk.id === near.id && t - jobAsk.t < SWAP_S);
    const pk = near ? near.id + (first ? '>' + first.id : soon ? '~' + soon.id + (again ? '!' : '') : '') : null;
    if (near && promptNear !== pk) {
      promptNear = pk;
      api('ui').showObjective(first ? `לחץ G — ממשיכים את הסיפור: ${first.def.title}` : again ? `הסיפור ממשיך עוד רגע · G שוב — ${near.def.title}` : soon ? `הסיפור ממשיך עוד רגע: ${soon.title}` : `לחץ G — ${near.resume && near.kind === 'side' ? 'להמשיך: ' : ''}${near.def.title}`);
    } else if (!near && callWaiting && !comms.hushed()) {
      // CH1-12: שיחה של הסיפור מחכה — הנחיה קבועה על המסך, לא רק הודעה חולפת
      const c = storyAvail.find((a) => !a.at);
      const key = 'call:' + c.id;
      // זורם: השורה "הבא בסיפור" (storyNextText) כבר אומרת מי על הקו — לא מכסים אותה
      if (flowOn && !c.resume) { if (promptNear) { promptNear = null; api('ui').hideObjective(); } return; }
      if (promptNear !== key) { promptNear = key; api('ui').showObjective(c.resume ? `לחץ G — המשך: ${c.def.title}` : `שיחה נכנסת — לחץ G כדי לענות · ${c.def.title}`); }
    } else if (!near && promptNear) {
      promptNear = null;
      api('ui').hideObjective();
    }
  }

  // מצב הסיפור לתפאורה של פרקים 5–6 (near — כבר בסוף פרק 4: הקוד נטען מראש)
  const ambInfo = { get active() { return M ? { id: M.id, index: M.index, step: M.step ? M.step.id : null } : null; }, done: (id) => done.has(id), flag: (n) => flags[n], get near() { return done.has('m19') || (!!M && M.id >= 'm20' && M.id <= 'm30'); } };
  // ---------- צעד ----------
  // מעמיסים, פורקים או סוחבים חפץ עכשיו: דלתות של מבנים שליד העבודה לא מגיבות (core/walkdoor.js · doorWork)
  const LOAD_TYPE = /^(deliver|collect|g_load|g_haul|dlv_load|dlv_hand)$/, LOAD_PH = /^(pick|load|unload|place|walk|carry|trunk|take|give)$/;
  function loadingNow(p) {
    if (!M || !M.step || !M.st || M.introWait || p.vid) return false;
    const c = REAL.cur(), hand = !!(c && c.hand), kit = hand && c.hand.kit, on = LOAD_TYPE.test(M.step.type) && LOAD_PH.test(M.st.phase || '');
    if (!on && !hand) return false;
    const q = currentTarget();
    if (kit && !on) return !!q; // שלב של ערכת הפעולות בלי סימון: אולי צריך להיכנס עם החפץ
    return hand || !q || Math.hypot(q.x - p.x, q.z - p.z) < 30;
  }
  function update(dt, gPressed) {
    if (ESC.on) return; // בתוך חדר בריחה הסיפור מחכה: בלי שיחות, בלי הצעות, והזמנים לא מתקדמים
    const t0 = performance.now();
    t += dt;
    { // "start.clock": 0.5 — השעון זז לאט יותר בזמן משימה, כדי שהיום לא ייגמר באמצע הסיפור (פרק 1 מתחיל בבוקר ונגמר בערב)
      const want = (ctx.settings.get('timeScale') ?? 1) * (M && M.def.start && M.def.start.clock > 0 ? M.def.start.clock : 1);
      if (clkWant !== want) { clkWant = want; ctx.clock.scale = want; }
    }
    const p = readPos();
    if (p.vid && !isBoatType((vehicle(p.vid) || {}).type || '')) lastCar = p.vid;
    comms.tick(dt);
    scenes.tick(dt); // לפני F: הסצנה קוראת את F בעצמה
    try {
      if (gPressed) pressG();
      lateMark();
      if (ctx.input.pressed('action') && pressE()) ctx.input.consume('action');
      guard.tick(dt);
      if (M) {
        M.t += dt;
        parkingTick(dt);
        shoreTick(p);
        M.stepT += dt;
        if (M.afterQueue && (!comms.busy() || M.t > 12)) { const f = M.afterQueue; M.afterQueue = null; f(); }
        if (p.vid) M.touched.add(p.vid);
        if (askErr) { const err = askErr; askErr = null; throw err; }
        if (testBreak > 0) { testBreak--; throw new Error('בדיקה: שלב שבור'); }
        tickMission(dt);
        lateHold(dt);
      }
      doorWork(loadingNow(p));
    } catch (err) { doorWork(false); stepCrash(err); }
    // כל חלק לבד (part): שגיאה באחד לא עוצרת את השאר, ובוודאי לא מעבירה את כל המשימות לגיבוי (core/systems.js: שגיאה אחת ב-update = גיבוי לתמיד)
    part('משטרה', () => { if (policeSync) { policeSync = false; if (!policeOff && done.has('m03')) api('police').setEnabled(true); } });
    part('עבודות', () => side.tick(dt, p));
    part('סיפורי הצד', () => sides.tick(dt));
    part('חדרי בריחה', () => rooms9.tick(dt));
    part('תפאורה', () => ambientTick(E, dt, ambInfo));
    crewSafe(() => crew.tick(dt, p));
    part('דמויות', npcTick);
    part('שעה', () => lapseTick(dt));
    try { cutTick(dt); darkTick(dt); } catch (err) { stepCrash(err); }
    part('פעולות מאוחרות', () => laterTick(dt));
    if (flowOn && !cutting) { part('מעברים', () => flow.tick(dt)); goalsT += dt; if (goalsT >= 0.25) { const g = goalsT; goalsT = 0; part('רמזים', () => { goals.tick(g); guideTick(g); }); } }
    part('נסה שוב', () => retryTick(p));
    if (++availTick >= 30) { availTick = 0; part('זמינות', () => { if (parked.size) parkedTick(); refreshAvailability(); checkPrompt(p); hillHint(p); }); }
    if (M && (++uiTick >= 15 || M.dirty)) {
      uiTick = 0;
      M.dirty = false;
      part('הנחיה', () => {
        const o = currentObjective();
        if (o !== M.obj) { M.obj = o; api('ui').showObjective(o); }
        syncTargetMarker(currentTarget(), false);
      });
    }
    const ms = performance.now() - t0;
    stats.ms = stats.ms * 0.98 + ms * 0.02;
    stats.sum = (stats.sum || 0) + ms; stats.n = (stats.n || 0) + 1;
    if (ms > stats.max) stats.max = ms;
  }

  // שגיאה בקוד של שלב אחד לא מפילה את כל המשימות (קודם: גיבוי, וכל הסיפור נעלם עד טעינה מחדש).
  // שלוש שגיאות באותו שלב — מתחילים אותו מחדש; ואם גם אז — הוא נחשב שהושלם. הכול נרשם ומודפס.
  const softErrs = new Map(); // חלק → כמה שגיאות
  function part(name, fn) { try { return fn(); } catch (err) { const n = (softErrs.get(name) || 0) + 1; softErrs.set(name, n); if (n === 1 && ctx.noteError) ctx.noteError(name, err); if (n === 1) console.error(`[missions] שגיאה ב"${name}" — שאר המשימות ממשיכות:`, err); return undefined; } }
  const crashes = { m: null, i: -1, n: 0, again: false };
  let testBreak = 0; // לבדיקה בלבד (missions._break): כמה צעדים ייפלו
  function stepCrash(err) {
    const at = M ? M.index : -1;
    if (crashes.m !== M || crashes.i !== at) { crashes.m = M; crashes.i = at; crashes.n = 0; crashes.again = false; }
    if (crashes.n === 0 && ctx.noteError) ctx.noteError('step ' + (M && M.step ? M.step.id : '—'), err);
    if (crashes.n++ === 0) console.error('[missions] שגיאה בשלב ' + (M && M.step ? M.step.id : '—') + ':', err);
    if (!M || crashes.n < 3) return;
    crashes.n = 0;
    const m = M, i = Math.max(0, m.index), skip = crashes.again;
    crashes.again = true;
    const quiet = (fn) => { try { fn(); } catch { /* הניקוי של שלב שבור יכול להישבר גם הוא */ } };
    ctx.emit('mission:repair', { id: m.id, step: m.step ? m.step.id : null, why: skip ? 'error-skip' : 'error-restart' });
    quiet(() => exitStep(false));
    m.exited = true;
    quiet(() => { npcConv = null; api('npc').converse(null); });
    quiet(() => api('player').setAction(null, { prop: null }));
    quiet(() => api('player').cameraCut(null));
    quiet(() => api('player').setControlEnabled(true));
    quiet(() => api('ui').fade(false, 300));
    quiet(() => ctx.emit('scene:cine', { on: false }));
    if (M !== m) return;
    try {
      if (!skip) enterStep(i);
      else if (stepFrom(m.def, i + 1) < m.def.steps.length) enterStep(stepFrom(m.def, i + 1));
      else finish(true);
    } catch (e2) { console.error('[missions] גם התיקון נכשל:', e2); }
  }

  // STUCK #7: בדרך המפותלת (הגבעות) בגרר — פעם אחת: רמז להחליף לרכב קל, ו-R לחילוץ
  let hillHinted = false;
  function hillHint(p) {
    if (hillHinted || !M || !p.vid) return;
    const v = vehicle(p.vid);
    if (!v || !/tow/.test(v.type || '')) return;
    const q = env().net.count ? env().net.nearest(p.x, p.z, { maxDist: 20 }) : null;
    if (!q || q.tag !== 'serpentine') return;
    hillHinted = true;
    comms.notify('הדרך המפותלת תלולה והגרר כבד: האט לפני הסיבובים. נתקעת? החזק R. ואפשר להחליף לרכב קל יותר (F ליד רכב חונה)', { ms: 6500 });
  }

  // נקודת ביקורת בטוחה (R5-17): על הנתיב של הכביש הקרוב, בכיוון התנועה הקרוב לכיוון המקורי — לא על מדרכה צמוד לקיר
  function safePose(pose) {
    if (!pose) return pose;
    const q = toRoad({ x: pose.x, z: pose.z }, null, env());
    if (!q || !Number.isFinite(q.x) || Math.hypot(q.x - pose.x, q.z - pose.z) > 60) return pose;
    let h = Number.isFinite(q.heading) ? q.heading : pose.heading || 0;
    const d = Math.atan2(Math.sin((pose.heading || 0) - h), Math.cos((pose.heading || 0) - h));
    if (Math.abs(d) > Math.PI / 2) h += Math.PI;
    // נתיב ימני: ~2.5 מ' ימינה מקו האמצע
    const rx = Math.cos(h), rz = Math.sin(h);
    return { x: q.x + rx * 2.5, z: q.z + rz * 2.5, heading: h };
  }
  // "נסה שוב" בשלב שדורש סירה: נקודה במים (צמוד לרציף אם יש) ליד נקודת הביקורת / היעד הקודם — לא הצמדה לכביש (דוח ch4-6, m20/m23)
  function waterRetryPose(def, ck) {
    const s = def.steps[ck.index];
    const req = s && requirement(s);
    if (!req || !req.boat || !hasBoats()) return null;
    // נקודת הביניים כבר בים (הגל הענק ליד האי, קו הזינוק במפרץ) — חוזרים אליה, ולא לרציף 600 מ' אחורה
    if (ck.pose && env().isWater(ck.pose.x, ck.pose.z) && (api('world').heightAt(ck.pose.x, ck.pose.z) || 0) < -0.8) return { x: ck.pose.x, z: ck.pose.z, heading: ck.pose.heading || 0 };
    let near = ck.pose;
    for (let k = ck.index - 1; k >= 0 && near === ck.pose; k--) { const p = def.steps[k]; const spec = p.dropoff || p.poi || p.at; if (spec) near = place(spec, 'road') || near; }
    const w = spawnPose(req.role || 'boat_motor', near);
    return w ? { x: w.x, z: w.z, heading: Number.isFinite(w.heading) ? w.heading : ck.pose.heading || 0 } : null;
  }
  // לפני משימה: רכב פגוע של השחקן (מעל 30%) מתוקן — לא מתחילים מירוץ/הקפה עם 49% נזק (R5-18)
  function autoRepair(def) {
    if (!def || def.kind !== 'story') return;
    const vid = readPos().vid;
    const v = vid && vehicle(vid);
    if (v && (Number(v.damage) || 0) > 0.3) { api('vehicles').repair(vid); comms.notify('שבתאי תיקן את הרכב לפני המשימה', { ms: 3000 }); }
  }
  // הדרכה (m01–m03): בלי משטרה (R5-08). מחזירים בסוף המשימה
  // police: false במשימה (חירום בסערה, המרוץ לעירייה, המירוץ הגדול) — בלי ניידות שעוצרות באמצע; חוזרת בכל סיום, כישלון או טעינה
  let policeOff = false;
  let policeSync = false; // אחרי טעינה: police.load מחזיר "כבויה" משמירה באמצע משימת חירום — מדליקים בצעד הראשון (אחרי ההדרכה, m03)
  function policeBack(def) { if (policeOff && !(def && TUTORIAL.has(def.id))) { api('police').setEnabled(true); policeOff = false; } }
  function tutorialPolice(def) {
    const P = api('police');
    if (TUTORIAL.has(def.id) || def.police === false) { if (!policeOff) { P.setEnabled(false); P.clear && P.clear('tutorial'); policeOff = true; } }
    else if (policeOff) { P.setEnabled(true); policeOff = false; }
  }

  // רכבי המשימה: רכב התפקיד (הטנדר, הגרר, האמבולנס…) והרכב הנגרר
  function missionVids(m) {
    const out = Object.values(m.vehicles || {});
    if (m.st && m.st.towVid) out.push(m.st.towVid);
    // CH2-B01: במירוץ / משלוח / מרדף גם הרכב של השחקן — הרוס או טבוע = כישלון עם "נסה שוב"
    const pv = (pos || readPos()).vid;
    if (pv && m.step && WRECK_STEPS.has(m.step.type) && !out.includes(pv)) out.push(pv);
    return out.filter(Boolean);
  }
  const TUTORIAL = new Set(['m01', 'm02', 'm03']);
  const WRECK_STEPS = new Set(['race', 'deliver', 'chase', 'follow']);
  // רכב משימה שהושבת (נהרס / טבע) → כישלון "הרכב הושבת" ו"נסה שוב"; בהדרכה — מתוקן לפני שזה קורה
  function wreckCheck(dt) {
    if ((M.wreckT = (M.wreckT || 0) + dt) < 0.5) return false;
    const step = M.wreckT;
    M.wreckT = 0;
    const V = api('vehicles');
    for (const vid of missionVids(M)) {
      const v = vehicle(vid);
      if (!v) continue;
      const dmg = Number(v.damage) || 0;
      const tm = V.telemetry ? V.telemetry(vid) : null;
      const boat = tm && tm.kind === 'boat';
      // הדרכה: רכב במים — מחולץ אל הכביש הקרוב ומתוקן (R5-05), בלי להיכשל
      if (TUTORIAL.has(M.id) && !boat && tm && tm.inWater) {
        M.wet = (M.wet || 0) + step;
        if (M.wet > 1.5) {
          const v0 = vehicle(vid);
          const q = toRoad({ x: v0.x, z: v0.z }, null, env());
          let pose = q ? safePose({ x: q.x, z: q.z, heading: v0.heading }) : null;
          for (let k = 1; pose && env().isWater(pose.x, pose.z) && k < 8; k++) pose = safePose({ x: v0.x + Math.sin(v0.heading) * -25 * k, z: v0.z - Math.cos(v0.heading) * -25 * k, heading: v0.heading });
          if (pose) { api('ui').fade(true, 200); V.teleport(vid, pose); V.repair(vid); api('ui').fade(false, 500); }
          M.wet = 0;
          comms.notify('חילצנו את ' + (((ROLES[roleOf(M, vid)] || {}).name) || 'הרכב') + ' מהמים — זהירות ליד הנהר', { ms: 3500 });
        }
        continue;
      }
      if (TUTORIAL.has(M.id) && (dmg > 0.8 || M.wrecked === vid)) {
        V.repair(vid);
        M.wrecked = null;
        comms.notify(((ROLES[roleOf(M, vid)] || {}).name || 'הרכב') + ' תוקן — במשימות הראשונות הוא עמיד', { ms: 3000 });
        continue;
      }
      if (M.wrecked === vid || dmg >= 0.999) return true;
      if (!boat && tm && tm.inWater && (tm.kmh || 0) < 5) { M.wet = (M.wet || 0) + step; if (M.wet > 6) return true; } else M.wet = 0;
    }
    return false;
  }
  function roleOf(m, vid) { for (const [r, v] of Object.entries(m.vehicles || {})) if (v === vid) return r; return null; }

  // "F — החזק: …" כשהמקש כבר לחוץ (לחצו בזמן שמרכיבים את המנוף, או בדרך למקום): הלחיצה כבר עברה, ולכן שום דבר לא זז עד
  // ששחררו ולחצו שוב. כאן, במקום אחד לכל הפעולות והעבודות: רבע שנייה של החזקה מול ההוראה = לחיצה. פעם אחת לכל הוראה עד שמשחררים.
  // dead — ה-F הזה שייך לשיחה או לתפריט (פתח, קידם שורה, סגר): הוא לא מתחיל פעולה. acted — הוא כבר עשה פעולה אחת: את הבאה
  // רואים 0.6 שנ' לפני שהיא מתחילה. פעולה שדורשת לשחרר בזמן ("שחרר על 40") מחכה תמיד ללחיצה חדשה
  const HOLD = /^\S{1,8} — החזק(?!.*שחרר)/, late = { t: 0, key: '', dead: false, acted: false };
  function lateMark() { // בכל צעד, גם באמצע סצנה או תפריט
    if (!E.actionDown()) { late.t = 0; late.key = ''; late.dead = late.acted = false; return; }
    if (late.dead) return;
    const U = api('ui'), u = U.isOpen && U.isOpen(), call = u === 'phone' && U.inCall && U.inCall(); // שיחת טלפון על המסך בזמן שמשחקים — לא תפריט
    if (call) late.acted = true;
    late.dead = !!(director() || npcConv || (M && M.introWait) || (u && !call));
  }
  function lateHold(dt) {
    if (!M || !M.step || late.dead || !E.actionDown() || !HOLD.test(M.obj || '')) { late.t = 0; return; }
    const k = M.index + M.obj.replace(/[\d.%/()]+/g, '');
    if (k === late.key || (late.t += dt) < (late.acted ? 0.6 : 0.25)) return;
    late.key = k; late.t = 0; late.acted = true;
    const s = M.step, H = HANDLERS[s.type] || {};
    if ((s.interact || (H.wantsInteract && H.wantsInteract(M, s, M.st, E))) && H.interact) H.interact(M, s, M.st, E);
  }
  function tickMission(dt) {
    if (M.introWait) return;
    if (wreckCheck(dt)) return finish(false, 'wrecked');
    const s = M.step;
    const H = HANDLERS[s.type] || HANDLERS.drive_to;
    const req = requirement(s);
    // רכב חובה שנעלם (או רחוק מאוד) — נוצר מחדש ליד השחקן
    if (req && req.role && (M.respawnT = (M.respawnT || 0) + dt) > 1) {
      M.respawnT = 0;
      const vid = M.vehicles[req.role];
      const v = vehicle(vid);
      const p = pos;
      if (!inRole(M, req.role) && (!v || Math.hypot(v.x - p.x, v.z - p.z) > RESPAWN_FAR)) {
        if (v && (!M.touched.has(vid) || (M.def.kind === 'job' && req.role === 'ambulance'))) api('vehicles').despawn(vid); // המשמרת ממשיכה באמבולנס חדש — הישן לא נשאר ברחוב
        delete M.vehicles[req.role];
        ensureRole(M, req.role, null);
        comms.notify(((ROLES[req.role] || {}).name || 'הרכב') + ' מחכה לך כאן', { ms: 2500 });
        M.dirty = true;
      }
    }
    const g = gate();
    if (g) {
      // עצרנו ליד מי שמדברים איתו — יוסף יוצא מהרכב לבד (פעם אחת; אחר כך E)
      if (g.need === 'foot' && M.st.autoExit && pos.vid && Math.abs(pos.kmh) < 4) { M.st.autoExit = false; try { api('player').exit(); } catch { /* */ } }
      return;
    }
    if (M.st._pendSay) { M.st._pendSay = false; say(M, s.say); }
    if (s.sayAt && s.type !== 'follow' && !OWN_SAY.has(s.type)) sayAtTick(s);
    if (s.timeLimit && s.type !== 'deliver') {
      if (!M.st._half && M.stepT >= s.timeLimit / 2) { M.st._half = true; if (s.onHalfTime) say(M, s.onHalfTime); }
      if (M.stepT > s.timeLimit) return finish(false, 'time');
    }
    M.st._act = (M.st._act || 0) + dt; // זמן פעיל בשלב (בלי ההמתנה לרכב)
    const r = H.tick(M, s, M.st, E, dt);
    if (r === 'done') completeStep();
    else if (r && r.fail) finish(false, r.fail);
  }

  const BASE_EVENTS = ['vehicle:collision', 'vehicle:airborne', 'vehicle:landed', 'police:wanted', 'police:busted', 'police:escaped', 'audio:voice-start', 'audio:voice-end'];
  function onEvent(type, e) {
    comms.event(type, e); // סוף קול, מכה חזקה, משטרה
    scenes.event(type, e);
    const p = pos || readPos();
    if (type === 'vehicle:airborne' || type === 'vehicle:landed') side.event(type, e, p);
    if (type === 'vehicle:despawned') { trafficAi.delete(e.vid); typesCache = null; }
    if (type === 'vehicle:destroyed' && M && missionVids(M).includes(e.vid)) M.wrecked = e.vid;
    // "נתפסת" באמצע משימה (R5-08) — המשימה נכשלת עם "נסה שוב" (שלב מרדף מטפל בזה בעצמו)
    if (type === 'police:busted' && M && M.step && M.step.type !== 'chase') { finish(false, 'busted'); return; }
    if (M && M.step && !M.introWait) {
      const H = HANDLERS[M.step.type] || {};
      if (H.event) H.event(M, M.step, M.st, E, type, e);
    }
  }

  // ---------- api ----------
  function listAll() {
    const out = [];
    const avail = new Set([...storyAvail, ...offers].map((a) => a.id));
    for (const d of defs.values()) {
      const status = done.has(d.id) ? 'done' : M && M.id === d.id ? 'active' : avail.has(d.id) ? 'available' : 'locked';
      out.push({ id: d.id, title: d.title, chapter: d.chapter || 0, status, giver: d.giver || null, startPoi: typeof d.start.at === 'string' ? d.start.at : null, kind: d.kind });
    }
    for (const o of offers) if (!defs.has(o.id)) out.push({ id: o.id, title: o.def.title, chapter: 0, status: M && M.id === o.id ? 'active' : 'available', giver: o.def.giver || null, startPoi: typeof o.def.start.at === 'string' ? o.def.start.at : null, kind: o.kind });
    return out;
  }

  const publicApi = {
    list: listAll,
    // הפעולות האמיתיות (בדיקות): מה ביד, מה ברכב, מה הונח, התנוחה של יוסף, יומן הפעולות
    realState: () => realState(E),
    // r8-clear: מה עושים עכשיו ואיפה — למי ששואלים אותו בתוך מבנה (city/rooms/kit_run.js), ולבדיקות
    guide: () => (M && M.step && !M.introWait ? { stepId: M.step.id, objective: currentObjective(), answer: guide.answer(), point: guide.point(), where: guide.where(), near: guide.near() } : null),
    available: () => [...storyAvail, ...offers].map((a) => ({ id: a.id, poi: typeof a.def.start.at === 'string' && !a.resume ? a.def.start.at : null, x: a.at ? a.at.x : null, z: a.at ? a.at.z : null, title: a.def.title, kind: a.kind })),
    festival: festInfo, // ההופעה בכיכר (r8-pirchei): מה קורה בה עכשיו, או null
    // r9-mygarage: למה אי אפשר להזמין עכשיו רכב משלך (economy/summon.js), או null. vid — הרכב עצמו, אם הוא כבר בחוץ
    carRule(vid) {
      if (!M) return null;
      if (vid && Object.values(M.vehicles).includes(vid)) return 'הרכב הזה תפוס עכשיו במשימה';
      if (npcConv || director() || (M.st && (M.st.cine || M.st.seq || M.st.stgLock))) return 'עוד רגע: קודם מסיימים כאן, ואז הזמן את הרכב';
      const q = M.step && !M.introWait ? requirement(M.step, M.st) : null; if (!q) return null;
      if (q.role || q.boat || q.vid) return 'בשלב הזה של המשימה נוסעים ב' + String((q.role && (ROLES[q.role] || {}).name) || q.name || 'רכב מסוים').replace(/^ה(?=.)/, '') + '. אחריו אפשר להזמין את שלך';
      return null;
    },
    /** למה אי אפשר לנסוע עכשיו במונית (systems/taxi), או null: סצנה, שעון שרץ, ליווי ומרדף, ושלב שמביאים בו רכב או מטען */
    taxiRule() {
      if (!M) return null;
      if (npcConv || director() || (M.st && (M.st.cine || M.st.seq || M.st.stgLock))) return 'עוד רגע: קודם מסיימים כאן, ואז מזמינים מונית';
      if (!M.step || M.introWait) return null; const H = HANDLERS[M.step.type] || {}, t = M.step.type;
      if (/^(deliver|tow_story|g_load|g_haul|g_tow|wheelchair|ch3_ride|rescue)$/.test(t)) return 'בשלב הזה של המשימה מביאים רכב או מטען. מסיימים אותו, ואז מזמינים מונית';
      if (/^(race|chase|follow|tail|escort|g_chase|g_convoy|g_parade|boat_escape|mall_escape|port_sneak|dock_sneak)$/.test(t)) return 'באמצע ' + (/race/.test(t) ? 'מירוץ' : 'המשימה הזאת') + ' אי אפשר לעלות על מונית. מסיימים, ואז מזמינים';
      if ((H.timeLeft && asked(H, 'timeLeft', M.step) != null) || M.step.timeLimit) return 'השעון של המשימה רץ. מסיימים את השלב, ואז מזמינים מונית';
      const q = requirement(M.step, M.st); if (q && (q.role || q.boat || q.vid)) return 'בשלב הזה של המשימה נוסעים ב' + String((q.role && (ROLES[q.role] || {}).name) || q.name || 'רכב מסוים').replace(/^ה(?=.)/, '') + '. אחריו אפשר להזמין מונית';
      return null;
    },
    active() {
      if (!M) return null;
      if (!M.step) {
        // הפתיח עוד מתנגן (השלב הראשון — שיחה — מחכה לו)
        const s0 = M.def.steps[Math.max(0, M.index)] || M.def.steps[0];
        return { id: M.id, index: Math.max(0, M.index), stepId: s0.id, title: M.def.title, objective: M.def.title, target: null, t: Math.round(M.t * 100) / 100, type: s0.type, intro: true, scene: !!npcConv || director(), locked: npcConv || director() ? sceneN : 0, ...(M.def.card === false ? { card: false } : null) };
      }
      const H = HANDLERS[M.step.type] || {};
      const tl = H.timeLeft ? asked(H, 'timeLeft', M.step) : M.step.timeLimit ? Math.max(0, M.step.timeLimit - M.stepT) : null;
      const out = { id: M.id, index: M.index, stepId: M.step.id, title: M.def.title, objective: currentObjective(), target: currentTarget(), t: Math.round(M.t * 100) / 100, type: M.step.type };
      if (ctx.test && M.step.type === 'race' && out.target) out.line = raceLine(out.target); // לשחקן האוטומטי: הקו שרואים במפה
      if (tl != null) out.timeLeft = Math.round(tl * 10) / 10;
      const g = M.introWait ? null : gate();
      if (g && !g.far) { out.need = g.need; if (g.vid) out.needVid = g.vid; }
      else if (!g && farS && farS.m === M && farS.vid && /^היכנס לרכב/.test(out.objective)) { out.need = 'vehicle'; out.needVid = farS.vid; }
      if (M.introWait) out.intro = true;
      if (npcConv || director()) { out.scene = true; out.locked = sceneN; }
      else if (M.st && M.st.cine) out.scene = true; // מצלמה על גילוי (inspect) — הכרטיס מחכה
      else if (M.st && M.st.stgLock) out.locked = M.st.stgLock; // שלב של פרק שנועל בכוונה: מספר שעולה כל עוד הוא מתקדם
      if (H.keys && !M.introWait) { const k = H.keys(M, M.step, M.st, E); if (k) out.keys = k; } // שורת המקשים של השלב (ui/help)
      if (M.step && M.step.quiet) out.quiet = true; // רגע של סיפור: הצעות של המקום (כרטיס לרכבל) מחכות
      if (M.def.card === false) out.card = false;
      if (M.st && M.st.phase) out.phase = M.st.phase;
      if (M.st && M.st.stgLock) out.locked = M.st.stgLock; // במה שנועלת שליטה בכוונה (player/rescue.js)
      return out;
    },
    start: (id, opts = {}) => start(id, opts),
    roadEnv: () => env(), // רשת הכבישים והמים — להפתעות הדרך (life/road.js), בלי לבנות אותה פעמיים
    // תקציר המשימה לכרטיס ההוראות (ui/help): בלי id — המשימה הפעילה. קריאה בלבד
    brief(id) {
      let def = null;
      if (!id || (M && M.id === id)) def = M ? M.def : null;
      if (!def && id) { const o = offers.find((x) => x.id === id); def = defOf(id) || (o && o.def) || null; }
      if (!def) return null;
      // שלב עם שעון לפי הדרך: בכרטיס — אותו זמן שעל המסך
      const cur = M && M.def === def ? M : null, d2 = def.steps && def.steps.some((q) => q && q.timePer) ? { ...def, steps: def.steps.map((q, k) => (cur && cur.step && cur.index === k ? cur.step : timed(q))) } : def;
      const b = missionBrief(d2, { placeName });
      if (M && M.def === def) { b.active = true; b.index = Math.max(0, M.index); }
      return b;
    },
    advance() { if (!M || !M.step) return false; if (M.introWait) { comms.cancel(M.id); M.introWait = false; enterStep(M.index < 0 ? 0 : M.index); return true; } completeStep(); return true; },
    complete() { if (!M) return; exitStep(true); finish(true); },
    fail: (reason) => finish(false, reason || 'fail'),
    inScene: () => !!(scenes && scenes.active()), // סצנה של מנוע הסצנות פעילה (player/rescue.js)
    speaking: () => comms.current(), // השורה שנשמעת או כתובה עכשיו (גם בלי הקלטה) — לבודקים
    abort: () => abort(false),
    trigger(name, payload) {
      if (name === 'start' || name === 'G') return pressG();
      if (name === 'retry') return doRetry();
      if (name === 'interact' || name === 'photo' || name === 'E') return pressE();
      if (!M || !M.step) return false;
      const H = HANDLERS[M.step.type] || {};
      if (name === 'skip') {
        if (H.skip && H.skip(M, M.step, M.st, E)) return true;
        if (scenes.active()) return scenes.skipAll();
        if (M.step.type === 'talk') { comms.cancel(M.id); M.st.finished = true; M.st.waitInteract = false; return true; }
        return false;
      }
      if (name === 'restart' && ctx.test) return restartStep(payload); // tests/missions/restart.mjs: 'start' — מתחילת השלב
      if (name === 'force' && ctx.test) { completeStep(); return true; }
      if (H.manual && H.manual(M, M.step, M.st, E, name, payload)) return true;
      return false;
    },
    register(def) {
      if (!def || !def.id || !Array.isArray(def.steps) || !def.steps.length) return false;
      const d = normalizeDef(def);
      defs.set(d.id, d); seqN = -1;
      return true;
    },
    isDone: (id) => done.has(id),
    // סיבה לא לישון עכשיו: באמצע משימה של ערב או לילה (m23: "עוד הלילה" המשיך ב-05:36 של מחר). null — אפשר
    noSleep: () => (M && defs.has(M.id) && /^(evening|night|midnight)$/.test(M.def.start.time || '') ? `קודם מסיימים את "${M.def.title}" — זה קורה עוד הלילה` : null),
    progress: () => ({ chapter, done: [...done], flags: { ...flags } }),
    flag: (name) => flags[name],
    groupOpen, pickStory, // פרק 9: הציורים הפתוחים, ובחירה באחד
    setFlag,
    jobs: () => side.jobs(),
    escapeRooms: () => rooms9.list(), // חדרי הבריחה הפתוחים: מצב, קושי, כוכבים ומקום (לרשימה בטלפון)
    // מה המשימה הבאה בסיפור: {id, title, state: 'ready'|'soon'|'money', call, x, z, place, text} | null
    storyNext() { const n = storyNext(); return n ? { ...n, text: storyNextText(n) } : null; },
    // יומן רב־החובל (journal_hint.js): המצב לטלפון, ורמז בקנייה לדף הבא
    journal: () => side.journal(),
    photosDone: () => side.photosDone(),
    tally: () => side.tally(), racesWon: () => side.racesWon(),
    journalHint: () => side.journalHint(),
    journalMap: () => side.journalMap(),
    startJob(id) {
      const def = side.defForJob(id);
      if (!def || M || cutting) return false; // באמצע מעבר של הסיפור — הוא קודם
      return start(def.id, { def, force: true });
    },
  };

  // ---------- שמירה ----------
  function save() {
    return {
      v: 1, done: [...done], flags: { ...flags }, chapter,
      readyIn: Object.fromEntries(Object.entries(readyAt).map(([k, v]) => [k, Math.round((t - v) * 10) / 10])),
      resume: { ...resume, ...(M && M.ckpt ? { [M.id]: M.ckpt.index } : {}) },
      announced: [...announced],
      job: M && (M.def.kind === 'job' || M.def.kind === 'race' || M.def.kind === 'photo') ? M.def.title : undefined, // לא נשמרת — אומרים זאת בטעינה
      later: later.map((x) => ({ left: Math.round(x.left), owner: x.owner, a: x.a })),
      side: side.save(),
      crew: crew ? crew.save() : null,
      guard: guard.save(),
      left: leftSave(), amb: ambientSave(), // מה שהונח ונתלה, והפסטיבל שבכיכר
    };
  }
  // סיפורי צד שהוצאו מהמשחק (ss_feast_*) ונשארו בשמירה: מתעלמים מהם, גם אם השמירה נעשתה באמצע אחד מהם
  function known(s) {
    const gone = (k) => String(k).startsWith('ss_feast_'), list = (a) => (Array.isArray(a) ? a.filter((k) => !gone(String(k).replace(/^offer:/, ''))) : a);
    const obj = (o) => (o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k]) => !gone(k))) : o);
    return { ...s, done: list(s.done), announced: list(s.announced), flags: obj(s.flags), resume: obj(s.resume), readyIn: obj(s.readyIn), later: Array.isArray(s.later) ? s.later.filter((x) => !(x && gone(x.owner))) : s.later };
  }
  let loading = false;
  function load(s) {
    if (!s) return;
    s = known(s);
    part('תפאורה', ambientReset);
    part('משטרה', () => policeBack(null));
    policeSync = true;
    // CH2-C01: טעינה באמצע שלב (ספירה במירוץ, התקנה במוסך, שיחה) — יציאה מסודרת מהשלב (exit מחזיר את השליטה)
    // abort — כמו הפסקה רגילה: גם המאזינים האחרים יודעים שהמשימה נגמרה (משטרה "רכה", הדרכה, כרטיס ההוראות, המשלוח שביד)
    lapse = null; // השעה של השמירה כבר נטענה — abort לא מחזיר את השעון
    loading = true; part('הפסקה לפני טעינה', () => { if (M) abort(true); }); M = null; loading = false; // הממשק לא כותב "המשימה הופסקה": היא ממשיכה מהשמירה
    sceneryReset();
    part('נסה שוב', dropRetry); // חלון "לנסות שוב?" שנשאר מלפני הטעינה
    part('שיחות', () => comms.reset());
    part('דמויות', npcStop);
    { const P = api('player'); if (P && typeof P.setControlEnabled === 'function') P.setControlEnabled(true); }
    done.clear(); stepFails.clear();
    for (const id of Array.isArray(s.done) ? s.done : []) done.add(id);
    for (const k of Object.keys(flags)) delete flags[k];
    Object.assign(flags, s.flags || {});
    chapter = Number(s.chapter) || 0;
    for (const k of Object.keys(readyAt)) delete readyAt[k];
    for (const [k, v] of Object.entries(s.readyIn || {})) if (Number.isFinite(v)) readyAt[k] = t - v;
    for (const k of Object.keys(resume)) delete resume[k];
    Object.assign(resume, s.resume || {});
    announced.clear();
    for (const a of Array.isArray(s.announced) ? s.announced : []) announced.add(a);
    part('עבודות', () => side.load(s.side));
    part('סיפורי הצד', () => sides.reset());
    part('חדרי בריחה', () => rooms9.reset());
    crewSafe(() => crew.load(s.crew));
    retry = null;
    lapse = null;
    if (cutting) { cutting = null; api('ui').fade(false, 200); }
    clkWant = null; // השמירה יכולה להכיל שעון איטי של משימה — נקבע מחדש בצעד הבא
    later.length = 0;
    for (const x of s.later || []) if (x && x.a && x.a.do) later.push({ left: Number(x.left) || 0, owner: x.owner || '', a: x.a });
    if (typeof s.job === 'string') later.unshift({ left: 2, owner: '', a: { do: 'toast', text: `"${s.job}" לא נשמרה באמצע — אפשר להתחיל שוב מהטלפון, ב"צוות טורבו"` } });
    part('מעברים', () => flow.reset());
    part('נקודת ביניים', () => guard.load(s.guard));
    part('מה שהונח', () => leftLoad(E, s.left)); ambientLoad(s.amb);
    goals.resume();
    part('זמינות', refreshAvailability);
  }

  function snapshot() {
    return {
      active: M ? { id: M.id, index: M.index, stepId: M.step ? M.step.id : null, type: M.step ? M.step.type : null, phase: M.st && M.st.phase ? M.st.phase : null, intro: M.introWait } : null,
      done: done.size, chapter,
      available: [...storyAvail, ...offers].map((a) => a.id),
      retry: retry ? retry.id : null,
      comms: comms.pending(),
      side: side.snapshot(), sides: ctx.test ? sides.state() : undefined,
      crew: crew ? crew.snapshot() : null,
      flow: flow.state(), goals: goals.state(),
      guard: guard.snapshot(),
      soft: softErrs.size ? Object.fromEntries(softErrs) : undefined, // שגיאות שנבלעו לפי חלק (אמור להיות ריק)
      ms: Math.round(stats.ms * 1000) / 1000,
      avgMs: stats.n ? Math.round((stats.sum / stats.n) * 1000) / 1000 : 0, // ממוצע אמיתי של כל הצעדים (ms — החלקה של ~50 האחרונים)
      maxMs: Math.round(stats.max * 100) / 100,
    };
  }

  // מה לצייר בתלת־ממד (markers3d.js)
  function visuals() {
    if (scenes.active()) return { starts: [], target: null, next: null, items: [], pages: [], sparks: [], ramps: [] }; // בסצנה — בלי סימונים מעל הראש
    const p = pos || readPos();
    const out = { starts: [], target: null, next: null, items: [], pages: side.visiblePages(p, 160), sparks: side.visiblePages(p, 650), ramps: side.visibleRamps(p, 260) };
    if (!M) {
      { const w = festGuide(); if (w) out.starts.push({ ...w, kind: 'side', color: '#ffcf5a' }); } // ערב הופעה: אל הבמה
      for (const a of [...storyAvail, ...offers]) if (a.at && Math.abs(a.at.x - p.x) < 900 && Math.abs(a.at.z - p.z) < 900) {
        out.starts.push({ x: a.at.x, z: a.at.z, title: a.def.title, kind: a.kind, color: a.kind === 'story' ? chapterColor(a.def.chapter) : a.kind === 'race' ? '#f2a33a' : a.kind === 'photo' ? '#f4f4f0' : a.color || (a.kind === 'side' ? '#c58af0' : '#3ccf8e') });
      }
    } else if (M.step && !M.introWait) {
      const tg = currentTarget();
      const gt = gate();
      if (tg && (!gt || gt.far)) out.target = { ...tg, checkpoint: M.step.type === 'race' && !M.step.drift };
      else if (tg) out.target = { ...tg, vehicle: true };
      const H = HANDLERS[M.step.type] || {};
      const nx = asked(H, 'next', M.step);
      if (nx) out.next = nx;
      if (H.extra) out.items = asked(H, 'extra', M.step) || [];
      // רמפה של שלב קפיצה בסיפור — תמיד נראית בזמן המשימה, בלי קשר לפתיחת הקפיצות (CH3-F-03; m14 פותח אותן רק בסוף)
      if (M.step.type === 'stunt' && M.st && M.st.ramp && !out.ramps.some((r) => r.ramp === M.st.ramp)) out.ramps = out.ramps.concat([{ ramp: M.st.ramp, story: true }]);
    }
    return out;
  }

  // לבדיקות של סיפורי הצד (tests/missions/side_play.mjs)
  if (ctx.test) Object.assign(publicApi, {
    _room: () => { const H = M && M.step && HANDLERS[M.step.type]; return H && H.botState && !M.introWait ? H.botState(M.step, M.st) : null; },
    _sides: () => sides.state(), _rooms9: () => rooms9.state(), _sideSpot: (id) => sides.spot(id), _sideMark: (k) => sides.mark(k),
    // כל סוג שלב וכל סימן מקוד שמופיעים בנתונים רשומים בבנייה הזאת? (smoke) — חלוקת קבצים שגויה משאירה אותם בחוץ בלי שגיאה
    _stepGaps() {
      const miss = [], all = [...defs.values(), ...sides.defs.values()]; let n = 0;
      for (const d of all) for (const s of d.steps || []) { n++; if (!Object.hasOwn(HANDLERS, s.type)) miss.push(`${s.id}: ${s.type}`); }
      for (const d of sides.defs.values()) for (const w of d.world || []) if (w.code && !sides.hasMark(w.code)) miss.push(`${d.id}.${w.id}: סימן ${w.code}`);
      return { ready: sides.isReady(), stories: all.length, side: sides.defs.size ?? sides.defs.length, steps: n, miss };
    },
    _sideLater(id) { flags[id + '.day'] = -1; }, // לבדיקות: כאילו עבר לילה מאז הסיום
    _doneForTest(ids) { for (const x of ids) done.add(x); refreshAvailability(); },
  });
  if (ctx.test) { publicApi._scenes = scenes; publicApi._comms = comms; publicApi._break = (n) => { testBreak = n; }; } // tests/missions/scenes.mjs · flow.mjs

  // ---------- העמידות: נקודות ביניים, שלב תקוע, דמות תקועה (guard.js) ----------
  const guard = createGuard({
    get M() { return M; }, HANDLERS, E, comms, api, requirement, currentTarget, gate, enterStep, exitStep, completeStep, start, defOf, readPos,
    conv: (v) => (v === undefined ? npcConv : (npcConv = v)), converse: npcConverse,
    scenes, on: (type, fn) => ctx.on(type, fn), emit: (type, e) => ctx.emit(type, e), warn: (...a) => ctx.log(...a),
  });

  return {
    sidesReady: () => { sides.setReady(); refreshAvailability(); },
    api: publicApi, update, onEvent, save, load, snapshot, visuals, refreshAvailability,
    // r2-unstuck: חלון שנסגר לבד כי השחקן זז (150 מ' — למשל המשטרה העבירה אותו לתחנה) או אחרי 20 שנ' — לא מבטל את ההצעה;
    // retryTick מחליט (20 שנ', 400 מ' — ואחרי "נתפסת" בלי מרחק). רק "לא עכשיו" מבטל
    choice(e) {
      if (!e || e.id !== 'missions:retry') return;
      if (e.choice === 0 || e.choice === 'נסה שוב') { doRetry(); return; }
      if (e.expired && (e.reason === 'left' || e.reason === 'timeout')) return;
      retry = null;
    },
    // "הצוות מדבר": אירועי המשחק (index.js מעביר)
    free: () => !cutting && !lapse && !retry && !crewQuiet(), // אין משימה, שיחה, עבודה או קטע (כרטיס השבת)
    crewEvent: (type, e) => crewSafe(() => crew.event(type, e)),
    // לבדיקות
    _debug: { scenes, defs, side, sides, env, place, defOf, comms, crew: () => crew },
  };
}
