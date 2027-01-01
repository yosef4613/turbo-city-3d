// צללית של מטוס מלמעלה על קנבס (השלטים של חניון המטוסים והמצפה)
import { PLANE_INFO } from '../layout.js';
/** x, y — המרכז, w — רוחב הכנפיים בפיקסלים, a — סיבוב, id — הסוג */
export function plan(q, x, y, w, color, a = 0, id = 'AC-MW-01') {
  const I = PLANE_INFO[id] || PLANE_INFO['AC-MW-01'], k = w / I.span, H = I.span / 2, R = I.fw / 2, n = -I.L * 0.5, straight = /TP|TB/.test(id), high = id === 'AC-HC-01', m = I.L * (straight ? -0.08 : high ? -0.06 : -0.04), sw = straight ? 0.6 : high ? I.span * 0.13 : I.span * 0.24, wc = I.L * (straight ? 0.095 : 0.165), tc = wc * 0.3;
  const half = [[R, n + R * 3.4], [R, m - wc * 0.5], [H, m - wc * 0.5 + sw], [H, m - wc * 0.5 + sw + tc], [R + H * 0.3, m + wc * 0.5 + (straight ? 0 : sw * 0.14)], [R, m + wc * 0.5], [R * 0.8, n + I.L * 0.82], [H * 0.35, n + I.L * 0.93], [H * 0.35, n + I.L * 0.965], [R * 0.25, n + I.L * 0.96]];
  q.save(); q.translate(x, y); q.rotate(a); q.scale(k, k); q.fillStyle = color; q.beginPath(); q.moveTo(0, n); q.bezierCurveTo(R * 0.9, n + R * 0.6, R, n + R * 2, R, n + R * 3.4);
  for (const [u, v] of half) q.lineTo(u, v); q.lineTo(0, n + I.L); for (const [u, v] of half.slice().reverse()) q.lineTo(-u, v);
  q.bezierCurveTo(-R, n + R * 2, -R * 0.9, n + R * 0.6, 0, n); q.closePath(); q.fill();
  for (const f of /HC|LG/.test(id) ? [0.33, 0.6] : [0.33]) for (const s of [-1, 1]) q.fillRect(s * H * f - R * 0.42, m - wc * 0.5 + sw * f - R * (straight ? 1.2 : 1), R * 0.84, R * 1.9);
  q.restore();
}
