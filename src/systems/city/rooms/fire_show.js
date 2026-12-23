// תחנת הכיבוי — הבימוי: תנוחות של יוסף ושל הכבאים (גלישה בעמוד, הרמת משקולות), סצנה עם מצלמה שעוקבת, ורצף האזעקה המלא
// (כל התחנה באדום ← הכבאים רצים, אחד גולש בעמוד ← אורות ← השער נגלל ← הכבאית יוצאת, ובעיר נוסעת כבאית אמיתית ← חוזרת ברוורס).
import { createSolver, newPose } from '../../player/animator.js';

export const POLE = { x: 0, z: -12, top: 4.5 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ---------- תנוחות (מרחב הדמות: קדימה ‎-Z, כפות הרגליים ב-0) ----------
function base(p) { for (const k in p) p[k] = 0; p.hy = 0.94; p.lx = -0.105; p.rx = 0.105; p.ly = p.ry = 0.085; for (const s of ['L', 'R']) { p[`a${s}ab`] = 0.1; p[`a${s}el`] = 0.2; } return p; }
/** אחיזה בעמוד: שתי ידיים מעל הפנים, הברכיים והקרסוליים סביב העמוד. k — כמה כבר תפוס (0 עומד, 1 תלוי) */
export function polePose(p, k, t) {
  base(p); const w = Math.sin(t * 9) * 0.008; p.hy = lerp(0.94, 0.99, k); p.hz = 0.02 * k; p.hp = -0.05 * k; p.sp = 0.05 * k; p.hdp = 0.2 * k; p.hdy = 0.25 * k;
  p.ikLw = p.ikRw = k; p.ikLx = -0.05; p.ikLy = 1.62 + w; p.ikLz = -0.3; p.ikRx = 0.05; p.ikRy = 1.42 - w; p.ikRz = -0.3; p.elbL = -0.35; p.elbR = 0.35; p.aLhp = p.aRhp = 0.35;
  p.lx = lerp(-0.105, -0.075, k); p.ly = lerp(0.085, 0.36, k); p.lz = lerp(0, -0.27, k); p.rx = lerp(0.105, 0.07, k); p.ry = lerp(0.085, 0.27, k); p.rz = lerp(0, -0.33, k); p.lp = p.rp = -0.35 * k; p.kneeL = 0.55 * k; p.kneeR = -0.55 * k; return p;
}
/** נחיתה: ברכיים כפופות, הידיים עוד על העמוד */
export function landPose(p, k) { base(p); p.hy = 0.94 - 0.26 * k; p.hp = 0.3 * k; p.sp = 0.12 * k; p.lz = p.rz = -0.06 * k; p.kneeL = 0.3 * k; p.kneeR = -0.3 * k; p.lx = -0.15; p.rx = 0.15; const w = clamp(k * 1.6, 0, 1); p.ikLw = p.ikRw = w; p.ikLx = -0.06; p.ikRx = 0.06; p.ikLy = 1.2 - 0.1 * k; p.ikRy = 1.02 - 0.1 * k; p.ikLz = p.ikRz = -0.3; p.elbL = -0.3; p.elbR = 0.3; return p; }
/** הרמת מוט: h — גובה הידיים (0.72 רצפה … 2.0 מעל הראש) */
export function liftPose(p, h) { base(p); const low = clamp((1.0 - h) / 0.55, 0, 1); p.hy = 0.94 - 0.3 * low; p.hp = 0.5 * low; p.sp = 0.2 * low; p.hdp = -0.15 * low + 0.12 * clamp(h - 1.5, 0, 1); p.lx = -0.17; p.rx = 0.17; p.lz = p.rz = -0.04 * low; p.kneeL = 0.25; p.kneeR = -0.25; p.ikLw = p.ikRw = 1; p.ikLx = -0.33; p.ikRx = 0.33; p.ikLy = p.ikRy = h; p.ikLz = p.ikRz = h > 1.55 ? -0.12 : -0.33; p.elbL = -0.5; p.elbR = 0.5; return p; }
/** שליטה בשלד של יוסף: בזמן סצנה מחליפים את התנוחה רגע לפני הציור (updateMatrixWorld של השורש שלו) */
export function createPuppet(R, pl) {
  let root = null, solver = null, orig = null, on = null; const P = { x: 0, y: 0, z: 0, heading: 0, speed: 0, run: 0, seat: 0, seatH: 0.46, climb: 0, layer: 8, visible: true };
  function find() { if (solver) return true; const sc = R.call('render', 'scene'); root = sc && sc.getObjectByName ? sc.getObjectByName('yosef-root') : null; if (!root) return false; const bones = {}; root.traverse((o) => { if (o.isBone) bones[o.name] = o; }); if (!bones.hips || !bones.handL) { root = null; return false; } solver = createSolver({ bones }); root.userData.fireBones = bones; return true; }
  const api = {
    pose: newPose(), bones: () => (find() ? root.userData.fireBones : null),
    /** pos {x, y, z, yaw, speed} בקואורדינטות המבנה (y מהכניסה); usePose — להחיל את api.pose */
    set(pos, usePose) {
      P.x = pl.x + pos.x; P.y = pl.y + pos.y; P.z = pl.z + pos.z; P.heading = pos.yaw; P.speed = pos.speed || 0; P.run = pos.speed > 3 ? 1 : 0; R.call('player', 'puppet', P); on = !!usePose;
      if (usePose && !orig && find()) { orig = root.updateMatrixWorld; root.updateMatrixWorld = function (f) { if (on) solver.solve(api.pose); return orig.call(this, f); }; }
    },
    clear() { on = false; if (orig && root) { delete root.updateMatrixWorld; orig = null; } },
  };
  return api;
}

/** סצנות: play({sec, cam, look, tick(k, t, A), done}) — A.pos ו-A.pose לשליטה, A.cam/A.look זזים חופשי */
export function createStage(R, pl) {
  const pup = createPuppet(R, pl); let cur = null;
  const S = {
    pup, busy: () => !!cur,
    play(o) {
      const cam = { fov: 55, ...o.cam }, look = { ...o.look }; const A = { pos: { x: R.st.x, y: R.st.y, z: R.st.z, yaw: R.st.yaw, speed: 0 }, cam, look, pose: pup.pose, usePose: false }; cur = { o, A, t0: R.t(), n: -1 };
      R.shot(cam, look, o.sec, () => { const c = cur; cur = null; pup.clear(); if (c && c.o.done) c.o.done(R); }); S.step();
    },
    step() { if (!cur) return; const t = R.t() - cur.t0, k = clamp(t / cur.o.sec, 0, 1); cur.o.tick(k, t, cur.A); R.st.x = cur.A.pos.x; R.st.z = cur.A.pos.z; R.st.speed = 0; },
    frame() { if (cur) pup.set(cur.A.pos, cur.A.usePose); },
    stop() { cur = null; pup.clear(); },
  };
  return S;
}

/** הגלישה: חיתוך ראשון למעלה (תופס את העמוד), חיתוך שני באולם (המצלמה יורדת איתו), נחיתה */
export function slideDown(R, F) {
  const T = POLE.top; F.stage.play({
    sec: 1.25, cam: { x: 1.9, y: T + 1.75, z: -10.1, fov: 58 }, look: { x: 0, y: T + 1.1, z: -12.1 },
    tick(k, t, A) { const g = ease(t / 0.55), d = Math.max(0, t - 0.7); A.usePose = true; polePose(A.pose, g, t); A.pos.x = POLE.x; A.pos.z = lerp(-12.62, POLE.z - 0.3, g); A.pos.yaw = Math.PI; A.pos.y = T + 0.06 * g - 2.4 * d * d; A.look.y = T + 1.1 - 1.6 * d * d; },
    done() {
      R.move({ x: POLE.x, z: POLE.z - 0.34, yaw: Math.PI }, 0); R.sfx('whoosh', { volume: 0.5 }); let hit = false; const t1 = 1.15;
      F.stage.play({
        sec: 2.35, cam: { x: 1.75, y: 1.15, z: -8.3, fov: 60 }, look: { x: 0, y: 3.4, z: -12 },
        tick(k, t, A) {
          A.usePose = true; const q = clamp(t / t1, 0, 1), y = T * 0.8 * (1 - q) * (1 + 0.25 * q); A.pos.x = POLE.x; A.pos.z = POLE.z - 0.3; A.pos.yaw = Math.PI;
          if (t < t1) { A.pos.y = y; polePose(A.pose, 1, t); } else { if (!hit) { hit = true; R.sfx('land', { volume: 0.7 }); } const d = t - t1, c = d < 0.14 ? d / 0.14 : 1 - ease((d - 0.14) / 0.6); A.pos.y = 0; landPose(A.pose, clamp(c, 0, 1)); }
          const e = Math.min(A.pos.y + 1.15, 3.3); A.look.y = e; A.cam.x = 1.75 - 0.55 * ease(k); A.cam.z = -8.3 - 0.5 * ease(k);
        },
        done() { R.move({ x: POLE.x, z: POLE.z - 0.62, yaw: Math.PI }, 0); F.onSlide(); },
      });
    },
  });
}
/** מלמטה: מטפסים מטר — והעמוד מחזיר אותו לרצפה */
export function climbTry(R, F) {
  const x0 = POLE.x, z0 = POLE.z + 0.3; F.stage.play({ sec: 3.1, cam: { x: 2.0, y: 1.5, z: -8.6, fov: 56 }, look: { x: 0, y: 1.3, z: -12 }, tick(k, t, A) { A.usePose = true; const g = ease(t / 0.4); let y = 0; if (t < 1.7) y = Math.max(0, t - 0.4) * 0.75 + 0.06 * Math.abs(Math.sin(t * 5)); else y = Math.max(0, 1.0 - (t - 1.7) * 1.3); polePose(A.pose, t > 2.55 ? 1 - ease((t - 2.55) / 0.5) : g, t * (t < 1.7 ? 1 : 0.3)); if (t < 1.7) { A.pose.ikLy += 0.12 * Math.sin(t * 7); A.pose.ikRy -= 0.12 * Math.sin(t * 7); } A.pos.x = x0; A.pos.z = z0; A.pos.yaw = 0; A.pos.y = y; A.look.y = 1.2 + y * 0.5; }, done() { R.move({ x: x0, z: z0 + 0.35, yaw: 0 }, 0); R.toast('העמוד עובד רק בכיוון אחד. את הכיוון השני קוראים מדרגות.', 'info', 4200); } });
}

// ---------- האזעקה ----------
export const CALLS = [
  { poi: 'old_town_market', what: 'עשן מדוכן ארגזים בשוק', end: 'מישהו שרף חלות בתנור. הכול כבה, חוץ מהריח.' },
  { poi: 'marina', what: 'סירה מעלה עשן במרינה', end: 'המנוע של הסירה התחמם. שפכנו עליה את הים.' },
  { poi: 'mall', what: 'גלאי עשן מצפצף בקניון', end: 'טוסטר אחד, עם שאיפות גדולות. טופל.' },
  { poi: 'port_gate', what: 'שריפת משטחי עץ ליד שער הנמל', end: 'המשטחים כבויים. המלגזן קיבל שיעור ומים.' },
  { poi: 'hospital', what: 'חתול תקוע על הגג של בית החולים', end: 'החתול ירד לבד ברגע שהבאנו סולם. תמיד ככה.' },
  { poi: 'promenade', what: 'פח בוער בטיילת', end: 'הפח כבה תוך דקה. נשאר פח.' },
];
const GATE_H = 3.75, OUT = 24;
export function createAlarm(R, F) {
  const W = R.world, poi = (id) => (W.poi || []).find((p) => p.id === id), home = poi('fire_station'); let A = null; const crew = ['c1', 'c2', 'c3'];
  const gate = (k, v) => { F.gate[k] = clamp(v, 0, 1); const o = R.props['gate' + k]; if (!o) return; const e = F.gate[k]; o.position.y = e * (GATE_H - 0.1); o.scale.y = 1 - e * 0.965; };
  const moveGate = (k, to, dt) => { const v = F.gate[k]; if (v !== to) gate(k, v + Math.sign(to - v) * Math.min(Math.abs(to - v), dt / 2.4)); };
  const T = () => R.props.truck2, inLane = () => R.st.si === 0 && Math.abs(R.st.x - F.t2.x) < 1.75 && R.st.z > T().position.z - 5;
  const horn = () => R.sfx('horn', { volume: 0.5 });
  const board = (P, i) => { if (!P) return; R.people.go(P, [F.t2.x + (i === 1 ? 1.95 : -1.95), F.t2.z + (i === 2 ? 1.7 : 2.9), i === 1 ? -Math.PI / 2 : Math.PI / 2], () => { if (!A) return; R.people.hide(P); A.on++; R.sfx('doorClose', { volume: 0.5 }); }, 3.5); };
  const S = {
    gate, active: () => !!A, phase: () => (A ? A.ph : 'idle'), call: () => (A ? A.call : null),
    /** איפה הכבאית שלנו עכשיו על המפה (רכב אמיתי בעיר אם נוצר, אחרת לאורך הדרך) */
    unit() { if (!A || A.ph === 'muster') return null; if (A.vid) { const v = R.call('vehicles', 'get', A.vid); if (v) return { x: v.x, z: v.z }; } const q = A.ph === 'away' ? Math.min(1, A.t / 9) : A.ph === 'return' ? 0 : A.ph === 'back' ? Math.max(0, 1 - A.t / 6) : 0; return { x: lerp(home.x, A.call.x, q), z: lerp(home.z, A.call.z, q) }; },
    start(i) {
      if (A) return false; R.mem.calls = R.mem.calls || 0; const c = CALLS[(i ?? R.mem.calls) % CALLS.length], p = poi(c.poi) || home; A = { ph: 'muster', t: 0, on: 0, call: { ...c, x: p.x, z: p.z, name: p.name || '' }, sir: null, hornT: 0, vid: null };
      R.alarm(true); A.sir = R.sfx('siren', { volume: 0.35, loop: true }); R.sfx('ding', { volume: 0.9 }); R.toast(`קריאה! ${c.what}. צוות א׳ — לכבאית!`, 'info', 5200); for (const id of ['list', 'map', 'units', 'board']) R.redraw(id);
      const c1 = R.people.get('c1'), c2 = R.people.get('c2'), c3 = R.people.get('c3'); for (const P of [c1, c2, c3]) if (P) { P.hold = true; F.helmetOn(P, true); }
      board(c1, 0); board(c2, 1);
      // השלישי היה למעלה — יורד בעמוד
      if (c3) { R.people.place(c3, { x: POLE.x, z: POLE.z - 0.3, y: POLE.top - 0.4, yaw: Math.PI, storey: 0 }); c3.roomNow = 'hall'; c3.pole = { t: -0.9 }; R.people.hide(c3, true); }
      return true;
    },
    /** התנוחה של הכבאי שגולש — אחרי האנימציה הרגילה שלו */
    frame() { const P = R.people.get('c3'); if (!P || !P.pole || !P.vis) return; if (!P.solver) { P.solver = createSolver(P.b); P.ps = newPose(); } if (P.pole.land != null) landPose(P.ps, P.pole.land); else polePose(P.ps, 1, P.pole.t); P.solver.solve(P.ps); },
    step(dt) {
      const P = R.people.get('c3'); if (P && P.pole) { const q = P.pole; q.t += dt; if (q.t > 0) { if (P.hidden) { R.people.hide(P, false); R.sfx('whoosh', { volume: 0.35 }); } const y = POLE.top - 0.4 - q.t * 3.4; if (y > 0) P.y = y; else { P.y = 0; q.lt = (q.lt || 0) + dt; q.land = Math.max(0, 1 - q.lt / 0.45); if (q.lt > 0.45) { P.pole = null; if (A) board(P, 2); } } } }
      if (!A) return; A.t += dt; const o = T(), f = F.flash; const bl = A.ph !== 'done' && (R.t() * 3) % 1 < 0.5; f(0, bl); f(1, !bl);
      if (A.ph === 'muster') {
        if (A.t > 1.2) moveGate(2, 1, dt);
        if ((A.on >= 3 || A.t > 14) && F.gate[2] >= 1) { if (inLane()) { if ((A.hornT -= dt) <= 0) { A.hornT = 2.2; horn(); R.toast('צפירה! תפנה את המסלול — הכבאית יוצאת', 'info', 1800); } } else { A.ph = 'out'; A.t = 0; A.v = 0; for (const b of F.t2box) b.off = true; R.sfx('airBrake', { volume: 0.7 }); horn(); } }
      } else if (A.ph === 'out') {
        A.v = Math.min(9, A.v + dt * 3.4); o.position.z += A.v * dt; if (o.position.z > OUT) { A.ph = 'away'; A.t = 0; o.position.y = -60; R.alarm(false); if (A.sir) { R.call('audio', 'stop', A.sir); A.sir = null; }
          // ובעיר: כבאית אמיתית עם צופר יוצאת מהרחוב של התחנה
          A.vid = R.call('traffic', 'spawnAi', 'firetruck', { x: home.x, z: home.z, heading: home.heading || 0 }, { behavior: 'cruise', color: 0xc41e1e }) || null; if (A.vid) R.call('vehicles', 'setSiren', A.vid, true); R.toast(`הצוות בדרך: ${A.call.name}. השער נסגר.`, 'info', 3600); }
      } else if (A.ph === 'away') { moveGate(2, 0, dt); if (A.t > 20) { A.ph = 'back'; A.t = 0; o.position.y = 0; o.position.z = OUT; if (A.vid) { R.call('vehicles', 'despawn', A.vid); A.vid = null; } } }
      else if (A.ph === 'back') {
        moveGate(2, 1, dt); if (F.gate[2] >= 1) { const d = o.position.z - F.t2.z; if (inLane() && d < 9) { if ((A.hornT -= dt) <= 0) { A.hornT = 2.4; R.sfx('ding', { volume: 0.5 }); R.toast('ביפ… ביפ… כבאית ברוורס', 'info', 1500); } } else { o.position.z = Math.max(F.t2.z, o.position.z - dt * clamp(d * 0.8, 0.5, 4.2)); if (d < 0.02) { A.ph = 'done'; A.t = 0; for (const b of F.t2box) b.off = false; f(0, false); f(1, false); R.sfx('airBrake', { volume: 0.7 }); crew.forEach((id, i) => { const q = R.people.get(id); if (!q) return; R.people.place(q, { x: F.t2.x + (i === 1 ? 1.95 : -1.95), z: F.t2.z + (i === 2 ? 1.2 : 2.9), y: 0, yaw: i === 1 ? Math.PI / 2 : -Math.PI / 2, storey: 0 }); q.roomNow = 'hall'; R.people.hide(q, false); }); R.mem.calls++; R.toast('חזרנו! ' + A.call.end, 'info', 5200); } } }
      } else if (A.ph === 'done') {
        if (A.t > 1.2) moveGate(2, 0, dt); if (A.t > 4) { crew.forEach((id) => { const q = R.people.get(id); if (!q) return; q.hold = false; F.helmetOn(q, false); if (id === 'c3') R.people.place(q, F.c3home, 'sit'); else { const a = q.d.roam ? q.d.roam[0] : q.d.at; R.people.go(q, a); } }); A = null; for (const id of ['list', 'map', 'units', 'board']) R.redraw(id); }
      }
    },
    stop() { if (A && A.sir) R.call('audio', 'stop', A.sir); A = null; /* הכבאית האמיתית, אם יצאה, נשארת לנסוע בעיר */ },
  };
  return S;
}
export { ease, clamp, lerp };
