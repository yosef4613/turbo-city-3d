// "השעון שמאחר" (data/story/side/clock.json) — מגדל השעון בכיכר: העלייה, חדר המנגנון, הטריז, והאיחור האמיתי של המחוגים.
// שלב אחד, type: 'clock' — פעולות לפי הסדר במגדל ולידו, כמו room (act_room.js) אבל בעולם הפתוח ובגובה:
//   { type: 'clock', up?: true (קודם עולים אל חדר המנגנון), hint, inside?, way?: [{ h | under, lines }] — שורות לפי הגובה במדרגות,
//     people?: [{ char, at, face, from? }], shots?: { שם: { from, look, fov } },
//     acts: [{ at, face?, r?, text, hint?, if?, auto?, group?, pick?, sec?, doing?, pose?, sfx?, beat? (צליל חוזר, שנ'), tool? (חפץ ביד), fx? (קטע מצולם),
//              go?: [{ char, at, face }], flag?, hand?, shot?, lines?: [{ …, cam: 'שם' }] }] }
// מקומות: [a, b] — מערכת המגדל (shared/clocktower.js, a — מזרחה), בגובה של השלב; { w: [x, z] } — העולם. מצלמה: [a, y, b], y מהרצפה.
// הדגל wedge: 'out' — הטריז נשלף, השעון צודק · כל ערך אחר — מאחר בשבע דקות (גם לפני הסיפור). WORLD קובע את זה מהדגל, גם אחרי טעינה.
import * as THREE from 'three';
import { condOk } from './cond.js';
import { registerMark } from './world.js';
import { REAL as K, KEY } from '../actions/real.js';
import { here, giveHand, dropHand } from '../actions/kit.js';
import { cine } from '../actions/ch1_kit.js';
import { registerProps, makeProp, canvasTex, text, plane } from '../actions/props.js';
import { mat, box, cyl, ease, clamp, LOOKS } from '../jobs/fx.js';
import { markerMesh, groundY } from '../jobs/delivery.js';
import { TOWER as T, towerW, towerFloorY, towerFlights } from '../../../shared/clocktower.js';

const LATE = 7, FLAG = 'ss_clock.wedge', ZALMAN = 'ss_zalman', SHIMON = 'ss_shimon';
const FY = towerFloorY(), MY = FY + T.mech;
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const local = (x, z) => [(x - T.x) * T.ax + (z - T.z) * T.az, -(x - T.x) * T.az + (z - T.z) * T.ax];
const own = (g) => () => g.traverse((x) => { for (const d of x.userData.own || []) d.dispose(); });
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

