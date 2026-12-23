// מראה הרכבת (סבב 4): קרון אחד = רשת אחת בחומר אחד (קריאת ציור אחת; קודם שתיים, ושלוש כשהדלתות פתוחות).
// · האטלס (קנבס, בלי קובצי תמונה): צד הקרון (צלעות פלדה, פס הקו), חלונות עם פנים הקרון, כנף דלת, גג, רשתות אוורור,
//   החרטום (נצבע לפי המקום של כל פיקסל על המשטח), ושלטי יעד לכל תחנה. מפת הזוהר — אותה פריסה בחצי רזולוציה.
// · החומר באותה תצורה בדיוק כמו האטלס של האוניות (ships_q: map + emissiveMap + alphaTest + vertexColors) — אין תוכנית
//   שיידר חדשה. ההצללה (AO) אפויה בצבעי הקודקודים.
// · הדלתות: הכנפיים של צד הרציף הן קודקודים באותה רשת (leaves) — train.js מזיז אותן; מאחוריהן מבואה אמיתית.
// · farParts — הגרסה למרחק (השכבה הרחוקה, farcars.shape): אותה צללית ואותם צבעים, ~300 משולשים, בלי טקסטורה.
// המידות והמיקומים (אורך, רוחב, גובה, דלתות) — כמו קודם; הקרון פונה ל-‎−Z, הרציף בצד +X.
import * as THREE from 'three';

const FONT = "'Heebo','Arial Hebrew','Noto Sans Hebrew',Arial,sans-serif";
const N = 1024;
const TEAL = '#1597AD', TEAL_D = '#0D6E80', ORANGE = '#F08A24', SILVER = '#DDE2E5', STEEL = '#B9C1C7', BLACK = '#12171C', DARK = '#2C3238';
export const DOOR_W = 1.3;
const HW = 1.45, NOSE = 4.0;
const Y_WIN0 = 1.8, Y_WIN1 = 3.12, DOOR_Y0 = 0.7, DOOR_Y1 = 2.8;
// חתך הגוף (חצי): [x, y, הצללה] — מתחתית השמלה עד ציר הגג
const PROF = [[1.24, 0.42, 0.4], [1.4, 0.62, 0.62], [1.45, 0.95, 0.9], [1.45, Y_WIN0, 1], [1.45, Y_WIN1, 1], [1.41, 3.34, 1], [1.27, 3.6, 1], [0.95, 3.78, 1], [0.45, 3.86, 1], [0, 3.88, 1]];

// ---------- האטלס ----------
const R = (x, y, w, h) => [x / N, 1 - (y + h) / N, (x + w) / N, 1 - y / N]; // [u0, v0, u1, v1]
const inset = (x, y, w, h, p = 2) => R(x + p, y + p, w - 2 * p, h - 2 * p);
const UV = {
  pane: [0, 1, 2, 3].map((i) => R(i * 256 + 1, 257, 254, 158)),
  side: inset(0, 416, 128, 256), roof: inset(128, 416, 128, 256), leaf: inset(256, 416, 96, 288), grill: inset(352, 416, 128, 128), gear: inset(352, 544, 128, 128),
  inside: inset(480, 416, 256, 256), nose: inset(0, 704, 384, 256),
  cont: inset(736, 480, 256, 128), contDoor: inset(736, 608, 128, 96), loco: inset(384, 704, 512, 160), hazard: inset(384, 864, 128, 32),
  white: R(748, 428, 8, 8), head: R(812, 428, 8, 8), tail: R(876, 428, 8, 8), warm: R(940, 428, 8, 8),
};
const signUV = (i) => inset((i % 2) * 512, Math.floor(i / 2) * 64, 512, 64, 3);

export function createTrainAtlas(names) {
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const em = document.createElement('canvas'); em.width = em.height = N / 2;
  const g = cv.getContext('2d'), e = em.getContext('2d');
  e.scale(0.5, 0.5);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, N, N);
  e.fillStyle = '#000000'; e.fillRect(0, 0, N, N);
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
  // ---- החרטום: כל פיקסל לפי המקום שלו על המשטח ----
  {
    const w = 384, h = 256, img = g.createImageData(w, h), D = img.data, p = [0, 0, 0], c = [0, 0, 0];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const f = ((i + 0.5 - 2) / (w - 4)) * NOSE, r = 1 - (j + 0.5 - 2) / (h - 4);
      nosePt(Math.max(0, Math.min(NOSE, f)), Math.max(0, Math.min(1, r)), p);
      noseColor(p[0], p[1], p[2], c);
      const o = (j * w + i) * 4; D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255;
    }
    g.putImageData(img, 0, 704);
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const etex = new THREE.CanvasTexture(em); etex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: etex, emissive: 0xffffff, emissiveIntensity: 0.12, alphaTest: 0.45, vertexColors: true, roughness: 0.34, metalness: 0.16 });
  return { mat, night(n) { mat.emissiveIntensity = n ? 1.05 : 0.12; }, dispose() { tex.dispose(); etex.dispose(); mat.dispose(); } };
}

