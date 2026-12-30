// מראה הרכבת (סבב 4): קרון אחד = רשת אחת בחומר אחד (קריאת ציור אחת; קודם שתיים, ושלוש כשהדלתות פתוחות).
// · האטלס (קנבס, בלי קובצי תמונה): צד הקרון (צלעות פלדה, פס הקו), חלונות עם פנים הקרון, כנף דלת, גג, רשתות אוורור,
//   החרטום (נצבע לפי המקום של כל פיקסל על המשטח), ושלטי יעד לכל תחנה. מפת הזוהר — אותה פריסה בחצי רזולוציה.
// · החומר באותה תצורה בדיוק כמו האטלס של האוניות (ships_q: map + emissiveMap + alphaTest + vertexColors) — אין תוכנית
//   שיידר חדשה. ההצללה (AO) אפויה בצבעי הקודקודים.
// · הדלתות: הכנפיים של צד הרציף הן קודקודים באותה רשת (leaves) — train.js מזיז אותן; מאחוריהן מבואה אמיתית.
// · farParts — הגרסה למרחק (השכבה הרחוקה, farcars.shape): אותה צללית ואותם צבעים, ~300 משולשים, בלי טקסטורה.
// המידות והמיקומים (אורך, רוחב, גובה, דלתות) — כמו קודם; הקרון פונה ל-‎−Z, הרציף בצד +X.
import * as THREE from 'three';
import { FONT, AW, R, inset, CELL, builder, paintPalette } from './train_kit.js';
import { buildCar, curve, st, hx, mixTo, paintNose, signUV } from './train_car.js';
export { setSigns, prepSigns } from './train_car.js';

const N = 1024;
const TEAL = '#1597AD', TEAL_D = '#0D6E80', ORANGE = '#F08A24', SILVER = '#DDE2E5', STEEL = '#B9C1C7', BLACK = '#12171C', DARK = '#2C3238';
export const DOOR_W = 1.3;
const HW = 1.45, NOSE = 4.0;
const Y_WIN0 = 1.8, Y_WIN1 = 3.12, DOOR_Y0 = 0.95, DOOR_Y1 = 2.86;
// חתך הגוף (חצי): [x, y, הצללה] — מתחתית השמלה עד ציר הגג
const PROF = [[1.24, 0.42, 0.4], [1.4, 0.62, 0.62], [1.45, 0.95, 0.9], [1.45, Y_WIN0, 1], [1.45, Y_WIN1, 1], [1.41, 3.34, 1], [1.27, 3.6, 1], [0.95, 3.78, 1], [0.45, 3.86, 1], [0, 3.88, 1]];

// ---------- האטלס ----------
const UV = {
  pane: [0, 1, 2, 3].map((i) => R(i * 256 + 1, 257, 254, 158)),
  side: inset(0, 416, 128, 256), roof: inset(128, 416, 128, 256), leaf: inset(256, 416, 96, 288), grill: inset(352, 416, 128, 128), gear: inset(352, 544, 128, 128),
  inside: inset(480, 416, 256, 256), nose: inset(0, 704, 384, 256),
  cont: inset(736, 480, 256, 128), contDoor: inset(736, 608, 128, 96), loco: inset(384, 704, 512, 160), hazard: inset(384, 864, 128, 32),
  ...CELL,
};

