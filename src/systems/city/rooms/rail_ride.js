// מה שרואים מחלונות הקרון בנסיעה: העיר האמיתית לאורך המסילה (הבניינים, הכבישים, הקרקע והים מנתוני העולם), המסילה, עמודי הקטנרי ושתי התחנות.
// הכול רשת אחת בחומר אחד (+ שמיים + שלטי התחנות) שזזה מתחת לקרון: הקרון עומד, והעולם עובר. נבנה ביציאה לדרך ומשתחרר בהגעה.
// הצירים בקרון: ‎+x — קדימה, z — ימינה. בין שתי תחנות רחוקות מדלגים על האמצע במנהרה.
import * as THREE from 'three';
import { heightAt, isWater } from '../../../shared/terrain.js';
import { RAIL } from '../../../shared/rail.js';
import { expMat, FONT } from './kit_signs.js';

const LEG = 310, SIDE = 135, FLOOR = 1.12; // אורך הקטע שרואים מכל צד (מ'), כמה רחוק מהמסילה, ורצפת הקרון מעל ראש המסילה
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** פרופיל הנסיעה: {T, D, cut} ו-at(t) → {s (מ' מהתחנה), v, tunnel 0..1} */
export function profile(dist) {
  const cut = dist > LEG * 2 + 60 ? dist - LEG * 2 : 0, D = dist - cut, T = clamp(9 + D / 42, 13, 23), up = 4.2, dn = 5.2, V = D / (T - (up + dn) / 2);
  const pos = (t) => (t <= 0 ? 0 : t < up ? (V * t * t) / (2 * up) : t < T - dn ? V * (t - up / 2) : t < T ? D - (V * (T - t) ** 2) / (2 * dn) : D);
  const mid = D / 2, tm = cut ? up / 2 + mid / V : 0;
  return { T, D, cut, V, at(t) { const d = pos(t), s = cut && t >= tm ? d + cut : d, v = t <= 0 || t >= T ? 0 : t < up ? (V * t) / up : t < T - dn ? V : (V * (T - t)) / dn; return { s, v, tunnel: cut ? clamp(1.35 - Math.abs(t - tm) / 0.75, 0, 1) : 0 }; } };
}

const shade = (hex, k) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
const WALL = { house: ['#e8d9b8', '#d9c3a0', '#f0e6d2', '#cfa988'], stone: ['#d8c39a', '#c9b084', '#e2d2ae'], white: ['#f1efe8', '#e4e6e8'], glass: ['#8fb4c8', '#7fa3b8', '#a9c3d0'], tower: ['#9fb6c6', '#c7d0d6'], apartment: ['#e3d6c0', '#d6c8b4', '#cdd3d2'], office: ['#b9c2c8', '#cfc9bd'], villa: ['#f3ead6', '#e6d3b4'], warehouse: ['#a9b4ba', '#8f9ea8'], containers: ['#b8453a', '#2f6f9f', '#d08a2a', '#3f8a5a'], fisher: ['#6fa3b8', '#d9b46a', '#c96f52', '#e8e2d2'] };
const ROOF = { house: '#b0563a', villa: '#a8553c', stone: '#c2ab80', fisher: '#8a5a44', farm: '#9a4a38' };

function facade(night) { // אריח של 3 × 3 מ': הקיר לבן (נצבע בקודקודים), חלון כהה ביום ומואר (חלקם) בלילה. 4×4 חלונות
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), q = N / 4; g.fillStyle = night ? '#4a5268' : '#ffffff'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const lit = (i * 7 + j * 5 + i * j) % 5 < 2; g.fillStyle = night ? (lit ? '#ffd98a' : '#1a2233') : (i + j) % 3 ? '#5f7f94' : '#7d9db0'; g.fillRect(i * q + q * 0.24, j * q + q * 0.2, q * 0.52, q * 0.5); if (!night) { g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(i * q + q * 0.24, j * q + q * 0.2, q * 0.52, q * 0.07); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function skyTex(night, dusk) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const g = cv.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 200);
  for (const [k, c] of night ? [[0, '#070b18'], [0.7, '#141c34'], [1, '#2a3350']] : dusk ? [[0, '#4f6fa6'], [0.6, '#e8a673'], [1, '#ffdca0']] : [[0, '#5f9fd8'], [0.7, '#a9d0ea'], [1, '#e2eef2']]) l.addColorStop(k, c); g.fillStyle = l; g.fillRect(0, 0, 1024, 256);
  if (night) { g.fillStyle = '#dfe6ff'; for (let i = 0; i < 120; i++) g.fillRect((i * 331) % 1024, (i * 97) % 150, 1.6, 1.6); } else { g.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 9; i++) for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse((i * 117 + k * 22) % 1024, 62 + (i % 4) * 24 - (k % 2) * 7, 24, 8, 0, 0, 7); g.fill(); } }
  for (const [y, a, c] of night ? [[186, 16, '#141a2c'], [204, 10, '#0f1524']] : [[184, 18, '#8fb0c0'], [203, 11, '#7d9f8f']]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, 256); for (let x = 0; x <= 1024; x += 8) { const u = (x / 1024) * Math.PI * 2; g.lineTo(x, y - a * (0.5 + 0.5 * Math.sin(u * 3 + y)) - a * 0.4 * Math.sin(u * 7)); } g.lineTo(1024, 256); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}

