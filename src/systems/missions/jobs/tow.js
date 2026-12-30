// עבודת הגרר "כמו באמת" (side.json → jobs.tow). שלב מסוג 'tow':
//   drive    — נוסעים אל הרכב התקוע: מכסה מנוע פתוח, משולש אזהרה מאחוריו, אורות מהבהבים, והבעלים מחכה לידו.
//   hook     — מתקרבים בגב הגרר אל החזית (או האחור) של הרכב, ולוחצים E.
//   hooking  — הרמפות נפתחות, הכננת מושכת, והרכב עולה על המשטח של הגרר (2.6–3.6 שנ').
//   tow      — הרכב יושב על המשטח, קשור ברצועות, כל הדרך (st.bed; ‏vehicles.attachTow + towSlide). עד 2.3.2 הקוד כאן הזיז אותו
//              בכל פעימה אל מאחורי הגרר, והוא "קפץ" מהמשטח ברגע שנכנסו לתא. פנייה חדה במהירות ומכות מורידות את מצב הרכב.
//              רכב ארוך מ-6 מ' לא נכנס על המשטח: מרימים לו ציר אחד והוא נגרר מאחור (follow).
//   drop     — עוצרים בעמדת השירות של המוסך ולוחצים F: הרכב יורד ברמפות (2.4 שנ').
// התשלום: economy.jobQuote('tow') לפי המצב (בונוס "בלי שריטה", ומינימום 150 + ‎1 לכל 10 מ' — ET_FEE / ET_PER10M
// של המשחק הקודם, 074v_econ2_tow), ועוד בונוס זמן שמשולם כאן. הזמן: 90 שנ' לחיבור (ET_HOOK_MIN) + 0.12 שנ' למטר.
import * as THREE from 'three';
import { addFx, removeFx, groundY, fwd, headingOf, angDiff, clamp, ease, round10, mat, box, sphere, cyl, beam, sceneGroup, makePerson, LOOKS, tiltModel, padMesh } from './fx.js';
import { expectedPay, roadSpot } from './common.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const fmt = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
// דרגות הגרר (הסף — economy: ‏0/300/900/2000/4000 XP, כמו ECON_RANK_XP של המשחק הקודם; השמות — רישיון LIC-06 "גרר וחילוץ")
export const TOW_RANKS = ['מתלמד בגרר', 'נהג גרר', 'גורר מוסמך — גרר וחילוץ', 'מומחה חילוץ', 'מלך הכביש'];
const HOOK_DIST = 5.6; // מ' בין הפגוש האחורי של הגרר לפגוש של הרכב
const HOOK_ANGLE = 0.6; // רד' (~35°) — הגרר והרכב באותו קו
const LIFT = 0.17; // רד' — הקצה המחובר מורם ~45 ס"מ
const LOAD_S = 3.6, LOAD_FAST = 2.6, DOWN_S = 2.4; // שנ' — העלאה למשטח (ומדרגה 3), הורדה
const WARN_A = 1.0, JACK_A = 1.3; // זווית נדנוד מורגשת / "נתקע בזווית" (פנייה רגילה ברחוב נותנת ~53°, וקודם כל פינה שרטה את הרכב)

// ---------- ההגדרה (מ-side.js) ----------
// J: { E, t (template), v (variant), base, here, randomRoad, dist }
export function towJob(J) {
  const { E, t, v, base, here, randomRoad, dist } = J;
  // שורת הכישלון לפי הסיבה: שורה על איחור לא מתנגנת כשהרכב נפגע, ולהפך (failOn: 'damage' — side.tow.02; השאר — איחור)
  const failOf = (why) => { const ok = (x) => x && x.fail && (x.failOn || 'time') === why; const x = ok(v) ? v : (J.variants || []).find(ok); return x ? x.fail : v.fail || []; };
  const gar = E.api('world').poi('garage_turbo') || here;
  // המקום שהלקוח מתאר (side.json: place {poi}) — השוק, הקניון, מטה המשטרה, הטבעת; בלי place — שול כביש ראשי כלשהו
  const poi = v.place && v.place.poi && E.api('world').poi(v.place.poi) ? v.place.poi : null;
  const at = poi ? roadSpot(E, poi, { clear: !v.inLane }) : null; // inLane — "באמצע צומת" (side.tow.06)
  const p = at ? { x: at.x, z: at.z, heading: at.heading } : randomRoad(gar, 700, 1800, true);
  const where = at ? at.name : '';
  const d = dist(p, gar) * 1.3;
  const time = Math.round((90 + 0.12 * d * 2) / 5) * 5;
  return {
    ...base, start: { at: 'garage_turbo' }, intro: { kind: 'call', lines: v.intro || [] },
    steps: [{ id: 'job.tow.s1', type: 'tow', vehicle: 'tow_truck', interact: true, pickup: p, dropoff: 'garage_turbo', maxDamage: t.maxDamage || 50, time, radius: 16,
      car: v.car || null, color: v.color || null, owner: v.owner !== false, fx: v.fx || null, ditch: !!v.ditch, inLane: !!v.inLane, rideSay: v.ride || null, failTime: failOf('time'), failDamage: failOf('damage'),
      objective: `סע אל הרכב התקוע${where ? ' — ' + where : ''}, העלה אותו על הגרר והבא למוסך` }],
    reward: { money: expectedPay(E, 'tow', { distance: Math.round(d), timeLimit: time }, t.reward.base + t.reward.perMeter * d) },
    quote: { distance: Math.round(d), timeLimit: time, dropoff: 'garage_turbo' },
    done: [{ do: 'call', lines: v.done || [] }], fail: { kind: 'call', lines: v.fail || [] }, variant: v.id || null,
  };
}

