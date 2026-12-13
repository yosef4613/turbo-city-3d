// תנועה — האוניות והסירות של הנמל לפי המשחק הקודם (סבב 2 של גרסה 2): השדרוג של shipMesh ב-transit.js.
// המקור: quarry/vehicles/boats.js (BOAT_T — 24 הסוגים של 074b_boats34.js: מידות אמיתיות, צורת הגוף boatOutline, ערכות הצבע lv).
// מה נבנה כאן (ב-three: החרטום ל-‎−Z, Y למעלה, הראשית על קו המים באמצע):
//  · גוף אמיתי מקו הסיפון של המחצבה: שדרית, כרס, פס צבע תחתון (אדום מתחת למים), פס המים, הדופן, פס עליון ומעקה הסיפון.
//  · מבנה עליון לכל סוג: אוניית מכולות (מכולות של חברות המטען עם לוגו), מכלית (צנרת, מנוף צינורות), אוניית נוסעים ומעבורת
//    (קומות וחלונות, סירות הצלה), ספינת רכבים, מכמורת (קשת ותוף רשת), גוררת (צמיגים, כננת), סירת נתב, יאכטות וסירות.
//  · "מדבקות" (decals) מאטלס אחד שמצויר בקוד: שם האונייה על שני צדי החרטום ועל הירכתיים, דגל ישראל על התורן,
//    אורות ניווט (ירוק — ימין, אדום — שמאל, לבן — תורן וירכתיים) שזוהרים בלילה, ולוגואים על המכולות.
import * as THREE from 'three';
import { BOAT_T, boatOutline } from '../../../quarry/vehicles/boats.js';
import { createGB } from './geo.js';

// ---------- האטלס: שמות, דגל, אורות, לוגואים של חברות המטען ----------
// 1024×1024: שמות — 16 תאים של 512×64 (y 0–512); דגל 128×88 ב-(0,512); אורות 4×64 ב-(128..384,512);
// מכולות — 4 חברות × 512×128 ב-y 640–896; "PILOT" ב-(512,512).
export const CARGO_BRANDS = [
  { id: 'boxline', he: 'בוקסליין', en: 'BOXLINE', c: '#164f89' },
  { id: 'crateway', he: 'קרייטווי', en: 'CRATEWAY', c: '#c66723' },
  { id: 'pelicarga', he: 'פליקרגו', en: 'PELICARGA', c: '#075a62' },
  { id: 'swiftpak', he: 'סוויפטפאק', en: 'SWIFTPAK', c: '#ce293c' },
];
const FONT = "'Heebo','Arial Hebrew','Noto Sans Hebrew',Arial,sans-serif";

export function createShipAtlas() {
  const N = 1024;
  const cv = document.createElement('canvas'); cv.width = N; cv.height = N;
  const em = document.createElement('canvas'); em.width = N; em.height = N;
  const g = cv.getContext('2d'), ge = em.getContext('2d');
  ge.fillStyle = '#000'; ge.fillRect(0, 0, N, N);
  const names = new Map();
  const R = (x, y, w, h) => [x / N, 1 - (y + h) / N, (x + w) / N, 1 - y / N]; // [u0, v0, u1, v1]
  // דגל ישראל
  {
    const x = 0, y = 512, w = 128, h = 88;
    g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h);
    g.fillStyle = '#0038b8'; g.fillRect(x, y + 9, w, 13); g.fillRect(x, y + h - 22, w, 13);
    g.strokeStyle = '#0038b8'; g.lineWidth = 4;
    const cx = x + w / 2, cy = y + h / 2, r = 17;
    for (const a0 of [-Math.PI / 2, Math.PI / 2]) {
      g.beginPath();
      for (let k = 0; k < 3; k++) { const a = a0 + (k * Math.PI * 2) / 3; g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      g.closePath(); g.stroke();
    }
  }
  // אורות: עיגול עם שוליים רכים (alphaTest חותך) — ובמפת הזוהר אותו עיגול
  const LAMP = { red: '#ff2a1a', green: '#20ff60', white: '#fff6dc', amber: '#ffb020' };
  const lampUV = {};
  Object.keys(LAMP).forEach((k, i) => {
    const x = 128 + i * 64, y = 512;
    for (const c of [g, ge]) {
      const gr = c.createRadialGradient(x + 32, y + 32, 2, x + 32, y + 32, 31);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, LAMP[k]); gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr; c.fillRect(x, y, 64, 64);
    }
    lampUV[k] = R(x + 6, y + 6, 52, 52);
  });
  // תא לבן (בלי זוהר) — לגוף האונייה: הגוף והמדבקות ברשת אחת, צבע הגוף מצבעי הקודקודים × לבן
  g.fillStyle = '#ffffff'; g.fillRect(448, 512, 64, 64);
  // תא החלון: זכוכית כהה ביום, ובמפת הזוהר — אור חם (החלונות מתמזגים לרשת המדבקות — קריאת ציור אחת פחות לכל אונייה)
  g.fillStyle = '#2b4157'; g.fillRect(384, 512, 64, 64);
  ge.fillStyle = '#b08850'; ge.fillRect(384, 512, 64, 64);
  // "PILOT" — לסירת הנתב
  g.fillStyle = '#1d2328'; g.fillRect(512, 512, 256, 64);
  g.font = `900 46px ${FONT}`; g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PILOT', 640, 546);
  // צד של מכולה לכל חברה: רקע בצבע החברה, פסי גלי פח, השם (עד שהלוגו האמיתי נטען — drawLogo)
  const brandUV = [];
  CARGO_BRANDS.forEach((b, i) => {
    const x = (i % 2) * 512, y = 640 + Math.floor(i / 2) * 128;
    paintBrand(g, b, x, y, null);
    brandUV.push(R(x, y, 512, 128));
  });
  function paintBrand(c, b, x, y, logo) {
    c.fillStyle = b.c; c.fillRect(x, y, 512, 128);
    c.fillStyle = 'rgba(0,0,0,0.16)';
    for (let k = 4; k < 512; k += 14) c.fillRect(x + k, y, 4, 128);
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x, y, 512, 6); c.fillRect(x, y + 122, 512, 6);
    if (logo) {
      // ריבוע לבן עם הלוגו האמיתי של החברה, והשם לידו
      c.fillStyle = '#ffffff'; c.fillRect(x + 16, y + 12, 104, 104);
      try { logo(c, x + 20, y + 16, 96, 96); } catch { /* מתעלמים */ }
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `900 54px ${FONT}`; c.fillText(b.en, x + 316, y + 52, 370);
      c.font = `700 26px ${FONT}`; c.direction = 'rtl'; c.fillText(b.he, x + 316, y + 100); c.direction = 'ltr';
    } else {
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `900 58px ${FONT}`; c.fillText(b.en, x + 256, y + 52);
      c.font = `700 26px ${FONT}`; c.direction = 'rtl'; c.fillText(b.he, x + 256, y + 100); c.direction = 'ltr';
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.flipY = true;
  const etex = new THREE.CanvasTexture(em);
  etex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: etex, emissive: 0xffffff, emissiveIntensity: 0.5, alphaTest: 0.45, vertexColors: true, roughness: 0.6, metalness: 0.05 });
  let nameN = 0;
  return {
    mat, tex, lampUV, brandUV, winUV: [416 / N, 1 - 546 / N], whiteUV: [480 / N, 1 - 544 / N], flagUV: R(2, 514, 124, 84), pilotUV: R(514, 514, 252, 60),
    // תא שם (טקסט עברי, צבע) — אותו טקסט ואותו צבע → אותו תא
    // bg — צבע הדופן (רקע אטום: בלי זה המיפמאפ של אותיות דקות "נחתך" ב-alphaTest מרחוק)
    name(text, fg = '#ffffff', bg = null) {
      const key = text + '|' + fg + '|' + bg;
      if (names.has(key)) return names.get(key);
      if (nameN >= 16) return names.values().next().value; // (האטלס מלא — לא דורסים שם קיים)
      const i = nameN++, x = (i % 2) * 512, y = Math.floor(i / 2) * 64;
      g.clearRect(x, y, 512, 64);
      if (bg) { g.fillStyle = bg; g.fillRect(x, y, 512, 64); }
      g.font = `800 46px ${FONT}`; g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      g.fillText(text, x + 256, y + 34, 500); g.direction = 'ltr';
      tex.needsUpdate = true;
      const uv = R(x + 2, y + 2, 508, 60);
      names.set(key, uv);
      return uv;
    },
    // הלוגו האמיתי של חברת המטען (quarry/brands, החלק sign) — נטען מבחוץ, כאן רק מציירים
    drawLogo(i, fn) { const x = (i % 2) * 512, y = 640 + Math.floor(i / 2) * 128; paintBrand(g, CARGO_BRANDS[i], x, y, fn); tex.needsUpdate = true; },
    night(n) { mat.emissiveIntensity = n ? 2.2 : 0.35; },
  };
}

