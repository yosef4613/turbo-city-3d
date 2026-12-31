// פנים — החנות עצמה למכירה: ליד הדלפק עומד כן עם לוח "למכירה" (מחיר, הכנסה לשעה, תוך כמה זמן היא מחזירה את עצמה). F — קונים.
// אחרי הקנייה: אותו לוח הופך לשלט בעלות (קופה, מלאי, עובד), עובד נוסף מסדר מדפים, ובכל בוקר ב-7 מגיעים ארגזי סחורה — מסדרים אותם ב-F,
// ומי שלא בא: העובד מסדר עד 9. הכסף, המחיר והקופה — רק מהכלכלה (economy.businesses / buyBusiness / collect / sellBusiness); המלאי כאן הוא מראה בלבד.
// המקור: 074v_econ.js — econCanBuyHere (קונים רק בתוך העסק עצמו), econBizLine.
// הכול ברשת אחת ובחומר של דלת הרחוב (MeshBasicMaterial שקוף עם קנבס) — קריאת ציור אחת, בלי תוכנית שיידר חדשה. האדים (קומקום, קיטור) — אותו קנבס.
import * as THREE from 'three';
import { text, deep, accent } from './labels.js';
import { nightFactor } from './material.js';

const CW = 512, CH = 512, BOARD = [0, 0, 320, 448];
const R = { front: [324, 0, 96, 80], side: [324, 84, 96, 80], top: [324, 168, 96, 80], wood: [426, 2, 36, 36], woodD: [470, 2, 36, 36], gold: [426, 46, 36, 36], steam: [424, 100, 84, 84] };
const money = (n) => '₪' + Math.round(n).toLocaleString('en-US');
export const OPEN_H = 7, STAFF_H = 9; // הסחורה מגיעה · העובד גמר לסדר

/** המלאי לפי השעה: st {shelved — שעה מוחלטת שבה סידרו, bought}. מחזיר { level 0..1, crates } */
export function stockOf(st, h) {
  const day = Math.floor(h / 24), tod = h - day * 24, arrive = (tod >= OPEN_H ? day : day - 1) * 24 + OPEN_H, done = arrive + (STAFF_H - OPEN_H);
  const first = !st || st.shelved == null; // אחרי הקנייה: המשלוח הראשון מחכה לבעלים
  if (first) return { level: 0.35, crates: 6 };
  const crates = st.shelved < arrive && h < done ? 6 : 0, last = st.shelved >= arrive ? st.shelved : h >= done ? done : arrive - 24 + (STAFF_H - OPEN_H);
  return { level: Math.max(0.2, 1 - Math.max(0, h - last) / 24 * 0.75), crates };
}

