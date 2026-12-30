// m19 "הסירה" (מכונה 66): קפטן נחום מחכה על המזח ליד "הדולפין" (meet_nahum), עולה לסירה ויושב ליד יוסף,
// ושיעור שיט אחד בחלקים (boat_lesson, s.parts): slow — לאט במרינה · slalom — חמישה מצופים · gas — גז מלא ·
// stall — המנוע נכבה, מושכים בחוט פעמיים · island — נמל הדייגים · home · dock — עגינה · bye — הפרידה על המזח.
// בלי שום כישלון: טעות מקבלת רמז קצר. התפאורה (מצופים, דולפין, שולחן התה, סימון העגינה) — ch4_wreck.js.
import * as THREE from 'three';
import { REAL, D as dist, clamp, lerp, smooth, wrap, headingOf, fwdX, fwdZ, KEY, lockPlayer, createCam, prompt, showMeter, keyDown, linesOf, npcPath, sfx } from './ch34_kit.js';
import { LOOKS, addFx, removeFx } from '../jobs/fx.js';
import { BOAT, pierWay, seaTick, createBuoys, createSpray, createDolphin, dockMarkGeo, teaGeo, seaMaterial, scoped, peekScope, unscope, release, marinaDock, onBoat, noYoni, pierSolid, namePlate, heat } from './ch4_wreck.js';

const P = (E) => E.api('player'), V = (E) => E.api('vehicles'), NPC = (E) => REAL.npcOf(E);
const near = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < r * r;
const SLOW = 15; // קמ"ש במרינה
const EXIT = [{ x: 851, z: 1210 }, { x: 825, z: 1224 }, { x: 798, z: 1246 }];
const SL = { x: 776, z: 1276, h: headingOf(-62, 232), gap: 58, n: 5, off: 8 };
const buoyAt = (i) => ({ x: SL.x + fwdX(SL.h) * SL.gap * i, z: SL.z + fwdZ(SL.h) * SL.gap * i, sg: i % 2 ? 1 : -1 });
const gateAt = (i) => { const b = buoyAt(i); return { x: b.x + Math.cos(SL.h) * b.sg * SL.off + fwdX(SL.h) * 3, z: b.z + Math.sin(SL.h) * b.sg * SL.off + fwdZ(SL.h) * 3 }; };
const ISLAND = { x: 592, z: 1768 };
const tickSea = (E, st, dt) => { st.seaT = (st.seaT ?? 1) + dt; if (st.seaT > 0.5) { st.seaT = 0; seaTick(E.api); } };
const spray = (E, M) => scoped(E, M, 'spray', () => createSpray(E));
const dolphin = (E, M) => scoped(E, M, 'dolphin', () => createDolphin(E));

// ---------- קפטן נחום ----------
function pierSpot(E, k = 0) { const d = marinaDock(E); return d.sz ? { x: d.x + 0.9 + k, z: d.z + d.sz * (d.edge + 0.8), y: d.deck, h: d.sz > 0 ? 0 : Math.PI } : { x: d.x + d.sx * (d.edge + 0.8), z: d.z + 0.9 + k, y: d.deck, h: d.sx > 0 ? -Math.PI / 2 : Math.PI / 2 }; }
function nahum(E, M) {
  const N = NPC(E); if (!N) return null;
  if (!N.get('nahum')) { const q = pierSpot(E), p = E.pos(); if (!near(p, q, 260) && !p.vid) return null; N.spawn('nahum', { x: q.x, z: q.z, heading: q.h }); }
  scoped(E, M, 'nahum', () => ({ dispose() { const n = NPC(E); if (n) { n.follow('nahum', null); n.despawn('nahum'); } } }));
  return N;
}
function say(E, M, lines, fin) {
  if (!lines.length) { if (fin) fin(); return; }
  const N = NPC(E); if (N && N.get('nahum')) N.talk('nahum', true);
  E.say(M, { kind: 'scene', lines }, () => { const n = NPC(E); if (n && n.get('nahum')) n.talk('nahum', false); if (fin) fin(); });
}
// קפיצה קצרה בין הדק למושב (dir 1 — עולה, ‎-1 — יורד), ואז ישיבה צמודה לסירה
function hop(E, vid, dir, done) {
  const N = NPC(E); if (!N || !N.get('nahum')) { if (done) done(); return; }
  const s = V(E).seat(vid, 'passenger') || { x: 0.45, y: 1, z: -0.3 }, g = N.get('nahum'), q = pierSpot(E, dir < 0 ? 0.6 : 0), a = dir > 0 ? { x: g.x, z: g.z, y: g.y } : null;
  let t = 0, last = E.time(), fin = false;
  N.follow('nahum', () => {
    const now = E.time(); t += clamp(now - last, 0, 0.1); last = now;
    const k = clamp(t / 0.95), b = onBoat(E, vid, s.x, s.y, s.z), from = dir > 0 ? a : b, to = dir > 0 ? b : q;
    if (k >= 1 && !fin) { fin = true; if (done) done(); }
    if (k >= 1 && dir > 0) return { vid, lx: s.x, ly: s.y, lz: s.z, lh: 0 };
    const e = smooth(k); return { x: lerp(from.x, to.x, e), z: lerp(from.z, to.z, e), y: lerp(from.y ?? q.y, to.y, e) + 0.55 * Math.sin(k * Math.PI), heading: k >= 1 ? q.h : headingOf(to.x - from.x, to.z - from.z), state: k > 0 && k < 1 ? 'walk' : 'stand', speed: 1.6 };
  });
}
function sitNahum(E, M, vid) { // בלי אנימציה (טעינה, המשך באמצע)
  const N = nahum(E, M); if (!N) return; if (!N.get('nahum')) { const p = E.pos(); N.spawn('nahum', { x: p.x, z: p.z, heading: 0 }); }
  const s = V(E).seat(vid, 'passenger') || { x: 0.45, y: 1, z: -0.3 }; N.follow('nahum', () => ({ vid, lx: s.x, ly: s.y, lz: s.z, lh: 0 }));
}
const aboard = (E) => { const N = NPC(E), g = N && N.get('nahum'), p = E.pos(); return !!(g && p.vid && near(g, p, 2.2)); };

