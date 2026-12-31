// המעבורת לאי — הדגם (r5-port). דו-כיוונית: סיפון רכבים פתוח מקצה לקצה, טרקלין עם גשר פיקוד בצד אחד, ומעבר לנוסעים בצד השני.
// נבנה עם הבונה של ships_q.js (sb): אותו חומר ואותו אטלס — רשת אחת, קריאת ציור אחת. המידות: shared/ferry.js.
import * as THREE from 'three';
import { FERRY as F } from '../../shared/ferry.js';

const HULL = '#1d4f86', BAND = '#f4b62c', BOOT = '#8a3029', SUP = '#fbfaf4', DECK = '#7d868b', WALK = '#b9c2c4', BLUE = '#1f6fb0', DARK = '#2a2f35';

export function buildCarFerry(sb, atlas, name) {
  const { L, B, fb } = F, hb = B / 2, e = F.end, LU = atlas.lampUV;
  // ---------- הגוף: מתומן ארוך, סימטרי ----------
  const ring = (k, y) => [[-hb * k, 27], [-hb * k, -27], [-4.9 * k, -e], [4.9 * k, -e], [hb * k, -27], [hb * k, 27], [4.9 * k, e], [-4.9 * k, e]].map(([x, z]) => [x, y, z * (0.94 + 0.06 * k)]);
  const lev = [[0.86, -0.9, BOOT], [0.91, 0.35, HULL], [0.985, 1.45, BAND], [1, 1.72, HULL], [1, fb, null]];
  for (let k = 0; k + 1 < lev.length; k++) {
    const a = ring(lev[k][0], lev[k][1]), b = ring(lev[k + 1][0], lev[k + 1][1]);
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, mx = a[i][0] + a[j][0], mz = a[i][2] + a[j][2]; sb.f4([a[i], a[j], b[j], b[i]], [mx * (Math.abs(mz) < 20 ? 1 : 0.2), 0, mz], { c: lev[k][2], s: k ? [0.86, 0.86, 1, 1] : [0.6, 0.6, 0.9, 0.9] }); }
  }
  const deck = (x0, x1, z0, z1, c, y = fb, s) => sb.f4([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, 1, 0], { c, s });
  // הסיפון: הנתיבים, המעבר, והקצוות האלכסוניים
  deck(-hb, F.walk, -27, 27, DECK); deck(F.walk, hb, -27, 27, WALK);
  for (const s of [-1, 1]) sb.f4([[-hb, fb, s * 27], [hb, fb, s * 27], [4.9, fb, s * e], [-4.9, fb, s * e]], [0, 1, 0], { c: DECK });
  // ---------- דפנות: קיר נמוך עם מעקה ----------
  const bul = (p, q, h = 0.75) => {
    const n = [q[1] - p[1], 0, p[0] - q[0]], out = (p[0] + q[0]) * n[0] + (p[1] + q[1]) * n[2] * 0.05 > 0 ? 1 : -1, l = Math.hypot(n[0], n[2]) || 1, w = 0.16, ix = (-n[0] / l) * out * w, iz = (-n[2] / l) * out * w;
    const O = [[p[0], fb, p[1]], [q[0], fb, q[1]], [q[0], fb + h, q[1]], [p[0], fb + h, p[1]]], I = O.map((v) => [v[0] + ix, v[1], v[2] + iz]);
    sb.f4(O, [n[0] * out, 0, n[2] * out], { c: SUP }); sb.f4(I, [-n[0] * out, 0, -n[2] * out], { c: '#d5dadb', s: [0.7, 0.7, 1, 1] }); sb.f4([O[3], O[2], I[2], I[3]], [0, 1, 0], { c: BLUE });
    sb.rail([p[0] + ix / 2, fb + h, p[1] + iz / 2], [q[0] + ix / 2, fb + h, q[1] + iz / 2], 0.45);
  };
  bul([hb, -27], [hb, 27]); bul([-hb, -27], [-hb, 27]);
  for (const s of [-1, 1]) for (const d of [-1, 1]) bul([d * hb, s * 27], [d * 5.1, s * (e - 0.15)]);
  // ---------- סימון הסיפון ----------
  sb.near(() => {
    const y = fb + 0.02;
    for (let z = -28; z < 28; z += 4) deck(-0.09, 0.09, z, z + 2.2, '#f1efe4', y);
    for (const x of [F.lounge[1] + 0.25, F.walk - 0.32]) deck(x - 0.08, x + 0.08, -27, 27, '#f0b818', y);
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) deck(-4.6 + k * 1.05, -4.1 + k * 1.05, s * 29.6 - 0.45, s * 29.6 + 0.45, k % 2 ? '#1d1f21' : '#f0b818', y); // פס אזהרה לפני הרמפה
    for (const x of [-2.6, 2.5]) for (const z of [-22, 22]) { deck(x - 0.1, x + 0.1, z - 1.2, z + 1.2, '#f1efe4', y); }
  });
  // שפת המעבר: מדרגה צהובה נמוכה
  sb.box(F.walk + 0.07, fb, 0, 0.18, 0.28, 52, '#f0b818', { ao: 0.9 });
  // ---------- הטרקלין והגשר ----------
  const [x0, x1, hz] = F.lounge, cx = (x0 + x1) / 2, w = x1 - x0;
  sb.box(cx, fb, 0, w, 3.0, hz * 2, SUP, { trimS: 'prom', trimF: null, trimK: null, no: 't', ao: 0.82 });
  sb.slab(cx + 0.15, fb + 3.0, 0, w + 0.8, hz * 2 + 1.2, '#ffffff', '#5f8f9a', 0.24);
  sb.near(() => { // דלתות ופס כחול
    for (const z of [-14, 0, 14]) { sb.decal([x1 + 0.05, fb + 1.05, z], [1, 0, 0], [0, 1, 0], 1.1, 2.1, atlas.doorUV); }
    sb.f4([[x1 + 0.03, fb + 2.72, hz], [x1 + 0.03, fb + 2.72, -hz], [x1 + 0.03, fb + 2.98, -hz], [x1 + 0.03, fb + 2.98, hz]], [1, 0, 0], { c: BLUE });
  });
  const y2 = fb + 3.24;
  for (const s of [-1, 1]) {
    sb.rail([x1 + 0.45, y2, s * 5], [x1 + 0.45, y2, s * (hz + 0.4)]); sb.rail([x0 - 0.1, y2, s * 5], [x0 - 0.1, y2, s * (hz + 0.4)]); sb.rail([x0 - 0.1, y2, s * (hz + 0.4)], [x1 + 0.45, y2, s * (hz + 0.4)]);
    sb.near(() => { for (let k = 0; k < 4; k++) sb.box(cx, y2, s * (7.5 + k * 1.7), w * 0.7, 0.45, 0.5, k % 2 ? '#e0731d' : BLUE, { ao: 0.6 }); });
    // ארובה עם הסמל
    sb.box(cx, y2, s * 16.4, 1.5, 3.4, 2.4, HULL, { tx: 0.1, tz: 0.15, no: 't' }); sb.box(cx, y2 + 3.4, s * 16.4, 1.3, 0.6, 2.1, DARK, { top: '#15181b' });
    for (const d of [-1, 1]) sb.decal([cx + d * 0.79, y2 + 1.9, s * 16.4], [d, 0, 0], [0, 1, 0], 1.7, 1.7, atlas.emblemUV);
  }
  // גשר הפיקוד: חלונות לכל הכיוונים (מפליגים לשני הצדדים), כנף שבולטת מעל הסיפון
  sb.box(cx + 0.6, y2, 0, w + 1.4, 2.7, 7.2, SUP, { trim: 'bridge', no: 't', ao: 0.9 });
  sb.slab(cx + 0.7, y2 + 2.7, 0, w + 2.2, 8.2, '#ffffff', '#dfe3e2', 0.26);
  const yt = y2 + 2.96;
  sb.box(cx, yt, 0, 0.34, 4.2, 0.34, '#f0f1ee', { tx: 0.09, tz: 0.09 }); sb.cyl(cx, yt + 4.35, 0, 0.62, 0.7, 'y', '#f7f8f8', 8, 0.58, true); sb.cyl(cx, yt + 4.9, 0, 0.58, 0.4, 'y', '#ffffff', 8, 0.22); /* כיפת מכ"ם בראש התורן; שום קורה לא חוצה אותו */ sb.near(() => { sb.cyl(cx + 1, yt + 0.5, 1.6, 0.42, 0.8, 'y', '#f4f5f3', 8); });
  sb.lamp(cx, yt + 5.3, 0, 0.6, LU.white);
  sb.lamp(cx + 0.6 + (w + 1.4) / 2 + 0.75, y2 + 2.45, 0, 0.3, LU.green); sb.lamp(x0 - 0.3, y2 + 2.45, 0, 0.3, LU.red);
  // ---------- השם על הדפנות ----------
  const nm = atlas.name(name, '#ffffff', HULL);
  sb.near(() => { for (const d of [-1, 1]) for (const z of [-15, 15]) sb.decal([d * (hb * 0.965 + 0.12), 0.98, z], [d, 0, 0], [0, 1, 0], 8.4, 1.05, nm); });
  // ---------- המעבר: ספסלים, גלגלי הצלה, פנסים, ונוסעים ----------
  sb.near(() => {
    const bx = hb - 0.95;
    for (const z of [-19, -11, -3, 5, 13, 21]) { sb.box(bx, fb + 0.32, z, 0.5, 0.1, 2.2, '#b07d49', { bot: true }); sb.box(bx + 0.27, fb + 0.5, z, 0.07, 0.42, 2.2, '#b98a55'); for (const d of [-0.9, 0.9]) sb.box(bx, fb, z + d, 0.4, 0.32, 0.08, DARK, { no: 't' }); }
    for (const z of [-15, 1, 17]) for (const n of [-1, 1]) sb.decal([hb - 0.2 + n * 0.04, fb + 0.78, z], [n, 0, 0], [0, 1, 0], 0.8, 0.8, atlas.ringUV);
    for (const z of [-24, -8, 8, 24]) { sb.cyl(F.walk + 0.5, fb + 1.7, z, 0.06, 3.4, 'y', '#e8ebe9', 6); sb.box(F.walk + 0.5, fb + 3.4, z, 0.36, 0.24, 0.36, DARK); sb.lamp(F.walk + 0.5, fb + 3.3, z, 0.7, LU.white); }
    // נוסעים: גברים וילדים, נשענים על המעקה, יושבים ומסתכלים על הים
    const man = (x, z, rot, shirt, pants, hat, o = {}) => {
      const k = o.h || 1, y = fb, seat = o.seat, c = Math.cos(rot), s = Math.sin(rot), P = (a, b) => [x + a * c - b * s, z + a * s + b * c]; // a ימינה, b אחורה
      const leg = (d) => { if (seat) { const [ax, az] = P(d, -0.32); sb.box(ax, y, az, 0.15, 0.44, 0.15, pants); const [qx, qz] = P(d, -0.12); sb.box(qx, y + 0.42, qz, 0.17, 0.16, 0.17 + 0.34 * Math.abs(c), pants); } else { const [ax, az] = P(d, 0); sb.cyl(ax, y + 0.42 * k, az, 0.085 * k, 0.84 * k, 'y', pants, 6, 0.1 * k, false); } const [fx, fz] = P(d, seat ? -0.4 : -0.06); sb.box(fx, y, fz, 0.13, 0.08, 0.24, '#23211f'); };
      leg(-0.1 * k); leg(0.1 * k);
      const yb = seat ? y + 0.44 : y + 0.82 * k;
      sb.cyl(x, yb + 0.29 * k, z, 0.17 * k, 0.6 * k, 'y', shirt, 8, 0.21 * k);
      for (const d of [-1, 1]) { const [ax, az] = P(d * 0.25 * k, 0); sb.cyl(ax, yb + 0.3 * k, az, 0.055 * k, 0.56 * k, 'y', shirt, 6, 0.07 * k); const [hx, hz2] = P(d * 0.25 * k, -0.02); sb.box(hx, yb - 0.06 * k, hz2, 0.09, 0.1, 0.09, '#d9a47c'); }
      const yh = yb + 0.66 * k; sb.cyl(x, yh - 0.015, z, 0.055, 0.06, 'y', '#d39c74', 6, 0.055, false); sb.cyl(x, yh + 0.045, z, 0.07, 0.09, 'y', '#e0ad86', 8, 0.103, false); sb.cyl(x, yh + 0.14, z, 0.103, 0.1, 'y', '#e0ad86', 8, 0.1); sb.cyl(x, yh + 0.215, z, 0.1, 0.05, 'y', '#e0ad86', 8, 0.07);
      if (hat === 'cap') { sb.cyl(x, yh + 0.23, z, 0.12, 0.09, 'y', shirt === '#f2f2ee' ? BLUE : '#2c3a4a', 8, 0.09); const [vx, vz] = P(0, -0.15); sb.box(vx, yh + 0.18, vz, 0.18, 0.03, 0.14, '#2c3a4a'); } else if (hat === 'brim') { sb.cyl(x, yh + 0.2, z, 0.21, 0.03, 'y', '#1c1c1f', 10); sb.cyl(x, yh + 0.29, z, 0.12, 0.16, 'y', '#1c1c1f', 8, 0.11); } else { sb.cyl(x, yh + 0.225, z, 0.108, 0.07, 'y', '#3a2a1f', 8, 0.07); }
      if (o.beard) { const [vx, vz] = P(0, -0.07); sb.box(vx, yh - 0.02, vz, 0.15, 0.12, 0.09, '#4a3527'); }
    };
    const R = Math.PI / 2; // פנים אל הים (‎+x)
    man(hb - 0.55, -6.6, R, '#f2f2ee', '#23262b', 'brim', { beard: true }); man(hb - 0.55, -5.7, R, '#2f7fd1', '#2b3038', 'cap', { h: 0.66 });
    man(bx - 0.02, -11.4, -R, '#6b8f5a', '#3a3f46', 'cap', { seat: true }); man(bx - 0.02, -10.5, -R, '#e9e4d6', '#22252a', 'brim', { seat: true, beard: true });
    man(6.2, 9.2, 0.4, '#c8602f', '#39424d', 'cap'); man(6.9, 8.3, 2.7, '#f2f2ee', '#23262b', 'none', { beard: true });
    man(bx - 0.02, 21.2, -R, '#4c6f94', '#2b3038', 'none', { seat: true });
  });
  return { ...sb.build(), L, B, fb };
}

