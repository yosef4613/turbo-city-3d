// הלוגו של טורבו — המקום היחיד שמגדיר אותו. כל מי שמצייר את הלוגו (רכבים, מכולות, מטוסים, שלטים, מדים, טלפון) קורא מכאן, דרך
// turbo_mark.js או ישירות. להחליף לוגו = להחליף את הקובץ הזה: חמש הפונקציות שלמטה, אותן חתימות.
//   turboLogo(g, x, y, w, h)      המלא: טורבינה עם צינור, ברק והמילה. על רקע כהה
//   turboLong(g, x, y, w, h)      המאורך: הסמל מימין והמילה לידו (לדפנות ולשלטים רחבים). על רקע כהה
//   turboEmblem(g, cx, cy, r)     הסמל הקטן: גלגל הטורבינה עם הברק. עומד לבד על כל רקע
//   turboWord(g, x, y, w, h, c)   המילה בלבד; c — צבע אחיד (בלי c — זהב עם עומק, על רקע כהה)
//   turboPlate(g, x, y, w, h)     לוח כהה מעוגל, למי שמצייר על צהוב או לבן
// כולן מתאימות את הציור לתוך התיבה ושומרות על היחס. בגודל קטן (בפיקסלים של הקנבס) יורדים הפרטים הדקים, שלא יהפכו לרעש.
// שלוש הראשונות מציירות את הציור המקורי (turbo_art.js) כשיש מקום לפרטים, ואת הגרסה הווקטורית שכאן בגודל קטן — שם היא קריאה יותר — או כשהקובץ לא נטען.
// הכול וקטורי, במערכת הצירים של הציור המקורי (768×509). בלי קובצי תמונה ובלי גופן.
export const LOGO = { gold: '#ffb400', dark: '#101114', full: [24, 6, 698, 448], word: [44, 178, 459, 194] }; // full, word — [x, y, רוחב, גובה] במקור

const WORD = [ // ט ו ר ב ו
  'M393 187L429 184L409 249C404 266 412 269 422 267C442 264 452 256 456 242L461 224C463 214 459 213 452 214L430 219L445 184L482 181C499 182 502 194 500 208C497 236 490 262 474 278C456 295 430 300 408 300C380 299 370 286 374 268Z',
  'M339 192L362 190Q378 189 374 208L349 304L313 311L334 232Q336 225 330 225L324 227Z',
  'M242 203L290 198C310 197 320 208 316 226L293 313L255 320L276 243Q278 233 268 234L226 239Z',
  'M137 219L198 208C214 206 224 216 220 232L204 288L234 284L217 325L95 353L107 312L168 296L181 253Q183 244 174 245L122 256Z',
  // האות האחרונה קצרה, באותה צורה כמו ה-ו' הראשונה: בציור המקורי הזנב שלה ירד מתחת לשורה, והמילה נקראה "טורבן"
  'M73 241L96 239Q112 238 108 257L83 353L47 360L68 281Q70 274 64 274L58 276Z',
];
let ART = null;
/** הציור המקורי: נטען פעם אחת, לפני שמציירים שלטים. לא נטען — ממשיכים עם הווקטור */
export const loadLogo = () => import('./turbo_art.js').then((m) => { ART = m; }).catch(() => {});
/** רוחב חלקי גובה של הגרסה המאורכת, כמו שתצויר עכשיו */
export const longAspect = (h = 999) => (ART && h >= ART_LONG ? ART.aspect('long') : 3.05);
const ART_FULL = 180, ART_LONG = 60, ART_ICON = 34; // הגודל בפיקסלים שממנו מציירים את הציור: רוחב המלא, גובה המאורך, רדיוס הסמל
const BOLT = 'M617 147L588 221L632 217L541 321L577 241L526 250Z';
// הברק במרכז (0,0), ביחידות של רדיוס הגלגל, y למעלה — לסמל הקטן שבנוי ממשולשים (המדים של העובדים)
export const BOLT_PTS = [[617, 147], [588, 221], [632, 217], [541, 321], [577, 241], [526, 250]].map(([x, y]) => [(x - 579) / 127, (234 - y) / 127]);
const WX = 577, WY = 240, WR = 127; // הגלגל
const P2 = new Map(), path = (d) => { let p = P2.get(d); if (!p) P2.set(d, p = new Path2D(d)); return p; };
const lin = (g, x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach((c, i) => q.addColorStop(i / (s.length - 1), c)); return q; };
const px = (g) => { const m = g.getTransform(); return Math.hypot(m.a, m.b); }; // כמה פיקסלים של קנבס ליחידה
const ell = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); };

