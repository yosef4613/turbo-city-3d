// m44 "האי שהוא עץ" (פרק 9, מכונה 168): יאכטה בלי נהג נסחפת אל הסלעים של פנס המפרץ.
//   m44_catch — יוצאים ב"דולפין", נצמדים ליאכטה, קופצים אליה, מתניעים, ומתרחקים מהסלעים ברגע האחרון. אליקים מחזיק את ההגה של הסירה.
//   m44_home  — משחילים אותה בתעלה שבין הווילות אל הרציף שלה, ומלמעלה רואים את הציור: עץ ששוכב בתוך הים.
// כישלון: היאכטה הגיעה לסלעים, או קיבלה יותר מדי מכות. אף אחד לא נפגע. קפיצה מרחוק מדי — יוסף נרטב ועולה בחזרה.
import { tools, glow, pool, lerp, smooth, seen } from './st7_kit.js';
import { pic } from './st9_kit.js';
import { berth } from './st7_lift.js';
import { createSpray, onBoat, pierWay, noYoni } from './ch4_wreck.js';
import { clamp, dist, headingOf, wrap, fx, fz, easy, lose, won, keepFails, readFails, local, meter, hour } from './st9_dkit.js';
import { PALM } from '../../../shared/palm.js';

export const LIGHT = { x: 544.6, z: 1066.7 }, ADRIFT = { x: 716, z: 976, h: 4.5 }, SLOT = 'villa126';
const HIT = 43, SAFE = 78;                       // מ' ממרכז הפנס: כאן היאכטה על הסלעים, וכאן היא כבר בטוחה
export const HOMEB = { x: 544.94, z: 1218.81, h: 0.285 + Math.PI }, DOCK_AT = { x: 541.2, z: 1219.4 }; // המקום שלה ברציף (החרטום פנימה), ואיפה עומדים
export const WAY = [{ x: 600, z: 976 }, { x: 506, z: 1012 }, { x: 482, z: 1066 }, { x: 502, z: 1112 }, { x: 547, z: 1134 }, { x: 563, z: 1166 }, { x: 567, z: 1196 }];
const YL = 14, YB = 4.2;

const boatOf = (k, role, at) => { const { E, M, V } = k; let b = M.vehicles[role]; if (!b || !k.vehicle(b)) { delete M.vehicles[role]; b = E.ensureRole(M, role, at || k.place('marina', 'road')); if (b && at) V.teleport(b, { x: at.x, z: at.z, heading: at.h ?? at.heading ?? 0 }); } return b; };
const yacht = (k, at) => { try { k.E.api('moored').vacate(SLOT); } catch { /* */ } return boatOf(k, 'villa_yacht', at); };
const seat = (k, vid, who) => k.V.seat(vid, who) || { x: who === 'driver' ? -0.45 : 0.45, y: 1, z: -0.3 };
// אליקים ליד יוסף, ויוני מחזיק במעקה מאחור; אחרי הקפיצה (helm) אליקים בהגה
function mates(k, b, helm) {
  const N = k.N, p = k.pos(); if (!N || !b) return; for (const id of ['elyakim', 'yoni']) if (!N.get(id)) k.npc(id, { x: p.x, z: p.z, h: 0 }, { keep: true });
  const s = seat(k, b, 'passenger'), d = seat(k, b, 'driver'); for (const id of ['elyakim', 'yoni']) if (N.riding(id)) N.unride(id);
  N.follow('elyakim', helm ? () => ({ vid: b, lx: d.x, ly: d.y, lz: d.z, lh: 0 }) : () => ({ vid: b, lx: s.x, ly: s.y, lz: s.z, lh: 0 })); N.follow('yoni', helm ? () => ({ vid: b, lx: s.x, ly: s.y, lz: s.z, lh: 0 }) : () => ({ vid: b, lx: -0.55, ly: 1.02, lz: 1.35, lh: 0.25, stand: true }));
}
// הסירה הקטנה הולכת בעקבות היאכטה, gap מטרים מאחור (קשורה לנקודה שזזה: בלי פיזיקה ובלי להיתקע)
function trailer(k, small, lead, gap = 24) {
  const pts = [], S = { ...(k.vehicle(small) || {}) }; let v = 0; S.h = S.heading || 0;
  return (dt) => {
    const L = lead(); if (!L || !k.vehicle(small)) return; const e = pts[pts.length - 1]; if (!e || dist(e, L) > 2) pts.push({ x: L.x, z: L.z }); if (pts.length > 90) pts.shift();
    const t = pts[0], room = dist(S, L) - gap; v += clamp((room > 0 ? Math.min(9, 0.8 + room * 0.5) : 0) - v, -4 * dt, 2.5 * dt);
    if (t && v > 0.05) { const d = dist(S, t); if (d < 3) pts.shift(); S.h = wrap(S.h + clamp(wrap(headingOf(t.x - S.x, t.z - S.z) - S.h), -1.1 * dt, 1.1 * dt)); S.x += fx(S.h) * v * dt; S.z += fz(S.h) * v * dt; }
    k.V.moor(small, { x: S.x, z: S.z, heading: S.h, v });
  };
}
const seatIn = (k, vid) => { const v = k.E.pos().vid; if (v === vid) return; if (v && k.P.hop(vid)) return; if (v) k.P.exit(true); k.P.enter(vid, true); }; // גם בלב ים
const morning = (E) => { const h = E.tod(); if (h < 7.5 || h > 16.5) hour(E, 9.5, h > 16.5); };

