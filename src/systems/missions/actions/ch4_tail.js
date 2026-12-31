// משימה 17 — "מעקב": המשאית הכחולה יוצאת מהשער, מד חשד שמסביר את עצמו (קרוב מדי · במראה · מוסתר), עצירה בצד באמצע,
// ואז ברגל במרינה: ממחסה למחסה אל גדעון והסירה, מאזינים מאחורי הארגזים, והחתול. סוגי שלבים: tail · dock_sneak · dock_listen.
import * as THREE from 'three';
import { buildPath } from '../routes.js';
import { createDriver } from '../driver.js';
import { pointAlong, polyLength, progressOn, runLengths } from '../roadnet.js';
import { ROLES } from '../story.js';
import { addFx, removeFx, LOOKS } from '../jobs/fx.js';
import { MB, mats, Rigid, segBox, cityBlocks } from './ch4_container.js';
import { REAL, D, clamp, lerp, headingOf, fwdX, fwdZ, wrap, KEY, keyDown, lockPlayer, createCam, createSeq, linesOf, npcPath, showMeter, sfx } from './ch34_kit.js';

const missionId = (E) => { try { const a = E.api('missions').active(); return a ? a.id : null; } catch { return null; } };
const name17 = () => (ROLES.mm_truck || {}).name || 'המשאית';

// ---------- מד החשד ----------
// הכללים (לשנייה). מתחת ל-40 אין שום תוצאה; 70 — אזהרה; 100 — "הבחינו בך"
export const RULES = { near: 26, touch: 13, mirror: 46, mirrorGrace: 4, far: 165, lost: 230, back: 30 };
export function suspicionRate(q) {
  // q: {d, behind, covered, moving, horn, looking, mirrorT} → {r, why}
  if (q.horn && q.d < 90) return { r: 26, why: 'צפרת. הוא הסתכל אחורה' };
  if (q.looking) { // הנהג עומד ליד המשאית ומסתכל סביב
    if (q.covered) return { r: -12, why: q.covered === 'car' ? 'מוסתר מאחורי רכב' : 'מוסתר' };
    if (q.moving) return { r: q.d < 9 ? 10 : -3, why: 'עובר כמו כל נהג' };
    if (q.d < RULES.mirror) return { r: q.d < RULES.near ? 15 : 8, why: 'עצרת לידו, והוא רואה אותך' }; // רחוק קצת — יש 12 שנ' להבין ולזוז
    return { r: -5, why: 'רחוק ממנו' };
  }
  if (q.covered) return { r: -13, why: q.covered === 'car' ? 'מוסתר מאחורי רכב' : 'מוסתר' };
  if (q.d < RULES.touch) return { r: 30, why: 'קרוב מדי!' };
  if (q.d < RULES.near) return { r: 13, why: 'קרוב מדי' };
  if (q.d > RULES.far) return { r: -7, why: 'רחוק מדי, אתה מאבד אותו' };
  if (!q.moving) return { r: -10, why: 'חונה בצד. לא מעניין אותו' };
  if (q.behind && q.d < RULES.mirror) return q.mirrorT > RULES.mirrorGrace ? { r: 6, why: 'הוא רואה אותך במראה' } : { r: 0, why: 'אתה במראה שלו' };
  return { r: -7, why: 'מרחק טוב' };
}
// מחסה: בניין בקו הראייה, או רכב אחר שנוסע ביניכם
function coveredFrom(E, v, p, skip) {
  const a = { x: v.x, y: (v.y || 0) + 2.1, z: v.z }, b = { x: p.x, y: (p.y || 0) + 1.3, z: p.z };
  if (cityBlocks(E, a, b)) return 'wall';
  const V = E.api('vehicles'), d = D(v, p), n = Math.min(9, Math.floor((d - 12) / 6));
  for (let i = 0; i < n; i++) {
    const k = (8 + i * 6) / d, id = V.nearest && V.nearest(lerp(v.x, p.x, k), lerp(v.z, p.z, k), 2.6, (q) => q.id !== skip[0] && q.id !== skip[1]);
    if (id) return 'car';
  }
  return false;
}
// הקו של הנתיב הימני (המסלול של הרשת הוא אמצע הכביש)
function rightLane(path, E) {
  const L = polyLength(path), n = Math.max(2, Math.round(L / 9)), net = E.env().net, out = [], off = [];
  const lens = runLengths(path); let i = 1;
  for (let k = 0; k <= n; k++) {
    const s = (L * k) / n; while (i < lens.length - 1 && lens[i] < s) i++;
    const a = path[i - 1], b = path[i], seg = lens[i] - lens[i - 1] || 1, t = clamp((s - lens[i - 1]) / seg), x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t);
    const q = net.nearest(x, z, { maxDist: 14 }), w = q ? (net.classes[q.cls] || {}).width || 11 : 11;
    out.push([x, z, headingOf(b[0] - a[0], b[1] - a[1])]); off.push(Math.min(5.5, w / 4));
  }
  return out.map(([x, z], k) => {
    let o = 0, m = 0, sx = 0, sz = 0;
    for (let j = Math.max(0, k - 2); j <= Math.min(n, k + 2); j++) { o += off[j]; m++; sx += Math.sin(out[j][2]); sz += Math.cos(out[j][2]); }
    const hh = Math.atan2(sx, sz); o /= m;
    return [x + Math.cos(hh) * o, z + Math.sin(hh) * o];
  });
}
// הסמל על המשאית: שני הצדדים והדלת האחורית (מדבקה צמודה לרכב)
function brandTruck(E, st) {
  const V = E.api('vehicles'), o = V.object3d && V.object3d(st.vid);
  if (!o || (st.brand && st.brand.parent === o)) return;
  if (!st.brand) {
    const b = new MB(), sp = (V.spec && V.spec('truck')) || {}, w = (sp.w || 2.5) / 2 + 0.03, L = sp.len || 8;
    for (const s of [-1, 1]) b.tile(5.5, 2.06, 'truckSide', s * w, 2.3, L / 2 - 2.95, { ry: (s * Math.PI) / 2 });
    b.tile(2.3, 2.06, 'truckBack', 0, 2.3, L / 2 + 0.03);
    st.brand = new THREE.Mesh(b.geo(), mats().day);
  }
  o.add(st.brand);
}