// ---------- החרטום: משטח אחד, מהחתך של הגוף (f=0) עד הקצה (f=NOSE) ----------
const curve = (pts) => (x) => { // ספליין קוסינוס־פשוט (מונוטוני, בלי חריגות)
  let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
  const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], t = Math.max(0, Math.min(1, (x - x0) / (x1 - x0)));
  const m = (k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0] || 1); };
  const d = x1 - x0, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * d * m(i) + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * d * m(i + 1);
};
const N_TOP = curve([[0, 3.88], [0.7, 3.84], [1.4, 3.6], [2.1, 3.1], [2.8, 2.45], [3.35, 1.9], [3.75, 1.45], [4, 1.08]]);
const N_WID = curve([[0, 1.45], [1.0, 1.44], [2.0, 1.37], [2.9, 1.2], [3.5, 0.98], [3.85, 0.74], [4, 0.52]]);
const PL = (() => { const L = [0]; for (let i = 1; i < PROF.length; i++) L.push(L[i - 1] + Math.hypot(PROF[i][0] - PROF[i - 1][0], PROF[i][1] - PROF[i - 1][1])); return L.map((v) => v / L[L.length - 1]); })();
function profAt(r, out) {
  let i = 0; while (i < PROF.length - 2 && r > PL[i + 1]) i++;
  const t = (r - PL[i]) / (PL[i + 1] - PL[i]);
  out[0] = PROF[i][0] + (PROF[i + 1][0] - PROF[i][0]) * t; out[1] = PROF[i][1] + (PROF[i + 1][1] - PROF[i][1]) * t;
}
const _pp = [0, 0];
// נקודה על חצי החרטום: f קדימה מהחתך של הגוף, r מתחתית השמלה (0) לציר הגג (1) → [x, y, f]
function nosePt(f, r, out) {
  const W = N_WID(f), T = N_TOP(f), B = 0.42 + 0.1 * (f / NOSE);
  profAt(r, _pp);
  const x0 = (_pp[0] / HW) * W, y0 = B + ((_pp[1] - 0.42) / 3.46) * (T - B);
  const th = r * Math.PI / 2, x1 = W * Math.pow(Math.max(0, Math.cos(th)), 0.5), y1 = B + (T - B) * Math.pow(Math.max(0, Math.sin(th)), 0.85);
  let k = f / 2.6; k = k > 1 ? 1 : k; k = k * k * (3 - 2 * k);
  out[0] = x0 + (x1 - x0) * k; out[1] = y0 + (y1 - y0) * k; out[2] = f;
}
const hx = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const NC = { body: hx('#EEF1F2'), teal: hx(TEAL), tealD: hx(TEAL_D), or: hx(ORANGE), blk: hx(BLACK), dark: hx('#30373D'), sky: hx('#8FB4CB') };
const st = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mixTo = (c, k, a) => { for (let i = 0; i < 3; i++) c[i] += (k[i] - c[i]) * a; };
// צבע החרטום לפי המקום: שמשה שחורה עוטפת (ממשיכה את רצועת החלונות), פס הקו שיורד ומתרחב אל האף, שמלה כהה, בתי הפנסים
function noseColor(x, y, f, c) {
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
  // מגבים
  for (const wx of [0.12, 0.72]) { const d = Math.abs(x - wx - (y - 2.05) * 0.35); mixTo(c, NC.blk, front * (1 - st(0.015, 0.035, d)) * (1 - st(2.7, 2.75, y))); }
  // בתי הפנסים
  const lx = st(2.93, 2.97, f) * (1 - st(3.78, 3.82, f)) * st(1.2, 1.23, y) * (1 - st(1.47, 1.5, y));
  mixTo(c, NC.blk, lx);
  // תפר הלוחות מתחת לחרטום
  mixTo(c, NC.dark, 0.6 * (1 - st(0.012, 0.028, Math.abs(y - 0.98 - 0.05 * s))));
}

