// שדה התעופה החי — 8 שרוולים (jet bridges) מונפשים בשערים G1–G8.
// הרוטונדה והחיבור לטרמינל — סטטיים, בגאומטריית האריחים. החלקים הנעים (מנהרה חיצונית, פנימית, תא, עמוד הנעה, גלגלים)
// — פריטים ברשת התפאורה המשותפת של העיר (env.pull, pull.js — סבב 4: קריאת ציור אחת לכל השרוולים ולכל התפאורה הקרובה,
// במקום 5 + 3 בצל). המטריצות מתעדכנות רק כששרוול זז.
// מצב שרוול: yaw (כיוון המנהרה במישור: (cos, sin) ב-XZ), len (מרחק אופקי מהרוטונדה אל ציר התא), y (גובה רצפת התא),
// cy (כיוון התא). חזית התא (המפוח) — 2 מ' לפני הציר. הכול דטרמיניסטי לפי dt.
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';
import { partOf } from '../pull.js';

const OUT0 = 1.8, OUT_L = 9.0;          // המנהרה החיצונית (קבועה): מ-1.8 עד 10.8 מ' מציר הרוטונדה
const IN_L = 8.6, CAB_BACK = 1.5;       // הפנימית (נשלפת): מסתיימת 1.5 מ' לפני ציר התא
const FRONT = 2.0;                      // מציר התא אל חזית המפוח
const COL_AT = IN_L * 0.75;             // עמוד ההנעה: 75% מאורך החלק הפנימי
const LEN_MIN = 10.4, LEN_MAX = OUT0 + OUT_L - 0.5 + IN_L + CAB_BACK;
const APPROACH = 1.2;                   // ההתקרבות האיטית בסוף (מטר)

const PLAIN = [K.PLAIN, 0, 3, 0];

function partGeos() {
  const skin = col('#D9DCDF'), roof = col('#C3C7CB'), under = col('#55595d'), dark = col('#26282a'), steel = col('#8D9399');
  const tyre = col('#1b1c1d'), yel = col('#E0B22E');
  // המנהרה החיצונית: x 0..9, רוחב 3.0, מ-0.35 מתחת לרצפה עד 2.75 מעליה
  const outer = new Geo(256);
  outer.box(OUT_L / 2, -0.35, 0, OUT_L, 3.0, 3.1, 0, skin, [K.RIBBON, 3, 3.1, 0], { bays: 3.0, topCol: roof, topPar: PLAIN, bottom: true });
  outer.box(OUT_L / 2, 2.75, 0, OUT_L - 0.2, 2.4, 0.18, 0, roof, PLAIN); // צלע בגג
  outer.box(OUT_L - 0.1, -0.45, 0, 0.25, 3.2, 3.3, 0, roof, PLAIN);      // מסגרת בקצה
  // הפנימית: x 0..8.6, רוחב 2.64
  const inner = new Geo(256);
  inner.box(IN_L / 2, -0.25, 0, IN_L, 2.64, 2.85, 0, skin, [K.RIBBON, 5, 2.85, 0], { bays: 3.0, topCol: roof, topPar: PLAIN, bottom: true });
  inner.box(COL_AT, -0.62, 0, 1.0, 3.0, 0.37, 0, steel, PLAIN, { bottom: true }); // העול מעל עמוד ההנעה
  // התא: ציר ב-(0,0,0), פונה ל-+X
  const cab = new Geo(512);
  cab.cyl(0, -0.4, 0, 1.6, 1.6, 3.25, 14, roof, PLAIN);                                       // טבעת הסיבוב
  cab.box(0.1, -0.4, 0, 3.0, 3.9, 3.2, 0, skin, [K.RIBBON, 9, 3.2, 0], { bays: 1.9, topCol: roof, topPar: PLAIN, bottom: true });
  cab.box(1.8, -0.1, 0, 0.42, 3.5, 2.75, 0, dark, [K.LOUVER, 0, 3, 0], { bottom: true });       // המפוח / וילון
  cab.box(1.75, 2.62, 0, 0.6, 3.7, 0.22, 0, dark, PLAIN);                                       // גגון מעל הדלת
  cab.box(1.65, -0.42, 0, 0.5, 3.6, 0.12, 0, yel, PLAIN);                                       // סף צהוב
  cab.box(-0.2, 2.8, 1.2, 0.7, 0.6, 0.45, 0, steel, PLAIN);                                     // יחידת מיזוג על הגג
  // עמוד ההנעה: שתי רגליים, גובה יחידה (מוגדל ב-scale.y)
  const column = new Geo(128);
  for (const sd of [-1, 1]) column.box(0, 0, sd * 1.05, 0.34, 0.34, 1, 0, steel, PLAIN, { noTop: true });
  // גלגלים: קורה, 2 גלגלים זה לצד זה (ציר הגלגלים לאורך המנהרה — מתגלגלים בסיבוב)
  const wheels = new Geo(512);
  wheels.box(0, 0.85, 0, 0.5, 2.7, 0.3, 0, steel, PLAIN, { bottom: true });
  wheels.box(0, 0.55, 0, 1.3, 0.5, 0.32, 0, steel, PLAIN);
  for (const sd of [-1, 1]) wheel(wheels, sd * 0.42, 0.45, 0, 0.45, 0.32, tyre, col('#9aa0a6'));
  void under;
  return { outer, inner, cab, column, wheels };
}