let SIG = null, SPOTTED = 0; // אחרי שני כישלונות של "הבחינו בך" המד סלחני יותר
function signals(E) {
  if (!SIG) { const w = E.api('world').data(); SIG = ((w && w.roads && w.roads.nodes) || []).filter((n) => n.signal || n.signals || n.kind === 'signal' || n.type === 'signal'); }
  return SIG;
}
function nearSignal(E, v) {
  const x = v.x + fwdX(v.heading) * 16, z = v.z + fwdZ(v.heading) * 16;
  return signals(E).some((n) => (n.x - x) ** 2 + (n.z - z) ** 2 < 144);
}
// סמן קטן מעל המשאית, במקום עמוד האור הגדול של היעד (הוא הסתיר אותה). העמוד חוזר ביציאה מהשלב
function truckMark(E, st, on) {
  const sc = E.api('render').scene && E.api('render').scene(), root = sc && sc.getObjectByName('missions-markers');
  const g = root && root.children.find((o) => o.userData && o.userData.beam);
  if (st.phase === 'park') on = false;
  if (g) for (const k of ['beam', 'core', 'ring', 'pool']) g.userData[k].visible = !on;
  if (g) g.userData.icon.scale.setScalar(on ? 0.001 : 1);
  if (!on) { if (st.mk) { st.mk.removeFromParent(); st.mk.geometry.dispose(); st.mk.material.dispose(); st.mk = null; } return; }
  if (!st.mk) { const q = new THREE.ConeGeometry(0.42, 0.75, 4); q.rotateX(Math.PI); st.mk = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false, depthTest: false, transparent: true, opacity: 0.95 })); st.mk.renderOrder = 8; }
  const o = E.api('vehicles').object3d(st.vid); if (o && st.mk.parent !== o) o.add(st.mk);
  const p = E.pos(), v = E.vehicle(st.vid), d = v ? D(p, v) : 0;
  st.mk.position.set(0, 4.6 + Math.sin(E.time() * 3) * 0.12 + d * 0.022, 0); st.mk.rotation.y = E.time() * 1.5; st.mk.scale.setScalar(clamp(d / 26, 1, 6));
  st.mk.visible = st.phase !== 'park';
}
// חוסמים לו את הנתיב: לאן לזוז (הצד שאליו הרכב של השחקן כבר נוטה), במילים שלו — קדימה / אחורה / ימינה / שמאלה, ונקודה פנויה על הכביש
function freeSpot(v, o) {
  const rx = Math.cos(v.heading), rz = Math.sin(v.heading), lat = (o.x - v.x) * rx + (o.z - v.z) * rz, k = lat > 0.8 ? 1 : -1; // באמצע הנתיב — שמאלה מהמשאית, אל הנתיב השני
  const m = 4.6 - k * lat, x = o.x + rx * k * m, z = o.z + rz * k * m, a = wrap(headingOf(x - o.x, z - o.z) - o.heading);
  return { x, z, lat, dir: Math.abs(a) < 0.8 ? 'קדימה' : Math.abs(a) > 2.35 ? 'אחורה' : a > 0 ? 'ימינה' : 'שמאלה' };
}
function freeMark(E, st, q) {
  if (!q) { if (st.fm) { st.fm.removeFromParent(); st.fm.geometry.dispose(); st.fm.material.dispose(); st.fm = null; } return; }
  if (!st.fm) { const g = new THREE.RingGeometry(1.5, 1.9, 28); g.rotateX(-Math.PI / 2); st.fm = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false })); st.fm.renderOrder = 7; E.api('render').add(st.fm); }
  st.fm.position.set(q.x, REAL.groundY(E, q.x, q.z) + 0.07, q.z); st.fm.scale.setScalar(1 + Math.sin(E.time() * 4) * 0.06);
}
const BYPASS = 25; // שנ' — מי שלא זז: המשאית עוקפת אותו
// ארגז ריק נופל מהמשאית: מקפץ, מתהפך, ונשאר בצד הדרך עד שמתרחקים
function dropCrate(E, v) {
  const rd = E.api('render'); if (!rd.add) return;
  const geo = new THREE.BoxGeometry(0.95, 0.7, 0.8), mat = new THREE.MeshStandardMaterial({ color: '#b5834a', roughness: 0.9 }), m = new THREE.Mesh(geo, mat); m.castShadow = true;
  const h = v.heading, len = 4.4; let x = v.x - fwdX(h) * len, z = v.z - fwdZ(h) * len, y = REAL.groundY(E, x, z) + 1.7, vy = 1.2, t = 0; const s0 = v.speed * 0.55; let vx = fwdX(h) * s0 - fwdZ(h) * 1.7, vz = fwdZ(h) * s0 + fwdX(h) * 1.7, w = 5.5;
  m.position.set(x, y, z); m.rotation.y = -h; rd.add(m); sfx(E, 'clank', 0.6);
  const fx = addFx({ frame: (dt) => {
    t += dt;
    if (w > 0) {
      vy -= 9.8 * dt; x += vx * dt; z += vz * dt; y += vy * dt; m.rotation.x += w * dt; const g = REAL.groundY(E, x, z) + 0.35;
      if (y < g) { y = g; if (Math.abs(vy) > 1) sfx(E, 'crash', 0.18); vy = Math.abs(vy) * 0.38; vx *= 0.6; vz *= 0.6; w *= 0.55; if (vy < 0.7) { w = 0; m.rotation.x = Math.round(m.rotation.x / Math.PI) * Math.PI; } }
      m.position.set(x, y, z);
    }
    if (t > 12 && Math.hypot(E.pos().x - x, E.pos().z - z) > 170 || t > 150) { m.removeFromParent(); geo.dispose(); mat.dispose(); removeFx(fx); }
  } });
}
const tail = {
  enter(M, s, st, E) {
    st.req = { vehicle: true }; if (!s.failSayGate) s.failSayGate = s.failSay; s.failSay = s.failSayGate;
    const b = buildPath((s.target || {}).route || [], E.env());
    st.path = rightLane(b && b.path.length > 1 ? b.path : E.fleePath(E.place(E.pos(), 'road'), false), E);
    st.total = polyLength(st.path); st.stopAt = (s.stopAt ?? 0.52) * st.total; st.cutAt = (s.cutAt ?? 0.33) * st.total; st.lens = runLengths(st.path); st.red = 0;
    // חוזרים באמצע (טעינה, "נסה שוב" רחוק מהשער): המשאית מחכה על המסלול, קצת לפני השחקן
    const p = E.pos(), pr = progressOn(st.path, runLengths(st.path), p.x, p.z, 1, st.path.length), q = pointAlong(st.path, pr.s);
    tail.setup(M, st, E, D(p, q) < 60 && pr.s > 260 ? pr.s + 60 : 0);
    st.fx = addFx({ frame: () => { truckMark(E, st, true); freeMark(E, st, st.mine && !st.away && !st.by ? st.free : null); } });
    st.away = pr.s > 260; st.k = 0; st.chk = 0; st.far = 0; st.mirrorT = 0; st.why = ''; st.rate = 0;
  },
  // השורה של הכישלון לפי המקום שממנו חוזרים: מהשער — השורה המוקלטת ("חזרה לנמל"); מנקודה על המסלול — הודעה קצרה
  fail(s, st, why) {
    const mid = st.ck || st.s0 > 0;
    s.failSay = !mid ? s.failSayGate : why === 'spotted' ? s.failSayRoute : s.onTooFar; s.failSayReason = mid ? why : 'spotted';
    return { fail: why };
  },
  // המשאית עומדת בנקודה s0 על המסלול ומחכה שהשחקן יתקרב
  setup(M, st, E, s0) {
    s0 = clamp(s0, 0, st.total - 120); st.s0 = s0; st.phase = 'wait'; st.stopped = s0 > st.stopAt ? 'done' : null; st.mid = s0 > st.total * 0.24;
    const a = pointAlong(st.path, s0), pose = { x: a.x, z: a.z, heading: a.heading };
    st.drv = createDriver(st.path, { speed: 12, startS: s0 });
    if (E.vehicle(st.vid)) E.api('vehicles').teleport(st.vid, pose); else tail.truck(M, st, E, pose);
  },
  save: (st) => (st.drv ? { s: Math.round(st.drv.progress()), k: Math.round(Math.min(40, st.k || 0)) } : null),
  restore(M, s, st, E, d) { if (d && Number.isFinite(d.s)) { tail.setup(M, st, E, d.s); st.k = d.k || 0; st.away = d.s > 200; } },
  truck(M, st, E, pose) { st.vid = E.spawnNpc(M, 'mm_truck', pose, { driver: 'ai', ai: { behavior: 'cruise', route: st.path } }); const V = E.api('vehicles'); if (V.setColor) V.setColor(st.vid, (ROLES.mm_truck || {}).color); brandTruck(E, st); },
  tick(M, s, st, E, dt) {
    const V = E.api('vehicles'), p = E.pos(), v = E.vehicle(st.vid);
    if (!v) { tail.truck(M, st, E, st.drv.poseAt(st.drv.progress())); return null; }
    brandTruck(E, st);
    const pv = p.vid && E.vehicle(p.vid); if (pv && (Number(pv.damage) || 0) >= 0.999) return { fail: 'wrecked' };
    const d = D(p, v);
    if (st.phase === 'wait') {
      V.setControls(st.vid, { brake: 1, handbrake: 1 });
      if (d < 85) { st.phase = 'tail'; st.goT = 0; sfx(E, 'airBrake', 0.6); E.stepChanged(M); }
      return null;
    }
    if (st.phase === 'park') { V.setControls(st.vid, { brake: 1, handbrake: 1 }); return D(p, PARK) < 34 && (!p.vid || p.kmh < 7) ? 'done' : null; }
    st.goT += dt; tail.sayLater(M, st, E, dt, p);
    // ----- הנהיגה
    if (st.phase === 'stop') { tail.stopTick(M, s, st, E, dt, v); if (st.cut) tail.cutTick(M, st, E, dt); }
    else {
      const prog = st.drv.progress();
      if ((st.fc = (st.fc || 0) - dt) <= 0) {
        // רכב לפניה: מאטה ולא נכנסת בו; תקועה יותר מדי — ממשיכה
        st.fc = 0.25; const q = pointAlong(st.path, Math.min(st.total, prog + 6)), nr = E.env().net.nearest(q.x, q.z, { maxDist: 14 }); st.base = nr && nr.cls === 'highway' ? 15.5 : 12;
        const h = v.heading, f = V.nearest && V.nearest(v.x + fwdX(h) * 11, v.z + fwdZ(h) * 11, 3.6, (o) => o.id !== st.vid), o = f && V.get(f);
        const mine = !!(o && (o.id === p.vid || (!p.vid && o.driver === 'none'))), fr = mine ? freeSpot(v, o) : null; // גם רכב שהשחקן השאיר בנתיב וירד ממנו
        if (fr && !st.by) { if (!st.free || st.free.dir !== fr.dir || !st.mine) E.stepChanged(M); st.free = fr; } else if (!mine && st.mine) E.stepChanged(M);
        st.mine = mine; st.mineT = mine ? (st.mineT || 0) + 0.25 : 0;
        if (st.mineT >= BYPASS && !st.by && !st.away) { tail.bypass(st, v, st.free); E.stepChanged(M); }
        st.lead = o ? Math.max(0, (o.speed || 0) * Math.cos(wrap(o.heading - h)) - 0.5) : null;
      }
      if (st.by) { // עוקפת, ואז חוזרת לקו
        V.setControls(st.vid, st.by.drv.control(v, dt, 5).controls);
        if (st.by.drv.state.done || (st.by.t += dt) > 20) { st.drv = createDriver(st.path, { speed: 12, startS: st.by.s1 }); st.by = null; st.mineT = 0; st.blk = 0; st.lead = null; }
      } else {
      // השחקן נשאר מאחור: המשאית מאטה, ואז נעצרת (ברמזור הקרוב, אם יש) עד שהוא מתקרב. אף פעם לא "בורחת"
      if (d > 150 && !st.hold && (d > 195 || nearSignal(E, v))) st.hold = true; else if (st.hold && d < 125) st.hold = false;
      tail.cutTick(M, st, E, dt);
      const redWas = st.redNow, red = !st.hold && st.goT > 8 && tail.redLight(st, E, dt, v); if (!!redWas !== !!st.redNow) E.stepChanged(M);
      let want = st.hold || red ? 0 : st.goT < 5 ? 6 : (st.base || 12) * (d > 140 ? 0.4 : d > 105 ? 0.7 : 1);
      if (st.lead != null) { st.blk = (st.blk || 0) + dt; if (st.blk < (st.mine ? 14 : 6)) want = Math.min(want, st.lead); else if (st.blk > 9) st.blk = 0; } else st.blk = 0;
      // הנהג בודק אם עוקבים: בלימה פתאומית בלי סיבה
      if (!st.trick && st.stopped === 'done' && prog > st.total * 0.67 && !st.hold && !red) { st.trick = 5.5; st.trickOn = true; sfx(E, 'brake', 0.5); E.stepChanged(M); }
      if (st.trickOn) { want = Math.min(want, 3.6); if ((st.trick -= dt) <= 0) { st.trickOn = false; st.trick = 1; E.stepChanged(M); } }
      const out = st.drv.control(v, dt, want); V.setControls(st.vid, out.controls);
      if (out.teleport && (d > 25 || out.jam > 1) && st.lead == null) V.teleport(st.vid, out.teleport);
      if (!st.stopped && !red && prog > st.stopAt && (!E.busy(M) || prog > st.stopAt + 60)) tail.stopStart(M, s, st, E, v);
      }
    }
    if (st.phase === 'tail' && !st.crate && s.onDrop && (st.tt = (st.tt || 0) + dt) > 36 && v.speed > 7 && d > 24 && d < 95 && !E.busy(M)) { st.crate = true; dropCrate(E, v); tail.later(st, s.onDrop, 1.4); }
    if (!st.mid && st.drv.progress() > st.total * 0.24) { st.mid = true; if (s.onMid) E.say(M, s.onMid); }
    // ----- החשד (חישוב כבד כל 0.2 שנ', והמד זז חלק)
    if ((st.chk -= dt) <= 0) {
      st.chk = 0.2;
      const back = wrap(headingOf(p.x - v.x, p.z - v.z) - v.heading), behind = Math.abs(back) > Math.PI - 0.5;
      const from = st.phase === 'stop' && st.out ? { x: st.out.x, y: v.y, z: st.out.z } : v, covered = d > 9 && d < 130 && coveredFrom(E, from, p, [st.vid, p.vid]);
      const moving = Math.abs(p.kmh) > 6; if (behind && !covered && moving && d < RULES.mirror) st.mirrorT += 0.2; else st.mirrorT = Math.max(0, st.mirrorT - 0.5);
      const q = suspicionRate({ d, behind, covered, moving, horn: keyDown(E, 'horn'), looking: st.phase === 'stop' && !!st.out, mirrorT: st.mirrorT });
      // ביציאה מהשער הוא עובר ליד השחקן: זה לא חשוד. ומי שחוסם לו את הנתיב — מתבקש לזוז
      if (!st.away) { if (d > 34 && (behind || st.goT > 25)) st.away = true; q.r = Math.min(q.r, 0); q.why = st.mine ? 'אתה חוסם לו את הנתיב. זוז הצידה' : 'תן לו לעבור, ואז סע אחריו'; }
      st.rate = q.r; st.why = q.why; st.covered = covered;
    }
    st.k = clamp(st.k + (st.bump || 0) + st.rate * (st.rate > 0 && SPOTTED >= 2 ? 0.55 : 1) * dt, 0, 100); st.bump = 0; st.kMax = Math.max(st.kMax || 0, st.k);
    showMeter('m17', { k: st.k / 100, label: 'חשד', hint: st.why, color: st.k > 70 ? '#e5533d' : st.k > 40 ? '#f2b33a' : '#4cd17b' });
    if (st.k > 70 && !st.warned) { st.warned = true; tail.later(st, s.onTooClose, 1.5); } else if (st.k < 35) st.warned = false;
    if (st.k >= 100) { SPOTTED++; return tail.fail(s, st, 'spotted'); }
    if (d > RULES.far) { if (!st.saidFar) { st.saidFar = true; tail.later(st, s.onTooFar, 4); } }
    else if (d < 120) st.saidFar = false;
    // איבוד: רק אחרי 30 שנ' רצופות מחוץ לטווח (והיא עומדת ומחכה). הסמן מראה איפה נראתה לאחרונה
    // עומדים בפקק (רכב צמוד מלפנים): הזמן לא נספר — גם המשאית מחכה
    const jam = d > RULES.lost && Math.abs(p.kmh) < 6 && V.nearest && !!V.nearest(p.x + fwdX(p.heading) * 6, p.z + fwdZ(p.heading) * 6, 4.5, (o) => o.id !== p.vid);
    if (jam) { /* מחכים */ } else if (d > RULES.lost) { if ((st.far += dt) > RULES.back) return tail.fail(s, st, 'lost'); } else st.far = 0;
    if (d <= RULES.far || !st.seen || D(p, st.seen) < 45) st.seen = { x: v.x, z: v.z };
    // נקודת ביניים על המסלול: כישלון מחזיר לכאן, לא לשער
    if (st.phase === 'tail' && st.k < 45 && d < 130 && st.drv.progress() > (st.ck || 200) + 220) { st.ck = st.drv.progress(); const q = pointAlong(st.path, st.ck - 55); if (M.ckpt) M.ckpt.pose = { x: q.x, z: q.z, heading: q.heading }; }
    // הגיעה: חונה ליד המרינה. השחקן חונה מאחור, ומשם ברגל
    if (st.drv.state.done && st.phase === 'tail') { st.phase = 'park'; st.req = null; E.setFlag('road_m17', SPOTTED || (st.kMax || 0) > 60 ? 'seen' : 'clean'); /* יעקב מספר על זה ב-m19 (road.json) */ SPOTTED = 0; showMeter('m17', null); sfx(E, 'airBrake', 0.6); E.stepChanged(M); }
    return null;
  },
  // מסלול קצר מסביב לרכב שחוסם: בצד הרחוק ממנו, בתוך הכביש, וחזרה לקו
  bypass(st, v, q) {
    const s0 = st.drv.progress(), lat = q ? q.lat : 0, o = lat - 4.4 >= -7.5 ? lat - 4.4 : lat + 4, pts = [[v.x, v.z]], s1 = Math.min(st.total - 10, s0 + 46);
    for (const [ds, k] of [[5, 0.8], [10, 1], [26, 1], [36, 0.4], [46, 0], [58, 0]]) { const a = pointAlong(st.path, Math.min(st.total - 1, s0 + ds)); pts.push([a.x + Math.cos(a.heading) * o * k, a.z + Math.sin(a.heading) * o * k]); }
    st.by = { drv: createDriver(pts, { speed: 5 }), s1, t: 0 };
  },
  // ----- משאית עבודות יוצאת מהשול ונכנסת ביניכם: מחסה אמיתי ל-15 שנ', ואז היא מאטה — עוקפים או מאבדים אותו
  cutTick(M, st, E, dt) {
    const V = E.api('vehicles'), prog = st.drv.progress(); let c = st.cut;
    if (!c) {
      if (st.cutAt == null || prog < st.cutAt - 160 || st.phase !== 'tail') return;
      if (prog > st.cutAt - 60) { st.cutAt = null; return; } // התחילו אחרי המקום — מוותרים
      const q = pointAlong(st.path, st.cutAt), vid = E.spawnNpc(M, 'works_truck', { x: q.x + Math.cos(q.heading) * 3.6, z: q.z + Math.sin(q.heading) * 3.6, heading: q.heading }, { driver: 'ai', ai: { behavior: 'cruise' } });
      if (!vid) { st.cutAt = null; return; }
      st.cut = c = { vid, st: 'park', t: 0 }; return;
    }
    const v = E.vehicle(c.vid); if (!v || c.st === 'end') { if (v) V.setControls(c.vid, { brake: 1, handbrake: 1 }); return; }
    if (c.st === 'park') {
      V.setControls(c.vid, { brake: 1, handbrake: 1 });
      if (prog < st.cutAt + 18) return;
      const p = E.pos(), ps = progressOn(st.path, st.lens, p.x, p.z, 1, st.path.length).s;
      if (ps > st.cutAt - 6 || ps < st.cutAt - 140) { c.st = 'end'; return; } // השחקן לא מאחוריה
      c.st = 'drive'; c.drv = createDriver(st.path, { speed: 13, startS: st.cutAt }); E.stepChanged(M); return;
    }
    c.t += dt; const was = c.st; c.st = c.t < 15 ? 'drive' : c.t < 22 ? 'slow' : 'aside'; if (was !== c.st) E.stepChanged(M);
    if (c.st === 'aside' && !c.side) { const s0 = c.drv.progress(), pts = [[v.x, v.z]]; for (const [ds, o] of [[14, 1.6], [28, 3.4], [44, 3.6]]) { const q = pointAlong(st.path, Math.min(st.total - 1, s0 + ds)); pts.push([q.x + Math.cos(q.heading) * o, q.z + Math.sin(q.heading) * o]); } c.side = createDriver(pts, { speed: 8 }); }
    if (c.side) { V.setControls(c.vid, c.side.control(v, dt, 8).controls); if (c.side.state.done || c.t > 34) c.st = 'end'; return; }
    const gap = prog - c.drv.progress(); V.setControls(c.vid, c.drv.control(v, dt, c.st === 'slow' ? 5 : clamp(12 + (gap - 22) * 0.35, 4, 17)).controls);
  },
  // ----- רמזור אדום אמיתי (traffic.signal): המשאית עוצרת כמו כולם, והמרווח משתנה פתאום. עד שלוש פעמים, עד 10 שנ'
  redLight(st, E, dt, v) {
    if (st.red > 0) {
      st.red -= dt; let g = false; try { g = E.api('traffic').signal(st.redN.id, v.heading + Math.PI) === 'green'; } catch { g = true; }
      if ((g && st.red < 8) || st.red <= 0) { st.red = 0; st.redCd = 14; st.redNow = false; return false; }
      return true;
    }
    if ((st.redCd = (st.redCd || 0) - dt) > 0 || (st.reds || 0) >= 3 || (st.rc = (st.rc || 0) - dt) > 0) return false;
    st.rc = 0.25; const x = v.x + fwdX(v.heading) * 17, z = v.z + fwdZ(v.heading) * 17, n = signals(E).find((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 81);
    if (!n) return false;
    let s = 'green'; try { s = E.api('traffic').signal(n.id, v.heading + Math.PI); } catch { /* */ }
    if (s === 'green') { st.redCd = 4; return false; }
    st.red = 10; st.redN = n; st.reds = (st.reds || 0) + 1; st.redNow = true; return true;
  },
  // הודעה בזמן נהיגה: רק כשהכביש ישר או בעצירה (לא בזמן סיבוב), ולא מאוחר מ-max שניות
  later(st, g, max) { if (g) (st.msgs = st.msgs || []).push({ g, max }); },
  sayLater(M, st, E, dt, p) {
    const dh = st.ph0 == null ? 0 : Math.abs(wrap(p.heading - st.ph0)) / Math.max(dt, 1e-3); st.ph0 = p.heading; st.turn = lerp(st.turn || 0, dh, Math.min(1, dt * 4));
    const m = st.msgs && st.msgs[0]; if (!m) return; m.max -= dt;
    if ((st.turn < 0.06 || Math.abs(p.kmh) < 8 || m.max <= 0)) { st.msgs.shift(); E.say(M, m.g); }
  },
  // ----- "עוצר בצד ובודק"
  stopStart(M, s, st, E, v) {
    st.stopped = 'on'; st.phase = 'stop'; st.sp = 'pull'; st.stT = 0;
    const s0 = st.drv.progress(), pts = [[v.x, v.z]];
    for (const [ds, o] of [[14, 0.8], [26, 2.2], [36, 2.6], [46, 2.6]]) { const q = pointAlong(st.path, Math.min(st.total - 1, s0 + ds)); pts.push([q.x + Math.cos(q.heading) * o, q.z + Math.sin(q.heading) * o]); }
    st.side = createDriver(pts, { speed: 7 });
    tail.later(st, s.onStop, 2.5);
    E.stepChanged(M);
  },
  stopTick(M, s, st, E, dt, v) {
    const V = E.api('vehicles'), N = REAL.npcOf(E); st.stT += dt;
    if (st.sp === 'pull') {
      const o = st.side.control(v, dt, 7); V.setControls(st.vid, o.controls);
      if ((st.side.state.done && Math.abs(v.speed) < 0.4) || st.stT > 11) {
        st.sp = 'look'; st.stT = 0; sfx(E, 'airBrake', 0.7);
        st.door = pointAt(v, 2.4, -2.0); st.out = { ...st.door };
        if (N) { N.spawn('m17_driver', { x: st.door.x, z: st.door.z, heading: v.heading - Math.PI / 2, look: LOOKS.worker }); st.walk = npcPath(E, 'm17_driver', [pointAt(v, -5.6, -2.1), pointAt(v, -6.2, 0.6)], { speed: 1.5, face: v.heading + Math.PI }); }
        if (V.setDoor) V.setDoor(st.vid, 'left', 1); sfx(E, 'doorOpen', 0.6);
      }
      return;
    }
    V.setControls(st.vid, { brake: 1, handbrake: 1 });
    const g = N && N.get('m17_driver'); if (g) st.out = { x: g.x, z: g.z };
    if (st.sp === 'look') {
      // מסתכל לאחור, לצדדים, ובשעון
      if (g && st.stT > 5.5) { const a = v.heading + Math.PI + Math.sin(st.stT * 0.9) * 0.9; N.lookAt('m17_driver', g.x + fwdX(a) * 20, (v.y || 0) + 1.5, g.z + fwdZ(a) * 20); }
      if (g && st.stT > 10.5 && !st.wt) { st.wt = 1; N.gesture('m17_driver', 'watch', 1.5); }
      if (st.stT > 13) { st.sp = 'back'; st.stT = 0; if (N) { N.lookAt('m17_driver', null); st.walk = npcPath(E, 'm17_driver', [pointAt(v, -5.6, -2.1), st.door], { speed: 1.8 }); } }
    } else if (st.sp === 'back' && ((st.walk && st.walk.done()) || st.stT > 9)) {
      if (N) N.despawn('m17_driver'); if (V.setDoor) V.setDoor(st.vid, 'left', 0); sfx(E, 'doorClose', 0.7);
      st.out = null; st.stopped = 'done'; st.phase = 'tail'; st.goT = 1; st.mirrorT = 0; tail.later(st, s.onGo, 6); E.stepChanged(M);
    }
  },
  event(M, s, st, E, type, e) {
    if (type !== 'vehicle:collision' || st.phase === 'wait') return;
    const me = E.pos().vid, v = E.vehicle(st.vid); if (!me || !v || (e.vid !== me && e.otherVid !== me)) return;
    if (e.vid === st.vid || e.otherVid === st.vid) { if ((e.impulse || 4) > 2) st.bump = st.away ? 60 : 12; } else if ((e.impulse || 0) > 5 && e.other !== 'terrain' && D(E.pos(), v) < 60 && !(st.bT > M.t)) { st.bump = 16; st.bT = M.t + 1.5; }
  },
  target(M, s, st, E) { if (st.phase === 'park') return { ...PARK, radius: 14, label: 'חניה מאחורי המשאית' }; const v = E.vehicle(st.vid); if (v && st.phase !== 'wait' && st.seen && D(E.pos(), v) > RULES.far) return { ...st.seen, radius: 20, label: 'כאן נראתה לאחרונה' }; return v ? { x: v.x, z: v.z, radius: st.phase === 'wait' ? 25 : 10, label: name17() } : null; },
  // המשאית כבר חנתה: "שמור 50–120 מטר" סותר את "עצור מאחוריה"
  help: (M, s, st) => (st.phase === 'park' ? 'סע אל הסימון שמאחורי המשאית ועצור. עכשיו מותר להתקרב' : ''),
  objective(M, s, st, E) {
    const v = E.vehicle(st.vid), d = v ? Math.round(D(E.pos(), v)) : 0;
    if (st.phase === 'wait') return 'סע אל המשאית הכחולה, ליד השער';
    if (st.phase === 'stop') return st.covered ? 'חכה כאן עד שהוא ממשיך' : 'הוא עוצר. עבור אותו או הסתתר';
    if (st.phase === 'park') return 'המשאית חנתה. עצור מאחוריה';
    if (!st.away) return st.by ? 'המשאית עוקפת אותך. חכה, וסע אחריה' : st.mine ? `זוז ${st.free ? st.free.dir : 'הצידה'}, אתה חוסם את המשאית` : 'תן למשאית לעבור, וסע אחריה';
    if (d > RULES.lost) return `חזור לטווח: ${Math.max(0, Math.ceil(RULES.back - st.far))} שנ'`;
    if (d > RULES.far) return `התקרב, המשאית מחכה ברחוב · ${d} מ'`;
    if (st.cut && st.cut.st === 'drive') return 'משאית נכנסה ביניכם. היא מסתירה אותך';
    if (st.cut && st.cut.st === 'slow') return 'היא מאטה. עקוף אותה, אל תאבד אותו';
    if (st.redNow) return 'הוא עצר ברמזור. שמור מרחק';
    if (st.trickOn) return 'הוא מאט פתאום. תאט גם אתה';
    return `${s.objective} · ${d} מ'`;
  },
  exit(M, s, st, E) {
    if (st.fx) { removeFx(st.fx); st.fx = null; } truckMark(E, st, false); freeMark(E, st, null);
    showMeter('m17', null); const N = REAL.npcOf(E); if (N) N.despawn('m17_driver');
    if (st.cut) { const v = E.vehicle(st.cut.vid); if (v && D(E.pos(), v) > 60) E.api('vehicles').despawn(st.cut.vid); }
    const b = st.brand; st.brand = null; if (!b) return;
    b.removeFromParent();
    // המשאית נשארת חונה במרינה עם הסמל; הסט של המרינה מנקה אותו
    const o = st.drv.state.done && E.vehicle(st.vid) && E.api('vehicles').object3d(st.vid);
    if (o) { o.add(b); setOf17(E).brand = b; } else b.geometry.dispose();
  },
};
const pointAt = (v, f, r) => ({ x: v.x + fwdX(v.heading) * f + Math.cos(v.heading) * r, z: v.z + fwdZ(v.heading) * f + Math.sin(v.heading) * r });

// ---------- המרינה: ארגזים, סירות על עגלות, בלוני צלילה, הסירה השחורה, גדעון ושני הגברים ----------
const G0 = { x: 941.4, z: 1168.4 }, G1 = { x: 942.4, z: 1174.8 };
const PARK = { x: 981, z: 1216 };
const ENTRY = { x: 973, z: 1194 };
const COVERS = [
  { x: 954.2, z: 1192.2, box: [948.9, 955.9, 1188.3, 1190.7], label: 'הסירה על העגלה' },
  { x: 948.4, z: 1187.0, box: [945.9, 949.2, 1183.4, 1185.6], label: 'ערמת הארגזים' },
  { x: 951.0, z: 1180.7, box: [947.4, 952.4, 1177.6, 1179.4], label: 'הארגזים הגדולים' },
];
const SHED = [952.8, 959.6, 1167.4, 1176.6];
const TANKS = { x: 944.6, z: 1163.4 }, BOAT = { x: 932.6, z: 1165, heading: 0 }, EDGE = { x: 936.9, z: 1165 };
let SET = null;
function crate(b, w, h, l, x, y, z, c, ry = 0) {
  const s = Math.sin(ry), co = Math.cos(ry), at = (dx, dz) => [x + dx * co + dz * s, z - dx * s + dz * co];
  b.box(w, h, l, x, y + h / 2, z, c, { ry, lo: 0.6 });
  const d = '#5b4026';
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const [px, pz] = at(sx * (w / 2 - 0.04), sz * (l / 2 - 0.04)); b.box(0.12, h + 0.02, 0.12, px, y + h / 2, pz, d, { ry, lo: 0.7 }); }
  for (const yy of [0.07, h - 0.07]) { for (const sz of [-1, 1]) { const [px, pz] = at(0, sz * (l / 2)); b.box(w, 0.12, 0.05, px, y + yy, pz, d, { ry }); } for (const sx of [-1, 1]) { const [px, pz] = at(sx * (w / 2), 0); b.box(0.05, 0.12, l, px, y + yy, pz, d, { ry }); } }
}
function boatHull(b, x, y, z, len, w, c1, c2) {
  // גוף סירה לאורך x: חתכים, בלי קופסאות
  const S = 7, sec = (t) => { const r = t > 0.9 ? 0.1 : Math.sin(Math.PI * Math.min(1, 0.32 + t * 0.7)) ** 0.7; return { x: x - len / 2 + len * t, r: (w / 2) * r, key: y + 0.1 + 0.42 * t * t, top: y + 0.85 + 0.28 * t * t }; };
  for (let i = 0; i < S; i++) {
    const a = sec(i / S), c = sec((i + 1) / S);
    for (const s of [-1, 1]) {
      const q = [[a.x, a.key, z], [c.x, c.key, z], [c.x, (c.key + c.top) / 2, z + s * c.r * 0.85], [a.x, (a.key + a.top) / 2, z + s * a.r * 0.85]], u = [[a.x, (a.key + a.top) / 2, z + s * a.r * 0.85], [c.x, (c.key + c.top) / 2, z + s * c.r * 0.85], [c.x, c.top, z + s * c.r], [a.x, a.top, z + s * a.r]];
      b.quad(s > 0 ? q : q.slice().reverse(), [c1]); b.quad(s > 0 ? u : u.slice().reverse(), [c2]);
    }
    b.quad([[a.x, a.top - 0.06, z + a.r], [c.x, c.top - 0.06, z + c.r], [c.x, c.top - 0.06, z - c.r], [a.x, a.top - 0.06, z - a.r]], ['#d9c9a4']);
  }
  const a = sec(0); b.quad([[a.x, a.key, z], [a.x, (a.key + a.top) / 2, z + a.r * 0.85], [a.x, a.top, z + a.r], [a.x, a.top, z]], [c2]); b.quad([[a.x, a.key, z], [a.x, a.top, z], [a.x, a.top, z - a.r], [a.x, (a.key + a.top) / 2, z - a.r * 0.85]], [c2]);
  b.box(0.5, 0.75, 0.4, a.x - 0.1, a.top + 0.05, z, '#2a2e33'); b.box(0.7, 0.5, w * 0.6, x - 0.2, y + 1.25, z, '#e9ecee'); b.box(0.06, 0.4, w * 0.56, x + 0.2, y + 1.6, z, '#4f7f98', { rz: -0.4 });
}
function setGeo() {
  const b = new MB(), y = 0;
  // 0: סירה על עגלה
  boatHull(b, 952.4, 0.55, 1189.5, 6.6, 2.2, '#c9d2d8', '#1f6f9c');
  b.box(6, 0.12, 0.12, 952.2, 0.5, 1189.0, '#7c8288'); b.box(6, 0.12, 0.12, 952.2, 0.5, 1190.0, '#7c8288'); b.box(1.8, 0.1, 0.1, 956.2, 0.5, 1189.5, '#7c8288'); b.box(0.1, 0.5, 0.1, 956.9, 0.25, 1189.5, '#7c8288');
  for (const dz of [-1.05, 1.05]) for (const dx of [-0.8, 0.1]) { b.cyl(0.32, 0.2, 951.6 + dx, 0.32, 1189.5 + dz, '#17191c', { rx: Math.PI / 2, seg: 12 }); b.cyl(0.15, 0.22, 951.6 + dx, 0.32, 1189.5 + dz, '#c9ced2', { rx: Math.PI / 2 }); }
  for (const dx of [-2.2, 2]) b.box(0.3, 0.5, 1.4, 952.2 + dx, 0.6, 1189.5, '#4a4f55');
  // 1: ערמת ארגזים ומצופים
  crate(b, 1.5, 1.25, 1.5, 946.9, y, 1184.5, '#a97b48'); crate(b, 1.3, 1.1, 1.3, 948.5, y, 1184.6, '#94683c', 0.12); crate(b, 1.1, 0.9, 1.1, 947.3, 1.25, 1184.5, '#b98a55', -0.2);
  // 2: הארגזים הגדולים (מכאן מאזינים)
  crate(b, 1.9, 1.35, 1.6, 948.5, y, 1178.5, '#9f7241'); crate(b, 1.7, 1.2, 1.5, 950.4, y, 1178.6, '#b08250', 0.05); crate(b, 0.95, 0.8, 1.2, 951.9, y, 1178.5, '#8c6238', -0.08);
  // בלונים על משטח, חבלים, עמודי קשירה
  for (let i = 0; i < 5; i++) b.box(2, 0.05, 0.16, TANKS.x, 0.16, TANKS.z - 0.6 + i * 0.3, '#a98a5e'); for (const dx of [-0.8, 0, 0.8]) b.box(0.12, 0.12, 1.4, TANKS.x + dx, 0.07, TANKS.z, '#7d6542');
  for (let i = 0; i < 8; i++) { const tx = TANKS.x - 0.75 + (i % 4) * 0.5, tz = TANKS.z - 0.32 + (i >> 2) * 0.6, c = i % 3 ? '#f2c21a' : '#2f86d8'; if (i === 5) continue; b.cyl(0.13, 0.72, tx, 0.55, tz, c, { lo: 0.75, hi: 1.1 }); b.ball(0.13, tx, 0.91, tz, c, { lo: 1 }); b.cyl(0.04, 0.14, tx, 1.08, tz, '#d5dadd', { seg: 6 }); }
  for (let i = 0; i < 4; i++) b.torus(0.4 - (i % 2) * 0.05, 0.055, 939.4, 0.07 + i * 0.1, 1170.2, i % 2 ? '#d9b871' : '#c7a155', { rx: Math.PI / 2, lo: 0.9 });
  crate(b, 1.2, 0.7, 0.8, 940.2, y, 1161, '#59646e');
  for (const z of [1159.5, 1170.5]) { b.cyl(0.16, 0.5, 936.7, 0.25, z, '#2b3036', { r2: 0.2 }); b.cyl(0.24, 0.1, 936.7, 0.52, z, '#2b3036'); }
  for (const [x, z, c] of [[945.2, 1186.4, '#e4572e'], [946, 1186.9, '#f2c21a']]) b.ball(0.32, x, 0.32, z, c, { lo: 0.6 });
  // מחסן הסירות: שלושה קירות קרשים, גג פח משופע, החזית פתוחה אל המים. בפנים: סירה, מדפים, גלגלי הצלה
  const [x0, x1, z0, z1] = SHED, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, plank = ['#5f8f98', '#6a9aa2', '#578590', '#719fa6'];
  for (const [z, s] of [[z0, 1], [z1, -1]]) { const n = 14; for (let i = 0; i < n; i++) { const x = x0 + ((x1 - x0) * (i + 0.5)) / n; b.box((x1 - x0) / n - 0.03, 3.2 + ((x - x0) / (x1 - x0)) * 0.9, 0.09, x, (3.2 + ((x - x0) / (x1 - x0)) * 0.9) / 2, z, plank[(i * 7) % 4], { lo: 0.55 }); } b.box(x1 - x0, 0.14, 0.08, cx, 1.5, z + s * 0.08, '#3f5f66'); }
  for (let i = 0; i < 18; i++) b.box(0.09, 4.1, (z1 - z0) / 18 - 0.03, x1, 2.05, z0 + ((z1 - z0) * (i + 0.5)) / 18, plank[(i * 5) % 4], { lo: 0.5 });
  for (const z of [z0 + 0.05, cz, z1 - 0.05]) b.box(0.2, 3.25, 0.2, x0, 1.62, z, '#e8e4d8', { lo: 0.65 });
  b.box(0.24, 0.34, z1 - z0 + 0.3, x0, 3.3, cz, '#e8e4d8', { lo: 0.8 });
  for (let i = 0; i < 24; i++) b.box(x1 - x0 + 1.3, 0.05, (z1 - z0 + 0.9) / 24 - 0.05, cx - 0.25, 3.82 + (i % 2) * 0.04, z0 - 0.45 + ((z1 - z0 + 0.9) * (i + 0.5)) / 24, i % 5 === 3 ? '#a5583a' : i % 2 ? '#b9674a' : '#c57654', { rz: 0.13, lo: 0.95 });
  b.tile(2.6, 0.65, 'shed', x0 - 0.21, 3.05, cz, { ry: -Math.PI / 2 });
  boatHull(b, 956.3, 0.5, 1170.2, 4.6, 1.7, '#d8d2c0', '#b5462f'); for (const dx of [-1.3, 1.2]) b.box(0.2, 0.55, 1.5, 956.3 + dx, 0.27, 1170.2, '#6b4d30');
  for (const y1 of [0.9, 1.8]) b.box(0.6, 0.06, 4, x1 - 0.45, y1, 1174.2, '#8a6640'); for (let i = 0; i < 6; i++) b.box(0.4, 0.34, 0.45, x1 - 0.45, (i % 2 ? 0.9 : 1.8) + 0.2, 1172.7 + i * 0.6, ['#c9a45c', '#4f6d7a', '#a14a35'][i % 3], { lo: 0.7 });
  for (const z of [1174.3, 1175.4]) { b.torus(0.32, 0.09, x0 + 1.4, 1.9, z1 - 0.18, '#f2f0e8', { lo: 0.9 }); b.torus(0.3, 0.085, x0 + 2.4, 1.9, z1 - 0.18, '#e2572e', { lo: 0.9 }); void z; }
  b.box(0.05, 0.05, 3.4, x0 + 0.7, 0.9, 1172.6, '#c9b98a', { rx: 1.1 }); b.box(0.05, 0.05, 3.2, x0 + 1.0, 0.9, 1172.9, '#c9b98a', { rx: 1.05 });
  return b;
}
// רציף הבטון שמתחת לציוד: אריחים עם תפרים וכתמים, קורת עץ בשפת המים וקו צהוב
function quayGeo(b) {
  const x0 = 936.4, x1 = 959.9, z0 = 1156, z1 = 1197, nx = 10, nz = 17, tone = ['#c6c0b2', '#cec8ba', '#bfb9ac', '#cac3b4', '#b5afa3'];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const xa = lerp(x0, x1, i / nx) + 0.03, xb = lerp(x0, x1, (i + 1) / nx) - 0.03, za = lerp(z0, z1, j / nz) + 0.03, zb = lerp(z0, z1, (j + 1) / nz) - 0.03, c = tone[(i * 7 + j * 11) % 5], c2 = tone[(i * 3 + j * 5 + 1) % 5];
    b.quad([[xa, 0.06, zb], [xb, 0.06, zb], [xb, 0.06, za], [xa, 0.06, za]], [c, c2, c, c2]);
  }
  b.quad([[x0, 0.03, z1], [x1, 0.03, z1], [x1, 0.03, z0], [x0, 0.03, z0]], ['#6f6b62']);
  b.box(x1 - x0, 0.05, 0.12, (x0 + x1) / 2, 0.02, z1, '#7d786d'); b.box(x1 - x0, 0.05, 0.12, (x0 + x1) / 2, 0.02, z0, '#7d786d');
  for (let i = 0; i < 14; i++) b.box(0.42, 0.24, (z1 - z0) / 14 - 0.06, x0 - 0.05, 0.1, z0 + ((z1 - z0) * (i + 0.5)) / 14, i % 3 ? '#7a5b3c' : '#6b4f33', { lo: 0.8 });
  for (let i = 0; i < 10; i++) b.quad([[x0 + 0.9, 0.055, z0 + i * 4 + 3], [x0 + 1.05, 0.055, z0 + i * 4 + 3], [x0 + 1.05, 0.055, z0 + i * 4 + 0.6], [x0 + 0.9, 0.055, z0 + i * 4 + 0.6]], ['#d9b23a']);
  return b;
}
function catParts(b) {
  const c = '#d98b3a', d = '#f0dcc0';
  const body = new THREE.SphereGeometry(0.13, 10, 8); body.scale(0.85, 0.95, 1.9); b.put(body, 0, 0.24, 0, c, { lo: 0.75 });
  b.ball(0.095, 0, 0.36, -0.26, c, { lo: 0.85 }); b.ball(0.045, 0, 0.335, -0.335, d);
  for (const s of [-1, 1]) { b.cyl(0.035, 0.07, s * 0.055, 0.455, -0.25, c, { r2: 0.003, seg: 4 }); b.box(0.045, 0.2, 0.05, s * 0.06, 0.1, -0.16, c, { lo: 0.9 }); b.box(0.045, 0.2, 0.05, s * 0.06, 0.1, 0.16, c, { lo: 0.9 }); b.ball(0.012, s * 0.035, 0.375, -0.345, '#1c2a16'); }
  b.beam([0, 0.3, 0.22], [0, 0.46, 0.42], 0.05, c); b.beam([0, 0.46, 0.42], [0.03, 0.6, 0.4], 0.045, d);
}
function setOf17(E) {
  if (SET) return SET;
  const S = SET = { E, root: new THREE.Group(), y: 2.2, cols: [], t: 0, far: 0, stage: 0, men: [] };
  S.root.name = 'm17-marina'; const R = E.api('render'); if (R && R.add) R.add(S.root);
  S.fx = addFx({ frame: (dt) => frame17(S, dt) });
  return S;
}
const CAT0 = [951.2, 1.22, 1178.4], CAN0 = [948.0, 1.44, 1179.0];
function build17(S) {
  const E = S.E; if (S.stage >= 2) return;
  if (S.stage === 0) { S.stage = 1; S.y = REAL.groundY(E, 950, 1180); S.root.position.y = S.y; S.mb = quayGeo(setGeo()); return; }
  S.stage = 2;
  // שתי רשתות: כל התפאורה (רציף, מחסן, ארגזים, סירות, שלט), וכל מה שזז (חתול, פחית, שני בלונים בידיים)
  const M1 = mats().day, m = S.crates = new THREE.Mesh(S.mb.geo(), M1); m.castShadow = m.receiveShadow = true; S.root.add(m); S.mb = null;
  const b = new MB(), at = [], part = (fn) => { const n = b.n; fn(); at.push([n, b.n]); };
  part(() => catParts(b));
  part(() => { b.cyl(0.06, 0.17, 0, 0, 0, '#c0392b', { seg: 10, lo: 0.8 }); b.cyl(0.061, 0.02, 0, 0.08, 0, '#e3e6e8'); b.cyl(0.061, 0.02, 0, -0.08, 0, '#e3e6e8'); });
  for (let i = 0; i < 2; i++) part(() => { b.cyl(0.13, 0.72, 0, 0, 0, '#f2c21a', { lo: 0.75, hi: 1.1 }); b.ball(0.13, 0, 0.36, 0, '#f2c21a'); b.cyl(0.04, 0.14, 0, 0.53, 0, '#d5dadd'); });
  const mv = new THREE.Mesh(b.geo(), M1); mv.castShadow = true; S.root.add(mv);
  const O = () => new THREE.Object3D(); S.cat = O(); S.can = O(); S.carry = [O(), O()]; S.cat.position.set(...CAT0); S.cat.rotation.y = 1.2; S.can.position.set(...CAN0); for (const c of S.carry) c.visible = false;
  S.rigid = new Rigid(mv, [S.cat, S.can, ...S.carry].map((o, i) => ({ o, from: at[i][0], to: at[i][1] }))); S.rigid.update();
  const C = E.api('city'); if (C && C.addSolid) for (const c of [...COVERS.map((q) => q.box), [943.6, 945.6, 1162.6, 1164.2], [SHED[0], SHED[1], SHED[2] - 0.1, SHED[2] + 0.1], [SHED[0], SHED[1], SHED[3] - 0.1, SHED[3] + 0.1], [SHED[1] - 0.1, SHED[1] + 0.1, SHED[2], SHED[3]]]) { const q = C.addSolid({ minX: c[0], maxX: c[1], minZ: c[2], maxZ: c[3], y0: S.y, y1: S.y + 1.4 }); if (q) S.cols.push(q); }
}
// הדמויות: גדעון הולך הלוך ושוב; שניים מעבירים בלונים אל הסירה
function cast17(S, M) {
  const E = S.E, N = REAL.npcOf(E);
  if (M && (!S.boat || !E.vehicle(S.boat))) { try { S.boat = E.spawnNpc(M, 'speedboat_mm', BOAT, { driver: 'none' }); } catch { S.boat = null; } }
  if (!N) return;
  if (!N.get('gideon') || !S.gd) { N.spawn('gideon', { x: G0.x, z: G0.z, heading: Math.PI }); S.gd = { dir: 1, x: G0.x, z: G0.z, h: Math.PI, pause: 0 }; N.follow('gideon', () => gideonStep(S)); }
  for (let i = 0; i < 2; i++) if (!N.get('m17_man' + i) || !S.men[i]) {
    const o = S.men[i] = { i, k: i * 0.5, x: EDGE.x, z: EDGE.z, h: 0 };
    N.spawn('m17_man' + i, { x: EDGE.x + 2, z: 1164.4 + i * 1.5, heading: 0, look: i ? { ...LOOKS.worker, skin: '#c99a74', outfit: { ...LOOKS.worker.outfit, shirt: '#22303f', main: '#22303f', trousers: '#2b2f36' } } : LOOKS.worker });
    N.follow('m17_man' + i, () => manStep(S, o));
  }
}
const stepDt = (S, o) => { const t = S.E.time(), d = o.last == null ? 1 / 60 : clamp(t - o.last, 0, 0.1); o.last = t; return d; };
function gideonStep(S) {
  const g = S.gd, dt = stepDt(S, g);
  if (S.freeze) { g.h += wrap(S.freeze.h - g.h) * Math.min(1, dt * 6); return { x: g.x, z: g.z, heading: g.h, state: 'stand' }; }
  const to = g.dir > 0 ? G1 : G0, want = headingOf(to.x - g.x, to.z - g.z);
  if (g.pause > 0) { g.pause -= dt; if (g.pause < 0.8) g.h += wrap(want - g.h) * Math.min(1, dt * 4); return { x: g.x, z: g.z, heading: g.h, state: 'stand' }; }
  const d = Math.hypot(to.x - g.x, to.z - g.z), v = 1.05 * dt; g.h += wrap(want - g.h) * Math.min(1, dt * 6);
  if (d <= v) { g.dir *= -1; g.pause = 2.6; } else { g.x += ((to.x - g.x) / d) * v; g.z += ((to.z - g.z) / d) * v; }
  return { x: g.x, z: g.z, heading: g.h, state: 'walk', speed: 1.05 };
}
function manStep(S, o) {
  // k: ‏0–0.5 נושא אל הסירה, 0.5–1 חוזר ריק
  const dt = stepDt(S, o), z0 = TANKS.z + (o.i ? 1.7 : -0.1), z1 = EDGE.z + (o.i ? 1.3 : -1.1), x0 = TANKS.x - 1.6, x1 = EDGE.x + 0.4, L = Math.hypot(x0 - x1, z0 - z1);
  if (o.pause > 0) { o.pause -= dt; return { x: o.x, z: o.z, heading: o.h, state: 'stand' }; }
  const k0 = o.k; o.k += (dt * (k0 < 0.5 ? 0.85 : 1.25)) / (2 * L);
  if (k0 < 0.5 && o.k >= 0.5) { o.pause = 1.6; o.k = 0.5; } if (o.k >= 1) { o.k = 0; o.pause = 1.8; o.h = Math.PI / 2; return { x: o.x, z: o.z, heading: o.h, state: 'stand' }; }
  const u = o.k < 0.5 ? o.k * 2 : 2 - o.k * 2; o.x = lerp(x0, x1, u); o.z = lerp(z0, z1, u); o.h = o.k < 0.5 ? headingOf(x1 - x0, z1 - z0) : headingOf(x0 - x1, z0 - z1);
  return { x: o.x, z: o.z, heading: o.h, state: 'walk', speed: 0.95 };
}
function frame17(S, dt) {
  S.t += dt;
  if (S.stage < 2) { build17(S); return; }
  const N = REAL.npcOf(S.E);
  for (let i = 0; i < 2; i++) { const o = S.men[i], g = N && N.get('m17_man' + i), c = S.carry[i]; c.visible = !!(g && o && o.k < 0.5 && !(o.pause > 0.8 && o.k === 0)); if (c.visible) { c.position.set(g.x + fwdX(g.heading) * 0.34, g.y - S.y + 1.02, g.z + fwdZ(g.heading) * 0.34); c.rotation.set(0, -g.heading, Math.PI / 2); } }
  if (S.jump) {
    const t = (S.jump += dt), k = Math.min(1, t / 0.65);
    if (k < 1) { S.cat.position.set(lerp(CAT0[0], 945.6, k), lerp(CAT0[1], 0, k) + Math.sin(k * Math.PI) * 0.75, lerp(CAT0[2], 1180.4, k)); S.cat.rotation.set(lerp(0.4, -0.4, k), 1.9, 0); } else { S.cat.rotation.set(0, 2.5, 0); S.cat.position.set(945.6 - (t - 0.65) * 2.2, Math.abs(Math.sin(t * 13)) * 0.07, 1180.4 + (t - 0.65) * 3.2); if (t > 3.6) S.cat.visible = false; }
    const c = Math.max(0, t - 0.32); if (c < 0.5) S.can.position.set(CAN0[0] - c * 1.1, Math.max(0.06, CAN0[1] + c * 0.4 - 4.9 * c * c), CAN0[2] + c * 1.9); else { const r = Math.min(1.3, c - 0.5); S.can.position.set(CAN0[0] - 0.55 - r * 0.5, 0.06, CAN0[2] + 0.95 + r * 0.9); S.can.rotation.set(Math.PI / 2, 0, r * 9); }
  }
  S.rigid.update();
  if ((S.chk = (S.chk || 0) + dt) > 1) {
    S.chk = 0; const on = missionId(S.E) === 'm17'; S.far = on ? 0 : S.far + 1;
    if (!on) { let d = 1e9; try { d = D(S.E.pos(), { x: 948, z: 1175 }); } catch { /* */ } if (d > 170 || S.far > 90) dispose17(); }
  }
}
function dispose17() {
  const S = SET; if (!S) return; SET = null; removeFx(S.fx);
  const N = REAL.npcOf(S.E), C = S.E.api('city'); if (N) for (const id of ['gideon', 'm17_man0', 'm17_man1']) N.despawn(id);
  for (const q of S.cols) if (C && C.removeSolid) C.removeSolid(q);
  S.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  if (S.brand) { S.brand.removeFromParent(); S.brand.geometry.dispose(); }
  const R = S.E.api('render'); if (R && R.remove) R.remove(S.root); S.root.removeFromParent();
}
function ensure17(E, M) { const S = setOf17(E); while (S.stage < 2) build17(S); cast17(S, M); return S; }

