// שירותי הקרקע — הציור: גאומטריות פשוטות (קופסאות וגלילים עם צבעי קודקוד), מצוירות בקוד בלבד.
// "ערכה" = InstancedMesh אחד לכמה סוגים: כל קודקוד יודע לאיזה סוג הוא שייך (aKind), וכל מופע בוחר סוג (iKind);
// קודקודים של סוג אחר מתכווצים לנקודה (משולשים מנוונים, לא מצוירים). כך כל הכלים — קריאת ציור אחת,
// כל החלקים הנעים — אחת, העובדים — אחת, המזוודות — אחת, והצללים הרכים — אחת.
// מערכת מקומית של כל דבר: ‎-Z קדימה, ‎+X ימינה, Y למעלה, המרכז על הקרקע (כמו המטוסים).
import * as THREE from 'three';
import { VEH } from './plan.js';

const C = {
  white: '#eef1f3', white2: '#d6dce1', grey: '#9aa3ab', dark: '#2b3138', tyre: '#1c1f23', glass: '#33506a',
  yellow: '#e8b92b', yellow2: '#b88c16', blue: '#2f6fb6', red: '#c8352e', orange: '#e47a24', chrome: '#c7ced4', lamp: '#fff4d0',
  belt: '#16191c', alu: '#b9c0c6', canopy: '#2e3640', amber: '#ffb020',
};
const hex = (h) => new THREE.Color(h);

/** בונה גאומטריה מקופסאות/גלילים, עם צבע וסוג לכל קודקוד */
class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.i = []; this.kind = 0; }
  _v(x, y, z, nx, ny, nz, col) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); this.k.push(this.kind); return this.p.length / 3 - 1; }
  /** קופסה: מרכז (x, y תחתית, z), מידות (sx רוחב, sy גובה, sz אורך), סיבוב סביב Y */
  box(x, y, z, sx, sy, sz, color, ry = 0, rx = 0) {
    const col = typeof color === 'string' ? hex(color) : color;
    const hx = sx / 2, hz = sz / 2;
    const cy = Math.cos(ry), sy_ = Math.sin(ry), cx = Math.cos(rx), sx_ = Math.sin(rx);
    const T = (a, b, c) => { // מקומי → (x,y,z): קודם rx סביב X (בגובה התחתית), אחר כך ry
      const b2 = b * cx - c * sx_, c2 = b * sx_ + c * cx;
      return [x + a * cy + c2 * sy_, y + b2, z - a * sy_ + c2 * cy];
    };
    const N = (a, b, c) => { const b2 = b * cx - c * sx_, c2 = b * sx_ + c * cx; return [a * cy + c2 * sy_, b2, -a * sy_ + c2 * cy]; };
    const F = [
      [[1, 0, 0], [[hx, 0, hz], [hx, 0, -hz], [hx, sy, -hz], [hx, sy, hz]]],
      [[-1, 0, 0], [[-hx, 0, -hz], [-hx, 0, hz], [-hx, sy, hz], [-hx, sy, -hz]]],
      [[0, 1, 0], [[-hx, sy, hz], [hx, sy, hz], [hx, sy, -hz], [-hx, sy, -hz]]],
      [[0, -1, 0], [[-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz]]],
      [[0, 0, 1], [[-hx, 0, hz], [hx, 0, hz], [hx, sy, hz], [-hx, sy, hz]]],
      [[0, 0, -1], [[hx, 0, -hz], [-hx, 0, -hz], [-hx, sy, -hz], [hx, sy, -hz]]],
    ];
    for (const [nn, q] of F) {
      const nw = N(...nn);
      const shade = 0.82 + 0.18 * Math.max(0, nw[1]) + (nn[2] !== 0 ? 0.05 : 0);
      const cc = col.clone().multiplyScalar(shade);
      const ids = q.map((v) => { const w = T(...v); return this._v(w[0], w[1], w[2], nw[0], nw[1], nw[2], cc); });
      this.i.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
    }
    return this;
  }
  /** גליל לאורך ציר X (גלגלים) או Z (מכל): מרכז, רדיוס, אורך */
  cyl(x, y, z, r, len, axis, color, seg = 8, caps = true) {
    const col = typeof color === 'string' ? hex(color) : color;
    const base = this.p.length / 3;
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      for (const e of [-0.5, 0.5]) {
        if (axis === 'x') this._v(x + e * len, y + ca * r, z + sa * r, 0, ca, sa, col);
        else this._v(x + ca * r, y + sa * r, z + e * len, ca, sa, 0, col);
      }
    }
    for (let s = 0; s < seg; s++) { const a = base + s * 2; this.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    // מכסים
    if (caps) for (const e of [-0.5, 0.5]) {
      const c0 = axis === 'x' ? this._v(x + e * len, y, z, Math.sign(e), 0, 0, col.clone().multiplyScalar(0.8)) : this._v(x, y, z + e * len, 0, 0, Math.sign(e), col.clone().multiplyScalar(0.9));
      const ring = [];
      for (let s = 0; s < seg; s++) {
        const a = (s / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        ring.push(axis === 'x' ? this._v(x + e * len, y + ca * r, z + sa * r, Math.sign(e), 0, 0, col.clone().multiplyScalar(0.8)) : this._v(x + ca * r, y + sa * r, z + e * len, 0, 0, Math.sign(e), col.clone().multiplyScalar(0.9)));
      }
      for (let s = 0; s < seg; s++) { const a = ring[s], b = ring[(s + 1) % seg]; if (e > 0) this.i.push(c0, a, b); else this.i.push(c0, b, a); }
    }
    return this;
  }
  wheels(len, wid, r, axles = 2, y = 0) {
    const zs = axles === 3 ? [-len * 0.36, len * 0.22, len * 0.36] : [-len * 0.32, len * 0.32];
    for (const z of zs) for (const sd of [-1, 1]) { this.cyl(sd * (wid / 2 - 0.12), y + r, z, r, 0.28, 'x', C.tyre, 6, false); this.box(sd * (wid / 2 - 0.12), y + r * 0.45, z, 0.3, r * 1.1, r * 1.1, '#5b636a'); }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aKind', new THREE.Float32BufferAttribute(this.k, 1));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    g.boundingSphere.radius = 1e4; // המופעים מפוזרים — לא חותכים לפי הגאומטריה
    return g;
  }
}

