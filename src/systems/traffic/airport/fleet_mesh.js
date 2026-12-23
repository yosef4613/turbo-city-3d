// שדה התעופה החי — הרשתות של הצי: לכל סוג מטוס ולכל רמת פירוט — גאומטריה עם UV לאטלס העטיפות (fleet.js),
// נורמלים חלקים, סימון חלונות (לזוהר בלילה), נקודות האורות, הגלגלים והרגליים (לקיפול) והמדחפים (טורבו־פרופ).
// המקור: planeMesh של planes_q.js עם עטיפה לבנה — הצבעים של החלקים נשארים (חלונות, פתחים, אפור של הכנפיים), והעטיפה באה מהאטלס.
// מערכת המטוס (כמו planeMesh): גלגל האף ב-(0,0,0), האף ל-‎-Z, ימין ל-‎+X, ‏y=0 בקרקע.
//
// ה-UV (שתי תכונות): uv — בתוך שורה של עטיפה באטלס (u 0..1 לרוחב האטלס, v 0..1 לגובה השורה); u שלילי = בלי טקסטורה (לבן).
//   הפיוזלאז׳: גליל (u אף→זנב באזור FUS_U, ‏v היקפי: 0 שדרה, 0.25 שמאל, 0.5 בטן, 0.75 ימין — עם שוליים ROW_V0..ROW_V1).
//   הסנפיר (בתוך קבוצת hull): הקרנה מישורית על (z, y) — לצד שמאל tail_left, לימין tail_right.
//   המנועים (הנאסל): ריבוע הצבע eng (בטורבו־פרופ — b); ה-winglets — ריבוע הצבע t.
import * as THREE from 'three';
import { planeMesh, TYPES, fusShape, fusN } from '../planes_q.js';
import { ROW_V0, ROW_V1 } from './livery_field.js';

/** פריסת שורה באטלס (פיקסלים, רוחב 2048) */
export const ROW = { W: 2048, FUS: 1472, SW: 64, TAIL: 256 };
const FUS_U = ROW.FUS / ROW.W;
const SW_U = (ROW.FUS + ROW.SW / 2) / ROW.W;
const swatchV = (k) => (k + 0.5) / 4;   // 0 eng, 1 t, 2 b, 3 u
const TL_U0 = (ROW.W - 2 * ROW.TAIL) / ROW.W, TR_U0 = (ROW.W - ROW.TAIL) / ROW.W, T_DU = ROW.TAIL / ROW.W;

