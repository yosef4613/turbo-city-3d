// משימה 11 "הארכיון" — חיפוש אמיתי וחידת מפה (docs/v2/ch34_script.md + ביקורת 69). סוג שלב: archive_search.
// שני מצבים:
//   · חדר (מכונה 63): נכנסים בהליכה דרך הדלת, והשלב מתקדם לפי rooms:action {place:'archive', id}. אין F לכניסה.
//   · חוץ (כשאין חדר): "יום מיון" — תחת סככה, חמישה ארונות תיקים על גלגלים ברחבה, הארכיונאי, שולחן עם מנורה.
//     פותחים מגירה, רואים כרטיס או ספר, הארכיונאי סוגר ארון שגוי, היומן נישא לשולחן, מתאימים שלושה משפטים
//     לשלושה מקומות במפת העיר, ובסוף ספר המבקרים.
// כאן גם עזרי הציור (boxSet / quadSet / paintCanvas / drawCity) — ch3_blueprint.js משתמש בהם.
import * as THREE from 'three';
import { stage, npcPath, createCam, createSeq, linesOf, lockPlayer, keyDown, sfx, cine, D, smooth, headingOf, walkIn, REAL } from './ch34_kit.js';
import { LOOKS, addFx, removeFx } from '../jobs/fx.js';
import { readTime } from '../comms.js';
import { drawEagleStamp } from './props.js';

export const isTest = () => typeof location !== 'undefined' && /[?&]test\b/.test(location.search);
export const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';

// ---------- עזרי ציור: הרבה קופסאות ברשת אחת, הרבה שלטים ברשת אחת ----------
let UNIT = null;
const _c = new THREE.Color();
// n קופסאות ברשת אחת עם צבעי קודקוד (תחתית כהה — AO). set(i, x,y,z, sx,sy,sz, color, ry) · hide(i) · commit()
export function boxSet(n) {
  UNIT = UNIT || new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const P = UNIT.attributes.position, N = UNIT.attributes.normal, V = P.count;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * V * 3), nor = new Float32Array(n * V * 3), col = new Float32Array(n * V * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.08 }));
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.own = [mesh.material];
  let count = 0;
  const api = {
    mesh,
    set(i, x, y, z, sx, sy, sz, color, ry = 0) {
      _c.set(color);
      const cs = Math.cos(ry), sn = Math.sin(ry);
      for (let v = 0; v < V; v++) {
        const o = (i * V + v) * 3, lx = P.getX(v) * sx, ly = P.getY(v) * sy, lz = P.getZ(v) * sz, nx = N.getX(v), ny = N.getY(v), nz = N.getZ(v);
        pos[o] = x + lx * cs + lz * sn; pos[o + 1] = y + ly; pos[o + 2] = z - lx * sn + lz * cs;
        nor[o] = nx * cs + nz * sn; nor[o + 1] = ny; nor[o + 2] = nz * cs - nx * sn;
        const k = (P.getY(v) < 0 ? 0.74 : 1) * (ny > 0.5 ? 1.12 : 1);
        col[o] = _c.r * k; col[o + 1] = _c.g * k; col[o + 2] = _c.b * k;
      }
    },
    add(...a) { api.set(count, ...a); return count++; },
    hide(i) { pos.fill(0, i * V * 3, (i + 1) * V * 3); },
    commit() { geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true; geo.attributes.color.needsUpdate = true; },
  };
  return api;
}
// קנבס כטקסטורה. draw(ctx, w, h) — null כשאין document (Node)
export function paintCanvas(w, h, draw) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const api = { canvas: cv, g, tex, redraw(fn = draw) { if (fn) { g.save(); g.direction = 'rtl'; fn(g, w, h); g.restore(); tex.needsUpdate = true; } } };
  api.redraw();
  return api;
}
export function text(g, s, x, y, size, color = '#2a2118', o = {}) {
  g.font = `${o.weight || 700} ${size}px ${FONT}`;
  g.textAlign = o.align || 'center';
  g.textBaseline = 'middle';
  g.direction = 'rtl';
  g.fillStyle = color;
  g.fillText(s, x, y, o.max);
}
// n מלבנים מטקסטורת אטלס אחת. set(i, מרכז, וקטור ימינה (חצי רוחב), וקטור למעלה (חצי גובה), [x0,y0,x1,y1] בפיקסלים)
export function quadSet(n, canvas) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 18), uv = new Float32Array(n * 12);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const material = new THREE.MeshBasicMaterial({ map: canvas ? canvas.tex : null, color: 0xe6e2da });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.userData.own = canvas ? [material, canvas.tex] : [material];
  const W = canvas ? canvas.canvas.width : 1, H = canvas ? canvas.canvas.height : 1;
  const C = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  return {
    mesh,
    set(i, c, r, u, rect) {
      for (let k = 0; k < 6; k++) {
        const [a, b] = C[k], o = i * 18 + k * 3, q = i * 12 + k * 2;
        for (let d = 0; d < 3; d++) pos[o + d] = c[d] + r[d] * a + u[d] * b;
        uv[q] = (a < 0 ? rect[0] : rect[2]) / W;
        uv[q + 1] = 1 - (b < 0 ? rect[3] : rect[1]) / H;
      }
    },
    hide(i) { pos.fill(0, i * 18, (i + 1) * 18); },
    commit() { geo.attributes.position.needsUpdate = true; geo.attributes.uv.needsUpdate = true; },
  };
}

// ---------- מפת העיר מנתוני העולם (מים ויבשה וכבישים ראשיים) ----------
let MAP = null; // {cells, nx, nz, roads} — נדגם פעם אחת
const WORLD = { x0: 0, z0: 0, x1: 4000, z1: 3700 };
function sampleMap(E) {
  if (MAP) return MAP;
  const W = E.api('world'), nx = 160, nz = 148;
  const cells = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) cells[j * nx + i] = W.isWater && W.isWater(((i + 0.5) / nx) * WORLD.x1, ((j + 0.5) / nz) * WORLD.z1) ? 1 : 0;
  const d = W.data && W.data();
  const roads = ((d && d.roads && d.roads.edges) || []).filter((e) => e.pts && e.cls !== 'lane' && e.cls !== 'dirt').map((e) => ({ pts: e.pts, big: e.cls !== 'street' }));
  MAP = { cells, nx, nz, roads };
  return MAP;
}
// view: {x0,z0,x1,z1} בעולם → rect: {x,y,w,h} בקנבס. מחזיר P(x,z) → [px,py]
export function drawCity(g, E, view, rect, o = {}) {
  const M = sampleMap(E);
  const P = (x, z) => [rect.x + ((x - view.x0) / (view.x1 - view.x0)) * rect.w, rect.y + ((z - view.z0) / (view.z1 - view.z0)) * rect.h];
  g.save();
  g.beginPath(); g.rect(rect.x, rect.y, rect.w, rect.h); g.clip();
  g.fillStyle = o.land || '#e6d6ac'; g.fillRect(rect.x, rect.y, rect.w, rect.h);
  g.fillStyle = o.water || '#7fb1c4';
  const cw = WORLD.x1 / M.nx, ch = WORLD.z1 / M.nz;
  for (let j = 0; j < M.nz; j++) for (let i = 0; i < M.nx; i++) {
    if (!M.cells[j * M.nx + i]) continue;
    const a = P(i * cw, j * ch), b = P((i + 1) * cw, (j + 1) * ch);
    g.fillRect(a[0], a[1], b[0] - a[0] + 1, b[1] - a[1] + 1);
  }
  g.strokeStyle = o.road || 'rgba(120,90,45,.45)';
  g.lineCap = 'round';
  for (const r of M.roads) {
    g.lineWidth = r.big ? 4 : 2;
    g.beginPath();
    r.pts.forEach((p, i) => { const q = P(p[0], p[1]); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); });
    g.stroke();
  }
  g.restore();
  return P;
}