// ================= m19.s1b: על המזח =================
const meet_nahum = {
  enter(M, s, st, E) { st.t = 0; st.req = { foot: true }; noYoni(E, M); E.ensureRole(M, 'boat_motor', E.place('marina', 'road')); },
  tick(M, s, st, E, dt) {
    st.t += dt; tickSea(E, st, dt); namePlate(E, M);
    const p = E.pos(), N = nahum(E, M), g = N && N.get('nahum'); if (!g) return st.t > 6 ? 'done' : null;
    const d = dist(p, g);
    // הולך לאורך הסירה ובודק אותה; כשיוסף מתקרב — נעצר, מנופף ופונה אליו
    if (d > 13) { if (!st.walk || st.walk.done()) { st.leg = (st.leg || 0) + 1; const q = pierSpot(E, st.leg % 2 ? -3.2 : 1.6); st.pause = (st.pause || 0) + dt; if (st.pause > 1.6 || !st.walk) { st.pause = 0; st.walk = npcPath(E, 'nahum', [{ x: q.x, z: q.z }], { speed: 0.9, face: q.h }); } else st.leg--; } } else if (!st.hi) { st.hi = true; if (st.walk) st.walk.stop(); N.lookAt('nahum', p.x, null, p.z); N.wave('nahum', true); }
    if (st.hi && d < 5) N.wave('nahum', false);
    return d < 3.4 ? 'done' : null;
  },
  // הסמן מוביל לאורך הרציף: קודם אל הכניסה שלו מהחוף, ומשם אל נחום — לא ישר דרך המים
  target(M, s, st, E) { const N = NPC(E), g = N && N.get('nahum'), q = g || pierSpot(E), w = pierWay(E, E.pos()); return w || { x: q.x, z: q.z, radius: 2.6, label: 'קפטן נחום' }; },
  exit(M, s, st, E) { if (st.walk) st.walk.stop(); const N = NPC(E); if (N && N.get('nahum')) N.wave('nahum', false); },
};

