// המלגזה: כלי שהשחקן נוהג בו באמת — המחסן (warehouse.js), וגם הנמל (מכונה 82) יכול להשתמש בו כמו שהוא.
// במשחק הקודם: LV-FK-01 (014: 3.6×1.3 מ'), 14 קמ"ש קדימה ו-3.2 מ/ש לאחור (028 updateCar), F להרים ולהניח (040 forkliftMissionAction).
//
//   const K = depotKit(['41', …]);                          // depot_kit.js — החומר, האטלס והתוויות (מי שיצר — משחרר)
//   const fk = createForklift(E, { K, x, z, heading, site, bounds, onEvent });
//     E — עזרי המשימה (api, pos, play…). site — מה שיש סביב: { root: הקבוצה בסצנה שהמשטחים חוזרים אליה בהנחה, ground: y, pallets: [pallet()], nooks: [], solids: [] }
//       nooks:  [{ id, x, y, z, h (כיוון המלגזה מול התא), label, kind: 'rack'|'deck', pal: null }] — מקום להניח (y — גובה הרצפה שלו בעולם)
//       solids: [{ x, z, h, hw, hl, y0, y1 }] — מה שהשיניים והמטען לא עוברים דרכו (קורות, עמודים, משטח המשאית). גבהים בעולם
//     bounds — { x0, x1, z0, z1 }: המלגזה לא יוצאת מהחצר · onEvent(type, e): 'lift' {pal} · 'place' {pal, nook|null} · 'bump' {v} · 'refuse' {why}
//     lift — כמה המשטח המצויר גבוה מקרקע הפיזיקה (רציף הנמל: 0.07); site.ground כולל אותו
//   fk.vid — הרכב (נכנסים ויוצאים ב-E כמו בכל רכב; השחקן באמת יושב עליה) · fk.load — המשטח שעל השיניים, או null · fk.forkY — גובה השיניים מהקרקע
//   fk.step(dt)   — בכל צעד משימה. fk.hint() → { text, ok } — מה F יעשה עכשיו (להציג על המסך) · fk.press() — F
//   fk.dispose()  — מוריד את הנהג, מוחק את הרכב ואת המודל (המשטחים שייכים ל-site)
// איך זה בנוי: רכב קטן רגיל (מוסתר) נותן כניסה/יציאה, מצלמה, קול, פנסים והתנגשות עם קירות; vehicles.setRig מחליף את הנהיגה שלו:
// הגלגלים הקדמיים קבועים והאחוריים פונים — הזנב מתנדנד החוצה, כמו במלגזה אמיתית. המודל (6 קריאות ציור) מצויר במקומו.
import * as THREE from 'three';
import { addFx, removeFx, sceneGroup } from '../fx.js';
import { PAL, putPallet } from './depot_kit.js';

const V_FWD = 3.9, V_LOAD = 2.9, V_REV = 3.2, V_HIGH = 1.3; // מ/ש
const WB = 1.5, FRONT = 0.72, STEER = 1.12; // בין הסרנים; הסרן הקדמי לפני המרכז; זווית מרבית של הגלגלים האחוריים
const LOAD_Z = 1.84, TIP = 2.4, PLATE = 1.27; // מרכז המטען, קצה השיניים והמסעד — לפני המרכז
const LOW = 0.07, CARRY = 0.3, DROP = PAL.pocket, OVER = 0.17; // גובה השיניים: נמוך, נסיעה עם מטען, כשהמשטח על הרצפה; כמה מעל המדף
const LAT = 0.36, ANG = 0.34;
const HIDDEN = 'micro';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const quarter = (a) => wrap(a - Math.round(a / (Math.PI / 2)) * (Math.PI / 2)); // הסטייה מהזווית הישרה הקרובה

