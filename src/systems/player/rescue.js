// "לא נתקעים אף פעם" (r9-wasted): פינוי לבית החולים והחזרת רכב תקוע לכביש. חלק ממערכת השחקן (player/index.js קורא
// ל-update בכל צעד), בלי הקצאות בצעד רגיל: בדיקה אחת כל רבע שנייה, עם אובייקטים קבועים.
//
// הגורם לתקיעה (משוב הבעלים "כשהרכב נכנס לים — המשחק נתקע"): רכב שנכנס למים עמוקים מקבל waterKill (vehicles/physics —
// בלי גז ובלי רוורס) ונשאר צף במקום לנצח; ויוסף שיוצא ממנו עומד בתוך המים, ו-foot.js חוסם כל צעד שנכנס למים עמוקים —
// כלומר כל הכיוונים. אין שום דרך החוצה חוץ מטעינת שמירה. בתוך משימה — רק רכב *של המשימה* נכשל ('wrecked'); הרכב של
// השחקן עצמו או יוסף ברגל במים — לא (CH2-B01).
//
// מה קורה עכשיו:
// · רכב במים עמוקים (נעצר, ‎<5 קמ"ש) או יוסף במים יותר מ-3 שנ' → המסך מתכהה → "פונית לבית החולים · ₪ X" (חשבון דרך
//   economy, ‏~5% מהכסף, 80–600, לא יותר ממה שיש) → יוסף ברגל בכניסה לבית החולים (ה-POI ‏hospital), השעה +2,
//   המשטרה מוותרת, השליטה חוזרת.
//   הרכב (החלטה): נגרר לכביש מול בית החולים ומתוקן (vehicles.respawnNear) — יוצאים מהדלת ונוסעים מיד, בלי לחפש אותו במוסך.
// · בתוך משימה: כישלון רגיל עם "נסה שוב" (missions.fail — 'wrecked' לרכב, 'fail' ברגל) אחרי 6.5 / 3 שנ'. אם השחקן
//   בוחר "לא עכשיו" (או שההצעה פגה) והוא עדיין במים — פינוי לבית החולים.
// · רכב תקוע > 5 שנ' (נוסעים בגז/רוורס ולא זזים, נטוי מאוד, או מושבת) → הנחיה על המסך "R — להחזיר את הרכב לכביש".
//   R (מקש הרדיו — נבלע כשההנחיה מוצגת) → הרכב מתוקן ומוצב על הכביש הקרוב (רכב מושבת — בתשלום גרירה).
// אירועים: 'player:rescued' {reason, bill, x, z, vid} · 'player:recovered' {vid, kind, fee}.
//
// ---------- השומר הכללי (גרסה 2, r2-unstuck: "תמיד יש דרך החוצה") ----------
// כל מצב תקוע מתגלה לבד אחרי כמה שניות, ומחזיר לנקודה בטוחה על הכביש הקרוב (world.nearestRoad), עם הודעה קצרה:
// · מתחת לקרקע/לכביש (שחקן או רכב, ‎>1.5 מ' מתחת לשטח, או מתחת ל-30-) — שנייה אחת.
// · רכב הפוך (על הצד או על הגג — upY) — 4 שנ' (ההנחיה "R" כבר אחרי 2). רכב שנתקע בתוך בניין (גז בלי תזוזה) — 3 שנ'.
//   רכב תקוע רגיל (גז/רוורס בלי תזוזה) — ההנחיה אחרי 5 שנ' כמו קודם, והחזרה לבד אחרי 12.
// · יוסף ברגל במים — 3 שנ' → לכביש הקרוב, בחינם (כמו במשחק הקודם, 074d_water_walk: "היית במים — עברת ליבשה הקרובה").
// · רכב במים (בלי תנאי מהירות; עם היסטרזיס) — 3 שנ' → המסך מתכהה → הרכב עם יוסף על הכביש הקרוב בחוף, מתוקן, והודעה.
//   בתוך משימה — אחרי 3.5 שנ': כישלון עם "נסה שוב", והרכב חוזר מיד לחוף. בית החולים — רק כשאין כביש ביבשה ב-600 מ'.
// · שליטה נעולה בלי סיבה (אין שיחה, לא בבית, לא בסרט, לא בספירה/התקנה של משימה) — 6 שנ'; ואחרי שמשימה הושלמה או נכשלה
//   — 2.5 שנ'. תקרה מוחלטת לכל נעילה — 90 שנ' (במשחק הקודם: 60 לסצנה, 074zu_cutscenes S.max).
// · מסך שחור (ui.fade) שלא נפתח — 5 שנ'.
// · מצב סצנה שנשאר פתוח: השליטה אצל השחקן, אף אחד לא מדבר ואין מצלמה של סצנה — 4 שנ' (m29: בלי הוראות, מפה ויעד).
// · ידני: להחזיק R שנייה וחצי ("תקוע? החזק R") — לחיצה קצרה על R עדיין מחליפה תחנה (audio מחליף בשחרור).
// · נקודה בטוחה אחרונה (כמו E.last במשחק הקודם, 074zu_locks_phys): נשמרת כל שנייה כשהכול תקין — גיבוי כשאין כביש קרוב.
// אירוע: 'player:unstuck' {reason, x, z, vid}.
import { PORT } from '../../shared/portstate.js';
import './rescue.css';
import { headingOf } from '../../core/util.js';
// פני המים בנקודה: הים, או אגם הצפון (r8-north)
const lvl = (W, x, z) => (W.waterLevel ? W.waterLevel(x, z) : 0) || 0;