// ---------- בונה: קודקודים עם נורמל, צבע ו-uv ----------
const _col = new THREE.Color(), linC = new Map();
const lin = (h) => { let v = linC.get(h); if (!v) { _col.set(h); linC.set(h, v = [_col.r, _col.g, _col.b]); } return v; };
function builder() {
  const P = [], Nn = [], C = [], U = [];
  const cu = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
  const api = {
    n: () => P.length / 3,
    // a,b,c,d סביב; hint — הכיוון החוצה; col — צבע; ao — מספר או 4; uv — מלבן האטלס (a=פינה שמאלית־תחתונה, b — ימין); nn — 4 נורמלים
    quad(a, b, c, d, hint, col = '#ffffff', ao = 1, uv = null, nn = null) {
      const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return api;
      nx /= l; ny /= l; nz /= l;
      const flip = nx * hint[0] + ny * hint[1] + nz * hint[2] < 0;
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      const V = [a, b, c, d], k = lin(col), w = uv ? null : cu(UV.white);
      const T = uv ? [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]] : [w, w, w, w];
      for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
        const p = V[i], q = nn ? nn[i] : null, s = typeof ao === 'number' ? ao : ao[i];
        P.push(p[0], p[1], p[2]); C.push(k[0] * s, k[1] * s, k[2] * s); U.push(T[i][0], T[i][1]);
        if (q) Nn.push(q[0], q[1], q[2]); else Nn.push(nx, ny, nz);
      }
      return api;
    },
    // קופסה: o = { uv: [פאות הצד], top: uv, noB, ao (תחתון), tx/tz (כיווץ למעלה) }
    box(cx, cy, cz, sx, sy, sz, col, o = {}) {
      const x = sx / 2, y = sy / 2, z = sz / 2, tx = x - (o.tx || 0), tz = z - (o.tz || 0), lo = o.ao ?? 0.7, A = [lo, lo, 1, 1];
      const v = (i, j, k) => [cx + i * (j > 0 ? tx : x), cy + j * y, cz + k * (j > 0 ? tz : z)];
      for (const s of [1, -1]) {
        if (!o.noX) api.quad(v(s, -1, -1), v(s, -1, 1), v(s, 1, 1), v(s, 1, -1), [s, 0, 0], col, A, o.uv || null);
        api.quad(v(-1, -1, s), v(1, -1, s), v(1, 1, s), v(-1, 1, s), [0, 0, s], col, A, o.uvZ || null);
      }
      api.quad(v(-1, 1, -1), v(1, 1, -1), v(1, 1, 1), v(-1, 1, 1), [0, 1, 0], col, 1, o.top || null);
      if (o.bottom) api.quad(v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1), [0, -1, 0], col, lo * 0.8);
      return api;
    },
    // קורה דקה בין שתי נקודות (חתך w×w, 4 פאות)
    beam(a, b, w, col, ao = 1) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, f = d.map((v) => v / l);
      let r = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [f[2], 0, -f[0]]; const rl = Math.hypot(...r) || 1; r = r.map((v) => (v / rl) * w / 2);
      const u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
      const c = (p, i, j) => [p[0] + r[0] * i + u[0] * j, p[1] + r[1] * i + u[1] * j, p[2] + r[2] * i + u[2] * j];
      for (const [i, j, k, m] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
        const h = [r[0] * (i + k) + u[0] * (j + m), r[1] * (i + k) + u[1] * (j + m), r[2] * (i + k) + u[2] * (j + m)];
        api.quad(c(a, i, j), c(b, i, j), c(b, k, m), c(a, k, m), h, col, ao);
      }
      return api;
    },
    // גלגל: דסקית לצד s ושפת הגלגל (n צלעות)
    wheel(s, x, y, z, r, n, col) {
      const p = (k, q, X) => [s * X, y - Math.cos((k / n) * 6.28319) * q, z + Math.sin((k / n) * 6.28319) * q];
      for (let k = 0; k < n; k++) {
        const m = ((k + 0.5) / n) * 6.28319;
        api.quad(p(k, r, x), p(k + 1, r, x), p(k + 1, r * 0.72, x), p(k, r * 0.72, x), [s, 0, 0], '#9aa4ab');
        api.quad(p(k, r * 0.72, x), p(k + 1, r * 0.72, x), p(k + 1, 0.001, x - 0.03), p(k, 0.001, x - 0.03), [s, 0, 0], col, [1, 1, 0.6, 0.6]);
        if (Math.cos(m) > -0.3) api.quad(p(k, r, x - 0.13), p(k + 1, r, x - 0.13), p(k + 1, r, x), p(k, r, x), [0, -Math.cos(m), Math.sin(m)], '#6d767d');
      }
      return api;
    },
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      const n8 = new Int8Array(Nn.length); for (let i = 0; i < Nn.length; i++) n8[i] = Math.round(Nn[i] * 127);
      const c = new Float32Array(C);
      g.setAttribute('normal', new THREE.BufferAttribute(n8, 3, true));
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      g.computeBoundingSphere();
      return g;
    },
  };
  return api;
}

// נורמל חלק של חתך הגוף (לגג המעוגל)
const PN = PROF.map((p, i) => { const a = PROF[Math.max(0, i - 1)], b = PROF[Math.min(PROF.length - 1, i + 1)], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return i === PROF.length - 1 ? [0, 1] : [x / l, y / l]; });
const _a = [0, 0, 0], _b = [0, 0, 0], _c = [0, 0, 0], _d = [0, 0, 0];
function noseN(f, r, s, sgn) { // נורמל בנקודה (הפרשים), בעולם של הקרון: צד s, כיוון החרטום sgn (‎−1 קדימה)
  const e = 0.03;
  nosePt(Math.max(0, f - e), r, _a); nosePt(Math.min(NOSE, f + e), r, _b); nosePt(f, Math.max(0, r - e), _c); nosePt(f, Math.min(1, r + e), _d);
  const ux = _b[0] - _a[0], uy = _b[1] - _a[1], uz = _b[2] - _a[2], wx = _d[0] - _c[0], wy = _d[1] - _c[1], wz = _d[2] - _c[2];
  let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1;
  if (nx * 1 + ny * 0.5 + nz * 0.5 < 0) { nx = -nx; ny = -ny; nz = -nz; }
  return r > 0.99 ? [0, ny / l, sgn * nz / l] : [s * nx / l, ny / l, sgn * nz / l];
}