// ================= החפצים =================
registerProps({
  // הטריז: עץ, עטוף בבד לבן. החוד אל ‎-Z
  wedge: () => {
    const g = new THREE.Group(), wd = mat('#c48a4e', { r: 0.7, m: 0, e: 0x7a4a20, ei: 0.35 }), cl = mat('#f7f3ea', { r: 0.95, m: 0, e: 0xf7f0e0, ei: 0.4 });
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.3, 0); s.lineTo(0.3, 0.11); s.lineTo(0, 0.03); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: false }), m = new THREE.Mesh(geo, wd); m.userData.own = [geo]; m.rotation.y = -Math.PI / 2; g.add(at(m, 0.045, 0, -0.15));
    g.add(at(box(0.105, 0.105, 0.1, cl), 0, 0.045, -0.02)); g.add(at(box(0.03, 0.09, 0.05, cl), 0.055, -0.01, 0.0));
    return { group: g, size: [0.1, 0.11, 0.3], height: 0.11, dispose: own(g) };
  },
  // שעון כיס: זהב, לוח לבן. הלוח אל ‎+Z
  pocketwatch: () => {
    const g = new THREE.Group(), gd = mat('#d9a93a', { r: 0.35, m: 0.4, e: 0x8a6414, ei: 0.5 }), c = cyl(0.045, 0.018, gd); c.rotation.x = Math.PI / 2; g.add(at(c, 0, 0.05, 0));
    const tex = canvasTex(128, 128, (q, w) => { q.fillStyle = '#fbf6e6'; q.beginPath(); q.arc(64, 64, 62, 0, 7); q.fill(); q.strokeStyle = '#22303b'; q.lineWidth = 5; for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; q.beginPath(); q.moveTo(64 + Math.sin(a) * 46, 64 - Math.cos(a) * 46); q.lineTo(64 + Math.sin(a) * 56, 64 - Math.cos(a) * 56); q.stroke(); } q.lineWidth = 7; q.beginPath(); q.moveTo(64, 64); q.lineTo(40, 46); q.moveTo(64, 64); q.lineTo(64, 18); q.stroke(); void w; });
    const f = plane(0.076, 0.076, tex, { transparent: true, r: 0.4, e: 0.2 }), k = new THREE.Mesh(f.geometry, f.material); k.rotation.y = Math.PI; g.add(at(f, 0, 0.05, 0.0105)); g.add(at(k, 0, 0.05, -0.0105)); // לוח משני הצדדים: רואים אותו גם מולו
    g.add(at(cyl(0.008, 0.02, gd), 0, 0.105, 0));
    const ch = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 5, 12), gd); ch.userData.own = [ch.geometry]; g.add(at(ch, 0, 0.13, 0));
    return { group: g, size: [0.09, 0.15, 0.02], height: 0.15, dispose: own(g) };
  },
  mallet: () => {
    const g = new THREE.Group(), h = cyl(0.016, 0.3, mat('#b98a58', { r: 0.7, m: 0 })); h.rotation.x = Math.PI / 2; g.add(at(h, 0, 0.05, 0));
    const hd = cyl(0.045, 0.14, mat('#6b4527', { r: 0.7, m: 0 })); hd.rotation.z = Math.PI / 2; g.add(at(hd, 0, 0.05, -0.15));
    return { group: g, size: [0.14, 0.1, 0.34], height: 0.1, dispose: own(g) };
  },
  rag: () => { const g = new THREE.Group(), c = mat('#f7f3ea', { r: 0.95, m: 0, e: 0xf7f0e0, ei: 0.4 }); g.add(at(box(0.26, 0.018, 0.18, c), 0, 0.01, 0)); const f = box(0.16, 0.016, 0.17, c); f.rotation.y = 0.35; g.add(at(f, 0.02, 0.027, 0)); return { group: g, size: [0.26, 0.04, 0.18], height: 0.04, dispose: own(g) }; },
  // הפתק של ר׳ זלמן: שלוש שורות בדיו, ומתחתיהן מילה אחת בכתב אחר
  checknote: () => {
    const g = new THREE.Group(), w = 0.34, h = 0.44;
    const tex = canvasTex(256, 332, (q, W, H) => { q.fillStyle = '#f7efd8'; q.fillRect(0, 0, W, H); q.fillStyle = '#b3261e'; q.beginPath(); q.arc(W / 2, 18, 9, 0, 7); q.fill(); ['נבדק', 'נבדק', 'נבדק שוב'].forEach((t, i) => text(q, t, W / 2, 68 + i * 58, 44, '#1d2f55', 800)); q.save(); q.translate(W / 2, H - 52); q.rotate(-0.09); text(q, 'תודה', 0, 0, 50, '#2f6b3a', 600); q.restore(); });
    g.add(at(plane(w, h, tex, { ds: true, r: 0.9, e: 0.18 }), 0, h / 2, 0));
    return { group: g, size: [w, h, 0.01], height: h, flat: true, dispose: own(g) };
  },
  // המסך הדיגיטלי של העירייה: על עגלה, מהבהב 12:00
  digiclock: (o) => {
    const g = new THREE.Group(), bk = mat('#1b1f24', { r: 0.5, m: 0.3 }), wd = mat('#a77c4c', { r: 0.8, m: 0 }), st = mat('#8b9094', { r: 0.4, m: 0.6 }), W = 2.1, H = 0.95, y0 = o.low ? 0.06 : 0.42;
    if (!o.low) { g.add(at(box(2.3, 0.08, 0.8, wd), 0, 0.26, 0)); for (const x of [-0.95, 0.95]) for (const z of [-0.28, 0.28]) { const c = cyl(0.11, 0.06, bk); c.rotation.x = Math.PI / 2; g.add(at(c, x, 0.11, z)); } }
    for (const x of [-0.7, 0.7]) g.add(at(box(0.07, 0.14, 0.5, st), x, y0 - 0.05, 0));
    g.add(at(box(W, H, 0.16, bk), 0, y0 + H / 2, 0));
    const tex = canvasTex(512, 232, (q, w, h) => { q.fillStyle = '#0c0e11'; q.fillRect(0, 0, w, h); text(q, '12:00', w / 2, h * 0.54, 200, '#ff3b22', 900, 'ltr'); });
    const f = plane(W - 0.12, H - 0.1, tex, { r: 0.3, e: 1 }); g.add(at(f, 0, y0 + H / 2, 0.085));
    f.onBeforeRender = () => { f.material.emissiveIntensity = performance.now() % 1100 < 650 ? 1.6 : 0.06; f.material.color.setScalar(f.material.emissiveIntensity > 1 ? 1 : 0.12); };
    if (o.label) { const lb = canvasTex(512, 96, (q, w, h) => { q.fillStyle = '#ffd23f'; q.fillRect(0, 0, w, h); text(q, o.label, w / 2, h / 2, 56, '#22252b', 900); }); g.add(at(plane(1.5, 0.28, lb, { r: 0.8, e: 0.15 }), 0, y0 + H + 0.17, 0.02)); }
    return { group: g, size: [2.3, 1.7, 0.8], height: 1.7, dispose: own(g) };
  },
  // תחנת הקו האחרון: עמוד, שלט משני הצדדים. o.time, o.sub
  laststop: (o) => {
    const g = new THREE.Group(), st = mat('#4c5258', { m: 0.6, r: 0.4 }), w = 0.92, h = 0.74, y = 2.0;
    g.add(at(cyl(0.045, 2.8, st), 0, 1.4, 0)); g.add(at(cyl(0.16, 0.06, st), 0, 0.03, 0));
    const tex = canvasTex(512, 412, (q, W, H) => { q.fillStyle = '#f6f4ec'; q.fillRect(0, 0, W, H); q.fillStyle = '#f2b51d'; q.fillRect(0, 0, W, 118); text(q, 'קו אחרון', W / 2, 62, 78, '#1d232b', 900); text(q, o.time || '22:00', W / 2, 226, 150, '#1d232b', 900, 'ltr'); text(q, o.sub || '', W / 2, 352, 50, '#5b2a1a', 700); q.strokeStyle = '#1d232b'; q.lineWidth = 8; q.strokeRect(4, 4, W - 8, H - 8); });
    g.add(at(box(w + 0.04, h + 0.04, 0.03, st), 0, y + h / 2, 0.06));
    const f = plane(w, h, tex, { r: 0.7, e: 0.22 }); g.add(at(f, 0, y + h / 2, 0.079)); const b = new THREE.Mesh(f.geometry, f.material); b.rotation.y = Math.PI; g.add(at(b, 0, y + h / 2, 0.041));
    return { group: g, size: [w, 2.8, 0.2], height: 2.8, dispose: own(g) };
  },
  // הטופס מלפני ארבע שנים
  busform: (o) => {
    const g = new THREE.Group(), tex = canvasTex(256, 352, (q, W, H) => { q.fillStyle = '#efe5c8'; q.fillRect(0, 0, W, H); text(q, 'טופס בקשה', W / 2, 38, 34, '#22303b', 900); text(q, 'קו אחרון, להזיז ל־22:07', W / 2, 92, 21, '#1d2f55', 700); q.fillStyle = 'rgba(40,50,60,.35)'; for (let i = 0; i < 6; i++) q.fillRect(28, 128 + i * 20, W - 56 - (i % 3) * 26, 4); q.save(); q.translate(W * 0.36, H * 0.79); q.rotate(-0.2); q.strokeStyle = '#2f6b3a'; q.lineWidth = 5; q.strokeRect(-58, -24, 116, 48); text(q, 'אושר', 0, 2, 36, '#2f6b3a', 900); q.restore(); text(q, 'חתימה:', W * 0.8, H * 0.75, 18, '#22303b', 700); q.fillRect(W * 0.62, H * 0.86, W * 0.32, 3); if (o.signed) { q.strokeStyle = '#1d2f55'; q.lineWidth = 4; q.beginPath(); q.moveTo(W * 0.92, H * 0.82); q.bezierCurveTo(W * 0.84, H * 0.72, W * 0.8, H * 0.92, W * 0.74, H * 0.8); q.bezierCurveTo(W * 0.7, H * 0.74, W * 0.68, H * 0.9, W * 0.63, H * 0.8); q.stroke(); } });
    const p = plane(0.24, 0.33, tex, { ds: true, r: 0.9, e: 0.12 }); p.rotation.x = -Math.PI / 2; g.add(at(p, 0, 0.008, 0));
    return { group: g, size: [0.24, 0.02, 0.33], height: 0.02, flat: true, dispose: own(g) };
  },
  // השלט החדש, ביד
  stopsign: (o) => { const g = new THREE.Group(), tex = canvasTex(256, 206, (q, W, H) => { q.fillStyle = '#f6f4ec'; q.fillRect(0, 0, W, H); q.fillStyle = '#f2b51d'; q.fillRect(0, 0, W, 58); text(q, 'קו אחרון', W / 2, 31, 40, '#1d232b', 900); text(q, o.time || '22:07', W / 2, 128, 84, '#1d232b', 900, 'ltr'); }); g.add(at(box(0.48, 0.38, 0.02, mat('#4c5258', { m: 0.5, r: 0.5 })), 0, 0.19, 0)); g.add(at(plane(0.46, 0.36, tex, { r: 0.7, e: 0.15 }), 0, 0.19, 0.012)); return { group: g, size: [0.48, 0.38, 0.04], height: 0.38, dispose: own(g) }; },
});

