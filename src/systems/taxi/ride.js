// הנסיעה במונית. נטען בהזמנה הראשונה (index.js), ובלי מונית update ו-frame יוצאים מיד.
//   call  — המונית נבנית מחוץ לתמונה · come — מגיעה ועוצרת ליד המדרכה (אותו מקום ואותה דרך כמו "הרכב שלי", economy/summon.js)
//   wait  — מחכה שהשחקן יתקרב · walk — הולכים אל הדלת האחורית · in — דלת, כניסה, ישיבה
//   go    — נוסעת בתוך התנועה (traffic.driveTo): רמזורים, זכות קדימה, פקקים · park — נצמדת למדרכה ועוצרת · out — יורדים · leave — ממשיכה לדרכה
// השחקן יושב כבובה צמודה למושב (player.puppet עם vid), והמקום שלו הוא המונית (player.setAloft) — העולם, המפה והתנועה נבנים סביבה.
import { createMeter } from './meter.js';
import { LINES, speak } from './talk.js';
import { headingOf, wrapAngle } from '../../core/util.js';

const TYPE = 'turbo_taxi', SIT = 0.46, IN_T = 1.5, OUT_T = 1.3, NEAR = 20, WAIT_MAX = 100;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const fwd = (h) => [Math.sin(h), -Math.cos(h)];
const km = (m) => (m >= 950 ? (m / 1000).toFixed(1) + ' ק"מ' : Math.max(0, Math.round(m / 50) * 50) + " מ'"); // בלי bdi: ביחידות בעברית המספר נשאר מימין