// ---------- הכלים ----------
// תא נהג קטן עם שמשה ופנסים
function cab(b, z, w, h, col, y0 = 0.45, len = 1.8) {
  b.box(0, y0, z, w, h, len, col);
  b.box(0, y0 + h * 0.45, z - len / 2 - 0.01, w * 0.86, h * 0.42, 0.04, C.glass);
  for (const sd of [-1, 1]) b.box(sd * (w / 2 - 0.25), y0 + 0.25, z - len / 2 - 0.02, 0.3, 0.16, 0.04, C.lamp);
  b.box(0, y0 + h, z, 0.22, 0.14, 0.22, C.amber); // משואה כתומה
}
export const VEH_S = ['tug', 'belt', 'gpu', 'push'];
export const VEH_L = ['fuel', 'cater', 'stairs', 'bus'];
function buildVehicles(which) {
  const b = new Builder();
  const on = (k) => { const i = which.indexOf(k); if (i < 0) return false; b.kind = i; return true; };
  // 0 טרקטור מזוודות (צהוב, חופה כהה)
  if (on('tug')) {
    const { L, W } = VEH.tug;
    b.box(0, 0.32, 0, W, 0.62, L, C.yellow);
    b.box(0, 0.94, -L / 2 + 0.55, W * 0.92, 0.4, 1.0, C.yellow2);
    b.box(0, 0.94, 0.3, 0.6, 0.45, 0.6, C.dark);                     // מושב
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * (W / 2 - 0.08), 0.94, sz * 0.5 + 0.1, 0.08, 0.95, 0.08, C.dark);
    b.box(0, 1.86, 0.1, W, 0.06, 1.5, C.canopy);
    b.box(0, 0.35, L / 2 + 0.15, 0.2, 0.2, 0.3, C.dark);               // וו גרירה
    b.wheels(L, W, 0.3);
  }
  // 1 מסוע — השלדה (המסוע עצמו בחלקים): נמוך, תא בצד שמאל מאחור
  if (on('belt')) {
    const { L, W } = VEH.belt;
    b.box(0, 0.3, 0, W, 0.45, L, C.dark);
    b.box(0, 0.75, 0, W * 0.5, 0.2, L * 0.86, C.grey);
    cab(b, L / 2 - 1.1, 0.95, 1.25, C.white, 0.6, 1.3); b.box(-W / 2 + 0.5, 0.6, L / 2 - 1.1, 0.95, 1.25, 1.3, C.white);
    b.box(0, 0.3, -L / 2 + 0.1, W, 0.3, 0.2, C.yellow);               // פגוש צהוב
    b.wheels(L * 0.85, W, 0.32);
  }
  // 2 מכלית דלק: תא לבן, מכל אלומיניום, פס אדום, גלגלת צינור
  if (on('fuel')) {
    const { L, W } = VEH.fuel;
    b.box(0, 0.45, 0, W * 0.9, 0.5, L, C.dark);
    cab(b, -L / 2 + 1.15, W, 1.75, C.white, 0.75, 2.3);
    b.cyl(0, 1.95, 1.2, 1.12, L - 3.2, 'z', C.alu, 12);
    b.box(0, 1.25, 1.2, W * 0.98, 0.18, L - 3.3, C.red);
    b.box(0, 3.05, 1.2, 0.5, 0.1, L - 4, C.grey);                     // מעבר על הגג
    b.cyl(-W / 2 + 0.1, 1.0, -L / 2 + 2.6, 0.5, 0.5, 'x', C.dark, 10); // גלגלת צינור (שמאל)
    b.box(0, 0.5, L / 2 - 0.3, W, 0.8, 0.6, C.grey);
    for (const sd of [-1, 1]) b.box(sd * (W / 2 - 0.2), 0.7, L / 2 + 0.01, 0.25, 0.18, 0.04, C.red);
    b.wheels(L, W, 0.48, 3);
  }
  // 3 קייטרינג — שלדה ותא נהג (התא המתרומם בחלקים)
  if (on('cater')) {
    const { L, W } = VEH.cater;
    b.box(0, 0.45, 0.4, W * 0.9, 0.55, L - 0.8, C.dark);
    cab(b, -L / 2 + 0.95, W, 1.45, C.white, 0.7, 1.9);
    b.box(0, 1.0, 0.9, W * 0.95, 0.12, L - 2.6, C.grey);
    b.wheels(L * 0.9, W, 0.46);
  }
  // 4 מדרגות ניידות — שלדה ותא (הגרם בחלקים)
  if (on('stairs')) {
    const { L, W } = VEH.stairs;
    b.box(0, 0.35, 0, W * 0.9, 0.55, L, C.white2);
    cab(b, L / 2 - 1.2, W * 0.8, 1.3, C.white, 0.6, 1.6);
    b.box(0, 0.35, -L / 2 + 0.2, W, 0.35, 0.4, C.yellow);
    b.wheels(L * 0.86, W, 0.4);
  }
  // 5 אוטובוס רחבה: לבן, פס כחול, חלונות כהים, דלתות כפולות, מזגנים על הגג
  if (on('bus')) {
    const { L, W, H } = VEH.bus;
    b.box(0, 0.35, 0, W, H - 0.35, L, C.white);
    b.box(0, 1.15, 0, W + 0.02, 1.15, L - 0.6, C.glass);
    b.box(0, 0.75, 0, W + 0.03, 0.22, L - 0.1, C.blue);
    b.box(0, 0.35, -L / 2 - 0.01, W * 0.92, 2.2, 0.04, C.glass);
    for (const z of [-L * 0.28, L * 0.18]) for (const sd of [-1, 1]) b.box(sd * (W / 2 + 0.03), 0.4, z, 0.04, 2.1, 1.3, '#41566a');
    b.box(0, H, -L * 0.2, 1.4, 0.3, 2.2, C.white2); b.box(0, H, L * 0.25, 1.4, 0.3, 2.2, C.white2);
    for (const sd of [-1, 1]) b.box(sd * (W / 2 - 0.35), 0.5, -L / 2 - 0.02, 0.35, 0.18, 0.04, C.lamp);
    b.wheels(L * 0.78, W, 0.5);
  }
  // 6 יחידת חשמל קרקעית: ארגז צהוב על גלגלים עם מוט גרירה
  if (on('gpu')) {
    const { L, W, H } = VEH.gpu;
    b.box(0, 0.35, 0.1, W, H - 0.35, L - 0.2, C.yellow);
    b.box(0, 0.75, 0.1, W + 0.02, 0.35, L * 0.6, '#3a3f44');         // פתחי אוורור
    b.box(0, 0.3, -L / 2 - 0.3, 0.12, 0.12, 0.9, C.dark);
    b.box(-W / 2 - 0.08, 0.7, -0.6, 0.16, 0.4, 0.4, C.dark);            // גלגלת הכבל
    b.box(0, H - 0.05, 0.1, 0.18, 0.12, 0.18, '#3fdc6a');                // נורה ירוקה
    b.wheels(L * 0.8, W, 0.25);
  }
  // 7 גורר דחיפה: צהוב נמוך ורחב, תא מוגבה מאחור, צלחת דחיפה עם פסי אזהרה
  if (on('push')) {
    const { L, W } = VEH.push;
    b.box(0, 0.3, 0, W, 0.9, L, C.yellow);
    b.box(0, 1.2, L / 2 - 1.0, W * 0.7, 0.9, 1.4, C.white);
    b.box(0, 1.6, L / 2 - 1.71, W * 0.62, 0.45, 0.04, C.glass);
    b.box(0, 2.1, L / 2 - 1.0, 0.22, 0.14, 0.22, C.amber);
    for (let i = 0; i < 6; i++) b.box(-W / 2 + 0.22 + i * (W - 0.44) / 5, 0.4, -L / 2 - 0.05, 0.22, 0.6, 0.08, i % 2 ? C.dark : C.yellow);
    b.box(0, 0.45, -L / 2 - 1.4, 0.18, 0.16, 2.6, C.dark);             // מוט הגרירה (אל גלגל האף)
    b.wheels(L * 0.8, W, 0.45);
  }
  return b.geometry();
}

