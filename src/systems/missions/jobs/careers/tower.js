// מגדל הפיקוח (r5-careers) — מהמשחק הקודם: 051_F1_p190 "Tower View" (M-F1-TOWER, G77_TV) ו-039 M-F1-WATCH.
// נכנסים בהליכה בשער המגדל, עולים לתא הבקרה, ונותנים הוראות למטוסים האמיתיים של השדה (traffic/airport/ops.js → atc):
// הם באמת מחכים לאישור, מאטים, עושים סיבוב נוסף, נוסעים לשער שבחרת וממריאים. הכללים והניקוד — tower_logic.js.
// r10 — "אחראי המגדל": חמש משמרות עם גרשון, מנהל השדה, בקשר (s1–s5), ואחריהן התואר; לוח השדה (tower_board.js) עם כל השירותים;
// מסתכלים לכל כיוון, במשקפת ובין נקודות (tower_view.js); והשקפה בלי משמרת: נכנסים בשער כשאין משימה, והשדה עובד לבד.
// המסך — tower_screen.js. מקשים במשמרת: ↑↓ — טיסה · ←→ — הוראה · Enter / F — לתת אותה · WASD / גרירה — להסתכל · גלגלת — משקפת ·
// Z X — הנקודה הקודמת / הבאה · רווח — לעצור את הרחבה · V — נוף נקי. בהשקפה גם החצים מסתכלים, ו-F יורד.
// המצבים הישנים: landing — סדר נחיתות · taxi — הסעה ודחיפה, ציר אחד · special — ערפל, רכב על המסלול ומטוס עם נוסע שצריך רופא.
// טעות = "כמעט אירוע" וקנס; המטוסים עצמם תמיד עוצרים בזמן. שלוש — המשמרת נגמרת.
import { addFx, removeFx, clamp } from '../fx.js';
import { expectedPay } from '../common.js';
import { walkDoor } from '../../../../core/walkdoor.js';
import { createShift } from './tower_logic.js';
import { createBoard, pointsOf, canPrio, priority, SVC_HE } from './tower_board.js';
import { CAB, DOOR, gateMesh, cabMesh, createLook, createCars, leadPlane } from './tower_view.js';
import { createScreen } from './tower_screen.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const TRUCK = { x: 1640, z: 3600 };
const DEF = { ok: 15, wait: 10, near: 80, wrong: 25, miss: 20, idle: 18, maxNear: 3, gap: 45, gapFog: 60, dep: 50, depFog: 60, axis: 320, variants: {}, fail: [] };
const transit = (api) => { try { return api('traffic').transit() || {}; } catch { return {}; } };
const TITLE = 'אחראי המגדל';
const SHIFTS = [{ id: 's1', name: 'יום רגיל' }, { id: 's2', name: 'שעת עומס' }, { id: 's3', name: 'ערפל' }, { id: 's4', name: 'המכלית התקלקלה' }, { id: 's5', name: 'המשמרת הגדולה' }];
const SHORT = [{ id: 'landing', name: 'סדר נחיתות' }, { id: 'taxi', name: 'הסעה ודחיפה' }, { id: 'special', name: 'ערפל' }];
let LIVE = null, memOf = () => ({}), WANT = null; // WANT — { id, up } משמרת שנבחרה מהתא: מתחילה למעלה, בלי לרדת
const mem = () => { const m = memOf() || {}; m.stars = m.stars || {}; return m; };
const nextShift = () => SHIFTS.find((s) => !mem().stars[s.id]) || null;

