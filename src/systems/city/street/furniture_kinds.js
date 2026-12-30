// (r4-gfx-streets) הדגמים של ריהוט הרחוב — גאומטריה מקומית בלבד (בלי הצבה; ההצבה ב-furniture.js). כל דגם נרשם פעם אחת
// ב"שליפה" (pull.js) ומצויר באותה קריאת ציור של הפנסים והרמזורים. בלי חומר חדש, בלי טקסטורה חדשה ובלי שקיפות.
//
// הצירים של כל דגם: ‎−z = הפנים (לרחוב / אל מי שעומד מולו), ‎+z = הגב, x לאורך, y=0 — פני הקרקע.
// הצללה אפויה: בסוף כל דגם shade() מכהה את התחתית ואת הפאות שפונות למטה ולצדדים — כך הדגם "יושב" על המדרכה גם ב-low,
// בלי צל אמיתי. פרטים עדינים (טקסט מדומה, פירות, עלים, ספרים) — תאים קטנים באטלס של התפאורה (propAtlas ב-props.js):
// מרובע אחד עם תא = הרבה פרט ובלי משולשים.
import { col, hash1 } from '../geo.js';
import { K } from '../materials.js';

// ---------- האטלס: 4×4 תאים של 128 פיקסלים (512×512) ----------
export const ATLAS = 512, ATLAS_H = 1024; // החצי התחתון: לוחיות וכיתובים של כלי הרכב החונים (parked_kinds.js, props.js)
const CS = 128;
const cellUV = (cx, cy, w = 1, h = 1) => { const p = 2; return [(cx * CS + p) / ATLAS, 1 - ((cy + h) * CS - p) / ATLAS_H, ((cx + w) * CS - p) / ATLAS, 1 - (cy * CS + p) / ATLAS_H]; }; // [u0, v0 (למטה), u1, v1]
export const CELL = {
  white: cellUV(0, 0), stop: cellUV(1, 0), bus: cellUV(2, 0), times: cellUV(3, 0),
  notice: cellUV(0, 1, 2, 1), map: cellUV(2, 1), menu: cellUV(3, 1),
  fruit: cellUV(0, 2), flower: cellUV(1, 2), leaf: cellUV(2, 2), books: cellUV(3, 2),
  news: cellUV(0, 3), arrows: cellUV(1, 3), wood: cellUV(2, 3), round: cellUV(3, 3, 0.5, 0.5), sale: cellUV(3.5, 3, 0.5, 1),
};
const flip = (c) => [c[2], c[1], c[0], c[3]]; // אותו תא, כשהקודקוד הראשון של המרובע הוא הימני
export const WHITE_UV = [(CELL.white[0] + CELL.white[2]) / 2, (CELL.white[1] + CELL.white[3]) / 2];

