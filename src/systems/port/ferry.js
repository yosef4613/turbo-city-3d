// המעבורת לאי (r5-port): עולים בנהיגה או ברגל, מפליגים, ויורדים בצד השני. נקרא מ-port/index.js; ההפלגה עצמה — fleet.js.
// הסיפון הוא קרקע אמיתית שזזה (shared/ferry.js · deckHeight, דרך world.deckAt ופיזיקת הרכבים): כשהיא עוגנת נוסעים ומהלכים עליו
// רגיל; בהפלגה הרכבים קשורים למקומם (vehicles.carry), ויוסף — ברכב או ברגל — זז איתה (player.drift). אפשר לצאת מהרכב וללכת.
// מכוניות העיר: נתיב אחד על הסיפון (עד 4), תור של עד 3 בכל מזח. מכונית שעוברת בכביש ליד המזח פונה אל התור, ואחרי הירידה חוזרת
// להיות תנועה רגילה. רחוק מהשחקן — חישוב בלבד, בלי רכבים.
// מהמשחק הקודם (074zf_ferry.js): ‎₪90 / ‎₪40, F לדילוג, לינה במרינה 00:30–05:30, לא יוצאים כשמישהו באמצע הרמפה.
import { PORT } from '../../shared/portstate.js';
import { FERRY as F, DOCKS, deckToWorld, worldToDeck, deckHeight, sailTime } from '../../shared/ferry.js';
import { ACTIONS } from '../../core/input.js';
import { makeRoute, at, nearS } from './plan.js';
import { rampGeo, gateGeo } from './ferry_mesh.js';

