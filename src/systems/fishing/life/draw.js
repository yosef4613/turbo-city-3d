// ציור דג מהצד על קנבס — ליומן שבטלפון, ללוח השיאים ולשלטים. הנתונים (צורה, צבעים, זנב, סימנים) מהמשחק הקודם (014 FSP).
// drawFish(g, sp, cx, cy, L, {silhouette, t}) — האף שמאלה, L = אורך כולל בפיקסלים. profile() משותף גם לדגם התלת־ממדי (fishgeo.js).

// חצי־גובה הגוף (ביחס לאורך) בנקודה t ∈ [0,1] מהאף אל שורש הזנב
export function profile(sp) {
  const eel = sp.girth < 0.08, long = sp.feature === 'snout' || sp.feature === 'bill';
  const H = sp.girth * 0.5 * (sp.feature === 'flat' ? 1.05 : 1);
  const end = eel ? H * 0.35 : Math.max(0.026, H * 0.26);
  const mid = eel ? 0.3 : 0.5 / (sp.peak || 1.4) + 0.04; // איפה הגוף הכי גבוה
  return (t) => {
    if (t <= mid) { const k = t / mid; const nose = long ? 0.16 : sp.feature === 'puff' ? 0.5 : sp.feature === 'bigmouth' ? 0.34 : 0.12; return H * (nose + (1 - nose) * Math.pow(Math.sin(k * Math.PI / 2), long ? 1.35 : 0.8)); }
    const k = (t - mid) / (1 - mid);
    return end + (H - end) * Math.pow(Math.cos(k * Math.PI / 2), eel ? 0.6 : 1.25);
  };
}