/** הרמפה (קצה אחד): מהציר (z=0) החוצה ל-‎-z, שטוחה. port/ferry.js מסובב אותה */
export function rampGeo() {
  const P = [], N = [], C = [], c = new THREE.Color();
  const box = (x0, x1, y0, y1, z0, z1, col) => {
    c.set(col);
    const q = (a, b, d, e, n, k) => { for (const v of [a, b, d, a, d, e]) { P.push(...v); N.push(...n); C.push(c.r * k, c.g * k, c.b * k); } };
    q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], 1); q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], 0.5);
    q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], 0.8); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], 0.8);
    q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], 0.85); q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], 0.85);
  };
  const w = F.rampW + 0.15, l = F.ramp + 0.25;
  box(-w, w, -0.2, 0, -l, 0, '#8b959a');
  for (let k = 0; k < 7; k++) box(-w + 0.25, w - 0.25, 0, 0.018, -0.5 - k * 0.66, -0.36 - k * 0.66, '#646e74');
  for (const s of [-1, 1]) box(s * w - 0.1, s * w + 0.1, -0.2, 0.3, -l + 0.5, 0, '#f0b818');
  return geo(P, N, C);
}
/** זרוע המחסום בקצה המזח: מהציר (x=0) ל-‎+x */
export function gateGeo() {
  const P = [], N = [], C = [], c = new THREE.Color();
  const box = (x0, x1, y0, y1, z0, z1, col) => { c.set(col); const V = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]; for (const [i, j, k, l, n, s] of [[1, 0, 3, 2, [0, 0, -1], 0.9], [4, 5, 6, 7, [0, 0, 1], 0.9], [3, 7, 6, 2, [0, 1, 0], 1], [0, 1, 5, 4, [0, -1, 0], 0.5], [5, 1, 2, 6, [1, 0, 0], 0.8], [0, 4, 7, 3, [-1, 0, 0], 0.8]]) for (const v of [i, j, k, i, k, l]) { P.push(...V[v]); N.push(...n); C.push(c.r * s, c.g * s, c.b * s); } };
  for (let k = 0; k < 6; k++) box(k * 0.92, (k + 1) * 0.92, -0.07, 0.07, -0.05, 0.05, k % 2 ? '#f4f4ef' : '#d3261f');
  return geo(P, N, C);
}
function geo(P, N, C) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; }
