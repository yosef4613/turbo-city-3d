// רכבת הקיטור התיירותית: קטר 4-6-0 "הקטר הוותיק" (70414), טנדר עם פחם, וקרון עץ ישן שנכנסים אליו.
// · הכול בקוד, בחומר ובאטלס המשותפים (train_kit): paint מצייר את REGION.steam; הקואורדינטות למטה — יחסית לפינת התחום.
// · החזית ב-‎−Z, הרציף ב-‎+X, ‎y=0 ראש הפס. הקטר: wheels — טווחי הקודקודים של הגלגלים והמוטות; spinSteam מסובב אותם.
// · הקרון: החלונות הם חורים אמיתיים, לכל דופן פאה חיצונית ופאה פנימית; plan — איפה הולכים ואיפה יושבים.
import { FONT, REGION, inset, CELL, builder, sitter } from './train_kit.js';

const PI2 = 6.28319, [RX0, RY0] = REGION.steam;
// ---------- הצבעים ----------
const GREEN = '#1f5a3c', GREEN_D = '#123a27', BLK = '#1b1e21', IRON = '#2a2e32', RED = '#b3241b', RED_D = '#6e1812', BRASS = '#e0a93a', COPPER = '#c8683a', STEEL = '#c3c9cd';
const MAROON = '#7a1c22', CREAM = '#f0dfb4', GOLD = '#e3b04a', ROOF = '#6b6761', WOOD = '#a8682f', WOOD_D = '#7d4a24', WOOD_I = '#c98d50', IVORY = '#f3e8cb';
// ---------- האטלס (512×512) ----------
const A = (x, y, w, h, p = 2) => inset(RX0 + x, RY0 + y, w, h, p);
const UV = {
  tender: A(0, 0, 344, 104), door: A(352, 0, 160, 160, 1), cab: A(0, 104, 176, 120), name: A(176, 104, 168, 40, 1), num: A(176, 144, 112, 44, 1), coal: A(292, 164, 48, 52, 1), back: A(352, 160, 160, 112),
  text: A(4, 224, 344, 40, 1), panel: A(0, 264, 128, 88), blank: A(134, 264, 48, 40, 1), leaf: A(188, 264, 92, 146), wall: A(280, 272, 104, 104), floor: A(384, 272, 64, 104), ceil: A(448, 272, 64, 104),
  drum: A(0, 352, 96, 96, 1), slats: A(96, 352, 92, 64), pict: A(280, 376, 120, 80, 1), plate: A(400, 376, 112, 64), glass: A(96, 416, 184, 40, 1),
};

export function paint(g, e) {
  for (const c of [g, e]) { c.save(); c.translate(RX0, RY0); c.beginPath(); c.rect(0, 0, 512, 512); c.clip(); c.textAlign = 'center'; c.textBaseline = 'middle'; }
  const rect = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const line = (c, col, lw, x, y, w, h, r = 6) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.roundRect(x, y, w, h, r); c.stroke(); };
  const disc = (c, col, x, y, r) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const text = (c, t, x, y, px, col, max, sh, dir = 'rtl') => { c.font = `900 ${px}px ${FONT}`; c.direction = dir; if (sh) { c.fillStyle = sh; c.fillText(t, x + 2, y + 2, max); } c.fillStyle = col; c.fillText(t, x, y, max); };
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  // לוחות עץ לאורך/לרוחב: גוון אחר לכל לוח, סיבים ותפר
  const planks = (c, x, y, w, h, n, base, vert, k = 1) => {
    for (let i = 0; i < n; i++) {
      const v = (0.86 + rnd() * 0.26) * k, s = vert ? w / n : h / n, col = base.map((q) => Math.min(255, q * v) | 0);
      const X = vert ? x + i * s : x, Y = vert ? y : y + i * s, W = vert ? s : w, H = vert ? h : s;
      rect(c, `rgb(${col})`, X, Y, W + 0.5, H + 0.5);
      for (let j = 0; j < 5; j++) { const q = rnd(); rect(c, `rgba(40,16,4,${0.06 + rnd() * 0.1})`, vert ? X + q * W : X, vert ? Y : Y + q * H, vert ? 1 : W, vert ? H : 1); }
      rect(c, 'rgba(30,12,4,.55)', X, Y, vert ? 1.6 : W, vert ? H : 1.6); rect(c, 'rgba(255,230,180,.22)', vert ? X + 1.6 : X, vert ? Y : Y + 1.6, vert ? 1.2 : W, vert ? H : 1.2);
    }
  };
  const rivets = (c, col, x, y, w, h, st) => { for (let i = 0; i <= Math.round(w / st); i++) for (const q of [y, y + h]) disc(c, col, x + (i * w) / Math.round(w / st), q, 1.3); for (let i = 1; i < Math.round(h / st); i++) for (const q of [x, x + w]) disc(c, col, q, y + (i * h) / Math.round(h / st), 1.3); };
  // ---- הטנדר: ירוק, מסגרת זהב כפולה והכיתוב ----
  rect(g, GREEN, 0, 0, 344, 104); rivets(g, '#0f2f20', 6, 6, 332, 92, 11);
  line(g, GOLD, 3, 15, 14, 314, 76, 10); line(g, '#c23a2a', 1.6, 20, 19, 304, 66, 7);
  text(g, 'טורבו סיטי', 172, 55, 58, '#f2c45a', 280, '#0b2418');
  // ---- דלת תיבת העשן: טבעת מסמרות, צירים, ידית ----
  rect(g, '#17191c', 352, 0, 160, 160); disc(g, '#24282c', 432, 80, 78);
  for (let i = 0; i < 28; i++) disc(g, '#4d545a', 432 + Math.cos((i / 28) * PI2) * 71, 80 + Math.sin((i / 28) * PI2) * 71, 2);
  disc(g, '#0c0e10', 432, 80, 64); { const q = g.createRadialGradient(414, 58, 6, 432, 80, 62); q.addColorStop(0, '#4a5157'); q.addColorStop(1, '#23272b'); disc(g, q, 432, 80, 61); }
  for (const y of [54, 106]) { rect(g, '#aab2b8', 374, y - 4, 76, 8); disc(g, '#cfd5d9', 374, y, 7); disc(g, '#cfd5d9', 450, y, 5); }
  g.save(); g.translate(432, 80); g.rotate(0.6); rect(g, '#d6dbdf', -22, -3, 44, 6); g.rotate(1.7); rect(g, '#b4bbc0', -3, -2, 26, 5); g.restore(); disc(g, BRASS, 432, 80, 8); disc(g, '#8a5f16', 432, 80, 3);
  // ---- צד התא: מסגרת זהב והמספר ----
  rect(g, GREEN, 0, 104, 176, 120); rivets(g, '#0f2f20', 5, 109, 166, 110, 11); line(g, GOLD, 3, 14, 117, 148, 94, 9); line(g, '#c23a2a', 1.6, 19, 122, 138, 84, 6);
  text(g, '70414', 88, 160, 48, '#f2c45a', 126, '#0b2418', 'ltr'); text(g, 'טורבו סיטי', 88, 192, 17, '#e8d9ac', 120);
  // ---- שלט השם, המספר שבחזית ----
  const plate = (x, y, w, h, t, px, dir) => { rect(g, '#7a5210', x, y, w, h); rect(g, BRASS, x + 1, y + 1, w - 2, h - 2); rect(g, '#9c1f18', x + 5, y + 5, w - 10, h - 10); text(g, t, x + w / 2, y + h / 2 + 2, px, '#ffe08a', w - 18, '#4d0c08', dir); };
  plate(176, 104, 168, 40, 'הקטר הוותיק', 28, 'rtl'); plate(176, 144, 112, 44, '70414', 34, 'ltr');
  // ---- פחם ----
  rect(g, '#17181a', 176, 188, 176, 36); rect(g, '#17181a', 288, 144, 64, 80); for (let i = 0; i < 90; i++) { const v = 22 + rnd() * 46 | 0; g.fillStyle = `rgb(${v},${v},${v + 4})`; const x = 288 + rnd() * 56, y = 160 + rnd() * 60, r = 2 + rnd() * 4; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x, y - r); g.lineTo(x + r, y + r * 0.4); g.lineTo(x, y + r); g.fill(); }
  // ---- לוח הדוד שבתא: מדים, צינורות ודלת האש (זוהרת) ----
  rect(g, '#23272a', 352, 160, 160, 112); rivets(g, '#4b5257', 358, 166, 148, 100, 12);
  for (const [x, y, r] of [[384, 186, 13], [432, 182, 16], [480, 186, 13]]) { disc(g, BRASS, x, y, r); disc(g, '#f6f1e0', x, y, r - 3); g.strokeStyle = '#b3241b'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r * 0.5, y - r * 0.45); g.stroke(); disc(e, '#6b5b34', x, y, r - 3); }
  for (const x of [370, 400, 464, 494]) rect(g, COPPER, x, 200, 5, 62); rect(g, BRASS, 366, 204, 132, 4); for (const x of [380, 446, 486]) disc(g, RED, x, 214, 6);
  rect(g, '#0e0f10', 408, 224, 48, 38); rect(g, '#ff8a22', 413, 229, 38, 26); rect(g, '#ffd35a', 420, 240, 24, 15); rect(e, '#ff7a18', 413, 229, 38, 26); rect(e, '#ffd35a', 420, 240, 24, 15);
  // ---- כתובת הקרון, אותו פס בלי כתובת ----
  for (const [x, w] of [[0, 352], [128, 60]]) { const y = x ? 264 : 224; rect(g, MAROON, x, y, w, 40); rect(g, GOLD, x, y + 4, w, 2.5); rect(g, GOLD, x, y + 33.5, w, 2.5); }
  text(g, 'רכבת הנוסטלגיה', 176, 246, 32, '#f6cd6a', 330, '#3b090d');
  // ---- הפאנל שמתחת לחלון: לוחות עץ בבורדו ומסגרת זהב ----
  planks(g, 0, 264, 128, 88, 8, [126, 28, 35], true); line(g, GOLD, 2.6, 9, 272, 110, 71, 9); line(g, 'rgba(60,8,12,.8)', 2, 13, 276, 102, 63, 6);
  // ---- כנף הדלת: פאנל תחתון, חלון פתוח (חור), ידית ----
  planks(g, 188, 264, 92, 146, 6, [126, 28, 35], true); line(g, GOLD, 2.6, 197, 350, 74, 50, 7); line(g, GOLD, 2.6, 199, 273, 70, 68, 9); g.clearRect(205, 279, 58, 56);
  rect(g, BRASS, 267, 342, 6, 26); rect(g, '#8a5f16', 267, 366, 6, 2);
  // ---- הפנים: קיר עץ, רצפה, תקרה, ספסל. הזוהר — כדי שבלילה הקרון מואר מבפנים ----
  planks(g, 280, 272, 104, 104, 9, [208, 146, 84], true); rect(g, WOOD_D, 280, 272, 104, 5); rect(g, 'rgba(255,225,160,.35)', 280, 277, 104, 2);
  planks(g, 384, 272, 64, 104, 7, [164, 112, 66], true); planks(g, 448, 272, 64, 104, 7, [243, 232, 203], true);
  for (let i = 0; i < 5; i++) { rect(g, '#3a1f0e', 96, 352 + i * 12.8, 92, 12.8); planks(g, 96, 352.6 + i * 12.8, 92, 10.6, 1, [214, 148, 82], false); }
  const gl = e.createLinearGradient(0, 272, 0, 376); gl.addColorStop(0, '#a8683a'); gl.addColorStop(1, '#6a3c1c'); rect(e, gl, 280, 272, 104, 104); rect(e, '#4a2a16', 384, 272, 64, 104); rect(e, '#c9a870', 448, 272, 64, 104); rect(e, '#7d4c26', 96, 352, 92, 64);
  // ---- השלט העגול שבזנב (מואר) ----
  for (const [c, o, i, t] of [[g, BRASS, '#1d4f8a', '#fff3cf'], [e, '#3a2a0c', '#16406e', '#ffe9b0']]) {
    rect(c, c === g ? BRASS : '#000', 0, 352, 96, 96); disc(c, o, 48, 400, 47); disc(c, i, 48, 400, 41); c.strokeStyle = t; c.lineWidth = 1.6; c.beginPath(); c.arc(48, 400, 37, 0, 7); c.stroke();
    text(c, 'רכבת', 48, 382, 21, t, 60); text(c, 'הנוסטלגיה', 48, 403, 17, t, 68); text(c, '70414', 48, 422, 13, t, 50, null, 'ltr');
  }
  // ---- תמונה ממוסגרת לקיר הקצה: הרים, גשר ורכבת קיטור ----
  rect(g, '#4a2a12', 280, 376, 120, 80); rect(g, GOLD, 284, 380, 112, 72); rect(g, '#e9cf9a', 287, 383, 106, 66);
  g.fillStyle = '#a9905c'; g.beginPath(); g.moveTo(287, 428); g.lineTo(312, 398); g.lineTo(336, 422); g.lineTo(360, 392); g.lineTo(393, 426); g.lineTo(393, 449); g.lineTo(287, 449); g.fill(); rect(g, '#6f5a34', 287, 432, 106, 4); for (let i = 0; i < 8; i++) rect(g, '#6f5a34', 291 + i * 13, 436, 3, 13);
  rect(g, '#33291a', 312, 421, 22, 9); rect(g, '#33291a', 330, 416, 9, 14); rect(g, '#33291a', 314, 414, 4, 8); rect(g, '#6e2f22', 342, 420, 17, 10); rect(g, '#6e2f22', 361, 420, 17, 10); for (const [x, y, r] of [[318, 409, 4], [326, 404, 5], [337, 400, 6]]) disc(g, 'rgba(255,250,235,.8)', x, y, r); rect(e, '#33291a', 284, 380, 112, 72);
  // ---- לוח פלדה עם מסמרות (לבן־אפור: הצבע מהקודקודים) ----
  rect(g, '#f2f2f2', 400, 376, 112, 64); rivets(g, '#8f8f8f', 406, 382, 100, 52, 10);
  // ---- חלונות הקשת של הגג: זכוכית צבעונית מוארת ----
  rect(g, CREAM, 96, 416, 184, 40);
  ['#e8a23a', '#4d9a63', '#e8a23a', '#c2442f'].forEach((c, i) => { const x = 101 + i * 45; for (const [k, a] of [[g, 1], [e, 0.8]]) { k.globalAlpha = a; k.fillStyle = c; k.beginPath(); k.roundRect(x, 422, 39, 28, [12, 12, 2, 2]); k.fill(); k.globalAlpha = 1; } rect(g, CREAM, x + 18, 420, 3, 30); g.strokeStyle = GOLD; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x, 422, 39, 28, [12, 12, 2, 2]); g.stroke(); });
  g.restore(); e.restore();
}

