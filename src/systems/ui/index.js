// ממשק וטלפון (ui) — המערכת המלאה. החוזה: PLAN.md 12.12; העיצוב: 15.4.
// HUD (hud.js) · מפה מלאה (fullmap.js) · טלפון (phone.js) · תפריטים ובחירה (menus.js) · כתוביות, החשכה, קטע מצולם.
// המפה נבנית מ-world.data() (mapdata.js) וה-GPS — ngraph.path על world.roads (gps.js).
// רק המערכת הזו נוגעת ב-DOM של ה-HUD. מקשים: P/Tab טלפון · M מפה · Esc הפסקה (core) · בתוך חלון: חצים, Enter, Backspace.
// עזרה (help/): שורת מקשים קבועה לפי המצב · F1 — כל המקשים וההוראות (עוצר את המשחק) · כרטיס הוראות בתחילת משימה · J — הכרטיס שוב.
import { ESC } from '../../shared/escape_state.js';
import { AIR } from '../../shared/air_plan.js';
import './ui.css';
import { createPointer } from './pointer.js';
import { h, readTokens, clamp, fmtMoney } from './dom.js';
import { buildMap, drawBase, POI_STYLE, COLOR_PAL, COLOR_NIGHT } from './mapdata.js';
import { createTiles } from './map/tiles.js';
import { dayLabel } from '../../shared/shabbat.js';
import { createGps } from './gps.js';
import { createHud } from './hud.js';
import { createCarNav } from './carnav.js';
import { createFullMap } from './fullmap.js';
import { createCarHall } from './shop/carhall.js';
import { createTuneHall } from './shop/tunehall.js';
import { createPhone } from './phone.js';
import { createSure } from './sure.js';
import { createNewPlaces } from './newplaces.js';
import { collect } from './destinations.js';
import { farmWay } from '../../shared/farm.js';
import { villageWay } from '../../shared/north8.js';
import { carShot } from './apps/car_shot.js';
import { createMenus } from './menus.js';
import { createHelp } from './help/index.js';
import { createPlaces } from './places.js';
import { starText, missionBanner, bustedText } from './police_msg.js';
import { createNews } from './news.js';
import { createPhoto, indoors } from './photo.js';
import { callCar } from './apps/take_car.js';
import { createCamera } from './camera.js';

const TOKENS = ['tc-bg', 'tc-ink', 'tc-mut', 'tc-gold', 'tc-blue', 'tc-ok', 'tc-warn', 'tc-red', 'tc-font', 'tc-font-num', 'ui-police-blue', 'ui-map-gps', 'ui-turq',
  'ui-tone-gold', 'ui-tone-blue', 'ui-tone-red', 'ui-tone-green', 'ui-tone-teal', 'ui-tone-orange', 'ui-tone-pink', 'ui-tone-sand', 'ui-tone-steel'];
const PAL = {
  land: 'land', island: 'island', sea: 'sea', shallow: 'shallow', river: 'river', bld: 'bld', bldEdge: 'bld-edge', casing: 'casing', bridge: 'bridge', rail: 'rail',
  r_highway: 'r-highway', r_avenue: 'r-avenue', r_street: 'r-street', r_lane: 'r-lane', r_dirt: 'r-dirt', gps: 'gps', gpsMission: 'gps-mission',
  d_downtown: 'd-downtown', d_oldtown: 'd-oldtown', d_marina: 'd-marina', d_port_airport: 'd-port_airport', d_sports: 'd-sports', d_hills: 'd-hills', d_suburbs: 'd-suburbs', d_island: 'd-island',
  a_park: 'a-park', a_plaza: 'a-plaza', a_sand: 'a-sand', a_airfield: 'a-airfield', a_runway: 'a-runway', a_taxiway: 'a-taxiway', a_apron: 'a-apron', a_yard: 'a-yard', a_site: 'a-site', a_infield: 'a-infield', a_parking: 'a-parking', a_pier: 'a-pier', a_breakwater: 'a-breakwater',
};
// ברירת מחדל לתדר ולצבע (stations.json דורס) — 8 התחנות (r8)
const STATION_DEFAULT = { kol_turbo: { freq: '101.7', color: '#f2a33a' }, classic: { freq: '89.3', color: '#7aa7d9' }, calm: { freq: '90.7', color: '#4fc3a1' }, choir: { freq: '97.2', color: '#9d8cf0' },
  lollie: { freq: '92.6', color: '#ffb020' }, kids: { freq: '95.8', color: '#ff7ac8' }, english: { freq: '99.4', color: '#ff5a52' }, electronic: { freq: '104.1', color: '#26d9ff' } };
const UNLOCK_NAME = { garage: 'המוסך של טורבו', garage_upgrades: 'השדרוגים במוסך', garage_save: 'השמירה במוסך', phone_app: 'אפליקציית הצוות' };
const FAST_KMH = 50; // מעל זה — שיחה נכנסת בדיבורית, בלי להרים את הטלפון