// גלגל עם ציר לאורך X: מנסרה של 10 צלעות
function wheel(g, x, y, z, r, w, tyreC, hubC) {
  const n = 10, P = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; P.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const x0 = x - w / 2, x1 = x + w / 2;
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n];
    g.quadAuto([x0, y + a[1], z + a[0]], [x0, y + b[1], z + b[0]], [x1, y + b[1], z + b[0]], [x1, y + a[1], z + a[0]], tyreC, PLAIN);
  }
  for (const [xx, dir] of [[x0, -1], [x1, 1]]) {
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[(i + 1) % n];
      const A = [xx, y, z], B = [xx, y + a[1] * 0.6, z + a[0] * 0.6], C = [xx, y + b[1] * 0.6, z + b[0] * 0.6];
      if (dir > 0) g.triAuto(A, C, B, hubC, PLAIN); else g.triAuto(A, B, C, hubC, PLAIN);
      const B2 = [xx, y + a[1], z + a[0]], C2 = [xx, y + b[1], z + b[0]];
      if (dir > 0) g.quadAuto(B, C, C2, B2, tyreC, PLAIN); else g.quadAuto(B, B2, C2, C, tyreC, PLAIN);
    }
  }
}

// הרוטונדה והחיבור לטרמינל (סטטי)
function buildStatic(L, s, env) {
  const r = s.bridge.rot, G = L.ground;
  const g = env.geo(r.x, r.z, 'walls');
  const skin = col('#D9DCDF'), roof = col('#C3C7CB'), steel = col('#8D9399');
  g.cyl(r.x, G - 0.2, r.z, 0.62, 0.55, r.y - 0.45 - G + 0.2, 12, steel, PLAIN);            // העמוד
  g.cyl(r.x, G, r.z, 1.0, 0.9, 0.25, 12, col('#9a968f'), PLAIN);                            // בסיס
  g.cyl(r.x, r.y - 0.45, r.z, 2.35, 2.35, 3.45, 16, skin, [K.RIBBON, 11, 3.45, 0], { bays: 1.6, topCol: roof, topPar: PLAIN });
  g.cyl(r.x, r.y - 0.65, r.z, 1.2, 2.35, 0.2, 16, steel, PLAIN, { noTop: true });          // תחתית
  g.cyl(r.x, r.y + 3.0, r.z, 2.5, 2.3, 0.22, 16, roof, PLAIN);                              // שפת הגג
  // החיבור הקבוע לחזית (צפונה עד הקיר)
  const z0 = L.terminal.zFace - 0.2, z1 = r.z - 1.6;
  if (z1 > z0) g.box(r.x, r.y - 0.35, (z0 + z1) / 2, z1 - z0, 2.8, 3.1, Math.PI / 2, skin, [K.RIBBON, 13, 3.1, 0], { bays: 3, topCol: roof, topPar: PLAIN, bottom: true });
  // מדרגות שירות מהרוטונדה לקרקע (מערבה)
  const sx = r.x - 2.6;
  for (let k = 0; k < 14; k++) {
    const t = k / 14;
    g.box(sx - 0.2 - t * 6.5, G + (r.y - 0.4 - G) * (1 - t) - 0.12, r.z + 0.5, 0.5, 1.0, 0.12, 0, steel, PLAIN);
  }
  g.beam(sx, r.y + 0.6, r.z + 1.0, sx - 6.9, G + 1.0, r.z + 1.0, 0.06, steel, PLAIN);
  g.box(sx - 7.0, G, r.z + 0.5, 0.25, 0.25, 0.9, 0, steel, PLAIN);
  // מסך הנחיה לחנייה (VDGS) על החזית, מעל קו ההובלה: קופסה כהה עם תצוגה צהובה (זוהרת בלילה) ומספר השער בראש
  const zf = L.terminal.zFace, yV = r.y + 4.2;
  g.box(s.x, yV, zf + 0.25, 1.5, 0.5, 2.1, 0, col('#1f2224'), PLAIN);
  g.quad([s.x - 0.55, yV + 0.35, zf + 0.51], [s.x + 0.55, yV + 0.35, zf + 0.51], [s.x + 0.55, yV + 1.55, zf + 0.51], [s.x - 0.55, yV + 1.55, zf + 0.51],
    [0, 0, 1], col('#ffb020', 0.55), [0, 0], [0, 0], [0, 0], [0, 0], [K.LAMP, 0, 3, 0]);
  g.quad([s.x - 0.6, yV + 1.68, zf + 0.51], [s.x + 0.6, yV + 1.68, zf + 0.51], [s.x + 0.6, yV + 2.0, zf + 0.51], [s.x - 0.6, yV + 2.0, zf + 0.51],
    [0, 0, 1], col('#F2C230'), [0, 0], [0, 0], [0, 0], [0, 0], PLAIN);
}

