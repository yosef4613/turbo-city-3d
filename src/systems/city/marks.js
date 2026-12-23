// מותגי החנויות של המשחק הקודם שאין להם לוגו וקטורי ב-quarry (G7_BRANDS, 058_D3_C3_D4_p470.js — "סימן קנבס פשוט"):
// מכולת הפינה, קיוסק האגם, ביסטרו המגדלים, קיוסק התחנה. הצבעים, השמות והסימנים — כמו בקוד הישן (g7Logo + g7Mark),
// מצוירים בקוד (בלי תמונות), בתיבה של 26 יחידות סביב (0,0) — אותו סגנון של הסמלים הישנים.
export const EXTRA = {
  corner: { id: 'corner', name: 'מכולת הפינה', kind: 'מכולת', type: 'grocery', group: 'city', src: 'g7', mark: 'awning', colors: { deep: '#b8322a', accent: '#f6ecd4', light: '#fff8ea' }, parts: {} },
  lakek: { id: 'lakek', name: 'קיוסק האגם', kind: 'קיוסק', type: 'kiosk', group: 'city', src: 'g7', mark: 'wave', colors: { deep: '#1b6fae', accent: '#ffffff', light: '#ffffff' }, box: '#4aa8e8', parts: {} },
  bistro: { id: 'bistro', name: 'ביסטרו המגדלים', kind: 'מסעדה', type: 'restaurant', group: 'city', src: 'g7', mark: 'towers', colors: { deep: '#16181c', accent: '#d9b24c', light: '#f4ead2' }, parts: {} },
  stationk: { id: 'stationk', name: 'קיוסק התחנה', kind: 'קיוסק', type: 'kiosk', group: 'city', src: 'g7', mark: 'clock', colors: { deep: '#1f4fa0', accent: '#ffc928', light: '#ffffff' }, box: '#ffc928', ink: '#1f4fa0', parts: {} },
  // סבב 4 (r4-gfx-inside1): עסקים חדשים עם פנים אמיתיים (city/inside) — אותו סגנון סימן
  bakery: { id: 'bakery', name: 'המאפייה', kind: 'מאפייה', type: 'bakery', group: 'city', src: 'g7', mark: 'bread', colors: { deep: '#7a4522', accent: '#ffdc9c', light: '#fff4dc' }, parts: {} },
  toys: { id: 'toys', name: 'עולם הצעצועים', kind: 'צעצועים', type: 'toys', group: 'city', src: 'g7', mark: 'blocks', colors: { deep: '#c4452a', accent: '#ffd95a', light: '#fffbe8' }, parts: {} },
  judaica: { id: 'judaica', name: 'יודאיקה טורבו', kind: 'תשמישי קדושה', type: 'judaica', group: 'city', src: 'g7', mark: 'cup', colors: { deep: '#1f2a4a', accent: '#e0bd62', light: '#f7efd8' }, parts: {} },
  garage: { id: 'garage', name: 'מוסך השכונה', kind: 'מוסך', type: 'garage', group: 'city', src: 'g7', mark: 'wrench', colors: { deep: '#24323c', accent: '#f08a24', light: '#ffffff' }, parts: {} },
  taxi: { id: 'taxi', name: 'מוניות טורבו', kind: 'תחנת מוניות', type: 'taxi', group: 'city', src: 'g7', mark: 'taxi', colors: { deep: '#1b1b1d', accent: '#ffc928', light: '#fff6d0' }, parts: {} },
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
  } else if (m === 'wrench') {
    g.lineWidth = 4; B(); g.moveTo(-6, 7); g.lineTo(3, -2); g.stroke(); g.lineWidth = 3.4; B(); g.arc(5.2, -4.4, 4, 0.2 * PI, 1.35 * PI); g.stroke();
  } else if (m === 'taxi') {
    B(); g.moveTo(-10, 5); g.lineTo(-10, 0); g.lineTo(-6, -1); g.lineTo(-3.5, -6); g.lineTo(4.5, -6); g.lineTo(7, -1); g.lineTo(10, 0); g.lineTo(10, 5); g.closePath(); g.fill(); B(); g.rect(-2.5, -9.5, 6, 2.6); g.fill(); B(); g.arc(-5.5, 6, 2.6, 0, 2 * PI); g.arc(5.8, 6, 2.6, 0, 2 * PI); g.fill();
  }
}
/** g7Logo: ריבוע מעוגל בצבע המותג + הסימן. מחזיר true כשצויר */
export function drawExtraLogo(g, id, x, y, s) {
  const b = EXTRA[id];
  if (!b) return false;
  g.save();
  g.translate(x + s / 2, y + s / 2);
  g.fillStyle = b.box || b.colors.deep; rr(g, -s / 2, -s / 2, s, s, s * 0.22); g.fill();
  g.scale(s / 26, s / 26);
  mark(g, b.mark, b.ink || b.colors.accent);
  g.restore();
  return true;
}