// ---------- בונה המדבקות: מלבנים עם UV מהאטלס ----------
function createDecals() {
  const P = [], N = [], U = [];
  const api = {
    // מרכז c, נורמל n (החוצה, לכיוון הצופה), up; w×h; uv=[u0,v0,u1,v1]. right = up × n (כך שהטקסט לא הפוך)
    quad(c, n, up, w, h, uv) {
      const rx = up[1] * n[2] - up[2] * n[1], ry = up[2] * n[0] - up[0] * n[2], rz = up[0] * n[1] - up[1] * n[0];
      const hw = w / 2, hh = h / 2;
      const p = (sx, sy) => [c[0] + rx * hw * sx + up[0] * hh * sy, c[1] + ry * hw * sx + up[1] * hh * sy, c[2] + rz * hw * sx + up[2] * hh * sy];
      const A = p(-1, -1), B = p(1, -1), C = p(1, 1), D = p(-1, 1);
      const ua = [uv[0], uv[1]], ub = [uv[2], uv[1]], uc = [uv[2], uv[3]], ud = [uv[0], uv[3]];
      for (const [q, t] of [[A, ua], [B, ub], [C, uc], [A, ua], [C, uc], [D, ud]]) { P.push(q[0], q[1], q[2]); N.push(n[0], n[1], n[2]); U.push(t[0], t[1]); }
      return api;
    },
    // אור: מלבן קטן שפונה לכל הכיוונים (שלושה מלבנים מצטלבים)
    lamp(x, y, z, s, uv) { for (const n of [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]]) api.quad([x, y, z], n, [0, 1, 0], s, s, uv); api.quad([x, y, z], [0, 1, 0], [0, 0, -1], s, s, uv); return api; },
    // שני הצדדים (דגל)
    quad2(c, n, up, w, h, uv) { api.quad(c, n, up, w, h, uv); api.quad(c, [-n[0], -n[1], -n[2]], up, w, h, uv); return api; },
    count: () => P.length / 3,
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      g.computeBoundingSphere();
      return g;
    },
  };
  return api;
}

// ---------- הגוף ----------
// מלבן בכיוון הנכון: אם הנורמל של (a,b,c,d) לא לכיוון hint — הופכים את הסדר
function q4(g, a, b, c, d, color, hint) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
  const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
  if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) g.quad(a, d, c, b, color); else g.quad(a, b, c, d, color);
}
const lin = (a, b, t) => a + (b - a) * t;