// ================= האיחור =================
const S = { ctx: null, tween: null, watch: null, held: null }; // held — חפץ אחר בידו של ר׳ זלמן (השלט שהוא חורט)
const tower = (api) => { try { const C = api('city'); return C.clocktower ? C.clocktower() : null; } catch { return null; } };
const flagOf = (k) => { try { return S.ctx.api('missions').flag(k); } catch { return undefined; } };
function applyLate() { const c = S.ctx && tower((id) => S.ctx.api(id)); if (!c || !c.setLate) return; const v = S.tween != null ? S.tween : flagOf(FLAG) === 'out' ? 0 : LATE; if (c.late() !== v) c.setLate(v); }

// ================= חדר המנגנון: מה שמונח שם תמיד =================
// נבנה רק כשהשחקן למעלה (לא נראה מלמטה): הטריז על ציר המחוגים, הפתק על המסגרת, הפטיש והסמרטוט על שולחן העבודה
const ROOM = { on: false, p: {} };
const SPOTS = { wedge: [0.6, 1.592, 0.5, 0.12, 1], note: [0.56, 1.16, -1.43, 1, 0], mallet: [2.95, 0.84, -2.8, 0.3, 1], rag: [2.62, 0.84, -2.86, 0, 1] };
const KIND = { wedge: 'wedge', note: 'checknote', mallet: 'mallet', rag: 'rag' };
function roomShow(E, k, on) {
  const p = ROOM.p[k];
  if (on === !!p) return p;
  const R = E.api('render');
  if (!on) { R.remove(p.group); p.dispose(); delete ROOM.p[k]; return null; }
  const [a, y, b, fa, fb] = SPOTS[k], w = towerW(a, b), f = towerW(a + fa, b + fb), q = makeProp(KIND[k], {});
  q.group.position.set(w[0], MY + y, w[1]); q.group.rotation.y = Math.atan2(f[0] - w[0], f[1] - w[1]);
  q.group.traverse((x) => { x.castShadow = false; x.userData.tcShadowSet = true; });
  R.add(q.group); ROOM.p[k] = q; q.home = q.group.position.clone();
  return q;
}
function roomTick(E, me) {
  const up = Math.hypot(me.x - T.x, me.z - T.z) < 11 && me.y > MY - 6;
  for (const k of Object.keys(SPOTS)) roomShow(E, k, up && !(k === 'wedge' && (flagOf(FLAG) === 'out' || ROOM.hold === 'wedge')) && ROOM.hold !== k);
}
registerMark('clock_room', { tick: (E, w, h, dt, me) => roomTick(E, me), off: (E) => { for (const k of Object.keys(ROOM.p)) roomShow(E, k, false); } });

export const WORLD = {
  init(ctx) { S.ctx = ctx; },
  tick() {
    applyLate();
    // שעון הכיס בידו של ר׳ זלמן, חוץ מהזמן שבו הוא אצל יוסף
    let N, a; try { N = S.ctx.api('npc'); a = S.ctx.api('missions').active(); } catch { return; }
    if (!N || !N.get || !N.hold) return;
    if (!N.get(ZALMAN)) { if (S.watch) S.watch.removeFromParent(); return; }
    const lent = !!(a && a.id === 'ss_clock' && a.index < 6);
    if (!S.watch) S.watch = makeProp('pocketwatch', {}).group;
    if (S.held) return;
    const has = !!S.watch.parent;
    if (!lent && !has) { S.watch.position.set(0, 0, 0); S.watch.rotation.set(Math.PI, 0, 0); N.hold(ZALMAN, S.watch); } else if (lent && has) { N.hold(ZALMAN, null); S.watch.removeFromParent(); }
  },
};

// ================= מקומות =================
function spot(E, q, up) {
  if (!Array.isArray(q)) { const [x, z] = q.w; return { x, z, y: groundY(E, x, z) }; }
  const [x, z] = towerW(q[0], q[1]);
  return { x, z, y: up ? MY : Math.max(Math.abs(q[0]), Math.abs(q[1])) < T.plinth ? FY : groundY(E, x, z) };
}
const headTo = (a, b) => K.headingOf(b.x - a.x, b.z - a.z);
const camPt = (q, up) => { if (q.w) return { x: q.w[0], y: q.w[1], z: q.w[2] }; const [x, z] = towerW(q[0], q[2]); return { x, y: (up ? MY : FY) + q[1], z }; };
const onTower = (p) => Math.hypot(p.x - T.x, p.z - T.z) < 9.2 && p.y > FY - 0.4;
const isUp = (p) => Math.hypot(p.x - T.x, p.z - T.z) < 9.2 && p.y > MY - 0.7;

// המסלול של המדרגות: נקודות [a, h, b] ואורך מצטבר (לשמעון שעולה ויורד בהן)
const PATH = (() => { const P = []; for (const f of towerFlights()) P.push([f.a0, f.h0, f.b0], [f.a1, f.h1, f.b1]); const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); return { P, L, len: L[L.length - 1] }; })();
function pathAt(u) {
  u = clamp(u, 0, PATH.len);
  let i = 1; while (i < PATH.L.length - 1 && PATH.L[i] < u) i++;
  const k = (u - PATH.L[i - 1]) / Math.max(1e-6, PATH.L[i] - PATH.L[i - 1]), p = PATH.P[i - 1], q = PATH.P[i], w = towerW(p[0] + (q[0] - p[0]) * k, p[2] + (q[2] - p[2]) * k);
  return { x: w[0], y: FY + p[1] + (q[1] - p[1]) * k, z: w[1] };
}
// איפה השחקן לאורך המסלול
function pathOf(p) { const h = p.y - FY; let bu = 0, bd = 1e9; for (let u = 0; u <= PATH.len; u += 0.4) { const q = pathAt(u); if (Math.abs(q.y - FY - h) > 0.9) continue; const d = D(p, q); if (d < bd) { bd = d; bu = u; } } return bd < 3 ? bu : h > T.mech - 1 ? PATH.len : 0; }