// ---------- חלקים נעים וקטנים ----------
export const BIG = ['ramp', 'box', 'flight', 'cart'];
export const SMALL = ['scissor', 'chock', 'cone', 'hose', 'wand'];
function buildParts(which) {
  const b = new Builder();
  const on = (k) => { const i = which.indexOf(k); if (i < 0) return false; b.kind = i; return true; };
  // 0 מסוע: רצועה שחורה עם מעקות צהובים; הציר ברגל (z=0), נמשך קדימה (‎-Z) 7.6 מ'
  if (on('ramp')) {
    const len = VEH.belt.L - 0.3;
    b.box(0, 0, -len / 2, 0.9, 0.22, len, C.belt);
    for (const sd of [-1, 1]) b.box(sd * 0.5, 0.05, -len / 2, 0.08, 0.32, len, C.yellow);
    for (let k = 1; k < 8; k++) b.box(0, 0.221, -k * len / 8, 0.86, 0.01, 0.06, '#2a2f34'); // פסי הרצועה
  }
  // 1 תא הקייטרינג: לבן עם פס אדום, במה ומעקה מקדימה (‎-Z)
  if (on('box')) {
    b.box(0, 0, 0.5, 2.4, 2.5, 5.6, C.white);
    b.box(0, 1.55, 0.5, 2.42, 0.3, 5.62, C.red);
    b.box(0, 0, -2.75, 2.2, 0.12, 1.1, '#8f989f');
    for (const sd of [-1, 1]) b.box(sd * 1.05, 0.12, -2.75, 0.05, 1.0, 1.1, C.yellow);
    b.box(0, 0.1, -2.24, 1.6, 2.2, 0.04, '#cfd5da');                   // דלת גליל
  }
  // 2 זרוע מספריים (קורה בגובה 1, מוטה לפי הסיבוב/הקנה מידה)
  if (on('scissor')) b.box(0, 0, 0, 0.12, 1, 0.12, '#5b636a');
  // 3 גרם מדרגות: בגובה 1 (מתוח לפי הדלת), מהרגל (z=0) אל הבמה (‎-Z, 4.6 מ')
  if (on('flight')) {
    const n = 10, len = 4.6;
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; b.box(0, t * 0.92, -t * len, 1.15, 0.06, len / n + 0.05, C.grey); }
    b.box(0, 0.94, -len - 0.6, 1.3, 0.06, 1.3, C.grey);               // במה
    for (const sd of [-1, 1]) {
      for (let k = 0; k < 6; k++) { const t = k / 5; b.box(sd * 0.62, t * 0.92, -t * len, 0.05, 0.3, 0.05, C.white); }
      b.box(sd * 0.62, 0.28, -len / 2, 0.05, 0.05, len * 1.1, C.yellow, 0, -0.2);
    }
    b.box(0, 0.94, -len - 0.6, 1.4, 0.03, 1.4, C.white, 0, 0);
  }
  // 4 סד גלגל (טריז צהוב)
  if (on('chock')) b.box(0, 0, 0, 0.5, 0.18, 0.3, C.yellow);
  // 5 קונוס כתום עם פס לבן
  if (on('cone')) { b.box(0, 0, 0, 0.42, 0.04, 0.42, C.orange); b.box(0, 0.04, 0, 0.28, 0.32, 0.28, C.orange); b.box(0, 0.36, 0, 0.18, 0.12, 0.18, C.white); b.box(0, 0.48, 0, 0.1, 0.2, 0.1, C.orange); }
  // 6 צינור (גליל באורך 1 לאורך ‎-Z, נמתח במטריצה)
  if (on('hose')) b.cyl(0, 0, -0.5, 0.06, 1, 'z', '#1b1e21', 5, false);
  // 7 מקל מכוון כתום (באורך 0.5 לאורך ‎-Y)
  if (on('wand')) b.box(0, -0.5, 0, 0.06, 0.5, 0.06, '#ff8a1e');
  // 8 עגלת מזוודות: משטח אפור, דפנות, גג כחול על עמודים, מוט גרירה
  if (on('cart')) {
    const { L, W } = VEH.cart;
    b.box(0, 0.42, 0, W, 0.14, L, C.grey);
    for (const sd of [-1, 1]) b.box(sd * (W / 2 - 0.03), 0.56, 0, 0.06, 0.35, L, C.alu);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * (W / 2 - 0.05), 0.56, sz * (L / 2 - 0.05), 0.07, 1.25, 0.07, C.dark);
    b.box(0, 1.81, 0, W + 0.06, 0.06, L + 0.06, C.blue);
    b.box(0, 0.3, -L / 2 - 0.45, 0.1, 0.1, 0.9, C.dark);
    b.wheels(L * 0.8, W * 0.9, 0.2);
  }
  return b.geometry();
}

