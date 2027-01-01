// אולם מיון המזוודות — החיבור לטרמינל (terminal/index.js). נטען רק כשמתקרבים לאחת הדלתות שלו, ומשתחרר כשמתרחקים.
// הרשת נבנית ב-Worker (core/interior_jobs.js · 'terminal.baghall'), והאור שלה כבר במפה של הטרמינל. הרכבות והמזוודות — מהסימולציה של
// שירותי הקרקע (traffic/airport/ground/bags.js), דרך הקבוצה 'airport-ground'. הפנים יושב במקומו בעולם, ולכן אלה אותם כלים ממש.
import * as THREE from 'three';
import { runSteps, GAP } from '../../../../../core/interior_loader.js';
import { signGeometry } from '../labels.js';
import { createHallDyn } from './dyn.js';
import { hallLabelSteps } from './labels.js';
import { DOORS as D, BAYS, HALLBOX, RAMP, inHall } from '../../../../../shared/bag_hall.js';

const NEAR = 46, FAR = 120;   // מ' מהדלת: מתחילים לטעון ; משחררים
/** hosted — { ctx, V (הטרמינל הבנוי), layer, flights() , toast, ground() → bags של הקרקע או null, event(k) } */
export function createBagHall({ ctx, V, layer, flights, ground, event }) {
  let H = null, run = null, farT = 0, labT = 0, labK = 0, told = false, dead = false, pos = null;
  const S = V.S, doors = [D.land, D.air, D.apron];
  const gap = (x, z) => (inHall(x, z) ? 0 : Math.min(...doors.map((d) => Math.hypot(d.x - x, d.z - z))));

  function* build() {
    const job = S.job('terminal.baghall', {}), G = yield job;
    const group = new THREE.Group(); group.name = 'terminal-baghall';
    const labels = yield* hallLabelSteps(S);
    const signMat = new THREE.MeshBasicMaterial({ map: labels.tex }); signMat.fog = false;
    const main = new THREE.Mesh(G.main, V.mat), signs = new THREE.Mesh(signGeometry(G.signs, labels.uvOf), signMat); main.name = 'baghall-main'; main.renderOrder = 1; signs.name = 'baghall-signs';
    group.add(main, signs); yield;
    const doorMat = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, emissive: 0x30363a }); doorMat.fog = false;
    const dyn = createHallDyn(group, { doorMat });
    group.traverse((o) => { o.layers.set(layer); if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.userData.shadow = false; o.userData.tcShadowSet = true; } });
    // האורות שייכים לקבוצה של הטרמינל: מחממים מולם, ואז כל החומרים כאן מוצאים תוכנית שכבר קיימת (בלי הידור באמצע המשחק)
    const lit = Object.create(group); lit.traverse = (f) => group.traverse(f); lit.traverseVisible = (f) => { group.traverseVisible(f); V.group.traverseVisible((o) => { if (o.isLight) f(o); }); };
    yield* S.warm(lit, { layer }); labels.free(); yield GAP;
    return { group, main, signs, signMat, labels, dyn, doorMat, tris: G.tris };
  }
  function free(h) { V.group.remove(h.group); h.main.geometry.dispose(); h.signs.geometry.dispose(); h.signMat.dispose(); h.doorMat.dispose(); h.labels.dispose(); h.dyn.dispose(); }
  // הבנייה ברקע; fast — מאחורי מסך המעבר (נכנסים מהרחבה)
  function load(fast = false) {
    if (H || run || dead) return run ? run.p : Promise.resolve(H);
    const me = run = { fast }; let out = null;
    const it = (function* () { out = yield* build(); })();
    me.p = (ctx.sync ? drain(it) : runSteps(it, { pace: () => (me.fast ? { ms: 26, frame: false } : { ms: 4, frame: true }), stop: () => dead })).then(() => {
      run = null; if (!out) return null; if (dead) { free(out); return null; }
      H = out; V.group.add(H.group); H.group.updateMatrixWorld(true); return H;
    }, (e) => { run = null; farT = -20; ctx.warn('אולם המיון לא נבנה: ' + (e && e.message)); return null; });
    return me.p;
  }
  async function drain(it) { let v; for (;;) { const r = it.next(v); v = undefined; if (r.done) return; if (r.value && typeof r.value.then === 'function') v = await r.value; } }

  const info = (k, B) => { const q = B && B.bay(k); if (!q) return null; const f = flights().find((r) => r.kind === 'dep' && r.plane === q.plane); return { k, n: q.n, done: q.done, out: q.out, city: f ? f.city : '', code: f ? `${f.code} ${f.num}` : '', name: q.stand || BAYS[k].name }; };
  const api = {
    ready: () => !!H, ensure: () => { if (run) run.fast = true; return load(true); },
    /** חוסם הליכה: דלת שעוד לא נפתחה, או רכבת */
    blocks(x, z) {
      if (x > -148 || (x > -172 && z > 24)) return false;
      if (Math.abs(x - D.land.x) < 0.35 && Math.abs(z - D.land.z) < D.land.w / 2 && !(H && H.dyn.open[0] > 0.7)) return true;
      if (Math.abs(z - D.air.z) < 0.35 && Math.abs(x - D.air.x) < D.air.w / 2 && !(H && H.dyn.open[1] > 0.7)) return true;
      const B = H && inHall(x, z, 0.5) ? ground() : null; if (!B || !B.solid(x, z)) return false;
      return !(pos && B.solid(pos.x, pos.z));   // רכבת נכנסה למקום שהוא עומד בו — נותנים לו לצאת
    },
    /** רכבת במקום הזה — המצלמה לא נכנסת אליה */
    solid(x, z) { const B = H && inHall(x, z, 0.5) ? ground() : null; return !!B && B.solid(x, z, 0.25); },
    /** בכל צעד. st — ההולך; exitAmount — כמה דלת הרחבה פתוחה בשביל השחקן */
    step(dt, st, exitAmount = 0) {
      pos = st;
      const d = st.lv === 0 ? gap(st.x, st.z) : 999, B = ground();
      if (d < NEAR) { farT = Math.min(0, farT + dt); if (!H && !run && farT >= 0) load(); } else if (d > FAR && H && (farT += dt) > 15) { free(H); H = null; farT = 0; }
      const inside = st.lv === 0 && inHall(st.x, st.z, 0.2); if (B) { B.view = !!H && d < 25; B.me = inside ? st : null; }
      if (!H) return;
      const near = (q, r) => st.lv === 0 && Math.hypot(st.x - q.x, st.z - q.z) < r;
      H.dyn.door(0, near(D.land, 3.2) ? 1 : 0, dt); H.dyn.door(1, near(D.air, 3.2) ? 1 : 0, dt); H.dyn.door(2, exitAmount > 0 || (B && B.atDoor()) ? 1 : 0, dt, 0.7);
      if (inside && !told) { told = true; ctx.emit('terminal:baghall', { on: true }); event('hall'); } else if (!inside && told && d > 3) { told = false; ctx.emit('terminal:baghall', { on: false }); }
    },
    inside: (st) => st.lv === 0 && inHall(st.x, st.z, 0.2),
    /** אפשר להסתיר את אולם הנוסעים: באולם, ושתי הדלתות אליו סגורות */
    alone: (st) => !!H && st.lv === 0 && inHall(st.x, st.z, -0.3) && H.dyn.open[0] < 0.02 && H.dyn.open[1] < 0.02,
    frame(dt, st) {
      if (!H) return; const near = st.lv === 0 && gap(st.x, st.z) < (H.dyn.open[0] > 0 || H.dyn.open[1] > 0 ? 30 : 0.5); H.group.visible = near || (st.lv === 0 && gap(st.x, st.z) < 12); if (!H.group.visible) return;
      const B = ground(); H.dyn.setDoors(); H.dyn.update(B ? B.now() : 0, B ? B.each : null);
      if ((labT -= dt) > 0) return; labT = 0.12;   // תא חי אחד בכל פעם
      if (labK < BAYS.length) H.labels.paintBay(labK, info(labK, B)); else if (B) H.labels.paintBoard(BAYS.map((b) => info(b.k, B)).filter(Boolean).sort((p, q) => p.out - q.out || q.done / q.n - p.done / p.n), { delivered: B.flow.total.delivered, sorted: B.flow.total.sorted, left: B.flow.total.left });
      labK = (labK + 1) % (BAYS.length + 1);
    },
    /** יצאו מהטרמינל: האולם משתחרר, חוץ ממי שיצא לרחבה וכנראה יחזור (away — כשהוא מתרחק) */
    leave(keep = false) { const B = ground(); if (B) { B.view = false; B.me = null; } told = false; if (!keep) api.away(1e9); },
    away(d) { if (d > FAR && H) { free(H); H = null; farT = 0; } },
    stats: () => (H ? { tris: H.tris, bags: H.dyn.count(), doors: H.dyn.open.map((v) => +v.toFixed(2)) } : null),
    dispose() { dead = true; api.leave(); if (H) { free(H); H = null; } },
  };
  void HALLBOX; void RAMP;
  return api;
}