function statics(g) {
  const box = (r, c, tape) => { const [x, y, w, h] = r; g.fillStyle = c; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(70,40,15,.45)'; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); if (tape) { g.fillStyle = 'rgba(240,222,180,.85)'; g.fillRect(x + w / 2 - 7, y, 14, tape === 2 ? h : h * 0.4); } };
  box(R.front, '#c39555', 1); box(R.side, '#a27a43', 0); box(R.top, '#d8ac6c', 2);
  g.fillStyle = '#f7f3e6'; g.fillRect(332, 42, 34, 26); g.fillStyle = '#23262b'; for (let i = 0; i < 6; i++) g.fillRect(336 + i * 4.4, 46, 2, 10); g.fillRect(336, 60, 24, 3);
  const f = (r, c) => { g.fillStyle = c; g.fillRect(r[0] - 2, r[1] - 2, r[2] + 4, r[3] + 4); }; f(R.wood, '#8a5a34'); f(R.woodD, '#4e2f1a'); f(R.gold, '#d2a653');
  const [sx, sy, sw] = R.steam, q = g.createRadialGradient(sx + sw / 2, sy + sw / 2, 2, sx + sw / 2, sy + sw / 2, sw / 2 - 2); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(0.5, 'rgba(255,255,255,.15)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.clearRect(sx, sy, sw, sw); g.fillStyle = q; g.fillRect(sx, sy, sw, sw);
}
function board(g, brand, name, v) {
  const [, , w, h] = BOARD, dc = deep(brand, '#23404f'), ac = accent(brand, '#f2c230'), own = v.owned;
  g.clearRect(0, 0, w, h); g.fillStyle = '#fbf6e8'; g.fillRect(0, 0, w, h);
  g.fillStyle = own ? dc : '#c8371f'; g.fillRect(0, 0, w, 104); text(g, own ? 'החנות שלך' : v.total > 1 ? 'סניף למכירה' : 'למכירה', w / 2, 54, w - 30, 74, own ? ac : '#fff4d8', 'center', 900);
  text(g, name, w / 2, 134, w - 30, 38, '#23262b', 'center', 800); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(20, 160, w - 40, 2);
  const line = (y, a, b, c = '#1c2024') => { text(g, a, w - 20, y, 140, 30, '#5a5f66', 'right', 700); text(g, b, 20, y, 160, 36, c, 'left', 900); };
  if (own) {
    line(192, 'הרווחת', money(v.earned || 0), '#1f7a43'); line(238, 'לשעה', money(v.income));
    text(g, 'מלאי', w - 20, 288, 100, 30, '#5a5f66', 'right', 700); g.fillStyle = '#ddd5bf'; g.fillRect(20, 274, 176, 28); g.fillStyle = v.level > 0.55 ? '#2f9a55' : v.level > 0.3 ? '#e0a02a' : '#c8371f'; g.fillRect(20, 274, 176 * v.level, 28); g.strokeStyle = '#5a5f66'; g.lineWidth = 3; g.strokeRect(20, 274, 176, 28);
    line(334, v.staff ? 'עובד' : `רמה ${v.lv || 1}`, v.staff || 'עובד במשמרת'); g.fillStyle = dc; g.fillRect(0, 372, w, 76); text(g, v.crates ? 'הגיעה סחורה!' : 'בבעלות יוסף יהודה', w / 2, 411, w - 30, 38, ac, 'center', 800);
  } else {
    text(g, money(v.price), w / 2, 206, w - 30, 78, '#1c2024', 'center', 900); line(270, 'לשעה', money(v.income), '#1f7a43'); line(314, 'מחזיר תוך', `${v.back} דק׳`);
    g.fillStyle = v.reason ? '#6b6f76' : '#1f7a43'; g.fillRect(0, 350, w, 98); text(g, v.reason || (v.total > 1 ? (v.have ? `יש לך ${v.have} מתוך ${v.total}` : `או כל הרשת: ${v.total} סניפים`) : 'עומדים כאן וקונים'), w / 2, 400, w - 28, 36, '#ffffff', 'center', 800);
  }
  g.strokeStyle = '#4e2f1a'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
}

// ---------- גאומטריה: מלבנים עם uv לתא בקנבס ----------
function builder() {
  const P = [], U = [], I = [];
  const quad = (a, b, c, d, r) => { const n = P.length / 3; P.push(...a, ...b, ...c, ...d); const u0 = (r[0] + 1) / CW, u1 = (r[0] + r[2] - 1) / CW, v0 = 1 - (r[1] + r[3] - 1) / CH, v1 = 1 - (r[1] + 1) / CH; U.push(u0, v0, u1, v0, u1, v1, u0, v1); I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  return { quad, P, U, I,
    // קופסה במערכת מסובבת: m(x,y,z) → עולם החדר. r — [חזית, צד, למעלה]
    box(m, x0, y0, z0, x1, y1, z1, [f, s, t]) { quad(m(x1, y0, z0), m(x0, y0, z0), m(x0, y1, z0), m(x1, y1, z0), f); quad(m(x0, y0, z1), m(x1, y0, z1), m(x1, y1, z1), m(x0, y1, z1), f); quad(m(x0, y0, z0), m(x0, y0, z1), m(x0, y1, z1), m(x0, y1, z0), s); quad(m(x1, y0, z1), m(x1, y0, z0), m(x1, y1, z0), m(x1, y1, z1), s); quad(m(x1, y1, z0), m(x0, y1, z0), m(x0, y1, z1), m(x1, y1, z1), t); },
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeBoundingSphere(); return g; } };
}
const local = (x, z, rot) => { const c = Math.cos(rot), s = Math.sin(rot); return (a, y, b) => [x + a * c + b * s, y, z - a * s + b * c]; };

/** איפה יש מקום: הכן ליד הדלפק, ערימת הארגזים, והעובד ליד מדף. K — אחרי הבנייה; blocked(x, z) — ההולך (רדיוס 0.28) */
export function findPlaces(K, def, blocked) {
  const c = K.counters[0] || null, s0 = K.services[0]; if (!s0) return null;
  const C = c || { x: s0.x, z: s0.z + 1.1, rot: 0, w: 2.4, d: 0.7 }, m = local(C.x, C.z, C.rot), taken = [];
  const free = (x, z, r) => { for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (blocked(x + a, z + b)) return false; if (Math.abs(x - (def.doorX || 0)) < 1.15 && z < 3) return false; for (const p of K.spots) if (Math.hypot(p.x - x, p.z - z) < r + 0.42) return false; for (const t of taken) if (Math.hypot(t.x - x, t.z - z) < t.r + r) return false; return true; };
  // לאן באמת מגיעים ברגל מהכניסה: הצפה בצעדים של 25 ס"מ, כשהמקום הנבדק (וכל מה שכבר נבחר) נחשב מכשול. נקודת F שמגיעים אליה רק מאחורי הדלפק — פסולה
  const ST = 0.25, X0 = -def.W / 2, NX = Math.ceil(def.W / ST) + 1, NZ = Math.ceil(def.D / ST) + 1, base = new Uint8Array(NX * NZ); // 0 לא נבדק · 1 פנוי · 2 חסום
  const cell = (i, j) => { const k = j * NX + i; return base[k] || (base[k] = blocked(X0 + i * ST, j * ST) ? 2 : 1); };
  function reaches(x, z, obs) { // obs: [{x, z, r}]
    const seen = new Uint8Array(NX * NZ), q = [];
    const visit = (i, j) => { const k = j * NX + i; if (i < 0 || j < 0 || i >= NX || j >= NZ || seen[k] || cell(i, j) === 2) return; for (const o of obs) if (Math.abs(X0 + i * ST - o.x) < o.r + 0.26 && Math.abs(j * ST - o.z) < o.r + 0.26) return; seen[k] = 1; q.push(i, j); };
    const i0 = Math.round(((def.doorX || 0) - X0) / ST), j0 = Math.round(1.75 / ST); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) visit(i0 + a, j0 + b);
    for (let h = 0; h < q.length; h += 2) { const i = q[h], j = q[h + 1]; if (Math.hypot(X0 + i * ST - x, j * ST - z) < 0.45) return true; visit(i + 1, j); visit(i - 1, j); visit(i, j + 1); visit(i, j - 1); }
    return false;
  }
  taken.push({ x: 1e6, z: 1e6, r: 0, fx: s0.x, fz: s0.z }); // נקודת הקנייה הרגילה חייבת להישאר נגישה
  const pick = (L, r) => { for (const [a, b] of L) { const q = m(a, 0, b); if (free(q[0], q[2], r) && reaches(q[0] - Math.sin(C.rot) * 0.6, q[2] - Math.cos(C.rot) * 0.6, taken.concat({ x: q[0], z: q[2], r })) && taken.every((t) => t.fx == null || reaches(t.fx, t.fz, taken.concat({ x: q[0], z: q[2], r })))) { taken.push({ x: q[0], z: q[2], r, fx: q[0] - Math.sin(C.rot) * 0.6, fz: q[2] - Math.cos(C.rot) * 0.6 }); return { x: q[0], z: q[2], rot: C.rot }; } } return null; };
  const w = C.w / 2, f = -C.d / 2, near = [], far = []; for (const sd of [-1, 1]) for (const [a, b] of [[0.55, 0.05], [0.75, -0.2], [1.0, -0.1], [0.5, -0.5], [0.2, -0.75], [1.2, -0.5], [-0.1, -0.9], [1.5, -0.3]]) near.push([sd * (w + a), f + b]);
  for (const sd of [1, -1]) for (let a = 0.6; a < 3; a += 0.3) for (const b of [0.1, -0.5, -1.1, -1.7, -2.3, -2.9]) far.push([sd * (w + a), f + b]);
  // אין מקום ליד הדלפק (בית קפה עם תאי ישיבה): הנקודה הפנויה הקרובה אליו בכל החדר, לא באמצע השביל מהדלת
  const any = () => { const L = []; for (let z = 2.6; z < def.D - 1; z += 0.3) for (let x = -def.W / 2 + 0.6; x < def.W / 2 - 0.5; x += 0.3) if (Math.abs(x - (def.doorX || 0)) > 1.0) { const c0 = Math.cos(C.rot), s1 = Math.sin(C.rot), dx = x - C.x, dz = z - C.z; L.push([dx * c0 - dz * s1, dx * s1 + dz * c0, Math.hypot(dx, dz)]); } return L.sort((a, b) => a[2] - b[2]); };
  const stand = pick(near, 0.3) || pick(far, 0.3) || pick(any(), 0.3); if (!stand) return null;
  const crates = pick(near.slice().reverse(), 0.42) || pick(far, 0.42);
  let staff = null; const W = def.W / 2, D = def.D;
  for (let z = D - 2.8; z > 2 && !staff; z -= 0.35) for (const sd of [-1, 1]) { let x = null; for (let q = W - 0.5; q > W - 2.6; q -= 0.12) if (!blocked(sd * q, z)) { x = sd * (q - 0.1); break; } if (x != null && Math.abs(x) > 0.9 && !blocked(x, z) && !K.spots.some((p) => Math.hypot(p.x - x, p.z - z) < 0.75) && !taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 0.3)) { staff = { x, z, yaw: sd < 0 ? -Math.PI / 2 : Math.PI / 2 }; break; } }
  return { stand, crates, staff };
}