// ---------- עובדים (גברים באפודים זוהרים; נוסעים — לבוש רגיל) ----------
const PEOPLE_KINDS = ['body', 'arm', 'pax', 'paxarm'];
function buildPeople() {
  const b = new Builder();
  const skin = '#c99673';
  const person = (vest) => {
    for (const sd of [-1, 1]) b.box(sd * 0.11, 0, 0, 0.16, 0.86, 0.2, '#262c35');       // רגליים
    for (const sd of [-1, 1]) b.box(sd * 0.11, 0, -0.04, 0.17, 0.08, 0.28, '#151515');   // נעליים
    if (vest) {
      b.box(0, 0.86, 0, 0.44, 0.6, 0.26, '#f06a1f');                                 // אפוד כתום
      b.box(0, 1.05, 0, 0.45, 0.07, 0.27, '#e9f0f2'); b.box(0, 1.25, 0, 0.45, 0.07, 0.27, '#e9f0f2'); // פסים מחזירי אור
      b.box(0, 0.86, 0, 0.45, 0.06, 0.27, '#e8e23a');
    } else {
      b.box(0, 0.86, 0, 0.44, 0.6, 0.26, '#ffffff');                                 // גוון לפי המופע
    }
    b.box(0, 1.46, 0, 0.16, 0.08, 0.16, skin);                                       // צוואר
    b.box(0, 1.52, 0, 0.23, 0.26, 0.25, skin);                                       // ראש
    if (vest) { for (const sd of [-1, 1]) b.box(sd * 0.13, 1.58, 0, 0.06, 0.13, 0.11, '#e8b92b'); b.box(0, 1.77, 0, 0.27, 0.03, 0.06, '#e8b92b'); } // אוזניות
    else b.box(0, 1.76, 0, 0.17, 0.05, 0.17, '#1d1f24');                             // כיפה
  };
  b.kind = 0; person(true);
  // זרוע: הציר בכתף, יורדת 0.64 מ' (‎-Y)
  b.kind = 1; b.box(0, -0.62, 0, 0.12, 0.62, 0.13, '#f06a1f'); b.box(0, -0.72, 0, 0.1, 0.12, 0.1, skin);
  b.kind = 2; person(false);
  b.kind = 3; b.box(0, -0.62, 0, 0.12, 0.62, 0.13, '#ffffff'); b.box(0, -0.72, 0, 0.1, 0.12, 0.1, skin);
  return b.geometry();
}

