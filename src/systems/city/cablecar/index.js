// הרכבל מההר לעיר (מכונה 38, r3-cablecar). מהתצפית בגבעות (165 מ' מעל פני הים) לפארק העיר, ליד תחנת הרכבת "תחנת הפארק".
// ציור: תחנות ועמודים בשכבת הקירות של האריחים (build.js) · 8 קרונות, נוסעים וכבלים — 3 קריאות ציור (cabins.js).
// נסיעה: ברגל לתחנה → F (פעולה) קונה כרטיס ‎₪20 (כמו במשחק הקודם) → הקרון הבא נפתח ברציף → עולים (מצלמה מתוך הקרון, A/D/חצים —
// להסתכל; F — לדלג) → בתחנה השנייה הדלתות נפתחות ויוצאים לרציף. השחקן נשאר "ברגל" כל הזמן (קבוע עם teleport), לכן אפשר לחזור לרכב.
// נעול בין 00:00 ל-05:00. מחבר: שורה אחת ב-city/index.js (withCablecar) + city.api.cablecar().
import * as THREE from 'three';
import { planCablecar, CABLE } from '../../../shared/cablecar.js';
import { ACTIONS } from '../../../core/input.js';
import { buildStatic } from './build.js';
import { createCabins } from './cabins.js';

