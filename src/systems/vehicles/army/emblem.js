// סמל בסיס הגבעה: מגן, גבעה, וכנף שעולה מעליה. ציור שלנו, בלי צורות וסימנים של צבא אמיתי.
export function drawEmblem(g, x, y, r, { mono = null, ring = '#e3c06a', sky = '#24425c', hill = '#6f7f4a', wing = '#f1ead6' } = {}) {
  const c = (v) => mono || v; g.save(); g.translate(x, y); g.lineJoin = g.lineCap = 'round';
  const shield = (k) => { g.beginPath(); g.moveTo(0, -r * k); g.quadraticCurveTo(r * 0.5 * k, -r * 0.86 * k, r * 0.86 * k, -r * 0.78 * k); g.quadraticCurveTo(r * 0.92 * k, r * 0.4 * k, 0, r * k); g.quadraticCurveTo(-r * 0.92 * k, r * 0.4 * k, -r * 0.86 * k, -r * 0.78 * k); g.quadraticCurveTo(-r * 0.5 * k, -r * 0.86 * k, 0, -r * k); g.closePath(); };
  if (mono) { shield(1); g.strokeStyle = mono; g.lineWidth = r * 0.1; g.stroke(); } else { shield(1); g.fillStyle = ring; g.fill(); shield(0.88); g.fillStyle = sky; g.fill(); }
  g.save(); shield(0.84); g.clip();
  g.fillStyle = c(hill); g.beginPath(); g.moveTo(-r, r); g.lineTo(-r, r * 0.42); g.quadraticCurveTo(-r * 0.35, r * 0.02, r * 0.05, r * 0.36); g.quadraticCurveTo(r * 0.5, r * 0.16, r, r * 0.5); g.lineTo(r, r); g.closePath(); g.fill(); g.restore();
  g.fillStyle = c(wing); // הכנף: שלוש נוצות
  for (const [k, dy] of [[1, 0], [0.74, 0.2], [0.48, 0.38]]) { g.beginPath(); g.moveTo(-r * 0.56, r * (0.06 + dy * 0.3)); g.quadraticCurveTo(-r * 0.1, r * (-0.18 + dy), r * 0.62 * k, r * (-0.62 + dy)); g.quadraticCurveTo(r * 0.3 * k, r * (-0.1 + dy), -r * 0.2, r * (0.12 + dy * 0.4)); g.closePath(); g.fill(); }
  g.restore();
}