/** קרון: L אורך; head/tail — חרטום בקצה הקדמי (‎−Z) / האחורי. מחזיר { geo, leaves: [{i0, n, sgn}], signs: [i0…], far: [{g, glow}] } */
export function buildTrainCar(L, head, tail, doorZ) {
  const B = builder();
  const z0 = -L / 2 + (head ? NOSE : 0), z1 = L / 2 - (tail ? NOSE : 0), zm = (z0 + z1) / 2, dh = DOOR_W / 2 + 0.09;
  const leaves = [], signs = [];
  const RX = (r, lo, hi) => [r[0] + (r[2] - r[0]) * lo, r[1], r[0] + (r[2] - r[0]) * hi, r[3]];
  for (const s of [1, -1]) {
    const X = (x, y, z) => [s * x, y, z], O = [s, 0, 0];
    // שמלה, שתי שורות
    for (const k of [0, 1]) {
      const p = PROF[k], q = PROF[k + 1];
      B.quad(X(p[0], p[1], z0), X(p[0], p[1], z1), X(q[0], q[1], z1), X(q[0], q[1], z0), [s, 0.1, 0], k ? '#8d979e' : '#4a535a', [p[2], p[2], q[2], q[2]]);
    }
    // הגג והכרכוב: נורמלים חלקים
    for (let k = 4; k < PROF.length - 1; k++) {
      const p = PROF[k], q = PROF[k + 1], np = [s * PN[k][0], PN[k][1], 0], nq = [s * PN[k + 1][0], PN[k + 1][1], 0];
      const seg = k > 5 ? 3 : 1;
      for (let j = 0; j < seg; j++) {
        const a = z0 + ((z1 - z0) * j) / seg, b = z0 + ((z1 - z0) * (j + 1)) / seg, u = UV.roof;
        B.quad(X(p[0], p[1], a), X(p[0], p[1], b), X(q[0], q[1], b), X(q[0], q[1], a), [s * 0.5, 1, 0], k === 4 ? SILVER : '#ffffff', 1, null, [np, np, nq, nq]);
        if (k > 5) { // לוחות הגג (uv: לאורך = v)
          const m = B.n() - 6; B.uvFix = B.uvFix || []; B.uvFix.push([m, z0, z1, u]);
        }
      }
      if (k === 4) B.quad(X(p[0] + 0.004, p[1] + 0.05, z0), X(p[0] + 0.004, p[1] + 0.05, z1), X(q[0] + 0.012, q[1] - 0.1, z1), X(q[0] + 0.012, q[1] - 0.1, z0), [s, 0.2, 0], TEAL);
    }
    // הצד: קטעים בין הדלתות, ובכל קטע חלונות שקועים
    const cuts = [z0]; for (const d of doorZ) cuts.push(d - dh, d + dh); cuts.push(z1);
    let pi = s > 0 ? 0 : 2;
    for (let c = 0; c < cuts.length; c += 2) {
      const a = cuts[c], b = cuts[c + 1], len = b - a;
      const nw = len < 1 ? 0 : Math.max(1, Math.round(len / 2.07)), pw = nw ? len / nw : len;
      for (let i = 0; i < Math.max(1, nw); i++) {
        const za = a + pw * i, zb = za + pw;
        B.quad(X(HW, 0.95, za), X(HW, 0.95, zb), X(HW, Y_WIN0, zb), X(HW, Y_WIN0, za), O, '#ffffff', [0.86, 0.86, 1, 1], len < 1 ? RX(UV.side, 0.2, 0.5) : UV.side);
        const wa = nw ? za + 0.09 : zb, wb = nw ? zb - 0.09 : zb, y0 = Y_WIN0 + 0.1, y1 = Y_WIN1 - 0.08;
        const band = (p0, p1, q0, q1) => { if (p1 - p0 > 1e-3) B.quad(X(HW, q0, p0), X(HW, q0, p1), X(HW, q1, p1), X(HW, q1, p0), O, BLACK); };
        if (!nw) { band(za, zb, Y_WIN0, Y_WIN1); continue; }
        band(za, zb, Y_WIN0, y0); band(za, zb, y1, Y_WIN1); band(za, wa, y0, y1); band(wb, zb, y0, y1);
        const xi = HW - 0.07;
        B.quad(X(xi, y0, s > 0 ? wb : wa), X(xi, y0, s > 0 ? wa : wb), X(xi, y1, s > 0 ? wa : wb), X(xi, y1, s > 0 ? wb : wa), O, '#ffffff', [1, 1, 0.82, 0.82], UV.pane[pi++ % 4]);
        // שפת החלון (העומק): סף תחתון בהיר, העליון בצל
        B.quad(X(HW, y0, wa), X(HW, y0, wb), X(xi, y0, wb), X(xi, y0, wa), [0, 1, 0], '#4d575e');
        B.quad(X(HW, y1, wa), X(HW, y1, wb), X(xi, y1, wb), X(xi, y1, wa), [0, -1, 0], BLACK, 0.6);
        B.quad(X(HW, y0, wa), X(HW, y1, wa), X(xi, y1, wa), X(xi, y0, wa), [0, 0, 1], '#3c454c');
        B.quad(X(HW, y0, wb), X(HW, y1, wb), X(xi, y1, wb), X(xi, y0, wb), [0, 0, -1], '#3c454c');
      }
    }
    // הדלתות: מסגרת בולטת, שלט יעד מעל, סף צהוב, מבואה (צד הרציף) ושתי כנפיים
    for (const d of doorZ) {
      B.quad(X(HW, DOOR_Y1, d - dh), X(HW, DOOR_Y1, d + dh), X(HW, Y_WIN1, d + dh), X(HW, Y_WIN1, d - dh), O, BLACK);
      B.quad(X(HW, 0.95, d - dh), X(HW, 0.95, d + dh), X(HW, DOOR_Y0, d + dh), X(HW, DOOR_Y0, d - dh), O, '#5a646b');
      B.box(s * (HW + 0.03), DOOR_Y0 - 0.03, d, 0.14, 0.06, DOOR_W + 0.2, '#F2C230', { ao: 0.8 });
      for (const e of [-1, 1]) B.box(s * (HW + 0.02), (DOOR_Y0 + DOOR_Y1) / 2, d + e * (DOOR_W / 2 + 0.06), 0.07, DOOR_Y1 - DOOR_Y0, 0.09, '#C3CACE', { ao: 0.75 });
      signs.push(B.n());
      const sx = HW + 0.012, za = d + s * 0.72, zb = d - s * 0.72;
      B.quad(X(sx, 2.86, za), X(sx, 2.86, zb), X(sx, 3.07, zb), X(sx, 3.07, za), O, '#ffffff', 1, signUV(0));
      if (s > 0) {
        const xo = HW - 0.02, xb = -0.75, w = 0.95, hy = DOOR_Y1 + 0.02, D2 = 0.55;
        B.quad([xb, DOOR_Y0, d + w], [xb, DOOR_Y0, d - w], [xb, hy, d - w], [xb, hy, d + w], [1, 0, 0], '#ffffff', [D2 * 0.8, D2 * 0.8, D2, D2], UV.inside);
        B.quad([xo, DOOR_Y0, d - w], [xo, DOOR_Y0, d + w], [xb, DOOR_Y0, d + w], [xb, DOOR_Y0, d - w], [0, 1, 0], '#9aa3a8', [0.95, 0.95, 0.4, 0.4]);
        B.quad([xo, hy, d - w], [xo, hy, d + w], [xb, hy, d + w], [xb, hy, d - w], [0, -1, 0], '#ffffff', 0.7, UV.warm);
        for (const e of [-1, 1]) B.quad([xo, DOOR_Y0, d + e * w], [xb, DOOR_Y0, d + e * w], [xb, hy, d + e * w], [xo, hy, d + e * w], [0, 0, -e], '#B9C2C6', [0.6, 0.35, 0.5, 0.8]);
        for (const e of [-1, 1]) B.beam([0.75, DOOR_Y0, d + e * 0.5], [0.75, hy, d + e * 0.5], 0.05, '#F2C230');
      }
      for (const e of [-1, 1]) {
        const i0 = B.n(), zc = d + e * DOOR_W / 4, h = DOOR_W / 4 - 0.004, x1 = HW + 0.075, x2 = HW + 0.015;
        B.quad(X(x1, DOOR_Y0, zc + s * h), X(x1, DOOR_Y0, zc - s * h), X(x1, DOOR_Y1, zc - s * h), X(x1, DOOR_Y1, zc + s * h), O, '#ffffff', [0.8, 0.8, 1, 1], UV.leaf);
        for (const t of [-1, 1]) B.quad(X(x1, DOOR_Y0, zc + t * h), X(x2, DOOR_Y0, zc + t * h), X(x2, DOOR_Y1, zc + t * h), X(x1, DOOR_Y1, zc + t * h), [0, 0, t], '#23292e');
        B.quad(X(x1, DOOR_Y1, zc - h), X(x2, DOOR_Y1, zc - h), X(x2, DOOR_Y1, zc + h), X(x1, DOOR_Y1, zc + h), [0, 1, 0], TEAL);
        if (s > 0) leaves.push({ i0, n: B.n() - i0, sgn: e });
      }
    }
  }
  // קצוות: חרטום, או דופן ומפוח
  for (const [on, sgn, ze] of [[head, -1, z0], [tail, 1, z1]]) {
    if (on) noseInto(B, sgn, ze, sgn < 0 ? UV.head : UV.tail, signs);
    else {
      for (const s of [1, -1]) for (let k = 0; k < PROF.length - 1; k++) { const p = PROF[k], q = PROF[k + 1]; B.quad([0, p[1], ze], [s * p[0], p[1], ze], [s * q[0], q[1], ze], [0, q[1], ze], [0, 0, sgn], '#4d565d', k < 4 ? 0.7 : 0.9); }
      // המפוח: קפלים — ראש קפל בהיר, שקע כהה
      const F = 6, D = 0.41;
      for (let i = 0; i < F; i++) {
        const a = ze + sgn * (D * i) / F, b = ze + sgn * (D * (i + 1)) / F, oa = i % 2 ? 0 : 0.09, ob = i % 2 ? 0.09 : 0, w = 1.12, y0 = 0.72, y1 = 3.36;
        const A = i % 2 ? [1, 0.35, 0.35, 1] : [0.35, 1, 1, 0.35];
        const na = oa ? 0.35 : 1, nb = ob ? 0.35 : 1;
        for (const s of [1, -1]) B.quad([s * (w - oa), y0, a], [s * (w - ob), y0, b], [s * (w - ob), y1 - ob, b], [s * (w - oa), y1 - oa, a], [s, 0, 0], '#59636A', [na, nb, nb, na]);
        B.quad([-(w - oa), y1 - oa, a], [-(w - ob), y1 - ob, b], [w - ob, y1 - ob, b], [w - oa, y1 - oa, a], [0, 1, 0], '#59636A', A);
      }
    }
  }
  // הגג: מזגנים עם רשת, תעלה, ומפנטוגרף על הקרון הראשון עד חוט המגע (5.6 מ')
  const units = head ? [[2.2, 3.0], [6.6, 2.4]] : tail ? [[-6.6, 2.4], [-2.2, 3.0]] : [[-4.9, 3.0], [4.9, 3.0]];
  for (const [z, l] of units) B.box(0, 3.98, z, 1.9, 0.32, l, '#C9D0D4', { tx: 0.14, tz: 0.16, ao: 0.55, uv: UV.grill, top: UV.grill });
  B.box(0, 3.92, zm, 0.34, 0.14, (z1 - z0) - 1.2, '#8b959c', { ao: 0.7 });
  if (head) {
    const pz = -3.4;
    B.box(0, 3.98, pz, 1.5, 0.12, 1.9, '#4b545b', { ao: 0.6 });
    for (const e of [-0.55, 0.55]) for (const q of [-0.7, 0.7]) B.box(e, 3.9, pz + q, 0.14, 0.2, 0.14, '#8E3B2C');
    for (const e of [-0.42, 0.42]) { B.beam([e, 4.06, pz + 0.75], [e * 0.8, 4.78, pz - 0.75], 0.07, '#39424A'); B.beam([e * 0.8, 4.78, pz - 0.75], [e * 0.55, 5.5, pz + 0.35], 0.055, '#39424A'); }
    B.beam([-0.34, 4.78, pz - 0.75], [0.34, 4.78, pz - 0.75], 0.06, '#39424A');
    for (const q of [0.22, 0.48]) B.box(0, 5.53, pz + q, 1.5, 0.05, 0.07, '#2A3036');
    for (const e of [-1, 1]) B.beam([e * 0.75, 5.53, pz + 0.35], [e * 0.98, 5.36, pz + 0.35], 0.06, '#D6A52A');
  }
  // מתחת לרצפה: תיבות ציוד, שני בוגים (מסגרת, 4 גלגלים, קפיצים)
  B.box(0, 0.62, 0, 2.3, 0.34, L - 2.2, '#262c31', { ao: 0.5 });
  for (const [z, l, u] of [[-2.7, 2.0, UV.gear], [0, 2.6, UV.grill], [2.7, 1.9, UV.gear]]) B.box(0, 0.4, z, 2.5, 0.5, l, '#A9B2B8', { ao: 0.5, uv: u });
  for (const bz of [-L / 2 + 3.2, L / 2 - 3.2]) {
    for (const s of [1, -1]) {
      for (const w of [-0.95, 0.95]) { B.wheel(s, 0.86, 0.4, bz + w, 0.4, 8, '#59636A'); B.box(s * 1.0, 0.42, bz + w, 0.16, 0.24, 0.3, '#2f363c', { ao: 0.7 }); }
      B.box(s * 1.0, 0.56, bz, 0.14, 0.16, 2.3, '#4b555c', { ao: 0.7 });
      B.box(s * 1.04, 0.46, bz, 0.2, 0.3, 0.5, '#D6A52A', { ao: 0.6 });
    }
  }
  const geo = B.build();
  // לוחות הגג: v לאורך הקרון (3 חזרות)
  const uv = geo.attributes.uv, pos = geo.attributes.position;
  for (const [m, a, b, u] of B.uvFix || []) {
    let lo = 1e9, hi = -1e9; for (let i = m; i < m + 6; i++) { const z = pos.getZ(i); if (z < lo) lo = z; if (z > hi) hi = z; }
    for (let i = m; i < m + 6; i++) uv.setXY(i, (u[0] + u[2]) / 2, u[1] + ((pos.getZ(i) - lo) / (hi - lo)) * (u[3] - u[1]));
  }
  geo.boundingSphere.radius += 0.7; // הכנפיים הפתוחות
  return { geo, leaves, signs, far: farParts(L, head, tail, doorZ, z0, z1, units) };
}

