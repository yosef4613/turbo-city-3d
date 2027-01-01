// אזור התובלה (189): מי מזיז את המכולות בין הרכבת, המשאיות, החצר והמטוסים. קוד טהור, בלי three.
// המכולות הן רשומות של פנקס הנמל (port/sim.js): אותה מכולה שירדה מהאונייה עולה כאן למטוס, וההפך. אף מכולה לא נולדת ולא נעלמת מול השחקן —
// היא נכנסת לפנקס בתוך מטוס שעוד בגישה, ויוצאת ממנו אחרי שהמטוס המריא.
//   עגורן הרכבת (rail) ← גורר ← מנוף החצר (rtg) ← ערימה ← מנוף החצר ← גורר ← מעמיס (דלת הצד) או כבש האף ← מטוס. ובחזרה, באותה דרך.
// הגוררים נוסעים בלולאה אחת חד־סטרית (LOOP): מזרחה בחצר ומתחת לעגורן, סיבוב, ומערבה לאורך האפים. אל מטוס יורדים ממנה במסלול צד
// (נסיעה לאחור אל המעמיס, או קדימה אל תוך האף ולאחור החוצה), ומי שמאחור מחכה לפני המסלול.
import { makeRoute, at, nearS, BOX_H } from '../../../port/plan.js';
import { TRAILER_MID, TRAILER_Y } from '../../../port/sim.js';
import { PLANE_INFO } from '../layout.js';
import { CARGO } from '../../../../shared/airfield_ext.js';

