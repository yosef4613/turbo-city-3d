// השלטים של אזור התחזוקה — תאים באטלס השלטים של העיר (env.signBoard): בלי קריאת ציור משלהם.
import * as THREE from 'three';
import { FONT } from '../../brands.js';
import { G } from './kit.js';

export function signKit(board) {
  const txt = (g, s, x, y, size, c, w = 900, max = 1e9) => { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; let q = size; do { g.font = `${w} ${q}px ${FONT}`; q -= 2; } while (q > 10 && g.measureText(s).width > max); g.fillText(s, x, y); };
  const cell = (w, h, draw, max = 512) => (board ? board.cell(w, h, draw, max) : null), geo = (c, q, x, y, z, em) => { if (board && c != null) board.add(c, q, x, G + y, z, 0, em); }, nums = new Map();
  const bg = (g, w, h) => { g.fillStyle = '#0F3B49'; g.fillRect(0, 0, w, h); };
  return {
    txt, cell, geo,
    plate(c, w, h, x, y, z, yaw, em = [0.14, 0.9]) { if (board && c != null) board.add(c, new THREE.PlaneGeometry(w, h), x, G + y, z, yaw, em); },
    /** שם, ולידו (או מתחתיו) מספר או שורה קטנה */
    title: (main, sub, w = 1024, h = 160, max = 512) => cell(w, h, (g, W, Q) => { bg(g, W, Q); g.fillStyle = '#E8762A'; g.fillRect(0, Q * 0.92, W, Q * 0.08); const num = /^M\d$/.test(sub); if (num) { g.fillRect(W - Q * 1.35, 0, Q * 1.35, Q); g.direction = 'ltr'; txt(g, sub, W - Q * 0.68, Q * 0.53, Q * 0.74, '#ffffff'); txt(g, main, (W - Q * 1.35) / 2, Q * 0.48, Q * 0.62, '#ffffff', 900, W - Q * 1.7); } else { txt(g, main, W / 2, Q * (sub ? 0.37 : 0.49), Q * (sub ? 0.52 : 0.62), '#ffffff', 900, W * 0.92); if (sub) txt(g, sub, W / 2, Q * 0.74, Q * 0.25, '#F5B184', 700, W * 0.92); } }, max),
    num(s) { if (!nums.has(s)) nums.set(s, cell(256, 256, (g, W) => { bg(g, W, W); g.fillStyle = '#E8762A'; g.fillRect(0, W * 0.93, W, W * 0.07); txt(g, s, W / 2, W * 0.5, W * 0.6, '#ffffff'); }, 224)); return nums.get(s); },
    safety: (kind, s) => cell(384, 192, (g, W, Q) => {
      const b = { warn: '#F0B818', must: '#1F6FB0', no: '#F3F4F1', exit: '#2F8A5B' }[kind], f = kind === 'warn' || kind === 'no' ? '#1B1D1F' : '#ffffff'; g.fillStyle = b; g.fillRect(0, 0, W, Q); g.strokeStyle = f; g.lineWidth = 6; g.strokeRect(8, 8, W - 16, Q - 16); const cx = W - Q * 0.46, cy = Q / 2, r = Q * 0.28;
      if (kind === 'warn') { g.fillStyle = f; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy + r * 0.8); g.lineTo(cx - r, cy + r * 0.8); g.fill(); txt(g, '!', cx, cy + r * 0.2, r * 1.25, b); } else if (kind === 'no') { g.strokeStyle = '#C4342B'; g.lineWidth = Q * 0.09; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.beginPath(); g.moveTo(cx - r * 0.7, cy - r * 0.7); g.lineTo(cx + r * 0.7, cy + r * 0.7); g.stroke(); }
      else if (kind === 'exit') { g.fillStyle = f; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx + r * 0.35, cy); g.lineTo(cx + r * 0.35, cy + r); g.lineTo(cx - r * 0.35, cy + r); g.lineTo(cx - r * 0.35, cy); g.lineTo(cx - r, cy); g.fill(); } else { g.fillStyle = f; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.fillStyle = b; g.beginPath(); g.arc(cx, cy + r * 0.15, r * 0.55, Math.PI, 0); g.fill(); g.fillRect(cx - r * 0.72, cy + r * 0.13, r * 1.44, r * 0.18); }
      const wds = s.split(' · '), m = (W - Q * 0.84) / 2 + 6; wds.forEach((t, i) => txt(g, t, m, Q * (wds.length > 1 ? 0.34 + i * 0.34 : 0.52), Q * 0.3, f, 900, W - Q * 1.04)); }, 256),
    /** לוח עבודה: המטוס, מה מתקנים, ורשימת השלבים (גמור / ממתין) */
    work: (plane, what, rows) => cell(640, 386, (g, W, Q) => { g.fillStyle = '#F4F6F4'; g.fillRect(0, 0, W, Q); bg(g, W, 92); txt(g, plane, W / 2, 48, 50, '#ffffff', 900, W - 30); txt(g, what, W / 2, 128, 38, '#C4342B', 900, W - 30); rows.forEach(([t, ok], i) => { const y = 186 + i * 50; g.fillStyle = ok ? '#2F8A5B' : '#E8B93A'; g.fillRect(W - 62, y - 18, 36, 36); g.strokeStyle = '#ffffff'; g.lineWidth = 6; if (ok) { g.beginPath(); g.moveTo(W - 54, y); g.lineTo(W - 46, y + 9); g.lineTo(W - 33, y - 9); g.stroke(); } txt(g, t, W / 2 - 20, y + 2, 32, '#1B1D1F', 700, W - 220); txt(g, ok ? 'גמור' : 'ממתין', 74, y + 2, 28, ok ? '#2F8A5B' : '#9A6B00', 900, 120); }); }, 448),
  };
}
