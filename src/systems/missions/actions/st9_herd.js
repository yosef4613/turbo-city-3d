// m45 "צוואר ארוך מדי" (פרק 9, מכונה 168): הפילים יצאו מהספארי לחפש מים, ומובילים אותם הביתה בלילה, אחרי הפנסים.
//   m45_lead — מכלית מים נוסעת לאט, והעדר הולך אחריה. מהר מדי, צופר או מכה — נבהלים. עוצרים ופותחים ברז — נרגעים.
//              בפארק הקטנה עוצרת לשתות ומחכים לה; אצל האריות מכבים מנוע ופנסים, ומתגלגלים בחושך.
//   m45_dawn — אור ראשון ליד המים, והג'ירפה מהציור.
// כישלון: העדר נבהל. אף חיה לא נפגעת: הפילים רצים כמה צעדים, עוצרים, והולכים שוב. החיות עצמן — systems/safari/herds.js.
import * as THREE from 'three';
import { mat, box, cyl } from '../jobs/fx.js';
import { tools, glow, pool, seen } from './st7_kit.js';
import { pic } from './st9_kit.js';
import { createSpray, noYoni, onBoat } from './ch4_wreck.js';
import { createDriver } from '../driver.js';
import { clamp, dist, headingOf, wrap, fx, fz, easy, lose, won, keepFails, readFails, meter, hour, eyes, crew } from './st9_dkit.js';
import { ACACIA, HOLE, LANE, LOOP, PONDS, ROCKS, SCATTER, safL, safW } from '../../../shared/safari.js';

const N5 = 6, GAP = 12, STEP = 6.2; // כמה פילים, המרחק של הראשון מהמכלית, והרווח ביניהם
// הדרך: דרך הכרמים, השער, ואז המסלול הפוך (עמוד החשמל נפל על הדרך הקצרה) — דרך האריות, עד בור המים
const PATH = (() => {
  const o = LANE.slice(9, 21).map((q) => [...q]); o.push([-1.6, 78], [-3, 90]); const n = LOOP.length; let end = 0, bd = 1e9; LOOP.forEach((p, i) => { const d = Math.hypot(p[0] + 20, p[1] - 309); if (d < bd) { bd = d; end = i; } });
  for (let i = n - 2; i >= end; i--) o.push(LOOP[i]); return o.map(([u, v]) => { const [x, z] = safW(u, v); return { x, z, u, v }; });
})();
const LEN = [0]; for (let i = 1; i < PATH.length; i++) LEN.push(LEN[i - 1] + dist(PATH[i], PATH[i - 1])); const TOTAL = LEN[LEN.length - 1];
const at = (s) => { s = clamp(s, 0, TOTAL); let i = 1; while (i < PATH.length - 1 && LEN[i] < s) i++; const a = PATH[i - 1], b = PATH[i], t = (s - LEN[i - 1]) / (LEN[i] - LEN[i - 1] || 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, h: headingOf(b.x - a.x, b.z - a.z) }; };
const sOf = (u, v) => { let b = 0, bd = 1e9; PATH.forEach((p, i) => { const d = Math.hypot(p.u - u, p.v - v); if (d < bd) { bd = d; b = i; } }); return LEN[b]; };
const S0 = 14, S_IN = sOf(-3, 90), S_POND = sOf(-66, 124), S_LION = sOf(-152, 267), S_OUT = sOf(-60, 317), CP = [S0, S_IN + 4, S_POND + 26, S_LION - 34, S_OUT];
const W = (u, v) => { const [x, z] = safW(u, v); return { x, z }; };
let nightAt = -99; const night = (E) => { const h = E.tod(); if (h < 20.5 && h > 3.4 && Math.abs(E.time() - nightAt) > 5) { nightAt = E.time(); E.setTimeOfDay('night'); } }; // השעון רץ כמה שניות: לא מתחילים אותו שוב באמצע
const clear = (x, z) => { const [u, v] = safL(x, z); return !ACACIA.some((q) => Math.hypot(q[0] - u, q[1] - v) < 2.2) && !ROCKS.some((q) => Math.hypot(q[0] - u, q[1] - v) < q[2] + 1.6) && !SCATTER.some((q) => Math.hypot(q[1] - u, q[2] - v) < 2.4); }; // לא בתוך עץ, סלע או תל
const saf = (k) => { try { return k.E.api('safari'); } catch { return null; } };