const CHECK = 0.25; // שניות בין בדיקות
const WET_FREE = 3, WET_MISSION_CAR = 3.5, DRY_RESET = 1.2;
const STUCK_T = 5;
const RETRY_WAIT = 21; // ההצעה "נסה שוב" של missions פגה אחרי 20 שנ'
const T_OUT = 0.8, T_HOLD = 3.4, T_IN = 4.2; // רצף הפינוי (שניות סימולציה)
// השומר הכללי
const UNDER_T = 1, UNDER_D = 1.5, FLOOR_Y = -30;
const TILT_HINT = 2, TILT_AUTO = 4, STUCK_AUTO = 12, BUILD_AUTO = 3;
const LOCK_T = 6, LOCK_AFTER_MISSION = 2.5, LOCK_MAX = 90;
const FADE_T = 5;
const CINE_T = 4; // מצב סצנה (פסים, בלי מפה, יעד והוראות) כשאין סצנה והשחקן חופשי
const CLIMB_T = 0.75; // כמה זמן הולכים אל קיר הרציף מתוך המים עד שעולים
const HOLD_SHOW = 0.35, HOLD_T = 1.5, COOLDOWN = 2;
const SAFE_EVERY = 1;
const MSG = {
  underground: 'נפלת מתחת לקרקע — חזרת לכביש הקרוב',
  'car-underground': 'הרכב נפל מתחת לכביש — הוחזר לכביש הקרוב',
  tilt: 'הרכב התהפך — הוחזר לכביש',
  building: 'הרכב נתקע בין הבניינים — הוחזר לכביש',
  stuck: 'הרכב היה תקוע — הוחזר לכביש',
  'foot-building': 'נתקעת — חזרת לכביש הקרוב',
  'foot-water': 'היית במים — עברת לכביש הקרוב',
  'car-water': 'הרכב נכנס למים — הוחזר לכביש על החוף',
  control: 'השליטה חזרה אליך',
  fade: '',
  cine: '',
  manual: 'חולצת — חזרת לכביש הקרוב',
  'manual-car': 'הרכב חזר לכביש',
};
const MSG_BOAT = 'הסירה חזרה למים העמוקים'; // סירה שעלתה על החוף / התהפכה / הושבתה — respawnNear מציב אותה במים
const nf = new Intl.NumberFormat('he-IL');