export function createRide({ ctx, call, toast, kerb, roadOf, wet, fare, store, done }) {
  const V = () => ctx.api('vehicles'), P = () => ctx.api('player'), K = () => kerb();
  let S = null, view = 'cab', said = store.n * 3, gone = null; // gone — מונית שכבר הורידה, ועומדת לנסוע לדרכה
  const meter = createMeter({ ctx, call, arrive: () => api.arrive(), stop: () => api.stopHere(), cam: () => swap() });
  const cam = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 64, ux: 0, uy: 1, uz: 0 }, look = { y: 0, p: 0, lastY: 0, lastP: 0, idle: 9, yaw: 0, init: false }, vo = {}, tv = {}, di = {};
  const at = { x: 0, y: 0, z: 0, heading: 0, speed: 0, kmh: 0, safe: () => safeSpot() }; // המקום של השחקן כל הנסיעה (player.setAloft)
  const pup = { x: 0, y: 0, z: 0, heading: 0, speed: 0, seat: 1, seatH: SIT, visible: false, rider: true, vid: null, lx: 0, ly: 0, lz: 0, lh: 0, noShade: true };
  const car = () => (S && S.vid ? V().getInto(S.vid, tv) : null);
  const local = (v, x, z) => { const s = Math.sin(v.heading), c = Math.cos(v.heading); return { x: v.x + x * c - z * s, z: v.z + x * s + z * c }; };
  const groundAt = (x, z) => { const g = call('world', 'raycastGround', x, z); return Number.isFinite(g) ? g : call('world', 'heightAt', x, z) || 0; };
  const riding = () => !!S && /^(in|yard|go|park|out)$/.test(S.ph); // step — כבר בחוץ, עולה על המדרכה

  // ---------- המקומות ----------
  /** המושב האחורי שבצד המדרכה, והנקודה שעומדים בה לידו (מקומי לרכב) */
  function seat() {
    if (S.seat) return S.seat; const sp = V().spec(TYPE) || {}, q = V().seats(S.vid).find((s) => s.id === 'rearR') || { x: 0.42, y: 0.24, z: 0.67, dz: 1.4, open: 'rearR' };
    return (S.seat = { x: q.x, y: q.y, z: q.z, open: q.open || 'rearR', sx: (sp.w || 1.8) / 2 + 0.55, dz: Number.isFinite(q.dz) ? q.dz : q.z + 0.4, w: (sp.w || 1.8) / 2, L: (sp.len || 4.6) / 2 });
  }
  const dry = (x, z) => P().canStand(x, z) && !wet(x, z);
  /** איפה עומדים אחרי שיורדים: ליד הדלת של המונית; תפוס או מים — הנקודה הקרובה על המדרכה */
  function footBy(v) {
    const q = seat(), walk = (p) => dry(p.x, p.z) && !call('city', 'onRoad', p.x, p.z) && Math.abs(groundAt(p.x, p.z) - v.y) < 1;
    for (let x = q.sx + 0.2; x < q.sx + 6; x += 0.4) for (const z of [q.dz, q.dz - 1.4, q.dz + 1.6]) { const p = local(v, x, z); if (walk(p)) return p; }
    for (let r = 3; r < 16; r += 1.5) for (let i = 0; i < 12; i++) { const a = v.heading + Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.52, p = { x: v.x + Math.sin(a) * r, z: v.z - Math.cos(a) * r }; if (walk(p)) return p; } // כביש רחב או רחבה: המדרכה הקרובה, קודם בצד של הדלת
    const r = P().roadSpot(v.x, v.z); return { x: r.x, z: r.z };
  }
  /** ליד הדלת של המקום: על הרצפה, לא במים ולא בתוך קיר, ופונים אל הדלת */
  function footDoor(d) {
    let n = Number.isFinite(d.nx) ? [d.nx, d.nz] : null; if (!n) { const q = call('world', 'nearestRoad', d.x, d.z, 200), D = q ? Math.hypot(q.x - d.x, q.z - d.z) : 0; if (D > 3) n = [(q.x - d.x) / D, (q.z - d.z) / D]; } // בלי כיוון לדלת: לצד הכביש
    const y0 = groundAt(d.x, d.z), ok = (x, z) => dry(x, z) && !call('city', 'onRoad', x, z) && Math.abs(groundAt(x, z) - y0) < 2.5;
    const face = (x, z) => ({ x, z, heading: headingOf(d.x - x, d.z - z) });
    if (n) for (const r of [2.6, 3.6, 5, 7, 9]) for (const a of [0, 0.5, -0.5]) { const c = Math.cos(a), s = Math.sin(a), x = d.x + (n[0] * c - n[1] * s) * r, z = d.z + (n[0] * s + n[1] * c) * r; if (ok(x, z)) return face(x, z); }
    if (!n && ok(d.x, d.z)) return { x: d.x, z: d.z, heading: 0 };
    for (const r of [3, 5, 8, 12, 17, 24]) for (let i = 0; i < 12; i++) { const a = i * 0.5236, x = d.x + Math.sin(a) * r, z = d.z - Math.cos(a) * r; if (ok(x, z)) return face(x, z); }
    const r = P().roadSpot(d.x, d.z); return { x: r.x, z: r.z, heading: headingOf(d.x - r.x, d.z - r.z) };
  }
  function safeSpot() { const v = car(); if (!v) return { x: at.x, z: at.z, heading: 0 }; const r = P().roadSpot(v.x, v.z); return { x: r.x, z: r.z, heading: r.heading || 0 }; } // שמירה באמצע: על המדרכה הקרובה
  /** איפה המונית עוצרת ביעד: ליד המדרכה, הכי קרוב לדלת */
  function kerbAt(q) { const p = { x: q.x, z: q.z, y: groundAt(q.x, q.z), heading: q.h || 0 }; return K().plan(p, TYPE, S && S.vid, true); }

  // ---------- ההזמנה ----------
  function start(dest, mode, q) {
    abort('new'); view = 'cab'; S = { ph: 'call', t: 0, hadGps: call('ui', 'gps') || null, dest, mode, q, vid: null, n: store.n, gone: 0, len: 1, pay: 0 }; look.init = false; call('vehicles', 'prep', TYPE, null);
    const road = q.at || q.ferry || null; S.road = road; S.ferry = q.ferry && mode === 'watch' ? q.ferry : null; S.name = S.ferry ? S.ferry.name : dest.name || 'הנקודה שסימנת';
    if (!q.pick || (mode === 'watch' && !road)) { S.mode = 'now'; S.ph = 'jump'; hop(); return; } // מאי או מהשטח: מגיעים ישר
    toast('המונית בדרך אליך', { kind: 'ok', ms: 2200 }); ctx.emit('taxi:called', { mode, name: S.name });
  }
  const phase = (ph) => { S.ph = ph; S.t = 0; };
  function begin() {
    const p = P().position(), pl = K().plan(p, TYPE, null); if (!pl) { toast('אין כאן מקום שהמונית תעצור בו. כמה צעדים משם, ומזמינים שוב', { kind: 'warn', ms: 4200 }); S = null; return; }
    const a = pl.pts[pl.pts.length - 1], vid = V().spawn(TYPE, { x: a.x, z: a.z, heading: a.h }, { driver: 'ai' }); if (!vid) { toast('אין מונית פנויה כרגע', { kind: 'warn' }); S = null; return; }
    S.yard = pl.s.off == null; S.vid = vid; V().setLocked(vid, true, 'המונית מחכה לנוסע'); park(pl, a.d > 5 ? Math.max(6, (2 * a.d) / clamp(a.d / 11, 0.9, 2.3)) : 0); phase('come');
  }
  /** עצירה ליד המדרכה לאורך pl.pts. v0 — המהירות עכשיו; from — המקום של המונית, אם היא כבר נוסעת */
  function park(pl, v0, from) {
    const pts = pl.pts, D0 = pts[pts.length - 1].d || 0; let d = D0, err = null;
    if (from) { let bd = 1e9; for (const q of pts) { const e = Math.hypot(q.x - from.x, q.z - from.z); if (e < bd) { bd = e; d = q.d; } } const q = K().along(pts, d); err = { x: from.x - q.x, z: from.z - q.z, h: wrapAngle(from.heading - q.heading) }; }
    S.k = { pts, d, D: Math.max(0.1, d), v: v0, a: clamp((v0 * v0) / (2 * Math.max(0.5, d)), 0.5, 7), err, hold: 0, n: 0, s: pl.s };
  }
  /** צעד אחד של העצירה; true — עומדת */
  function parkStep(dt) {
    const k = S.k; if (k.d <= 0.04) return true;
    if (k.n++ % 6 === 0) { const q = pose(Math.max(0, k.d - 3.4 - k.v * 0.15)); k.block = !K().clear(q, TYPE, S.vid); }
    if (k.block && k.hold < 5) { k.v = Math.max(0, k.v - 9 * dt); if (k.v < 0.05) k.hold += dt; } else { const want = Math.sqrt(2 * k.a * k.d); k.v = Math.max(0.5, Math.min(want, k.v + 2.2 * dt)); }
    k.d = Math.max(0, k.d - k.v * dt); const q = pose(k.d); q.speed = k.v; V().ride(S.vid, q, dt); return k.d <= 0.04;
  }
  function pose(d) { const k = S.k, q = K().along(k.pts, d); if (k.err) { const f = sm(d / k.D); q.x += k.err.x * f; q.z += k.err.z * f; q.heading += k.err.h * f; } return q; }
  const honk = () => { const v = car(); if (!v) return; V().flash(S.vid, 2.2); call('audio', 'play', 'horn', { x: v.x, y: v.y + 1, z: v.z, d: 0.14, volume: 0.8, ref: 14, prio: 4 }); };

  // ---------- עולים ----------
  function boardWalk() {
    const v = car(), q = seat(), p = P().position(), dx = p.x - v.x, dz = p.z - v.z, c = Math.cos(v.heading), s = Math.sin(v.heading), lx = dx * c + dz * s, lz = -dx * s + dz * c;
    const legs = []; if (lx < q.w + 0.1) { const e = lz > -0.4 ? 1 : -1; if (Math.abs(lz) < q.L + 0.5) legs.push([Math.min(lx, -(q.w + 0.7)), e * (q.L + 0.9)]); legs.push([q.sx + 0.2, e * (q.L + 0.9)]); } legs.push([q.sx, q.dz]);
    S.legs = legs.map(([x, z]) => local(v, x, z)); S.leg = -1; P().setControlEnabled(false); phase('walk'); nextLeg();
  }
  function nextLeg() { S.leg++; S.legT = 0; const q = S.legs[S.leg]; if (!q) { P().walkTo(null); phase('in'); S.from = { ...P().position() }; return; } P().walkTo(q.x, q.z); }
  /** יוסף בין הדלת למושב. k: ‏0 בחוץ, 1 יושב */
  function body(k, v) {
    const q = seat(), a = sm(k), x = q.sx + (q.x - q.sx) * a, z = q.dz + (q.z - q.dz) * a, w = local(v, x, z), y0 = groundAt(w.x, w.z);
    pup.vid = null; pup.x = w.x; pup.z = w.z; pup.y = y0 + (v.y + q.y - 0.08 - y0) * a; pup.heading = v.heading + (k < 0.45 ? -Math.PI / 2 * (1 - k / 0.45) : 0); pup.speed = k > 0.05 && k < 0.5 ? 0.8 : 0; pup.seat = k > 0.45 ? 1 : 0; pup.visible = true; P().puppet(pup);
  }
  function sit() {
    const q = seat(); pup.vid = S.vid; pup.lx = q.x; pup.ly = q.y - 0.08; pup.lz = q.z + 0.1; pup.lh = 0; pup.speed = 0; pup.seat = 1; pup.visible = view === 'out'; place(); P().setAloft(at); P().puppet(pup);
    call('audio', 'roomRadio', true); call('audio', 'play', 'doorClose', { v: 0.7 });
  }
  function place() { const v = car(); if (!v) return; at.x = v.x; at.y = v.y + 0.3; at.z = v.z; at.heading = v.heading; at.speed = Math.abs(v.speed || 0); at.kmh = at.speed * 3.6; pup.x = v.x; pup.y = v.y + 0.3; pup.z = v.z; pup.heading = v.heading; }

  // ---------- נוסעים ----------
  function depart() {
    // אספה אותנו מרחבה רחוקה מהכביש: מעבר רגעי, והיא כבר על הכביש
    if (S.yard) { S.yard = false; const v = car(), r = roadOf({ x: v.x, z: v.z }, 300), pl = r && kerbAt(r); if (pl) { const vid = S.vid, go = () => { if (!S || S.vid !== vid) return; V().teleport(vid, { x: pl.s.x, z: pl.s.z, heading: pl.s.h }); place(); look.init = false; if (!ctx.sync) setTimeout(() => call('ui', 'fade', false, 260), 120); depart(); }; phase('yard'); if (ctx.sync) go(); else { call('ui', 'fade', true, 180); setTimeout(go, 200); } return; } }
    const pl = kerbAt(S.road); S.plan = pl; const q = pl && pl.pts[pl.pts.length - 1], to = pl ? { x: q.x, z: q.z, h: q.h } : { x: S.road.x, z: S.road.z };
    if (!call('traffic', 'driveTo', S.vid, to)) { if (S.mode === 'watch') toast('הכביש סגור לשם עכשיו, אז מגיעים ישר', { ms: 3000 }); if (S.mode === 'watch') S.q = { ...S.q, now: S.q.watch }; S.mode = 'now'; S.to = to; phase('go'); S.cut = 0.2; inside(true); return; }
    S.to = to; const i = call('traffic', 'driveInfo', S.vid, to, di); S.len = Math.max(60, (i && i.left) || S.q.way || 100); S.left = S.len; phase('go'); inside(true); S.best = S.left; S.bestT = 0; S.talk = 2.2; S.lines = 0; S.cut = S.mode === 'now' ? 2.6 : 0;
    if (S.mode === 'watch') { meter.show({ name: S.name, free: S.q.free }); hideGps(); } ctx.emit('taxi:ride', { on: true, mode: S.mode });
  }
  const inside = (on) => V().passenger(on && view === 'cab' ? S.vid : null); // התא החי של הרכב, והחיתוך הקרוב של המצלמה (vehicles)
  function hideGps() { call('ui', 'setGps', { x: S.dest.x, z: S.dest.z, kind: 'user', label: S.name }); }
  /** ה-GPS שהיה לפני הנסיעה חוזר (המטרה של המשימה); נשארה הליכה עד הדלת — הוא מכוון אליה */
  function gpsBack() {
    const D = S.ferry ? S.ferry.door : S.dest, name = S.ferry ? S.ferry.name : S.dest.name, had = S.hadGps, p = P().position(), walk = Math.hypot(p.x - D.x, p.z - D.z) > 30 && S.stop !== 1, same = had && Math.hypot(had.x - S.dest.x, had.z - S.dest.z) < 12;
    if (had && !had.user) call('ui', 'setGps', { x: had.x, z: had.z, label: had.label }); else if (walk) call('ui', 'setGps', { x: D.x, z: D.z, kind: 'user', label: name }); else if (had && !same) call('ui', 'setGps', { x: had.x, z: had.z, kind: 'user', label: had.label }); else call('ui', 'setGps', null);
  }
  const k01 = () => clamp(1 - (S.left || 0) / S.len, 0, 1);
  function drive(dt) {
    const v = car(); if (!v) { lost(); return; }
    if (S.cut > 0 && (S.cut -= dt) <= 0) { hop(); return; } if (S.mode === 'now') return;
    if ((S.tick = (S.tick || 0) + 1) % 6) return; const i = call('traffic', 'driveInfo', S.vid, S.to, di), dd = dt * 6;
    if (!i) { if (!call('traffic', 'driveTo', S.vid, S.to)) hop(true); return; } // התנועה לא זמינה: מגיעים ישר, באותו מחיר
    const past = i.last && i.kind === 'road' && (i.left == null || i.left < -4 - (S.plan ? S.plan.pts[S.plan.pts.length - 1].d || 0 : 0)); // to — תחילת הבלימה, והמקום עצמו מעט אחריו
    if (i.left != null) S.left = Math.max(0, Math.min(i.left, S.left + 400)); else if (i.last) S.left = Math.hypot(S.to.x - v.x, S.to.z - v.z);
    // לעצור כאן: המקום הפנוי הראשון בהמשך הרחוב
    if (S.stop) { const s = Math.max(1, v.speed), need = (s * s) / 5 + 5, pl = i.kind === 'road' ? K().ahead({ ...v }, TYPE, S.vid, need, need + 34) : null; if (pl) { pullIn(pl, v); return; } }
    // היעד קרוב: נצמדים למדרכה
    else if (S.plan && S.left < 130) {
      if (!S.fresh) { S.fresh = true; const pl = kerbAt(S.road); if (pl && Math.hypot(pl.s.x - S.plan.s.x, pl.s.z - S.plan.s.z) < 40 && Math.abs(wrapAngle(pl.s.h - S.plan.s.h)) < 0.6) S.plan = pl; } // מי חונה שם עכשיו
      let b = null, bd = 5; /* גם מהנתיב השני */ for (const q of S.plan.pts) { const e = Math.hypot(q.x - v.x, q.z - v.z); if (e < bd) { bd = e; b = q; } }
      if (b && Math.abs(wrapAngle(b.h - v.heading)) < 0.45 && b.d > 3 && ((v.speed * v.speed) / (2 * b.d) > 1.5 || b.d < 9 || v.speed < 5)) { pullIn(S.plan, v); return; }
    }
    if (past && !S.stop) { S.miss = (S.miss || 0) + dd; if (S.miss > 7) { S.miss = 0; S.round = (S.round || 0) + 1; if (S.round > 2 || !call('traffic', 'driveTo', S.vid, S.to)) S.stop = 2; } } // עבר את המקום: סיבוב אחד, ואז עוצר במקום הראשון שיש
    // פקק שלא נפתר
    if (S.left < S.best - 4) { S.best = S.left; S.bestT = 0; } else if (i.reason !== 'signal') S.bestT += dd; if (S.left > S.best + 60) S.best = S.left;
    if (S.bestT > 9 && !S.cleared) { S.cleared = true; const [fx, fz] = fwd(v.heading); call('traffic', 'clearArea', v.x + fx * 14, v.z + fz * 14, 9); }
    if (S.bestT > 16) { S.bestT = 0; S.cleared = false; const q = call('traffic', 'wayAhead', S.vid, 140); if (q && S.left > 220) skip(q); else { hop(true); return; } }
    if (S.bestT > 6 && S.left < 70 && !S.stop) S.stop = 2; // תור ממש לפני היעד: יורדים כאן
    // מה הנהג אומר
    if ((S.talk -= dd) < 0) { if (!S.lines) say('hi'); else if (S.lines < 4) say('way'); S.lines++; S.talk = S.lines < 4 ? 32 + (said % 3) * 9 : 1e9; }
    else if (i.reason === 'signal' && i.stop > 3 && !S.red && S.lines && S.talk > 8 && S.talk < 26) { S.red = true; say('red'); }
    meter.set({ k: k01(), left: km(S.left), pay: fare(S.q, k01(), false), now: fare(S.q, k01(), true), stop: !!S.stop });
  }
  function say(g) { speak(call, g, said++); }
  function pullIn(pl, v) { call('traffic', 'release', S.vid); V().setControls(S.vid, {}); park(pl, Math.max(1, Math.abs(v.speed)), { x: v.x, z: v.z, heading: v.heading }); phase('park'); }
  /** עוקפים פקק: מסך רגעי, והמונית כבר אחריו */
  function skip(q) { const vid = S.vid, go = () => { if (!S || S.vid !== vid) return; call('traffic', 'clearArea', q.x, q.z, 16); V().teleport(vid, q); call('traffic', 'driveTo', vid, S.to); place(); look.init = false; }; if (ctx.sync) { go(); return; } call('ui', 'fade', true, 180); setTimeout(() => { go(); setTimeout(() => call('ui', 'fade', false, 260), 120); }, 200); }
  /** המונית נעלמה (הושמדה, פונתה): השחקן על המדרכה הקרובה */
  function lost() { const x = at.x, z = at.z, was = riding(); clean(); if (was) { const r = P().roadSpot(x, z); P().teleport(r.x, r.z, r.heading || 0); } }

  // ---------- להגיע מיד ----------
  /** מסך קצר, והמונית כבר עומדת ביעד. העיר סביב היעד נבנית מאחורי המסך (src/ui/warp.js · travel) */
  function hop(same = false) { // same — לא השחקן ביקש לקצר: המחיר של הנסיעה הרגילה
    const D = S.dest, was = S, paid = same ? S.q.watch : S.ph === 'jump' ? S.q.now : fare(S.q, S.mode === 'now' ? 0 : k01(), true), mins = (Math.max(0.4, S.mode === 'now' ? S.q.km : (S.left || 0) / 1000) / 38) * 60; S.ph = 'jump'; S.t = 0; meter.hide();
    call('ui', 'travel', D.x, D.z, S.name2 || D.name || 'הנקודה שסימנת', () => {
      if (S !== was) return; free(); if (S.vid) V().despawn(S.vid); S.vid = null; S.seat = null;
      const road = roadOf(D), pl = road && kerbAt(road); let spot = null;
      if (pl && road.d < 90) { call('traffic', 'clearArea', pl.s.x, pl.s.z, 9); S.vid = V().spawn(TYPE, { x: pl.s.x, z: pl.s.z, heading: pl.s.h }, { driver: 'ai' }) || null; if (S.vid) { V().setLocked(S.vid, true, 'המונית ממשיכה לדרכה'); const v = car(); if (Math.hypot(v.x - D.x, v.z - D.z) < 34) { spot = footBy(v); spot.heading = headingOf(D.x - spot.x, D.z - spot.z); } } }
      if (!spot) spot = footDoor(D); P().teleport(spot.x, spot.z, spot.heading); clock(mins); S.land = { ...spot };
      end(paid, D.name);
    }, { title: D.name || 'הנקודה שסימנת', sub: 'נוסעים במונית טורבו…', icon: '🚕', row: ['מוניות טורבו', `${S.q.km.toFixed(1)} ק"מ`, 'תכף מגיעים'] });
  }
  function clock(min) { const t = call('core', 'time') || {}; if (!Number.isFinite(t.tod)) return; let h = t.tod + min / 60, d = Number.isFinite(t.day) ? t.day : null; if (h >= 24) { h -= 24; if (d != null) d++; } if (d != null) call('core', 'setTime', h, d); else call('core', 'setTime', h); }

  // ---------- יורדים ----------
  function getOut() { phase('out'); S.pay = fare(S.q, S.stop === 1 ? k01() : 1, false); meter.hide(); camOff(); pup.visible = true; say(S.stop === 1 ? 'off' : S.ferry ? 'pier' : 'bye'); }
  /** סוף הנסיעה: תשלום, הודעה, ומה עם הרכב שלי */
  function end(pay, name) {
    const q = S.q, got = pay > 0 && call('economy', 'spend', Math.min(pay, call('economy', 'money') || 0), 'taxi'); void got; const mine = call('economy', 'favoriteCar');
    done(S.dest); ctx.emit('taxi:arrived', { mode: S.mode, x: S.dest.x, z: S.dest.z, pay, stopped: !!S.stop });
    toast((S.stop === 1 ? 'ירדת מהמונית' : `הגעת אל ${name || 'הנקודה שסימנת'}`) + (q.free ? ' · החברה שלך, חינם' : ` · ₪${pay}`), { kind: 'ok', ms: 4200 });
    gpsBack(); if (S.ferry) toast(`אל ${S.dest.name || 'האי'} ממשיכים מכאן במעבורת`, { ms: 5200 });
    if (mine && !store.told) { store.told = true; toast('הרכב שלך נשאר במקום שלו. T מביא אותו אליך', { icon: 'car', ms: 5600 }); }
    if (S.vid) gone = { vid: S.vid, t: 0 }; S = null; ctx.emit('taxi:ride', { on: false });
  }
  /** המצלמה, הרדיו והבובה חוזרים לרגיל; השחקן עומד */
  function camOff() { call('render', 'setCameraOverride', null); V().passenger(null); }
  function free() { if (!S) return; camOff(); meter.hide(); call('audio', 'roomRadio', false); P().puppet(null); if (P().aloft() ) P().setAloft(null); P().setControlEnabled(true); if (S.vid && S.seat) V().setDoor(S.vid, S.seat.open, 0); }
  function clean() { if (!S) return; const q = S; if (q.mark) call('ui', 'removeMarker', 'taxi'); if (q.ph !== 'call' && q.ph !== 'come' && q.ph !== 'wait') free(); else meter.hide(); S = null; if (q.vid && V().get(q.vid)) gone = { vid: q.vid, t: 3 }; ctx.emit('taxi:ride', { on: false }); }
  function abort(why) {
    if (gone && (why === 'load' || why === 'dispose')) { V().despawn(gone.vid); gone = null; } if (!S || S.ph === 'jump' && why === 'moved') return false;
    const was = S.vid; if (S.ph === 'walk') P().walkTo(null); clean(); if (why === 'load' || why === 'dispose') { if (was) V().despawn(was); gone = null; } return true;
  }
  /** המונית שהורידה נכנסת לתנועה, ומשם היא רכב רגיל */
  function leaving(dt) {
    const g = gone; if ((g.t += dt) < 3.2) return; const v = V().get(g.vid); if (!v) { gone = null; return; }
    const p = P().position(); if (Math.hypot(p.x - v.x, p.z - v.z) < 2 && g.t < 12) return; // השחקן עומד צמוד
    gone = null; V().setLocked(g.vid, false); if (!call('traffic', 'driveTo', g.vid)) V().despawn(g.vid);
  }

  // ---------- הצעד ----------
  function update(dt) {
    if (gone) leaving(dt); if (!S) return; S.t += dt;
    switch (S.ph) {
      case 'call': if (S.t < 0.12 || (S.t < 1.6 && !call('vehicles', 'prep', TYPE, null))) return; if (S.t > 0.12) begin(); return;
      case 'come': if (!car()) { clean(); return; } if (parkStep(dt)) { honk(); phase('wait'); } return;
      case 'wait': {
        const v = car(); if (!v) { clean(); return; } if (S.t > WAIT_MAX) { toast('המונית לא חיכתה יותר. אפשר להזמין אחרת', { kind: 'warn' }); clean(); return; }
        const p = P().position(), d = Math.hypot(p.x - v.x, p.z - v.z); if (d > NEAR) { if (S.mode === 'now') { hop(); return; } /* הכביש רחוק, והשחקן ביקש מיד */ if (!S.mark) { S.mark = true; call('ui', 'setMarker', 'taxi', { x: v.x, z: v.z, y: v.y, label: 'המונית שלך', kind: 'user', icon: 'taxi', color: '#f2b51c' }); toast(`המונית מחכה לך, ${Math.round(d)} מ' מכאן`, { ms: 4200 }); } return; }
        if (S.mark) { S.mark = false; call('ui', 'removeMarker', 'taxi'); }
        if (P().vehicle()) { if (!S.exit) { S.exit = true; P().exit(); } if (S.t > 6) { toast('יורדים מהרכב, והמונית כאן', { ms: 3000 }); S.t = 0; S.exit = false; } return; }
        if (P().mode() === 'foot' && P().controlEnabled()) boardWalk(); return;
      }
      case 'walk': { if (!car()) { clean(); return; } S.legT += dt; if (!P().walking() || S.legT > 3.2) { const q = S.legs[S.leg], p = P().position(); if (Math.hypot(p.x - q.x, p.z - q.z) > 0.6) P().walkTo(q.x, q.z, true); nextLeg(); } return; }
      case 'in': {
        const v = car(); if (!v) { lost(); return; } const k = S.t / IN_T; V().setDoor(S.vid, seat().open, k < 0.25 ? sm(k / 0.25) : k > 0.78 ? 1 - sm((k - 0.78) / 0.22) : 1); if (!S.snd) { S.snd = true; call('audio', 'play', 'doorOpen', { v: 0.7 }); }
        body(clamp((k - 0.18) / 0.55, 0, 1), v); if (k >= 1) { sit(); depart(); } return;
      }
      case 'go': place(); keysTick(); if (S && S.ph === 'go') drive(dt); return;
      case 'park': { if (!car()) { lost(); return; } place(); if (!S.parked) { if (parkStep(dt)) { S.parked = true; S.t = 0; V().setControls(S.vid, { brake: 1, handbrake: 1 }); } } else if (S.t > 0.35) getOut(); return; }
      case 'out': {
        const v = car(); if (!v) { lost(); return; } const k = S.t / OUT_T; V().setDoor(S.vid, seat().open, k < 0.25 ? sm(k / 0.25) : k > 0.8 ? 1 - sm((k - 0.8) / 0.2) : 1); body(1 - clamp((k - 0.2) / 0.6, 0, 1), v);
        if (k >= 1) { const q = footBy(v), D = S.stop || S.ferry ? null : S.dest, n = S.ferry ? S.ferry.name : S.dest.name, s = seat(), o = local(v, s.sx, s.dz), turn = D && Math.hypot(D.x - q.x, D.z - q.z) > 1 ? headingOf(D.x - q.x, D.z - q.z) : v.heading + Math.PI / 2; free(); P().teleport(o.x, o.z, turn); S.land = { x: q.x, z: q.z, turn, n }; P().setControlEnabled(false); P().walkTo(q.x, q.z); phase('step'); } return;
      }
      case 'step': if (!P().walking() || S.t > 3) { const q = S.land, p = P().position(); P().walkTo(null); if (Math.hypot(p.x - q.x, p.z - q.z) > 0.7) P().teleport(q.x, q.z, q.turn); P().setControlEnabled(true); end(S.pay, q.n); } return; // עולים על המדרכה
      default:
    }
  }
  function keysTick() {
    const I = ctx.input, tap = (a) => { if (!I.pressed(a)) return false; I.consume(a); return true; };
    if (call('ui', 'isOpen') || S.mode === 'now') return; if (tap('camera')) swap(); if (tap('radio')) call('audio', 'nextStation'); if (tap('action')) { api.arrive(); return; } if (tap('use')) api.stopHere();
  }
  function swap() { if (!riding()) return; view = view === 'cab' ? 'out' : 'cab'; look.init = false; look.y = look.p = 0; pup.visible = view === 'out'; if (S.ph === 'go' || S.ph === 'park') P().puppet(pup); inside(true); }

  // ---------- המצלמה ----------
  function frame(alpha, dt) {
    if (!S || !(S.ph === 'go' || S.ph === 'park')) return; const o = V().object3d(S.vid); if (!o) return; o.updateMatrixWorld(); const e = o.matrixWorld.elements;
    P().viewInto(vo); if (!look.init) { look.init = true; look.lastY = vo.yaw; look.lastP = vo.pitch; look.yaw = Math.atan2(-e[8], e[10]); look.h = null; }
    const dy = wrapAngle(vo.yaw - look.lastY), dp = vo.pitch - look.lastP; look.lastY = vo.yaw; look.lastP = vo.pitch; if (Math.abs(dy) + Math.abs(dp) > 1e-4) look.idle = 0; else look.idle += dt;
    const lim = view === 'cab' ? 2.5 : Math.PI; look.y = clamp(look.y + dy, -lim, lim); look.p = clamp(look.p + dp, -0.5, 0.45); if (look.idle > 3) { const k = Math.exp(-1.6 * dt); look.y *= k; look.p *= k; }
    const X = (x, y, z) => e[0] * x + e[4] * y + e[8] * z + e[12], Y = (x, y, z) => e[1] * x + e[5] * y + e[9] * z + e[13], Z = (x, y, z) => e[2] * x + e[6] * y + e[10] * z + e[14];
    if (S.mode === 'now') { // רואים אותה יוצאת לדרך
      const r = 7.5 + S.t * 1.2, a = look.yaw + 2.5, v = o.position; if (!look.h) look.h = { x: v.x + Math.sin(a) * r, y: v.y + 2.1, z: v.z - Math.cos(a) * r }; clearLine(v, look.h); cam.x = look.h.x; cam.y = look.h.y; cam.z = look.h.z; cam.lx = v.x; cam.ly = v.y + 0.9; cam.lz = v.z; cam.ux = 0; cam.uy = 1; cam.uz = 0; cam.fov = 50;
    } else if (view === 'cab') {
      const s = Math.sin(look.y), c = Math.cos(look.y), px = 0.05 + s * 0.06, py = 1.2, pz = 0.47, t = Math.tan(look.p - 0.045); cam.x = X(px, py, pz); cam.y = Y(px, py, pz); cam.z = Z(px, py, pz);
      const qx = px + s * 5, qy = py + t * 5, qz = pz - c * 5; cam.lx = X(qx, qy, qz); cam.ly = Y(qx, qy, qz); cam.lz = Z(qx, qy, qz); const u = 0.5; cam.ux = e[4] * u; cam.uy = e[5] * u + (1 - u); cam.uz = e[6] * u; cam.fov = 68;
    } else {
      const h = Math.atan2(-e[8], e[10]); look.yaw = wrapAngle(look.yaw + wrapAngle(h - look.yaw) * (1 - Math.exp(-3.2 * dt))); const a = look.yaw + look.y, el = 0.3 - look.p, r = 7.4, v = o.position, q = { x: v.x - Math.sin(a) * r * Math.cos(el), y: v.y + 1.1 + r * Math.sin(el), z: v.z + Math.cos(a) * r * Math.cos(el) };
      clearLine(v, q); q.y = Math.max(q.y, groundAt(q.x, q.z) + 0.45); cam.x = q.x; cam.y = q.y; cam.z = q.z; cam.lx = v.x + Math.sin(a) * 1.5; cam.ly = v.y + 0.25; cam.lz = v.z - Math.cos(a) * 1.5; cam.ux = 0; cam.uy = 1; cam.uz = 0; cam.fov = 60;
    }
    call('render', 'setCameraOverride', cam);
  }
  /** קיר בין המונית למצלמה: מתקרבים */
  function clearLine(v, q) { const y = v.y + 1.4, dx = q.x - v.x, dy = q.y - y, dz = q.z - v.z, D = Math.hypot(dx, dy, dz) || 1, h = call('city', 'raycast', { x: v.x, y, z: v.z }, { x: dx / D, y: dy / D, z: dz / D }, D); if (h && Number.isFinite(h.distance)) { const k = Math.max(1.6, h.distance - 0.35) / D; if (k < 1) { q.x = v.x + dx * k; q.y = y + dy * k; q.z = v.z + dz * k; } } }

  const api = {
    start, update, frame, abort, busy: () => !!S, aboard: () => !!S && !/^(call|come|wait)$/.test(S.ph), // בדרך אלינו — אפשר להזמין מחדש, והקודמת מבוטלת
    arrive() { if (!S || S.mode === 'now') return false; if (S.ph !== 'go' || S.cut > 0) return false; say('now'); S.cut = 0.9; return true; },
    stopHere() { if (!S || S.ph !== 'go' || S.stop || S.mode === 'now' || S.cut > 0) return false; S.stop = 1; say('stop'); meter.set({ stop: true }); return true; },
    keys: () => (S && (S.ph === 'go' || S.ph === 'park') && S.mode === 'watch' ? [['F', 'להגיע עכשיו', true], ['E', 'לעצור כאן'], ['C', view === 'cab' ? 'מבט מבחוץ' : 'מבט מהמושב'], ['R', 'להחליף תחנה'], ['העכבר', 'להסתכל מסביב']] : null),
    state: () => (S ? { ph: S.ph, mode: S.mode, vid: S.vid, name: S.name, left: S.left == null ? null : Math.round(S.left), len: Math.round(S.len), k: Math.round(k01() * 100) / 100, stop: S.stop || 0, view, t: Math.round(S.t * 10) / 10, jam: Math.round((S.bestT || 0) * 10) / 10, reason: di.reason || null } : gone ? { ph: 'leave', vid: gone.vid } : null),
  };
  void LINES; return api;
}