// מתאים את box (במקור) לתוך התיבה, במרכז
function fit(g, [bx, by, bw, bh], x, y, w, h, fn) {
  const k = Math.min(w / bw, h / bh);
  g.save(); g.translate(x + (w - bw * k) / 2, y + (h - bh * k) / 2); g.scale(k, k); g.translate(-bx, -by); g.lineJoin = 'round'; g.lineCap = 'round'; fn(px(g)); g.restore();
}

// הגלגל במקומו במקור: טבעת פלדה, שפה לוהטת, להבים וברק. s — פיקסלים ליחידה
function wheel(g, s) {
  const R = WR, small = s * R < 26;
  ell(g, WX, WY, R + 2, R + 2); g.fillStyle = '#0b0b0d'; g.fill();
  ell(g, WX, WY, R * 0.985, R * 0.985); g.fillStyle = lin(g, WX - R * 0.7, WY - R, WX + R * 0.6, WY + R, '#ffffff', '#b9bcc4', '#6d7079', '#e9eaee', '#8a8d96'); g.fill();
  ell(g, WX, WY, R * 0.875, R * 0.875); g.fillStyle = '#5c2a02'; g.fill();
  ell(g, WX, WY, R * 0.86, R * 0.86); g.fillStyle = lin(g, WX, WY - R, WX, WY + R, '#ff9a10', '#ffb21c', '#ffe25a'); g.fill();
  ell(g, WX, WY, R * (small ? 0.76 : 0.79), R * (small ? 0.76 : 0.79)); g.fillStyle = '#160b04'; g.fill();
  if (!small) { // להבים מעוקלים: קצה בהיר, גוף ענבר שדועך אל המרכז
    const n = s * R > 60 ? 11 : 8, r1 = R * 0.79, r0 = R * 0.2, q = g.createRadialGradient(WX, WY, r0, WX, WY, r1);
    q.addColorStop(0, '#2a1203'); q.addColorStop(0.55, '#8a4305'); q.addColorStop(1, '#f49412');
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28319 + 0.12, P = (t, r) => [WX + Math.cos(t) * r, WY + Math.sin(t) * r], A = P(a, r0), B = P(a + 0.1, r1), C = P(a + 0.1 + 3.6 / n, r1), M = P(a + 0.28, R * 0.52), M2 = P(a + 0.42, R * 0.45);
      g.beginPath(); g.moveTo(...A); g.quadraticCurveTo(...M, ...B); g.arc(WX, WY, r1, a + 0.1, a + 0.1 + 3.6 / n); g.lineTo(...C); g.quadraticCurveTo(...M2, ...A); g.closePath(); g.fillStyle = q; g.fill();
      g.beginPath(); g.moveTo(...A); g.quadraticCurveTo(...M, ...B); g.strokeStyle = '#ffd05a'; g.lineWidth = 2.4; g.stroke();
    }
  }
  const b = path(BOLT), z = small ? 1.3 : 1;
  g.save(); g.translate(WX, WY); g.scale(z, z); g.translate(-(579 + (small ? 0 : 2)), -234);
  g.strokeStyle = '#2a1002'; g.lineWidth = small ? 16 : 15; g.stroke(b); g.strokeStyle = '#ffffff'; g.lineWidth = small ? 5 : 7; g.stroke(b);
  g.fillStyle = small ? '#ffffff' : lin(g, 580, 150, 580, 320, '#fff3a0', '#ffe838', '#fff6b8'); g.fill(b); g.restore();
}

