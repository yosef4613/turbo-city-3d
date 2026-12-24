// התפאורה הקבועה של פרק 3 (12, 14): מגדל השעון הקטן והמאפייה בעיר העתיקה, המזח הישן במרינה, ומכשיר המדידה בראש הגבעה.
// שלושה מקומות (createSpot): כל מקום — רשת אחת בחומר אחד ובאטלס אחד (קנבס, 1024), ועוד חלקים שזזים. בלי אורות ובלי מדרגות או במה:
// מה שנראה הליך — הוא הקרקע עצמה או המזח הקיים. החידות עצמן — ch3_clues.js, ch3_jump.js.
import * as THREE from 'three';
import { geo } from './geo_kit.js';
import { createSpot } from './world_spot.js';
import { groundY } from '../jobs/fx.js';

const TAU = Math.PI * 2;
const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif';
const dirX = (h) => Math.sin(h), dirZ = (h) => -Math.cos(h);

// ---------- המקומות ----------
// המגדל: במרכז המשולש שבין שלוש הסמטאות (רחבה מרוצפת פנויה, 27 מ' מהנקודה שבתסריט). החזית — אל הצומת, לא אל הצפון (זאת החידה)
export const TOWER = { x: 1473.2, z: 1728.8, h: 2.655, half: 1.7 };
export const RING = { x: TOWER.x + dirX(TOWER.h) * 3.5, z: TOWER.z + dirZ(TOWER.h) * 3.5, y: 0.86, r: 0.62 }; // טבעת האבן (y — מעל הקרקע)
export const VANE_Y = 13.6; // השבשבת, מעל הקרקע של המגדל
export const BAKERY = { x: 1495, z: 1741.4, h: Math.PI, w: 7, d: 4.4 }; // צמודה לקיר הדרומי של בניין 2878; החזית לדרום
// המזח הישן: הקצה הצפוני של pier_3, עמודי קשירה לאורכו. ironIndex — היחיד מברזל
export const PIER = { x0: 936, x1: 840, z0: 1182.5, z1: 1187.5, deck: 1.7, posts: [926, 917, 908, 899, 890], postZ: 1183.15, ironIndex: 3 };
export const SURVEY = { x: 3391, z: 588.5 }; // עמוד המדידה: שול הדרך בראש הגבעה, מול המפרץ
export const LIGHTHOUSE = { x: 207.5, z: 2050 };