const hiddenAt = (p, g) => COVERS.some((c) => segBox(g, p, ...c.box)) || segBox(g, p, SHED[0], SHED[1], SHED[3] - 0.1, SHED[3] + 0.1) || (p.x > 959.6 && p.z > 1168);
const dock_sneak = {
  enter(M, s, st, E) { st.S = ensure17(E, M); st.S.freeze = null; st.i = -1; st.k = 0; st.phase = 'go'; st.tr = 0; yoniAway(E, true); },
  save: (st) => ({ i: st.i }),
  restore(M, s, st, E, d) { if (d && d.i >= 0) { st.phase = 'sneak'; st.i = Math.min(COVERS.length - 1, d.i); } },
  tick(M, s, st, E, dt) {
    const S = st.S, p = E.pos(), N = REAL.npcOf(E); cast17(S, M);
    // יוני עוד ישב ברכב כשהשלב התחיל, ויצא אחרי יוסף: שולחים אותו חזרה עד שהוא באמת לא איתו
    if (!p.vid && (st.yt = (st.yt || 0) - dt) <= 0) { st.yt = 0.5; const c = N && N.companion && N.companion(); if (c && c.mode === 'with') yoniAway(E, true); }
    const g = (N && N.get('gideon')) || S.gd || G0, d = D(p, g);
    if (st.phase === 'go') { if (D(p, ENTRY) < 5 || (p.x < 966 && p.x > 930 && Math.abs(p.z - 1175) < 30)) { st.phase = 'sneak'; st.i = 0; E.stepChanged(M); } return null; }
    // התרחק מאוד — חוזרים לכניסה, בלי עונש
    if (d > 90) { st.phase = 'go'; st.i = -1; st.k = 0; showMeter('m17f', null); E.stepChanged(M); return null; }
    const sp = st.last ? D(p, st.last) / Math.max(1e-3, dt) : 0; st.last = { x: p.x, z: p.z }; st.sp = lerp(st.sp || 0, Math.min(sp, 8), Math.min(1, dt * 6));
    const ang = Math.abs(wrap(headingOf(p.x - g.x, p.z - g.z) - g.heading)), hid = hiddenAt(p, g);
    let r, why;
    if (!hid && d < 30 && ang < 0.85) { r = d < 12 ? 60 : 34; why = 'גדעון מסתכל לכיוון שלך'; } else if (st.sp > 3.2 && d < 22) { r = 20; why = 'רצים, ושומעים אותך'; } else if (hid) { r = -30; why = 'מוסתר'; } else { r = -12; why = 'הגב שלו אליך. עכשיו'; }
    if (r > 0 && st.tr) r *= 0.6; // כבר נתפס פעם — יותר זמן להגיב
    st.k = clamp(st.k + r * dt, 0, 100);
    showMeter('m17f', { k: st.k / 100, label: 'חשד', hint: why });
    if (st.k >= 100) {
      const U = E.api('ui'); U.fade(true, 250); const c = st.i > 0 ? COVERS[st.i - 1] : { x: 966, z: 1194 }; E.api('player').teleport(c.x, c.z, -0.6); U.fade(false, 500);
      st.k = 0; st.last = null; st.tr++; if (st.tr >= 3) { st.tr = 0; const n = COVERS[st.i]; E.api('player').teleport(n.x, n.z, -0.6); } // שלוש פעמים: עוברים למחסה הבא
      E.notify('גדעון כמעט ראה אותך. זוז רק כשהגב שלו אליך', { ms: 3500, now: true }); return null;
    }
    if (D(p, COVERS[st.i]) < 1.7) { if (st.i === COVERS.length - 1) { st.fin = true; return 'done'; } st.i++; sfx(E, 'click', 0.4); E.stepChanged(M); }
    return null;
  },
  target(M, s, st) { if (st.phase === 'go') return { ...ENTRY, radius: 3, label: 'המעבר אל הרציף' }; const c = COVERS[st.i]; return { x: c.x, z: c.z, radius: 1.3, label: c.label }; },
  objective: (M, s, st) => (st.phase === 'go' ? 'לך ברגל אל הרציף, בין הבניינים' : ['התגנב אל הסירה שעל העגלה', 'התגנב אל ערמת הארגזים', 'התגנב אל הארגזים הגדולים'][st.i] || s.objective),
  exit(M, s, st, E) { showMeter('m17f', null); if (!st.fin) yoniAway(E, false); }, // ממשיכים להאזנה — יוני עדיין מחכה ליד הרכב
};