// ================= הים: רודפים, קופצים, מתניעים =================
function catchStage(k) {
  const { E, st, V, P } = k, T = tools(k), Y = { x: ADRIFT.x, z: ADRIFT.z, h: ADRIFT.h, v: 0 };
  let mode = 'go', booted = false, small = null, big = null, near = 0, t = 0, J = null, spray = null, crank = 0, tries = 0, ring = null, follow = null, dock = null, rocks = null, missT = 0, coughT = 0;
  const D = () => dist(Y, LIGHT), leapY = () => { const q = seat(k, big, 'driver'); return q.y; };
  function boot() {
    booted = true; noYoni(E, k.M); morning(E); readFails(k, st.stgData); dock = berth(E); small = boatOf(k, 'boat_motor'); big = yacht(k, ADRIFT); spray = createSpray(E, 60); k.onDispose(() => spray.dispose());
    ring = k.add(pool(0xffd98a, 3.2, 0)); rocks = k.add(glow(0xff7a4a, 9, 0)); rocks.position.set(578, 3, 1050);
    const m = st.stgData && st.stgData.m; V.moor(big, { ...Y, heading: Y.h });
    if (m === 'chase') { put(Y.x + 62, Y.z - 26); aboard(); } else if (m === 'start') { near2(72); mates(k, small, true); helm(); } else { if (!E.pos().vid || E.pos().vid !== small) V.teleport(small, { x: dock.x, z: dock.z, heading: dock.heading ?? 0 }); st.phase = 'go'; }
  }
  const near2 = (d) => { const u = headingOf(ADRIFT.x - LIGHT.x, ADRIFT.z - LIGHT.z); Y.x = LIGHT.x + fx(u) * d; Y.z = LIGHT.z + fz(u) * d; };
  function put(x, z) { V.moor(small, null); V.teleport(small, { x, z, heading: headingOf(Y.x - x, Y.z - z) }); seatIn(k, small); }
  function aboard() { mode = 'chase'; st.phase = 'chase'; st.req = null; mates(k, small); try { E.api('ui').closeBrief(); } catch { /* */ } k.dirty(); }
  // --- הקפיצה: מהדופן של הסירה אל הסיפון האחורי של היאכטה, ומשם אל ההגה ---
  function leap(miss) {
    const b = V.get(small), q = local({ x: Y.x, z: Y.z, h: Y.h }, b.x, b.z), side = Math.sign(q.r) || 1, a = onBoat(E, small, 0.2 * -side, 1.05, 0.6), s = seat(k, big, 'driver');
    J = { t: 0, a: { ...a }, side, s, land: { x: side * 1.25, y: 1.25, z: 4.3 }, miss }; mode = 'leap'; T.hint([], null); meter(null); k.lock(true); k.cinema(true); mates(k, small, true); k.sound('whoosh'); k.dirty();
  }
  const x0 = (e, c) => lerp(J.a.x, e.x, c), z0 = (e, c) => lerp(J.a.z, e.z, c);
  function stepLeap(dt) {
    J.t += dt; const e = onBoat(E, big, J.land.x, J.land.y, J.land.z), g = onBoat(E, big, J.s.x, J.land.y, J.s.z + 0.9), b = V.get(small), h = headingOf(e.x - J.a.x, e.z - J.a.z);
    let x, y, z, hd = h, sp = 0, run = 0, pitch = 0; const u = J.t < 0.55 ? (J.t - 0.55) : J.t < 1.8 ? ((k9) => k9 + 0.16 * Math.sin(k9 * Math.PI * 2) / Math.PI)((J.t - 0.55) / 1.25) : 1 + (J.t - 1.8) / 0.95;
    if (u < 0) { const a = onBoat(E, small, 0.35 * -J.side, 1.05 + (J.t < 0.4 ? 0 : 0.12), 0.6); J.a = a; x = a.x; y = a.y; z = a.z; sp = J.t < 0.4 ? 0 : 3; run = 1; }
    else if (J.miss && u > 0.62) { if (!J.wet) { J.wet = true; k.sound('splash'); spray.burst(x0(e, 0.62), 0.3, z0(e, 0.62), 40, 1.6); k.after(0.7, () => T.blink(() => { P.puppet(null); k.cinema(false); k.lock(false); k.cam(null); put(Y.x + 34, Y.z - 14); near = 0; mode = 'chase'; mates(k, small); T.say('splash', null, 5); k.dirty(); })); } const c = 0.62; x = x0(e, c); z = z0(e, c); y = -2.4; }
    else if (u < 1) { const c = u; x = lerp(J.a.x, e.x, c); z = lerp(J.a.z, e.z, c); y = lerp(J.a.y, e.y, c) + Math.sin(c * Math.PI) * 1.55; sp = 6; run = 1; pitch = Math.sin(c * Math.PI) * 0.25; if (!J.air) { J.air = true; spray.burst(J.a.x, 0.4, J.a.z, 24); } }
    else { if (!J.land2) { J.land2 = true; k.sound('step'); k.sound('splashSmall'); T.say('jumped'); } const c = smooth(clamp((u - 1.35) / 1.1)); x = lerp(e.x, g.x, c); y = lerp(e.y, g.y, c); z = lerp(e.z, g.z, c); hd = c > 0.02 ? headingOf(g.x - e.x, g.z - e.z) : h; sp = c > 0.02 && c < 0.98 ? 2.6 : 0; if (c >= 1 && u > 2.6) { P.puppet(null); k.cinema(false); helm(); return; } }
    P.puppet({ x, y, z, heading: hd, speed: sp, run, pitch });
    // המצלמה: נמוך מעל המים, מהצד — רואים את הרווח ואת הסלעים מאחור; אחרי הנחיתה עולה עם יוסף
    const mx = lerp(J.a.x, e.x, 0.5), mz = lerp(J.a.z, e.z, 0.5), ch = Y.h + (J.camS || (J.camS = 1)) * 0.0, c = clamp((u - 0.9) / 1.6), back = 8.6 - 1.6 * c;
    T.hold({ x: mx - fx(ch) * back + Math.cos(Y.h) * J.side * (3.4 + c), y: lerp(1.5, 4.6, smooth(c)), z: mz - fz(ch) * back + Math.sin(Y.h) * J.side * (3.4 + c), lx: lerp(mx, x, 0.7), ly: y + 0.7, lz: lerp(mz, z, 0.7), fov: 52 }); void b;
  }
  function helm() {
    mode = 'start'; st.phase = 'start'; crank = 0; if (D() > 72) near2(72); follow = trailer(k, small, () => Y); T.fade(false, 200);
    seatIn(k, big); k.lock(true); k.cam(null); T.say('helm'); k.dirty();
  }
  return {
    reopen: true,
    tick(dt) {
      if (!booted) boot(); t += dt; spray.tick(dt); const p = E.pos(), ez = easy(k); if (!k.vehicle(big)) big = yacht(k, Y); if (!k.vehicle(small)) small = boatOf(k, 'boat_motor', dock);
      if (mode === 'done') return won(k);
      const d = D();
      // הסחיפה: הזרם והרוח, עם סיבוב איטי. מהרגע שיוצאים לים
      if (mode !== 'go' && mode !== 'clear') {
        const want = mode === 'leap' ? 0.12 : mode === 'start' ? (ez ? 0.7 : 1.15) : (ez ? 0.4 : 0.72) * (small && V.get(small) && dist(V.get(small), Y) < 32 ? 0.45 : 1); /* ליד היאכטה יש זמן: היא נסחפת לאט */ Y.v += clamp(want - Y.v, -dt, 0.3 * dt); const u = headingOf(LIGHT.x - Y.x, LIGHT.z - Y.z); Y.x += fx(u) * Y.v * dt; Y.z += fz(u) * Y.v * dt; Y.h = wrap(Y.h + (0.035 * Math.sin(t * 0.4) + (mode === 'start' ? clamp(wrap(u - Y.h), -1, 1) * 0.05 : 0)) * dt);
      }
      if (mode !== 'clear') V.moor(big, { x: Y.x, z: Y.z, heading: Y.h, v: 0 });
      rocks.material.opacity = d < 95 && mode !== 'go' ? 0.35 + 0.3 * Math.sin(t * 6) : 0;
      if (mode !== 'go' && mode !== 'leap' && d < HIT) { k.sound('crashSmall'); k.sound('splash'); return lose(k, 'rocks'); }
      if (mode === 'go') { st.req = { role: 'boat_motor' }; if (p.vid === small) aboard(); return 'hold'; }
      if (mode === 'chase') {
        if (p.vid !== small) { if (!p.vid && (missT += dt) > 2.5) { missT = 0; T.blink(() => { put(Y.x + 40, Y.z - 18); mates(k, small); }); } return 'hold'; } missT = 0;
        const b = V.get(small), q = local(Y, b.x, b.z), gap = Math.abs(q.r) - YB / 2 - 1.15, dd = dist(b, Y), sp = Math.abs(b.speed || 0), held = near > 0.12, ok = Math.abs(q.f) < (held ? 9 : 7) && gap < (ez ? 5 : held ? 4.8 : 3.6) && sp < (held ? 7 : 5.5); // מי שכבר נצמד מקבל מרווח: סטייה קטנה לא מוחקת
        if (dd < 130) T.say('chase'); if (dd < 34) T.say('near'); ring.position.set(Y.x + Math.cos(Y.h) * (Math.sign(q.r) || 1) * 4.6, 0.35, Y.z + Math.sin(Y.h) * (Math.sign(q.r) || 1) * 4.6); ring.material.opacity = dd < 120 ? 0.45 + 0.25 * Math.sin(t * 5) : 0; ring.material.color.set(ok ? 0x8dffb0 : 0xffd98a);
        const was = near; near = clamp(near + (ok ? dt / 0.9 : -dt * 0.28)); if (near >= 1 && was < 1) { T.say('jump'); k.sound('ding'); k.dirty(); }
        meter(dd < 60 ? { label: near >= 1 ? 'עכשיו! לקפוץ' : 'להיצמד אל הדופן', k: near, color: near >= 1 ? '#5cc87a' : '#f2b33a', hint: gap >= 3.2 || Math.abs(q.f) >= 6.5 ? `הדופן במרחק ${Math.max(1, Math.round(Math.max(gap, Math.abs(q.f) - 6)))} מ׳` : sp >= 5 ? 'S — להאט' : near < 1 ? 'ככה. להישאר צמודים' : 'F' } : { label: 'הסלעים של פנס המפרץ', k: clamp(1 - (d - HIT) / 145), color: d < 90 ? '#e5533d' : '#f2b33a', hint: `היאכטה במרחק ${Math.round(d - HIT)} מ׳ מהם` });
        if (near < 0.35 && was >= 0.35) k.dirty(); return 'hold';
      }
      if (mode === 'leap') { stepLeap(dt); return 'hold'; }
      if (follow) follow(dt);
      if (mode === 'start') {
        const dn = E.actionDown(); if (coughT > 0) coughT -= dt; else if (dn) { if (!k.crk) { k.crk = true; k.sound('reel'); } crank += dt / (ez ? 1.3 : 1.9); if (tries < 1 && crank > 0.72 && !ez) { tries++; crank = 0; coughT = 0.8; k.sound('clank'); } } else { crank = Math.max(0, crank - dt * 0.6); k.crk = false; }
        meter({ label: `הסלעים במרחק ${Math.max(0, Math.round(d - HIT))} מ׳`, k: clamp(1 - (d - HIT) / 55), color: '#e5533d', hint: coughT > 0 ? 'השתעל וכבה. עוד פעם!' : `F — להחזיק: להתניע  ${Math.round(clamp(crank) * 100)}%` });
        if (crank >= 1) { mode = 'clear'; st.phase = 'clear'; V.moor(big, null); k.lock(false); T.say('rocks'); k.sound('ding'); k.dirty(); } return 'hold';
      }
      if (mode === 'clear') {
        const v = V.get(big); Y.x = v.x; Y.z = v.z; Y.h = v.heading; Y.v = Math.abs(v.speed || 0); if (p.vid !== big) { if ((missT += dt) > 1.2) { missT = 0; seatIn(k, big); } }
        meter({ label: 'להתרחק מהסלעים', k: clamp((d - HIT) / (SAFE - HIT)), color: d < 52 ? '#e5533d' : '#5cc87a', hint: Math.abs(wrap(headingOf(LIGHT.x - Y.x, LIGHT.z - Y.z) - Y.h)) < 1.2 ? 'S — אחורה' : 'W — קדימה, אל הים' });
        if (d > SAFE) { meter(null); mode = 'done'; } return 'hold';
      }
      return 'hold';
    },
    interact() { if (mode === 'chase' && E.pos().vid === small && dist(E.pos(), Y) < 14) { leap(near < 0.6); return true; } return mode === 'start'; },
    target() { if (!booted) return undefined; if (mode === 'go') { const w = E.pos().vid ? null : pierWay(E, E.pos()); return w || { x: dock.x, z: dock.z, radius: 4, label: 'הדולפין' }; } if (mode === 'chase') return { x: Y.x, z: Y.z, radius: 6, label: 'היאכטה' }; if (mode === 'clear') return { ...WAY[0], radius: 14, label: 'הים הפתוח' }; return null; },
    objective: () => (mode === 'go' ? 'עלה ל"דולפין" (E)' : mode === 'chase' ? (near >= 1 ? 'F — קפוץ אל היאכטה!' : dist(E.pos(), Y) < 60 ? 'היצמד לדופן של היאכטה, לאט' : 'שוט אל היאכטה לפני שתגיע לסלעים') : mode === 'leap' ? 'קופצים!' : mode === 'start' ? 'F — החזק: התנע את היאכטה' : 'התרחק מהסלעים'),
    help: () => (mode === 'chase' ? 'מתקרבים ליאכטה מהצד, במהירות נמוכה, ונשארים לידה. כשהמד מתמלא: F.' : mode === 'start' ? 'מחזיקים F עד שהמנוע נדלק. לפעמים צריך פעמיים.' : mode === 'clear' ? 'S מחזיר אחורה. אחר כך פונים אל הים.' : ''),
    save: () => keepFails(k, mode === 'chase' || mode === 'leap' ? { m: 'chase' } : mode === 'start' || mode === 'clear' || mode === 'done' ? { m: 'start' } : { m: 'go' }),
    exit() { meter(null); T.hint([], null); st.req = undefined; if (P.puppetOn && P.puppetOn() && mode === 'leap') P.puppet(null); if (small) V.moor(small, mode === 'done' ? { ...pose(small) } : null); },
    debug: () => ({ mode, near: +near.toFixed(2), Y: { x: Y.x, z: Y.z, h: Y.h }, d: +(D() - HIT).toFixed(1), easy: easy(k), small, big, side: YB / 2 + 2.6, crank: +crank.toFixed(2) }),
  };
  function pose(id) { const v = V.get(id); return { x: v.x, z: v.z, heading: v.heading }; }
}