const WHITE = { n: '', w: 'classic', k: 'arc', b: '#ffffff', u: '#ffffff', s: '#ffffff', t: '#ffffff', m: '#ffffff', eng: '#ffffff' };
const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const key8 = (r, g, b) => (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
const C_WIN = 0x22384e, C_BLADE = 0x2a2e33;

/** הצורה של הפיוזלאז׳ כמו שהמטוס נבנה (עם תיקון האורך / המוטה של fit) */
function shapeOf(type) {
  const t0 = TYPES[type];
  const f = t0.fit || [1, 1];
  const t = Object.assign({}, t0, { id: type, L: t0.L * f[0], WS: t0.WS * f[1] });
  const F = fusShape(t);
  return { t, F, yN: 0.17 * t.L, L: t.L };
}

/**
 * buildType(type, lod) → { geo, tris, info, gear: {legs, tyres}, props: [{x,y,z,r}], anchors }
 */
export function buildType(type, lod) {
  const m = planeMesh(type, WHITE, { lod: !!lod });
  const S = shapeOf(type), F = S.F, yN = S.yN, L = S.L;
  const P = m.position, C = m.color, nV = P.length / 3, nT = nV / 3;
  // לכל משולש — הקבוצה שלו
  const kindOf = new Array(nT).fill('hull');
  for (const k in m.groups) for (const [s, n] of m.groups[k]) for (let v = s; v < s + n; v += 3) kindOf[v / 3] = k;
  const isTP = !!TYPES[type].prop;
  // ---- סיווג: fus (גליל) | fin (הקרנה) | sw:k (ריבוע צבע) | plain (בלי טקסטורה) | drop (להב מדחף — נבנה בנפרד) ----
  const cls = new Array(nT), finBox = { z0: 1e9, z1: -1e9, y0: 1e9, y1: -1e9 };
  const blades = { L: [], R: [] };
  for (let i = 0; i < nT; i++) {
    const v0 = i * 3, col = key8(C[v0 * 3], C[v0 * 3 + 1], C[v0 * 3 + 2]);
    let cx = 0, cy = 0, cz = 0;
    for (let k = 0; k < 3; k++) { cx += P[(v0 + k) * 3]; cy += P[(v0 + k) * 3 + 1]; cz += P[(v0 + k) * 3 + 2]; }
    cx /= 3; cy /= 3; cz /= 3;
    const kind = kindOf[i];
    let c = 'plain';
    if (kind === 'hull') {
      const a = cz + yN;
      if (a > -0.05 && a < L + 0.05) {
        const r = F(Math.max(0, Math.min(L, a)));
        const e = (cx / Math.max(0.05, r.rs)) ** 2 + ((cy - r.zm) / Math.max(0.05, r.rv)) ** 2;
        if (col === 0xdfe3e7) c = 'plain';
        else if (e < 1.3) c = 'fus';
        else if (col === 0xffffff && Math.abs(cx) < 0.6 && cy > r.zm) c = 'fin';
      }
    } else if (kind === 'engine') {
      if (isTP && col === C_BLADE) { c = 'drop'; (cx < 0 ? blades.L : blades.R).push(i); }
      else if (col === 0xffffff) c = isTP ? 'sw2' : 'sw0';
    } else if (kind === 'wing') {
      if (col === 0xffffff || col === 0xe6e6e6 || col === 0xf2f2f2 || col === 0xd9d9d9) c = 'sw1';   // ה-winglets בצבע הזנב
    }
    cls[i] = c;
    if (c === 'fin') for (let k = 0; k < 3; k++) {
      const y = P[(v0 + k) * 3 + 1], z = P[(v0 + k) * 3 + 2];
      finBox.z0 = Math.min(finBox.z0, z); finBox.z1 = Math.max(finBox.z1, z); finBox.y0 = Math.min(finBox.y0, y); finBox.y1 = Math.max(finBox.y1, y);
    }
  }
  // ---- המדחפים: המרכז והרדיוס מהלהבים שהוצאו ----
  const props = [];
  for (const side of ['L', 'R']) {
    const list = blades[side]; if (!list.length) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const i of list) for (let k = 0; k < 3; k++) { const v = (i * 3 + k) * 3; x += P[v]; y += P[v + 1]; z += P[v + 2]; n++; }
    x /= n; y /= n; z /= n;
    let r = 0;
    for (const i of list) for (let k = 0; k < 3; k++) { const v = (i * 3 + k) * 3; r = Math.max(r, Math.hypot(P[v] - x, P[v + 1] - y)); }
    props.push({ x, y, z, r });
  }
  // ---- הרשת: מיקום, נורמל, צבע (ליניארי), uv, חלון ----
  const keep = []; for (let i = 0; i < nT; i++) if (cls[i] !== 'drop') keep.push(i);
  const N = keep.length * 3;
  const pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), colA = new Float32Array(N * 3), uv = new Float32Array(N * 2), win = new Float32Array(N);
  // נורמלים חלקים לחלקים שאינם הפיוזלאז׳: ממוצע של נורמלי המשטחים הסמוכים עד 40°
  const fn = new Float32Array(nT * 3);
  for (let i = 0; i < nT; i++) {
    const a = i * 9, ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[a + 6] - P[a], vy = P[a + 7] - P[a + 1], vz = P[a + 8] - P[a + 2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1;
    fn[i * 3] = x / l; fn[i * 3 + 1] = y / l; fn[i * 3 + 2] = z / l;
  }
  const qk = (v) => Math.round(P[v * 3] * 200) + ',' + Math.round(P[v * 3 + 1] * 200) + ',' + Math.round(P[v * 3 + 2] * 200);
  const around = new Map();
  for (const i of keep) { if (cls[i] === 'fus') continue; for (let k = 0; k < 3; k++) { const q = qk(i * 3 + k); let l = around.get(q); if (!l) around.set(q, (l = [])); l.push(i); } }
  const COS = Math.cos((40 * Math.PI) / 180);
  let o = 0;
  const fz = finBox.z1 - finBox.z0 || 1, fy = finBox.y1 - finBox.y0 || 1;
  for (const i of keep) {
    const c = cls[i];
    const vs = [];
    for (let k = 0; k < 3; k++) {
      const v = i * 3 + k, x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
      pos[(o + k) * 3] = x; pos[(o + k) * 3 + 1] = y; pos[(o + k) * 3 + 2] = z;
      colA[(o + k) * 3] = lin(C[v * 3]); colA[(o + k) * 3 + 1] = lin(C[v * 3 + 1]); colA[(o + k) * 3 + 2] = lin(C[v * 3 + 2]);
      vs.push(v);
    }
    const g0 = [fn[i * 3], fn[i * 3 + 1], fn[i * 3 + 2]];
    const col = key8(C[i * 9], C[i * 9 + 1], C[i * 9 + 2]);
    if (c === 'fus') {
      // נורמל אנליטי של הפיוזלאז׳ ו-UV גלילי
      const vv = [];
      for (let k = 0; k < 3; k++) {
        const v = vs[k], x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
        const a = Math.max(0.01, Math.min(L - 0.01, z + yN)), r = F(a);
        const th = Math.atan2((y - r.zm) / Math.max(0.05, r.rv), -x / Math.max(0.05, r.rs));
        let n = fusN(F, yN, a, th); n = [-n[0], n[2], -n[1]];
        if (n[0] * g0[0] + n[1] * g0[1] + n[2] * g0[2] < 0) n = [-n[0], -n[1], -n[2]];
        nor[(o + k) * 3] = n[0]; nor[(o + k) * 3 + 1] = n[1]; nor[(o + k) * 3 + 2] = n[2];
        let vc = 0.25 - th / (Math.PI * 2); vc -= Math.floor(vc);
        vv.push(vc);
        uv[(o + k) * 2] = Math.max(0, Math.min(1, a / L)) * FUS_U;
      }
      // התפר בשדרה: משולש שחוצה אותו — לאותו צד
      const hi = Math.max(...vv), lo = Math.min(...vv);
      if (hi - lo > 0.5) for (let k = 0; k < 3; k++) if (vv[k] < 0.5) vv[k] += 1;
      if (Math.max(...vv) > ROW_V1) for (let k = 0; k < 3; k++) vv[k] -= 1;
      for (let k = 0; k < 3; k++) uv[(o + k) * 2 + 1] = (vv[k] - ROW_V0) / (ROW_V1 - ROW_V0);
      if (col === C_WIN) for (let k = 0; k < 3; k++) win[o + k] = 1;
    } else {
      for (let k = 0; k < 3; k++) {
        const list = around.get(qk(vs[k])) || [i];
        let nx = 0, ny = 0, nz = 0;
        for (const j of list) {
          const d = g0[0] * fn[j * 3] + g0[1] * fn[j * 3 + 1] + g0[2] * fn[j * 3 + 2];
          if (Math.abs(d) < COS) continue;
          const s = d < 0 ? -1 : 1;
          nx += s * fn[j * 3]; ny += s * fn[j * 3 + 1]; nz += s * fn[j * 3 + 2];
        }
        const l = Math.hypot(nx, ny, nz) || 1;
        nor[(o + k) * 3] = nx / l; nor[(o + k) * 3 + 1] = ny / l; nor[(o + k) * 3 + 2] = nz / l;
      }
      if (c === 'fin') {
        let cx = 0; for (let k = 0; k < 3; k++) cx += P[vs[k] * 3];
        const left = cx < 0;
        for (let k = 0; k < 3; k++) {
          const v = vs[k], y = P[v * 3 + 1], z = P[v * 3 + 2];
          const s = (z - finBox.z0) / fz, h = (finBox.y1 - y) / fy;
          uv[(o + k) * 2] = left ? TL_U0 + (1 - s) * T_DU : TR_U0 + s * T_DU;
          uv[(o + k) * 2 + 1] = Math.max(0.004, Math.min(0.996, h));
        }
      } else if (c && c.startsWith('sw')) {
        const kk = Number(c.slice(2));
        for (let k = 0; k < 3; k++) { uv[(o + k) * 2] = SW_U; uv[(o + k) * 2 + 1] = swatchV(kk); }
      } else {
        for (let k = 0; k < 3; k++) { uv[(o + k) * 2] = -1; uv[(o + k) * 2 + 1] = -1; }
      }
    }
    o += 3;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colA, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aWin', new THREE.BufferAttribute(win, 1));
  geo.computeBoundingSphere();
  // ---- נקודות האורות (במערכת המטוס) ----
  let tipX = 0, tipY = 0, tipZ = 0;
  for (let v = 0; v < nV; v++) if (kindOf[(v / 3) | 0] === 'wing' && Math.abs(P[v * 3]) > tipX) { tipX = Math.abs(P[v * 3]); tipY = P[v * 3 + 1]; tipZ = P[v * 3 + 2]; }
  // שורש הכנף: קצה הכנף הקדמי ליד הפיוזלאז׳ (לאורות הנחיתה)
  const R = TYPES[type].fw / 2;
  // התחנות של הכנף (x קבוע) — הקצה הקדמי בשתי התחנות הפנימיות, ואינטרפולציה ל-R + 1.2
  const st = new Map();
  for (let v = 0; v < nV; v++) {
    if (kindOf[(v / 3) | 0] !== 'wing' || P[v * 3] <= 0) continue;
    const kx = Math.round(P[v * 3] * 20) / 20, z = P[v * 3 + 2];
    const e = st.get(kx);
    if (!e || z < e.z) st.set(kx, { x: kx, z, y: P[v * 3 + 1] });
  }
  const sts = [...st.values()].sort((a, b) => a.x - b.x);
  const s0 = sts[0] || { x: R, z: 0, y: 2 }, s1 = sts.find((s) => s.x > s0.x + 1) || s0;
  const fr = s1 === s0 ? 0 : Math.max(0, Math.min(1, (R + 1.2 - s0.x) / (s1.x - s0.x)));
  const rootZ = s0.z + (s1.z - s0.z) * fr, rootY = s0.y + (s1.y - s0.y) * fr;
  const aMid = 0.42 * L, rMid = F(aMid), rEnd = F(L - 0.3);
  const anchors = {
    navL: [-tipX - 0.08, tipY + 0.05, tipZ + 0.3], navR: [tipX + 0.08, tipY + 0.05, tipZ + 0.3],
    tail: [0, rEnd.zm, L - yN + 0.15],
    beaconTop: [0, rMid.zm + rMid.rv + 0.12, aMid - yN], beaconBot: [0, rMid.zm - rMid.rv - 0.1, aMid - yN + 2],
    strobeL: [-tipX - 0.08, tipY + 0.05, tipZ + 0.7], strobeR: [tipX + 0.08, tipY + 0.05, tipZ + 0.7],
    landL: [-(R + 1.2), rootY - 0.15, rootZ + 0.1], landR: [R + 1.2, rootY - 0.15, rootZ + 0.1],
    nose: [0, (m.legs[2] ? m.legs[2].y1 : 1.6) * 0.7, -0.35],
  };
  return {
    geo, tris: N / 3, info: m.info, props, anchors,
    gear: { legs: m.legs.map((l) => ({ ...l })), tyres: m.tyres.map((t) => ({ ...t })) },
  };
}

/** החלקים של הגלגלים לסוג: [{ leg (אינדקס), kind: 'tyre'|'strut', local: Matrix4 (ביחס לציר הקיפול), spin }] וצירי הקיפול */
export function gearParts(g) {
  const legs = g.legs.map((l) => ({ x: l.x, z: l.z, top: l.y1, bot: l.y0, r: l.r, nose: Math.abs(l.z) < 0.5 }));
  const parts = [];
  const M = (pos, quat, sc) => new THREE.Matrix4().compose(new THREE.Vector3(...pos), quat || new THREE.Quaternion(), new THREE.Vector3(...sc));
  const qX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);   // גליל y → ציר z
  const qZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);   // גליל y → ציר x
  legs.forEach((l, li) => {
    // הרגל: גליל מהציר העליון עד הסרן
    parts.push({ leg: li, kind: 'strut', local: M([0, -(l.top - l.bot) / 2, 0], null, [l.r, l.top - l.bot, l.r]) });
    // הצמיגים של הרגל
    const mine = g.tyres.filter((t) => Math.abs(t.x - l.x) < 1.2 && Math.abs(t.z - l.z) < 2.2);
    const zs = [...new Set(mine.map((t) => Math.round(t.z * 100) / 100))];
    for (const t of mine) parts.push({ leg: li, kind: 'tyre', spin: true, r: t.r, pos: [t.x - l.x, t.y - l.top, t.z - l.z], sc: [t.w, t.r, t.r] });
    for (const z of zs) {   // סרן
      const row = mine.filter((t) => Math.abs(t.z - z) < 0.05);
      const x0 = Math.min(...row.map((t) => t.x)), x1 = Math.max(...row.map((t) => t.x));
      parts.push({ leg: li, kind: 'strut', local: M([(x0 + x1) / 2 - l.x, row[0].y - l.top, z - l.z], qZ, [0.08, x1 - x0, 0.08]) });
    }
    if (zs.length > 1) {   // ה-bogie
      const z0 = Math.min(...zs), z1 = Math.max(...zs);
      parts.push({ leg: li, kind: 'strut', local: M([0, mine[0].y - l.top + 0.05, (z0 + z1) / 2 - l.z], qX, [0.12, z1 - z0 + 0.4, 0.12]) });
    }
  });
  return { legs, parts };
}

