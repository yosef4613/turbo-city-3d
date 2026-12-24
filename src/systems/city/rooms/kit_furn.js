// ערכת החדרים — ספריית הרהיטים והחפצים. כל פונקציה: K.שם(מקום, אפשרויות) — מקום: {x, z, yaw} (גם מ-K.wall(side, u, out)) או [x, z, yaw].
// הפנים של כל רהיט — לכיוון yaw (מי שעומד מולו רואה את החזית; בכיסא — לשם היושב מסתכל; בדלפק — לכיוון הלקוחות).
// כל רהיט רושם לבד התנגשות וצל מגע, ומחזיר נקודות שימושיות (לשבת, לעמוד מולו) בקואורדינטות הקומה — ל-people ול-actions.
import { m } from './kit_mat.js';

const at = (p) => (Array.isArray(p) ? { x: p[0], z: p[1], yaw: p[2] || 0 } : { x: p.x, z: p.z, yaw: p.yaw || 0 });
const W = m('flat', '#f2f2ef'), STEEL = m('metal', '#cfd5da', { gloss: 0.7 }), DARK = m('flat', '#24292f'), CHROME = m('metal', '#e6eaed', { gloss: 0.9 }), BLACK = m('flat', '#121417', { gloss: 0.35 }), OAK = m('veneer', '#b98a58'), WAL = m('veneer', '#6e4a2f');
const SCR = m('screen', '#ffffff', { glow: 0.7 }), KEYS = m('keys', '#c9ced3');

