// r7-carnav: הניווט שעל המסך של הרכב (במבט מבפנים) — קנבס אחד קטן, שהתא (vehicles/cockpit.js) מציג כמרקם.
// אותם נתונים של המיני־מפה: בסיס המפה (drawBaseSteps), המסלול והיעד (U.gpsRoute), הכבישים ושמותיהם (nearestRoad).
// מה מצויר: מפה שהכיוון קדימה בה למעלה, המסלול מהרכב והלאה, חץ הרכב, הפנייה הבאה (חץ, מרחק, לאיזה רחוב), הרחוב שנוסעים בו,
// שם היעד והמרחק שנשאר. בלי יעד — מפה ושם הרחוב. יום — צבעים בהירים, לילה — צבעי המיני־מפה.
// בסירה (sea): מפה של החוף בלי כבישים, קו ישר אל היעד, חץ שמראה לאן הוא, המרחק, והרוח (צפון, מערב…).
// העלות: 5 ציורים בשנייה, בחלקים — בכל פריים לכל היותר חלק אחד: שלב של הבסיס / חישוב הדרך / הכיתוב (רק כשהשתנה) / ההרכבה.
// אף אחד לא קורא — אפס עלות. בפריים רגיל אין הקצאות (המסלול מועתק פעם אחת למערכים קבועים).
import { drawBaseSteps, nearestRoad } from './mapdata.js';

export const NAV = { W: 304, H: 176, w: 256, wide: 304 }; // הקנבס כולו; הרוחב ברכב רגיל, ובמסך הרחב (חשמלית)
const SPD = { x: 5, y: 82, w: 90, h: 55 }; // בחשמלית: חלון המהירות — הספרות של cockpit.js (המקום — digitsAt ב-mesh_cabin.js)
const BASE = 440; // הבסיס (צפון למעלה): מכסה את המסך בכל סיבוב, עם שוליים של ~48 פיקסלים
const TICK = 0.2, STEP = 14, R2D = 180 / Math.PI;
const TOP = 50, BOT = 30;

// צבעי היום (הלילה — הצבעים של המיני־מפה, U.pal)
const DAY = {
  land: '#d3cebf', island: '#dfe8d2', sea: '#7dbce3', shallow: '#b5dcf0', river: '#8fc7e8', bld: '#d8d4c8', bldEdge: '#c9c4b6', casing: '#8d8a7c', bridge: '#ffffff', rail: '#9a9aa2',
  r_highway: '#f3b85c', r_avenue: '#ffffff', r_street: '#ffffff', r_lane: '#f6f3ea', r_dirt: '#d9c9a4',
  a_park: '#a5d296', a_plaza: '#c9c4b3', a_sand: '#f1e4b8', a_airfield: '#d9dde0', a_runway: '#c3c8cd', a_taxiway: '#cdd2d6', a_apron: '#d5d9dc', a_infield: '#c9e2b8', a_pier: '#d3d0c6', a_breakwater: '#c6c3ba',
};
const WIND = ['צפון', 'צפון־מזרח', 'מזרח', 'דרום־מזרח', 'דרום', 'דרום־מערב', 'מערב', 'צפון־מערב'];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const heading = (x0, z0, x1, z1) => Math.atan2(x1 - x0, z0 - z1); // 0 — צפון, חיובי — ימינה

// מרחק לתצוגה: עד 100 מ' — כל 10, עד ק"מ — כל 50, ומעל — עשירית ק"מ. מחזיר מספר (המפתח לציור מחדש)
export const roundDist = (d) => (d >= 975 ? Math.round(d / 100) * 100 : d > 100 ? Math.round(d / 50) * 50 : Math.max(10, Math.round(d / 10) * 10));
export const distText = (r) => (r >= 1000 ? (r / 1000).toFixed(1) + ' ק"מ' : r + " מ'");

