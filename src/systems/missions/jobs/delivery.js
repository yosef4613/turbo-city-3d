// עבודת המשלוחים "כמו באמת" (גרסה 2): חבילה מצוירת עם לוגו של חנות מהעיר, שמחכה על דוכן החנות; מרימים אותה ברגל (E),
// מעמיסים לרכב (היא נראית בתא המטען / בארגז הטנדר), נוסעים בזהירות (חבילה עדינה נפגעת ממכות ומנהיגה פרועה — מד קטן על המסך),
// חונים ליד הבית, מוציאים, ומוסרים ללקוח בדלת (גבר, בחור או ילד — מערכת הדמויות, player/npc/build.js), שאומר משפט קצר.
// התשלום — לפי הזמן (economy.jobQuote, הנוסחה של המשחק הקודם: rate × 0.7 × הזמן) ומצב החבילה.
// בדרגות הגבוהות — סבב של כמה חבילות מאותה חנות לכמה דלתות (כמו "סבב דואר עירוני · 4 תחנות" במשחק הקודם),
// ו"משימה מיוחדת" בכל דרגה חדשה: בלי פגיעה — פי 2 (074v_econ: econOnPay / econSpecialFor).
// הנתונים: data/jobs/delivery.json. החיבורים: side.js (makeJob, tick), steps.js (HANDLERS, requirement: needVehicle).
// ארבעה סוגי שלבים: dlv_shop (נסיעה לחנות) · dlv_load (ברגל: הרמה והעמסה) · dlv_drive (נסיעה לדלת) · dlv_hand (ברגל: מסירה).
import { hash01, onIsland, roadDist, villaStops, nearestVilla } from '../island.js';
import { PALM } from '../../../shared/palm.js';
import * as THREE from 'three';
import { BRANDS } from '../../../../quarry/brands/meta.js';
import { drawFine } from '../../../../quarry/brands/tcb.js';
import { prebuildNpc, takeNpc } from '../../player/npc/pool.js';
import { createNpcAnim } from '../../player/npc/anim.js';
import { heb } from '../places.js';
import { expectedPay } from './common.js';
import { addFx, removeFx } from './fx.js';
import { PHOTO_HANDLERS } from './photo.js'; // הצילומים למרדכי — נרשמים יחד עם שלבי המשלוח (steps.js: ...DELIVERY_HANDLERS)
import { SHUL, GAP_V, closedNow, walkY, sOf } from '../../city/synagogue/rides.js';
import { toWorld as shulPt, headingOf as shulH } from '../../city/synagogue/layout.js';
import { CAR_DIMS } from '../../../shared/car_dims.js';
import { trunkSweep } from '../../vehicles/trunk_plan.js';

const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif';
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const clamp01 = (v) => clamp(v, 0, 1);
const round10 = (v) => Math.round(v / 10) * 10;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const fwdX = (h) => Math.sin(h), fwdZ = (h) => -Math.cos(h); // קדימה (כמו ברכבים וב-npc)
const rightX = (h) => Math.cos(h), rightZ = (h) => Math.sin(h);
const headingOf = (dx, dz) => Math.atan2(dx, -dz);
const fmt = (s, v) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));
const fmtTime = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// ---------- הלוגואים (quarry/brands — המותגים של העיר; city_0..2 מכילים את חלקי ה-logo) ----------
const LOGO_FILES = {
  'city_0.js': () => import('../../../../quarry/brands/data/city_0.js'),
  'city_1.js': () => import('../../../../quarry/brands/data/city_1.js'),
  'city_2.js': () => import('../../../../quarry/brands/data/city_2.js'),
};
const LOGO = new Map(); // id → נתוני ה-logo
const FILEP = new Map();
function loadLogo(id) {
  const b = BRANDS[id];
  const f = b && b.files && b.files.logo;
  if (!f || !LOGO_FILES[f]) return Promise.resolve(false);
  if (LOGO.has(id)) return Promise.resolve(true);
  let p = FILEP.get(f);
  if (!p) {
    p = LOGO_FILES[f]().then((m) => { for (const k in m.default) { const [bid, part] = k.split('/'); if (part === 'logo') LOGO.set(bid, m.default[k]); } return true; }).catch(() => false);
    FILEP.set(f, p);
  }
  return p.then(() => LOGO.has(id));
}
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
function drawLogo(g, id, x, y, w, h) {
  const P = LOGO.get(id);
  if (!P) return false;
  try { drawFine(g, P, x, y, w, h, 'contain', mkCanvas); return true; } catch { return false; }
}
const brandColors = (id) => (BRANDS[id] && BRANDS[id].colors) || { deep: '#33404d', accent: '#f2c14e', light: '#ffffff' };
const brandName = (id) => (BRANDS[id] && BRANDS[id].name) || id;

// ---------- סוגי המטען (kinds ב-delivery.json) — כללים טהורים (נבדקים גם ב-Node: tests/jobs/delivery.mjs) ----------
// הסוג של חבילה: kind מפורש, אחרת fragile≥0.5 — עדין; בלי סוג — חבילה רגילה (null)
export function cargoKind(cfg, spec) {
  if (!spec) return null;
  const k = spec.kind || ((spec.fragile || 0) >= 0.5 ? 'fragile' : null);
  return k && (k === 'fragile' || (cfg && cfg.kinds && cfg.kinds[k])) ? k : null;
}
// מד הטריות (חם/קר) — 100% ביציאה, יורד ב-drop נקודות עד השעון של התחנה, וממשיך לרדת באותו קצב אחריו
export function freshAt(elapsed, time, fr) {
  const drop = (fr && fr.drop) || 55;
  return clamp(100 - (drop * Math.max(0, elapsed)) / Math.max(1, time || 1), 0, 100);
}
// השכר של חבילה לפי הכלל של הסוג שלה. st: {base, cond, heat, hits, rough, late} → {pay, mul, tip, holy, fresh}
export function cargoPay(cfg, spec, st) {
  const P = (cfg && cfg.pay) || {};
  const kind = cargoKind(cfg, spec);
  const K = (kind && cfg && cfg.kinds && cfg.kinds[kind]) || {};
  const base = Math.max(0, st.base || 0);
  const late = !!st.late;
  let mul;
  let tip = 0, holy = null, fresh = null;
  if (kind === 'holy') {
    // ספרי קודש: לא "נזק" — מכה אחת והלקוח מאוכזב; בלי מכה ובלי טלטולים — תודה מיוחדת ובונוס
    const H = K.holy || {};
    const hit = (st.hits || 0) > 0;
    const jolt = (st.rough || 0) >= (H.rough ?? 4);
    holy = hit ? 'hit' : jolt || late ? 'ok' : 'clean';
    mul = hit ? H.hitMul ?? 0.5 : holy === 'clean' ? H.cleanMul ?? 1.25 : 1;
  } else {
    const f = clamp01(spec.fragile || 0);
    const floor = (P.sturdyFloor ?? 0.75) + ((P.fragileFloor ?? 0.3) - (P.sturdyFloor ?? 0.75)) * f;
    mul = floor + (1 - floor) * clamp01((st.cond ?? 100) / 100);
    if (K.fresh) {
      const F = K.fresh;
      fresh = Math.round(st.heat ?? 100);
      mul *= (F.floor ?? 0.7) + (1 - (F.floor ?? 0.7)) * clamp01(fresh / 100);
      const k = clamp01((fresh - (F.tipFrom ?? 60)) / (100 - (F.tipFrom ?? 60)));
      if (!late && k > 0) tip = round10(base * (F.tipMax ?? 0.3) * k);
    }
  }
  const pay = Math.max(10, round10(base * mul * (late ? P.late ?? 0.6 : 1)));
  return { pay: pay + tip, mul: Math.round(mul * 1000) / 1000, tip, holy, fresh, kind };
}

