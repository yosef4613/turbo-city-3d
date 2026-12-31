// העצים — בנויים בקוד (בלי מודלים ובלי קובצי תמונה): דקל, דולב, אלון, זית, אורן הצנובר, ברוש, פיקוס, אקליפטוס.
// (r4-gfx-nature) הכתר: כמה גושי עלים נפרדים עם ענפים אליהם — ליבה אטומה עם מרקם עלים + "כרטיסי עלים" (מסכה שמצוירת
// בקנבס בזמן הטעינה, alpha-test). ההצללה אפויה בצבעי הקודקוד. כפות הדקל — רצועות עם ציור עלעלים.
// לכל סוג: LOD0 (קרוב) ו-LOD1 (בינוני). צבעי קודקוד (כולל הצללה עצמית), aSway (0 בגזע → 1 בקצות) לרוח,
// ונורמלים "כדוריים" לעלווה — הצללה רכה כמו של כתר אמיתי.
import * as THREE from 'three';
import { createNoise3D } from 'simplex-noise';

// שני האחרונים לא מופיעים ב-world.json: vegetation.js בוחר אותם לפי המקום (פיקוס — במקום חלק מהדולבים, אקליפטוס — מהאלונים)
export const TREE_TYPES = ['palm', 'plane', 'oak', 'olive', 'pine', 'cypress', 'ficus', 'eucalyptus'];