// ---------- האטלס ----------
const ATLAS = {
  size: 1024,
  cells: {
    rose: [0, 0, 512, 512], dial: [512, 0, 256, 256], stone: [768, 0, 256, 256],
    sign: [512, 256, 512, 128], awning: [512, 384, 256, 128], roof: [768, 384, 256, 128],
    N: [0, 512, 128, 128], E: [128, 512, 128, 128], S: [256, 512, 128, 128], W: [384, 512, 128, 128],
    brick: [512, 512, 128, 128], fire: [640, 512, 128, 128], wood: [768, 512, 128, 128], win: [896, 512, 128, 128],
    crust: [0, 640, 128, 128], rust: [128, 640, 128, 128], rope: [256, 640, 128, 128], white: [392, 648, 112, 112],
    pave: [512, 640, 256, 256], pierSign: [768, 640, 256, 128], plaque: [768, 768, 256, 96],
    fence: [0, 768, 128, 128], dirt: [128, 768, 128, 128], blocked: [256, 768, 256, 128], stripe: [0, 896, 256, 64],
  },
};
let MAT = null, SMOKE = null;
function text(q, s, x, y, size, color, weight = 800) { q.save(); q.direction = 'rtl'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = color; q.font = `${weight} ${size}px ${FONT}`; q.fillText(s, x, y); q.restore(); }
// "רעש" קבוע (לא Math.random)
function noise(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// שושנת הרוח של המגדל: אבן, "צ" בראש, וחץ אחד מודגש לצפון־מערב
function drawRoseStone(q, W, H) {
  const c = W / 2, r = W * 0.36, R = noise(5);
  q.fillStyle = '#cfc2a2'; q.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) { q.fillStyle = `rgba(${R() > 0.5 ? '255,248,225' : '95,78,52'},${0.05 + R() * 0.12})`; const s = 1 + R() * 5; q.fillRect(R() * W, R() * H, s, s); }
  // חריטה: קו כהה ולידו קו בהיר (עומק)
  const carve = (path, lw) => { q.lineWidth = lw; q.strokeStyle = 'rgba(255,250,232,0.8)'; q.save(); q.translate(2.5, 2.5); path(); q.stroke(); q.restore(); q.strokeStyle = '#5e4d33'; path(); q.stroke(); };
  carve(() => { q.beginPath(); q.arc(c, c, W * 0.475, 0, TAU); }, 6);
  carve(() => { q.beginPath(); q.arc(c, c, r * 0.98, 0, TAU); }, 4);
  for (let i = 0; i < 72; i++) { const a = (i * TAU) / 72, l = i % 9 ? 0.965 : 0.93; q.lineWidth = i % 9 ? 2 : 5; q.strokeStyle = '#5e4d33'; q.beginPath(); q.moveTo(c + Math.cos(a) * r * 0.98, c + Math.sin(a) * r * 0.98); q.lineTo(c + Math.cos(a) * r * l, c + Math.sin(a) * r * l); q.stroke(); }
  const ray = (a, L, wd, dark) => {
    const x = Math.cos(a), y = Math.sin(a);
    for (const s of [1, -1]) {
      q.fillStyle = s > 0 ? (dark ? '#3a2d1a' : '#8a7550') : dark ? '#64502f' : '#b8a57e';
      q.beginPath(); q.moveTo(c, c); q.lineTo(c + Math.cos(a + s * 0.5) * wd, c + Math.sin(a + s * 0.5) * wd); q.lineTo(c + x * L, c + y * L); q.closePath(); q.fill();
    }
  };
  for (let i = 0; i < 4; i++) ray((i * TAU) / 4 + TAU / 8, r * 0.58, r * 0.2);
  for (let i = 0; i < 4; i++) ray((i * TAU) / 4, r * 0.88, r * 0.24);
  // החץ: צפון־מערב (שמאל למעלה), ארוך וכהה עם ראש
  const a = -Math.PI * 0.75;
  ray(a, r * 0.8, r * 0.3, true);
  q.fillStyle = '#2f2413'; q.beginPath(); q.moveTo(c + Math.cos(a) * r * 1.0, c + Math.sin(a) * r * 1.0);
  for (const s of [0.16, -0.16]) q.lineTo(c + Math.cos(a + s) * r * 0.76, c + Math.sin(a + s) * r * 0.76);
  q.closePath(); q.fill();
  for (const [t, an] of [['צ', -90], ['מז', 0], ['ד', 90], ['מע', 180]]) {
    const x = c + Math.cos((an * Math.PI) / 180) * W * 0.418, y = c + Math.sin((an * Math.PI) / 180) * W * 0.418;
    q.save(); q.translate(x, y); q.rotate(((an + 90) * Math.PI) / 180);
    text(q, t, 2, 2, t === 'צ' ? 62 : 38, 'rgba(255,250,232,0.85)', 900); text(q, t, 0, 0, t === 'צ' ? 62 : 38, t === 'צ' ? '#7c1f14' : '#5e4d33', 900);
    q.restore();
  }
}
function drawDial(q, W, H, glow) {
  const c = W / 2;
  if (glow) { q.fillStyle = '#000'; q.fillRect(0, 0, W, H); q.fillStyle = '#c9a558'; q.beginPath(); q.arc(c, c, W * 0.44, 0, TAU); q.fill(); } else {
    q.fillStyle = '#b9a67f'; q.fillRect(0, 0, W, H);
    q.fillStyle = '#5a3f1c'; q.beginPath(); q.arc(c, c, W * 0.49, 0, TAU); q.fill();
    q.fillStyle = '#d7a93f'; q.beginPath(); q.arc(c, c, W * 0.47, 0, TAU); q.fill();
    q.fillStyle = '#f7efd9'; q.beginPath(); q.arc(c, c, W * 0.435, 0, TAU); q.fill();
  }
  const L = ['יב', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט', 'י', 'יא'];
  for (let i = 0; i < 60; i++) { const a = (i * TAU) / 60; q.strokeStyle = '#2b2013'; q.lineWidth = i % 5 ? 1.5 : 4; q.beginPath(); q.moveTo(c + Math.sin(a) * W * 0.425, c - Math.cos(a) * W * 0.425); q.lineTo(c + Math.sin(a) * W * 0.4, c - Math.cos(a) * W * 0.4); q.stroke(); }
  L.forEach((t, i) => { const a = (i * TAU) / 12; text(q, t, c + Math.sin(a) * W * 0.325, c - Math.cos(a) * W * 0.325, W * 0.115, '#2b2013', 900); });
}
function drawAtlas(q) {
  const cell = (n, fn) => { const [x, y, w, h] = ATLAS.cells[n]; q.save(); q.beginPath(); q.rect(x, y, w, h); q.clip(); q.translate(x, y); fn(w, h); q.restore(); };
  q.fillStyle = '#ffffff'; q.fillRect(0, 0, 1024, 1024);
  cell('rose', (w, h) => drawRoseStone(q, w, h));
  cell('dial', (w, h) => drawDial(q, w, h));
  // אבן ירושלמית: נדבכים, אבנים ברוחב משתנה, מישקים כהים
  cell('stone', (w, h) => {
    const R = noise(11); q.fillStyle = '#8f7f60'; q.fillRect(0, 0, w, h);
    for (let j = 0; j < 7; j++) {
      const y = (j * h) / 7; let x = -R() * 40;
      while (x < w) {
        const l = 44 + R() * 44, t = 218 + R() * 34; q.fillStyle = `rgb(${t | 0},${(t * 0.955) | 0},${(t * 0.85) | 0})`; q.fillRect(x + 1.5, y + 1.5, l - 3, h / 7 - 3);
        q.fillStyle = 'rgba(255,255,255,0.28)'; q.fillRect(x + 1.5, y + 1.5, l - 3, 3); q.fillStyle = 'rgba(80,62,36,0.25)'; q.fillRect(x + 1.5, y + h / 7 - 5, l - 3, 3.5);
        for (let k = 0; k < 7; k++) { q.fillStyle = `rgba(110,90,60,${0.08 + R() * 0.12})`; q.fillRect(x + 3 + R() * (l - 8), y + 4 + R() * (h / 7 - 10), 2 + R() * 5, 1.5 + R() * 2); }
        x += l;
      }
    }
  });
  cell('sign', (w, h) => {
    q.fillStyle = '#6b3b1c'; q.fillRect(0, 0, w, h); q.fillStyle = '#f6e7c4'; q.fillRect(9, 9, w - 18, h - 18); q.strokeStyle = '#a8672f'; q.lineWidth = 4; q.strokeRect(17, 17, w - 34, h - 34);
    text(q, 'מאפייה', w / 2, h / 2 + 4, 82, '#7a2c14', 900);
    for (const s of [-1, 1]) { q.strokeStyle = '#c98a2b'; q.lineWidth = 5; const x0 = w / 2 + s * 195; q.beginPath(); q.moveTo(x0, 100); q.lineTo(x0, 30); q.stroke(); q.fillStyle = '#d9a03c'; for (let k = 0; k < 5; k++) for (const u of [-1, 1]) { q.beginPath(); q.ellipse(x0 + u * 10, 36 + k * 12, 10, 5, u * 0.7, 0, TAU); q.fill(); } }
  });
  cell('awning', (w, h) => { for (let i = 0; i < 8; i++) { q.fillStyle = i % 2 ? '#f5ead2' : '#b23a24'; q.fillRect((i * w) / 8, 0, w / 8 + 1, h); } const g = q.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(60,20,0,0.25)'); q.fillStyle = g; q.fillRect(0, 0, w, h); });
  cell('roof', (w, h) => { const R = noise(23); q.fillStyle = '#7a2d1c'; q.fillRect(0, 0, w, h); for (let j = 0; j < 6; j++) for (let i = -1; i < 13; i++) { const t = 0.85 + R() * 0.3; q.fillStyle = `rgb(${(196 * t) | 0},${(84 * t) | 0},${(54 * t) | 0})`; q.beginPath(); q.ellipse((i + (j % 2) * 0.5 + 0.5) * (w / 12), j * (h / 6) + 4, w / 26, h / 5.2, 0, 0, Math.PI); q.fill(); } });
  for (const [n, t] of [['N', 'צ'], ['E', 'מז'], ['S', 'ד'], ['W', 'מע']]) cell(n, (w, h) => { const north = n === 'N'; q.fillStyle = north ? '#f0b52e' : '#2a2d31'; q.fillRect(0, 0, w, h); q.strokeStyle = north ? '#7c1f14' : '#8d9399'; q.lineWidth = 8; q.strokeRect(4, 4, w - 8, h - 8); text(q, t, w / 2, h / 2 + 5, north ? 104 : 70, north ? '#7c1f14' : '#d8dde2', 900); });
  cell('brick', (w, h) => { const R = noise(31); q.fillStyle = '#4a2a1c'; q.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { const t = 0.8 + R() * 0.35; q.fillStyle = `rgb(${(172 * t) | 0},${(88 * t) | 0},${(58 * t) | 0})`; q.fillRect((i + (j % 2) * 0.5) * (w / 4) + 1.5, (j * h) / 8 + 1.5, w / 4 - 3, h / 8 - 3); } });
  const fire = (w, h) => { q.fillStyle = '#1a0a04'; q.fillRect(0, 0, w, h); const g = q.createRadialGradient(w / 2, h, 4, w / 2, h * 0.9, w * 0.62); g.addColorStop(0, '#fff3b0'); g.addColorStop(0.3, '#ffb02e'); g.addColorStop(0.65, '#e2500f'); g.addColorStop(1, 'rgba(60,10,0,0)'); q.fillStyle = g; q.fillRect(0, 0, w, h); q.fillStyle = 'rgba(255,240,170,0.75)'; for (const [x, k] of [[0.3, 0.5], [0.5, 0.75], [0.68, 0.45]]) { q.beginPath(); q.moveTo((x - 0.09) * w, h); q.quadraticCurveTo((x - 0.06) * w, h * (1 - k * 0.5), x * w, h * (1 - k)); q.quadraticCurveTo((x + 0.07) * w, h * (1 - k * 0.45), (x + 0.09) * w, h); q.fill(); } };
  cell('fire', fire);
  cell('wood', (w, h) => { const R = noise(41); for (let i = 0; i < 4; i++) { const t = 0.82 + R() * 0.3; q.fillStyle = `rgb(${(168 * t) | 0},${(124 * t) | 0},${(80 * t) | 0})`; q.fillRect((i * w) / 4, 0, w / 4, h); for (let k = 0; k < 14; k++) { q.fillStyle = `rgba(70,42,18,${0.1 + R() * 0.2})`; q.fillRect((i * w) / 4 + R() * (w / 4), R() * h, 1.5, 10 + R() * 50); } q.fillStyle = 'rgba(40,22,8,0.75)'; q.fillRect((i * w) / 4, 0, 2.5, h); } });
  // חלון קשת צר
  cell('win', (w, h) => { q.fillStyle = '#b7a67f'; q.fillRect(0, 0, w, h); q.fillStyle = '#e9ddbf'; q.beginPath(); q.moveTo(20, h); q.lineTo(20, 58); q.arc(w / 2, 58, w / 2 - 20, Math.PI, 0); q.lineTo(w - 20, h); q.fill(); q.fillStyle = '#20303c'; q.beginPath(); q.moveTo(34, h - 8); q.lineTo(34, 60); q.arc(w / 2, 60, w / 2 - 34, Math.PI, 0); q.lineTo(w - 34, h - 8); q.fill(); q.strokeStyle = '#3c5a63'; q.lineWidth = 4; q.beginPath(); q.moveTo(w / 2, 30); q.lineTo(w / 2, h - 8); q.moveTo(34, 78); q.lineTo(w - 34, 78); q.stroke(); });
  cell('crust', (w, h) => { const R = noise(53); q.fillStyle = '#d99a4a'; q.fillRect(0, 0, w, h); for (let i = 0; i < 120; i++) { q.fillStyle = `rgba(${R() > 0.4 ? '122,62,18' : '255,222,150'},${0.1 + R() * 0.25})`; q.beginPath(); q.arc(R() * w, R() * h, 2 + R() * 7, 0, TAU); q.fill(); } q.strokeStyle = 'rgba(255,235,190,0.8)'; q.lineWidth = 6; for (let i = 0; i < 4; i++) { q.beginPath(); q.moveTo(i * 34, 96); q.lineTo(i * 34 + 20, 40); q.stroke(); } });
  cell('rust', (w, h) => { const R = noise(61); q.fillStyle = '#6d4630'; q.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const k = R(); q.fillStyle = k > 0.66 ? `rgba(190,98,42,${0.15 + R() * 0.35})` : k > 0.33 ? `rgba(62,40,32,${0.15 + R() * 0.35})` : `rgba(120,128,132,${R() * 0.25})`; q.beginPath(); q.arc(R() * w, R() * h, 2 + R() * 9, 0, TAU); q.fill(); } });
  cell('rope', (w, h) => { q.fillStyle = '#c4ad78'; q.fillRect(0, 0, w, h); q.strokeStyle = '#7c6638'; q.lineWidth = 6; for (let i = -8; i < 16; i++) { q.beginPath(); q.moveTo(i * 16, 0); q.lineTo(i * 16 + 40, h); q.stroke(); } });
  // ריצוף רדיאלי: רבע עיגול ממרכז (פינה שמאל למטה)
  cell('pave', (w, h) => { const R = noise(71); q.fillStyle = '#7d705a'; q.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const t = 0.82 + R() * 0.26, cc = (i + j) % 2 ? [196, 182, 152] : [174, 152, 120]; q.fillStyle = `rgb(${(cc[0] * t) | 0},${(cc[1] * t) | 0},${(cc[2] * t) | 0})`; q.fillRect((i * w) / 8 + 1.5, (j * h) / 8 + 1.5, w / 8 - 3, h / 8 - 3); } });
  cell('pierSign', (w, h) => { q.fillStyle = '#3f2a18'; q.fillRect(0, 0, w, h); q.fillStyle = '#d8cba4'; q.fillRect(6, 6, w - 12, h - 12); text(q, 'המזח הישן', w / 2, h / 2 + 2, 48, '#26415a', 900); q.fillStyle = 'rgba(80,50,20,0.25)'; for (let i = 1; i < 4; i++) q.fillRect(6, (i * h) / 4, w - 12, 2); });
  // אתר הבנייה בגבעות: רשת כתומה, עפר, שלט ופסי אזהרה
  cell('fence', (w, h) => { q.fillStyle = '#e8661a'; q.fillRect(0, 0, w, h); q.fillStyle = '#7a4a2c'; for (let j = 0; j < 7; j++) for (let i = 0; i < 9; i++) { q.beginPath(); q.ellipse(i * 15 + (j % 2) * 7.5, 10 + j * 18, 4.6, 5.6, 0, 0, TAU); q.fill(); } q.fillStyle = '#f98a35'; q.fillRect(0, 0, w, 5); q.fillRect(0, h - 5, w, 5); });
  cell('dirt', (w, h) => { const R = noise(83); q.fillStyle = '#8d6a45'; q.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { const t = R(); q.fillStyle = t > 0.6 ? `rgba(180,146,104,${0.2 + R() * 0.4})` : `rgba(74,50,28,${0.15 + R() * 0.4})`; const z = 1 + R() * 5; q.fillRect(R() * w, R() * h, z, z * 0.7); } });
  cell('blocked', (w, h) => { q.fillStyle = '#c4261d'; q.fillRect(0, 0, w, h); q.fillStyle = '#fff7e8'; q.fillRect(8, 8, w - 16, h - 16); text(q, 'דרך חסומה', w / 2, 50, 46, '#b3201a', 900); text(q, 'מפולת סלעים · עבודות בדרך', w / 2, 94, 19, '#33281c', 700); });
  cell('stripe', (w, h) => { q.fillStyle = '#fff4e0'; q.fillRect(0, 0, w, h); q.fillStyle = '#d6301f'; for (let i = -1; i < 7; i++) { q.beginPath(); q.moveTo(i * 44, h); q.lineTo(i * 44 + 22, h); q.lineTo(i * 44 + 52, 0); q.lineTo(i * 44 + 30, 0); q.fill(); } });
  cell('plaque', (w, h) => { q.fillStyle = '#5b431d'; q.fillRect(0, 0, w, h); q.strokeStyle = '#d7b25c'; q.lineWidth = 4; q.strokeRect(6, 6, w - 12, h - 12); text(q, 'מגדל השעון', w / 2, h / 2 + 2, 40, '#ecd08a', 800); });
}
function material() {
  if (MAT) return MAT;
  const mk = (S, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = c.height = S; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const map = mk(1024, drawAtlas);
  // מה שמאיר בלילה: לוחות השעון, האש, השלט, החלון (רבע רזולוציה)
  const em = mk(256, (q) => {
    q.fillStyle = '#000'; q.fillRect(0, 0, 256, 256); q.scale(0.25, 0.25);
    const at = (n, fn) => { const [x, y, w, h] = ATLAS.cells[n]; q.save(); q.translate(x, y); fn(w, h); q.restore(); };
    at('dial', (w, h) => drawDial(q, w, h, true));
    at('fire', (w, h) => { q.fillStyle = '#ff9a2a'; q.fillRect(0, h * 0.35, w, h * 0.65); });
    at('sign', (w, h) => { q.fillStyle = '#6a4a20'; q.fillRect(9, 9, w - 18, h - 18); });
    at('win', (w, h) => { q.fillStyle = '#c98a35'; q.fillRect(36, 36, w - 72, h - 46); });
  });
  MAT = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0, vertexColors: true, roughness: 0.92, metalness: 0 });
  MAT.name = 'ch3-places';
  return MAT;
}
// חומרים לחפצי הרגע, מאותן הגדרות של התפאורה — אותה תוכנית שיידר, בלי קומפילציה באמצע משחק. לגאומטריה צריך צבעי קודקוד (whiten)
export const litLike = (tex) => { const m = material().clone(); m.map = m.emissiveMap = tex; m.emissiveIntensity = 0; return m; };
export const glowLike = (tex) => { const m = smokeMat().clone(); m.map = tex; return m; };
export function whiten(g, n) { g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * n).fill(1), n)); return g; }
function smokeMat() {
  if (SMOKE) return SMOKE;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const q = c.getContext('2d'), g = q.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.5, 'rgba(255,255,255,0.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, 64, 64);
  SMOKE = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false });
  SMOKE.name = 'ch3-smoke';
  return SMOKE;
}