function noseInto(B, sgn, ze, lamp, signs) {
  const Fs = [0, 0.6, 1.15, 1.6, 2.05, 2.5, 2.9, 3.25, 3.55, 3.8, NOSE], Rn = 11, nu = UV.nose;
  const V = (f, r, s, off = 0) => { const p = [0, 0, 0]; nosePt(f, r, p); const n = off ? noseN(f, r, s, sgn) : null; return n ? [s * p[0] + n[0] * off, p[1] + n[1] * off, ze + sgn * p[2] + n[2] * off] : [s * p[0], p[1], ze + sgn * p[2]]; };
  const uvAt = (f, r) => [nu[0] + (f / NOSE) * (nu[2] - nu[0]), nu[1] + r * (nu[3] - nu[1])];
  for (const s of [1, -1]) {
    for (let i = 0; i < Fs.length - 1; i++) for (let j = 0; j < Rn; j++) {
      const f0 = Fs[i], f1 = Fs[i + 1], r0 = j / Rn, r1 = (j + 1) / Rn, a = uvAt(f0, r0), b = uvAt(f1, r1);
      const ao = (r) => (r < 0.05 ? 0.5 : r < 0.14 ? 0.8 : 1);
      B.quad(V(f0, r0, s), V(f1, r0, s), V(f1, r1, s), V(f0, r1, s), [s * 0.6, 0.5, sgn * 0.5], '#ffffff', [ao(r0), ao(r0), ao(r1), ao(r1)], [a[0], a[1], b[0], b[1]], [noseN(f0, r0, s, sgn), noseN(f1, r0, s, sgn), noseN(f1, r1, s, sgn), noseN(f0, r1, s, sgn)]);
    }
    // קצה האף: מכסה המצמד
    for (let j = 0; j < Rn; j += 1) { const p = V(NOSE, j / Rn, s), q = V(NOSE, (j + 1) / Rn, s); B.quad([0, p[1], p[2]], p, q, [0, q[1], q[2]], [0, 0, sgn], '#2f373d', 0.9); }
    // פנסים: פס LED על המשטח — רצועה ראשית ונקודה תחתונה; r שבו המשטח בגובה הרצוי
    const rAt = (f, y) => { let a = 0, b = 1; const p = [0, 0, 0]; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; nosePt(f, m, p); if (p[1] < y) a = m; else b = m; } return a; };
    for (const [fa, fb, ya, yb, k] of [[3.02, 3.72, 1.33, 1.44, 3], [3.3, 3.72, 1.25, 1.3, 2]]) for (let i = 0; i < k; i++) {
      const f0 = fa + ((fb - fa) * i) / k, f1 = fa + ((fb - fa) * (i + 1)) / k;
      B.quad(V(f0, rAt(f0, ya), s, 0.015), V(f1, rAt(f1, ya), s, 0.015), V(f1, rAt(f1, yb), s, 0.015), V(f0, rAt(f0, yb), s, 0.015), [s * 0.5, 0.2, sgn], '#ffffff', 1, lamp);
    }
  }
  // שלט היעד בראש השמשה, ופנס עליון
  const top = (f) => { const p = [0, 0, 0]; nosePt(f, 1, p); return p[1]; };
  const f0 = 1.74, f1 = 1.38, w = 0.74, o = 0.05, h = sgn < 0 ? -1 : 1;
  signs.push(B.n());
  B.quad([-w * h, top(f0) + o, ze + sgn * f0], [w * h, top(f0) + o, ze + sgn * f0], [w * h, top(f1) + o, ze + sgn * f1], [-w * h, top(f1) + o, ze + sgn * f1], [0, 0.5, sgn], '#ffffff', 1, signUV(0));
  const q = (f, x) => [x, top(f) + 0.02, ze + sgn * f];
  B.quad(q(1.24, -0.2), q(1.24, 0.2), q(1.08, 0.2), q(1.08, -0.2), [0, 1, 0], '#ffffff', 1, lamp);
}