// ================= דמויות שהסיפור מזיז =================
// WALK: id → { pts: [{x,y,z}], i, speed, h, face, done } — הליכה בגובה מדויק (npc.follow), גם במדרגות
const WALK = new Map(), MINE = new Set();
const npc = (E) => K.npcOf(E);
function ensure(E, id, p, face, look) {
  const N = npc(E);
  if (!N) return null;
  const g = N.get(id);
  if (g) return g;
  if (!N.spawn(id, { x: p.x, y: p.y, z: p.z, heading: face ? headTo(p, face) : 0, look: look || N.lookOf(id) || LOOKS.worker })) return null;
  if (id !== ZALMAN) MINE.add(id);
  return N.get(id);
}
function walk(E, id, pts, face, speed = 1.45, end) {
  const N = npc(E), g = N && N.get(id);
  if (!g) return;
  const w = { E, id, pts, i: 0, speed, x: g.x, y: g.y, z: g.z, h: g.heading, face, end };
  WALK.set(id, w);
  w.t = E.time();
  N.follow(id, () => { const t = E.time(), dt = Math.min(0.1, t - w.t); w.t = t; if (dt > 0 && WALK.get(id) === w) stepWalk(w, dt); return { x: w.x, y: w.y, z: w.z, heading: w.h, state: w.i < w.pts.length ? 'walk' : 'stand', speed: w.speed }; }); // צעדי המשחק, לא פריימים
}
function stepWalk(w, dt) {
  const N = npc(w.E);
  if (!N || !N.get(w.id)) { WALK.delete(w.id); return; }
  let m = w.speed * dt;
  while (m > 0 && w.i < w.pts.length) {
    const q = w.pts[w.i], dx = q.x - w.x, dz = q.z - w.z, d = Math.hypot(dx, dz);
    if (d > 0.05) { const h = K.headingOf(dx, dz); w.h += clamp(K.wrap(h - w.h), -6 * dt, 6 * dt); }
    if (d <= m) { w.x = q.x; w.y = q.y; w.z = q.z; w.i++; m -= d; } else { const k = m / d; w.x += dx * k; w.y += (q.y - w.y) * k; w.z += dz * k; m = 0; }
  }
  if (w.i < w.pts.length) return;
  if (w.face) { const e = K.wrap(headTo(w, w.face) - w.h); w.h += clamp(e, -4 * dt, 4 * dt); if (Math.abs(e) > 0.03) return; }
  WALK.delete(w.id); N.follow(w.id, null);
  if (w.end) w.end();
}
const walking = (id) => WALK.has(id);
function drop(E, id) { const N = npc(E); WALK.delete(id); MINE.delete(id); if (N && N.get(id)) { try { N.follow(id, null); } catch { /* */ } N.despawn(id); } }
// מחדר המנגנון אל המדרגות ולמטה, ואז נעלם
const CORNER = [[1.5, -2.45], [-2.85, -2.85]];
function leaveDown(E, id) {
  const pts = CORNER.map((q) => spot(E, q, true)); for (let u = PATH.len - 1; u > 6; u -= 0.7) pts.push(pathAt(u));
  walk(E, id, pts, null, 1.9, () => drop(E, id));
}

// ================= מצלמה, שליטה =================
const cutTo = (E, s, sh, o = {}) => { if (!sh) return; const f = camPt(sh.from, s.up), l = camPt(sh.look, s.up); K.player(E).cameraCut({ x: f.x, y: f.y, z: f.z, lx: l.x, ly: l.y, lz: l.z, fov: sh.fov || 48, duration: 120, then: 'back', hard: o.hard !== false }); };
const camBack = (E) => K.player(E).cameraCut(null);
function hold(E, st, on) { if (!!st.locked === on) return; st.locked = on; K.lock(E, on); cine(on); if (!on) { E.lockMark(false); camBack(E); } }
const rest = (E) => { const c = K.cur(), h = c && c.hand; if (h) K.setPose(E, K.carryPose(h.P || {}, h), { prop: h.group }); else K.setPose(E, null, { prop: null }); };

