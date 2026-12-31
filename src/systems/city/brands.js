// המותגים על השלטים: חלוקה לבניינים ולשלטי חוצות (למי שאין brand), ואטלסי קנבס — שלטי חנויות ושלטי חוצות.
// המקור: quarry/brands (meta + המפענח tcb) ו-quarry/teams. קובצי הנתונים נטענים בייבוא דינמי מפורש (רק מה שצריך):
// הלוגואים (city_0..2) לשלטי החנויות, הפוסטרים (city_3..5) לשלטי החוצות, ושני סמלי קבוצות לאצטדיון.
import * as THREE from 'three';
import { BRANDS, Q89 } from '../../../quarry/brands/meta.js';
import { drawFine } from '../../../quarry/brands/tcb.js';
import { texture as rectTexture } from '../../../quarry/brands/rects.js';
import { TEAMS } from '../../../quarry/teams/meta.js';
import { MICRO } from '../../../quarry/teams/micro.js';
import { hash1 } from './geo.js';
import { buildShopMap, brandInfo, BANNED } from './shops.js';
import { drawExtraLogo, EXTRA } from './marks.js';
import { decode } from './brands/decode.js';
import { want, blit, settled, release, inTwo, deferred, ready } from './brands/pre.js';

export const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif';

const FILES = {
  'city_0.js': () => import('../../../quarry/brands/data/city_0.js'),
  'city_1.js': () => import('../../../quarry/brands/data/city_1.js'),
  'city_2.js': () => import('../../../quarry/brands/data/city_2.js'),
  'city_3.js': () => import('../../../quarry/brands/data/city_3.js'),
  'city_4.js': () => import('../../../quarry/brands/data/city_4.js'),
  'city_5.js': () => import('../../../quarry/brands/data/city_5.js'),
  'street.js': () => import('../../../quarry/brands/data/street.js'), // r9-shops: 12 לוגואים מלאים של הטרמינל, בגודל של שלט
};
// לוגואים שהגיעו כתמונה וקודדו למסלולים (tools/logo_encode.mjs): art_<מזהה>.js — נמצאים לבד ונטענים אחד אחד, לפי הסביבה (brands/art.js); מותג בלי קובץ — הסימן הפשוט
let ARTS = {}; try { ARTS = import.meta.glob('../../../quarry/brands/data/art_*.js'); } catch { /* node: בדיקות שמייבאות את הקובץ בלי Vite */ }
for (const [f, get] of Object.entries(ARTS)) FILES[f.slice(f.lastIndexOf('/') + 1)] = get;
const CRESTS = {
  TRB: () => import('../../../quarry/teams/data/crest_TRB.js'),
  NML: () => import('../../../quarry/teams/data/crest_NML.js'),
};
const PARTS = new Map(); // "id/part" → נתונים
const loaded = new Set();
// הלוגואים המלאים (quarry/brands/data/street.js): 120×96, 44 צבעים, רצפים. מפוענחים פעם אחת לקנבס קטן בזיכרון הרגיל
const FULL = new Map(), FULL_CV = new Map();
function fullLogo(id) {
  let c = FULL_CV.get(id); if (c) return c; const q = FULL.get(id); if (!q) return null;
  const [pal, s] = q, C = []; for (let i = 0; i < pal.length; i += 6) C.push([0, 2, 4].map((k) => parseInt(pal.substr(i + k, 2), 16)));
  c = mk(120, 96); const g = c.getContext('2d', { willReadFrequently: true }), im = g.createImageData(120, 96), D = im.data; let o = 0;
  for (let i = 0; i < s.length && o < D.length; i++) { let k = Q89.indexOf(s[i]), n = 1; if (k > 43) { k -= 44; n = Q89.indexOf(s[++i]) + 2; } const v = C[k] || C[0]; while (n-- && o < D.length) { D[o] = v[0]; D[o + 1] = v[1]; D[o + 2] = v[2]; D[o + 3] = 255; o += 4; } }
  g.putImageData(im, 0, 0); FULL_CV.set(id, c); return c;
}
export const hasFull = (id) => FULL.has(id);
export const hasMore = (id) => !!EXTRA[id] && EXTRA[id].src === 'r9';
function drawFull(g, id, x, y, w, h) { const c = fullLogo(id); if (!c) return false; const s = Math.min(w / 120, h / 96); g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, x + (w - 120 * s) / 2, y + (h - 96 * s) / 2, 120 * s, 96 * s); g.restore(); return true; }
export async function loadFiles(names) {
  await Promise.all(names.filter((n) => !loaded.has(n) && FILES[n]).map(async (n) => {
    const m = await FILES[n]();
    if (n === 'street.js') { for (const k in m.default) FULL.set(k, m.default[k]); loaded.add(n); return; }
    for (const k in m.default) PARTS.set(k, m.default[k]);
    loaded.add(n);
  }));
}
export const hasArtFile = (id) => !!FILES[`art_${id}.js`];
/** הלוגו העשיר של מותג (אם יש): true כשאפשר לצייר אותו */
export const loadArt = (id) => (hasArtFile(id) ? loadFiles([`art_${id}.js`]).then(() => PARTS.has(id + '/logo')) : Promise.resolve(false));
export const artPart = (id) => PARTS.get(id + '/logo') || null;
/** המקום של הלוגו העשיר באטלס השלטים: בתוך המסגרת של הלוח */
export function artRects(id, atlas) { const r = atlas.cells.get(id + '#p'); return r && PARTS.has(id + '/logo') ? [panelBox(r.x, r.y, r.w, r.h)] : []; }
export const brandMeta = (id) => brandInfo(id);
export const hasPart = (id, part) => PARTS.has(id + '/' + part);
export const hasExtra = (id) => !!EXTRA[id];
export { drawExtraLogo };
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }
export function drawBrand(g, id, part, x, y, w, h, fit = 'contain') {
  const P = PARTS.get(id + '/' + part);
  if (!P) return false;
  if (blit(g, id, part, x, y, w, h, fit)) return true; // צויר מראש ב-Worker (brands/pre.js)
  if (inTwo(g, id, part, P, x, y, w, h, fit)) return true;
  drawFine(g, P, x, y, w, h, fit, mk);
  return true;
}

