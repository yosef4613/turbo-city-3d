// שדה התעופה החי — הפריסה המשותפת (סבב 3). קוד טהור, בלי three ובלי מצב: אותו קלט (world) → אותה פריסה.
// עותק זהה נמצא ב-src/systems/city/airport/layout.js (מערכת לא מייבאת מתיקייה של מערכת אחרת) — כשמשנים אחד, מעתיקים לשני.
// city מציירת לפיה את החניות, הקווים, האורות והשרוולים; traffic מזיזה לפיה את המטוסים.
// צירים: X מזרחה, Z דרומה, Y למעלה; heading — 0 צפון (‎-Z), עם כיוון השעון; וקטור הכיוון (sin h, ‎-cos h).
// נקודת הייחוס של מטוס: גלגל האף על הקרקע (כמו planeMesh: האף ל-‎-Z, ימין ל-‎+X, y=0 בקרקע).

/** המידות של המטוסים שבשימוש (מ-quarry/vehicles/planes.js: TYPES ו-planeMesh().info) — במטרים אמיתיים */
export const PLANE_INFO = {
  'AC-NB-01': { cls: 'C', L: 44.51, noseZ: -7.57, mainZ: 15.54, span: 35.8, H: 11.76, fw: 4.0, fh: 4.0, zb: 1.65, door: 0.1, he: 'צר־גוף (A321neo)', vr: 72, vapp: 69, acc: 2.6, dec: 2.6 },
  'AC-MW-01': { cls: 'E', L: 62.81, noseZ: -10.68, mainZ: 23.02, span: 60.12, H: 17.02, fw: 5.77, fh: 5.97, zb: 1.95, door: 0.109, he: 'רחב־גוף (787‑9)', vr: 76, vapp: 72, acc: 2.85, dec: 2.5 },
  'AC-RJ-01': { cls: 'C', L: 41.5, noseZ: -7.06, mainZ: 14.18, span: 35.12, H: 10.91, fw: 3.01, fh: 3.35, zb: 1.35, door: 0.09, he: 'סילון אזורי (E195‑E2)', vr: 67, vapp: 65, acc: 2.7, dec: 2.7 },
  'AC-TP-01': { cls: 'C', L: 32.8, noseZ: -5.58, mainZ: 10.48, span: 28.4, H: 8.35, fw: 2.75, fh: 2.75, zb: 1.15, door: 0.105, he: 'טורבו־פרופ ארוך (Dash 8‑400)', vr: 56, vapp: 58, acc: 2.2, dec: 2.4 },
  'AC-CG-01': { cls: 'E', L: 63.73, noseZ: -10.83, mainZ: 23.15, span: 64.8, H: 18.6, fw: 6.2, fh: 6.2, zb: 2.05, door: 0.105, he: 'מטען רחב־גוף (777F)', vr: 78, vapp: 74, acc: 2.7, dec: 2.4 },
  // r9-planes: שתי קומות, מטען כבד ; r10-planes: צר־גוף קטן וטורבו־פרופ מטען (במקום שני הדגמים הישנים שישבו על המזהים האלה)
  'AC-LG-01': { cls: 'E', L: 70.7, noseZ: -12.02, mainZ: 25.8, span: 67.4, H: 19.41, fw: 6.5, fh: 6.5, zb: 2.45, door: 0.121, he: 'שתי קומות (747‑8)', vr: 82, vapp: 76, acc: 2.6, dec: 2.5 },
  'AC-HC-01': { cls: 'F', L: 67.13, noseZ: -11.41, mainZ: 24.4, span: 73.3, H: 21.08, fw: 7.1, fh: 8.0, zb: 1.35, door: 0.14, he: 'מטען כבד (An‑124)', vr: 76, vapp: 70, acc: 2.4, dec: 2.4, visor: true },
  'AC-QJ-01': { cls: 'C', L: 38.7, noseZ: -6.58, mainZ: 13.58, span: 35.08, H: 11.5, fw: 3.5, fh: 3.7, zb: 1.4, door: 0.1, he: 'צר־גוף קטן (A220)', vr: 66, vapp: 63, acc: 2.8, dec: 2.7 },
  'AC-TB-01': { cls: 'C', L: 27.17, noseZ: -4.62, mainZ: 8.77, span: 27.05, H: 7.75, fw: 2.86, fh: 2.86, zb: 0.95, door: 0.87, he: 'טורבו־פרופ מטען (ATR 72F)', vr: 54, vapp: 56, acc: 2.1, dec: 2.4 },
  // r10-planes: רחבי־הגוף החדשים. fold — קצות כנף שמתקפלים על הקרקע (ops.js פורש לפני ההמראה)
  'AC-XW-01': { cls: 'E', L: 66.8, noseZ: -11.36, mainZ: 23.76, span: 64.75, H: 17.05, fw: 5.96, fh: 6.09, zb: 2.05, door: 0.1, he: 'רחב־גוף חדש (A350)', vr: 77, vapp: 72, acc: 2.85, dec: 2.5 },
  'AC-XG-01': { cls: 'E', L: 70.9, noseZ: -12.05, mainZ: 25.52, span: 64.85, H: 19.6, fw: 6.2, fh: 6.2, zb: 2.55, door: 0.1, he: 'רחב־גוף ענק (777X)', vr: 80, vapp: 74, acc: 2.8, dec: 2.5, fold: true },
  // r10-ga: תעופה כללית. fixed — גלגלים קבועים (fleet.js לא מקפל)
  'AC-BJ-01': { cls: 'A', L: 20.9, noseZ: -3.55, mainZ: 7.84, span: 20.26, H: 6.1, fw: 2.25, fh: 2.3, zb: 0.95, door: 0.197, he: 'סילון מנהלים', vr: 58, vapp: 60, acc: 2.9, dec: 2.8 },
  'AC-PR-01': { cls: 'A', L: 8.28, noseZ: -1.15, mainZ: 1.7, span: 11, H: 2.72, fw: 1.12, fh: 1.42, zb: 0.62, door: 0.31, he: 'מטוס קל', vr: 30, vapp: 33, acc: 2.0, dec: 2.2, fixed: true },
};