// ================= קטעים מצולמים =================
// כל קטע: { dur, tick(c, t, dt) }, c: { M, s, st, E, mem }. נעים לפי זמן, השליטה נעולה
const once = (c, k, ok, fn) => { if (ok && !c.mem[k]) { c.mem[k] = true; fn(); } };
const setTod = (E, h) => { try { E.api('core').setTime(((h % 24) + 24) % 24); } catch { /* */ } };
const lineAt = (c, id) => { const l = (c.a.say || []).filter((x) => x.at === id && condOk(x.if)); if (l.length) { c.E.say(c.M, { kind: 'scene', lines: l }); c.st.talk = { a: {}, fx: true, id: null, cams: Object.fromEntries(l.map((x) => [x.id, x.cam])) }; } };
const DIAL = { from: [20, 21, -7], look: [4.7, 28.2, 0], fov: 26 }; // הלוח המזרחי, מהכיכר
const FX = {
  // מחכים במרפסת: השעות עוברות על הגלגלים, ואז שמעון עולה
  wait: {
    dur: 15.5,
    tick(c, t) {
      const { E, s, mem } = c;
      once(c, 'cam0', true, () => { cutTo(E, s, { from: [2.9, 1.5, 2.2], look: [-0.4, 2.7, -0.2], fov: 62 }); mem.h0 = E.tod(); mem.h1 = mem.h0 > 17.3 ? mem.h0 + 0.12 : 17.38; });
      if (t < 3.6) setTod(E, mem.h0 + (mem.h1 - mem.h0) * ease(t / 3.5));
      once(c, 'come', t > 3.4, () => { drop(E, SHIMON); const p = pathAt(PATH.len - 3.4); ensure(E, SHIMON, p, pathAt(PATH.len)); cutTo(E, s, { from: [3.0, 1.85, -1.5], look: [-2.8, 0.7, -2.8], fov: 50 }); walk(E, SHIMON, [pathAt(PATH.len - 1.6), pathAt(PATH.len), spot(E, [-2.85, -2.85], true), spot(E, [0.4, -2.55], true), spot(E, [1.55, -1.9], true), spot(E, [1.62, 0.42], true)], spot(E, [0.4, 0.42], true), 1.35); });
      once(c, 'a', t > 4.4, () => lineAt(c, 'a'));
      once(c, 'cam2', t > 9.4, () => cutTo(E, s, { from: [2.75, 1.75, 1.75], look: [0.9, 1.45, 0.3], fov: 46 }));
      once(c, 'b', t > 10.6, () => lineAt(c, 'b'));
      const N = npc(E);
      once(c, 'work', t > 11 && !walking(SHIMON), () => N.gesture && N.gesture(SHIMON, 'work', 3));
      for (const q of [12, 12.6, 13.4]) once(c, 'k' + q, t > q, () => E.play('place'));
      const w = ROOM.p.wedge; if (w && t > 11.6 && t < 14.5) w.group.position.y = w.home.y + 0.012 * Math.max(0, Math.sin((t - 11.6) * 9));
    },
  },
  // הטריז יוצא: הגלגלים רצים, ובחוץ המחוגים מדלגים שבע דקות
  pull: {
    dur: 8.2,
    tick(c, t) {
      const { E, s, mem } = c, w = ROOM.p.wedge;
      once(c, 'cam', true, () => { mem.h0 = E.tod(); mem.h1 = Math.max(17.75, mem.h0 + 0.02); S.tween = LATE; cutTo(E, s, { from: [2.05, 1.95, 1.3], look: [0.55, 1.5, 0.35], fov: 44 }); K.setPose(E, 'reach', { prop: null }); });
      if (w && t < 1.3) { const k = ease((t - 0.4) / 0.8), o = towerW(T.H, 0); w.group.position.set(w.home.x + (o[0] - T.x) * 0.075 * k, w.home.y + 0.03 * Math.sin(k * 3), w.home.z + (o[1] - T.z) * 0.075 * k); }
      once(c, 'out', t > 1.3, () => { ROOM.hold = 'wedge'; roomShow(E, 'wedge', false); E.play('clank'); giveHand(E, { kind: 'wedge', label: 'הטריז', small: true }); });
      once(c, 'gears', t > 1.5, () => cutTo(E, s, { from: [2.9, 1.5, 2.2], look: [-0.4, 2.5, -0.2], fov: 60 }));
      once(c, 'dial', t > 3.1, () => cutTo(E, { up: false }, DIAL));
      if (t > 1.5) { const k = ease((t - 1.5) / 5); S.tween = LATE * (1 - k); applyLate(); setTod(E, mem.h0 + (mem.h1 - mem.h0) * k); }
      for (const q of [1.7, 2.1, 2.5, 3.4, 4.2, 5, 5.8]) once(c, 'n' + q, t > q, () => E.play('click'));
      once(c, 'bell', t > 6.6, () => { const k = tower((id) => E.api(id)); if (k && k.chime) k.chime(); });
    },
    end() { S.tween = null; ROOM.hold = null; },
  },
  // הלילה: מנקים יוצאים מהמגדל, והאוטובוס האחרון
  lastbus: {
    dur: 23,
    tick(c, t, dt) {
      const { E, mem, st } = c, out = flagOf(FLAG) === 'out', N = npc(E), A = E.api, STOP = c.s.stop;
      once(c, 'go', true, () => {
        mem.h0 = E.tod(); mem.d = ((22.09 - mem.h0 + 24) % 24); 
        cutTo(E, { up: false }, { ...DIAL, fov: 30 }); void out;
        try { mem.bus = A('vehicles').spawn('bus', { x: STOP.bus[0], z: STOP.bus[1], heading: STOP.bus[2] }, { driver: 'none', color: 0x1f8a70 }); } catch { mem.bus = null; }
      });
      if (t < 4) setTod(E, mem.h0 + mem.d * ease(t / 3.8)); else setTod(E, 22.09 + 0.05 * clamp((t - 4) / 17, 0, 1));
      // אחד עשר, ושמעון. נבנים אחד אחד בזמן שהשעון רץ, ואז הולכים אל הדלת בשורה
      for (let n = 0; n < CREWN; n++) {
        const id = 'ss_clock_w' + n, u = (t - 3.6) * 1.45 + STOP.lead - n * 0.95 - [0, 0.3, -0.15, 0.2, -0.25, 0.1][n % 6], key = 'p' + n;
        if (mem[key] === 0) continue;
        if (!mem[key]) { if (t < 0.3 + n * 0.25) continue; const o = mem[key] = { x: STOP.way[0][0], z: STOP.way[0][1], y: FY - 30, heading: 0, state: 'walk', speed: 1.4 }; ensure(E, id, o, null, CREW[n % CREW.length]); N.follow(id, () => o); }
        const o = mem[key], p = wayAt(STOP.way, Math.max(0, u));
        const sd = [0.32, -0.3, 0.12, -0.38, 0.36, -0.1][n % 6] * clamp((p.len - u) / 3, 0, 1); o.x = p.x + Math.cos(p.h) * sd; o.z = p.z + Math.sin(p.h) * sd; o.heading = p.h; o.y = u < 0 ? FY - 30 : groundY(E, p.x, p.z);
        if (u >= p.len) { mem[key] = 0; drop(E, id); E.play('step'); }
      }
      once(c, 'wide', t > 3.9, () => cutTo(E, { up: false }, STOP.wide));
      once(c, 'door', t > 8.8, () => { cutTo(E, { up: false }, STOP.door); N.gesture && N.gesture(SHIMON, 'count', 5); });
      once(c, 'a', t > 11.6, () => lineAt(c, 'a'));
      once(c, 'up', t > 15.6, () => walk(E, SHIMON, STOP.way.slice(-1).map((q) => spot(E, { w: q })), null, 1.5, () => drop(E, SHIMON)));
      once(c, 'b', t > 17.2, () => lineAt(c, 'b'));
      if (mem.bus && t > 17.4) { try { A('vehicles').setControls(mem.bus, { throttle: 0.55 }); } catch { /* */ } }
      void st; void dt;
    },
    end(c) { if (c.mem.bus) { try { c.E.api('vehicles').despawn(c.mem.bus); } catch { /* */ } } for (let i = 0; i < CREWN; i++) drop(c.E, 'ss_clock_w' + i); drop(c.E, SHIMON); drop(c.E, ZALMAN); /* בחושך: הסימן שבעולם מעמיד אותם במקום הקבוע שלהם */ const U = c.E.api('ui'); U.fade(true, 10); setTimeout(() => U.fade(false, 700), 250); },
  },
};
const CREWN = 11;
const uni = { ...LOOKS.worker, outfit: { top: 'overalls', shirt: '#dfe6ea', main: '#2d6f8e', trousers: '#2d6f8e', shoes: '#22252a' }, accessories: ['kippah'] };
const CREW = [uni, { ...uni, height: 1.7, age: 52, hair: { style: 'receding', color: '#8a8580' }, beard: { style: 'full', color: '#8a8580' } }, { ...uni, height: 1.75, age: 26, skin: '#d9a982', beard: undefined }, { ...uni, height: 1.83, age: 44, skin: '#8d5f42' }, { ...uni, height: 1.68, age: 60, hair: { style: 'short', color: '#d4d1cb' }, beard: { style: 'short', color: '#d4d1cb' }, build: { width: 1.08, belly: 0.4 } }, { ...uni, height: 1.78, age: 33, skin: '#c48a64' }];
function wayAt(W, u) {
  let L = 0; const len = W.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - W[i - 1][0], p[1] - W[i - 1][1]) : 0), 0);
  for (let i = 1; i < W.length; i++) { const a = W[i - 1], b = W[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (u <= L + d || i === W.length - 1) { const k = clamp((u - L) / d, 0, 1); return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, h: K.headingOf(b[0] - a[0], b[1] - a[1]), len }; } L += d; }
  return { x: W[0][0], z: W[0][1], h: 0, len };
}