export function createTrainAtlas(names, o = {}) {
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = N;
  const em = document.createElement('canvas'); em.width = AW / 2; em.height = N / 2;
  const g = cv.getContext('2d'), e = em.getContext('2d');
  e.scale(0.5, 0.5);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, AW, N);
  e.fillStyle = '#000000'; e.fillRect(0, 0, AW, N);
  const rect = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  // ---- שלטי יעד: נורות ענבר על שחור ----
  names.slice(0, 8).forEach((t, i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 64;
    rect(g, '#0b0d0f', x, y, 512, 64);
    for (const [c, col] of [[g, '#ffb433'], [e, '#ffa21f']]) {
      c.save(); c.beginPath(); c.rect(x, y, 512, 64); c.clip();
      c.font = `900 56px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.fillStyle = col;
      c.fillText(t, x + 256, y + 35, 488);
      c.restore();
    }
  });
  // ---- חלון: פנים הקרון (מושבים, מוטות, ידיות, נוסע, החלונות שממול) — ביום מאחורי השתקפות השמיים, בלילה מואר ----
  const interior = (c, x, y, k, lit) => {
    const W = 256, H = 160;
    const C = lit ? { wall: '#e8cf9f', sill: '#a98f62', out: '#1c2a40', seat: '#1f7f8d', seatD: '#155a66', pole: '#fff0b0', lamp: '#fffbe8', man: '#2a2622', skin: '#b98a63' }
      : { wall: '#3a4147', sill: '#272d32', out: '#a9c6d8', seat: '#1d5560', seatD: '#143d46', pole: '#c9a63a', lamp: '#d8dde0', man: '#15181b', skin: '#5b4738' };
    rect(c, C.wall, x, y, W, H);
    rect(c, C.lamp, x, y + 9, W, 9);                                  // פס תאורה בתקרה
    for (const wx of [14, 138]) rect(c, C.out, x + wx, y + 34, 104, 62); // החלונות שממול
    rect(c, C.sill, x, y + 100, W, 60);
    const seats = [[12, 0], [76, 1], [140, 0], [204, 1]];
    for (const [sx, s] of seats) { rect(c, s ? C.seat : C.seatD, x + sx, y + 82, 40, 78); rect(c, C.pole, x + sx + 2, y + 79, 36, 4); }
    // נוסעים (גברים): ראש, כובע/כיפה וכתפיים
    const men = [[[0, 1]], [[2, 0]], [[1, 0], [3, 1]], []][k];
    for (const [si, hat] of men) {
      const mx = x + seats[si][0] + 20;
      c.fillStyle = C.man; c.beginPath(); c.ellipse(mx, y + 100, 22, 26, 0, Math.PI, 0); c.fill(); c.fillRect(mx - 22, y + 99, 44, 61);
      c.fillStyle = C.skin; c.beginPath(); c.arc(mx, y + 64, 12, 0, 7); c.fill();
      c.fillStyle = C.man; if (hat) { c.fillRect(mx - 19, y + 53, 38, 4); c.fillRect(mx - 11, y + 41, 22, 14); } else { c.beginPath(); c.arc(mx, y + 60, 12, Math.PI, 0); c.fill(); }
    }
    for (const px of [66, 194]) rect(c, C.pole, x + px, y + 16, 4, 144); // מוטות אחיזה
    rect(c, C.pole, x, y + 26, W, 3);
    for (let i = 0; i < 6; i++) { const hx = x + 22 + i * 42; c.strokeStyle = C.pole; c.lineWidth = 3; c.beginPath(); c.moveTo(hx, y + 28); c.lineTo(hx, y + 38); c.stroke(); c.beginPath(); c.arc(hx, y + 43, 5, 0, 7); c.stroke(); }
  };
  const paneFrame = (c, x, y, col) => { // פינות מעוגלות בצבע הרצועה
    c.fillStyle = col; c.beginPath(); c.rect(x, y, 256, 160); c.roundRect(x + 5, y + 5, 246, 150, 18); c.fill('evenodd');
  };
  for (let k = 0; k < 4; k++) {
    const x = k * 256, y = 256;
    interior(g, x, y, k, false);
    // השתקפות: שמיים בהירים למעלה, קו אופק, ושני פסי אור אלכסוניים
    const gr = g.createLinearGradient(0, y, 0, y + 160);
    gr.addColorStop(0, 'rgba(150,190,216,0.82)'); gr.addColorStop(0.42, 'rgba(108,146,172,0.5)'); gr.addColorStop(0.6, 'rgba(40,58,70,0.42)'); gr.addColorStop(1, 'rgba(14,20,26,0.55)');
    g.save(); g.beginPath(); g.rect(x, y, 256, 160); g.clip();
    g.fillStyle = gr; g.fillRect(x, y, 256, 160);
    g.fillStyle = 'rgba(226,240,248,0.26)';
    for (const [o, w] of [[30 + k * 34, 46], [96 + k * 34, 16]]) { g.beginPath(); g.moveTo(x + o + 70, y); g.lineTo(x + o + 70 + w, y); g.lineTo(x + o + w - 30, y + 160); g.lineTo(x + o - 30, y + 160); g.fill(); }
    g.restore();
    paneFrame(g, x, y, BLACK);
    interior(e, x, y, k, true);
    paneFrame(e, x, y, '#000000');
  }
  // ---- צד הקרון (y 0.95 → 1.80, מלמעלה למטה): פס הקו, קו כתום, צלעות פלדה ----
  {
    const x = 0, y = 416, w = 128, h = 256;
    rect(g, SILVER, x, y, w, h);
    rect(g, TEAL, x, y + 16, w, 96); rect(g, '#35B5CA', x, y + 16, w, 7); rect(g, TEAL_D, x, y + 104, w, 8);
    rect(g, ORANGE, x, y + 116, w, 14);
    for (let i = 0; i < 6; i++) { // צלע: ראש מואר, גוף, שקע כהה
      const ry = y + 138 + i * 19.5, gr = g.createLinearGradient(0, ry, 0, ry + 19.5);
      gr.addColorStop(0, '#6d767d'); gr.addColorStop(0.16, '#f4f7f8'); gr.addColorStop(0.45, '#cbd2d7'); gr.addColorStop(0.82, '#98a2a9'); gr.addColorStop(1, '#5d666d');
      g.fillStyle = gr; g.fillRect(x, ry, w, 19.5);
    }
    rect(g, 'rgba(30,36,42,0.55)', x, y, 3, h); rect(g, 'rgba(255,255,255,0.35)', x + 3, y, 2, h); // תפר לוחות
  }
  // ---- גג: לוחות לרוחב ----
  {
    const x = 128, y = 416;
    rect(g, '#c3cace', x, y, 128, 256);
    for (let i = 0; i < 8; i++) { rect(g, '#8d979e', x, y + i * 32, 128, 4); rect(g, '#e4e9eb', x, y + i * 32 + 4, 128, 4); }
  }
  // ---- כנף דלת: לוח בצבע הקו, חלון גבוה, גומי, ידית ----
  {
    const x = 256, y = 416, w = 96, h = 288;
    rect(g, TEAL, x, y, w, h); rect(g, '#46C0D3', x + 5, y + 5, 3, h - 10); rect(g, TEAL_D, x, y + h - 26, w, 26);
    rect(g, '#1a1f24', x, y, 5, h); rect(g, '#1a1f24', x + w - 5, y, 5, h); rect(g, '#1a1f24', x, y, w, 4);
    const gr = g.createLinearGradient(0, y + 24, 0, y + 164);
    gr.addColorStop(0, '#9fc0d3'); gr.addColorStop(0.5, '#4c6472'); gr.addColorStop(1, '#1b252d');
    g.fillStyle = BLACK; g.beginPath(); g.roundRect(x + 14, y + 20, w - 28, 148, 12); g.fill();
    g.fillStyle = gr; g.beginPath(); g.roundRect(x + 19, y + 25, w - 38, 138, 9); g.fill();
    g.fillStyle = 'rgba(230,242,250,0.35)'; g.beginPath(); g.moveTo(x + 52, y + 25); g.lineTo(x + 70, y + 25); g.lineTo(x + 38, y + 163); g.lineTo(x + 20, y + 163); g.fill();
    rect(g, '#f2c230', x + 10, y + 184, w - 20, 7);
    const ge = e.createLinearGradient(0, y + 25, 0, y + 163); ge.addColorStop(0, '#fff0cc'); ge.addColorStop(1, '#b08c55');
    e.fillStyle = ge; e.beginPath(); e.roundRect(x + 19, y + 25, w - 38, 138, 9); e.fill();
  }
  // ---- רשת אוורור / תיבת ציוד ----
  rect(g, '#aab3b9', 352, 416, 128, 128);
  for (let i = 0; i < 9; i++) { rect(g, '#3f474d', 362, 426 + i * 12, 108, 7); rect(g, '#dfe5e8', 362, 433 + i * 12, 108, 2); }
  rect(g, '#5d666d', 352, 544, 128, 128); rect(g, '#434b51', 358, 550, 116, 116); rect(g, '#7f8a91', 358, 550, 116, 4);
  for (let i = 0; i < 5; i++) rect(g, '#262c31', 368, 566 + i * 11, 54, 5);
  rect(g, '#d6a52a', 436, 566, 26, 18); rect(g, '#6f7a81', 436, 596, 26, 52);
  // ---- מול הדלת הפתוחה: הקיר הנגדי של המבואה — דלת עם חלונות, מוט, מושבים משני הצדדים ----
  for (const [c, lit] of [[g, 0], [e, 1]]) {
    const x = 480, y = 416;
    rect(c, lit ? '#cdb07c' : '#8f979c', x, y, 256, 256);
    rect(c, lit ? '#fff6da' : '#eef2f4', x, y, 256, 14);
    rect(c, lit ? '#0f5f6d' : '#1a6d7c', x + 70, y + 30, 116, 226); rect(c, lit ? '#000' : '#14191d', x + 126, y + 30, 4, 226);
    for (const wx of [80, 136]) rect(c, lit ? '#16233a' : '#b9d3e2', x + wx, y + 46, 40, 104);
    for (const sx of [4, 206]) { rect(c, lit ? '#1f7f8d' : '#1d5f6b', x + sx, y + 130, 46, 126); rect(c, '#e8c050', x + sx, y + 124, 46, 6); }
    rect(c, '#e8c050', x + 60, y + 14, 5, 242); rect(c, '#e8c050', x + 191, y + 14, 5, 242);
  }
  // ---- רכבת המשא: דופן מכולה (גלי פח — אפור, הצבע מהקודקודים), דלתות מכולה, מכסה המנוע של הקטר, פסי אזהרה ----
  {
    let x = 736, y = 480;
    rect(g, '#d9dcde', x, y, 256, 128);
    for (let i = 0; i < 26; i++) { const rx = x + 6 + i * 9.5; rect(g, '#8f9498', rx, y + 9, 2.6, 110); rect(g, '#ffffff', rx + 5, y + 9, 2.2, 110); }
    rect(g, '#b4b9bc', x, y, 256, 8); rect(g, '#8d9296', x, y + 8, 256, 2); rect(g, '#9ba0a4', x, y + 119, 256, 9); rect(g, '#aeb3b6', x, y, 5, 128); rect(g, '#aeb3b6', x + 251, y, 5, 128);
    y = 608;
    rect(g, '#cfd3d5', x, y, 128, 96); rect(g, '#7b8084', x + 63, y, 2, 96);
    for (const bx of [16, 46, 80, 110]) { rect(g, '#f2f4f5', x + bx, y + 3, 3, 90); rect(g, '#767b7f', x + bx + 3, y + 3, 2, 90); rect(g, '#8d9296', x + bx - 5, y + 56, 14, 4); }
    x = 384; y = 704;
    rect(g, '#E06A1F', x, y, 512, 160); rect(g, '#F0843C', x, y, 512, 6); rect(g, '#F2EFE6', x, y + 104, 512, 18); rect(g, '#2A3036', x, y + 122, 512, 5);
    for (let i = 0; i < 9; i++) { const dx = x + 8 + i * 56; g.strokeStyle = '#a84c12'; g.lineWidth = 2; g.strokeRect(dx, y + 18, 50, 78); rect(g, '#2A3036', dx + 40, y + 54, 5, 9); if (i % 3 === 1) for (let k = 0; k < 7; k++) rect(g, '#4a2a16', dx + 6, y + 26 + k * 7, 30, 4); }
    for (let k = 0; k < 10; k++) rect(g, '#3a2416', x + 408, y + 24 + k * 7, 90, 4);
    g.font = `900 40px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    rect(g, '#E06A1F', x + 150, y + 30, 210, 56); g.fillStyle = '#FFF6E6'; g.fillText('מטעני טורבו', x + 255, y + 60, 200);
    x = 384; y = 864;
    rect(g, '#1d2125', x, y, 128, 32); g.save(); g.beginPath(); g.rect(x, y, 128, 32); g.clip(); g.fillStyle = '#F2C230';
    for (let i = -1; i < 5; i++) { g.beginPath(); g.moveTo(x + i * 32, y + 32); g.lineTo(x + i * 32 + 16, y + 32); g.lineTo(x + i * 32 + 48, y); g.lineTo(x + i * 32 + 32, y); g.fill(); }
    g.restore();
  }
  // ---- תאים אחידים ----
  rect(g, '#ffffff', 736, 416, 64, 64);
  rect(g, '#fffdf2', 800, 416, 64, 64); rect(e, '#fff4d8', 800, 416, 64, 64);
  rect(g, '#ff2a1c', 864, 416, 64, 64); rect(e, '#ff1408', 864, 416, 64, 64);
  rect(g, '#f4f6f4', 928, 416, 64, 64); rect(e, '#ffeec4', 928, 416, 64, 64);
  paintNose(g, URBAN, 0, 704, 384, 256); // החרטום: כל פיקסל לפי המקום שלו על המשטח
  // ---- הזכוכית השקופה: פסי השתקפות אלכסוניים דקים על רקע שקוף ----
  g.clearRect(1280, 512, 128, 128); g.save(); g.beginPath(); g.rect(1280, 512, 128, 128); g.clip(); g.fillStyle = '#cfe2ee';
  for (const [x, w] of [[22, 2], [40, 5], [50, 2], [84, 1.5], [104, 3]]) { g.beginPath(); g.moveTo(1280 + x + 34, 512); g.lineTo(1280 + x + 34 + w, 512); g.lineTo(1280 + x + w - 20, 640); g.lineTo(1280 + x - 20, 640); g.fill(); }
  g.restore();
  for (const p of o.paint || []) p(g, e);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const etex = new THREE.CanvasTexture(em); etex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: etex, emissive: 0xffffff, emissiveIntensity: 0.12, alphaTest: 0.45, vertexColors: true, roughness: 0.34, metalness: 0.16 });
  return { mat, finish() { paintPalette(g, e); tex.needsUpdate = etex.needsUpdate = true; }, night(n) { mat.emissiveIntensity = n ? 1.05 : 0.12; }, dispose() { tex.dispose(); etex.dispose(); mat.dispose(); } };
}