/** הדלת הקדמית־שמאלית של מטוס (L1) — במערכת של המטוס (גלגל האף = 0): {x, y, z}. y = גובה הסף מעל הקרקע */
export function doorLocal(type) {
  const t = PLANE_INFO[type] || PLANE_INFO['AC-NB-01'];
  return { x: -(t.fw / 2) * 0.97, y: t.zb + 0.42 * t.fh, z: t.noseZ + t.door * t.L };
}

/** מקומי → עולם (גלגל האף ב-(x,z), כיוון h) */
export function toWorld(x, z, h, lx, lz) {
  const s = Math.sin(h), c = Math.cos(h);
  // קדימה (‎-lz) = (sin h, ‎-cos h); ימינה (+lx) = (cos h, sin h)
  return [x + lx * c - lz * s, z + lx * s + lz * c];
}

/** קו עם פינות מעוגלות: נקודות [x,z] ורדיוס לכל פינה → דגימות {x,z,h,s} כל step מטר (h — כיוון התנועה) */
export function filletPath(pts, radius = 25, step = 2) {
  const P = pts.map((p) => [p[0], p[1]]);
  const R = Array.isArray(radius) ? radius : P.map(() => radius);
  const segs = []; // {type:'line', a, b} | {type:'arc', c, r, a0, a1, dir}
  let cur = P[0];
  for (let i = 1; i < P.length; i++) {
    const b = P[i];
    if (i === P.length - 1) { segs.push({ type: 'line', a: cur, b }); break; }
    const n = P[i + 1];
    const d1 = norm(b[0] - P[i - 1][0], b[1] - P[i - 1][1]), d2 = norm(n[0] - b[0], n[1] - b[1]);
    const cross = d1[0] * d2[1] - d1[1] * d2[0], dot = d1[0] * d2[0] + d1[1] * d2[1];
    const ang = Math.atan2(cross, dot); // זווית הפנייה
    if (Math.abs(ang) < 1e-4) { continue; }
    const r = Math.min(R[i] || 0, 0.5 * Math.min(dist(cur, b), dist(b, n)) / Math.max(1e-3, Math.tan(Math.abs(ang) / 2)));
    const t = r * Math.tan(Math.abs(ang) / 2);
    const p1 = [b[0] - d1[0] * t, b[1] - d1[1] * t], p2 = [b[0] + d2[0] * t, b[1] + d2[1] * t];
    segs.push({ type: 'line', a: cur, b: p1 });
    const sgn = Math.sign(cross); // >0: פנייה ימינה (בצירים X מזרח, Z דרום)
    const c = [p1[0] - d1[1] * r * sgn, p1[1] + d1[0] * r * sgn];
    const a0 = Math.atan2(p1[1] - c[1], p1[0] - c[0]);
    segs.push({ type: 'arc', c, r, a0, da: ang });
    cur = p2;
  }
  const out = [];
  let s = 0;
  const push = (x, z, dx, dz) => {
    const h = (Math.atan2(dx, -dz) + Math.PI * 2) % (Math.PI * 2);
    if (out.length) { const q = out[out.length - 1]; s += Math.hypot(x - q.x, z - q.z); }
    out.push({ x, z, h, s });
  };
  for (const g of segs) {
    if (g.type === 'line') {
      const L = dist(g.a, g.b); if (L < 1e-6) continue;
      const d = [(g.b[0] - g.a[0]) / L, (g.b[1] - g.a[1]) / L];
      const n = Math.max(1, Math.ceil(L / step));
      for (let k = out.length ? 1 : 0; k <= n; k++) push(g.a[0] + d[0] * L * k / n, g.a[1] + d[1] * L * k / n, d[0], d[1]);
    } else {
      const L = Math.abs(g.da) * g.r, n = Math.max(2, Math.ceil(L / step));
      for (let k = 1; k <= n; k++) {
        const a = g.a0 + g.da * k / n;
        const x = g.c[0] + Math.cos(a) * g.r, z = g.c[1] + Math.sin(a) * g.r;
        const sg = Math.sign(g.da);
        push(x, z, -Math.sin(a) * sg, Math.cos(a) * sg);
      }
    }
  }
  return out;
}
const norm = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** דגימה של מסלול (מ-filletPath) במרחק s → {x, z, h} (אינטרפולציה; h — בזווית הקצרה) */
export function sampleAt(path, s, out = {}) {
  const n = path.length;
  if (s <= 0) { out.x = path[0].x; out.z = path[0].z; out.h = path[0].h; return out; }
  if (s >= path[n - 1].s) { const q = path[n - 1]; out.x = q.x; out.z = q.z; out.h = q.h; return out; }
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path[m].s <= s) lo = m; else hi = m; }
  const a = path[lo], b = path[hi], t = (s - a.s) / Math.max(1e-6, b.s - a.s);
  out.x = a.x + (b.x - a.x) * t; out.z = a.z + (b.z - a.z) * t;
  let dh = b.h - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  out.h = (a.h + dh * t + Math.PI * 2) % (Math.PI * 2);
  return out;
}