// ---------- מגדל השעון והמאפייה ----------
const HANDS = []; // {at: אינדקס הקודקוד הראשון, p, r: ימינה, len, w, hour}
function* buildTower(o, ctx) {
  const E = { api: ctx.api }, y = groundY(E, TOWER.x, TOWER.z), g = o.g, T = TOWER, st = { cell: 'stone', col: '#fff4dc', tile: 2.4 };
  o.y = y;
  // (מחולל: ה-yield מחלק את הבנייה בין פריימים; g.at נקבע מחדש אחרי כל אחד כשצריך)
  // הרחבה: עיגול מרוצף צמוד לקרקע (לא מדרגה)
  for (let i = 0; i < 28; i++) for (let j = 0; j < 4; j++) {
    if (!j && i % 7 === 6) yield;
    const r0 = 1.4 + j * 1.05, r1 = r0 + 1.05, a0 = (i * TAU) / 28, a1 = ((i + 1) * TAU) / 28;
    const P = (r, a) => { const x = T.x + Math.cos(a) * r, z = T.z + Math.sin(a) * r; return [x, groundY(E, x, z) + 0.13, z]; };
    const e = j === 3 ? '#a2937a' : j % 2 ? '#fff1d6' : '#e6d5b4', q = (i % 4) / 4;
    g.at(0, 0, 0).quad(P(r1, a1), P(r1, a0), P(r0, a0), P(r0, a1), { cell: 'pave', col: e, uv: [q, 0, q + 0.25, 0.25], n: [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]] });
  }
  g.at(T.x, y - 0.35, T.z, T.h);
  const a = T.half;
  g.box(0, 0, 0, 2 * a + 0.3, 1.1, 2 * a + 0.3, { ...st, col: '#d8c9a8', topCell: 'white', topCol: '#b9aa88' }); // בסיס בולט
  g.box(0, 1.1, 0, 2 * a, 5.6, 2 * a, { ...st, ao: 0.15, top: 0.35 });
  g.box(0, 6.7, 0, 2 * a + 0.36, 0.28, 2 * a + 0.36, { cell: 'white', col: '#cbb98f', skip: '' }); // כרכוב
  g.box(0, 6.98, 0, 2 * a + 0.06, 2.35, 2 * a + 0.06, { ...st, col: '#ffefcf', ao: 0.25, top: 0.3 });
  g.box(0, 9.33, 0, 2 * a + 0.5, 0.26, 2 * a + 0.5, { cell: 'white', col: '#cbb98f', skip: '' });
  yield;
  // הפעמון: ארבעה עמודים, קשתות ופעמון ברונזה
  const pr = a - 0.28;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * pr, 9.59, sz * pr, 0.5, 1.7, 0.5, { cell: 'white', col: '#d9c79c', ao: 0.2 });
  g.box(0, 9.59, 0, 2 * pr, 0.08, 2 * pr, { cell: 'white', col: '#7d6d4e' });
  g.box(0, 11.29, 0, 2 * a + 0.3, 0.3, 2 * a + 0.3, { cell: 'white', col: '#cbb98f', skip: '' });
  g.cyl(0, 10.1, 0, 0.5, 0.42, 0.14, 10, { col: '#8a6420', cap: false }).cyl(0, 10.24, 0, 0.42, 0.2, 0.62, 10, { col: '#c18f33' }).bar([0, 10.8, 0], [0, 11.3, 0], 0.05, { col: '#3a2f22' }).bar([-pr, 11.1, 0], [pr, 11.1, 0], 0.07, { col: '#5d4327' });
  for (let k = 0; k < 6; k++) { const q0 = k / 6, q1 = (k + 1) / 6, rr = (a + 0.34) * Math.SQRT2; g.cyl(0, 11.59 + 1.75 * q0, 0, rr * (1 - q0 * 0.97), rr * (1 - q1 * 0.97), 1.75 / 6, 4, { cell: 'roof', rot: Math.PI / 4, flat: true, cap: false, ao: 0.12, uv: [0, (k % 3) / 3, 1 - q0 * 0.7, (k % 3 + 1) / 3] }); }
  g.quad([-a - 0.34, 11.58, -a - 0.34], [a + 0.34, 11.58, -a - 0.34], [a + 0.34, 11.58, a + 0.34], [-a - 0.34, 11.58, a + 0.34], { col: '#6b5a3c' });
  yield;
  // ארבעה לוחות שעון, וחלונות צרים בחזיתות
  for (let k = 0; k < 4; k++) {
    const h = T.h + (k * Math.PI) / 2;
    g.at(T.x, y - 0.35, T.z, h);
    const f = -(a + 0.03) - 0.05;
    g.quad([1.02, 7.12, f], [-1.02, 7.12, f], [-1.02, 9.16, f], [1.02, 9.16, f], { cell: 'dial' });
    g.box(0, 7.05, f + 0.03, 2.2, 0.08, 0.14, { col: '#a98f5c' });
    if (k) g.quad([0.38, 3.4, -a - 0.02], [-0.38, 3.4, -a - 0.02], [-0.38, 4.7, -a - 0.02], [0.38, 4.7, -a - 0.02], { cell: 'win' });
    else g.quad([0.8, 2.35, -a - 0.03], [-0.8, 2.35, -a - 0.03], [-0.8, 2.95, -a - 0.03], [0.8, 2.95, -a - 0.03], { cell: 'plaque' });
    for (const hour of [true, false]) {
      HANDS.push({ at: g.count(), x: T.x + dirX(h) * (a + 0.12), y: y - 0.35 + 8.14, z: T.z + dirZ(h) * (a + 0.12), rx: -Math.cos(h), rz: -Math.sin(h), fx: dirX(h), fz: dirZ(h), len: hour ? 0.5 : 0.78, w: hour ? 0.075 : 0.05, hour });
      g.quad([0, 0, 0], [0.01, 0, 0], [0.01, 0.01, 0], [0, 0.01, 0], { col: '#1c140b', n: [[0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]] });
    }
    g.at(T.x, y - 0.35, T.z, h).cyl(0, 8.14 - 0.07, -a - 0.12, 0.07, 0.07, 0.14, 6, { col: '#1c140b' });
  }
  yield;
  // השבשבת: ציר ברזל, "צ" גדולה ומוזהבת לצפון האמיתי, ושלוש אותיות קטנות; מעליהן חץ הרוח
  g.at(T.x, y, T.z, 0);
  const V = VANE_Y, ir = { col: '#1d2024' };
  g.bar([0, 12.7, 0], [0, V + 1.0, 0], 0.045, ir).ball(0, V, 0, 0.13, 0.13, 0.13, { col: '#d7a93f', n: 6, m: 4 });
  for (const [n, dx, dz] of [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['W', -1, 0]]) {
    const L = n === 'N' ? 1.0 : 0.72, s = n === 'N' ? 0.36 : 0.2, cx = dx * (L + s), cz = dz * (L + s);
    g.bar([0, V, 0], [dx * L, V, dz * L], 0.032, ir);
    // לוחית שוכבת (קוראים אותה מלמעלה, ראש האות החוצה) ולוחית עומדת (קוראים אותה מהרחוב)
    const ux = -dz, uz = dx; // ימינה כשמסתכלים החוצה
    const p = (r, f2) => [cx + ux * r * s + dx * f2 * s, V + 0.02, cz + uz * r * s + dz * f2 * s];
    g.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), { cell: n });
    for (const sd of [1, -1]) { const q = (r, yy) => [cx + sd * r * s * 0.95, V + yy * s, cz + sd * 0.02]; if (dx === 0) g.quad(q(-1, 0.05), q(1, 0.05), q(1, 1.9), q(-1, 1.9), { cell: n }); }
    if (dx) for (const sd of [1, -1]) { const q = (r, yy) => [cx + sd * 0.02, V + yy * s, cz - sd * r * s * 0.95]; g.quad(q(-1, 0.05), q(1, 0.05), q(1, 1.9), q(-1, 1.9), { cell: n }); }
  }
  g.at(T.x, y, T.z, -0.9);
  g.bar([0, V + 0.86, 0.6], [0, V + 0.86, -0.55], 0.03, ir);
  for (const s of [1, -1]) { const q = (z, yy) => [s * 0.02, V + yy, z]; const F = (A, B, D, E2) => (s > 0 ? g.quad(A, B, D, E2, ir) : g.quad(B, A, E2, D, ir)); F(q(-0.5, 0.7), q(-0.85, 0.86), q(-0.85, 0.86), q(-0.5, 1.02)); F(q(0.72, 0.66), q(0.42, 0.8), q(0.42, 0.92), q(0.72, 1.06)); }
  yield;
  // הכן של טבעת האבן
  const ry = groundY(E, RING.x, RING.z);
  o.ringY = ry + RING.y;
  g.at(RING.x, ry - 0.1, RING.z, T.h);
  g.cyl(0, 0, 0, 0.52, 0.46, 0.2, 14, { col: '#a8977249'.slice(0, 7), ao: 0.4 }).cyl(0, 0.2, 0, 0.36, 0.33, 0.52, 14, { cell: 'stone', col: '#e9d9b4', rep: 1, ao: 0.35, cap: false }).cyl(0, 0.72, 0, 0.36, 0.6, 0.12, 14, { col: '#c4b48f', ao: 0.3 });
  const b = a + 0.15;
  o.solid({ minX: T.x - b * 1.2, maxX: T.x + b * 1.2, minZ: T.z - b * 1.2, maxZ: T.z + b * 1.2, y0: y - 1, y1: y + 13 });
  o.solid({ minX: RING.x - 0.55, maxX: RING.x + 0.55, minZ: RING.z - 0.55, maxZ: RING.z + 0.55, y0: ry - 1, y1: ry + 1 });
}
function* buildBakery(o, ctx) {
  const E = { api: ctx.api }, B = BAKERY, g = o.g, y = Math.min(groundY(E, B.x - 3, B.z + 2.2), groundY(E, B.x + 3, B.z + 2.2)) - 0.15, w = B.w / 2, d = B.d / 2, H = 3.2;
  o.bakeY = y + 0.15;
  const st = { cell: 'stone', col: '#ffe9c6', tile: 2.2 };
  g.at(B.x, y, B.z, B.h);
  // קירות צד ואחור (גם מבפנים), חזית: עמודים וקורה, דלפק לכל הרוחב — דוכן פתוח, לא דלת
  g.wall([w, 0, d], [0, 0, -2 * d], H, st).wall([-w, 0, -d], [0, 0, 2 * d], H, st);
  const inn = { cell: 'stone', col: '#c9ab80', tile: 2.2, ao: 0.45 };
  g.wall([w - 0.25, 0, -d], [0, 0, 2 * d], H, inn).wall([-w + 0.25, 0, d], [0, 0, -2 * d], H, inn).wall([-w, 0, d - 0.2], [2 * w, 0, 0], 0.01, inn);
  g.wall([w, 0, d - 0.25], [-2 * w, 0, 0], H, inn);
  g.quad([-w, 0.12, d], [w, 0.12, d], [w, 0.12, -d], [-w, 0.12, -d], { cell: 'pave', col: '#a08a68' });
  for (const s of [-1, 1]) g.box(s * (w - 0.3), 0, -d + 0.2, 0.6, H, 0.4, { ...st, tile: 0 });
  g.box(0, 2.55, -d + 0.2, 2 * w - 1.2, H - 2.55, 0.4, { ...st, skip: '' });
  g.box(0, 0, -d + 0.35, 2 * w - 1.2, 0.95, 0.5, { cell: 'wood', col: '#ffffff', tile: 1.1 }).box(0, 0.95, -d + 0.3, 2 * w - 1.1, 0.07, 0.75, { cell: 'white', col: '#d9c9a4', skip: '' });
  // התנור: כיפת לבנים, פתח קשת בוער
  g.box(1.55, 0.12, d - 1.0, 2.3, 0.85, 1.6, { cell: 'brick', col: '#ffffff', tile: 1.1 });
  g.ball(1.55, 0.97, d - 0.95, 1.12, 1.15, 0.85, { cell: 'brick', col: '#ffffff', n: 12, m: 6 });
  g.box(1.55, 0.9, d - 1.78, 1.2, 0.95, 0.16, { cell: 'brick', col: '#c9a08a' }).quad([1.98, 0.98, d - 1.875], [1.12, 0.98, d - 1.875], [1.12, 1.68, d - 1.875], [1.98, 1.68, d - 1.875], { cell: 'fire' });
  yield;
  // הגג, הארובה, הסוכך, השלט
  const ov = 0.35, rh = 1.15;
  g.quad([w + ov, H, -d - ov], [-w - ov, H, -d - ov], [-w - ov, H + rh, d], [w + ov, H + rh, d], { cell: 'roof', col: '#ffffff' });
  g.quad([-w - ov, H - 0.02, -d - ov], [w + ov, H - 0.02, -d - ov], [w + ov, H + rh - 0.02, d], [-w - ov, H + rh - 0.02, d], { col: '#5d4327' });
  for (const s of [1, -1]) { const A = [s * w, H, -d], C2 = [s * w, H, d], T2 = [s * w, H + rh * 0.93, d]; if (s > 0) g.quad(C2, A, A, T2, st); else g.quad(A, C2, T2, A, st); }
  g.box(1.75, H + 0.1, 0.9, 0.75, 2.1, 0.75, { cell: 'brick', col: '#ffffff', tile: 1 }).box(1.75, H + 2.2, 0.9, 0.95, 0.16, 0.95, { col: '#a08f6c', skip: '' });
  g.quad([w - 0.3, 2.35, -d - 1.35], [-w + 0.3, 2.35, -d - 1.35], [-w + 0.3, 2.95, -d + 0.02], [w - 0.3, 2.95, -d + 0.02], { cell: 'awning', uv: [0, 0, 1, 1] });
  g.quad([-w + 0.3, 2.33, -d - 1.35], [w - 0.3, 2.33, -d - 1.35], [w - 0.3, 2.93, -d + 0.02], [-w + 0.3, 2.93, -d + 0.02], { cell: 'awning', col: '#b39a7a' });
  g.quad([w - 0.3, 2.13, -d - 1.36], [-w + 0.3, 2.13, -d - 1.36], [-w + 0.3, 2.35, -d - 1.35], [w - 0.3, 2.35, -d - 1.35], { cell: 'awning', col: '#f0dcc0' });
  g.box(0, H + 0.16, -d - 0.42, 3.0, 0.75, 0.08, { cell: 'white', col: '#6b3b1c', skip: '' }).quad([1.46, H + 0.2, -d - 0.47], [-1.46, H + 0.2, -d - 0.47], [-1.46, H + 0.88, -d - 0.47], [1.46, H + 0.88, -d - 0.47], { cell: 'sign' });
  yield;
  // לחם: סלים על הדלפק ומדף אחורי
  const R = noise(91), br = (x, yy, z, big) => { const c = ['#ffffff', '#ffe2b8', '#f0c690'][(R() * 3) | 0]; if (big) g.ball(x, yy + 0.1, z, 0.2, 0.12, 0.13, { cell: 'crust', col: c, n: 8, m: 4, ry0: R() * 0.6 - 0.3 }); else g.ball(x, yy + 0.09, z, 0.12, 0.1, 0.12, { cell: 'crust', col: c, n: 7, m: 4 }); };
  for (const bx of [-2.2, -1.2, -0.2]) { g.box(bx, 1.02, -d + 0.3, 0.86, 0.12, 0.56, { cell: 'rope', col: '#e8cf9a', topCol: '#7a5f33' }); for (let i = 0; i < 5; i++) br(bx - 0.26 + (i % 3) * 0.26, 1.14 + (i > 2 ? 0.09 : 0), -d + 0.18 + (i > 2 ? 0.14 : 0) + 0.06, bx < -1.5 || bx > -0.5); }
  for (let s = 0; s < 3; s++) { const yy = 1.0 + s * 0.55; g.box(-1.6, yy, d - 0.5, 2.7, 0.06, 0.42, { cell: 'wood', col: '#d8b88a', skip: '' }); for (let i = 0; i < 6; i++) br(-2.7 + i * 0.44, yy + 0.06, d - 0.52, s !== 1); }
  o.smokeAt = [B.x - 1.75, y + H + 2.45, B.z - 0.9]; // (הארובה, אחרי סיבוב של 180°)
  o.solid({ minX: B.x - w, maxX: B.x + w, minZ: B.z - d, maxZ: B.z + d + 0.02, y0: y - 1, y1: y + 4.6 });
}
// המחוגים: כותבים מחדש את 8 המרובעים שלהם ברשת (פעם בדקת משחק)
function setHands(o, tod) {
  const A = o.mesh.geometry.attributes.position, p = A.array, m = (tod % 1) * 60, hAng = ((tod % 12) / 12) * TAU, mAng = (m / 60) * TAU;
  for (const h of HANDS) {
    const a = h.hour ? hAng : mAng, s = Math.sin(a), c = Math.cos(a), off = h.hour ? 0 : 0.025;
    // rx,rz — ימינה למי שמסתכל על הלוח. ציר המחוג (s·ימינה + c·למעלה), והרוחב מאונך לו
    const P = (l, w) => [h.x + h.fx * off + h.rx * (s * l + c * w), h.y + c * l - s * w, h.z + h.fz * off + h.rz * (s * l + c * w)];
    const q = [P(-0.16, -h.w), P(-0.16, h.w), P(h.len, h.w * 0.35), P(-0.16, -h.w), P(h.len, h.w * 0.35), P(h.len, -h.w * 0.35)];
    for (let i = 0; i < 6; i++) { const k = (h.at + i) * 3; p[k] = q[i][0]; p[k + 1] = q[i][1]; p[k + 2] = q[i][2]; }
  }
  A.clearUpdateRanges();
  for (const h of HANDS) A.addUpdateRange(h.at * 3, 18);
  A.needsUpdate = true;
}
const PUFFS = 9;
function smoke(o) {
  const b = new THREE.BufferGeometry(), idx = [], uv = [];
  for (let i = 0; i < PUFFS; i++) { const k = i * 4; idx.push(k, k + 1, k + 2, k, k + 2, k + 3); uv.push(0, 0, 1, 0, 1, 1, 0, 1); }
  b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PUFFS * 12), 3));
  b.setAttribute('color', new THREE.BufferAttribute(new Float32Array(PUFFS * 16), 4));
  b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  b.setIndex(idx);
  b.boundingSphere = new THREE.Sphere(new THREE.Vector3(o.smokeAt[0], o.smokeAt[1] + 3, o.smokeAt[2]), 7);
  o.smoke = new THREE.Mesh(b, smokeMat());
  o.smoke.renderOrder = 3; o.smoke.castShadow = false; o.smoke.userData.shadow = false;
  o.root.add(o.smoke);
}
function liveSmoke(o, t, cam) {
  const p = o.smoke.geometry.attributes.position.array, c = o.smoke.geometry.attributes.color.array, e = cam.matrixWorld.elements, S = o.smokeAt;
  for (let i = 0; i < PUFFS; i++) {
    const k = (t * 0.13 + i / PUFFS) % 1, r = 0.22 + k * 1.15, x = S[0] + k * k * 3.4 + Math.sin(i * 2.4 + t * 0.5) * 0.25 * k, y = S[1] + k * 5.6, z = S[2] - k * 1.1 + Math.cos(i * 1.7 + t * 0.4) * 0.25 * k;
    const al = 0.55 * Math.min(1, k * 7) * (1 - k) ** 1.3;
    for (let j = 0; j < 4; j++) {
      const sx = j === 0 || j === 3 ? -r : r, sy = j < 2 ? -r : r, n = i * 12 + j * 3, m = i * 16 + j * 4;
      p[n] = x + e[0] * sx + e[4] * sy; p[n + 1] = y + e[1] * sx + e[5] * sy; p[n + 2] = z + e[2] * sx + e[6] * sy;
      c[m] = o.smokeC; c[m + 1] = o.smokeC; c[m + 2] = o.smokeC; c[m + 3] = al;
    }
  }
  o.smoke.geometry.attributes.position.needsUpdate = true;
  o.smoke.geometry.attributes.color.needsUpdate = true;
}
function finish(o, name) {
  o.mesh = new THREE.Mesh(o.g.build(), material());
  o.mesh.name = 'ch3-' + name;
  o.mesh.castShadow = o.mesh.receiveShadow = true;
  o.mesh.matrixAutoUpdate = false;
  o.root.add(o.mesh);
  o.g = null;
}