// ================= הביתה: בין הווילות אל הרציף, ומלמעלה =================
function homeStage(k) {
  const { E, s, st, V, P } = k, T = tools(k);
  let booted = false, big = null, small = null, n = 0, mode = 'sail', hits = 0, ht = 0, okT = 0, follow = null, g = null, gl = null, t = 0, off = 0, lines = null, end = false, clip = 0;
  function boot() {
    booted = true; noYoni(E, k.M); morning(E); const d = st.stgData; readFails(k, d); n = d ? clamp(d.n | 0, 0, WAY.length) : 0; const at = n ? WAY[n - 1] : { x: 655, z: 985 }, to = WAY[Math.min(n, WAY.length - 1)], fresh = !d && k.M.vehicles.villa_yacht && E.pos().vid === k.M.vehicles.villa_yacht;
    big = yacht(k, at); small = boatOf(k, 'boat_motor', { x: at.x + 26, z: at.z - 8 });
    if (!fresh) { V.moor(big, null); V.teleport(big, { x: at.x, z: at.z, heading: headingOf(to.x - at.x, to.z - at.z) }); V.moor(small, null); V.teleport(small, { x: at.x + 22, z: at.z - 12, heading: 4 }); seatIn(k, big); } try { V.repair(big); } catch { /* */ }
    mates(k, small, true); follow = trailer(k, small, () => V.get(big), 26); g = k.add(glow(0x6fe09a, 4, 0)); gl = k.add(pool(0x8dffb0, 4.5, 0)); st.phase = 'w' + n; if (n >= WAY.length) mode = 'park';
    k.npc('villa_owner', { ...DOCK_AT, h: 0.3 }, { look: 'man' });
  }
  const next = () => { n++; st.phase = 'w' + n; k.sound('ding'); if (n >= WAY.length) { mode = 'park'; T.say('dock'); if (k.N) k.N.wave('villa_owner', true); } k.dirty(); };
  function tie() { // הדוגית האחרונה: היאכטה גולשת אל מקומה, ויוסף יורד לרציף
    mode = 'tie'; st.phase = 'tie'; meter(null); g.material.opacity = 0; gl.material.opacity = 0; k.lock(true); k.cinema(true); const v = V.get(big), a = { x: v.x, z: v.z, h: v.heading }, b = { ...HOMEB }; if (Math.abs(wrap(a.h - b.h)) > Math.PI / 2) b.h -= Math.PI; let u = 0; k.sound('place');
    T.hold({ x: 556, y: 7.5, z: 1236, lx: 545, ly: 1.6, lz: 1217, fov: 52 }); k.onTick((dt) => { if (u >= 1) return; u = Math.min(1, u + dt / 2.2); const e = smooth(u); V.moor(big, { x: lerp(a.x, b.x, e), z: lerp(a.z, b.z, e), heading: a.h + wrap(b.h - a.h) * e, v: 0 }); });
    k.after(2.6, rise);
  }
  function rise() { // הציור: המצלמה עולה מהרציף עד שכל האי במסגרת
    mode = 'rise'; const C = PALM.C, a = { x: 556, y: 7.5, z: 1236, lx: 545, ly: 1.6, lz: 1217, fov: 52 }, m = { x: 600, y: 190, z: 1420, lx: 470, ly: 0, lz: 1225, fov: 54 }, b = { x: C[0] - 12, y: 735, z: C[1] + 60, lx: C[0], ly: 0, lz: C[1] - 4, fov: 56 }, pg = pic(k, 'm44');
    k.after(0.6, () => k.say(s.lines || [], 'scene')); k.dolly(a, m, 4.2, () => k.dolly(m, b, 5.2, () => { pg.color(); k.sound('ding'); k.after(6.5, () => { pg.gone(); T.blink(ashore, 500); }); }));
  }
  function ashore() { // כולם על הרציף, ובעל היאכטה בודק
    mode = 'talk'; if (E.pos().vid) P.exit(true); P.teleport(540.7, 1221.4, 0.6); if (k.N) { k.N.wave('villa_owner', false); for (const id of ['elyakim', 'yoni']) k.N.follow(id, null); } k.npc('villa_owner', { x: 541.6, z: 1219.2, h: 3.5 }, { look: 'man' }); k.npc('elyakim', { x: 540.2, z: 1223.3, h: 0.3 }, { keep: true }); k.npc('yoni', { x: 539.6, z: 1224.7, h: 0.4 }, { keep: true }); follow = null; V.moor(small, { x: 551, z: 1206, heading: 0.3 });
    const w = { x: 536.2, y: 4, z: 1214.6, lx: 541, ly: 2.5, lz: 1221.6, fov: 50 }; T.hold(w); k.after(0.7, () => k.dialogue(s.end || [], { wide: w, alias: { client: 'villa_owner' }, holdCam: true, then: () => { k.after(0.8, () => { end = true; }); } }));
  }
  return {
    reopen: true,
    tick(dt) {
      if (!booted) boot(); t += dt; if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); } const p = E.pos(), v = V.get(big); if (end && !k.busy()) return won(k);
      if (follow) follow(dt); if (mode !== 'sail' && mode !== 'park') return 'hold'; if (!v) { big = null; booted = false; return 'hold'; }
      if (p.vid !== big) { if ((off += dt) > 1.5) { off = 0; seatIn(k, big); } return 'hold'; } off = 0; ht = Math.max(0, ht - dt); clip = Math.max(0, clip - dt);
      const lim = easy(k) ? 8 : 4; if (hits >= lim) return lose(k, 'damage');
      if (mode === 'sail') {
        const q = WAY[n], d = dist(v, q); g.position.set(q.x, 5.5, q.z); g.material.opacity = 0.35 + 0.15 * Math.sin(t * 4); gl.position.set(q.x, 0.4, q.z); gl.material.opacity = 0.5; if (d < (n < 3 ? 26 : easy(k) ? 14 : 11)) next();
        meter(hits ? { label: 'הדופן של היאכטה', k: 1 - hits / lim, color: hits >= lim - 1 ? '#e5533d' : '#5cc87a', hint: n > 3 && p.kmh > 26 ? 'לאט, צר פה' : '' } : null); return 'hold';
      }
      const q = local(HOMEB, v.x, v.z), da = Math.abs(wrap(v.heading - HOMEB.h)), a = Math.min(da, Math.PI - da), tol = easy(k) ? 1.7 : 1, dd = dist(v, HOMEB), ok = dd < 3.4 * tol && a < 0.42 * tol && Math.abs(v.speed) < 1.6 * tol; g.material.opacity = 0; gl.position.set(HOMEB.x, 0.4, HOMEB.z); gl.material.opacity = 0.6 + 0.3 * Math.sin(t * 5);
      okT = clamp(okT + (ok ? dt / 0.6 : -dt)); meter({ label: 'להחנות ליד הרציף', k: ok ? 0.6 + okT * 0.4 : clamp(1 - dd / 40) * 0.6, color: ok ? '#5cc87a' : '#f2b33a', hint: dd > 3.4 * tol ? `עוד ${Math.round(dd)} מ׳${Math.abs(q.r) > 2 ? (q.r > 0 ? ' · שמאלה' : ' · ימינה') : ''}` : a >= 0.42 * tol ? 'ליישר אותה עם הרציף' : Math.abs(v.speed) >= 1.6 * tol ? 'S — לעצור' : 'ככה' });
      if (okT >= 1) tie(); return 'hold';
    },
    event(type, e) { if (type !== 'vehicle:collision' || !e || e.vid !== big || (mode !== 'sail' && mode !== 'park') || ht > 0 || t < 2 || (e.impulse || 0) < 1.6) return; ht = 1.6; hits++; T.say('bump', null, 14); k.dirty(); },
    target: () => (!booted ? undefined : mode === 'sail' ? { ...WAY[n], radius: n < 3 ? 20 : 9, label: n < 3 ? 'מסביב לפנס המפרץ' : 'בין הווילות' } : mode === 'park' ? { x: HOMEB.x, z: HOMEB.z, radius: 4, label: 'הרציף שלה' } : null),
    objective: () => (mode === 'sail' ? (n < 4 ? 'השט את היאכטה מסביב לפנס המפרץ' : 'השחל אותה בתעלה שבין הווילות') : mode === 'park' ? 'החנה אותה ליד הרציף, לאט' : mode === 'rise' ? 'האי, מלמעלה' : 'היאכטה בבית'),
    help: () => (mode === 'park' ? 'מגיעים לאט, מתיישרים עם הרציף ועוצרים עם S.' : 'יאכטה גדולה ממשיכה לזוז גם בלי גז. מאטים לפני הפנייה.'),
    save: () => keepFails(k, { n: mode === 'sail' ? n : WAY.length }),
    exit() { meter(null); if (mode === 'talk' || mode === 'rise' || mode === 'tie') { if (E.pos().vid) P.exit(true); } },
    debug: () => ({ mode, easy: easy(k), n, hits, way: WAY[n] || HOMEB, home: HOMEB, okT, big }),
  };
}
export const STAGES = { m44_catch: seen(catchStage), m44_home: seen(homeStage) };
