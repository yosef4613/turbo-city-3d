// הרכבת הבינעירונית המהירה — "קו שדה התעופה" (r7-trains): חרטום ארוך ונמוך של רכבת מהירה, גוף לבן, רצועת חלונות כחולה ופס אדום.
// המידות והצבעים בלבד; הגאומטריה והפנים — train_car.js. הציור — באטלס המשותף (REGION.ic).
import { FONT, REGION, inset, CELL } from './train_kit.js';
import { buildCar, curve, st, hx, mixTo, paintNose } from './train_car.js';

const [RX, RY] = REGION.ic;
const NAVY = '#13294B', RED = '#D3202E', PEARL = '#F3F5F6', SILVER = '#C6CDD3', NOSE = 6.4, HW = 1.45;
const UV = { side: inset(RX + 384, RY, 128, 256), leaf: inset(RX + 512, RY, 96, 256), roof: inset(RX + 608, RY, 128, 256), grill: inset(352, 416, 128, 128), gear: inset(352, 544, 128, 128), nose: inset(RX, RY + 256, 512, 256), ...CELL };

export function paint(g) {
  const rect = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  { // הדופן (y 0.95 → 1.80): לבן, פס אדום דק, פס כחול בתחתית, תפר לוחות וידית שירות
    const x = RX + 384, y = RY, w = 128, h = 256, gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#e9edef'); gr.addColorStop(1, '#cdd4d8'); g.fillStyle = gr; g.fillRect(x, y, w, h);
    rect(RED, x, y + 34, w, 20); rect('#f7b9bd', x, y + 34, w, 3); rect(NAVY, x, y + 176, w, 80); rect('#2f5da0', x, y + 170, w, 6);
    rect('rgba(30,40,52,.35)', x, y, 2, h); rect('rgba(255,255,255,.7)', x + 2, y, 2, h); rect('#aeb7bd', x + 88, y + 92, 26, 40); rect('#dfe4e7', x + 90, y + 94, 22, 36);
    const d = g.createLinearGradient(0, y + 190, 0, y + h); d.addColorStop(0, 'rgba(96,78,58,0)'); d.addColorStop(1, 'rgba(96,78,58,.45)'); g.fillStyle = d; g.fillRect(x, y + 190, w, 66);
  }
  { // כנף דלת אדומה עם חלון גבוה
    const x = RX + 512, y = RY, w = 96, h = 256; rect(RED, x, y, w, h); rect('#ef5661', x + 6, y + 6, 3, h - 12); rect('#8f121d', x, y + h - 20, w, 20); rect('#16191d', x, y, 5, h); rect('#16191d', x + w - 5, y, 5, h); rect('#16191d', x, y, w, 4);
    const gr = g.createLinearGradient(0, y + 22, 0, y + 160); gr.addColorStop(0, '#a9c8da'); gr.addColorStop(0.5, '#4f6776'); gr.addColorStop(1, '#1b252d'); g.fillStyle = '#10151a'; g.beginPath(); g.roundRect(x + 16, y + 18, w - 32, 142, 14); g.fill(); g.fillStyle = gr; g.beginPath(); g.roundRect(x + 20, y + 22, w - 40, 134, 11); g.fill();
    g.fillStyle = 'rgba(235,245,252,.35)'; g.beginPath(); g.moveTo(x + 56, y + 22); g.lineTo(x + 70, y + 22); g.lineTo(x + 38, y + 156); g.lineTo(x + 24, y + 156); g.fill(); rect('#f4f6f7', x + 12, y + 176, w - 24, 5);
  }
  { const x = RX + 608, y = RY; rect('#d3d9dd', x, y, 128, 256); for (let i = 0; i < 8; i++) { rect('#9aa4ab', x, y + i * 32, 128, 3); rect('#edf1f3', x, y + i * 32 + 3, 128, 3); } }
  { // האותיות שעל הדופן: "בינעירונית · קו שדה התעופה"
    const x = RX + 736, y = RY; rect(PEARL, x, y, 288, 64); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = NAVY; g.font = `900 40px ${FONT}`; g.fillText('בינעירונית', x + 144, y + 23, 270); g.fillStyle = RED; g.font = `800 21px ${FONT}`; g.fillText('קו שדה התעופה', x + 144, y + 50, 270);
  }
  paintNose(g, IC, RX, RY + 256, 512, 256);
}