// ---------- המזח הישן ----------
function buildPier(o) {
  const g = o.g, y = PIER.deck;
  PIER.posts.forEach((x, i) => {
    g.at(x, y, PIER.postZ, 0.2 * i);
    if (i === PIER.ironIndex) {
      g.cyl(0, 0, 0, 0.27, 0.25, 0.1, 10, { cell: 'rust', col: '#d9c7bb' }).cyl(0, 0.1, 0, 0.165, 0.15, 0.95, 10, { cell: 'rust', col: '#e8d6ca', cap: false }).cyl(0, 1.05, 0, 0.23, 0.21, 0.1, 10, { cell: 'rust', col: '#cdb7a8' }).ball(0, 1.15, 0, 0.17, 0.1, 0.17, { cell: 'rust', col: '#d9c7bb', n: 8, m: 4 });
      for (let k = 0; k < 6; k++) { const a = (k * TAU) / 6; g.cyl(Math.cos(a) * 0.21, 0.1, Math.sin(a) * 0.21, 0.025, 0.02, 0.03, 5, { col: '#3a2a22' }); }
      // כתם החלודה על הבטון — הרמז למי שמסתכל למטה
      g.at(x, y, PIER.postZ, 0).quad([-0.5, 0.012, 0.75], [0.45, 0.012, 0.7], [0.5, 0.012, -0.4], [-0.45, 0.012, -0.45], { cell: 'rust', col: '#c98a5e', n: [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]] });
    } else {
      const c = ['#8c6a48', '#7b5f45', '#94744f', '#806248', '#8a6a4a'][i];
      g.cyl(0, 0, 0, 0.19, 0.165, 1.02 + (i % 3) * 0.06, 9, { cell: 'wood', col: c, capCell: 'crust', capCol: '#a88a62' });
      for (let k = 0; k < 3; k++) g.cyl(0, 0.42 + k * 0.075, 0, 0.2, 0.2, 0.07, 9, { cell: 'rope', col: k % 2 ? '#d9c79c' : '#f0dfb6', cap: false });
    }
  });
  // חבל רפוי בין עמודי העץ, ארגז רשתות, מצוף, ושלט בכניסה
  const P = PIER.posts;
  for (const [a, b] of [[0, 1], [1, 2]]) { let q = null; for (let k = 0; k <= 8; k++) { const t = k / 8, n = [P[a] + (P[b] - P[a]) * t, y + 0.62 - 0.42 * Math.sin(t * Math.PI), PIER.postZ + 0.02]; g.at(0, 0, 0); if (q) g.bar(q, n, 0.028, { cell: 'rope', col: '#d8c693', ends: false }); q = n; } }
  g.at(921.5, y, 1186.6, 0.25).box(0, 0, 0, 1.1, 0.62, 0.8, { cell: 'wood', col: '#b08a5e', topCol: '#3f5d55' });
  const R = noise(17); for (let i = 0; i < 7; i++) g.ball(-0.35 + R() * 0.7, 0.62, -0.2 + R() * 0.4, 0.22, 0.14, 0.2, { cell: 'rope', col: i % 2 ? '#5f8076' : '#7d9a86', n: 6, m: 3 });
  g.ball(0.95, 0.2, 0.1, 0.2, 0.2, 0.2, { col: '#d2492c', n: 8, m: 5 });
  g.at(904, y, 1186.7, -0.3).cyl(0, 0, 0, 0.34, 0.34, 0.1, 12, { cell: 'rope', col: '#d8c693' }).cyl(0, 0.1, 0, 0.28, 0.28, 0.09, 12, { cell: 'rope', col: '#c9b47e' });
  g.at(934.6, y, 1182.95, Math.PI / 2).bar([-0.55, 0, 0], [-0.55, 2.3, 0], 0.05, { cell: 'wood', col: '#7b5f45' }).bar([0.55, 0, 0], [0.55, 2.3, 0], 0.05, { cell: 'wood', col: '#7b5f45' });
  g.quad([0.75, 1.55, -0.07], [-0.75, 1.55, -0.07], [-0.75, 2.3, -0.07], [0.75, 2.3, -0.07], { cell: 'pierSign' }).quad([-0.75, 1.55, 0.07], [0.75, 1.55, 0.07], [0.75, 2.3, 0.07], [-0.75, 2.3, 0.07], { cell: 'wood' });
  PIER.posts.forEach((x) => o.solid({ minX: x - 0.18, maxX: x + 0.18, minZ: PIER.postZ - 0.18, maxZ: PIER.postZ + 0.18, y0: 0, y1: y + 1.1 }));
  o.solid({ minX: 920.9, maxX: 922.1, minZ: 1186.1, maxZ: 1187.1, y0: 0, y1: y + 0.7 });
}

