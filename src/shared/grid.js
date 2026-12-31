// רשת החשמל של העיר (פרק 9, m54 "חלונות שנדלקים לבד"): לכל רובע מספר אחד 0..1 — כמה מהבתים שלו מחוברים.
// הכול ב-uniform: אין אורות שנוספים או יורדים, אין חומר חדש ואין העלאה לכרטיס. כשהרשת תקינה (uGridOn = 0) השיידר יוצא מיד.
// בלוק של ~36 מ' נדלק בבת אחת, וכל בלוק בזמן שלו (לפי מספר קבוע מהמקום) — ולכן p שעולה מ-0 ל-1 נראה כמו גל של חלונות.
// לא נשמר: מי שמחשיך (הבמה של m54) מחזיר ב-reset(), וטעינה תמיד מתחילה עם חשמל.
//
// הרובעים לפי מצולעי world.districts, מקורבים לישרים (מתאימים למתגים של חדר הפיקוד, rooms/power.js · SEC):
// 0 מרכז העסקים · 1 העיר העתיקה · 2 המרינה והאי · 3 הנמל והשדה · 4 הפרברים · 5 הגבעות
export const SECTORS = ['downtown', 'oldtown', 'marina', 'port_airport', 'suburbs', 'hills'];
export const BLOCK = 36;
export const GRID_U = { uGrid: { value: new Float32Array(6).fill(1) }, uGridOn: { value: 0 } };

// מרכז העסקים: מלבן מסובב (הפינות 1583,1161 · 2460,1109 · 2513,2007 · 1636,2058)
const DT = { x: 2048.1, z: 1584, c: 0.99827, s: 0.05875, a: 439.5, b: 449.6 };

/** הרובע של נקודה (אותו חישוב כמו ב-GRID_GLSL) */
export function sectorAt(x, z) {
  const dx = x - DT.x, dz = z - DT.z;
  if (Math.abs(dx * DT.c - dz * DT.s) < DT.a && Math.abs(dx * DT.s + dz * DT.c) < DT.b) return 0;
  if (x > 1118 && x < 1625 && z > 1395 && z < 2270) return 1;
  if (z > 2360 && z > 2380 + Math.max(0, x - 1185) * 1.3 && z < 3120 || z >= 3120) return 3;
  if (x < 1100) return 2;
  if (x > 2480 && z < 320 + (x - 2480) * 1.05) return 5;
  return 4;
}
export const GRID_GLSL = /* glsl */`
#ifndef TC_GRID
#define TC_GRID
uniform float uGrid[6]; uniform float uGridOn;
// 1 — יש חשמל בבלוק של הנקודה, 0 — אין
float gridPw(vec2 p){
  if (uGridOn < 0.5) return 1.0;
  vec2 d = p - vec2(${DT.x.toFixed(2)}, ${DT.z.toFixed(2)});
  float g = abs(d.x * ${DT.c} - d.y * ${DT.s}) < ${DT.a} && abs(d.x * ${DT.s} + d.y * ${DT.c}) < ${DT.b} ? uGrid[0]
    : p.x > 1118.0 && p.x < 1625.0 && p.y > 1395.0 && p.y < 2270.0 ? uGrid[1]
    : p.y >= 3120.0 || (p.y > 2360.0 && p.y > 2380.0 + max(0.0, p.x - 1185.0) * 1.3) ? uGrid[3]
    : p.x < 1100.0 ? uGrid[2]
    : p.x > 2480.0 && p.y < 320.0 + (p.x - 2480.0) * 1.05 ? uGrid[5] : uGrid[4];
  if (g <= 0.0) return 0.0;
  if (g >= 1.0) return 1.0;
  vec3 q = fract(vec3(floor(p.xyx / ${BLOCK.toFixed(1)})) * 0.1031); q += dot(q, q.yzx + 33.33);
  return step(fract((q.x + q.y) * q.z), g);
}
#endif
`;

// ---------- הבקר ----------
const P = GRID_U.uGrid.value;
const run = new Map(); // רובע → {to, v}
let owner = null, loose = 0;
const fr = (v) => v - Math.floor(v);
function blockOn(p, x, z) { // כמו השיידר, למה שמואר מ-JS
  if (p <= 0) return 0; if (p >= 1) return 1;
  let a = fr(Math.floor(x / BLOCK) * 0.1031), b = fr(Math.floor(z / BLOCK) * 0.1031), c = a;
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d;
  return fr((a + b) * c) <= p ? 1 : 0;
}
export const GRID = {
  sectors: SECTORS,
  sectorAt,
  on: () => GRID_U.uGridOn.value > 0.5,
  level: (i) => P[i],
  levels: () => [...P],
  /** יש חשמל בנקודה: 1 / 0 (כל האורות שמצוירים מ-JS מכפילים בזה) */
  at: (x, z) => (GRID_U.uGridOn.value < 0.5 ? 1 : blockOn(P[sectorAt(x, z)], x, z)),
  /** מחשיך (או מחזיר) רובע. sec — כמה זמן הגל; 0 — מיד. who — מי מחזיק את ההחשכה (reset משחרר) */
  set(i, to, sec = 0, who = owner) {
    owner = who; GRID_U.uGridOn.value = 1;
    if (sec > 0) run.set(i, { to, v: (to - P[i]) / sec }); else { P[i] = to; run.delete(i); }
  },
  all(to, sec = 0, who = owner) { for (let i = 0; i < P.length; i++) GRID.set(i, to, sec, who); },
  /** הבמה שהחשיכה נגמרה: אם אף אחד לא מחזיק שוב תוך שנייה (השלב הבא), החשמל חוזר. גם כישלון, ביטול וטעינה עוברים כאן */
  release(who) { if (owner === who && !loose) loose = 1; },
  hold(who) { owner = who; loose = 0; },
  /** החשמל חוזר לכל העיר מיד. who — רק אם הוא זה שהחשיך */
  reset(who) { if (who && owner && who !== owner) return; owner = null; loose = 0; run.clear(); P.fill(1); GRID_U.uGridOn.value = 0; },
  step(dt) {
    if (loose > 0 && (loose -= dt) <= 0) { GRID.reset(); return; }
    if (!run.size) return;
    for (const [i, r] of run) { P[i] += r.v * dt; if ((r.to - P[i]) * r.v <= 0) { P[i] = r.to; run.delete(i); } }
    if (!run.size && P.every((v) => v >= 1)) GRID.reset();
  },
};