// המילה במקומה במקור
function word(g, s, c) {
  if (c) { g.fillStyle = c; for (const d of WORD) g.fill(path(d)); return; }
  const deep = s > 0.16;
  // העומק: אותה צורה כמה פעמים, מהכהה לבהיר
  if (deep) for (const [k, q] of [[11, '#1a0a02'], [8.5, '#4c1f03'], [6, '#7a3604'], [3.5, '#a85306']]) { g.save(); g.translate(k * 0.55, k); g.fillStyle = q; for (const d of WORD) g.fill(path(d)); g.restore(); }
  g.fillStyle = deep ? lin(g, 250, 185, 285, 350, '#ffd91a', '#ffc20c', '#f99a06') : '#ffc21a';
  for (const d of WORD) g.fill(path(d));
  if (s > 0.3) for (const d of WORD) { const p = path(d); g.save(); g.clip(p); g.strokeStyle = '#fff6b4'; g.lineWidth = 5; g.stroke(p); g.restore(); }
}

function bolt6(g, x, y, r) { ell(g, x, y, r, r); g.fillStyle = lin(g, x - r, y - r, x + r, y + r, '#f4f5f7', '#6a6d75', '#caccd2'); g.fill(); ell(g, x, y, r * 0.62, r * 0.62); g.fillStyle = '#d9dbe0'; g.fill(); ell(g, x, y, r * 0.42, r * 0.42); g.fillStyle = '#1b1c20'; g.fill(); }

/** הלוגו המלא */
export function turboLogo(g, x, y, w, h) {
  if (ART) { const s = px(g), a = LOGO.full[2] / LOGO.full[3], W = Math.min(w, h * a), H = W / a; if (W * s >= ART_FULL) { ART.drawArt(g, 'main', x + (w - W) / 2, y + (h - H) / 2, W, H, s); return; } }
  fit(g, LOGO.full, x, y, w, h, (s) => {
    const fine = s > 0.35, line = (d, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.stroke(path(d)); }, area = (d, c) => { g.fillStyle = c; g.fill(path(d)); };
    // שובלי האור
    if (fine) { const q = lin(g, 90, 230, 470, 70, 'rgba(255,120,10,0)', '#ff8a14', '#ffd45a'); line('M92 226C190 160 300 100 470 70', q, 4); line('M150 206C240 150 330 118 410 100', q, 7); }
    const tail = lin(g, 90, 430, 712, 300, 'rgba(255,140,10,0)', '#ff9a12', '#ffe07a', '#ff9a12', '#ffc83a');
    line('M100 428C230 384 320 398 400 424C520 460 716 440 709 250', tail, s > 0.2 ? 9 : 13); if (fine) line('M240 400C330 404 400 440 540 447C660 446 722 340 712 230', lin(g, 240, 400, 712, 260, 'rgba(255,170,30,0)', '#ffb21c', '#fff0b0'), 3.5);
    // בית הטורבינה
    area('M398 340C420 398 480 432 560 430C650 428 706 356 704 250C700 180 660 130 600 112L480 160Z', lin(g, 430, 180, 640, 430, '#2a2b30', '#17171a', '#4a3a2c', '#c07a1c'));
    if (fine) { area('M340 180Q346 128 386 124Q436 120 470 92L520 150 470 184Z', lin(g, 350, 120, 470, 184, '#5a5d66', '#26272c', '#131316')); line('M342 178Q348 130 386 126Q436 122 470 94', '#8a8d96', 3); }
    // הצינור: פלדה, טבעת אדומה ופתח
    area('M378 180C398 112 440 72 500 60L626 32Q632 20 648 20Q660 10 674 11C694 12 718 62 718 122Q717 144 706 143L692 152Q676 153 668 148L616 120C556 104 500 118 466 180Z', lin(g, 470, 40, 520, 150, '#e9edf3', '#ffffff', '#8b8f99', '#3a3b42', '#8a5a22'));
    area('M571 46L590 42Q596 80 616 118L594 110Q578 80 571 46Z', lin(g, 580, 42, 600, 118, '#ff5a3a', '#e01c10', '#7a0805'));
    if (fine) { line('M627 33Q630 80 652 136', '#4a4d56', 3); line('M646 22Q650 80 674 146', '#4a4d56', 3); line('M392 178C412 122 450 88 505 76', 'rgba(255,255,255,.55)', 4); }
    ell(g, 691, 77, 23, 68, -0.256); g.fillStyle = lin(g, 670, 12, 712, 142, '#ffffff', '#9da1ab', '#eceef2'); g.fill(); ell(g, 692, 77, 16, 58, -0.256); g.fillStyle = lin(g, 676, 30, 710, 130, '#0a0806', '#2b1a0c', '#8a4c10'); g.fill();
    // הלוח הכהה שמאחורי המילה, ולהב הפלדה שמתחתיה
    area('M74 236C150 200 250 178 345 175L470 173L500 300C360 316 190 342 90 384L30 432Z', '#0c0b0d');
    area('M76 237C150 200 250 180 345 175L470 172L466 181L345 182C250 187 160 208 76 237Z', lin(g, 80, 230, 460, 175, '#5e6068', '#ffffff', '#a9acb5'));
    area('M255 372C330 361 396 369 430 396C452 414 468 426 492 434C452 428 428 412 390 397C340 381 292 377 255 381Z', lin(g, 255, 372, 480, 430, '#ff6a3a', '#ff2a18', '#b80d08'));
    line('M112 420C165 394 208 380 256 376', lin(g, 112, 420, 256, 376, 'rgba(255,170,20,0)', '#ffe14a'), 6);
    wheel(g, s);
    area('M30 438C62 394 96 372 162 353C250 330 368 320 480 298L497 328L470 326C360 330 232 352 118 380Q62 402 30 438Z', lin(g, 40, 430, 480, 300, '#8a8d96', '#ffffff', '#b4b7bf', '#ffffff', '#c9ccd3'));
    if (fine) { bolt6(g, 375, 149, 13); bolt6(g, 480, 389, 15); }
    word(g, s, null);
  });
}

