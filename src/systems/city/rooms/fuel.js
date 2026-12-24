// תחנות הדלק — החנות של "דלק טורבו". פנים אחד לארבע תחנות, וההבדלים לפי place.n (docs/v2/inside_towers.md, סעיף 6).
// הקיר שאל המשאבות (z=0) הוא קיר זכוכית שאני בונה בעצמי (noWall) עם דלת הזזה משלי — דרכה נכנסים ויוצאים בהליכה.
// הדלת בתוכנית מתחילה כ-kind: 'window' כדי שהערכה לא תבנה מאחוריה מרפסת עם רקע ב-2.2 מ' (שהיה מסתיר את המשאבות),
// ובזמן הריהוט (אחרי שהמרפסת כבר לא נבנתה) חוזרת להיות פתח, כדי שאפשר יהיה לצאת דרכה.
// רחבת המשאבות שמעבר לו היא תפאורה (z>0), והעיר שברקע מצוירת בחומר החלונות של הערכה, לפי שעת המשחק.
// מחירים מהמשחק הקודם (SHOP_CATALOG): קפה נהג 22, ארוחת נהג 35, מים 18, חטיף 12, ערכת תיקון 180, מיכל דלק 120.
import { m, KIND } from './kit_mat.js';
import { FUEL_BIZ, fuelLook, furnishFuel } from './biz_fuel.js';
import { dealAction } from './biz_common.js';
import { levelOf } from './biz_props.js';

const PI2 = Math.PI, BLUE = '#0f3a5a', YEL = '#f5b700';
const WIN = m('flat', '#ffffff', { kind: KIND.window });
const DARK = m('flat', '#23282e'), CHROME = m('metal', '#dfe4e8', { gloss: 0.9 }), STEEL = m('metal', '#aeb6bc', { gloss: 0.6 }), WHITE = m('flat', '#f4f2ec'), RED = m('flat', '#c8372d'), YELLOW = m('flat', YEL), NAVY = m('flat', BLUE);
const SNACK = ['#e0662f', '#f2c230', '#4f9a4a', '#c8372d', '#2f7fb8', '#8e5bb0', '#e8e2d0', '#d94f7a'].map((c) => m('flat', c));
const OIL = ['#f5b700', '#c8372d', '#2b2f33', '#2f7fb8', '#d9dee2'].map((c) => m('flat', c, { gloss: 0.35 }));

const LOOK = [
  { floor: m('wood', '#9a6b42'), wall: m('plaster', '#efe0c2'), dado: m('slats', '#8a5a33'), ceil: m('plaster', '#f6efdf'), accent: '#8a5a33', top: '#5a3b24' },
  { floor: m('checker', '#cfd8c4'), wall: m('plaster', '#e4ead2'), dado: m('plaster', '#4f7f4a'), ceil: m('panel', '#f2f3ea'), accent: '#3f6e3c', top: '#e9e3cf' },
  { floor: m('terrazzo', '#c6d3de'), wall: m('plaster', '#eef1f4'), dado: m('plaster', '#2f6d9c'), ceil: m('panel', '#f4f6f8'), accent: '#2f6d9c', top: '#3a4650' },
  { floor: m('tile', '#c7a488'), wall: m('plaster', '#f0e3d0'), dado: m('brick', '#b4573a'), ceil: m('panel', '#efe9df'), accent: '#b4573a', top: '#40332b' },
];