// ================= השלב =================
function open(s, st) { // כמו ב-act_room.js: הפעולה הבאה, או קבוצה (group / pick)
  const A = s.acts || [], out = [];
  for (let i = 0; i < A.length; i++) {
    const a = A[i];
    if (st.done.has(i) || (!out.length && !condOk(a.if))) continue;
    if (!out.length) { out.push(i); if (!a.group && !a.pick) return out; continue; }
    const f = A[out[0]];
    if (a.group ? a.group !== f.group : !a.pick || !f.pick || a.pick.split('=')[0] !== f.pick.split('=')[0]) break;
    if (condOk(a.if)) out.push(i);
  }
  return out;
}
const setFlag = (M, E, k, v) => E.setFlag(k.startsWith('ss_') ? k : M.id + '.' + k, v);
function marks(E, s, st, on) {
  const c = K.rt(E), w = on ? st.win.filter((i) => !s.acts[i].auto) : [];
  while (st.mk.length < w.length) { const m = markerMesh(); c.root.add(m.group); st.mk.push(m); }
  st.mk.forEach((m, k) => {
    const i = w[k]; m.group.visible = i != null; if (i == null) return;
    const p = spot(E, s.acts[i].at, s.up), q = 1 + Math.sin(st.t * 4) * 0.08;
    m.group.position.set(p.x, p.y + 0.02, p.z); m.arrow.position.set(0, 1.0 + Math.sin(st.t * 3.2) * 0.07, 0); m.arrow.rotation.y = st.t * 1.6; m.ring.scale.set(q, q, q);
  });
}
function people(E, s) {
  for (const q of s.people || []) {
    if (!condOk(q.if)) continue;
    const p = spot(E, q.from || q.at, s.up), f = q.face && spot(E, q.face, s.up), g = npc(E) && npc(E).get(q.char);
    if (!g) { if (ensure(E, q.char, p, f) && q.from) walk(E, q.char, [spot(E, q.at, s.up)], f); } else if (!walking(q.char) && (D(g, p) > 1.2 || Math.abs(g.y - p.y) > 1)) { const a = spot(E, q.at, s.up); if (D(g, a) < 32 && Math.abs(g.y - a.y) < 1) walk(E, q.char, [a], f); else { const w = { x: a.x, y: a.y, z: a.z, heading: f ? headTo(a, f) : 0 }; npc(E).follow(q.char, () => w); setTimeout(() => { const N = npc(E); if (N && N.get(q.char) && !walking(q.char)) N.follow(q.char, null); }, 400); } }
  }
}
function run(M, s, st, E, i) {
  if (st.busy != null || st.done.has(i)) return;
  const a = s.acts[i], f = a.face && spot(E, a.face, s.up);
  st.busy = i; st.auto = 0; marks(E, s, st, false);
  for (const g of list(a.gesture)) { const N = npc(E); if (N && N.gesture) N.gesture(g.char, g.kind, g.sec || 2.5); }
  if (a.at && (!a.auto || a.stand)) { hold(E, st, true); const p = spot(E, a.at, s.up); K.faceTo(E, f || p, D(here(E), p) < 3 ? p : undefined); }
  E.stepChanged(M);
  const talk = () => { effects(M, s, st, E, a); speak(M, s, st, E, a); };
  if (a.summon) { // מישהו מגיע בהליכה, ורק אז מדברים
    const q = a.summon, to = spot(E, q.at, s.up), from = spot(E, q.from, s.up), f1 = q.face && spot(E, q.face, s.up);
    hold(E, st, true); rest(E); drop(E, q.char); ensure(E, q.char, from, to); walk(E, q.char, [to], f1, 1.7);
    K.player(E).cameraCut(null); st.come = { id: q.char, t: 0, then: talk }; return;
  }
  const fx = () => { if (a.fx && FX[a.fx]) { hold(E, st, true); st.fx = { F: FX[a.fx], t: 0, c: { M, s, st, E, a, mem: {} }, then: talk }; } else talk(); };
  if (a.npcHold) { const N = npc(E), q = makeProp(a.npcHold.prop.kind, a.npcHold.prop); q.group.position.set(0, -0.02, 0.02); q.group.rotation.set(Math.PI, 0, 0); S.watch && S.watch.removeFromParent(); N.hold(a.npcHold.char, q.group); S.held = q; st.unhold = () => { N.hold(a.npcHold.char, null); q.dispose(); S.held = null; st.unhold = null; }; }
  if (a.sec) {
    hold(E, st, true);
    if (a.tool) giveHand(E, { ...a.tool, small: true });
    const h = K.cur() && K.cur().hand;
    if (a.pose !== null) K.setPose(E, a.pose || 'work', { prop: (a.tool || a.withHand) && h ? h.group : null });
    if (a.shot) cutTo(E, s, a.shot);
    if (a.sfx) E.play(a.sfx);
    st.work = { t: 0, bt: 0, a, then: () => { if (st.unhold) st.unhold(); if (a.tool && !a.keep) dropHand(E); rest(E); fx(); } };
  } else { if (a.sfx) E.play(a.sfx); if (a.pose) K.setPose(E, a.pose, { prop: null }); fx(); }
}
function effects(M, s, st, E, a) {
  if (a.hand) giveHand(E, a.hand);
  if (a.empty) dropHand(E);
  if (a.pick) { const [k, v] = a.pick.split('='); setFlag(M, E, k, v); E.emit('side:choice', { id: M.id, step: s.id, choice: v }); }
  if (typeof a.flag === 'string') setFlag(M, E, a.flag, true); else for (const [k, v] of Object.entries(a.flag || {})) setFlag(M, E, k, v);
  for (const g of list(a.go)) walk(E, g.char, list(g.via).concat([g.at]).map((q) => spot(E, q, s.up)), g.face && spot(E, g.face, s.up), g.speed);
  if (a.leave) leaveDown(E, a.leave);
  applyLate();
}
function speak(M, s, st, E, a) {
  const L = (a.lines || []).filter((l) => condOk(l.if));
  if (!L.length) return finish(M, s, st, E);
  hold(E, st, true); rest(E);
  st.talk = { a, id: null, cams: Object.fromEntries(L.map((l) => [l.id, l.cam])) };
  if (a.shot) cutTo(E, s, a.shot);
  let fired = false;
  const then = () => { if (fired || st.gone) return; fired = true; st.speaking = null; st.talk = null; hush(E, st); finish(M, s, st, E); };
  st.speaking = then;
  E.say(M, { kind: 'scene', lines: L }, then);
}
const hush = (E, st) => { const N = npc(E); if (N) for (const id of st.said || []) if (N.get(id)) { N.talk(id, false); N.lookAt(id, null); } st.said = null; };
function talkTick(E, s, st) {
  const c = E.speaking(), Q = st.talk;
  if (!Q || !c || c.id === Q.id) return;
  Q.id = c.id;
  const N = npc(E), me = here(E), g = N && N.get(c.char);
  hush(E, st); st.said = new Set();
  if (g && !walking(c.char)) { N.talk(c.char, true); N.lookAt(c.char, me.x, me.y + 1.6, me.z); st.said.add(c.char); }
  for (const [x, y] of Object.entries(Q.a.toward || {})) { const u = N && N.get(x), v = N && N.get(y); if (u && v && !walking(x)) { N.lookAt(x, v.x, v.y + 1.6, v.z); st.said.add(x); } }
  const nm = Q.cams && Q.cams[c.id], sh = nm && s.shots && s.shots[nm];
  if (sh) { cutTo(E, s, sh); Q.wide = true; return; }
  if (Q.fx || (Q.a.shot && !Q.wide)) return;
  if (Q.a.shot) { cutTo(E, s, Q.a.shot); Q.wide = false; return; }
  if (g) Q.other = g; const o = Q.other;
  if (!o || Math.abs(o.y - me.y) > 2 || D(o, me) > 7 || D(o, me) < 0.4) return;
  // מעל הכתף של מי שמקשיב
  const d = D(o, me), ux = (o.x - me.x) / d, uz = (o.z - me.z) / d, sx = -uz, sz = ux, y = me.y;
  const q = c.char === 'yosef' ? { f: [o.x - ux * 0.1 + sx * 0.8, o.z - uz * 0.1 + sz * 0.8], l: me } : { f: [me.x - ux * 0.35 + sx * 0.66, me.z - uz * 0.35 + sz * 0.66], l: o };
  K.player(E).cameraCut({ x: q.f[0], y: y + 1.68, z: q.f[1], lx: q.l.x, ly: q.l.y + 1.5, lz: q.l.z, fov: 42, duration: 120, then: 'back', hard: true });
}
function finish(M, s, st, E) {
  const i = st.busy;
  st.done.add(i);
  if (s.acts[i].emptyAfter) dropHand(E);
  if (s.acts[i].pick) for (const k of st.win) st.done.add(k);
  st.busy = null; st.win = open(s, st);
  if (!st.win.length || !s.acts[st.win[0]].auto) { hold(E, st, false); rest(E); }
  E.stepChanged(M);
}