// ---------- טקסטורות בקנבס ----------
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function textRtl(g, s, x, y, size, color, weight = 700, align = 'center') {
  g.save(); g.direction = 'rtl'; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.font = `${weight} ${size}px ${FONT}`; g.fillText(s, x, y); g.restore();
}
// מדבקת "שביר": כוס יין לבנה על אדום
function fragileSticker(g, x, y, w, h, label) {
  g.save();
  rr(g, x, y, w, h, 6); g.fillStyle = '#c8202a'; g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, w * 0.03);
  const cx = x + w * 0.22, top = y + h * 0.16, cw = w * 0.13;
  g.beginPath(); g.moveTo(cx - cw, top); g.quadraticCurveTo(cx - cw, top + h * 0.38, cx, top + h * 0.4); g.quadraticCurveTo(cx + cw, top + h * 0.38, cx + cw, top); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(cx, top + h * 0.4); g.lineTo(cx, top + h * 0.62); g.moveTo(cx - cw * 0.8, top + h * 0.66); g.lineTo(cx + cw * 0.8, top + h * 0.66); g.stroke();
  textRtl(g, label || 'שביר', x + w * 0.64, y + h / 2, Math.round(h * 0.36), '#fff', 800);
  g.restore();
}
// מדבקה לסוג המטען (kinds ב-delivery.json): אוכל חם — אדים מעל קערה · קר — פתית שלג · ספרי קודש — ספר סגור עם חיתוך מוזהב
const KIND_STICKER = { hot: ['#e8590c', 'חם!'], cold: ['#1c7ed6', 'בקירור'], holy: ['#5b4210', 'ספרי קודש'] };
function kindSticker(g, x, y, w, h, kind, label) {
  const [bg, def] = KIND_STICKER[kind] || ['#33404d', ''];
  g.save();
  rr(g, x, y, w, h, 6); g.fillStyle = bg; g.fill();
  if (kind === 'holy') { g.strokeStyle = '#e2bf5a'; g.lineWidth = Math.max(2, h * 0.06); rr(g, x + 3, y + 3, w - 6, h - 6, 5); g.stroke(); }
  const cx = x + w * 0.2, cy = y + h / 2, s = Math.min(h * 0.36, w * 0.14);
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = Math.max(2, s * 0.16); g.lineCap = 'round';
  if (kind === 'hot') {
    g.beginPath(); g.moveTo(cx - s, cy + s * 0.1); g.quadraticCurveTo(cx, cy + s * 1.25, cx + s, cy + s * 0.1); g.closePath(); g.fill();
    for (const dx of [-0.45, 0, 0.45]) { g.beginPath(); g.moveTo(cx + dx * s, cy - s * 0.05); g.bezierCurveTo(cx + dx * s - s * 0.3, cy - s * 0.4, cx + dx * s + s * 0.3, cy - s * 0.65, cx + dx * s, cy - s); g.stroke(); }
  } else if (kind === 'cold') {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3, ex = cx + Math.cos(a) * s, ey = cy + Math.sin(a) * s;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.stroke();
      const mx = cx + Math.cos(a) * s * 0.6, my = cy + Math.sin(a) * s * 0.6;
      for (const b of [0.6, -0.6]) { g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + Math.cos(a + b) * s * 0.32, my + Math.sin(a + b) * s * 0.32); g.stroke(); }
    }
  } else if (kind === 'holy') {
    // ספר סגור: כריכה כהה, דפים בהירים וחיתוך מוזהב
    const bw = s * 1.6, bh = s * 2;
    g.fillStyle = '#f3ead2'; g.fillRect(cx - bw / 2 + s * 0.18, cy - bh / 2 + s * 0.12, bw - s * 0.1, bh - s * 0.24);
    g.fillStyle = '#e2bf5a'; g.fillRect(cx + bw / 2 - s * 0.05, cy - bh / 2 + s * 0.12, s * 0.12, bh - s * 0.24);
    g.fillStyle = '#2a1d0c'; rr(g, cx - bw / 2, cy - bh / 2, bw * 0.9, bh, s * 0.12); g.fill();
    g.strokeStyle = '#e2bf5a'; g.lineWidth = Math.max(1.5, s * 0.1); rr(g, cx - bw / 2 + s * 0.2, cy - bh / 2 + s * 0.25, bw * 0.9 - s * 0.4, bh - s * 0.5, s * 0.08); g.stroke();
  }
  textRtl(g, label || def, x + w * 0.62, cy, Math.round(h * (String(label || def).length > 6 ? 0.28 : 0.36)), '#fff', 800);
  g.restore();
}
function arrowsUp(g, x, y, s, color) {
  g.save(); g.fillStyle = color;
  for (const dx of [0, s * 0.9]) { g.beginPath(); g.moveTo(x + dx, y); g.lineTo(x + dx + s * 0.35, y + s * 0.4); g.lineTo(x + dx + s * 0.12, y + s * 0.4); g.lineTo(x + dx + s * 0.12, y + s); g.lineTo(x + dx - s * 0.12, y + s); g.lineTo(x + dx - s * 0.12, y + s * 0.4); g.lineTo(x + dx - s * 0.35, y + s * 0.4); g.closePath(); g.fill(); }
  g.restore();
}
// צד של קופסה: קרטון / עץ / פלסטיק, עם הלוגו, התווית והמדבקה
function paintSide(c, spec, brand, logoOk) {
  const g = c.getContext('2d');
  const W = c.width, H = c.height;
  const col = brandColors(brand);
  const shape = spec.shape;
  if (spec.kind === 'holy') { paintWrap(g, W, H, true); return; }
  if (shape === 'crate') {
    g.fillStyle = '#b98a55'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#a8784a' : '#c39463'; g.fillRect(0, (i * H) / 4 + 3, W, H / 4 - 6); }
    g.fillStyle = '#8d6236'; g.fillRect(0, 0, W * 0.07, H); g.fillRect(W * 0.93, 0, W * 0.07, H);
    g.globalAlpha = 0.85;
  } else if (shape === 'cooler') {
    g.fillStyle = '#eef3f6'; g.fillRect(0, 0, W, H);
    g.fillStyle = col.deep; g.fillRect(0, H * 0.72, W, H * 0.28);
    g.fillStyle = '#cdd6dc'; g.fillRect(0, 0, W, H * 0.12);
  } else if (shape === 'envelope') {
    g.fillStyle = '#d9b77f'; g.fillRect(0, 0, W, H);
  } else if (shape === 'flowers') {
    g.fillStyle = '#c99f6a'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(90,60,30,0.25)'; g.lineWidth = 2;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo((i * W) / 8, 0); g.lineTo((i * W) / 8 - W * 0.15, H); g.stroke(); }
  } else if (shape === 'pizza' || shape === 'cake') {
    g.fillStyle = col.light === '#ffffff' ? '#f6f1e8' : col.light; g.fillRect(0, 0, W, H);
  } else {
    // קרטון חום עם פס מדבקה
    g.fillStyle = '#c69a62'; g.fillRect(0, 0, W, H);
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0.1)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  g.globalAlpha = 1;
  const thin = H < W * 0.4;
  // הלוגו על לוח בצבע המותג
  const lw = W * (thin ? 0.46 : 0.7), lh = H * (thin ? 0.7 : 0.4);
  const lx = thin ? W * 0.04 : (W - lw) / 2, ly = thin ? (H - lh) / 2 : H * 0.1;
  if (shape !== 'crate') { rr(g, lx, ly, lw, lh, 8); g.fillStyle = col.light; g.fill(); g.lineWidth = 3; g.strokeStyle = col.deep; g.stroke(); }
  if (!(logoOk && drawLogo(g, brand, lx + 6, ly + 6, lw - 12, lh - 12))) textRtl(g, brandName(brand), lx + lw / 2, ly + lh / 2, Math.round(lh * 0.32), col.deep, 800);
  // התווית / המדבקה
  const fy = thin ? H * 0.2 : H * 0.6, fw = thin ? W * 0.44 : W * 0.6, fh = thin ? H * 0.6 : H * 0.24, fx = thin ? W * 0.53 : (W - fw) / 2;
  if (KIND_STICKER[spec.kind]) kindSticker(g, fx, fy, fw, fh, spec.kind, spec.kind === 'holy' ? 'ספרי קודש' : null);
  else if (spec.fragile >= 0.5) fragileSticker(g, fx, fy, fw, fh, spec.fragile >= 0.95 ? 'שביר!' : 'בעדינות');
  else if (!thin) { rr(g, fx, fy, fw, fh, 6); g.fillStyle = col.deep; g.fill(); textRtl(g, spec.label || spec.name, fx + fw / 2, fy + fh / 2, Math.round(fh * 0.34), '#fff', 700); }
  else textRtl(g, spec.label || spec.name, fx + fw / 2, H / 2, Math.round(H * 0.22), col.deep, 800);
  if (!thin && spec.fragile >= 0.5) arrowsUp(g, W * 0.12, H * 0.86 - W * 0.09, W * 0.09, '#2b2b2b');
}
// ספרי קודש עטופים: בד קטיפה בורדו עם קפלים, פס רקמה מוזהב בשוליים, ובמרכז "ספרי קודש" ברקמת זהב (בלי סמלים)
function paintWrap(g, W, H, label) {
  const gr = g.createLinearGradient(0, 0, W, H);
  gr.addColorStop(0, '#5e1424'); gr.addColorStop(0.5, '#7a1d31'); gr.addColorStop(1, '#4a0f1c');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // קפלים רכים
  for (let i = 0; i < 7; i++) {
    const x = (i + 0.5) * (W / 7);
    const f = g.createLinearGradient(x - W * 0.05, 0, x + W * 0.05, 0);
    f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(0.5, i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.16)'); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f; g.fillRect(x - W * 0.05, 0, W * 0.1, H);
  }
  // פס זהב כפול בשוליים
  const b = Math.max(4, Math.min(W, H) * 0.06);
  g.strokeStyle = '#d8b04a'; g.lineWidth = b * 0.55; g.strokeRect(b, b, W - 2 * b, H - 2 * b);
  g.strokeStyle = 'rgba(216,176,74,0.6)'; g.lineWidth = b * 0.2; g.strokeRect(b * 2, b * 2, W - 4 * b, H - 4 * b);
  // נקודות רקמה
  g.fillStyle = '#e6c463';
  for (let x = b * 2.6; x < W - b * 2.4; x += b * 1.4) { g.beginPath(); g.arc(x, b * 2.9, b * 0.16, 0, Math.PI * 2); g.arc(x, H - b * 2.9, b * 0.16, 0, Math.PI * 2); g.fill(); }
  if (label && H > 40) textRtl(g, 'ספרי קודש', W / 2, H / 2, Math.round(Math.min(H * 0.3, W * 0.13)), '#ecc95f', 800);
}
// סדקים (חבילה עדינה שנפגעה): קווים שבורים כהים, ובביצים — כתם צהוב
function paintCracks(c, level, seed, eggs) {
  if (!level) return;
  const g = c.getContext('2d');
  const W = c.width, H = c.height;
  let s = (seed >>> 0) || 7;
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  g.save();
  g.strokeStyle = 'rgba(30,22,16,0.85)'; g.lineCap = 'round'; g.lineJoin = 'round';
  const n = level === 1 ? 2 : 5;
  for (let k = 0; k < n; k++) {
    let x = W * (0.2 + r() * 0.6), y = H * (0.15 + r() * 0.7);
    g.lineWidth = Math.max(1.5, W * 0.008);
    g.beginPath(); g.moveTo(x, y);
    const seg = 4 + Math.floor(r() * 4);
    let a = r() * Math.PI * 2;
    for (let i = 0; i < seg; i++) {
      a += (r() - 0.5) * 1.4;
      x += Math.cos(a) * W * 0.06; y += Math.sin(a) * H * 0.09;
      g.lineTo(x, y);
      if (r() < 0.35) { g.moveTo(x, y); g.lineTo(x + Math.cos(a + 1.2) * W * 0.04, y + Math.sin(a + 1.2) * H * 0.06); g.moveTo(x, y); }
    }
    g.stroke();
  }
  if (eggs && level >= 2) {
    g.fillStyle = 'rgba(240,190,40,0.75)';
    g.beginPath(); g.ellipse(W * 0.35, H * 0.7, W * 0.12, H * 0.12, 0.3, 0, Math.PI * 2); g.fill();
    g.fillRect(W * 0.33, H * 0.7, W * 0.04, H * 0.3);
  }
  g.restore();
}
function paintTop(c, spec, brand, logoOk) {
  const g = c.getContext('2d');
  const W = c.width, H = c.height;
  const col = brandColors(brand);
  const shape = spec.shape;
  if (spec.kind === 'holy') { paintWrap(g, W, H, true); return; }
  if (shape === 'crate') {
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#a8784a' : '#c39463'; g.fillRect((i * W) / 5 + 2, 0, W / 5 - 4, H); }
    g.fillStyle = '#5b3d1f'; g.fillRect(0, 0, W, 3); g.fillRect(0, H - 3, W, 3);
    return;
  }
  if (shape === 'cooler') { g.fillStyle = col.deep; g.fillRect(0, 0, W, H); g.fillStyle = '#ffffff'; g.fillRect(W * 0.3, H * 0.4, W * 0.4, H * 0.2); textRtl(g, spec.label || '', W / 2, H * 0.5, Math.round(H * 0.08), col.deep, 800); if (KIND_STICKER[spec.kind]) kindSticker(g, W * 0.2, H * 0.68, W * 0.6, H * 0.18, spec.kind); return; }
  if (shape === 'eggs') {
    g.fillStyle = '#d8cfbf'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) {
      const x = W * (0.12 + i * 0.152), y = H * (0.14 + j * 0.18);
      g.fillStyle = '#efe6d2'; g.beginPath(); g.ellipse(x, y, W * 0.058, H * 0.07, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.ellipse(x + 3, y + 4, W * 0.05, H * 0.05, 0, 0, Math.PI * 2); g.fill();
    }
    fragileSticker(g, W * 0.2, H * 0.4, W * 0.6, H * 0.2, 'ביצים — שביר!');
    return;
  }
  paintSide(c, { ...spec, shape: shape === 'pizza' || shape === 'cake' ? shape : 'box' }, brand, logoOk);
  if (shape === 'cake') {
    // חלון שקוף: עוגה ורודה עם נרות
    g.save(); rr(g, W * 0.2, H * 0.52, W * 0.6, H * 0.36, 10); g.fillStyle = 'rgba(210,235,250,0.9)'; g.fill(); g.clip();
    g.fillStyle = '#f2a7c0'; g.beginPath(); g.ellipse(W / 2, H * 0.7, W * 0.22, H * 0.13, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff6f0'; g.beginPath(); g.ellipse(W / 2, H * 0.68, W * 0.16, H * 0.08, 0, 0, Math.PI * 2); g.fill();
    for (const dx of [-0.06, 0, 0.06]) { g.fillStyle = '#4a8fe0'; g.fillRect(W * (0.5 + dx) - 2, H * 0.6, 4, H * 0.06); }
    g.restore();
  } else if (shape !== 'pizza') {
    g.fillStyle = 'rgba(205,180,120,0.75)'; g.fillRect(0, H * 0.45, W, H * 0.1); // פס מדבקה
  }
}

// ---------- גאומטריה ----------
export function parcelMesh(spec, brand) {
  const [w, h, d] = spec.size || [0.4, 0.3, 0.3];
  const group = new THREE.Group();
  group.name = 'dlv-parcel';
  const side = mkCanvas(256, Math.max(64, Math.round((256 * h) / Math.max(w, d)))), top = mkCanvas(256, 256);
  const tS = new THREE.CanvasTexture(side), tT = new THREE.CanvasTexture(top);
  tS.colorSpace = tT.colorSpace = THREE.SRGBColorSpace;
  tS.anisotropy = tT.anisotropy = 4;
  let crack = 0, logoNow = LOGO.has(brand);
  const cseed = Math.floor(Math.random() * 1e6);
  const paint = (ok) => {
    logoNow = ok;
    paintSide(side, spec, brand, ok); paintTop(top, spec, brand, ok);
    paintCracks(side, crack, cseed, spec.shape === 'eggs'); paintCracks(top, crack, cseed + 3, spec.shape === 'eggs');
    tS.needsUpdate = true; tT.needsUpdate = true;
  };
  paint(LOGO.has(brand));
  if (!LOGO.has(brand)) loadLogo(brand).then((ok) => { if (ok) paint(true); });
  // גוף החבילה בתוך קבוצה פנימית — הרעידה (במכה) זזה בה, בלי לשנות את המקום ברכב / בידיים
  const outer = group;
  const rough = spec.shape === 'cooler' ? 0.45 : 0.85;
  const mS = new THREE.MeshStandardMaterial({ map: tS, roughness: rough, metalness: 0 });
  const mT = new THREE.MeshStandardMaterial({ map: tT, roughness: rough, metalness: 0 });
  const mats = [mS, mS, mT, mS, mS, mS];
  const geos = [];
  const inner = new THREE.Group();
  outer.add(inner);
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; inner.add(m); geos.push(geo); return m; };
  if (spec.shape === 'flowers') {
    add(new THREE.BoxGeometry(w, h * 0.55, d), mats, 0, h * 0.275, 0);
    const cols = ['#e84d7a', '#f6c445', '#ffffff', '#c05bd8', '#f07c3a'];
    const leaf = new THREE.MeshStandardMaterial({ color: '#3f8a3a', roughness: 0.8 });
    add(new THREE.ConeGeometry(w * 0.48, h * 0.35, 7), leaf, 0, h * 0.62, 0);
    const fl = new THREE.IcosahedronGeometry(w * 0.11, 0);
    geos.push(fl);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = (i % 3) * w * 0.13;
      const m = new THREE.Mesh(fl, new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.6 }));
      m.position.set(Math.cos(a) * r, h * 0.78 + (i % 2) * h * 0.08, Math.sin(a) * r);
      m.castShadow = true;
      inner.add(m);
    }
  } else if (spec.shape === 'bench') {
    // זוג ספסלי עץ: האחד עומד, והשני הפוך עליו (מושב על מושב)
    const wood = new THREE.MeshStandardMaterial({ color: '#7a4a26', roughness: 0.55 }), dark = new THREE.MeshStandardMaterial({ color: '#5a3419', roughness: 0.6 });
    const hs = h / 2;
    for (const s of [1, -1]) {
      const y0 = h / 2, Y = (v) => y0 - s * (hs - v); // v — הגובה מהרגליים של הספסל
      add(new THREE.BoxGeometry(w, 0.05, d * 0.8), wood, 0, Y(hs - 0.03), 0);
      for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.07, hs - 0.05, d * 0.72), dark, sx * (w / 2 - 0.12), Y((hs - 0.05) / 2), 0);
      add(new THREE.BoxGeometry(w - 0.3, 0.05, 0.05), dark, 0, Y(hs * 0.4), 0);
    }
  } else {
    add(new THREE.BoxGeometry(w, h, d), mats, 0, h / 2, 0);
    if (spec.shape === 'cooler') {
      const hm = new THREE.MeshStandardMaterial({ color: '#2b3540', roughness: 0.5 });
      add(new THREE.BoxGeometry(0.04, 0.04, d * 0.5), hm, w / 2 + 0.02, h * 0.82, 0);
      add(new THREE.BoxGeometry(0.04, 0.04, d * 0.5), hm, -w / 2 - 0.02, h * 0.82, 0);
    }
    if (spec.kind === 'holy') {
      // קשר הבד למעלה: שתי "אוזניים" של קטיפה
      const vm = new THREE.MeshStandardMaterial({ color: '#6e1a2c', roughness: 0.95 });
      add(new THREE.SphereGeometry(Math.min(w, d) * 0.12, 8, 6), vm, -Math.min(w, d) * 0.08, h + 0.02, 0).scale.set(1.3, 0.6, 0.9);
      add(new THREE.SphereGeometry(Math.min(w, d) * 0.12, 8, 6), vm, Math.min(w, d) * 0.08, h + 0.02, 0).scale.set(1.3, 0.6, 0.9);
    }
  }
  // אדים (אוכל חם) / אד קר (בקירור): ספרייטים שעולים ונעלמים — העוצמה לפי מד הטריות
  let puffs = null, puffTex = null, puffMat = [];
  if (spec.kind === 'hot' || spec.kind === 'cold') {
    puffs = [];
    puffTex = steamTexture();
    const top0 = spec.shape === 'flowers' ? h * 0.95 : h;
    for (let i = 0; i < 6; i++) {
      const m = new THREE.SpriteMaterial({ map: puffTex, color: spec.kind === 'cold' ? '#dff1ff' : '#ffffff', transparent: true, depthWrite: false, opacity: 0 });
      puffMat.push(m);
      const sp = new THREE.Sprite(m);
      sp.renderOrder = 3;
      outer.add(sp);
      puffs.push({ sp, ph: i / 6, x: (Math.random() - 0.5) * w * 0.5, z: (Math.random() - 0.5) * d * 0.5, top: top0, cold: spec.kind === 'cold' });
    }
  }
  let shakeT = 0, shakeA = 0;
  return {
    group, inner, height: spec.shape === 'flowers' ? h * 0.95 : h,
    // סדקים: 0 — שלם, 1 — סדק, 2 — שבור כמעט
    setCrack(level) { if (level !== crack) { crack = level; paint(logoNow); } },
    crack: () => crack,
    steam: () => (puffs ? puffs.reduce((m, q) => Math.max(m, q.sp.visible ? q.sp.material.opacity : 0), 0) : 0),
    shake(amount, sec = 0.5) { shakeA = Math.max(shakeA, amount); shakeT = Math.max(shakeT, sec); },
    update(dt, t, heat) {
      if (shakeT > 0) {
        shakeT -= dt;
        const k = shakeA * Math.max(0, shakeT) * 2;
        inner.rotation.set(Math.sin(t * 61) * 0.09 * k, 0, Math.sin(t * 47 + 1) * 0.12 * k);
        inner.position.set(Math.sin(t * 53) * 0.012 * k, Math.abs(Math.sin(t * 38)) * 0.02 * k, 0);
        if (shakeT <= 0) { shakeA = 0; inner.rotation.set(0, 0, 0); inner.position.set(0, 0, 0); }
      }
      if (puffs) {
        const amp = clamp01((heat ?? 100) / 100);
        for (const q of puffs) {
          const ph = (t * (q.cold ? 0.35 : 0.55) + q.ph) % 1;
          const y = q.cold ? q.top + 0.02 + ph * 0.12 : q.top + 0.03 + ph * 0.42;
          q.sp.position.set(q.x + Math.sin(t * 1.3 + q.ph * 9) * 0.03 * ph, y, q.z + (q.cold ? ph * 0.12 : 0));
          const sc = q.cold ? 0.16 + ph * 0.22 : 0.16 + ph * 0.4;
          q.sp.scale.set(sc, sc * 1.3, sc);
          q.sp.material.opacity = Math.sin(ph * Math.PI) * (q.cold ? 0.45 : 0.8) * (amp * amp);
          q.sp.visible = amp > 0.12;
        }
      }
    },
    dispose() { group.removeFromParent(); for (const g of geos) g.dispose(); tS.dispose(); tT.dispose(); mS.dispose(); mT.dispose(); for (const m of puffMat) m.dispose(); group.traverse((o) => { if (o.material && o.material !== mS && o.material !== mT && !Array.isArray(o.material) && !puffMat.includes(o.material)) o.material.dispose(); }); },
  };
}
// טקסטורת אדים — ענן רך (קנבס, משותף לכל החבילות)
let STEAM = null;
function steamTexture() {
  if (STEAM) return STEAM;
  const c = mkCanvas(64, 64), g = c.getContext('2d');
  for (let i = 0; i < 4; i++) {
    const x = 22 + i * 7, y = 30 + (i % 2) * 6, r = 18 - i * 2;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.5, 'rgba(250,250,250,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }
  STEAM = new THREE.CanvasTexture(c);
  STEAM.colorSpace = THREE.SRGBColorSpace;
  return STEAM;
}

// הדוכן של החנות: שולחן עם מפה בצבע המותג, סוכך מפוספס ושלט עם הלוגו (החזית — אל הכביש, ‎-Z‎ מקומי)
export function standMesh(brand) {
  const col = brandColors(brand);
  const g = new THREE.Group();
  g.name = 'dlv-stand';
  const disp = [];
  const box = (w, h, d, mat, x, y, z) => { const geo = new THREE.BoxGeometry(w, h, d); disp.push(geo); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const mk = (o) => { const m = new THREE.MeshStandardMaterial(o); disp.push(m); return m; };
  const cloth = mk({ color: col.deep, roughness: 0.9 });
  const metal = mk({ color: '#3b3f44', roughness: 0.5, metalness: 0.6 });
  const wood = mk({ color: '#8a6440', roughness: 0.8 });
  box(1.7, 0.05, 0.8, wood, 0, 0.86, 0);
  for (const sx of [-0.78, 0.78]) for (const sz of [-0.34, 0.34]) box(0.05, 0.84, 0.05, metal, sx, 0.42, sz);
  // חזית השולחן עם הלוגו
  const front = mkCanvas(512, 160), tf = new THREE.CanvasTexture(front);
  tf.colorSpace = THREE.SRGBColorSpace;
  const paintFront = (ok) => {
    const q = front.getContext('2d');
    q.fillStyle = col.deep; q.fillRect(0, 0, 512, 160);
    rr(q, 120, 14, 272, 132, 12); q.fillStyle = col.light; q.fill();
    if (!(ok && drawLogo(q, brand, 128, 20, 256, 120))) textRtl(q, brandName(brand), 256, 80, 40, col.deep, 800);
    q.fillStyle = col.accent; q.fillRect(0, 150, 512, 10);
    tf.needsUpdate = true;
  };
  const sign = mkCanvas(512, 200), ts = new THREE.CanvasTexture(sign);
  ts.colorSpace = THREE.SRGBColorSpace;
  const paintSign = (ok) => {
    const q = sign.getContext('2d');
    q.fillStyle = col.light; q.fillRect(0, 0, 512, 200);
    q.lineWidth = 10; q.strokeStyle = col.deep; q.strokeRect(5, 5, 502, 190);
    if (!(ok && drawLogo(q, brand, 30, 18, 452, 120))) textRtl(q, brandName(brand), 256, 78, 54, col.deep, 800);
    q.fillStyle = col.deep; q.fillRect(0, 148, 512, 52);
    textRtl(q, 'איסוף משלוחים', 256, 174, 30, '#ffffff', 700);
    ts.needsUpdate = true;
  };
  const paint = (ok) => { paintFront(ok); paintSign(ok); };
  paint(LOGO.has(brand));
  if (!LOGO.has(brand)) loadLogo(brand).then((ok) => { if (ok) paint(true); });
  disp.push(tf, ts);
  const mf = mk({ map: tf, roughness: 0.85 });
  const pf = new THREE.PlaneGeometry(1.7, 0.53); disp.push(pf);
  const fm = new THREE.Mesh(pf, mf); fm.position.set(0, 0.6, -0.41); fm.rotation.y = Math.PI; g.add(fm);
  // הסוכך
  const stripes = mkCanvas(256, 64), tst = new THREE.CanvasTexture(stripes);
  tst.colorSpace = THREE.SRGBColorSpace;
  { const q = stripes.getContext('2d'); for (let i = 0; i < 8; i++) { q.fillStyle = i % 2 ? col.light : col.deep; q.fillRect(i * 32, 0, 32, 64); } }
  disp.push(tst);
  const aw = mk({ map: tst, roughness: 0.85, side: THREE.DoubleSide });
  for (const sx of [-0.92, 0.92]) box(0.05, 2.35, 0.05, metal, sx, 1.17, 0.45);
  const can = box(2.0, 0.04, 1.25, aw, 0, 2.3, -0.05);
  can.rotation.x = -0.22;
  const ms = mk({ map: ts, roughness: 0.7 });
  const ps = new THREE.PlaneGeometry(1.5, 0.59); disp.push(ps);
  for (const [ry, z] of [[Math.PI, -0.71], [0, -0.69]]) { const m = new THREE.Mesh(ps, ms); m.position.set(0, 2.72, z); m.rotation.y = ry; g.add(m); }
  box(1.56, 0.04, 0.04, metal, 0, 2.43, -0.7);
  return { group: g, top: 0.885, dispose() { g.removeFromParent(); for (const d of disp) d.dispose(); } };
}

// הדלת של הלקוח: משקוף, דלת על ציר, מדרגה, שלט שם ומספר, מנורה. freestanding — עם קיר קדמי ופרגולה קטנה
const SURNAMES = ['כהן', 'לוי', 'מזרחי', 'פרידמן', 'שפירא', 'אברהם', 'ביטון', 'רוזנברג', 'קליין', 'גולדברג', 'דהן', 'פרץ', 'אזולאי', 'וייס', 'ברגר'];
const DOOR_COLS = ['#5a3a22', '#2f5d50', '#294a75', '#7a2e2a', '#3b3b3b', '#6b4a2b'];
function doorMesh(seed, freestanding, number, surname) {
  const g = new THREE.Group();
  g.name = 'dlv-door';
  const disp = [];
  const mk = (o) => { const m = new THREE.MeshStandardMaterial(o); disp.push(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent = g) => { const geo = new THREE.BoxGeometry(w, h, d); disp.push(geo); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const frameM = mk({ color: '#e9e4da', roughness: 0.7 });
  const leafM = mk({ color: DOOR_COLS[seed % DOOR_COLS.length], roughness: 0.55 });
  const brass = mk({ color: '#c9a548', roughness: 0.3, metalness: 0.9 });
  if (freestanding) {
    // אין קיר קרוב: בית קטן מאחורי הדלת (קירות, גג רעפים, שני חלונות, גגון מעל הכניסה)
    const wallM = mk({ color: ['#e6dccb', '#d8cdb8', '#efe8dc'][seed % 3], roughness: 0.92 });
    box(4.2, 3.1, 3.2, wallM, 0, 1.55, 1.7);
    const roofM = mk({ color: '#9b4a32', roughness: 0.8 });
    for (const s of [-1, 1]) { const r = box(4.6, 0.14, 2.0, roofM, 0, 3.55, 1.7 + s * 0.82); r.rotation.x = s * 0.5; }
    const glass = mk({ color: '#2c4560', roughness: 0.2, metalness: 0.3 });
    for (const sx of [-1.35, 1.35]) { box(0.9, 0.9, 0.04, frameM, sx, 1.6, 0.09); box(0.76, 0.76, 0.04, glass, sx, 1.6, 0.07); }
    const aw = box(1.6, 0.06, 0.7, roofM, 0, 2.55, -0.25); aw.rotation.x = 0.2;
  }
  // פתח כהה מאחורי הדלת, כדי שלא ייראה קיר מבעד לדלת הפתוחה
  box(1.02, 2.2, 0.02, mk({ color: '#1c1a18', roughness: 1 }), 0, 1.1, 0.045);
  box(0.09, 2.28, 0.14, frameM, -0.55, 1.14, -0.02);
  box(0.09, 2.28, 0.14, frameM, 0.55, 1.14, -0.02);
  box(1.19, 0.1, 0.14, frameM, 0, 2.27, -0.02);
  box(1.6, 0.16, 0.55, mk({ color: '#9c9890', roughness: 0.9 }), 0, 0.08, -0.3);
  // הדלת על ציר בצד שמאל (מבחוץ)
  const pivot = new THREE.Group();
  pivot.position.set(-0.5, 0, 0);
  g.add(pivot);
  box(0.98, 2.16, 0.05, leafM, 0.49, 1.1, 0, pivot);
  for (const y of [0.55, 1.5]) box(0.7, 0.6, 0.012, mk({ color: new THREE.Color(DOOR_COLS[seed % DOOR_COLS.length]).multiplyScalar(0.8), roughness: 0.6 }), 0.49, y, -0.03, pivot);
  box(0.05, 0.05, 0.07, brass, 0.88, 1.02, -0.05, pivot);
  // שלט: שם המשפחה והמספר
  const plate = mkCanvas(256, 96), tp = new THREE.CanvasTexture(plate);
  tp.colorSpace = THREE.SRGBColorSpace;
  { const q = plate.getContext('2d'); q.fillStyle = '#f5efe2'; q.fillRect(0, 0, 256, 96); q.strokeStyle = '#7a6040'; q.lineWidth = 6; q.strokeRect(3, 3, 250, 90); textRtl(q, 'משפחת ' + surname, 128, 36, 30, '#3a2c1c', 700); textRtl(q, String(number), 128, 72, 30, '#3a2c1c', 800); }
  disp.push(tp);
  const pg = new THREE.PlaneGeometry(0.42, 0.16); disp.push(pg);
  const pm = new THREE.Mesh(pg, mk({ map: tp, roughness: 0.6 }));
  pm.position.set(0.84, 1.55, -0.1); pm.rotation.y = Math.PI; g.add(pm);
  // מנורה (זוהרת בלילה ובערב)
  const lampM = mk({ color: '#fff4d6', emissive: '#ffd27a', emissiveIntensity: 1.2, roughness: 0.4 });
  box(0.14, 0.2, 0.12, lampM, 0.75, 2.05, -0.1);
  return {
    group: g, pivot, open: 0,
    setOpen(v) { this.open = v; pivot.rotation.y = v * 1.75; },
    dispose() { g.removeFromParent(); for (const d of disp) d.dispose(); },
  };
}

// הסמן: חץ צהוב שמרחף מעל המטרה (החבילה, תא המטען, הדלת) וטבעת על הקרקע
export function markerMesh() {
  const g = new THREE.Group();
  g.name = 'dlv-marker';
  const m = new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false, transparent: true, opacity: 0.95, depthWrite: false });
  const cone = new THREE.ConeGeometry(0.16, 0.34, 4);
  const arrow = new THREE.Mesh(cone, m);
  arrow.rotation.x = Math.PI;
  g.add(arrow);
  const ringG = new THREE.RingGeometry(0.45, 0.58, 28);
  const rm = new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false, transparent: true, opacity: 0.7, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false });
  const ring = new THREE.Mesh(ringG, rm);
  ring.rotation.x = -Math.PI / 2;
  g.add(ring);
  g.visible = false;
  return { group: g, arrow, ring, dispose() { g.removeFromParent(); cone.dispose(); ringG.dispose(); m.dispose(); rm.dispose(); } };
}

