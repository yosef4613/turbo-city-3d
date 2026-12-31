// ספינת האוויר "רוח טורבו" — המצב והניווט, בלי three. מקור אחד לציור מבחוץ (mesh.js), לפנים (city/rooms/airship.js) ולמגדל העגינה.
// הצירים של הספינה: ‎-z האף, ‎+x ימין, y=0 רצפת התא. h — heading של העולם. היא טסה תמיד באותה פיזיקה: הטייס האוטומטי מסובב הגה אל נקודות הדרך,
// והשחקן מסובב את אותו הגה. לכן אפשר לקחת את ההגה ולהחזיר אותו בכל רגע, בלי קפיצה.
export const NAME = 'רוח טורבו', FARE = 90;
export const MAST = { x: 912, z: 1860, top: 26, r: 4.2 };                      // מגדל העגינה על החוף, מול הטיילת
export const DOCK = { x: 901, z: 1851, y: 26, h: Math.PI };                    // הספינה עגונה עם האף דרומה, והדלת (שמאל) אל המגדל
export const CAB = { x: 4.4, z0: -15, z1: 15, h: 3.1, door: { x: -4.4, z: -9 } }; // התא מבפנים, והדלת
export const BALLOON = { len: 88, r: 11.4, y: 14.1 };                          // המעטפת מעל התא
// נקודות הדרך: x, z, גובה רצפת התא
export const ROUTE = [[901, 1990, 48], [930, 2190, 105], [1130, 2330, 150], [1480, 2260, 185], [1800, 2080, 215], [2090, 2060, 235], [2360, 1960, 245], [2440, 1680, 250], [2300, 1400, 245], [2000, 1230, 230], [1650, 1130, 205], [1320, 1180, 185], [1080, 1330, 160], [940, 1450, 132], [901, 1600, 96], [901, 1720, 58]];
export const HOLD = 75, VMAX = 13.5;
const cl = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const S = { mode: 'dock', x: DOCK.x, y: DOCK.y, z: DOCK.z, h: DOCK.h, px: DOCK.x, py: DOCK.y, pz: DOCK.z, ph: DOCK.h, v: 0, vy: 0, w: 0, rud: 0, elev: 0, thr: 0.8, t: 20, i: 0, helm: false, aboard: false, alpha: 1, on: true, trips: 0, d: 0, warn: '', top: null };
export function reset() { Object.assign(S, { mode: 'dock', x: DOCK.x, y: DOCK.y, z: DOCK.z, h: DOCK.h, v: 0, vy: 0, w: 0, rud: 0, elev: 0, t: HOLD, i: 0, helm: false, d: 0, warn: '' }); S.px = S.x; S.py = S.y; S.pz = S.z; S.ph = S.h; }
export function depart(sec = 8) { if (S.mode !== 'dock') return false; S.t = Math.min(S.t, sec); return true; }
export const docked = () => S.mode === 'dock' && S.t > 4;
/** שניות עד היציאה (עוגנת), או עד החזרה (בערך) */
export const left = () => (S.mode === 'dock' ? Math.max(0, S.t) : Math.round((dist(S.i) / VMAX) + 25));
function dist(i) { let d = 0, x = S.x, z = S.z; for (let k = i; k < ROUTE.length; k++) { d += Math.hypot(ROUTE[k][0] - x, ROUTE[k][1] - z); x = ROUTE[k][0]; z = ROUTE[k][1]; } return d + Math.hypot(DOCK.x - x, DOCK.z - z); }
/** ההתקדמות בסיבוב 0..1 */
export const progress = () => (S.mode === 'dock' ? 0 : cl(1 - dist(S.i) / 5200, 0.02, 0.98));
export const canHelm = () => S.mode === 'tour' && S.y > 120 && S.i > 2 && S.i < ROUTE.length - 3;
/** לוקחים או מחזירים את ההגה */
export function helm(on) { if (on && !canHelm() && S.mode !== 'helm') return false; S.helm = !!on; S.mode = on ? 'helm' : 'tour'; if (!on) back(); S.rud = S.elev = 0; return true; }
/** אחרי שיט חופשי: ממשיכים מנקודת הדרך הקרובה שלפנינו */
function back() { let b = 3, bd = 1e9; for (let k = 3; k < ROUTE.length - 3; k++) { const dx = ROUTE[k][0] - S.x, dz = ROUTE[k][1] - S.z, d = Math.hypot(dx, dz), a = Math.abs(wrap(Math.atan2(dx, -dz) - S.h)), q = d + a * 160; if (q < bd) { bd = q; b = k; } } S.i = b; }
/** מביאים אותה למגדל מיד (כשלא רואים) */
export function recall() { reset(); S.t = HOLD; }
/** צעד. top(x, z) → גובה הגגות והקרקע מתחת לנקודה (או null) */
export function step(dt, top) {
  S.px = S.x; S.py = S.y; S.pz = S.z; S.ph = S.h; if (S.mode === 'dock') { S.v = S.vy = S.w = 0; if (S.on && (S.t -= dt) <= 0) { S.mode = 'tour'; S.i = 0; S.d = 0; } return; }
  let want = 0, vt = VMAX, yt = S.y, last = false;
  if (S.mode === 'helm') { want = S.rud * 0.12; vt = VMAX * S.thr * 1.35; yt = S.y + S.elev * 26; } else {
    let q = ROUTE[S.i]; if (q) { const d = Math.hypot(q[0] - S.x, q[1] - S.z), nx = ROUTE[S.i + 1] || [DOCK.x, DOCK.z]; if (d < (S.i === 0 ? 30 : S.i >= ROUTE.length - 2 ? 26 : 85) || (d < 200 && (q[0] - S.x) * Math.sin(S.h) - (q[1] - S.z) * Math.cos(S.h) < 0)) { S.i++; void nx; q = ROUTE[S.i]; } }
    last = !q; const tx = q ? q[0] : DOCK.x, tz = q ? q[1] : DOCK.z, d = Math.hypot(tx - S.x, tz - S.z), a = Math.atan2(tx - S.x, -(tz - S.z)); want = cl(wrap(a - S.h) * 0.55, -0.11, 0.11); yt = q ? q[2] : DOCK.y;
    if (S.i === 0) { vt = 4.5; want = 0; } else if (S.i >= ROUTE.length - 1) vt = 6.5; if (last) { vt = cl(d * 0.13, 0.6, 5); if (d < 34) want = cl(wrap(DOCK.h - S.h) * 0.7, -0.11, 0.11); }
    if (last && d < 24) { // ההצמדה האחרונה: חבלי העגינה מושכים אותה למקום
      const k = 1 - Math.exp(-0.5 * dt); S.x += (DOCK.x - S.x) * k; S.z += (DOCK.z - S.z) * k; S.y += (DOCK.y - S.y) * k; S.h = wrap(S.h + wrap(DOCK.h - S.h) * k * 1.4); S.v = d * 0.4; if (d < 0.12 && Math.abs(S.y - DOCK.y) < 0.12 && Math.abs(wrap(DOCK.h - S.h)) < 0.01) { S.trips++; const t = S.trips; reset(); S.trips = t; S.arrived = true; } return;
    }
  }
  // לא נוגעים בגגות: מסתכלים קדימה ולצדדים, ועולים בזמן
  if ((S.lk = (S.lk || 0) - dt) <= 0 && top && !last && S.i > 0 && S.i < ROUTE.length) { S.lk = 0.4; let m = -99; for (const f of [0, 45, 95, 150, 210]) for (const s of [-16, 0, 16]) { const g = top(S.x + Math.sin(S.h) * f + Math.cos(S.h) * s, S.z - Math.cos(S.h) * f + Math.sin(S.h) * s); if (g != null && g > m) m = g; } S.top = m; }
  const lo = S.i < 2 || S.i >= ROUTE.length - 2 ? 0 : (S.top ?? 0) + 28; S.warn = ''; if (S.mode === 'helm') { yt = cl(yt, Math.max(70, lo), 470); if (S.y < lo) S.warn = 'up'; const ox = S.x < 250 || S.x > 3700, oz = S.z < 200 || S.z > 3700; if (ox || oz) { want = cl(wrap(Math.atan2(2000 - S.x, -(1800 - S.z)) - S.h), -0.12, 0.12); S.warn = 'edge'; } } else yt = Math.max(yt, lo);
  const blocked = lo > S.y + 6; if (blocked) vt = Math.min(vt, 2.5);
  S.w += (want - S.w) * Math.min(1, dt * 0.7); S.h = wrap(S.h + S.w * dt); S.v += cl(vt - S.v, -1.4, 0.9) * dt; const vy = cl((yt - S.y) * 0.16, -3.4, blocked ? 6 : 3.4); S.vy += (vy - S.vy) * Math.min(1, dt * 0.6);
  S.x += Math.sin(S.h) * S.v * dt; S.z -= Math.cos(S.h) * S.v * dt; S.y += S.vy * dt; S.d += S.v * dt;
}
/** המקום המצויר עכשיו → o {x, y, z, h} */
export function pose(o) { const a = S.alpha; o.x = S.px + (S.x - S.px) * a; o.y = S.py + (S.y - S.py) * a; o.z = S.pz + (S.z - S.pz) * a; o.h = S.ph + wrap(S.h - S.ph) * a; return o; }
/** נקודה מקומית → עולם */
export function toWorld(lx, ly, lz, o = {}) { const c = Math.cos(S.h), s = Math.sin(S.h); o.x = S.x + lx * c - lz * s; o.z = S.z + lx * s + lz * c; o.y = S.y + ly; return o; }
export const lengthOf = () => dist(0);