/** הגוף מקו הסיפון של BOAT_T: מחזיר { L, B, fb, deckY(z), halfW(z) } (z של three: ‎−L/2 חרטום, ‎+L/2 ירכתיים) */
export function hullQ(g, type, lv, opt = {}) {
  const T = BOAT_T[type];
  const L = opt.L || T.real[0], B = opt.B || T.real[1], fb = opt.fb || T.fb;
  const draft = opt.draft || Math.max(0.4, fb * 0.75);
  const o = boatOutline(type, L, B);
  const st = o.stations; // [x (+ חרטום), חצי רוחב, עליית הסיפון] מהירכתיים לחרטום
  const all = [...st, [L / 2, 0.02, T.shape.sheer]];
  const bootTop = Math.min(0.6, fb * 0.18);
  const stripeH = Math.min(1.3, fb * 0.14);
  // רמות החתך: [גובה, מכפיל רוחב]
  const sec = (x, w, sh) => {
    const u = (x + L / 2) / L;
    const kd = -draft * (u > 0.8 ? Math.max(0.2, 1 - Math.pow((u - 0.8) / 0.2, 1.3) * 0.8) : u < 0.06 ? 0.75 : 1);
    const top = fb + sh;
    return [[kd, 0.1], [kd * 0.4, 0.86], [-0.05, 0.99], [bootTop, 1], [top - stripeH, 1.01], [top, 1.03]];
  };
  const cols = ['#7a2a24', '#7a2a24', lv.boot || '#7a2a24', lv.hull, lv.stripe || lv.hull];
  for (let i = 0; i + 1 < all.length; i++) {
    const [xa, wa, sa] = all[i], [xb, wb, sb] = all[i + 1];
    const A = sec(xa, wa, sa), Bs = sec(xb, wb, sb);
    for (let k = 0; k < 5; k++) {
      for (const sd of [1, -1]) {
        const a = [sd * wa * A[k][1], A[k][0], -xa], b = [sd * wb * Bs[k][1], Bs[k][0], -xb];
        const c = [sd * wb * Bs[k + 1][1], Bs[k + 1][0], -xb], d = [sd * wa * A[k + 1][1], A[k + 1][0], -xa];
        q4(g, a, b, c, d, cols[k], [sd, 0, 0]);
      }
    }
    // הסיפון
    const ya = fb + sa, yb = fb + sb;
    q4(g, [wa * 0.99, ya - 0.05, -xa], [wb * 0.99, yb - 0.05, -xb], [-wb * 0.99, yb - 0.05, -xb], [-wa * 0.99, ya - 0.05, -xa], lv.deck, [0, 1, 0]);
    // מעקה (פס דק מעל שפת הסיפון) — באוניות גדולות
    if (opt.rail !== false && L > 18) for (const sd of [1, -1]) q4(g, [sd * wa * 1.03, ya, -xa], [sd * wb * 1.03, yb, -xb], [sd * wb * 1.03, yb + 1.0, -xb], [sd * wa * 1.03, ya + 1.0, -xa], lv.hull === '#f2f2ee' ? '#d6d8d6' : '#e8e8e2', [sd, 0, 0]);
  }
  // המראה האחורית (טרנסום)
  {
    const [x, w, s] = all[0], S = sec(x, w, s);
    for (let k = 0; k < 5; k++) q4(g, [w * S[k][1], S[k][0], -x], [-w * S[k][1], S[k][0], -x], [-w * S[k + 1][1], S[k + 1][0], -x], [w * S[k + 1][1], S[k + 1][0], -x], cols[k], [0, 0, 1]);
  }
  // רוחב ועליית סיפון בכל z
  const at = (z) => { const x = -z; for (let i = 0; i + 1 < all.length; i++) if (x >= all[i][0] && x <= all[i + 1][0]) { const t = (x - all[i][0]) / (all[i + 1][0] - all[i][0] || 1); return [lin(all[i][1], all[i + 1][1], t), lin(all[i][2], all[i + 1][2], t)]; } return [0.1, 0]; };
  return { L, B, fb, draft, halfW: (z) => at(z)[0], deckY: (z) => fb + at(z)[1] };
}

