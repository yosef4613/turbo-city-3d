// מותגי החנויות של המשחק הקודם שאין להם לוגו וקטורי ב-quarry (G7_BRANDS, 058_D3_C3_D4_p470.js — "סימן קנבס פשוט"):
// מכולת הפינה, קיוסק האגם, ביסטרו המגדלים, קיוסק התחנה. הצבעים, השמות והסימנים — כמו בקוד הישן (g7Logo + g7Mark),
// מצוירים בקוד (בלי תמונות), בתיבה של 26 יחידות סביב (0,0) — אותו סגנון של הסמלים הישנים.
import { MORE } from './shops_more.js';
import { drawMark, hasMark } from './shops_marks.js';
export const EXTRA = {
  corner: { id: 'corner', name: 'מכולת הפינה', kind: 'מכולת', type: 'grocery', group: 'city', src: 'g7', mark: 'awning', colors: { deep: '#b8322a', accent: '#f6ecd4', light: '#fff8ea' }, parts: {} },
  lakek: { id: 'lakek', name: 'קיוסק האגם', kind: 'קיוסק', type: 'kiosk', group: 'city', src: 'g7', mark: 'wave', colors: { deep: '#1b6fae', accent: '#ffffff', light: '#ffffff' }, box: '#4aa8e8', parts: {} },
  bistro: { id: 'bistro', name: 'ביסטרו המגדלים', kind: 'מסעדה', type: 'restaurant', group: 'city', src: 'g7', mark: 'towers', colors: { deep: '#16181c', accent: '#d9b24c', light: '#f4ead2' }, parts: {} },
  stationk: { id: 'stationk', name: 'קיוסק התחנה', kind: 'קיוסק', type: 'kiosk', group: 'city', src: 'g7', mark: 'clock', colors: { deep: '#1f4fa0', accent: '#ffc928', light: '#ffffff' }, box: '#ffc928', ink: '#1f4fa0', parts: {} },
  // סבב 4 (r4-gfx-inside1): עסקים חדשים עם פנים אמיתיים (city/inside) — אותו סגנון סימן
  bakery: { id: 'bakery', name: 'המאפייה', kind: 'מאפייה', type: 'bakery', group: 'city', src: 'g7', mark: 'bread', colors: { deep: '#7a4522', accent: '#ffdc9c', light: '#fff4dc' }, parts: {} },
  toys: { id: 'toys', name: 'עולם הצעצועים', kind: 'צעצועים', type: 'toys', group: 'city', src: 'g7', mark: 'blocks', colors: { deep: '#c4452a', accent: '#ffd95a', light: '#fffbe8' }, parts: {} },
  judaica: { id: 'judaica', name: 'יודאיקה טורבו', kind: 'תשמישי קדושה', type: 'judaica', group: 'city', src: 'g7', mark: 'cup', colors: { deep: '#1f2a4a', accent: '#e0bd62', light: '#f7efd8' }, parts: {} },
  taxi: { id: 'taxi', name: 'מוניות טורבו', kind: 'תחנת מוניות', type: 'taxi', group: 'city', src: 'g7', mark: 'taxi', colors: { deep: '#1b1b1d', accent: '#ffc928', light: '#fff6d0' }, parts: {} },
  // סבב 5 (r5-shops): כובעים, תיקים ומזוודות, כלי בית
  hats: { id: 'hats', name: 'כובעי הדר', kind: 'חנות כובעים', type: 'hats', group: 'city', src: 'r5', mark: 'hat', colors: { deep: '#3d2347', accent: '#f0cf8e', light: '#fff3d8' }, parts: {} },
  bags: { id: 'bags', name: 'ארוז ומוכן', kind: 'תיקים ומזוודות', type: 'bags', group: 'city', src: 'r5', mark: 'case', colors: { deep: '#b04a12', accent: '#ffe9c4', light: '#fff8ea' }, parts: {} },
  homeware: { id: 'homeware', name: 'בית יפה', kind: 'כלי בית', type: 'homeware', group: 'city', src: 'r5', mark: 'potheart', colors: { deep: '#2c4a52', accent: '#f2d9a8', light: '#fff6e0' }, parts: {} },
  ...Object.fromEntries(Object.values(MORE).filter((b) => !b.quarry).map((b) => [b.id, b])), // r9-shops
  safari: { id: 'safari', name: 'ספארי טורבו', kind: 'פארק חיות', type: 'park', group: 'city', src: 'r8', mark: 'paw', colors: { deep: '#4a2e12', accent: '#f4b52c', light: '#f6e9c8' }, parts: {} }, // r8-safari
};