// ---------- מכשיר המדידה ----------
export const SCOPE_H = Math.atan2(LIGHTHOUSE.x - SURVEY.x, -(LIGHTHOUSE.z - SURVEY.z)); // הכיוון אל המגדלור
function buildSurvey(o, ctx) {
  const E = { api: ctx.api }, g = o.g, y = groundY(E, SURVEY.x, SURVEY.z);
  o.y = y;
  g.at(SURVEY.x, y - 0.25, SURVEY.z, SCOPE_H);
  g.box(0, 0, 0, 0.95, 0.45, 0.95, { cell: 'stone', col: '#d3c4a2', ao: 0.4 });
  g.box(0, 0.45, 0, 0.6, 0.86, 0.6, { cell: 'stone', col: '#efe0bd', ao: 0.3 });
  g.box(0, 1.31, 0, 0.72, 0.09, 0.72, { col: '#b7a681', skip: '' });
  // טבעת מעלות מפליז, ופתח התא בצד של המסתכל (+z)
  g.cyl(0, 1.4, 0, 0.27, 0.27, 0.04, 20, { col: '#b98a35', capCol: '#d9b25c' });
  g.quad([-0.2, 0.62, 0.302], [0.2, 0.62, 0.302], [0.2, 1.14, 0.302], [-0.2, 1.14, 0.302], { col: '#1b1510' });
  o.solid({ minX: SURVEY.x - 0.45, maxX: SURVEY.x + 0.45, minZ: SURVEY.z - 0.45, maxZ: SURVEY.z + 0.45, y0: y - 1, y1: y + 1.7 });
}
// הראש המסתובב (ציר, מזלג, קנה פליז) ודלת התא — חלקים נפרדים
function surveyParts(o) {
  const h = geo(ATLAS).at(0, 0, 0, 0), br = { col: '#c8973c' }, dk = { col: '#4a3a22' };
  h.cyl(0, 0, 0, 0.16, 0.12, 0.09, 12, br).box(-0.13, 0.09, 0, 0.045, 0.26, 0.12, { col: '#8d6826' }).box(0.13, 0.09, 0, 0.045, 0.26, 0.12, { col: '#8d6826' });
  const ring = (z, r0, r1, L, c) => { const n = 12; for (let i = 0; i < n; i++) { const a = (i * TAU) / n, b = ((i + 1) * TAU) / n, P = (t, r, zz) => [Math.cos(t) * r, 0.3 + Math.sin(t) * r, zz]; h.quad(P(a, r0, z), P(b, r0, z), P(b, r1, z - L), P(a, r1, z - L), { col: c, n: [[Math.cos(a), Math.sin(a), 0], [Math.cos(b), Math.sin(b), 0], [Math.cos(b), Math.sin(b), 0], [Math.cos(a), Math.sin(a), 0]], f: [0.8 + 0.3 * Math.sin(a), 0.8 + 0.3 * Math.sin(b), 0.8 + 0.3 * Math.sin(b), 0.8 + 0.3 * Math.sin(a)] }); } };
  const cap = (z, r, c, s) => { for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12, b = ((i + 1) * TAU) / 12, A = [Math.cos(a) * r, 0.3 + Math.sin(a) * r, z], B = [Math.cos(b) * r, 0.3 + Math.sin(b) * r, z], O = [0, 0.3, z]; if (s > 0) h.quad(O, A, B, O, c); else h.quad(O, B, A, O, c); } };
  ring(0.42, 0.05, 0.05, 0.12, '#4a3a22'); ring(0.3, 0.065, 0.075, 0.32, '#d9ab4a'); ring(-0.02, 0.085, 0.085, 0.06, '#8d6826'); ring(-0.08, 0.078, 0.092, 0.34, '#d9ab4a'); ring(-0.42, 0.11, 0.11, 0.09, '#8d6826');
  cap(0.42, 0.05, { col: '#16242c' }, 1); cap(-0.51, 0.11, { col: '#7fb0c4' }, -1);
  void dk;
  o.head = new THREE.Mesh(h.build(), material());
  o.head.position.set(SURVEY.x, o.y - 0.25 + 1.44, SURVEY.z);
  o.head.rotation.y = -(SCOPE_H + 0.5);
  o.head.castShadow = true;
  const d = geo(ATLAS).at(0, 0, 0, 0);
  d.box(0.2, 0, 0, 0.4, 0.52, 0.03, { cell: 'rust', col: '#d8c8b0', skip: '' }).cyl(0.34, 0.24, 0.02, 0.025, 0.025, 0.03, 6, { col: '#d7a93f' });
  o.door = new THREE.Mesh(d.build(), material());
  // הציר — בקצה השמאלי של הפתח, למי שעומד מול הפתח
  o.door.position.set(SURVEY.x + Math.cos(SCOPE_H) * -0.2 - Math.sin(SCOPE_H) * 0.32, o.y - 0.25 + 0.62, SURVEY.z + Math.sin(SCOPE_H) * -0.2 + Math.cos(SCOPE_H) * 0.32);
  o.door.rotation.y = -SCOPE_H;
  o.root.add(o.head, o.door);
}

