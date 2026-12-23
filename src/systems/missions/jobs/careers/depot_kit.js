// ערכת המחסן: אטלס אחד מצויר בקוד, חומר אחד, משטחים וארגזים, קופסאות התנגשות, ולוח קטן על המסך.
// משותפת למלגזה (forklift.js), לחצר (yard.js) ולקריירות מחסן ולוגיסטיקה. מכונה 82 (הנמל) יכולה להשתמש באותם משטחים.
//   const K = depotKit(['41', '57', …]);  // תוויות המשטחים — מצוירות פעם אחת, בתחילת העבודה
//   K.mat — החומר (צבעי קודקוד + האטלס) · K.atlas — ל-geo_kit · K.label('41') — שם המשבצת · K.dispose()
import * as THREE from 'three';
import { geo } from '../../actions/geo_kit.js';

const S = 1024, FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';
const CELLS = {
  white: [8, 8, 16, 16], hazard: [48, 4, 204, 24],
  concrete: [4, 40, 184, 184], wood: [196, 40, 184, 184], carton: [388, 40, 184, 184], wrap: [580, 40, 184, 184], corr: [772, 40, 120, 184], shutter: [900, 40, 120, 184],
  sign1: [4, 232, 504, 88], sign2: [516, 232, 504, 88], sign3: [4, 328, 504, 88], sign4: [516, 328, 504, 88],
  plank: [4, 424, 248, 80], window: [260, 424, 120, 80], grille: [388, 424, 120, 80], arrow: [516, 424, 80, 80], checker: [604, 424, 80, 80], fragile: [692, 424, 152, 80], tape: [852, 424, 80, 80],
};
const L_COLS = 6, L_ROWS = 10, LW = 166, LH = 48, L_Y = 512; // 60 תוויות: 166×48