function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
// g7Mark — הסימן בתיבה של 26 יחידות
function mark(g, m, col) {
  g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 2.2; g.lineCap = 'round'; g.lineJoin = 'round';
  const B = () => g.beginPath(), PI = Math.PI;
  if (m === 'awning') {
    B(); g.rect(-9.5, -9, 19, 5); g.fill();
    for (let i = 0; i < 4; i++) { B(); g.arc(-7.1 + i * 4.75, -4, 2.37, 0, PI); g.fill(); }
    g.lineWidth = 1.9; B(); g.rect(-6, 1, 12, 8); g.stroke(); B(); g.moveTo(0, 1); g.lineTo(0, 9); g.stroke();
  } else if (m === 'wave') {
    g.lineWidth = 2.1;
    for (const y of [-1.5, 5]) { B(); g.moveTo(-10, y); g.bezierCurveTo(-7, y - 3, -4, y - 3, -2, y); g.bezierCurveTo(0, y + 3, 3, y + 3, 5, y); g.bezierCurveTo(7, y - 3, 9, y - 3, 10, y - 1); g.stroke(); }
    B(); g.arc(5.5, -8.5, 2.6, 0, 2 * PI); g.fill();
  } else if (m === 'paw') {
    B(); g.ellipse(0, 4.6, 6.2, 5, 0, 0, 2 * PI); g.fill(); for (const [x, y, a] of [[-8, -1.6, -0.35], [-3.1, -6.2, -0.1], [3.1, -6.2, 0.1], [8, -1.6, 0.35]]) { B(); g.ellipse(x, y, 2.3, 3.3, a, 0, 2 * PI); g.fill(); }
  } else if (m === 'towers') {
    B(); g.rect(-8, -5, 6, 14); g.rect(1, -10, 6.5, 19); g.fill();
    B(); g.moveTo(-5, -5); g.lineTo(-5, -8); g.moveTo(4.25, -10); g.lineTo(4.25, -12); g.lineWidth = 1.4; g.stroke();
  } else if (m === 'clock') {
    g.lineWidth = 2; B(); g.arc(0, 0, 9, 0, 2 * PI); g.stroke();
    B(); g.moveTo(0, 0); g.lineTo(0, -6); g.moveTo(0, 0); g.lineTo(4.5, 2.5); g.stroke();
    B(); g.arc(0, 0, 1.3, 0, 2 * PI); g.fill();
  } else if (m === 'bread') {
    B(); g.moveTo(-10, 5); g.quadraticCurveTo(-11, -6, 0, -6); g.quadraticCurveTo(11, -6, 10, 5); g.closePath(); g.fill();
    g.save(); g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#7a4522'; g.lineWidth = 1.8; for (const x of [-5, 0, 5]) { B(); g.moveTo(x - 1.5, 1); g.lineTo(x + 1.5, -4); g.stroke(); } g.restore();
  } else if (m === 'blocks') {
    B(); g.rect(-9, 0, 8.5, 8.5); g.rect(0.7, 0, 8.5, 8.5); g.rect(-4.2, -9.2, 8.5, 8.5); g.fill();
  } else if (m === 'cup') {
    B(); g.moveTo(-7, -9); g.lineTo(7, -9); g.quadraticCurveTo(6.5, 1, 1.2, 2.5); g.lineTo(1.2, 6.5); g.lineTo(5.5, 9); g.lineTo(-5.5, 9); g.lineTo(-1.2, 6.5); g.lineTo(-1.2, 2.5); g.quadraticCurveTo(-6.5, 1, -7, -9); g.fill();
  } else if (m === 'taxi') {
    B(); g.moveTo(-10, 5); g.lineTo(-10, 0); g.lineTo(-6, -1); g.lineTo(-3.5, -6); g.lineTo(4.5, -6); g.lineTo(7, -1); g.lineTo(10, 0); g.lineTo(10, 5); g.closePath(); g.fill(); B(); g.rect(-2.5, -9.5, 6, 2.6); g.fill(); B(); g.arc(-5.5, 6, 2.6, 0, 2 * PI); g.arc(5.8, 6, 2.6, 0, 2 * PI); g.fill();
  } else if (m === 'hat') { // מגבעת: שוליים רחבים, כתר עם קפל, סרט בצבע הרקע, וניצוץ
    B(); g.ellipse(0, 5.2, 11.2, 3.1, 0, 0, 2 * PI); g.fill();
    B(); g.moveTo(-6.8, 4.6); g.lineTo(-5.8, -6.2); g.quadraticCurveTo(-3.4, -9.4, 0, -6.8); g.quadraticCurveTo(3.4, -9.4, 5.8, -6.2); g.lineTo(6.8, 4.6); g.closePath(); g.fill();
    g.fillStyle = '#3d2347'; B(); g.moveTo(-6.7, 3.4); g.quadraticCurveTo(0, 6, 6.7, 3.4); g.lineTo(6.4, 0.6); g.quadraticCurveTo(0, 3, -6.4, 0.6); g.closePath(); g.fill();
    g.fillStyle = col; B(); g.moveTo(9, -10); g.lineTo(9.8, -7.8); g.lineTo(12, -7); g.lineTo(9.8, -6.2); g.lineTo(9, -4); g.lineTo(8.2, -6.2); g.lineTo(6, -7); g.lineTo(8.2, -7.8); g.closePath(); g.fill();
  } else if (m === 'case') { // מזוודה בתנועה: גוף, ידית, צלעות, גלגלים ושני קווי דרך
    rr(g, -4.5, -5.5, 14, 13.5, 2.4); g.fill(); g.lineWidth = 1.8; B(); g.moveTo(-0.6, -5.5); g.lineTo(-0.6, -9.6); g.lineTo(5.6, -9.6); g.lineTo(5.6, -5.5); g.stroke();
    B(); g.arc(-1.6, 9.4, 1.5, 0, 2 * PI); g.arc(6.6, 9.4, 1.5, 0, 2 * PI); g.fill();
    g.strokeStyle = '#b04a12'; g.lineWidth = 1.5; for (const x of [-1, 2.5, 6]) { B(); g.moveTo(x, -2.6); g.lineTo(x, 5); g.stroke(); }
    g.strokeStyle = col; g.lineWidth = 1.8; for (const [a, b, y] of [[-11, -7, -1.5], [-9.5, -7, 2], [-11.5, -7, 5.5]]) { B(); g.moveTo(a, y); g.lineTo(b, y); g.stroke(); }
  } else if (m === 'potheart') { // סיר על האש, והאדים שלו לב
    rr(g, -7.4, 0, 14.8, 9.4, 2.6); g.fill(); B(); g.rect(-10.6, 2, 3.4, 2.2); g.rect(7.2, 2, 3.4, 2.2); g.rect(-8.6, -2.3, 17.2, 1.7); g.fill();
    B(); g.moveTo(0, -3.6); g.bezierCurveTo(-6.4, -7.2, -4.2, -12, -1.6, -11.2); g.quadraticCurveTo(-0.3, -10.8, 0, -9.4); g.quadraticCurveTo(0.3, -10.8, 1.6, -11.2); g.bezierCurveTo(4.2, -12, 6.4, -7.2, 0, -3.6); g.fill();
  }
}
/** g7Logo: ריבוע מעוגל בצבע המותג + הסימן. מחזיר true כשצויר */
export function drawExtraLogo(g, id, x, y, s) {
  const b = EXTRA[id];
  if (!b) return false;
  if (hasMark(id)) return drawMark(g, id, b.colors, x, y, s);
  if (b.src === 'r9') return false; // לוגו מלא (brands.js · fullLogo)
  g.save();
  g.translate(x + s / 2, y + s / 2);
  g.fillStyle = b.box || b.colors.deep; rr(g, -s / 2, -s / 2, s, s, s * 0.22); g.fill();
  g.scale(s / 26, s / 26);
  mark(g, b.mark, b.ink || b.colors.accent);
  g.restore();
  return true;
}