function leadStage(k) {
  const { E, st, V, P } = k, T = tools(k);
  let booted = false, sit = 0, truck = null, H = null, el = [], lions = [], mode = 'go', s = S0, cp = 0, fear = 0, crumbs = [], t = 0, spray = null, ey = [], calf = null, tap = 0, dark = null, bolt = 0, S = null, off = 0, hornT = 0, warm = 0, darkBar = 0, lampT = 0, last = 0, yTrail = null, jam = 0, was0 = null;
  function boot() {
    S = saf(k); H = S && S.herds && S.herds(); if (!H || !S.ready()) return false; booted = true; readFails(k, st.stgData); night(E); noYoni(E, k.M); S.holdGates(true); k.onDispose(() => S.holdGates(false)); spray = createSpray(E, 70); k.onDispose(() => spray.dispose());
    el = H.by.elephant.filter((a) => !a.extra).slice(0, N5); lions = H.by.lion.filter((a) => !a.extra).slice(0, 5); k.onDispose(free); for (let i = 0; i < N5 + lions.length; i++) ey.push(eyes(k, glow, i < N5 ? 0xffc873 : 0xb8ff9a, i < N5 ? 0.34 : 0.26));
    props(); const d = st.stgData; seat(d ? d.c | 0 : 0, d && d.w); if (d && d.h) s = TOTAL - 22; if (d && d.h) near0(); place(s); if (d && d.on) { sit = 5; into(); drive(); } else { mode = 'go'; st.phase = 'go'; } return true;
  }
  // חוזרים אל נקודת ביניים: המקום על הדרך, ומה שכבר היה (הקטנה שתתה, האריות מאחור)
  function seat(c, past) { cp = clamp(c, 0, CP.length - 1); past = past || cp > 3; s = cp === 3 && past ? Math.min(S_LION + 34, S_OUT) : CP[cp]; k.calfDone = cp > 1; if (past) dark = { done: true, off: true }; near0(); }
  function near0() { last = 0; PATH.forEach((q, i) => { if (LEN[i] <= s) last = i; }); }
  function free() { for (const a of el) { a.goal = null; a.hx = a.x; a.hz = a.z; } for (const a of el) { const q = W(...([[28, 238], [12, 246], [30, 216], [18, 234]][el.indexOf(a)] || [-57 + 4 * el.indexOf(a), 233])); a.hx = q.x; a.hz = q.z; } for (const a of lions) a.goal = null; }
  function place(s0) { // המכלית על הדרך, והפילים מאחוריה
    const q = at(s0); const old = k.M.vehicles.water_tanker; if (old && k.vehicle(old)) { truck = old; if (E.pos().vid === truck) P.exit(true); V.teleport(truck, { x: q.x, z: q.z, heading: q.h }); } else { delete k.M.vehicles.water_tanker; truck = E.ensureRole(k.M, 'water_tanker', { x: q.x, z: q.z, heading: q.h }); V.teleport(truck, { x: q.x, z: q.z, heading: q.h }); }
    crumbs = []; for (let r = s0 - 60; r <= s0; r += 1.5) { const p = r < 0 ? { x: at(0).x - fx(at(0).h) * -r, z: at(0).z + fz(at(0).h) * r } : at(r); crumbs.push({ x: p.x, z: p.z }); }
    el.forEach((a, i) => { const c = crumb(GAP + 4 + i * STEP); Object.assign(a, { x: c.x + (i % 2 ? 1.1 : -1.1), z: c.z, hx: c.x, hz: c.z, yaw: Math.PI - q.h, st: 0, wantB: 0, B: 0, react: 0, dirty: true }); a.goal = { x: a.x, z: a.z, r: 0.6, v: 1.6, eat: true }; });
  }
  const crumb = (d) => { const i = clamp(crumbs.length - 1 - d / 1.5, 0, crumbs.length - 1), a = crumbs[Math.floor(i)], b = crumbs[Math.min(crumbs.length - 1, Math.floor(i) + 1)], f = i - Math.floor(i); return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f }; };
  // עמוד החשמל שנפל על הדרך הקצרה, עם שני פנסי אזהרה; ומכסה אור מאחורי המכלית
  let warn = [], tail = null, beam = null;
  function props() {
    const g = new THREE.Group(), w = mat('#6b4d33', { r: 0.95, m: 0 }), p = W(18, 107), y = k.ground(p.x, p.z), pole = cyl(0.15, 11, w); pole.rotation.z = Math.PI / 2 - 0.05; pole.position.set(0, 0.35, 0); const arm = box(0.14, 0.14, 2.2, w); arm.position.set(-4.4, 0.62, 0); g.add(pole, arm);
    for (const x of [-3.4, 3.2]) { const c = cyl(0.135, 0.62, mat('#e8641b', { r: 0.7, m: 0 })); c.position.set(x, 0.31, -2.4); g.add(c); } g.position.set(p.x, y, p.z); g.rotation.y = -0.55; k.add(g);
    for (const x of [-3.4, 3.2]) { const q = k.add(glow(0xff8a2a, 1.6, 0.9)); q.position.set(p.x + x, y + 0.9, p.z - 2.4); warn.push(q); }
    tail = k.add(pool(0xffd9a0, 5.5, 0)); beam = k.add(pool(0xffe9c0, 2.6, 0));
    k.npc('safari_vet', { ...W(-8.6, -93), h: 1.6 }, { look: 'medic' });
  }
  const into = () => { if (E.pos().vid !== truck) { if (E.pos().vid) P.exit(true); P.enter(truck, true); } };
  function drive() { mode = 'lead'; st.phase = 'c' + cp; st.req = null; crew(k, truck, ['elyakim']); if (k.N) { if (!k.N.get('yoni')) k.npc('yoni', { x: el[N5 - 1].x, z: el[N5 - 1].z, h: 0 }, { keep: true }); yTrail = { ...crumb(GAP + N5 * STEP + 6), h: at(s).h, v: 0 }; k.N.follow('yoni', () => ({ x: yTrail.x, z: yTrail.z, heading: yTrail.h, state: yTrail.v > 0.2 ? 'walk' : 'stand', speed: yTrail.v })); } T.say('follow'); k.dirty(); }
  // עומדים — מסתכלים אחורה: העדר מגיע בתוך האור. נוסעים — המצלמה הרגילה
  let back = 0, peek = 5; function mirror(dt, v, kmh) {
    peek = Math.max(0, peek - dt); const want = mode === 'lead' && (peek > 0 || (kmh < 1.5 && !(E.input && (E.input.down('up') || E.input.down('down'))))); back = want ? back + dt : 0; if (back > (peek > 0 ? 0.05 : 0.9)) { k.bk = true; const h = v.heading, g = k.ground(v.x, v.z), r = k.t * 0.02; T.hold({ x: v.x + fx(h) * 6.4 - Math.cos(h) * (5.6 + Math.sin(r)), y: g + 3, z: v.z + fz(h) * 6.4 - Math.sin(h) * (5.6 + Math.sin(r)), lx: v.x - fx(h) * 14 - Math.cos(h) * 1.2, ly: g + 1.7, lz: v.z - fz(h) * 14, fov: 52 }); } else if (k.bk) { k.bk = false; k.cam(null); }
  }
  // --- העדר ---
  function herd(dt, p, moving) {
    if (crumbs.length && dist(crumbs[crumbs.length - 1], p) > 9) { const s1 = sNear(p); crumbs = []; for (let r = s1 - 60; r <= s1; r += 1.5) { const q = at(r); crumbs.push({ x: q.x, z: q.z }); } } // המכלית הוזזה
    const ld = crumbs[crumbs.length - 1]; if (!ld || dist(ld, p) > 1.5) { crumbs.push({ x: p.x, z: p.z }); if (crumbs.length > 90) crumbs.shift(); }
    el.forEach((a, i) => {
      const g = a.goal || (a.goal = { x: a.x, z: a.z }); if (bolt > 0) return; if (calf && i === 3) return; const c = crumb(GAP + (calf && i > 3 ? i - 1 : i) * STEP), q = Math.hypot(c.x - a.x, c.z - a.z), w = at(sNear(a) + 6);
      const stop = fear > 0.62 || q < 1.6 || (q > 46 && moving); g.eat = tap > 0 && stop; g.face = null; g.r = 0.7; if (stop) { g.x = a.x; g.z = a.z; g.B = fear > 0.62 && i % 2 === 0; } else { g.B = false; g.x = c.x + Math.cos(w.h) * (i % 2 ? 1 : -1); g.z = c.z + Math.sin(w.h) * (i % 2 ? 1 : -1); g.v = clamp(q * 0.42, 0.7, 3.7); }
    });
    if (yTrail) { const c = crumb(GAP + N5 * STEP + 3), q = dist(yTrail, c); yTrail.v = q > 1.2 ? clamp(q * 0.8, 0.8, 3.6) : 0; if (yTrail.v) { yTrail.h = headingOf(c.x - yTrail.x, c.z - yTrail.z); yTrail.x += fx(yTrail.h) * yTrail.v * dt; yTrail.z += fz(yTrail.h) * yTrail.v * dt; } }
  }
  const sNear = (a) => { let b = 0, bd = 1e9; const i0 = Math.max(0, last - 24), i1 = Math.min(PATH.length - 1, last + 16); for (let i = i0; i <= i1; i++) { const d = dist(PATH[i], a); if (d < bd) { bd = d; b = i; } } return LEN[b]; };
  function shine(p) { // העיניים: מחזירות את האור כשהן פונות אל המצלמה
    const c = E.api('render').camera().position, on = mode === 'lead' || mode === 'dark'; [...el, ...lions].forEach((a, i) => { const isE = i < N5, fw = isE ? 2.3 * a.k : 1.12, y = isE ? 2.38 * a.k : (a.B > 0.5 ? 0.74 : 1.1) * a.k, h = Math.PI - a.yaw - (a.head || 0), x = a.x + fx(h) * fw, z = a.z + fz(h) * fw, to = wrap(headingOf(c.x - x, c.z - z) - h), d = Math.hypot(c.x - x, c.z - z); const vis = on && Math.abs(to) < 1.25 && d < 70 && (isE || dark) && Math.sin(t * 0.9 + i * 2.1) > -0.96; ey[i].set(x, a.y + y, z, h, isE ? 0.44 * a.k : 0.09, vis ? 0.85 * clamp(1.4 - d / 60) : 0); }); void p;
  }
  // --- אצל האריות: מנוע ופנסים כבויים, המכלית מתגלגלת לבד לאט, והעדר אחריה. האריות משני הצדדים מסתובבים ומסתכלים ---
  function dim() {
    dark = { t: 0, s0: s, drv: createDriver(PATH.map((q) => [q.x, q.z]), { speed: 1.9, startS: s }) }; mode = 'dark'; cp = 3; st.phase = 'dark'; T.say('lions'); k.lock(true); k.cinema(true); V.setLights(truck, false); k.sound('click');
    lions.forEach((a, i) => { const c = at(s + 9 + i * 6.5), sg = i % 2 ? 1 : -1, spot = [7.2, 8.4, 9.6, 10.8, 12].map((r) => ({ side: sg * r, x: c.x + Math.cos(c.h) * sg * r, z: c.z + Math.sin(c.h) * sg * r })).find((q) => clear(q.x, q.z)) || { side: sg * 8, x: c.x + Math.cos(c.h) * sg * 8, z: c.z + Math.sin(c.h) * sg * 8 }, { side, x, z } = spot; Object.assign(a, { x, z, dirty: true, B: i === 1 ? 1 : 0, wantB: i === 1 ? 1 : 0, yaw: Math.PI - (c.h - (side > 0 ? Math.PI / 2 : -Math.PI / 2)) }); a.goal = { x, z, r: 1, B: i === 1 }; });
    { const a = lions[4], c = at(s + 24), q = { x: c.x + Math.cos(c.h) * 13, z: c.z + Math.sin(c.h) * 13 }; if (a) { Object.assign(a, { x: q.x, z: q.z, B: 0, wantB: 0 }); a.goal = { x: c.x - Math.cos(c.h) * 11, z: c.z - Math.sin(c.h) * 11, v: 1.35, r: 0.8 }; } } k.dirty();
  }
  function shotDark() { // קודם אחורה, אל עיני הפילים; באמצע קדימה, אל האריות; ושוב אחורה
    const v = V.get(truck), h = v.heading, g = k.ground(v.x, v.z), S1 = dark.t > 5.4 && dark.t < 12.5; if (S1) T.hold({ x: v.x - fx(h) * 1.5 - Math.cos(h) * 3.4, y: g + 2.9, z: v.z - fz(h) * 1.5 - Math.sin(h) * 3.4, lx: v.x + fx(h) * 17, ly: g + 0.9, lz: v.z + fz(h) * 17, fov: 54 }); else T.hold({ x: v.x + fx(h) * 7 + Math.cos(h) * 5.8, y: g + 2.9, z: v.z + fz(h) * 7 + Math.sin(h) * 5.8, lx: v.x - fx(h) * 14 + Math.cos(h) * 1.6, ly: g + 1.8, lz: v.z - fz(h) * 14 + Math.sin(h) * 1.6, fov: 48 });
  }
  function stepDark(dt) {
    dark.t += dt; const I = E.input, v = V.get(truck), noisy = I && (I.down('up') || I.down('horn') || I.down('boost')), total = 17; if (noisy && !dark.done) fear = clamp(fear + dt * (easy(k) ? 0.16 : 0.34)); else fear = clamp(fear - dt * 0.04);
    { const c = dark.drv.control(v, dt, dark.done ? 0 : 1.9).controls; c.throttle = Math.min(c.throttle, 0.3); V.setControls(truck, c); } for (const a of lions) if (a.goal) a.goal.face = Math.atan2(v.x - a.x, v.z - a.z);
    if (dark.t > 0.8) shotDark(); if (dark.t > 6 && !dark.roar) { dark.roar = true; try { E.api('audio').play('roar', { volume: 0.32 }); } catch { /* */ } }
    meter({ label: fear > 0.3 ? 'הם שומעים אותך' : 'בשקט. לא נוגעים בכלום', k: fear > 0.3 ? fear : clamp(dark.t / total), color: fear > 0.3 ? '#e5533d' : '#7f9fd0', hint: '' }); if (dark.t > total && !dark.done && !k.busy()) { dark.done = true; k.dirty(); }
  }
  function wake() { mode = 'lead'; back = 0; cp = 3; st.phase = 'after'; k.cinema(false); k.lock(false); k.cam(null); V.setLights(truck, null); dark.off = true; meter(null); k.sound('ding'); for (const a of lions) if (a.goal) { a.goal.x = a.x; a.goal.z = a.z; } k.after(6, () => { for (const a of lions) a.goal = null; }); k.dirty(); }
  return {
    reopen: true,
    tick(dt) {
      t += dt; if (!booted) { if (!boot()) { if ((warm += dt) > 25) warm = 0; return 'hold'; } } spray.tick(dt); for (const w of warn) w.material.opacity = 0.35 + 0.55 * (Math.sin(t * 5) > 0 ? 1 : 0); const p = E.pos(), ez = easy(k); if (mode === 'done') return won(k); if (mode === 'home') return 'hold'; night(E);
      if (!k.vehicle(truck)) { place(s); if (mode !== 'go') into(); } if (tick0(dt)) return 'hold';
      if (mode === 'go') { st.req = { role: 'water_tanker' }; if (p.vid === truck) { try { E.api('ui').closeBrief(); } catch { /* */ } drive(); } return 'hold'; }
      if (sit > 0) { sit -= dt; if (p.vid !== truck) { if (Math.floor(sit * 2) !== Math.floor((sit + dt) * 2)) into(); return 'hold'; } } // אחרי טעינה או "נסה שוב": יושבים במכלית
      if (p.vid !== truck) { if (mode === 'dark') return 'hold'; if ((off += dt) > 6 && dist(p, V.get(truck)) > 45) { off = 0; T.blink(into); } st.req = { role: 'water_tanker' }; herd(dt, V.get(truck), false); return 'hold'; } st.req = null; off = 0;
      if (bolt > 0) { bolt -= dt; if (bolt <= 0) return lose(k, 'scared'); return 'hold'; }
      const v = V.get(truck), kmh = Math.abs(v.speed || 0) * 3.6;
      // מכלית שנתקעה בגדר בסיבוב חוזרת לאמצע השביל, באותו מקום. בלי זה ה"הצלה" הרגילה (rescue.js) החזירה אותה 100 מ' אחורה לכביש, הפוכה, מול הפילים
      if (mode === 'lead' && sit <= 0) { const push = E.input && (E.input.down('up') || E.input.down('down')); jam = push && kmh < 0.8 && !calf && fear < 0.62 ? jam + dt : 0; if (was0 && dist(p, was0) > 20) { was0 = null; jam = 0; onPath(); return 'hold'; } if (jam > 2.4) { jam = -3; T.blink(() => { was0 = null; onPath(); }, 250); } was0 = was0 || { x: 0, z: 0 }; was0.x = p.x; was0.z = p.z; } else { was0 = null; jam = 0; }
      shine(p); { let b = last, bd = 1e9; for (let i = Math.max(0, last - 3); i < Math.min(PATH.length, last + 14); i++) { const d = dist(PATH[i], p); if (d < bd) { bd = d; b = i; } } last = b; s = Math.max(s, LEN[b]); if (LEN[b] < s - 30) s = LEN[b]; }
      if (mode === 'dark') { stepDark(dt); herd(dt, v, true); if (fear >= 1) { scare(); } return 'hold'; }
      mirror(dt, v, kmh); herd(dt, v, kmh > 2); const first = el[0], gap = dist(first, p), slow = ez ? 21 : 16;
      // הברז: טפטוף קטן מאחור כל הדרך, ומים ממש כשפותחים
      if ((lampT -= dt) < 0) { lampT = tap > 0 ? 0.03 : 0.22; const q = onBoat(E, truck, 0, 0.75, 4.2); if (tap > 0) spray.burst(q.x, q.y, q.z, 3, 0.5); else spray.drip(q.x, q.y, q.z); } { const q = onBoat(E, truck, 0, 0, 6.4); tail.position.set(q.x, k.ground(q.x, q.z) + 0.08, q.z); tail.material.opacity = 0.42; }
      if (tap > 0) { tap -= dt; if (kmh > 3) tap = 0; }
      // הפחד
      let up = 0; const near = gap < 45; if (near && kmh > slow) up += 0.12 + (kmh - slow) * 0.028; if (near && E.input && E.input.down('horn')) { up += 0.9; if (t - hornT > 4) { hornT = t; T.say('noise', null, 15); } } if (kmh > 4 && gap < 6.5) up += 0.3; if (up && fear > 0.3 && kmh > slow) T.say('fast', null, 16);
      const was = fear; fear = clamp(fear + (up ? up * (ez ? 0.55 : 1) : -(tap > 0 ? 0.55 : kmh < 2 ? 0.13 : 0.05)) * dt); if (was < 0.62 && fear >= 0.62) { try { E.api('audio').play('elephant', { x: first.x, z: first.z, volume: 0.8 }); } catch { /* */ } k.dirty(); } if (was >= 0.62 && fear < 0.62) k.dirty(); if (fear >= 1) { scare(); return 'hold'; }
      const lost = gap > 40; if (lost !== k.lost) { k.lost = lost; k.dirty(); }
      meter({ label: fear > 0.05 ? 'הפילים' : gap > 40 ? 'הם לא רואים את הפנסים' : `${Math.round(clamp((s - S0) / (TOTAL - S0)) * 100)}% מהדרך הביתה`, k: fear > 0.05 ? fear : clamp((s - S0) / (TOTAL - S0)), color: fear > 0.62 ? '#e5533d' : fear > 0.05 ? '#f2b33a' : '#5cc87a', hint: fear > 0.62 ? 'S — לעצור, ואז F: לפתוח את הברז' : kmh > slow ? `לאט! עד ${slow} קמ״ש` : gap > 40 ? 'S — לעצור ולחכות להם' : '' });
      // נקודות הביניים והרגעים
      const c = CP.findLastIndex((q) => s >= q - 0.5); if (c > cp && c !== 3 && !(c > 3 && !dark)) { cp = c; st.phase = 'c' + cp; k.dirty(); }
      if (!calf && !k.calfDone && s > S_POND) { calf = { t: 0, w: 0 }; const a = el[3], q = W(PONDS[0].u - 8.6, PONDS[0].v - 1); a.goal = { x: q.x, z: q.z, v: 2.6, r: 0.8, eat: true }; T.say('calf'); k.dirty(); }
      if (calf) { calf.t += dt; calf.w = kmh < 4 ? calf.w + dt : 0; if (s > S_POND + 20) { fear = clamp(fear + dt * 0.12); } meter({ label: 'הקטנה עצרה לשתות', k: clamp(calf.w / 7), color: '#7fc4e8', hint: calf.w > 0 ? 'מחכים לה' : 'S — לעצור ולחכות לה' }); if (calf.w > 7) { calf = null; k.calfDone = true; k.dirty(); } }
      if (!dark && s > S_LION - 3) { if (kmh < 2.5) k.ready = true; else k.ready = false; if (k.ready !== k.rd0) { k.rd0 = k.ready; k.dirty(); } if (s > S_LION + 9) { fear = clamp(fear + dt * 0.3); } meter({ label: 'אריות על הדרך', k: 1, color: '#f2b33a', hint: k.ready ? 'F — לכבות מנוע ופנסים' : 'S — לעצור' }); }
      if (s > TOTAL - 9 && kmh < 8) { mode = 'home'; st.phase = 'home'; meter(null); T.say('home'); k.lock(true); k.cinema(true); el.forEach((a, i) => { const w = 0.35 + i * 0.49, q = W(HOLE.u + Math.cos(w) * (HOLE.a + 1.7), HOLE.v + Math.sin(w) * (HOLE.b + 1.7)); const o = W(HOLE.u - 3 + (i - 2.5) * 2.2, HOLE.v + 24 + (i % 2) * 5); Object.assign(a, { x: o.x, z: o.z, yaw: Math.atan2(q.x - o.x, q.z - o.z), dirty: true }); a.goal = { x: q.x, z: q.z, v: 2.6 + (i % 3) * 0.35, r: 0.9, eat: true, yaw: Math.atan2(W(HOLE.u, 0).x - q.x, W(0, HOLE.v).z - q.z) }; });
        moonlit(); const c = W(HOLE.u - 3, HOLE.v - 15), c2 = W(HOLE.u + 5, HOLE.v - 14), w = W(HOLE.u - 2, HOLE.v + 9), g = k.ground(w.x, w.z); k.dolly({ x: c.x, y: g + 2.6, z: c.z, lx: w.x - 6, ly: g + 1.6, lz: w.z + 16, fov: 50 }, { x: c2.x, y: g + 2.1, z: c2.z, lx: w.x, ly: g + 1.5, lz: w.z, fov: 48 }, 11); k.after(12.5, () => { T.fade(true, 700); k.after(0.9, () => { mode = 'done'; }); }); k.dirty(); }
      return 'hold';
    },
    event(type, e) { if (type === 'vehicle:collision' && mode === 'lead' && e && e.vid === truck && (e.impulse || 0) > 1.4) { fear = clamp(fear + (easy(k) ? 0.2 : 0.4)); T.say('noise', null, 14); } },
    interact() { if (mode === 'dark' && dark.done) { wake(); return true; } if (mode !== 'lead' || E.pos().vid !== truck) return false; const kmh = Math.abs(V.get(truck).speed || 0) * 3.6; if (!dark && k.ready && s > S_LION - 3) { dim(); return true; } if (kmh < 3) { tap = 5; k.sound('splash'); return true; } return false; },
    target() { if (!booted) { const q = at(S0); return { x: q.x, z: q.z, radius: 8, label: 'ד״ר ברק' }; } if (mode === 'go') { const v = V.get(truck); return v ? { x: v.x, z: v.z, radius: 3, label: 'מכלית המים' } : null; } if (mode !== 'lead') return null; const q = at(Math.min(TOTAL, s + 24)); return { x: q.x, z: q.z, radius: 4, label: s > S_OUT ? 'בור המים' : 'הדרך הביתה' }; },
    objective: () => (mode === 'go' ? 'עלה למכלית המים (E)' : mode === 'dark' ? (dark.done ? 'F — הנע בשקט' : 'מתגלגלים בחושך. אל תיגע בכלום') : mode === 'home' ? 'הם בבית' : calf ? 'עצור וחכה לקטנה' : fear > 0.62 ? 'עצור, ופתח את הברז (F)' : k.lost ? 'עצור וחכה לפילים' : !dark && s > S_LION - 3 ? (k.ready ? 'F — כבה מנוע ופנסים' : 'עצור לפני האריות') : 'הובל את הפילים הביתה, לאט'),
    help: () => (mode === 'lead' ? 'נוהגים עד 16 קמ״ש, בלי צופר. נבהלו? עוצרים עם S ופותחים את הברז עם F.' : ''),
    save: () => (!booted ? null : keepFails(k, { c: cp, on: mode !== 'go' ? 1 : 0, w: dark && dark.off ? 1 : 0, h: mode === 'home' || mode === 'done' ? 1 : 0 })),
    exit() { meter(null); T.hint([], null); st.req = undefined; if (truck) { try { V.setLights(truck, null); } catch { /* */ } } if (k.N && k.N.get('yoni')) k.N.follow('yoni', null); if (mode === 'home' || mode === 'done') { if (E.pos().vid === truck) P.exit(true); } },
    /** לבדיקות: קופצים אל נקודת ביניים */ jump(c) { seat(c); place(s); sit = 5; into(); drive(); },
    debug: () => ({ mode, s: Math.round(s), total: Math.round(TOTAL), fear: +fear.toFixed(2), cp, calf: !!calf, ready: !!k.ready && !dark, dk: dark ? (dark.done ? 2 : 1) : 0, gap: el[0] && truck && V.get(truck) ? Math.round(dist(el[0], V.get(truck))) : 0, truck, next: at(Math.min(TOTAL, s + 13)), easy: easy(k) }),
  };
  // בבריכה: המכלית מאירה את העדר מעבר למים (הפנס האמיתי שלה, בלי אור נוסף), ירח על המים ואור רך על הגדה
  function moonlit() {
    const c = W(HOLE.u + 1, HOLE.v - 20), to = W(HOLE.u + 1, HOLE.v + 9); V.teleport(truck, { x: c.x, z: c.z, heading: headingOf(to.x - c.x, to.z - c.z) }); V.setLights(truck, true);
    const put = (u, v, col, r, o, y = 0.1) => { const q = W(u, v), m = k.add(pool(col, r, 0)); m.position.set(q.x, k.ground(q.x, q.z) + y, q.z); let a = 0; k.onTick((dt) => { a = Math.min(1, a + dt / 1.2); m.material.opacity = o * a * (0.92 + 0.08 * Math.sin(k.t * 1.7 + u)); }); };
    put(HOLE.u, HOLE.v, 0x9db8ea, 7, 0.5, 0.35); put(HOLE.u + 1.5, HOLE.v - 1, 0xdfe9ff, 2.6, 0.55, 0.4); for (let i = 0; i < 4; i++) put(HOLE.u - 9 + i * 6, HOLE.v + 9.5, 0xffdfae, 6, 0.42);
  }
  function onPath() { if (mode !== 'lead' || !truck || !V.get(truck)) return; const q = at(s + 1); V.teleport(truck, { x: q.x, z: q.z, heading: q.h }); k.dirty(); }
  function scare() { if (bolt > 0) return; bolt = 2.6; meter(null); k.cinema(false); k.lock(false); k.cam(null); try { V.setLights(truck, null); E.api('audio').play('elephant', { x: el[0].x, z: el[0].z, volume: 1 }); } catch { /* */ } T.say('noise', null, 6); const v = V.get(truck); el.forEach((a, i) => { const h = headingOf(a.x - v.x, a.z - v.z) + (i - 2) * 0.35; a.goal = { x: a.x + fx(h) * 16, z: a.z + fz(h) * 16, v: 4.2, r: 1 }; }); }
  function tick0() { return false; }
}