// אותה פונקציית ציור — תא אחד באטלס; ציורים שונים לא חולקים תא
const DRAWN = new WeakMap(); let drawn = 0; const drawKey = (f) => { let k = DRAWN.get(f); if (!k) DRAWN.set(f, k = 'pic-f' + ++drawn); return k; };
export function furnish(K) {
  const G = K.G;
  const pt = (p, lx, lz, dy = 0) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return { x: p.x + lx * c - lz * s, z: p.z + lx * s + lz * c, yaw: p.yaw + dy }; };
  // רהיט: מציירים במרחב מקומי, ואז רושמים התנגשות וצל
  const put = (p0, w, d, h, draw, o = {}) => { const p = at(p0); G.at(p.x, p.z, p.yaw, o.y || 0); draw(G, p); G.at(0, 0, 0, 0); if (w && d) { const q = pt(p, o.cx || 0, o.cz || 0); K.solid(q.x, q.z, w, d, p.yaw, (o.y || 0) + h, o); } return { ...p, front: pt(p, 0, -(d / 2 + 0.55), Math.PI), back: pt(p, 0, d / 2 + 0.45), at: (lx, lz, dy) => pt(p, lx, lz, dy) }; };
  K.put = put; K.pt = (p, lx, lz, dy) => pt(at(p), lx, lz, dy);

  // ---- ישיבה ----
  /** כיסא: kind 'visitor' | 'office' | 'wood' | 'stool'; color */
  K.chair = (p, o = {}) => {
    const c = m(o.tex || 'fabric', o.color || '#3f5f86'), k = o.kind || 'visitor';
    const r = put(p, k === 'stool' ? 0.36 : 0.5, k === 'stool' ? 0.36 : 0.5, 0.45, (g) => {
      if (k === 'stool') { g.cyl(0, 0.42, 0, 0.17, 0.17, 0.05, c, 12); g.cyl(0, 0, 0, 0.18, 0.16, 0.02, CHROME, 12); g.cyl(0, 0.02, 0, 0.03, 0.03, 0.4, CHROME, 8); return; }
      if (k === 'office') {
        for (let i = 0; i < 5; i++) { const a = i * 1.2566; g.rod([0, 0.09, 0], [Math.cos(a) * 0.29, 0.05, Math.sin(a) * 0.29], 0.02, DARK, 5); }
        g.cyl(0, 0.08, 0, 0.03, 0.03, 0.32, CHROME, 8); g.box(0, 0.4, 0, 0.5, 0.09, 0.48, c, { bev: 0.03, bottom: true }); g.box(0, 0.56, 0.25, 0.46, 0.6, 0.08, c, { bev: 0.04 }); g.box(0, 0.46, 0.27, 0.07, 0.14, 0.04, DARK);
        for (const s of [-1, 1]) { g.box(s * 0.27, 0.62, 0.02, 0.05, 0.035, 0.28, DARK, { bottom: true }); g.box(s * 0.27, 0.46, 0.02, 0.035, 0.16, 0.05, DARK); }
      } else if (k === 'wood') {
        const w = m('veneer', o.wood || '#8a5a33'); for (const x of [-0.19, 0.19]) { g.box(x, 0, -0.19, 0.04, 0.44, 0.04, w); g.box(x, 0, 0.2, 0.04, 0.95, 0.04, w); }
        g.box(0, 0.43, 0, 0.44, 0.045, 0.44, o.color ? c : w, { bev: 0.015, bottom: true }); for (const y of [0.6, 0.74, 0.88]) g.box(0, y, 0.2, 0.36, 0.06, 0.025, w, { bottom: true });
      } else {
        for (const x of [-0.24, 0.24]) { g.rod([x, 0, -0.2], [x, 0.66, -0.2], 0.013, CHROME, 5); g.rod([x, 0, 0.22], [x, 0.66, 0.2], 0.013, CHROME, 5); g.rod([x, 0.66, -0.2], [x, 0.66, 0.2], 0.016, DARK, 5); }
        g.box(0, 0.4, -0.01, 0.46, 0.07, 0.46, c, { bev: 0.025, bottom: true }); g.box(0, 0.5, 0.21, 0.46, 0.4, 0.05, c, { bev: 0.02, bottom: true });
      }
    }, { a: 0.45, ...o });
    r.seat = { x: r.x, z: r.z, yaw: r.yaw, sit: true }; return r;
  };
  /** שורת מושבים מחוברים (אולם המתנה): n, color. מחזיר seats[] */
  K.bench = (p, o = {}) => {
    const n = o.n || 3, w = n * 0.56, c = m(o.tex || 'leather', o.color || '#2f5d7c');
    const r = put(p, w, 0.58, 0.45, (g) => {
      g.box(0, 0.34, 0.04, w, 0.05, 0.08, DARK, { bottom: true }); for (const s of [-1, 1]) { g.box(s * (w / 2 - 0.25), 0, 0.04, 0.06, 0.34, 0.06, DARK); g.box(s * (w / 2 - 0.25), 0, 0.02, 0.08, 0.03, 0.5, CHROME); }
      for (let i = 0; i < n; i++) { const x = -w / 2 + 0.28 + i * 0.56; g.box(x, 0.39, -0.01, 0.5, 0.06, 0.48, c, { bev: 0.025, bottom: true }); g.box(x, 0.48, 0.23, 0.5, 0.42, 0.05, c, { bev: 0.025, bottom: true }); }
    }, { a: 0.42 });
    r.seats = []; for (let i = 0; i < n; i++) r.seats.push({ ...pt(r, -w / 2 + 0.28 + i * 0.56, 0), sit: true }); return r;
  };
  K.sofa = (p, o = {}) => {
    const w = o.w || 1.9, c = m(o.tex || 'leather', o.color || '#6b4a3a'), n = Math.max(1, Math.round(w / 0.75));
    const r = put(p, w, 0.86, 0.45, (g) => {
      g.box(0, 0.08, 0.02, w, 0.22, 0.8, c, { bev: 0.03 }); g.box(0, 0.3, 0.33, w, 0.5, 0.2, c, { bev: 0.07 });
      for (const s of [-1, 1]) g.box(s * (w / 2 - 0.08), 0.1, 0, 0.18, 0.52, 0.84, c, { bev: 0.06 });
      const iw = (w - 0.36) / n; for (let i = 0; i < n; i++) g.box(-w / 2 + 0.18 + iw * (i + 0.5), 0.3, -0.06, iw - 0.02, 0.15, 0.62, c, { bev: 0.05 });
      for (const s of [-1, 1]) for (const z of [-0.32, 0.34]) g.box(s * (w / 2 - 0.1), 0, z, 0.06, 0.08, 0.06, WAL);
    });
    r.seats = []; for (let i = 0; i < n; i++) r.seats.push({ ...pt(r, -w / 2 + 0.18 + ((w - 0.36) / n) * (i + 0.5), -0.05), sit: true }); return r;
  };
  // ---- שולחנות ודלפקים ----
  /** שולחן עבודה: העובד יושב בצד +z המקומי (מאחור), מול האורח. o: {w, d, pc, papers, color, chair (צבע) , lamp} → worker, visitor */
  K.desk = (p, o = {}) => {
    const w = o.w || 1.6, d = o.d || 0.78, top = m('veneer', o.color || '#9a6b42', { gloss: 0.3 }), body = m('veneer', o.body || o.color || '#7f5636');
    const r = put(p, w, d, 0.76, (g) => {
      g.box(0, 0.72, 0, w, 0.04, d, top, { bev: 0.012, bottom: true }); g.box(0, 0.12, -d / 2 + 0.05, w - 0.1, 0.6, 0.03, body);
      g.box(w / 2 - 0.24, 0.04, 0.02, 0.42, 0.68, d - 0.12, body, { back: m('drawers', o.color || '#9a6b42', { scale: 0.5 }) }); g.box(-w / 2 + 0.04, 0, 0, 0.05, 0.72, d - 0.08, body);
      if (o.pc !== false) pc(g, o.pcx ?? -0.1, 0.76, 0.02, Math.PI);
      if (o.papers !== false) { g.box(-w / 2 + 0.3, 0.76, -0.05, 0.22, 0.03, 0.3, m('paper', '#ffffff')); g.box(w / 2 - 0.3, 0.76, -0.12, 0.24, 0.05, 0.32, m('flat', '#d8b45a')); g.cyl(w / 2 - 0.55, 0.76, -0.2, 0.04, 0.045, 0.1, m('flat', '#c8372d'), 8); }
      if (o.lamp) { g.cyl(-w / 2 + 0.18, 0.76, 0.12, 0.08, 0.08, 0.02, DARK, 10); g.rod([-w / 2 + 0.18, 0.78, 0.12], [-w / 2 + 0.22, 1.12, 0.02], 0.012, CHROME, 5); g.cyl(-w / 2 + 0.26, 1.06, -0.04, 0.1, 0.05, 0.1, m('flat', '#1f6b4a'), 10); g.cyl(-w / 2 + 0.26, 1.055, -0.04, 0.09, 0.09, 0.01, m('flat', '#fff2cf', { glow: 1 }), 10, { bottom: true }); }
    });
    if (o.chair !== null) { const s = K.chair(pt(r, 0, d / 2 + 0.36), { kind: 'office', color: o.chair || '#2b323b', noCol: false }); r.worker = { x: s.x, z: s.z, yaw: r.yaw, sit: true }; } else r.worker = { ...pt(r, 0, d / 2 + 0.4) };
    r.visitor = pt(r, 0, -(d / 2 + 0.5), Math.PI); return r;
  };
  // מחשב: המסך פונה אל yaw ‎+z כשדיר=PI (אל העובד)
  function pc(g, x, y, z, dir) { const f = dir ? 1 : -1; g.cyl(x, y, z - f * 0.12, 0.1, 0.1, 0.015, DARK, 10); g.box(x, y + 0.01, z - f * 0.13, 0.04, 0.16, 0.03, DARK); g.box(x, y + 0.13, z - f * 0.1, 0.56, 0.34, 0.03, DARK, dir ? { back: SCR } : { front: SCR }); g.box(x, y, z + f * 0.16, 0.42, 0.018, 0.14, DARK, { top: KEYS }); g.box(x + 0.3, y, z + f * 0.16, 0.06, 0.025, 0.1, DARK); }
  K.pc = (p, y = 0.76) => { const q = at(p); G.at(q.x, q.z, q.yaw, 0); pc(G, 0, y, 0, Math.PI); G.at(0, 0, 0, 0); };
  /** דלפק קבלה ישר: w, h, color (חזית), top, pcs — מספר מחשבים, glow — פס אור. מחזיר workers[], fronts[] */
  K.counter = (p, o = {}) => {
    const w = o.w || 3, h = o.h || 1.08, d = o.d || 0.72, f = m(o.tex || 'slats', o.color || '#9a6b42'), t = m(o.topTex || 'marble', o.top || '#f1ece1'), n = o.n || Math.max(1, Math.round(w / 1.5));
    const r = put(p, w, d, h, (g) => {
      g.box(0, 0.08, 0.02, w - 0.06, h - 0.12, d - 0.1, m('veneer', o.body || '#d9cdb8'), { front: f }); g.box(0, 0, 0.04, w - 0.12, 0.08, d - 0.16, DARK);
      g.box(0, h - 0.05, -0.1, w + 0.06, 0.05, 0.42, t, { bev: 0.012, bottom: true }); g.box(0, 0.76, 0.18, w - 0.02, 0.035, 0.4, m('veneer', '#c9b28f'), { bottom: true });
      if (o.glow !== false) g.box(0, h - 0.085, -d / 2 + 0.055, w - 0.04, 0.03, 0.03, m('flat', o.glow || '#ffe2a6', { glow: 1 }), { bottom: true });
      for (let i = 0; i < (o.pcs ?? n); i++) pc(g, -w / 2 + (w * (i + 0.5)) / (o.pcs ?? n) + 0.25, 0.79, 0.16, Math.PI);
    });
    r.workers = []; r.fronts = []; for (let i = 0; i < n; i++) { const x = -w / 2 + (w * (i + 0.5)) / n; r.workers.push(pt(r, x, d / 2 + 0.42)); r.fronts.push(pt(r, x, -d / 2 - 0.6, Math.PI)); }
    r.worker = r.workers[0]; r.visitor = r.fronts[0]; return r;
  };
  /** שולחן ישיבות / אוכל: w×d, chairs — כמה מכל צד ארוך, ends. מחזיר seats[] */
  K.table = (p, o = {}) => {
    const w = o.w || 1.8, d = o.d || 0.9, h = o.h || 0.75, t = m(o.tex || 'veneer', o.color || '#a87546', { gloss: 0.35 }), lg = o.metal ? STEEL : m('veneer', o.legs || '#6d4a2e');
    const r = put(p, w, d, h, (g) => {
      if (o.round) { g.cyl(0, h - 0.04, 0, w / 2, w / 2, 0.04, t, 22, { bottom: true }); g.cyl(0, 0.03, 0, 0.05, 0.05, h - 0.07, lg, 8); g.cyl(0, 0, 0, w * 0.28, w * 0.24, 0.03, lg, 14); } else { g.box(0, h - 0.045, 0, w, 0.045, d, t, { bev: 0.015, bottom: true }); g.box(0, h - 0.12, 0, w - 0.16, 0.075, d - 0.16, lg, { noTop: true }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (w / 2 - 0.08), 0, z * (d / 2 - 0.08), 0.06, h - 0.045, 0.06, lg, { noTop: true }); }
      if (o.cloth) g.flat(-w / 2 + 0.05, -d / 2 + 0.05, w / 2 - 0.05, d / 2 - 0.05, h + 0.004, m('fabric', o.cloth), true);
    }, { a: 0.4 });
    r.seats = []; const n = o.chairs ?? 0, kind = o.chairKind || 'wood';
    if (o.round) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.4, R = w / 2 + 0.32; r.seats.push(K.chair(pt(r, Math.sin(a) * R, -Math.cos(a) * R, a + Math.PI), { kind, color: o.chairColor }).seat); }
    else for (const s of [-1, 1]) for (let i = 0; i < n; i++) r.seats.push(K.chair(pt(r, -w / 2 + (w * (i + 0.5)) / n, s * (d / 2 + 0.26), s < 0 ? Math.PI : 0), { kind, color: o.chairColor }).seat);
    if (o.ends) for (const s of [-1, 1]) r.seats.push(K.chair(pt(r, s * (w / 2 + 0.3), 0, s < 0 ? Math.PI / 2 : -Math.PI / 2), { kind, color: o.chairColor }).seat);
    return r;
  };
  // ---- אחסון ----
  /** ארון / מדף: w, h, d, kind 'books' | 'shelves' | 'cabinet' | 'lockers' | 'bottles' | 'files' | 'rack' | 'glass'; n מדפים */
  K.shelf = (p, o = {}) => {
    const w = o.w || 1.2, h = o.h || 2, d = o.d || 0.38, k = o.kind || 'books', c = m(k === 'lockers' || k === 'files' || k === 'rack' ? 'metal' : 'veneer', o.color || (k === 'lockers' ? '#4d7299' : k === 'files' ? '#8d979f' : k === 'rack' ? '#22272d' : k === 'bottles' || k === 'glass' ? '#eef0ee' : '#7a5233')), n = o.n || Math.max(2, Math.round(h / 0.42));
    return put(p, w, d, h, (g) => {
      if (k === 'cabinet' || k === 'files') { g.box(0, 0.05, 0, w, h - 0.05, d, c, { front: m(k === 'files' ? 'drawers' : 'veneer', o.color || (k === 'files' ? '#9aa4ac' : '#8a5f3c'), { scale: k === 'files' ? 1 : 1 }), bev: 0.01 }); g.box(0, 0, 0.02, w - 0.06, 0.05, d - 0.06, DARK); if (k === 'cabinet') { const q = Math.max(1, Math.round(w / 0.55)); for (let i = 0; i < q; i++) { const x = -w / 2 + (w * (i + 0.5)) / q; g.box(x + (i % 2 ? -1 : 1) * (w / q / 2 - 0.05), h * 0.45, -d / 2 - 0.015, 0.02, 0.16, 0.025, CHROME); if (i) g.box(-w / 2 + (w * i) / q, 0.07, -d / 2 - 0.002, 0.008, h - 0.1, 0.006, DARK); } } return; }
      if (k === 'lockers') { const q = Math.max(1, Math.round(w / 0.4)); g.box(0, 0.08, 0, w, h - 0.08, d, c, { bev: 0.01 }); g.box(0, 0, 0.02, w, 0.08, d - 0.04, DARK); for (let i = 0; i < q; i++) { const x = -w / 2 + (w * (i + 0.5)) / q; g.box(x, 0.12, -d / 2 - 0.008, w / q - 0.03, h - 0.18, 0.018, c, { bev: 0.005 }); for (let j = 0; j < 4; j++) g.box(x, h - 0.32 - j * 0.045, -d / 2 - 0.019, w / q * 0.5, 0.014, 0.006, DARK); g.box(x + w / q * 0.32, h * 0.5, -d / 2 - 0.03, 0.025, 0.1, 0.03, CHROME); } return; }
      if (k === 'rack') { g.box(0, 0, 0, w, h, d, c, { front: m('rack', '#ffffff') }); return; }
      for (const s of [-1, 1]) g.box(s * (w / 2 - 0.015), 0, 0, 0.03, h, d, c); g.box(0, 0, d / 2 - 0.01, w, h, 0.02, c); 
      for (let i = 0; i <= n; i++) g.box(0, (i * (h - 0.03)) / n + (i ? 0 : 0.06), 0, w - 0.05, 0.028, d, c, { bottom: true });
      const fill = k === 'books' ? m('books', '#ffffff', { scale: 1 }) : k === 'bottles' ? m('bottles', '#ffffff') : null, sh = (h - 0.03) / n;
      if (fill) for (let i = 0; i < n; i++) { if (o.gaps && (i * 7 + 3) % 5 === 0) continue; const y = i * sh + (i ? 0.028 : 0.088), hh = Math.min(sh - 0.06, k === 'books' ? 0.3 : 0.26), v = (i % 4) * (fill.tile / 4), dd = d - 0.09; G.quad([w / 2 - 0.04, y, -dd / 2 + 0.03], [-w / 2 + 0.04, y, -dd / 2 + 0.03], [-w / 2 + 0.04, y + hh, -dd / 2 + 0.03], [w / 2 - 0.04, y + hh, -dd / 2 + 0.03], [0, 0, -1], fill, [[i * 0.37, v + 0.02], [i * 0.37 + w - 0.08, v + 0.02], [i * 0.37 + w - 0.08, v + fill.tile / 4 - 0.02], [i * 0.37, v + fill.tile / 4 - 0.02]], [0.75, 0.75, 1, 1]); G.flat(-w / 2 + 0.04, -dd / 2 + 0.03, w / 2 - 0.04, d / 2 - 0.02, y + hh, m('flat', '#cfc6b4'), true, 0.7); }
      else if (k === 'shelves' || k === 'glass') { const cs = o.fill || ['#c9a24a', '#3b6fa0', '#b8453a', '#7a8790', '#d9cbb0', '#4f8a63']; for (let i = 0; i < n; i++) { const y = i * sh + (i ? 0.028 : 0.088); let x = -w / 2 + 0.1, q = i * 3; while (x < w / 2 - 0.16) { const bw = 0.14 + ((q * 37) % 13) / 60, bh = Math.min(sh - 0.08, 0.14 + ((q * 53) % 11) / 55); if ((q * 7) % 6 !== 5) g.box(x + bw / 2, y, 0, bw - 0.02, bh, d * 0.62, m('flat', cs[q % cs.length])); x += bw + 0.02; q++; } } }
      if (k === 'glass') K.glass(at(p).x + Math.sin(at(p).yaw) * d / 2, 0.08, at(p).z - Math.cos(at(p).yaw) * d / 2, w - 0.06, h - 0.12, at(p).yaw);
    }, o);
  };
  /** מדף פלדה פתוח (מחסן): w, d, h, n */
  K.rackShelf = (p, o = {}) => { const w = o.w || 2, d = o.d || 0.6, h = o.h || 2.1, n = o.n || 4, cs = o.fill || ['#c9a24a', '#b98a58', '#d8dadc', '#6f8596', '#b8453a']; return put(p, w, d, h, (g) => { const c = m('metal', o.color || '#3d6187'); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (w / 2 - 0.03), 0, z * (d / 2 - 0.03), 0.05, h, 0.05, c); for (let i = 0; i < n; i++) { const y = 0.12 + (i * (h - 0.35)) / (n - 1); g.box(0, y, 0, w, 0.035, d, STEEL, { bottom: true }); let x = -w / 2 + 0.12, q = i * 5 + 1; while (x < w / 2 - 0.3) { const bw = 0.26 + ((q * 31) % 11) / 45, bh = 0.18 + ((q * 17) % 9) / 50; if (q % 5) { g.box(x + bw / 2, y + 0.035, 0, bw - 0.03, Math.min(bh, (h - 0.35) / (n - 1) - 0.1), d * 0.72, m('flat', cs[q % cs.length]), { bev: 0.008 }); g.box(x + bw / 2, y + 0.09, -d * 0.36 - 0.003, bw * 0.4, 0.07, 0.004, W); } x += bw + 0.03; q++; } } }, o); };
  // ---- רפואה ----
  /** מיטת בית חולים: הראש ב-‎+z (הקיר), הרגליים אל yaw. o: {blanket, up (הרמת גב)}. מחזיר lie — היכן שוכבים, side — ליד המיטה */
  K.bed = (p, o = {}) => {
    const r = put(p, 0.98, 2.15, 0.62, (g) => {
      const fr = m('flat', '#e6eaec'); for (const x of [-0.4, 0.4]) for (const z of [-0.85, 0.85]) { g.cyl(x, 0, z, 0.06, 0.06, 0.09, DARK, 8); g.box(x, 0.09, z, 0.05, 0.26, 0.05, STEEL); }
      g.box(0, 0.33, 0, 0.92, 0.08, 2.05, fr); g.box(0, 0.41, 0.02, 0.86, 0.15, 1.96, W, { bev: 0.04 }); g.box(0, 0.36, 1.05, 0.96, 0.62, 0.05, m('veneer', o.wood || '#c79a63'), { bev: 0.02 }); g.box(0, 0.36, -1.05, 0.96, 0.42, 0.05, m('veneer', o.wood || '#c79a63'), { bev: 0.02 });
      g.box(0, 0.55, 0.76, 0.6, 0.11, 0.36, W, { bev: 0.05 });
      const bl = m('fabric', o.blanket || '#7fb0c9'); if (o.lying) { g.ball(0, 0.6, -0.28, 0.33, 0.17, 0.86, bl, 12, 6); g.box(0, 0.5, -0.32, 0.9, 0.085, 1.36, bl, { bev: 0.03 }); } else g.box(0, 0.5, -0.32, 0.9, 0.075, 1.36, bl, { bev: 0.03 }); g.box(0, 0.5, 0.42, 0.9, 0.085, 0.16, W, { bev: 0.02 });
      for (const s of [-1, 1]) { g.rod([s * 0.49, 0.66, -0.15], [s * 0.49, 0.66, 0.75], 0.013, CHROME, 5); for (const z of [-0.15, 0.3, 0.75]) g.rod([s * 0.49, 0.38, z], [s * 0.49, 0.66, z], 0.01, CHROME, 4); }
    });
    r.lie = { ...pt(r, 0, -0.88), y: 0.56, lie: true }; r.side = pt(r, 0.95, 0.2, -Math.PI / 2); r.side2 = pt(r, -0.95, 0.2, Math.PI / 2); r.foot = pt(r, 0, -1.6, Math.PI); return r;
  };
  /** אלונקה על גלגלים (סטטית; נעה — K.prop + stretcherGeo) */
  K.stretcher = (p, o = {}) => { const r = put(p, 0.66, 2.0, 0.7, (g) => stretcherGeo(g, o)); r.lie = { ...pt(r, 0, -0.9), y: 0.75, lie: true }; return r; };
  /** מוניטור על עמוד / על קיר (y) עם גל דופק — מצויר כשלט זוהר */
  K.monitor = (p, o = {}) => { const q = at(p), y = o.y ?? 1.25; put(p, o.y == null ? 0.4 : 0, 0.4, 1.2, (g) => { if (o.y == null) { for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; g.rod([0, 0.08, 0], [Math.cos(a) * 0.24, 0.05, Math.sin(a) * 0.24], 0.015, DARK, 4); } g.cyl(0, 0.05, 0, 0.022, 0.022, y, STEEL, 8); } g.box(0, y, 0, 0.5, 0.36, 0.08, DARK, { bev: 0.015, bottom: true }); }); const f = pt(q, 0, -0.045); if (o.live) { K.screen({ x: f.x, z: f.z, y: y + 0.03, w: 0.44, h: 0.3, yaw: q.yaw, px: 256, fps: 10, draw: (g, w, h, t, R) => liveVitals(g, w, h, t, R && R.pulses ? R.pulses[o.live] : o.bpm) }); return q; } K.sign({ x: f.x, z: f.z, y: y + 0.03, w: 0.44, h: 0.3, yaw: q.yaw, glow: 1, key: 'vitals' + (o.v || 0), draw: vitals(o.v || 0), px: 256 }); return q; };
  K.iv = (p) => put(p, 0.3, 0.3, 0.4, (g) => { for (let i = 0; i < 4; i++) { const a = i * 1.571; g.rod([0, 0.07, 0], [Math.cos(a) * 0.22, 0.04, Math.sin(a) * 0.22], 0.012, CHROME, 4); } g.cyl(0, 0.05, 0, 0.012, 0.012, 1.85, CHROME, 6); g.rod([-0.14, 1.88, 0], [0.14, 1.88, 0], 0.008, CHROME, 4); g.box(0.12, 1.58, 0, 0.12, 0.26, 0.05, m('flat', '#d7eef2', { glow: 0.25 }), { bev: 0.02, bottom: true }); g.rod([0.12, 1.58, 0], [0.05, 0.95, -0.05], 0.004, W, 3); }, { a: 0.2 });
  /** עגלה (רפואית / כלים) */
  K.cart = (p, o = {}) => put(p, 0.62, 0.46, 0.95, (g) => { const c = m('flat', o.color || '#d9e2e6'); for (const x of [-0.25, 0.25]) for (const z of [-0.17, 0.17]) g.cyl(x, 0, z, 0.04, 0.04, 0.06, DARK, 8); g.box(0, 0.07, 0, 0.58, 0.76, 0.42, c, { front: m('drawers', o.color || '#d9e2e6', { scale: 0.5 }), bev: 0.015 }); g.box(0, 0.83, 0, 0.62, 0.03, 0.46, STEEL, { bev: 0.01 }); g.box(-0.14, 0.86, 0.05, 0.16, 0.1, 0.12, m('flat', o.a || '#c8372d'), { bev: 0.01 }); g.box(0.12, 0.86, -0.02, 0.2, 0.05, 0.26, W); g.cyl(0.2, 0.86, 0.14, 0.035, 0.035, 0.14, m('flat', '#6fb7c9'), 8); });
  /** וילון סביב מיטה: מסילה מ-a ל-b (קומה) בגובה h */
  K.curtain = (a, b, o = {}) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(4, Math.round(L / 0.16)), h = o.h || 2.25, c = m('fabric', o.color || '#9ccbc9'); G.at(0, 0, 0, 0); const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; let px = a[0], pz = a[1]; for (let i = 1; i <= n; i++) { const t = i / n, s = (i % 2 ? 1 : -1) * 0.045, x = a[0] + (b[0] - a[0]) * t + nx * s, z = a[1] + (b[1] - a[1]) * t + nz * s; for (const f of [1, -1]) { const A = f > 0 ? [px, pz] : [x, z], B = f > 0 ? [x, z] : [px, pz], dl = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nn = [-(B[1] - A[1]) / dl, 0, (B[0] - A[0]) / dl]; G.quad([A[0], 0.25, A[1]], [B[0], 0.25, B[1]], [B[0], h, B[1]], [A[0], h, A[1]], nn, c, [[0, 0.25], [0.16, 0.25], [0.16, h], [0, h]], [0.8, 0.8, 1, 1], i % 2 ? 1 : 0.88); } px = x; pz = z; } G.rod([a[0], h + 0.03, a[1]], [b[0], h + 0.03, b[1]], 0.014, CHROME, 5); if (o.solid !== false) K.solid((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L, 0.06, Math.atan2(b[1] - a[1], b[0] - a[0]), 0.9, { a: 0.2 }); };
  // ---- כללי ----
  K.plant = (p, o = {}) => { const s = o.s || 1; return put(p, 0.42 * s, 0.42 * s, 0.4, (g) => { g.cyl(0, 0, 0, 0.16 * s, 0.21 * s, 0.38 * s, m('flat', o.pot || '#e7e2d8', { gloss: 0.3 }), 14, { top: m('concrete', '#4a3626') }); const cs = [m('flat', '#3f7a3c'), m('flat', '#558f45'), m('flat', '#2f6635')], n = o.n || 16; for (let i = 0; i < n; i++) { const a = i * 2.39996, up = i / n, R = (0.5 - up * 0.3) * s, h = (0.62 + up * 0.72) * s; leaf(g, a, 0.36 * s, R, h, (0.055 + 0.035 * (1 - up)) * s, cs[i % 3]); } }, o); };
  // עלה ארוך שמתקמר החוצה: 4 מקטעים, קפל באמצע
  const leaf = (g, a, y0, R, h, w, mt) => { const c = Math.cos(a), n = Math.sin(a), P = []; for (let k = 0; k <= 4; k++) { const t = k / 4, r = R * (t * 0.35 + t * t * 0.65), y = y0 + (h - y0) * (1 - (1 - t) * (1 - t)) - t * t * t * 0.16 * R * 2, ww = w * (k === 0 ? 0.25 : k === 4 ? 0.02 : 1 - Math.abs(t - 0.45) * 0.7); P.push([c * r, y, n * r, ww]); } for (let k = 0; k < 4; k++) { const A = P[k], B = P[k + 1]; for (const s of [-1, 1]) { const e = (q) => [q[0] - n * q[3] * s, q[1] + q[3] * 0.35, q[2] + c * q[3] * s], a0 = [A[0], A[1], A[2]], b0 = [B[0], B[1], B[2]], a1 = e(A), b1 = e(B), nn = [-c * 0.35 + n * s * 0.35, 0.87, -n * 0.35 - c * s * 0.35], sh = [0.62 + k * 0.1, 0.62 + k * 0.1, 0.72 + k * 0.1, 0.72 + k * 0.1], uv = [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]; const f = s > 0 ? [a1, a0, b0, b1] : [a0, a1, b1, b0]; g.quad(...f, nn, mt, uv, sh, s > 0 ? 1.05 : 0.92); g.quad(f[1], f[0], f[3], f[2], [-nn[0], -0.3, -nn[2]], mt, uv, sh, 0.7); } } };
  K.bin = (p, o = {}) => put(p, 0.32, 0.32, 0.5, (g) => { g.cyl(0, 0, 0, 0.14, 0.16, 0.5, m('metal', o.color || '#7d868d'), 12, { top: DARK }); }, { a: 0.35 });
  K.cooler = (p) => put(p, 0.34, 0.34, 1.35, (g) => { g.box(0, 0, 0, 0.32, 0.98, 0.32, W, { bev: 0.02 }); g.cyl(0, 0.98, 0, 0.13, 0.13, 0.36, m('flat', '#8fd0ea', { gloss: 0.6, glow: 0.12 }), 12); g.box(0, 0.68, -0.165, 0.2, 0.14, 0.02, DARK); g.box(-0.04, 0.72, -0.18, 0.03, 0.04, 0.03, m('flat', '#c8372d')); g.box(0.04, 0.72, -0.18, 0.03, 0.04, 0.03, m('flat', '#2f7fd1')); });
  /** מכונת שתייה / חטיפים */
  K.vending = (p, o = {}) => put(p, 0.95, 0.78, 1.9, (g) => { const c = m('flat', o.color || '#b8322a', { gloss: 0.3 }); g.box(0, 0.06, 0, 0.95, 1.84, 0.76, c, { bev: 0.02 }); g.box(0, 0, 0, 0.9, 0.06, 0.7, DARK); g.plane(-0.12, 0.5, -0.386, 0.62, 1.25, m('bottles', '#ffffff', { glow: 0.55, scale: 1.4 })); g.box(0.34, 0.9, -0.385, 0.16, 0.5, 0.02, DARK); g.box(0.34, 1.25, -0.4, 0.12, 0.08, 0.01, m('flat', '#9ff0c0', { glow: 1 })); g.box(-0.1, 0.2, -0.385, 0.6, 0.18, 0.02, DARK); });
  /** לוח מודעות / לוח מחיק על קיר (מקום מ-K.wall): kind 'cork' | 'white' */
  K.board = (p, o = {}) => { const w = o.w || 1.6, h = o.h || 1, y = o.y ?? 1.05; return put(p, 0, 0, 0, (g) => { g.box(0, y, 0.0, w + 0.08, h + 0.08, 0.05, m('veneer', o.frame || (o.kind === 'white' ? '#b9c0c5' : '#7b5436')), { bottom: true, ao: 1 }); g.plane(0, y + 0.04, -0.03, w, h, m(o.kind === 'white' ? 'flat' : 'paper', o.kind === 'white' ? '#f8faf9' : '#d9b988', { gloss: o.kind === 'white' ? 0.4 : 0 })); }); };
  /** מסך על קיר עם מסגרת; draw — מסך חי (K.screen), אחרת צבע. */
  K.tv = (p, o = {}) => { const q = at(p), w = o.w || 1.4, h = o.h || w * 0.56, y = o.y ?? 1.4; put(p, 0, 0, 0, (g) => { g.box(0, y, 0, w + 0.06, h + 0.06, 0.06, BLACK, { bottom: true, ao: 1, bev: 0.01 }); if (!o.draw) g.plane(0, y + 0.03, -0.035, w, h, m('flat', o.color || '#2b6d9c', { glow: 0.85 })); }); if (o.draw) { const f = pt(q, 0, -0.036); K.screen({ x: f.x, z: f.z, y: y + 0.03, w, h, yaw: q.yaw, draw: o.draw, fps: o.fps || 1, px: o.px || 512, id: o.id }); } return q; };
  K.clock = (p, o = {}) => { const q = at(p), y = o.y ?? 2.2, f = pt(q, 0, -0.03); put(p, 0, 0, 0, (g) => { void g; }); K.screen({ x: f.x, z: f.z, y, w: 0.42, h: 0.42, yaw: q.yaw, px: 128, fps: 0.2, round: true, draw: (g, w, h, t, R) => { const tod = R && R.tod ? R.tod() : 12; g.clearRect(0, 0, w, h); g.fillStyle = '#23303d'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 1, 0, 6.3); g.fill(); g.fillStyle = '#fbfaf5'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 7, 0, 6.3); g.fill(); g.strokeStyle = '#23303d'; g.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = i * 0.5236; g.beginPath(); g.moveTo(w / 2 + Math.sin(a) * w * 0.36, h / 2 - Math.cos(a) * w * 0.36); g.lineTo(w / 2 + Math.sin(a) * w * 0.42, h / 2 - Math.cos(a) * w * 0.42); g.stroke(); } const hand = (a, l, lw) => { g.lineWidth = lw; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.sin(a) * w * l, h / 2 - Math.cos(a) * w * l); g.stroke(); }; hand((tod % 12) * 0.5236, 0.22, 6); hand((tod % 1) * 6.283, 0.33, 4); } }); };
  /** תמונה ממוסגרת (נוף מצויר): kind 'sea' | 'city' | 'hills' | 'tree' */
  K.picture = (p, o = {}) => { const q = at(p), w = o.w || 1.1, h = o.h || 0.75, y = o.y ?? 1.35; put(p, 0, 0, 0, (g) => g.box(0, y, 0, w + 0.1, h + 0.1, 0.05, m('veneer', o.frame || '#5b3d26'), { bottom: true, ao: 1, bev: 0.012 })); const f = pt(q, 0, -0.03); K.sign({ x: f.x, z: f.z, y: y + 0.05, w, h, yaw: q.yaw, key: o.key || (o.draw ? drawKey(o.draw) : 'pic-' + (o.kind || 'sea')), draw: o.draw || scenery(o.kind || 'sea'), px: 384 }); };
  K.box = (p, w, h, d, mt, o = {}) => put(p, o.noCol && o.noShadow ? 0 : w, d, h, (g) => g.box(0, 0, 0, w, h, d, mt, { bev: o.bev ?? 0.015, ...o }), o);
  /** כיור, ברז ומראה */
  K.sink = (p, o = {}) => put(p, o.w || 0.6, 0.46, 0.88, (g) => { const w = o.w || 0.6; g.box(0, 0, 0.02, w, 0.8, 0.42, m('veneer', o.color || '#e4e8ea')); g.box(0, 0.8, 0, w, 0.08, 0.48, W, { bev: 0.02 }); g.box(0, 0.872, -0.02, w * 0.62, 0.012, 0.28, m('flat', '#aebcc4', { gloss: 0.6 })); g.rod([0, 0.88, 0.17], [0, 1.08, 0.17], 0.014, CHROME, 6); g.rod([0, 1.08, 0.17], [0, 1.05, 0.03], 0.012, CHROME, 6); if (o.mirror !== false) { g.box(0, 1.2, 0.215, w, 0.75, 0.02, m('flat', '#bcd3dc', { gloss: 1 })); } });
  /** מטבח: רצף ארונות תחתונים (ועליונים) w, עם כיריים/כיור/מיקרוגל */
  K.kitchen = (p, o = {}) => { const w = o.w || 3, c = m('veneer', o.color || '#dfe5e2'), n = Math.round(w / 0.6); return put(p, w, 0.62, 0.92, (g) => { g.box(0, 0.08, 0.01, w, 0.78, 0.58, c); g.box(0, 0, 0.05, w, 0.08, 0.5, DARK); g.box(0, 0.86, 0, w + 0.02, 0.05, 0.63, m('marble', o.top || '#4a4f55'), { bev: 0.012 }); for (let i = 0; i < n; i++) { const x = -w / 2 + (w * (i + 0.5)) / n; g.box(x, 0.11, -0.29, w / n - 0.02, 0.72, 0.02, c, { bev: 0.006 }); g.box(x, 0.76, -0.31, 0.16, 0.015, 0.02, CHROME); } g.box(-w * 0.28, 0.905, -0.02, 0.5, 0.012, 0.36, m('flat', '#aebcc4', { gloss: 0.7 })); g.rod([-w * 0.28, 0.91, 0.2], [-w * 0.28, 1.16, 0.2], 0.013, CHROME, 6); g.rod([-w * 0.28, 1.16, 0.2], [-w * 0.28, 1.12, 0.03], 0.012, CHROME, 6); g.box(w * 0.2, 0.905, 0, 0.56, 0.015, 0.48, BLACK); for (const x of [-0.13, 0.13]) for (const z of [-0.11, 0.11]) g.cyl(w * 0.2 + x, 0.92, z, 0.075, 0.075, 0.006, m('flat', '#a33a2a', { glow: 0.3 }), 10); if (o.upper !== false) { g.box(0, 1.5, 0.12, w, 0.62, 0.36, c, { bottom: true, bev: 0.008 }); for (let i = 0; i < n; i++) g.box(-w / 2 + (w * (i + 0.5)) / n, 1.52, -0.07, w / n - 0.02, 0.58, 0.018, c, { bev: 0.006 }); g.box(0, 1.485, 0.05, w - 0.1, 0.012, 0.04, m('flat', '#fff0cc', { glow: 1 }), { bottom: true }); } g.plane(0, 0.91, 0.3, w, 0.59, m('tile', o.splash || '#cfe0dc')); }); };
  K.fridge = (p, o = {}) => put(p, 0.72, 0.7, 1.85, (g) => { const c = m('metal', o.color || '#dfe4e7', { gloss: 0.5 }); g.box(0, 0.04, 0, 0.72, 1.81, 0.68, c, { bev: 0.02 }); g.box(0, 1.2, -0.345, 0.7, 0.012, 0.01, DARK); g.box(-0.28, 1.28, -0.37, 0.03, 0.4, 0.03, CHROME); g.box(-0.28, 0.65, -0.37, 0.03, 0.45, 0.03, CHROME); });
  /** עמוד בטון / שיש */
  K.column = (p, o = {}) => put(p, o.w || 0.5, o.w || 0.5, 9, (g) => { const w = o.w || 0.5, h = o.h || K.R.h; if (o.round) { g.cyl(0, 0, 0, w / 2, w / 2, h, m(o.tex || 'marble', o.color || '#ece5d8'), 18); g.cyl(0, 0, 0, w / 2 + 0.06, w / 2 + 0.03, 0.16, m('marble', '#b9ad98'), 18); g.cyl(0, h - 0.18, 0, w / 2 + 0.02, w / 2 + 0.08, 0.18, m('marble', '#d9cfbd'), 18); } else { g.box(0, 0, 0, w, h, w, m(o.tex || 'plaster', o.color || '#e9e6de')); g.box(0, 0, 0, w + 0.05, 0.14, w + 0.05, m('flat', o.foot || '#5b6066')); } });
  /** מעקה / חבל תור בין נקודות (קומה) */
  K.rope = (pts, o = {}) => { G.at(0, 0, 0, 0); for (let i = 0; i < pts.length; i++) { const [x, z] = pts[i]; G.cyl(x, 0, z, 0.15, 0.14, 0.02, CHROME, 12); G.cyl(x, 0.02, z, 0.022, 0.022, 0.92, CHROME, 8); G.ball(x, 0.97, z, 0.04, 0.04, 0.04, CHROME, 8, 6); K.solid(x, z, 0.16, 0.16, 0, 0.9, { a: 0.3 }); if (i) { const [a, b] = pts[i - 1]; const c = m('fabric', o.color || '#8c2f2a'); let p0 = [a, 0.88, b]; for (let k = 1; k <= 6; k++) { const t = k / 6, p1 = [a + (x - a) * t, 0.88 - Math.sin(t * Math.PI) * 0.16, b + (z - b) * t]; G.rod(p0, p1, 0.016, c, 5); p0 = p1; } K.solid((a + x) / 2, (b + z) / 2, Math.hypot(x - a, z - b), 0.04, Math.atan2(z - b, x - a), 0.8, { noShadow: true }); } } };
  K.rug = (x, z, w, d, o = {}) => { G.at(0, 0, 0, 0); G.flat(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0.012, m(o.tex || 'rug', o.color || '#ffffff'), true); };
  /** חלק נייד (אלונקה, קופסה, כבאית…): draw(g) במרחב מקומי; נבנה כרשת נפרדת → R.props[id] (position, rotation) */
  K.prop = (id, p, draw, o = {}) => { const q = at(p); (K.S.props || (K.S.props = [])).push({ id, x: q.x, z: q.z, yaw: q.yaw, y: o.y || 0, draw, room: K.room, o }); if (o.solid) K.solid(q.x, q.z, o.solid[0], o.solid[1], q.yaw, o.solid[2] || 1); return q; };
}