const findArea = (world, id, kind) => (world.areas || []).find((a) => a.id === id) || (world.areas || []).find((a) => a.kind === kind);
const bbox = (poly) => {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { x0, x1, z0, z1 };
};

/**
 * airportLayout(world) → הפריסה, או null כשאין שדה תעופה בנתונים.
 * {
 *   ground: 3,                         // גובה הקרקע בשדה (שטוח)
 *   runway: {x0, x1, z, w, thr, tdz, end}, taxi: {z, x0, x1, xM, w}, ga: {z, x0, x1, z0, z1}, // ציר ההסעה הראשי ומסלול ההמראה (מזרחה)
 *   terminal: {x0, x1, zFace, h}, apron: {x0, x1, z0, z1},
 *   stands: [{ id, name, x, zNose, cls, gate (מספר שער או null), airline (חברת התעופה של השער; null — כל חברה), bridge: {rot:{x,z,y}, rest:{yaw, len}} | null, types:[…] }],
 *   lines: [[[x,z]…]…]                 // קווי ההסעה הצהובים (קווי אמצע)
 *   taxiEdges: [[[x,z]…]…]             // קצות מסלולי ההסעה — לאורות הכחולים
 *   paved: [[[x,z]…]…]                 // מצולעי אספלט/בטון נוספים (קישורים, הרחבת הרחבה)
 *   tower: {x, z, h}, view: {x, z, heading}, windsock: {x, z}, fence: [[x,z]…] (קו פתוח), papi: {x, z}
 * }
 */