// ---------- הציור ----------
function makeVisuals(E, st) {
  const V = E.api('vehicles');
  const len = st.cl, w = st.cwd;
  const world = sceneGroup(E, 'job-tow');
  const yellow = mat(0xf2b01e, { m: 0.5, r: 0.45 }), steel = mat(0x8c9096, { m: 0.8, r: 0.35 }), dark = mat(0x1d1f22, { r: 0.8 }), cable = mat(0x2a2a2a, { m: 0.6, r: 0.5 });
  // הזרוע (wheel-lift), מוט רוחב, שתי "כפות" לגלגלים, עמוד הכננת, הכבל
  const arm = cyl(0.07, 1, yellow), arm2 = cyl(0.05, 1, yellow), bar = cyl(0.06, 1, yellow), cupL = box(0.12, 0.12, 0.7, yellow), cupR = box(0.12, 0.12, 0.7, yellow);
  const postL = cyl(0.06, 1, steel), postR = cyl(0.06, 1, steel), wire = cyl(0.016, 1, cable), wire2 = cyl(0.016, 1, cable), hookM = sphere(0.09, steel);
  arm.name = 'tow-arm'; wire.name = 'tow-wire';
  // המשטח: שתי רמפות, וארבע רצועות מהגלגלים אל דופן המשטח
  const ramps = [box(0.46, 0.05, 1, steel), box(0.46, 0.05, 1, steel)], straps = [0, 1, 2, 3].map(() => cyl(0.03, 1, mat(0xe8a516, { r: 0.8 })));
  ramps.forEach((o) => { o.name = 'tow-ramp'; }); straps.forEach((o) => { o.name = 'tow-strap'; });
  for (const o of [arm, arm2, bar, cupL, cupR, postL, postR, wire, wire2, hookM, ...ramps, ...straps]) { o.visible = false; world.add(o); }
  // משולש אזהרה על הכביש, 12 מ' מאחורי הרכב
  const tri = new THREE.Group();
  const red = mat(0xd01818, { e: 0x600000, ei: 1, r: 0.3 }), white = mat(0xf2f2f2, { r: 0.5 });
  const sides = [0, 1, 2].map(() => { const b = box(0.06, 0.48, 0.04, red); tri.add(b); return b; });
  sides.forEach((b, i) => { const a = Math.PI + (i / 3) * Math.PI * 2; b.position.set(Math.sin(a) * 0.139, 0.3 + Math.cos(a) * 0.139, 0); b.rotation.z = -(a + Math.PI / 2); });
  const inner = box(0.18, 0.18, 0.02, white); inner.position.set(0, 0.27, 0); inner.rotation.z = Math.PI / 4; tri.add(inner);
  const foot = box(0.42, 0.03, 0.18, dark); foot.position.y = 0.02; tri.add(foot);
  tri.name = 'tow-triangle';
  tri.scale.setScalar(1.5);
  world.add(tri);
  // ילדים של הרכב התקוע: מכסה מנוע פתוח + תא מנוע, ו-4 פנסי חירום
  const kids = new THREE.Group();
  kids.name = 'job-tow-stuck';
  const hoodPivot = new THREE.Group();
  const hood = box(w * 0.8, 0.05, 1.15, mat(st.color, { m: 0.4, r: 0.35 }));
  hoodPivot.add(hood);
  hoodPivot.name = 'tow-hood';
  const bay = box(w * 0.78, 0.04, 1.05, dark);
  const block = box(w * 0.42, 0.16, 0.6, steel);
  kids.add(hoodPivot, bay, block);
  const lampOn = mat(0xffa21a, { e: 0xffa21a, ei: 1.1, r: 0.3 }), lampOff = mat(0x5a3f16, { r: 0.4 });
  const lamps = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = sphere(0.05, lampOff); l.name = 'tow-lamp'; l.userData.pos = [sx * w * 0.44, 0.78, sz * len * 0.49]; lamps.push(l); kids.add(l); }
  st.vis = { world, ramps, straps, arm, arm2, bar, cupL, cupR, postL, postR, wire, wire2, hookM, tri, kids, hoodPivot, hood, bay, block, lamps, lampOn, lampOff, attachedTo: null, fz: null, blink: 0 };
  // הצבה ראשונית של המשולש
  const c = V.get(st.car);
  if (c) {
    const f = fwd(c.heading);
    const x = c.x - f.x * (len / 2 + 11), z = c.z - f.z * (len / 2 + 11);
    tri.position.set(x, groundY(E, x, z), z);
    tri.rotation.y = -c.heading + Math.PI;
  }
}

// כיוון הציר הקדמי במרחב המקומי של מודל הרכב: ‎-1 (‎-Z קדימה) או ‎+1
function localFwdSign(grp, h) {
  grp.updateMatrixWorld();
  const e = grp.matrixWorld.elements; // עמודה 2 = ציר Z המקומי בעולם
  const f = fwd(h);
  return e[8] * f.x + e[10] * f.z > 0 ? 1 : -1;
}