// r4-stall-drive: לוגו וקטורי גדול (מאות מסלולים) — ‎10 מ"ש ויותר בחוט הראשי לציור אחד. למי שמצייר באמצע נסיעה: brandBitmap
// מצייר אותו ב-Worker (brands/decode.js) ומחזיר הבטחה; drawBrandBitmap מדביק את התמונה המוכנה, או מחזיר false אם עוד אין.
const BMP = new Map(); // "id/part/w×h" → { p, bmp }
const bmpKey = (id, part, w, h) => `${id}/${part}/${Math.round(w)}x${Math.round(h)}`;
export function brandBitmap(id, part, w, h) {
  const P = PARTS.get(id + '/' + part);
  if (!P) return null;
  const k = bmpKey(id, part, w, h);
  let e = BMP.get(k);
  if (!e) {
    e = { p: null, bmp: null };
    BMP.set(k, e);
    e.p = decode({ kind: 'tcb', part: P, w: Math.round(w), h: Math.round(h), bg: P.L[0][0], fit: 'contain' }, 3).then((b) => { e.bmp = b; return true; }).catch(() => { BMP.delete(k); return false; });
  }
  return e.p;
}
export function drawBrandBitmap(g, id, part, x, y, w, h) {
  const e = BMP.get(bmpKey(id, part, w, h));
  if (!e || !e.bmp) return false;
  g.drawImage(e.bmp, x, y, w, h);
  return true;
}