export function airportLayout(world) {
  if (!world) return null;
  const rw = findArea(world, 'runway', 'runway');
  const term = (world.buildings || []).find((b) => b.poi === 'airport_terminal') || (world.buildings || []).find((b) => b.style === 'terminal');
  if (!rw || !term) return null;
  const R = bbox(rw.poly), T = bbox(term.poly);
  const field = findArea(world, 'airport', 'airfield');
  const F = field ? bbox(field.poly) : { x0: R.x0 - 70, x1: R.x1 + 90, z0: T.z0 - 4, z1: R.z1 + 136 };
  const ground = 3;
  const runway = { x0: R.x0, x1: R.x1, z: (R.z0 + R.z1) / 2, w: R.z1 - R.z0, y: ground + 0.08 };
  runway.thr = runway.x0;            // סף המסלול (נוחתים מזרחה)
  runway.tdz = runway.x0 + 300;      // נקודת המגע
  runway.end = runway.x1;
  const zFace = T.z1;
  const terminal = { x0: T.x0, x1: T.x1, zFace, h: term.h || 18 };
  const taxi = { zH: zFace + 108, z: zFace + 94, x0: runway.x0 + 90, x1: runway.x1 - 85, xM: runway.x0 + 1340, w: 23 };   // 3522: 94 מ' מהחזית. zH — קו לגדולים (מוטה מעל 50): רחוק מהזנבות שבשערים, וקצה הכנף עדיין לפני המסלול
  const apron = { x0: 1480, x1: 2236, z0: zFace, z1: taxi.z - taxi.w / 2 };
  // ---- החניות ----
  const stands = [];
  const W = { C: 43, E: 67 };
  const seq = ['C', 'C', 'E', 'C', 'C', 'E', 'C', 'C'];
  // חברת התעופה של כל שער (השלט מעל השרוול, לוח היציאות, והעטיפה של המטוס שחונה בו — תמיד אותה חברה)
  const GATE_AIRLINE = ['aurelia', 'zebrano', 'sunbeak', 'coral', 'confetti', 'tidewind', 'mirage', 'skyline'];
  const total = seq.reduce((a, c) => a + W[c], 0);
  let x = T.x0 + (T.x1 - T.x0 - total) / 2;
  seq.forEach((cls, i) => {
    const xc = x + W[cls] / 2; x += W[cls];
    const zNose = zFace + (cls === 'E' ? 4 : 8);
    const rx = xc - (cls === 'E' ? 16 : 12);
    stands.push({
      id: 'G' + (i + 1), name: 'שער ' + (i + 1), gate: i + 1, x: xc, zNose, cls, airline: GATE_AIRLINE[i],
      types: cls === 'E' ? ['AC-MW-01', 'AC-LG-01', 'AC-XW-01', 'AC-XG-01', 'AC-NB-01'] : ['AC-NB-01', 'AC-RJ-01', 'AC-TP-01', 'AC-QJ-01'],
      bridge: { rot: { x: rx, z: zFace + 3.6, y: ground + 4.4 }, rest: { yaw: Math.atan2(-0.12, 1) + Math.PI / 2, len: 11 } },
    });
  });
  // חניות מרוחקות: אזוריות מזרחית לטרמינל, מטען מערבית (ליד ההאנגרים)
  for (let i = 0; i < 3; i++) stands.push({ id: 'R' + (i + 1), name: 'חנייה ' + (21 + i), gate: null, airline: null, x: T.x1 + 26 + i * 36, zNose: zFace + 10, cls: 'C', types: ['AC-TP-01', 'AC-TB-01'], bridge: null });
  for (let i = 0; i < 2; i++) stands.push({ id: 'K' + (i + 1), name: 'מטען ' + (i + 1), gate: null, airline: null, cargo: true, x: T.x0 - 140 + i * 73, zNose: zFace + 7, cls: 'E', types: i ? ['AC-CG-01', 'AC-TB-01'] : ['AC-HC-01', 'AC-CG-01'], bridge: null });   // K1 — גם למטען הכבד: רחב, ולפניו דרך המשאיות (paved)
  // r10-flights: תעופה כללית — סילוני מנהלים ומטוסים קלים, ברחבה משלהם במערב השדה (ליד ההאנגרים). נדחפים לנתיב ga.z ולא לציר הראשי
  const ga = { z: zFace + 62, x0: 1128, x1: 1286, z0: zFace + 12, z1: taxi.z - taxi.w / 2 };
  for (let i = 0; i < 5; i++) stands.push({ id: 'A' + (i + 1), name: 'תעופה כללית ' + (i + 1), gate: null, airline: null, ga: true, x: 1152 + i * 28, zNose: zFace + 20, cls: 'A', types: i > 2 ? ['AC-BJ-01', 'AC-PR-01'] : ['AC-BJ-01'], bridge: null });
  // ---- קווי ההסעה ----
  const lines = [];
  const xW = taxi.x0, xE = taxi.x1, xM = taxi.xM;   // xM — היציאה האמצעית (צרי־גוף)
  lines.push([[xW, taxi.z], [xE, taxi.z]], [[xW, taxi.zH], [xE, taxi.zH]]);
  // קישור מערבי: מהציר אל המסלול (עלייה למסלול לכיוון מזרח) ; קישור מזרחי: יציאה מהמסלול צפונה
  lines.push(filletPath([[xW, taxi.z], [xW, runway.z], [xW + 60, runway.z]], 22, 3).map((p) => [p.x, p.z]));
  lines.push(filletPath([[xE - 60, runway.z], [xE, runway.z], [xE, taxi.z]], 28, 3).map((p) => [p.x, p.z]));
  lines.push(filletPath([[xM - 60, runway.z], [xM, runway.z], [xM, taxi.z], [xM - 60, taxi.z]], 28, 3).map((p) => [p.x, p.z]));
  lines.push(filletPath([[ga.x1 - 8, ga.z], [xW, ga.z], [xW, taxi.z]], 20, 3).map((p) => [p.x, p.z]));
  for (const s of stands) {
    if (s.ga) { lines.push([[s.x, standOriginZ(s, 'AC-BJ-01') - 2], [s.x, taxi.z]]); continue; }
    const zO = standOriginZ(s, 'AC-NB-01');
    const zA = taxi.z - 26;
    lines.push([[s.x, zO - 2], [s.x, zA]]);
    for (const sd of [-1, 1]) lines.push(filletPath([[s.x, zA - 1], [s.x, taxi.z], [s.x + sd * 40, taxi.z]], 25, 2).map((p) => [p.x, p.z]));
  }
  // קצות מסלולי ההסעה (לאורות הכחולים): שני צידי הציר הראשי והקישורים
  const hw = taxi.w / 2;
  const taxiEdges = [
    [[xW + 30, taxi.zH + hw], [xM - 30, taxi.zH + hw]],
    [[xM + 30, taxi.zH + hw], [xE - 34, taxi.zH + hw]],
    [[apron.x1 + 6, taxi.z - hw], [xE - 34, taxi.z - hw]],
    [[ga.x1 + 6, taxi.z - hw], [apron.x0 - 6, taxi.z - hw]],
    [[xW - hw, ga.z - 4], [xW - hw, runway.z - runway.w / 2 - 6]],
    [[xW + hw, taxi.zH + hw + 8], [xW + hw, runway.z - runway.w / 2 - 6]],
    [[xM + hw, taxi.zH + hw + 8], [xM + hw, runway.z - runway.w / 2 - 6]],
    [[xM - hw, taxi.zH + hw + 8], [xM - hw, runway.z - runway.w / 2 - 6]],
    [[xE + hw, taxi.z - 10], [xE + hw, runway.z - runway.w / 2 - 6]],
    [[xE - hw, taxi.zH + hw + 8], [xE - hw, runway.z - runway.w / 2 - 6]],
  ];
  // מצולעי אספלט: הקישורים (רוחב 23) והרחבת הרחבה
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const paved = [
    rect(xW - hw, taxi.z - hw, xW + hw, runway.z - runway.w / 2 + 2),
    rect(xE - hw, taxi.z - hw, xE + hw, runway.z - runway.w / 2 + 2),
    rect(xM - hw, taxi.zH + hw - 0.5, xM + hw, runway.z - runway.w / 2 + 2),
    rect(ga.x0, ga.z0, ga.x1, ga.z1 + 0.5),                                 // הרחבה של התעופה הכללית
    rect(xW - hw, ga.z - 11, ga.x0 + 0.5, ga.z1 + 0.5),                    // הנתיב שלה אל הקישור המערבי
    rect(ga.x1 - 0.5, taxi.z - hw - 14, apron.x0 + 0.5, taxi.z - hw + 0.5), // כביש השירות, מהרחבה הראשית
    rect(xW - 30, taxi.z - hw, xE + 30, taxi.zH + hw),
    rect(T.x0 - 290, zFace - 25, T.x0 - 84, zFace + 1),   // דרך המשאיות אל האף הנפתח (bigload.js)
    rect(apron.x0, apron.z0, apron.x1, apron.z1 + 0.5),
  ];
  const tb = (world.buildings || []).find((b) => b.style === 'control_tower');
  const tower = tb ? (() => { const B = bbox(tb.poly); return { x: (B.x0 + B.x1) / 2, z: (B.z0 + B.z1) / 2, h: tb.h || 44 }; })() : null;
  // נקודת התצפית: מחוץ לגדר, בקצה המזרחי ומדרום לציר — ההמראות עוברות מעליה ב-20–50 מ'
  const view = { x: F.x1 + 16, z: runway.z + 52, heading: (3 * Math.PI) / 2 };
  const windsock = { x: runway.tdz + 40, z: runway.z + runway.w / 2 + 34 };
  const papi = { x: runway.tdz, z: runway.z - runway.w / 2 - 16 };
  // הגדר: מהפינה המערבית של הטרמינל, סביב השדה, אל הפינה המזרחית (קו פתוח — הטרמינל הוא חלק מהגבול)
  const zN = T.z0 + 24;
  const fence = [[T.x0, zN], [F.x0, zN], [F.x0, F.z1], [F.x1, F.z1], [F.x1, zN], [T.x1, zN]];
  return { ground, runway, taxi, ga, terminal, apron, stands, lines, taxiEdges, paved, tower, view, windsock, papi, fence, field: F };
}

/** הנקודה של גלגל האף כשהמטוס חונה בחנייה s (האף בצפון, אל הטרמינל) */
export function standOriginZ(s, type) {
  const t = PLANE_INFO[type] || PLANE_INFO['AC-NB-01'];
  return s.zNose - t.noseZ;
}

/** החברות: נוסעים (8) ומטען (4) — כמו בקטלוג העטיפות (quarry/liveries/catalog.js) */
export const PASSENGER_AIRLINES = ['aurelia', 'sunbeak', 'zebrano', 'coral', 'tidewind', 'mirage', 'confetti', 'skyline'];
export const CARGO_AIRLINES = ['crateway', 'boxline', 'swiftpak', 'pelicarga'];
