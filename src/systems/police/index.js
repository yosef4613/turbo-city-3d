// משטרה — המערכת המלאה: רמת חיפוש 0–5, עבירות → חום → כוכבים, ניידות שנוהגות דרך vehicles (אותה פיזיקה)
// עם בקר מרדף משלנו (ניווט על גרף הכבישים, יירוט, חסימה, PIT), מחסומים ב-4+, מסוק עם זרקור ב-3+,
// עיגול חיפוש כשלא רואים את השחקן, בריחה (מחוץ לעיגול + זמן — כוכב אחרי כוכב) ו"נתפסת" (קנס, בלי עונש מתסכל).
// הוגנות: ניידת לא נוצרת במקום שהשחקן רואה, לא מועברת כשהוא רואה, ובכל רמה אפשר לברוח.
// החוזה: PLAN.md, סעיף 12.10. המספרים: data/police/config.json.
import { AIR } from '../../shared/air_plan.js';
import { gateAhead } from '../../shared/bigbridges.js';
import { xingAhead } from '../../shared/crossing.js';
import { clamp, lerp, wrapAngle, headingOf, angleLerp } from '../../core/util.js';
import { createRoadNet } from './graph.js';
import { near8 } from '../../shared/north8.js';
import { lineClear } from './sight.js';
import { planRoute, lanePath, newPilot, followPath, steerTo } from './driver.js';
import { createPoliceFx } from './fx.js';
import { createScenario } from './scenario.js';

const CHECK = 6; // בדיקת ראייה ועבירות — כל 6 צעדים (10 פעמים בשנייה)
const fmt = (n) => new Intl.NumberFormat('he-IL').format(n);
const r1 = (v) => Math.round(v * 10) / 10;

// מדדי זמן (רק לבדיקה): חציון, 95% ו-99% של הצעדים
function pct(a) {
  if (!a.length) return {};
  const s = [...a].sort((x, y) => x - y);
  const q = (p) => +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(4);
  return { p50: q(0.5), p95: q(0.95), p99: q(0.99) };
}

