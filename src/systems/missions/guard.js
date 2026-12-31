// העמידות של משימות הסיפור (docs/v2/story_tools.md, סעיפים 4 ו-6). המנוע (engine.js) יוצר שומר אחד: createGuard(host).
//   1. נקודות ביניים — צילום מצב של השלב הפנימי (מה נאסף, מה הועמס, איפה במירוץ, כמה זמן נשאר, אילו רכבים). "נסה שוב"
//      חוזר לשם ולא לתחילת השלב, ואותו צילום נשמר ב-save: אחרי טעינה המשימה ממשיכה לבד מאותו מקום.
//   2. שלב שלא יכול להסתיים — מתגלה לפי סיבה מבנית (רכב שנעלם, שיחה שנתקעה, שליטה נעולה בלי סיבה…), אף פעם לא לפי
//      "השחקן לא מתקדם". התיקון מדורג: repair של ה-handler ← יצירה / הזזה של מה שחסר ← כניסה מחדש לשלב מנקודת הביניים ←
//      ורק בסוף השלמת השלב. כל תיקון: אירוע mission:repair {id, stepId, kind, action} ורישום ב-snapshot (50 אחרונים).
//   3. דמות של הסיפור שנתקעה, נפלה מתחת לקרקע או נכנסה לתוך בניין — חוזרת למקום תקין כשהמצלמה לא עליה.
// העלות: הבדיקות פעם ב-0.5 שנ'; בפריים רגיל — מונה אחד.
//
// host: { M (getter — המשימה הפעילה), HANDLERS, E, comms, api, requirement, currentTarget, gate, enterStep, exitStep, completeStep,
//         start(id, opts), defOf(id), conv(v?) — שיחת ה-npc הפעילה (קריאה / החלפה), converse, readPos, on(type, fn), emit, warn,
//         scenes? — הסצנות המבוימות (scenes.js): active, state, skipAll }
import { createDriver } from './driver.js';
import { runLengths, pointAlong, progressOn } from './roadnet.js';
import { ROLES } from './story.js';
import { CHAPTER_HOOKS } from './actions/index.js';
import { REAL } from './actions/real.js';

const CHECK = 0.5; // שניות בין בדיקות
const AUTO_RESUME = 1.5; // אחרי טעינה: נותנים למסך ולעולם להתייצב, ואז ממשיכים את המשימה לבד
const MIN_TIME = 0.6; // לפחות 60% מהזמן המקורי לקטע שנשאר; כל ניסיון נוסף מאותה נקודה מוסיף 20%
const MAX_TRIES = 3; // אחרי כל כך הרבה כישלונות מאותה נקודה — חוזרים לתחילת השלב (מירוץ, מרדף, מעקב)
const LOG_MAX = 50;
const RACE_EVERY = 3; // נקודת ביניים בכל נקודת ביקורת שלישית
const LIM = {
  control: 3, fade: 3.5, voice: 5, voiceEnd: 1.2, line: 25, conv: 60, intro: 4, talk: 3, queue: 40, target: 4, gateVehicle: 4, wet: 2, under: 1, inside: 2, npcWalk: 4, npcBad: 1, blocked: 2, cut: 14, giveUp: 120,
};
const DIST = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const r1 = (v) => Math.round(v * 10) / 10;
const r3 = (v) => Math.round(v * 1000) / 1000;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const faceH = (dx, dz) => Math.atan2(dx, -dz);
// סוגי שלבים שאין להם מטרה על המפה באופן טבעי
const NO_TARGET = new Set(['talk', 'wait_time', 'manual', 'timer', 'speed', 'money', 'wanted', 'event', 'voice', 'landed', 'enter']);
// שלבים שהמנוע מכיר עד הסוף. שלב של פרק (actions/ch*.js), שלב עם במה (stage.js) או שלב עם תוספת של פרק יכול לחכות, לנעול שליטה ולהסתיר את
// הסמן בכוונה — שם בודקים רק מה שבטוח תקלה, ובזמנים ארוכים
const KNOWN = new Set(['drive_to', 'deliver', 'race', 'chase', 'follow', 'collect', 'stunt', 'boat_to', 'talk', 'wait_time', 'inspect', 'install']);
const plain = (s) => KNOWN.has(s.type) && !s.stage && !Object.prototype.hasOwnProperty.call(CHAPTER_HOOKS, s.id);
const JOBS = new Set(['job', 'race', 'photo']);
// דגלים של "כבר נאמר / כבר קרה" — נשמרים כדי שאותה שורה לא תחזור
// השלבים שהרכבים שלהם מוכרים כאן (עבודות הצד מנהלות את הרכבים שלהן לבד)
const OWN = new Set(['deliver', 'inspect', 'install', 'chase', 'follow']);
const FLAG = /^(said|half$|_half$|mid$|hit$|up$|down$)/;