export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
const rnd = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export function drawFish(g, sp, cx, cy, L, o = {}) {
  const h = profile(sp), sil = !!o.silhouette, eel = sp.girth < 0.08;
  const bill = sp.feature === 'bill' ? 0.2 : sp.feature === 'snout' ? 0.05 : 0;
  const tailL = eel ? 0.04 : sp.tail === 'lunate' ? 0.15 : 0.17;
  const bodyL = L * (1 - tailL - bill * 0.9), x0 = cx - L / 2 + L * bill * 0.9;
  const wave = (t) => (eel ? Math.sin(t * Math.PI * 2.4 + 0.4) * L * 0.045 * Math.min(1, t * 2) : 0);
  const X = (t) => x0 + t * bodyL, Y = (t, s) => cy + wave(t) + s * h(t) * L;
  const back = sil ? '#2a3a46' : sp.back, belly = sil ? '#34495a' : sp.belly;
  const fin = sil ? '#2a3a46' : shade(sp.back, sp.feature === 'finlets' ? 1.0 : 1.18);
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';

  const poly = (pts, fill, stroke) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = Math.max(1, L * 0.006); g.stroke(); } };
  const H = sp.girth * 0.5 * L;

  // ---- זנב ----
  { const tx = X(1), ty = cy + wave(1), e = h(1) * L, W = L * tailL, S = Math.max(H * (sp.tail === 'lunate' ? 1.5 : 1.0), L * 0.07);
    g.beginPath(); g.moveTo(tx - L * 0.02, ty - e);
    if (sp.tail === 'round') { g.quadraticCurveTo(tx + W * 0.6, ty - S, tx + W, ty - S * 0.45); g.quadraticCurveTo(tx + W * 1.18, ty, tx + W, ty + S * 0.45); g.quadraticCurveTo(tx + W * 0.6, ty + S, tx - L * 0.02, ty + e); }
    else if (sp.tail === 'square') { g.lineTo(tx + W, ty - S * 0.85); g.quadraticCurveTo(tx + W * 0.85, ty, tx + W, ty + S * 0.85); g.lineTo(tx - L * 0.02, ty + e); }
    else if (sp.tail === 'lunate') { g.quadraticCurveTo(tx + W * 0.45, ty - S * 0.65, tx + W, ty - S); g.quadraticCurveTo(tx + W * 0.2, ty, tx + W, ty + S); g.quadraticCurveTo(tx + W * 0.45, ty + S * 0.65, tx - L * 0.02, ty + e); }
    else { g.quadraticCurveTo(tx + W * 0.5, ty - S * 0.55, tx + W, ty - S); g.quadraticCurveTo(tx + W * 0.6, ty - S * 0.25, tx + W * 0.45, ty); g.quadraticCurveTo(tx + W * 0.6, ty + S * 0.25, tx + W, ty + S); g.quadraticCurveTo(tx + W * 0.5, ty + S * 0.55, tx - L * 0.02, ty + e); }
    g.closePath(); g.fillStyle = fin; g.fill();
    if (!sil) { g.strokeStyle = shade(sp.back, 0.6); g.lineWidth = Math.max(1, L * 0.004); g.stroke(); g.globalAlpha = 0.5; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(tx, ty + i * e * 0.25); g.lineTo(tx + W * 0.8, ty + i * S * 0.24); g.stroke(); } g.globalAlpha = 1; }
  }
  // ---- סנפירים אחוריים (מאחורי הגוף) ----
  const dorsal = (a, b, rise, side = -1) => { const pts = []; for (let i = 0; i <= 6; i++) { const t = a + (b - a) * i / 6; pts.push([X(t), Y(t, side * 0.86)]); } for (let i = 6; i >= 0; i--) { const t = a + (b - a) * i / 6, k = Math.sin(Math.PI * Math.min(1, i / 6 * 0.86 + 0.14)); pts.push([X(t) + L * 0.035 * k, Y(t, side) + side * rise * L * k]); } poly(pts, fin, sil ? null : shade(sp.back, 0.6)); };
  if (eel) { dorsal(0.34, 0.99, sp.girth * 0.22, -1); dorsal(0.5, 0.99, sp.girth * 0.16, 1); }
  else if (sp.feature === 'bill') { dorsal(0.2, 0.4, sp.girth * 1.25, -1); dorsal(0.72, 0.82, sp.girth * 0.3, -1); }
  else if (sp.feature === 'snout') { dorsal(0.66, 0.84, sp.girth * 0.55, -1); dorsal(0.68, 0.85, sp.girth * 0.45, 1); }
  else if (sp.feature === 'flat') { dorsal(0.14, 0.92, sp.girth * 0.12, -1); dorsal(0.2, 0.92, sp.girth * 0.12, 1); }
  else if (sp.feature !== 'puff') { dorsal(0.3, 0.58, Math.max(0.05, sp.girth * 0.34), -1); dorsal(0.66, 0.84, Math.max(0.035, sp.girth * 0.22), 1); dorsal(0.4, 0.52, Math.max(0.03, sp.girth * 0.2), 1); }
  else { dorsal(0.68, 0.82, 0.07, -1); dorsal(0.68, 0.82, 0.05, 1); }
  if (sp.feature === 'finlets' || sp.feature === 'bill') for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const t = 0.74 + i * 0.05; poly([[X(t), Y(t, s * 0.95)], [X(t) + L * 0.03, Y(t, s) + s * L * 0.022], [X(t + 0.02), Y(t + 0.02, s * 0.95)]], sil ? fin : '#e8c33a'); }

  // ---- גוף ----
  const body = () => { g.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40; if (i) g.lineTo(X(t), Y(t, -1)); else g.moveTo(X(t), Y(t, -1)); } for (let i = 40; i >= 0; i--) { const t = i / 40; g.lineTo(X(t), Y(t, sp.feature === 'puff' ? 1.06 : 1)); } g.closePath(); };
  body();
  { const gr = g.createLinearGradient(0, cy - H, 0, cy + H); gr.addColorStop(0, sil ? back : shade(back, 0.82)); gr.addColorStop(0.36, back); gr.addColorStop(0.62, sil ? belly : shade(belly, 0.96)); gr.addColorStop(1, sil ? belly : shade(belly, 1.25)); g.fillStyle = gr; g.fill(); }
  if (!sil) {
    g.save(); body(); g.clip();
    const r = rnd(sp.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
    if (sp.pattern === 'scale') { g.strokeStyle = 'rgba(20,16,8,.28)'; g.lineWidth = Math.max(0.8, L * 0.004); const d = Math.max(5, L * 0.036); for (let y = cy - H, row = 0; y < cy + H; y += d * 0.7, row++) for (let x = X(0.24) + (row % 2) * d / 2; x < X(1); x += d) { g.beginPath(); g.arc(x, y, d * 0.55, -1.25, 1.25); g.stroke(); } }
    else if (sp.pattern === 'bars') { g.fillStyle = 'rgba(15,22,20,.30)'; for (let i = 0; i < 8; i++) { const t = 0.28 + i * 0.085; g.beginPath(); g.moveTo(X(t), cy - H * 1.1); g.quadraticCurveTo(X(t) + L * 0.035, cy - H * 0.2, X(t) + L * 0.005, cy + H * 0.5); g.quadraticCurveTo(X(t) + L * 0.012, cy - H * 0.2, X(t) - L * 0.03, cy - H * 1.1); g.fill(); } }
    else if (sp.pattern === 'spots') { const n = sp.feature === 'puff' ? 40 : 70; for (let i = 0; i < n; i++) { const t = 0.18 + r() * 0.78, s = -0.9 + r() * 1.3; g.fillStyle = i % 3 ? 'rgba(25,18,8,.42)' : 'rgba(255,245,215,.38)'; g.beginPath(); g.ellipse(X(t), cy + wave(t) + s * h(t) * L, L * (0.004 + r() * 0.01), L * (0.004 + r() * 0.007), 0, 0, 7); g.fill(); } }
    else if (sp.pattern === 'wave') { g.strokeStyle = 'rgba(8,24,34,.55)'; g.lineWidth = Math.max(1, L * 0.011); for (let i = 0; i < 12; i++) { const x = X(0.26 + i * 0.058); g.beginPath(); g.moveTo(x, cy - H); g.bezierCurveTo(x + L * 0.028, cy - H * 0.7, x - L * 0.022, cy - H * 0.42, x + L * 0.012, cy - H * 0.14); g.stroke(); } }
    // ברק לאורך הצד, וקו הצד
    g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = Math.max(1, H * 0.14); g.beginPath(); for (let i = 6; i <= 34; i++) { const t = i / 40; const y = cy + wave(t) - h(t) * L * 0.34; if (i === 6) g.moveTo(X(t), y); else g.lineTo(X(t), y); } g.stroke();
    g.strokeStyle = 'rgba(20,20,20,.30)'; g.lineWidth = Math.max(0.8, L * 0.0035); g.beginPath(); for (let i = 9; i <= 39; i++) { const t = i / 40, y = cy + wave(t) - h(t) * L * 0.04 * Math.sin(t * 3); if (i === 9) g.moveTo(X(t), y); else g.lineTo(X(t), y); } g.stroke();
    g.restore();
  }
  body(); g.strokeStyle = sil ? '#56707f' : shade(sp.back, 0.5); g.lineWidth = Math.max(1, L * 0.006); g.stroke();
  // ---- חרב / חוטם ----
  if (sp.feature === 'bill') poly([[X(0.035), Y(0.035, -0.55)], [cx - L / 2, cy - L * 0.004], [X(0.04), Y(0.04, 0.05)]], back);
  if (sp.feature === 'snout') poly([[X(0.03), Y(0.03, -0.9)], [X(0) - L * 0.05, cy + L * 0.006], [X(0.04), Y(0.04, 0.95)]], back);

  if (!sil) {
    const eel2 = eel ? 1.6 : 1;
    // זים, פה ועין
    g.strokeStyle = shade(sp.back, 0.55); g.lineWidth = Math.max(1, L * 0.007);
    const gt = sp.feature === 'bigmouth' ? 0.27 : 0.21;
    if (!eel) { g.beginPath(); g.moveTo(X(gt), Y(gt, -0.72)); g.quadraticCurveTo(X(gt + 0.055), cy + wave(gt), X(gt - 0.015), Y(gt - 0.015, 0.86)); g.stroke(); }
    const mouth = sp.feature === 'bigmouth' ? 0.13 : long(sp) ? 0.12 : 0.065;
    g.beginPath(); g.moveTo(X(0.004), Y(0, 0.15) + L * 0.004); g.quadraticCurveTo(X(mouth * 0.55), Y(mouth * 0.55, 0.34), X(mouth), Y(mouth, sp.feature === 'bigmouth' ? 0.45 : 0.22)); g.stroke();
    const et = sp.feature === 'flat' ? 0.1 : 0.1, er = Math.max(1.6, L * (sp.girth > 0.3 ? 0.028 : 0.019) / eel2);
    const eye = (t, s) => { g.fillStyle = '#f4efd8'; g.beginPath(); g.arc(X(t), cy + wave(t) + s * h(t) * L, er, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(X(t) - er * 0.1, cy + wave(t) + s * h(t) * L, er * 0.58, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X(t) - er * 0.3, cy + wave(t) + s * h(t) * L - er * 0.25, er * 0.2, 0, 7); g.fill(); };
    eye(et, -0.34);
    if (sp.feature === 'flat') eye(0.17, -0.5);
    if (sp.feature === 'gold') { g.strokeStyle = '#e8b93a'; g.lineWidth = Math.max(2, L * 0.016); g.beginPath(); g.moveTo(X(0.13), Y(0.13, -0.86)); g.quadraticCurveTo(X(0.155), Y(0.155, -0.6), X(0.15), Y(0.15, -0.24)); g.stroke(); g.fillStyle = 'rgba(30,25,30,.55)'; g.beginPath(); g.ellipse(X(0.235), Y(0.235, -0.45), L * 0.016, L * 0.022, 0, 0, 7); g.fill(); }
    // סנפיר חזה
    if (!eel) { const t = 0.27; poly([[X(t), Y(t, 0.2)], [X(t + 0.12), Y(t + 0.12, 0.34)], [X(t + 0.1), Y(t + 0.1, 0.72)], [X(t + 0.01), Y(t + 0.01, 0.42)]], shade(sp.back, 1.32), shade(sp.back, 0.7)); }
    // שפמים
    if (sp.feature === 'barb' || sp.feature === 'whisk') { g.strokeStyle = shade(sp.back, 0.7); g.lineWidth = Math.max(1, L * 0.006); const k = sp.feature === 'whisk' ? 1.9 : 1; for (const [dx, dy] of [[-0.035, 0.05], [0.012, 0.062]]) { g.beginPath(); g.moveTo(X(0.03), Y(0.03, 0.5)); g.quadraticCurveTo(X(0.02) + dx * L * 0.4 * k, Y(0.03, 0.7) + dy * L * 0.4 * k, X(0.02) + dx * L * k, Y(0.03, 0.6) + dy * L * k); g.stroke(); } }
    if (sp.feature === 'puff') { g.strokeStyle = 'rgba(60,55,40,.75)'; g.lineWidth = Math.max(1, L * 0.006); for (let i = 0; i < 22; i++) { const t = 0.2 + (i % 11) * 0.06, s = i < 11 ? -1 : 1; g.beginPath(); g.moveTo(X(t), Y(t, s)); g.lineTo(X(t) + L * 0.012, Y(t, s) + s * L * 0.022); g.stroke(); } }
  }
  g.restore();
}
function long(sp) { return sp.feature === 'snout' || sp.feature === 'bill'; }

// קנבס מוכן עם דג (שקוף) — ליומן
export function fishCanvas(sp, w, h, o = {}) {
  const c = document.createElement('canvas'), d = o.dpr || 2;
  c.width = Math.round(w * d); c.height = Math.round(h * d); c.style.width = w + 'px'; c.style.height = h + 'px';
  const g = c.getContext('2d'); g.scale(d, d);
  const L = Math.min(w * 0.94, h / Math.max(0.3, sp.girth * 1.55));
  drawFish(g, sp, w / 2, h / 2, L, o);
  return c;
}