function makeJob(J) {
  const cfg = { ...DEF, ...(J.data || {}) }, V = (cfg.variants || {})[J.v.id];
  if (!V) return null;
  const intro = V.intro && V.intro.length ? V.intro[Math.floor(J.E.rng().next() * V.intro.length)] : [], up = !!(WANT && WANT.up && WANT.id === J.v.id);
  return {
    ...J.base, start: {}, intro: { kind: 'call', lines: up ? [] : intro },
    steps: [{ id: 'job.tower.s1', type: 'tower_shift', mode: J.v.id, v: V, cfg, name: J.v.name, hello: up ? intro : null, objective: 'מגדל הפיקוח' }],
    reward: { money: expectedPay(J.E, 'tower', { distance: 0, timeLimit: V.time, damage: 0 }, 900) },
    quote: { distance: 1, timeLimit: V.time },
    done: [{ do: V.rich ? 'radio' : 'call', lines: V.done || [] }], fail: { kind: 'call', lines: cfg.fail || [] },
  };
}

const snd = (E, id, v = 0.6) => { try { E.api('audio').play(id, { volume: v }); } catch { /* */ } };
// ---------- עולים לתא ----------
function goUp(M, s, st, E) {
  const P = E.api('player'), U = E.api('ui'), atc = st.atc, watch = !!s.watch, L = atc.layout;
  try { U.fade(true, 250); } catch { /* */ }
  try { if (P.mode() === 'drive') P.exit(true); P.teleport(DOOR.x, DOOR.z - 1.6, 0); } catch { /* */ }
  P.setControlEnabled(false);
  try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* */ }
  st.locked = true; st.on = true; GATE.up = true; dropGate();
  const ground = st.ground = transit(E.api).gsim || null, v = s.v || {};
  if (!watch) {
    atc.start(); st.ran = true;
    if (v.fog) { try { st.wx = E.api('render').weather(); } catch { st.wx = null; } E.weather('fog', 6); }
  }
  st.spots = new Map(); st.cars = createCars(E, L);
  const over = new Map(), board = createBoard({ atc, ground, over });
  if (!watch) {
    st.shift = createShift({
      atc, cfg: s.cfg, v, rng: () => E.rng().next(), ground, board,
      say: (ok) => snd(E, ok ? 'click' : 'notify', ok ? 0.5 : 0.8),
      onTruck: () => { st.go = 0; },
      onEvent: (type, e) => events(M, s, st, E, type, e),
    });
    for (const [k, q] of st.shift.S.extra) over.set(k, q); st.shift.S.extra = over; // מטוס שמחכה למכלית — רואים גם בלוח
  }
  st.cab = cabMesh(E); st.look = createLook(E, st.cab);
  st.look.to({ x: 1900, y: 3, z: 3530, w: 260 }); st.look.step(0, true);
  try { U.closeBrief(); } catch { /* */ } // כרטיס ההוראות יושב במקום של כרטיסי הטיסות (J מחזיר אותו)
  st.seenP = new Map(); st.air = [];
  st.M = {
    shift: st.shift || null, atc, ground, board, points: pointsOf(L), cfg: s.cfg || DEF, v, sel: null, pt: null, spots: st.spots, look: st.look, prio: canPrio(ground),
    items: st.shift ? () => st.shift.active() : () => st.air, shifts: () => shiftList(E),
  };
  st.screen = createScreen(st.M, {
    pick: (it) => pick(st, it, E), cmd: (it, k) => { st.M.sel = it; it.sel = k; fire(M, st, E); },
    point: (p) => goPoint(st, p, E), stand: (q, row) => onStand(st, q, row, E), stop: () => { st.shift.toggleStop(); st.ui = 0; },
    leave: () => { st.leave = true; }, start: (id) => { st.start = id; },
    prio: (row, key) => { const r = priority(ground, row.id, key); st.screen.say(r ? `קודם ${SVC_HE[key] || key} ל${row.name}` : `אין כרגע כלי פנוי ל${row.name}`, !r); snd(E, 'click', 0.4); },
  });
  st.keys = new Set();
  st.kd = (e) => { const t = e.target && e.target.tagName; if (t === 'INPUT' || t === 'TEXTAREA') return; st.keys.add(e.code); if (e.repeat) return; if (e.code === 'KeyZ' || e.code === 'KeyX') cycle(st, e.code === 'KeyX' ? 1 : -1, E); else if (e.code === 'KeyV' && st.screen) st.screen.bare(); else if (e.code === 'Equal' || e.code === 'NumpadAdd') st.look.zoom(1); else if (e.code === 'Minus' || e.code === 'NumpadSubtract') st.look.zoom(-1); };
  st.ku = (e) => st.keys.delete(e.code); st.kb = () => st.keys.clear();
  if (typeof window !== 'undefined') { window.addEventListener('keydown', st.kd); window.addEventListener('keyup', st.ku); window.addEventListener('blur', st.kb); }
  st.phase = 'work';
  st.fx = addFx({ frame: () => { const c = E.api('render').camera(); if (st.screen && c) st.screen.labels(c); } });
  try { U.fade(false, 700); } catch { /* */ }
  if (s.hello && s.hello.length) E.say(M, { kind: 'radio', lines: s.hello });
  E.stepChanged(M);
}
function shiftList(E) {
  const m = mem(), nx = nextShift(); let open = false;
  try { open = (E.api('missions').jobs() || []).some((j) => j.id === 'tower' && j.available); } catch { /* */ }
  return {
    title: !!m.title, list: [...SHIFTS.map((s, i) => ({ ...s, n: i + 1, stars: m.stars[s.id] || 0, next: open && nx && nx.id === s.id, open: open && (!!m.stars[s.id] || (nx && nx.id === s.id)) })), ...(open ? SHORT.map((s) => ({ ...s, name: 'קצרה: ' + s.name, open: true })) : [])],
    note: !open ? 'המשמרות נפתחות בהמשך הסיפור. להסתכל אפשר תמיד.' : m.title ? 'המגדל שלך. כל משמרת פתוחה, ובתוספת שכר.' : 'גרירת עכבר — מסתכלים. גלגלת — משקפת. לחיצה על עמדה או על מטוס — קופצים אליו.',
  };
}
// ---------- הבחירות של השחקן ----------
function pick(st, it, E) { st.M.sel = it; st.M.pt = null; st.held = 0; aimItem(st, it); st.ui = 0; snd(E, 'click', 0.3); }
function goPoint(st, p, E) { if (!p) return; st.M.pt = p.id; st.look.to(p); st.held = 9; st.ui = 0; snd(E, 'click', 0.3); }
function onStand(st, q, row, E) {
  const it = st.M.sel;
  if (!row && st.shift && it && it.req === 'gate' && st.shift.moveTo(it, q)) { st.ui = 0; snd(E, 'click', 0.3); return; } // בוחרים עמדה לנוחת, ישר מהמכ״ם
  goPoint(st, st.M.points.find((p) => p.id === 's:' + q.id) || { id: 's:' + q.id, x: q.x, y: 4, z: q.zNose + 20, w: 60 }, E);
}
function cycle(st, d, E) { const A = st.M.points, i = A.findIndex((p) => p.id === st.M.pt); goPoint(st, A[(i + d + A.length) % A.length] || A[0], E); }
function aimItem(st, it) {
  if (!it) return;
  if (st.aimed !== it) { st.aimed = it; st.aimFn = () => { const c = st.spots.get(it.id), p = it.p; if (c) return { x: c.x, y: 4, z: c.z, w: 34 }; if (p.phase === 'gone') return null; return { x: p.x, y: p.y + 3, z: p.z, w: 46, sky: ['approach', 'flare', 'climb'].includes(p.phase) }; }; }
  st.look.follow(st.aimFn);
}
function fire(M, st, E) {
  const it = st.M.sel;
  if (!it || !it.req || !it.opts[it.sel]) return false;
  st.shift.command(it, it.opts[it.sel]); st.ui = 0;
  E.stepChanged(M);
  return true;
}
// ---------- מה שקורה בשדה, כמו שרואים אותו ----------
function events(M, s, st, E, type, e) {
  const C = st.cars, L = st.atc.layout;
  if (type === 'say') { const q = ((s.v.radio || {})[e] || []); if (q.length) E.say(M, { kind: 'radio', lines: q }); } else if (type === 'debris') { st.crate = C.add('crate', e.p.x, e.p.z, 0.4); st.spots.set(e.id, st.crate); snd(E, 'notify', 0.9); } else if (type === 'sweep') {
    const c = C.add('sweep', e.x + 46, e.z + 64, 0); // מדרך השירות שמדרום למסלול, ובחזרה
    C.drive(c, [[e.x + 34, e.z + 22], [e.x + 9, e.z + 1]], 13, () => { if (st.crate) { C.remove(st.crate); st.crate = null; } C.drive(c, [[e.x - 12, e.z + 4], [e.x - 30, e.z + 26], [e.x - 34, e.z + 66]], 13, () => C.remove(c)); st.clearT = 4.5; });
  } else if (type === 'follow') { st.leads = st.leads || new Map(); const p = e.p, c = C.add('follow', p.nx - 26, p.nz - 16, 1.5 * Math.PI); st.leads.set(e.id, c); } else if (type === 'gate') { const c = st.leads && st.leads.get(e.id); if (c) leadPlane(C, c, e.p); } else if (type === 'broken') { const c = C.add('tanker', e.p.x, e.p.z, Math.PI / 2); st.spots.set(e.id, c); } else if (type === 'tanker') {
    const z = L.taxi.z - L.taxi.w / 2 - 7, to = e.to, w = (to.cls === 'E' || to.cls === 'F' ? 67 : 43) / 2 - 1.5, it = e.it, old = st.spots.get(it.id);
    if (!e.from) return;
    const c = C.add('tanker', e.from.x + 15, z - 3, to.x > e.from.x ? Math.PI / 2 : 1.5 * Math.PI), d = Math.abs(to.x - e.from.x); st.spots.set(it.id, c);
    C.drive(c, [[to.x + w, z - 3], [to.x + w, to.zNose + 26]], Math.max(6, d / Math.max(6, e.sec - 8)), () => { st.parked = (st.parked || []).concat({ c, t: 16 }); });
    if (old) st.parked = (st.parked || []).concat({ c: old, t: 60 });
  }
}
function carsTick(st, dt) {
  st.cars.step(dt);
  if (st.clearT > 0 && (st.clearT -= dt) <= 0) st.shift.swept();
  if (st.parked) st.parked = st.parked.filter((q) => { if ((q.t -= dt) > 0 || q.c.dead) return !q.c.dead; st.cars.remove(q.c); return false; });
}
function truckTick(M, st, E, dt) {
  const T = st.shift.S.truck, V = E.api('vehicles');
  if (!T || !T.on) return;
  if (!st.truck) { st.truck = E.spawnNpc(M, 'apron', { x: TRUCK.x, z: TRUCK.z, heading: 0 }, { driver: 'none' }) || 'none'; st.tp = { x: TRUCK.x, z: TRUCK.z }; const it = st.shift.S.items.find((q) => q.kind === 'truck'); if (it) st.spots.set(it.id, st.tp); }
  const v = st.truck !== 'none' ? V.get(st.truck) : null;
  if (T.told) {
    st.go += dt;
    if (v && st.go < 14) V.setControls(st.truck, { throttle: 0.75, brake: 0, steer: 0, handbrake: 0, boost: 0 });
    const off = v ? v.z < TRUCK.z - 46 : st.go > 6;
    if (off || st.go > 14) {
      if (v) { V.setControls(st.truck, { throttle: 0, brake: 1, steer: 0, handbrake: 1, boost: 0 }); if (!off) V.teleport(st.truck, { x: TRUCK.x, z: TRUCK.z - 48, heading: 0 }); }
      st.shift.truckClear();
    }
  }
  if (v) { st.tp.x = v.x; st.tp.z = v.z; } else if (T.told) st.tp.z = TRUCK.z - st.go * 7;
}
function selectTick(M, st, E, dt) {
  const I = E.input, K = st.keys, X = st.M, list = st.shift.active();
  if (!X.sel || X.sel.done) X.sel = null;
  // הבחירה עוברת לבד רק כשאין מה לעשות בטיסה הנוכחית
  const ask = (it) => it.req && it.hold <= 0, was = X.sel, hot = (it) => it.req === 'truck' || it.req === 'stop';
  if (!X.sel || (!X.sel.req && list.some(ask))) X.sel = list.find(hot) || list.find((it) => ask(it) && it.tag) || list.find(ask) || X.sel || list[0] || null;
  if (!X.sel) return;
  let i = list.indexOf(X.sel), by = false;
  const dn = I.pressed('down') && !K.has('KeyS'), up = I.pressed('up') && !K.has('KeyW');
  if (up || dn) { i = (i + (dn ? 1 : -1) + list.length) % list.length; X.sel = list[i]; by = true; st.ui = 0; snd(E, 'click', 0.3); }
  const it = X.sel, lf = I.pressed('left') && !K.has('KeyA'), rt = I.pressed('right') && !K.has('KeyD');
  if (it.req && it.opts.length > 1 && (lf || rt)) { it.sel = (it.sel + (lf ? 1 : -1) + it.opts.length) % it.opts.length; st.ui = 0; snd(E, 'click', 0.3); }
  if (I.pressed('use')) { I.consume('use'); fire(M, st, E); }
  if (st.shift.rich && I.pressed('handbrake')) { st.shift.toggleStop(); st.ui = 0; }
  // המבט: בחירה של השחקן — מיד; מעבר לבד — רק אם הוא לא מסתכל עכשיו על משהו אחר
  if (st.held > 0) st.held -= dt;
  const V = st.look.V;
  if (by || (V.fn !== st.aimFn || st.aimed !== it ? (V.mode === 'item' ? was !== it || st.aimed !== it : V.free > 7 && !(st.held > 0)) : false)) { aimItem(st, it); X.pt = null; }
}
// בהשקפה: תוויות לכל המטוסים שבתנועה או בעמדה
function airItems(st) {
  const out = [], f = st.atc;
  for (const p of f.live()) {
    if (p.phase === 'gone') continue;
    let it = st.seenP.get(p.id); if (!it) { it = { id: p.id, p, kind: 'arr', name: p.id }; st.seenP.set(p.id, it); }
    const q = f.flight(p); it.name = (q && q.flight) || p.id; it.kind = ['approach', 'flare', 'rollout', 'taxi_in', 'gatewait'].includes(p.phase) ? 'arr' : 'dep'; out.push(it);
  }
  if (st.seenP.size > out.length + 20) { const ok = new Set(out.map((q) => q.id)); for (const k of st.seenP.keys()) if (!ok.has(k)) st.seenP.delete(k); }
  st.air = out; if (st.M.sel && !out.includes(st.M.sel)) st.M.sel = null;
}
function lookTick(st, E, dt, watch) {
  const K = st.keys, I = E.input; let x = (K.has('KeyD') ? 1 : 0) - (K.has('KeyA') ? 1 : 0), y = (K.has('KeyW') ? 1 : 0) - (K.has('KeyS') ? 1 : 0);
  if (watch) { x = x || I.axis('x'); y = y || I.axis('y'); }
  if (x || y) { st.M.pt = null; if (watch) st.M.sel = null; }
  st.look.keys(x, y, dt); st.look.step(dt, false);
}
function down(st, E) {
  if (st.fx) { removeFx(st.fx); st.fx = null; }
  if (st.screen) { st.screen.remove(); st.screen = null; }
  if (st.cab) { st.cab.userData.dispose(); st.cab = null; }
  if (st.cars) { st.cars.dispose(); st.cars = null; }
  if (st.kd && typeof window !== 'undefined') { window.removeEventListener('keydown', st.kd); window.removeEventListener('keyup', st.ku); window.removeEventListener('blur', st.kb); st.kd = null; }
  GATE.up = false;
  if (!st.on) return;
  st.on = false; st.locked = false; E.lockMark(false);
  if (st.ran) { try { st.atc.stop(); } catch { /* */ } st.ran = false; }
  if (st.wx !== undefined) E.weather(st.wx || 'clear', 8);
  const P = E.api('player'), U = E.api('ui');
  try { U.fade(true, 200); } catch { /* */ }
  try { P.cameraCut(null, { jump: true }); } catch { /* */ }
  P.setControlEnabled(true);
  try { U.fade(false, 600); } catch { /* */ }
}