// ================= אור ראשון =================
function dawnStage(k) {
  const { E, s, st } = k, T = tools(k); let on = false, end = false, gir = [], el = [], w0 = 0;
  const A = W(-24.5, 258.5), VIEW = { h: Math.PI / 2 };
  function go() {
    const S = saf(k), H = S && S.herds && S.herds(); if (!H || !S.ready()) return false; on = true; st.phase = 'dawn'; T.fade(true, 1); hour(E, 5.75, E.tod() > 12); k.lock(true); k.cinema(true); noYoni(E, k.M);
    T.stand({ ...A, h: VIEW.h }); k.npc('elyakim', { ...W(-23.2, 259.9), h: VIEW.h }, { keep: true }); k.npc('yoni', { ...W(-25.4, 260.6), h: VIEW.h }, { keep: true }); k.npc('safari_vet', { ...W(-25.6, 256.8), h: VIEW.h }, { look: 'medic' });
    el = H.by.elephant.filter((a) => !a.extra).slice(0, N5); el.forEach((a, i) => { const q = W(-2 + i * 2.6 - (i === 3 ? 6 : 0), 251.4 + (i % 2) * 1.5); Object.assign(a, { x: q.x, z: q.z, hx: q.x, hz: q.z, yaw: 0.1 + i * 0.16, dirty: true, st: 0 }); a.goal = { x: q.x, z: q.z, r: 1, eat: true }; });
    gir = H.by.giraffe.filter((a) => !a.extra).slice(0, 3); gir.forEach((a, i) => { const q = W([-3.5, 6, 13][i], [274, 277, 272][i]); a.home9 = [a.hx, a.hz]; Object.assign(a, { x: q.x, z: q.z, yaw: -Math.PI / 2, dirty: true, st: 0 }); { const g = W([-17.8, -9, 2][i], [264.2, 272.5, 275][i]); a.goal = { x: g.x, z: g.z, v: 1.3, r: 0.6, yaw: -2.0 }; } });
    k.onDispose(() => { for (const a of [...el, ...gir]) a.goal = null; for (const a of gir) if (a.home9) { [a.hx, a.hz] = a.home9; a.tx = a.hx; a.tz = a.hz; delete a.home9; } });
    const pg = pic(k, 'm45'), g = k.ground(A.x, A.z), p1 = W(-33, 257.4), p2 = W(-30.2, 255.6), c = W(-10, 264); const a = { x: p1.x, y: g + 1.35, z: p1.z, lx: c.x, ly: g + 3.4, lz: c.z, fov: 50 }, b = { x: p2.x, y: g + 1.05, z: p2.z, lx: W(-18.6, 262.6).x, ly: g + 3.0, lz: W(0, 262.6).z, fov: 50 }; T.hold(a); k.after(1.1, () => T.fade(false, 1200)); k.after(2.2, () => k.dolly(a, b, 11));
    k.after(5.2, () => k.dialogue(s.lines || [], { wide: b, shots: Object.fromEntries((s.wideLines || []).map((id) => [id, 'wide'])), holdCam: true, onLine: (id) => { if (id === s.color) pg.color(); }, then: () => { k.after(2.2, () => { end = true; }); } })); return true;
  }
  return { reopen: true, tick(dt) { if (!on && !go()) { if ((w0 += dt) > 30) return 'done'; return 'hold'; } if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); } return end ? won(k) : 'hold'; }, target: () => null, objective: () => 'אור ראשון', save: () => null, debug: () => ({ mode: end ? 'end' : 'talk' }) };
}
export const STAGES = { m45_lead: seen(leadStage), m45_dawn: seen(dawnStage) };
export const ROUTE45 = { PATH, TOTAL, S_LION, S_POND };