// ---------- חידת המפה: שלושה משפטים, שישה מקומות ----------
const PLACES = [
  { id: 'old', name: 'העיר העתיקה', x: 1480, z: 1760 },
  { id: 'airport', name: 'שדה התעופה', x: 1900, z: 3353, wrong: 'שדה התעופה? שם שום דבר לא נח. אפילו לא המזוודות.' },
  { id: 'hills', name: 'הגבעות', x: 3452, z: 552 },
  { id: 'mall', name: 'הקניון', x: 2260, z: 1143, wrong: 'בקניון הדרך נגמרת רק כשנגמר הכסף.' },
  { id: 'marina', name: 'המרינה', x: 975, z: 1180 },
  { id: 'port', name: 'הנמל', x: 1400, z: 2802, wrong: 'בנמל נחות מכולות, וגם זה רק בהפסקת צהריים.' },
];
const SENT = ['"איפה שהלחם מריח והשעון מצלצל."', '"איפה שהדרך נגמרת והרוח מתחילה."', '"איפה שהסירות נחות."'];
const ANSWER = ['old', 'hills', 'marina'];
function drawMatch(g, E, W, H, m) {
  g.fillStyle = '#d9c38c'; g.fillRect(0, 0, W, H);
  const mapH = H - 164 - (m.k < 3 ? 78 : 0); // מתחת למפה: מה לוחצים (הבעלים, 30.12: "לא הבנתי איך לבחור את המיקומים")
  const P = drawCity(g, E, { x0: 300, z0: 100, x1: 3900, z1: 4000 }, { x: 16, y: 148, w: W - 32, h: mapH });
  g.strokeStyle = '#6b4a22'; g.lineWidth = 6; g.strokeRect(16, 148, W - 32, mapH);
  g.fillStyle = '#fff6de'; g.fillRect(16, 12, W - 32, 122);
  const k = Math.min(2, m.k);
  text(g, m.msg || (m.k >= 3 ? 'שלושה רמזים, שלושה מקומות' : `ביומן, משפט ${k + 1} מתוך 3 — איזה מקום במפה זה?`), W / 2, 46, m.msg ? 36 : 34, m.msg ? '#b3241a' : '#7a5320', { max: W - 60 });
  text(g, m.k >= 3 ? 'העיר העתיקה · הגבעות · המרינה' : SENT[k], W / 2, 98, 50, '#1d1408', { weight: 800, max: W - 70 });
  const hit = m.hit = [];
  PLACES.forEach((p, i) => {
    const [x, y] = P(p.x, p.z); hit[i] = { x, y };
    const n = ANSWER.indexOf(p.id), done = n >= 0 && n < m.k, sel = m.k < 3 && i === m.sel && !done;
    if (m.k < 3 && m.h && m.h.help && m.h.blink && n === m.k) { g.fillStyle = 'rgba(255,205,40,.85)'; g.beginPath(); g.arc(x, y, 66, 0, Math.PI * 2); g.fill(); }
    if (sel) { g.strokeStyle = '#d0352a'; g.lineWidth = 9; g.beginPath(); g.arc(x, y, 34, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = done ? '#1f7a43' : sel ? '#d0352a' : '#5b3a18';
    g.beginPath(); g.arc(x, y, done ? 25 : 16, 0, Math.PI * 2); g.fill();
    if (done) text(g, String(n + 1), x, y + 2, 32, '#fff', { weight: 800 });
    g.font = `800 ${sel ? 36 : 29}px ${FONT}`;
    const nm = done || m.k >= 3 ? p.name : `${i + 1}. ${p.name}`, w = g.measureText(nm).width + 22, h = sel ? 48 : 40, ly = y + 30 + h > 148 + mapH - 10 ? y - 30 - h : y + 30;
    g.fillStyle = sel ? '#d0352a' : done ? '#1f7a43' : 'rgba(255,248,228,.93)';
    g.beginPath(); g.roundRect(x - w / 2, ly, w, h, 8); g.fill();
    text(g, nm, x, ly + h / 2 + 2, sel ? 36 : 29, sel || done ? '#fff' : '#2a1c08', { weight: 800 });
  });
  if (m.k < 3) {
    g.fillStyle = '#2a1c08'; g.beginPath(); g.roundRect(16, H - 80, W - 32, 64, 10); g.fill();
    if (m.wrong) { g.fillStyle = '#a3261c'; g.beginPath(); g.roundRect(16, H - 80, W - 32, 64, 10); g.fill(); }
    text(g, m.wrong || 'A / D — עוברים בין המקומות  ·  F — זה המקום!  ·  או לחיצה עם העכבר', W / 2, H - 47, 33, '#ffe9bd', { weight: 800, max: W - 60 });
  }
}

// ---------- ארונות, שולחן ושלטים ----------
const BX = 1866.0, STEP = 1.75, BACK = 1846.15, DEPTH = 0.62, FRONT = BACK + DEPTH, CW = 1.36;
const CABS = [
  { id: 'ships', label: 'ספינות', color: '#3f6f8f' },
  { id: 'buildings', label: 'בניינים', color: '#8a5a3c' },
  { id: 'maps', label: 'מפות', color: '#5c7a4a' },
  { id: 'papers', label: 'עיתונים', color: '#7a6a52' },
  { id: 'recipes', label: 'מתכונים', color: '#a24a3e' },
].map((c, i) => ({ ...c, i, x: BX + i * STEP }));
const DESK = { x: 1876.6, z: 1847.35, top: 0.84 };
const VISIT = { x: 1877.25, z: 1847.35 }, LOG = { x: 1876.15, z: 1847.4 };
const CENTER = { x: 1871.5, z: 1848.2 };
const ROOM_DOOR = { x: 1870.8, z: 1847.4 };
const ORDER = [0, 2, 4];
const standAt = (c) => ({ x: c.x - 0.28, z: FRONT + 0.92 });
const deskStand = (x) => ({ x, z: DESK.z + 0.88 });

// ---------- האטלס ----------
const CELL = {
  sign: (i) => [0, i * 128, 512, i * 128 + 128],
  card: (i) => [512, i * 200, 1024, i * 200 + 190], // 0 ספינות · 1 מפות · 2 בניינים · 3 עיתונים · 4 מתכונים
  banner: [0, 640, 512, 736],
  bulbOn: [4, 772, 60, 828],
  bulbOff: [68, 772, 124, 828],
  dust: [0, 840, 256, 1020],
  visitors: [256, 780, 512, 1024],
  pool: [512, 1000, 1024, 1024],
};
function atlasDraw(g) {
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024);
  CABS.forEach((c, i) => {
    const y = i * 128;
    g.fillStyle = '#f4ead2'; g.fillRect(0, y, 512, 128);
    g.strokeStyle = c.color; g.lineWidth = 14; g.strokeRect(9, y + 9, 494, 110);
    text(g, c.label, 256, y + 68, 82, '#211a12', { weight: 800 });
  });
  const card = (i, lines, o = {}) => {
    const y = i * 200;
    g.fillStyle = o.bg || '#fbf3da'; g.fillRect(512, y, 512, 190);
    g.strokeStyle = o.edge || '#9a7b4a'; g.lineWidth = 8; g.strokeRect(520, y + 8, 496, 174);
    lines.forEach((l, k) => text(g, l, 768, y + 95 + (k - (lines.length - 1) / 2) * 66, o.size || 54, o.fg || '#2a2118', { max: 470, weight: 800 }));
  };
  card(0, ['הכרך הועבר', 'לחדר המפות'], { size: 60 });
  card(1, ['נכרך עם ספרו', 'של טבח האונייה']);
  card(2, ['רישום צינורות הביוב', 'כרך ג׳'], { bg: '#6e4a30', fg: '#f3dfae', edge: '#d8b56a', size: 48 });
  card(3, ['"קול הנמל"', 'מחירי הדגים'], { bg: '#e9e4d6', size: 58 });
  card(4, ['ספר המתכונים', 'של טבח "הנשר"'], { bg: '#7d2f28', fg: '#ffe6a8', edge: '#e0b657', size: 58 });
  g.fillStyle = '#f4ead2'; g.fillRect(0, 640, 512, 96);
  g.strokeStyle = '#7a4a28'; g.lineWidth = 8; g.strokeRect(6, 646, 500, 84);
  text(g, 'ארכיון העירייה — יום מיון', 256, 691, 44, '#2a1c08', { weight: 800, max: 470 });
  g.fillStyle = '#ffe9a0'; g.fillRect(0, 768, 64, 64);
  g.fillStyle = '#3a372f'; g.fillRect(64, 768, 64, 64);
  // תחתית מגירה ריקה: אבק, ומלבן נקי במקום שבו עמד הכרך
  g.fillStyle = '#8d8577'; g.fillRect(0, 840, 256, 180);
  for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? '#a9a193' : '#77705f'; g.fillRect((i * 97) % 254, 842 + ((i * 53) % 174), 2 + (i % 3), 2); }
  g.fillStyle = '#c7a472'; g.fillRect(96, 866, 136, 128);
  g.strokeStyle = '#5a4022'; g.lineWidth = 3; g.strokeRect(96, 866, 136, 128);
  g.fillStyle = '#efe6cc'; g.fillRect(256, 780, 256, 244);
  g.strokeStyle = '#9b8a66'; g.lineWidth = 2;
  for (let y = 810; y < 1010; y += 28) { g.beginPath(); g.moveTo(270, y); g.lineTo(498, y); g.stroke(); }
  g.fillStyle = '#c99a55'; g.fillRect(512, 1000, 512, 24);
}