function mulberry(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const noise3 = createNoise3D(mulberry(7310));
const col = (hex) => new THREE.Color(hex);

// ---------- אטלס העלים (קנבס, 1024×512; 4×2 תאים) ----------
// 0 עלים רחבים · 1 מחטים · 2 כף דקל · 3 אטום (חצי עליון: מרקם עלים מלא לליבת הצמרת; חצי תחתון: לבן — גזעים, סלעים, עץ; בפינה שלו פרח בודד)
// 4 עלים קטנים ומאורכים (זית) · 5 שרשרות תלויות (אקליפטוס) · 6 פרחים · 7 גבעולים מהקרקע (עשב, שיבולים, ירק)
// R = בהירות העלה, G = כיסוי (alpha), B = עלה ירוק עצמאי (לא מקבל את צבע הקודקוד/המופע: העלים שבין הפרחים). רקע שחור אטום — בלי בעיות premultiply במיפמפים.
export const ATLAS_COLS = 4, ATLAS_ROWS = 2;
export const CELL = { BROAD: 0, NEEDLE: 1, PALM: 2, SOLID: 3, SMALL: 4, HANG: 5, FLOWER: 6, BLADES: 7 };
// נקודה בתא: u,v ב-0..1 (v=0 — תחתית התא)
export const cellUV = (k, u, v) => ({ x: ((k % ATLAS_COLS) + u) / ATLAS_COLS, y: 1 - (Math.floor(k / ATLAS_COLS) + 1 - v) / ATLAS_ROWS });
const OP = cellUV(CELL.SOLID, 0.6, 0.25);
// (r7-look) קליפת גזע בחצי התחתון של התא האטום: 1 — חריצים לאורך (עצים), 2 — טבעות של בסיסי כפות (דקל). [u0, u1], בגובה 0.02–0.48
const BARK = [null, [0.012, 0.272], [0.30, 0.42]];
export const UV_OPAQUE = [OP.x, OP.y];
// פרח בודד (4 פינות נגד כיוון השעון)
export const UV_BLOOM = [cellUV(CELL.SOLID, 0.765, 0.015), cellUV(CELL.SOLID, 0.985, 0.015), cellUV(CELL.SOLID, 0.985, 0.235), cellUV(CELL.SOLID, 0.765, 0.235)];
// (r8-beauty) שיבולת פרחים (תורמוס), בפינה פנויה של אותו תא: 4 פינות נגד כיוון השעון
export const UV_SPIKE = [cellUV(CELL.SOLID, 0.746, 0.276), cellUV(CELL.SOLID, 0.848, 0.276), cellUV(CELL.SOLID, 0.848, 0.490), cellUV(CELL.SOLID, 0.746, 0.490)];
export function createLeafAtlas() {
  let cv = null;
  const W = 1024, H = 512, C = 256;
  if (typeof document !== 'undefined') cv = document.createElement('canvas');
  else if (typeof OffscreenCanvas !== 'undefined') cv = new OffscreenCanvas(W, H);
  if (!cv) return null;
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  if (!g) return null;
  const rnd = mulberry(77);
  // רקע: R בינוני (כדי שלא יהיו שוליים כהים בסינון), G = 0 (שקוף)
  g.fillStyle = 'rgb(185,0,0)'; g.fillRect(0, 0, W, H);
  const fill = (r, b = 0) => `rgb(${Math.max(0, Math.min(255, Math.round(r)))},255,${b})`;
  const cell = (k, fn) => { g.save(); g.beginPath(); g.rect((k % 4) * C, Math.floor(k / 4) * C, C, C); g.clip(); g.translate((k % 4) * C, Math.floor(k / 4) * C); fn(); g.restore(); };
  // עלה: אליפסה מחודדת לאורך ציר x, עם חצי בהיר וחצי כהה (קיפול העלה)
  const leaf = (x, y, a, L, w, b, own = 0) => {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = fill(b, own); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.45, -w, L, 0); g.quadraticCurveTo(L * 0.45, w, 0, 0); g.fill();
    g.fillStyle = fill(b * 0.8, own); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.45, w, L, 0); g.closePath(); g.fill();
    g.restore();
  };
  // ענף קטן מהמרכז החוצה עם עלים משני הצדדים; הפנימיים כהים, החיצוניים בהירים → נפח בתוך הכרטיס
  const twigs = (n, R, L, w, per, spread, own = 0) => {
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < n; i++) {
      const a = (i + rnd() * 0.8) / n * Math.PI * 2 + pass, r1 = R * (0.62 + rnd() * 0.38) * (pass === 0 ? 1 : pass === 1 ? 0.8 : 0.55);
      const bend = (rnd() - 0.5) * 0.7;
      for (let k = 1; k <= per; k++) {
        const t = k / per, aa = a + bend * t, x = 128 + Math.cos(aa) * r1 * t, y = 128 + Math.sin(aa) * r1 * t;
        const b = 118 + 92 * t + pass * 16 - ((y - 128) / 128) * 26 + (rnd() - 0.5) * 44;
        for (const s of [-1, 1]) leaf(x, y, aa + s * (spread + rnd() * 0.5), L * (0.75 + rnd() * 0.5), w * (0.8 + rnd() * 0.4), b, own);
      }
    }
  };
  cell(CELL.BROAD, () => twigs(11, 104, 25, 9, 6, 0.75));
  cell(CELL.SMALL, () => twigs(13, 108, 21, 4.6, 8, 0.6));
  // מחטים — צרורות על ענפים
  cell(CELL.NEEDLE, () => {
    g.lineCap = 'round';
    for (let c = 0; c < 44; c++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 92, cx = 128 + Math.cos(a) * rr, cy = 128 + Math.sin(a) * rr;
      const base = 110 + (rr / 92) * 70 - ((cy - 128) / 128) * 30;
      for (let k = 0; k < 15; k++) {
        const b = a + (rnd() - 0.5) * 3.4, L = 14 + rnd() * 17;
        g.strokeStyle = fill(base + rnd() * 75); g.lineWidth = 2 + rnd() * 1.4;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(b) * L, cy + Math.sin(b) * L); g.stroke();
      }
    }
  });
  // כף דקל — ציר מרכזי ועלעלים משני הצדדים (למטה = הבסיס)
  cell(CELL.PALM, () => {
    // (r8-beauty) עלעלים מחודדים ונפרדים, עם רווחים שרואים דרכם שמיים וקצה משונן — לפני כן הם התאחדו ללוח אחד
    for (let y = 250; y > 10; y -= 13) {
      const t = (256 - y) / 256;
      const L = 118 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.06)), 0.6);
      for (const s of [-1, 1]) {
        const l = L * (0.84 + rnd() * 0.16), ty = y - 40 - rnd() * 14, x = 128 + s * l, mx = 128 + s * l * 0.62, w = 8;
        g.fillStyle = fill(150 + rnd() * 95); g.beginPath(); g.moveTo(128, y - w); g.quadraticCurveTo(mx, y - 15 - w, x, ty); g.quadraticCurveTo(mx, y - 15 + w * 1.3, 128, y + w); g.fill();
      }
    }
    g.strokeStyle = fill(215); g.lineWidth = 6; g.beginPath(); g.moveTo(128, 256); g.lineTo(128, 6); g.stroke();
  });
  // אטום: למעלה מרקם עלים (ליבת הצמרת), למטה לבן
  cell(CELL.SOLID, () => {
    g.fillStyle = fill(120); g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 620; i++) leaf(rnd() * 256, rnd() * 122, rnd() * 6.28, 14 + rnd() * 9, 5 + rnd() * 2.5, 105 + rnd() * 120);
    g.fillStyle = 'rgb(255,255,0)'; g.fillRect(0, 128, 256, 128);
    // קליפה: לוחות עם חריצים כהים מתפתלים, שפה בהירה ליד כל חריץ, וסדקי רוחב קצרים
    g.save(); g.beginPath(); g.rect(0, 128, 74, 128); g.clip();
    for (let i = 0; i < 420; i++) { g.fillStyle = fill(205 + rnd() * 50); g.fillRect(rnd() * 74, 126 + rnd() * 130, 1.2 + rnd() * 2.4, 5 + rnd() * 22); }
    for (let i = 0; i < 15; i++) {
      const x0 = i * 5.1 + rnd() * 3, y0 = 122 + rnd() * 90, L = 30 + rnd() * 90;
      for (const [dx, b, w] of [[1.6, 255, 1.3], [0, 88 + rnd() * 50, 1.5 + rnd() * 1.5]]) {
        g.strokeStyle = fill(b); g.lineWidth = w; g.beginPath(); g.moveTo(x0 + dx, y0);
        for (let t = 8; t <= L; t += 8) g.lineTo(x0 + dx + Math.sin((y0 + t) * 0.13 + i * 2) * 2.4, y0 + t);
        g.stroke();
      }
    }
    for (let i = 0; i < 26; i++) { g.fillStyle = fill(120 + rnd() * 50); g.fillRect(rnd() * 74, 128 + rnd() * 126, 3 + rnd() * 6, 1.2); }
    g.restore();
    // דקל: 9 טבעות, כל אחת בהירה למעלה וכהה מתחת לשפה, עם סיבים
    for (let k = 0; k < 9; k++) for (let j = 0; j < 14; j++) {
      const t = j / 13; g.fillStyle = fill((j > 11 ? 92 : 250 - 95 * t) + (rnd() - 0.5) * 12);
      g.fillRect(74, 128 + (k * 14.3) + j * 1.03, 36, 1.4);
    }
    for (let i = 0; i < 90; i++) { g.fillStyle = fill(120 + rnd() * 120); g.fillRect(74 + rnd() * 35, 128 + rnd() * 124, 1, 3 + rnd() * 5); }
    // שיבולת: דורים של פרחים קטנים סביב גבעול, רחבה למטה ומחודדת בקצה — UV_SPIKE
    g.fillStyle = 'rgb(200,0,0)'; g.fillRect(186, 128, 38, 60);
    g.fillStyle = fill(120); g.fillRect(202.6, 140, 2.8, 48);
    for (let k = 0; k < 8; k++) {
      const y = 168 - k * 4.7, w = 10.5 * (1 - k / 9.4);
      for (const [dx, b] of [[-0.8, 175], [0.8, 200], [-0.3, 235], [0.35, 255]]) { g.fillStyle = fill(b - 22 * (k % 2)); g.beginPath(); g.ellipse(204 + dx * w, y + Math.abs(dx) * 1.6, 1.2 + w * 0.27, 1.9, dx * 0.6, 0, 6.3); g.fill(); }
    }
    // הפינה הימנית התחתונה (64×64): פרח בודד — UV_BLOOM
    g.fillStyle = 'rgb(200,0,0)'; g.fillRect(188, 188, 68, 68);
    for (let k = 0; k < 7; k++) { const b = (k / 7) * 6.283; g.save(); g.translate(224, 224); g.rotate(b); g.fillStyle = fill(k % 2 ? 250 : 215); g.beginPath(); g.ellipse(17, 0, 13, 8, 0, 0, 6.3); g.fill(); g.restore(); }
    g.fillStyle = fill(95); g.beginPath(); g.arc(224, 224, 7, 0, 6.3); g.fill();
  });
  // אקליפטוס — שרשרות עלים מוארכים שתלויות כלפי מטה
  cell(CELL.HANG, () => {
    for (let i = 0; i < 26; i++) {
      const x0 = 26 + rnd() * 204, top = 10 + Math.abs(x0 - 128) * 0.5 + rnd() * 26, len = 120 + rnd() * 90, sw = (rnd() - 0.5) * 36;
      for (let k = 0; k < 11; k++) {
        const t = k / 11, x = x0 + sw * t * t, y = top + len * t;
        if (y > 236) break;
        leaf(x, y, Math.PI / 2 + (k % 2 ? 0.5 : -0.5) + (rnd() - 0.5) * 0.4, 25 + rnd() * 9, 4.4, 215 - t * 70 + (rnd() - 0.5) * 50);
      }
    }
  });
  // פרחים על ענפים: העלים מסומנים בערוץ B (= "ירוק עצמאי" בשיידר), ורק עלי הכותרת מקבלים את צבע המופע
  cell(CELL.FLOWER, () => {
    twigs(12, 112, 24, 8.5, 7, 0.8, 255);
    for (let i = 0; i < 30; i++) {
      const a = i * 2.399963, r = Math.sqrt((i + 0.5) / 30) * 104, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, q = 8 + rnd() * 4, t = rnd() * 6.28;
      for (let k = 0; k < 5; k++) { const b = k * 1.257 + t; g.fillStyle = fill(k % 2 ? 250 : 220); g.beginPath(); g.ellipse(x + Math.cos(b) * q * 0.72, y + Math.sin(b) * q * 0.72, q * 0.62, q * 0.44, b, 0, 6.3); g.fill(); }
      g.fillStyle = fill(120); g.beginPath(); g.arc(x, y, q * 0.26, 0, 6.3); g.fill();
    }
  });
  // גבעולים מהקרקע (v=0 בתחתית)
  cell(CELL.BLADES, () => {
    for (let i = 0; i < 74; i++) {
      const x = 14 + rnd() * 228, h = 110 + rnd() * 130, l = (rnd() - 0.5) * 60, w = 3 + rnd() * 2.6;
      g.fillStyle = fill(130 + rnd() * 125);
      g.beginPath(); g.moveTo(x - w, 256); g.quadraticCurveTo(x - w + l * 0.3, 256 - h * 0.6, x + l, 256 - h); g.quadraticCurveTo(x + w + l * 0.3, 256 - h * 0.6, x + w, 256); g.fill();
    }
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapNearestFilter;
  return tex;
}

// צובר משולשים (לא ממופתח) → BufferGeometry עם position, normal, color, uv, aSway
const UVO = { x: UV_OPAQUE[0], y: UV_OPAQUE[1] };
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = []; this.u = []; }
  tri(a, b, c, na, nb, nc, ca, cb, cc, sa, sb, sc, ua = UVO, ub = UVO, uc = UVO) {
    this.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    this.n.push(na.x, na.y, na.z, nb.x, nb.y, nb.z, nc.x, nc.y, nc.z);
    this.c.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    this.s.push(sa, sb, sc);
    this.u.push(ua.x, ua.y, ub.x, ub.y, uc.x, uc.y);
  }
  // צינור לאורך מסלול: path [Vector3], radii [r], radial — צלעות. colorFn(p, t) → Color, swayFn(p, t)
  // skin — קליפה מהאטלס (BARK); מתהפכת בחצי ההיקף ובכל מקטע, ולכן בלי תפר
  tube(path, radii, radial, colorFn, swayFn, capTop = false, skin = 0) {
    const Q = BARK[skin], at = (i, k) => (Q ? cellUV(CELL.SOLID, Q[0] + (Q[1] - Q[0]) * (1 - Math.abs((2 * k) / radial - 1)), i & 1 ? 0.475 : 0.025) : UVO);
    const rings = [];
    for (let i = 0; i < path.length; i++) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
      const t = new THREE.Vector3().subVectors(b, a).normalize();
      const ref = Math.abs(t.y) < 0.95 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const u = new THREE.Vector3().crossVectors(t, ref).normalize();
      const v = new THREE.Vector3().crossVectors(t, u).normalize();
      const ring = [];
      for (let k = 0; k < radial; k++) {
        const ang = (k / radial) * Math.PI * 2;
        const nrm = u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(v, Math.sin(ang));
        ring.push({ p: path[i].clone().addScaledVector(nrm, radii[i]), n: nrm });
      }
      rings.push(ring);
    }
    const L = path.length - 1;
    for (let i = 0; i < L; i++) for (let k = 0; k < radial; k++) {
      const a = rings[i][k], b = rings[i][(k + 1) % radial], c = rings[i + 1][k], d = rings[i + 1][(k + 1) % radial];
      const ta = i / L, tb = (i + 1) / L;
      const ca = colorFn(a.p, ta), cb = colorFn(b.p, ta), cc = colorFn(c.p, tb), cd = colorFn(d.p, tb);
      const sa = swayFn(a.p, ta), sb = swayFn(b.p, ta), sc = swayFn(c.p, tb), sd = swayFn(d.p, tb);
      this.tri(a.p, c.p, b.p, a.n, c.n, b.n, ca, cc, cb, sa, sc, sb, at(i, k), at(i + 1, k), at(i, k + 1));
      this.tri(b.p, c.p, d.p, b.n, c.n, d.n, cb, cc, cd, sb, sc, sd, at(i, k + 1), at(i + 1, k), at(i + 1, k + 1));
    }
    if (capTop) {
      const top = path[L], r = rings[L], up = new THREE.Vector3(0, 1, 0), ct = colorFn(top, 1), st = swayFn(top, 1);
      for (let k = 0; k < radial; k++) this.tri(r[k].p, r[(k + 1) % radial].p, top, up, up, up, ct, ct, ct, st, st, st);
    }
  }
  // גוש: איקוסהדרון מעוות ברעש, נורמל כדורי סביב crown, צבע לפי colorFn
  blob(center, scale, detail, opts) {
    const g = new THREE.IcosahedronGeometry(1, detail);
    const pos = g.attributes.position;
    const { crown, amp = 0.22, freq = 1.3, colorFn, sway = 1, seed = 0, sphereK = 0.75 } = opts;
    const P = [], N = [];
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(pos, i);
      const nd = noise3(v.x * freq + seed, v.y * freq + seed * 0.7, v.z * freq - seed);
      v.multiplyScalar(1 + amp * nd);
      v.multiply(scale).add(center);
      P.push(v);
    }
    for (let i = 0; i < P.length; i += 3) {
      const fn = new THREE.Vector3().subVectors(P[i + 1], P[i]).cross(new THREE.Vector3().subVectors(P[i + 2], P[i])).normalize();
      for (let k = 0; k < 3; k++) {
        const sph = new THREE.Vector3().subVectors(P[i + k], crown);
        sph.y *= 1.4;
        sph.normalize();
        N.push(sph.multiplyScalar(sphereK).addScaledVector(fn, 1 - sphereK).normalize());
      }
    }
    for (let i = 0; i < P.length; i += 3) {
      const c0 = colorFn(P[i]), c1 = colorFn(P[i + 1]), c2 = colorFn(P[i + 2]);
      this.tri(P[i], P[i + 1], P[i + 2], N[i], N[i + 1], N[i + 2], c0, c1, c2, sway, sway, sway);
    }
    g.dispose();
  }
  // כרטיסי עלים על פני אליפסואיד: count, size (צלע מלאה), cell (0 עלים / 1 מחטים), upBias — נטייה לאופקי
  cards(center, scale, count, opts) {
    const { crown, colorFn, sway = 1, size = 1.5, cell = 0, seed = 1, upBias = 0, sphereK = 0.8 } = opts;
    const rnd = mulberry(seed * 7919 + 13);
    for (let i = 0; i < count; i++) {
      // נקודה על הספרה (פיזור אחיד בערך — ספירלת פיבונאצ'י עם רעש)
      const k = (i + 0.5) / count;
      const phi = Math.acos(1 - 2 * k), th = i * 2.399963 + rnd() * 0.8;
      const d = new THREE.Vector3(Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th));
      if (d.y < -0.6) d.y = -0.6 + rnd() * 0.2; // פחות כרטיסים מתחת
      d.normalize();
      const p = d.clone().multiply(scale).multiplyScalar(0.8 + rnd() * 0.25).add(center);
      // נורמל הכרטיס: כלפי חוץ, מוטה אקראית (ולמעלה ב-upBias)
      const nrm = d.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5 + upBias, rnd() - 0.5).multiplyScalar(0.9)).normalize();
      const ref = Math.abs(nrm.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const t1 = new THREE.Vector3().crossVectors(nrm, ref).normalize();
      const t2 = new THREE.Vector3().crossVectors(nrm, t1).normalize();
      const rot = rnd() * Math.PI * 2, cr = Math.cos(rot), sr = Math.sin(rot);
      const a1 = t1.clone().multiplyScalar(cr).addScaledVector(t2, sr), a2 = t1.clone().multiplyScalar(-sr).addScaledVector(t2, cr);
      const h = size * (0.8 + rnd() * 0.4) / 2;
      const q = [p.clone().addScaledVector(a1, -h).addScaledVector(a2, -h), p.clone().addScaledVector(a1, h).addScaledVector(a2, -h), p.clone().addScaledVector(a1, h).addScaledVector(a2, h), p.clone().addScaledVector(a1, -h).addScaledVector(a2, h)];
      const uv = [cellUV(cell, 0.02, 0.02), cellUV(cell, 0.98, 0.02), cellUV(cell, 0.98, 0.98), cellUV(cell, 0.02, 0.98)];
      const ns = q.map((v) => { const s = new THREE.Vector3().subVectors(v, crown); s.y *= 1.4; return s.normalize().multiplyScalar(sphereK).addScaledVector(nrm, 1 - sphereK).normalize(); });
      const cs = q.map((v) => colorFn(v));
      this.tri(q[0], q[1], q[2], ns[0], ns[1], ns[2], cs[0], cs[1], cs[2], sway, sway, sway, uv[0], uv[1], uv[2]);
      this.tri(q[0], q[2], q[3], ns[0], ns[2], ns[3], cs[0], cs[2], cs[3], sway, sway, sway, uv[0], uv[2], uv[3]);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.s, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
function trunkTone(base, y1, stripe = 0) {
  const tmp = new THREE.Color();
  return (p) => {
    const t = clamp01(p.y / y1);
    // כהה ליד הקרקע (צל מגע) ומתחת לצמרת
    let k = (0.62 + 0.38 * clamp01(p.y / 0.9)) * (1 - 0.35 * clamp01((t - 0.6) / 0.4));
    if (stripe) k *= 0.84 + 0.16 * Math.sin(p.y * stripe);
    return tmp.copy(base).multiplyScalar(k * (0.94 + 0.14 * noise3(p.x * 3, p.y * 1.4, p.z * 3))).clone();
  };
}
const swayTrunk = (H, k = 0.15) => (p) => clamp01(p.y / H) ** 2 * k;
const curvePath = (pts, n) => new THREE.CatmullRomCurve3(pts).getPoints(n);

// ---------- צמרת מגושי עלים ----------
// כל גוש: ליבה אטומה וכהה עם מרקם עלים (סותמת את האור מאחור) + כרטיסי עלים בהירים סביבה. ההצללה אפויה בצבע:
// לפי הגובה בתוך הגוש (תחתית כהה), העומק בתוך הצמרת כולה (פנים כהה), והגובה בעץ. הנורמל = גוש + כתר + כלפי מעלה —
// כך שהצד שרחוק מהשמש לא נצבע שחור, והעץ הקרוב נראה כמו ה-billboard הרחוק.
function clump(b, c, s, o) {
  const { crown, crownR, y0, y1, leaf, tip, cell, cards, size, seed, dark = 0.45, sway = 0.8, upBias = 0, hang = false, core = true, upN = 0.55 } = o;
  const base = col(leaf), light = col(tip), tmp = new THREE.Color();
  const shade = (p, k) => {
    const tl = clamp01((p.y - (c.y - s.y)) / (2 * s.y));
    const dep = clamp01(V((p.x - crown.x) / crownR.x, (p.y - crown.y) / crownR.y, (p.z - crown.z) / crownR.z).length());
    const th = clamp01((p.y - y0) / (y1 - y0));
    const ao = dark + (1 - dark) * (0.45 * tl + 0.3 * dep * dep + 0.25 * th);
    const n = 1 + noise3(p.x * 0.8 + seed, p.y * 0.8, p.z * 0.8) * 0.12;
    return tmp.copy(base).lerp(light, clamp01(tl * 0.65 + th * 0.35 - 0.12)).multiplyScalar(ao * n * k).clone();
  };
  const nrm = (p) => {
    const a = V((p.x - c.x) / s.x, (p.y - c.y) / s.y, (p.z - c.z) / s.z).normalize();
    const d = V(p.x - crown.x, (p.y - crown.y) * 1.3, p.z - crown.z).normalize();
    return a.multiplyScalar(0.55).addScaledVector(d, 0.45).addScaledVector(UP, upN).normalize();
  };
  if (core) {
    const g = new THREE.IcosahedronGeometry(1, 0), pos = g.attributes.position, P = [];
    for (let i = 0; i < pos.count; i++) {
      const v = V(0, 0, 0).fromBufferAttribute(pos, i);
      v.multiplyScalar(0.74 * (1 + 0.24 * noise3(v.x * 1.3 + seed, v.y * 1.3, v.z * 1.3 - seed)));
      P.push(v.multiply(s).add(c));
    }
    const rnd = mulberry(seed * 991 + 7);
    for (let i = 0; i < P.length; i += 3) {
      const u = rnd() * 0.6 + 0.04, w = 0.54 + rnd() * 0.06, q = 0.34;
      b.tri(P[i], P[i + 1], P[i + 2], nrm(P[i]), nrm(P[i + 1]), nrm(P[i + 2]), shade(P[i], 0.72), shade(P[i + 1], 0.72), shade(P[i + 2], 0.72), sway, sway, sway,
        cellUV(CELL.SOLID, u, w), cellUV(CELL.SOLID, u + q, w), cellUV(CELL.SOLID, u + q * 0.5, w + q));
    }
    g.dispose();
  }
  const rnd = mulberry(seed * 7919 + 13);
  for (let i = 0; i < cards; i++) {
    const phi = Math.acos(1 - 2 * (i + 0.5) / cards), th = i * 2.399963 + rnd() * 0.8 + seed;
    const d = V(Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th));
    if (d.y < -0.55) d.y = -0.55 + rnd() * 0.25;
    d.normalize();
    const p = d.clone().multiply(s).multiplyScalar(0.74 + rnd() * 0.24).add(c);
    const h = size * (0.82 + rnd() * 0.4) / 2;
    let a1, a2;
    if (hang) { // כרטיס אנכי: למעלה = למעלה (שרשרות תלויות)
      const a = th + (rnd() - 0.5) * 1.6;
      a1 = V(-Math.sin(a), 0, Math.cos(a)); a2 = V(Math.cos(a) * 0.12, 1, Math.sin(a) * 0.12);
    } else {
      const n = d.clone().add(V(rnd() - 0.5, rnd() - 0.5 + upBias, rnd() - 0.5).multiplyScalar(1.0)).normalize();
      const ref = Math.abs(n.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0);
      const t1 = V(0, 0, 0).crossVectors(n, ref).normalize(), t2 = V(0, 0, 0).crossVectors(n, t1).normalize();
      const r = rnd() * Math.PI * 2;
      a1 = t1.clone().multiplyScalar(Math.cos(r)).addScaledVector(t2, Math.sin(r)); a2 = t1.clone().multiplyScalar(-Math.sin(r)).addScaledVector(t2, Math.cos(r));
    }
    const q = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, y]) => p.clone().addScaledVector(a1, x).addScaledVector(a2, y));
    const uv = [cellUV(cell, 0.02, 0.02), cellUV(cell, 0.98, 0.02), cellUV(cell, 0.98, 0.98), cellUV(cell, 0.02, 0.98)];
    const N = q.map(nrm), K = q.map((v) => shade(v, 1.06));
    b.tri(q[0], q[1], q[2], N[0], N[1], N[2], K[0], K[1], K[2], sway, sway, sway, uv[0], uv[1], uv[2]);
    b.tri(q[0], q[2], q[3], N[0], N[2], N[3], K[0], K[2], K[3], sway, sway, sway, uv[0], uv[2], uv[3]);
  }
}