const E = 0.5 * Math.PI, Y = CARGO.yard;
export const ZE = CARGO.crane.drop, ZW = 3406.4, N_TR = 5;
export const LOOP = [[1056, Y.tractorZ], [1214, Y.tractorZ], [1246, ZE], [1618, ZE], [1632, 3408], [1625, 3422], [1610, 3417], [1601, ZW], [1056, ZW]];
const TAIL = 12.4, NOSE = 4.8, CLEAR = TAIL + NOSE + 2.2; // זנב הנגרר והקבינה, ביחס לפין; המרווח בין שני פינים
const V = 7.4, VT = 3.5, VR = 2.3, VRAMP = 2.4;           // ישר, פנייה, לאחור, כבש (מ'/שנ')
export const RTG_RAIL = 17.5, RTG_CZ = (Y.legs[0] + Y.legs[1]) / 2;
// האף (bigload הישן): הכבש מתחיל לפני קצה החרטום, ועולה עד רצפת הבטן
const RAMP0 = -1.96, RAMP1 = 7.1, DECK = 2.3;
// המעמיס: מרכז, חצי אורך, גובה נמוך (ראש הנגרר), וכמה הוא נסוג כשאין עבודה
export const LD = { half: 5.5, gap: 0.3, back: 4, low: TRAILER_Y };
const wrap = (d, L) => ((d % L) + L) % L, ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** opts: { ledger (הפנקס: S, makeUnit, kill, stage), rng, gY, stands, rail: {x, top, here(), loaded(), take(i), ready(i), next(), free(), put(i, u)}, playerAt(), emit(type, e) — 'airport:cargo' לכל מכולה שעלתה למטוס; from: 'train' | 'truck' | 'yard' (עמדה בחצר מתחילת המשחק) } */
export function createCargoSim(opts) {
  const { ledger: P, gY } = opts, rnd = () => opts.rng.next();
  const R = makeRoute(LOOP, 7, true), L = R.L, _p = {}, sOf = (x, z) => nearS(R, x, z);
  const S = { t: 0, tr: [], stands: new Map(), cells: [], stats: { rail: 0, truckIn: 0, truckOut: 0, toPlane: 0, fromPlane: 0, flights: 0, late: 0 } };

  // ---------- מנוף: a — לאורך x, b — z, y — ראש המכולה ----------
  const axis = (o, k, to, v, dt) => { const d = to - o[k], s = Math.min(v, 0.25 + Math.abs(d) * 1.1) * dt; if (Math.abs(d) <= Math.max(s, 0.01)) { o[k] = to; return true; } o[k] += Math.sign(d) * s; return false; };
  const hoist = (o) => ({ x: 0, z: 0, y: 0, top: 0, vx: 5.5, vz: 3.6, vy: 3.4, job: null, queue: [], ph: 0, w: 0, cargo: null, h: E, ...o });
  function work(c, dt) {
    let j = c.job;
    if (!j) { const k = c.queue.findIndex((q) => !q.can || q.can()); if (k >= 0) { j = c.job = c.queue.splice(k, 1)[0]; c.ph = 0; c.w = 0; } else { axis(c, 'y', c.top, c.vy, dt); return; } }
    const A = c.ph < 3 ? j.from() : j.to(), top = A.y + BOX_H;
    if (c.ph === 0 || c.ph === 3) { if (axis(c, 'y', c.top, c.vy, dt) || c.y > c.top - 0.8) { const a = axis(c, 'x', A.x, c.vx, dt), b = axis(c, 'z', A.z, c.vz, dt); if (a && b) c.ph++; } } else if (c.ph === 1 || c.ph === 4) {
      const ok = c.ph === 1 ? j.ready() : j.dropReady(); axis(c, 'x', A.x, c.vx, dt); axis(c, 'z', A.z, c.vz, dt);
      if (axis(c, 'y', ok ? top : Math.min(c.top, top + 4), c.vy, dt) && ok) { c.w += dt; if (c.w > 0.9) { c.w = 0; if (c.ph === 1) { const u = c.cargo = j.take(); u.held = c; P.stage(u, c.kind); c.ph = 2; } else { const u = c.cargo; c.cargo = null; u.held = null; u.x = A.x; u.z = A.z; u.y = A.y; j.put(u); c.job = null; c.ph = 0; return; } } }
    } else if (axis(c, 'y', c.top, c.vy, dt) || c.y > top + 2.6) c.ph = 3;
    if (c.cargo) { const u = c.cargo; u.x = c.x; u.z = c.z; u.y = c.y - BOX_H; u.h = E; }
  }
  const rtg = S.rtg = hoist({ kind: 'rtg', x: Y.slots[3], z: RTG_CZ, top: gY + RTG_RAIL - 3.9, y: gY + RTG_RAIL - 3.9 });
  const rail = S.rail = opts.rail ? hoist({ kind: 'rail', x: opts.rail.x, z: ZE, top: opts.rail.top, y: opts.rail.top, i: -1 }) : null;

  // ---------- הערימה: כל תא — טור אחד. המקומות המזרחיים ליוצאות (במטוס), המערביים למה שהגיע במטוס: משאית נוסעת מערבה, וגורר מזרחה — ושניהם מורידים לפני שהם לוקחים ----------
  Y.slots.forEach((x, k) => { for (const z of Y.rows) S.cells.push({ x, z, k, out: k > 2, us: [], rsv: 0, lock: false }); });
  const cellY = (n) => gY + n * (BOX_H + 0.02);
  function place(u, c) { u.x = c.x; u.z = c.z; u.y = cellY(c.us.length); u.h = E; u.held = null; u.truck = null; u.cell = c; u.t = S.t; c.us.push(u); P.stage(u, 'airyard'); }
  function one(kind) { const u = P.makeUnit(kind); u.boxes.length = 1; u.boxes[0].oz = 0; u.busy = false; return u; }
  const freeCell = (out) => { let b = null, bs = 1e9; for (const c of S.cells) { const n = c.us.length + c.rsv; if (c.out !== out || n >= Y.tiers || c.lock) continue; const s = n + rnd() * 0.8; if (s < bs) { bs = s; b = c; } } return b; };
  const topOf = (out, big = null) => { let b = null, t = 1e9; for (const c of S.cells) { const u = c.us[c.us.length - 1]; if (!u || c.out !== out || c.lock || c.rsv || u.busy || (big !== null && (u.boxes[0].len > 9) !== big)) continue; const q = u.t - (u.boxes[0].hist.includes('sts') ? 2e5 : u.boxes[0].hist.length > 2 ? 1e5 : 0); if (q < t) { t = q; b = u; } } return b; };
  const count = (out) => S.cells.reduce((n, c) => n + (c.out === out ? c.us.length : 0), 0);
  for (let i = 0; i < 13; i++) place(one(rnd() < 0.5 ? '40' : '20'), freeCell(i < 9));

  // ---------- מסלולי הצד ----------
  // זווית הנגרר לאורך המסלול, מחושבת פעם אחת בנסיעה קדימה; לאחור — אותה דרך בדיוק, בהיפוך
  function branch(pts, r) { const B = makeRoute(pts, r), n = Math.ceil(B.L / 0.5) + 1, th = new Float32Array(n); let a = at(B, 0, _p).h, px = _p.x, pz = _p.z; for (let i = 0; i < n; i++) { at(B, i * 0.5, _p); const d = Math.hypot(_p.x - px, _p.z - pz); if (d > 1e-5) a += Math.sin(Math.atan2(_p.x - px, -(_p.z - pz)) - a) * d / 9.4; px = _p.x; pz = _p.z; th[i] = a; } B.th = th; return B; }
  const deckX = (s) => s.x - PLANE_INFO['AC-CG-01'].fw / 2 - LD.gap - LD.half;              // מרכז המעמיס כשהוא צמוד לדלת
  for (const s of opts.stands) {
    const xp = deckX(s) - LD.half - 0.4 - TAIL, xn = xp - 10, side = branch([[xp, s.box && s.load === 'side' ? s.box.z : 3449], [xn, s.box && s.load === 'side' ? s.box.z : 3449], [xn, ZW], [xn - 42, ZW]], 9);
    const nose = branch([[s.x + 40, ZW], [s.x, ZW], [s.x, s.zNose + 23]], 9);
    S.stands.set(s.id, { s, p: null, kind: null, side, nose, zd: s.box && s.load === 'side' ? s.box.z : 3449, sideS: sOf(xn - 42, ZW), sideHold: sOf(xn, ZW) - 22, noseS: sOf(s.x + 40, ZW), noseHold: sOf(s.x + 40, ZW) - CLEAR - 4, ins: [], out: 0, sent: 0, on: false, done: false, who: null, ld: { x: deckX(s) - LD.back, want: 0, lift: 0, box: null, mode: '', w: 0 }, t: 0 });
  }
  // קטע הלולאה שכל עבודה תופסת (מי שמאחור מחכה לפניו). שתי עבודות שהקטעים שלהן נוגעים — אחת אחרי השנייה
  const zone = (q, kind) => (kind === 'nose' ? [q.noseHold, q.noseS + 58] : [q.sideHold, q.sideS + NOSE + 0.5]);
  const off = (o) => !!o.br && !o.dir; // עומד ליד המעמיס או בתוך הבטן: הלולאה פנויה
  const clash = (q, kind, out = false) => { const a = zone(q, kind); for (const o of S.stands.values()) if (o !== q && o.who && !off(o.who) && (!out || o.who.br)) { /* out — מי שיוצא קודם למי שרק תפס תור */ const b = zone(o, o.who.brKind); if (wrap(b[0] - a[0], L) < a[1] - a[0] || wrap(a[0] - b[0], L) < b[1] - b[0]) return true; } return false; };

  // ---------- גוררים ----------
  // job: { pick: {kind: 'yard'|'rail'|'side'|'nose', …}, drop: {…} }. stage: 'pick' → 'drop' → null. on — על הלולאה, br — במסלול צד
  const HOME = sOf(1070, Y.tractorZ);
  for (let i = 0; i < N_TR; i++) S.tr.push({ i, s: wrap(HOME - i * CLEAR, L), v: 0, job: null, leg: null, br: null, bs: 0, dir: 0, here: false, cargo: null, x: 0, z: 0, h: 0, th: 0, gy: gY, pitch: 0, tp: 0, col: i % 3, w: 0, wait: 0, lap: false, init: false });
  const stopS = (q) => (q.kind === 'yard' ? sOf(q.cell.x, Y.tractorZ) + TRAILER_MID : q.kind === 'rail' ? sOf(opts.rail.x, ZE) + TRAILER_MID : q.kind === 'side' ? q.st.sideS : q.st.noseS);
  function setLeg(t, leg) { t.leg = leg; t.here = false; t.to = leg ? stopS(t.job[leg]) : 0; if (leg && t.job[leg].kind === 'yard') callRtg(t, leg); }
  const center = (t) => ({ x: t.x - Math.sin(t.th) * TRAILER_MID, z: t.z + Math.cos(t.th) * TRAILER_MID, y: t.gy + TRAILER_Y });
  const arriving = (t, x, z) => (t.here ? center(t) : { x, z, y: gY + TRAILER_Y });
  function callRtg(t, leg) {
    const q = t.job[leg], c = q.cell, near = () => t.leg === leg && (t.here || (!t.br && wrap(t.to - t.s, L) < 60 && !S.tr.some((o) => o !== t && !o.br && wrap(o.s - t.s, L) < wrap(t.to - t.s, L) + CLEAR))); // מרימים מראש רק למי שאין אף אחד לפניו
    if (leg === 'pick') rtg.queue.push({ can: near, from: () => ({ x: c.x, z: c.z, y: q.u.y }), ready: () => true, take: () => { c.us.pop(); c.lock = false; q.u.cell = null; return q.u; }, to: () => arriving(t, c.x, Y.tractorZ), dropReady: () => t.here, put: (u) => { load(t, u); next(t); } });
    else rtg.queue.push({ can: near, from: () => arriving(t, c.x, Y.tractorZ), ready: () => t.here, take: () => { const u = t.cargo; t.cargo = null; next(t); return u; }, to: () => ({ x: c.x, z: c.z, y: cellY(c.us.length) }), dropReady: () => true, put: (u) => { c.rsv--; u.busy = false; place(u, c); } });
  }
  function load(t, u) { t.cargo = u; u.held = t; P.stage(u, 'tractor'); carry(t); }
  function carry(t) { const u = t.cargo; if (!u) return; const c = center(t); u.x = c.x; u.z = c.z; u.y = c.y; u.h = t.th; u.truck = t.tp || t.pitch || t.gy > gY + 0.02 ? t : null; } // על הכבש — מצויר עם השיפוע (draw.js)
  function next(t) { if (t.leg === 'pick') setLeg(t, 'drop'); else { t.job = null; t.leg = null; t.here = false; } }
  // מי לפניי, על הלולאה. מי שבמסלול צד חוסם רק דרך ה-hold שלו, וגם כשהוא מחכה לצאת מעל 8 שנ' (אחרת זרם של גוררים נועל אותו בעמדה)
  function ahead(t) { let g = 1e9, who = null; for (const o of S.tr) { if (o === t || o.br) continue; const d = wrap(o.s - t.s, L); if (d < g) { g = d; who = o; } } t.who = who; return g - CLEAR; }
  function holds(t) { let g = 1e9; for (const q of S.stands.values()) { const o = q.who; if (!o || o === t || (off(o) && !(o.leave && o.wait > 8)) || (!o.br && wrap(t.s - o.s, L) < 220)) continue; /* אני לפניו — ממשיך */ const h = o.brKind === 'nose' ? q.noseHold : q.sideHold, d = wrap(h + 0.3 - t.s, L) - 0.3; if (d < 200) g = Math.min(g, Math.max(0, d)); } return g; }
  function person(t) { const m = opts.playerAt && opts.playerAt(); if (!m) return 1e9; const s = t.dir < 0 ? -1 : 1, fx = Math.sin(s < 0 ? t.th : t.h) * s, fz = -Math.cos(s < 0 ? t.th : t.h) * s, dx = m.x - t.x, dz = m.z - t.z, a = dx * fx + dz * fz; return a > 0 && a < 34 && Math.abs(dx * fz - dz * fx) < 2.5 ? a - (s < 0 ? TAIL : NOSE) - 2 - (m.half || 0) : 1e9; }
  function pose(t, x, z, h) {
    if (!t.init) { t.init = true; t.th = h; } else { const mx = x - t.x, mz = z - t.z, d = Math.hypot(mx, mz); if (d > 1e-5) t.th += Math.sin(Math.atan2(mx, -mz) - t.th) * d / 9.4; }
    t.x = x; t.z = z; t.h = h; t.gy = gY; t.pitch = t.tp = 0; carry(t);
  }
  const rampY = (st, z) => DECK * Math.max(0, Math.min(1, (z - st.s.zNose - RAMP0) / (RAMP1 - RAMP0)));
  function tractor(t, dt) {
    if (t.br) { inBranch(t, dt); return; }
    let vm = V; at(R, wrap(t.s + 7, L), _p); if (Math.abs(ang(_p.h - t.h)) > 0.12) vm = VT;
    let d = 1e9;
    if (t.leg) { const q = t.job[t.leg], k = q.kind; d = wrap(t.to - t.s, L); if (d > L - 1) d = 0;
      if (k === 'side' || k === 'nose') { // תופסים את המסלול כשנכנסים אליו; עד אז מחכים לפניו
        const h = k === 'side' ? q.st.sideHold : q.st.noseHold, dh = wrap(h - t.s, L);
        if (q.st.who !== t) { if (!q.st.who && q.st.t > 20 && (dh < 30 || dh > L - 60) && !clash(q.st, k) && !S.tr.some((o) => o !== t && !o.br && wrap(o.s - t.s, L) < wrap(t.to - t.s, L) + CLEAR)) { q.st.who = t; t.brKind = k; } else if (dh < 200) d = Math.min(d, dh); else if (dh > L - 60) d = 0; } }
    } else if (!t.lap) { d = wrap(HOME - t.s, L); if (d > L - 2) d = 0; }
    const g = Math.min(ahead(t), holds(t)); if (t.who && !t.who.leg && !t.who.lap && g < 24 && t.leg) t.who.lap = true; // עומד בלי עבודה וחוסם — עושה סיבוב
    if (t.lap && (t.leg || wrap(HOME - t.s, L) > L - 30 - dt * V)) { if (t.leg || (t.lapS = (t.lapS || 0) + 1) > 1) { t.lap = false; t.lapS = 0; } }
    vm = Math.min(vm, Math.sqrt(Math.max(0, 2 * 1.3 * d)) + (d > 0.02 ? 0.06 : 0), Math.max(0, g * 0.6), Math.max(0, person(t) * 0.7));
    t.v += Math.max(-3.4 * dt, Math.min(1.2 * dt, vm - t.v)); if (t.v < 0) t.v = 0;
    const ds = Math.min(t.v * dt, d); t.s = wrap(t.s + ds, L); at(R, t.s, _p); pose(t, _p.x, _p.z, _p.h);
    t.wait = t.v < 0.05 && t.leg ? t.wait + dt : 0;
    if (t.leg && d - ds < 0.03) { t.v = 0; const q = t.job[t.leg]; if (q.kind === 'side' || q.kind === 'nose') { if (q.st.who === t) { t.br = q.kind === 'side' ? q.st.side : q.st.nose; t.bs = q.kind === 'side' ? t.br.L : 0; t.dir = q.kind === 'side' ? -1 : 1; t.w = 0; t.st = q.st; } } else t.here = true; }
  }
  // במסלול צד: side — לאחור עד המעמיס (bs=0), מחכים, וקדימה חזרה. nose — קדימה אל תוך הבטן (bs=L), מחכים, ולאחור חזרה
  function inBranch(t, dt) {
    const B = t.br, q = t.st, side = B === q.side, end = t.dir < 0 ? 0 : B.L, d = t.dir ? Math.abs(end - t.bs) : 0, inside = !side && t.z > q.s.zNose - 16;
    let vm = 0;
    if (t.dir) {
      vm = t.dir < 0 ? VR : side ? 5 : V; at(B, Math.min(B.L, t.bs + 6), _p); if (t.dir > 0 && Math.abs(ang(_p.h - t.h)) > 0.1) vm = Math.min(vm, VT); if (inside) vm = Math.min(vm, VRAMP);
      if (!side && t.dir > 0 && !q.on && !inside) vm = 0;   // האף עוד לא פתוח
      vm = Math.min(vm, Math.sqrt(2 * 0.9 * d) + 0.05, Math.max(0, person(t) * 0.6));
    }
    t.v += Math.max(-3 * dt, Math.min(1 * dt, vm - t.v)); if (t.v < 0) t.v = 0;
    const ds = Math.min(d, t.v * dt); t.bs += t.dir * ds; at(B, t.bs, _p); const k = t.bs / 0.5, i = Math.min(B.th.length - 1, k | 0), a = B.th[i], b = B.th[Math.min(B.th.length - 1, i + 1)];
    t.x = _p.x; t.z = _p.z; t.h = _p.h; t.th = a + (b - a) * (k - i);
    if (side) { t.gy = gY; t.pitch = t.tp = 0; } else { const c = Math.cos(t.h), y0 = rampY(q, t.z + 0.9 * c), y1 = rampY(q, t.z - 2.8 * c), ya = rampY(q, t.z + 9.4 * Math.cos(t.th)); t.gy = gY + rampY(q, t.z); t.pitch = Math.atan2(y1 - y0, 3.7); t.tp = Math.atan2(rampY(q, t.z) - ya, 9.4); }
    carry(t); if (t.cargo && !side) t.cargo.y -= Math.sin(t.tp) * TRAILER_MID;
    t.wait = t.v < 0.05 ? t.wait + dt : 0;
    if (d - ds > 0.02) return;
    if (t.dir && end === (side ? 0 : B.L)) { t.dir = 0; t.v = 0; t.w = 0; t.here = true; return; } // במקום
    if (!t.dir && t.leave) { if (zoneFree(t, q)) { t.leave = false; t.here = false; t.dir = side ? 1 : -1; } return; }
    if (!t.dir) { if (side) return; t.w += dt; if (t.w > 4) noseSwap(t, q); return; }              // side — המעמיס מסיים ומשחרר (release)
    t.br = null; t.dir = 0; t.s = side ? q.sideS : q.noseS; q.who = null; t.st = null; t.brKind = null; t.here = false;
    if (t.leg) setLeg(t, t.leg);
  }
  /** סיים בעמדה: הוריד מכולה למטוס ויש מכולה שמחכה לרדת — נשאר ולוקח אותה; אחרת חוזר ללולאה */
  function release(t) {
    const q = t.st; t.w = 0;
    if (t.leg === 'drop' && q.p && !q.shut && q.ins.length + (q.ld.mode === 'outof' || q.ld.mode === 'down' ? 1 : 0) > q.coming) { const c = freeCell(false) || freeCell(true); if (c) { c.rsv++; q.coming++; t.job = { pick: { kind: q.kind, st: q }, drop: { kind: 'yard', cell: c } }; t.leg = 'pick'; return; } }
    t.leave = true; if (t.leg === 'pick') t.leg = 'drop'; else { t.job = null; t.leg = null; }
  }
  const zoneFree = (t, q) => { const k = t.br === q.nose ? 'nose' : 'side', z = zone(q, k), a = z[0] + 0.3, n = wrap(z[1] - a, L) + TAIL - 1; return !clash(q, k, true) && !S.tr.some((o) => o !== t && !o.br && wrap(o.s - a, L) < n); };
  function noseSwap(t, q) {
    if (t.leg === 'drop') { const u = t.cargo; t.cargo = null; hide(u, q); S.stats.toPlane++; } else { const u = q.ins.shift(); q.coming--; u.hidden = false; u.truck = null; load(t, u); S.stats.fromPlane++; }
    release(t);
  }
  // המטוס כבר לא כאן (משמרת במגדל, או מי שלא חיכה): מי שבדרך אליו מבטל, ומי שכבר נושא לו מכולה מחזיר אותה לחצר
  const jobAt = (t, q) => !!t.job && ((t.leg === 'pick' && t.job.pick.st === q) || t.job.drop.st === q);
  function evict(q) {
    for (const u of q.ins) { u.air = 'in'; q.p.boxes.push(u); } q.ins = []; if (q.ld.box) { const u = q.ld.box; u.cut = 0; q.ld.box = null; hide(u, q); } q.ld.mode = ''; q.coming = 0;
    for (const t of S.tr) if (jobAt(t, q)) {
      const go = t.br ? (t.dir = t.br === q.nose ? -1 : 1, t.here = false, t.leave = false, true) : false;
      if (t.cargo) { const c = freeCell(true) || freeCell(false); c.rsv++; t.job = { pick: null, drop: { kind: 'yard', cell: c } }; t.leg = 'drop'; if (!go) setLeg(t, 'drop'); } else if (t.leg === 'pick' && t.job.pick.kind === 'yard') { const c = freeCell(true) || freeCell(false); c.rsv++; t.job.drop = { kind: 'yard', cell: c }; } else { if (t.job.drop.cell) t.job.drop.cell.rsv--; t.job = null; t.leg = null; t.here = false; }
      if (!go && q.who === t) { q.who = null; t.brKind = null; }
    }
  }
  const hide = (u, q) => { u.truck = HID; u.hidden = true; u.held = null; u.x = q.s.x; u.z = q.s.zNose + 25; u.y = gY + 3; const h = u.boxes[0].hist, from = h.includes('train') ? 'train' : h.includes('truck') ? 'truck' : 'yard'; P.stage(u, 'plane'); q.p.boxes.push(u); if (opts.emit && q.p.phase === 'parked') opts.emit('airport:cargo', { plane: q.p.id, stand: q.s.id, from, n: 1, num: u.boxes[0].num }); };
  const HID = { hid: true }; // view.js של הנמל לא מצייר יחידה שיש לה truck

  // ---------- העמדות והמעמיסים ----------
  // מטוס שמגיע: המכולות שלו נולדות כשהוא עוד בגישה (ops קורא seen), ויורדות כאן
  function seen(planes) {
    for (const p of planes) {
      if (!p.info || (!p.info.visor && p.type !== 'AC-CG-01')) continue;
      if (!p.boxes) { p.boxes = []; const k = count(false), n = k > 28 ? 0 : k > 20 ? 1 : 2; /* חצר מלאה — באים עם פחות */ for (let i = 0; i < n; i++) { const u = one(rnd() < 0.55 ? '40' : '20'); u.air = 'in'; u.truck = HID; u.hidden = true; P.stage(u, 'plane'); p.boxes.push(u); } live.add(p); }
      const q = p.stand && S.stands.get(p.stand.id); if (!q || !COMES.has(p.phase) || q.p === p || (q.p && q.p.phase === 'parked')) continue;
      q.p = p; q.kind = p.info.visor ? 'nose' : 'side'; q.ins = p.boxes.filter((u) => u.air === 'in'); p.boxes = p.boxes.filter((u) => u.air !== 'in'); q.out = Math.min(2, 1 + Math.floor(rnd() * 2)); q.sent = 0; q.coming = 0; q.done = false; q.shut = false; q.t = 0; q.on = false; S.stats.flights++;
      for (const u of q.ins) { u.air = null; u.x = p.stand.x; u.z = p.stand.zNose + 20; }
    }
    for (const p of live) if (p.phase === 'gone') { for (const u of p.boxes) P.kill(u); p.boxes.length = 0; live.delete(p); }
  }
  const live = new Set(), COMES = new Set(['taxi_in', 'docking', 'parked']); // כבר מהפנייה אל העמדה: המכולות שלו יוצאות מהחצר, והוא לא מחכה להן
  const smooth = (f) => { const t = Math.max(0, Math.min(1, f)); return t * t * (3 - 2 * t); };
  function stand(q, dt) {
    const p = q.p, l = q.ld, s = q.s; if (p && p.phase !== 'parked' && COMES.has(p.phase) && !q.t) return;
    if (!p) { if (l.lift || l.x > deckX(s) - LD.back) { axis(l, 'x', deckX(s) - LD.back, 0.9, dt); axis(l, 'lift', 0, 0.55, dt); } if (q.open) q.open = Math.max(0, q.open - dt / 5); return; } q.t += dt; if (q.t > 900 && !q.shut && !q.done) { q.shut = true; S.stats.late++; } // 15 דקות: יוצא עם מה שיש
    if (p.phase !== 'parked') { evict(q); q.p = null; q.kind = null; axis(l, 'x', deckX(s) - LD.back, 0.9, dt); axis(l, 'lift', 0, 0.55, dt); return; }
    const more = (!q.shut && (q.ins.length || q.out > q.sent)) || q.coming > 0 || l.box || S.tr.some((t) => jobAt(t, q) || t.st === q);
    q.done = !more;
    if (q.kind !== 'side') return;
    // צמוד לדלת כל עוד יש עבודה
    const x1 = deckX(s), busy = q.t > 30 && !(q.done && !l.box), tx = busy ? x1 : x1 - LD.back; axis(l, 'x', tx, 0.9, dt); const at1 = l.x === x1, hi = PLANE_INFO[p.type].zb + 0.42 * PLANE_INFO[p.type].fh - TRAILER_Y;
    q.hi = hi; q.open = Math.max(0, Math.min(1, (q.open || 0) + (busy ? dt : -dt) / 5));
    const t = q.who && q.who.st === q && q.who.here && !q.who.leave ? q.who : null;
    const U = (u, x, y) => { u.x = x; u.z = q.zd; u.y = gY + LD.low + y; u.h = E; u.truck = l.mode === 'outof' || l.mode === 'into' ? l : null; }; // בכניסה וביציאה מהגוף מצויר רק מה שבחוץ (draw.js)
    switch (l.mode) {
      case '': // בוחרים: קודם פורקים, אחר כך מעלים
        if (!at1) break;
        if (q.ins.length && q.who && q.who.leg === 'pick' && q.coming) { if (axis(l, 'lift', hi, 0.55, dt) && q.open >= 1) { l.box = q.ins.shift(); l.box.hidden = false; l.box.held = l; P.stage(l.box, 'loader'); l.mode = 'outof'; l.w = 0; U(l.box, x1 + inX(l.box), hi); l.box.cut = cutOf(l.box, s); } } else { axis(l, 'lift', 0, 0.55, dt); if (t && t.leg === 'drop' && l.lift === 0) { l.box = t.cargo; t.cargo = null; l.box.held = l; P.stage(l.box, 'loader'); l.mode = 'from'; l.w = 0; } }
        break;
      case 'outof': l.w += dt / 7; U(l.box, x1 + inX(l.box) * (1 - smooth(l.w)), l.lift); l.box.cut = cutOf(l.box, s); if (l.w >= 1) { l.box.cut = 0; l.mode = 'down'; l.box.truck = null; S.stats.fromPlane++; } break;
      case 'down': if (axis(l, 'lift', 0, 0.55, dt) && t && t.leg === 'pick') { l.mode = 'to'; l.w = 0; } U(l.box, x1, l.lift); break;
      case 'to': case 'from': { l.w += dt / 6; const c = center(t || q.who), f = smooth(l.mode === 'to' ? l.w : 1 - l.w); U(l.box, x1 + (c.x - x1) * f, 0); if (l.w >= 1) { const u = l.box; if (l.mode === 'to') { l.box = null; q.coming--; load(q.who, u); release(q.who); l.mode = ''; } else { l.mode = 'up'; release(q.who); } } break; }
      case 'up': if (axis(l, 'lift', hi, 0.55, dt) && q.open >= 1) { l.mode = 'into'; l.w = 0; } U(l.box, x1, l.lift); break;
      case 'into': l.w += dt / 7; U(l.box, x1 + inX(l.box) * smooth(l.w), l.lift); l.box.cut = cutOf(l.box, s); if (l.w >= 1) { const u = l.box; u.cut = 0; l.box = null; hide(u, q); S.stats.toPlane++; l.mode = ''; } break;
      default: break;
    }
  }
  const inX = (u) => LD.half + LD.gap + u.boxes[0].len / 2 + 0.3;                    // כמה מזרחה עד שכולה בפנים
  const cutOf = (u, s) => Math.max(0, Math.min(u.boxes[0].len, u.x + u.boxes[0].len / 2 - (s.x - PLANE_INFO['AC-CG-01'].fw / 2 + 0.25))); // כמה מהקצה המזרחי כבר בתוך הגוף (לא מצויר)

  // ---------- חלוקת העבודה ----------
  const idle = (to) => { let b = null, bd = 1e9; for (const t of S.tr) { if (t.job || t.br) continue; const d = wrap(to - t.s, L); if (d < bd) { bd = d; b = t; } } return b; };
  function give(pick, drop) { const t = idle(stopS(pick)); if (!t) return false; t.job = { pick, drop }; t.lap = false; setLeg(t, 'pick'); return true; }
  const freeN = () => S.tr.reduce((n, t) => n + (t.job ? 0 : 1), 0);
  function dispatch() {
    if (!freeN()) return;
    let onRail = 0; for (const t of S.tr) if (t.job && t.leg === 'pick' && t.job.pick.kind === 'rail') onRail++;
    // העמדות: מי שעומד הכי הרבה זמן קודם. פורקים לפני שמעלים, ועד שני גוררים לעמדה
    for (const q of [...S.stands.values()].sort((a, b) => b.t - a.t)) {
      if (!q.p || (q.t && q.p.phase !== 'parked')) continue;
      if (q.shut) continue;
      let mine = 0, up = 0; for (const t of S.tr) if (jobAt(t, q) || t.st === q) { mine++; if (t.job && t.job.drop.st === q) up++; } if (mine >= 2) continue;
      if (q.sent < q.out) { // מביאים מכולה, ומי שהביא לוקח איתו אחת שיורדת (release)
        const u = topOf(true) || topOf(false); if (!u) { if (q.t > 120) q.out = q.sent; continue; }
        if (give({ kind: 'yard', cell: u.cell, u }, { kind: q.kind, st: q })) { u.busy = true; u.cell.lock = true; q.sent++; if (!freeN()) return; } continue;
      }
      if (q.ins.length - q.coming - up > 0) { const c = freeCell(false) || freeCell(true); if (c && give({ kind: q.kind, st: q }, { kind: 'yard', cell: c })) { c.rsv++; q.coming++; if (!freeN()) return; } }
    }
    if (opts.rail) { const n = opts.rail.loaded() + (rail.cargo && !rail.job.back ? 1 : 0) - onRail; if (n > 0 && onRail < 2) { const c = freeCell(true); if (c && give({ kind: 'rail' }, { kind: 'yard', cell: c })) c.rsv++; } }
  }
  // הרכבת ריקה ויש בחצר מכולות שהגיעו במטוסים: עד ארבע חוזרות איתה לנמל. היא מחכה להן עד ארבע דקות
  let emptyT = 0; // כמה זמן הרכבת עומדת ריקה
  const going = () => S.tr.reduce((n, t) => n + (t.job && t.job.drop && t.job.drop.kind === 'rail' ? 1 : 0), 0);
  const wantRail = () => !!opts.rail && opts.rail.here() && !opts.rail.loaded() && (going() > 0 || !!rail.cargo || (emptyT < 240 && opts.rail.free() >= 0 && count(false) >= 4));
  function railBack() {
    if (!wantRail() || !freeN() || going() >= 2 || (rail.job && !rail.job.back) || S.tr.some((t) => t.job && t.leg === 'pick' && t.job.pick.kind === 'rail')) return; // קודם יורד כל מה שבא let f = 0; for (let i = 0; i < 4; i++) if (opts.rail.open(i)) f++; if (going() >= f || emptyT > 240) return;
    const u = topOf(false); if (u && give({ kind: 'yard', cell: u.cell, u }, { kind: 'rail' })) { u.busy = true; u.cell.lock = true; }
  }
  // הרכבת: הקרון שמתחת לעגורן → הגורר שעומד בנתיב
  function train() {
    if (rail && !rail.job && (!opts.rail.here() || opts.rail.free() < 0)) for (const t of S.tr) if (t.leg === 'drop' && t.job.drop.kind === 'rail') { const c = freeCell(false) || freeCell(true); if (c) { c.rsv++; t.job.drop = { kind: 'yard', cell: c }; setLeg(t, 'drop'); } } // הרכבת נסעה או מלאה: המכולה חוזרת לחצר
    if (!rail || rail.job || rail.queue.length || !opts.rail.here()) return;
    const tb = S.tr.find((t) => t.here && t.leg === 'drop' && t.job.drop.kind === 'rail'), f = tb ? opts.rail.free() : -1;
    if (tb && f >= 0) { rail.i = f; rail.queue.push({ back: true, from: () => center(tb), ready: () => true, take: () => { const u = tb.cargo; tb.cargo = null; next(tb); return u; }, to: () => ({ x: opts.rail.x, z: opts.rail.z, y: opts.rail.deck }), dropReady: () => opts.rail.ready(f), put: (u) => { S.stats.railBack = (S.stats.railBack || 0) + 1; opts.rail.put(f, u); } }); return; }
    const i = opts.rail.next(); if (i < 0) return; rail.i = i; const t0 = () => S.tr.find((t) => t.here && t.leg === 'pick' && t.job.pick.kind === 'rail');
    rail.queue.push({ from: () => ({ x: opts.rail.x, z: opts.rail.z, y: opts.rail.deck }), ready: () => opts.rail.ready(i), take: () => opts.rail.take(i), to: () => { const t = t0(); return t ? center(t) : { x: opts.rail.x, z: ZE, y: gY + TRAILER_Y }; }, dropReady: () => !!t0(), put: (u) => { const t = t0(); S.stats.rail++; load(t, u); next(t); } });
  }

  // ---------- משאיות הכביש (port/road.js): עומדות בנתיב truckZ מתחת למנוף. truck: { x, z, y, ready(), got(u) } ----------
  /** מורידה מכולה מהמשאית אל הערימה. at — רק במקום הזה. → { x — איפה לעצור } או null */
  function truckIn(at = null) { let c = null; if (at === null) c = freeCell(true); else for (const q of S.cells) if (q.x === at && !q.lock && q.us.length + q.rsv < Y.tiers && (!c || q.us.length + q.rsv < c.us.length + c.rsv)) c = q; if (!c) return null; c.rsv++; return { x: c.x, run(u, truck) { rtg.queue.unshift({ can: truck.ready, from: () => ({ x: truck.x, z: truck.z, y: truck.y }), ready: truck.ready, take: () => { truck.gone(); return u; }, to: () => ({ x: c.x, z: c.z, y: cellY(c.us.length) }), dropReady: () => true, put: (q) => { c.rsv--; q.busy = false; S.stats.truckIn++; place(q, c); } }); }, cancel() { c.rsv--; } }; }
  /** מכולה שהגיעה במטוס, לדרך חזרה. len — '20' | '40' */
  function truckOut(len) { const u = topOf(false, len === '40'); if (!u) return null; const c = u.cell; c.lock = true; u.busy = true; return { x: c.x, num: u.boxes[0].num, run(truck) { rtg.queue.unshift({ can: truck.ready, from: () => ({ x: c.x, z: c.z, y: u.y }), ready: () => true, take: () => { c.us.pop(); c.lock = false; u.cell = null; return u; }, to: () => ({ x: truck.x, z: truck.z, y: truck.y }), dropReady: truck.ready, put: (q) => { q.busy = false; P.stage(q, 'truck'); S.stats.truckOut++; truck.got(q); } }); }, cancel() { c.lock = false; u.busy = false; } }; }

  let slow = 0;
  function step(dt, planes) {
    S.t += dt; if (planes) seen(planes);
    if (rail) emptyT = opts.rail.here() ? (opts.rail.loaded() || (rail.job && !rail.job.back) ? 0 : emptyT + dt) : 0;
    if ((slow -= dt) <= 0) { slow = 0.5; dispatch(); railBack(); train(); }
    for (const t of S.tr) tractor(t, dt);
    work(rtg, dt); if (rail) work(rail, dt);
    for (const q of S.stands.values()) stand(q, dt);
  }
  for (const t of S.tr) { at(R, t.s, _p); pose(t, _p.x, _p.z, _p.h); }
  return {
    S, R, gY, step, wantRail, rtg, rail, truckIn, truckOut, count, rampY, deckX,
    /** ops: האף פתוח והכבש פרוש */
    visor(p, on) { const q = p.stand && S.stands.get(p.stand.id); if (q && q.p === p) q.on = on; },
    /** ops: אין גורר על הכבש או בפנים — אפשר לסגור את האף */
    clear: (p) => { const q = p && p.stand ? S.stands.get(p.stand.id) : null; return !(q && q.who && q.who.br === q.nose && q.who.z > q.s.zNose - 16); },
    /** ops: המטען גמור והמעמיס נסוג — אפשר להזמין דחיפה. אחרי 15 דקות לא מחכים יותר (נספר ב-late) */
    ready(p) { const q = p.stand && S.stands.get(p.stand.id); if (!q || q.p !== p) return !p.info.visor && p.type !== 'AC-CG-01'; const ok = q.done && (q.kind === 'nose' || q.ld.x <= deckX(q.s) - LD.back + 0.01); return ok; },
    snapshot: () => ({ t: Math.round(S.t), stats: { ...S.stats }, yard: [count(true), count(false)], tr: S.tr.map((t) => ({ x: Math.round(t.x), z: Math.round(t.z), v: +t.v.toFixed(1), job: t.job ? `${t.job.pick.kind}→${t.job.drop.kind}` : null, leg: t.leg, br: !!t.br, here: t.here, cargo: t.cargo ? t.cargo.boxes[0].num : null, wait: Math.round(t.wait) })), stands: [...S.stands.values()].filter((q) => q.p).map((q) => ({ id: q.s.id, type: q.p.type, t: Math.round(q.t), ins: q.ins.length, out: q.out, sent: q.sent, mode: q.ld.mode, on: q.on, done: q.done })) }),
  };
}