function frameVisuals(E, st, dt) {
  const vis = st.vis;
  if (!vis) return;
  const V = E.api('vehicles');
  const carG = V.object3d(st.car);
  const c = V.get(st.car);
  // ההרמה של הרכב הנגרר (אחרי ה-frame של vehicles) — סיבוב סביב ציר הגלגלים החופשי
  if (carG && c && st.lift > 0.001) {
    const u = fwd(st.hu);
    const th = st.lift * LIFT;
    const px = carG.position.x - u.x * st.cw / 2, pz = carG.position.z - u.z * st.cw / 2; // הציר החופשי (המרכז — באמצע בין הצירים)
    const ax = Math.cos(st.hu), az = Math.sin(st.hu); // ימינה מ-u
    const q = st._q || (st._q = new THREE.Quaternion());
    const v3 = st._v || (st._v = new THREE.Vector3());
    q.setFromAxisAngle(v3.set(ax, 0, az), th);
    const py = carG.position.y;
    v3.set(carG.position.x - px, 0, carG.position.z - pz).applyQuaternion(q);
    carG.position.set(px + v3.x, py + v3.y, pz + v3.z);
    carG.quaternion.premultiply(q);
  }
  // ילדים של הרכב התקוע
  if (carG && vis.attachedTo !== carG) {
    if (vis.kids.parent) vis.kids.parent.remove(vis.kids);
    carG.add(vis.kids);
    vis.attachedTo = carG;
    vis.fz = c ? localFwdSign(carG, c.heading) : -1;
    const fz = vis.fz, L = st.cl;
    vis.hoodPivot.position.set(0, 0.93, fz * (L / 2 - 1.25));
    vis.hood.position.set(0, 0, fz * 0.575);
    vis.bay.position.set(0, 0.92, fz * (L / 2 - 0.68));
    vis.block.position.set(0, 0.98, fz * (L / 2 - 0.75));
    for (const l of vis.lamps) { const p = l.userData.pos; l.position.set(p[0], p[1], p[2]); }
  }
  if (vis.fz != null) {
    // המכסה פתוח עד שמחברים, ואז נסגר לאט
    const open = st.phase === 'drive' || st.phase === 'hook' ? 1 : Math.max(0, 1 - (st.hookT || 0) / 0.8);
    vis.hoodPivot.rotation.x = -vis.fz * 0.95 * open;
    vis.bay.visible = vis.block.visible = open > 0.05;
    vis.hood.visible = open > 0.05;
    if (st.noHood) vis.hood.visible = vis.bay.visible = vis.block.visible = false;
    // בתעלה: הרכב נוטה על הצד ושקוע, עד שמחברים
    if (st.ditch && carG && open > 0.01) tiltModel(carG, 0.2 * open, -0.16 * open);
    vis.blink += dt;
    const on = vis.blink % 0.9 < 0.45;
    for (const l of vis.lamps) l.material = on ? vis.lampOn : vis.lampOff;
  }
  vis.tri.visible = st.phase === 'drive' || st.phase === 'hook';
  // הזרוע והכבל — מהגב של הגרר (נקודות במרחב המקומי של המודל) אל ציר הגלגלים המורם של הרכב
  const truckG = st.truck ? V.object3d(st.truck) : null;
  const showArm = !!truckG && carG && (st.phase === 'hooking' || st.phase === 'tow' || st.phase === 'drop' || st.phase === 'lowering');
  for (const o of [vis.arm, vis.arm2, vis.bar, vis.cupL, vis.cupR, vis.postL, vis.postR, vis.wire2]) o.visible = showArm && !st.bed;
  vis.wire.visible = vis.hookM.visible = showArm && (!st.bed || st.phase === 'hooking' || st.phase === 'lowering');
  for (const o of vis.ramps) o.visible = showArm && st.bed && (st.phase === 'hooking' || st.phase === 'lowering');
  for (const o of vis.straps) o.visible = showArm && st.bed && (st.phase === 'tow' || st.phase === 'drop');
  if (!showArm) return;
  truckG.updateMatrixWorld();
  carG.updateMatrixWorld();
  if (st.bed) return frameBed(st, vis, truckG, carG);
  const tv = E.vehicle(st.truck);
  const tfz = st.tfz ?? (st.tfz = tv ? localFwdSign(truckG, tv.heading) : -1);
  const TL = st.tl;
  const W = (g, x, y, z) => { const p = (st._p || (st._p = new THREE.Vector3())).set(x, y, z); g.localToWorld(p); return { x: p.x, y: p.y, z: p.z }; };
  const rear = W(truckG, 0, 0.5, -tfz * (TL / 2 - 0.1));
  const postB = W(truckG, 0, 1.25, -tfz * (TL / 2 - 0.35)), postT = W(truckG, 0, 2.55, -tfz * (TL / 2 - 0.35));
  const postBL = W(truckG, -0.75, 1.25, -tfz * (TL / 2 - 0.35)), postBR = W(truckG, 0.75, 1.25, -tfz * (TL / 2 - 0.35));
  const cfz = vis.fz ?? -1;
  const endZ = cfz * st.end * (st.cw / 2); // ציר הגלגלים המחובר במרחב המקומי של הרכב
  const ext = st.phase === 'hooking' ? ease((st.hookT || 0) / 0.9) : st.phase === 'lowering' ? 1 : 1;
  let tip = W(carG, 0, 0.16, endZ);
  tip = { x: rear.x + (tip.x - rear.x) * ext, y: rear.y + (tip.y - rear.y) * ext, z: rear.z + (tip.z - rear.z) * ext };
  const mid = { x: (rear.x + tip.x) / 2, y: Math.min(rear.y, tip.y) - 0.05, z: (rear.z + tip.z) / 2 };
  beam(vis.arm, rear, mid, 0.07);
  beam(vis.arm2, mid, tip, 0.06);
  const L = W(carG, -st.cwd * 0.48, 0.16, endZ), R = W(carG, st.cwd * 0.48, 0.16, endZ);
  const lerpP = (a) => ({ x: rear.x + (a.x - rear.x) * ext, y: rear.y + (a.y - rear.y) * ext, z: rear.z + (a.z - rear.z) * ext });
  const Lp = lerpP(L), Rp = lerpP(R);
  beam(vis.bar, Lp, Rp, 0.055);
  vis.cupL.position.set(Lp.x, Lp.y + 0.05, Lp.z); vis.cupR.position.set(Rp.x, Rp.y + 0.05, Rp.z);
  vis.cupL.quaternion.copy(carG.quaternion); vis.cupR.quaternion.copy(carG.quaternion);
  vis.cupL.visible = vis.cupR.visible = ext > 0.95;
  beam(vis.postL, postBL, postT, 0.06);
  beam(vis.postR, postBR, postT, 0.06);
  beam(vis.wire, postT, tip, 0.016);
  const tipUp = { x: tip.x, y: tip.y + 0.55, z: tip.z };
  beam(vis.wire2, postB, tipUp, 0.014);
  vis.hookM.position.set(tip.x, tip.y + 0.08, tip.z);
}