// ---------- כל הסוגים ----------
// kind: container | tanker | cruise | ferry | roro | trawl | fish | tug | pilot | yacht | yachtL | motor | sail | tour
// מחזיר { body, glass, decal } (BufferGeometry) ו-info { L, B }
export function buildShipQ(kind, name, atlas, liv = 0) {
  const g = createGB(), w = createGB(), d = createDecals();
  const type = kind === 'cruise' ? 'tour' : kind;
  const T = BOAT_T[type] || BOAT_T.motor;
  const lv = Object.assign({}, T.lv[liv % T.lv.length]);
  let opt = {};
  if (kind === 'cruise') opt = { L: 150, B: 24, fb: 7.5 }; // אוניית הנוסעים הגדולה: אותו קו של tour, בגודל של אוניית שייט
  if (kind === 'container') opt = { L: 132, B: 21 };
  const H = hullQ(g, type, lv, opt);
  const { L, B } = H;
  const win = (x, y, z, sx, sy, sz) => w.box(x, y, z, sx, sy, sz, '#ffffff');
  const sup = lv.sup || '#f2f2ee', funnel = lv.funnel || lv.stripe || '#c43b2f', top = lv.top || sup;
  // מבנה מגורים עם גשר פיקוד: z0 — מרכז, len — אורך, levels — קומות של 2.8 מ'
  const house = (z0, len, wid, y0, levels, opt2 = {}) => {
    for (let k = 0; k < levels; k++) {
      const y = y0 + k * 2.8, ww = wid * (1 - k * (opt2.taper || 0));
      g.box(0, y + 1.4, z0, ww, 2.8, len, sup, { top });
      for (const sd of [1, -1]) win(sd * (ww / 2 + 0.03), y + 1.6, z0, 0.06, 0.9, len * 0.82);
      win(0, y + 1.6, z0 - len / 2 - 0.03, ww * 0.8, 0.9, 0.06);
    }
    const yb = y0 + levels * 2.8;
    // הגשר: רחב יותר (כנפיים), חלונות גדולים קדימה
    g.box(0, yb + 1.5, z0 - len * 0.12, wid * (opt2.wings || 1.15), 3, len * 0.55, sup, { top: '#d9dcdc' });
    win(0, yb + 1.7, z0 - len * 0.12 - len * 0.275 - 0.03, wid * 1.05, 1.3, 0.06);
    for (const sd of [1, -1]) win(sd * (wid * (opt2.wings || 1.15) / 2 + 0.03), yb + 1.7, z0 - len * 0.12, 0.06, 1.3, len * 0.45);
    return yb + 3;
  };
  const mast = (z, y0, h, lampW = true) => {
    g.box(0, y0 + h / 2, z, 0.35, h, 0.35, '#e8e8e2');
    g.box(0, y0 + h * 0.8, z, Math.min(B * 0.4, 5), 0.25, 0.25, '#e8e8e2');
    if (lampW) d.lamp(0, y0 + h + 0.4, z, Math.max(0.9, B * 0.07), atlas.lampUV.white);
    return y0 + h;
  };
  // אורות ניווט צדדיים (ירוק בימין = ‎+X, אדום בשמאל) על הגשר, לבן בירכתיים
  const navLights = (z, y, half, s) => {
    d.lamp(half + 0.2, y, z, s, atlas.lampUV.green);
    d.lamp(-half - 0.2, y, z, s, atlas.lampUV.red);
    d.lamp(0, H.deckY(L / 2 - 1) + 1.6, L / 2 - 0.6, s, atlas.lampUV.white);
  };
  const flagAt = (x, y, z, s) => {
    g.box(x, y - s * 0.6, z, 0.12, s * 1.6, 0.12, '#c9ccc9');
    d.quad2([x, y + s * 0.15, z + s * 0.45], [1, 0, 0], [0, 1, 0], s * 0.9, s * 0.62, atlas.flagUV);
  };
  // השם: על שני צדי החרטום ועל הירכתיים
  const names = (fg, y, zBow, size) => {
    if (!name) return;
    const uv = atlas.name(name, fg, lv.hull);
    // הלוח מחוץ לדופן לכל אורכו: הרוחב המרבי של הגוף לאורך הלוח (בחרטום הגוף מתרחב לכיוון הירכתיים)
    const half = size * 4;
    let hw = 0; for (let k = -1; k <= 1; k += 0.25) hw = Math.max(hw, H.halfW(zBow + k * half));
    for (const sd of [1, -1]) d.quad([sd * (hw * 1.03 + 0.1), y, zBow], [sd, 0, 0], [0, 1, 0], size * 8, size, uv);
    const hs = H.halfW(L / 2 - 0.5);
    d.quad([0, y * 0.85, L / 2 + 0.06], [0, 0, 1], [0, 1, 0], Math.min(size * 8, hs * 1.7), Math.min(size, hs * 0.22), uv);
  };
  const dark = (c) => { const x = new THREE.Color(c); return x.r * 0.3 + x.g * 0.59 + x.b * 0.11 < 0.5; };
  const nameFg = dark(lv.hull) ? '#ffffff' : '#1b2a3a';

  if (kind === 'container') {
    const deck = H.fb;
    const zH = L * 0.36; // המגורים מאחור
    const yb = house(zH, 11, B * 0.82, deck, 5, { wings: 1.18 });
    g.box(0, yb + 3, zH + 4.5, 3.2, 6, 3.6, funnel, { top: '#2a2f35' });
    g.box(0, yb + 1.0, zH + 4.5, 3.25, 1.2, 3.65, '#2a2f35');
    mast(zH - 1, yb, 6);
    mast(-L / 2 + 6, H.deckY(-L / 2 + 6), 9);
    flagAt(0, H.deckY(L / 2 - 1) + 4.5, L / 2 - 1.5, 2.2);
    navLights(zH - 1.5, yb + 1.7, B * 0.82 * 1.18 / 2, 1.3);
    // מכולות: מפרצים של 12.2 מ' מהחרטום עד המגורים, 8 עמודות, 2–5 קומות; דופן חיצונית — לוגו של חברה
    const pal = ['#C8312B', '#2F7FD1', '#1F8A70', '#E06A1A', '#F5B700', '#6E1F2B', '#AEB4BA', '#2AA6B8', '#4A4F55', '#E9DFC8'];
    let k = 7;
    const cols = 8, cw = 2.44, chh = 2.59;
    for (let z = -L * 0.33; z < zH - 13; z += 13.0) {
      const hw = Math.min(H.halfW(z - 6), H.halfW(z + 6));
      const nc = Math.min(cols, Math.floor((hw * 2 - 1.2) / (cw + 0.1)));
      g.box(0, deck + 0.35, z, nc * (cw + 0.1) + 0.6, 0.7, 12.6, '#5d6a70'); // מכסה הסַפָּן
      const tiers = 2 + ((k * 7) % 4);
      for (let c = 0; c < nc; c++) {
        const x = (c - (nc - 1) / 2) * (cw + 0.1);
        const hh = Math.max(1, tiers - ((k + c) % 3 === 0 ? 1 : 0));
        for (let y = 0; y < hh; y++) {
          const bi = (k * 3 + c * 5 + y * 7) % 7; // 0–3: חברה; אחרת צבע כללי
          const brand = bi < 4 ? CARGO_BRANDS[bi] : null;
          const cy = deck + 0.7 + chh / 2 + y * chh;
          g.box(x, cy, z, cw, chh, 12.2, brand ? brand.c : pal[(k + c * 3 + y) % pal.length], { noBottom: true });
          if (brand && (c === 0 || c === nc - 1)) { const sd = c === 0 ? -1 : 1; d.quad([x + sd * (cw / 2 + 0.04), cy, z], [sd, 0, 0], [0, 1, 0], 12.0, 2.45, atlas.brandUV[bi]); }
        }
        k++;
      }
    }
    names(nameFg, H.fb * 0.62, -L / 2 + L * 0.2, 2.4);
  } else if (kind === 'tanker') {
    const deck = H.fb;
    const zH = L * 0.37;
    const yb = house(zH, 12, B * 0.8, deck, 4);
    g.box(0, yb + 3, zH + 4.5, 3.4, 6, 3.8, funnel, { top: '#2a2f35' });
    mast(zH - 1, yb, 6);
    mast(-L / 2 + 5, H.deckY(-L / 2 + 5), 8);
    flagAt(0, H.deckY(L / 2 - 1) + 4.5, L / 2 - 1.5, 2.2);
    navLights(zH - 1.5, yb + 1.7, B * 0.8 * 1.15 / 2, 1.3);
    // צנרת לאורך הסיפון, מעבר מוגבה, מרכז החיבורים באמצע ומנוף צינורות
    const z0 = -L * 0.4, z1 = zH - 7;
    for (const x of [-1.6, -0.6, 0.6, 1.6]) g.cyl(x, deck + 0.6, (z0 + z1) / 2, 0.28, z1 - z0, 'z', '#8e958f', 6);
    g.box(0, deck + 2.0, (z0 + z1) / 2, 1.2, 0.15, z1 - z0, '#9aa29c');
    for (let z = z0; z < z1; z += 6) g.box(0, deck + 1.0, z, 0.15, 2.0, 0.15, '#9aa29c');
    for (const sd of [1, -1]) for (let i = -2; i <= 2; i++) g.cyl(sd * B * 0.3, deck + 1.0, i * 2.2, 0.35, 2.4, 'y', '#c43b2f', 6);
    g.box(-B * 0.22, deck + 4, 0, 0.6, 8, 0.6, '#e0b93a');
    g.box(-B * 0.22 + 3, deck + 7.6, 0, 7, 0.4, 0.4, '#e0b93a');
    // כיפות המכלים (פתחי ביקורת)
    for (let z = z0 + 6; z < z1 - 4; z += 12) for (const sd of [1, -1]) g.box(sd * B * 0.28, deck + 0.4, z, 1.6, 0.8, 1.6, '#7d878c');
    names(nameFg, H.fb * 0.6, -L / 2 + L * 0.2, 2.3);
  } else if (kind === 'cruise' || kind === 'tour') {
    const deck = H.fb, decks = kind === 'cruise' ? 6 : 2;
    for (let i = 0; i < decks; i++) {
      const len = L * (0.8 - i * 0.055), z0 = L * 0.02 + i * 1.5, ww = B * (0.98 - i * 0.045), y = deck + i * 3;
      g.box(0, y + 1.5, z0, ww, 3, len, sup, { top: i === decks - 1 ? '#c9b28a' : sup });
      for (const sd of [1, -1]) win(sd * (ww / 2 + 0.03), y + 1.7, z0, 0.06, 1.2, len - 3);
      win(0, y + 1.7, z0 - len / 2 - 0.03, ww * 0.8, 1.2, 0.06);
      // סירות הצלה כתומות לאורך הצד (קומה שנייה)
      if (i === 1) for (const sd of [1, -1]) for (let z = z0 - len * 0.35; z < z0 + len * 0.3; z += 9) g.box(sd * (ww / 2 + 0.9), y + 1.4, z, 1.6, 1.4, 6.5, '#e8761d', { top: '#f4f2ea' });
    }
    const yt = deck + decks * 3;
    g.box(0, yt + 1.6, -L * 0.18, B * 0.7, 3.2, L * 0.12, sup); // הגשר
    win(0, yt + 1.8, -L * 0.18 - L * 0.06 - 0.03, B * 0.66, 1.4, 0.06);
    g.box(0, yt + 3.5, L * 0.2, B * 0.25, 7, B * 0.4, funnel, { top: '#1d1f22', taperX: 0.1 });
    g.box(0, yt + 6.4, L * 0.2, B * 0.255, 1.2, B * 0.405, lv.stripe || '#1f6fb0');
    mast(-L * 0.18, yt + 3.2, 6);
    flagAt(0, H.deckY(L / 2 - 1) + 4, L / 2 - 1.2, 2);
    navLights(-L * 0.18, yt + 1.8, B * 0.35, 1.2);
    // אורות על הסיפון העליון (שרשרת)
    for (let z = -L * 0.3; z < L * 0.35; z += 8) d.lamp(0, yt + 0.6, z, 0.7, atlas.lampUV.amber);
    names(nameFg, H.fb * 0.55, -L / 2 + L * 0.12, kind === 'cruise' ? 2.4 : 1.4);
  } else if (kind === 'ferry') {
    const deck = H.fb;
    // סיפון הרכבים פתוח מקדימה, מבנה הנוסעים מעליו, גשר בקצה
    g.box(0, deck + 2.2, L * 0.05, B * 0.94, 4.4, L * 0.72, sup);
    for (const sd of [1, -1]) win(sd * (B * 0.47 + 0.03), deck + 2.8, L * 0.05, 0.06, 1.3, L * 0.62);
    g.box(0, deck + 5.8, -L * 0.04, B * 0.74, 2.8, L * 0.34, sup);
    for (const sd of [1, -1]) win(sd * (B * 0.37 + 0.03), deck + 6, -L * 0.04, 0.06, 1.1, L * 0.3);
    win(0, deck + 6, -L * 0.04 - L * 0.17 - 0.03, B * 0.7, 1.1, 0.06);
    g.box(0, deck + 7.5, -L * 0.04, B * 0.78, 0.6, L * 0.36, lv.stripe || '#1f6fb0');
    g.box(0, deck + 9, L * 0.12, 2.0, 3, 2.4, funnel);
    g.box(0, deck + 0.4, -L * 0.42, B * 0.5, 0.3, 4, '#5d6a70'); // רמפה קדמית
    mast(-L * 0.04, deck + 7.8, 3.5);
    flagAt(0, deck + 5.4, L / 2 - 1, 1.4);
    navLights(-L * 0.04, deck + 6.6, B * 0.39, 0.9);
    names(nameFg, H.fb * 0.5 + 0.2, -L / 2 + L * 0.2, 1.3);
    for (const sd of [1, -1]) d.quad([sd * (B * 0.47 + 0.09), deck + 1.2, L * 0.15], [sd, 0, 0], [0, 1, 0], 13, 1.6, atlas.name(name, '#1f6fb0', sup));
  } else if (kind === 'roro') {
    const deck = H.fb;
    // ספינת רכבים: קופסה גבוהה כמעט לכל האורך, חרטום מעוגל, רמפה אחורית
    const zl = -L * 0.38, zr = L * 0.48;
    g.box(0, deck + 12, (zl + zr) / 2, B * 0.98, 24, zr - zl, lv.hull === '#f2f2ee' ? '#f2f2ee' : sup, { top: '#c9ccc9' });
    for (let k = 0; k < 7; k++) for (const sd of [1, -1]) g.box(sd * (B * 0.49 + 0.02), deck + 3 + k * 3.2, (zl + zr) / 2, 0.05, 0.12, zr - zl - 4, '#d6d8d6');
    const yb = deck + 24;
    g.box(0, yb + 1.5, zl + 6, B * 0.9, 3, 8, sup);
    win(0, yb + 1.7, zl + 2 - 0.03, B * 0.86, 1.3, 0.06);
    g.box(0, yb + 3, zr - 10, 3, 6, 3.5, funnel);
    g.box(0, deck + 6, zr + 0.4, B * 0.6, 12, 0.6, '#7d878c'); // הרמפה (סגורה)
    for (const sd of [1, -1]) d.quad([sd * (B * 0.49 + 0.08), deck + 16, 0], [sd, 0, 0], [0, 1, 0], 34, 4.2, atlas.name(name, '#c43b2f', lv.hull === '#f2f2ee' ? '#f2f2ee' : sup));
    mast(zl + 6, yb + 3, 5);
    flagAt(0, yb + 2, zr - 2, 2);
    navLights(zl + 6, yb + 1.7, B * 0.45, 1.3);
    names(nameFg, H.fb * 0.55, -L / 2 + L * 0.1, 2);
  } else if (kind === 'trawl' || kind === 'fish') {
    const deck = H.fb, big = kind === 'trawl';
    const zw = -L * 0.12, wl = L * 0.2, ww = B * 0.62;
    g.box(0, deck + 1.3, zw, ww, 2.6, wl, sup, { top: lv.top || sup });
    g.box(0, deck + 3.2, zw - wl * 0.05, ww * 0.9, 1.4, wl * 0.7, sup, { top: '#c9ccc9' });
    for (const sd of [1, -1]) win(sd * (ww / 2 + 0.03), deck + 3.3, zw, 0.06, 0.7, wl * 0.6);
    win(0, deck + 3.3, zw - wl * 0.4 - 0.03, ww * 0.8, 0.7, 0.06);
    // קשת דייגים בירכתיים, תוף רשת, תורן עם זרועות
    const zg = L * 0.36;
    for (const sd of [1, -1]) g.box(sd * B * 0.36, deck + (big ? 3.5 : 2), zg, 0.35, big ? 7 : 4, 0.35, '#e0731d');
    g.box(0, deck + (big ? 7 : 4), zg, B * 0.76, 0.4, 0.4, '#e0731d');
    g.cyl(0, deck + 1.0, L * 0.22, big ? 1.0 : 0.6, B * 0.5, 'x', '#2a5a3a', 8);
    g.cyl(0, deck + 1.0, L * 0.22, big ? 0.6 : 0.35, B * 0.52, 'x', '#c43b2f', 6);
    const mh = mast(zw - wl * 0.2, deck + 3.9, big ? 7 : 4);
    for (const sd of [1, -1]) g.box(sd * B * 0.6, mh - 2, zw - wl * 0.2, B * 1.0, 0.15, 0.15, '#c9ccc9');
    g.box(0, deck + 0.5, L * 0.05, B * 0.5, 1, L * 0.18, '#e9e4d8'); // ארגזי דגים
    flagAt(0, deck + 3.5, L / 2 - 0.6, big ? 1.4 : 0.9);
    navLights(zw, deck + 3.3, ww / 2, big ? 0.8 : 0.5);
    names(nameFg, H.fb * 0.55, -L / 2 + L * 0.2, big ? 1.0 : 0.6);
  } else if (kind === 'tug') {
    const deck = H.fb;
    // גוררת: גשר גבוה עם חלונות מסביב, צמיגים לאורך הדופן, כננת וקשת גרירה בירכתיים
    g.box(0, deck + 1.6, -L * 0.08, B * 0.62, 3.2, L * 0.34, sup, { top: sup });
    g.box(0, deck + 4.6, -L * 0.13, B * 0.7, 2.8, L * 0.2, sup, { top: '#2a2f35' });
    for (const sd of [1, -1]) win(sd * (B * 0.35 + 0.03), deck + 4.8, -L * 0.13, 0.06, 1.3, L * 0.18);
    win(0, deck + 4.8, -L * 0.13 - L * 0.1 - 0.03, B * 0.66, 1.3, 0.06);
    win(0, deck + 4.8, -L * 0.13 + L * 0.1 + 0.03, B * 0.66, 1.3, 0.06);
    for (const sd of [1, -1]) g.box(sd * 1.0, deck + 4.5, L * 0.08, 0.9, 5, 1.0, funnel, { top: '#1d1f22' });
    g.cyl(0, deck + 0.8, L * 0.26, 0.8, B * 0.4, 'x', '#7d878c', 8); // כננת
    g.box(0, deck + 2.4, L * 0.36, B * 0.7, 0.35, 0.35, '#c43b2f');
    for (const sd of [1, -1]) g.box(sd * B * 0.35, deck + 1.2, L * 0.36, 0.3, 2.4, 0.3, '#c43b2f');
    // צמיגים: פס שחור עבה בשפת הסיפון ובחרטום
    const n = 9;
    for (let i = 0; i < n; i++) {
      const z = -L / 2 + 2 + (i * (L - 4)) / (n - 1);
      for (const sd of [1, -1]) g.box(sd * (H.halfW(z) + 0.25), H.deckY(z) - 0.7, z, 0.5, 0.9, 1.6, '#1d1f22');
    }
    g.box(0, H.deckY(-L / 2 + 0.5) - 0.6, -L / 2 + 0.4, 2.6, 1.6, 1.2, '#1d1f22');
    mast(-L * 0.13, deck + 6, 3.2);
    flagAt(0, deck + 3.4, L / 2 - 0.8, 1.2);
    navLights(-L * 0.13, deck + 4.8, B * 0.36, 0.7);
    names(nameFg, H.fb * 0.55, -L / 2 + L * 0.24, 0.9);
  } else if (kind === 'pilot') {
    const deck = H.fb;
    g.box(0, deck + 1.3, -L * 0.02, B * 0.64, 2.6, L * 0.32, sup, { top: lv.top || sup });
    for (const sd of [1, -1]) win(sd * (B * 0.32 + 0.03), deck + 1.7, -L * 0.02, 0.06, 0.9, L * 0.26);
    win(0, deck + 1.7, -L * 0.02 - L * 0.16 - 0.03, B * 0.6, 0.9, 0.06);
    for (const sd of [1, -1]) d.quad([sd * (B * 0.32 + 0.09), deck + 0.7, -L * 0.02], [sd, 0, 0], [0, 1, 0], 2.8, 0.66, atlas.pilotUV);
    mast(0, deck + 2.6, 2.4);
    d.lamp(0, deck + 4.4, 0, 0.6, atlas.lampUV.red); // נתב: לבן מעל אדום
    navLights(-L * 0.02, deck + 1.8, B * 0.33, 0.5);
    names(nameFg, H.fb * 0.5, -L / 2 + L * 0.24, 0.6);
  } else {
    // יאכטות וסירות קטנות (מנוע / יאכטה / יאכטה גדולה / מפרשית)
    const deck = H.fb;
    if (kind === 'sail') {
      g.box(0, deck + 0.4, L * 0.05, B * 0.5, 0.8, L * 0.3, sup);
      g.box(0, deck + T.real[2] / 2, -L * 0.08, 0.12, T.real[2], 0.12, '#d6d8d6');
      g.box(0, deck + 1.4, L * 0.1, 0.1, 0.1, L * 0.36, '#d6d8d6');
    } else {
      const lvls = kind === 'yachtL' ? 3 : kind === 'yacht' ? 2 : 1;
      for (let i = 0; i < lvls; i++) {
        const len = L * (0.46 - i * 0.1), ww = B * (0.72 - i * 0.1), z0 = L * (0.05 + i * 0.03), y = deck + i * 1.8;
        g.box(0, y + 0.9, z0, ww, 1.8, len, sup, { top: i === lvls - 1 ? (lv.top || sup) : sup, taperZ: 0.06 });
        for (const sd of [1, -1]) win(sd * (ww / 2 + 0.03), y + 1.0, z0, 0.06, 0.6, len * 0.75);
      }
      if (lvls > 1) mast(L * 0.1, deck + lvls * 1.8, 1.6);
    }
    navLights(-L * 0.05, deck + 1.0, B * 0.36, 0.35);
    if (L >= 12) names(nameFg, H.fb * 0.55, L / 2 - 2.4, 0.5);
  }
  const glass = w.build();
  const body = g.build(), decal = withWindows(d.count() ? d.build() : null, glass, atlas.winUV);
  return { body, glass, decal, merged: atlas.whiteUV ? mergeShip(body, decal, atlas.whiteUV) : null, L, B, fb: H.fb };
}
// האונייה כרשת אחת (קריאת ציור אחת): הגוף (צבעי קודקודים, UV על התא הלבן) + המדבקות והחלונות (צבע לבן, UV מהאטלס)
function mergeShip(body, dec, white) {
  const bp = body.attributes.position, nb = bp.count, nd = dec ? dec.attributes.position.count : 0, n = nb + nd;
  const P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), C = new Float32Array(n * 3).fill(1), U = new Float32Array(n * 2);
  P.set(bp.array); Nn.set(body.attributes.normal.array); C.set(body.attributes.color.array);
  for (let i = 0; i < nb; i++) { U[i * 2] = white[0]; U[i * 2 + 1] = white[1]; }
  if (dec) { P.set(dec.attributes.position.array, nb * 3); Nn.set(dec.attributes.normal.array, nb * 3); U.set(dec.attributes.uv.array, nb * 2); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  out.computeBoundingSphere();
  return out;
}
// החלונות (רשת הזכוכית, בלי UV) → לתוך רשת המדבקות, כל הקודקודים על תא החלון באטלס
function withWindows(dec, glass, uv) {
  const gp = glass.attributes.position, gn = glass.attributes.normal;
  if (!gp || !gp.count || !uv) return dec;
  const nd = dec ? dec.attributes.position.count : 0, n = nd + gp.count;
  const P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), U = new Float32Array(n * 2);
  if (dec) { P.set(dec.attributes.position.array); Nn.set(dec.attributes.normal.array); U.set(dec.attributes.uv.array); }
  P.set(gp.array, nd * 3); Nn.set(gn.array, nd * 3);
  for (let i = nd; i < n; i++) { U[i * 2] = uv[0]; U[i * 2 + 1] = uv[1]; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  out.computeBoundingSphere();
  if (dec) dec.dispose();
  return out;
}
// גרסה פשוטה של סירה למרינה מרחוק: מנסרת גוף מקו הסיפון (~10 נקודות) ותא אחד — עשרות משולשים
function farBoat(t, liv) {
  const T = BOAT_T[t], lv = T.lv[liv % T.lv.length], L = T.real[0], B = T.real[1];
  const g = createGB();
  const o = boatOutline(t, L, B).P;
  const step = Math.max(1, Math.floor(o.length / 10));
  const poly = []; for (let i = 0; i < o.length; i += step) poly.push([o[i][1], -o[i][0]]);
  g.prism(poly, -0.2, T.fb, lv.hull, lv.deck);
  if (t === 'sail') g.box(0, T.fb + T.real[2] / 2, -L * 0.08, 0.15, T.real[2], 0.15, '#d6d8d6');
  else g.box(0, T.fb + 0.8, L * 0.05, B * 0.62, 1.6, L * 0.42, lv.sup || '#ffffff');
  return g.build();
}