// ---------- הגרסה למרחק: צבעי קודקודים בלבד ----------
function farParts(L, head, tail, doorZ, z0, z1, units) {
  const B = builder(), G = builder(), LH = builder(), LT = builder();
  const rows = [[1.24, 0.42, 1.4, 0.62, '#4a535a', 0.6], [1.4, 0.62, 1.45, 0.95, '#8d979e', 0.8], [1.45, 0.95, 1.45, 1.36, '#AEB7BD', 0.95], [1.45, 1.36, 1.45, 1.42, ORANGE, 1], [1.45, 1.42, 1.45, 1.76, TEAL, 1],
    [1.45, 1.76, 1.45, 1.88, BLACK, 1], [1.45, 3.05, 1.45, 3.16, BLACK, 1], [1.45, 3.16, 1.41, 3.34, SILVER, 1], [1.41, 3.34, 1.1, 3.7, '#C3CACE', 1], [1.1, 3.7, 0, 3.88, '#B4BCC1', 1]];
  const dh = DOOR_W / 2 + 0.09;
  for (const s of [1, -1]) {
    const X = (x, y, z) => [s * x, y, z], O = [s, 0, 0];
    for (const [x0, y0, x1, y1, c, ao] of rows) B.quad(X(x0, y0, z0), X(x0, y0, z1), X(x1, y1, z1), X(x1, y1, z0), [s, 0.3, 0], c, ao);
    const cuts = [z0]; for (const d of doorZ) cuts.push(d - dh, d + dh); cuts.push(z1);
    for (let c = 0; c < cuts.length; c += 2) {
      const a = cuts[c], b = cuts[c + 1], nw = b - a < 1 ? 0 : Math.round((b - a) / 2.07), pw = nw ? (b - a) / nw : 0;
      B.quad(X(HW, 1.88, a), X(HW, 1.88, b), X(HW, 3.05, b), X(HW, 3.05, a), O, BLACK);
      for (let i = 0; i < nw; i++) G.quad(X(HW + 0.02, 1.92, a + pw * i + 0.12), X(HW + 0.02, 1.92, a + pw * (i + 1) - 0.12), X(HW + 0.02, 3.02, a + pw * (i + 1) - 0.12), X(HW + 0.02, 3.02, a + pw * i + 0.12), O, '#5F7C8D', [0.45, 0.45, 1.2, 1.2]);
    }
    for (const d of doorZ) {
      B.quad(X(HW, 1.88, d - dh), X(HW, 1.88, d + dh), X(HW, 3.05, d + dh), X(HW, 3.05, d - dh), O, BLACK);
      B.quad(X(1.53, DOOR_Y0, d - 0.65), X(1.53, DOOR_Y0, d + 0.65), X(1.53, DOOR_Y1, d + 0.65), X(1.53, DOOR_Y1, d - 0.65), O, TEAL, [0.8, 0.8, 1, 1]);
      for (const e of [-1, 1]) G.quad(X(1.55, 1.62, d + e * 0.32 - 0.19), X(1.55, 1.62, d + e * 0.32 + 0.19), X(1.55, 2.62, d + e * 0.32 + 0.19), X(1.55, 2.62, d + e * 0.32 - 0.19), O, '#5F7C8D', [0.5, 0.5, 1.2, 1.2]);
    }
  }
  for (const [on, sgn, ze] of [[head, -1, z0], [tail, 1, z1]]) {
    if (!on) {
      B.quad([-1.35, 0.6, ze], [1.35, 0.6, ze], [1.3, 3.5, ze], [-1.3, 3.5, ze], [0, 0, sgn], '#4d565d', 0.8);
      const zz = ze + sgn * 0.2; B.box(0, 2.02, zz, 2.2, 2.66, 0.42, '#3c444a', { ao: 0.7 });
      continue;
    }
    // רצועות לפי גובה (שמלה, לבן, פס הקו, לבן, שמשה) — הגבולות באותו מקום כמו בחרטום המלא
    const Fs = [0, 0.95, 1.7, 2.5, 3.2, 3.7, NOSE], p = [0, 0, 0];
    const rAt = (f, y) => { let a = 0, b = 1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; nosePt(f, m, p); if (p[1] < y) a = m; else b = m; } return a; };
    const V = (f, r, s) => { nosePt(f, r, p); return [s * p[0], p[1], ze + sgn * f]; };
    const lv = Fs.map((f) => { const q = f / NOSE, lo = 1.43 - 0.62 * st(0.15, 0.95, q), R0 = [0, 0.68, lo, 1.74 - 0.12 * q, 1.82 + 0.12 * q].map((y, i) => (i ? rAt(f, y) : 0)); return [...R0, R0[4] + (1 - R0[4]) * 0.42, R0[4] + (1 - R0[4]) * 0.7, 1]; });
    const cols = ['#454e54', '#E4E8EA', TEAL, '#EEF1F2'];
    for (const s of [1, -1]) {
      for (let i = 0; i < Fs.length - 1; i++) for (let j = 0; j < 7; j++) {
        const h = j < 4 ? cols[j] : i > 3 ? '#EEF1F2' : j > 4 && i < 1 ? '#C3CACE' : i === 0 ? '#1d262d' : ['#2b3a45', '#4a6373', '#56707f'][j - 4];
        const n = (f, r) => noseN(f, r, s, sgn), a = lv[i], b = lv[i + 1];
        B.quad(V(Fs[i], a[j], s), V(Fs[i + 1], b[j], s), V(Fs[i + 1], b[j + 1], s), V(Fs[i], a[j + 1], s), [s * 0.6, 0.5, sgn * 0.5], h, j ? 1 : 0.8, null, [n(Fs[i], a[j]), n(Fs[i + 1], b[j]), n(Fs[i + 1], b[j + 1]), n(Fs[i], a[j + 1])]);
      }
      const e = V(NOSE, 0, s), t = V(NOSE, 1, s);
      B.quad([0, e[1], e[2]], e, [e[0] * 0.8, t[1], t[2]], [0, t[1], t[2]], [0, 0, sgn], '#2f373d');
      const Q = (sgn < 0 ? LH : LT), a = V(3.05, 0.3, s), b = V(3.75, 0.3, s);
      Q.quad([a[0] + s * 0.05, 1.27, a[2]], [b[0] + s * 0.05, 1.27, b[2] + sgn * 0.05], [b[0], 1.45, b[2] + sgn * 0.05], [a[0] + s * 0.02, 1.45, a[2]], [s * 0.6, 0, sgn], sgn < 0 ? '#fffdf2' : '#c81c12');
    }
  }
  for (const [z, l] of units) B.box(0, 3.98, z, 1.9, 0.32, l, '#99a2a8', { tx: 0.14, tz: 0.16, ao: 0.6 });
  if (head) { B.box(0, 3.98, -3.4, 1.5, 0.12, 1.9, '#4b545b'); B.beam([0, 4.06, -2.65], [0, 4.78, -4.15], 0.14, '#39424A'); B.beam([0, 4.78, -4.15], [0, 5.5, -3.05], 0.12, '#39424A'); B.box(0, 5.53, -3.05, 1.8, 0.07, 0.3, '#2A3036'); }
  B.box(0, 0.5, 0, 2.4, 0.5, L - 9, '#565f66', { ao: 0.5 });
  for (const bz of [-L / 2 + 3.2, L / 2 - 3.2]) B.box(0, 0.4, bz, 2.1, 0.62, 2.9, '#343b41', { ao: 0.5 });
  const out = [{ g: B.build() }, { g: G.build(), glow: 3 }];
  if (LH.n()) out.push({ g: LH.build(), glow: 1 });
  if (LT.n()) out.push({ g: LT.build(), glow: 2 });
  return out;
}