function buildBag() {
  const b = new Builder();
  b.kind = 0;
  b.box(0, 0, 0, 0.55, 0.34, 0.4, '#ffffff');
  b.box(0, 0.34, 0, 0.16, 0.05, 0.05, '#dddddd');
  return b.geometry();
}

/** חומר עם בחירת סוג למופע: קודקודים של סוג אחר מתכווצים לנקודה */
let KIT_MAT = null;   // חומר אחד לכל הערכות — תוכנית שיידר אחת
function kitMaterial() {
  if (KIT_MAT) return KIT_MAT;
  const m = KIT_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.08 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aKind;\nattribute float iKind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  if (abs(aKind - iKind) > 0.5) transformed = vec3(0.0);')
      // גוון המופע רק על קודקודים לבנים טהורים (המזוודות, בגדי הנוסעים) — לא על העור, הנעליים וכו'
      .replace('#include <color_vertex>', `vColor = vec4(1.0);
  vColor.rgb *= color.rgb;
  #ifdef USE_INSTANCING_COLOR
    float tint = step(0.8, min(color.r, min(color.g, color.b))) * step(max(color.r, max(color.g, color.b)) - min(color.r, min(color.g, color.b)), 0.02);
    vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, tint);
  #endif`);
  };
  m.customProgramCacheKey = () => 'tc-ground-kit-1';
  m.name = 'ground-kit';
  return m;
}

