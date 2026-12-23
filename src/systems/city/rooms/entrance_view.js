// מה רואים מבחוץ מבעד לדלת הזכוכית: ציור פרספקטיבה של האולם שבפנים (תא באטלס השלטים של העיר — אפס קריאות ציור נוספות). d.view בוחר: lobby / clinic / police / garage / fire.
const mix = (a, b, k) => { const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`; };
const VIEWS = {
  lobby: { wall: '#d8c9ac', floor: '#c9bda4', ceil: '#efe9dc', dado: '#6d4a2e', back: '#8a6238', desk: '#7a5230', lamp: '#fff3d2' },
  clinic: { wall: '#cfe0df', floor: '#c3d0cf', ceil: '#f1f5f4', dado: '#2f8f8a', back: '#e6efee', desk: '#2f8f8a', lamp: '#ffffff', cross: true },
  er: { wall: '#d5dfe2', floor: '#b7c3c8', ceil: '#eef3f4', dado: '#b8453a', back: '#e9eff0', desk: '#a83228', lamp: '#ffffff', bed: true },
  police: { wall: '#d2c7b0', floor: '#cdc2a8', ceil: '#ece6d8', dado: '#24407a', back: '#1c3a7c', desk: '#80522c', lamp: '#fff3d2', star: true },
  garage: { wall: '#8d939a', floor: '#767d85', ceil: '#5b6169', dado: '#2c4a80', back: '#7f868e', lamp: '#f4f8ff', car: 'police', lanes: true },
  fire: { wall: '#cfc8ba', floor: '#8b9096', ceil: '#a9a69e', dado: '#a3302a', back: '#c9c2b4', lamp: '#fff6e0', car: 'fire', lanes: true },
};
export function drawView(g, w, h, id) {
  const V = VIEWS[id] || VIEWS.lobby, hy = h * 0.42, L = w * 0.24, R = w * 0.76, T = h * 0.2, B = h * 0.66;
  const poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const grad = (c0, c1, x0, y0, x1, y1) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, c0); q.addColorStop(1, c1); return q; };
  // u — רוחב −1..1, d — עומק 0 (פנים הזכוכית) .. 1 (הקיר האחורי), v — גובה 0 (רצפה) .. 1 (תקרה)
  const at = (u, d, v = 0) => { const k = 1 / (1 + d * 1.083), cx = w / 2, bot = h * 0.98, top = h * 0.02, X = cx + (u * w * 0.5) * k, Y0 = hy + (bot - hy) * k, Y1 = hy + (top - hy) * k; return [X, Y0 + (Y1 - Y0) * v]; };
  poly(grad(mix(V.ceil, '#000000', 0.18), V.ceil, 0, 0, 0, T), [0, 0], [w, 0], [R, T], [L, T]);
  poly(grad(V.floor, mix(V.floor, '#000000', 0.28), 0, B, 0, h), [0, h], [w, h], [R, B], [L, B]);
  for (const s of [0, 1]) { const x0 = s ? w : 0, x1 = s ? R : L; poly(grad(mix(V.wall, '#000000', 0.3), V.wall, x0, 0, x1, 0), [x0, 0], [x1, T], [x1, B], [x0, h]); const a = at(s ? 1 : -1, 0, 0.3), b = at(s ? 1 : -1, 1, 0.3); poly(grad(mix(V.dado, '#000000', 0.35), V.dado, x0, 0, x1, 0), [x0, a[1]], [x1, b[1]], [x1, B], [x0, h]); }
  poly(V.wall, [L, T], [R, T], [R, B], [L, B]);
  poly(V.back, [w * 0.36, T], [w * 0.64, T], [w * 0.64, B], [w * 0.36, B]); poly(V.dado, [L, h * 0.55], [w * 0.36, h * 0.55], [w * 0.36, B], [L, B]); poly(V.dado, [w * 0.64, h * 0.55], [R, h * 0.55], [R, B], [w * 0.64, B]);
  // רצפה: אריחים או קווי חניה, והשתקפות רכה
  g.strokeStyle = V.lanes ? 'rgba(255,214,80,.85)' : 'rgba(0,0,0,.13)'; g.lineWidth = V.lanes ? 5 : 2; for (const u of V.lanes ? [-0.66, 0.66] : [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75]) { const a = at(u, 0), b = at(u, 1); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  if (!V.lanes) for (const d of [0.12, 0.28, 0.48, 0.72]) { const a = at(-1, d), b = at(1, d); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  // מנורות תקרה
  g.shadowColor = V.lamp; g.shadowBlur = 14; for (const d of [0.12, 0.42, 0.8]) for (const u of [-0.42, 0.42]) poly(V.lamp, at(u - 0.16, d, 1), at(u + 0.16, d, 1), at(u + 0.16, d + 0.07, 1), at(u - 0.16, d + 0.07, 1)); g.shadowBlur = 0;
  // דלתות ותמונות בקירות הצד
  for (const s of [-1, 1]) { poly(mix(V.dado, '#2a1a10', 0.45), at(s, 0.5, 0), at(s, 0.78, 0), at(s, 0.78, 0.62), at(s, 0.5, 0.62)); poly('#f3ecdc', at(s, 0.14, 0.42), at(s, 0.36, 0.42), at(s, 0.36, 0.68), at(s, 0.14, 0.68)); poly(V.dado, at(s, 0.16, 0.45), at(s, 0.34, 0.45), at(s, 0.34, 0.65), at(s, 0.16, 0.65)); }
  const cx = w / 2, shadow = (x, y, rx) => { g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x, y, rx, rx * 0.13, 0, 0, 7); g.fill(); };
  if (V.desk) { // דלפק, פקיד וסמל
    const y = at(0, 0.62)[1], x0 = at(-0.4, 0.62)[0], x1 = at(0.4, 0.62)[0], dh = h * 0.135; shadow(cx, y, (x1 - x0) * 0.56);
    g.fillStyle = '#28344a'; g.fillRect(cx - 15, y - dh - 22, 30, 30); g.fillStyle = '#e0ae8b'; g.beginPath(); g.arc(cx, y - dh - 31, 10, 0, 7); g.fill(); g.fillStyle = '#22242c'; g.beginPath(); g.arc(cx, y - dh - 34, 10.5, 3.14, 6.29); g.fill(); g.fillRect(cx - 14, y - dh - 35, 28, 3);
    g.fillStyle = grad(V.desk, mix(V.desk, '#000000', 0.4), 0, y - dh, 0, y); g.fillRect(x0, y - dh, x1 - x0, dh); g.fillStyle = mix(V.desk, '#ffffff', 0.62); g.fillRect(x0 - 5, y - dh - 5, x1 - x0 + 10, 7); g.fillStyle = 'rgba(255,240,200,.5)'; g.fillRect(x0, y - 5, x1 - x0, 3); g.fillStyle = '#1b2230'; g.fillRect(cx + 26, y - dh - 27, 30, 20);
    const ey = T + h * 0.09; if (V.cross) { g.fillStyle = V.dado; g.beginPath(); g.arc(cx, ey, 19, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(cx - 13, ey); g.lineTo(cx - 5, ey); g.lineTo(cx - 1, ey - 9); g.lineTo(cx + 4, ey + 9); g.lineTo(cx + 7, ey); g.lineTo(cx + 13, ey); g.stroke(); }
    if (V.star) { g.fillStyle = '#e9eefb'; g.beginPath(); g.arc(cx, ey, 19, 0, 7); g.fill(); g.strokeStyle = '#1c3a7c'; g.lineWidth = 3; for (const r of [0, Math.PI]) { g.beginPath(); for (let i = 0; i < 4; i++) { const a = r - 1.5708 + (i * 6.2832) / 3; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * 14, ey + Math.sin(a) * 14); } g.stroke(); } }
    // ספסלים ועציצים מקדימה
    for (const s of [-1, 1]) { const p = at(s * 0.72, 0.2), q = 38; shadow(p[0], p[1], 40); g.fillStyle = mix(V.dado, '#101820', 0.15); g.fillRect(p[0] - q, p[1] - 30, q * 2, 9); g.fillRect(p[0] - q, p[1] - 58, q * 2, 24); g.fillStyle = '#30343a'; for (const e of [-0.8, 0.8]) g.fillRect(p[0] + e * q - 2, p[1] - 22, 4, 22); const f = at(s * 0.52, 0.86); g.fillStyle = '#5b4330'; g.fillRect(f[0] - 8, f[1] - 16, 16, 16); g.fillStyle = '#3d8a45'; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(f[0] + (i - 3) * 4, f[1] - 30 - Math.abs(((i * 5) % 4) - 2) * 3, 5, 14, (i - 3) * 0.28, 0, 7); g.fill(); } }
  }
  if (V.bed) { const p = at(-0.38, 0.3); shadow(p[0], p[1], 62); g.fillStyle = '#e9f0f2'; g.fillRect(p[0] - 56, p[1] - 44, 112, 15); g.fillStyle = '#4f9bd0'; g.fillRect(p[0] - 14, p[1] - 47, 70, 14); g.fillStyle = '#8d99a2'; g.fillRect(p[0] - 50, p[1] - 29, 4, 24); g.fillRect(p[0] + 46, p[1] - 29, 4, 24); }
  const wheel = (x, y, r) => { g.fillStyle = '#14161a'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#b9c0c7'; g.beginPath(); g.arc(x, y, r * 0.5, 0, 7); g.fill(); };
  if (V.car === 'police') for (const [u, d, k] of [[0.42, 0.72, 0.62], [-0.3, 0.3, 1]]) { // ניידת מלפנים
    const [x, y] = at(u, d), a = 74 * k, z = 1 * k; shadow(x, y, a * 1.1); g.fillStyle = '#15181d'; g.fillRect(x - a * 0.92, y - 24 * z, a * 0.3, 24 * z); g.fillRect(x + a * 0.62, y - 24 * z, a * 0.3, 24 * z);
    poly('#e9edf2', [x - a * 0.64, y - 92 * z], [x + a * 0.64, y - 92 * z], [x + a * 0.86, y - 54 * z], [x - a * 0.86, y - 54 * z]); poly('#24303d', [x - a * 0.58, y - 87 * z], [x + a * 0.58, y - 87 * z], [x + a * 0.74, y - 57 * z], [x - a * 0.74, y - 57 * z]); poly('#eef2f6', [x - a * 0.88, y - 55 * z], [x + a * 0.88, y - 55 * z], [x + a, y - 40 * z], [x + a, y - 13 * z], [x - a, y - 13 * z], [x - a, y - 40 * z]);
    g.fillStyle = '#1f55c0'; g.fillRect(x - a, y - 22 * z, a * 2, 6 * z); g.fillStyle = '#20262e'; g.fillRect(x - a * 0.45, y - 36 * z, a * 0.9, 11 * z); g.fillStyle = '#fff4c8'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * a * 0.74, y - 34 * z, 11 * z, 7 * z, 0, 0, 7); g.fill(); } g.fillStyle = '#e03a34'; g.fillRect(x - 30 * z, y - 100 * z, 28 * z, 9 * z); g.fillStyle = '#2f6fe6'; g.fillRect(x + 2 * z, y - 100 * z, 28 * z, 9 * z);
  }
  if (V.car === 'fire') for (const [u, d, k] of [[0.5, 0.62, 0.66], [-0.36, 0.28, 1]]) { // כבאית מלפנים
    const [x, y] = at(u, d), a = 80 * k, z = k; shadow(x, y, a * 1.1); wheel(x - a * 0.76, y - 13 * z, 15 * z); wheel(x + a * 0.76, y - 13 * z, 15 * z); g.fillStyle = grad('#d0322a', '#a1201b', 0, y - 160 * z, 0, y); g.fillRect(x - a, y - 158 * z, a * 2, 144 * z); g.fillStyle = '#f2efe8'; g.fillRect(x - a, y - 158 * z, a * 2, 13 * z);
    g.fillStyle = '#26333f'; g.fillRect(x - a * 0.88, y - 137 * z, a * 1.76, 52 * z); g.fillStyle = 'rgba(255,255,255,.22)'; poly('rgba(255,255,255,.2)', [x - a * 0.7, y - 137 * z], [x - a * 0.4, y - 137 * z], [x - a * 0.62, y - 85 * z], [x - a * 0.88, y - 85 * z]); g.fillStyle = '#f2c94c'; g.fillRect(x - a, y - 74 * z, a * 2, 8 * z); g.fillStyle = '#c3c9cf'; g.fillRect(x - a * 0.5, y - 60 * z, a, 24 * z); g.fillRect(x - a * 1.04, y - 26 * z, a * 2.08, 13 * z);
    g.fillStyle = '#fff4c8'; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * a * 0.76, y - 48 * z, 9 * z, 0, 7); g.fill(); } g.fillStyle = '#2f6fe6'; g.fillRect(x - a * 0.8, y - 169 * z, 36 * z, 11 * z); g.fillRect(x + a * 0.8 - 36 * z, y - 169 * z, 36 * z, 11 * z);
  }
  // אור רך מלמעלה ועמעום בקצוות
  const v = g.createRadialGradient(cx, h * 0.45, h * 0.25, cx, h * 0.5, w * 0.62); v.addColorStop(0, 'rgba(255,248,226,.12)'); v.addColorStop(1, 'rgba(10,14,22,.34)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
}