// ---------- עזרים מעל הבונה ----------
function kit() {
  const B = builder(), fixes = [];
  const K = {
    B,
    // פאה בצד (הנורמל n=±1 בציר X), פאת קצה (ציר Z) ופאה שטוחה (ציר Y): uv תמיד קריא למי שמסתכל עליה
    side(x, n, z0, z1, y0, y1, col, uv, ao) { const a = n > 0 ? z1 : z0, b = n > 0 ? z0 : z1; B.quad([x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a], [n, 0, 0], col, ao ?? 1, uv); },
    end(z, n, x0, x1, y0, y1, col, uv, ao) { const a = n > 0 ? x0 : x1, b = n > 0 ? x1 : x0; B.quad([a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z], [0, 0, n], col, ao ?? 1, uv); },
    flat(y, n, x0, x1, z0, z1, col, uv, ao) { B.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, n, 0], col, ao ?? 1, uv); },
    // מצולע קמור ממרכז: שני משולשים בכל ריבוע
    fan(c, pts, h, col, ao = 1, aoE = ao) { for (let i = 0; i < pts.length - 1; i += 2) B.quad(c, pts[i], pts[i + 1], pts[Math.min(i + 2, pts.length - 1)], h, col, [ao, aoE, aoE, aoE]); },
    discZ(x, y, z, r, n, sgn, col, ao, aoE) { K.fan([x, y, z], Array.from({ length: n + 1 }, (_, i) => [x + Math.sin((i / n) * PI2) * r, y + Math.cos((i / n) * PI2) * r, z]), [0, 0, sgn], col, ao, aoE); },
    // גליל לאורך X, מהצד s החוצה (צירים, טבורים) עם מכסה בחוץ
    tubeX(s, x0, x1, y, z, r, n, col, cap = col) {
      const p = (k, x) => [s * x, y + Math.cos((k / n) * PI2) * r, z + Math.sin((k / n) * PI2) * r], q = (k) => [0, Math.cos((k / n) * PI2), Math.sin((k / n) * PI2)];
      for (let k = 0; k < n; k++) { const a = q(k), b = q(k + 1); B.quad(p(k, x0), p(k + 1, x0), p(k + 1, x1), p(k, x1), q(k + 0.5), col, 0.85, null, [a, b, b, a]); }
      if (cap) K.fan([s * x1, y, z], Array.from({ length: n + 1 }, (_, k) => p(k, x1)), [s, 0, 0], cap);
    },
    // תא זוהר/טקסטורה על מה שנבנה בתוך f: cell — מלבן אטלס (הכול באמצעו), או פונקציה (x,y,z) → [u,v]
    uv(cell, f) { const i0 = B.n(); f(); fixes.push([i0, B.n(), typeof cell === 'function' ? cell : () => [(cell[0] + cell[2]) / 2, (cell[1] + cell[3]) / 2]]); },
    // בנייה: uv של התאים, והשמטת המשולשים המנוונים (קצות כדורים ומכסים). ranges — רשומות עם טווחי קודקודים (i0,n או i0..i3) שמתעדכנות
    build(ranges = []) {
      const g = B.build(), p = g.attributes.position, u = g.attributes.uv, P = p.array;
      for (const [a, b, f] of fixes) for (let i = a; i < b; i++) { const q = f(p.getX(i), p.getY(i), p.getZ(i)); u.setXY(i, q[0], q[1]); }
      const map = new Int32Array(p.count + 1), same = (i, j) => Math.abs(P[i * 3] - P[j * 3]) + Math.abs(P[i * 3 + 1] - P[j * 3 + 1]) + Math.abs(P[i * 3 + 2] - P[j * 3 + 2]) < 1e-5; let m = 0;
      for (let i = 0; i < p.count; i += 3) { const ok = !(same(i, i + 1) || same(i + 1, i + 2) || same(i, i + 2)); for (let j = 0; j < 3; j++) { map[i + j] = m; if (ok) { for (const a of Object.values(g.attributes)) for (let k = 0; k < a.itemSize; k++) a.array[m * a.itemSize + k] = a.array[(i + j) * a.itemSize + k]; m++; } } }
      map[p.count] = m; for (const a of Object.values(g.attributes)) { a.array = a.array.slice(0, m * a.itemSize); a.count = m; }
      for (const r of ranges) { if ('n' in r) { const e = map[r.i0 + r.n]; r.i0 = map[r.i0]; r.n = e - r.i0; } else for (const k of ['i0', 'i1', 'i2', 'i3']) r[k] = map[r[k]]; }
      return g;
    },
  };
  return K;
}
/** פגושים, קורת הפגוש, וו וצינורות: sgn — הקצה, zb — פני הקורה, ze — קצה הפגוש */
function buffers(K, sgn, zb, ze, y, beam = RED) {
  const { B } = K, a = Math.min(zb, ze), b = Math.max(zb, ze), m = (zb + ze) / 2;
  B.box(0, y + 0.02, zb - sgn * 0.06, 2.62, 0.4, 0.12, beam, { ao: 0.8 });
  for (const s of [1, -1]) {
    B.tubeZ(s * 0.87, y, Math.min(zb, m), Math.max(zb, m), 0.13, 8, IRON); B.tubeZ(s * 0.87, y, a, b, 0.075, 6, STEEL);
    B.tubeZ(s * 0.87, y, ze - sgn * 0.05, ze, 0.21, 12, STEEL); K.discZ(s * 0.87, y, ze, 0.21, 12, sgn, '#dfe3e6', 1, 0.75); 
    B.beam([s * 0.36, y - 0.05, zb], [s * 0.34, y - 0.42, zb + sgn * 0.12], 0.06, BLK);
  }
  B.box(0, y, zb + sgn * 0.1, 0.1, 0.16, 0.2, IRON); B.beam([0, y - 0.04, zb + sgn * 0.17], [0, y - 0.34, zb + sgn * 0.13], 0.07, '#4a5157');
}
/** גלגל עם חישורים אמיתיים (רואים דרכו): s — הצד, R — רדיוס, ns — חישורים, pin — [dy, dz] של פין הארכובה */
function spoked(K, s, y, z, R, ns, n, pin, X = 0.82) {
  const { B } = K, i0 = B.n(), p = (a, q, x) => [s * x, y + Math.cos(a) * q, z + Math.sin(a) * q], Q = [s, 0, 0], w = 0.12, big = !!pin;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * PI2, b = ((k + 1) / n) * PI2, m = (a + b) / 2, ca = [0, Math.cos(a), Math.sin(a)], cb = [0, Math.cos(b), Math.sin(b)], r1 = R * 0.91, r2 = R * 0.79;
    B.quad(p(a, R, X), p(b, R, X), p(b, r1, X), p(a, r1, X), Q, '#d4d9dc');
    B.quad(p(a, r1, X), p(b, r1, X), p(b, r2, X - 0.02), p(a, r2, X - 0.02), Q, RED, [0.8, 0.8, 1, 1]);
    B.quad(p(a, R, X - w), p(b, R, X - w), p(b, R, X), p(a, R, X), [0, Math.cos(m), Math.sin(m)], '#8b9399', 0.9, null, [ca, cb, cb, ca]);
    B.quad(p(a, r2, X - w), p(b, r2, X - w), p(b, r2, X - 0.02), p(a, r2, X - 0.02), [0, -Math.cos(m), -Math.sin(m)], RED, [0.4, 0.4, 0.75, 0.75]);
  }
  for (let k = 0; k < ns; k++) {
    const a = ((k + 0.5) / ns) * PI2, t = [-Math.sin(a), Math.cos(a)], h0 = R * 0.05, h1 = R * 0.032, v = (q, h, x) => { const o = p(a, q, x); return [o[0], o[1] + t[0] * h, o[2] + t[1] * h]; }, r0 = R * 0.17, r2 = R * 0.8;
    B.quad(v(r0, -h0, X - 0.01), v(r0, h0, X - 0.01), v(r2, h1, X - 0.035), v(r2, -h1, X - 0.035), Q, RED, [1, 1, 0.92, 0.92]);
    for (const e of [-1, 1]) B.quad(v(r0, e * h0, X - 0.01), v(r2, e * h1, X - 0.035), v(r2, e * h1, X - 0.1), v(r0, e * h0, X - 0.1), [0, t[0] * e, t[1] * e], RED, [0.7, 0.7, 0.3, 0.3]);
  }
  K.tubeX(s, X - 0.08, X + 0.035, y, z, R * 0.2, 8, RED, RED); K.tubeX(s, X + 0.035, X + 0.06, y, z, R * 0.1, 6, STEEL, '#e8ecee');
  if (big) {
    const l = Math.hypot(...pin), a = Math.atan2(pin[1], pin[0]), t = [-Math.sin(a), Math.cos(a)], c = (q, h) => [s * (X + 0.036), y + Math.cos(a) * q + t[0] * h, z + Math.sin(a) * q + t[1] * h];
    B.quad(c(0, -0.13), c(0, 0.13), c(l + 0.07, 0.09), c(l + 0.07, -0.09), Q, RED); 
    const cw = (b, q) => p(a + Math.PI + b, q, X + 0.004), W = [-0.62, -0.31, 0, 0.31, 0.62]; // משקולת נגד הארכובה
    for (let j = 0; j < 4; j++) B.quad(cw(W[j], R * 0.8), cw(W[j + 1], R * 0.8), cw(W[j + 1] * 0.9, R * 0.5), cw(W[j] * 0.9, R * 0.5), Q, RED, [1, 1, 0.85, 0.85]);
  }
  return { i0, n: B.n() - i0, cy: y, cz: z, kind: 'spin', r: R };
}
/** פנס: גוף פליז, עדשה זוהרת אל sgn */
function lamp(K, x, y, z, r, l, sgn, cell = CELL.head, body = BRASS) {
  const { B } = K, zf = z + sgn * l;
  B.tubeZ(x, y, Math.min(z, zf), Math.max(z, zf), r, 10, body); K.discZ(x, y, z, r, 6, -sgn, body); K.discZ(x, y, zf, r, 10, sgn, '#4a3410');
  K.uv(cell, () => K.discZ(x, y, zf + sgn * 0.012, r * 0.8, 10, sgn, '#ffffff')); B.box(x, y + r + 0.03, z + (sgn * l) / 2, r * 0.7, 0.08, l * 0.5, body);
}
/** איש עומד (צוות הקטר): הפנים אל ‎−Z, הזרוע שבצד out נשענת על אדן החלון בגובה sill */
function crew(K, x, y, z, out, sill, shirt, k) {
  const { B } = K, skin = k ? '#c48a64' : '#d9a982', OV = '#2f4a78';
  for (const s of [-1, 1]) B.box(x + s * 0.1, y + 0.42, z, 0.16, 0.84, 0.18, OV);
  B.box(x, y + 1.1, z, 0.4, 0.56, 0.24, shirt); B.box(x, y + 1.02, z - 0.012, 0.26, 0.4, 0.245, OV); B.box(x, y + 1.37, z - 0.01, 0.2, 0.07, 0.22, RED);
  B.beam([x + out * 0.2, y + 1.32, z], [x + out * 0.36, sill + 0.07, z - 0.02], 0.1, shirt); B.beam([x + out * 0.36, sill + 0.06, z + 0.02], [x + out * 0.4, sill + 0.06, z - 0.28], 0.09, skin);
  B.beam([x - out * 0.21, y + 1.32, z], [x - out * 0.24, y + 1.05, z - 0.12], 0.1, shirt); B.beam([x - out * 0.24, y + 1.05, z - 0.1], [x - out * 0.16, y + 1.14, z - 0.4], 0.085, skin);
  B.ball(x, y + 1.55, z, 0.105, 0.14, 0.115, skin, 7, 4); if (k) B.ball(x, y + 1.47, z - 0.055, 0.075, 0.08, 0.065, '#cfccc6', 6, 2);
  B.tubeY(x, z, y + 1.6, y + 1.71, 0.118, 8, '#26324a', { r1: 0.125 }); B.box(x, y + 1.615, z - 0.13, 0.17, 0.02, 0.1, '#15181d');
}