// ---------- המרינה: סירות קשורות לרציפים ומצופים — רשת אחת לגוף ואחת לחלונות/אורות ----------
// כל קודקוד נושא bob = (מרכז הסירה x, z, פאזה, משרעת): השיידר (marinaMat) מנדנד כל סירה סביב המרכז שלה —
// עלייה וירידה על הגל, גלגול ונטייה קלים. כך עשרות סירות מתנדנדות בשתי קריאות ציור, בלי עדכון קודקודים במעבד.
// הסוגים לפי המעגן של המשחק הקודם (074g_boatshop — אופנועי ים, סירות עד 8 מ', עד 12 מ', יאכטות): BOAT_T.
const MOOR = [['motor', 5], ['console', 4], ['sport', 3], ['speed', 2], ['rent', 2], ['cruiser', 2], ['sail', 4], ['jetski', 2], ['yacht', 1]];
function mergeBob(items) {
  let n = 0;
  for (const it of items) n += it.g.attributes.position.count;
  const P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), C = new Float32Array(n * 3), Bb = new Float32Array(n * 4);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let o = 0;
  for (const it of items) {
    const g = it.g, p = g.attributes.position, nr = g.attributes.normal, c = g.attributes.color;
    nm.getNormalMatrix(it.m);
    for (let i = 0; i < p.count; i++, o++) {
      v.fromBufferAttribute(p, i).applyMatrix4(it.m); P[o * 3] = v.x; P[o * 3 + 1] = v.y; P[o * 3 + 2] = v.z;
      v.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize(); Nn[o * 3] = v.x; Nn[o * 3 + 1] = v.y; Nn[o * 3 + 2] = v.z;
      if (it.col || !c) { C[o * 3] = it.col.r; C[o * 3 + 1] = it.col.g; C[o * 3 + 2] = it.col.b; } else { C[o * 3] = c.getX(i); C[o * 3 + 1] = c.getY(i); C[o * 3 + 2] = c.getZ(i); }
      Bb[o * 4] = it.bob[0]; Bb[o * 4 + 1] = it.bob[1]; Bb[o * 4 + 2] = it.bob[2]; Bb[o * 4 + 3] = it.bob[3];
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('bob', new THREE.BufferAttribute(Bb, 4));
  g.computeBoundingSphere();
  return g;
}
// piers: [{ a:[x,z], b:[x,z], side normals }] — הרציפים של המרינה (world.areas pier_*); buoys: [[x, z, 'red'|'green'|'yellow']]
export function buildMarinaQ(piers, buoys, rng, atlas) {
  const cache = new Map();
  const typeGeo = (t, liv) => { const k = t + liv; if (!cache.has(k)) cache.set(k, buildShipQ(t, '', atlas, liv)); return cache.get(k); };
  const bodyI = [], glassI = [], farI = [];
  const farCache = new Map();
  const farGeo = (t, liv) => { const k = t + liv; if (!farCache.has(k)) farCache.set(k, farBoat(t, liv)); return farCache.get(k); };
  const total = MOOR.reduce((s, m) => s + m[1], 0);
  const pick = (maxL) => {
    for (let k = 0; k < 8; k++) { let r = rng() * total; for (const [t, w] of MOOR) { r -= w; if (r <= 0) { if (BOAT_T[t].real[0] <= maxL) return t; break; } } }
    return 'motor';
  };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  let boats = 0;
  for (const p of piers) {
    const dx = p.b[0] - p.a[0], dz = p.b[1] - p.a[1], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
    for (const sd of [1, -1]) {
      const nx = -uz * sd, nz = ux * sd; // מהרציף אל המים
      const maxL = sd === p.wide ? 21 : 15;
      let s = 4;
      while (s < len - 3) {
        const t = pick(maxL), T = BOAT_T[t];
        const L = T.real[0], B = T.real[1];
        if (s + B > len - 2) break;
        if (rng() < 0.3) { s += B + 2.5; continue; } // מקום פנוי
        const liv = Math.floor(rng() * T.lv.length);
        const geo = typeGeo(t, liv);
        const cx = p.a[0] + ux * (s + B / 2) + nx * (p.hw + 0.8 + L / 2), cz = p.a[1] + uz * (s + B / 2) + nz * (p.hw + 0.8 + L / 2);
        // החרטום אל הרציף: החרטום של המודל ל-‎−Z → מסובבים כך ש-‎−Z יפנה ל-‎(−n)
        const ang = Math.atan2(nx, nz);
        q.setFromAxisAngle(up, ang); m.compose(new THREE.Vector3(cx, 0.05, cz), q, one);
        const bob = [cx, cz, rng() * 6.28, Math.max(0.25, 1.4 - L * 0.06)];
        bodyI.push({ g: geo.body, m: m.clone(), bob });
        farI.push({ g: farGeo(t, liv), m: m.clone(), bob });
        glassI.push({ g: geo.glass, m: m.clone(), bob, col: new THREE.Color('#ffd9a0') });
        boats++;
        s += B + 2.2;
      }
    }
  }
  // מצופים: גוף בצבע, כובע, ואור בראש (מהבהב בלילה — השיידר)
  for (const [x, z, c] of buoys) {
    const g = createGB(), w = createGB();
    const colr = c === 'red' ? '#d0302a' : c === 'green' ? '#1f9a50' : '#f2c230';
    g.cyl(0, 0.2, 0, 0.9, 1.6, 'y', colr, 10, 0.8);
    g.cyl(0, 1.6, 0, 0.35, 1.6, 'y', colr, 6, 0.18);
    g.box(0, 2.5, 0, 0.6, 0.12, 0.6, '#2a2f35');
    w.box(0, 2.75, 0, 0.32, 0.32, 0.32, '#ffffff');
    m.makeTranslation(x, 0.05, z);
    const bob = [x, z, rng() * 6.28, 1.6];
    const bg = g.build();
    bodyI.push({ g: bg, m: m.clone(), bob });
    farI.push({ g: bg, m: m.clone(), bob });
    glassI.push({ g: w.build(), m: m.clone(), bob: [x, z, bob[2], -1.6], col: new THREE.Color(c === 'red' ? '#ff3020' : c === 'green' ? '#30ff70' : '#ffd040') }); // משרעת שלילית = מהבהב
  }
  let cx = 0, cz = 0; for (const it of bodyI) { cx += it.bob[0]; cz += it.bob[1]; } cx /= Math.max(1, bodyI.length); cz /= Math.max(1, bodyI.length);
  return { body: mergeBob(bodyI), glass: mergeBob(glassI), far: mergeBob(farI), boats, buoys: buoys.length, cx, cz };
}
// החומר המנדנד: stdMat עם bob בשיידר הקודקודים. glow — לחלונות ולאורות: הפליטה בצבע הקודקוד, ואורות המצופים מהבהבים
export function marinaMat(uTime, glow) {
  const m = glow
    ? new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x1a2028, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.25, metalness: 0.3 })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 bob;\nuniform float uTime;\nvarying float vBlink;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float amp = abs(bob.w), ph = bob.z;
        vec2 rel = transformed.xz - bob.xy;
        float heave = sin(uTime * 1.1 + ph) * 0.12 * amp;
        float roll = sin(uTime * 0.83 + ph * 1.7) * 0.035 * amp, pitch = sin(uTime * 0.67 + ph * 2.3) * 0.02 * amp;
        transformed.y += heave + rel.x * roll + rel.y * pitch;
        vBlink = bob.w < 0.0 ? step(0.72, fract(uTime * 0.5 + ph)) : 1.0;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBlink;');
    // r3-perf3: אותו שיידר לשני החומרים (תוכנית אחת במקום שתיים): בגוף הפליטה שחורה (ברירת המחדל), כך שהכפל לא משנה כלום
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb * vBlink;');
  };
  m.customProgramCacheKey = () => 'marina';
  return m;
}