// ================= המנוע נכבה: מושכים בחוט (גם ל-m23) =================
// startCord(E, st, {pulls: 2, beat: (k, ctl), cam: true}) → ctl. השחקן כבר בסירה; לא צריך את נחום ולא את boat_lesson.
//   ctl.count() / ctl.pulls — כמה משיכות מתוך כמה · ctl.tick(dt) → true כשהמנוע נדלק · ctl.press() — F (מ-interact של השלב) · ctl.objective() — המטרה למסך ·
//   ctl.pause(שניות) — הפסקה באמצע (רגע אחר בסצנה) · ctl.stop() — ניקוי מלא (מותר לקרוא כמה פעמים; גם ב-exit של השלב).
// הסירה נעצרת, עשן מהמנוע, יוסף עובר לירכתיים ומתכופף אליו; כל משיכה — הגוף לאחור והחוט נמתח. אחרי 40 שנ' בלי לחיצה הוא מושך לבד
const UP = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
export function startCord(E, st, o = {}) {
  const need = Math.max(1, o.pulls || 2), cam = createCam(E, { hud: true }), // ההוראה "F — משוך בחוט" חייבת להיות על המסך
     sm = createSpray(E, 30, true), wet = createSpray(E, 24), R = E.api('render');
  const cg = new THREE.CylinderGeometry(0.016, 0.016, 1, 5), cm = new THREE.MeshStandardMaterial({ color: 0xd9391f, roughness: 0.8 }), cord = new THREE.Mesh(cg, cm);
  cord.name = 'ch4-cord'; cord.visible = false; if (R && R.add) R.add(cord);
  let t = 0, k = 0, pull = 0, wait = 0, idle = 0, puff = 0, up = 0, off = false, on = false;
  // נקודה ליד הסירה למצלמה: לפי הכיוון בלבד ובהחלקה — הנדנוד של הגלים לא מרעיד אותה
  const B = { y: 0, h: null }, by = (x, y, z) => { const v = V(E).get(E.pos().vid) || E.pos(), s = Math.sin(B.h), c = Math.cos(B.h); return { x: v.x + x * c - z * s, y: B.y + y, z: v.z + x * s + z * c }; };
  const ctl = {
    cam, by, pulls: need, count: () => k, ready: () => on && pull <= 0 && wait <= 0 && k < need,
    pause(sec) { wait = Math.max(wait, sec); },
    press() { if (!ctl.ready()) return false; k++; pull = 0.75; idle = 0; sfx(E, 'reel', 0.8); return true; },
    objective: () => (t < 1.7 ? 'המנוע נכבה!' : pull > 0 || k >= need ? 'מושך…' : wait > 0 ? '' : `${KEY()} — משוך בחוט (${k}/${need})`),
    shot() { cam.track(() => { const c = by(3.3, 2.5, 4.9), l = by(0, 1.6, 2.1); return { x: c.x, y: c.y, z: c.z, lx: l.x, ly: l.y, lz: l.z, fov: 50 }; }); },
    tick(dt) {
      if (off) return true;
      t += dt; sm.tick(dt); wet.tick(dt);
      const p = E.pos(), vid = p.vid, h = p.heading; if (!vid) return false;
      { const vy = V(E).get(vid).y || 0, e = 1 - Math.exp(-1.5 * dt); if (B.h == null) { B.h = h; B.y = vy; } B.y += (vy - B.y) * e; B.h = wrap(B.h + wrap(h - B.h) * e); }
      cam.tick(dt); prompt(t >= 1.7 && ctl.ready());
      if (P(E).controlEnabled()) lockPlayer(E, true);
      if (V(E).push && p.kmh > 5) { const s = Math.sign(V(E).get(vid).speed) || 1; V(E).push(vid, -fwdX(h) * 9 * dt * s, -fwdZ(h) * 9 * dt * s); }
      if (t < 1.9 && (puff -= dt) <= 0) { puff = 0.22; const m = onBoat(E, vid, 0, 1.45, 3.2); sm.burst(m.x, m.y, m.z, 3, 0.8); }
      if (t > 1.7 && (p.kmh < 9 || t > 3.4)) {
        // פונה אל המנוע ומתכופף אליו. במשיכה: הגוף נזרק לאחור והחוט נמתח מהמנוע אל היד
        if (!on) { on = true; if (o.cam !== false) ctl.shot(); }
        const q = pull > 0 ? Math.sin(clamp((0.75 - pull) / 0.45) * Math.PI * 0.5) * clamp(pull / 0.2) : 0, a = h + Math.PI - 0.12, m = onBoat(E, vid, -0.12, 1.02, 2.28 - 0.42 * q);
        P(E).puppet({ x: m.x, y: m.y, z: m.z, heading: a, pitch: 0.24 * q, speed: 0, visible: true }); P(E).setAction(pull > 0 ? 'carryHeavy' : 'inspect');
        const f = lerp(0.56, 0.3, q), r = lerp(0.16, 0.2, q), H = { x: m.x + fwdX(a) * f + Math.cos(a) * r, y: m.y + lerp(0.5, 1.0, q), z: m.z + fwdZ(a) * f + Math.sin(a) * r }, O = onBoat(E, vid, 0, 1.42, 3.0);
        const dx = H.x - O.x, dy = H.y - O.y, dz = H.z - O.z, len = Math.hypot(dx, dy, dz) || 1; cord.visible = true; cord.position.set((H.x + O.x) / 2, (H.y + O.y) / 2, (H.z + O.z) / 2); cord.scale.y = len; cord.quaternion.setFromUnitVectors(UP, _d.set(dx / len, dy / len, dz / len));
      }
      if (pull > 0 && (pull -= dt) <= 0) {
        const m = onBoat(E, vid, 0, 1.45, 3.3), last = k >= need; sm.burst(m.x, m.y, m.z, last ? 14 : 5, last ? 1.5 : 0.9); sfx(E, last ? 'ratchet' : 'bump', 0.7);
        if (last) { const w = onBoat(E, vid, 0, 0.1, 3.5); wet.burst(w.x, 0.15, w.z, 18, 0.7); }
        if (o.beat) o.beat(k, ctl);
      }
      if (wait > 0) wait -= dt;
      if (ctl.ready() && (idle += dt) > 40) ctl.press();
      if (k >= need && pull <= 0) { up += dt; if (up > 0.8) { ctl.stop(); return true; } }
      return false;
    },
    stop() { if (off) return; off = true; prompt(false); cam.end(); P(E).setAction(null, { prop: null }); P(E).puppet(null); lockPlayer(E, false); sm.dispose(); wet.dispose(); if (R && R.remove) R.remove(cord); cord.removeFromParent(); cg.dispose(); cm.dispose(); },
  };
  if (st) st.cord = ctl;
  return ctl;
}