let MAT0 = null;
/** הסט של חדר אחד. steams — נקודות אדים [{x,y,z,s}] (K.steam) */
export function createOwnerSet({ brand, name, places, steams = [], layer }) {
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; const g = cv.getContext('2d'); statics(g); board(g, brand, name, { price: 0, income: 0, back: 0 });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }); MAT0 = MAT0 || mat;
  const group = new THREE.Group(); group.name = 'inside-owner';
  const add = (geo, order = 2) => { const q = new THREE.Mesh(geo, mat); q.layers.set(layer); q.castShadow = q.receiveShadow = false; q.userData.shadow = false; q.userData.tcShadowSet = true; q.renderOrder = order; group.add(q); return q; };
  let stand = null, crates = null, steam = null, puff = 0, key = '', shown = false; const boxes = [];
  if (places) {
    const B = builder(), s = places.stand, m = local(s.x, s.z, s.rot), W = [R.wood, R.woodD, R.wood], t = 0.09, tz = (y) => -0.12 + (y - 0.5) * t * 1.6; // הלוח נוטה מעט לאחור
    for (const x of [-0.25, 0.25]) B.box((a, y, b) => m(a, y, b + tz(y)), x - 0.02, 0, -0.015, x + 0.02, 1.62, 0.02, W); B.box((a, y, b) => m(a, y, b + 0.34 - y * 0.24), -0.018, 0, -0.015, 0.018, 1.45, 0.015, W); B.box((a, y, b) => m(a, y, b + tz(y)), -0.33, 0.56, -0.07, 0.33, 0.6, 0.02, [R.gold, R.gold, R.gold]);
    const c = (x, y, z) => m(x, y, z + tz(y)); B.quad(c(0.31, 0.6, -0.03), c(-0.31, 0.6, -0.03), c(-0.31, 1.47, -0.03), c(0.31, 1.47, -0.03), BOARD); B.quad(c(-0.31, 0.6, -0.02), c(0.31, 0.6, -0.02), c(0.31, 1.47, -0.02), c(-0.31, 1.47, -0.02), R.woodD);
    stand = add(B.geo()); boxes.push({ x: s.x, z: s.z, hw: 0.24, hd: 0.2, on: () => shown });
    if (places.crates) { const q = places.crates, n = local(q.x, q.z, q.rot), C = [R.front, R.side, R.top], G = builder(); for (const [x, y, z, w, h, d, r] of [[-0.2, 0, 0.12, 0.42, 0.34, 0.4, 0.05], [0.24, 0, 0.1, 0.38, 0.3, 0.38, -0.08], [0.02, 0, -0.27, 0.4, 0.28, 0.32, 0.12], [-0.16, 0.34, 0.12, 0.36, 0.28, 0.34, -0.12], [0.22, 0.3, 0.1, 0.32, 0.26, 0.3, 0.16], [-0.1, 0.62, 0.12, 0.3, 0.24, 0.28, 0.3]]) { const L = local(x, z, r); G.box((a, yy, b) => { const p = L(a, yy, b); return n(p[0], yy, p[2]); }, -w / 2, y, -d / 2, w / 2, y + h, d / 2, C); } crates = add(G.geo()); crates.userData.per = 30; crates.visible = false; boxes.push({ x: q.x, z: q.z, hw: 0.42, hd: 0.42, on: () => shown && crates.visible }); }
  }
  const PUFF = 5, HEAD = steams.some((q) => q.big) ? { x: 0, y: 1.74, z: 0, s: 0.13, big: true, head: true } : null; if (HEAD) steams = steams.concat(HEAD); // HEAD — האדים סביב המגבעת של יוסף, רק בזמן העיצוב
  if (steams.length) { const S = builder(); for (let i = 0; i < steams.length * PUFF; i++) S.quad([0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], R.steam); steam = add(S.geo(), 6); steam.frustumCulled = false; steam.material = mat.clone(); steam.material.depthWrite = false; } // בלי כתיבת עומק: ריבועים שקופים לא חותכים זה את זה
  const set = {
    group, mat, boxes: boxes.map((b) => ({ x: b.x, z: b.z, hw: b.hw, hd: b.hd, lv: 0, top: 1, src: b })), places,
    /** v — null (לא למכירה) או { owned, price, income, back, reason, till, level, crates, staff } */
    show(v) {
      shown = !!v; if (stand) stand.visible = shown; if (crates) { crates.visible = shown && v.owned && v.crates > 0; crates.geometry.setDrawRange(0, (v && v.crates > 0 ? v.crates : 0) * 30); }
      for (const b of set.boxes) b.hw = b.src.on() ? b.src.hw : -1e3;
      if (!v) return; const k = JSON.stringify(v); if (k === key) return; key = k; board(g, brand, name, { ...v, level: Math.max(0.05, v.level || 0) }); tex.needsUpdate = true;
    },
    puff(sec) { puff = sec; },
    /** cx, cz — המצלמה (הריבועים פונים אליה); px, pz — יוסף. הכול במערכת של החדר */
    frame(dt, tod, cx, cz, px = 0, pz = 0) {
      mat.color.setScalar(0.86 - 0.16 * nightFactor(tod)); if (!steam) return; steam.material.color.copy(mat.color); puff = Math.max(0, puff - dt); set.t = (set.t || 0) + dt; const p = steam.geometry.attributes.position; let n = 0;
      for (const s of steams) { if (s.head) { const l = Math.hypot(cx - px, cz - pz) || 1; s.x = px + (cx - px) / l * 0.2; s.z = pz + (cz - pz) / l * 0.2; } const k = s.head ? (puff > 0 ? 1.6 : 0) : puff > 0 && s.big ? 1.9 : 1, a = Math.atan2(cx - s.x, cz - s.z), ux = Math.cos(a), uz = -Math.sin(a); for (let i = 0; i < PUFF; i++) { const f = (set.t * (0.28 + 0.12 * (k - 1)) + i / PUFF) % 1, r = (s.s || 0.1) * (0.35 + f * 1.25) * k * Math.min(1, (1 - f) * 4), x = s.x + Math.sin(set.t * 0.9 + i * 2.1) * 0.03 * f * k, y = s.y + f * 0.46 * k; p.setXYZ(n++, x - ux * r, y - r, s.z - uz * r); p.setXYZ(n++, x + ux * r, y - r, s.z + uz * r); p.setXYZ(n++, x + ux * r, y + r, s.z + uz * r); p.setXYZ(n++, x - ux * r, y + r, s.z - uz * r); } } p.needsUpdate = true;
    },
    dispose() { for (const q of group.children) q.geometry.dispose(); tex.dispose(); if (steam) steam.material.dispose(); if (mat !== MAT0) mat.dispose(); },
  };
  set.show(null); return set;
}