const FAR_NOTE = /בטלפון|בקשר|בשידור|ברדיו|ברמקול/;
export default function create() {
  let ctx = null;
  let root = null;
  let U = null, newPlaces = null, placeTick = 0; const sureP = createSure();
  let pointer = null, carNav = null, hud = null, fullmap = null, phone = null, menus = null, help = null, places = null, hall = null, tune = null;
  const markers = new Map();
  const listeners = [];
  const st = {
    gps: null, missionTarget: null, gpsCheck: 0, district: null, weather: 'clear', mapPause: false, mapFromPause: false,
    chars: [], charIdx: new Map(), stations: new Map(), chapters: [], lineKinds: new Map(), lineSrc: new Map(), lineNames: new Map(), messages: [],
    call: null, subId: null, subTimer: null, subHold: null, subPx: 0, k: 1, fps: { n: 0, t: 0, v: 0 }, upTap: 0, objective: null, domAge: 1, built: false,
    lastMode: 'play', hudMode: 'on', notifHold: [], perf: { avg: 0, max: 0 }, storyNext: null, storyHead: null,
    extPrompt: null, // ui.prompt של מערכת אחרת (דלת הבית, הטרמינל) — גובר על ההנחיה של תפריט המקום (places.js)
  };
  // כשאין מטרה של משימה — "הבא בסיפור" (missions.storyNext) באותו מקום, או כלום
  // r7: הזמן שנשאר כבר בתגית שליד המטרה — לא פעמיים (והטקסט לא מתחלף כל שנייה)
  const hudObjective = (t) => {
    const act = t && / · \d+:\d\d(?!\d)/.test(t) ? safe('missions', 'active') : null, left = act && act.timeLeft != null ? act.timeLeft : null;
    hud.showObjective(left == null ? t : t.replace(/ · \d+:\d\d(?!\d)/, ''), left);
  };
  const objFallback = () => { if (!hud) return; if (st.storyNext) hud.showObjective(st.storyNext, null, st.storyHead || 'הבא בסיפור'); else hud.hideObjective(); };
  let subEl = null, subWho = null, subSrc = null, subTxt = null, fadeEl = null, fpsEl = null;

  // ===== עזרים =====
  const safe = (id, fn, ...a) => {
    try {
      const A = ctx.api(id);
      return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined;
    } catch { return undefined; }
  };
  const resolveChar = (who) => {
    if (!who) return null;
    if (typeof who === 'object') return who;
    return st.charIdx.get(who) || st.charIdx.get(String(who).trim()) || null;
  };
  const nameOf = (who) => { const c = resolveChar(who); return c ? c.short || c.name : String(who || ''); };
  const pose = () => {
    const p = safe('player', 'position');
    return p && Number.isFinite(p.x) ? p : null;
  };
  // r6-cpu: לפריים — אובייקטים קבועים (בלי הקצאה)
  const EMPTY = Object.freeze({});
  const POSE0 = Object.freeze({ x: 2000, z: 2000, heading: 0, kmh: 0 });
  const fr = { pose: {}, tl: {}, v: {}, hs: {}, get V() { return ctx.api('vehicles'); } };
  const poseNow = () => {
    const P = ctx.api('player');
    let p = null;
    try { p = P && P.positionInto ? P.positionInto(fr.pose) : P && P.position ? P.position() : null; } catch { p = null; }
    return p && Number.isFinite(p.x) ? p : null;
  };
  const specCache = new Map();
  const specOf = (type) => {
    let sp = specCache.get(type);
    if (sp === undefined) { sp = safe('vehicles', 'spec', type) || null; if (sp) specCache.set(type, sp); }
    return sp;
  };
  const time = () => {
    const c = ctx.clock;
    const night = c.phase === 'night' || (c.phase === 'dusk' && c.tod > 19.5) || !!safe('render', 'isNight');
    let district = st.district;
    if (!district) { const p = pose(); const d = p && safe('world', 'district', p.x, p.z); district = d ? d.name : null; }
    return { label: c.label(), tod: c.tod, day: c.day, dayName: dayLabel(c.day, c.tod), weather: st.weather, night, district };
  };
  const stationList = () => {
    const list = safe('audio', 'stations') || [];
    return list.map((s) => ({ ...(STATION_DEFAULT[s.id] || {}), ...(st.stations.get(s.id) || st.stations.get(s.name) || {}), id: s.id, name: s.name }));
  };
  const stationInfo = (id, name) => {
    if (id === 'off') return { id: 'off', name: 'כבוי' };
    return stationList().find((s) => s.id === id) || { id, name, ...(STATION_DEFAULT[id] || {}), ...(st.stations.get(id) || st.stations.get(name) || {}) };
  };

  // ===== GPS וסמנים =====
  function setGps(target, opts = {}) {
    if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.z)) {
      const had = !!st.gps;
      if (opts.user && st.gps && !st.gps.user && st.gps.mission) return false; // ביטול במפה לא מוחק את יעד המשימה
      st.gps = null;
      if (had) ctx.emit('ui:gps', { target: null });
      fullmap && fullmap.markDirty();
      return true;
    }
    const p = pose() || { x: target.x, z: target.z };
    let r = null;
    const via = target.via || null; // הנקודה בכביש שלפני הדלת (destinations.js): המסלול נגמר שם, והיעד נשאר הדלת
    if (Array.isArray(target.pts) && target.pts.length > 1) r = { pts: target.pts, len: target.pts.reduce((l, q, i, A) => l + (i ? Math.hypot(q[0] - A[i - 1][0], q[1] - A[i - 1][1]) : 0), 0) }; // קו מוכן (מירוץ)
    else if (U.gpsEngine) {
      const fw = farmWay(p, target) || villageWay(p, target), inside = fw && fw.tail && !fw.via;
      try { r = inside ? { pts: [[p.x, p.z]] } : U.gpsEngine.route((fw && fw.from) || p, (fw && fw.via) || via || target); } catch { r = null; }
      if (fw && r && !r.straight) { r = { pts: [...(fw.head || []), ...r.pts, ...(fw.tail || [])] }; r.len = U.gpsEngine.length(r.pts); }
    }
    if (!r) r = { pts: [[p.x, p.z], [target.x, target.z]], len: Math.hypot(target.x - p.x, target.z - p.z), straight: true };
    st.gps = { x: target.x, z: target.z, via, user: !!opts.user, mission: !!opts.mission, label: opts.label || target.label || null, pts: r.pts, len: r.len, straight: !!r.straight };
    ctx.emit('ui:gps', { target: { x: Math.round(target.x * 10) / 10, z: Math.round(target.z * 10) / 10 } });
    fullmap && fullmap.markDirty();
    return !r.straight;
  }
  function checkGps() {
    const g = st.gps;
    const p = pose();
    if (!g || !p) return;
    if (Math.hypot(g.x - p.x, g.z - p.z) < 28) {
      if (g.user) { setGps(null); hud.toast('הגעת ליעד', { kind: 'ok', icon: 'pin' }); }
      return;
    }
    if (!U.gpsEngine) return;
    const d = U.gpsEngine.distTo(g.pts, p.x, p.z);
    // r6-cpu: חישוב מסלול מחדש (A* על כל העיר) — לכל היותר פעם ב-2.5 שנ׳ (בדיקה ידנית — כמו קודם, בכל בדיקה)
    if (d.d > 45) { const now = performance.now(); if (((ctx.sync ?? U.test) && !(ctx.params && ctx.params.has('run'))) || now - (st.rerouteAt || -1e9) >= 2500) { st.rerouteAt = now; setGps({ x: g.x, z: g.z, via: g.via }, g); } }
    else if (d.i > 0) { g.pts = [[p.x, p.z]].concat(g.pts.slice(d.i + 1)); g.len = U.gpsEngine.length(g.pts); }
  }
  const allMarkers = () => {
    const out = [];
    for (const [id, m] of markers) out.push({ id, ...m });
    if (st.missionTarget && !out.some((m) => Math.hypot(m.x - st.missionTarget.x, m.z - st.missionTarget.z) < 8)) out.push({ id: '__mission', kind: 'mission', icon: 'target', ...st.missionTarget });
    if (st.gps && !out.some((m) => Math.hypot(m.x - st.gps.x, m.z - st.gps.z) < 8)) out.push({ id: '__gps', kind: 'gps', x: st.gps.x, z: st.gps.z, label: st.gps.label, color: st.gps.mission ? U.pal.gpsMission : U.pal.gps });
    return out;
  };

  // מוסך טורבו גדל (growth): המוסך עובר למתחם (garage_turbo) והסניף נוסף (turbo_branch) — מעדכנים את המפה מ-world.pois
  function syncGrowthPois() {
    if (!U || !U.map || !U.map.pois) return false;
    const W = ctx.api('world');
    for (const id of ['garage_turbo', 'turbo_branch']) {
      const p = W && W.poi ? W.poi(id) : null;
      const i = U.map.pois.findIndex((q) => q.id === id);
      if (!p) { if (i >= 0 && id !== 'garage_turbo') U.map.pois.splice(i, 1); continue; }
      const rec = { ...(i >= 0 ? U.map.pois[i] : {}), id, name: p.name, x: p.x, z: p.z, ...(POI_STYLE[id] || POI_STYLE.garage_turbo) };
      if (i >= 0) U.map.pois[i] = rec; else U.map.pois.push(rec);
    }
    if (fullmap) fullmap.markDirty();
    return true;
  }

  // r9-home: הבית של השחקן (home, ‏player_home) — במפה המלאה, במיני־מפה ובמפה בטלפון ("הבית שלי"). world.json לא כולל אותו
  function addHomePoi() {
    if (!U || !U.map || !U.map.pois) return false;
    if (!U.map.pois.some((q) => q.id === 'air_center')) U.map.pois.push({ id: 'air_center', name: 'טורבו אוויר — מסוקים, מטוסים ובית ספר לטיסה', x: AIR.doorN.x, z: AIR.doorN.z - 8, ...(POI_STYLE.air_center || POI_STYLE.player_home) }); // r5-air-shop
    // r5-fly: מועדון הטיסה — שם מחכים המסוק והמטוס (בקצה המזרחי של שדה התעופה)
    try {
      const q = ctx.api('vehicles').air.pad('airport_heli');
      if (q && !U.map.pois.some((r) => r.id === 'air_club')) U.map.pois.push({ id: 'air_club', name: 'מועדון הטיסה — מסוק ומטוס קל', x: q.x + 18, z: q.z, icon: 'plane', tone: 'gold', big: true, short: 'טיסה' });
    } catch { /* vehicles בגיבוי */ }
    const p = safe('home', 'poi');
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return false;
    // r3-home8: "הבית שלי" (בית השחקן) + בית השכן (סמל אחר)
    const all = safe('home', 'pois') || [p];
    for (const q of all) {
      if (!q || !Number.isFinite(q.x) || !Number.isFinite(q.z)) continue;
      const mine = q.id === 'player_home';
      const rec = { id: q.id, name: mine ? 'הבית שלי' : q.name, x: q.x, z: q.z, ...(POI_STYLE[q.id] || POI_STYLE.player_home) };
      const i = U.map.pois.findIndex((r) => r.id === q.id);
      if (i >= 0) U.map.pois[i] = rec; else U.map.pois.push(rec);
    }
    if (fullmap) fullmap.markDirty();
    return true;
  }

  // המקומות של הדיג (fishing.mapPois — אחרי שהדיג עלה)
  function addFishPois() {
    if (!U || !U.map || !U.map.pois) return false;
    for (const q of safe('fishing', 'mapPois') || []) {
      const rec = { id: q.id, name: q.name, x: q.x, z: q.z, icon: 'fish', tone: 'teal' };
      const i = U.map.pois.findIndex((r) => r.id === q.id);
      if (i >= 0) U.map.pois[i] = rec; else U.map.pois.push(rec);
    }
    if (fullmap) fullmap.markDirty();
    return true;
  }

  // ===== הודעות הטלפון =====
  function addMessage(from, text, { me = false, read = false } = {}) {
    const c = resolveChar(from);
    const m = { from: c ? c.id : String(from || 'client'), name: c ? c.short || c.name : String(from || ''), text: String(text || ''), t: ctx.clock.label(), read, me };
    st.messages.push(m);
    if (st.messages.length > 240) st.messages.splice(0, st.messages.length - 240);
    return m;
  }
  const threads = () => {
    const by = new Map();
    for (const m of st.messages) {
      let t = by.get(m.from);
      if (!t) { t = { from: m.from, name: m.name, last: m, unread: 0, i: 0 }; by.set(m.from, t); }
      t.last = m;
      t.i = st.messages.indexOf(m);
      if (!m.read && !m.me) t.unread++;
    }
    return [...by.values()].sort((a, b) => b.i - a.i);
  };

  // ===== כתוביות =====
  function subtitle(who, text, ms = 3000, src) {
    if (!subEl) return;
    clearTimeout(st.subTimer);
    clearTimeout(st.subHold);
    if (!text) { subOff(); return; }
    const n = who ? nameOf(who) : '';
    subWho.textContent = n;
    subWho.style.display = n ? '' : 'none';
    subSrc.textContent = src || '';
    subSrc.style.display = src ? '' : 'none';
    subTxt.textContent = text;
    subEl.classList.add('on');
    subSpace();
    if (ms > 0) st.subTimer = setTimeout(subOff, ms);
  }
  // הלוח לא יורד בין משפט למשפט באותה שיחה, ולא נוחת על הכתובית בזמן שהיא נמוגה
  function subOff() { subEl.classList.remove('on'); clearTimeout(st.subHold); st.subHold = setTimeout(subSpace, 700); }
  // כמה מקום הכתובית תופסת מתחתית המסך (פיקסלים, 0 בלי כתובית) — ‎--tc-sub-top‎ על שכבת ה-HUD: לוחות שיושבים באותו מקום
  // (הדיג, הסירה) עולים מעליה. המידות של ‎.subs‎ הן לפני ה-zoom של הממשק, ולכן כפול k
  // נמדד אחרי הציור הבא: מדידה באותו רגע שבו הכתובית נכתבת מכריחה את הדפדפן לפרוס את כל הדף באמצע הפריים (בכל שורה של שיחה)
  let subAsk = false;
  function subSpace() { if (!subAsk) { subAsk = true; requestAnimationFrame(() => setTimeout(measureSub, 0)); } }
  function measureSub() {
    subAsk = false;
    const cs = subEl.classList.contains('on') ? getComputedStyle(subEl.parentNode) : null;
    const px = cs ? Math.ceil((parseFloat(cs.bottom) + parseFloat(cs.height)) * st.k) || 0 : 0;
    if (px !== st.subPx) { st.subPx = px; ctx.el.hud.style.setProperty('--tc-sub-top', px + 'px'); }
  }

  // כתובית של שיחה — רק בדיבורית. כשהכרטיס בטלפון מוצג הוא כבר מראה את המשפט (R5-20: לא פעמיים בבת אחת)
  // הקול התחיל = ענו: הטקסט שחיכה לסוף הצלצול מופיע (בטלפון ובדיבורית)
  function callLive() {
    if (st.call && !st.call.hands) phone.answer();
    const w = st.ringSub; if (!w) return;
    st.ringSub = null; clearTimeout(w.t); if (st.call) callSub(w.who, w.text, w.ms);
  }
  function callSub(who, text, ms) {
    st.callNow = { who, text, end: performance.now() + ms };
    if (st.call && !st.call.hands && phone.isOpen) return;
    subtitle(who, text, ms, st.callSrc || 'בטלפון');
  }
  // שיחה בטלפון שהתחילה בעמידה, והשחקן התחיל לנסוע — עוברים לדיבורית (כרטיס קטן)
  function callToHands() {
    const c = st.call;
    if (!c || c.hands) return;
    c.hands = true;
    phone.dropCall(c.byPhone);
    hud.setHandsfree(c.caller, nameOf(c.caller), (performance.now() - c.t0) / 1000);
    // באמצע משפט: הוא היה כתוב רק על הטלפון שירד — ממשיכים אותו בכתובית
    const n = st.callNow, left = n ? n.end - performance.now() : 0;
    if (left > 300 || (n && n.live)) subtitle(n.who, n.text, Math.max(left, 2500), st.callSrc || 'בטלפון'); // live — הקול עוד נשמע (גם אם המשחק מקרטע); סוף הקול מוריד אותה
  }

  // סצנה מתחילה על מסך נקי: כל מי שמדליק מצב סצנה (data-hud='cine' — מנוע הסצנות, הבמות של כל הפרקים, ui.cine) מגיע לכאן.
  // שיחה שעוד נשמעת ממשיכה בכתובית בלבד, והטלפון יורד מיד: קודם, אחרי שיחה שנגמרה הוא נשאר עוד שנייה על הסצנה (m25.02)
  const inScene = () => st.cine || st.scene || st.hudMode === 'cine' || (!!root && root.dataset.hud === 'cine');
  // הסצנה נגמרה ומצב הסצנה נשאר (player/rescue.js): הממשק חוזר, וכל מי שהדליק מאפס את המונה שלו ('tc-scene-off')
  function sceneOff() {
    st.cine = st.scene = false;
    root.dispatchEvent(new Event('tc-scene-off'));
    if (safe('core', 'mode') === 'play' && !fullmap.isOpen) setHudMode('on'); else if (root.dataset.hud === 'cine') root.dataset.hud = '';
  }
  function watchScene() {
    let was = false;
    new MutationObserver(() => { const now = root.dataset.hud === 'cine'; if (now && !was) { callToHands(); if (phone.isOpen) phone.close(); } was = now; }).observe(root, { attributes: true, attributeFilter: ['data-hud'] });
  }

  // ===== שיחות (קבוצת שורות call מהסיפור, או phoneMessage עם app:'call') =====
  // מתקשר בלי כרטיס משלו (צפורה, הדייג) מקבל את הכרטיס הכללי עם השם שלו; "לקוח" סתם — מי שאין לו שם
  const named = (c) => !!c && (c.id !== 'client' || c.name !== (resolveChar('client') || {}).name);
  const callerOf = (c, who) => (c && c.id !== 'yosef' ? c : !c && who && who !== 'client' ? { ...resolveChar('client'), name: String(who), short: String(who) } : null);
  function callLine(who, text, ms) {
    const c = resolveChar(who);
    const p = pose();
    const fast = p && Math.abs(p.kmh || 0) > FAST_KMH;
    if (!st.call) {
      // שורה של יוסף בלי שיחה פתוחה — ממשיכה את השיחה האחרונה (זאב...), לא "לקוח" (R5-12)
      const peer = st.callPeer && performance.now() - st.callPeer.t < 8000 ? st.callPeer.c : null; st.callPeer = null;
      const recentRec = st.lastCaller && performance.now() - st.lastCaller.t < 30000 ? st.lastCaller : null;
      const recent = recentRec ? recentRec.c : null;
      const caller = callerOf(c, who) || peer || recent || resolveChar('client');
      // ברכב בתנועה — דיבורית (כרטיס קטן; הטקסט בכתובית) כדי לא לכסות את מד המהירות ואת הכביש. ברכב עומד — בטלפון,
      // ואם מתחילים לנסוע באמצע השיחה היא עוברת לדיבורית (callToHands)
      const inCar = !!safe('player', 'vehicle') && !!p && Math.abs(p.kmh || 0) > 5;
      // הפתיחה: השיחה הראשונה של זאב בדיבורית, יוסף כבר הולך. והמשך של אותה שיחה (שורה שהגיעה אחרי הפסקה) — באותו מצב כמו קודם
      const same = recentRec && (!c ? !who || who === 'client' || who === recentRec.c.name : c.id === 'yosef' || c.id === recentRec.c.id);
      const prefer = performance.now() < (U.handsUntil || 0) || !!(same && recentRec.hands);
      st.call = { caller, t0: performance.now(), hands: fast || inCar || prefer || st.cam || menus.isOpen || inScene() /* באמצע סצנה — כתובית בלבד, בלי טלפון על המסך */ || ctx.api('core') && safe('core', 'mode') !== 'play' && !ctx.test, endT: null, byPhone: false };
      if (st.call.hands) hud.setHandsfree(caller, nameOf(caller), 0);
      else { st.call.byPhone = !phone.isOpen; phone.open('call'); phone.startCall(caller, caller ? caller.name : 'מספר לא מזוהה', st.callOut); st.callOut = false; }
    } else if (!named(st.call.caller) && callerOf(c, who)) { st.call.caller = callerOf(c, who); if (st.call.hands) hud.setHandsfree(st.call.caller, nameOf(st.call.caller), (performance.now() - st.call.t0) / 1000); else phone.callName(st.call.caller, st.call.caller.name); }
    else if (c && c.id !== 'yosef' && c.id !== 'client' && c.id !== st.call.caller.id) {
      // דובר אחר על אותו קו (ריבי מיד אחרי גדעון, לפני שהכרטיס נסגר): הכרטיס מראה את מי שמדבר עכשיו, ולא את הקודם (m09)
      st.call.caller = c;
      if (st.call.hands) hud.setHandsfree(c, nameOf(c), (performance.now() - st.call.t0) / 1000); else phone.callWho(c, c.name);
    }
    if (named(st.call.caller)) st.lastCaller = { c: st.call.caller, t: performance.now(), hands: st.call.hands };
    clearTimeout(st.call.endT);
    if (!st.call.hands) phone.callLine(nameOf(who), text);
    st.call.endT = setTimeout(endCall, (ms || 3000) + 2200);
  }
  function endCall() {
    if (!st.call) return;
    const c = st.call;
    st.call = null;
    if (named(c.caller)) st.lastCaller = { c: c.caller, t: performance.now(), hands: c.hands };
    clearTimeout(c.endT);
    hud.setHandsfree(null);
    if (!c.hands) phone.endCall(false, c.byPhone);
    if (st.pendingChoice) { const a = st.pendingChoice; st.pendingChoice = null; setTimeout(() => { if (!st.call) showChoice(...a); else st.pendingChoice = a; }, 1000); }
  }

  // ===== מצב המשחק =====
  function setHudMode(m) {
    st.hudMode = m;
    root.dataset.hud = m === 'on' ? '' : m;
    if (m === 'on' && hud) hud.pumpToasts();
  }
  function onMode(e) {
    // מעבר בין תפריט / סרט / משחק: מקש שנלחץ בתפריט (או שה-keyup שלו הלך לאיבוד) לא נשאר "לחוץ" במשחק (R5-01)
    if (st.lastMode && st.lastMode !== e.mode) { try { ctx.input.clearKeys?.(); } catch { /* */ } }
    st.lastMode = e.mode; if (st.screen && e.mode !== 'play' && e.mode !== 'pause' && e.mode !== 'paused' && e.mode !== 'menu') st.screen.close(); if (hall && hall.isOpen && e.mode !== 'play' && e.mode !== 'pause' && e.mode !== 'paused') hall.close(); if (tune && tune.isOpen && e.mode !== 'play' && e.mode !== 'pause' && e.mode !== 'paused') tune.close();
    if (e.mode === 'menu') {
      closeMap(true); phone.close();
      menus.open('title');
      setHudMode('off');
    } else if (e.mode === 'pause') {
      phone.close();
      if (st.mapPause || st.photo || (help && help.pausing)) return;
      menus.open('pause');
      setHudMode('off');
    } else if (e.mode === 'cutscene') {
      menus.close(); closeMap(true); phone.close();
      setHudMode('cine');
    } else {
      menus.close();
      if (fullmap.isOpen) closeMap(true);
      st.mapPause = false;
      setHudMode(st.cine ? 'cine' : 'on');
    }
  }
  function openMap(fromPause) {
    if (fullmap.isOpen) return true;
    if (phone.isOpen) phone.close();
    const mode = safe('core', 'mode');
    st.mapFromPause = !!fromPause;
    if (mode === 'play') { st.mapPause = true; safe('core', 'pause'); }
    else if (mode === 'pause') st.mapPause = true;
    menus.close();
    fullmap.open();
    setHudMode('off');
    ctx.emit('ui:map', { open: true });
    return true;
  }
  function closeMap(silent) {
    if (!fullmap.isOpen) return false;
    fullmap.close();
    ctx.emit('ui:map', { open: false });
    if (silent) { st.mapPause = false; return true; }
    if (st.mapFromPause) { st.mapFromPause = false; menus.open('pause'); return true; }
    const was = st.mapPause;
    st.mapPause = false;
    if (was && safe('core', 'mode') === 'pause') safe('core', 'resume');
    else setHudMode(st.cine ? 'cine' : 'on');
    return true;
  }
  // הנחיה אחת על המסך: של מערכת אחרת (ui.prompt — דלת הבית, הטרמינל) ואם אין — של תפריט המקום ("F — המוסך של טורבו")
  // soft (r6-moored: "E — לעלות על הסירה") — לא מסתירה את ההנחיה של המקום (F), אלא נוספת אליה
  function applyPrompt() {
    const x = st.extPrompt && st.extPrompt.soft && st.missionFoot ? null : st.extPrompt, q = (!x || x.soft) && places ? places.prompt() : null; // missionFoot: "E — לעלות על הסירה" לא גדול במרכז כשהמשימה ברגל על המזח (m12.s6)
    // r8-clear: "F — …" של המשימה גם כאן, גדול במרכז למטה (missionPrompt). over — המשימה מקבלת את F לפני מי ששם את ההנחיה האחרת
    const m = st.missionPrompt;
    if (m && hud && (m.over || !(x || q))) { hud.setPrompt(m); return; }
    if (hud) hud.setPrompt(x && q ? { ...q, sub: (q.sub ? q.sub + ' · ' : '') + 'E — ' + x.text } : x || q || st.lowPrompt || null);
  }
  // מה F יעשה עכשיו ליד מקום: תפריט המקום, או ההנחיה של מערכת אחרת עם F (דלת הבית, הטרמינל) — לשורת המקשים ול-missions
  function placeNear() {
    const x = st.extPrompt;
    if (x && Array.isArray(x.keys) && x.keys[0] === 'F' && x.text) return x.text;
    return places && !places.hushed() ? places.near() : null;
  }
  // חלון אחד בכל פעם: "לנסות שוב?" במרכז — שיחה בטלפון עוברת לדיבורית (כרטיס קטן), ואפליקציה פתוחה נסגרת
  function showChoice(id, question, options, o) {
    st.pendingChoice = null;
    subtitle(null, ''); // השורה כבר נאמרה עד סופה — הכתובית שלה לא נשארת מתחת לתפריט
    if (st.call && !st.call.hands) callToHands();
    if (phone.isOpen) phone.close();
    menus.choice(id, question, options, o);
  }
  // "עמוס": ברכב, במשימה פעילה, מעל 40 קמ"ש (מירוץ, מרדף) — פחות טקסט על המסך
  function busy() {
    const p = pose();
    return !!(p && Math.abs(p.kmh || 0) > 40 && safe('player', 'vehicle') && safe('missions', 'active'));
  }
  // סוף הסיפור: בזמן השיר והמילים של מרדכי הודעות, קניות ועליית דרגה מחכות — עד 9 שנ' אחרי המילה האחרונה, ולכל היותר 75 שנ'
  function calm() {
    if (!st.calmTo) return false;
    const t = performance.now(); if (safe('audio', 'speaking')) st.calmSaid = t;
    if (t < st.calmTo && t - st.calmSaid < 9000) return true;
    st.calmTo = 0; hud.pumpToasts(); hud.pumpRank(); return false;
  }
  // רכב שהסיפור נתן (הגרר, הסירה, מכונית המירוץ, "הנשר"): שלט עם צילום שלו, אחרי השלט של סוף המשימה וכשפנוי
  function giftTick() {
    const g = st.gift; if (!g || performance.now() < g.at || st.lastMode !== 'play' || st.cine || st.call || isOpen() || menus.choiceOpen || calm() || safe('audio', 'speaking')) return;
    if (!g.pic) { const v = (safe('economy', 'ownedVehicles') || []).find((q) => q.id === 'story:' + g.k); if (!v) { st.gift = null; return; } g.v = v; g.pic = carShot(U, v, 'gift'); g.till = performance.now() + 9000; return; }
    if (!g.pic.classList.contains('ready') && performance.now() < g.till) return; // מחכים לצילום, לא יותר מ-9 שנ'
    st.gift = null; hud.showBanner({ k: 'שלך מעכשיו', t: g.v.name, s: h('span', { class: 'gift' }, g.pic.classList.contains('ready') ? g.pic : null, g.v.boat ? 'מחכה במעגן' : 'T — והוא מגיע אליך, בכל מקום'), kind: 'gold', ms: 5600 });
  }
  // הישג: כרטיס קטן עם ציור; זהב, או הסיכום לשחקן קיים — שלט באמצע
  function goalCard({ art, tier = 1, big, k, t, s: sub }) {
    phone.art().then((draw) => {
      if (!hud) return; const pic = h('span', { class: 'ph-pic goal-pic t' + tier }, draw('', art));
      if (big || tier >= 3) hud.showBanner({ k, t, s: h('span', { class: 'gift goal' }, pic, h('span', { text: sub || '' })), kind: 'gold', ms: 6200 });
      else hud.showNotif({ pic }, t, sub || '', k);
    }, () => { if (hud) hud.toast(k + ': ' + t, { kind: 'ok', icon: 'trophy', ms: 5000 }); });
  }
  // הגביע שמסתכלים עליו במדף בבית (goals/shelf.js): מה הוא ואיך הורווח. null — סוגר
  function goalSheet(o) {
    if (!o) { if (st.goalEl) { st.goalEl.remove(); st.goalEl = null; } return; }
    if (!st.goalEl) { st.goalEl = h('div', { class: 'gl-sheet glass', 'data-civic-sheet': '' }); root.append(st.goalEl); }
    const pic = h('span', { class: 'ph-pic gl-pic on t' + o.tier }), key = (k, t) => h('span', {}, h('span', { class: 'keycap', text: k }), ' ' + t);
    st.goalEl.replaceChildren(h('small', { text: ['', 'גביע ארד', 'גביע כסף', 'גביע זהב'][o.tier] + ` · ${o.n} מתוך ${o.of}` }), h('b', { text: o.t }), pic, h('p', { text: o.s }), h('small', { class: 'day', text: 'הרווחת אותו ' + o.day }), h('div', { class: 'gl-keys' }, o.of > 1 ? key('► ◄', 'גביע אחר') : null, key('E', 'חזרה')));
    phone.art().then((draw) => pic.append(draw('', o.art)), () => {});
  }
  function notifTick() {
    if (st.gift) giftTick();
    // מבזק: רק דבר גדול, ורק כשפנוי — לא במשימה, בשיחה, בזמן דיבור, בתפריט או בסרט
    if (U.news.waiting) { const r = U.news.due(() => st.lastMode === 'play' && !st.cine && !st.call && !isOpen() && !menus.choiceOpen && !calm() && !safe('missions', 'active') && !safe('audio', 'speaking') && !(subEl && subEl.classList.contains('on'))); if (r) hud.showNotif({ color: '#d8402f', icon: 'mic' }, r.h, r.s, 'חדשות טורבו'); }
    if (calm() || !st.notifHold.length || busy()) return;
    const list = st.notifHold;
    st.notifHold = [];
    const last = list[list.length - 1];
    if (list.length === 1) hud.showNotif(last.c || { color: U.tok['tc-blue'], icon: 'msg' }, last.name || 'הודעה', last.text, last.label);
    else hud.showNotif(last.c || { color: U.tok['tc-blue'], icon: 'msg' }, list.length + ' הודעות חדשות', last.name + ': ' + last.text, 'בטלפון (P)');
  }
  // לוח של מקום שפתוח על המסך (מסמך, כספת, מוצג במוזיאון, משקפת): יוצאים ממנו ב-E, וגם Esc יוצא — כמו מכל תפריט
  const OVERLAY = '[data-civic-sheet],.mzp.on,[data-summit-scope]';
  // r8-fast: רק הילדים הישירים של הדף, של ה-HUD ושל הממשק (שם הלוחות נבנים; root — הגביע שעל המדף), ורק כששואלים — חיפוש בכל ה-DOM רץ בכל פריים ועלה 0.12 מ"ש. לוח חדש בונים באחד מהם
  const overlayOpen = () => { if (st.goalEl) return true; for (const p of [document.body, ctx.el.hud, root]) for (let e = p && p.firstElementChild; e; e = e.nextElementSibling) if (e.matches(OVERLAY) && e.style.opacity !== '0') return true; return false; };
  // ===== המפה הצבעונית (r8-map) =====
  // המשבצות (map/tiles.js) נבנות ב-Worker רק כשעומדים, בתפריט או כשהמפה פתוחה; בנסיעה — רק מציגים מה שמוכן
  let tiles = null, darkPal = null, mapStill = 0, mapNightAge = 9, mapKey = -1, mapWarm = false;
  function applyMapStyle() {
    const color = ctx.settings.get('mapStyle') !== 'dark', nt = color && !!(tiles && tiles.night), k = color ? (nt ? 2 : 1) : 0; // נקרא בכל פריים — מספר, בלי הקצאה
    if (k === mapKey || !darkPal) return;
    mapKey = k;
    Object.assign(U.pal, darkPal, color ? COLOR_PAL : null, nt ? COLOR_NIGHT : null);
    U.mapStyleRev = (U.mapStyleRev || 0) + 1; U.colorMap = color;
    root.classList.toggle('mapcolor', color);
    if (fullmap) { fullmap.restyle(); fullmap.markDirty(); }
  }
  function mapTick(dt, kmh, mode) {
    const color = ctx.settings.get('mapStyle') !== 'dark', open = fullmap.isOpen;
    U.tiles = color ? tiles : null;
    if (!color) { applyMapStyle(); return; }
    mapStill = mode === 'play' && kmh >= 2 && !open ? 0 : mapStill + dt;
    const idle = mode !== 'cutscene' && mode !== 'loading' && mapStill > (tiles && tiles.state === 'on' ? 0.4 : 1.5);
    if (!tiles) {
      if (!(idle || open) || !st.built) return;
      const w = safe('world', 'data');
      if (!w) return;
      tiles = createTiles({ onTile: () => { if (fullmap.isOpen) fullmap.redraw(); }, log: (m) => ctx.warn(m) });
      const p = U.playerPose(); if (p) tiles.near(p.x, p.z);
      tiles.setNight(!!time().night);
      tiles.start(w, safe('city', 'roofLooks'), U.map.bounds);
      U.tiles = tiles; applyMapStyle();
      return;
    }
    mapNightAge += dt;
    if (mapNightAge > 1 || open) { mapNightAge = 0; const n = !!time().night; if (n !== tiles.night) { tiles.setNight(n); applyMapStyle(); if (open) fullmap.redraw(); } }
    applyMapStyle();
    tiles.pump(idle, open);
    if (idle && !open && !mapWarm && tiles.state === 'on') mapWarm = fullmap.warm(performance.now() + 2);
  }
  const isOpen = () => (st.screen ? 'hall' : menus && menus.isOpen ? 'menu' : (hall && hall.isOpen) || (tune && tune.isOpen) ? 'hall' : fullmap && fullmap.isOpen ? 'map' : U && U.camera && U.camera.on ? 'camera' : phone && phone.isOpen ? 'phone' : null);

  // ===== מקלדת (הממשק בלבד; חיצים/Enter/Esc בתוך חלון פתוח לא מגיעים למשחק) =====
  const SWALLOW = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'NumpadEnter', 'Backspace']);
  const DRIVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyE']);
  function onKeyDown(e) {
    const code = e.code;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (ESC.key && !isOpen()) { ESC.key(e); if (e.defaultPrevented) return; } // חידה פתוחה בחדר בריחה: החצים, F ו-Esc שלה
    if (code === 'F1' && document.documentElement.classList.contains('diving') && !isOpen()) return; // r8-reef: בצלילה F1 מראה את מקשי הצלילה (sealife/dive)
    if (e._pass) return; // מקש שמסך של מקום העביר בעצמו לשדה שבתוכו
    if (st.screen) { if (st.screen.key ? st.screen.key(code, e) : false) e.preventDefault(); e.stopImmediatePropagation(); return; } // מסך של מקום (ui.screen): כל המקשים שלו
    if (U.warp && U.warp.isOpen()) return; // F4 (src/ui/warp.js) מטפל במקשים לבד כל עוד הרשימה פתוחה
    // מצב צילום: כל המקשים שלו (ui/photo.js). O פותח אותו מהמשחק
    if (U.photo && U.photo.on) { if (U.photo.key(code, e)) e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (code === 'KeyO' && !e.repeat && !e.ctrlKey && !e.metaKey && st.lastMode === 'play' && !isOpen() && !menus.choiceOpen) { if (U.photo.open()) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    // T (r9-mygarage): הרכב שלי מגיע אליי, בכל מקום
    if (code === 'KeyT' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && st.lastMode === 'play' && !ESC.on && !isOpen() && !menus.choiceOpen && !st.keys) { callCar(U); e.preventDefault(); return; }
    // מצלמת הטלפון: צילום, זום וחזרה; ההליכה ממשיכה למשחק
    if (U.camera && U.camera.on) { if (U.camera.key(code, e)) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    // במפה, הקלדה היא חיפוש — לפני העזרה ולפני מקשי המשחק
    if (fullmap.isOpen && !menus.isOpen && fullmap.typeKey(e)) { e.stopImmediatePropagation(); return; }
    let used = false;
    if (tune && tune.isOpen && !menus.isOpen) { if (tune.key(code, e)) { e.preventDefault(); e.stopImmediatePropagation(); } return; } // מסך השדרוגים
    if (hall && hall.isOpen && !menus.isOpen) { if (hall.key(code, e)) { e.preventDefault(); e.stopImmediatePropagation(); } return; } // מסך הרכבים מכסה הכול
    if (st.keys && !isOpen() && !menus.choiceOpen && st.lastMode === 'play' && st.keys(code, e)) used = true; // מקום שיש לו מקשים משלו (onKeys)
    else if (help && help.key(e)) used = true;
    // חלון בחירה פתוח מתחת להפסקה / למפה / לטלפון: Enter והחצים שייכים לחלון שלמעלה, לא לתשובה שלא רואים (המספרים — גם כשהטלפון פתוח)
    else if (menus.choiceOpen && !menus.isOpen && !fullmap.isOpen && (!phone.isOpen || (!menus.shop && !SWALLOW.has(code))) && menus.choiceKey(code, e)) used = true;
    else if (menus.isOpen) {
      // חלון המשבצות של מסך הפתיחה (src/ui/opening — "משחק חדש" / "טען משחק"): Esc / Backspace סוגרים אותו
      if ((code === 'Escape' || code === 'Backspace' || code === 'KeyE') && menus.kind === 'title' && !menus.sub && titlePanel()) { closeTitlePanel(); used = true; }
      else if (code === 'Escape') {
        // Esc: בתוך תת־מסך — חזרה; במסך הפתיחה — כלום; בהפסקה — ממשיך ל-core (חזרה למשחק)
        if (menus.sub) { menus.back(); used = true; } else if (menus.kind === 'title') used = true;
      } else used = menus.key(code) || SWALLOW.has(code);
    } else if (fullmap.isOpen) {
      if (code === 'Escape') { if (!fullmap.esc()) closeMap(); used = true; } else used = fullmap.key(code, e) || SWALLOW.has(code);
    } else if (phone.isOpen) {
      // בקשת הבעלים (03.12): "צריך שיהיה אפשר לנסוע גם כשהטלפון פתוח — גם בשיחה עם דובר המשימה". WASD / רווח / Shift תמיד מגיעים למשחק;
      // החיצים — למשחק כשיש שיחה (בשיחה הם לא עושים כלום בטלפון), וברכב: כשהוא נוסע או כשמחזיקים את החץ (לחיצה קצרה ברכב עומד — ניווט בטלפון)
      if (code === 'Escape') { if (!phone.shrink()) phone.close(); used = true; }
      else if (phoneKeys(code, e)) used = true;
      else if (code.startsWith('Arrow') && arrowsDrive(e)) { if (safe('player', 'vehicle')) phoneDriveHint(); } // נוהגים — לא בולעים
      else if (SWALLOW.has(code)) { phone.key(code); used = true; }
      else if (DRIVE_KEYS.has(code) && !e.repeat && safe('player', 'vehicle')) phoneDriveHint();
    } else if (code === 'Escape' && st.lastMode === 'play' && overlayOpen()) { if (!e.repeat) { ctx.input.setVirtual('use', true); st.escUse = 2; } used = true; }
    else if (code === 'ArrowUp' && !e.repeat) st.upTap = performance.now();
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }
  // אותם מקשים כמו בכל תפריט: F — לבחור, E — לצאת. ברכב E ו-F שייכים לנהיגה, חוץ ממסך של מקום (המוסך, עסק) וממסך רחב.
  // בזמן שיחה או כתובית F עובר למשפט הבא. במסך הרחב, ברגל, גם WASD בוחרים (העולם מוסתר)
  const PHONE_WASD = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' };
  function phoneKeys(code, e) {
    if (phone.inCall) return false;
    const p = pose(), still = !p || Math.abs(p.kmh || 0) < 3, foot = !safe('player', 'vehicle'), mine = foot || (still && (phone.wide || !!(places && places.openId())));
    if (!mine) return false;
    if (code === 'KeyB') { if (!e.repeat) phone.setBig(!phone.big); return true; }
    if (code === 'KeyE') { if (!e.repeat && !phone.cancel()) phone.close(); return true; }
    if (code === 'KeyF') { if (subEl && subEl.classList.contains('on') && !phone.wide) return false; if (!e.repeat && phone.age > 300) phone.key('Enter'); return true; }
    if (foot && phone.wide && PHONE_WASD[code]) { if (!e.repeat) phone.key(PHONE_WASD[code]); return true; }
    return false;
  }
  function arrowsDrive(e) {
    if (phone.inCall) return true;
    if (!safe('player', 'vehicle')) return false;
    const p = pose();
    return (e.repeat && !phone.wide) || (!!p && Math.abs(p.kmh || 0) > 2);
  }
  // רמז פעם בדקה, ורק ברכב: שאפשר להמשיך לנסוע ואיך סוגרים
  function phoneDriveHint() {
    const now = performance.now();
    if (st.phoneHintT && now - st.phoneHintT < 60000) return;
    st.phoneHintT = now;
    hud.toast('אפשר לנסוע גם כשהטלפון פתוח · P או Esc — לסגור', { kind: 'info', icon: 'phone', ms: 2400 });
  }
  const titlePanel = () => { try { return !!(U.opening && U.opening.title && U.opening.title.state().panel); } catch { return false; } };
  const closeTitlePanel = () => { try { U.opening.title.closePanel(); } catch { /* */ } };
  function onKeyUp(e) {
    if (U.photo && U.photo.on) U.photo.keyUp(e.code);
    if (e.code !== 'ArrowUp' || !st.upTap) return;
    const quick = performance.now() - st.upTap < 220;
    st.upTap = 0;
    const p = pose();
    if (quick && !isOpen() && (!p || Math.abs(p.kmh || 0) < 5) && st.lastMode === 'play' && !safe('fishing', 'busy')) phone.open(); // בדיג החצים בוחרים חכה ופיתיון; הטלפון — P
  }

  function resize() {
    // הרצפה 0.72 (היה 0.62): חלון דפדפן במסך 1366×768, או 1920×1080 בהגדלה 150% (1280×585), נתן כתב של 7–8 פיקסלים שלא קוראים
    const k = clamp(Math.min(innerWidth / 1920, innerHeight / 1080), 0.72, 1.4);
    if (Math.abs(k - st.k) > 0.005) { st.k = k; root.style.setProperty('--ui-k', String(Math.round(k * 1000) / 1000)); }
    root.style.setProperty('--ph-k', String(Math.round(Math.min(k * 1.36, innerHeight / 710, 1.7) * 1000) / 1000)); // הטלפון ממלא כמעט את גובה המסך
    if (subEl) subSpace();
  }

  // r7-hud: הגופן (Rubik מ-Google Fonts — רק CSS; העברית כלולה). בלי רשת — נשארים בגופני המערכת שבשרשרת של theme.css.
  // במצב בדיקה רק עם ?fonts=1 (בדיקות בלי רשת לא ייכשלו על בקשה שנכשלה). כשהגופן נטען — הקנבסים נבנים מחדש.
  function loadFonts() {
    if (ctx.test && !ctx.params.has('fonts')) return;
    if (document.getElementById('tc3d-fonts')) return;
    const l = document.createElement('link');
    l.id = 'tc3d-fonts'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;600;700;800&display=swap';
    document.head.appendChild(l);
    if (document.fonts && document.fonts.load) {
      l.onload = () => document.fonts.load('700 20px Rubik', '₪0123 אב').then(() => { if (hud) { U.fontKey = (U.fontKey || 0) + 1; hud.fontsChanged(); } }, () => {});
    }
  }

  // ===== נתונים (לא חוסמים) =====
  async function loadData() {
    const [chars, stations, chapters] = await Promise.all([
      ctx.data.json('story/characters.json').catch(() => null),
      ctx.data.json('radio/stations.json').catch(() => null),
      ctx.data.json('story/chapters.json').catch(() => null),
    ]);
    // card — התפקיד שהשחקן רואה; role הוא הערה לכותבים ומגלה את ההמשך (גדעון, ראש העיר)
    st.chars = ((chars && chars.characters) || []).map((c) => (c.card ? { ...c, role: c.card } : c));
    for (const c of st.chars) { st.charIdx.set(c.id, c); st.charIdx.set(c.name, c); if (c.short) st.charIdx.set(c.short, c); }
    for (const s of (stations && stations.stations) || []) { st.stations.set(s.id, s); st.stations.set(s.name, s); }
    st.chapters = (chapters && chapters.chapters) || [];
  }
  async function loadLineKinds() {
    // איזו שורה היא שיחת טלפון / שידור / הודעה — מתוך קובצי הסיפור (kind של הקבוצה, או do של הפעולה)
    const files = ['story/side.json'];
    for (const c of st.chapters) for (const f of [c.file, ...(c.files || [])]) if (f) files.push(String(f).replace(/^data\//, ''));
    if (st.chapters.length === 0) for (let i = 1; i <= 6; i++) files.push(`story/missions_ch${i}.json`);
    const walk = (o, kind) => {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) { for (const x of o) walk(x, kind); return; }
      const k = o.kind || (o.do && ['call', 'msg', 'radio'].includes(o.do) ? o.do : null) || kind;
      if (Array.isArray(o.lines)) for (const l of o.lines) if (l && l.id) { st.lineKinds.set(l.id, k || 'scene'); const q = l.note && FAR_NOTE.exec(l.note); if (q) st.lineSrc.set(l.id, q[0]); } // מי שלא כאן: "בטלפון" ליד השם, גם באמצע סצנה
      for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v, k);
    };
    await Promise.all(files.map(async (f) => {
      if (ctx.data.has && !ctx.data.has(f)) return;
      try { walk(await ctx.data.json(f), null); } catch { /* לא חובה */ }
    }));
    // "הצוות מדבר": שורות רדיו (אסתי — cast.<דמות>.delivery או delivery של השורה) והמעבר של מרדכי (handoff) — כתובית "ברדיו"
    try {
      const cr = ctx.data.has && !ctx.data.has('story/crew_chatter.json') ? null : await ctx.data.json('story/crew_chatter.json');
      const cast = (cr && cr.cast) || {};
      for (const l of (cr && cr.lines) || []) if (l && l.id && (l.delivery || (cast[l.char] || {}).delivery) === 'radio') st.lineKinds.set(l.id, 'radio');
      for (const l of (cr && cr.handoff) || []) if (l && l.id) st.lineKinds.set(l.id, 'radio');
    } catch { /* לא חובה */ }
  }

  // ===== האירועים =====
  // טשטוש הזכוכית רק באיכות high (ראה ui.css — "זכוכית בלי טשטוש"); ?blur=1 / ?blur=0 — בכוח
  function setBlur(level) {
    if (!root) return;
    const f = ctx.params.get('blur');
    // r7-hud: בכרטיס משולב/חלש (gpuWeak) — בלי טשטוש גם ב-high (backdrop-filter מעל WebGL יקר שם)
    root.dataset.blur = f === '1' ? 'on' : f === '0' ? 'off' : level === 'high' && !ctx.settings.get('gpuWeak') ? 'on' : 'off';
  }

  function wire() {
    const on = (t, fn) => { ctx.on(t, fn); listeners.push([t, fn]); };
    for (const ev of ['rooms:enter', 'terminal:entered', 'skytower:entered']) on(ev, () => menus && menus.preloadShop()); // מסך הבחירה הגדול: הקוד והצילום מתחממים בכניסה
    on('core:mode', onMode);
    // סגרו את הטלפון באמצע שיחה (P / Esc) — השיחה ממשיכה בדיבורית (כרטיס קטן וכתוביות), וההמשך שלה לא פותח את הטלפון שוב
    on('ui:phone', (e) => { if (e && e.open === false && st.call && !st.call.hands) callToHands(); });
    on('core:ready', () => {
      if (!ctx.test && !ctx.params.has('nomenu') && safe('core', 'mode') === 'play') safe('core', 'setMode', 'menu');
    });
    // הודעה אחת לכל שמירה: שמירה ביד — מי שביקש מודיע (doSave); שמירה אוטומטית — "נשמר אוטומטית", וההעתק שלה למשבצת הפעילה (opening/slots.js) בשקט
    on('core:saved', (e) => {
      const slot = e && e.slot, now = performance.now();
      saveMetaSet(slot);
      if (st.savingByHand) return;
      if (!slot || slot === 'auto') { st.autoSavedT = now; hud.toast('נשמר אוטומטית', { kind: 'ok', icon: 'save', ms: 1300 }); }
      else if (now - (st.autoSavedT || -1e9) > 500) hud.toast('המשחק נשמר', { kind: 'ok', icon: 'save', ms: 1600 });
    });
    on('core:loaded', () => { hud.setMoney(safe('economy', 'money') || 0, 0, 'load'); hud.status.reload(); hud.toast('המשחק נטען', { kind: 'ok', ms: 1600 }); });
    on('core:save-failed', (e) => hud.toast(e && e.reason === 'quota' ? 'השמירה נכשלה — אין מקום בדפדפן. השמירה הקודמת נשארה' : 'השמירה נכשלה — השמירה הקודמת נשארה', { kind: 'warn', icon: 'save', ms: 5000 }));
    on('money:changed', (e) => { hud.setMoney(e.money, e.delta, e.reason); phone.refresh(); });
    const starBanners = new Set(); // r3-police-fair: משימות שכבר הוצגה בהן הכרזה "מעצר מכשיל"
    on('police:wanted', (e) => {
      hud.setWanted(e.level | 0, e.prev | 0);
      if (!e.level) hud.setSearch(null);
      // למה עלה כוכב ואיך בורחים; בכוכב הראשון במשימה — כרזה
      const b = missionBanner(e, starBanners);
      if (b) hud.showBanner(b);
      const txt = starText(e);
      if (txt) hud.toast(txt, { kind: 'warn', icon: 'badge', ms: 5200 });
    });
    on('story:flag', (e) => { if (e && e.name === 'story_complete' && e.value) { st.calmSaid = performance.now() + 8000; st.calmTo = performance.now() + 75000; } });
    on('police:escaped', () => { hud.toast('ברחת מהמשטרה', { kind: 'ok', icon: 'badge' }); hud.setSearch(null); hud.setSearching(false); });
    // סבב 4: הרכב של השחקן הושבת — אומרים מה עושים (לא להיתקע): יוצאים ב-E ולוקחים רכב אחר, או תיקון בטלפון
    on('vehicle:destroyed', (e) => { if (e && e.vid != null && e.vid === safe('player', 'vehicle')) hud.toast('הרכב הושבת — E לצאת ולקחת רכב אחר, או תיקון בטלפון', { kind: 'warn', icon: 'wrench', ms: 7000 }); });
    on('police:warned', (e) => hud.showBanner({ k: 'משטרת טורבו סיטי', t: 'אזהרה', s: (e && e.fine ? 'קנס: ₪' + new Intl.NumberFormat('he-IL').format(e.fine) + ' · ' : '') + 'המשימה ממשיכה', kind: 'gold', ms: 3600 }));
    on('police:busted', (e) => hud.showBanner({ k: 'משטרת טורבו סיטי', t: 'נתפסת', s: bustedText(e), kind: 'fail', ms: 5200 }));
    on('police:search', (e) => { hud.setSearch(e && e.radius ? e : null); hud.setSearching(!!(e && e.radius)); });
    on('police:spotted', () => { hud.setSearching(false); hud.setSearch(null); }); // רואים אותך — העיגול הישן כבר לא נכון
    on('radio:station', (e) => { const s = stationInfo(e.id, e.name); hud.setRadio(s); hud.setSong(null, s && s.tagline); hud.setTicker(null); if (st.lastMode === 'play') hud.stationCard(s); phone.refresh(); });
    on('radio:listening', (e) => { hud.setListening(e.by || null); phone.refresh(); });
    on('radio:nowplaying', (e) => hud.setSong(e && e.title));
    on('radio:ticker', (e) => {
      const t = String((e && e.text) || '');
      const m = /^([^:]{1,24}):\s*(.+)$/.exec(t);
      if (m) hud.setTicker(m[2], m[1]); else hud.setTicker(t, null);
    });
    const lineNames = st.lineNames;
    // w68-scene: סצנה מבוימת — פסים שחורים וכתוביות, בלי שעונים ומפה; בסוף חוזר
    const sceneHud = (on) => { if (on ? st.hudMode === 'on' : st.hudMode === 'cine' && safe('core', 'mode') === 'play') setHudMode(on ? 'cine' : 'on'); };
    on('scene:cine', (e) => { sceneHud(!!(e && e.on)); if (e && e.on) callToHands(); });
    on('core:system-fallback', (e) => { if (e && e.id === 'missions') sceneHud(false); }); // המשימות נפלו באמצע סצנה
    on('audio:voice-start', (e) => {
      const kind = (e.lineId && st.lineKinds.get(e.lineId)) || e.kind || null;
      if (e.lineId && lineNames.has(e.lineId)) e = { ...e, who: lineNames.get(e.lineId) }; // שם הדובר מהשורה עצמה
      else if (typeof e.who === 'string' && !resolveChar(e.who) && e.name && e.name !== e.who) e = { ...e, who: e.name }; // קול בלי דמות בסיפור: השם שלו, לא המזהה הלועזי
      const ms = Math.round((e.duration || 3) * 1000);
      if (kind === 'msg') { phoneMessage(e.who, e.text); return; }
      st.subId = e.id;
      if (kind === 'radio') { hud.setTicker(e.text, nameOf(e.who)); subtitle(e.who, e.text, ms + 400, st.lineSrc.get(e.lineId) || 'ברדיו'); return; }
      if (kind === 'call') { if (st.call && e.lineId && st.lastCallLine === e.lineId) { st.subId = e.id; callLive(); if (st.callNow) st.callNow.live = true; return; } st.lastCallLine = e.lineId || null; callLine(e.who, e.text, ms); callLive(); callSub(e.who, e.text, ms + 400); st.callNow.live = true; return; }
      if (e.sub !== false) subtitle(e.who, e.text, ms + 400, st.lineSrc.get(e.lineId)); // sub: false — למי שמדבר יש כתובית משלו (חדרי הבריחה)
    });
    on('audio:voice-end', (e) => {
      if (e && e.id === st.subId) st.callNow = null;
      if (st.call) { clearTimeout(st.call.endT); st.call.endT = setTimeout(endCall, 1600); }
      if (e && e.id === st.subId) { clearTimeout(st.subTimer); st.subTimer = setTimeout(subOff, 500); }
    });
    on('mission:started', (e) => {
      if (st.calmTo) st.calmTo = 1; // המשיכו לשחק: מה שחיכה מופיע
      const again = !!(e && e.retry); // "נסה שוב": ישר לפעולה — הכרטיס והכותרת כיסו את המפה הקטנה ואת הכביש באמצע מרדף (m13, m30). J פותח את הכרטיס
      if (help && !again && !(e && e.resumed)) help.missionStarted(e && e.id); // המשך אחרי טעינה: השחקן כבר באמצע, והכרטיס כיסה את החץ, המפה והכתוביות (m24). J פותח אותו
      menus.closeChoice('mission'); // "לנסות שוב?" של משימה קודמת — כבר לא רלוונטי (R5-03)
      if (e && e.title) { const old = (t) => t.includes(`"${e.title}"`) && /לחץ G/.test(t); hud.dropNotif(old); st.notifHold = st.notifHold.filter((q) => !old(q.text || '')); }
      if (e && e.retry) hud.hideBanner(); // "המשימה נכשלה" נשאר באמצע הכביש אחרי שכבר התחילו שוב
      if (st.pendingChoice) { const id = st.pendingChoice[0]; st.pendingChoice = null; ctx.emit('ui:choice', { id, choice: null, index: -1, label: null, expired: true, reason: 'mission' }); }
      const ch = st.newChapter; st.newChapter = null; // המשימה הראשונה בפרק: שם הפרק על הכרזה. קודם שם המשימה כיסה אותו באותו רגע, ואף שחקן לא ראה שהתחיל פרק (r8-ch8)
      if (!again && ch && ch.chapter === e.chapter) hud.showBanner({ k: 'פרק ' + ch.chapter + ' מתחיל', t: ch.title || '', s: e.title ? (ch.first === false ? 'המשימה: ' : 'המשימה הראשונה: ') + e.title : null, kind: 'gold', ms: 5600 });
      else if (!again && !(e && e.resumed)) hud.showBanner({ k: e.chapter ? 'פרק ' + e.chapter : e.kind === 'side' ? 'סיפור בעיר' : 'משימה חדשה', t: e.title || '', kind: 'gold', ms: 3400 });
      phone.refresh();
    });
    on('mission:step', (e) => {
      if (help) help.missionStep();
      st.objective = e.objective || null;
      hudObjective(e.objective);
      if (e.target && Number.isFinite(e.target.x)) {
        st.missionTarget = { x: e.target.x, z: e.target.z, label: e.objective };
        if (!st.gps || !st.gps.user) setGps(e.target, { mission: true, label: e.objective });
      } else if (st.missionTarget) { st.missionTarget = null; if (st.gps && st.gps.mission) setGps(null); }
      phone.refresh();
    });
    const endMission = () => { if (help) help.missionEnded(); st.objective = null; objFallback(); st.missionTarget = null; if (st.gps && st.gps.mission) setGps(null); phone.refresh(); };
    on('mission:completed', (e) => {
      endMission();
      if (e && e.quiet) return; // הסיפור ממשיך ישר למשימה הבאה — בלי שלט באמצע (missions/flow.js, chain)
      const money = e && e.reward && (e.reward.money || (typeof e.reward === 'number' ? e.reward : 0));
      if (e && e.chapterEnd) { const ms = e.chapterEnd.next ? 30000 : 60000; st.calmTo = Math.max(st.calmTo || 0, performance.now() + ms); st.calmSaid = st.calmTo - 9000; } // רגע של שקט אחרי סוף פרק
      const end = e && e.chapterEnd, pay = money ? '+₪' + new Intl.NumberFormat('he-IL').format(money) : ''; // סוף פרק: אומרים שהוא נגמר, ומה הפרק הבא (r8-ch8)
      if (end) { hud.showBanner({ k: `סוף פרק ${end.num}`, t: end.name, s: h('span', {}, pay ? h('span', {}, 'פרס: ', h('bdi', { class: 'num', dir: 'ltr', text: pay }), end.next ? ' · ' : '') : null, end.next ? `הבא: פרק ${end.next.num} — ${end.next.name}` : null), kind: 'gold', ms: 6800 }); return; }
      hud.showBanner({ k: 'צוות טורבו', t: 'המשימה הושלמה', s: money ? h('span', {}, 'פרס: ', h('bdi', { class: 'num', dir: 'ltr', text: '+₪' + new Intl.NumberFormat('he-IL').format(money) })) : null, kind: 'gold', ms: 4200 });
    });
    on('mission:failed', (e) => {
      endMission();
      const job = /^(job|race|photo|gig):/.test(String((e && e.id) || ''));
      if (/^license:/.test(String((e && e.id) || ''))) return; // מבחן רישוי: כרטיס התוצאה של מרכז הרישוי אומר הכול
      // ביטול ביד (G פעמיים) — לא כישלון. ההסבר ("אפשר לחזור…") בהודעה של missions
      if (e && e.loaded) return; // טעינה באמצע משימה: היא ממשיכה
      if (e && (e.code === 'abort' || e.reason === 'abort')) { hud.showBanner({ k: 'צוות טורבו', t: job ? 'העבודה בוטלה' : 'המשימה הופסקה', kind: 'calm', ms: 2600 }); return; }
      const why = e && /[א-ת]/.test(e.reason || '') ? e.reason : 'אפשר לנסות שוב'; // סיבה בלי תרגום (מזהה באנגלית) לא מוצגת
      hud.showBanner({ k: 'צוות טורבו', t: job ? 'העבודה נכשלה' : 'המשימה נכשלה', s: why, kind: 'fail', ms: 3800 });
    });
    on('economy:unlocked', (e) => { const k = /^vehicle:(.+)$/.exec((e && e.feature) || ''); if (k) st.gift = { k: k[1], at: performance.now() + 4700 }; });
    on('mission:available', () => phone.refresh());
    on('story:chapter', (e) => { st.newChapter = e || null; hud.showBanner({ k: 'פרק ' + (e.chapter || ''), t: e.title || '', kind: 'gold', ms: 5200 }); });
    // האירוע מביא מזהה ('taxi', 'races') — לשחקן מראים את השם בעברית
    const jobName = (id) => { const j = (safe('missions', 'jobs') || []).find((x) => x && x.id === id); return (j && j.name) || ''; };
    on('job:started', (e) => { const n = jobName(e.job); hud.toast(n ? 'עבודה חדשה: ' + n : 'עבודה חדשה', { kind: 'info', icon: 'missions' }); });
    on('job:completed', (e) => hud.toast('העבודה הושלמה' + (e.pay ? ' · קיבלת ₪' + new Intl.NumberFormat('he-IL').format(Math.round(e.pay)) : ''), { kind: 'ok', icon: 'coin' }));
    on('activity:collected', (e) => hud.toast(`נאסף ${e.count || 0} מתוך ${e.total || 0}`, { kind: 'ok', icon: 'trophy' }));
    on('activity:stunt', (e) => hud.toast('קפיצה מושלמת! ' + (e.score ? e.score + ' נק\'' : ''), { kind: 'ok', icon: 'bolt' }));
    on('world:edge', () => hud.toast('עד כאן. מעבר לגדר האבן אין דרך — חוזרים', { kind: 'info', icon: 'map', ms: 3200 }));
    on('race:started', () => hud.toast('המירוץ התחיל!', { kind: 'warn', icon: 'flag' }));
    on('race:count', (e) => hud.showBanner({ t: e.n > 0 ? String(e.n) : 'צא!', kind: 'count' + (e.n > 0 ? '' : ' go'), ms: 1000 })); // ספירה גדולה במרכז — קודם הודעות קטנות בפינה
    on('race:finished', (e) => hud.showBanner({ k: 'מירוץ', t: e.place === 1 ? 'ניצחון!' : 'מקום ' + (e.place || '—'), kind: e.place === 1 ? 'gold' : 'fail', ms: 3600 }));
    on('player:district', (e) => { st.district = e.name; hud.showDistrict(e.name); });
    // ליד המוסך — בלי הודעה ובלי פתיחה אוטומטית: ההנחיה הקטנה "F — המוסך של טורבו" (places.js) מספיקה (בקשת הבעלים 13.12)
    on('player:poi-enter', (e) => {
      if (e.poi !== 'player_home' && e.poi !== 'neighbor_home') return;
      // שני הבתים באותו רחוב, והשבילים שלהם צמודים: ההודעה היא על זה שקרוב יותר (מי שבא אל השכן קיבל "הבית שלך", והלך לדלת הלא נכונה)
      const p = safe('player', 'position'), L = safe('home', 'pois') || [], d = (id) => { const q = L.find((o) => o.id === id); return p && q ? Math.hypot(q.x - p.x, q.z - p.z) : Infinity; };
      const other = e.poi === 'player_home' ? 'neighbor_home' : 'player_home'; if (d(other) < d(e.poi)) return;
      hud.toast(e.poi === 'player_home' ? 'הבית שלך — הדלת בסוף השביל, ליד החניה · הולכים פנימה דרך הדלת' : 'בית השכן — יורדים במדרגות שליד החניה, והדלת משמאל · הולכים פנימה', { kind: 'info', icon: 'home', ms: 5200 });
    });
    on('home:ready', () => addHomePoi());
    on('fishing:ready', () => addFishPois());
    on('growth:poi', () => { try { syncGrowthPois(); } catch (e) { /* */ } });
    on('weather:changed', (e) => { st.weather = e.kind || 'clear'; });
    on('vehicle:nitro', (e) => { if (e.vid === safe('player', 'vehicle')) U.nitroOn = !!e.on; });
    for (const t of ['garage:upgraded', 'garage:repaired', 'garage:painted', 'business:bought', 'homes:bought', 'homes:sold', 'homes:main']) on(t, () => phone.refresh());
    // הכנסה מעסק — הבזק עדין בארנק (מטבע מבריק + הסכום הצף עם שם העסק), בלי הודעה בתור (r7-hud)
    on('business:income', (e) => { const b = (safe('economy', 'businesses') || []).find((x) => x.id === e.id); hud.status.income(b ? b.name : '', e.amount || 0); hud.status.markAssets(); });
    for (const t of ['funpark:bought', 'business:bought', 'business:sold', 'business:upgraded', 'business:hired']) on(t, () => hud.status.markAssets());
    on('job:completed', () => hud.status.markCareer());
    on('mission:completed', () => { hud.status.markCareer(); hud.status.markAssets(); }); // גם הסיפור נותן ניסיון, והמוסך הוא נכס (m02)
    on('job:rank', (e) => { const j = (safe('economy', 'jobs') || []).find((x) => x.id === e.job); hud.toast('דרגה חדשה ב' + ((j && j.name) || 'עבודה') + ': ' + (e.name || ''), { kind: 'ok', icon: 'trophy' }); });
    on('economy:unlocked', (e) => { if (UNLOCK_NAME[e.feature]) hud.toast('נפתח: ' + UNLOCK_NAME[e.feature], { kind: 'ok', icon: 'lock' }); });
    on('settings:changed', (e) => { if (e.key === 'showFps' || e.key === '*') fpsEl.style.display = ctx.settings.get('showFps') ? '' : 'none'; });
    // בקשת המתאם: איכות ידנית בינונית/גבוהה בכרטיס מסך משולב (gpuWeak — render) — אזהרה (פעם אחת לכל בחירה)
    on('settings:changed', (e) => {
      if (!e || e.key !== 'quality' || (e.value !== 'medium' && e.value !== 'high') || !ctx.settings.get('gpuWeak')) return;
      if (hud) hud.toast('עלול להיות איטי מאוד במחשב הזה — מומלץ: אוטומטית', { ms: 5000, kind: 'warn' });
    });
    on('core:system-fallback', () => { /* המפה נבנית מנתוני העולם — לא תלויה ב-render */ });
    on('render:quality', (e) => setBlur(e && e.level));
    // האירועים שהאפליקציות בקבצים נפרדים (apps/*.js) מאזינות להם — דרך phone.hook('onEvent')
    for (const t of ['air:bought', 'air:sold', 'air:moved', 'license:granted', 'garage:styled', 'fuel:filled', 'fuel:can', 'tow:done', 'boats:tick', 'boats:upgraded', 'boats:work', 'boats:work-done', 'boats:moored', 'boats:bought', 'boats:sold', 'garage:upgraded', 'garage:repaired', 'garage:painted', 'garage:vehicle', 'garage:preview', 'garage:preview-end', 'garage:open', 'garage:close', 'business:bought', 'business:sold', 'business:upgraded', 'business:hired', 'business:event', 'business:event-done', 'business:income', 'business:full',
      'money:changed', 'radio:station', 'radio:listening', 'radio:nowplaying', 'radio:ticker', 'radio:choir', 'radio:flash', 'mission:available', 'mission:started', 'mission:completed', 'mission:failed', 'job:started', 'job:completed', 'job:rank', 'story:chapter', 'economy:unlocked', 'clock:hour', 'activity:collected', 'airport:flights', 'airport:turns', 'airport:bagtag', 'growth:stage', 'growth:building', 'growth:overtake', 'home:upgraded', 'home:peek-end', 'mall:bought', 'inside:bought', 'terminal:bought', 'fishing:gear', 'fishing:licence', 'farm:harvested', 'farm:sold', 'farm:seeds', 'farm:pref', 'farm:done', 'farm:ready', 'goals:earned', 'goals:arm', 'goals:special', 'safari:photo', 'safari:tour', 'safari:fed', 'safari:animal']) {
      on(t, (e) => phone.hook('onEvent', t, e || {}));
    }
  }

  // ===== שמירות (תיאור קצר לכל משבצת — בהעדפות של המערכת) =====
  const saveMeta = () => { try { return ctx.storage.get('ui.saves') || {}; } catch { return {}; } };
  function saveMetaSet(sv) {
    if (!sv) return;
    const m = saveMeta();
    const t = time();
    m[sv] = { label: `${t.dayName} · ${t.label} · ${t.district || 'טורבו סיטי'}`, at: Date.now() };
    try { ctx.storage.set('ui.saves', m); } catch { /* */ }
  }

  function phoneMessage(from, text, opts = {}) {
    if (opts && opts.app === 'call') {
      // missions שולחת גם audio.say (→ voice-start) וגם phoneMessage לאותה שורה — הכרטיס והכתובית פעם אחת בלבד
      const dup = !!(st.call && opts.lineId && st.lastCallLine === opts.lineId);
      if (!dup) {
        const ring = !st.call; callLine(from, text, opts.ms || 3200);
        // שיחה חדשה מצלצלת: גם בדיבורית הכתובית מחכה למענה
        if (st.ringSub) { clearTimeout(st.ringSub.t); st.ringSub = null; }
        if (ring && st.call.hands && opts.ring !== false) st.ringSub = { who: from, text, ms: (opts.ms || 3200) + 400, t: setTimeout(callLive, 2400) };
        else { if (opts.ring === false) callLive(); callSub(from, text, (opts.ms || 3200) + 400); }
      }
      st.lastCallLine = opts.lineId || null;
      return;
    }
    const m = addMessage(from, text);
    const c = resolveChar(from);
    if (phone.isOpen && phone.app === 'thread') m.read = true;
    // במירוץ / נהיגה מהירה במשימה — ההתראות מחכות, ואחר כך אחת מסכמת ("לא ברמה" 5). ההודעה עצמה כבר בטלפון
    if ((calm() || busy()) && !opts.urgent) { st.notifHold.push({ c, name: m.name, text: m.text, label: opts.app === 'team' ? 'צוות טורבו' : 'הודעה חדשה' }); phone.refresh(); return; }
    hud.showNotif(c || { color: U.tok['tc-blue'], icon: 'msg' }, m.name || 'הודעה', m.text, opts.app === 'team' ? 'צוות טורבו' : 'הודעה חדשה');
    phone.refresh();
  }

  // ===== ה-api לפי החוזה =====
  const api = {
    toast(text, opts = {}) { if (hud) hud.toast(text, opts); if (menus) menus.shopSay(text); }, // במסך הקנייה — גם בשורה שלמטה
    subtitle(who, text, ms = 3000, src) { subtitle(who, text, ms, src); },
    subtitleOn: () => !!(subEl && subEl.classList.contains('on')),
    showObjective(text) { st.objective = text || null; if (hud) { if (text) hudObjective(text); else objFallback(); } },
    hideObjective() { st.objective = null; objFallback(); },
    // "הבא בסיפור" — מוצג כשאין מטרה של משימה (missions/engine.js, syncStoryNext)
    // head — הכותרת הקטנה: 'הבא בסיפור' / 'בינתיים' (עבודה קרובה) / 'העיר ממשיכה' (אחרי הסוף)
    storyNext(text, head) { st.storyNext = text || null; st.storyHead = (text && head) || null; if (!st.objective) objFallback(); },
    setMarker(id, m) { if (m && Number.isFinite(m.x) && Number.isFinite(m.z)) { markers.set(id, { ...m }); fullmap && fullmap.markDirty(); } },
    removeMarker(id) { markers.delete(id); fullmap && fullmap.markDirty(); },
    markers: () => [...markers.entries()].map(([id, m]) => ({ id, ...m })),
    setGps(t) { return setGps(t, { mission: !(t && t.kind === 'user'), user: !!(t && t.kind === 'user'), label: t && t.label }); },
    phoneMessage(from, text, opts = {}) { if (phone) phoneMessage(from, text, opts); },
    // שם הדובר של שורה מסוימת ("הרופא" במקום "לקוח") — missions/comms.js, לפני שהיא נאמרת
    // מאיפה השיחה ("בקשר"): במקום "בטלפון" בכתובית
    callSource(src) { st.callSrc = src || ''; },
    callOver() { const c = st.call; if (c) { if (!c.hands) { phone.dropCall(c.byPhone); c.hands = true; } endCall(); } st.callNow = null; }, // עומדים כבר מול מי שהתקשר
    callWith(id, name, out) { st.callOut = !!out; const k = st.call && st.call.caller; if (k && (k.id !== 'client' || k.name !== resolveChar('client').name) && (k.id === 'client' || k.id !== id) && k.name !== name) endCall(); const c = resolveChar(id) || (name ? { ...resolveChar('client'), name, short: name, role: '' } : null); st.callPeer = c ? { c, t: performance.now() } : null; }, // שיחה שיוסף מדבר בה ראשון: עם מי
    lineName(id, name) { if (!id || !name) return; if (st.lineNames.size > 60) st.lineNames.clear(); st.lineNames.set(id, String(name)); },
    // args — למסך פנימי: openPhone('bizinfo', { id, title }) פותח את הנכס, ו"חזרה" חוזרת לרשימה
    openPhone(app, args) { if (app === 'escape' && U && U.escapeHall) { U.escapeHall(); return; } // מסך מלא, לא אפליקציה
      if (!phone || menus.isOpen) return false;
      if (fullmap.isOpen) closeMap();
      if ((app === 'bizinfo' || app === 'bizbranches') && args && args.id) { phone.open('business'); phone.openApp('bizinfo', args); if (app !== 'bizinfo') phone.openApp(app, args); return true; }
      return phone.open(app);
    },
    closePhone() { return phone ? phone.close() : false; },
    /** בסיס המפה על קנבס אחר (מסך המחשב בבית: home/mine/office.js). cam: {x, z, s, rot, cx, cy, w, h} */
    paintMap(g, cam, dpr = 1) { if (!U.map) return false; drawBase(g, U.map, cam, U.pal, { dpr, roadScale: 0.9, tiles: U.tiles }); return true; },
    openMap() { return fullmap ? openMap(false) : false; },
    news: () => U && U.news, // "חדשות טורבו" (news.js): rows(), best(), save(), load()
    closeMap() { return fullmap ? closeMap() : false; },
    // (r8-map) מצב המשבצות של המפה הצבעונית, והזזת המפה הפתוחה — לבדיקות ולמדידה
    mapTiles() { return tiles ? { ...tiles.stats(), usable: tiles.usable, miss: fullmap.miss, owned: fullmap.owned, drawMs: +fullmap.drawMs.toFixed(1), color: !!U.colorMap } : null; },
    mapView(x, z, s) { fullmap.setView(x, z, s); return fullmap.view(); },
    /** המקומות שברשימה "לאן נוסעים?" (לבדיקות ולמערכות אחרות) — כמו שנבנו בפתיחת המפה האחרונה */
    places() { return fullmap ? fullmap.places().map((r) => ({ id: r.id, group: r.group, kind: r.kind ? { id: r.kind.id, name: r.kind.name } : null, src: r.src, ref: r.ref, name: r.name, cat: r.cat.slice(), mine: r.mine, sign: r.sign || '', shut: r.shut, outdoor: !!r.outdoor, x: r.x, z: r.z })) : []; },
    isOpen,
    /** השחקן קורא או מדבר: חלון, תפריט, טלפון, שיחה או כתובית → 'busy' · כרטיס הוראות פתוח → 'card' · אחרת null */
    reading: () => (!hud ? null : isOpen() || menus.choiceOpen || st.call || st.cine || (subEl && subEl.classList.contains('on')) ? 'busy' : root.querySelector('.mbrief.on') ? 'card' : null),
    inCall: () => !!st.call, // שיחה על המסך: isOpen() אומר 'phone', אבל השחקן ממשיך לשחק
    choiceOpen: () => !!(menus && menus.choiceOpen),
    choice(id, question, options, o) { if (menus) showChoice(id, question, options, o); },
    // סגירת חלון בחירה לפי id (missions — כשההצעה פגה). בלי id — כל חלון פתוח. גם בחירה שמחכה בתור
    // הנחיה קבועה וגדולה (במרכז למטה) עם מקשים: { keys:['F'], text, sub, small? } · null — מסתירה (r9-home: דלת הבית).
    // אחת בכל פעם: של המערכת שקראה לכאן גוברת על ההנחיה של תפריט המקום
    prompt(p) { st.extPrompt = p || null; applyPrompt(); },
    /** (r6-bikes) הנחיה בעדיפות אחרונה (אופניים): כל הנחיה אחרת גוברת עליה */
    promptLow(p) { st.lowPrompt = p || null; applyPrompt(); return !!p && !st.extPrompt && !st.missionPrompt && !(places && places.prompt()); }, // true — זו ההנחיה שרואים
    /** (r8-clear) המקש של המשימה עכשיו: { keys, text, sub?, small?, over? } — over: גובר על הנחיה אחרת · null — אין */
    missionPrompt(p) { const k = p ? [p.keys, p.text, p.sub, p.over].join() : ''; if (k === st.missionKey) return; st.missionKey = k; st.missionPrompt = p || null; applyPrompt(); },
    missionFoot(on) { if (!!on === !!st.missionFoot) return; st.missionFoot = !!on; applyPrompt(); },
    /** (r8-clear) רמז שנשאר מתחת למטרה; loud — המסגרת פועמת. '' — מוחק */
    objectiveHint(text, loud) { if (hud) hud.setObjHint(text, loud); return !!hud; },
    /** (r8-clear) החץ שעל הדבר הבא (pointer.js): {x, y, z, top?, label, loud} · null */
    isCine: () => st.hudMode === 'cine',
    bannerOn: () => !!(hud && hud.bannerOn && hud.bannerOn()),
    sceneOn: () => !!root && root.dataset.hud === 'cine', sceneOff, // מצב סצנה על המסך, מכל מקור שהוא
    pointer(p) { if (pointer) pointer.set(p); return !!pointer; }, pointerState: () => (pointer ? pointer.state() : null),
    // "תפריט המקום" (places.js): מקום נוסף שנפתח ב-F — { id, name, x, z, r?, sub?, open(), close?(), when?() }
    addPlace: (def) => (places ? places.add(def) : false),
    removePlace: (id) => (places ? places.remove(id) : false),
    placeNear: () => placeNear(),
    // עזרה: מסך F1 (עוצר את המשחק) וכרטיס ההוראות של המשימה (בלי id — הפעילה)
    openHelp() { return help ? help.openScreen() : false; },
    closeHelp() { return help ? help.closeScreen() : false; },
    showBrief(id) { return help ? help.showCard(id, { manual: true }) : false; },
    briefOpen() { return help ? help.cardOpen() : false; },
    /** pending — גם כרטיס שעוד לא הוצג (הזינוק של הראלי) */
    closeBrief(o) { return help ? help.closeCard('api', !!(o && o.pending)) : false; },
    // r7-carnav: הניווט של מסך הרכב (carnav.js) — vehicles מצייר אותו בתא: { canvas, warm(), frame(…), stop(), state() }
    carNav: () => carNav,
    // מסלול ה-GPS הנוכחי (קריאה בלבד, עותק): { x, z, label, len, pts:[[x,z]...] } או null
    gps() { const g = st.gps; return g ? { x: g.x, z: g.z, label: g.label, len: g.len, user: g.user, pts: g.pts.map((q) => [q[0], q[1]]) } : null; },
    /** מזהה הבחירה הפתוחה עכשיו, או null */
    choiceNow: () => (menus && menus.choiceOpen ? menus.choiceId : null),
    closeChoice(id) {
      if (!menus) return false;
      let did = false;
      if (st.pendingChoice && (id == null || st.pendingChoice[0] === id)) { st.pendingChoice = null; did = true; }
      if (menus.choiceOpen && (id == null || menus.choiceId === id)) did = menus.closeChoice('api') || did;
      return did;
    },
    /** מסך מלא של מערכת אחרת (חדרי בריחה): screen({ el, key(code, e) → true אם טופל, onClose, see: true — רואים את העולם מאחוריו }) → { close } או null.
     *  נפתח גם מעל מסך הפתיחה וההפסקה. כל המקשים מגיעים רק אליו, והעכבר משתחרר */
    screen(o) {
      if (!root || !o || !o.el) return null; if (st.screen) st.screen.close();
      if (phone.isOpen) phone.close(); if (fullmap.isOpen) closeMap(); if (menus.choiceOpen) menus.closeChoice('hall');
      try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* */ }
      o.el.classList.add('uiscreen'); root.append(o.el); root.classList.toggle('screened', !o.see); if (!o.see && st.lastMode === 'play') safe('render', 'hideWorld', true);
      const S = { key: o.key, close() { if (st.screen !== S) return; st.screen = null; o.el.remove(); root.classList.remove('screened'); safe('render', 'hideWorld', false); for (const a of ['action', 'use', 'pause', 'up', 'down', 'left', 'right']) { ctx.input.consume(a); if (ctx.input.hush) ctx.input.hush(a); } if (o.onClose) o.onClose(); } };
      st.screen = S; return S;
    },
    screenOpen: () => !!st.screen,
    /** ערכת הכלים של הממשק, למסך של מערכת אחרת (systems/taxi/hall.js) */
    kit: () => U,
    /** מעבר למקום רחוק מאחורי מסך קצר, כשהעיר סביבו נבנית (src/ui/warp.js · travel): travel(x, z, name, move, { title, sub, icon, row }) */
    travel(x, z, name, move, look) { if (U && U.warp && U.warp.travel) return U.warp.travel(x, z, name, move, look); move(); return Promise.resolve(); },
    /** מקשים של מקום, רק כשאין שום חלון פתוח: onKeys((code, e) => true אם טופל) · onKeys(null) */
    onKeys(fn) { st.keys = fn || null; },
    /** אלמנט של מקום על שכבת המשחק (מתחת לתפריטים): layer(el) → פונקציה שמסירה */
    layer(el) { if (!root) return () => {}; root.insertBefore(el, root.firstChild ? root.firstChild.nextSibling : null); return () => el.remove(); },
    /** חדרי בריחה (systems/escape): escapeHall({ pick? }) — הקוד נטען בפתיחה הראשונה. → Promise<bool> */
    escapeHall(o) { return U && U.escapeHall ? U.escapeHall(o) : Promise.resolve(false); },
    /** מסך הרכבים, מכל מקום: carHall({ place, title, filter, onBuy, … }) — כל האפשרויות בראש ui/shop/carhall.js. true — נפתח */
    carHall(o) { if (!hall || st.lastMode !== 'play') return false; if (phone.isOpen) phone.close(); if (fullmap.isOpen) closeMap(); if (menus.choiceOpen) menus.closeChoice('hall'); return hall.open(o || {}); },
    /** מסך השדרוגים של המוסך: tuneHall({ tab }) — ui/shop/tunehall.js. true — נפתח */
    tuneHall(o) { if (!tune || st.lastMode !== 'play') return false; if (phone.isOpen) phone.close(); if (fullmap.isOpen) closeMap(); if (menus.choiceOpen) menus.closeChoice('hall'); if (hall.isOpen) hall.close(); return tune.open(o || {}); },
    closeTuneHall() { return tune ? tune.close() : false; },
    // r8-goals: רגע פנוי להודעה (אותם תנאים כמו המבזק של החדשות), הדרגה בראש המסך, וכרטיס "הישג חדש" עם ציור
    talking: () => !!(subEl && subEl.classList.contains('on')), // כתובית על המסך
    quiet: () => !!hud && st.lastMode === 'play' && !safe('sky', 'busy') && !st.cine && !st.call && !isOpen() && !menus.choiceOpen && !calm() && !safe('missions', 'active') && !safe('audio', 'speaking') && !(subEl && subEl.classList.contains('on')),
    refreshCareer() { if (hud) hud.status.markCareer(); },
    goalSheet(o) { if (hud) goalSheet(o); },
    /** מצב הצילום (photo.js): open, close, on, shoot … */
    photo: () => (U ? U.photo : null),
    districtName: (x, z) => ((U && U.district(x, z)) || {}).name || '',
    /** מצלמת הטלפון (camera.js): open, close, on, shoot … */
    camera: () => (U ? U.camera : null),
    goalCard(o) { if (hud) goalCard(o || {}); },
    closeCarHall() { return hall ? hall.close() : false; },
    /** מתקרבים אל המקום שמוכר רכבים — הצילום מתחמם ברקע */
    carHallWarm() { return hall ? hall.warm() : Promise.resolve(false); },
    /** נכנסים לחנות — ציורי המוצרים נטענים כבר עכשיו, ומסך הקנייה נפתח מלא ב-F הראשון */
    preloadShop() { return menus ? menus.preloadShop() : undefined; },
    /** כמה מילים על המסך השחור של fade (null — מוחק) */
    fadeText(title, sub) {
      if (!fadeEl) return;
      fadeEl.replaceChildren(...(title ? [h('div', { style: 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#f6e7c3;text-align:center' }, h('div', { style: 'font-size:clamp(34px,6vw,64px);font-weight:800', text: title }), sub ? h('div', { style: 'font-size:clamp(16px,2.2vw,22px);opacity:.8', text: sub }) : null)] : []));
    },
    fade(toBlack, ms = 600) {
      if (!fadeEl) return;
      fadeEl.style.transitionDuration = Math.max(0, ms | 0) + 'ms';
      fadeEl.classList.toggle('on', !!toBlack);
    },
    // r2-unstuck: המסך שחור עכשיו (fade פתוח) — לשומר הכללי של השחקן (player/rescue.js)
    faded: () => !!(fadeEl && fadeEl.classList.contains('on')),
    // סצנה של משימה (missions/actions/ch56_kit.js): הממשק במצב קולנוע בלי לעצור את המשחק. תפריט/מפה שנפתחו — קודמים
    cine(on) { st.cine = !!on; if (on) { if (st.call && !st.call.hands) callToHands(); if (phone.isOpen) phone.close(); } if (safe('core', 'mode') === 'play' && !fullmap.isOpen) setHudMode(on ? 'cine' : 'on'); return true; },
    // סצנה עם מצלמה של פרקים 3–4 (missions/actions/ch34_kit.js cine): שיחה — כתובית בלבד, בלי טלפון גדול על התמונה
    scene(on) { st.scene = !!on; if (on) { callToHands(); if (phone.isOpen) phone.close(); } return true; },
    // סרט הפתיחה או מסך הפתיחה פעילים — השליטה נעולה בכוונה
    cinematic() {
      try { const o = U.opening; return !!(o && ((o.film && o.film.playing) || (o.title && o.title.on))); } catch { return false; }
    },
  };

  return {
    id: 'ui',
    needs: ['core'],
    alwaysUpdate: true,
    async init(c) {
      ctx = c;
      root = h('div', { class: 'hudfb tcui' });
      ctx.el.hud.appendChild(root);
      const tok = readTokens(root, TOKENS);
      const pal = {};
      const pt = readTokens(root, Object.values(PAL).map((v) => 'ui-map-' + v));
      for (const [k, v] of Object.entries(PAL)) pal[k] = pt['ui-map-' + v];
      darkPal = { ...pal, halo: 'rgba(0,0,0,.55)' };
      U = {
        ctx, tok, pal, rootEl: root, objective: () => st.objective, storyNext: () => st.storyNext, storyHead: () => st.storyHead || 'הבא בסיפור', map: null, gpsEngine: null, test: !!ctx.test, params: ctx.params, nitroOn: false,
        busy: () => busy(), calm: () => calm(), cine: () => st.hudMode === 'cine', api: safe, emit: (t, p) => ctx.emit(t, p), settings: (k) => ctx.settings.get(k),
        time, chars: () => st.chars, char: resolveChar, chapters: () => st.chapters, stations: stationList,
        playerPose: pose, money: () => safe('economy', 'money') || 0, district: (x, z) => safe('world', 'district', x, z),
        poi: (id) => safe('world', 'poi', id),
        setGps: (t, o) => setGps(t, o), gpsRoute: () => st.gps, gpsTarget: () => st.gps, allMarkers, policeBlips: (out) => safe('police', 'blips', out) || 0, openMap: () => openMap(false), closeMap: () => closeMap(), openPlaces: () => { openMap(false); fullmap.focusList(); },
        toast: (t, o) => hud.toast(t, o),
        /** קנייה באפליקציה בטלפון: מעל ₪5,000 הלחיצה הראשונה שואלת, והשנייה קונה */
        sureBuy: (key, price) => sureP.ask(key, price) || (hud.toast(`קנייה גדולה: ללחוץ שוב כדי לשלם ${fmtMoney(price)}`, { kind: 'warn', icon: 'shop' }), false),
        messages: () => st.messages, threads, thread: (id) => st.messages.filter((m) => m.from === id), lastMessage: (id) => { for (let i = st.messages.length - 1; i >= 0; i--) if (st.messages[i].from === id) return st.messages[i]; return null; },
        unreadCount: () => st.messages.filter((m) => !m.read && !m.me).length, unreadFrom: (id) => st.messages.some((m) => m.from === id && !m.read && !m.me),
        markRead: (id) => { for (const m of st.messages) if (m.from === id) m.read = true; },
        saveMeta, doSave: (sv) => { st.savingByHand = true; let ok = false; try { ok = !!safe('core', 'save', sv); } finally { st.savingByHand = false; } if (ok) saveMetaSet(sv); return ok; },
        menuContinue: () => { safe('core', 'resume'); },
        menuNewGame: () => {
          ctx.emit('ui:newgame', {});
          const had = safe('core', 'hasSave', 'auto');
          if (!(had && safe('core', 'newGame'))) safe('core', 'resume');
        },
        // "המשך" / "משחק חדש" במסך הפתיחה → הפתיחה (משבצות, סרט). אם הקובץ שלה עוד נטען — מחכים לו (עד ~3 שנ'), ורק אז הדרך הישנה
        titleAction(kind) {
          const o = U.opening;
          if (o && o.title && o.title.on) { o.title.menuAction(kind); return true; }
          if (o !== null && st.openingP) { // הקובץ עוד נטען, או שהמעוף עוד לא התחיל (טוען את title.json)
            let n = 0;
            const retry = () => {
              const t = U.opening && U.opening.title;
              if (t && t.on) t.menuAction(kind);
              else if (++n < 60 && U.opening !== null) setTimeout(retry, 50);
              else if (kind === 'new') U.menuNewGame(); else U.menuContinue();
            };
            st.openingP.then(retry, retry);
            return true;
          }
          return false;
        },
        menuResume: () => safe('core', 'resume'),
        menuPhoto: () => { safe('core', 'resume'); U.photo.open(); },
        menuTitle: () => safe('core', 'setMode', 'menu'),
        menuMap: () => openMap(true),
        menuFocus: (el) => { if (menus) menus.navFocus(el); },
        onCallHangup: () => { if (st.call) { const c2 = st.call; st.call = null; clearTimeout(c2.endT); } },
      };
      await loadData();
      hud = createHud(U);
      U.hud = hud;
      pointer = createPointer(root, safe);
      U.mapBusy = () => hud.baseBusy();
      carNav = createCarNav(U); // r7-carnav: הניווט על המסך שבתוך הרכב
      fullmap = createFullMap(U);
      phone = createPhone(U);
      if (!ctx.test || (ctx.params && ctx.params.get('newplaces'))) newPlaces = createNewPlaces({
        done: () => (safe('missions', 'list') || []).filter((m) => m.status === 'done' && /^m\d/.test(m.id)).length, pos: pose,
        free: () => st.lastMode === 'play' && !st.cine && !st.call && !isOpen() && !menus.choiceOpen && !calm() && !busy() && !safe('missions', 'active') && !(safe('police', 'wanted') > 0) && !safe('sealife', 'diving') && !safe('city', 'funpark')?.riding(),
        at: () => collect(U).map((r) => ({ id: r.id.replace(/^room_/, ''), x: r.x, z: r.z })), send: (t) => phoneMessage('mordechai', t),
      });
      menus = createMenus(U);
      U.news = createNews({ api: safe, on: (t, fn) => { ctx.on(t, fn); listeners.push([t, fn]); }, clock: () => ({ day: ctx.clock.day, label: ctx.clock.label() }), names: () => ctx.data.json('story/side.json'), changed: () => { if (phone) { phone.hook('onEvent', 'ui:news', {}); if (phone.app === 'home') phone.refresh(); } } });
      hall = createCarHall(U, ctx); U.hall = hall; tune = createTuneHall(U, ctx); U.tune = tune;
      U.photo = createPhoto(U, { hide(on) { st.photo = on; if (on) { if (phone.isOpen) phone.close(); menus.closeChoice('photo'); closeMap(true); setHudMode('off'); root.classList.add('photoing'); } else { root.classList.remove('photoing'); } } });
      U.camera = createCamera(U, { hide(on) { st.cam = on; if (on) { if (phone.isOpen) phone.close(); menus.closeChoice('camera'); closeMap(true); setHudMode('off'); root.classList.add('camming'); } else { root.classList.remove('camming'); if (st.lastMode === 'play') setHudMode(st.cine ? 'cine' : 'on'); } }, toPhone: () => { phone.open(); phone.focus('camera'); }, indoors: () => indoors(U) });
      help = createHelp(U, () => ({
        mode: st.lastMode, menuKind: menus.isOpen ? menus.kind : null, menuSub: menus.isOpen && menus.sub, open: isOpen(), choice: menus.choiceOpen,
        placeOpen: places ? places.openId() : null, nChoices: menus.choiceCount, shop: !!menus.shop, get overlay() { return overlayOpen(); }, wide: !!(phone && phone.wide),
        call: st.call ? (st.call.hands ? 'hands' : 'phone') : null, subOn: !!(subEl && subEl.classList.contains('on')),
        storyNext: st.storyNext, storyHead: st.storyHead, hud: st.hudMode,
      }));
      U.help = help;
      U.screen = (o) => api.screen(o); U.playing = () => st.lastMode === 'play' && !st.cine; // חדרי בריחה
      U.escapeHall = async (o = {}) => { if (!U.escape) U.escape = (await import('../escape/hall.js')).createEscapeHall(U, ctx); return U.escape.open(o); };
      places = createPlaces(U, {
        phone,
        applyPrompt,
        on: (t, fn) => { ctx.on(t, fn); listeners.push([t, fn]); },
        state: () => ({ mode: st.lastMode, menu: menus.isOpen, map: fullmap.isOpen, choice: menus.choiceOpen, ext: !!st.extPrompt && !st.extPrompt.soft, sub: !!(subEl && subEl.classList.contains('on')) }),
      });
      U.placeNear = () => placeNear();
      U.softE = () => { const x = st.extPrompt; if (!x || st.missionFoot) return null; const m = x.soft ? null : /(?:^| · )E — ([^·]+)/.exec(x.sub || ''); return x.soft ? x.text : m ? m[1].trim() : null; }; // "E — לעלות על הסירה": גם בשורת המקשים
      U.airNow = () => { const a = safe('vehicles', 'airState'); return a || null; }; // r5-fly: מצב כלי הטיס של השחקן (שורת המקשים)
      subWho = h('span', { class: 'who' });
      subSrc = h('span', { class: 'src' });
      subTxt = h('span', { class: 'txt' });
      subEl = h('div', { class: 'sub' }, subSrc, subWho, subTxt);
      fadeEl = h('div', { class: 'fade' });
      fpsEl = h('div', { class: 'fpsm', style: { display: ctx.settings.get('showFps') ? '' : 'none' } });
      root.append(hud.root, h('div', { class: 'subs' }, subEl), menus.choiceEl, phone.root, fullmap.root, hall.root, tune.root, menus.root, help.root, h('div', { class: 'lbox t' }), h('div', { class: 'lbox b' }), fadeEl, fpsEl);
      if (ctx.params.has('nohud')) root.style.display = 'none';
      wire();
      watchScene();
      setBlur(safe('render', 'quality'));
      hud.setMoney(safe('economy', 'money') || 0, 0, 'load');
      hud.status.reload();
      loadFonts();
      hud.setWanted(safe('police', 'wanted') || 0, 0);
      st.weather = safe('render', 'weather') || 'clear';
      const s0 = safe('audio', 'station');
      if (s0) hud.setRadio(stationInfo(s0));
      hud.setListening(safe('audio', 'listening'));
      const np = safe('audio', 'nowPlaying');
      hud.setSong(np && np.title);
      window.addEventListener('keydown', onKeyDown, true);
      window.addEventListener('keyup', onKeyUp, true);
      window.addEventListener('resize', resize);
      resize();
      loadLineKinds();
      import('../../ui/warp.js').then((m) => { if (hud) U.warp = m.attachWarp(U); }).catch((e) => ctx.warn('warp', e && e.message)); // F4 — קפיצה למקום (לבדיקה)
      st.openingP = import('../../ui/opening/index.js').then((m) => { if (hud) U.opening = m.attachOpening(U); }).catch((e) => { U.opening = null; ctx.warn('opening', e && e.message); }); // הפתיחה: src/ui/opening
    },

    // r6-cpu: המפה (Path2D של כל העיר) וגרף ה-GPS — מאחורי מסך הטעינה, ולא בפריים הראשון של המשחק (systems.prewarmAll
    // רץ אחרי שכל המערכות עלו, אז world.data כבר קיים). אם אין עדיין נתונים — כמו קודם, בפריים הראשון שיש
    async prewarm() {
      if (!hud || st.built) return null;
      const w = safe('world', 'data');
      if (!w) return null;
      st.built = true;
      U.map = buildMap(w);
      addHomePoi(); addFishPois(); try { syncGrowthPois(); } catch (e) { /* */ }
      if (w.roads) { try { U.gpsEngine = createGps(U.map); } catch { U.gpsEngine = null; } }
      carNav.warm();
      fullmap.markDirty();
      return { mapMs: U.map.buildMs || 0 };
    },
    update() {
      if (!hud) return;
      const inp = ctx.input;
      const mode = st.lastMode;
      if (st.escUse && !--st.escUse) inp.setVirtual('use', false); // Esc שיצא מלוח של מקום
      if (st.screen || (hall && hall.isOpen) || (tune && tune.isOpen) || (U.photo && U.photo.on) || (U.camera && U.camera.on)) return;
      if (inp.pressed('phone') && !menus.isOpen && !fullmap.isOpen && mode !== 'cutscene') { if (!phone.isOpen) phone.open(); else if (!(places && places.keyPhone())) phone.close(); }
      if (inp.pressed('map') && !menus.isOpen && mode !== 'cutscene' && mode !== 'menu') { if (fullmap.isOpen) closeMap(); else openMap(false); }
      // F — תפריט המקום שלידו (אחרי missions: פעולה במשימה כבר קיבלה את F אם הייתה לה)
      if (places) places.update(inp); if (newPlaces && ++placeTick >= 60) { placeTick = 0; newPlaces.tick(); }
    },

    frame(alpha, real) {
      if (!hud) return;
      const tf0 = performance.now();
      if (!st.built) {
        const w = safe('world', 'data');
        if (w || !ctx.api('world') || ctx.status('world') === 'failed' || st.domAge > 5) {
          st.built = true;
          U.map = buildMap(w || null);
          addHomePoi(); addFishPois(); try { syncGrowthPois(); } catch (e) { /* */ }
          if (w && w.roads) { try { U.gpsEngine = createGps(U.map); } catch { U.gpsEngine = null; } }
          fullmap.markDirty();
        }
      }
      const dt = Math.min(0.25, real || 0.016);
      st.domAge += dt;
      if (st.lastMode === 'play') menus.choiceTick(dt); // עובד רק כשחלון בחירה פתוח
      // r6-cpu: קריאות בלי הקצאה בכל פריים (positionInto / getInto / telemetryInto, ו-spec במטמון לפי הדגם)
      const p = poseNow() || POSE0;
      const vid = safe('player', 'vehicle');
      let rpm = 800, gear = 'N', nitro = 0, vmax = 200;
      if (vid) {
        const tl = fr.V.telemetryInto ? fr.V.telemetryInto(vid, fr.tl) || EMPTY : safe('vehicles', 'telemetry', vid) || EMPTY;
        const v = fr.V.getInto ? fr.V.getInto(vid, fr.v) || EMPTY : safe('vehicles', 'get', vid) || EMPTY;
        const spec = v.type ? specOf(v.type) || EMPTY : EMPTY;
        rpm = tl.rpm || 800;
        nitro = Number.isFinite(tl.nitro) ? tl.nitro : 0;
        const kmh = Math.abs(p.kmh || v.kmh || 0);
        gear = (v.speed || 0) < -0.5 ? 'R' : kmh < 1 ? 'N' : String(tl.gear || 1);
        const vk = spec.vmax ? spec.vmax * 3.6 : 200;
        vmax = clamp(Math.ceil((vk * 1.1) / 40) * 40, 160, 320);
        if (v.type === 'bicycle') { gear = ''; nitro = 0; vmax = 60; } // (r6-bikes) בלי הילוכים וניטרו
        if (v.type === 'horse') { gear = ''; nitro = 0; vmax = 60; } // (r8-herd)
        if (v.type === 'tractor') nitro = 0; // (r7-farm) לטרקטור אין ניטרו
      }
      const hs = fr.hs;
      hs.x = p.x; hs.z = p.z; hs.heading = p.heading || 0; hs.kmh = Math.abs(p.kmh || 0); hs.rpm = rpm; hs.gear = gear; hs.nitro = nitro; hs.nitroOn = U.nitroOn; hs.vmax = vmax; hs.inCar = !!vid; hs.cart = !vid && !!safe('farm', 'riding'); hs.cab = !vid && !!safe('taxi', 'keys');
      const MK = ctx.engine && ctx.engine.marks; // ?test&budget — מקטעי זמן (core/main.js)
      let tk = MK ? performance.now() : 0;
      const upd = hud.frame(real, hs);
      if (pointer) pointer.frame(vid ? p : safe('player', 'puppetPos') || p);
      if (MK) { const t = performance.now(); MK.add('ui.hud', t - tk); tk = t; }
      if (upd) {
        const t = time();
        hud.setClock(t.label, t.day, st.weather, t.night);
        const act = safe('missions', 'active');
        if (act && st.objective) hud.setObjTime(act.timeLeft);
        if (st.call && !st.call.hands && vid && Math.abs(p.kmh || 0) > 15) callToHands();
        notifTick();
        if (st.call && st.call.hands) hud.setHandsfree(st.call.caller, nameOf(st.call.caller), (performance.now() - st.call.t0) / 1000);
        phone.tick();
        st.gpsCheck += 0.1;
        if (st.gpsCheck >= 1) {
          const tg = MK ? performance.now() : 0;
          st.gpsCheck = 0; checkGps(); if (fullmap.isOpen) fullmap.markDirty();
          if (MK) MK.add('ui.gps', performance.now() - tg);
        }
        if (fpsEl.style.display !== 'none') { const ft = st.fps.v + ' FPS'; if (fpsEl.textContent !== ft) fpsEl.textContent = ft; }
        if (MK) { const t = performance.now(); MK.add('ui.tick', t - tk); tk = t; }
      }
      mapTick(real || 0, hs.kmh, st.lastMode);
      fullmap.frame(); hall.tick(); tune.tick();
      help.frame(dt);
      if (MK) MK.add('ui.rest', performance.now() - tk);
      st.fps.n++; st.fps.t += real || 0;
      if (st.fps.t >= 1) { st.fps.v = Math.round(st.fps.n / st.fps.t); st.fps.n = 0; st.fps.t = 0; }
      const tf = performance.now() - tf0;
      st.perf.avg = st.perf.avg * 0.95 + tf * 0.05;
      st.perf.max = Math.max(st.perf.max * 0.995, tf);
    },

    save: () => ({ messages: st.messages.slice(-80), news: U.news ? U.news.save() : null, places: newPlaces ? newPlaces.save() : [] }),
    load(slice) {
      if (U && U.news) U.news.load(slice && slice.news); if (newPlaces) newPlaces.load(slice && slice.places);
      if (slice && Array.isArray(slice.messages)) st.messages = slice.messages.filter((m) => m && typeof m.text === 'string').slice(-240);
      // מה שהיה על המסך לפני הטעינה: שיחה פתוחה, מסך שחור, ההנחיה של הדלת
      st.pendingChoice = null; st.gift = null;
      if (st.call) endCall();
      st.extPrompt = null; if (hud) applyPrompt();
      if (fadeEl) fadeEl.classList.remove('on');
      if (hud) { hud.setMoney(safe('economy', 'money') || 0, 0, 'load'); hud.status.markCareer(true); hud.status.markAssets(); }
    },
    snapshot: () => ({
      open: isOpen(),
      phoneApp: phone && phone.isOpen ? phone.app : null,
      digitPicks: !!(menus && menus.digitPicks), // מספר רק בוחר, F מאשר
      shop: menus && menus.shop ? menus.shop.state() : null, // מסך הקנייה הפתוח
      hall: hall ? hall.state() : null, // מסך הרכבים
      tune: tune ? tune.state() : null, // מסך השדרוגים
      place: places ? places.nearId() : null,
      placeOpen: places ? places.openId() : null,
      menu: menus && menus.isOpen ? menus.screen : null,
      objective: st.objective,
      storyNext: st.storyNext,
      gps: st.gps ? { x: Math.round(st.gps.x), z: Math.round(st.gps.z), len: Math.round(st.gps.len), pts: st.gps.pts.length, onRoads: !st.gps.straight } : null,
      markers: markers.size,
      lines: st.lineKinds.size,
      frameMs: Math.round(st.perf.avg * 100) / 100,
      frameMaxMs: Math.round(st.perf.max * 100) / 100,
      messages: st.messages.length,
      unread: st.messages.filter((m) => !m.read && !m.me).length,
      call: st.call ? (st.call.hands ? 'handsfree' : 'phone') : null,
      map: U && U.map ? { ok: U.map.ok, cells: U.map.cells.size, ms: U.map.buildMs || 0, home: U.map.pois.some((q) => q.id === 'player_home'), sky: U.map.pois.some((q) => q.id === 'sky_tower'), shul: U.map.pois.some((q) => q.id === 'great_synagogue'), cable: !!U.map.cable, cablePois: U.map.pois.filter((q) => /^cablecar_/.test(q.id)).length } : null,
      help: help ? help.snapshot() : null,
      ...(hud ? hud.snapshot() : {}),
    }),
    dispose() {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('resize', resize);
      clearTimeout(st.subTimer);
      if (st.call) clearTimeout(st.call.endT);
      if (menus) menus.close();
      if (root) root.remove();
      hud = null; carNav = null;
    },
    api,
  };
}