// ---------- חלוקת מותגים ----------
// גרסה 2: מיפוי קבוע בניין → מותג (shops.js — הרחובות והמקומות של המשחק הקודם). setShopWorld נקרא פעם אחת לפני הבניינים.
const TCB = Object.keys(BRANDS).filter((id) => BRANDS[id].src === 'tcb' && !BANNED.has(id));
let SHOPS = new Map();
export function setShopWorld(world) { SHOPS = buildShopMap(world); return SHOPS; }
export const shopMap = () => SHOPS;
// לשימוש משותף (הקניון, הבניינים, התפריטים): המותג הקבוע של בניין, ורשומת החנות המלאה (shops.js)
export const brandFor = (bid) => { const r = SHOPS.get(bid); return r ? r.brand : null; };
export const shopFor = (bid) => SHOPS.get(bid) || null;
// הלוגו של מותג על קנבס: לוגו וקטורי מ-quarry (אחרי loadFiles) או הסימן הישן (marks.js). → true כשצויר
export function drawLogo(g, id, x, y, w, h, fit = 'contain') {
  if (drawBrand(g, id, 'logo', x, y, w, h, fit) || drawFull(g, id, x, y, w, h)) return true;
  if (EXTRA[id]) { const s = Math.min(w, h); return drawExtraLogo(g, id, x + (w - s) / 2, y + (h - s) / 2, s); }
  return false;
}
const HOTELS = { marina: 'seahotel', downtown: 'hotel', default: 'hotel2' };
export function brandForBuilding(b) {
  if (b.brand && brandInfo(b.brand) && !BANNED.has(b.brand)) return b.brand;
  const rec = SHOPS.get(b.id);
  if (rec) return rec.brand;
  // גיבוי (בניין שלא במיפוי — לא אמור לקרות): מלון לפי הרובע, אחרת לפי המזהה
  if (b.use === 'hotel') return HOTELS[b.district] || HOTELS.default;
  const cand = ['cafe', 'corner', 'vine', 'post', 'flowers', 'haircut'];
  return cand[Math.floor(hash1(b.id * 7 + 3) * cand.length) % cand.length];
}
const POSTER = TCB.filter((id) => BRANDS[id].parts.poster);
export function brandForBillboard(bb, i) {
  if (bb.brand && BRANDS[bb.brand]) return bb.brand;
  return POSTER[(i * 7 + 3) % POSTER.length];
}