export function buildBridges(L, env, ctx) {
  const list = L.stands.filter((s) => s.bridge);
  const n = list.length;
  if (!n) return null;
  const pull = env.pull;
  if (!pull) return null;
  const P = partGeos();
  const group = new THREE.Group();
  group.name = 'airport-bridges';
  // סוג לכל חלק; פריט לכל חלק בכל שרוול (מחלקת מרחק 3 — השדה; צל: המנהרות והתא, בלי העמוד והגלגלים)
  const kind = (name) => pull.kindOf('airport-bridge-' + name, () => { const geo = P[name].build(); const a = partOf(geo); geo.dispose(); return [a]; });
  const K5 = { outer: kind('outer'), inner: kind('inner'), cab: kind('cab'), column: kind('column'), wheels: kind('wheels') };
  const SH = { outer: true, inner: true, cab: true, column: false, wheels: false };
  const I = new THREE.Matrix4();
  const items = list.map(() => { const o = {}; for (const k in K5) o[k] = pull.add(K5[k], I, null, 3, SH[k]); return o; });
  const M = {};
  for (const k in K5) M[k] = { setMatrixAt: (i, m) => pull.setMatrix(items[i][k], m.elements) };

  const B = list.map((s, i) => {
    buildStatic(L, s, env);
    const r = s.bridge.rot, R = s.bridge.rest;
    return { i, id: s.id, r, rest: R, yaw: R.yaw, len: R.len, y: r.y, cy: R.yaw, seq: [], seg: null, docked: false, dirty: true };
  });
  const byId = new Map(B.map((b) => [b.id, b]));

  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YZX'), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const _t = new THREE.Matrix4();
  function place(b) {
    const r = b.r, dy = b.y - r.y;
    const La = Math.hypot(b.len, dy), pitch = Math.atan2(dy, b.len);
    const cyaw = Math.cos(b.yaw), syaw = Math.sin(b.yaw);
    _e.set(0, -b.yaw, pitch, 'YZX'); _q.setFromEuler(_e);
    _p.set(r.x, r.y, r.z); _s.set(1, 1, 1);
    const base = _m.compose(_p, _q, _s);
    M.outer.setMatrixAt(b.i, _t.makeTranslation(OUT0, 0, 0).premultiply(base));
    M.inner.setMatrixAt(b.i, _t.makeTranslation(La - CAB_BACK - IN_L, 0, 0).premultiply(base));
    // התא: בציר, אופקי, מסובב ל-cy
    const px = r.x + cyaw * b.len, pz = r.z + syaw * b.len;
    _e.set(0, -b.cy, 0, 'YZX'); _q.setFromEuler(_e); _p.set(px, b.y, pz);
    M.cab.setMatrixAt(b.i, _t.compose(_p, _q, _s));
    // עמוד ההנעה והגלגלים
    const sc = La - CAB_BACK - IN_L + COL_AT;
    const hx = sc * Math.cos(pitch), hy = r.y + sc * Math.sin(pitch);
    const cx = r.x + cyaw * hx, cz = r.z + syaw * hx;
    _e.set(0, -b.yaw, 0, 'YZX'); _q.setFromEuler(_e);
    const G = L.ground;
    _p.set(cx, G + 1.0, cz); _s.set(1, Math.max(0.2, hy - 0.62 - (G + 1.0)), 1);
    M.column.setMatrixAt(b.i, _t.compose(_p, _q, _s));
    _p.set(cx, G, cz); _s.set(1, 1, 1);
    M.wheels.setMatrixAt(b.i, _t.compose(_p, _q, _s));
    b.dirty = false;
  }
  function flush() {
    for (const b of B) if (b.dirty) place(b);
  }

  const lerpA = (a, b, t) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; };
  const ease = (t) => t * t * (3 - 2 * t);
  const pivot = (b) => [b.r.x + Math.cos(b.yaw) * b.len, b.r.z + Math.sin(b.yaw) * b.len];
  const polarOf = (b, x, z) => ({ yaw: Math.atan2(z - b.r.z, x - b.r.x), len: Math.max(LEN_MIN, Math.min(LEN_MAX, Math.hypot(x - b.r.x, z - b.r.z))) });

  function startSeg(b) {
    b.seg = b.seq.shift() || null;
    if (b.seg) { const [px, pz] = pivot(b); b.seg.t = 0; b.seg.from = { yaw: b.yaw, len: b.len, y: b.y, cy: b.cy, px, pz }; }
  }
  function apply(b, seg, k) {
    const f = seg.from, to = seg.to;
    if (seg.kind === 'polar') { b.yaw = lerpA(f.yaw, to.yaw, k); b.len = f.len + (to.len - f.len) * k; b.cy = lerpA(f.cy, to.cy, k); }
    else if (seg.kind === 'h') b.y = f.y + (to.y - f.y) * k;
    else if (seg.kind === 'cart') {
      const p = polarOf(b, f.px + (to.px - f.px) * k, f.pz + (to.pz - f.pz) * k);
      b.yaw = p.yaw; b.len = p.len; b.cy = lerpA(f.cy, to.cy, k);
    }
    b.dirty = true;
  }
  function finish(b) {
    while (b.seg || b.seq.length) {
      if (!b.seg) startSeg(b);
      if (b.seg) { apply(b, b.seg, 1); b.seg = null; }
    }
  }

  function request(e) {
    const b = e && byId.get(e.stand);
    if (!b) return;
    b.seq = []; b.seg = null;
    if (e.dock && e.door && Number.isFinite(e.door.x)) {
      // התא פונה מזרחה (+X) אל הדלת שבצד המערבי של המטוס
      const Px = e.door.x - FRONT, Pz = e.door.z, Ax = Px - APPROACH;
      const A = polarOf(b, Ax, Pz);
      const y = Number.isFinite(e.door.y) ? e.door.y : b.r.y;
      b.seq.push({ kind: 'polar', dur: 11, to: { yaw: A.yaw, len: A.len, cy: 0 } });
      b.seq.push({ kind: 'h', dur: 4, to: { y } });
      b.seq.push({ kind: 'cart', dur: 5, to: { px: Px, pz: Pz, cy: 0 } });
      b.docked = true;
    } else {
      const [px, pz] = pivot(b);
      // נסיגה קצרה מהגוף רק כשהתא ליד מטוס (מעוגן או בדרך אליו)
      if (b.docked) b.seq.push({ kind: 'cart', dur: 3, to: { px: px - Math.cos(b.cy) * APPROACH, pz: pz - Math.sin(b.cy) * APPROACH, cy: b.cy } });
      b.seq.push({ kind: 'h', dur: 3, to: { y: b.r.y } });
      b.seq.push({ kind: 'polar', dur: 9, to: { yaw: b.rest.yaw, len: b.rest.len, cy: b.rest.yaw } });
      b.docked = false;
    }
    if (e.instant) finish(b); else startSeg(b);
    flush();
  }
  if (ctx && ctx.on) ctx.on('airport:bridge', request);

  function step(dt) {
    if (!(dt > 0)) return;
    for (const b of B) {
      let left = dt;
      while (b.seg && left > 0) {
        const s = b.seg, need = s.dur - s.t, use = Math.min(need, left);
        s.t += use; left -= use;
        apply(b, s, ease(Math.min(1, s.t / s.dur)));
        if (s.t >= s.dur - 1e-9) startSeg(b);
      }
    }
    flush();
  }
  flush();

  return {
    group, step, request,
    list: () => B.map((b) => {
      const [px, pz] = pivot(b);
      return {
        stand: b.id,
        state: b.seg || b.seq.length ? 'moving' : b.docked ? 'docked' : 'rest',
        cab: { x: px + Math.cos(b.cy) * FRONT, y: b.y, z: pz + Math.sin(b.cy) * FRONT },
      };
    }),
  };
}
