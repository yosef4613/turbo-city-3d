// האייקונים של הממשק — נתוני קווים על רשת 24×24 (['p', d] מסלול · ['c', cx, cy, r] עיגול · ['r', x, y, w, h, rx] מלבן),
// מצוירים בקנבס (Path2D) — בלי SVG ובלי תמונות. 17 הראשונים — מ-quarry/ui/phone.js (האייקונים של המשחק הקודם);
// השאר — חדשים, באותו סגנון (קו 1.9, קצוות עגולים): סמלי הדמויות, המקומות במפה וההגדרות.
import { hiCanvas, mix } from './dom.js';

export const ICONS = {
  sunny: [['c', 9, 9, 3.2], ['p', 'M9 2.5v1.6M2.5 9h1.6M4.4 4.4l1.2 1.2M13.6 4.4l-1.2 1.2M4.4 13.6l1.2-1.2'], ['p', 'M9.5 20h8a3.6 3.6 0 00.4-7.2 5 5 0 00-9.5 1.4A3 3 0 009.5 20z']],
  door: [['p', 'M6 21V3h12v18M3.5 21h17'], ['c', 14.5, 12.5, 1]],
  // מהמחצבה (028 · PI)
  missions: [['p', 'M9 4h6l1 2h3v14H5V6h3z'], ['p', 'M9 13l2 2 4-4']],
  map: [['p', 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z'], ['p', 'M9 4v14M15 6v14']],
  nav: [['p', 'M12 3l7 17-7-4-7 4z']],
  garage: [['p', 'M3 13l2-5a2 2 0 012-1h10a2 2 0 012 1l2 5v5h-3v-2H6v2H3zM3 13h18'], ['c', 7.5, 14.5, 1], ['c', 16.5, 14.5, 1]],
  upgrades: [['p', 'M12 20V6M6 12l6-6 6 6M5 20h14']],
  shop: [['p', 'M5 8h14l-1 12H6zM9 8a3 3 0 016 0']],
  star: [['p', 'M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2 6.4 20.3l1.2-6.3L3 9.6l6.3-.8z']],
  medal: [['c', 12, 15.2, 5.8], ['p', 'M9.2 10.2L5.5 3h4.2L12 7.4 14.3 3h4.2l-3.7 7.2M12 12.4l.9 1.8 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z']],
  trophy: [['p', 'M8 4h8v5a4 4 0 01-8 0zM8 6H4c0 3 1 4 4 5M16 6h4c0 3-1 4-4 5M12 13v4M8 20h8M10 17h4']],
  stats: [['p', 'M4 20V10M10 20V4M16 20v-7M22 20H2']],
  save: [['p', 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6']],
  gear: [['c', 12, 12, 3], ['p', 'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1']],
  lock: [['r', 5, 11, 14, 9, 2], ['p', 'M8 11V8a4 4 0 018 0v3']],
  radio: [['r', 3, 9, 18, 11, 2], ['c', 8.5, 14.5, 2.5], ['p', 'M14 13h4M14 16h4M6 9l11-5']],
  msg: [['p', 'M4 5h16v11H9l-5 4z'], ['p', 'M8 9h8M8 12h5']],
  card: [['c', 12, 9, 3.5], ['p', 'M5 20c1-4 4-6 7-6s6 2 7 6']],
  home: [['p', 'M3 11l9-7 9 7'], ['p', 'M5 10v10h14V10'], ['p', 'M10 20v-6h4v6']],
  // סמלי הדמויות (characters.json → icon)
  wheel: [['c', 12, 12, 9], ['c', 12, 12, 2.6], ['p', 'M12 9.4V3.2M9.8 13.4l-5.4 3.1M14.2 13.4l5.4 3.1']],
  mic: [['r', 9, 3, 6, 11, 3], ['p', 'M6 11a6 6 0 0012 0M12 17v4M8.5 21h7']],
  flag: [['p', 'M5 21V4M5 4h12l-2.5 4 2.5 4H5']],
  cross: [['p', 'M12 2.8l7.4 12.9H4.6zM12 21.2l7.4-12.9H4.6z']], // מגן דוד (אמבולנס, בית חולים)
  phone: [['r', 7, 2.5, 10, 19, 2.5], ['p', 'M11 18.5h2']],
  toolbox: [['r', 3, 8, 18, 12, 2], ['p', 'M8.5 8V5h7v3M3 13h18M10 13v2.5h4V13']],
  briefcase: [['r', 3, 7, 18, 13, 2], ['p', 'M9 7V4.5h6V7M3 12.5h18']],
  badge: [['p', 'M12 3l7 3v6c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6z'], ['p', 'M12 8.3l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z']],
  anchor: [['c', 12, 5, 2], ['p', 'M12 7v14M8 11h8M4.5 13.5c0 4.3 3.3 7.5 7.5 7.5s7.5-3.2 7.5-7.5']],
  crane: [['p', 'M6 21V4l13 3M6 4L3 7.5M6 7.5h13M16 7.5V12M14 12h4v3h-4zM3 21h7']],
  hat: [['p', 'M8 15V5h8v10M4 15h16v2.5H4zM8 11.5h8']],
  bolt: [['p', 'M13 2.5L5 13.5h6l-1 8 8-11h-6z']],
  compass: [['c', 12, 12, 9], ['p', 'M15.5 8.5l-2 5-5 2 2-5z']],
  person: [['c', 12, 8, 4], ['p', 'M4 21c1-4.5 4.3-7 8-7s7 2.5 8 7']],
  // r8: חני (המוקד) — אוזניות עם מיקרופון; מלכי (השוק) — צבעוני
  headset: [['p', 'M4.5 14v-2a7.5 7.5 0 0115 0v2'], ['r', 3, 13, 4, 6, 1.6], ['r', 17, 13, 4, 6, 1.6], ['p', 'M19 19v.4c0 1.3-1.7 2.1-4.2 2.1H13.4'], ['c', 12.2, 21.5, 0.9]],
  // מכונה 92: האוזניות של יוסף (רדיו גם ברגל)
  headphones: [['p', 'M4 15v-3a8 8 0 0116 0v3'], ['r', 3, 14, 4.5, 6.5, 1.8], ['r', 16.5, 14, 4.5, 6.5, 1.8]],
  paw: [['p', 'M12 12.2c2.6 0 4.9 2.3 4.9 4.6 0 1.8-1.4 2.7-2.9 2.7-.8 0-1.3-.3-2-.3s-1.2.3-2 .3c-1.500 0-2.900-.9-2.900-2.700 0-2.300 2.300-4.600 4.900-4.600z'], ['p', 'M9.400 4.200c1 0 1.700 1.100 1.700 2.500s-.7 2.500-1.700 2.500-1.700-1.100-1.700-2.500.7-2.500 1.700-2.500zM14.600 4.200c1 0 1.700 1.100 1.700 2.500s-.7 2.500-1.700 2.500-1.700-1.100-1.700-2.500.7-2.500 1.700-2.500z'], ['p', 'M5.300 8.600c.9 0 1.600 1 1.600 2.200S6.200 13 5.300 13s-1.600-1-1.600-2.200.7-2.200 1.600-2.200zM18.700 8.600c.9 0 1.600 1 1.600 2.200s-.7 2.200-1.600 2.200-1.600-1-1.600-2.200.7-2.200 1.600-2.200z']], // r8-safari
  flower: [['p', 'M12 13.5c-3.4 0-5.5-2.6-5.5-6.8l2.8 1.9L12 4l2.7 4.6 2.8-1.9c0 4.2-2.1 6.8-5.5 6.8z'], ['p', 'M12 13.5V21'], ['p', 'M12 18.5c-1.4-2-3.4-2.9-5.6-2.6.3 2.3 2.6 3.4 5.6 2.6zM12 17.2c1.3-1.8 3.2-2.6 5.2-2.3-.3 2.1-2.4 3-5.2 2.3z']],
  // המפה והמקומות
  team: [['c', 9, 8, 3.2], ['c', 16.5, 9, 2.6], ['p', 'M3 20c.6-3.8 3-6 6-6s5.4 2.2 6 6M15.5 14.3c2.6.1 4.7 1.9 5.5 5.2']],
  fuel: [['r', 4, 4, 10, 17, 1.5], ['p', 'M4 10h10M14 8l3.5 3v6.5a1.8 1.8 0 003.5 0V9l-3-3']],
  fire: [['p', 'M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-3 2-4.5 2-7 2 1 3 3 3 5 1-1 1.5-3 1-9z']],
  plane: [['p', 'M21 15.5L13.5 11V5a1.5 1.5 0 00-3 0v6L3 15.5V17l7.5-2.3V19L8 21h8l-2.5-2v-4.3L21 17z']],
  train: [['r', 6, 3, 12, 14, 3], ['p', 'M6 10h12M9 3.5V7h6V3.5M8.5 21l2-4M15.5 21l-2-4'], ['c', 9, 13.5, 1], ['c', 15, 13.5, 1]], // תחנת רכבת (r3-rail)
  skytower: [['p', 'M12 1.5v3.5M10.6 5h2.8l.9 4.5h-4.6zM9.6 9.5h4.8l1.1 6H8.5zM8.2 15.5h7.6l1.4 6H6.8zM4 21.5h16']], // מגדל הרקיע (r3-skytower)
  shul: [['c', 5.3, 3.4, 0.9], ['c', 18.7, 3.4, 0.9], ['p', 'M2.5 21h19M4 21V6.4h2.6v2h2.7v-2h5.4v2h2.7v-2H20V21M8.6 21v-5.2a3.4 3.4 0 016.8 0V21M12 21v-4.5']], // בית הכנסת הגדול (r4-synagogue): חזית משוננת, שער בקשת וכדורים בפינות
  lighthouse: [['p', 'M10 8.5h4l1.5 12.5h-7zM9 8.5h6M10 8.5V5.5h4v3M12 2.5v1.5M10.4 13h3.2M4 5l4.5 1.5M20 5l-4.5 1.5']],
  palm: [['p', 'M12.5 21c0-5 .3-8.5 .8-12M13.3 9C11 6 7 6 5 8.5M13.3 9c2.3-3 6.3-3 8.2-.5M13.3 9c-1-3.2-3.8-5-6-5M13.3 9c1-3.2 3.8-5 6-5']],
  civic: [['p', 'M3 9l9-5 9 5M5 9.5v8.5M9.7 9.5v8.5M14.3 9.5v8.5M19 9.5v8.5M3 20.5h18']],
  book: [['p', 'M4 5a2 2 0 012-2h13v15H6a2 2 0 00-2 2zM4 20V5M8 7h7']],
  camera: [['p', 'M4 7h3.5l1.6-2.4h5.8L16.5 7H20a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 7z'], ['c', 12, 12.8, 3.7]],
  image: [['p', 'M4 4.5h16A1.5 1.5 0 0 1 21.5 6v12a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18V6A1.5 1.5 0 0 1 4 4.5zM3 17l5.5-6 4 4.5 2.5-2.5 6 5'], ['c', 16, 9, 1.6]],
  expand: [['p', 'M9 3.5H3.5V9M15 3.5h5.5V9M9 20.5H3.5V15M15 20.5h5.5V15']],
  eye: [['p', 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z'], ['c', 12, 12, 3]],
  fortress: [['p', 'M3 21l2-9V6h2.6v2h2.6V6h3.6v2h2.6V6H19v6l2 9zM10 21v-3.5a2 2 0 014 0V21']], // מבצר הצוק (r4-fortress)
  clocktower: [['p', 'M8 21V9l4-6 4 6v12M6 21h12'], ['c', 12, 11.5, 2.3], ['p', 'M12 10.2v1.3l.9.6M10.5 21v-3.5h3V21']], // מגדל השעון (r4-fortress)
  cablecar: [['p', 'M2 4.5l20 5'], ['p', 'M12 7v2.4'], ['r', 7, 10.2, 10, 8, 1.8], ['p', 'M7 13.4h10M12 10.4v3']], // הרכבל (r3-cablecar)
  ferris: [['c', 12, 10, 7.6], ['c', 12, 10, 1.4], ['p', 'M12 8.6V4M10.8 10.8l-4 2.4M13.2 10.8l4 2.4M11.3 11.4L8 21.5M12.7 11.4L16 21.5M6 21.5h12'], ['c', 12, 2.6, 1.2], ['c', 4.9, 14, 1.2], ['c', 19.1, 14, 1.2]], // גלגל ענק: פארק הטיילת (r8-park)
  expo: [['p', 'M3.5 14.2v-2.4l3.6-1 2.3-3.3h5.4l2.7 3.3 3 .9v2.5h-2M15 14.2H9M5.4 14.2H3.5M8.4 10.8h8'], ['c', 7.2, 14.4, 1.8], ['c', 16.8, 14.4, 1.8], ['p', 'M2.5 19h19M5 19v2.5h14V19']], // היכל התערוכות: רכב על במת תצוגה
  fish: [['p', 'M3 12c3-4.5 6.5-6 9.5-6 3.5 0 5.8 2.6 6.5 6-.7 3.4-3 6-6.5 6-3 0-6.5-1.5-9.5-6z'], ['p', 'M18.6 9.5L22 7v10l-3.4-2.5'], ['c', 8, 10.6, 1]],
  pin: [['p', 'M12 21.5s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12z'], ['c', 12, 9.5, 2.5]],
  target: [['c', 12, 12, 8], ['c', 12, 12, 3.2], ['p', 'M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3']],
  call: [['p', 'M6 3.5h3l1.6 4.2-2.1 1.5a11 11 0 006.3 6.3l1.5-2.1 4.2 1.6v3a2 2 0 01-2 2C10.6 20 4 13.4 4 5.5a2 2 0 012-2z']],
  music: [['p', 'M9 18V5.5l11-2.2v12.5'], ['c', 6.5, 18, 2.5], ['c', 17.5, 15.8, 2.5]],
  wrench: [['p', 'M14.7 6.3a4 4 0 015.2 5.2l-2.6-.6-1.6 1.6.6 2.6a4 4 0 01-5.2-5.2L4.5 16.5a2 2 0 002.9 2.9l6.6-6.6']],
  car: [['p', 'M3 15l1.6-5a2 2 0 011.9-1.4h11a2 2 0 011.9 1.4L21 15v4h-3v-2H6v2H3zM3 15h18'], ['c', 7, 13, 0.6], ['c', 17, 13, 0.6]],
  taxi: [['p', 'M3 15.500l1.600-4.700a2 2 0 011.900-1.400h11a2 2 0 011.900 1.400L21 15.500V19.500h-3v-2H6v2H3zM3 15.500h18M9 9.400V6.200h6v3.200'], ['c', 7, 13.200, 0.6], ['c', 17, 13.200, 0.6]], // מוניות טורבו
  boat: [['p', 'M3 15h18l-2.5 5h-13zM6 15V9h8l3 6M10 9V4']],
  key: [['c', 8, 15, 4], ['p', 'M11 12l9-9M17 6l3 3M14.5 8.5l2 2']],
  clock: [['c', 12, 12, 9], ['p', 'M12 7v5l3.2 2']],
  volume: [['p', 'M4 9h4l5-4v14l-5-4H4z'], ['p', 'M16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11']],
  display: [['r', 3, 4, 18, 12, 2], ['p', 'M8 20h8M12 16v4']],
  keyboard: [['r', 2, 6, 20, 12, 2], ['p', 'M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10']],
  sliders: [['p', 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1'], ['c', 15, 6, 2], ['c', 9, 12, 2], ['c', 17, 18, 2]],
  play: [['p', 'M8 5l11 7-11 7z']],
  power: [['p', 'M12 3v8M7 6a7.5 7.5 0 1010 0']],
  back: [['p', 'M9 5l7 7-7 7']],
  close: [['p', 'M6 6l12 12M18 6L6 18']],
  check: [['p', 'M5 12.5l4.5 4.5L19 7.5']],
  coin: [['c', 12, 12, 8.5], ['p', 'M14.8 9.2c-.6-1-1.6-1.5-2.8-1.5-1.6 0-2.8.8-2.8 2.1 0 2.9 5.8 1.6 5.8 4.4 0 1.3-1.3 2.2-3 2.2-1.3 0-2.4-.6-3-1.6M12 6v1.7M12 16.4V18']],
  bed: [['p', 'M3 18V7M3 13h18v5M21 13a3 3 0 00-3-3h-7v3'], ['c', 7, 11, 1.8]],
  book2: [['p', 'M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.5 12 6zM12 6v14.5']],
};

const P2D = new Map();
const path = (d) => {
  let p = P2D.get(d);
  if (!p) { p = new Path2D(d); P2D.set(d, p); }
  return p;
};

/** מצייר אייקון: (x, y) — הפינה, size — הגודל ב-px, color — צבע הקו, lw — עובי ברשת 24 */
export function drawIcon(g, name, x, y, size, color, lw) {
  const I = ICONS[name] || ICONS.pin;
  const k = (size || 24) / 24;
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.strokeStyle = color || '#fff';
  g.lineWidth = lw || 1.9;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const q of I) {
    if (q[0] === 'p') { g.stroke(path(q[1])); continue; }
    g.beginPath();
    if (q[0] === 'c') g.arc(q[1], q[2], q[3], 0, Math.PI * 2);
    else g.roundRect(q[1], q[2], q[3], q[4], q[5]);
    g.stroke();
  }
  g.restore();
  return true;
}

/** אייקון כאלמנט קנבס (לממשק ב-DOM) */
export function iconEl(name, size = 22, color = '#ffffff', cls = 'ico', lw, cpu = false) {
  const { c, g } = hiCanvas(size, size, cls, 2, cpu);
  drawIcon(g, name, 0, 0, size, color, lw);
  return c;
}

/** כוכב מלא (לכוכבי המשטרה במפה) */
export function starPath(g, cx, cy, r, inner = 0.46) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * inner : r;
    g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  g.closePath();
}

/** "פרצוף" של דמות — בלי פרצוף: עיגול בצבע הדמות עם מעבר, טבעת, והסמל שלה בלבן */
export function drawAvatar(g, ch, cx, cy, r, opts = {}) {
  const col = (ch && ch.color) || '#62c8f4';
  g.save();
  if (opts.glow) { g.shadowColor = col; g.shadowBlur = r * 0.8; }
  const gr = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  gr.addColorStop(0, mix(col, '#ffffff', 0.18));
  gr.addColorStop(1, mix(col, '#000000', 0.5));
  g.fillStyle = gr;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.shadowBlur = 0;
  // ברק עליון עדין
  const hl = g.createRadialGradient(cx - r * 0.35, cy - r * 0.55, 0, cx - r * 0.35, cy - r * 0.55, r * 1.1);
  hl.addColorStop(0, 'rgba(255,255,255,.28)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl;
  g.fill();
  g.lineWidth = Math.max(1, r * 0.06);
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.stroke();
  const s = r * 1.08;
  drawIcon(g, (ch && ch.icon) || 'person', cx - s / 2, cy - s / 2, s, '#ffffff', 1.8);
  g.restore();
}

export function avatarEl(ch, size = 44, opts = {}) {
  const pad = opts.glow ? Math.round(size * 0.25) : 0;
  const { c, g } = hiCanvas(size + pad * 2, size + pad * 2, 'avatar');
  if (pad) c.style.margin = -pad + 'px';
  drawAvatar(g, ch, size / 2 + pad, size / 2 + pad, size / 2 - 1, opts);
  return c;
}

/** אריח אפליקציה (כמו ‎.phoneIcon‎ במקור): ריבוע מעוגל בצבע שלה עם מעבר, ברק ואייקון לבן */
export function tileEl(app, size = 52) {
  const { c, g } = hiCanvas(size + 8, size + 10, 'tile');
  const x = 4, y = 3, s = size, r = s * 0.3;
  g.save();
  g.shadowColor = 'rgba(0,0,0,.5)';
  g.shadowBlur = s * 0.16;
  g.shadowOffsetY = s * 0.07;
  const gr = g.createLinearGradient(x, y, x + s, y + s);
  gr.addColorStop(0, mix(app.c, '#ffffff', 0.12));
  gr.addColorStop(1, mix(app.c, '#000000', 0.48));
  g.fillStyle = gr;
  g.beginPath();
  g.roundRect(x, y, s, s, r);
  g.fill();
  g.restore();
  const hl = g.createLinearGradient(0, y, 0, y + s * 0.55);
  hl.addColorStop(0, 'rgba(255,255,255,.26)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl;
  g.beginPath();
  g.roundRect(x + 1, y + 1, s - 2, s * 0.55, [r, r, 0, 0]);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.22)';
  g.lineWidth = 1;
  g.beginPath();
  g.roundRect(x + 0.5, y + 0.5, s - 1, s - 1, r);
  g.stroke();
  drawIcon(g, app.icon, x + s * 0.24, y + s * 0.24, s * 0.52, '#ffffff', 2);
  return c;
}

/** מזג האוויר — ציור מלא (לא רק קו): שמש / ירח / עננים / גשם / ערפל / סערה */
export function drawWeather(g, kind, night, x, y, s) {
  const k = s / 32;
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.lineCap = 'round';
  const sun = () => {
    const gr = g.createRadialGradient(16, 16, 2, 16, 16, 9);
    gr.addColorStop(0, '#fff3c4');
    gr.addColorStop(1, '#ffb46b');
    g.fillStyle = gr;
    g.beginPath(); g.arc(16, 16, 6.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffd27a'; g.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      g.beginPath(); g.moveTo(16 + Math.cos(a) * 9.5, 16 + Math.sin(a) * 9.5); g.lineTo(16 + Math.cos(a) * 13, 16 + Math.sin(a) * 13); g.stroke();
    }
  };
  const moon = (ox = 0, oy = 0, sc = 1) => {
    g.save(); g.translate(ox, oy); g.scale(sc, sc);
    g.fillStyle = '#cfe3ff';
    g.beginPath(); g.arc(16, 16, 9, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(21, 12, 8, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  const cloud = (ox, oy, sc, col) => {
    g.save(); g.translate(ox, oy); g.scale(sc, sc);
    g.fillStyle = col;
    g.beginPath();
    g.arc(10, 18, 5, Math.PI * 0.5, Math.PI * 1.5);
    g.arc(15, 12.5, 6.5, Math.PI * 1.05, Math.PI * 1.85);
    g.arc(22, 15.5, 5, Math.PI * 1.35, Math.PI * 0.5);
    g.closePath();
    g.fill();
    g.restore();
  };
  if (kind === 'clear') { if (night) moon(); else sun(); }
  else if (kind === 'cloudy') {
    if (night) moon(-4, -4, 0.8); else { g.save(); g.translate(-5, -5); g.scale(0.8, 0.8); sun(); g.restore(); }
    cloud(2, 4, 1, '#dbe6ee');
  } else if (kind === 'rain' || kind === 'storm') {
    cloud(0, -1, 1.05, kind === 'storm' ? '#8a96a0' : '#b9c7d2');
    g.strokeStyle = '#62c8f4'; g.lineWidth = 2;
    for (const [a, b] of [[10, 24], [16, 26], [22, 24]]) { g.beginPath(); g.moveTo(a + 1.5, b - 3); g.lineTo(a - 0.5, b + 2); g.stroke(); }
    if (kind === 'storm') { g.fillStyle = '#ffe08a'; g.beginPath(); g.moveTo(17, 18); g.lineTo(12.5, 25); g.lineTo(16, 25); g.lineTo(14, 31); g.lineTo(20.5, 22.5); g.lineTo(17, 22.5); g.lineTo(19, 18); g.closePath(); g.fill(); }
  } else if (kind === 'snow') {
    cloud(0, -1, 1.05, '#cdd8e2');
    g.fillStyle = '#ffffff';
    for (const [a, b] of [[9, 25], [15.5, 28], [22, 25], [12, 30.5], [19, 31]]) { g.beginPath(); g.arc(a, b, 1.7, 0, Math.PI * 2); g.fill(); }
  } else if (kind === 'fog') {
    g.strokeStyle = '#c9d6df'; g.lineWidth = 2.4;
    for (const [y0, x0, x1] of [[10, 6, 26], [16, 3, 23], [22, 8, 28]]) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y0); g.stroke(); }
  } else sun();
  g.restore();
}

export function weatherEl(kind, night, size = 30) {
  const { c, g } = hiCanvas(size, size, 'wx');
  drawWeather(g, kind, night, 0, 0, size);
  return c;
}

export const WEATHER_NAME = { clear: 'בהיר', cloudy: 'מעונן', rain: 'גשם', fog: 'ערפל', storm: 'סערה', snow: 'שלג' };