// ---------- הקטר ----------
const LL = 11.5, DZ = [-1.35, 0.4, 2.15], DR = 0.84, CR = 0.3, BY = 2.62, BR = 0.79, SR = 0.84, CHZ = -3.85, RB = 1.75;
export const chimney = [0, 4.38, CHZ];
const PIN = (s) => [-CR * 0.7071, s * CR * 0.7071]; // הארכובות בשני הצדדים ברבע סיבוב זו מזו
const XH = -2.4, CY = 0.92; // ראש הצלב והצילינדר
const slide = (dy, dz, l) => dz - Math.sqrt(Math.max(0, l * l - dy * dy)); // מרחק ראש הצלב מהציר, לפי הפין

export function buildSteamLoco() {
  const K = kit(), { B } = K, wheels = [], mains = [];
  // ---- שלדה, קורה קדמית, מגן מסילה ----
  B.box(0, 1.06, 0.1, 1.16, 0.74, 10.3, RED_D, { ao: 0.45 });
  buffers(K, -1, -5.18, -LL / 2, 1.05);
  for (let i = -5; i <= 5; i++) { const x = i * 0.225, zt = -5.24, zb = -5.72 + Math.abs(x) * 0.36; B.beam([x, 0.84, zt], [x * 0.96, 0.17, zb], 0.055, RED); }
  for (const s of [1, -1]) B.beam([0, 0.17, -5.72], [s * 1.12, 0.17, -5.3], 0.07, RED);
  // ---- הגלגלים והמוטות ----
  for (const s of [1, -1]) {
    for (const z of [-4.2, -2.72]) { wheels.push(spoked(K, s, 0.45, z, 0.45, 8, 12, null, 0.8)); }
    const pin = PIN(s);
    for (const z of DZ) wheels.push(spoked(K, s, DR, z, DR, 14, 18, pin));
    // מוט הצימוד: קורה פחוסה עם שלוש עיניים
    let i0 = B.n(); const y = DR + pin[0], X = 0.945;
    for (const j of [0, 1]) B.box(s * X, y, (DZ[j] + DZ[j + 1]) / 2 + pin[1], 0.045, 0.1, DZ[1] - DZ[0], STEEL, { ao: 0.75, bottom: true });
    for (const z of DZ) K.tubeX(s, X - 0.03, X + 0.04, y, z + pin[1], 0.105, 8, STEEL, '#e6eaec');
    wheels.push({ i0, n: B.n() - i0, cy: DR, cz: DZ[1], kind: 'rod', r: CR, py: pin[0], pz: pin[1] });
    // המוט המניע, ראש הצלב והבוכנה (mains: הקצה האחורי מסתובב עם הפין, הקדמי מחליק)
    const len = Math.hypot(DZ[1] + pin[1] - XH, y - CY); i0 = B.n();
    B.beam([s * 1.03, CY, XH], [s * 1.03, y, DZ[1] + pin[1]], 0.095, STEEL); const i1 = B.n(); K.tubeX(s, 0.98, 1.09, y, DZ[1] + pin[1], 0.13, 10, STEEL, '#e6eaec');
    const i2 = B.n(); B.box(s * 1.06, CY, XH, 0.16, 0.26, 0.3, '#9aa2a8'); B.beam([s * 1.06, CY, XH], [s * 1.06, CY, XH - 1.1], 0.06, '#e6eaec');
    mains.push({ i0, i1, i2, i3: B.n(), s, len, py: pin[0], pz: pin[1] });
    for (const q of [-0.19, 0.19]) B.beam([s * 1.06, CY + q, -2.98], [s * 1.06, CY + q, -1.72], 0.06, '#8b9399'); B.box(s * 1.0, CY + 0.12, -1.72, 0.36, 0.72, 0.07, IRON);
    // הצילינדר ותיבת הבוכנות שמעליו
    B.tubeZ(s * 1.09, CY, -4.0, -2.98, 0.34, 12, GREEN_D); K.discZ(s * 1.09, CY, -4.0, 0.34, 12, -1, STEEL, 1, 0.7); K.discZ(s * 1.09, CY, -2.98, 0.34, 8, 1, IRON);
    for (const z of [-4.0, -3.04]) B.tubeZ(s * 1.09, CY, z, z + 0.06, 0.355, 10, BRASS, { a0: (-5 * PI2) / 14, a1: (5 * PI2) / 14 }); K.discZ(s * 1.09, CY, -4.03, 0.13, 8, -1, BRASS);
    B.tubeZ(s * 1.05, 1.42, -3.92, -3.06, 0.17, 8, BLK, { cap0: STEEL }); B.beam([s * 0.7, 2.5, -3.7], [s * 1.0, 1.45, -3.6], 0.2, BLK);
    // גלגל הוויסות: מוט משיכה דק מעל
    B.beam([s * 1.12, 1.4, -3.05], [s * 1.12, 1.36, -0.2], 0.045, STEEL); B.beam([s * 1.12, 1.52, -0.2], [s * 1.12, 1.12, -0.15], 0.07, STEEL);
  }
  // ---- הדוד: תיבת העשן, גליל, חגורות פליז, תא האש ----
  B.tubeZ(0, BY, -4.62, -3.1, SR, 22, BLK, { ao: 0.5 }); B.tubeZ(0, BY, -3.1, -3.04, SR + 0.02, 22, BRASS); K.discZ(0, BY, -3.04, SR + 0.02, 22, 1, BRASS); B.tubeZ(0, BY, -3.04, 3.3, BR, 22, GREEN, { ao: 0.45 });
  for (const z of [-1.75, -0.45, 0.85, 2.15]) B.tubeZ(0, BY, z, z + 0.06, BR + 0.012, 16, BRASS, { ao: 0.6, a0: (-8 * PI2) / 22, a1: (8 * PI2) / 22 });
  B.box(0, 1.62, -3.85, 1.0, 0.6, 1.3, BLK, { ao: 0.6 }); B.box(0, 2.08, 2.3, 1.56, 0.8, 2.0, GREEN, { ao: 0.6 }); B.box(0, 1.35, 2.2, 1.18, 0.6, 2.2, BLK, { ao: 0.5 });
  { // דלת תיבת העשן: שפה וכיפה, הציור מוקרן מלפנים
    const r = [SR, 0.63, 0.38], zz = [-4.62, -4.66, -4.75], p = (k, j) => [Math.sin((k / 20) * PI2) * r[j], BY + Math.cos((k / 20) * PI2) * r[j], zz[j]], u = UV.door, c = [(u[0] + u[2]) / 2, (u[1] + u[3]) / 2];
    K.uv((x, y) => [c[0] - (x / SR) * (u[2] - u[0]) * 0.49, c[1] + ((y - BY) / SR) * (u[3] - u[1]) * 0.49], () => {
      const nn = (k, j) => { const a = (k / 20) * PI2, t = [0, 0.3, 0.2][j], l = Math.hypot(1, t); return [(Math.sin(a) * t) / l, (Math.cos(a) * t) / l, -1 / l]; };
      for (let j = 0; j < 2; j++) for (let k = 0; k < 20; k++) B.quad(p(k, j), p(k + 1, j), p(k + 1, j + 1), p(k, j + 1), [0, 0, -1], '#ffffff', 1, null, [nn(k, j), nn(k + 1, j), nn(k + 1, j + 1), nn(k, j + 1)]);
      K.fan([0, BY, -4.78], Array.from({ length: 21 }, (_, k) => p(k, 2)), [0, 0, -1], '#ffffff');
    });
  }
  B.box(0, BY - 0.6, -4.72, 0.62, 0.25, 0.05, BRASS); K.end(-4.75, -1, -0.31, 0.31, BY - 0.725, BY - 0.475, '#ffffff', UV.num);
  // ---- הארובה, כיפת החול, כיפת הקיטור, שסתומים ומשרוקית ----
  B.tubeY(0, CHZ, 3.38, 3.56, 0.36, 16, BLK, { r1: 0.24, cap: false }); B.tubeY(0, CHZ, 3.56, 4.16, 0.225, 16, BLK, { r1: 0.255, cap: false }); B.tubeY(0, CHZ, 4.12, 4.26, 0.27, 16, COPPER, { r1: 0.36, cap: false }); B.tubeY(0, CHZ, 4.26, 4.38, 0.36, 16, BRASS, { r1: 0.335, cap: '#08090a' });
  B.tubeY(0, -2.2, 3.34, 3.72, 0.31, 14, GREEN, { r1: 0.3, cap: false }); B.ball(0, 3.72, -2.2, 0.3, 0.2, 0.3, GREEN, 14, 2, 0.5); B.tubeY(0, -2.2, 3.42, 3.47, 0.33, 14, BRASS); B.box(0, 3.93, -2.2, 0.12, 0.06, 0.12, BRASS);
  B.tubeY(0, 0.1, 3.3, 3.42, 0.46, 14, BRASS, { r1: 0.37, cap: false }); B.tubeY(0, 0.1, 3.42, 3.8, 0.37, 14, BRASS, { r1: 0.355, cap: false }); B.ball(0, 3.8, 0.1, 0.355, 0.32, 0.355, BRASS, 14, 3, 0.5);
  for (const x of [-0.14, 0.14]) { B.tubeY(x, 1.75, 3.36, 3.74, 0.075, 8, BRASS); B.tubeY(x, 1.75, 3.74, 3.84, 0.045, 6, STEEL); } B.box(0, 3.4, 1.75, 0.5, 0.1, 0.26, GREEN_D);
  B.tubeY(0.25, 2.65, 3.32, 3.6, 0.03, 6, BRASS); B.tubeY(0.25, 2.65, 3.6, 3.86, 0.065, 8, BRASS); B.box(0, 3.45, 2.65, 0.34, 0.12, 0.2, BRASS);
  // ---- מדרך, מאחזים, שלטי השם, צינורות ----
  for (const s of [1, -1]) {
    const q = (x0, x1, y0, z0, y1, z1, col, d) => { const P = (x, y, z) => [s * x, y, z]; B.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z1), P(x0, y1, z1), [0, 1, 0], col); B.quad(P(x1, y0 - d, z0), P(x1, y0, z0), P(x1, y1, z1), P(x1, y1 - d, z1), [s, 0, 0], RED, 1); B.quad(P(x1 + 0.004, y0 - 0.03, z0), P(x1 + 0.004, y0 - 0.01, z0), P(x1 + 0.004, y1 - 0.01, z1), P(x1 + 0.004, y1 - 0.03, z1), [s, 0, 0], GOLD); B.quad(P(x0, y0 - d, z0), P(x1, y0 - d, z0), P(x1, y1 - d, z1), P(x0, y1 - d, z1), [0, -1, 0], BLK, 0.5); };
    q(0.45, 1.42, 1.29, -5.18, 1.29, -4.75, '#3a4046', 0.12); q(0.45, 1.42, 1.29, -4.75, RB, -4.15, '#3a4046', 0.12); q(0.45, 1.42, RB, -4.15, RB, 3.3, '#3a4046', 0.12);
    const hx = 0.86, hy = BY + 0.3; B.beam([s * hx, hy, -4.4], [s * hx, hy, 3.25], 0.036, '#f0d28a'); for (const z of [-4.35, -2.1, 0.4, 3.0]) B.beam([s * 0.7, hy, z], [s * (hx + 0.02), hy, z], 0.05, BRASS);
    // שלט השם עומד על המדרך מעל הגלגל האמצעי
    B.box(s * 1.2, RB + 0.24, -0.45, 0.05, 0.44, 1.86, BRASS); K.side(s * 1.228, s, -1.35, 0.45, RB + 0.03, RB + 0.45, '#ffffff', UV.name); for (const z of [-1.1, 0.2]) B.beam([s * 1.18, RB + 0.2, z], [s * 0.9, RB + 0.02, z], 0.04, BLK);
    B.beam([s * 0.3, 3.4, -2.2], [s * 0.82, 2.7, -1.75], 0.045, COPPER); B.beam([s * 0.82, 2.7, -1.75], [s * 0.86, 1.7, -1.7], 0.045, COPPER); // צינורות החול
    B.beam([s * 0.84, 2.35, -0.9], [s * 0.84, 2.35, 3.3], 0.05, COPPER);
    lamp(K, s * 0.98, 1.47, -4.93, 0.115, 0.17, -1);
    for (const y of [0.42, 0.78]) B.box(s * 1.22, y, 4.6, 0.3, 0.04, 0.5, IRON); for (const z of [4.36, 4.84]) B.beam([s * 1.3, 0.4, z], [s * 1.3, 1.3, z], 0.05, IRON); // מדרגות התא
  }
  B.tubeY(-1.12, -2.55, RB, RB + 0.72, 0.16, 8, BLK, { cap: IRON }); B.tubeY(-1.12, -2.55, RB + 0.3, RB + 0.42, 0.18, 8, BRASS); B.tubeZ(1.12, RB + 0.24, -3.4, -2.0, 0.2, 9, BLK, { cap0: BRASS, cap1: BRASS }); // משאבת האוויר, מכל האוויר
  // ---- הפנס הגדול ----
  B.box(0, 3.47, -4.5, 0.4, 0.1, 0.36, BLK); lamp(K, 0, 3.74, -4.36, 0.25, 0.36, -1); B.tubeY(0, -4.54, 3.98, 4.12, 0.06, 6, BRASS);
  // ---- התא: דפנות עם חלונות, קירות, גג קשתי, לוח המכשירים והצוות ----
  const C0 = 3.3, C1 = 5.4, CF = 1.5, W0 = 2.62, W1 = 3.42, WT = 3.62, CX = 1.4;
  B.box(0, CF - 0.1, (C0 + C1) / 2 + 0.1, 2.7, 0.2, C1 - C0 + 0.3, WOOD_D, { ao: 0.6 });
  for (const s of [1, -1]) {
    K.side(s * CX, s, C0, C1, 1.28, W0, '#ffffff', UV.cab); K.side(s * (CX - 0.05), -s, C0, C1, CF, W0, '#d9cfa6', null, [0.6, 0.6, 0.9, 0.9]);
    for (const [a, b] of [[C0, C0 + 0.14], [C0 + 0.92, C0 + 1.02], [C1 - 0.12, C1]]) { K.side(s * CX, s, a, b, W0, W1, GREEN); K.side(s * (CX - 0.05), -s, a, b, W0, W1, '#d9cfa6'); K.end(a, -1, Math.min(s * CX, s * (CX - 0.05)), Math.max(s * CX, s * (CX - 0.05)), W0, W1, GREEN_D); K.end(b, 1, Math.min(s * CX, s * (CX - 0.05)), Math.max(s * CX, s * (CX - 0.05)), W0, W1, GREEN_D); }
    K.side(s * CX, s, C0, C1, W1, WT, GREEN); K.side(s * (CX - 0.05), -s, C0, C1, W1, WT, '#d9cfa6'); K.side(s * (CX + 0.003), s, C0 + 0.14, C1 - 0.12, W1, W1 + 0.035, GOLD);
    B.box(s * (CX - 0.02), W0 + 0.01, (C0 + C1) / 2, 0.14, 0.05, C1 - C0, WOOD); B.beam([s * (CX + 0.05), 1.5, C1 + 0.05], [s * (CX + 0.05), 3.3, C1 + 0.05], 0.035, '#f0d28a');
    for (const [z, n, col] of [[C0, -1, GREEN], [C0 + 0.04, 1, '#d9cfa6']]) for (const [x0, x1, y0, y1] of [[0, CX, CF - 0.2, 2.75], [0, 0.86, 2.75, W1], [1.27, CX, 2.75, W1], [0, CX, W1, WT]]) K.end(z, n, Math.min(s * x0, s * x1), Math.max(s * x0, s * x1), y0, y1, col);
    const arc = [[1.495, 3.58], [1.3, 3.78], [0.9, 3.98], [0.45, 4.09], [0, 4.12]], R0 = C0 - 0.28, R1 = C1 + 0.34;
    for (let k = 0; k < 4; k++) {
      const a = arc[k], b = arc[k + 1], n = (i) => { const p = arc[Math.max(0, i - 1)], q = arc[Math.min(4, i + 1)], l = Math.hypot(q[1] - p[1], p[0] - q[0]); return i === 4 ? [0, 1, 0] : [(s * (q[1] - p[1])) / l, (p[0] - q[0]) / l, 0]; };
      B.quad([s * a[0], a[1], R0], [s * a[0], a[1], R1], [s * b[0], b[1], R1], [s * b[0], b[1], R0], [s * 0.3, 1, 0], BLK, 1, null, [n(k), n(k), n(k + 1), n(k + 1)]);
      B.quad([s * a[0], a[1] - 0.05, R0], [s * a[0], a[1] - 0.05, R1], [s * b[0], b[1] - 0.05, R1], [s * b[0], b[1] - 0.05, R0], [0, -1, 0], '#d9cfa6', 0.7);
      for (const [z, d] of [[R0, -1], [R1, 1]]) B.quad([s * a[0], a[1] - 0.06, z], [s * b[0], b[1] - 0.06, z], [s * b[0], b[1], z], [s * a[0], a[1], z], [0, 0, d], RED);
      for (const [z, d, c] of [[C0, -1, GREEN], [C0 + 0.04, 1, '#d9cfa6']]) if (k) B.quad([s * a[0], WT, z], [s * b[0], WT, z], [s * b[0], b[1], z], [s * a[0], a[1], z], [0, 0, d], c); else B.quad([s * CX, WT, z], [s * b[0], WT, z], [s * b[0], b[1], z], [s * CX, 3.68, z], [0, 0, d], c);
    }
    K.side(s * 1.495, s, R0, R1, 3.52, 3.58, RED);
  }
  B.box(0, 2.25, C0 + 0.2, 1.3, 1.5, 0.36, BLK); K.end(C0 + 0.39, 1, -0.65, 0.65, CF, 3.0, '#ffffff', UV.back); B.beam([0.1, 2.75, C0 + 0.42], [0.45, 2.45, C0 + 0.5], 0.05, RED);
  crew(K, 0.93, CF, C0 + 1.42, 1, W0 + 0.04, '#e9e4d4', 0); crew(K, -0.93, CF, C0 + 1.42, -1, W0 + 0.04, '#a9c0d8', 1);
  B.box(0, 0.95, 5.35, 0.3, 0.16, 0.8, IRON); K.flat(CF - 0.03, 1, -0.7, 0.7, 5.55, 6.0, '#6d757b'); // מוט הגרירה ולוח המעבר לטנדר
  return { geo: K.build([...wheels, ...mains]), far: farLoco(), L: LL, gap: 0.35, wheels, mains, chimney };
}
/** סיבוב הגלגלים והמוטות: m — מה שהחזיר buildSteamLoco, base — עותק של הקודקודים במנוחה, d — הדרך שנסעה הרכבת (מ'), קדימה חיובי */
export function spinSteam(m, base, d) {
  const at = m.geo.attributes.position, P = at.array;
  for (const w of m.wheels) {
    const a = -d / (w.kind === 'rod' ? DR : w.r), c = Math.cos(a), s = Math.sin(a), dy = w.kind === 'rod' ? w.py * c - w.pz * s - w.py : 0, dz = w.kind === 'rod' ? w.py * s + w.pz * c - w.pz : 0;
    for (let i = w.i0 * 3, e = (w.i0 + w.n) * 3; i < e; i += 3) if (w.kind === 'rod') { P[i + 1] = base[i + 1] + dy; P[i + 2] = base[i + 2] + dz; } else { const y = base[i + 1] - w.cy, z = base[i + 2] - w.cz; P[i + 1] = w.cy + y * c - z * s; P[i + 2] = w.cz + y * s + z * c; }
  }
  const a = -d / DR, c = Math.cos(a), s = Math.sin(a);
  for (const w of m.mains) {
    const y = w.py * c - w.pz * s, z = w.py * s + w.pz * c, dy = y - w.py, dz = z - w.pz, dx = slide(DR + y - CY, DZ[1] + z, w.len) - XH, mid = (XH + DZ[1] + w.pz) / 2;
    for (let i = w.i0 * 3; i < w.i3 * 3; i += 3) { const v = i / 3, pin = v < w.i1 ? base[i + 2] > mid : v < w.i2; P[i + 1] = base[i + 1] + (pin ? dy : 0); P[i + 2] = base[i + 2] + (pin ? dz : dx); }
  }
  at.needsUpdate = true;
}