// אל העירייה (90 מ') הולכים ברגל עם שמעון: בלי "חזור לרכב". מי שבכל זאת נוסע — יורד ליד הדלת
export const HOOKS = {
  'ss_clock.s7': { enter(M, s, st, E) {
    Object.defineProperty(st, 'req', { configurable: true, enumerable: false, get() { const p = E.pos(); if (!p.vid) return null; let d = null; try { d = E.api('city').rooms().door(s.room); } catch { /* */ } return d && D(p, d) < 26 ? { foot: true, target: { x: d.x, z: d.z, radius: 15, label: s.name } } : null; } });
  } },
};
export const HANDLERS = {
  clock: {
    wantsInteract: () => true,
    enter(M, s, st, E) {
      st.done = new Set(); st.win = open(s, st); st.busy = null; st.t = 0; st.mk = []; st.way = new Set(); st.locked = false; st.top = -1;
      // ברכב, קרוב — יורדים. מרחוק מותר גם ללכת וגם לנסוע
      Object.defineProperty(st, 'req', { configurable: true, enumerable: false, get() { const p = E.pos(); if (!p.vid) return null; const a = s.acts[st.win[0] ?? 0], q = spot(E, a.at || [9, 0], false); return D(p, q) < 34 ? { foot: true, target: { x: q.x, z: q.z, radius: 15, label: '' } } : null; } });
      if (s.hand && !(K.cur() && K.cur().hand)) giveHand(E, s.hand);
      people(E, s);
      E.stepChanged(M);
    },
    tick(M, s, st, E, dt) {
      st.t += dt;
      const p = here(E);
      if (st.locked) E.lockMark(true);
      if ((st.pt = (st.pt || 0) + dt) > 1) { st.pt = 0; if (st.busy == null && !st.fx) for (const q of s.people || []) if (condOk(q.if) && !npc(E).get(q.char)) people(E, s); }
      // שורות לפי הגובה, בזמן שהולכים במדרגות
      if (onTower(p) && !p.vid) for (const w of s.way || []) { const h = p.y - FY; if (st.way.has(w) || !condOk(w.if) || E.busy(M) || st.busy != null || (w.h != null ? h < w.h || h > w.h + 5 : h > w.under || h < w.under - 5)) continue; st.way.add(w); E.say(M, { kind: 'scene', lines: w.lines }); break; }
      if (s.escort) escort(E, s, st, p, dt);
      if (st.talk) talkTick(E, s, st);
      if (st.come) { const q = st.come; q.t += dt; if (q.t > 9 || !walking(q.id)) { st.come = null; q.then(); } return null; }
      if (st.fx) { const q = st.fx; q.t += dt; q.F.tick(q.c, q.t, dt); if (q.t >= q.F.dur && !(E.busy(M) && q.t < q.F.dur + 8)) { st.fx = null; st.talk = null; hush(E, st); if (q.F.end) q.F.end(q.c); q.then(); } return null; }
      if (st.work) {
        const w = st.work, a = w.a; w.t += dt;
        if (a.beat && (w.bt += dt) > a.beat) { w.bt = 0; E.play(a.sfx); }
        K.showBar({ label: a.doing || a.text + '…', k: Math.min(1, w.t / a.sec), hint: '' });
        if (w.t >= a.sec) { st.work = null; K.showBar(null); w.then(); }
        return null;
      }
      if (st.busy != null) return null;
      st.win = open(s, st);
      if (!st.win.length) return 'done';
      const below = s.up && !isUp(p);
      if (below) { const n = Math.floor(clamp((p.y - FY) / T.mech, 0, 1) * 13); if (n !== st.top) { st.top = n; E.stepChanged(M); } marks(E, s, st, false); st.near = null; return null; }
      if (st.top >= 0) { st.top = -1; E.stepChanged(M); }
      marks(E, s, st, true);
      const a = s.acts[st.win[0]];
      if (a.auto) {
        const q = a.at && spot(E, a.at, s.up), close = !q || (D(p, q) < (a.r || 2.6) && Math.abs(p.y - q.y) < 2 && !p.vid);
        if (close) st.wt = (st.wt || 0) + dt;
        // מי שצריך להיות כאן (wait) — מחכים לו, אבל לא יותר מ-9 שניות
        const late = list(a.wait).some((id) => { const g = npc(E) && npc(E).get(id); return walking(id) || (g && s.meet && D(g, spot(E, s.meet, s.up)) > 2); });
        if (close && (!late || st.wt > 9) && !E.busy(M) && (st.auto = (st.auto || 0) + dt) > 0.4) run(M, s, st, E, st.win[0]);
        return null;
      }
      const n = p.vid ? null : nearest(E, s, st, p);
      if (n !== st.near) { st.near = n; E.stepChanged(M); }
      return null;
    },
    interact(M, s, st, E) {
      if (st.busy != null || (s.up && !isUp(here(E)))) return false;
      const n = here(E).vid ? null : nearest(E, s, st, here(E));
      if (n == null) return false;
      run(M, s, st, E, n);
      return true;
    },
    skip(M, s, st, E) { if (!st.speaking) return !!(st.fx || st.work || st.come); const f = st.speaking; f(); E.hush(M); return true; },
    manual(M, s, st, E, name, payload) {
      if (name !== 'choose' || st.busy != null || (s.up && !isUp(here(E)))) return false;
      const k = st.win.find((i) => (s.acts[i].pick || '').endsWith('=' + payload));
      if (k == null) return false;
      run(M, s, st, E, k); return true;
    },
    objective(M, s, st, E) {
      const p = here(E);
      if (s.up && !isUp(p)) return !onTower(p) ? (D(p, { x: T.x, z: T.z }) > 40 ? 'חזור אל מגדל השעון' : 'היכנס למגדל השעון') : p.y > FY + 1.5 ? `עלה במדרגות: ${Math.round(((p.y - FY) / T.mech) * 130)} מתוך 130` : 'עלה במדרגות אל חדר המנגנון';
      if (st.busy != null) { const a = s.acts[st.busy]; return a.hint || a.text || s.hint; }
      if (st.near != null) return `${KEY()} — ${s.acts[st.near].text}`;
      const a = s.acts[st.win[0]];
      return (a && a.hint) || s.hint;
    },
    target(M, s, st, E) {
      const p = here(E);
      if (st.busy != null) return null;
      if (s.up) { if (isUp(p)) return null; const q = towerW(...(onTower(p) ? (p.y < FY + 0.6 ? [2.6, 2.6] : null) || [0, 0] : [6.6, 0])); return onTower(p) && p.y > FY + 0.6 ? null : { x: q[0], z: q[1], radius: 1.4, label: onTower(p) ? 'המדרגות' : 'מגדל השעון' }; }
      const a = s.acts[st.win[0]]; if (!a || !a.at) return null;
      const q = spot(E, a.at, false);
      if (p.y > FY + 1) return null; // עוד במדרגות
      return D(p, q) < 1.2 ? null : { x: q.x, z: q.z, radius: a.auto ? 2 : 1.3, label: a.label || '' };
    },
    save: (st) => ({ done: [...st.done] }),
    restore(M, s, st, E, d) { st.done = new Set((d && d.done) || []); st.win = open(s, st); },
    repair: () => true,
    exit(M, s, st, E) {
      st.gone = true;
      if (st.unhold) st.unhold();
      if (st.fx && st.fx.F.end) st.fx.F.end(st.fx.c);
      st.fx = null; st.work = null; S.tween = null; ROOM.hold = null; K.showBar(null);
      hush(E, st);
      for (const m of st.mk) m.dispose();
      const c = K.cur(); if (st.locked) { hold(E, st, false); if (c) rest(E); }
      // מי שהשלב הבא לא צריך: יורד לבד מהמגדל, או נעלם כשמתרחקים
      const n = M.def.steps.slice(M.index + 1).find((x) => condOk(x.if)), keep = new Set(((n && n.type === 'clock' && n.people) || []).map((x) => x.char).concat(n && n.escort ? [n.escort] : []));
      for (const id of [...MINE]) if (s.exitTo && s.exitTo[id]) walk(E, id, s.exitTo[id].map((q) => spot(E, q, false)), null, 1.9, () => drop(E, id)); else if (!keep.has(id) && !walking(id)) { const g = npc(E) && npc(E).get(id); if (g && g.y > MY - 1 && isUp(here(E))) leaveDown(E, id); else drop(E, id); }
    },
    // לבדיקות (side_play.mjs): מה הצעד הבא, ולאן קופצים (goto — גם גובה)
    botState(s, st) {
      const E = K.cur() && K.cur().E, i = st.win[0], a = s.acts[i];
      const q = E && a ? spot(E, a.at || (s.up ? [2.6, 1.2] : [8, 0]), s.up) : null;
      return { in: true, over: false, busy: st.busy != null, ask: false, speaking: !!st.speaking, room: 'clocktower', ids: [], picks: st.win.map((k) => s.acts[k].pick || null), goto: q && { x: q.x, y: q.y, z: q.z } };
    },
  },
};
function nearest(E, s, st, p) {
  let b = null, bd = 1e9;
  for (const i of st.win) { const a = s.acts[i]; if (a.auto) continue; const q = spot(E, a.at, s.up), d = D(p, q); if (Math.abs(p.y - q.y) < 1.4 && d < bd && d < (a.r || 1.25)) { bd = d; b = i; } }
  return b;
}
// שמעון יורד במדרגות מאחורי יוסף, ובחוץ הולך אחריו
function escort(E, s, st, p) {
  const id = s.escort, N = npc(E); if (!N) return;
  if ((st.et = (st.et || 0) + 1) % 20) return;
  const g = N.get(id);
  if (!g) { const u = pathOf(p), q = onTower(p) ? pathAt(u + 1.8) : { x: p.x + 1.6, y: p.y, z: p.z + 1 }; ensure(E, id, q, p); return; }
  if (st.busy != null && !st.fx) return;
  const inside = onTower(p);
  if (g.y > FY + 0.5) {
    // יורד אחרי יוסף: המסלול מתארך בקצה ככל שיוסף מתקדם, ולא נבנה מחדש באמצע ההליכה
    const up = isUp(p) ? PATH.len - 0.2 : inside ? pathOf(p) + 1.7 : 0, far = D(g, p) > 6 || Math.abs(g.y - p.y) > 3;
    let w = WALK.get(id);
    if (!w || w.tail == null) {
      const top = g.y > MY - 0.3, [a] = local(g.x, g.z), ug = top ? PATH.len : pathOf(g);
      if (ug - up < 0.5) return;
      walk(E, id, top ? (a > 0.4 ? [spot(E, [1.5, -2.45], true)] : []).concat([spot(E, [-2.7, -2.85], true)]) : [pathAt(ug)], null, 1.7);
      w = WALK.get(id); if (!w) return; w.tail = ug;
    }
    w.speed = far ? 2.9 : 1.7;
    while (w.tail > up + 0.3) { w.tail = Math.max(up, w.tail - 0.7); w.pts.push(pathAt(w.tail)); }
    if (up <= 0 && !w.out) { w.out = true; w.pts.push(spot(E, [2.4, 1.2], false)); }
  } else if (!walking(id) && s.meet && !(D(g, spot(E, s.meet, false)) < 0.6)) walk(E, id, (inside || onTower(g) ? [spot(E, [2.6, 0], false), spot(E, [5.2, 0], false)].filter((q) => onTower(g)) : []).concat([spot(E, s.meet, false)]), spot(E, s.meetFace || [9, 0], false), 1.7);
}