// ---------- הלקוח: גבר, בחור או ילד (בלי נשים ובלי בנות — BRIEF_V2_COMMON) ----------
function seeded(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const pickR = (r, a) => a[Math.floor(r() * a.length) % a.length];
export function customerLook(kind, seed) {
  const r = seeded(seed * 7919 + 13);
  const skin = pickR(r, ['#ecc8aa', '#e2b593', '#d6a582', '#c69270', '#ad7a58', '#8d5f42']);
  const dark = pickR(r, ['#1b1511', '#2e241d', '#3b2a1c', '#4a3a2e', '#6b4a2b']);
  const kippah = r() < 0.9;
  if (kind === 'boy') {
    return {
      name: 'ילד', height: 1.3 + r() * 0.14, age: 9 + Math.floor(r() * 4), build: { width: 0.9, belly: 0, shoulders: 0.92 }, skin,
      hair: { style: pickR(r, ['short', 'curly', 'side']), color: dark }, beard: { style: 'none' }, glasses: r() < 0.15 ? { style: 'round', color: '#222' } : null,
      face: { jaw: 0.9, nose: 'straight', cheeks: 0.7, wrinkles: 0 },
      outfit: { top: r() < 0.6 ? 'shirt' : 'colorful_shirt', shirt: pickR(r, ['#ffffff', '#dce9f7', '#f4f1e6']), main: '#1f2a3a', trousers: pickR(r, ['#1f2a3a', '#20232a', '#3a404b']), trim: '#2a2a2a', shoes: '#1c1512' },
      accessories: kippah ? ['kippah'] : [], anim: { posture: 0.1, energy: 0.8, gesture: 'calm' },
    };
  }
  if (kind === 'bachur') {
    return {
      name: 'בחור', height: 1.7 + r() * 0.12, age: 18 + Math.floor(r() * 6), build: { width: 0.95 + r() * 0.1, belly: 0, shoulders: 1 }, skin,
      hair: { style: pickR(r, ['short', 'side', 'curly']), color: dark }, beard: { style: pickR(r, ['none', 'none', 'stubble', 'short']), color: dark },
      glasses: r() < 0.3 ? { style: 'round', color: '#1a1a1a' } : null, face: { jaw: 1, nose: pickR(r, ['straight', 'big']), cheeks: 0.4, wrinkles: 0 },
      outfit: { top: pickR(r, ['shirt', 'shirt', 'vest', 'shirt_sweater']), shirt: '#f4f4f2', main: '#202226', trousers: '#1d1f24', trim: '#2a2a2a', shoes: '#111111' },
      accessories: kippah ? ['kippah'] : [], anim: { posture: 0.15, energy: 0.6, gesture: 'calm' },
    };
  }
  const age = 30 + Math.floor(r() * 36);
  const grey = age > 52;
  const hc = grey ? pickR(r, ['#9d9892', '#b9b6b0', '#6e6a66']) : dark;
  return {
    name: 'לקוח', height: 1.68 + r() * 0.16, age, build: { width: 0.95 + r() * 0.15, belly: r() * 0.6, shoulders: 1 }, skin,
    hair: { style: pickR(r, grey ? ['receding', 'bald_ring', 'short'] : ['short', 'side', 'receding']), color: hc },
    beard: { style: pickR(r, ['full', 'short', 'full', 'none', 'goatee']), color: hc }, glasses: r() < 0.4 ? { style: 'round', color: '#222' } : null,
    face: { jaw: 1 + r() * 0.1, nose: pickR(r, ['straight', 'big']), cheeks: 0.5, wrinkles: clamp01((age - 35) / 40) },
    outfit: { top: pickR(r, ['shirt', 'shirt_sweater', 'vest', 'suit']), shirt: '#f1f0eb', main: pickR(r, ['#23262c', '#3a404b', '#2d3a4d']), trousers: '#22252b', trim: '#2a2a2a', shoes: '#1c1512' },
    accessories: kippah ? ['kippah'] : [], anim: { posture: 0.3, energy: 0.4, gesture: 'calm' },
  };
}
export function customerMesh(kind, seed, gabbai) {
  const look = customerLook(kind, seed);
  if (gabbai) Object.assign(look, { name: 'הגבאי', beard: { style: 'full', color: look.hair.color }, accessories: ['kippah'], outfit: { top: 'suit', shirt: '#f6f5f0', main: '#16171b', trousers: '#16171b', trim: '#16171b', shoes: '#111214' } });
  const b = takeNpc(look);
  const an = look.anim;
  const anim = createNpcAnim(b, { seed, posture: an.posture, energy: an.energy, gesture: an.gesture });
  const group = new THREE.Group();
  group.name = 'dlv-customer';
  group.add(b.root);
  return { group, b, anim, look, height: b.height || look.height, dispose() { group.removeFromParent(); b.dispose(); } };
}

// ---------- מקומות: הצד של הכביש, קיר של בניין ----------
// המשטח שרואים (מדרכה, כביש, רחבה) מעל קרקע המשחק — בלי זה חפצים וסימונים שקועים בו
export function standLift(E, x, z) { const C = E.api('city'); return (C && C.standLift && C.standLift(x, z)) || 0; }
export function groundY(E, x, z) {
  const W = E.api('world');
  let y = W.raycastGround ? W.raycastGround(x, z) : null;
  if (!Number.isFinite(y)) y = W.heightAt ? W.heightAt(x, z) : 0;
  return (Number.isFinite(y) ? y : 0) + standLift(E, x, z);
}
function insideBuilding(E, x, z) {
  const C = E.api('city');
  const list = (C && C.collidersNear && C.collidersNear(x, z, 2)) || [];
  for (const b of list) if (x > b.minX - 0.3 && x < b.maxX + 0.3 && z > b.minZ - 0.3 && z < b.maxZ + 0.3 && b.type !== 'rail') return true;
  return false;
}
// נקודה על המדרכה ליד נקודת כביש: {x,z, side, h (לכיוון הכביש), edge}
export function curbSpot(E, road, extra, prefer) {
  const net = E.env().net;
  const cls = (net && net.classes && net.classes[road.cls]) || {};
  const half = (cls.width || 9) / 2;
  const h = Number.isFinite(road.heading) ? road.heading : 0;
  const C = E.api('city');
  const tries = prefer ? [prefer, -prefer] : [1, -1];
  for (const s of tries) {
    // מחפשים את סוף הכביש לאורך הניצב (גם בצמתים ובכבישים רחבים)
    let edge = half;
    if (C && C.onRoad) for (let d = 2; d <= 18; d += 0.5) { if (!C.onRoad(road.x + rightX(h) * s * d, road.z + rightZ(h) * s * d)) { edge = d; break; } }
    const off = edge + (extra || 2);
    const x = road.x + rightX(h) * s * off, z = road.z + rightZ(h) * s * off;
    if (E.isWater(x, z) || insideBuilding(E, x, z)) continue;
    return { x, z, side: s, h: wrap(headingOf(road.x - x, road.z - z)), edge };
  }
  const x = road.x + rightX(h) * (half + 2), z = road.z + rightZ(h) * (half + 2);
  return { x, z, side: 1, h: wrap(headingOf(road.x - x, road.z - z)), edge: half };
}
// קיר של בניין מול המדרכה (קרן מהמדרכה החוצה מהכביש) → {x,z,h} לדלת, או null
export function wallSpot(E, curb, road) {
  const C = E.api('city');
  if (!C || !C.raycast) return null;
  const dx = curb.x - road.x, dz = curb.z - road.z, L = Math.hypot(dx, dz) || 1;
  const y = groundY(E, curb.x, curb.z) + 1.2;
  const back = 1.5; // מתחילים קצת לפני המדרכה (קיר צמוד למדרכה)
  const hit = C.raycast({ x: curb.x - (dx / L) * back, y, z: curb.z - (dz / L) * back }, { x: dx / L, y: 0, z: dz / L }, 16 + back);
  if (!hit || hit.distance < back + 0.4 || Math.abs(hit.normal.y) > 0.3) return null;
  let nx = hit.normal.x, nz = hit.normal.z;
  if (nx * dx + nz * dz > 0) { nx = -nx; nz = -nz; } // הנורמל פונה אל הכביש
  const nl = Math.hypot(nx, nz) || 1;
  nx /= nl; nz /= nl;
  // רוחב קיר מספיק לדלת: בודקים שתי קרניים בצדדים
  for (const s of [-0.8, 0.8]) {
    const ox = hit.point.x + nz * s + nx * 1.2, oz = hit.point.z - nx * s + nz * 1.2;
    const h2 = C.raycast({ x: ox, y, z: oz }, { x: -nx, y: 0, z: -nz }, 2.4);
    if (!h2 || Math.abs(h2.distance - 1.2) > 0.35) return null;
  }
  return { x: hit.point.x + nx * 0.08, z: hit.point.z + nz * 0.08, h: wrap(headingOf(nx, nz)), wall: true };
}

// ---------- המופע (אחד; side.js יוצר אותו ומעביר את המצב השמור S.dlv) ----------
let INST = null;

// ---------- המקום של חפץ ברכב (גם הפעולות האמיתיות במשימות — missions/actions) (object3d: x ימינה, y למעלה מהקרקע, z אחורה) ----------
export function carSlotFor(E, vid, k, total, spec) {
  const V = E.api('vehicles');
  const v = V.get(vid);
  const sp = v && V.spec ? V.spec(v.type) : null;
  const info = sp || { len: 4.5, w: 1.8, h: 1.5, kind: 'car', seats: 5 };
  const L = info.len, W = info.w;
  const T = V.trunkOf ? V.trunkOf(vid) : null;
  if (T) return trunkSlot(T, k, total, spec.size || [0.4, 0.3, 0.3]);
  const dd = (CAR_DIMS[v && v.type]) || null;
  const col = k % 2, row = Math.floor(k / 2);
  const sx = total > 1 ? (col ? 1 : -1) * W * 0.18 : 0;
  const size = spec.size || [0.4, 0.3, 0.3];
  if (dd && dd.bed) {
    // ארגז הטנדר
    const z = L / 2 - 0.35 - row * 0.55 - size[2] / 2;
    return { x: sx, y: dd.bed, z };
  }
  if (info.kind !== 'car') return { x: sx, y: dd ? dd.floor : 1.0, z: L / 2 - 0.5 - row * 0.6 };
  if ((info.seats || 4) <= 2) {
    const s = V.seat ? V.seat(vid, 'passenger') : null;
    return s ? { x: s.x, y: s.y + 0.05 + row * size[1], z: s.z } : { x: W * 0.22, y: 0.5, z: 0 };
  }
  // תא המטען / המושב האחורי (נראה מבעד לחלונות)
  const y = dd ? dd.cargo : 0.55;
  const z = dd ? dd.z - row * 0.45 : L * 0.22 - row * 0.45;
  return { x: sx, y, z };
}
// נקודת הגישה לתא המטען (בעולם): מאחורי הרכב; לטנדר — ליד הדופן האחורית
// חפץ על רצפת התא: שני טורים, ומהדלת פנימה; אין מקום — שכבה שנייה. s — קנה מידה, כשהחפץ גבוה מהתא
function trunkSlot(t, k, total, size) {
  if (t.aisle) { const [a, b] = t.aisle, q = trunkSlot({ ...t, aisle: null, hw: (b - a) / 2 }, k, total, size); q.x += (a + b) / 2; return q; } // אמבולנס: בין הספסל לארון
  const [w, h, d] = size, room = t.top - t.floor - 0.03, deep = t.z1 - t.z0 - 0.04;
  const s = Math.max(0.5, Math.min(1, room / Math.max(0.05, h), deep / Math.max(0.05, d), (t.hw * 2) / Math.max(0.05, w)));
  const W = w * s, H = h * s, L = d * s, cols = total > 1 && t.hw * 2 > W * 2 + 0.05 ? 2 : 1, rows = Math.max(1, Math.min(4, Math.floor((deep + 0.04) / (L + 0.05)))), n = cols * rows, i = k % n, layer = Math.floor(k / n);
  const x = cols > 1 ? (i % 2 ? 1 : -1) * Math.min(t.hw - W / 2, W / 2 + 0.08) : 0;
  const back = 0.05 + L / 2 + Math.floor(i / cols) * (L + 0.05);
  return { x, y: t.floor + 0.006 + Math.min(layer * H, Math.max(0, room - H)), z: t.front ? t.z0 + back : t.z1 - back, s }; // תא קדמי: מהחרטום פנימה
}
// המטען נכנס לתא: הקבוצה על הרכב, במקומה, ומחליקה לשם מהידיים (רק ציור; המקום הסופי נקבע מיד)
const _wp = new THREE.Vector3(), GLIDE = 0.35;
export function stow(group, obj, sl, ry = 0) {
  const seen = group.parent && group.visible !== false; if (seen) group.getWorldPosition(_wp);
  group.removeFromParent(); obj.add(group);
  group.position.set(sl.x, sl.y, sl.z); group.rotation.set(0, ry, 0); group.scale.setScalar(sl.s || 1);
  if (!seen) return;
  obj.updateWorldMatrix(true, false); obj.worldToLocal(_wp);
  if (_wp.distanceTo(group.position) > 4) return;
  glide(group, _wp.clone());
}
/** מהתא לידיים: הנקודה שהיה בה (בעולם) — ומשם אל המקום שהשחקן מחזיק בו */
export function unstow(group, from) { group.scale.setScalar(1); if (from && group.parent) { group.parent.updateWorldMatrix(true, false); const p = group.parent.worldToLocal(from.clone()); if (p.distanceTo(group.position) < 4) glide(group, p); } }
function glide(group, from) {
  const home = group.parent, last = new THREE.Vector3(NaN), to = group.position.clone(); let t = 0;
  const fx = addFx({ frame(dt) {
    if (group.parent !== home) { removeFx(fx); return; }
    if (!last.equals(group.position)) to.copy(group.position); // מי שמחזיק אותו הזיז אותו
    t += dt; const e = Math.min(1, t / GLIDE), k = e * e * (3 - 2 * e);
    group.position.lerpVectors(from, to, k); group.position.y += Math.sin(Math.PI * k) * 0.12; last.copy(group.position);
    if (e >= 1) { group.position.copy(to); removeFx(fx); }
  } });
}
// השחקן ברגל ליד הרכב (בשלב של העמסה או פריקה): המכסה נפתח, ועד הקיר שמאחור — לא דרכו
function liftTrunk(E, vid, v, L, t) {
  const V = E.api('vehicles'), p = E.pos(); if (!V.openTrunk || p.vid) return;
  const sg = t.front ? -1 : 1, fx = fwdX(v.heading) * sg, fz = fwdZ(v.heading) * sg, d = Math.hypot(p.x - v.x + fx * L / 2, p.z - v.z + fz * L / 2), open = V.trunkAt(vid) > 0;
  if (d > (open ? 6 : 4.2)) return;
  V.openTrunk(vid, open ? {} : { free: freeBehind(E, vid, v, L, t) });
}
function freeBehind(E, vid, v, L, t) {
  if (t.front) return 99; // המכסה הקדמי עולה מעל הרכב ולא בולט
  const V = E.api('vehicles'), C = E.api('city'), fx = fwdX(v.heading), fz = fwdZ(v.heading), rx = Math.cos(v.heading), rz = Math.sin(v.heading), y0 = Number.isFinite(v.y) ? v.y : groundY(E, v.x, v.z); let m = 99;
  if (C && C.raycast) for (const y of [t.lip + 0.15, Math.max(1.3, t.p || 0) + 0.2]) for (const s of [-1, 0, 1]) {
    const x = v.x - fx * (L / 2 - 0.3) + rx * s * t.hw, z = v.z - fz * (L / 2 - 0.3) + rz * s * t.hw, h = C.raycast({ x, y: y0 + y, z }, { x: -fx, y: 0, z: -fz }, 2.4);
    if (h && h.distance > 0.3) m = Math.min(m, h.distance - 0.3);
  }
  const o = V.nearest && V.nearest(v.x - fx * (L / 2 + 1), v.z - fz * (L / 2 + 1), 5, (q) => q.id !== vid), ov = o && V.get(o);
  if (ov) { const sp = V.spec(ov.type) || {}, a = Math.abs(Math.cos(ov.heading - v.heading)), b = Math.abs(Math.sin(ov.heading - v.heading)), dx = ov.x - v.x, dz = ov.z - v.z, back = -(dx * fx + dz * fz), side = Math.abs(dx * rx + dz * rz), l = sp.len || 4.5, w = sp.w || 1.8; if (back > 0 && side < t.hw + (w * a + l * b) / 2) m = Math.min(m, Math.max(0, back - L / 2 - (l * a + w * b) / 2)); }
  return Math.max(0, m - 0.06);
}
/** החפץ האחרון נכנס או יצא: המכסה נסגר */
export function shutTrunk(E, vid, wait = 0.6) { const V = E.api('vehicles'); if (V && V.closeTrunk) V.closeTrunk(vid, wait); }
/** near — צמוד לרכב, כמו פעם (קיר קרוב מאחור) */
export function trunkPointOf(E, vid, near = false) {
  const V = E.api('vehicles');
  const v = V.get(vid);
  if (!v) return null;
  const sp = V.spec ? V.spec(v.type) : null;
  const L = sp ? sp.len : 4.5, t = V.trunkOf ? V.trunkOf(vid) : null;
  if (t) liftTrunk(E, vid, v, L, t);
  // המכסה עובר בדרך למעלה (או יורד): עומדים קצת רחוק יותר ממה שהוא בולט
  return trunkSpot(v, L, t, near);
}
function trunkSpot(v, L, t, near) {
  const back = L / 2 + (near || !t ? 0.75 : Math.max(0.75, Math.min(1.6, trunkSweep(t) + 0.3)));
  if (t && t.front) return { x: v.x + fwdX(v.heading) * back, z: v.z + fwdZ(v.heading) * back, heading: wrap(v.heading + Math.PI), side: 'hood' }; // המנוע מאחור: התא מקדימה
  return { x: v.x - fwdX(v.heading) * back, z: v.z - fwdZ(v.heading) * back, heading: v.heading };
}
/** רק הנקודה, בלי לפתוח: איפה עומדים ליד התא (מאחור, או מקדימה כשהמנוע מאחור) */
export function trunkStand(E, vid) {
  const V = E.api('vehicles'), v = V.get(vid); if (!v) return null;
  const sp = V.spec ? V.spec(v.type) : null; return trunkSpot(v, sp ? sp.len : 4.5, V.trunkOf ? V.trunkOf(vid) : null, false);
}


export function createDelivery(E, cfg, jobDef, state) {
  if (!cfg || !cfg.shops || !cfg.parcels) return null;
  const T = cfg.texts || {};
  // המצב השמור (side.js: S.dlv) — דרך פונקציה, כי load מחליף את האובייקט
  const SS = () => { const o = (typeof state === 'function' ? state() : state) || {}; o.special = o.special || {}; return o; };
  const variants = new Map(((jobDef && jobDef.variants) || []).map((v) => [v.id, v]));
  let RUN = null; // הסבב הפעיל (חזותי + מצב), גם קצת אחרי הסיום
  let meterEl = null;

  const rnd = () => E.rng().next();
  const pick = (a) => a[Math.floor(rnd() * a.length) % a.length];
  const poiOf = (id) => E.api('world').poi(id);
  const poiName = (id) => { const p = poiOf(id); return p ? p.name : id; };
  const rank = () => {
    try { const j = (E.api('economy').jobs() || []).find((x) => x.id === 'delivery'); return clamp((j && j.rank) || 1, 1, 5); } catch { return 1; }
  };

  // נקודת כביש שקטה (רחוב/סמטה, לא גשר, לא מים) במרחק lo..hi מנקודה
  function streetNear(from, lo, hi) {
    const net = E.env().net;
    if (!net || !net.count) return { x: from.x + lo, z: from.z, heading: 0, cls: 'street' };
    let best = null;
    for (let k = 0; k < 40; k++) {
      const a = rnd() * Math.PI * 2, r = lo + rnd() * (hi - lo);
      const x = clamp(from.x + Math.cos(a) * r, 160, 3840), z = clamp(from.z + Math.sin(a) * r, 160, 3840);
      const q = net.nearest(x, z, { maxDist: 120, filter: (e) => !e.bridge && (e.cls === 'street' || e.cls === 'lane') });
      if (!q || E.isWater(q.x, q.z)) continue;
      const d = D(q, from);
      if (d < lo * 0.7) continue;
      best = { x: Math.round(q.x * 10) / 10, z: Math.round(q.z * 10) / 10, heading: q.heading, cls: q.cls };
      break;
    }
    return best || { x: from.x + lo, z: from.z, heading: 0, cls: 'street' };
  }
  const roadAt = (spec) => {
    const p = E.place(spec, 'road');
    if (!p) return null;
    const net = E.env().net;
    const q = net && net.count ? net.nearest(p.x, p.z, { maxDist: 60, filter: (e) => !e.bridge && e.cls !== 'highway' }) : null;
    return q ? { x: q.x, z: q.z, heading: q.heading, cls: q.cls } : { x: p.x, z: p.z, heading: p.heading || 0, cls: 'street' };
  };

  // יעד באי הדקל: הגרלה לפי הזרע (cfg.island.chance), או רחוב שכבר נפל על האי → כתובת של וילה.
  // force.island — 'villa' | 'hotel' | 'marina' (משימות צד ובדיקות)
  function islandStop(stop, seed, force) {
    const C = cfg.island;
    if (!C || !poiOf('palm_island')) return null;
    let kind = (force && force.island) || null;
    if (!kind && !force && hash01(seed) < C.chance) { const h = hash01(seed + 1); kind = h < C.hotel ? 'hotel' : h < C.hotel + C.marina ? 'marina' : 'villa'; }
    const there = onIsland(stop);
    if (!kind && !there) return null;
    if (kind === 'hotel' || kind === 'marina') {
      const id = kind === 'hotel' ? 'palm_hotel' : 'palm_marina';
      const q = roadAt(id);
      if (q) return { ...q, poi: id, label: `${poiName(id)}, ${PALM.name}` };
    }
    const all = villaStops(E.env().net);
    const v = there && !kind ? nearestVilla(E.env().net, stop) : all[Math.floor(hash01(seed + 2) * all.length) % all.length];
    return v ? { x: v.x, z: v.z, heading: v.heading, cls: v.cls, poi: null, label: v.label, number: v.number } : null;
  }

  // ---------- הגדרת העבודה ----------
  // force (בדיקות): {shop, types:[...]} — חנות וחבילות קבועות
  function makeJob(here, force) {
    here = here || E.pos();
    force = force || null;
    const r = rank();
    const n = force && force.types ? clamp(force.types.length, 1, 4) : clamp((cfg.perRank && cfg.perRank[r - 1]) || 1, 1, 4);
    // החנות: מהקרובות לשחקן (עד 1.2 ק"מ), אחרת כל חנות
    const shops = cfg.shops.filter((s) => poiOf(s.poi));
    if (!shops.length) return null;
    const near = shops.filter((s) => D(poiOf(s.poi), here) < 1200);
    // force (משימות צד, jobs/gigs.json): {shop, types, to:[POI לכל חבילה], title, giver, kind, intro, done, gig}
    const shop = (force && force.shop && shops.find((x) => x.id === force.shop)) || pick(near.length ? near : shops);
    let road = roadAt(shop.poi);
    if (!road) return null;
    if (shop.spot) {
      // כמה חנויות באותו מקום — כל דוכן במקום אחר לאורך הכביש
      const net = E.env().net;
      const k = shop.spot % 2 ? shop.spot * 16 : -shop.spot * 9;
      const q = net && net.count ? net.nearest(road.x + fwdX(road.heading) * k, road.z + fwdZ(road.heading) * k, { maxDist: 40, filter: (e) => !e.bridge && e.cls !== 'highway' }) : null;
      if (q) road = { x: q.x, z: q.z, heading: q.heading, cls: q.cls };
    }
    const goods = shop.goods.filter((g) => cfg.parcels[g]);
    const parcels = [];
    const stops = [];
    let prev = road;
    const usedTo = new Set();
    for (let i = 0; i < n; i++) {
      const type = force && force.types && cfg.parcels[force.types[i]] ? force.types[i] : pick(goods);
      const spec = cfg.parcels[type];
      // היעד: POI קבוע (to), אחרת דלת ברחוב
      let stop = null;
      const fto = force && force.to ? [].concat(force.to[i] || []) : null;
      const tos = (fto && fto.length ? fto : spec.to || []).filter((id) => poiOf(id) && !usedTo.has(id) && !closedNow(E, id));
      if (tos.length) {
        const id = tos.slice().sort((a, b) => D(poiOf(b), prev) - D(poiOf(a), prev))[0];
        usedTo.add(id);
        const q = roadAt(id);
        if (q) stop = { ...q, poi: id, label: poiName(id) };
      }
      if (!stop) {
        const L = i === 0 ? cfg.legDist.first : cfg.legDist.next;
        const q = streetNear(prev, L[0], L[1]);
        const dd = E.api('world').district ? E.api('world').district(q.x, q.z) : null;
        stop = { ...q, poi: null, label: dd && dd.name ? fmt(T.street, { district: String(dd.name).replace(/^ה/, '') }) : T.door };
      }
      // הלקוח והדלת (אותו סדר הגרלות כמו תמיד — גם כשהיעד מוחלף לאי)
      const pc = pickCustomer(i), ck = stop.poi === SHUL ? 'man' : pc; // בבית הכנסת — הגבאי
      const seed = Math.floor(rnd() * 1e6);
      let number = 2 + Math.floor(rnd() * 60);
      const surname = pick(SURNAMES);
      // אי הדקל (r4-island): חלק מהדלתות — וילות, מלון הדקל או המרינה; בחירה לפי הזרע של הדלת, בלי לצרוך אקראיות
      if (!stop.poi) { const isle = islandStop(stop, seed, force); if (isle) { stop = isle; if (isle.number) number = isle.number; } }
      // אל האי ומתוכו — אורך הנסיעה האמיתי (דרך הגשר), לא קו אווירי
      const dist = Math.max(80, onIsland(stop) || onIsland(prev) ? roadDist(E.env().net, prev, stop) : D(prev, stop) * 1.3);
      const tm = cfg.time;
      const time = Math.max(tm.minLeg || 60, Math.round(((tm.base + tm.perMeter * dist) * (spec.timeMul || 1)) / 5) * 5) + (i ? tm.handoff || 0 : 0);
      stops.push({ x: stop.x, z: stop.z, heading: stop.heading, cls: stop.cls || 'street', poi: stop.poi, label: stop.label, dist: Math.round(dist), time, customer: ck, seed, number, surname });
      parcels.push({ type, stop: i });
      prev = stop;
    }
    // משימה מיוחדת (המשחק הקודם): לכל דרגה מ-2 עד הנוכחית שעוד לא הושלמה
    let special = null;
    for (let k = 2; k <= r; k++) if (!SS().special[k]) { special = k; break; }
    const shopName = brandName(shop.brand);
    const first = cfg.parcels[parcels[0].type];
    const what = first.name;
    if (force && force.gig) special = null; // משימת צד — בלי "המשימה המיוחדת" של הדרגה
    const title = (force && force.title) || (special ? fmt(T.specialTitle, { r: special }) : n > 1 ? fmt(T.routeTitle, { n }) : T.title || 'משלוחים');
    const g = (force && force.kind) || ((jobDef && jobDef.giver) === 'rivi' || !jobDef ? 'msg' : 'call');
    const introLines = [];
    if (force && force.intro) introLines.push(...force.intro);
    else {
    const v0 = first.variant && variants.get(first.variant);
    if (first.intro) introLines.push({ id: 'dlv.intro.' + parcels[0].type, char: 'rivi', text: first.intro });
    else if (v0 && v0.intro && v0.intro.length) introLines.push(...v0.intro);
    if (n > 1) introLines.push({ id: 'dlv.intro.route', char: 'rivi', text: `סבב של ${n} חבילות מ${shopName}. כל דלת — שעון משלה. תתחיל מהקרובה.` });
    if (special) introLines.push({ id: 'dlv.intro.special', char: 'rivi', text: fmt(T.specialOn, { r: special }) });
    }
    // הכלל של כל סוג מטען בסבב — שורה בכרטיס ההוראות (note) ובמד
    const kinds = [...new Set(parcels.map((p) => cargoKind(cfg, cfg.parcels[p.type])).filter(Boolean))];
    const note = kinds.map((k) => (cfg.kinds && cfg.kinds[k] && cfg.kinds[k].rule) || '').filter(Boolean).join(' ');
    // סיום: שורות של דמויות הצוות (לא "לקוח" — הלקוח מדבר בדלת)
    const doneLines = force && force.done ? force.done.slice() : [];
    if (!(force && force.done)) for (const p of parcels) {
      const v = cfg.parcels[p.type].variant && variants.get(cfg.parcels[p.type].variant);
      for (const l of (v && v.done) || []) if (l.char !== 'client' && !doneLines.some((x) => x.id === l.id)) doneLines.push(l);
    }
    const steps = [
      { id: 'job.delivery.shop', type: 'dlv_shop', needVehicle: true, objective: n > 1 ? fmt(T.toShopMany, { shop: heb('ל', shopName), n }) : fmt(T.toShop, { shop: heb('ל', shopName), what }) },
      // ckpt: false — בלי נקודת ביניים (guard.js): החבילות של הסבב חיות רק בזיכרון, ו"נסה שוב" מתחיל מהחנות
      { id: 'job.delivery.load', type: 'dlv_load', ckpt: false, onFoot: true, interact: true, objective: fmt(T.walkToParcel, { parcel: what }) },
    ];
    for (let i = 0; i < n; i++) {
      steps.push({ id: `job.delivery.drive${i + 1}`, type: 'dlv_drive', ckpt: false, needVehicle: true, stop: i, objective: n > 1 ? fmt(T.drive, { where: stops[i].label, i: i + 1, n }) : fmt(T.driveOne, { where: stops[i].label }) });
      steps.push({ id: `job.delivery.hand${i + 1}`, type: 'dlv_hand', ckpt: false, onFoot: true, interact: true, stop: i, objective: T.carryToDoor });
    }
    // השכר הצפוי (בלי בונוס זמן) — לכרטיס ההוראות; הסכום הסופי נקבע במסירות (finishRoute)
    const est = stops.reduce((a, q) => a + expectedPay(E, 'delivery', { distance: q.dist, dist: q.dist, timeLimit: q.time, time: q.time }, 120 + 0.08 * q.dist), 0);
    return {
      id: force && force.gig ? 'gig:' + force.gig : 'job:delivery', kind: 'job', job: 'delivery', title, giver: (force && force.giver) || (jobDef && jobDef.giver) || 'rivi', chapter: 0,
      gig: (force && force.gig) || null, summary: (force && force.summary) || '', note,
      start: { at: shop.poi }, intro: { kind: g, lines: introLines }, steps,
      reward: { money: est }, est, bad: (force && force.bad) || null, badKind: g, done: doneLines.length ? [{ do: g, lines: doneLines.slice(0, 2) }] : [],
      fail: { kind: g, lines: failLines(parcels[0].type) }, variant: first.variant || null,
      dlv: { shop: { id: shop.id, brand: shop.brand, name: shopName, poi: shop.poi, road }, parcels, stops, special, rank: r, n },
    };
  }
  function pickCustomer() {
    const C = cfg.customers || { man: { weight: 1 } };
    const tot = Object.values(C).reduce((s, c) => s + (c.weight || 0), 0) || 1;
    let x = rnd() * tot;
    for (const [k, c] of Object.entries(C)) { x -= c.weight || 0; if (x <= 0) return k; }
    return 'man';
  }
  function failLines(type) {
    const spec = cfg.parcels[type] || {};
    const v = spec.variant && variants.get(spec.variant);
    if (spec.fail) return [{ id: 'dlv.fail.' + type, char: 'rivi', text: spec.fail }];
    return (v && v.fail) || [];
  }

  // ---------- הסבב בזמן ריצה ----------
  function buildRun(M) {
    disposeRun();
    const R = M.def.dlv;
    const root = new THREE.Group();
    root.name = 'delivery-job';
    const render = E.api('render');
    if (render && render.add) render.add(root);
    const run = {
      M, def: M.def, R, root, t: 0, t0: null, vid: null, carry: null, parcels: [], doors: new Map(), stand: null, marker: markerMesh(),
      grace: 0, last: null, hitT: 0, roughT: 0, msgT: 0, pays: [], late: 0, ending: 0, done: false, failed: null, meterT: 0, shopSpot: null,
    };
    root.add(run.marker.group);
    // הדוכן והחבילות עליו
    const road = R.shop.road;
    const spot = curbSpot(E, road, 2.6);
    run.shopSpot = spot;
    const st = standMesh(R.shop.brand);
    st.group.position.set(spot.x, groundY(E, spot.x, spot.z), spot.z);
    st.group.rotation.y = -spot.h;
    root.add(st.group);
    run.stand = st;
    const n = R.parcels.length;
    R.parcels.forEach((p, i) => {
      const spec = { ...cfg.parcels[p.type], type: p.type };
      spec.kind = cargoKind(cfg, spec);
      const mesh = parcelMesh(spec, R.shop.brand);
      const lx = n > 1 ? -0.6 + (1.2 * i) / (n - 1) : 0;
      const local = new THREE.Vector3(lx, st.top, 0.05);
      st.group.add(mesh.group);
      mesh.group.position.copy(local);
      mesh.group.rotation.y = (i % 2 ? 0.25 : -0.15);
      run.parcels.push({ ...spec, idx: i, stop: p.stop, mesh, state: 'shop', cond: 100, local, hits: 0, rough: 0, heat: 100 });
    });
    RUN = run;
    return run;
  }
  function disposeRun() {
    const run = RUN;
    if (!run) return;
    RUN = null;
    for (const p of run.parcels) { letGo(p); p.mesh.dispose(); }
    for (const d of run.doors.values()) { if (d.door) d.door.dispose(); if (d.cust) d.cust.dispose(); }
    if (run.stand) run.stand.dispose();
    run.marker.dispose();
    const render = E.api('render');
    if (render && render.remove) render.remove(run.root);
    run.root.removeFromParent();
    showMeter(null);
  }
  const runOf = (M) => (RUN && RUN.M === M ? RUN : null);

  // המקום ברכב ונקודת תא המטען — משותפים (carSlotFor / trunkPointOf למעלה; גם missions/actions משתמשות בהם)
  const carSlot = (vid, k, total, spec) => carSlotFor(E, vid, k, total, spec);
  const trunkPoint = (vid) => trunkPointOf(E, vid);

  function attachToCar(run, p, vid) {
    const V = E.api('vehicles');
    const obj = V.object3d ? V.object3d(vid) : null;
    const k = run.parcels.filter((q) => q.state === 'car').length;
    const total = run.parcels.length;
    const s = carSlot(vid, k, total, p);
    const at = p.mesh.group.parent ? p.mesh.group.getWorldPosition(new THREE.Vector3()) : null;
    letGo(p);
    if (obj) {
      if (at) { run.root.add(p.mesh.group); run.root.updateWorldMatrix(true, false); p.mesh.group.position.copy(run.root.worldToLocal(at)); }
      stow(p.mesh.group, obj, s, k % 2 ? 0.12 : -0.08);
      p.inObj = true;
    } else {
      run.root.add(p.mesh.group); // בלי מודל לרכב (גיבוי): צמוד לרכב בכל צעד
      p.inObj = false;
      p.slot = s;
    }
    p.state = 'car';
    p.vid = vid;
    // הרכב עם החבילות הוא "רכב המשימה": נהרס או טבע — העבודה נכשלת עם "נסה שוב" (engine.wreckCheck), ולא "חזור אליו" לנצח
    run.M.vehicles.cargo = vid;
  }
  // החבילה בידיים של יוסף (player.setAction — תנוחת סחיבה, כמו בפעולות של הסיפור): ארגז בשתי ידיים, כבד — נמוך, קטן — ביד אחת
  function holdParcel(run, p) {
    const from = p.state === 'car' ? p.mesh.group.getWorldPosition(new THREE.Vector3()) : null;
    p.mesh.group.scale.setScalar(1);
    p.mesh.group.removeFromParent();
    p.mesh.group.rotation.set(0, 0, 0);
    p.state = 'carry';
    run.carry = p;
    const P = E.api('player');
    const sz = p.size || [0.4, 0.3, 0.3];
    const kind = Math.max(...sz) < 0.3 ? 'carrySmall' : p.shape === 'crate' ? 'carryHeavy' : 'carry';
    p.inHands = !!(P && P.setAction);
    if (p.inHands) P.setAction(kind, { prop: p.mesh.group, dz: -Math.max(0, sz[2] / 2 - 0.13) });
    else { run.root.add(p.mesh.group); placeCarry(run); }
    if (from) unstow(p.mesh.group, from);
  }
  // מוציאים מהידיים (ומההורה הקודם) — לפני שמניחים ברכב / מוסרים / מוחקים
  function letGo(p) {
    if (p.inHands) { p.inHands = false; const P = E.api('player'); if (P && P.setAction) P.setAction(null); }
    p.mesh.group.removeFromParent();
  }
  function placeCarry(run) {
    const p = run.carry;
    if (!p || p.inHands) return;
    const pos = E.api('player').position() || E.pos();
    const h = Number.isFinite(pos.heading) ? pos.heading : 0;
    const y0 = Number.isFinite(pos.y) ? pos.y : groundY(E, pos.x, pos.z);
    const sz = p.size || [0.4, 0.3, 0.3];
    p.mesh.group.position.set(pos.x + fwdX(h) * (0.3 + sz[2] / 2), y0 + 1.08 - sz[1] * 0.45, pos.z + fwdZ(h) * (0.3 + sz[2] / 2));
    p.mesh.group.rotation.y = -h;
  }

  // ---------- הדלת והלקוח ----------
  function ensureDoor(run, i) {
    let d = run.doors.get(i);
    if (d) return d;
    const st = run.R.stops[i];
    if (st.poi === SHUL) {
      // בית הכנסת הגדול: אין כאן דלת של בית — הגבאי מחכה על המדרכה, ליד הכניסה לרחבה, ואחר כך הולך פנימה
      const h = shulH(0, 1), [x, z] = shulPt(GAP_V * 3, 105.5), y = groundY(E, x, z), [ix, iz] = shulPt(GAP_V * 3, 70); // מול מרווח בין עמודונים
      d = { door: { group: new THREE.Group(), setOpen() {}, dispose() {} }, spot: { x, z, h }, y, front: { x: x + fwdX(h) * 1.45, z: z + fwdZ(h) * 1.45 }, cust: null, phase: 'closed', t: 0, open: 0, talkT: 0, said: false, wall: false, gone: false, outdoor: { x: ix, z: iz } };
      run.doors.set(i, d);
      ensureCustomer(run, i);
      return d;
    }
    const road = { x: st.x, z: st.z, heading: st.heading, cls: st.cls };
    const curb = curbSpot(E, road, 2.4);
    const wall = wallSpot(E, curb, road);
    const spot = wall || { x: road.x + (curb.x - road.x) * ((curb.edge + 4) / (curb.edge + 2.4)), z: road.z + (curb.z - road.z) * ((curb.edge + 4) / (curb.edge + 2.4)), h: curb.h };
    if (!wall && insideBuilding(E, spot.x, spot.z)) { spot.x = curb.x; spot.z = curb.z; }
    const door = doorMesh(st.seed, !wall, st.number, st.surname);
    const y = groundY(E, spot.x - fwdX(spot.h) * 0.4, spot.z - fwdZ(spot.h) * 0.4);
    door.group.position.set(spot.x, y, spot.z);
    door.group.rotation.y = -spot.h;
    run.root.add(door.group);
    const front = { x: spot.x + fwdX(spot.h) * 1.45, z: spot.z + fwdZ(spot.h) * 1.45 };
    d = { door, spot, y, front, cust: null, phase: 'closed', t: 0, open: 0, talkT: 0, said: false, wall: !!wall, gone: false };
    run.doors.set(i, d);
    try { prebuildNpc(customerLook(st.customer, st.seed)); } catch { /* ייבנה כשיופיע */ } // הלקוח מאחורי הדלת
    return d;
  }
  function ensureCustomer(run, i) {
    const d = ensureDoor(run, i);
    if (d.cust) return d.cust;
    const st = run.R.stops[i];
    try {
      const c = customerMesh(st.customer, st.seed, !!d.outdoor);
      // מחכה בתוך הבית, מאחורי הדלת
      const h = d.spot.h;
      c.pos = d.outdoor ? { x: d.spot.x, z: d.spot.z } : { x: d.spot.x - fwdX(h) * 0.55, z: d.spot.z - fwdZ(h) * 0.55 };
      c.h = h;
      c.group.position.set(c.pos.x, d.y, c.pos.z);
      c.group.rotation.y = -h;
      c.group.visible = false;
      run.root.add(c.group);
      d.cust = c;
    } catch (e) {
      d.cust = null;
      d.noCust = true;
    }
    return d.cust;
  }
  // מצבי הדלת: closed → opening → out (הלקוח יוצא) → talk (מקבל ומדבר) → back (נכנס) → closing → closed
  function tickDoor(run, d, dt) {
    d.t += dt;
    const c = d.cust;
    const h = d.spot.h;
    const P = E.api('player').position() || E.pos();
    const inside = d.outdoor && d.phase === 'back' ? d.outdoor : { x: d.spot.x - fwdX(h) * 0.55, z: d.spot.z - fwdZ(h) * 0.55 };
    const outside = { x: d.spot.x + fwdX(h) * 0.38, z: d.spot.z + fwdZ(h) * 0.38 };
    let walking = false;
    if (c) {
      const want = d.phase === 'out' || d.phase === 'talk' ? outside : inside;
      if (d.open > 0.55 || d.phase === 'back') {
        const dx = want.x - c.pos.x, dz = want.z - c.pos.z, L = Math.hypot(dx, dz);
        if (L > 0.03) { const s = Math.min(L, 1.1 * dt); c.pos.x += (dx / L) * s; c.pos.z += (dz / L) * s; walking = true; }
      }
    }
    if (d.phase === 'opening' && d.open > 0.6) d.phase = 'out';
    if (d.phase === 'back' && !walking) d.phase = 'closing';
    const open = d.phase === 'opening' || d.phase === 'out' || d.phase === 'talk' || d.phase === 'back' ? 1 : 0;
    d.open += clamp(open - d.open, -dt * 2.2, dt * 2.2);
    if (d.phase === 'closing' && d.open < 0.03) d.phase = 'closed';
    d.door.setOpen(d.open);
    if (d.parcel && d.phase === 'closed') d.parcel.mesh.group.visible = false;
    if (!c) return;
    const dist = Math.hypot(P.x - c.pos.x, P.z - c.pos.z);
    c.group.visible = dist < 70 && ((d.outdoor && !d.gone) || (d.phase !== 'closed' && (d.open > 0.2 || d.phase === 'out' || d.phase === 'talk')));
    if (d.outdoor && d.phase === 'closing') d.gone = true;
    c.anim.set(walking ? 'walk' : 'stand');
    if (walking) c.anim.setWalk(1.0);
    let hh = walking && d.phase === 'back' ? wrap(h + Math.PI) : h;
    if ((d.phase === 'out' || d.phase === 'talk') && !walking) {
      // פונה אל השחקן, ומסתכל עליו
      const want2 = headingOf(P.x - c.pos.x, P.z - c.pos.z);
      hh = wrap(h + clamp(wrap(want2 - h), -0.9, 0.9));
      const py = (Number.isFinite(P.y) ? P.y : d.y) + 1.6;
      c.anim.setLook(-clamp(wrap(want2 - c.h), -1, 1), clamp(Math.atan2(py - (d.y + c.height * 0.94), dist || 1), -0.5, 0.5));
    } else c.anim.setLook(0, 0);
    c.h += clamp(wrap(hh - c.h), -3 * dt, 3 * dt);
    c.anim.talk(d.phase === 'talk' && d.talkT > 0);
    if (d.talkT > 0) d.talkT -= dt;
    if (c.group.visible) {
      c.b.setLod(dist > 16 ? 1 : 0);
      c.anim.update(dt);
      c.anim.apply();
    }
    const cy = d.outdoor && d.phase === 'back' ? walkY(sOf(c.pos.x, c.pos.z)) ?? d.y : d.y;
    c.group.position.set(c.pos.x, cy, c.pos.z);
    c.group.rotation.y = -c.h;
    // החבילה בידיים של הלקוח
    if (d.parcel && d.phase !== 'closed') {
      const sz = d.parcel.size || [0.4, 0.3, 0.3];
      d.parcel.mesh.group.position.set(c.pos.x + fwdX(c.h) * (0.24 + sz[2] / 2), cy + c.height * 0.6 - sz[1] * 0.4, c.pos.z + fwdZ(c.h) * (0.24 + sz[2] / 2));
      d.parcel.mesh.group.rotation.y = -c.h;
    }
  }

  // ---------- המד על המסך ----------
  function showMeter(info) {
    if (typeof document === 'undefined') return;
    if (!info) { if (meterEl) meterEl.style.display = 'none'; return; }
    if (!meterEl) {
      if (!document.getElementById('tc-dlv-style')) {
        const s = document.createElement('style');
        s.id = 'tc-dlv-style';
        s.textContent = `.tc-dlv{position:fixed;left:14px;top:114px;z-index:30;direction:rtl;font-family:${FONT};background:rgba(14,18,24,.9);color:#f3f1ea;border-radius:12px;padding:8px 10px 9px;min-width:178px;max-width:220px;box-shadow:0 4px 18px rgba(0,0,0,.35);pointer-events:none;border:1px solid rgba(255,255,255,.12)}
.tc-dlv-h{display:flex;justify-content:space-between;gap:8px;font-size:12px;font-weight:700;opacity:.92;margin-bottom:5px}.tc-dlv-h b{color:#ffd23f;font-variant-numeric:tabular-nums}.tc-dlv-h b.late{color:#ff6b5e}
.tc-dlv-r{margin-top:5px}.tc-dlv-n{display:flex;justify-content:space-between;font-size:12px;gap:6px}.tc-dlv-n i{font-style:normal;font-size:10px;background:#c8202a;color:#fff;border-radius:4px;padding:0 4px;margin-inline-start:4px}
.tc-dlv-b{height:6px;border-radius:3px;background:rgba(255,255,255,.16);overflow:hidden;margin-top:3px}.tc-dlv-b span{display:block;height:100%;border-radius:3px;transition:width .25s}
.tc-dlv-f{font-size:11px;opacity:.85;margin-top:3px}.tc-dlv-rule{font-size:11px;font-weight:500;opacity:.85;margin-top:6px;line-height:1.35;border-top:1px solid rgba(255,255,255,.12);padding-top:5px}
.tc-dlv-r.hit{animation:tcDlvHit .5s}@keyframes tcDlvHit{0%{transform:translateX(0)}25%{transform:translateX(-4px)}50%{transform:translateX(4px)}100%{transform:translateX(0)}}
@media (max-width:640px){.tc-dlv{left:8px;top:auto;bottom:150px;min-width:150px}}`;
        document.head.appendChild(s);
      }
      meterEl = document.createElement('div');
      meterEl.className = 'tc-dlv';
      meterEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(meterEl);
    }
    meterEl.style.display = '';
    const rows = info.rows.map((r) => {
      const c = Math.round(r.cond);
      const col = c > 70 ? '#4cd17b' : c > 40 ? '#f2c14e' : '#ff5e4e';
      const K = r.kind && cfg.kinds ? cfg.kinds[r.kind] : null;
      const badge = K ? `<i style="background:${K.color || '#c8202a'}">${K.badge || K.name}</i>` : r.fragile ? `<i>${T.fragile || 'שביר'}</i>` : '';
      if (r.kind === 'holy') {
        // ספרי קודש: לא אחוזים — "בלי מכות" או "מכה"
        const okH = !r.hits;
        return `<div class="tc-dlv-r${r.hit ? ' hit' : ''}"><div class="tc-dlv-n"><span>${r.name}${badge}</span><span style="color:${okH ? '#4cd17b' : '#ff5e4e'}">${okH ? 'בלי מכות ✓' : 'מכה ✗'}</span></div></div>`;
      }
      let fresh = '';
      if (r.heat != null && K) {
        const h = Math.round(r.heat);
        const hc = r.kind === 'cold' ? (h > 60 ? '#4dabf7' : h > 35 ? '#a5d8ff' : '#868e96') : h > 60 ? '#ff922b' : h > 35 ? '#ffc078' : '#868e96';
        fresh = `<div class="tc-dlv-n tc-dlv-f"><span>${K.meter || 'טריות'}</span><span>${h}%</span></div><div class="tc-dlv-b"><span style="width:${h}%;background:${hc}"></span></div>`;
      }
      return `<div class="tc-dlv-r${r.hit ? ' hit' : ''}"><div class="tc-dlv-n"><span>${r.name}${badge}</span><span>${c}%</span></div><div class="tc-dlv-b"><span style="width:${c}%;background:${col}"></span></div>${fresh}</div>`;
    }).join('');
    const rule = info.rule ? `<div class="tc-dlv-rule">${info.rule}</div>` : '';
    const html = `<div class="tc-dlv-h"><span>${T.meterTitle || 'מצב החבילות'}</span>${info.time != null ? `<b class="${info.late ? 'late' : ''}">${info.late ? (T.late || 'איחור') : fmtTime(info.time)}</b>` : ''}</div>${rows}${rule}`;
    if (meterEl.__h !== html) { meterEl.innerHTML = html; meterEl.__h = html; }
  }
  function syncMeter(run) {
    const list = run.parcels.filter((p) => p.state === 'car' || p.state === 'carry');
    if (!list.length || run.done) return showMeter(null);
    const next = run.parcels.find((p) => p.state !== 'done' && p.state !== 'door');
    const left = next && run.t0 != null ? deadlineOf(run, next.stop) - run.t : null;
    // שורת הכלל של הסוג (קצרה) — של החבילה הבאה
    const nk = next && next.kind && cfg.kinds ? cfg.kinds[next.kind] : null;
    const rule = nk && nk.short ? nk.short : null;
    showMeter({ rows: list.map((p) => ({ name: p.name, cond: p.cond, fragile: p.fragile >= 0.5, kind: p.kind, hits: p.hits, heat: p.kind && cfg.kinds && cfg.kinds[p.kind] && cfg.kinds[p.kind].fresh ? p.heat : null, hit: run.hitT > 0 && p.lastHit && run.t - p.lastHit < 0.6 })), time: left != null ? Math.max(0, left) : null, late: left != null && left < 0, rule });
  }
  function deadlineOf(run, i) {
    let t = run.t0 || 0;
    for (let k = 0; k <= i; k++) t += run.R.stops[k].time;
    return t;
  }

  // ---------- נזק: מכות ונהיגה פרועה ----------
  function damage(run, amount, why) {
    let worst = null;
    for (const p of run.parcels) {
      if (p.state !== 'car') continue;
      if (p.kind === 'holy') {
        // ספרי קודש: סופרים מכות וטלטולים (cargoPay), בלי "אחוזים"
        if (why === 'hit' && amount >= 3) {
          p.hits++; p.lastHit = run.t; p.mesh.shake(0.9, 0.7);
          if (p.hits === 1 || run.t - run.msgT > 2.5) { run.msgT = run.t; run.hitT = 0.6; E.flash(fmt(T.holyHit, { parcel: p.name }), 1600, 'warn'); }
        } else if (why === 'rough') {
          const lim = ((cfg.kinds && cfg.kinds.holy && cfg.kinds.holy.holy) || {}).rough ?? 4;
          const was = p.rough;
          p.rough += amount;
          if (amount > 0.02) p.mesh.shake(0.2, 0.2);
          if (was < lim * 0.5 && p.rough >= lim * 0.5) E.flash(fmt(T.rough, { parcel: p.name }), 1400, 'warn');
        }
        continue;
      }
      const f = Math.max(p.fragile || 0, 0.1);
      const before = p.cond;
      p.cond = Math.max(0, p.cond - amount * f);
      // רואים את זה: החבילה רועדת, ועדינה שנפגעה — נסדקת
      if (why === 'hit') p.mesh.shake(clamp01(amount / 25) + 0.3, 0.6); else if (f >= 0.5 && amount * f > 0.05) p.mesh.shake(0.25, 0.25);
      if (p.kind === 'fragile') p.mesh.setCrack(p.cond < 40 ? 2 : p.cond < 75 ? 1 : 0);
      if (p.cond < before - 0.01) { p.lastHit = run.t; if (!worst || before - p.cond > worst.d) worst = { p, d: before - p.cond }; }
      if (p.cond <= 0 && (p.fragile || 0) >= 0.5 && !run.failed) run.failed = p;
    }
    if (worst && why === 'hit' && worst.d >= 2 && run.t - run.msgT > 2.5) { run.msgT = run.t; run.hitT = 0.6; E.flash(fmt(T.hit, { parcel: worst.p.name, cond: Math.round(worst.p.cond) }), 1300, 'warn'); }
    if (worst && why === 'rough' && run.t - run.msgT > 5 && worst.p.fragile >= 0.5) { run.msgT = run.t; E.flash(fmt(T.rough, { parcel: worst.p.name }), 1400, 'warn'); }
  }
  function onCollision(run, e) {
    const p = E.pos();
    if (!run || !p.vid || e.vid !== run.vid || p.vid !== run.vid || run.grace > 0) return;
    const imp = Number(e.impulse) || 4;
    if (e.other === 'terrain' && imp < 6) return; // רעד של הכביש
    if (imp <= 3) return;
    damage(run, (imp - 2.5) * 6, 'hit');
  }
  function onLanded(run, e) {
    const p = E.pos();
    if (!run || !p.vid || e.vid !== run.vid || run.grace > 0) return;
    const air = Number(e.airtime) || 0, dist = Number(e.distance) || 0;
    if (air < 0.25 && dist < 3) return;
    damage(run, Math.min(70, air * 45 + dist * 0.6), 'hit');
  }
  function drivingTick(run, dt, p) {
    const V = E.api('vehicles');
    if (!p.vid || p.vid !== run.vid || !run.parcels.some((q) => q.state === 'car')) { run.last = null; return; }
    const v = V.get(p.vid);
    if (!v) { run.last = null; return; }
    const last = run.last;
    run.last = { x: v.x, z: v.z, speed: Number(v.speed) || 0, heading: v.heading };
    if (!last) return;
    // טלפורט / קפיצה (G, "נסה שוב", בדיקות) — לא נהיגה
    if (Math.hypot(v.x - last.x, v.z - last.z) > Math.max(8, Math.abs(last.speed) * dt * 3 + 3)) { run.grace = 1.2; return; }
    if (run.grace > 0) return;
    const sp = Number(v.speed) || 0;
    const along = (sp - last.speed) / dt;
    const yaw = wrap(v.heading - last.heading) / dt;
    const lat = Math.abs(sp * yaw);
    // הבלם במקלדת הוא "הכול או כלום" (~11 מ'/שנ'²): מה שמזיק לחבילה הוא לבלום ממהירות גבוהה, לא כל עצירה
    let ex = Math.max(0, lat - 7) + Math.max(0, Math.abs(along) - 6.5) * clamp01((Math.abs(sp) * 3.6 - 30) / 50);
    const tel = V.telemetry ? V.telemetry(p.vid) : null;
    if (tel && tel.slip > 0.35 && Math.abs(sp) > 6) ex += (tel.slip - 0.35) * 8 * clamp01((Math.abs(sp) * 3.6 - 30) / 50); // גם גלגלים שננעלים בעצירה רגילה הם "החלקה"
    if (ex > 0) damage(run, ex * 1.1 * dt, 'rough');
  }

  // ---------- צעד של כל המשחק (side.tick): חזותי, הסחיבה, האנימציות, הנזק, המד ----------
  function tick(dt, p) {
    const run = RUN;
    if (!run) return;
    if (run.ending > 0) { run.ending -= dt; if (run.ending <= 0) { disposeRun(); return; } }
    if (!run.done) run.t += dt;
    if (run.grace > 0) run.grace -= dt;
    if (run.hitT > 0) run.hitT -= dt;
    // הסחיבה: ברגל — לפני השחקן; נכנס לרכב עם החבילה ביד — היא נכנסת איתו
    if (run.carry) {
      if (p.vid && !run.done) {
        const c = run.carry;
        run.carry = null;
        if (!run.vid) run.vid = p.vid;
        if (c.state === 'carry') { attachToCar(run, c, p.vid); E.notify(fmt(T.loaded, { parcel: c.name, left: '' }).replace(/ · $/, '')); }
      } else placeCarry(run);
    }
    // החבילות ברכב בלי מודל (גיבוי)
    for (const q of run.parcels) if (q.state === 'car' && !q.inObj && q.slot) {
      const v = E.api('vehicles').get(q.vid);
      if (v) q.mesh.group.position.set(v.x - fwdX(v.heading) * q.slot.z + rightX(v.heading) * q.slot.x, (Number.isFinite(v.y) ? v.y : 0) + q.slot.y, v.z - fwdZ(v.heading) * q.slot.z + rightZ(v.heading) * q.slot.x);
    }
    if (!run.done) drivingTick(run, dt, p);
    // האדים והרעידות של החבילות (גם על הדוכן, ברכב, בידיים ואצל הלקוח)
    for (const q of run.parcels) if (q.mesh.update && q.mesh.group.visible !== false) q.mesh.update(dt, run.t, q.state === 'done' || q.state === 'door' ? q.heatFinal ?? q.heat : q.heat);
    // מד הטריות של אוכל חם / מטען בקירור — מהרגע שהכול הועמס
    if (run.t0 != null && !run.done) for (const q of run.parcels) {
      const F = q.kind && cfg.kinds && cfg.kinds[q.kind] && cfg.kinds[q.kind].fresh;
      if (F && (q.state === 'car' || q.state === 'carry')) q.heat = freshAt(run.t - run.t0, deadlineOf(run, q.stop) - run.t0, F);
    }
    for (const d of run.doors.values()) tickDoor(run, d, dt);
    // הסמן
    const mk = run.marker;
    const tg = run.mark;
    if (tg && !run.done) {
      mk.group.visible = true;
      const bob = Math.sin(run.t * 3.2) * 0.12;
      mk.group.position.set(tg.x, tg.y, tg.z);
      mk.arrow.position.set(0, (tg.top || 1.2) + 0.45 + bob, 0);
      mk.arrow.rotation.y = run.t * 1.6;
      mk.ring.position.set(0, 0.04, 0);
      mk.ring.visible = tg.ring !== false;
      const s = 1 + Math.sin(run.t * 4) * 0.08;
      mk.ring.scale.set(s, s, s);
    } else mk.group.visible = false;
    if ((run.meterT -= dt) <= 0) { run.meterT = 0.2; syncMeter(run); }
  }
  const setMark = (run, x, z, top, ring = true) => { run.mark = x == null ? null : { x, z, y: groundY(E, x, z), top, ring }; };

  // ---------- התשלום של חבילה ----------
  function payFor(run, p) {
    const st = run.R.stops[p.stop];
    const P = cfg.pay || {};
    const left = deadlineOf(run, p.stop) - run.t;
    let q = null;
    try { q = E.api('economy').jobQuote('delivery', { distance: st.dist, dist: st.dist, timeLimit: st.time, time: st.time, timeLeft: Math.max(0, left) }); } catch { q = null; }
    let base = q && Number.isFinite(q.pay) && q.pay > 0 ? q.pay : round10(((P.fallbackBase || 120) + (P.fallbackPerMeter || 0.08) * st.dist) * (1 + 0.5 * clamp01(left / st.time)));
    const late = left < 0;
    const c = cargoPay(cfg, p, { base, cond: p.cond, heat: p.heat, hits: p.hits, rough: p.rough, late });
    return { pay: c.pay, late, left, base, cond: Math.round(p.cond), bonus: q ? q.bonus || 0 : 0, tip: c.tip, holy: c.holy, fresh: c.fresh, kind: c.kind, mul: c.mul };
  }
  function customerLine(run, p, res) {
    const st = run.R.stops[p.stop];
    const kind = st.customer;
    const L = cfg.lines || {};
    const r = seeded(st.seed + 5);
    const from = (k) => { const a = (L[k] && (L[k][kind] || L[k].man)) || []; if (!a.length) return null; const i = Math.floor(r() * a.length) % a.length; return { id: `dlv.${k}.${kind}.${i}`, text: a[i] }; };
    let line = null;
    if (res.holy === 'hit') line = from('holyHit');
    else if (res.holy === 'clean') line = from('holyClean');
    else if (res.cond < 55) line = from('damaged');
    else if (res.fresh != null && !res.late) line = from(res.fresh >= 60 ? 'fresh' : 'stale');
    else if (res.late) line = from('late');
    else {
      const v = p.variant && variants.get(p.variant);
      const dl = v && (v.done || []).find((l) => l.char === 'client');
      if (dl && kind !== 'boy') line = { id: dl.id, text: dl.text }; // השורה המוקלטת (קול "לקוח")
      else line = from('ok');
    }
    return line ? { id: line.id, char: 'client', text: line.text } : null;
  }

  // ---------- סוגי השלבים ----------
  const lastStop = (M) => (M.def.dlv ? M.def.dlv.parcels.length - 1 : 0);
  const H = {};
  H.dlv_shop = {
    enter(M, s, st) {
      // סבב חדש (גם ב"נסה שוב": נקודת הביקורת של כל העבודה — ההתחלה)
      M.def.reward = { money: M.def.est || 0 };
      const run = buildRun(M);
      M.dlvCk = M.ckpt;
      st.run = run;
    },
    tick(M, s, st, E2, dt) {
      const run = runOf(M);
      if (!run) return { fail: 'fail' };
      const p = E.pos();
      const tg = run.R.shop.road;
      setMark(run, run.shopSpot.x, run.shopSpot.z, run.stand.top + 0.4, false);
      const d = D(p, tg);
      st.phase = d < 60 ? 'park' : 'drive';
      if (p.vid && d <= 22 && p.kmh <= 6) { run.vid = bedFor(run, p.vid); st.done = true; return 'done'; }
      return null;
    },
    target(M, s, st) { const run = runOf(M); return run ? { x: run.R.shop.road.x, z: run.R.shop.road.z, radius: 15, label: run.R.shop.name } : null; },
    objective(M, s, st) { const run = runOf(M); return st.phase === 'park' && run ? fmt(T.parkShop, { shop: run.R.shop.name }) : s.objective; },
    exit(M, s, st) { if (!st.done) disposeRun(); },
  };
  H.dlv_load = {
    enter(M, s, st) { const run = runOf(M); if (run && M.dlvCk) M.ckpt = M.dlvCk; },
    sub(run) {
      const p = E.pos();
      if (run.carry) {
        const tp = run.vid && trunkPoint(run.vid);
        if (!tp) return { phase: 'carry', tg: null };
        return { phase: D(p, tp) <= 2.2 ? 'load' : 'carry', tg: tp };
      }
      const next = run.parcels.find((q) => q.state === 'shop');
      if (!next) return { phase: 'done' };
      const w = new THREE.Vector3();
      next.mesh.group.getWorldPosition(w);
      const at = { x: w.x, z: w.z };
      // עומדים לפני הדוכן (בצד הכביש), לא בתוכו
      const sp = run.shopSpot;
      const stand = { x: at.x + fwdX(sp.h) * 0.75, z: at.z + fwdZ(sp.h) * 0.75 };
      return { phase: D(p, stand) <= 1.9 || D(p, at) <= 1.4 ? 'pick' : 'walk', tg: stand, parcel: next, at, top: w.y - groundY(E, at.x, at.z) + next.mesh.height };
    },
    tick(M, s, st) {
      const run = runOf(M);
      if (!run) return { fail: 'fail' };
      const u = H.dlv_load.sub(run);
      st.phase = u.phase;
      if (u.phase === 'done') {
        run.t0 = run.t;
        setMark(run, null);
        E.notify(T.allLoaded);
        st.done = true;
        return 'done';
      }
      if (u.phase === 'walk' || u.phase === 'pick') setMark(run, u.at.x, u.at.z, u.top, false);
      else if (u.tg) setMark(run, u.tg.x, u.tg.z, 1.3);
      return null;
    },
    interact(M, s, st) {
      const run = runOf(M);
      if (!run) return false;
      const u = H.dlv_load.sub(run);
      if (u.phase === 'pick') { holdParcel(run, u.parcel); M.dirty = true; return true; }
      if (u.phase === 'load' && run.carry) {
        const c = run.carry;
        run.carry = null;
        attachToCar(run, c, run.vid);
        const left = run.parcels.filter((q) => q.state === 'shop').length;
        if (!left) shutTrunk(E, run.vid);
        E.notify(fmt(T.loaded, { parcel: c.name, left: left ? `עוד ${left}` : '' }).replace(/ · $/, ''));
        M.dirty = true;
        return true;
      }
      return false;
    },
    target(M, s, st) {
      const run = runOf(M);
      if (!run) return null;
      const u = H.dlv_load.sub(run);
      // ליד המטרה — בלי עמוד אור (החץ הצהוב מעל החבילה/תא המטען נשאר); "F — …" בהנחיה
      if (u.phase === 'pick' || u.phase === 'load' || !u.tg) return null;
      return { x: u.tg.x, z: u.tg.z, radius: 1.5, label: u.phase === 'carry' ? 'תא המטען' : u.parcel ? u.parcel.name : '' };
    },
    objective(M, s, st) {
      const run = runOf(M);
      if (!run) return s.objective;
      const u = H.dlv_load.sub(run);
      if (u.phase === 'pick') return fmt(T.pickUp, { parcel: u.parcel.name });
      if (u.phase === 'walk') return fmt(T.walkToParcel, { parcel: u.parcel.name });
      if (u.phase === 'load') return T.load;
      if (u.phase === 'carry') return T.carryToCar;
      return s.objective;
    },
    exit(M, s, st) { if (!st.done) disposeRun(); },
  };
  H.dlv_drive = {
    enter(M, s, st) {
      const run = runOf(M);
      if (M.dlvCk) M.ckpt = M.dlvCk;
      if (run) { st.cargo = run.vid; ensureDoor(run, s.stop); if (run.t0 == null) run.t0 = run.t; }
    },
    tick(M, s, st) {
      const run = runOf(M);
      if (!run) return { fail: 'fail' };
      if (run.failed) {
        const b = run.failed;
        M.def.fail = { kind: (M.def.intro && M.def.intro.kind) || 'msg', lines: failLines(b.type) };
        E.notify(fmt(T.broken, { parcel: b.name }), { kind: 'warn', urgent: true });
        return { fail: 'damage' };
      }
      const p = E.pos();
      const stop = run.R.stops[s.stop];
      // הרכב עם החבילות נעלם (הושבת/סולק) — החבילות עוברות לרכב הנוכחי
      if (run.vid && !E.api('vehicles').get(run.vid) && p.vid) { const V = run.vid; run.vid = p.vid; for (const q of run.parcels) if (q.state === 'car' && q.vid === V) { q.state = 'shop'; attachToCar(run, q, p.vid); } }
      st.cargo = run.vid; st.wrongCar = !!(p.vid && run.vid && p.vid !== run.vid);
      const d = D(p, stop);
      st.phase = st.wrongCar ? 'car' : d < 70 ? 'park' : 'drive';
      const left = deadlineOf(run, s.stop) - run.t;
      if (left < 0 && !st.lateSaid) { st.lateSaid = true; E.notify(`${T.late || 'איחור'} — ${run.parcels.find((q) => q.stop === s.stop).name}`, { kind: 'warn' }); }
      const dd = ensureDoor(run, s.stop);
      setMark(run, dd.spot.x + fwdX(dd.spot.h) * 0.6, dd.spot.z + fwdZ(dd.spot.h) * 0.6, 2.6, false);
      if (!st.wrongCar && d <= 25 && p.kmh <= 4) { st.done = true; return 'done'; }
      return null;
    },
    event(M, s, st, E2, type, e) {
      const run = runOf(M);
      if (!run) return;
      if (type === 'vehicle:collision') onCollision(run, e || {});
      if (type === 'vehicle:landed') onLanded(run, e || {});
    },
    target(M, s, st) {
      const run = runOf(M);
      if (!run) return null;
      if (st.wrongCar) { const v = E.api('vehicles').get(run.vid); if (v) return { x: v.x, z: v.z, radius: 4, label: 'הרכב עם החבילות' }; }
      const stop = run.R.stops[s.stop];
      return { x: stop.x, z: stop.z, radius: 15, label: stop.label };
    },
    objective(M, s, st) {
      const run = runOf(M);
      if (!run) return s.objective;
      if (st.wrongCar) return T.backToCar;
      let o = st.phase === 'park' ? (run.R.stops[s.stop].poi === SHUL ? T.parkPlaza : run.R.stops[s.stop].poi ? T.parkPlace || T.parkDoor : T.parkDoor) : s.objective;
      // הזמן שנשאר מוצג בתג של ההנחיה (timeLeft) — כאן רק "איחור"
      if (deadlineOf(run, s.stop) - run.t < 0) o += ' · ' + (T.late || 'איחור');
      const p = run.parcels.find((q) => q.stop === s.stop);
      if (p && (p.fragile >= 0.5 || p.cond < 100)) o += ` · ${p.name} ${Math.round(p.cond)}%`;
      return o;
    },
    timeLeft(M, s) { const run = runOf(M); return run ? Math.max(0, deadlineOf(run, s.stop) - run.t) : null; },
    exit(M, s, st) { if (!st.done) disposeRun(); },
  };
  H.dlv_hand = {
    enter(M, s, st) {
      const run = runOf(M);
      if (M.dlvCk) M.ckpt = M.dlvCk;
      if (run) ensureCustomer(run, s.stop);
    },
    sub(run, s) {
      const p = E.pos();
      const parcel = run.parcels.find((q) => q.stop === s.stop);
      const d = ensureDoor(run, s.stop);
      if (!parcel) return { phase: 'done', d };
      if (parcel.state === 'door' || parcel.state === 'done') return { phase: 'thanks', d, parcel };
      if (run.carry === parcel) return { phase: D(p, d.front) <= 1.8 ? 'give' : 'carry', d, parcel, tg: d.front };
      const tp = trunkPoint(parcel.vid || run.vid);
      if (!tp) return { phase: 'carry', d, parcel, tg: d.front };
      return { phase: D(p, tp) <= 2.2 ? 'take' : 'trunk', d, parcel, tg: tp };
    },
    tick(M, s, st, E2, dt) {
      const run = runOf(M);
      if (!run) return { fail: 'fail' };
      const u = H.dlv_hand.sub(run, s);
      st.phase = u.phase;
      // הלקוח רואה אותך מגיע — פותח את הדלת
      if (u.d && u.d.phase === 'closed' && !u.d.said && (u.phase === 'carry' || u.phase === 'give')) { u.d.phase = 'opening'; }
      if (u.phase === 'trunk' || u.phase === 'take') setMark(run, u.tg.x, u.tg.z, 1.25);
      else if (u.phase === 'carry' || u.phase === 'give') setMark(run, u.d.front.x, u.d.front.z, 2.6);
      else setMark(run, null);
      if (u.phase === 'thanks') {
        st.wait = (st.wait || 0) + dt;
        const d = u.d;
        if (st.wait > (st.talkLen || 2.6) && d.phase === 'talk') d.phase = 'back';
        if (d.noCust && d.phase === 'talk' && st.wait > 1.2) d.phase = 'closing';
        const last = s.stop === lastStop(M);
        if (st.wait > (st.talkLen || 2.6) + (last ? 1.4 : 0.4)) {
          if (last) finishRoute(M, run);
          st.done = true;
          return 'done';
        }
      }
      return null;
    },
    interact(M, s, st) {
      const run = runOf(M);
      if (!run) return false;
      const u = H.dlv_hand.sub(run, s);
      if (u.phase === 'take') { holdParcel(run, u.parcel); shutTrunk(E, u.parcel.vid || run.vid); M.dirty = true; return true; }
      if (u.phase === 'give') {
        const p = u.parcel;
        run.carry = null;
        letGo(p);
        run.root.add(p.mesh.group); // עובר לידיים של הלקוח (tickDoor)
        p.state = 'door';
        const d = u.d;
        ensureCustomer(run, s.stop);
        d.parcel = p;
        d.phase = 'talk';
        d.said = true;
        if (d.open < 0.6) d.open = 0.6;
        const res = payFor(run, p);
        p.heatFinal = p.heat;
        run.pays.push({ ...res, stop: s.stop, name: p.name, fragile: p.fragile });
        if (res.late) run.late++;
        const line = customerLine(run, p, res);
        st.talkLen = line ? clamp(0.8 + line.text.length * 0.055, 2.2, 4.5) : 2.2;
        d.talkT = st.talkLen;
        if (line) E.sayRaw('dlv:' + M.id, { kind: 'scene', lines: [line] });
        const extra = [];
        if (res.late) extra.push(T.late || 'איחור');
        else extra.push(`${T.onTime || 'בזמן'} · ${fmtTime(res.left)}`);
        if (res.holy) extra.push(res.holy === 'hit' ? 'הלקוח מאוכזב' : res.holy === 'clean' ? fmt(T.holyBonus, { pct: Math.round((res.mul - 1) * 100) }) : 'בלי מכות');
        else extra.push(`מצב ${res.cond}%`);
        if (res.fresh != null) { const K = cfg.kinds[res.kind] || {}; extra.push(fmt(T.fresh, { meter: K.meter || 'טריות', pct: res.fresh })); }
        if (res.tip) extra.push(fmt(T.tip, { tip: E.nf(res.tip) }));
        E.notify(`${fmt(T.delivered, { parcel: p.name, pay: E.nf(res.pay) })} · ${extra.join(' · ')}`, { kind: 'ok', urgent: true, ms: 3500 });
        const n = run.R.parcels.length;
        if (s.stop < n - 1) E.notify(fmt(T.station, { i: s.stop + 1, n, next: run.R.stops[s.stop + 1].label }), { ms: 3000 });
        E.emit('delivery:handed', { stop: s.stop, parcel: p.type, kind: p.kind || null, pay: res.pay, tip: res.tip || 0, holy: res.holy, fresh: res.fresh, cond: res.cond, late: res.late, customer: run.R.stops[s.stop].customer });
        M.dirty = true;
        return true;
      }
      return false;
    },
    target(M, s, st) {
      const run = runOf(M);
      if (!run) return null;
      const u = H.dlv_hand.sub(run, s);
      if (u.phase === 'trunk') return { x: u.tg.x, z: u.tg.z, radius: 1.5, label: 'תא המטען' };
      if (u.phase === 'carry') return { x: u.tg.x, z: u.tg.z, radius: 1.5, label: u.d.outdoor ? 'הגבאי' : 'הדלת' };
      return null;
    },
    objective(M, s, st) {
      const run = runOf(M);
      if (!run) return s.objective;
      const u = H.dlv_hand.sub(run, s);
      const name = u.parcel ? u.parcel.name : '';
      if (u.phase === 'trunk') return fmt(T.toTrunk, { parcel: name });
      if (u.phase === 'take') return fmt(T.takeOut, { parcel: name });
      if (u.phase === 'carry') return u.d.outdoor ? T.carryToGabbai : T.carryToDoor;
      if (u.phase === 'give') return u.d.outdoor ? T.handGabbai : T.handOver;
      if (u.phase === 'thanks') return T.thanks;
      return s.objective;
    },
    exit(M, s, st) {
      if (!st.done) { disposeRun(); return; }
      const run = runOf(M);
      // הדלת הקודמת נשארת עוד רגע (הלקוח נכנס), ואז נמחקת
      if (run) { const d = run.doors.get(s.stop); if (d) d.removeAt = run.t + 8; }
      if (run && s.stop === lastStop(M)) { const od = run.doors.get(s.stop); run.done = true; run.ending = od && od.outdoor ? 38 : 6; setMark(run, null); showMeter(null); }
    },
  };

  // מטען גדול (needs: 'bed' ב-delivery.json) שלא נכנס למכונית: טנדר של החנות מחכה ליד הדוכן → הרכב שמעמיסים אליו
  function bedFor(run, vid) {
    if (!run.parcels.some((q) => q.needs === 'bed')) return vid;
    const V = E.api('vehicles'), v = V.get(vid);
    if (!v || (CAR_DIMS[v.type] || {}).bed || v.type === 'truck') return vid;
    const road = run.R.shop.road;
    for (const k of [9, -9, 14, -14, 19, -19]) {
      const s = E.shoulder({ ...road, x: road.x + fwdX(road.heading) * k, z: road.z + fwdZ(road.heading) * k });
      if (!s || insideBuilding(E, s.x, s.z) || V.nearest(s.x, s.z, 5)) continue;
      const loan = V.spawn('pickup', { x: s.x, z: s.z, heading: s.heading }, { driver: 'none' });
      if (!loan) break;
      E.notify(fmt(T.loan, { parcel: run.parcels[0].name, shop: run.R.shop.name }), { ms: 5000 });
      return loan;
    }
    return vid;
  }
  function finishRoute(M, run) {
    const P = cfg.pay || {};
    let total = run.pays.reduce((a, b) => a + b.pay, 0);
    const n = run.pays.length;
    if (n > 1 && !run.late) {
      const pct = (P.routeBonus || 0.1) * (n - 1);
      total += round10(total * pct);
      E.notify(fmt(T.routeDone, { pct: Math.round(pct * 100) }), { kind: 'ok' });
    }
    const sp = run.R.special;
    if (sp) {
      const clean = !run.late && run.parcels.every((p) => p.cond >= 98);
      if (clean) {
        total = round10(total * (P.special || 2));
        SS().special[sp] = true;
        E.notify(fmt(T.specialWin, { r: sp, pay: E.nf(total) }), { kind: 'ok', urgent: true, ms: 4000 });
      } else E.notify(T.specialKept, { kind: 'warn', ms: 4000 });
    }
    // משימת צד שהגיעה שבורה / באיחור / קרה — לא "הגיעו שלמות ובזמן!" אלא מה שקרה באמת (gigs.json: bad)
    if (M.def.bad && (run.late || run.pays.some((x) => x.cond < 55 || x.holy === 'hit' || (x.fresh != null && x.fresh < 35)))) M.def.done = [{ do: M.def.badKind || 'call', lines: M.def.bad }];
    M.def.reward = { money: total };
    const S = SS();
    S.count = (S.count || 0) + n;
    S.best = Math.max(S.best || 0, total);
  }

  // דלתות שכבר נמסרו — נמחקות כשמתרחקים
  const baseTick = tick;
  function tick2(dt, p) {
    baseTick(dt, p);
    const run = RUN;
    if (!run) return;
    for (const [k, d] of run.doors) if (d.removeAt && run.t > d.removeAt && d.phase === 'closed') {
      if (d.door) d.door.dispose();
      if (d.cust) d.cust.dispose();
      if (d.parcel) d.parcel.mesh.group.visible = false;
      run.doors.delete(k);
    }
  }

  INST = {
    makeJob, tick: tick2, handlers: H, dispose: disposeRun,
    snapshot: () => {
      const run = RUN;
      return {
        active: !!run, carry: run && run.carry ? run.carry.type : null, vid: run ? run.vid : null,
        parcels: run ? run.parcels.map((p) => ({ type: p.type, name: p.name, kind: p.kind || null, state: p.state, cond: Math.round(p.cond * 10) / 10, fragile: p.fragile, stop: p.stop, hits: p.hits, rough: Math.round(p.rough * 100) / 100, heat: Math.round(p.heat * 10) / 10, crack: p.mesh.crack ? p.mesh.crack() : 0, steam: p.mesh.steam ? Math.round(p.mesh.steam() * 100) / 100 : 0, wrapped: p.kind === 'holy' })) : [],
        doors: run ? [...run.doors.entries()].map(([k, d]) => ({ stop: k, phase: d.phase, wall: d.wall, x: Math.round(d.spot.x * 10) / 10, z: Math.round(d.spot.z * 10) / 10, h: Math.round(d.spot.h * 1000) / 1000, y: Math.round(d.y * 100) / 100, cust: !!d.cust, customer: run.R.stops[k].customer, open: Math.round(d.open * 100) / 100 })) : [],
        shop: run ? { brand: run.R.shop.brand, x: Math.round(run.shopSpot.x * 10) / 10, z: Math.round(run.shopSpot.z * 10) / 10, h: Math.round(run.shopSpot.h * 1000) / 1000 } : null,
        pays: run ? run.pays.map((x) => ({ pay: x.pay, cond: x.cond, late: x.late, base: x.base, tip: x.tip || 0, holy: x.holy || null, fresh: x.fresh ?? null, kind: x.kind || null })) : [], special: run ? run.R.special : null, t: run ? Math.round(run.t * 10) / 10 : 0,
        meter: !!(meterEl && meterEl.style.display !== 'none'), state: JSON.parse(JSON.stringify(SS())),
      };
    },
    // לבדיקות: נזק מלאכותי (כמו מכה) לחבילות שברכב
    _hit: (amount) => { if (RUN) damage(RUN, amount, 'hit'); },
  };
  // ?test — חשיפה לבדיקות (tests/jobs/delivery.mjs), כמו window.__TC3D
  if (typeof window !== 'undefined' && typeof location !== 'undefined' && /[?&]test\b/.test(location.search)) window.__TC3D_DLV = INST;
  return INST;
}

// סוגי השלבים — steps.js מוסיף אותם ל-HANDLERS (מעבירים אל המופע; בלי מופע — השלב נכשל בשקט)
const pass = (name) => ({
  enter: (...a) => INST && INST.handlers[name].enter(...a),
  tick: (...a) => (INST ? INST.handlers[name].tick(...a) : 'done'),
  target: (...a) => (INST ? INST.handlers[name].target(...a) : null),
  objective: (...a) => (INST ? INST.handlers[name].objective(...a) : a[1].objective),
  interact: (...a) => (INST && INST.handlers[name].interact ? INST.handlers[name].interact(...a) : false),
  event: (...a) => INST && INST.handlers[name].event && INST.handlers[name].event(...a),
  timeLeft: (...a) => (INST && INST.handlers[name].timeLeft ? INST.handlers[name].timeLeft(...a) : null),
  exit: (...a) => INST && INST.handlers[name].exit && INST.handlers[name].exit(...a),
});
export const DELIVERY_HANDLERS = { dlv_shop: pass('dlv_shop'), dlv_load: pass('dlv_load'), dlv_drive: pass('dlv_drive'), dlv_hand: pass('dlv_hand'), ...PHOTO_HANDLERS };
export const deliverySnapshot = () => (INST ? INST.snapshot() : null);