// ---------- הטנדר ----------
const LT = 6.4;
export function buildSteamTender() {
  const K = kit(), { B } = K, z0 = -3.12, z1 = 2.82, X = 1.36, Y0 = 1.12, Y1 = 2.5;
  B.box(0, 0.98, -0.05, 2.5, 0.26, z1 - z0 + 0.1, IRON, { ao: 0.6 }); buffers(K, 1, z1 + 0.06, LT / 2, 1.02);
  for (const s of [1, -1]) {
    for (const z of [-1.95, 0, 1.95]) { B.wheel(s, 0.82, 0.5, z, 0.5, 14, RED); B.box(s * 1.06, 0.52, z, 0.18, 0.26, 0.28, IRON); K.tubeX(s, 1.12, 1.17, 0.52, z, 0.09, 8, BRASS); B.box(s * 1.06, 0.76, z, 0.1, 0.07, 0.95, '#4a5157', { ao: 0.6 }); B.box(s * 1.05, 0.84, z, 0.1, 0.06, 0.55, '#4a5157'); }
    B.box(s * 0.99, 0.72, 0, 0.06, 0.34, 5.1, RED, { ao: 0.6 });
    K.side(s * X, s, z0, z1, Y0, Y1, '#ffffff', UV.tender); K.side(s * (X + 0.004), s, z0, z1, Y0, Y0 + 0.05, RED);
    // שפה מתרחבת סביב הפחם
    B.quad([s * X, Y1, z0], [s * X, Y1, z1], [s * (X + 0.1), Y1 + 0.24, z1], [s * (X + 0.1), Y1 + 0.24, z0], [s, -0.3, 0], GREEN, [0.8, 0.8, 1, 1]); B.quad([s * (X + 0.1), Y1 + 0.24, z0], [s * (X + 0.1), Y1 + 0.24, z1], [s * (X - 0.02), Y1 - 0.1, z1], [s * (X - 0.02), Y1 - 0.1, z0], [-s, 0.3, 0], GREEN_D);
    B.beam([s * (X + 0.1), Y1 + 0.25, z0], [s * (X + 0.1), Y1 + 0.25, z1], 0.045, BRASS);
    B.beam([s * (X + 0.06), 1.3, z0 + 0.1], [s * (X + 0.06), 2.45, z0 + 0.1], 0.035, '#f0d28a'); for (const y of [0.42, 0.75]) B.box(s * 1.22, y, z0 + 0.3, 0.3, 0.04, 0.42, IRON); B.beam([s * 1.3, 0.4, z0 + 0.3], [s * 1.3, 1.0, z0 + 0.3], 0.05, IRON);
    lamp(K, s * 1.0, 2.2, z1 + 0.02, 0.1, 0.14, 1, CELL.tail);
  }
  // קצוות: לוח קדמי עם דלת הפחם, אחורי עם סולם
  K.end(z0, -1, -X, X, Y0, Y1 + 0.24, GREEN, UV.plate); K.end(z0 - 0.01, -1, -0.45, 0.45, 1.5, 2.5, IRON); K.end(z1, 1, -X, X, Y0, Y1 + 0.24, GREEN, UV.plate); K.end(z1 + 0.012, 1, -0.4, 0.4, 1.95, 2.26, '#ffffff', UV.num);
  for (const x of [0.52, 0.86]) B.beam([x, 1.15, z1 + 0.09], [x, 2.78, z1 + 0.09], 0.04, STEEL); for (let i = 0; i < 6; i++) B.beam([0.52, 1.3 + i * 0.27, z1 + 0.09], [0.86, 1.3 + i * 0.27, z1 + 0.09], 0.035, STEEL);
  // סיפון המים מאחור: פתח מילוי וארגז כלים
  K.flat(Y1 + 0.08, 1, -X, X, 1.55, z1, GREEN_D); K.end(1.55, 1, -X, X, Y1 + 0.08, Y1 + 0.5, GREEN); K.end(1.5, -1, -X, X, Y1 - 0.1, Y1 + 0.5, GREEN_D); K.flat(Y1 + 0.5, 1, -X, X, 1.5, 1.55, BRASS); B.tubeY(-0.45, 2.2, Y1 + 0.08, Y1 + 0.32, 0.26, 12, IRON, { cap: '#4a5157' }); B.box(-0.45, Y1 + 0.35, 2.2, 0.5, 0.05, 0.07, BRASS); B.box(0.62, Y1 + 0.2, 2.2, 0.7, 0.26, 0.45, RED);
  // ערמת הפחם: רשת גבשושית + גושים
  const nx = 7, nz = 12, H = (i, j) => { const u = (i / nx) * 2 - 1, v = j / nz, r = Math.sin(i * 12.9 + j * 78.2) * 43758.5, q = r - Math.floor(r), rim = Math.abs(u) > 0.99 || j === 0 || j === nz; return [u * 1.36 + (rim ? 0 : (q - 0.5) * 0.12), Y1 - 0.02 + (rim ? 0 : 0.12) + Math.pow(Math.max(0, 1 - u * u), 0.7) * Math.pow(Math.sin(Math.min(1, v * 1.15 + 0.1) * 2.9), 0.6) * 0.62 + (rim ? 0 : (q - 0.5) * 0.24), z0 + 0.02 + v * (1.5 - z0 - 0.04)]; };
  // הנורמל כלפי מטה בכוונה: הפחם מט — בלי ברק השמש של החומר המשותף; הצורה באה מההצללה
  const T = UV.coal, dn = [0, -1, 0], D4 = [dn, dn, dn, dn], sh = (p, i, j) => 2.4 + (p[1] - Y1) * 4 + ((i * 7 + j * 5) % 5) * 0.6; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) B.quad(H(i, j), H(i + 1, j), H(i + 1, j + 1), H(i, j + 1), [0, 1, 0], '#ffffff', [sh(H(i, j), i, j), sh(H(i + 1, j), i + 1, j), sh(H(i + 1, j + 1), i + 1, j + 1), sh(H(i, j + 1), i, j + 1)], T, D4);
  for (let i = 0; i < 9; i++) B.box(Math.sin(i * 5.1) * 0.75, Y1 + 0.52 + Math.cos(i * 5.1) * 0.02 - Math.abs(Math.sin(i * 5.1)) * 0.2, -2.45 + i * 0.4, 0.2, 0.18, 0.22, i % 2 ? '#2a2b2e' : '#1a1b1d', { tx: 0.05, tz: 0.04 });
  B.beam([0.95, Y1 + 0.36, -2.7], [0.75, Y1 + 0.62, -1.4], 0.045, WOOD); B.box(0.98, Y1 + 0.33, -2.85, 0.28, 0.04, 0.34, '#8b9399'); // את הכבאי
  return { geo: K.build(), far: farTender(), L: LT, gap: 0.7 };
}

