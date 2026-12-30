// הסמל של טורבו בקנבס (ברק בתוך מד סיבובים) והשם באותיות נטויות — אותו ציור בכל מקום: אטלס הרכבים (vehicles/plates.js),
// עטיפת המטוסים (traffic/airport/turbo_livery.js) והמכולות והשלט בנמל (economy/port_mark.js). מדויק וקטן, בלי קובצי תמונה.
export const TURBO = { yellow: '#F5B700', bright: '#ffc21a', dark: '#14161a', red: '#e8402a', white: '#ffffff' };
export const TURBO_FONT = '"Arial Black", Heebo, Arial, "Liberation Sans", "DejaVu Sans", sans-serif';

/** הסמל במרכז (cx, cy) ברדיוס r. ring / bolt — צבעי הטבעת והברק (על רקע צהוב: טבעת וברק כהים) */
export function turboMark(g, cx, cy, r, ring = TURBO.bright, bolt = TURBO.white) {
  g.lineCap = 'butt';
  g.strokeStyle = ring; g.lineWidth = r * 0.2;
  g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.8, Math.PI * 1.86); g.stroke();
  g.strokeStyle = TURBO.red;
  g.beginPath(); g.arc(cx, cy, r, Math.PI * 1.9, Math.PI * 2.2); g.stroke();
  g.fillStyle = bolt;
  g.beginPath();
  for (const [x, y] of [[0.2, -0.78], [-0.42, 0.12], [-0.06, 0.12], [-0.2, 0.8], [0.44, -0.16], [0.08, -0.16]]) g.lineTo(cx + x * r, cy + y * r);
  g.closePath(); g.fill();
}

/** טקסט עברי נטוי ממורכז, מתוח לרוחב maxW (עד kMax פי הרוחב הטבעי) */
export function turboText(g, t, x, y, px, maxW, color, kMax = 1) {
  g.save();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.font = `900 ${px}px ${TURBO_FONT}`;
  const k = Math.min(kMax, maxW / g.measureText(t).width);
  g.translate(x, y); g.transform(1, 0, -0.16, 1, 0, 0); g.scale(k, 1);
  g.fillStyle = color; g.fillText(t, 0, 0);
  g.restore();
}