export default function create() {
  let ctx = null;
  let C = null; // config
  let net = null;
  let fx = null;
  let scenario = null;
  let rngSpawn = null, rngSearch = null;

  // ---- מצב
  let enabled = true;
  let level = 0, heat = 0, peak = 0;
  let t = 0, tick = 0;
  let seen = false, wasSeen = false, wasSpotted = false; // מישהו מהמשטרה רואה את השחקן (בבדיקה האחרונה)
  let lastSeen = null; // {x,z,t,heading,speed}
  let search = null; // {x,z,r}
  let evade = 0, bust = 0;
  let stoodT = 0; // כמה זמן השחקן עומד בזמן מרדף
  let hush = 0; // צעדים עד שמוחקים הנחיה שנשארה מהמקום שבו נעצר
  let release = null; // אחרי מעצר: {t, x, z, heading}
  let disabledControl = false;
  let lastBustWarn = -99;
  let needFirst = false;
  let chaseT = -99; // מתי עלה הכוכב הראשון — אין מעצר לפני bust.minAfter שנ' (יש זמן להבין ולהגיב)
  let groundT = 0, heliBackT = -99; // מתי ניידת ראתה את השחקן לאחרונה · עד מתי המסוק מתדלק
  let lastSpawnT = -99, lastRbT = -99, lastSpottedT = -99;
  let informedUntil = -99; // עד מתי המשטרה יודעת איפה השחקן גם בלי לראות (דיווחים של אזרחים / משימה)
  let spawnSeq = 0;
  // r3-police-fair: משטרה הוגנת
  let missionId = null; // המשימה הפעילה (מ-mission:started)
  let softMission = false; // המשימה ברשימת "משטרה רכה" (config.soft)
  let missionWanted = false; // המשימה עצמה הזעיקה משטרה (מרדף/בריחה) — אז היא לא רכה
  let graceUntil = -99; // משימה שהתחילה עם כוכבים: עד מתי הניידות עוד לא יוצאות
  let calmUntil = -99; // אחרי אזהרה: כמה שניות בלי חום חדש
  let recentKmh = 0; // המהירות של השחקן רגע לפני מכה (דועכת לאט — המכה עצמה מורידה את המהירות)
  let starNote = null; // למה עלה הכוכב האחרון (לממשק)
  // מקום מכובד (בית הכנסת הגדול, r4-synagogue): השחקן בפנים — הניידות מחכות בכביש שבחוץ, בלי צפירה, בלי מעצר ובלי "בריחה";
  // הכוכבים נשמרים, והמרדף ממשיך כשיוצאים. { wait: [{x, z, heading}…] } או null
  // בתוך גדר שדה התעופה, על הקרקע: הניידות נעצרות בכביש שבחוץ, והשחקן יודע שזה הכלל
  const airside = (P) => { const A = AIR.airside; return P.x > A.x0 && P.x < A.x1 && P.z > A.z0 && P.z < A.z1 && (P.y ?? 0) < AIR.G + 6; };
  let nearTold = false; // פעם אחת בכל מרדף
  const nearSay = () => { if (nearTold) return; nearTold = true; A('ui').toast('ניידת מתקרבת — להתרחק או להסתתר', { ms: 4200, kind: 'warn', icon: 'badge' }); };
  let read = null, readAt = 0, cardT = 0;
  let stillT = 0; // מתי השחקן עמד לאחרונה בלי שניידת קרובה
  let fieldT = 0, fieldTold = false;
  let ward = null;
  const units = new Map(); // vid → unit
  let heli = null;
  const cool = new Map(); // מפתח → זמן אחרון (מניעת ספירה כפולה של אותה עבירה)
  const spawnLog = [];
  const perf = { n: 0, sum: 0, max: 0, n8: 0, sum8: 0, max8: 0, over1: 0, over06: 0, samples: [] };
  let vtype = 'police';
  let lightsOn = false;
  let pathBudget = 0;
  let signalNodes = [];
  const counts = { spawned: 0, despawned: 0, relocated: 0, busted: 0, escaped: 0, offenses: 0, pathFails: 0 };

  let emitMs = 0; // זמן שבילו מאזינים של מערכות אחרות בתוך האירועים שלנו (לא נספר בעלות שלנו)
  const emit = (type, payload) => {
    if (!scenario) return ctx.emit(type, payload);
    const a = performance.now();
    ctx.emit(type, payload);
    emitMs += performance.now() - a;
  };
  const A = (id) => ctx.api(id);
  const V = () => A('vehicles');
  const lv = (key, l = level) => { const a = C.levels[key]; return a[clamp(l, 0, a.length - 1)]; };

  // ---- השחקן
  // r6-cpu: ‏player() נקרא בכל צעד — אובייקט אחד לשימוש חוזר (אף אחד לא שומר אותו; מי שצריך — מעתיק ערכים),
  // והמיקום דרך player.positionInto (בלי הקצאה)
  const _pp = {}, _P = { x: 0, y: 0, z: 0, heading: 0, speed: 0, kmh: 0, vid: null, mode: 'drive' };
  function player() {
    const Pa = A('player');
    const p = Pa.positionInto ? Pa.positionInto(_pp) : Pa.position();
    if (!p || !Number.isFinite(p.x)) return null;
    const o = _P;
    o.vid = Pa.vehicle() || null;
    o.mode = Pa.mode() || 'drive';
    o.x = p.x; o.y = p.y || 0; o.z = p.z; o.heading = p.heading || 0; o.speed = p.speed || 0; o.kmh = p.kmh || 0;
    return o;
  }
  const _cars = [], _carPool = [], _vl = [];
  const _ul = []; // צילום של רשימת הניידות (במקום [...units.values()] בכל צעד)
  const unitsNow = () => { _ul.length = 0; for (const u of units.values()) _ul.push(u); return _ul; };

  // השחקן רואה את הנקודה? (לפני יצירת ניידת / העברה — הוגנות)
  function playerSees(P, x, z) {
    const dx = x - P.x, dz = z - P.z;
    const d = Math.hypot(dx, dz);
    if (d > C.spawn.playerView) return false;
    if (d > 45) {
      const ang = Math.abs(wrapAngle(headingOf(dx, dz) - P.heading));
      // המצלמה מאחורי הרכב רואה גם קצת לצדדים; ברגל המצלמה מסתובבת — כל הכיוונים
      if (P.mode === 'drive' && ang > (C.spawn.playerFov * Math.PI) / 360) return false;
    }
    return lineClear(A('city'), P.x, P.z, x, z, 4);
  }

  const nightK = () => {
    const h = ctx.clock.tod;
    if (h >= 20 || h < 5.5) return 1;
    if (h >= 18.6) return (h - 18.6) / 1.4;
    if (h < 6.6) return 1 - (h - 5.5) / 1.1;
    return 0;
  };

  // ---- רמה וחום
  // משטרה רכה: במשימה מהרשימה, כל עוד המשימה לא הזעיקה משטרה בעצמה
  const softNow = () => !!(missionId && softMission && !missionWanted && C.soft);
  const capLevel = () => (softNow() ? clamp(C.soft.cap ?? 1, 1, 5) : 5);

  function emitWanted(prev, reason) {
    emit('police:wanted', { level, prev, reason: reason || '', soft: softNow(), mission: missionId || null, kmh: starNote && starNote.t === t ? starNote.kmh : undefined });
  }

  function setLevel(n, reason, P) {
    n = clamp(Math.round(n), 0, 5);
    if (n === level) return;
    const prev = level;
    level = n;
    if (level > prev) {
      heat = Math.max(heat, C.levels.heat[level]);
      peak = Math.max(peak, level);
      if (prev === 0) {
        // הוזעקו: יודעים איפה זה קרה
        const p = P || player();
        if (p) { lastSeen = { x: p.x, z: p.z, t, heading: p.heading, speed: p.speed }; search = { x: p.x, z: p.z, r: lv('search') }; }
        evade = 0;
        bust = 0;
        heliBackT = -99;
        chaseT = t;
        needFirst = true;
      }
    } else {
      heat = Math.min(heat, C.levels.heat[level] + (level ? 4 : 0));
    }
    if (search) search.r = lv('search');
    sirens(level > 0);
    emitWanted(prev, reason);
    if (level === 0) {
      search = null;
      evade = 0;
      bust = 0;
      if (heli) heli.leaving = true;
      for (const u of units.values()) if (u.role !== 'patrol') leave(u);
    } else {
      // תפקידים לפי הרמה החדשה (מיירטים / PIT)
      assignRoles();
    }
  }

  function addHeatRaw(amount, reason, P) {
    if (!enabled || release || ward || t < calmUntil) return;
    const cap = capLevel();
    heat = clamp(heat + amount, 0, cap < 5 ? C.levels.heat[cap + 1] - 1 : C.levels.heat[5] + 60);
    let n = 0;
    for (let i = 5; i >= 0; i--) if (heat >= C.levels.heat[i]) { n = i; break; }
    if (n > cap) n = cap;
    if (n > level) setLevel(n, reason, P);
  }

  // פגיעה הוגנת (כמו 074x_citysvc במשחק הקודם): מתחת ל-minKmh — לא עבירה; מהיר — יותר חום.
  // המהירות: מה שהשחקן נסע רגע לפני המכה, או עוצמת המכה (שינוי המהירות, מ'/ש') — הגבוה מהשניים
  function hitKmh(e) {
    return Math.max(recentKmh, (Number(e && e.impulse) || 0) * 3.6);
  }
  function hitAmount(base, kmh) {
    const o = C.offenses;
    if (kmh < (o.minKmh ?? 0)) return 0;
    return base * (kmh >= (o.fastKmh ?? 1e9) ? (o.fastFactor ?? 1) : 1);
  }

  function witnessed() {
    if (heli && heli.sees) return true;
    for (const u of units.values()) if (u.sees && t - u.seeT < 0.25) return true;
    return false;
  }

  function offense(kind, P, { amount, force } = {}) {
    if (!enabled || release) return;
    const o = C.offenses;
    const w = force || witnessed();
    if ((kind === 'redLight' || kind === 'speeding') && !w) return;
    // במרדף (2+) עבירות תנועה קלות לא מעלות עוד כוכבים — רק "מחזיקות" את המשטרה על השחקן
    if ((kind === 'redLight' || kind === 'speeding') && level >= 2) { if (P) markSeen(P); return; }
    const base = amount ?? o[kind] ?? 0;
    const k = w ? o.witnessFactor : o.civilianFactor;
    counts.offenses++;
    if (w && P && level > 0) markSeen(P);
    addHeatRaw(base * k, kind, P);
    if (level > 0 && kind !== 'speeding') informedUntil = Math.max(informedUntil, t + C.dispatch);
  }

  function cooled(key, sec) {
    const last = cool.get(key);
    if (last != null && t - last < sec) return false;
    cool.set(key, t);
    return true;
  }

  function markSeen(P) {
    lastSeen = { x: P.x, z: P.z, t, heading: P.heading, speed: P.speed };
    if (level > 0) search = { x: P.x, z: P.z, r: lv('search') };
  }

  // ---- ניידות
  function pickType() {
    const types = V().types() || [];
    if (types.includes(C.vehicleType)) return C.vehicleType;
    return types.find((x) => /police/.test(x)) || types[0] || 'sedan';
  }

  function sirens(on) {
    if (ward) on = false;
    for (const u of units.values()) {
      if (u.role === 'leave' || u.role === 'patrol') { V().setSiren(u.vid, u.role === 'patrol' ? false : u.siren); continue; }
      u.siren = on;
      V().setSiren(u.vid, on);
    }
  }

  function spawnAt(x, z, heading, role) {
    const vid = V().spawn(vtype, { x, z, heading }, { driver: 'ai', livery: 'police' });
    if (!vid) return null;
    const spec = V().spec(vtype) || { len: 4.9, w: 1.9, h: 1.5, vmax: 50 };
    const v = V().get(vid) || { x, y: 0, z, heading };
    const u = {
      vid, role, pilot: newPilot(), spec,
      sees: false, seeT: -99, siren: role !== 'patrol' && level > 0 && !ward, born: t, seq: spawnSeq++,
      phase: (spawnSeq * 0.37) % 1, lat: ((spawnSeq % 3) - 1) * 2.4,
      prev: { x: v.x, y: v.y || 0, z: v.z, h: v.heading }, cur: { x: v.x, y: v.y || 0, z: v.z, h: v.heading },
      goal: null, searchPt: null, best: Infinity, progT: t, roadSpd: 14, leaveT: 0, rb: null, hitT: -99,
    };
    units.set(vid, u);
    V().setSiren(vid, u.siren);
    V().setLights(vid, lightsOn);
    counts.spawned++;
    return u;
  }

  // מקום לניידת חדשה: צומת 190–380 מ' מהשחקן, שהשחקן לא רואה, לא צמוד לניידת אחרת, ועדיף מאחוריו
  // צומת שסיור רגוע נוסע אליו: לא על מסלול הראלי או המירוצים. שם נוסעים מהר באמצע הדרך, ניידת שבאה ממול נתנה כוכב על נגיעה (r8-north)
  const paved = (n) => !n.links.some((l) => l.edge.off);
  function findSpawn(P, { ahead = false, min = C.spawn.min, max = C.spawn.max, noFront = false, strict = false } = {}) {
    if (!net) return null;
    let far = null, tries = 0; // far — קרוב בקו אווירי ורחוק בנסיעה (הגדה השנייה של הנהר): רק כשאין אחר, וב-strict אף פעם
    const fx = Math.sin(P.heading), fz = -Math.cos(P.heading);
    const cand = [];
    for (const n of net.nodesNear(P.x, P.z, max)) {
      const dx = n.x - P.x, dz = n.z - P.z;
      const d = Math.hypot(dx, dz);
      if (d < min || !n.links.length || (level === 0 && !paved(n))) continue;
      let close = false;
      for (const u of units.values()) if (Math.hypot(u.cur.x - n.x, u.cur.z - n.z) < C.spawn.gap) { close = true; break; }
      if (close) continue;
      const dot = (dx * fx + dz * fz) / d;
      if (noFront && dot > 0.3) continue; // קרוב ולפנים: המצלמה (גבוהה ומאחור) עלולה לראות גם מה שקו הראייה של הרכב לא רואה
      const score = (ahead ? -dot : dot) * 100 + Math.abs(d - (min + max) / 2) * 0.3;
      cand.push({ n, d, score });
    }
    cand.sort((a, b) => a.score - b.score || (a.n.id < b.n.id ? -1 : 1));
    for (let i = 0; i < Math.min(cand.length, 10); i++) {
      const k = Math.min(cand.length - 1, i + (rngSpawn.next() < 0.5 ? 0 : 1));
      const c = cand[k];
      if (playerSees(P, c.n.x, c.n.z)) continue;
      // כיוון: לאורך הקטע שהכי פונה אל השחקן
      let best = null, bd = -2;
      for (const l of c.n.links) {
        const pts = l.edge.pts;
        const fwd = l.edge.a === c.n.id;
        const q = fwd ? pts[1] : pts[pts.length - 2];
        const h = headingOf(q[0] - c.n.x, q[1] - c.n.z);
        const dd = Math.cos(wrapAngle(h - headingOf(P.x - c.n.x, P.z - c.n.z)));
        if (dd > bd) { bd = dd; best = h; }
      }
      const x = c.n.x + Math.sin(best) * 3, z = c.n.z - Math.cos(best) * 3;
      if (playerSees(P, x, z)) continue;
      const s = { x, z, heading: best, d: c.d };
      if (level > 0 && tries < 6) {
        tries++;
        const r = planRoute(net, x, z, best, P.x, P.z);
        let len = r ? 0 : Infinity;
        for (let q = 1; r && q < r.length; q++) len += Math.hypot(r[q][0] - r[q - 1][0], r[q][1] - r[q - 1][1]);
        if (len > c.d * 2.2 + 80) { far = far || s; continue; }
      }
      return s;
    }
    return strict ? null : far;
  }

  // העברה של ניידת קיימת למקום אחר (רק כשהשחקן לא רואה לא את המקום הישן ולא את החדש)
  function relocate(u, s) {
    V().teleport(u.vid, { x: s.x, z: s.z, heading: s.heading });
    u.pilot = newPilot();
    u.best = Infinity; u.progT = t;
    u.cur.x = u.prev.x = s.x; u.cur.z = u.prev.z = s.z; u.cur.h = u.prev.h = s.heading;
    counts.relocated++;
  }

  function leave(u) {
    if (u.role === 'leave') return;
    u.role = 'leave';
    u.leaveT = t;
    u.goal = null;
    u.pilot.path = null;
    u.siren = false;
    V().setSiren(u.vid, false);
  }

  function despawn(u) {
    V().despawn(u.vid);
    units.delete(u.vid);
    counts.despawned++;
  }

  function assignRoles() {
    const list = [...units.values()].filter((u) => u.role === 'chase' || u.role === 'intercept' || u.role === 'patrol').sort((a, b) => a.seq - b.seq);
    const nInt = lv('interceptors');
    let i = 0;
    for (const u of list) {
      if (level === 0) continue;
      if (u.role === 'patrol') { u.siren = !ward; V().setSiren(u.vid, u.siren); }
      u.role = i < list.length - nInt ? 'chase' : 'intercept';
      i++;
    }
  }

  function manageUnits(P) {
    const want = !enabled ? 0 : level > 0 ? (t < graceUntil ? 0 : lv('chasers')) : t >= C.patrol.delay && !near8(P.x, P.z, 120) ? C.patrol.count : 0; // בלי סיור בכפר הנשר: דרכי עפר צרות, ושער לרכב אחד (r8-ch8)
    const active = [...units.values()].filter((u) => u.role === 'chase' || u.role === 'intercept' || u.role === 'patrol');
    const blocks = [...units.values()].filter((u) => u.role === 'block');
    // עודפים — הרחוקים עוזבים
    if (active.length > want) {
      active.sort((a, b) => dist(b, P) - dist(a, P));
      for (let i = 0; i < active.length - want; i++) leave(active[i]);
    }
    // חסרים — אחת בכל פעם
    if (active.length < want && units.size < C.maxUnits && t - lastSpawnT >= C.spawn.every) {
      lastSpawnT = t;
      const nInt = lv('interceptors');
      const ints = active.filter((u) => u.role === 'intercept').length;
      const role = level === 0 ? 'patrol' : ints < nInt && active.length >= 1 ? 'intercept' : 'chase';
      const s = findSpawn(P, { ahead: role === 'intercept', min: level === 0 ? C.patrol.near : C.spawn.min, max: level === 0 ? C.patrol.far : C.spawn.max });
      if (s) {
        const u = spawnAt(s.x, s.z, s.heading, role);
        if (u && ctx.test) spawnLog.push({ t: r1(t), vid: u.vid, role, d: Math.round(s.d), seen: playerSees(P, s.x, s.z) });
      }
    }
    // הניידת הראשונה (במשחק חופשי): אחת מגיעה מהר — מעבר לפינה, עדיין בלי שרואים אותה מופיעה. אחרת הסיור רחוק 260–480 מ',
    // ומי שממשיך לנסוע לא פוגש אף ניידת והכוכב נעלם לבד. במשימה — כמו קודם (רחוק), כדי לא להכשיל משימות במעצר
    if (needFirst && level > 0 && t >= graceUntil && active.length) {
      needFirst = false;
      if (!missionId && !active.some((u) => u.role !== 'leave' && dist(u, P) < C.spawn.firstMax)) {
        const u = active.find((q) => q.role !== 'leave' && !playerSees(P, q.cur.x, q.cur.z));
        const s = u && findSpawn(P, { min: C.spawn.firstMin, max: C.spawn.firstMax, noFront: true });
        if (s) relocate(u, s);
      }
    }
    // עומד על הכביש, גלוי, ואף ניידת לא הגיעה (עיקוף ארוך או תקועה בפינה): עובר אורח מדווח, והכי פחות מועילה מופיעה מעבר לפינה.
    // בלי זה הן הסתובבו במרחק 300 מ' עד ש"ברחת" בעמידה. מי שמתחבא מחוץ לכביש, או כוכבים שהמשימה עצמה הזעיקה — כרגיל
    if (level === 0 || ward || Math.abs(P.speed) > 2 || airside(P) || t < graceUntil || api.missionWanted?.() || !A('city').onRoad(P.x, P.z)) stillT = t;
    else if ((read = A('ui').reading?.() || null) === 'busy' || (read && cardT < C.still.card)) { // קורא הוראה, מדבר או בטלפון: השעון עומד (כרטיס הוראות פתוח — עד C.still.card שנ')
      const d = Math.min(1, t - readAt); if (read === 'card') cardT += d; stillT += d;
    } else if (t - stillT > C.still.after) {
      const L = active.filter((u) => u.role !== 'leave').sort((a, b) => dist(b, P) - dist(a, P));
      if (L.length && !L.some((u) => dist(u, P) < C.still.near)) {
        stillT = t;
        const u = L.find((q) => !playerSees(P, q.cur.x, q.cur.z)), s = u && findSpawn(P, { min: C.still.min, max: C.still.max, noFront: true, strict: true }) || u && findSpawn(P, { min: C.still.min + 40, max: C.still.max + 80, strict: true });
        if (s) { relocate(u, s); markSeen(P); evade = 0; informedUntil = Math.max(informedUntil, t + C.dispatch); nearSay(); } // בלי ניידת קרובה — הבריחה ממשיכה להיספר, לא מתחילים שוב
      }
    }
    readAt = t; if (level === 0) { cardT = 0; nearTold = false; }
    else if (!nearTold && !ward && !airside(P) && Math.abs(P.speed) < 3 && active.some((u) => u.role !== 'leave' && dist(u, P) < C.still.near + 40)) nearSay();
    // מחסומים ב-4+
    if (enabled && level > 0 && !ward && blocks.length / 2 < lv('roadblocks') && units.size + 2 <= C.maxUnits && t - lastRbT >= C.roadblock.every && t - (lastSeen ? lastSeen.t : -99) < 2) {
      // לא הצליח (הכול בטווח הראייה / אין דרך ישרה) — מנסים שוב בעוד 3 שנ׳
      lastRbT = placeRoadblock(P) ? t : t - C.roadblock.every + 3;
    }
    // ניידות רחוקות מדי / עוזבות / מחסומים שעברו
    for (const u of [...units.values()]) {
      const d = dist(u, P);
      const vis = d < C.spawn.playerView && playerSees(P, u.cur.x, u.cur.z);
      if (u.role === 'leave') {
        if ((!vis && (d > 130 || t - u.leaveT > C.despawn.leaveAfter * 4)) || d > C.despawn.far) despawn(u);
        continue;
      }
      if (u.role === 'block') {
        const ahead = (u.cur.x - P.x) * Math.sin(P.heading) + (u.cur.z - P.z) * -Math.cos(P.heading);
        if (t - u.born > C.roadblock.life || (ahead < -C.roadblock.passed && !vis) || level < 4) {
          if (!vis || d > C.despawn.far) despawn(u); else leave(u);
        }
        continue;
      }
      if (d > C.despawn.far && !vis) despawn(u);
    }
  }

  // מחסום: שתי ניידות לרוחב הכביש, לפני השחקן לאורך הדרך שבה הוא נוסע (ממשיכים בכל צומת ביציאה הכי ישרה),
  // בנקודה הראשונה בטווח שהשחקן לא רואה, לפחות 25 מ' מצומת. מחזיר true אם הוצב.
  function placeRoadblock(P) {
    if (!net) return false;
    const r = net.nearestRoad(P.x, P.z, 40);
    if (!r) return false;
    const fx = Math.sin(P.heading), fz = -Math.cos(P.heading);
    const na = net.nodes.get(r.edge.a), nb = net.nodes.get(r.edge.b);
    const fwdB = (nb.x - P.x) * fx + (nb.z - P.z) * fz >= (na.x - P.x) * fx + (na.z - P.z) * fz;
    let node = fwdB ? nb : na, from = fwdB ? na.id : nb.id;
    let acc = Math.hypot(node.x - P.x, node.z - P.z);
    let dirH = P.heading;
    const [a0, a1] = C.roadblock.ahead;
    for (let hop = 0; hop < 14 && acc < a1; hop++) {
      let best = null, bd = -2;
      for (const l of node.links) {
        if (l.to === from) continue;
        const lp = l.edge.a === node.id ? l.edge.pts : [...l.edge.pts].reverse();
        const q = lp[Math.min(2, lp.length - 1)];
        const dd = Math.cos(wrapAngle(headingOf(q[0] - node.x, q[1] - node.z) - dirH));
        if (dd > bd) { bd = dd; best = { l, lp }; }
      }
      if (!best || bd < 0.3) { counts.rbFail = (counts.rbFail || 0) + 1; return false; }
      const { l, lp } = best;
      // נקודות לאורך הקטע, כל 20 מ', לפחות 25 מ' מהצמתים
      let s0 = 0;
      for (let i = 1; i < lp.length; i++) {
        const L = Math.hypot(lp[i][0] - lp[i - 1][0], lp[i][1] - lp[i - 1][1]);
        for (let d = Math.ceil(s0 / 20) * 20; d < s0 + L; d += 20) {
          if (d < 25 || d > l.edge.len - 25 || acc + d < a0) continue;
          if (acc + d > a1) break;
          const k = (d - s0) / L;
          const x = lerp(lp[i - 1][0], lp[i][0], k), z = lerp(lp[i - 1][1], lp[i][1], k);
          if (playerSees(P, x, z)) { counts.rbSeen = (counts.rbSeen || 0) + 1; continue; } // הוגנות: לא מול העיניים
          const h = headingOf(lp[i][0] - lp[i - 1][0], lp[i][1] - lp[i - 1][1]);
          const rx = Math.cos(h), rz = Math.sin(h);
          // שתי ניידות באלכסון, מדורגות לאורך הכביש: חוסמות את רוב הרוחב אבל משאירות מעבר צר ליד המדרכה
          // (אפשר לברוח — לאט ובדיוק — במקום להתרסק ולהיהרס). הצד של המעבר מתחלף בין מחסומים.
          const W = l.edge.width || 10;
          const gapSide = (counts.rb = (counts.rb || 0) + 1) % 2 ? 1 : -1;
          // בקואורדינטה u (לרוחב, לכיוון המעבר): ניידת אחת ב-u≈−3.4, השנייה ב-u≈−0.8 (7 מ' אחריה) → מעבר ב-u∈[1.8, W/2]
          const gu = (1.8 + W / 2) / 2;
          const rb = { x, z, h, id: 'rb' + tick, gapSide, gx: x + rx * gapSide * gu, gz: z + rz * gapSide * gu };
          const fh = Math.sin(h), fzh = -Math.cos(h);
          const lanes = [[-gapSide, Math.min(W * 0.32, 3.4), 0], [-gapSide, 0.8, 7]];
          for (const [side, off, back] of lanes) {
            const px = x + rx * side * off - fh * back, pz = z + rz * side * off - fzh * back;
            const u = spawnAt(px, pz, wrapAngle(h + side * (Math.PI / 2 - 0.5)), 'block');
            if (u) { u.rb = rb; u.siren = true; V().setSiren(u.vid, true); }
          }
          if (ctx.test) spawnLog.push({ t: r1(t), role: 'block', d: Math.round(Math.hypot(x - P.x, z - P.z)), seen: false });
          return true;
        }
        s0 += L;
      }
      acc += l.edge.len;
      from = node.id;
      dirH = headingOf(lp[lp.length - 1][0] - lp[lp.length - 2][0], lp[lp.length - 1][1] - lp[lp.length - 2][1]);
      node = net.nodes.get(l.to);
    }
    return false;
  }

  const dist = (u, P) => Math.hypot(u.cur.x - P.x, u.cur.z - P.z);

  // ---- ראייה
  function unitSees(u, P) {
    const dx = P.x - u.cur.x, dz = P.z - u.cur.z;
    const d = Math.hypot(dx, dz);
    let range = lv('sight', Math.max(1, level)) * (1 - (1 - C.sightNight) * nightK());
    if (u.siren && level > 0) range *= 1; // (מקום לכוונון: ניידות בצפירה רואות אותו דבר)
    if (d > range) return false;
    if (d > C.nearSense && u.role !== 'block') {
      const ang = Math.abs(wrapAngle(headingOf(dx, dz) - u.cur.h));
      if (ang > (C.fov * Math.PI) / 360) return false;
    }
    return lineClear(A('city'), u.cur.x, u.cur.z, P.x, P.z, 2.5);
  }

  // ---- נהיגה
  function informed() { return level > 0 && lastSeen && (t - lastSeen.t < 1.5 || t < informedUntil); }

  function goalFor(u, P) {
    if (u.role === 'leave') {
      if (!u.goal) {
        const h = headingOf(u.cur.x - P.x, u.cur.z - P.z);
        u.goal = { x: clamp(u.cur.x + Math.sin(h) * 400, 50, 3950), z: clamp(u.cur.z - Math.cos(h) * 400, 50, 3950) };
      }
      return { ...u.goal, vF: 0.8, direct: false };
    }
    if (u.role === 'patrol') {
      if (!u.goal || Math.hypot(u.goal.x - u.cur.x, u.goal.z - u.cur.z) < 25 || t - u.goalT > 45) {
        // היעד הבא — לפנים: יעד מאחור הוא פניית פרסה ברחוב, בין שתי שורות של רכבים חונים
        let n = null, nd = -2;
        const fx = Math.sin(u.cur.h), fz = -Math.cos(u.cur.h);
        for (let k = 0; net && k < 6 && nd < 0.5; k++) {
          const a = rngSearch.range(0, Math.PI * 2), r = rngSearch.range(120, 360);
          const q = net.nearestNode(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r, 400, paved);
          if (!q) continue;
          const dx = q.x - u.cur.x, dz = q.z - u.cur.z, c = (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1);
          if (c > nd) { nd = c; n = q; }
        }
        // סיור — ברחובות, לא בסמטה צרה (הניידת חותכת שם פינות על המדרכה ונתקעת)
        if (n && n.links.every((l) => l.edge.cls === 'lane')) n = net.nodes.get((n.links.find((l) => net.nodes.get(l.to).links.some((q) => q.edge.cls !== 'lane')) || { to: n.id }).to);
        if (!n && net) n = net.nearestNode(u.cur.x, u.cur.z, 900, paved);
        u.goal = n ? { x: n.x, z: n.z } : { x: P.x, z: P.z };
        u.goalT = t;
      }
      return { ...u.goal, vF: C.patrol.speed, direct: false };
    }
    // השחקן במקום מכובד: כל ניידת למקום המתנה משלה בכביש שבחוץ
    if (ward && level > 0) {
      const w = ward.wait[u.seq % ward.wait.length];
      return { x: w.x, z: w.z, vF: 0.8, direct: false, hold: true };
    }
    // chase / intercept
    if (informed()) {
      const d = dist(u, P);
      const fx = Math.sin(P.heading), fz = -Math.cos(P.heading);
      const sp = P.speed;
      if (u.role === 'intercept') {
        const ahead = (u.cur.x - P.x) * fx + (u.cur.z - P.z) * fz;
        if (ahead > 8 && d < 75 && u.sees) return { x: P.x, z: P.z, vF: 1, direct: true, block: true };
        const lead = clamp(Math.abs(sp) * 3.2, 25, 140);
        return { x: P.x + fx * lead, z: P.z + fz * lead, vF: 1.1, direct: false };
      }
      if (d < C.drive.direct && u.sees && !airside(P)) {
        // ישירות אל השחקן, עם חיזוי קדימה; ב-PIT — לפינה האחורית
        const T = clamp(d / 30, 0, 1.2);
        let x = P.x + fx * sp * T, z = P.z + fz * sp * T;
        const rx = Math.cos(P.heading), rz = Math.sin(P.heading);
        // PIT: רק מאחור־מהצד, באותו כיוון נסיעה, ולא מיד אחרי מגע
        const behind = (u.cur.x - P.x) * fx + (u.cur.z - P.z) * fz < 1;
        // ניסיון PIT אחד נמשך עד ~2.5 שנ׳ — אחר כך נסוגים (לא "דבוקים לפגוש" כל הזמן)
        const pitOk = lv('pit') && d < 22 && Math.abs(sp) > 8 && behind && Math.cos(u.cur.h - P.heading) > 0.8 && !(t < (u.backT || 0));
        if (pitOk && u.pitT == null) u.pitT = t;
        if (!pitOk && d > 26) u.pitT = null;
        if (pitOk && t - u.pitT > (C.drive.pitTime ?? 2.5)) { u.backT = t + (C.drive.backoff ?? 3); u.pitT = null; }
        else if (pitOk) {
          const side = u.lat >= 0 ? 1 : -1;
          x = P.x - fx * 1.6 + rx * side * 1.5;
          z = P.z - fz * 1.6 + rz * side * 1.5;
          return { x, z, vF: 1, direct: true, pit: true };
        }
        return { x: x + rx * u.lat * 0.6, z: z + rz * u.lat * 0.6, vF: 1, direct: true };
      }
      return { x: P.x, z: P.z, vF: 1, direct: false };
    }
    // חיפוש: קודם למקום האחרון, אחר כך נקודות אקראיות בתוך העיגול
    if (!search) return { x: u.cur.x, z: u.cur.z, vF: 0.5, direct: false };
    if (!u.searchPt || Math.hypot(u.searchPt.x - u.cur.x, u.searchPt.z - u.cur.z) < 28 || t - u.searchT > 22 || u.searchFor !== search) {
      const first = u.searchFor !== search && lastSeen;
      let x, z;
      if (first) {
        // לכיוון שאליו הוא נסע כשראו אותו לאחרונה
        const lead = clamp(Math.abs(lastSeen.speed) * 2, 0, search.r * 0.6);
        x = lastSeen.x + Math.sin(lastSeen.heading) * lead;
        z = lastSeen.z - Math.cos(lastSeen.heading) * lead;
      } else {
        const a = rngSearch.range(0, Math.PI * 2), r = Math.sqrt(rngSearch.next()) * search.r;
        x = search.x + Math.cos(a) * r;
        z = search.z + Math.sin(a) * r;
      }
      u.searchPt = { x, z, first };
      u.searchT = t;
      u.searchFor = search;
    }
    // לנקודה האחרונה שבה ראו אותו — במהירות מרדף; אחר כך סורקים לאט יותר
    return { x: u.searchPt.x, z: u.searchPt.z, vF: u.searchPt.first ? 1 : 0.85, direct: false };
  }

  // רכבים אחרים ליד הניידות (התנועה, חונים) — מתעדכן 10 פעמים בשנייה; לא כולל את השחקן ואת הניידות
  // r6-cpu: מערך ורשומות לשימוש חוזר; בלי ניידות — אין מה לחפש (קודם: vehicles.list בכל 6 צעדים גם בלי ניידות)
  const others = [], othersPool = [];
  function refreshOthers(P) {
    others.length = 0;
    if (!units.size) return;
    const Vl = V();
    const list = (Vl.listInto ? Vl.listInto(_vl) : Vl.list()) || [];
    for (const g of list) {
      if (g.id === P.vid || units.has(g.id)) continue;
      let near = false;
      for (const u of units.values()) if (Math.abs(g.x - u.cur.x) < 60 && Math.abs(g.z - u.cur.z) < 60) { near = true; break; }
      if (near) {
        const o = othersPool[others.length] || (othersPool[others.length] = { x: 0, z: 0, v: 0, h: 0 });
        o.x = g.x; o.z = g.z; o.v = g.speed; o.h = g.heading;
        others.push(o);
      }
    }
  }
  // סיור רגוע: מי נוסע לפנינו באותו נתיב — נוסעים אחריו ולא עוקפים אל מול התנועה (בדרך צרה הניידת והרכב שבא מולה נתקעו חזיתית, r8-north).
  // רכב שעומד יותר מ-6 שניות — מותר לעקוף, רק כשהנתיב הנגדי פנוי ל-50 מ'. מחזיר את המהירות המותרת; u.pass — עוקפים עכשיו
  function tailCap(u, v, dt) {
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), rx = -fz, rz = fx; let cap = Infinity, still = false, free = true, by = false;
    for (const o of others) {
      const dx = o.x - v.x, dz = o.z - v.z, al = dx * fx + dz * fz, si = dx * rx + dz * rz, c = Math.cos(o.h - v.heading);
      if (al > -7 && al < 9 && Math.abs(si) < 4.2 && c > 0.5) by = true;  // לידנו — עוד לא עברנו אותו
      if (al < 1 || al > 50) continue;
      if (si < -1.8 && si > -6 && c < 0.3) free = false;                 // בא מולנו בנתיב הנגדי
      if (Math.abs(si) > 1.9 || c < 0.5 || al > 34) continue;
      const lead = Math.max(0, o.v * c), gap = al - 7.5; if (lead < 0.6 && gap < 8) still = true;
      cap = Math.min(cap, Math.max(0, lead + gap * 0.45));
    }
    u.tailT = still ? (u.tailT || 0) + dt : Math.max(0, (u.tailT || 0) - dt * 2);
    u.pass = u.pass ? by : cap < Infinity && u.tailT > 6 && free;
    return u.pass ? 4 : cap;
  }
  function avoidFor(u, v, calm = false) {
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
    const rx = Math.cos(v.heading), rz = Math.sin(v.heading);
    let brake = 0, steer = 0;
    const sp = Math.max(0, v.speed);
    for (const o of units.values()) {
      if (o === u) continue;
      const dx = o.cur.x - v.x, dz = o.cur.z - v.z;
      const d = Math.hypot(dx, dz);
      if (d > 11 || d < 0.01) continue;
      const fwd = (dx * fx + dz * fz) / d;
      if (fwd < 0.75) continue;
      brake = Math.max(brake, clamp((11 - d) / 8, 0, 1) * (v.speed > 4 ? 1 : 0.3));
      const side = dx * rx + dz * rz; // >0: מימין
      steer += side > 0 ? -0.35 : 0.35;
    }
    // רכבי התנועה: עוקפים מהצד (הם זזים הצידה לצפירה), בולמים רק כשאין ברירה
    const look = 8 + sp * 0.9;
    for (const o of others) {
      const dx = o.x - v.x, dz = o.z - v.z;
      const along = dx * fx + dz * fz;
      if (along < 1 || along > look) continue;
      const side = dx * rx + dz * rz;
      if (Math.abs(side) > 3.4) continue;
      if (calm && !u.pass && Math.cos(o.h - v.heading) > 0.5) continue; // בסיור: אחרי מי שנוסע לפנינו (tailCap), בלי לסטות ממנו
      const k = 1 - along / look;
      steer += (side > 0 ? -1 : 1) * (0.25 + 0.45 * k) * (sp > 3 ? 1 : 0.5);
      const closing = sp - Math.max(0, o.v * Math.cos(o.h - v.heading));
      if (Math.abs(side) < 1.6 && closing > 3) brake = Math.max(brake, clamp(k * 1.4, 0, 0.8));
    }
    steer = clamp(steer, -0.7, 0.7);
    return brake || steer ? { brake, steer } : null;
  }

  // המקום של כל ניידת רודפת לפי המרחק מהשחקן (0 — הקרובה)
  const _rk = [];
  function rankUnits(P) {
    _rk.length = 0;
    for (const u of units.values()) if (u.role === 'chase' || u.role === 'intercept') { u.rankD = dist(u, P); _rk.push(u); } else u.rank = 0;
    _rk.sort((a, b) => a.rankD - b.rankD || a.seq - b.seq);
    for (let i = 0; i < _rk.length; i++) _rk[i].rank = i;
  }
  function driveUnit(u, v, P, dt) {
    if (u.role === 'block') {
      V().setControls(u.vid, v.speed > 0.8 ? { brake: 1 } : { handbrake: 1 });
      return;
    }
    const g = goalFor(u, P);
    // היעד במים (סירה): לא נוסעים אליו ישר — רק בכבישים, ועוצרים בנקודה הקרובה בחוף
    const wet = A('world').isWater(g.x, g.z) && !A('city').onRoad(g.x, g.z);
    if (wet) g.direct = false;
    const d = dist(u, P);
    if (g.hold && Math.hypot(g.x - v.x, g.z - v.z) < 14) { // הגיעה למקום ההמתנה — עומדת
      u.progT = t; u.best = Infinity; u.pilot.path = null;
      V().setControls(u.vid, Math.abs(v.speed) > 0.8 ? { brake: 1 } : { handbrake: 1 });
      return;
    }
    const vCap = u.spec.vmax * C.drive.vmaxFactor;
    // מהירות הכביש (מתעדכנת פעמיים בשנייה)
    if ((tick + u.seq) % 30 === 0 && net) {
      const r = net.nearestRoad(v.x, v.z, 30);
      u.roadSpd = r ? r.edge.speed : 12;
    }
    let vT;
    const chasing = (u.role === 'chase' || u.role === 'intercept') && level > 0;
    if (chasing) {
      const base = Math.max(u.roadSpd * lv('speedFactor'), 15);
      if (g.hold) vT = Math.min(vCap, u.roadSpd, 3 + Math.hypot(g.x - v.x, g.z - v.z) * 0.25); // באה לחכות — נסיעה רגילה, לא מרדף
      else if (informed()) {
        const pS = Math.abs(P.speed);
        // לא "מרמות": מתקרבות לאט כשקרובות, מהר כשרחוקות (אבל אף פעם לא מעל המהירות המרבית של הרכב)
        let close = d < 22 ? (g.pit ? C.drive.pitClose ?? 2.2 : 0.8) : lerp(C.drive.match, 14, clamp((d - 22) / C.drive.catchUp, 0, 1));
        if (t < (u.backT || 0) && d < 30) close = -2.5;
        vT = Math.min(vCap, Math.max(base, pS + close));
        // לכל היותר levels.near ניידות צמודות למי שנוסע; השאר נשארות במרחק wave.back ומגיעות בגלים. כולן צמודות — אי אפשר לשבור קשר עין
        if (u.rank >= lv('near') && pS > 8 && d < C.drive.wave.back) vT = Math.min(vT, Math.max(6, pS * C.drive.wave.slow));
        // חסימה מלפנים: לא נגיחה חזיתית — מאטים ונעמדים בדרך
        if (g.block) vT = Math.min(vT, clamp((d - 12) * 0.5, 0, 10));
        // השחקן עוצר — מתקרבות ועוצרות לידו (מעצר)
        if (pS < 3 && d < 16) vT = clamp((d - 6) * 0.9, 0, 8);
        if (!lv('pit') && d < 9 && pS > 3) vT = Math.min(vT, pS * 0.9); // ברמות נמוכות — בלי לדחוף
      } else vT = Math.min(vCap, base * g.vF);
    } else vT = Math.min(vCap, Math.max(8, u.roadSpd * g.vF));

    const corner = u.role === 'patrol' ? C.patrol.corner : C.drive.corner; // סיור: לאט בפניות. במהירות של מרדף הניידת נפתחה אל המדרכה
    let tx = g.x, tz = g.z, cap = null;
    if (g.direct) {
      u.pilot.path = null;
    } else {
      // מסלול על הגרף: מחשבים מחדש כל ~1.6 שנ׳ או כשהיעד זז הרבה (עם תקציב חיפושים לצעד)
      const gk = Math.round(g.x / 40) + ':' + Math.round(g.z / 40);
      const need = !u.pilot.path || t - u.pilot.pathT > C.drive.repath * (chasing ? 1 : 3) || (gk !== u.pilot.goalKey && t - u.pilot.pathT > 0.5);
      if (need && pathBudget > 0 && net) {
        pathBudget--;
        const p = planRoute(net, v.x, v.z, v.heading, g.x, g.z);
        u.pilot.pathT = t;
        u.pilot.goalKey = gk;
        if (p) { const e = p[p.length - 1]; if (wet && p.length > 1 && A('world').isWater(e[0], e[1]) && !A('city').onRoad(e[0], e[1])) p.pop(); u.pilot.path = u.role === 'patrol' ? lanePath(p, C.patrol.lane) : p; u.pilot.pi = 0; } else { counts.pathFails++; u.pilot.path = null; }
      }
      const look = clamp(C.drive.lookMin + Math.abs(v.speed) * 0.45, C.drive.lookMin, C.drive.lookMax);
      const f = followPath(u.pilot, v, look, corner, C.drive.decel);
      if (f) {
        tx = f.x; tz = f.z; cap = f.cap;
        if (f.last && f.endDist < (wet ? 40 : 12) && (wet || !chasing)) vT = Math.min(vT, f.endDist);
      }
    }
    const calm = !chasing && (u.role === 'patrol' || u.role === 'leave');
    if (calm) { const c = tailCap(u, v, dt); if (c < vT) { vT = c; if (c < 6) u.progT = t; } }
    let av = avoidFor(u, v, calm);
    // לא נכנסים בשחקן מאחור (רק PIT מכוון נוגע בו, ובעדינות): בלימה לפי מהירות ההתקרבות
    if (P.mode === 'drive') {
      const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
      const dx = P.x - v.x, dz = P.z - v.z;
      const along = dx * fx + dz * fz, side = Math.abs(dx * Math.cos(v.heading) + dz * Math.sin(v.heading));
      const closing = v.speed - P.speed * Math.cos(P.heading - v.heading);
      // חלון הבלימה: מרחק עצירה מלא (~7 מ"ש²) — ניידת שמגיעה ב-140 קמ"ש לשחקן שנעצר לא נכנסת בו
      const win = 6 + (closing * closing) / 14 + closing * 0.3;
      // ב-PIT מותר להתקרב לאט; כשהשחקן בולם חזק (התקרבות מהירה) — בולמים גם ב-PIT
      if (along > 0 && along < win && side < 2.6 + along * 0.05 && closing > (g.pit ? 3.5 : 1)) {
        const b = clamp((closing * closing) / (2 * Math.max(0.5, along - 4.5)) / 9, 0.25, 1);
        av = { brake: Math.max(av ? av.brake : 0, b), steer: av ? av.steer : 0 };
      }
    }
    // סיור (לא מרדף): השחקן עומד בדרך — עוקפים משמאל לאט. צמוד מדי בשביל לסטות: עוצרים, נסוגים קצת ומנסים שוב. לא דוחפים (r8-play)
    if ((u.role === 'patrol' || u.role === 'leave') && Math.abs(P.speed) < 1.5) {
      const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), dx = P.x - v.x, dz = P.z - v.z, al = dx * fx + dz * fz, si = dx * Math.cos(v.heading) + dz * Math.sin(v.heading);
      const c = P.mode === 'drive' ? Math.abs(Math.cos(P.heading - v.heading)) : 1, q = Math.sqrt(1 - c * c), pl = P.mode === 'drive' ? 2.5 : 0.35, pw = P.mode === 'drive' ? 1 : 0.35;
      const gap = al - (u.spec.len || 4.8) / 2 - c * pl - q * pw, over = (u.spec.w || 1.9) / 2 + q * pl + c * pw + 0.25 - Math.abs(si);
      if (u.backT > 0) { u.backT -= dt; u.progT = t; V().setControls(u.vid, { throttle: 0.45, reverse: 1, steer: 0 }); return; }
      if (al > 0 && over > 0 && gap < 11) {
        if (gap < Math.min(over, 1) * 1.6 + 0.4) {
          u.waitP = (u.waitP || 0) + dt; u.progT = t;
          if (u.waitP > 2.5) { u.waitP = 0; u.backT = 1.8; }
          V().setControls(u.vid, Math.abs(v.speed) > 0.6 ? { brake: 1 } : { handbrake: 1 }); return;
        }
        vT = Math.min(vT, 3); av = { brake: 0, steer: si < -0.6 ? 0.6 : -0.6 };
      } else u.waitP = 0;
    }
    // (r4-bridges) גשר המגדלים סגור לתנועה: ניידת עוצרת בקו כמו כולם
    const gate = Math.min(gateAhead(v.x, v.z, v.heading), xingAhead(v.x, v.z, v.heading)) - (u.spec.len || 4.8) / 2;
    if (gate < 1e6) {
      const sp = Math.abs(v.speed), need = (sp * sp) / (2 * Math.max(0.3, gate - 0.5)); // ההאטה הדרושה (מ"ש²)
      if (gate < 1.5 || (sp < 0.5 && gate < 5)) { V().setControls(u.vid, sp > 0.6 ? { brake: 1 } : { handbrake: 1 }); u.progT = u.goalT = t; return; } // goalT: היעד של הסיור לא מתחלף בזמן ההמתנה — אחרת היא מסתובבת על הגשר וחוסמת את התור
      vT = Math.min(vT, Math.sqrt(2 * 3 * Math.max(0, gate - 1)));
      if (need > 3) av = { brake: Math.max(av ? av.brake : 0, clamp(need / 7, 0.45, 1)), steer: av ? av.steer : 0 };
    }
    const c = steerTo(u.pilot, v, {
      tx, tz, vT, dt, cap, wb: u.spec.wb || 2.9, corner, boostOk: chasing && level >= 3 && d > C.drive.catchUp,
      avoid: av, stuckTime: C.drive.stuckTime, reverseTime: C.drive.reverseTime,
    });
    V().setControls(u.vid, c);

    // התקדמות אל היעד; תקועה הרבה זמן ואף אחד לא רואה — מעבירים (רק כשהשחקן לא רואה)
    const gd = Math.hypot(g.x - v.x, g.z - v.z);
    // התקדמות אמיתית: מתקרבת ליעד (או נוסעת ישר אליו). נסיעה מהירה בכיוון הלא נכון — לא נחשבת
    if (gd < u.best - 4 || g.direct || (Math.abs(v.speed) > 6 && gd < u.best + 30)) { u.best = Math.min(gd, u.best); u.progT = t; }
    if (gd > u.best + 60) u.best = gd;
    if (t - u.progT > C.drive.relocateAfter && !playerSees(P, v.x, v.z)) {
      u.progT = t;
      u.best = Infinity;
      if (u.role === 'leave') { despawn(u); return; }
      const s = findSpawn(P, { ahead: u.role === 'intercept' });
      if (s && !playerSees(P, s.x, s.z)) {
        relocate(u, s);
      }
    }
  }

  // ---- המסוק
  function heliUpdate(P, dt) {
    const want = enabled && lv('heli') && level > 0 && t >= heliBackT;
    if (want && !heli) {
      const b = P.heading + Math.PI + (rngSpawn.next() - 0.5) * 1.2;
      const x = P.x + Math.sin(b) * C.heli.spawnDist, z = P.z - Math.cos(b) * C.heli.spawnDist;
      const y = (A('world').heightAt(x, z) || 0) + C.heli.alt;
      heli = { x, y, z, vx: 0, vz: 0, heading: headingOf(P.x - x, P.z - z), pitch: 0, roll: 0, sx: x, sy: 0, sz: z, sr: C.heli.spotDay, sees: false, leaving: false, minY: 0, prev: null, born: t };
      heli.prev = { x, y, z, heading: heli.heading, pitch: 0, roll: 0, sx: x, sy: 0, sz: z };
    }
    if (!heli) return;
    if (!want) heli.leaving = true;
    const H = heli;
    H.prev.x = H.x; H.prev.y = H.y; H.prev.z = H.z; H.prev.heading = H.heading; H.prev.pitch = H.pitch; H.prev.roll = H.roll;
    H.prev.sx = H.sx; H.prev.sy = H.sy; H.prev.sz = H.sz;
    let tx, tz;
    const inf = informed();
    if (H.leaving) {
      const h = headingOf(H.x - P.x, H.z - P.z);
      tx = H.x + Math.sin(h) * 300; tz = H.z - Math.cos(h) * 300;
    } else if (ward) {
      tx = ward.wait[0].x; tz = ward.wait[0].z; // מעל הכביש שבחוץ, לא מעל המקום
    } else if (inf) {
      // מעט מאחורי השחקן ומהצד — כדי שהזרקור יפגע בו בזווית
      tx = P.x - Math.sin(P.heading) * 18 + Math.cos(P.heading) * 12;
      tz = P.z + Math.cos(P.heading) * 18 + Math.sin(P.heading) * 12;
    } else if (search) {
      const a = t * 0.16;
      const R = Math.min(search.r * 0.55, C.heli.orbit + search.r * 0.2);
      tx = search.x + Math.cos(a) * R; tz = search.z + Math.sin(a) * R;
    } else { tx = P.x; tz = P.z; }
    const dx = tx - H.x, dz = tz - H.z;
    const d = Math.hypot(dx, dz) || 1e-6;
    const vmax = C.heli.speed * (H.leaving ? 1.2 : 1);
    const vs = Math.min(vmax, d * 0.45);
    const dvx = (dx / d) * vs - H.vx, dvz = (dz / d) * vs - H.vz;
    const dv = Math.hypot(dvx, dvz) || 1e-6;
    const acc = Math.min(dv, 9 * dt);
    const ax = (dvx / dv) * acc, az = (dvz / dv) * acc;
    H.vx += ax; H.vz += az;
    H.x += H.vx * dt; H.z += H.vz * dt;
    const spd = Math.hypot(H.vx, H.vz);
    const faceH = spd > 4 ? headingOf(H.vx, H.vz) : headingOf(P.x - H.x, P.z - H.z);
    H.heading = angleLerp(H.heading, faceH, 1 - Math.exp(-1.6 * dt));
    const fwdA = (ax * Math.sin(H.heading) - az * Math.cos(H.heading)) / dt;
    const sideA = (ax * Math.cos(H.heading) + az * Math.sin(H.heading)) / dt;
    H.pitch = lerp(H.pitch, clamp(-0.04 - (spd / C.heli.speed) * 0.14 - fwdA * 0.01, -0.3, 0.15), 1 - Math.exp(-2 * dt));
    H.roll = lerp(H.roll, clamp(-sideA * 0.02, -0.25, 0.25), 1 - Math.exp(-2 * dt));
    // גובה: מעל הקרקע ומעל הבניינים הגבוהים בסביבה
    // מגדלים: בודקים גם קדימה בכיוון הטיסה (המסוק טס 27 מ"ש), ועולים מהר יותר משיורדים — לא "חותכים" גג
    if ((tick % 15) === 0) {
      let top = 0;
      const ax = H.x + H.vx * 1.5, az = H.z + H.vz * 1.5;
      for (const b of A('city').collidersNear(ax, az, 55) || []) top = Math.max(top, (b.y1 != null ? b.y1 : b.h) || 0);
      H.minY = top + 22;
    }
    const gy = A('world').heightAt(H.x, H.z) || 0;
    const ty = Math.max(gy + C.heli.alt, H.minY);
    H.y = lerp(H.y, ty, 1 - Math.exp(-(ty > H.y ? 1.8 : 0.6) * dt));
    // הזרקור: אחרי השחקן כשרואים אותו (במהירות מוגבלת — אפשר לברוח לו), אחרת סורק
    let ax2, az2;
    if (ward && !H.leaving) {
      ax2 = ward.wait[0].x; az2 = ward.wait[0].z;
    } else if (inf && !H.leaving) {
      ax2 = P.x; az2 = P.z;
    } else {
      ax2 = H.x + Math.sin(t * 0.7) * 26 + Math.sin(H.heading) * 20;
      az2 = H.z + Math.cos(t * 0.53) * 26 - Math.cos(H.heading) * 20;
    }
    // תנועה חלקה (קפיץ עם ריסון + הובלה לפי מהירות המטרה), במהירות ובתאוצה מוגבלות — בלי קפיצות ועצירות חדות,
    // ועדיין אפשר "לברוח" לזרקור בנסיעה מהירה
    let tvx = 0, tvz = 0;
    if (inf && !ward && !H.leaving) { tvx = Math.sin(P.heading) * P.speed; tvz = -Math.cos(P.heading) * P.speed; }
    let svdx = (ax2 - H.sx) * 1.6 + tvx * 0.6, svdz = (az2 - H.sz) * 1.6 + tvz * 0.6;
    const svdl = Math.hypot(svdx, svdz), vsm = C.heli.spotSpeed;
    if (svdl > vsm) { svdx *= vsm / svdl; svdz *= vsm / svdl; }
    if (H.svx == null) { H.svx = 0; H.svz = 0; }
    let ex = svdx - H.svx, ez = svdz - H.svz;
    const el = Math.hypot(ex, ez), amax = (C.heli.spotAccel || 24) * dt;
    if (el > amax) { ex *= amax / el; ez *= amax / el; }
    H.svx += ex; H.svz += ez;
    H.sx += H.svx * dt; H.sz += H.svz * dt;
    // לא רחוק מדי מתחת למסוק
    const off = Math.hypot(H.sx - H.x, H.sz - H.z), maxOff = (H.y - gy) * 1.1;
    if (off > maxOff) { H.sx = H.x + ((H.sx - H.x) / off) * maxOff; H.sz = H.z + ((H.sz - H.z) / off) * maxOff; }
    H.sy = A('world').heightAt(H.sx, H.sz) || 0;
    H.sr = lerp(C.heli.spotDay, C.heli.spotNight, nightK());
    if (H.leaving && Math.hypot(H.x - P.x, H.z - P.z) > 650) heli = null;
  }

  // המסוק רואה את השחקן? בין מגדלים (קניון עירוני) — לא: בודקים את 40% הקרובים של הקו אל המסוק
  function heliClear(P) {
    const H = heli;
    const dx = H.x - P.x, dz = H.z - P.z;
    const d = Math.hypot(dx, dz);
    if (d < 12) return true;
    const k = Math.min(1, 0.4 * Math.max(40, d) / d);
    return lineClear(A('city'), P.x, P.z, P.x + dx * k, P.z + dz * k, (H.y - P.y) * 0.35);
  }

  // ---- מעצר
  function doBust(P) {
    const fine = lv('fine');
    const money = A('economy').money() || 0;
    // בלי עונש מתסכל: לכל היותר חלק מהכסף (bust.maxShare)
    const pay = Math.max(0, Math.round(Math.min(fine, money * C.bust.maxShare)));
    if (pay > 0) A('economy').spend(pay, 'police_fine');
    counts.busted++;
    const prevLevel = level;
    emit('police:busted', { fine: pay, level: prevLevel });
    // ההודעה לשחקן: הכרזה של ui (police_msg.js bustedText) — לא גם הודעה קטנה עם אותו תוכן
    peak = 0;
    setLevel(0, 'busted', P);
    heat = 0;
    // חזרה ליד מטה המשטרה, על הכביש, אחרי מסך כהה קצר
    let pose = null;
    const hq = A('world').poi('police_hq');
    if (hq && net) {
      const r = net.nearestRoad(hq.x, hq.z, 150);
      if (r) {
        // לא באמצע הכביש: רכב — בנתיב הימני; ברגל (וגם מי שנעצר בסירה) — על המדרכה
        const W = r.edge.width || 10;
        const side = P.mode === 'drive' && !inBoat(P) ? Math.min(W * 0.25, 2.8) : W / 2 + 1.4;
        pose = { x: r.x + Math.cos(r.heading) * side, z: r.z + Math.sin(r.heading) * side, heading: r.heading };
      }
    }
    if (!pose && hq) pose = { x: hq.x, z: hq.z, heading: hq.heading || 0 };
    if (C.bust.teleport && pose) {
      release = { t: t + C.bust.release, ...pose };
      A('ui').fade(true, 300);
      if (A('player').controlEnabled()) { A('player').setControlEnabled(false); disabledControl = true; }
    }
    if (heli) heli = null;
  }

  const inBoat = (P) => { const v = P.vid && V().get(P.vid); const sp = v && V().spec(v.type); return !!(sp && sp.kind === 'boat'); };

  // מבטלים שחרור שממתין (מסך כהה) בלי להעביר את השחקן
  function cancelRelease() {
    if (!release) return;
    release = null;
    if (disabledControl) { A('player').setControlEnabled(true); disabledControl = false; }
    A('ui').fade(false, 400);
  }

  function finishRelease() {
    const r = release;
    release = null;
    const P = player();
    A('traffic').clearArea(r.x, r.z, 14); // לא "לנחות" על רכב שעומד שם
    if (P && inBoat(P)) {
      // סירה לא עוברת לכביש: השחקן יורד ליד התחנה, והסירה חוזרת למקום שבו נעצר.
      // (player.exit מרשה לרדת מסירה רק ליד יבשה — לכן היא עוברת לרגע, כשהמסך כהה)
      const b = V().get(P.vid), at = { x: b.x, z: b.z, heading: b.heading }, id = P.vid;
      V().teleport(id, { x: r.x, z: r.z, heading: r.heading });
      A('player').exit();
      V().teleport(id, at);
    }
    A('player').teleport(r.x, r.z, r.heading);
    // ההנחיה מהמקום שבו נעצר ("סגור — המשטרה מחפשת אותך" ליד דלת) לא באה איתו: הדלת כבר רחוקה, ולא תמחק אותה. כמה צעדים אחרי: באותו צעד היא עוד כותבת אותה שוב
    hush = 4;
    if (disabledControl) { A('player').setControlEnabled(true); disabledControl = false; }
    A('ui').fade(false, 600);
    // הניידות שהיו במקום — כבר מאחור; מוחקים את אלה שהשחקן לא יראה שוב
    for (const u of [...units.values()]) despawn(u);
  }

  // ---- עבירות רציפות: מהירות מופרזת ורמזור אדום (רק כשניידת רואה)
  // הוגנות: הפעם הראשונה היא אזהרה (רמזור — עם קנס קטן; מהירות — כמה שניות להאט), וכוכב רק על חזרה
  let junction = null; // הצומת המרומזר שמתקרבים אליו: {id, h — כיוון ההגעה, done}
  let redWarnT = -999, speedWarnT = -999, speedT = 0;

  // חצה קו עצירה באדום? נבדק פעם אחת, ברגע הכניסה לצומת ולפי הכיוון שממנו הגיע. קודם נבדק כל הזמן בתוך הצומת ולפי הכיוון
  // הנוכחי — ומי שפנה בירוק (או שהרמזור התחלף מתחתיו) נחשב כמי שעבר באדום
  function ranRed(P) {
    const R = C.redLight;
    let n = null, d = R.approach;
    for (const q of signalNodes) {
      if (Math.abs(q.x - P.x) > d || Math.abs(q.z - P.z) > d) continue;
      const dq = Math.hypot(q.x - P.x, q.z - P.z);
      if (dq < d) { d = dq; n = q; }
    }
    if (!n) { junction = null; return null; }
    if (!junction || junction.id !== n.id) junction = { id: n.id, h: P.heading, done: d <= R.radius };
    if (d > R.radius) {
      // רק מי שמתקרב; אחרי הצומת (מתרחק) — מחכים לסיבוב הבא
      if ((n.x - P.x) * Math.sin(P.heading) - (n.z - P.z) * Math.cos(P.heading) > 0) { junction.h = P.heading; junction.done = false; }
      return null;
    }
    if (junction.done) return null;
    junction.done = true;
    // הזרוע שממנה הגיע = הפוך לכיוון הנסיעה
    return P.kmh > R.minKmh && A('traffic').signal(n.raw, junction.h + Math.PI) === 'red' ? n : null;
  }

  const inAir = (P) => { const Va = V(); return !!(P.vid && Va.air && Va.air.is(P.vid)); }; // r5-fly: בטיסה אין רמזורים ואין הגבלת מהירות
  function continuousOffenses(P) {
    if (P.vid && inAir(P)) { junction = null; return; }
    if (P.mode !== 'drive' || !net || String(missionId || '').startsWith('race:')) { junction = null; return; } // מירוץ של שוקי: המסלול סגור, בלי רמזורים ומהירות
    const red = ranRed(P);
    if (!witnessed()) return;
    const r = net.nearestRoad(P.x, P.z, 25);
    if (r) {
      const lim = r.edge.speed * 3.6;
      const over = Math.max(C.speeding.minKmh, lim * C.speeding.overLimit + C.speeding.plusKmh);
      if (P.kmh > over) {
        if (level === 0 && t - speedWarnT > C.speeding.memory) {
          speedWarnT = t; speedT = 0;
          A('ui').toast(`האט — ניידת רואה אותך (מותר ${Math.round(lim)} קמ"ש)`, { ms: 3200, kind: 'warn', icon: 'badge' });
          emit('police:ticket', { kind: 'speeding', fine: 0 });
        }
        speedT += CHECK / 60;
        if (level > 0 || speedT > C.speeding.warnSec) offense('speeding', P, { amount: C.offenses.speedingPerSec * (CHECK / 60), force: true });
      }
    }
    if (red && cooled('red:' + red.id, C.redLight.cooldown)) {
      if (level === 0 && t - redWarnT > C.redLight.memory) {
        const pay = Math.max(0, Math.round(Math.min(C.redLight.fine, (A('economy').money() || 0) * C.bust.maxShare)));
        if (pay > 0) A('economy').spend(pay, 'police_fine');
        A('ui').toast(`עברת באדום מול ניידת — אזהרה${pay ? ` וקנס ₪${fmt(pay)}` : ''}. בפעם הבאה: מרדף`, { ms: 4200, kind: 'warn', icon: 'badge' });
        emit('police:ticket', { kind: 'redLight', fine: pay });
      } else offense('redLight', P, { force: true });
      redWarnT = t;
    }
  }

  // ---- אירועים
  function isUnit(vid) { return vid != null && units.has(vid); }

  function onCollision(e) {
    if (!enabled || !e || e.other !== 'vehicle') return;
    const P = player();
    if (!P || !P.vid) return;
    let other = null;
    if (e.vid === P.vid) other = e.otherVid;
    else if (e.otherVid === P.vid) other = e.vid;
    if (other == null) return;
    if (isUnit(other)) {
      const u = units.get(other);
      // אחרי מגע — הניידת נסוגה מעט (בלי PIT) כמה שניות: מרדף לחוץ, לא מכונת ריסוק
      u.backT = t + (C.drive.backoff ?? 3);
      if (!cooled('hp:' + other, C.offenses.cooldown + 0.5)) return;
      u.hitT = t;
      u.sees = true; u.seeT = t;
      markSeen(P);
      // מי נכנס במי: הניידת שנכנסה בשחקן (PIT, בלימה פתאומית) — לא עבירה שלו
      const dx = u.cur.x - P.x, dz = u.cur.z - P.z, dl = Math.hypot(dx, dz) || 1;
      const pTow = (Math.sin(P.heading) * P.speed * dx - Math.cos(P.heading) * P.speed * dz) / dl;
      const uv = u.v ? u.v.speed : 0;
      const uTow = -(Math.sin(u.cur.h) * uv * dx - Math.cos(u.cur.h) * uv * dz) / dl;
      if (dl < 8 && uTow > 2 && uTow > pTow + 1) return;
      const kmh = hitKmh(e);
      // נגיעה איטית — לא תקיפת שוטר. ניידת עומדת כשאין מרדף — כמו רכב חונה (לא "תקיפת שוטר")
      if (kmh < (C.offenses.minKmh ?? 0)) return;
      if (level === 0 && Math.abs(uv) < (C.offenses.parkedSpeed ?? 1.5)) { offenseHit('hit', P, hitAmount(C.offenses.hit, kmh), kmh); return; }
      const k = clamp((e.impulse || 6) / 8, 0.7, 1.3);
      offenseHit('hitPolice', P, C.offenses.hitPolice * k, kmh, true);
      return;
    }
    // רכב חונה / לא של traffic (על רכבי traffic מגיע traffic:hit)
    if (A('traffic').isAi(other)) return;
    const kmh = hitKmh(e);
    const amount = hitAmount(C.offenses.hit, kmh);
    if (!amount) return;
    if (!cooled('hit:' + other, C.offenses.cooldown * 2)) return;
    offenseHit('hit', P, amount, kmh);
  }

  function offenseHit(kind, P, amount, kmh, force) {
    if (P.vid && inAir(P)) return; // r5-fly: פגיעה בבניין בטיסה — נזק לכלי הטיס, לא כוכב
    if (!amount) return;
    starNote = { t, kmh: Math.round(kmh) };
    offense(kind, P, { amount, force });
  }

  function onTrafficHit(e) {
    const P = player();
    if (!P || !e || (P.vid && e.vid !== P.vid)) return;
    const kmh = hitKmh(e);
    const amount = hitAmount(C.offenses.hit, kmh);
    if (!amount) return;
    if (!cooled('th:' + e.aiVid, C.offenses.cooldown)) return;
    offenseHit('hit', P, amount, kmh);
  }

  function onProp(e) {
    const P = player();
    if (!P || !e || !P.vid || e.by !== P.vid) return;
    const kmh = recentKmh;
    offenseHit('prop', P, hitAmount(C.offenses.prop, kmh), kmh);
  }

  // משטרה רכה: במקום מעצר — אזהרה וקנס קטן, בלי העברה לתחנה ובלי כישלון במשימה
  function doWarn(P) {
    const fine = lv('fine');
    const money = A('economy').money() || 0;
    const pay = Math.max(0, Math.round(Math.min(fine, money * C.bust.maxShare)));
    if (pay > 0) A('economy').spend(pay, 'police_fine');
    counts.warned = (counts.warned || 0) + 1;
    emit('police:warned', { fine: pay, level, mission: missionId });
    A('ui').toast(`רס"ר אלון: הפעם רק אזהרה${pay ? ` וקנס של ₪${fmt(pay)}` : ''}. סע בזהירות — המשימה ממשיכה.`, { ms: 4500, kind: 'warn' });
    peak = 0;
    setLevel(0, 'warned', P);
    heat = 0;
    calmUntil = t + (C.soft.calm ?? 8);
  }

  const reAdd = (e) => { if (e.id === 'render' && fx) A('render').add(fx.group); };

  // ---- ה-api
  const api = {
    // בזמן המסך הכהה של מעצר — עדיין "בידי המשטרה": בלי זה אפשר היה להיכנס לבית/לקניון ברגע הזה, ואז השחקן הועבר לתחנה כשהוא "בפנים"
    wanted: () => (release ? Math.max(1, level) : level),
    setWanted(n, reason = 'mission') {
      if (!enabled) return;
      n = clamp(Math.round(Number(n) || 0), 0, 5);
      const P = player();
      if (n === 0) { api.clear(reason); return; }
      // המשימה מזעיקה משטרה בעצמה (מרדף/בריחה): היא לא "רכה", והניידות יוצאות רק אחרי חסד קצר
      const byMission = String(reason || '').startsWith('mission');
      if (byMission) missionWanted = true;
      if (byMission && level === 0 && C.missionGrace) graceUntil = t + C.missionGrace;
      if (n > level) {
        heat = C.levels.heat[n];
        setLevel(n, reason, P);
      } else if (n < level) {
        heat = C.levels.heat[n];
        setLevel(n, reason, P);
      }
      // המשימה הזעיקה — יודעים איפה הוא עכשיו (וכמה שניות אחר כך)
      if (P) markSeen(P);
      informedUntil = Math.max(t, graceUntil) + C.dispatch;
    },
    addHeat(amount, reason = 'heat') {
      const a = Number(amount) || 0;
      if (a <= 0) return;
      // סולם: amount בכוכבים (1 = כוכב אחד), כמו בגרסת הגיבוי
      const target = Math.min(5, level + a);
      const base = Math.floor(target), frac = target - base;
      const th = C.levels.heat;
      const h = base >= 5 ? th[5] : th[base] + frac * (th[base + 1] - th[base]);
      if (h > heat) addHeatRaw(h - heat, reason);
    },
    /** הכוכבים שיש עכשיו באו מהמשימה (missions מוריד אותם כשהיא נגמרת או נכשלת) */
    missionWanted: () => missionWanted && level > 0,
    clear(reason = 'clear') {
      heat = 0;
      peak = 0;
      if (level > 0) setLevel(0, reason);
    },
    units: () => [...units.values()].filter((u) => u.role !== 'leave').length,
    setEnabled(on) {
      on = !!on;
      if (on === enabled) return;
      if (!on) {
        api.clear('disabled');
        for (const u of units.values()) leave(u);
        if (heli) heli.leaving = true;
        bust = 0;
      }
      enabled = on;
    },
    // הניידות והמחסומים למפה הקטנה: ממלא את out ברשומות קבועות {x,z} (בלי הקצאות), מחזיר כמה
    blips(out) {
      let n = 0;
      if (level > 0) for (const u of units.values()) {
        if (u.role === 'leave') continue;
        const b = out[n] || (out[n] = { x: 0, z: 0, sees: false });
        b.x = u.cur.x; b.z = u.cur.z; b.sees = u.sees; n++;
      }
      return n;
    },
    searchArea: () => (level > 0 && search && !seen ? { x: r1(search.x), z: r1(search.z), radius: Math.round(search.r) } : null),
    // r4-synagogue: sanctuary({wait: [{x, z, heading}…]}) — השחקן נכנס למקום מכובד; sanctuary(null) — יצא (המרדף ממשיך)
    sanctuary(w) {
      const next = w && Array.isArray(w.wait) && w.wait.length ? w : null;
      if (next === ward) return;
      const was = ward;
      ward = next;
      sirens(level > 0);
      if (was && !next && level > 0) { const P = player(); if (P) markSeen(P); evade = 0; informedUntil = Math.max(informedUntil, t + C.dispatch); }
    },
    inSanctuary: () => !!ward,
    // r3-police-fair: מצב ההוגנות (לממשק ולבדיקות)
    fair: () => ({ soft: softNow(), cap: capLevel(), mission: missionId, grace: Math.max(0, r1(graceUntil - t)), calm: Math.max(0, r1(calmUntil - t)), heat: r1(heat) }),
  };

  return {
    id: 'police',
    needs: ['player'],
    async init(c) {
      ctx = c;
      C = await ctx.data.json('police/config.json');
      if (!C || !C.levels) throw new Error('חסר data/police/config.json');
      rngSpawn = ctx.rng('spawn');
      rngSearch = ctx.rng('search');
      const rg = A('city').roadGraph();
      net = createRoadNet(rg);
      for (const n of (rg && rg.nodes) || []) if (n.signal) signalNodes.push({ id: String(n.id), raw: n.id, x: n.x, z: n.z });
      vtype = pickType();
      lightsOn = nightK() > 0.3;
      const status = ctx.status('vehicles');
      const overlay = C.fx.beaconOverlay === true || (C.fx.beaconOverlay === 'auto' && status !== 'ok');
      if (A('render').hasWebGL()) {
        fx = createPoliceFx({ envMap: A('render').envMap(), realLights: C.fx.realLights, overlay });
        A('render').add(fx.group);
      }
      ctx.on('core:system-fallback', reAdd);
      ctx.on('vehicle:collision', onCollision);
      ctx.on('traffic:hit', onTrafficHit);
      ctx.on('city:prop-broken', onProp);
      ctx.on('vehicle:despawned', (e) => { if (e && units.has(e.vid)) units.delete(e.vid); });
      // "נסה שוב" מיד אחרי "נתפסת" (r2-unstuck): המשימה כבר הזיזה את השחקן לתחילת השלב — לא מעבירים אותו אחר כך לתחנה
      ctx.on('mission:started', (e) => {
        if (release && e && e.retry) cancelRelease();
      });
      // משטרה רכה / חסד: לפי המשימה הפעילה
      ctx.on('mission:started', (e) => {
        missionId = (e && e.id) || null;
        missionWanted = false;
        graceUntil = -99;
        softMission = !!(C.soft && missionId && (C.soft.missions || []).includes(missionId));
        const cap = capLevel();
        if (level > cap) { heat = Math.min(heat, C.levels.heat[cap + 1] - 1); setLevel(cap, 'soft'); }
      });
      const missionEnd = () => { missionId = null; softMission = false; missionWanted = false; graceUntil = -99; };
      ctx.on('mission:completed', missionEnd);
      ctx.on('mission:failed', missionEnd);
      ctx.on('clock:phase', () => {
        const on = nightK() > 0.3;
        if (on !== lightsOn) { lightsOn = on; for (const u of units.values()) V().setLights(u.vid, on); }
      });
      if (ctx.test && ctx.params.get('test') === 'police') scenario = createScenario({ ctx, api, net, units, heliState: () => !!heli });
    },
    update(dt) {
      const t0 = scenario ? performance.now() : 0;
      emitMs = 0;
      t += dt;
      tick++;
      pathBudget = 2;
      const P = player();
      let scMs = 0;
      if (scenario) { const a = performance.now(); scenario.update(dt, P); scMs = performance.now() - a; }
      if (!P) return;
      recentKmh = Math.max(Math.abs(P.kmh || 0), recentKmh - 60 * dt);
      if (hush > 0 && --hush === 0) { A('ui').prompt(null); A('ui').promptLow(null); }
      if (release) {
        for (const u of units.values()) V().setControls(u.vid, { handbrake: 1 });
        if (t >= release.t) finishRelease();
        return;
      }
      // מיקום הניידות (אחרי הצעד של vehicles) — לתוך אובייקט קבוע של כל ניידת (vehicles.getInto)
      const Vu = V();
      for (const u of unitsNow()) {
        const v = Vu.getInto ? Vu.getInto(u.vid, u.vb || (u.vb = {})) : Vu.get(u.vid);
        if (!v) { units.delete(u.vid); continue; }
        u.prev.x = u.cur.x; u.prev.y = u.cur.y; u.prev.z = u.cur.z; u.prev.h = u.cur.h;
        u.cur.x = v.x; u.cur.y = v.y || 0; u.cur.z = v.z; u.cur.h = v.heading;
        u.v = v;
      }
      // ראייה — מפוזר על פני הצעדים
      let i = 0;
      for (const u of units.values()) {
        if ((tick + i) % CHECK === 0) {
          const s = enabled && u.role !== 'leave' && unitSees(u, P);
          u.sees = s;
          if (s) u.seeT = t;
        }
        i++;
      }
      if (heli && tick % CHECK === 0) heli.sees = enabled && level > 0 && !heli.leaving && Math.hypot(P.x - heli.sx, P.z - heli.sz) < heli.sr && heliClear(P);
      // מסוק לבד (הניידות לא מגיעות — בים, בשטח): אחרי heli.alone שנ' הוא חוזר לתדלק. בלי זה אין לא בריחה ולא מעצר — לנצח
      if (level === 0 || !heli || heli.leaving) groundT = t;
      else for (const u of units.values()) if (u.sees && u.role !== 'leave') { groundT = t; break; }
      if (heli && !heli.leaving && heli.sees && t - groundT > C.heli.alone) {
        heli.leaving = true; heli.sees = false;
        heliBackT = t + C.heli.refuel;
        A('ui').toast('המסוק חוזר לתדלק — זה הזמן להיעלם', { ms: 4000, kind: 'info', icon: 'badge' });
      }
      if (tick % CHECK === 0 || seen) {
        seen = enabled && witnessed();
      }
      // במקום מכובד: יודעים שהוא שם ומחכים — לא "ברחת", ולא מסלים
      if (ward && level > 0) informedUntil = Math.max(informedUntil, t + 1);
      // שדה התעופה: אחרי 4 שנ' בפנים אומרים למה אף ניידת לא מגיעה (פעם אחת בכל מרדף)
      if (level === 0) { fieldT = 0; fieldTold = false; }
      else if (!fieldTold && airside(P) && (fieldT += dt) > 4) {
        fieldTold = true;
        A('ui').toast(heli && !heli.leaving ? 'הניידות לא נכנסות לשדה התעופה, אבל המסוק רואה אותך' : 'הניידות לא נכנסות לשדה התעופה. רחוק מהגדר הן יאבדו אותך', { ms: 5200, kind: 'info', icon: 'badge' });
      }
      // רמה: נראה / לא נראה, בריחה
      const told = level > 0 && !seen && t < informedUntil;
      if (level > 0) {
        if (told) { markSeen(P); evade = 0; }
        if (seen) {
          markSeen(P);
          if (!wasSpotted) {
            evade = 0;
            if (t - lastSpottedT > 3) { lastSpottedT = t; emit('police:spotted', {}); }
          }
          // המשך בריחה לעיני המשטרה — מסלים בהדרגה עד 2 כוכבים
          if (level < Math.min(C.resist.maxLevel, capLevel()) && P.kmh > C.resist.minKmh) {
            heat = Math.min(heat + C.resist.perSec * dt, C.levels.heat[C.resist.maxLevel]);
            if (heat >= C.levels.heat[level + 1]) setLevel(level + 1, 'resist', P);
          }
        } else if (search && !told) {
          if (wasSeen) emit('police:search', { x: r1(search.x), z: r1(search.z), radius: Math.round(search.r) });
          const out = Math.hypot(P.x - search.x, P.z - search.z) > search.r;
          // עומד כמעט במקום שבו ראו אותו לאחרונה, וניידת בדרך — הן באות לבדוק שם: אין "בריחה" בעמידה (עד checkTime שנ׳ — שלא ייתקע לנצח)
          let checking = false;
          if (lastSeen && t - lastSeen.t < (C.checkTime ?? 25) && Math.hypot(P.x - lastSeen.x, P.z - lastSeen.z) < (C.checkRadius ?? 35) && Math.abs(P.speed) < 3) {
            for (const u of units.values()) if (u.role !== 'leave' && u.role !== 'block' && dist(u, P) < 450) { checking = true; break; }
          }
          if (!checking) evade += dt * (out ? 1 : C.hideFactor);
          if (evade >= lv('escape')) {
            const prev = level;
            evade = 0;
            if (level === 1) {
              const pk = Math.max(peak, prev);
              setLevel(0, 'lost', P);
              counts.escaped++;
              emit('police:escaped', { prev: pk });
              peak = 0;
            } else {
              setLevel(level - 1, 'lost', P);
              emit('police:search', { x: r1(search.x), z: r1(search.z), radius: Math.round(search.r) });
            }
          }
        }
      } else if (heat > 0) heat = Math.max(0, heat - C.heatDecay * dt);
      wasSeen = (seen || told) && level > 0;
      wasSpotted = seen && level > 0;

      const pf = scenario ? performance.now() : 0;
      if (tick % CHECK === 3) continuousOffenses(P);
      const pf1 = scenario ? performance.now() : 0;
      if (tick % 15 === 0) manageUnits(P);
      if (tick % CHECK === 1) refreshOthers(P);
      const pf2 = scenario ? performance.now() : 0;
      // השחקן עומד כבר שנייה: ניידת רחוקה בולמת ופונה בכוח מלא גם באיכות נמוכה (אחרת נתקעה בפנייה ולא הגיעה אליו אף פעם). ברגע שהוא
      // נוסע — כמו בגרסה 3.2: בכוח מלא הניידות נצמדו אליו, ומ-5 כוכבים כמעט אי אפשר היה לברוח
      if (tick % 15 === 0) rankUnits(P);
      stoodT = level > 0 && Math.abs(P.speed) < 3 ? stoodT + dt : 0;
      const keen = stoodT > 1;
      for (const u of unitsNow()) if (u.v && units.has(u.vid)) {
        if (u.keen !== keen) { u.keen = keen; if (V().keen) V().keen(u.vid, keen); }
        const W = V(); if (W.easy) W.easy(u.vid, u.role === 'patrol' && level === 0 ? 'simple' : false); // ניידת סיור רחוקה (לא מרדף): פיזיקה פשוטה, בכל צעד
        driveUnit(u, u.v, P, dt);
      }
      const pf3 = scenario ? performance.now() : 0;
      heliUpdate(P, dt);
      if (scenario) {
        const pf4 = performance.now();
        const sec = perf.sec || (perf.sec = { pre: 0, off: 0, man: 0, drv: 0, heli: 0 });
        sec.pre = Math.max(sec.pre, pf - t0 - scMs - emitMs);
        sec.off = Math.max(sec.off, pf1 - pf);
        sec.man = Math.max(sec.man, pf2 - pf1);
        sec.drv = Math.max(sec.drv, pf3 - pf2);
        sec.heli = Math.max(sec.heli, pf4 - pf3);
      }

      // מעצר: השחקן עומד, ניידת צמודה ורואה אותו
      if (ward) bust = 0;
      else if (level > 0 && enabled && t >= graceUntil && t - chaseT >= C.bust.minAfter) {
        let near = false;
        if (Math.abs(P.speed) < C.bust.speed && lastSeen && t - lastSeen.t < 1) {
          for (const u of units.values()) {
            if (u.role === 'leave') continue;
            const du = dist(u, P), su = Math.abs(u.v ? u.v.speed : 0);
            if (du < C.bust.radius && su < 9) { near = true; break; }
            // השחקן עומד (תקוע / הרכב הרוס) והניידת לא מצליחה להגיע צמוד (קיר, מדרכה) אבל רואה אותו מקרוב:
            // השוטרים יוצאים ברגל — מעצר מטווח קצר
            // ניידת תקועה מנסה שוב כל שנייה וחצי: קפיצה קטנה (עד 6 מ'/ש') מורידה מעט ולא מאפסת — שתי ניידות צמודות ב-10 מ' לא עצרו אף פעם
            u.reachT = u.role === 'block' || !u.sees || du >= (C.bust.reach ?? 30) || su >= 6 ? 0 : su < 2 ? (u.reachT || 0) + dt : Math.max(0, (u.reachT || 0) - dt);
            if (u.reachT > (C.bust.reachTime ?? 3)) { near = true; break; }
          }
        }
        // ברגל, רץ וניידת צמודה אליו: המעצר מתקדם לאט (כ-8 שנ'). קודם מי שרץ על הכביש לא נעצר ולא ברח — ניידת נסעה אחריו לנצח
        let trail = false;
        if (!near && P.mode === 'foot' && seen) for (const u of units.values()) if (u.role !== 'leave' && u.sees && dist(u, P) < C.bust.radius) { trail = true; break; }
        bust = near ? bust + dt : trail ? bust + dt * C.bust.trail : Math.max(0, bust - dt * 2);
        // אומרים לפני המעצר, לא רק אחריו: יש עוד רגע לזוז
        if ((near || trail) && bust > 0.4 && t - lastBustWarn > 12) {
          lastBustWarn = t;
          A('ui').toast(P.mode === 'foot' ? 'עוצרים אותך — ברח!' : 'עוצרים אותך — סע מכאן!', { ms: 2200, kind: 'warn', icon: 'badge' });
        }
        if (bust >= (P.mode === 'foot' ? C.bust.footTime : C.bust.time)) { bust = 0; if (softNow()) doWarn(P); else doBust(P); }
      }
      if (scenario) {
        const ms = performance.now() - t0 - emitMs - scMs;
        perf.n++; perf.sum += ms; perf.max = Math.max(perf.max, ms);
        if (units.size >= 8) { if (perf.samples.length < 20000) perf.samples.push(ms); perf.n8++; perf.sum8 += ms; perf.max8 = Math.max(perf.max8, ms); if (ms > 1) perf.over1++; if (ms > 0.6) perf.over06++; }
      }
    },
    frame(alpha) {
      if (!fx) return;
      // r6-cpu: המערך והרשומות נשמרים בין הפריימים (fx.update לא שומר אותם)
      const cars = _cars;
      let n = 0;
      for (const u of units.values()) {
        const c = _carPool[n] || (_carPool[n] = {});
        c.x = lerp(u.prev.x, u.cur.x, alpha); c.y = lerp(u.prev.y, u.cur.y, alpha); c.z = lerp(u.prev.z, u.cur.z, alpha);
        c.heading = angleLerp(u.prev.h, u.cur.h, alpha); c.h = u.spec.h || 1.5; c.w = u.spec.w || 1.9; c.siren = !!u.siren && level > 0 || u.role === 'block'; c.phase = u.phase;
        cars[n++] = c;
      }
      cars.length = n;
      let H = null;
      if (heli) {
        const p = heli.prev;
        H = {
          visible: true, x: lerp(p.x, heli.x, alpha), y: lerp(p.y, heli.y, alpha), z: lerp(p.z, heli.z, alpha),
          heading: angleLerp(p.heading, heli.heading, alpha), pitch: lerp(p.pitch, heli.pitch, alpha), roll: lerp(p.roll, heli.roll, alpha),
          sx: lerp(p.sx, heli.sx, alpha), sy: lerp(p.sy, heli.sy, alpha), sz: lerp(p.sz, heli.sz, alpha), sr: heli.sr, spot: !heli.leaving,
        };
      }
      fx.update({ t: t + alpha * ctx.STEP, cars, night: nightK(), camera: A('render').camera(), heli: H, showOverlay: fx.overlay });
    },
    save: () => ({ enabled }),
    // טעינה באמצע מרדף / מעצר (המסך הכהה): הכוכבים, הניידות, המסוק וההעברה לתחנה לא עוברים לשמירה שנטענה
    load(s) {
      cancelRelease();
      if (level > 0) setLevel(0, 'load');
      heat = 0; peak = 0; bust = 0; evade = 0; search = null; lastSeen = null; seen = wasSeen = wasSpotted = false;
      calmUntil = graceUntil = informedUntil = lastSpottedT = heliBackT = -99;
      heli = null; missionId = null; softMission = false; missionWanted = false;
      for (const u of [...units.values()]) despawn(u);
      if (s && typeof s.enabled === 'boolean') enabled = s.enabled;
    },
    snapshot() {
      const s = snapshotCore();
      if (scenario) {
        s.scenario = scenario.snapshot();
        s.perf = { avg: +(perf.sum / Math.max(1, perf.n)).toFixed(4), max: +perf.max.toFixed(3), avg8: +(perf.sum8 / Math.max(1, perf.n8)).toFixed(4), max8: +perf.max8.toFixed(3), n8: perf.n8, over1: perf.over1, over06: perf.over06, sec: perf.sec, ...pct(perf.samples) };
        s.spawnLog = spawnLog.slice(-60);
      }
      return s;
    },
    dispose() {
      for (const u of [...units.values()]) { V().despawn(u.vid); }
      units.clear();
      if (disabledControl) { A('player').setControlEnabled(true); disabledControl = false; }
      if (fx) { A('render').remove(fx.group); fx.dispose(); fx = null; }
      if (scenario) scenario.dispose();
    },
    api,
  };

  function snapshotCore() {
    const roles = {};
    for (const u of units.values()) roles[u.role] = (roles[u.role] || 0) + 1;
    return {
      wanted: level, heat: r1(heat), peak, enabled, seen, units: api.units(), total: units.size, roles,
      heli: heli ? { x: r1(heli.x), y: r1(heli.y), z: r1(heli.z), sees: !!heli.sees, leaving: heli.leaving } : null,
      search: search && level > 0 ? { x: r1(search.x), z: r1(search.z), r: Math.round(search.r) } : null,
      evade: r1(evade), bust: r1(bust), releasing: !!release, counts: { ...counts }, fair: api.fair(),
      list: [...units.values()].map((u) => ({ vid: u.vid, role: u.role, x: r1(u.cur.x), z: r1(u.cur.z), sp: r1(u.v ? u.v.speed : 0), sees: u.sees, stuck: u.pilot.stuck || 0 })),
    };
  }
}