// ---------- אתר הבנייה ליד הרמפה: קיים כל עוד הדרך חסומה. מדרום לכביש, מחוץ למסלול התנופה ----------
const rockslideOn = (ctx) => { const C = ctx.api('city'), r = C && C.rockslide && C.rockslide(); return !!(r && r.on); };
function buildSite(o, ctx) {
  const E = { api: ctx.api }, g = o.g, Y = (x, z) => groundY(E, x, z), R = noise(201);
  // ערמות עפר (גבעה: חצי כדור מעוך), ועליהן אבנים
  for (const [x, z, r, h] of [[3436.5, 680.6, 3.1, 1.75], [3432.6, 681.6, 2.2, 1.15]]) {
    g.at(x, Y(x, z) - 0.25, z, 0).ball(0, 0, 0, r, h, r * 0.85, { cell: 'dirt', col: '#ffffff', n: 13, m: 8, jag: (i, j) => 0.9 + 0.16 * Math.sin(i * 2.1 + j * 1.3) });
    for (let i = 0; i < 6; i++) { const a = R() * TAU; g.ball(Math.cos(a) * r * 1.05, 0.25, Math.sin(a) * r * 0.95, 0.16 + R() * 0.16, 0.13, 0.17, { col: '#9a9182', n: 5, m: 3 }); }
    o.solid({ minX: x - r * 0.72, maxX: x + r * 0.72, minZ: z - r * 0.6, maxZ: z + r * 0.6, y0: Y(x, z) - 1, y1: Y(x, z) + h });
  }
  // מריצות (אלה ש"בנו בשבילן את הרמפה"): ארגז מתכת, גלגל, שתי ידיות ורגליים; אחת מלאה עפר
  const barrow = (x, z, h, full, col) => {
    g.at(x, Y(x, z), z, h);
    const T = [[-0.24, 0.42, -0.42], [0.24, 0.42, -0.42], [0.24, 0.42, 0.22], [-0.24, 0.42, 0.22]], U = [[-0.36, 0.76, -0.62], [0.36, 0.76, -0.62], [0.36, 0.74, 0.34], [-0.36, 0.74, 0.34]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(T[j], T[i], U[i], U[j], { col }).quad(T[i], T[j], U[j], U[i], { col: '#5d3a22', f: [0.6, 0.6, 1, 1] }); }
    g.quad(T[3], T[2], T[1], T[0], { col: '#5d3a22' });
    if (full) g.ball(0, 0.66, -0.14, 0.33, 0.24, 0.46, { cell: 'dirt', n: 9, m: 5 });
    for (const s of [-1, 1]) g.bar([s * 0.12, 0.2, -0.72], [s * 0.3, 0.62, 0.95], 0.025, { cell: 'wood', col: '#c79a63' }).bar([s * 0.24, 0.45, 0.25], [s * 0.27, 0, 0.36], 0.022, { col: '#33363a' });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU, P = (t, q, w) => [w, 0.2 + Math.sin(t) * q, -0.74 + Math.cos(t) * q]; g.quad(P(a, 0.2, 0.05), P(b, 0.2, 0.05), P(b, 0.2, -0.05), P(a, 0.2, -0.05), { col: '#1d1e20' }); for (const w of [0.05, -0.05]) { const O = [w, 0.2, -0.74]; if (w > 0) g.quad(O, P(b, 0.2, w), P(a, 0.2, w), O, { col: '#6a6d70' }); else g.quad(O, P(a, 0.2, w), P(b, 0.2, w), O, { col: '#6a6d70' }); } }
  };
  barrow(3430.2, 677.4, 0.9, true, '#c8552a'); barrow(3441.2, 678.0, -2.2, false, '#3f7f5a'); barrow(3442.6, 679.3, -1.7, false, '#c8552a');
  // קורות עץ על שני אדנים, ושקי מלט
  g.at(3447.4, Y(3447.4, 680.4), 680.4, 0.12);
  for (const x of [-1.3, 1.3]) g.box(x, 0, 0, 0.16, 0.14, 1.2, { cell: 'wood', col: '#a87f50' });
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) g.box((R() - 0.5) * 0.25, 0.14 + j * 0.17, -0.42 + i * 0.26 + j * 0.13, 4.0, 0.16, 0.2, { cell: 'wood', col: ['#e3b57c', '#d2a068', '#c99a60'][(i + j) % 3], ao: 0.15, skip: '' });
  o.solid({ minX: 3445.4, maxX: 3449.4, minZ: 679.7, maxZ: 681.1, y0: Y(3447, 680) - 1, y1: Y(3447, 680) + 0.7 });
  for (let i = 0; i < 5; i++) { const x = 3439.4 + (i % 3) * 0.62 + (i > 2 ? 0.3 : 0), z = 682.6; g.at(x, Y(x, z) + (i > 2 ? 0.2 : 0), z, 0.1 * i).ball(0, 0.12, 0, 0.36, 0.13, 0.24, { col: '#cfcabd', n: 8, m: 4 }); }
  // גדר רשת כתומה מאחור ובצדדים (לא בין הכביש לאתר — שיראו)
  const F = [[3426.5, 677.2], [3427.2, 684.6], [3434.5, 685.0], [3442, 684.8], [3450.6, 684.4], [3451.6, 677.6]];
  for (let k = 0; k < F.length - 1; k++) {
    const [ax, az] = F[k], [bx, bz] = F[k + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.4));
    for (let i = 0; i < n; i++) {
      const p = (t) => { const x = ax + ((bx - ax) * t) / n, z = az + ((bz - az) * t) / n; return [x, Y(x, z), z]; }, a = p(i), b = p(i + 1), sag = 0.05 + R() * 0.05;
      g.at(0, 0, 0).bar([a[0], a[1] - 0.1, a[2]], [a[0], a[1] + 1.25, a[2]], 0.03, { col: '#4a4d50' });
      const A2 = [a[0], a[1] + 0.12, a[2]], B2 = [b[0], b[1] + 0.12, b[2]], C2 = [b[0], b[1] + 1.12 - sag, b[2]], D2 = [a[0], a[1] + 1.14, a[2]];
      g.quad(A2, B2, C2, D2, { cell: 'fence' }).quad(B2, A2, D2, C2, { cell: 'fence' });
    }
  }
  // קונוסים לפני הסלעים, משני צדי הרמפה, ומחסום עם השלט
  const cone = (x, z, lean = 0) => { g.at(x, Y(x, z), z, lean).box(0, 0, 0, 0.44, 0.05, 0.44, { col: '#2a2a2c' }).cyl(0, 0.05, 0, 0.17, 0.12, 0.22, 10, { col: '#ef5a1c', cap: false, ao: 0.1 }).cyl(0, 0.27, 0, 0.12, 0.08, 0.18, 10, { col: '#fff6e6', cap: false, ao: 0 }).cyl(0, 0.45, 0, 0.08, 0.035, 0.24, 10, { col: '#ef5a1c', ao: 0 }); };
  for (const [x, z] of [[3417.2, 676.6], [3418.6, 672.6], [3415.3, 659.4], [3416.2, 657.6], [3424.5, 676.4]]) cone(x, z, x);
  g.at(3420.6, Y(3420.6, 674.5), 674.5, Math.PI / 2); // החזית מזרחה, אל מי שמגיע
  for (const s of [-1, 1]) g.bar([s * 0.95, 0, -0.32], [s * 0.95, 1.5, 0], 0.03, { col: '#d9d5cc' }).bar([s * 0.95, 0, 0.32], [s * 0.95, 1.5, 0], 0.03, { col: '#d9d5cc' });
  g.box(0, 0.42, -0.2, 2.2, 0.24, 0.05, { cell: 'stripe', ao: 0, skip: '' }).box(0, 0.92, -0.04, 1.9, 0.86, 0.06, { cell: 'white', col: '#8f1a14', ao: 0, skip: '' });
  g.quad([0.93, 0.94, -0.08], [-0.93, 0.94, -0.08], [-0.93, 1.76, -0.08], [0.93, 1.76, -0.08], { cell: 'blocked' });
}