// ---------- המודל ----------
const C = { body: '#f3a51c', dark: '#24272c', cw: '#343a41', steel: '#9aa3ab', seat: '#17191c', tire: '#1b1c1e', rim: '#e9edf0', red: '#c92f2a' };
function xcyl(g, r, w, n, col, o = {}) { // גליל שוכב לרוחב (ציר X): r רדיוס, w רוחב, סביב (x, y, z)
  const { x = 0, y = 0, z = 0, cap = col, ao = 1 } = o, P = (i, s, q = r) => { const t = (i / n) * Math.PI * 2; return [x + s * w / 2, y + Math.cos(t) * q, z + Math.sin(t) * q]; };
  for (let i = 0; i < n; i++) {
    const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2, N0 = [0, Math.cos(t0), Math.sin(t0)], N1 = [0, Math.cos(t1), Math.sin(t1)], f = [N0, N1].map((q) => ao * (0.78 + 0.22 * q[1]));
    g.quad(P(i + 1, -1), P(i + 1, 1), P(i, 1), P(i, -1), { col, n: [N1, N1, N0, N0], f: [f[1], f[1], f[0], f[0]], cell: o.cell });
    for (const s of [1, -1]) { const c = [x + s * w / 2, y, z]; g.quad(c, s > 0 ? P(i, s) : P(i + 1, s), s > 0 ? P(i + 1, s) : P(i, s), c, { col: cap }); }
  }
}
function wheelGeo(K, r, w, xs) {
  const g = K.geo();
  for (const x of xs) {
    xcyl(g, r, w, 18, C.tire, { x });
    const s = x < 0 ? -1 : x > 0 ? 1 : 0;
    for (const q of s ? [s] : [1, -1]) { xcyl(g, r * 0.62, 0.02, 14, C.rim, { x: x + q * (w / 2 + 0.006) }); xcyl(g, r * 0.24, 0.05, 8, C.body, { x: x + q * (w / 2 + 0.02) }); for (let i = 0; i < 5; i++) { const t = (i / 5) * Math.PI * 2; g.box(x + q * (w / 2 + 0.02), Math.cos(t) * r * 0.42 - 0.02, Math.sin(t) * r * 0.42, 0.02, 0.04, 0.04, { col: C.dark, ao: 0, skip: '' }); } }
  }
  return g.build();
}
function bodyGeo(K) {
  const g = K.geo(), Y = { col: C.body }, D = { col: C.dark };
  // שלדה, מדרגות ורצפה
  g.box(0, 0.2, -0.05, 0.92, 0.3, 1.5, { ...Y, ao: 0.5, skip: '' });
  g.box(0, 0.5, -0.32, 1.12, 0.06, 0.92, { ...D, cell: 'checker', topCol: '#7f878e', skip: '' });
  for (const s of [-1, 1]) {
    g.box(s * 0.5, 0.2, 0.02, 0.14, 0.05, 0.5, { ...D, topCell: 'checker', topCol: '#aab1b7', skip: '' }); // מדרגה
    g.box(s * 0.52, 0.62, -0.72, 0.26, 0.05, 0.78, { ...Y, skip: '' }); g.box(s * 0.52, 0.34, -1.08, 0.26, 0.3, 0.05, { ...Y, skip: '' }); // כנף קדמית
    g.box(s * 0.585, 0.52, 0.5, 0.012, 0.16, 0.66, { cell: 'hazard', ao: 0, skip: '' });
  }
  // מכסה המנוע מתחת למושב
  g.box(0, 0.5, 0.42, 1.0, 0.4, 0.84, { ...Y, ao: 0.35, skip: '' }); g.box(0, 0.9, 0.42, 0.86, 0.06, 0.76, { col: '#d98d10', ao: 0, skip: 'b' });
  for (const s of [-1, 1]) g.box(s * 0.503, 0.64, 0.5, 0.01, 0.2, 0.46, { cell: 'grille', ao: 0, skip: '' });
  // המשקולת: שלוש שכבות מעוגלות
  g.box(0, 0.24, 1.02, 1.12, 0.36, 0.5, { col: C.cw, ao: 0.45, skip: '' }); g.box(0, 0.6, 1.0, 1.16, 0.4, 0.54, { col: C.cw, ao: 0.1, skip: '' }); g.box(0, 1.0, 0.98, 1.02, 0.1, 0.44, { col: '#424950', ao: 0, skip: 'b' });
  g.box(0, 0.34, 1.285, 0.86, 0.56, 0.05, { col: '#3b4148', ao: 0.2, skip: '' });
  g.quad([-0.42, 0.42, 1.313], [0.42, 0.42, 1.313], [0.42, 0.56, 1.313], [-0.42, 0.56, 1.313], { cell: 'hazard' });
  g.quad([-0.3, 0.62, 1.313], [0.3, 0.62, 1.313], [0.3, 0.8, 1.313], [-0.3, 0.8, 1.313], { col: '#f1f3f4' }); g.quad([-0.17, 0.66, 1.316], [0.17, 0.66, 1.316], [0.17, 0.77, 1.316], [-0.17, 0.77, 1.316], { col: C.body });
  for (const s of [-1, 1]) g.box(s * 0.49, 0.72, 1.278, 0.1, 0.16, 0.03, { col: C.red, ao: 0, skip: '' });
  // בלון גז על המשקולת
  xcyl(g, 0.155, 0.62, 14, '#dfe4e8', { y: 1.27, z: 1.02, cap: '#b9c0c6' }); for (const s of [-1, 1]) xcyl(g, 0.163, 0.05, 14, C.red, { x: s * 0.2, y: 1.27, z: 1.02 }); xcyl(g, 0.05, 0.1, 8, '#c9a23a', { x: 0.36, y: 1.27, z: 1.02 });
  // המושב
  g.box(0, 0.93, 0.13, 0.52, 0.1, 0.5, { col: C.seat, topCol: '#2b2e33', skip: '' }); g.strut([0, 1.0, 0.4], [0, 1.52, 0.54], 0.055, { col: C.seat }); g.box(0, 1.08, 0.46, 0.5, 0.44, 0.1, { col: C.seat, skip: '' });
  for (const s of [-1, 1]) g.box(s * 0.3, 1.1, 0.24, 0.06, 0.05, 0.3, { col: C.seat, ao: 0, skip: '' });
  // לוח המחוונים, ההגה וידיות ההרמה
  g.box(0, 0.56, -0.86, 0.9, 0.42, 0.16, { ...Y, ao: 0.3, skip: '' }); g.box(0, 0.98, -0.84, 0.74, 0.1, 0.22, { ...D, skip: '' }); g.quad([0.12, 1.084, -0.75], [0.32, 1.084, -0.75], [0.32, 1.084, -0.92], [0.12, 1.084, -0.92], { col: '#5fd38a' });
  const W = { x: 0, y: 1.3, z: -0.29, r: 0.185, t: 0.5 }; // במקום שבו הידיים של הנהג (drive_rigs.js: micro)
  g.strut([0, 1.02, -0.76], [0, W.y - 0.02, W.z - 0.03], 0.03, D);
  for (let i = 0; i < 12; i++) { const p = [i, i + 1].map((k) => { const a = (k / 12) * Math.PI * 2; return [W.x + Math.cos(a) * W.r, W.y + Math.sin(a) * W.r * Math.sin(W.t), W.z - Math.sin(a) * W.r * Math.cos(W.t)]; }); g.strut(p[0], p[1], 0.014, { ...D, ends: false }); }
  g.strut([W.x - W.r, W.y, W.z], [W.x + W.r, W.y, W.z], 0.012, D);
  for (let i = 0; i < 3; i++) { g.strut([0.26 + i * 0.07, 1.08, -0.78], [0.26 + i * 0.07, 1.3, -0.68], 0.008, { col: C.steel }); g.ball(0.26 + i * 0.07, 1.31, -0.675, 0.022, 0.022, 0.022, { col: i ? C.dark : C.red, n: 6, m: 4 }); }
  // גג המגן: ארבעה עמודים, מסגרת ולוחות
  const T = 2.2, f = -0.62, b = 0.78;
  for (const s of [-1, 1]) {
    g.strut([s * 0.47, 0.98, -0.88], [s * 0.45, T, f], 0.034, D); g.strut([s * 0.47, 0.96, 0.84], [s * 0.45, T, b], 0.034, D);
    g.strut([s * 0.45, T, f], [s * 0.45, T, b], 0.038, D); g.box(s * 0.52, 1.52, -0.84, 0.1, 0.12, 0.08, { col: '#f7f4d8', ao: 0, skip: '' }); g.box(s * 0.52, 1.5, -0.8, 0.13, 0.16, 0.05, { ...D, skip: '' });
  }
  for (const z of [f, b]) g.strut([-0.45, T, z], [0.45, T, z], 0.038, D);
  for (let i = 1; i < 7; i++) g.strut([-0.44, T, f + ((b - f) * i) / 7], [0.44, T, f + ((b - f) * i) / 7], 0.02, D);
  g.cyl(0.3, T + 0.03, b - 0.12, 0.075, 0.06, 0.13, 10, { col: '#ff9a1f' }); g.cyl(0.3, T + 0.02, b - 0.12, 0.085, 0.085, 0.03, 10, D);
  // התורן החיצוני ובוכנות ההטיה
  for (const s of [-1, 1]) { g.box(s * 0.36, 0.1, -1.12, 0.09, 2.05, 0.15, { col: '#30353b', ao: 0.2, skip: '' }); g.strut([s * 0.34, 0.62, -0.7], [s * 0.34, 0.9, -1.08], 0.03, { col: C.steel }); }
  for (const y of [0.16, 2.08]) g.box(0, y, -1.09, 0.76, 0.08, 0.07, { ...D, skip: '' });
  for (const s of [-1, 1]) g.cyl(s * 0.2, 0.2, -1.09, 0.035, 0.035, 1.5, 8, { col: C.steel }); // הצילינדרים
  return g.build();
}
function innerGeo(K) { // התורן הפנימי: עולה בחצי המהירות
  const g = K.geo();
  for (const s of [-1, 1]) g.box(s * 0.27, 0.12, -1.13, 0.07, 1.98, 0.11, { col: '#565d65', ao: 0.1, skip: '' });
  g.box(0, 2.02, -1.12, 0.6, 0.08, 0.09, { col: C.body, skip: '' }); g.box(0, 0.14, -1.12, 0.6, 0.06, 0.07, { col: C.dark, skip: '' });
  for (const s of [-1, 1]) g.box(s * 0.09, 0.3, -1.15, 0.035, 1.7, 0.02, { col: '#8c9196', ao: 0, skip: '' }); // השרשראות
  return g.build();
}
function carriageGeo(K) { // הראשית: גובה פני השיניים
  const g = K.geo(), z = -PLATE;
  for (const y of [0.05, 0.36]) g.box(0, y, z + 0.04, 0.94, 0.09, 0.05, { col: '#3c4249', ao: 0, skip: '' });
  for (const s of [-1, 1]) {
    g.box(s * 0.27, -0.045, z - 0.02, 0.12, 0.56, 0.05, { col: '#6d757d', ao: 0.15, skip: '' });
    const x = s * 0.27, a = 0.06, y1 = 0, y0 = -0.045, z1 = -TIP; // השן: דקה ומחודדת בקצה
    g.quad([x - a, y1, z], [x + a, y1, z], [x + a * 0.8, y1 - 0.012, z1], [x - a * 0.8, y1 - 0.012, z1], { col: '#8b949c' }); g.quad([x + a, y0, z], [x - a, y0, z], [x - a * 0.8, y0 + 0.02, z1], [x + a * 0.8, y0 + 0.02, z1], { col: '#3a3f45' });
    g.quad([x + a, y0, z], [x + a * 0.8, y0 + 0.02, z1], [x + a * 0.8, y1 - 0.012, z1], [x + a, y1, z], { col: '#5d656d' }); g.quad([x - a * 0.8, y0 + 0.02, z1], [x - a, y0, z], [x - a, y1, z], [x - a * 0.8, y1 - 0.012, z1], { col: '#5d656d' });
    g.quad([x + a * 0.8, y0 + 0.02, z1], [x - a * 0.8, y0 + 0.02, z1], [x - a * 0.8, y1 - 0.012, z1], [x + a * 0.8, y1 - 0.012, z1], { col: '#f2b81e' });
  }
  for (const s of [-1, 0, 1]) g.strut([s * 0.42, 0.42, z + 0.04], [s * 0.42, 1.12, z + 0.04], 0.018, { col: C.dark }); // מגן המטען
  for (const y of [0.76, 1.12]) g.strut([-0.42, y, z + 0.04], [0.42, y, z + 0.04], 0.018, { col: C.dark });
  return g.build();
}