const ZONE_A0 = -4, ZONE_A1 = 36, ZONE_B = 10.5; // אזור התחנה (מקומי) שבו השחקן "בתחנה"
const keyLabel = (a) => String((ACTIONS[a] || ['KeyF'])[0]).replace(/^Key/, '');
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function withCablecar(lm, { world, env, ctx }) {
  if (!lm) return lm;
  const done = lm.done || new Set();
  lm.done = done;
  const warn = (m) => { try { ctx.warn('הרכבל: ' + m); } catch (e) { /* */ } };
  let plan = null;
  try { plan = planCablecar(world); } catch (e) { warn('התכנון נכשל — ' + (e && e.message)); return lm; }
  if (!plan || !plan.pylons.length) return lm;

  let stat = null, cabins = null;
  try { stat = buildStatic(plan, { env, ctx, world }); done.add('cablecar'); } catch (e) { done.add('!cablecar'); warn('הבנייה הקבועה — ' + (e && e.message)); }
  try { cabins = createCabins({ plan }); env.extra.push(cabins.group); } catch (e) { warn('הקרונות — ' + (e && e.message)); }

  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch (e) { return undefined; } };
  const FARE = CABLE.fare;
  const stations = { top: plan.top, bottom: plan.bottom };
  const other = (k) => (k === 'top' ? 'bottom' : 'top');
  const nameOf = (k) => (k === 'top' ? 'התצפית בגבעות' : 'פארק העיר');

  // ---------------- מצב ----------------
  // idle → (קונים) ticket → boarding (גלישה לתוך הקרון) → riding → exiting (יציאה לרציף) → idle
  const S = { mode: 'idle', simT: 41, ticket: null, rider: -1, from: null, to: null, tMode: 0, ff: false, yaw: 0, pitch: 0, tele: 0, rides: 0, spent: 0, toast: 0, ptxt: '', lastNear: null, waitCalc: -1e9, waitSec: 0, arrT: 0 };
  const _pos = {}, _eye = new THREE.Vector3(), _look = new THREE.Vector3();
  let render = null;
  // משימה שנוסעת בקרון (m43): rate — מהירות הקו (0 — עומד) · quiet — בלי הנחיות ובלי דילוג · cam: false — המצלמה של המשימה ·
  // eye [ימינה, למעלה, אחורה] — איפה העיניים בתוך הקרון · sway {x, z} — נדנוד נוסף, ברדיאנים. null — נסיעה רגילה
  let D = null;
  const camOverride = (p) => { if (!render) render = api('render'); try { render && render.setCameraOverride(p); } catch (e) { /* */ } };

  const open = () => plan.isOpen(ctx.clock ? ctx.clock.tod : 12);
  const toast = (t, icon = 'pin', ms = 3200) => call('ui', 'toast', t, { kind: 'info', icon, ms });
  const prompt = (h) => {
    const key = h ? (h.keys || []).join('|') + h.text + (h.sub || '') : '';
    if (key === S.ptxt) return;
    S.ptxt = key;
    const u = api('ui');
    if (u && typeof u.prompt === 'function') { try { u.prompt(h || null); } catch (e) { /* */ } } else if (h) toast((h.keys || []).join('/') + ' — ' + h.text);
  };

  // מקומי לתחנה: a לאורך הכבלים, b לרוחב
  const local = (st, x, z) => { const dx = x - st.x, dz = z - st.z; return { a: dx * st.a[0] + dz * st.a[1], b: dx * st.b[0] + dz * st.b[1] }; };
  const nearStation = (x, z) => {
    for (const k of ['top', 'bottom']) { const l = local(stations[k], x, z); if (l.a > ZONE_A0 - 14 && l.a < ZONE_A1 + 14 && Math.abs(l.b) < ZONE_B + 6) return { k, l, inZone: l.a > ZONE_A0 && l.a < ZONE_A1 && Math.abs(l.b) < ZONE_B }; }
    return null;
  };
  // הקרון הבא שאפשר לעלות עליו בתחנה k: ברציף, בכיוון יציאה, עם דלתות פתוחות
  const boardable = (k) => {
    if (!cabins) return -1;
    let best = -1, ba = 99;
    for (let i = 0; i < cabins.poses.length; i++) { const p = cabins.poses[i]; if (p.st === k && !p.arr && p.a > 0 && p.a >= 4.5 && p.a <= 13.5 && p.door > 0.85 && p.a < ba) { ba = p.a; best = i; } }
    return best;
  };
  // זמן (שניות) עד שקרון יגיע לחלון העלייה בתחנה k
  const nextBoardIn = (k) => {
    if (!cabins) return 0;
    let best = 1e9;
    for (let i = 0; i < cabins.poses.length; i++) {
      for (let dt = 0; dt <= 150; dt += 3) { const p = plan.cabinAt(i, S.simT + dt, _tmp); if (p.st === k && !p.arr && p.a >= 5 && p.a <= 12.5) { best = Math.min(best, dt); break; } }
    }
    return best;
  };
  const _tmp = {};
  let back = null; // הכרטיס מהשמירה, עד core:loaded

  function abort(why) {
    D = null;
    S.mode = 'idle'; S.ticket = null; S.rider = -1; S.ff = false;
    if (cabins) cabins.state.riderCabin = -1;
    call('player', 'setControlEnabled', true);
    call('player', 'setHidden', false);
    camOverride(null);
    prompt(null);
    ctx.emit('cablecar:abort', { why });
  }

  function buy(k) {
    if (!open()) { toast('הרכבל סגור עכשיו · פתוח 06:00–24:00', 'clock'); return false; }
    if ((call('police', 'wanted') || 0) > 0) { toast('לא עכשיו — המשטרה מחפשת אותך', 'badge'); return false; }
    if (S.mode !== 'idle' || S.ticket) return false;
    if (call('economy', 'can', FARE) === false) { toast(`אין מספיק כסף — כרטיס לרכבל עולה ₪${FARE}`, 'coin'); return false; }
    const ok = call('economy', 'spend', FARE, 'cablecar');
    if (ok === false) { toast(`אין מספיק כסף — כרטיס לרכבל עולה ₪${FARE}`, 'coin'); return false; }
    S.ticket = { from: k, to: other(k), t: S.simT };
    S.spent += FARE;
    ctx.emit('cablecar:ticket', { from: k, price: FARE });
    toast(`קנית כרטיס לרכבל · ₪${FARE} — ממתינים לקרון הבא`, 'pin');
    return true;
  }

  function startBoarding(k, i) {
    S.mode = 'boarding'; S.rider = i; S.from = k; S.to = other(k); S.tMode = 0; S.ticket = null; S.ff = false;
    S.yaw = 0; S.pitch = 0; S.tele = 0;
    if (cabins) cabins.state.riderCabin = i;
    call('player', 'setControlEnabled', false);
    const cam = call('render', 'camera');
    S.cam0 = cam ? { x: cam.position.x, y: cam.position.y, z: cam.position.z } : null;
    const Pl = api('player'); const p = Pl && (Pl.positionInto ? Pl.positionInto(_pos) : Pl.position());
    S.p0 = p ? { x: p.x, z: p.z } : null;
    ctx.emit('cablecar:board', { from: k, cabin: i });
  }
  function startExit(pose) {
    S.mode = 'exiting'; S.tMode = 0; S.ff = false;
    const st = stations[S.to];
    plan.sampleLine(S.to === 'top' ? 0 : plan.L, _tmp);
    // נקודת היציאה: הרציף שליד הקרון, 3.6 מ' מציר הקו
    let ox = pose.x - _tmp.x, oz = pose.z - _tmp.z; const ol = Math.hypot(ox, oz) || 1; ox /= ol; oz /= ol;
    const a = clamp(pose.a, 6, 12);
    const base = st.W(a, 0);
    S.exitAt = { x: base[0] + ox * 6.3, z: base[1] + oz * 6.3, h: st.heading };
  }
  function finishExit() {
    const e = S.exitAt;
    call('player', 'teleport', e.x, e.z, e.h);
    call('player', 'setHidden', false);
    call('player', 'setControlEnabled', true);
    camOverride(null);
    if (cabins) cabins.state.riderCabin = -1;
    S.mode = 'idle'; S.rider = -1; S.rides++; D = null;
    prompt(null);
    ctx.emit('cablecar:arrived', { at: S.to, rides: S.rides });
    toast(S.to === 'top' ? 'הגעת לתצפית בגבעות — כל העיר לרגליך' : 'הגעת לפארק העיר', 'pin', 3600);
  }

  // ---------------- בכל צעד ----------------
  function step(dt) {
    const mult = S.mode !== 'riding' ? 1 : D ? D.rate * (S.ff ? 9 : 1) : S.ff ? 9 : 1;
    S.simT += dt * mult;
    if (!cabins) return;
    // מיקומי הקרונות — מעודכנים גם כשלא מצוירים (חלון העלייה תלוי בהם) כשהשחקן בקרבת תחנה או בנסיעה
    const Pl = api('player');
    const p = Pl && (Pl.positionInto ? Pl.positionInto(_pos) : Pl.position && Pl.position());
    if (!p || !Number.isFinite(p.x)) return;
    const ns = nearStation(p.x, p.z);
    if (S.mode === 'idle') {
      if (ns && ns.inZone) { for (let i = 0; i < cabins.poses.length; i++) plan.cabinAt(i, S.simT, cabins.poses[i]); } // רק מיקומים (בלי מופעים)
      stepIdle(ns, p);
    } else if (S.mode === 'boarding') stepBoarding(dt);
    else if (S.mode === 'riding') stepRiding(dt);
    else if (S.mode === 'exiting') stepExiting(dt);
  }

  // כמו missionWantsF ב-ui/places.js: העיר מתעדכנת לפני missions, אז בודקים כאן ולא סומכים על consume
  function missionWantsF(p) {
    const a = call('missions', 'active');
    if (!a) return false;
    if (a.type === 'talk' || a.intro) return true;
    if (typeof a.objective !== 'string' || !/^F[ \u2009—-]/.test(a.objective)) return false;
    return !a.target || !Number.isFinite(a.target.x) || Math.hypot(a.target.x - p.x, a.target.z - p.z) < 40;
  }

  function stepIdle(ns, p) {
    const mode = call('player', 'mode');
    if (S.ticket && S.simT - S.ticket.t > 300) S.ticket = null; // הכרטיס תקף 5 דקות
    if (ns && ns.inZone && mode === 'drive' && open() && Math.abs(p.speed || 0) < 8) { prompt({ keys: [keyLabel('use')], text: 'לרדת מהרכב ולנסוע ברכבל', sub: `כרטיס ₪${FARE} · הרכב מחכה כאן` }); return; }
    if (!ns || !ns.inZone || mode !== 'foot') { if (S.ptxt) prompt(null); return; }
    if (call('player', 'controlEnabled') === false) { if (S.ptxt) prompt(null); return; } // באמצע שיחה: F מדלג על שורה, ולא קונה כרטיס
    const k = ns.k;
    if (!open()) { prompt({ keys: [], text: 'הרכבל סגור', sub: 'פתוח 06:00–24:00' }); return; }
    if (S.ticket) {
      if (S.ticket.from !== k) { prompt({ keys: [], text: 'הכרטיס שלך לתחנה השנייה', sub: 'חזרו אל התחנה ' + (S.ticket.from === 'top' ? 'העליונה' : 'התחתונה') }); return; }
      const i = boardable(k);
      if (i >= 0) { startBoarding(k, i); return; }
      if (S.simT - S.waitCalc > 0.5 || S.waitCalc > S.simT) { S.waitCalc = S.simT; S.waitSec = nextBoardIn(k); }
      prompt({ keys: [], text: 'הקרון הבא בעוד ' + Math.max(1, Math.round(S.waitSec - (S.simT - S.waitCalc))) + ' שנ\'', sub: 'ממתינים כאן ברציף, והקרון לוקח אותך · יעד: ' + nameOf(S.ticket.to) });
      return;
    }
    { const m = call('missions', 'active'); if (missionWantsF(p) || (m && m.quiet)) { if (S.ptxt) prompt(null); return; } } // F עכשיו של המשימה (שיחה, "F — צלם", המשקפת ב-m10) — לא קונים כרטיס באותה לחיצה
    prompt({ keys: [keyLabel('action')], text: `כרטיס לרכבל · ₪${FARE}`, sub: 'אל ' + nameOf(other(k)) + ' · כ-3 דקות · ' + keyLabel('action') + ' בנסיעה — לדלג' });
    if (ctx.input.pressed('action')) buy(k);
  }

  function stepBoarding(dt) {
    S.tMode += dt;
    const pose = cabins.poses[S.rider];
    plan.cabinAt(S.rider, S.simT, pose);
    // הדמות נכנסת אל הקרון (הזזה הדרגתית; הקרון זוחל ברציף)
    const t = smooth(0, 1.15, S.tMode);
    if (S.p0 && S.tMode < 1.25) call('player', 'teleport', S.p0.x + (pose.x - S.p0.x) * t, S.p0.z + (pose.z - S.p0.z) * t, pose.heading);
    prompt(null);
    if (S.tMode >= 1.25) {
      call('player', 'setHidden', true);
      S.mode = 'riding'; S.tMode = 0;
      ctx.emit('cablecar:riding', { from: S.from, cabin: S.rider });
    }
  }

  function stepRiding(dt) {
    S.tMode += dt;
    const pose = cabins.poses[S.rider];
    plan.cabinAt(S.rider, S.simT, pose);
    const inp = ctx.input;
    S.yaw = clamp(S.yaw + ((inp.down('right') ? 1 : 0) - (inp.down('left') ? 1 : 0)) * 1.6 * dt, -2.6, 2.6);
    S.pitch = clamp(S.pitch + ((inp.down('up') ? 1 : 0) - (inp.down('down') ? 1 : 0)) * 0.9 * dt, -0.7, 0.8);
    // הדמות עוקבת (לא נראית) — המפה, ה-GPS והשכנים רואים את המיקום
    if ((S.tele -= dt) <= 0) { S.tele = 0.2; call('player', 'teleport', pose.x, pose.z, pose.heading); }
    // לדלג — מהר פי 9 עד שמתקרבים לתחנה
    if (D && D.quiet) { S.ff = false; if (S.ptxt) prompt(null); } else if (pose.a > 70 || pose.st !== S.to) {
      if (S.tMode > 3) prompt({ keys: [keyLabel('action')], text: S.ff ? 'לחזור למהירות רגילה' : 'לדלג אל התחנה', sub: 'A / D וחצים — להסתכל סביב' });
      if (S.tMode > 3 && inp.pressed('action')) S.ff = !S.ff;
    } else { S.ff = false; }
    // הגענו: הקרון על הרציף של תחנת היעד, דלתות פתוחות
    if (pose.st === S.to && pose.arr && pose.a > 0 && pose.a <= 13 && pose.door > 0.85) {
      S.arrT = (S.arrT || 0) + dt;
      prompt({ keys: [keyLabel('action')], text: 'לצאת מהקרון', sub: 'הגעתם אל ' + nameOf(S.to) });
      if (inp.pressed('action') || S.arrT > 4.5) { S.arrT = 0; startExit(pose); }
    } else S.arrT = 0;
    if (S.tMode > 900) abort('timeout');
  }

  function stepExiting(dt) {
    S.tMode += dt;
    const pose = cabins.poses[S.rider];
    plan.cabinAt(S.rider, S.simT, pose);
    if (S.tMode >= 0.9) finishExit();
  }

  // ---------------- בכל פריים: קרונות ומצלמה ----------------
  const prevFrame = lm.frame, prevStep = lm.step;
  lm.step = function (dt) { if (prevStep) prevStep.call(lm, dt); try { step(dt); } catch (e) { warn('צעד — ' + (e && e.message)); if (S.mode !== 'idle') abort('error'); } };
  const NOEYE = [0, 0, 0];
  const camPose = (pose, k) => {
    // עיניים בתוך הקרון (בגובה ישיבה/עמידה), מביטים בכיוון הנסיעה + הסטה של השחקן
    const sw = Math.sin(S.simT * 0.9 + S.rider * 1.7) * 0.016;
    const hx = pose.hx, hz = pose.hz;
    const e = (D && D.eye) || NOEYE, sx = D ? e[0] + 2.28 * D.sway.z : 0, sz = D ? e[2] - 2.28 * D.sway.x : 0;
    _eye.set(pose.x - hz * sx - hx * sz, pose.y - 2.28 + e[1] + Math.sin(S.simT * 1.3) * 0.015, pose.z + hx * sx - hz * sz);
    const yaw = Math.atan2(hx, -hz) + S.yaw;
    const pitch = -0.1 + clamp(pose.slope || 0, -0.5, 0.5) * 0.5 + S.pitch + sw;
    _look.set(_eye.x + Math.sin(yaw) * Math.cos(pitch) * 60, _eye.y + Math.sin(pitch) * 60, _eye.z - Math.cos(yaw) * Math.cos(pitch) * 60);
    void k;
    return { x: _eye.x, y: _eye.y, z: _eye.z, lx: _look.x, ly: _look.y, lz: _look.z, fov: 62 };
  };
  lm.frame = function (night, t, cam, ...rest) {
    if (prevFrame) prevFrame.call(lm, night, t, cam, ...rest);
    if (!cabins) return;
    cabins.state.sway = D ? D.sway : null;
    cabins.update(S.simT, cam, S.mode !== 'idle');
    if (D && D.cam === false && S.mode === 'riding') { if (!D.off) { D.off = true; camOverride(null); } } else if ((S.mode === 'riding' || S.mode === 'exiting' || S.mode === 'boarding') && S.rider >= 0) {
      const pose = cabins.poses[S.rider];
      let c = camPose(pose);
      if (S.mode === 'boarding' && S.cam0) { // מעבר חלק מהמצלמה הרגילה אל תוך הקרון
        const k = smooth(0, 1.25, S.tMode);
        c = { x: S.cam0.x + (c.x - S.cam0.x) * k, y: S.cam0.y + (c.y - S.cam0.y) * k, z: S.cam0.z + (c.z - S.cam0.z) * k, lx: c.lx, ly: c.ly, lz: c.lz, fov: 62 };
      }
      camOverride(c);
    }
  };

  // ---------------- api (לבדיקות ולמערכות אחרות) ----------------
  const capi = {
    plan: () => plan,
    state: () => ({ mode: S.mode, simT: S.simT, ticket: S.ticket ? { ...S.ticket } : null, rider: S.rider, from: S.from, to: S.to, ff: S.ff, rides: S.rides, spent: S.spent, open: open() }),
    poses: () => (cabins ? (cabins.poses.forEach((p, i) => plan.cabinAt(i, S.simT, p)), cabins.poses).map((p) => ({ x: p.x, y: p.y, z: p.z, heading: p.heading, a: p.a, st: p.st, arr: p.arr, door: p.door, speed: p.speed, d: p.d })) : []),
    cabins: () => (cabins ? cabins.poses.length : 0),
    riding: () => S.mode === 'boarding' || S.mode === 'riding' || S.mode === 'exiting',
    setTime(t) { S.simT = t; return S.simT; },
    advance(sec, stepS = 1 / 30) { for (let t = 0; t < sec; t += stepS) step(stepS); return S.simT; },
    buy: (k) => buy(k),
    board: (k) => { const i = boardable(k); if (i < 0) return false; startBoarding(k, i); return true; },
    skip: (on) => { S.ff = !!on; },
    look: (yaw, pitch) => { S.yaw = yaw || 0; S.pitch = pitch || 0; },
    exit: () => { if (S.mode === 'riding') { const pose = cabins.poses[S.rider]; startExit(pose); return true; } return false; },
    abort,
    /** משימה: ראו D למעלה. מחזיר את העצם, ומשנים אותו ישר */
    drive(o) { D = o ? { rate: 1, quiet: false, cam: true, eye: null, off: false, ...o, sway: { x: 0, z: 0, ...(o.sway || {}) } } : null; return D; },
    /** להתחיל בתוך קרון, d מטרים מהתחנה k (המשימה מחשיכה את המסך) */
    rideAt(k, d) {
      if (!cabins || !stations[k]) return false; if (S.mode !== 'idle') abort('mission');
      capi.passAt(k, d); startBoarding(k, 0); S.mode = 'riding'; call('player', 'setHidden', true); plan.cabinAt(0, S.simT, cabins.poses[0]); return true;
    },
    /** מזיז את שעון הקו כך שקרון (הראשון) נמצא עכשיו d מטרים מהתחנה k — לצילום, או לפני rideAt */
    passAt(k, d) {
      const at = (k === 'top' ? 0 : plan.L + plan.arc) + d; let lo = 0, hi = plan.ttot;
      for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (plan.dOfTau(m) < at) lo = m; else hi = m; }
      S.simT = lo + plan.ttot; return S.simT;
    },
    pose: () => (S.rider >= 0 && cabins ? cabins.poses[S.rider] : null),
    stations: () => ({ top: { x: plan.top.x, z: plan.top.z, floor: plan.top.floor, door: { ...plan.frontDoor(plan.top), heading: (plan.top.heading + Math.PI) % (Math.PI * 2) } }, bottom: { x: plan.bottom.x, z: plan.bottom.z, floor: plan.bottom.floor, door: { ...plan.frontDoor(plan.bottom), heading: (plan.bottom.heading + Math.PI) % (Math.PI * 2) } } }),
    /** שמירה באמצע נסיעה: איפה עומדים אחרי הטעינה — ליד הדלת של התחנה שממנה יצאו */
    saveSpot: () => { if (S.mode === 'idle') return null; const p = stations[S.from].W(10, 6.4); return { x: p[0], z: p[1], heading: plan[S.from].heading }; },
    /** הכרטיס ביד או בנסיעה: נשמר עם המשחק (city.save), וחוזר בטעינה */
    cableTicket: () => { const t = S.mode !== 'idle' ? { from: S.from, to: S.to } : S.ticket; return t ? { from: t.from, to: t.to } : null; },
    restoreTicket(t) { back = t && stations[t.from] && stations[t.to] ? { from: t.from, to: t.to } : null; },
    // נקודת עלייה לרציף של התחנה (לבדיקות): מקומית (a, b) → עולם
    platform: (k, a, b) => { const p = stations[k].W(a, b); return { x: p[0], z: p[1], y: stations[k].floor }; },
    pylons: () => plan.pylons.map((p) => ({ x: p.x, z: p.z, h: p.h, ground: p.ground, top: p.top })),
    static: () => stat,
    stats: () => ({ ...plan.stats(), rides: S.rides, spent: S.spent, mode: S.mode, drawCalls: cabins ? [cabins.body, cabins.people, cabins.rope].filter((m) => m.visible).length : 0 }),
    hide: (on) => { if (cabins) cabins.state.hide = !!on; },
    meshes: () => (cabins ? { body: cabins.body, people: cabins.people, rope: cabins.rope } : null),
  };
  try { ctx.on('core:loaded', () => { if (S.mode !== 'idle') abort('loaded'); S.ptxt = '-'; prompt(null); S.ticket = back ? { ...back, t: S.simT } : null; back = null; }); } catch (e) { /* */ }
  lm.cablecar = capi;
  return lm;
}