// ================= השיעור =================
const PARTS = {
  // --- לאט במרינה: השכן שותה תה על קצה רציף המעבורת ---
  slow: {
    enter(M, s, st, E) { st.k = 0; say(E, M, linesOf(s, 'm19.11')); },
    tick(M, s, st, E, dt, p) {
      const N = NPC(E), tea = teaSpot(E);
      scoped(E, M, 'tea', () => { const m = new THREE.Mesh(teaGeo(), seaMaterial()); m.position.set(tea.x, tea.y, tea.z); m.rotation.y = -tea.h; m.name = 'ch4-tea'; const R = E.api('render'); if (R && R.add) R.add(m); return { m, dispose() { if (R && R.remove) R.remove(m); m.removeFromParent(); m.geometry.dispose(); const n = NPC(E); if (n) n.despawn('tea_man'); } }; });
      const mx = tea.x - fwdX(tea.h) * 0.72, mz = tea.z - fwdZ(tea.h) * 0.72;
      if (N && !N.get('tea_man') && near(p, tea, 70)) N.spawn('tea_man', { x: mx, z: mz, y: tea.y, heading: tea.h, state: 'sit', look: LOOKS.elder });
      const fast = p.kmh > SLOW + 2;
      if (near(p, tea, 34) && N && N.get('tea_man')) {
        N.lookAt('tea_man', p.x, 1.5, p.z);
        if (fast && !st.spill) { st.spill = true; spray(E, M).burst(tea.x - 0.9, tea.y + 0.1, tea.z - 1.2, 34, 1.1); sfx(E, 'splash', 0.7); E.notify('הגל שלך שפך לשכן את התה', { ms: 2800 }); } else if (!fast && near(p, tea, 24) && !st.spill && !st.hi) { st.hi = true; N.gesture('tea_man', 'thanks', 2.4); E.notify('השכן מרים לך כוס תה', { ms: 2400 }); }
      }
      if (fast && !st.slowHint) { st.slowHint = true; E.notify('שחרר את הגז. בתוך המרינה — לאט', { ms: 2600 }); }
      showMeter('boat', { label: `לאט: ${Math.round(p.kmh)} קמ"ש`, k: p.kmh / 32, color: fast ? '#e5533d' : '#4cd17b', hint: fast ? 'S — האט' : p.kmh < 4 ? 'W — גז' : `עד ${SLOW} קמ"ש` });
      // עזרה: 40 שנ' בלי להתקדם — הנקודה מתרחבת; עוד קצת — נחום לוקח את ההגה עד אליה
      st.w = (st.w || 0) + dt; if (st.w > 60) wheel(E, st, EXIT[st.k], 13);
      if (near(p, EXIT[st.k], st.w > 40 ? 26 : 13)) { st.w = 0; unwheel(E, st); st.k++; E.play('checkpoint'); E.stepChanged(M); }
      return st.k >= EXIT.length;
    },
    target: (M, s, st) => ({ ...EXIT[Math.min(st.k, EXIT.length - 1)], radius: 11, label: 'היציאה מהמרינה' }),
    objective: () => 'צא מהמרינה לאט, בלי גלים',
    exit(M, s, st, E) { unscope(M, 'tea'); unwheel(E, st); },
  },
  // --- סלאלום: מצוף אחרי מצוף, החץ על השלט מראה מאיזה צד ---
  slalom: {
    enter(M, s, st, E) { st.k = 0; st.good = 0; st.w = 0; say(E, M, linesOf(s, 'm19.12')); st.pt = 0; },
    tick(M, s, st, E, dt, p) {
      const B = scoped(E, M, 'buoys', () => createBuoys(E, [0, 1, 2, 3, 4].map((i) => { const b = buoyAt(i); return { x: b.x, z: b.z, h: SL.h + (b.sg > 0 ? 0 : Math.PI), s: 1.15 }; }), 'slalom'));
      B.tick(E.time(), dt);
      const al = (p.x - SL.x) * fwdX(SL.h) + (p.z - SL.z) * fwdZ(SL.h), sd = (p.x - SL.x) * Math.cos(SL.h) + (p.z - SL.z) * Math.sin(SL.h), b = buoyAt(st.k), N = NPC(E);
      if (st.k < SL.n && near(p, b, 3.2) && st.bump !== st.k) { st.bump = st.k; B.kick(st.k); sfx(E, 'bump', 0.7); E.notify('פגשת את המצוף מקרוב. הוא סולח', { ms: 2400 }); }
      if (N && aboard(E) && st.pt !== st.k + 1) { st.pt = st.k + 1; N.point('nahum', true); st.pto = 1.6; }
      if (st.pto > 0 && (st.pto -= dt) <= 0 && N && N.get('nahum')) N.point('nahum', false);
      st.w += dt; if (st.w > 40) wheel(E, st, gateAt(Math.min(st.k, SL.n - 1)), 28);
      if (al > SL.gap * st.k + 1.5 && Math.abs(sd) < 60) {
        st.w = 0; unwheel(E, st);
        const ok = Math.sign(sd) === b.sg && Math.abs(sd) < 30; if (ok) st.good++; B.kick(st.k); E.play(ok ? 'checkpoint' : 'click');
        if (!ok && !st.sideHint) { st.sideHint = true; E.notify('מהצד השני! החץ על המצוף מראה לאן', { ms: 2800 }); }
        st.k++; E.stepChanged(M);
      }
      showMeter('boat', st.k < SL.n ? { label: `מצוף ${st.k + 1} מתוך ${SL.n}`, k: st.k / SL.n, color: '#4cd17b', hint: st.k < 1 ? 'A/D — הגה' : `עבור מ${b.sg > 0 ? 'ימין' : 'שמאל'}` } : null);
      if (st.k >= SL.n) { E.notify(st.good === SL.n ? 'חמישה מתוך חמישה!' : `${st.good} מתוך ${SL.n}. הים נשאר רגוע`, { kind: 'ok', ms: 3000 }); return true; }
      return false;
    },
    target: (M, s, st) => ({ ...gateAt(Math.min(st.k, SL.n - 1)), radius: 7, label: 'בין המצופים' }),
    objective: (M, s, st) => `עבור מ${buoyAt(Math.min(st.k, 4)).sg > 0 ? 'ימין' : 'שמאל'} למצוף`,
    exit(M, s, st, E) { unwheel(E, st); },
  },
  // --- גז מלא ---
  gas: {
    enter(M, s, st, E) { st.k = 0; const p = E.pos(); st.p0 = { x: p.x, z: p.z }; say(E, M, linesOf(s, 'm19.07')); },
    tick(M, s, st, E, dt, p) {
      const b = peekScope(M, 'buoys'); if (b) b.tick(E.time(), dt);
      if (p.kmh > 52) st.k += dt;
      showMeter('boat', { label: `${Math.round(p.kmh)} קמ"ש`, k: p.kmh / 80, color: p.kmh > 52 ? '#4cd17b' : '#f2b33a', hint: st.k > 0.5 ? '' : p.kmh > 40 ? 'Shift — עוד יותר' : 'W — גז מלא' });
      return st.pt2 > 40 || (dist(p, st.p0) > 150 && st.k > 2.5) || near(p, ISLAND, 120) || (st.pt2 = (st.pt2 || 0) + dt) > 40;
    },
    target: () => ({ ...ISLAND, radius: 26, label: 'נמל הדייגים' }),
    objective: () => 'גז מלא אל האי!',
  },
  // --- המנוע נכבה ---
  stall: {
    enter(M, s, st, E) {
      st.phase = 'stall'; st.t = 0; unscope(M, 'buoys'); showMeter('boat', null); sfx(E, 'bump', 0.7); st.lp = 0;
      // הפתעה: בשקט שאחרי המשיכה הראשונה דולפין אמיתי קופץ ליד הסירה, ונחום מצביע
      st.cord = startCord(E, st, { pulls: 2, beat: (k, c) => { REAL.act(M, s, E, 'pull', null); if (k === 1) { c.pause(3.4); st.lp = 0.001; } E.stepChanged(M); } });
    },
    tick(M, s, st, E, dt, p) {
      const N = NPC(E), vid = p.vid, on = N && N.get('nahum'); st.t += dt;
      if (st.t > 0.9 && !st.said) { st.said = true; say(E, M, linesOf(s, 'm19.14')); if (on) N.gesture('nahum', 'watch', 2); }
      const rd = st.cord.ready(); if (rd !== st.rd) { st.rd = rd; E.stepChanged(M); }
      if (st.lp > 0) {
        const t0 = st.lp; st.lp += dt;
        if (t0 < 0.7 && st.lp >= 0.7) { const q = onBoat(E, vid, 5.4, 0, -0.6); dolphin(E, M).leap(q.x, q.z, p.heading + 0.25, { T: 1.6, H: 2.1 }); sfx(E, 'splash', 0.6); if (on) { N.lookAt('nahum', q.x, 1, q.z); N.point('nahum', true); } st.cord.cam.track(() => { const c = st.cord.by(-4.4, 2.5, 1.4), l = st.cord.by(4.2, 1.3, -0.5); return { x: c.x, y: c.y, z: c.z, lx: l.x, ly: l.y, lz: l.z, fov: 54 }; }); }
        if (st.lp > 3.2) { st.lp = 0; if (on) N.point('nahum', false); st.cord.shot(); E.notify('על שמו היא נקראת', { ms: 2400 }); }
      }
      return st.cord.tick(dt);
    },
    interact(M, s, st, E) { st.cord.press(); E.stepChanged(M); return true; },
    target: () => null,
    objective: (M, s, st) => (st.lp > 0 ? 'תראה!' : st.cord.objective() || 'רגע…'),
    exit(M, s, st) { st.phase = 'boat'; if (st.cord) { st.cord.stop(); st.cord = null; } },
  },
  island: {
    enter(M, s, st) { st.k = 0; },
    tick(M, s, st, E, dt, p) { const b = peekScope(M, 'buoys'); if (b) b.tick(E.time(), dt); escort(M, st, E, dt, p); return near(p, ISLAND, 30); },
    target: () => ({ ...ISLAND, radius: 26, label: 'נמל הדייגים' }),
    objective: () => 'הפלג אל נמל הדייגים באי',
    help: () => 'הנמל של האי מסומן במפה (M). W ו-Shift — גז מלא',
  },
  home: {
    enter(M, s, st, E) { say(E, M, linesOf(s, 'm19.08')); },
    tick(M, s, st, E, dt, p) {
      escort(M, st, E, dt, p);
      // הדרך חזרה: חצי דקה של ים ושיחה, ואז חיתוך אל פתח המרינה (קודם — ארבע דקות של אותו ים, אחרי שכבר למדו הכול)
      st.ht = (st.ht || 0) + dt; const far = dist(p, EXIT[2]);
      if (!st.hc && p.vid && far > 450 && ((st.ht > 24 && !E.busy(M)) || st.ht > 45)) { st.hc = 0.001; E.api('ui').fade(true, 400); }
      if (st.hc > 0) {
        st.hc += dt;
        if (st.hc > 0.55) { const ux = (ISLAND.x - EXIT[2].x) / dist(ISLAND, EXIT[2]), uz = (ISLAND.z - EXIT[2].z) / dist(ISLAND, EXIT[2]); st.hc = -1; E.travelTo({ x: EXIT[2].x + ux * 210, z: EXIT[2].z + uz * 210, heading: headingOf(-ux, -uz) }); E.api('ui').fade(false, 700); }
      }
      return near(p, marinaDock(E), 95);
    },
    target: (M, s, st, E) => { const d = marinaDock(E), p = E.pos(), q = p.z > 1262 ? EXIT[2] : EXIT[1]; return dist(p, d) < 100 ? { x: d.x, z: d.z, radius: 6 } : { ...q, radius: 14, label: 'המרינה' }; },
    objective: () => 'הפלג חזרה למרינה',
    help: () => 'המרינה מסומנת במפה (M). מפליגים אל הפתח, ורק שם מאטים',
  },
  // --- עגינה: לעצור בתוך הסימון, לאט ---
  dock: {
    enter(M, s, st, E) { st.k = 0; st.lined = false; st.w = 0; st.tries = 0; st.was = false; say(E, M, linesOf(s, 'm19.15')); },
    tick(M, s, st, E, dt, p) {
      const d = marinaDock(E);
      if (!E.isWater(p.x, p.z) || V(E).get(p.vid).y > 1) { st.dry = (st.dry || 0) + dt; if (st.dry > 1.2) { st.dry = 0; E.api('ui').fade(true, 200); V(E).teleport(p.vid, { x: d.x - 6, z: d.z + 26, heading: 0 }); E.api('ui').fade(false, 500); E.notify('זה חוף, לא מזח. עוד פעם, לאט', { ms: 2600 }); } } else st.dry = 0;
      const mk = scoped(E, M, 'mark', () => { const m = new THREE.Mesh(dockMarkGeo(4.4, 9), seaMaterial()); m.name = 'ch4-dock-mark'; m.position.set(d.x - d.sx * 1.2, 0, d.z - d.sz * 1.2); m.rotation.y = -d.heading; const R = E.api('render'); if (R && R.add) R.add(m); return { m, dispose() { if (R && R.remove) R.remove(m); m.removeFromParent(); m.geometry.dispose(); } }; });
      mk.m.position.y = 0.07 * Math.sin(E.time() * 1.3);
      const dx = p.x - d.x, dz = p.z - d.z, al = dx * fwdX(d.heading) + dz * fwdZ(d.heading), sd = dx * Math.cos(d.heading) + dz * Math.sin(d.heading);
      // עזרה: שני ניסיונות או 40 שנ' — הסימון סלחני יותר; 70 שנ' — נחום מכניס אותה למקום
      st.w += dt; if (st.was && !st.inside) st.tries++; st.was = st.inside; const easy = st.w > 40 || st.tries >= 2;
      if (st.w > 70 && !st.fx) { st.fx = 0.001; E.notify('נחום מכניס אותה למקום', { ms: 2600 }); E.api('ui').fade(true, 300); }
      if (st.fx) { st.fx += dt; if (st.fx > 0.5) { st.fx = 0; V(E).teleport(p.vid, { ...d, heading: d.heading + Math.PI }); E.api('ui').fade(false, 500); return true; } }
      if (easy && !st.easy) { st.easy = true; E.notify('נחום תפס את החבל. רק תתקרב', { ms: 2600 }); }
      st.inside = al > (easy ? -5 : -2.2) && al < (easy ? 8 : 4.2) && Math.abs(sd) < (easy ? 4.5 : 2);
      const D0 = Math.hypot(dx, dz), want = D0 > 45 ? SLOW : 7;
      if (p.kmh > want + 7 && D0 < 70 && !st.fastHint) { st.fastHint = true; E.notify('שחרר גז מוקדם. S — דוחף אחורה', { ms: 3000 }); }
      // בתוך הסימון נחום מחזיק את החבל: שחררת גז — הסירה נעצרת
      if (st.inside && !keyDown(E, 'up') && V(E).push && p.kmh > 1) { const v = V(E).get(p.vid), u = Math.sign(v.speed) * Math.min(4.5 * dt, Math.abs(v.speed)); V(E).push(p.vid, -fwdX(v.heading) * u, -fwdZ(v.heading) * u); }
      if (st.inside && p.kmh < 4) st.k += dt; else st.k = Math.max(0, st.k - dt);
      showMeter('boat', { label: st.inside ? 'בתוך הסימון — עצור' : `${Math.round(D0)} מ' לסימון`, k: st.inside ? st.k : p.kmh / 30, color: st.inside || p.kmh < want + 3 ? '#4cd17b' : '#e5533d', hint: p.kmh > want + 3 ? 'S — האט' : `${Math.round(p.kmh)} קמ"ש` });
      return st.k >= 1;
    },
    target: (M, s, st, E) => { const d = marinaDock(E), p = E.pos(); if (st.inside) return null; const q = { x: d.x + fwdX(d.heading), z: d.z + fwdZ(d.heading) }, a = { x: d.x + fwdX(d.heading) * 20, z: d.z + fwdZ(d.heading) * 20 }; if (dist(p, a) < 9 || dist(p, q) < 17) st.lined = true; return st.lined ? { ...q, radius: 3, label: 'הסימון הצהוב' } : { ...a, radius: 8, label: 'מול הסימון' }; },
    objective: (M, s, st) => (st.inside ? 'שחרר גז ועצור כאן' : 'עגון בתוך הסימון הצהוב, לאט'),
    exit(M) { unscope(M, 'mark'); },
  },
  // --- נחום יורד למזח ונפרד ---
  bye: {
    enter(M, s, st, E) {
      showMeter('boat', null); lockPlayer(E, true); st.off = false; st.fin = false; const vid = E.pos().vid, d = marinaDock(E), q = pierSpot(E, 0.6);
      st.t = 0; hop(E, vid, -1, () => { st.off = true; say(E, M, linesOf(s, 'm19.09', 'm19.10'), () => { st.fin = true; }); });
      const b = onBoat(E, vid, 0, 0, 0), ox = d.sz ? 1 : 0, oz = d.sz ? 0 : 1, C0 = (al, back, y) => ({ x: b.x - ox * al + d.sx * back, y, z: b.z - oz * al + d.sz * back }), to = { lx: lerp(q.x, b.x, 0.25), ly: d.deck + 1.0, lz: lerp(q.z, b.z, 0.25) };
      st.cam.go({ ...C0(5.6, -1.2, 3.3), ...to, fov: 50 }, { ...C0(4.4, 0.4, d.deck + 1.6), lx: q.x, ly: d.deck + 1.15, lz: q.z, fov: 40 }, 7);
    },
    tick(M, s, st, E, dt, p) { if (P(E).controlEnabled()) lockPlayer(E, true); st.t += dt; const N = NPC(E); if (N && N.get('nahum')) N.lookAt('nahum', p.x, 2.2, p.z); if (st.off && N && !st.g) { st.g = true; N.gesture('nahum', 'thanks', 2.2); } return (st.fin && st.t > 2) || st.t > 40; },
    target: () => null,
    objective: () => '"הדולפין" שלך',
    exit(M, s, st, E) { st.cam.end(); lockPlayer(E, false); if (st.off) walkAway(E, M); },
  },
};
// נחום מושיט יד להגה: מפליגים לבד אל הנקודה, והשליטה חוזרת כשמגיעים (או כשהשחקן לוחץ על ההגה)
function wheel(E, st, q, v) {
  const p = E.pos(); if (!p.vid) return;
  if (!st.wh) { st.wh = true; E.notify('נחום לוקח רגע את ההגה', { ms: 2600 }); const N = NPC(E); if (N && N.get('nahum')) N.point('nahum', true); }
  if (keyDown(E, 'left') || keyDown(E, 'right')) { unwheel(E, st); st.w = 0; return; }
  if (P(E).controlEnabled()) lockPlayer(E, true); const u = V(E).get(p.vid), e = wrap(headingOf(q.x - u.x, q.z - u.z) - u.heading), k = v / 3.6;
  V(E).setControls(p.vid, { steer: clamp(e * 2, -1, 1), throttle: u.speed < k * (Math.abs(e) > 1 ? 0.6 : 1) ? 0.6 : 0, brake: u.speed > k + 1.5 ? 0.5 : 0 });
}
function unwheel(E, st) { if (!st.wh) return; st.wh = false; lockPlayer(E, false); const N = NPC(E); if (N && N.get('nahum')) N.point('nahum', false); }
function teaSpot() { return { x: 861.6, z: 1230.6, y: 1.7, h: -0.64 }; } // על קצה רציף המעבורת, מול היציאה
// הדולפין מלווה את הסירה כל כמה שניות
function escort(M, st, E, dt, p) {
  const dl = dolphin(E, M); st.es = (st.es ?? 2) - dt;
  if (st.es <= 0 && p.kmh > 18 && !dl.busy()) { st.es = 5.5; st.esk = -(st.esk || 1); const h = p.heading, v = p.kmh / 3.6; const x = p.x + fwdX(h) * (5 + v * 0.8) + Math.cos(h) * 5.6 * st.esk, z = p.z + fwdZ(h) * (5 + v * 0.8) + Math.sin(h) * 5.6 * st.esk; if (E.isWater(x, z)) dl.leap(x, z, h, { L: 7 + v * 0.9 }); }
}
// אחרי הפרידה: הולך לאורך המזח אל החוף, ונעלם רק כשהוא רחוק מהעין
function walkAway(E, M) {
  const N = NPC(E); if (!N || !N.get('nahum')) return;
  release(M, 'nahum'); N.follow('nahum', null);
  const d = marinaDock(E), q = pierSpot(E); npcPath(E, 'nahum', d.sz ? [{ x: d.x + 5, z: d.z + d.sz * (d.edge + 2.6) }, { x: d.x + 70, z: d.z + d.sz * (d.edge + 2.6) }] : [{ x: q.x, z: q.z + 20 }], { speed: 1.1 });
  let t = 0; const fx = addFx({ frame(dt) { t += dt; const n = NPC(E), g = n && n.get('nahum'); let a = null; try { a = E.api('missions').active(); } catch { a = null; } if (!g || (a && a.id === 'm19')) { removeFx(fx); return; } if (t > 45 || (t > 6 && dist(g, E.pos()) > 55)) { n.despawn('nahum'); removeFx(fx); } } });
}