export function createRescue({ exitNow }) {
  let ctx = null;
  let acc = 0, wetT = 0, stuckT = 0, retryWait = 0;
  let seq = null; // {reason, t, phase, bill, car}
  let hint = null; // סוג ההנחיה המוצגת: 'stuck' | 'tilt' | 'dead' | null
  let count = 0, last = null, recovered = 0, warned = false;
  let spot = null; // הכניסה לבית החולים (מחושב פעם אחת)
  let veil = null, title = null, sub = null, hintEl = null;
  const _v = {}, _t = {}, _p = {};
  // השומר הכללי
  let underT = 0, buildT = 0, lockT = 0, lockAll = 0, fadeT = 0, cineT = 0, holdT = 0, holdShown = false, cool = 0, safeAcc = 0;
  let lockSoon = 0; // אחרי שמשימה הושלמה/נכשלה — בודקים את השליטה מהר
  let lastSafe = null, unstuck = 0, lastUnstuck = null;
  let dryT = 0, climbT = 0, pend = null; // pend: רכב שיוצא מהמים (אחרי שהמסך התכהה)
  const A = (id) => ctx.api(id);
  const riding = () => { const C = A('city'), P = C && C.funpark && C.funpark(); return !!(P && P.riding()); }; // על מתקן בפארק הטיילת: הרכבת עוברת מעל הים, והוא לא במים

  function dom() {
    const host = (ctx.el && ctx.el.hud) || (typeof document !== 'undefined' ? document.body : null);
    if (!host || veil) return;
    veil = document.createElement('div');
    veil.className = 'tcr-veil';
    const card = document.createElement('div');
    card.className = 'tcr-card';
    title = document.createElement('div'); title.className = 'tcr-t';
    sub = document.createElement('div'); sub.className = 'tcr-s';
    card.append(title, sub);
    veil.append(card);
    hintEl = document.createElement('div');
    hintEl.className = 'tcr-hint';
    host.append(veil, hintEl);
  }

  // ---------- הכניסה לבית החולים ----------
  function hospitalSpot() {
    if (spot) return spot;
    const W = A('world'), C = A('city');
    const poi = (W.poi && W.poi('hospital')) || { x: 2500, z: 2300, heading: 0 };
    const road = (C.nearestRoad && C.nearestRoad(poi.x, poi.z, 300)) || null;
    let x = poi.x, z = poi.z, h = poi.heading || 0;
    if (road && Number.isFinite(road.x)) {
      const dx = road.x - poi.x, dz = road.z - poi.z, d = Math.hypot(dx, dz) || 1;
      h = headingOf(dx, dz); // פונים אל הרחוב — המצלמה מאחור רואה את בית החולים
      // על הדרך מה-POI אל הכביש: הנקודה הראשונה שאינה בתוך בניין ואינה במים
      for (let k = 0.35; k <= 0.95; k += 0.1) {
        const px = poi.x + dx * k, pz = poi.z + dz * k;
        if (W.isWater(px, pz)) continue;
        const boxes = (C.collidersNear && C.collidersNear(px, pz, 1.2)) || [];
        let inside = false;
        for (const b of boxes) if (px > b.minX - 0.6 && px < b.maxX + 0.6 && pz > b.minZ - 0.6 && pz < b.maxZ + 0.6) { inside = true; break; }
        if (!inside) { x = px; z = pz; break; }
      }
      if (d < 3) { x = poi.x; z = poi.z; }
    }
    spot = { x, z, h, road: road ? { x: road.x, z: road.z } : { x, z } };
    return spot;
  }

  // ---------- פינוי ----------
  function billFor(money) {
    const b = Math.round(Math.min(600, Math.max(80, 80 + money * 0.05)) / 10) * 10;
    return Math.max(0, Math.min(b, Math.floor(money)));
  }
  function startHospital(reason) {
    if (seq) return;
    dom();
    setHint(null);
    seq = { reason, t: 0, phase: 'out', bill: 0, car: false };
    A('player').setControlEnabled(false);
    if (title) { title.textContent = ''; sub.textContent = ''; }
    if (veil) { veil.classList.remove('txt'); veil.classList.add('on'); }
  }
  function act() {
    const P = A('player'), V = A('vehicles'), E = A('economy');
    const vid = P.vehicle();
    const s = hospitalSpot();
    if (vid) exitNow();
    P.teleport(s.x, s.z, s.h);
    // הרכב — לכביש מול בית החולים, מתוקן
    if (vid && V.respawnNear && V.get(vid)) { V.respawnNear(vid, s.road); seq.car = true; }
    try { A('police').clear('hospital'); } catch { /* בלי משטרה */ }
    const tm = A('core').time && A('core').time();
    if (tm && Number.isFinite(tm.tod)) {
      const h = tm.tod + 2;
      A('core').setTime(h % 24, h >= 24 && Number.isFinite(tm.day) ? tm.day + 1 : tm.day);
    }
    const money = Number(E.money && E.money()) || 0;
    const bill = billFor(money);
    if (bill > 0) E.spend(bill, 'hospital');
    seq.bill = bill;
    count++;
    last = { reason: seq.reason, bill, x: Math.round(s.x), z: Math.round(s.z), vid: vid || null };
    if (title) {
      title.textContent = 'פונית לבית החולים' + (bill > 0 ? ' · ₪ ' + nf.format(bill) : '');
      sub.textContent = seq.car ? 'הכול בסדר. הרכב נגרר ותוקן — הוא מחכה ברחוב מול הכניסה.' : 'הכול בסדר — קצת מנוחה, וממשיכים.';
      veil.classList.add('txt');
    }
    ctx.emit('player:rescued', last);
  }
  function tickSeq(dt) {
    seq.t += dt;
    if (seq.phase === 'out' && seq.t >= T_OUT) { seq.phase = 'hold'; act(); }
    else if (seq.phase === 'hold' && seq.t >= T_HOLD) { seq.phase = 'in'; if (veil) veil.classList.remove('on'); }
    else if (seq.phase === 'in' && seq.t >= T_IN) {
      A('player').setControlEnabled(true);
      if (veil) veil.classList.remove('txt');
      A('ui').toast(seq.bill > 0 ? `שוחררת מבית החולים · ₪ ${nf.format(seq.bill)}` : 'שוחררת מבית החולים', { kind: 'info', ms: 3500 });
      seq = null; wetT = 0; stuckT = 0; retryWait = 0;
    }
  }

  // ---------- רכב תקוע → R ----------
  const HINTS = {
    stuck: 'הרכב תקוע · R — להחזיר את הרכב לכביש',
    tilt: 'הרכב הפוך · R — להחזיר את הרכב לכביש',
    dead: 'הרכב הושבת · R — גרירה לכביש ותיקון · E — לצאת',
  };
  const HINTS_BOAT = {
    stuck: 'הסירה תקועה · R — להחזיר אותה למים',
    ship: 'צמוד לאונייה · R — למים פתוחים',
    tilt: 'הסירה התהפכה · R — להחזיר אותה למים',
    dead: 'הסירה הושבתה · R — גרירה ותיקון',
  };
  const isBoat = (vid) => { const V = A('vehicles'), q = V.get(vid), sp = q && V.spec(q.type); return !!sp && sp.kind === 'boat'; };
  let shipT = 0, lingerT = 0;
  // r7: הגיעו למזח והמשימה אומרת "צא מהרכב" — לא שולחים בחזרה למים פתוחים (m23, m20)
  const toLand = () => { try { const a = A('missions').active(); return !!a && a.need === 'foot'; } catch { return false; } };
  function setHint(kind, boat) {
    if (kind) { try { const u = A('ui'); if (u && u.choiceOpen && u.choiceOpen()) kind = null; } catch { /* */ } } // "לנסות שוב?" פתוח: שם E הוא "לא עכשיו", והרמז כיסה את הכותרת
    if (hint === kind) return;
    hint = kind;
    dom();
    if (!hintEl) return;
    if (kind) hintEl.textContent = (boat ? HINTS_BOAT : HINTS)[kind];
    hintEl.classList.toggle('on', !!kind);
  }
  function recover(vid) {
    const V = A('vehicles'), E = A('economy');
    const dead = hint === 'dead';
    let fee = 0;
    if (dead) { const m = Number(E.money && E.money()) || 0; fee = Math.min(150, Math.floor(m)); if (fee > 0) E.spend(fee, 'rescue:tow'); }
    const kind = hint;
    setHint(null);
    stuckT = 0;
    cool = COOLDOWN;
    A('ui').fade(true, 150);
    const r = V.respawnNear ? V.respawnNear(vid) : null;
    A('ui').fade(false, 450);
    recovered++;
    A('ui').toast(r ? (isBoat(vid) ? MSG_BOAT + (fee ? ` · ₪ ${fee}` : '') : fee ? `הרכב נגרר לכביש ותוקן · ₪ ${fee}` : 'הרכב חזר לכביש') : 'לא הצלחנו להזיז את הרכב — E לצאת', { kind: r ? 'ok' : 'warn', ms: 2500 });
    ctx.emit('player:recovered', { vid, kind, fee, ok: !!r });
  }

  // ---------- השומר הכללי ----------
  // נקודה בטוחה על הכביש הקרוב: ברגל — בשולי הכביש (מדרכה), ברכב — בנתיב הימני. לא במים ולא בתוך בניין.
  // ברגל — לא גשר (שולי הגשר הם מעקה מעל המים): הכביש הקרוב ביבשה, מחיפוש בטבעות סביב הנקודה
  function landRoad(x, z, R) {
    const W = A('world');
    const r0 = W.nearestRoad ? W.nearestRoad(x, z, R) : null;
    if (!r0 || !r0.bridge) return r0;
    let best = null, bd = Infinity;
    for (let d = 30; d <= 240 && !best; d += 30) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const q = W.nearestRoad(x + Math.sin(a) * d, z - Math.cos(a) * d, 60);
        if (!q || q.bridge || (W.isWater(q.x, q.z) && W.raycastGround(q.x, q.z) <= lvl(W, q.x, q.z) + 0.05)) continue;
        const dd = (q.x - x) ** 2 + (q.z - z) ** 2;
        if (dd < bd) { bd = dd; best = q; }
      }
    }
    return best || r0;
  }
  function roadSpot(x, z, onFoot) {
    const W = A('world');
    for (const R of [400, 1200]) {
      const r = onFoot ? landRoad(x, z, R) : (W.nearestRoad ? W.nearestRoad(x, z, R) : null);
      if (!r || !Number.isFinite(r.x)) continue;
      const h = Number.isFinite(r.heading) ? r.heading : 0;
      const rx = Math.cos(h), rz = Math.sin(h); // ימינה מכיוון הכביש (heading = atan2(dx,-dz))
      const half = Math.max(2.5, (r.width || 7) / 2);
      const offs = onFoot ? [half + 1.2, -(half + 1.2), half - 0.6, 0] : [2.5, -2.5, 0];
      for (const o of offs) {
        const px = r.x + rx * o, pz = r.z + rz * o;
        if (W.isWater(px, pz) && W.raycastGround(px, pz) <= lvl(W, px, pz) + 0.05) continue;
        if (inBuilding(px, null, pz, -0.4)) continue;
        return { x: px, z: pz, heading: o < 0 ? (h + Math.PI) % (Math.PI * 2) : h };
      }
    }
    if (lastSafe) return { ...lastSafe };
    const s = hospitalSpot();
    return { x: s.x, z: s.z, heading: s.h };
  }
  // המרכז בתוך קופסת בניין (מכווצת ב-shrink מכל צד; y=null — בלי בדיקת גובה)
  function inBuilding(x, y, z, shrink) {
    const C = A('city');
    const boxes = (C.collidersNear && C.collidersNear(x, z, 2)) || [];
    for (const b of boxes) {
      if (!(x > b.minX + shrink && x < b.maxX - shrink && z > b.minZ + shrink && z < b.maxZ - shrink)) continue;
      if (y != null) {
        const y0 = b.y0 != null ? b.y0 : -Infinity, y1 = b.y1 != null ? b.y1 : (b.h != null ? (b.y0 || 0) + b.h : Infinity);
        if (y > y1 - 0.2 || y < y0 - 3) continue;
      }
      return true;
    }
    return false;
  }
  // יוסף במים והולך אל קיר של רציף (המרינה: 2.2 מ' מעל המים) — עולה עליו. קודם: ברצועה הרדודה שצמודה לקיר (עד 45 ס"מ)
  // זה לא נחשב "במים", העומק חסם מצד אחד והקיר מהצד השני, ולא הייתה שום דרך החוצה (m20, ליד "הדולפין")
  // נחסמו (כמעט לא זזים) — גם קיר שבצד נחשב: הולכים אל היעד לאורך הרציף, והעומק עוצר
  const CLIMB_SIDES = [0, 0.7, -0.7, 1.35, -1.35];
  function climbQuay(p) {
    const W = A('world'), lv = lvl(W, p.x, p.z);
    for (const a of CLIMB_SIDES) {
      if (a && Math.abs(p.speed || 0) > 0.4) break;
      const sx = Math.sin(p.heading + a), cz = -Math.cos(p.heading + a);
      for (let d = 0.7; d <= 1.35; d += 0.3) {
        const x = p.x + sx * d, z = p.z + cz * d, g = W.raycastGround(x, z);
        if (!(g > lv + 0.6 && g - p.y > 0.9 && g - p.y < 3.2)) continue;
        const tx = x + sx * 0.6, tz = z + cz * 0.6, tg = W.raycastGround(tx, tz);
        if (Math.abs(tg - g) < 0.5 && !inBuilding(tx, tg, tz, -0.3)) return { x: tx, z: tz };
      }
    }
    return null;
  }
  // מתחת לקרקע: מתחת לשטח (heightAt — לא הגשר, אז מתחת לגשר זה לא נחשב) או מתחת לרצפה המוחלטת
  function underCheck(x, y, z, step, inCar) {
    const W = A('world');
    if (!Number.isFinite(y)) { underT = 0; return false; }
    const g = W.heightAt(x, z);
    const under = y < FLOOR_Y || (Number.isFinite(g) && y < g - UNDER_D - (inCar ? 0.5 : 0));
    underT = under ? underT + step : 0;
    if (underT >= UNDER_T) { underT = 0; return true; }
    return false;
  }
  function trackSafe(step, vid) {
    safeAcc += step;
    if (safeAcc < SAFE_EVERY) return;
    safeAcc = 0;
    if (underT > 0 || stuckT > 0 || buildT > 0) return;
    const P = A('player'), W = A('world');
    if (!P.controlEnabled()) return;
    const p = P.positionInto ? P.positionInto(_p) : P.position();
    if (!Number.isFinite(p.x) || W.isWater(p.x, p.z)) return;
    const r = W.nearestRoad ? W.nearestRoad(p.x, p.z, 30) : null;
    if (!r) return;
    if (!lastSafe) lastSafe = {};
    lastSafe.x = p.x; lastSafe.z = p.z; lastSafe.heading = p.heading || 0;
  }
  function report(reason, x, z, vid, step) {
    unstuck++;
    cool = COOLDOWN;
    underT = 0; buildT = 0; stuckT = 0; wetT = 0;
    lastUnstuck = { reason, x: Math.round(x), z: Math.round(z), vid: vid || null, ...(step ? { step } : null) };
    const V = A('vehicles'), msg = vid && isBoat(vid) ? MSG_BOAT : vid && V.isTool && V.isTool(vid) ? 'המלגזה הייתה תקועה — הוזזה למקום פנוי' : MSG[reason];
    if (msg) A('ui').toast(msg, { kind: 'info', ms: 3000 });
    ctx.emit('player:unstuck', lastUnstuck);
  }
  // יוסף (או הרכב שלו) → נקודה בטוחה על הכביש הקרוב
  function toRoad(reason) {
    const P = A('player');
    const vid = P.vehicle();
    if (vid) return autoCar(vid, reason);
    const p = P.positionInto ? P.positionInto(_p) : P.position();
    const s = roadSpot(p.x, p.z, true);
    A('ui').fade(true, 120);
    P.teleport(s.x, s.z, s.heading);
    A('ui').fade(false, 450);
    report(reason, s.x, s.z, null);
    return true;
  }
  // הרכב → מתוקן על הכביש הקרוב (vehicles.respawnNear מחפש מקום פנוי), בחינם
  function autoCar(vid, reason) {
    const V = A('vehicles');
    setHint(null);
    A('ui').fade(true, 120);
    let r = V.respawnNear ? V.respawnNear(vid) : null;
    if (!r) {
      const P = A('player');
      const p = P.positionInto ? P.positionInto(_p) : P.position();
      const s = roadSpot(p.x, p.z, false);
      P.teleport(s.x, s.z, s.heading);
      r = s;
    }
    A('ui').fade(false, 450);
    recovered++;
    report(reason, r.x, r.z, vid);
    return true;
  }
  let lockMark = 0;
  const KIT_TYPES = new Set(['take', 'put', 'give', 'cable', 'fit', 'open', 'search', 'peek', 'hide']); // actions/kit.js: נעולים בזמן התנועה (עד התקרה LOCK_MAX)
  // שליטה נעולה בלי סיבה → משחררים. סיבות לגיטימיות: שיחה פנים אל פנים, בתוך הבית, סרט/מסך הפתיחה, הפינוי,
  // ספירה לפני מירוץ / התקנה במוסך (wait_time) בתוך משימה.
  function legitLock() {
    try { if (A('player').puppetOn && A('player').puppetOn()) return 'puppet'; } catch { /* */ } // יוסף מוצג כבובה (פנים מבנה, צלילה, עבודה על סיפון)
    try { if (A('economy').tuneInstall && A('economy').tuneInstall()) return 'cinematic'; } catch { /* */ } // הרכב על המתקן במוסך (economy/install.js): נגמר לבד
    try { if (A('taxi').busy()) return 'puppet'; } catch { /* */ } // עולים על מונית או נוסעים בה (systems/taxi)
    try { if (A('fishing').busy()) return 'puppet'; } catch { /* */ } // דגים: עומדים במקום בכוונה, כמה זמן שרוצים
    try { const N = A('npc'); if (N.conversing && N.conversing()) return 'converse'; } catch { /* */ }
    try { const H = A('home'); if (H.inside && H.inside()) return 'home'; } catch { /* */ }
    // בתוך עסק, הקניון, הטרמינל, מגדל הרקיע או המוסך: השליטה של ההולך בפנים, השחקן שבחוץ נעול בכוונה (קודם הוא שוחרר אחרי 6 ש' והלך ברחוב)
    for (const k of ['inside', 'rooms', 'mall', 'terminal', 'skytower']) { try { const I = A('city')[k](); if (I && ((I.inside && I.inside()) || (I.state && I.state() !== 'out'))) return 'home'; } catch { /* */ } }
    try { const G = A('growth').interior(); if (G && G.inside && G.inside()) return 'home'; } catch { /* */ }
    try {
      const U = A('ui');
      if (U.cinematic && U.cinematic()) return 'cinematic';
      if (U.faded && U.faded()) return 'fade'; // מעבר (מעצר, פינוי) — השומר של המסך השחור מטפל אם הוא לא נפתח
    } catch { /* */ }
    try {
      const m = A('missions').active();
      if (m && /^home_/.test(m.type || '')) return 'cinematic'; // סצנות הבית (missions/actions/ch8_home.js) — השלב מחזיר את השליטה בעצמו
      // בדיקה / התקנה (actions/real.js) ובמה של משימה (actions/ch56_kit.js) נועלות בכוונה. locked — מונה שעולה בכל שורה
      // ונעילה: כל עוד הוא מתקדם, התקרה של LOCK_MAX נספרת מההתקדמות האחרונה; נתקע — משחררים כרגיל
      if (m && m.locked) { if (m.locked !== lockMark) { lockMark = m.locked; lockAll = 0; } return 'stage'; }
      if (m && (m.type === 'race' || m.type === 'wait_time' || m.type === 'inspect' || m.type === 'install' || m.type === 'legend' || m.type === 'lapse' || m.type === 'vignette' || m.type === 'called_back' || m.type === 'binoculars' || m.type === 'forgot' || m.type === 'arrive' || KIT_TYPES.has(m.type))) return 'mission';
    } catch { /* */ }
    try { if (A('fishing').shiftActive && A('fishing').shiftActive()) return 'mission'; } catch { /* */ } // משמרת מיון / תיקון רשת (fishing/life)
    try { const C = A('city').cablecar && A('city').cablecar(); if (C && C.riding && C.riding()) return 'cablecar'; } catch { /* */ } // נוסעים ברכבל (r3-cablecar): נסיעה של ~3 דקות, השליטה נעולה בכוונה
    try { const K = A('city').funpark && A('city').funpark(); if (K && K.riding()) return 'cablecar'; } catch { /* */ } // על מתקן בפארק (r8-park)
    try { const K = A('city').keeper && A('city').keeper(); if (K && K.active()) return 'rooms'; } catch { /* */ } // "שומר האור": חידה פתוחה או קטע מצולם
    try { const K = A('city').fortSecret && A('city').fortSecret(); if (K && K.active()) return 'rooms'; } catch { /* */ } // "סוד המבצר"
    try { const R = A('city').rooms && A('city').rooms(); if (R && R.state && R.state() !== 'out') return 'rooms'; } catch { /* */ } // בתוך מבנה (ערכת החדרים): יוסף שבחוץ נעול בכוונה, אחרת הוא הולך שם במקביל
    try { const D = A('city').decks && A('city').decks(); if (D && D.locks && D.locks()) return 'rooms'; } catch { /* */ } // על גג או מרפסת: מביטים במשקפת, או עפים אחרי מטוס הנייר (r9-inside)
    return null;
  }
  function lockCheck(step) {
    const P = A('player');
    if (P.controlEnabled()) { lockT = 0; lockAll = 0; lockSoon = 0; return; }
    lockAll += step;
    const why = legitLock();
    if (why === 'rooms' || why === 'home' || why === 'puppet' || why === 'cablecar') lockAll = 0; // נעול בכוונה בלי הגבלה: הזמן בתוך המבנה לא נספר נגד השיחה שבאה אחריו (שיחת הסיום נקטעה)
    if (why && why !== 'home' && why !== 'cinematic' && why !== 'fade' && why !== 'cablecar' && why !== 'puppet' && why !== 'rooms' && lockAll >= LOCK_MAX) {
      // תקרה מוחלטת: שיחה/ספירה שלא נגמרת
      if (why === 'converse') { try { A('npc').converse(null); } catch { /* */ } }
      return releaseLock('max');
    }
    if (why) { lockT = 0; return; }
    lockT += step;
    if (lockT >= (lockSoon > 0 ? LOCK_AFTER_MISSION : LOCK_T)) releaseLock(lockSoon > 0 ? 'mission' : 'idle');
  }
  function releaseLock(why) {
    const P = A('player');
    P.setControlEnabled(true);
    try { P.cameraCut(null); } catch { /* */ }
    try { A('ui').fade(false, 400); } catch { /* */ }
    const p = P.positionInto ? P.positionInto(_p) : P.position();
    lockT = 0; lockAll = 0; lockSoon = 0;
    report('control', p.x, p.z, P.vehicle());
    if (lastUnstuck) lastUnstuck.why = why;
  }
  function fadeCheck(step) {
    const U = A('ui');
    const black = U.faded ? U.faded() : false;
    if (!black || legitLock() === 'cinematic') { fadeT = 0; return; }
    fadeT += step;
    if (fadeT >= FADE_T) {
      fadeT = 0;
      U.fade(false, 400);
      const p = A('player').position();
      report('fade', p.x, p.z, null);
    }
  }
  // הקולנוע נשאר פתוח אחרי שהסצנה נגמרה: הממשק חוזר לבד. הקונסול — לבדיקות (staged --clean): המקום עצמו צריך תיקון
  function cineCheck(step) {
    const P = A('player'), U = A('ui');
    if (!(U.sceneOn && U.sceneOn()) || P.cameraMode() === 'cut') { cineT = 0; return; }
    let free = P.controlEnabled() && !(P.puppetOn && P.puppetOn());
    if (!free) try { const RM = A('city').rooms(), R = RM && RM.inside() && RM.R(); free = !!R && !R.locked && !R._sheet; } catch { /* */ } // בתוך מבנה: ההולך של החדר חופשי
    if (!free) { cineT = 0; return; }
    const M = A('missions');
    if ((M.speaking && M.speaking()) || (M.inScene && M.inScene())) { cineT = 0; return; }
    if ((cineT += step) < CINE_T) return;
    cineT = 0;
    const m = M.active && M.active(), at = m ? m.stepId : 'בלי משימה', p = P.positionInto ? P.positionInto(_p) : P.position();
    U.sceneOff();
    if (typeof console !== 'undefined') console.warn('מצב הסצנה נשאר פתוח ונסגר לבד: ' + at);
    report('cine', p.x, p.z, null, at);
  }
  // R ארוך — "תקוע? החזק R": ברכב → לכביש, ברגל → לכביש, שליטה נעולה בלי סיבה → משחררים
  function manual() {
    const P = A('player');
    if (!P.controlEnabled()) { if (!legitLock()) releaseLock('manual'); return; }
    if (legitLock() === 'home') return;
    const vid = P.vehicle();
    if (vid) autoCar(vid, 'manual-car');
    else toRoad('manual');
  }
  const HOLD_TXT = 'ממשיכים להחזיק R — חוזרים לכביש הקרוב…';
  function holdTick(dt) {
    const inp = ctx.input;
    if (!inp.down('radio') || cool > 0) {
      holdT = 0;
      if (holdShown) { holdShown = false; if (!hint) showHold(false); }
      return;
    }
    holdT += dt;
    if (holdT >= HOLD_SHOW && !holdShown && !hint) { holdShown = true; showHold(true); }
    if (holdT >= HOLD_T) {
      holdT = 0;
      holdShown = false;
      if (!hint) showHold(false);
      if (inp.consume) inp.consume('radio'); // השחרור לא יחליף תחנה
      manual();
    }
  }
  function showHold(on) {
    dom();
    if (!hintEl) return;
    if (on) hintEl.textContent = HOLD_TXT;
    hintEl.classList.toggle('on', !!on);
  }

  // ---------- הבדיקה (כל רבע שנייה) ----------
  function check(step) {
    if (PORT.onFerry) { stuckT = 0; buildT = 0; wetT = 0; setHint(null); return; } // על סיפון המעבורת בהפלגה: הרכב קשור והסיפון זז — לא תקוע ולא במים
    const P = A('player'), V = A('vehicles'), W = A('world');
    const vid = P.vehicle();
    let wet = false, boat = false;
    if (vid) {
      const v = V.getInto ? V.getInto(vid, _v) : V.get(vid);
      const tm = V.telemetryInto ? V.telemetryInto(vid, _t) : V.telemetry(vid);
      if (!v || !tm) return;
      if (tm.kind === 'air') { setHint(null); stuckT = 0; buildT = 0; wetT = 0; return; } // כלי טיס: vehicles/air דואג לעצמו (התרסקות, מים, בניין)
      boat = tm.kind === 'boat';
      // r2-unstuck (דיווח הבעלים "נכנסתי עם הרכב למים — המשחק נתקע"): בלי תנאי מהירות (רכב שצף עם גז זז מעל 5 קמ"ש),
      // ולפי המקום: מים עמוקים (‎>0.9 מ') מתחת לרכב ולא על גשר (y נמוך) — או שהרכב שקע (inWater, y<-0.3)
      wet = !boat && ((W.isWater(v.x, v.z) && W.heightAt(v.x, v.z) < lvl(W, v.x, v.z) - 0.9 && v.y < lvl(W, v.x, v.z) + 1.2 && !(W.raycastGround(v.x, v.z) > lvl(W, v.x, v.z) + 0.3) /* סיפון נמוך מעל המים: הגשר הצף (r8-ch8) */) || (!!tm.inWater && v.y < lvl(W, v.x, v.z) - 0.3));
      // תקוע: גז/רוורס בלי תזוזה, נטוי מאוד, או מושבת — 5 שנ' ברצף
      // מתחת לקרקע/לכביש (שומר כללי) — גם סירה שנפלה מתחת לקרקעית
      if (underCheck(v.x, v.y, v.z, step, true)) { autoCar(vid, 'car-underground'); return; }
      if (!wet && P.controlEnabled()) {
        const inp = ctx.input;
        const dead = (v.damage || 0) >= 0.999;
        // upY (r2-unstuck): גם רכב הפוך לגמרי (על הגג — pitch/roll מראים 0). הפיזיקה מיישרת לבד אחרי 2 שנ' כשהוא כמעט עומד;
        // השומר — כשזה לא קרה (מחליק, נתקע על הצד בין קירות) — אחרי 4 שנ', בלי תנאי מהירות
        const upY = Number.isFinite(tm.upY) ? tm.upY : 1;
        const tilt = Math.abs(tm.roll || 0) > 55 || Math.abs(tm.pitch || 0) > 55 || upY < 0.55;
        const flipped = upY < 0.3 || ((Math.abs(tm.roll || 0) > 70 || Math.abs(tm.pitch || 0) > 70) && Math.abs(v.speed) < 1);
        const pushing = (inp.down('up') || inp.down('down')) && Math.abs(v.speed) < 0.6 && v.type !== 'horse'; // סוס מול גדר לא תקוע: מסתובב במקום, הולך אחורה או קופץ
        const stuck = dead || tilt || pushing || (!boat && tm.onGround === false && Math.abs(v.speed) < 0.3);
        stuckT = stuck ? stuckT + step : 0;
        // בתוך בניין (גז בלי תזוזה, המרכז בתוך קופסת בניין) — 3 שנ'
        buildT = pushing && inBuilding(v.x, v.y, v.z, 1) ? buildT + step : 0;
        if (buildT >= BUILD_AUTO) { autoCar(vid, 'building'); return; }
        if (flipped && !dead && stuckT >= TILT_AUTO) { autoCar(vid, 'tilt'); return; }
        if (!dead && !flipped && pushing && stuckT >= STUCK_AUTO) { autoCar(vid, 'stuck'); return; }
        // סירה שצמודה לאונייה ולא מתרחקת (גם בין הדופן לרציף): R מיד, לא אחרי 5 שנ'
        shipT = boat && tm.ship && Math.abs(v.speed) < 2.5 ? shipT + step : 0;
        if (shipT >= 0.75 && !dead && !tilt && !toLand()) setHint('ship', true);
        else if (stuckT >= STUCK_T || (flipped && stuckT >= TILT_HINT)) setHint(dead ? 'dead' : tilt ? 'tilt' : 'stuck', boat);
        else if (!stuck) { // עזבו את הגז כדי ללחוץ R: ההנחיה נשארת עוד 4 שנ' כל עוד לא זזו (קודם נעלמה תוך רבע שנייה, ו-R החליף תחנת רדיו)
          if (!(hint === 'stuck' && !boat && Math.abs(v.speed) < 0.6 && (lingerT += step) < 4)) setHint(null);
        }
        if (stuck) lingerT = 0;
      } else { stuckT = 0; buildT = 0; setHint(null); }
    } else {
      setHint(null); stuckT = 0;
      const p = P.positionInto ? P.positionInto(_p) : P.position();
      if (underCheck(p.x, p.y, p.z, step, false)) { toRoad('underground'); return; }
      wet = !riding() && !(P.aloft && P.aloft()) && W.isWater(p.x, p.z) && W.heightAt(p.x, p.z) < lvl(W, p.x, p.z) - 0.45 && p.y < lvl(W, p.x, p.z) + 0.2;
      // ברגל בתוך בניין: הולכים ולא זזים, בעומק הקופסה — 3 שנ'
      const inp = ctx.input;
      const walking = inp.down('up') || inp.down('down') || inp.down('left') || inp.down('right');
      buildT = !wet && P.controlEnabled() && walking && Math.abs(p.speed || 0) < 0.2 && inBuilding(p.x, p.y, p.z, 1.5) ? buildT + step : 0;
      if (buildT >= BUILD_AUTO) { toRoad('foot-building'); return; }
      const up = walking && P.controlEnabled() && W.isWater(p.x, p.z) && p.y < lvl(W, p.x, p.z) + 0.2 ? climbQuay(p) : null;
      climbT = up ? climbT + step : 0;
      if (climbT >= CLIMB_T) {
        climbT = 0; wetT = 0;
        A('ui').fade(true, 120); P.teleport(up.x, up.z, p.heading); A('ui').fade(false, 300);
        return;
      }
    }
    if (!wet && !vid && !riding() && underQuay()) wet = true; // נפל מרציף: מים רדודים מתחת לקיר, בלי שום דרך למעלה
    if (!wet) trackSafe(step, vid);
    // היסטרזיס: רכב שצף "קופץ" בין במים / לא במים — מאפסים רק אחרי 1.2 שנ' ברצף ביבש
    if (wet) { wetT += step; dryT = 0; } else if ((dryT += step) >= DRY_RESET) wetT = 0;
    if (!wet || retryWait > 0) return;
    const M = A('missions');
    const act0 = M.active ? M.active() : null;
    if (act0 && vid) {
      // בתוך משימה: כישלון רגיל עם "נסה שוב" — והרכב חוזר מיד לכביש על החוף (לא נשארים במים עד שבוחרים)
      if (wetT > WET_MISSION_CAR) { wetT = 0; M.fail('wrecked'); shore(vid, true); }
      return;
    }
    if (wetT > WET_FREE) { wetT = 0; if (vid) shore(vid, false); else toRoad('foot-water'); }
  }
  // רכב במים → המסך מתכהה → הרכב (עם יוסף בתוכו) על הכביש הקרוב בחוף, מתוקן → המסך נפתח, הודעה.
  // בית החולים — רק כשאין כביש ביבשה ב-600 מ'.
  function shore(vid, inMission) {
    const W = A('world');
    const v = A('vehicles').get(vid);
    if (!v) return;
    let r = null;
    for (const R of [250, 600]) {
      const q = W.nearestRoad ? W.nearestRoad(v.x, v.z, R) : null;
      if (q && !(W.isWater(q.x, q.z) && W.raycastGround(q.x, q.z) < lvl(W, q.x, q.z) + 0.05)) { r = q; break; }
    }
    // (r4-bridges) הכביש הקרוב ביותר הוא הפתח של גשר המגדלים כשהכנפיים למעלה (אין שם כביש) — מחפשים סביב, קודם הקרוב
    for (let d = 60; !r && d <= 480; d += 60) for (let k = 0; !r && k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, q = W.nearestRoad ? W.nearestRoad(v.x + Math.sin(a) * d, v.z + Math.cos(a) * d, 40) : null;
      if (q && !q.bridge && !W.isWater(q.x, q.z)) r = q;
    }
    if (!r) { if (!inMission) startHospital('car-water'); return; }
    pend = { t: 0.45, vid, at: { x: r.x, z: r.z }, inMission };
    A('ui').fade(true, 300);
    A('player').setControlEnabled(false);
  }
  function shoreNow() {
    const p = pend;
    pend = null;
    const P = A('player'), V = A('vehicles'), W = A('world');
    P.setControlEnabled(true);
    let res = V.get(p.vid) && V.respawnNear ? V.respawnNear(p.vid, p.at) : null;
    if (res && W.isWater(res.x, res.z) && W.heightAt(res.x, res.z) < lvl(W, res.x, res.z) - 0.45 && W.raycastGround(res.x, res.z) < lvl(W, res.x, res.z) + 0.05) res = null;
    if (!res) {
      // לא הצלחנו — יוסף ברגל לשולי הכביש (והרכב נשאר)
      if (P.vehicle()) exitNow();
      const s = roadSpot(p.at.x, p.at.z, true);
      P.teleport(s.x, s.z, s.heading);
      res = s;
    }
    A('ui').fade(false, 500);
    recovered++;
    report('car-water', res.x, res.z, p.vid);
    if (p.inMission && lastUnstuck) lastUnstuck.mission = true;
  }

  // מים עמוקים (לא גשר/מזח) — שם רכב טובע וסירה שטה
  // יוסף ליד המים, בגובה המים, וכל כיוון הוא קיר רציף (גבוה ממטר) או מים עמוקים — אין לאן ללכת (רציף הנמל). חוף רגיל עולה בהדרגה ולכן לא נחשב
  function underQuay() {
    const p = A('player').position(), W = A('world'), lv = W.waterLevel() || 0; if (!p || p.y > lv + 0.15 || p.y < lv - 1) return false;
    let wall = 0, sea = 0; for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, dx = Math.sin(a), dz = Math.cos(a); let k = 0; for (let r = 1.2; r <= 7.2 && !k; r += 1.2) { const x = p.x + dx * r, z = p.z + dz * r; if (deep(x, z)) k = 1; else { const g = W.raycastGround(x, z), h = Number.isFinite(g) ? g : W.heightAt(x, z); if (h > p.y + 1.1) k = 2; else if (h > lv + 0.35) return false; } } if (k === 1) sea++; else if (k === 2) wall++; }
    return wall >= 3 && sea >= 3;
  }
  function deep(x, z) {
    const W = A('world');
    return !!W.isWater(x, z) && W.heightAt(x, z) < -0.45 && !(W.raycastGround(x, z) > 0.05);
  }
  return {
    // לטעינת שמירה (player/index.js)
    roadSpot, deep,
    badSpot: (x, z) => deep(x, z) || inBuilding(x, null, z, 0.3) || !Number.isFinite(A('world').heightAt(x, z)),
    init(c) {
      ctx = c;
      ctx.on('mission:failed', () => { if (wetT > 0) retryWait = RETRY_WAIT; });
      ctx.on('mission:started', () => { retryWait = 0; wetT = 0; });
      // משימה שהושלמה/נכשלה באמצע שיחה (באג ידוע מ-r3-missions) — השליטה נבדקת מהר
      ctx.on('mission:completed', () => { lockSoon = 8; });
      ctx.on('mission:failed', () => { lockSoon = 8; });
      // r4-review: התקרה (90 שנ') היא לשיחה שנתקעה — כל שורה חדשה היא התקדמות (m26.s2 נמשכת 123 שנ' ונחתכה באמצע)
      ctx.on('npc:line', () => { lockAll = 0; });
      ctx.on('ui:choice', (e) => { if (e && e.id === 'missions:retry') retryWait = 0; });
      ctx.on('core:loaded', () => {
        if (seq) { seq = null; if (veil) veil.classList.remove('on', 'txt'); }
        wetT = 0; stuckT = 0; retryWait = 0; setHint(null);
        underT = 0; buildT = 0; lockT = 0; lockAll = 0; fadeT = 0; holdT = 0; lockSoon = 0; lastSafe = null;
        if (pend) { pend = null; A('ui').fade(false, 300); A('player').setControlEnabled(true); }
      });
    },
    update(dt) {
      if (!ctx) return;
      try {
        if (seq) { tickSeq(dt); return; }
        if (pend) { pend.t -= dt; if (pend.t <= 0) shoreNow(); return; }
        if (retryWait > 0) retryWait -= dt;
        if (cool > 0) cool -= dt;
        if (lockSoon > 0) lockSoon -= dt;
        holdTick(dt);
        // R — רק כשההנחיה מוצגת (אז המקש לא מחליף תחנה)
        if (hint && ctx.input.pressed('radio')) {
          const vid = A('player').vehicle();
          if (ctx.input.consume) ctx.input.consume('radio');
          if (vid) recover(vid);
        }
        acc += dt;
        if (acc < CHECK) return;
        const step = acc;
        acc = 0;
        lockCheck(step);
        fadeCheck(step);
        cineCheck(step);
        if (cool > 0) return;
        try { const H = A('home'); if (H.inside && H.inside()) return; } catch { /* */ }
        check(step);
      } catch (err) {
        // שומר הבטיחות לא מפיל את מערכת השחקן
        if (!warned) { warned = true; ctx.warn('rescue', err && err.message); }
      }
    },
    snapshot: () => ({ busy: seq ? seq.reason : null, phase: seq ? seq.phase : null, wet: Math.round(wetT * 10) / 10, stuck: Math.round(stuckT * 10) / 10, hint, retryWait: Math.max(0, Math.round(retryWait)), count, recovered, last, unstuck, lastUnstuck, lock: Math.round(lockT * 10) / 10, under: Math.round(underT * 10) / 10, build: Math.round(buildT * 10) / 10, fade: Math.round(fadeT * 10) / 10, hold: Math.round(holdT * 100) / 100, safe: lastSafe ? { x: Math.round(lastSafe.x), z: Math.round(lastSafe.z) } : null }),
  };
}