const rnd = (n) => hash1(n * 7919 + 17);
// ציור כל התאים (drawStop — פני תמרור עצור, מ-props.js, ב-128×128)
export function drawAtlas(g, drawStop) {
  const at = (cx, cy, fn, w = CS) => { g.save(); g.translate(cx * CS, cy * CS); g.beginPath(); g.rect(0, 0, w, CS); g.clip(); fn(g); g.restore(); };
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, ATLAS, ATLAS_H);
  at(1, 0, drawStop);
  // תחנת אוטובוס: צהוב, אוטובוס מלפנים, והמילה "תחנה"
  at(2, 0, () => {
    g.fillStyle = '#F5C400'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#1B1D1F'; g.lineWidth = 4; g.strokeRect(5, 5, 118, 118);
    g.fillStyle = '#1B1D1F'; g.fillRect(34, 14, 60, 56); g.fillRect(28, 28, 5, 18); g.fillRect(95, 28, 5, 18); g.fillRect(40, 70, 11, 8); g.fillRect(77, 70, 11, 8);
    g.fillStyle = '#F5C400'; g.fillRect(40, 26, 48, 22); g.fillRect(46, 18, 36, 4); g.fillRect(40, 56, 9, 6); g.fillRect(79, 56, 9, 6);
    g.fillStyle = '#1B1D1F'; g.font = '800 34px "Rubik","Arial","Liberation Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.fillText('תחנה', 64, 101);
  });
  // לוח זמנים: כותרות צבעוניות ושורות
  at(3, 0, () => {
    g.fillStyle = '#F4F5F2'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#0E6E78'; g.fillRect(0, 0, 128, 20);
    g.fillStyle = '#F5C400'; g.fillRect(100, 4, 22, 12);
    for (let r = 0; r < 9; r++) {
      g.fillStyle = r % 2 ? '#E3E7E6' : '#F4F5F2'; g.fillRect(4, 26 + r * 11, 120, 11);
      g.fillStyle = ['#C8312B', '#2D7DD2', '#3B8C4A'][r % 3]; g.fillRect(106, 28 + r * 11, 14, 7);
      g.fillStyle = '#4A5054'; let x = 100; for (let k = 0; x > 12; k++) { const w = 8 + rnd(r * 13 + k) * 10; x -= w + 5; g.fillRect(Math.max(6, x), 30 + r * 11, w, 3); }
    }
  });
  // לוח מודעות (שני תאים): מודעות בהירות חופפות עם שורות "טקסט" — בלי טקסט קריא
  at(0, 1, () => {
    g.fillStyle = '#A98A62'; g.fillRect(0, 0, 256, 128);
    const paper = ['#F6F1E2', '#FFFFFF', '#F3E7C4', '#E9F0E4', '#F7DDD2', '#F6F1E2', '#FFFFFF', '#E4EAF3'];
    const P = [[4, 4, 46, 62], [52, 2, 58, 44], [114, 6, 44, 60], [162, 3, 40, 52], [204, 6, 48, 66], [8, 68, 40, 56], [50, 48, 60, 76], [116, 68, 50, 56], [168, 57, 34, 68], [206, 74, 44, 50]];
    P.forEach(([x, y, w, h], i) => {
      g.save(); g.translate(x + w / 2, y + h / 2); g.rotate((rnd(i + 3) - 0.5) * 0.07); g.translate(-w / 2, -h / 2);
      g.fillStyle = 'rgba(40,25,10,0.35)'; g.fillRect(1.5, 2, w, h);
      g.fillStyle = paper[i % paper.length]; g.fillRect(0, 0, w, h);
      if (i % 2 === 0) { g.strokeStyle = '#26282A'; g.lineWidth = 2; g.strokeRect(3, 3, w - 6, h - 6); }
      g.fillStyle = i % 3 === 1 ? '#A3231E' : '#1D1F21';
      g.fillRect(w * 0.16, 8, w * 0.68, 7); g.fillRect(w * 0.26, 18, w * 0.48, 4);
      g.fillStyle = '#3A3D40';
      for (let k = 0, yy = 27; yy < h - 8; k++, yy += 5) { const m = 6 + rnd(i * 31 + k) * w * 0.18; g.fillRect(m, yy, w - 2 * m, 2); }
      g.restore();
    });
  }, 256);
  // מפת קווים
  at(2, 1, () => {
    g.fillStyle = '#E9EFEA'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#B9DCE8'; g.beginPath(); g.moveTo(0, 20); g.lineTo(22, 30); g.lineTo(14, 74); g.lineTo(26, 128); g.lineTo(0, 128); g.fill();
    g.fillStyle = '#CFE3BE'; g.fillRect(76, 74, 30, 22); g.fillRect(40, 34, 18, 16);
    g.strokeStyle = '#FFFFFF'; g.lineWidth = 3; for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(18, i * 16 + 4); g.lineTo(128, i * 16 - 4); g.moveTo(14 + i * 15, 0); g.lineTo(18 + i * 15, 128); g.stroke(); }
    const line = (c, pts) => { g.strokeStyle = c; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); g.fillStyle = '#fff'; for (const p of pts) { g.beginPath(); g.arc(p[0], p[1], 2.6, 0, 7); g.fill(); } };
    line('#C8312B', [[24, 112], [52, 96], [54, 56], [92, 40], [120, 30]]); line('#2D7DD2', [[36, 26], [68, 40], [72, 84], [112, 104]]); line('#3B8C4A', [[24, 70], [54, 72], [92, 66], [122, 78]]);
    g.fillStyle = '#0E6E78'; g.fillRect(0, 0, 128, 14);
  });
  // לוח גיר (שלט מדרכה): כהה, קווי "כתב" וציור כוס
  at(3, 1, () => {
    g.fillStyle = '#22302B'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#F3EFE2'; g.fillStyle = '#F3EFE2'; g.lineCap = 'round'; g.lineWidth = 6;
    const wave = (y, x0, x1, a) => { g.beginPath(); for (let x = x0; x <= x1; x += 3) g[x === x0 ? 'moveTo' : 'lineTo'](x, y + Math.sin(x * 0.55) * a); g.stroke(); };
    g.strokeStyle = '#F2C84B'; wave(18, 24, 104, 4.5); g.lineWidth = 3; g.strokeStyle = '#F3EFE2'; wave(36, 34, 94, 2.4);
    g.lineWidth = 4; g.beginPath(); g.moveTo(44, 54); g.lineTo(48, 84); g.lineTo(76, 84); g.lineTo(80, 54); g.closePath(); g.stroke(); g.beginPath(); g.arc(84, 66, 9, -1.4, 1.7); g.stroke();
    g.lineWidth = 3; g.strokeStyle = '#E88F6C'; wave(100, 26, 102, 2.2); g.strokeStyle = '#F3EFE2'; wave(113, 36, 92, 2.2);
  });
  // פירות: עיגולים צפופים עם הברקה — גוון אפור-לבן, הצבע מהקודקוד (תפוזים, עגבניות, תפוחים…)
  at(0, 2, () => {
    g.fillStyle = '#4A4038'; g.fillRect(0, 0, 128, 128);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
      const x = 10 + i * 22 + (j % 2) * 10 - 5, y = 10 + j * 22, k = 200 + rnd(i * 7 + j) * 50;
      const gr = g.createRadialGradient(x - 4, y - 5, 1, x, y, 13); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, `rgb(${k | 0},${k | 0},${k | 0})`); gr.addColorStop(1, '#6b6b6b');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill();
    }
  });
  // פרחים: עלים ירוקים ופריחה צבעונית
  at(1, 2, () => {
    g.fillStyle = '#2F5A28'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 150; i++) { g.fillStyle = ['#3F7A33', '#264C20', '#568F3E'][i % 3]; g.beginPath(); g.ellipse(rnd(i) * 128, rnd(i + 500) * 128, 7, 3, rnd(i + 900) * 6, 0, 7); g.fill(); }
    const fc = ['#FFFFFF', '#FFD23F', '#FF5D8F', '#E63946', '#B46BD6', '#FF9F43'];
    for (let i = 0; i < 74; i++) {
      const x = rnd(i + 40) * 128, y = rnd(i + 300) * 128, r = 5 + rnd(i + 77) * 4; g.fillStyle = fc[(rnd(i + 11) * fc.length) | 0];
      for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * r * 0.6, y + Math.sin(k * 1.257) * r * 0.6, r * 0.52, 0, 7); g.fill(); }
      g.fillStyle = '#F6C945'; g.beginPath(); g.arc(x, y, r * 0.3, 0, 7); g.fill();
    }
  });
  // עלווה: כתמי עלים בגוני אפור — הצבע הירוק מהקודקוד
  at(2, 2, () => {
    g.fillStyle = '#6E6E6E'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 420; i++) { const k = 90 + rnd(i + 21) * 165 | 0; g.fillStyle = `rgb(${k},${k},${k})`; g.beginPath(); g.ellipse(rnd(i + 1) * 128, rnd(i + 700) * 128, 6, 2.8, rnd(i + 1400) * 6.3, 0, 7); g.fill(); }
  });
  // ספרים על מדף: שלוש שורות גבים צבעוניים
  at(3, 2, () => {
    g.fillStyle = '#4A3220'; g.fillRect(0, 0, 128, 128);
    const bc = ['#A3231E', '#1F4E8C', '#2E6B3E', '#D9A441', '#6B3A78', '#E8E0CC', '#24303A', '#C86B2E', '#2C8C8C'];
    for (let r = 0; r < 3; r++) { let x = 3; for (let k = 0; x < 122; k++) { const w = 5 + rnd(r * 40 + k) * 7, h = 27 + rnd(r * 40 + k + 9) * 9, y = 40 + r * 43; g.fillStyle = bc[(rnd(r * 57 + k + 3) * bc.length) | 0]; g.fillRect(x, y - h, w, h); g.fillStyle = 'rgba(255,235,180,0.75)'; g.fillRect(x + 1, y - h + 5, w - 2, 2); g.fillRect(x + 1, y - 8, w - 2, 2); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + w - 1, y - h, 1, h); x += w + 0.6; } g.fillStyle = '#7A5636'; g.fillRect(0, 40 + r * 43, 128, 3); }
  });
  // עיתונים: ארבעה שערים עם כותרת, עמודות ותמונת נוף (בלי אנשים)
  at(0, 3, () => {
    g.fillStyle = '#5A5F62'; g.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 4; k++) {
      const x = 4 + (k % 2) * 62, y = 4 + (k >> 1) * 62; g.fillStyle = '#F2EFE6'; g.fillRect(x, y, 58, 58);
      g.fillStyle = ['#C8312B', '#1D1F21', '#1F4E8C', '#1D1F21'][k]; g.fillRect(x + 4, y + 4, 50, 9);
      g.fillStyle = '#8FB8CF'; g.fillRect(x + 4, y + 17, 28, 20); g.fillStyle = '#7E9A5A'; g.fillRect(x + 4, y + 29, 28, 8);
      g.fillStyle = '#5E6265'; for (let i = 0; i < 9; i++) { g.fillRect(x + 36, y + 17 + i * 4.4, 18, 1.8); if (i > 5) g.fillRect(x + 4, y + 17 + i * 4.4, 28, 1.8); }
    }
  });
  // חיצי מיחזור (לבן על שקוף-צבע: הרקע לבן-אפרפר כהה יותר, הצבע מהקודקוד)
  at(1, 3, () => {
    g.fillStyle = '#8A8A8A'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#ffffff'; g.fillStyle = '#ffffff'; g.lineWidth = 13;
    for (let k = 0; k < 3; k++) { g.save(); g.translate(64, 66); g.rotate(k * 2.0944); g.beginPath(); g.moveTo(-20, -31); g.lineTo(13, -31); g.stroke(); g.beginPath(); g.moveTo(11, -46); g.lineTo(32, -29); g.lineTo(9, -14); g.fill(); g.restore(); }
  });
  // סיבי עץ (לוחות) — גוון אפור, הצבע מהקודקוד
  at(2, 3, () => {
    for (let i = 0; i < 4; i++) { const k = 205 + rnd(i) * 45 | 0; g.fillStyle = `rgb(${k},${k},${k})`; g.fillRect(0, i * 32, 128, 32); g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, i * 32, 128, 3); for (let j = 0; j < 9; j++) { g.fillStyle = `rgba(0,0,0,${0.08 + rnd(i * 9 + j) * 0.14})`; g.fillRect(rnd(j + i * 20) * 80, i * 32 + 4 + rnd(j + 50 + i) * 26, 30 + rnd(j) * 60, 1.5); } }
  });
  // P של חניה (רבע תא), ולוח גיר כללי — סימן מחיר, כוכב וקווי "כתב" (חצי תא)
  at(3, 3, () => {
    g.fillStyle = '#1F5FBF'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ffffff'; g.font = '800 50px "Rubik","Arial","Liberation Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 32, 35);
    g.fillStyle = '#F1EBDD'; g.fillRect(64, 0, 64, 128); g.fillStyle = '#C8322A'; g.fillRect(64, 0, 64, 26); g.fillStyle = '#FFF4D6'; g.fillRect(74, 8, 44, 4); g.fillRect(82, 16, 28, 3);
    g.fillStyle = '#F2B632'; g.beginPath(); for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, r = i % 2 ? 19 : 25; g[i ? 'lineTo' : 'moveTo'](96 + Math.cos(a) * r, 58 + Math.sin(a) * r); } g.fill();
    g.fillStyle = '#7A1E18'; g.font = '800 30px "Rubik","Arial","Liberation Sans",sans-serif'; g.fillText('%', 96, 60);
    g.fillStyle = '#4A4E50'; for (let i = 0; i < 6; i++) { const m = 8 + rnd(i + 60) * 8; g.fillRect(64 + m, 92 + i * 5.5, 64 - 2 * m, 2.4); }
  });
}