let canvas = null, tex = null, material = null, users = 0;
function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function text(g, t, x, y, size, color, max) {
  g.font = `800 ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.fillText(t, x, y + size * 0.04, max);
}
function paintBase(g) {
  const r = rnd(77);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S);
  const cell = (n, bg) => { const [x, y, w, h] = CELLS[n]; g.fillStyle = bg; g.fillRect(x - 3, y - 3, w + 6, h + 6); return [x, y, w, h]; };
  { // פסים צהוב־שחור
    const [x, y, w, h] = cell('hazard', '#f2b81e'); g.save(); g.beginPath(); g.rect(x - 3, y - 3, w + 6, h + 6); g.clip(); g.fillStyle = '#1b1d21';
    for (let k = -2; k < 12; k++) { g.beginPath(); const a = x + k * 24; g.moveTo(a, y + h + 4); g.lineTo(a + 12, y + h + 4); g.lineTo(a + 40, y - 4); g.lineTo(a + 28, y - 4); g.fill(); }
    g.restore();
  }
  { // בטון: כתמים, גרגר ותפר
    const [x, y, w, h] = cell('concrete', '#e3e1da');
    for (let i = 0; i < 1500; i++) { const v = 205 + r() * 45; g.fillStyle = `rgba(${v},${v},${v - 6},.5)`; g.fillRect(x + r() * (w - 3), y + r() * (h - 3), 1 + r() * 3, 1 + r() * 2); }
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(120,115,105,.10)'; g.beginPath(); g.ellipse(x + 30 + r() * 120, y + 30 + r() * 120, 10 + r() * 22, 6 + r() * 16, r() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(105,102,95,.75)'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
  }
  { // קרשי המשטח
    const [x, y, w, h] = cell('wood', '#d9b685');
    for (let i = 0; i < 5; i++) { const yy = y + (i * h) / 5; g.fillStyle = `hsl(${32 + r() * 5},48%,${62 + r() * 9}%)`; g.fillRect(x, yy + 2, w, h / 5 - 8); g.fillStyle = '#5b4327'; g.fillRect(x, yy + h / 5 - 6, w, 6); g.strokeStyle = 'rgba(120,82,40,.35)'; g.lineWidth = 1; for (let k = 0; k < 4; k++) { g.beginPath(); const q = yy + 6 + r() * 20; g.moveTo(x, q); g.bezierCurveTo(x + 60, q + 4, x + 120, q - 4, x + w, q + 1); g.stroke(); } g.fillStyle = '#7d6240'; for (const q of [12, w - 16]) g.fillRect(x + q, yy + 13, 4, 4); }
  }
  { // קרטון: סרט הדבקה ושפה
    const [x, y, w, h] = cell('carton', '#dcb887');
    g.fillStyle = '#c9a26f'; g.fillRect(x, y + h - 8, w, 8); g.fillStyle = 'rgba(235,214,170,.95)'; g.fillRect(x + w * 0.42, y, w * 0.16, h);
    g.strokeStyle = 'rgba(110,78,42,.8)'; g.lineWidth = 4; g.strokeRect(x + 1, y + 1, w - 2, h - 2); g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
    g.fillStyle = '#7a5630'; for (const q of [0, 1]) { const ax = x + 24 + q * 24, ay = y + 20; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + 9, ay + 12); g.lineTo(ax + 3, ay + 12); g.lineTo(ax + 3, ay + 28); g.lineTo(ax - 3, ay + 28); g.lineTo(ax - 3, ay + 12); g.lineTo(ax - 9, ay + 12); g.fill(); }
  }
  { // מטען עטוף ניילון: 3×3 ארגזים (לבן — הצבע מגיע מהקודקודים), ברק אלכסוני
    const [x, y, w, h] = cell('wrap', '#f4f4f4');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const v = 214 + r() * 34; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + (i * w) / 3 + 2, y + (j * h) / 3 + 2, w / 3 - 4, h / 3 - 4); g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(x + (i * w) / 3 + 2, y + ((j + 1) * h) / 3 - 9, w / 3 - 4, 7); }
    g.strokeStyle = 'rgba(60,60,66,.75)'; g.lineWidth = 4; for (let i = 0; i <= 3; i++) { g.beginPath(); g.moveTo(x + (i * w) / 3, y); g.lineTo(x + (i * w) / 3, y + h); g.moveTo(x, y + (i * h) / 3); g.lineTo(x + w, y + (i * h) / 3); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 7; for (const q of [-60, 10, 86]) { g.beginPath(); g.moveTo(x + Math.max(0, q), y + (q < 0 ? 110 : 184)); g.lineTo(x + Math.min(w, q + 120), y + 6); g.stroke(); }
  }
  { const [x, y, w, h] = cell('corr', '#eef0f2'); for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(40,50,60,.26)'; g.fillRect(x + (i * w) / 12, y, 3, h); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(x + (i * w) / 12 + 5, y, 2, h); } }
  { const [x, y, w, h] = cell('shutter', '#e6e9ec'); for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(30,40,50,.34)'; g.fillRect(x, y + (i * h) / 14, w, 3); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x, y + (i * h) / 14 + 4, w, 2); } }
  const sign = (n, bg, t, fg, sub) => { const [x, y, w, h] = cell(n, bg); g.fillStyle = '#ffd23f'; g.fillRect(x, y + h - 7, w, 7); text(g, t, x + w / 2, y + (sub ? h * 0.36 : h * 0.46), sub ? 42 : 52, fg, w - 24); if (sub) text(g, sub, x + w / 2, y + h * 0.73, 22, '#ffe9a8', w - 24); };
  sign('sign1', '#15345a', 'המחסן הגדול', '#ffffff', 'צוות טורבו · אחסון ושילוח');
  sign('sign2', '#15345a', 'חצר המחסן', '#ffffff', 'כניסת משאיות ומלגזות · 10 קמ״ש');
  sign('sign3', '#1c5c43', 'עמדת שילוח', '#ffffff');
  sign('sign4', '#c8401f', 'טורבו הובלות', '#ffffff', 'כל מטען · בזמן ובשלום');
  { const [x, y, w, h] = cell('plank', '#c9a271'); for (let i = 0; i < 4; i++) { g.fillStyle = `hsl(32,42%,${56 + r() * 12}%)`; g.fillRect(x, y + i * 20 + 1, w, 17); g.fillStyle = 'rgba(70,45,20,.7)'; g.fillRect(x, y + i * 20 + 18, w, 2); } void h; }
  { const [x, y, w, h] = cell('window', '#26384a'); const q = g.createLinearGradient(x, y, x + w, y + h); q.addColorStop(0, '#5f8fb5'); q.addColorStop(0.5, '#9cc3dd'); q.addColorStop(0.55, '#41627f'); q.addColorStop(1, '#2b4358'); g.fillStyle = q; g.fillRect(x + 5, y + 5, w - 10, h - 10); g.fillStyle = '#e8ecef'; g.fillRect(x + w / 2 - 2, y, 4, h); }
  { const [x, y, w, h] = cell('grille', '#1b1e22'); g.fillStyle = '#5b626a'; for (let i = 0; i < 9; i++) g.fillRect(x + 6 + i * 12.5, y + 5, 5, h - 10); }
  { const [x, y, w, h] = cell('arrow', '#b2b1ab'); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x + w / 2, y + 8); g.lineTo(x + w - 12, y + 42); g.lineTo(x + w / 2 + 9, y + 42); g.lineTo(x + w / 2 + 9, y + h - 8); g.lineTo(x + w / 2 - 9, y + h - 8); g.lineTo(x + w / 2 - 9, y + 42); g.lineTo(x + 12, y + 42); g.fill(); }
  { const [x, y, w, h] = cell('checker', '#8b9299'); g.strokeStyle = '#c3c9ce'; g.lineWidth = 3; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const ax = x + 8 + i * 16, ay = y + 8 + j * 16, d = (i + j) % 2 ? 1 : -1; g.beginPath(); g.moveTo(ax - 4, ay - 4 * d); g.lineTo(ax + 4, ay + 4 * d); g.stroke(); } void w; void h; }
  { const [x, y, w, h] = cell('fragile', '#ffffff'); g.fillStyle = '#c8202a'; g.fillRect(x, y, w, 22); text(g, 'זהירות', x + w / 2, y + 12, 20, '#fff'); text(g, 'מטען כבד', x + w / 2, y + 50, 30, '#1b1d21', w - 8); void h; }
  { const [x, y, w, h] = cell('tape', '#ff8a1f'); g.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < 8; i++) g.fillRect(x, y + i * 10, w, 2); void h; }
}

/** שם המשבצת של תווית: 'L:' + הטקסט */
export const labelCell = (t) => 'L:' + t;
export const atlas = { size: S, cells: { ...CELLS } };

export function depotKit(labels = []) {
  if (!canvas) { canvas = document.createElement('canvas'); canvas.width = canvas.height = S; paintBase(canvas.getContext('2d')); }
  const g = canvas.getContext('2d');
  for (const k of Object.keys(atlas.cells)) if (k.startsWith('L:')) delete atlas.cells[k];
  g.fillStyle = '#ffffff'; g.fillRect(0, L_Y - 4, S, S - L_Y + 4);
  labels.slice(0, L_COLS * L_ROWS).forEach((l, i) => {
    const o = typeof l === 'string' ? { t: l } : l, x = 4 + (i % L_COLS) * (LW + 4), y = L_Y + Math.floor(i / L_COLS) * (LH + 3);
    g.fillStyle = o.bg || '#ffffff'; g.fillRect(x - 1, y - 1, LW + 2, LH + 2);
    g.strokeStyle = o.fg || '#1b1d21'; g.lineWidth = 3; g.strokeRect(x + 2, y + 2, LW - 4, LH - 4);
    if (o.bar) { g.fillStyle = o.fg || '#1b1d21'; const r = rnd(i * 97 + 5); let q = x + 10; while (q < x + 52) { const w = 1 + Math.floor(r() * 3); g.fillRect(q, y + 9, w, LH - 18); q += w + 1 + Math.floor(r() * 3); } text(g, o.t, x + 108, y + LH / 2, o.t.length > 6 ? 24 : 32, o.fg || '#1b1d21', 104); } else text(g, o.t, x + LW / 2, y + LH / 2, o.t.length > 7 ? 28 : 38, o.fg || '#1b1d21', LW - 14);
    atlas.cells['L:' + o.t] = [x, y, LW, LH];
  });
  if (!tex) {
    tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    material = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.72, metalness: 0.05 });
    material.name = 'depot';
  }
  tex.needsUpdate = true;
  users++;
  let off = false;
  return { mat: material, atlas, geo: () => geo(atlas), label: labelCell, dispose() { if (off) return; off = true; users--; if (users <= 0) { users = 0; tex.dispose(); material.dispose(); tex = material = null; canvas = null; } } };
}

// ---------- משטח עם מטען. הראשית: מרכז התחתית. p.data — מה שהמשימה צריכה ----------
export const PAL = { w: 1.1, h: 0.13, d: 1.1, pocket: 0.1 };
/** palletGeo(K, {color, kind: 'wrap'|'carton'|'drums'|'empty', label, h}) → {geo, h} — קריאת ציור אחת למשטח */
export function palletGeo(K, o = {}) {
  const g = K.geo(), W = PAL.w, H = o.h || 1.0, a = W / 2;
  // הבסיס: שלוש קורות (הפתחים לשיניים נראים), קרשים למעלה ולמטה
  for (const x of [-a + 0.07, 0, a - 0.07]) g.box(x, 0.015, 0, 0.12, 0.085, W, { cell: 'plank', col: '#d8b98f', ao: 0.45, skip: 'tb' });
  g.box(0, 0.1, 0, W, 0.03, W, { cell: 'wood', col: '#fff4e2', ao: 0, skip: 'b' });
  for (const z of [-a + 0.07, 0, a - 0.07]) g.box(0, 0, z, W, 0.018, 0.13, { cell: 'plank', col: '#b99667', ao: 0, skip: 'b' });
  const y = PAL.h, col = o.color || '#d8dde2', B = 0.52;
  if (o.kind === 'carton') {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { const sx = i % 2 ? 1 : -1, sz = i < 2 ? 1 : -1, hh = (H - 0.02) / 2; g.box(sx * 0.255, y + j * hh, sz * 0.255, 0.495, hh - 0.012, 0.495, { cell: 'carton', col: (i + j) % 3 ? '#fff' : '#ece4d8', ao: j ? 0.1 : 0.34, skip: j ? 'b' : 'bt' }); }
    for (const z of [B + 0.002, -B - 0.002]) band(z);
    function band(z) { const s = z > 0 ? 1 : -1; g.quad([-B * s, y + H * 0.42, z], [B * s, y + H * 0.42, z], [B * s, y + H * 0.56, z], [-B * s, y + H * 0.56, z], { col }); }
  } else if (o.kind === 'drums') {
    for (const [x, z] of [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]]) { g.cyl(x, y, z, 0.25, 0.25, H * 0.86, 10, { col, ao: 0.4, capCol: '#cfd4d8' }); for (const q of [0.28, 0.58]) g.cyl(x, y + H * q, z, 0.262, 0.262, 0.03, 10, { col: '#eef0f2', cap: false, ao: 0 }); }
  } else if (o.kind !== 'empty') {
    g.box(0, y, 0, B * 2, H, B * 2, { cell: 'wrap', col, ao: 0.32 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * B, y, z * B, 0.05, H + 0.01, 0.05, { col: '#e9e4d6', ao: 0.2 }); // פינות קרטון
    g.box(0, y + H, 0, B * 2 + 0.02, 0.02, B * 2 + 0.02, { col: '#eef3f6', ao: 0, skip: 'b' });
  }
  if (o.label) { // תווית לבנה גדולה מכל צד
    const yb = y + H * (o.kind === 'carton' ? 0.6 : 0.52), w = 0.76, h = 0.22, e = o.kind === 'drums' ? 0.52 : B + 0.008;
    const c = { cell: K.label(o.label) };
    g.quad([-w / 2, yb, e], [w / 2, yb, e], [w / 2, yb + h, e], [-w / 2, yb + h, e], c); g.quad([w / 2, yb, -e], [-w / 2, yb, -e], [-w / 2, yb + h, -e], [w / 2, yb + h, -e], c);
    g.quad([e, yb, w / 2], [e, yb, -w / 2], [e, yb + h, -w / 2], [e, yb + h, w / 2], c); g.quad([-e, yb, -w / 2], [-e, yb, w / 2], [-e, yb + h, w / 2], [-e, yb + h, -w / 2], c);
  }
  return { geo: g.build(), h: y + H };
}
/** pallet(K, o) → {mesh, x, y, z, h (כיוון), hgt, id, slot} — y: גובה התחתית בעולם */
export function pallet(K, o) {
  const b = palletGeo(K, o), mesh = new THREE.Mesh(b.geo, K.mat);
  mesh.name = 'depot-pallet'; mesh.castShadow = true; mesh.receiveShadow = true;
  const p = { id: o.id || o.label, mesh, x: o.x || 0, y: o.y || 0, z: o.z || 0, h: o.h0 || 0, hgt: b.h, slot: null, slotId: o.slotId || null, data: o.data || null };
  putPallet(p);
  return p;
}
export function putPallet(p) { p.mesh.position.set(p.x, p.y, p.z); p.mesh.rotation.set(0, -p.h, 0); }

// ---------- ארגז ביד / במשאית ----------
export function crateGeo(K, w, h, d, o = {}) {
  const g = K.geo();
  g.box(0, 0, 0, w, h, d, { cell: 'carton', col: '#fff', ao: 0.25, skip: '' });
  if (o.color) for (const s of [1, -1]) g.quad([-w / 2 * s, h * 0.1, (d / 2 + 0.003) * s], [w / 2 * s, h * 0.1, (d / 2 + 0.003) * s], [w / 2 * s, h * 0.28, (d / 2 + 0.003) * s], [-w / 2 * s, h * 0.28, (d / 2 + 0.003) * s], { col: o.color });
  if (o.label) for (const s of [1, -1]) g.quad([-w * 0.38 * s, h * 0.42, (d / 2 + 0.004) * s], [w * 0.38 * s, h * 0.42, (d / 2 + 0.004) * s], [w * 0.38 * s, h * 0.42 + w * 0.22, (d / 2 + 0.004) * s], [-w * 0.38 * s, h * 0.42 + w * 0.22, (d / 2 + 0.004) * s], { cell: K.label(o.label) });
  return g.build();
}

// ---------- קופסאות התנגשות זמניות: גם להולך הרגל וגם לרכבים (city.collidersNear, כמו בכיכר של הפסטיבל) ----------
const SOLID = new Set();
let wrapped = null, uid = 1;
export function addSolid(E, x0, x1, z0, z1, y0, h) {
  const list = [false, true].map((rail) => ({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1), h, y0: y0 - 0.4, y1: y0 + h, id: 'depot-' + uid++, ...(rail ? { rail: true, type: 'rail' } : {}) }));
  for (const b of list) SOLID.add(b);
  const C = E.api('city');
  if (C && C.collidersNear && wrapped !== C.collidersNear) {
    const orig = C.collidersNear;
    const w = function (x, z, r = 10, only) {
      const out = orig.call(C, x, z, r, only);
      if (SOLID.size && Array.isArray(out)) for (const q of SOLID) if (!!q.rail === (only === 'rail') && !(q.maxX < x - r || q.minX > x + r || q.maxZ < z - r || q.minZ > z + r)) out.push(q);
      return out;
    };
    try { C.collidersNear = w; if (C.collidersNear === w) wrapped = w; } catch { /* החזית קפואה — בלי התנגשות */ }
  }
  return { move(ax0, ax1, az0, az1) { for (const b of list) { b.minX = Math.min(ax0, ax1); b.maxX = Math.max(ax0, ax1); b.minZ = Math.min(az0, az1); b.maxZ = Math.max(az0, az1); b.id = 'depot-' + uid++; } }, remove() { for (const b of list) SOLID.delete(b); } };
}
export const solidCount = () => SOLID.size;

// ---------- הלוח הקטן על המסך (הזמנה, סימונים, טעויות, מדים) ----------
let el = null, last = '';
const CSS = `.tc-wh{position:fixed;left:14px;top:114px;z-index:12;direction:rtl;font-family:${FONT};background:rgba(14,18,24,.92);color:#f3f1ea;border-radius:12px;padding:9px 12px 10px;min-width:206px;max-width:250px;box-shadow:0 4px 18px rgba(0,0,0,.35);pointer-events:none;border:1px solid rgba(255,255,255,.12)}
.tc-wh h4{margin:0 0 6px;font-size:13px;font-weight:800;display:flex;justify-content:space-between;gap:10px}.tc-wh h4 b{color:#ffd23f;font-variant-numeric:tabular-nums}
.tc-wh .r{display:flex;align-items:center;gap:7px;font-size:14px;font-weight:600;padding:2px 0}.tc-wh .r i{width:15px;height:15px;border-radius:4px;flex:none;border:1px solid rgba(255,255,255,.35);font-style:normal;font-size:12px;line-height:14px;text-align:center}
.tc-wh .r.ok{opacity:.55}.tc-wh .r.on{color:#ffe07a}.tc-wh .r span{flex:1}.tc-wh .r em{font-style:normal;font-variant-numeric:tabular-nums}
.tc-wh .m{font-size:12px;margin-top:6px;display:flex;justify-content:space-between}.tc-wh .b{height:8px;border-radius:4px;background:rgba(255,255,255,.16);overflow:hidden;margin-top:3px;position:relative}.tc-wh .b u{display:block;height:100%;border-radius:4px}
.tc-wh .s{margin-top:7px;padding-top:6px;border-top:1px solid rgba(255,255,255,.13);font-size:12px;line-height:1.4}.tc-wh .s b{color:#ff7a6b}
@media (max-width:640px){.tc-wh{left:8px;top:auto;bottom:150px;min-width:150px}}`;
/** panel({title, time, rows: [{text, right, color, ok, on}], meters: [{name, text, k (0–1), color}], note, err (מספר טעויות), max}) · panel(null) — מסתיר */
export function panel(o) {
  if (typeof document === 'undefined') return;
  if (!o) { if (el) { el.remove(); el = null; last = ''; } return; }
  if (!el) {
    if (!document.getElementById('tc-wh-style')) { const s = document.createElement('style'); s.id = 'tc-wh-style'; s.textContent = CSS; document.head.appendChild(s); }
    el = document.createElement('div'); el.className = 'tc-wh'; document.body.appendChild(el); last = '';
  }
  const rows = (o.rows || []).map((r) => `<div class="r${r.ok ? ' ok' : ''}${r.on ? ' on' : ''}"><i style="background:${r.ok ? '#2f9e5b' : r.color || 'transparent'}">${r.ok ? '✓' : ''}</i><span>${r.text}</span><em>${r.right || ''}</em></div>`).join('');
  const met = (o.meters || []).map((m) => `<div class="m"><span>${m.name}</span><span>${m.text || ''}</span></div><div class="b"><u style="width:${Math.round(Math.max(0, Math.min(1, m.k)) * 100)}%;background:${m.color || '#4cd17b'}"></u></div>`).join('');
  const err = o.max ? `טעויות: <b>${'●'.repeat(Math.min(o.max, o.err || 0))}</b>${'○'.repeat(Math.max(0, o.max - (o.err || 0)))}` : '';
  const html = `<h4><span>${o.title}</span><b>${o.time || ''}</b></h4>${rows}${met}${o.note || err ? `<div class="s">${[o.note, err].filter(Boolean).join('<br>')}</div>` : ''}`;
  if (html !== last) { el.innerHTML = html; last = html; }
}
export const mmss = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