// ---------- WORLD ----------
let spots = null, CTX = null, pre = null, clockAt = -1, tSmoke = 0;
export const places = () => (spots ? { town: spots.town.get(), pier: spots.pier.get(), survey: spots.survey.get() } : {});
export const WORLD = {
  init(ctx) {
    CTX = ctx;
    // החומרים — ידועים כבר לפני מסך הטעינה (רשת מוסתרת): הקומפילציה מראש של render מכירה אותם, בלי עצירה כשמתקרבים
    pre = new THREE.Group(); pre.name = 'ch3-prewarm'; pre.visible = false;
    const a = new THREE.Mesh(geo(ATLAS).at(0, -50, 0).box(0, 0, 0, 1, 1, 1).build(), material()); a.castShadow = a.receiveShadow = true;
    const sg = new THREE.PlaneGeometry(1, 1); sg.deleteAttribute('normal'); /* כמו העשן והאבק עצמם: עם normal זו תוכנית אחרת, והאמיתית התקמפלה בנסיעה */ sg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(16).fill(1), 4));
    const b = new THREE.Mesh(sg, smokeMat());
    pre.add(a, b);
    ctx.api('render').add(pre);
    const spot = (key, at, parts, live, when) => createSpot(ctx, { key, x: at.x, z: at.z, parts: [(o) => { o.g = geo(ATLAS); }, ...parts], live, when });
    spots = {
      town: spot('town', { x: 1482, z: 1735 }, [
        function* (o) { HANDS.length = 0; yield* buildTower(o, ctx); }, (o) => buildBakery(o, ctx),
        (o) => {
          finish(o, 'old-town');
          setHands(o, ctx.clock.tod);
          // הטבעת: רשת נפרדת, מסתובבת סביב המרכז שלה. המרקם: "צ" ב-‎-z כשהסיבוב 0
          const r = geo(ATLAS).at(0, 0, 0, 0), n = 28;
          r.cyl(0, -0.13, 0, RING.r, RING.r, 0.13, n, { cell: 'white', col: '#a8946b', cap: false, ao: 0.3 });
          for (let i = 0; i < n; i++) { const p = (k) => { const t = (k / n) * TAU; return [Math.cos(t) * RING.r, 0, Math.sin(t) * RING.r]; }; const uvOf = (q) => [0.5 + (q[0] / RING.r) * 0.5, 0.5 - (q[2] / RING.r) * 0.5]; triUv(r, [0, 0, 0], p(i + 1), p(i), uvOf); }
          o.ring = new THREE.Mesh(r.build(), material());
          o.ring.position.set(RING.x, o.ringY, RING.z);
          o.ring.rotation.y = -2.4; // לא מיושרת — עד שמישהו מסובב
          o.ring.castShadow = o.ring.receiveShadow = true;
          o.root.add(o.ring);
          smoke(o);
        },
      ], (o, real) => {
        const m = Math.floor(ctx.clock.tod * 60), R = ctx.api('render');
        if (m !== clockAt || !o.set) { o.set = true; clockAt = m; setHands(o, ctx.clock.tod); }
        tSmoke += real;
        o.smokeC = R.isNight() ? 0.22 : 0.93;
        liveSmoke(o, tSmoke, R.camera());
      }),
      pier: spot('pier', { x: 910, z: 1185 }, [(o) => buildPier(o), (o) => finish(o, 'old-pier')]),
      site: spot('site', { x: 3436, z: 679 }, [(o) => buildSite(o, ctx), (o) => finish(o, 'site')], null, () => rockslideOn(ctx)),
      survey: spot('survey', SURVEY, [(o) => { buildSurvey(o, ctx); finish(o, 'survey'); surveyParts(o); }]),
    };
  },
  tick() {
    for (const k in spots) spots[k].tick();
    boulderTick(CTX);
    const R = CTX.api('render');
    if (MAT) MAT.emissiveIntensity = R.isNight() ? 0.95 : 0.12;
  },
  dispose() {
    if (spots) for (const k in spots) spots[k].dispose();
    if (pre) { CTX.api('render').remove(pre); for (const c of pre.children) c.geometry.dispose(); }
    if (BOULDER.mesh) { CTX.api('render').remove(BOULDER.mesh); BOULDER.mesh.geometry.dispose(); BOULDER.mesh = null; }
    spots = null; pre = null;
  },
};
// משולש של מכסה הטבעת עם מרקם עגול (השושנה)
function triUv(g, a, b, c, uvOf) {
  const at = g.count();
  g.quad(a, b, c, a, { cell: 'rose', n: [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]] });
  const [x, y, w, h] = ATLAS.cells.rose, S = ATLAS.size;
  [a, b, c, a, c, a].forEach((p, i) => { const [u, v] = uvOf(p); g.uv[(at + i) * 2] = (x + 2 + (w - 4) * u) / S; g.uv[(at + i) * 2 + 1] = 1 - (y + 2 + (h - 4) * (1 - v)) / S; });
}