const partOf = (s, st) => PARTS[(s.parts || ['slow'])[st.i]] || null;
const boat_lesson = {
  wantsInteract: (M, s, st) => { const q = partOf(s, st); return !!(q && q.interact); },
  enter(M, s, st, E) {
    st.i = 0; st.on = false; st.phase = 'boat'; st.req = BOAT; st.cam = createCam(E); st.bt = 0;
    noYoni(E, M); pierSolid(E, M); nahum(E, M); E.ensureRole(M, 'boat_motor', E.place('marina', 'road')); heat(E);
    const p = E.pos(); if (p.vid && E.inRole(M, 'boat_motor') && !E.isWater(p.x, p.z)) V(E).teleport(p.vid, marinaDock(E));
  },
  // שמירה באמצע: החלק של השיעור. אחרי טעינה הסירה ונחום מחכים, וממשיכים מאותו חלק
  save: (st) => ({ i: st.i }),
  restore(M, s, st, E, d) { if (d && Number.isFinite(d.i)) st.i = clamp(d.i, 0, (s.parts || []).length - 1); },
  travel(M, s, st, E) { const p = E.pos(), q = partOf(s, st), t = q && q.target(M, s, st, E); if (!p.vid || !t || dist(p, t) < 600) return false; const h = headingOf(t.x - p.x, t.z - p.z); E.travelTo({ x: t.x - fwdX(h) * 150, z: t.z - fwdZ(h) * 150, heading: h }); return true; },
  tick(M, s, st, E, dt) {
    const p = E.pos(); tickSea(E, st, dt); st.cam.tick(dt); spray(E, M).tick(dt); dolphin(E, M).tick(dt, spray(E, M)); namePlate(E, M);
    if (!p.vid) return null;
    // נחום עולה לסירה: קופץ מהמזח ומתיישב ליד יוסף
    if (!st.in) {
      const N = nahum(E, M), g = N && N.get('nahum');
      if (!st.bt && (!g || aboard(E) || !near(g, p, 11))) { sitNahum(E, M, p.vid); st.in = true; } else {
        if (!st.bt) { lockPlayer(E, true); st.board = false; hop(E, p.vid, 1, () => { st.board = true; }); const a = onBoat(E, p.vid, 0, 0, 0), dk = marinaDock(E), ox = dk.sz ? 1 : 0, oz = dk.sz ? 0 : 1, C0 = (al, back, y) => ({ x: a.x - ox * al + dk.sx * (dk.edge + back), y, z: a.z - oz * al + dk.sz * (dk.edge + back) }), to = { lx: a.x, ly: 1.5, lz: a.z }; // מהרציף: רואים את נחום קופץ ואת יוסף ליד ההגה
          st.cam.go({ ...C0(4.4, 2.6, dk.deck + 2.2), ...to, fov: 50 }, { ...C0(3.4, 1.4, dk.deck + 1.9), ...to, fov: 44 }, 2.4); sfx(E, 'step', 0.5); }
        st.bt += dt; if ((st.board && st.bt > 1.7) || st.bt > 4) { st.in = true; st.cam.end(); lockPlayer(E, false); }
        return null;
      }
    }
    const q = partOf(s, st); if (!q) return 'done';
    if (!st.on) { st.on = true; st.phase = s.parts[st.i]; if (q.enter) q.enter(M, s, st, E); E.stepChanged(M); }
    if (q.tick(M, s, st, E, dt, p)) { if (q.exit) q.exit(M, s, st, E); st.on = false; st.i++; M.dirty = true; E.stepChanged(M); if (!partOf(s, st)) return 'done'; }
    return null;
  },
  interact(M, s, st, E) { const q = partOf(s, st); return q && q.interact && st.on ? q.interact(M, s, st, E) : false; },
  target(M, s, st, E) { const q = partOf(s, st); return q && st.on ? q.target(M, s, st, E) : null; },
  objective(M, s, st, E) { const q = partOf(s, st); return q && st.on ? q.objective(M, s, st, E) : (s.parts || [])[0] === 'slow' && !st.i ? 'נחום עולה לסירה' : s.objective; },
  exit(M, s, st, E) {
    const q = partOf(s, st); if (q && st.on && q.exit) q.exit(M, s, st, E);
    st.on = false; st.cam.end(); showMeter('boat', null); lockPlayer(E, false);
    const N = NPC(E); if (N && N.get('nahum')) { N.point('nahum', false); N.talk('nahum', false); }
  },
};