const NC = { body: hx(PEARL), navy: hx(NAVY), red: hx(RED), dark: hx('#20262d'), blk: hx('#0d1319'), sky: hx('#8fb8d2'), grey: hx('#9aa5ad') };
function noseColor(x, y, f, c, plain) {
  const E = 0.02, s = f / NOSE; c[0] = NC.body[0]; c[1] = NC.body[1]; c[2] = NC.body[2];
  // הפס האדום: ממשיך מהדופן, צונח בקשת אל קצה האף; הכחול התחתון עולה אליו
  const lo = 1.62 - 0.78 * st(0.1, 0.95, s), hi = lo + 0.07 + 0.05 * s, nv = 1.2 - 0.42 * st(0.05, 0.8, s);
  mixTo(c, NC.navy, 1 - st(nv - E, nv + E, y)); mixTo(c, NC.red, st(lo - E, lo + E, y) * (1 - st(hi - E, hi + E, y)));
  mixTo(c, NC.dark, 1 - st(0.62, 0.66, y));
  // רצועת החלונות הכחולה נגמרת בחלון הצד של הנהג, והשמשה — "משקפת" שחורה על הגב של האף
  const band = st(1.8 - E, 1.8 + E, y) * (1 - st(3.12 - E, 3.12 + E, y)) * (1 - st(1.35, 1.4, f - (3.12 - y) * 0.45)); mixTo(c, NC.navy, band);
  const side = st(0.32, 0.36, f) * (1 - st(1.22, 1.27, f - (3.0 - y) * 0.45)) * st(1.98, 2.02, y) * (1 - st(2.94, 2.98, y)); mixTo(c, NC.blk, side); mixTo(c, NC.sky, side * (0.12 + 0.5 * st(2.1, 3, y)));
  const ax = Math.abs(x), w = 1.02 - 0.34 * st(1.4, 4.0, f), scr = st(1.42, 1.48, f + ax * 0.25) * (1 - st(3.72, 3.8, f + ax * 0.5)) * (1 - st(w - 0.03, w, ax)) * st(1.75, 1.8, y); mixTo(c, NC.blk, scr);
  const gl = st(1.62, 1.68, f + ax * 0.25) * (1 - st(3.5, 3.58, f + ax * 0.5)) * (1 - st(w - 0.12, w - 0.09, ax)) * scr, streak = st(0.05, 0, Math.abs((((x * 0.9 + f * 0.55) % 0.9) + 0.9) % 0.9 - 0.45) - 0.09); mixTo(c, NC.sky, gl * Math.min(0.8, 0.14 + 0.55 * st(3.4, 1.7, f) + 0.12 * streak));
  if (plain) return; // הגרסה למרחק — בלי הפרטים הקטנים
  { const d = Math.abs(x - 0.05 - (f - 2.4) * 0.28); mixTo(c, NC.blk, gl * (1 - st(0.012, 0.03, d)) * st(2.2, 2.3, f)); } // מגב
  // בתי הפנסים: "עיניים" אלכסוניות; תפרי לוחות; מכסה המצמד
  const ly = 1.3 - (f - 4.3) * 0.16, L = st(4.2, 4.26, f) * (1 - st(5.52, 5.58, f)) * st(ly - 0.12, ly - 0.09, y) * (1 - st(ly + 0.09, ly + 0.12, y)); mixTo(c, NC.blk, L);
  mixTo(c, NC.grey, 0.7 * (1 - st(0.01, 0.024, Math.abs(f - 5.3 + ax * 0.2))) * (1 - L) * st(0.7, 0.8, y)); mixTo(c, NC.grey, 0.45 * (1 - st(0.01, 0.022, Math.abs(f - 0.12))));
}
export const IC = {
  id: 'ic', HW, NOSE, UV, pitch: 1.86, post: 0.07, gap: 0.8, Y_WIN0: 1.8, Y_WIN1: 3.12, DOOR_W: 1.16, DOOR_Y0: 0.95, DOOR_Y1: 2.86,
  PROF: [[1.2, 0.36, 0.4], [1.38, 0.6, 0.62], [1.45, 0.95, 0.9], [1.45, 1.8, 1], [1.44, 3.12, 1], [1.38, 3.32, 1], [1.2, 3.54, 1], [0.88, 3.69, 1], [0.44, 3.76, 1], [0, 3.78, 1]],
  nTop: curve([[0, 3.78], [0.9, 3.74], [1.8, 3.42], [2.8, 2.84], [3.8, 2.2], [4.8, 1.66], [5.6, 1.26], [6.4, 0.86]]), nWid: curve([[0, 1.45], [1.5, 1.44], [3, 1.36], [4.4, 1.14], [5.4, 0.84], [6.1, 0.52], [6.4, 0.32]]), nPow: 0.56, plough: 1.5,
  noseColor, noseF: [0, 0.7, 1.4, 2.0, 2.6, 3.2, 3.8, 4.4, 5.0, 5.5, 6.0, NOSE], lamps: [[4.34, 5.42, 1.16, 1.22, 4]], dest: [1.5, 1.12, 0.66],
  C: { skirt: '#23395f', skirtD: '#1a2638', top: PEARL, line: RED, band: '#101d33', unit: '#d6dce0', door: RED, noseCap: '#1a2638', inWall: '#e6e4dd', inTop: '#f4f3ee', floor: '#3f4a5c', runner: '#7a2630', seat: '#2a4675', seat2: '#2a4675', grab: '#b9c1c7', trim: '#e9ecee', cab: '#5f6b78' },
  farF: [0, 1.0, 1.7, 2.6, 3.7, 4.9, 5.8, NOSE], farR: [0, 0.12, 0.26, 0.36, 0.5, 0.68, 0.84, 1],
  farRows: [[1.2, 0.36, 1.38, 0.6, '#1a2638', 0.6], [1.38, 0.6, 1.45, 0.95, '#23395f', 0.8], [1.45, 0.95, 1.45, 1.2, NAVY, 0.95], [1.45, 1.2, 1.45, 1.6, PEARL, 1], [1.45, 1.6, 1.45, 1.68, RED, 1], [1.45, 1.68, 1.45, 1.8, PEARL, 1], [1.44, 3.12, 1.38, 3.32, PEARL, 1], [1.38, 3.32, 1.0, 3.64, '#D5DBDF', 1], [1.0, 3.64, 0, 3.78, '#C3CACE', 1]],
  units: (L, head, tail, z0, z1) => [[(z0 + z1) / 2 - 2.6, 2.6], [(z0 + z1) / 2 + 2.6, 2.6]], panto: (head, tail) => !head && !tail, pantoZ: -7.6,
};
const L = 20.4, DOORS = (head, tail) => (head ? [0.9, 8.6] : tail ? [-8.6, -0.9] : [-8.6, 8.6]);
export const buildICCar = (head, tail, seed = 0) => {
  const Q = buildCar(IC, L, head, tail, DOORS(head, tail), seed); return Q;
};
export const models = () => ({ ic_head: buildICCar(true, false, 1), ic_mid: buildICCar(false, false, 2), ic_tail: buildICCar(false, true, 3) });
