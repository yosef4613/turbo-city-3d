// סבב 8.5 (צ'אט 173): השלמות אחור לדגמים שכבר בנויים — בלי לבנות אותם מחדש. מידות במטרים, x מהאמצע, y מהקרקע, d מהחרטום.
//   sm [d0, y0, y1, x1]   נורמלים חלקים על הדופן האחורית (בלי קו שבירה באמצע) · deck [d0, d1, x1]  אותו דבר על מכסה תא המטען
//   crease [y, גובה, x, בליטה]  קפל אופקי עם צל מתחתיו · cut [[x, y]…]  קו פתיחה, מהאמצע החוצה ולמעלה או להפך, משוקף (cut2 — קו נוסף)
//   strip [y, x, חומר]  פס דק · low [y0, y1, x0, x1]  לוח תחתון שחור · fins [x…]  להבי מפזר · lip [d, אורך, x, גובה]  שפת זנב · panel [x, y0, y1]  הבלטה בדלת ארגז
//   smf [d1, y0, y1, x1]  נורמלים חלקים על החזית · oval: 1  סמל אליפסה שלם וניטרלי במקום הטבעת
//   bar [y, x]  פס אור דק בשקע שחור · tips: 1 — קצה אגזוז מלא (trim.js) · pr — גובה הלוחית
import { kit } from './kit85.js';
export const FIX = {
  exec: { tips: 1, sm: [4.6, 0.3, 0.84, 0.7], deck: [4.52, 4.92, 0.66], crease: [0.755, 0.05, 0.74], cut: [[0.72, 0.84], [0.72, 0.61], [0.66, 0.59], [0, 0.585]], strip: [0.385, 0.74, 'chrome'] },
  sportsedan: { oval: 1, tips: 1, sm: [4.5, 0.36, 0.76, 0.7], deck: [4.4, 4.82, 0.62], crease: [0.66, 0.05, 0.68], cut: [[0.7, 0.74], [0.64, 0.6], [0.58, 0.585], [0, 0.58]], lip: [4.8, 0.2, 0.62, 0.026] },
  limo: { tips: 1, sm: [8.1, 0.3, 0.86, 0.74], deck: [7.8, 8.44, 0.7], crease: [0.76, 0.05, 0.78], cut: [[0.74, 0.8], [0.74, 0.52], [0.68, 0.5], [0, 0.495]], strip: [0.41, 0.8, 'chrome'] },
  flagship: { smf: [0.35, 0.36, 0.98, 0.95], tips: 1, sm: [5.3, 0.4, 1.04, 0.74], deck: [4.8, 5.6, 0.72], crease: [0.93, 0.055, 0.7], cut: [[0.74, 1.08], [0.74, 0.545], [0.68, 0.525], [0, 0.52]], strip: [0.47, 0.88, 'chrome'] },
  luxsuv: { tips: 1, sm: [4.6, 0.45, 1.08, 0.66], crease: [0.9, 0.05, 0.62], cut: [[0.7, 1.12], [0.7, 0.6], [0.64, 0.585], [0, 0.58]], strip: [0.5, 0.78, 'chrome'], bar: [1.03, 0.7] },
  cabrio: { tips: 1, sm: [4.4, 0.4, 0.76, 0.66], deck: [4.0, 4.74, 0.6], crease: [0.665, 0.045, 0.7], cut: [[0.62, 0.74], [0.6, 0.6], [0.54, 0.585], [0, 0.58]] },
  gt: { tips: 1, sm: [4.35, 0.34, 0.86, 0.7], deck: [4.3, 4.72, 0.6], crease: [0.68, 0.045, 0.68], cut: [[0.56, 0.78], [0.54, 0.61], [0.48, 0.595], [0, 0.59]], bar: [0.86, 0.42] },
  muscle: { tips: 1, sm: [4.3, 0.46, 0.74, 0.76], deck: [4.25, 4.7, 0.68], crease: [0.675, 0.04, 0.8] },
  roadster: { oval: 1, tips: 1, sm: [4.0, 0.36, 0.78, 0.68], deck: [3.6, 4.42, 0.58], crease: [0.685, 0.045, 0.68], cut: [[0.6, 0.76], [0.58, 0.61], [0.52, 0.6], [0, 0.595]] },
  rearsport: { oval: 1, tips: 1, sm: [4.0, 0.34, 0.72, 0.6], crease: [0.6, 0.04, 0.6], strip: [0.385, 0.62, 'gloss'] },
  midengine: { oval: 1, sm: [4.1, 0.4, 0.93, 0.6], crease: [0.765, 0.035, 0.36] },
  superv8: { oval: 1, tips: 1, sm: [4.1, 0.5, 0.95, 0.66], deck: [3.7, 4.52, 0.55], crease: [0.7, 0.045, 0.62] },
  wedge: { oval: 1 }, superv12: { oval: 1 },
  hyperev: { oval: 1, pr: 0.5, sm: [4.2, 0.4, 0.6, 0.6] },
  grandcoupe: { smf: [0.35, 0.3, 0.9, 0.9], tips: 1, sm: [4.8, 0.36, 0.96, 0.66], deck: [4.7, 5.15, 0.62], crease: [0.8, 0.05, 0.64], cut: [[0.68, 0.98], [0.68, 0.485], [0.62, 0.465], [0, 0.46]], strip: [0.415, 0.8, 'chrome'] },
  vision: { low: [0.215, 0.345, 0.78, 0.82], fins: [0.2, 0.42, 0.64], cut: [[0.86, 0.7], [0.86, 0.41], [0, 0.405]] },
  celest: { sm: [4.9, 0.34, 0.95, 0.58], deck: [5.1, 5.4, 0.55], crease: [0.76, 0.05, 0.56], cut: [[0.6, 0.94], [0.6, 0.48], [0.54, 0.46], [0, 0.455]] },
  sixsix: { tips: 1, panel: [0.6, 1.13, 1.27], cut: [[0.73, 1.45], [0.73, 0.915], [0, 0.915]] },
};
export function drawFix(h) {
  const o = FIX[h.info.id]; if (!o || !h.raw) return;
  const k = kit({ ...h.raw, S: h.S, info: h.info, B: h.B, lod: h.lod, F: h.F, R: h.R, SD: h.SD, T: h.T, onLid: h.onLid }), { rear, near, lod } = k, INK = '#050607';
  if (lod > 1) return;
  if (near && o.sm) k.smoothRear({ d0: o.sm[0], y0: o.sm[1], y1: o.sm[2], x1: o.sm[3], n: [0.5, 0.12, 0.98] });
  if (near && o.smf) k.smoothFront({ d1: o.smf[0], y0: o.smf[1], y1: o.smf[2], x1: o.smf[3] });
  if (near && o.oval) k.oval('front', h.info.d.nose - 0.1, 0.036, 0.022, 0.009, 'chrome', '#15181c', 12);
  if (near && o.deck) k.smoothTop({ d0: o.deck[0], d1: o.deck[1], x1: o.deck[2], k: 0.12 });
  const wide = (m, x, y0, y1, nu, off, e) => rear(m, [[-x, y0], [x, y0]], [[-x, y1], [x, y1]], near ? nu : 8, 1, off, { one: 1, lod: 1, ...e });
  if (o.low) { const [y0, y1, x0, x1] = o.low; rear('gloss', [[-x0, y0], [x0, y0]], [[-x1, y1], [x1, y1]], near ? 12 : 8, near ? 2 : 1, 0.012, { one: 1, lod: 1 }); if (near) for (const x of o.fins || []) rear(INK, [[x, y0], [x + 0.014, y0]], [[x + 0.02, y1 - 0.01], [x + 0.034, y1 - 0.01]], 1, 1, 0.035); }
  if (o.strip) wide(near ? o.strip[2] : '#9aa0a5', o.strip[1], o.strip[0], o.strip[0] + 0.012, 14, 0.014);
  if (o.bar) { wide('#0a0b0c', o.bar[1], o.bar[0] - 0.012, o.bar[0] + 0.024, 12, 0.005); wide('led', o.bar[1] - 0.01, o.bar[0], o.bar[0] + 0.011, 12, 0.012); }
  if (!near) return;
  if (o.crease) { const [y, g, x, p = 0.017] = o.crease; k.lid(() => { rear('paint', [[-x, y], [x, y]], [[-x - 0.01, y + g], [x + 0.01, y + g]], 14, 2, 0.002, { one: 1, push: [p, 0] }); rear(k.shade(0.35), [[-x, y - 0.013], [x, y - 0.013]], [[-x, y], [x, y]], 14, 1, 0.002, { one: 1, push: [0, p] }); }); }
  if (o.cut) k.lid(() => { for (let i = 0; i < o.cut.length - 1; i++) { const a = o.cut[i], b = o.cut[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = ((b[1] - a[1]) / l) * 0.0035, ny = (-(b[0] - a[0]) / l) * 0.0035; rear(INK, [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny]], [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny]], Math.max(2, Math.round(l / 0.07)), 1, 0.004); } });
  if (o.panel) { const [x, y0, y1] = o.panel, p = 0.016; k.lid(() => { rear('paint', [[-x, y0], [x, y0]], [[-x + 0.02, y0 + 0.025], [x - 0.02, y0 + 0.025]], 8, 1, 0.003, { one: 1, push: [0, p] }); rear('paint', [[-x + 0.02, y0 + 0.025], [x - 0.02, y0 + 0.025]], [[-x + 0.02, y1 - 0.025], [x - 0.02, y1 - 0.025]], 8, 1, 0.003, { one: 1, push: p }); rear('paint', [[-x + 0.02, y1 - 0.025], [x - 0.02, y1 - 0.025]], [[-x, y1], [x, y1]], 8, 1, 0.003, { one: 1, push: [p, 0] }); rear(INK, [[-x, y0 - 0.01], [x, y0 - 0.01]], [[-x, y0], [x, y0]], 8, 1, 0.004, { one: 1 }); }); }
  if (o.lip) { const [d, len, X, up] = o.lip, c = (u) => ((u - 0.5) * 2) ** 2, e = (u) => k.T(d - 0.12 * c(u), (u - 0.5) * 2 * X), { patch } = h.raw, B = h.B.shell; k.lid(() => { patch(B, (u, v) => { const q = e(u), a = k.T(d - len - 0.12 * c(u), (u - 0.5) * 2 * X); return [q[0], a[1] + (q[1] + up - a[1]) * v * v + 0.003, a[2] + (q[2] + 0.045 - a[2]) * v]; }, 14, 3, 0, h.raw.paint, [0, 1, 0]); patch(B, (u, v) => { const q = e(u); return [q[0], q[1] + up + 0.003 - (up + 0.002) * v, q[2] + 0.045 - 0.018 * v]; }, 14, 1, 0, h.raw.fixed('#0b0c0e'), [0, 0, 1]); }); }
}