const TYPES = ['sedan', 'hatch', 'compact', 'suv', 'polo', 'wagon', 'pickup', 'crossover', 'minivan', 'jeep'];
const COLORS = [0xe8ecef, 0x1f5fa8, 0xc3271f, 0x2b2f33, 0x9aa3a8, 0x2f7d5b, 0xe0b02a, 0x6d2430];
const POOL = 9, DECK_N = 4, QUEUE_N = 3, GAP = 7.4, REAL = 330, DROP = 400;
const RAMP_T = 2.4;
const SIDE = { A: 'city', B: 'isle' };
const key = (a) => String((ACTIONS[a] || ['KeyF'])[0]).replace(/^Key/, '');
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createFerry(E) {
  const { ctx } = E;
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const V = () => api('vehicles'), P = () => api('player');
  const rng = ctx.rng('ferry');
  const _p = { x: 0, z: 0, h: 0 }, _l = { x: 0, z: 0 }, _w = { x: 0, z: 0 }, pp = {};
  const st = { x: 0, z: 0, h: 0, y: 0, ramp: [0, 0] };           // הסיפון החי (PORT.ferry)
  const cars = [];
  let sh = null, routes = null, routesT = 0, dock = null, phase = 'sail', doneT = 0, near = false, real = false;
  let locked = [], aboard = false, refill = 3, m23 = false, slow = 0, skip = 0, ptxt = '', walls = null, noFare = false, holdWhy = '';
  const stats = { trips: 0, boarded: 0, landed: 0, player: 0, holds: 0, diverted: 0, skipped: 0, paid: 0 };

  // ---------- הדרכים: מהכביש אל המזח והסיפון, ומהסיפון חזרה לכביש ----------
  const laneAt = (x, z, h) => E.nearestLane(x, z, h, 12, ['road']);
  const poseOn = (hit) => { const ln = hit.lane; let i = 1; while (i < ln.cs.length - 1 && ln.cs[i] < hit.s) i++; const t = (hit.s - ln.cs[i - 1]) / (ln.cs[i] - ln.cs[i - 1] || 1); return { x: ln.xs[i - 1] + (ln.xs[i] - ln.xs[i - 1]) * t, z: ln.zs[i - 1] + (ln.zs[i] - ln.zs[i - 1]) * t }; };
  // [x, z, כיוון הנסיעה] ליד המזח: איפה פונים מהכביש, ואיפה חוזרים אליו. hold — שם מחכים שהכביש יתפנה (לפני המדרכה, לא בתוך הכביש)
  const ROAD = { A: { in: [950, 1237.2, -1.714], out: [943, 1241.8, 1.428], mid: [[934, 1236.2, 8]], hold: [929.5, 1233.6] }, B: { in: [511.5, 1839.5, 0.633], out: [508, 1841.5, -2.508], mid: [[521, 1827.6, 9]], hold: [525, 1823] } };
  function buildRoutes() {
    const r = {};
    for (const id of ['A', 'B']) {
      const D = DOCKS[id], sd = D.side, Q = ROAD[id], L = (x, z, k) => { deckToWorld(D, x, z, _w); return k ? [_w.x, _w.z, k] : [_w.x, _w.z]; };
      const base = F.end + 4 + D.W;
      const hi = laneAt(...Q.in), ho = laneAt(...Q.out);
      const deckIn = [L(1.45 * sd, sd * (base - 5), 8), L(1.45 * sd, sd * 34, 10), L(F.laneAI, sd * 23, 10), L(F.laneAI, -sd * 17)];
      const deckOut = [L(F.laneAI, -sd * 17), L(F.laneAI, sd * 23, 10), L(-1.45 * sd, sd * 34, 10), L(-1.45 * sd, sd * (base - 5), 8)];
      const pi = hi && poseOn(hi), po = ho && poseOn(ho);
      const inR = makeRoute(hi ? [[pi.x, pi.z], ...Q.mid, ...deckIn] : [L(1.45 * sd, sd * (base + 4)), ...deckIn], 8);
      const outR = makeRoute(ho ? [...deckOut, ...Q.mid, [po.x, po.z]] : [...deckOut, L(-1.45 * sd, sd * (base + 4))], 8);
      const sAt = (R, x, z) => { const q = L(x, z); return nearS(R, q[0], q[1]); };
      r[id] = { D, sd, inR, outR, hi, ho, base, sQ: sAt(inR, 1.45 * sd, sd * 40), sRamp: sAt(inR, 0, sd * 35.5), sOff: sAt(outR, -1.45 * sd, sd * 38.5), sMerge: nearS(outR, Q.hold[0], Q.hold[1]), cross: id === 'A' && hi ? hi.s + 13 : null, // רק במרינה חוצים את הנתיב הנגדי
        stow: (R, lz) => sAt(R, F.laneAI, lz) };
    }
    return r;
  }
  const opp = (id) => (id === 'A' ? 'B' : 'A');
  // הקירות כשעוגנים (לרכבים): דפנות, טרקלין, שפת המעבר, הקצה שמול הים, והמחסומים
  const rect = (D, x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => { deckToWorld(D, x, z, _w); return [_w.x, _w.z]; });
  const wall = (id, pts, on, h = 2.4) => { const v = V(); if (!v || !v.addStatic) return; if (on) v.addStatic(pts, h, 'ferry:' + id, 1.2); else v.removeStatic('ferry:' + id); };
  function setWalls(D) {
    if (walls) for (const id of walls) V() && V().removeStatic && V().removeStatic('ferry:' + id);
    walls = null;
    if (!D) return;
    walls = [];
    const add = (id, x0, x1, z0, z1, h) => { wall(id, rect(D, x0, x1, z0, z1), true, h); walls.push(id); };
    add('r', 8.2, 8.7, -27.5, 27.5); add('l', -8.7, -8.2, -27.5, 27.5); add('lounge', F.lounge[0], F.lounge[1], -F.lounge[2], F.lounge[2], 7); add('walk', F.walk, F.walk + 0.4, -26.5, 26.5);
    for (const s of [-1, 1]) for (const d of [-1, 1]) add('c' + s + d, d > 0 ? 5.6 : -8.6, d > 0 ? 8.6 : -5.6, s > 0 ? 28.6 : -31, s > 0 ? 31 : -28.6);
    add('sea', -5.6, 5.6, D.side > 0 ? -31.4 : 30.9, D.side > 0 ? -30.9 : 31.4);
  }
  // הקצה שמול המזח: סגור לרכבים מהרגע שהרמפה מתחילה לעלות
  const exitWall = (D) => { wall('exit', D && rect(D, -5.6, 5.6, D.side > 0 ? 30.9 : -31.4, D.side > 0 ? 31.4 : -30.9), !!D); };
  // שפות המזחים (city/ferrypier.js): רכב לא גולש מהמזח למים
  function setKerbs() { for (const D of Object.values(DOCKS)) for (const s of [-1, 1]) { const a = F.end + 4.6, b = F.end + 4 + D.W - 6; wall(`kerb${D.id}${s}`, rect(D, s * 3 - 0.1, s * 3 + 0.1, D.side > 0 ? a : -b, D.side > 0 ? b : -a), true, 1.7); } }
  const gate = { A: 0, B: 0 }, gateWall = { A: false, B: false }; // 0 סגור, 1 פתוח
  function setGate(id, open, dt) {
    gate[id] += Math.max(-dt / 1.6, Math.min(dt / 1.6, (open ? 1 : 0) - gate[id]));
    const want = gate[id] < 0.5 && real;
    if (want !== gateWall[id]) { gateWall[id] = want; wall('gate' + id, rect(DOCKS[id], -3.1, 3.1, DOCKS[id].side > 0 ? 36.2 : -36.6, DOCKS[id].side > 0 ? 36.6 : -36.2), want); }
  }

  // ---------- המכוניות ----------
  const free = () => cars.find((c) => c.st === 'free');
  const count = (f) => { let n = 0; for (const c of cars) if (f(c)) n++; return n; };
  const queued = (id) => count((c) => c.st === 'in' && c.side === id && c.stow == null);
  const onDeck = () => count((c) => c.st === 'deck');
  function drop(c, keep) { if (c.vid && V()) { if (keep) V().carry(c.vid, null); else V().despawn(c.vid); } c.vid = null; c.st = 'free'; c.stow = null; }
  function enqueue(id, vid, type, color, s, v) {
    const c = free(); if (!c) return null;
    const R = routes[id];
    c.st = 'in'; c.side = id; c.stow = null; c.vid = vid || null; c.type = type || TYPES[Math.floor(rng.next() * TYPES.length)]; c.color = color ?? COLORS[Math.floor(rng.next() * COLORS.length)];
    c.s = s ?? R.sQ - queued(id) * GAP + GAP; c.v = v || 0; c.w = 0;
    place(c); return c;
  }
  function place(c) { // התנוחה לפי המצב
    if (c.st === 'deck') { deckToWorld(st, F.laneAI, c.lz, _w); c.x = _w.x; c.z = _w.z; c.h = st.h + (c.flip ? Math.PI : 0); return; }
    const R = c.st === 'in' ? routes[c.side].inR : routes[c.side].outR;
    at(R, Math.max(0, c.s - 1.35), _p); const bx = _p.x, bz = _p.z, h0 = _p.h; at(R, Math.min(R.L, c.s + 1.35), _p);
    if (Math.hypot(_p.x - bx, _p.z - bz) > 0.4) c.h = Math.atan2(_p.x - bx, -(_p.z - bz)); else c.h = h0;
    at(R, c.s, _p); c.x = _p.x; c.z = _p.z;
  }
  // המרווח קדימה: רכבי המעבורת, השחקן והרכב שלו, ורכבים אחרים על הסיפון
  const others = [];
  let othersT = 0;
  function scan(dt) { // כל רבע שנייה: הרכבים שאינם שלנו ליד המעבורת והמזחים
    if ((othersT -= dt) > 0) return; othersT = 0.25; others.length = 0;
    const v = V(); if (!v) return;
    for (const o of v.list()) { if (o.driver === 'ai' || cars.some((c) => c.vid === o.id)) continue; const d = dock || st; if ((o.x - d.x) ** 2 + (o.z - d.z) ** 2 < 130 * 130) others.push(o.id); }
  }
  function gapAhead(c) {
    const fx = Math.sin(c.h), fz = -Math.cos(c.h); let g = 1e9;
    const see = (x, z, half, wide) => { const dx = x - c.x, dz = z - c.z, al = dx * fx + dz * fz, la = Math.abs(-dx * fz + dz * fx); if (al > 0.2 && al < 26 && la < wide) g = Math.min(g, al - 2.3 - half); };
    for (const o of cars) if (o !== c && o.st !== 'free' && !(o.st !== c.st && o.st !== 'deck' && c.st !== 'deck' && o.side === c.side && (o.st === 'in') !== (c.st === 'in') && o.stow == null && c.stow == null)) see(o.x, o.z, 2.3, 1.7);
    const v = V();
    for (const id of others) { const o = v.getInto ? v.getInto(id, pp) : v.get(id); if (o) see(o.x, o.z, 2.4, 2.1); }
    if (pl.foot && pl.ok) see(pl.x, pl.z, 0.4, 1.5);
    return g;
  }
  // הנתיב פנוי סביב נקודה: רכב שעומד בה (front/back מ') או מתקרב אליה. force — חיכינו די: רק מי שממש במקום
  function laneClear(lane, s, front, back, force) { const cs = lane && lane.cars; if (cs) for (const c of cs) { const d = s - c.s; if (d > -front && d < (force ? 6 : back) + Math.max(0, c.v || 0) * (force ? 1.2 : 2.2)) return false; } return true; }
  function move(c, dt, stop, R) {
    at(R, Math.min(R.L, c.s + 4), _p);
    let vm = Math.abs(wrap(_p.h - c.h)) > 0.12 ? 3 : 5.5;
    const d = stop - c.s; vm = Math.min(vm, d <= 0 ? 0 : d * 0.55 + 0.12);
    const g = gapAhead(c); if (g < 18) vm = Math.min(vm, Math.max(0, (g - 1.9) * 0.7));
    c.v += Math.max(-4 * dt, Math.min(1.5 * dt, vm - c.v)); if (c.v < 0) c.v = 0;
    c.s = Math.min(c.s + c.v * dt, Math.max(c.s, stop));
    c.w = c.v < 0.08 ? c.w + dt : 0;
    place(c);
  }
  // מכונית שעוברת בכביש ליד המזח — פונה לתור
  let divT = 0;
  function divert(dt) {
    if ((divT -= dt) > 0) return; divT = 0.3;
    for (const id of ['A', 'B']) {
      const R = routes[id];
      if (!R.hi || queued(id) >= QUEUE_N || closed(id) || cars.some((c) => c.st === 'out' && c.side === id && c.s > R.sMerge - 1)) continue; // יורדת חוצה עכשיו
      const cs = R.hi.lane.cars; if (!cs) continue;
      for (const a of cs) {
        if (a.owner !== 'traffic' || a.fleet || a.bus || a.haul || a.kind !== 'car' || a.len > 5.2 || a.ferryNo || a.ghost || a.s < R.hi.s - 5 || a.s > R.hi.s + 2) continue;
        a.ferryNo = true; if (!rng.chance(0.6)) continue;
        let tail = 1e9; for (const c of cars) if (c.st === 'in' && c.side === id && c.stow == null) tail = Math.min(tail, c.s);
        if (tail < 12) continue;
        const { vid, type, color, v, x, z } = a;
        E.dropAgent(a, false);
        enqueue(id, vid, type, color, nearS(R.inR, x, z, 0, 14), v); stats.diverted++;
        return;
      }
    }
  }
  const waits = { A: false, B: false }; // השחקן מחכה ליד המזח
  const closed = (id) => m23 || (id === 'A' && nightNow());
  const nightNow = () => { const t = ctx.clock ? ctx.clock.tod : 12; return t >= F.night[0] && t < F.night[1]; };

  // ---------- ליד המזח ----------
  const pl = { x: 0, z: 0, y: 0, ok: false, foot: true, vid: null, lx: 0, lz: 0, v: 0 };
  function readPlayer() {
    const p = P(), q = p && (p.positionInto ? p.positionInto(pp) : p.position());
    pl.ok = !!(q && Number.isFinite(q.x)); if (!pl.ok) return;
    pl.x = q.x; pl.z = q.z; pl.y = q.y || 0; pl.foot = p.mode() === 'foot'; pl.vid = p.vehicle(); pl.v = Math.abs(q.speed || 0);
    worldToDeck(st, pl.x, pl.z, _l); pl.lx = _l.x; pl.lz = _l.z; vz = Math.abs(pl.lz - lz0) < 2 ? (pl.lz - lz0) * 60 : 0; lz0 = pl.lz;
  }
  let jammed = 0;
  const inDeck = (lx, lz, m) => Math.abs(lz) < F.end - m && lx > F.lounge[1] - 3.4 && lx < 8.4;
  const half = () => { const v = pl.vid && V().get(pl.vid), s = v && V().spec(v.type); return s ? s.len / 2 : 0.4; };
  // השחקן באמצע הרמפה או בדרך אל הסיפון — מחכים לו
  const onRamp = () => { if (!pl.ok || !dock) return false; const a = pl.lz * dock.side, hh = pl.foot ? 0.6 : half(); return Math.abs(pl.lx) < 5 && a > F.end - hh - 0.2 && a < F.end + (pl.v > 1.2 && !pl.foot ? 22 : 7) && Math.abs(pl.y - 2) < 2.5; };
  let vz = 0, lz0 = 0; // המהירות של השחקן לאורך הסיפון
  const leaving = (sd) => vz * sd > (pl.foot ? 1.2 : 0.8) && pl.lz * sd > -8;
  const isAboard = () => pl.ok && pl.y > 0.9 && pl.y < 6 && inDeck(pl.lx, pl.lz, pl.foot ? 0.3 : half());
  const laneBlocked = () => { for (const id of others) { const o = V().get(id); if (!o) continue; worldToDeck(st, o.x, o.z, _l); if (Math.abs(_l.z) < F.end && Math.abs(_l.x - F.laneAI) < 2.3) return true; } return false; };

  // ---------- שחקן עם כרטיס על המזח: לא מחכים לסיבוב שלם ----------
  let rush = null; // המזח שבו הוא מחכה
  const toDock = (id) => (id === 'A' ? 2 : 0); // השלב בצי: 0 — אל האי, 2 — אל המרינה
  function rushStep() {
    const id = !m23 && !aboard && !skip ? ['A', 'B'].find((k) => waits[k] && hasTicket(k)) || null : null;
    if (id !== rush) { rush = id; sh.rush = !!id && !dock; }
    if (!id) return;
    if (dock) {
      if (dock.id === id) { sh.rush = false; return; }
      // עוגנת בצד השני, רחוק מהעין: מי שבדרך מסיים מיד, ויוצאים
      for (const c of cars) if (c.st === 'out' || c.st === 'back') drop(c); else if (c.st === 'in' && c.stow != null) { c.st = 'deck'; c.from = c.side; c.lz = c.stow; c.flip = routes[c.side].sd < 0; c.stow = null; place(c); }
      if (locked.length || cars.some((c) => c.st === 'deck' && c.from !== dock.id)) for (const c of cars) if (c.st === 'deck' && c.from !== dock.id) drop(c);
      lockAll(); setWalls(null); exitWall(null); st.ramp[0] = st.ramp[1] = 0; gate[dock.id] = 0; stats.trips++;
      dock = null; phase = 'sail'; sh.ph = toDock(id); sh.s = 0; sh.t = 0; sh.v = sh.vs = 0; sh.go = false;
    } else if (sh.ph !== toDock(id)) { sh.s = Math.max(0, sh.phases[sh.ph].path.L - sh.s); sh.ph = toDock(id); sh.v = sh.vs = 0; } // רק יצאה: חוזרת אליו באותו קו
    sh.rush = true;
    const L = sh.phases[sh.ph].path.L, far = 470; // מכאן מגיעים בפחות מ-F.wait
    if (L - sh.s > far) sh.s = L - far;
  }

  function dockStep(dt, id) {
    const R = routes[id], sd = R.sd, e = sd > 0 ? 1 : 0;
    doneT += dt;
    const setRamp = (to) => { st.ramp[e] += Math.max(-dt / RAMP_T, Math.min(dt / RAMP_T, to - st.ramp[e])); if (Math.abs(st.ramp[e] - to) > 1e-3) return false; st.ramp[e] = to; return true; };
    if (phase === 'open') { setGate(id, true, dt); if (setRamp(1)) { phase = 'load'; release(); } return; }
    if (phase === 'close') {
      // מישהו נוסע (או הולך) אל היציאה: פותחים שוב, ונותנים לו עוד 14 שנ'
      if (isAboard() && leaving(sd)) { phase = 'open'; doneT = F.dwell - 14; exitWall(null); return; }
      const rampShut = setRamp(0); setGate(id, false, dt);
      if (rampShut && gate[id] <= 0) { lockAll(); setWalls(null); exitWall(null); phase = 'sail'; sh.go = true; stats.trips++; horn(); }
      return;
    }
    // פריקה: מי שעלה בצד השני יורד — הקרוב ליציאה ראשון
    let last = 1e9, moving = false;
    for (const c of cars) { if (c.st === 'out' && c.side === id) { last = Math.min(last, c.s - R.stow(R.outR, c.lz)); if (c.s < R.sOff) moving = true; } if (c.st === 'in' && c.side === id && c.stow != null) moving = true; }
    let next = null, left = 0;
    // המזח חסום (רכב שהשאירו עליו): אחרי דקה וחצי מי שתקוע על הרמפה חוזר למקומו על הסיפון, וממשיכים בלי לפרוק
    const jam = doneT > 90 && cars.some((c) => c.side === id && ((c.st === 'out' && c.s < R.sOff && c.w > 8) || c.st === 'back'));
    if (jam) { for (const c of cars) if (c.st === 'out' && c.side === id && c.s < R.sOff) c.st = 'back'; jammed = doneT; }
    const stop = jammed > 0;
    for (const c of cars) if (c.st === 'back') moving = true; else if (c.st === 'deck' && c.from !== id && !stop) { left++; if (!next || c.lz * sd > next.lz * sd) next = c; }
    if (next && last > 5.5) { next.st = 'out'; next.side = id; next.s = R.stow(R.outR, next.lz); next.v = 0; next.w = 0; next.force = false; moving = true; stats.landed++; }
    // עלייה: כשכל היורדים מחוץ לרמפה, והנתיב של מכוניות העיר פנוי
    const n = count((c) => (c.st === 'deck' && c.from === id) || (c.st === 'in' && c.side === id && c.stow != null));
    const ticketed = pl.ok && pl.foot && hasTicket(id) && isAboard(); onT = ticketed ? onT + dt : 0;
    let canLoad = !stop && !ticketed && !left && !moving && n < DECK_N && doneT < F.dwell + 20 && !laneBlocked();
    if (canLoad) {
      let q = null; for (const c of cars) if (c.st === 'in' && c.side === id && c.stow == null && (!q || c.s > q.s)) q = c;
      if (q && q.s > R.sQ - 9) { q.stow = -sd * 15 + sd * n * GAP; q.tgt = R.stow(R.inR, q.stow); q.w = 0; moving = true; } else canLoad = !!q;
    }
    // יציאה
    holdWhy = '';
    if (doneT < (ticketed && onT > 5 ? Math.min(F.dwell, F.rushDwell) : F.dwell) || moving || left || (canLoad && doneT < F.dwell + 12)) return;
    if (onRamp() || (waits[id] && pl.foot && doneT < F.dwell + 30 && hasTicket(id))) { stats.holds += dt; return; } // בעל כרטיס כבר על המזח — לא יוצאים לו מול העיניים
    if (isAboard()) {
      if (leaving(sd) || (came === id && doneT < F.dwell + 25)) { stats.holds += dt; return; } // בדרך לרדת, או רק הגיע: ממתינים לו
      if ((api('police') && api('police').wanted ? api('police').wanted() : 0) > 0) { holdWhy = 'police'; return; }
      const v = pl.vid && V().get(pl.vid); if (v && v.towing) { holdWhy = 'tow'; return; }
    } else if (m23 ? id === 'B' : id === 'A' && nightNow() && !waits.B) { holdWhy = 'night'; return; } // לנה במרינה — אלא אם השחקן עולה, או מחכה באי
    phase = 'close'; exitWall(dock);
  }
  function horn() { try { const a = api('audio'); if (a && a.play && real) a.play('shipHorn', { x: st.x, z: st.z, volume: 0.8 }); } catch { /* */ } }

  // ---------- ההפלגה ----------
  function lockAll() { // כל רכב שעומד על הסיפון (של השחקן, או כזה שהוא השאיר) — קשור
    locked = [];
    const v = V(); if (!v) return;
    aboard = isAboard();
    if (real) for (const o of v.list()) {
      if (cars.some((c) => c.vid === o.id)) continue;
      worldToDeck(st, o.x, o.z, _l);
      if (Math.abs(_l.z) < F.end + 0.5 && Math.abs(_l.x) < 8.6 && Math.abs((o.y || 0) - 2.5) < 3) locked.push({ id: o.id, lx: _l.x, lz: _l.z, dh: wrap(o.heading - st.h) });
    }
    if (aboard) {
      stats.player++;
      // כרטיס שנקנה מראש (city/rooms/ferry.js): מי שמאזין ל-'ferry:fare' רושם paid, ואנחנו גובים את ההפרש
      const e = { from: SIDE[dock.id], car: !!pl.vid, paid: 0 }; ctx.emit('ferry:fare', e);
      const fare = Math.max(0, (pl.vid ? F.fareCar : F.fareFoot) - (Number(e.paid) || 0)), ec = api('economy');
      noFare = fare > 0 && !(ec && ec.can(fare) && ec.spend(fare, 'ferry') !== false);
      if (!noFare) stats.paid += fare;
      ctx.emit('ferry:depart', { from: dock.id, car: !!pl.vid });
      const t = dock.id === 'A' ? 'מפליגים לאי' : 'מפליגים לעיר';
      toast(noFare ? t + ' · הפעם על חשבון הקברניט' : fare ? `${t} · ₪${fare}` : t + ' · לפי הכרטיס');
    }
  }
  function release() {
    const v = V();
    for (const q of locked) if (v && v.get(q.id)) v.carry(q.id, null);
    locked = [];
    if (aboard) { ctx.emit('ferry:arrived', { at: dock.id, car: !!pl.vid }); toast(dock.id === 'A' ? 'הגעתם למרינה — אפשר לרדת' : 'הגעתם לאי — אפשר לרדת'); }
    aboard = false; PORT.onFerry = false;
  }
  try { ctx.on('core:loaded', () => { ptxt = ''; }); } catch { /* */ } // הטעינה מנקה את ההנחיות: שולחים שוב
  let onT = 0; // כמה זמן בעל הכרטיס כבר על הסיפון
  const hasTicket = (id) => { try { const t = ctx.api('city').rooms().mem('ferry').ticket; return !!t && (!id || t.from === SIDE[id]); } catch { return false; } }; // נקנה בקופה (city/rooms/ferry_link.js)
  const toast = (t) => { try { const u = api('ui'); if (u) u.toast(t, { kind: 'info', icon: 'anchor', ms: 3200 }); } catch { /* */ } };
  function prompt(h) { const k = h ? (h.keys || []).join() + h.text + (h.sub || '') : ''; if (k === ptxt) return; ptxt = k; try { const u = api('ui'); if (u && u.prompt) u.prompt(h || null); } catch { /* */ } }
  function missionF() { const M = api('missions'), a = M && M.active ? M.active() : null; if (!a) return false; if (a.type === 'talk' || a.intro || a.quiet) return true; return typeof a.objective === 'string' && /^F[ \u2009—-]/.test(a.objective) && (!a.target || !Number.isFinite(a.target.x) || Math.hypot(a.target.x - pl.x, a.target.z - pl.z) < 40); }
  const eta = (id) => { // שניות עד העגינה הבאה במזח
    const D = 5 + RAMP_T, ph = sh.phases[sh.ph], sail = sailTime(sh.phases[0].path.L) + 14;
    if (dock) return dock.id === id ? 0 : Math.max(0, F.dwell - doneT) + sail + D;
    if (!ph.path) return 0; // עוד לא היה צעד
    const rem = sailTime(ph.path.L - sh.s, sh.rush) + (sh.rush ? 1 : 0), to = ph.astern ? 'A' : 'B';
    return to === id ? rem : rem + F.dwell + sail + D;
  };
  const left = () => (came === dock.id ? F.dwell + 25 : onT > 0 ? Math.min(F.dwell, Math.max(F.rushDwell, doneT + 5 - onT)) : F.dwell) - doneT;
  const rnd = (s) => Math.max(5, Math.round(s / 5) * 5);
  let hudN = 0;
  function hud() {
    // הטקסט — שש פעמים בשנייה; הלחיצה על F (דילוג) — בכל צעד
    const sail = aboard && !dock && !skip, hit = sail && ctx.input.pressed('action') && !missionF() && sailTime(sh.phases[sh.ph].path.L - sh.s) > 20;
    if (hit) skip = 1;
    if (++hudN < 10) return;
    hudN = 0;
    waits.A = waits.B = false;
    if (!pl.ok || !near || missionF()) { prompt(null); return; }
    if (aboard && !dock) {
      const ph = sh.phases[sh.ph], rem = sailTime(ph.path.L - sh.s);
      if (rem > 20 && !skip) prompt({ keys: [key('action')], text: 'לדלג על ההפלגה', sub: (ph.astern ? 'אל העיר' : 'אל האי') + ` · עוד ${rnd(rem)} שנ׳` + (pl.vid ? ` · ${key('use')} — לצאת אל הסיפון` : '') }); else prompt(null);
      return;
    }
    const v = !pl.foot, here = dock && isAboard() ? dock.id : Math.hypot(pl.x - DOCKS.A.x, pl.z - DOCKS.A.z) < Math.hypot(pl.x - DOCKS.B.x, pl.z - DOCKS.B.z) ? 'A' : 'B', ticket = !v && hasTicket(here), fare = v ? `₪${F.fareCar} עם הרכב` : ticket ? 'יש לך כרטיס' : `₪${F.fareFoot}, משלמים כשיוצאים`;
    if (dock && isAboard()) {
      if (phase === 'close' || phase === 'open') { prompt(null); return; }
      const why = { police: ['המעבורת לא יוצאת בזמן מרדף', 'קודם נפטרים מהמשטרה'], tow: ['אי אפשר להפליג עם גרר', 'משחררים אותו או יורדים'] }[holdWhy];
      prompt(why ? { keys: [], text: why[0], sub: why[1] } : arrived(dock.id) ? null : { keys: [], text: left() > 0 ? `יוצאים בעוד ${rnd(left())} שנ׳` : 'יוצאים מיד', sub: `${dock.id === 'A' ? 'אל האי' : 'אל העיר'} · ${fare}` });
      return;
    }
    for (const id of ['A', 'B']) {
      const D = DOCKS[id]; worldToDeck(D, pl.x, pl.z, _l);
      const a = _l.z * D.side, zone = Math.abs(_l.x) < 7 && a > 30 && a < F.end + 4 + D.W + 13;
      waits[id] = zone;
      if (!zone) continue;
      const to = id === 'A' ? 'המעבורת לאי' : 'המעבורת לעיר';
      if (m23) prompt({ keys: [], text: 'המעבורת לא מפליגה בסערה', sub: '' });
      else if (closed(id) && dock && dock.id === id) prompt({ keys: [], text: to + ' יוצאת גם בלילה למי שעולה', sub: `נוסעים אל הסיפון · ${fare}` });
      else if (dock && dock.id === id && phase !== 'close') prompt({ keys: [], text: v ? to + ' — נוסעים אל הסיפון' : to + ' — עולים לסיפון', sub: (doneT < F.dwell ? `יוצאת בעוד ${rnd(F.dwell - doneT)} שנ׳` : 'יוצאת מיד') + ` · ${fare}` });
      else { const t = eta(id) + RAMP_T; prompt({ keys: [], text: `${to} · עולים בעוד ${rnd(t)} שנ׳`, sub: `יוצאת בעוד ${rnd(t + F.dwell)} שנ׳ · ${fare}` }); }
      return;
    }
    prompt(null);
  }
  let came = null; // הצד שאליו השחקן הגיע עכשיו: לא מציגים "יוצאים בעוד" לפני שהספיק לרדת
  const arrived = (id) => came === id && doneT < 40;

  // ---------- צעד ----------
  function follow(dt, x0, z0, h0) { // הסיפון זז מ-(x0,z0,h0) אל st: מזיזים את מי שעליו
    const v = V(), jump = Math.hypot(st.x - x0, st.z - z0) > 4;
    if (v) for (let i = locked.length - 1; i >= 0; i--) {
      const q = locked[i], o = v.getInto ? v.getInto(q.id, pp) : v.get(q.id);
      if (o) { deckToWorld({ x: x0, z: z0, h: h0 }, q.lx, q.lz, _w); if (Math.hypot(o.x - _w.x, o.z - _w.z) > 6) { v.carry(q.id, null); locked.splice(i, 1); continue; } } // הוזז מבחוץ (משימה, מוסך)
      else { locked.splice(i, 1); continue; }
      deckToWorld(st, q.lx, q.lz, _w);
      _c.x = _w.x; _c.z = _w.z; _c.heading = st.h + q.dh; _c.speed = 0;
      v.carry(q.id, _c, dt);
    }
    if (aboard && pl.ok) {
      worldToDeck({ x: x0, z: z0, h: h0 }, pl.x, pl.z, _l);
      if (Math.abs(_l.z) > F.end + 2 || Math.abs(_l.x) > 9.5) { aboard = false; PORT.onFerry = false; return; } // הועבר למקום אחר
      deckToWorld(st, _l.x, _l.z, _w);
      const p = P(); if (p.drift) p.drift(_w.x - pl.x, _w.z - pl.z, wrap(st.h - h0), jump);
    }
  }
  const _c = { x: 0, z: 0, heading: 0, speed: 0 };
  let skipT = 0;
  function skipStep(dt) {
    const u = api('ui');
    if (skip === 1) { try { u.fade(true, 350); } catch { /* */ } skip = 2; skipT = 0; return; }
    skipT += dt;
    if (skip === 2 && skipT > 0.45) { const L = sh.phases[sh.ph].path.L; sh.s = Math.max(sh.s, L - 26); sh.v = sh.vs = 2.2; skip = 3; stats.skipped++; } else if (skip === 3 && skipT > 0.9) { try { u.fade(false, 500); } catch { /* */ } skip = 0; }
  }
  function update(dt, f) {
    if (!sh) { sh = (PORT.fleet || []).find((s) => s.kind === 'carferry') || null; if (!sh) return; for (let i = 0; i < POOL; i++) cars.push({ i, st: 'free', side: 'A', stow: null, vid: null, type: 'sedan', color: 0, s: 0, v: 0, x: 0, z: 0, h: 0, lz: 0, w: 0, from: 'A', flip: false, kind: 'car', len: 4.6, wid: 1.9, hgt: 1.5, wb: 2.7, far: false, partMask: 0, _q: 0, force: false, tgt: 0 }); st.x = sh.x; st.z = sh.z; st.h = sh.h; }
    if (!routes) { if ((routesT -= dt) > 0) return; routesT = 1; routes = buildRoutes(); setKerbs(); for (const id of ['A', 'B']) for (let i = 0; i < 2; i++) enqueue(id); }
    const x0 = st.x, z0 = st.z, h0 = st.h;
    const ph = sh.phases[sh.ph], d = Math.min(Math.hypot(f.x - sh.x, f.z - sh.z), Math.hypot(f.x - DOCKS.A.x, f.z - DOCKS.A.z), Math.hypot(f.x - DOCKS.B.x, f.z - DOCKS.B.z));
    near = d < 700; real = d < REAL || (real && d < DROP);
    st.x = sh.x; st.z = sh.z; st.h = sh.h; st.y = near ? 0.05 * Math.min(1, sh.vs / 3) * Math.sin(E.now() * 0.8) : 0; sh.bobY = st.y;
    const live = !sh.hide && near;
    PORT.ferry = live ? st : null;
    if ((slow -= dt) <= 0) { slow = 1; missionCheck(f); if ((refill -= 1) <= 0) { refill = 9; for (const id of ['A', 'B']) { const D = DOCKS[id]; if (!closed(id) && queued(id) < QUEUE_N && free() && rng.chance(0.55) && routes && (!real || (Math.hypot(f.x - D.base[0], f.z - D.base[1]) > 70 && !E.visible(D.base[0], D.base[1])))) enqueue(id); } } }
    if (sh.hide) { prompt(null); return; }
    const dk = ph.ferry ? DOCKS[ph.ferry] : null;
    if (dk !== dock) {
      dock = dk; doneT = 0; jammed = 0;
      if (dock) { sh.go = false; phase = 'open'; came = aboard ? dock.id : null; if (near) setWalls(dock); } else { phase = 'sail'; sh.go = false; }
    }
    if (!near) { farStep(dt); return; }
    if (dock && !walls) setWalls(dock);
    readPlayer();
    PORT.onFerry = aboard && !dock;
    if (!dock) follow(dt, x0, z0, h0);
    else if (phase === 'open' && (locked.length || aboard)) follow(dt, x0, z0, h0);
    scan(dt);
    if (skip) skipStep(dt);
    rushStep();
    if (dock) dockStep(dt, dock.id);
    for (const id of ['A', 'B']) if (!dock || dock.id !== id) setGate(id, false, dt);
    if (real) divert(dt);
    // המכוניות
    for (const id of ['A', 'B']) { let k = 0; const R = routes[id]; for (;;) { let q = null; for (const c of cars) if (c.st === 'in' && c.side === id && c.stow == null && c._q !== tick && (!q || c.s > q.s)) q = c; if (!q) break; q._q = tick; move(q, dt, R.sQ - k++ * GAP, R.inR); } }
    tick++;
    for (const c of cars) {
      if (c.st === 'in' && c.stow != null) {
        const R = routes[c.side]; move(c, dt, c.tgt, R.inR);
        if (c.s > c.tgt - 0.06 && c.v < 0.12) { c.st = 'deck'; c.from = c.side; c.lz = c.stow; c.flip = R.sd < 0; c.stow = null; c.v = 0; stats.boarded++; place(c); }
      } else if (c.st === 'out') {
        const R = routes[c.side]; let stop = R.outR.L;
        if (c.w > 14) c.force = true; // לא מחכים לנצח לכביש עמוס
        if (R.ho && c.s < R.sMerge + 0.4 && !(!cars.some((o) => o.st === 'in' && o.side === c.side && o.s < 26) && laneClear(R.ho.lane, R.ho.s, c.force ? 5 : 12, 18, c.force) && (R.cross == null || laneClear(R.hi.lane, R.cross, 5, 16, c.force)))) stop = R.sMerge;
        move(c, dt, stop, R.outR);
        if (c.s >= R.outR.L - 0.08) { toRoad(c, R); continue; }
      } else if (c.st === 'back') { // ברוורס אל המקום
        const R = routes[c.side], s = R.stow(R.outR, c.lz); c.s = Math.max(s, c.s - 1.8 * dt); c.v = 0; place(c);
        if (c.s <= s) { c.st = 'deck'; place(c); }
      } else if (c.st === 'deck') place(c);
      if (c.st !== 'free') body(c, f, dt);
    }
    hud();
  }
  let tick = 1;
  function body(c, f, dt) {
    const v = V(), d2 = (c.x - f.x) ** 2 + (c.z - f.z) ** 2;
    if (c.vid && !v.get(c.vid)) c.vid = null;
    if (c.vid && d2 > DROP * DROP) { v.despawn(c.vid); c.vid = null; }
    if (!c.vid && d2 < REAL * REAL) c.vid = v.spawn(c.type, { x: c.x, z: c.z, heading: c.h }, { driver: 'ai', color: c.color }) || null;
    if (c.vid) { _c.x = c.x; _c.z = c.z; _c.heading = c.h; _c.speed = c.st === 'deck' ? 0 : c.v; v.carry(c.vid, _c, dt); }
  }
  function toRoad(c, R) {
    const v = V();
    if (!c.vid || !R.ho) { drop(c); return; }
    v.carry(c.vid, null);
    const a = E.adopt(c.vid, c.type, R.ho.lane, R.ho.s, { owner: 'traffic', color: c.color });
    a.x = c.x; a.z = c.z; a.h = c.h; a.v = c.v; a.vT = Math.max(2, c.v); a.ferryNo = true;
    if (a.lane) E.drv.rebuildPath(a);
    c.vid = null; c.st = 'free';
  }
  // רחוק: בלי רכבים ובלי תנועה — רק מי נמצא איפה
  let farN = 0;
  function farStep(dt) {
    if (walls) setWalls(null);
    if (locked.length || aboard) { const v = V(); for (const q of locked) if (v.get(q.id)) { v.carry(q.id, null); if (v.respawnNear) v.respawnNear(q.id, { x: DOCKS.A.base[0] + 22, z: DOCKS.A.base[1] + 6 }); } locked = []; /* רכב שנשאר על הסיפון — מחכה בכביש ליד המזח של המרינה */ aboard = false; PORT.onFerry = false; }
    if (ptxt) prompt(null);
    if (skip) { try { api('ui').fade(false, 200); } catch { /* */ } skip = 0; }
    for (const id of ['A', 'B']) { gate[id] = 0; if (gateWall[id]) { gateWall[id] = false; wall('gate' + id, null, false); } }
    for (const c of cars) { if (c.vid) { V().despawn(c.vid); c.vid = null; } if (c.st === 'out' || c.st === 'back') c.st = 'free'; else if (c.st === 'in' && c.stow != null) { c.st = 'deck'; c.from = c.side; c.lz = c.stow; c.flip = routes[c.side].sd < 0; c.stow = null; } }
    st.ramp[0] = st.ramp[1] = 0;
    if (!dock) return;
    doneT += dt; farN = (farN + 1) & 31; if (farN) return;
    const id = dock.id, sd = dock.side;
    if (doneT > 14) for (const c of cars) if (c.st === 'deck' && c.from !== id) { c.st = 'free'; stats.landed++; }
    if (doneT > 30) { let n = count((c) => c.st === 'deck' && c.from === id); for (const c of cars) if (n < DECK_N && c.st === 'in' && c.side === id) { c.st = 'deck'; c.from = id; c.lz = -sd * 15 + sd * n++ * GAP; c.flip = sd < 0; c.stow = null; stats.boarded++; } }
    phase = 'load';
    if (doneT > F.dwell && !(closed(id) && id === 'A')) { sh.go = true; stats.trips++; }
  }
  // הסערה של m23: המעבורת לא מפליגה, והמזחים פנויים לסירה — היא במעגן המוגן, מחוץ לעין
  function missionCheck(f) {
    const M = api('missions'), a = M && M.active ? M.active() : null, on = !!(a && a.id === 'm23');
    m23 = on;
    const out = on && a.stepId === 'm23.s2' && a.phase === 'basin'; // הסירה יוצאת עכשיו מהמרינה (גם בניסיון חוזר): המעבורת לא חוסמת את הדרך, גם אם רואים אותה
    const seen = (x, z) => Math.hypot(f.x - x, f.z - z) < 160 || (Math.hypot(f.x - x, f.z - z) < 900 && E.visible(x, z));
    if (on && !sh.hide && !aboard && (out || !seen(sh.x, sh.z))) { farStep(0); for (const c of cars) if (c.st !== 'free') drop(c); sh.hide = true; sh.phases[sh.ph].kind === 'move' && (sh.s = 0); setWalls(null); PORT.ferry = null; } else if (!on && sh.hide && !seen(DOCKS.A.x, DOCKS.A.z)) { sh.hide = false; sh.ph = 3; sh.s = 0; sh.t = 0; sh.v = sh.vs = 0; sh.x = DOCKS.A.x; sh.z = DOCKS.A.z; sh.h = DOCKS.A.h; dock = null; }
  }

  // ---------- ציור: הרמפות והמחסומים (בשכבה המשותפת — בלי קריאות ציור) ----------
  let ids = null;
  const T = { q: null };
  const extra = {
    active: (d2) => !!sh && !sh.hide && (d2(sh.x, sh.z) < 800 * 800 || d2(DOCKS.A.end[0], DOCKS.A.end[1]) < 500 * 500 || d2(DOCKS.B.end[0], DOCKS.B.end[1]) < 500 * 500),
    draw(K) {
      if (!sh || sh.hide || !extra.active(K.d2)) return;
      if (!ids) { const r = rampGeo(), g = gateGeo(); ids = { ramp: K.F.shape([{ g: r }]), gate: K.F.shape([{ g }]) }; r.dispose(); g.dispose(); T.a = new K.M4(); T.b = new K.M4(); return; }
      if (sh.obj && sh.obj.visible) {
        sh.obj.updateMatrix();
        for (const s of [0, 1]) { const k = st.ramp[s], e = k * k * (3 - 2 * k), up = 1.2 + (-0.066 - 1.2) * e; T.a.makeRotationX(up); if (s) T.a.premultiply(T.b.makeRotationY(Math.PI)); T.a.setPosition(0, F.fb, s ? F.end - 0.1 : -F.end + 0.1); T.a.premultiply(sh.obj.matrix); K.F.put(ids.ramp, T.a); }
      }
      for (const id of ['A', 'B']) { // הזרוע: ציר בצד המזח, עולה כשהמעבורת עוגנת
        const D = DOCKS[id], z = D.side * 36.4; deckToWorld(D, -2.8, z, _w);
        T.a.makeRotationZ(gate[id] * 1.35); T.a.premultiply(T.b.makeRotationY(-D.h)); T.a.setPosition(_w.x, D.deck + 1.0, _w.z); K.F.put(ids.gate, T.a);
      }
    },
  };
  return {
    /** ללוחות ההפלגה (ctx.api('traffic').ferry()): באיזה צד, ובעוד כמה שניות יוצאת ומגיעה */
    status() {
      if (!sh || !routes || sh.hide) return null;
      const id = dock ? dock.id : null, sleep = id === 'A' && nightNow();
      return { side: id ? SIDE[id] : null, docked: !!id, leavesIn: id && !sleep ? Math.max(0, Math.round(F.dwell - doneT)) : null, arrivesIn: { city: Math.round(eta('A')), isle: Math.round(eta('B')) }, night: nightNow() };
    },
    near: () => !sh || !routes || near || aboard || locked.length > 0 || skip > 0, update, extra, cars, st, stats,
    yardCars(out) { for (const c of cars) if (c.vid) out.push(c); },
    state: () => ({ dock: dock ? dock.id : null, phase, t: Math.round(doneT * 10) / 10, x: st.x, z: st.z, h: st.h, ramp: [...st.ramp], gate: { ...gate }, aboard, locked: locked.map((q) => ({ ...q })), m23, hide: !!(sh && sh.hide), hold: holdWhy, cars: cars.filter((c) => c.st !== 'free').map((c) => ({ st: c.st, side: c.side, s: Math.round(c.s * 10) / 10, v: Math.round(c.v * 10) / 10, stow: c.stow, lz: c.lz, x: c.x, z: c.z, h: c.h, vid: c.vid })), stats: { ...stats }, eta: sh && routes ? { A: Math.round(eta('A')), B: Math.round(eta('B')) } : null }),
    routes: () => routes, deckHeight: (x, z) => deckHeight(st, x, z),
    dispose() { PORT.ferry = null; PORT.onFerry = false; for (const c of cars) if (c.vid) { try { V().despawn(c.vid); } catch { /* */ } } },
  };
}