// עץ: גזע (אחד או כמה), ענפים אל הגושים, וגושים. ‏LOD1 — ‏lod1: רשימת גושים גדולים בלי ענפים
function clumpTree(lod, o) {
  const b = new Builder();
  const { trunks, bark, H, y1, R, clumps, lod1, crown, crownR, branchR = 0.12, stripe = 0, barkFn = null } = o;
  const bt = barkFn || trunkTone(col(bark), H, stripe), bc = lod ? bt : (p, t) => bt(p, t).multiplyScalar(1.16);   // פיצוי על המרקם (ממוצע 0.86)
  trunks.forEach((t, k) => {
    if (lod && k) return;
    const path = curvePath(t.pts.map((p) => V(...p)), lod ? 1 : t.segs || 4);
    b.tube(path, path.map((p, i) => { const u = i / (path.length - 1); return t.r * (1 - (t.taper ?? 0.45) * u) * (1 + (t.flare ?? 0.5) * Math.max(0, 1 - u * 5)); }), lod ? 4 : t.sides || 6, bc, swayTrunk(H, 0.05), false, lod ? 0 : 1);
  });
  const list = lod ? lod1 : clumps;
  if (!lod) for (const q of clumps) {
    if (!q.from) continue;
    const a = V(...q.from), e = V(...q.c); e.y -= q.s[1] * 0.25;
    const m = a.clone().lerp(e, 0.5); m.y += q.sag ?? -0.25;
    b.tube([a, m, e], [branchR * 1.25, branchR, branchR * 0.45], 4, bc, swayTrunk(H, 0.15), false, 1);
  }
  // נורמל הגזע והענפים מעט כלפי מעלה — אור שמיים גם בצד המוצל (לא "פס שחור")
  for (let i = 0; i < b.n.length; i += 3) { const l = Math.hypot(b.n[i], b.n[i + 1] + 0.55, b.n[i + 2]) || 1; b.n[i] /= l; b.n[i + 1] = (b.n[i + 1] + 0.55) / l; b.n[i + 2] /= l; }
  list.forEach((q, i) => clump(b, V(...q.c), V(...q.s), {
    crown: V(...crown), crownR: V(...crownR), y0: o.y0, y1, leaf: q.leaf || o.leaf, tip: q.tip || o.tip, cell: o.cell, dark: o.dark, upBias: o.upBias, hang: o.hang, upN: o.upN,
    cards: lod ? q.n || 9 : q.n || o.n || 10, size: (q.s[0] + q.s[1] + q.s[2]) / 3 * (lod ? 1.7 : o.size || 1.5), seed: i * 3 + 1 + lod * 40 + (o.seed || 0), core: o.core !== false || !!lod,
    sway: 0.55 + 0.45 * clamp01((q.c[1] - o.y0) / (y1 - o.y0)),
  }));
  return { geo: b.geometry(), H: y1 + 0.5, R };
}