// הרמפות, הכבל מהכננת והרצועות. הנקודות — במרחב המקומי של הגרר (‎-Z קדימה) ושל הרכב
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function frameBed(st, vis, truckG, carG) {
  const at = (v, g, x, y, z) => g.localToWorld(v.set(x, y, z));
  const T = st.ti || { gc: 0.25, w: 2.3, head: -1.45 }, half = st.tl / 2, deck = T.gc + 1.02;
  if (vis.ramps[0].visible) {
    const open = st.phase === 'hooking' ? ease((st.hookT || 0) / 0.45) : Math.min(1, ease((st.lowT || 0) / 0.35));
    vis.ramps.forEach((o, i) => {
      const x = (i ? 1 : -1) * 0.68;
      at(_a, truckG, x, deck - 0.02, half); at(_b, truckG, x, deck + (0.03 - deck) * open, half + 3.1 * (0.35 + 0.65 * open));
      o.position.lerpVectors(_a, _b, 0.5); o.scale.z = _a.distanceTo(_b); o.up.set(0, 1, 0); o.lookAt(_b);
    });
  }
  if (vis.wire.visible) {
    const nose = st.end * -1; // הצד של הרכב שפונה אל הגרר
    at(_a, truckG, 0, deck + 0.2, T.head + 0.45); at(_b, carG, 0, 0.38, nose * (st.cl / 2 - 0.05));
    beam(vis.wire, _a, _b, 0.016); vis.hookM.position.copy(_b);
  }
  if (vis.straps[0].visible) {
    let i = 0;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      at(_a, carG, sx * (st.cwd / 2 - 0.05), 0.5, sz * st.cw / 2); truckG.worldToLocal(_b.copy(_a));
      at(_b, truckG, Math.sign(_b.x) * T.w * 0.475, deck + 0.1, Math.min(half - 0.08, _b.z + Math.sign(_b.z - (T.head + half) / 2) * 0.45));
      beam(vis.straps[i++], _a, _b, 0.028);
    }
  }
}

function disposeVisuals(st) {
  if (st.pad) { st.pad.userData.dispose(); st.pad = null; }
  const vis = st.vis;
  if (!vis) return;
  if (vis.kids.parent) vis.kids.parent.remove(vis.kids);
  vis.world.userData.dispose();
  st.vis = null;
}

// הרכב התקוע: על השול; בתעלה — עמוק יותר ונוטה; נטוש בנתיב (מטה המשטרה) — חוסם את הכביש; משאית הקרח — משאית
function spawnStuck(M, s, st, E) {
  return E.spawnNpc(M, s.car || 'broken_car', E.shoulder(st.pick, s.ditch ? 2.2 : s.inLane ? -0.6 : 2), { driver: 'none', ...(s.color ? { color: st.color } : {}) });
}
// עשן כחול־ירוק ממכסה המנוע / טיפות קרח נמס מאחור: 7 כדורים בחומר משותף אחד (בלי חלקיקים ובלי טקסטורות)
function makePuffs(st, kind) {
  const g = new THREE.Group();
  const smoke = kind === 'smoke';
  const ms = smoke ? [0x5f86b8, 0x6fa77a].map((c) => mat(c, { r: 1, m: 0 })) : [mat(0xbfe4f7, { r: 0.15, m: 0 })];
  const list = [];
  for (let i = 0; i < 7; i++) { const o = sphere(0.5, ms[i % ms.length]); o.userData.k = i / 7; list.push(o); g.add(o); }
  g.name = 'tow-' + kind;
  st.vis.world.add(g);
  st.vis.puffs = { kind, list, t: 0 };
}
function framePad(E, st) {
  const c = st.pad && E.api('vehicles').get(st.car);
  if (!st.pad) return;
  st.pad.visible = !!c && (st.phase === 'drive' || st.phase === 'hook');
  if (!st.pad.visible) return;
  const f = fwd(c.heading), d = st.cl / 2 + 3.4 + 1.9, x = c.x + f.x * d, z = c.z + f.z * d;
  st.pad.position.set(x, groundY(E, x, z) + 0.05, z);
  st.pad.rotation.y = -c.heading;
}
function framePuffs(E, st, dt) {
  const P = st.vis && st.vis.puffs, c = E.api('vehicles').get(st.car);
  if (!P || !c) return;
  P.t += dt;
  const f = fwd(c.heading), smoke = P.kind === 'smoke', y0 = st.bed ? c.y : groundY(E, c.x, c.z);
  const calm = smoke && !(st.phase === 'drive' || st.phase === 'hook'); // אחרי שמכבים וגוררים — העשן נגמר
  for (const o of P.list) {
    const k = (P.t * (smoke ? 0.3 : 1.1) + o.userData.k) % 1;
    o.visible = !calm;
    if (smoke) {
      const s = 0.25 + k * 1.1;
      o.position.set(c.x + f.x * (st.cl / 2 - 0.8) + Math.sin(k * 5 + o.userData.k * 9) * 0.3 * k, y0 + 1.1 + k * 3.2, c.z + f.z * (st.cl / 2 - 0.8) + Math.cos(k * 4 + o.userData.k * 7) * 0.3 * k);
      o.scale.setScalar(s * (k > 0.8 ? (1 - k) * 5 : 1));
    } else {
      const lat = (o.userData.k - 0.5) * st.cwd * 0.8;
      o.position.set(c.x - f.x * (st.cl / 2 - 0.1) + Math.cos(c.heading) * lat, y0 + 1.0 * (1 - k * k), c.z - f.z * (st.cl / 2 - 0.1) + Math.sin(c.heading) * lat);
      o.scale.setScalar(0.09);
    }
  }
}