// ---------- ספר המבקרים והיומן (קנבסים לתקריב) ----------
function drawVisitors(g, W, H) {
  g.fillStyle = '#f6eedb'; g.fillRect(0, 0, W, H);
  text(g, 'ספר המבקרים — ארכיון העירייה', W / 2, 52, 46, '#3a2a18', { weight: 800 });
  g.strokeStyle = '#b9a882'; g.lineWidth = 3;
  const rows = [['א. כהן', 'תוכנית בית', 'אתמול'], ['ש. פרץ', 'מפת ביוב', 'אתמול'], ['מ. לוי', 'עיתון ישן', 'לפני יומיים']];
  text(g, 'שם', W - 160, 114, 30, '#7a6440'); text(g, 'ביקש', W / 2, 114, 30, '#7a6440'); text(g, 'מתי', 160, 114, 30, '#7a6440');
  rows.forEach((r, i) => {
    const y = 172 + i * 74;
    g.beginPath(); g.moveTo(40, y + 36); g.lineTo(W - 40, y + 36); g.stroke();
    r.forEach((v, k) => text(g, v, [W - 160, W / 2, 160][k], y, 40, '#6a6252', { weight: 500 }));
  });
  text(g, 'ביקש: יומן "הנשר" · לפני שבוע', W / 2, 432, 52, '#14235a', { weight: 800 });
  text(g, 'חתימה:', W - 110, 540, 40, '#7a6440');
  // כתב יד גדול: נטוי, עם סלסול מתחת
  g.save(); g.translate(W / 2 - 40, 560); g.rotate(-0.06); g.transform(1, 0, -0.18, 1, 0, 0);
  g.font = `italic 800 190px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillStyle = '#10204f';
  g.fillText('ג. ברק', 0, 0);
  g.strokeStyle = '#10204f'; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.moveTo(290, 92); g.bezierCurveTo(60, 150, -180, 60, -330, 105); g.stroke();
  g.restore();
  g.strokeStyle = '#d0352a'; g.lineWidth = 10;
  g.beginPath(); g.ellipse(W / 2 - 40, 562, 385, 135, -0.05, 0, Math.PI * 2); g.stroke();
}
// mode: 'title' | 'last' (hi: -1..3) | 'torn'
function drawSpread(g, W, H, mode, hi) {
  g.fillStyle = '#efe2c0'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(120,90,45,.10)';
  for (let i = 0; i < 90; i++) g.fillRect((i * 151) % W, (i * 89) % H, 3 + (i % 7), 2);
  const gr = g.createLinearGradient(W / 2 - 40, 0, W / 2 + 40, 0);
  gr.addColorStop(0, 'rgba(80,55,25,0)'); gr.addColorStop(0.5, 'rgba(80,55,25,.45)'); gr.addColorStop(1, 'rgba(80,55,25,0)');
  g.fillStyle = gr; g.fillRect(W / 2 - 40, 0, 80, H);
  const scrawl = (x0, x1, y0, n, seed) => {
    g.strokeStyle = 'rgba(52,38,22,.55)'; g.lineWidth = 3;
    for (let r = 0; r < n; r++) {
      g.beginPath();
      for (let x = x1, k = 0; x > x0; x -= 9, k++) g.lineTo(x, y0 + r * 40 + Math.sin(k * 1.9 + r + seed) * 6 * ((k + r) % 7 ? 1 : 0.1));
      g.stroke();
    }
  };
  if (mode === 'title') {
    text(g, 'יומן הספינה', W * 0.75, 150, 54, '#3a2410', { weight: 800 });
    text(g, '"הנשר"', W * 0.75, 260, 104, '#3a2410', { weight: 800 });
    text(g, 'העתק לבית העירייה', W * 0.75, 370, 34, '#5a4326');
    // נשר עם עוגן
    drawEagleStamp(g, W * 0.75, 530, 105, '#4a3216');
    scrawl(50, W / 2 - 60, 80, 15, 2);
  } else {
    text(g, 'העמוד האחרון', W * 0.75, 70, 40, '#5a4326', { weight: 800 });
    scrawl(W / 2 + 60, W - 50, 140, 13, 5);
    SENT.forEach((s, i) => {
      const y = 150 + i * 190, on = hi === i, seen = hi > i;
      if (on) { g.fillStyle = '#ffd84d'; g.beginPath(); g.roundRect(24, y - 68, W / 2 - 62, 136, 18); g.fill(); g.strokeStyle = '#b8860b'; g.lineWidth = 5; g.stroke(); }
      const words = s.split(' '), cut = Math.ceil(words.length / 2);
      const col = on ? '#1c1206' : seen ? '#6a3d10' : '#3a2a18';
      text(g, words.slice(0, cut).join(' '), W / 4 - 8, y - 26, on ? 48 : 40, col, { weight: on || seen ? 800 : 500, max: W / 2 - 80 });
      text(g, words.slice(cut).join(' '), W / 4 - 8, y + 30, on ? 48 : 40, col, { weight: on || seen ? 800 : 500, max: W / 2 - 80 });
    });
    if (mode === 'torn') {
      // שאריות של דפים תלושים בכריכה
      for (let y = 20, i = 0; y < H - 20; y += 22, i++) {
        g.fillStyle = i % 2 ? '#fff7de' : '#c9b488';
        g.beginPath(); g.moveTo(W / 2 - 6, y); g.lineTo(W / 2 + 30 + ((i * 17) % 38), y + 5); g.lineTo(W / 2 + 14 + ((i * 11) % 24), y + 14); g.lineTo(W / 2 - 6, y + 19); g.fill();
        g.strokeStyle = 'rgba(70,45,15,.6)'; g.lineWidth = 2; g.stroke();
      }
      g.fillStyle = '#b3261e'; g.beginPath(); g.roundRect(W * 0.57, H - 160, W * 0.37, 104, 14); g.fill();
      text(g, 'חסרים 40 דפים', W * 0.755, H - 106, 54, '#fff', { weight: 800 });
    }
  }
}

// ---------- התפאורה ----------
let SET = null;
const ARCH = 'm11_archivist';
function dropSet() {
  const s = SET;
  if (!s) return;
  SET = null;
  removeFx(s.fx);
  s.book.removeFromParent();
  s.book.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  s.stage.dispose();
  for (const c of [s.spread, s.visit, s.match]) if (c) c.tex.dispose();
  const N = REAL.npcOf(s.E);
  if (N && N.get(ARCH)) { N.follow(ARCH, null); N.despawn(ARCH); }
}
function ensureArchivist(E) {
  const N = REAL.npcOf(E);
  if (N && !N.get(ARCH)) N.spawn(ARCH, { x: 1874.9, z: 1848.0, heading: headingOf(-1, 0.6), look: { ...LOOKS.elder, name: 'הארכיונאי' } });
  return N;
}
function buildSet(E) {
  if (SET) return SET;
  const st = stage(E, 'archive');
  const gy = REAL.groundY(E, CENTER.x, CENTER.z);
  const atlas = paintCanvas(1024, 1024, atlasDraw);
  const fixed = boxSet(240), moving = boxSet(38), quads = quadSet(22, atlas);
  const Y = (h) => gy + h;
  for (const c of CABS) {
    const zc = BACK + DEPTH / 2;
    for (const dx of [-CW / 2 + 0.12, CW / 2 - 0.12]) for (const dz of [-0.2, 0.2]) fixed.add(c.x + dx, Y(0.07), zc + dz, 0.13, 0.14, 0.09, '#22201d');
    fixed.add(c.x, Y(1.2), BACK + 0.04, CW, 2.12, 0.08, '#4c3826'); // גב
    for (const s of [-1, 1]) fixed.add(c.x + s * (CW / 2 - 0.04), Y(1.2), zc, 0.08, 2.12, DEPTH, '#8a6440');
    fixed.add(c.x, Y(2.3), zc, CW + 0.08, 0.1, DEPTH + 0.08, c.color);
    fixed.add(c.x, Y(0.18), zc, CW, 0.08, DEPTH, '#5a4129');
    // תחתונה ועליונה — מגירות סגורות עם ידיות פליז ותווית
    for (const h of [0.5, 1.6]) {
      fixed.add(c.x, Y(h), FRONT - 0.05, CW - 0.18, 0.5, 0.08, '#a87b4e');
      fixed.add(c.x, Y(h + 0.04), FRONT + 0.005, 0.26, 0.05, 0.04, '#e0b95c');
      fixed.add(c.x, Y(h - 0.11), FRONT - 0.004, 0.3, 0.09, 0.012, '#efe6cc');
    }
    fixed.add(c.x, Y(0.82), zc, CW - 0.16, 0.05, DEPTH - 0.06, '#5a4129');
    fixed.add(c.x, Y(1.3), zc, CW - 0.16, 0.05, DEPTH - 0.06, '#5a4129');
    fixed.add(c.x, Y(2.58), BACK + 0.3, 0.05, 0.5, 0.05, '#2b2b2b'); // זרוע המנורה של הארון
    fixed.add(c.x, Y(2.8), BACK + 0.42, 0.34, 0.09, 0.3, '#2f6b4f');
  }
  // שולחן עם מנורת קריאה
  fixed.add(DESK.x, Y(DESK.top - 0.04), DESK.z, 1.95, 0.08, 0.86, '#7a4a28');
  for (const dx of [-0.9, 0.9]) for (const dz of [-0.36, 0.36]) fixed.add(DESK.x + dx, Y(0.4), DESK.z + dz, 0.09, 0.8, 0.09, '#54321c');
  fixed.add(DESK.x, Y(0.62), DESK.z - 0.36, 1.8, 0.24, 0.05, '#66401f');
  fixed.add(DESK.x + 0.08, Y(DESK.top + 0.03), DESK.z - 0.34, 0.22, 0.06, 0.14, '#3a3a3a');
  fixed.add(DESK.x + 0.08, Y(DESK.top + 0.22), DESK.z - 0.36, 0.04, 0.36, 0.04, '#c9a24a');
  fixed.add(DESK.x + 0.08, Y(DESK.top + 0.42), DESK.z - 0.29, 0.42, 0.11, 0.18, '#2f7a55');
  fixed.add(VISIT.x, Y(DESK.top + 0.02), VISIT.z, 0.62, 0.04, 0.47, '#5b2a22'); // ספר המבקרים
  // במת עץ נמוכה ושטיח לפני שולחן הקריאה
  for (let i = 0; i < 24; i++) fixed.add(1864.25 + i * 0.64, Y(0.012), 1847.55, 0.62, 0.024, 2.85, i % 2 ? '#a57c50' : '#94693f');
  fixed.add(DESK.x, Y(0.03), 1848.2, 2.5, 0.02, 1.15, '#8e3a32');
  fixed.add(DESK.x, Y(0.042), 1848.2, 2.2, 0.008, 0.9, '#a94b3c');
  // סככה: ארבעה עמודים, קורה, ובד בפסים
  for (const x of [1864.2, 1879.25]) {
    for (const z of [BACK + 0.06, 1848.95]) fixed.add(x, Y(1.62), z, 0.11, 3.24, 0.11, '#54321c');
    st.solid({ minX: x - 0.08, maxX: x + 0.08, minZ: 1848.87, maxZ: 1849.03, minY: gy, maxY: gy + 3 });
  }
  for (let i = 0; i < 16; i++) fixed.add(1864.2 + 0.47 + i * 0.94, Y(3.27), 1847.5, 0.94, 0.07, 2.95, i % 2 ? '#f0e3c2' : '#2f6b4f');
  fixed.add(1871.72, Y(3.18), 1848.95, 15.15, 0.11, 0.11, '#54321c');
  for (let i = 0; i < 16; i++) fixed.add(1864.2 + 0.47 + i * 0.94, Y(3.1), 1849.0, 0.6, 0.14, 0.04, i % 2 ? '#f0e3c2' : '#2f6b4f');
  fixed.add(1871.5, Y(2.86), 1848.93, 3.95, 0.78, 0.06, '#54321c');
  // שתי מנורות עומדות
  for (const x of [1864.75, 1878.75]) {
    fixed.add(x, Y(0.05), 1847.7, 0.42, 0.06, 0.42, '#2c2f33');
    fixed.add(x, Y(0.95), 1847.7, 0.06, 1.8, 0.06, '#c9a24a');
    fixed.add(x, Y(2.14), 1847.7, 0.5, 0.1, 0.5, '#8a5a1c');
  }
  // ערמות תיקים: מה שעוד לא מוין
  const FOLDER = ['#d9bd8a', '#b23b2e', '#3f6f8f', '#e9dcba', '#5c7a4a'];
  [[1865.0, 1848.55, 7], [1874.3, 1846.55, 9], [1878.3, 1846.55, 8], [1878.75, 1847.05, 5], [1875.0, 1846.5, 5]].forEach(([x, z, n], k) => {
    for (let i = 0; i < n; i++) fixed.add(x + ((i * 7 + k) % 3 - 1) * 0.025, Y(0.05 + i * 0.075), z, 0.42, 0.07, 0.3, FOLDER[(i + k) % 5], ((i * 5 + k) % 7 - 3) * 0.06);
  });
  fixed.commit();
  fixed.mesh.material.emissive.set('#1d160d'); // אור המנורות בדמדומים (בלי אור חי)
  st.root.add(fixed.mesh, moving.mesh, quads.mesh);
  for (const c of CABS) st.solid({ minX: c.x - CW / 2, maxX: c.x + CW / 2, minZ: BACK, maxZ: FRONT, minY: gy, maxY: gy + 2.4 });
  st.solid({ minX: DESK.x - 1, maxX: DESK.x + 1, minZ: DESK.z - 0.43, maxZ: DESK.z + 0.43, minY: gy, maxY: gy + 0.7 });

  // היומן: כריכה (נישאת ביד) ודפים פתוחים (קנבס)
  const book = new THREE.Group();
  const cover = boxSet(3);
  cover.add(0, 0.05, 0, 0.36, 0.09, 0.27, '#8d352c');
  cover.add(0, 0.05, 0.004, 0.33, 0.066, 0.27, '#efe2c0');
  cover.add(0.17, 0.052, 0, 0.035, 0.096, 0.276, '#5e201b');
  cover.commit();
  book.add(cover.mesh);
  const spread = paintCanvas(1024, 724, (g, W, H) => drawSpread(g, W, H, 'title', -1));
  const visit = paintCanvas(1024, 724, drawVisitors);
  const match = paintCanvas(1024, 724, null);
  const page = (cv, w, h) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: cv && cv.tex, color: 0xe2ddd2 }));
    m.rotation.x = -Math.PI / 2;
    m.userData.own = [m.material];
    return m;
  };
  const open = new THREE.Group();
  const openPage = page(spread, 0.84, 0.594);
  openPage.position.y = 0.035;
  const openCover = boxSet(1);
  openCover.add(0, 0.012, 0, 0.9, 0.03, 0.64, '#8d352c');
  openCover.commit();
  // דף מתהפך — ציר בכריכה
  const flip = new THREE.Group();
  const leafBox = boxSet(1);
  leafBox.add(0, 0, 0, 0.4, 0.006, 0.57, '#efe2c0');
  leafBox.commit();
  const leaf = leafBox.mesh;
  leaf.position.x = -0.2;
  flip.add(leaf);
  flip.position.y = 0.04;
  flip.visible = false;
  open.add(openCover.mesh, openPage, flip);
  open.visible = false;
  st.add(open, LOG.x, gy + DESK.top, LOG.z);
  const vpage = page(visit, 0.58, 0.41);
  st.add(vpage, VISIT.x, gy + DESK.top + 0.043, VISIT.z);
  vpage.rotation.set(-Math.PI / 2, 0, 0);
  const mapPage = page(match, 0.96, 0.679);
  st.add(mapPage, LOG.x, gy + DESK.top + 0.075, LOG.z);
  mapPage.rotation.set(-Math.PI / 2, 0, 0);
  mapPage.visible = false;

  const s = SET = { E, stage: st, gy, fixed, moving, quads, book, open, flip, spread, visit, match, mapPage, cabs: CABS.map((c) => ({ ...c, pull: 0, shut: 0, lit: true, item: 0, checked: false })), deskLit: true, fx: null, away: 0 };
  CABS.forEach((c, i) => quads.set(i, [c.x, gy + 2.02, FRONT + 0.015], [0.6, 0, 0], [0, 0.15, 0], CELL.sign(i)));
  quads.set(11, [1871.5, gy + 2.86, 1848.965], [1.9, 0, 0], [0, 0.357, 0], CELL.banner);
  paintParts(s);
  // שומר: אם המשימה נעלמה (ביטול) — מנקים
  s.fx = addFx({ frame: (dt) => { s.away += dt; if (s.away < 1) return; s.away = 0; let a = null; try { a = E.api('missions').active(); } catch { /* */ } if (!a || a.id !== 'm11') dropSet(); } });
  return s;
}
// החלקים שזזים: המגירה האמצעית, התריס, מה שבתוך המגירה, והנורות
function paintParts(s) {
  const gy = s.gy, M = s.moving, Q = s.quads;
  for (const c of s.cabs) {
    const b = c.i * 7, z = FRONT - 0.05 + c.pull * 0.5, y = gy + 1.06;
    M.set(b, c.x, y - (c.pull > 0.02 ? 0.12 : 0), z, CW - 0.18, c.pull > 0.02 ? 0.2 : 0.4, 0.07, '#b98a58'); // חזית
    M.set(b + 1, c.x, y - (c.pull > 0.02 ? 0.1 : -0.02), z + 0.05, 0.3, 0.05, 0.04, '#f0c862');
    if (c.pull > 0.02) {
      const zz = z - 0.28;
      M.set(b + 2, c.x, y - 0.21, zz, CW - 0.22, 0.03, 0.54, '#8f6a45');
      M.set(b + 3, c.x - (CW - 0.22) / 2, y - 0.12, zz, 0.035, 0.2, 0.54, '#9c744b');
      M.set(b + 4, c.x + (CW - 0.22) / 2, y - 0.12, zz, 0.035, 0.2, 0.54, '#9c744b');
    } else { M.hide(b + 2); M.hide(b + 3); M.hide(b + 4); }
    if (c.shut > 0.01) {
      const h = 1.84 * c.shut;
      M.set(b + 5, c.x, gy + 1.84 - h / 2, FRONT + 0.05, CW - 0.04, h, 0.035, '#77807c');
      M.set(b + 6, c.x, gy + 1.84 - h + 0.03, FRONT + 0.08, CW - 0.04, 0.07, 0.04, '#c5ccc7');
    } else { M.hide(b + 5); M.hide(b + 6); }
    // מה שבתוך המגירה: כרטיס / ספר (item 0..1 — הרמה)
    const q = 5 + c.i;
    if (c.pull > 0.05 && c.shut < 0.05 && !c.found) {
      const zz = z - 0.27;
      if (c.id === 'ships') {
        Q.set(q, [c.x, y - 0.19, zz], [0.54, 0, 0], [0, 0, -0.25], CELL.dust);
        Q.set(10, [c.x - 0.15, y - 0.14 + 0.03 * c.item, zz + 0.06], [0.27, 0, 0.02], [0, 0.04 * c.item, -0.11], CELL.card(0));
      } else {
        const r = c.id === 'maps' ? 1 : c.id === 'buildings' ? 2 : c.id === 'papers' ? 3 : 4;
        const up = c.item;
        Q.set(q, [c.x, y - 0.12 + up * 0.3, zz + up * 0.12], [0.31, 0, 0], [0, 0.04 + up * 0.11, -0.14 + up * 0.08], CELL.card(r));
      }
    } else { Q.hide(q); if (c.id === 'ships') Q.hide(10); }
    Q.set(13 + c.i, [c.x, gy + 2.754, BACK + 0.42], [0.13, 0, 0], [0, 0, -0.11], c.lit ? CELL.bulbOn : CELL.bulbOff);
  }
  [1864.75, 1878.75].forEach((x, i) => Q.set(19 + i, [x, gy + 1.98, 1847.7 + 0.2], [0.17, 0, 0], [0, 0.11, 0], s.deskLit ? CELL.bulbOn : CELL.bulbOff));
  M.set(35, DESK.x + 0.08, gy + DESK.top + 0.36, DESK.z - 0.29, 0.34, 0.025, 0.14, s.deskLit ? '#fff2b8' : '#3a372f');
  if (s.deskLit) Q.set(18, [DESK.x + 0.08, gy + DESK.top + 0.358, DESK.z - 0.215], [0.18, 0, 0], [0, 0.025, 0], CELL.bulbOn); else Q.hide(18);
  // גלילי מפות במגירת המפות
  const m = s.cabs[2];
  if (m.pull > 0.05 && m.shut < 0.05) { const z = FRONT - 0.32 + m.pull * 0.5; M.set(36, m.x + 0.46, gy + 0.93, z, 0.11, 0.11, 0.46, '#e9dcba'); M.set(37, m.x - 0.47, gy + 0.93, z, 0.09, 0.09, 0.42, '#d7c594'); } else { M.hide(36); M.hide(37); }
  M.commit();
  Q.commit();
}

// "החבר לדרך" לא נכנס לסצנות שלא שלו (הסתיר את יוסף): נשלח למוסך לזמן השלב, וחוזר ביציאה
// עזרה אוטומטית במיני־משחק (ביקורת 69): אחרי שתי טעויות או 40 שנ' — המקום הנכון מהבהב, ואחרי עוד 3 שנ' נבחר לבד.
// h = {miss, t, help, ht, blink} · מחזיר 'pick' כשצריך לבחור, 'draw' כשצריך לצייר מחדש, או ''
export const newHelp = () => ({ miss: 0, t: 0, help: false, ht: 0, blink: false });
export function tickHelp(h, dt) {
  h.t += dt;
  if (!h.help) { if (h.miss < 2 && h.t < 40) return ''; h.help = true; h.ht = 0; h.blink = true; return 'draw'; }
  h.ht += dt;
  if (h.ht >= 3) return 'pick';
  const b = Math.floor(h.ht * 2.5) % 2 === 0;
  if (b === h.blink) return '';
  h.blink = b;
  return 'draw';
}
export function companionAway(E) { try { const N = E.api('npc'); const c = N.companion && N.companion(); if (c && c.want) N.companion({ with: false }); return !!(c && c.want); } catch { return false; } }
export function companionBack(E, was) { if (was) { try { E.api('npc').companion({ with: true }); } catch { /* */ } } }

// ---------- שלב ----------
// יש חדר לארכיון? הדלת שלו רשומה בערכת החדרים (או api ישן של rooms)
const roomDoor = (E) => { try { const K = roomsKit(E); return K && typeof K.door === 'function' ? K.door('archive') || null : null; } catch { return null; } };
const insideAPI = (E) => !!roomDoor(E);
// שם השלב הפנימי בחדר: בבדיקות "mini_" כדי ששחקן הבדיקה יפתור אותו
const ROOM = () => (isTest() ? 'mini_room' : 'room');
// השורות שעוד לא הוקלטו — הודעות טקסט (ביקורת 69)
const MSG = new Set(['m11.15', 'm11.18', 'm11.19', 'm11.20', 'm11.21', 'm11.22']);
const L = (s, M, E, ids, cb) => { const lines = linesOf(s, ...ids); if (!lines.length) { if (cb) cb(); return; } E.say(M, { kind: MSG.has(lines[0].id) ? 'msg' : 'scene', lines, npc: false }, cb); };
const player = (E) => E.api('player');
const hideYosef = (E, v) => { const P = player(E); if (P.setHidden) P.setHidden(v); };
const pose = (E, k, o) => { const P = player(E); if (P.setAction) P.setAction(k, o || {}); };
const act = (M, s, E, action, kind) => REAL.act(M, s, E, action, { kind });

function walkArch(E, pts, face) {
  const N = ensureArchivist(E);
  if (!N) return null;
  N.point(ARCH, false);
  return npcPath(E, ARCH, pts, { speed: 1.5, face });
}
function goOutside(M, s, st, E) {
  st.inside = false;
  st.phase = 'mini_search';
  st.req = { foot: true };
  st.idle = 0;
  buildSet(E);
  ensureArchivist(E);
}
function goInside(M, s, st, E) {
  if (st.inside) return;
  cleanCine(st, E);
  st.inside = true;
  dropSet();
  st.phase = ROOM();
  st.req = null;
  M.dirty = true;
}
function cleanCine(st, E) {
  if (st.seq) { st.seq.stop(); st.seq = null; }
  if (st.cam) st.cam.end();
  if (!st.inside) hideYosef(E, false); // בתוך מבנה הערכה מציגה את יוסף בעצמה
  if (st.locked) { lockPlayer(E, false); st.locked = false; }
  if (st.posed) { pose(E, null, { prop: null }); st.posed = false; }
  closeOverlay(st, E);
  if (st.faded) { st.faded = false; E.api('ui').fade(false, 250); }
  readingHud(st, false);
  st.introT = null;
}
function closeOverlay(st, E) {
  if (st.offKeys) { st.offKeys(); st.offKeys = null; }
  if (st.overlay) { st.overlay.canvas.remove(); st.overlay.tex.dispose(); st.overlay = null; roomLock(E, false); }
  if (st.cined) { st.cined = false; cine(false); }
}
const lock = (st, E) => { lockPlayer(E, true); st.locked = true; };
const unlock = (st, E) => { if (st.locked) { lockPlayer(E, false); st.locked = false; } };

// --- פתיחת מגירה ---
function openCab(M, s, st, E, c) {
  const P = player(E), sp = standAt(c);
  lock(st, E);
  P.teleport(sp.x, sp.z, headingOf(c.x - sp.x, FRONT - sp.z));
  pose(E, 'pull'); st.posed = true;
  st.phase = 'open'; st.cab = c; st.t = 0; st.talked = false; st.shot = 0; st.idle = 0; st.checks++;
  const gy = SET.gy;
  st.cam = st.cam || createCam(E);
  st.cam.hold({ x: c.x + 1.35, y: gy + 2.0, z: FRONT + 1.75, lx: c.x - 0.1, ly: gy + 1.05, lz: FRONT + 0.25, fov: 46 });
  sfx(E, 'click', 0.5);
  act(M, s, E, 'inspect', 'drawer');
  M.dirty = true;
}
function tickOpen(M, s, st, E, dt) {
  const c = st.cab, gy = SET.gy;
  st.t += dt;
  c.pull = smooth((st.t - 0.25) / 0.8);
  if (st.t > 1.15 && st.shot === 0) {
    st.shot = 1;
    if (st.posed) { pose(E, null, { prop: null }); st.posed = false; }
    hideYosef(E, true);
    const z = FRONT - 0.05 + 0.5 - 0.27;
    st.cam.go({ x: c.x + 0.35, y: gy + 2.1, z: z + 1.05, lx: c.x, ly: gy + 0.95, lz: z, fov: 46 }, { x: c.x, y: gy + 1.96, z: z + 0.7, lx: c.x, ly: gy + 0.9, lz: z - 0.01, fov: 50 }, 1.1);
    const ids = c.id === 'ships' ? ['m11.19'] : c.id === 'maps' ? ['m11.20'] : [];
    if (ids.length) L(s, M, E, ids, () => { st.talked = true; });
    else st.talked = true;
  }
  if (c.id !== 'ships' && c.id !== 'maps') c.item = smooth((st.t - 1.5) / 0.9) * (c.id === 'recipes' ? 1 : 1 - smooth((st.t - 3.6) / 0.6));
  else c.item = smooth((st.t - 1.6) / 0.6);
  paintParts(SET);
  const min = c.id === 'recipes' ? 3 : c.id === 'ships' || c.id === 'maps' ? 3.6 : 4.3;
  if (st.shot === 1 && st.talked && st.t > min) {
    c.checked = true;
    st.cam.end();
    hideYosef(E, false);
    unlock(st, E);
    if (c.id === 'recipes') { found(M, s, st, E, c); return null; }
    st.phase = 'mini_search';
    st.closing.push({ c, t: 0, walk: walkArch(E, [{ x: c.x + 0.95, z: FRONT + 0.75 }], headingOf(-1, -0.45)) });
    M.dirty = true;
  }
  return null;
}
// הארכיונאי ממהר הביתה: סוגר את הארון שנבדק ומכבה את האור שמעליו
function tickClosing(st, E, dt) {
  const q = st.closing[0];
  if (!q) return;
  if (q.walk && !q.walk.done() && st.phase === 'mini_search') return;
  q.t += dt;
  const c = q.c, N = REAL.npcOf(E);
  if (N && !q.pointed) { q.pointed = true; N.point(ARCH, true); }
  c.pull = Math.min(c.pull, 1 - smooth(q.t / 0.5));
  c.shut = smooth((q.t - 0.5) / 0.9);
  if (c.shut >= 1 && c.lit) { c.lit = false; sfx(E, 'click', 0.7); }
  paintParts(SET);
  if (q.t > 1.7) {
    st.closing.shift();
    if (N) { N.point(ARCH, false); N.gesture(ARCH, 'watch', 1.6); }
    if (!st.closing.length) walkArch(E, [{ x: 1874.9, z: 1848.3 }], headingOf(-1, 0.3));
  }
}
// --- היומן נמצא: נושאים לשולחן ---
function found(M, s, st, E, c) {
  c.item = 0; c.found = true;
  paintParts(SET);
  act(M, s, E, 'take', 'paper');
  pose(E, 'carry', { prop: SET.book }); st.posed = true;
  st.phase = 'carry';
  if (ensureArchivist(E)) walkArch(E, [{ x: 1878.3, z: 1848.6 }], headingOf(-1, -0.55));
  L(s, M, E, ['m11.04']);
  M.dirty = true;
}
const spreadTo = (mode, hi) => SET && SET.spread && SET.spread.redraw((g, W, H) => drawSpread(g, W, H, mode, hi));
const overShot = (top, k = 1) => ({ x: LOG.x, y: top + 1.0 * k, z: LOG.z + 0.24 * k, lx: LOG.x, ly: top, lz: LOG.z - 0.03, fov: 50 });
// --- השיא: היומן נפתח, ושלושת המשפטים נדלקים ---
function readSeq(M, s, st, E) {
  const P = player(E), gy = SET.gy, sp = deskStand(LOG.x - 0.1);
  lock(st, E);
  P.teleport(sp.x, sp.z, 0);
  const top = gy + DESK.top;
  const l06 = linesOf(s, 'm11.06')[0];
  const dur = readTime(l06 && l06.text) * 0.95;
  st.cam = st.cam || createCam(E);
  st.seq = createSeq(E, M, [
    {
      name: 'put', min: 1.3,
      start: () => { pose(E, 'work', { prop: null }); SET.stage.root.add(SET.book); SET.book.position.set(LOG.x, top, LOG.z); SET.book.rotation.set(0, 0, 0); sfx(E, 'click', 0.5); },
      cam: (cam) => cam.go({ x: LOG.x - 1.5, y: top + 0.9, z: LOG.z + 1.5, lx: LOG.x, ly: top + 0.15, lz: LOG.z, fov: 46 }, { x: LOG.x - 1.1, y: top + 0.75, z: LOG.z + 1.2, lx: LOG.x, ly: top + 0.1, lz: LOG.z, fov: 44 }, 1.3),
      end: () => { pose(E, null, { prop: null }); st.posed = false; hideYosef(E, true); SET.book.visible = false; SET.open.visible = true; },
    },
    {
      name: 'open', min: 2.6, lines: linesOf(s, 'm11.05'),
      start: () => spreadTo('title', -1),
      cam: (cam) => cam.go(overShot(top), overShot(top, 0.82), 3.5),
      tick: (dt, t) => {
        const k = (t - 0.7) / 0.55; // דפים מתהפכים
        SET.flip.visible = k > 0 && k < 3;
        if (SET.flip.visible) SET.flip.rotation.z = -(k % 1) * Math.PI;
        if (k >= 2.5 && !st.lastPage) { st.lastPage = true; spreadTo('last', -1); sfx(E, 'click', 0.3); }
      },
      end: () => { SET.flip.visible = false; if (!st.lastPage) { st.lastPage = true; spreadTo('last', -1); } },
    },
    {
      name: 'light', min: 3, lines: l06 ? [l06] : [],
      start: () => { st.hi = -1; },
      cam: (cam) => cam.go(null, { x: LOG.x - 0.21, y: top + 0.66, z: LOG.z + 0.2, lx: LOG.x - 0.21, ly: top, lz: LOG.z, fov: 52 }, 1.2),
      tick: (dt, t) => { const i = Math.min(2, Math.floor(t / (dur / 3))); if (i !== st.hi) { st.hi = i; spreadTo('last', i); sfx(E, 'click', 0.45); } },
      end: () => spreadTo('last', 3),
    },
  ], { cam: st.cam, keepCam: true });
  st.phase = 'read';
  act(M, s, E, 'inspect', 'paper');
  M.dirty = true;
}
// --- חידת המפה: A/D בוחרים מקום, F מסמן ---
const matchPaint = (st, E) => { const cv = st.overlay || (SET && SET.match); if (cv) cv.redraw((g, W, H) => drawMatch(g, E, W, H, st.m)); };
function matchStart(M, s, st, E, k = 0) {
  st.phase = 'mini_match';
  st.m = { k, sel: 1, shake: 0, held: {}, h: newHelp() };
  if (st.inside) {
    // בחדר: סוגרים את דף היומן ופורסים את אותה מפה על המסך
    const R = insideRoom(E);
    try { if (R && R._sheet) R._sheet.close(true); } catch { /* */ }
    roomLock(E, true);
    cine(true); st.cined = true;
    const cv = paintCanvas(1024, 724, null);
    if (cv) {
      cv.canvas.style.cssText = 'position:fixed;left:50%;top:52.5%;transform:translate(-50%,-50%);height:min(76vh,60vw);width:auto;z-index:30;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.55);cursor:pointer';
      cv.canvas.className = 'tc-m11-map';
      document.body.appendChild(cv.canvas);
      st.overlay = cv;
      // בחירה ישירה: לחיצה על מקום במפה, או המספר שלו. הבחירה עצמה בצעד המשחק (tickMatch)
      const q = st.m.queue = [];
      const near = (e) => { const r = cv.canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 1024, y = (e.clientY - r.top) / r.height * 724; let b = -1, bd = 95; (st.m.hit || []).forEach((h, i) => { const d = Math.hypot(h.x - x, h.y + 24 - y); if (d < bd) { bd = d; b = i; } }); return b; };
      const onKey = (e) => { const k = /^(?:Digit|Numpad)([1-6])$/.exec(e.code); if (k && !e.repeat) q.push(+k[1] - 1); };
      cv.canvas.addEventListener('pointerdown', (e) => { const i = near(e); if (i >= 0) q.push(i); });
      window.addEventListener('keydown', onKey);
      st.offKeys = () => window.removeEventListener('keydown', onKey);
      try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* */ }
    }
  } else {
    lock(st, E);
    const top = SET.gy + DESK.top;
    hideYosef(E, true);
    SET.mapPage.visible = true;
    st.cam.go(st.cam.on() ? null : overShot(top), overShot(top + 0.075, 0.98), 1.2);
  }
  matchPaint(st, E);
  M.dirty = true;
}
function matchPick(M, s, st, E) {
  const m = st.m, p = PLACES[m.sel];
  if (m.k >= 3) return false;
  if (E.lockMark) E.lockMark(); // חידה ארוכה: השומר של השחקן לא ישחרר באמצע
  if (p.id !== ANSWER[m.k]) {
    // על המפה עצמה: באמצע הסצנה הודעות רגילות מוסתרות, ומי שטעה לא קיבל שום תשובה
    m.msg = p.wrong || 'קרוב, אבל לא זה. תקרא שוב את המשפט.'; m.msgT = 3.4; matchPaint(st, E);
    if (m.h) m.h.miss++;
    m.shake = 0.5; sfx(E, 'click', 0.9);
    matchPaint(st, E);
    return true;
  }
  m.k++; m.msg = null; m.msgT = 0; sfx(E, 'click', 0.6);
  act(M, s, E, 'mark', 'map');
  if (m.k >= 3) m.done = 0;
  m.h = newHelp();
  matchPaint(st, E);
  M.dirty = true;
  return true;
}
function tickMatch(M, s, st, E, dt) {
  const m = st.m;
  if (st.cam && !st.inside) st.cam.tick(dt);
  if (m.wrong && (m.wrongT -= dt) <= 0) { m.wrong = ''; matchPaint(st, E); }
  for (const [k, d] of [['left', 1], ['right', -1]]) {
    const on = keyDown(E, k);
    if (on && !m.held[k] && m.k < 3) { m.sel = (m.sel + d + PLACES.length) % PLACES.length; matchPaint(st, E); sfx(E, 'click', 0.25); }
    m.held[k] = on;
  }
  if (m.msgT > 0 && (m.msgT -= dt) <= 0) { m.msg = null; matchPaint(st, E); }
  while (m.queue && m.queue.length) { const i = m.queue.shift(); if (m.k < 3) { m.sel = i; matchPaint(st, E); matchPick(M, s, st, E); } }
  if (m.k < 3) {
    const h = tickHelp(m.h, dt);
    if (h === 'pick') { m.sel = PLACES.findIndex((p) => p.id === ANSWER[m.k]); matchPick(M, s, st, E); }
    else if (h) matchPaint(st, E);
  }
  if (m.shake > 0 && SET && !st.inside) { m.shake = Math.max(0, m.shake - dt); SET.mapPage.position.x = LOG.x + Math.sin(m.shake * 55) * 0.025 * m.shake; }
  if (m.k >= 3) {
    m.done += dt;
    if (m.done > 1.2 && !m.said) {
      m.said = true;
      if (st.inside) { closeOverlay(st, E); st.matched = true; st.phase = ROOM(); st.pending++; L(s, M, E, ['m11.07', 'm11.08'], () => { st.pending--; }); M.dirty = true; return; }
      SET.mapPage.visible = false;
      answerSeq(M, s, st, E);
    }
  }
}
function answerSeq(M, s, st, E) {
  const gy = SET.gy, sp = deskStand(LOG.x - 0.1);
  st.seq = createSeq(E, M, [{
    name: 'answer', min: 1.5, lines: linesOf(s, 'm11.07', 'm11.08'),
    start: () => { hideYosef(E, false); pose(E, 'look'); st.posed = true; const N = REAL.npcOf(E); if (N) { N.lookAt(ARCH, sp.x, gy + 1.6, sp.z); N.gesture(ARCH, 'thanks', 2); } },
    cam: (cam) => cam.go({ x: LOG.x - 1.9, y: gy + 1.75, z: LOG.z + 1.9, lx: LOG.x + 0.3, ly: gy + 1.2, lz: LOG.z + 0.3, fov: 46 }, { x: LOG.x - 1.4, y: gy + 1.7, z: LOG.z + 2.1, lx: LOG.x + 0.3, ly: gy + 1.2, lz: LOG.z + 0.2, fov: 44 }, 4),
    end: () => { pose(E, null, { prop: null }); st.posed = false; },
  }], { cam: st.cam });
  st.phase = 'read2';
}
// --- ספר המבקרים: החתימה ---
function visitSeq(M, s, st, E) {
  const P = player(E), gy = SET.gy, sp = deskStand(VISIT.x + 0.05), top = gy + DESK.top;
  lock(st, E);
  P.teleport(sp.x, sp.z, 0);
  st.cam = st.cam || createCam(E);
  st.seq = createSeq(E, M, [
    {
      name: 'dark', min: 1.15,
      start: () => { E.api('ui').fade(true, 150); st.faded = true; hideYosef(E, true); },
      cam: (cam) => cam.hold({ x: VISIT.x, y: top + 0.56, z: VISIT.z + 0.2, lx: VISIT.x, ly: top, lz: VISIT.z, fov: 46 }),
      end: () => { E.api('ui').fade(false, 250); st.faded = false; },
    },
    {
      name: 'sign', min: 4.5, lines: linesOf(s, 'm11.09'),
      start: () => hideYosef(E, true),
      cam: (cam) => cam.go({ x: VISIT.x, y: top + 0.56, z: VISIT.z + 0.2, lx: VISIT.x, ly: top, lz: VISIT.z, fov: 46 }, { x: VISIT.x, y: top + 0.44, z: VISIT.z + 0.14, lx: VISIT.x, ly: top, lz: VISIT.z + 0.03, fov: 46 }, 3.5),
      end: () => hideYosef(E, false),
    },
    {
      name: 'gideon', min: 1.5, lines: linesOf(s, 'm11.10', 'm11.11'),
      start: () => { pose(E, 'inspect'); st.posed = true; const N = REAL.npcOf(E); if (N) N.gesture(ARCH, 'watch', 2.2); },
      cam: (cam) => cam.go({ x: VISIT.x - 1.7, y: gy + 1.7, z: VISIT.z + 1.9, lx: VISIT.x, ly: gy + 1.15, lz: VISIT.z + 0.5, fov: 46 }, { x: VISIT.x - 1.3, y: gy + 1.65, z: VISIT.z + 2.1, lx: VISIT.x, ly: gy + 1.15, lz: VISIT.z + 0.4, fov: 44 }, 5),
      end: () => { pose(E, null, { prop: null }); st.posed = false; },
    },
    {
      name: 'torn', min: 3.5, lines: linesOf(s, 'm11.12'),
      start: () => { hideYosef(E, true); spreadTo('torn', 3); },
      cam: (cam) => cam.go(overShot(top), { x: LOG.x + 0.05, y: top + 0.62, z: LOG.z + 0.3, lx: LOG.x + 0.07, ly: top, lz: LOG.z + 0.05, fov: 50 }, 5),
      end: () => hideYosef(E, false),
    },
  ], { cam: st.cam, keepCam: true });
  st.phase = 'visitors';
  act(M, s, E, 'inspect', 'visitors_book');
  M.dirty = true;
}
function endScene(M, s, st, E) {
  st.phase = 'end'; st.t = 0;
  unlock(st, E);
  const gy = SET.gy;
  walkArch(E, [{ x: 1875.8, z: 1848.1 }, { x: 1877.0, z: 1848.25 }], headingOf(-0.3, -1));
  st.cam.go({ x: 1871.5, y: gy + 2.6, z: 1853.2, lx: 1873.5, ly: gy + 1.2, lz: 1847, fov: 55 }, { x: 1870.5, y: gy + 3.0, z: 1854.2, lx: 1873, ly: gy + 1.2, lz: 1847, fov: 55 }, 3.4);
  L(s, M, E, ['m11.22']);
  M.dirty = true;
}

// ---------- מצב החדר ----------
const ROOM_LINES = { enter: ['m11.18'], ships_empty: ['m11.19'], maps_card: ['m11.20'], logbook_found: ['m11.04', 'm11.05'], logbook_read: ['m11.06'], visitors_book: ['m11.09', 'm11.10', 'm11.11', 'm11.12'] };
// כל פקודה לחדר עוברת כאן (צורת הקריאה תיקבע לפי ה-API של מכונה 62). בלי חדר — לא קורה כלום
const roomsKit = (E) => { try { const C = E.api('city'); return C && typeof C.rooms === 'function' ? C.rooms() || null : null; } catch { return null; } };
const insideRoom = (E) => { const K = roomsKit(E); try { return K && typeof K.building === 'function' && K.building() === 'archive' && K.R ? K.R() : null; } catch { return null; } };
function roomCmd(E, id, data) { const R = insideRoom(E); try { if (R && R.command) R.command(id, data); } catch { /* */ } }
// החדר זוכר את מצב החיפוש בעצמו, וכל אירוע נשלח פעם אחת. בכניסה הראשונה של השלב מתחילים מחדש ומשלימים את מה שכבר
// קרה (טעינה); בכניסה חוזרת באותו שלב — לא נוגעים, כדי לא לאבד את מה שנמצא
function roomEnter(st, R) {
  try {
    if (st.begun && R.arch && R.arch.find && R.arch.find.active) return;
    st.begun = true;
    R.command('m11_begin');
    R.command('row_lights_auto', true);
    const g = st.got, f = R.arch && R.arch.find;
    if (!f) return;
    if (g.ships_empty) f.ships = true;
    if (g.maps_card) f.maps = true;
    if (g.told) f.told = true;
    if (g.logbook_read) Object.assign(f, { found: true, carrying: false, placed: true, read: true, page: 4, visitors: !!g.visitors_book });
    else if (g.logbook_found) Object.assign(f, { found: true, carrying: true });
  } catch (e) { console.warn('m11: החדר לא קיבל את הפקודה', e && e.message); }
}
// יציאה מהשלב: בתוך החדר — m11_end; מבחוץ — מכבים את החיפוש בזיכרון של החדר
function roomLeave(st, E) {
  if (st.offEnter) { try { st.offEnter(); } catch { /* */ } st.offEnter = null; }
  const R = insideRoom(E);
  if (R) {
    // דף פתוח (ספר המבקרים, כרטיס) לא נשאר על המסך אחרי השלב
    try { if (R._sheet) R._sheet.close(true); } catch { /* */ }
    roomCmd(E, 'logbook_line', null); roomCmd(E, 'm11_end'); return;
  }
  try { const K = roomsKit(E), mem = K && K.mem && K.mem('archive'); if (mem && mem.state && mem.state.find) mem.state.find.active = false; } catch { /* */ }
}
// על סף הדלת, החדר לא פתוח ולא נפתח כרגע, ואין כוכבים (אז הדלת סגורה בכוונה)
// כבר היה בפנים ועכשיו בחוץ (יצא באמצע, הפסיק והתחיל שוב, או נטען ליד הדלת): מחזירים את הסמן לדלת. קודם נשאר בחוץ "מצא במדפים" בלי סמן
function strayed(E) { const K = roomsKit(E); return !!K && (!K.state || K.state() === 'out') && !insideRoom(E); }
function doorStuck(E) {
  const d = roomDoor(E), K = roomsKit(E);
  if (!d || !K || (K.state && K.state() !== 'out')) return false;
  if (D(E.pos(), { x: d.wx ?? d.x, z: d.wz ?? d.z }) > 1.6) return false;
  try { return !(E.api('police').wanted() > 0); } catch { return true; }
}
// דף פתוח בחדר (כרטיס, יומן, ספר מבקרים): מצב סצנה, כדי שכרטיס המשימה וההנחיות לא יציצו מאחוריו
function readingHud(st, on) { if (!!st.reading !== !!on) { st.reading = !!on; cine(!!on); } }
const roomLock = (E, on) => { const R = insideRoom(E); if (R) R.locked = on; };
function roomSay(M, s, st, E, id) {
  if (st.got[id]) return;
  st.got[id] = true;
  st.pending++;
  if (id === 'logbook_read') {
    const l06 = linesOf(s, 'm11.06')[0];
    st.hiT = 0; st.hiI = -1; st.hiDur = readTime(l06 && l06.text) * 0.95;
    L(s, M, E, ['m11.06'], () => { st.hiT = -1; roomCmd(E, 'logbook_line', null); st.pending--; st.wantMatch = true; });
  } else L(s, M, E, ROOM_LINES[id], () => { st.pending--; if (id === 'visitors_book') { st.finished = true; L(s, M, E, ['m11.22']); } });
}
function roomEvent(M, s, st, E, id) {
  if (id === 'told') { st.got.told = true; M.dirty = true; return; } // הארכיונאי או הכורך אמרו איפה
  if (!ROOM_LINES[id]) return;
  if (id === 'visitors_book' && !st.matched) { st.visEarly = true; return; }
  // מי שהלך ישר למתכונים: בלי השורות של "ספינות" ו"מפות" גם אם האירועים יגיעו אחר כך
  if ((id === 'ships_empty' || id === 'maps_card') && (st.got.logbook_found || st.got.logbook_read)) return;
  if (id !== 'enter') st.got.enter = true;
  roomSay(M, s, st, E, id);
  M.dirty = true;
}
// בחיפוש ההוראה היא תמיד התחנה הבאה, לפי הכרטיס האחרון שנקרא. אחרי שמישהו אמר, או 40 שניות בלי התקדמות — שם המדף עצמו
const searchObj = (g, hinted) => (g.told || (g.maps_card && hinted) ? 'קח את היומן: חדר המדפים, מדף "מתכונים" (שורה 2)'
  : g.maps_card ? 'היומן נכרך עם ספר של טבח — חפש במדף שמתאים לטבח'
    : g.ships_empty ? 'היומן הועבר — בדוק בחדר המפות, בשולחן האור' : 'חפש את יומן "הנשר" במדף "ספינות" (שורה 4)');
const roomObj = (st) => (!st.got.enter ? 'היכנס לארכיון, בדלת הראשית' : !st.got.logbook_found && !st.got.logbook_read ? searchObj(st.got, st.hinted) : !st.got.logbook_read ? 'קרא את היומן בשולחן עם המנורה' : !st.matched ? 'הקשב למה שכתוב ביומן' : !st.got.visitors_book ? 'בדוק מי חתם בספר המבקרים' : 'יומן "הנשר"');

// (r8-clear) התחנה הבאה בתוך המבנה, לחץ של המנוע (guide.js · R.goal). "מתכונים" הוא הפתרון: מסומן רק אחרי שמישהו אמר, או אחרי הרמז
const NEXT_AT = [['shelf_ships', 'מדף "ספינות"'], ['map_table', 'שולחן האור'], ['shelf_recipes', 'מדף "מתכונים"'], ['read', 'שולחן הקריאה'], ['guest_book', 'ספר המבקרים']];
function nextStop(st) {
  const g = st.got;
  if (g.logbook_read) return st.matched && !g.visitors_book ? 4 : -1;
  if (g.logbook_found) return 3;
  if (g.told || (g.maps_card && st.hinted)) return 2;
  return g.maps_card ? -1 : g.ships_empty ? 1 : 0;
}
function markNext(st, E, R) {
  const i = nextStop(st), k = i < 0 ? null : NEXT_AT[i];
  if (R.goal && R.goal.id === (k && k[0])) return;
  const q = k && roomsKit(E).actions().find((a) => a.id === k[0]);
  R.goal = q ? { id: k[0], x: q.x, z: q.z, storey: q.storey, label: k[1] } : null;
}
// יעד ההליכה בחוץ
function outTarget(st, E) {
  if (!SET) return null;
  const p = E.pos();
  if (st.phase === 'carry') { const q = deskStand(LOG.x - 0.1); return D(p, q) <= 1.3 ? null : { ...q, radius: 1, label: 'שולחן הקריאה' }; }
  if (st.phase === 'visit') { const q = deskStand(VISIT.x); return D(p, q) <= 1.3 ? null : { ...q, radius: 1, label: 'ספר המבקרים' }; }
  if (st.phase !== 'mini_search' || nearCab(st, E)) return null;
  if (D(p, CENTER) > 9) return { ...CENTER, radius: 6, label: 'ארונות הארכיון' };
  // בלי סמן על הנכון: "ספינות" (ריבי אמרה), "מפות" (לפי הכרטיס), ומתכונים — רק אחרי הרמז
  const [sh, , mp] = SET.cabs;
  const c = st.hinted ? SET.cabs[4] : !sh.checked ? (st.checks ? null : sh) : !mp.checked ? mp : null;
  return c ? { ...standAt(c), radius: 1, label: c.label } : null;
}
function nearCab(st, E) {
  if (!SET) return null;
  const p = E.pos();
  if (p.vid) return null;
  let best = null, bd = 1.45;
  for (const c of SET.cabs) {
    if (c.shut > 0 || c.checked) continue;
    const d = D(p, { x: c.x, z: FRONT + 0.7 });
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
const endIntro = (M, st, E) => { st.introT = null; st.cam.end(); unlock(st, E); const N = REAL.npcOf(E); if (N) N.point(ARCH, false); M.dirty = true; };

export const HANDLERS = {
  archive_search: {
    events: () => ['rooms:action', 'rooms:enter'],
    // שמירה באמצע השלב: אילו ארונות נבדקו, היכן היומן, וכמה משפטים כבר הותאמו
    save(st) {
      const at = { carry: 'carry', read: 'carry', mini_match: 'match', read2: 'visit', visit: 'visit', visitors: 'visit', end: 'visit' }[st.phase] || 'search';
      return { at, comp: st.comp, checked: SET ? SET.cabs.filter((c) => c.checked && c.id !== 'recipes').map((c) => c.i) : [], checks: st.checks, hinted: !!st.hinted, k: st.m ? st.m.k : 0, got: Object.keys(st.got || {}) };
    },
    restore(M, s, st, E, data) {
      if (!data) return;
      st.comp = st.comp || !!data.comp;
      const got = data.got || [];
      if (st.inside || got.includes('enter')) {
        if (!st.inside) goInside(M, s, st, E);
        for (const id of got) st.got[id] = true;
        st.begun = false;
        const R = insideRoom(E);
        if (R) roomEnter(st, R); // שמורים בתוך החדר: מסנכרנים אותו
        st.matched = !!st.got.logbook_read && data.k >= 3;
        if (st.got.visitors_book) st.finished = true;
        else if (st.got.logbook_read) { if (data.k < 3) matchStart(M, s, st, E, data.k | 0); else st.m = { k: 3, sel: 0, held: {}, done: 0 }; }
        return;
      }
      if (!SET) return;
      st.checks = data.checks | 0; st.hinted = !!data.hinted;
      if (data.at === 'search' && !st.checks) return;
      st.intro = false;
      for (const i of data.checked || []) { const c = SET.cabs[i]; if (c) Object.assign(c, { checked: true, shut: 1, lit: false }); }
      if (data.at !== 'search') Object.assign(SET.cabs[4], { checked: true, found: true, pull: 1 });
      paintParts(SET);
      const onDesk = () => { const top = SET.gy + DESK.top; SET.stage.root.add(SET.book); SET.book.position.set(LOG.x, top, LOG.z); SET.book.visible = false; SET.open.visible = true; spreadTo('last', 3); };
      if (data.at === 'carry') { pose(E, 'carry', { prop: SET.book }); st.posed = true; st.phase = 'carry'; }
      else if (data.at === 'match' && data.k < 3) { onDesk(); st.cam = st.cam || createCam(E); matchStart(M, s, st, E, data.k | 0); }
      else if (data.at === 'match' || data.at === 'visit') { onDesk(); st.phase = 'visit'; }
    },
    enter(M, s, st, E) {
      Object.assign(st, { got: {}, pending: 0, closing: [], checks: 0, idle: 0, inside: false, wait: 0, hiT: -1 });
      st.comp = companionAway(E);
      if (insideAPI(E)) {
        // יש חדר: נכנסים בהליכה דרך הדלת, בלי כפתור; בחוץ אין ארונות
        dropSet(); st.inside = true; st.phase = ROOM(); st.req = null;
        const K = roomsKit(E);
        if (K.onEnter) st.offEnter = K.onEnter('archive', (R) => roomEnter(st, R));
        return;
      }
      goOutside(M, s, st, E);
      st.intro = true;
    },
    tick(M, s, st, E, dt) {
      if (st.inside) { const R = insideRoom(E); readingHud(st, !!(R && R._sheet)); }
      if (st.phase === 'mini_match') { tickMatch(M, s, st, E, dt); return null; }
      if (st.inside) {
        if (st.hiT >= 0) {
          st.hiT += dt;
          const i = Math.min(2, Math.floor(st.hiT / (st.hiDur / 3)));
          if (i !== st.hiI) { st.hiI = i; roomCmd(E, 'logbook_line', i); }
        }
        if (st.wantMatch) { st.wantMatch = false; matchStart(M, s, st, E); return null; }
        // בפנים החדר מסמן בעצמו; אנחנו רק את הרמז של ריבי
        if (st.got.enter && !st.got.logbook_found && !st.got.logbook_read && !st.hinted) { st.idle += dt; if (st.idle > 40) { st.hinted = true; M.dirty = true; L(s, M, E, ['m11.21']); } }
        // יש חדר — יש רק חדר. הארונות בחוץ מופיעים רק אם הוא באמת לא נפתח: עומדים על הסף 20 שנ' ואין כניסה
        if (!st.got.enter) { st.wait = doorStuck(E) ? st.wait + dt : 0; if (st.wait > 20) goOutside(M, s, st, E); }
        { const out = strayed(E); if (out !== st.out) { st.out = out; M.dirty = true; } }
        { const R = insideRoom(E); if (R) markNext(st, E, R); }
        if (st.visEarly && st.matched && st.pending <= 0) { st.visEarly = false; roomSay(M, s, st, E, 'visitors_book'); }
        return st.finished && st.pending <= 0 ? 'done' : null;
      }
      if (!SET) { cleanCine(st, E); buildSet(E); st.phase = 'mini_search'; }
      const gy = SET.gy, N = ensureArchivist(E);
      if (st.intro && D(E.pos(), CENTER) < 16 && !E.pos().vid) {
        // פתיחה: הארכיונאי מסתכל בשעון ומצביע על הארונות
        st.intro = false; st.introT = 0;
        walkArch(E, [{ x: 1874.2, z: 1848.5 }], headingOf(-1, -0.15));
        L(s, M, E, ['m11.18']);
        st.cam = createCam(E);
        st.cam.go({ x: 1877.8, y: gy + 2.3, z: 1851.6, lx: 1873, ly: gy + 1.2, lz: 1847.4, fov: 52 }, { x: 1874.6, y: gy + 2.7, z: 1854.4, lx: 1870.2, ly: gy + 1.2, lz: 1846.8, fov: 56 }, 4.6);
        lock(st, E);
      }
      if (st.introT != null) {
        st.introT += dt;
        st.cam.tick(dt);
        if (st.introT > 0.4 && !st.watched && N) { st.watched = true; N.gesture(ARCH, 'watch', 1.8); }
        if (st.introT > 2.4 && !st.pointed && N) { st.pointed = true; N.point(ARCH, true); }
        if (st.introT > 4.8) endIntro(M, st, E);
        return null;
      }
      tickClosing(st, E, dt);
      if (st.phase === 'mini_search') {
        st.idle += dt;
        if (st.idle > 40 && !st.hinted) { st.hinted = true; L(s, M, E, ['m11.21']); M.dirty = true; }
      } else if (st.phase === 'open') { st.cam.tick(dt); return tickOpen(M, s, st, E, dt); }
      else if (st.phase === 'read' || st.phase === 'read2' || st.phase === 'visitors') {
        if (st.seq.tick(dt)) {
          st.seq = null;
          if (st.phase === 'read') matchStart(M, s, st, E);
          else if (st.phase === 'read2') { unlock(st, E); st.phase = 'visit'; if (N) walkArch(E, [{ x: 1878.3, z: 1848.0 }], headingOf(-1, -0.3)); M.dirty = true; }
          else endScene(M, s, st, E);
        }
      } else if (st.phase === 'end') {
        st.t += dt;
        st.cam.tick(dt);
        // האור האחרון נכבה
        if (st.t > 1.6 && SET.deskLit) { SET.deskLit = false; for (const c of SET.cabs) c.lit = false; if (N) N.gesture(ARCH, 'watch', 1.5); sfx(E, 'click', 0.9); paintParts(SET); }
        if (st.t > 3.4) { st.cam.end(); return 'done'; }
      }
      return null;
    },
    event(M, s, st, E, type, e) {
      // שתי צורות: {place, id} (מכונה 63) ו-{building, room, action} (ערכת החדרים של 62)
      if (!e || (e.building || e.place) !== 'archive') return;
      const id = type === 'rooms:enter' ? 'enter' : ROOM_LINES[e.action] ? e.action : e.id;
      if (!ROOM_LINES[id] && id !== 'told') return;
      if (!st.inside) goInside(M, s, st, E);
      roomEvent(M, s, st, E, id);
    },
    wantsInteract(M, s, st, E) {
      if (st.phase === 'mini_match') return st.m.k < 3;
      if (st.inside || st.introT != null) return false;
      if (st.phase === 'mini_search') return !!nearCab(st, E);
      return (st.phase === 'carry' || st.phase === 'visit') && !outTarget(st, E) && !E.pos().vid;
    },
    interact(M, s, st, E) {
      if (!HANDLERS.archive_search.wantsInteract(M, s, st, E)) return false;
      if (st.phase === 'mini_match') return matchPick(M, s, st, E);
      st.intro = false;
      if (st.phase === 'mini_search') openCab(M, s, st, E, nearCab(st, E));
      else if (st.phase === 'carry') readSeq(M, s, st, E);
      else visitSeq(M, s, st, E);
      return true;
    },
    manual(M, s, st, E, name) {
      if (name !== 'solve' || !isTest()) return false;
      if (st.phase === 'mini_room') {
        const K = roomsKit(E), R = insideRoom(E);
        // שחקן הבדיקה רץ בלולאה אחת ולא יכול לחכות לטעינת חדר: בלי כניסה מראש — בודקים את הגיבוי שבחוץ
        if (!R) { st.tries = (st.tries || 0) + 1; if (st.tries > 5) goOutside(M, s, st, E); return true; }
        if (R._sheet) { R._sheet.close(true); return true; }
        const f = R.arch.find, id = !f.found ? (!f.ships ? 'shelf_ships' : !f.maps ? 'map_table' : 'shelf_recipes') : f.carrying ? 'read' : f.read && st.matched ? 'guest_book' : null;
        const q = id && K.actions().find((x) => x.id === id);
        if (q) { K.walkTo(q.x, q.z, 0, q.storey); K.run(id); }
        return true;
      }
      if (st.phase === 'mini_match') {
        if (st.m.k >= 3) return false;
        st.m.sel = PLACES.findIndex((p) => p.id === ANSWER[st.m.k]);
        return matchPick(M, s, st, E);
      }
      if (st.inside || st.phase !== 'mini_search' || !SET) return false;
      const i = ORDER.find((k) => !SET.cabs[k].checked);
      if (i == null) return false;
      st.intro = false;
      if (st.introT != null) endIntro(M, st, E);
      openCab(M, s, st, E, SET.cabs[i]);
      return true;
    },
    target(M, s, st, E) {
      if (st.inside) { const q = roomDoor(E) || ROOM_DOOR; return st.got.enter && !strayed(E) ? null : { x: q.x, z: q.z, radius: 2, label: 'ארכיון העירייה' }; }
      return st.introT != null ? null : outTarget(st, E);
    },
    // הרמז: בחוץ — להיכנס, ואיפה הדלת. רק בפנים מדברים על המדפים והכרטיס
    help(M, s, st, E) {
      if (!st.inside || st.phase === 'mini_match') return '';
      if (!insideRoom(E)) return 'הדלת הראשית מתחת לשלט "ארכיון העירייה". הולכים אליה ברגל ונכנסים, בלי מקש';
      const g = st.got;
      if (g.logbook_read) return st.matched ? 'ספר המבקרים פתוח על הדלפק באולם. עמוד מולו ולחץ F' : 'מיד נפתחת מפה: לכל משפט ביומן מתאים מקום אחד בעיר';
      if (g.logbook_found) return 'סחוב את היומן אל השולחן עם המנורה הירוקה, ולחץ F';
      if (g.told || (g.maps_card && st.hinted)) return 'היומן במדף "מתכונים", בחדר המדפים. עמוד מולו ולחץ F';
      if (g.maps_card) return 'לפי הכרטיס היומן נכרך עם ספר של טבח. לא יודע? שאל את הארכיונאי (F)';
      return g.ships_empty ? 'במקום היומן יש כרטיס: הוא עבר לחדר המפות. חפש את השולחן המואר ולחץ F' : 'המדפים בחדר המדפים. עמוד מול "ספינות" ולחץ F. אפשר גם לשאול את הארכיונאי';
    },
    objective(M, s, st, E) {
      if (st.phase === 'mini_match') return st.m.k < 3 ? 'איזה מקום מתאים למשפט? A/D — בחירה · F — זה המקום' : 'שלושה מקומות!';
      if (st.inside) return st.got.enter && !st.finished && strayed(E) ? walkIn(E, 'חזור לארכיון') : !st.got.enter ? walkIn(E, roomObj(st)) : roomObj(st);
      if (st.phase === 'mini_search') {
        const c = st.introT == null ? nearCab(st, E) : null;
        if (c) return `F — פתח את המגירה: ${c.label}`;
        return st.checks ? 'חפש את היומן בארון אחר' : 'מצא את יומן "הנשר" בארונות התיקים';
      }
      if (st.phase === 'carry') return outTarget(st, E) ? 'שים את היומן על שולחן הקריאה' : 'F — פתח את היומן';
      if (st.phase === 'visit') return outTarget(st, E) ? 'בדוק מי חתם בספר המבקרים' : 'F — עיין בספר המבקרים';
      return st.phase === 'open' ? 'בדוק מה יש במגירה' : 'יומן "הנשר"';
    },
    exit(M, s, st, E) {
      cleanCine(st, E);
      st.hiT = -1;
      dropSet();
      roomLeave(st, E);
      companionBack(E, st.comp);
    },
  },
};