const tower_shift = {
  enter(M, s, st, E) {
    LIVE = { M, s, st, E };
    st.phase = 'go'; st.req = null; st.cfg = s.cfg; st.atc = transit(E.api).atc || null; st.go = 0; st.ui = 0; st.rt = 0; st.endT = 0; st.held = 0;
    const up = WANT && WANT.up && WANT.id === s.mode; WANT = null;
    if (st.atc && up) goUp(M, s, st, E);
  },
  tick(M, s, st, E, dt) {
    if (!st.atc) { E.notify('המגדל סגור כרגע — נסו שוב בעוד רגע', { kind: 'warn' }); return { fail: 'none' }; }
    const p = E.pos();
    if (st.phase === 'go') {
      const near = D(p, DOOR) < 40;
      if (near !== st.near) { st.near = near; E.stepChanged(M); }
      if (p.mode === 'foot' && Math.abs(p.x - DOOR.x) < 1.3 && Math.abs(p.z - DOOR.z) < 1.1) goUp(M, s, st, E);
      return null;
    }
    const sh = st.shift;
    E.lockMark(true); // נעול בכוונה, ומתקדם
    { const P = E.api('player'); if (P.controlEnabled()) P.setControlEnabled(false); }
    if (st.phase === 'end') {   // כרטיס הסיכום
      st.look.step(dt, false); st.cars.step(dt);
      return st.leave || (st.endT += dt) > 14 ? finish(s, st, E) : null;
    }
    sh.step(dt);
    truckTick(M, st, E, dt); carsTick(st, dt);
    selectTick(M, st, E, dt);
    lookTick(st, E, dt, false);
    const n = sh.active().filter((it) => it.req).length;
    if (n > (st.nReq || 0)) snd(E, 'ding', 0.45);
    if (n !== st.nReq) { st.nReq = n; E.stepChanged(M); }
    if ((st.ui -= dt) <= 0 && st.screen) { st.ui = 0.25; st.screen.sync(); }
    if ((st.rt -= dt) <= 0 && st.screen) { st.rt = 0.25; st.screen.radar(sh.S.t); }
    if (sh.S.near >= s.cfg.maxNear) return { fail: 'incidents' };
    if (sh.S.miss >= 8) return { fail: 'asleep' };
    if (sh.S.done || sh.S.t > s.v.time + 240) {
      if (!st.endT) E.flash('סוף המשמרת', 1800);
      if ((st.endT += dt) > 3) {
        if (!sh.rich) return finish(s, st, E);
        st.phase = 'end'; st.endT = 0; st.leave = false; summary(s, st, E); E.stepChanged(M);
      }
    }
    return null;
  },
  wantsInteract: (M, s, st) => st.phase === 'work' || st.phase === 'end',
  interact(M, s, st, E) { if (st.phase === 'end') { st.leave = true; return true; } return st.phase === 'work' ? fire(M, st, E) : false; },
  target(M, s, st) { return st.phase === 'go' ? { ...DOOR, radius: st.near ? 1.5 : 18, label: 'מגדל הפיקוח' } : null; },
  objective(M, s, st) {
    if (st.phase === 'go') return st.near ? 'היכנס ברגל בשער הכחול — מגדל הפיקוח' : 'סע למגדל הפיקוח, ליד החניון של הטרמינל';
    if (st.phase === 'end' || st.shift.S.done) return 'סוף המשמרת';
    const n = st.nReq || 0;
    return n ? `${n === 1 ? 'טיסה אחת מחכה' : n + ' טיסות מחכות'} להוראה · ↑↓ טיסה · ←→ הוראה · F — אשר` : 'עקוב אחרי המטוסים — הבקשה הבאה בדרך';
  },
  timeLeft: () => null,
  exit(M, s, st, E) { LIVE = null; down(st, E); },
};
/** הסיכום של משמרת מהחמש: כוכבים, והתואר אחרי החמישית */
function summary(s, st, E) {
  const R = st.rep = st.shift.report(), m = mem(), had = !!m.title;
  m.stars[s.mode] = Math.max(m.stars[s.mode] || 0, R.stars);
  if (SHIFTS.every((q) => m.stars[q.id])) m.title = true;
  st.won = m.title && !had; st.extra = R.stars * 60 + (st.won ? 2000 : m.title ? 250 : 0);
  const nx = nextShift();
  st.screen.sync(); st.screen.end({
    title: `סוף המשמרת · ${s.name || ''}`, stars: R.stars,
    rows: [['טיסות בזמן', `${R.onTime} / ${R.flights}`], ['שירותים לפני השעה', `${R.svcOk} / ${R.svcAll}`], ['כמעט אירוע', String(R.near)], ['בונוס', `₪${Math.max(0, R.money) + st.extra}`]],
    award: st.won ? `${TITLE} — התואר והכיסא שלך` : '', nextUp: nx ? `המשמרת הבאה: ${nx.name}` : '',
  });
  if (st.won) { snd(E, 'missionPass', 0.8); E.emit('tower:title', { title: TITLE }); }
}
function finish(s, st, E) {
  const S = st.shift.S;
  const dmg = clamp(S.near * 12 + S.wrong * 5 + S.miss * 5, 0, 100);
  st.result = { timeLeft: 0, time: 1, dmg };
  const money = S.money + (st.extra || 0);
  if (money > 0) E.api('economy').add(money, 'job:tower:bonus');
  if (st.won) E.notify(`מעכשיו התואר שלך: ${TITLE}. המגדל פתוח לך תמיד`, { kind: 'ok', ms: 6500, urgent: true });
  else E.notify(`${S.good} אישורים · ${S.near ? S.near + ' כמעט אירוע' : 'בלי אף אירוע'}${S.miss ? ` · ${S.miss} חיכו יותר מדי` : ''} · ${money >= 0 ? 'בונוס' : 'קנסות'} ₪${Math.abs(money)}`, { kind: S.near ? 'warn' : 'ok', ms: 5500, urgent: true });
  E.emit('tower:done', { mode: s.mode, good: S.good, near: S.near, wrong: S.wrong, miss: S.miss, money, flights: st.shift.flightsDone(), stars: st.rep ? st.rep.stars : 0, title: !!mem().title });
  return 'done';
}