// ---------- הסוגים ----------
function palm(lod) {
  const b = new Builder();
  const H = 9.4, lean = 0.75;
  const path = curvePath([V(0, -0.3, 0), V(lean * 0.12, H * 0.35, 0), V(lean * 0.55, H * 0.7, 0), V(lean, H, 0)], lod ? 2 : 8);
  // הגזע: טבעות של בסיסי כפות (פסים), מתרחב למטה
  const ring = trunkTone(col('#C9B08A'), H * 1.5);
  b.tube(path, path.map((p) => 0.25 - 0.07 * Math.min(1, p.y / H) + 0.16 * Math.max(0, 1 - p.y / 0.8)), lod ? 4 : lod ? 4 : 7, ring, swayTrunk(H, 0.12), false, lod ? 0 : 2);
  const top = V(lean, H, 0);
  if (!lod) b.tube([V(lean, H - 1.1, 0), V(lean, H - 0.35, 0), V(lean, H + 0.25, 0)], [0.22, 0.42, 0.14], 7, (p) => col('#7A6038').multiplyScalar(0.7 + 0.4 * clamp01((p.y - H + 1.1) / 1.3)), () => 0.15, true);
  const fronds = lod ? 9 : 19, segs = lod ? 2 : 4;
  const rnd = mulberry(91);
  const young = col('#8BA65A'), old = col('#557C42'), dead = col('#A98B52');

  for (let f = 0; f < fronds; f++) {
    const az = f * 2.399963 + rnd() * 0.25;
    const u = f / (fronds - 1); // 0 — צעירות, זקופות; 1 — ישנות, תלויות
    const dry = !lod && f >= fronds - 3;
    const el = dry ? -0.75 : 1.05 - u * 1.35, L = (dry ? 2.3 : 3.5 + rnd() * 0.7) * (0.8 + 0.25 * Math.sin(u * 3.14)), droop = dry ? 0.6 : 1.5 + u * 1.3;
    const dir = V(Math.cos(az), 0, Math.sin(az)), side = V(-Math.sin(az), 0, Math.cos(az));
    const pt = (t) => top.clone().addScaledVector(dir, L * t * Math.cos(el) + 0.12).add(V(0, L * t * Math.sin(el) - droop * t * t, 0));
    const rows = [];
    for (let s = 0; s <= segs; s++) {
      const t = s / segs, c = pt(t), w = 0.86 * (1 - 0.2 * t);
      const cc = (dry ? dead.clone() : young.clone().lerp(old, clamp01(u * 0.9 + 0.1 - t * 0.15))).multiplyScalar((0.62 + 0.42 * t) * (1.06 - 0.3 * u) + rnd() * 0.05);
      rows.push({ c: c.clone().add(V(0, 0.16 * w, 0)), l: c.clone().addScaledVector(side, w).add(V(0, -0.3 * w, 0)), r: c.clone().addScaledVector(side, -w).add(V(0, -0.3 * w, 0)), col: cc, s: 0.2 + 0.8 * t, v: 0.02 + t * 0.96 });
    }
    const n0 = (sg) => side.clone().multiplyScalar(0.3 * sg).add(UP).addScaledVector(dir, 0.25).normalize();
    const nl = n0(1), nr = n0(-1);
    const U = (x, v) => cellUV(CELL.PALM, x, v);
    for (let s = 0; s < segs; s++) {
      const A = rows[s], B = rows[s + 1];
      b.tri(A.c, A.l, B.c, nl, nl, nl, A.col, A.col, B.col, A.s, A.s, B.s, U(0.5, A.v), U(0.02, A.v), U(0.5, B.v));
      b.tri(A.l, B.l, B.c, nl, nl, nl, A.col, B.col, B.col, A.s, B.s, B.s, U(0.02, A.v), U(0.02, B.v), U(0.5, B.v));
      b.tri(A.c, B.c, A.r, nr, nr, nr, A.col, B.col, A.col, A.s, B.s, A.s, U(0.5, A.v), U(0.5, B.v), U(0.98, A.v));
      b.tri(A.r, B.c, B.r, nr, nr, nr, A.col, B.col, B.col, A.s, B.s, B.s, U(0.98, A.v), U(0.5, B.v), U(0.98, B.v));
    }
  }

  return { geo: b.geometry(), H: H + 2.6, R: 4.6 };
}