// ---------- עזרים לרגעים (12, 14): אבק, וציפורים שעפות ----------
// אבק: רשת אחת של ריבועים שפונים למצלמה, בחומר העשן (כבר מקומפל). spawn(x,y,z,{r, up, spread, life, c}) — הצבע בהיר/חום לפי c
export function createDust(n = 26) {
  const b = new THREE.BufferGeometry(), idx = [], uv = [], P = [];
  for (let i = 0; i < n; i++) { const k = i * 4; idx.push(k, k + 1, k + 2, k, k + 2, k + 3); uv.push(0, 0, 1, 0, 1, 1, 0, 1); P.push({ t: 1, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 1, c: null }); }
  b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 12), 3));
  b.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 16), 4));
  b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  b.setIndex(idx);
  const mesh = new THREE.Mesh(b, smokeMat());
  mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.castShadow = false; mesh.userData.shadow = false; mesh.name = 'ch3-dust';
  let at = 0, R = noise(97);
  return {
    mesh,
    burst(x, y, z, o = {}) {
      for (let k = 0; k < (o.n || 8); k++) {
        const p = P[at++ % n], a = R() * TAU, s = (o.spread || 1.6) * (0.4 + R() * 0.8);
        p.t = 0; p.life = (o.life || 1.3) * (0.7 + R() * 0.6); p.x = x + Math.cos(a) * 0.3; p.y = y + 0.1 + R() * 0.2; p.z = z + Math.sin(a) * 0.3;
        p.vx = Math.cos(a) * s + (o.vx || 0); p.vz = Math.sin(a) * s + (o.vz || 0); p.vy = (o.up ?? 0.9) * (0.5 + R()); p.r = (o.r || 0.5) * (0.7 + R() * 0.7); p.c = o.c || DUST;
      }
    },
    tick(dt, cam) {
      const A = b.attributes.position.array, C = b.attributes.color.array, e = cam.matrixWorld.elements;
      for (let i = 0; i < n; i++) {
        const p = P[i];
        p.t += dt;
        const k = Math.min(1, p.t / p.life), q = Math.exp(-dt * 1.8);
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= q; p.vz *= q; p.vy *= q;
        const r = k >= 1 ? 0 : p.r * (0.6 + k * 2), al = 0.6 * (1 - k) ** 1.5, c = p.c || DUST;
        for (let j = 0; j < 4; j++) {
          const sx = j === 0 || j === 3 ? -r : r, sy = j < 2 ? -r : r, u = i * 12 + j * 3, m = i * 16 + j * 4;
          A[u] = p.x + e[0] * sx + e[4] * sy; A[u + 1] = p.y + e[1] * sx + e[5] * sy; A[u + 2] = p.z + e[2] * sx + e[6] * sy;
          C[m] = c[0]; C[m + 1] = c[1]; C[m + 2] = c[2]; C[m + 3] = al;
        }
      }
      b.attributes.position.needsUpdate = b.attributes.color.needsUpdate = true;
    },
    dispose() { mesh.removeFromParent(); b.dispose(); },
  };
}
const DUST = [0.62, 0.5, 0.36];

// להקה: spots [{x,y,z,h}] — עומדות ומנקרות, ו-fly(dirX, dirZ) מרימה אותן בזו אחר זו. רשת אחת, הקודקודים מחושבים ב-tick
export function createFlock(spots, o = {}) {
  const V = 48, n = spots.length, b = new THREE.BufferGeometry(), pos = new Float32Array(n * V * 3), nor = new Float32Array(n * V * 3), col = new Float32Array(n * V * 3), uv = new Float32Array(n * V * 2);
  const [wx, wy] = ATLAS.cells.white, U = (wx + 40) / 1024, W = 1 - (wy + 40) / 1024, body = o.body || [0.86, 0.86, 0.84], wing = o.wing || [0.94, 0.94, 0.92], S = o.scale || 1;
  for (let i = 0; i < n * V; i++) { nor[i * 3 + 1] = 1; uv[i * 2] = U; uv[i * 2 + 1] = W; const k = i % 24, c = k >= 12 ? wing : k < 3 ? [0.75, 0.42, 0.16] : body; col.set(c, i * 3); }
  b.setAttribute('position', new THREE.BufferAttribute(pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); b.setAttribute('color', new THREE.BufferAttribute(col, 3)); b.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(b, material());
  mesh.frustumCulled = false; mesh.castShadow = false; mesh.name = 'ch3-flock';
  let t = 0, t0 = -1, fx = 0, fz = -1;
  const P = [];
  // כל משולש פעמיים, משני הצדדים (רואים את הלהקה גם מלמטה) — בלי חומר דו־צדדי נוסף
  const put1 = (j, p) => { pos[j * 3] = p[0]; pos[j * 3 + 1] = p[1]; pos[j * 3 + 2] = p[2]; };
  const put = (i, k, p) => { put1(i * V + k, p); put1(i * V + 24 + k - (k % 3) + 2 - (k % 3), p); };
  return {
    mesh,
    flying: () => t0 >= 0,
    fly(dx, dz) { if (t0 < 0) { t0 = t; const L = Math.hypot(dx, dz) || 1; fx = dx / L; fz = dz / L; } },
    done: () => t0 >= 0 && t - t0 > 9,
    tick(dt) {
      t += dt;
      for (let i = 0; i < n; i++) {
        const s = spots[i], ft = t0 < 0 ? 0 : Math.max(0, t - t0 - i * 0.07), up = Math.min(1, ft * 2);
        // עולות, חגות רבע סיבוב, ומתיישרות לכיוון הטיסה
        const sp = 7.5 * Math.min(1, ft / 1.2), a = Math.atan2(fz, fx) + (1.7 + (i % 3) * 0.25) * Math.exp(-ft * 0.55) * (i % 2 ? 1 : -1);
        P[i] = P[i] || { x: s.x, y: s.y, z: s.z };
        const p = P[i];
        if (ft > 0) { p.x += Math.cos(a) * sp * dt; p.z += Math.sin(a) * sp * dt; p.y += (4.2 * Math.exp(-ft * 0.35) + 0.5) * dt; }
        const h = ft > 0 ? a : s.h || 0, c = Math.cos(h) * S, q = Math.sin(h) * S;
        const peck = ft > 0 ? 0 : Math.max(0, Math.sin(t * 5 + i * 1.9)) * (Math.sin(t * 0.7 + i * 2.3) > 0.2 ? 1 : 0);
        const G = (f, y, r) => [p.x + f * c - r * q, p.y + y * S, p.z + f * q + r * c];
        const hy = 0.27 - peck * 0.2, hf = 0.2 + peck * 0.05;
        // מקור, ראש־גוף (3 משולשים + בטן), זנב, כנפיים
        put(i, 0, G(hf + 0.1, hy, 0)); put(i, 1, G(hf, hy + 0.03, 0.02)); put(i, 2, G(hf, hy + 0.03, -0.02));
        put(i, 3, G(hf + 0.02, hy + 0.05, 0)); put(i, 4, G(0, 0.08, -0.09)); put(i, 5, G(0, 0.08, 0.09));
        put(i, 6, G(hf + 0.02, hy + 0.05, 0)); put(i, 7, G(-0.16, 0.2, 0.05)); put(i, 8, G(-0.16, 0.2, -0.05));
        put(i, 9, G(-0.1, 0.18, 0)); put(i, 10, G(-0.4, 0.15, -0.09)); put(i, 11, G(-0.4, 0.15, 0.09));
        const fl = Math.sin(t * 17 + i) * (ft > 2.5 ? 0.35 : 0.75) * up, wd = 0.08 + 0.42 * up, wy2 = 0.2 + fl * 0.42;
        for (const [k, sd] of [[12, 1], [18, -1]]) {
          const A = G(0.12, 0.2, 0.05 * sd), B = G(-0.14, 0.2, 0.05 * sd), T1 = G(0.02 - 0.05 * up, up ? wy2 : 0.12, wd * sd), T0 = G(-0.12, up ? wy2 : 0.14, (wd - 0.08) * sd);
          const F = sd > 0 ? [A, B, T1, B, T0, T1] : [A, T1, B, B, T1, T0];
          for (let m = 0; m < 6; m++) put(i, k + m, F[m]);
        }
      }
      b.attributes.position.needsUpdate = true;
    },
    dispose() { mesh.removeFromParent(); b.dispose(); },
  };
}

// סלע המפולת האחרון (m12.s3): קיים כל עוד המפולת קיימת, צמוד לערימה מצפון לרמפה. fell — כבר נפל (לפני זה הוא לא קיים)
export const BOULDER = { x: 3416.3, z: 662.6, r: 1.05, fell: false, mesh: null };
export function makeBoulder() {
  if (BOULDER.mesh) return BOULDER.mesh;
  const R = noise(131), K = Array.from({ length: 60 }, () => 0.8 + R() * 0.36);
  const g = geo(ATLAS).at(0, 0, 0, 0).ball(0, 0, 0, BOULDER.r, BOULDER.r * 0.92, BOULDER.r, { col: '#8a8174', n: 9, m: 6, jag: (i, j) => (j === 0 || j === 6 ? 0.92 : K[(i * 7 + j * 3) % 60]) });
  BOULDER.mesh = new THREE.Mesh(g.build(), material());
  BOULDER.mesh.name = 'ch3-boulder';
  BOULDER.mesh.castShadow = BOULDER.mesh.receiveShadow = true;
  return BOULDER.mesh;
}
function boulderTick(ctx) {
  const on = rockslideOn(ctx), B = BOULDER;
  const M = ctx.api('missions'), a = M && M.active && M.active();
  const before = a && a.id === 'm12'; // בתוך m12 — השלב עצמו מפעיל אותו (ch3_clues.js)
  if (!on) { if (B.mesh) { ctx.api('render').remove(B.mesh); B.mesh.geometry.dispose(); B.mesh = null; } B.fell = false; return; }
  if (B.mesh || (before && !B.fell)) return;
  const m = makeBoulder(), E = { api: ctx.api };
  m.position.set(B.x, groundY(E, B.x, B.z) + B.r * 0.72, B.z);
  ctx.api('render').add(m);
}

// הודעות בזמן נסיעה: שורה אחת בכל פעם, ורק כשהכביש ישר (הכיוון כמעט לא משתנה שנייה וחצי) או בעמידה. group — {kind, lines} מהנתונים
export function createDrip(group, first = 5) {
  const L = (group && group.lines) || [];
  let i = 0, wait = first, calm = 0, h0 = null;
  return {
    tick(M, E, dt) {
      if (i >= L.length) return;
      wait -= dt;
      const p = E.pos(), dh = h0 == null ? 0 : Math.abs(Math.atan2(Math.sin(p.heading - h0), Math.cos(p.heading - h0))) / Math.max(dt, 1 / 120);
      h0 = p.heading;
      calm = Math.abs(p.speed || 0) < 2 || dh < 0.07 ? calm + dt : 0;
      if (wait > 0 || calm < 1.5 || E.busy(M)) return;
      E.say(M, { kind: group.kind || 'msg', lines: [L[i++]] });
      wait = 14;
    },
  };
}