// ---------- ציורים לשלטים ----------
const rtl = (g, size, color, w = 800) => { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${w} ${size}px "Rubik","Assistant",Arial,sans-serif`; g.fillStyle = color; };
const logoBoard = (place) => (g, w, h) => {
  g.fillStyle = BLUE; g.fillRect(0, 0, w, h); g.fillStyle = YEL; g.fillRect(0, h * 0.9, w, h * 0.1);
  if (!place.logo || !place.logo(g, w * 0.71, h * 0.08, w * 0.26, h * 0.76)) { g.fillStyle = YEL; g.beginPath(); g.moveTo(w * 0.85, h * 0.12); g.quadraticCurveTo(w * 0.97, h * 0.6, w * 0.85, h * 0.78); g.quadraticCurveTo(w * 0.73, h * 0.6, w * 0.85, h * 0.12); g.fill(); }
  rtl(g, h * 0.52, '#ffffff', 900); g.fillText('דלק טורבו', w * 0.37, h * 0.47);
};
const menuBoard = (n) => (g, w, h) => {
  g.fillStyle = '#20262b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a6a44'; g.lineWidth = h * 0.05; g.strokeRect(0, 0, w, h);
  rtl(g, h * 0.15, YEL, 900); g.fillText('פינת הנהג', w / 2, h * 0.14);
  const rows = [[n === 4 ? 'קפה נהג — כוס גדולה' : 'קפה נהג', 22], ['ארוחת נהג', 35], ['מים קרים', 18], ['חטיף', 12]]; if (n === 2) rows.splice(1, 0, ['שוקו חם', 18]);
  rows.forEach(([t, p], i) => { const y = h * (0.31 + i * (0.62 / rows.length)); rtl(g, h * 0.095, '#ffffff', 700); g.textAlign = 'right'; g.fillText(t, w * 0.93, y); g.textAlign = 'left'; g.fillStyle = YEL; g.fillText('₪' + p, w * 0.07, y); });
};
const truckPhoto = (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#e9c58a'); sky.addColorStop(1, '#f6e4bd'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = '#9a7a52'; g.fillRect(0, h * 0.72, w, h);
  g.fillStyle = '#3f6f8f'; g.beginPath(); g.moveTo(w * 0.14, h * 0.68); g.lineTo(w * 0.14, h * 0.48); g.lineTo(w * 0.52, h * 0.48); g.lineTo(w * 0.52, h * 0.28); g.lineTo(w * 0.69, h * 0.28); g.lineTo(w * 0.76, h * 0.48); g.lineTo(w * 0.88, h * 0.52); g.lineTo(w * 0.88, h * 0.68); g.fill();
  g.fillStyle = '#d5e6ee'; g.fillRect(w * 0.55, h * 0.32, w * 0.13, h * 0.14);
  for (const x of [0.27, 0.74]) { g.fillStyle = '#1d1f22'; g.beginPath(); g.arc(w * x, h * 0.69, h * 0.11, 0, 6.3); g.fill(); g.fillStyle = '#d9d4c6'; g.beginPath(); g.arc(w * x, h * 0.69, h * 0.045, 0, 6.3); g.fill(); }
  g.fillStyle = '#fffaf0'; g.fillRect(0, h * 0.85, w, h * 0.15); rtl(g, h * 0.1, '#4a3626', 700); g.fillText('הטנדר של זאב, שלושים שנה על הכביש', w / 2, h * 0.93, w * 0.94);
};
const trailMap = (g, w, h) => {
  g.fillStyle = '#e9ddb8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b59c66'; g.lineWidth = 2;
  for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(w * 0.68, h * 0.5, w * (0.07 + k * 0.055), h * (0.08 + k * 0.08), 0.3, 0, 6.3); g.stroke(); }
  for (const [c, p] of [['#c8372d', [[0.06, 0.82], [0.3, 0.6], [0.46, 0.68], [0.68, 0.5]]], ['#2f7fb8', [[0.1, 0.3], [0.34, 0.36], [0.5, 0.22], [0.9, 0.3]]], ['#2f8f4a', [[0.3, 0.6], [0.4, 0.86], [0.75, 0.84], [0.93, 0.66]]]]) { g.strokeStyle = c; g.lineWidth = h * 0.022; g.setLineDash([h * 0.05, h * 0.025]); g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(w * x, h * y) : g.moveTo(w * x, h * y))); g.stroke(); g.setLineDash([]); g.fillStyle = c; for (const [x, y] of [p[0], p[p.length - 1]]) { g.beginPath(); g.arc(w * x, h * y, h * 0.025, 0, 6.3); g.fill(); } }
  rtl(g, h * 0.11, '#3d2e18', 900); g.fillText('שבילי הגבעות', w / 2, h * 0.09); rtl(g, h * 0.07, '#3d2e18'); g.fillText('תצפית', w * 0.68, h * 0.5);
};
const roadMap = (g, w, h) => {
  g.fillStyle = '#dfe6d3'; g.fillRect(0, 0, w, h); g.fillStyle = '#7fb3cf'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.2, 0); g.quadraticCurveTo(w * 0.14, h * 0.5, w * 0.24, h); g.lineTo(0, h); g.fill();
  const road = (p, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(w * x, h * y) : g.moveTo(w * x, h * y))); g.stroke(); };
  road([[0.26, 0.2], [0.9, 0.24], [0.88, 0.82], [0.3, 0.8], [0.26, 0.2]], '#e2902b', h * 0.045); road([[0.26, 0.5], [0.9, 0.52]], '#f5c542', h * 0.028); road([[0.55, 0.22], [0.58, 0.8]], '#f5c542', h * 0.028); road([[0.58, 0.8], [0.62, 0.96]], '#fff', h * 0.02);
  for (const [t, x, y] of [['נמל', 0.34, 0.88], ['העיר', 0.55, 0.42], ['שדה תעופה', 0.76, 0.9], ['גבעות', 0.8, 0.13]]) { g.fillStyle = '#fff'; g.fillRect(w * x - h * 0.16, h * y - h * 0.05, h * 0.32, h * 0.1); rtl(g, h * 0.065, '#23303a', 700); g.fillText(t, w * x, h * y); }
  g.fillStyle = '#c8372d'; g.beginPath(); g.arc(w * 0.88, h * 0.64, h * 0.035, 0, 6.3); g.fill(); rtl(g, h * 0.06, '#c8372d', 900); g.fillText('אתם כאן', w * 0.77, h * 0.66);
};
const promo = (i) => (g, w, h) => {
  const bg = ['#f5b700', '#c8372d', '#2f7fb8', '#3f8f4a'][i % 4]; g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(w / 2, h * 0.52, w * 0.42, 0, 6.3); g.fill();
  const [a, b, c] = [['חטיף', '₪12', 'לדרך'], ['מים', '₪18', 'קרים קרים'], ['קפה', '₪22', 'של נהגים'], ['ארוחה', '₪35', 'חמה']][i % 4];
  rtl(g, w * 0.24, i % 4 ? '#ffffff' : BLUE, 900); g.fillText(a, w / 2, h * 0.2, w * 0.9); g.fillText(c, w / 2, h * 0.82, w * 0.9); rtl(g, w * 0.36, i % 4 ? '#ffffff' : BLUE, 900); g.direction = 'ltr'; g.fillText(b, w / 2, h * 0.52);
};
const flights = (g, w, h, t, R) => {
  g.fillStyle = '#08131c'; g.fillRect(0, 0, w, h); g.fillStyle = BLUE; g.fillRect(0, 0, w, h * 0.17);
  rtl(g, h * 0.11, YEL, 900); g.fillText('טיסות יוצאות', w / 2, h * 0.09);
  const tod = R && R.tod ? R.tod() : 12, list = ['אי הדייגים', 'הרי הצפון', 'עיר הדרום', 'מפרץ האלמוגים', 'העמק'];
  for (let i = 0; i < 5; i++) { const at = (Math.floor(tod * 2) + i + 1) / 2, hh = Math.floor(at) % 24, mm = at % 1 ? '30' : '00', y = h * (0.27 + i * 0.15);
    rtl(g, h * 0.085, '#e8f2f8', 700); g.textAlign = 'right'; g.fillText(list[(Math.floor(tod * 2) + i) % 5], w * 0.96, y); g.fillStyle = '#ffd27a'; g.textAlign = 'center'; g.fillText(`${String(hh).padStart(2, '0')}:${mm}`, w * 0.45, y); g.fillStyle = i === 0 ? (Math.floor(t) % 2 ? '#6ee787' : '#123') : '#9fb4c4'; g.textAlign = 'left'; g.fillText(i === 0 ? 'עלייה למטוס' : 'בזמן', w * 0.04, y); }
};
const priceSign = (g, w, h) => {
  g.fillStyle = BLUE; g.fillRect(0, 0, w, h); rtl(g, h * 0.16, '#ffe08a', 900); g.fillText('דלק טורבו', w / 2, h * 0.15);
  g.direction = 'ltr'; g.font = `800 ${h * 0.14}px Arial`; g.fillStyle = '#f3f7fa'; ['95   7.29', '98   8.11', 'D    7.64'].forEach((s, i) => g.fillText(s, w / 2, h * (0.42 + i * 0.22)));
};

// ---------- חפצים ----------
const jerry = (g, x, y, z, c = RED) => { g.box(x, y, z, 0.3, 0.38, 0.16, c, { bev: 0.035, bottom: true }); g.box(x - 0.03, y + 0.38, z, 0.16, 0.05, 0.05, c, { bev: 0.015 }); g.cyl(x + 0.1, y + 0.38, z, 0.035, 0.035, 0.05, DARK, 8); g.box(x, y + 0.14, z - 0.083, 0.18, 0.1, 0.004, YELLOW); };
const oilCan = (g, x, y, z, i) => { g.box(x, y, z, 0.13, 0.22, 0.1, OIL[i % 5], { bev: 0.025 }); g.cyl(x + 0.03, y + 0.22, z, 0.022, 0.022, 0.04, DARK, 8); g.box(x, y + 0.07, z - 0.052, 0.09, 0.08, 0.003, WHITE); };
const cupGeo = (g, big) => { const h = big ? 0.17 : 0.12; g.cyl(0, 0, 0, 0.035, 0.05, h, WHITE, 12); g.cyl(0, h * 0.3, 0, 0.0435, 0.048, h * 0.35, m('flat', '#b4573a'), 12); g.cyl(0, h - 0.008, 0, 0.042, 0.042, 0.004, m('flat', '#4a2a17'), 12); };
/** מדף חטיפים כפול (גונדולה) — ארוך לאורך x המקומי, נמוך כדי לראות מעליו */
function gondola(K, p, n) {
  const w = 2.5;
  K.put(p, w, 0.66, 1.3, (g) => {
    g.box(0, 0, 0, w, 0.14, 0.62, DARK); g.box(0, 0.14, 0, w, 1.12, 0.06, WHITE);
    for (let lv = 0; lv < 3; lv++) {
      const y = 0.16 + lv * 0.37;
      for (const s of [-1, 1]) {
        g.box(0, y, s * 0.17, w, 0.03, 0.3, STEEL, { bottom: true }); g.box(0, y - 0.02, s * 0.325, w, 0.05, 0.015, YELLOW);
        for (let i = 0; i < 11; i++) {
          const x = -w / 2 + 0.14 + i * 0.222, q = i + lv * 3 + (s > 0 ? 5 : 0) + n;
          if (lv === 1) { for (let k = 0; k < 2; k++) g.cyl(x - 0.04 + k * 0.085, y + 0.03, s * 0.19, 0.04, 0.04, 0.2, SNACK[(q + k) % 8], 8); } else g.box(x, y + 0.03, s * 0.19, 0.19, lv ? 0.2 : 0.25, 0.16, SNACK[q % 8], { bev: 0.04 });
        }
      }
    }
    for (const s of [-1, 1]) g.box(s * (w / 2 + 0.02), 0, 0, 0.05, 1.3, 0.66, NAVY, { bev: 0.01 });
  });
}

function build(place) {
  const n = place.n || 1, level = n === 1 && place.ctx ? levelOf(place.ctx, 'fuel') : 0, L = fuelLook(LOOK[n - 1], level); // התחנה המערבית היא העסק שקונים (economy/assets.js)
  const has3 = n === 3;
  let fridgeOpen = 0, fridgeT = 0, pouring = null, doorK = 0;

  // מה קורה עם הארגז (תחנה 3): לפני משימה 8 — ערכת המנוע; אחריה — החלק "למישהו מיוחד"; אחרי משימה 27 — ריק
  const story = (R) => {
    const ms = R.api('missions'); let a = null, d8 = false, d27 = false;
    try { if (ms) { a = ms.active && ms.active(); d8 = ms.isDone('m08'); d27 = ms.isDone('m27'); } } catch { /* */ }
    const took8 = d8 || (a && a.id === 'm08' && (a.index > 0 || a.phase === 'drop')), took27 = d27 || (a && a.id === 'm27' && a.index > 0);
    return { wants8: !!(a && a.id === 'm08' && a.index === 0), took8: !!took8, took27: !!took27 };
  };

  const def = {
    id: place.id, style: 'lobby',
    storeys: [{ id: 'g', y: 0, h: 3.4, rooms: [
      { id: 'shop', name: 'החנות', r: [-7, -9, 7, 0], floor: L.floor, wall: L.wall, dado: L.dado, dadoH: 0.95, ceil: L.ceil, rail: m('flat', YEL), base: DARK, noWall: ['s'],
        lamps: [...[-4.6, -1.5, 1.6, 4.7].flatMap((x) => [-6.8, -2.8].map((z) => ({ x, z, w: 1.2, d: 0.3, power: 0.95 })))] },
      { id: 'store', name: 'המחסן', r: [1, -12.8, 7, -9], floor: m('concrete', '#8e9296'), wall: m('concrete', '#c9c6bd'), dado: null, ceil: m('concrete', '#b4b4b0'), light: 0.85, lamps: [{ x: 4, z: -10.9, w: 1.4, d: 0.16, power: 1.1 }] },
    ], doors: [{ at: [0, 0], w: 2.4, h: 2.5, kind: 'window', frameM: m('metal', '#3d4650') }, { at: [3.4, -9], w: 1.2, sign: 'מחסן', color: L.accent }] }],

    furnish: {
      shop(K) {
        const G = K.G;
        for (const D of K.S.doors) if (D.kind === 'window') D.kind = 'open';
        // ----- רחבת המשאבות שמעבר לזכוכית -----
        G.at(0, 0, 0, 0);
        G.flat(-22, 0, 22, 4.6, 0.008, m('concrete', '#7d8288'), true);
        // תקרת החופה והעיר מסביב (חומר החלונות). רחבה מהחנות, כדי שלא יראו מהחלונות את הצדדים של התפאורה
        G.flat(-22, 0.05, 22, 4.6, 3.4, m('panel', '#f4f2ec'), false, 0.96);
        G.at(0, 4.58, 0, 0); G.plane(0, 0, 0, 44, 3.4, WIN);
        G.at(-21.98, 2.3, Math.PI / 2, 0); G.plane(0, 0, 0, 4.6, 3.4, WIN);
        G.at(21.98, 2.3, -Math.PI / 2, 0); G.plane(0, 0, 0, 4.6, 3.4, WIN);
        G.at(0, 0, 0, 0);
        for (const x of [-4.4, 4.4]) G.flat(x - 1.4, 0.7, x + 1.4, 3.9, 0.018, m('concrete', '#9a9ea2'), true);
        G.box(0, 3.08, 2.3, 13.6, 0.2, 0.24, YELLOW, { bottom: true }); G.box(0, 3.1, 0.3, 13.6, 0.3, 0.14, NAVY, { bottom: true });
        for (const x of [-4.4, 4.4]) {
          K.put([x, 2.5, 0], 1.7, 0.9, 1.6, (g) => {
            g.box(0, 0, 0, 1.7, 0.16, 0.95, m('hazard', '#ffffff'), { bev: 0.02 });
            g.box(0, 0.16, 0, 0.8, 1.35, 0.46, WHITE, { bev: 0.05 }); g.box(0, 1.51, 0, 0.9, 0.26, 0.52, NAVY, { bev: 0.05 }); g.box(0, 1.48, 0, 0.92, 0.04, 0.54, YELLOW);
            g.box(0, 1.06, -0.236, 0.5, 0.3, 0.01, m('flat', '#9fe8c0', { glow: 0.9 })); g.box(0, 0.5, -0.236, 0.56, 0.4, 0.01, YELLOW);
            for (const s of [-1, 1]) { g.box(s * 0.43, 0.82, -0.05, 0.06, 0.24, 0.14, s < 0 ? m('flat', '#2f8f4a') : RED, { bev: 0.015 }); g.rod([s * 0.44, 0.9, -0.1], [s * 0.6, 0.45, -0.12], 0.022, DARK, 5); g.rod([s * 0.6, 0.45, -0.12], [s * 0.42, 0.3, 0], 0.022, DARK, 5); }
          });
          K.put([x + (x < 0 ? 1.9 : -1.9), 2.3, 0], 0.36, 0.36, 3.2, (g) => { g.cyl(0, 0, 0, 0.16, 0.16, 3.1, WHITE, 10); g.cyl(0, 0, 0, 0.19, 0.19, 0.5, YELLOW, 10); });
        }
        K.put([0.1, 3.9, 0], 0.5, 0.3, 2.4, (g) => { g.box(0, 0, 0, 0.14, 1.3, 0.14, STEEL); g.box(0, 1.3, 0, 1.15, 1.2, 0.12, NAVY, { bev: 0.02, bottom: true }); });
        K.sign({ x: 0.1, z: 3.83, y: 1.34, w: 1.05, h: 1.12, yaw: 0, draw: priceSign, key: 'fuel-price', glow: 1 });
        // כשיש צילום של הרחוב (shared/see_through.js) הוא עומד מאחורי המשאבות, במקום העיר המצוירת, ולא בדלת עצמה
        (K.S.wins || (K.S.wins = [])).push({ solo: true, x: 0, z: 4.5, y: 0, w: 43.9, h: 3.4, out: [0, 1] });
        // ----- קיר הזכוכית והדלת -----
        const fr = m('metal', '#3d4650');
        for (const s of [-1, 1]) {
          for (const x of [1.0, 2.5, 4.0, 5.5, 6.9]) G.box(s * x, 0, 0, 0.08, 3.05, 0.12, fr, { noTop: true });
          G.box(s * 3.96, 0, 0, 5.95, 0.34, 0.14, m('flat', BLUE)); G.box(s * 3.96, 0.34, 0, 5.95, 0.06, 0.16, YELLOW);
          G.box(s * 3.96, 2.55, 0, 5.95, 0.07, 0.1, fr, { bottom: true });
          for (const x of [1.75, 3.25, 4.75, 6.2]) K.glass(s * x, 0.4, 0, 1.42, 2.15, 0);
          K.solid(s * 3.96, 0, 6, 0.14, 0, 3, { noShadow: true });
        }
        G.box(0, 2.55, 0, 2.08, 0.5, 0.14, m('flat', BLUE), { bottom: true });
        for (const s of [-1, 1]) G.box(s * 7, 0, 0, 0.16, 3.4, 0.16, fr, { noTop: true });
        G.box(0, 3.05, 0, 14, 0.35, 0.12, m('flat', BLUE), { bottom: true });
        K.sign({ text: 'יציאה', x: 0, z: -0.14, y: 2.64, w: 0.9, h: 0.3, yaw: 0, bg: '#1f7a46' });
        for (const s of [-1, 1]) K.prop('door' + (s < 0 ? 'L' : 'R'), [s * 0.59, 0, 0], (g) => { for (const x of [-0.55, 0.55]) g.box(x, 0.02, 0, 0.06, 2.42, 0.05, CHROME); for (const y of [0.02, 2.38]) g.box(0, y, 0, 1.1, 0.07, 0.05, CHROME, { bottom: true }); g.box(0, 1.05, 0, 1.06, 0.05, 0.04, YELLOW, { bottom: true }); g.box(-s * 0.42, 0.85, -0.05, 0.04, 0.45, 0.04, DARK, { bottom: true }); });
        G.flat(-1, -1.15, 1, -0.2, 0.014, m('rug', '#8fa3b8'), true);

        // ----- הדלפק והקופה (שמאל) -----
        const c = K.counter([-5.2, -3.3, Math.PI / 2], { w: 3.2, n: 2, pcs: 0, color: L.accent, top: L.top, body: BLUE, glow: '#ffd36a' });
        void c;
        K.put([-5.15, -2.6, Math.PI / 2], 0, 0, 0, (g) => { g.box(0, 1.08, 0, 0.42, 0.14, 0.34, DARK, { bev: 0.02 }); g.box(-0.02, 1.22, 0.1, 0.34, 0.24, 0.04, DARK, { back: m('screen', '#ffffff', { glow: 0.8 }) }); g.box(0.02, 1.225, -0.08, 0.3, 0.02, 0.14, m('keys', '#c9ced3')); });
        K.put([-5.1, -4.1, Math.PI / 2], 0, 0, 0, (g) => { for (let i = 0; i < 3; i++) { g.cyl(-0.3 + i * 0.3, 1.08, -0.02, 0.1, 0.09, 0.2, m('flat', '#d9ecf2', { gloss: 0.8 }), 12); g.cyl(-0.3 + i * 0.3, 1.1, -0.02, 0.085, 0.085, 0.13, SNACK[[1, 3, 2][i]], 10); g.cyl(-0.3 + i * 0.3, 1.28, -0.02, 0.105, 0.105, 0.03, RED, 12); } });
        // קיר מאחורי המוכר: שמנים, מגבים ומצברים
        K.put(K.wall('w', 8.0, 0.2), 3.0, 0.38, 2.3, (g) => {
          for (let lv = 0; lv < 3; lv++) { const y = 0.75 + lv * 0.45; g.box(0, y, 0, 3.0, 0.035, 0.36, m('veneer', '#7a5233'), { bottom: true }); for (let i = 0; i < 14; i++) if (lv < 2) oilCan(g, -1.36 + i * 0.21, y + 0.035, 0, i + lv * 2); else if (i % 3 === 0) { g.box(-1.3 + i * 0.21, y + 0.035, 0, 0.42, 0.24, 0.26, DARK, { bev: 0.02 }); g.box(-1.3 + i * 0.21, y + 0.1, -0.132, 0.3, 0.1, 0.004, YELLOW); for (const s of [-1, 1]) g.cyl(-1.3 + i * 0.21 + s * 0.12, y + 0.27, 0, 0.025, 0.025, 0.04, s < 0 ? RED : STEEL, 8); } }
          g.box(0, 0, 0.02, 3.0, 0.72, 0.34, m('veneer', L.accent), { front: m('drawers', L.accent) });
        });
        K.sign({ x: -6.9, z: -3.6, y: 2.28, w: 3.3, h: 0.86, yaw: Math.PI / 2, draw: logoBoard(place), key: 'fuel-logo', px: 640, glow: 1 });

        // ----- פינת הקפה (הקיר האחורי) -----
        K.kitchen(K.wall('n', 2.55, 0.32), { w: 3.0, upper: false, color: L.accent, top: '#2e3338', splash: '#e8dcc4' });
        K.put([-5.5, -8.55, Math.PI], 0, 0, 0, (g) => {
          g.box(0, 0.92, 0.1, 0.66, 0.68, 0.34, m('metal', '#c23a2e', { gloss: 0.7 }), { bev: 0.05 }); g.box(0, 1.44, -0.12, 0.6, 0.14, 0.14, DARK, { bev: 0.03, bottom: true });
          g.box(0, 1.28, -0.074, 0.3, 0.12, 0.01, m('flat', '#ffd36a', { glow: 1 })); for (const x of [-0.22, 0.22]) g.cyl(x, 1.3, -0.075, 0.035, 0.035, 0.03, CHROME, 10);
          g.cyl(0, 1.36, -0.14, 0.022, 0.03, 0.08, CHROME, 8); g.box(0, 0.92, -0.14, 0.4, 0.025, 0.2, STEEL);
          g.cyl(-0.2, 1.6, 0.1, 0.09, 0.11, 0.2, m('flat', '#6b4127', { gloss: 0.6 }), 12); g.cyl(0.2, 1.6, 0.1, 0.09, 0.09, 0.16, WHITE, 12);
        });
        K.put([-4.75, -8.6, Math.PI], 0, 0, 0, (g) => { for (let i = 0; i < 3; i++) for (let k = 0; k < 5 - i; k++) g.cyl(i * 0.13 - 0.13, 0.92 + k * 0.035, 0, 0.038, 0.052, 0.1, WHITE, 10); g.box(0.36, 0.92, 0, 0.22, 0.14, 0.18, m('veneer', '#8a5a33')); for (let i = 0; i < 5; i++) g.box(0.29 + i * 0.035, 1.0, 0, 0.02, 0.14, 0.07, SNACK[[6, 1, 0, 6, 1][i]]); });
        // מיקרוגל
        K.put([-4.05, -8.5, Math.PI], 0, 0, 0, (g) => { g.box(0, 0.92, 0, 0.58, 0.34, 0.4, m('metal', '#d6dade', { gloss: 0.6 }), { bev: 0.02 }); g.box(-0.08, 0.97, -0.204, 0.34, 0.24, 0.008, m('flat', '#1b2126', { gloss: 0.9 })); g.box(0.2, 0.97, -0.204, 0.12, 0.24, 0.008, DARK); g.box(0.2, 1.17, -0.21, 0.08, 0.04, 0.006, m('flat', '#8ff0c0', { glow: 1 })); });
        K.prop('plate', [-4.05, -8.66, Math.PI], (g) => { g.cyl(0, 0, 0, 0.15, 0.17, 0.02, WHITE, 16); g.ball(-0.03, 0.04, 0, 0.09, 0.035, 0.07, m('flat', '#d9a441'), 10, 5); g.ball(0.07, 0.035, 0.03, 0.05, 0.03, 0.05, m('flat', '#b4472f'), 8, 4); g.ball(0.05, 0.035, -0.06, 0.04, 0.025, 0.04, m('flat', '#5a9a3f'), 8, 4); });
        K.sign({ x: -4.75, z: -8.9, y: 1.72, w: 2.1, h: 1.15, yaw: Math.PI, draw: menuBoard(n), key: 'fuel-menu' + n, px: 512 });
        K.prop('cup', [-5.5, -8.3, Math.PI], (g) => cupGeo(g, n === 4));
        K.prop('stream', [-5.5, -8.41, 0], (g) => g.cyl(0, -0.3, 0, 0.008, 0.008, 0.3, m('flat', '#5a3218'), 6));

        // ----- מקרר המשקאות -----
        K.put([-1.55, -8.56, Math.PI], 2.0, 0.66, 2.3, (g) => {
          const body = m('metal', '#2b5f84', { gloss: 0.5 });
          g.box(0, 0, 0.3, 2.0, 2.2, 0.06, body); for (const s of [-1, 0, 1]) g.box(s * 0.98, 0, 0, 0.05, 2.2, 0.62, body); g.box(0, 0, 0, 2.0, 0.26, 0.62, body); g.box(0, 2.0, 0, 2.0, 0.28, 0.66, NAVY, { bottom: true });
          g.plane(0, 0.27, 0.262, 1.92, 1.72, m('flat', '#e8f6ff', { glow: 0.75 }));
          const cs = [m('flat', '#7fd0ef', { gloss: 0.8 }), m('flat', '#f09a2f', { gloss: 0.6 }), m('flat', '#6fbf4a', { gloss: 0.6 }), m('flat', '#d8423a', { gloss: 0.6 }), m('flat', '#f4f1e6', { gloss: 0.5 })];
          for (let lv = 0; lv < 4; lv++) { const y = 0.3 + lv * 0.42; g.box(0, y, 0.04, 1.94, 0.022, 0.48, STEEL, { bottom: true }); for (let i = 0; i < 14; i++) { const x = -0.86 + i * 0.132 + (i > 6 ? 0.02 : 0), mt = cs[(lv + Math.floor(i / 3)) % 5]; g.cyl(x, y + 0.022, -0.04, 0.045, 0.045, 0.2, mt, 8); g.cyl(x, y + 0.22, -0.04, 0.045, 0.016, 0.06, mt, 8); g.cyl(x, y + 0.28, -0.04, 0.018, 0.018, 0.025, WHITE, 6); } }
        });
        K.sign({ text: 'משקאות קרים', x: -1.55, z: -8.21, y: 2.02, w: 1.5, h: 0.24, yaw: Math.PI, bg: BLUE, fg: '#bfe8ff', glow: 1 });
        for (const s of [-1, 1]) K.prop('fridge' + (s < 0 ? 'A' : 'B'), [-1.55 + s * 0.97, -8.2, Math.PI], (g) => {
          const dir = s > 0 ? 1 : -1;
          for (const x of [0.02, 0.93]) g.box(dir * x, 0.26, 0, 0.05, 1.74, 0.04, CHROME); for (const y of [0.26, 1.95]) g.box(dir * 0.475, y, 0, 0.95, 0.05, 0.04, CHROME, { bottom: true }); g.box(dir * 0.84, 0.95, -0.045, 0.035, 0.5, 0.035, DARK, { bottom: true });
        });
        K.prop('bottle', [-1.2, -8.55, 0], (g) => { g.cyl(0, 0, 0, 0.045, 0.045, 0.2, m('flat', '#7fd0ef', { gloss: 0.8 }), 8); g.cyl(0, 0.2, 0, 0.045, 0.016, 0.06, m('flat', '#7fd0ef'), 8); g.cyl(0, 0.26, 0, 0.018, 0.018, 0.025, WHITE, 6); });

        // ----- מדפי החטיפים -----
        gondola(K, [-1.75, -4.9, Math.PI / 2], n); gondola(K, [1.5, -4.9, Math.PI / 2], n + 3);
        for (const [x, k] of [[-1.75, 0], [1.5, 1]]) K.sign({ x, z: -3.585, y: 0.3, w: 0.54, h: 0.82, yaw: Math.PI, draw: promo(k + n), key: 'promo' + ((k + n) % 4) });
        K.sign({ text: 'חטיפים', x: -1.75, z: -3.6, y: 1.34, w: 0.62, h: 0.2, yaw: Math.PI, bg: YEL, fg: BLUE }); K.sign({ text: n === 4 ? 'לדרך ארוכה' : 'ממתקים', x: 1.5, z: -3.6, y: 1.34, w: 0.7, h: 0.2, yaw: Math.PI, bg: YEL, fg: BLUE });
        K.prop('snack', [-1.4, -4.4, Math.PI / 2], (g) => { g.box(0, 0, 0, 0.19, 0.25, 0.1, SNACK[0], { bev: 0.04, bottom: true }); g.box(0, 0.08, -0.052, 0.13, 0.07, 0.004, WHITE); });

        // ----- מדף השמנים וציוד הרכב (ימין) -----
        K.put(K.wall('e', 2.4, 0.26), 3.0, 0.5, 2.0, (g) => {
          const c2 = m('metal', '#c8372d'); for (const x of [-1.48, 0, 1.48]) g.box(x, 0, 0, 0.05, 2.0, 0.48, c2);
          for (let lv = 0; lv < 4; lv++) { const y = 0.1 + lv * 0.5; g.box(0, y, 0, 3.0, 0.03, 0.48, STEEL, { bottom: true }); for (let i = 0; i < 12; i++) { const x = -1.32 + i * 0.24; if (lv === 0) jerry(g, x, y + 0.03, -0.05, i % 4 === 3 ? m('flat', '#2f7f4a') : RED); else if (lv === 1) oilCan(g, x, y + 0.03, -0.08, i); else if (lv === 2 && i % 2 === 0) { g.box(x + 0.1, y + 0.03, -0.04, 0.4, 0.26, 0.3, i % 4 ? m('flat', '#2b2f33') : YELLOW, { bev: 0.04 }); g.box(x + 0.1, y + 0.11, -0.195, 0.26, 0.1, 0.004, WHITE); } else if (lv === 3 && i % 3 === 0) { g.cyl(x + 0.2, y + 0.03, 0, 0.24, 0.24, 0.14, DARK, 16); g.cyl(x + 0.2, y + 0.17, 0, 0.11, 0.11, 0.015, STEEL, 12); } } }
        });
        K.sign({ text: 'שמנים וציוד לרכב', x: 6.9, z: -6.6, y: 2.2, w: 2.4, h: 0.4, yaw: -Math.PI / 2, bg: '#c8372d' });
        // תצוגת צמיגים ומיכלים ליד הכניסה (משמאל)
        K.put([-6.2, -0.8, 0], 0.9, 0.9, 1.1, (g) => { for (let i = 0; i < 4; i++) { g.cyl(0, i * 0.26, 0, 0.4, 0.4, 0.24, DARK, 18); g.cyl(0, i * 0.26 + 0.241, 0, 0.19, 0.19, 0.006, i === 3 ? CHROME : m('flat', '#101215'), 14); } });
        K.put([-4.75, -0.55, 0], 1.5, 0.5, 0.95, (g) => { g.box(0, 0, 0, 1.5, 0.45, 0.46, m('veneer', '#8a5a33'), { bev: 0.02 }); for (let i = 0; i < 4; i++) jerry(g, -0.54 + i * 0.36, 0.45, 0); });
        K.sign({ text: 'מיכל דלק ‎₪120', x: -4.75, z: -0.79, y: 0.08, w: 1.2, h: 0.28, yaw: 0, bg: YEL, fg: BLUE });
        K.prop('jerry', [-4.75, -0.55, 0], (g) => jerry(g, 0, 0, 0));
        // ----- דלפק החלון והשרפרפים, שולחנות עמידה -----
        K.put([4.1, -0.42, 0], 4.4, 0.42, 0.86, (g) => { g.box(0, 0.8, 0, 4.4, 0.05, 0.42, m('veneer', L.accent, { gloss: 0.4 }), { bev: 0.012, bottom: true }); for (const x of [-2.05, 0, 2.05]) g.box(x, 0, 0.1, 0.06, 0.8, 0.06, STEEL); for (const x of [-1.5, 0.35, 1.7]) { g.cyl(x, 0.85, -0.02, 0.035, 0.045, 0.1, WHITE, 8); g.box(x + 0.22, 0.85, 0, 0.14, 0.09, 0.09, m('flat', '#8a9096'), { bev: 0.015 }); } });
        def.stools = [2.6, 4.0, 5.4].map((x) => K.chair([x, -1.08, Math.PI], { kind: 'stool', color: n === 2 ? '#3f6e3c' : '#c8372d' }).seat);
        for (const [x, z] of [[4.3, -3.3], [4.3, -6.4]]) K.put([x, z, 0], 0.7, 0.7, 1.1, (g) => { g.cyl(0, 0, 0, 0.26, 0.24, 0.035, DARK, 16); g.cyl(0, 0.03, 0, 0.035, 0.035, 1.03, CHROME, 8); g.cyl(0, 1.06, 0, 0.36, 0.36, 0.035, m('marble', '#e9e5db'), 20, { bottom: true }); g.cyl(0.1, 1.095, 0.05, 0.035, 0.048, 0.11, WHITE, 10); g.box(-0.1, 1.095, -0.05, 0.14, 0.03, 0.18, SNACK[z < -5 ? 3 : 1], { bev: 0.008 }); g.cyl(-0.02, 1.095, 0.14, 0.04, 0.04, 0.14, m('flat', '#7fd0ef', { gloss: 0.8 }), 8); });
        K.bin([6.55, -1.0, 0], { color: '#3f6e3c' }); K.clock(K.wall('n', 7.6), { y: 2.55 });

        // פס הצבע של דלק טורבו לאורך שלושת הקירות, ומדף עליון עם קנקנים וקופסאות
        G.at(0, 0, 0, 0);
        G.box(0, 2.98, -8.9, 13.8, 0.16, 0.03, NAVY, { bottom: true }); G.box(0, 2.9, -8.9, 13.8, 0.06, 0.03, YELLOW, { bottom: true });
        for (const s of [-1, 1]) { G.box(s * 6.9, 2.98, -4.5, 0.03, 0.16, 8.8, NAVY, { bottom: true }); G.box(s * 6.9, 2.9, -4.5, 0.03, 0.06, 8.8, YELLOW, { bottom: true }); }
        G.box(-1.55, 2.44, -8.74, 2.6, 0.04, 0.32, m('veneer', '#7a5233'), { bottom: true });
        for (let i = 0; i < 8; i++) { const x = -2.7 + i * 0.33; if (i % 3 === 2) G.cyl(x, 2.48, -8.74, 0.12, 0.09, 0.26, m('metal', ['#c8a15a', '#aeb6bc', '#b4573a'][(i + n) % 3], { gloss: 0.7 }), 12); else G.box(x, 2.48, -8.74, 0.24, 0.2 + (i % 2) * 0.1, 0.2, SNACK[(i + n * 2) % 8], { bev: 0.02 }); }
        K.sign({ x: 0.3, z: -8.9, y: 0.95, w: 0.85, h: 1.25, yaw: Math.PI, draw: promo(n + 1), key: 'promo' + ((n + 1) % 4) });
        furnishFuel(K, level);
        // ----- מה שמיוחד בתחנה -----
        const frame = (x, w, h, y) => { G.at(0, 0, 0, 0); G.box(x, y - 0.06, -8.9, w + 0.12, h + 0.12, 0.05, m('veneer', '#5b3d26'), { bottom: true, ao: 1 }); };
        if (n === 1) {
          frame(5.6, 2.0, 1.25, 1.4); K.sign({ x: 5.6, z: -8.86, y: 1.4, w: 2.0, h: 1.25, yaw: Math.PI, draw: truckPhoto, key: 'zeev-truck', px: 512 });
          K.put([1.7, -8.72, Math.PI], 0.9, 0.42, 1.4, (g) => { g.box(0, 0, 0, 0.8, 1.3, 0.36, m('veneer', '#6b4329'), { bev: 0.02 }); g.box(0, 0.85, -0.19, 0.6, 0.34, 0.01, m('flat', '#c9a45a')); for (let i = 0; i < 9; i++) g.cyl(-0.2 + (i % 3) * 0.2, 0.9 + Math.floor(i / 3) * 0.1, -0.2, 0.016, 0.016, 0.02, CHROME, 6); g.cyl(0, 1.3, 0, 0.16, 0.13, 0.26, m('flat', '#b98a58'), 12); g.ball(0, 1.66, 0, 0.19, 0.16, 0.19, m('leaf', '#4f7f3a'), 10, 6); });
        } else if (n === 2) {
          frame(5.55, 2.1, 1.45, 1.2); K.sign({ x: 5.55, z: -8.86, y: 1.2, w: 2.1, h: 1.45, yaw: Math.PI, draw: trailMap, key: 'trail-map', px: 512 });
          K.put(K.wall('e', 6.3, 0.3), 2.2, 0.55, 1.95, (g) => {
            const wd = m('veneer', '#8a6a44'); for (const x of [-1.08, 1.08]) g.box(x, 0, 0.1, 0.06, 1.95, 0.3, wd); for (const y of [0.5, 1.15, 1.75]) g.box(0, y, 0.05, 2.2, 0.035, 0.44, wd, { bottom: true });
            const pk = ['#c8372d', '#2f6d9c', '#4f7f3a', '#e08a2f'].map((c) => m('fabric', c));
            for (let i = 0; i < 4; i++) { const x = -0.78 + i * 0.52; g.box(x, 0.535, 0, 0.36, 0.5, 0.24, pk[i], { bev: 0.08 }); g.box(x, 0.58, -0.135, 0.24, 0.2, 0.05, pk[(i + 1) % 4], { bev: 0.03 }); }
            for (let i = 0; i < 5; i++) { const x = -0.82 + i * 0.41; g.cyl(x, 1.185, 0, 0.17, 0.17, 0.025, m('fabric', '#c9b27f'), 14); g.cyl(x, 1.21, 0, 0.1, 0.075, 0.09, m('fabric', '#b39a66'), 12); g.cyl(x, 1.785, 0, 0.055, 0.055, 0.22, m('metal', ['#3f8f6a', '#c8372d'][i % 2], { gloss: 0.7 }), 10); }
            for (let i = 0; i < 7; i++) g.rod([-0.9 + i * 0.09, 0, -0.16], [-0.9 + i * 0.09, 0.95, 0.12], 0.015, m('veneer', '#c79a63'), 5);
            for (let i = 0; i < 4; i++) g.cyl(0.2 + i * 0.24, 0.02, 0, 0.1, 0.1, 0.34, pk[3 - i], 10);
          });
          K.sign({ text: 'למטיילים', x: 6.9, z: -2.9, y: 2.15, w: 1.6, h: 0.38, yaw: -Math.PI / 2, bg: '#3f6e3c' });
        } else if (n === 3) {
          K.tv([5.6, -8.88, Math.PI], { w: 2.15, h: 1.25, y: 1.45, draw: flights, fps: 1, id: 'flights' });
          K.put([1.75, -8.7, Math.PI], 0.9, 0.4, 1.5, (g) => { g.box(0, 0, 0, 0.7, 0.04, 0.3, DARK); g.cyl(0, 0, 0, 0.025, 0.025, 1.05, CHROME, 8); g.ball(0, 1.28, 0, 0.09, 0.09, 0.36, WHITE, 10, 6); g.box(0, 1.26, 0, 0.84, 0.025, 0.14, WHITE, { bev: 0.008, bottom: true }); g.box(0, 1.28, 0.3, 0.3, 0.02, 0.08, NAVY, { bottom: true }); g.box(0, 1.3, 0.31, 0.02, 0.17, 0.1, NAVY); });
          K.put([6.45, -1.9, -Math.PI / 2], 0.8, 0.5, 0.9, (g) => { for (let i = 0; i < 2; i++) { const x = -0.2 + i * 0.4, c3 = m('leather', i ? '#2f4f7a' : '#7a3b2a'); g.box(x, 0.05, 0, 0.34, 0.6, 0.24, c3, { bev: 0.06, bottom: true }); g.rod([x - 0.08, 0.65, 0], [x - 0.08, 0.86, 0], 0.012, CHROME, 4); g.rod([x + 0.08, 0.65, 0], [x + 0.08, 0.86, 0], 0.012, CHROME, 4); g.box(x, 0.85, 0, 0.2, 0.03, 0.04, DARK); for (const s of [-1, 1]) g.cyl(x + s * 0.12, 0, 0, 0.03, 0.03, 0.05, DARK, 8); } });
        } else {
          frame(5.55, 2.2, 1.5, 1.18); K.sign({ x: 5.55, z: -8.86, y: 1.18, w: 2.2, h: 1.5, yaw: Math.PI, draw: roadMap, key: 'road-map', px: 512 });
          K.put([1.75, -8.78, Math.PI], 0.95, 0.3, 1.8, (g) => { g.box(0, 0.85, 0.08, 0.9, 1.0, 0.05, m('veneer', '#6b4329')); for (let j = 0; j < 3; j++) { g.box(0, 0.98 + j * 0.3, 0, 0.9, 0.025, 0.14, m('veneer', '#8a5a33'), { bottom: true }); for (let i = 0; i < 6; i++) g.cyl(-0.36 + i * 0.145, 1.005 + j * 0.3, 0, 0.05, 0.055, 0.13, SNACK[(i + j * 2) % 8], 10); } });
          K.sign({ text: 'הספלים של הנהגים', x: 1.75, z: -8.88, y: 1.92, w: 1.0, h: 0.2, yaw: Math.PI, bg: '#b4573a' });
          K.put([6.4, -2.4, -Math.PI / 2], 1.5, 0.6, 0.6, (g) => { for (let i = 0; i < 3; i++) g.box(-0.48 + i * 0.48, 0, 0, 0.44, 0.36 + (i % 2) * 0.14, 0.44, m('flat', ['#b98a58', '#a5572b', '#c9a064'][i]), { bev: 0.015 }); });
          K.sign({ text: 'נהג עייף? עוצרים.', x: 6.9, z: -2.6, y: 2.05, w: 2.0, h: 0.42, yaw: -Math.PI / 2, bg: '#b4573a' });
        }
      },

      store(K) {
        const G = K.G;
        K.rackShelf(K.wall('w', 2.0, 0.32), { w: 3.0, h: 2.4, color: '#3d6187' });
        K.rackShelf([2.7, -12.4, Math.PI], { w: 2.4, h: 2.4, color: '#3d6187', fill: ['#c8372d', '#f5b700', '#b98a58', '#d8dadc'] });
        K.put([6.5, -9.9, -Math.PI / 2], 0.9, 0.7, 0.95, (g) => { g.cyl(-0.22, 0, 0, 0.26, 0.26, 0.9, m('metal', '#2f5f8a'), 14); g.cyl(0.26, 0, 0.05, 0.22, 0.22, 0.75, m('metal', '#c8372d'), 14); for (const y of [0.22, 0.66]) g.cyl(-0.22, y, 0, 0.272, 0.272, 0.04, STEEL, 14); });
        K.put([5.4, -9.35, Math.PI], 0, 0, 0, (g) => { g.box(0, 0.9, 0.2, 1.0, 1.0, 0.04, m('perf', '#c9b28f'), { bottom: true }); for (let i = 0; i < 5; i++) { g.box(-0.36 + i * 0.18, 1.2, 0.15, 0.04, 0.4 - (i % 3) * 0.07, 0.03, CHROME, { bottom: true }); g.box(-0.36 + i * 0.18, 1.56 - (i % 3) * 0.07, 0.15, 0.1, 0.07, 0.03, i % 2 ? RED : DARK); } });
        G.at(0, 0, 0, 0);
        // ארגז על עגלה — בתחנה 3 זה ארגז המנוע
        const big = has3;
        K.solid(5.7, -11.7, 1.2, 0.85, 0, 0.6);
        K.prop('crate', [5.7, -11.7, Math.PI], (g) => {
          const w = big ? 1.05 : 0.7, h = big ? 0.66 : 0.42, d = big ? 0.7 : 0.5, wd = m('wood', '#b98a58'), sl = m('veneer', '#8a5a33');
          g.box(0, 0.06, 0, w + 0.12, 0.08, d + 0.1, m('metal', '#c8372d'), { bev: 0.01, bottom: true }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.cyl(x * w * 0.45, 0, z * d * 0.4, 0.06, 0.06, 0.07, DARK, 10);
          g.box(0, 0.14, 0, w, h, d, wd, { bev: 0.012 }); for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) g.box(x, 0.14, -d / 2 - 0.012, 0.09, h, 0.02, sl); for (const y of [0.14, 0.06 + h]) g.box(0, y, -d / 2 - 0.012, w, 0.08, 0.022, sl, { bottom: true });
          g.rod([-w / 2 + 0.1, 0.22, -d / 2 - 0.02], [w / 2 - 0.1, h + 0.04, -d / 2 - 0.02], 0.03, sl, 4);
          if (big) { g.box(0, 0.36, -d / 2 - 0.03, 0.5, 0.24, 0.006, WHITE); g.box(0, 0.54, -d / 2 - 0.035, 0.42, 0.035, 0.004, RED); for (let i = 0; i < 3; i++) g.box(-0.02, 0.4 + i * 0.045, -d / 2 - 0.035, 0.36 - i * 0.06, 0.015, 0.004, DARK); }
        });
        if (has3) {
          K.sign({ text: 'שמור\nלמישהו מיוחד', x: 6.9, z: -11.6, y: 1.35, w: 1.2, h: 0.6, yaw: -Math.PI / 2, bg: '#fff6c8', fg: '#8c2f2a', fg2: '#8c2f2a' });
          K.prop('turbo', [6.2, -11.0, Math.PI], (g) => { g.box(0, 0, 0, 0.5, 0.5, 0.4, m('wood', '#c79a63'), { bev: 0.02 }); g.cyl(-0.07, 0.5, 0, 0.14, 0.14, 0.14, CHROME, 14); g.cyl(-0.07, 0.64, 0, 0.07, 0.07, 0.05, DARK, 10); g.cyl(0.13, 0.5, 0.02, 0.09, 0.09, 0.1, STEEL, 12); g.rod([-0.07, 0.57, 0], [0.13, 0.56, 0.02], 0.04, STEEL, 6); g.box(0, 0.2, -0.205, 0.3, 0.14, 0.006, YELLOW); });
        } else K.put([6.4, -11.2, -Math.PI / 2], 0.7, 0.6, 1.0, (g) => { g.box(0, 0, 0, 0.6, 0.45, 0.5, m('flat', '#b98a58'), { bev: 0.015 }); g.box(0.04, 0.45, 0, 0.5, 0.4, 0.44, m('flat', '#c9a064'), { bev: 0.015 }); });
        K.prop('box', [2.3, -10.0, 0], (g) => { g.box(0, 0, 0, 0.52, 0.4, 0.42, m('flat', '#c9a064'), { bev: 0.015, bottom: true }); g.box(0, 0.401, 0, 0.1, 0.004, 0.42, m('flat', '#8a5a33')); g.box(0, 0.12, -0.213, 0.3, 0.16, 0.004, NAVY); });
        K.sign({ text: 'להרים בזהירות', x: 4, z: -12.7, y: 2.45, w: 1.5, h: 0.3, yaw: Math.PI, bg: YEL, fg: '#191a1c' });
      },
    },

    people: [
      { id: 'clerk', role: 'seller', v: n, room: 'shop', at: [-6.05, -3.3, Math.PI / 2], name: ['אליהו מהתחנה', 'נתן מהתחנה', 'ברוך מהתחנה', 'משה מהתחנה'][n - 1],
        lines: [
          ['יוסף! כרגיל? קפה, בלי סוכר ובלי נאומים.', 'זאב היה עוצר פה כל בוקר. והטנדר שלו? כל בוקר מחדש.', 'אתה נראה כמו אחד שנסע הרבה. שב, תנוח.'],
          ['עולים לגבעות? קח מים. ההרים לא מוכרים.', 'יש שוקו חם. המטיילים אומרים שזה חצי מהדרך.', 'השביל האדום קצר. הכחול יפה. הירוק — בשביל מי שלא ממהר.'],
          ['שדה התעופה מעבר לכביש. כולם ממהרים, אני לא.', 'יש לי במחסן ארגז שמחכה למישהו. לא שואלים למי.', 'טיסה מתעכבת? אצלי הקפה תמיד בזמן.'],
          ['פה הכוסות גדולות, כי הדרך ארוכה.', 'נהג משאית לא שואל "כמה זה". שואל "כמה זה נמשך".', 'אם תראה משאית כחולה — תגיד לו ששכח פה כובע.'],
        ][n - 1] },
      { id: 'c1', role: n === 4 ? 'worker' : n === 3 ? 'visitor' : n === 2 ? 'visitor' : 'elder', v: n, room: 'shop', at: [4.3, -2.55, Math.PI], name: n === 4 ? 'נהג משאית' : 'לקוח', lines: n === 4 ? ['ארבע שעות כביש. הקפה הזה מחזיק אותי עוד ארבע.'] : n === 3 ? ['הטיסה שלי בעוד שעה. יש זמן לקפה. אולי לשניים.'] : n === 2 ? ['הלכנו את השביל הכחול. הנעליים עוד שם, בערך.'] : ['פעם מילאו לך דלק ושאלו מה שלום אבא.'] },
      { id: 'c2', role: n === 4 ? 'worker' : 'boy', v: n + 1, room: 'shop', roam: n === 4 ? [[5.6, -6.4, -Math.PI / 2], [3.0, -7.6, 0], [0, -6.8, 0]] : [[0, -6.4, 0], [-3.2, -7.4, 0], [3.0, -5.0, -Math.PI / 2], [0, -2.6, Math.PI]], wait: [3, 8] },
      ...(level ? [{ id: 'w2', role: 'seller', v: n + 5, room: 'shop', name: 'יענקי, העובד החדש', lines: ['המדפים מלאים, הקפה חם. מה עוד צריך בחיים?', 'בעל הבית שיפץ. אני רק מנגב.'], roam: [[0.36, -7.6, 0], [0, -6.8, 0], [0.2, -3.4, PI2], [2.9, -5.0, -PI2 / 2]], wait: [4, 9] }] : []),
      { id: 'c3', role: n === 4 ? 'worker' : 'visitor', v: n + 2, room: 'shop', extra: true, at: [5.35, -6.4, -Math.PI / 2] },
    ],

    actions: [
      ...(n === 1 ? [dealAction(FUEL_BIZ, { id: 'deal', room: 'shop', at: [-4.0, -1.7], r: 1.1 })] : []),
      { id: 'buy', room: 'shop', at: [-4.25, -3.3], r: 1.5, text: 'לקנות בדלפק', run: (R) => R.menu('הדלפק של דלק טורבו', [
        { label: 'ערכת תיקון — ₪180', run: () => repairKit(R) },
        { label: 'מיכל דלק — ₪120', run: () => jerrycan(R) },
        { label: 'חטיף — ₪12', run: () => snack(R) },
      ]) },
      { id: 'coffee', room: 'shop', at: [-5.4, -7.6], r: 1.3, text: n === 2 ? 'להכין שתייה חמה' : 'למזוג קפה — ₪22', when: () => !pouring, run: (R) => {
        if (n !== 2) return pour(R, 'קפה', 22);
        R.menu('מכונת הקפה', [{ label: 'קפה נהג — ₪22', run: () => pour(R, 'קפה', 22) }, { label: 'שוקו חם — ₪18', run: () => pour(R, 'שוקו', 18) }]);
      } },
      { id: 'meal', room: 'shop', at: [-4.0, -7.6], r: 1.0, text: 'לחמם ארוחת נהג — ₪35', run: (R) => {
        if (!R.pay(35, 'meal')) return;
        const p = R.props.plate; R.work(2.6, 'המיקרוגל מסתובב…', () => { p.scale.set(1, 1, 1); p.position.set(-4.05, 0.93, -8.2); R.sfx('ding'); R.carry('plate'); R.toast('פשטידה, סלט ורוטב. בתיאבון ובנחת.'); R.after(5, () => { R.carry(null); p.scale.set(0, 0, 0); }); }, { sfx: 'click' });
      } },
      { id: 'fridge', room: 'shop', at: [-1.55, -7.5], r: 1.2, text: () => (fridgeOpen ? 'לקחת מים — ₪18' : 'לפתוח את המקרר'), run: (R) => {
        if (!fridgeOpen) { fridgeOpen = 1; R.sfx('door'); R.after(9, () => { fridgeOpen = 0; }); return 'ווּש! קור של ינואר באמצע הקיץ.'; }
        if (!R.pay(18, 'water')) return;
        const b = R.props.bottle; b.scale.set(1, 1, 1); b.position.set(-1.2, 1.17, -8.55); R.slide(b, { x: -1.2, y: 1.1, z: -7.95 }, 0.6, () => { R.carry('bottle'); R.after(4, () => { R.carry(null); b.scale.set(0, 0, 0); fridgeOpen = 0; }); }); return 'מים קרים. הגרון אומר תודה.';
      } },
      { id: 'shelf', room: 'shop', at: [0, -4.9], r: 1.2, text: 'לקחת חטיף מהמדף — ₪12', run: (R) => snack(R) },
      { id: 'sit', room: 'shop', at: [4.0, -1.75], r: 1.6, text: 'לשבת מול המשאבות', when: (R) => !R.st.seated, run: (R) => { const s = def.stools.reduce((a, b) => (Math.abs(b.x - R.st.x) < Math.abs(a.x - R.st.x) ? b : a)); R.sit(s); return 'יושבים רגע. המשאבות לא יברחו.'; } },
      { id: 'feature', room: 'shop', at: [5.4, -7.8], r: 1.5, text: ['להסתכל בתמונה', 'לקרוא במפת השבילים', 'לבדוק בלוח הטיסות', 'לתכנן דרך במפה'][n - 1], run: (R) => { R.shot({ x: 4.2, y: 1.9, z: -6.4, fov: 46 }, { x: 5.6, y: 1.9, z: -8.9 }, 3.2); return ['הטנדר של זאב, כשהצבע עוד היה שלו.', 'שלושה שבילים. כולם חוזרים לתחנה.', 'הטיסה הבאה: עוד מעט. כמו תמיד.', 'עד הנמל ארבעים דקות. עם שוקי — עשרים, ושני דוחות.'][n - 1]; } },
      { id: 'box', room: 'store', at: [2.4, -10.2], r: 1.3, text: (R) => (R.mem.boxUp ? 'להוריד את הקרטון' : 'להעלות קרטון למדף'), run: (R) => {
        const b = R.props.box; R.mem.boxUp = !R.mem.boxUp;
        R.slide(b, R.mem.boxUp ? { x: 2.2, y: 1.72, z: -12.3 } : { x: 2.3, y: 0, z: -10.0 }, 1.2); return R.mem.boxUp ? 'עוד קרטון במקום. המוכר חייב לך כוס מים. כמעט.' : 'ירד בשלום.';
      } },
      { id: 'tools', room: 'store', at: [5.2, -10.1], r: 1.3, text: 'לבדוק את לוח הכלים', run: (R) => { R.shot({ x: 4.6, y: 1.9, z: -11.2, fov: 50 }, { x: 5.4, y: 1.3, z: -9.1 }, 2.4); return 'כל מפתח במקום. שבתאי היה מוחא כפיים.'; } },
      ...(has3 ? [{ id: 'engine', room: 'store', at: [5.0, -11.4], r: 1.4, text: (R) => (story(R).took8 ? 'להציץ בארגז השמור' : 'ארגז המנוע — לבקש מהמוכר'), run: (R) => {
        const s = story(R);
        if (s.took8) return s.took27 ? 'המדף ריק. "המיוחד" כבר בדרך למסלול.' : 'מגדש טורבו, נוצץ. על הפתק: "למישהו מיוחד".';
        if (!s.wants8) { R.say('clerk', 'שמונים קילו של מנוע. שמור למישהו. כשיבוא — אדע.'); return; }
        const c = R.props.crate;
        R.say('clerk', 'של שבתאי? קח. אני דוחף, אתה מרים. כלומר, ביחד.', 4);
        R.people.go('clerk', [4.6, -11.3, Math.PI / 2], () => { R.say('clerk', 'שמונים קילו. לאט בסיבובים!'); R.slide(c, { x: 3.4, z: -8.0 }, 3.2); R.emit('fuel:crate', { building: place.id }); });
      } }] : []),
    ],

    start(R) {
      for (const id of ['stream', 'cup', 'plate', 'bottle', 'snack', 'jerry']) if (R.props[id]) R.props[id].scale.set(0, 0, 0);
      if (R.props.crate && has3) { const s = story(R); if (s.took8) R.props.crate.scale.set(0, 0, 0); if (R.props.turbo && (!s.took8 || s.took27)) R.props.turbo.scale.set(0, 0, 0); }
    },
    step(R, dt) {
      // דלתות ההזזה נפתחות כשמתקרבים
      const near = Math.hypot(R.st.x, R.st.z) < 2.4 ? 1 : 0; doorK += Math.sign(near - doorK) * Math.min(Math.abs(near - doorK), dt * 3);
      for (const [id, q] of [['doorL', -1], ['doorR', 1]]) { const d = R.props[id]; if (d) d.position.set(q * (0.59 + doorK * 1.05), 0, -0.09 * doorK); }
      fridgeT += Math.sign(fridgeOpen - fridgeT) * Math.min(Math.abs(fridgeOpen - fridgeT), dt * 2);
      if (R.props.fridgeB) { R.props.fridgeB.rotation.y = -Math.PI - fridgeT * 1.75; R.props.fridgeA.rotation.y = -Math.PI + fridgeT * 1.75; }
      if (pouring) {
        pouring.t += dt; const k = Math.min(1, pouring.t / 2.6), s = R.props.stream, c = R.props.cup;
        s.scale.set(1, k < 0.92 ? 1 : 0, 1); c.scale.set(1, 0.35 + 0.65 * k, 1);
        if (pouring.t > 2.8) {
          const what = pouring.what; pouring = null; s.scale.set(0, 0, 0); c.scale.set(1, 1, 1); R.sfx('ding'); R.carry('cup');
          R.toast(what === 'שוקו' ? 'שוקו חם עם קצף. ההרים יכולים לחכות.' : 'קפה נהג. חזק כמו טנדר ישן.'); R.say('clerk', 'לבריאות!');
          R.after(6, () => { R.carry(null); c.scale.set(0, 0, 0); });
        }
      }
    },
  };

  function pour(R, what, price) {
    if (pouring || !R.pay(price, what)) return;
    R.carry(null); const c = R.props.cup; c.position.set(-5.5, 0.945, -8.41); c.rotation.y = -Math.PI; c.scale.set(1, 0.35, 1); R.props.stream.position.set(-5.5, 1.36, -8.41);
    pouring = { t: 0, what }; R.sfx('click'); R.toast(what === 'שוקו' ? 'המכונה מקציפה…' : 'המכונה טוחנת ומוזגת…', 'info', 2400);
  }
  function snack(R) {
    if (!R.pay(12, 'snack')) return;
    const s = R.props.snack; s.scale.set(1, 1, 1); s.position.set(-1.4, 0.92, -4.6); R.carry('snack'); R.after(4, () => { R.carry(null); s.scale.set(0, 0, 0); }); R.say('clerk', 'בתיאבון. את העטיפה — לפח.');
  }
  function jerrycan(R) {
    if (!R.pay(120, 'jerrycan')) return;
    const j = R.props.jerry; j.scale.set(1, 1, 1); j.position.set(-4.3, 0, -2.0); R.carry('jerry'); R.mem.jerry = (R.mem.jerry || 0) + 1;
    R.say('clerk', 'מיכל מלא. שיהיה בתא המטען, לכל צרה.'); R.after(6, () => { R.carry(null); j.scale.set(0, 0, 0); });
  }
  function repairKit(R) {
    const V = R.api('vehicles'), P = R.api('player'), p = P && P.position && P.position();
    let best = null, bd = 80;
    try { for (const v of (V && V.list && V.list()) || []) { if (!p || !(v.damage > 0.02) || (v.driver && v.driver !== 'player' && v.driver !== 'none')) continue; const d = Math.hypot(v.x - p.x, v.z - p.z); if (d < bd) { bd = d; best = v; } } } catch { /* */ }
    if (!best) { R.say('clerk', 'הרכב שבחוץ נראה מצוין. שמור על הכסף.'); return; }
    if (best.damage > 0.5) { R.say('clerk', 'זה כבר לא ערכה, זה מוסך. לך לשבתאי.'); return; }
    if (!R.pay(180, 'repair')) return;
    R.work(2.5, 'מתקנים את הרכב שבחוץ…', () => { V.repair(best.id ?? best.vid); R.sfx('ding'); R.say('clerk', 'כמו חדש. טוב, כמו כמעט חדש.'); }, { sfx: 'click' });
  }

  if (has3) def.anchors = { engine_crate: { room: 'store', at: [4.9, -11.5], yaw: Math.PI / 2 } };
  return def;
}

export default build;