/** ערכה: InstancedMesh עם תכונת iKind; set(i, kind, matrix, color?) */
export function makeKit(name, geo, kinds, cap) {
  const mat = kitMaterial();
  const iKind = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
  iKind.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iKind', iKind);
  const mesh = new THREE.InstancedMesh(geo, mat, cap);
  mesh.name = 'ground-' + name;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.count = 0;
  mesh.userData.tcShadowSet = true; mesh.castShadow = false; mesh.receiveShadow = true; // (render לא מדליק צל — יש צללים רכים משלנו)
  mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  const K = Object.fromEntries(kinds.map((k, i) => [k, i]));
  let n = 0;
  const _c = new THREE.Color();
  return {
    mesh, K,
    begin() { n = 0; },
    add(kind, m, color) {
      if (n >= cap) return;
      mesh.setMatrixAt(n, m);
      iKind.array[n] = K[kind];
      mesh.setColorAt(n, color ? _c.set(color) : _c.setRGB(1, 1, 1));
      n++;
    },
    end() {
      mesh.count = n; mesh.visible = n > 0;
      if (n) { mesh.instanceMatrix.needsUpdate = true; iKind.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
      // (כמה מופעים בפועל — לדיווח)
      return n;
    },
    count: () => n,
    tris: () => (geo.index ? geo.index.count / 3 : 0) * n,
  };
}

/** צל רך: ריבוע עם מרקם עיגול מטושטש (מצויר בקוד), שקוף */
export function makeShadows(cap) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.38)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2 });
  mat.name = 'ground-shadow';
  const mesh = new THREE.InstancedMesh(geo, mat, cap);
  mesh.name = 'ground-shadows'; mesh.userData.tcShadowSet = true; mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.count = 0; mesh.renderOrder = 1;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  let n = 0;
  return {
    mesh, begin() { n = 0; },
    add(m) { if (n < cap) mesh.setMatrixAt(n++, m); },
    end() { mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = true; return n; },
    count: () => n,
  };
}

export function buildKits() {
  return {
    vehS: makeKit('vehS', buildVehicles(VEH_S), VEH_S, 64),
    vehL: makeKit('vehL', buildVehicles(VEH_L), VEH_L, 40),
    big: makeKit('big', buildParts(BIG), BIG, 80),
    small: makeKit('small', buildParts(SMALL), SMALL, 360),
    people: makeKit('people', buildPeople(), PEOPLE_KINDS, 260),
    bags: makeKit('bags', buildBag(), ['bag'], 700),
    shadows: makeShadows(220),
  };
}