function plane(lod) { // דולב — עץ שדרה גבוה: גזע בהיר מנומר, צמרת סגלגלה מכמה "קומות"
  const pale = col('#CFC5AA'), brown = col('#8C8066');
  return clumpTree(lod, {
    H: 5.2, y0: 3.7, y1: 12.4, R: 4.5, crown: [0.1, 7.9, 0], crownR: [3.9, 4.6, 3.9], leaf: '#4F8A33', tip: '#8DB24C', cell: CELL.BROAD, dark: 0.45, n: 11, size: 1.62, bark: '#8F8670',
    barkFn: (p) => (noise3(p.x * 2.4, p.y * 1.5, p.z * 2.4) > 0.05 ? pale : brown).clone().multiplyScalar((0.7 + 0.3 * clamp01(p.y)) * (1 - 0.35 * clamp01((p.y - 3.6) / 2))),
    trunks: [{ pts: [[0, -0.3, 0], [0.08, 2.4, 0.05], [0.18, 4.6, 0], [0.1, 7.2, 0]], r: 0.29, taper: 0.6 }],
    clumps: [
      { c: [0.2, 10.6, 0.1], s: [2.0, 1.7, 2.0] },
      { c: [2.2, 8.5, 0.7], s: [1.9, 1.5, 1.8], from: [0.15, 5.2, 0] }, { c: [-1.9, 8.9, 1.2], s: [1.8, 1.5, 1.8], from: [0.12, 5.6, 0] }, { c: [-0.4, 8.5, -2.1], s: [1.9, 1.5, 1.8], from: [0.12, 5.4, 0] },
      { c: [2.0, 6.2, -1.3], s: [1.7, 1.2, 1.6], from: [0.15, 4.4, 0] }, { c: [-2.2, 6.3, -0.6], s: [1.8, 1.25, 1.7], from: [0.15, 4.5, 0] }, { c: [0.6, 5.9, 2.2], s: [1.8, 1.2, 1.7], from: [0.15, 4.2, 0] },
    ],
    lod1: [{ c: [0.1, 9.6, 0], s: [3.0, 2.5, 3.0], n: 10 }, { c: [0.1, 6.7, 0], s: [3.7, 2.0, 3.7], n: 11 }],
  });
}
function oak(lod) { // אלון — רחב מגובהו, גזע עבה ונמוך, צמרת כיפתית כבדה ולא סימטרית
  return clumpTree(lod, {
    H: 3.4, y0: 1.9, y1: 8.4, R: 5.0, crown: [0, 4.9, 0], crownR: [4.8, 3.3, 4.6], leaf: '#3F6B2A', tip: '#789843', cell: CELL.BROAD, dark: 0.43, n: 10, size: 1.6, bark: '#94826A', branchR: 0.17, seed: 3,
    trunks: [{ pts: [[0, -0.3, 0], [-0.15, 1.1, 0.1], [0.05, 2.3, 0], [0.1, 4.2, 0]], r: 0.44, taper: 0.55, flare: 0.65 }],
    clumps: [
      { c: [0.1, 6.9, 0.1], s: [2.5, 1.5, 2.4] },
      { c: [2.8, 5.2, 0.9], s: [2.0, 1.35, 1.9], from: [0, 2.2, 0] }, { c: [-2.6, 5.5, 1.1], s: [2.1, 1.4, 1.9], from: [0, 2.3, 0] }, { c: [0.6, 5.2, -2.7], s: [2.1, 1.35, 1.9], from: [0, 2.5, 0] },
      { c: [0.9, 4.6, 2.8], s: [1.8, 1.15, 1.7], from: [0, 2.2, 0] }, { c: [-2.4, 4.4, -1.7], s: [1.8, 1.1, 1.7], from: [0, 2.0, 0] }, { c: [3.2, 3.9, -1.4], s: [1.5, 0.95, 1.4], from: [0, 2.0, 0] },
    ],
    lod1: [{ c: [0, 6.0, 0], s: [3.4, 2.1, 3.3], n: 10 }, { c: [0.2, 4.6, 0], s: [4.5, 1.5, 4.3], n: 11 }],
  });
}
function olive(lod) { // זית — גזע מפותל ומפוצל, צמרת כסופה ודלילה בכמה כריות עם רווחים
  return clumpTree(lod, {
    H: 2.6, y0: 1.5, y1: 5.5, R: 3.5, crown: [0.2, 3.5, 0], crownR: [3.1, 2.1, 3.0], leaf: '#66804F', tip: '#BCC99A', cell: CELL.SMALL, dark: 0.51, n: 11, size: 1.75, bark: '#A39578', branchR: 0.12, stripe: 8, seed: 7,
    trunks: [
      { pts: [[0, -0.3, 0], [0.22, 0.6, 0.12], [0.05, 1.3, 0.25], [0.55, 2.5, 0.1]], r: 0.34, taper: 0.5, flare: 0.7, segs: 5 },
      { pts: [[-0.12, -0.3, -0.1], [-0.3, 0.7, -0.05], [-0.2, 1.4, -0.35], [-0.85, 2.5, -0.5]], r: 0.24, taper: 0.5, flare: 0.5 },
    ],
    clumps: [
      { c: [0.4, 4.5, 0.1], s: [1.45, 0.95, 1.4], from: [0.5, 2.4, 0.1] }, { c: [1.9, 3.5, 0.8], s: [1.25, 0.8, 1.2], from: [0.45, 2.2, 0.1] }, { c: [-1.6, 3.8, -0.9], s: [1.35, 0.9, 1.3], from: [-0.8, 2.4, -0.5] },
      { c: [-0.5, 3.3, 1.7], s: [1.2, 0.75, 1.15], from: [0.05, 1.6, 0.2] }, { c: [0.8, 3.2, -1.7], s: [1.2, 0.75, 1.1], from: [-0.2, 1.7, -0.3] },
    ],
    lod1: [{ c: [0.2, 3.9, 0], s: [2.7, 1.5, 2.6], n: 14 }],
  });
}
function pine(lod) { // אורן הצנובר — גזע גבוה אדמדם, ענפים שנפתחים כמו מטרייה, צמרת שטוחה בכמה מדפים
  return clumpTree(lod, {
    H: 8.0, y0: 6.9, y1: 11.4, R: 5.4, crown: [0.8, 8.4, 0], crownR: [4.9, 2.6, 4.8], leaf: '#34602F', tip: '#72953E', cell: CELL.NEEDLE, dark: 0.45, n: 10, size: 1.95, upBias: 1.0, bark: '#B98058', branchR: 0.13, stripe: 5, seed: 11, upN: 0.7,
    trunks: [{ pts: [[0, -0.3, 0], [0.12, 2.6, 0], [0.55, 5.4, 0.1], [0.85, 8.6, 0]], r: 0.33, taper: 0.5, segs: 5 }],
    clumps: [
      { c: [0.8, 10.2, 0], s: [2.6, 0.95, 2.5] },
      { c: [3.4, 9.1, 0.9], s: [2.1, 0.75, 2.0], from: [0.7, 6.6, 0] }, { c: [-1.6, 9.3, 1.2], s: [2.1, 0.75, 2.0], from: [0.68, 6.9, 0] }, { c: [0.5, 9.2, -2.7], s: [2.2, 0.75, 1.9], from: [0.7, 7.1, 0] },
      { c: [1.6, 8.7, 3.0], s: [1.9, 0.65, 1.7], from: [0.7, 6.8, 0] }, { c: [-2.0, 8.2, -1.2], s: [1.5, 0.55, 1.4], from: [0.6, 6.1, 0] },
    ],
    lod1: [{ c: [0.8, 9.5, 0], s: [4.4, 1.15, 4.3], n: 15 }],
  });
}
function ficus(lod) { // פיקוס השדרות — רחב, צפוף וכהה־מבריק, כמה גזעים שזורים ושורשי אוויר; שפת הצמרת נמוכה וישרה
  return clumpTree(lod, {
    H: 3.6, y0: 2.7, y1: 9.2, R: 4.7, crown: [0, 5.4, 0], crownR: [4.5, 3.7, 4.5], leaf: '#2E6330', tip: '#6F9E43', cell: CELL.BROAD, dark: 0.39, n: 10, size: 1.5, bark: '#A0978A', branchR: 0.16, seed: 17,
    trunks: [
      { pts: [[0, -0.3, 0], [0.1, 1.4, 0], [-0.05, 2.6, 0.1], [0, 4.4, 0]], r: 0.42, taper: 0.45, flare: 0.8 },
      { pts: [[0.42, -0.3, 0.3], [0.3, 1.4, 0.2], [0.9, 3.6, 0.6]], r: 0.17, taper: 0.3, flare: 0.3, sides: 4, segs: 3 }, { pts: [[-0.45, -0.3, -0.22], [-0.28, 1.5, -0.16], [-1.0, 3.6, -0.5]], r: 0.18, taper: 0.3, flare: 0.3, sides: 4, segs: 3 },
    ],
    clumps: [
      { c: [0, 7.6, 0], s: [2.4, 1.6, 2.4] },
      { c: [2.5, 5.9, 0.7], s: [1.9, 1.6, 1.8], from: [0, 2.9, 0] }, { c: [-2.3, 6.1, 1.1], s: [1.9, 1.6, 1.8], from: [0, 2.9, 0] }, { c: [0.3, 5.9, -2.5], s: [2.0, 1.6, 1.8], from: [0, 3.0, 0] },
      { c: [0.4, 4.5, 2.7], s: [2.0, 1.25, 1.7] }, { c: [-2.5, 4.4, -1.4], s: [1.9, 1.2, 1.8] }, { c: [2.6, 4.3, -1.4], s: [1.8, 1.2, 1.7] },
    ],
    lod1: [{ c: [0, 6.9, 0], s: [3.4, 2.1, 3.4], n: 10 }, { c: [0, 4.8, 0], s: [4.3, 1.8, 4.3], n: 11 }],
  });
}
function eucalyptus(lod) { // אקליפטוס — גבוה ודק, גזע לבנבן חלק, צרורות עלים תלויים עם אוויר ביניהם
  const pale = col('#DDD5C4'), strip = col('#A98F72');
  return clumpTree(lod, {
    H: 11, y0: 4.6, y1: 15.2, R: 4.2, crown: [0.4, 9.8, 0], crownR: [3.7, 5.6, 3.7], leaf: '#55794A', tip: '#9AAD6E', cell: CELL.HANG, dark: 0.49, n: 14, size: 1.8, core: false, bark: '#CFC6B4', branchR: 0.11, hang: true, seed: 23,
    barkFn: (p) => (noise3(p.x * 2, p.y * 0.7, p.z * 2) > 0.28 ? strip : pale).clone().multiplyScalar(0.68 + 0.32 * clamp01(p.y / 1.4)),
    trunks: [{ pts: [[0, -0.3, 0], [-0.1, 3.4, 0.1], [0.35, 7.6, 0], [0.5, 12.6, 0.1]], r: 0.34, taper: 0.7, segs: 6 }],
    clumps: [
      { c: [0.5, 13.5, 0.1], s: [1.6, 1.6, 1.6] },
      { c: [2.1, 11.3, 0.7], s: [1.5, 1.5, 1.4], from: [0.4, 8.6, 0] }, { c: [-1.3, 11.6, -0.7], s: [1.5, 1.5, 1.4], from: [0.4, 9.0, 0] },
      { c: [0.6, 9.4, -2.1], s: [1.5, 1.5, 1.4], from: [0.25, 6.8, 0] }, { c: [-1.7, 8.6, 1.3], s: [1.6, 1.5, 1.5], from: [0.2, 6.2, 0] }, { c: [2.4, 7.6, 1.5], s: [1.4, 1.35, 1.3], from: [0.1, 5.4, 0] },
    ],
    lod1: [{ c: [0.4, 12.2, 0], s: [2.3, 2.5, 2.3], n: 9 }, { c: [0.3, 8.6, 0], s: [3.0, 2.3, 3.0], n: 10 }],
  });
}
function cypress(lod) { // ברוש — להבה צרה: גוף מחודד עם חריצים אנכיים, וענפים זקופים שפורצים מקו המתאר
  const b = new Builder();
  const H = 11.6, radial = lod ? 5 : 8, rings = lod ? 4 : 7;
  const deep = col('#22482B'), light = col('#5E8A45'), tmp = new THREE.Color();
  b.tube([V(0, -0.3, 0), V(0, 0.9, 0)], [0.2, 0.17], 5, () => col('#6A5644'), () => 0);
  const prof = (t) => 1.2 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)), 0.7) * (1 - 0.5 * t);
  const shade = (y, out) => tmp.copy(deep).lerp(light, clamp01(0.15 + 0.5 * out + 0.35 * (y / H))).multiplyScalar(0.55 + 0.5 * clamp01(y / H * 0.6 + out * 0.4)).clone();
  const ring = (i) => {
    const t = i / rings, y = 0.55 + t * (H - 0.55), out = [];
    for (let k = 0; k < radial; k++) {
      const a = (k / radial) * Math.PI * 2 + t * 0.7, gr = lod ? 0.9 : k % 2 ? 0.98 : 0.74, r = i === rings ? 0.02 : prof(t) * gr;
      const p = V(Math.cos(a) * r, y, Math.sin(a) * r);
      out.push({ p, n: V(Math.cos(a), 0.55, Math.sin(a)).normalize(), c: shade(y, lod ? 0.45 : k % 2 ? 0.6 : 0), s: 0.15 + 0.85 * t, u: cellUV(CELL.SOLID, 0.04 + 0.85 * (k % 2), 0.54 + 0.42 * (i % 2)) });
    }
    return out;
  };
  let A = ring(0);
  for (let i = 1; i <= rings; i++) {
    const B = ring(i);
    for (let k = 0; k < radial; k++) {
      const j = (k + 1) % radial, a = A[k], c = A[j], d = B[k], e = B[j];
      b.tri(a.p, d.p, c.p, a.n, d.n, c.n, a.c, d.c, c.c, a.s, d.s, c.s, a.u, d.u, c.u);
      b.tri(c.p, d.p, e.p, c.n, d.n, e.n, c.c, d.c, e.c, c.s, d.s, e.s, c.u, d.u, e.u);
    }
    A = B;
  }
  if (!lod) { // לשונות זקופות
    const rnd = mulberry(40);
    for (let i = 0; i < 34; i++) {
      const t = 0.03 + 0.9 * (i / 34), y = 0.5 + t * (H - 1.2), a = i * 2.399963, r = prof(t) * 0.78, w = 0.42 + rnd() * 0.18, h = 1.5 + rnd() * 0.6;
      const o = V(Math.cos(a), 0, Math.sin(a)), sd = V(-Math.sin(a), 0, Math.cos(a));
      const p0 = o.clone().multiplyScalar(r).add(V(0, y, 0)), p1 = o.clone().multiplyScalar(r * 0.86 + 0.16).add(V(0, y + h, 0));
      const q = [p0.clone().addScaledVector(sd, -w), p0.clone().addScaledVector(sd, w), p1.clone().addScaledVector(sd, w * 0.8), p1.clone().addScaledVector(sd, -w * 0.8)];
      const n = o.clone().add(V(0, 0.6, 0)).normalize(), c0 = shade(y, 0.35), c1 = shade(y + h, 1.0), s = 0.15 + 0.85 * t;
      const uv = [cellUV(CELL.NEEDLE, 0.1, 0.05), cellUV(CELL.NEEDLE, 0.9, 0.05), cellUV(CELL.NEEDLE, 0.9, 0.98), cellUV(CELL.NEEDLE, 0.1, 0.98)];
      b.tri(q[0], q[1], q[2], n, n, n, c0, c0, c1, s, s, s, uv[0], uv[1], uv[2]);
      b.tri(q[0], q[2], q[3], n, n, n, c0, c1, c1, s, s, s, uv[0], uv[2], uv[3]);
    }
  }
  return { geo: b.geometry(), H: H + 0.9, R: 1.5 };
}

