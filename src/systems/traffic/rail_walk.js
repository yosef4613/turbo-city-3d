// הולכים ברכבת באמת (r7-trains): עולים במדרגות אל הרציף, נכנסים בדלת הפתוחה של הרכבת האמיתית, מסתובבים בין הקרונות בזמן הנסיעה,
// יושבים ליד חלון ורואים את העיר עצמה עוברת, ויורדים בכל תחנה. בלי מסך מעבר ובלי כפתור כניסה.
// איך: "מקום עם מפלסים" (shared/volumes.js · field) שזז עם השחקן — floor/move/ray מחושבים מהמידות של התחנה (shared/railstation.js)
// ומהתוכנית של הקרון (plan ב-train_car.js); והקרון שזז לוקח איתו את יוסף ואת המצלמה (player.drift), כמו המעבורת.
// הכול בלי הקצאות: נקודות, תוצאות ושדות קבועים.
import { addVolume, removeVolume } from '../../shared/volumes.js';
import { walkDoor } from '../../core/walkdoor.js';
import { IN, OUT, HALF, STAIR, CROSS } from '../../shared/railstation.js';

const UPS = 0.62, BODY = 1.8, RB = 0.2;          // צעד מותר, גובה הגוף, חצי רוחב הגוף (מהמרכז לכל צד)
const CAR = 1, DOOR = 2, PLAT = 3, STEPS = 4, XING = 5;
const FARE = 12;
const slab = (p, v, lo, hi) => (v > 1e-6 ? (hi - p) / v : v < -1e-6 ? (lo - p) / v : 1e9);
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createRailWalk(R) {
  const { ctx, trains, stations, path: P, KINDS } = R;
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const pl = { x: 0, y: 0, z: 0, heading: 0 }, view = { yaw: 0, pitch: 0, idle: 0 };
  let foot = false, st = null, stI = -1, car = null, seat = null, on = 0, lift = null, liftY = null, kindHere = 0, hint = null, slowT = 0, ride = null, known = '';
  // הקטע של המסילה סביב כל תחנה, להטלה מהירה (בלי לחפש בכל הלולאה)
  for (const S of stations) { const seg = []; for (let s = S.s - 46; s <= S.s + 46; s += 4) { const q = P.at(s, {}); seg.push([q.x, q.z, s]); } S.seg = seg; let r = 60; for (const e of S.plan.exits) r = Math.max(r, Math.hypot(e.x - S.x, e.z - S.z) + e.run + 8); const l = S.plan.link; if (l) r = Math.max(r, Math.hypot(l.x + l.ux * l.L - S.x, l.z + l.uz * l.L - S.z) + 8); S.r2 = r * r; }
  // בקצה המעבר המקורה: דלת שנכנסים בה בהליכה אל הטרמינל או הקניון
  const placeOf = (to) => { const C = ctx.api('city'); return to === 'mall' ? C.mall && C.mall() : C.terminal && C.terminal(); };
  for (const S of stations) { const l = S.plan.link; S.gate = l ? walkDoor(ctx, { id: 'rail-' + l.to, name: l.to === 'mall' ? 'קניון טורבו' : 'נמל התעופה טורבו סיטי', at: [l.x + l.ux * (l.L - 0.9), l.z + l.uz * (l.L - 0.9)], out: [-l.ux, -l.uz], halfW: 1.5, y: l.y, side: 'enter', open: () => true, go: () => { const p = placeOf(l.to); if (p && p.enter) p.enter(); } }) : null; }
  const loc = { ds: 0, lat: 0, tx: 1, tz: 0 };
  function toLine(S, x, z) {
    let bd = 1e9; const G = S.seg;
    for (let i = 0; i < G.length - 1; i++) {
      const a = G[i], b = G[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = x - a[0] - dx * t, pz = z - a[1] - dz * t, d = px * px + pz * pz; if (d < bd) { bd = d; const l = Math.sqrt(l2); loc.tx = dx / l; loc.tz = dz / l; loc.ds = a[2] + (b[2] - a[2]) * t - S.s; loc.lat = px * -loc.tz + pz * loc.tx; }
    }
    return loc;
  }
  const c2 = { lx: 0, lz: 0 };
  const toCar = (u, x, z) => { const c = Math.cos(u.h), s = Math.sin(u.h), dx = x - u.x, dz = z - u.z; c2.lx = dx * c + dz * s; c2.lz = -dx * s + dz * c; return c2; };
  const floorAt = (u, lz) => u.y + u.plan.floor - lz * Math.sin(u.p);

  // ---- מה יש בנקודה (x, z) למי שהרגליים שלו בגובה y: הרצפה הגבוהה ביותר שאפשר לדרוך עליה, והאם משהו חוסם ----
  const pr = { h: -1e9, kind: 0, block: false, u: null, T: null };
  const put = (h, y, kind, thick) => { if (h <= y + UPS) { if (h > pr.h) { pr.h = h; pr.kind = kind; return true; } } else if (h - thick < y + BODY) pr.block = true; return false; };
  function probe(x, z, y) {
    pr.h = -1e9; pr.kind = 0; pr.block = false; pr.u = pr.T = null;
    for (let t = 0; t < trains.length; t++) {
      const T = trains[t]; if (T.near > 90 * 90 && !T.aboard) continue;
      for (let k = 0; k < T.units.length; k++) {
        const u = T.units[k], pn = u.plan; if (!pn || (u.x - x) ** 2 + (u.z - z) ** 2 > 190) continue;
        toCar(u, x, z); const lx = c2.lx, lz = c2.lz, ax = lx < 0 ? -lx : lx; if (ax > 2.3) continue;
        const fl = floorAt(u, lz); if (y > fl + 2.4 || y < fl - 1.6) continue;
        let kd = 0;
        if (lz >= pn.z0 && lz <= pn.z1) {
          if (ax <= pn.hw) { kd = CAR; const B = pn.blocks; for (let i = 0; i < B.length; i++) { const b = B[i]; if (lx > b[0] && lx < b[2] && lz > b[1] && lz < b[3]) { pr.block = true; break; } } }
          else if (lx > 0 && T.at && T.door > 0.6) { const D = pn.doors; for (let i = 0; i < D.length; i++) if (Math.abs(lz - D[i].z) <= D[i].w / 2) kd = DOOR; }
        } else if (ax <= 0.46 && ((pn.gang[0] && lz < pn.z0 && lz > pn.z0 - 0.75) || (pn.gang[1] && lz > pn.z1 && lz < pn.z1 + 0.75))) kd = CAR;
        if (kd && put(fl, y, kd, 0.3)) { pr.u = u; pr.T = T; }
      }
    }
    if (st) {
      const pn = st.plan; if (y > pn.rail - 1.5) {
        toLine(st, x, z); const a = Math.abs(loc.lat);
        if (Math.abs(loc.ds) <= HALF && a >= IN && a <= OUT) { const B = pn.blocks; for (let i = 0; i < B.length; i++) { const b = B[i]; if (Math.abs(loc.ds - b.s) <= b.hs && Math.abs(a - b.lat) <= b.hl) pr.block = true; } put(pn.y, y, PLAT, 1.2); }
        if (pn.cross && loc.ds >= CROSS.s0 && loc.ds <= CROSS.s1 && a < IN) { const i = IN - CROSS.ramp, r = pn.rail + CROSS.y; put(a <= i ? r : r + ((pn.y - r) * (a - i)) / CROSS.ramp, y, XING, 0.5); }
      }
      if (pn.link) { const l = pn.link, dx = x - l.x, dz = z - l.z, t = dx * l.ux + dz * l.uz; if (t > -3 && t < l.L && Math.abs(dz * l.ux - dx * l.uz) <= l.w) put(l.y, y, PLAT, 0.55); }
      for (let k = 0; k < pn.exits.length; k++) {
        const E = pn.exits[k], dx = x - E.x, dz = z - E.z, a = dx * E.ux + dz * E.uz, b = dx * E.nx + dz * E.nz, W = STAIR.w, run = E.run;
        if (a < -run - STAIR.land || a > STAIR.top + STAIR.lift + 0.1 || b < -E.D - 0.4 || b > W + 0.1) continue;
        if (a > STAIR.top) { if (Math.abs(b) < STAIR.lift / 2) pr.block = true; continue; }
        if (a >= -run && a <= 0) { if (b <= 0 && b >= -W) put(E.gy + (E.half * -a) / run, y, STEPS, 0.45); else if (b > 0 && b <= W) put(E.gy + E.half + (E.half * (a + run)) / run, y, STEPS, 0.45); }
        else if (a < -run && Math.abs(b) <= W) put(E.gy + E.half, y, STEPS, 0.3);
        if ((a >= -1.5 && b <= 0) || (a >= 0 && b <= W)) put(E.y, y, PLAT, 0.35);
      }
    }
    return pr;
  }
  let baseH = null;
  const groundH = (x, z) => { const W = baseH || (baseH = ctx.api('world')); return W.raycastGround(x, z); };
  const free = (x, z, y) => { probe(x, z, y); if (pr.block) return false; if (pr.h >= y - 0.9) return true; if (st && y > st.plan.rail - 1.5) return false; const g = groundH(x, z); return g >= y - 0.9; };
  const fits = (x, z, y, ux, uz) => free(x + ux * RB, z + uz * RB, y) && free(x - ux * RB, z - uz * RB, y) && free(x - uz * RB, z + ux * RB, y) && free(x + uz * RB, z - ux * RB, y) && free(x, z, y);

  const vol = {
    id: 'rail', minX: 1e9, maxX: -1e9, minZ: 1e9, maxZ: -1e9,
    field: {
      floor(x, z, y, base) { if (y == null) return liftY != null ? liftY : base; probe(x, z, y); return pr.h > base ? pr.h : base; },
      move(x0, z0, x, z, y, r, out) {
        out.x = x; out.z = z; const dx = x - x0, dz = z - z0; if (dx * dx + dz * dz < 1e-10) return;
        probe(x0, z0, y); let ux, uz;
        if (pr.u) { ux = Math.sin(pr.u.h); uz = -Math.cos(pr.u.h); } else if (!st) return; else { toLine(st, x0, z0); ux = loc.tx; uz = loc.tz; }
        if (fits(x, z, y, ux, uz)) return;
        const a = dx * ux + dz * uz, bx = dx - ux * a, bz = dz - uz * a; // מחליקים לאורך הקיר: רק לאורך, או רק לרוחב
        const long = Math.abs(a) * Math.abs(a) >= bx * bx + bz * bz;
        for (let k = 0; k < 2; k++) { const al = (k === 0) === long, nx = al ? x0 + ux * a : x0 + bx, nz = al ? z0 + uz * a : z0 + bz; if (fits(nx, nz, y, ux, uz)) { out.x = nx; out.z = nz; return; } }
        // ליד פינה של מושב או פתח: מתיישרים מעט אל אמצע המעבר
        if (car) { toCar(car.u, x0, z0); const lx = c2.lx, s = lx > 0.02 ? -1 : lx < -0.02 ? 1 : 0, q = Math.min(Math.abs(lx), Math.hypot(dx, dz) * 0.7) * s, nx = x0 - uz * q, nz = z0 + ux * q; if (s && free(nx, nz, y)) { out.x = nx; out.z = nz; return; } }
        if (!fits(x0, z0, y, ux, uz) && free(x, z, y)) return; // כבר צמודים למשהו (הדלת נסגרה, הקרון זז): לא נתקעים
        out.x = x0; out.z = z0;
      },
      ray(o, d, far) { // המצלמה: בתוך הקרון — עד הדופן והתקרה
        const c = car; if (!c) return Infinity; const u = c.u, pn = u.plan; toCar(u, o.x, o.z); const c0 = Math.cos(u.h), s0 = Math.sin(u.h), lx = c2.lx, lz = c2.lz, dx = d.x * c0 + d.z * s0, dz = -d.x * s0 + d.z * c0, fl = floorAt(u, lz); const t = Math.min(far, slab(lx, dx, -pn.hw + 0.05, pn.hw - 0.05), slab(o.y, d.y, fl + 0.15, fl + pn.ceil - pn.floor - 0.1), slab(lz, dz, pn.z0 - (pn.gang[0] ? 12 : 0), pn.z1 + (pn.gang[1] ? 12 : 0)));
        return t < far ? Math.max(0.02, t) : Infinity;
      },
      dry: (x, z, y) => { probe(x, z, y); return pr.h > y - 2; },
      /** שמירה באמצע נסיעה או על הרציף: חוזרים ליציאה של התחנה הקרובה */
      safe() { if (!car && on < 2) return null; const S = st || nearestStation(); const e = S && S.exit; if (!e) return null; const w = e.walk || [e.x, e.z]; return { x: w[0], z: w[1], heading: Math.atan2(w[0] - e.x, -(w[1] - e.z)) }; },
    },
  };
  addVolume(vol);
  const nearestStation = () => { let b = null, bd = 1e18; for (const S of stations) { const d = (S.x - pl.x) ** 2 + (S.z - pl.z) ** 2; if (d < bd) { bd = d; b = S; } } return b; };

  // ---- הודעות ----
  const say = (t, ms = 4200) => { const U = api('ui'); if (U && U.subtitle) U.subtitle('הכריזה ברכבת', t, ms); };
  const HINT = { sit: { keys: ['F'], text: 'לשבת' }, win: { keys: ['F'], text: 'לשבת ליד החלון' }, up: { keys: ['F'], text: 'מעלית לרציף' }, down: { keys: ['F'], text: 'מעלית לרחוב' }, stand: { keys: ['F'], text: 'לקום', sub: '' } };
  const prompt = (h) => { if (h === hint && !(h && h.fresh)) return; hint = h; if (h) h.fresh = false; const U = api('ui'); if (U && U.prompt) U.prompt(h || null); };
  const nextName = (T) => (T.next >= 0 ? stations[T.next].short : '');
  const chime = () => { const A = api('audio'); if (A && A.play) A.play('ding', { volume: 0.5 }); };
  function approaching(T, S) { if (T.aboard) { chime(); say(`התחנה הבאה: ${S.short}. היציאה בצד ימין`); } else if (st === S && on === 2 && Math.sign(loc.lat || 1) === T.dir) say(`${KINDS[T.kind].full} נכנסת לרציף ${T.dir > 0 ? 1 : 2}. נא להתרחק מהקו הצהוב`); }
  function departed(T, S) {
    if (!T.aboard) return; const U = api('ui'), E = api('economy');
    if (ride && !ride.paid) { ride.paid = true; const gold = (() => { try { return !!(api('city').rooms().mem('express') || {}).pass; } catch { return false; } })(); const ok = gold || (E && E.can && E.can(FARE) && E.spend(FARE, 'rail') !== false); if (U && U.toast) U.toast(gold ? 'כרטיס הזהב של אקספרס חצות: הנסיעה חינם' : ok ? `כרטיס רכבת · ₪${FARE}` : 'כרטיס רכבת · הפעם על חשבון הכרטיסן', { kind: 'info', icon: 'train', ms: 3200 }); ctx.emit('rail:boarded', { train: T.id, type: T.kind, from: S ? S.id : null, fare: ok && !gold ? FARE : 0 }); }
    say(`הדלתות נסגרו. התחנה הבאה: ${nextName(T)}`);
  }
  /** מישהו בפתח? הדלת מחכה */
  function inDoor(T) { if (!foot || T.near > 3600) return false; for (const u of T.units) if (u.plan && (u.x - pl.x) ** 2 + (u.z - pl.z) ** 2 < 190) { toCar(u, pl.x, pl.z); if (c2.lx > u.plan.hw - 0.42 && c2.lx < 2.6 && Math.abs(pl.y - floorAt(u, c2.lz)) < 1) for (const d of u.plan.doors) if (Math.abs(c2.lz - d.z) < d.w / 2 + 0.25) return true; } return false; }

  // ---- הקרון לוקח איתו את יוסף ----
  const keep = { on: false, lx: 0, lz: 0, h: 0 };
  function before(T) { keep.on = false; if (!car || car.T !== T || !foot) return; readPlayer(); toCar(car.u, pl.x, pl.z); keep.on = true; keep.lx = c2.lx; keep.lz = c2.lz; keep.h = car.u.h; }
  function carry(T) {
    if (!keep.on || !car || car.T !== T) return; keep.on = false; const u = car.u, c = Math.cos(u.h), s = Math.sin(u.h), x = u.x + keep.lx * c - keep.lz * s, z = u.z + keep.lx * s + keep.lz * c, dx = x - pl.x, dz = z - pl.z;
    if (dx * dx + dz * dz < 1e-12) return; ctx.api('player').drift(dx, dz, wrapA(u.h - keep.h)); pl.x = x; pl.z = z;
  }
  function readPlayer() { const Pl = api('player'); if (!Pl || !Pl.positionInto) { foot = false; return; } Pl.positionInto(pl); foot = Pl.mode() === 'foot'; }

  // ---- עדכון ----
  let idleN = 0;
  function update(dt) {
    readPlayer();
    if ((slowT -= dt) <= 0 || (st && !on)) { slowT = 0.25; st = null; stI = -1; if (foot) for (let i = 0; i < stations.length; i++) { const S = stations[i]; if ((S.x - pl.x) ** 2 + (S.z - pl.z) ** 2 < S.r2) { st = S; stI = i; } } }
    if (!foot) { if (seat) stand(true); if (car) leave(); on = 0; vol.minX = 1e9; vol.maxX = -1e9; prompt(null); lift = null; return; }
    // לא בתחנה, לא בקרון ואף רכבת לא קרובה: בודקים על מה הוא עומד פעם ב-8 צעדים
    if (!st && !car && !on && (idleN = (idleN + 1) & 7) && !trains.some((T) => T.near < 40000)) return;
    // הקרון שיוסף עומד בו
    probe(pl.x, pl.z, pl.y); kindHere = Math.abs(pr.h - pl.y) < 1 ? pr.kind : 0;
    const u = kindHere === CAR ? pr.u : null, T = u ? pr.T : null;
    if (u) { if (!car || car.T !== T) { if (car) leave(); board(T, u); } else car.u = u; } else if (car && kindHere !== CAR) { if (seat) stand(true); leave(); }
    on = car ? 3 : kindHere === PLAT || kindHere === XING || kindHere === DOOR ? 2 : st ? 1 : 0;
    if (on) { const m = 5; vol.minX = pl.x - m; vol.maxX = pl.x + m; vol.minZ = pl.z - m; vol.maxZ = pl.z + m; } else { vol.minX = 1e9; vol.maxX = -1e9; }
    if (on === 2 && st) { toLine(st, pl.x, pl.z); platform(dt); if (st.gate && ctx.api('player').controlEnabled()) st.gate.step(dt, pl); }
    act();
  }
  let hurryT = 0;
  function platform(dt) {
    if ((hurryT -= dt) > 0) return; hurryT = 1; const dir = loc.lat >= 0 ? 1 : -1; if (Math.abs(loc.lat) < IN) return;
    R.hurry(stI, dir);
    if (known !== st.id + dir) { known = st.id + dir; const L = R.departures(stI); for (const q of L) if (q.dir === dir) { const U = api('ui'); if (U && U.toast) U.toast(`רציף ${dir > 0 ? 1 : 2} · ${KINDS[q.kind].name} אל ${stations[q.to].short} ${q.t < 3 ? 'עומדת ברציף' : `בעוד ${Math.max(1, Math.round(q.t))} דק׳`}`, { kind: 'info', icon: 'train', ms: 4200 }); break; } }
  }
  function board(T, u) { car = { T, u }; T.aboard = true; if (!ride || ride.T !== T) ride = { T, paid: false, from: T.at ? T.at.id : null }; chime(); say(`${KINDS[T.kind].full}. התחנה הבאה: ${nextName(T)}`); ctx.emit('rail:aboard', { train: T.id, type: T.kind }); }
  function leave() { const T = car.T; T.aboard = false; car = null; if (ride && ride.paid) ctx.emit('rail:arrived', { train: T.id, type: T.kind, to: T.at ? T.at.id : null, from: ride.from, x: pl.x, z: pl.z }); ride = null; }

  // ---- פעולות: לשבת ליד חלון, לקום, ומעלית ----
  function freeSeat() { if (!car) return null; const u = car.u; toCar(u, pl.x, pl.z); let b = null, bd = 1.35; for (const s of u.plan.seats) { const d = Math.hypot(s.x - c2.lx, s.z - c2.lz) - (Math.abs(s.x) > 0.8 ? 0.75 : 0); if (d < bd) { bd = d; b = s; } } return b; }
  const moveKey = (I) => I.down('up') || I.down('down') || I.down('left') || I.down('right');
  function act() {
    const I = ctx.input, F = I.pressed('action'), Pl = ctx.api('player');
    if (seat) { const nx = car ? car.T.next : -1; if (nx !== seat.nx) { seat.nx = nx; HINT.stand.sub = nx >= 0 ? 'התחנה הבאה: ' + stations[nx].short : ''; HINT.stand.fresh = true; } prompt(HINT.stand); seat.t += 1 / 60; if (F || (seat.t > 0.6 && moveKey(I))) { if (F) I.consume('action'); stand(); } return; }
    if (!Pl.controlEnabled() || (Pl.puppetOn && Pl.puppetOn())) { prompt(null); return; }
    if (car) { const s = freeSeat(); prompt(s ? (s.win === false ? HINT.sit : HINT.win) : null); if (s && F) { I.consume('action'); sit(s); } return; }
    lift = null;
    if (st) for (const E of st.plan.exits) { const dx = pl.x - E.x, dz = pl.z - E.z, a = dx * E.ux + dz * E.uz, b = dx * E.nx + dz * E.nz; if (a > 0.6 && a < STAIR.top + 0.1 && Math.abs(b) < 1.1) { LIFT.E = E; LIFT.up = pl.y < E.gy + E.half; lift = LIFT; } }
    prompt(lift ? (lift.up ? HINT.up : HINT.down) : null);
    if (lift && F) { I.consume('action'); chime(); liftY = lift.up ? lift.E.y : lift.E.gy; const U = api('ui'); if (U && U.fade && !ctx.test) { U.fade(true, 120); setTimeout(() => U.fade(false, 260), 200); } Pl.drift(0, 0, 0, true); liftY = null; }
  }
  const LIFT = { E: null, up: true };
  const pup = { x: 0, y: 0, z: 0, heading: 0, speed: 0, seat: 1, seatH: 0.47, visible: true, sync: null };
  const PO = {};
  function seatPose(alpha) { const { T, u, s } = seat, v = T.dwell > 0 ? 0 : T.v; R.unitPose(T, u, P.wrap(T.s + T.dir * v * (alpha - 1) / 60), PO); const c = Math.cos(PO.h), k = Math.sin(PO.h); const zz = s.z + (s.f === 1 ? 0.13 : s.f === -1 ? -0.13 : 0), xx = s.x + (s.f === 'r' ? -0.13 : s.f === 'l' ? 0.13 : 0); PO.wx = PO.x + xx * c - zz * k; PO.wz = PO.z + xx * k + zz * c; PO.wy = PO.y + u.plan.floor - s.z * Math.sin(PO.p); return PO; }
  pup.sync = (q, alpha) => { if (!seat) return; const p = seatPose(alpha); q.x = p.wx; q.y = p.wy; q.z = p.wz; q.heading = p.h + seat.face; };
  function sit(s) {
    seat = { T: car.T, u: car.u, s, t: 0, nx: -9, face: s.f === 1 ? Math.PI : s.f === -1 ? 0 : s.f === 'r' ? -Math.PI / 2 : Math.PI / 2, side: s.x > 0 ? 1 : -1 };
    const Pl = ctx.api('player'), p = seatPose(1); Pl.setControlEnabled(false); pup.x = p.wx; pup.y = p.wy; pup.z = p.wz; pup.heading = p.h + seat.face; Pl.puppet(pup);
    if (Pl.view) Pl.view(p.h + seat.face + wrapA(seat.side * Math.PI / 2 - seat.face) * 0.62, -0.06); // המבט: אל החלון, באלכסון קדימה
    ctx.emit('rail:sit', { train: car.T.id });
  }
  function stand() { if (!seat) return; seat = null; const Pl = ctx.api('player'); Pl.puppet(null); Pl.setControlEnabled(true); const Rn = api('render'); if (Rn && Rn.setCameraOverride) Rn.setCameraOverride(null); prompt(null); }
  // המצלמה בישיבה: מעל הכתף מצד המעבר, בתוך הקרון; העכבר מסובב
  const cam = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 62 };
  function frame(alpha) {
    if (!seat) return; const Pl = ctx.api('player'), p = seatPose(alpha), u = seat.u, pn = u.plan; Pl.viewInto(view);
    const yaw = view.yaw, pt = Math.max(-0.7, Math.min(0.5, view.pitch)), cp = Math.cos(pt), fx = Math.sin(yaw) * cp, fy = Math.sin(pt), fz = -Math.cos(yaw) * cp, c = Math.cos(p.h), k = Math.sin(p.h);
    const hx = p.wx - fx * 0.95, hy = p.wy + 1.34 - fy * 0.95, hz = p.wz - fz * 0.95, dx = hx - p.x, dz = hz - p.z; let lx = dx * c + dz * k - seat.side * 0.18, lz = -dx * k + dz * c;
    lx = Math.max(-pn.hw + 0.12, Math.min(pn.hw - 0.12, lx)); lz = Math.max(pn.z0 + 0.15, Math.min(pn.z1 - 0.15, lz));
    cam.x = p.x + lx * c - lz * k; cam.z = p.z + lx * k + lz * c; cam.y = Math.min(p.y + pn.ceil - 0.15, Math.max(p.wy + 1.15, hy)); cam.lx = cam.x + fx * 10; cam.ly = cam.y + fy * 10; cam.lz = cam.z + fz * 10;
    ctx.api('render').setCameraOverride(cam);
  }
  return {
    update, frame, before, carry, inDoor, approaching, departed, vol,
    owns: (T) => foot && (car != null || on === 2 || (on === 1 && kindHere === STEPS)) && T.near < 40000,
    aboard: () => (car ? { train: car.T.id, kind: car.T.kind, car: car.T.units.indexOf(car.u), lx: +toCar(car.u, pl.x, pl.z).lx.toFixed(2), lz: +c2.lz.toFixed(2) } : null),
    state: () => ({ on, kind: kindHere, station: st ? st.id : null, seat: !!seat, aboard: !!car }),
    /** לבדיקות ולצילומים: מעמיד את יוסף על הרציף של תחנה i בצד dir */
    toPlatform(i, dir, ds = 0) { const S = stations[i], q = P.at(S.s + ds, {}), lat = (IN + 2.4) * dir; ctx.api('player').teleport(q.x - q.tz * lat, q.z + q.tx * lat, Math.atan2(q.tx * dir, -q.tz * dir)); st = S; stI = i; readPlayer(); vol.minX = pl.x - 5; vol.maxX = pl.x + 5; vol.minZ = pl.z - 5; vol.maxZ = pl.z + 5; liftY = S.plan.y; ctx.api('player').drift(0, 0, 0, true); liftY = null; },
    /** נקודה פנויה ברחוב ליד תחנה: לא מתחת לגרם המדרגות ולא בתוך המעלית (city/rooms/trip.js) */
    clearAt(x, z, y) { const s0 = st; let S = null; for (const q of stations) if ((q.x - x) ** 2 + (q.z - z) ** 2 < q.r2) S = q; if (!S) return true; st = S; let ok = true; for (const E of S.plan.exits) { const dx = x - E.x, dz = z - E.z, a = dx * E.ux + dz * E.uz, b = dx * E.nx + dz * E.nz; if (a > -E.run - STAIR.land - 0.6 && a < 0.6 && Math.abs(b) < STAIR.w + 0.6) ok = false; } ok = ok && fits(x, z, y + 0.05, 1, 0); st = s0; return ok; },
    standable: (x, z, y) => { probe(x, z, y); return { h: pr.h, kind: pr.kind, block: pr.block }; },
    dispose() { if (seat) stand(); for (const S of stations) if (S.gate) S.gate.dispose(); removeVolume('rail'); },
  };
}