export function buildRide({ world, line, trip, U, tod }) {
  const { path, st, idx } = line, A = st[idx.get(trip.from)], B = st[idx.get(trip.to)], dir = trip.dir, prof = profile(trip.dist), off = RAIL.track * dir;
  const night = tod < 5.8 || tod > 19.3, dusk = !night && (tod < 7 || tod > 17.6), S = (d) => A.s + dir * d;
  const pos = [], uv = [], col = [], ix = [], q = {}, haze = new THREE.Color(night ? '#5a6690' : dusk ? '#f0c69a' : '#d5e4ea');
  // הדוגמאות לאורך שני הקטעים שרואים: כל 20 מ'
  const legs = prof.cut ? [[-70, LEG + 50], [trip.dist - LEG - 50, trip.dist + 70]] : [[-70, trip.dist + 70]], samples = [];
  legs.forEach(([a, b], li) => { for (let d = a; d <= b + 0.1; d += 20) { path.at(S(d), q); samples.push({ d, li, x: q.x, z: q.z, tx: q.tx * dir, tz: q.tz * dir, y: q.y }); } });
  const near = (x, z) => { let m = 1e9, r = null; for (const p of samples) { const e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < m) { m = e; r = p; } } return [Math.sqrt(m), r]; };
  const C0 = new THREE.Color(), V = (x, y, z, u, w, c, k = 1) => { const n = pos.length / 3; pos.push(x, y, z); uv.push(u, w); C0.setRGB(c[0], c[1], c[2]).lerp(haze, k < 0 ? 0 : clamp((k - 45) / 130, 0, 0.72)); col.push(C0.r, C0.g, C0.b); return n; };
  const quad = (a, b, c, d, cl, k, uvs = null) => { const t = uvs || [[0, 0], [0, 0], [0, 0], [0, 0]], i = V(...a, ...t[0], cl, k); V(...b, ...t[1], cl, k); V(...c, ...t[2], cl, k); V(...d, ...t[3], cl, k); ix.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const dk = night ? 1.55 : 1; // בלילה הדוגמה עצמה כהה (facade), ולכן הצבע חזק יותר
  // הקרקע: סרט משני צדי המסילה
  const LAT = [-150, -85, -45, -22, -9, 9, 22, 45, 85, 150], P = (p, o) => [p.x - p.tz * o, p.z + p.tx * o];
  for (let i = 1; i < samples.length; i++) { const a = samples[i - 1], b = samples[i]; if (a.li !== b.li) continue; for (let j = 1; j < LAT.length; j++) {
    const a0 = P(a, LAT[j - 1]), a1 = P(a, LAT[j]), b0 = P(b, LAT[j - 1]), b1 = P(b, LAT[j]), mx = (a0[0] + b1[0]) / 2, mz = (a0[1] + b1[1]) / 2, wet = isWater(mx, mz), h = (p) => (wet ? Math.max(-0.4, Math.min(heightAt(...p), 0.2)) : heightAt(...p));
    const c = shade(wet ? '#2f86a6' : (i + j) % 3 ? '#8fa86a' : '#9ab074', dk), k = Math.abs(LAT[j - 1] + LAT[j]) / 2; quad([a0[0], h(a0), a0[1]], [a1[0], h(a1), a1[1]], [b1[0], h(b1), b1[1]], [b0[0], h(b0), b0[1]], c, k);
  } }
  // הכבישים
  const box = samples.reduce((m, p) => [Math.min(m[0], p.x), Math.min(m[1], p.z), Math.max(m[2], p.x), Math.max(m[3], p.z)], [1e9, 1e9, -1e9, -1e9]), inBox = (x, z, r) => x > box[0] - r && x < box[2] + r && z > box[1] - r && z < box[3] + r;
  for (const e of world.roads.edges) { const pt = e.pts; if (!pt || !pt.some((p) => inBox(p[0], p[1], 130))) continue; const hw = Math.max(3, (e.w || e.width || 9) / 2), cl = shade('#6c7076', dk); for (let i = 1; i < pt.length; i++) { const [ax, az] = pt[i - 1], [bx, bz] = pt[i], [k] = near((ax + bx) / 2, (az + bz) / 2); if (k > 125) continue; const L = Math.hypot(bx - ax, bz - az) || 1, nx = (-(bz - az) / L) * hw, nz = ((bx - ax) / L) * hw, ya = heightAt(ax, az) + 0.35, yb = heightAt(bx, bz) + 0.35; quad([ax + nx, ya, az + nz], [bx + nx, yb, bz + nz], [bx - nx, yb, bz - nz], [ax - nx, ya, az - nz], cl, k); } }
  // הבניינים: המצולע והגובה האמיתיים
  let nb = 0; for (const b of world.buildings) {
    const p0 = b.poly && b.poly[0]; if (!p0 || !inBox(p0[0], p0[1], SIDE)) continue; const n = b.poly.length, cx = b.poly.reduce((s, p) => s + p[0], 0) / n, cz = b.poly.reduce((s, p) => s + p[1], 0) / n, [k, np] = near(cx, cz); if (k > SIDE || nb > 420) continue;
    if (b.poly.some((p) => Math.abs((p[0] - np.x) * -np.tz + (p[1] - np.z) * np.tx) < 5.2 && Math.abs((p[0] - np.x) * np.tx + (p[1] - np.z) * np.tz) < 12)) continue; nb++;
    const W = WALL[b.style] || WALL.house, base = W[b.id % W.length], y0 = heightAt(cx, cz) - 1, y1 = y0 + 1 + (b.h || 6), plain = b.style === 'containers' || b.style === 'warehouse' || b.style === 'hall'; let u = 0, area = 0; for (let i = 0; i < n; i++) { const a = b.poly[i], c = b.poly[(i + 1) % n]; area += a[0] * c[1] - c[0] * a[1]; }
    for (let i = 0; i < n; i++) { let a = b.poly[i], c = b.poly[(i + 1) % n]; if (area < 0) [a, c] = [c, a]; const L = Math.hypot(c[0] - a[0], c[1] - a[1]), nx = (c[1] - a[1]) / (L || 1), cl = shade(base, dk * (0.8 + 0.2 * nx)), v1 = (y1 - y0) / 12, u1 = L / 12; quad([a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], cl, k, plain ? null : [[u, 0], [u + u1, 0], [u + u1, v1], [u, v1]]); u += u1; }
    const rc = shade(ROOF[b.style] || '#b9b4a8', dk * 0.95), pitched = (b.style === 'house' || b.style === 'villa' || b.style === 'fisher') && n === 4; const f = pos.length / 3; for (const p of b.poly) V(p[0], y1, p[1], 0, 0, rc, k); if (pitched) { const t = V(cx, y1 + 2.1, cz, 0, 0, shade(ROOF[b.style], dk * 1.12), k); for (let i = 0; i < n; i++) ix.push(f + i, f + ((i + 1) % n), t); } else for (let i = 1; i < n - 1; i++) ix.push(f, f + i, f + i + 1);
  }
  // המסילה: סיפון הגשר, פסים ומעקה; עמודי קטנרי כל 40 מ', ועצים במקום פנוי
  const deck = shade('#a8aaa6', dk), rail = shade('#6a6f74', dk), wall = shade('#c3c2ba', dk), mast = shade('#56606a', dk);
  const bar = (a, b, o0, o1, y, c) => { const p0 = P(a, o0), p1 = P(a, o1), r0 = P(b, o0), r1 = P(b, o1); quad([p0[0], a.y + y, p0[1]], [p1[0], a.y + y, p1[1]], [r1[0], b.y + y, r1[1]], [r0[0], b.y + y, r0[1]], c, -1); };
  const upr = (a, b, o, y0, y1, c) => { const p = P(a, o), r = P(b, o); quad([p[0], a.y + y0, p[1]], [r[0], b.y + y0, r[1]], [r[0], b.y + y1, r[1]], [p[0], a.y + y1, p[1]], c, -1); };
  const post = (x, z, y0, y1, w, c, k = -1) => { for (const [dx, dz] of [[1, 0], [0, 1]]) quad([x - dx * w, y0, z - dz * w], [x + dx * w, y0, z + dz * w], [x + dx * w, y1, z + dz * w], [x - dx * w, y1, z - dz * w], c, k); };
  const inSt = (d) => Math.abs(d) < 38 || Math.abs(d - trip.dist) < 38;
  for (let i = 1; i < samples.length; i++) { const a = samples[i - 1], b = samples[i]; if (a.li !== b.li) continue;
    bar(a, b, -RAIL.hw, RAIL.hw, -0.5, deck); for (const t of [-2, 2]) { bar(a, b, t - 1.3, t + 1.3, -0.3, shade('#8a7f72', dk)); for (const g of [-0.72, 0.72]) bar(a, b, t + g - 0.05, t + g + 0.05, 0, shade('#dfe3e6', dk)); }
    for (const s of [-1, 1]) { upr(a, b, s * RAIL.hw, -1.7, 0.35, wall); upr(a, b, s * (RAIL.hw - 0.05), 0.85, 0.93, rail); }
    if (i % 2 && !inSt(a.d)) for (const s of [-1, 1]) { const p = P(a, s * (RAIL.hw + 0.2)); post(p[0], p[1], a.y - 1, a.y + 7, 0.12, mast); const c = P(a, s * 1.6); quad([p[0], a.y + 6.4, p[1]], [c[0], a.y + 6.0, c[1]], [c[0], a.y + 6.12, c[1]], [p[0], a.y + 6.55, p[1]], mast, -1); }
    if (night) for (const s of [-1, 1]) { const c = P(a, s * 13), y = heightAt(c[0], c[1]); post(c[0], c[1], y, y + 7, 0.08, mast, 13); const L = [2.2, 1.9, 1.4], u = [[0.125, 0.885], [0.13, 0.885], [0.13, 0.89], [0.125, 0.89]]; for (const [dx, dz] of [[1, 0], [0, 1]]) quad([c[0] - dx * 0.4, y + 6.8, c[1] - dz * 0.4], [c[0] + dx * 0.4, y + 6.8, c[1] + dz * 0.4], [c[0] + dx * 0.4, y + 7.4, c[1] + dz * 0.4], [c[0] - dx * 0.4, y + 7.4, c[1] - dz * 0.4], L, -1, u); } // פנסי רחוב
    for (let j = 0; j < 3; j++) { const o = (j % 2 ? 1 : -1) * (15 + ((i * 37 + j * 53) % 50)), c = P(a, o), y = heightAt(c[0], c[1]); if (isWater(c[0], c[1]) || (i * 7 + j * 3) % 5 < 2) continue; const h = 5 + ((i + j) % 4), g = shade(['#4f8a45', '#5f9a4c', '#3f7a42'][(i + j) % 3], dk), k = Math.abs(o); post(c[0], c[1], y, y + h * 0.45, 0.2, shade('#6b4c33', dk), k); const f = V(c[0], y + h * 1.25, c[1], 0, 0, g.map((v) => v * 1.15), k), R = h * 0.36; for (let m = 0; m < 6; m++) V(c[0] + Math.cos(m * 1.047) * R, y + h * 0.42, c[1] + Math.sin(m * 1.047) * R, 0, 0, g.map((v) => v * (0.8 + 0.06 * m)), k); for (let m = 0; m < 6; m++) ix.push(f, f + 1 + m, f + 1 + ((m + 1) % 6)); }
  }
  // שתי התחנות: רציף, קיר אחורי, גג ועמודים. השלטים — ברשת משלהם
  const sp = [], su = [], si = [];
  [[A, 0, 0], [B, trip.dist, 1]].forEach(([Q, d0, cell]) => {
    for (let d = d0 - 36; d < d0 + 36 - 0.1; d += 12) { path.at(S(d), q); const a = { x: q.x, z: q.z, tx: q.tx * dir, tz: q.tz * dir, y: q.y }; path.at(S(d + 12), q); const b = { x: q.x, z: q.z, tx: q.tx * dir, tz: q.tz * dir, y: q.y };
      for (const s of [-1, 1]) { const o0 = s * RAIL.hw, o1 = s * (RAIL.hw + RAIL.platformW); bar(a, b, o0, o1, FLOOR - 0.03, shade('#c9c5ba', dk)); bar(a, b, o0, o0 + s * 0.35, FLOOR - 0.01, shade('#f2c230', dk)); upr(a, b, o0, -0.6, FLOOR, shade('#8d8c86', dk)); upr(a, b, o1, FLOOR, FLOOR + 1.1, shade('#6d1620', dk)); upr(a, b, o1, FLOOR + 2.9, FLOOR + 3.5, shade('#6d1620', dk)); bar(a, b, o0 + s * 0.3, o1 + s * 0.3, FLOOR + 3.4, shade(night ? '#ffe7b0' : '#eee9dc', night ? 2.4 : 1));
        const c = P(a, o1 - s * 1.1); post(c[0], c[1], a.y + FLOOR, a.y + FLOOR + 3.4, 0.13, shade('#24364a', dk)); // עמוד, ונוסע שמחכה
        { const e = P(a, o1 - s * (2.0 + ((d + s) % 3) * 0.3)), cl = shade(['#2b3a55', '#4a3a2e', '#26282e', '#5a2a2e'][Math.abs(Math.round(d + s)) % 4], dk), y = a.y + FLOOR; post(e[0] + 1, e[1], y, y + 1.45, 0.2, cl); post(e[0] + 1, e[1], y + 1.47, y + 1.72, 0.1, shade('#d2a07c', dk)); }
        if ((Math.round((d - d0 + 36) / 12) % 2) === 0) { const m = P(a, o1 - s * 0.12), e = P(b, o1 - s * 0.12), y = a.y + FLOOR + 1.75, L = Math.hypot(e[0] - m[0], e[1] - m[1]), ux = (e[0] - m[0]) / L, uz = (e[1] - m[1]) / L, x0 = m[0] + ux * 2.5, z0 = m[1] + uz * 2.5, x1 = m[0] + ux * 9.5, z1 = m[1] + uz * 9.5, n = sp.length / 3, v0 = cell ? 0 : 0.5, fl = s < 0; sp.push(x0, y, z0, x1, y, z1, x1, y + 0.98, z1, x0, y + 0.98, z0); const l = fl ? 0 : 1, r = fl ? 1 : 0; su.push(l, v0, r, v0, r, v0 + 0.5, l, v0 + 0.5); si.push(n, n + 1, n + 2, n, n + 2, n + 3); }
      } }
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(ix);
  // אותה תצורה כמו חומר השלטים של הערכה (map + צבעי קודקודים + alphaTest) — אין תוכנית שיידר חדשה
  const mk = (map) => { const m = new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide }); m.fog = false; m.name = 'rail-ride'; expMat(m, U); return m; };
  const mWorld = mk(facade(night)), city = new THREE.Mesh(geo, mWorld); city.frustumCulled = false; city.name = 'ride-city';
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 292; { const g = cv.getContext('2d'); [A, B].forEach((Q, i) => { const y = i * 146; g.fillStyle = '#f3ead4'; g.fillRect(0, y, 1024, 146); g.fillStyle = '#6d1620'; g.fillRect(8, y + 8, 1008, 130); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f8efda'; let f = 92; g.font = `900 ${f}px ${FONT}`; const w = g.measureText(Q.short).width; if (w > 940) g.font = `900 ${(f * 940) / w}px ${FONT}`; g.fillText(Q.short, 512, y + 78); }); }
  const tS = new THREE.CanvasTexture(cv); tS.colorSpace = THREE.SRGBColorSpace; tS.anisotropy = 4; const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); gs.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); gs.setAttribute('color', new THREE.Float32BufferAttribute(new Array(sp.length).fill(1), 3)); gs.setIndex(si); const mSign = mk(tS), signs = new THREE.Mesh(gs, mSign); signs.frustumCulled = false; signs.name = 'ride-signs';
  const gSky = new THREE.CylinderGeometry(330, 330, 170, 40, 1, true); gSky.setAttribute('color', new THREE.Float32BufferAttribute(new Array(gSky.attributes.position.count * 3).fill(1), 3)); const mSky = mk(skyTex(night, dusk)), sky = new THREE.Mesh(gSky, mSky); sky.position.y = 43; sky.frustumCulled = false; sky.name = 'ride-sky';
  // המנהרה: גליל כהה סביב הקרון עם פסי אור שרצים
  const gt = new THREE.CylinderGeometry(6.4, 6.4, 90, 14, 1, true); gt.rotateZ(Math.PI / 2); gt.setAttribute('color', new THREE.Float32BufferAttribute(new Array(gt.attributes.position.count * 3).fill(1), 3)); const tc = document.createElement('canvas'); tc.width = 64; tc.height = 128; { const g = tc.getContext('2d'); g.fillStyle = '#15171c'; g.fillRect(0, 0, 64, 128); g.fillStyle = '#262a31'; g.fillRect(0, 0, 64, 10); g.fillStyle = '#ffd98a'; for (const x of [8, 40]) g.fillRect(x, 56, 5, 14); } const tT = new THREE.CanvasTexture(tc); tT.colorSpace = THREE.SRGBColorSpace; tT.wrapS = tT.wrapT = THREE.RepeatWrapping; tT.repeat.set(4, 9); const mT = mk(tT), tunnel = new THREE.Mesh(gt, mT); tunnel.position.y = 1; tunnel.frustumCulled = false; tunnel.visible = false; tunnel.name = 'ride-tunnel';
  const rig = new THREE.Group(), pivot = new THREE.Group(); pivot.add(city, signs); rig.add(pivot, sky, tunnel); rig.name = 'rail-ride';
  let s1 = 0;
  return {
    group: rig, prof, buildings: nb, tris: ix.length / 3 | 0, info: () => ({ s: s1, tunnel: tunnel.visible }),
    /** t — שניות מהיציאה */
    update(t) {
      const p = prof.at(t); s1 = p.s; path.at(S(p.s), q); const tx = q.tx * dir, tz = q.tz * dir, a = Math.atan2(tz, tx); // הכיוון מוחלק על אורך הקרון
      path.at(S(p.s + 9), q); const fx = q.x, fz = q.z, fy = q.y; path.at(S(p.s - 9), q); const ang = Math.hypot(fx - q.x, fz - q.z) > 1 ? Math.atan2(fz - q.z, fx - q.x) : a, bx = (fx + q.x) / 2, bz = (fz + q.z) / 2, by = (fy + q.y) / 2, c = Math.cos(ang), s = Math.sin(ang);
      const wx = bx - s * Math.abs(off), wz = bz + c * Math.abs(off); // נוסעים בימין
      pivot.rotation.y = ang; pivot.position.set(-(wx * c + wz * s), -(by + FLOOR), -(-wx * s + wz * c)); sky.rotation.y = ang;
      const dark = p.tunnel > 0.35; tunnel.visible = dark; pivot.visible = sky.visible = !dark; tT.offset.y = (t * 5) % 1; return p;
    },
    dispose() { rig.removeFromParent(); for (const m of [mWorld, mSign, mSky, mT]) { m.map.dispose(); m.dispose(); } for (const g of [geo, gs, gSky, gt]) g.dispose(); },
  };
}