const BUILDERS = { palm, plane, oak, olive, pine, cypress, ficus, eucalyptus };

export function buildTreeGeometries() {
  const out = {};
  for (const t of TREE_TYPES) {
    const a = BUILDERS[t](0), b = BUILDERS[t](1);
    out[t] = { lod0: a.geo, lod1: b.geo, H: a.H, R: a.R };
  }
  return out;
}

// ---------- שיחים ודשא (צבע לבן — הגוון מגיע מצבע המופע) ----------
// (r8-beauty) כיפה נמוכה שיושבת על הקרקע (12) ו-13 כרטיסי עלים צמודים אליה מכל הצדדים (26) = 38, כמו השיח הפורח (decor.js).
// קודם: איקוסהדרון ו-9 כרטיסים גדולים — ראו את המצולע ואת הכרטיסים שמתעופפים ממנו
export function buildBushGeometry() {
  const b = new Builder(), rnd = mulberry(3), C = (k) => col('#FFFFFF').multiplyScalar(k);
  const ring = (y, r, t) => [0, 1, 2, 3].map((i) => V(Math.cos(i * 1.571 + t) * r, y, Math.sin(i * 1.571 + t) * r));
  const lo = ring(-0.1, 0.62, 0.3), mi = ring(0.56, 0.64, 0.9), T = V(0, 0.98, 0);
  const uv = [[0.08, 0.55], [0.58, 0.55], [0.33, 0.95], [0.83, 0.95]].map(([u, v]) => cellUV(CELL.SOLID, u, v));
  const nn = (q) => V(q.x, q.y * 0.5, q.z).normalize().addScaledVector(UP, 0.8).normalize();
  const c0 = C(0.42), c1 = C(0.66), c2 = C(0.84);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    b.tri(lo[j], lo[i], mi[i], nn(lo[j]), nn(lo[i]), nn(mi[i]), c0, c0, c1, 0.05, 0.05, 0.2, uv[0], uv[1], uv[2]);
    b.tri(lo[j], mi[i], mi[j], nn(lo[j]), nn(mi[i]), nn(mi[j]), c0, c1, c1, 0.05, 0.2, 0.2, uv[0], uv[2], uv[3]);
    b.tri(mi[j], mi[i], T, nn(mi[j]), nn(mi[i]), nn(T), c1, c1, c2, 0.2, 0.2, 0.35, uv[0], uv[1], uv[2]);
  }
  for (let i = 0; i < 13; i++) {
    const y = 0.97 - 0.90 * (i / 12), q = Math.sqrt(1 - y * y), a = i * 2.399963 + rnd() * 0.4, d = V(Math.cos(a) * q, y, Math.sin(a) * q);
    const p = V(d.x * 0.78, 0.14 + d.y * 0.84, d.z * 0.78), N = d.clone().add(V(rnd() - 0.5, rnd() * 0.5, rnd() - 0.5).multiplyScalar(0.7)).normalize();
    const t1 = V(0, 0, 0).crossVectors(N, Math.abs(N.y) < 0.9 ? UP : V(1, 0, 0)).normalize(), t2 = V(0, 0, 0).crossVectors(t1, N).normalize();
    const h = 0.42 + rnd() * 0.12, k = 0.66 + 0.4 * y + rnd() * 0.12, n = nn(p), A = C(k * 0.8), B = C(k * 1.08), cell = i % 3 === 1 ? CELL.SMALL : CELL.BROAD;
    const Q = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, z]) => p.clone().addScaledVector(t1, x).addScaledVector(t2, z)), U = [cellUV(cell, 0.02, 0.02), cellUV(cell, 0.98, 0.02), cellUV(cell, 0.98, 0.98), cellUV(cell, 0.02, 0.98)];
    b.tri(Q[0], Q[1], Q[2], n, n, n, A, A, B, 0.3, 0.3, 0.4, U[0], U[1], U[2]);
    b.tri(Q[0], Q[2], Q[3], n, n, n, A, B, B, 0.3, 0.4, 0.4, U[0], U[2], U[3]);
  }
  return b.geometry();
}
// קנים / עשב גבוה (גדות הנהר, דיונות)
export function buildReedGeometry() {
  const b = new Builder();
  const rnd = mulberry(5);
  const up = V(0, 1, 0);
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 0.25, lean = 0.15 + rnd() * 0.3, h = 1.1 + rnd() * 0.9, w = 0.035;
    const base = V(Math.cos(a) * r, 0, Math.sin(a) * r);
    const tip = base.clone().add(V(Math.cos(a) * lean, h, Math.sin(a) * lean));
    const s = V(-Math.sin(a) * w, 0, Math.cos(a) * w);
    const c0 = col('#FFFFFF').multiplyScalar(0.5), c1 = col('#FFFFFF').multiplyScalar(1.05);
    b.tri(base.clone().add(s), base.clone().sub(s), tip, up, up, up, c0, c0, c1, 0, 0, 1);
  }
  return b.geometry();
}
// משטח דשא קרוב (r4-gfx-nature): 38 גבעולים ב-8 ציצות ברדיוס ~0.95 מ' — חתיכה אחת ב"שליפה" (המופעים מעטים, הצפיפות בפנים)
export function buildGrassGeometry() {
  const b = new Builder();
  const rnd = mulberry(17);
  // 8 ציצות: גבעולים שנפתחים מבסיס משותף (לא גבעולים בודדים מפוזרים)
  for (let t = 0, n = 0; t < 8; t++) {
    const ta = t * 2.4 + rnd(), tr = Math.sqrt((t + 0.4) / 8) * 0.9, tx = Math.cos(ta) * tr, tz = Math.sin(ta) * tr, big = 0.7 + rnd() * 0.6;
    for (let i = 0; i < 5 && n < 38; i++, n++) {
      const d = (i / 5) * Math.PI * 2 + rnd(), lean = (0.06 + rnd() * 0.15) * big, h = (0.15 + rnd() * 0.17) * big, w = 0.02 + rnd() * 0.012;
      const base = V(tx + Math.cos(d) * 0.035, -0.03, tz + Math.sin(d) * 0.035), tip = base.clone().add(V(Math.cos(d) * lean, h, Math.sin(d) * lean));
      const s = V(-Math.sin(d) * w, 0, Math.cos(d) * w), k = 0.85 + rnd() * 0.3;
      const c0 = col('#FFFFFF').multiplyScalar(0.72 * k), c1 = col('#FFFFFF').multiplyScalar(1.18 * k);
      b.tri(base.clone().add(s), base.clone().sub(s), tip, UP, UP, UP, c0, c0, c1, 0, 0, 0.6);
    }
  }
  return b.geometry();
}