// ---------- בונה הדגם: עוטף Geo ושומר uv לכל קודקוד (null = לבן) ----------
const PL = [K.PLAIN, 0, 3, 0];
class Fb {
  constructor(g) { this.g = g; this.uv = []; }
  _w() { while (this.uv.length < this.g.count) this.uv.push(null); }
  // מרובע (a שמאל-תחתון, b ימין-תחתון, c ימין-עליון, d שמאל-עליון — כמו שרואים מהצד של n); מסובב לבד אם הסדר הפוך
  q(a, b, c, d, n, k, cell = null, par = PL, fac = null) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    const s = (uy * wz - uz * wy) * n[0] + (uz * wx - ux * wz) * n[1] + (ux * wy - uy * wx) * n[2];
    const F = fac || [[0, 0], [0, 0], [0, 0], [0, 0]];
    const uv = cell ? [[cell[0], cell[1]], [cell[2], cell[1]], [cell[2], cell[3]], [cell[0], cell[3]]] : null;
    this._w();
    if (s >= 0) this.g.quad(a, b, c, d, n, k, F[0], F[1], F[2], F[3], par); else this.g.quad(a, d, c, b, n, k, F[0], F[3], F[2], F[1], par);
    if (uv) this.uv.push(...(s >= 0 ? [uv[0], uv[1], uv[2], uv[0], uv[2], uv[3]] : [uv[0], uv[3], uv[2], uv[0], uv[2], uv[1]]));
    this._w();
  }
  // תיבה: מרכז x,z; בסיס y; רוחב w (x), גובה h, עומק d (z). faces — f קדימה (−z), b אחורה, l (−x), r (+x), t למעלה, u למטה.
  // o.sz — הזזת הראש ב-z (הטיה), o.taper — כיווץ הראש, o.tex — {f: תא, ...}, o.par
  box(x, y, z, w, h, d, k, faces = 'fblrt', o = {}) {
    const hw = w / 2, hd = d / 2, t = o.taper || 0, s = o.sz || 0, sx = o.sx || 0, T = o.tex || {}, tc = o.top || k, par = o.par || PL;
    const X0 = x - hw, X1 = x + hw, Z0 = z - hd, Z1 = z + hd, y1 = y + h;
    const x0 = X0 + t + sx, x1 = X1 - t + sx, z0 = Z0 + t + s, z1 = Z1 - t + s;
    const nz = Math.hypot(h, s) || 1;
    for (const f of faces) {
      if (f === 'f') this.q([X1, y, Z0], [X0, y, Z0], [x0, y1, z0], [x1, y1, z0], [0, s / nz, -h / nz], k, T.f, par);
      else if (f === 'b') this.q([X0, y, Z1], [X1, y, Z1], [x1, y1, z1], [x0, y1, z1], [0, -s / nz, h / nz], o.back || k, T.b, par);
      else if (f === 'l') this.q([X0, y, Z0], [X0, y, Z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], k, T.l, par);
      else if (f === 'r') this.q([X1, y, Z1], [X1, y, Z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], k, T.r, par);
      else if (f === 't') this.q([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [0, 1, 0], tc, T.t, par);
      else if (f === 'u') this.q([X0, y, Z0], [X1, y, Z0], [X1, y, Z1], [X0, y, Z1], [0, -1, 0], k, null, par);
    }
  }
  // מוט דק בין שתי נקודות: מנסרה של n פאות (3 — הכי זול), בלי מכסים
  rod(a, b, r, k, n = 3) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1; d[0] /= L; d[1] /= L; d[2] /= L;
    const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const ul = Math.hypot(...u); u = u.map((v) => v / ul);
    const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    const P = (p, a2) => { const c = Math.cos(a2) * r, s = Math.sin(a2) * r; return [p[0] + u[0] * c + w[0] * s, p[1] + u[1] * c + w[1] * s, p[2] + u[2] * c + w[2] * s]; };
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + 0.5, a1 = ((i + 1) / n) * Math.PI * 2 + 0.5, m = (a0 + a1) / 2, c = Math.cos(m), s = Math.sin(m);
      this.q(P(a, a0), P(a, a1), P(b, a1), P(b, a0), [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s], k);
    }
  }
  // גוף סיבוב עם נורמלים חלקים: prof = [[r, y, צבע?], ...] מלמטה למעלה; r=0 — קודקוד. cell — תא באטלס (עטוף סביב, מראָה)
  lathe(x, z, prof, seg, k, o = {}) {
    const g = this.g, par = o.par || PL, sx = o.sx || 1, sz = o.sz || 1, jit = o.jit || 0, ph = o.ph || 0, cell = o.cell, rep = o.rep || 2;
    const N = prof.length, nr = prof.map((p, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(N - 1, i + 1)]; const dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
    const y0 = prof[0][1], y1 = prof[N - 1][1];
    const V = (i, j) => {
      const p = prof[i], a = ph + (j / seg) * Math.PI * 2, wob = jit && p[0] > 0 ? 1 + (hash1((j % seg) * 31 + i * 101 + (o.seed || 0)) - 0.5) * jit : 1, r = p[0] * wob;
      const c = p[2] || k, sh = jit ? 0.86 + 0.28 * hash1((j % seg) * 57 + i * 13 + (o.seed || 0) + 5) : 1;
      this._w();
      g.v(x + Math.cos(a) * r * sx, p[1], z + Math.sin(a) * r * sz, Math.cos(a) * nr[i][0], nr[i][1], Math.sin(a) * nr[i][0], c[0] * sh, c[1] * sh, c[2] * sh, 0, 0, par[0], par[1], par[2], par[3]);
      if (cell) { let u = (j / seg) * rep; u = Math.abs(((u + 1) % 2) - 1); this.uv.push([cell[0] + (cell[2] - cell[0]) * u, cell[1] + (cell[3] - cell[1]) * ((p[1] - y0) / (y1 - y0 || 1))]); }
      this._w();
    };
    for (let i = 0; i + 1 < N; i++) for (let j = 0; j < seg; j++) {
      if (prof[i][0] > 0) { V(i, j); V(i + 1, j + 1); V(i, j + 1); }
      if (prof[i + 1][0] > 0) { V(i, j); V(i + 1, j); V(i + 1, j + 1); }
    }
  }
  // גליל פשוט (פאות שטוחות), מכסה כמניפה בלי קודקוד מרכזי (seg−2 משולשים)
  cyl(x, y, z, r0, r1, h, seg, k, cap = true, capK = k) {
    const p = (r, yy, i) => { const a = ((i + 0.5) / seg) * Math.PI * 2; return [x + Math.cos(a) * r, yy, z + Math.sin(a) * r]; };
    for (let i = 0; i < seg; i++) { const m = ((i + 1) / seg) * Math.PI * 2; this.q(p(r0, y, i), p(r0, y, i + 1), p(r1, y + h, i + 1), p(r1, y + h, i), [Math.cos(m), 0, Math.sin(m)], k); }
    if (cap) { this._w(); for (let i = 1; i + 1 < seg; i++) this.g.tri(p(r1, y + h, 0), p(r1, y + h, i + 1), p(r1, y + h, i), [0, 1, 0], capK, [0, 0], [0, 0], [0, 0], PL); this._w(); }
  }
  // דיסקה/טבעת אנכית במישור x-y (גלגל): שני הצדדים
  ring(x, y, z, r1, r0, seg, k) {
    const p = (r, i) => { const a = (i / seg) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; };
    for (let i = 0; i < seg; i++) for (const s of [-1, 1]) this.q(p(r0, i), p(r1, i), p(r1, i + 1), p(r0, i + 1), [0, 0, s], k);
  }
  // הצללה אפויה: תחתית כהה → למעלה בהיר (עד גובה H), פאות תחתונות כהות, צדדים (±x) מעט כהים, גב עוד קצת
  shade(H, lo = 0.5) {
    const g = this.g;
    for (let i = 0; i < g.count; i++) {
      if (g.q[i * 4] === K.LAMP || g.q[i * 4] === K.GLASS) continue;
      const y = g.p[i * 3 + 1], ny = g.n[i * 3 + 1], nx = Math.abs(g.n[i * 3]);
      let t = Math.max(0, Math.min(1, y / H)); t = t * (2 - t);
      let f = lo + (1 - lo) * t;
      if (ny < -0.4) f *= 0.5; else f *= 1 - 0.14 * nx * nx;
      if (ny > 0.6) f = f * 1.06 + 0.02;
      for (let k = 0; k < 3; k++) g.c[i * 3 + k] = Math.min(1, g.c[i * 3 + k] * f);
    }
  }
}

