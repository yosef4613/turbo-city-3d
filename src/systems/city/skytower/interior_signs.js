// מגדל הרקיע מבפנים — ציור השלטים והלוחות (קנבס). כל שלט — פונקציה נפרדת (g, רוחב, גובה, …ערכים); הרשימה עצמה נבנית
// ב-interior_props.js (cells), והאטלס נארז ומצויר ב-interior_link.js. world מגיע רק למפה.
import { hash1 } from '../geo.js';
import { FONT } from '../brands.js';

const TAU = Math.PI * 2;
function title(g, w, h, text, sub, bg = '#10201F', fg = '#F6EFDF', acc = '#D9B163') {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = acc; g.lineWidth = Math.max(3, h * 0.03); g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 ${Math.round(h * (sub ? 0.4 : 0.52))}px ${FONT}`; g.fillStyle = fg; g.fillText(text, w / 2, sub ? h * 0.38 : h / 2 + 2);
  if (sub) { g.font = `600 ${Math.round(h * 0.2)}px ${FONT}`; g.fillStyle = acc; g.fillText(sub, w / 2, h * 0.75); }
}
// צללית המגדל (לגלויות ולוחות)
function sil(g, x, base, h, c) { g.fillStyle = c; for (let k = 0; k < 6; k++) { const w = h * (0.17 - k * 0.024), y = base - h * (k + 1) * 0.12; g.fillRect(x - w / 2, y, w, h * 0.12 + 1); } g.beginPath(); g.moveTo(x - h * 0.018, base - h * 0.7); g.lineTo(x, base - h); g.lineTo(x + h * 0.018, base - h * 0.7); g.fill(); }
function skyline(g, w, base, h, c, seed) { g.fillStyle = c; let x = 0, i = 0; while (x < w) { const bw = w * (0.04 + hash1(seed + i) * 0.06); g.fillRect(x, base - h * (0.3 + hash1(seed + i + 50) * 0.7), bw - 1, h); x += bw; i++; } }
const CARDS = [['#F7B267', '#F25C54', '#5a2a3a', '#2d1626'], ['#7EC8F2', '#DDF1FB', '#6f8ea8', '#2F5673'], ['#0E1B3D', '#33406F', '#1a2750', '#F2D27A'], ['#F9D9A7', '#E98A6B', '#8a4a55', '#4A2238'], ['#A8DDB5', '#E7F6DE', '#5e9a7a', '#24523F']];
function cardArt(g, w, h, k) { const [a, b, c, d] = CARDS[k % CARDS.length], gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = '#FBF7EE'; g.fillRect(0, 0, w, h); const m = w * 0.05; g.save(); g.beginPath(); g.rect(m, m, w - 2 * m, h - 2 * m); g.clip(); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,240,200,.85)'; g.beginPath(); g.arc(w * 0.74, h * 0.3, h * 0.09, 0, 7); g.fill(); skyline(g, w, h, h * 0.42, c, k * 9 + 3); sil(g, w * 0.4, h, h * 0.9, d); g.restore(); }


export const DRAW = {
  title,
  card: cardArt,
  display(g, w, h, t) {
    g.fillStyle = '#0a0d10'; g.fillRect(0, 0, w, h); g.font = `800 42px ${FONT}`; g.fillStyle = '#FFB547'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr'; g.fillText(t, w / 2, h / 2 + 2);
  },
  directory(g, w, h) {
    g.fillStyle = '#10201F'; g.fillRect(0, 0, w, h); g.fillStyle = '#D9B163'; g.fillRect(0, 0, w, 84); g.direction = 'rtl'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `900 42px ${FONT}`; g.fillStyle = '#10201F'; g.fillText('מדריך הקומות', w / 2, 44);
    [['148', 'קומת התצפית'], ['122', 'אולם אירועים'], ['76', 'משרדים'], ['43', 'מגורים'], ['G', 'לובי · חנות · כרטיסים']].forEach(([a, b], i) => { const y = 128 + i * 66; g.textAlign = 'right'; g.font = `700 29px ${FONT}`; g.fillStyle = '#F6EFDF'; g.fillText(b, w - 24, y); g.textAlign = 'left'; g.font = `900 34px ${FONT}`; g.fillStyle = '#D9B163'; g.fillText(a, 24, y); g.fillStyle = 'rgba(217,177,99,.3)'; g.fillRect(24, y + 31, w - 48, 2); });
  },
  exit(g, w, h) {
    g.fillStyle = '#0E7A45'; g.fillRect(0, 0, w, h); g.font = `900 52px ${FONT}`; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('יציאה', w / 2, h / 2 + 3);
  },
  kiosk(g, w, h) {
    g.fillStyle = '#0F2A33'; g.fillRect(0, 0, w, h); g.direction = 'rtl'; g.textAlign = 'center'; g.fillStyle = '#F6EFDF'; g.font = `900 32px ${FONT}`; g.fillText('כרטיסים', w / 2, 44); sil(g, w / 2, 176, 118, '#D9B163'); g.fillStyle = '#2E9E6A'; g.fillRect(24, 196, w - 48, 42); g.fillStyle = '#fff'; g.font = `800 24px ${FONT}`; g.fillText('לקנות', w / 2, 226);
  },
  fact(g, w, h, a, b, k) {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0F2A33'); gr.addColorStop(1, '#2A6470'); g.fillStyle = gr; g.fillRect(0, 0, w, h); skyline(g, w, h, h * 0.22, 'rgba(10,25,32,.75)', k * 30 + 2);
        if (k === 1) { g.strokeStyle = '#D9B163'; g.lineWidth = 5; for (let i = 0; i < 7; i++) { const r = 92 - i * 12; g.beginPath(); g.arc(w / 2, h * 0.66, r, i * 0.9, i * 0.9 + 4.4); g.stroke(); } } else if (k === 2) { g.strokeStyle = '#D9B163'; g.lineWidth = 34; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const t = -Math.PI / 2 + (i * TAU) / 3; g.beginPath(); g.moveTo(w / 2, h * 0.68); g.lineTo(w / 2 + Math.cos(t) * 78, h * 0.68 + Math.sin(t) * 78); g.stroke(); } } else if (k === 3) { g.fillStyle = '#D9B163'; for (let i = 0; i < 4; i++) { const y = h * 0.88 - i * 46; g.beginPath(); g.moveTo(w / 2 - 46, y); g.lineTo(w / 2, y - 34); g.lineTo(w / 2 + 46, y); g.fill(); } } else sil(g, w / 2, h, h * 0.62, '#D9B163');
        g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 66px ${FONT}`; g.fillStyle = '#FFF3DA'; g.fillText(a, w / 2, h * 0.14); g.font = `700 32px ${FONT}`; g.fillStyle = '#E8D3A0'; g.fillText(b, w / 2, h * 0.285);
  },
  explain(g, w, h) {
    g.fillStyle = '#F6EFDF'; g.fillRect(0, 0, w, h); sil(g, 44, h - 14, h - 34, '#8a6a34'); g.direction = 'rtl'; g.textAlign = 'right'; g.fillStyle = '#10201F'; g.font = `900 27px ${FONT}`; g.fillText('איך בונים גבוה', w - 14, 38); g.fillStyle = '#7d8a88'; for (let i = 0; i < 6; i++) g.fillRect(96, 58 + i * 15, w - 110 - (i % 3) * 18, 5);
  },
  views(g, w, h, lines) {
    g.fillStyle = '#10201F'; g.fillRect(0, 0, w, h); g.fillStyle = '#D9B163'; g.fillRect(0, 0, w, 10); g.direction = 'rtl'; g.textBaseline = 'middle'; g.font = `800 40px ${FONT}`; g.fillStyle = '#F0CE86'; g.textAlign = 'center'; g.fillText('מה רואים מכאן', w / 2, 52);
      lines.forEach(([n, dist, da], k) => { const y = 116 + k * 64; g.textAlign = 'right'; g.font = `700 36px ${FONT}`; g.fillStyle = '#F6EFDF'; g.fillText((da < -0.15 ? '◄ ' : da > 0.15 ? '► ' : '▲ ') + n, w - 24, y); g.textAlign = 'left'; g.fillStyle = '#8FC6D6'; g.direction = 'ltr'; g.fillText(dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m', 24, y); g.direction = 'rtl'; });
  },
  map(g, w, h, CX, CZ, world) {
    const poi = (id) => (world.poi || []).find((p) => p.id === id), k = (w - 40) / 4000, X = (x) => 20 + x * k, ring = (P) => { g.beginPath(); P.forEach((p, j) => (j ? g.lineTo(X(p[0]), X(p[1])) : g.moveTo(X(p[0]), X(p[1])))); g.closePath(); };
    g.fillStyle = '#E9DDBF'; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(14, 14, w - 28, h - 28); g.clip();
    const wt = world.water || {}; g.fillStyle = '#7FB7C9'; for (const key of Object.keys(wt)) { const v = wt[key]; const P = Array.isArray(v) ? (Array.isArray(v[0]) && Number.isFinite(v[0][0]) ? [v] : v.map((q) => (q && q.poly) || q)) : v && v.poly ? [v.poly] : []; for (const q of P) if (Array.isArray(q) && Array.isArray(q[0]) && q.length > 2) { ring(q); g.fill(); } }
    const isl = (world.districts || []).filter((d) => d.poly); g.globalAlpha = 0.5; isl.forEach((d, i) => { g.fillStyle = ['#D9C79B', '#CFD6B0', '#DDBFA0', '#C9CFC4', '#E2D3A6'][i % 5]; ring(d.poly); g.fill(); }); g.globalAlpha = 1;
    for (const a of world.areas || []) if (a.poly) { g.fillStyle = /park|green|forest|grass/.test(a.kind) ? '#8FB36F' : '#D6CDB8'; ring(a.poly); g.fill(); }
    const rd = ((world.roads && world.roads.edges) || []).filter((e) => !e.north); for (const [c, lw] of [['#A98F5B', 1], ['#7A5A32', 0]]) { g.strokeStyle = c; for (const e of rd) { const big = /highway|avenue/.test(e.cls || e.class || e.type || ''); if (big === !!lw) continue; g.lineWidth = big ? 2.6 : 1.1; g.beginPath(); e.pts.forEach((p, j) => (j ? g.lineTo(X(p[0]), X(p[1])) : g.moveTo(X(p[0]), X(p[1])))); g.stroke(); } }
    g.direction = 'rtl'; g.textAlign = 'center'; g.font = `800 19px ${FONT}`;
    for (const [id, n] of [['port_gate', 'הנמל'], ['airport_terminal', 'שדה התעופה'], ['lighthouse', 'המגדלור'], ['mall', 'הקניון'], ['garage_turbo', 'המוסך'], ['hills_lookout', 'הגבעות']]) { const p = poi(id); if (!p) continue; g.fillStyle = '#1F5560'; g.beginPath(); g.arc(X(p.x), X(p.z), 6, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(255,248,228,.9)'; g.strokeText(n, X(p.x), X(p.z) - 11); g.fillText(n, X(p.x), X(p.z) - 11); }
    g.fillStyle = '#B3261E'; g.beginPath(); g.arc(X(CX), X(CZ), 10, 0, 7); g.fill(); g.font = `900 27px ${FONT}`; g.lineWidth = 6; g.strokeText('אתם כאן', X(CX), X(CZ) - 18); g.fillText('אתם כאן', X(CX), X(CZ) - 18); g.restore();
    g.strokeStyle = '#7A5A32'; g.lineWidth = 4; g.strokeRect(12, 12, w - 24, h - 24);
  },
  menu(g, w, h) {
    g.fillStyle = '#1d1712'; g.fillRect(0, 0, w, h); g.strokeStyle = '#D9B163'; g.lineWidth = 5; g.strokeRect(7, 7, w - 14, h - 14); g.direction = 'rtl'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `900 52px ${FONT}`; g.fillStyle = '#F0CE86'; g.fillText('קפה הרקיע', w / 2, 50); g.font = `700 34px ${FONT}`; [['קפה', 12], ['מאפה', 14], ['מיץ תפוזים', 11]].forEach(([n, p], i) => { const x = w - 90 - i * 166; g.fillStyle = '#F6EFDF'; g.fillText(n, x, 112); g.fillStyle = '#F0CE86'; g.fillText('₪' + p, x, 156); });
  },
  panel(g, W, h) {
    g.fillStyle = '#C9A968'; g.fillRect(0, 0, W, h); g.fillStyle = '#0a0d10'; g.fillRect(14, 14, W - 28, 52); g.fillStyle = '#FFB547'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 34px ${FONT}`; g.fillText('▲ ▼', W / 2, 42);
    ['148', '122', '76', '43', 'G'].forEach((t, i) => { const y = 96 + i * 38; g.fillStyle = i === 0 || i === 4 ? '#FFE9BE' : '#F3EFE6'; g.beginPath(); g.arc(W / 2, y, 16, 0, 7); g.fill(); g.strokeStyle = '#6a5228'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#2b2012'; g.font = `800 ${t.length > 2 ? 14 : 18}px ${FONT}`; g.fillText(t, W / 2, y + 1); });
  },
};