// ---------- הקרון ----------
const LC = 14, HW = 1.42, IW = 1.28, FL = 0.95, WY0 = 1.88, WY1 = 2.76, DW = 0.55, DY = 2.9, EV = 3.2, CE = 3.08, BAY = 1.96, B0 = 0.66, WH = 0.38, ZE = 6.68, TH = 0.12, ZB = 5.6;
const ROOFP = [[1.48, 3.17], [1.36, 3.33], [1.1, 3.46], [0.74, 3.55]], TOPP = [[0.84, 3.86], [0.66, 3.97], [0.34, 4.05], [0, 4.08]];
export function buildSteamCoach(end = false) {
  const K = kit(), { B } = K, leaves = [], blocks = [], free = [], z0 = -ZE, z1 = end ? ZB : ZE, zr = end ? 6.8 : ZE + 0.06, zt = z1 + 0.06;
  // חלונות (מרכזים) וספסלים: שלושה תאים בכל חצי; בקרון האחרון החצי האחורי קצר — שני תאים וחצי
  const wins = [], bench = []; // bench: [z של גב הספסל, כיוון]
  for (const h of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a = B0 + BAY * i, half = end && h > 0 && i === 2;
    for (const w of half ? [0.5] : [0.52, 1.44]) wins.push(h * (a + w));
    bench.push([h * a, h]); if (!half) bench.push([h * (a + BAY), -h]);
  }
  wins.sort((a, b) => a - b);
  const segs = [], zi0 = z0 + TH, zi1 = z1 - TH; // קטעי הקיר שבין החלונות והדלת
  { let c = z0; for (const [a, b, k] of [...wins.map((w) => [w - WH, w + WH, 0]), [-DW, DW, 1]].sort((p, q) => p[0] - q[0])) { segs.push([c, a, 2], [a, b, k]); c = b; } segs.push([c, z1, 2]); }
  // ---- הדפנות: חוץ ----
  for (const s of [1, -1]) {
    const X = s * HW, XI = s * IW;
    for (let q = 0; q < 2; q++) { // הפאנלים שמתחת לחלונות
      const a = q ? DW : z0, b = q ? z1 : -DW, n = Math.round((b - a) / 0.98); for (let i = 0; i < n; i++) K.side(X, s, a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n, FL, WY0 - 0.04, '#ffffff', UV.panel, [0.82, 0.82, 1, 1]);
      K.side(s * (HW + 0.012), s, a, b, WY0 - 0.04, WY0, GOLD); B.quad([X, WY0, a], [X, WY0, b], [s * (HW + 0.012), WY0, b], [s * (HW + 0.012), WY0, a], [0, 1, 0], GOLD);
      K.side(X, s, a, b, WY1, DY, CREAM);
      // הכתובת: פעמיים בכל צד, ופס זהב לידה
      const m = (a + b) / 2, tw = 1.32; K.side(X, s, m - tw, m + tw, DY, EV, '#ffffff', UV.text); K.side(X, s, a, m - tw, DY, EV, '#ffffff', UV.blank); K.side(X, s, m + tw, b, DY, EV, '#ffffff', UV.blank);
    }
    K.side(X, s, -DW, DW, DY, EV, '#ffffff', UV.blank); B.box(s * (HW + 0.03), DY + 0.03, s > 0 ? 0.45 : 0, 0.07, 0.05, s > 0 ? 2.1 : 1.2, BRASS); // מסילת הדלת
    for (const [a, b, k] of segs) {
      if (k === 2) { K.side(X, s, a, b, WY0, WY1, CREAM); continue; }
      if (k === 1) continue;
      const xo = HW + 0.014, t = 0.045; // מסגרת עץ מוזהבת, עומק החלון, ופינות עליונות מעוגלות
      K.side(s * xo, s, a - t, b + t, WY1, WY1 + t, WOOD); K.side(s * xo, s, a - t, a, WY0, WY1, WOOD); K.side(s * xo, s, b, b + t, WY0, WY1, WOOD);
      for (const [p, d] of [[a, 1], [b, -1]]) B.quad([X, WY1, p], [X, WY1 - 0.14, p], [X, WY1 - 0.045, p + d * 0.045], [X, WY1, p + d * 0.14], [s, 0, 0], CREAM);
    }
    // ידיות פליז לצד הדלת, מדרגות
    for (const e of [-1, 1]) if (s < 0 || e < 0) { B.beam([s * (HW + 0.055), 1.25, e * 0.68], [s * (HW + 0.055), 2.5, e * 0.68], 0.036, BRASS); for (const y of [1.25, 2.5]) B.box(s * (HW + 0.03), y, e * 0.68, 0.06, 0.05, 0.05, BRASS); }
    for (const [y, x] of [[0.36, 1.36], [0.64, 1.32]]) B.box(s * x, y, 0, 0.26, 0.045, 1.1, WOOD, { bottom: true }); for (const e of [-0.5, 0.5]) B.beam([s * 1.24, 0.34, e], [s * 1.24, 0.75, e], 0.05, IRON);
    B.box(s * (HW - 0.02), FL - 0.02, 0, 0.12, 0.05, 1.12, BRASS);
    // קורת הצד, מוטות המתיחה, ארגזים מתחת לרצפה
    B.box(s * 1.3, 0.82, (z0 + (end ? 6.6 : zr)) / 2, 0.16, 0.24, (end ? 6.6 : zr) - z0, IRON, { ao: 0.6 }); B.beam([s * 1.22, 0.72, -3.0], [s * 1.22, 0.42, -1.4], 0.05, '#4a5157'); B.beam([s * 1.22, 0.72, 3.0], [s * 1.22, 0.42, 1.4], 0.05, '#4a5157'); B.beam([s * 1.22, 0.42, -1.4], [s * 1.22, 0.42, 1.4], 0.05, '#4a5157');
    B.box(s * 0.85, 0.52, s * 1.5, 0.5, 0.42, 1.0, BLK, { ao: 0.6 });
    // ---- פנים הדופן והגג (זוהר בלילה בצבעיו) ----
    if (B.lit) B.lit(true);
    for (const [a, b] of [[zi0, -DW], [DW, zi1]]) {
      const n = Math.round((b - a) / 1.9); for (let i = 0; i < n; i++) K.side(XI, -s, a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n, FL, WY0, '#ffffff', UV.wall, [0.6, 0.6, 0.95, 0.95]);
      K.side(XI, -s, a, b, WY1, CE, IVORY); B.box(s * (IW - 0.03), WY0, (a + b) / 2, 0.08, 0.04, b - a, WOOD_D);
    }
    K.side(XI, -s, -DW, DW, DY, CE, IVORY);
    for (const [a, b, k] of segs) {
      if (k === 2) { K.side(XI, -s, Math.max(a, zi0), Math.min(b, zi1), WY0, WY1, WOOD_I); continue; }
      const y0 = k ? FL : WY0, y1 = k ? DY : WY1, P = (x, y, z) => [x, y, z]; // עומק הפתח
      B.quad(P(X, y0, a), P(X, y1, a), P(XI, y1, a), P(XI, y0, a), [0, 0, 1], k ? WOOD : WOOD); B.quad(P(X, y0, b), P(X, y1, b), P(XI, y1, b), P(XI, y0, b), [0, 0, -1], k ? WOOD : WOOD); B.quad(P(X, y1, a), P(X, y1, b), P(XI, y1, b), P(XI, y1, a), [0, -1, 0], WOOD_D);
      if (!k) B.quad(P(X, y0, a), P(X, y0, b), P(XI, y0, b), P(XI, y0, a), [0, 1, 0], WOOD);
      else { K.side(XI, -s, a - 0.08, a, FL, DY, WOOD_D); K.side(XI, -s, b, b + 0.08, FL, DY, WOOD_D); }
    }
    // התקרה: שיפוע לוחות, חלונות צבעוניים, תקרה עליונה
    const CP = [[IW, CE], [1.0, 3.2], [0.68, 3.29]], nz = 4, ZZ = (i) => zi0 + ((zi1 - zi0) * i) / nz;
    for (let i = 0; i < nz; i++) {
      for (let k = 0; k < 2; k++) B.quad([s * CP[k][0], CP[k][1], ZZ(i)], [s * CP[k][0], CP[k][1], ZZ(i + 1)], [s * CP[k + 1][0], CP[k + 1][1], ZZ(i + 1)], [s * CP[k + 1][0], CP[k + 1][1], ZZ(i)], [0, -1, 0], IVORY, 0.92);
      K.flat(3.84, -1, s > 0 ? 0 : -0.68, s > 0 ? 0.68 : 0, ZZ(i), ZZ(i + 1), '#ffffff', UV.ceil, 0.95);
    }
    K.side(s * 0.68, -s, zi0, zi1, 3.29, 3.53, WOOD_I); K.side(s * 0.68, -s, zi0, zi1, 3.81, 3.84, WOOD);
    if (B.lit) B.lit(false);
    for (let i = 0; i < 7; i++) { const a = z0 + ((z1 - z0) * i) / 7, b = z0 + ((z1 - z0) * (i + 1)) / 7; K.side(s * 0.74, s, a, b, 3.55, 3.86, '#ffffff', UV.glass); K.side(s * 0.68, -s, Math.max(a, zi0), Math.min(b, zi1), 3.53, 3.81, '#ffffff', UV.glass); }
    // ---- הגג מבחוץ ----
    const roof = (L, zr) => { const nr = (i) => { const p = L[Math.max(0, i - 1)], q = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(q[1] - p[1], p[0] - q[0]); return L[i][0] === 0 ? [0, 1, 0] : [(s * (q[1] - p[1])) / l, (p[0] - q[0]) / l, 0]; };
      for (let k = 0; k < L.length - 1; k++) { const p = L[k], q = L[k + 1]; B.quad([s * p[0], p[1], z0 - 0.06], [s * p[0], p[1], zr], [s * q[0], q[1], zr], [s * q[0], q[1], z0 - 0.06], [s * 0.4, 1, 0], ROOF, 1, null, [nr(k), nr(k), nr(k + 1), nr(k + 1)]); } };
    roof(ROOFP, zr); roof(TOPP, zt);
    K.side(s * 1.48, s, z0 - 0.06, zr, 3.125, 3.17, GOLD); K.side(s * 0.84, s, z0 - 0.06, zt, 3.82, 3.86, GOLD); B.quad([s * 0.74, 3.82, z0 - 0.06], [s * 0.84, 3.82, z0 - 0.06], [s * 0.84, 3.82, zt], [s * 0.74, 3.82, zt], [0, -1, 0], WOOD_D); B.quad([s * HW, 3.125, z0 - 0.06], [s * 1.48, 3.125, z0 - 0.06], [s * 1.48, 3.125, zr], [s * HW, 3.125, zr], [0, -1, 0], WOOD_D);
    for (const z of [-4.6, 0, 4.6]) { B.tubeY(s * 1.08, z, 3.44, 3.58, 0.05, 4, IRON, { cap: false }); B.tubeZ(s * 1.08, 3.63, z - 0.16, z + 0.16, 0.085, 6, ROOF, { cap0: BLK, cap1: BLK }); } // אווררי הגג
  }
  // ---- כנפי הדלתות: ‎+X נוסעת על מסילה מחוץ לקיר, ‎−X קבועה ----
  for (const s of [1, -1]) {
    const i0 = B.n(), xo = s > 0 ? HW + 0.065 : HW - 0.03, xi = xo - 0.045, w = DW + (s > 0 ? 0.05 : 0);
    K.side(s * xo, s, -w, w, FL, DY, '#ffffff', UV.leaf); K.side(s * xi, -s, -w, w, FL, DY, '#ffffff', UV.leaf, 0.85); for (const e of [-1, 1]) K.end(e * w, e, Math.min(s * xi, s * xo), Math.max(s * xi, s * xo), FL, DY, MAROON); K.flat(DY, 1, Math.min(s * xi, s * xo), Math.max(s * xi, s * xo), -w, w, MAROON);
    if (s > 0) leaves.push({ i0, n: B.n() - i0, sgn: 1 });
  }
  // ---- קירות הקצה עם פתח המעבר ----
  const G = 0.4;
  for (const [zo, zi, n] of [[z0, zi0, -1], [z1, zi1, 1]]) {
    for (const s of [1, -1]) {
      const e = (z, m, x0, x1, y0, y1, c, uv, ao) => K.end(z, m, Math.min(s * x0, s * x1), Math.max(s * x0, s * x1), y0, y1, c, uv, ao);
      e(zo, n, G, HW, FL, DY, '#ffffff', UV.panel); e(zo, n, 0, HW, DY, EV, MAROON);       if (B.lit) B.lit(true);
      e(zi, -n, G, IW, FL, WY0, '#ffffff', UV.wall, [0.6, 0.6, 0.95, 0.95]); e(zi, -n, G, IW, WY0, DY, WOOD_I); e(zi, -n, 0, IW, DY, CE, IVORY); B.quad([0, CE, zi], [s * IW, CE, zi], [s * 0.68, 3.29, zi], [0, 3.29, zi], [0, 0, -n], IVORY); e(zi, -n, 0, 0.68, 3.29, 3.84, WOOD_I);
      B.quad([s * G, FL, zo], [s * G, FL, zi], [s * G, DY, zi], [s * G, DY, zo], [-s, 0, 0], WOOD_D);
      if (B.lit) B.lit(false);
      e(zi - n * 0.012, -n, 0.5, 1.2, 2.05, 2.55, '#ffffff', UV.pict);
    }
    const zg = zo + n * 0.055; if (!(end && n > 0)) gable(K, zg, n, ROOFP, MAROON); gable(K, zg, n, [[0.74, 3.54], ...TOPP], CREAM);
    K.flat(DY, -1, -G, G, Math.min(zo, zi), Math.max(zo, zi), WOOD_D); K.flat(FL, 1, -G, G, Math.min(zo, zi), Math.max(zo, zi), IRON);
    if (n > 0 && end) continue;
    // המעבר: מפוח עור, משטח דריכה, מסגרת
    const F = 5, D = 0.62, wi = 0.44, wo = 0.56, yt = 2.96, f = (i) => (i % 2 ? 0.06 : 0);
    for (let i = 0; i < F; i++) {
      const a = zo + (n * D * i) / F, b = zo + (n * D * (i + 1)) / F, p = f(i), q = f(i + 1), ao = p > q ? [1, 0.45, 0.45, 1] : [0.45, 1, 1, 0.45], C = '#3b3330';
      for (const s of [1, -1]) { B.quad([s * (wo + p), 0.86, a], [s * (wo + q), 0.86, b], [s * (wo + q), yt + 0.1 + q, b], [s * (wo + p), yt + 0.1 + p, a], [s, 0, 0], C, ao); B.quad([s * (wi + p), FL, a], [s * (wi + q), FL, b], [s * (wi + q), yt, b], [s * (wi + p), yt, a], [-s, 0, 0], '#5a4a40', ao); }
      B.quad([-(wo + p), yt + 0.1 + p, a], [wo + p, yt + 0.1 + p, a], [wo + q, yt + 0.1 + q, b], [-(wo + q), yt + 0.1 + q, b], [0, 1, 0], C, [ao[0], ao[0], ao[1], ao[1]]); B.quad([-(wi + p), yt, a], [wi + p, yt, a], [wi + q, yt, b], [-(wi + q), yt, b], [0, -1, 0], '#5a4a40', 0.7);
    }
    const ze = zo + n * D, o = wo + 0.06, r = wi + 0.02; for (const s of [1, -1]) K.end(ze, n, Math.min(s * r, s * o), Math.max(s * r, s * o), 0.86, yt + 0.16, IRON); K.end(ze, n, -r, r, yt - 0.02, yt + 0.16, IRON); K.flat(FL, 1, -0.5, 0.5, Math.min(zo, ze + n * 0.06), Math.max(zo, ze + n * 0.06), '#6d757b');
  }
  // ---- רצפה, ספסלים, נוסעים, מדפי מזוודות, מנורות ----
  if (B.lit) B.lit(true);
  for (let i = 0; i < 6; i++) for (const s of [1, -1]) K.flat(FL, 1, s > 0 ? 0 : -IW, s > 0 ? IW : 0, zi0 + ((zi1 - zi0) * i) / 6, zi0 + ((zi1 - zi0) * (i + 1)) / 6, '#ffffff', UV.floor, s > 0 ? [1, 0.7, 0.7, 1] : [0.7, 1, 1, 0.7]);
  K.flat(FL + 0.006, 1, -0.26, 0.26, zi0, zi1, '#8a2a2c'); for (const s of [1, -1]) K.flat(FL + 0.009, 1, s > 0 ? 0.2 : -0.23, s > 0 ? 0.23 : -0.2, zi0, zi1, BRASS); // שטיח המעבר
  const AX = 0.36, who = { '0:1': [0, 2], '2:-1': [1, 1, 1], '3:1': [1, 3], '5:1': [0, 0], '6:-1': [1, 5], '8:1': [0, 2], '9:-1': [0, 3, 1] }; // ספסל:צד → [מושב, מראה, ילד]
  if (end) delete who['6:-1'];
  bench.forEach(([zb, f], bi) => {
    const c = zb + f * 0.27, zz = (v) => zb + f * v, q = (a, b) => [Math.min(zz(a), zz(b)), Math.max(zz(a), zz(b))];
    for (const s of [1, -1]) {
      const x0 = Math.min(s * AX, s * IW), x1 = Math.max(s * AX, s * IW), [p, r] = q(0.09, 0.52);
      K.flat(FL + 0.46, 1, x0, x1, p, r, '#ffffff', UV.slats, f > 0 ? [0.7, 0.7, 1, 1] : [1, 1, 0.7, 0.7]); K.end(zz(0.52), f, x0, x1, FL + 0.36, FL + 0.46, WOOD_D);
      B.quad([x0, FL + 0.46, zz(0.12)], [x1, FL + 0.46, zz(0.12)], [x1, FL + 1.12, zz(0.04)], [x0, FL + 1.12, zz(0.04)], [0, 0, f], '#ffffff', [0.7, 0.7, 1, 1], UV.slats); if (!bench.some((o) => o[0] === zb && o[1] !== f)) K.end(zb, -f, x0, x1, FL, FL + 1.15, '#ffffff', UV.slats, 0.9);
      K.flat(FL + 1.15, 1, x0, x1, ...q(-0.01, 0.07), WOOD); K.end(zz(0.075), f, x0, x1, FL + 1.09, FL + 1.15, WOOD); K.flat(FL + 1.09, -1, x0, x1, ...q(-0.01, 0.07), WOOD_D);
      const ax = s * (AX - 0.005), P = (h, v) => [ax, FL + h, zz(v)]; // דופן המעבר: צללית ספסל, משענת יד מפליז
      B.quad(P(0, 0), P(0, 0.5), P(0.66, 0.5), P(0.66, 0), [-s, 0, 0], WOOD_I, [0.6, 0.6, 1, 1]); B.quad(P(0.66, 0), P(0.66, 0.13), P(1.15, 0.075), P(1.15, 0), [-s, 0, 0], WOOD_I); K.end(zz(0.525), f, Math.min(ax, s * (AX + 0.05)), Math.max(ax, s * (AX + 0.05)), FL, FL + 0.66, WOOD); K.side(s * (AX + 0.05), s, ...q(0.1, 0.52), FL + 0.46, FL + 0.66, WOOD_D);
      B.box(s * (AX + 0.02), FL + 0.68, zz(0.3), 0.07, 0.04, 0.46, BRASS);
      const m = who[bi + ':' + s]; [0.6, 1.05].forEach((x, i) => { if (m && m[0] === i) sitter(B, s * x, FL, c, f, m[1], !!m[2]); else free.push({ x: s * x, z: c, f }); });
      const [ba, bb] = q(0, m ? 0.85 : 0.54); blocks.push([x0, ba, x1, bb]);
    }
  });
  for (const s of [1, -1]) for (const [a, b] of [[zi0, -B0], [B0, zi1]]) {
    for (const x of [0.96, 1.07, 1.18]) B.box(s * x, WY1 + 0.07, (a + b) / 2, 0.05, 0.025, b - a, WOOD, { bottom: true }); B.beam([s * 0.92, WY1 + 0.13, a], [s * 0.92, WY1 + 0.13, b], 0.03, BRASS);
    const n = Math.round((b - a) / BAY); for (let i = 0; i <= n; i++) { const z = a + 0.03 + ((b - a - 0.06) * i) / n; B.beam([s * IW, WY1 - 0.08, z], [s * 0.92, WY1 + 0.11, z], 0.035, BRASS); }
  }
  for (const [x, z, l, h, c] of [[1.09, -5.3, 0.62, 0.2, WOOD_D], [1.1, -2.2, 0.5, 0.18, '#2b3444'], [-1.09, 1.8, 0.7, 0.2, '#8a2a2c'], [-1.1, -3.6, 0.55, 0.17, WOOD_D], [1.09, 3.6, 0.6, 0.2, WOOD]]) { B.box(x, WY1 + 0.085 + h / 2, z, 0.3, h, l, c); B.box(x, WY1 + 0.088 + h / 2, z, 0.31, h + 0.004, 0.05, BRASS); }
  for (const s of [1, -1]) for (const e of [-0.6, 0.6]) B.beam([s * 0.72, FL, e], [s * 0.72, 3.27, e], 0.036, BRASS);
  for (let i = 1; i < 7; i++) { const z = zi0 + ((zi1 - zi0) * i) / 7; B.box(0, 3.81, z, 1.36, 0.05, 0.07, WOOD, { bottom: true }); }
  if (B.lit) B.lit(false);
  const lamps = end ? [-5.5, -3.0, -0.4, 2.2, 4.6] : [-5.5, -2.8, 0, 2.8, 5.5];
  for (const z of lamps) { B.tubeY(0, z, 3.5, 3.84, 0.018, 3, BRASS, { cap: false }); B.tubeY(0, z, 3.46, 3.54, 0.13, 7, BRASS, { r1: 0.03, cap: false }); K.uv(CELL.warm, () => B.ball(0, 3.42, z, 0.1, 0.1, 0.1, '#fff0c8', 7, 3)); }
  // ---- מתחת: בוגים ופגושים ----
  for (const zc of [-4.7, 4.7]) for (const s of [1, -1]) {
    for (const w of [-0.95, 0.95]) { B.wheel(s, 0.82, 0.46, zc + w, 0.46, 11, MAROON); B.box(s * 1.02, 0.46, zc + w, 0.18, 0.24, 0.26, IRON); K.tubeX(s, 1.1, 1.14, 0.46, zc + w, 0.07, 6, BRASS); }
    B.box(s * 1.0, 0.62, zc, 0.1, 0.12, 2.5, '#4a5157', { ao: 0.6 }); B.box(s * 1.02, 0.42, zc, 0.12, 0.3, 0.6, '#4a5157', { ao: 0.6 }); for (const e of [-0.15, 0.15]) B.box(s * 1.08, 0.44, zc + e, 0.08, 0.26, 0.1, GOLD, { ao: 0.6 });
  }
  buffers(K, -1, z0 - 0.02, -LC / 2, 0.72, IRON); buffers(K, 1, end ? 6.72 : z1 + 0.02, LC / 2, 0.72, end ? RED : IRON);
  if (end) balcony(K, z1, 6.72, zr);
  const plan = { floor: FL, hw: IW, ceil: 3.05, z0: zi0, z1: end ? 6.6 : zi1, doors: [{ z: 0, w: 2 * DW }], gang: [true, !end], aisle: 0.35, seats: free, blocks };
  if (end) for (const s of [1, -1]) blocks.push([Math.min(s * G, s * HW), zi1, Math.max(s * G, s * HW), z1]); // קיר הקצה שבין הקרון למרפסת
  return { geo: K.build(leaves), far: farCoach(end), L: LC, gap: 0.7, leaves, signs: [], plan };
}
/** סוגר קצה של גג לפי הפרופיל שלו */
const gable = (K, z, n, L, col) => { for (const s of [1, -1]) for (let k = 0; k < L.length - 1; k++) K.B.quad([0, L[k][1], z], [s * L[k][0], L[k][1], z], [s * L[k + 1][0], L[k + 1][1], z], [0, L[k + 1][1], z], [0, 0, n], col); };
/** המרפסת האחורית: רצפת עץ, מעקה פליז, עמודים, פנסים, שלט עגול מואר ופנסי זנב */
function balcony(K, a, b, zr) {
  const { B } = K, X = 1.3, h = FL + 1.02;
  for (const s of [1, -1]) K.flat(FL, 1, s > 0 ? 0 : -HW, s > 0 ? HW : 0, a, b + 0.04, '#ffffff', UV.floor); K.side(HW, 1, a, b + 0.04, 0.83, FL, MAROON); K.side(-HW, -1, a, b + 0.04, 0.83, FL, MAROON); K.end(b + 0.04, 1, -HW, HW, 0.83, FL, MAROON); K.end(b + 0.045, 1, -HW, HW, 0.9, 0.93, GOLD);
  // התקרה שמעל, וקצה הגג
  K.flat(3.12, -1, -HW, HW, a, zr, '#ffffff', UV.ceil); for (const s of [1, -1]) { K.end(zr, 1, s > 0 ? 0 : -1.48, s > 0 ? 1.48 : 0, 3.12, 3.18, GOLD); B.beam([0, 3.56, zr], [s * 0.74, 3.55, zr], 0.05, GOLD); }
  gable(K, zr, 1, ROOFP, MAROON); K.flat(3.55, 1, -0.74, 0.74, a, zr, ROOF);
  for (const s of [1, -1]) {
    B.tubeY(s * X, b, FL, 3.12, 0.045, 8, BRASS, { cap: false }); B.beam([s * X, h, a], [s * X, h, b], 0.06, BRASS); B.beam([s * X, FL + 0.12, a], [s * X, FL + 0.12, b], 0.045, BRASS);
    for (let i = 1; i < 5; i++) { const z = a + ((b - a) * i) / 5; B.beam([s * X, FL + 0.12, z], [s * X, h, z], 0.028, '#2a2e32'); }
    for (const [p, q] of [[[s * X, 2.75, b], [s * (X - 0.4), 3.12, b]], [[s * X, 2.75, b], [s * X, 3.12, b - 0.4]]]) B.beam(p, q, 0.04, BRASS);
    // פנס פליז חם תלוי, ופנס זנב אדום
    B.box(s * 0.85, 3.05, b - 0.12, 0.03, 0.14, 0.03, BRASS); B.tubeY(s * 0.85, b - 0.12, 2.9, 2.99, 0.11, 8, BRASS, { r1: 0.03 }); K.uv(CELL.warm, () => B.tubeY(s * 0.85, b - 0.12, 2.7, 2.9, 0.07, 8, '#ffe9b0', { r1: 0.085 })); B.tubeY(s * 0.85, b - 0.12, 2.66, 2.7, 0.09, 8, BRASS);
    lamp(K, s * 1.1, FL + 0.3, b + 0.03, 0.11, 0.13, 1, CELL.tail);
  }
  B.beam([-X, h, b], [X, h, b], 0.07, BRASS); B.beam([-X, FL + 0.12, b], [X, FL + 0.12, b], 0.045, BRASS); for (let i = 1; i < 13; i++) { const x = -X + (2 * X * i) / 13; if (Math.abs(x) > 0.4) B.beam([x, FL + 0.12, b], [x, h, b], 0.028, '#2a2e32'); }
  { const y = FL + 0.56, r = 0.4, u = UV.drum; B.tubeZ(0, y, b - 0.03, b + 0.06, r + 0.015, 20, BRASS); K.discZ(0, y, b - 0.03, r + 0.015, 16, -1, IRON); K.uv((x, q) => [(u[0] + u[2]) / 2 + (x / r) * (u[2] - u[0]) * 0.485, (u[1] + u[3]) / 2 + ((q - y) / r) * (u[3] - u[1]) * 0.485], () => K.discZ(0, y, b + 0.062, r, 20, 1, '#ffffff')); }
  lamp(K, 0, h + 0.17, b - 0.04, 0.13, 0.17, 1, CELL.tail);
}