/** המאורך: הסמל מימין והמילה לשמאלו, יחס ~3:1 */
export function turboLong(g, x, y, w, h) {
  if (ART) { const s = px(g), a = ART.aspect('long'), H = Math.min(h, w / a), W = H * a; if (H * s >= ART_LONG) { ART.drawArt(g, 'long', x + (w - W) / 2, y + (h - H) / 2, W, H, s); return; } }
  const H = Math.min(h, w / 3.05), W = H * 3.05, x0 = x + (w - W) / 2, y0 = y + (h - H) / 2;
  turboWord(g, x0, y0 + H * 0.03, W - H * 1.0, H * 0.94); turboEmblem(g, x0 + W - H / 2, y0 + H / 2, H / 2);
}

/** הסמל הקטן; r — הרדיוס החיצוני */
export function turboEmblem(g, cx, cy, r) { if (ART && r * px(g) >= ART_ICON) { ART.drawArt(g, 'icon', cx - r, cy - r, r * 2, r * 2, px(g)); return; } g.save(); g.translate(cx, cy); g.scale(r / (WR + 2), r / (WR + 2)); g.translate(-WX, -WY); g.lineJoin = 'round'; wheel(g, px(g)); g.restore(); }

/** המילה בלבד */
export function turboWord(g, x, y, w, h, c = null) { fit(g, LOGO.word, x, y, w, h, (s) => word(g, s, c)); }

/** לוח כהה מעוגל עם שפת זהב דקה */
export function turboPlate(g, x, y, w, h) {
  const r = Math.min(w, h) * 0.2, e = Math.min(w, h) * 0.035, box = (d, q) => { g.beginPath(); g.roundRect(x + d, y + d, w - d * 2, h - d * 2, Math.max(0, r - d)); g.fillStyle = q; g.fill(); };
  g.save(); box(0, LOGO.gold); box(e, lin(g, x, y, x, y + h, '#24262b', LOGO.dark)); g.restore();
}