export function stretcherGeo(g, o = {}) {
  for (const x of [-0.26, 0.26]) for (const z of [-0.8, 0.8]) g.cyl(x, 0, z, 0.06, 0.06, 0.1, DARK, 8);
  for (const s of [-1, 1]) { g.rod([s * 0.26, 0.1, -0.8], [s * 0.26, 0.62, 0.6], 0.016, CHROME, 5); g.rod([s * 0.26, 0.1, 0.8], [s * 0.26, 0.62, -0.6], 0.016, CHROME, 5); g.rod([s * 0.31, 0.68, -0.98], [s * 0.31, 0.68, 0.98], 0.018, CHROME, 6); }
  g.box(0, 0.62, 0, 0.6, 0.04, 1.92, STEEL, { bottom: true }); g.box(0, 0.66, 0, 0.56, 0.09, 1.88, m('leather', o.color || '#e0762c'), { bev: 0.03 }); g.box(0, 0.74, 0.74, 0.42, 0.08, 0.3, W, { bev: 0.03 });
  if (o.lying) { const b = m('fabric', '#f0ede4'); g.ball(0, 0.78, -0.25, 0.25, 0.15, 0.78, b, 12, 6); for (const z of [-0.6, 0.1]) g.box(0, 0.9, z, 0.5, 0.02, 0.06, m('flat', '#c8372d')); }
}