// ---------- רק להשקיף: השדה עובד לבד, בקצב המלא (בלי atc.start), כמה שרוצים ----------
const tower_watch = {
  enter(M, s, st, E) { LIVE = { M, s, st, E }; st.atc = transit(E.api).atc || null; st.ui = st.rt = st.t = st.held = 0; if (st.atc) goUp(M, s, st, E); },
  tick(M, s, st, E, dt) {
    if (!st.atc) return 'done';
    E.lockMark(true); st.t += dt;
    { const P = E.api('player'); if (P.controlEnabled()) P.setControlEnabled(false); }
    const I = E.input; if (I.pressed('use')) { I.consume('use'); st.leave = true; }
    if (st.start) { WANT = { id: st.start, up: true, t: 0 }; return 'done'; }
    if (st.leave) return 'done';
    lookTick(st, E, dt, true); st.cars.step(dt);
    if ((st.ui -= dt) <= 0) { st.ui = 0.25; airItems(st); st.screen.sync(); }
    if ((st.rt -= dt) <= 0) { st.rt = 0.25; st.screen.radar(st.t); }
    return null;
  },
  wantsInteract: () => true,
  interact(M, s, st) { st.leave = true; return true; },
  target: () => null, timeLeft: () => null,
  objective: () => 'גרירה / חצים — מסתכלים · גלגלת — משקפת · F — לרדת',
  exit(M, s, st, E) { LIVE = null; down(st, E); },
};
const watchDef = () => ({ id: 'tower:watch', kind: 'license', title: 'מגדל הפיקוח', what: 'ההשקפה', giver: null, chapter: 0, start: {}, police: false, quiet: true, card: false, summary: 'להשקיף על השדה', steps: [{ id: 'tower.watch.s1', type: 'tower_watch', watch: true, objective: 'משקיפים על השדה' }], reward: { money: 0 }, done: [] });