// ---------- הרכבת העירונית: המידות, הצבעים והחרטום (הגאומטריה — train_car.js) ----------
const NC = { body: hx('#EEF1F2'), teal: hx(TEAL), tealD: hx(TEAL_D), or: hx(ORANGE), blk: hx(BLACK), dark: hx('#30373D'), sky: hx('#8FB4CB') };
// צבע החרטום לפי המקום: שמשה שחורה עוטפת (ממשיכה את רצועת החלונות), פס הקו שיורד ומתרחב אל האף, שמלה כהה, בתי הפנסים
function noseColor(x, y, f, c, plain) {
  const E = 0.02;
  c[0] = NC.body[0]; c[1] = NC.body[1]; c[2] = NC.body[2];
  const s = f / NOSE;
  // פס הקו והקו הכתום
  const up = 1.74 - 0.12 * s, lo = 1.43 - 0.62 * st(0.15, 0.95, s);
  mixTo(c, NC.or, st(lo - 0.07 - E, lo - 0.07 + E, y) * (1 - st(lo - E, lo + E, y)));
  mixTo(c, NC.teal, st(lo - E, lo + E, y) * (1 - st(up - E, up + E, y)));
  // השמלה
  mixTo(c, NC.dark, 1 - st(0.66, 0.7, y));
  // הרצועה השחורה: בצד בין 1.80 ל-3.12; מהקו f≈1.0 — כל מה שמעל (שמשה עד הגג)
  const low = 1.8 + 0.12 * s, hiCut = Math.max(1 - st(Y_WIN1 - E, Y_WIN1 + E, y), st(0.92 - E, 0.92 + E, f - 0.28 * st(0, 1.2, Math.abs(x))));
  const m = st(low - E, low + E, y) * hiCut * (1 - st(3.62, 3.66, f));
  mixTo(c, NC.blk, m);
  // הזכוכית בתוך הרצועה: שמשה קדמית וחלון צד, עם השתקפות שמיים
  const pil = 1.75 + (3.2 - y) * 0.55; // קו העמוד (אלכסוני)
  const front = st(pil + 0.05, pil + 0.08, f) * st(low + 0.09, low + 0.13, y) * st(1.32, 1.36, f) * (1 - st(3.4, 3.46, f));
  const side = (1 - st(pil - 0.08, pil - 0.05, f)) * st(0.22, 0.26, f) * st(low + 0.12, low + 0.16, y) * (1 - st(2.95, 3.0, y));
  const gl = Math.max(front, side);
  const refl = 0.16 + 0.6 * st(2.0, 3.5, y) + 0.14 * st(0.04, 0, Math.abs(((x * 0.9 + y * 0.8) % 1.1) - 0.5) - 0.12);
  mixTo(c, NC.sky, gl * Math.min(0.85, refl));
  if (plain) return; // הגרסה למרחק
  // מגבים
  for (const wx of [0.12, 0.72]) { const d = Math.abs(x - wx - (y - 2.05) * 0.35); mixTo(c, NC.blk, front * (1 - st(0.015, 0.035, d)) * (1 - st(2.7, 2.75, y))); }
  // בתי הפנסים
  const lx = st(2.93, 2.97, f) * (1 - st(3.78, 3.82, f)) * st(1.2, 1.23, y) * (1 - st(1.47, 1.5, y));
  mixTo(c, NC.blk, lx);
  // תפר הלוחות מתחת לחרטום
  mixTo(c, NC.dark, 0.6 * (1 - st(0.012, 0.028, Math.abs(y - 0.98 - 0.05 * s))));
}
export const URBAN = {
  id: 'urban', HW, NOSE, PROF, Y_WIN0, Y_WIN1, DOOR_W, DOOR_Y0, DOOR_Y1, UV, pitch: 2.07, post: 0.09, gap: 0.8,
  nTop: curve([[0, 3.88], [0.7, 3.84], [1.4, 3.6], [2.1, 3.1], [2.8, 2.45], [3.35, 1.9], [3.75, 1.45], [4, 1.08]]), nWid: curve([[0, 1.45], [1.0, 1.44], [2.0, 1.37], [2.9, 1.2], [3.5, 0.98], [3.85, 0.74], [4, 0.52]]),
  noseColor, noseF: [0, 0.6, 1.15, 1.6, 2.05, 2.5, 2.9, 3.25, 3.55, 3.8, NOSE], lamps: [[3.02, 3.72, 1.33, 1.44, 3], [3.3, 3.72, 1.25, 1.3, 2]], dest: [1.74, 1.38, 0.74],
  C: { skirt: '#8d979e', skirtD: '#4a535a', top: SILVER, line: TEAL, band: BLACK, unit: '#C9D0D4', door: TEAL, inWall: '#dfe3df', inTop: '#eef0ec', floor: '#59636b', runner: '#68737b', seat: '#1f7f8d', seat2: '#d9822b', grab: '#e8bb30', trim: '#c4ccd0', cab: '#7e8a92' },
  farF: [0, 0.95, 1.7, 2.5, 3.2, 3.7, NOSE], farR: [0, 0.12, 0.26, 0.36, 0.5, 0.68, 0.84, 1],
  farRows: [[1.24, 0.42, 1.4, 0.62, '#4a535a', 0.6], [1.4, 0.62, 1.45, 0.95, '#8d979e', 0.8], [1.45, 0.95, 1.45, 1.36, '#AEB7BD', 0.95], [1.45, 1.36, 1.45, 1.42, ORANGE, 1], [1.45, 1.42, 1.45, 1.76, TEAL, 1], [1.45, 1.76, 1.45, 1.8, BLACK, 1], [1.45, 3.12, 1.41, 3.34, SILVER, 1], [1.41, 3.34, 1.1, 3.7, '#C3CACE', 1], [1.1, 3.7, 0, 3.88, '#B4BCC1', 1]],
  units: (L, head, tail) => (head ? [[2.2, 3.0], [6.6, 2.4]] : tail ? [[-6.6, 2.4], [-2.2, 3.0]] : [[-4.9, 3.0], [4.9, 3.0]]), panto: (head) => head, pantoZ: -3.4,
};
export const buildTrainCar = (L, head, tail, doorZ, seed = 0) => buildCar(URBAN, L, head, tail, doorZ, seed);