// ---------- הגרסאות למרחק: צבעי קודקודים בלבד, אותה צללית ----------
const pack = (...l) => l.filter(([b]) => b.n()).map(([b, glow]) => (glow ? { g: b.build(), glow } : { g: b.build() }));
function farLoco() {
  const B = builder(), H = builder();
  B.box(0, 1.1, 0.1, 1.5, 0.9, 10.4, RED_D, { ao: 0.5 }); B.box(0, 1.05, -5.25, 2.6, 0.4, 0.14, RED); B.box(0, 0.5, -5.35, 2.0, 0.6, 0.3, RED); B.box(0, 1.7, -0.45, 2.84, 0.12, 7.5, RED, { bottom: true });
  B.tubeZ(0, BY, -4.7, -3.05, SR, 10, BLK, { cap0: '#3a4046' }); B.tubeZ(0, BY, -3.05, 3.3, BR, 10, GREEN); for (const z of [-1.75, 0.85]) B.tubeZ(0, BY, z, z + 0.09, BR + 0.02, 6, BRASS, { a0: -0.3 * PI2, a1: 0.3 * PI2 });
  B.tubeY(0, CHZ, 3.38, 4.2, 0.26, 6, BLK, { cap: false }); B.tubeY(0, CHZ, 4.18, 4.38, 0.35, 6, BRASS, { cap: '#08090a' }); B.box(0, 3.65, -2.2, 0.56, 0.6, 0.56, GREEN, { tx: 0.1, tz: 0.1 }); B.box(0, 3.72, 0.1, 0.7, 0.72, 0.7, BRASS, { tx: 0.14, tz: 0.14 });
  for (const s of [1, -1]) { const w = (z, r) => { for (let k = 0; k < 6; k += 2) { const p = (i) => [s * 0.86, r + Math.cos((i / 6) * PI2) * r, z + Math.sin((i / 6) * PI2) * r]; B.quad([s * 0.86, r, z], p(k), p(k + 1), p(k + 2), [s, 0, 0], RED); } }; for (const z of DZ) w(z, DR); w(-4.2, 0.45); w(-2.72, 0.45); B.box(s * 1.09, CY, -3.5, 0.6, 0.64, 1.0, GREEN_D); B.box(s * 0.95, 0.63, 0.4, 0.05, 0.12, 3.6, STEEL); }
  B.box(0, 2.0, 4.28, 2.8, 1.3, 1.95, GREEN); B.box(0, 3.02, 4.28, 2.74, 0.8, 1.9, '#23302a'); B.box(0, 3.78, 4.28, 3.0, 0.5, 2.5, BLK, { tx: 0.8 }); B.box(0, 3.72, -4.5, 0.46, 0.46, 0.34, BRASS); B.box(0, 2.0, 4.28, 2.82, 0.08, 1.96, GOLD);
  H.quad([-0.2, 3.52, -4.69], [0.2, 3.52, -4.69], [0.2, 3.92, -4.69], [-0.2, 3.92, -4.69], [0, 0, -1], '#fff3cf'); for (const s of [1, -1]) H.quad([s * 0.98 - 0.1, 1.37, -5.33], [s * 0.98 + 0.1, 1.37, -5.33], [s * 0.98 + 0.1, 1.57, -5.33], [s * 0.98 - 0.1, 1.57, -5.33], [0, 0, -1], '#fff3cf');
  return pack([B, 0], [H, 1]);
}
function farTender() {
  const B = builder(), T = builder(); B.box(0, 0.7, 0, 2.0, 0.7, 5.7, RED_D, { ao: 0.5 }); B.box(0, 1.93, -0.06, 2.74, 1.62, 5.78, GREEN); B.box(0, 1.8, -0.06, 2.76, 0.5, 3.6, '#8a7c3c'); B.box(0, 2.95, -0.7, 2.2, 0.45, 4.2, '#1b1c1e', { tx: 0.6, tz: 0.6 }); B.box(0, 1.02, 2.92, 2.6, 0.4, 0.12, RED);
  for (const s of [1, -1]) { for (const z of [-1.95, 0, 1.95]) B.box(s * 1.02, 0.45, z, 0.1, 0.8, 0.8, RED); B.beam([s * 1.42, 2.74, -2.95], [s * 1.42, 2.74, 2.82], 0.08, BRASS); T.quad([s - 0.1, 2.1, 2.99], [s + 0.1, 2.1, 2.99], [s + 0.1, 2.3, 2.99], [s - 0.1, 2.3, 2.99], [0, 0, 1], '#ff3a26'); }
  return pack([B, 0], [T, 2]);
}
function farCoach(end) {
  const B = builder(), W = builder(), T = builder(), z0 = -ZE, z1 = end ? ZB : ZE, zr = end ? 6.8 : ZE, m = (z0 + z1) / 2, l = z1 - z0, mr = (z0 + zr) / 2, lr = zr - z0;
  B.box(0, 0.83, mr, 2.7, 0.24, lr, IRON); B.box(0, 1.42, m, 2 * HW, 0.94, l, MAROON); B.box(0, 2.37, m, 2 * HW - 0.02, 1.0, l, CREAM); B.box(0, 3.02, mr, 2 * HW, 0.34, end ? l : lr, MAROON);
  for (const s of [1, -1]) { B.quad([s * 1.48, 3.17, z0], [s * 1.48, 3.17, zr], [s * 0.74, 3.55, zr], [s * 0.74, 3.55, z0], [s, 1, 0], ROOF); B.quad([s * 1.425, 1.86, z0], [s * 1.425, 1.86, z1], [s * 1.425, 1.92, z1], [s * 1.425, 1.92, z0], [s, 0, 0], GOLD); for (const z of [-4.7, 4.7]) B.box(s * 0.95, 0.45, z, 0.2, 0.7, 2.7, '#3a2022'); B.quad([s * 1.43, 0.97, -0.55], [s * 1.43, 0.97, 0.55], [s * 1.43, 2.9, 0.55], [s * 1.43, 2.9, -0.55], [s, 0, 0], '#5c1318'); }
  B.box(0, 3.7, m, 1.6, 0.36, l, CREAM); B.box(0, 3.96, m, 1.68, 0.22, l, ROOF, { tx: 0.5 }); if (end) B.box(0, 3.5, 6.2, 1.5, 0.1, 1.2, ROOF);
  for (const [z, n] of [[z0, -1], [zr, 1]]) for (const s of [1, -1]) B.quad([0, 3.17, z], [s * 1.48, 3.17, z], [s * 0.74, 3.55, z], [0, 3.55, z], [0, 0, n], MAROON);
  for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const c = [0.52, 1.44, 2.48, 3.4, 4.44, 5.36]; for (const h of [-1, 1]) if (i < 6 && !(end && h > 0 && i > 4)) { const z = h * (B0 + c[i]); W.quad([s * 1.432, WY0, z - WH], [s * 1.432, WY0, z + WH], [s * 1.432, WY1, z + WH], [s * 1.432, WY1, z - WH], [s, 0, 0], '#4a3524'); } }
  if (end) { for (const s of [1, -1]) { B.beam([s * 1.3, FL, 6.72], [s * 1.3, 3.1, 6.72], 0.09, BRASS); B.beam([s * 1.3, 1.95, ZB], [s * 1.3, 1.95, 6.72], 0.08, BRASS); } B.box(0, 1.9, 6.72, 2.6, 0.1, 0.07, BRASS); B.box(0, 1.5, 6.74, 0.72, 0.72, 0.07, '#1d4f8a'); T.quad([-0.13, 2.0, 6.86], [0.13, 2.0, 6.86], [0.13, 2.26, 6.86], [-0.13, 2.26, 6.86], [0, 0, 1], '#ff3a26'); }
  else for (const n of [-1, 1]) B.box(0, 1.95, n * 6.95, 1.2, 2.2, 0.6, '#3b3330');
  return pack([B, 0], [W, 3], [T, 2]);
}
/** לתצוגת הדגמים (tests/traffic/train_view): שם → פונקציה שבונה { geo, far, L, gap, … } */
export const models = () => ({ steam_loco: buildSteamLoco, steam_tender: buildSteamTender, steam_coach: () => buildSteamCoach(false), steam_coach_end: () => buildSteamCoach(true) });
