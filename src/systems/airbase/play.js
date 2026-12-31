// מה עושים בבסיס (r9-base): היכרות עם המפקד, מסלול המכשולים, המטווח, טיסת קרב והמבנה, ומשאית האספקה. F — הפעולה והירי.
import { BASE, GATE, HQ, MESS, RANGE, PARK, inBase } from '../../shared/airbase.js';
import { fmtMoney } from '../ui/dom.js';
import { CHIEF, TANKER, PILOT1, RANGER, COOK, GUARD } from './people.js';
import { POSE } from '../peds/mesh.js';
import { LINES } from './lines.js';
import { createHud, clockOf } from './hud.js';
import { createRange, RANGE_MEDALS } from './range.js';
import { createCourse, COURSE_MEDALS } from './course.js';
import { createFlight, FLIGHT_MEDALS } from './flight.js';

const PAY = { course: [600, 150], range: [450, 120], flight: [700, 220], supply: 480 }, BONUS = [300, 150, 0], MED = ['זהב', 'כסף', 'ארד'];
const DEPOT = { x: 1044, z: 2470, name: 'חניון המשאיות' };
const medalLow = (L, v) => { const i = L.findIndex((m) => v <= m); return i < 0 ? 3 : i; }, medalHigh = (L, v) => { const i = L.findIndex((m) => v >= m); return i < 0 ? 3 : i; };