/** צמתים לפי מקום, עם הכיוונים של כל הזרועות — כדי לדעת איפה באמת בוחרים דרך */
function buildJunctions(M) {
  const arms = new Map();
  const add = (id, e, pts) => {
    let L = 0, k = 1;
    for (; k < pts.length - 1 && L < STEP; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    const a = arms.get(id) || [];
    a.push(heading(pts[0][0], pts[0][1], pts[k][0], pts[k][1]));
    arms.set(id, a);
  };
  for (const e of M.edges) { if (!e.pts || e.pts.length < 2) continue; add(e.a, e, e.pts); add(e.b, e, e.pts.slice().reverse()); }
  const J = new Map();
  for (const n of M.nodes) { const a = arms.get(n.id); if (a && a.length > 2) J.set(key(n.x, n.z), a); }
  return J;
}
const key = (x, z) => Math.round(x * 5) * 100003 + Math.round(z * 5);

/** הפניות לאורך מסלול: [{d — מ' מההתחלה, end — סוף הצומת, a — הזווית (ימינה חיובי, רדיאנים), kind, street}] */
export function findTurns(M, J, X, Z, C, n) {
  const out = [];
  const at = (d, o) => {
    d = Math.max(0, Math.min(C[n - 1], d));
    let i = 1; while (i < n - 1 && C[i] < d) i++;
    const L = C[i] - C[i - 1] || 1, t = (d - C[i - 1]) / L;
    o[0] = X[i - 1] + (X[i] - X[i - 1]) * t; o[1] = Z[i - 1] + (Z[i] - Z[i - 1]) * t;
    return o;
  };
  const p = [0, 0], q = [0, 0];
  for (let i = 1; i < n - 1; i++) {
    let arms = J.get(key(X[i], Z[i]));
    if (!arms || C[i] < 6 || C[n - 1] - C[i] < 6) continue;
    // צמתים צמודים (כביש כפול) — פנייה אחת
    let j = i;
    for (let k = i + 1; k < n - 1 && C[k] - C[j] < 22; k++) if (J.has(key(X[k], Z[k]))) j = k;
    at(C[i] - STEP, p); const h0 = heading(p[0], p[1], X[i], Z[i]);
    at(C[j] + STEP, q); const h1 = heading(X[j], Z[j], q[0], q[1]);
    const a = wrap(h1 - h0), b = Math.abs(a) * R2D;
    let kind = b < 28 ? null : b < 50 ? 'slight' : b < 130 ? 'turn' : b < 165 ? 'sharp' : 'uturn';
    // מזלג: סוטים מעט, ויש זרוע אחרת ישרה יותר
    if (!kind && b > 13 && i === j && arms.some((h) => { const d = Math.abs(wrap(h - h0)) * R2D; return d < b - 8 && Math.abs(wrap(h - h1)) * R2D > 8; })) kind = 'slight';
    if (kind) {
      at(C[j] + 18, q);
      const r = nearestRoad(M, q[0], q[1], 30);
      out.push({ d: C[i], end: C[j], a, kind, right: a > 0, street: (r && r.edge.name) || '' });
    }
    i = j;
  }
  return out;
}

export function createCarNav(U) {
  const { tok } = U;
  let main = null, g = null, strip = null, fr = null, bk = null, J = null; // נוצרים בפעם הראשונה שנכנסים (או במסך הטעינה)
  let X = new Float64Array(512), Z = new Float64Array(512), C = new Float64Array(512), n = 0;
  const S = {
    on: false, age: 9, stage: 0, x: 0, z: 0, h: 0, kmh: 0, s: 0.72, wide: false, sea: false, night: false, nightAge: 9,
    base: { x: 1e9, z: 0, s: 1, night: null, map: null, sea: false }, job: null, jobCam: { x: 0, z: 0, s: 1, rot: 0, cx: BASE / 2, cy: BASE / 2, w: BASE, h: BASE }, jobNight: false, jobSea: false,
    route: null, turns: [], ti: 0, seg: 0, prog: 0, off: 0, left: 0, mode: 'free', arrow: 'straight', right: true, ang: 0, dist: 0, to: '',
    label: null, street: '', streetAge: 9, key: '', draws: 0, bases: 0, texts: 0,
  };
  const PF = { base: 0, guide: 0, text: 0, comp: 0, max: 0 };
  const K = { mode: '', arrow: '', right: true, dist: -1, to: null, left: -1, street: null, label: null, night: null, wide: null, font: -1, ang: 0 }; // הכיתוב שמצויר עכשיו

  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d', { alpha: true }) }; };
  function make() {
    if (main) return;
    const m = cv(NAV.W, NAV.H); main = m.c; g = m.g;
    strip = cv(NAV.W, NAV.H);
    fr = cv(BASE, BASE); bk = cv(BASE, BASE);
    g.fillStyle = '#10161d'; g.fillRect(0, 0, NAV.W, NAV.H);
  }

  // ---- הדרך ----
  // שם היעד: של המקום שהשחקן בחר; במשימה ההסבר ארוך ("סע לטרמינל…") — השם של המקום הקרוב ליעד, אם יש
  function destName(r) {
    if (!r) return null;
    if (r.mission && U.map) {
      let best = null, bd = 60;
      for (const p of U.map.pois) { const d = Math.hypot(p.x - r.x, p.z - r.z); if (d < bd) { bd = d; best = p; } }
      if (best) return best.name;
    }
    return r.label || null;
  }
  function loadRoute(r) {
    S.route = r; S.label = destName(r); S.turns.length = 0; S.ti = 0; S.seg = 0; S.prog = 0; n = 0;
    if (!r || !r.pts || r.straight) return;
    const P = r.pts;
    if (P.length > X.length) { const c = P.length * 2; X = new Float64Array(c); Z = new Float64Array(c); C = new Float64Array(c); }
    for (let i = 0; i < P.length; i++) {
      const x = P[i][0], z = P[i][1], l = n ? Math.hypot(x - X[n - 1], z - Z[n - 1]) : 0;
      if (n && l < 0.05) continue; // נקודה כפולה (צומת)
      X[n] = x; Z[n] = z; C[n] = n ? C[n - 1] + l : 0; n++;
    }
    if (n < 2) { n = 0; return; }
    if (!J) J = buildJunctions(U.map);
    S.turns = findTurns(U.map, J, X, Z, C, n);
  }
  function locate(a, b) {
    let bd = Infinity, bi = 0, bt = 0;
    for (let i = a; i < b; i++) {
      const dx = X[i + 1] - X[i], dz = Z[i + 1] - Z[i], L = dx * dx + dz * dz || 1;
      let t = ((S.x - X[i]) * dx + (S.z - Z[i]) * dz) / L; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = S.x - X[i] - dx * t, ez = S.z - Z[i] - dz * t, d = ex * ex + ez * ez;
      if (d < bd) { bd = d; bi = i; bt = t; }
    }
    S.seg = bi; S.off = Math.sqrt(bd); S.prog = C[bi] + (C[bi + 1] - C[bi]) * bt;
  }
  function guide() {
    const r = U.gpsRoute();
    if (r !== S.route) loadRoute(r);
    S.streetAge += TICK;
    if (S.streetAge >= 0.6) {
      S.streetAge = 0;
      const q = !S.sea && U.map && nearestRoad(U.map, S.x, S.z, 40);
      S.street = q && q.edge.name ? q.edge.name : '';
      if (!S.street) { const d = U.district(S.x, S.z); S.street = S.sea && (!d || d.name === 'השדות והחורש') ? 'הים' : d ? d.name : ''; } // (רובע ברירת המחדל של העולם, גם בלב ים)
    }
    if (!r) { S.mode = 'free'; return; }
    if (S.sea) { // בים: ישר אל היעד
      const a = heading(S.x, S.z, r.x, r.z);
      S.mode = 'sea'; S.left = Math.hypot(r.x - S.x, r.z - S.z); S.dist = S.left; S.off = 0;
      S.arrow = S.left < 30 ? 'flag' : 'point'; S.ang = Math.round((wrap(a - S.h) * 12) / Math.PI) * (Math.PI / 12);
      S.to = S.left < 30 ? 'הגעתם ליעד' : WIND[((Math.round((a * 4) / Math.PI) % 8) + 8) % 8];
      return;
    }
    if (!n) { // קו ישר (אין דרך): חץ אל היעד
      S.mode = 'line'; S.left = Math.hypot(r.x - S.x, r.z - S.z); S.dist = S.left; S.arrow = 'point';
      S.ang = Math.round((wrap(heading(S.x, S.z, r.x, r.z) - S.h) * 8) / Math.PI) * (Math.PI / 8); S.to = '';
      return;
    }
    S.mode = 'route';
    locate(Math.max(0, S.seg - 3), Math.min(n - 1, S.seg + 26));
    if (S.off > 35) locate(0, n - 1);
    S.left = C[n - 1] - S.prog;
    const T = S.turns;
    let i = 0; while (i < T.length && T[i].end + 4 < S.prog) i++;
    S.ti = i;
    const t = T[i];
    // נוסעים הפוך מהמסלול — קודם מסתובבים
    const j = Math.min(n - 1, S.seg + 1), back = Math.abs(wrap(heading(X[S.seg], Z[S.seg], X[j], Z[j]) - S.h)) > 2.1;
    if (S.left < 30) { S.arrow = 'flag'; S.dist = S.left; S.to = 'הגעתם ליעד'; } else if (back) { S.arrow = 'uturn'; S.right = false; S.dist = 0; S.to = 'פנו לאחור'; } else if (t) {
      S.arrow = t.kind; S.right = t.right; S.dist = Math.max(0, t.d - S.prog); S.to = t.street;
    } else { S.arrow = 'straight'; S.dist = S.left; S.to = 'ישר עד היעד'; }
  }

  // ---- הכיתוב: למעלה הפנייה, למטה היעד, ומעליו שם הרחוב. מצויר בצד רק כשמשהו השתנה ----
  function textDirty() {
    const free = S.mode === 'free', dist = free ? -1 : S.arrow === 'uturn' && !S.dist ? 0 : roundDist(S.dist), left = free ? -1 : roundDist(S.left), label = S.label, f = U.fontKey || 0;
    if (K.mode === S.mode && K.arrow === S.arrow && K.right === S.right && K.dist === dist && K.to === S.to && K.left === left && K.street === S.street && K.label === label && K.night === S.night && K.wide === S.wide && K.font === f && (S.arrow !== 'point' || K.ang === S.ang)) return false;
    K.mode = S.mode; K.arrow = S.arrow; K.right = S.right; K.dist = dist; K.to = S.to; K.left = left; K.street = S.street; K.label = label; K.night = S.night; K.wide = S.wide; K.font = f; K.ang = S.ang;
    return true;
  }
  const font = (w, px) => w + ' ' + px + 'px ' + tok['tc-font'];
  // כותב טקסט שנכנס ברוחב max: קודם מקטינים עד 78%, ואז מקצרים
  function fit(q, s, x, y, max, w, px) {
    q.font = font(w, px);
    let m = q.measureText(s).width;
    if (m > max) { const k = Math.max(0.78, max / m); px = Math.floor(px * k); q.font = font(w, px); m = q.measureText(s).width; }
    while (m > max && s.length > 3) { s = s.replace(/…$/, '').slice(0, -1).trimEnd() + '…'; m = q.measureText(s).width; }
    q.fillText(s, x, y);
    return m;
  }
  function arrowIcon(q, cx, cy, kind, right, col) {
    q.save();
    q.translate(cx, cy);
    q.strokeStyle = q.fillStyle = col; q.lineWidth = 8; q.lineCap = 'butt'; q.lineJoin = 'round';
    if (kind === 'flag') {
      q.fillRect(-12, -18, 4, 37); q.beginPath(); q.moveTo(-8, -18); q.lineTo(16, -9); q.lineTo(-8, 1); q.closePath(); q.fill();
      q.restore(); return;
    }
    if (kind === 'point') { q.rotate(S.ang); kind = 'straight'; }
    if (!right) q.scale(-1, 1); // הכול מצויר ימינה
    const head = (x, y, a) => { q.save(); q.translate(x, y); q.rotate(a); q.beginPath(); q.moveTo(0, -13); q.lineTo(12.5, 3); q.lineTo(-12.5, 3); q.closePath(); q.fill(); q.restore(); };
    q.beginPath();
    if (kind === 'straight') { q.moveTo(0, 19); q.lineTo(0, -6); q.stroke(); head(0, -7, 0); }
    else if (kind === 'slight') { q.moveTo(-7, 19); q.lineTo(-7, 5); q.lineTo(5, -7); q.stroke(); head(6, -8, Math.PI / 4); }
    else if (kind === 'turn') { q.moveTo(-10, 19); q.lineTo(-10, -1); q.quadraticCurveTo(-10, -7, -4, -7); q.lineTo(5, -7); q.stroke(); head(6, -7, Math.PI / 2); }
    else if (kind === 'sharp') { q.moveTo(-10, 19); q.lineTo(-10, -13); q.lineTo(5, 3); q.stroke(); head(6, 4, Math.PI * 0.74); }
    else { q.moveTo(-10, 19); q.lineTo(-10, -5); q.arc(-1, -5, 9, Math.PI, 0); q.lineTo(8, 3); q.stroke(); head(8, 4, Math.PI); }
    q.restore();
  }
  function drawText() {
    const q = strip.g, W = S.wide ? NAV.wide : NAV.w, H = NAV.H, nt = S.night, free = S.mode === 'free', ink = '#ffffff';
    S.texts++;
    q.setTransform(1, 0, 0, 1, 0, 0);
    q.clearRect(0, 0, NAV.W, H);
    q.direction = 'rtl'; q.textAlign = 'right'; q.textBaseline = 'middle';
    const bar = nt ? '#0c3b34' : '#0b6b52', low = nt ? '#121a22' : '#1c2733';
    if (!free) {
      q.fillStyle = bar; q.fillRect(0, 0, W, TOP);
      arrowIcon(q, W - 27, TOP / 2, S.arrow, S.right, ink);
      q.fillStyle = ink;
      let x = W - 54;
      if (S.arrow !== 'uturn' && S.arrow !== 'flag') x -= fit(q, distText(K.dist), x, TOP / 2 + 1, 112, '800', 31) + 10;
      if (S.to) { q.fillStyle = nt ? '#bfe9dc' : '#dff7ee'; fit(q, S.to, x, TOP / 2 + 1, x - 7, '700', S.arrow === 'uturn' || S.arrow === 'flag' ? 27 : 20); }
      q.fillStyle = low; q.fillRect(0, H - BOT, W, BOT);
      q.textAlign = 'left'; q.fillStyle = '#ffd766';
      const lw = S.mode === 'sea' ? 0 : fit(q, distText(K.left), 7, H - BOT / 2 + 1, 90, '800', 20); // בים המרחק כבר למעלה
      q.textAlign = 'right'; q.fillStyle = ink;
      fit(q, K.label || 'היעד', W - 7, H - BOT / 2 + 1, W - lw - 26, '600', 19);
    }
    // שם הרחוב שנוסעים בו
    if (S.street) {
      if (free) { q.fillStyle = low; q.fillRect(0, H - 38, W, 38); q.fillStyle = ink; q.textAlign = 'center'; fit(q, S.street, W / 2, H - 18, W - 16, '800', 26); } else {
        const x0 = S.wide ? SPD.x + SPD.w : 0, c = (x0 + W) / 2;
        q.textAlign = 'center'; q.font = font('700', 18);
        const w = Math.min(W - x0 - 14, q.measureText(S.street).width + 18), y = H - BOT - 15;
        q.fillStyle = nt ? 'rgba(10,16,22,.88)' : 'rgba(255,255,255,.92)'; q.fillRect(c - w / 2, y - 12, w, 24);
        q.fillStyle = nt ? '#e8eef4' : '#17212b'; fit(q, S.street, c, y + 1, w - 12, '700', 18);
      }
    }
    if (S.wide) {
      q.fillStyle = '#0a0e13'; q.fillRect(SPD.x, SPD.y, SPD.w, SPD.h);
      q.fillStyle = '#aab6c2'; q.textAlign = 'center'; q.font = font('600', 13); q.fillText('קמ"ש', SPD.x + SPD.w / 2, SPD.y + SPD.h - 8);
    }
  }

  // ---- ההרכבה: בסיס מסובב, המסלול, היעד, החץ, הכיתוב ----
  function compose() {
    const W = S.wide ? NAV.wide : NAV.w, H = NAV.H, free = S.mode === 'free', cx = W / 2, cy = free ? H - 66 : H - BOT - 42, s = S.s, B = S.base, nt = S.night;
    S.draws++;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = nt ? U.pal.land : DAY.land; g.fillRect(0, 0, W, H);
    const c = Math.cos(-S.h), k = Math.sin(-S.h);
    if (B.map) {
      const z = s / B.s;
      g.setTransform(c * z, k * z, -k * z, c * z, cx, cy);
      g.drawImage(fr.c, (B.x - S.x) * B.s - BASE / 2, (B.z - S.z) * B.s - BASE / 2);
    }
    // מעכשיו במטרים, הרכב בראשית
    g.setTransform(c * s, k * s, -k * s, c * s, cx, cy);
    const r = S.route, col = r && r.mission ? (nt ? U.pal.gpsMission : '#e8820c') : nt ? U.pal.gps : '#1a73e8';
    if (r && S.mode !== 'free') {
      g.beginPath(); g.moveTo(0, 0);
      if (n && S.mode === 'route') {
        const far = S.prog + 330 / s;
        if (S.off < 60) g.lineTo(X[S.seg] + (X[S.seg + 1] - X[S.seg]) * ((S.prog - C[S.seg]) / (C[S.seg + 1] - C[S.seg] || 1)) - S.x, Z[S.seg] + (Z[S.seg + 1] - Z[S.seg]) * ((S.prog - C[S.seg]) / (C[S.seg + 1] - C[S.seg] || 1)) - S.z);
        for (let i = S.seg + 1; i < n; i++) { g.lineTo(X[i] - S.x, Z[i] - S.z); if (C[i] > far) break; }
      }
      g.lineJoin = 'round'; g.lineCap = 'round';
      if (S.mode === 'sea') { g.lineTo(r.x - S.x, r.z - S.z); g.strokeStyle = nt ? '#05090d' : '#ffffff'; g.lineWidth = 9 / s; g.stroke(); g.strokeStyle = col; g.lineWidth = 5 / s; g.stroke(); } else if (n) { g.strokeStyle = nt ? '#05090d' : '#ffffff'; g.lineWidth = 13 / s; g.stroke(); g.strokeStyle = col; g.lineWidth = 8.5 / s; g.stroke(); }
      const dx = (r.x - S.x) * s, dz = (r.z - S.z) * s;
      if (Math.abs(dx) < 260 && Math.abs(dz) < 260) { // היעד — סיכה
        g.setTransform(1, 0, 0, 1, cx + dx * c - dz * k, cy + dx * k + dz * c);
        g.fillStyle = '#e5342b'; g.strokeStyle = '#ffffff'; g.lineWidth = 2.5;
        g.beginPath(); g.arc(0, -15, 9, 0, 6.2832); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-6, -9); g.lineTo(6, -9); g.lineTo(0, 1); g.closePath(); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, -15, 3.5, 0, 6.2832); g.fill();
      }
    }
    g.setTransform(1, 0, 0, 1, cx, cy);
    g.beginPath(); g.moveTo(0, -17); g.lineTo(13, 13); g.lineTo(0, 6); g.lineTo(-13, 13); g.closePath();
    g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#ffffff'; g.stroke(); g.fillStyle = nt ? '#38a3ff' : '#0f55c4'; g.fill();
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (S.wide) g.drawImage(strip.c, 0, 0); else { g.drawImage(strip.c, 0, 0, W, H, 0, 0, W, H); g.fillStyle = '#10161d'; g.fillRect(W, 0, NAV.W - W, H); } // מימין — הפיקסל הכהה של המסגרת באופנוע
  }

  // ---- הבסיס: בשלבים, בקנבס אחורי ----
  function startBase() {
    const c = S.jobCam; c.x = S.x + Math.sin(S.h) * 34 / S.s; c.z = S.z - Math.cos(S.h) * 34 / S.s; c.s = S.s; S.jobNight = S.night; S.jobSea = S.sea;
    S.job = drawBaseSteps(bk.g, U.map, c, S.night ? U.pal : DAY, { dpr: 1, roadScale: 1.15, buildings: false, roads: !S.sea, tiles: U.tiles, ahead: 160 });
    S.jobRev = U.tiles ? U.tiles.rev : 0; S.jobStyle = U.mapStyleRev;
  }
  function stepBase(budget) {
    const t0 = performance.now();
    do {
      if (!S.job.next().done) continue;
      const c = S.jobCam, B = S.base, sw = fr; fr = bk; bk = sw;
      B.x = c.x; B.z = c.z; B.s = c.s; B.night = S.jobNight; B.sea = S.jobSea; B.map = U.map; B.miss = c.miss; B.rev = S.jobRev; B.style = S.jobStyle; S.baseAge = 0; S.job = null; S.bases++;
      return;
    } while (!budget || performance.now() - t0 < budget);
  }
  const mark = (k, t0) => { const d = performance.now() - t0; PF[k] = PF[k] * 0.9 + d * 0.1; if (d > PF.max) PF.max = d; };

  return {
    get canvas() { make(); return main; },
    /** פעם אחת מאחורי מסך הטעינה: הקנבסים והצמתים */
    warm() { make(); if (U.map && !J) J = buildJunctions(U.map); S.mode = 'route'; S.street = S.to = 'רחוב'; S.dist = S.left = 250; drawText(); S.mode = 'free'; S.street = S.to = ''; }, // גם ציור ראשון של הגופן
    /** כל פריים במבט מבפנים. מחזיר true כשהקנבס השתנה (להעלות למרקם). first — נכנסו עכשיו: הכול מיד */
    frame(dt, x, z, h, kmh, wide, first, sea = false) {
      if (!U.map) return false;
      make();
      S.x = x; S.z = z; S.h = h; S.kmh = kmh; S.age += dt; S.nightAge += dt; S.baseAge = (S.baseAge || 0) + dt; S.on = true;
      if (first || S.nightAge > 1) { S.nightAge = 0; S.night = !!U.time().night; }
      if (first || S.wide !== wide || S.sea !== sea) { if (S.sea !== sea) S.s = sea ? 0.24 : 0.72; S.wide = wide; S.sea = sea; S.streetAge = 9; S.stage = 0; S.age = TICK; }
      const to = (0.74 - 0.3 * Math.min(1, Math.max(0, kmh - 20) / 90)) * (sea ? 0.33 : 1); // במהירות — רואים רחוק יותר
      S.s += (to - S.s) * Math.min(1, dt * 1.2);
      const B = S.base;
      if (!S.job && (B.map !== U.map || B.night !== S.night || B.sea !== S.sea || B.style !== U.mapStyleRev || (B.miss && U.tiles && U.tiles.rev !== B.rev && S.baseAge > 0.5) || Math.abs(S.s / B.s - 1) > 0.14 || Math.hypot(x + Math.sin(h) * 34 / S.s - B.x, z - Math.cos(h) * 34 / S.s - B.z) * S.s > 44)) startBase();
      if (first) { // נכנסו למבט: תמונה מלאה מיד (הבסיס — אם יש ישן קרוב, משתמשים בו עד שהחדש מוכן)
        if (Math.hypot(B.x - x, B.z - z) * S.s > 150 || B.sea !== S.sea) B.map = null;
        guide(); if (textDirty()) drawText(); compose(); S.stage = 0; S.age = 0;
        return true;
      }
      if (S.stage === 0 && S.age >= TICK) { S.age = Math.min(TICK, S.age - TICK); S.stage = 1; }
      const t0 = performance.now();
      if (S.stage === 1) { guide(); S.stage = textDirty() ? 2 : 3; mark('guide', t0); return false; }
      if (S.stage === 2) { drawText(); S.stage = 3; mark('text', t0); return false; }
      if (S.stage === 3) { compose(); S.stage = 0; mark('comp', t0); return true; }
      if (S.job && !(U.mapBusy && U.mapBusy())) { stepBase(0.7); mark('base', t0); }
      return false;
    },
    stop() { S.on = false; },
    state: () => ({ on: S.on, mode: S.mode, arrow: S.arrow, right: S.right, dist: S.mode === 'free' ? null : Math.round(S.dist), to: S.to, left: S.mode === 'free' ? null : Math.round(S.left), label: S.label, street: S.street, night: S.night, wide: S.wide, sea: S.sea, off: Math.round(S.off), turns: S.turns.map((t) => ({ d: Math.round(t.d), a: Math.round(t.a * R2D), kind: t.kind, right: t.right, street: t.street })), prog: Math.round(S.prog), draws: S.draws, bases: S.bases, texts: S.texts, perf: { base: +PF.base.toFixed(2), guide: +PF.guide.toFixed(2), text: +PF.text.toFixed(2), comp: +PF.comp.toFixed(2), max: +PF.max.toFixed(2) } }),
    resetPerf() { PF.max = 0; },
  };
}