// יוני מחכה ליד הרכב ולא נכנס להתגנבות; חוזר כשהיא נגמרת
function yoniAway(E, on) { try { E.api('npc').companion({ with: !on }); } catch { /* */ } }
const LISTEN = COVERS[2];
// הטלפון של גדעון: הוא מדבר איתו, ולא לעצמו
function gideonPhone(st, E, on) {
  const N = REAL.npcOf(E);
  if (on) {
    if (st.tel || !N || !N.hold || !N.get('gideon')) return;
    const g = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.155, 0.076), new THREE.MeshStandardMaterial({ color: '#15181c', roughness: 0.35, metalness: 0.4 })), b = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.138), new THREE.MeshBasicMaterial({ color: '#9fd4ff', side: THREE.DoubleSide }));
    b.position.x = -0.0095; b.rotation.y = -Math.PI / 2; g.add(a, b); g.position.set(-0.03, -0.05, 0); g.name = 'm17-phone';
    if (N.hold('gideon', g) !== false) st.tel = g;
  } else if (st.tel) { try { if (N) N.hold('gideon', null); } catch { /* */ } st.tel.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); st.tel = null; }
}
const dock_listen = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const S = st.S = ensure17(E, M), N = REAL.npcOf(E), y = S.y; st.phase = 'talk'; S.jump = 0; S.cat.visible = true; S.cat.position.set(...CAT0); S.cat.rotation.set(0, 1.2, 0); S.can.position.set(...CAN0); S.can.rotation.set(0, 0, 0);
    lockPlayer(E, true); E.api('player').teleport(LISTEN.x, LISTEN.z, headingOf(G1.x - LISTEN.x, G1.z - LISTEN.z)); REAL.setPose(E, 'inspect');
    const g = () => (N && N.get('gideon')) || { x: G1.x, z: G1.z - 4, heading: 0 };
    const over = (k) => ({ x: 952.3 - k * 0.5, y: y + 2.15 - k * 0.15, z: 1183.4 - k * 0.6, lx: 944.6, ly: y + 0.95, lz: 1170, fov: 50 - k * 6 });
    const front = (dist, sd) => () => { const q = g(), h = q.heading; return { x: q.x + fwdX(h) * dist + Math.cos(h) * sd, y: y + 1.6, z: q.z + fwdZ(h) * dist + Math.sin(h) * sd, lx: q.x, ly: y + 1.5, lz: q.z, fov: 38 }; };
    st.duck = 0;
    st.seq = createSeq(E, M, [
      { min: 2.4, cam: (c) => c.go(over(0), over(1), 6) },
      { min: 2, lines: linesOf(s, 'm17.10'), start: () => N && N.talk('gideon', true), end: () => N && N.talk('gideon', false), cam: (c) => c.track((k, t) => { const q = g(), a = Math.min(1, t / 6), lx = lerp(LISTEN.x, q.x, 0.8), lz = lerp(LISTEN.z, q.z, 0.8), dx = lx - LISTEN.x, dz = lz - LISTEN.z, l = Math.hypot(dx, dz) || 1, b = 2.5 - a * 0.5, sd = 0.85; return { x: LISTEN.x - (dx / l) * b - (dz / l) * sd, y: y + 1.82, z: LISTEN.z - (dz / l) * b + (dx / l) * sd, lx: lx, ly: y + 1.12, lz: lz, fov: 40 - a * 5 }; }) },
      { min: 1.6, cam: (c) => c.go({ x: 946.6, y: y + 2.1, z: 1172.6, lx: 937.5, ly: y + 0.8, lz: 1164.8, fov: 46 }, { x: 944.8, y: y + 1.9, z: 1171.2, lx: 936.4, ly: y + 0.7, lz: 1164.8, fov: 42 }, 3) },
      { min: 2, lines: linesOf(s, 'm17.11'), start: () => { if (S.gd) S.gd.pause = 0; if (N) N.talk('gideon', true); }, end: () => N && N.talk('gideon', false), cam: (c) => c.track(front(2.4, 0.9)) },
      // החתול: קופץ, הפחית נופלת
      { min: 1.9, start: () => { S.jump = 0.001; sfx(E, 'step', 0.7); }, tick: (dt, t) => { if (t > 0.8 && !st.clk) { st.clk = 1; sfx(E, 'clank', 1); const q = g(); S.freeze = { h: headingOf(LISTEN.x - q.x, LISTEN.z - q.z) }; REAL.act(M, s, E, 'cat', { kind: 'can' }); } }, cam: (c) => c.go({ x: 946.6, y: y + 1.75, z: 1183.6, lx: 949.4, ly: y + 1.15, lz: 1178.6, fov: 44 }, { x: 945.8, y: y + 1.35, z: 1184.0, lx: 947.4, ly: y + 0.7, lz: 1179.6, fov: 46 }, 1.3) },
      // גדעון מסתובב: מתכופפים
      { min: 0.3, max: 3.2, until: () => st.duck, start: () => { st.phase = 'mini:duck'; REAL.setPose(E, 'look'); sfx(E, 'whoosh', 0.4); E.stepChanged(M); }, tick: (dt, t) => showMeter('duck', { k: clamp(1 - t / 3.2), label: 'גדעון מסתובב!', hint: `${KEY()} — התכופף`, color: '#f2b33a' }), end: () => { showMeter('duck', null); REAL.setPose(E, 'inspect'); st.phase = 'talk'; E.stepChanged(M); }, cam: (c) => c.go(over(0.6), over(1), 3) },
      { min: 2.2, lines: linesOf(s, 'm17.19'), start: () => N && N.talk('gideon', true), end: () => { if (N) N.talk('gideon', false); S.freeze = null; if (S.gd) { S.gd.dir = -1; S.gd.pause = 0; } }, cam: (c) => c.track(front(2.1, -0.7)) },
      { min: 1.4, lines: linesOf(s, 'm17.12'), cam: (c) => c.go({ x: 948.9, y: y + 1.55, z: 1182.6, lx: LISTEN.x, ly: y + 1.05, lz: LISTEN.z, fov: 42 }, { x: 949.1, y: y + 1.4, z: 1182.2, lx: LISTEN.x, ly: y + 1.05, lz: LISTEN.z, fov: 38 }, 3.5) },
    ]);
  },
  tick(M, s, st, E, dt) {
    // בצעד הראשון ולא ב-enter: ה-hook '*' של ch2_m08 (heal) מחזיר את יוני אחרי כל enter. והוא נעלם בחיתוך, כדי שלא יקפא מאחורי יוסף
    if (!st.yt) { st.yt = 1; yoniAway(E, true); try { E.api('npc').despawn('yoni'); } catch { /* */ } }
    cast17(st.S, M); gideonPhone(st, E, true); if (st.tel && (st.telT = (st.telT || 0) - dt) <= 0) { st.telT = 2; try { REAL.npcOf(E).gesture('gideon', 'think', 2.6); } catch { /* */ } } /* היד עם הטלפון ליד הפנים */ return st.seq.tick(dt) ? 'done' : null;
  },
  interact(M, s, st, E) { if (st.phase !== 'mini:duck') return false; st.duck = 1; sfx(E, 'step', 0.6); return true; },
  manual(M, s, st, E, name) { if (name !== 'solve') return false; st.duck = 1; return true; },
  target: () => null,
  objective: (M, s, st) => (st.phase === 'mini:duck' ? `${KEY()} — התכופף` : s.objective),
  exit(M, s, st, E) { gideonPhone(st, E, false); showMeter('duck', null); if (st.seq) st.seq.stop(); lockPlayer(E, false); REAL.setPose(E, null); if (st.S) st.S.freeze = null; const N = REAL.npcOf(E); if (N) N.talk('gideon', false); yoniAway(E, false); },
};
export const HANDLERS = { tail, dock_sneak, dock_listen };
// הרכב שנשאר מ-m16 בנתיב של המשאית (z ‎2805.6, מהשער מזרחה): עובר לשול שממול, בקפיצת הזמן לבוקר, כשהשחקן רחוק ממנו
function clearLane(E) {
  const V = E.api('vehicles'), p = E.pos();
  for (const v of V.list()) if (v.driver === 'none' && v.x > 1356 && v.x < 1476 && Math.abs(v.z - 2804.6) < 4.2 && D(p, v) > 25) V.teleport(v.id, { x: v.x, z: 2795.6, heading: -Math.PI / 2 });
}
export const HOOKS = {
  'm17.s1': { enter(M, s, st, E) { clearLane(E); } },
  // הסט של המרינה נבנה בסוף המעקב, כשמתקרבים
  'm17.s2': { tick(M, s, st, E) { if (!SET && D(E.pos(), { x: 950, z: 1180 }) < 320) setOf17(E); } },
};