// ---------- חפיפה של שני מלבנים מסובבים (במישור) → עומק החדירה, 0 כשאין ----------
function depth2(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, R = Math.hypot(a.hw, a.hl) + Math.hypot(b.hw, b.hl);
  if (dx * dx + dz * dz > R * R) return 0;
  let m = 9;
  for (let k = 0; k < 2; k++) {
    const h = k ? b.h : a.h, ax = Math.cos(h), az = Math.sin(h); // ימינה
    for (let q = 0; q < 2; q++) {
      const ux = q ? az : ax, uz = q ? -ax : az;
      const ra = a.hw * Math.abs(Math.cos(a.h) * ux + Math.sin(a.h) * uz) + a.hl * Math.abs(Math.sin(a.h) * ux - Math.cos(a.h) * uz);
      const rb = b.hw * Math.abs(Math.cos(b.h) * ux + Math.sin(b.h) * uz) + b.hl * Math.abs(Math.sin(b.h) * ux - Math.cos(b.h) * uz);
      const d = ra + rb - Math.abs(dx * ux + dz * uz);
      if (d <= 0) return 0;
      if (d < m) m = d;
    }
  }
  return m;
}
const yHit = (a0, a1, b0, b1) => a0 < b1 - 0.015 && b0 < a1 - 0.015;