// ---------- צבעים ----------
const C = {
  wood: col('#9A6536'), wood2: col('#87562C'), woodL: col('#B98552'), iron: col('#24282A'), steel: col('#9AA2A7'), steelD: col('#5C6468'), concrete: col('#B9B3A6'), concreteD: col('#8F8A80'),
  white: col('#F3F2EC'), paper: [1, 1, 1], teal: col('#0E7C86'), yellow: col('#F5C400'), orange: col('#F07A1C'), blue: col('#1F6FC4'), green: col('#3E7D3A'), leaf: col('#5FA046'), leafD: col('#3F7A38'),
  cab: col('#8E9B8A'), cabD: col('#76836F'), red: col('#C9261F'), redD: col('#8E1A16'), soil: col('#4A382A'), dark: col('#15181A'), graph: col('#3A4246'), binG: col('#2F6B57'), cloth: col('#2E6B4A'),
};
const mul = (c, f) => [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];

// ---------- חלקים חוזרים ----------
function slats(b, x, w, k = C.wood) {
  // מושב: ארבעה לוחות; משענת: שלושה לוחות מוטים
  for (let i = 0; i < 4; i++) b.box(x, 0.405, -0.19 + i * 0.118, w, 0.045, 0.098, i % 2 ? k : mul(k, 0.9), i === 0 ? 'ftlr' : i === 3 ? 'tb' : 't');
  for (let i = 0; i < 3; i++) b.box(x, 0.54 + i * 0.13, 0.25 + i * 0.028, w, 0.1, 0.035, i % 2 ? k : mul(k, 0.92), 'fbt', { sz: 0.02 });
}
function chair(b, x, z, rot, k, kf) {
  // כיסא מתכת לקפה; rot — לאן הגב: 'l' (−x) או 'r' (+x) או 'b' (+z)
  const s = 0.4;
  b.box(x, 0.43, z, s, 0.035, s, k, 'tflrb');
  const bx = rot === 'l' ? x - s / 2 : rot === 'r' ? x + s / 2 : x, bz = rot === 'b' ? z + s / 2 : z;
  if (rot === 'b') { for (const e of [-0.17, 0.17]) b.rod([bx + e, 0, bz], [bx + e, 0.86, bz + 0.05], 0.016, kf); b.box(bx, 0.62, bz + 0.03, s, 0.22, 0.025, k, 'fbt'); for (const e of [-0.17, 0.17]) b.rod([bx + e, 0, z - s / 2], [bx + e, 0.44, z - s / 2], 0.016, kf); }
  else {
    const o = rot === 'l' ? -0.05 : 0.05, fx = rot === 'l' ? x + s / 2 : x - s / 2;
    for (const e of [-0.17, 0.17]) { b.rod([bx, 0, z + e], [bx + o, 0.86, z + e], 0.016, kf); b.rod([fx, 0, z + e], [fx, 0.44, z + e], 0.016, kf); }
    b.box(bx + o * 0.7, 0.62, z, 0.025, 0.22, s, k, 'lrt');
  }
}
function table(b, x, z, k, kt) {
  b.cyl(x, 0.715, z, 0.36, 0.36, 0.035, 8, kt, true, mul(kt, 1.05));
  b.rod([x, 0.03, z], [x, 0.72, z], 0.032, k);
  b.cyl(x, 0, z, 0.21, 0.17, 0.035, 6, k);
  b.box(x + 0.12, 0.75, z - 0.08, 0.07, 0.08, 0.07, C.white, 'tflr'); b.box(x - 0.13, 0.75, z + 0.07, 0.07, 0.08, 0.07, C.white, 'tblr');
}
function crate(b, x, y, z, w, d, h, k, fruit, tilt) {
  // ארגז פתוח עם פירות: חזית וצדדים מלוחות, והפירות — תא אחד מהאטלס, מורם באמצע
  b.box(x, y, z, w, h, d, k, 'flr', { tex: { f: CELL.wood, l: CELL.wood, r: CELL.wood } });
  const y1 = y + h - 0.015, x0 = x - w / 2 + 0.015, x1 = x + w / 2 - 0.015, z0 = z - d / 2 + 0.015, z1 = z + d / 2, up = tilt, m = y1 + up / 2 + 0.045, zm = (z0 + z1) / 2, n = 1 / Math.hypot(1, up / d);
  b.q([x1, y1, z0], [x0, y1, z0], [x0, m, zm], [x1, m, zm], [0, n * 0.9, -0.44], fruit, [CELL.fruit[0], CELL.fruit[1], CELL.fruit[2], (CELL.fruit[1] + CELL.fruit[3]) / 2]);
  b.q([x1, m, zm], [x0, m, zm], [x0, y1 + up, z1], [x1, y1 + up, z1], [0, 1, 0], fruit, [CELL.fruit[0], (CELL.fruit[1] + CELL.fruit[3]) / 2, CELL.fruit[2], CELL.fruit[3]]);
}
function shrub(b, x, y, z, r, h, seg, seed, k = C.leaf, sx = 1) {
  b.lathe(x, z, [[r * 0.72, y, mul(k, 0.55)], [r, y + h * 0.42, k], [r * 0.7, y + h * 0.82, mul(k, 1.15)], [0, y + h, mul(k, 1.3)]], seg, k, { cell: CELL.leaf, jit: 0.22, seed, sx, rep: 4 });
}
function blossoms(b, x, y, z, r, h, seg, seed, sx = 1, sz = 1) {
  b.lathe(x, z, [[r, y, [0.62, 0.62, 0.62]], [r * 0.86, y + h * 0.7, [1, 1, 1]], [0, y + h, [1, 1, 1]]], seg, [1, 1, 1], { cell: CELL.flower, jit: 0.12, seed, sx, sz, rep: 4 });
}
function bike(b, x, z, k, par) {
  // אופניים לאורך x מרחוק (מקרוב — הדגם שרוכבים עליו, parked_kinds.js bikePart): צמיג, חישוק בהיר, שלדה, כנפיים, אוכף וכידון — אותן נקודות כמו mesh_moto.js
  const R = 0.34, w = 0.535, y = R, T = (p, q, r, c, m) => { const o = b.g.count; b.rod(p, q, r, c); if (m) for (let i = o; i < b.g.count; i++) b.g.q[i * 4] = m; };
  for (const s of [-1, 1]) { b.ring(x + s * w, y, z, R, R - 0.035, 10, C.dark); b.ring(x + s * w, y, z, R - 0.03, R - 0.065, 10, C.steel); }
  const bb = [x - 0.1, 0.29, z], sc = [x - 0.27, 0.84, z], ht = [x + 0.355, 0.94, z], hb = [x + 0.305, 0.77, z], p = par[0];
  T(sc, ht, 0.019, k, p); T(hb, bb, 0.027, k, p); T(bb, sc, 0.02, k, p); T(hb, ht, 0.026, k, p); T([x - w, y, z], bb, 0.016, k, p); T([x - w, y, z], sc, 0.014, k, p); T([x + w, y, z], hb, 0.02, k, p);
  T(ht, [ht[0] + 0.02, 1.06, z], 0.014, C.dark); T([ht[0] + 0.03, 1.06, z - 0.28], [ht[0] + 0.03, 1.06, z + 0.28], 0.017, C.dark); T(sc, [sc[0] - 0.04, 0.97, z], 0.014, C.steel);
  b.box(sc[0] - 0.05, 0.97, z, 0.27, 0.05, 0.13, C.dark, 'tlrfb'); T([x - w - 0.2, 0.74, z], [x - w + 0.2, 0.74, z], 0.03, C.dark);
}