export function createPlay({ ctx, call, A, P, H, people, cars, dist }) {
  const S = { met: false, course: null, range: null, flight: null, form: 0, supply: 0, seen: false, n: {} };
  const toast = (t, kind = 'ok', icon = 'flag', ms = 5200) => call('ui', 'toast', t, { kind, icon, ms }), sound = (id, o) => { try { call('audio', 'play', id, o || {}); } catch { /* */ } }, say = (l) => call('audio', 'say', l.char, l.text, { lineId: l.id, kind: 'scene' });
  const inRange = () => P.type === 'army_tank' && P.x > RANGE.x0 + 40 && P.x < RANGE.x1 + 6 && P.z > RANGE.z0 - 4 && P.z < RANGE.z1 + 4;
  const hud = createHud(), range = createRange({ ctx, call, A, H, inRange }), course = createCourse({ H }), flight = createFlight({ ctx, call, A, H });
  let last = '', shown = false, tick = 0, talk = null, sup = null, click = false, hold = 0, prevTank = false, locks = 0, mk = '';
  function prompt(p) { const k = p ? [(p.keys || []).join(), p.text, p.sub].join('|') : ''; if (k === last) return; last = k; if (p || shown) call('ui', 'prompt', p ? { small: true, ...p } : null); shown = !!p; }
  const busyUi = () => { const m = call('core', 'mode'); return (m !== undefined && m !== 'play') || call('ui', 'isOpen') || call('player', 'controlEnabled') === false; };
  const md = (e) => { if (e.button === 0 && P.type === 'army_tank') click = true; }; if (typeof window !== 'undefined') window.addEventListener('mousedown', md);
  // ---------- שיחות ----------
  function speak(id, who) { const L = (LINES[id] || []).slice(); if (!L.length) return; const l = L.length > 1 && id !== 'hello' ? [L[(S.n[id] = (S.n[id] || 0) + 1) % L.length]] : L; talk = { q: l, t: 0, who }; next(); }
  function next() { const l = talk.q.shift(); if (!l) { talk = null; return; } say(l); talk.t = l.text.length / 13 + 1.4; }
  function award(kind, medal, was, name) { const first = was == null, pay = PAY[kind][first ? 0 : 1] + (medal < (first ? 3 : was) ? BONUS[medal] - (first || was > 2 ? 0 : BONUS[was]) : 0); call('economy', 'add', pay, 'airbase:' + kind); toast(`${medal < 3 ? 'מדליית ' + MED[medal] : name} · ${fmtMoney(pay)}`, 'ok', 'trophy', 6500); sound('win'); ctx.emit('airbase:done', { kind, medal: medal < 3 ? medal : null, first }); call('goals', 'bump', 'base_' + kind); if (medal === 0) call('goals', 'mark', 'places', 'base_gold_' + kind); }
  function meet() { S.met = true; speak('hello', CHIEF); lock(); ctx.emit('airbase:met', {}); call('goals', 'bump', 'base_met'); toast('הטנק ומטוס הקרב פתוחים בפניך', 'ok', 'flag', 6000); }
  function lock() { const V = A('vehicles'); if (!V) return; for (const k of ['tank', 'tank2', 'tank3', 'jet', 'jet2', 'jet3', 'jet4']) if (cars[k]) V.setLocked(cars[k], !S.met, 'קודם נפגשים עם המפקד, ליד המפקדה'); }
  // ---------- משאית האספקה ----------
  function startSupply() { sup = { st: 'go', t: 0 }; say(LINES.supply[0]); gps(DEPOT, 'להעמיס ציוד'); }
  const gps = (q, label) => call('ui', 'setGps', { x: q.x, z: q.z, kind: 'user', label });
  function stepSupply(dt) {
    if (!sup) return; const inT = P.type === 'army_truck', q = sup.st === 'go' ? DEPOT : { x: PARK.truck.x, z: 196, name: 'סככת הטנקים' }, d = Math.hypot(P.x - q.x, P.z - q.z); sup.d = d; if (!inT) { if (sup.st === 'go' && !P.foot) { sup.away = (sup.away || 0) + dt; if (sup.away > 60) { sup = null; toast('משימת האספקה בוטלה', 'info', 'crane'); } } return; } sup.away = 0;
    if (d < 13 && Math.abs(P.speed) < 0.6) { sup.t += dt; if (sup.t > 3.2) { sup.t = 0; if (sup.st === 'go') { sup.st = 'back'; sound('pickup'); toast('הארגזים על המשאית. חוזרים לבסיס', 'ok', 'crane'); cargo(true); gps({ x: GATE.road, z: GATE.z }, 'בסיס הגבעה'); } else { sup = null; cargo(false); S.supply++; call('economy', 'add', PAY.supply, 'airbase:supply'); say(LINES.supplyDone[0]); toast(`האספקה הגיעה · ${fmtMoney(PAY.supply)}`, 'ok', 'trophy'); sound('win'); ctx.emit('airbase:done', { kind: 'supply' }); call('goals', 'bump', 'base_supply'); } } } else sup.t = 0;
  }
  const cargo = (on) => { const v = P.vid || cars.truck; if (v) call('vehicles', 'armyLoad', v, on); };
  // ---------- מה ליד השחקן ----------
  const near = (i, r) => { const a = people() && people().at(i); return a && !a.hidden && Math.hypot(P.x - a.x, P.z - a.z) < r; };
  function find() {
    if (!P.foot || (talk && near(talk.who, 5))) return null; const say1 = (id, who, text) => ({ keys: ['F'], text, act: () => speak(id, who) });
    if (near(CHIEF, 3)) return S.met ? say1('chief', CHIEF, 'לדבר עם המפקד') : { keys: ['F'], text: 'להכיר את המפקד', sub: 'ולקבל את הטנק והמטוס', act: meet };
    if (near(PILOT1, 3.2)) return !S.met ? { keys: ['F'], text: 'לדבר עם הטייס', act: () => speak('pilot', PILOT1) } : flight.ses() ? null : { keys: ['F'], text: 'לצאת לטיסת קרב', sub: S.flight == null ? 'טבעות, ואז מבנה מעל העיר' : `השיא שלך ${clockOf(S.flight)}`, act: startFlight };
    if (near(TANKER, 3.2)) return S.met && !sup && cars.truck ? { keys: ['F'], text: 'משימת אספקה', sub: 'במשאית הצבאית · ' + fmtMoney(PAY.supply), act: startSupply } : say1('tank', TANKER, 'לדבר עם מפקד הטנקים'); if (near(RANGER, 3)) return say1('range', RANGER, 'לדבר עם אחראי המטווח'); if (near(COOK, 3.4)) return say1('cook', COOK, 'לדבר עם הטבח'); if (near(GUARD, 2.6)) return say1('guard', GUARD, 'לדבר עם השומר'); return null;
  }
  function startFlight() { if (!cars.jet) { toast('המטוס עוד לא על הרחבה', 'info', 'flag'); return; } if (flight.start(cars.jet)) say(LINES.go[0]); }
  function onFlight(e) {
    if (e === 'rings') { const t = flight.ses().t, m = medalLow(FLIGHT_MEDALS, t), was = S.flight == null ? null : medalLow(FLIGHT_MEDALS, S.flight); award('flight', m, was, 'כל הטבעות'); if (S.flight == null || t < S.flight) S.flight = +t.toFixed(1); say(LINES.form[0]); } else if (e === 'form' || e === 'formless') { if (e === 'form') { S.form++; call('economy', 'add', 250, 'airbase:form'); toast(`טיסה במבנה הושלמה · ${fmtMoney(250)}`, 'ok', 'trophy'); sound('win'); say(LINES.formDone[0]); call('goals', 'bump', 'base_form'); ctx.emit('airbase:done', { kind: 'form' }); } flight.stop(); hud.hide(); } else if (e === 'quit') { hud.hide(); toast('הטיסה נגמרה. אפשר לצאת שוב דרך הטייס', 'info', 'flag'); }
  }
  // המרחק שאליו התותח מכוון: המטרה שהכי קרובה למרכז הכוונת (עד 2 מעלות), ואם אין, 95 מ'. התיקון לנפילת הפגז בהתאם
  let aimed = null;
  function aimAt(cam) {
    const e = cam.matrixWorld.elements, dx = -e[8], dy = -e[9], dz = -e[10]; let D = 95, best = 0.035;
    for (const t of range.targets()) { if (!t.up) continue; const x = t.x - e[12], y = t.y - e[13], z = t.z - e[14], l = x * dx + y * dy + z * dz; if (l < 12) continue; const o = Math.hypot(x - dx * l, y - dy * l, z - dz * l) / l; if (o < best) { best = o; D = l; } }
    aimed = P.vid; call('vehicles', 'aimAt', P.vid, D, (9.81 * Math.max(10, D - 9)) / (2 * 190 * 190)); return D;
  }
  const api = {
    S, range, course, flight, status: () => ({ ok: S.met, ...S, run: course.run() ? { ...course.run() } : null, round: range.round(), flying: flight.ses() ? { phase: flight.ses().phase, i: flight.ses().i, hold: flight.ses().hold } : null, sup: sup ? { ...sup } : null }), canFire: inRange, inRange, busy: () => flight.busy() || !!sup || !!course.run(),
    mount() { range.build(); course.build(); call('render', 'add', range.group); call('render', 'add', course.group); }, startFlight, startSupply, meet,
    leave() { prompt(null); range.reset(); if (course.run()) course.stop(); if (!flight.ses()) hud.hide(); hud.cross(null); },
    step(dt, d) {
      tick++; const inp = ctx.input; if (talk && (talk.t -= dt) <= 0) next(); if (talk && people()) people().face(talk.who, P.x, P.z, POSE.TALK); else if (hold !== -1 && people() && tick % 30 === 0) { for (const i of [CHIEF, TANKER, PILOT1, RANGER, COOK, GUARD]) if (!near(i, 4)) people().rest(i); }
      if (tick % 40 === 0) { const n = Object.values(cars).filter(Boolean).length; if (n !== locks || !S.met) { locks = n; lock(); } }
      const fe = flight.step(dt, P); if (fe) onFlight(fe); stepSupply(dt);
      if (d < 3 && inBase(P.x, P.z) && P.y < BASE.y + 20 && !S.seen) { S.seen = true; ctx.emit('airbase:visited', {}); call('goals', 'mark', 'places', 'hill_base'); toast('בסיס הגבעה · המפקד מחכה ליד המפקדה', 'info', 'flag', 6500); }
      const tank = P.type === 'army_tank';
      if (d < 260) {
        range.step(dt); const fire = tank && !busyUi() && (click || inp.pressed('action')); if (fire) { const r = range.fire(P.vid); if (typeof r === 'string' && r) toast(r, 'warn', 'flag', 2600); if (r === true || inRange()) inp.consume('action'); } click = false;
        const o = range.over(); if (o) { const m = medalHigh(RANGE_MEDALS, o.hits), was = S.range == null ? null : medalHigh(RANGE_MEDALS, S.range); if (o.hits > 0) award('range', m, was, 'סבב הושלם'); if (S.range == null || o.hits > S.range) S.range = o.hits; toast(`${o.hits} פגיעות ב-${o.shots} יריות`, 'info', 'flag', 5000); say(LINES[m < 2 ? 'rangeGood' : 'rangeOk'][0]); hud.hide(); }
        const c = course.step(dt, P, tank); if (c) { if (c.start) { say(LINES.course[0]); sound('go'); } else if (c.gate) sound('coin', { volume: 0.6 }); else if (c.done) { const m = medalLow(COURSE_MEDALS, c.t), was = S.course == null ? null : medalLow(COURSE_MEDALS, S.course), rec = S.course == null || c.t < S.course; award('course', m, was, 'המסלול הושלם'); toast(`${clockOf(c.t)}${rec ? ' · שיא חדש' : ' · השיא שלך ' + clockOf(S.course)}`, 'ok', 'flag', 6500); if (rec) S.course = +c.t.toFixed(1); say(LINES[m === 0 ? 'gold' : 'done'][0]); hud.hide(); } else if (c.quit) hud.hide(); }
      } else click = false;
      if (tick % 6 === 0) {
        const r = range.round(), q = course.run(), f = flight.hud(); if (f) hud.show(...f); else if (q) hud.show('מסלול המכשולים', clockOf(q.t), `שער ${q.i} מתוך 15${S.course ? ' · שיא ' + clockOf(S.course) : ''}`); else if (r) hud.show('המטווח', Math.max(0, Math.ceil(r.t)) + ' שנ׳', `${r.hits} פגיעות · ${r.shots} יריות`); else if (sup && P.type === 'army_truck' && sup.d < 40) hud.show('אספקה', sup.t > 0 ? 'מעמיסים…' : sup.st === 'go' ? 'לעצור בסימון' : 'לפרוק', sup.st === 'go' ? DEPOT.name : 'סככת הטנקים'); else hud.hide();
        const T = flight.target(), key = T ? T.label : ''; if (T) call('ui', 'setMarker', 'air', { x: T.x, y: T.y, z: T.z, label: T.label, kind: 'mission', icon: 'target' }); else if (mk) call('ui', 'removeMarker', 'air'); mk = key;
      }
      if (tick % 6 === 0 || inp.pressed('action')) { const b = busyUi(), g = b || d > 0 ? null : find(); prompt(g ? { keys: g.keys, text: g.text, sub: g.sub } : tank && !b && inRange() && !range.round() ? { keys: ['F'], text: 'לירות', sub: 'או לחיצה בעכבר · מכוונים במבט' } : null); if (g && inp.pressed('action')) { inp.consume('action'); g.act(); prompt(null); } }
      prevTank = tank; void prevTank; void hold; void HQ; void MESS;
    },
    frame(dt, cam) {
      const d = dist(), v = d < 240; if (range.group.visible !== v) range.group.visible = v; if (course.group.visible !== v) course.group.visible = v; if (v) range.frame(); flight.frame(dt, cam);
      if (P.type === 'army_tank' && inRange() && cam) { const m = call('vehicles', 'muzzle', P.vid); if (m) { const R = aimAt(cam); V3.x = m.x + m.dx * R; V3.y = m.y + m.dy * R - 1.2; V3.z = m.z + m.dz * R; const e = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements, x = e[0] * V3.x + e[4] * V3.y + e[8] * V3.z + e[12], y = e[1] * V3.x + e[5] * V3.y + e[9] * V3.z + e[13], z = e[2] * V3.x + e[6] * V3.y + e[10] * V3.z + e[14]; if (z < -1) hud.cross((0.5 + (p[0] * x) / -z / 2) * innerWidth, (0.5 - (p[5] * y) / -z / 2) * innerHeight, !range.ready()); else hud.cross(null); } } else { hud.cross(null); if (aimed) { call('vehicles', 'aimAt', aimed, 0); aimed = null; } }
    },
    save: () => ({ met: S.met, course: S.course, range: S.range, flight: S.flight, form: S.form, supply: S.supply, seen: S.seen }), load(o) { o = o && typeof o === 'object' ? o : {}; const n = (v) => (Number.isFinite(v) ? v : null); Object.assign(S, { met: !!o.met, seen: !!o.seen, course: n(o.course), range: n(o.range), flight: n(o.flight), form: n(o.form) || 0, supply: n(o.supply) || 0 }); sup = null; flight.stop(); locks = -1; },
    dispose() { if (typeof window !== 'undefined') window.removeEventListener('mousedown', md); range.dispose(); course.group.removeFromParent(); flight.dispose(); hud.dispose(); },
  };
  return api;
}
const V3 = { x: 0, y: 0, z: 0 };