// ---------- רכבת המשא: קטר, קרון שטוח ומכולה (אותו אטלס ואותו חומר) ----------
const bogie = (B, z, r, wb, n) => {
  for (const s of [1, -1]) {
    for (const w of [-wb / 2, wb / 2]) B.wheel(s, 0.86, r, z + w, r, n, '#59636A');
    B.box(s * 0.98, r + 0.14, z, 0.16, 0.24, wb + 0.7, '#4b555c', { ao: 0.7 });
    B.box(s * 1.02, r + 0.02, z, 0.18, 0.3, 0.5, '#30373d', { ao: 0.6 });
  }
};
const C_BODY = '#E06A1F', C_CAB = '#EFEBDF', C_FRAME = '#343B41';
export function buildLoco(L) {
  const B = builder(), h = L / 2, cz = -h + 3.15, hz0 = cz + 1.5, hz1 = h - 0.9, hm = (hz0 + hz1) / 2, hl = hz1 - hz0;
  B.box(0, 1.05, 0, 2.86, 0.42, L - 0.3, C_FRAME, { ao: 0.6 });
  for (const s of [1, -1]) B.quad([s * 1.44, 0.98, -h + 0.2], [s * 1.44, 0.98, h - 0.2], [s * 1.44, 1.14, h - 0.2], [s * 1.44, 1.14, -h + 0.2], [s, 0, 0], '#F2C230');
  // מכסה המנוע, הגג והארובות
  for (const s of [1, -1]) B.quad([s * 1.02, 1.26, s > 0 ? hz1 : hz0], [s * 1.02, 1.26, s > 0 ? hz0 : hz1], [s * 0.98, 3.3, s > 0 ? hz0 : hz1], [s * 0.98, 3.3, s > 0 ? hz1 : hz0], [s, 0, 0], '#ffffff', [0.62, 0.62, 1, 1], UV.loco);
  for (const s of [1, -1]) B.quad([s * 0.98, 3.3, hz0], [s * 0.98, 3.3, hz1], [s * 0.6, 3.56, hz1], [s * 0.6, 3.56, hz0], [s, 1, 0], C_BODY);
  B.quad([-0.6, 3.56, hz0], [0.6, 3.56, hz0], [0.6, 3.56, hz1], [-0.6, 3.56, hz1], [0, 1, 0], '#B9541A');
  B.quad([-1.02, 1.26, hz1], [1.02, 1.26, hz1], [0.98, 3.4, hz1], [-0.98, 3.4, hz1], [0, 0, 1], C_BODY, [0.6, 0.6, 1, 1]);
  for (const z of [hm - 2.6, hm + 2.6]) B.box(0, 3.62, z, 1.1, 0.14, 1.7, '#8d969c', { top: UV.grill, ao: 0.6 });
  for (const z of [hm - 0.4, hm + 0.3]) B.box(0, 3.72, z, 0.36, 0.34, 0.42, '#30363b', { ao: 0.6 });
  // התא: דפנות בהירות, פס כתום, חלונות
  B.box(0, 2.52, cz, 2.84, 2.52, 3.0, C_CAB, { tx: 0.1, tz: 0.08, ao: 0.68 });
  B.box(0, 3.86, cz, 2.7, 0.16, 3.1, '#5a6369', { tx: 0.12, tz: 0.1 });
  for (const s of [1, -1]) {
    const x = s * 1.415;
    B.quad([s * 1.425, 1.62, cz - 1.48], [s * 1.425, 1.62, cz + 1.48], [x, 1.95, cz + 1.48], [x, 1.95, cz - 1.48], [s, 0, 0], C_BODY);
    for (const [a, b] of [[-1.25, -0.15], [0.1, 1.2]]) B.quad([s * 1.405, 2.5, cz + a], [s * 1.405, 2.5, cz + b], [s * 1.36, 3.4, cz + b], [s * 1.36, 3.4, cz + a], [s, 0, 0], '#5d7a8b', [0.35, 0.35, 1.1, 1.1]);
    B.quad([s * 0.12, 2.62, cz - 1.485], [s * 1.2, 2.62, cz - 1.485], [s * 1.15, 3.42, cz - 1.45], [s * 0.12, 3.42, cz - 1.45], [0, 0, -1], '#5d7a8b', [0.35, 0.35, 1.1, 1.1]);
  }
  // האף הנמוך, פנסים, פסי אזהרה וידיות
  B.box(0, 1.86, -h + 1.0, 2.0, 1.2, 1.36, C_BODY, { tx: 0.12, tz: 0.12, ao: 0.62 });
  B.quad([1.42, 0.7, -h + 0.13], [-1.42, 0.7, -h + 0.13], [-1.42, 1.3, -h + 0.13], [1.42, 1.3, -h + 0.13], [0, 0, -1], '#ffffff', 1, UV.hazard);
  B.quad([-1.42, 0.7, h - 0.13], [1.42, 0.7, h - 0.13], [1.42, 1.3, h - 0.13], [-1.42, 1.3, h - 0.13], [0, 0, 1], '#ffffff', 1, UV.hazard);
  for (const s of [1, -1]) {
    B.quad([s * 0.35, 1.6, -h + 0.29], [s * 0.75, 1.6, -h + 0.29], [s * 0.75, 1.82, -h + 0.32], [s * 0.35, 1.82, -h + 0.32], [0, 0, -1], '#ffffff', 1, UV.head);
    B.quad([s * 0.08, 3.5, cz - 1.47], [s * 0.38, 3.5, cz - 1.47], [s * 0.38, 3.7, cz - 1.47], [s * 0.08, 3.7, cz - 1.47], [0, 0, -1], '#ffffff', 1, UV.head);
    B.beam([s * 1.36, 2.2, hz0 + 0.1], [s * 1.36, 2.2, h - 0.35], 0.045, '#F2C230');
    for (let k = 0; k <= 4; k++) { const z = hz0 + 0.15 + ((h - 0.5 - hz0 - 0.15) * k) / 4; B.beam([s * 1.36, 1.26, z], [s * 1.36, 2.2, z], 0.04, '#F2C230'); }
  }
  B.box(0, 0.62, 0, 2.3, 0.56, 4.4, '#454e55', { ao: 0.5, uv: UV.gear });
  for (const z of [-h + 3.4, h - 3.4]) bogie(B, z, 0.5, 2.3, 9);
  const F = builder(), LH = builder();
  F.box(0, 1.05, 0, 2.86, 0.42, L - 0.3, C_FRAME, { ao: 0.6 });
  F.box(0, 2.4, hm, 2.0, 2.3, hl, C_BODY, { tx: 0.2, ao: 0.6 }); F.box(0, 1.92, hm, 2.06, 0.2, hl, '#F2EFE6');
  F.box(0, 2.52, cz, 2.84, 2.7, 3.0, C_CAB, { tx: 0.1, tz: 0.08, ao: 0.68 }); F.box(0, 1.78, cz, 2.86, 0.32, 3.02, C_BODY); F.box(0, 2.98, cz, 2.85, 0.8, 2.4, '#33444f', { tx: 0.04 }); F.box(0, 2.98, cz, 2.3, 0.8, 3.02, '#33444f', { tz: 0.03 });
  F.box(0, 1.86, -h + 1.0, 2.0, 1.2, 1.36, C_BODY, { tx: 0.12, tz: 0.12, ao: 0.62 }); F.box(0, 0.62, 0, 2.3, 0.56, 4.4, '#343b41', { ao: 0.5 });
  for (const z of [-h + 3.4, h - 3.4]) F.box(0, 0.5, z, 2.1, 0.9, 3.2, '#2b3136', { ao: 0.5 });
  for (const s of [1, -1]) LH.quad([s * 0.35, 1.6, -h + 0.27], [s * 0.75, 1.6, -h + 0.27], [s * 0.75, 1.84, -h + 0.27], [s * 0.35, 1.84, -h + 0.27], [0, 0, -1], '#fffdf2');
  return { geo: B.build(), far: [{ g: F.build() }, { g: LH.build(), glow: 1 }] };
}
// מכולה 12.19 מ' על ראש הקרון (y=1.33)
function containerInto(B, col, simple) {
  const x = 1.22, y0 = 1.33, y1 = 3.92, z = 6.095;
  for (const s of [1, -1]) B.quad([s * x, y0, s * z], [s * x, y0, -s * z], [s * x, y1, -s * z], [s * x, y1, s * z], [s, 0, 0], col, simple ? [0.6, 0.6, 0.82, 0.82] : [0.72, 0.72, 1, 1], simple ? null : UV.cont);
  B.quad([-x, y1, -z], [x, y1, -z], [x, y1, z], [-x, y1, z], [0, 1, 0], col, 0.95, simple ? null : UV.cont);
  for (const s of [1, -1]) B.quad([-x, y0, s * z], [x, y0, s * z], [x, y1, s * z], [-x, y1, s * z], [0, 0, s], col, simple ? [0.55, 0.55, 0.8, 0.8] : [0.7, 0.7, 1, 1], simple ? null : UV.contDoor);
}
export function buildContainer(col) { const B = builder(); containerInto(B, col, false); return B.build(); }
export function buildWagon(L, col) {
  const mk = (simple, cont) => {
    const B = builder();
    B.box(0, 1.17, 0, 2.62, 0.3, L, '#7A4B33', { ao: 0.6 });
    B.box(0, 0.85, 0, 1.5, 0.4, L - 3, '#30373d', { ao: 0.5 });
    if (simple) for (const z of [-L / 2 + 2.2, L / 2 - 2.2]) B.box(0, 0.42, z, 2.0, 0.76, 2.5, '#2b3136', { ao: 0.5 });
    else {
      for (const s of [1, -1]) for (let k = 0; k < 6; k++) B.box(s * 1.32, 1.17, (k - 2.5) * 2.3, 0.06, 0.34, 0.1, '#C9A13A');
      for (const e of [1, -1]) { B.box(0, 0.98, e * (L / 2 + 0.16), 0.36, 0.28, 0.42, '#4b555c'); B.quad([-1.3, 1.02, e * (L / 2 + 0.005)], [1.3, 1.02, e * (L / 2 + 0.005)], [1.3, 1.32, e * (L / 2 + 0.005)], [-1.3, 1.32, e * (L / 2 + 0.005)], [0, 0, e], '#ffffff', 1, UV.hazard); }
      for (const z of [-L / 2 + 2.2, L / 2 - 2.2]) bogie(B, z, 0.44, 1.8, 7);
    }
    if (cont) containerInto(B, col, simple);
    return B.build();
  };
  return { mk, full: () => [{ g: mk(true, true) }], empty: () => [{ g: mk(true, false) }] };
}
