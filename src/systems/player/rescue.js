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
import './rescue.css';
import { headingOf } from '../../core/util.js';

const CHECK = 0.25; // שניות בין בדיקות
const WET_FREE = 3, WET_MISSION_CAR = 6.5, WET_MISSION_FOOT = 3;
const STUCK_T = 5;
const RETRY_WAIT = 21; // ההצעה "נסה שוב" של missions פגה אחרי 20 שנ'
const T_OUT = 0.8, T_HOLD = 3.4, T_IN = 4.2; // רצף הפינוי (שניות סימולציה)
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
  const A = (id) => ctx.api(id);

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
    dead: 'הרכב הושבת · R — גרירה לכביש ותיקון · F — לצאת',
  };
  function setHint(kind) {
    if (hint === kind) return;
    hint = kind;
    dom();
    if (!hintEl) return;
    if (kind) hintEl.textContent = HINTS[kind];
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
    A('ui').fade(true, 150);
    const r = V.respawnNear ? V.respawnNear(vid) : null;
    A('ui').fade(false, 450);
    recovered++;
    A('ui').toast(r ? (fee ? `הרכב נגרר לכביש ותוקן · ₪ ${fee}` : 'הרכב חזר לכביש') : 'לא הצלחנו להזיז את הרכב — F לצאת', { kind: r ? 'ok' : 'warn', ms: 2500 });
    ctx.emit('player:recovered', { vid, kind, fee, ok: !!r });
  }

  // ---------- הבדיקה (כל רבע שנייה) ----------
  function check(step) {
    const P = A('player'), V = A('vehicles'), W = A('world');
    const vid = P.vehicle();
    let wet = false, boat = false;
    if (vid) {
      const v = V.getInto ? V.getInto(vid, _v) : V.get(vid);
      const tm = V.telemetryInto ? V.telemetryInto(vid, _t) : V.telemetry(vid);
      if (!v || !tm) return;
      boat = tm.kind === 'boat';
      wet = !boat && !!tm.inWater && (tm.kmh || 0) < 5 && v.y < -0.3;
      // תקוע: גז/רוורס בלי תזוזה, נטוי מאוד, או מושבת — 5 שנ' ברצף
      if (!boat && !wet && P.controlEnabled()) {
        const inp = ctx.input;
        const dead = (v.damage || 0) >= 0.999;
        const tilt = Math.abs(tm.roll || 0) > 55 || Math.abs(tm.pitch || 0) > 55;
        const pushing = (inp.down('up') || inp.down('down')) && Math.abs(v.speed) < 0.6;
        const stuck = dead || tilt || pushing || (tm.onGround === false && Math.abs(v.speed) < 0.3);
        stuckT = stuck ? stuckT + step : 0;
        if (stuckT >= STUCK_T) setHint(dead ? 'dead' : tilt ? 'tilt' : 'stuck');
        else if (!stuck) setHint(null);
      } else { stuckT = 0; setHint(null); }
    } else {
      setHint(null); stuckT = 0;
      const p = P.positionInto ? P.positionInto(_p) : P.position();
      wet = W.isWater(p.x, p.z) && W.heightAt(p.x, p.z) < -0.45 && p.y < 0.2;
    }
    wetT = wet ? wetT + step : 0;
    if (!wet || retryWait > 0) return;
    const M = A('missions');
    const act0 = M.active ? M.active() : null;
    if (act0) {
      if (wetT > (vid ? WET_MISSION_CAR : WET_MISSION_FOOT)) { retryWait = RETRY_WAIT; M.fail(vid ? 'wrecked' : 'fail'); }
      return;
    }
    if (wetT > WET_FREE) startHospital(vid ? 'car-water' : 'foot-water');
  }

  return {
    init(c) {
      ctx = c;
      ctx.on('mission:failed', () => { if (wetT > 0) retryWait = RETRY_WAIT; });
      ctx.on('mission:started', () => { retryWait = 0; wetT = 0; });
      ctx.on('ui:choice', (e) => { if (e && e.id === 'missions:retry') retryWait = 0; });
      ctx.on('core:loaded', () => {
        if (seq) { seq = null; if (veil) veil.classList.remove('on', 'txt'); }
        wetT = 0; stuckT = 0; retryWait = 0; setHint(null);
      });
    },
    update(dt) {
      if (!ctx) return;
      try {
        if (seq) { tickSeq(dt); return; }
        if (retryWait > 0) retryWait -= dt;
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
        check(step);
      } catch (err) {
        // שומר הבטיחות לא מפיל את מערכת השחקן
        if (!warned) { warned = true; ctx.warn('rescue', err && err.message); }
      }
    },
    snapshot: () => ({ busy: seq ? seq.reason : null, phase: seq ? seq.phase : null, wet: Math.round(wetT * 10) / 10, stuck: Math.round(stuckT * 10) / 10, hint, retryWait: Math.max(0, Math.round(retryWait)), count, recovered, last }),
  };
}