/** הגאומטריות היחידה: צמיג (גליל לאורך x, רוחב 1, רדיוס 1), רגל (גליל לאורך y, גובה 1, רדיוס 1), מדחף (6 להבים, רדיוס 1, ציר z) */
export function unitGeos() {
  const tyre = new THREE.CylinderGeometry(1, 1, 1, 16, 1);
  tyre.rotateZ(Math.PI / 2);
  // חישוק בהיר בצדדים: צבע לפי הנורמל
  const tc = [], tn = tyre.attributes.normal;
  for (let i = 0; i < tn.count; i++) { const side = Math.abs(tn.getX(i)) > 0.9; const p = tyre.attributes.position; const rr = Math.hypot(p.getY(i), p.getZ(i)); const c = side && rr < 0.62 ? 0.35 : 0.018; tc.push(c, c, c); }
  tyre.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3));
  const strut = new THREE.CylinderGeometry(1, 1, 1, 8, 1);
  const prop = new THREE.BufferGeometry();
  const pp = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, w0 = 0.09, w1 = 0.035, r0 = 0.15;
    const p = (r, w) => [Math.cos(a) * r - Math.sin(a) * w, Math.sin(a) * r + Math.cos(a) * w, w * 0.6];
    const A = p(r0, -w0), B = p(1, -w1), Cc = p(1, w1), D = p(r0, w0);
    pp.push(...A, ...B, ...Cc, ...A, ...Cc, ...D);
  }
  prop.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
  prop.computeVertexNormals();
  return { tyre, strut, prop };
}