// מוניטור חי: הקצב מ-R.pulse(id, bpm)
function liveVitals(g, w, h, t, bpm) { g.fillStyle = '#041016'; g.fillRect(0, 0, w, h); if (bpm == null) { g.fillStyle = '#1c4a3a'; g.fillRect(w * 0.08, h * 0.5, w * 0.6, 2); return; } const f = bpm / 60; g.strokeStyle = '#4dff8a'; g.lineWidth = h * 0.02; g.beginPath(); for (let x = 0; x <= w * 0.72; x += 2) { const u = bpm ? (((x / w) * 2.4 + t) * f) % 1 : 1, q = u > 0.4 && u < 0.44 ? -0.4 : u >= 0.44 && u < 0.5 ? 1 : u >= 0.5 && u < 0.54 ? -0.35 : u > 0.68 && u < 0.8 ? 0.2 : 0, Y = h * 0.42 - q * h * 0.26; if (x) g.lineTo(x, Y); else g.moveTo(x, Y); } g.stroke(); g.fillStyle = '#4dff8a'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = `800 ${h * 0.34}px Arial`; g.fillText(String(Math.round(bpm)), w * 0.97, h * 0.4); g.fillStyle = '#4cc9ff'; g.font = `700 ${h * 0.18}px Arial`; g.fillText('98%', w * 0.97, h * 0.8); }
const vitals = (v) => (g, w, h) => {
  g.fillStyle = '#041016'; g.fillRect(0, 0, w, h); const L = [['#4dff8a', 0.25, 96 - (v % 3) * 9], ['#4cc9ff', 0.55, 98 - (v % 2)], ['#ffd84c', 0.82, 14 + (v % 5)]];
  for (const [c, y, n] of L) { g.strokeStyle = c; g.lineWidth = h * 0.016; g.beginPath(); for (let x = 0; x <= w * 0.72; x += 2) { const t = (x / w) * 5 + v * 0.3, f = t % 1; const q = y < 0.4 ? (f > 0.4 && f < 0.44 ? -0.5 : f >= 0.44 && f < 0.5 ? 1 : f >= 0.5 && f < 0.54 ? -0.35 : f > 0.68 && f < 0.8 ? 0.2 : 0) : y < 0.6 ? Math.max(0, Math.sin(t * 6.28)) * 0.6 : Math.sin(t * 2.4) * 0.35; const Y = h * y - q * h * 0.13; if (x) g.lineTo(x, Y); else g.moveTo(x, Y); } g.stroke(); g.fillStyle = c; g.font = `700 ${h * 0.2}px Arial`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(String(n), w * 0.97, h * y); }
};
export const scenery = (kind) => (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h * 0.62); sky.addColorStop(0, kind === 'city' ? '#f2a65a' : '#6fb4e0'); sky.addColorStop(1, '#fbe9c9'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  if (kind === 'sea') { g.fillStyle = '#2f7f9f'; g.fillRect(0, h * 0.58, w, h); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; for (let i = 0; i < 16; i++) { const y = h * (0.62 + i * 0.024), x = (i * 97) % w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30 + (i % 4) * 14, y); g.stroke(); } g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w * 0.6, h * 0.26); g.lineTo(w * 0.6, h * 0.6); g.lineTo(w * 0.72, h * 0.6); g.fill(); g.fillStyle = '#7b3f2a'; g.fillRect(w * 0.54, h * 0.61, w * 0.2, h * 0.05); g.fillStyle = '#ecd9a6'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.86); g.quadraticCurveTo(w * 0.4, h * 0.82, w * 0.75, h); g.fill(); }
  else if (kind === 'city') { for (let i = 0; i < 16; i++) { const bw = w * 0.075, x = i * bw * 0.86, bh = h * (0.24 + ((i * 37) % 11) / 26); g.fillStyle = ['#3b4660', '#4d5976', '#2f3950'][i % 3]; g.fillRect(x, h * 0.86 - bh, bw, bh); g.fillStyle = '#ffd98a'; for (let k = 0; k < 14; k++) if ((k * 7 + i) % 3) g.fillRect(x + 4 + (k % 3) * bw * 0.28, h * 0.86 - bh + 7 + Math.floor(k / 3) * 13, 5, 6); } g.fillStyle = '#2b3448'; g.fillRect(0, h * 0.86, w, h); }
  else { for (const [y, c, a] of [[0.55, '#8fae8a', 0.12], [0.66, '#6f9a68', 0.1], [0.78, '#4f7f4a', 0.08]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (y + Math.sin(x / w * 7 + y * 20) * a)); g.lineTo(w, h); g.fill(); } if (kind === 'tree') { g.fillStyle = '#5b3a22'; g.fillRect(w * 0.47, h * 0.45, w * 0.05, h * 0.42); g.fillStyle = '#5f8f3f'; for (const [x, y, r] of [[0.5, 0.32, 0.17], [0.38, 0.42, 0.13], [0.61, 0.42, 0.14]]) { g.beginPath(); g.arc(w * x, h * y, h * r * 1.3, 0, 6.3); g.fill(); } } }
};