// ---------- הדגמים: מפתח → { hl, hd (חצי אורך/עומק לבדיקת חפיפה), cls (מחלקת מרחק), H (גובה ההצללה), fn } ----------
const stall = (c1, seed) => ({
  hl: 1.25, hd: 0.7, r: 0.8, H: 0.7, fn(b) {
    // דוכן שוק: שולחן עץ עם ארגזים, ארבעה עמודים וסוכך מפוספס דו-שיפועי עם שוליים
    const w = 2.4, d = 1.15;
    b.box(0, 0.02, 0, w, 0.72, d, C.woodL, 'fblr', { tex: { f: CELL.wood, b: CELL.wood, l: CELL.wood, r: CELL.wood } });
    b.box(0, 0.74, 0, w + 0.1, 0.05, d + 0.1, C.wood, 'fblrt');
    const fr = [col('#E8541E'), col('#6FA83A'), col('#D8322A'), col('#F2B632'), col('#7A3B78')];
    for (let i = 0; i < 4; i++) crate(b, -0.87 + i * 0.58, 0.79, -0.1, 0.54, 0.78, 0.13, C.woodL, fr[(i + seed) % 5], 0.2);
    for (const x of [-w / 2 + 0.04, w / 2 - 0.04]) for (const z of [-d / 2 + 0.02, d / 2 - 0.02]) b.rod([x, 0, z], [x, 2.12, z], 0.032, C.white);
    const n = 6, W = w + 0.5, D = d / 2 + 0.35, yE = 2.02, yR = 2.5;
    for (let i = 0; i < n; i++) {
      const x0 = -W / 2 + (i * W) / n, x1 = x0 + W / n, k = i % 2 ? C.white : c1;
      for (const s of [-1, 1]) {
        b.q([x1, yE, s * D], [x0, yE, s * D], [x0, yR, 0], [x1, yR, 0], [0, 0.89, s * 0.45], k);
        b.q([x1, yE - 0.17, s * D], [x0, yE - 0.17, s * D], [x0, yE, s * D], [x1, yE, s * D], [0, 0, s], mul(k, 0.86));
      }
    }
    for (const s of [-1, 1]) b.q([-W / 2, yE - 0.01, s * D], [W / 2, yE - 0.01, s * D], [W / 2, yR - 0.01, 0], [-W / 2, yR - 0.01, 0], [0, -0.89, -s * 0.45], mul(c1, 0.9));
    for (const s of [-1, 1]) { b._w(); b.g.triAuto([s * W / 2, yE, -D], [s * W / 2, yR, 0], [s * W / 2, yE, D], s < 0 ? C.white : c1, PL); b.g.triAuto([s * W / 2, yE, D], [s * W / 2, yR, 0], [s * W / 2, yE, -D], mul(c1, 0.6), PL); b._w(); }
  },
});
const cafe = (um, k1, k2) => ({
  hl: um ? 1.0 : 0.95, hd: um ? 0.9 : 0.42, r: 0.5, H: 0.6, fn(b) {
    table(b, 0, 0, C.iron, um ? C.white : C.woodL);
    chair(b, -0.66, 0, 'l', k1, C.iron); chair(b, 0.66, 0, 'r', k1, C.iron);
    if (!um) return;
    chair(b, 0, 0.66, 'b', k1, C.iron);
    b.rod([0, 0.75, 0], [0, 2.5, 0], 0.025, C.steel, 4);
    const n = 8, R = 1.3, p = (r, y, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
    for (let i = 0; i < n; i++) {
      const k = i % 2 ? k2 : C.white, m = ((i + 0.5) / n) * Math.PI * 2;
      b._w(); b.g.tri(p(R, 2.12, i), [0, 2.55, 0], p(R, 2.12, i + 1), [Math.cos(m) * 0.3, 0.95, Math.sin(m) * 0.3], k, [0, 0], [0, 0], [0, 0], PL);
      b.g.tri(p(R, 2.11, i + 1), [0, 2.54, 0], p(R, 2.11, i), [0, -1, 0], k, [0, 0], [0, 0], [0, 0], PL); b._w();
      b.q(p(R, 1.98, i), p(R, 1.98, i + 1), p(R, 2.12, i + 1), p(R, 2.12, i), [Math.cos(m), 0, Math.sin(m)], mul(k, 0.9));
    }
  },
});
const bin = (body, band) => ({
  hl: 0.27, hd: 0.27, r: 0.25, H: 0.55, fn(b) {
    // פח אשפה עירוני: גוף עגול על בסיס כהה, חישוק בהיר, כיפה עם פתח
    b.cyl(0, 0, 0, 0.225, 0.265, 0.73, 8, body, false);
    b.cyl(0, 0.62, 0, 0.277, 0.28, 0.07, 8, band, false);
    b.lathe(0, 0, [[0.285, 0.73, body], [0.27, 0.93, mul(body, 1.1)], [0.15, 1.04, mul(body, 1.25)], [0, 1.07, mul(body, 1.3)]], 8, body, { ph: Math.PI / 8 });
    b.box(0, 0.77, -0.272, 0.3, 0.13, 0.03, C.dark, 'fb');
    b.box(0, 0.3, -0.262, 0.2, 0.2, 0.02, C.white, 'f', { tex: { f: CELL.arrows } });
  },
});
const board = (k) => ({
  hl: 1.0, hd: 0.14, r: 0.3, H: 1.0, fn(b) {
    // לוח מודעות על שתי רגליים, עם גגון; שני צדדים
    for (const x of [-0.95, 0.95]) b.box(x, -0.1, 0, 0.09, 2.3, 0.09, k, 'fblr');
    b.box(0, 0.78, 0, 1.82, 1.24, 0.07, k, 'tulr');
    const y0 = 0.78, y1 = 2.02;
    for (const s of [-1, 1]) {
      b.q([-s * 0.91, y0, s * 0.035], [s * 0.91, y0, s * 0.035], [s * 0.91, y1, s * 0.035], [-s * 0.91, y1, s * 0.035], [0, 0, s], C.paper, CELL.notice);
      b.box(0, y0 - 0.05, s * 0.045, 1.9, 0.07, 0.03, k, s < 0 ? 'ft' : 'bt'); b.box(0, y1 - 0.02, s * 0.045, 1.9, 0.07, 0.03, k, s < 0 ? 'fu' : 'bu');
      b.q([s * 1.06, 2.14, s * 0.24], [-s * 1.06, 2.14, s * 0.24], [-s * 1.06, 2.3, 0], [s * 1.06, 2.3, 0], [0, 0.83, s * 0.55], mul(k, 1.25));
      b.q([-s * 1.06, 2.13, s * 0.24], [s * 1.06, 2.13, s * 0.24], [s * 1.06, 2.29, 0], [-s * 1.06, 2.29, 0], [0, -0.83, -s * 0.55], k);
    }
  },
});
function busPole(b, x, z) {
  // עמוד התחנה: שלט צהוב "תחנה" דו-צדדי (רואים אותו מהכביש ומהמדרכה), ומתחתיו לוח זמנים
  b.rod([x, -0.2, z], [x, 2.95, z], 0.045, C.steelD, 6);
  b.cyl(x, 0, z, 0.13, 0.1, 0.09, 6, C.steelD);
  const s = 0.29, y0 = 2.3, y1 = 2.88;
  for (const e of [-1, 1]) {
    const X = x + e * 0.055;
    b.q([X, y0, z + e * -s], [X, y0, z + e * s], [X, y1, z + e * s], [X, y1, z + e * -s], [e, 0, 0], C.paper, flip(CELL.bus));
  }
  b.box(x, y0, z, 0.11, y1 - y0, s * 2, C.yellow, 'fbtu');
  b.box(x, 1.05, z, 0.1, 0.74, 0.46, C.teal, 'fbtulr', { tex: { l: CELL.times, r: CELL.times } });
}
const aboard = (cell) => ({
  hl: 0.32, hd: 0.28, r: 0.25, H: 0.4, fn(b) {
    // שלט מדרכה (A): שני לוחות נשענים, "כתב גיר" בלי טקסט קריא
    for (const s of [-1, 1]) {
      const n = [0, 0.22, s * 0.975], z0 = s * 0.27, z1 = s * 0.03, X = s * 0.29;
      b.q([-X, 0.05, z0], [X, 0.05, z0], [X, 1.0, z1], [-X, 1.0, z1], n, C.wood);
      const o = s * 0.012, m = (t) => z0 + (z1 - z0) * t + o;
      b.q([-X * 0.86, 0.13, m(0.085)], [X * 0.86, 0.13, m(0.085)], [X * 0.86, 0.94, m(0.94)], [-X * 0.86, 0.94, m(0.94)], n, C.paper, cell);
      b.q([X, 0.05, z0 - s * 0.03], [-X, 0.05, z0 - s * 0.03], [-X, 1.0, z1 - s * 0.03], [X, 1.0, z1 - s * 0.03], [0, -0.22, -s * 0.975], C.wood2);
      for (const e of [-1, 1]) b.q([e * 0.29, 0, z0], [e * 0.29, 0, z0 - s * 0.03], [e * 0.29, 1, z1 - s * 0.03], [e * 0.29, 1, z1], [e, 0, 0], C.wood2);
    }
    b.box(0, 0.99, 0, 0.58, 0.03, 0.09, C.wood, 'fblrt');
  },
});
export const KINDS = {
  bench: { hl: 0.95, hd: 0.32, r: 0.9, H: 0.45, fn(b) {
    slats(b, 0, 1.84);
    for (const x of [-0.74, 0.74]) {
      b.box(x, 0, -0.2, 0.055, 0.64, 0.05, C.iron, 'fblr'); b.box(x, 0, 0.24, 0.055, 0.9, 0.05, C.iron, 'fblr', { sz: 0.09 });
      b.box(x, 0.35, 0.02, 0.05, 0.05, 0.42, C.iron, 'lru'); b.box(x, 0.62, 0.02, 0.06, 0.035, 0.48, C.iron, 'fblrt');
    }
  } },
  binCity: bin(C.binG, C.steel), binOld: bin(C.graph, col('#C9A24A')),
  recycle: { hl: 0.82, hd: 0.36, r: 0.5, H: 0.6, fn(b) {
    // מתקן מיחזור: כתום (אריזות) וכחול (נייר), מכסה משופע, פתח וסמל
    [[-0.41, C.orange], [0.41, C.blue]].forEach(([x, k], i) => {
      b.box(x, 0.06, 0, 0.7, 1.02, 0.6, k, 'fblr', { taper: -0.03 });
      b.box(x, 0, 0, 0.6, 0.07, 0.5, C.dark, 'fblr');
      b.box(x, 1.08, 0, 0.8, 0.07, 0.7, mul(k, 0.72), 'fblr'); b.box(x, 1.15, 0.0, 0.8, 0.17, 0.7, mul(k, 0.86), 'fblrt', { taper: 0.1, sz: 0.06 });
      if (i) b.box(x, 0.82, -0.327, 0.42, 0.09, 0.02, C.dark, 'f'); else b.cyl(x, 1.3, -0.02, 0.15, 0.15, 0.03, 6, C.dark);
      b.q([x + 0.19, 0.3, -0.329], [x - 0.19, 0.3, -0.329], [x - 0.19, 0.68, -0.335], [x + 0.19, 0.68, -0.335], [0, 0, -1], mul(k, 1.5), CELL.arrows);
    });
  } },
  cabinet: { hl: 0.68, hd: 0.24, r: 0.4, H: 0.6, fn(b) {
    // ארון חשמל: בסיס בטון, שתי דלתות, תריסי אוורור, גג בולט, ידית ומשולש אזהרה
    b.box(0, -0.1, 0, 1.3, 0.24, 0.44, C.concrete, 'fblrt'); b.box(0, 0.14, 0, 1.24, 1.2, 0.4, C.cabD, 'fblr'); b.box(0, 1.34, 0, 1.36, 0.06, 0.5, C.cab, 'fblrtu'); b.box(0, 1.4, 0, 1.3, 0.04, 0.44, mul(C.cab, 1.1), 'fblrt', { taper: 0.05 });
    for (const x of [-0.305, 0.305]) {
      b.box(x, 0.19, -0.205, 0.58, 1.1, 0.02, C.cab, 'ftlr');
      for (const y of [0.27, 1.02]) for (let i = 0; i < 3; i++) b.box(x, y + i * 0.065, -0.22, 0.4, 0.035, 0.02, C.graph, 'fu', { sz: -0.012 });
      b.box(-Math.sign(x) * -0.06, 0.68, -0.225, 0.03, 0.16, 0.03, C.dark, 'flr');
    }
    b._w(); b.g.tri([0.42, 0.66, -0.217], [0.2, 0.66, -0.217], [0.31, 0.85, -0.217], [0, 0, -1], C.yellow, [0, 0], [0, 0], [0, 0], PL); b.g.tri([0.33, 0.69, -0.219], [0.29, 0.69, -0.219], [0.31, 0.8, -0.219], [0, 0, -1], C.dark, [0, 0], [0, 0], [0, 0], PL); b._w();
  } },
  bikes: { hl: 1.35, hd: 0.36, r: 0.6, H: 0.35, fn(b) {
    // מתקן אופניים: שלוש קשתות נירוסטה. שני הזוגות — פריטים נפרדים (bikeFar / bikeMid / bikeHi), כל אחד בצבע שלו, ואת שניהם אפשר לקחת (bikeracks.js)
    for (const x of [-0.95, 0.0, 0.95]) { b.rod([x - 0.27, 0, 0], [x - 0.27, 0.73, 0], 0.026, C.steel); b.rod([x + 0.27, 0, 0], [x + 0.27, 0.73, 0], 0.026, C.steel); b.rod([x - 0.29, 0.74, 0], [x + 0.29, 0.74, 0], 0.028, C.steel); }
  } },
  bikeFar: { hl: 0.85, hd: 0.25, r: 0.4, H: 0.35, fn(b) { bike(b, 0, 0, [1, 1, 1], [K.CARPAINT, 0, 3, 0]); } },
  planter: { hl: 0.5, hd: 0.5, r: 0.5, H: 0.5, fn(b) {
    // עציץ בטון מרובע: גוף מתחדד, שפה, שיח ופרחים מסביב
    b.box(0, 0, 0, 0.8, 0.44, 0.8, C.concrete, 'fblr', { taper: -0.06 }); b.box(0, 0.44, 0, 1.0, 0.1, 1.0, mul(C.concrete, 1.1), 'fblrtu', { top: C.soil });
    shrub(b, 0, 0.52, 0, 0.34, 0.62, 7, 3);
    blossoms(b, 0, 0.5, 0, 0.47, 0.2, 8, 5);
  } },
  planterLong: { hl: 1.0, hd: 0.34, r: 0.7, H: 0.5, fn(b) {
    b.box(0, 0, 0, 1.9, 0.4, 0.56, C.concrete, 'fblr', { taper: -0.03 }); b.box(0, 0.4, 0, 2.0, 0.09, 0.66, mul(C.concrete, 1.1), 'fblrtu', { top: C.soil });
    b.box(0, 0.14, -0.3, 1.7, 0.05, 0.02, C.concreteD, 'f');
    shrub(b, -0.55, 0.47, 0.04, 0.25, 0.55, 5, 11); shrub(b, 0.08, 0.47, 0.04, 0.28, 0.68, 5, 12, C.leafD); shrub(b, 0.62, 0.47, 0.04, 0.24, 0.5, 5, 13);
    blossoms(b, -0.25, 0.47, -0.14, 0.17, 0.2, 6, 21, 3.4, 1);
    blossoms(b, 0.5, 0.47, -0.14, 0.17, 0.2, 6, 22, 2.2, 1);
  } },
  pot: { hl: 0.3, hd: 0.3, r: 0.3, H: 0.5, fn(b) {
    // עציץ חרס עם שיח מעוצב ("כדור על גזע") — בצדי דלתות
    const t = col('#B4603A');
    b.lathe(0, 0, [[0.2, 0, t], [0.29, 0.42, mul(t, 1.05)], [0.31, 0.43, mul(t, 1.15)], [0.31, 0.5, mul(t, 1.2)], [0.0, 0.49, C.soil]], 8, t);
    b.rod([0, 0.48, 0], [0, 0.95, 0], 0.03, C.wood2, 4);
    b.lathe(0, 0, [[0.16, 0.86, mul(C.leafD, 0.6)], [0.33, 1.08, C.leafD], [0.3, 1.32, C.leaf], [0, 1.5, mul(C.leaf, 1.2)]], 7, C.leaf, { cell: CELL.leaf, jit: 0.1, seed: 9, rep: 4 });
  } },
  bollard: { hl: 0.12, hd: 0.12, r: 0.1, H: 0.5, fn(b) {
    b.cyl(0, -0.05, 0, 0.12, 0.1, 0.14, 6, C.dark, false); b.cyl(0, 0.05, 0, 0.075, 0.07, 0.8, 6, C.graph, false);
    b.cyl(0, 0.63, 0, 0.08, 0.08, 0.1, 6, C.white, false); b.lathe(0, 0, [[0.085, 0.84, C.graph], [0.075, 0.9, mul(C.graph, 1.3)], [0, 0.94, mul(C.graph, 1.5)]], 6, C.graph, { ph: Math.PI / 6 });
  } },
  delin: { hl: 0.1, hd: 0.1, r: 0.1, H: 0.5, fn(b) { // עמודון סימון בשולי כביש מהיר
    b.box(0, -0.1, 0, 0.13, 1.05, 0.06, C.white, 'fblrt'); b.box(0, 0.68, 0, 0.135, 0.16, 0.066, C.red, 'fb');
  } },
  mailbox: { hl: 0.27, hd: 0.24, r: 0.25, H: 0.5, fn(b) {
    // תיבת דואר אדומה על רגל, ראש מקושת, פתח ותווית
    b.box(0, 0, 0, 0.34, 0.06, 0.3, C.dark, 'fblrt'); b.box(0, 0.05, 0, 0.14, 0.55, 0.14, C.redD, 'fblr');
    b.box(0, 0.55, 0, 0.48, 0.68, 0.4, C.red, 'fblr');
    const n = 5, y = 1.23, r = 0.24, zf = -0.2, zb = 0.2, p = (i, z) => { const a = Math.PI - (i / n) * Math.PI; return [Math.cos(a) * r, y + Math.sin(a) * r * 0.75, z]; };
    for (let i = 0; i < n; i++) { const m = Math.PI - ((i + 0.5) / n) * Math.PI; b.q(p(i, zf), p(i + 1, zf), p(i + 1, zb), p(i, zb), [Math.cos(m), Math.sin(m), 0], C.red); }
    for (let i = 1; i < n; i++) for (const s of [-1, 1]) { const A = p(0, s * 0.2), B = p(i, s * 0.2), D = p(i + 1, s * 0.2); b._w(); b.g.tri(A, s < 0 ? B : D, s < 0 ? D : B, [0, 0, s], C.red, [0, 0], [0, 0], [0, 0], PL); b._w(); }
    b.box(0, 1.15, -0.215, 0.38, 0.05, 0.03, C.redD, 'ftlru', { sz: -0.02 }); b.box(0, 1.1, -0.205, 0.32, 0.05, 0.012, C.dark, 'f');
    b.box(0, 0.76, -0.206, 0.3, 0.24, 0.012, C.white, 'f'); b.box(0, 0.86, -0.209, 0.22, 0.03, 0.012, C.red, 'f');
  } },
  meter: { hl: 0.16, hd: 0.14, r: 0.12, H: 0.5, fn(b) {
    // מד חניה: עמוד, ראש עם לוח P, מסך ופתח
    b.cyl(0, 0, 0, 0.12, 0.1, 0.05, 6, C.dark); b.rod([0, 0, 0], [0, 1.0, 0], 0.042, C.steelD, 4);
    b.box(0, 0.98, 0, 0.26, 0.46, 0.2, C.graph, 'fblru'); b.lathe(0, 0, [[0.17, 1.44, C.graph], [0.13, 1.52, mul(C.graph, 1.3)], [0, 1.56, mul(C.graph, 1.4)]], 6, C.graph, { sz: 0.75 });
    b.box(0, 1.24, -0.106, 0.18, 0.12, 0.012, col('#A9C4B4'), 'f'); b.box(0, 1.08, -0.106, 0.14, 0.03, 0.012, C.dark, 'f');
    b.box(0, 1.55, 0, 0.3, 0.3, 0.02, C.paper, 'fb', { tex: { f: CELL.round, b: CELL.round } });
  } },
  noticeOld: board(C.wood2), noticeCity: board(C.steelD),
  hydrant: { hl: 0.24, hd: 0.2, r: 0.25, H: 0.45, fn(b) {
    // ברז כיבוי: אוגן, גוף, כיפה, שתי יציאות צד ויציאה קדמית עם מכסים
    const r = C.red;
    b.cyl(0, 0, 0, 0.19, 0.18, 0.06, 6, C.redD); b.cyl(0, 0.06, 0, 0.125, 0.12, 0.5, 6, r, false); b.cyl(0, 0.54, 0, 0.165, 0.155, 0.05, 6, C.redD, false);
    b.lathe(0, 0, [[0.15, 0.59, r], [0.12, 0.7, mul(r, 1.1)], [0, 0.76, mul(r, 1.2)]], 6, r, { ph: Math.PI / 6 }); b.box(0, 0.75, 0, 0.06, 0.07, 0.06, C.yellow, 'fblr');
    const cap = (a, d, rr) => { const e = [a[0] + d[0], a[1], a[2] + d[2]], f = [a[0] + d[0] * 0.62, a[1], a[2] + d[2] * 0.62]; b.rod(a, f, rr * 0.75, r, 4); b.rod(f, e, rr, C.steel, 4); const u = d[0] ? [0, 0, 1] : [1, 0, 0]; b.q([e[0] - u[0] * rr * 0.8, e[1] - rr * 0.8, e[2] - u[2] * rr * 0.8], [e[0] + u[0] * rr * 0.8, e[1] - rr * 0.8, e[2] + u[2] * rr * 0.8], [e[0] + u[0] * rr * 0.8, e[1] + rr * 0.8, e[2] + u[2] * rr * 0.8], [e[0] - u[0] * rr * 0.8, e[1] + rr * 0.8, e[2] - u[2] * rr * 0.8], [Math.sign(d[0]), 0, Math.sign(d[2])], C.steel); };
    cap([-0.08, 0.41, 0], [-0.16, 0, 0], 0.065); cap([0.08, 0.41, 0], [0.16, 0, 0], 0.065); cap([0, 0.36, -0.08], [0, 0, -0.13], 0.085);
  } },
  stallRed: stall(col('#C8322A'), 0), stallGreen: stall(col('#2E7D46'), 2), stallBlue: stall(col('#1F6FB0'), 3),
  cafe: cafe(false, col('#2E7D6B'), null), cafeRed: cafe(true, col('#B0392C'), col('#C8322A')), cafeTeal: cafe(true, col('#C99A4B'), col('#0E8C8C')),
  crates: { hl: 0.95, hd: 0.46, r: 0.6, H: 0.5, fn(b) {
    // תצוגת ירקות ופירות מדורגת: שתי שורות של שלושה ארגזים, וארגז מלפפונים על הרצפה
    const fr = [col('#E8641E'), col('#D8322A'), col('#7DB53C'), col('#F2C23A'), col('#5C8F2E'), col('#8A3F80')];
    b.box(0, 0, 0.12, 1.78, 0.56, 0.6, C.cloth, 'flrb'); b.box(0, 0.5, -0.182, 1.8, 0.07, 0.02, C.white, 'f');
    for (let i = 0; i < 3; i++) { crate(b, -0.59 + i * 0.59, 0.42, -0.1, 0.55, 0.42, 0.17, C.woodL, fr[i], 0.12); crate(b, -0.59 + i * 0.59, 0.62, 0.27, 0.55, 0.36, 0.18, C.woodL, fr[i + 3], 0.13); }
    b.box(-0.88, 0.56, 0.12, 0.03, 0.4, 0.6, C.wood, 'lrft'); b.box(0.88, 0.56, 0.12, 0.03, 0.4, 0.6, C.wood, 'lrft'); b.box(0, 0.78, 0.45, 1.78, 0.2, 0.03, C.wood, 'fbt');
    crate(b, 0.52, 0, -0.32, 0.56, 0.26, 0.2, C.wood, fr[2], 0.03);
    for (let i = 0; i < 3; i++) b.box(-0.59 + i * 0.59, 0.98, 0.45, 0.2, 0.14, 0.015, C.white, 'fb');
  } },
  sacks: { hl: 0.62, hd: 0.4, r: 0.4, H: 0.45, fn(b) {
    // ארגזים ריקים בערימה ושק תפוחי אדמה — ליד המכולת
    b.box(-0.28, 0, 0.05, 0.56, 0.24, 0.42, C.woodL, 'fblr', { tex: { f: CELL.wood, l: CELL.wood, r: CELL.wood, b: CELL.wood } }); b.box(-0.25, 0.25, 0.04, 0.56, 0.24, 0.42, C.wood, 'fblr', { tex: { f: CELL.wood, l: CELL.wood, r: CELL.wood, b: CELL.wood } });
    crate(b, -0.28, 0.5, 0.05, 0.56, 0.42, 0.22, C.woodL, col('#E8641E'), 0.02);
    const s = col('#C2A878'); b.lathe(0.32, 0, [[0.2, 0, mul(s, 0.8)], [0.25, 0.2, s], [0.21, 0.46, s], [0.24, 0.53, mul(s, 1.15)], [0.18, 0.5, s]], 7, s, { jit: 0.08, seed: 4 });
    b.lathe(0.32, 0, [[0.19, 0.47, col('#A8814E')], [0, 0.55, col('#B8905A')]], 6, s, { cell: CELL.fruit });
  } },
  flowers: { hl: 0.85, hd: 0.45, r: 0.6, H: 0.4, fn(b) {
    // סטנד פרחים: מדרגות עץ ועליהן דליים עם זרים
    b.box(0, 0, 0.2, 1.6, 0.42, 0.34, C.wood, 'fblrt', { tex: { f: CELL.wood } }); b.box(0, 0, -0.14, 1.6, 0.2, 0.34, C.woodL, 'flrt', { tex: { f: CELL.wood } });
    const pk = [C.steel, col('#4C8FB5'), C.white, C.steel];
    for (let i = 0; i < 4; i++) { const x = -0.6 + i * 0.4; b.cyl(x, 0.42, 0.2, 0.09, 0.125, 0.24, 5, pk[i], false); b.lathe(x, 0.2, [[0.1, 0.62, [0.45, 0.5, 0.45]], [0.21, 0.86, [1, 1, 1]], [0, 1.02, [1, 1, 1]]], 5, [1, 1, 1], { cell: CELL.flower, jit: 0.15, seed: i * 7, rep: 2 }); }
    for (let i = 0; i < 3; i++) { const x = -0.45 + i * 0.45; b.cyl(x, 0.2, -0.15, 0.1, 0.135, 0.24, 5, pk[(i + 1) % 4], false); b.lathe(x, -0.15, [[0.11, 0.4, [0.45, 0.5, 0.45]], [0.22, 0.6, [1, 1, 1]], [0, 0.76, [1, 1, 1]]], 5, [1, 1, 1], { cell: CELL.flower, jit: 0.15, seed: 40 + i * 7, rep: 2, ph: 0.6 }); }
  } },
  books: { hl: 0.62, hd: 0.3, r: 0.4, H: 0.5, fn(b) {
    // עגלת ספרים: ארון נטוי עם שלוש שורות ספרים, גלגלים ושלט
    b.box(0, 0.14, 0.02, 1.16, 1.1, 0.42, C.wood2, 'blrt', { taper: 0.02, sz: 0.08 });
    b.q([0.56, 0.2, -0.2], [-0.56, 0.2, -0.2], [-0.54, 1.2, -0.06], [0.54, 1.2, -0.06], [0, 0.14, -0.99], C.paper, CELL.books);
    b.box(0, 0.12, -0.2, 1.2, 0.09, 0.06, C.wood, 'ftlru'); b.box(0, 1.2, 0.02, 1.24, 0.05, 0.34, C.wood, 'fblrtu');
    b.box(0, 1.27, 0.08, 0.8, 0.22, 0.03, C.cloth, 'fbt'); b.box(0, 1.35, 0.06, 0.6, 0.05, 0.012, C.white, 'f');
    for (const x of [-0.5, 0.5]) for (const z of [-0.12, 0.14]) b.box(x, 0, z, 0.05, 0.14, 0.12, C.dark, 'fblr');
  } },
  news: { hl: 0.5, hd: 0.27, r: 0.35, H: 0.5, fn(b) {
    // מתקן עיתונים: מסגרת מתכת, שערים בשיפוע, וערימה בתחתית
    b.box(0, 0.25, 0.06, 0.94, 0.95, 0.3, col('#A8322B'), 'blrt', { sz: 0.08 });
    b.q([0.45, 0.32, -0.12], [-0.45, 0.32, -0.12], [-0.45, 1.16, 0.0], [0.45, 1.16, 0.0], [0, 0.14, -0.99], C.paper, CELL.news);
    b.box(0, 0.25, -0.12, 0.98, 0.1, 0.05, C.steelD, 'ftlr'); b.box(0, 0.72, -0.07, 0.96, 0.04, 0.04, C.steelD, 'ftu'); b.box(0, 1.2, 0.08, 1.0, 0.16, 0.12, col('#C9402F'), 'fblrt');
    for (const x of [-0.42, 0.42]) b.box(x, 0, 0.05, 0.05, 0.26, 0.3, C.dark, 'fblr'); b.box(0, 0, 0.02, 0.6, 0.18, 0.26, C.white, 'fblrt');
  } },
  aboard: aboard(CELL.menu), aboardSale: aboard(CELL.sale),
  busPole: { hl: 0.28, hd: 0.3, r: 0.2, cls: 5, H: 0.6, fn(b) { busPole(b, 0, 0); } },
  busStop: { hl: 2.35, hd: 0.66, r: 0.7, cls: 5, H: 0.6, sh: 1, fn(b) {
    // סככת תחנה: רצפת בטון, ארבעה עמודים, קיר זכוכית אחורי, ארון מפה מואר בצד, ספסל, גג לבן עם פס טורקיז-צהוב, ועמוד "תחנה"
    b.box(0.2, -0.45, 0.02, 4.5, 0.47, 1.36, C.concrete, 'fblrt');
    const xs = [-1.85, 1.6], k = col('#7F898F');
    for (const x of xs) { b.box(x, 0, 0.55, 0.08, 2.46, 0.08, k, 'fblr'); }
    b.box(xs[1], 0, -0.5, 0.07, 2.42, 0.07, k, 'fblr'); b.box(xs[0], 0, -0.5, 0.07, 2.42, 0.07, k, 'fblr');
    const gx0 = xs[0] + 0.05, gx1 = xs[1] - 0.05, G = [K.GLASS, 7, 3, 0], gc = col('#3A4A52'), F = [[0, 0.5], [1.2, 0.5], [1.2, 2.2], [0, 2.2]];
    b.q([gx1, 0.4, 0.545], [gx0, 0.4, 0.545], [gx0, 2.2, 0.545], [gx1, 2.2, 0.545], [0, 0, -1], gc, null, G, F); b.q([gx0, 0.4, 0.56], [gx1, 0.4, 0.56], [gx1, 2.2, 0.56], [gx0, 2.2, 0.56], [0, 0, 1], gc, null, G, F);
    b.box((gx0 + gx1) / 2, 0.4, 0.55, gx1 - gx0, 0.42, 0.05, col('#B9D2D6'), 'fb'); // פס חלבי בתחתית הזכוכית
    for (const y of [0.34, 0.8, 2.18]) b.box((gx0 + gx1) / 2, y, 0.55, gx1 - gx0, 0.06, 0.06, k, 'fbt');
    for (const x of [-0.72, 0.45]) b.box(x, 0.4, 0.55, 0.05, 1.8, 0.06, k, 'fblr');
    b.box(1.02, 0.95, 0.52, 0.62, 0.86, 0.03, C.paper, 'ftlr', { tex: { f: CELL.times } });
    b.box(xs[0], 0.35, 0.02, 0.12, 1.85, 0.9, C.teal, 'fbtulr'); for (const e of [-1, 1]) b.q([xs[0] + e * 0.065, 0.5, e * -0.36 + 0.02], [xs[0] + e * 0.065, 0.5, e * 0.36 + 0.02], [xs[0] + e * 0.065, 2.05, e * 0.36 + 0.02], [xs[0] + e * 0.065, 2.05, e * -0.36 + 0.02], [e, 0, 0], C.paper, flip(CELL.map));
    for (let i = 0; i < 3; i++) b.box(-0.45, 0.42, 0.12 + i * 0.13, 2.1, 0.045, 0.11, C.wood, i ? 'tlr' : 'ftlr');
    b.box(-0.45, 0.42, 0.24, 2.1, 0.01, 0.36, C.iron, 'u'); for (const x of [-1.2, 0.3]) b.box(x, 0, 0.25, 0.06, 0.42, 0.3, C.iron, 'fblr');
    b.box(-0.12, 2.46, -0.1, 3.9, 0.1, 1.66, C.white, 'blrtu', { taper: 0 }); b.box(-0.12, 2.56, -0.1, 3.7, 0.06, 1.46, mul(C.white, 0.92), 'fblrt', { taper: 0.1 });
    b.box(-0.12, 2.4, -0.94, 3.94, 0.2, 0.05, C.teal, 'fbtulr'); b.box(-0.12, 2.42, -0.97, 3.94, 0.05, 0.02, C.yellow, 'ftu'); b.box(-1.5, 2.43, -0.972, 0.5, 0.14, 0.012, C.yellow, 'f');
    b.box(-0.12, 2.445, -0.1, 2.6, 0.02, 0.12, [0.95, 0.95, 0.9], 'u', { par: [K.LAMP, 0, 3, 0] });
    busPole(b, 2.2, -0.42);
  } },
};

// בניית part (מערך שטוח ל-pull.js) מהגדרת דגם. P — מ-props.js: P(fn, uvFn)
export function partsOf(def, P) {
  let b = null, i = 0;
  return [P((g) => { b = new Fb(g); def.fn(b); b._w(); b.shade(def.H || 0.6, def.lo); }, () => b.uv[i++])];
}
export { Fb };