// ---------- השלב ----------
export const tow = {
  enter(M, s, st, E) {
    st.phase = 'drive';
    st.pick = E.place(s.pickup, 'road');
    st.drop = E.place(s.dropoff, 'road');
    st.cond = 100;
    st.color = s.color ? new THREE.Color(s.color).getHex() : 0x9a3b2b;
    st.t0 = M.t;
    st.lift = 0;
    st.warnT = 0; st.jackT = 0; st.hitT = 0;
    const V = E.api('vehicles');
    if (st.pick) st.car = spawnStuck(M, s, st, E);
    const c = st.car && V.get(st.car);
    const cs = (c && V.spec(c.type)) || { len: 4.5, w: 1.8, wb: 2.7 };
    st.cl = cs.len || 4.5; st.cwd = cs.w || 1.8; st.cw = cs.wb || 2.7;
    // הזמן: מהשליחה — הגעה (מהמקום הנוכחי) + חיבור + גרירה
    const p = E.pos();
    const approach = st.pick ? D(p, st.pick) * 1.3 : 0;
    const back = st.pick && st.drop ? D(st.pick, st.drop) * 1.3 : 0;
    st.T = s.time || Math.round((90 + 0.12 * (approach + back)) / 5) * 5;
    // הדרגה
    const J = (E.api('economy').jobs() || []).find((x) => x.id === 'tow');
    st.rank = (J && J.rank) || 1;
    if (st.rank >= 3) st.fast = true;
    if (!s.story) E.notify(`גרר · דרגה ${st.rank}: ${TOW_RANKS[st.rank - 1] || TOW_RANKS[0]}`, { ms: 2600 });
    if (c) {
      makeVisuals(E, st);
      if (s.fx) makePuffs(st, s.fx);
      st.pad = padMesh(E, 'tow-pad', 2.9, 7.2); // לאן נכנסים עם הגרר: לפני החזית, באותו כיוון
      if (s.car || s.owner === false) st.noHood = true; // משאית, או רכב חוסם / נטוש שלא התקלקל: בלי מכסה מנוע פתוח
      st.ditch = s.ditch;
      // הבעלים מחכה ליד הרכב (מערכת הדמויות) — בצד הרחוק מהכביש
      const out = st.pick ? { x: c.x - st.pick.x, z: c.z - st.pick.z } : { x: 1, z: 0 };
      const ol = Math.hypot(out.x, out.z) || 1;
      const f = fwd(c.heading);
      const ox = c.x + (out.x / ol) * (st.cwd / 2 + 1.4) - f.x * 1.2, oz = c.z + (out.z / ol) * (st.cwd / 2 + 1.4) - f.z * 1.2;
      st.ownerAt = { x: ox, z: oz };
      if (!s.story && s.owner !== false) makePerson(LOOKS.driver, 31).then((h) => {
        if (!h) return;
        if (!st.vis || st.done) { h.dispose(); return; }
        st.owner = h;
        h.root.name = 'tow-owner';
        h.root.position.set(ox, groundY(E, ox, oz), oz);
        st.vis.world.add(h.root);
      });
    }
    st.fx = addFx({ frame: (dt) => { frameVisuals(E, st, dt); framePuffs(E, st, dt); framePad(E, st); if (st.owner) { st.owner.update(dt); const tv = st.truck ? E.vehicle(st.truck) : null; if (tv) st.owner.root.rotation.y = -headingOf(tv.x - st.ownerAt.x, tv.z - st.ownerAt.z); } } });
  },

  // הנקודה שבה הזרוע תופסת: הצד של הרכב הקרוב לגב הגרר
  hookCheck(E, st, tv, c) {
    const V = E.api('vehicles');
    const ts = V.spec(tv.type) || { len: 6.8 };
    st.tl = ts.len || 6.8;
    st.ti = ts.bed || null; // המשטח: גובה, רוחב, ואיפה הוא מתחיל (מאחורי התא)
    const tf = fwd(tv.heading), cf = fwd(c.heading);
    const rear = { x: tv.x - tf.x * (st.tl / 2), z: tv.z - tf.z * (st.tl / 2) };
    let best = null;
    for (const sgn of [1, -1]) {
      const bump = { x: c.x + cf.x * sgn * (st.cl / 2), z: c.z + cf.z * sgn * (st.cl / 2) };
      const d = D(rear, bump);
      // u — מהרכב אל הגרר: צריך להיות בכיוון הנסיעה של הגרר
      const hu = sgn > 0 ? c.heading : c.heading + Math.PI;
      const a = Math.abs(angDiff(tv.heading, hu));
      if (!best || d < best.d) best = { d, a, sgn, hu };
    }
    const range = HOOK_DIST + (st.fast ? 1 : 0);
    best.ok = best.d <= range && best.a <= HOOK_ANGLE && tv.kmh < 4;
    best.near = best.d <= 14;
    return best;
  },

  tick(M, s, st, E, dt) {
    const p = E.pos();
    const V = E.api('vehicles');
    if (!st.car || !V.get(st.car)) {
      if (!st.pick) return 'done';
      st.car = spawnStuck(M, s, st, E);
      if (!st.car) return null;
      if (st.vis) st.vis.attachedTo = null;
      st.phase = 'drive'; st.realTow = st.bed = false; st.lift = 0; st.hookT = 0;
    }
    // הגרר שנושא את הרכב נעלם, או שהשחקן כבר בגרר אחר ("הגרר מחכה לך כאן" אחרי 700 מ'): הרכב יורד לכביש במקומו, ומעמיסים שוב.
    // קודם השלב חיכה לגרר הישן לנצח
    if (st.realTow && (!V.get(st.truck) || (p.vid && p.vid !== st.truck && M.vehicles.tow_truck === p.vid))) {
      if (V.get(st.truck)) { V.detachTow(st.truck); V.despawn(st.truck); }
      const q = V.get(st.car); if (q) V.teleport(st.car, { x: q.x, z: q.z, heading: q.heading });
      st.phase = 'drive'; st.realTow = st.bed = false; st.lift = 0; st.hookT = 0; st.hc = null; st.truck = p.vid || null;
      st.t0 = Math.max(st.t0, M.t - st.T + Math.min(st.T, 60 + (q ? D(p, q) * 0.12 : 0) + 90)); // זמן לחזור אליו
      E.notify('הרכב ירד מהגרר הקודם — חזור אליו והעמס אותו שוב', { kind: 'warn', ms: 4500 });
      E.stepChanged(M);
    }
    const c = V.get(st.car);
    if (!st.realTow) st.truck = p.vid || null; // הרכב כבר על הגרר: הגרר הוא זה שנושא אותו, גם כשיוצאים ממנו לרגע
    const tv = p.vid && (!st.realTow || p.vid === st.truck) ? E.vehicle(p.vid) : null;
    const left = st.T - (M.t - st.t0);
    if (st.phase === 'drive' || st.phase === 'hook') {
      if (left <= 0) { E.notify('גרר אחר הגיע לפנינו — העבודה הלכה', { kind: 'warn' }); if (s.failTime) M.def.fail = { kind: 'call', lines: s.failTime }; return { fail: 'time' }; }
      if (!tv) return null;
      const h = tow.hookCheck(E, st, tv, c);
      st.hc = h;
      const ph = h.ok ? 'hook' : 'drive';
      if (ph !== st.phase) { st.phase = ph; E.stepChanged(M); }
      return null;
    }
    if (st.phase === 'hooking') {
      st.hookT = (st.hookT || 0) + dt;
      const dur = st.bed ? (st.fast ? LOAD_FAST : LOAD_S) : st.fast ? 1.5 : 2.4;
      // מתחילים לזוז באמצע החיבור — מתחילים מחדש
      if (tv && D(tv, st.hookPos) > 1.6) { st.phase = 'drive'; st.lift = 0; st.hookT = 0; if (st.realTow) { V.detachTow(st.truck); st.realTow = st.bed = false; } E.flash('עצור עד שהרכב על הגרר וקשור!', 1400, 'warn'); E.stepChanged(M); return null; }
      if (st.bed) V.towSlide(st.truck, tow.climb(st.hookT / dur));
      else { st.lift = ease((st.hookT - dur * 0.45) / (dur * 0.55)); tow.follow(E, st, tv, dt, ease(st.hookT / (dur * 0.6))); }
      if (st.hookT >= dur) {
        st.phase = 'tow'; st.lift = st.bed ? 0 : 1; if (st.bed) V.towSlide(st.truck, 1);
        E.notify(st.bed ? 'הרכב על הגרר וקשור. סע למוסך, ובפניות לאט' : 'הרכב חובר ומורם — גרור אותו למוסך. בפניות — לאט', { kind: 'ok' });
        if (st.owner) { st.owner.dispose(); st.owner = null; E.flash('בעל הרכב עלה לתא הגרר', 1600); }
        E.stepChanged(M);
      }
      return null;
    }
    if (st.phase === 'tow' || st.phase === 'drop') {
      if (!tv) { return null; }
      if (st.bed) st.hu = tv.heading; else tow.follow(E, st, tv, dt, 1);
      tow.feel(M, E, st, tv, dt);
      // הלקוח (או מי שהזמין) אומר משהו בדרך — פעם אחת
      st.towT = (st.towT || 0) + dt;
      if (s.rideSay && !st.rideSaid && st.towT > 10 && !E.busy(M)) { st.rideSaid = true; E.say(M, { kind: s.owner === false || s.rideSay[0].char === 'rivi' ? 'call' : 'scene', lines: s.rideSay }); }
      const maxD = s.maxDamage ?? 50;
      if (100 - st.cond > maxD) { E.notify('הרכב שעל הגרר נפגע קשה מדי', { kind: 'warn' }); if (s.failDamage) M.def.fail = { kind: 'call', lines: s.failDamage }; return { fail: 'damage' }; }
      const atDrop = st.drop && D(tv, st.drop) <= (s.radius || 16) && tv.kmh < 4;
      const ph = atDrop ? 'drop' : 'tow';
      if (ph !== st.phase) { st.phase = ph; E.stepChanged(M); }
      return null;
    }
    if (st.phase === 'lowering') {
      st.lowT += dt;
      const dur = st.bed ? DOWN_S + (st.roll || 0) * 0.45 : 1.6; // כשהגרר מתקדם מתחת לרכב — לאט יותר
      if (st.bed) V.towSlide(st.truck, 1 - tow.climb(st.lowT / dur), true);
      else st.lift = 1 - ease(st.lowT / 1.4);
      if (st.lowT >= dur) {
        if (st.realTow) V.detachTow(st.truck); // מהמשטח: נשאר בדיוק במקום שאליו ירד
        st.realTow = false;
        if (!st.bed) {
          const u = fwd(st.hu);
          const cx = st.H.x - u.x * st.cw / 2, cz = st.H.z - u.z * st.cw / 2;
          V.teleport(st.car, { x: cx, z: cz, heading: st.end > 0 ? st.hu : st.hu + Math.PI });
        }
        st.bed = false;
        const tl = Math.max(0, st.T - (st.lowAt - st.t0));
        st.result = { timeLeft: tl, time: st.T, dmg: Math.round(100 - st.cond) };
        st.done = true;
        // בונוס זמן (עד 25% מהשכר, לפי הזמן שנשאר)
        const frac = clamp((tl / st.T) * 2, 0, 1);
        const q = s.story ? null : E.api('economy').jobQuote('tow', { distance: (M.def.quote || {}).distance || 0, timeLimit: st.T, damage: (100 - st.cond) / 100 });
        const bonus = q && q.pay > 0 ? round10(q.pay * 0.25 * frac) : 0;
        if (!s.story) E.notify(`הרכב בעמדת השירות במוסך · מצב ${Math.round(st.cond)}% · ${tl > 0 ? 'נשאר ' + fmt(tl) : 'באיחור'}`, { kind: 'ok', ms: 3500 });
        if (bonus > 0) { E.api('economy').add(bonus, 'job:tow:time'); E.notify(`בונוס זמן: ₪${E.nf(bonus)}`, { kind: 'ok' }); }
        return 'done';
      }
      if (!st.bed) tow.follow(E, st, tv, dt, 1);
      return null;
    }
    return null;
  },

  // ההתקדמות על הרמפות לפי הזמן (0…1): רגע לפתוח אותן ולמתוח את הכבל, ואז משיכה חלקה
  climb: (k) => ease(clamp((k - 0.14) / 0.82, 0, 1)),

  // מיקום הרכב הנגרר: הציר המחובר על הוו (H), הציר החופשי נגרר אחריו (מודל נגרר) + קפיץ נדנוד בזווית
  follow(E, st, tv, dt, blend) {
    if (!tv) return;
    const V = E.api('vehicles');
    const tf = fwd(tv.heading);
    const over = (st.cl - st.cw) / 2;
    const back = st.tl / 2 + over + 0.55;
    const H = { x: tv.x - tf.x * back, z: tv.z - tf.z * back };
    if (!st.H || D(H, st.H) > 12) { st.R = { x: H.x - fwd(st.hu).x * st.cw, z: H.z - fwd(st.hu).z * st.cw }; st.w = 0; st.sway = 0; }
    st.H = H;
    // הכיוון של הנגרר — מודל נגרר טהור (הציר החופשי נמשך אחרי הוו); הנדנוד (sway) — קפיץ נפרד מעליו. קודם הציר החופשי חושב
    // מהכיוון *עם* הקפיץ, ולכן הרכב כמעט לא התיישר: אחרי פנייה אחת הוא נשאר בזווית 80° גם בנסיעה ישרה, ונשרט בכל פינה
    let hk = headingOf(H.x - st.R.x, H.z - st.R.z);
    const art = angDiff(hk, tv.heading);
    if (Math.abs(art) > JACK_A + 0.1) { hk = tv.heading + Math.sign(art) * (JACK_A + 0.1); st.w *= -0.3; } // לא מעבר לזווית שבה הוא נוגע בגרר
    st.R = { x: H.x - fwd(hk).x * st.cw, z: H.z - fwd(hk).z * st.cw };
    st.w += (-(st.sway || 0) * 34 - st.w * 5) * dt;
    st.sway = clamp((st.sway || 0) + st.w * dt, -0.35, 0.35);
    st.hu = hk + st.sway;
    const u = fwd(st.hu);
    let cx = H.x - u.x * st.cw / 2, cz = H.z - u.z * st.cw / 2;
    let ch = st.end > 0 ? st.hu : st.hu + Math.PI;
    if (blend < 1 && st.from) {
      const k = clamp(blend, 0, 1);
      cx = st.from.x + (cx - st.from.x) * k; cz = st.from.z + (cz - st.from.z) * k;
      ch = st.from.heading + angDiff(ch, st.from.heading) * k;
    }
    V.teleport(st.car, { x: cx, z: cz, heading: ch });
  },

  // "מרגישים" את הנגרר: זווית חדה במהירות, מכות של הרכב הנגרר בתנועה
  feel(M, E, st, tv, dt) {
    st.warnT -= dt; st.jackT -= dt; st.hitT -= dt; st.sayT = (st.sayT || 0) - dt;
    // בסיפור (m04) מרדכי משדר — הודעת אזהרה אחת ב-25 שניות, ולא אחת על השנייה
    const flash = (t, ms) => { if (st.s2) { if (st.sayT > 0) return; st.sayT = 25; } E.flash(t, ms, 'warn'); };
    const sp = Math.abs(tv.speed || 0);
    const a = Math.abs(angDiff(st.hu, tv.heading));
    // תאוצה צידית של הגרר (מהירות × קצב הסיבוב): הנגרר "מושך" החוצה ומתנדנד
    const yaw = st.lastH == null ? 0 : angDiff(tv.heading, st.lastH) / dt;
    st.lastH = tv.heading;
    const lat = Math.abs(sp * yaw);
    if (lat > 3.2 && lat < 40) { st.w -= yaw * Math.min(2.5, lat - 3.2) * 2.5 * dt; }
    if ((a > WARN_A && sp > 5) || lat > 6.2) {
      st.cond -= ((a > WARN_A ? (a - WARN_A) * sp * 0.35 : 0) + (lat > 6.2 && lat < 40 ? (lat - 6.2) * 0.9 : 0)) * dt;
      if (st.warnT <= 0) { st.warnT = 4; flash(st.bed ? 'זהירות, הרכב שעל הגרר מתנדנד!' : 'זהירות — הרכב הנגרר מתנדנד!', 1300); }
      M.dirty = true;
    }
    if (a > JACK_A && sp > 6 && st.jackT <= 0) { // מעל ~22 קמ"ש: פנייה איטית ברחוב צר לא שורטת
      st.jackT = 4; st.cond -= 8;
      flash('הרכב הנגרר נתקע בזווית — שריטה!', 1600);
      E.emit('job:tow-jolt', { angle: Math.round(a * 57), cond: Math.round(st.cond) });
    }
    // התנגשות של הרכב הנגרר ברכב אחר (הנגרר "רוח" אצל vehicles — בודקים כאן)
    if (!st.bed && st.hitT <= 0 && sp > 2) { // על המשטח — מכות של הגרר עצמו (event)
      const c = E.vehicle(st.car);
      const V = E.api('vehicles');
      const hit = c && V.nearest(c.x, c.z, st.cl / 2 + 1.1, (o) => o.id !== st.car && o.id !== st.truck);
      if (hit) {
        st.hitT = 1.2;
        st.cond -= 4 + sp * 0.6;
        flash('הרכב הנגרר נפגע!', 1200);
        M.dirty = true;
      }
    }
    st.cond = Math.max(0, st.cond);
  },

  interact(M, s, st, E) {
    const p = E.pos();
    const tv = p.vid && (!st.realTow || p.vid === st.truck) ? E.vehicle(p.vid) : null;
    if (!tv) return false;
    const V = E.api('vehicles');
    if (st.phase === 'hook' || st.phase === 'drive') {
      const c = V.get(st.car);
      if (!c) return false;
      const h = tow.hookCheck(E, st, tv, c);
      if (!h.ok) {
        if (h.near) E.flash(h.a > HOOK_ANGLE ? 'יישר את הגרר מול הרכב — גב אל חזית' : tv.kmh >= 4 ? 'עצור קודם' : 'התקרב עוד, בגב הגרר', 1600, 'warn');
        return h.near;
      }
      st.phase = 'hooking'; st.hookT = 0;
      st.end = h.sgn; st.hu = h.hu; st.w = 0;
      st.from = { x: c.x, z: c.z, heading: c.heading };
      st.hookPos = { x: tv.x, z: tv.z };
      st.H = null;
      st.realTow = st.bed = !!V.attachTow(p.vid, st.car, { slide: true });
      E.flash(st.bed ? 'הכננת מושכת את הרכב…' : 'מחבר…', 1400);
      E.stepChanged(M);
      return true;
    }
    if (st.phase === 'drop') {
      // גב הגרר לקיר, לגדר או לרכב: הגרר מתקדם לאט והרכב נשאר במקומו. אין מקום גם מלפנים — אומרים, ובלחיצה שנייה מורידים בכל זאת
      const room = st.bed && V.towRoom ? V.towRoom(st.truck) : 0;
      if (room < 0 && !(M.t - st.noRoom < 12)) { st.noRoom = M.t; E.flash('אין מקום להוריד כאן — הזז את הגרר קצת', 2200, 'warn'); return true; }
      st.phase = 'lowering'; st.lowT = 0; st.lowAt = M.t; st.roll = Math.max(0, room);
      if (!s.story) E.flash(st.roll > 1 ? 'הגרר מתקדם, והרכב יורד במקום…' : 'מוריד את הרכב…', 1400);
      if (st.bed) V.towSlide(st.truck, 1, true, st.roll);
      E.stepChanged(M);
      return true;
    }
    return false;
  },
  manual(M, s, st, E, name) { return name === 'hook' || name === 'drop' ? tow.interact(M, s, st, E) : false; },

  event(M, s, st, E, type, e) {
    // מכה בגרר בזמן הגרירה עוברת גם לרכב הנגרר
    if (type !== 'vehicle:collision' || !(st.phase === 'tow' || st.phase === 'drop')) return;
    if (e.vid !== E.pos().vid || e.otherVid === st.car) return;
    const imp = e.impulse || 4;
    if (imp <= 4 || (e.other === 'terrain' && imp < 6)) return;
    st.cond = Math.max(0, st.cond - (imp - 3) * 0.9);
    M.dirty = true;
  },

  target(M, s, st, E) {
    if (st.phase === 'drive' || st.phase === 'hook') {
      const c = st.car ? E.vehicle(st.car) : null;
      return c ? { x: c.x, z: c.z, radius: 14, label: 'הרכב התקוע' } : st.pick && { ...st.pick, radius: 14 };
    }
    if (st.phase === 'hooking' || st.phase === 'lowering') return null; // עומדים במקום
    return st.drop && { ...st.drop, radius: s.radius || 16, label: 'עמדת השירות במוסך' };
  },
  objective(M, s, st, E) {
    const left = st.T - (M.t - (st.t0 ?? M.t));
    // (הזמן שנשאר — בתג של ההנחיה, timeLeft)
    if (st.phase === 'drive') {
      const h = st.hc;
      let o = s.objective;
      if (h && h.near) o += h.a > HOOK_ANGLE ? ' · יישר את הגרר: גב הגרר מול ' + (h.sgn > 0 ? 'חזית' : 'אחורי') + ' הרכב' : ' · עצור על הסימון הצהוב (עוד ' + Math.max(0, h.d - HOOK_DIST).toFixed(1) + ' מ\')';
      return o;
    }
    if (st.phase === 'hook') return 'F — העלה את הרכב על הגרר';
    if (st.phase === 'hooking') return 'מעלה את הרכב על הגרר…';
    const cond = ` · מצב הרכב ${Math.round(st.cond)}%`;
    if (st.phase === 'tow') return (st.bed ? 'הבא את הרכב לעמדת השירות במוסך' : 'גרור את הרכב לעמדת השירות במוסך') + (left > 0 ? '' : ' · באיחור') + cond;
    if (st.phase === 'drop') return 'F — הורד את הרכב' + cond;
    if (st.phase === 'lowering') return 'מוריד את הרכב…';
    return s.objective;
  },
  timeLeft(M, s, st) { return st.T ? Math.max(0, st.T - (M.t - st.t0)) : null; },
  exit(M, s, st, E) {
    st.done = true;
    if (st.realTow && st.truck) { try { E.api('vehicles').detachTow(st.truck); } catch { /* */ } }
    st.realTow = st.bed = false;
    if (st.owner) { st.owner.dispose(); st.owner = null; }
    disposeVisuals(st);
    if (st.fx) removeFx(st.fx);
  },
  // לבדיקות: מצב פנימי
  debug: (st) => ({ phase: st.phase, cond: Math.round(st.cond), lift: Math.round(st.lift * 100) / 100, end: st.end, bed: !!st.bed, hu: st.hu, real: !!st.realTow, T: st.T }),
};