// ---------- אטלס שלטי החנויות: 4 עמודות של 512×84, ואחריהן מדבקות הלוגו לחלון הראווה (96×96, 21 בשורה; מפתח "id#d") ----------
// (r4-load) האטלסים כאן הם רק פריסה: הציור — ישר לאטלס השלטים של העיר (signs.js), תא אחרי תא, כשהלוגואים מוכנים (paintSigns)
// המידות — מקור אחד לפריסה, לציור ולבקשות מראש ל-Worker (wantLogos): תא שלט חנות, מדבקה, שלט חוצות
const SIGN = { w: 512, h: 84 }, DECAL = 96, BOARD = { w: 512, h: 200 };
const uvIn = (r, W, H) => (r ? [r.x / W, 1 - (r.y + r.h) / H, (r.x + r.w) / W, 1 - r.y / H] : [0, 0, 0, 0]);
// מותג עם לוגו עשיר (r9-shops): השם בתא משלו (NAME), והלוגו על לוח 3:2 שבולט בקצה השלט (PANEL, "id#p") — אותו תא משמש גם למדבקה שבחלון.
// מותג עם סימן פשוט: כמו קודם, הסימן בתוך השלט. מוסיפים art_<מזהה>.js — והחנויות שלו מקבלות לוח לבד
const NAME = { w: 338, h: 72 }, PANEL = { w: 192, h: 128 }, PAD = 6;
export const isRich = (id) => (!!BRANDS[id] && BRANDS[id].src === 'tcb') || !!(EXTRA[id] && EXTRA[id].full) || hasArtFile(id);
const panelBox = (x, y, w, h) => [x + PAD, y + PAD, w - 2 * PAD, h - 2 * PAD];
export function makeSignAtlas(ids) {
  const cells = new Map(), width = 2048; let y = 0;
  const lay = (L, w, h, key, o) => { const n = Math.floor(width / w); L.forEach((id, i) => cells.set(key(id), { x: (i % n) * w, y: y + Math.floor(i / n) * h, w, h, id, ...o })); y += Math.ceil(L.length / n) * h; };
  const R = ids.filter(isRich), P = ids.filter((id) => !isRich(id));
  lay(P, SIGN.w, SIGN.h, (id) => id, { kind: 'sign' }); lay(R, NAME.w, NAME.h, (id) => id, { kind: 'name' }); lay(R, PANEL.w, PANEL.h, (id) => id + '#p', { kind: 'panel' }); lay(P, DECAL, DECAL, (id) => id + '#d', { kind: 'decal' });
  const height = Math.max(84, y), DRAW = { sign: drawShopSign, name: drawNameSign, panel: drawPanel, decal: drawDecal };
  return {
    cells, width, height, rich: isRich,
    uv: (id) => uvIn(cells.get(id), width, height),
    paints: () => [...cells.values()].map((r) => (g) => DRAW[r.kind](g, r.id, r.x, r.y, r.w, r.h)),
  };
}
/** השם לבד, על רקע בצבע המותג */
function drawNameSign(g, id, x, y, w, h) {
  const m = brandInfo(id) || {}, C = m.colors || {}, deep = C.deep || '#1f3b4d'; g.save(); const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, shade(deep, 1.18)); q.addColorStop(1, shade(deep, 0.82));
  g.fillStyle = q; g.fillRect(x, y, w, h); g.fillStyle = C.accent || '#FFE08A'; g.fillRect(x, y + h - 9, w, 4);
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, m.name || id, w - 18, 46, 800); g.fillStyle = C.light || '#F4F1EA'; g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 3; g.shadowOffsetY = 1; g.fillText(m.name || id, x + w / 2, y + h / 2 - 3); g.restore();
}
/** לוח הלוגו: מסגרת דקה, והלוגו על כל השטח. עד שהלוגו נטען — הסימן הפשוט באמצע */
function drawPanel(g, id, x, y, w, h) {
  const m = brandInfo(id) || {}, C = m.colors || {}, b = panelBox(x, y, w, h); g.save();
  g.fillStyle = '#1c1f22'; g.fillRect(x, y, w, h); g.fillStyle = C.accent || '#d9b45a'; g.fillRect(x + 2, y + 2, w - 4, h - 4); g.fillStyle = C.deep || '#1f3b4d'; g.fillRect(...b); g.beginPath(); g.rect(...b); g.clip();
  if (!drawBrand(g, id, 'logo', ...b, 'contain') && !drawFull(g, id, ...b) && EXTRA[id]) { const s = b[3] * 0.86; drawExtraLogo(g, id, x + (w - s) / 2, y + (h - s) / 2, s); }
  g.restore();
}
// הבקשות מראש ל-Worker: הלוגו בשלט ובמדבקה של כל מותג, והפוסטר (או הלוגו) בשלט החוצות — אותם מלבנים כמו בציור למטה
const signLogoBox = (P, x, y, w, h) => { const lh = h - 22, lw = Math.min(150, (lh * P.w) / P.h); return [x + w - 14 - lw, y + 8, lw, lh]; };
const DECAL_IN = 11;
const decalBox = (x, y, w, h) => [x + DECAL_IN, y + DECAL_IN, w - 2 * DECAL_IN, h - 2 * DECAL_IN];
// הפוסטר (או הלוגו, בלי פוסטר) בצד ימין של שלט החוצות: [החלק, מלבן, התאמה]
const boardArt = (id, x, y, w, h) => {
  const pw = Math.round(w * 0.46), x0 = x + w - pw;
  if (PARTS.has(id + '/poster')) return ['poster', [x0, y, pw, h], 'cover'];
  return PARTS.has(id + '/logo') ? ['logo', [x0 + 8, y + 8, pw - 16, h - 16], 'contain'] : null;
};
// לוגואים שמצוירים בבנייני הציון ובשדה התעופה תוך כדי הבנייה — ראשונים בתור: [מותג, x, y, w, h] כמו בקריאה ל-drawBrand שם
// (landmarks.js, airport/signs.js, airport/landside/signs.js). מלבן שהשתנה שם ולא כאן — רק מצויר שם בעצמו, כמו קודם.
const FIXED = [
  ['mall', 694, 14, 310, 228], ['fuel', 12, 12, 232, 200],
  ['airport', 2048 - 40 - 206 * 1.27 + 6, 24, 206 * 1.27 - 12, 194], ['airport', 768 - 24 - 148 * 1.3 + 4, 18, 148 * 1.3 - 8, 140],
  ['rental', 502, 26, 238, 160],
];
export function* wantLogos(signIds, boardIds) {
  for (const [id, x, y, w, h] of FIXED) { const P = PARTS.get(id + '/logo'); if (P) want(id, 'logo', P, x, y, w, h, 'contain', true); }
  yield;
  for (const id of signIds) {
    const P = PARTS.get(id + '/logo');
    if (!P) continue;
    want(id, 'logo', P, ...panelBox(0, 0, PANEL.w, PANEL.h), 'contain');
    yield;
  }
  for (const id of boardIds) {
    const a = boardArt(id, 0, 0, BOARD.w, BOARD.h);
    if (!a) continue;
    want(id, a[0], PARTS.get(id + '/' + a[0]), ...a[1], a[2]);
    yield;
  }
}
export { deferred as deferLogos, ready as readyLogos }; // ציור בשני מעברים תוך כדי המשחק (inside/labels.js)
export { settled as logosSettled, release as releaseLogos };
// מדבקת חלון הראווה: לוחית לבנה מעוגלת עם הלוגו (או הסימן הישן) ופס בצבע המותג
export function drawDecal(g, id, x, y, w, h) {
  const m = brandInfo(id) || {};
  const deep = (m.colors && m.colors.deep) || '#1f3b4d';
  g.save();
  roundRect(g, x + 3, y + 3, w - 6, h - 6, 12); g.fillStyle = '#f7f4ec'; g.fill();
  g.lineWidth = 4; g.strokeStyle = deep; roundRect(g, x + 5, y + 5, w - 10, h - 10, 10); g.stroke();
  if (!drawLogo(g, id, ...decalBox(x, y, w, h))) {
    g.fillStyle = deep; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, m.name || id, w - 20, 30); g.fillText(m.name || id, x + w / 2, y + h / 2);
  }
  g.restore();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function fitText(g, text, maxW, size, weight = 700) {
  let s = size;
  do { g.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (g.measureText(text).width > maxW && s > 10);
}
export function drawShopSign(g, id, x, y, w, h) {
  const m = brandInfo(id);
  const deep = (m && m.colors && m.colors.deep) || '#1f3b4d';
  const accent = (m && m.colors && m.colors.accent) || '#FFE08A';
  const light = (m && m.colors && m.colors.light) || '#F4F1EA';
  g.save();
  // ארגז השלט: רקע כהה בצבע המותג, פס הדגשה, מסגרת מתכת
  const grd = g.createLinearGradient(0, y, 0, y + h);
  grd.addColorStop(0, shade(deep, 1.18)); grd.addColorStop(1, shade(deep, 0.82));
  g.fillStyle = '#2a2d30'; g.fillRect(x, y, w, h);
  roundRect(g, x + 3, y + 3, w - 6, h - 6, 6); g.fillStyle = grd; g.fill();
  g.fillStyle = accent; g.fillRect(x + 3, y + h - 12, w - 6, 5);
  // הלוגו מימין (RTL), השם משמאלו
  let textRight = x + w - 16;
  const lh = h - 22;
  if (PARTS.has(id + '/logo')) {
    const P = PARTS.get(id + '/logo');
    const [lx, ly, lw] = signLogoBox(P, x, y, w, h);
    g.save(); roundRect(g, lx, ly, lw, lh, 5); g.clip();
    drawBrand(g, id, 'logo', lx, ly, lw, lh, 'contain');
    g.restore();
    textRight = x + w - 26 - lw;
  } else if (hasFull(id)) { // הלוגו המלא של הטרמינל, ברוחב 5:4
    const lw = lh * 1.25; g.save(); roundRect(g, x + w - 14 - lw, y + 8, lw, lh, 5); g.clip(); drawFull(g, id, x + w - 14 - lw, y + 8, lw, lh); g.restore(); textRight = x + w - 26 - lw;
  } else if (EXTRA[id]) {
    drawExtraLogo(g, id, x + w - 14 - lh, y + 8, lh); // מותג בלי לוגו וקטורי — הסימן של המשחק הקודם (marks.js)
    textRight = x + w - 26 - lh;
  }
  const name = m ? m.name : id;
  g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
  fitText(g, name, textRight - x - 16, 44);
  g.fillStyle = light;
  g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 3; g.shadowOffsetY = 1;
  g.fillText(name, textRight, y + h / 2 - 4);
  g.restore();
}
function shade(hex, k) {
  const c = new THREE.Color(hex);
  c.r = Math.min(1, c.r * k); c.g = Math.min(1, c.g * k); c.b = Math.min(1, c.b * k);
  return '#' + c.getHexString();
}

// ---------- אטלס שלטי החוצות: 4 עמודות של 512×200 ----------
// (r4-load) מותג שחוזר בכמה שלטים — תא אחד משותף (היה תא וציור לכל שלט)
export function makeBillboardAtlas(list) {
  const CW = BOARD.w, CH = BOARD.h, COLS = 4;
  const ids = [...new Set(list)];
  const width = CW * COLS, height = Math.max(CH, CH * Math.ceil(ids.length / COLS));
  const cells = ids.map((id, i) => ({ id, x: (i % COLS) * CW, y: Math.floor(i / COLS) * CH, w: CW, h: CH }));
  const of = new Map(cells.map((r) => [r.id, r]));
  return {
    cells, width, height,
    uv: (i) => uvIn(of.get(list[i]), width, height),
    paints: () => cells.map((r) => (g) => drawBillboard(g, r.id, r.x, r.y, r.w, r.h)),
  };
}
export function drawBillboard(g, id, x, y, w, h) {
  const m = BRANDS[id] || {};
  const deep = (m.colors && m.colors.deep) || '#123';
  const accent = (m.colors && m.colors.accent) || '#FFE08A';
  const light = (m.colors && m.colors.light) || '#fff';
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  const grd = g.createLinearGradient(x, y, x + w, y + h);
  grd.addColorStop(0, shade(deep, 1.25)); grd.addColorStop(1, shade(deep, 0.75));
  g.fillStyle = grd; g.fillRect(x, y, w, h);
  // הפוסטר מימין
  const pw = Math.round(w * 0.46), art = boardArt(id, x, y, w, h);
  const posterOk = !!art && drawBrand(g, id, art[0], ...art[1], art[2]);
  if (!posterOk) {
    g.fillStyle = accent; g.globalAlpha = 0.25;
    g.beginPath(); g.arc(x + w - pw / 2, y + h / 2, h * 0.38, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
  }
  // פס אלכסוני
  g.fillStyle = accent;
  g.beginPath(); g.moveTo(x + w - pw - 18, y); g.lineTo(x + w - pw + 6, y); g.lineTo(x + w - pw - 14, y + h); g.lineTo(x + w - pw - 38, y + h); g.fill();
  // השם והסלוגן
  g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
  const tr = x + w - pw - 46;
  fitText(g, m.name || id, tr - x - 18, 46, 800);
  g.fillStyle = light; g.fillText(m.name || id, tr, y + h * 0.47);
  if (m.slogan) {
    fitText(g, m.slogan, tr - x - 18, 26, 500);
    g.fillStyle = accent; g.fillText(m.slogan, tr, y + h * 0.74);
  }
  g.restore();
}

// ---------- שלט טקסט כללי (בנייני ציון, תחנות) ----------
export function textTexture(lines, opts = {}) {
  const w = opts.w || 1024, h = opts.h || 256;
  const c = mk(w, h);
  const g = c.getContext('2d');
  if (opts.draw) opts.draw(g, w, h);
  else {
    g.fillStyle = opts.bg || '#0f2a3a'; g.fillRect(0, 0, w, h);
    if (opts.border) { g.strokeStyle = opts.border; g.lineWidth = h * 0.05; g.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h * 0.08 > 0 ? h - h * 0.08 : h); }
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const L = [].concat(lines);
    L.forEach((t, i) => {
      const size = (i === 0 ? opts.size || h * 0.5 : (opts.size || h * 0.5) * 0.5);
      fitText(g, t, w * 0.9, size, i === 0 ? 800 : 600);
      g.fillStyle = i === 0 ? opts.fg || '#FFE08A' : opts.fg2 || '#F3F7FA';
      g.fillText(t, w / 2, h * (L.length === 1 ? 0.53 : i === 0 ? 0.4 : 0.76));
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------- הקבוצות (לאצטדיון) ----------
const CREST = new Map();
export async function loadCrests(ids) {
  await Promise.all(ids.filter((id) => CRESTS[id] && !CREST.has(id)).map(async (id) => { const m = await CRESTS[id](); CREST.set(id, m.default); }));
}
export const teamMeta = (id) => TEAMS[id] || null;
export function drawCrest(g, id, x, y, size) {
  const p = CREST.get(id);
  if (p) { g.imageSmoothingEnabled = true; g.drawImage(rectTexture(p), x, y, size, size); return true; }
  if (MICRO[id]) { MICRO[id](g, x, y, size, {}); return true; }
  return false;
}