// ---------- השער: עומד תמיד (כשקרובים). נכנסים בו בהליכה, בלי משימה — ומשקיפים ----------
const GATE = { g: null, door: null, t: 0, up: false, title: false };
function dropGate() { if (GATE.g) { GATE.g.userData.dispose(); GATE.g = null; } }
function world(ctx, dt) {
  const api = (id) => ctx.api(id), M = api('missions'), p = api('player').position(); if (!p) return;
  if (WANT && !M.active()) { WANT.t = (WANT.t || 0) + dt; if (WANT.t > 0.2) { const w = WANT; if (!M.startJob('tower')) { WANT = null; try { api('ui').toast('המשמרת לא זמינה כרגע', { kind: 'warn' }); } catch { /* */ } } else if (w === WANT && w.t > 5) WANT = null; } }
  const near = D(p, DOOR);
  if ((GATE.t -= dt) <= 0) {
    GATE.t = 0.5; const title = !!mem().title, want = near < 260 && !GATE.up;
    if (GATE.g && (!want || title !== GATE.title)) dropGate();
    if (want && !GATE.g && transit(api).atc) { GATE.title = title; GATE.g = gateMesh({ api }, title); }
  }
  if (near > 60 || GATE.up || M.active()) { if (GATE.door) GATE.door.step(dt, null); return; }
  if (!GATE.door) GATE.door = walkDoor(ctx, { id: 'control-tower', name: 'מגדל הפיקוח', at: [DOOR.x, DOOR.z - 0.3], out: [0, -1], halfW: 1, y: 3, side: 'enter', cue: true, go: () => { api('missions').start('tower:watch', { def: watchDef(), force: true }); } });
  GATE.door.step(dt, { x: p.x, z: p.z, y: p.y, foot: api('player').mode() === 'foot' });
}