// ================= m19.s2: המכירה — נחום, יוסף ו"הדולפין" בתמונה אחת =================
const deal = {
  enter(M, s, st, E) {
    const d = marinaDock(E), N = nahum(E, M), sg = d.sz || 1, c = st.c4 = { t: 0, cam: createCam(E), n: 0, sg };
    // שניהם על שפת הרציף, הסירה מאחוריהם. x לאורך הרציף, k — פנימה מהמים אל הדק
    const at = (x, k, y = 0) => ({ x: d.x + x, z: d.z + sg * (d.edge + k), y: d.deck + y }); c.at = at; c.d = d;
    const a = at(0.1, 0.8), b = at(1.5, 0.5), q = E.pos();
    if (N && N.get('nahum')) { N.follow('nahum', () => ({ x: a.x, z: a.z, heading: headingOf(b.x - a.x, b.z - a.z), state: 'stand' })); N.wave('nahum', false); }
    if (!q.vid) P(E).teleport(b.x, b.z, headingOf(a.x - b.x, a.z - b.z));
    lockPlayer(E, true);
  },
  tick(M, s, st, E, dt) {
    const c = st.c4; if (!c) return; c.t += dt; tickSea(E, c, dt); namePlate(E, M); c.cam.tick(dt);
    const N = NPC(E), d = c.d, at = c.at, S = (n, p, l, f, p2, l2, f2, sec) => { if (c.n >= n) return; c.n = n; c.cam.go({ ...p, lx: l.x, ly: l.y, lz: l.z, fov: f }, { ...p2, lx: l2.x, ly: l2.y, lz: l2.z, fov: f2 }, sec); };
    const boat = { x: d.x, y: 0.7, z: d.z };
    if (N && N.get('nahum')) { N.talk('nahum', E.busy(M) && (c.t < 9 || (c.t * 0.5) % 1 < 0.8)); if (c.t > 0.8 && !c.pt) { c.pt = true; N.point('nahum', true); N.lookAt('nahum', boat.x, 0.6, boat.z); } if (c.t > 4.4 && c.pt && !c.pe) { c.pe = true; N.point('nahum', false); const p = E.pos(); N.lookAt('nahum', p.x, d.deck + 1.6, p.z); } }
    if (c.t < 3.4) S(1, at(-2.9, 3.7, 2.0), at(0.9, -0.8, 0.75), 54, at(-2.4, 3.3, 1.9), at(0.9, -0.7, 0.8), 50, 3.6); // מהצד של נחום: הוא מדבר ורואים אותו, יוסף והסירה מאחוריו
    else if (c.t < 7.2) S(2, at(4.3, -0.6, 0.9), { x: d.x + 1.2, y: 0.3, z: d.z - 1.1 * -c.sg }, 40, at(3.9, -1.2, 0.6), { x: d.x + 1.2, y: 0.28, z: d.z + 0.95 * c.sg }, 33, 4);
    else S(3, at(-0.7, 3.6, 1.75), at(1.0, 0.5, 1.05), 48, at(-0.2, 3.1, 1.7), at(1.05, 0.6, 1.15), 42, 12);
  },
  exit(M, s, st, E) { const c = st.c4; if (!c) return; c.cam.end(); lockPlayer(E, false); const N = NPC(E); if (N && N.get('nahum')) { N.point('nahum', false); N.talk('nahum', false); } },
};

export const HANDLERS = { meet_nahum, boat_lesson };
export const HOOKS = { 'm19.s2': deal };
void wrap;