export function createGuard(host) {
  const { HANDLERS, E, comms, api, warn } = host;
  const log = []; // התיקונים
  let total = 0; // כמה תיקונים מאז שהמשחק עלה (log שומר רק 50)
  const restores = []; // השחזורים: {id, stepId, from, how, why}
  const T = Object.create(null); // מונים לפי סוג (שניות ברצף)
  const count = Object.create(null); // כמה פעמים כל סוג תוקן בשלב הזה
  const first = Object.create(null), cool = Object.create(null); // מתי תוקן לראשונה, ועד מתי לא מנסים שוב
  let now = 0; // שעון השומר (שניות)
  const seen = new Map(); // תפקיד → המצב האחרון של הרכב (סוג, צבע, מקום)
  const walkers = new Map(); // דמות → {x, z, t, bad}
  const npcSeen = new Map(); // מראה חיצוני אינו נשמר — רק מקום אחרון
  let cp = null; // נקודת הביניים האחרונה של השלב הפעיל
  let want = null; // נקודת ביניים שמחכה לשחזור (אחרי כישלון / טעינה / כניסה מחדש)
  let props0 = new Set(); // החפצים שהיו לפני השלב
  let npc0 = 0; // כמה רכבי משימה היו לפני השלב
  let again = { m: null, key: '' }; // האתחול האחרון של השחקן, ומאיפה
  let wait = null; // שחזור שמחכה שהשחקן יהיה ברכב: {cp, from}
  let after = null; // תיקון קטן שרץ בכל צעד עד שהוא מחזיר true (השעון של המירוץ אחרי הספירה)
  let auto = 0; // שניות עד המשך אוטומטי אחרי טעינה
  let lastM = null, lastStep = -1, lastPhase = null, lastSub = -1;
  let acc = 0;
  let say = null; // הקול האחרון שהתחיל ולא נגמר: {id, lineId, dur, t}
  let line = null; // השורה הנוכחית בשיחה פנים אל פנים: {id, voice, lineId, t, silent, started}
  let lost = null; // שיחה שנקטעה מבחוץ: {conv, id, m}
  let goneIn = ''; // הסצנה שכבר נרשם בה שדמות נעלמה
  let gone = null; // רכב שנמחק עכשיו
  let qKey = '', curLine = null, heardAt = -1, d0 = 0; // heardAt — אינדקס השלב שהשיחה שלו כבר נשמעה
  let safeStep = null; // השלב שבו שחזור נפל בשגיאה — נכנסים אליו נקי
  const _v = {}, _t = {}, _p = {};

  const handlerOf = (s) => HANDLERS[s.type] || HANDLERS.drive_to;
  const V = () => api('vehicles');
  const P = () => api('player');
  const npc = () => { try { const N = api('npc'); return N && typeof N.get === 'function' ? N : null; } catch { return null; } };
  const colorOf = (vid, v) => { const V0 = V(), s = V0.saveState ? V0.saveState(vid) : null; return (s && s.color) ?? v.color ?? null; }; // get() לא מחזיר צבע: אחרי טעינה כל רכב של משימה קיבל צבע אקראי (מכונית המירוץ, m27)
  const isBoat = (type) => { const V0 = V(), sp = V0.spec ? V0.spec(type) : null; return !!(sp && sp.kind === 'boat'); };
  const vget = (vid) => { if (!vid) return null; const V0 = V(); return V0.getInto ? V0.getInto(vid, _v) : V0.get(vid); };

  // תפריט או מפה מלאה (הטלפון לא: הוא נשאר פתוח בזמן שיחה, והמשחק ממשיך)
  const menuOpen = () => { const U = api('ui'), o = U.isOpen ? U.isOpen() : null; return !!o && o !== 'phone'; };

  // ================= העולם: בניינים, קרקע, מים =================
  let grid = null;
  const CELL = 64;
  function buildGrid() {
    grid = new Map();
    const d = api('world').data();
    for (const b of (d && d.buildings) || []) {
      const p = b.poly;
      if (!Array.isArray(p) || p.length < 3) continue;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
      for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
        const k = cx * 4096 + cz;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(p);
      }
    }
  }
  // כמה עמוק הנקודה בתוך בניין (מטרים מהקיר הקרוב); 0 — בחוץ
  function depthIn(x, z) {
    if (!grid) buildGrid();
    const list = grid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL));
    if (!list) return 0;
    let out = 0;
    for (const p of list) {
      let inside = false, near = 1e9;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const xi = p[i][0], zi = p[i][1], dx = p[j][0] - xi, dz = p[j][1] - zi;
        if ((zi > z) !== (p[j][1] > z) && x < (dx * (z - zi)) / dz + xi) inside = !inside;
        const L2 = dx * dx + dz * dz || 1e-9, t = clamp(((x - xi) * dx + (z - zi) * dz) / L2, 0, 1);
        near = Math.min(near, Math.hypot(xi + dx * t - x, zi + dz * t - z));
      }
      if (inside && near > out) out = near;
    }
    return out;
  }
  function groundY(x, z) {
    const W = api('world');
    let g = W.raycastGround ? W.raycastGround(x, z) : NaN;
    if (!Number.isFinite(g)) g = W.heightAt(x, z);
    return Number.isFinite(g) ? g : 0;
  }
  const deepWater = (x, z) => E.isWater(x, z) && groundY(x, z) < -0.3;
  function freeSpot(x, z) {
    if (depthIn(x, z) > 0 || deepWater(x, z)) return false;
    const C = api('city'), list = (C && C.collidersNear && C.collidersNear(x, z, 1)) || [];
    for (const b of list) if (b.type !== 'rail' && x > b.minX - 0.45 && x < b.maxX + 0.45 && z > b.minZ - 0.45 && z < b.maxZ + 0.45) return false;
    return !(V().nearest && V().nearest(x, z, 2.2));
  }
  // המקום הפנוי הקרוב לנקודה (עמידה של אדם)
  function spotNear(x, z, r0 = 0) {
    if (!r0 && freeSpot(x, z)) return { x, z };
    for (let r = Math.max(1, r0); r <= 40; r += r < 8 ? 1 : 3) {
      const n = Math.max(8, Math.round(r * 2));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (freeSpot(px, pz)) return { x: px, z: pz };
      }
    }
    const q = E.env().net.nearest(x, z, { maxDist: 200 });
    return q ? { x: q.x + Math.cos(q.heading) * 4, z: q.z + Math.sin(q.heading) * 4 } : { x, z };
  }
  // המצלמה רואה את הנקודה? (זווית, מרחק, וקיר באמצע)
  function onCamera(x, y, z) {
    const R = api('render'), cam = R && R.camera ? R.camera() : null;
    if (!cam || !cam.matrixWorld) return false;
    const e = cam.matrixWorld.elements, dx = x - e[12], dy = y - e[13], dz = z - e[14], L = Math.hypot(dx, dy, dz) || 1;
    if (L > 90) return false;
    if ((-e[8] * dx - e[9] * dy - e[10] * dz) / L < 0.62) return false;
    const C = api('city');
    if (L > 1.5 && C && C.raycast) {
      let hit = null;
      try { hit = C.raycast({ x: e[12], y: e[13], z: e[14] }, { x: dx / L, y: dy / L, z: dz / L }, L - 0.6); } catch { hit = null; }
      if (hit && hit.point) return false;
    }
    return true;
  }

  // ================= 1. נקודות ביניים =================
  // כמה שניות להחזיר לקטע שנשאר: מה שהיה, ולא פחות מ-60% מהזמן המקורי לקטע הזה (כל ניסיון נוסף — עוד 20%)
  const fairLeft = (total, left, frac, tries) => Math.min(total, Math.max(left, total * clamp(frac, 0.05, 1) * Math.min(1, MIN_TIME + 0.2 * (tries || 0))));

  function midway(M, s, st) {
    const L = s.midway; if (!L || !st.drop || st.phase === 'pick' || st.phase === 'load' || st.phase === 'go') return 0;
    const p = E.pos(); st._mid = st._mid || 0;
    if (st.phase !== 'drop' || !p.vid || p.kmh < 15 || st._mid >= L.length) return st._mid;
    if ((st.dmg || 0) !== st._midDmg) { st._midDmg = st.dmg || 0; st._midT = M.t; }
    if (1 - DIST(p, st.drop) / (st.d0 || 1) < L[st._mid] || M.t - st._midT < 4) return st._mid;
    const r = E.api('world').nearestRoad(p.x, p.z, 12);
    if (r && DIST(r, p) < 7) st._mid++;
    return st._mid;
  }
  // מתאמים לסוגי השלבים של המנוע שאין להם save/restore משלהם:
  // sub(M,s,st) → מספר שמשתנה בכל נקודת ביניים · save → נתונים · restore → true | false (תחילת השלב) | 'wait' (מחכים לרכב)
  const A = {
    deliver: {
      // midway: [0.35, 0.65] בנתונים — "נסה שוב" ממשיך מהדרך ולא מההעמסה. נרשם רק בנסיעה נקייה: על הכביש, 4 שנ' בלי מכה
      sub: (M, s, st) => { if (!st.rp) return 0; let n = midway(M, s, st); for (const q of st.rp.list) n = n * 4 + (q.state === 'shop' ? 0 : q.state === 'carry' ? 1 : q.state === 'car' ? 2 : 3); return n; },
      save(M, s, st) {
        const dist = st.drop ? DIST(E.pos(), st.drop) : 0;
        const o = { dmg: r1(st.dmg || 0), d0: r1(st.d0 || 0) }; if (st._mid) o.mid = st._mid;
        if (s.time && st.t0 != null) { o.left = r1(s.time - (M.t - st.t0)); o.frac = r3(clamp(dist / (st.d0 || 1), 0, 1)); }
        if (st.rp) { o.items = st.rp.list.map((q) => q.state); if (st.prog) o.prog = r1(st.prog); }
        return o;
      },
      restore(M, s, st, o, ctx) {
        const H = HANDLERS.deliver, ph = ctx.cp.phase;
        const vid = ctx.vid.cargo || ctx.vid.car || E.pos().vid;
        const clock = () => {
          st.d0 = Math.max(50, o.d0 || 0); if (o.mid) st._mid = o.mid;
          // מטען שכבר נפגע קשה: לא חוזרים אל סף הכישלון
          st.dmg = Math.min(o.dmg || 0, 0.4 * (s.maxDamage ?? (s.fragile ? 75 : 100)));
          st.t0 = M.t - (s.time && o.left != null ? s.time - fairLeft(s.time, o.left, o.frac ?? 1, ctx.cp.tries) : 0);
        };
        if (!s.prop) {
          if (ph !== 'drop') return true; // לפני האיסוף — הכניסה הרגילה היא אותו מקום
          if (st.tow) {
            // הרכב הנגרר: רק כשהשחקן בגרר
            const p = E.pos();
            if (!p.vid || host.gate()) return 'wait';
            const v = vget(p.vid);
            if (!v || !st.towVid) return false;
            const b = 8;
            V().teleport(st.towVid, { x: v.x - Math.sin(v.heading) * b, z: v.z + Math.cos(v.heading) * b, heading: v.heading });
            st.realTow = !!V().attachTow(p.vid, st.towVid);
          }
          if (st.rd) {
            // הנוסעים כבר יושבים ברכב
            if (!vid || !vget(vid)) return false;
            const R = st.rd;
            for (const q of R.ids) q.seat = R.N.board(q.id, { vid, hurt: q.hurt, instant: true });
            for (const q of R.ids) if (!q.seat) R.N.despawn(q.id);
            R.vid = vid; R.phase = 'ride'; R.t = 0;
          }
          st.phase = 'drop';
          clock();
          if (s.blockers && H.blockers) H.blockers(M, s, st, E);
          return true;
        }
        const list = st.rp ? st.rp.list : [], was = o.items || [];
        if (ph === 'go' || !list.length) return true;
        const later = ph === 'drop' || ph === 'unload' || ph === 'place' || ph === 'install';
        const need = list.some((q, i) => was[i] === 'car' || (later && was[i] === 'carry'));
        if (need && !vget(vid)) return false;
        st.vid = vid || st.vid;
        list.forEach((q, i) => {
          const w = was[i];
          if (w === 'car' || (later && w === 'carry')) H.loadInto(st, E, q, vid);
          else if (w === 'placed') {
            const sp = H.dropSpot(M, s, st, E, st.rp.placed);
            putProp(q, sp.x, sp.z, -(sp.h || 0) - Math.PI);
            q.state = 'placed';
            { const c = REAL.cur(); if (c && !c.placed.includes(q)) c.placed.push(q); }
            st.rp.placed++;
          } else if (s.prop.from === 'hand' && q.state === 'shop') {
            // היה ביד והיד ריקה אחרי הטעינה: החפץ מחכה ליד יוסף
            const p = E.pos(), sp = spotNear(p.x + Math.sin(p.heading) * 1.2, p.z - Math.cos(p.heading) * 1.2);
            putProp(q, sp.x, sp.z, 0);
          }
        });
        if (ph === 'pick' || ph === 'load') { if (list[0] && list[0].state === 'carry') return true; H.go(M, st, E, 'pick'); return true; }
        clock();
        if (ph === 'drop') { H.go(M, st, E, 'drop'); if (s.blockers && H.blockers) H.blockers(M, s, st, E); return true; }
        if (s.prop.handTo) receiver(M, s, st);
        if (ph === 'install') st.prog = o.prog || 0;
        // נשא אותו מהרכב אל היעד — הוא עוד ביד, ולא חוזר לתא המטען
        const held = ph === 'place' && !E.pos().vid ? list.findIndex((q, i) => was[i] === 'carry' && q.state === 'car') : -1;
        if (held >= 0) {
          const q = list[held], c = REAL.cur();
          q.state = 'carry';
          if (c) { c.cargo = c.cargo.filter((x) => x !== q); c.hand = q; }
          P().setAction(REAL.carryPose(q.P || s.prop, q), { prop: q.group });
          H.go(M, st, E, 'place');
          return true;
        }
        H.go(M, st, E, list.some((q) => q.state === 'car') ? 'unload' : s.prop.install ? 'install' : 'place'); // הכול הונח ואין מה להתקין (m21.s2, הפרצה בקיר): השלב ממשיך משם. קודם 'install' בלי נתונים הפיל את כל המשימות
        return true;
      },
    },
    collect: {
      sub: (M, s, st) => { let n = 0; for (const it of st.items || []) if (it.got) n++; return n; },
      save(M, s, st) {
        const got = (st.items || []).map((it) => (it.got ? 1 : 0));
        const o = { got };
        if (s.time) { o.left = r1(s.time - (st._act || 0)); o.frac = r3(got.filter((x) => !x).length / Math.max(1, got.length)); }
        return o;
      },
      restore(M, s, st, o, ctx) {
        const vid = ctx.vid.cargo || ctx.vid.car || E.pos().vid;
        const got = o.got || [];
        if (s.prop && got.some(Boolean) && !vget(vid)) return false;
        const fake = { rp: { list: st.items } };
        st.items.forEach((it, i) => {
          if (!got[i]) return;
          if (it.prop) HANDLERS.deliver.loadInto(fake, E, it.prop, vid);
          it.got = true;
        });
        if (s.prop && vid) st.vid = vid;
        if (s.time && o.left != null) st._act = s.time - fairLeft(s.time, o.left, o.frac ?? 1, ctx.cp.tries);
        return true;
      },
    },
    race: {
      sub: (M, s, st) => (st.phase === 'run' && st.cps ? Math.floor(st.k / RACE_EVERY) : 0),
      save(M, s, st) {
        const again = st.phase === 'count' && st._used != null; // הספירה שאחרי שחזור — עדיין אותה נקודה באמצע
        if (st.phase !== 'run' && !again) return {};
        const o = { t: r1(again ? st._used : M.t - st.t0) };
        if (s.drift) { o.score = Math.round(st.score); return o; }
        o.k = st.k;
        const ps = st.k > 0 ? st.cpS[st.k - 1] : 0, p = E.pos();
        const me = clamp(progressOn(st.full, st.lens, p.x, p.z, st.pi, 30).s, ps, st.cpS[st.k] ?? st.lens[st.lens.length - 1]);
        o.gaps = st.rivals.map((r) => Math.round((r.finished != null ? st.lens[st.lens.length - 1] : r.drv.progress()) - me));
        return o;
      },
      restore(M, s, st, o, ctx) {
        if (o.t == null) return true; // לפני הזינוק
        if (!s.drift && !(o.k > 0)) { // לפני הנקודה הראשונה — קו הזינוק
          const p = E.pos();
          if (p.vid && DIST(p, st.start) > 20) { const q = atStart(st); P().teleport(q.x, q.z, q.heading); host.readPos(); }
          return true;
        }
        if (!s.drift && o.k >= st.cps.length) return 'over'; // עברו את הנקודה האחרונה וניצחו ("ניצחת!"): השלב גמור. קודם m30 התחיל את כל המירוץ הגדול מהתחלה
        if (!E.pos().vid || host.gate()) return 'wait';
        HANDLERS.race.setup(M, s, st, E); // אותה ספירה (3-2-1) ואותם יריבים; רק המקום על המסלול אחר
        if (s.drift) {
          st.score = o.score || 0;
          clockAfterCount(M, st, s.drift.timeLimit - fairLeft(s.drift.timeLimit, s.drift.timeLimit - o.t, 1 - st.score / s.drift.scoreTarget, ctx.cp.tries));
          return true;
        }
        st.k = o.k;
        const s0 = st.cpS[st.k - 1], total = st.lens[st.lens.length - 1];
        const at = (sPos, lat) => { const q = pointAlong(st.full, clamp(sPos, 0, total)); return { x: q.x + Math.cos(q.heading) * lat, z: q.z + Math.sin(q.heading) * lat, heading: q.heading }; };
        const idx = (sPos) => { let i = 1; while (i < st.lens.length - 1 && st.lens[i] < sPos) i++; return i; };
        const me = at(s0, 2.6);
        api('traffic').clearArea(me.x, me.z, 45);
        P().teleport(me.x, me.z, me.heading);
        st.pi = idx(s0);
        st.rivals.forEach((r, i) => {
          // הפער נשמר, אבל לא פער שאי אפשר לסגור
          const g = clamp((o.gaps || [])[i] ?? -10, ctx.from === 'load' ? -200 : -80, ctx.from === 'load' ? 120 : 25 - 15 * (ctx.cp.tries || 0));
          const near = Math.abs(g) < 9 ? -9 * (i + 1) : g;
          const sp = clamp(s0 + near, 0, total - 30);
          V().teleport(r.vid, at(sp, i % 2 ? 2.6 : -2.6));
          r.drv = createDriver(st.full, { speed: r.base, startS: sp });
          r.drv.state.i = idx(sp); // במסלול עם הקפות אותה נקודה חוזרת כמה פעמים — לפי המרחק ולא לפי המקום
          r.drv.state.s = sp;
          r.finished = null;
        });
        const T0 = s.timeTarget;
        clockAfterCount(M, st, T0 ? T0 - fairLeft(T0, T0 - o.t, 1 - s0 / total, ctx.cp.tries) : o.t);
        host.readPos();
        return true;
      },
    },
    chase: {
      sub: (M, s, st) => (st.mode === 'pursue' && st.go && st.drv ? 1 + Math.floor((3 * st.drv.progress()) / (st.drv.total || 1)) : 0),
      save(M, s, st) {
        if (st.mode === 'escape') return { level: api('police').wanted() || 0 };
        if (!st.go) return {};
        const o = { go: 1, s: Math.round(st.drv.progress()), hits: st.hits || 0 };
        if (!(s.target && s.target.route && s.target.route.length)) o.path = st.path.map((p) => [r1(p[0]), r1(p[1])]); // מסלול בריחה אקראי
        return o;
      },
      restore(M, s, st, o, ctx) {
        if (st.mode === 'escape') { if (s.stars && o.level) api('police').setWanted(clamp(o.level, 1, s.stars), 'mission:' + M.id); return true; }
        if (!o.go) return true;
        const at = Math.max(o.s, 70); // המטרה תמיד לפחות 60 מ' לפני השחקן
        moveTarget(st, o.path || st.path, at, 19);
        st.go = true; st.goT = 0; st.far = 0; st.close = 0; st.hits = o.hits || 0;
        behindTarget(st, at, 60, 120, ctx);
        return true;
      },
    },
    follow: {
      sub: (M, s, st) => (st.go && st.drv ? 1 + Math.floor((4 * st.drv.progress()) / (st.drv.total || 1)) : 0),
      save(M, s, st) {
        if (!st.go) return {};
        const o = { go: 1, s: Math.round(st.drv.progress()), said: st.sayAt.map((x) => (x.said ? 1 : 0)) };
        if (!(s.target && s.target.route && s.target.route.length)) o.path = st.path.map((p) => [r1(p[0]), r1(p[1])]);
        return o;
      },
      restore(M, s, st, o, ctx) {
        if (!o.go) return true;
        const max = s.maxDist || 160, back = clamp((s.minDist || 0) + 20, 20, max * 0.6), at = Math.max(o.s, back + 5);
        moveTarget(st, o.path || st.path, at, s.lesson ? 17 : 12);
        st.total = st.drv.total;
        st.go = true; st.goT = 0; st.far = 0; st.close = 0;
        st.sayAt.forEach((x, i) => { x.said = !!(o.said && o.said[i]); });
        behindTarget(st, at, back, max * 0.9, ctx);
        return true;
      },
    },
    talk: {
      // home — איפה הדמות מחכה: אחרי טעינה היא שם, ולא ליד יוסף שנסע רחוק
      save: (M, s, st) => ({ begun: s.interact && !st.waitInteract ? 1 : 0, home: st.phase === 'walk' && st.home ? { x: r1(st.home.x), z: r1(st.home.z), heading: r3(st.home.heading || 0) } : undefined }),
      restore(M, s, st, o) {
        if (o.home && st.phase === 'walk' && DIST(E.npc(st.who) || E.pos(), o.home) > 4) { E.stage(M, s, o.home); st.home = o.home; }
        if (o.begun && st.waitInteract && HANDLERS.talk.interact) HANDLERS.talk.interact(M, s, st, E);
        return o.begun || o.home ? true : 'start';
      },
    },
    wait_time: {
      save: (M, s, st) => ({ w: r1(Math.min(st.w || 0, 1e6)) }),
      restore(M, s, st, o, ctx) { if (ctx.cp.phase !== 'wait') return true; if (st.phase !== 'wait') { st.said = true; HANDLERS.wait_time.begin(M, s, st, E); } st.w = o.w || 0; return true; },
    },
    stunt: { save: (M, s, st) => ({ relax: st.relax || 0 }), restore(M, s, st, o) { st.relax = o.relax || 0; return true; } },
    install: {
      save: (M, s, st) => ({ prog: r1(st.prog || 0), arrived: st.arrived ? 1 : 0, done: st.phase === 'talk' ? 1 : 0 }),
      restore(M, s, st, o, ctx) {
        if (s.on === 'vehicle') {
          const vid = ctx.vid.cargo || ctx.vid.car;
          if (!st.go || o.arrived) { if (!vget(vid)) return false; st.vid = vid; }
          if (st.go && o.arrived) { st.arrived = true; st.req = { foot: true }; st.phase = 'walk'; }
        }
        if (o.done && s.lines && s.lines.length) {
          // ההתקנה הסתיימה ורק השיחה שאחריה נקטעה
          st.phase = 'talk'; st.req = null;
          const g = { kind: s.kind || 'scene', lines: s.lines }, fin = () => { st.talked = true; };
          if (!(g.kind === 'scene' && E.converse(M, g, fin))) E.say(M, g, fin);
          return true;
        }
        st.prog = Math.min(o.prog || 0, (st.holdSec || 4) * 0.9);
        return true;
      },
    },
    // בדיקה: "מסתכלים" זה 3 שניות ושורות — חוזרים ללחיצה על F מאותו מקום
    inspect: { save: () => ({}), restore: (M, s, st, o, ctx) => (ctx.cp.phase === 'look' ? 'start' : true) },
  };
  const NONE = { save: () => ({}), restore: (M, s) => (KNOWN.has(s.type) ? true : 'start') }; // שלב של פרק בלי save/restore — מתחיל מחדש, נקי
  const adapterOf = (s) => (s.taxi ? NONE : A[s.type] || NONE); // המונית (jobs/taxi.js) — שלבים פנימיים אחרים

  function putProp(q, x, z, ry) { q.group.position.set(x, groundY(x, z), z); q.group.rotation.set(0, ry || 0, 0); }
  // מי שמקבל את החפץ ביעד
  function receiver(M, s, st) {
    const N = npc();
    st.npcUp = true;
    if (!N || N.get(s.prop.handTo)) return !!N;
    const keep = st.spots;
    st.spots = null;
    const sp = HANDLERS.deliver.dropSpot(M, s, st, E, 0);
    st.spots = null;
    const q = spotNear(sp.x, sp.z);
    if (N.spawn(s.prop.handTo, { x: q.x, z: q.z, heading: (sp.h || 0) + Math.PI })) return true;
    st.spots = keep;
    return false;
  }
  // הספירה לאחור מאפסת את השעון — אחריה מחזירים את הזמן שכבר עבר
  function clockAfterCount(M, st, used) {
    st._used = Math.max(0, used);
    after = () => { if (host.M !== M || M.st !== st) return true; if (st.phase !== 'run') return false; st.t0 -= st._used; st._used = null; return true; };
  }
  // קצת לפני קו הזינוק, בכיוון הנסיעה
  const atStart = (st) => { const h = st.start.heading || 0; return { x: r1(st.start.x - Math.sin(h) * 8), z: r1(st.start.z + Math.cos(h) * 8), heading: h }; };
  function moveTarget(st, path, at, speed) {
    st.path = path;
    st.drv = createDriver(path, { speed, startS: at });
    const lens = runLengths(path);
    let i = 1;
    while (i < lens.length - 1 && lens[i] < at) i++;
    st.drv.state.i = i;
    if (vget(st.vid)) V().teleport(st.vid, st.drv.poseAt(at));
  }
  // השחקן מאחורי המטרה, במרחק סביר (רק אם הוא רחוק ממנה עכשיו)
  function behindTarget(st, at, back, max, ctx) {
    const v = vget(st.vid), p = host.readPos();
    if (!v || !p.vid || (DIST(p, v) <= max && ctx.from !== 'retry')) return;
    if (DIST(p, v) <= max && DIST(p, v) >= back * 0.5) return;
    const q = st.drv.poseAt(Math.max(0, at - back));
    P().teleport(q.x, q.z, q.heading);
    host.readPos();
  }

  // ---------- צילום ----------
  const OWN_NPC = /^(chase|follow|g_chase)$/;
  function vehRec(key, vid) {
    const v = vid && V().get(vid);
    if (!v) return null;
    return { key, vid, type: v.type, color: colorOf(vid, v), x: r1(v.x), z: r1(v.z), h: r3(v.heading || 0), dmg: r3(Math.min(1, Number(v.damage) || 0)), in: E.pos().vid === vid ? 1 : 0 };
  }
  function capture() {
    const M = host.M;
    if (!M) return null;
    const p = E.pos();
    if (!M.step || M.introWait) return { v: 1, id: M.id, index: Math.max(0, M.index), stepId: null, intro: 1, outro: M.outro ? 1 : 0, pose: { x: r1(p.x), z: r1(p.z), heading: r3(p.heading) }, veh: [], tries: 0 };
    const s = M.step, st = M.st, H = handlerOf(s), ad = adapterOf(s);
    const out = {
      v: 1, id: M.id, index: M.index, stepId: s.id, type: s.type, phase: st.phase || null, t: r1(M.stepT), act: r1(st._act || 0), d0: r1(d0),
      pose: { x: r1(p.x), z: r1(p.z), heading: r3(p.heading) }, foot: p.vid ? 0 : 1, veh: [], flags: {}, how: 'adapter', data: null, tries: 0,
    };
    for (const k in st) if (st[k] === true && FLAG.test(k)) out.flags[k] = 1;
    if (s.timeLimit) { const tg = host.currentTarget(); out.left = r1(s.timeLimit - M.stepT); out.frac = tg && d0 ? r3(clamp(DIST(p, tg) / d0, 0, 1)) : 1; }
    const add = (k, vid) => { const r = vehRec(k, vid); if (r) out.veh.push(r); };
    for (const role in M.vehicles) if (role[0] !== '_') add('role:' + role, M.vehicles[role]);
    // רכב שהשלב נוהג בו (המרדף ב-g2) — לא מטען: השלב בונה אותו מחדש. קודם נשארה אחרי טעינה משאית ריקה באמצע הכביש, וחסמה את הנסיעה
    if (st.vid && !OWN_NPC.test(s.type) && (vget(st.vid) || {}).driver !== 'ai') add('cargo', st.vid);
    if (p.vid) add('car', p.vid);
    if (s.on === 'missionCar') add('last', st.car || M.npcs[M.npcs.length - 1]);
    if (typeof H.save === 'function') { out.how = 'handler'; out.data = H.save(st, M, s, E) ?? null; } else out.data = ad.save(M, s, st);
    return out;
  }
  // פעם ב-0.5 שנ': השלב הפנימי התחלף (או נקודה שלישית במירוץ) → צילום חדש
  function watch(M) {
    if (M.introWait || !M.step || wait) return;
    const st = M.st, ad = adapterOf(M.step), sub = ad.sub ? ad.sub(M, M.step, st) : 0;
    const ph = st.phase || null;
    if (M === lastM && M.index === lastStep && ph === lastPhase && sub === lastSub) return;
    // הספירה שאחרי שחזור באמצע מירוץ — עדיין אותה נקודה (עם מספר הניסיונות שלה)
    if (M.step.type === 'race' && ph === 'count' && st._used != null) return;
    lastM = M; lastStep = M.index; lastPhase = ph; lastSub = sub;
    if (M.step.ckpt === false && cp && cp.id === M.id) return;
    const old = cp;
    try {
      cp = capture();
      cp.sub = sub;
      // אותה נקודה שוב (אחרי "נסה שוב") — מספר הניסיונות נשמר
      if (old && old.id === cp.id && old.index === cp.index && old.phase === cp.phase && old.sub === sub) cp.tries = old.tries;
    } catch (err) { warn('נקודת ביניים:', err && err.message); }
  }

  // ---------- שחזור ----------
  function note(M, how, why, from) { restores.push({ id: M.id, stepId: M.step ? M.step.id : null, from, how, why: why || '' }); if (restores.length > 20) restores.shift(); }
  // הרכב של הצילום: אותו רכב (אם עוד קיים), רכב זהה שחונה שם, או רכב חדש מאותו סוג וצבע
  function resolveVeh(rec, from) {
    const V0 = V(), p = E.pos();
    if (p.vid) { const c = V0.get(p.vid); if (c && c.type === rec.type && (rec.in || p.vid === rec.vid)) return p.vid; }
    let v = V0.get(rec.vid);
    if (v && (v.type !== rec.type || v.driver === 'ai')) v = null;
    let vid = v ? v.id : V0.nearest(rec.x, rec.z, 8, (q) => q.type === rec.type && q.driver === 'none');
    const boat = isBoat(rec.type), wet = deepWater(rec.x, rec.z);
    let at = { x: rec.x, z: rec.z, heading: rec.h };
    if (boat !== wet) { const q = E.place({ x: rec.x, z: rec.z, approx: true }, boat ? 'water' : 'road'); if (q) at = { x: q.x, z: q.z, heading: q.heading || rec.h }; }
    if (vid) { const q = V0.get(vid); if (DIST(q, at) > 40) V0.teleport(vid, at); } else {
      vid = V0.spawn(rec.type, at, { driver: 'none', color: rec.color ?? undefined });
      if (!vid) return null;
      if (!boat && V0.nearest(at.x, at.z, 3.5, (q) => q.id !== vid) && V0.respawnNear) V0.respawnNear(vid, at);
    }
    const d = Number((V0.get(vid) || {}).damage) || 0;
    if (d >= 0.6 || (from !== 'load' && d > 0.3)) V0.repair(vid);
    return vid;
  }
  // יוסף נכנס לרכב מיד (בלי הליכה אל הדלת)
  function seat(vid) {
    const P0 = P(), v = V().get(vid);
    if (!v) return false;
    if (P0.vehicle() !== vid) {
      const old = P0.vehicle();
      if (old) {
        P0.exit();
        if (P0.vehicle()) return false;
        const o = V().get(old);
        if (o && DIST(o, v) < 6 && o.driver !== 'ai') V().despawn(old);
      }
      P0.teleport(v.x - Math.cos(v.heading) * 1.6, v.z - Math.sin(v.heading) * 1.6, v.heading);
      if (!P0.enter(vid)) return false;
    }
    P0.teleport(v.x, v.z, v.heading);
    host.readPos();
    return P0.vehicle() === vid;
  }

  // נקרא ב-enterStep לפני H.enter: מחזירים את הרכבים של הצילום, כדי שהשלב ימצא אותם
  function before() {
    const M = host.M;
    for (const k in T) T[k] = 0;
    if (!cp || cp.id !== M.id || cp.index !== M.index) { for (const k in count) { count[k] = 0; cool[k] = 0; } heardAt = -1; }
    wait = null; after = null; lost = null; d0 = 0;
    walkers.clear();
    lastM = null;
    npc0 = M.npcs.length;
    { const c = REAL.cur(); props0 = new Set(c ? c.props : null); }
    if (want && want.from !== 'load' && want.from !== 'repair' && !M.retryPose && JOBS.has(M.def.kind)) want = null; // עבודה חדשה — תמיד מההתחלה
    if (want && (want.id !== M.id || want.index !== M.index || (want.intro && !want.outro))) want = null;
    if (!want || want.outro || safeStep === M.step.id) return;
    const w = want, p0 = E.pos();
    w.vid = {};
    if (w.from === 'retry' && !M.retryPose) w.from = 'later'; // ההצעה "נסה שוב" פגה, והשחקן חזר למשימה בעצמו
    try {
      let into = null;
      // הרכב שהשחקן יושב בו קודם, ואז השאר (רכב אחד יכול להיות גם "התפקיד" וגם "המטען")
      const by = new Map();
      for (const rec of w.veh.slice().sort((a, b) => b.in - a.in)) {
        if (rec.key === 'cargo' && !rec.in && OWN_NPC.test(M.step.type)) continue; // שמירה ישנה
        let vid = by.get(rec.vid);
        if (!vid) { vid = resolveVeh(rec, w.from); if (vid) by.set(rec.vid, vid); }
        if (!vid) continue;
        if (rec.in) into = vid;
        if (rec.key.startsWith('role:')) { M.vehicles[rec.key.slice(5)] = vid; M.touched.add(vid); }
        else if (rec.key === 'last') { if (!M.npcs.includes(vid)) M.npcs.push(vid); w.vid.last = vid; }
        else { w.vid[rec.key] = vid; if (rec.key === 'car') M.touched.add(vid); }
      }
      if (w.from === 'later') { if (p0.vid && !isBoat(vget(p0.vid).type)) w.vid.cargo = p0.vid; } // המטען — ברכב שהשחקן בא בו
      else if (into && !w.foot && E.pos().vid !== into) seat(into);
    } catch (err) { warn('שחזור רכבים:', err && err.message); }
    host.readPos();
  }
  // נקרא בסוף enterStep: מחזירים את השלב הפנימי
  function entered() {
    const M = host.M;
    if (!M || !M.step) return;
    { const tg = host.currentTarget(); d0 = tg ? DIST(E.pos(), tg) : 0; }
    const w = want;
    want = null;
    if (w && w.outro) { // השלב האחרון כבר הושלם, ונשארה רק שיחת הסיום
      host.exitStep(false);
      host.completeStep();
      note(M, 'exact', 'שיחת הסיום', w.from);
      return;
    }
    if (w && safeStep !== M.step.id && w.stepId === M.step.id) {
      // חזרה מאוחרת (לא "נסה שוב" ולא טעינה): מירוץ, מרדף ומעקב מתחילים מההתחלה — השחקן כבר במקום אחר בעיר
      const far = w.from === 'later' && (M.step.type === 'race' || M.step.type === 'chase' || M.step.type === 'follow');
      if (far) note(M, 'start', 'חזרה מאוחרת', w.from); else apply(M, w);
    }
    safeStep = null;
    if (host.M !== M) return;
    if (!wait) { watch(M); }
    seen.clear();
  }
  function apply(M, w) {
    const s = M.step, st = M.st, H = handlerOf(s), ad = adapterOf(s);
    let r = false, why = '';
    try {
      if (w.t > 6 && s.type !== 'talk') { comms.cancel(M.id); st._pendSay = false; } // את ההסבר של השלב כבר שמענו
      const ctx = { cp: w, vid: w.vid || {}, from: w.from };
      if (w.how === 'handler') r = typeof H.restore === 'function' ? H.restore(M, s, st, E, w.data, ctx) : 'start';
      else r = ad.restore(M, s, st, w.data || {}, ctx);
      if (r === 'wait') { wait = w; return; }
      if (r === 'over') { wait = null; note(M, 'exact', 'השלב כבר הושלם', w.from); host.completeStep(); return; }
      if (r === undefined) r = true;
      if (r !== false) {
        for (const k in w.flags || {}) if (st[k] === undefined) st[k] = true;
        if (s.timeLimit && w.left != null) M.stepT = Math.max(0, s.timeLimit - fairLeft(s.timeLimit, w.left, w.frac ?? 1, w.tries));
        else if (s.type === 'timer') M.stepT = w.t || 0;
        if (w.act && st._act === undefined) st._act = w.act;
      }
      why = r === false ? 'חסר רכב או נתון' : r === 'start' ? 'השלב מתחיל מחדש' : '';
    } catch (err) {
      warn('שחזור נקודת ביניים:', s.id, err && err.message);
      why = 'שגיאה: ' + (err && err.message);
      r = 'error';
    }
    wait = null;
    note(M, r === true ? 'exact' : 'start', why, w.from);
    if (r === 'error' || r === false) { safeStep = s.id; reenter(null); return; }
    E.stepChanged(M);
  }

  // המשימה נכשלה או הופסקה: "נסה שוב" ימשיך מנקודת הביניים (המנוע לוקח ממנה את המקום)
  function failed(m, reason) {
    wait = null; after = null;
    if (!cp || cp.id !== m.id || cp.index !== m.index || cp.intro || m.def.kind === 'license' || (reason === 'abort' && JOBS.has(m.def.kind))) { want = null; return; } // license: מבחן רישוי מתחיל תמיד נקי (r5c-d)
    if (reason !== 'abort') cp.tries = (cp.tries || 0) + 1;
    // מירוץ: אף פעם לא חזרה למקום שבו התקבלה המשימה (m08.s4: המוסך, 2.3 ק"מ מהזינוק) — לכל הפחות קו הזינוק
    if (cp.type === 'race' && reason !== 'abort' && m.st && m.st.start && m.st.phase !== 'gather') { if (!(cp.data && cp.data.k > 0)) cp.pose = atStart(m.st); if (m.ckpt) m.ckpt.pose = atStart(m.st); }
    if (cp.tries > MAX_TRIES && ['race', 'chase', 'follow'].includes(cp.type)) { want = null; cp = null; return; }
    want = { ...cp, from: reason === 'abort' ? 'later' : 'retry' };
    if (m.ckpt) { m.ckpt.index = cp.index; if (reason !== 'abort') m.ckpt.pose = { ...cp.pose }; }
  }
  // המנוע סגר את ההצעה "נסה שוב" — נקודת הביניים נשארת, אבל בלי להקפיץ את השחקן
  const cleanRec = (w) => { if (!w) return null; const { vid, from, ...o } = w; return o; };

  function save() {
    const M = host.M;
    let c = null, on = 0;
    try { if (M) { c = wait || (want && want.id === M.id ? want : null) || capture(); on = 1; if (cp && c && cp.index === c.index) c.tries = cp.tries || 0; } else if (want) { c = want; on = auto > 0 ? 1 : 0; } } catch (err) { warn('שמירת נקודת ביניים:', err && err.message); c = cp; }
    return c ? { v: 1, on, cp: cleanRec(c) } : { v: 1 };
  }
  // שמירה ישנה (בלי guard) — כמו קודם: G ממשיך מתחילת השלב
  function load(s) {
    cp = null; want = null; wait = null; after = null; lost = null; gone = null; say = null; line = null; auto = 0; lastM = null; safeStep = null;
    seen.clear(); walkers.clear();
    const c = s && s.v === 1 && s.cp;
    if (!c || !c.id || !c.pose || !Array.isArray(c.veh)) return;
    const def = host.defOf(c.id);
    if (!def || !def.steps) return;
    // הנתונים השתנו מאז השמירה: מחפשים את השלב לפי המזהה
    const i = c.stepId == null ? c.index : def.steps.findIndex((x) => x.id === c.stepId);
    if (i < 0 || i >= def.steps.length || (c.type && def.steps[i].type !== c.type)) { want = { ...c, index: clamp(c.index, 0, def.steps.length - 1), intro: 1, veh: [] }; } else want = { ...c, index: i };
    want.from = s.on ? 'load' : 'later';
    auto = s.on ? AUTO_RESUME : 0;
  }
  function autoResume(dt) {
    if (host.M) { auto = 0; return; } // השחקן כבר לחץ G
    if (!want) { auto = 0; return; }
    if (menuOpen()) return;
    auto -= dt;
    if (auto > 0) return;
    auto = 0;
    const C = api('core'), t0 = C.time ? C.time() : null;
    if (!host.start(want.id, { force: true, from: want.index, cut: true })) return;
    // באמצע המשימה השעה כבר כמו שהיא צריכה להיות — שעת הפתיחה של המשימה לא חוזרת
    const t1 = C.time ? C.time() : null;
    if (t0 && t1 && (t1.day !== t0.day || Math.abs(t1.tod - t0.tod) > 0.05)) C.setTime(t0.tod, t0.day);
  }

  // ================= 2. שלב תקוע =================
  function record(kind, action) {
    const M = host.M, e = { id: M ? M.id : null, stepId: M && M.step ? M.step.id : null, kind, action };
    total++;
    log.push(e);
    if (log.length > LOG_MAX) log.shift();
    host.emit('mission:repair', e);
    warn('תיקון:', e.stepId || e.id, kind, action);
  }
  const held = (kind, bad, step, lim) => { T[kind] = bad ? (T[kind] || 0) + step : 0; return T[kind] >= lim; };
  function reenter(w) {
    const M = host.M;
    if (!M || !M.step) return;
    const hand = M.step.type === 'deliver' && M.step.prop && M.step.prop.from === 'hand' && M.st.rp ? M.st.rp.list.find((q) => props0.has(q)) : null;
    host.exitStep(false);
    try { dropProps(hand); } catch (err) { warn('חפצי השלב:', err && err.message); }
    dropNpcs(M);
    want = w ? { ...w, from: 'repair' } : null;
    host.enterStep(M.index);
  }
  // "G — להתחיל את השלב מחדש": קודם מאותו מקום בשלב (כמו שמירה וטעינה), ובפעם השנייה בלי התקדמות — מתחילת השלב.
  // השחקן והרכבים שלו נשארים במקום; שליטה, מסך ומצלמה משתחררים
  function restart(how) {
    const M = host.M;
    if (!M || !M.step) return false;
    const key = M.step.id + '|' + (M.st.phase || '') + '|' + (adapterOf(M.step).sub ? adapterOf(M.step).sub(M, M.step, M.st) : 0);
    let w = null;
    if (how !== 'start' && !(again.m === M && again.key === key)) { try { w = capture(); } catch (err) { warn('אתחול שלב:', err && err.message); } }
    if (w && w.how === 'adapter' && adapterOf(M.step) === NONE && !KNOWN.has(M.step.type)) w = null; // אין מה לשחזר
    const hand = M.step.type === 'deliver' && M.step.prop && M.step.prop.from === 'hand' && M.st.rp && M.st.rp.list.some((q) => q.state === 'carry');
    again = { m: M, key: w ? key : '' };
    record('player-restart', w ? 'checkpoint' : 'start');
    reenter(w);
    const P0 = P();
    if (host.M === M && !(M.st.stgLock || M.st.posed) && !indoors()) {
      if (P0.setControlEnabled && !stage() && !host.conv()) P0.setControlEnabled(true);
      if (P0.cameraCut && !stage() && !host.conv()) P0.cameraCut(null);
    }
    const U = api('ui');
    if (U.faded && U.faded()) U.fade(false, 300);
    if (P0.setAction && P0.action && P0.action() && !hand && host.M === M && !holding(M)) P0.setAction(null, { prop: null });
    return true;
  }
  const holding = (M) => !!((M.st.rp && M.st.rp.list.some((q) => q.state === 'carry')) || M.st.posed || M.st.seq || M.st.phase === 'carry');
  // רכבים שהשלב עצמו יצר (מטרת מרדף, חוסמים, נגרר) — הכניסה מחדש יוצרת אותם שוב. המחסום של המשימה ורכב השחקן נשארים
  function dropNpcs(M) {
    const rb = M.def.roadblock, pv = E.pos().vid;
    for (const vid of M.npcs.splice(npc0)) {
      const v = vget(vid);
      if (!v) continue;
      if (vid === pv || Object.values(M.vehicles).includes(vid) || (rb && Math.hypot(v.x - rb.x, v.z - rb.z) < 40)) M.npcs.push(vid);
      else V().despawn(vid);
    }
  }
  // החפצים שהשלב יצר (מה שהיה לפניו — נשאר): אחרת הכניסה מחדש מוסיפה עוד אחד מכל דבר
  function dropProps(back) {
    const c = REAL.cur();
    if (!c) return;
    const mine = (p) => !props0.has(p);
    if (c.hand && mine(c.hand)) { c.hand = null; P().setAction(null, { prop: null }); }
    c.cargo = c.cargo.filter((p) => !mine(p) && p !== back);
    c.placed = c.placed.filter((p) => !mine(p) && p !== back);
    for (const p of [...c.held.keys()]) if (mine(p) || p === back) c.held.delete(p);
    for (const p of [...c.props]) if (mine(p)) REAL.dropProp(c, p);
    // חפץ שבא ביד משלב קודם (ההוכחות של m18) — חוזר ליד
    if (back) { back.group.removeFromParent(); back.group.visible = true; c.hand = back; P().setAction(REAL.carryPose(host.M.step.prop, back), { prop: back.group }); }
  }
  // הסולם: repair של ה-handler ← התיקון המיוחד ← כניסה מחדש מנקודת הביניים ← השלמה
  function fix(kind, own) {
    const M = host.M, s = M.step;
    if (now < (cool[kind] || 0)) return;
    const n = (count[kind] = (count[kind] || 0) + 1);
    if (n === 1) first[kind] = now;
    cool[kind] = now + (n < 2 ? 3 : 15);
    T[kind] = 0;
    const mine = !s || M.introWait || plain(s); // שלב של פרק מנהל את עצמו: לא נכנסים אליו מחדש ולא משלימים אותו
    try {
      const H = s && handlerOf(s);
      if (n <= 2 && H && typeof H.repair === 'function') { const r = H.repair(M, s, M.st, E); if (r) { record(kind, typeof r === 'string' ? r : 'handler'); return; } }
      if (n <= 2 && own) { const r = own(); if (r) { record(kind, r); return; } }
      if (!mine) return;
      if (n <= 4 && s) { record(kind, 'reenter'); reenter(n <= 3 ? cp && cp.index === M.index ? cp : null : null); return; }
    } catch (err) { warn('תיקון נכשל:', kind, err && err.message); if (n <= 4) return; }
    if (!mine || now - first[kind] < LIM.giveUp) return; // השלמה — רק כששום תיקון לא עזר במשך זמן רב
    record(kind, 'complete');
    if (host.M === M) { if (M.introWait && !M.outro) { M.introWait = false; host.enterStep(Math.max(0, M.index)); } else host.completeStep(); }
  }
  // תיקון קל שאף פעם לא מגיע להשלמה של השלב
  function soft(kind, own) { T[kind] = 0; const r = own(); if (r) record(kind, r); }

  // הרכבים שהשלב תלוי בהם: המפתח → מזהה
  function needVid(M) {
    const s = M.step, st = M.st;
    if (OWN.has(s.type) && !s.taxi) {
      if (st.rp && st.rp.list.some((q) => q.state === 'car')) return { key: 'cargo', vid: st.vid };
      if (st.towVid) return { key: 'tow', vid: st.towVid };
      if (st.car) return { key: 'last', vid: st.car };
      if (s.type === 'install' && st.vid) return { key: 'cargo', vid: st.vid };
      if (s.type === 'follow' || (s.type === 'chase' && st.mode === 'pursue')) return { key: 'target', vid: st.vid };
    }
    const role = needRole(M);
    return role ? { key: 'role:' + role, vid: M.vehicles[role] } : null;
  }
  function needRole(M) { const s = M.step, r = host.requirement(s, M.st); return (r && r.role) || s.enterVehicle || null; }
  function remember(key, vid) {
    const v = vget(vid);
    if (!v) return;
    let o = seen.get(key);
    if (!o) seen.set(key, (o = {}));
    o.vid = vid; o.type = v.type; o.color = colorOf(vid, v); o.x = v.x; o.z = v.z; o.h = v.heading; o.boat = isBoat(v.type);
  }
  // רכב חדש במקום זה שנעלם: איפה שהיה, ואם יוסף עומד שם או שהמקום רחוק / רטוב — על הכביש לידו
  function remake(key) {
    const o = seen.get(key), p = E.pos(), V0 = V();
    if (!o || !o.type) return null;
    let at = { x: o.x, z: o.z, heading: o.h };
    const d = DIST(o, p);
    if (!o.boat && (d < 5 || d > 400 || deepWater(o.x, o.z) || depthIn(o.x, o.z) > 0)) {
      const c = E.place({ x: p.x, z: p.z, approx: true }, 'road'), q = c && E.shoulder(c, 0.5);
      if (q) at = { x: q.x + Math.sin(q.heading) * 7, z: q.z - Math.cos(q.heading) * 7, heading: q.heading };
    } else if (o.boat && !E.isWater(o.x, o.z)) { const q = E.place({ x: o.x, z: o.z, approx: true }, 'water'); if (q) at = q; }
    let vid = V0.spawn(o.type, at, { driver: 'none', color: o.color ?? undefined });
    if (!vid) { // עומס של רכבים — מפנים תנועה סביב ומנסים שוב
      const TR = api('traffic');
      if (TR && TR.clearArea) TR.clearArea(at.x, at.z, 160);
      vid = V0.spawn(o.type, at, { driver: 'none', color: o.color ?? undefined });
    }
    if (vid && !o.boat && V0.nearest(at.x, at.z, 3.2, (q) => q.id !== vid) && V0.respawnNear) V0.respawnNear(vid, at);
    if (vid) remember(key, vid);
    return vid || null;
  }
  function replaceVehicle(M, key) {
    const st = M.st, s = M.step;
    if (key.startsWith('role:')) {
      const role = key.slice(5);
      delete M.vehicles[role];
      const vid = remake(key) || E.ensureRole(M, role, null);
      if (!vid) return null;
      M.vehicles[role] = vid;
      if (st.vid && !vget(st.vid)) st.vid = vid;
      E.stepChanged(M);
      return 'respawn-vehicle';
    }
    if (key === 'target') return null; // chase / follow יוצרים את המטרה מחדש בעצמם
    const vid = remake(key);
    if (!vid) return null;
    if (key === 'last') { M.npcs.push(vid); reenter(null); return 'respawn-vehicle'; } // הבדיקה על המושב — מתחילה מחדש על הרכב החדש
    if (key === 'tow') {
      st.towVid = vid;
      M.npcs.push(vid);
      const p = E.pos(), v = vget(p.vid);
      if (st.phase === 'drop' && v) { V().teleport(vid, { x: v.x - Math.sin(v.heading) * 8, z: v.z + Math.cos(v.heading) * 8, heading: v.heading }); st.realTow = !!V().attachTow(p.vid, vid); }
      return 'respawn-vehicle';
    }
    // המטען היה ברכב: רכב חדש, והחפצים חוזרים אליו
    const old = st.vid;
    st.vid = vid;
    M.touched.add(vid);
    for (const r in M.vehicles) if (M.vehicles[r] === old) M.vehicles[r] = vid;
    if (st.rp) for (const q of st.rp.list) if (q.state === 'car') HANDLERS.deliver.loadInto(st, E, q, vid);
    if (st.req && st.req.vid !== undefined) st.req = { ...st.req, vid };
    E.stepChanged(M);
    return 'respawn-vehicle';
  }
  function checkVehicles(M, step) {
    const n = needVid(M);
    if (!n) { T.vehBad = 0; return; }
    if (n.vid && vget(n.vid)) {
      remember(n.key, n.vid);
      const p = E.pos();
      // שלב של פרק מציב את הרכבים שלו בכוונה — שם בודקים רק שהרכב קיים
      if (p.vid === n.vid || _v.driver === 'player' || !plain(M.step)) { T.vehBad = 0; return; }
      if (n.key === 'target' && M.st.go) { T.vehBad = 0; return; } // נוסע לבד — הנהג שלו מטפל
      // מחכה לשחקן: במים, מתחת לקרקע, בתוך בניין או הרוס
      const x = _v.x, z = _v.z, y = _v.y, dmg = Number(_v.damage) || 0, boat = isBoat(_v.type), towed = _v.towedBy;
      let why = null;
      if (Number.isFinite(y) && y < Math.min(0, groundY(x, z)) - 3) why = 'under';
      else if (!boat && deepWater(x, z) && !(Number.isFinite(y) && y > 0.6)) why = 'wet';
      else if (boat && !E.isWater(x, z)) why = 'dry';
      else if (!boat && !M.touched.has(n.vid) && depthIn(x, z) > 0.8) why = 'inside';
      else if (dmg >= 0.999 && n.key === 'cargo') why = 'dead';
      if (towed) why = null;
      if (held('vehBad', !!why, step, LIM.wet)) {
        const vid = n.vid;
        fix('vehicle-' + why, () => {
          if (boat) { const q = E.place({ x, z, approx: true }, 'water'); if (!q) return null; V().teleport(vid, q); return 'move-vehicle'; }
          if (n.key === 'target' && M.st.drv) { V().teleport(vid, M.st.drv.poseAt(M.st.drv.progress() + 12)); return 'move-vehicle'; }
          return V().respawnNear && V().respawnNear(vid) ? 'move-vehicle' : null;
        });
      }
      return;
    }
    T.vehBad = 0;
    if (n.key === 'target') return;
    // נעלם: היה ואיננו — מיד; שער שדורש רכב ואין — אחרי כמה שניות
    if (seen.has(n.key)) { fix('vehicle-missing', () => replaceVehicle(M, n.key)); return; }
    const g = host.gate();
    if (held('gateVehicle', !!g && g.need !== 'foot' && g.need !== 'ashore' && !g.vid, step, LIM.gateVehicle)) fix('vehicle-missing', () => replaceVehicle(M, n.key));
  }

  // ---------- שיחות וקולות ----------
  const convLines = (M, id) => {
    const lists = [M.step && M.step.lines, M.def.intro && M.def.intro.lines, M.def.outro && M.def.outro.lines];
    for (const l of lists) { const i = (l || []).findIndex((x) => x && x.id === id); if (i >= 0) return l.slice(i); }
    return null;
  };
  // הדמות נמחקה באמצע השיחה: חוזרת, והשיחה ממשיכה מהשורה שנקטעה
  function checkLost() {
    const c = lost, M = host.M, N = npc();
    lost = null;
    if (!M || c.conv.m !== M || host.conv() !== c.conv || !N || N.get(c.id)) return;
    const rest = c.lineId ? convLines(M, c.lineId) : null;
    if (!rest || !rest.length) return;
    host.conv(null);
    const g = { kind: 'scene', lines: rest };
    if (host.converse(M, g, c.conv.onDone)) { record('npc-missing', 'respawn-npc'); return; }
    E.say(M, g, c.conv.onDone);
    record('npc-missing', 'voice-only');
  }
  const stage = () => !!(host.scenes && host.scenes.active()); // סצנה מבוימת
  const alive = (id) => { try { const A0 = api('audio'); return typeof A0.voiceAlive === 'function' && A0.voiceAlive(id) === true; } catch { return false; } };
  const speaking = () => { try { return !!api('audio').speaking(); } catch { return false; } };
  function checkTalk(M, step) {
    const conv = host.conv();
    // קול שהתחיל ולא הודיע שנגמר
    if (say) {
      say.t += step;
      if (say.t > say.dur + LIM.voiceEnd && !alive(say.id)) {
        const v = say;
        say = null;
        if (conv || stage() || comms.busy(M.id)) {
          soft('voice', () => { try { api('audio').stopVoice(v.id); } catch { /* */ } host.emit('audio:voice-end', { id: v.id, who: v.who || null }); return 'voice-end'; });
          return;
        }
      }
    }
    if (stage() || (conv && !(conv.handle && conv.handle.done))) {
      if (line) {
        line.t += step;
        line.silent = line.voice && !line.started && !speaking() ? line.silent + step : 0;
        // הקול של השורה לא התחיל, ואף אחד לא מדבר
        if (line.silent >= LIM.voice) { const v = line.voice; line.silent = 0; line.started = true; soft('voice', () => { host.emit('audio:voice-end', { id: v, who: null }); return 'skip-line'; }); return; }
        if (line.t >= LIM.conv) { line.t = 0; soft('conversation', () => { if (stage()) { host.scenes.skipAll(); return 'end-conversation'; } const N = npc(); if (N) N.converse(null); return 'end-conversation'; }); return; }
      }
      if (!conv) { T.orphan = 0; return; }
      const N = npc();
      // המנוע מחכה לשיחה שהבמאי כבר לא מנהל
      if (held('orphan', !!(N && N.conversing && !N.conversing()), step, 2)) soft('conversation', () => { host.conv(null); if (conv.onDone) conv.onDone(); return 'end-conversation'; });
      return;
    }
    T.orphan = 0;
    // שורה בתור שלא מתקדמת
    const cur = comms.current ? comms.current() : null;
    const voiced = !!cur && cur.kind !== 'msg' && cur.kind !== 'ticker';
    const same = !!cur && curLine === cur.id;
    curLine = cur ? cur.id : null;
    if (held('voice', voiced && same && !(say && say.lineId === cur.id) && !speaking(), step, LIM.line)) { soft('voice', () => (comms.skip() ? 'skip-line' : null)); return; }
    const key = cur || comms.pending() ? (cur ? cur.id : '') + '|' + comms.pending() : '';
    const stay = !!cur && key === qKey; // שורות נסיעה מחכות לרגע שלהן — זה לא תור תקוע
    qKey = key;
    if (held('queue', stay, step, LIM.queue)) soft('queue', () => (comms.skip() ? 'skip-line' : null));
  }
  // הפתיח נגמר והשלב הראשון לא התחיל · שלב שיחה שאף אחד לא מדבר בו
  function checkIntroTalk(M, step) {
    const idle = !host.conv() && !stage() && !comms.busy(M.id);
    if (held('intro', !!M.introWait && idle && !M.afterQueue, step, LIM.intro)) {
      fix('intro', () => { M.introWait = false; if (M.outro) { host.completeStep(); return 'finish'; } host.enterStep(Math.max(0, M.index)); return 'enter-step'; });
      return true;
    }
    if (M.introWait) return true;
    const s = M.step, st = M.st;
    if (s.type === 'talk' && held('talk', idle && !!st.playing && !st.finished && !st.pending && !(st.cineT > 0) && !st.waitInteract, step, LIM.talk)) {
      // כבר שמענו את השיחה — סוף; לא — מתחילה שוב
      const heard = say === null && heardAt === M.index;
      fix('conversation', () => { if (!heard) return null; st.finished = true; return 'end-conversation'; });
      return true;
    }
    if (s.type === 'install' && st.phase === 'talk' && held('talk', idle && !st.talked, step, LIM.talk)) { fix('conversation', () => { st.talked = true; return 'end-conversation'; }); return true; }
    if (s.type === 'inspect' && st.phase === 'look' && held('talk', idle && st.talked && !st.finished, step, LIM.talk)) { fix('conversation', () => { st.finished = true; return 'end-conversation'; }); return true; }
    return false;
  }

  // ---------- שליטה, מסך, מטרה ----------
  const INDOOR = ['inside', 'rooms', 'mall', 'terminal', 'skytower']; // בתוך מבנה השליטה של ההולך בפנים (כמו ב-rescue.js)
  function indoors() {
    const P0 = P();
    if (P0.puppetOn && P0.puppetOn()) return true;
    return building();
  }
  // בתוך מבנה ממש (לא סרטון שמזיז בובה של יוסף)
  function building() {
    for (const k of INDOOR) { try { const I = api('city')[k](); if (I && ((I.inside && I.inside()) || (I.state && I.state() !== 'out'))) return true; } catch { /* */ } }
    try { const G = api('growth').interior(); if (G && G.inside && G.inside()) return true; } catch { /* */ }
    try { const H = api('home'); if (H && H.inside && H.inside()) return true; } catch { /* */ }
    return false;
  }
  function lockedOnPurpose(M) {
    if (M && M.step && !plain(M.step)) return true; // שלב של פרק — יש לו נעילות משלו, והתקרה הכללית ב-rescue.js
    if (host.conv() || stage()) return true;
    const N = npc();
    if (N && N.conversing && N.conversing()) return true;
    if (M && M.step && !M.introWait) {
      const st = M.st, s = M.step;
      if (st.posed || st.holding) return true;
      if (s.type === 'inspect' && st.phase === 'look') return true;
      if (s.type === 'race' && st.phase === 'count') return true;
      if (s.type === 'wait_time' && s.minigame) return true;
      if (st.locked || st.seq) return true; // handler שנועל בכוונה מסמן st.locked; seq — פעולה של kit.js באמצע
    }
    const U = api('ui');
    if (menuOpen() || (U.cinematic && U.cinematic())) return true;
    try { const H = api('home'); if (H && H.inside && H.inside()) return true; } catch { /* */ }
    if (indoors()) return true;
    try { const C = api('city').cablecar && api('city').cablecar(); if (C && C.riding && C.riding()) return true; } catch { /* */ }
    try { const K = api('city').funpark && api('city').funpark(); if (K && K.riding()) return true; } catch { /* */ }
    try { const Po = api('police'); if (Po.busted && Po.busted()) return true; } catch { /* */ }
    const P0 = P();
    if (P0.puppetOn && P0.puppetOn()) return true;
    return !!(P0.cameraMode && P0.cameraMode() === 'cut' && (T.cut || 0) < LIM.cut); // קטע מצולם
  }
  function checkScreen(M, step) {
    const U = api('ui'), P0 = P();
    if (held('fade', !(M.step && !plain(M.step)) && !!(U.faded && U.faded()) && !(U.cinematic && U.cinematic()), step, LIM.fade)) soft('fade', () => { U.fade(false, 400); return 'fade-in'; });
    const off = !!P0.controlEnabled && !P0.controlEnabled();
    T.cut = off && P0.cameraMode && P0.cameraMode() === 'cut' ? (T.cut || 0) + step : 0;
    if (held('control', off && !lockedOnPurpose(M), step, LIM.control)) soft('control', () => { P0.setControlEnabled(true); if (P0.cameraMode && P0.cameraMode() === 'cut') P0.cameraCut(null); return 'unlock'; });
  }
  function checkTarget(M, step) {
    const s = M.step, st = M.st;
    if (NO_TARGET.has(s.type) || !plain(s) || (s.type === 'chase' && st.mode === 'escape') || host.conv() || stage() || comms.busy(M.id)) { T.target = 0; T.blocked = 0; return; }
    const g = host.gate();
    if (g) { T.target = 0; T.blocked = 0; return; }
    const tg = host.currentTarget();
    const ok = !!tg && Number.isFinite(tg.x) && Number.isFinite(tg.z);
    const H = handlerOf(s);
    // בלי מטרה זה בסדר כשעומדים ליד הדבר ומחכים ל-F, או כשמשהו קורה עכשיו
    const legit = !ok && (st.holding || (P().controlEnabled && !P().controlEnabled()) || st.phase === 'look' || st.phase === 'count' || st.phase === 'talk' || st.alighting || s.interact || (H.objective && /^[A-Zא-ת] — |^[A-Z] /.test(H.objective(M, s, st, E) || '')));
    if (held('target', !ok && !legit, step, LIM.target)) { fix('no-target', null); return; }
    // חפץ או נקודת עבודה בתוך קיר / במים — אי אפשר להגיע אליהם ברגל
    const small = ok && tg.radius <= 2.5 && !Number.isFinite(s.at && s.at.y) && (st.phase === 'pick' || st.phase === 'place' || st.phase === 'walk' || st.phase === 'install');
    if (held('blocked', small && (depthIn(tg.x, tg.z) > tg.radius + 1 || deepWater(tg.x, tg.z)), step, LIM.blocked)) fix('target-blocked', () => moveWork(M, tg));
  }
  function moveWork(M, tg) {
    const st = M.st, q = spotNear(tg.x, tg.z);
    if (DIST(q, tg) < 0.3) return null;
    const dx = q.x - tg.x, dz = q.z - tg.z;
    const shift = (g) => { g.position.x += dx; g.position.z += dz; g.position.y = groundY(g.position.x, g.position.z); };
    if (st.phase === 'pick' && st.rp) { for (const it of st.rp.list) if (it.state === 'shop') shift(it.group); return 'move-target'; }
    if (st.phase === 'pick' && st.next && st.next.prop) { shift(st.next.prop.group); return 'move-target'; }
    if ((st.phase === 'place' || st.phase === 'install') && st.rp && st.spots) { for (const sp of st.spots) if (sp) { sp.x += dx; sp.z += dz; } return 'move-target'; }
    if (st.phase === 'walk' && st.spot) { st.spot.x += dx; st.spot.z += dz; if (st.prop) shift(st.prop.group); return 'move-target'; }
    if (st.phase === 'walk' && st.prop && !st.car) { shift((st.table || st.prop).group); return 'move-target'; }
    return null;
  }

  // ================= 3. דמויות =================
  function checkNpcs(M, step) {
    const N = npc();
    if (!N) return;
    if (stage()) { // הבמאי מזיז את הדמויות שלו בעצמו, וממשיך בלי מי שנעלמה — רק רושמים
      const S = host.scenes.state();
      if (S && M && M.step && S.id + S.owner !== goneIn && S.cast.some((a) => a.gone && a.x !== undefined && !N.get(a.id) && walkers.has(a.id))) { goneIn = S.id + S.owner; record('npc-missing', 'scene-continues'); }
      for (const a of (S && S.cast) || []) if (a.exists && !walkers.has(a.id)) walkers.set(a.id, { x: a.x, z: a.z, t: 0, bad: 0, low: false, set: false });
      return;
    }
    // בין המשימות, ובשלב של פרק (או עם תוספת / במה) — מי שהעמיד את הדמויות מנהל אותן
    if (!M || !M.step || !plain(M.step)) { walkers.clear(); return; }
    // דמות שהשלב צריך ואיננה
    if (!M.introWait) {
      const st = M.st, s = M.step;
      if (s.companion && st.comp === s.companion && !N.get(st.comp)) { fix('npc-missing', null); return; }
      if (s.type === 'install' && st.helpUp && st.helpers && st.helpers.some((id) => !N.get(id))) { st.helpUp = false; st.helperLook = false; record('npc-missing', 'respawn-npc'); }
      if (s.type === 'deliver' && st.npcUp && s.prop && s.prop.handTo && (st.phase === 'unload' || st.phase === 'place') && !N.get(s.prop.handTo) && !count.receiver && !stage()) { count.receiver = 1; st.spotBase = null; if (receiver(M, s, st)) record('npc-missing', 'respawn-npc'); }
      if (s.type === 'deliver' && st.rd && st.rd.ids && (st.rd.phase === 'wait' || st.rd.phase === 'board') && st.phase === 'pickup' && st.rd.ids.some((q) => !st.rd.N.get(q.id))) { fix('npc-missing', null); return; }
    }
    goneIn = '';
    const conv = host.conv(), talkId = conv && conv.handle ? conv.handle.id : null;
    const comp = M.step.companion || null;
    const p = E.pos();
    for (const id of N.list()) {
      const g = N.get(id);
      if (!g || g.rider || g.ride || g.state === 'sit' || id === comp) { walkers.delete(id); continue; }
      let w = walkers.get(id);
      const gy = groundY(g.x, g.z);
      // בתוך חדר (הגובה נקבע במפורש, או שהשחקן באותו בניין) — זה המקום שלה
      const room = g.y > gy + 0.5 || (Math.hypot(p.x - g.x, p.z - g.z) < 25 && depthIn(p.x, p.z) > 0.5);
      const under = g.y < gy - 1.5 || g.y < -30, inside = !room && depthIn(g.x, g.z) > 0.5, wet = !room && deepWater(g.x, g.z) && g.y < 0.3;
      const wall = inside || wet;
      // הועמדה שם מלכתחילה (יוני בתוך המוסך, גדעון במשרד) — זה המקום שלה; תקלה היא רק מי שהייתה בחוץ ונכנסה לקיר
      if (!w) walkers.set(id, (w = { x: g.x, z: g.z, t: 0, bad: 0, low: under, set: wall }));
      if (!under) w.low = false;
      if (!wall) w.set = false;
      w.bad = (under && !w.low) || (wall && !w.set) ? w.bad + step : 0;
      if (g.state === 'walk' && Math.hypot(g.x - w.x, g.z - w.z) < 0.3) w.t += step;
      else { w.t = 0; w.x = g.x; w.z = g.z; }
      const stuck = w.t >= LIM.npcWalk;
      if (!stuck && w.bad < LIM.npcBad) continue;
      if (onCamera(g.x, g.y + 1.4, g.z)) continue; // רואים אותה עכשיו — מחכים
      let at;
      if (id === talkId) {
        const f = Math.hypot(p.x - g.x, p.z - g.z), a = p.heading || 0;
        at = f > 0.5 && f < 30 ? spotNear(p.x + ((g.x - p.x) / f) * 1.7, p.z + ((g.z - p.z) / f) * 1.7) : spotNear(p.x + Math.sin(a) * 1.7, p.z - Math.cos(a) * 1.7);
      } else at = spotNear(g.x, g.z, stuck ? 1 : 0);
      if (onCamera(at.x, groundY(at.x, at.z) + 1.4, at.z) && id !== talkId) { at = spotNear(g.x, g.z, 6); }
      walkers.delete(id);
      if (N.spawn(id, { x: at.x, z: at.z, heading: id === talkId ? faceH(p.x - at.x, p.z - at.z) : g.heading })) record(under ? 'npc-under' : inside ? 'npc-inside' : wet ? 'npc-water' : 'npc-stuck', 'move-npc');
    }
    if (walkers.size > 24) walkers.clear();
  }

  // ================= הצעד =================
  function check(step) {
    const M = host.M;
    now += step;
    if (wait && M && M.step && !M.introWait) apply(M, wait); // מחכה שהשחקן ייכנס לרכב
    const mode = api('core').mode ? api('core').mode() : 'play';
    if (mode && mode !== 'play') return;
    checkNpcs(M, step);
    if (!M || host.M !== M) return;
    checkScreen(M, step);
    checkTalk(M, step);
    if (host.M !== M) return;
    if (checkIntroTalk(M, step) || host.M !== M) return;
    const i = M.index, st = M.st;
    checkVehicles(M, step);
    if (host.M !== M || M.index !== i || M.st !== st) return;
    if (!wait) checkTarget(M, step);
    if (host.M !== M || M.index !== i || M.st !== st) return;
    watch(M);
  }
  function tick(dt) {
    if (auto > 0) autoResume(dt);
    try {
      if (after && after()) after = null;
      if (lost) checkLost();
      acc += dt;
      if (gone && host.M && host.M.step) { gone = null; acc = Math.max(acc, CHECK); }
      if (acc < CHECK) return;
      const step = Math.min(acc, 1);
      acc = 0;
      check(step);
    } catch (err) { acc = 0; if (!T.warned) { T.warned = 1; warn('שומר המשימות:', err && err.message); } }
  }

  // ---------- אירועים ----------
  host.on('audio:voice-start', (e) => {
    if (!e || e.channel === 'radio') return;
    say = { id: e.id, who: e.who, lineId: e.lineId || null, dur: Number(e.duration) || 4, t: 0 };
    if (line && line.voice === e.id) line.started = true;
    const M = host.M;
    if (M && M.step && e.lineId && (M.step.lines || []).some((l) => l && l.id === e.lineId)) heardAt = M.index;
  });
  host.on('audio:voice-end', (e) => { if (say && e && e.id === say.id) say = null; });
  host.on('npc:line', (e) => { line = { id: e.id, lineId: e.lineId, voice: e.voice || null, started: !!(say && say.id === e.voice), t: 0, silent: 0 }; });
  host.on('npc:converse-end', (e) => {
    const c = host.conv(), l = line;
    line = null;
    if (e && e.cancelled && c && c.handle && c.handle.id === e.id && c.m && c.m === host.M) lost = { conv: c, id: e.id, lineId: l ? l.lineId : null };
  });
  // פעולה של kit.js שתיקנה את עצמה — נרשמת באותה רשימה
  host.on('mission:repair', (e) => { if (e && e.why && !e.kind) { total++; log.push({ id: e.id, stepId: e.step || null, kind: 'kit-' + e.why, action: 'handler' }); if (log.length > LOG_MAX) log.shift(); } });
  host.on('vehicle:despawned', (e) => { for (const o of seen.values()) if (e && o.vid === e.vid) gone = e.vid; });

  return {
    before, entered, failed, tick, save, load, restart, indoors, building,
    waking: () => auto > 0, // אחרי טעינה, רגע לפני שהמשימה ממשיכה לבד: משימה אחרת לא מתחילה במקומה (flow.js)
    // ממשיכים שלב שכבר התחיל — הפתיח של המשימה לא מתנגן שוב
    resuming: (id) => !!(want && want.id === id && (!want.intro || want.outro)),
    repairs: () => log.slice(),
    snapshot: () => ({ total, repairs: log.slice(), restores: restores.slice(), cp: cp ? { stepId: cp.stepId, phase: cp.phase, sub: lastSub, tries: cp.tries } : null, want: want ? want.stepId : null, waiting: !!wait }),
  };
}