/** כותב את תא השלט של תחנה i לכל שלטי הקרון */
export function setSigns(geo, signs, i) {
  const u = signUV(i), uv = geo.attributes.uv, T = [[u[0], u[1]], [u[2], u[1]], [u[2], u[3]], [u[0], u[1]], [u[2], u[3]], [u[0], u[3]]];
  for (const s of signs) {
    // הסדר ברשת: 0,1,2,0,2,3 או הפוך (0,2,1,0,3,2) — לפי ה-uv הקיים: מזהים לפי הקודקוד השני
    const flip = geo.userData.signFlip && geo.userData.signFlip.has(s);
    const O = flip ? [0, 2, 1, 0, 5, 2] : [0, 1, 2, 0, 2, 5];
    for (let k = 0; k < 6; k++) uv.setXY(s + k, T[O[k]][0], T[O[k]][1]);
  }
  uv.needsUpdate = true;
}
/** הכנה: איזה שלטים נכתבו בסדר הפוך (לפי תא 0) */
export function prepSigns(geo, signs) {
  const u = signUV(0), uv = geo.attributes.uv, S = new Set();
  for (const s of signs) if (Math.abs(uv.getY(s + 1) - u[3]) < 1e-6) S.add(s);
  geo.userData.signFlip = S;
}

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