export function createForklift(E, opt) {
  const { K, site } = opt, V = E.api('vehicles'), ev = opt.onEvent || (() => {}), B = opt.bounds || null;
  const G = site.ground, LIFT = opt.lift || 0;
  const vid = V.spawn(HIDDEN, { x: opt.x, z: opt.z, heading: opt.heading || 0 }, { driver: 'none', color: '#f3a51c' });
  const S = { y: LOW, want: LOW, load: null, steer: 0, spin: 0, speed: 0, x: opt.x, z: opt.z, h: opt.heading || 0, placing: null, low: false, bumpT: 0, t: 0, dead: false, odo: 0, bumps: 0 };
  // ---------- הציור ----------
  const root = sceneGroup(E, 'forklift'), mesh = (g, sh) => { const m = new THREE.Mesh(g, K.mat); m.castShadow = !!sh; m.receiveShadow = false; m.userData.own = [g]; return m; };
  const body = mesh(bodyGeo(K), true), inner = mesh(innerGeo(K)), car = mesh(carriageGeo(K), true), wf = mesh(wheelGeo(K, 0.34, 0.24, [-0.5, 0.5])), wl = mesh(wheelGeo(K, 0.27, 0.18, [0])), wr = new THREE.Mesh(wl.geometry, K.mat);
  wf.position.set(0, 0.34, -FRONT); wl.position.set(-0.46, 0.27, WB - FRONT); wr.position.set(0.46, 0.27, WB - FRONT); wl.rotation.order = wr.rotation.order = 'YXZ';
  root.add(body, inner, car, wf, wl, wr);
  const fx = addFx({
    frame() {
      const o = V.object3d ? V.object3d(vid) : null;
      if (!o || S.dead) return;
      o.visible = false; // הרכב עצמו מוסתר; המלגזה במקומו
      root.position.copy(o.position); root.quaternion.copy(o.quaternion);
      car.position.y = S.y; inner.position.y = Math.max(0, (S.y - 0.35) * 0.5);
      wf.rotation.x = -S.spin; wl.rotation.x = wr.rotation.x = -S.spin * 1.26; wl.rotation.y = wr.rotation.y = S.steer;
    },
  });
  // ---------- גאומטריה ----------
  const at = (ahead, lat = 0, x = S.x, z = S.z, h = S.h) => ({ x: x + Math.sin(h) * ahead + Math.cos(h) * lat, z: z - Math.cos(h) * ahead + Math.sin(h) * lat });
  const boxOf = (ahead, hw, hl, x, z, h) => ({ x: x + Math.sin(h) * ahead, z: z - Math.cos(h) * ahead, h, hw, hl });
  const palBox = (p) => ({ x: p.x, z: p.z, h: p.h, hw: PAL.w / 2, hl: PAL.d / 2 });
  // המשטח ביחס לשיניים: lat ימינה, ah קדימה (0 — יושב בדיוק על המסעד), da — סטייה מזווית ישרה
  function rel(p, x = S.x, z = S.z, h = S.h) { const dx = p.x - x, dz = p.z - z; return { lat: dx * Math.cos(h) + dz * Math.sin(h), ah: dx * Math.sin(h) - dz * Math.cos(h) - LOAD_Z, da: quarter(p.h - h) }; }
  const lined = (p, x, z, h, fy) => { const r = rel(p, x, z, h), hy = G + fy - p.y; return Math.abs(r.lat) < LAT && Math.abs(r.da) < ANG && hy > 0.01 && hy < 0.125; };
  // כמה המלגזה "נכנסת" לדברים (מטרים, סכום) — תנועה שמגדילה את זה נחסמת
  function overlap(x, z, h, fy, sideOnly) {
    let d = 0;
    const L = S.load, blades = boxOf((TIP + PLATE) / 2, 0.33, (TIP - PLATE) / 2, x, z, h), cargo = L && boxOf(LOAD_Z, PAL.w / 2 - 0.02, PAL.d / 2 - 0.02, x, z, h);
    const nose = boxOf(PLATE - 0.12, 0.42, 0.14, x, z, h), hull = boxOf(-0.15, 0.55, 1.12, x, z, h), y = G + fy, y0 = L ? y - PAL.pocket : y - 0.05, y1 = L ? y - PAL.pocket + L.hgt : y;
    for (const s of site.solids || []) if (yHit(y0, y1, s.y0, s.y1)) d += depth2(cargo || blades, s);
    for (const p of site.pallets) {
      if (p === L || p.gone) continue;
      const b = palBox(p), t = p.y + p.hgt;
      if (yHit(y0, y1, p.y, t)) { if (L) d += depth2(cargo, b); else if (!lined(p, x, z, h, fy)) d += depth2(blades, b); }
      if (!sideOnly && yHit(G + 0.1, G + 2.1, p.y, t)) d += depth2(nose, b) + (p.y < G + 1 ? depth2(hull, b) : 0);
    }
    return d;
  }
  // ---------- הנהיגה (vehicles קורא לזה במקום הפיזיקה) ----------
  const seat = { x: 0, y: 0.545, z: 0, eye: { x: 0, y: 1.78, z: 0.02 } };
  const rig = {
    seat,
    step(v, dt, X) {
      const c = v.controls, comZ = v.ph.comZ, comY = v.ph.comY;
      // ההתנגשויות מזיזות את v.p — ממשיכים משם
      S.x = v.p.x + Math.sin(v.heading) * comZ; S.z = v.p.z - Math.cos(v.heading) * comZ; S.h = v.heading;
      let sp = v.speed;
      const high = S.y > 0.7, top = high ? V_HIGH : S.load ? V_LOAD : V_FWD, drive = v.driver === 'player' && !c.handbrake && !c.foot ? (c.throttle || 0) - (c.brake || 0) : 0;
      const want = S.placing ? 0 : drive > 0 ? top * drive : (high ? V_HIGH : V_REV) * drive;
      const acc = want === 0 ? 3.6 : want * sp < 0 ? 5.5 : S.load ? 1.5 : 2.1;
      sp += clamp(want - sp, -acc * dt, acc * dt);
      const lim = STEER * (Math.abs(sp) > 2.6 ? 0.62 : 1), st = v.driver === 'player' ? clamp(c.steer || 0, -1, 1) * lim : 0; // מהר — פחות הגה, שלא תתהפך
      S.steer += clamp(st - S.steer, -2.6 * dt, 2.6 * dt);
      const yaw = (sp / WB) * Math.tan(S.steer), px = S.x + Math.sin(S.h) * FRONT, pz = S.z - Math.cos(S.h) * FRONT; // הסרן הקדמי — הציר
      const h = wrap(S.h + yaw * dt), hm = S.h + yaw * dt * 0.5, qx = px + Math.sin(hm) * sp * dt, qz = pz - Math.cos(hm) * sp * dt;
      let x = qx - Math.sin(h) * FRONT, z = qz + Math.cos(h) * FRONT, nh = h;
      if (B) { x = clamp(x, B.x0, B.x1); z = clamp(z, B.z0, B.z1); }
      if (sp) {
        const d1 = overlap(x, z, nh, S.y);
        if (d1 > 0.012 && d1 > overlap(S.x, S.z, S.h, S.y) + 1e-5) {
          if (Math.abs(sp) > 0.9 && S.bumpT <= 0) { S.bumpT = 1.2; S.bumps++; ev('bump', { v: Math.abs(sp) }); E.play('clank'); }
          x = S.x; z = S.z; nh = S.h; sp = 0;
        }
      }
      S.odo += Math.hypot(x - S.x, z - S.z) * (sp < 0 ? -1 : 1); S.spin += (sp * dt) / 0.34; S.speed = sp;
      S.x = x; S.z = z; S.h = nh;
      const fxx = Math.sin(nh), fzz = -Math.cos(nh);
      if (!v.gnd || (S.gn = (S.gn || 0) + 1) > 8) { S.gn = 0; v.gnd = X.ground.info(x, z, v.p.y - comY, v._gi || (v._gi = {})); } else X.ground.setCurrent(v.gnd);
      v.p.set(x - fxx * comZ, X.ground.height(x, z) + comY + LIFT, z - fzz * comZ);
      v.q.set(0, Math.sin(-nh / 2), 0, Math.cos(-nh / 2)); v.heading = nh; v.speed = sp;
      v.vel.set(fxx * sp, 0, fzz * sp); v.w.set(0, -yaw, 0);
      v.dir = sp < -0.05 ? -1 : 1; v.gear = v.dir; v.slip = 0; v.beta = 0; v.onGround = true; v.air = false; v.load = Math.abs(drive); v._pitch = 0;
      v.rpm += (v.ph.idle + (Math.abs(sp) / V_FWD) * 1700 + (Math.abs(S.want - S.y) > 0.01 ? 900 : 0) - v.rpm) * Math.min(1, dt * 6);
    },
  };
  if (V.setRig) V.setRig(vid, rig);
  if (V.setShiftTool) V.setShiftTool(vid, true); // לא נשמרת: אחרי טעינה באמצע משמרת יוסף ברגל, ולא ברכב המוסתר

  // ---------- השיניים ----------
  const floors = () => { // הגבהים של המדפים / המשאית שמולנו (עד 3.4 מ' לפני השיניים), מלמטה למעלה
    const out = [], tip = at(LOAD_Z);
    for (const s of site.nooks || []) {
      if (Math.abs(wrap(s.h - S.h)) > 0.75) continue;
      const dx = s.x - tip.x, dz = s.z - tip.z, ah = dx * Math.sin(S.h) - dz * Math.cos(S.h), lat = dx * Math.cos(S.h) + dz * Math.sin(S.h);
      if (ah < -0.7 || ah > 3.4 || Math.abs(lat) > 1.6) continue;
      const y = s.y - G;
      if (!S.load && !s.pal) continue; // ריקה: רק מה שאפשר להרים
      if (!out.some((q) => Math.abs(q - y) < 0.1)) out.push(y);
    }
    return out.sort((a, b) => a - b);
  };
  const palY = () => G + S.y - PAL.pocket;
  function nookUnder() {
    const L = S.load; if (!L) return null;
    const c = at(LOAD_Z + S.off.ah, S.off.lat);
    for (const s of site.nooks || []) {
      if (s.pal) continue;
      const dx = c.x - s.x, dz = c.z - s.z, lat = Math.abs(dx * Math.cos(s.h) + dz * Math.sin(s.h)), ah = Math.abs(dx * Math.sin(s.h) - dz * Math.cos(s.h)), dy = palY() - s.y;
      if (lat < 0.38 && ah < 0.42 && dy > -0.02 && dy < 0.5 && Math.abs(quarter(s.h - S.h)) < ANG) return s;
    }
    return null;
  }
  function onForks() {
    let best = null, bd = 0.45;
    for (const p of site.pallets) {
      if (p.gone || p.fixed) continue;
      const r = rel(p);
      if (lined(p, S.x, S.z, S.h, S.y) && Math.abs(r.ah) < bd) { bd = Math.abs(r.ah); best = p; }
    }
    return best;
  }
  const clearDown = (to) => { for (let y = S.y; y > to; y -= 0.1) if (overlap(S.x, S.z, S.h, y, true) > 0.03) return false; return overlap(S.x, S.z, S.h, to, true) < 0.03; };
  // מה F יעשה עכשיו
  function plan() {
    if (S.placing) return { text: 'השיניים זזות…' };
    if (Math.abs(S.want - S.y) > 0.02) return { text: 'השיניים זזות…' };
    const slow = Math.abs(S.speed) < 0.45;
    if (S.load) {
      const s = nookUnder();
      if (s) return slow ? { ok: true, text: `F — הנח ${s.label ? 'ב' + s.label : 'כאן'}`, run: () => put(s) } : { text: 'עצור — ואז F להניח' };
      const F = floors();
      if (F.length) {
        const up = F.find((y) => y + DROP + OVER > S.y + 0.05);
        if (up !== undefined) return { ok: true, text: `F — הרם ל${F.length > 1 ? 'קומה ' + (F.indexOf(up) + 1) : 'גובה המשטח'}`, run: () => go(up + DROP + OVER) };
      }
      if (S.y > CARRY + 0.05) return clearDown(CARRY) ? { ok: true, text: F.length ? 'F — להוריד בחזרה (או סע קדימה להניח)' : 'F — הורד לגובה נסיעה', run: () => go(CARRY) } : { text: 'סע קצת אחורה (S) כדי להוריד' };
      if (F.length) return { ok: false, text: 'סע קדימה אל המקום הפנוי' };
      return slow ? { ok: true, text: 'F — הנח על הרצפה', floor: true, run: () => put(null) } : { text: 'סע אל היעד', floor: true };
    }
    const p = onForks();
    if (p) return slow ? { ok: true, text: 'F — הרם את המשטח', pal: p, run: () => take(p) } : { text: 'עצור — ואז F להרים', pal: p };
    const F = floors();
    if (F.length) { const up = F.find((y) => y + LOW > S.y + 0.05); if (up !== undefined && (up > 0.2 || S.y > 0.2)) return { ok: true, text: 'F — הרם את השיניים לגובה', run: () => go(up + LOW) }; }
    if (S.y > LOW + 0.05) return clearDown(LOW) ? { ok: true, text: 'F — הורד את השיניים', run: () => go(LOW) } : { text: 'סע אחורה (S) להוציא את השיניים' };
    return null;
  }
  function go(y) { S.want = Math.max(LOW, y); E.play('motor'); }
  function take(p) {
    const r = rel(p);
    S.load = p; S.off = { lat: r.lat, ah: r.ah, dh: wrap(p.h - S.h) };
    if (p.nook) { p.nook.pal = null; p.nook = null; S.fromNook = true; }
    p.y0 = p.y; car.attach(p.mesh);
    // מהרצפה — לגובה נסיעה; מהמדף — רק קצת מעליו, ואז יוצאים אחורה
    const base = p.y - G; S.want = base > 0.2 ? base + DROP + OVER : CARRY; E.play('pickup'); ev('lift', { pal: p });
  }
  function put(s) {
    if (!s && !clearDown(DROP)) { ev('refuse', { why: 'אין כאן מקום להניח' }); return; }
    S.placing = { nook: s }; S.want = (s ? s.y - G : 0) + DROP; E.play('motor');
  }
  function drop() {
    const L = S.load, s = S.placing.nook, c = at(LOAD_Z + S.off.ah, S.off.lat);
    L.x = c.x; L.z = c.z; L.h = wrap(S.h + S.off.dh); L.y = s ? s.y : G;
    (site.root || root.parent).add(L.mesh); putPallet(L);
    if (s) { s.pal = L; L.nook = s; }
    S.load = null; S.placing = null; S.y = S.want = L.y - G + LOW; S.low = true; S.outX = S.x; S.outZ = S.z;
    E.play('place'); ev('place', { pal: L, nook: s || null });
  }
  function step(dt) {
    if (S.dead) return;
    S.t += dt; S.bumpT = Math.max(0, S.bumpT - dt);
    const d = S.want - S.y, r = (S.load ? 0.75 : 1.15) * dt * (S.want < 0.45 && S.y < 0.45 ? 0.45 : 1);
    S.y = Math.abs(d) <= r ? S.want : S.y + Math.sign(d) * r;
    if (S.placing && S.y === S.want) drop();
    if (S.load) { // הצמדה עדינה למרכז השיניים — אחרי ההרמה המשטח יושב יציב
      const k = Math.min(1, dt * 2), L = S.load, q = quarter(S.off.dh); S.off.lat *= 1 - k * 0.5; S.off.ah *= 1 - k * 0.5; S.off.dh -= q * k * 0.5;
      const c = at(LOAD_Z + S.off.ah, S.off.lat); L.x = c.x; L.z = c.z; L.h = wrap(S.h + S.off.dh); L.y = palY();
      L.mesh.position.set(S.off.lat, -PAL.pocket, -(LOAD_Z + S.off.ah)); L.mesh.rotation.set(0, -S.off.dh, 0);
    } else if (S.low && Math.hypot(S.x - S.outX, S.z - S.outZ) > 1.25 && clearDown(LOW)) { S.low = false; if (S.y > LOW + 0.05) S.want = LOW; } // יצאנו מהמדף — השיניים יורדות לבד
  }
  return {
    vid, root, step,
    get load() { return S.load; }, get forkY() { return S.y; }, get speed() { return S.speed; }, get bumps() { return S.bumps; }, get busy() { return !!S.placing || Math.abs(S.want - S.y) > 0.02; },
    pose: () => ({ x: S.x, z: S.z, h: S.h }), mounted: () => { try { return E.api('player').vehicle() === vid; } catch { return false; } },
    hint: () => { const p = plan(); return p ? { text: p.text, ok: !!p.ok, floor: !!p.floor, pal: p.pal || null } : null; },
    press() { const p = plan(); if (p && p.run) { p.run(); return true; } return false; },
    nook: nookUnder,
    /** איפה תעמוד המלגזה כדי שהמשטח/התא יהיה בדיוק על השיניים (לבדיקות ולסימון על הקרקע) */
    poseFor: (o, h) => ({ x: o.x - Math.sin(h) * LOAD_Z, z: o.z + Math.cos(h) * LOAD_Z, heading: h }),
    dispose() {
      if (S.dead) return;
      S.dead = true; removeFx(fx);
      try { const P = E.api('player'); if (P.vehicle() === vid) P.exit(true); } catch { /* */ }
      try { if (V.setRig) V.setRig(vid, null); V.despawn(vid); } catch { /* */ }
      root.userData.dispose();
    },
  };
}