export default {
  id: 'tower', name: 'מגדל הפיקוח', after: 'm12', lic: null, giver: 'rivi', icon: 'pin', color: '#5cd6be',
  get desc() { const n = nextShift(); return mem().title ? `${TITLE} — המגדל שלך. כל משמרת פתוחה, בתוספת שכר.` : `המשמרת הבאה: ${n.name} (${SHIFTS.indexOf(n) + 1} מתוך 5). ואפשר גם רק להשקיף — ברגל, בשער המגדל.`; },
  depot: { x: 2250, z: 3392.5, r: 13, name: 'מגדל הפיקוח', sub: 'F — משמרת · ללכת פנימה — רק להשקיף' },
  data: 'jobs/tower.json',
  quote: [{ distance: 1, timeLimit: 330 }, { distance: 1, timeLimit: 560 }],
  variants: [...SHIFTS, ...SHORT],
  /** המשמרת הבאה בסיפור (או זו שנבחרה בתא); אחרי החמישית — כל המשמרות, בתורנות */
  next(all) { const id = WANT ? WANT.id : (nextShift() || {}).id; return all.find((v) => v.id === id) || null; },
  mem(fn) { memOf = fn; },
  makeJob, world,
  handlers: { tower_shift, tower_watch },
  // לבדיקות (missions.careers())
  debug: () => (LIVE ? { phase: LIVE.st.phase, mode: LIVE.s.mode || 'watch', shift: LIVE.st.shift || null, get sel() { return LIVE && LIVE.st.M ? LIVE.st.M.sel : null; }, set sel(it) { LIVE.st.M.sel = it; }, st: LIVE.st, door: DOOR } : null),
  _mem: mem,
};
